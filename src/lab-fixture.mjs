// Loopback engineering test only. No original map or role distribution claims.
import {randomInt} from 'node:crypto';
import {MatchSession,assignRoles} from './match-session.mjs';
import {geometry} from './spatial.mjs';
import {wireDefinition,meterDefinition} from './task-mechanics.mjs';
export function createFixtureMatch(roster,now,{random=randomInt}={}){
  // Deliberately neutral test coordinate plane. NOT an underground-base map.
  const n=roster.length,impostors=n>=7?2:1;
  const assigned=assignRoles({players:roster,counts:{SOLDIER:n-impostors,IMPOSTOR:impostors,SPY:0},order:["IMPOSTOR","SPY","SOLDIER"],weight:(r,p)=>r===p?3:1,random});
  const players=assigned.map((p,i)=>({...p,position:{x:2+i*.6,z:2}}));
  const tasks=players.filter(p=>p.role==="SOLDIER").map((p,i)=>({id:"fixture-task-"+i,owner:p.id,type:"WIRE",counted:true}));
  const stations=new Map(tasks.map(t=>[t.id,{...players.find(p=>p.id===t.owner).position}]));
  const resolve=(ids,votes)=>{
    const counts=new Map(ids.map(id=>[id,0]));
    for(const target of votes.values())if(target!==null)counts.set(target,counts.get(target)+1);
    const max=Math.max(...counts.values()),top=ids.filter(id=>counts.get(id)===max);
    return max>ids.length/2&&top.length===1?top[0]:null;
  };
  return new MatchSession({label:"ENGINEERING_FIXTURE",productionAllowed:false,players,communication:{liveAction:false,deadChannel:true,maxText:180,minGapMs:500,historyLimit:40},geometry:geometry({bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:10,maxX:10.4,minZ:0,maxZ:10}],radius:.2}),now,
    spatialPolicy:{speed:4,inputTtlMs:250,maxCatchupMs:100,maxDistance:12},
    interaction:{eliminateRange:1.5,reportRange:2,taskRange:1.5,hallRange:2,defuseRange:1.5,visibleDistance:r=>r.sabotage.smokeMs&&r.self.role==="SOLDIER"?2:12,speedMultiplier:r=>r.sabotage.smokeMs&&r.self.role==="IMPOSTOR"?1.25:1},
    tasks,definitions:new Map([["WIRE",wireDefinition({makeChallenge:()=>({left:["red","green","blue"],right:["blue","green","red"]}),allowDisconnect:true,minGapMs:50})]]),
    stations:{hall:{x:2,z:2},tasks:stations,bombs:new Map([["fixture-east",{x:5,z:2}],["fixture-west",{x:2,z:2}]])},
    roundPolicy:{actionMs:480000,initialCooldownMs:0,eliminateCooldownMs:60000,taskTtlMs:45000,canEliminate:()=>true,canMeet:()=>true,canTask:p=>p.alive,speakerOrder:ids=>ids,resolveOutcome:c=>c[0],clearBodiesOnMeeting:true,revealExile:false,timeoutWinner:"IMPOSTOR",
      meeting:{speechMs:3000,voteMs:10000,allowSelf:false,allowChange:false,earlyClose:true,resolve},
      sabotage:{initialMs:0,cooldownMs:90000,bombMs:60000,smokeMs:12000,taskTtlMs:60000,meetingClock:"PAUSE",blockMeetingDuringBomb:true,endSmokeOnMeeting:true,selectBombPoints:()=>["fixture-east","fixture-west"],canSabotage:()=>true,canDefuse:()=>true,bombDefinition:meterDefinition({makeChallenge:()=>({initial:.1,gain:.5,decayPerMs:.0001,dwellMs:1000,slot:2}),minGapMs:50})}
    }});
}
