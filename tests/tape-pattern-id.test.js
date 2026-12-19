const { loadApp } = require('./helpers/load-app');

const MALICIOUS_TAPE_ID = 'x"/><img id="injected" src="x" onerror="window.__tapeXss=1"><rect id="y';

function openDraftWithTapes(tapes) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  Object.assign(window.APP_STATE, { tapes, _restoredFromDraft: true });
  window.editor.init();
  return app;
}

function tape(id) {
  return { id, tipo: 0, x1: 10, y1: 10, x2: 60, y2: 10 };
}

describe('tape pattern id (SMG-37)', () => {
  test('a malicious saved tape id injects no node into the tape svg', () => {
    const { window, document } = openDraftWithTapes([tape(MALICIOUS_TAPE_ID)]);
    const tapeElement = document.querySelector('#card-canvas .tape-el');

    expect(tapeElement).not.toBeNull();
    expect(document.getElementById('injected')).toBeNull();
    expect(tapeElement.querySelectorAll('img').length).toBe(0);
    expect(tapeElement.querySelectorAll('svg > rect').length).toBe(1);
    expect(window.__tapeXss).toBeUndefined();
  });

  test('the strip fill points at its own pattern, never at the saved id', () => {
    const { document } = openDraftWithTapes([tape(MALICIOUS_TAPE_ID)]);
    const pattern = document.querySelector('#card-canvas .tape-el pattern');
    const strip = document.querySelector('#card-canvas .tape-el rect.tape-strip');

    expect(pattern.id).toMatch(/^tape-pat-\d+$/);
    expect(strip.getAttribute('fill')).toBe(`url(#${pattern.id})`);
  });
});
