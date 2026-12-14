// Task mechanic adapters based on historical interaction leads. All layouts, tolerances and policies are explicit. Not verified original implementations.
function ensure(ok,code){if(!ok)throw new Error(code);}

function unique3(values){return Array.isArray(values)&&values.length===3&&values.every(v=>typeof v==="string"&&v.length>0&&v.length<=24)&&new Set(values).size===3;}

function gapPolicy(ms){ensure(Number.isSafeInteger(ms)&&ms>=0,"INVALID_GAP");return ms;}

function timeCheck(data,now,gap){ensure(Number.isFinite(now)&&now>=data.last+gap,"TASK_RATE");data.last=now;}

function circularDistance(a,b){const d=Math.abs(a-b)%1;return Math.min(d,1-d);}

export function passwordDefinition({makeChallenge,submitMode,minGapMs}){
  ensure(typeof makeChallenge==="function"&&["AUTO","CONFIRM"].includes(submitMode),"INVALID_PASSWORD_POLICY");gapPolicy(minGapMs);
  return {
    create(now){
      const {digits,answer,clues}=makeChallenge();
      ensure(unique3(digits)&&digits.every(d=>/^[0-9]$/.test(d))&&unique3(answer)&&answer.every(d=>digits.includes(d))&&Array.isArray(clues)&&clues.length<=12&&clues.every(c=>typeof c==="string"&&c.length<=120)&&Number.isFinite(now),"INVALID_PASSWORD_CHALLENGE");
      return {digits:[...digits],answer:[...answer],clues:[...clues],entry:[],attempts:0,last:now-minGapMs};
    },
    view(d){return {digits:[...d.digits],clues:[...d.clues],entry:[...d.entry],attempts:d.attempts,submitMode};},
    step(d,a,now){
      timeCheck(d,now,minGapMs);
      let submit=false;
      if(a?.type==="DIGIT"){
        ensure(Number.isInteger(a.index)&&a.index>=0&&a.index<3&&!d.entry.includes(d.digits[a.index])&&d.entry.length<3,"INVALID_PASSWORD_ACTION");
        d.entry.push(d.digits[a.index]);submit=submitMode==="AUTO"&&d.entry.length===3;
      }else if(a?.type==="CLEAR")d.entry=[];
      else if(a?.type==="CONFIRM"){ensure(submitMode==="CONFIRM"&&d.entry.length===3,"INVALID_PASSWORD_ACTION");submit=true;}
      else throw Error("INVALID_PASSWORD_ACTION");
      if(!submit)return {data:d,done:false};
      if(d.entry.every((v,i)=>v===d.answer[i]))return {data:d,done:true};
      d.attempts++;d.entry=[];return {data:d,done:false};
    }
  };
}

export function wireDefinition({makeChallenge,allowDisconnect,minGapMs}){
  ensure(typeof makeChallenge==="function"&&typeof allowDisconnect==="boolean","INVALID_WIRE_POLICY");gapPolicy(minGapMs);
  return {
    create(now){const {left,right}=makeChallenge();ensure(unique3(left)&&unique3(right)&&left.every(v=>right.includes(v))&&Number.isFinite(now),"INVALID_WIRE_CHALLENGE");return {left:[...left],right:[...right],links:[null,null,null],last:now-minGapMs};},
    view(d){return {left:[...d.left],right:[...d.right],links:[...d.links],allowDisconnect};},
    step(d,a,now){
      timeCheck(d,now,minGapMs);ensure(Number.isInteger(a?.left)&&a.left>=0&&a.left<3,"INVALID_WIRE_ACTION");
      if(a.type==="DISCONNECT"){ensure(allowDisconnect,"INVALID_WIRE_ACTION");d.links[a.left]=null;}
      else if(a.type==="CONNECT"){
        ensure(Number.isInteger(a.right)&&a.right>=0&&a.right<3,"INVALID_WIRE_ACTION");
        if(d.left[a.left]===d.right[a.right]){d.links[a.left]=a.right;}
      }else throw Error("INVALID_WIRE_ACTION");
      return {data:d,done:d.links.every(v=>v!==null)};
    }
  };
}

export function searchDefinition({makeChallenge,minGapMs}){
  ensure(typeof makeChallenge==="function","INVALID_SEARCH_POLICY");gapPolicy(minGapMs);
  return {
    create(now){const {objects,target}=makeChallenge();ensure(unique3(objects)&&objects.includes(target)&&Number.isFinite(now),"INVALID_SEARCH_CHALLENGE");return {objects:[...objects],target,checked:[],last:now-minGapMs};},
    view(d){return {objects:[...d.objects],checked:[...d.checked]};},
    step(d,a,now){timeCheck(d,now,minGapMs);ensure(a?.type==="SEARCH"&&d.objects.includes(a.object)&&!d.checked.includes(a.object),"INVALID_SEARCH_ACTION");d.checked.push(a.object);return {data:d,done:a.object===d.target};}
  };
}

export function motorDefinition({makeChallenge,missPolicy,minGapMs}){
  ensure(typeof makeChallenge==="function"&&["KEEP","RESET"].includes(missPolicy),"INVALID_MOTOR_POLICY");gapPolicy(minGapMs);
  return {
    create(now){
      const rings=makeChallenge();
      ensure(Number.isFinite(now)&&Array.isArray(rings)&&rings.length===3&&rings.every(r=>Number.isFinite(r.periodMs)&&r.periodMs>=200&&Number.isFinite(r.offset)&&r.offset>=0&&r.offset<1&&Number.isFinite(r.target)&&r.target>=0&&r.target<1&&Number.isFinite(r.tolerance)&&r.tolerance>0&&r.tolerance<.5&&[1,-1].includes(r.direction)),"INVALID_MOTOR_CHALLENGE");
      return {rings:rings.map(r=>({...r})),start:now,last:now-minGapMs,index:0,misses:0};
    },
    view(d){return {rings:d.rings.map(r=>({...r})),start:d.start,index:d.index,misses:d.misses};},
    step(d,a,now){
      timeCheck(d,now,minGapMs);ensure(a?.type==="STOP"&&a.ring===d.index&&d.index<3&&now>=d.start,"INVALID_MOTOR_ACTION");
      const r=d.rings[d.index],phase=((r.offset+r.direction*(now-d.start)/r.periodMs)%1+1)%1;
      if(circularDistance(phase,r.target)<=r.tolerance+1e-12)d.index++;
      else{d.misses++;if(missPolicy==="RESET")d.index=0;}
      return {data:d,done:d.index===3};
    }
  };
}

export function meterDefinition({makeChallenge,minGapMs}){
  ensure(typeof makeChallenge==="function","INVALID_METER_POLICY");gapPolicy(minGapMs);
  return {
    create(now){
      const p=makeChallenge();
      ensure(Number.isFinite(now)&&p&&["initial","gain","decayPerMs","dwellMs","slot"].every(k=>Number.isFinite(p[k]))&&p.initial>=0&&p.initial<=1&&p.gain>0&&p.gain<=1&&p.decayPerMs>0&&p.dwellMs>0&&Number.isInteger(p.slot)&&p.slot>=0&&p.slot<4,"INVALID_METER_CHALLENGE");
      return {p:{initial:p.initial,gain:p.gain,decayPerMs:p.decayPerMs,dwellMs:p.dwellMs,slot:p.slot},value:p.initial,last:now,lastTap:now-minGapMs,dwell:0};
    },
    view(d){return {value:d.value,at:d.last,dwell:d.dwell,slot:d.p.slot,gain:d.p.gain,decayPerMs:d.p.decayPerMs,dwellMs:d.p.dwellMs};},
    step(d,a,now){
      ensure(Number.isFinite(now)&&now>=d.last&&["TAP","UPDATE"].includes(a?.type),"INVALID_METER_ACTION");
      const dt=now-d.last,p=d.p,lo=p.slot/4,hi=(p.slot+1)/4,rate=p.decayPerMs;
      const entry=Math.max(0,(d.value-hi)/rate),exit=lo===0?Infinity:(d.value-lo)/rate;
      const inside=Math.max(0,Math.min(dt,exit)-Math.min(dt,entry));
      const startsInside=d.value>=lo&&d.value<=hi;
      const accumulated=(startsInside?d.dwell:0)+inside;
      // Guard only sub-microsecond floating-point error at an exact boundary.
      const done=accumulated+1e-6>=p.dwellMs;
      const value=Math.max(0,d.value-rate*dt);
      d.dwell=value>=lo&&value<=hi?accumulated:0;d.value=value;d.last=now;
      if(!done&&a.type==="TAP"){
        ensure(now>=d.lastTap+minGapMs,"TASK_RATE");
        const before=d.value;d.lastTap=now;d.value=Math.min(1,d.value+p.gain);
        if(before<lo||before>hi||d.value<lo||d.value>hi)d.dwell=0;
      }
      return {data:d,done};
    }
  };
}

// 2021-04-28 historical guide describes four sliders aligned to center.
// Numeric range, tolerance, initial offsets and rate are engineering parameters.
export function archiveDefinition({makeChallenge,tolerance,minGapMs}){
 ensure(typeof makeChallenge==='function'&&Number.isInteger(tolerance)&&tolerance>=0&&tolerance<=10,'INVALID_ARCHIVE_POLICY');gapPolicy(minGapMs);
 const valid=v=>Number.isInteger(v)&&v>=0&&v<=100,aligned=v=>Math.abs(v-50)<=tolerance;
 return {
  create(now){
   const values=makeChallenge();
   ensure(Number.isFinite(now)&&Array.isArray(values)&&values.length===4&&values.every(valid)&&!values.every(aligned),'INVALID_ARCHIVE_CHALLENGE');
   return {values:[...values],last:now-minGapMs};
  },
  view(d){return {values:[...d.values],center:50,tolerance};},
  step(d,a,now){
   ensure(a?.type==='SLIDE'&&Number.isInteger(a.index)&&a.index>=0&&a.index<4&&valid(a.value),'INVALID_ARCHIVE_ACTION');
   timeCheck(d,now,minGapMs);d.values[a.index]=a.value;
   return {data:d,done:d.values.every(aligned)};
  }
 };
}
