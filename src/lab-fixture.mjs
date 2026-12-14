// Loopback engineering test only. No original map or role distribution claims.
import {randomInt} from 'node:crypto';
import {MatchSession,assignRoles} from './match-session.mjs';
import {geometry} from './spatial.mjs';
import {createLabTaskSuite,fixtureTasks} from './lab-task-suite.mjs';
import {DEFAULT_EXILE_MODE,isExileMode} from '../public/exile-mode.js';
export function createFixtureMatch(roster,now,{random=randomInt,suite='QUICK',exileMode=DEFAULT_EXILE_MODE,spyMode=suite==='EXTENDED'}={}){
  if(typeof spyMode!=='boolean')throw Error('INVALID_SPY_MODE');
  if(!isExileMode(exileMode))throw Error('INVALID_EXILE_MODE');
  // Deliberately neutral test coordinate plane. NOT an underground-base map.
  const n=roster.length,impostors=n>=7?2:1,extended=suite==='EXTENDED',spies=spyMode?1:0;
  if(spyMode&&n<3)throw Error('LAB_SPY_MIN_PLAYERS');
  if(extended&&n<3)throw Error('LAB_EXTENDED_MIN_PLAYERS');
  const assigned=assignRoles({players:roster,counts:{SOLDIER:n-impostors-spies,IMPOSTOR:impostors,SPY:spies},order:["IMPOSTOR","SPY","SOLDIER"],weight:(r,p)=>r===p?3:1,random});
  const players=assigned.map((p,i)=>({...p,position:{x:2+i*.6,z:2}}));
  const profile=createLabTaskSuite({suite,random});
  const {tasks,stations}=fixtureTasks(players,suite,profile.types);
  // All positions and thresholds here are synthetic engineering controls, not the original map or rules.
  const advanced=extended?{
    passages:{nodes:new Map([["fixture-A",{x:2,z:2}],["fixture-B",{x:12,z:12}]]),links:new Map([["fixture-A",["fixture-B"]],["fixture-B",["fixture-A"]]]),minMs:500,maxMs:10000,cooldownMs:1000,range:2},
    monitor:{position:{x:2.6,z:2},range:2,regions:[{id:"fixture-west",minX:0,maxX:10,minZ:0,maxZ:20},{id:"fixture-east",minX:10,maxX:20,minZ:0,maxZ:20}],allowed:v=>v.self.role==="SOLDIER"}
  }:{};
  const resolve=(ids,votes)=>{
    const counts=new Map(ids.map(id=>[id,0]));
    for(const target of votes.values())if(target!==null)counts.set(target,counts.get(target)+1);
    const max=Math.max(...counts.values()),top=ids.filter(id=>counts.get(id)===max);
    return max>ids.length/2&&top.length===1?top[0]:null;
  };
  return new MatchSession({...advanced,label:"ENGINEERING_FIXTURE",productionAllowed:false,prediction:true,players,communication:{liveAction:false,deadChannel:true,maxText:180,minGapMs:500,historyLimit:40},geometry:geometry({bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:10,maxX:10.4,minZ:0,maxZ:10}],radius:.2}),now,
    spatialPolicy:{speed:4,inputTtlMs:250,maxCatchupMs:100,maxDistance:12},
    interaction:{...(extended?{pistolPickupRange:2,pistolFireRange:5}:{}),eliminateRange:1.5,reportRange:2,taskRange:1.5,hallRange:2,defuseRange:1.5,visibleDistance:r=>r.sabotage.smokeMs&&r.self.role==="SOLDIER"?2:12,speedMultiplier:r=>r.sabotage.smokeMs&&(r.self.role==="IMPOSTOR"||r.self.promoted)?1.25:1},
    tasks,definitions:profile.definitions,
    stations:{hall:{x:2,z:2},...(extended?{pistol:{x:2.6,z:2}}:{}),tasks:stations,bombs:new Map([["fixture-east",{x:5,z:2}],["fixture-west",{x:2,z:2}]])},
    roundPolicy:{...(spyMode?{spy:{promotionCooldownMs:1000}}:{}),...(extended?{
      pistol:{unlock:p=>p.completed>=1,canPickup:()=>true,canFire:()=>true,allowFriendly:true},
      inspection:{grantOn:"DISCOVER",canGrant:a=>a.alive&&a.role==="SOLDIER",canInspect:(a,b,c)=>a.role==="SOLDIER"&&c.phase==="MEETING",reveal:b=>b.role==="SOLDIER"?"SOLDIER":"IMPOSTOR",expireOnMeetingEnd:true}
    }:{}),actionMs:480000,initialCooldownMs:0,eliminateCooldownMs:60000,taskTtlMs:45000,canEliminate:()=>true,canMeet:()=>true,canTask:p=>p.alive,speakerOrder:ids=>ids,resolveOutcome:c=>c[0],clearBodiesOnMeeting:true,revealExile:exileMode==='OPEN',timeoutWinner:"IMPOSTOR",
      meeting:{speechMs:3000,voteMs:10000,allowSelf:false,allowChange:false,earlyClose:true,resolve},
      sabotage:{initialMs:0,cooldownMs:90000,bombMs:60000,smokeMs:12000,taskTtlMs:60000,meetingClock:"PAUSE",blockMeetingDuringBomb:true,endSmokeOnMeeting:true,selectBombPoints:()=>["fixture-east","fixture-west"],canSabotage:()=>true,canDefuse:()=>true,bombDefinition:profile.emergency}
    }});
}
