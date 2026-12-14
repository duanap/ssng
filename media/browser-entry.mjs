import {Device} from 'mediasoup-client';
import {VoiceClient} from './voice-client.mjs';
export function createBrowserVoice({call,audioRoot,notify}){
 return new VoiceClient({call,notify,deviceFactory:()=>Device.factory(),capture:constraints=>navigator.mediaDevices.getUserMedia(constraints),audioSink:(track,owner)=>{
   const audio=document.createElement('audio');audio.autoplay=true;audio.playsInline=true;audio.dataset.owner=owner;audio.srcObject=new MediaStream([track]);audioRoot.append(audio);
   audio.play().catch(()=>notify('浏览器限制音频播放，请点击启用语音后重试'));
   return ()=>{audio.pause();audio.srcObject=null;audio.remove();};
 }});
}
