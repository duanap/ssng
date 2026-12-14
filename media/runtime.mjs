import {createWorker} from 'mediasoup';
import {VoiceHub} from '../src/voice-hub.mjs';
// Explicit loopback experiment only; no public media ports.
export async function createMediaRuntime(){
 const port=Number(process.env.SSNG_VOICE_PORT??44444);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('INVALID_VOICE_PORT');
 const worker=await createWorker({logLevel:'warn'});
 try{
   const webRtcServer=await worker.createWebRtcServer({listenInfos:[{protocol:'udp',ip:'127.0.0.1',port},{protocol:'tcp',ip:'127.0.0.1',port}]});
   const hub=new VoiceHub({routerFactory:()=>worker.createRouter({mediaCodecs:[{kind:'audio',mimeType:'audio/opus',clockRate:48000,channels:2}]}),transportOptions:{webRtcServer,enableUdp:true,enableTcp:true,preferUdp:true}});
   let failure=()=>{};
   worker.on('died',()=>{hub.close();failure();});
   return {hub,onFailure(fn){failure=fn;},close(){hub.close();worker.close();}};
 }catch(e){worker.close();throw e;}
}
