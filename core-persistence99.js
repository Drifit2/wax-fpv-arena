'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const allowed=new Set(['leaderboards.json','pilot_profiles.json','combat_stats.json']);
function createCorePersistence(root){
 const tails=new Map();
 function save(name,value){
  if(!allowed.has(name))throw Error('Unknown core record');
  const bytes=JSON.stringify(value);
  const work=(tails.get(name)||Promise.resolve()).then(async()=>{
   const dest=path.join(root,name),tmp=dest+'.'+crypto.randomUUID()+'.tmp';
   let handle;
   try{handle=await fs.open(tmp,'wx',0o600);await handle.writeFile(bytes);await handle.sync();await handle.close();handle=null;await fs.rename(tmp,dest);const dir=await fs.open(root,'r');try{await dir.sync();}finally{await dir.close();}}
   finally{if(handle)await handle.close();await fs.unlink(tmp).catch(e=>{if(e.code!=='ENOENT')throw e;});}
  });
  tails.set(name,work.catch(()=>{}));return work;
 }
 return {save,drain:()=>Promise.all([...tails.values()])};
}
module.exports={createCorePersistence};
