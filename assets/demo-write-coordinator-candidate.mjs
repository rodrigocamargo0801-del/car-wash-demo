// Candidate only; no application import yet. All writers share origin+dataset lock.
export function createDemoWriteCoordinator({key,storage,requestLock,getEpoch,requireInitialized=false}){
 let lease=null,leaseCurrent=null;
 const run=async(write,isCurrent=()=>true)=>{
  if(typeof requestLock!=='function')throw Error('Gravação DEMO indisponível: bloqueio seguro não suportado.');
  const epoch=getEpoch();
  return requestLock(key,async()=>{
   if(epoch!==getEpoch()||!isCurrent())throw Error('A sessão mudou. Reabra antes de salvar.');
   if(requireInitialized&&storage.getItem(key)===null)throw Error('Salve os exemplos explicitamente antes de alterar este conjunto isolado.');
   if(storage.getItem(key+':initialization-intent-v1')!==null)throw Error('Inicialização incerta preservada. Reconsulte antes de salvar.');
   const token=Object.freeze({});lease=token;leaseCurrent=()=>epoch===getEpoch()&&isCurrent();
   try{return await write(token)}finally{lease=null;leaseCurrent=null;}
  });
 };
 return {
  run,
  assertLease(token){if(!lease||token!==lease||!leaseCurrent())throw Error('Gravação sem bloqueio seguro recusada.');},
  wrapApi(api){return async(path,data,options={})=>{
   if(data===undefined||['/api/login','/api/logout'].includes(path))return api(path,data,options);
   const snapshot=structuredClone(data);
   return run(token=>api(path,snapshot,{...options,demoWriteToken:token}),()=>typeof options.isCurrent!=='function'||options.isCurrent());
  };},
  wrapOffer(save,isCurrent,onError){return async(owner)=>{try{return await run(token=>save(owner,token),()=>isCurrent(owner))}catch(error){onError(error,owner);}};}
 };
}
