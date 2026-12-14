import {auditEvidencePackage} from "../src/evidence-package.mjs";
const args=process.argv.slice(2);
if(args.length!==1){process.stderr.write("Usage: npm run evidence:verify -- <evidence-package-directory>\n");process.exitCode=1;}
else{try{const report=await auditEvidencePackage(args[0]);process.stdout.write(JSON.stringify(report,null,2)+"\n");}
catch(error){const code=error instanceof Error&&/^[A-Z][A-Z0-9_]{2,80}$/.test(error.message)?error.message:"EVIDENCE_AUDIT_FAILED";process.stderr.write(JSON.stringify({error:code})+"\n");process.exitCode=1;}}
