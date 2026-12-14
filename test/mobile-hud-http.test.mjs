import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
test('HUD CSS and entry remain loopback lab assets; normal server denies access',async()=>{
 for(const rooms of [new Rooms(),new Rooms({labFactory:createFixtureMatch})]){
  const server=createApp({rooms});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
   const url='http://127.0.0.1:'+server.address().port;
   const css=await fetch(url+'/client-hud.css');assert.equal(css.status,rooms.labEnabled?200:404);
   if(rooms.labEnabled){assert.match(await css.text(),/sg-joystick/);const page=await fetch(url+'/lab');assert.match(await page.text(),/mobile-hud-open/);assert.equal((await fetch(url+'/client-hud.css',{headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404);}
   else assert.equal((await fetch(url+'/client-bundle.js')).status,404);
  }finally{await new Promise(r=>server.close(r));}
 }
});
