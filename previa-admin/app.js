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
