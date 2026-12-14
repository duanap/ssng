import {readFileSync} from 'node:fs';
import {replicaReadiness} from '../src/replica-readiness.mjs';
const reference=JSON.parse(readFileSync(new URL('../docs/data/map.reference.v0.2.json',import.meta.url),'utf8'));
process.stdout.write(JSON.stringify(replicaReadiness(reference),null,2)+'\n');
