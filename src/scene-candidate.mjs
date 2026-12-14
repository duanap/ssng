// Structural checks; never authorizes original-map or production release.
const ids=["HALL","MED","STORAGE","MONITOR","LAB","REC","WATER","POWER"];
const kinds=["MEDICINE","PASSWORD","ARCHIVE","BUG_SEARCH","LAB_RESTART","MOTOR","PIPE","WIRE"];
function requireValue(ok,code){if(!ok)throw Error(code);}

function isPoint(p){return !!p&&[p.x,p.z].every(Number.isFinite);}

function isBox(b){return !!b&&[b.minX,b.minZ,b.maxX,b.maxZ].every(Number.isFinite)&&b.minX<b.maxX&&b.minZ<b.maxZ;}

function contains(b,p){return p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ;}

function intersects(a,b,r){
 let low=0,high=1;
 for(const [p,q,min,max] of [[a.x,b.x,r.minX,r.maxX],[a.z,b.z,r.minZ,r.maxZ]]){const d=q-p;if(Math.abs(d)<1e-12){if(p<min||p>max)return false;continue;}const t=(min-p)/d,u=(max-p)/d;low=Math.max(low,Math.min(t,u));high=Math.min(high,Math.max(t,u));if(low>high)return false;}
 return true;
}

function polygonContains(p,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const a=poly[j],b=poly[i],cross=(p.x-a.x)*(b.z-a.z)-(p.z-a.z)*(b.x-a.x);
 if(Math.abs(cross)<1e-9&&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.z>=Math.min(a.z,b.z)&&p.z<=Math.max(a.z,b.z))return true;
 if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }return inside;
}

function validPolygon(poly,bounds){
 if(!Array.isArray(poly)||poly.length<3||poly.length>128||!poly.every(p=>isPoint(p)&&contains(bounds,p))||new Set(poly.map(p=>p.x+","+p.z)).size!==poly.length)return false;
 let area=0;
 const orientation=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
 const between=(a,b,c)=>c.x>=Math.min(a.x,b.x)&&c.x<=Math.max(a.x,b.x)&&c.z>=Math.min(a.z,b.z)&&c.z<=Math.max(a.z,b.z);
 const cross=(a,b,c,d)=>{const x=orientation(a,b,c),y=orientation(a,b,d),u=orientation(c,d,a),v=orientation(c,d,b);return x*y<0&&u*v<0||Math.abs(x)<1e-9&&between(a,b,c)||Math.abs(y)<1e-9&&between(a,b,d)||Math.abs(u)<1e-9&&between(c,d,a)||Math.abs(v)<1e-9&&between(c,d,b);};
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a.x*b.z-b.x*a.z;for(let j=i+2;j<poly.length;j++){if(i===0&&j===poly.length-1)continue;if(cross(a,b,poly[j],poly[(j+1)%poly.length]))return false;}}
 return Math.abs(area)>1e-6;
}

export function validateSceneCandidate(m){
 requireValue(m&&m.schemaVersion===1&&m.kind==="MEASURED_MAP_CANDIDATE"&&m.baseline==="2021-04-eight-room"&&m.productionAllowed===false&&typeof m.id==="string"&&/^[a-z0-9-]{1,64}$/.test(m.id),"INVALID_CANDIDATE");
 requireValue(m.coordinateSystem==="Y_UP_METERS"&&m.collisionAdapter==="FLAT_AABB"&&Number.isFinite(m.floorY)&&isBox(m.bounds)&&Number.isFinite(m.radius)&&m.radius>0&&m.radius<=1,"UNSUPPORTED_GEOMETRY");
 requireValue(Array.isArray(m.evidence)&&m.evidence.length>0&&m.evidence.length<=512&&new Set(m.evidence.map(e=>e.id)).size===m.evidence.length&&m.evidence.every(e=>typeof e.id==="string"&&e.id&&e.version==="2021-04-eight-room"&&typeof e.source==="string"&&/^https:\/\//.test(e.source)&&typeof e.locator==="string"&&e.locator.trim()&&["SCREENSHOT","WALKTHROUGH","MEASUREMENT","REVIEW"].includes(e.kind)),"INVALID_EVIDENCE");
 const evidence=new Map(m.evidence.map(e=>[e.id,e]));
 const cited=(refs,kind)=>Array.isArray(refs)&&refs.length>0&&new Set(refs).size===refs.length&&refs.every(id=>evidence.has(id))&&(!kind||refs.some(id=>evidence.get(id).kind===kind));
 requireValue(m.scale&&Number.isFinite(m.scale.uncertaintyM)&&m.scale.uncertaintyM>0&&typeof m.scale.method==="string"&&m.scale.method.trim()&&cited(m.scale.evidence,"MEASUREMENT"),"UNMEASURED_SCALE");
 requireValue(Array.isArray(m.rooms)&&m.rooms.length===8&&new Set(m.rooms.map(r=>r.id)).size===8&&m.rooms.every(r=>ids.includes(r.id)&&validPolygon(r.polygon,m.bounds)&&cited(r.evidence,"WALKTHROUGH")),"INVALID_ROOMS");
 requireValue(Array.isArray(m.walls)&&m.walls.length>0&&m.walls.length<=2048&&m.walls.every(w=>isBox(w)&&contains(m.bounds,{x:w.minX,z:w.minZ})&&contains(m.bounds,{x:w.maxX,z:w.maxZ})&&Number.isFinite(w.minY)&&Number.isFinite(w.maxY)&&w.minY<=m.floorY&&w.maxY>m.floorY&&cited(w.evidence,"WALKTHROUGH")),"INVALID_WALLS");
 const expanded=m.walls.map(w=>({minX:w.minX-m.radius,maxX:w.maxX+m.radius,minZ:w.minZ-m.radius,maxZ:w.maxZ+m.radius}));
 const walkable=p=>isPoint(p)&&p.x>=m.bounds.minX+m.radius&&p.x<=m.bounds.maxX-m.radius&&p.z>=m.bounds.minZ+m.radius&&p.z<=m.bounds.maxZ-m.radius&&!expanded.some(w=>contains(w,p));
 const rooms=new Map(m.rooms.map(r=>[r.id,r]));
 const validPoint=p=>p&&typeof p.id==="string"&&p.id&&rooms.has(p.room)&&walkable(p.position)&&polygonContains(p.position,rooms.get(p.room).polygon)&&cited(p.evidence,"WALKTHROUGH");
 const uniquePoints=(items,n)=>Array.isArray(items)&&items.length>=n&&items.length<=512&&new Set(items.map(p=>p.id)).size===items.length&&items.every(validPoint);
 requireValue(uniquePoints(m.tasks,8)&&m.tasks.every(p=>kinds.includes(p.type))&&kinds.every(type=>m.tasks.some(p=>p.type===type)),"INVALID_TASK_POINTS");
 requireValue(uniquePoints(m.emergencies,2)&&uniquePoints(m.spawns,10)&&m.spawns.length===10&&uniquePoints(m.meetingSeats,10)&&m.meetingSeats.length===10&&validPoint(m.hallButton)&&m.hallButton.room==="HALL"&&validPoint(m.monitor)&&m.monitor.room==="MONITOR","INVALID_SPECIAL_POINTS");
 requireValue(Array.isArray(m.paths)&&m.paths.length>=7&&m.paths.length<=128&&m.paths.every(p=>rooms.has(p.from)&&rooms.has(p.to)&&p.from!==p.to&&Array.isArray(p.points)&&p.points.length>=2&&p.points.length<=256&&p.points.every(walkable)&&polygonContains(p.points[0],rooms.get(p.from).polygon)&&polygonContains(p.points.at(-1),rooms.get(p.to).polygon)&&p.points.slice(1).every((q,i)=>!expanded.some(w=>intersects(p.points[i],q,w)))&&cited(p.evidence,"WALKTHROUGH")),"INVALID_WALK_PATHS");
 const adjacency=new Map(ids.map(id=>[id,new Set()]));
 for(const p of m.paths){adjacency.get(p.from).add(p.to);adjacency.get(p.to).add(p.from);}
 const seen=new Set(["HALL"]),queue=["HALL"];
 while(queue.length){const current=queue.shift();for(const next of adjacency.get(current))if(!seen.has(next)){seen.add(next);queue.push(next);}}
 requireValue(seen.size===8,"DISCONNECTED_ROOMS");
 requireValue(uniquePoints(m.passages?.nodes,2)&&Array.isArray(m.passages.links)&&m.passages.links.length>0&&m.passages.links.length<=128,"INVALID_PASSAGES");
 const nodes=new Set(m.passages.nodes.map(p=>p.id)),links=new Set();
 for(const p of m.passages.links){requireValue(nodes.has(p.from)&&nodes.has(p.to)&&p.from!==p.to&&cited(p.evidence,"WALKTHROUGH")&&!links.has(p.from+"\0"+p.to),"INVALID_PASSAGE_LINK");links.add(p.from+"\0"+p.to);}
 requireValue([...nodes].every(id=>m.passages.links.some(p=>p.from===id)),"MISSING_PASSAGE_EXIT");
 requireValue(m.asset&&typeof m.asset.path==="string"&&/^assets\/[a-zA-Z0-9_-]+\.glb$/.test(m.asset.path)&&/^[a-f0-9]{64}$/.test(m.asset.sha256)&&Number.isSafeInteger(m.asset.bytes)&&m.asset.bytes>0&&m.asset.bytes<=30_000_000&&m.asset.license==="INDEPENDENT_OR_LICENSED"&&typeof m.asset.licenseRecord==="string"&&m.asset.licenseRecord.trim().length>0&&m.asset.licenseRecord.length<=1024&&!/[\p{C}]/u.test(m.asset.licenseRecord)&&cited(m.asset.evidence,"REVIEW"),"INVALID_ASSET");
 return {id:m.id,rooms:8,paths:m.paths.length,tasks:m.tasks.length,passages:nodes.size,verification:"STRUCTURAL_ONLY",productionAllowed:false};
}
