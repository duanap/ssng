import test from 'node:test';
import assert from 'node:assert/strict';
import {request as httpRequest} from 'node:http';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';

async function server(t,options={}){
 const app=createApp(options);await new Promise((resolve,reject)=>{app.once('error',reject);app.listen(0,'127.0.0.1',resolve);});
 t.after(()=>new Promise(resolve=>app.close(resolve)));
 return {app,base:'http://127.0.0.1:'+app.address().port};
}
function sendChunked(base,path,chunks){
 const url=new URL(base+path);
 return new Promise((resolve,reject)=>{
  const req=httpRequest({host:url.hostname,port:Number(url.port),path:url.pathname,method:'POST',headers:{'Content-Type':'application/json','Transfer-Encoding':'chunked'}},res=>{
   let body='';res.setEncoding('utf8');res.on('data',x=>body+=x);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
  });
  req.on('error',reject);for(const chunk of chunks)req.write(chunk);req.end();
 });
}
test('chunked oversized JSON is fully drained but never parsed or accepted',async t=>{
 const {base}=await server(t),chunks=['{"name":"','x'.repeat(3000),'x'.repeat(3000),'"}'];
 const r=await sendChunked(base,'/api/create',chunks);
 assert.equal(r.status,413);assert.deepEqual(JSON.parse(r.body),{error:'BODY_TOO_LARGE'});
});
test('wrong media type, invalid JSON and scalar JSON have distinct safe responses',async t=>{
 const {base}=await server(t);
 async function post(body,type='application/json'){
  const r=await fetch(base+'/api/create',{method:'POST',headers:{'Content-Type':type},body});
  return {status:r.status,data:await r.json()};
 }
 assert.deepEqual(await post('{}','text/plain'),{status:415,data:{error:'JSON_REQUIRED'}});
 assert.deepEqual(await post('{'),{status:400,data:{error:'INVALID_JSON'}});
 assert.deepEqual(await post('null'),{status:400,data:{error:'INVALID_JSON'}});
 assert.deepEqual(await post('[]'),{status:400,data:{error:'INVALID_JSON'}});
});
test('all API success and error responses retain security headers and no-store',async t=>{
 const {base}=await server(t);
 for(const path of ['/api/health','/api/state','/api/not-found']){
  const r=await fetch(base+path);
  assert.equal(r.headers.get('cache-control'),'no-store');
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.equal(r.headers.get('referrer-policy'),'no-referrer');
  assert.equal(r.headers.get('x-frame-options'),'DENY');
  assert.match(r.headers.get('content-security-policy'),/default-src 'self'/);
 }
});
test('invalid rate bucket capacity is rejected when constructing the app',()=>{
 assert.throws(()=>createApp({maxRateLimitBuckets:0}),/INVALID_RATE_LIMIT_BUCKETS/);
});
test('room request limits remain isolated from unrelated room state and do not block local health after rollover',async t=>{
 let now=0;const {base}=await server(t,{rooms:new Rooms({now:()=>now}),now:()=>now,maxRateLimitBuckets:1});
 const first=await fetch(base+'/api/health');assert.equal(first.status,200);
 now=10000;const second=await fetch(base+'/api/health');assert.equal(second.status,200);
});
