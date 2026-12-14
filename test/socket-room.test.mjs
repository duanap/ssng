import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {LabStreams} from '../src/lab-stream.mjs';
import {SocketSessions} from '../src/socket-sessions.mjs';
function ok(v,msg="assertion failed"){if(!v)throw Error(msg);}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
class Socket{
 connected=true;conn={transport:{writable:true}};handlers=new Map();frames=[];
 constructor(token,generation){this.handshake={auth:{token,generation}};this.volatile={emit:(n,v)=>this.emit(n,v)};}
 on(n,f){this.handlers.set(n,f);}
 emit(n,v){this.frames.push([n,v]);}
 disconnect(){if(this.connected){this.connected=false;this.handlers.get("disconnect")?.();}}
 call(n,p){let response;this.handlers.get(n)(p,r=>response=r);return response;}
}
class Response{
 destroyed=false;writableEnded=false;frames=[];onClose;
 once(n,f){if(n==="close")this.onClose=f;}
 writeHead(){}flushHeaders(){}
 write(line){this.frames.push(JSON.parse(line));return true;}
 end(line){if(line)this.frames.push(JSON.parse(line));this.writableEnded=true;this.onClose?.();}
 destroy(){this.destroyed=true;this.onClose?.();}
}
function fixture(n=3){
 let now=0;const rooms=new Rooms({now:()=>now,labFactory:(r,t,options)=>createFixtureMatch(r,t,{...options,random:()=>0})});
 const a=rooms.create("Host"),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,"P"+i))];
 for(const p of all)rooms.command(p.token,{type:"READY",value:true});
 const generation=rooms.labCommand(a.token,{type:"LAB_START",generation:0}).generation;
 const streams=new LabStreams(rooms),sockets=new SocketSessions(rooms,{now:()=>now,onOpen:t=>streams.closeToken(t)});
 rooms.setSocketEnabled(true);
 return {rooms,a,all,generation,streams,sockets,advance:ms=>now+=ms,open:p=>{const s=new Socket(p.token,generation);ok(sockets.open(s));return s;},http:p=>{const r=new Response();streams.open(p.token,r,{onOpen:t=>sockets.closeToken(t)});return r;},refresh(){rooms.tickLabs();streams.refresh({tick:false});sockets.refresh();}};
}
test("HTTP and socket share receipt ledger and complete a task only once across replacement",()=>{const f=fixture(2),p=f.all[1],s=f.open(p);const v=s.frames[0][1],task=v.state.round.tasks[0];const packet={type:"LAB_ACTION",generation:f.generation,seq:1,message:{type:"BEGIN_TASK",taskId:task.id}};const opened=s.call("lab:action",packet);ok(opened.ok);const id=opened.data.ack.sessionId;const h=f.http(p);eq(s.frames.at(-1),["lab:error",{code:"TRANSPORT_REPLACED"}]);ok(!s.connected);eq(f.sockets.size,0);eq(f.streams.size,1);const retry=f.rooms.labCommand(p.token,packet);eq(retry.ack.sessionId,id);eq(retry.lastSequence,1);let taskState=retry.ack;for(let i=0;i<3;i++){f.advance(100);taskState=f.rooms.labCommand(p.token,{type:"LAB_ACTION",generation:f.generation,seq:i+2,message:{type:"STEP_TASK",sessionId:id,seq:i+1,action:{type:"CONNECT",left:i,right:taskState.challenge.right.indexOf(taskState.challenge.left[i])}}}).ack;}ok(taskState.done);eq(f.rooms.labState(p.token).state.round.progress,{completed:1,total:1});const next=f.open(p);ok(h.writableEnded);eq(h.frames.at(-1),{type:"error",code:"TRANSPORT_REPLACED"});eq(next.frames[0][1].state.round.phase,"ENDED");eq(f.streams.size,0);});
test("ten seats retain their own role and sequence over mixed transports and one tick",()=>{const f=fixture(10),clients=f.all.map((p,i)=>i%2?f.open(p):f.http(p));for(const p of f.all)f.rooms.labInput(p.token,{generation:f.generation,seq:0,x:0,z:1,yaw:0});f.advance(50);f.refresh();for(const [i,c] of clients.entries()){const frame=i%2?c.frames.at(-1)[1]:c.frames.at(-1).state;eq(frame.state.round.self.id,f.all[i].state.self.id);eq(frame.state.spatial.self.ackSeq,0);eq(frame.state.spatial.at,50);eq(frame.lastSequence,0);ok(frame.state.spatial.others.every(p=>!Object.hasOwn(p,"role")));}eq(f.streams.size,5);eq(f.sockets.size,5);f.rooms.labCommand(f.a.token,{type:"LAB_RESET",generation:f.generation});f.refresh();eq(f.streams.size,0);eq(f.sockets.size,0);});
test("server socket flag is opt-in and old generation events cannot reset or mutate new round",()=>{const f=fixture();const s=f.open(f.all[1]);eq(f.rooms.state(f.a.token).lab.realtime,true);f.rooms.labCommand(f.a.token,{type:"LAB_RESET",generation:f.generation});for(const p of f.all)f.rooms.command(p.token,{type:"READY",value:true});const g=f.rooms.labCommand(f.a.token,{type:"LAB_START",generation:f.rooms.state(f.a.token).lab.generation}).generation;ok(g>f.generation);eq(s.call("lab:input",{generation:f.generation,seq:0,x:1,z:0,yaw:0}).error,"LAB_GENERATION");eq(f.rooms.labState(f.all[1].token).state.spatial.self.ackSeq,-1);f.refresh();ok(!s.connected);f.rooms.setSocketEnabled(false);eq(f.rooms.state(f.a.token).lab.realtime,false);});
