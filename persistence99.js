'use strict';
const {names,JsonStorage}=require('./storage99');
const {PgStorage}=require('./storage99-pg');
async function initialize({root,backend='json',pool}={}){
 if(backend==='json')return {backend,read:n=>new JsonStorage(root).read(n),write:(n,b)=>new JsonStorage(root).write(n,b)};
 if(backend!=='postgres'||!pool)throw Error('Explicit PostgreSQL pool required');
 const pg=new PgStorage(pool),revisions=new Map();
 for(const n of names){const row=await pg.read(n);if(row){const v=JSON.parse(row.payload.toString('utf8'));if(!v||typeof v!=='object')throw Error('Invalid stored record');const rev=Number(row.revision);if(!Number.isSafeInteger(rev)||rev<1)throw Error('Invalid revision');revisions.set(n,rev);}}
 let failed=false,tail=Promise.resolve();
 return {backend,read:async n=>{if(failed)throw Error('Persistence halted');return pg.read(n);},writeBatch(items){const copy=items.map(x=>({name:x.name,bytes:Buffer.from(x.bytes)}));const work=tail.then(async()=>{if(failed)throw Error('Persistence halted');try{const out=await pg.writeBatch(copy.map(x=>({...x,expected:revisions.get(x.name)||0})));for(const x of out)revisions.set(x.name,Number(x.revision));return out;}catch(e){failed=true;throw e;}});tail=work.catch(()=>{});return work;}};
}
module.exports={initialize};
