// Media must not outlive the current, authenticated, fresh game projection.
export function voicePolicyForFrame(frame,lobby,{connected=false,hidden=false,disposed=false,now,receivedAt,replacedGeneration=0}={}){
 const lab=lobby?.lab,c=frame?.state?.communication,g=frame?.generation;
 if(!connected||hidden||disposed||!lab?.voice||!lab.active||!Number.isSafeInteger(g)||g<1||g!==lab.generation||g===replacedGeneration||!Number.isFinite(now)||!Number.isFinite(receivedAt)||now<receivedAt||now-receivedAt>=1200)return null;
 const id=frame?.state?.round?.self?.id;
 if(typeof id!=='string'||!id||id!==lobby?.self?.id||(frame?.state?.spatial?.self?.id!==undefined&&frame.state.spatial.self.id!==id)||!Number.isSafeInteger(c?.epoch)||c.epoch<1||typeof c.canPublish!=='boolean'||!Array.isArray(c.canSubscribe)||new Set(c.canSubscribe).size!==c.canSubscribe.length||c.canSubscribe.some(p=>typeof p!=='string'||!p||p===id))return null;
 return {generation:g,epoch:c.epoch,publish:c.canPublish,subscribe:[...c.canSubscribe]};
}
