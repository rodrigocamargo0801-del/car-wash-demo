/* Pátio DEMO: apresentação compacta; usa exclusivamente a fonte e as ações existentes. */
(()=>{
'use strict';
const doc=document, get=id=>doc.getElementById(id), make=(tag,classes,text)=>{const node=doc.createElement(tag);if(classes)node.className=classes;if(text!=null)node.textContent=text;return node};
const states=['aguardando','lavagem','acabamento','qualidade','pronto'];
const stateLabel={aguardando:'Aguardando',lavagem:'Em lavagem',acabamento:'Acabamento',qualidade:'Qualidade',pronto:'Pronto'};
const menuLabels={operation:'Operação',release:'Retirada',consult:'Consultas'};
let tab='operation',lastView='',queued=false,filterPositions=null;
const ready=()=>typeof view!=='undefined'&&view==='operation'&&typeof sessionAuthenticated!=='undefined'&&sessionAuthenticated===true&&typeof persistentAgendaMode!=='undefined'&&!persistentAgendaMode&&typeof unitClock!=='undefined'&&!!unitClock&&typeof orders!=='undefined'&&Array.isArray(orders)&&!get('login')?.open;
const text=v=>typeof v==='string'&&v.trim()?v.trim():'Não informado';
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
function button(label,attrs={},klass=''){
 const el=make('button',klass,label);el.type='button';for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);return el;
}
function restoreFilters(){
 const wrapper=get('patio-v2-filters');if(!wrapper||!filterPositions)return;
 for(const [node,mark] of filterPositions){if(mark.isConnected){mark.before(node);mark.remove();}}
 wrapper.remove();filterPositions=null;
}
function compactFilters(){
 let wrapper=get('patio-v2-filters');
 if(!wrapper){
   const toolbar=doc.querySelector('#app-main .toolbar'),filters=get('operation-filters');
   if(!toolbar||!filters)return;
   wrapper=make('details','patio-v2-filters');wrapper.id='patio-v2-filters';
   const summary=make('summary','','Filtros e busca');wrapper.append(summary);
   const content=make('div','patio-v2-filter-grid');wrapper.append(content);
   filterPositions=[toolbar,filters].map(node=>{const mark=doc.createComment('patio-v2-filter-position');node.before(mark);return [node,mark]});
   get('patio-v2-top').after(wrapper);content.append(toolbar,filters);
 }
 const active=[get('stage')?.value!=='all',!!get('search')?.value.trim(),get('operation-responsible')?.value!=='all'].filter(Boolean).length;
 wrapper.querySelector('summary').textContent='Filtros e busca'+(active?' · '+active+' ativo(s)':'');
}
function clear(){
 restoreFilters();
 doc.body.removeAttribute('data-patio-v2');doc.body.removeAttribute('data-patio-tab');
 get('patio-v2-top')?.remove();get('patio-v2-unreceived')?.remove();get('patio-v2-register')?.remove();
}
function sourceOrder(id){const matching=orders.filter(o=>o&&o.id===id);return matching.length===1&&validId(id)?matching[0]:null;}
function boxBar(){
 const bar=make('div','patio-v2-boxbar');bar.setAttribute('aria-label','Situação dos boxes');
 bar.append(make('span','patio-v2-boxbar-title','BOXES'));
 const p=typeof operationBoxesProjection==='function'?operationBoxesProjection(unitConfig,orders):null;
 if(!p||!Array.isArray(p.boxes)||p.available===null){bar.append(make('span','patio-v2-empty','Disponibilidade não determinada. Confira em Consultas.'));return bar;}
 for(const box of p.boxes){
  const chip=make('div','patio-v2-box'),rows=Array.isArray(box.rows)?box.rows:[],label=make('b','', 'Box '+box.bay);chip.append(label);
  if(!rows.length)chip.append(make('span','patio-v2-tag patio-v2-free','Livre'));
  else if(rows.length===1){
   const row=rows[0];chip.append(make('span','patio-v2-box-plate',text(row.plate)),make('span','patio-v2-tag patio-v2-'+(states.includes(row.status)?row.status:'unknown'),(row.status==='aguardando'?'Aguardando início':stateLabel[row.status])||'A conferir'));
   if(row.link&&sourceOrder(row.id))chip.append(button('Ver OS',{'data-detail':row.id,'aria-label':'Ver OS do Box '+box.bay},'patio-v2-box-link'));
  }else{chip.append(make('span','patio-v2-tag patio-v2-unknown','Conflito · '+rows.length+' OS'));}
  bar.append(chip);
 }
 return bar;
}
function setTab(next,{focus=false}={}){
 if(!Object.hasOwn(menuLabels,next))return;tab=next;doc.body.dataset.patioTab=next;
 const tabs=get('patio-v2-tabs');tabs?.querySelectorAll('button[data-patio-v2-tab]').forEach(b=>{const selected=b.dataset.patioV2Tab===next;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));if(focus&&selected)b.focus({preventScroll:true})});
 if(next==='consult'){const panel=get('dashboard-patio-consultations');if(panel)panel.open=true;}
}
function buildTop(){
 let top=get('patio-v2-top');
 if(!top){top=make('section','patio-v2-top');top.id='patio-v2-top';top.setAttribute('aria-label','Painel compacto do pátio');get('app-main').querySelector(':scope > header').after(top);}
 let bar=top.querySelector('.patio-v2-boxbar'),newBar=boxBar();
 if(!bar)top.append(newBar);else if(!bar.isEqualNode(newBar))bar.replaceWith(newBar);
 let summary=top.querySelector('.patio-v2-summary');const counts=globalThis.CarWashDashboardTabs?.operationCounts(orders);
 if(!summary){summary=make('div','patio-v2-summary');top.append(summary)}
 if(counts)summary.replaceChildren(make('strong','',counts.active+' em operação'),make('span','',counts.waiting+' aguardando'),make('span','',counts.ready+' para retirada'));else summary.replaceChildren(make('strong','','Contagens não determinadas. Confira as OS.'));
 let nav=get('patio-v2-tabs');if(!nav){nav=make('div','patio-v2-tabs');nav.id='patio-v2-tabs';nav.setAttribute('role','group');nav.setAttribute('aria-label','Áreas do pátio');for(const [key,label] of Object.entries(menuLabels))nav.append(button(label,{'data-patio-v2-tab':key,'aria-pressed':'false'}));top.append(nav);}
 nav.querySelector('[data-patio-v2-tab="release"]').textContent=counts?'Retirada ('+counts.ready+')':'Retirada';
 setTab(tab);
}
function compactArrival(cell,row){
 let value;
 try{const actual=fixedOffsetDate(row.created,unitClock.offset);if(!Number.isFinite(actual.getTime()))return;value=actual.toISOString();}catch{return;}
 const time=make('time','patio-v2-arrival',value.slice(11,16));time.dateTime=new Date(row.created).toISOString();const day=value.slice(0,10);const note=make('small','',day===unitToday()?'Entrada registrada':day.slice(8,10)+'/'+day.slice(5,7)+'/'+day.slice(0,4));cell.replaceChildren(time,note);cell.dataset.label='Chegada';time.title=unitTimestamp(row.created);
}
function compactRows(){
 const list=get('patio-operation-list');if(!list||list.dataset.patioV2List==='yes')return;
 list.dataset.patioV2List='yes';
 const header=list.querySelector('.patio-list-head');if(header&&header.children.length===8){header.children[0].textContent='Chegada';header.children[2].textContent='Cliente / veículo';header.children[3].remove();}
 const rows=[...list.querySelectorAll(':scope>.patio-row')],sorted=[];
 for(const el of rows){
  const cells=[...el.children],id=el.querySelector('[data-detail]')?.dataset.detail,order=sourceOrder(id);
  if(cells.length!==8){sorted.push({el,date:Infinity,id:id||''});continue}
  if(order)compactArrival(cells[0],order);
  const client=make('b','patio-v2-client',cells[2].textContent.trim()),vehicle=make('span','patio-v2-vehicle',cells[3].textContent.trim());
  cells[2].replaceChildren(client,vehicle);cells[2].dataset.label='Cliente / veículo';cells[3].remove();
  // Original safe action and the exact same data-detail/data-advance attributes remain.
  const next=el.querySelector('[data-advance]'),detail=el.querySelector('[data-detail]');
  if(next&&detail){detail.before(next);detail.textContent='Ver OS';detail.setAttribute('aria-label','Ver OS e fotos de '+cells[1].textContent.trim());}
  const dt=order?Date.parse(order.created):Infinity;sorted.push({el,date:Number.isFinite(dt)?dt:Infinity,id:id||''});
 }
 sorted.sort((a,b)=>a.date-b.date||a.id.localeCompare(b.id,'pt-BR')).forEach(row=>list.append(row.el));
 let heading=make('div','patio-v2-table-heading');heading.id='patio-v2-table-heading';heading.append(make('h2','','Lista de serviços · chegadas registradas'),make('small','','Ordem de entrada. Prioridades em Consultas ou na OS.'));
 list.before(heading);
}
function bookingTime(row){
 if(typeof row.local_time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.local_time))return row.local_time;
 return 'A conferir';
}
function unreceived(){
 let panel=get('patio-v2-unreceived');if(!panel){panel=make('section','patio-v2-unreceived');panel.id='patio-v2-unreceived';panel.setAttribute('aria-labelledby','patio-v2-unreceived-title');get('content').after(panel);}
 const title=make('div','patio-v2-table-heading'),h=make('h2','','Agendamentos ainda não recebidos');h.id='patio-v2-unreceived-title';title.append(h,make('small','','Reserva não significa chegada nem ocupação do box.'));
 const source=typeof demoSchedule!=='undefined'&&Array.isArray(demoSchedule?.appointments)?demoSchedule.appointments:null;
 if(!source){panel.replaceChildren(title,make('p','patio-v2-empty','Agenda DEMO indisponível.'));return;}
 const rows=source.filter(r=>r&&r.local_day===unitToday()&&['scheduled','confirmed'].includes(r.status)&&!r.order_id&&validId(r.id)&&source.filter(x=>x&&x.id===r.id).length===1).sort((a,b)=>(a.starts_at??0)-(b.starts_at??0)||a.id.localeCompare(b.id));
 const body=make('div','patio-v2-booking-table');body.setAttribute('role','table');body.setAttribute('aria-label','Reservas de hoje sem chegada');
 const headings=make('div','patio-v2-booking-head');headings.setAttribute('role','row');for(const label of ['Previsão','Cliente / veículo','Serviço','Situação','Ação']){const cell=make('span','',label);cell.setAttribute('role','columnheader');headings.append(cell);}body.append(headings);
 for(const row of rows){
  const line=make('div','patio-v2-booking-row');line.setAttribute('role','row');
  const parts=[['Previsão',bookingTime(row)],['Cliente / veículo',text(row.customer)+' · '+text(row.model||row.plate)],['Serviço',text(row.service_name)],['Situação',row.status==='confirmed'?'Confirmado':'Agendado']];
  for(const [label,display] of parts){const cell=make('div','patio-v2-booking-cell');cell.dataset.label=label;cell.setAttribute('role','cell');cell.append(label==='Situação'?make('span','patio-v2-tag patio-v2-lavagem',display):make('span','',display));line.append(cell);}
  const action=make('div','patio-v2-booking-cell');action.dataset.label='Ação';action.setAttribute('role','cell');action.append(button('Conferir chegada',{'data-patio-v2-booking':row.id,'aria-label':'Conferir chegada de '+text(row.customer)},'patio-v2-booking-link'));line.append(action);body.append(line);
 }
 panel.replaceChildren(title,rows.length?body:make('p','patio-v2-empty','Nenhum agendamento de hoje aguarda recebimento.'));
}
function enhance(){
 queued=false;if(!ready()){clear();lastView='';tab='operation';return;}
 if(lastView!=='operation'){tab='operation';lastView='operation';}
 doc.body.dataset.patioV2='on';
 const header=get('app-main').querySelector(':scope > header');if(!get('patio-v2-register')){const entry=button('Registrar entrada',{'id':'patio-v2-register','data-view':'receive'},'patio-v2-entry');header.append(entry)}
 buildTop();compactFilters();compactRows();unreceived();
}
function schedule(){if(queued)return;queued=true;queueMicrotask(enhance);}
doc.addEventListener('click',async event=>{
 const target=event.target.closest('button');if(!target||!ready())return;
 if(target.dataset.patioV2Tab)setTab(target.dataset.patioV2Tab,{focus:true});
 const id=target.dataset.patioV2Booking;if(!id)return;
 const epoch=sessionEpoch,day=unitToday(),matches=demoSchedule.appointments.filter(row=>row&&row.id===id&&row.local_day===day&&['scheduled','confirmed'].includes(row.status)&&!row.order_id);
 if(matches.length!==1)return;
 // Receipt is intentionally not created here. Transition into official Agenda and open its existing reservation detail.
 if(!await navigateTo('agenda')||!sessionAuthenticated||persistentAgendaMode||sessionEpoch!==epoch||view!=='agenda'||get('login')?.open)return;
 if(typeof agendaSubview!=='undefined')agendaSubview='reservations';if(typeof resetAgendaBoxFilter==='function')resetAgendaBoxFilter();
 get('agenda-day').value=day;get('agenda-status').value='all';render();
 const current=appointments.filter(row=>row&&row.id===id&&row.local_day===day&&['scheduled','confirmed'].includes(row.status)&&!row.order_id);
 if(current.length===1)showBooking(id);
});
const style=make('style');style.id='patio-airport-r1-style';style.textContent=`
body[data-patio-v2="on"] #app-main{min-width:0}
body[data-patio-v2="on"] main>header{order:1;min-height:0!important;padding:8px 0!important;margin:0 0 10px!important;gap:8px!important;display:flex!important;flex-wrap:wrap;align-items:center;background:transparent!important;border:0!important;box-shadow:none!important}
body[data-patio-v2="on"] main>header::before,body[data-patio-v2="on"] main>header::after{display:none!important}
body[data-patio-v2="on"] main>header>div{flex:1 1 170px!important;min-width:0;max-width:100%;padding:0!important}
body[data-patio-v2="on"] main>header .eyebrow{display:none}
body[data-patio-v2="on"] main>header h1{margin:0 0 3px!important;font-size:25px!important;line-height:1.15;scroll-margin-top:90px}
body[data-patio-v2="on"] main>header p{margin:0!important;font-size:13px!important}
body[data-patio-v2="on"] main>header #open-dashboard-assistant{padding:7px 10px!important;min-height:36px!important;max-width:100%;width:auto!important;flex:0 1 auto!important}
body[data-patio-v2="on"] main>header #open-dashboard-assistant strong{font-size:12px!important}
body[data-patio-v2="on"] main>header #open-dashboard-assistant .owner-priority-caption{display:none!important}
body[data-patio-v2="on"] main>header #receive{display:none!important}
body[data-patio-v2="on"] #patio-v2-register{background:#0755b5;color:#fff;border:1px solid #0755b5;padding:8px 12px;min-height:38px;font-weight:750;white-space:normal}
body[data-patio-v2="on"] #public-role-choice,body[data-patio-v2="on"] #lot1-demo-details{order:82}
body[data-patio-v2="on"] #calendar-notice{order:81}
body[data-patio-v2="on"] #metrics,body[data-patio-v2="on"] #overview-dashboard{display:none!important}
body[data-patio-v2="on"] #patio-v2-top{order:2;margin:0 0 10px;min-width:0}
body[data-patio-v2="on"] .toolbar{margin:0!important;gap:8px!important;padding:0!important}
body[data-patio-v2="on"] .toolbar h2{font-size:16px;margin:0;display:none}
body[data-patio-v2="on"] #operation-filters{gap:8px!important;margin:0!important;padding:0!important}
body[data-patio-v2="on"] #patio-v2-filters{order:3;min-width:0;margin:0 0 8px;background:#fff;border:1px solid #cdddeb;border-radius:8px;padding:0 10px}
body[data-patio-v2="on"] #patio-v2-filters>summary{cursor:pointer;padding:8px 0;font-size:12px;font-weight:750;color:#275a90;min-height:35px;box-sizing:border-box}
body[data-patio-v2="on"] #patio-v2-filters[open]{padding-bottom:8px}
body[data-patio-v2="on"] .patio-v2-filter-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:end;gap:8px}
body[data-patio-v2="on"] .patio-v2-filter-grid .toolbar,body[data-patio-v2="on"] .patio-v2-filter-grid #operation-filters{display:flex;flex-wrap:wrap;align-items:end;min-width:0}
body[data-patio-v2="on"] .patio-v2-filter-grid input,body[data-patio-v2="on"] .patio-v2-filter-grid select{min-width:0;max-width:100%;font-size:12px;min-height:36px}
body[data-patio-v2="on"] .patio-v2-filter-grid label,body[data-patio-v2="on"] .patio-v2-filter-grid #search{flex:1 1 140px;min-width:0;font-size:11px}
body[data-patio-v2="on"] .patio-v2-filter-grid #clear-operation-filters{font-size:12px;min-height:36px;white-space:normal}
body[data-patio-v2="on"] .patio-v2-filter-grid #operation-filters>.directory-note{grid-column:1/-1;padding:5px 8px;margin:0;line-height:1.3;font-size:11px;flex-basis:100%}
body[data-patio-v2="on"] #content>p.result-count{font-size:12px;margin:0 0 6px!important}
@media(max-width:850px){body[data-patio-v2="on"] .patio-v2-filter-grid{grid-template-columns:minmax(0,1fr)}}
body[data-patio-v2="on"] #content{order:5;min-width:0}
body[data-patio-v2="on"] #patio-v2-unreceived{order:6;min-width:0;margin-top:14px}
body[data-patio-v2="on"] #operation-summary{order:7;min-width:0}
body[data-patio-v2="on"] #operation-summary>.patio-tabs,body[data-patio-v2="on"] #operation-summary>.patio-unreceived,body[data-patio-v2="on"] #operation-summary>.operation-actions{display:none!important}
body[data-patio-v2="on"][data-patio-tab="operation"] #operation-summary{display:none!important}
body[data-patio-v2="on"]:not([data-patio-tab="operation"]) #content,body[data-patio-v2="on"]:not([data-patio-tab="operation"]) #patio-v2-filters,body[data-patio-v2="on"]:not([data-patio-tab="operation"]) .toolbar,body[data-patio-v2="on"]:not([data-patio-tab="operation"]) #operation-filters,body[data-patio-v2="on"]:not([data-patio-tab="operation"]) #patio-v2-unreceived{display:none!important}
body[data-patio-v2="on"][data-patio-tab="release"] #operation-summary>:not(.release-desk){display:none!important}
body[data-patio-v2="on"][data-patio-tab="consult"] #operation-summary>.release-desk{display:none!important}
body[data-patio-v2="on"] #operation-summary>.unit-setup-entry{margin:7px 0;padding:10px}
.patio-v2-boxbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#fff;border:1px solid #cdddeb;border-radius:10px;padding:9px 13px;min-width:0}
.patio-v2-boxbar-title{font-size:10px;letter-spacing:1px;color:#536e87;font-weight:800}
.patio-v2-box{display:flex;flex:1 1 150px;min-width:0;flex-wrap:wrap;align-items:center;gap:6px;border-left:1px solid #dce7f1;padding-left:10px;font-size:12px}
.patio-v2-box b{color:#173d68;white-space:nowrap}
.patio-v2-box-plate{font-weight:700;letter-spacing:.3px;color:#405f7d;overflow-wrap:anywhere}
.patio-v2-tag{display:inline-flex;align-items:center;max-width:100%;font-size:10px;border-radius:999px;padding:4px 8px;line-height:1.25;font-weight:750;white-space:normal;overflow-wrap:anywhere}
.patio-v2-free{color:#176440;background:#e3f5e9}.patio-v2-aguardando{color:#8a4c00;background:#fff2d2}.patio-v2-lavagem{color:#164b92;background:#dceaff}.patio-v2-acabamento{color:#624297;background:#eee4fe}.patio-v2-qualidade{color:#245d95;background:#e2edf9}.patio-v2-pronto{color:#19603c;background:#def4e6}.patio-v2-unknown{color:#862629;background:#fce7e6}
.patio-v2-box-link{font-size:11px;min-height:32px;padding:4px 6px;color:#0755b5}
.patio-v2-summary{display:flex;align-items:center;gap:10px 18px;flex-wrap:wrap;padding:8px 0;color:#526c86;font-size:12px}.patio-v2-summary strong{color:#143c66}
.patio-v2-tabs{display:flex;gap:4px;border-bottom:1px solid #cdddeb;flex-wrap:wrap}
.patio-v2-tabs button{border:none;border-bottom:3px solid transparent;border-radius:0;background:transparent;color:#4d6984;padding:8px 14px;min-height:39px;font-weight:700;font-size:13px}
.patio-v2-tabs button.selected{color:#0755b5;border-bottom-color:#0755b5;background:#f4f9ff}
.patio-v2-tabs button:focus-visible,.patio-v2-box-link:focus-visible{outline:2px solid #0755b5;outline-offset:2px}
.patio-v2-table-heading{display:flex;align-items:center;justify-content:space-between;gap:6px 14px;flex-wrap:wrap;border:1px solid #cfe0ef;border-radius:9px 9px 0 0;background:#fff;padding:10px 12px;min-width:0}
.patio-v2-table-heading h2{font-size:15px;text-transform:uppercase;letter-spacing:.3px;margin:0;color:#143c66}
.patio-v2-table-heading small{font-size:11px;color:#536e87;overflow-wrap:anywhere}
body[data-patio-v2="on"] #patio-operation-list[data-patio-v2-list="yes"]{border-radius:0 0 9px 9px;border-top:0;overflow:hidden;min-width:0}
body[data-patio-v2="on"] #patio-operation-list .patio-list-head,body[data-patio-v2="on"] #patio-operation-list .patio-row{grid-template-columns:minmax(65px,.65fr) minmax(74px,.7fr) minmax(120px,1.6fr) minmax(100px,1.1fr) minmax(52px,.5fr) minmax(100px,1fr) minmax(150px,1.45fr);gap:9px;align-items:center;padding:10px 11px}
body[data-patio-v2="on"] #patio-operation-list .patio-list-head{background:#dceafa;font-size:10px;text-transform:uppercase;letter-spacing:.35px;color:#184b82}
body[data-patio-v2="on"] #patio-operation-list .patio-row{font-size:12px;border-top:1px solid #e0eaf3;line-height:1.35;background:#fff}
body[data-patio-v2="on"] #patio-operation-list .patio-row:nth-of-type(even){background:#f6faff}
body[data-patio-v2="on"] .patio-v2-arrival{font-size:16px;letter-spacing:.35px;font-weight:800;color:#143d6a;font-variant-numeric:tabular-nums}
body[data-patio-v2="on"] .patio-v2-client{display:block;color:#193e64}
body[data-patio-v2="on"] .patio-v2-vehicle{display:block;color:#536e87}
body[data-patio-v2="on"] .patio-cell small{line-height:1.25}
body[data-patio-v2="on"] .patio-next button{font-size:11px;min-height:34px;padding:6px 8px;white-space:normal;line-height:1.2}
body[data-patio-v2="on"] .patio-next button[data-detail]{background:transparent;border:0;color:#0755b5;text-decoration:underline}
body[data-patio-v2="on"] .patio-cell .status-tag{white-space:normal;display:inline-block;max-width:100%;font-size:10px;padding:4px 8px;font-weight:750;border-radius:999px}
body[data-patio-v2="on"] .patio-cell .status-aguardando{background:#fff2d2;color:#8a4c00}
body[data-patio-v2="on"] .patio-cell .status-lavagem{background:#dceaff;color:#164b92}
body[data-patio-v2="on"] .patio-cell .status-acabamento{background:#eee4fe;color:#624297}
body[data-patio-v2="on"] .patio-cell .status-qualidade{background:#e2edf9;color:#245d95}
body[data-patio-v2="on"] .patio-cell .status-pronto{background:#def4e6;color:#19603c}
.patio-v2-booking-table{border:1px solid #cfe0ef;border-top:0;background:#fff;border-radius:0 0 9px 9px;overflow:hidden}
.patio-v2-booking-head,.patio-v2-booking-row{display:grid;grid-template-columns:minmax(65px,.65fr) minmax(125px,1.7fr) minmax(100px,1.2fr) minmax(100px,.8fr) minmax(120px,1fr);gap:10px;align-items:center;padding:10px 12px}
.patio-v2-booking-head{background:#dceafa;font-size:10px;text-transform:uppercase;letter-spacing:.35px;font-weight:750;color:#184b82}
.patio-v2-booking-row{border-top:1px solid #dbe6ef;font-size:12px;line-height:1.35}.patio-v2-booking-row:nth-child(odd){background:#f6faff}.patio-v2-booking-cell{min-width:0;overflow-wrap:anywhere}
.patio-v2-booking-link{font-size:11px;white-space:normal;padding:6px 8px;min-height:34px;color:#0755b5}
.patio-v2-empty{font-size:12px;color:#536e87;padding:10px 12px;margin:0}
body[data-patio-v2="on"] .operation-filter-notice{padding:8px;font-size:12px}
@media(max-width:1050px){body[data-patio-v2="on"] #patio-operation-list .patio-list-head,body[data-patio-v2="on"] .patio-v2-booking-head{display:none}body[data-patio-v2="on"] #patio-operation-list .patio-row,.patio-v2-booking-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:10px 11px}body[data-patio-v2="on"] #patio-operation-list .patio-cell::before,.patio-v2-booking-cell::before{content:attr(data-label);display:block;font-size:10px;font-weight:750;color:#536e87;margin-bottom:3px;text-transform:uppercase}body[data-patio-v2="on"] #patio-operation-list .patio-next{grid-column:1/-1}.patio-v2-booking-cell:last-child{grid-column:1/-1}}
@media(max-width:600px){body[data-patio-v2="on"] main>header h1{font-size:21px!important}body[data-patio-v2="on"] main>header>div{flex-basis:100%!important}.patio-v2-tabs button{flex:1 1 auto;padding:8px 6px;min-height:44px;font-size:12px}.patio-v2-boxbar{display:grid;grid-template-columns:1fr;gap:6px;padding:8px}.patio-v2-box{padding-left:0;border-left:0;border-bottom:1px solid #edf3f8;padding-bottom:4px}.patio-v2-box-link,.patio-v2-booking-link,body[data-patio-v2="on"] .patio-next button{min-height:40px}.patio-v2-table-heading h2{font-size:13px}.patio-v2-summary{font-size:11px;gap:6px 12px}.patio-v2-table-heading small{font-size:10px}body[data-patio-v2="on"] #patio-operation-list .patio-row .patio-cell:first-child{grid-column:auto}}
`;
doc.head.append(style);
const observer=new MutationObserver(schedule);for(const id of ['content','operation-summary']){const node=get(id);if(node)observer.observe(node,{childList:true});}
observer.observe(doc.body,{attributes:true,attributeFilter:['data-dashboard-view']});if(get('login'))observer.observe(get('login'),{attributes:true,attributeFilter:['open']});
schedule();
})();
