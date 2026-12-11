'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { spawn, execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const WebSocket = require('ws');
const { openPool } = require('../postgres-config99');
const { hydrateCore } = require('../core-postgres99');

const adminUrl = new URL(process.env.FPV_TEST_DATABASE_URL || 'postgres://localhost/postgres');
if (!process.env.FPV_TEST_DATABASE_URL || !['localhost','127.0.0.1','[::1]'].includes(adminUrl.hostname)) {
  throw Error('Supply FPV_TEST_DATABASE_URL for a disposable loopback PostgreSQL server (TLS required).');
}
const db = 'fpv99_' + randomBytes(7).toString('hex');
const restoreDb = db + '_restore';
const target = new URL(adminUrl);
target.pathname = '/' + db;
const admin = openPool({ DATABASE_URL:adminUrl.href });
const dbPool = openPool({ DATABASE_URL: target.href });
const base = path.resolve(__dirname,'..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'fpv99-pg-'));
const secret = randomBytes(32).toString('hex');
const env = { ...process.env, DATABASE_URL:target.href, PORT:'0', NODE_ENV:'test',
  FPV_STORAGE_BACKEND:'postgres', FPV_TEST79_SECRET:secret };
let child, port, created = false, restoreCreated = false, stderr = '';
const sockets = new Set();
for(const name of fs.readdirSync(base).filter(name=>name.endsWith('.js'))) fs.copyFileSync(path.join(base,name),path.join(tmp,name));
fs.symlinkSync(path.join(base,'node_modules'),path.join(tmp,'node_modules'),'dir');

async function until(fn,label,timeout=5500) {
  const end=Date.now()+timeout;
  while(Date.now()<end) { const x=fn(); if(x!==undefined) return x; await delay(10); }
  throw Error('Timeout: '+label+'; '+stderr);
}
function spawnServer(){
  stderr=''; port=undefined;
  child=spawn(process.execPath,[path.join(tmp,'server.js')],{env,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data', buf=>{const m=String(buf).match(/localhost:(\d+)/);if(m)port=Number(m[1]);});
  child.stderr.on('data',buf=>stderr+=buf);
  return child;
}
async function start(){spawnServer(); await until(()=>port,'server listening'); assert.equal((await request('/healthz')).status,200);}
async function stop(){
  if(child && child.exitCode===null && child.signalCode===null) {const closed=once(child,'exit');child.kill('SIGKILL');await closed;}
  for (const ws of sockets) ws.terminate();
  sockets.clear();
}
async function request(route,opts){const r=await fetch('http://127.0.0.1:'+port+route,{signal:AbortSignal.timeout(4000),...opts});return {status:r.status,body:await r.json()};}
async function connect(){
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws');
  ws.messages=[]; ws.on('message',m=>ws.messages.push(JSON.parse(m))); ws.on('error',()=>{});
  sockets.add(ws); await once(ws,'open'); return ws;
}
const send=(ws,msg)=>ws.send(JSON.stringify(msg));
function receive(ws,type,predicate=()=>true){
  return until(()=>{const i=ws.messages.findIndex(m=>m.type===type&&predicate(m));
    return i<0?undefined:ws.messages.splice(i,1)[0];},type);
}
async function join(ws,profile, name, mode, team){
  send(ws,{ type:'join', room:mode, course:'test99', name, mode, team, profileId:profile.id, guestToken:profile.token });
  const welcome=await receive(ws,'welcome'); assert.equal(welcome.guestAuthenticated,true); return welcome.id;
}
async function identity(account){
  const r=await request('/__test79/session',{method:'POST',headers:{'content-type':'application/json','x-test79-secret':secret},body:JSON.stringify({account})});
  assert.equal(r.status,200);return r.body.token;
}
async function run(){
  await admin.query('CREATE DATABASE '+db);created=true;
  await dbPool.query('SELECT 1');
  assert.equal((await dbPool.query('select ssl from pg_stat_ssl where pid=pg_backend_pid()')).rows[0].ssl,true);
  let bad=spawnServer();
  assert.deepEqual((await once(bad,'exit')).slice(0,1),[1]);
  assert.equal(port,undefined);assert.match(stderr,/42P01/);
  const node=[path.join(base,'migrate-core99.js'),'seed-empty'];
  execFileSync(process.execPath,node,{env,stdio:'pipe'});
  assert.throws(()=>execFileSync(process.execPath,node,{env,stdio:'pipe'}),/FPV_CONFLICT/);
  await start();
  const [pa,pb]=await Promise.all([request('/api/guest-profile',{method:'POST'}),request('/api/guest-profile',{method:'POST'})]);
  assert.equal(pa.status,200);assert.equal(pb.status,200);
  const a=await connect(),b=await connect();
  const ida=await join(a,pa.body,'Pilot A','tdm','red');
  await join(b,pb.body,'Pilot B','tdm','blue');
  await receive(a,'roster',m=>m.pilots.length===2);
  const sa={type:'state',x:0,y:7,z:2,yaw:0}; const sb={...sa,z:-2};
  for(const hp of [75,50,25,0]){
    send(b,sb); await receive(a,'state'); send(a,sa); await receive(b,'state',m=>m.id===ida);
    send(a,{type:'combatFire'}); assert.equal((await receive(b,'combatHit')).hp,hp);
    if(hp)await delay(480);
  }
  await receive(b,'combatRespawn'); await receive(a,'combatKill');
  const score=await receive(a,'combatScore',m=>m.teamScores.red===1);
  assert.equal(score.items.find(x=>x.name==='Pilot A').kills,1);
  await join(a,pa.body,'Pilot A','race');await join(b,pb.body,'Pilot B','race');
  for(const ws of [a,b])send(ws,{type:'finish',course:'test99',time:1});
  for(const ws of [a,b])assert.match((await receive(ws,'error')).message,/timing/);
  for(const ws of [a,b])send(ws,{type:'start'});
  await delay(1200);
  send(a,{type:'finish',course:'test99',time:1.12});send(b,{type:'finish',course:'test99',time:1.05});
  const leaders=await receive(a,'leaders',m=>m.items.length===2);
  assert.deepEqual(leaders.items.map(i=>i.time),[1.05,1.12]);assert.ok(leaders.items.every(i=>i.guestAuthenticated&&!i.verified));
  send(a,{type:'finish',course:'test99',time:1.12});await receive(a,'error');
  console.log('PASS: real TLS, fail-closed missing schema, atomic seed, two clients, live combat kill/respawn/TDM, concurrent race finishes, timing and duplicate rejection');
  const pilots=await Promise.all(Array.from({length:4},(_,i)=>identity('pilot'+(i+1))));
  const team=await Promise.all(pilots.map(()=>connect()));
  team.forEach((ws,i)=>send(ws,{type:'team72Join',token:pilots[i]}));
  const match=await Promise.all(team.map(ws=>receive(ws,'team72Match')));
  const id=match[0].id; assert.ok(match.every(row=>row.id===id));
  await stop(); await start();
  const restart=await request('/api/team76/recovery');
  assert.equal(restart.status,200);
  const partial=restart.body.interrupted.find(row=>row.id===id);
  assert.equal(partial.reason,'server_restart');assert.equal(partial.prizeEligible,false);
  const after=await connect();await join(after,pa.body,'Pilot A','race');
  assert.equal((await receive(after,'leaders')).items.length,2);
  const {values}=await hydrateCore(dbPool);
  assert.equal(values['combat_stats.json'][pa.body.id].kills,1);
  assert.equal(values['combat_stats.json'][pb.body.id].deaths,1);
  assert.equal(values['leaderboards.json'].test99.length,2);
  assert.equal(Object.keys(values['pilot_profiles.json']).length,2);
  await stop(); await start();
  assert.equal((await request('/api/team76/recovery')).body.interrupted.filter(row=>row.id===id).length,1);
  console.log('PASS: hard server restart preserves PostgreSQL profiles, leaderboard and combat totals; interrupted 2v2 counted once and ineligible, same-filesystem JSON journal');
  await dbPool.query("UPDATE fpv_storage99 SET revision=revision+1 WHERE name='pilot_profiles.json'");
  assert.equal((await request('/api/guest-profile',{method:'POST'})).status,503);
  assert.equal((await request('/healthz')).status,503);
  const committed=await hydrateCore(dbPool);
  assert.equal(Object.keys(committed.values['pilot_profiles.json']).length,2);
  await stop(); await start();
  assert.equal((await request('/api/guest-profile',{method:'POST'})).status,200);
  const exportDir=path.join(tmp,'exported-core');
  execFileSync(process.execPath,[path.join(base,'migrate-core99.js'),'export-json',exportDir],{env,stdio:'pipe'});
  await admin.query('CREATE DATABASE '+restoreDb);restoreCreated=true;
  const restoreUrl=new URL(target);restoreUrl.pathname='/'+restoreDb;
  const restoreEnv={...env,DATABASE_URL:restoreUrl.href};
  execFileSync(process.execPath,[path.join(base,'migrate-core99.js'),'import-json',exportDir],{env:restoreEnv,stdio:'pipe'});
  const restoredPool=openPool(restoreEnv);
  try { assert.deepEqual((await hydrateCore(restoredPool)).values,(await hydrateCore(dbPool)).values); }
  finally { await restoredPool.end(); }
  console.log('PASS: real database export, import into a second database, exact core record round trip');
  console.log('PASS: live PostgreSQL revision conflict refuses acknowledgment and readiness, no phantom profile, clean restart reconciles');
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  try{await stop();await dbPool.end();if(restoreCreated)await admin.query('DROP DATABASE '+restoreDb+' WITH (FORCE)');if(created)await admin.query('DROP DATABASE '+db+' WITH (FORCE)');}
  finally{await admin.end();fs.rmSync(tmp,{recursive:true,force:true});}
}).catch(e=>{console.error(e);process.exitCode=1;});
