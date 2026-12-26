/* Local DEMO presentation. Existing controls retain their original handlers. */
(function (root) {
  'use strict';
  const statuses = Object.freeze(['scheduled', 'confirmed', 'arrived', 'in_service', 'completed', 'cancelled', 'no_show']);
  const tabs = Object.freeze([['all', 'Todos'], ['not_arrived', 'A chegar'], ['arrived', 'Recebidos'], ['in_service', 'Em atendimento'], ['completed', 'Concluídos']].map(Object.freeze));
  function matchesStatus(status, filter) {
    return filter === 'all' || (filter === 'not_arrived' ? ['scheduled', 'confirmed'].includes(status) : filter === status);
  }
  function counts(rows) {
    if (!Array.isArray(rows)) return null;
    const result = { all: rows.length, active: 0, not_arrived: 0, scheduled: 0, confirmed: 0, arrived: 0, in_service: 0, completed: 0, cancelled: 0, no_show: 0 };
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || typeof row !== 'object' || !statuses.includes(row.status)) return null;
      result[row.status]++;
      if (!['cancelled', 'no_show'].includes(row.status)) result.active++;
      if (['scheduled', 'confirmed'].includes(row.status)) result.not_arrived++;
    }
    return result;
  }
  function text(value, fallback) { return typeof value === 'string' && value.trim() ? value : fallback; }
  function rowSummary(row, labels) {
    return { time: text(row?.local_time, 'Horário não informado'), model: text(row?.model, 'Veículo a confirmar'), plate: text(row?.plate, 'Placa a confirmar'), service: text(row?.service_name, 'Serviço não informado'), status: Object.hasOwn(labels, row?.status) ? labels[row.status] : 'Situação não determinada' };
  }
  function node(doc, tag, className, value) {
    const element = doc.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  }
  let originalTools = null, toolsNode = null, reviewNode = null, previousDay = null, expanded = new Set(), infoOpen = false, metricsOpen = false;
  function prepare(doc, state) {
    doc.querySelectorAll('.agenda-day-row-details').forEach(details => {
      if (details.open) expanded.add(details.dataset.bookingKey); else expanded.delete(details.dataset.bookingKey);
    });
    const info = doc.querySelector('#agenda-day-week-info'); if (info) infoOpen = info.open;
    const metrics = doc.querySelector('#agenda-day-other-metrics'); if (metrics) metricsOpen = metrics.open;
    delete doc.body.dataset.agendaDayLayout;
    if (state.view === 'agenda' && state.subview === 'reservations' && !state.persistent) return;
    if (originalTools && toolsNode) {
      doc.querySelector('#agenda-day-caption')?.remove();
      if (reviewNode) originalTools.find(item => item.matches('.agenda-date-controls'))?.append(reviewNode);
      toolsNode.replaceChildren(...originalTools);
      originalTools = null; toolsNode = null; reviewNode = null;
    }
    if (state.view === 'agenda') {
      const title = doc.querySelector('#title'); if (title) title.textContent = 'Agenda';
      const section = doc.querySelector('#section-title'); if (section) section.textContent = 'Agendamentos da unidade';
    }
  }
  function organizeTools(doc, dayLabel) {
    const tools = doc.querySelector('#agenda-tools');
    if (!tools) return;
    if (!originalTools) {
      toolsNode = tools; originalTools = [...tools.children];
      const dates = tools.querySelector('.agenda-date-controls');
      const create = tools.querySelector('[data-agenda-cadastro-note]');
      if (!dates || !create) { originalTools = null; toolsNode = null; return; }
      const extra = node(doc, 'details', 'agenda-day-extra'); extra.id = 'agenda-day-extra';
      extra.append(node(doc, 'summary', '', 'Mais filtros e opções'));
      const fields = node(doc, 'div', 'agenda-day-extra-fields');
      reviewNode = dates.querySelector('#open-reservation-review-agenda'); if (reviewNode) fields.append(reviewNode);
      originalTools.filter(item => item !== dates && item !== create).forEach(item => fields.append(item));
      extra.append(fields);
      tools.replaceChildren(dates, create, extra);
      const caption = node(doc, 'p', 'agenda-day-caption'); caption.id = 'agenda-day-caption'; dates.prepend(caption);
      const previous = dates.querySelector('[data-agenda-shift="-1"]'); if (previous) previous.textContent = '‹ Dia anterior';
      const next = dates.querySelector('[data-agenda-shift="1"]'); if (next) next.textContent = 'Próximo dia ›';
    }
    const caption = doc.querySelector('#agenda-day-caption'); if (caption) caption.textContent = dayLabel;
  }
  function present(doc, options) {
    const { rows, visible, day, today, dayLabel, filter, labels } = options;
    const content = doc.querySelector('#content'), list = content?.querySelector('.booking-list');
    if (!content || !list || !Array.isArray(visible)) return false;
    const cards = [...list.querySelectorAll(':scope > .booking-card')];
    if (cards.length !== visible.length) return false;
    if (day !== previousDay) { expanded = new Set(); previousDay = day; }
    doc.body.dataset.agendaDayLayout = 'on';
    doc.querySelector('#title').textContent = day === today ? 'Agendamentos de hoje' : 'Agendamentos do dia';
    doc.querySelector('#section-title').textContent = 'Carros previstos e situação das reservas';
    organizeTools(doc, dayLabel);
    const totals = counts(rows), metrics = doc.querySelector('#metrics');
    const priorMetrics = [...metrics.children];
    metrics.replaceChildren();
    for (const [label, key, hint] of [[day === today ? 'Reservas de hoje' : 'Reservas do dia', 'active', 'Sem canceladas e faltas registradas.'], ['Ainda não chegaram', 'not_arrived', 'Agendados + confirmados; chegada não registrada.'], ['Em atendimento', 'in_service', 'Situação registrada na reserva.']]) {
      const metric = node(doc, 'div', 'metric'); metric.append(node(doc, 'span', '', label), node(doc, 'strong', '', totals ? String(totals[key]) : 'Não determinado'), node(doc, 'small', '', hint)); metrics.append(metric);
    }
    const overview = node(doc, 'section', 'agenda-day-overview'); overview.id = 'agenda-day-overview';
    const heading = node(doc, 'h2', '', day === today ? 'Carros previstos para hoje' : 'Carros previstos para o dia'); heading.id = 'agenda-day-heading'; overview.setAttribute('aria-labelledby', heading.id); overview.append(heading);
    const quick = node(doc, 'div', 'agenda-day-tabs'); quick.setAttribute('aria-label', 'Filtrar reservas por situação');
    for (const [value, label] of tabs) {
      const button = node(doc, 'button', '', label + (totals ? ' · ' + totals[value] : '')); button.type = 'button'; button.dataset.agendaDayFilter = value; button.id = 'agenda-day-tab-' + value; button.setAttribute('aria-pressed', String(filter === value)); quick.append(button);
    }
    overview.append(quick);
    const count = node(doc, 'p', 'agenda-day-result', visible.length + ' de ' + rows.length + ' reservas do dia nesta busca. Os totais acima descrevem o dia inteiro.'); count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite'); overview.append(count);
    if (!totals) overview.append(node(doc, 'p', 'directory-note', 'Situações incompletas ou não reconhecidas: contagens não determinadas. Confira os registros, sem presumir presença ou ausência.'));
    const headers = node(doc, 'div', 'agenda-day-column-heads'); headers.setAttribute('aria-hidden', 'true');
    ['Horário', 'Carro', 'Placa', 'Serviço', 'Situação', 'Reserva'].forEach(label => headers.append(node(doc, 'span', '', label))); overview.append(headers);
    const compactList = node(doc, 'div', 'agenda-day-list');
    cards.forEach((card, index) => {
      const item = visible[index], summary = rowSummary(item, labels);
      const row = node(doc, 'article', 'agenda-day-row');
      [['Horário', summary.time], ['Carro', summary.model], ['Placa', summary.plate], ['Serviço', summary.service], ['Situação', summary.status]].forEach(([label, value], column) => {
        const cell = node(doc, 'div', 'agenda-day-cell'); cell.append(node(doc, 'span', 'agenda-day-cell-label', label));
        const valueNode = node(doc, column === 1 ? 'h3' : 'span', column === 4 ? 'agenda-day-status' : '', value);
        if (column === 4 && statuses.includes(item.status)) valueNode.classList.add('booking-' + item.status);
        cell.append(valueNode); row.append(cell);
      });
      const actions = node(doc, 'div', 'agenda-day-main-action');
      const detail = card.querySelector('[data-booking-detail]'); if (detail) actions.append(detail);
      row.append(actions);
      const more = node(doc, 'details', 'agenda-day-row-details'); more.dataset.bookingKey = String(item.id); more.open = expanded.has(more.dataset.bookingKey);
      more.append(node(doc, 'summary', '', 'Mais dados e ações da reserva'), card); row.append(more); compactList.append(row);
    });
    if (!cards.length) compactList.append(...list.childNodes);
    overview.append(compactList);
    overview.append(node(doc, 'p', 'agenda-day-note', '“Confirmado” ainda não significa que o carro chegou. “Recebido” é o registro de chegada ao pátio. As situações dependem dos registros manuais.'));
    list.replaceWith(overview);
    const other = node(doc, 'details', 'agenda-day-extra'); other.id = 'agenda-day-other-metrics'; other.open = metricsOpen; other.append(node(doc, 'summary', '', 'Outros indicadores do dia'));
    const oldMetrics = node(doc, 'div', 'metrics agenda-day-old-metrics'); oldMetrics.append(...priorMetrics); other.append(oldMetrics); content.append(other);
    const info = node(doc, 'details', 'agenda-day-extra'); info.id = 'agenda-day-week-info'; info.open = infoOpen; info.append(node(doc, 'summary', '', 'Semana e informações da agenda'));
    [...content.children].filter(item => item.matches('.week-picker, .directory-note, a, p[role="status"]')).forEach(item => info.append(item)); content.append(info);
    return true;
  }
  root.CarWashAgendaDay = Object.freeze({ statuses, tabs, matchesStatus, counts, rowSummary, prepare, present });
})(globalThis);
