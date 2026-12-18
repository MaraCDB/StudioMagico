const { loadApp } = require('./helpers/load-app');

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function startApp() {
  const app = loadApp();
  app.window.THEME_KITS_READY = [];
  app.window.scrollTo = () => {};
  app.window.fetch = () => Promise.resolve({ ok: false });
  const matchLayoutMedia = app.window.matchMedia;
  app.window.matchMedia = query => (query.includes('prefers-reduced-motion') ? { matches: true } : matchLayoutMedia(query));
  app.window.HTMLCanvasElement.prototype.getContext = () => null;
  return app;
}

function openDecoratedFreeDocument(app) {
  app.editor.initFree('biglietto', '#FFFFFF');
  app.window.APP_STATE.stickers.push({ id: 'old-sticker', x: 10, y: 10, size: 40, rotation: 0, src: 'assets/x.png' });
  app.window.APP_STATE.shapes.push({ id: 'old-shape', shape: 'cerchio', xPct: 50, yPct: 50, widthPct: 20, heightPct: 20, rotation: 0 });
}

function goHome(app) {
  click(app.window, app.document.getElementById('header-logo'));
}

function dialogButton(document, label) {
  return [...document.querySelectorAll('#confirm-dialog .confirm-btn')].find(button => button.textContent === label);
}

function stubImageLoading(window) {
  window.FileReader = class {
    readAsDataURL() {
      this.result = 'data:image/png;base64,AAAA';
      setTimeout(() => this.onload(), 0);
    }
  };
  window.Image = class {
    set src(value) {
      this.naturalWidth = 200;
      this.naturalHeight = 300;
      setTimeout(() => this.onload(), 0);
    }
  };
}

async function uploadColoringPage(app) {
  const input = app.document.getElementById('colora-file-input');
  const file = new app.window.File(['fake'], 'drawing.png', { type: 'image/png' });
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  const alerts = [];
  app.window.alert = message => alerts.push(message);
  input.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(alerts).toEqual([]);
}

describe('opening a home path while a document is open', () => {
  test('asks whether to continue the work or start a new project', () => {
    const app = startApp();
    openDecoratedFreeDocument(app);
    goHome(app);
    click(app.window, app.document.getElementById('path-free'));

    expect(app.document.getElementById('confirm-message').textContent).toBe('Hai un lavoro aperto');
    expect(dialogButton(app.document, 'Continua il lavoro')).toBeDefined();
    expect(dialogButton(app.document, 'Nuovo progetto')).toBeDefined();
    expect(app.document.body.classList.contains('mode-menu')).toBe(true);
  });

  test('continue reopens the editor with the same decorations', () => {
    const app = startApp();
    openDecoratedFreeDocument(app);
    goHome(app);
    click(app.window, app.document.getElementById('path-wizard'));
    click(app.window, dialogButton(app.document, 'Continua il lavoro'));

    expect(app.document.body.classList.contains('mode-editor-free')).toBe(true);
    expect(app.window.APP_STATE.stickers.map(sticker => sticker.id)).toEqual(['old-sticker']);
    expect(app.window.APP_STATE.shapes.map(shape => shape.id)).toEqual(['old-shape']);
    expect(app.document.querySelectorAll('#card-canvas [data-id="old-sticker"], #card-canvas [data-id="old-shape"]')).toHaveLength(2);
  });

  test('a new free project keeps nothing of the previous one', () => {
    const app = startApp();
    openDecoratedFreeDocument(app);
    goHome(app);
    click(app.window, app.document.getElementById('path-free'));
    click(app.window, dialogButton(app.document, 'Nuovo progetto'));

    expect(app.document.body.classList.contains('mode-free')).toBe(true);
    click(app.window, app.document.querySelector('#screen-free .type-card[data-free-tipo="biglietto"]'));
    click(app.window, app.document.getElementById('btn-free-start'));

    expect(app.document.body.classList.contains('mode-editor-free')).toBe(true);
    expect(app.window.APP_STATE.stickers).toEqual([]);
    expect(app.window.APP_STATE.shapes).toEqual([]);
    expect(app.document.querySelectorAll('#card-canvas [data-id="old-sticker"], #card-canvas [data-id="old-shape"]')).toHaveLength(0);
  });

  test('a new wizard project starts from step 1 with an empty state', () => {
    const app = startApp();
    openDecoratedFreeDocument(app);
    goHome(app);
    click(app.window, app.document.getElementById('path-wizard'));
    click(app.window, dialogButton(app.document, 'Nuovo progetto'));

    expect(app.document.body.classList.contains('mode-wizard')).toBe(true);
    expect(app.document.getElementById('step1').classList.contains('active')).toBe(true);
    expect(app.window.APP_STATE.tipo).toBeNull();
    expect(app.window.APP_STATE.stickers).toBeUndefined();
    expect(app.window.APP_STATE.freeMode).toBeUndefined();
  });

  test('a new coloring page keeps nothing of the previous document', async () => {
    const app = startApp();
    stubImageLoading(app.window);
    openDecoratedFreeDocument(app);
    goHome(app);
    click(app.window, app.document.getElementById('path-colora'));
    click(app.window, dialogButton(app.document, 'Nuovo progetto'));
    await uploadColoringPage(app);

    expect(app.document.body.classList.contains('mode-editor-colora')).toBe(true);
    expect(app.window.APP_STATE.tipo).toBe('colora');
    expect(app.window.APP_STATE.stickers).toEqual([]);
    expect(app.window.APP_STATE.shapes).toEqual([]);
  });

  test('without an open document the path opens with no question', () => {
    const app = startApp();
    click(app.window, app.document.getElementById('path-free'));

    expect(app.document.getElementById('confirm-dialog')).toBeNull();
    expect(app.document.body.classList.contains('mode-free')).toBe(true);
  });
});

describe('starting a free or coloring project directly', () => {
  test('a free project drops the content and the kit of the previous document', () => {
    const app = startApp();
    openDecoratedFreeDocument(app);
    app.window.APP_STATE.kitId = 'birthday';
    app.window.APP_STATE.age = 5;
    app.editor.initFree('libero', '#FFFFFF', 15, 10);

    expect(app.window.APP_STATE.stickers).toEqual([]);
    expect(app.window.APP_STATE.shapes).toEqual([]);
    expect(app.window.APP_STATE.kitId).toBeNull();
    expect(app.window.APP_STATE.kitPieces).toEqual([]);
    expect(app.window.APP_STATE.badges).toEqual([]);
  });

  test('a coloring page uploaded after leaving the editor starts empty', async () => {
    const app = startApp();
    stubImageLoading(app.window);
    openDecoratedFreeDocument(app);
    app.window.APP_STATE.freeMode = true;
    app.editor._showColora();
    await uploadColoringPage(app);

    expect(app.document.body.classList.contains('mode-editor-colora')).toBe(true);
    expect(app.window.APP_STATE.freeMode).toBeUndefined();
    expect(app.window.APP_STATE.stickers).toEqual([]);
    expect(app.window.APP_STATE.shapes).toEqual([]);
  });
});
