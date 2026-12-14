import {mobileHud} from './game-model.mjs';
// Use only the latest authorized private projection, and do not display old
// message contents once the connection or seat is no longer current.
export function communicationModel(frame,context,voice={}){
 const hud=mobileHud(frame,context),c=frame?.state?.communication,self=frame?.state?.round?.self?.id;
 const valid=!!(hud.fresh&&c&&Number.isSafeInteger(c.epoch)&&c.epoch>0&&typeof c.canPublish==='boolean'&&typeof self==='string');
 const players=valid?(context.players??[]).filter(p=>typeof p.id==='string'&&p.id!==self).map(p=>({id:p.id,name:p.name})):[];
 const name=id=>context.players?.find(p=>p.id===id)?.name??String(id).slice(0,6);
 return {generation:hud.generation,epoch:valid?c.epoch:null,fresh:valid,canText:valid&&c.canPublish&&!context.busy,canNote:valid&&!context.busy,players,
  messages:valid&&Array.isArray(c.messages)?c.messages.map(m=>({id:m.id,name:name(m.from),text:m.text})):[],
  notes:valid&&Array.isArray(c.notes)?c.notes.filter(n=>players.some(p=>p.id===n.target)).map(n=>({target:n.target,name:name(n.target),text:n.text})):[],
  voice:{available:valid&&voice.available===true,busy:!!voice.busy,enabled:!!voice.enabled,microphone:!!voice.microphone,canMic:valid&&c.canPublish&&voice.available===true&&voice.enabled===true&&!voice.busy&&!voice.microphone,status:voice.status??''}};
}
export function communicationIntent(frame,context,request){
 const m=communicationModel(frame,context);
 if(!m.fresh||request.generation!==m.generation)return null;
 if(typeof request.text!=='string'||[...request.text.trim()].length>180||/[\p{C}]/u.test(request.text.trim()))return null;
 const text=request.text.trim();
 if(request.type==='TEXT'&&m.canText&&request.epoch===m.epoch&&text)return {type:'TEXT',epoch:m.epoch,text};
 if(request.type==='NOTE'&&m.canNote&&m.players.some(p=>p.id===request.target))return {type:'NOTE',target:request.target,text};
 return null;
}
