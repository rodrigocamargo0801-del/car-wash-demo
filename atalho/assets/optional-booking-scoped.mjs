import {createScopedDemoStore} from './optional-booking-store.mjs';
import {prepareReview,confirmReview} from './optional-booking-review.mjs';
// Only validation performed before the store write may be retried in the UI.
// Read/write failures remain uncertain and must never be relabeled recoverable.
export class BookingReviewError extends Error {
 constructor(message){super(message);this.name='BookingReviewError';}
}
export const demoEstablishments=Object.freeze([
 Object.freeze({id:'demo-centro',name:'Unidade Centro · fictícia'}),
 Object.freeze({id:'demo-bairro',name:'Unidade Bairro · fictícia'})
]);
export function scopedBooking(storage,tenantId){
 if(!demoEstablishments.some(t=>t.id===tenantId))throw Error('Escolha uma unidade de demonstração.');
 const store=createScopedDemoStore(storage,tenantId);
 return Object.freeze({
  read:store.read,setEnabled:store.setEnabled,
  review(input,now=new Date()){
   const snapshot=store.read();
   return Object.freeze({tenantId,revision:snapshot.revision,input:prepareReview(snapshot.state,input,now)});
  },
  confirm(review,input,now=new Date()){
   if(!review||review.tenantId!==tenantId)throw new BookingReviewError('A unidade mudou. Revise novamente.');
   const snapshot=store.read();
   if(snapshot.revision!==review.revision)throw new BookingReviewError('A agenda mudou. Revise novamente.');
   try{confirmReview(snapshot.state,review.input,input,now);}
   catch(error){throw new BookingReviewError(error.message); }
   return store.book(review.revision,input,now);
  }
 });
}
