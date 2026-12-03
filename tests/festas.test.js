const Festas = require('../js/festas');

const ALL_TIPI = ['biglietto', 'striscione', 'certificato', 'segnalibro', 'invito'];

function draft(id, festaId, tipo) {
  return { id, nome: id, updatedAt: 1, state: { festaId, tipo } };
}

describe('Festas', () => {
  beforeEach(() => {
    localStorage.clear();
    delete globalThis.getDrafts;
    delete globalThis.deleteDraft;
  });

  test('newFestaId generates distinct fst_ ids', () => {
    const first = Festas.newFestaId();
    expect(first).toMatch(/^fst_/);
    expect(Festas.newFestaId()).not.toBe(first);
  });

  test('festaName takes the first filled name field, trimmed', () => {
    expect(Festas.festaName({ a_chi: ' Marco ' }, 'Compleanno')).toBe('Marco');
    expect(Festas.festaName({ festeggiato: '  ', a_chi: 'Luca', nome: 'Zoe' }, 'Compleanno')).toBe('Luca');
    expect(Festas.festaName({ premiato: 'Anna', nome: 'Zoe' }, 'Compleanno')).toBe('Anna');
  });

  test('festaName falls back to the kit label', () => {
    expect(Festas.festaName({}, 'Spazio')).toBe('Festa Spazio');
    expect(Festas.festaName(undefined, 'Spazio')).toBe('Festa Spazio');
  });

  test('draftsOf maps each format of the festa to its draft', () => {
    const invito = draft('d1', 'f1', 'invito');
    const biglietto = draft('d2', 'f1', 'biglietto');
    const drafts = [invito, biglietto, draft('d3', 'f2', 'invito'), draft('d4', null, 'biglietto')];
    expect(Festas.draftsOf('f1', drafts)).toEqual({ invito, biglietto });
  });

  test('missingFormats lists the absent formats in allTipi order', () => {
    const drafts = [draft('d1', 'f1', 'invito'), draft('d2', 'f1', 'biglietto')];
    expect(Festas.missingFormats('f1', drafts, ALL_TIPI)).toEqual(['striscione', 'certificato', 'segnalibro']);
  });

  test('missingFormats follows the 5-format order of the wizard', () => {
    const drafts = [draft('d1', 'f1', 'invito'), draft('d2', 'f1', 'biglietto')];
    const wizardOrder = ['biglietto', 'striscione', 'certificato', 'segnalibro', 'invito'];
    expect(Festas.missingFormats('f1', drafts, wizardOrder)).toEqual(['striscione', 'certificato', 'segnalibro']);
  });

  test('upsertFesta inserts, then replaces by id', () => {
    expect(Festas.upsertFesta({ id: 'f1', nome: 'Marco' })).toBe(true);
    expect(Festas.upsertFesta({ id: 'f1', nome: 'Luca' })).toBe(true);
    expect(Festas.getFestas()).toEqual([{ id: 'f1', nome: 'Luca' }]);
    expect(Festas.getFesta('f1')).toEqual({ id: 'f1', nome: 'Luca' });
    expect(Festas.getFesta('missing')).toBeNull();
  });

  test('upsertFesta returns false when storage throws', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(Festas.upsertFesta({ id: 'f1' })).toBe(false);
    setItem.mockRestore();
    warn.mockRestore();
    expect(Festas.getFestas()).toEqual([]);
  });

  test('pruneEmpty removes a festa with no drafts and keeps one with drafts', () => {
    Festas.upsertFesta({ id: 'f1' });
    Festas.upsertFesta({ id: 'f2' });
    Festas.pruneEmpty([draft('d1', 'f2', 'invito')]);
    expect(Festas.getFestas().map((festa) => festa.id)).toEqual(['f2']);
  });

  test('deleteFesta calls deleteDraft once per festa draft and removes the festa', () => {
    Festas.upsertFesta({ id: 'f1' });
    Festas.upsertFesta({ id: 'f2' });
    globalThis.getDrafts = () => [draft('d1', 'f1', 'invito'), draft('d2', 'f1', 'biglietto'), draft('d3', 'f2', 'invito')];
    globalThis.deleteDraft = jest.fn();
    Festas.deleteFesta('f1', { deleteDraft: globalThis.deleteDraft });
    expect(globalThis.deleteDraft).toHaveBeenCalledTimes(2);
    expect(globalThis.deleteDraft).toHaveBeenCalledWith('d1');
    expect(globalThis.deleteDraft).toHaveBeenCalledWith('d2');
    expect(Festas.getFestas().map((festa) => festa.id)).toEqual(['f2']);
  });
});
