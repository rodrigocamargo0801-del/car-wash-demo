// Local candidate: not imported by application. Uses existing document schema;
// integration requires Web Locks for every writer of this key, not a fake CAS.
const fail=message=>{throw Error(message);};
export function validateHistoricalDemo(value,now){
 if(!value||value.version!==1||value.revision!==0||!Number.isFinite(now))fail('invalid_snapshot');
 for(const key of ['orders','contacts','order_requests'])if(!Array.isArray(value[key]))fail('invalid_snapshot');
 if(!value.config||!Array.isArray(value.schedule?.appointments)||!Array.isArray(value.schedule?.config_history)||!value.schedule.config||!Array.isArray(value.cash?.expenses)||!Array.isArray(value.cash?.movements)||!Array.isArray(value.cash?.closings))fail('invalid_snapshot');
 const unique=rows=>{const ids=rows.map(x=>x.id);if(ids.some(x=>typeof x!=='string'||!x)||new Set(ids).size!==ids.length)fail('duplicate_or_missing_id');return new Map(rows.map(x=>[x.id,x]));};
 const contacts=unique(value.contacts),orders=unique(value.orders),bookings=unique(value.schedule.appointments),services=unique(value.config.services||[]);
 const past=value=>{const ms=Date.parse(value);if(!Number.isFinite(ms)||ms>now)fail('future_or_invalid_event');};
 for(const c of contacts.values()){if(c.phone||c.phone_digits)fail('real_contact_not_allowed');past(c.created);past(c.updated);for(const e of c.events||[])past(e.at);}
 for(const o of orders.values()){
  if(!services.has(o.service)||!o.created)fail('invalid_demo_relation');
  if(!/^DEM\d[A-Z]\d{2}$/.test(o.plate)||o.customer_phone||!contacts.has(o.contact_id))fail('invalid_demo_relation');
  for(const key of ['created','started','paid_at','delivered_at'])if(o[key])past(o[key]);
  for(const e of o.events||[])past(e.at);
  if(o.appointment_id){const b=bookings.get(o.appointment_id);if(!b||b.order_id!==o.id||b.contact_id!==o.contact_id||b.plate!==o.plate||b.service!==o.service)fail('invalid_demo_relation');}
 }
 for(const b of bookings.values()){
  if(!services.has(b.service)||!b.created)fail('invalid_demo_relation');
  if(b.phone||!contacts.has(b.contact_id)||(b.order_id&&orders.get(b.order_id)?.appointment_id!==b.id))fail('invalid_demo_relation');
  past(b.created);for(const e of b.events||[])past(e.at);
 }
 return true;
}
export function createDemoInitializer({storage,key,withExclusiveLock,validateStored,now=Date.now}){
 if(typeof withExclusiveLock!=='function'||typeof validateStored!=='function'||!key)fail('safe_storage_contract_required');
 const journalKey=key+':initialization-intent-v1';
 const read=()=>{const raw=storage.getItem(key);if(raw===null)return null;let value;try{value=JSON.parse(raw)}catch{fail('invalid_existing_document')}validateStored(value);return {raw,value};};
 const readIntent=()=>{const raw=storage.getItem(journalKey);if(raw===null)return null;let value;try{value=JSON.parse(raw)}catch{fail('invalid_existing_intent')}if(!value||value.version!==1||value.target!==key||typeof value.document!=='string'||Object.keys(value).sort().join(',')!=='document,target,version')fail('invalid_existing_intent');return value;};
 const clearIntent=()=>{try{storage.removeItem(journalKey);return storage.getItem(journalKey)===null}catch{return false}};
 return {
  async reconcile(){return withExclusiveLock(key,async()=>{
   const intent=readIntent(),existing=read();
   if(!intent)return {status:existing?'existing':'empty',document:existing?.value??null,written:false};
   if(!existing)fail('uncertain_missing_document');
   if(existing.raw!==intent.document)fail('uncertain_conflict_preserved');
   const cleared=clearIntent();return {status:'recovered',document:existing.value,written:false,journalRetained:!cleared};
  });},
  async initialize({snapshot,confirmed=false}){
   if(!confirmed)fail('explicit_confirmation_required');
   return withExclusiveLock(key,async()=>{
    const intent=readIntent(),existing=read();
    if(intent){
     if(!existing)fail('uncertain_missing_document');
     if(existing.raw!==intent.document)fail('uncertain_conflict_preserved');
     const cleared=clearIntent();return {status:'recovered',document:existing.value,written:false,journalRetained:!cleared};
    }
    if(existing)return {status:'existing',document:existing.value,written:false};
    validateHistoricalDemo(snapshot,now());
    const document={...structuredClone(snapshot),revision:1,saved_at:new Date(now()).toISOString()};
    const raw=JSON.stringify(document),journal=JSON.stringify({version:1,target:key,document:raw});
    try{storage.setItem(journalKey,journal);if(storage.getItem(journalKey)!==journal)fail('intent_not_preserved')}catch{fail('intent_uncertain_no_document_write')}
    // All writers must share this lock. Recheck before write; never overwrite.
    if(storage.getItem(key)!==null)fail('concurrent_document_preserved');
    try{storage.setItem(key,raw)}catch{fail('write_uncertain_reconsult_required')}
    const observed=read();
    if(observed?.raw!==raw)fail('write_uncertain_reconsult_required');
    const cleared=clearIntent();return {status:'saved',document:observed.value,written:true,journalRetained:!cleared};
   });
  }
 };
}

// Candidate shared boundary for existing mutation entrypoints. Existing app must
// route ALL same-key writers here before enabling initialization in its UI.
export async function withDemoWriteBoundary({key,storage,withExclusiveLock,isCurrent},write){
 if(typeof withExclusiveLock!=='function'||typeof isCurrent!=='function'||typeof write!=='function')fail('safe_storage_contract_required');
 if(!isCurrent())fail('stale_write_context');
 return withExclusiveLock(key,async()=>{
  if(!isCurrent())fail('stale_write_context');
  // Even malformed/unreadable intent means preserve, not discard and overwrite.
  if(storage.getItem(key+':initialization-intent-v1')!==null)fail('initialization_intent_requires_review');
  return write();
 });
}
