// Offline, read-only intake. Does not read or create an approval record.
import {lstat,open,realpath} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve} from 'node:path';
import {auditSceneBundle} from '../client3d/scene-bundle.mjs';
const rootArg=process.argv[2];
if(!rootArg||process.argv.length!==3)throw Error('Usage: node tools/verify-scene-package.mjs package-directory');
const root=await realpath(rootArg);
const dir=await lstat(resolve(root,'assets'));
if(!dir.isDirectory()||dir.isSymbolicLink())throw Error('INVALID_ASSET_DIRECTORY');
async function read(path,max){
 const file=await open(resolve(root,path),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=await file.stat();if(!st.isFile()||st.size<1||st.size>max)throw Error('INVALID_PACKAGE_FILE');
  const bytes=Buffer.alloc(st.size+1);let offset=0;
  while(offset<bytes.length){const r=await file.read(bytes,offset,bytes.length-offset,offset);if(!r.bytesRead)break;offset+=r.bytesRead;}
  if(offset!==st.size)throw Error('PACKAGE_FILE_CHANGED');return bytes.subarray(0,offset);
 }finally{await file.close();}
}
const manifestBytes=await read('map.json',2_000_000),actorManifestBytes=await read('actor.json',64_000);
function assetPath(bytes){const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))?.asset?.path;if(typeof p!=='string'||!/^assets\/[a-zA-Z0-9_-]+\.glb$/.test(p))throw Error('INVALID_ASSET_PATH');return p;}
const report=await auditSceneBundle({manifestBytes,actorManifestBytes,glbBytes:await read(assetPath(manifestBytes),30_000_000),actorGlbBytes:await read(assetPath(actorManifestBytes),15_000_000)});
process.stdout.write(JSON.stringify(report,null,2)+'\n');
