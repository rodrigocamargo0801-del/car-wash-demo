/* Read-only contact/order links. No storage, requests, edits or identity inference. */
(function (root) {
  'use strict';
  const states = Object.freeze({ unlinked: 'Sem contato vinculado', active: 'Contato ativo', archived: 'Contato arquivado', missing: 'ID de contato não encontrado' });
  const stages = Object.freeze({ aguardando: 'Aguardando', lavagem: 'Em lavagem', acabamento: 'Acabamento', qualidade: 'Qualidade', pronto: 'Pronto', entregue: 'Entregue', cancelada: 'Cancelada' });
  const unavailable = 'Consulta indisponível: fonte ausente, incompleta ou inconsistente. Nenhum total parcial foi apresentado. Os registros não foram alterados.';
  const stale = 'Os dados ou a sessão mudaram. Volte à lista de contatos para montar uma nova consulta. Nenhum registro foi alterado.';
  const id = value => typeof value === 'string' && value.length <= 128 && Boolean(value.trim());
  const text = value => typeof value === 'string' ? value : '';
  const esc = value => text(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  function collection(rows) {
    if (!Array.isArray(rows)) return false;
    const seen = new Set();
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row) || !id(row.id) || seen.has(row.id)) return false;
      seen.add(row.id);
    }
    return true;
  }
  function project(people, orders) {
    try {
      if (!collection(people) || !collection(orders)) return { ok: false, error: unavailable };
      if (people.some(person => typeof person.name !== 'string' || !person.name.trim() || typeof person.active !== 'boolean')) return { ok: false, error: unavailable };
      const contacts = new Map(people.map(person => [person.id, person]));
      const counts = { all: orders.length, unlinked: 0, active: 0, archived: 0, missing: 0 };
      const rows = [];
      for (const order of orders) {
        if (typeof order.plate !== 'string' || typeof order.customer !== 'string' || !Object.hasOwn(stages, order.status)) return { ok: false, error: unavailable };
        const link = order.contact_id;
        const absent = link === undefined || link === null || link === '';
        if (!absent && !id(link)) return { ok: false, error: unavailable };
        const person = absent ? null : contacts.get(link);
        const state = absent ? 'unlinked' : !person ? 'missing' : person.active ? 'active' : 'archived';
        counts[state]++;
        rows.push({ id: order.id, plate: order.plate, customer: order.customer, status: order.status, contactId: absent ? '' : link, contactName: person ? person.name : '', state });
      }
      return { ok: true, counts, rows };
    } catch { return { ok: false, error: unavailable }; }
  }
  function select(result, { state = 'all', stage = 'all', query = '', page = 0 } = {}) {
    if (!result?.ok) return { ok: false, error: result?.error || unavailable };
    if (!(state === 'all' || Object.hasOwn(states, state)) || !['all', 'open', 'delivered'].includes(stage) || typeof query !== 'string' || query.length > 128 || !Number.isSafeInteger(page) || page < 0) return { ok: false, error: 'Confira os filtros da consulta.' };
    const term = normalize(query);
    const rows = result.rows.filter(row => (state === 'all' || row.state === state) && (stage === 'all' || stage === 'delivered' && row.status === 'entregue' || stage === 'open' && ['aguardando','lavagem','acabamento','qualidade','pronto'].includes(row.status)) && (!term || normalize([row.id, row.plate, row.customer, row.contactId, row.contactName].join(' ')).includes(term)));
    const pages = Math.max(1, Math.ceil(rows.length / 20));
    const current = Math.min(page, pages - 1);
    return { ok: true, total: rows.length, page: current, pages, rows: rows.slice(current * 20, current * 20 + 20) };
  }
  function snapshot(context) {
    try {
      if (!context?.allowed) return null;
      return JSON.stringify([context.scope, context.people, context.orders]);
    } catch { return null; }
  }
  function rowsHtml(selection) {
    if (!selection.ok) return '<p role="alert">' + esc(selection.error) + '</p>';
    if (!selection.rows.length) return '<p>Nenhuma OS corresponde aos filtros desta consulta.</p>';
    return selection.rows.map(row => '<article class="vehicle-record" style="min-width:0;overflow-wrap:anywhere"><h4>' + esc(row.plate || 'Placa não informada') + '</h4><p><strong>' + esc(states[row.state]) + '</strong> · ' + esc(stages[row.status]) + '</p><dl><dt>ID da OS</dt><dd>' + esc(row.id) + '</dd><dt>Nome registrado na OS</dt><dd>' + esc(row.customer || 'Não informado') + '</dd><dt>ID do contato vinculado</dt><dd>' + esc(row.contactId || 'Não informado') + '</dd><dt>Nome no cadastro atual</dt><dd>' + esc(row.contactName || 'Não disponível') + '</dd></dl></article>').join('');
  }
  function mount(parent, getContext) {
    if (!parent || typeof getContext !== 'function') return null;
    let context;
    try { context = getContext(); } catch { return null; }
    const key = snapshot(context);
    if (key === null) return null;
    const result = project(context.people, context.orders);
    const panel = parent.ownerDocument.createElement('details');
    panel.className = 'vehicle-record'; panel.setAttribute('data-contact-links-review', '');
    panel.innerHTML = '<summary style="min-height:44px;padding:10px 0;cursor:pointer"><strong>Conferir vínculos de clientes nas OS</strong></summary><p>Consulta dos dados DEMO já carregados. Cadastro é opcional: uma OS sem contato não é automaticamente um erro. O ID exato é a única ligação; nomes, telefones e placas iguais não unem pessoas.</p><p>Contato arquivado continua no histórico. ID não encontrado significa apenas que o cadastro não está nesta coleção carregada, não que foi excluído. Não corrige vínculos, não envia mensagens e não grava dados.</p><p>Filtros independentes da lista de contatos acima. A ordem original das OS é mantida; não representa ordem cronológica.</p><p data-link-counts></p><div class="form-grid"><label>Vínculo<select data-link-state><option value="all">Todos os vínculos</option>' + Object.entries(states).map(([value, label]) => '<option value="' + value + '">' + esc(label) + '</option>').join('') + '</select></label><label>Atendimentos<select data-link-stage><option value="all">Todos</option><option value="open">Ainda não entregues</option><option value="delivered">Entregues</option></select></label></div><form data-link-form><label>Buscar nesta consulta<input data-link-query maxlength="128" placeholder="Placa, nome ou ID da OS/contato" autocomplete="off"></label><div class="actions"><button type="submit">Aplicar busca</button><button type="button" data-link-reset>Limpar filtros</button></div></form><p data-link-status role="status" aria-live="polite" aria-atomic="true"></p><div data-link-results class="vehicle-directory"></div><div class="actions"><button type="button" data-link-prev>Página anterior</button><button type="button" data-link-next>Próxima página</button></div>';
    parent.append(panel);
    const node = selector => panel.querySelector(selector);
    let page = 0, appliedQuery = '', valid = true;
    function current() {
      let next = null;
      try { next = snapshot(getContext()); } catch { /* invalidated below */ }
      if (valid && panel.isConnected && key === next) return true;
      valid = false;
      node('[data-link-counts]').textContent = '';
      node('[data-link-results]').replaceChildren();
      node('[data-link-status]').textContent = stale;
      panel.querySelectorAll('input,select,button').forEach(control => { control.disabled = true; });
      return false;
    }
    function render() {
      if (!current()) return;
      const selected = select(result, { state: node('[data-link-state]').value, stage: node('[data-link-stage]').value, query: appliedQuery, page });
      node('[data-link-counts]').textContent = result.ok ? result.counts.all + ' OS carregadas: ' + Object.entries(states).map(([state, label]) => result.counts[state] + ' ' + label.toLocaleLowerCase('pt-BR')).join(' · ') + '.' : '';
      node('[data-link-results]').innerHTML = rowsHtml(selected);
      node('[data-link-status]').textContent = selected.ok ? selected.total + ' OS no filtro · Página ' + (selected.page + 1) + ' de ' + selected.pages + (appliedQuery ? ' · Busca aplicada: ' + appliedQuery : ' · Sem busca aplicada') + '. Dados carregados, sem nova leitura do banco.' : selected.error;
      if (selected.ok) page = selected.page;
      node('[data-link-prev]').disabled = !selected.ok || page === 0;
      node('[data-link-next]').disabled = !selected.ok || page >= selected.pages - 1;
    }
    node('[data-link-state]').addEventListener('change', () => { page = 0; render(); });
    node('[data-link-stage]').addEventListener('change', () => { page = 0; render(); });
    node('[data-link-form]').addEventListener('submit', event => { event.preventDefault(); appliedQuery = node('[data-link-query]').value; page = 0; render(); });
    node('[data-link-reset]').addEventListener('click', () => { if (!current()) return; node('[data-link-state]').value = 'all'; node('[data-link-stage]').value = 'all'; node('[data-link-query]').value = ''; appliedQuery = ''; page = 0; render(); });
    node('[data-link-prev]').addEventListener('click', () => { if (page > 0) page--; render(); });
    node('[data-link-next]').addEventListener('click', () => { page++; render(); });
    panel.addEventListener('toggle', () => { if (panel.open) current(); });
    render();
    return panel;
  }
  root.LaviaContactLinks = Object.freeze({ project, select, snapshot, rowsHtml, mount });
})(globalThis);
