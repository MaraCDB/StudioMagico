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

describe('sanitizeBackground', () => {
  const { sanitizeBackground } = require('../js/safe-values');

  test.each([
    '#FFF',
    '#FFF8F0',
    '#FFF8F0CC',
    'rgb(255, 0, 0)',
    'rgba(255, 0, 0, 0.5)',
    'hsl(120, 50%, 50%)',
    'hsla(120, 50%, 50%, 0.3)',
    'white',
    'linear-gradient(135deg, #FF6B9D 0%, #FFB5D8 50%, #FFD93D 100%)',
    'radial-gradient(circle, #FFF 0%, rgba(0, 0, 0, 0.5) 100%)',
    'conic-gradient(from 90deg, red, blue)'
  ])('keeps the valid value %s unchanged', (value) => {
    expect(sanitizeBackground(value)).toBe(value);
  });

  test.each([
    'red;background:url(x)',
    '"><img src=x onerror=alert(1)>',
    'url(javascript:alert(1))',
    'linear-gradient(red, blue); x',
    'linear-gradient(red, url(x))',
    'linear-gradient(red) , url(x)',
    'linear-gradient(red, blue)"><img src=x onerror=alert(1)>',
    'linear-gradient(red /* x */, blue)',
    'linear-gradient(-moz-element(#a), blue)',
    'rgb(var(--x), 0, 0)',
    '#GGG',
    '',
    '   '
  ])('falls back for %s', (value) => {
    expect(sanitizeBackground(value)).toBe('#FFF8F0');
  });

  test.each([undefined, null, 42, {}, ['#FFF']])('falls back for the non-string %p', (value) => {
    expect(sanitizeBackground(value)).toBe('#FFF8F0');
  });

  test('uses the given fallback', () => {
    expect(sanitizeBackground('red;x', '')).toBe('');
    expect(sanitizeBackground(undefined, null)).toBeNull();
  });

  test.each([
    ['a bare run of letters', 'a'.repeat(100000)],
    ['a gradient wrapping a run of letters', `linear-gradient(${'a'.repeat(100000)})`]
  ])('rejects %s quickly', (name, value) => {
    const start = process.hrtime.bigint();
    const result = sanitizeBackground(value);
    const elapsedMilliseconds = Number(process.hrtime.bigint() - start) / 1e6;
    expect(result).toBe('#FFF8F0');
    expect(elapsedMilliseconds).toBeLessThan(50);
  });

  test('rejects a value longer than 512 characters', () => {
    expect(sanitizeBackground(`linear-gradient(${'#FFF, '.repeat(100)}#FFF)`)).toBe('#FFF8F0');
  });
});

describe('backgrounds the app produces', () => {
  test('every catalog, kit and background tool value passes the validator unchanged', () => {
    const { window, document } = loadApp();
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    const { sanitizeBackground } = window.SafeValues;
    const values = Object.values(window.TEMPLATES).flat().map(template => template.background);
    window.ThemeKits.KITS.forEach(kit => {
      values.push(kit.background);
      window.wizard.FORMATS.forEach(({ id: tipo }) => {
        const kitTemplate = window.ThemeKits.buildKitTemplate(kit.id, tipo);
        if (kitTemplate) values.push(kitTemplate.background);
      });
    });
    const backgroundTool = window.tools.background;
    const swatchColors = [...document.querySelectorAll('.bg-swatch')].map(swatch => swatch.dataset.bg);
    const directions = [...document.querySelectorAll('.bg-dir-btn')].map(button => button.dataset.dir);
    expect(swatchColors.length).toBeGreaterThan(0);
    expect(directions.length).toBeGreaterThan(0);
    swatchColors.forEach(color => {
      Object.assign(backgroundTool, { _mode: 'solid', _solidColor: color });
      values.push(backgroundTool._composeBg());
    });
    directions.forEach(direction => {
      Object.assign(backgroundTool, { _mode: 'gradient', _gradDir: direction, _gradColor1: '#FFB5D8', _gradColor2: '#c77dff' });
      values.push(backgroundTool._composeBg());
    });
    values.push('#FFFFFF', '#FFF8F0');

    expect(values.length).toBeGreaterThan(40);
    const rejected = values.filter(value => sanitizeBackground(value, null) !== value);
    expect(rejected).toEqual([]);
  });
});

describe('hostile stored backgrounds', () => {
  const hostileBackground = 'linear-gradient(red, blue)"><img src=x onerror=alert(1)>';

  function openDraftsWithHostileBackground() {
    const app = loadApp();
    const { window, document } = app;
    window.scrollTo = () => {};
    window.localStorage.setItem('studiomagico_festas', JSON.stringify([
      { id: 'fst_bad', nome: 'Festa', kitId: 'test', background: hostileBackground, updatedAt: 2 }
    ]));
    window.localStorage.setItem('studiomagico_drafts', JSON.stringify([
      { id: 'dft_loose', nome: 'Bozza', updatedAt: 1, state: { tipo: 'biglietto', template: { background: hostileBackground } } },
      { id: 'dft_festa', nome: 'Pezzo', updatedAt: 2, state: { tipo: 'invito', festaId: 'fst_bad', template: { background: hostileBackground } } }
    ]));
    window.editor._showDrafts();
    return { window, document };
  }

  test('the draft swatch renders the fallback and injects no element', () => {
    const { document } = openDraftsWithHostileBackground();
    const swatch = document.querySelector('#drafts-grid .draft-card .my-tpl-swatch');
    expect(swatch).not.toBeNull();
    expect(swatch.getAttribute('style')).toBe('background:#FFF8F0');
    expect(document.querySelector('img[onerror]')).toBeNull();
  });

  test('the festa slot renders the fallback and injects no element', () => {
    const { document } = openDraftsWithHostileBackground();
    const slot = document.querySelector('.festa-piece[data-tipo="invito"]');
    expect(slot).not.toBeNull();
    expect(slot.style.getPropertyValue('--festa-bg')).toBe('#FFF8F0');
    expect(document.querySelector('img[onerror]')).toBeNull();
  });

  test('a restored draft never puts the hostile value on the canvas', () => {
    const { window, document } = openDraftsWithHostileBackground();
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.editor._useDraft(window.getDrafts()[0]);
    expect(window.APP_STATE.template.background).toBe('');
    expect(document.querySelector('img[onerror]')).toBeNull();
  });

  test('stored festas and user templates are sanitized when read', () => {
    const { window } = openDraftsWithHostileBackground();
    window.localStorage.setItem('studiomagico_templates', JSON.stringify([
      { id: 'utpl_bad', nome: 'Mio', tipo: 'biglietto', background: hostileBackground }
    ]));
    expect(window.Festas.getFestas()[0].background).toBeNull();
    expect(window.getUserTemplates()[0].background).toBe('');
  });

  test('the mini sheet drops a hostile background', () => {
    const MiniSheet = require('../js/mini-sheet');
    const markup = MiniSheet.render({ format: 'biglietto', background: 'red; position: fixed' });
    expect(markup).toContain('background: #FFF8F0');
    expect(markup).not.toContain('position: fixed');
  });
});
