/* Isolated DEMO planning only. Pure state and HTML; no persistence or external effects. */
(function (root) {
  'use strict';
  const catalog = Object.freeze([
    Object.freeze({ id: 'externa', name: 'Lavagem externa' }),
    Object.freeze({ id: 'completa', name: 'Lavagem completa' }),
    Object.freeze({ id: 'interna', name: 'Higienização interna' }),
  ]);
  const periods = Object.freeze({ undefined: 'A definir', monthly: 'Mensal' });
  const initial = () => ({ phase: 'edit', name: '', period: '', price: null, status: 'inactive', items: catalog.map(item => ({ id: item.id, quantity: 0 })), message: '' });
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function check(state) {
    if (!state || !['edit', 'review'].includes(state.phase) || typeof state.name !== 'string' || state.name.length > 80 || /[\u0000-\u001f\u007f]/.test(state.name) || !['', 'undefined', 'monthly'].includes(state.period) || state.price !== null || state.status !== 'inactive') throw Error('Rascunho DEMO inválido.');
    if (!Array.isArray(state.items) || state.items.length !== catalog.length || new Set(state.items.map(item => item && item.id)).size !== catalog.length) throw Error('Serviços duplicados ou inválidos.');
    for (const item of state.items) if (!item || !catalog.some(service => service.id === item.id) || !Number.isInteger(item.quantity) || item.quantity < 0 || item.quantity > 100) throw Error('Quantidade deve ser um inteiro de 0 a 100 por período.');
    if (state.phase === 'review' && (!state.name.trim() || !state.period || !state.items.some(item => item.quantity > 0))) throw Error('Revisão incompleta.');
    return { phase: state.phase, name: state.name, period: state.period, price: null, status: 'inactive', items: catalog.map(service => ({ id: service.id, quantity: state.items.find(item => item.id === service.id).quantity })), message: '' };
  }
  function transition(state, action) {
    if (!action || typeof action.type !== 'string') throw Error('Ação inválida.');
    if (action.type === 'cancel') return initial();
    const next = check(state);
    if (action.type === 'edit') return { ...next, phase: 'edit' };
    if (action.type === 'review') {
      if (!next.name.trim()) throw Error('Informe um nome fictício para o plano.');
      if (!next.period) throw Error('Escolha Mensal ou A definir para a periodicidade.');
      if (!next.items.some(item => item.quantity > 0)) throw Error('Inclua ao menos um serviço com quantidade maior que zero.');
      return { ...next, name: next.name.trim(), phase: 'review' };
    }
    if (next.phase !== 'edit') throw Error('Clique em Alterar rascunho antes de editar.');
    if (action.type === 'name') {
      if (typeof action.value !== 'string' || action.value.length > 80 || /[\u0000-\u001f\u007f]/.test(action.value)) throw Error('Nome fictício: máximo de 80 caracteres, sem controles.');
      return { ...next, name: action.value };
    }
    if (action.type === 'period') {
      if (!Object.prototype.hasOwnProperty.call(periods, action.value) || typeof action.value !== 'string') throw Error('Periodicidade inválida.');
      return { ...next, period: action.value };
    }
    if (action.type === 'quantity') {
      if (!catalog.some(item => item.id === action.id) || !Number.isInteger(action.value) || action.value < 0 || action.value > 100) throw Error('Quantidade deve ser um inteiro de 0 a 100 por período.');
      return { ...next, items: next.items.map(item => item.id === action.id ? { ...item, quantity: action.value } : item) };
    }
    throw Error('Ação inválida.');
  }
  function html(state) {
    const current = check(state);
    const notice = '<p>DEMO · Rascunho inativo e isolado. Não cria adesão, desconto, estoque, ordem de serviço ou pagamento. Só o botão Salvar grava este rascunho DEMO no navegador e perfil atuais; não sincroniza com servidor. Alterações não salvas exigem confirmação antes de sair.</p>';
    const price = '<p><strong>Preço:</strong> não definido. Nenhuma cobrança ou condição comercial foi aprovada.</p>';
    if (current.phase === 'review') return '<section aria-labelledby="plan-draft-title"><h3 id="plan-draft-title" tabindex="-1">Revisar rascunho do plano</h3>' + notice + '<p><strong>Nome fictício:</strong> ' + esc(current.name) + '</p><p><strong>Periodicidade:</strong> ' + periods[current.period] + '</p>' + (current.period === 'undefined' ? '<p role="status">Periodicidade ainda a definir. As quantidades são por período, cuja duração não foi estabelecida.</p>' : '') + price + '<ul>' + current.items.filter(item => item.quantity > 0).map(item => '<li>' + esc(catalog.find(service => service.id === item.id).name) + ': ' + item.quantity + ' unidade(s) por período' + (current.period === 'monthly' ? ' mensal' : ' a definir') + '</li>').join('') + '</ul><button type="button" data-plan-action="edit">Alterar rascunho</button> <button type="button" data-plan-action="cancel">Descartar alterações não salvas</button></section>';
    return '<section aria-labelledby="plan-draft-title"><h3 id="plan-draft-title" tabindex="-1">Planejar um plano de lavagem · DEMO</h3>' + notice + '<label for="plan-draft-name">Nome fictício do plano</label><input id="plan-draft-name" data-plan-field="name" maxlength="80" placeholder="Plano exemplo" autocomplete="off" value="' + esc(current.name) + '"><label for="plan-draft-period">Periodicidade</label><select id="plan-draft-period" data-plan-field="period"><option value="" disabled' + (!current.period ? ' selected' : '') + '>Escolha uma opção</option>' + Object.entries(periods).map(([value,label]) => '<option value="' + value + '"' + (current.period === value ? ' selected' : '') + '>' + label + '</option>').join('') + '</select>' + price + '<fieldset><legend>Serviços de exemplo · quantidades por período</legend><p>Use zero para não incluir um serviço. Cada quantidade é independente; não há cálculo de preço.</p>' + current.items.map(item => '<label for="plan-draft-' + item.id + '">' + esc(catalog.find(service => service.id === item.id).name) + ' · unidades por período</label><input id="plan-draft-' + item.id + '" data-plan-quantity="' + item.id + '" type="number" min="0" max="100" step="1" inputmode="numeric" value="' + item.quantity + '">').join('') + '</fieldset><button type="button" data-plan-action="review">Revisar rascunho</button> <button type="button" data-plan-action="cancel">Descartar alterações não salvas</button></section>';
  }
  const validateDraft = value => { const clean=check(value); if(clean.phase!=='review')throw Error('Revise o rascunho antes de salvar.'); return clean; };
  const api = Object.freeze({ initial, transition, html, catalog, validateDraft });
  root.LaviaPlanDraft = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
