const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');

const manifest = {
  drawings: [
    { file: 'gatto.png', name: 'Gatto', category: 'animali', emoji: 'x' },
    { file: 'torta.png', name: 'Torta', category: 'festa', emoji: 'x' },
  ],
};

const savedTemplate = {
  id: 'tpl-1',
  nome: 'Invito mio',
  tipo: 'invito',
  categoria: 'Compleanno',
  background: '#FFF8F0',
};

const savedDraft = {
  id: 'draft-1',
  nome: 'Bozza',
  updatedAt: 1700000000000,
  state: {
    tipo: 'libero',
    template: { background: '#FFD6E7' },
    stickers: [{}],
    textElements: [{}],
    tapes: [{}],
    brushStrokes: [{}],
  },
};

function openApp(options = { width: 1280, height: 800 }) {
  const app = loadApp(options);
  app.window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(manifest) }));
  app.window.localStorage.setItem('studiomagico_templates', JSON.stringify([savedTemplate]));
  app.window.localStorage.setItem('studiomagico_drafts', JSON.stringify([savedDraft]));
  return app;
}

async function openColora(app) {
  await app.window.wizard.renderScreenColora();
  return app.document.getElementById('screen-colora');
}

describe('colouring gallery', () => {
  test('colora cards are slips', async () => {
    const screen = await openColora(openApp());
    const cards = [...screen.querySelectorAll('.colora-card')];
    expect(cards).toHaveLength(2);
    cards.forEach((card) => expect(card.classList.contains('ui-slip')).toBe(true));
  });

  test('colora filters are stickers', async () => {
    const screen = await openColora(openApp());
    const filters = [...screen.querySelectorAll('.colora-filter')];
    expect(filters.length).toBeGreaterThan(1);
    filters.forEach((filter) => expect(filter.classList.contains('ui-sticker')).toBe(true));
    const animals = screen.querySelector('.colora-filter[data-cat="animali"]');
    expect(animals.querySelector('svg.ui-icon')).not.toBeNull();
  });

  test('the category icon map has no icon for unknown categories', async () => {
    const app = openApp();
    app.window.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ drawings: [{ file: 'a.png', name: 'A', category: 'mystery' }] }),
      })
    );
    const screen = await openColora(app);
    const chip = screen.querySelector('.colora-filter[data-cat="mystery"]');
    expect(chip.querySelector('svg')).toBeNull();
    expect(chip.textContent).toContain('mystery');
  });

  test('an inherited property name as category does not break the filters', async () => {
    const app = openApp();
    app.window.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({ drawings: [{ file: 'x.png', name: 'X', category: 'constructor', emoji: 'x' }] }),
      })
    );
    const screen = await openColora(app);
    const filter = screen.querySelector('.colora-filter[data-cat="constructor"]');
    expect(filter).not.toBeNull();
    expect(filter.querySelector('svg')).toBeNull();
  });

  test('the upload button is a sticker with an icon', async () => {
    const screen = await openColora(openApp());
    const upload = screen.querySelector('#btn-colora-upload');
    expect(upload.classList.contains('ui-sticker')).toBe(true);
    expect(upload.querySelector('svg.ui-icon-upload-simple')).not.toBeNull();
  });
});

describe('saved templates and drafts', () => {
  test('type tags use icons', () => {
    const { editor, document } = openApp();
    editor._renderMyTemplatesGrid();
    editor._renderDraftsGrid();
    const templateCard = document.querySelector('#my-tpls-grid .my-tpl-card');
    const draftCard = document.querySelector('#drafts-grid .my-tpl-card');
    expect(templateCard.querySelector('.my-tpl-swatch svg.ui-icon-envelope-open')).not.toBeNull();
    expect(draftCard.querySelector('.my-tpl-swatch svg.ui-icon-ruler')).not.toBeNull();
    [templateCard, draftCard].forEach((card) => {
      expect(card.querySelector('.my-tpl-tag svg.ui-icon')).not.toBeNull();
      expect(card.textContent).not.toContain('undefined');
    });
  });

  test('an unknown type falls back to a file icon', () => {
    const { window, editor, document } = openApp();
    window.localStorage.setItem(
      'studiomagico_templates',
      JSON.stringify([{ ...savedTemplate, id: 'tpl-2', tipo: 'mystery' }])
    );
    editor._renderMyTemplatesGrid();
    expect(document.querySelector('#my-tpls-grid .my-tpl-swatch svg.ui-icon-file')).not.toBeNull();
  });

  test.each(['constructor', 'toString', '__proto__'])(
    'an inherited property name %s as type takes the fallback icon',
    (tipo) => {
      const { window, editor, document } = openApp();
      window.localStorage.setItem(
        'studiomagico_templates',
        JSON.stringify([{ ...savedTemplate, id: 'tpl-3', tipo }])
      );
      window.localStorage.setItem(
        'studiomagico_drafts',
        JSON.stringify([{ ...savedDraft, state: { ...savedDraft.state, tipo } }])
      );
      editor._renderMyTemplatesGrid();
      editor._renderDraftsGrid();
      expect(document.querySelector('#my-tpls-grid .my-tpl-swatch svg.ui-icon-file')).not.toBeNull();
      expect(document.querySelector('#drafts-grid .my-tpl-swatch svg.ui-icon-ruler')).not.toBeNull();
    }
  );

  test('draft counters use icons', () => {
    const { editor, document } = openApp();
    editor._renderDraftsGrid();
    const counts = document.querySelector('#drafts-grid .draft-counts');
    ['sticker', 'text-aa', 'tape', 'paint-brush'].forEach((name) =>
      expect(counts.querySelector(`svg.ui-icon-${name}`)).not.toBeNull()
    );
  });

  test('the type labels carry an icon and no emoji', () => {
    const { editor } = openApp();
    Object.values(editor._TIPO_LABELS).forEach((info) => {
      expect(typeof info.icon).toBe('string');
      expect(info.emoji).toBeUndefined();
    });
    expect(editor._TIPO_LABELS.invito.icon).toBe('envelope-open');
  });
});

describe('no emoji on colora, drafts, my templates, free setup', () => {
  const screenIds = ['screen-colora', 'screen-drafts', 'screen-my-templates', 'screen-free'];

  test.each(screenIds)('%s text has no emoji', async (screenId) => {
    const app = openApp();
    await openColora(app);
    app.editor._renderMyTemplatesGrid();
    app.editor._renderDraftsGrid();
    expect(findEmoji(app.document.getElementById(screenId).textContent)).toEqual([]);
  });

  test('the background mode tabs and gradient directions use icons', () => {
    const { document } = openApp();
    const tabs = document.querySelectorAll('#screen-free .bg-mode-tab');
    expect(tabs[0].querySelector('svg.ui-icon-palette')).not.toBeNull();
    expect(tabs[1].querySelector('svg.ui-icon-gradient')).not.toBeNull();
    document.querySelectorAll('#screen-free .bg-dir-btn').forEach((button) =>
      expect(button.querySelector('svg.ui-icon')).not.toBeNull()
    );
  });

  test('format chips are big stickers with an icon', () => {
    const { document } = openApp();
    const chips = [...document.querySelectorAll('#screen-free .type-card')];
    expect(chips).toHaveLength(5);
    chips.forEach((chip) => {
      expect(chip.classList.contains('ui-sticker')).toBe(true);
      expect(chip.querySelector('svg.ui-icon')).not.toBeNull();
    });
  });
});

describe('gallery stylesheet', () => {
  const gallery = readCss('gallery');

  test('gallery.css uses no legacy token', () => {
    expect(gallery).not.toMatch(/var\(--(magic|grad|rosa|giallo|menta|blu|viola|arancio|crema|dark|sh|shadow|r|font)-?[a-z]*\)/);
  });

  test('gallery.css defines only --ui- custom properties', () => {
    const declared = gallery.match(/(^|[;{\s])--[a-z0-9-]+(?=\s*:)/g) || [];
    declared.forEach((name) => expect(name.replace(/^[;{\s]+/, '')).toMatch(/^--ui-/));
  });

  test('the shared background tab and gradient control rules live in editor.css', () => {
    ['.bg-mode-tab', '.bg-dir-btn', '.bg-gradient-preview', '.bg-swatch'].forEach((selector) =>
      expect(readCss('editor')).toContain(selector)
    );
  });

  test('the step bar is hidden on the drafts and my templates screens', () => {
    expect(readCss('base')).toMatch(/body\.mode-my-tpls \.step-bar[^{]*\{[^}]*display:\s*none/);
    expect(readCss('base')).toMatch(/body\.mode-drafts \.step-bar[^{]*\{[^}]*display:\s*none/);
  });

  const mobileQuery = 'screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)';
  const landscapeQuery = 'screen and (orientation: landscape) and (max-height: 500px)';
  const narrowQuery = 'screen and (max-width: 420px)';

  function declarationsIn(query, selector) {
    const blockStart = gallery.indexOf(`@media ${query} {`);
    expect(blockStart).toBeGreaterThanOrEqual(0);
    const block = gallery.slice(blockStart, gallery.indexOf('\n}\n', blockStart));
    const ruleStart = block.indexOf(`${selector} {`);
    expect(ruleStart).toBeGreaterThanOrEqual(0);
    return block.slice(ruleStart, block.indexOf('}', ruleStart));
  }

  test('page titles leave font, colour and size to the banner', () => {
    ['.my-tpls-title'].forEach((selector) => {
      const escaped = selector.replace('.', '\\.');
      const rules = [...gallery.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'g'))].map((match) => match[1]);
      expect(rules.join('\n')).not.toMatch(/color|font-|line-height|letter-spacing|margin|text-align/);
    });
    expect(gallery).not.toMatch(/#screen-colora \.step-title/);
  });

  test('text on the cork is ink and bold', () => {
    const freeTitle = gallery.match(/\.free-section-title\s*\{([^}]*)\}/)[1];
    expect(freeTitle).toMatch(/color:\s*var\(--board-ink\)/);
    expect(freeTitle).toMatch(/font-weight:\s*700/);
    expect(gallery.match(/\.colora-loading\s*\{([^}]*)\}/)[1]).toMatch(/color:\s*var\(--board-ink\)/);
    expect(gallery.match(/\}\s*\.colora-empty \{([^}]*)\}/)[1]).toMatch(/background:\s*var\(--ui-paper\)/);
  });

  test('the Sfumatura labels of Crea libero are bold ink, only inside #screen-free', () => {
    const rules = [...gallery.matchAll(/#screen-free :is\(\.bg-gradient-color, \.bg-gradient-dir-label\)\s*\{([^}]*)\}/g)];
    expect(rules).toHaveLength(1);
    expect(rules[0][1]).toMatch(/color:\s*var\(--board-ink\)/);
    expect(rules[0][1]).toMatch(/font-weight:\s*700/);
    expect(gallery).not.toMatch(/(^|[}\s,])\.bg-gradient-(color|dir-label)\s*\{/);
  });

  test('the banner of the saved templates and drafts pages sits on the Back button centre', () => {
    const banner = gallery.match(/\.my-tpls-header \.page-banner\s*\{([^}]*)\}/);
    expect(banner).not.toBeNull();
    expect(banner[1]).toMatch(/margin-bottom:\s*0/);
  });

  test('the action row of saved cards wraps its label and hides the arrow on phones', () => {
    const actions = declarationsIn(mobileQuery, ':is(#screen-my-templates, #screen-drafts) .my-tpl-use.ui-sticker');
    expect(actions).toContain('min-width: 0;');
    expect(actions).toContain('white-space: normal;');
    expect(declarationsIn(mobileQuery, ':is(#screen-my-templates, #screen-drafts) .my-tpl-use .ui-icon')).toContain(
      'display: none;'
    );
  });

  test('the free setup swatches reach the touch target size on phones', () => {
    const swatch = declarationsIn(mobileQuery, '#screen-free .bg-swatch');
    expect(swatch).toContain('width: var(--ui-touch-target);');
    expect(swatch).toContain('height: var(--ui-touch-target);');
    expect(declarationsIn(narrowQuery, '#screen-free .bg-palette')).toContain('column-gap: 2px;');
  });

  test('the colora footer keeps the sizing of the wizard footer on phones', () => {
    const footerButton = declarationsIn(mobileQuery, '#screen-colora .nav-buttons .btn.ui-sticker');
    expect(footerButton).toContain('min-height: 48px;');
    expect(footerButton).toContain('padding: 10px 18px;');
    expect(footerButton).toContain('font-size: 16px;');
  });

  test('phone landscape compacts the colora header so cards show above the footer', () => {
    expect(declarationsIn(landscapeQuery, '#screen-colora .step-subtitle')).toContain('display: none;');
    const filters = declarationsIn(landscapeQuery, '.colora-filters');
    expect(filters).toContain('flex-wrap: nowrap;');
    expect(filters).toContain('overflow-x: auto;');
  });

  test('gallery.css loads after wizard.css and before mobile.css', () => {
    const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
    const order = ['wizard.css', 'gallery.css', 'mobile.css'].map((name) => html.indexOf(`css/${name}`));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
