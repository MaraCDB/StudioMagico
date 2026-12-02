const MiniSheet = require('../js/mini-sheet.js');
const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const desktopViewport = { width: 1280, height: 800 };

let templates;
let appDocument;

beforeAll(() => {
  const { window } = loadApp(desktopViewport);
  templates = window.TEMPLATES;
  appDocument = window.document;
});

function renderElement(options) {
  const host = appDocument.createElement('div');
  host.innerHTML = MiniSheet.render(options);
  return host.firstElementChild;
}

describe('MiniSheet', () => {
  test('aspect ratio per format', () => {
    expect(MiniSheet.aspectRatio('striscione')).toEqual({ width: 900, height: 225 });
    expect(MiniSheet.aspectRatio('segnalibro')).toEqual({ width: 220, height: 660 });
    const biglietto = MiniSheet.aspectRatio('biglietto');
    expect(biglietto.width).toBeCloseTo(700);
    expect(biglietto.height).toBeCloseTo(466.67);
  });

  test('text zones of the certificato Compleanno template', () => {
    const zones = MiniSheet.textZones(templates.certificato[0].svg);
    expect(zones.map((zone) => zone.fields)).toEqual([['premiato'], ['motivazione'], ['firmato_da']]);
    zones.forEach((zone) => {
      [zone.left, zone.top, zone.width, zone.height].forEach((value) => {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      });
    });
  });

  test('text zones of a biglietto', () => {
    const zones = MiniSheet.textZones(templates.biglietto[0].svg);
    expect(zones).toHaveLength(1);
    expect(zones[0].fields).toEqual(['a_chi', 'messaggio', 'firma']);
  });

  test('text zones of a missing svg are empty', () => {
    expect(MiniSheet.textZones(null)).toEqual([]);
    expect(MiniSheet.textZones('')).toEqual([]);
  });

  test('art is an img data uri, never inline svg', () => {
    const html = MiniSheet.render({ format: 'biglietto', svg: templates.biglietto[0].svg });
    expect(html).toContain('<img class="mini-sheet-art"');
    expect(html).not.toContain('<svg');
    const art = renderElement({ format: 'biglietto', svg: templates.biglietto[0].svg }).querySelector('.mini-sheet-art');
    expect(art.getAttribute('src').startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
  });

  test('adds the svg namespace when the art lacks it', () => {
    const art = renderElement({ format: 'biglietto', svg: '<svg viewBox="0 0 10 10"><rect/></svg>' })
      .querySelector('.mini-sheet-art');
    expect(decodeURIComponent(art.getAttribute('src'))).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  test('renders a user template without svg', () => {
    const background = 'linear-gradient(180deg, #FFF8F0 0%, #FFB5D8 100%)';
    const html = MiniSheet.render({ format: 'invito', svg: null, background });
    expect(html).not.toContain('<img');
    const sheet = renderElement({ format: 'invito', svg: null, background }).querySelector('.mini-sheet');
    expect(sheet.getAttribute('style')).toContain(background);
  });

  test('sheet keeps the format proportions', () => {
    const sheet = renderElement({ format: 'striscione' }).querySelector('.mini-sheet');
    expect(sheet.getAttribute('style')).toContain('aspect-ratio: 900 / 225');
    expect(sheet.getAttribute('style')).toContain('--ui-mini-sheet-ratio: 900 / 225');
  });

  test('uses the shared slip and tape', () => {
    const slip = renderElement({ format: 'biglietto' });
    expect(slip.classList.contains('ui-slip')).toBe(true);
    expect(slip.classList.contains('mini-sheet-slip')).toBe(true);
    const beforeRules = readCss('wizard').match(/[^{}]*::before[^{]*\{/g) || [];
    beforeRules.forEach((selector) => expect(selector).not.toContain('mini-sheet'));
  });

  test('places each field in its zone', () => {
    const texts = { premiato: 'Luca', motivazione: 'Bravo', firmato_da: 'Maestra' };
    const sheet = renderElement({
      format: 'certificato',
      svg: templates.certificato[0].svg,
      texts,
      fields: Object.keys(texts),
    });
    const zones = [...sheet.querySelectorAll('.mini-sheet-zone')];
    expect(zones).toHaveLength(3);
    expect(zones[0].querySelector('.mini-sheet-line[data-field="premiato"]').textContent).toBe('Luca');
    expect(zones[1].querySelector('.mini-sheet-line[data-field="motivazione"]').textContent).toBe('Bravo');
    expect(zones[0].getAttribute('style')).toMatch(/left:[\d.]+%;top:[\d.]+%;width:[\d.]+%;height:[\d.]+%/);
  });

  test('falls back to one full-sheet zone', () => {
    const sheet = renderElement({ format: 'invito', svg: null, texts: { a: 'x' }, fields: ['a', 'b'] });
    const zones = sheet.querySelectorAll('.mini-sheet-zone');
    expect(zones).toHaveLength(1);
    expect(zones[0].getAttribute('style')).toBe('left:10%;top:10%;width:80%;height:80%');
    expect([...zones[0].querySelectorAll('.mini-sheet-line')].map((line) => line.dataset.field)).toEqual(['a', 'b']);
    expect(zones[0].querySelector('[data-field="a"]').textContent).toBe('x');
  });

  test('a svg without text zones takes the full-sheet fallback too', () => {
    const sheet = renderElement({
      format: 'biglietto',
      svg: '<svg viewBox="0 0 10 10"><rect/></svg>',
      texts: {},
      fields: ['a'],
    });
    expect(sheet.querySelectorAll('.mini-sheet-zone')).toHaveLength(1);
    expect(sheet.querySelector('.mini-sheet-art')).not.toBeNull();
  });

  test('no text layer without texts', () => {
    expect(MiniSheet.render({ format: 'biglietto', svg: templates.biglietto[0].svg })).not.toContain('mini-sheet-zone');
  });

  test('escapes text', () => {
    const sheet = renderElement({ format: 'invito', svg: null, texts: { a: '<b>hi</b>' }, fields: ['a'] });
    const line = sheet.querySelector('.mini-sheet-line');
    expect(line.querySelector('b')).toBeNull();
    expect(line.textContent).toBe('<b>hi</b>');
  });

  test('font sets the font family of the sheet', () => {
    const sheet = renderElement({ format: 'invito', svg: null, texts: {}, fields: [], font: 'Caveat' });
    expect(sheet.querySelector('.mini-sheet').style.fontFamily).toContain('Caveat');
  });

  test('updateTexts leaves other data-field elements alone', () => {
    const host = appDocument.createElement('div');
    host.innerHTML = MiniSheet.render({ format: 'invito', svg: null, texts: { a: 'x' }, fields: ['a'] })
      + '<input data-field="a" value="x">';
    MiniSheet.updateTexts(host, { a: 'y' });
    expect(host.querySelector('.mini-sheet-line').textContent).toBe('y');
    expect(host.querySelector('input').value).toBe('x');
  });

  test('resolves SheetStage at call time', () => {
    const { window } = loadApp(desktopViewport);
    const ratio = window.MiniSheet.aspectRatio('biglietto');
    expect(ratio.width).toBeCloseTo(700);
    expect(ratio.height).toBeCloseTo(466.67);
  });
});

function ruleBodies(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`, 'g');
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

describe('wizard stylesheet fixes', () => {
  const wizardCss = readCss('wizard');
  const mobileCss = readCss('mobile');

  test('the step 3 sheet preview sits beside the fields on desktop and above them on phones', () => {
    const [desktopStage, phoneStage] = ruleBodies(wizardCss, '#wizard .text-stage');
    expect(desktopStage).toMatch(/display:\s*flex/);
    expect(desktopStage).not.toMatch(/flex-direction/);
    expect(phoneStage).toMatch(/flex-direction:\s*column/);
    expect(wizardCss).not.toMatch(/(^|\n)\.sheet-preview\s*\{/);
    expect(ruleBodies(wizardCss, '#wizard .sheet-preview')[0]).not.toMatch(/display:\s*none/);
  });

  test('mini sheet custom properties use the ui- prefix', () => {
    expect(wizardCss).not.toMatch(/--mini-sheet/);
    expect(mobileCss).not.toMatch(/--mini-sheet/);
    expect(wizardCss).toContain('--ui-mini-sheet-height');
  });

  test('the wizard footer has no solid band and keeps natural-width stickers', () => {
    const footers = ruleBodies(wizardCss, '#wizard :is(#step1, #step2) .nav-buttons');
    expect(footers[0]).toMatch(/position:\s*sticky/);
    expect(footers[0]).toMatch(/background:\s*transparent/);
    expect(footers[0]).not.toMatch(/var\(--(?!ui-)/);
    expect(
      ruleBodies(wizardCss, '#wizard :is(#step1, #step2) .nav-buttons .btn.ui-sticker').join('')
    ).toMatch(/flex:\s*0 0 auto/);
    expect(mobileCss).not.toMatch(/\.nav-buttons/);
  });

  test('pointer-events none on the footer is scoped to steps 1 and 2', () => {
    const scopedFooters = ruleBodies(wizardCss, '#wizard :is(#step1, #step2) .nav-buttons');
    expect(scopedFooters.some((body) => /pointer-events:\s*none/.test(body))).toBe(true);
    expect(ruleBodies(wizardCss, '#wizard .nav-buttons')).toEqual([]);
    expect(scopedFooters.join('')).not.toMatch(/#step3/);
  });

  test('step 3 and the colora screen keep the paper footer', () => {
    const footer = ruleBodies(wizardCss, ':is(#step3, #screen-colora) .nav-buttons')[0];
    expect(footer).toMatch(/position:\s*sticky/);
    expect(footer).toMatch(/background:\s*var\(--ui-paper\)/);
    expect(footer).not.toMatch(/pointer-events/);
    expect(ruleBodies(wizardCss, ':is(#step3, #screen-colora) .nav-buttons .btn')[0]).toMatch(
      /min-height:\s*48px/
    );
    expect(ruleBodies(wizardCss, ':is(#step3, #screen-colora) .nav-buttons .btn-primary')[0]).toMatch(
      /flex:\s*1/
    );
  });

  test('step 1 lays the format cards out in a single row on landscape phones', () => {
    const landscapeBlock = wizardCss.slice(
      wizardCss.indexOf('@media screen and (orientation: landscape) and (max-height: 500px) {')
    );
    const [gridRule] = ruleBodies(landscapeBlock, '#wizard #step1 .type-grid');
    expect(gridRule).toMatch(/grid-auto-flow:\s*column/);
  });

  test('the user template card centres on its grid cell on desktop and stretches on phones', () => {
    const [desktopRule, phoneRule] = ruleBodies(wizardCss, '#wizard .user-template-card');
    expect(desktopRule).toMatch(/justify-self:\s*center/);
    expect(phoneRule).toMatch(/justify-self:\s*stretch/);
  });

  test('landscape phones shrink the miniature sheets', () => {
    const landscapeBlock = wizardCss.slice(
      wizardCss.indexOf('@media screen and (orientation: landscape) and (max-height: 500px) {')
    );
    expect(landscapeBlock).toMatch(/--ui-mini-sheet-height:\s*88px/);
  });
});
