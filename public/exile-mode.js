// The round selects disclosure. The UI never reconstructs a hidden identity.
export const DEFAULT_EXILE_MODE='HIDDEN';
export function isExileMode(value){return value==='OPEN'||value==='HIDDEN';}
export function exileModeName(mode){return mode==='OPEN'?'明牌':mode==='HIDDEN'?'暗牌':'未确认';}
export function exileNotice(mode,exile,players=[]){
 if(!isExileMode(mode)||!exile||typeof exile.id!=='string'||!exile.id)return null;
 const p=Array.isArray(players)?players.find(p=>p?.id===exile.id):null;
 const name=typeof p?.name==='string'&&p.name?p.name:exile.id.slice(0,6);
 const role=mode==='OPEN'&&Object.hasOwn(exile,'role')?({SOLDIER:'特种兵',IMPOSTOR:'内鬼',SPY:'双面间谍'}[exile.role]):null;
 return name+' 被放逐 · '+(typeof role==='string'?'身份：'+role:'身份未公开');
}
