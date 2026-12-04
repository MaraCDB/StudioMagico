const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');
const { escapeSelectorValue } = require('../js/safe-values');

const hostileIds = ['a"]b', 'x\\"],body{'];

describe('escapeSelectorValue', () => {
  const originalCss = global.CSS;

  afterEach(() => {
    global.CSS = originalCss;
  });

  test('uses CSS.escape when it is available', () => {
    global.CSS = { escape: value => `escaped(${value})` };
    expect(escapeSelectorValue('a"b')).toBe('escaped(a"b)');
    expect(escapeSelectorValue(42)).toBe('escaped(42)');
  });

  test('without CSS.escape it escapes every character outside letters, digits, underscore and dash', () => {
    global.CSS = undefined;
    expect(escapeSelectorValue('kp_abc-1')).toBe('kp_abc-1');
    expect(escapeSelectorValue('a"]b')).toBe('a\\"\\]b');
    expect(escapeSelectorValue('x\\"],body{')).toBe('x\\\\\\"\\]\\,body\\{');
    expect(escapeSelectorValue(7)).toBe('7');
  });

  test.each(hostileIds)('the fallback output is a valid selector that matches only %s', (hostileId) => {
    global.CSS = undefined;
    const { document } = global;
    document.body.innerHTML = '<div data-id="other"></div>';
    const target = document.createElement('div');
    target.dataset.id = hostileId;
    document.body.appendChild(target);
    const selector = `[data-id="${escapeSelectorValue(hostileId)}"]`;
    expect(() => document.querySelectorAll(selector)).not.toThrow();
    expect([...document.querySelectorAll(selector)]).toEqual([target]);
  });
});

describe('hostile ids in the app', () => {
  function openEditor() {
    const app = loadApp();
    const { window } = app;
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    return app;
  }

  test.each(hostileIds)('removing a sticker with id %s removes only that sticker', (hostileId) => {
    const { window, document } = openEditor();
    window.APP_STATE.stickers = [
      { id: hostileId, emoji: '⭐', x: 10, y: 10, z: 41 },
      { id: 'sk_other', emoji: '🎈', x: 20, y: 20, z: 42 }
    ];
    window.editor.renderStickers();
    expect(() => window.editor._removeSticker(hostileId)).not.toThrow();
    const remaining = [...document.querySelectorAll('#card-canvas .sticker-el')].map(element => element.dataset.id);
    expect(remaining).toEqual(['sk_other']);
  });

  test.each(hostileIds)('removing a missing kit piece with id %s does not throw and removes nothing', (hostileId) => {
    const { window, document } = openEditor();
    window.editor.addKitPiece('test', 'hero');
    expect(() => window.editor._removeKitPiece(hostileId)).not.toThrow();
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(1);
  });

  test.each(hostileIds)('colouring a zone with id %s does not throw', (hostileId) => {
    const { window } = openEditor();
    expect(() => window.editor.colorZone(hostileId, '#FF6B9D', true)).not.toThrow();
    expect(window.APP_STATE.coloredZones[hostileId]).toBe('#FF6B9D');
  });

  test.each(hostileIds)('the wizard step 2 opens with a stored kit id %s', (hostileId) => {
    const { window } = loadApp();
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'invito';
    window.APP_STATE.template = null;
    window.APP_STATE.kitId = hostileId;
    expect(() => window.wizard.goToStep(2)).not.toThrow();
  });
});

describe('selector source guard', () => {
  const selectorCall = /\b(?:querySelector|querySelectorAll|closest|matches)\(\s*(`[^`]*`|[^)]*?\+)/g;
  const interpolation = /\$\{([^}]*)\}/g;

  test.each(['js/editor.js', 'js/wizard.js'])('%s escapes every variable it puts into a selector', (file) => {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const unescaped = [];
    for (const [call, argument] of source.matchAll(selectorCall)) {
      if (!argument.startsWith('`')) {
        unescaped.push(call);
        continue;
      }
      for (const [, expression] of argument.matchAll(interpolation)) {
        if (!/^window\.SafeValues\.escapeSelectorValue\(.*\)$/.test(expression.trim())) unescaped.push(call);
      }
    }
    expect(unescaped).toEqual([]);
  });
});
