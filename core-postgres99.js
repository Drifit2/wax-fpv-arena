'use strict';
const {PgStorage}=require('./storage99-pg');
const {keys,validateCore}=require('./core-records99');
async function hydrateCore(pool){
 const pg=new PgStorage(pool), values={}, revisions=new Map();
 // One statement gives a consistent snapshot of all three records.
 const result=await pool.query('SELECT name,payload,revision FROM fpv_storage99 WHERE name = ANY($1::text[])',[keys]);
 for(const row of result.rows){
  if(!keys.includes(row.name)||revisions.has(row.name))throw Error('Unexpected core record');
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(row.payload));
  const revision=Number(row.revision);
  if(!value||Array.isArray(value)||typeof value!=='object'||!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid core record');
  values[row.name]=validateCore(row.name,value);revisions.set(row.name,revision);
 }
 if(revisions.size!==keys.length)throw Error('Core migration incomplete; refusing empty startup');
 let tail=Promise.resolve(),halted=false;
 return {values,get halted(){return halted;},save(name,value){
  if(!keys.includes(name))throw Error('Unknown core record');
  const bytes=Buffer.from(JSON.stringify(value));
  const task=tail.then(async()=>{if(halted)throw Error('Core persistence halted');try{
   const [row]=await pg.writeBatch([{name,bytes,expected:revisions.get(name)}]);
   const revision=Number(row.revision);if(!Number.isSafeInteger(revision)||revision!==revisions.get(name)+1)throw Error('Invalid committed revision');
   revisions.set(name,revision);values[name]=JSON.parse(bytes.toString('utf8'));
  }catch(e){halted=true;throw e;}});tail=task.catch(()=>{});return task;
 }};
}
module.exports={hydrateCore,keys};
