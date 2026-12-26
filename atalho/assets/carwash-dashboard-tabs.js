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
    const out={available:false,values:{...unavailable},received:null,expensesTotal:null,profit:null,currentWeek:null,previous:null,month:null,mode:snapshot?.mode||'DEMO · dados fictícios',clock:snapshot?.clock||'Calendário local indisponível'};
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
      out.currentWeek=weekCash?.received??null;out.previous=previousCash?.received??null;out.month=monthCash?.received??null;out.available=true;
      return out;
    }catch{return out;}
  }
  function dailyLedgerSeries(today,offset,period){
    try{
      const bounds=dashboardBounds(period==='month'?'month':'week',today),rows=[];
      for(let day=bounds.start;day<=bounds.end;day=shiftDay(day,1)){
        const cash=demoCashSummary(day,offset),income=Object.values(cash?.received||{});
        if(income.length!==3||!income.every(value=>Number.isSafeInteger(value)&&value>=0))return null;
        const total=income.reduce((sum,value)=>sum+value,0);if(!Number.isSafeInteger(total))return null;rows.push({day,value:total});
      }
      return rows;
    }catch{return null;}
  }
  function shortDay(day){return day.slice(8,10)+'/'+day.slice(5,7)}
  function pctPt(value,total){return total>0?(value/total*100).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'Indisponível'}
  function dailyLineSvg(series,contextLabel){
    const peak=Math.max(0,...series.map(item=>item.value)),max=Math.max(100,peak),left=110,right=680,top=30,bottom=160;
    const point=(item,index)=>{const x=series.length===1?(left+right)/2:left+(right-left)*index/(series.length-1);const y=bottom-(item.value/max)*(bottom-top);return {x,y}};
    const points=series.map(point),line=points.map((item,index)=>(index?'L':'M')+item.x.toFixed(1)+' '+item.y.toFixed(1)).join(' ');
    const area=line+' L '+points.at(-1).x.toFixed(1)+' '+bottom+' L '+points[0].x.toFixed(1)+' '+bottom+' Z';
    const grid=[0,.5,1].map(frac=>{const y=bottom-frac*(bottom-top);return '<line class="dashboard-line-grid" x1="'+left+'" x2="'+right+'" y1="'+y+'" y2="'+y+'"></line><text class="dashboard-line-axis" x="'+(left-8)+'" y="'+(y+4)+'" text-anchor="end">'+money(Math.round(max*frac))+'</text>'}).join('');
    const dots=points.map((item,index)=>'<circle cx="'+item.x.toFixed(1)+'" cy="'+item.y.toFixed(1)+'" r="3.5"><title>'+shortDay(series[index].day)+': '+money(series[index].value)+'</title></circle>').join('');
    const labels=series.filter((item,index)=>index===0||index===series.length-1||index%Math.max(1,Math.ceil(series.length/6))===0).map(item=>{const p=point(item,series.indexOf(item));return '<text class="dashboard-line-date" x="'+p.x.toFixed(1)+'" y="181" text-anchor="middle">'+shortDay(item.day)+'</text>'}).join('');
    const moneyLabels=series.map((item,index)=>({item,index})).filter(({item,index})=>series.length<=7||index===series.findIndex(d=>d.value===peak)&&peak>0).map(({item,index})=>{const p=point(item,index);return '<text class="dashboard-line-value" x="'+p.x.toFixed(1)+'" y="'+Math.max(16,p.y-10).toFixed(1)+'" text-anchor="middle">'+money(item.value)+'</text>'}).join('');
    return '<svg class="dashboard-line-svg" data-series-count="'+series.length+'" viewBox="0 0 720 196" aria-hidden="true" focusable="false">'+grid+'<path class="dashboard-line-area" d="'+area+'"></path><path class="dashboard-line-path" d="'+line+'"></path>'+dots+labels+moneyLabels+'</svg>';
  }
  function homeHtml() {
    return '<section id="dashboard-indicator-panel" class="dashboard-indicator-panel" aria-labelledby="dashboard-indicator-title"><div class="dashboard-panel-heading"><div><h2 id="dashboard-indicator-title">Indicadores e gráficos</h2><p>Resumo gerencial da unidade. Capacidade, lavagem e prontos refletem o estado atual; indicadores históricos vão até hoje.</p></div><strong id="dashboard-period-label" role="status" aria-live="polite">DEMO · dados fictícios</strong></div><div class="dashboard-periods" role="group" aria-label="Período dos indicadores">'+Object.entries(dashboardPeriods).map(([key,label])=>'<button type="button" data-dashboard-period="'+key+'" aria-pressed="'+String(key===dashboardPeriod)+'">'+label+'</button>').join('')+'</div><div class="dashboard-kpi-grid">'+[['agenda','Agendamentos'],['active','Em lavagem'],['bays','Boxes livres agora'],['ready','Prontos para retirada'],['received','Recebimentos'],['completed','Concluídos'],['customers','Clientes distintos atendidos'],['services','Limpezas concluídas']].map(([key,label])=>'<article class="dashboard-kpi" data-dashboard-kpi="'+key+'"><span>'+label+'</span><strong>Indisponível</strong><small>Somente dados fictícios</small></article>').join('')+'</div><div class="dashboard-chart-grid"><section class="dashboard-chart" aria-labelledby="dashboard-receipts-title"><h3 id="dashboard-receipts-title">Evolução diária de recebimentos</h3><div id="dashboard-receipts-chart" class="dashboard-bars" role="img" aria-label="Recebimentos diários por data real"></div><p class="dashboard-chart-note">Datas reais até hoje, sem datas futuras. Os comparativos de semana anterior, semana atual e mês atual permanecem independentes do filtro.</p></section><section class="dashboard-chart" aria-labelledby="dashboard-result-title"><h3 id="dashboard-result-title">Recebimentos e composição DEMO</h3><div id="dashboard-result-chart" class="dashboard-result-bars"></div><p class="dashboard-chart-note">Resultado DEMO, não é lucro contábil. Cancelados e anulados não entram no ledger exibido.</p></section></div><details class="dashboard-home-limits"><summary>DEMO, cobertura e limites</summary><p>Dados fictícios somente neste navegador. As funcionalidades operacionais permanecem nas abas do menu lateral, na ordem aprovada. Fonte indisponível aparece como “Indisponível”, nunca como zero implícito.</p></details></section>';
  }
  function renderDashboardData(doc,snapshot){
    const data=dashboardData(snapshot),label=doc.querySelector('#dashboard-period-label');
    if(label)label.textContent=data.available?((data.mode||'DEMO · dados fictícios')+' · '+(dashboardPeriods[dashboardPeriod]||'Hoje')):'Indisponível · fonte de dados fechada';
    doc.querySelectorAll('[data-dashboard-period]').forEach(button=>{const selected=button.dataset.dashboardPeriod===dashboardPeriod;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
    for(const key of ['agenda','active','bays','ready','received','completed','customers','services']){const node=doc.querySelector('[data-dashboard-kpi="'+key+'"] strong');const value=data.values[key];if(node)node.textContent=value===null||value===undefined?'Indisponível':String(value)}
    const fmt=value=>Number.isSafeInteger(value)?money(value):'Indisponível';
    const chart=doc.querySelector('#dashboard-receipts-chart');if(chart){
      const context=data.available?(()=>{try{return calendarDescriptor(demoSchedule.config)}catch{return null}})():null,daily=context&&validLocalDate(context.day)?dailyLedgerSeries(context.day,context.offset,dashboardPeriod):null;
      const comparisons=[['Semana anterior',data.previous],['Semana atual',data.currentWeek],['Mês atual',data.month]];
      const contextLabel=dashboardPeriod==='month'?'Mês atual, dia a dia':dashboardPeriod==='week'?'Semana até hoje':'Semana até hoje · filtro Hoje';
      chart.innerHTML=daily?'<p class="dashboard-series-context">'+contextLabel+'</p>'+dailyLineSvg(daily,contextLabel)+'<div class="dashboard-period-comparisons">'+comparisons.map(([name,value])=>'<span><strong>'+name+'</strong><b>'+fmt(value)+'</b></span>').join('')+'</div><ul class="dashboard-daily-values" aria-label="Valores textuais por dia">'+daily.map(item=>'<li><span>'+shortDay(item.day)+'</span><strong>'+money(item.value)+'</strong></li>').join('')+'</ul>':'<p role="status" class="dashboard-chart-unavailable">Indisponível: fonte de dados fechada.</p>';
      chart.setAttribute('aria-label',daily?daily.map(item=>shortDay(item.day)+': '+money(item.value)).join('; '):'Recebimentos diários indisponíveis');
    }
    const result=doc.querySelector('#dashboard-result-chart');if(result){
      const received=data.available&&Number.isSafeInteger(data.received)&&data.received>=0?data.received:null,expenses=data.available&&Number.isSafeInteger(data.expensesTotal)&&data.expensesTotal>=0?data.expensesTotal:null,profit=received!==null&&expenses!==null?received-expenses:null,denom=Math.max(1,received||0,expenses||0,profit===null?0:Math.abs(profit));
      const status=profit===null?'Indisponível':profit<0?'Déficit DEMO de '+money(Math.abs(profit))+'; composição percentual não aplicável.':profit===0?'Resultado DEMO zerado.':'Resultado DEMO positivo.';
      if(!data.available){result.innerHTML='<p role="status" class="dashboard-chart-unavailable">Indisponível: dados financeiros não disponíveis nesta sessão.</p>';result.setAttribute('role','img');result.setAttribute('aria-label','Dados financeiros indisponíveis.');return;}
      const stacked=received!==null&&received>0&&expenses!==null&&expenses<=received;
      result.innerHTML=`<div class="dashboard-result-total"><span>Total Recebimentos</span><strong>${fmt(received)}</strong></div><p class="dashboard-result-label">Resultado DEMO, não é lucro contábil</p>${stacked?`<div class="dashboard-result-stacked"><div class="dashboard-result-stack-track"><i class="result" style="width:${(profit/received*100).toFixed(3)}%">${profit/received>=0.15?`<span aria-hidden="true">${pctPt(profit,received)}</span>`:""}</i><i class="expense" style="width:${(expenses/received*100).toFixed(3)}%">${expenses/received>=0.15?`<span aria-hidden="true">${pctPt(expenses,received)}</span>`:""}</i></div><div class="dashboard-result-stack-legend"><span><b class="result-dot"></b>Resultado DEMO ${money(profit)} · ${pctPt(profit,received)}</span><span><b class="expense-dot"></b>Despesas ${money(expenses)} · ${pctPt(expenses,received)}</span></div></div>`:`<div class="dashboard-result-row"><span>Resultado DEMO, não é lucro contábil</span><strong>${profit===null?'Indisponível':money(profit)}</strong><div class="dashboard-result-track"><i class="${profit!==null&&profit<0?'negative':''}" style="width:${profit===null?0:Math.min(100,Math.abs(profit)/denom*100)}%"></i></div><small>${status}</small></div><div class="dashboard-result-row"><span>Despesas</span><strong>${fmt(expenses)}</strong><div class="dashboard-result-track"><i style="width:${expenses===null?0:Math.min(100,expenses/denom*100)}%"></i></div><small>${expenses===null?'Indisponível':'Despesas ativas pagas'}</small></div>`}`;
      result.setAttribute('role','img');result.setAttribute('aria-label',data.available?'Total Recebimentos '+fmt(received)+'. Resultado DEMO, não é lucro contábil: '+(profit===null?'Indisponível':money(profit))+'. Despesas: '+fmt(expenses)+'.':'Dados financeiros indisponíveis.');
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
    const allowed = ['aguardando', 'lavagem', 'acabamento', 'qualidade', 'pronto', 'entregue', 'cancelada'];
    if (orders.some(order => !order || typeof order !== 'object' || !allowed.includes(order.status))) return null;
    return {
      active: orders.filter(order => ['aguardando','lavagem','acabamento','qualidade','pronto'].includes(order.status)).length,
      waiting: orders.filter(order => order.status === 'aguardando' && order.bay == null).length,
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
    const assistant=doc.querySelector('#open-dashboard-assistant');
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
