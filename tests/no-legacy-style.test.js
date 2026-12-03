const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');

const repoRoot = path.join(__dirname, '..');
const cssDirectory = path.join(repoRoot, 'css');
const allCssNames = fs
  .readdirSync(cssDirectory)
  .filter((fileName) => fileName.endsWith('.css'))
  .map((fileName) => fileName.replace(/\.css$/, ''));
const newLookCssNames = ['base', 'home', 'wizard', 'gallery', 'editor', 'canvas', 'mobile'];
const legacyTokenPattern =
  /var\(--(magic|grad|rosa|giallo|menta|blu|viola|arancio|dark|crema|sh-|shadow-|r-|font-display|font-body|ink|paper|surface|sheet-paper|spring|ease|font-script|font-hand)/;

function ruleBody(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^{}]*)\\}`).exec(css);
  return match ? match[1] : null;
}

function declarationsOf(css, property) {
  return [...css.matchAll(new RegExp(`(?:^|[;{\\s])${property}\\s*:\\s*([^;}]+)`, 'g'))].map((match) => match[1]);
}

describe('style.css is gone', () => {
  test('the file does not exist and index.html does not link it', () => {
    expect(fs.existsSync(path.join(cssDirectory, 'style.css'))).toBe(false);
    expect(fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8')).not.toMatch(/style\.css/);
  });
});

describe('legacy tokens', () => {
  test.each(allCssNames)('%s.css reads no legacy token', (name) => {
    expect(readCss(name)).not.toMatch(legacyTokenPattern);
  });

  test.each(allCssNames)('%s.css defines no legacy token', (name) => {
    expect(readCss(name)).not.toMatch(
      /--(magic-[a-z]+|grad-[a-z]+|rosa|giallo|menta|blu|viola|arancio|dark|crema|sh-[a-z]+|shadow-[a-z]+|r-[a-z]+|font-display|font-body|ink|ink-soft|ink-faint|paper|paper-warm|surface|surface-tint|sheet-paper|spring|spring-soft|ease|font-script|font-hand)\s*:/
    );
  });
});

describe('card paper and corners', () => {
  test('#card-canvas inlines the old paper colour and corner radius', () => {
    const card = ruleBody(readCss('canvas'), '#card-canvas');
    expect(card).toMatch(/background:\s*#FFF8F0\s*;/);
    expect(card).toMatch(/border-radius:\s*20px\s*;/);
  });
});

describe('no UI fonts from the old look', () => {
  test.each(allCssNames)("%s.css never sets 'Baloo 2' or 'Quicksand' as UI font", (name) => {
    const families = declarationsOf(readCss(name), 'font-family');
    const offenders = families.filter((family) => /Baloo 2|Quicksand/.test(family) && !/var\(--ui-font/.test(family));
    const allowed = name === 'canvas' ? ["'Quicksand', sans-serif"] : [];
    expect(offenders.map((family) => family.trim()).filter((family) => !allowed.includes(family))).toEqual([]);
  });
});

describe('no gradients or coloured glows in the new look', () => {
  test.each(newLookCssNames)('%s.css has no gradient outside masks and shadows only from tokens', (name) => {
    const css = readCss(name);
    const withoutMasks = css.replace(/(?:-webkit-)?mask-image\s*:[^;]+;/g, '');
    const withoutAllowedGradient =
      name === 'home' ? withoutMasks.replace(/\.pedina::after\s*\{[^}]*\}/, '') : withoutMasks;
    expect(withoutAllowedGradient).not.toMatch(/gradient\(/);

    const shadowValues = declarationsOf(css, 'box-shadow').filter((value) => value.trim() !== 'none');
    shadowValues.forEach((value) => {
      expect(value).toMatch(/var\(--ui-[a-z-]+\)/);
      expect(value).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    });
  });

  test('base.css defines the shadow tokens', () => {
    const root = ruleBody(readCss('base'), ':root');
    ['--ui-shadow-rest', '--ui-shadow-lift', '--ui-shadow-press', '--ui-shadow-photo', '--ui-shadow-tape'].forEach(
      (token) => expect(root).toContain(`${token}:`)
    );
    expect(root).toMatch(/--ui-shadow-photo:\s*0 4px 14px rgba\(0, 0, 0, 0\.18\)/);
    expect(root).toMatch(/--ui-shadow-tape:\s*0 1px 2px rgba\(92, 64, 32, 0\.2\)/);
  });
});

describe('rotate hint', () => {
  test('uses an icon and a sticker button instead of an emoji and the legacy button', () => {
    const { document } = loadApp({ width: 390, height: 844 });
    expect(document.querySelector('.rotate-hint-icon svg.ui-icon')).not.toBeNull();
    expect(document.getElementById('rotate-hint-dismiss').classList.contains('ui-sticker')).toBe(true);
  });
});

describe('shared button rules', () => {
  test('the sticker button states live once in base.css', () => {
    expect(readCss('gallery')).not.toMatch(/\.btn\.ui-sticker:|\.btn-primary\.ui-sticker/);
    const wizard = readCss('wizard');
    expect(wizard).not.toMatch(/\.btn\.ui-sticker:disabled/);
    expect(wizard).not.toMatch(/\.btn-primary\.ui-sticker\s*\{[^}]*background:/);
    expect(wizard).not.toMatch(/\.btn\.ui-sticker:(hover|active):not\(:disabled\)\s*\{[^}]*box-shadow/);
    const base = readCss('base');
    ['.btn.ui-sticker:hover:not(:disabled)', '.btn.ui-sticker:active:not(:disabled)', '.btn.ui-sticker:disabled'].forEach(
      (selector) => expect(ruleBody(base, selector)).not.toBeNull()
    );
    expect(ruleBody(base, '.btn-primary.ui-sticker')).toMatch(/background:\s*var\(--ui-mint\)/);
  });
});

describe('whole-app emoji sweep', () => {
  const manifest = { drawings: [{ file: 'gatto.png', name: 'Gatto', category: 'animali', emoji: 'x' }] };

  function visibleText(document) {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('.sticker-grid, .font-grid, #card-canvas, script').forEach((node) => node.remove());
    return clone.textContent;
  }

  test.each([
    [1280, 800],
    [390, 844],
  ])('no emoji in chrome at %ix%i', async (width, height) => {
    const app = loadApp({ width, height });
    app.window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(manifest) }));
    const { editor, document } = app;
    const found = [];

    const collect = (label) => found.push(...findEmoji(visibleText(document)).map((emoji) => `${label}:${emoji}`));

    editor._showMenu();
    collect('menu');
    editor._showWizard();
    [1, 2, 3].forEach((step) => {
      app.window.wizard.goToStep(step);
      collect(`wizard-${step}`);
    });
    await editor._showColora();
    collect('colora');
    editor._showDrafts();
    collect('drafts');
    editor._showMyTemplates();
    collect('my-templates');
    editor._showScreenFree();
    collect('free');
    editor.initFree('biglietto', '#FFF8F0');
    collect('editor');

    expect(found).toEqual([]);
  });
});
