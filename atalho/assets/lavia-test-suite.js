/* Roteiro manual com sete etapas atuais (Teste 1 a Teste 7).
 * Estado salvo separadamente dos dados operacionais. Zero chamadas automáticas de rede e zero credenciais,
 * endereços, portas, rotas internas ou caminhos de banco embutidos no código. */
(function(){
 'use strict';
 const suiteVersion='atalho-tests-4.0-sete-etapas-20261228';
 const storageKey='lavia-car-wash-atalho-test-suite-v1';
 const statuses={
  untested:'Não executado',
  passed:'Passou',
  failed:'Falhou',
  blocked:'Pendente / bloqueado'
 };
 let autoNetworkCalls=0;
 let activeFilters={scope:'all',status:'all',query:''};
 let lastRunnerMessage='';

 // Somente os sete testes atuais. Marcações antigas ficam arquivadas no navegador, sem leitura ativa nem exclusão automática.
 const practiceFixtures=Object.freeze({
  T90:{name:'Beatriz Fictícia',plate:'FIC9A91',model:'Fiat Uno',color:'amarelo'},
  T91:{name:'César Fictício',plate:'FIC9A92',model:'Toyota Etios',color:'cinza'},
  T92:{name:'Larissa Fictícia',plate:'FIC9A93',model:'Ford Ka',color:'prata'}
 });
 const practiceCases=[
  ...Object.entries(practiceFixtures).map(([id,x],i)=>({id,suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:(i+1)+'. Cadastro de cliente e veículo · '+x.name,env:'DEMO pública, somente neste navegador.',precondition:'Pesquise '+x.plate+' na aba 3. Consulta de clientes e veículos. Se já existir, confira a ficha; não duplique.',where:'1. Cadastro de clientes e veículos → Novo cliente → Cadastrar. Digite os campos abaixo. Para testar o anexo, baixe a imagem fictícia pelo link deste teste e depois selecione-a em Foto cadastral. Salvar cadastro. Abra 3. Consulta de clientes e veículos, procure a placa e confira. Volte a Testes para marcar o resultado. Repita uma vez por ficha.',data:'Nome: '+x.name+' | Telefone: deixe vazio (opcional) | Placa: '+x.plate+' | Modelo: '+x.model+' | Cor: '+x.color+' | Foto: baixe a imagem ilustrativa do veículo pelo link abaixo (JPEG/PNG até 256 KB). Se indisponível, use o cartão de teste alternativo. CPF não é solicitado.',expected:'Uma ficha da pessoa e do veículo, placa/modelo/cor iguais aos campos e foto de teste visível na Consulta ao buscar a placa e após F5. Nenhuma OS ou reserva é criada automaticamente.',fixture:x})),
  {id:'T93',suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:'4. Criar um agendamento e conferir duplicidade',env:'DEMO pública; reserva fictícia somente neste navegador.',precondition:'Teste 1 concluído: Beatriz / FIC9A91. Se já existe reserva para esse veículo no horário selecionado, consulte antes de criar outra.',where:'1. Cadastro → selecione Beatriz Fictícia e FIC9A91 → Agendar. Confira os dados vinculados. Escolha Lavagem externa, data de hoje se houver horário livre; caso contrário, próxima disponível. Não force uma reserva em data indisponível. Revisar sem gravar → confirmar uma única reserva fictícia. 2. Abra Consulta de agendamentos e selecione a data usada; confira a placa, o horário e o preço. 3. Volte a Agendar e tente escolher o mesmo veículo no mesmo horário (ou um horário que se sobreponha). Use Revisar sem gravar. Se a revisão não bloquear, isso ainda não prova duplicidade. Só na DEMO, confirme a tentativa uma vez para concluir o teste. Se aparecer uma segunda reserva, anote a falha e cancele apenas a duplicada fictícia. Mantenha a primeira reserva para o Teste 5. Não repita se ela já estiver gravada.',data:'Cliente Beatriz Fictícia; placa FIC9A91; Fiat Uno amarelo; serviço Lavagem externa; preço do catálogo mostrado pelo sistema (sem alterar), horário e box disponíveis.',expected:'Exatamente uma reserva fictícia com identidade, serviço, preço e horário corretos; a tentativa de duplicar ou sobrepor a mesma placa não deve gerar outra. Não cria OS, não cobra nem envia mensagem. Se o horário não estiver livre, marque Pendente / bloqueado.',readiness:'QA do servidor isolado: 45/45 casos aprovados no reteste, incluindo reservas duplicadas, duas solicitações simultâneas, cancelamento e isolamento A/B. O roteiro acima é conferência manual na DEMO, não prova o servidor em produção. Marque somente o que você observar; não é necessário repetir se já marcou.'},
  {id:'T94',suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:'5. Cadastrar uma ordem de serviço',env:'DEMO pública; atendimento fictício.',precondition:'Testes 1 e 2 concluídos. Preferência: receber a reserva da Beatriz (FIC9A91) do Teste 4, se a ação Receber estiver disponível na data. Se for futura ou indisponível, use César (FIC9A92) em uma entrada independente. Pátio precisa ter capacidade; se já houver OS aberta para a placa escolhida, consulte a existente e não duplique.',where:'Se a reserva da Beatriz puder ser recebida, abra 2. Consulta de agendamentos, localize FIC9A91 e use Receber. Caso a reserva seja futura ou esteja indisponível (por exemplo, domingo sem atendimento), faça o ensaio independente com César: 5. Pátio e lavagem → Registrar entrada → localize FIC9A92 → Receber veículo. Não receba a reserva futura antecipadamente. Baixe somente a imagem e/ou cartão correspondente à placa escolhida. Na etapa Veículo e fotos, use Escolher foto da galeria; confirme nome e placa, escolha o serviço contratado na reserva ou Lavagem externa para César, box livre ou espera, revise e confirme uma única entrada. Abra 6. Ordens de serviço e entrega → Cadastrar ordem de serviço e confira a mesma OS/atendimento. Consulte o Histórico. Não inicie lavagem, registre pagamento nem entregue o carro.',data:'Beatriz Fictícia / FIC9A91 / Fiat Uno amarelo / serviço da reserva do Teste 4; OU César Fictício / FIC9A92 / Toyota Etios cinza / Lavagem externa. Observação “Ensaio de OS fictícia”; box livre ou espera. Anexe apenas o arquivo da placa escolhida. Sem chave, pagamento ou entrega real.',expected:'Uma única OS vinculada à visita e veículo correto, ligada à reserva somente se recebeu Beatriz pela Agenda. Anexo fictício visível, OS presente no Pátio e histórico. Se a capacidade estiver cheia, marque Pendente / bloqueado e não force entrada.'},
  {id:'T95',suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:'6. Contas a pagar e conferir pagamentos fictícios',env:'Financeiro da DEMO, sem transferência bancária, pagamento ou cobrança.',precondition:'Verifique se já existe a despesa/conta de exemplo “Produtos de limpeza – prática”; não repita se já registrada.',where:'1. Financeiro → Contas a pagar → Nova conta → preencha a ficha abaixo → Salvar conta. Confira primeiro o valor em aberto. O cadastro de conta não possui campo de comprovante. Para testar também o anexo, baixe o comprovante SEM VALOR abaixo; somente na DEMO, use Registrar pagamento externo, selecione Pix fictício, data de hoje e anexe o arquivo; confirme apenas a baixa simulada se quiser fazer esse teste. 2. Se o Teste 5 criou uma OS ainda não paga, abra a mesma OS → Registrar pagamento recebido, confira valor integral e escolha Pix fictício (ou cartão/dinheiro fictício). Registre uma única vez. Em Financeiro → Recebimentos, confira se saiu de A receber e entrou em Recebidos; recarregue e confirme que não duplicou. Se não houver OS pendente, deixe esta parte bloqueada. 3. Em Configurações → Mensalidade Car Wash · Pix → Testar Pix da mensalidade, confira R$ 99,00 de teste. Crie uma cobrança fictícia e, se disponível, simule o pagamento. Confira o identificador e histórico; reabra para verificar que não duplicou. Se já existe, só consulte. O pagamento mensal não deve alterar o caixa da lavagem. Não faça Pix, cartão, transferência ou cobrança reais.',data:'Descrição: Produtos de limpeza – prática | Fornecedor: Fornecedor Fictício | Categoria: Produtos de limpeza (ou Produtos) | Valor: R$ 48,90 | Vencimento: data de hoje ou próxima data válida | Observações: Teste manual fictício | Comprovante: arquivo sintético sem valor, disponível abaixo (somente se simular a baixa DEMO).',expected:'Uma única conta de R$ 48,90, fornecedor e vencimento. Sem baixa, fica em aberto e não entra nas despesas pagas; com baixa fictícia opcional, fica Paga no histórico DEMO com comprovante acessível. Recebimento fictício da OS deve aparecer uma única vez, pelo valor contratado; mensalidade fictícia é separada do caixa da lavagem e permanece uma por competência. Nenhum dinheiro real. Se alguma opção não estiver disponível, marque Pendente / bloqueado e descreva.',readiness:'QA do servidor isolado: pagamento de OS e mensalidade com provedor simulado, repetição segura e separação A/B aprovados. Mercado Pago real, cobrança bancária e envio de link não validados; a DEMO usa apenas registros fictícios. Marque somente a conferência feita.'},
  {id:'T96',suite:'pratica',gate:'pendente',section:'Roteiro manual · Cadastro e operação',name:'7. WhatsApp Business · teste real aguardando integração',env:'Meta: número oficial de teste, início gratuito se disponível e sem cobrança; somente destinatário cadastrado/autorizado.',precondition:'A integração real do webhook e do número de teste Meta ainda NÃO está validada. O núcleo de roteamento passou 27/27 testes sintéticos com 1 e 100 empresas fictícias e bloqueou 9.900 combinações de números/empresas incompatíveis. Isso não comprova capacidade comercial nem envio real. Não envie mensagens, não gere token nem contrate plano por este roteiro.',where:'Depois que Aion confirmar a integração Meta real e o destinatário de teste: 1. Enviar Oi para o número de teste autorizado e conferir as três opções. 2. Responder 1 (Agendar): abrir a página de agendamento DEMO e conferir horários disponíveis. 3. Responder 2 (Preços): conferir o catálogo fictício daquela unidade. 4. Responder 3 (Atendente): conferir a orientação, sem prometer atendimento humano integrado. 5. Conferir que a opção 4 (Pagar serviço pelo WhatsApp) continua desativada e não gera link ou cobrança. Até a confirmação, mantenha este teste Pendente / bloqueado. Não teste números de clientes reais.',data:'Opção 1: Agendar · https://rodrigocamargo0801-del.github.io/car-wash-demo/agendamento/ | Opção 2: Preços · catálogo DEMO | Opção 3: Atendente · teste, sem contato real | Opção 4: DESATIVADA, pagamento não integrado ao WhatsApp. Use só número de teste Meta e dados fictícios.',expected:'Somente após validação real: menu e respostas chegam pelo WhatsApp de teste, o link abre a página DEMO, informações pertencem à unidade correta e a opção 4 permanece bloqueada, sem transações ou contatos reais. Agora não há evidência de envio real, então não pode marcar Passou.',readiness:'BLOQUEADO: conexão real WhatsApp/Meta, webhook e envio não comprovados. Roteamento sintético 27/27; opção 4 não liberada.'}
 ];
 const cases=practiceCases;
 const visibleTestLabel=item=>item.suite==='pratica'?'Teste '+(Number(item.id.slice(1))-89):item.id;
 const visibleTestName=item=>item.suite==='pratica'?item.name.replace(/^\d+\.\s*/, ''):item.name;

 function esc(value){
  return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 }
 function read(){
  try{
   const value=JSON.parse(localStorage.getItem(storageKey)||'{}');
   return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  }catch{return {};}
 }
 function write(data){
  try{
   const encoded=JSON.stringify(data);
   localStorage.setItem(storageKey,encoded);
   return localStorage.getItem(storageKey)===encoded;
  }catch{return false;}
 }
 function showSaveStatus(message){
  const el=document.querySelector('#test-suite-save-status');
  if(el)el.textContent=message;
 }
 function defaultStatus(item){
  return item.gate==='pendente'?'blocked':'untested';
 }
 function statusOf(item,data){
  const saved=data[item.id]?.status;
  if(item.gate==='pendente'){
   if(saved==='failed'||saved==='blocked')return saved;
   return 'blocked';
  }
  return Object.prototype.hasOwnProperty.call(statuses,saved)?saved:'untested';
 }
 function setCaseResult(id,status,note,appendNote){
  const item=cases.find(c=>c.id===id);
  if(!item||!Object.prototype.hasOwnProperty.call(statuses,status))return false;
  let nextStatus=status;
  if(item.gate==='pendente'&&nextStatus==='passed')nextStatus='blocked';
  const data=read();
  const prev=data[id]||{};
  const previousStatus=statusOf(item,data);
  const nextNote=appendNote&&prev.note?prev.note+'\n'+note:(note!==undefined?note:(prev.note||''));
  data[id]={...prev,status:nextStatus,note:nextNote,updatedAt:new Date().toISOString()};
  const saved=write(data);
  if(!saved){
   const select=document.querySelector('[data-test-status="'+id+'"]');
   if(select)select.value=previousStatus;
   const textarea=document.querySelector('[data-test-note="'+id+'"]');
   if(textarea)textarea.value=typeof prev.note==='string'?prev.note:'';
   showSaveStatus('Falha ao salvar a marcação. O resultado anterior foi mantido na tela; confira o armazenamento antes de continuar.');
   return false;
  }
  const select=document.querySelector('[data-test-status="'+id+'"]');
  const textarea=document.querySelector('[data-test-note="'+id+'"]');
  const badge=document.querySelector('[data-state-for="'+id+'"]');
  if(select)select.value=nextStatus;
  if(textarea&&note!==undefined)textarea.value=nextNote;
  if(badge){badge.textContent=statuses[nextStatus]||statuses.untested;badge.dataset.status=nextStatus;}
  updateSummary();
  showSaveStatus('Resultado salvo neste navegador.');
  return true;
 }
 function getSummary(){
  const data=read();
  const counts={passed:0,failed:0,untested:0,blocked:0,total:cases.length,demo:cases.length-1,homologacao:0,pratica:cases.length};
  cases.forEach(item=>{counts[statusOf(item,data)]++;});
  return counts;
 }
 function matchesFilters(item,data){
  if(activeFilters.scope==='demo'&&item.suite!=='demo')return false;
  if(activeFilters.scope==='homologacao'&&item.suite!=='homologacao')return false;
  if(activeFilters.scope==='executable'&&item.gate!=='homologacao')return false;
  if(activeFilters.scope==='pendente'&&item.gate!=='pendente')return false;
  const st=statusOf(item,data);
  if(activeFilters.status!=='all'&&st!==activeFilters.status)return false;
  if(activeFilters.query){
   const q=activeFilters.query.toLowerCase();
   const hay=[visibleTestLabel(item),item.section,visibleTestName(item),item.where,item.data,item.expected,item.env||'',item.precondition||'',item.readiness||''].join(' ').toLowerCase();
   if(!hay.includes(q))return false;
  }
  return true;
 }
 function renderCase(item,data){
  const status=statusOf(item,data);
  const note=typeof data[item.id]?.note==='string'?data[item.id].note:'';
  const gateBadge=item.suite==='pratica'?(item.gate==='pendente'?'<span class="test-case-origin" data-origin="pendente">Aguardando integração real</span>':'<span class="test-case-origin" data-origin="demo">Teste manual DEMO</span>'):item.suite==='demo'
   ?'<span class="test-case-origin" data-origin="demo">DEMO preservado</span>'
   :(item.gate==='pendente'
     ?'<span class="test-case-origin" data-origin="pendente">Pendente / sem contrato</span>'
     :'<span class="test-case-origin" data-origin="homologacao">Homologação isolada</span>');
  const detailsRows=[];
  if(item.env)detailsRows.push('<div><dt>Ambiente necessário</dt><dd>'+esc(item.env)+'</dd></div>');
  if(item.precondition)detailsRows.push('<div><dt>Condição inicial</dt><dd>'+esc(item.precondition)+'</dd></div>');
  detailsRows.push('<div><dt>'+(item.suite==='demo'?'Onde clicar':'Passo a passo (clique / ação)')+'</dt><dd>'+esc(item.where)+'</dd></div>');
  detailsRows.push('<div><dt>Dados fictícios</dt><dd>'+esc(item.data)+'</dd></div>');
  detailsRows.push('<div><dt>Resultado esperado</dt><dd>'+esc(item.expected)+'</dd></div>');
  if(item.fixture)detailsRows.push('<div><dt>Foto fictícia para baixar e anexar</dt><dd><a class="test-case-origin" href="assets/testes-cadastro/'+esc(item.fixture.plate)+'.jpg" download="'+esc(item.fixture.plate)+'-foto-ficticia.jpg" data-practice-jpeg="'+esc(item.id)+'">Baixar foto ilustrativa · '+esc(item.fixture.plate)+'</a><p>Arquivo demonstrativo para anexar manualmente no Cadastro. Se estiver indisponível, o download oferece um cartão PNG alternativo, claramente identificado como não sendo foto de veículo.</p></dd></div>');
  if(item.id==='T94')detailsRows.push('<div><dt>Arquivo de vistoria fictícia</dt><dd><a class="test-case-origin" href="assets/testes-cadastro/FIC9A91.jpg" download="FIC9A91-foto-ficticia.jpg" data-practice-jpeg="T90">Baixar foto ilustrativa do Fiat Uno · FIC9A91</a> <button type="button" data-practice-photo="T94">Baixar cartão PNG da vistoria de FIC9A91</button><br><a class="test-case-origin" href="assets/testes-cadastro/FIC9A92.jpg" download="FIC9A92-foto-ficticia.jpg" data-practice-jpeg="T91">Baixar foto ilustrativa do Toyota Etios · FIC9A92</a> <button type="button" data-practice-photo="T94B">Baixar cartão PNG da vistoria de FIC9A92</button><p>Escolha somente os arquivos da placa recebida. Anexe manualmente na entrada. A foto é ilustrativa e o cartão é sintético; nenhum deles comprova a condição real do carro.</p></dd></div>');
  if(item.id==='T95')detailsRows.push('<div><dt>Comprovante fictício (baixa DEMO opcional)</dt><dd><button type="button" data-practice-photo="T95">Baixar comprovante PNG · SEM VALOR</button><p>Use apenas no ensaio de anexo da baixa manual DEMO, nunca como comprovante de pagamento real.</p></dd></div>');
  if(item.readiness)detailsRows.push('<div><dt>Situação de prontidão</dt><dd>'+esc(item.readiness)+'</dd></div>');

  const options=item.gate==='pendente'
   ?'<option value="blocked"'+(status==='blocked'?' selected':'')+'>Pendente / bloqueado</option><option value="failed"'+(status==='failed'?' selected':'')+'>Falhou</option>'
   :'<option value="untested"'+(status==='untested'?' selected':'')+'>Não executado</option><option value="passed"'+(status==='passed'?' selected':'')+'>Passou</option><option value="failed"'+(status==='failed'?' selected':'')+'>Falhou</option><option value="blocked"'+(status==='blocked'?' selected':'')+'>Pendente / bloqueado</option>';

  const lockNote=item.gate==='pendente'
   ?'<p class="test-case-lock">Integração real ainda não confirmada: Passou permanece bloqueado. Não faça envio ou cobrança.</p>'
   :'';

  return '<details class="test-case" id="'+item.id.toLowerCase()+'" data-suite="'+item.suite+'" data-gate="'+item.gate+'">'+
   '<summary>'+
    '<span class="test-case-title"><strong>'+esc(visibleTestLabel(item))+'</strong><span>'+esc(visibleTestName(item))+'</span>'+gateBadge+'</span>'+
    '<span class="test-case-state" data-state-for="'+esc(item.id)+'" data-status="'+esc(status)+'">'+esc(statuses[status])+'</span>'+
   '</summary>'+
   '<div class="test-case-body">'+
    '<dl>'+detailsRows.join('')+'</dl>'+
    lockNote+
    '<div class="test-case-controls">'+
     '<label>Resultado<select data-test-status="'+esc(item.id)+'" aria-label="Resultado '+esc(visibleTestLabel(item))+'">'+options+'</select></label>'+
     '<label>Evidência e observações<textarea data-test-note="'+esc(item.id)+'" rows="2" maxlength="1500" placeholder="Registre status observado, passos de reprodução ou evidência da sessão.">'+(esc(note))+'</textarea></label>'+
    '</div>'+
   '</div>'+
  '</details>';
 }
 function updateSummary(){
  const s=getSummary();
  const box=document.querySelector('.test-suite-count');
  if(box){
   box.innerHTML='<strong>'+s.passed+' passou · '+s.failed+' falhou</strong>'+
    '<span>'+s.untested+' não executado(s) · '+s.blocked+' pendente(s)/bloqueado(s)</span>'+
    '<small>Total: '+s.total+' etapas manuais</small>';
  }
 }
 const rememberedOpenCases=new Set(['t90']);
 function captureOpenCases(){document.querySelectorAll('#test-suite-sections details.test-case').forEach(node=>{if(node.open)rememberedOpenCases.add(node.id);else rememberedOpenCases.delete(node.id);});return new Set(rememberedOpenCases);}
 function restoreOpenCases(ids){ids.forEach(id=>{const node=document.getElementById(id);if(node&&node.matches('details.test-case'))node.open=true;});}
 function renderSections(){
  const container=document.querySelector('#test-suite-sections');
  if(!container)return;
  const openCases=captureOpenCases(),scrollTop=container.scrollTop;
  const data=read();
  const visible=cases.filter(item=>matchesFilters(item,data));
  if(!visible.length){
   container.innerHTML='<p class="test-suite-empty" role="status">Nenhum teste corresponde aos filtros selecionados. Limpe os filtros para ver os '+cases.length+' casos.</p>';
   return;
  }
  const sections=Array.from(new Set(visible.map(item=>item.section)));
  container.innerHTML=sections.map(section=>{
   const items=visible.filter(item=>item.section===section);
   const isHomolog=items[0]?.suite==='homologacao';
   const tag=items[0]?.suite==='pratica'?'<span class="test-section-tag" data-kind="demo">Preencher pessoalmente</span>':isHomolog?'<span class="test-section-tag" data-kind="homologacao">Homologação isolada</span>':'<span class="test-section-tag" data-kind="demo">DEMO preservada</span>';
   return '<section class="test-suite-section"><h3>'+esc(section)+' <small>'+items.length+' teste(s)</small> '+tag+'</h3>'+items.map(item=>renderCase(item,data)).join('')+'</section>';
  }).join('');
  restoreOpenCases(openCases);container.scrollTop=scrollTop;
 }
 function render(){
  const openCases=captureOpenCases();
  const s=getSummary();
  const html='<section class="test-suite" aria-labelledby="test-suite-heading">'+
   '<div class="test-suite-head">'+
    '<div><span class="eyebrow">CAR WASH DEMO · ROTEIRO MANUAL</span><h2 id="test-suite-heading">Testes práticos · 7 etapas</h2>'+
    '<p>Cadastre três clientes e veículos pessoalmente; depois teste o agendamento, a ordem de serviço e a conta a pagar. O WhatsApp real está aguardando integração. Abra uma etapa de cada vez, siga os dados fictícios e depois marque o resultado.</p></div>'+
    '<div class="test-suite-count" role="status" aria-live="polite"><strong>'+s.passed+' passou · '+s.failed+' falhou</strong>'+
    '<span>'+s.untested+' não executado(s) · '+s.blocked+' pendente(s)/bloqueado(s)</span><small>Total: '+s.total+' etapas manuais</small></div>'+
   '</div>'+
   '<p class="test-suite-safety"><strong>Importante:</strong> nenhum cadastro, reserva, OS, conta ou mensagem é criado ao abrir esta aba. Use somente os dados fictícios abaixo e confirme manualmente na DEMO. Não envie mensagens, não efetue pagamentos reais e não use dados pessoais.</p>'+
   '<p id="test-suite-save-status" class="test-suite-status" role="status" aria-live="polite"></p>'+
   '<div class="test-suite-actions"><button type="button" data-view="customers">Abrir Cadastro</button><button type="button" data-view="home">Abrir Início</button><button type="button" id="export-atalho-test-report">Exportar relatório local (.md)</button><button type="button" id="clear-atalho-test-results">Limpar apenas resultados deste roteiro</button></div>'+
   '<div class="test-suite-filters" role="region" aria-label="Filtros dos testes"><label>Situação<select id="test-filter-status">'+
     '<option value="all"'+(activeFilters.status==='all'?' selected':'')+'>Todas as situações</option>'+
     '<option value="untested"'+(activeFilters.status==='untested'?' selected':'')+'>Não executado</option>'+
     '<option value="passed"'+(activeFilters.status==='passed'?' selected':'')+'>Passou</option>'+
     '<option value="failed"'+(activeFilters.status==='failed'?' selected':'')+'>Falhou</option>'+
     '<option value="blocked"'+(activeFilters.status==='blocked'?' selected':'')+'>Pendente / bloqueado</option></select></label>'+
     '<label>Buscar etapa<input id="test-filter-query" type="search" value="'+esc(activeFilters.query)+'" placeholder="Ex.: Teste 1, FIC9A91, WhatsApp"></label></div>'+
   '<div id="test-suite-sections"></div>'+
   '<p class="test-suite-foot">Marque Passou somente depois de observar o resultado. Não executado e Pendente / bloqueado não contam como aprovação.</p>'+
  '</section>';

  const content=document.querySelector('#content');
  if(content)content.innerHTML=html;
  renderSections();
  restoreOpenCases(openCases);
 }

 function exportSanitizedReport(){
  const s=getSummary();
  const data=read();
  const lines=[
   '# Relatório local · Aba Testes Car Wash',
   '',
   '- Versão do roteiro: `'+suiteVersion+'`',
   '- Gerado localmente em: `'+new Date().toISOString()+'`',
   '- Resumo: '+s.passed+' passou · '+s.failed+' falhou · '+s.untested+' não executado(s) · '+s.blocked+' pendente(s)/bloqueado(s) (total '+s.total+' etapas manuais)',
   '- Aviso: relatório gerado neste navegador, contendo as observações digitadas; não inclua dados pessoais, credenciais, caminhos internos ou endpoints.',
   '',
   '| Teste | Bloco | Origem | Status | Evidência |',
   '|---|---|---|---|---|'
  ];
  cases.forEach(item=>{
  const st=statuses[statusOf(item,data)];
   const originLabel=item.suite==='pratica'?(item.gate==='pendente'?'WhatsApp real bloqueado':'Prática manual DEMO'):item.suite==='demo'?'DEMO':(item.gate==='pendente'?'Pendente/bloqueado':'Homologação');
   const note=String(data[item.id]?.note||'').replace(/[\r\n]+/g,' ').replace(/\|/g,'/').trim()||'—';
   lines.push('| '+visibleTestLabel(item)+' | '+item.section+' | '+originLabel+' | '+st+' | '+note+' |');
  });
  const blob=new Blob([lines.join('\n')+'\n'],{type:'text/markdown;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download='relatorio-testes-carwash-local.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 document.addEventListener('change',event=>{
  const target=event.target;
  if(target.matches('[data-test-status]')){
   const id=target.dataset.testStatus;
   const item=cases.find(c=>c.id===id);
   if(item&&item.gate==='pendente'&&target.value==='passed'){
    target.value='blocked';
    return;
   }
   setCaseResult(id,target.value);
   if(activeFilters.status!=='all')renderSections();
   return;
  }
  if(target.id==='test-filter-scope'){activeFilters.scope=target.value;renderSections();return;}
  if(target.id==='test-filter-status'){activeFilters.status=target.value;renderSections();return;}
 });

 document.addEventListener('input',event=>{
  const target=event.target;
  if(target.matches('[data-test-note]')){
   const id=target.dataset.testNote;
   const data=read();
   const previous=typeof data[id]?.note==='string'?data[id].note:'';
   data[id]={...(data[id]||{}),note:target.value};
   const saved=write(data);
   if(saved){
    showSaveStatus('Observação salva neste navegador.');
   }else{
    target.value=previous;
    showSaveStatus('Não foi possível salvar a observação. O valor anterior foi restaurado; tente novamente.');
   }
   return;
  }
  if(target.id==='test-filter-query'){
   activeFilters.query=target.value.trim();
   renderSections();
  }
 });

 function savePracticeDownload(blob,filename){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);showSaveStatus('Arquivo fictício preparado para baixar. Nenhum cadastro foi criado.');
 }
 function downloadPracticeCard(id){
  const x=practiceFixtures[id],isInspection=id==='T94'||id==='T94B',isProof=id==='T95',inspection=id==='T94B'?practiceFixtures.T91:practiceFixtures.T90;if(!x&&!isInspection&&!isProof)return;
  const canvas=document.createElement('canvas');canvas.width=780;canvas.height=480;
  const ctx=canvas.getContext('2d');if(!ctx){showSaveStatus('Não foi possível gerar a imagem de teste.');return;}
  ctx.fillStyle='#f0f6ff';ctx.fillRect(0,0,780,480);ctx.fillStyle='#0754ba';ctx.fillRect(0,0,780,85);
  ctx.fillStyle='#fff';ctx.font='bold 30px sans-serif';ctx.fillText(isProof?'COMPROVANTE FICTÍCIO — SEM VALOR':isInspection?'VISTORIA FICTÍCIA — SEM VALOR':'CAR WASH · TESTE FICTÍCIO',24,52);
  ctx.fillStyle='#173b62';ctx.font='bold 50px sans-serif';ctx.fillText(isProof?'R$ 48,90':isInspection?inspection.plate:x.plate,35,166);
  ctx.font='bold 30px sans-serif';ctx.fillText(isProof?'Produtos de limpeza – prática':isInspection?inspection.model+' · '+inspection.color:x.model+' · '+x.color,35,230);
  ctx.font='22px sans-serif';ctx.fillText(isProof?'Fornecedor Fictício · baixa DEMO opcional':isInspection?'Teste de foto de entrada da OS':'Cartão alternativo para testar anexo de cadastro',35,293);
  ctx.fillText(isProof?'Nenhum pagamento foi realizado.':isInspection?'Não comprova o estado do veículo.':'Não é foto de veículo nem vistoria.',35,333);
  ctx.font='bold 22px sans-serif';ctx.fillText('SOMENTE DEMONSTRAÇÃO',35,411);
  canvas.toBlob(blob=>{if(!blob||blob.size>256*1024){showSaveStatus('Não foi possível gerar PNG até 256 KB.');return;}savePracticeDownload(blob,isProof?'comprovante-ficticio-SEM-VALOR.png':isInspection?inspection.plate+'-vistoria-ficticia.png':x.plate+'-cartao-ficticio.png');},'image/png');
 }
 async function downloadPracticeJPEG(id,link){
  const x=practiceFixtures[id];if(!x)return;
  try{
   const response=await fetch(link.href,{method:'GET',credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw Error('missing');
   const blob=await response.blob();if(blob.type!=='image/jpeg'||blob.size<4||blob.size>256*1024)throw Error('invalid');
   const sig=new Uint8Array(await blob.slice(0,3).arrayBuffer());if(sig[0]!==255||sig[1]!==216||sig[2]!==255)throw Error('invalid');
   savePracticeDownload(blob,x.plate+'-foto-ficticia.jpg');
  }catch{downloadPracticeCard(id);}
 }
 document.addEventListener('click',event=>{
  const jpeg=event.target.closest('[data-practice-jpeg]');if(jpeg){event.preventDefault();downloadPracticeJPEG(jpeg.dataset.practiceJpeg,jpeg);return;}
  const photo=event.target.closest('[data-practice-photo]');if(photo){downloadPracticeCard(photo.dataset.practicePhoto);return;}
  if(event.target.closest('#clear-atalho-test-results')){
   if(!window.confirm('Limpar somente as marcações e observações destas sete etapas? Marcações anteriores continuam arquivadas no navegador.'))return;
   try{
    const data=read();cases.forEach(item=>delete data[item.id]);if(!write(data))throw Error('clear failed');
    lastRunnerMessage='';
    render();
    showSaveStatus('Marcações e observações limpas.');
   }catch{
    showSaveStatus('Não foi possível limpar as marcações. Confira o armazenamento antes de continuar.');
   }
   return;
  }
  if(event.target.closest('#export-atalho-test-report')){
   exportSanitizedReport();
   return;
  }
 });

 window.LaviaTestSuite={
  version:suiteVersion,
  render:render,
  count:cases.length,
  demoCount:cases.length-1,
  newCount:cases.length,
  legacyCount:0,
  getLegacyCases:()=>[],
  blockedCount:cases.filter(c=>c.gate==='pendente').length,
  getCases:()=>cases.map(c=>({...c})),
  getSummary:getSummary,
  getAutoNetworkCalls:()=>autoNetworkCalls
 };
})();
