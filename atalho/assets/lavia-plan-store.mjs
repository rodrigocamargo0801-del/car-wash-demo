// Isolated, single inactive DEMO draft. No API, OS, financial or cross-device storage.
export const PLAN_DRAFT_KEY = 'car-wash-plan-draft-demo-v1-20261030';
export const PLAN_INTENT_KEY = PLAN_DRAFT_KEY + ':intent-v1';
const ID = 'plan-draft-demo-1';
const fail = (code, message) => Object.assign(new Error(message), { code });
const objectKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join('|') === keys.slice().sort().join('|');
const sameShape = (a, b) => {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return Object.is(a, b);
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a).sort();
  return keys.join('|') === Object.keys(b).sort().join('|') && keys.every(key => sameShape(a[key], b[key]));
};
export function createPlanStore({ storage, requestLock, validateDraft, now = Date.now }) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function' || typeof storage.removeItem !== 'function' || typeof validateDraft !== 'function') throw fail('invalid_contract', 'Armazenamento ou validador indisponível.');
  const readRaw = key => { try { return storage.getItem(key); } catch { throw fail('read_unavailable', 'Não foi possível consultar o rascunho local. Nada será sobrescrito.'); } };
  const draftValue = draft => {
    let normalized;
    try { normalized = validateDraft(draft); } catch { throw fail('invalid_draft', 'Rascunho inválido. Revise os campos antes de salvar.'); }
    if (!normalized || normalized.phase !== 'review' || normalized.status !== 'inactive' || normalized.price !== null || !sameShape(draft, normalized)) throw fail('invalid_draft', 'Somente o rascunho revisado, sem campos extras, pode ser salvo.');
    return JSON.parse(JSON.stringify(normalized));
  };
  const documentValue = value => {
    if (!objectKeys(value, ['version', 'id', 'revision', 'status', 'price', 'draft', 'saved_at']) || value.version !== 1 || value.id !== ID || !Number.isSafeInteger(value.revision) || value.revision < 1 || value.status !== 'inactive' || value.price !== null || typeof value.saved_at !== 'string' || !Number.isFinite(Date.parse(value.saved_at)) || new Date(value.saved_at).toISOString() !== value.saved_at) throw fail('invalid_document', 'Documento local inválido. Preserve os dados para conferência.');
    draftValue(value.draft);
    return value;
  };
  const parseDocument = raw => {
    if (raw === null) return null;
    try { return documentValue(JSON.parse(raw)); } catch (error) { if (error.code) throw error; throw fail('invalid_document', 'Documento local ilegível. Preserve os dados para conferência.'); }
  };
  const intentValue = raw => {
    if (raw === null) return null;
    let intent;
    try { intent = JSON.parse(raw); } catch { throw fail('invalid_intent', 'Tentativa local ilegível. Nenhuma nova gravação será feita.'); }
    if (!objectKeys(intent, ['version', 'target', 'previous_revision', 'document']) || intent.version !== 1 || intent.target !== PLAN_DRAFT_KEY || !(intent.previous_revision === null || Number.isSafeInteger(intent.previous_revision) && intent.previous_revision >= 1) || typeof intent.document !== 'string') throw fail('invalid_intent', 'Tentativa local inválida. Preserve para conferência.');
    const next = parseDocument(intent.document);
    if (!next || next.revision !== (intent.previous_revision ?? 0) + 1) throw fail('invalid_intent', 'Revisão da tentativa local inválida.');
    return intent;
  };
  const current = isCurrent => { if (typeof isCurrent !== 'function' || isCurrent() !== true) throw fail('session_changed', 'A sessão mudou. Reabra o rascunho antes de continuar.'); };
  const locked = operation => {
    if (typeof requestLock !== 'function') return Promise.reject(fail('lock_unavailable', 'Gravação segura indisponível neste navegador. Nenhum desbloqueio alternativo será usado.'));
    return requestLock(PLAN_DRAFT_KEY, operation);
  };
  const clearMatchedIntent = (intentRaw, documentRaw) => {
    try {
      if (storage.getItem(PLAN_INTENT_KEY) !== intentRaw || storage.getItem(PLAN_DRAFT_KEY) !== documentRaw) return false;
      storage.removeItem(PLAN_INTENT_KEY);
      return storage.getItem(PLAN_INTENT_KEY) === null;
    } catch { return false; }
  };
  function read() {
    const raw = readRaw(PLAN_DRAFT_KEY), document = parseDocument(raw);
    const intent = intentValue(readRaw(PLAN_INTENT_KEY));
    return { status: intent ? 'uncertain' : document ? 'saved' : 'empty', document, intentPending: !!intent };
  }
  // Read-only snapshot for UI summaries. Shares the writers' lock, but never
  // reconciles or clears a journal. This is an observation, not a live status.
  async function readSnapshot({ isCurrent = () => true } = {}) {
    return locked(async () => {
      current(isCurrent);
      const raw = readRaw(PLAN_DRAFT_KEY), intentRaw = readRaw(PLAN_INTENT_KEY);
      const document = parseDocument(raw), intent = intentValue(intentRaw);
      current(isCurrent);
      // Fail closed if an uncooperative writer changed either value despite
      // the shared lock. Preserve both values; do not retry automatically.
      if (readRaw(PLAN_DRAFT_KEY) !== raw || readRaw(PLAN_INTENT_KEY) !== intentRaw) throw fail('snapshot_changed', 'Os dados mudaram durante a consulta. Consulte novamente, sem sobrescrever.');
      current(isCurrent);
      return { status: intent ? 'uncertain' : document ? 'saved' : 'empty', document, intentPending: !!intent };
    });
  }
  async function save({ draft, confirmed = false, expectedRevision, isCurrent = () => true } = {}) {
    if (confirmed !== true) throw fail('confirmation_required', 'Confirme salvar somente este rascunho DEMO neste navegador.');
    if (!(expectedRevision === null || Number.isSafeInteger(expectedRevision) && expectedRevision >= 1)) throw fail('invalid_revision', 'Reconsulte a revisão antes de salvar.');
    const snapshot = draftValue(draft); // Capture caller intent before queueing.
    return locked(async () => {
      current(isCurrent);
      if (readRaw(PLAN_INTENT_KEY) !== null) throw fail('pending_intent', 'Há uma tentativa incerta. Reconsulte antes de qualquer nova gravação.');
      const beforeRaw = readRaw(PLAN_DRAFT_KEY), before = parseDocument(beforeRaw);
      if ((before ? before.revision : null) !== expectedRevision) throw fail('revision_conflict', 'O rascunho mudou em outra aba. Reconsulte sem sobrescrever.');
      if (before && sameShape(before.draft, snapshot)) return { status: 'saved', document: JSON.parse(beforeRaw), intentPending: false, written: false };
      if (before && before.revision === Number.MAX_SAFE_INTEGER) throw fail('revision_exhausted', 'A revisão não permite nova gravação segura.');
      const milliseconds = now();
      if (typeof milliseconds !== 'number' || !Number.isFinite(milliseconds) || !Number.isFinite(new Date(milliseconds).getTime())) throw fail('invalid_time', 'Horário local inválido.');
      const document = documentValue({ version: 1, id: ID, revision: (before?.revision ?? 0) + 1, status: 'inactive', price: null, draft: snapshot, saved_at: new Date(milliseconds).toISOString() });
      const documentRaw = JSON.stringify(document);
      const intentRaw = JSON.stringify({ version: 1, target: PLAN_DRAFT_KEY, previous_revision: expectedRevision, document: documentRaw });
      current(isCurrent);
      try { storage.setItem(PLAN_INTENT_KEY, intentRaw); } catch { throw fail('intent_uncertain', 'Não foi possível confirmar o registro da tentativa. Reconsulte; não repita às cegas.'); }
      if (readRaw(PLAN_INTENT_KEY) !== intentRaw) throw fail('intent_uncertain', 'Registro da tentativa não confirmado. Nenhum documento será gravado.');
      current(isCurrent);
      if (readRaw(PLAN_DRAFT_KEY) !== beforeRaw) throw fail('revision_conflict_pending', 'Documento mudou durante a tentativa. Ambos foram preservados para conferência.');
      current(isCurrent);
      try { storage.setItem(PLAN_DRAFT_KEY, documentRaw); } catch { throw fail('write_uncertain', 'Resultado da gravação incerto. A tentativa foi preservada; reconsulte sem repetir.'); }
      if (readRaw(PLAN_DRAFT_KEY) !== documentRaw) throw fail('write_uncertain', 'Resultado não confirmado. A tentativa foi preservada; reconsulte sem repetir.');
      // A successful write can remain pending cleanup; do not overwrite a changed journal.
      const cleared = clearMatchedIntent(intentRaw, documentRaw);
      return { status: 'saved', document: JSON.parse(documentRaw), intentPending: !cleared, written: true };
    });
  }
  async function reconcile({ isCurrent = () => true } = {}) {
    return locked(async () => {
      current(isCurrent);
      const intentRaw = readRaw(PLAN_INTENT_KEY), intent = intentValue(intentRaw);
      const raw = readRaw(PLAN_DRAFT_KEY), document = parseDocument(raw);
      if (!intent) return { status: document ? 'saved' : 'empty', document, intentPending: false };
      if (raw !== intent.document) return { status: raw === null ? 'uncertain_missing' : 'uncertain_conflict', document, intentPending: true };
      current(isCurrent);
      const cleared = clearMatchedIntent(intentRaw, raw);
      return { status: 'reconciled', document, intentPending: !cleared };
    });
  }
  return Object.freeze({ read, readSnapshot, save, reconcile, key: PLAN_DRAFT_KEY });
}
