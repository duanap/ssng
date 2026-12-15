import test from 'node:test';
import assert from 'node:assert/strict';
import {KeyboardControls} from '../client3d/keyboard-controls.mjs';
const event=(key,options={})=>({key,preventDefault(){this.prevented=true;},...options});
test('desktop HUD moves with both key sets, normalizes diagonals and releases on permission loss',()=>{
 let allowed=true;const events=[],k=new KeyboardControls({canMove:()=>allowed,move:(x,z)=>events.push(['move',x,z]),turn:x=>events.push(['turn',x]),stop:()=>events.push(['stop'])});
 assert.ok(k.down(event('w')));assert.deepEqual(events.at(-1),['move',0,1]);
 k.down(event('ArrowRight'));assert.deepEqual(events.at(-1),['move',1/Math.hypot(1,1),1/Math.hypot(1,1)]);
 k.down(event('ArrowUp'));k.up(event('w'));assert.deepEqual(events.at(-1),['move',1/Math.hypot(1,1),1/Math.hypot(1,1)]);
 k.up(event('ArrowUp'));assert.deepEqual(events.at(-1),['move',1,0]);
 k.down(event('q'));assert.deepEqual(events.at(-1),['turn',-.08]);k.up(event('q'));
 allowed=false;k.up(event('ArrowRight'));assert.deepEqual(events.at(-1),['stop']);assert.equal(k.active,false);
 allowed=true;assert.equal(k.down(event('ArrowRight',{repeat:true})),false);assert.equal(k.active,false);
 assert.ok(k.down(event('ArrowRight')));k.cancel();assert.equal(k.active,false);assert.deepEqual(events.at(-1),['stop']);
 assert.equal(k.down(event('w',{target:{isContentEditable:true}})),false);assert.equal(k.down(event('w',{ctrlKey:true})),false);
});
