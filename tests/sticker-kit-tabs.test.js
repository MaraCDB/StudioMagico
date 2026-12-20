const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');

function openEditor({ template = 'free', kitId = null, age = null } = {}) {
  const app = loadApp();
  const { window } = app;
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  if (template === 'free') {
    window.editor.initFree('libero', '#fff', 15, 10);
  } else {
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  }
  window.APP_STATE.kitId = kitId;
  window.APP_STATE.age = age;
  window.editor.init();
  return app;
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

describe('sticker panel kit tabs', () => {
  test('the test kit tab holds 9 pieces, 5 lettering presets and 1 badge', () => {
    const { document } = openEditor();
    const panel = document.getElementById('panel-sticker');
    const tab = panel.querySelector('.sticker-tab[data-kit="test"]');
    expect(tab).not.toBeNull();
    const grid = panel.querySelector(`.sticker-grid[data-cat="${tab.dataset.cat}"]`);
    expect(grid.querySelectorAll('[data-kit-piece]')).toHaveLength(9);
    expect(grid.querySelectorAll('[data-lettering]')).toHaveLength(5);
    expect(grid.querySelectorAll('[data-badge]')).toHaveLength(1);
  });

  test('the kit tab icon is the hero image and pieces show their WebP', () => {
    const { document } = openEditor();
    const panel = document.getElementById('panel-sticker');
    const icon = panel.querySelector('.sticker-tab[data-kit="test"] img');
    expect(icon.getAttribute('src')).toBe('assets/themes/test/hero.webp');
    const piece = panel.querySelector('[data-kit-piece="corner"] img');
    expect(piece.getAttribute('src')).toBe('assets/themes/test/corner.webp');
  });

  test('kit tabs come before the six emoji tabs', () => {
    const { document } = openEditor();
    const tabs = [...document.querySelectorAll('#panel-sticker .sticker-tab')];
    expect(tabs).toHaveLength(7);
    expect(tabs[0].dataset.kit).toBe('test');
    tabs.slice(1).forEach((tab) => expect(tab.dataset.kit).toBeUndefined());
  });

  test('clicking a kit tab shows only its grid', () => {
    const { document, window } = openEditor();
    const panel = document.getElementById('panel-sticker');
    const kitTab = panel.querySelector('.sticker-tab[data-kit="test"]');
    click(window, kitTab);
    expect(kitTab.classList.contains('active')).toBe(true);
    const visible = [...panel.querySelectorAll('.sticker-grid')].filter((grid) => !grid.hidden);
    expect(visible).toHaveLength(1);
    expect(visible[0].dataset.cat).toBe(kitTab.dataset.cat);
  });

  test('clicking a piece adds one kit piece element', () => {
    const { document, window } = openEditor();
    click(window, document.querySelector('[data-kit-piece="hero"]'));
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(1);
    expect(window.APP_STATE.kitPieces[0]).toMatchObject({ kitId: 'test', piece: 'hero' });
  });

  test('clicking the ground piece adds it on top of the existing elements', () => {
    const { document, window } = openEditor();
    click(window, document.querySelector('[data-kit-piece="hero"]'));
    const ground = document.querySelector('[data-kit-piece="ground"]');
    expect(ground.querySelector('img').getAttribute('src')).toBe('assets/themes/test/ground.webp');
    click(window, ground);
    const [hero, added] = window.APP_STATE.kitPieces;
    expect(added).toMatchObject({ kitId: 'test', piece: 'ground', childAdded: true });
    expect(added.z).toBeGreaterThan(hero.z);
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(2);
  });

  test('clicking a lettering preset adds a lettering with alternating style', () => {
    const { document, window } = openEditor();
    const calls = [];
    window.editor.addLettering = (...args) => calls.push(args);
    const items = [...document.querySelectorAll('[data-lettering]')];
    click(window, items[0]);
    click(window, items[1]);
    expect(calls).toEqual([
      [items[0].dataset.lettering, 'ribbon', 0],
      [items[1].dataset.lettering, 'bubble', 1]
    ]);
  });

  test('clicking the badge adds an age badge with the state age or 5', () => {
    const { document, window } = openEditor({ age: 7 });
    click(window, document.querySelector('[data-badge]'));
    expect(window.APP_STATE.badges.map((badge) => badge.value)).toEqual([7]);

    const fresh = openEditor();
    click(fresh.window, fresh.document.querySelector('[data-badge]'));
    expect(fresh.window.APP_STATE.badges.map((badge) => badge.value)).toEqual([5]);
  });

  test('the tab stays on an old template and adding keeps festaId null', () => {
    const { document, window } = openEditor({ template: 'old' });
    expect(document.querySelector('#panel-sticker .sticker-tab[data-kit="test"]')).not.toBeNull();
    click(window, document.querySelector('[data-kit-piece="hero"]'));
    expect(window.APP_STATE.festaId).toBeNull();
    expect(window.APP_STATE.kitId).toBeNull();
  });

  test('the panel chrome and kit grids contain no emoji', () => {
    const { document } = openEditor();
    const panel = document.getElementById('panel-sticker');
    const kitGrid = panel.querySelector('.sticker-grid[data-cat="kit-test"]');
    expect(findEmoji(kitGrid.outerHTML)).toEqual([]);
    panel.querySelectorAll('.sticker-tab[data-kit]').forEach((tab) => {
      expect(findEmoji(tab.outerHTML)).toEqual([]);
    });
  });

  test('a second editor open with another kit reorders tabs without duplicates', () => {
    const { document, window } = openEditor({ kitId: 'test' });
    window.THEME_KITS_READY = ['birthday'];
    window.APP_STATE.kitId = 'birthday';
    window.editor.initFree('libero', '#fff', 15, 10);
    const tabs = [...document.querySelectorAll('#panel-sticker .sticker-tab[data-kit]')];
    expect(tabs.map((tab) => tab.dataset.kit)).toEqual(['birthday', 'test']);
    expect(document.querySelectorAll('#panel-sticker')).toHaveLength(1);

    click(window, document.querySelector('[data-kit-piece="hero"]'));
    expect(window.APP_STATE.kitPieces.filter((piece) => piece.piece === 'hero')).toHaveLength(1);
  });

  test('the kit of the current card is the active tab, otherwise the first emoji tab', () => {
    const withKit = openEditor({ kitId: 'test' });
    const activeKit = withKit.document.querySelectorAll('#panel-sticker .sticker-tab.active');
    expect(activeKit).toHaveLength(1);
    expect(activeKit[0].dataset.kit).toBe('test');

    const withoutKit = openEditor();
    const activeFree = withoutKit.document.querySelectorAll('#panel-sticker .sticker-tab.active');
    expect(activeFree).toHaveLength(1);
    expect(activeFree[0].dataset.kit).toBeUndefined();
  });
});
