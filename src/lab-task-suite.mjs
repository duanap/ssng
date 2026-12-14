// Development-only task profiles; no original distribution or timing claim.
import {randomInt} from 'node:crypto';
import {pipeDefinition} from './tasks.mjs';
import {wireDefinition,passwordDefinition,searchDefinition,motorDefinition,meterDefinition,archiveDefinition} from './task-mechanics.mjs';
function need(ok,code){if(!ok)throw Error(code);}

function shuffled(values,random){
 const out=[...values];for(let i=out.length-1;i>0;i--){const j=random(i+1);need(Number.isInteger(j)&&j>=0&&j<=i,"INVALID_RANDOM");[out[i],out[j]]=[out[j],out[i]];}return out;
}

export function createLabTaskSuite({suite="QUICK",random=randomInt}={}){
 need(["QUICK","FULL","EXTENDED"].includes(suite)&&typeof random==="function","INVALID_LAB_SUITE");
 // QUICK preserves existing fixture IDs and wire layout for the smoke/regression suite.
 const definitions=new Map([["WIRE",wireDefinition({makeChallenge:()=>({left:["red","green","blue"],right:suite==="QUICK"?["blue","green","red"]:shuffled(["red","green","blue"],random)}),allowDisconnect:true,minGapMs:50})]]);
 const types=["WIRE"];
 if(suite!=="QUICK"){
  types.push("PASSWORD","PIPE","BUG_SEARCH","MOTOR","ARCHIVE");
  definitions.set("PASSWORD",passwordDefinition({makeChallenge:()=>{const digits=shuffled(["0","1","2","3","4","5","6","7","8","9"],random).slice(0,3),answer=shuffled(digits,random);return {digits,answer,clues:answer.map((d,i)=>"第 "+(i+1)+" 位："+d)};},submitMode:"CONFIRM",minGapMs:50}));
  // Three-by-three engineering puzzle. The shape and ports are not historical measurements.
  definitions.set("PIPE",pipeDefinition({solution:[12,0,0,3,10,12,0,0,3],entry:0,exit:2,requireAll:true,rand:random}));
  definitions.set("BUG_SEARCH",searchDefinition({makeChallenge:()=>{const objects=shuffled(["toy1","toy2","toy3"],random),index=random(3);need(Number.isInteger(index)&&index>=0&&index<3,"INVALID_RANDOM");return {objects,target:objects[index]};},minGapMs:50}));
  definitions.set("ARCHIVE",archiveDefinition({makeChallenge:()=>Array.from({length:4},(_,i)=>{const n=random(40);need(Number.isInteger(n)&&n>=0&&n<40,"INVALID_RANDOM");return i%2?61+n:n;}),tolerance:2,minGapMs:50}));
  definitions.set("MOTOR",motorDefinition({makeChallenge:()=>[0,1,2].map(i=>{const offset=random(100),target=random(100);need([offset,target].every(v=>Number.isInteger(v)&&v>=0&&v<100),"INVALID_RANDOM");return {periodMs:3000+i*500,offset:offset/100,target:target/100,tolerance:.075,direction:i%2?-1:1};}),missPolicy:"KEEP",minGapMs:100}));
 }
 const emergency=meterDefinition({makeChallenge:()=>({initial:.1,gain:.5,decayPerMs:.0001,dwellMs:1000,slot:2}),minGapMs:50});
 return {types,definitions,emergency};
}

export function fixtureTasks(players,suite,types){
 const soldiers=players.filter(p=>p.role==="SOLDIER"),tasks=[],stations=new Map();
 for(const [i,p] of soldiers.entries())for(const type of types){
  const id="fixture-task-"+i+(suite==="QUICK"?"":"-"+type.toLowerCase());
  tasks.push({id,owner:p.id,type,counted:true});stations.set(id,{...p.position});
 }
 if(suite==="EXTENDED")for(const p of players.filter(p=>p.role==="SPY")){
  const id="fixture-spy-wire";tasks.push({id,owner:p.id,type:"WIRE",counted:false});stations.set(id,{...p.position});
 }
 return {tasks,stations};
}
