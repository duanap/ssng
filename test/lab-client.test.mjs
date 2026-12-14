import test from 'node:test';
import {joystickVector,normalizeVector,SnapshotBuffer,InputState} from '../public/lab-client.js';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function frame({g=1,r=1,at=0,ack=-1,x=1,phase="ACTION",others=[{id:"b",position:{x:2,z:0},yaw:0}]}={}){
 return {generation:g,revision:r,lastSequence:0,ack:null,state:{round:{phase},spatial:{at,self:{id:"a",position:{x,z:0},yaw:0,ackSeq:ack},others}}};
}
test("joystick dead zone, magnitude and inverted screen y",()=>{eq(joystickVector(1,0,100),{x:0,z:0});eq(joystickVector(0,-100,100),{x:0,z:1});const v=joystickVector(200,200,100);ok(Math.abs(Math.hypot(v.x,v.z)-1)<1e-10&&v.z<0);eq(normalizeVector(0,0),{x:0,z:0});});
test("snapshots reject stale sequence, time and generation and preserve authoritative self",()=>{const b=new SnapshotBuffer();ok(b.push(frame(),0));ok(b.push(frame({r:2,at:100,x:3,others:[{id:"b",position:{x:4,z:0},yaw:0}]}),100));eq(b.sample(150,100).self.position,{x:3,z:0});eq(b.sample(150,100).others[0].position,{x:3,z:0});ok(!b.push(frame({r:1,at:101}),151));ok(!b.push(frame({r:3,at:99}),152));ok(b.push(frame({g:2,r:1,at:200}),200));ok(!b.push(frame({r:999,at:300}),300));});
test("visibility loss and phase transitions never extrapolate hidden positions",()=>{const b=new SnapshotBuffer();b.push(frame(),0);b.push(frame({r:2,at:50,others:[]}),50);eq(b.sample(51).others,[]);b.push(frame({r:3,at:100,phase:"MEETING",others:[{id:"c",position:{x:7,z:0},yaw:0}]}),100);eq(b.sample(100).others[0].position,{x:7,z:0});});
test("input resumes from ack; one in-flight packet and neutral stop after release",()=>{const i=new InputState();i.sync(frame({ack:20}));eq(i.next(),null);i.move(2,0);const p=i.next();eq(p,{generation:1,seq:21,x:1,z:0,yaw:0});eq(i.next(),null);i.stop();i.settle(p);const q=i.next();eq(q,{generation:1,seq:22,x:0,z:0,yaw:0});i.settle(q);eq(i.next(),null);i.turn(.5);const turn=i.next();eq(turn.seq,23);ok(Math.abs(turn.yaw-.5)<1e-9);i.sync(frame({g:2,ack:-1}));i.settle(turn);eq(i.next(),null);i.move(1,0);eq(i.next().seq,0);});
test("failed input retries latest intent, not stale motion",()=>{const i=new InputState();i.sync(frame());i.move(1,0);const p=i.next();i.stop();i.settle(p,{retry:true});const q=i.next();eq(q.x,0);eq(q.seq,1);});
