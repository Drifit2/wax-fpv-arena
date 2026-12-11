'use strict';
const {names}=require('./storage99');
function validate(name,bytes){if(!names.includes(name))throw Error('Unknown key');const b=Buffer.from(bytes);if(b.length>67108864)throw Error('Too large');const v=JSON.parse(b.toString('utf8'));if(!v||typeof v!=='object')throw Error('Invalid payload');return b;}
class Conflict extends Error{constructor(){super('Storage revision conflict');this.code='FPV_CONFLICT';}}
class PgStorage{
 constructor(pool){this.pool=pool;}
 async read(name){if(!names.includes(name))throw Error('Unknown key');const r=await this.pool.query('SELECT payload, revision FROM fpv_storage99 WHERE name=$1',[name]);return r.rows[0]||null;}
 async writeBatch(items){if(!Array.isArray(items)||!items.length||items.length>names.length)throw Error('Invalid batch');const seen=new Set();const batch=items.map(x=>{if(seen.has(x.name))throw Error('Duplicate key');seen.add(x.name);if(!Number.isSafeInteger(x.expected)||x.expected<0)throw Error('Invalid revision');return {...x,bytes:validate(x.name,x.bytes)};}).sort((a,b)=>a.name.localeCompare(b.name));const c=await this.pool.connect();let broken=false, committing=false;try{await c.query('BEGIN');const out=[];for(const x of batch){const r=x.expected===0?await c.query('INSERT INTO fpv_storage99(name,payload,revision) VALUES($1,$2,1) ON CONFLICT DO NOTHING RETURNING revision',[x.name,x.bytes]):await c.query('UPDATE fpv_storage99 SET payload=$2,revision=revision+1,updated_at=now() WHERE name=$1 AND revision=$3 RETURNING revision',[x.name,x.bytes,x.expected]);if(r.rowCount!==1)throw new Conflict();out.push({name:x.name,revision:r.rows[0].revision});}committing=true;await c.query('COMMIT');return out;}catch(e){if(committing){broken=true;const uncertain=new Error('Commit outcome unknown; reconcile before retry',{cause:e});uncertain.code='FPV_COMMIT_UNKNOWN';throw uncertain;}try{await c.query('ROLLBACK');}catch{broken=true;throw e;}throw e;}finally{c.release(broken);}}
}
module.exports={PgStorage,Conflict};
