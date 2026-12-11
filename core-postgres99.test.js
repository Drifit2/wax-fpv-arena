const {test}=require('node:test'),a=require('node:assert/strict');
const {hydrateCore,keys}=require('./core-postgres99');
function fixture(){const rows=keys.map(name=>({name,payload:Buffer.from('{}'),revision:'1'}));let fail=false,writes=0;return {rows,get writes(){return writes;},fail(){fail=true;},pool:{query:async()=>({rows}),connect:async()=>({release(){},query:async(q,p)=>{if(q.startsWith('UPDATE')){writes++;if(fail)return {rowCount:0};return {rowCount:1,rows:[{revision:String(p[2]+1)}]};}return {};}})}};}
test('requires complete migration',async()=>{const f=fixture();f.rows.pop();await a.rejects(hydrateCore(f.pool),/migration incomplete/);});
test('rejects invalid record shape',async()=>{const f=fixture();f.rows[0].payload=Buffer.from('[]');await a.rejects(hydrateCore(f.pool),/Invalid core/);});
test('serializes writes and tracks committed state',async()=>{const f=fixture(),s=await hydrateCore(f.pool);await Promise.all([s.save(keys[0],{a:1}),s.save(keys[0],{a:2})]);a.deepEqual(s.values[keys[0]],{a:2});a.equal(f.writes,2);});
test('conflict halts queued writes and preserves last committed state',async()=>{const f=fixture(),s=await hydrateCore(f.pool);f.fail();const p=s.save(keys[0],{a:1}),q=s.save(keys[1],{b:1});await a.rejects(p,{code:'FPV_CONFLICT'});await a.rejects(q,/halted/);a.equal(f.writes,1);a.deepEqual(s.values[keys[0]],{});a.equal(s.halted,true);});
