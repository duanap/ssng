import test from 'node:test';
import assert from 'node:assert/strict';
import {readJson,RequestBodyError} from '../src/request-body.mjs';
import {createServer,request as httpRequest,Agent} from 'node:http';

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

test('native HTTP drains an oversized chunked body and reuses the same keep-alive socket',{timeout:8000},async t=>{
 const server=createServer(async(req,res)=>{
  if(req.url==='/health'){res.writeHead(200);res.end('ok');return;}
  try{await readJson(req,4096);res.writeHead(200);res.end('accepted');}
  catch(e){res.writeHead(e.status??500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.code??'INTERNAL_ERROR'}));}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const agent=new Agent({keepAlive:true,maxSockets:1});
 t.after(async()=>{agent.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
 function send(path,chunks){
  return new Promise((resolve,reject)=>{
   const req=httpRequest({host:'127.0.0.1',port:server.address().port,path,method:chunks?'POST':'GET',agent,headers:chunks?{'Content-Type':'application/json','Transfer-Encoding':'chunked'}:{}},res=>{
    let body='';res.setEncoding('utf8');res.on('data',part=>body+=part);res.on('end',()=>resolve({status:res.statusCode,body,remotePort:req.socket.remotePort}));
   });
   req.on('error',reject);for(const chunk of chunks??[])req.write(chunk);req.end();
  });
 }
 const rejected=await send('/large',['{"name":"','x'.repeat(3000),'y'.repeat(3000),'"}']);
 assert.equal(rejected.status,413);assert.deepEqual(JSON.parse(rejected.body),{error:'BODY_TOO_LARGE'});
 const healthy=await send('/health');
 assert.equal(healthy.status,200);assert.equal(rejected.remotePort,healthy.remotePort);
});

test('native HTTP drains an unsupported media type and keeps the connection reusable',{timeout:8000},async t=>{
 const server=createServer(async(req,res)=>{
  if(req.url==='/health'){res.writeHead(200);res.end('ok');return;}
  try{await readJson(req,4096);res.writeHead(200);res.end('accepted');}
  catch(e){res.writeHead(e.status??500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.code??'INTERNAL_ERROR'}));}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const agent=new Agent({keepAlive:true,maxSockets:1});
 t.after(async()=>{agent.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
 const rejected=await new Promise((resolve,reject)=>{
  const req=httpRequest({host:'127.0.0.1',port:server.address().port,path:'/wrong',method:'POST',agent,headers:{'Content-Type':'text/plain','Transfer-Encoding':'chunked'}},res=>{
   let body='';res.setEncoding('utf8');res.on('data',part=>body+=part);res.on('end',()=>resolve({status:res.statusCode,body,remotePort:req.socket.remotePort}));
  });
  req.on('error',reject);req.write('not json');req.end();
 });
 assert.equal(rejected.status,415);assert.deepEqual(JSON.parse(rejected.body),{error:'JSON_REQUIRED'});
 const healthy=await new Promise((resolve,reject)=>{
  const req=httpRequest({host:'127.0.0.1',port:server.address().port,path:'/health',agent},res=>{
   res.resume();res.on('end',()=>resolve({status:res.statusCode,remotePort:req.socket.remotePort}));
  });
  req.on('error',reject);req.end();
 });
 assert.equal(healthy.status,200);assert.equal(rejected.remotePort,healthy.remotePort);
});

test('invalid UTF-8 byte sequences and a UTF-8 BOM are rejected as invalid JSON',async()=>{
 const invalid=[
  Buffer.from([0x7b,0x22,0x78,0x22,0x3a,0xc3,0x28,0x7d]),
  Buffer.from([0x7b,0x22,0x78,0x22,0x3a,0xe2,0x82,0x7d]),
  Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from('{"x":1}')])
 ];
 for(const bytes of invalid){
  const req={headers:{'content-type':'application/json'},async *[Symbol.asyncIterator](){yield bytes;}};
  await assert.rejects(readJson(req),e=>e instanceof RequestBodyError&&e.code==='INVALID_JSON'&&e.status===400);
 }
});

test('native HTTP rejects malformed UTF-8 JSON and reuses the same keep-alive socket',{timeout:8000},async t=>{
 const server=createServer(async(req,res)=>{
  if(req.url==='/health'){res.writeHead(200);res.end('ok');return;}
  try{await readJson(req,4096);res.writeHead(200);res.end('accepted');}
  catch(e){res.writeHead(e.status??500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.code??'INTERNAL_ERROR'}));}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const agent=new Agent({keepAlive:true,maxSockets:1});
 t.after(async()=>{agent.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
 const payload=Buffer.from([0x7b,0x22,0x78,0x22,0x3a,0xc3,0x28,0x7d]);
 const rejected=await new Promise((resolve,reject)=>{
  const req=httpRequest({host:'127.0.0.1',port:server.address().port,path:'/invalid-utf8',method:'POST',agent,headers:{'Content-Type':'application/json','Content-Length':String(payload.length)}},res=>{
   let body='';res.setEncoding('utf8');res.on('data',part=>body+=part);res.on('end',()=>resolve({status:res.statusCode,body,remotePort:req.socket.remotePort}));
  });
  req.on('error',reject);req.end(payload);
 });
 assert.equal(rejected.status,400);assert.deepEqual(JSON.parse(rejected.body),{error:'INVALID_JSON'});
 const healthy=await new Promise((resolve,reject)=>{
  const req=httpRequest({host:'127.0.0.1',port:server.address().port,path:'/health',agent},res=>{
   res.resume();res.on('end',()=>resolve({status:res.statusCode,remotePort:req.socket.remotePort}));
  });
  req.on('error',reject);req.end();
 });
 assert.equal(healthy.status,200);assert.equal(rejected.remotePort,healthy.remotePort);
});
