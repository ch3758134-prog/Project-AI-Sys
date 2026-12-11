import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {skillEntries} from '../src/shared/skill-discovery.ts';
import {discoverSkills} from '../src/main/skill-discovery.ts';
test('distinct actual entry paths and root skill, no aliases or unsafe paths',()=>{
 const rows=skillEntries(['skills/a/SKILL.md','skills/b/SKILL.md','SKILL.md','skills/a/SKILL.md','a/skill.md','../SKILL.md','.git/SKILL.md','skills/a/README.md']);
 assert.equal(rows.length,3);
 assert.ok(rows.some(r=>r.directory==='skills/a'&&r.name==='a'));
 assert.ok(rows.some(r=>r.directory===''&&r.path==='SKILL.md'));
});
test('discover actual directories without traversing excluded folders or symlinks',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-skills-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 for(const folder of ['skills/a','skills/b','node_modules/a']){await fs.mkdir(path.join(root,folder),{recursive:true});await fs.writeFile(path.join(root,folder,'SKILL.md'),'---\nname: a\n---\n# Actual');}
 const r=await discoverSkills(root);
 assert.deepEqual(r.entries.map(s=>s.path),['skills/a/SKILL.md','skills/b/SKILL.md']);
 assert.equal(r.limited,false);assert.equal(r.skipped,1);
 assert.equal((await discoverSkills(root,{directories:1,entries:10})).limited,true);
});
