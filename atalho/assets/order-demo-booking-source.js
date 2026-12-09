(function(root){
'use strict';
// Read-only provenance recorded on the OS; never queries or changes the agenda.
const units=Object.freeze({'demo-centro':'Unidade Centro · fictícia','demo-bairro':'Unidade Bairro · fictícia'});
const unavailable=()=>Object.freeze({status:'unavailable'});
function projectDemoBookingSource(order){
 if(!order||typeof order!=='object'||Array.isArray(order))return unavailable();
 if(!Object.hasOwn(order,'demo_booking_source'))return Object.freeze({status:'absent'});
 const source=order.demo_booking_source;
 if(!source||typeof source!=='object'||Array.isArray(source))return unavailable();
 if(!['tenantId','bookingId','day','time'].every(key=>Object.hasOwn(source,key)))return unavailable();
 if(typeof source.tenantId!=='string'||!Object.hasOwn(units,source.tenantId)||typeof source.bookingId!=='string'||!/^DEMO-\d{3}$/.test(source.bookingId))return unavailable();
 if(typeof source.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(source.day)||typeof source.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(source.time))return unavailable();
 const date=new Date(source.day+'T12:00:00Z');
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==source.day)return unavailable();
 return Object.freeze({status:'valid',unit:units[source.tenantId],bookingId:source.bookingId,day:source.day,time:source.time});
}
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function renderDemoBookingSource(order){
 const source=projectDemoBookingSource(order);
 if(source.status==='absent')return '';
 if(source.status!=='valid')return '<section data-demo-booking-source aria-label="Origem do agendamento DEMO"><h3>Origem do agendamento DEMO</h3><p>Referência de origem indisponível ou incompleta neste registro.</p></section>';
 return `<section data-demo-booking-source aria-label="Origem do agendamento DEMO"><h3>Origem do agendamento DEMO</h3><p>${escape(source.unit)} · Reserva ${escape(source.bookingId)}</p><p>Horário original do ensaio: ${escape(source.day.split('-').reverse().join('/'))} às ${escape(source.time)} · São Paulo.</p><p>Referência salva nesta OS, somente leitura. Não confirma o estado atual da reserva, a chegada do veículo ou a liberação de capacidade na agenda de origem.</p></section>`;
}

root.CarWashBookingSource=Object.freeze({projectDemoBookingSource,renderDemoBookingSource});
})(globalThis);
