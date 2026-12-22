/* Session-only, sanitized observations. No diagnosis, repair, retry or background monitoring. */
(function(root){
 'use strict';
 if(root.LaviaUseWatchdog)return;
 const labels=Object.freeze({
  save_failed:'Uma tentativa de salvar não foi confirmada. Confira o registro antes de repetir.',
  save_conflict:'Foi observado conflito de gravação. Reconsulte antes de alterar o registro.',
  ocr_failed:'Uma leitura de placa falhou. Confira a imagem e a placa manualmente.',
  ocr_timeout:'Uma leitura de placa excedeu o tempo esperado. O resultado não foi confirmado.',
  ocr_no_result:'Uma leitura de placa terminou sem resultado utilizável. Confira manualmente.',
  connection_offline:'O navegador indicou ausência de conexão. Isso não diagnostica serviços específicos.',
  connection_online:'O navegador indicou conexão disponível. Isso não comprova acesso ao servidor nem resolve falhas anteriores.',
  integration_failed:'Uma operação de integração observada não foi confirmada. Não há diagnóstico automático do serviço.'
 });
 const saveCodes=Object.freeze({failed:'save_failed',uncertain:'save_failed',write_failed:'save_failed',write_uncertain:'save_failed',intent_uncertain:'save_failed',read_unavailable:'save_failed',conflict:'save_conflict',revision_conflict:'save_conflict',revision_conflict_pending:'save_conflict'});
 const ocrCodes=Object.freeze({failed:'ocr_failed',timeout:'ocr_timeout',no_result:'ocr_no_result'});
 let rows=[],active=true,panel=null,list=null,summary=null,button=null;
 const snapshot=()=>rows.map(row=>({...row}));
 function render(){
  if(!panel?.isConnected)return;
  panel.hidden=false;list.hidden=rows.length===0;button.hidden=rows.length===0;
  if(!rows.length){list.replaceChildren();summary.textContent='Nenhuma ocorrência capturada nesta sessão. Isso não comprova ausência de falhas.';button.disabled=true;return;}
  const failures=rows.filter(row=>row.category!=='connection_online'),unread=failures.filter(row=>!row.acknowledged);
  summary.textContent=failures.length?`${failures.length} tipo(s) de ocorrência nesta sessão; ${unread.length} ainda sem ciência registrada. Nenhuma resolução foi comprovada.`:'Somente indicação do navegador registrada. Nenhuma saúde de serviço foi comprovada.';
  list.replaceChildren();
  for(const row of rows){const item=panel.ownerDocument.createElement('li');item.textContent=labels[row.category]+` Observações: ${row.count}.`+(row.category!=='connection_online'?(row.acknowledged?' Ciência registrada; ocorrência não resolvida.':' Aguardando sua conferência.'):'');list.append(item);}
  button.disabled=unread.length===0;
 }
 function record(category){
  if(arguments.length!==1||!active||typeof category!=='string'||!Object.hasOwn(labels,category))return false;
  let row=rows.find(item=>item.category===category);
  if(row){row.count=Math.min(999,row.count+1);row.acknowledged=false;}
  else{if(rows.length>=10)return false;rows.push({category,count:1,acknowledged:false});}
  render();return true;
 }
 function reset(){rows=[];render();}
 function acknowledge(){if(arguments.length||!active)return false;for(const row of rows)if(row.category!=='connection_online')row.acknowledged=true;render();return true;}
 function observeSave(code){if(arguments.length!==1||typeof code!=='string'||!Object.hasOwn(saveCodes,code))return false;return record(saveCodes[code]);}
 function observeOCR(status){if(arguments.length!==1||typeof status!=='string'||!Object.hasOwn(ocrCodes,status))return false;return record(ocrCodes[status]);}
 function observeConnection(online){if(arguments.length!==1||typeof online!=='boolean')return false;return record(online?'connection_online':'connection_offline');}
 function mount(doc=root.document){
  if(!doc||typeof doc.querySelector!=='function'||typeof doc.createElement!=='function')return false;
  if(panel?.isConnected)return true;
  const host=doc.querySelector('#app-main');if(!host||doc.querySelector('#use-watchdog'))return false;
  const el=(tag,text)=>{const node=doc.createElement(tag);if(text)node.textContent=text;return node;};
  panel=el('section');panel.id='use-watchdog';panel.className='use-watchdog';panel.setAttribute('style','border:1px solid var(--line,#ccd8dc);border-radius:12px;padding:12px 16px;margin:0 0 16px;background:var(--surface,#fff);color:var(--ink,#17252b);font-size:14px;overflow-wrap:anywhere');panel.setAttribute('aria-labelledby','use-watchdog-title');
  const title=el('h2','Conferências durante o uso');title.id='use-watchdog-title';
  const limits=el('p','Cobertura limitada: tentativas de salvar, leitura de placa e indicações do navegador observadas durante o uso. Não sincroniza dados nem testa integrações desconectadas. Sem IA, reparos ou reenvios. Não funciona com o aplicativo fechado.');
  summary=el('p');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');summary.setAttribute('aria-atomic','true');
  list=el('ul');list.setAttribute('aria-label','Ocorrências observadas nesta sessão');
  button=el('button','Registrar ciência — não resolve ocorrências');button.type='button';button.addEventListener('click',()=>acknowledge());
  panel.append(title,limits,summary,list,button);
  const header=host.querySelector(':scope > header');
  if(header&&header.nextSibling)host.insertBefore(panel,header.nextSibling);else host.append(panel);
  render();return true;
 }
 root.LaviaUseWatchdog=Object.freeze({record,snapshot,acknowledge,reset,mount,observeSave,observeOCR,observeConnection});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.LaviaUseWatchdog;
 if(typeof root.addEventListener==='function'){
  root.addEventListener('pagehide',()=>{active=false;reset();});
  root.addEventListener('pageshow',()=>{active=true;reset();});
 }
})(globalThis);
