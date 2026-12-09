/* Isolated plan draft only. Persistence is explicit and confined to the plan store. */
(function(root){
 'use strict';
 const emptyRaw=()=>({name:'',period:'',externa:'0',completa:'0',interna:'0'});
 function createDraftController(api){
  let state=api.initial(),raw=emptyRaw(),baseline=emptyRaw();
  return {
   read:()=>({state,raw:{...raw}}),
   dirty:()=>Object.keys(raw).some(key=>raw[key]!==baseline[key]),
   load(draft){state=api.validateDraft(draft);raw={name:state.name,period:state.period,...Object.fromEntries(state.items.map(x=>[x.id,String(x.quantity)]))};baseline={...raw};},
   input(key,value){if(state.phase!=='edit'||!Object.hasOwn(raw,key)||typeof value!=='string')return;raw={...raw,[key]:value};},
   action(type){
    if(type==='cancel'){state=api.initial();raw=emptyRaw();baseline=emptyRaw();return;}
    if(type==='edit'){state=api.transition(state,{type:'edit'});return;}
    if(type!=='review')throw Error('Ação inválida.');
    let draft=api.transition(api.initial(),{type:'name',value:raw.name});
    draft=api.transition(draft,{type:'period',value:raw.period});
    for(const item of api.catalog){const text=raw[item.id];if(!/^\d{1,3}$/.test(text))throw Error('Informe quantidades inteiras de 0 a 100; use zero para não incluir.');draft=api.transition(draft,{type:'quantity',id:item.id,value:Number(text)});}
    state=api.transition(draft,{type:'review'});
   }
  };
 }
 // PLAN_COMPARISON_HELPERS_START
 function comparePlanDraft(raw,result,api,formRevision,at=Date.now()){
  const keys=['name','period',...api.catalog.map(item=>item.id)];
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||keys.some(key=>typeof raw[key]!=='string')||!result||!['saved','empty','uncertain'].includes(result.status)||typeof result.intentPending!=='boolean'||!Number.isFinite(at)||at<=0||at>253402214400000)throw Error('invalid_comparison');
  if(formRevision!==null&&(!Number.isSafeInteger(formRevision)||formRevision<1))throw Error('invalid_form_reference');
  let document=null;
  if(result.document){
   const d=result.document,plan=api.validateDraft(d.draft);
   if(plan.phase!=='review'||!Number.isSafeInteger(d.revision)||d.revision<1||d.status!=='inactive'||d.price!==null||typeof d.saved_at!=='string'||!Number.isFinite(Date.parse(d.saved_at))||new Date(d.saved_at).toISOString()!==d.saved_at)throw Error('invalid_comparison');
   document=structuredClone({revision:d.revision,saved_at:d.saved_at,draft:plan});
  }
  if(result.status==='empty'&&(document||result.intentPending)||result.status==='saved'&&(!document||result.intentPending)||result.status==='uncertain'&&!result.intentPending)throw Error('invalid_comparison');
  const saved=document?{name:document.draft.name,period:document.draft.period,...Object.fromEntries(document.draft.items.map(item=>[item.id,String(item.quantity)]))}:null;
  const labels={name:'Nome fictício',period:'Periodicidade',...Object.fromEntries(api.catalog.map(item=>[item.id,item.name+' · quantidade']))};
  return {state:result.status,pending:result.intentPending,formRevision,at,document,rows:keys.map(key=>({key,label:labels[key],current:raw[key],saved:saved?saved[key]:null,different:saved?raw[key]!==saved[key]:null}))};
 }
 function planComparisonHtml(comparison){
  if(!comparison)return '';
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const head='<section data-plan-comparison class="overview-panel" aria-label="Comparação do plano em edição com documento salvo"><h3>Campos atuais × rascunho salvo</h3>';
  if(comparison.state==='error')return head+'<p role="status">Comparação não concluída ou desatualizada. Nenhum resultado anterior foi mantido. Seus campos e a referência do formulário foram preservados.</p></section><!-- PLAN_COMPARISON_CARD_END -->';
  const d=comparison.document,display=(key,value)=>value===null?'Sem documento para comparar':key==='period'?(Object.hasOwn({monthly:'Mensal',undefined:'A definir','':'Não escolhido'},value)?{monthly:'Mensal',undefined:'A definir','':'Não escolhido'}[value]:value):value||'Campo vazio';
  return head+'<p>Consulta pontual em '+escape(new Date(comparison.at).toISOString())+' (UTC), neste navegador e perfil. Não é leitura do servidor.</p><p>Referência do formulário: '+(comparison.formRevision===null?'nenhum documento carregado':comparison.formRevision)+' · Revisão salva consultada: '+(d?d.revision:'não disponível')+'.'+(d?' Salvo em '+escape(d.saved_at)+' (UTC).':'')+'</p>'+(comparison.pending?'<p role="status">Há tentativa pendente. O documento abaixo, se presente, não confirma que ela foi concluída. A comparação não reconcilia nem desbloqueia gravações.</p>':!d?'<p role="status">Nenhum documento salvo encontrado. Ausência não foi interpretada como valores vazios ou zero; não há diferenças determinadas.</p>':'<p role="status">'+comparison.rows.filter(row=>row.different).length+' de '+comparison.rows.length+' campo(s) com texto diferente.</p>')+'<div class="plan-comparison-fields">'+comparison.rows.map(row=>'<section><h4>'+escape(row.label)+'</h4><dl><dt>Campo atual</dt><dd>'+escape(display(row.key,row.current))+'</dd><dt>Documento salvo</dt><dd>'+escape(display(row.key,row.saved))+'</dd><dt>Comparação</dt><dd>'+(row.different===null?'Não determinada':row.different?'Diferente':'Mesmo texto')+'</dd></dl></section>').join('')+'</div><p>Comparação literal: espaços e formatos como 02 e 2 podem diferir. Não valida a edição, não considera campos salvos e não autoriza sobrescrever outra revisão. Nenhum campo, revisão, tentativa pendente ou documento foi alterado. Plano continua inativo e sem preço definido; sem adesão, cobrança ou consumo.</p></section><!-- PLAN_COMPARISON_CARD_END -->';
 }
 // PLAN_COMPARISON_HELPERS_END
 // PLAN_STORE_INIT_START
 let storePromise;
 function defaultStore(){
  if(storePromise)return storePromise;
  const owner=import('./lavia-plan-store.mjs').then(({createPlanStore})=>createPlanStore({storage:root.localStorage,requestLock:root.navigator?.locks?.request?((key,fn)=>root.navigator.locks.request(key,{mode:'exclusive'},fn)):undefined,validateDraft:root.LaviaPlanDraft.validateDraft})).catch(error=>{
   // Only initialization is released. No operation is retried; a later explicit action may initialize again.
   if(storePromise===owner)storePromise=undefined;
   throw error;
  });
  storePromise=owner;return owner;
 }
 // PLAN_STORE_INIT_END
 function mount(getStore=defaultStore){
  const content=document.querySelector('#content');if(!content||!root.LaviaPlanDraft)return;
  const controller=createDraftController(root.LaviaPlanDraft);let panel=null,error='',status='Nenhum rascunho carregado no formulário nesta sessão.',busy=false,generation=0,revision=null,savedDraft=null,pendingIntent=false,savedSummary=null,savedComparison=null,comparisonVersion=0;
  const confirmDiscard=()=>!controller.dirty()||root.confirm('Há alterações não salvas. Descartar as alterações do plano fictício? O rascunho já salvo não será apagado.');
  root.LaviaPlanDraftSession=Object.freeze({canLeave:()=>!busy&&confirmDiscard()});
  root.addEventListener('beforeunload',event=>{if(busy||controller.dirty()){event.preventDefault();event.returnValue='';}});
  function clearSession(){invalidatePlanComparison();savedSummary=null;generation++;controller.action('cancel');error='';status='Nenhum rascunho carregado no formulário nesta sessão.';revision=null;savedDraft=null;pendingIntent=false;busy=false;}
  const summaryEscape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function renderSavedSummary(){
   if(!savedSummary)return '';
   let body='<p>'+summaryEscape(savedSummary.message)+'</p>';
   if(savedSummary.document){const d=savedSummary.document,plan=d.draft;
    body+='<dl><dt>Nome salvo</dt><dd>'+summaryEscape(plan.name)+'</dd><dt>Período</dt><dd>'+({monthly:'Mensal',undefined:'A definir'}[plan.period]||'A definir')+'</dd><dt>Revisão consultada</dt><dd>'+d.revision+'</dd><dt>Salvo em (UTC)</dt><dd>'+summaryEscape(d.saved_at)+'</dd></dl><ul>'+plan.items.filter(item=>item.quantity>0).map(item=>'<li>'+summaryEscape(root.LaviaPlanDraft.catalog.find(service=>service.id===item.id).name)+': '+item.quantity+' unidade(s) por período</li>').join('')+'</ul>'+(plan.period==='undefined'?'<p>Duração do período ainda não estabelecida.</p>':'')+'<p>Plano inativo · preço não definido. Nenhuma venda, cobrança ou consumo foi realizado.</p>';
   }
   return '<section data-plan-saved-summary class="overview-panel" aria-label="Resumo do rascunho salvo"><h3>Resumo salvo · consulta pontual</h3>'+body+'<p>Fotografia da consulta neste navegador e perfil, não estado ao vivo nem dados do servidor. Use o botão de consulta novamente para atualizar. Seus campos e a revisão do formulário não foram alterados; esta consulta não os considera salvos nem autoriza uma gravação.</p></section>';
  }
  function draw(focus=false){
   if(!panel?.isConnected)return;
   const {state,raw}=controller.read();panel.innerHTML=root.LaviaPlanDraft.html(state)+'<div class="entry-actions"><button type="button" data-plan-action="save">Salvar rascunho DEMO neste navegador</button><button type="button" data-plan-action="read">Reconsultar rascunho salvo</button><button type="button" data-plan-action="inspect">Conferir tentativa sem substituir campos</button><button type="button" data-plan-action="summary">Consultar resumo salvo sem alterar campos</button><button type="button" data-plan-action="compare">Comparar campos atuais com rascunho salvo</button></div><p data-plan-store-status role="status" aria-live="polite"></p><p data-plan-error role="alert" aria-live="polite"></p>'+renderSavedSummary()+renderPlanComparison();
   for(const el of panel.querySelectorAll('[data-plan-field],[data-plan-quantity]'))el.value=raw[el.dataset.planField||el.dataset.planQuantity];
   panel.querySelector('[data-plan-error]').textContent=error;
   panel.querySelector('[data-plan-store-status]').textContent=status;
   for(const el of panel.querySelectorAll('input,select,button'))el.disabled=busy||(el.dataset.planAction==='save'&&(state.phase!=='review'||pendingIntent));
   const heading=panel.querySelector('#plan-draft-title');heading.tabIndex=-1;if(focus)heading.focus();
  }
  function sync(){
   if(!content.querySelector('.additional-services')){clearSession();panel=null;return;}
   if(panel?.isConnected)return;
   panel=document.createElement('div');panel.className='overview-panel plan-draft-panel';panel.dataset.planDraftPanel='';content.append(panel);draw();
  }
  const messages={revision_conflict:'O rascunho salvo mudou em outra aba. Reconsulte antes de salvar; suas alterações foram preservadas.',write_uncertain:'O resultado da gravação é incerto. Não repita o envio: reconsulte o rascunho salvo.',lock_unavailable:'Este navegador não oferece o bloqueio seguro exigido. Nenhuma gravação foi iniciada.'};
  async function storageAction(type){
   if(busy||type==='save'&&(pendingIntent||controller.read().state.phase!=='review'))return;
   if(type==='read'&&!confirmDiscard())return;
   const epoch=generation,snapshot=structuredClone(controller.read().state),expected=revision;
   const current=()=>epoch===generation&&Boolean(content.querySelector('.additional-services'));
   invalidatePlanComparison();savedSummary=null;busy=true;error='';status=type==='save'?'Conferindo e salvando somente o rascunho local…':'Reconsultando sem criar ou substituir documentos…';draw();
   try{
    const store=await getStore();if(!current())return;
    const result=type==='save'?await store.save({draft:snapshot,confirmed:true,expectedRevision:expected,isCurrent:current}):await store.reconcile({isCurrent:current});
    if(!current())return;
    if(['uncertain','uncertain_missing','uncertain_conflict'].includes(result.status)){/* WATCHDOG_HOOK_START */try{if(type==='save'&&typeof root.recordUseWatchdog==='function')root.recordUseWatchdog('save_failed');}catch{/* Observer only. */}/* WATCHDOG_HOOK_END */pendingIntent=true;error='A tentativa anterior ainda é incerta. Seus campos e os documentos existentes foram preservados; não salve novamente até a conferência.';status='Resultado não reconciliado; nenhuma confirmação de gravação.';return;}
    if(!['saved','reconciled','empty'].includes(result.status))throw Error('unexpected_store_status');
    pendingIntent=Boolean(result.intentPending);
    if(result.document){savedDraft=structuredClone(result.document.draft);revision=result.document.revision;controller.load(savedDraft);status=`Rascunho inativo reconsultado · revisão ${revision}. Salvo apenas neste navegador e perfil; não sincronizado com servidor.`;if(result.intentPending)status+=' Conferência técnica pendente: reconsulte antes de nova gravação.';}
    else{revision=null;savedDraft=null;controller.action('cancel');status='Nenhum rascunho salvo neste conjunto isolado. A reconsulta não cria dados.';}
   }catch(e){if(current()){/* WATCHDOG_HOOK_START */try{if(type==='save'&&typeof root.recordUseWatchdog==='function'){if(['revision_conflict','revision_conflict_pending'].includes(e.code))root.recordUseWatchdog('save_conflict');else if(['write_uncertain','intent_uncertain','pending_intent','revision_exhausted','read_unavailable','lock_unavailable'].includes(e.code))root.recordUseWatchdog('save_failed');}}catch{/* Observer never changes draft behavior. */}/* WATCHDOG_HOOK_END */if(['write_uncertain','intent_uncertain','pending_intent','revision_conflict_pending'].includes(e.code))pendingIntent=true;error=messages[e.code]||'Não foi possível confirmar o rascunho salvo. Seus campos foram preservados. Reconsulte; não force uma nova gravação.';status='Gravação não confirmada nesta ação.';}}
   finally{if(current()){busy=false;draw(true);}}
  }
  async function inspectAttempt(){
   if(busy)return;
   const epoch=generation,current=()=>epoch===generation&&Boolean(content.querySelector('.additional-services'));
   invalidatePlanComparison();savedSummary=null;busy=true;error='';status='Conferindo a tentativa local sem substituir seus campos…';draw();
   try{
    const store=await getStore();if(!current())return;
    const result=await store.reconcile({isCurrent:current});if(!current())return;
    if(!['reconciled','saved','empty','uncertain_missing','uncertain_conflict','uncertain'].includes(result.status))throw Error('unexpected_store_status');
    const revisionDiffers=(result.document?.revision??null)!==revision;
    pendingIntent=Boolean(result.intentPending)||revisionDiffers;
    if(result.status==='reconciled')status=result.intentPending?'A comparação inicial coincidiu, mas o encerramento da tentativa não foi confirmado; o estado pode ter mudado. Não foi desbloqueado; reconsulte ou solicite conferência.':'Documento corresponde à tentativa e o registro pendente foi removido. Nenhum documento foi regravado.';
    else if(result.status==='uncertain_missing')status='A tentativa permanece pendente e não há documento salvo correspondente. Nada foi recriado ou reenviado.';
    else if(result.status==='uncertain_conflict'||result.status==='uncertain')status='A tentativa continua incerta ou difere do documento salvo. Ambos foram preservados; nenhuma recuperação foi confirmada.';
    else status=result.status==='empty'?'Não há documento nem tentativa pendente neste conjunto. Nenhum dado foi criado.':'Não há tentativa pendente. O documento salvo foi consultado sem aplicá-lo ao formulário.';
    if(['uncertain_missing','uncertain_conflict','uncertain'].includes(result.status))pendingIntent=true;
    status+=' Seus campos e a referência anterior do formulário foram preservados. Esta conferência não considera suas alterações atuais como salvas.';
    if(revisionDiffers)status+=' A revisão do formulário difere da consulta; Salvar continua bloqueado. Use Reconsultar rascunho salvo para carregar explicitamente os dados, com confirmação se houver alterações.';
   }catch{if(current()){pendingIntent=true;error='Não foi possível concluir a conferência da tentativa. Seus campos e os registros existentes foram preservados; nenhuma recuperação foi confirmada.';status='Salvar bloqueado até uma reconsulta válida. Nenhum documento foi regravado.';}}
   finally{if(current()){busy=false;draw(true);}}
  }
  async function consultSavedSummary(){
   if(busy)return;
   const epoch=generation,current=()=>epoch===generation&&Boolean(content.querySelector('.additional-services'));
   invalidatePlanComparison();savedSummary=null;busy=true;draw();
   try{
    const store=await getStore();if(!current())return;
    const result=await store.readSnapshot({isCurrent:current});if(!current())return;
    if(!['saved','empty','uncertain'].includes(result.status)||typeof result.intentPending!=='boolean')throw Error('invalid_summary');
    let document=null;
    if(result.document){const d=result.document,plan=root.LaviaPlanDraft.validateDraft(d.draft);if(plan.phase!=='review'||!Number.isSafeInteger(d.revision)||d.revision<1||d.status!=='inactive'||d.price!==null||typeof d.saved_at!=='string'||!Number.isFinite(Date.parse(d.saved_at)))throw Error('invalid_summary');document=structuredClone({revision:d.revision,saved_at:d.saved_at,draft:plan});}
    if((result.status==='empty'&&(document||result.intentPending))||(result.status==='saved'&&(!document||result.intentPending))||(result.status==='uncertain'&&!result.intentPending))throw Error('invalid_summary');
    savedSummary={document,message:result.intentPending?'Há uma tentativa pendente. O documento abaixo, se presente, não confirma que essa tentativa foi concluída. Nenhum registro pendente foi removido.':document?'Documento salvo observado nesta consulta, separado dos campos em edição.':'Nenhum documento nem tentativa pendente foi encontrado nesta consulta. Nada foi criado.'};
   }catch{if(current())savedSummary={document:null,message:'Consulta não concluída. O resumo anterior foi ocultado; nenhum registro foi alterado. Não é possível confirmar o estado salvo.'};}
   finally{if(current()){busy=false;draw();}}
  }
  // PLAN_COMPARISON_MOUNT_START
  function invalidatePlanComparison(){comparisonVersion++;savedComparison=null;panel?.querySelector('[data-plan-comparison]')?.remove?.();}
  function renderPlanComparison(){return planComparisonHtml(savedComparison);}
  async function consultPlanComparison(){
   if(busy)return;
   invalidatePlanComparison();const epoch=generation,version=comparisonVersion,raw=controller.read().raw,formRevision=revision,ownerPanel=panel;
   const ownsUi=()=>epoch===generation&&panel===ownerPanel&&Boolean(panel?.isConnected)&&Boolean(content.querySelector('.additional-services'));
   const current=()=>ownsUi()&&comparisonVersion===version&&JSON.stringify(controller.read().raw)===JSON.stringify(raw);
   busy=true;draw();
   try{
    const store=await getStore();if(!current())return;
    const result=await store.readSnapshot({isCurrent:current});if(!current())return;
    savedComparison=comparePlanDraft(raw,result,root.LaviaPlanDraft,formRevision);
   }catch{if(current())savedComparison={state:'error'};}
   finally{if(epoch===generation){busy=false;draw();}}
  }
  root.addEventListener('storage',event=>{if(event.key===null||['car-wash-plan-draft-demo-v1-20261030','car-wash-plan-draft-demo-v1-20261030:intent-v1'].includes(event.key))invalidatePlanComparison();});
  // PLAN_COMPARISON_MOUNT_END
  content.addEventListener('input',event=>{const el=event.target;if(busy||!panel?.isConnected||!panel.contains(el))return;const key=el.dataset.planField||el.dataset.planQuantity;if(key){controller.input(key,el.value);invalidatePlanComparison();}});
  content.addEventListener('change',event=>{const el=event.target;if(busy||!panel?.isConnected||!panel.contains(el))return;const key=el.dataset.planField||el.dataset.planQuantity;if(key){controller.input(key,el.value);invalidatePlanComparison();}});
  content.addEventListener('click',event=>{const button=event.target.closest('[data-plan-action]');if(busy||!button||!panel?.isConnected||!panel.contains(button))return;
   const type=button.dataset.planAction;if(type==='compare'){void consultPlanComparison();return;}if(type==='summary'){void consultSavedSummary();return;}if(type==='inspect'){void inspectAttempt();return;}if(type==='save'||type==='read'){void storageAction(type);return;}
   if(type==='cancel'&&!confirmDiscard())return;
   try{invalidatePlanComparison();if(type==='cancel'&&savedDraft)controller.load(savedDraft);else controller.action(type);error='';draw(true);}catch(e){error=e.message;const output=panel.querySelector('[data-plan-error]');output.textContent=error;output.tabIndex=-1;output.focus();}
  });
  new MutationObserver(sync).observe(content,{childList:true,subtree:true});
  root.addEventListener('pagehide',clearSession);
  root.addEventListener('pageshow',event=>{if(event.persisted){clearSession();if(panel?.isConnected)draw();else sync();}});
  sync();
 }
 root.LaviaPlanDraftUI=Object.freeze({createDraftController,mount,comparePlanDraft,planComparisonHtml});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.LaviaPlanDraftUI;
 if(!root.document)return;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>mount(),{once:true});else mount();
})(globalThis);
