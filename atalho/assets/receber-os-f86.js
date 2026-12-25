/* Car Wash DEMO: cadastro atomico e telas de recepcao / OS.
   Reusa contatos, bloqueio, revisao e armazenamento oficial. Sem estado paralelo. */
(function(){
'use strict';
const allowed=()=>sessionAuthenticated&&!persistentAgendaMode&&!document.querySelector('#login').open;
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
 if(path==='/api/vehicle-registration'){
  const epoch=sessionEpoch,requireCurrent=()=>{if(!allowed()||epoch!==sessionEpoch||typeof options.isCurrent==='function'&&!options.isCurrent())throw Error('Sessão DEMO indisponível.');};
  requireCurrent();if(!options.demoWriteToken||!data)throw Error('Gravação segura indisponível.');
  const plate=plateValue(data.plate);if(!plateValid(plate))throw Error('Confirme a placa (ABC1D23 ou ABC1234).');
  const model=demoCashText(data.model,'Modelo',100),color=demoCashText(data.color,'Cor',50,false),photo=await checkedPhoto(data.photo);
  requireCurrent();demoSync();
  const next=structuredClone(demoContacts),now=new Date().toISOString();
  if(next.some(c=>vehicles(c).some(v=>v.plate===plate)))throw Error('Esta placa já tem cadastro. Consulte a ficha existente.');
  let contact;
  if(data.contact_id){
   contact=next.find(c=>c.id===data.contact_id&&c.active===true);
   if(!contact||contact.revision!==data.expected_revision)throw Error('Atualize a seleção do cliente antes de salvar.');
  }else{
   const id=demoCashText(data.id,'Identificador',80),clean=demoContactData(data);
   if(!/^[a-zA-Z0-9_-]{8,80}$/.test(id)||next.some(c=>c.id===id))throw Error('Identificador duplicado ou inválido.');
   contact={...clean,id,active:true,revision:0,created:now,updated:now,events:[{at:now,action:'Contato criado'}],request_hash:JSON.stringify(clean),vehicles:[]};next.push(contact);
  }
  if(demoOrders.some(o=>o.plate===plate&&o.contact_id&&o.contact_id!==contact.id))throw Error('Placa possui visitas vinculadas a outro cliente. Revise o histórico antes de qualquer associação.');
  if(vehicles(contact).length>=20)throw Error('Limite de 20 veículos por ficha DEMO.');
  contact.vehicles=[...vehicles(contact),{plate,model,color,photo,created:now}];
  if(data.contact_id)contact.revision++;
  contact.updated=now;contact.events.push({at:now,action:'Veículo cadastrado: '+plate});
  requireCurrent();demoCommit({contacts:next},options.demoWriteToken);
  return {contact_id:contact.id,plate};
 }
 if(path==='/api/orders'&&data&&!persistentAgendaMode){
  if(!allowed())throw Error('Sessão DEMO indisponível.');
  demoSync();
  const retry=data.request_id&&demoOrderRequests.some(r=>r.id===data.request_id);
  if(!retry&&demoOrders.filter(o=>o.status==='aguardando').length>=2)throw Error('As duas vagas de espera estão ocupadas. Promova um veículo antes de receber outro.');
 }
 return originalApi(path,data,options);
};
const nav=document.querySelector('aside nav');const item=nav.querySelector('[data-flow-receive]')||document.createElement('button');item.removeAttribute('data-flow-receive');
item.type='button';item.dataset.view='receive';item.setAttribute('aria-label','3. Receber veículos');item.innerHTML='<span aria-hidden="true">↪</span><span class="flow-nav-full">3. Receber veículos</span><span class="flow-nav-short" aria-hidden="true">Receber</span>';
nav.insertBefore(item,nav.querySelector('[data-view=queue]'));document.querySelectorAll('[data-flow-receive]').forEach(b=>{b.removeAttribute('data-flow-receive');b.dataset.view='receive';});
const mobile=document.querySelector('#mobile-menu [data-view=queue]');if(mobile){const b=document.createElement('button');b.type='button';b.dataset.view='receive';b.innerHTML='<strong>3. Receber veículos</strong><span>Clientes, veículos, histórico e nova entrada</span>';mobile.before(b);}
viewTitles.receive='Receber veículos';sectionTitles.receive='Clientes, veículos e histórico de atendimentos';
const css=document.createElement('style');css.textContent='#registration-panel{margin-top:12px}#registration-panel form{display:grid;gap:12px}#registration-panel fieldset{min-width:0;border:1px solid var(--line,#dce5df);border-radius:10px;padding:12px}#registration-panel label{display:block;min-width:0}#registration-panel input,#registration-panel select{width:100%;max-width:100%}.reg-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}.reg-photo{width:88px;height:64px;object-fit:cover;border-radius:7px}.receiving-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}.receiving-cards article{overflow-wrap:anywhere;border:1px solid #dce5df;border-radius:10px;padding:14px;background:white}.receiving-capacity{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.receiving-capacity div{padding:12px;background:white;border:1px solid #dce5df;border-radius:10px}.receiving-capacity strong{display:block;font-size:20px}.os-flow-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.os-flow-tabs button.selected{background:#007cff;color:white}.reg-note{overflow-wrap:anywhere}';document.head.appendChild(css);
function hideTools(){
 for(const s of ['#metrics','#agenda-tools','#finance-tabs','#finance-tools','#expense-tools','#cash-tools','#customer-tools','#contact-tools','#report-tools','#history-tools','#operation-summary','#overview-dashboard','.stage-filter','#search','#receive'])if(d(s))d(s).hidden=true;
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
 for(const contact of demoContacts)for(const vehicle of vehicles(contact)){
  const plate=plateValue(vehicle.plate);if(!plate)continue;
  const vehicleId=vehicleIdOf(vehicle)||String(vehicle.id||''),contactId=String(contact.id||''),key=keyFor(unitId,vehicleId,plate,contactId);
  byKey.set(key,{...vehicle,plate,vehicleId,unitId,contactId,contact,visits:[],registered:true});
 }
 for(const order of demoOrders){
  const plate=plateValue(order.plate),ownerUnit=orderUnit(order);if(!plate||ownerUnit!==unitId)continue;
  const vehicleId=vehicleIdOf(order),contactId=contactIdOf(order),key=keyFor(ownerUnit,vehicleId,plate,contactId);
  let record=byKey.get(key);
  if(!record){record={plate,model:order.model||'',vehicleId,unitId:ownerUnit,contactId,contact:demoContacts.find(c=>String(c.id)===contactId)||null,visits:[],registered:false};byKey.set(key,record);}
  record.visits.push(order);
 }
 const rows=[...byKey.values()].filter(record=>!rawQuery||plateValue(record.plate).includes(plateQuery)||searchText(record.contact?.name||'').includes(nameQuery)||record.visits.some(order=>searchText(order.customer||'').includes(nameQuery)||searchText(order.model||'').includes(nameQuery))||searchText(record.model||'').includes(nameQuery));
 const timestamp=value=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return 'não registrada';try{return unitTimestamp(value)||'não registrada'}catch{return 'não registrada'}};
 const localDay=value=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return '';try{return unitDay(value)||''}catch{return ''}};
 const image=record=>{const p=record.registered&&record.photo;if(!p||!['image/png','image/jpeg'].includes(p.mime)||typeof p.content!=='string'||p.content.length>350000||!/^[A-Za-z0-9+/=]+$/.test(p.content))return '<p>Foto cadastral: não registrada.</p>';return '<p>Foto cadastral do veículo (não comprova a condição na entrada):</p><img class="reg-photo" alt="Foto cadastral de '+esc(record.plate)+'" src="data:'+p.mime+';base64,'+esc(p.content)+'">';};
 slot.innerHTML=rows.map(record=>{
  const eligible=record.visits.filter(order=>{const day=localDay(order.created);return (!start&&!end)||Boolean(day&&(!start||day>=start)&&(!end||day<=end));}).sort((a,b)=>(Date.parse(b.created)||0)-(Date.parse(a.created)||0));
  const visitHtml=eligible.map(order=>{
   const photos=Array.isArray(order.photos)?order.photos.filter(photo=>photo&&!photo.demo_stock&&!photo.ocr_fixture&&(!photo.order_id||photo.order_id===order.id)):[];
   const entries=photos.filter(photo=>photo.kind==='entrada'),exits=photos.filter(photo=>photo.kind==='saida');
   const incidents=Array.isArray(order.incidents)?order.incidents:[];
   const dates=entries.map(photo=>timestamp(photo.captured_at||photo.received_at)).filter(value=>value!=='não registrada');
   return '<article class="visit-item"><strong>'+esc(order.id||'OS não identificada')+' · '+esc(timestamp(order.created))+'</strong><p>Cliente da visita: '+esc(order.customer||'Não informado')+'</p><p>'+esc(order.service_name||'Serviço não identificado')+' · '+(Number.isFinite(order.amount)?money(order.amount):'Valor não registrado')+' · '+esc(labels[order.status]||order.status||'Etapa não registrada')+'</p><p>Entrada: '+esc(timestamp(order.created))+' · Entrega: '+esc(timestamp(order.delivered_at))+'</p><p>Fotos de entrada da visita vinculadas à OS: '+entries.length+' · Fotos de saída: '+exits.length+(dates.length?' · Registro da foto: '+esc(dates.join(', ')):'')+'</p>'+(!entries.length?'<p>Nenhuma foto de entrada registrada para esta OS.</p>':'')+(incidents.length?'<p>Ocorrências: '+incidents.map(i=>esc(i.description||'Não descrita')+' · '+(i.resolved?'resolvida':'pendente')).join('; ')+'</p>':'')+(order.notes?'<p>Observações: '+esc(order.notes)+'</p>':'')+'<button type="button" data-detail="'+esc(order.id)+'">Ver ordem e fotos</button></article>';
  }).join('')||'<p>Nenhuma visita no período.</p>';
  const missing=record.visits.length-eligible.length;
  return '<article class="vehicle-history-access-card" data-history-plate="'+esc(record.plate)+'" data-history-contact="'+esc(record.contactId)+'"><h4>'+esc(record.plate)+' · '+esc(record.model||'Modelo não informado')+'</h4><p>Cliente vinculado: '+esc(record.contact?.name||'Não confirmado')+(record.contactId?' · ID '+esc(record.contactId):'')+'</p><p>'+esc(record.vehicleId?'ID do veículo: '+record.vehicleId+' · Unidade: '+record.unitId:'ID do veículo não registrado. Consulta limitada à placa e ao vínculo explícito do cliente na unidade; visitas sem vínculo permanecem separadas.')+'</p>'+image(record)+'<p>'+eligible.length+' de '+record.visits.length+' visita(s)'+(missing?' (outras fora do período ou sem data utilizável)':'')+'</p><div class="visit-timeline">'+visitHtml+'</div></article>';
 }).join('')||'<p>Nenhum veículo corresponde aos filtros.</p>';
}

function registration(force=false){
 hideTools();d('#content').hidden=false;
 if(!allowed()){d('#content').textContent='Cadastro indisponível nesta sessão.';return;}
 if(!force&&d('#vehicle-registration-form')&&(d('#vehicle-registration-form').dataset.saving==='true'||[...d('#vehicle-registration-form').elements].some(e=>e.tagName==='INPUT'&&e.value||e.name==='contact_id'&&e.value)))return;
 demoSync();
 const people=demoContacts.filter(c=>c.active===true);
 const html='<section id="registration-panel" class="report-panel"><h2>Cadastro de cliente e veículo</h2><p>Somente dados fictícios. Uma placa por cadastro, sem criar atendimento ou ordem de serviço. O CPF não será coletado neste ambiente público.</p><form id="vehicle-registration-form"><fieldset><legend>Dados do cliente</legend><label>Cliente existente (opcional)<select name="contact_id"><option value="">Novo cliente</option>'+people.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.id)+'</option>').join('')+'</select></label><div class="reg-fields"><label>Nome<input name="name" maxlength="100" required></label><label>Telefone (opcional)<input name="phone" maxlength="30" type="tel"></label></div></fieldset><fieldset><legend>Dados do veículo</legend><div class="reg-fields"><label>Placa<input name="plate" maxlength="8" required placeholder="ABC1D23"></label><label>Modelo<input name="model" maxlength="100" required></label><label>Cor<input name="color" maxlength="50"></label><label>Foto fictícia (opcional)<input type="file" name="photo" accept="image/png,image/jpeg"><small>JPEG ou PNG, até 256 KB.</small></label></div></fieldset><button type="submit" class="primary">Salvar cadastro</button><p role="status" class="reg-note" id="registration-status"></p></form><p class="reg-note">Selecione o cliente por seu identificador para incluir outro veículo. Consulte os veículos e visitas na Aba 3.</p></section>';
 d('#content').innerHTML=html;
 d('#content').insertAdjacentHTML('beforeend','<section id="vehicle-history-access" class="report-panel" aria-labelledby="vehicle-history-access-title"><h3 id="vehicle-history-access-title">Histórico de veículos</h3><p>Consulta somente leitura das visitas existentes, sem duplicar histórico de OS ou fila. Fotos de entrada permanecem vinculadas à OS; foto cadastral só aparece quando foi registrada como tal.</p><div class="reg-fields"><label>Placa ou cliente<input id="vehicle-history-search" type="search" placeholder="ABC1D23 ou nome"></label><label>De<input id="vehicle-history-start" type="date"></label><label>Até<input id="vehicle-history-end" type="date"></label></div><div id="vehicle-history-access-results"></div></section>');
 for(const id of ['vehicle-history-search','vehicle-history-start','vehicle-history-end'])d('#'+id)?.addEventListener('input',renderVehicleHistoryAccess);
 renderVehicleHistoryAccess();
 const f=d('#vehicle-registration-form');
 f.elements.contact_id.addEventListener('change',()=>{
  const c=people.find(x=>x.id===f.elements.contact_id.value);
  f.elements.name.value=c?.name||'';f.elements.phone.value=c?.phone||'';f.elements.name.readOnly=Boolean(c);f.elements.phone.readOnly=Boolean(c);
 });
 f.addEventListener('submit',async e=>{
  e.preventDefault();const status=d('#registration-status'),epoch=sessionEpoch,nav=navigationRequest;
  const current=()=>allowed()&&sessionEpoch===epoch&&navigationRequest===nav&&view==='customers'&&f.isConnected;
  if(!current()||f.dataset.saving==='true')return;
  f.dataset.saving='true';const selected=people.find(x=>x.id===f.elements.contact_id.value);
  const payload={id:requestKey(),contact_id:selected?.id||'',expected_revision:selected?.revision,name:f.elements.name.value,phone:f.elements.phone.value,plate:f.elements.plate.value,model:f.elements.model.value,color:f.elements.color.value};
  const unlock=lockControls(f);
  try{payload.photo=await packPhoto(f.elements.photo.files[0]);if(!current())return;const result=await api('/api/vehicle-registration',payload,{isCurrent:current});await loadContacts({isCurrent:current});if(!current())return;registration(true);d('#registration-status').textContent='Cadastro salvo: '+result.plate+' · ID '+result.contact_id+'. Nenhuma OS foi criada.';}catch(err){if(current())status.textContent=err.message;}finally{unlock();delete f.dataset.saving;}
 });
}
let receiveQuery='';
function receiveRows(){
 const result=new Map();
 for(const c of demoContacts)for(const v of vehicles(c))result.set(v.plate,{...v,contact:c,visits:[]});
 for(const o of demoOrders){
  if(!o.plate)continue;
  if(!result.has(o.plate))result.set(o.plate,{plate:o.plate,model:o.model||'',color:'',contact:null,visits:[]});
  result.get(o.plate).visits.push(o);
 }
 for(const r of result.values()){
  r.visits.sort((a,b)=>String(b.created).localeCompare(String(a.created)));
  if(!r.contact&&r.visits.length){
   const ids=new Set(r.visits.map(o=>o.contact_id||''));
   if(ids.size===1&&!ids.has('')){
    const matches=demoContacts.filter(c=>c.id===[...ids][0]&&typeof c.active==='boolean');
    if(matches.length===1)r.contact=matches[0];else r.unconfirmed=true;
   }else if(ids.size>1)r.unconfirmed=true;
  }
 }
 return [...result.values()].sort((a,b)=>a.plate.localeCompare(b.plate));
}
function capacity(){return {busy:demoOrders.filter(o=>o.status!=='entregue'&&o.bay).length,max:demoConfig.bay_count,waiting:demoOrders.filter(o=>o.status==='aguardando').length};}
function renderReceiveList(){
 const slot=d('#receive-list');if(!slot||!allowed())return;
 const q=searchText(receiveQuery),rows=receiveRows().filter(r=>!q||searchText([r.plate,r.model,r.color,r.contact?.name,...r.visits.map(o=>o.customer)].join(' ')).includes(q));
 const full=capacity().waiting>=2;
 slot.innerHTML='<p role="status">'+rows.length+' veículo(s)</p><div class="receiving-cards">'+(rows.map(r=>{
  const active=r.visits.find(o=>o.status!=='entregue'),photo=r.photo&&['image/png','image/jpeg'].includes(r.photo.mime)&&/^[A-Za-z0-9+/=]+$/.test(r.photo.content)?'<img class="reg-photo" alt="Foto fictícia cadastrada" src="data:'+r.photo.mime+';base64,'+esc(r.photo.content)+'">':'';
  return '<article><h3>'+esc(r.plate)+' · '+esc(r.model||'Modelo não informado')+'</h3>'+photo+'<p>'+esc(r.color||'')+'</p><p><strong>Cliente cadastrado:</strong> '+esc(r.contact?.name||(r.unconfirmed?'Vínculo histórico não confirmado; selecione o cliente na entrada':'Sem cadastro vinculado; confira dados da visita'))+'</p><p>'+r.visits.length+' atendimento(s)</p><details><summary>Histórico de visitas</summary>'+(r.visits.map(o=>'<p>'+esc(o.customer||'Cliente não informado')+' · '+esc(o.service_name||serviceName(o))+' · '+money(o.amount)+' · '+esc(labels[o.status]||o.status)+' <button type="button" data-detail="'+esc(o.id)+'">Ver OS</button></p>').join('')||'<p>Nenhum atendimento ainda.</p>')+'</details>'+(active?'<button type="button" data-detail="'+esc(active.id)+'">Já recebido · Abrir OS</button>':r.contact?.active===false?'<p>Cliente arquivado. Consulte cadastro antes de receber.</p>':'<button type="button" class="primary" data-registered-receive="'+esc(r.plate)+'" '+(full?'disabled':'')+'>Receber veículo</button>')+'</article>';
 }).join('')||'<p>Nenhum veículo encontrado.</p>')+'</div>';
 const contactList=demoContacts.filter(c=>!q||searchText(c.name+' '+(c.phone||'')+' '+c.id).includes(q)||rows.some(r=>r.contact?.id===c.id));
 slot.insertAdjacentHTML('beforeend','<h3>Todos os clientes cadastrados</h3><p>Contatos sem veículo também aparecem aqui. Consulte, edite ou confira o histórico da ficha oficial.</p><div class="receiving-cards">'+(contactList.map(c=>'<article><h3>'+esc(c.name)+'</h3><p>'+esc(c.id)+' · '+(c.active?'Ativo':'Arquivado')+'</p><p>'+receiveRows().filter(r=>r.contact?.id===c.id).length+' veículo(s) vinculado(s)</p><button type="button" data-receive-contact="'+esc(c.id)+'">Consultar ficha do cliente</button></article>').join('')||'<p>Nenhum cliente encontrado.</p>')+'</div>');
}
function receive(){
 hideTools();d('#content').hidden=false;
 if(!allowed()){d('#content').textContent='Recebimento indisponível nesta sessão.';return;}
 demoSync();const cap=capacity();
 d('#content').innerHTML='<section class="report-panel"><h2>Clientes, veículos e histórico</h2><div class="receiving-capacity"><div>Boxes ocupados<strong>'+cap.busy+' / '+cap.max+'</strong></div><div>Fila de espera<strong>'+cap.waiting+' / 2</strong></div></div>'+(cap.waiting>=2?'<p role="status">Fila cheia. Libere uma vaga antes de receber outro veículo.</p>':'')+'<label>Pesquisar por placa, modelo ou cliente<input id="registered-receive-search" type="search" value="'+esc(receiveQuery)+'"></label><button type="button" data-registered-receive="" '+(cap.waiting>=2?'disabled':'')+'>Receber novo veículo</button><div id="receive-list"></div></section>';
 d('#registered-receive-search').addEventListener('input',e=>{receiveQuery=e.target.value;renderReceiveList();});renderReceiveList();
}
let osMode='register';window.CarWashOpenOrderHistory=()=>{if(view==='history'&&allowed()){osMode='history';render();}};
function osToolbar(){
 const header='<div class="os-flow-tabs" aria-label="Ordens de serviço"><button type="button" data-os-flow-tab="register" '+(osMode==='register'?'class="selected" aria-pressed="true"':'aria-pressed="false"')+'>Cadastrar ordem de serviço</button><button type="button" data-os-flow-tab="history" '+(osMode==='history'?'class="selected" aria-pressed="true"':'aria-pressed="false"')+'>Consultar histórico</button></div>';
 if(osMode==='history'){d('#content').insertAdjacentHTML('afterbegin',header);return;}
 hideTools();d('#content').hidden=false;
 d('#content').innerHTML=header+'<section class="report-panel"><p>A ordem de serviço já é gerada ao receber o veículo na Aba 3. Complete a ficha oficial abaixo sem criar duplicatas.</p><div class="receiving-cards">'+(orders.filter(o=>o.status!=='entregue').map(o=>'<article><h3>'+esc(o.plate)+'</h3><p>'+esc(o.customer||'Cliente não informado')+' · '+esc(o.model||'')+'</p><p>'+esc(o.service_name||serviceName(o))+' · '+money(o.amount)+' · '+esc(labels[o.status]||o.status)+'</p><button type="button" data-detail="'+esc(o.id)+'">Abrir OS oficial</button></article>').join('')||'<p>Nenhuma ordem aberta.</p>')+'</div></section>';
}
const baseRender=render;
render=function(){
 if(view==='receive'){globalThis.CarWashDashboardTabs?.syncView('receive',document);receive();return;}
 if(view==='customers'){globalThis.CarWashDashboardTabs?.syncView('customers',document);registration();return;}
 const result=baseRender();
 if(view==='history'&&allowed())osToolbar();
 if(d('#receive'))d('#receive').hidden=true;
 // Native desktop/mobile history and other routes remain functional.
 return result;
};
const baseNavigate=navigateTo;
navigateTo=async function(destination,options){
 const prev=view;const result=await baseNavigate(destination,options);
 if(result&&destination==='receive'){
  d('#mobile-more')?.classList.add('selected');
  d('#mobile-more')?.setAttribute('aria-current','page');
 }
 if(result&&destination!=='receive'&&prev==='receive')receiveQuery='';
 return result;
};
const baseOpen=openCheckin;
openCheckin=async function(plate,appointment,options={}){
 if(!allowed())return null;
 demoSync();
 if(capacity().waiting>=2){toast('A fila de espera está cheia. Promova um veículo antes de receber outro.');return null;}
 const result=await baseOpen(plate,appointment,options);
 return result;
};
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||b.disabled||!allowed())return;
 if(b.dataset.osFlowTab&&view==='history'){osMode=b.dataset.osFlowTab;render();}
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
if(['customers','history','receive'].includes(view))render();else if(d('#receive'))d('#receive').hidden=true;
})();
