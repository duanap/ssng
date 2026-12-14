// Cooperative page lifetime fences. The server remains the authority.
export class LabPageFence {
 #epoch=0;#replaced=false;
 get replaced(){return this.#replaced;}
 ticket(){return this.#epoch;}
 invalidate(){this.#epoch++;}
 replace(){if(!this.#replaced){this.#replaced=true;this.invalidate();}}
 current(ticket,{hidden=false,disposed=false}={}){return !this.#replaced&&!hidden&&!disposed&&ticket===this.#epoch;}
}
export function matchesLabFrame(frame,lobby){
 const generation=lobby?.lab?.generation,id=lobby?.self?.id;
 return !!(lobby?.lab?.active&&Number.isSafeInteger(generation)&&generation>0&&frame?.generation===generation&&typeof id==='string'&&id.length>0&&frame.state?.spatial?.self?.id===id&&frame.state?.round?.self?.id===id);
}
export function freshLabFrame(frame,lobby,{connected=false,now,receivedAt,hidden=false,disposed=false,replaced=false}={}){
 return !!(connected&&!hidden&&!disposed&&!replaced&&matchesLabFrame(frame,lobby)&&Number.isFinite(now)&&Number.isFinite(receivedAt)&&now>=receivedAt&&now-receivedAt<1200);
}
export function currentVote(frame,{generation,deadline,target}){
 const m=frame?.state?.round?.meeting,self=frame?.state?.round?.self;
 return !!(frame?.generation===generation&&frame?.state?.round?.phase==='MEETING'&&self?.alive&&m?.phase==='VOTE'&&!m.voted&&Number.isFinite(deadline)&&m.deadline===deadline&&Array.isArray(m.voters)&&m.voters.includes(self.id)&&(target===null||target!==self.id&&m.voters.includes(target)));
}
