/* Operação DEMO: atalhos existentes da agenda e cancelamento auditável antes do início. */
(function(root){
'use strict';
const d=s=>document.querySelector(s),allowed=()=>typeof sessionAuthenticated!=='undefined'&&sessionAuthenticated&&!persistentAgendaMode&&new URLSearchParams(location.search).get('modo')!=='sql'&&!d('#login')?.open;
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_.~-]{1,128}$/.test(id)&&!['.','..'].includes(id);
function section(o){
 if(!o)return '';
 if(o.status==='cancelada'){
   let when='Data não registrada';try{if(typeof o.cancelled_at==='string'&&Number.isFinite(Date.parse(o.cancelled_at)))when=unitTimestamp(o.cancelled_at);}catch{}
   return '<section class="cw-cancel-record" aria-label="Histórico do cancelamento"><h3>OS cancelada · antes do início</h3><p>'+esc(when)+'</p><p><strong>Motivo:</strong> '+esc(o.cancellation_reason||'Motivo não registrado')+'</p>'+(o.cancelled_bay!=null?'<p>Box '+esc(String(o.cancelled_bay))+' liberado sem iniciar serviço.</p>':'')+'<p>Cadastro, fotos, preço combinado e eventos preservados. Nenhum recebimento, entrega ou nova ordem foi registrado.</p></section>';
 }
 if(o.status!=='aguardando'||!allowed())return '';
 if(!canCancelOrderBeforeStart(o))return '<p class="cw-cancel-record">Para cancelar a OS antes da lavagem, confira o pagamento, a chave e as ocorrências. O cancelamento depois de iniciado requer política própria.</p>';
 return '<details class="cw-cancel-record"><summary>Cancelar OS antes do início</summary><p>'+(o.bay!=null?'O Box '+esc(String(o.bay))+' será liberado sem iniciar o serviço.':'O veículo sai da fila.')+' A ordem, fotos e motivo continuam no histórico. Se vinculada a uma reserva recebida, ela também fica cancelada, sem apagar o vínculo. Nenhum estorno será feito.</p><form id="cw-cancel-order" data-id="'+esc(o.id)+'" data-revision="'+o.revision+'" data-epoch="'+sessionEpoch+'"><label>Motivo obrigatório<textarea name="reason" required maxlength="500" rows="3"></textarea></label><label class="check"><input type="checkbox" name="confirmed" required> Confirmo que o serviço não começou, não houve pagamento e não temos chave retida.</label><button type="submit" class="cw-cancel-submit">Registrar cancelamento</button><p role="status" aria-live="polite" class="cw-cancel-feedback"></p></form></details>';
}
root.CarWashOrderCancellation=Object.freeze({section});
function agendaActions(){
 if(!allowed()||view!=='agenda'||document.body.dataset.agendaDayLayout!=='on')return;
 const options=d('.agenda-day-tabs');if(options){
  const selected=d('#agenda-status')?.value, day=d('#agenda-day')?.value;
  for(const [value,label] of [['cancelled','Cancelados'],['no_show','Faltas']]){
   if(options.querySelector('[data-agenda-day-filter="'+value+'"]'))continue;
   const btn=document.createElement('button');btn.type='button';btn.dataset.agendaDayFilter=value;btn.id='agenda-day-tab-'+value;btn.setAttribute('aria-pressed',String(selected===value));btn.textContent=label+' · '+appointments.filter(a=>a.local_day===day&&a.status===value).length;options.append(btn);
  }
 }
 const create=d('#agenda-tools>[data-new-booking]');if(create)create.textContent='＋ Cadastrar agendamento';
 for(const row of document.querySelectorAll('.agenda-day-row')){
  if(row.querySelector('.cw-agenda-actionbar'))continue;
  const details=row.querySelector('.agenda-day-row-details'),id=details?.dataset.bookingKey;
  if(!validId(id))continue;
  const matches=appointments.filter(a=>a&&a.id===id),item=matches.length===1?matches[0]:null;
  if(!item||!['scheduled','confirmed'].includes(item.status)||item.order_id)continue;
  const actions=details.querySelector('.booking-card .actions');if(!actions)continue;
  const bar=document.createElement('div');bar.className='cw-agenda-actionbar';bar.setAttribute('aria-label','Ações desta reserva');
  // Move original controls; preserve their exact attributes, handlers and booking identity.
  for(const selector of ['[data-booking-confirm]','[data-booking-receive]','[data-booking-reschedule]']){
   const b=actions.querySelector(selector);if(b){if(b.hasAttribute('data-booking-reschedule'))b.textContent='Editar horário';bar.append(b);}
  }
  const cancel=document.createElement('button');cancel.type='button';cancel.className='cw-cancel-submit';cancel.dataset.cwAgendaCancel=id;cancel.dataset.revision=String(item.revision);cancel.dataset.epoch=String(sessionEpoch);cancel.textContent='Cancelar reserva';bar.append(cancel);
  details.before(bar);const summary=details.querySelector('summary');if(summary)summary.textContent='Mais dados da reserva';
 }
}
document.addEventListener('click',event=>{
 const btn=event.target.closest?.('button[data-cw-agenda-cancel]');if(!btn||!allowed()||view!=='agenda'||document.querySelector('dialog[open]')||String(sessionEpoch)!==btn.dataset.epoch)return;
 const id=btn.dataset.cwAgendaCancel,rows=appointments.filter(a=>a&&a.id===id);if(!validId(id)||rows.length!==1||String(rows[0].revision)!==btn.dataset.revision||!['scheduled','confirmed'].includes(rows[0].status)||rows[0].order_id){toast('A reserva mudou. Atualize a agenda antes de cancelar.');return;}
 showBooking(id);
 const native=[...document.querySelectorAll('#booking-detail[open] button[data-booking-action="cancel"]')].find(b=>b.dataset.bookingId===id);
 if(native)native.click(); // invokes native reason form and native CAS; no direct mutation.
});
document.addEventListener('submit',async event=>{
 const form=event.target;if(form?.id!=='cw-cancel-order')return;event.preventDefault();
 const status=form.querySelector('.cw-cancel-feedback'),id=form.dataset.id,order=orders.find(o=>o.id===id),epoch=sessionEpoch;
 const current=()=>allowed()&&epoch===sessionEpoch&&currentId===id&&d('#detail')?.open&&form.isConnected;
 if(!current()||!validId(id)||orders.filter(o=>o.id===id).length!==1||String(epoch)!==form.dataset.epoch||String(order?.revision)!==form.dataset.revision||!canCancelOrderBeforeStart(order)){status.textContent='OS alterada ou indisponível. Atualize a ficha.';return;}
 const reason=form.elements.reason.value.trim();if(!reason||reason.length>500||!form.elements.confirmed.checked){status.textContent='Informe o motivo e confirme expressamente o cancelamento.';return;}
 if(typeof captureDetailDrafts==='function'&&captureDetailDrafts({action:'cancel_order'}).length){status.textContent='Há campos não salvos. Salve-os ou volte aos valores registrados antes de cancelar.';return;}
 if(form.dataset.busy==='true')return;form.dataset.busy='true';
 try{const ok=await mutate(id,{action:'cancel_order',reason,confirmed:true},{isCurrent:current});if(!ok&&current())status.textContent='Não foi possível cancelar. Confira o aviso e os dados da OS.';}
 finally{delete form.dataset.busy;}
});
let previous=root.CarWashAgendaDay;
if(previous)root.CarWashAgendaDay=Object.freeze({...previous,present(...args){const ret=previous.present(...args);agendaActions();return ret;}});
const style=document.createElement('style');style.id='cw-operational-actions-r1-style';style.textContent='.cw-agenda-actionbar{grid-column:1/-1;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0;padding:5px 0}.cw-agenda-actionbar button{font-size:12px;min-height:38px;padding:6px 9px;white-space:normal}.cw-cancel-submit{border:1px solid #d5a9a6;background:#fff;color:#a12626!important;font-weight:700}.cw-cancel-submit:hover{background:#fff1f0!important}.cw-cancel-record{border:1px solid #ead0cc;background:#fff8f7;color:#653230;margin:12px 0;padding:12px;border-radius:9px;overflow-wrap:anywhere}.cw-cancel-record summary{cursor:pointer;font-weight:700;min-height:32px}.cw-cancel-record h3{margin:0 0 6px}.cw-cancel-record form{display:grid;gap:8px}.cw-cancel-record textarea{width:100%;max-width:100%}.cw-cancel-record form button{min-height:44px;justify-self:start}.status-cancelada{background:#fbe8e4!important;color:#8c2721!important}.cw-agenda-actionbar .primary{background:#0755b5;color:white}.cw-agenda-actionbar .cw-cancel-submit{margin-left:auto}@media(max-width:600px){.cw-agenda-actionbar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.cw-agenda-actionbar button{min-height:44px}.cw-agenda-actionbar .cw-cancel-submit{margin-left:0}}';
document.head.append(style);
agendaActions();
})(globalThis);
