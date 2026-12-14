import {readFile,stat} from 'node:fs/promises';
import {compileCollisionCandidate} from '../src/collision-candidate.mjs';
const path=process.argv[2];
if(!path||process.argv.length!==3)throw Error('Usage: node tools/inspect-collision.mjs candidate.json');
const info=await stat(path);
if(!info.isFile()||info.size>2_000_000)throw Error('INVALID_CANDIDATE_FILE');
const candidate=JSON.parse(await readFile(path,'utf8'));
const output=compileCollisionCandidate(candidate);
process.stdout.write(JSON.stringify(output,null,2)+'\n');
