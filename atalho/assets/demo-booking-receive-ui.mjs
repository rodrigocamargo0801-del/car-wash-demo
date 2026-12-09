import {scopedBooking} from './optional-booking-scoped.mjs';
import {prepareDemoBookingTransfer,confirmDemoBookingTransfer} from './demo-booking-transfer.mjs';
import {bookingProfile} from './optional-booking-profile.mjs';
import {customers} from './optional-booking.mjs';
import {createScopedDemoStore} from './optional-booking-store.mjs';

// Same-tab rehearsal only. The host supplies the existing DEMO API, never fetch.
export function mountDemoBookingReceive({document,storage,getDestination,send,lookup,afterSave}){
 const $=id=>document.getElementById(id),tenantId='demo-centro';
 const dialog=$('demo-booking-receive-dialog');
 if(!dialog)return;
 let review=null,busy=false;
 const status=text=>{$('demo-booking-receive-status').textContent=text;};
 function reset(){review=null;$('demo-booking-receive-confirm').disabled=true;$('demo-booking-receive-review').textContent='';}
 function readInput(){
  if(!$('demo-booking-receive-owner').checked)throw Error('Confirme o destino DEMO e os dados fictícios.');
  return {source:scopedBooking(storage,tenantId).read(),tenantId,bookingId:$('demo-booking-receive-booking').value,plate:$('demo-booking-receive-plate').value.trim().toUpperCase(),destination:getDestination(tenantId)};
 }
 function selectOptions(){
  const current=$('demo-booking-receive-booking').value;
  const source=scopedBooking(storage,tenantId).read();
  const options=source.state.bookings.map(b=>{const o=document.createElement('option');o.value=b.id;const person=bookingProfile(b,customers);o.textContent=`${b.id} · ${b.day} ${b.time} · ${person.name}`;return o;});
  $('demo-booking-receive-booking').replaceChildren(...options);
  if(source.state.bookings.some(b=>b.id===current))$('demo-booking-receive-booking').value=current;
  return options.length;
 }
 $('demo-booking-receive-open').addEventListener('click',()=>{
  if(busy)return;
  reset();$('demo-booking-receive-owner').checked=false;$('demo-booking-receive-plate').value='';
  if(!dialog.open)dialog.showModal();
  try{getDestination(tenantId);status(selectOptions()?'Escolha a reserva, confira uma placa fictícia DEM e revise antes de receber.':'Nenhuma reserva da Unidade Centro nesta aba. Faça primeiro o agendamento DEMO.');}
  catch(error){$('demo-booking-receive-booking').replaceChildren();status(error.message);}
 });
 for(const id of ['demo-booking-receive-booking','demo-booking-receive-plate','demo-booking-receive-owner']){
  $(id).addEventListener('input',reset);$(id).addEventListener('change',reset);
 }
 $('demo-booking-receive-prepare').addEventListener('click',()=>{
  if(busy)return;reset();
  try{review=prepareDemoBookingTransfer(readInput());const p=review.payload;
   $('demo-booking-receive-review').textContent=`Unidade Centro · ${review.source.bookingId}\nHorário original: ${review.source.day} ${review.source.time}\nDestino: ${review.destination.stateKey}\n${p.customer} · ${p.model} · ${p.plate}\n${review.terms.serviceName} · R$ ${(review.terms.amount/100).toFixed(2)} · ${review.terms.duration} min\nObservação: ${p.notes||'Sem observações.'}\nSerá criada uma OS DEMO em aguardando, sem foto ou pagamento. A reserva de origem continua no ensaio, sem liberar capacidade.`;
   $('demo-booking-receive-confirm').disabled=false;status('Confira a revisão e confirme somente a chegada fictícia do veículo.');
  }catch(error){reset();status(error.message);}
 });
 $('demo-booking-receive-confirm').addEventListener('click',async()=>{
  if(busy||!review)return;
  const approved=review;
  try{
   const input=readInput();
   if(input.source.state.bookings.find(b=>b.id===input.bookingId)?.receipt)throw Error('Esta reserva já possui vínculo. Use Recuperar vínculo para consultar a OS, sem reenviar.');
   const payload=confirmDemoBookingTransfer(approved,input);
   busy=true;$('demo-booking-receive-controls').disabled=true;$('demo-booking-receive-confirm').disabled=true;
   const isCurrent=()=>{try{if(review!==approved||!dialog.open)return false;confirmDemoBookingTransfer(approved,readInput());return true;}catch{return false;}};
   const result=await send(payload,{isCurrent});
   if(!isCurrent())throw Error('O contexto mudou durante o recebimento. A OS pode ter sido gravada; confira o destino original.');
   if(!result||typeof result.id!=='string'||!result.id)throw Error('Recebimento sem confirmação. Confira a OS antes de repetir.');
   let linked=true;
   try{createScopedDemoStore(storage,tenantId).markReceived(approved.source.revision,approved.source.bookingId,{orderId:result.id,requestId:payload.request_id,stateKey:approved.destination.stateKey,origin:approved.destination.origin});}
   catch{linked=false;}
   reset();status(linked?`OS DEMO ${result.id} confirmada e vinculada na origem. O horário do ensaio continua ocupado.`:`OS DEMO ${result.id} confirmada; vínculo na origem pendente. Use Recuperar vínculo; não é necessário criar outra OS.`);
   try{await afterSave?.();}catch{status(linked?`OS DEMO ${result.id} confirmada e vinculada; atualize o painel para conferir.`:`OS DEMO ${result.id} confirmada; vínculo na origem pendente. Use Recuperar vínculo e atualize o painel para conferir.`);}
  }catch(error){reset();status(`${error.message} Nenhuma nova tentativa automática foi feita. Confira a OS antes de repetir.`);}
  finally{busy=false;$('demo-booking-receive-controls').disabled=false;}
 });
 $('demo-booking-receive-recover').addEventListener('click',async()=>{
  if(busy)return;reset();
  try{
   if(!$('demo-booking-receive-owner').checked)throw Error('Confirme o destino DEMO para consultar o vínculo.');
   if(typeof lookup!=='function')throw Error('Consulta de vínculo indisponível.');
   const source=scopedBooking(storage,tenantId).read(),bookingId=$('demo-booking-receive-booking').value,destination=getDestination(tenantId);
   busy=true;$('demo-booking-receive-controls').disabled=true;
   const receipt=await lookup({source,tenantId,bookingId,destination});
   if(!dialog.open||!$('demo-booking-receive-owner').checked||$('demo-booking-receive-booking').value!==bookingId||JSON.stringify(scopedBooking(storage,tenantId).read())!==JSON.stringify(source)||JSON.stringify(getDestination(tenantId))!==JSON.stringify(destination))throw Error('O contexto mudou durante a consulta. Consulte novamente.');
   try{createScopedDemoStore(storage,tenantId).markReceived(source.revision,bookingId,receipt);}
   catch{throw Error(`OS DEMO ${receipt.orderId} encontrada; vínculo na origem continua pendente. Preserve os dados e confira o armazenamento.`);}
   status(`Vínculo confirmado com OS DEMO ${receipt.orderId}. Nenhuma OS foi criada; horário preservado no ensaio.`);
  }catch(error){status(error.message);}
  finally{busy=false;$('demo-booking-receive-controls').disabled=false;}
 });
 $('demo-booking-receive-close').addEventListener('click',()=>{if(!busy){reset();dialog.close();}});
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();else reset();});
 dialog.addEventListener('close',reset);
}
