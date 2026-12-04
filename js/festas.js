(function (root) {
  const FESTAS_KEY = 'studiomagico_festas';
  const NAME_FIELDS = ['festeggiato', 'a_chi', 'premiato', 'nome'];

  function safeValues() {
    return typeof module !== 'undefined' && module.exports ? require('./safe-values.js') : root.SafeValues;
  }

  /**
   * Reads every stored festa.
   * @returns {object[]}
   */
  function getFestas() {
    try {
      const raw = root.localStorage.getItem(FESTAS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((festa) => festa && typeof festa === 'object' && typeof festa.id === 'string')
        .map((festa) => (festa.background === undefined
          ? festa
          : { ...festa, background: safeValues().sanitizeBackground(festa.background, null) }));
    } catch {
      return [];
    }
  }

  function writeFestas(festas) {
    try {
      root.localStorage.setItem(FESTAS_KEY, JSON.stringify(festas));
      return true;
    } catch (error) {
      console.warn('[festas] write failed:', error);
      return false;
    }
  }

  /**
   * Finds a festa by id.
   * @param {string} id
   * @returns {object|null}
   */
  function getFesta(id) {
    return getFestas().find((festa) => festa.id === id) || null;
  }

  /**
   * Inserts a festa or replaces the one with the same id.
   * @param {object} festa
   * @returns {boolean} false when the festa is invalid or storage throws
   */
  function upsertFesta(festa) {
    if (!festa || !festa.id) return false;
    const festas = getFestas();
    const index = festas.findIndex((stored) => stored.id === festa.id);
    if (index === -1) festas.push(festa);
    else festas[index] = festa;
    return writeFestas(festas);
  }

  function belongsTo(festaId, draft) {
    return Boolean(draft && draft.state && draft.state.festaId === festaId);
  }

  /**
   * Deletes a festa and every draft that belongs to it.
   * @param {string} id
   * @param {{deleteDraft?: function(string): boolean}} [options]
   */
  function deleteFesta(id, { deleteDraft = root.deleteDraft } = {}) {
    const drafts = typeof root.getDrafts === 'function' ? root.getDrafts() : [];
    drafts.filter((draft) => belongsTo(id, draft)).forEach((draft) => deleteDraft(draft.id));
    writeFestas(getFestas().filter((festa) => festa.id !== id));
  }

  /**
   * Reads the first filled name field of the wizard texts.
   * @param {object} testi wizard texts
   * @returns {string} the trimmed name, or '' when no name field is filled
   */
  function nameFromTexts(testi) {
    const source = testi || {};
    const field = NAME_FIELDS.find((name) => String(source[name] || '').trim());
    return field ? String(source[field]).trim() : '';
  }

  /**
   * Builds the festa name from the first filled name field.
   * @param {object} testi wizard texts
   * @param {string} kitLabel
   * @returns {string}
   */
  function festaName(testi, kitLabel) {
    return nameFromTexts(testi) || `Festa ${kitLabel}`;
  }

  /**
   * Maps each format to the draft of a festa.
   * @param {string} festaId
   * @param {object[]} drafts
   * @returns {Object<string, object>}
   */
  function draftsOf(festaId, drafts) {
    const byFormat = {};
    (drafts || []).forEach((draft) => {
      if (belongsTo(festaId, draft)) byFormat[draft.state.tipo] = draft;
    });
    return byFormat;
  }

  /**
   * Lists the formats a festa has no draft for, in allTipi order.
   * @param {string} festaId
   * @param {object[]} drafts
   * @param {string[]} allTipi
   * @returns {string[]}
   */
  function missingFormats(festaId, drafts, allTipi) {
    const existing = draftsOf(festaId, drafts);
    return allTipi.filter((tipo) => !existing[tipo]);
  }

  /**
   * Deletes the festas that have no drafts.
   * @param {object[]} drafts
   */
  function pruneEmpty(drafts) {
    const festas = getFestas();
    const kept = festas.filter((festa) => (drafts || []).some((draft) => belongsTo(festa.id, draft)));
    if (kept.length !== festas.length) writeFestas(kept);
  }

  /**
   * Generates a new festa id.
   * @returns {string} an id starting with fst_
   */
  function newFestaId() {
    return 'fst_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  const api = {
    newFestaId,
    getFestas,
    getFesta,
    upsertFesta,
    deleteFesta,
    nameFromTexts,
    festaName,
    draftsOf,
    missingFormats,
    pruneEmpty
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Festas = api;
})(typeof window !== 'undefined' ? window : globalThis);
