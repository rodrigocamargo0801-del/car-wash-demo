/* DEMO dashboard links and upcoming appointments. Read-only official state. */
(function(root){
'use strict';
const doc=document;
const allowed=new Set(['scheduled','confirmed']);
const clean=v=>typeof v==='string'&&v.trim()?v.trim():'Não informado';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ready=()=>typeof sessionAuthenticated!=='undefined'&&sessionAuthenticated===true&&typeof persistentAgendaMode!=='undefined'&&!persistentAgendaMode&&!doc.querySelector('#login')?.open;
const now=()=>typeof unitNowMs==='function'?unitNowMs():Date.now();
const timeFmt={format(value){try{const ms=new Date(value).getTime();return Number.isFinite(ms)&&typeof unitClock!=='undefined'&&unitClock&&validUtcOffset(unitClock.offset)?bookingClock(ms/1000,unitClock.offset):'—'}catch{return '—'}}};
const dayOf=value=>{try{return typeof unitDay==='function'?unitDay(value):''}catch{return ''}};
const dayStep=(day,count)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+count);return d.toISOString().slice(0,10)};
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&dayStep(d,0)===d;
const labels={today:'Hoje',week:'Semana',month:'Mês'};
function bounds(period,today,future=false){
 if(!validDay(today))return null;
 if(period==='week'){const dow=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7,start=dayStep(today,-dow);return {start,end:future?dayStep(start,6):today}}
 if(period==='month'){const start=today.slice(0,7)+'-01',d=new Date(today+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);return {start,end:future?d.toISOString().slice(0,10):today}}
 return {start:today,end:today};
}
const period=()=>doc.querySelector('[data-dashboard-period][aria-pressed="true"]')?.dataset.dashboardPeriod||'today';
const viewNow=()=>typeof view==='string'?view:doc.body.dataset.dashboardView;
const inBounds=(day,range)=>Boolean(range&&day&&day>=range.start&&day<=range.end);
function relevantBookings(periodKey,{future=false}={}){
 if(!ready()||typeof demoSchedule==='undefined'||!Array.isArray(demoSchedule?.appointments))return null;
 const current=now(),range=bounds(periodKey,dayOf(current),future), rows=demoSchedule.appointments;
 if(!range||!Number.isFinite(current))return null;
 const ids=new Set(),out=[];
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id||ids.has(row.id)||!['scheduled','confirmed','arrived','in_service','completed','cancelled','no_show'].includes(row.status))return null;
  ids.add(row.id);
  if(future){
   if(!allowed.has(row.status))continue;
   if(typeof row.starts_at!=='number'||!Number.isSafeInteger(row.starts_at)||row.starts_at<=0)return null;
   const stamp=row.starts_at*1000,day=dayOf(stamp);
   if(!day||row.local_day&&day!==row.local_day)return null;
   if(stamp>current&&inBounds(day,range))out.push(row);
  }else {
   if(typeof row.local_day!=='string'||!validDay(row.local_day))return null;
   if(!['cancelled','no_show'].includes(row.status)&&inBounds(row.local_day,range))out.push(row);
  }
 }
 return out.sort((a,b)=>String(a.local_day).localeCompare(String(b.local_day))||(bookingTimestamp(a)??Infinity)-(bookingTimestamp(b)??Infinity)||String(a.id).localeCompare(String(b.id)));
}
let agendaPage=0,agendaPagePeriod='',agendaPageEpoch=null;
const bookingTimestamp=item=>{const stamp=Number.isSafeInteger(item?.starts_at)&&item.starts_at>0?item.starts_at*1000:NaN;return Number.isFinite(new Date(stamp).getTime())&&dayOf(stamp)===item.local_day?stamp:null;};
const bookingDate=item=>validDay(item.local_day)?item.local_day.slice(8)+'/'+item.local_day.slice(5,7):'Data não informada';
function bookingLine(item,p){
 const stamp=bookingTimestamp(item),when=stamp===null?'Horário não informado':timeFmt.format(stamp),next=stamp!==null&&stamp>now()&&allowed.has(item.status),status=consultationBookingLabels()[item.status]||'Não informado';
 const model=clean(item.model||item.vehicle_model),plate=item.plate||item.vehicle_plate;
 return '<li data-agenda-row="'+escape(item.id)+'"><time'+(stamp===null?'':' datetime="'+new Date(stamp).toISOString()+'"')+'>'+escape(bookingDate(item)+' · '+when)+'</time><span class="official-booking-status'+(next?' official-booking-upcoming':'')+'">'+escape(status)+(next?' · Próximo':'')+'</span><strong>'+escape(clean(item.customer||item.name))+'</strong><span>'+escape(model+(typeof plate==='string'&&plate.trim()?' · '+plate.trim():''))+'</span><span class="official-booking-service">'+escape(clean(item.service_name||item.service))+'</span></li>';
}
function sectionHtml(p,rows){
 const size=p==='today'?10:5,total=rows?.length||0,pages=Math.max(1,Math.ceil(total/size));agendaPage=Math.max(0,Math.min(agendaPage,pages-1));
 const from=agendaPage*size,to=Math.min(from+size,total);
 const inner=rows===null?'<p role="status">Agendamentos indisponíveis nesta demonstração.</p>':total?'<ol class="official-next-list">'+rows.slice(from,to).map(item=>bookingLine(item,p)).join('')+'</ol><p class="official-agenda-range" role="status" aria-live="polite">Exibindo '+(from+1)+'–'+to+' de '+total+' agendamento(s)</p>'+(pages>1?'<div class="official-agenda-pages" role="group" aria-label="Páginas dos agendamentos"><button type="button" data-official-agenda-page="prev" '+(agendaPage===0?'disabled':'')+'>Anterior</button><span>Página '+(agendaPage+1)+' de '+pages+'</span><button type="button" data-official-agenda-page="next" '+(agendaPage===pages-1?'disabled':'')+'>Próxima</button></div>':''):'<p role="status">Nenhum agendamento neste período.</p>';
 return '<div class="official-next-heading"><h3 id="official-next-title">Agendamentos do período</h3>'+(total?'<button type="button" data-official-open-agenda>Ver agenda</button>':'')+'</div>'+inner;
}
const mapping={agenda:'agenda',active:'operation',bays:'operation',ready:'operation',received:'finance',completed:'history',customers:'vehicle-history',services:'history'};
const title={agenda:'Agendamentos',active:'Em lavagem, acabamento e qualidade',bays:'Boxes livres agora',ready:'Prontos para retirada',received:'Recebimentos',completed:'Atendimentos concluídos',customers:'Clientes distintos atendidos',services:'Limpezas concluídas',upcoming:'Próximos agendamentos'};
let currentDetails=null;
function clearDetails(){currentDetails=null;doc.querySelector('#dashboard-linked-details')?.remove();}
function setupStyle(){
 if(doc.querySelector('#official-dashboard-additions-style'))return;
 const node=doc.createElement('style');node.id='official-dashboard-additions-style';
 node.textContent='.official-next-appointments,#dashboard-linked-details {margin:14px 0;padding:14px;border-radius:12px;border:1px solid var(--line,#dce5ef);background:var(--surface,#fff);min-width:0}.official-next-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.official-next-heading h3{font-size:15px;margin:0;color:var(--ink,#18384f)}.official-next-list{margin:8px 0 0;padding:0;list-style:none}.official-next-list li{display:grid;grid-template-columns:minmax(72px,.8fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr);gap:8px;padding:9px 0;border-top:1px solid var(--line,#dce5ef);align-items:center;font-size:13px;overflow-wrap:anywhere}.official-next-list time{font-weight:700;color:#184d88}.official-next-list .official-booking-status{font-size:11px;text-align:right;font-weight:700;color:#526e87}.official-next-list .official-booking-upcoming{color:#075caf;background:#eef6ff;padding:3px 5px;border-radius:5px}.official-next-list .official-booking-service{grid-column:1/-1}.official-agenda-pages{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap}.official-agenda-pages button{min-height:36px;padding:5px 8px}.official-agenda-range{font-size:12px;margin:6px 0}.dashboard-kpi .official-kpi-detail{padding:4px 8px;min-height:32px;margin-top:5px;align-self:flex-start;border:1px solid #cbdcf0;color:#175a9f;background:#fff;font-size:12px;font-weight:700;border-radius:6px}.dashboard-kpi .official-kpi-detail:disabled{opacity:.55}#dashboard-linked-details ul{padding:0;list-style:none;display:grid;gap:6px}#dashboard-linked-details li{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid var(--line,#dce5ef);padding-top:7px;overflow-wrap:anywhere}#dashboard-linked-details h2{margin:0;font-size:16px}@media(max-width:600px){.official-next-list li{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px}.official-next-list li time{grid-column:1}.official-next-list strong,.official-next-list span{min-width:0}.dashboard-kpi .official-kpi-detail{min-height:36px}}';
 doc.head.appendChild(node);
}
function enhanceHome(){
 if(viewNow()!=='home')return;
 const anchor=doc.querySelector('.dashboard-kpi-grid');if(!anchor)return;
 setupStyle();
 let section=doc.querySelector('.official-next-appointments');
 if(!section){section=doc.createElement('section');section.className='official-next-appointments';section.setAttribute('aria-labelledby','official-next-title');(anchor.querySelector('[data-dashboard-kpi=agenda]')||anchor).append(section);}
 const p=period(),rows=relevantBookings(p);if(!ready()||agendaPagePeriod!==p||agendaPageEpoch!==sessionEpoch){agendaPage=0;agendaPagePeriod=p;agendaPageEpoch=typeof sessionEpoch!=='undefined'?sessionEpoch:null;}const agendaValue=anchor.querySelector('[data-dashboard-kpi=agenda] > strong');if(agendaValue)agendaValue.textContent=rows===null?'Indisponível':String(rows.length);const html=sectionHtml(p,rows);
 if(section.innerHTML!==html)section.innerHTML=html;
 anchor.querySelectorAll('[data-dashboard-kpi]').forEach(card=>{
   const key=card.dataset.dashboardKpi;if(!mapping[key])return;
   let b=card.querySelector('[data-official-kpi-detail],[data-home-summary-link]');
   if(!b){b=doc.createElement('button');b.type='button';b.textContent='Ver detalhes';b.dataset.officialKpiDetail=key;b.className='official-kpi-detail';b.setAttribute('aria-label','Ver detalhes: '+title[key]);card.appendChild(b);}
   if(['active','bays','ready','customers'].includes(key)){
     delete b.dataset.officialKpiDetail;b.dataset.homeSummaryLink=key;b.dataset.view=mapping[key];
     const label=key==='customers'?'Consultar clientes':'Abrir Pátio';b.textContent=label;b.setAttribute('aria-label',label+': '+title[key]);
   }
   b.disabled=!ready()||card.querySelector('strong')?.textContent==='Indisponível'; if(key==='agenda'){card.querySelector(':scope > small').textContent='No período selecionado · dados fictícios';b.hidden=Boolean(rows?.length);b.textContent='Ver agenda';}
 });
}
const unitRows=()=>ready()&&typeof demoOrders!=='undefined'&&Array.isArray(demoOrders)?demoOrders:null;
function detailsRows(key,p){
 const r=bounds(p,dayOf(now()),false);
 if(key==='upcoming'||key==='agenda')return relevantBookings(p,{future:key==='upcoming'});
 const all=unitRows();if(!all)return null;
 if(key==='active')return all.filter(o=>['lavagem','acabamento','qualidade'].includes(o.status));
 if(key==='ready')return all.filter(o=>o.status==='pronto');
 if(key==='received')return all.filter(o=>o.payment&&o.paid_at&&inBounds(dayOf(o.paid_at),r));
 if(key==='bays')return typeof availableStartBays==='function'?availableStartBays(demoConfig,all):null;
 const done=all.filter(o=>o.status==='entregue'&&o.delivered_at&&inBounds(dayOf(o.delivered_at),r));
 if(key==='customers'){
   const grouped=new Map();for(const o of done){if(!o.contact_id)return null;const rows=grouped.get(o.contact_id)||[];rows.push(o);grouped.set(o.contact_id,rows);}
   return [...grouped.entries()].map(([id,orders])=>({id,orders}));
 }
 return done;
}
function detailsContent(key,rows,p){
 if(rows===null)return '<p role="status">Informação indisponível.</p>';
 if(!rows.length)return '<p role="status">Nenhum registro neste filtro.</p>';
 if(key==='bays')return '<p>'+rows.map(b=>'Box '+escape(b)).join(' · ')+'</p>';
 const make=(row)=>{
   if(key==='agenda'||key==='upcoming'){const stamp=bookingTimestamp(row);return '<li><span>'+escape(bookingDate(row)+' · '+(stamp===null?'Horário não informado':timeFmt.format(stamp))+' · '+clean(row.customer||row.name)+' · '+clean(row.model||row.vehicle_model)+' · '+clean(row.service_name||row.service)+' · '+(consultationBookingLabels()[row.status]||'Não informado'))+'</span><button type="button" data-dashboard-booking="'+escape(row.id)+'">Ver reserva</button></li>'}
   if(key==='customers'){const name=row.orders[0]?.customer;return '<li><span>'+escape(clean(name)+' · '+row.orders.length+' atendimento(s) no período')+'</span><button type="button" data-dashboard-order="'+escape(row.orders[0].id)+'">Ver atendimento</button></li>'}
   const when=key==='received'?row.paid_at:row.delivered_at||row.created;
   return '<li><span>'+escape([row.plate,clean(row.customer),clean(row.service_name),row.status,when?dayOf(when):''].join(' · '))+(key==='received'?' · '+escape(typeof money==='function'?money(row.amount):row.amount):'')+'</span><button type="button" data-dashboard-order="'+escape(row.id)+'">Ver OS</button></li>';
 };
 return '<p role="status">'+rows.length+' registro(s) neste recorte do indicador.</p><ul>'+rows.map(make).join('')+'</ul>';
}
function updateDetails(){
 if(!currentDetails||!ready()||viewNow()!==currentDetails.destination||currentDetails.epoch!==sessionEpoch){clearDetails();return;}
 const {key,p}=currentDetails,rows=detailsRows(key,p);let section=doc.querySelector('#dashboard-linked-details');
 if(!section){section=doc.createElement('section');section.id='dashboard-linked-details';section.setAttribute('aria-labelledby','dashboard-linked-title');doc.querySelector('#content')?.before(section);}
 if(!section)return;
 const scope=['bays','ready','active'].includes(key)?'Agora':labels[p],html='<div class="official-next-heading"><h2 id="dashboard-linked-title" tabindex="-1">'+escape(title[key])+' · '+escape(scope)+'</h2><button type="button" data-dashboard-close-detail>Fechar recorte</button></div>'+detailsContent(key,rows,p);
 if(section.dataset.mark!==html){section.innerHTML=html;section.dataset.mark=html;}
}
async function openLinked(key){
 if(!ready())return;const p=period(),epoch=sessionEpoch,destination=key==='upcoming'?'agenda':mapping[key];
 if(!destination||!await navigateTo(destination)||!ready()||sessionEpoch!==epoch||viewNow()!==destination)return;
 const today=dayOf(now());
 if(destination==='agenda'){
   agendaSubview='reservations';resetAgendaBoxFilter();
   const row=key==='upcoming'?relevantBookings(p,{future:true})?.[0]:null;
   doc.querySelector('#agenda-day').value=row?dayOf(row.starts_at*1000):today;
   doc.querySelector('#agenda-status').value='all';render();
 }else if(destination==='operation'){
   const select=doc.querySelector('#stage');select.value=key==='ready'?'pronto':'all';render();
 }else if(destination==='finance'){
   financeTab='payments';doc.querySelector('#finance-date').value=today;doc.querySelector('#finance-method').value='all';render();
 }else if(destination==='customers'){
   directoryMode='contacts';render();
 }else if(destination==='history'){
   doc.querySelector('#stage').value='entregue';
   doc.querySelector('#history-start').value='';doc.querySelector('#history-end').value='';if(typeof root.CarWashOpenOrderHistory==='function')root.CarWashOpenOrderHistory();else render();
 }
 currentDetails={key,p,destination,epoch};updateDetails();
 doc.querySelector('#dashboard-linked-title')?.focus();doc.querySelector('#dashboard-linked-details')?.scrollIntoView({block:'start'});
}
doc.addEventListener('click',event=>{
 const b=event.target.closest?.('button');if(!b)return;
 if(b.dataset.officialKpiDetail){void openLinked(b.dataset.officialKpiDetail);return}
 if(b.matches('[data-official-agenda-page]')){if(!ready()||b.disabled)return;const control=b.dataset.officialAgendaPage;agendaPage+=control==='next'?1:-1;enhanceHome();const nextControl=doc.querySelector('[data-official-agenda-page='+control+']');if(nextControl&&!nextControl.disabled)nextControl.focus();else doc.querySelector('[data-official-agenda-page='+(control==='next'?'prev':'next')+']')?.focus();return} if(b.matches('[data-official-open-agenda]')){void openLinked('agenda');return}
 if(b.matches('[data-dashboard-close-detail]')){clearDetails();return}
 if(b.dataset.dashboardOrder&&ready()){showDetail(b.dataset.dashboardOrder);return}
 if(b.dataset.dashboardBooking&&ready()){showBooking(b.dataset.dashboardBooking);return}
 if(b.matches('[data-view]'))clearDetails();
});
doc.addEventListener('change',e=>{if(currentDetails&&!e.target.closest('#dashboard-linked-details')&&e.target.closest('main'))clearDetails()});
const dashboard=root.CarWashDashboardTabs;
if(dashboard){
 root.CarWashDashboardTabs=Object.freeze({...dashboard,
   renderHome(...a){const result=dashboard.renderHome(...a);enhanceHome();return result;},
   syncView(v,...a){const result=dashboard.syncView(v,...a);if(v==='home'){clearDetails()}else if(currentDetails){if(currentDetails.destination!==v||!ready())clearDetails();else updateDetails();}return result;}
 });
}
doc.querySelector('#login')&&new MutationObserver(()=>{if(!ready()){clearDetails();if(viewNow()==='home')enhanceHome();}}).observe(doc.querySelector('#login'),{attributes:true,attributeFilter:['open']});
if(viewNow()==='home')enhanceHome();
})(globalThis);
