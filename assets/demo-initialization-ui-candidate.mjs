import {createDemoInitializer} from './demo-initialization-candidate.mjs';
import {createDemoWriteCoordinator} from './demo-write-coordinator-candidate.mjs';
// Local candidate only. No migration and no access to previous dataset keys.
const key=demoStateKey;
const requestLock=typeof navigator.locks?.request==='function'?(name,job)=>navigator.locks.request('car-wash-demo-document:'+name,{mode:'exclusive'},job):undefined;
demoWriteCoordinator=createDemoWriteCoordinator({key,storage:localStorage,requestLock,getEpoch:()=>sessionEpoch,requireInitialized:true});
api=demoWriteCoordinator.wrapApi(api);
const saveOffer=demoWriteCoordinator.wrapOffer(saveSimulatedOfferLink,simulatedOfferCurrent,(error,owner)=>{if(owner===simulatedOfferReview){simulatedOfferMessage=error.message;render();}});
saveSimulatedOfferLink=(owner=simulatedOfferReview)=>saveOffer(owner);
const panel=document.createElement('section');panel.className='notice';panel.id='isolated-demo-initialization';
panel.innerHTML='<h2>DEMO local de teste</h2><p>Candidata isolada. Os exemplos ficam somente neste navegador e perfil; não são sincronizados com servidor ou outros aparelhos. Dados anteriores não serão importados, apagados ou substituídos.</p><p>Salvar prepara o cenário histórico de ontem com IDs fictícios existentes: 7 contatos, 8 atendimentos e 6 reservas. Horários, valores e entregas são simulações, não operações realizadas. Depois de salvo, as datas ficam fixas.</p><label class="check"><input id="initialize-demo-confirm" type="checkbox"> Confirmo salvar estes exemplos fictícios apenas neste conjunto isolado.</label><button id="initialize-demo-save" type="button">Salvar exemplos neste navegador</button> <button id="initialize-demo-read" type="button">Reconsultar exemplos salvos</button><p id="initialize-demo-status" role="status" aria-live="polite">Nenhuma gravação foi solicitada. A leitura inicial não cria documento.</p>';
document.querySelector('#app-main').prepend(panel);
// Remove navigation affordances to other demo datasets/remote pilot in this local candidate.
document.querySelector('#persistent-entry-open')?.setAttribute('disabled','');
document.querySelectorAll('.demo-stock-label a').forEach(a=>a.hidden=true);
const confirm=panel.querySelector('#initialize-demo-confirm'),save=panel.querySelector('#initialize-demo-save'),read=panel.querySelector('#initialize-demo-read'),status=panel.querySelector('#initialize-demo-status');
let busy=false;
const show=async document=>{applyDemoState(document);await loadConfig();await refresh();};
const makeInitializer=()=>createDemoInitializer({key,storage:localStorage,withExclusiveLock:requestLock,validateStored:value=>{const current=readDemoState();if(!current||JSON.stringify(current)!==JSON.stringify(value))throw Error('Documento alterado ou inválido; preservado sem substituição.');}});
const message=error=>({explicit_confirmation_required:'Marque a confirmação antes de salvar.',uncertain_missing_document:'Tentativa anterior incerta sem documento confirmado. Ela foi preservada; não repita a gravação.',uncertain_conflict_preserved:'Documento e tentativa diferem. Ambos foram preservados para revisão.',write_uncertain_reconsult_required:'Resultado da gravação incerto. Use Reconsultar; não crie outra tentativa.',intent_uncertain_no_document_write:'Não foi possível confirmar a preservação da tentativa. Nenhum documento foi enviado para gravação.',invalid_existing_document:'Documento inválido preservado. Não será sobrescrito.',invalid_existing_intent:'Tentativa anterior inválida preservada. Não será descartada.',future_or_invalid_event:'Exemplos com datas inválidas não foram salvos.'}[error.message]||'Não foi possível confirmar esta etapa. Os dados existentes foram preservados; solicite conferência.');
save.addEventListener('click',async()=>{
 if(busy)return;busy=true;save.disabled=true;read.disabled=true;const epoch=sessionEpoch;
 try{
  if(!requestLock)throw Error('safe_storage_contract_required');
  if(!confirm.checked)throw Error('explicit_confirmation_required');
  const snapshot=structuredClone(buildPreviewScenario(Date.now()-86400000));
  // Capture the session before waiting; a changed session cannot initialize.
  const init=createDemoInitializer({key,storage:localStorage,withExclusiveLock:(name,job)=>requestLock(name,()=>{if(epoch!==sessionEpoch)throw Error('stale_session');return job();}),validateStored:value=>{const current=readDemoState();if(!current||JSON.stringify(current)!==JSON.stringify(value))throw Error('invalid_existing_document');}});
  const result=await init.initialize({snapshot,confirmed:true});
  await show(result.document);
  status.textContent=(result.status==='saved'?'Exemplos salvos e reconsultados. ':result.status==='recovered'?'Gravação anterior encontrada e reconsultada; não foi repetida. ':'Documento existente reconsultado; nenhum exemplo foi duplicado. ')+`Revisão ${result.document.revision} · ${result.document.contacts.length} contatos · ${result.document.orders.length} atendimentos · ${result.document.schedule.appointments.length} reservas. Somente neste navegador.`+(result.journalRetained?' A tentativa ainda está preservada; novas alterações ficam bloqueadas até conferência.':'');
 }catch(error){status.textContent=message(error)}finally{busy=false;save.disabled=!requestLock;read.disabled=false;}
});
read.addEventListener('click',async()=>{
 if(busy)return;busy=true;read.disabled=true;save.disabled=true;
 try{const result=requestLock?await makeInitializer().reconcile():{document:readDemoState()};const document=result.document;if(!document){status.textContent='Nenhum documento salvo neste conjunto isolado. A reconsulta não grava nem recria dados.';return;}await show(document);status.textContent=`Documento salvo reconsultado: revisão ${document.revision}, ${document.contacts.length} contatos, ${document.orders.length} atendimentos. Nenhum documento foi gravado. Conferência da tentativa local concluída; quando houver incerteza, ela permanecerá preservada.`;}
 catch(error){status.textContent=message(error)}finally{busy=false;read.disabled=false;save.disabled=!requestLock;}
});
if(!requestLock){save.disabled=true;status.textContent='Gravações bloqueadas: este navegador não oferece o bloqueio seguro necessário. Consultas permanecem disponíveis.';}
