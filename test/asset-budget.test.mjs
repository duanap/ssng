import test from 'node:test';
import assert from 'node:assert/strict';
import {ASSET_LIMITS,inspectAssetStructure,renderResolution} from '../client3d/asset-budget.mjs';
import {readGlbDocument} from '../client3d/scene-package.mjs';
function valid(){return {asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{children:[1]},{mesh:0}],meshes:[{primitives:[{}]}],buffers:[{byteLength:16}],bufferViews:[{buffer:0,byteOffset:4,byteLength:12}],images:[{bufferView:0,mimeType:'image/png'}],accessors:[{bufferView:0,count:3}]};}
function glb(doc,binary=0){
 const str=JSON.stringify(doc),jsonLength=Math.ceil(str.length/4)*4,b=new Uint8Array(20+jsonLength+(binary?8+binary:0)),v=new DataView(b.buffer);
 b.fill(32,20,20+jsonLength);for(let i=0;i<str.length;i++)b[20+i]=str.charCodeAt(i);
 v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.length,true);v.setUint32(12,jsonLength,true);v.setUint32(16,0x4e4f534a,true);
 if(binary){v.setUint32(20+jsonLength,binary,true);v.setUint32(24+jsonLength,0x004e4942,true);}
 return b;
}
const decode=b=>Array.from(b,x=>String.fromCharCode(x)).join('');
test('shared GLB reader reports bounded hierarchy and embedded resource structure',()=>{
 const d=readGlbDocument(glb(valid(),16),decode);assert.deepEqual(d.structure,{nodes:2,scenes:1,maxDepth:2,images:1,bufferViews:1,accessors:1,accessorElements:3,meshes:1,primitives:1});
 assert.equal(d.binaryBytes,16);
});
test('rejects cycles including unused nodes, duplicate parents and invalid scene roots',()=>{
 for(const nodes of [[{children:[1]},{children:[0]}],[{children:[2]},{children:[2]},{}],[{children:[0]}],[{children:[1,1]},{}]]){
  const d=valid();d.nodes=nodes;assert.throws(()=>inspectAssetStructure(d,16),/INVALID_GLB_(HIERARCHY|NODE)/);
 }
 for(const roots of [[0,0],[1],[999]]){const d=valid();d.scenes=[{nodes:roots}];assert.throws(()=>readGlbDocument(glb(d,16),decode),/INVALID_GLB_SCENE_ROOTS/);}
 const d=valid();d.nodes.push({children:[3]},{children:[2]});assert.throws(()=>inspectAssetStructure(d,16),/INVALID_GLB_HIERARCHY/);
});
test('rejects depth and aggregate accessor count before loading',()=>{
 const d=valid();d.nodes=Array.from({length:ASSET_LIMITS.depth+1},(_,i)=>i===ASSET_LIMITS.depth?{}:{children:[i+1]});
 assert.throws(()=>inspectAssetStructure(d,16),/GLB_DEPTH_BUDGET/);
 const a=valid();a.accessors=[{count:ASSET_LIMITS.accessorElements},{count:1}];assert.throws(()=>inspectAssetStructure(a,16),/GLB_ACCESSOR_ELEMENT_BUDGET/);
});
test('bufferView bounds and image/accessor references fail closed',()=>{
 for(const patch of [{byteOffset:5},{byteLength:17},{buffer:1},{byteOffset:-1},{byteLength:0}]){
  const d=valid();Object.assign(d.bufferViews[0],patch);assert.throws(()=>readGlbDocument(glb(d,16),decode),/INVALID_GLB_BUFFER_VIEW/);
 }
 const d=valid();d.images[0].bufferView=2;assert.throws(()=>readGlbDocument(glb(d,16),decode),/INVALID_GLB_IMAGE_VIEW/);
 const a=valid();a.accessors[0].bufferView=2;assert.throws(()=>inspectAssetStructure(a,16),/INVALID_GLB_ACCESSOR_VIEW/);
});
test('drawing buffer budgets retain normal scale and cap total pixels and dimension',()=>{
 assert.deepEqual(renderResolution(800,400,2),{width:800,height:400,ratio:1.5});
 for(const [w,h,d] of [[1920,1080,3],[8000,500,2],[12000,9000,4]]){
  const r=renderResolution(w,h,d);assert.ok(w*h*r.ratio*r.ratio<=1600000+1e-6);assert.ok(w*r.ratio<=4096+1e-6&&h*r.ratio<=4096+1e-6);assert.ok(r.ratio<=d&&r.ratio<=1.5);
 }
 assert.throws(()=>renderResolution(0,100,2),/INVALID_RENDER_SIZE/);
});
