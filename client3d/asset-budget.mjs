// Conservative structural intake budgets for the mobile engineering client.
// Not a full glTF conformance validator or a substitute for device profiling.
export const ASSET_LIMITS=Object.freeze({nodes:20000,scenes:32,depth:128,images:128,bufferViews:20000,accessors:20000,meshes:4000,primitives:12000,accessorElements:20000000});
function need(ok,code){if(!ok)throw Error(code);}
function array(v,max,code){const a=v??[];need(Array.isArray(a)&&a.length<=max,code);return a;}
function object(v){return !!v&&typeof v==='object'&&!Array.isArray(v);}
export function inspectAssetStructure(doc,binaryBytes){
 const L=ASSET_LIMITS;
 const nodes=array(doc.nodes,L.nodes,'GLB_NODE_BUDGET'),scenes=array(doc.scenes,L.scenes,'GLB_SCENE_BUDGET'),views=array(doc.bufferViews,L.bufferViews,'GLB_BUFFER_VIEW_BUDGET');
 const images=array(doc.images,L.images,'GLB_IMAGE_BUDGET'),accessors=array(doc.accessors,L.accessors,'GLB_ACCESSOR_BUDGET'),meshes=array(doc.meshes,L.meshes,'GLB_MESH_BUDGET');
 const index=(i,a)=>Number.isSafeInteger(i)&&i>=0&&i<a.length;
 const parents=new Int32Array(nodes.length);parents.fill(-1);
 for(const [i,n] of nodes.entries()){
  need(object(n),'INVALID_GLB_NODE');
  const children=array(n.children,nodes.length,'INVALID_GLB_NODE');
  need(new Set(children).size===children.length,'INVALID_GLB_NODE');
  for(const child of children){
   need(index(child,nodes)&&child!==i&&parents[child]===-1,'INVALID_GLB_HIERARCHY');parents[child]=i;
  }
  if(Object.hasOwn(n,'mesh'))need(index(n.mesh,meshes),'INVALID_GLB_MESH');
 }
 // Traverse every node including unused nodes. A tree traversal from all
 // parentless nodes must visit all nodes, otherwise there is a cycle.
 const stack=[];for(let i=0;i<nodes.length;i++)if(parents[i]===-1)stack.push([i,1]);
 let visited=0,maxDepth=0;
 while(stack.length){const [i,depth]=stack.pop();need(depth<=L.depth,'GLB_DEPTH_BUDGET');visited++;maxDepth=Math.max(depth,maxDepth);for(const child of nodes[i].children??[])stack.push([child,depth+1]);}
 need(visited===nodes.length,'INVALID_GLB_HIERARCHY');
 for(const scene of scenes){
  need(object(scene),'INVALID_GLB_SCENE');
  const roots=array(scene.nodes,nodes.length,'INVALID_GLB_SCENE');
  need(new Set(roots).size===roots.length&&roots.every(i=>index(i,nodes)&&parents[i]===-1),'INVALID_GLB_SCENE_ROOTS');
 }
 const bufferLength=doc.buffers?.[0]?.byteLength??0;
 for(const v of views){
  need(object(v)&&v.buffer===0&&Number.isSafeInteger(v.byteOffset??0)&&(v.byteOffset??0)>=0&&Number.isSafeInteger(v.byteLength)&&v.byteLength>0&&(v.byteOffset??0)<=bufferLength&&v.byteLength<=bufferLength-(v.byteOffset??0)&&bufferLength<=binaryBytes,'INVALID_GLB_BUFFER_VIEW');
 }
 for(const i of images)need(object(i)&&index(i.bufferView,views),'INVALID_GLB_IMAGE_VIEW');
 let elements=0;
 for(const a of accessors){
  need(object(a),'INVALID_GLB_ACCESSOR');
  if(Object.hasOwn(a,'bufferView'))need(index(a.bufferView,views),'INVALID_GLB_ACCESSOR_VIEW');
  // JSON-only structural fixtures historically omit accessor metadata.
  // Count every supplied accessor; actual drawability is still unverified.
  if(Object.hasOwn(a,'count')){need(Number.isSafeInteger(a.count)&&a.count>0&&a.count<=L.accessorElements-elements,'GLB_ACCESSOR_ELEMENT_BUDGET');elements+=a.count;}
 }
 let primitives=0;
 for(const m of meshes){
  need(object(m)&&Array.isArray(m.primitives)&&m.primitives.length>0&&m.primitives.length<=L.primitives-primitives,'GLB_PRIMITIVE_BUDGET');
  primitives+=m.primitives.length;need(m.primitives.every(object),'INVALID_GLB_PRIMITIVE');
 }
 return {nodes:nodes.length,scenes:scenes.length,maxDepth,images:images.length,bufferViews:views.length,accessors:accessors.length,accessorElements:elements,meshes:meshes.length,primitives};
}
export function renderResolution(width,height,deviceRatio,cap=1.5,{maxPixels=1600000,maxDimension=4096}={}){
 need([width,height,deviceRatio,cap,maxPixels,maxDimension].every(Number.isFinite)&&width>0&&height>0&&deviceRatio>0&&cap>0&&maxPixels>=1&&maxDimension>=1,'INVALID_RENDER_SIZE');
 const ratio=Math.min(deviceRatio,cap,Math.sqrt(maxPixels/width/height),maxDimension/width,maxDimension/height);
 return {width,height,ratio};
}
