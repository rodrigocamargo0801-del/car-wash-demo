// Synthetic rehearsal only. These fields are not customer authentication or identity.
export const CUSTOM_PROFILE_ID='custom';
export function normalizeBookingProfile(profile){
 if(!profile||typeof profile!=='object'||Array.isArray(profile)||Object.keys(profile).sort().join(',')!=='name,vehicle')throw Error('Informe nome e veículo fictícios.');
 const field=value=>{
  if(typeof value!=='string'||value.length>80||!value.trim()||/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value))throw Error('Use nome e veículo fictícios de 1 a 80 caracteres, sem quebras de linha.');
  return value.trim();
 };
 return Object.freeze({name:field(profile.name),vehicle:field(profile.vehicle)});
}
export function bookingProfile(record,presets){
 if(record?.customer===CUSTOM_PROFILE_ID)return normalizeBookingProfile(record.profile);
 const preset=presets.find(item=>item.id===record?.customer);
 if(!preset||record.profile!==undefined)throw Error('Escolha um perfil fictício válido.');
 return normalizeBookingProfile({name:preset.name,vehicle:preset.vehicle});
}
