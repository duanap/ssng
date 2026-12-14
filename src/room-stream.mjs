import {RoomError} from './rooms.mjs';
// Authenticated, versioned NDJSON lobby updates. No gameplay state or token is broadcast.
export class RoomStreams {
  #rooms; #now; #entries=new Map();
  constructor(rooms,{now=Date.now,heartbeatMs=2000,capacity=1000}={}){this.#rooms=rooms;this.#now=now;this.heartbeatMs=heartbeatMs;this.capacity=capacity;}
  get size(){return this.#entries.size;}
  #remove(token,entry){if(this.#entries.get(token)===entry)this.#entries.delete(token);}
  #send(token,entry,frame){
    if(entry.res.destroyed||entry.res.writableEnded){this.#remove(token,entry);return false;}
    if(!entry.res.write(JSON.stringify(frame)+'\n')){this.#remove(token,entry);entry.res.destroy();return false;}
    entry.sentAt=this.#now();return true;
  }
  open(token,res){
    const state=this.#rooms.state(token),old=this.#entries.get(token);
    if(!old&&this.size>=this.capacity)throw new RoomError('STREAM_CAPACITY',503);
    if(old){this.#remove(token,old);if(!old.res.destroyed&&!old.res.writableEnded)old.res.end(JSON.stringify({type:'error',code:'TRANSPORT_REPLACED'})+'\n');}
    const entry={res,version:state.version,sentAt:this.#now()};this.#entries.set(token,entry);
    res.once('close',()=>this.#remove(token,entry));
    res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'});res.flushHeaders();
    this.#send(token,entry,{type:'state',state});
  }
  refresh(){
    for(const [token,entry] of this.#entries){
      if(entry.res.destroyed||entry.res.writableEnded){this.#remove(token,entry);continue;}
      try{
        const state=this.#rooms.state(token);
        if(state.version!==entry.version){entry.version=state.version;this.#send(token,entry,{type:'state',state});}
        else if(this.#now()-entry.sentAt>=this.heartbeatMs)this.#send(token,entry,{type:'heartbeat'});
      }catch(err){this.#remove(token,entry);if(!entry.res.destroyed&&!entry.res.writableEnded)entry.res.end(JSON.stringify({type:'error',code:err instanceof RoomError?err.code:'INTERNAL_ERROR'})+'\n');}
    }
  }
  closeAll(){for(const [token,entry] of this.#entries){this.#remove(token,entry);entry.res.end();}}
}
