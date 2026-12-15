// Original, local-only synthesized feedback. No remote positions or hidden roles.
const cues={step:[[105,0,.055]],task:[[440,0,.09],[660,.10,.13]],skill:[[220,0,.09],[150,.09,.11]],meeting:[[330,0,.14],[330,.20,.14]],result:[[392,0,.11],[523,.12,.11],[659,.24,.20]]};
const skills=new Set(['ELIMINATE','SABOTAGE','FIRE_PISTOL','ENTER_PASSAGE','EXIT_PASSAGE']);
export class GameAudio{
 constructor({createContext=()=>new (globalThis.AudioContext??globalThis.webkitAudioContext)()}={}){this.createContext=createContext;this.context=null;this.master=null;this.enabled=false;this.closed=false;this.epoch=0;this.previous=null;this.distance=0;this.lastStep=-Infinity;}
 async enable(){
  if(this.closed)return false;
  if(this.enabled)return true;
  const epoch=++this.epoch;
  let context;
  try{
   context=this.createContext();const master=context.createGain();master.gain.value=.16;master.connect(context.destination);
   await context.resume();
   if(this.closed||epoch!==this.epoch||context.state!=='running'){void Promise.resolve(context.close()).catch(()=>{});return false;}
   this.context=context;this.master=master;this.enabled=true;this.reset();return true;
  }catch{if(context)try{await context.close();}catch{}return false;}
 }
 disable(){++this.epoch;this.enabled=false;const context=this.context;this.context=null;this.master=null;this.reset();if(context)try{void Promise.resolve(context.close()).catch(()=>{});}catch{}}
 close(){this.closed=true;this.disable();}
 reset(){this.previous=null;this.distance=0;this.lastStep=-Infinity;}
 silence(){this.reset();if(this.master)this.master.gain.value=0;}
 play(name){
  if(!this.enabled||this.context?.state!=='running'||!this.master||!cues[name])return;
  try{
   const context=this.context,start=context.currentTime;
   for(const [frequency,offset,duration] of cues[name]){
    const oscillator=context.createOscillator(),gain=context.createGain(),at=start+offset;
    oscillator.type=name==='step'?'triangle':'sine';oscillator.frequency.value=frequency;
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.18,at+.008);gain.gain.exponentialRampToValueAtTime(.001,at+duration);
    oscillator.connect(gain);gain.connect(this.master);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(at);oscillator.stop(at+duration+.01);
   }
  }catch{/* Audio must never interrupt a game action. */}
 }
 observe(hud,position,now,{visible=true}={}){
  if(!visible||!hud?.fresh||!Number.isFinite(now)){this.silence();return;}
  if(this.master)this.master.gain.value=.16;
  const moving=hud.phase==='ACTION'&&hud.alive&&!hud.inside&&!hud.task&&Number.isFinite(position?.x)&&Number.isFinite(position?.z);
  const next={generation:hud.generation,phase:hud.phase,completed:new Set((hud.tasks??[]).filter(t=>t.completed).map(t=>t.id)),position:moving?{x:position.x,z:position.z}:null,now};
  const previous=this.previous;this.previous=next;
  if(!previous||previous.generation!==next.generation||now<previous.now||now-previous.now>500){this.distance=0;this.lastStep=-Infinity;return;}
  if(next.phase!==previous.phase){this.distance=0;this.lastStep=-Infinity;if(next.phase==='MEETING')this.play('meeting');else if(next.phase==='ENDED')this.play('result');return;}
  if([...next.completed].some(id=>!previous.completed.has(id)))this.play('task');
  if(!previous.position||!next.position){this.distance=0;return;}
  const delta=Math.hypot(next.position.x-previous.position.x,next.position.z-previous.position.z);
  if(delta>2){this.distance=0;return;}
  this.distance+=delta;
  if(delta>0&&this.distance>=.55&&now-this.lastStep>=330){this.distance=0;this.lastStep=now;this.play('step');}
 }
 acknowledge(message,ok,hud,generation,epoch){if(ok===true&&epoch===this.epoch&&hud?.fresh&&hud.generation===generation&&hud.phase==='ACTION'&&skills.has(message?.type))this.play('skill');}
}
