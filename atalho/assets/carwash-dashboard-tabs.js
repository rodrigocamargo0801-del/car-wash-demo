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
    home: 'Resumo do dia. Os dados deste exemplo são fictícios e não representam operação real.',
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
    ['active','Carros em lavagem','Lavagem, acabamento e qualidade; espera e prontos ficam separados','operation'],
    ['bays','Boxes/vagas disponíveis','Retrato local da capacidade','operation'],
    ['ready','Prontos para retirada','Parte dos carros em andamento','operation'],
    ['received','Faturamento recebido','Pagamentos registrados · não lucro','finance']
  ].map(Object.freeze));
  let dashboardPeriod='today';
  const dashboardPeriods=Object.freeze({today:'Hoje',week:'Semana',month:'Mês'});
  function dashboardBounds(period,today){
    if(period==='month')return {start:today.slice(0,7)+'-01',end:today};
    if(period==='week'){const dow=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7;return {start:shiftDay(today,-dow),end:today};}
    return {start:today,end:today};
  }
  function validLocalDate(day){return typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T12:00:00Z'))&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day;}
  function inBounds(day,bounds){return validLocalDate(day)&&day>=bounds.start&&day<=bounds.end;}
  function cashRange(bounds,offset){
    try{
      let received=0,spent=0;
      for(let d=bounds.start;d<=bounds.end;d=shiftDay(d,1)){
        const cash=demoCashSummary(d,offset);
        const income=Object.values(cash.received),cost=Object.values(cash.spent);
        if(income.length!==3||cost.length!==3||![...income,...cost].every(v=>Number.isSafeInteger(v)&&v>=0))return null;
        received+=income.reduce((a,b)=>a+b,0);spent+=cost.reduce((a,b)=>a+b,0);
        if(!Number.isSafeInteger(received)||!Number.isSafeInteger(spent))return null;
      }
      return {received,spent};
    }catch{return null;}
  }
  function dashboardData(snapshot){
    const unavailable={agenda:null,active:null,bays:null,ready:null,received:null,completed:null,customers:null,services:null};
    const out={values:{...unavailable},received:null,expensesTotal:null,profit:null,currentWeek:null,previous:null,month:null,mode:snapshot?.mode||'DEMO · dados fictícios',clock:snapshot?.clock||'Calendário local indisponível'};
    try{
      if(typeof persistentAgendaMode==='undefined'||persistentAgendaMode||!sessionAuthenticated||document.querySelector('#login')?.open)return out;
      const context=calendarDescriptor(demoSchedule.config),today=context.day;
      if(!validLocalDate(today))return out;
      const bounds=dashboardBounds(dashboardPeriod,today),week=dashboardBounds('week',today);
      const previous={start:shiftDay(week.start,-7),end:shiftDay(week.start,-1)},month=dashboardBounds('month',today);
      const rows=demoOrders,states=consultationBookingLabels(),bookings=demoSchedule.appointments;
      if(Array.isArray(bookings)&&bookings.every(r=>r&&typeof r.id==='string'&&r.id&&validLocalDate(r.local_day)&&Object.hasOwn(states,r.status))&&new Set(bookings.map(r=>r.id)).size===bookings.length){
        out.values.agenda=bookings.filter(r=>inBounds(r.local_day,bounds)&&!['cancelled','no_show'].includes(r.status)).length;
      }
      if(operationCounts(rows)&&rows.every(row=>typeof row.id==='string'&&row.id)&&new Set(rows.map(r=>r.id)).size===rows.length){
        out.values.active=rows.filter(row=>['lavagem','acabamento','qualidade'].includes(row.status)).length;
        out.values.ready=rows.filter(row=>row.status==='pronto').length;
        const free=availableStartBays(demoConfig,rows);if(Array.isArray(free))out.values.bays=free.length;
        const delivered=rows.filter(r=>r.status==='entregue');
        if(delivered.every(r=>typeof r.delivered_at==='string'&&validLocalDate(fixedOffsetDay(r.delivered_at,context.offset)))){
          const done=delivered.filter(r=>inBounds(fixedOffsetDay(r.delivered_at,context.offset),bounds));
          out.values.completed=done.length;
          if(done.every(r=>typeof r.contact_id==='string'&&r.contact_id.trim()))out.values.customers=new Set(done.map(r=>r.contact_id.trim())).size;
          if(done.every(r=>typeof r.service==='string'&&r.service.trim()))out.values.services=done.length;
        }
      }
      const periodCash=cashRange(bounds,context.offset),weekCash=cashRange(week,context.offset),previousCash=cashRange(previous,context.offset),monthCash=cashRange(month,context.offset);
      if(periodCash){out.received=periodCash.received;out.expensesTotal=periodCash.spent;out.profit=out.received-out.expensesTotal;out.values.received=money(out.received);}
      out.currentWeek=weekCash?.received??null;out.previous=previousCash?.received??null;out.month=monthCash?.received??null;
      return out;
    }catch{return out;}
  }
  function daySummaryHtml(){
    return '<section id="owner-day-summary" class="owner-day-summary" aria-labelledby="owner-day-title"><div class="owner-day-heading"><div><h2 id="owner-day-title">Resumo do dia</h2><p id="owner-day-clock">Calendário local indisponível</p></div><strong id="owner-day-mode" role="status" aria-live="polite">DEMO · dados fictícios</strong></div><div class="owner-day-grid">'+dayCards.map(([key,label,note,view])=>'<button type="button" class="owner-day-card" data-view="'+view+'" data-day-metric="'+key+'"><span>'+label+'</span><strong data-day-value aria-live="polite">Indisponível</strong><small>'+note+'</small><span class="owner-day-link" aria-hidden="true">Consultar ›</span></button>').join('')+'</div></section>';
  }
  function updateDaySummary(doc,snapshot){
    const mode=doc.querySelector('#owner-day-mode'),clock=doc.querySelector('#owner-day-clock');
    if(mode)mode.textContent=snapshot?.mode||'DEMO · dados fictícios';
    if(clock)clock.textContent=snapshot?.clock||'Calendário local indisponível';
    for(const [key] of dayCards){const node=doc.querySelector('[data-day-metric="'+key+'"] [data-day-value]');const value=snapshot?.[key];if(node)node.textContent=value===null||value===undefined?'Indisponível':String(value)}
  }
  function homeHtml() {
    return '<section id="dashboard-indicator-panel" class="dashboard-indicator-panel" aria-labelledby="dashboard-indicator-title"><div class="dashboard-panel-heading"><div><h2 id="dashboard-indicator-title">Indicadores e gráficos</h2><p>Resumo gerencial da unidade. Capacidade, lavagem e prontos refletem o estado atual; indicadores históricos vão até hoje.</p></div><strong id="dashboard-period-label" role="status" aria-live="polite">DEMO · dados fictícios</strong></div><div class="dashboard-periods" role="group" aria-label="Período dos indicadores">'+Object.entries(dashboardPeriods).map(([key,label])=>'<button type="button" data-dashboard-period="'+key+'" aria-pressed="'+String(key===dashboardPeriod)+'">'+label+'</button>').join('')+'</div><div class="dashboard-kpi-grid">'+[['agenda','Agendamentos'],['active','Em lavagem'],['bays','Boxes livres agora'],['ready','Prontos para retirada'],['received','Recebimentos'],['completed','Concluídos'],['customers','Clientes distintos atendidos'],['services','Limpezas concluídas']].map(([key,label])=>'<article class="dashboard-kpi" data-dashboard-kpi="'+key+'"><span>'+label+'</span><strong>Indisponível</strong><small>Somente dados fictícios</small></article>').join('')+'</div><div class="dashboard-chart-grid"><section class="dashboard-chart" aria-labelledby="dashboard-receipts-title"><h3 id="dashboard-receipts-title">Recebimentos comparativos</h3><div id="dashboard-receipts-chart" class="dashboard-bars" role="img" aria-label="Recebimentos por período"></div><p class="dashboard-chart-note">Semana atual até hoje, semana anterior completa e mês atual até hoje. Valores por data de pagamento.</p></section><section class="dashboard-chart" aria-labelledby="dashboard-result-title"><h3 id="dashboard-result-title">Recebimentos, despesas e lucro</h3><div id="dashboard-result-chart" class="dashboard-result-bars"></div><p class="dashboard-chart-note">Resultado demonstrativo = recebimentos menos despesas pagas ativas; não é lucro contábil.</p></section></div><details class="dashboard-home-limits"><summary>DEMO, cobertura e limites</summary><p>Dados fictícios somente neste navegador. As funcionalidades operacionais permanecem nas abas do menu lateral, na ordem aprovada. Fonte indisponível aparece como “Indisponível”, nunca como zero implícito.</p></details></section>';
  }
  function renderDashboardData(doc,snapshot){
    const data=dashboardData(snapshot),label=doc.querySelector('#dashboard-period-label');
    if(label)label.textContent=(data.mode||'DEMO · dados fictícios')+' · '+(dashboardPeriods[dashboardPeriod]||'Hoje');
    doc.querySelectorAll('[data-dashboard-period]').forEach(button=>{const selected=button.dataset.dashboardPeriod===dashboardPeriod;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
    for(const key of ['agenda','active','bays','ready','received','completed','customers','services']){const node=doc.querySelector('[data-dashboard-kpi="'+key+'"] strong');const value=data.values[key];if(node)node.textContent=value===null||value===undefined?'Indisponível':String(value)}
    const fmt=value=>Number.isSafeInteger(value)?money(value):'Indisponível';
    const chart=doc.querySelector('#dashboard-receipts-chart');if(chart){
      const series=[['Semana atual',data.currentWeek],['Semana anterior',data.previous],['Mês atual',data.month]],max=Math.max(1,...series.filter(item=>Number.isSafeInteger(item[1])).map(item=>item[1]));
      chart.innerHTML=series.map(([name,value])=>'<div class="dashboard-bar-row"><span>'+name+'</span><div class="dashboard-bar-track"><i style="width:'+(Number.isSafeInteger(value)?Math.max(0,value/max*100):0)+'%"></i></div><strong>'+fmt(value)+'</strong></div>').join('');
      chart.setAttribute('aria-label',series.map(item=>item[0]+': '+fmt(item[1])).join('; '));
    }
    const result=doc.querySelector('#dashboard-result-chart');if(result){
      const series=[['Recebimentos',data.received],['Despesas',data.expensesTotal],['Lucro DEMO',data.profit]],max=Math.max(1,...series.filter(item=>Number.isSafeInteger(item[1])).map(item=>Math.abs(item[1])));
      result.innerHTML=series.map(([name,value])=>'<div class="dashboard-result-row"><span>'+name+'</span><strong>'+fmt(value)+'</strong><div class="dashboard-result-track"><i class="'+(Number.isSafeInteger(value)&&value<0?'negative':'')+'" style="width:'+(Number.isSafeInteger(value)?Math.abs(value)/max*100:0)+'%"></i></div></div>').join('');
    }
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
    if(daily)daily.remove();
    moveFlowActions(doc,false);
    // Home-only action visibility is controlled by CSS, not persisted hidden flags.
    renderDashboardData(doc,snapshot);
    for (const selector of ['#metrics', '#agenda-tools', '#finance-tabs', '#finance-tools', '#expense-tools', '#cash-tools', '#customer-tools', '#contact-tools', '#report-tools', '#history-tools', '#operation-summary', '#overview-dashboard', '#operation-filters', '.stage-filter', '#search', '#calendar-notice']) {
      const node = doc.querySelector(selector); if (node) node.hidden = true;
    }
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
  document.addEventListener('click',event=>{const button=event.target.closest('[data-dashboard-period]');if(!button)return;dashboardPeriod=button.dataset.dashboardPeriod||'today';if(typeof render==='function'&&typeof view!=='undefined'&&view==='home')render();});
  root.CarWashDashboardTabs = Object.freeze({ cards, homeHtml, operationCounts, syncView, renderHome, arrangeOperation });
})(globalThis);
