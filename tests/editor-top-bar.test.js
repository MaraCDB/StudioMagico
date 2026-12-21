const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');

const trayOrder = [
  'action-btn-print',
  'action-btn-save-draft',
  'action-btn-coordinate',
  'action-btn-save-tpl',
  'action-btn-export',
  'more-menu-separator',
  'btn-restart',
  'action-btn-clear',
];

function openEditor(size) {
  const app = loadApp(size);
  app.editor.initFree('libero', '#fff', 15, 10);
  return app;
}

function trayKeys(document) {
  return [...document.getElementById('more-menu-items').children].map((node) => {
    if (node.id) return node.id;
    if (node.classList.contains('more-menu-separator')) return 'more-menu-separator';
    return [...node.firstElementChild.classList].find((name) => name.startsWith('action-btn-'));
  });
}

function ruleBody(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^{}]*)\\}`).exec(css);
  return match ? match[1] : null;
}

describe.each([
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
])('editor top bar (%s)', (_name, size) => {
  test('top bar order', () => {
    const { document } = openEditor(size);
    const ids = [...document.getElementById('editor-bar').children].map((node) => node.id);
    expect(ids.indexOf('btn-editor-home')).toBe(0);
    expect(ids.indexOf('editor-bar-actions')).toBeGreaterThan(ids.indexOf('btn-editor-home'));
    expect(ids.indexOf('btn-more')).toBeGreaterThan(ids.indexOf('editor-bar-actions'));
    const actions = document.getElementById('editor-bar-actions');
    expect(actions.querySelector('.action-btn-undo')).not.toBeNull();
    expect(actions.querySelector('.action-btn-redo')).not.toBeNull();
  });

  test('tray order', () => {
    const { document } = openEditor(size);
    expect(trayKeys(document)).toEqual(trayOrder);
  });

  test('Home keeps the work', () => {
    const { window, document } = openEditor(size);
    window.APP_STATE.stickers.push({ id: 's1', emoji: 'A', x: 10, y: 10 });
    document.getElementById('btn-editor-home').click();
    expect(document.body.classList.contains('mode-menu')).toBe(true);
    expect(window.APP_STATE.stickers).toHaveLength(1);
  });

  test('labels have no emoji and match the spec', () => {
    const { document } = openEditor(size);
    const labels = [...document.querySelectorAll('#more-menu-items .tool-btn-label')].map((node) => node.textContent);
    expect(labels).toEqual(['Stampa', 'Salva', 'Fai il coordinato', 'Modello', 'Immagine', 'Ricomincia', 'Cancella tutto']);
    expect(document.getElementById('btn-more').textContent.trim()).toBe('Finito!');
    expect(findEmoji(document.getElementById('editor-bar').textContent)).toEqual([]);
    expect(findEmoji(document.getElementById('more-menu').textContent)).toEqual([]);
  });

  test('every top bar and tray button carries an svg icon', () => {
    const { document } = openEditor(size);
    const buttons = document.querySelectorAll('#editor-bar button, #more-menu-items button');
    expect(buttons.length).toBeGreaterThanOrEqual(10);
    buttons.forEach((button) => {
      expect(button.querySelector('svg.ui-icon')).not.toBeNull();
    });
  });

  test('home is an icon with a name', () => {
    const { document } = openEditor(size);
    const home = document.getElementById('btn-editor-home');
    expect(home.getAttribute('aria-label')).toBe('Home');
    expect(home.querySelector('svg.ui-icon-house')).not.toBeNull();
  });

  test('undo and redo are icon-only with names', () => {
    const { document } = openEditor(size);
    const undo = document.querySelector('.action-btn-undo');
    const redo = document.querySelector('.action-btn-redo');
    expect(undo.getAttribute('aria-label')).toBe('Annulla');
    expect(redo.getAttribute('aria-label')).toBe('Ripeti');
    expect(undo.querySelector('svg.ui-icon')).not.toBeNull();
    expect(redo.querySelector('svg.ui-icon')).not.toBeNull();
  });

  test('the toolbar has no action buttons', () => {
    const { document } = openEditor(size);
    expect(document.querySelectorAll('#toolbar .action-btn-wrap')).toHaveLength(0);
  });

  test('separator is created once', () => {
    const { window, document } = openEditor(size);
    window.MobileShell.relocateActionButtons('desktop');
    window.MobileShell.relocateActionButtons('mobile');
    window.MobileShell.relocateActionButtons('desktop');
    expect(document.querySelectorAll('#more-menu-items .more-menu-separator')).toHaveLength(1);
  });

  test('no action-divider is created', () => {
    const { document } = openEditor(size);
    expect(document.querySelectorAll('.action-divider')).toHaveLength(0);
  });

  test('the tray opens from Finito! and closes on a choice', () => {
    const { window, document } = openEditor(size);
    document.getElementById('btn-more').click();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(true);
    document.querySelector('#more-menu-items .action-btn-save-draft').click();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
  });

  test('deleting a saved model asks with the word modello', () => {
    const { window, editor, document } = loadApp(size);
    window.localStorage.setItem(
      'studiomagico_templates',
      JSON.stringify([{ id: 'tpl-1', nome: 'Invito mio', tipo: 'invito', categoria: 'Compleanno', background: '#FFF8F0' }])
    );
    editor._renderMyTemplatesGrid();
    document.querySelector('.my-tpl-delete').click();
    expect(document.getElementById('confirm-dialog').textContent).toContain('Vuoi eliminare il modello "Invito mio"?');
  });
});

describe('editor top bar stylesheet', () => {
  const editorCss = readCss('editor');

  test('the label of the icon-only buttons is hidden visually, outside any media query', () => {
    const body = ruleBody(editorCss, '#editor-bar .tool-btn-label');
    expect(body).not.toBeNull();
    expect(body).toMatch(/clip-path:\s*inset\(50%\)/);
    expect(body).not.toMatch(/display:\s*none/);
  });

  test('the logo is hidden in every editor mode and the bar is shown', () => {
    expect(ruleBody(editorCss, 'body[class*="mode-editor-"] .app-header .logo')).toMatch(/display:\s*none/);
    expect(ruleBody(editorCss, 'body[class*="mode-editor-"] .editor-bar')).toMatch(/display:\s*flex/);
  });

  test('the step bar is hidden in every editor mode', () => {
    const base = readCss('base');
    ['wizard', 'free', 'colora'].forEach((mode) => {
      expect(base).toContain(`body.mode-editor-${mode} .step-bar`);
    });
  });

  test('the separator spans the whole tray', () => {
    expect(ruleBody(editorCss, '.more-menu-separator')).toMatch(/grid-column:\s*1\s*\/\s*-1/);
  });

  test('editor.css uses only --ui, --frame and --toolbar-height custom properties', () => {
    expect(editorCss).not.toMatch(/var\(--(?!ui-|frame-|toolbar-height(?![\w-]))/);
  });

  test('no rule left for the action divider', () => {
    ['print', 'mobile'].forEach((name) => {
      expect(readCss(name)).not.toContain('action-divider');
    });
  });

  test('the phone editor header sits on the paper surface', () => {
    const mobile = readCss('mobile');
    const start = mobile.indexOf('body[class*="mode-editor-"] .app-header {');
    const body = mobile.slice(start, mobile.indexOf('}', start));
    expect(body).toMatch(/background:\s*var\(--ui-paper\)/);
  });

  test('phone toasts sit above the dock and its inset', () => {
    const mobile = readCss('mobile');
    const portrait = mobile.slice(0, mobile.indexOf('@media screen and (orientation: landscape) and (max-height: 500px)'));
    expect(portrait).toMatch(
      /body\[class\*="mode-editor-"\] \.toast \{[^}]*bottom:\s*calc\(var\(--dock-size\) \+ env\(safe-area-inset-bottom, 0px\) \+ 12px \+ var\(--frame-edge\)\)/
    );
  });

  test('landscape toasts stay clear of the side dock', () => {
    const mobile = readCss('mobile');
    const landscape = mobile.slice(mobile.indexOf('@media screen and (orientation: landscape) and (max-height: 500px)'));
    expect(landscape).toMatch(/body\[class\*="mode-editor-"\] \.toast \{[^}]*max-width:\s*calc\(100vw - 2 \* \(var\(--dock-size\)/);
  });
});
