/* Local DEMO navigation layout. No storage, API, payments or record mutation. */
(function (root) {
  'use strict';
  const cards = Object.freeze([
    ['customers', 'Cadastro de clientes e veículos', 'Cadastre e consulte contatos e veículos.', 'Consultar cadastro'],
    ['agenda', 'Agendamento', 'Consulte reservas e horários da unidade.', 'Consultar agenda'],
    ['receive', 'Receber veículo', 'Registre a entrada e confira a placa.', 'Receber veículo'],
    ['queue', 'Fila de atendimento', 'Acompanhe espera, prioridades e estimativas.', 'Consultar fila'],
    ['operation', 'Pátio e lavagem', 'Acompanhe as etapas de cada veículo.', 'Abrir pátio'],
    ['history', 'Ordens de serviço e entrega', 'Consulte atendimentos, registros e fotos.', 'Consultar OS'],
    ['finance', 'Financeiro', 'Recebimentos, despesas e caixa.', 'Abrir financeiro'],
    ['reports', 'Indicadores', 'Resumos de resultados por período.', 'Ver indicadores']
  ].map(Object.freeze));
  const supportCards=Object.freeze([
    ['additional','Serviços adicionais','Ofertas complementares simuladas.'],
    ['local-diagnostics','Diagnóstico local DEMO','Falhas observadas, sem reparos automáticos.'],
    ['settings','Configurações','Unidade, serviços, preços e horários.'],
    ['tests','Testes','Roteiro manual · 89 verificações.']
  ].map(Object.freeze));
  const descriptions = Object.freeze({
    home: 'Escolha o que deseja fazer. Os dados deste exemplo são fictícios.',
    operation: 'A operação do momento tem uma área própria.',
    queue: 'Consulte espera, prioridades e estimativas.',
    agenda: 'Reservas e horários da unidade.',
    history: 'Consulte ordens de serviço, registros e fotos.',
    reports: 'Os resultados ficam juntos, fora da tela inicial.',
    finance: 'Recebimentos, despesas e conferência de caixa.',
    customers: 'Contatos, veículos e histórico de visitas.',
    settings: 'Dados e configurações da unidade.',
    tests: 'Roteiro manual com 89 verificações para conferência em ambiente DEMO.'
  });
  const dayCards=Object.freeze([
    ['agenda','Agendamentos de hoje','Sem cancelados ou faltas','agenda'],
    ['active','Carros em andamento','Inclui espera e prontos','operation'],
    ['ready','Prontos para retirada','Parte dos carros em andamento','operation'],
    ['received','Recebimentos de hoje','Pagamentos registrados · não lucro','finance']
  ].map(Object.freeze));
  function daySummaryHtml(){
    return '<section id="owner-day-summary" class="owner-day-summary" aria-labelledby="owner-day-title"><div class="owner-day-heading"><div><h2 id="owner-day-title">Resumo do dia</h2><p id="owner-day-clock">Calendário local indisponível</p></div><strong id="owner-day-mode">DEMO · dados fictícios</strong></div><div class="owner-day-grid">'+dayCards.map(([key,label,note,view])=>'<button type="button" class="owner-day-card" data-view="'+view+'" data-day-metric="'+key+'"><span>'+label+'</span><strong data-day-value>Indisponível</strong><small>'+note+'</small><span class="owner-day-link" aria-hidden="true">Consultar ›</span></button>').join('')+'</div></section>';
  }
  function updateDaySummary(doc,snapshot){
    const mode=doc.querySelector('#owner-day-mode'),clock=doc.querySelector('#owner-day-clock');
    if(mode)mode.textContent=snapshot?.mode||'DEMO · dados fictícios';
    if(clock)clock.textContent=snapshot?.clock||'Calendário local indisponível';
    for(const [key] of dayCards){const node=doc.querySelector('[data-day-metric="'+key+'"] [data-day-value]');const value=snapshot?.[key];if(node)node.textContent=value===null||value===undefined?'Indisponível':String(value)}
  }
  function homeHtml() {
    return daySummaryHtml()+'<h2 class="dashboard-hub-title">Fluxo de atendimento</h2><p class="workflow-help">Siga as etapas de 1 a 8, conforme o atendimento. Você pode consultar qualquer área.</p><div class="dashboard-hub-grid workflow-area-grid">' + cards.map((card,index)=>{
      if(card[0]==='agenda'||card[0]==='receive')return '<span data-flow-slot="'+card[0]+'"></span>';
      return '<button type="button" class="dashboard-area workflow-card" data-view="'+card[0]+'" data-flow-number="'+(index+1)+'" aria-label="'+(index+1)+'. '+card[1]+'"><strong>'+card[1]+'</strong><span>'+card[2]+'</span><span class="dashboard-area-link">'+card[3]+'<span aria-hidden="true">›</span></span></button>';
    }).join('')+'</div><h2 class="dashboard-hub-title workflow-support-title">Apoio</h2><div class="dashboard-hub-grid workflow-support-grid">'+supportCards.slice(0,2).map(card=>'<button type="button" class="dashboard-area" data-view="'+card[0]+'"><strong>'+card[1]+'</strong><span>'+card[2]+'</span></button>').join('')+'</div><h2 class="dashboard-hub-title workflow-support-title">Administração</h2><div class="dashboard-hub-grid workflow-support-grid">'+supportCards.slice(2).map(card=>'<button type="button" class="dashboard-area" data-view="'+card[0]+'"><strong>'+card[1]+'</strong><span>'+card[2]+'</span></button>').join('')+'</div><div class="dashboard-hub-note"><strong>DEMO • sem operação real</strong><p>Dados fictícios neste navegador. Sem sincronização entre aparelhos.</p></div>';
  }
  // Reuse the only existing receipt and agenda controls. Move them back on departure;
  // the receipt is still available in the operation header, as before.
  function moveFlowActions(doc,home){
    const hub=doc.querySelector('#dashboard-home-hub'),assistant=doc.querySelector('#open-dashboard-assistant'),logout=doc.querySelector('#logout');
    if(!hub||!assistant||!logout)return;
    const defs=[['agenda','dashboard-primary-agenda',2,'Agendamento','Consultar agenda'],['receive','receive',3,'Receber veículo','＋ Receber veículo']];
    for(const [key,id,num,label,original] of defs){
      const b=doc.getElementById(id);if(!b)continue;
      const text=b.querySelector('strong');
      if(home){
        const slot=hub.querySelector('[data-flow-slot="'+key+'"]');
        if(slot)slot.replaceWith(b);
        b.classList.add('dashboard-area','workflow-card');b.dataset.flowNumber=String(num);b.setAttribute('aria-label',num+'. '+label);if(text)text.textContent=label;b.hidden=false;
      }else if(hub.contains(b)){
        const slot=doc.createElement('span');slot.dataset.flowSlot=key;b.replaceWith(slot);
        b.classList.remove('dashboard-area','workflow-card');delete b.dataset.flowNumber;b.removeAttribute('aria-label');if(text)text.textContent=original;
        if(key==='receive')assistant.parentNode.insertBefore(b,assistant);else logout.parentNode.insertBefore(b,logout);
      }
    }
  }
  function operationCounts(orders) {
    if (!Array.isArray(orders)) return null;
    const allowed = ['aguardando', 'lavagem', 'acabamento', 'qualidade', 'pronto', 'entregue'];
    if (orders.some(order => !order || typeof order !== 'object' || !allowed.includes(order.status))) return null;
    return {
      active: orders.filter(order => order.status !== 'entregue').length,
      waiting: orders.filter(order => order.status === 'aguardando').length,
      ready: orders.filter(order => order.status === 'pronto').length
    };
  }
  let toolsOpen = false;
  function syncView(view, doc) {
    const tools = doc.querySelector('#dashboard-patio-consultations');
    if (tools) toolsOpen = tools.open;
    doc.body.dataset.dashboardView = view;
    const home = view === 'home';
    const priorityAgenda = doc.querySelector('#dashboard-primary-agenda'); if(priorityAgenda) priorityAgenda.hidden = !home;
    const hub = doc.querySelector('#dashboard-home-hub');
    if (hub) hub.hidden = !home;
    if(!home)moveFlowActions(doc,false);
    const daily = doc.querySelector('#owner-day-summary'); if(daily) daily.hidden = !home;
    for (const selector of ['#content', '.toolbar']) {
      const node = doc.querySelector(selector); if (node) node.hidden = home;
    }
    const description = doc.querySelector('main > header > div > p');
    if (description && descriptions[view]) description.textContent = descriptions[view];
    const selectedView = view === 'unit-setup' ? 'settings' : view;
    doc.querySelectorAll('aside nav button[data-view]').forEach(button => {
      const selected = button.dataset.view === selectedView;
      button.classList.toggle('selected', selected);
      if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    const more = doc.querySelector('#mobile-more');
    if (more) {
      const selected = !['home', 'customers', 'agenda'].includes(view);
      more.classList.toggle('selected', selected);
      if (selected) more.setAttribute('aria-current', 'page'); else more.removeAttribute('aria-current');
    }
  }
  function renderHome(doc,snapshot) {
    const hub = doc.querySelector('#dashboard-home-hub');
    if (hub && hub.dataset.ready !== 'true') { hub.innerHTML = homeHtml(); hub.dataset.ready = 'true'; }
    const daily = doc.querySelector('#owner-day-summary'); const assistant=doc.querySelector('#open-dashboard-assistant');
    if(daily&&assistant&&daily.parentNode!==assistant.parentNode)assistant.parentNode.insertBefore(daily,assistant);
    moveFlowActions(doc,true);
    if(daily)daily.hidden=false;
    updateDaySummary(doc,snapshot);
    for (const selector of ['#metrics', '#agenda-tools', '#finance-tabs', '#finance-tools', '#expense-tools', '#cash-tools', '#customer-tools', '#contact-tools', '#report-tools', '#history-tools', '#operation-summary', '#overview-dashboard', '#operation-filters', '.stage-filter', '#search', '#calendar-notice']) {
      const node = doc.querySelector(selector); if (node) node.hidden = true;
    }
    const receive = doc.querySelector('#receive'); if (receive) receive.hidden = false;
    const title = doc.querySelector('#title'); if (title) title.textContent = 'Seu lava-rápido hoje';
  }
  function arrangeOperation(doc, orders) {
    const counts = operationCounts(orders), metrics = doc.querySelector('#metrics');
    if (metrics) metrics.innerHTML = counts ? [
      ['Em operação', counts.active, 'Inclui os prontos para retirada.'],
      ['Aguardando', counts.waiting, 'Ainda não começou o serviço.'],
      ['Pronto para retirada', counts.ready, 'A entrega exige conferência.']
    ].map(row => '<div class="metric"><span>' + row[0] + '</span><strong>' + row[1] + '</strong><small>' + row[2] + '</small></div>').join('') : '<p role="status">Contagens não determinadas. Confira os dados do pátio.</p>';
    const overview = doc.querySelector('#overview-dashboard .overview-grid');
    if (overview && overview.children.length === 2) {
      const receipts = overview.children[1];
      receipts.hidden = true;
      const link = doc.createElement('p');
      link.className = 'dashboard-indicators-link';
      link.innerHTML = 'Recebimentos e comparações por período estão em Indicadores. <button type="button" data-view="reports">Ver indicadores</button>';
      overview.append(link);
    }
    const summary = doc.querySelector('#operation-summary');
    if (summary) {
      const sections = [...summary.querySelectorAll(':scope > .reservation-review-entry')];
      if (sections.length) {
        const details = doc.createElement('details');
        details.id = 'dashboard-patio-consultations';
        details.className = 'dashboard-consultations'; details.open = toolsOpen;
        const title = doc.createElement('summary'); title.textContent = 'Consultas e conferências do pátio';
        details.append(title); sections.forEach(section => details.append(section)); summary.append(details);
      }
    }
  }
  root.CarWashDashboardTabs = Object.freeze({ cards, homeHtml, operationCounts, syncView, renderHome, arrangeOperation });
})(globalThis);
