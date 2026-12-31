/* Car Wash DEMO: cadastro atomico e telas de recepcao / OS.
   Reusa contatos, bloqueio, revisao e armazenamento oficial. Sem estado paralelo. */
(function(){
'use strict';
const sqlMode=()=>new URLSearchParams(location.search).get('modo')==='sql';
const sqlVerified=()=>sqlMode()&&globalThis.CarWashSqlOperational?.enabled===true;
const allowed=()=>sessionAuthenticated&&!persistentAgendaMode&&!document.querySelector('#login').open&&(!sqlMode()||sqlVerified());
const capability=name=>!sqlMode()||sqlVerified()&&globalThis.CarWashSqlOperational?.capabilities?.[name]===true;
const sourceContacts=()=>sqlMode()?contacts:demoContacts;
const sourceOrders=()=>sqlMode()?orders:demoOrders;
const sourceConfig=()=>sqlMode()?unitConfig:demoConfig;
const syncLocal=()=>{if(!sqlMode())demoSync();};
const isActiveOrder=o=>!['entregue','cancelada','cancelado'].includes(o.status);
const isVehicleActive=v=>v?.active!==false;
const d=s=>document.querySelector(s);
const plateValue=v=>String(v||'').trim().toUpperCase().replace(/[ -]/g,'');
const plateValid=v=>/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(v);
const vehicles=c=>Array.isArray(c.vehicles)?c.vehicles:[];
const fileLimit=256*1024;
const photoMagic=(type,b)=>type==='image/jpeg'&&b[0]===255&&b[1]===216&&b[2]===255||type==='image/png'&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
async function checkedPhoto(photo){
 if(photo==null)return null;
 if(!photo||!['image/jpeg','image/png'].includes(photo.mime)||typeof photo.content!=='string'||photo.content.length>350000)throw Error('Foto local inválida.');
 let bytes;try{bytes=Uint8Array.from(atob(photo.content),c=>c.charCodeAt(0));}catch{throw Error('Foto inválida.');}
 if(bytes.length<1||bytes.length>fileLimit||photo.size!==bytes.length||!photoMagic(photo.mime,bytes))throw Error('Foto não corresponde ao formato, ou ultrapassa 256 KB.');
 let bitmap;try{bitmap=await createImageBitmap(new Blob([bytes],{type:photo.mime}));if(bitmap.width<1||bitmap.height<1||bitmap.width*bitmap.height>12000000)throw Error();}catch{throw Error('Foto não pôde ser decodificada com segurança.');}finally{bitmap?.close();}
 return {mime:photo.mime,content:photo.content,size:bytes.length};
}
async function packPhoto(file){
 if(!file?.size)return null;
 if(file.size>fileLimit||!['image/jpeg','image/png'].includes(file.type))throw Error('Escolha uma foto fictícia JPEG ou PNG de até 256 KB.');
 const bytes=new Uint8Array(await file.arrayBuffer());let bin='';for(let i=0;i<bytes.length;i+=16384)bin+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return {mime:file.type,size:bytes.length,content:btoa(bin)};
}
const originalApi=apiUnlocked;
apiUnlocked=async function(path,data,options={}){
 // SQL operational mode must be dispatched by the authenticated same-origin api()
 // adapter before reaching this local-only implementation. No DEMO fallback.
 if(sqlMode())throw Error('O modo SQL não usa a API local de demonstração.');
 if(path==='/api/vehicle-registration'){
  const epoch=sessionEpoch,requireCurrent=()=>{if(!allowed()||epoch!==sessionEpoch||typeof options.isCurrent==='function'&&!options.isCurrent())throw Error('Sessão DEMO indisponível.');};
  requireCurrent();if(!options.demoWriteToken||!data)throw Error('Gravação segura indisponível.');
  const action=data.action||'create';
  if(!['create','edit','archive'].includes(action))throw Error('Ação de cadastro inválida.');
  const plate=plateValue(data.plate);if(!plateValid(plate))throw Error('Confirme a placa (ABC1D23 ou ABC1234).');
  const model=action==='archive'?'':demoCashText(data.model,'Modelo',100),color=action==='archive'?'':demoCashText(data.color,'Cor',50,false);
  const photo=data.photo===undefined?undefined:await checkedPhoto(data.photo);
  const reason=action==='archive'?demoCashText(data.reason,'Motivo do arquivamento',500):'';
  requireCurrent();demoSync();
  const next=structuredClone(demoContacts),now=new Date().toISOString();
  const owner=next.find(c=>c.id===data.contact_id);
  const existing=owner&&vehicles(owner).find(v=>plateValue(v.plate)===plate);
  if(action!=='create'){
   if(!owner||owner.active!==true||owner.revision!==data.expected_revision||!existing||existing.active===false)throw Error('Cadastro mudou, está arquivado ou não existe. Atualize a ficha.');
   if(action==='archive'){
    if(demoOrders.some(o=>plateValue(o.plate)===plate&&isActiveOrder(o)))throw Error('Este veículo ainda possui uma OS aberta. Conclua ou cancele o atendimento antes de arquivar.');
    existing.active=false;existing.archived_at=now;existing.archive_reason=reason;
    owner.events.push({at:now,action:'Veículo arquivado: '+plate+' · '+reason});
   }else{
    Object.assign(owner,demoContactData({name:data.name,phone:data.phone,notes:owner.notes}));
    Object.assign(existing,{model,color,updated:now});
    if(photo&&existing.photo){
     const prior=Array.isArray(existing.photo_history)?existing.photo_history:[];
     if(prior.length>=3)throw Error('Limite de versões fotográficas da DEMO alcançado; preserve as fotos anteriores.');
     existing.photo_history=[...prior,{...existing.photo,replaced_at:now}];
    }
    if(photo)existing.photo=photo;
    owner.events.push({at:now,action:'Cadastro atualizado: '+plate+' · visitas anteriores preservadas'});
   }
   owner.revision++;owner.updated=now;existing.updated=now;
   requireCurrent();demoCommit({contacts:next},options.demoWriteToken);
   return {contact_id:owner.id,plate,vehicle_id:existing.id||existing.vehicle_id||'',revision:owner.revision};
  }
  if(next.some(c=>vehicles(c).some(v=>plateValue(v.plate)===plate)))throw Error('Esta placa já tem cadastro, inclusive arquivado. Consulte a ficha existente.');
  let contact;
  if(data.contact_id){
   contact=next.find(c=>c.id===data.contact_id&&c.active===true);
   if(!contact||contact.revision!==data.expected_revision)throw Error('Atualize a seleção do cliente antes de salvar.');
  }else{
   const id=demoCashText(data.id,'Identificador',80),clean=demoContactData(data);
   if(!/^[a-zA-Z0-9_-]{8,80}$/.test(id)||next.some(c=>c.id===id))throw Error('Identificador duplicado ou inválido.');
   contact={...clean,id,active:true,revision:0,created:now,updated:now,events:[{at:now,action:'Contato criado'}],request_hash:JSON.stringify(clean),vehicles:[]};next.push(contact);
  }
  if(demoOrders.some(o=>plateValue(o.plate)===plate&&o.contact_id&&o.contact_id!==contact.id))throw Error('Placa possui visitas vinculadas a outro cliente. Revise o histórico antes de qualquer associação.');
  if(vehicles(contact).length>=20)throw Error('Limite de 20 veículos por ficha DEMO.');
  const vehicle_id=requestKey();
  contact.vehicles=[...vehicles(contact),{id:vehicle_id,plate,model,color,photo:photo||null,active:true,created:now,updated:now}];
  if(data.contact_id)contact.revision++;
  contact.updated=now;contact.events.push({at:now,action:'Veículo cadastrado: '+plate});
  requireCurrent();demoCommit({contacts:next},options.demoWriteToken);
  return {contact_id:contact.id,plate,vehicle_id,revision:contact.revision};
 }
 return originalApi(path,data,options);
};
const nav=document.querySelector('aside nav');const item=nav.querySelector('[data-flow-receive]')||document.createElement('button');item.removeAttribute('data-flow-receive');
item.type='button';item.dataset.view='vehicle-history';item.setAttribute('aria-label','3. Consulta de clientes e veículos');item.innerHTML='<span aria-hidden="true">↶</span><span class="flow-nav-full">3. Consulta de clientes e veículos</span><span class="flow-nav-short" aria-hidden="true">Consulta</span>';
nav.insertBefore(item,nav.querySelector('[data-view=queue]'));
// Mantém atalhos internos de entrada, mas a aba 3 é exclusivamente consulta.
document.querySelectorAll('[data-flow-receive]').forEach(b=>{b.removeAttribute('data-flow-receive');b.dataset.view='receive';});
const mobile=document.querySelector('#mobile-menu [data-view=queue]');if(mobile){const b=document.createElement('button');b.type='button';b.dataset.view='vehicle-history';b.innerHTML='<strong>3. Consulta de clientes e veículos</strong><span>Buscar clientes, placas, visitas e fotos</span>';mobile.before(b);}
viewTitles.receive='Registrar entrada';sectionTitles.receive='Registrar nova visita de veículo';
sectionTitles.customers='Cadastrar cliente e veículo';viewTitles['vehicle-history']='Consulta de clientes e veículos';sectionTitles['vehicle-history']='Consultar cadastros, visitas e registros fotográficos';
const css=document.createElement('style');css.textContent='#registration-panel{margin-top:12px}#registration-panel form{display:grid;gap:12px}#registration-panel fieldset{min-width:0;border:1px solid var(--line,#dce5df);border-radius:10px;padding:12px}#registration-panel label{display:block;min-width:0}#registration-panel input,#registration-panel select{width:100%;max-width:100%}.reg-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}.reg-photo{width:88px;height:64px;object-fit:cover;border-radius:7px}.receiving-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}.receiving-cards article{overflow-wrap:anywhere;border:1px solid #dce5df;border-radius:10px;padding:14px;background:white}.receiving-capacity{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.receiving-capacity div{padding:12px;background:white;border:1px solid #dce5df;border-radius:10px}.receiving-capacity strong{display:block;font-size:20px}.os-flow-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px;padding:4px;border:1px solid var(--line,#dce5df);border-radius:12px;background:#f7faf8}.os-flow-tabs button{border:0;background:transparent}.os-flow-tabs button.selected{background:#007cff;color:white}.reg-note{overflow-wrap:anywhere}#os-register-panel{margin:0 0 14px}#os-register-panel h2,#os-register-panel h3{margin:.3em 0 .5em}#os-register-select{width:100%;min-height:44px;max-width:100%}.os-register-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px}.os-register-layout>section{min-width:0;border:1px solid #dce7f0;border-radius:12px;padding:12px;background:#fff;overflow-wrap:anywhere}.os-register-layout dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0}.os-register-layout dl div{min-width:0;padding:9px;background:#f3f7fb;border-radius:8px}.os-register-layout dt{font-size:.82rem;color:#536e86}.os-register-layout dd{margin:4px 0 0;font-weight:600}.os-register-layout .os-entry-summary{list-style:none;padding:0;margin:0}.os-entry-summary li{padding:5px 0;border-bottom:1px solid #e6edf4}.os-register-photo{width:78px;height:57px;object-fit:cover;border-radius:7px}.os-register-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.os-history-table{border:1px solid #dce7f0;border-radius:12px;overflow:hidden;background:#fff}.os-history-head,.os-history-row{display:grid;grid-template-columns:minmax(105px,1fr) minmax(80px,.8fr) minmax(120px,1.15fr) minmax(110px,1fr) minmax(110px,1fr) minmax(90px,.8fr) minmax(105px,1fr) minmax(90px,.9fr);gap:9px;align-items:center;padding:9px 12px}.os-history-head{background:#e7f0fb;color:#173b62;font-weight:700;font-size:.82rem}.os-history-row{border-top:1px solid #dce7f0;font-size:.87rem}.os-history-cell{min-width:0;overflow-wrap:anywhere;line-height:1.35}.os-history-cell small{display:block;line-height:1.4;margin-top:2px}.os-history-cell .status-tag{display:inline-flex;align-items:center;max-width:100%;margin:0 0 4px;padding:4px 7px;line-height:1.25;white-space:normal;vertical-align:top}.os-flow-tabs button:not(.selected){color:#173b62;background:#fff}.os-history-actions{display:grid;gap:5px;align-content:center}.os-history-actions button{min-height:36px;white-space:normal;overflow-wrap:anywhere;padding:6px 7px;line-height:1.2}.os-flow-tabs button:focus-visible,#os-register-select:focus-visible,.os-history-actions button:focus-visible{outline:3px solid #1c6dd0;outline-offset:2px}.os-flow-tabs button{min-height:44px;white-space:normal;overflow-wrap:anywhere} @media(max-width:1100px){.os-history-head{display:none}.os-history-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px}.os-history-cell:before{content:attr(data-label);display:block;color:#526c84;font-size:.76rem;margin-bottom:3px;font-weight:600}.os-history-actions{grid-column:1/-1;display:flex;flex-wrap:wrap}.os-history-actions button{flex:1;min-height:44px}.os-history-actions:before{width:100%}} @media(max-width:620px){.os-register-layout{grid-template-columns:minmax(0,1fr)}.os-register-layout dl{grid-template-columns:repeat(2,minmax(0,1fr))}.os-flow-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.os-flow-tabs button{font-size:.86rem;padding:7px}.os-register-actions button{width:100%;min-height:44px}}';css.textContent+=' @media(max-width:600px){aside nav button[data-view=vehicle-history]{display:none}} .consult-visit-photos{margin-top:8px}.consult-visit-photos>div{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px} #vehicle-history-access-results{display:grid;gap:12px;margin-top:12px}.vehicle-history-access-card,.visit-item{min-width:0;overflow-wrap:anywhere;border:1px solid #dce7f0;border-radius:10px;background:#fff;padding:12px}.visit-timeline{display:grid;gap:8px}.vehicle-history-access-card h4{margin:0 0 8px;color:#173b62}.vehicle-history-access-card p,.visit-item p{margin:6px 0}';css.textContent+=' #registration-book-hint{margin:4px 0;color:#184d88;font-weight:600}#registration-book-hint:focus{outline:2px solid #1c6dd0;outline-offset:3px}#registration-book{min-height:44px}';css.textContent+=' .consultation-vehicle-head{display:grid;grid-template-columns:minmax(0,250px) minmax(0,1fr);gap:18px;align-items:start}.consultation-photo{margin:0;border:1px solid #d5e3ed;border-radius:10px;overflow:hidden;background:#f3f7fb;min-width:0}.consultation-photo .consultation-portrait{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:contain;background:#eef3f8;border-radius:0}.consultation-photo figcaption{display:grid;gap:4px;padding:9px 11px;color:#536e87;font-size:.8rem}.consultation-photo figcaption strong{font-size:.95rem;color:#173b62;letter-spacing:.04em}.consultation-no-photo{padding:25px 9px;text-align:center;min-height:100px;display:grid;place-items:center;color:#536e87}.consultation-profile{min-width:0}.consultation-profile h4{font-size:1.12rem}.consultation-name{font-weight:700;color:#174c85;font-size:1rem}.consultation-profile dl{margin:12px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.consultation-profile dt{font-size:.78rem;color:#536e87;display:inline}.consultation-profile dd{display:inline;margin:0;font-weight:600;overflow-wrap:anywhere}.consultation-identifiers{font-size:.82rem;color:#536e87}.consultation-identifiers summary,.consultation-photo-history summary{cursor:pointer;color:#184d88;font-weight:600;min-height:32px}.consultation-visit-heading{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;margin:18px 0 9px;border-top:1px solid #dce7f0;padding-top:12px}.consultation-visit-heading strong{margin:0;color:#173b62;font-size:1rem}.consultation-visit-heading{cursor:pointer}.consultation-visit-heading:focus-visible{outline:3px solid #1c6dd0;outline-offset:2px}.consultation-visit-heading>span:after{content:" · Ver ↓";font-weight:700}.consultation-visits[open]>.consultation-visit-heading>span:after{content:" · Recolher ↑"}#vehicle-history-access-results>.vehicle-history-access-card[data-history-plate]{padding:14px}.consultation-visit-heading span{font-size:.85rem;color:#536e87}.visit-timeline .visit-item{border-left:3px solid #4389e9;background:#f8fbff}.consultation-photo-history{margin-top:12px}.consultation-photo-history>div{display:flex;flex-wrap:wrap;gap:10px}.consultation-photo-history figure{max-width:150px;margin:0}.consultation-photo-history .consultation-portrait{width:140px;max-width:100%;height:95px;object-fit:contain}.consultation-photo-history figcaption{font-size:.75rem;color:#536e87}@media(max-width:620px){.consultation-vehicle-head{grid-template-columns:minmax(0,1fr);gap:12px}.consultation-photo{max-width:360px;width:100%}.consultation-profile dl{gap:8px}.consultation-visit-heading{margin-top:12px}.vehicle-history-access-card{padding:10px}}';document.head.appendChild(css);
function hideTools(){
 for(const s of ['#metrics','#agenda-tools','#finance-tabs','#finance-tools','#expense-tools','#cash-tools','#customer-tools','#contact-tools','#report-tools','#history-tools','#operation-summary','#overview-dashboard','.stage-filter','#search','#receive'])if(d(s))d(s).hidden=true;
}
// Public DEMO illustrations are display-only. Exact original fixture identities are
// required, so a new/reassigned/edited vehicle or SQL identity cannot inherit a photo.
const illustratedScenarioVehicles=Object.freeze([
 ['Ana Exemplo','DEM1A01','Onix','branco'],
 ['Bruno Exemplo','DEM1A02','Carro prata · acervo ilustrativo','prata'],
 ['Carla Exemplo','DEM1A03','HB20','azul'],
 ['Diego Exemplo','DEM1A04','Carro prata · acervo ilustrativo','prata'],
 ['Elisa Exemplo','DEM1A05','Argo','vermelho'],
 ['Felipe Exemplo','DEM1A06','Corolla','cinza'],
 ['Gabi Exemplo','DEM1A07','Duster','verde']
]);
function scenarioIllustration(record){
 if(sqlMode()||!record.registered||record.contact?.revision!==0||record.active===false||record.photo&&!record.photo.demo_fixture)return null;
 const idx=illustratedScenarioVehicles.findIndex((row,i)=>record.contactId==='scenario-contact-'+(i+1)&&record.vehicleId==='scenario-vehicle-'+(i+1)&&record.contact?.name===row[0]&&record.plate===row[1]&&record.model===row[2]&&record.color===row[3]);
 if(idx<0)return null;
 return 'assets/consulta-demo/'+illustratedScenarioVehicles[idx][1]+'.jpg';
}
function renderVehicleHistoryAccess(){
 const slot=d('#vehicle-history-access-results');if(!slot||!allowed())return;
 const rawQuery=String(d('#vehicle-history-search')?.value||'').trim(),plateQuery=plateValue(rawQuery),nameQuery=searchText(rawQuery);
 const start=d('#vehicle-history-start')?.value||'',end=d('#vehicle-history-end')?.value||'';
 const validDate=value=>!value||(/^\d{4}-\d{2}-\d{2}$/.test(value)&&value.slice(0,4)!=='0000'&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value);
 if(!validDate(start)||!validDate(end)||start&&end&&start>end){slot.innerHTML='<p role="alert">Informe um período válido.</p>';return;}
 const byKey=new Map(),unitId=String(unitConfig?.id||unitConfig?.unit_id||unitConfig?.unit_name||'');
 const vehicleIdOf=item=>String(item?.vehicle_id||item?.vehicleId||'');
 const contactIdOf=order=>String(order?.contact_id||'');
 const keyFor=(unit,vehicleId,plate,contactId)=>JSON.stringify([unit,vehicleId?'id':'plate-contact',vehicleId||plate,contactId||null]);
 const orderUnit=order=>String(order?.unit_id||order?.unitId||unitId);
 for(const contact of sourceContacts())for(const vehicle of vehicles(contact)){
  const plate=plateValue(vehicle.plate);if(!plate)continue;
  const vehicleId=vehicleIdOf(vehicle)||String(vehicle.id||''),contactId=String(contact.id||''),key=keyFor(unitId,vehicleId,plate,contactId);
  byKey.set(key,{...vehicle,plate,vehicleId,unitId,contactId,contact,visits:[],registered:true});
 }
 for(const order of sourceOrders()){
  const plate=plateValue(order.plate),ownerUnit=orderUnit(order);if(!plate||ownerUnit!==unitId)continue;
  const vehicleId=vehicleIdOf(order),contactId=contactIdOf(order),key=keyFor(ownerUnit,vehicleId,plate,contactId);
  const legacyMatch=!vehicleId&&contactId?[...byKey.values()].filter(r=>r.registered&&r.unitId===ownerUnit&&r.plate===plate&&r.contactId===contactId):[];
  let record=byKey.get(key)||(legacyMatch.length===1?legacyMatch[0]:null);
  if(!record){record={plate,model:order.model||'',vehicleId,unitId:ownerUnit,contactId,contact:sourceContacts().find(c=>String(c.id)===contactId)||null,visits:[],registered:false};byKey.set(key,record);}
  record.visits.push(order);
 }

 const timestamp=value=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return 'não registrada';try{return unitTimestamp(value)||'não registrada'}catch{return 'não registrada'}};
 const localDay=value=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return '';try{return unitDay(value)||''}catch{return ''}};
 const matchesPeriod=order=>{const day=localDay(order.created);return (!start&&!end)||Boolean(day&&(!start||day>=start)&&(!end||day<=end));};
 const rows=[...byKey.values()].filter(record=>(!rawQuery||plateValue(record.plate).includes(plateQuery)||searchText(record.contact?.name||'').includes(nameQuery)||record.visits.some(order=>searchText(order.customer||'').includes(nameQuery)||searchText(order.model||'').includes(nameQuery))||searchText(record.model||'').includes(nameQuery))&&((!start&&!end)||record.visits.some(matchesPeriod))).sort((a,b)=>String(a.contact?.name||a.visits[0]?.customer||'').localeCompare(String(b.contact?.name||b.visits[0]?.customer||''),'pt-BR')||a.plate.localeCompare(b.plate));
 const withoutVehicle=(!start&&!end)?sourceContacts().filter(c=>!vehicles(c).length&&!rows.some(r=>r.contactId===String(c.id||''))&&(!rawQuery||searchText(c.name||'').includes(nameQuery))):[];

 const validPortrait=p=>p&&['image/png','image/jpeg'].includes(p.mime)&&typeof p.content==='string'&&p.content.length<=350000&&/^[A-Za-z0-9+/=]+$/.test(p.content);
 const portrait=(p,plate,alt)=>'<img class="reg-photo consultation-portrait" loading="lazy" alt="'+esc(alt+' '+plate)+'" src="data:'+p.mime+';base64,'+esc(p.content)+'">';
 const image=record=>{
  const p=record.registered&&record.photo,illustration=scenarioIllustration(record);
  const title=record.plate+' · '+[record.model,record.color].filter(Boolean).join(' · ');
  const own=validPortrait(p)&&(!illustration||!p.demo_fixture);
  if(illustration){
   return '<figure class="consultation-photo"><img class="reg-photo consultation-portrait" loading="lazy" src="'+esc(illustration)+'" alt="Imagem ilustrativa de '+esc(title)+'"><figcaption><strong>'+esc(record.plate)+'</strong><span>Imagem ilustrativa DEMO · não é foto da vistoria</span></figcaption></figure>';
  }
  return '<figure class="consultation-photo">'+(own?portrait(p,record.plate,'Foto cadastral'+(p.demo_fixture?' fictícia':'')):'<div class="consultation-no-photo">Sem foto cadastral</div>')+'<figcaption><strong>'+esc(record.plate)+'</strong><span>'+(own?'Foto cadastral '+(p.demo_fixture?'fictícia ilustrativa ':'')+'· não comprova a condição na entrada':'Foto cadastral: não registrada.')+'</span></figcaption></figure>';
 };
 const previousPhotos=record=>{
  const list=(Array.isArray(record.photo_history)?record.photo_history:[]).filter(validPortrait);
  if(!list.length)return '';
  return '<details class="consultation-photo-history"><summary>Versões fotográficas anteriores ('+list.length+')</summary><div>'+list.map(p=>'<figure>'+portrait(p,record.plate,'Foto cadastral anterior'+(p.demo_fixture?' fictícia':''))+'<figcaption>'+esc(p.demo_fixture?'Ilustração original · sem valor de vistoria':'Foto cadastral anterior')+' · '+esc(timestamp(p.replaced_at))+'</figcaption></figure>').join('')+'</div></details>';
 };
 slot.innerHTML=rows.map(record=>{
  const eligible=record.visits.filter(matchesPeriod).sort((a,b)=>(Date.parse(b.created)||0)-(Date.parse(a.created)||0));
  const visitHtml=eligible.map(order=>{
   const photos=Array.isArray(order.photos)?order.photos.filter(photo=>photo&&!photo.demo_stock&&!photo.ocr_fixture&&(!photo.order_id||photo.order_id===order.id)):[];
   const entries=photos.filter(photo=>photo.kind==='entrada'),exits=photos.filter(photo=>photo.kind==='saida');
   const photoGroup=(items,title)=>items.length?'<section class="consult-visit-photos"><strong>'+esc(title)+'</strong><div>'+items.map((photo,index)=>savedPhotoImage(photo.url,title+' '+(index+1)+' da OS '+order.id,{className:'reg-photo',preview:true,loading:'lazy',width:88,height:64})).join('')+'</div></section>':'';

   const incidents=Array.isArray(order.incidents)?order.incidents:[];
   const dates=entries.map(photo=>timestamp(photo.captured_at||photo.received_at)).filter(value=>value!=='não registrada');
   return '<article class="visit-item"><strong>'+esc(order.id||'OS não identificada')+' · '+esc(timestamp(order.created))+'</strong><p>Cliente da visita: '+esc(order.customer||'Não informado')+'</p><p>'+esc(order.service_name||'Serviço não identificado')+' · '+(Number.isFinite(order.amount)?money(order.amount):'Valor não registrado')+' · '+esc(labels[order.status]||order.status||'Etapa não registrada')+'</p><p>Entrada: '+esc(timestamp(order.created))+' · Entrega: '+esc(timestamp(order.delivered_at))+'</p><p>Fotos de entrada da visita vinculadas à OS: '+entries.length+' · Fotos de saída: '+exits.length+(dates.length?' · Registro da foto: '+esc(dates.join(', ')):'')+'</p>'+(!entries.length?'<p>Nenhuma foto de entrada registrada para esta OS.</p>':'')+photoGroup(entries,'Fotos de entrada')+photoGroup(exits,'Fotos de saída')+(incidents.length?'<p>Ocorrências: '+incidents.map(i=>esc(i.description||'Não descrita')+' · '+(i.resolved?'resolvida':'pendente')).join('; ')+'</p>':'')+(order.notes?'<p>Observações: '+esc(order.notes)+'</p>':'')+'<button type="button" data-detail="'+esc(order.id)+'">Ver ordem e fotos</button></article>';
  }).join('')||'<p>Nenhuma visita no período.</p>';
  const missing=record.visits.length-eligible.length;
  return '<article class="vehicle-history-access-card" data-history-plate="'+esc(record.plate)+'" data-history-contact="'+esc(record.contactId)+'"><div class="consultation-vehicle-head">'+image(record)+'<section class="consultation-profile"><h4>'+esc(record.plate)+' · '+esc(record.model||'Modelo não informado')+'</h4><p class="consultation-name">'+esc(record.contact?.name||'Cliente não confirmado')+'</p><dl><div><dt>Cor:</dt> <dd>'+esc(record.color||'Não informada')+'</dd></div><div><dt>Telefone:</dt> <dd>'+esc(record.contact?.phone||'Não informado')+'</dd></div><div><dt>Cadastro:</dt> <dd>'+esc(record.registered?timestamp(record.created):'Não registrado')+'</dd></div><div><dt>Situação:</dt> <dd>'+(record.registered?(isVehicleActive(record)?'Ativo':'Arquivado'):'Histórico derivado da visita')+'</dd></div></dl>'+(record.archive_reason?'<p>Motivo do arquivamento: '+esc(record.archive_reason)+'</p>':'')+'<details class="consultation-identifiers"><summary>Vínculo e identificadores</summary><p>Cliente vinculado: '+esc(record.contact?.name||'Não confirmado')+(record.contactId?' · ID '+esc(record.contactId):'')+'</p><p>'+esc(record.vehicleId?'ID do veículo: '+record.vehicleId+' · Unidade: '+record.unitId:'ID do veículo não registrado. Consulta limitada à placa e ao vínculo explícito do cliente na unidade; visitas sem vínculo permanecem separadas.')+'</p></details></section></div>'+previousPhotos(record)+'<details class="consultation-visits" '+(rows.length===1?'open':'')+'><summary class="consultation-visit-heading"><strong>Histórico de atendimentos</strong><span>'+eligible.length+' de '+record.visits.length+' visita(s)'+(missing?' (outras fora do período ou sem data utilizável)':'')+'</span></summary><div class="visit-timeline">'+visitHtml+'</div></details></article>';
 }).join('')||'<p>Nenhum veículo corresponde aos filtros.</p>';
 if(withoutVehicle.length)slot.insertAdjacentHTML('beforeend','<section class="vehicle-history-access-card" aria-label="Clientes sem veículo cadastrado"><h4>Clientes sem veículo cadastrado</h4>'+withoutVehicle.map(c=>'<p>'+esc(c.name||'Cliente sem nome')+' · '+(c.active?'Ativo':'Arquivado')+'</p>').join('')+'</section>');
}


function vehicleHistory(){
 hideTools();d('#content').hidden=false;
 // Preserve the current consultation while reading; scope never crosses the session/unit.
 const scope=JSON.stringify([sessionEpoch,unitConfig?.id||unitConfig?.unit_id||unitConfig?.unit_name||'',sqlMode()]);
 const existing=d('#vehicle-history-access');
 if(!allowed()){d('#content').textContent='Histórico indisponível nesta sessão.';return;}
 if(existing?.dataset.scope===scope&&!sqlMode())return;
 syncLocal();
 d('#content').innerHTML=''; d('#content').insertAdjacentHTML('beforeend','<section id="vehicle-history-access" class="report-panel" aria-labelledby="vehicle-history-access-title"><h3 tabindex="-1" id="vehicle-history-access-title">Consulta de clientes e veículos</h3><p>Pesquise o cadastro e os atendimentos, com fotos cadastrais e registros de cada visita. Consulta somente leitura. A ficha permanece aberta até você fechar ou mudar a busca.</p><div class="os-register-actions"><button type="button" id="vehicle-history-refresh-manual">Atualizar consulta</button></div><div class="reg-fields"><label>Cliente, placa ou modelo<input id="vehicle-history-search" type="search" placeholder="Nome, ABC1D23 ou modelo"></label><label>Atendimentos de<input id="vehicle-history-start" type="date"></label><label>Atendimentos até<input id="vehicle-history-end" type="date"></label></div><div id="vehicle-history-access-results"></div></section>');
 d('#vehicle-history-access').dataset.scope=scope;
 d('#vehicle-history-refresh-manual').addEventListener('click',async()=>{const panel=d('#vehicle-history-access');if(!allowed()||panel?.dataset.scope!==scope)return;if(sqlMode()){await navigateTo('vehicle-history');return;}syncLocal();renderVehicleHistoryAccess();});
 for(const id of ['vehicle-history-search','vehicle-history-start','vehicle-history-end'])d('#'+id)?.addEventListener('input',renderVehicleHistoryAccess);
 renderVehicleHistoryAccess();

}
function registration(force=false){
 hideTools();d('#content').hidden=false;
 if(!allowed()){d('#content').textContent='Cadastro indisponível nesta sessão.';return;}
 if(!capability('vehicleRegistration')&&!capability('vehicleEdit')&&!capability('vehicleArchive')){d('#content').textContent='Cadastros SQL ainda não autorizados nesta sessão. Nenhuma gravação local será feita.';return;}
 if(!force&&d('#vehicle-registration-form')&&(d('#vehicle-registration-form').dataset.saving==='true'||[...d('#vehicle-registration-form').elements].some(e=>e.tagName==='INPUT'&&e.value||e.name==='contact_id'&&e.value)))return;
 syncLocal();
 const people=sourceContacts().filter(c=>c.active===true);
 const html='<section id="registration-panel" class="report-panel"><h2>Cadastro de cliente e veículo</h2><p>'+(sqlMode()?'Cadastro na unidade autenticada do SQL Server.':'Somente dados fictícios neste navegador.')+' Uma placa por cadastro, sem criar atendimento ou ordem de serviço. Agendar depois de salvar é opcional. O CPF não é coletado nesta tela.</p><form id="vehicle-registration-form"><fieldset><legend>Dados do cliente</legend><p class="reg-note">Para editar, arquivar ou agendar um veículo já cadastrado, selecione primeiro o cliente e depois o veículo.</p><label>Cliente existente (opcional)<select name="contact_id"><option value="">Novo cliente</option>'+people.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.id)+'</option>').join('')+'</select></label><div class="reg-fields"><label>Nome<input name="name" maxlength="100" required></label><label>Telefone (opcional)<input name="phone" maxlength="30" type="tel"></label></div></fieldset><fieldset><legend>Dados do veículo</legend><label>Veículo existente (para editar ou arquivar)<select name="vehicle_id"><option value="">Escolha um veículo</option></select></label><div class="os-register-actions"><button type="button" data-reg-action="create">Novo cadastro</button><button type="button" data-reg-action="edit" disabled>Editar</button><button type="button" data-reg-action="archive" disabled>Arquivar cadastro</button></div><div class="reg-fields"><label>Placa<input name="plate" maxlength="8" required placeholder="ABC1D23"></label><label>Modelo<input name="model" maxlength="100" required></label><label>Cor<input name="color" maxlength="50"></label><label>Foto cadastral (opcional)<input type="file" name="photo" accept="image/png,image/jpeg"><small>JPEG ou PNG, até 256 KB. Use imagens fictícias nesta homologação.</small></label></div><label id="registration-archive-reason" hidden>Motivo do arquivamento<textarea name="reason" maxlength="500"></textarea></label><p id="registration-mode" role="status">Cadastrar novo veículo</p></fieldset><div class="os-register-actions"><button type="submit" class="primary" id="registration-save">Salvar cadastro</button><button type="button" id="registration-book" class="primary" aria-describedby="registration-book-hint">Agendar</button><button type="button" id="registration-cancel">Cancelar</button></div><p id="registration-book-hint" class="reg-note" role="status">Salve ou selecione um cliente e veículo para agendar.</p><p role="status" class="reg-note" id="registration-status"></p></form><p class="reg-note">Selecione o cliente pelo identificador; arquivar preserva cadastro e visitas anteriores. Consulte as fichas na aba 3.</p></section>';
 d('#content').innerHTML=html;
 const f=d('#vehicle-registration-form');let action='create',selected,vehicle;
 const mode=d('#registration-mode'),reason=d('#registration-archive-reason');
 const fieldNames=['plate','model','color','photo','name','phone'];
 const key=v=>v.id||v.vehicle_id||v.plate;
 function chooseAction(next){
  action=next;
  const edit=action==='edit',archive=action==='archive';
  f.elements.vehicle_id.disabled=!selected;
  f.elements.plate.readOnly=edit||archive;
  f.elements.name.readOnly=Boolean(selected)&&(!edit||sqlMode()&&!capability('contactEdit'));
  f.elements.phone.readOnly=Boolean(selected)&&(!edit||sqlMode()&&!capability('contactEdit'));
  for(const name of fieldNames)f.elements[name].disabled=archive;
  reason.hidden=!archive;f.elements.reason.required=archive;
  const save=d('#registration-save');save.disabled=!capability(action==='create'?'vehicleRegistration':edit?'vehicleEdit':'vehicleArchive')||(edit||archive)&&!vehicle;
  save.textContent=archive?'Arquivar cadastro':edit?'Salvar alterações':selected?'Cadastrar veículo':'Cadastrar cliente e veículo';
  mode.textContent=archive?'Arquivar sem excluir visitas ou fotos. Informe o motivo.':edit?(sqlMode()&&!capability('contactEdit')?'Editar veículo; nome e telefone do cliente permanecem inalterados.':'Editar os dados do cadastro; as visitas anteriores permanecem intactas.'):'Cadastrar novo veículo';
  if(edit||archive){f.elements.plate.value=vehicle?.plate||'';f.elements.model.value=vehicle?.model||'';f.elements.color.value=vehicle?.color||'';}
  syncBook();
 }
 function choosePerson(){
  selected=people.find(x=>x.id===f.elements.contact_id.value);vehicle=null;
  f.elements.name.value=selected?.name||'';f.elements.phone.value=selected?.phone||'';
  f.elements.vehicle_id.innerHTML='<option value="">Escolha um veículo</option>'+vehicles(selected||{}).map(v=>'<option value="'+esc(key(v))+'" '+(!isVehicleActive(v)?'disabled':'')+'>'+esc(v.plate+' · '+v.model+(!isVehicleActive(v)?' · Arquivado':''))+'</option>').join('');
  f.elements.plate.value='';f.elements.model.value='';f.elements.color.value='';f.elements.photo.value='';f.elements.reason.value='';updateButtons();chooseAction('create');
 }
 function syncBook(){
  const b=d('#registration-book');if(!b)return;
  const clean=Boolean(vehicle&&selected&&isVehicleActive(vehicle)&&selected.active===true&&action==='edit'&&f.dataset.saving!=='true'&&f.elements.name.value===selected.name&&f.elements.phone.value===(selected.phone||'')&&f.elements.plate.value===vehicle.plate&&f.elements.model.value===(vehicle.model||'')&&f.elements.color.value===(vehicle.color||'')&&!f.elements.photo.files.length);
  b.disabled=sqlMode()||f.dataset.saving==='true'||!clean;b.dataset.ready=String(clean&&!sqlMode());
  const hint=d('#registration-book-hint');
  if(hint)hint.textContent=sqlMode()?'Agendamento SQL indisponível nesta demonstração.':action==='archive'?'Cancele o arquivamento antes de agendar.':clean?'Ficha selecionada e salva. Agendar abre o formulário de reserva, sem criar OS.':vehicle?'Salve as alterações ou selecione novamente o veículo antes de agendar.':'Salve o cadastro ou selecione um cliente e veículo existentes para agendar.';
 }
 f.addEventListener('input',syncBook);f.addEventListener('change',syncBook);
 d('#registration-book').onclick=()=>{syncBook();const b=d('#registration-book');if(b.disabled||!allowed()||view!=='customers')return;if(b.dataset.ready!=='true'){const hint=d('#registration-book-hint');if(hint){hint.setAttribute('tabindex','-1');hint.focus();}toast(hint?.textContent||'Salve ou selecione a ficha antes de agendar.');return;}openBooking(undefined,selected.id,undefined,key(vehicle));};
 function updateButtons(){const active=Boolean(vehicle&&selected&&isVehicleActive(vehicle)&&selected.active===true);f.querySelector('[data-reg-action=edit]').disabled=!active||!capability('vehicleEdit');f.querySelector('[data-reg-action=archive]').disabled=!active||!capability('vehicleArchive');f.querySelector('[data-reg-action=create]').disabled=!capability('vehicleRegistration');}
 f.elements.contact_id.addEventListener('change',choosePerson);
 f.elements.vehicle_id.addEventListener('change',()=>{vehicle=vehicles(selected||{}).find(v=>key(v)===f.elements.vehicle_id.value&&isVehicleActive(v));updateButtons();chooseAction(vehicle&&capability('vehicleEdit')?'edit':'create');});
 for(const b of f.querySelectorAll('[data-reg-action]'))b.addEventListener('click',()=>{const next=b.dataset.regAction;if(next!=='create'&&(!vehicle||!selected||!isVehicleActive(vehicle)||selected.active!==true)){d('#registration-status').textContent='Selecione primeiro um cliente e um veículo ativo para '+(next==='edit'?'editar.':'arquivar sem excluir o histórico.');f.elements.contact_id.focus();return;}if(next==='create'){f.elements.vehicle_id.value='';vehicle=null;for(const name of ['plate','model','color','photo','reason'])f.elements[name].value='';}updateButtons();chooseAction(next);});
 d('#registration-cancel').onclick=()=>registration(true);
 updateButtons();chooseAction('create');
 f.addEventListener('submit',async e=>{
  e.preventDefault();const status=d('#registration-status'),epoch=sessionEpoch,nav=navigationRequest;
  const current=()=>allowed()&&sessionEpoch===epoch&&navigationRequest===nav&&view==='customers'&&f.isConnected;
  if(!current()||f.dataset.saving==='true'||d('#registration-save').disabled)return;
  if(action==='archive'&&!window.confirm('Arquivar '+vehicle.plate+' sem excluir o histórico?'))return;
  f.dataset.saving='true';
  const payload={action,id:requestKey(),contact_id:selected?.id||'',expected_revision:sqlMode()&&action==='edit'?vehicle?.revision:selected?.revision,expected_contact_revision:sqlMode()&&action==='edit'?selected?.revision:undefined,vehicle_id:vehicle?key(vehicle):undefined,name:f.elements.name.value,phone:f.elements.phone.value,plate:f.elements.plate.value,model:f.elements.model.value,color:f.elements.color.value,reason:f.elements.reason.value};
  const unlock=lockControls(f);
  try{
   if(action!=='archive'){const packed=await packPhoto(f.elements.photo.files[0]);if(packed)payload.photo=packed;else if(action==='create')payload.photo=null;}
   if(!current())return;const result=await api('/api/vehicle-registration',payload,{isCurrent:current});
   if(!result||!result.contact_id||!result.plate)throw Error('Gravação não confirmada. Atualize a consulta.');
   if(!await loadContacts({isCurrent:current})||!current())return;
   registration(true);
   // Keep the exact persisted identity selected, so the visible actions remain usable after save/refresh.
   if(action!=='archive'&&!sqlMode()){
    const nextForm=d('#vehicle-registration-form'),savedContact=sourceContacts().find(c=>c.id===result.contact_id&&c.active===true);
    const savedVehicle=vehicles(savedContact||{}).find(v=>key(v)===(result.vehicle_id||'')&&v.plate===result.plate&&v.active===true);
    if(nextForm&&savedContact&&savedVehicle){nextForm.elements.contact_id.value=savedContact.id;nextForm.elements.contact_id.dispatchEvent(new Event('change',{bubbles:true}));nextForm.elements.vehicle_id.value=key(savedVehicle);nextForm.elements.vehicle_id.dispatchEvent(new Event('change',{bubbles:true}));}
   }
   d('#registration-status').textContent=(action==='archive'?'Cadastro arquivado: ':action==='edit'?'Cadastro atualizado: ':'Cadastro salvo: ')+result.plate+' · ID '+result.contact_id+'. Nenhuma OS foi criada.';
   if(action!=='archive'&&capability('orderEntry')){
    const b=document.createElement('button');b.type='button';b.id='registration-receive-now';b.textContent='Registrar entrada deste veículo';
    b.onclick=async()=>{if(!allowed()||!await navigateTo('receive'))return;const target=[...document.querySelectorAll('[data-registered-receive]')].find(x=>x.dataset.registeredReceive===result.plate);if(target&&!target.disabled)target.click();else toast('Consulte a capacidade ou a ordem aberta antes de registrar uma entrada.');};d('#registration-status').after(b);
   }
  }catch(err){if(current())status.textContent=err.message;}finally{unlock();delete f.dataset.saving;}
 });
}
let receiveQuery='';
function receiveRows(){
 const result=new Map();
 for(const c of sourceContacts())for(const v of vehicles(c))result.set(v.plate,{...v,contact:c,visits:[]});
 for(const o of sourceOrders()){
  if(!o.plate)continue;
  if(!result.has(o.plate))result.set(o.plate,{plate:o.plate,model:o.model||'',color:'',contact:null,visits:[]});
  result.get(o.plate).visits.push(o);
 }
 for(const r of result.values()){
  r.visits.sort((a,b)=>String(b.created).localeCompare(String(a.created)));
  if(!r.contact&&r.visits.length){
   const ids=new Set(r.visits.map(o=>o.contact_id||''));
   if(ids.size===1&&!ids.has('')){
    const matches=sourceContacts().filter(c=>c.id===[...ids][0]&&typeof c.active==='boolean');
    if(matches.length===1)r.contact=matches[0];else r.unconfirmed=true;
   }else if(ids.size>1)r.unconfirmed=true;
  }
 }
 return [...result.values()].sort((a,b)=>a.plate.localeCompare(b.plate));
}
function capacity(){const rows=sourceOrders(),config=sourceConfig();return {busy:rows.filter(o=>isActiveOrder(o)&&o.bay).length,max:config.bay_count,waiting:rows.filter(o=>o.status==='aguardando'&&!o.bay).length,free:availableStartBays(config,rows.filter(isActiveOrder))||[]};}
function renderReceiveList(){
 const slot=d('#receive-list');if(!slot||!allowed())return;
 const q=searchText(receiveQuery),rows=receiveRows().filter(r=>!q||searchText([r.plate,r.model,r.color,r.contact?.name,...r.visits.map(o=>o.customer)].join(' ')).includes(q));
 const full=capacity().waiting>=2||!capability('orderEntry');
 slot.innerHTML='<p role="status">'+rows.length+' veículo(s)</p><div class="receiving-cards">'+(rows.map(r=>{
  const active=r.visits.find(o=>isActiveOrder(o)),photo=r.photo&&['image/png','image/jpeg'].includes(r.photo.mime)&&/^[A-Za-z0-9+/=]+$/.test(r.photo.content)?'<img class="reg-photo" alt="Foto fictícia cadastrada" src="data:'+r.photo.mime+';base64,'+esc(r.photo.content)+'">':'';
  return '<article><h3>'+esc(r.plate)+' · '+esc(r.model||'Modelo não informado')+'</h3>'+photo+'<p>'+esc(r.color||'')+'</p><p><strong>Cliente cadastrado:</strong> '+esc(r.contact?.name||(r.unconfirmed?'Vínculo histórico não confirmado; selecione o cliente na entrada':'Sem cadastro vinculado; confira dados da visita'))+'</p><p>'+r.visits.length+' atendimento(s)</p><details><summary>Histórico de visitas</summary>'+(r.visits.map(o=>'<p>'+esc(o.customer||'Cliente não informado')+' · '+esc(o.service_name||serviceName(o))+' · '+money(o.amount)+' · '+esc(labels[o.status]||o.status)+' <button type="button" data-detail="'+esc(o.id)+'">Ver OS</button></p>').join('')||'<p>Nenhum atendimento ainda.</p>')+'</details>'+(active?'<button type="button" data-detail="'+esc(active.id)+'">Já recebido · Abrir OS</button>':(r.contact?.active===false||!isVehicleActive(r))?'<p>Cliente ou veículo arquivado. Consulte cadastro antes de receber.</p>':'<button type="button" class="primary" data-registered-receive="'+esc(r.plate)+'" '+(full?'disabled':'')+'>Receber veículo</button>')+'</article>';
 }).join('')||'<p>Nenhum veículo encontrado.</p>')+'</div>';
 const contactList=sourceContacts().filter(c=>!q||searchText(c.name+' '+(c.phone||'')+' '+c.id).includes(q)||rows.some(r=>r.contact?.id===c.id));
 slot.insertAdjacentHTML('beforeend','<h3>Todos os clientes cadastrados</h3><p>Contatos sem veículo também aparecem aqui. Consulte, edite ou confira o histórico da ficha oficial.</p><div class="receiving-cards">'+(contactList.map(c=>'<article><h3>'+esc(c.name)+'</h3><p>'+esc(c.id)+' · '+(c.active?'Ativo':'Arquivado')+'</p><p>'+receiveRows().filter(r=>r.contact?.id===c.id).length+' veículo(s) vinculado(s)</p><button type="button" data-receive-contact="'+esc(c.id)+'">Consultar ficha do cliente</button></article>').join('')||'<p>Nenhum cliente encontrado.</p>')+'</div>');
}
function receive(){
 hideTools();d('#content').hidden=false;
 if(!allowed()){d('#content').textContent='Recebimento indisponível nesta sessão.';return;}
 syncLocal();const cap=capacity();
 d('#content').innerHTML='<section class="report-panel"><h2>Clientes, veículos e histórico</h2><div class="receiving-capacity"><div>Boxes ocupados<strong>'+cap.busy+' / '+cap.max+'</strong></div><div>Fila de espera<strong>'+cap.waiting+' / 2</strong></div></div>'+(!capability('orderEntry')?'<p role="status">Entrada SQL ainda não disponível nesta sessão. Nenhum atendimento será gravado localmente.</p>':cap.waiting>=2?'<p role="status">Fila cheia. Libere uma vaga antes de receber outro veículo.</p>':'')+'<label>Pesquisar por placa, modelo ou cliente<input id="registered-receive-search" type="search" value="'+esc(receiveQuery)+'"></label><button type="button" data-registered-receive="" '+(cap.waiting>=2||!capability('orderEntry')?'disabled':'')+'>Receber novo veículo</button><div id="receive-list"></div></section>';
 d('#registered-receive-search').addEventListener('input',e=>{receiveQuery=e.target.value;renderReceiveList();});renderReceiveList();
}
let osMode='register',osSelectedId='';
window.CarWashOpenOrderHistory=()=>{if(view==='history'&&allowed()){osMode='history';render();}};
function osSafeTimestamp(value){if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return 'Não informado';try{return unitTimestamp(value)}catch{return 'Não informado'}}
function osRegisteredSource(){return Array.isArray(orders)?orders.filter(o=>o&&typeof o.id==='string'&&o.id&&isActiveOrder(o)&&orders.filter(row=>row?.id===o.id).length===1):[];}
function osRegisterPreview(order){
 const slot=d('#os-register-preview');if(!slot)return;
 if(!order){slot.innerHTML='<p class="empty" role="status">Selecione um veículo já recebido para conferir e abrir sua ficha oficial.</p>';return;}
 const values=[['OS',order.id],['Cliente',order.customer||'Não informado'],['Placa',order.plate||'Não informado'],['Modelo',order.model||'Não informado'],['Recebimento',osSafeTimestamp(order.created)],['Serviço',order.service_name||serviceName(order)||'Não informado'],['Valor já registrado',Number.isFinite(order.amount)?money(order.amount):'Não informado'],['Etapa',labels[order.status]||order.status||'Não informado'],['Pagamento',order.payment?'Registrado':'Pendente'],['Responsável',order.responsible||'Não definido']];
 const regions=order.entry_inspection?.regions||{},keys=typeof inspectionPositions==='function'?inspectionPositions():Object.keys(regions),regionNames=typeof photoPositions==='object'?photoPositions:{};
 const inspection=keys.map(key=>{const row=regions[key],label=regionNames[key]||key,state=row?.state==='clear'?'Sem observação':row?.state==='observed'?'Com observação':'Não registrado';return '<li>'+esc(label)+' · '+esc(state)+'</li>';}).join('')||'<li>Nenhuma vistoria registrada.</li>';
 const photos=Array.isArray(order.photos)?order.photos.filter(p=>p?.kind==='entrada'&&!p.demo_stock&&!p.ocr_fixture&&(!p.order_id||p.order_id===order.id)):[];
 const images=photos.map((p,index)=>savedPhotoImage(p.url,'Foto de entrada '+(index+1)+' da OS '+order.id,{className:'os-register-photo',preview:true,loading:'lazy',width:78,height:57})).join('');
 slot.innerHTML='<div class="os-register-layout"><section aria-label="Dados oficiais da ordem"><h3>Dados da ordem</h3><dl>'+values.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(String(value))+'</dd></div>').join('')+'</dl><p><strong>Observações salvas</strong></p><p>'+esc(order.notes||'Nenhuma observação registrada.')+'</p></section><section aria-label="Vistoria e fotos da entrada"><h3>Vistoria de entrada registrada</h3><ul class="os-entry-summary">'+inspection+'</ul><h3>Fotos de entrada</h3><p>'+photos.length+' foto(s) vinculadas à OS. Fotos de acervo não comprovam a entrada.</p>'+(images||'<p>Nenhuma foto de entrada registrada.</p>')+'<p>Para registrar ou alterar vistoria, fotos e observações, use a ficha oficial. O preço já registrado não é recalculado.</p></section></div><div class="os-register-actions"><button class="primary" type="button" data-detail="'+esc(order.id)+'">Abrir ficha oficial / completar OS</button></div>';
}
function osRegistrationPanel(){
 hideTools();d('#content').hidden=false;
 const source=osRegisteredSource();if(!source.some(o=>o.id===osSelectedId))osSelectedId='';
 const options=source.map(o=>'<option value="'+esc(o.id)+'" '+(o.id===osSelectedId?'selected':'')+'>'+esc([o.plate||'Placa não informada',o.customer||'Cliente não informado',o.model||'Modelo não informado',o.service_name||serviceName(o),labels[o.status]||o.status].join(' · '))+'</option>').join('');
 d('#content').innerHTML='<section class="report-panel" id="os-register-panel" aria-labelledby="os-register-title"><h2 id="os-register-title">Completar ordem de serviço</h2><p>A OS é gerada ao receber o veículo. Escolha a ordem existente e complete a ficha oficial, sem receber novamente ou criar outra OS.</p><label for="os-register-select">Veículo já recebido</label><select id="os-register-select" '+(!source.length?'disabled':'')+'><option value="">'+(source.length?'Selecione um veículo':'Nenhuma ordem aberta')+'</option>'+options+'</select><div id="os-register-preview" role="region" aria-label="Resumo da ordem selecionada" aria-live="polite"></div></section>';
 const select=d('#os-register-select');select.addEventListener('change',()=>{osSelectedId=select.value;osRegisterPreview(osRegisteredSource().find(o=>o.id===osSelectedId));});
 if(source.length)osRegisterPreview(source.find(o=>o.id===osSelectedId));else d('#os-register-preview').innerHTML='<p role="status" class="empty">Nenhuma ordem aberta. Registre uma nova entrada no Pátio.</p>';
}
function osHistoryCompact(){
 const list=d('#content > .list');if(!list)return; // preserve empty/error/exact-ID native results
 const nativeRows=[...list.children],ids=nativeRows.map(row=>row.querySelector('button[data-detail]')?.dataset.detail);
 if(!ids.length||ids.some(id=>!id)||new Set(ids).size!==ids.length)return;
 const byId=new Map(orders.map(o=>[o.id,o]));if(ids.some(id=>!byId.has(id)))return;
 const headers=['Entrada','Placa','Cliente','Veículo','Serviço','Valor','Etapa / Pagamento','Ação'];
 const cell=(label,html)=>'<div class="os-history-cell" role="cell" data-label="'+esc(label)+'">'+html+'</div>';
 const table='<section class="os-history-table" role="table" aria-label="Ordens de serviço no histórico filtrado"><div class="os-history-head" role="row">'+headers.map(h=>'<span role="columnheader">'+esc(h)+'</span>').join('')+'</div>'+ids.map(id=>{
  const o=byId.get(id),price=Number.isFinite(o.amount)?money(o.amount):'Não informado',incident=(o.incidents||[]).some(i=>!i.resolved),payment=o.payment?'Pago':'Pagamento pendente';
  return '<article class="os-history-row" role="row" data-os-history-id="'+esc(id)+'">'+cell(headers[0],esc(osSafeTimestamp(o.created)))+cell(headers[1],'<strong>'+esc(o.plate||'Não informado')+'</strong>')+cell(headers[2],esc(o.customer||'Cliente presencial'))+cell(headers[3],esc(o.model||'Veículo recebido'))+cell(headers[4],esc(o.service_name||serviceName(o)))+cell(headers[5],'<strong>'+esc(price)+'</strong>')+cell(headers[6],'<span class="status-tag status-'+esc(o.status)+'">'+esc(labels[o.status]||o.status)+'</span><small>'+esc(payment)+(incident?' · Ocorrência pendente':'')+'</small><small>'+esc(o.responsible?'Responsável: '+o.responsible:'Responsável não definido')+'</small>')+'<div class="os-history-cell os-history-actions" role="cell" data-label="Ação"><button type="button" data-detail="'+esc(id)+'">Ver OS e fotos</button>'+(isActiveOrder(o)&&next[o.status]?'<button class="primary" type="button" data-advance="'+esc(id)+'">'+esc(next[o.status])+'</button>':'')+'</div></article>';
 }).join('')+'</section>';
 list.outerHTML=table;
}
function osToolbar(){
 const focused=document.activeElement?.dataset?.osFlowTab;
 document.querySelectorAll('.os-flow-tabs').forEach(node=>node.remove());
 const header='<nav class="os-flow-tabs" aria-label="Ordens de serviço"><button type="button" data-os-flow-tab="register" '+(osMode==='register'?'class="selected" aria-pressed="true"':'aria-pressed="false"')+'>Completar OS existente</button><button type="button" data-os-flow-tab="history" '+(osMode==='history'?'class="selected" aria-pressed="true"':'aria-pressed="false"')+'>Consultar histórico</button></nav>';
 const tools=d('#history-tools');if(tools)tools.insertAdjacentHTML('beforebegin',header);
 d('#metrics').hidden=true;
 for(const button of document.querySelectorAll('[data-os-flow-tab]'))button.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();button.click();}});
 if(osMode==='history')osHistoryCompact();else osRegistrationPanel();
 if(focused)d('[data-os-flow-tab="'+focused+'"]')?.focus({preventScroll:true});
}

const baseRender=render;
render=function(){
 if(view!=='vehicle-history')d('#vehicle-history-access')?.remove();
 if(view!=='history'||!allowed())document.querySelectorAll('.os-flow-tabs').forEach(node=>node.remove());
 if(view==='receive'){globalThis.CarWashDashboardTabs?.syncView('receive',document);receive();return;}
 if(view==='customers'){globalThis.CarWashDashboardTabs?.syncView('customers',document);d('main > header > div > p').textContent='Cadastro único de cliente, seus veículos e fotos cadastrais.';registration();return;}
 if(view==='vehicle-history'){globalThis.CarWashDashboardTabs?.syncView('vehicle-history',document);d('main > header > div > p').textContent='Consulte os veículos cadastrados e o histórico de cada cliente, inclusive fotos por visita.';vehicleHistory();return;}
 const result=baseRender();
 if(view==='history'&&allowed())osToolbar();
 if(d('#receive'))d('#receive').hidden=true;
 // Native desktop/mobile history and other routes remain functional.
 return result;
};
/* Some original filter event handlers capture the pre-wrapper renderer. Dynamic history rendering keeps their exact filter semantics and compact presentation. */
for(const id of ['history-start','history-end','history-service','history-payment']){const control=d('#'+id);if(control)control.onchange=()=>render();}
for(const [id,eventName] of [['search','oninput'],['stage','onchange']]){const control=d('#'+id),original=control?.[eventName];if(control)control[eventName]=function(event){if(view==='history')return render();return original?.call(this,event);};}
const baseNavigate=navigateTo;
navigateTo=async function(destination,options){
 const prev=view;const result=await baseNavigate(destination,destination==='vehicle-history'?{...options,focusTarget:'#vehicle-history-access-title'}:options);
 if(result&&sqlVerified()&&['receive','vehicle-history','customers'].includes(destination)){
  const epoch=sessionEpoch,nav=navigationRequest,current=()=>allowed()&&sessionEpoch===epoch&&navigationRequest===nav&&view===destination;
  try{if(!await loadContacts({isCurrent:current})||!current())return false;if(!await refresh({isCurrent:current})||!current())return false;render();}catch(error){if(current()){d('#content').textContent='Consulta SQL indisponível. Nenhum dado da DEMO será exibido.';toast(error.message);}return false;}
 }
 if(result&&['receive','vehicle-history'].includes(destination)){
  d('#mobile-more')?.classList.add('selected');
  d('#mobile-more')?.setAttribute('aria-current','page');
 }
 if(result&&destination!=='receive'&&prev==='receive')receiveQuery='';
 return result;
};
const baseOpen=openCheckin;
openCheckin=async function(plate,appointment,options={}){
 if(!allowed())return null;
 if(!capability('orderEntry')){toast('Entrada SQL não disponível. Nenhum atendimento será gravado localmente.');return null;}
 syncLocal();
 if(capacity().waiting>=2){toast('A fila de espera está cheia. Promova um veículo antes de receber outro.');return null;}
 const result=await baseOpen(plate,appointment,options);
 if(!result)return null;
 const form=d('#form'),step=d('#entry-step-service');if(!form||!step)return result;
 d('#entry-destination-field')?.remove();
 const cap=capacity(),optionsHtml=(cap.waiting<2?'<option value="queue">Fila de espera · '+cap.waiting+' / 2 vagas ocupadas</option>':'')+(cap.waiting===0?cap.free.map(b=>'<option value="box:'+b+'">Box '+b+' livre · Alocar veículo</option>').join(''):'');
 const field=document.createElement('label');field.id='entry-destination-field';field.innerHTML='Destino de entrada<select name="entry_target" required>'+optionsHtml+'</select><small>A disponibilidade será revalidada ao salvar. Se houver fila, promova os veículos que aguardam antes de alocar outro diretamente no box. A lavagem será iniciada separadamente.</small>';
 step.insertBefore(field,step.querySelector('.entry-step-actions')||null);entryCaptureBaseline();
 return result;
};
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||b.disabled||!allowed())return;
 if(b.dataset.osFlowTab&&view==='history'&&['register','history'].includes(b.dataset.osFlowTab)){osMode=b.dataset.osFlowTab;render();d('[data-os-flow-tab="'+osMode+'"]')?.focus({preventScroll:true});return;}
 if(view==='receive'&&b.dataset.receiveContact){
  const epoch=sessionEpoch,nav=navigationRequest,id=b.dataset.receiveContact;
  const current=()=>allowed()&&sessionEpoch===epoch&&navigationRequest===nav&&view==='receive'&&b.isConnected;
  try{if(!await loadContacts({isCurrent:current})||!current())return;if(!await loadSchedule({isCurrent:current})||!current())return;showContact(id);}catch(error){if(current())toast(error.message);}return;
 }
 if(view==='receive'&&b.hasAttribute('data-registered-receive')){
  const plate=b.dataset.registeredReceive,record=receiveRows().find(x=>x.plate===plate);
  const epoch=sessionEpoch,intent=navigationIntent;
  const owner=await openCheckin(plate);
  if(!owner||!allowed()||view!=='receive'||epoch!==sessionEpoch||intent!==navigationIntent||!d('#checkin').open)return;
  const form=d('#form');if(record){form.elements.plate.value=record.plate;form.elements.model.value=[record.model,record.color].filter(Boolean).join(' · ');if(record.contact?.active)applyContactSelection('checkin',record.contact.id);entryCaptureBaseline();}
 }
});
if(['customers','history','receive','vehicle-history'].includes(view))render();else if(d('#receive'))d('#receive').hidden=true;
})();
