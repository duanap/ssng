import {joystickVector} from '../public/lab-client.js';
// Input ownership is by pointer ID, not pointer position or target order.
export class TouchControls{
 #move=null;#look=null;#canMove;#moveFn;#lookFn;#stopFn;#stick;
 constructor({canMove,move,look,stop,stick=()=>{}}){
  if(![canMove,move,look,stop,stick].every(x=>typeof x==='function'))throw Error('INVALID_TOUCH_HOST');
  this.#canMove=canMove;this.#moveFn=move;this.#lookFn=look;this.#stopFn=stop;this.#stick=stick;
 }
 get active(){return !!(this.#move||this.#look);}
 #release(p){try{if(p?.target.hasPointerCapture?.(p.id))p.target.releasePointerCapture(p.id);}catch{}}
 #zero(){this.#stick({x:0,z:0});this.#stopFn();}
 start(kind,e){
  if(!['move','look'].includes(kind)||!this.#canMove()||e.button>0||!Number.isFinite(e.pointerId)||![e.clientX,e.clientY].every(Number.isFinite)||!e.currentTarget)return false;
  if(this.#move?.id===e.pointerId||this.#look?.id===e.pointerId|| (kind==='move'?this.#move:this.#look))return false;
  const target=e.currentTarget,p={id:e.pointerId,x:e.clientX,y:e.clientY,target,radius:42};
  try{target.setPointerCapture(p.id);}catch{return false;}
  if(kind==='move'){
   const width=target.clientWidth;if(Number.isFinite(width)&&width>0)p.radius=Math.max(24,Math.min(60,width*.39));
   this.#move=p;this.#stick({x:0,z:0});this.#moveFn(0,0);
  }else this.#look=p;
  return true;
 }
 drag(kind,e){
  if(!['move','look'].includes(kind))return false;
  const p=kind==='move'?this.#move:this.#look;
  if(!p||p.id!==e.pointerId)return false;
  if(!this.#canMove()){this.cancel();return false;}
  if(![e.clientX,e.clientY].every(Number.isFinite)){this.cancel();return false;}
  if(kind==='move'){
   const v=joystickVector(e.clientX-p.x,e.clientY-p.y,p.radius);this.#stick(v);this.#moveFn(v.x,v.z);
  }else{
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;this.#lookFn(dx,dy);
  }
  return true;
 }
 end(kind,e){
  if(!['move','look'].includes(kind))return false;
  const p=kind==='move'?this.#move:this.#look;if(!p||p.id!==e.pointerId)return false;
  if(kind==='move'){this.#move=null;this.#release(p);this.#zero();}else{this.#look=null;this.#release(p);}
  return true;
 }
 cancel(){
  const m=this.#move,l=this.#look;this.#move=this.#look=null;
  this.#release(m);this.#release(l);this.#zero();
 }
}
