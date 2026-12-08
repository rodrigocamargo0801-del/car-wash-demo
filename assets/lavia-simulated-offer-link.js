/* Pure DEMO fixture linkage. No commercial service, acceptance or financial operation. */
(function (root) {
  'use strict';
  const names = Object.freeze({vidros:'Tratamento dos vidros',bancos:'Higienização dos bancos',protecao:'Proteção da pintura'});
  const fixtures = Object.freeze({
    'scenario-order-1': ['DEM1A01','scenario-contact-1','Ana Exemplo','completa'],
    'scenario-order-2': ['DEM1A02','scenario-contact-2','Bruno Exemplo','externa'],
  });
  function eligible(order) {
    const f = order && Object.hasOwn(fixtures,order.id) ? fixtures[order.id] : null;
    return Boolean(f && order.plate === f[0] && order.contact_id === f[1] && order.customer === f[2] && order.service === f[3] && order.customer_phone === '' && typeof order.notes === 'string' && order.notes.startsWith('CENÁRIO FICTÍCIO.') && ['aguardando','lavagem','acabamento','qualidade','pronto'].includes(order.status) && order.payment === '' && order.paid_at === null && !order.delivered_at && Number.isSafeInteger(order.revision) && order.revision >= 0);
  }
  function payload(value) {
    if (!value || Object.keys(value).sort().join(',') !== 'items,scenario' || !['externa','interior'].includes(value.scenario) || !Array.isArray(value.items) || !value.items.length || value.items.length > 3 || new Set(value.items).size !== value.items.length || value.items.some(id => !Object.hasOwn(names,id) || (value.scenario === 'interior' && id === 'bancos'))) throw Error('Oferta simulada inválida. Revise a seleção.');
    return {scenario:value.scenario,items:Object.keys(names).filter(id => value.items.includes(id))};
  }
  function records(order) {
    const rows = order.simulated_offers === undefined ? [] : order.simulated_offers;
    if (!Array.isArray(rows) || rows.length > 3) throw Error('Registro didático inválido. Preserve os dados.');
    const attempts = new Set(), items = new Set();
    for (const row of rows) {
      if (!row || Object.keys(row).sort().join(',') !== 'at,attempt,items,kind,scenario' || row.kind !== 'operator_simulation_only' || typeof row.at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(row.at) || !Number.isFinite(Date.parse(row.at)) || new Date(row.at).toISOString() !== row.at || typeof row.attempt !== 'string' || !/^offer-demo-[a-zA-Z0-9-]{8,80}$/.test(row.attempt) || attempts.has(row.attempt)) throw Error('Registro didático inválido. Preserve os dados.');
      const clean = payload({scenario:row.scenario,items:row.items});
      for (const id of clean.items) { if (items.has(id)) throw Error('Adicional simulado duplicado na OS.'); items.add(id); }
      attempts.add(row.attempt);
    }
    return rows;
  }
  function link(order, request, at) {
    if (!eligible(order)) throw Error('Vínculo permitido somente nas duas OS fictícias conhecidas, abertas e não pagas.');
    if (!request || Object.keys(request).sort().join(',') !== 'attempt,expected_revision,offer' || typeof request.attempt !== 'string' || !/^offer-demo-[a-zA-Z0-9-]{8,80}$/.test(request.attempt) || !Number.isSafeInteger(request.expected_revision) || request.expected_revision < 0) throw Error('Tentativa didática inválida. Reabra a revisão.');
    const clean = payload(request.offer), previous = records(order), old = previous.find(row => row.attempt === request.attempt);
    if (old) {
      if (JSON.stringify(payload({scenario:old.scenario,items:old.items})) !== JSON.stringify(clean)) throw Error('Esta tentativa já foi salva com outra oferta simulada.');
      return {order, repeated:true};
    }
    if (order.revision !== request.expected_revision || order.revision >= Number.MAX_SAFE_INTEGER) throw Error('A OS mudou. Consulte novamente e revise antes de vincular.');
    if (previous.some(row => row.items.some(id => clean.items.includes(id)))) throw Error('Um adicional desta oferta já está vinculado como simulação nesta OS.');
    if (typeof at !== 'string' || !Number.isFinite(Date.parse(at)) || new Date(at).toISOString() !== at) throw Error('Instante do vínculo inválido.');
    return {order:{...order,revision:order.revision+1,simulated_offers:[...previous,{kind:'operator_simulation_only',attempt:request.attempt,at,...clean}]},repeated:false};
  }
  root.LaviaSimulatedOfferLink = Object.freeze({names,eligible,payload,records,link});
})(globalThis);
