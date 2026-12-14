// Camera math shares the server's yaw convention; no synthetic map supplied.
function requireValue(ok,code){if(!ok)throw Error(code);}

function isBox(b){return !!b&&[b.minX,b.minZ,b.maxX,b.maxZ].every(Number.isFinite)&&b.minX<b.maxX&&b.minZ<b.maxZ;}

export function cameraAngle(yaw,pitch,dx,dy,{sensitivity=.006,minPitch=-.6,maxPitch=.8}={}){
 requireValue([yaw,pitch,dx,dy,sensitivity,minPitch,maxPitch].every(Number.isFinite)&&sensitivity>0&&minPitch<maxPitch&&minPitch>-Math.PI/2&&maxPitch<Math.PI/2,"INVALID_CAMERA");
 const y=yaw+dx*sensitivity;return {yaw:Math.atan2(Math.sin(y),Math.cos(y)),pitch:Math.min(maxPitch,Math.max(minPitch,pitch+dy*sensitivity))};
}

function rayDistance(o,d,b,max,pad){
 let lo=0,hi=max;
 for(const [k,min,end] of [["x","minX","maxX"],["y","minY","maxY"],["z","minZ","maxZ"]]){const a=b[min]-pad,z=b[end]+pad,p=o[k],v=d[k];if(Math.abs(v)<1e-12){if(p<a||p>z)return null;continue;}const t=(a-p)/v,u=(z-p)/v;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)return null;}return lo;
}

export function cameraPose({position,yaw,pitch,previousDistance,dt,walls=[],eyeHeight=1.45,distance=3.2,padding=.16,clearance=.08,recovery=8}){
 requireValue(position&&[position.x,position.y,position.z,yaw,pitch,dt,eyeHeight,distance,padding,clearance,recovery].every(Number.isFinite)&&dt>=0&&dt<=.25&&distance>0&&eyeHeight>0&&padding>=0&&clearance>=0&&recovery>0&&pitch>-Math.PI/2&&pitch<Math.PI/2&&(previousDistance===undefined||Number.isFinite(previousDistance)&&previousDistance>=0)&&Array.isArray(walls)&&walls.every(w=>isBox(w)&&Number.isFinite(w.minY)&&Number.isFinite(w.maxY)&&w.minY<w.maxY),"INVALID_CAMERA");
 const target={x:position.x,y:position.y+eyeHeight,z:position.z},direction={x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};
 let available=distance;for(const w of walls){const hit=rayDistance(target,direction,w,distance,padding);if(hit!==null)available=Math.min(available,Math.max(0,hit-clearance));}
 const old=previousDistance??available,boom=available<=old?available:old+(available-old)*(1-Math.exp(-recovery*dt));
 return {target,position:{x:target.x+direction.x*boom,y:target.y+direction.y*boom,z:target.z+direction.z*boom},distance:boom,obstructed:available<distance,firstPerson:boom<.2};
}
