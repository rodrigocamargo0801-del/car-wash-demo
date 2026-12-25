/* Car Wash DEMO: compacta exclusivamente o histórico lateral já projetado.
   Não consulta, grava ou agrega dados paralelos; mantém as ações oficiais. */
(() => {
 'use strict';
 const rootId='vehicle-history-access-results';
 const make=(tag,name,text)=>{const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;return e;};
 function enhance(){
  const results=document.getElementById(rootId);
  if(!results)return;
  for(const row of results.querySelectorAll(':scope > .vehicle-history-access-card[data-history-plate]')){
   if(row.querySelector(':scope > details.lot3-history-row'))continue;
   const heading=row.querySelector(':scope > h4');
   const customer=[...row.querySelectorAll(':scope > p')].find(p=>p.textContent.startsWith('Cliente vinculado:'));
   const count=[...row.querySelectorAll(':scope > p')].find(p=>/^\d+ de \d+ visita\(s\)/.test(p.textContent));
   const first=row.querySelector('.visit-timeline > .visit-item > strong');
   if(!heading||!customer||!count)continue;
   const date=first?.textContent.split(' · ').slice(1).join(' · ')||'';
   const details=make('details','lot3-history-row');
   const summary=make('summary','lot3-history-summary');
   summary.append(make('span','lot3-history-plate',heading.textContent.trim()),make('span','lot3-history-client',customer.textContent.replace(/^Cliente vinculado:\s*/,'').split(' · ID ')[0]),make('span','lot3-history-count',count.textContent),make('span','lot3-history-last','Última visita no período: '+(date||'Nenhuma visita registrada no período')));
   const body=make('div','lot3-history-body');
   while(row.firstChild)body.append(row.firstChild);
   details.append(summary,body);row.append(details);
  }
 }
 const style=make('style');style.textContent='#vehicle-history-access-results>.vehicle-history-access-card{padding:0;overflow:hidden} .lot3-history-summary{cursor:pointer;display:grid;grid-template-columns:minmax(125px,1fr) minmax(120px,1fr) minmax(112px,.8fr) minmax(140px,1fr);gap:10px;padding:14px;color:#17467c;background:#f7fbff;align-items:center;list-style:none;overflow-wrap:anywhere} .lot3-history-summary::-webkit-details-marker{display:none}.lot3-history-plate{font-weight:800}.lot3-history-last{font-size:.85rem}.lot3-history-last:after{content:" +";font-weight:800}.lot3-history-row[open] .lot3-history-last:after{content:" −"}.lot3-history-summary:focus-visible{outline:3px solid #0755b5;outline-offset:-3px}.lot3-history-body{padding:12px 14px;border-top:1px solid #dbe6ef}.lot3-history-row:not([open])>.lot3-history-body{display:none}@media(max-width:850px){.lot3-history-summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px}.lot3-history-client{font-size:.9rem}.lot3-history-body{padding:10px}} @media(max-width:380px){.lot3-history-summary{grid-template-columns:minmax(0,1fr);gap:5px}}';document.head.append(style);
 const observer=new MutationObserver(enhance);
 observer.observe(document.body,{childList:true,subtree:true});document.addEventListener("input",e=>{if(e.target.closest("#vehicle-history-access"))enhance()});enhance();
})();