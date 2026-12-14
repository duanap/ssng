import {RoomError} from './rooms.mjs';
// Per-session full snapshots. Independent of command receipts and input sequences.
export class LabStreams {
  #rooms;#entries=new Map();#capacity;
  constructor(rooms,{capacity=1000}={}){this.#rooms=rooms;this.#capacity=capacity;}
  get size(){return this.#entries.size;}
  #drop(token,entry){if(this.#entries.get(token)===entry)this.#entries.delete(token);}
  #destroy(token,entry){this.#drop(token,entry);try{entry.res.destroy();}catch{/* transport is already revoked */}}
  #finish(token,entry,code){
    this.#drop(token,entry);
    try{if(!entry.res.destroyed&&!entry.res.writableEnded)entry.res.end(code?JSON.stringify({type:'error',code})+'\n':undefined);}
    catch{this.#destroy(token,entry);}
  }
  #write(token,entry,frame){
    try{
      if(entry.res.destroyed||entry.res.writableEnded){this.#drop(token,entry);return;}
      if(!entry.res.write(JSON.stringify(frame)+'\n'))this.#destroy(token,entry);
    }catch{this.#destroy(token,entry);}
  }
  closeToken(token){const old=this.#entries.get(token);if(old)this.#finish(token,old,'TRANSPORT_REPLACED');}
  open(token,res,{onOpen=()=>{}}={}){
    const snapshot=this.#rooms.labState(token),old=this.#entries.get(token);
    if(!old&&this.size>=this.#capacity)throw new RoomError('STREAM_CAPACITY',503);
    if(old)this.closeToken(token);
    onOpen(token);
    const entry={res,generation:snapshot.generation};this.#entries.set(token,entry);
    try{
      res.once('close',()=>this.#drop(token,entry));
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'});res.flushHeaders();
      this.#write(token,entry,{type:'state',state:snapshot});
    }catch{this.#destroy(token,entry);}
  }
  refresh({tick=true}={}){
    if(tick)this.#rooms.tickLabs();
    for(const [token,entry] of this.#entries){
      if(entry.res.destroyed||entry.res.writableEnded){this.#drop(token,entry);continue;}
      try{this.#write(token,entry,{type:'state',state:this.#rooms.labFrame(token,entry.generation)});}
      catch(err){this.#finish(token,entry,err instanceof RoomError?err.code:'INTERNAL_ERROR');}
    }
  }
  closeAll(){for(const [token,entry] of this.#entries)this.#finish(token,entry);}
}
