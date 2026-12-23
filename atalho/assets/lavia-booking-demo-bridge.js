/* Ponte da página pública de agendamento com a Agenda local da DEMO.
   Apenas dados fictícios; sem servidor, pagamentos ou comunicação externa. */
(()=>{
  'use strict';
  const type='lavia-public-booking-demo-v1';
  const send=(event,ok,result)=>{
    try{event.source.postMessage({type,id:event.data.id,ok,...(ok?{result}:{error:String(result?.message||result||'Falha na demonstração.')})},event.origin)}catch{}
  };
  window.addEventListener('message',async event=>{
    const request=event.data;
    if(event.source!==window.parent||event.origin!==location.origin||!request||request.type!==type||typeof request.id!=='string')return;
    try{
      if(typeof demoScheduleApi!=='function'||typeof demoSync!=='function'||typeof withDemoStateWrite!=='function')throw new Error('A Agenda local ainda não terminou de carregar.');
      if(typeof persistentAgendaMode!=='undefined'&&persistentAgendaMode)throw new Error('A demonstração abriu em modo de servidor. Abra a DEMO local.');
      let result;
      if(request.action==='init'){
        demoSync();
        result={config:{...demoScheduleApi('/api/schedule-config'),services:structuredClone(demoConfig.services)},catalog_revision:demoConfig.revision};
      }else if(request.action==='availability'){
        demoSync();
        const day=String(request.data?.day||'');
        const service=String(request.data?.service||'');
        if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!service)throw new Error('Escolha uma data e um serviço demonstrativo.');
        const params=new URLSearchParams({day,service});
        result=demoScheduleApi('/api/availability?'+params.toString());
      }else if(request.action==='create'){
        if(!request.data||typeof request.data!=='object')throw new Error('Dados de demonstração inválidos.');
        result=await withDemoStateWrite(token=>{
          demoSync();
          return demoScheduleApi('/api/appointments',request.data,token);
        });
      }else throw new Error('Ação da demonstração não reconhecida.');
      send(event,true,result);
    }catch(error){send(event,false,error)}
  });
})();