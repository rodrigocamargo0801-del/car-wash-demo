import {bookingProfile} from './optional-booking-profile.mjs';
import {reserve,services,customers,bookingNotes} from './optional-booking.mjs';
export function prepareReview(state,input,now=new Date()){
 const {booking}=reserve(state,input,now);
 return Object.freeze({day:booking.day,time:booking.time,service:booking.service,customer:booking.customer,...(booking.profile?{profile:booking.profile}:{}),...(booking.notes===undefined?{}:{notes:booking.notes})});
}
export function confirmReview(state,review,input,now=new Date()){
 if(!review||!['day','time','service','customer'].every(key=>review[key]===input[key])||bookingNotes(review.notes)!==bookingNotes(input.notes))throw Error('Os dados mudaram. Revise novamente antes de confirmar.');
 const before=bookingProfile(review,customers),after=bookingProfile(input,customers);
 if(before.name!==after.name||before.vehicle!==after.vehicle)throw Error('Os dados mudaram. Revise novamente antes de confirmar.');
 return reserve(state,review,now);
}
export function reviewDetails(review){
 const service=services.find(s=>s.id===review.service),customer=bookingProfile(review,customers);
 if(!service||!customer)throw Error('Revise o serviço e o perfil fictício.');
 return {service:service.name,duration:service.minutes,price:service.price,customer:customer.name,vehicle:customer.vehicle,day:review.day.split('-').reverse().join('/'),time:review.time,...(review.notes===undefined?{}:{notes:bookingNotes(review.notes)})};
}
