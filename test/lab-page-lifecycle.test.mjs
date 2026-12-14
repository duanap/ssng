import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {StreamParser} from '../public/stream.js';
import {SnapshotBuffer,InputState,joystickVector} from '../public/lab-client.js';
import {geometry,movementDelta} from '../public/collision-core.js';
import {LocalPrediction} from '../public/prediction.js';
import {voicePolicyForFrame} from '../public/voice-policy.js';
import {exileNotice,exileModeName} from '../public/exile-mode.js';
import {taskName,activeChallenge,taskCommand,pipePorts,motorPhase,displayMeter,meterConfirmationDue} from '../public/task-controls.js';
import {auxiliaryControls,monitorSnapshot,monitorVisible} from '../public/aux-controls.js';
import {LabPageFence,matchesLabFrame,freshLabFrame,currentVote} from '../public/lab-lifecycle.js';
import {lastLabEndMessage} from '../public/lab-summary.js';
const deps={lastLabEndMessage,StreamParser,SnapshotBuffer,InputState,joystickVector,geometry,movementDelta,LocalPrediction,voicePolicyForFrame,exileNotice,exileModeName,taskName,activeChallenge,taskCommand,pipePorts,motorPhase,displayMeter,meterConfirmationDue,auxiliaryControls,monitorSnapshot,monitorVisible,LabPageFence,matchesLabFrame,freshLabFrame,currentVote};
const source=await readFile(new URL('../public/lab.js',import.meta.url),'utf8');
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function ok(v,msg="assertion failed"){if(!v)throw Error(msg);}
function lobbyFor(g=1,active=true){return {code:"ABC123",host:"a",self:{id:"a"},lab:{active,generation:g,voice:false,realtime:false},players:[{id:"a",name:"A",ready:true,connected:true},{id:"b",name:"B",ready:true,connected:true}]};}
function frameFor({g=1,r=1,phase="ACTION",deadline=2000,seq=0,id="a"}={}){
 return {generation:g,revision:r,lastSequence:seq,suite:"QUICK",exileMode:"HIDDEN",state:{round:{phase,self:{id,role:"SOLDIER",alive:true,readyAt:0},progress:{completed:0,total:1},remaining:10000,tasks:[],meeting:phase==="MEETING"?{phase:"VOTE",deadline,voters:["a","b"],voted:false}:null},spatial:{at:r*50,self:{id,position:{x:2,z:2},yaw:0,ackSeq:-1},others:[]},nearby:{hall:true,tasks:[],bombs:[]},bodies:[],communication:{epoch:1,canPublish:true,canSubscribe:[],messages:[],notes:[]}}};
}
function response(data,status=200){return {ok:status<400,status,json:async()=>data};}
async function harness(source,deps){
 const nodes=new Map(),events=new Map(),winEvents=new Map(),timers=[],requests=[];
 let clock=100,handler=async()=>response(lobbyFor(0,false));
 const make=()=>{const listeners=new Map();return {children:[],dataset:{},hidden:false,disabled:false,inert:false,value:"",textContent:"",style:{},addEventListener(n,f){listeners.set(n,f);},event(n,e={}){return listeners.get(n)?.({preventDefault(){},...e});},append(...x){this.children.push(...x);},replaceChildren(...x){this.children=x;},get firstElementChild(){return this.children[0];},setAttribute(){},focus(){}};};
 const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
 const document={hidden:false,getElementById:get,querySelector:get,createElement:make,addEventListener:(n,f)=>events.set(n,f)};
 const d={...deps,document,window:{addEventListener:(n,f)=>winEvents.set(n,f)},sessionStorage:{getItem:()=>"test-token"},performance:{now:()=>clock},setInterval:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearInterval(){},AbortSignal:{timeout:()=>({})},AbortController:class{signal={aborted:false};abort(){this.signal.aborted=true;}},fetch:(path,options)=>{requests.push({path,body:options?.body?JSON.parse(options.body):null});return handler(path,options);}};
 const api=Function(...Object.keys(d),source.replace(/^import [^\n]+\n/gm,"")+"\nreturn {load:(l,f)=>{lobby=l;return accept(f)},accept,action,control,fetchLobby,pollState,markReplaced,resetState,fresh,pump,setMove,render,latest:()=>snapshots.latest,connected:()=>connected,busy:()=>lobbyBusy,stream:()=>stream};")(...Object.values(d));
 for(let i=0;i<20&&api.busy();i++)await Promise.resolve();
 ok(!api.busy(),"initial state load unfinished");requests.length=0;
 return {api,get,requests,document,timers,advance:ms=>clock+=ms,handle:f=>handler=f,hide:()=>{document.hidden=true;events.get("visibilitychange")();},show:()=>{document.hidden=false;events.get("visibilitychange")();},pagehide:()=>winEvents.get("pagehide")()};
}
test("wrong-seat and old-generation responses are rejected before snapshot acceptance",async()=>{const h=await harness(source,deps);ok(h.api.load(lobbyFor(),frameFor()));ok(!h.api.accept(frameFor({r:2,id:"b"})));ok(!h.api.accept(frameFor({g:2,r:2})));eq(h.api.latest().revision,1);h.advance(1200);ok(!h.api.fresh());h.api.render();eq(h.get("game").inert,true);const n=h.requests.length;eq(await h.api.action({type:"NOTE"}),false);await h.api.control("LAB_RESET");eq(h.requests.length,n);});
test("replacement is terminal for lobby polling, actions, reset, and late action responses",async()=>{const h=await harness(source,deps);ok(h.api.load(lobbyFor(),frameFor()));let release;h.handle(()=>new Promise(r=>release=r));const pending=h.api.action({type:"NOTE",target:"b",text:"x"});eq(h.requests.length,1);h.api.markReplaced(1);release(response(frameFor({r:2,seq:1})));eq(await pending,false);eq(h.api.latest().revision,1);ok(!h.api.connected());eq(h.get("game").hidden,true);eq(h.get("refresh").disabled,true);eq(h.get("start").disabled,true);eq(h.get("connection").textContent,"此会话已在其他连接打开");await h.api.fetchLobby();await h.api.pollState();await h.api.control("LAB_RESET");eq(await h.api.action({type:"NOTE"}),false);eq(h.requests.length,1);});
test("background invalidates outstanding HTTP request even if same generation later resumes",async()=>{const h=await harness(source,deps);h.api.load(lobbyFor(),frameFor());let reject;h.handle(()=>new Promise((r,j)=>reject=j));const p=h.api.action({type:"NOTE",target:"b",text:"x"});h.hide();h.document.hidden=false;h.api.load(lobbyFor(),frameFor({r:3}));reject(Error("network timeout"));eq(await p,false);eq(h.requests.length,1);eq(h.api.latest().revision,3);ok(h.api.connected());});
test("old vote callback cannot submit into a newer meeting even with identical voters",async()=>{const h=await harness(source,deps);h.api.load(lobbyFor(),frameFor({phase:"MEETING",deadline:2000}));const old=h.get("votes").children[0];h.api.accept(frameFor({r:2,phase:"MEETING",deadline:4000}));old.event("click");eq(h.requests.length,0);const fresh=h.get("votes").children[0];h.handle(async()=>response(frameFor({r:3,phase:"MEETING",deadline:4000,seq:1})));fresh.event("click");eq(h.requests[0].body.message,{type:"VOTE",target:"b",voteDeadline:4000});});
test("text draft retained on failure and cleared only after acknowledged unchanged submission",async()=>{const h=await harness(source,deps);h.api.load(lobbyFor(),frameFor());const field=h.get("text");field.value="hello";h.handle(async(path)=>path==="/api/lab/command"?response({error:"TEXT_RATE"},429):response(frameFor({r:2})));await h.get("text-form").event("submit");eq(field.value,"hello");let release;h.handle(()=>new Promise(r=>release=r));const p=h.get("text-form").event("submit");field.value="new draft";release(response(frameFor({r:3,seq:1})));await p;eq(field.value,"new draft");h.handle(async()=>response(frameFor({r:4,seq:2})));await h.get("text-form").event("submit");eq(field.value,"");});
test("host start carries current lobby generation after reset",async()=>{const h=await harness(source,deps);h.api.load(lobbyFor(2,false),frameFor({g:1}));h.get("lab-suite").value="FULL";h.get("exile-mode").value="OPEN";h.handle(async path=>path==="/api/lab/command"?response(frameFor({g:3})):response(lobbyFor(2,false)));await h.api.control("LAB_START");eq(h.requests[0].body,{type:"LAB_START",generation:2,suite:"FULL",exileMode:"OPEN"});});
test("cancel action carries exact active task session",async()=>{const h=await harness(source,deps),f=frameFor();f.state.round.tasks=[{id:"t",type:"WIRE",completed:false}];f.state.round.activeTask={sessionId:"new-session",taskId:"t",seq:0,done:false,challenge:{left:["red"],right:["red"],links:[null]}};h.api.load(lobbyFor(),f);h.handle(async()=>response(frameFor({r:2,seq:1})));h.get("cancel-task").event("click");eq(h.requests[0].body.message,{type:"CANCEL_TASK",sessionId:"new-session"});});

test("automatic meter confirmation only requests a due server validation and ignores an old button",async()=>{
 const h=await harness(source,deps),f=frameFor();
 f.state.round.activeDefuse={sessionId:"meter-a",taskId:"x",seq:1,done:false,expires:5000,challenge:{value:.6,at:50,decayPerMs:.0001,dwell:0,dwellMs:1000,slot:2}};
 h.api.load(lobbyFor(),f);
 // The last 100ms timer is the meter-confirmation scheduler.
 const run=h.timers.filter(t=>t.ms===100).at(-1).fn;
 const old=h.get("challenge").children.at(-1);
 run();eq(h.requests.length,0);
 const next=frameFor({r:2});next.state.round.activeDefuse={...f.state.round.activeDefuse,sessionId:"meter-b"};
 h.api.accept(next);old.event("click");eq(h.requests.length,0);
 const due=frameFor({r:22});due.state.round.activeDefuse={...next.state.round.activeDefuse};
 h.api.accept(due);h.handle(async()=>response(frameFor({r:23,seq:1})));
 run();eq(h.requests.length,1);eq(h.requests[0].body.message,{type:"STEP_DEFUSE",sessionId:"meter-b",seq:2,action:{type:"UPDATE"}});
 for(let i=0;i<10;i++)await Promise.resolve();
});
