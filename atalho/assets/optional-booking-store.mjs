// Isolated DEMO foundation only. Not connected to the active UI or any server.
// A scope ID is NOT authentication. This synchronous adapter does NOT provide
// distributed locking or cross-tab/device guarantees. Production needs server
// authorization and an atomic transaction, not browser storage checks.
import { KEY, initial, valid, reserve, slots, normalizeCancellationReason } from './optional-booking.mjs';
import {validateBookingReceipt,sameBookingReceipt} from './optional-booking-receipt.mjs';

const copy = value => JSON.parse(JSON.stringify(value));
function scope(value) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(value)) {
    throw Error('Estabelecimento de demonstração inválido.');
  }
  return value;
}
function validateEnvelope(value, tenantId) {
  if (!value || value.schema !== 1 || value.tenantId !== tenantId ||
      !Number.isSafeInteger(value.revision) || value.revision < 0) {
    throw Error('Registro de outro estabelecimento ou cópia inválida.');
  }
  valid(value.state);
  for(const booking of value.state.bookings)if(booking.receipt!==undefined)validateBookingReceipt(booking.receipt,booking,tenantId);
  return value;
}

export function createScopedDemoStore(storage, tenantId) {
  scope(tenantId);
  const key = `${KEY}.tenant.${tenantId}`;
  function read() {
    const raw = storage.getItem(key);
    return raw === null
      ? { schema: 1, tenantId, revision: 0, state: initial() }
      : copy(validateEnvelope(JSON.parse(raw), tenantId));
  }
  // expectedRevision prevents an older review from replacing newer state within
  // this synchronous adapter. No success is returned unless storage is read back.
  function commit(expectedRevision, state) {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
      throw Error('Revisão inválida.');
    }
    const snapshot = copy(valid(state));
    const latest = read();
    if (latest.revision !== expectedRevision) {
      throw Error('A agenda mudou. Atualize e revise novamente.');
    }
    if (latest.revision >= Number.MAX_SAFE_INTEGER) throw Error('Limite de revisão atingido.');
    const next = { schema: 1, tenantId, revision: latest.revision + 1, state: snapshot };
    const serialized = JSON.stringify(next);
    storage.setItem(key, serialized);
    if (storage.getItem(key) !== serialized) {
      throw Error('Salvamento não confirmado. Consulte a agenda antes de repetir.');
    }
    return copy(next);
  }
  function setEnabled(expectedRevision, enabled) {
    if (typeof enabled !== 'boolean') throw Error('Opção inválida.');
    const latest = read();
    return commit(expectedRevision, { ...latest.state, enabled });
  }
  function book(expectedRevision, input, now = new Date()) {
    const latest = read();
    if (latest.revision !== expectedRevision) throw Error('A agenda mudou. Atualize e revise novamente.');
    const result = reserve(latest.state, input, now);
    return { snapshot: commit(expectedRevision, result.state), booking: copy(result.booking) };
  }
  function markReceived(expectedRevision,bookingId,receipt){
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Revisão inválida.');
    const latest=read(),booking=latest.state.bookings.find(item=>item.id===bookingId);
    if(!booking)throw Error('Reserva de origem ausente. Preserve a OS confirmada para conferência.');
    const checked=validateBookingReceipt(receipt,booking,tenantId);
    if(booking.receipt!==undefined){
      if(!sameBookingReceipt(booking.receipt,checked))throw Error('A reserva já possui outro vínculo. Preserve a OS confirmada para conferência.');
      return {snapshot:copy(latest),booking:copy(booking)};
    }
    if(latest.revision!==expectedRevision)throw Error('A agenda mudou. Preserve a OS confirmada e confira a origem antes de vincular.');
    const linked={...booking,receipt:checked};
    const snapshot=commit(expectedRevision,{...latest.state,bookings:latest.state.bookings.map(item=>item.id===bookingId?linked:item)});
    return {snapshot,booking:copy(linked)};
  }
  function cancel(expectedRevision,bookingId,reason){
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Revisão inválida.');
    const cancellationReason=normalizeCancellationReason(reason);
    const latest=read(),booking=latest.state.bookings.find(item=>item.id===bookingId);
    if(!booking)throw Error('Reserva de origem ausente.');
    if(booking.receipt!==undefined)throw Error('Reserva já vinculada a uma OS. Cancelamento indisponível neste ensaio.');
    if(booking.status==='cancelled'){
      if(booking.cancellationReason!==cancellationReason)throw Error('Cancelamento já registrado com outro motivo ou sem motivo histórico. Preserve o registro.');
      return {snapshot:copy(latest),booking:copy(booking)};
    }
    if(latest.revision!==expectedRevision)throw Error('A agenda mudou. Atualize e revise novamente.');
    const cancelled={...booking,status:'cancelled',cancellationReason};
    const snapshot=commit(expectedRevision,{...latest.state,bookings:latest.state.bookings.map(item=>item.id===bookingId?cancelled:item)});
    return {snapshot,booking:copy(cancelled)};
  }
  function reschedule(expectedRevision,bookingId,input,now=new Date()){
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Revisão inválida.');
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='day,reason,time')throw Error('Dados de remarcação inválidos.');
    const reason=normalizeCancellationReason(input.reason),latest=read();
    if(latest.revision!==expectedRevision)throw Error('A agenda mudou. Atualize e revise novamente.');
    const booking=latest.state.bookings.find(item=>item.id===bookingId);
    if(!booking||booking.status!=='scheduled'||booking.receipt!==undefined)throw Error('Reserva indisponível para remarcação.');
    if(!latest.state.enabled)throw Error('Agendamento por link desativado.');
    if(booking.day===input.day&&booking.time===input.time)throw Error('Escolha uma data ou horário diferente.');
    if((booking.rescheduleHistory?.length||0)>=50)throw Error('Limite de 50 remarcações atingido. Preserve o histórico.');
    const availability={...latest.state,bookings:latest.state.bookings.filter(item=>item.id!==bookingId)};
    if(!slots(availability,input.day,booking.service,now).includes(input.time))throw Error('Horário indisponível. Escolha outro.');
    const event={fromDay:booking.day,fromTime:booking.time,toDay:input.day,toTime:input.time,reason};
    const moved={...booking,day:input.day,time:input.time,rescheduleHistory:[...(booking.rescheduleHistory||[]),event]};
    delete moved.attendanceConfirmed;
    const snapshot=commit(expectedRevision,{...latest.state,bookings:latest.state.bookings.map(item=>item.id===bookingId?moved:item)});
    return {snapshot,booking:copy(moved)};
  }
  function confirmAttendance(expectedRevision,bookingId){
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Revisão inválida.');
    const latest=read(),booking=latest.state.bookings.find(item=>item.id===bookingId);
    if(!latest.state.enabled)throw Error('Agendamento por link desativado.');
    if(!booking||booking.status!=='scheduled'||booking.receipt!==undefined)throw Error('Reserva indisponível para confirmar presença.');
    if(booking.attendanceConfirmed===true)return {snapshot:copy(latest),booking:copy(booking)};
    if(latest.revision!==expectedRevision)throw Error('A agenda mudou. Atualize e revise novamente.');
    const confirmed={...booking,attendanceConfirmed:true};
    const snapshot=commit(expectedRevision,{...latest.state,bookings:latest.state.bookings.map(item=>item.id===bookingId?confirmed:item)});
    return {snapshot,booking:copy(confirmed)};
  }
  return Object.freeze({ read, setEnabled, book, markReceived, cancel, reschedule, confirmAttendance });
}
