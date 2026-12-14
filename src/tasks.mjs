import {randomBytes,randomInt} from 'node:crypto';
const ensure = (ok, code) => { if (!ok) throw new Error(code); };
const copy = value => structuredClone(value);
// Generic authority boundary, not a claim about original task distribution.
export class TaskBook {
  #tasks = new Map(); #byOwner=new Map(); #total=0; #completed=0; #defs; #sessions = new Map(); #eligible; #ttl;
  constructor({tasks, definitions, eligible, ttlMs}) {
    ensure(Array.isArray(tasks) && definitions instanceof Map && typeof eligible === 'function' && Number.isSafeInteger(ttlMs) && ttlMs > 0, 'INVALID_TASK_POLICY');
    this.#defs = new Map(definitions); this.#eligible = eligible; this.#ttl = ttlMs;
    for (const t of tasks) {
      const def = this.#defs.get(t.type);
      ensure(typeof t.id === 'string' && t.id && typeof t.owner === 'string' && t.owner && typeof t.counted === 'boolean' && !this.#tasks.has(t.id) && def && ['create','step','view'].every(k=>typeof def[k]==='function'), 'INVALID_TASK');
      const task={...t,completed:false};
      this.#tasks.set(t.id,task);
      if(!this.#byOwner.has(t.owner))this.#byOwner.set(t.owner,[]);
      this.#byOwner.get(t.owner).push(task);
      if(task.counted)this.#total++;
    }
  }
  progress() { return {completed:this.#completed,total:this.#total}; }
  list(actor) { return (this.#byOwner.get(actor)??[]).map(t=>({id:t.id,type:t.type,completed:t.completed})); }
  active(actor,now) {
    const s=this.#sessions.get(actor);
    if(!s||s.done||now>=s.expires)return null;
    return this.#view(s);
  }
  cancel(actor) { this.#sessions.delete(actor); }
  cancelAll() { this.#sessions.clear(); }
  #assertEligible(actor,t,now) { ensure(Number.isFinite(now) && t?.owner===actor && this.#eligible(actor,{id:t.id,type:t.type},now)===true, 'TASK_FORBIDDEN'); }
  begin(actor,id,now) {
    const task = this.#tasks.get(id); this.#assertEligible(actor,task,now);
    ensure(!task.completed,'TASK_COMPLETED');
    const prev = this.#sessions.get(actor);
    ensure(!prev || prev.done || now >= prev.expires, 'TASK_ACTIVE');
    const definition = this.#defs.get(task.type), data = definition.create(now);
    const session = {id:randomBytes(18).toString('base64url'),task,definition,data,seq:0,now,expires:now+this.#ttl,done:false,ack:null};
    const view = this.#view(session); this.#sessions.set(actor,session); return view;
  }
  #view(s) { return {sessionId:s.id,taskId:s.task.id,seq:s.seq,expires:s.expires,done:s.done,challenge:copy(s.definition.view(copy(s.data)))}; }
  step(actor,sessionId,seq,action,now) {
    const s = this.#sessions.get(actor);
    ensure(s && s.id===sessionId,'TASK_SESSION'); this.#assertEligible(actor,s.task,now);
    ensure(now>=s.now && now<s.expires,'TASK_EXPIRED');
    ensure(Number.isSafeInteger(seq) && seq>=1,'TASK_SEQUENCE');
    let actionKey;try{actionKey=JSON.stringify(action);}catch{throw Error('INVALID_TASK_ACTION');}
    if (seq===s.seq) {ensure(actionKey===s.actionKey,'TASK_SEQUENCE_CONFLICT');return copy(s.ack);}
    ensure(!s.done && seq===s.seq+1,'TASK_SEQUENCE');
    const next=s.definition.step(copy(s.data),copy(action),now);
    ensure(next && typeof next.done==='boolean' && Object.hasOwn(next,'data'),'INVALID_TASK_RESULT');
    const draft={...s,data:next.data,seq,now,done:next.done,actionKey};
    const ack=this.#view(draft); draft.ack=copy(ack);
    if(draft.done&&!draft.task.completed){draft.task.completed=true;if(draft.task.counted)this.#completed++;}
    this.#sessions.set(actor,draft); return ack;
  }
}
// 3x3 observed grid; path/layout and exact success policy are supplied by caller.
const N=1,E=2,S=4,W=8;
const dirs=[[0,-1,N,S],[1,0,E,W],[0,1,S,N],[-1,0,W,E]];
export const rotatePipe = mask => ((mask<<1)&15)|((mask>>3)&1);
function validPipe(grid,entry,exit,requireAll) {
  ensure(Array.isArray(grid)&&grid.length===9&&grid.every(x=>Number.isInteger(x)&&x>=0&&x<=15)&&Number.isInteger(entry)&&entry>=0&&entry<3&&Number.isInteger(exit)&&exit>=0&&exit<3&&typeof requireAll==='boolean','INVALID_PIPE');
}
export function pipeConnected(grid,entry,exit,requireAll) {
  validPipe(grid,entry,exit,requireAll);
  const start=entry*3, end=exit*3+2;
  if (!(grid[start]&W) || !(grid[end]&E)) return false;
  const seen=new Set([start]), queue=[start];
  for(let head=0;head<queue.length;head++) {
    const i=queue[head],x=i%3,y=Math.floor(i/3);
    for(const [dx,dy,bit,opposite] of dirs) {
      const nx=x+dx,ny=y+dy;
      if(nx<0||nx>=3||ny<0||ny>=3||!(grid[i]&bit)) continue;
      const j=ny*3+nx;
      if((grid[j]&opposite)&&!seen.has(j)){seen.add(j);queue.push(j);}
    }
  }
  return seen.has(end)&&(!requireAll||grid.every((m,i)=>!m||seen.has(i)));
}
export function pipeDefinition({solution,entry,exit,requireAll,rand=randomInt}) {
  ensure(pipeConnected(solution,entry,exit,requireAll),'UNSOLVABLE_PIPE');
  const base=[...solution];
  return {
    create(){const grid=base.map(mask=>{const turns=rand(4);ensure(Number.isInteger(turns)&&turns>=0&&turns<4,'INVALID_RANDOM');for(let n=0;n<turns;n++)mask=rotatePipe(mask);return mask;});if(pipeConnected(grid,entry,exit,requireAll)){let changed=false;for(let i=0;i<9;i++){const old=grid[i];grid[i]=rotatePipe(old);if(!pipeConnected(grid,entry,exit,requireAll)){changed=true;break;}grid[i]=old;}ensure(changed,'TRIVIAL_PIPE');}return {grid};},
    view(data){return {grid:[...data.grid],entry,exit};},
    step(data,action){ensure(action?.type==='ROTATE'&&Number.isInteger(action.index)&&action.index>=0&&action.index<9,'INVALID_PIPE_ACTION');data.grid[action.index]=rotatePipe(data.grid[action.index]);return {data,done:pipeConnected(data.grid,entry,exit,requireAll)};}
  };
}
