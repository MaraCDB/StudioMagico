const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');
const { mediaBlock } = require('./helpers/css-rules');

const toolLabels = ['Sticker', 'Testo', 'Nastro', 'Colore', 'Forme', 'Sfondo', 'Foto'];
const panelIds = ['panel-sticker', 'panel-text', 'panel-tape', 'panel-color', 'panel-background', 'panel-shape', 'panel-photo'];
const contentGridSelector = '.sticker-grid, .font-grid';

function openEditor(size) {
  const app = loadApp(size);
  app.editor.initFree('libero', '#fff', 15, 10);
  return app;
}

function ruleBody(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^{}]*)\\}`).exec(css);
  return match ? match[1] : null;
}

function chromeText(panel) {
  const clone = panel.cloneNode(true);
  clone.querySelectorAll(contentGridSelector).forEach((grid) => grid.remove());
  return clone.textContent;
}

describe.each([
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
])('editor tool tray (%s)', (_name, size) => {
  test('seven tools with icon and short label', () => {
    const { document } = openEditor(size);
    const buttons = [...document.querySelectorAll('#toolbar .tool-btn[data-tool]')];
    expect(buttons.map((button) => button.querySelector('.tool-btn-label').textContent)).toEqual(toolLabels);
    buttons.forEach((button) => {
      expect(button.classList.contains('ui-sticker')).toBe(true);
      expect(button.querySelector('svg.ui-icon')).not.toBeNull();
    });
  });

  test('no emoji in tool buttons and panel chrome', () => {
    const { document } = openEditor(size);
    document.querySelectorAll('#toolbar .tool-btn').forEach((button) => {
      expect(findEmoji(button.textContent)).toEqual([]);
    });
    panelIds.forEach((id) => {
      const panel = document.getElementById(id);
      expect(panel).not.toBeNull();
      expect(findEmoji(chromeText(panel))).toEqual([]);
    });
  });

  test('sticker tabs use icons', () => {
    const { document } = openEditor(size);
    const tabs = [...document.querySelectorAll('#panel-sticker .sticker-tab')];
    expect(tabs).toHaveLength(6);
    tabs.forEach((tab) => {
      expect(tab.querySelector('svg.ui-icon')).not.toBeNull();
      expect(findEmoji(tab.textContent)).toEqual([]);
    });
  });

  test('colour panel, background tabs and gradient arrows use icons', () => {
    const { document } = openEditor(size);
    const iconHosts = [
      '#panel-color .color-tab',
      '#panel-color .clear-strokes-btn',
      '#panel-background .bg-mode-tab',
      '#panel-background .bg-dir-btn',
    ];
    iconHosts.forEach((selector) => {
      const nodes = document.querySelectorAll(selector);
      expect(nodes.length).toBeGreaterThan(0);
      nodes.forEach((node) => expect(node.querySelector('svg.ui-icon')).not.toBeNull());
    });
    document.querySelectorAll('#panel-background .bg-dir-btn').forEach((button) => {
      expect(button.getAttribute('aria-label')).toBeTruthy();
    });
  });
});

describe('editor tool tray stylesheets', () => {
  const canvasCss = readCss('canvas');
  const editorCss = readCss('editor');

  test('wood shows around the sheet', () => {
    const wrapper = ruleBody(canvasCss, '#canvas-wrapper');
    expect(wrapper).not.toBeNull();
    expect(wrapper).not.toMatch(/gradient\(/);
    expect(wrapper).not.toMatch(/--sh-/);
    expect(wrapper).not.toMatch(/background/);
    expect(wrapper).not.toMatch(/box-shadow/);
    const card = ruleBody(canvasCss, '#card-canvas');
    expect(card).not.toBeNull();
    expect(card).not.toMatch(/gradient\(/);
    expect(card).not.toMatch(/--sh-/);
    expect(card).toMatch(/background:\s*#FFF8F0/);
    expect(card).toMatch(/border-radius:\s*20px/);
  });

  test('the rotate handle has a flat fill', () => {
    ['.layer-rotate-handle'].forEach((selector) => {
      const body = ruleBody(canvasCss, selector);
      expect(body).not.toBeNull();
      expect(body).not.toMatch(/gradient\(/);
      expect(body).toMatch(/background:\s*var\(--ui-purple\)/);
    });
  });

  test('sticker elements keep the Quicksand font of the printed card', () => {
    expect(ruleBody(canvasCss, '.sticker-el')).toMatch(/font-family:\s*'Quicksand',\s*sans-serif/);
  });

  test('the toolbar scroll shades are gone from the phone stylesheet', () => {
    const withoutMasks = readCss('mobile').replace(/(?:-webkit-)?mask-image:[^;]*;/g, '');
    expect(withoutMasks).not.toMatch(/gradient\(/);
  });

  test('the editor rules use only --ui, --frame and --toolbar-height custom properties and no gradient', () => {
    expect(editorCss).not.toMatch(/var\(--(?!ui-|frame-|toolbar-height(?![\w-]))/);
    expect(editorCss).not.toMatch(/gradient\(/);
  });

  test('desktop panels open as a right column with a close button, only on desktop', () => {
    const desktopStart = editorCss.indexOf('@media screen and (min-width: 761px) and (min-height: 501px)');
    expect(desktopStart).toBeGreaterThan(-1);
    const outside = editorCss.slice(0, desktopStart);
    expect(outside).not.toMatch(/#panel-sticker[^{]*\{[^}]*position:\s*(absolute|fixed)/);
    const desktop = editorCss.slice(desktopStart);
    expect(desktop).not.toMatch(/bottom:\s*calc\(100% \+ 16px\)/);
    expect(desktop).toMatch(/#panel-photo\s*\{[^}]*position:\s*fixed[^}]*right:/);
    expect(desktop).toMatch(/#toolbar > \[id\^="panel-"\] \.sheet-close\s*\{[^}]*display:\s*block/);
    expect(ruleBody(desktop.replace(/^[^{]*\{/, ''), '#toolbar')).toMatch(/position:\s*fixed/);
  });

  test('zoom controls move left of any open side panel on every layout', () => {
    expect(ruleBody(canvasCss, '.zoom-controls')).toMatch(/right:\s*calc\(12px \+ var\(--sheet-inset-right, 0px\)\)/);
    expect(readCss('mobile')).not.toMatch(/\.zoom-controls/);
  });

  test('landscape phone side sheets leave room for the zoom controls', () => {
    const landscape = mediaBlock(readCss('mobile'), '@media screen and (orientation: landscape) and (max-height: 500px) {');
    const sheetWidth = 'width: clamp(240px, 100vw - 380px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px), 320px);';
    ['#toolbar [id^="panel-"]', '#tape-popup'].forEach((selector) => {
      expect(ruleBody(landscape, `body[class*="mode-editor-"] ${selector}`)).toContain(sheetWidth);
    });
  });

  test('the landscape phone tape popup keeps its swatches below the close button', () => {
    const landscape = mediaBlock(readCss('mobile'), '@media screen and (orientation: landscape) and (max-height: 500px) {');
    expect(ruleBody(landscape, 'body[class*="mode-editor-"] #tape-popup')).toContain('padding-top: var(--ui-touch-target);');
  });

  test('a narrow window with a mouse tightens the zoom controls of a zoomed sheet with a selection', () => {
    const narrowMouse = mediaBlock(canvasCss, '@media (max-width: 900px) and (pointer: fine) {');
    expect(ruleBody(narrowMouse, '#canvas-wrapper.is-zoomed .zoom-controls.has-selection')).toMatch(/gap:\s*4px/);
  });
});
