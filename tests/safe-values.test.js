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

describe('buildSafeSvg', () => {
  const { document } = global;
  const { buildSafeSvg } = require('../js/safe-values');
  const hostileSvg = '<svg xmlns="http://www.w3.org/2000/svg" class="template-svg" viewBox="0 0 10 10" onload="alert(1)">'
    + '<script>alert(2)</script>'
    + '<style>rect{fill:url(https://evil.example/x)}</style>'
    + '<defs><linearGradient id="g1"><stop offset="0" stop-color="#fff"/></linearGradient></defs>'
    + '<rect class="colorable" x="1" y="1" width="5" height="5" fill="url(#g1)" onclick="alert(3)" style="fill:red"/>'
    + '<circle cx="5" cy="5" r="2" fill="url(https://evil.example/track)"/>'
    + '<foreignObject width="10" height="10"><img src="x" onerror="alert(4)"></foreignObject>'
    + '<a href="javascript:alert(5)"><text x="1" y="9">Ciao</text></a>'
    + '<use href="https://evil.example/sprite.svg#a"/>'
    + '<animate attributeName="href" to="javascript:alert(6)"/>'
    + '<image href="https://evil.example/pixel.png" width="1" height="1"/>'
    + '<text x="1" y="9" font-family="Caveat">Ciao</text>'
    + '</svg>';

  function elementSignature(element) {
    const attributes = [...element.attributes]
      .map(attribute => `${attribute.name}=${attribute.value}`)
      .filter(entry => !entry.startsWith('xmlns='))
      .sort();
    return [element.localName, ...attributes].join(' ');
  }

  function parseInTemplate(markup) {
    const holder = document.createElement('template');
    holder.innerHTML = markup;
    return holder.content.firstElementChild;
  }

  function openEditorWithTemplate(window, template) {
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = template;
    window.editor.init();
    return window.document.getElementById('card-canvas');
  }

  test('drops scripts, styles, links, foreign content, animations, handlers and external references', () => {
    const svg = buildSafeSvg(hostileSvg, document);
    const tags = [...svg.querySelectorAll('*')].map(element => element.localName);
    expect(tags).toEqual(['defs', 'linearGradient', 'stop', 'rect', 'circle', 'image', 'text']);
    const allAttributes = [svg, ...svg.querySelectorAll('*')].flatMap(element => [...element.attributes]);
    expect(allAttributes.filter(attribute => /^on|^style$|href$/i.test(attribute.name))).toEqual([]);
    expect(allAttributes.filter(attribute => /evil|javascript/i.test(attribute.value))).toEqual([]);
    expect(svg.querySelector('rect').getAttribute('fill')).toBe('url(#g1)');
    expect(svg.querySelector('circle').hasAttribute('fill')).toBe(false);
    expect(svg.querySelector('text').textContent).toBe('Ciao');
  });

  test('returns a detached svg element of the target document, in the svg namespace', () => {
    const svg = buildSafeSvg(hostileSvg, document);
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.ownerDocument).toBe(document);
    expect(svg.parentNode).toBeNull();
    expect(svg.classList.contains('template-svg')).toBe(true);
    expect(svg.getAttribute('viewBox')).toBe('0 0 10 10');
  });

  test('drops attribute values that hide a url reference behind a css escape', () => {
    const svg = buildSafeSvg('<svg viewBox="0 0 1 1"><rect width="1" height="1" fill="u\\72l(https://evil.example/x)"/></svg>', document);
    expect(svg.querySelector('rect').hasAttribute('fill')).toBe(false);
  });

  test('keeps a raster image only as a base64 data uri', () => {
    const dataUri = 'data:image/png;base64,iVBORw0KGgo=';
    const svg = buildSafeSvg(`<svg viewBox="0 0 1 1"><image href="${dataUri}" width="1" height="1"/></svg>`, document);
    expect(svg.querySelector('image').getAttribute('href')).toBe(dataUri);
    const svgImage = buildSafeSvg('<svg><image href="data:image/svg+xml;base64,PHN2Zz4="/></svg>', document);
    expect(svgImage.querySelector('image').hasAttribute('href')).toBe(false);
  });

  test.each([null, undefined, 42, '', '   ', '<div><svg></svg></div>', 'plain text', '<script>alert(1)</script>'])(
    'returns null for %p', (markup) => {
      expect(buildSafeSvg(markup, document)).toBeNull();
    });

  test('keeps every element and attribute of the bundled templates and the kit templates', () => {
    const { window } = loadApp();
    const markups = Object.values(window.TEMPLATES).flat().map(template => template.svg).filter(Boolean);
    window.ThemeKits.KITS.forEach(kit => {
      window.wizard.FORMATS.forEach(({ id: tipo }) => {
        const kitTemplate = window.ThemeKits.buildKitTemplate(kit.id, tipo);
        if (kitTemplate && kitTemplate.svg) markups.push(kitTemplate.svg);
      });
    });
    expect(markups.length).toBeGreaterThan(10);
    markups.forEach(markup => {
      const original = parseInTemplate(markup);
      const rebuilt = buildSafeSvg(markup, document);
      const originalElements = [original, ...original.querySelectorAll('*')].map(elementSignature);
      const rebuiltElements = [rebuilt, ...rebuilt.querySelectorAll('*')].map(elementSignature);
      expect(rebuiltElements).toEqual(originalElements);
      expect(rebuilt.textContent).toBe(original.textContent);
    });
  });

  test('the editor opens a hostile stored user template with only the safe drawing', () => {
    const { window } = loadApp();
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.scrollTo = () => {};
    window.localStorage.setItem('studiomagico_templates', JSON.stringify([
      { id: 'tpl_bad', nome: 'Cattivo', tipo: 'biglietto', background: '#FFFFFF', svg: hostileSvg }
    ]));
    window.editor._useUserTemplate(window.getUserTemplates()[0]);
    const canvas = window.document.getElementById('card-canvas');
    const svg = canvas.querySelector('svg.template-svg');
    expect(svg).not.toBeNull();
    expect(canvas.firstElementChild).toBe(svg);
    expect(svg.querySelector('rect.colorable')).not.toBeNull();
    expect(canvas.querySelectorAll('script, foreignObject, use, animate, a, style, [onload], [onclick], [onerror]')).toHaveLength(0);
  });

  test('the editor falls back to the css background when the stored svg has no svg root', () => {
    const { window } = loadApp();
    const canvas = openEditorWithTemplate(window, { nome: 'x', background: '#FFEEDD', svg: '<img src=x onerror=alert(1)>' });
    expect(canvas.querySelector('img, svg.template-svg')).toBeNull();
    expect(canvas.style.background).not.toBe('');
  });

  test('the editor still shows a bundled template drawing with its colorable shapes', () => {
    const { window } = loadApp();
    const template = window.TEMPLATES.biglietto.find(candidate => candidate.svg && candidate.svg.includes('colorable'))
      || window.TEMPLATES.biglietto[0];
    const canvas = openEditorWithTemplate(window, template);
    const svg = canvas.querySelector('svg.template-svg');
    expect(svg).not.toBeNull();
    expect(svg.style.pointerEvents).toBe('none');
    const original = parseInTemplate(template.svg);
    expect(svg.querySelectorAll('*')).toHaveLength(original.querySelectorAll('*').length);
  });
});

describe('sanitizeFontFamily', () => {
  const { document } = global;
  const { sanitizeFontFamily } = require('../js/safe-values');
  const hostileFont = "x', sans-serif; background: url(https://evil.example/x); font-family: 'y";

  test('keeps a font the app offers', () => {
    expect(sanitizeFontFamily('Caveat')).toBe('Caveat');
    expect(sanitizeFontFamily('Princess Sofia')).toBe('Princess Sofia');
  });

  test.each([hostileFont, 'Comic Sans MS', 'caveat', '', null, undefined, 42, {}])(
    'replaces %p with the fallback', (value) => {
      expect(sanitizeFontFamily(value)).toBe('Baloo 2');
      expect(sanitizeFontFamily(value, null)).toBeNull();
    });

  test('every font of the wizard picker and of the text tool is allowed', () => {
    const readSource = file => fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
    const wizardFonts = /const FONTS = \[([^\]]*)\]/.exec(readSource('wizard.js'))[1].match(/'[^']+'/g);
    const toolFonts = /const TEXT_FONTS = \[([^\]]*)\]/.exec(readSource('tools.js'))[1].match(/name: '[^']+'/g);
    const fonts = [...wizardFonts, ...toolFonts].map(entry => entry.replace(/^name: /, '').slice(1, -1));
    expect(fonts.length).toBeGreaterThan(10);
    expect(fonts.filter(font => sanitizeFontFamily(font, null) !== font)).toEqual([]);
  });

  test('a hostile font cannot add css properties to the miniature sheet', () => {
    const MiniSheet = require('../js/mini-sheet');
    const host = document.createElement('div');
    host.innerHTML = MiniSheet.render({ format: 'biglietto', texts: {}, font: hostileFont });
    const sheetStyle = host.querySelector('.mini-sheet').style;
    expect(sheetStyle.fontFamily).toContain('Baloo 2');
    expect(sheetStyle.backgroundImage).toBe('');
    expect(host.innerHTML).not.toContain('evil.example');
  });

  test('the font stack keeps an allowed font first and replaces any other', () => {
    const MiniSheet = require('../js/mini-sheet');
    expect(MiniSheet.fontStack('Caveat')).toBe("'Caveat', 'Baloo 2', sans-serif");
    expect(MiniSheet.fontStack(hostileFont)).toBe("'Baloo 2', 'Baloo 2', sans-serif");
  });
});

describe('isSafeShapeColor', () => {
  const { isSafeShapeColor } = require('../js/safe-values');

  test('accepts none and hex colours', () => {
    ['none', '#abc', '#AABBCC', '#aabbccdd'].forEach(value => expect(isSafeShapeColor(value)).toBe(true));
  });

  test('rejects names, functions, broken hex and non-strings', () => {
    ['red', 'url(x)', '#abcd"', 'rgb(1,2,3)', '', null, undefined, 5, {}].forEach(value => expect(isSafeShapeColor(value)).toBe(false));
  });
});
