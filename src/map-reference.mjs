// Evidence-only parser. Screenshot pixels and observed routes are not navigable geometry.
const IDS=['MED','MONITOR','STORAGE','HALL','REC','LAB','WATER','POWER'];
const FORBIDDEN=['regions','doors','walls','collision','roomPolygons','spawnPoints','meetingSeats','taskPoints','passageNodes','worldScale','regionVolumes'];
const ensure=(ok,code)=>{if(!ok)throw new Error(code);};
export function validateReferenceMap(map){
  ensure(map?.schemaVersion===1&&map.verificationStatus==='screenshot-observed-not-measured'&&map.productionAllowed===false&&map.geometryReady===false&&map.renderAuthorized===false,'INVALID_REFERENCE_STATUS');
  ensure(!FORBIDDEN.some(k=>Object.hasOwn(map,k)),'UNVERIFIED_GEOMETRY');
  const size=map.source?.reviewedImageSizePx;
  ensure(Array.isArray(size)&&size.length===2&&size.every(v=>Number.isInteger(v)&&v>0),'INVALID_IMAGE_SIZE');
  ensure(Array.isArray(map.rooms)&&map.rooms.length===IDS.length&&new Set(map.rooms.map(r=>r.id)).size===IDS.length&&map.rooms.every(r=>IDS.includes(r.id)&&typeof r.name==='string'&&r.name),'INVALID_ROOM_IDS');
  for(const room of map.rooms){const p=room.approxAnchorPx;ensure(Array.isArray(p)&&p.length===2&&p.every((v,i)=>Number.isFinite(v)&&v>=0&&v<size[i]),'INVALID_PIXEL_ANCHOR');}
  ensure(Array.isArray(map.observedPerimeterConnections)&&Array.isArray(map.observedCrossConnections),'INVALID_ROUTES');
  const routes=[...map.observedPerimeterConnections,...map.observedCrossConnections];const keys=new Set();
  for(const route of routes){ensure(Array.isArray(route)&&route.length===2&&route[0]!==route[1]&&route.every(id=>IDS.includes(id)),'INVALID_ROUTE');const key=[...route].sort().join(':');ensure(!keys.has(key),'DUPLICATE_ROUTE');keys.add(key);}
  const pending=map.interiorBranchesPending;
  ensure(Array.isArray(pending)&&pending.length===2&&pending.includes('STORAGE')&&pending.includes('LAB'),'MISSING_INTERIOR_UNCERTAINTY');
  ensure(Array.isArray(map.unknown)&&['worldScale','collision','passageExitGraph','taskStationCoordinates','spawnPoints','meetingSeats'].every(k=>map.unknown.includes(k)),'MISSING_UNCERTAINTY');
  return {roomCount:map.rooms.length,observedRoutes:routes.length,interiorBranchesPending:[...pending],geometryReady:false,productionAllowed:false};
}
