'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {names,JsonStorage,exportSnapshot,restoreSnapshot}=require('./storage99');
const {PgStorage}=require('./storage99-pg');
const [x,y]=names,b=Buffer.from('{"fictionalPilot":42}');
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'fpv99-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const store=new JsonStorage(root);store.write(x,b);return {root,store,s:exportSnapshot(store,'fictional'),dest:path.join(root,'restore')};}
test('round trip and missing inventory',t=>{const {s,dest}=fixture(t);a.equal(s.missing.length,23);a.equal(restoreSnapshot(s,dest),1);a.deepEqual(new JsonStorage(dest).read(x),b);});
for(const [label,mutate] of [['checksum',s=>s.files[0].sha256='bad'],['duplicate',s=>s.files.push(s.files[0])],['unknown',s=>s.files[0].name='../bad'],['incomplete',s=>s.missing.pop()]])test(label,t=>{const {s,dest}=fixture(t);mutate(s);a.throws(()=>restoreSnapshot(s,dest));a.equal(fs.existsSync(dest),false);});
test('no overwrite',t=>{const {s,dest}=fixture(t);restoreSnapshot(s,dest);a.throws(()=>restoreSnapshot(s,dest));});
function pool(){let db=new Map(),tx;return {get db(){return db},query:async(q,[n])=>({rows:db.has(n)?[db.get(n)]:[]}),connect:async()=>({release(){},async query(q,p){if(q==='BEGIN'){tx=new Map(db);return;}if(q==='COMMIT'){db=tx;return;}if(q==='ROLLBACK'){tx=null;return;}const [n,payload,rev]=p,old=tx.get(n);if(q.startsWith('INSERT')?!!old:!old||Number(old.revision)!==rev)return {rowCount:0,rows:[]};const row={payload,revision:String(old?Number(old.revision)+1:1)};tx.set(n,row);return {rowCount:1,rows:[row]};}})};}
test('insert and update',async()=>{const p=pool(),s=new PgStorage(p);await s.writeBatch([{name:x,bytes:b,expected:0}]);await s.writeBatch([{name:x,bytes:b,expected:1}]);a.equal((await s.read(x)).revision,'2');});
test('stale revision rejects',async()=>{const s=new PgStorage(pool());await s.writeBatch([{name:x,bytes:b,expected:0}]);await a.rejects(s.writeBatch([{name:x,bytes:b,expected:0}]),{code:'FPV_CONFLICT'});});
test('batch rollback',async()=>{const p=pool(),s=new PgStorage(p);await s.writeBatch([{name:y,bytes:b,expected:0}]);await a.rejects(s.writeBatch([{name:x,bytes:b,expected:0},{name:y,bytes:b,expected:0}]));a.equal(await s.read(x),null);});
test('duplicate batch rejects',async()=>{const s=new PgStorage(pool());await a.rejects(s.writeBatch([{name:x,bytes:b,expected:0},{name:x,bytes:b,expected:0}]));});
test('connection failure propagates',async()=>{const s=new PgStorage({connect:async()=>{throw Error('offline')}});await a.rejects(s.writeBatch([{name:x,bytes:b,expected:0}]),/offline/);});
