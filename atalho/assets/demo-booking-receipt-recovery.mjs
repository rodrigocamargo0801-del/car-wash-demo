import {valid,customers,bookingNotes} from './optional-booking.mjs';
import {bookingProfile} from './optional-booking-profile.mjs';
import {demoTransferRequestId} from './demo-booking-transfer.mjs';

// Read-only proof from the current DEMO journal and order, never creates an OS.
export function findDemoBookingReceipt({source,tenantId,bookingId,destination,journal,orders}){
 if(!source||source.schema!==1||source.tenantId!==tenantId||!Number.isSafeInteger(source.revision)||source.revision<0)throw Error('Fonte de reserva inválida.');
 valid(source.state);
 const booking=source.state.bookings.find(b=>b.id===bookingId);
 if(!booking)throw Error('Reserva não encontrada.');
 if(destination?.demoActive!==true||destination.sessionAuthenticated!==true||destination.persistentAgendaMode!==false||destination.tenantId!==tenantId||!Number.isSafeInteger(destination.sessionEpoch)||destination.sessionEpoch<0||typeof destination.stateKey!=='string'||!destination.stateKey.trim())throw Error('Destino DEMO não confirmado.');
 let origin;try{origin=new URL(destination.targetOrigin);if(!['http:','https:'].includes(origin.protocol)||origin.origin!==new URL(destination.sourceOrigin).origin)throw Error();}catch{throw Error('Origem incompatível.');}
 const requestId=demoTransferRequestId(tenantId,bookingId,booking.day);
 if(!Array.isArray(journal)||!Array.isArray(orders))throw Error('Journal DEMO indisponível.');
 const receipts=journal.filter(r=>r?.id===requestId);
 if(!receipts.length)throw Error('Nenhuma OS confirmada no journal deste destino.');
 if(receipts.length!==1||typeof receipts[0].order_id!=='string'||!receipts[0].order_id)throw Error('Journal inconsistente. Confira a OS.');
 const matches=orders.filter(o=>o?.id===receipts[0].order_id);
 if(matches.length!==1)throw Error('OS do journal ausente ou ambígua.');
 const order=matches[0],ref=order.demo_booking_source,person=bookingProfile(booking,customers);
 if(!ref||ref.tenantId!==tenantId||ref.bookingId!==bookingId||ref.day!==booking.day||ref.time!==booking.time||order.request_id!==requestId||order.customer!==person.name||order.model!==person.vehicle||order.service!==booking.service||order.notes!==bookingNotes(booking.notes))throw Error('A OS e a reserva divergem. Confira manualmente; nenhum vínculo foi alterado.');
 return Object.freeze({orderId:order.id,requestId,stateKey:destination.stateKey,origin:origin.origin});
}
