// Desktop input for the same authoritative HUD host as the touch controls.
const movement=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
const turning=new Set(['q','e']);
const keyOf=e=>String(e.key??'').toLowerCase();
const editing=e=>!!(e.isComposing||e.target?.isContentEditable||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'));
export class KeyboardControls{
 #keys=new Set();#canMove;#move;#turn;#stop;#stick;
 constructor({canMove,move,turn,stop,stick=()=>{}}){
  this.#canMove=canMove;this.#move=move;this.#turn=turn;this.#stop=stop;this.#stick=stick;
 }
 get active(){return this.#keys.size>0;}
 #apply(){
  const has=(a,b)=>this.#keys.has(a)||this.#keys.has(b);
  const x=Number(has('d','arrowright'))-Number(has('a','arrowleft')),z=Number(has('w','arrowup'))-Number(has('s','arrowdown'));
  const scale=Math.max(1,Math.hypot(x,z)),v={x:x/scale,z:z/scale};
  this.#stick(v);if(x||z)this.#move(v.x,v.z);else this.#stop();
 }
 down(e){
  const k=keyOf(e);if(!movement.has(k)&&!turning.has(k))return false;
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||editing(e)||!this.#canMove()){this.cancel();return false;}
  // A held key from a previous meeting, blur or task must be pressed again.
  if(e.repeat&&!this.#keys.has(k))return false;
  e.preventDefault?.();const wasHeld=this.#keys.has(k);this.#keys.add(k);
  if(turning.has(k)){this.#turn(k==='q'?-.08:.08);}
  else if(!wasHeld)this.#apply();
  return true;
 }
 up(e){
  const k=keyOf(e);if(!this.#keys.delete(k))return false;
  if(editing(e)||!this.#canMove()){this.cancel(true);return true;}
  if(!editing(e))e.preventDefault?.();if(movement.has(k))this.#apply();return true;
 }
 cancel(force=false){
  if(!this.active&&!force)return;
  this.#keys.clear();this.#stick({x:0,z:0});this.#stop();
 }
}
