import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { Rooms, RoomError } from './rooms.mjs';
import { releaseGate } from './rules.mjs';
import { RoomStreams } from './room-stream.mjs';
import { createFixtureMatch } from './lab-fixture.mjs';
import {LabStreams} from './lab-stream.mjs';
import {SocketSessions} from './socket-sessions.mjs';
import {monotonicNow} from './clock.mjs';
const assets = new Map([['/', ['index.html','text/html; charset=utf-8']], ['/app.js',['app.js','text/javascript; charset=utf-8']], ['/stream.js',['stream.js','text/javascript; charset=utf-8']],['/lab-summary.js',['lab-summary.js','text/javascript; charset=utf-8']], ['/style.css',['style.css','text/css; charset=utf-8']]]);
const labAssets=new Map([['/lab',['lab.html','text/html; charset=utf-8']],['/lab.js',['lab.js','text/javascript; charset=utf-8']],['/lab-client.js',['lab-client.js','text/javascript; charset=utf-8']],['/collision-core.js',['collision-core.js','text/javascript; charset=utf-8']],['/prediction.js',['prediction.js','text/javascript; charset=utf-8']],['/voice-policy.js',['voice-policy.js','text/javascript; charset=utf-8']],['/exile-mode.js',['exile-mode.js','text/javascript; charset=utf-8']],['/lab-lifecycle.js',['lab-lifecycle.js','text/javascript; charset=utf-8']],['/task-controls.js',['task-controls.js','text/javascript; charset=utf-8']],['/aux-controls.js',['aux-controls.js','text/javascript; charset=utf-8']],['/lab.css',['lab.css','text/css; charset=utf-8']],['/client-hud.css',['client-hud.css','text/css; charset=utf-8']],['/client-bundle.js',['client-bundle.js','text/javascript; charset=utf-8']]]);
const isLocal=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(req.headers.host??'')&&!req.headers.forwarded&&!req.headers['x-forwarded-for']&&!req.headers['x-forwarded-host'];
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
function json(res, status, body) {res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(body));}
function bearer(req) {return req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];}
async function readJson(req,maxBytes=4096) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) throw new RoomError('JSON_REQUIRED',415);
  if (Number(req.headers['content-length']) > maxBytes) { req.resume(); throw new RoomError('BODY_TOO_LARGE',413); }
  let size=0; const chunks=[];
  for await (const part of req) { size+=part.length; if(size<=maxBytes) chunks.push(part); }
  if(size>maxBytes) throw new RoomError('BODY_TOO_LARGE',413);
  let data; try {data=JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {throw new RoomError('INVALID_JSON');}
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new RoomError('INVALID_JSON');
  return data;
}
export function createApp({ rooms = new Rooms(), allowedOrigin, now = monotonicNow, voiceHub=null, attachRealtime=null } = {}) {
  // The optional media subsystem must fail closed without stopping gameplay.
  function disableVoice(){
    const hub=voiceHub;if(!hub)return false;
    voiceHub=null;rooms.setMediaObserver(null);
    try{hub.close();}catch{/* capabilities are already revoked */}
    return true;
  }
  if(voiceHub){
    if(!rooms.labEnabled)throw Error('VOICE_REQUIRES_LAB');
    rooms.setMediaObserver(policies=>{
      const hub=voiceHub;if(!hub)return;
      try{hub.sync(policies);if(hub.closed===true)disableVoice();}
      catch{disableVoice();}
    });
  }
  if(attachRealtime&&(!rooms.labEnabled||typeof attachRealtime!=='function'))throw Error('SOCKET_REQUIRES_LAB');
  const limits = new Map(), streams=new RoomStreams(rooms,{now}),labStreams=new LabStreams(rooms);
  const sockets=attachRealtime?new SocketSessions(rooms,{now,onOpen:token=>labStreams.closeToken(token)}):null;
  rooms.setSocketEnabled(!!sockets);
  const server = createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer'); res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const path = new URL(req.url,'http://localhost').pathname;
      if(path.startsWith('/api/')) {
        const origin = req.headers.origin;
        const expected = allowedOrigin ?? `${req.socket.encrypted ? 'https' : 'http'}://${req.headers.host}`;
        if(origin && origin!==expected) throw new RoomError('ORIGIN_DENIED',403);
        const key=req.socket.remoteAddress ?? 'unknown', window=Math.floor(now()/10000);
        let limit=limits.get(key); if(!limit || limit.window!==window) {limit={window,count:0,creates:0}; limits.set(key,limit);}
        if(path==='/api/lab/input'&&rooms.labEnabled&&isLocal(req)){limit.inputs=(limit.inputs??0)+1;if(limit.inputs>3000)throw new RoomError('RATE_LIMIT',429);}
        else if(path==='/api/lab/voice'&&voiceHub&&isLocal(req)){limit.voice=(limit.voice??0)+1;if(limit.voice>600)throw new RoomError('RATE_LIMIT',429);}
        else if(++limit.count>300) throw new RoomError('RATE_LIMIT',429);
        if(req.method==='GET' && path==='/api/health') return json(res,200,{ok:true,stage:'foundation',gate:releaseGate()});
        if(path.startsWith('/api/lab/')){
          if(!rooms.labEnabled||!isLocal(req))throw new RoomError('NOT_FOUND',404);
          if(path==='/api/lab/voice'){
            if(!voiceHub||req.method!=='POST')throw new RoomError('NOT_FOUND',404);
            const hub=voiceHub,body=await readJson(req,65536);
            if(voiceHub!==hub)throw new RoomError('VOICE_UNAVAILABLE',409);
            const context=rooms.labMediaContext(bearer(req));
            try{
              if(voiceHub!==hub||hub.closed===true)throw Error('VOICE_UNAVAILABLE');
              const result=await hub.request(context,body);
              if(voiceHub!==hub||hub.closed===true){if(voiceHub===hub)disableVoice();throw Error('VOICE_UNAVAILABLE');}
              return json(res,200,result);
            }catch(err){
              if(voiceHub===hub&&hub.closed===true)disableVoice();
              throw new RoomError(err instanceof Error&&/^[A-Z][A-Z_]{2,63}$/.test(err.message)?err.message:'VOICE_UNAVAILABLE',409);
            }
          }
          if(req.method==='GET'&&path==='/api/lab/stream')return labStreams.open(bearer(req),res,{onOpen:token=>sockets?.closeToken(token)});
          if(req.method==='POST'&&path==='/api/lab/input')return json(res,200,rooms.labInput(bearer(req),await readJson(req)));
          if(req.method==='GET'&&path==='/api/lab/state')return json(res,200,rooms.labState(bearer(req)));
          if(req.method==='POST'&&path==='/api/lab/command'){
            const result=rooms.labCommand(bearer(req),await readJson(req));json(res,200,result);streams.refresh();return;
          }
          throw new RoomError('NOT_FOUND',404);
        }
        if(req.method==='GET' && path==='/api/state') return json(res,200,rooms.state(bearer(req)));
        if(req.method==='GET' && path==='/api/stream') return streams.open(bearer(req),res);
        if(req.method==='POST' && ['/api/create','/api/join','/api/command'].includes(path)) {
          if(path!=='/api/command' && ++limit.creates>30) throw new RoomError('RATE_LIMIT',429);
          const body=await readJson(req);
          const result=path==='/api/create'?rooms.create(body.name):path==='/api/join'?rooms.join(body.code,body.name):rooms.command(bearer(req),body);
          json(res,path==='/api/command'?200:201,result);streams.refresh();return;
        }
        throw new RoomError('NOT_FOUND',404);
      }
      const asset=assets.get(path)??(rooms.labEnabled&&isLocal(req)?(path==='/voice-bundle.js'&&voiceHub?['voice-bundle.js','text/javascript; charset=utf-8']:path==='/socket-bundle.js'&&sockets?['socket-bundle.js','text/javascript; charset=utf-8']:labAssets.get(path)):undefined);
      if(req.method!=='GET'||!asset) throw new RoomError('NOT_FOUND',404);
      let bytes;try{bytes=await readFile(resolve(publicDir,asset[0]));}catch(err){if(err.code==='ENOENT')throw new RoomError('NOT_FOUND',404);throw err;}
      res.writeHead(200,{'Content-Type':asset[1]});res.end(bytes);
    } catch (err) {
      if(!res.headersSent && !res.destroyed) json(res,err instanceof RoomError?err.status:500,{error:err instanceof RoomError?err.code:'INTERNAL_ERROR'});
      else if(!res.writableEnded) res.destroy();
    }
  });
  const realtime=attachRealtime?attachRealtime(server,sockets,req=>isLocal(req)&&(!req.headers.origin||req.headers.origin===(allowedOrigin??'http://'+req.headers.host))):null;
  server.requestTimeout=10000; server.headersTimeout=5000; server.maxHeadersCount=40;
  const sweep=setInterval(()=>{rooms.sweep();streams.refresh();const window=Math.floor(now()/10000); for(const [key,value] of limits) if(value.window<window-1) limits.delete(key);},1000);
  const labTick=rooms.labEnabled?setInterval(()=>{rooms.tickLabs();labStreams.refresh({tick:false});sockets?.refresh();},50):null;labTick?.unref();
  sweep.unref();const close=server.close.bind(server);server.close=(callback)=>{streams.closeAll();labStreams.closeAll();sockets?.close();realtime?.close();rooms.setSocketEnabled(false);disableVoice();return close(callback);};
  server.disableVoice=disableVoice;
  server.once('close',()=>{clearInterval(sweep);if(labTick)clearInterval(labTick);});
  return server;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const host=process.env.HOST ?? '127.0.0.1';
  const port=Number(process.env.PORT ?? 8080);
  if(!Number.isInteger(port)||port<1||port>65535) throw new Error('Invalid PORT');
  if(process.env.NODE_ENV==='production') throw new Error('Replica release gate is closed');
  const voice=process.argv.includes('--voice-lab');
  const socket=process.argv.includes('--socket-lab');
  const lab=voice||socket||process.env.SSNG_LAB==='1'||process.argv.includes('--lab');
  if(lab&&!['127.0.0.1','::1'].includes(host))throw new Error('Engineering lab requires loopback binding');
  const rooms=new Rooms({labFactory:lab?createFixtureMatch:null});
  if(voice){try{await readFile(resolve(publicDir,'voice-bundle.js'));}catch{throw Error('Build the media client first: npm --prefix media run build');}}
  if(socket){try{await readFile(resolve(publicDir,'socket-bundle.js'));}catch{throw Error('Build the network client first: npm --prefix network run build');}}
  const attachRealtime=socket?(await import('../network/runtime.mjs')).attachSocketIO:null;
  const runtime=voice?await (await import('../media/runtime.mjs')).createMediaRuntime():null;
  const app=createApp({rooms,voiceHub:runtime?.hub??null,allowedOrigin:process.env.ALLOWED_ORIGIN,attachRealtime});
  if(runtime){app.once('close',()=>runtime.close());runtime.onFailure(()=>app.disableVoice());}
  app.listen(port,host,()=>console.log('SSNG '+(lab?'engineering lab (synthetic fixture, not original game)':'foundation')+' listening at http://'+host+':'+port));
}
