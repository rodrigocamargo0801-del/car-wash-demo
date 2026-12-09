import {validateBookingReceipt} from './optional-booking-receipt.mjs';
import {bookingProfile,CUSTOM_PROFILE_ID} from './optional-booking-profile.mjs';
// Private, synthetic rehearsal only. No network, operational data, or integration.
export const KEY='carwash.optional-booking.rehearsal.v1';
export const services=Object.freeze([{id:'externa',name:'Lavagem externa',minutes:30,price:45},{id:'completa',name:'Lavagem completa',minutes:60,price:75}]);
export const customers=Object.freeze([{id:'ana',name:'Ana · exemplo',vehicle:'Hatch azul · exemplo'},{id:'bruno',name:'Bruno · exemplo',vehicle:'Sedã prata · exemplo'}]);
export function initial(){return {schema:1,enabled:false,bookings:[]};}
export function today(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function days(now=new Date()){const base=today(now);return Array.from({length:7},(_,i)=>new Date(Date.parse(base+'T12:00:00Z')+(i+1)*86400000).toISOString().slice(0,10));}
// Keep the original tomorrow-through-seven-days helper for existing callers.
export function bookingDays(now=new Date()){return [today(now),...days(now)];}
function localClockMilliseconds(now){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const part=type=>Number(parts.find(item=>item.type===type).value);
 return ((part('hour')*60+part('minute'))*60+part('second'))*1000+new Date(now).getUTCMilliseconds();
}
const minute=t=>{if(!/^\d{2}:\d{2}$/.test(t))throw Error('Horário inválido.');const [h,m]=t.split(':').map(Number);if(h>23||m>59)throw Error('Horário inválido.');return h*60+m;};
const time=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
export function bookingNotes(value){if(value===undefined)return '';if(typeof value!=='string'||value.length>2000)throw Error('Informe uma observação de até 2000 caracteres.');return value;}
export function normalizeCancellationReason(value){if(typeof value!=='string'||/[\u0000-\u001f\u007f-\u009f]/.test(value)||!value.trim()||value.trim().length>500)throw Error('Informe um motivo de 1 a 500 caracteres, sem controles.');return value.trim();}
function validateRescheduleHistory(booking){
 if(!Object.hasOwn(booking,'rescheduleHistory'))return;
 const history=booking.rescheduleHistory,fail=()=>{throw Error('Histórico de remarcação inválido.');};
 if(!Array.isArray(history)||history.length>50)fail();
 const day=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
 let previous;
 for(const event of history){
  if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).sort().join(',')!=='fromDay,fromTime,reason,toDay,toTime'||!day(event.fromDay)||!day(event.toDay))fail();
  for(const value of [event.fromTime,event.toTime]){if(typeof value!=='string')fail();const m=minute(value),duration=services.find(s=>s.id===booking.service)?.minutes;if(m<480||m%30||m+duration>1020)fail();}
  if(normalizeCancellationReason(event.reason)!==event.reason||(event.fromDay===event.toDay&&event.fromTime===event.toTime))fail();
  if(previous&&(previous.toDay!==event.fromDay||previous.toTime!==event.fromTime))fail();
  previous=event;
 }
 if(previous&&(previous.toDay!==booking.day||previous.toTime!==booking.time))fail();
}
export function valid(value){if(!value||value.schema!==1||typeof value.enabled!=='boolean'||!Array.isArray(value.bookings)||value.bookings.length>100)throw Error('Cópia de demonstração inválida. Nenhum dado foi alterado.');const ids=new Set();for(const b of value.bookings){if(!b||!/^DEMO-\d{3}$/.test(b.id)||ids.has(b.id)||typeof b.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.day)||!Number.isFinite(Date.parse(b.day+'T12:00:00Z'))||new Date(b.day+'T12:00:00Z').toISOString().slice(0,10)!==b.day||!services.some(s=>s.id===b.service)||!['scheduled','cancelled'].includes(b.status))throw Error('Cópia de demonstração inválida.');if(b.status==='cancelled'&&b.receipt!==undefined)throw Error('Reserva cancelada com vínculo de OS inconsistente.');if(Object.hasOwn(b,'cancellationReason')&&(b.status!=='cancelled'||normalizeCancellationReason(b.cancellationReason)!==b.cancellationReason))throw Error('Motivo de cancelamento salvo inválido.');if(Object.hasOwn(b,'attendanceConfirmed')&&b.attendanceConfirmed!==true)throw Error('Confirmação de presença salva inválida.');validateRescheduleHistory(b);bookingNotes(b.notes);bookingProfile(b,customers);if(b.receipt!==undefined)validateBookingReceipt(b.receipt,b);ids.add(b.id);const m=minute(b.time),s=services.find(s=>s.id===b.service);if(m<480||m%30||m+s.minutes>1020)throw Error('Horário salvo inválido.');}for(let i=0;i<value.bookings.length;i++)for(let j=i+1;j<value.bookings.length;j++){const a=value.bookings[i],b=value.bookings[j];if(a.status!=='cancelled'&&b.status!=='cancelled'&&a.day===b.day&&minute(a.time)<minute(b.time)+services.find(s=>s.id===b.service).minutes&&minute(b.time)<minute(a.time)+services.find(s=>s.id===a.service).minutes)throw Error('Conflito na demonstração salva.');}return value;}
export function load(storage){const raw=storage.getItem(KEY);return raw===null?initial():valid(JSON.parse(raw));}
export function persist(storage,state){valid(state);storage.setItem(KEY,JSON.stringify(state));if(storage.getItem(KEY)!==JSON.stringify(state))throw Error('Não foi possível confirmar o salvamento nesta aba.');return state;}
export function slots(state,day,service,now=new Date()){valid(state);const s=services.find(s=>s.id===service);if(!state.enabled||!s||!bookingDays(now).includes(day))return [];const cutoff=day===today(now)?localClockMilliseconds(now):-1;const out=[];for(let n=480;n+s.minutes<=1020;n+=30){if(n*60000<=cutoff)continue;if(!state.bookings.some(b=>b.status!=='cancelled'&&b.day===day&&n<minute(b.time)+services.find(x=>x.id===b.service).minutes&&minute(b.time)<n+s.minutes))out.push(time(n));}return out;}
export function reserve(state,input,now=new Date()){valid(state);bookingNotes(input.notes);if(!state.enabled)throw Error('Agendamento por link desativado.');if(state.bookings.length>=100)throw Error('Limite desta demonstração alcançado.');const profile=bookingProfile(input,customers);if(!slots(state,input.day,input.service,now).includes(input.time))throw Error('Horário indisponível. Escolha outro.');const next=Array.from({length:999},(_,i)=>i+1).find(n=>!state.bookings.some(b=>b.id===`DEMO-${String(n).padStart(3,'0')}`));const booking={id:`DEMO-${String(next).padStart(3,'0')}`,day:input.day,time:input.time,service:input.service,customer:input.customer,...(input.customer===CUSTOM_PROFILE_ID?{profile}:{}),...(input.notes===undefined?{}:{notes:input.notes}),status:'scheduled'};return {state:{...state,bookings:[...state.bookings,booking]},booking};}
