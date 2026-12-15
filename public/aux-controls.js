// Defensive presentation helpers. Server remains the only authority for optional skills.
export function auxiliaryControls(frame){
 const s=frame?.state,r=s?.round,a=s?.auxiliary??{},p=s?.passage,at=s?.spatial?.at;
 const alive=r?.self?.alive===true,action=r?.phase==="ACTION"&&alive,inside=action&&p?.inside===true,free=action&&!inside&&!r.activeTask&&!r.activeDefuse;
 const enemy=r?.self?.role==="IMPOSTOR"||r?.self?.promoted===true;
 const visible=new Set((s?.spatial?.others??[]).map(x=>x.id)),bodies=new Set((s?.bodies??[]).map(x=>x.id)),voters=new Set(r?.meeting?.voters??[]);
 return {inside:!!inside,eliminate:free&&enemy&&Number.isFinite(at)&&at>=r.self.readyAt?(a.eliminateTargets??[]).filter(id=>visible.has(id)):[],report:action&&!inside?(a.reportTargets??[]).filter(id=>bodies.has(id)):[],entry:free&&enemy?(a.passageEntries??[]).filter(x=>typeof x==="string"):[],exit:inside&&enemy&&Number.isFinite(at)&&at>=p.exitReadyAt&&at<p.expiresAt?[...p.exits]:[],monitor:!!(free&&a.monitor===true),pickup:!!(free&&r.pistol?.available&&a.pistolPickup),fire:free&&r.pistol?.held?(a.pistolTargets??[]).filter(id=>visible.has(id)):[],discover:free?(a.inspection?.discover??[]).filter(id=>bodies.has(id)):[],inspect:alive&&r.phase==="MEETING"&&(r.inspection?.credits??0)>0?(a.inspection?.targets??[]).filter(id=>id!==r.self.id&&voters.has(id)):[]};
}

export function monitorSnapshot(frame,ack){
 if(!auxiliaryControls(frame).monitor||!Array.isArray(ack)||ack.length<1||ack.length>64||!ack.every(x=>x&&typeof x.id==="string"&&x.id&&Number.isSafeInteger(x.count)&&x.count>=0&&x.count<=10)||new Set(ack.map(x=>x.id)).size!==ack.length||ack.reduce((n,x)=>n+x.count,0)>10)return null;
 return {generation:frame.generation,at:frame.state.spatial.at,counts:ack.map(x=>({id:x.id,count:x.count}))};
}

export function monitorVisible(frame,record,maxAgeMs=5000){
 return !!(record&&auxiliaryControls(frame).monitor&&record.generation===frame.generation&&Number.isFinite(record.at)&&frame.state.spatial.at>=record.at&&frame.state.spatial.at-record.at<=maxAgeMs);
}
