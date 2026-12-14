import { randomBytes, randomInt, createHash } from 'node:crypto';
import { EVIDENCE, releaseGate } from './rules.mjs';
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
  #rooms = new Map(); #sessions = new Map(); #now;
  constructor({ now = Date.now, maxRooms = 100, offlineMs = 5000, hostTransferMs = 15000, graceMs = 90000, idleMs = 120000 } = {}) {
    this.#now = now; this.maxRooms = maxRooms; this.offlineMs = offlineMs; this.hostTransferMs = hostTransferMs; this.graceMs = graceMs; this.idleMs = idleMs;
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
    const room = {code: this.#newCode(), host: null, players: new Map(), version: 0, lastActive: this.#now()};
    this.#rooms.set(room.code, room);
    return this.#add(room, name);
  }
  join(code, name) {
    name = nameOf(name); this.sweep();
    requireThat(typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code), 'INVALID_CODE');
    const room = this.#rooms.get(code);
    requireThat(room, 'ROOM_NOT_FOUND', 404);
    return this.#add(room, name);
  }
  #auth(token) {
    requireThat(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token), 'UNAUTHORIZED', 401);
    this.sweep();
    const session = this.#sessions.get(tokenHash(token));
    requireThat(session, 'SESSION_EXPIRED', 401);
    const {room, player} = session;
    if (!player.connected) { player.connected = true; room.version++; }
    player.seen = room.lastActive = this.#now();
    this.#transfer(room);
    return session;
  }
  #view(room, player) {
    return { code: room.code, version: room.version, phase: 'LOBBY', host: room.host,
      self: {id: player.id, preference: player.preference},
      players: [...room.players.values()].map(p => ({id:p.id, name:p.name, ready:p.ready, connected:p.connected})),
      gate: releaseGate() };
  }
  state(token) { const {room, player} = this.#auth(token); return this.#view(room, player); }
  command(token, command) {
    requireThat(command && typeof command === 'object' && !Array.isArray(command), 'INVALID_COMMAND');
    const {room, player} = this.#auth(token);
    switch (command.type) {
      case 'READY':
        requireThat(typeof command.value === 'boolean', 'INVALID_READY');
        if (player.ready !== command.value) { player.ready = command.value; room.version++; }
        break;
      case 'PREFERENCE':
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
  #remove(room, player) {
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
  sweep() {
    const now = this.#now();
    for (const room of this.#rooms.values()) {
      for (const p of room.players.values()) {
        if (now - p.seen >= this.graceMs) { this.#remove(room, p); continue; }
        if (p.connected && now - p.seen >= this.offlineMs) {p.connected = false; room.version++;}
      }
      if (!room.players.size) continue;
      if (now - room.lastActive >= this.idleMs) {for (const p of room.players.values()) this.#remove(room, p); continue;}
      this.#transfer(room);
    }
  }
  metrics() {return { rooms:this.#rooms.size, sessions:this.#sessions.size };}
}
