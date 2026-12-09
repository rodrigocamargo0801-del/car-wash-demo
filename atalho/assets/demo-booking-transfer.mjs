// Pure, explicit DEMO transfer preparation. No storage, network or activation.
// The caller must re-read the source, confirm the destination context and use
// the existing DEMO order API/replay journal; this module never creates an OS.
import {valid, services, customers, bookingNotes} from './optional-booking.mjs';
import {demoEstablishments} from './optional-booking-scoped.mjs';
import {bookingProfile} from './optional-booking-profile.mjs';

const fail=message=>{throw Error(message);};
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
export function demoTransferRequestId(tenantId,bookingId,day){
 if(!demoEstablishments.some(unit=>unit.id===tenantId)||!/^DEMO-\d{3}$/.test(bookingId)||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day)fail('Referência da reserva fictícia inválida.');
 return `isolated-booking:${tenantId}:${bookingId}:${day}`;
}
function snapshot({source,tenantId,bookingId,destination,plate}){
 if(!source||source.schema!==1||source.tenantId!==tenantId||!Number.isSafeInteger(source.revision)||source.revision<0)fail('Fonte de outra unidade ou revisão inválida.');
 valid(source.state);
 const booking=source.state.bookings.find(item=>item.id===bookingId);
 if(!booking)fail('A reserva fictícia não está disponível.');
 if(booking.status==='cancelled')fail('Reserva cancelada. Recebimento indisponível.');
 const request_id=demoTransferRequestId(tenantId,bookingId,booking.day);
 if(destination?.demoActive!==true||destination.sessionAuthenticated!==true||destination.persistentAgendaMode!==false||destination.tenantId!==tenantId)fail('Abra e confirme explicitamente o destino DEMO da mesma unidade.');
 if(!Number.isSafeInteger(destination.sessionEpoch)||destination.sessionEpoch<0)fail('Sessão DEMO não determinada.');
 let origin,target;
 try{origin=new URL(destination.sourceOrigin);target=new URL(destination.targetOrigin);}catch{fail('Origem da transferência inválida.');}
 if(!['http:','https:'].includes(origin.protocol)||origin.origin!==target.origin||origin.origin==='null')fail('A transferência exige a mesma origem.');
 if(typeof destination.stateKey!=='string'||!destination.stateKey.trim())fail('Destino DEMO não identificado.');
 if(typeof plate!=='string'||!/^DEM\d[A-Z0-9]\d{2}$/.test(plate))fail('Confirme uma placa fictícia DEM antes do recebimento.');
 const config=destination.config;
 if(!config||!Number.isSafeInteger(config.revision)||config.revision<0||!Array.isArray(config.services))fail('Catálogo DEMO não determinado.');
 const agreed=services.find(item=>item.id===booking.service),matches=config.services.filter(item=>item?.id===booking.service);
 if(matches.length!==1||matches[0].active!==true||matches[0].amount!==agreed.price*100||matches[0].duration!==agreed.minutes)fail('Preço ou duração divergem do ensaio; transferência bloqueada.');
 const person=bookingProfile(booking,customers);
 return {
  source:{tenantId,bookingId,revision:source.revision,day:booking.day,time:booking.time},
  destination:{origin:target.origin,stateKey:destination.stateKey,catalogRevision:config.revision,sessionEpoch:destination.sessionEpoch},
  terms:{serviceName:matches[0].name,amount:agreed.price*100,duration:agreed.minutes},
  payload:{request_id,plate,model:person.vehicle,customer:person.name,phone:'',service:booking.service,notes:bookingNotes(booking.notes),photos:[],catalog_revision:config.revision,demo_booking_source:{tenantId,bookingId,day:booking.day,time:booking.time}},
 };
}
export function prepareDemoBookingTransfer(input){return freeze(snapshot(input));}
export function confirmDemoBookingTransfer(review,input){
 const current=snapshot(input);
 if(!review||JSON.stringify(review)!==JSON.stringify(current))fail('A reserva ou o destino mudou. Revise a transferência novamente.');
 return freeze(current.payload);
}
