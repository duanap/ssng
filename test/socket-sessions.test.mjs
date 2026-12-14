import test from 'node:test';
import {SocketSessions} from '../src/socket-sessions.mjs';
import {openLabSocket} from '../network/client.mjs';
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function ok(v){if(!v)throw Error("assertion failed");}
function fail(code,status=409){return Object.assign(new Error(code),{code,status});}
async function rejects(fn,code,status){let error;try{await fn();}catch(e){error=e;}eq(error?.code,code);eq(error?.status,status);}
function fakeRooms(){
 let generation=1,revision=0,now=0;
 const valid=new Map([["a".repeat(43),"A"],["b".repeat(43),"B"]]),calls=[],receipts=new Map();
 function actor(t){if(!valid.has(t))throw fail("SESSION_EXPIRED",401);return valid.get(t);}
 function frame(t,g=generation){if(g!==generation)throw fail("LAB_GENERATION");const id=actor(t);return {generation,revision:++revision,state:{round:{self:{id,role:id==="A"?"IMPOSTOR":"SOLDIER"}}},lastSequence:receipts.get(id)?.seq??0};}
 const rooms={labEnabled:true,labState:frame,labFrame:frame,labInput(t,p){calls.push(["input",actor(t),p]);return {generation,ackSeq:p.seq};},labCommand(t,p){const id=actor(t),old=receipts.get(id);calls.push(["action",id,p]);if(old?.seq===p.seq)return {...frame(t),ack:old.ack};const ack={private:id,seq:p.seq};receipts.set(id,{seq:p.seq,ack});return {...frame(t),ack};}};
 return {rooms,calls,now:()=>now,advance:ms=>now+=ms,reset:()=>generation++,leave:t=>valid.delete(t)};
}
class FakeSocket{
 connected=true;conn={transport:{writable:true}};sent=[];handlers=new Map();
 constructor(token,generation=1){this.handshake={auth:{token,generation}};this.volatile={emit:(name,body)=>this.sent.push([name,body])};}
 on(name,fn){this.handlers.set(name,fn);}
 emit(name,body){this.sent.push([name,body]);}
 disconnect(){if(this.connected){this.connected=false;this.handlers.get("disconnect")?.();}}
 call(event,body,withAck=true){let response;this.handlers.get(event)?.(body,withAck?(r=>response=r):undefined);return response;}
 get last(){return this.sent.at(-1);}
}
class BrowserSocket{
 connected=false;handlers=new Map();requests=[];response={ok:true,data:{generation:1,ackSeq:0}};closed=0;
 on(event,fn){this.handlers.set(event,fn);}
 fire(event,data){this.handlers.get(event)?.(data);}
 connect(){this.connected=true;}
 removeAllListeners(){this.handlers.clear();}
 disconnect(){this.connected=false;this.closed++;}
 timeout(ms){return {emitWithAck:(event,body)=>{this.requests.push({event,body,ms});return typeof this.response==="function"?this.response():Promise.resolve(this.response);}};}
}
function browser(){const socket=new BrowserSocket(),frames=[],errors=[];let options;const client=openLabSocket({socketFactory:o=>{options=o;return socket;},token:"a".repeat(43),generation:1,onFrame:f=>frames.push(f),onClose:e=>errors.push(e)});return {socket,client,options,frames,errors};}
test("valid authenticated sessions receive only own projections and generation-fenced actions",()=>{const f=fakeRooms(),h=new SocketSessions(f.rooms,{now:f.now}),a=new FakeSocket("a".repeat(43)),b=new FakeSocket("b".repeat(43));ok(h.open(a)&&h.open(b));eq(h.size,2);eq(a.last[1].state.round.self.id,"A");eq(b.last[1].state.round.self.id,"B");const response=b.call("lab:input",{generation:1,seq:0,actor:"A"});eq(response,{ok:true,data:{generation:1,ackSeq:0}});eq(f.calls[0][1],"B");eq(b.call("lab:input",{generation:2,seq:1}).error,"LAB_GENERATION");eq(b.call("lab:action",{generation:1,type:"LAB_RESET"}).error,"INVALID_LAB_COMMAND");eq(f.calls.length,1);h.refresh();eq(a.last[1].state.round.self.id,"A");eq(b.last[1].state.round.self.id,"B");});
test("invalid, missing and stale tokens are rejected before event registration",()=>{const f=fakeRooms(),h=new SocketSessions(f.rooms,{now:f.now});for(const [token,g,code] of [["bad",1,"UNAUTHORIZED"],["z".repeat(43),1,"SESSION_EXPIRED"],["a".repeat(43),2,"LAB_GENERATION"]]){const s=new FakeSocket(token,g);ok(!h.open(s)&&!s.connected);eq(s.last,["lab:error",{code}]);eq(s.handlers.size,0);}eq(h.size,0);});
test("duplicate transport revokes old socket and cannot execute a late old event",()=>{const f=fakeRooms(),seen=[],h=new SocketSessions(f.rooms,{now:f.now,onOpen:t=>seen.push(t)}),a=new FakeSocket("a".repeat(43)),b=new FakeSocket("a".repeat(43));h.open(a);h.open(b);eq(a.last,["lab:error",{code:"TRANSPORT_REPLACED"}]);eq(h.size,1);eq(a.call("lab:input",{generation:1,seq:0}).error,"SOCKET_REVOKED");eq(f.calls.length,0);a.handlers.get("disconnect")();eq(h.size,1);h.closeToken("a".repeat(43));ok(!b.connected);eq(seen.length,2);eq(h.size,0);});
test("reset, leave and capacity boundaries close only affected sessions",()=>{const f=fakeRooms(),h=new SocketSessions(f.rooms,{now:f.now,capacity:1}),a=new FakeSocket("a".repeat(43)),b=new FakeSocket("b".repeat(43));h.open(a);ok(!h.open(b));eq(b.last[1].code,"SOCKET_CAPACITY");f.leave("a".repeat(43));h.refresh();eq(a.last[1].code,"SESSION_EXPIRED");const b2=new FakeSocket("b".repeat(43));ok(h.open(b2));f.reset();h.refresh();eq(b2.last[1].code,"LAB_GENERATION");h.close();ok(!h.open(new FakeSocket("b".repeat(43),2)));});
test("backpressure drops volatile snapshots then closes persistently blocked connection",()=>{const f=fakeRooms(),h=new SocketSessions(f.rooms,{now:f.now}),a=new FakeSocket("a".repeat(43));h.open(a);a.conn.transport.writable=false;for(let i=0;i<39;i++)h.refresh();eq(a.sent.length,1);ok(a.connected);h.refresh();ok(!a.connected);eq(a.last[1].code,"SOCKET_BACKPRESSURE");eq(h.size,0);});
test("bounded event rate, no-ack commands discarded, retry keeps authoritative receipt",()=>{const f=fakeRooms(),h=new SocketSessions(f.rooms,{now:f.now}),a=new FakeSocket("a".repeat(43));h.open(a);const packet={generation:1,type:"LAB_ACTION",seq:1,message:{type:"NOTE"}};a.call("lab:action",packet,false);eq(f.calls.length,0);const first=a.call("lab:action",packet),second=a.call("lab:action",packet);eq(first.data.ack,second.data.ack);for(let i=0;i<58;i++)ok(a.call("lab:input",{generation:1,seq:i}).ok);eq(a.call("lab:input",{generation:1,seq:60}).error,"RATE_LIMIT");f.advance(1000);ok(a.call("lab:input",{generation:1,seq:61}).ok);h.close();eq(h.size,0);});
test("browser waits for first authenticated frame, disables built-in replay and sends exact packet",async()=>{const b=browser();ok(!b.client.ready);eq(b.options.reconnection,false);eq(b.options.autoConnect,false);await rejects(()=>b.client.request("input",{generation:1}),"SOCKET_UNAVAILABLE");b.socket.fire("lab:frame",{generation:1});ok(b.client.ready);const packet={generation:1,seq:0,x:1,z:0,yaw:0};eq(await b.client.request("input",packet,1000),{generation:1,ackSeq:0});eq(b.socket.requests,[{event:"lab:input",body:packet,ms:1000}]);await rejects(()=>b.client.request("input",{generation:2}),"LAB_GENERATION",409);b.client.close();eq(b.errors,["SOCKET_CLOSED"]);ok(!b.client.ready);});
test("browser preserves domain errors and distinguishes timeout from authoritative rejection",async()=>{const b=browser();b.socket.fire("lab:frame",{generation:1});b.socket.response={ok:false,error:"TASK_FORBIDDEN",status:409};await rejects(()=>b.client.request("action",{generation:1}),"TASK_FORBIDDEN",409);b.socket.response=()=>Promise.reject(Error("timeout"));await rejects(()=>b.client.request("action",{generation:1}),"SOCKET_TIMEOUT");b.socket.response={ok:true};await rejects(()=>b.client.request("action",{generation:1}),"INVALID_SOCKET_ACK");});
test("disconnect during in-flight request rejects late acknowledgement and stale frame closes",async()=>{const b=browser();b.socket.fire("lab:frame",{generation:1});let release;b.socket.response=()=>new Promise(r=>release=r);const pending=b.client.request("action",{generation:1});b.socket.fire("disconnect");release({ok:true,data:{generation:1}});await rejects(()=>pending,"SOCKET_DISCONNECTED");eq(b.errors,["SOCKET_DISCONNECTED"]);b.client.close();eq(b.errors.length,1);const stale=browser();stale.socket.fire("lab:frame",{generation:2});eq(stale.frames,[]);eq(stale.errors,["LAB_GENERATION"]);});
test("server replacement reaches browser without reconnecting or replaying",()=>{const b=browser();b.socket.fire("lab:frame",{generation:1});b.socket.fire("lab:error",{code:"TRANSPORT_REPLACED"});eq(b.errors,["TRANSPORT_REPLACED"]);ok(!b.client.ready);eq(b.socket.closed,1);eq(b.socket.requests.length,0);});
