import test from 'node:test';
import assert from 'node:assert/strict';
import {readJson,RequestBodyError} from '../src/request-body.mjs';

function request({type='application/json',length,parts=[]}={}){
 let resumed=false,read=0;
 const req={headers:{'content-type':type,...(length===undefined?{}:{'content-length':String(length)})},resume(){resumed=true;},async *[Symbol.asyncIterator](){for(const part of parts){read++;yield Buffer.from(part);}}};
 return {req,resumed:()=>resumed,read:()=>read};
}
test('valid JSON objects and charset content type are accepted',async()=>{
 const f=request({type:'application/json; charset=utf-8',parts:['{"name":"host"}']});
 assert.deepEqual(await readJson(f.req),{name:'host'});assert.equal(f.resumed(),false);
});
test('UTF-8 JSON uses byte limits and accepts an exact-size payload',async()=>{
 const body=JSON.stringify({name:'玩家'}),size=Buffer.byteLength(body);
 const f=request({length:size,parts:[body]});
 assert.deepEqual(await readJson(f.req,size),{name:'玩家'});
 await assert.rejects(readJson(request({parts:[body]}).req,size-1),e=>e.code==='BODY_TOO_LARGE'&&e.status===413);
});
test('unsupported content type drains the unread request before returning 415',async()=>{
 const f=request({type:'text/plain',parts:['ignored']});
 await assert.rejects(readJson(f.req),e=>e instanceof RequestBodyError&&e.code==='JSON_REQUIRED'&&e.status===415);
 assert.equal(f.resumed(),true);assert.equal(f.read(),0);
});
test('oversized content length drains without reading the body',async()=>{
 const f=request({length:5000,parts:['ignored']});
 await assert.rejects(readJson(f.req,4096),e=>e.code==='BODY_TOO_LARGE'&&e.status===413);
 assert.equal(f.resumed(),true);assert.equal(f.read(),0);
});
test('chunked overflow stops buffering at the first oversized chunk and drains remainder',async()=>{
 const f=request({parts:['a'.repeat(3000),'b'.repeat(3000),'c'.repeat(3000)]});
 await assert.rejects(readJson(f.req,4096),e=>e.code==='BODY_TOO_LARGE'&&e.status===413);
 assert.equal(f.resumed(),true);assert.equal(f.read(),2);
});
test('invalid JSON, scalar and array payloads are rejected',async()=>{
 for(const body of ['{','null','1','[]']){
  const f=request({parts:[body]});
  await assert.rejects(readJson(f.req),e=>e.code==='INVALID_JSON'&&e.status===400);
 }
});
test('invalid content length and invalid parser limits fail closed',async()=>{
 const f=request({length:'2.5',parts:['{}']});
 await assert.rejects(readJson(f.req),e=>e.code==='INVALID_CONTENT_LENGTH'&&e.status===400);
 await assert.rejects(readJson(request().req,0),/INVALID_BODY_LIMIT/);
});
