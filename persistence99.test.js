'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {initialize}=require('./persistence99');
const {names}=require('./storage99');
test('default JSON preserves fictional leaderboard bytes',async t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'fpv-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const s=await initialize({root});const b=Buffer.from('{"race":[{"time":42}]}');s.write(names[0],b);a.deepEqual(s.read(names[0]),b);});
test('postgres requires pool',async()=>a.rejects(initialize({backend:'postgres'})));
test('startup failure does not fall back',async()=>a.rejects(initialize({backend:'postgres',pool:{query:async()=>{throw Error('offline')}}}),/offline/));
test('transaction failure halts queued writes',async()=>{let calls=0;const pool={query:async()=>({rows:[]}),connect:async()=>{calls++;throw Error('offline')}};const s=await initialize({backend:'postgres',pool});const item=[{name:names[0],bytes:Buffer.from('{}')}];await a.rejects(s.writeBatch(item),/offline/);await a.rejects(s.writeBatch(item),/halted/);a.equal(calls,1);});
