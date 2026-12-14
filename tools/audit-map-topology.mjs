import {constants} from "node:fs";
import {lstat,open,realpath} from "node:fs/promises";
import {resolve} from "node:path";
import {auditSceneTopology} from "../src/scene-topology.mjs";
const args=process.argv.slice(2);
if(args.length!==1)throw Error("Usage: node tools/audit-map-topology.mjs candidate-directory");
const requested=resolve(args[0]),rootStat=await lstat(requested);
if(!rootStat.isDirectory()||rootStat.isSymbolicLink())throw Error("INVALID_CANDIDATE_DIRECTORY");
const root=await realpath(requested),path=resolve(root,"map.json");
let handle;try{handle=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));}catch{throw Error("CANDIDATE_MAP_UNREADABLE");}
let candidate;
try{
 const stat=await handle.stat({bigint:true});if(!stat.isFile()||stat.size<1n||stat.size>2_000_000n)throw Error("INVALID_CANDIDATE_MAP_FILE");
 const bytes=await handle.readFile(),after=await handle.stat({bigint:true});
 if(stat.dev!==after.dev||stat.ino!==after.ino||stat.size!==after.size||stat.mtimeNs!==after.mtimeNs||stat.ctimeNs!==after.ctimeNs)throw Error("CANDIDATE_MAP_CHANGED");
 try{candidate=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{throw Error("INVALID_CANDIDATE_MAP_JSON");}
}finally{await handle.close();}
process.stdout.write(JSON.stringify(auditSceneTopology(candidate),null,2)+"\n");
