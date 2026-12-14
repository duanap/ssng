// Small dependency-free NDJSON parser; handles split UTF-8 and bounded frames.
export class StreamParser {
  #decoder=new TextDecoder('utf-8',{fatal:true});#buffer='';
  push(chunk){
    this.#buffer+=this.#decoder.decode(chunk,{stream:true});const frames=[];let newline;
    while((newline=this.#buffer.indexOf('\n'))>=0){
      const line=this.#buffer.slice(0,newline);this.#buffer=this.#buffer.slice(newline+1);
      if(line.length>65536)throw new Error('STREAM_FRAME_TOO_LARGE');
      if(!line.trim())continue;const frame=JSON.parse(line);
      if(!frame||!['state','heartbeat','error'].includes(frame.type))throw new Error('STREAM_INVALID_FRAME');frames.push(frame);
    }
    if(this.#buffer.length>65536)throw new Error('STREAM_FRAME_TOO_LARGE');return frames;
  }
}
export function chooseState(previous,next){
  if(!next||typeof next.code!=='string'||!Number.isSafeInteger(next.version)||next.version<0||typeof next.self?.id!=='string'||!Array.isArray(next.players))throw new Error('STREAM_INVALID_STATE');
  if(previous&&(previous.code!==next.code||previous.self.id!==next.self.id||previous.version>next.version))return previous;
  return next;
}
