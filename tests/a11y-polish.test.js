const { loadApp, createAppWindow, bootApp, evaluateMediaQuery } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function startEditor(window) {
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
}

function openEditorWithResizableViewport(width, height) {
  const window = createAppWindow({ width, height });
  const viewport = { width, height };
  const listeners = new Set();
  window.matchMedia = (query) => ({
    get matches() {
      return evaluateMediaQuery(query, viewport.width, viewport.height);
    },
    media: query,
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener),
  });
  bootApp(window);
  startEditor(window);
  return {
    window,
    document: window.document,
    resize(nextWidth, nextHeight) {
      viewport.width = nextWidth;
      viewport.height = nextHeight;
      [...listeners].forEach((listener) => listener());
    },
  };
}

function openMobileEditor(width = 390, height = 844) {
  const app = loadApp({ width, height });
  startEditor(app.window);
  return app;
}

describe('step bar', () => {
  test('active step has aria-current', () => {
    const { window, document } = loadApp();
    const currentSteps = () => [...document.querySelectorAll('.step[aria-current="step"]')].map((step) => step.dataset.step);
    expect(currentSteps()).toEqual(['1']);
    window.wizard.goToStep(2);
    expect(currentSteps()).toEqual(['2']);
  });
});

describe('disabled sticker button', () => {
  test('disabled sticker button is readable', () => {
    const css = readCss('base');
    const rule = css.match(/\.btn\.ui-sticker:disabled\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    const body = rule[1];
    expect(body).not.toMatch(/opacity/);
    expect(body).toMatch(/color:\s*var\(--ui-ink-soft\)/);
    expect(body).toMatch(/background:\s*var\(--ui-sticker\)/);
    expect(body).toMatch(/border-style:\s*dashed/);
  });
});

describe('rotate hint', () => {
  test('rotate hint offers exit', async () => {
    const { document } = openMobileEditor();
    const exitButton = document.querySelector('#rotate-hint #rotate-hint-exit');
    expect(exitButton).not.toBeNull();
    expect(exitButton.textContent.trim()).toBe('Esci da schermo intero');
    document.getElementById('btn-fullscreen').click();
    await flush();
    expect(document.body.classList.contains('fullscreen-active')).toBe(true);
    exitButton.click();
    await flush();
    expect(document.body.classList.contains('fullscreen-active')).toBe(false);
  });

  test('hint show focuses dismiss', async () => {
    const { document } = openMobileEditor();
    document.getElementById('btn-fullscreen').click();
    await flush();
    expect(document.body.classList.contains('rotate-hint-visible')).toBe(true);
    expect(document.activeElement).toBe(document.getElementById('rotate-hint-dismiss'));
  });

  test('hint hide returns focus', async () => {
    const app = openEditorWithResizableViewport(390, 844);
    app.document.getElementById('btn-fullscreen').click();
    await flush();
    expect(app.document.activeElement).toBe(app.document.getElementById('rotate-hint-dismiss'));
    app.resize(844, 390);
    expect(app.document.body.classList.contains('rotate-hint-visible')).toBe(false);
    expect(app.document.activeElement).toBe(app.document.getElementById('btn-fullscreen'));
  });

  test('no focus change when hint never shows', async () => {
    const { window, document } = loadApp({ width: 1280, height: 800 });
    startEditor(window);
    const marker = document.createElement('button');
    document.body.appendChild(marker);
    marker.focus();
    document.getElementById('btn-fullscreen').click();
    await flush();
    expect(document.body.classList.contains('fullscreen-active')).toBe(true);
    expect(document.activeElement).toBe(marker);
  });
});
