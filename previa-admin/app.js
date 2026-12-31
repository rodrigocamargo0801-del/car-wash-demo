'use strict';
(() => {
 const panels = [...document.querySelectorAll('[data-view-panel]')];
 const links = [...document.querySelectorAll('[data-view]')];
 const nav = [...document.querySelectorAll('.nav-list [data-view]')];
 const known = new Set(panels.map(panel => panel.id));
 const activeHash = () => location.hash.slice(1);
 function show(id, focus=false) {
   if (!known.has(id)) id='management';
   panels.forEach(panel => {
     const active=panel.id===id;
     panel.hidden=!active;
     panel.classList.toggle('is-visible',active);
   });
   nav.forEach(link => {
     const active=link.dataset.view===id;
     link.classList.toggle('is-active',active);
     if(active)link.setAttribute('aria-current','page');
     else link.removeAttribute('aria-current');
   });
   if(focus)document.querySelector('#main-content').focus({preventScroll:true});
 }
 // Native anchor links preserve hash navigation and browser Back/Forward.
 // No storage, login simulation, network requests or data mutation.
 links.forEach(link => link.addEventListener('click', () => {
   if (location.hash === link.getAttribute('href')) show(link.dataset.view,true);
 }));
 window.addEventListener('hashchange', () => {
   // Keep the skip link in the same view.
   if(activeHash()!=='main-content')show(activeHash(),true);
 });
 show(activeHash());
})();

(() => {
 const editors=[...document.querySelectorAll('[data-editor]')];
 const stages=['Em revisão','Concluído','Pendente'];
 const state=new Map(editors.map(el=>{
   const types=[...el.querySelector('[data-editor-type]').options].map(option=>option.value);
   return [el.dataset.editor,{types,next:2,records:[{id:1,type:types[0],status:stages[0],archived:false}],pending:null}];
 }));
 const history=[];
 const element=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el};
 const renderHistory=()=>{
   const list=document.getElementById('demo-history-list'),empty=document.getElementById('demo-history-empty');
   list.replaceChildren(...history.map(item=>element('li',item)));empty.hidden=history.length>0;
 };
 function actionButton(label,action,id){
   const button=element('button',label,'button button-quiet');
   button.type='button';button.dataset.action=action;button.dataset.recordId=String(id);return button;
 }
 function render(editor,model){
   const root=editor.querySelector('[data-record-list]');
   root.replaceChildren(...model.records.map(record=>{
     const row=element('article'),meta=element('div'),actions=element('div',undefined,'demo-report-actions');
     meta.append(element('strong','Item Demo '+String(record.id).padStart(2,'0')),element('p',record.type+' · '+(record.archived?'Arquivado':record.status)));
     if(!record.archived)actions.append(actionButton('Editar','edit',record.id),actionButton('Arquivar','archive',record.id));
     else actions.append(element('span','Preservado no histórico fictício','state state-due'));
     row.append(meta,actions);return row;
   }));
 }
 function close(editor,model){
   model.pending=null;editor.querySelector('[data-editor-controls]').hidden=true;
 }
 function begin(editor,model,action,id){
   if(model.pending)return;
   const record=model.records.find(row=>row.id===id);
   if(action!=='create'&&(!record||record.archived))return;
   if(action==='create'&&model.records.length>=20){editor.querySelector('[data-editor-message]').textContent='Limite demonstrativo de 20 itens atingido nesta área.';return;}
   model.pending={action,id};
   const controls=editor.querySelector('[data-editor-controls]'),type=editor.querySelector('[data-editor-type]'),status=editor.querySelector('[data-editor-status]');
   type.disabled=status.disabled=action==='archive';
   type.value=record?.type??model.types[0];status.value=record?.status??stages[0];
   editor.querySelector('[data-editor-note]').textContent=action==='archive'?'Confirmar arquivamento fictício? O item ficará no histórico, sem exclusão.':action==='edit'?'Escolha a revisão fictícia do item.':'Selecione um item fictício para cadastrar.';
   controls.hidden=false;
 }
 function confirm(editor,model){
   const p=model.pending;if(!p)return;
   const type=editor.querySelector('[data-editor-type]').value,status=editor.querySelector('[data-editor-status]').value;
   if(!model.types.includes(type)||!stages.includes(status))return;
   let record=model.records.find(row=>row.id===p.id),verb='',before=record?record.type+' / '+record.status:'';
   if(p.action==='create'){
     if(model.records.length>=20)return;
     record={id:model.next++,type,status,archived:false};model.records.push(record);verb='Cadastrado';
   }else if(record&&!record.archived&&p.action==='edit'){
     record.type=type;record.status=status;verb='Editado';
   }else if(record&&!record.archived&&p.action==='archive'){
     record.archived=true;verb='Arquivado';
   }
   if(!verb)return;
   const title=editor.closest('[data-view-panel]').querySelector('h2').textContent;
   history.push(title+' · Item Demo '+String(record.id).padStart(2,'0')+' · '+verb+' (simulação)'+(before?' · Antes: '+before:'')+' · Depois: '+record.type+' / '+(record.archived?'Arquivado':record.status));
   close(editor,model);render(editor,model);renderHistory();
   editor.querySelector('[data-editor-message]').textContent=verb+' nesta demonstração. Nenhuma gravação real.';
 }
 editors.forEach(editor=>{
   const model=state.get(editor.dataset.editor);render(editor,model);
   editor.addEventListener('click',event=>{
     const button=event.target.closest('button[data-action]');if(!button||!editor.contains(button))return;
     const action=button.dataset.action;
     if(action==='cancel'){close(editor,model);editor.querySelector('[data-editor-message]').textContent='Simulação cancelada; nenhuma alteração.';return;}
     if(action==='confirm'){confirm(editor,model);return;}
     if(['create','edit','archive'].includes(action))begin(editor,model,action,Number(button.dataset.recordId));
   });
 });
 document.getElementById('demo-print').addEventListener('click',()=>window.print());
})();

// Dedicated fictional workflows. No service or storage; reload resets all state.
(() => {
 const $=id=>document.getElementById(id);
 const option=(value,text)=>{const node=document.createElement('option');node.value=String(value);node.textContent=text;return node};
 const list=(id,items)=>$(id).replaceChildren(...items.map(text=>{const node=document.createElement('li');node.textContent=text;return node}));
 const set=(id,text)=>$(id).textContent=text;
 const on=(id,handler)=>$(id).addEventListener('click',handler);
 const departments=['Gestão geral','Financeiro','Contabilidade','Jurídico','Conformidade','Marketing','Publicidade e propaganda','Vendas','Operações e tecnologia','Agentes'];
 const reports=departments.map(area=>({area,versions:[],events:[]}));
 const current=()=>reports[Number($('report-area').value)];
 const selected=()=>current().versions[Number($('report-version').value)-1];
 function showReport(latest=true){
   const r=current(),previous=$('report-version').value;
   $('report-version').replaceChildren(...r.versions.map((v,i)=>option(i+1,'Versão '+(i+1)+' · '+v.status)));
   $('report-version').value=latest?String(r.versions.length):previous;
   const v=selected();
   set('report-content',v?v.body+' · '+v.status:'Nenhum relatório cadastrado nesta simulação.');
   $('report-create').disabled=r.versions.length>0;
   $('report-revise').disabled=!v||r.versions.length>=8;
   $('report-approve').disabled=!v||v!==r.versions.at(-1)||v.status==='Aprovado';
   $('report-download').disabled=!v;
   list('report-history',r.events);
 }
 $('report-area').replaceChildren(...departments.map((area,i)=>option(i,area)));
 $('report-area').value='0';
 $('report-area').addEventListener('change',()=>{set('report-message','');showReport()});
 $('report-version').addEventListener('change',()=>showReport(false));
 function addReport(create){
   const r=current();if(create?r.versions.length>0:(!r.versions.length||r.versions.length>=8))return;
   const n=r.versions.length+1;
   r.versions.push({body:'DEMONSTRAÇÃO — '+r.area+' — versão '+n+' — '+(n===1?'Entrega de exemplo para conferência.':'Revisão fictícia '+n+' do acompanhamento da área.'),status:'Em revisão'});
   r.events.push('Versão '+n+' '+(create?'cadastrada':'revisada')+' (fictícia)');showReport();set('report-message','Versão registrada somente na memória da página.');
 }
 on('report-create',()=>addReport(true));on('report-revise',()=>addReport(false));
 on('report-approve',()=>{const r=current(),v=selected();if(!v||v!==r.versions.at(-1)||v.status==='Aprovado')return;v.status='Aprovado';r.events.push('Versão '+r.versions.length+' aprovada (fictícia)');showReport();set('report-message','Aprovação somente demonstrativa.');});
 on('report-download',()=>{const v=selected();if(!v)return;const id=$('report-version').value,area=$('report-area').value;const url=URL.createObjectURL(new Blob([v.body+'\nStatus: '+v.status+'\nSomente dados fictícios.\n'],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='car-wash-demo-area-'+area+'-v'+id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);set('report-message','Arquivo de exemplo gerado localmente.');});
 showReport();
 const units=Array.from({length:10},(_,i)=>({name:'Unidade Demo '+String(i+1).padStart(2,'0'),status:i<8?'Ativa':'Em implantação'})),unitEvents=[];
 $('unit-select').replaceChildren(...units.map((u,i)=>option(i,u.name)));$('unit-select').value='0';
 function showUnit(){const u=units[Number($('unit-select').value)];set('unit-state',u.name+' · '+u.status+' (fictícia)');$('unit-suspend').disabled=u.status==='Suspensa';$('unit-reactivate').disabled=u.status!=='Suspensa';list('unit-history',unitEvents);}
 function unitChange(suspend){const u=units[Number($('unit-select').value)];if(suspend?u.status==='Suspensa':u.status!=='Suspensa')return;if(!confirm('Confirmar alteração somente demonstrativa?'))return;const before=u.status;if(suspend){u.prior=before;u.status='Suspensa'}else{u.status=u.prior;delete u.prior}unitEvents.push(u.name+': '+before+' → '+u.status+' (fictícia)');showUnit();set('unit-message','Situação demonstrativa atualizada. Nenhum acesso real alterado.')}
 $('unit-select').addEventListener('change',showUnit);on('unit-suspend',()=>unitChange(true));on('unit-reactivate',()=>unitChange(false));showUnit();
 const accounts=[{type:'A receber',amount:'200',archived:false},{type:'A receber',amount:'200',archived:false},{type:'A pagar',amount:'100',archived:false}],accountEvents=[];
 const account=()=>accounts[Number($('account-select').value)];
 function showAccount(index=Number($('account-select').value)||0){$('account-select').replaceChildren(...accounts.map((a,i)=>option(i,'Conta Demo '+String(i+1).padStart(2,'0')+(a.archived?' · Arquivada':''))));$('account-select').value=String(index);const a=account();$('account-type').value=a.type;$('account-amount').value=a.amount;set('account-state',a.type+' · R$ '+a.amount+',00 · '+(a.archived?'Arquivada':'Aberta')+' (fictícia)');$('account-edit').disabled=$('account-archive').disabled=a.archived;$('account-create').disabled=accounts.length>=20;list('account-history',accountEvents)}
 function accountChange(action){const a=account(),type=$('account-type').value,amount=$('account-amount').value;if(!['A receber','A pagar'].includes(type)||!['100','200','300'].includes(amount))return;if(action==='create'?accounts.length>=20:a.archived)return;if(!confirm('Confirmar registro somente demonstrativo?'))return;let i=Number($('account-select').value);const before=a.type+' R$ '+a.amount;if(action==='create'){accounts.push({type,amount,archived:false});i=accounts.length-1}else if(action==='edit'){a.type=type;a.amount=amount}else a.archived=true;accountEvents.push('Conta Demo '+String(i+1).padStart(2,'0')+' · '+(action==='create'?type+' R$ '+amount+' cadastrada':before+' → '+(action==='archive'?'Arquivada':type+' R$ '+amount))+' (fictícia)');showAccount(i);set('account-message','Ação somente na memória desta página.');}
 $('account-select').addEventListener('change',()=>showAccount());on('account-create',()=>accountChange('create'));on('account-edit',()=>accountChange('edit'));on('account-archive',()=>accountChange('archive'));showAccount();
})();
