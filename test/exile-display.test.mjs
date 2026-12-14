import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_EXILE_MODE,isExileMode,exileModeName,exileNotice} from '../public/exile-mode.js';

test('only explicit open/hidden modes are accepted; legacy default stays hidden',()=>{
 assert.equal(DEFAULT_EXILE_MODE,'HIDDEN');
 assert.equal(exileModeName('OPEN'),'明牌');assert.equal(exileModeName('HIDDEN'),'暗牌');
 for(const mode of [null,undefined,false,1,{},[], 'open','BAD'])assert.equal(isExileMode(mode),false);
 assert.equal(exileModeName(null),'未确认');
});
test('open notice displays only explicit known exile role and does not mutate source',()=>{
 const exile=Object.freeze({id:'a',role:'SOLDIER'}),players=Object.freeze([Object.freeze({id:'a',name:'甲',role:'IMPOSTOR'})]);
 assert.equal(exileNotice('OPEN',exile,players),'甲 被放逐 · 身份：特种兵');
 assert.equal(exileNotice('OPEN',{id:'a',role:'IMPOSTOR'},players),'甲 被放逐 · 身份：内鬼');
 assert.equal(exileNotice('OPEN',{id:'a',role:'SPY'},players),'甲 被放逐 · 身份：双面间谍');
 assert.equal(exileNotice('OPEN',{id:'a'},players),'甲 被放逐 · 身份未公开');
});
test('hidden mode never displays role even if malformed projection carries one',()=>{
 for(const role of ['SOLDIER','IMPOSTOR','SPY','toString','__proto__'])assert.equal(exileNotice('HIDDEN',{id:'a',role},[{id:'a',name:'甲',role}]),'甲 被放逐 · 身份未公开');
 for(const role of ['toString','__proto__','UNKNOWN'])assert.equal(exileNotice('OPEN',{id:'a',role},[]),'a 被放逐 · 身份未公开');
});
test('unknown mode or invalid exile never creates announcement',()=>{
 assert.equal(exileNotice('BAD',{id:'a',role:'IMPOSTOR'}),null);
 assert.equal(exileNotice('OPEN',null),null);
 assert.equal(exileNotice('OPEN',{id:''}),null);
 assert.equal(exileNotice('HIDDEN',{id:12}),null);
 assert.equal(exileNotice('HIDDEN',{id:'abcdefgh'},null),'abcdef 被放逐 · 身份未公开');
});
