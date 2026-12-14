// Read-only inventory, not a geometry compiler or approval authority.
import {validateReferenceMap} from './map-reference.mjs';
import {taskCatalog} from '../public/task-controls.js';
import {createLabTaskSuite} from './lab-task-suite.mjs';
import {releaseGate} from './rules.mjs';

export function replicaReadiness(reference){
 const map=validateReferenceMap(reference);
 const suite=createLabTaskSuite({suite:'FULL',random:()=>0});
 const actual=new Set([...suite.types,...(suite.emergency?['BOMB_DEFUSE']:[])]);
 const tasks=taskCatalog().map(t=>({...t,engineeringAdapter:actual.has(t.type)}));
 if(tasks.some(t=>!actual.has(t.type)&&t.engineeringAdapter)||[...actual].some(type=>!tasks.some(t=>t.type===type)))throw Error('TASK_CATALOG_MISMATCH');
 const gate=releaseGate();
 return {baseline:gate.baseline,productionAllowed:false,renderAuthorized:false,blockers:gate.blockers,
  map:{...map,rooms:reference.rooms.map(r=>({id:r.id,name:r.name,measurementRequired:true})),unmeasured:reference.unknown.slice(),requiredBeforeFreeze:reference.requiredBeforeGeometryFreeze.slice()},
  tasks:{total:tasks.length,engineeringAdapters:tasks.filter(t=>t.engineeringAdapter).length,originalVerified:0,missingAdapters:tasks.filter(t=>!t.engineeringAdapter).map(t=>t.type),items:tasks}};
}
