import {RoomError} from './rooms.mjs';
import {monotonicNow} from './clock.mjs';
// Authenticated, versioned NDJSON lobby updates. No gameplay state or token is broadcast.
export class RoomStreams {
  #rooms; #now; #entries=new Map();
  constructor(rooms,{now=monotonicNow,heartbeatMs=2000,capacity=1000}={}){this.#rooms=rooms;this.#now=now;this.heartbeatMs=heartbeatMs;this.capacity=capacity;}
  get size(){return this.#entries.size;}
  #remove(token,entry){if(this.#entries.get(token)===entry)this.#entries.delete(token);}
  #destroy(token,entry){this.#remove(token,entry);try{entry.res.destroy();}catch{/* transport is already revoked */}}
  #finish(token,entry,code){
    this.#remove(token,entry);
    try{if(!entry.res.destroyed&&!entry.res.writableEnded)entry.res.end(code?JSON.stringify({type:'error',code})+'\n':undefined);}
    catch{this.#destroy(token,entry);}
  }
  #send(token,entry,frame){
    try{
      if(entry.res.destroyed||entry.res.writableEnded){this.#remove(token,entry);return false;}
      if(!entry.res.write(JSON.stringify(frame)+'\n')){this.#destroy(token,entry);return false;}
      entry.sentAt=this.#now();return true;
    }catch{this.#destroy(token,entry);return false;}
  }
  open(token,res){
    const state=this.#rooms.state(token),old=this.#entries.get(token);
    if(!old&&this.size>=this.capacity)throw new RoomError('STREAM_CAPACITY',503);
    if(old)this.#finish(token,old,'TRANSPORT_REPLACED');
    const entry={res,version:state.version,sentAt:this.#now()};this.#entries.set(token,entry);
    try{
      res.once('close',()=>this.#remove(token,entry));
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'});res.flushHeaders();
      this.#send(token,entry,{type:'state',state});
    }catch{this.#destroy(token,entry);}
  }
  refresh(){
    for(const [token,entry] of this.#entries){
      if(entry.res.destroyed||entry.res.writableEnded){this.#remove(token,entry);continue;}
      try{
        const state=this.#rooms.state(token);
        if(state.version!==entry.version){entry.version=state.version;this.#send(token,entry,{type:'state',state});}
        else if(this.#now()-entry.sentAt>=this.heartbeatMs)this.#send(token,entry,{type:'heartbeat'});
      }catch(err){this.#finish(token,entry,err instanceof RoomError?err.code:'INTERNAL_ERROR');}
    }
  }
  closeAll(){for(const [token,entry] of this.#entries)this.#finish(token,entry);}
}
