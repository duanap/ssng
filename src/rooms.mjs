import { randomBytes, randomInt, createHash } from 'node:crypto';
import { EVIDENCE, releaseGate } from './rules.mjs';
import { DEFAULT_EXILE_MODE,isExileMode } from '../public/exile-mode.js';
import {monotonicNow} from './clock.mjs';
import {MatchRuntimeError} from './match-errors.mjs';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PREFERENCES = new Set(['ANY', 'SOLDIER', 'IMPOSTOR']);
const tokenHash = token => createHash('sha256').update(token).digest('hex');
export class RoomError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
const requireThat = (ok, code, status) => { if (!ok) throw new RoomError(code, status); };
function nameOf(value) {
  requireThat(typeof value === 'string', 'INVALID_NAME');
  const name = value.trim();
  requireThat([...name].length >= 1 && [...name].length <= 16 && !/[\p{C}]/u.test(name), 'INVALID_NAME');
  return name;
}
export class Rooms {
  #rooms = new Map(); #sessions = new Map(); #now; #labFactory; #mediaObserver=null; #socketEnabled=false;
  constructor({ now = monotonicNow, maxRooms = 100, offlineMs = 5000, hostTransferMs = 15000, graceMs = 90000, idleMs = 120000, labFactory = null } = {}) {
    requireThat(labFactory===null||typeof labFactory==='function','INVALID_LAB_FACTORY');this.#labFactory=labFactory;
    this.#now = now; this.maxRooms = maxRooms; this.offlineMs = offlineMs; this.hostTransferMs = hostTransferMs; this.graceMs = graceMs; this.idleMs = idleMs;
  }
  get labEnabled(){return this.#labFactory!==null;}
  setSocketEnabled(enabled){requireThat(typeof enabled==='boolean'&&(!enabled||this.labEnabled),'INVALID_SOCKET_MODE');if(this.#socketEnabled!==enabled){this.#socketEnabled=enabled;for(const room of this.#rooms.values())room.version++;}}
  setMediaObserver(observer){
    requireThat(observer===null||typeof observer==='function','INVALID_MEDIA_OBSERVER');
    const changed=!!this.#mediaObserver!==!!observer;
    this.#mediaObserver=observer;if(changed)for(const room of this.#rooms.values())room.version++;this.#notifyMedia();
  }
  #readMediaPolicy(room){
    // A broken optional policy must revoke this room's media, not interrupt
    // gameplay or publish a caller-controlled room/generation/seat.
    try{
      const p=room.match?.mediaPolicy?.();
      if(!p||!Number.isSafeInteger(p.epoch)||p.epoch<1||!Array.isArray(p.members)||p.members.length!==room.players.size)return null;
      const ids=new Set(),members=[];
      for(const m of p.members){
        const seat=room.players.get(m?.id);
        if(!seat||ids.has(m.id)||typeof m.connected!=='boolean'||m.connected!==seat.connected||typeof m.publish!=='boolean'||(!m.connected&&m.publish)||!Array.isArray(m.subscribe)||m.subscribe.length>room.players.size||new Set(m.subscribe).size!==m.subscribe.length||(!m.connected&&m.subscribe.length))return null;
        ids.add(m.id);members.push({id:m.id,connected:m.connected,publish:m.publish,subscribe:[...m.subscribe]});
      }
      const publishers=new Set(members.filter(m=>m.publish).map(m=>m.id));
      if(members.some(m=>m.subscribe.some(id=>id===m.id||!publishers.has(id))))return null;
      return {room:room.code,generation:room.generation,epoch:p.epoch,members};
    }catch{return null;}
  }
  mediaPolicies(){
    const result=[];
    for(const room of this.#rooms.values()){
      const p=this.#readMediaPolicy(room);
      if(p)result.push(p);
    }
    return result;
  }
  #notifyMedia(){
    if(!this.#mediaObserver)return [];
    const policies=this.mediaPolicies();
    this.#mediaObserver(policies);
    return policies;
  }
  labMediaContext(token){
    requireThat(this.labEnabled&&this.#mediaObserver,'NOT_FOUND',404);
    const {room,player}=this.#auth(token);requireThat(room.match,'LAB_NOT_STARTED',409);
    let policies;
    try{requireThat(this.#syncLabConnections(room),'LAB_RUNTIME_FAILURE',503);this.#tickMatch(room,this.#now());}
    finally{policies=this.#notifyMedia();}
    // Use the very snapshot sent to the media hub. Do not re-read a potentially
    // different epoch after granting a context.
    const p=policies.find(p=>p.room===room.code&&p.generation===room.generation);
    requireThat(this.#mediaObserver&&p?.members.some(m=>m.id===player.id&&m.connected),'MEDIA_UNAVAILABLE',409);
    return {room:room.code,actor:player.id,generation:room.generation,epoch:p.epoch};
  }
  #newCode() {
    for (let i = 0; i < 100; i++) {
      const code = Array.from({length: 6}, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
      if (!this.#rooms.has(code)) return code;
    }
    throw new RoomError('CAPACITY', 503);
  }
  #add(room, name) {
    requireThat(room.players.size < EVIDENCE.maxPlayers, 'ROOM_FULL', 409);
    const token = randomBytes(32).toString('base64url');
    const hash = tokenHash(token), id = randomBytes(12).toString('hex');
    const player = { id, name, hash, ready: false, preference: 'ANY', seen: this.#now(), connected: true };
    room.players.set(id, player); this.#sessions.set(hash, {room, player});
    if (!room.host) room.host = id;
    room.version++; room.lastActive = this.#now();
    return {token, state: this.#view(room, player)};
  }
  create(name) {
    name = nameOf(name); this.sweep();
    requireThat(this.#rooms.size < this.maxRooms, 'CAPACITY', 503);
    const room = {code: this.#newCode(), host: null, players: new Map(), version: 0, lastActive: this.#now(),match:null,suite:null,exileMode:null,spyMode:null,lastLabEnd:null,generation:0,revision:0,receipts:new Map()};
    this.#rooms.set(room.code, room);
    return this.#add(room, name);
  }
  join(code, name) {
    name = nameOf(name); this.sweep();
    requireThat(typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code), 'INVALID_CODE');
    const room = this.#rooms.get(code);
    requireThat(room, 'ROOM_NOT_FOUND', 404);
    requireThat(!room.match,'LAB_IN_PROGRESS',409);
    return this.#add(room, name);
  }
  #auth(token,frameGeneration) {
    requireThat(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token), 'UNAUTHORIZED', 401);
    const hash=tokenHash(token),session=this.#sessions.get(hash);
    requireThat(session, 'SESSION_EXPIRED', 401);
    const {room, player} = session,version=room.version,now=this.#now();
    // Authentication checks the caller's room exactly at its deadlines.
    // The periodic sweep and room creation/join own global cleanup.
    try{
      const synced=this.#sweepRoom(room,now,frameGeneration===undefined);
      requireThat(this.#sessions.get(hash)===session,'SESSION_EXPIRED',401);
      if(frameGeneration!==undefined){
        requireThat(synced,'LAB_RUNTIME_FAILURE',503);
        requireThat(room.match&&room.generation===frameGeneration,'LAB_GENERATION',409);
      }
      if(!player.connected){
        player.connected=true;room.version++;
        const connected=this.#syncLabConnections(room);
        if(frameGeneration!==undefined)requireThat(connected,'LAB_RUNTIME_FAILURE',503);
      }
      player.seen=room.lastActive=now;
      this.#transfer(room);
      return session;
    }finally{if(room.version!==version)this.#notifyMedia();}
  }
  #view(room, player) {
    return { code: room.code, version: room.version, phase: 'LOBBY', host: room.host,
      self: {id: player.id, preference: player.preference},
      players: [...room.players.values()].map(p => ({id:p.id, name:p.name, ready:p.ready, connected:p.connected})),
      gate: releaseGate(), ...(this.labEnabled?{lab:{active:!!room.match,generation:room.generation,voice:!!this.#mediaObserver,realtime:this.#socketEnabled,suite:room.suite,exileMode:room.exileMode,spyMode:room.spyMode,lastEnd:room.lastLabEnd?{...room.lastLabEnd}:null}}:{}) };
  }
  state(token) { const {room, player} = this.#auth(token); return this.#view(room, player); }
  command(token, command){try{return this.#command(token,command);}finally{this.#notifyMedia();}}
  #command(token, command){
    requireThat(command && typeof command === 'object' && !Array.isArray(command), 'INVALID_COMMAND');
    const {room, player} = this.#auth(token);
    switch (command.type) {
      case 'READY':
        requireThat(!room.match,'LAB_IN_PROGRESS',409);
        requireThat(typeof command.value === 'boolean', 'INVALID_READY');
        if (player.ready !== command.value) { player.ready = command.value; room.version++; }
        break;
      case 'PREFERENCE':
        requireThat(!room.match,'LAB_IN_PROGRESS',409);
        requireThat(PREFERENCES.has(command.value), 'INVALID_PREFERENCE');
        if (player.preference !== command.value) {player.preference = command.value; room.version++;}
        break;
      case 'START':
        requireThat(room.host === player.id, 'HOST_ONLY', 403);
        throw new RoomError('REPLICA_NOT_VERIFIED', 409);
      case 'LEAVE':
        this.#remove(room, player); this.#transfer(room); return {left:true};
      default: throw new RoomError('INVALID_COMMAND');
    }
    return this.#view(room, player);
  }
   #resetLab(room,reason){
    if(!room.match)return;
    room.lastLabEnd={generation:room.generation,reason};
    room.match=null;room.suite=null;room.exileMode=null;room.spyMode=null;room.generation++;room.receipts.clear();
    for(const p of room.players.values())delete p.lastInputAt;
    for(const p of room.players.values())p.ready=false;
    room.version++;
  }
  #runtimeFailure(room){this.#resetLab(room,'RUNTIME_FAILURE');return new RoomError('LAB_RUNTIME_FAILURE',503);}
  #syncLabConnections(room){
    try{room.match?.setConnected?.([...room.players.values()].filter(p=>p.connected).map(p=>p.id));return true;}
    catch{this.#runtimeFailure(room);return false;}
  }
  #tickMatch(room,now){try{room.match.tick(now);}catch{throw this.#runtimeFailure(room);}}
  #runMatchCommand(room,player,message,now){
    try{return room.match.command(player.id,message,now);}
    catch(err){
      // Existing rule modules use uppercase error codes. Preserve their
      // rejections, but never pass through a marked internal failure.
      if(!(err instanceof MatchRuntimeError)&&err instanceof Error&&/^[A-Z][A-Z_]{2,63}$/.test(err.message))throw new RoomError(err.message,409);
      throw this.#runtimeFailure(room);
    }
  }
  #readProjection(room,player){
    try{const state=room.match.view(player.id);if(state?.round?.self?.id!==player.id||state?.spatial?.self?.id!==player.id)throw Error('WRONG_SEAT');return state;}
    catch{throw this.#runtimeFailure(room);}
  }
  #labView(room,player,ack=null,state=this.#readProjection(room,player)){
    return {generation:room.generation,suite:room.suite,exileMode:room.exileMode,spyMode:room.spyMode,revision:++room.revision,lastSequence:room.receipts.get(player.id)?.seq??0,ack,state};
  }
  labState(token){try{return this.#labState(token);}finally{this.#notifyMedia();}}
  #labState(token){
    requireThat(this.labEnabled,'NOT_FOUND',404);
    const {room,player}=this.#auth(token);
    requireThat(room.match,'LAB_NOT_STARTED',409);
    requireThat(this.#syncLabConnections(room),'LAB_RUNTIME_FAILURE',503);this.#tickMatch(room,this.#now());return this.#labView(room,player);
  }
  tickLabs(){try{return this.#tickLabs();}finally{this.#notifyMedia();}}
  #tickLabs(){
    const now=this.#now();
    for(const room of this.#rooms.values())if(room.match){
      try{this.#tickMatch(room,now);}catch{/* affected match already ended */}
    }
  }
  labFrame(token,generation){
    requireThat(this.labEnabled,'NOT_FOUND',404);
    requireThat(Number.isSafeInteger(generation)&&generation>0,'LAB_GENERATION',409);
    // A server-push frame is a lease renewal, never a way around the exact
    // grace/idle deadline or a way for an old generation to renew a seat.
    const {room,player}=this.#auth(token,generation),version=room.version;
    try{return this.#labView(room,player);}
    finally{if(room.version!==version)this.#notifyMedia();}
  }
  labInput(token,body){try{return this.#labInput(token,body);}finally{this.#notifyMedia();}}
  #labInput(token,body){
    requireThat(this.labEnabled,'NOT_FOUND',404);
    const {room,player}=this.#auth(token),now=this.#now();
    requireThat(room.match&&body?.generation===room.generation,'LAB_GENERATION',409);
    requireThat(Number.isSafeInteger(body.seq)&&body.seq>=0&&[body.x,body.z,body.yaw].every(Number.isFinite),'INVALID_MOVEMENT');
    requireThat(now-(player.lastInputAt??-Infinity)>=30,'INPUT_RATE',429);
    player.lastInputAt=now;requireThat(this.#syncLabConnections(room),'LAB_RUNTIME_FAILURE',503);
    this.#runMatchCommand(room,player,{type:'MOVE',seq:body.seq,x:body.x,z:body.z,yaw:body.yaw},now);
    return {generation:room.generation,ackSeq:this.#readProjection(room,player).spatial.self.ackSeq};
  }
  labCommand(token,command){try{return this.#labCommand(token,command);}finally{this.#notifyMedia();}}
  #labCommand(token,command){
    requireThat(this.labEnabled,'NOT_FOUND',404);
    requireThat(command&&typeof command==='object'&&!Array.isArray(command),'INVALID_COMMAND');
    const {room,player}=this.#auth(token);
    if(command.type==='LAB_START'){
      requireThat(room.host===player.id,'HOST_ONLY',403);
      requireThat(!room.match,'LAB_IN_PROGRESS',409);
      requireThat(Number.isSafeInteger(command.generation)&&command.generation===room.generation,'LAB_GENERATION',409);
      requireThat(room.players.size>=2&&[...room.players.values()].every(p=>p.ready&&p.connected),'LAB_NOT_READY',409);
      const roster=[...room.players.values()].map(p=>({id:p.id,preference:p.preference}));
      const suite=command.suite??'QUICK';
      requireThat(['QUICK','FULL','EXTENDED'].includes(suite),'INVALID_LAB_SUITE');
      requireThat(suite!=='EXTENDED'||roster.length>=3,'LAB_EXTENDED_MIN_PLAYERS',409);
      const exileMode=command.exileMode===undefined?DEFAULT_EXILE_MODE:command.exileMode;
      requireThat(isExileMode(exileMode),'INVALID_EXILE_MODE');
      const spyMode=command.spyMode===undefined?suite==='EXTENDED':command.spyMode;
      requireThat(typeof spyMode==='boolean','INVALID_SPY_MODE');
      requireThat(!spyMode||roster.length>=3,'LAB_SPY_MIN_PLAYERS',409);
      const match=this.#labFactory(roster,this.#now(),{suite,exileMode,spyMode});
      requireThat(match&&['view','tick','command'].every(k=>typeof match[k]==='function'),'INVALID_LAB_MATCH',500);
      // Validate all initial private projections before publishing the match.
      // A bad factory/view must not leave a partially opened generation.
      const projections=new Map();
      for(const p of roster){
        const state=match.view(p.id);
        requireThat(state?.round?.self?.id===p.id&&state?.spatial?.self?.id===p.id,'INVALID_LAB_MATCH',500);
        projections.set(p.id,state);
      }
      room.match=match;room.suite=suite;room.exileMode=exileMode;room.spyMode=spyMode;room.lastLabEnd=null;room.generation++;room.receipts.clear();room.version++;
      return this.#labView(room,player,null,projections.get(player.id));
    }
    if(command.type==='LAB_RESET'){
      requireThat(room.host===player.id,'HOST_ONLY',403);
      requireThat(room.match&&command.generation===room.generation,'LAB_GENERATION',409);
      this.#resetLab(room,'HOST_RESET');return {reset:true,generation:room.generation};
    }
    requireThat(command.type==='LAB_ACTION','INVALID_COMMAND');
    requireThat(room.match&&command.generation===room.generation,'LAB_GENERATION',409);
    requireThat(Number.isSafeInteger(command.seq)&&command.seq>0&&command.message&&typeof command.message==='object'&&!Array.isArray(command.message),'INVALID_LAB_COMMAND');
    requireThat(this.#syncLabConnections(room),'LAB_RUNTIME_FAILURE',503);
    let key;try{key=JSON.stringify(command.message);}catch{throw new RoomError('INVALID_LAB_COMMAND');}
    const prior=room.receipts.get(player.id);
    if(prior&&command.seq===prior.seq){
      requireThat(key===prior.key,'LAB_SEQUENCE_CONFLICT',409);
      this.#tickMatch(room,this.#now());return this.#labView(room,player,structuredClone(prior.ack));
    }
    requireThat(command.seq===(prior?.seq??0)+1,'LAB_SEQUENCE',409);
    requireThat(command.message.type!=='MOVE','USE_INPUT_CHANNEL',409);
    const result=this.#runMatchCommand(room,player,command.message,this.#now());
    let ack;
    try{
      if(!result||!Object.hasOwn(result,'ack')||result.ack===undefined)throw Error('INVALID_ACK');
      ack=structuredClone(result.ack);
    }catch{throw this.#runtimeFailure(room);}
    const state=this.#readProjection(room,player);
    room.receipts.set(player.id,{seq:command.seq,key,ack});
    return this.#labView(room,player,structuredClone(ack),state);
  }
   #remove(room, player, reason='PLAYER_LEFT') {
    this.#resetLab(room,reason);
    room.players.delete(player.id); this.#sessions.delete(player.hash); room.version++;
    if (!room.players.size) this.#rooms.delete(room.code);
  }
  #transfer(room) {
    const host = room.players.get(room.host);
    if (host && (host.connected || this.#now() - host.seen < this.hostTransferMs)) return;
    const next = [...room.players.values()].find(p => p.connected);
    const id = next?.id ?? host?.id ?? null;
    if (room.host !== id) {room.host = id; room.version++;}
  }
  sweep(){try{return this.#sweep();}finally{this.#notifyMedia();}}
  #sweepRoom(room,now,alwaysSync=true){
    let changed=false;
    for(const p of room.players.values()){
      if(now-p.seen>=this.graceMs){this.#remove(room,p,'PLAYER_EXPIRED');changed=true;continue;}
      if(p.connected&&now-p.seen>=this.offlineMs){p.connected=false;room.version++;changed=true;}
    }
    if(!room.players.size)return true;
    if(now-room.lastActive>=this.idleMs){for(const p of room.players.values())this.#remove(room,p,'ROOM_IDLE');return true;}
    this.#transfer(room);
    return alwaysSync||changed?this.#syncLabConnections(room):true;
  }
  #sweep(){
    const now=this.#now();
    for(const room of this.#rooms.values())this.#sweepRoom(room,now);
  }
  metrics() {return { rooms:this.#rooms.size, sessions:this.#sessions.size };}
}
