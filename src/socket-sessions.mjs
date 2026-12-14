// Authenticated per-seat Socket.IO adapter. The Rooms domain remains authoritative.
// No broadcast rooms, replayed snapshots, or client-supplied player identities.
import {monotonicNow} from './clock.mjs';
function reject(code,status=400){return Object.assign(new Error(code),{code,status});}
function validToken(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);}
function packetError(err){return {ok:false,error:typeof err?.code==='string'&&/^[A-Z][A-Z_]{2,63}$/.test(err.code)?err.code:'INTERNAL_ERROR',status:Number.isInteger(err?.status)&&err.status>=400&&err.status<=599?err.status:500};}
export class SocketSessions{
 #rooms;#entries=new Map();#now;#capacity;#closed=false;#onOpen;
 constructor(rooms,{now=monotonicNow,capacity=128,onOpen=()=>{}}={}){
  if(!rooms?.labEnabled||!Number.isSafeInteger(capacity)||capacity<1||typeof now!=='function'||typeof onOpen!=='function')throw Error('INVALID_SOCKET_SESSIONS');
  this.#rooms=rooms;this.#now=now;this.#capacity=capacity;this.#onOpen=onOpen;
 }
 get size(){return this.#entries.size;}
 #drop(token,e){
  if(this.#entries.get(token)!==e)return;
  this.#entries.delete(token);
 }
 #end(token,e,code){
  this.#drop(token,e);
  this.#terminate(e.socket,code);
 }
 #terminate(socket,code){
  try{if(code&&socket.connected)socket.emit('lab:error',{code});}catch{/* notification is best effort */}
  try{socket.disconnect(true);}catch{/* lease has already been removed */}
 }
 closeToken(token){const e=this.#entries.get(token);if(e)this.#end(token,e,'TRANSPORT_REPLACED');}
 open(socket){
  let e,token;
  try{
   if(this.#closed)throw reject('SOCKET_CLOSED',503);
   const auth=socket.handshake?.auth;token=auth?.token;
   if(!validToken(token)||!Number.isSafeInteger(auth?.generation)||auth.generation<1)throw reject('UNAUTHORIZED',401);
   const old=this.#entries.get(token);
   if(!old&&this.size>=this.#capacity)throw reject('SOCKET_CAPACITY',503);
   const frame=this.#rooms.labState(token);
   if(frame.generation!==auth.generation)throw reject('LAB_GENERATION',409);
   if(old)this.#end(token,old,'TRANSPORT_REPLACED');
   this.#onOpen(token);
   e={socket,generation:frame.generation,window:Math.floor(this.#now()/1000),count:0,blocked:0};
   this.#entries.set(token,e);
   socket.on('disconnect',()=>this.#drop(token,e));
   for(const [event,kind] of [['lab:input','input'],['lab:action','action']])socket.on(event,(body,ack)=>this.#handle(token,e,kind,body,ack));
   socket.emit('lab:frame',frame);
   return true;
  }catch(err){
   if(e)this.#drop(token,e);
   this.#terminate(socket,packetError(err).error);
   return false;
  }
 }
 #handle(token,e,kind,body,ack){
  if(typeof ack!=='function')return;
  let response;
  try{
   if(this.#closed||this.#entries.get(token)!==e||!e.socket.connected)throw reject('SOCKET_REVOKED',409);
   const window=Math.floor(this.#now()/1000);
   if(e.window!==window){e.window=window;e.count=0;}
   if(++e.count>60)throw reject('RATE_LIMIT',429);
   if(!body||typeof body!=='object'||Array.isArray(body)||body.generation!==e.generation)throw reject('LAB_GENERATION',409);
   // Socket transport supports actions only; host start/reset and voice remain HTTP.
   if(kind==='action'&&body.type!=='LAB_ACTION')throw reject('INVALID_LAB_COMMAND');
   const data=kind==='input'?this.#rooms.labInput(token,body):this.#rooms.labCommand(token,body);
   response={ok:true,data};
  }catch(err){response=packetError(err);}
  try{ack(response);}catch{this.#end(token,e,'SOCKET_WRITE_FAILURE');}
 }
 refresh(){
  if(this.#closed)return;
  for(const [token,e] of this.#entries){
   if(!e.socket.connected){this.#drop(token,e);continue;}
   try{
    // A volatile snapshot is dropped under backpressure; close a persistently
    // blocked connection rather than buffer private state indefinitely.
    if(e.socket.conn?.transport?.writable===false){
     if(++e.blocked>=40)this.#end(token,e,'SOCKET_BACKPRESSURE');
     continue;
    }
    e.blocked=0;
    const frame=this.#rooms.labFrame(token,e.generation);
    if(this.#entries.get(token)===e)e.socket.volatile.emit('lab:frame',frame);
   }catch(err){this.#end(token,e,packetError(err).error);}
  }
 }
 close(){if(this.#closed)return;this.#closed=true;for(const [token,e] of this.#entries)this.#end(token,e);}
}
