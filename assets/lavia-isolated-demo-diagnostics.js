/* Volatile DEMO observations only. No storage, network, payloads or recovery. */
(function (root) {
  'use strict';
  const labels = Object.freeze({
    page_error: 'Evento de erro reportado na janela desta página. Origem e causa não determinadas; pode envolver dependências.',
    page_rejection: 'Evento de rejeição não tratada reportado na janela desta página. Origem e causa não determinadas.',
    page_limited: 'Limite de observações de eventos da página atingido. Eventos adicionais descartados; não há contagem total.',
    read_ok: 'Documento lido; estrutura básica reconhecida. Não valida cada registro.',
    read_empty: 'Nenhum documento salvo nesta abertura inicial. Isso não testa gravação.',
    read_unexpected: 'A consulta de leitura não pôde ser concluída. Causa não classificada; nenhum detalhe bruto foi retido.',
    read_denied: 'Não foi possível ler o armazenamento nesta tentativa; causa exata não determinada.',
    read_missing: 'Documento antes salvo não está mais disponível nesta aba.',
    read_json: 'Documento local ilegível como JSON.',
    read_format: 'Formato ou revisão do documento não reconhecidos.',
    read_contacts: 'Formato da coleção de contatos não reconhecido.',
    read_requests: 'Formato do registro de recebimentos não reconhecido.',
    write_conflict: 'Gravação recusada: revisão diferente da observada nesta aba.',
    write_revision: 'Gravação recusada: limite ou revisão inválida.',
    write_failed: 'Falha na tentativa normal de gravação. Causa exata não determinada; não é diagnóstico confirmado de quota.',
  });
  const sources = Object.freeze({ read: 'Leitura do documento DEMO', commit: 'Tentativa normal de salvar DEMO', page: 'Evento da janela desta página — origem não determinada' });
  const datasets = new Set(['scenario', 'stages', 'returns', 'incidents','flow', 'legacy']);
  let scope = null, reading = null, writing = null, history = [], preparedReport = '';
  const reportLimit = 10000;
  let pageWindowStart = null, pageAccepted = 0, pageLimitMarked = false;
  function reset() { scope = null; reading = null; writing = null; history = []; preparedReport = ''; pageWindowStart = null; pageAccepted = 0; pageLimitMarked = false; }
  function sync(epoch, dataset) {
    if (!Number.isSafeInteger(epoch) || epoch < 0 || !datasets.has(dataset)) { reset(); return false; }
    const next = epoch + ':' + dataset;
    if (scope !== next) { reset(); scope = next; }
    return true;
  }
  function allowed(category, source) {
    return Object.hasOwn(labels, category) && Object.hasOwn(sources, source) &&
      ((category.startsWith('read_') && source === 'read') || (category.startsWith('write_') && source === 'commit') || (category.startsWith('page_') && source === 'page'));
  }
  function append(category, source) {
    const invalidated = Boolean(preparedReport);
    preparedReport = '';
    const observation = { category, source, at: new Date().toISOString() };
    if (category.startsWith('read_')) reading = observation;
    else if (category.startsWith('write_')) writing = observation;
    if (category === 'read_ok' || category === 'read_empty') return invalidated;
    const last = history.at(-1);
    if (last?.category === category && last.source === source) { last.at = observation.at; last.repeats = Math.min(999, last.repeats + 1); }
    else { history.push({ ...observation, repeats: 1 }); history = history.slice(-20); }
    return invalidated;
  }
  function record(category, source, epoch, dataset) {
    if (!allowed(category, source) || source === 'page' || !sync(epoch, dataset)) return;
    append(category, source);
  }
  function observePage(kind, epoch, dataset) {
    if (!['error', 'unhandledrejection'].includes(kind) || !sync(epoch, dataset)) return null;
    const now = typeof root.performance?.now === 'function' ? root.performance.now() : Date.now();
    if (!Number.isFinite(now)) return null;
    if (pageWindowStart === null || now < pageWindowStart || now - pageWindowStart >= 60000) { pageWindowStart = now; pageAccepted = 0; pageLimitMarked = false; }
    let category;
    if (pageAccepted < 10) { pageAccepted++; category = kind === 'error' ? 'page_error' : 'page_rejection'; }
    else if (!pageLimitMarked) { pageLimitMarked = true; category = 'page_limited'; }
    else return null;
    return append(category, 'page') ? 'report-invalidated' : 'recorded';
  }
  function snapshot(epoch, dataset) {
    sync(epoch, dataset);
    return JSON.parse(JSON.stringify({ reading, writing, history }));
  }
  function valid(item) { return item && allowed(item.category, item.source) && typeof item.at === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(item.at); }
  function reportLine(item) {
    return valid(item) ? `${labels[item.category]} | Fonte: ${sources[item.source]} | Observado: ${item.at} (UTC)` : 'Não observado nesta sessão.';
  }
  function prepare(epoch, dataset, persistent = false) {
    if (!sync(epoch, dataset)) return '';
    const state = snapshot(epoch, dataset);
    const lines = [
      'RELATÓRIO LOCAL SANITIZADO — DEMO',
      'Preparação parcial de diagnóstico, não agente IA nem monitoramento contínuo.',
      'Somente observações desta aba/sessão. Nenhum dado foi enviado ao suporte.',
      persistent ? 'Modo de agenda persistente selecionado: este relatório NÃO diagnostica o servidor.' : 'Fontes: documento local DEMO e eventos da própria janela; origem/causa dos eventos não determinadas. Sem acesso a servidor.',
      'Leitura não prova gravação nem valida todos os registros. Ausência de falha observada não comprova saúde completa.',
      'ÚLTIMA LEITURA OBSERVADA', reportLine(state.reading),
      'GRAVAÇÃO', state.writing ? reportLine(state.writing) + ' Falha histórica, não verificação do estado atual.' : 'Escrita não testada por este diagnóstico; nenhuma falha de gravação observada nesta sessão.',
      'EVENTOS DESTA ABA', reportLine(state.history.filter(item => item.source === 'page').at(-1)),
      'Observação passiva enquanto a página está aberta e a sessão DEMO ativa; sem monitoramento remoto. Recursos, outras janelas e eventos sintéticos são ignorados. Até 10 eventos por 60 s e um aviso de limite; não é contagem total nem prova de ausência de falhas.',
      'INTEGRAÇÕES', 'WhatsApp e pagamentos online não conectados nesta demonstração; disponibilidade não testada.',
      'HISTÓRICO VOLÁTIL — até 20 grupos; repetições consecutivas limitadas a 999',
      ...state.history.slice().reverse().map(item => reportLine(item) + ' | Repetições: ' + item.repeats),
      state.history.length ? 'Histórico pode ter descartado grupos antigos por limite de tamanho.' : 'Nenhuma falha observada nesta sessão.',
      'Sem nomes, placas, IDs pessoais/unidade, chaves de armazenamento, URLs, tokens, mensagens brutas ou payloads.',
      'Preserve os dados para conferência. Este relatório não executou reparo, gravação de teste ou envio.'
    ];
    const result = lines.join('\n');
    preparedReport = result.length <= reportLimit ? result : 'Relatório não preparado: limite seguro de tamanho excedido. Nenhum dado foi enviado.';
    return preparedReport;
  }
  function report(epoch, dataset) { return sync(epoch, dataset) ? preparedReport : ''; }
  function escapeText(text) { return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
  function detail(item) {
    return valid(item) ? `<p>${labels[item.category]}</p><p><small>Fonte: ${sources[item.source]} · observado em ${item.at} (UTC)</small></p>` : '';
  }
  // Advice only: fixed runbooks never execute recovery, retry or data changes.
  function recoveryGuidance(state, persistent = false) {
    if (persistent) return [{ code: 'persistent', text: 'Modo persistente: este diagnóstico não avalia nem corrige o servidor. Preserve a evidência e solicite revisão técnica.' }];
    const result = [];
    const add = (code, text) => { if (!result.some(item => item.code === code)) result.push({ code, text }); };
    const reading = valid(state?.reading) && state.reading.source === 'read' ? state.reading : null;
    const writing = valid(state?.writing) && state.writing.source === 'commit' ? state.writing : null;
    if (reading && ['read_missing', 'read_json', 'read_format', 'read_contacts', 'read_requests'].includes(reading.category)) add('preserve_document', 'Documento ausente ou inválido na leitura observada: preserve esta aba e os dados existentes. Não limpe armazenamento, reinicialize a base ou restaure uma cópia por conta própria. Encaminhe o relatório sanitizado para revisão técnica.');
    else if (reading && ['read_denied', 'read_unexpected'].includes(reading.category)) add('check_read', 'A causa da falha de leitura não foi determinada. Se desejar, use Verificar leitura agora uma vez para obter nova observação; isso não reenvia uma operação nem testa gravação. Se persistir, preserve os dados e solicite revisão.');
    if (writing?.category === 'write_conflict') add('review_conflict', 'Conflito de revisão observado: a tentativa foi recusada pelo controle existente. Preserve e revise o rascunho antes de atualizar a tela. Não repita Salvar automaticamente; confira os dados atuais e as diferenças antes de decidir uma nova alteração.');
    else if (writing?.category === 'write_revision') add('revision_review', 'Limite ou revisão inválida na tentativa observada: mantenha os dados preservados e solicite revisão técnica. Não zere a revisão nem recrie a base.');
    else if (writing?.category === 'write_failed') add('uncertain_write', 'Falha de gravação observada: esta categoria não determina a causa nem confirma o estado final dos dados. Não reenvie a operação. Preserve o rascunho e confira os registros antes de qualquer nova decisão; leitura válida não comprova gravação.');
    const page = Array.isArray(state?.history) && state.history.some(item => valid(item) && item.source === 'page');
    if (page) add('unknown_page', 'Evento da página sem causa determinada: prepare o relatório sanitizado e descreva a ação que estava realizando. Não recarregue automaticamente nem tente corrigir dados com base apenas nesse evento.');
    if (!result.length) add('no_basis', 'Não há falha classificável nas observações atuais para orientar recuperação. Isso não comprova saúde completa; nenhum reparo foi executado.');
    return result;
  }
  function recoveryGuidanceHtml(state, persistent) {
    return '<section class="overview-panel" aria-labelledby="local-recovery-heading"><h3 id="local-recovery-heading">Orientação de recuperação DEMO</h3><p>Regras locais, sem IA conectada. Recomendações apenas: nenhuma ação abaixo é executada automaticamente.</p><p>Antes de sair, atualizar ou recarregar, preserve os rascunhos. Este painel não verifica se há formulário pendente. Falhas de gravação podem ser históricas; uma nova leitura não apaga essa incerteza.</p><ul>' + recoveryGuidance(state, persistent).map(item => '<li>' + escapeText(item.text) + '</li>').join('') + '</ul><p>Sem reenvio, reparo da base, restauração de backup ou rollback automático. Como nenhuma alteração é aplicada por esta orientação, não há alteração dela a desfazer. As observações e seus horários permanecem no relatório local; não constituem registro de reparo.</p></section>';
  }
  function html(state, persistent = false) {
    state = { reading: valid(state?.reading) ? state.reading : null, writing: valid(state?.writing) ? state.writing : null, history: Array.isArray(state?.history) ? state.history.filter(valid).slice(-20) : [] };
    const read = state.reading ? detail(state.reading) : '<p>Leitura ainda não observada nesta sessão.</p>';
    const write = state.writing ? detail(state.writing) + '<p>Falha histórica observada nesta sessão; não comprova o estado atual nem executa nova tentativa.</p>' : '<p>Escrita não testada por este diagnóstico. Nenhuma falha de gravação observada nesta sessão.</p>';
    return `<section aria-labelledby="local-diagnostics-heading"><h2 id="local-diagnostics-heading" tabindex="-1">Diagnóstico local DEMO</h2><p>Preparação local de diagnóstico, não agente de IA, suporte por conversa ou monitoramento contínuo. Registra categorias de falhas das operações existentes e eventos reportados na janela desta aba, sem atribuir origem ou causa.</p><p>Não testa quota escrevendo, não corrige ou apaga dados, não envia logs e não registra nomes, placas, tokens ou conteúdo dos registros. O histórico é volátil, limitado a 20 grupos e limpo ao trocar sessão ou unidade/conjunto.</p><div class="actions"><button type="button" data-view="operation">Voltar à Visão geral</button><button type="button" id="local-diagnostics-read" ${persistent ? 'disabled' : ''}>Verificar leitura agora</button></div>${persistent ? '<p role="status">Modo persistente: leitura local desabilitada. Este painel não diagnostica o servidor.</p>' : '<p>Verificar leitura acessa somente o documento DEMO salvo; não aplica seus dados à operação nem testa a gravação.</p>'}<section class="overview-panel"><h3>Última leitura observada</h3>${read}</section><section class="overview-panel"><h3>Gravação</h3>${write}</section>${recoveryGuidanceHtml(state, persistent)}<section class="overview-panel"><h3>Eventos desta aba</h3><p>Observação passiva enquanto esta página está aberta e a sessão DEMO ativa, não monitoramento remoto. Pode envolver dependências; não comprova defeito do código próprio nem indisponibilidade de serviços. Recursos/imagens, outras janelas e eventos sintéticos são ignorados. Até 10 eventos por 60 segundos e um aviso de limite; eventos adicionais são descartados, sem contagem total.</p>${detail(state.history.filter(item => item.source === 'page').at(-1)) || '<p>Nenhum evento da página observado neste histórico. Isso não comprova ausência de falhas.</p>'}</section><section class="overview-panel"><h3>Integrações</h3><p>WhatsApp e pagamentos online: não conectados nesta demonstração. Nenhum teste de disponibilidade foi realizado.</p></section><section class="overview-panel"><h3>Histórico sanitizado desta sessão</h3><p>O histórico é exibido ao abrir a tela, verificar leitura ou preparar relatório; não há redesenho por evento. Eventos anteriores não são recuperados após recarregar/fechar a página.</p>${state.history.length ? '<ol>' + state.history.slice().reverse().map(item => '<li>' + detail(item) + '<p>Repetições consecutivas: ' + (Number.isSafeInteger(item.repeats) ? Math.min(999, Math.max(1, item.repeats)) : 1) + '</p></li>').join('') + '</ol>' : '<p>Nenhuma falha observada nesta sessão. Isso não comprova ausência de erros.</p>'}</section><p>Se houver falha, preserve esta aba e os dados para conferência. Não apague armazenamento nem repita gravações para testar.</p><section class="overview-panel" aria-labelledby="local-diagnostics-report-heading"><h3 id="local-diagnostics-report-heading">Relatório local para conferência</h3><p>Preparar usa somente as observações acima; não executa nova leitura ou gravação. Não envia ao suporte nem cria arquivo. Uma nova observação ou troca de sessão/unidade invalida o texto.</p><button type="button" id="local-diagnostics-prepare">Preparar relatório</button><label for="local-diagnostics-report">Relatório sanitizado · somente leitura</label><textarea id="local-diagnostics-report" readonly rows="12" maxlength="10000" aria-describedby="local-diagnostics-copy-help">${escapeText(preparedReport)}</textarea><p id="local-diagnostics-copy-help">Para copiar manualmente, selecione o texto e use Ctrl+C, ⌘C ou o menu do aparelho. Nenhuma permissão de área de transferência é solicitada.</p><button type="button" id="local-diagnostics-select" ${preparedReport ? '' : 'disabled'}>Selecionar texto para copiar</button><p id="local-diagnostics-report-status" role="status" aria-live="polite"></p></section><p id="local-diagnostics-status" role="status" aria-live="polite"></p></section>`;
  }
  root.LaviaDemoDiagnostics = Object.freeze({ record, snapshot, reset, html, prepare, report, reportLimit, observePage, recoveryGuidance });
})(globalThis);
