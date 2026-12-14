import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {sourceFiles,checkSources} from '../tools/check-source.mjs';

function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'ssng-source-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 for(const dir of ['src','public','client3d','media','network','physics','tools','test'])mkdirSync(join(root,dir));
 const put=(name,value='export const x=1;')=>{const p=join(root,name);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,value);};
 return {root,put};
}
test('discovers nested maintained scripts and test files, skips build outputs and dependencies',t=>{
 const f=fixture(t);
 for(const p of ['src/a.mjs','test/new.test.mjs','public/a.js','client3d/nested/z.mjs','tools/a.cjs','client3d/dist/b.js','network/node_modules/x/a.js','public/client-bundle.js','public/socket-bundle.js','public/voice-bundle.js','src/readme.md'])f.put(p);
 assert.deepEqual(sourceFiles(f.root),['client3d/nested/z.mjs','public/a.js','src/a.mjs','test/new.test.mjs','tools/a.cjs']);
});
test('real Node syntax check detects errors and still checks all later files',t=>{
 const f=fixture(t);f.put('src/a.mjs','export const =;');f.put('src/b.mjs');f.put('test/new.test.mjs','const x=1;');
 const messages=[],r=checkSources({root:f.root,log:s=>messages.push(s)});
 assert.deepEqual(r,{files:3,passed:2,failed:['src/a.mjs'],exitCode:1});assert.match(messages[0],/SyntaxError/);
 f.put('src/a.mjs');assert.deepEqual(checkSources({root:f.root}),{files:3,passed:3,failed:[],exitCode:0});
});
test('missing source directories and empty source trees fail closed',t=>{
 const f=fixture(t);assert.throws(()=>sourceFiles(f.root),/No maintained/);f.put('src/a.mjs');
 rmSync(join(f.root,'network'),{recursive:true});assert.throws(()=>sourceFiles(f.root));
});
test('source symlinks are rejected rather than silently following external files',t=>{
 const f=fixture(t);f.put('src/a.mjs');
 try{symlinkSync(join(f.root,'src/a.mjs'),join(f.root,'test/link.mjs'));}catch(e){if(['EPERM','EACCES','ENOSYS'].includes(e.code)){t.skip('Symlinks unavailable');return;}throw e;}
 assert.throws(()=>sourceFiles(f.root),/Unexpected source symlink/);
});
