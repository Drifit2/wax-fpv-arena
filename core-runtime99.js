'use strict';
const {hydrateCore}=require('./core-postgres99');
const {validateCore}=require('./core-records99');
async function openCore({backend='json',root,initial,poolFactory}){
 if(backend!=='json'&&backend!=='postgres')throw Error('Unknown core backend');
 const pg=backend==='postgres'?await hydrateCore(await poolFactory()):null;
 const store=pg||require('./core-persistence99').createCorePersistence(root);
 const values=structuredClone(pg?pg.values:initial);let tail=Promise.resolve(),halted=false;
 return {values,get halted(){return halted;},mutate(name,change){const work=tail.then(async()=>{if(halted)throw Error('Core persistence halted');if(!Object.hasOwn(values,name))throw Error('Unknown core record');const next=structuredClone(values[name]);change(next);validateCore(name,next);try{await store.save(name,next);}catch(e){halted=true;throw e;}values[name]=next;return next;});tail=work.catch(()=>{});return work;}};
}
module.exports={openCore};
