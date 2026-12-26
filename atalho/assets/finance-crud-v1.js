/* Financeiro DEMO: correções explícitas, sem cobrança ou estorno bancário. */
(function(root){
'use strict';
const methods=['pix','cartao','dinheiro'],categories=['produtos','agua_energia','manutencao','equipe','aluguel','outros'];
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(id);
const text=(v,label,max=500,required=true)=>demoCashText(v,label,max,required);
const plain=(row)=>row&&typeof row==='object'&&!Array.isArray(row);
const revisions=(item,data)=>{if(!Number.isSafeInteger(data.expected_revision)||data.expected_revision!==item.revision||data.expected_amount!==item.amount)throw Error('O lançamento mudou. Atualize a lista.');};
const history=(o)=>{const h=o.payment_reversals??[];if(!Array.isArray(h)||h.some(e=>!plain(e)||!validId(e.request_id)||!methods.includes(e.method)||!Number.isSafeInteger(e.amount)||e.amount!==o.amount||typeof e.paid_at!=='string'||!Number.isFinite(Date.parse(e.paid_at))||typeof e.void_at!=='string'||!Number.isFinite(Date.parse(e.void_at))||typeof e.reason!=='string'||!e.reason.trim())||new Set(h.map(e=>e.request_id)).size!==h.length)throw Error('Histórico de recebimento inválido. Preserve os registros.');return h;};
root.financeCanReRegister=o=>{try{return !o.payment&&history(o).length>0;}catch{return false;}};
root.financeVoidReplay=(o,data)=>{
 if(data.action!=='payment_void')return false;const h=history(o).find(e=>e.request_id===data.request_id);
 if(!h)return false;if(h.reason!==text(data.reason,'Motivo')||h.before_revision!==data.expected_revision||h.amount!==data.expected_amount||h.order_status!==data.expected_status)throw Error('Identificador de correção já utilizado com outros dados.');return true;
};
root.financeApplyPaymentVoid=(o,data,at)=>{
 if(!financeDemoReady())throw Error('Entre novamente na DEMO.');
 revisions(o,data);
 if(data.expected_status!==o.status||!validId(data.request_id)||!methods.includes(o.payment)||typeof o.paid_at!=='string'||!Number.isFinite(Date.parse(o.paid_at)))throw Error('Recebimento indisponível. Confira a OS.');
 const reason=text(data.reason,'Motivo'),h=history(o);
 if(o.receipt)validateDemoReceipt(o.receipt);
 const snapshot={request_id:data.request_id,method:o.payment,amount:o.amount,paid_at:o.paid_at,receipt:o.receipt?structuredClone(o.receipt):null,void_at:at,reason,before_revision:o.revision,order_status:o.status};
 o.payment_reversals=[...h,snapshot];o.payment='';o.paid_at=null;delete o.receipt;
 return 'Recebimento anulado sem estorno bancário: '+reason;
};
root.financePaymentHistoryHtml=o=>{
 let h;try{h=history(o);}catch{return '<p role="status">Histórico de recebimentos inconsistente. Consulte os registros.</p>';}
 if(!h.length)return '';return '<details class="finance-correction-history"><summary>Recebimentos anulados ('+h.length+')</summary>'+h.map((e,i)=>'<div><strong>'+esc(money(e.amount))+' · '+esc(paymentMethods[e.method])+'</strong><p>Registro: '+esc(unitTimestamp(e.paid_at))+'</p><p>Anulado: '+esc(unitTimestamp(e.void_at))+' · Motivo: '+esc(e.reason)+'</p>'+(e.receipt?'<button type="button" data-finance-history-receipt="'+esc(o.id)+'" data-reversal-index="'+i+'">Baixar comprovante original</button>':'')+'</div>').join('')+'</details>';
};
const cleanExpense=data=>{const clean={day:demoCashDay(data.day),description:text(data.description,'Descrição',200),category:data.category,amount:demoCashAmount(data.amount,'Valor',1),method:data.method,notes:text(data.notes||'','Observações',1000,false)};if(clean.day>unitToday()||!categories.includes(clean.category)||!methods.includes(clean.method))throw Error('Confira data, categoria e método; não registre despesa futura como paga.');return clean;};
const cleanMovement=data=>{const clean={day:demoCashDay(data.day),kind:data.kind,amount:demoCashAmount(data.amount,'Valor',1),reason:text(data.movement_reason,'Motivo da movimentação')};if(clean.day>unitToday()||!['supply','withdrawal'].includes(clean.kind))throw Error('Confira a data e o tipo de movimento.');return clean;};
const corrected=(next,item,data,at,kind)=>{
 if(!financeDemoReady())throw Error('Entre novamente na DEMO.');
 const ledger=kind==='expense'?next.expenses:next.movements,clean=kind==='expense'?cleanExpense(data):cleanMovement(data),reason=text(data.reason,'Motivo da correção');
 if(!validId(data.replacement_id)||data.replacement_id===item.id)throw Error('Identificador de correção inválido.');
 if(kind==='expense'&&item.payable_id)throw Error('Anule a baixa em Contas a pagar. Não modifique despesas vinculadas.');
 const receipt=kind==='expense'&&data.receipt!==undefined?validateDemoReceipt(data.receipt):null;
 const digest=JSON.stringify({source:item.id,clean,reason,receipt:receipt?{mime:receipt.mime,size:receipt.size}:null});
 const prior=ledger.find(e=>e.id===data.replacement_id);
 if(prior){if(item.status==='void'&&item.corrected_by===prior.id&&prior.corrects_id===item.id&&prior.correction_hash===digest&&prior.receipt?.content===receipt?.content&&item.revision===data.expected_revision+1)return prior;throw Error('Identificador de correção já usado.');}
 revisions(item,data);if(item.status!=='active')throw Error('Somente registros ativos podem ser corrigidos.');
 const replacement={...clean,id:data.replacement_id,created:at,status:'active',revision:0,void_reason:null,void_at:null,request_hash:JSON.stringify(clean),corrects_id:item.id,correction_reason:reason,correction_hash:digest};
 if(receipt)replacement.receipt={...receipt,created_at:at};
 Object.assign(item,{status:'void',void_reason:reason,void_at:at,revision:item.revision+1,corrected_by:replacement.id});
 ledger.push(replacement);return replacement;
};
root.financeApplyCorrection=corrected;
root.financeApplyClosingVoid=(next,id,data,at)=>{
 const item=next.closings.find(c=>c.id===id);if(!item)throw Error('Conferência não encontrada.');
 if(!financeDemoReady())throw Error('Entre novamente na DEMO.');
 const revision=item.revision??0,reason=text(data.reason,'Motivo');
 if(item.status==='void'&&item.void_reason===reason&&revision===data.expected_revision+1&&data.expected_day===item.day)return item;
 if(item.status==='void'||data.expected_day!==item.day||!Number.isSafeInteger(data.expected_revision)||revision!==data.expected_revision)throw Error('Conferência alterada. Atualize a lista.');
 Object.assign(item,{status:'void',void_reason:reason,void_at:at,revision:revision+1});return item;
};
root.financeCorrectionLinkHtml=item=>(item.corrects_id?'<p>Corrige o registro anterior · Motivo: '+esc(item.correction_reason||'Não informado')+'</p>':'')+(item.corrected_by?'<p>Substituído por novo lançamento; original preservado.</p>':'');
const amount=v=>(v/100).toFixed(2).replace('.',',');
const select=(name,opts,value)=>'<select name="'+name+'">'+opts.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===value?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
const expectedView=action=>({payment_void:'payments',expense_correct:'expenses',movement_correct:'cash',closing_void:'cash'}[action]);
function openCorrection(action,id){
 if(!financeDemoReady()||view!=='finance'||financeTab!==expectedView(action))return;
 if(financeTab==='cash'&&!canLeaveCash())return;
 let item;
 if(action==='payment_void')item=orders.find(o=>o.id===id&&o.payment);
 if(action==='expense_correct')item=expenses.find(o=>o.id===id&&o.status==='active'&&!o.payable_id);
 if(action==='movement_correct')item=cashSummary?.movements.find(o=>o.id===id&&o.status==='active');
 if(action==='closing_void')item=cashSummary?.history.find(o=>o.id===id&&o.status!=='void');
 if(!item){toast('Atualize os registros antes de corrigir.');return;}
 const d=document.querySelector('#finance-correction-dialog')||document.body.appendChild(document.createElement('dialog'));if(d.open)return;d.id='finance-correction-dialog';
 const title={payment_void:'Anular recebimento',expense_correct:'Corrigir despesa paga',movement_correct:'Corrigir movimento de caixa',closing_void:'Anular conferência de caixa'}[action];d.setAttribute('aria-label',title);
 let fields='';
 if(action==='expense_correct')fields='<label>Descrição correta<input name="description" required maxlength="200" value="'+esc(item.description)+'"></label><div class="form-grid"><label>Valor pago (R$)<input name="amount" required inputmode="decimal" value="'+amount(item.amount)+'"></label><label>Data do pagamento<input name="day" type="date" required value="'+esc(item.day)+'" max="'+esc(unitToday())+'"></label><label>Categoria'+select('category',categories.map(k=>[k,expenseCategories[k]]),item.category)+'</label><label>Pago com'+select('method',Object.entries(paymentMethods),item.method)+'</label></div><label>Observações<textarea name="notes" maxlength="1000">'+esc(item.notes||'')+'</textarea></label>'+financeReceiptField();
 if(action==='movement_correct')fields='<div class="form-grid"><label>Valor correto (R$)<input name="amount" required inputmode="decimal" value="'+amount(item.amount)+'"></label><label>Data<input name="day" type="date" required max="'+esc(unitToday())+'" value="'+esc(item.day)+'"></label><label>Tipo'+select('kind',[['supply','Entrada de troco'],['withdrawal','Retirada de dinheiro']],item.kind)+'</label></div><label>Motivo da movimentação<textarea name="movement_reason" required maxlength="500">'+esc(item.reason)+'</textarea></label>';
 const description=action==='payment_void'?item.plate+' · '+money(item.amount):action==='closing_void'?formatBusinessDay(item.day)+' · Diferença '+money(item.difference):action==='expense_correct'?item.description+' · '+money(item.amount):money(item.amount);
 const note=action==='payment_void'?'Anula apenas o registro; nenhum pagamento será estornado. O valor acordado da OS não será alterado e a entrega, se realizada, permanece concluída. Depois registre o recebimento correto quando confirmado.':action==='closing_void'?'A conferência fica no histórico, marcada como anulada. Registre nova conferência com os dados corretos.':'Anula o lançamento anterior e registra a correção em uma única operação. O original e seu comprovante continuam disponíveis no histórico; nenhuma movimentação bancária será feita.';
 d.innerHTML='<form id="finance-correction-form"><div class="modal-head"><h2>'+title+'</h2><button class="close" type="button" aria-label="Fechar">×</button></div><p>'+esc(description)+'</p><p>'+esc(note)+'</p>'+fields+'<label>Motivo da correção / anulação<textarea name="reason" required maxlength="500"></textarea></label><p class="error" role="status"></p><button type="submit" class="primary">'+(action.endsWith('_void')?'Confirmar anulação':'Registrar correção')+'</button></form>';
 const form=d.querySelector('form');Object.assign(form.dataset,{action,id,revision:String(item.revision??0),amount:String(item.amount??0),status:item.status||'',day:item.day||'',replacementId:newRecordId(),epoch:String(sessionEpoch)});d.showModal();
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.financeCorrect){openCorrection(b.dataset.financeCorrect,b.dataset.financeId);return;}
 if(!b.dataset.financeHistoryReceipt||!financeDemoReady())return;
 const epoch=sessionEpoch;try{const list=await api('/api/orders');if(epoch!==sessionEpoch||!financeDemoReady())return;const item=list.find(o=>o.id===b.dataset.financeHistoryReceipt),i=Number(b.dataset.reversalIndex);if(!item||!Number.isSafeInteger(i)||i<0)throw Error('Histórico não localizado.');const r=validateDemoReceipt(history(item)[i]?.receipt),bytes=Uint8Array.from(atob(r.content),c=>c.charCodeAt(0)),ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}[r.mime],url=URL.createObjectURL(new Blob([bytes],{type:r.mime}));const a=document.body.appendChild(document.createElement('a'));a.href=url;a.download='comprovante-anulado-'+String(item.id).replace(/[^A-Za-z0-9_-]/g,'_')+'-'+(i+1)+'.'+ext;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
 }catch(err){toast(err.message);}
});
document.addEventListener('submit',async e=>{
 const form=e.target;if(form.id!=='finance-correction-form')return;e.preventDefault();
 const action=form.dataset.action,id=form.dataset.id,epoch=Number(form.dataset.epoch),current=()=>epoch===sessionEpoch&&financeDemoReady()&&view==='finance'&&financeTab===expectedView(action);
 if(!current())return;
 const file=form.elements.receipt_file?.files[0];
 const routes={payment_void:'/api/orders/',expense_correct:'/api/expenses/',movement_correct:'/api/cash-movements/',closing_void:'/api/cash-closings/'};
 await saveFormState(form,{prepare:()=>{const v=Object.fromEntries(new FormData(form));delete v.receipt_file;const base={action:action.endsWith('_correct')?'correct':action==='closing_void'?'void':action,reason:v.reason,expected_revision:Number(form.dataset.revision),expected_amount:Number(form.dataset.amount)};if(action==='payment_void')return {...base,expected_status:form.dataset.status};if(action==='closing_void')return {...base,expected_day:form.dataset.day};return {...base,...v,action:'correct',amount:priceToCents(v.amount),replacement_id:form.dataset.replacementId};},save:async data=>{const receipt=await financeFileReceipt(file);if(!current())throw Error('A sessão mudou.');return api(routes[action]+id,{...data,...(receipt?{receipt}:{})},{isCurrent:current});},close:true,success:'Histórico preservado. Registro corrigido na DEMO.',after:async(result,{isCurrent})=>{if(await refresh({isCurrent})&&current()&&isCurrent())render();}});
});

root.financeEditPayable=(item,data,at)=>{
 if(!financeDemoReady())throw Error('Entre novamente na DEMO.');
 const reason=text(data.reason,'Motivo da alteração'),clean={description:text(data.description,'Descrição',200),supplier:text(data.supplier||'','Fornecedor',120,false),amount:demoCashAmount(data.amount,'Valor',1),due_day:demoCashDay(data.due_day),category:data.category,notes:text(data.notes||'','Observações',1000,false)};
 if(!categories.includes(clean.category)||clean.due_day<'2000-01-01'||clean.due_day>'2100-12-31'||!validId(data.request_id))throw Error('Confira categoria, vencimento e identificador.');
 const previous=item.events.find(e=>e.request_id===data.request_id);
 if(previous){if(previous.action==='Obrigação corrigida'&&previous.reason===reason&&previous.before_revision===data.expected_revision&&previous.before.amount===data.expected_amount&&JSON.stringify(previous.after)===JSON.stringify(clean))return false;throw Error('Identificador de correção já usado.');}
 revisions(item,data);if(item.status!=='due')throw Error('Apenas contas em aberto podem ser editadas. Anule a baixa para corrigir uma conta paga.');
 const before=Object.fromEntries(Object.keys(clean).map(k=>[k,item[k]]));
 Object.assign(item,clean,{revision:item.revision+1});item.events.push({at,action:'Obrigação corrigida',reason,before,after:clean,before_revision:data.expected_revision,request_id:data.request_id});return true;
};
const style=document.createElement('style');style.id='finance-crud-layout';style.textContent='.finance-correction-history{margin-top:6px;max-width:100%;overflow-wrap:anywhere}.finance-correction-history>div{padding:8px;border-top:1px solid #d1dce8}.finance-correction-history button{max-width:100%;white-space:normal}.expense-row .expense-row-value{min-width:0;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px}.expense-row .expense-row-value button{max-width:100%;white-space:normal}.expense-row>div{min-width:0;overflow-wrap:anywhere}@media(max-width:600px){.expense-row .expense-row-value{justify-content:flex-start;width:100%}.expense-row .expense-row-value strong{flex-basis:100%}}';document.head.append(style);

})(globalThis);
