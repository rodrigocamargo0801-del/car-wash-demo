/* Candidate-only, memory-only offer rehearsal. No order or financial writes. */
(function (root) {
  'use strict';
  const catalog = Object.freeze([
    Object.freeze({ id: 'vidros', name: 'Tratamento dos vidros', detail: 'Exemplo de cuidado complementar. Avaliação técnica e preço ainda não definidos.' }),
    Object.freeze({ id: 'bancos', name: 'Higienização dos bancos', detail: 'Exemplo de limpeza interna. Compatibilidade com o material precisa ser conferida.' }),
    Object.freeze({ id: 'protecao', name: 'Proteção da pintura', detail: 'Exemplo de proteção externa. Produto e condições de aplicação não definidos.' }),
  ]);
  const scenarios = Object.freeze([
    Object.freeze({ id: 'externa', name: 'Exemplo A · lavagem externa', included: Object.freeze([]) }),
    Object.freeze({ id: 'interior', name: 'Exemplo B · higienização interna com bancos', included: Object.freeze(['bancos']) }),
  ]);
  const initial = () => ({ scenario: 'externa', selected: [], phase: 'select', message: '' });
  function available(state) {
    const scenario = scenarios.find(item => item.id === state.scenario);
    if (!scenario) throw Error('Cenário fictício inválido.');
    return catalog.filter(item => !scenario.included.includes(item.id));
  }
  function transition(state, action) {
    if (action.type === 'reset') return initial();
    if (action.type === 'scenario') {
      if (!scenarios.some(item => item.id === action.id)) throw Error('Cenário fictício inválido.');
      return { ...initial(), scenario: action.id };
    }
    if (action.type === 'toggle') {
      if (state.phase !== 'select') return state;
      if (!available(state).some(item => item.id === action.id)) throw Error('Serviço indisponível ou já incluído no exemplo.');
      const ids = new Set(state.selected);
      if (action.checked) ids.add(action.id); else ids.delete(action.id);
      return { ...state, selected: catalog.filter(item => ids.has(item.id)).map(item => item.id), message: '' };
    }
    if (action.type === 'review') {
      if (state.phase !== 'select') return state;
      if (!state.selected.length) return { ...state, message: 'Selecione pelo menos um adicional para revisar.' };
      if (new Set(state.selected).size !== state.selected.length || state.selected.some(id => !available(state).some(item => item.id === id))) throw Error('Seleção inválida. Reinicie a simulação.');
      return { ...state, phase: 'review', message: '' };
    }
    if (action.type === 'back' && state.phase === 'review') return { ...state, phase: 'select', message: '' };
    if (['accept', 'decline'].includes(action.type) && state.phase === 'review') {
      return { ...state, phase: action.type === 'accept' ? 'accepted' : 'declined', message: '' };
    }
    return state;
  }
  const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  function html(state) {
    const scenario = scenarios.find(item => item.id === state.scenario);
    const chosen = catalog.filter(item => state.selected.includes(item.id));
    const choosing = state.phase === 'select';
    return `<section class="additional-services" aria-labelledby="additional-heading"><div class="additional-banner"><span class="eyebrow">NOVA ABA · PRÉVIA DE DEMONSTRAÇÃO</span><h2 id="additional-heading" tabindex="-1">Serviços adicionais</h2><p>Ensaie uma oferta complementar, sem alterar o atendimento.</p><strong>DEMONSTRAÇÃO ISOLADA · SEM COBRANÇA</strong><p>Seleção manual, não recomendação de IA. Catálogo fictício, sem preços comerciais aprovados. Não envia mensagens nem altera OS, agenda, estoque ou caixa.</p><p>Estes controles ensaiam a oferta. O vínculo didático opcional fica em seção separada abaixo e exige outra ação explícita.</p></div><div class="additional-layout"><section class="overview-panel"><h3>${choosing ? '1. Monte o exemplo' : state.phase === 'review' ? '2. Revise a oferta fictícia' : '3. Resultado simulado'}</h3>${choosing ? `<label>Cenário fictício<select id="additional-scenario">${scenarios.map(item => `<option value="${item.id}" ${state.scenario === item.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label><p>Nenhum cliente ou veículo real é utilizado. Trocar de cenário limpa a seleção.</p>${scenario.included.length ? '<p class="directory-note">Higienização dos bancos já está incluída neste exemplo e não será oferecida novamente.</p>' : ''}<div class="additional-catalog">${available(state).map(item => `<label class="additional-card"><input type="checkbox" data-additional-item="${item.id}" ${state.selected.includes(item.id) ? 'checked' : ''}><span><strong>${esc(item.name)}</strong><small>${esc(item.detail)}</small><em>Preço a definir · não calculado</em></span></label>`).join('')}</div><button type="button" class="primary" data-additional-action="review">Revisar oferta simulada</button>` : `<p>${esc(scenario.name)}</p><ul>${chosen.map(item => `<li>${esc(item.name)}</li>`).join('')}</ul>${state.phase === 'review' ? '<p>Em um atendimento real, disponibilidade, duração, preço e autorização do cliente precisariam ser definidos antes de incluir serviços.</p><div class="entry-actions"><button type="button" class="primary" data-additional-action="accept">Simular aceite</button><button type="button" data-additional-action="decline">Simular recusa</button><button type="button" data-additional-action="back">Voltar à seleção</button></div>' : `<p class="directory-note" role="status"><strong>${state.phase === 'accepted' ? 'Aceite fictício demonstrado.' : 'Recusa fictícia demonstrada.'}</strong> Nenhum serviço foi adicionado a uma OS. Nada foi cobrado, enviado ou salvo por estes botões de ensaio.</p><button type="button" data-additional-action="reset">Nova simulação</button>`}`}</section><section class="overview-panel additional-summary" aria-label="Resumo da simulação"><h3>Resumo da oferta</h3><p><strong>${chosen.length}</strong> adicional(is) selecionado(s)</p><p>Valor dos adicionais: <strong>não calculado</strong></p><p>Total do atendimento: <strong>não calculado</strong></p><p>Preço a definir não significa grátis. Nenhum valor fictício é somado à OS.</p><hr><p>O rascunho existe apenas nesta tela e é descartado ao sair ou recarregar.</p><button type="button" data-additional-action="reset">Cancelar e limpar simulação</button><button type="button" data-view="operation">Voltar à visão geral</button></section></div><p id="additional-feedback" role="status" aria-live="polite">${esc(state.message)}</p></section>`;
  }
  root.LaviaAdditionalServices = Object.freeze({ catalog, scenarios, initial, available, transition, html });
})(globalThis);
