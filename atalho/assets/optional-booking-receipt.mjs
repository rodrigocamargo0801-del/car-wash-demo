// Receipt metadata is evidence supplied by the DEMO host after checking its OS.
// This validator cannot itself prove that an order exists in another store.
export function validateBookingReceipt(receipt,booking,tenantId){
 const fail=()=>{throw Error('Vínculo de recebimento DEMO inválido ou de outra reserva.');};
 if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)||Object.keys(receipt).sort().join(',')!=='orderId,origin,requestId,stateKey')fail();
 if(typeof receipt.orderId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(receipt.orderId)||typeof receipt.stateKey!=='string'||!receipt.stateKey.trim()||receipt.stateKey!==receipt.stateKey.trim()||receipt.stateKey.length>200||/[\u0000-\u001f\u007f]/.test(receipt.stateKey))fail();
 if(typeof receipt.origin!=='string')fail();
 let origin;try{origin=new URL(receipt.origin);}catch{fail();}
 if(!['http:','https:'].includes(origin.protocol)||origin.origin!==receipt.origin)fail();
 if(typeof receipt.requestId!=='string')fail();
 const match=/^isolated-booking:([a-z][a-z0-9-]{0,47}):(DEMO-\d{3}):(\d{4}-\d{2}-\d{2})$/.exec(receipt.requestId);
 if(!match||match[2]!==booking?.id||match[3]!==booking?.day||(tenantId!==undefined&&match[1]!==tenantId))fail();
 return Object.freeze({orderId:receipt.orderId,requestId:receipt.requestId,stateKey:receipt.stateKey,origin:receipt.origin});
}
export function sameBookingReceipt(a,b){return ['orderId','requestId','stateKey','origin'].every(key=>a?.[key]===b?.[key]);}
