const { loadApp } = require('./helpers/load-app');

function openEditor(size) {
  const app = loadApp(size);
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

function toolButton(document, tool) {
  return document.querySelector(`#toolbar .tool-btn[data-tool="${tool}"]`);
}

function panelOf(document, tool) {
  return document.getElementById(`panel-${tool}`);
}

describe.each([
  ['phone', { width: 390, height: 844 }],
  ['desktop', { width: 1280, height: 800 }],
])('panel close rule (%s)', (_name, size) => {
  let app;

  beforeEach(() => {
    app = openEditor(size);
  });

  const staysOpen = [
    ['color (bucket)', 'color', 'bucket'],
    ['color (brush)', 'color', null],
    ['text', 'text', null],
    ['tape', 'tape', null],
  ];

  test.each(staysOpen)('%s panel stays open on a tap on the sheet', (name, tool, tab) => {
    const { document } = app;
    toolButton(document, tool).click();
    if (tab) document.querySelector(`#panel-color .color-tab[data-tab="${tab}"]`).click();
    expect(panelOf(document, tool).hidden).toBe(false);
    document.getElementById('card-canvas').click();
    expect(panelOf(document, tool).hidden).toBe(false);
  });

  const closes = [
    ['sticker', 'sticker'],
    ['background', 'background'],
    ['shape', 'shape'],
    ['photo', 'photo'],
  ];

  test.each(closes)('%s panel closes on a tap on the sheet', (name, tool) => {
    const { document } = app;
    toolButton(document, tool).click();
    expect(panelOf(document, tool).hidden).toBe(false);
    document.getElementById('card-canvas').click();
    expect(panelOf(document, tool).hidden).toBe(true);
  });

  test('picking a shape in the grid keeps the shape panel open, while a tap on the sheet still closes it', () => {
    const { document } = app;
    toolButton(document, 'shape').click();
    document.querySelector('#panel-shape .shape-pick[data-shape="cerchio"]').click();
    expect(panelOf(document, 'shape').hidden).toBe(false);
    document.getElementById('card-canvas').click();
    expect(panelOf(document, 'shape').hidden).toBe(true);
  });

  test('tap on an existing sticker with the sticker panel open closes it without adding stickers', () => {
    const { window, document } = app;
    window.editor.addSticker('A');
    const stickerEl = document.querySelector('#card-canvas .sticker-el');
    toolButton(document, 'sticker').click();
    expect(panelOf(document, 'sticker').hidden).toBe(false);
    stickerEl.click();
    expect(panelOf(document, 'sticker').hidden).toBe(true);
    expect(window.APP_STATE.stickers).toHaveLength(1);
    expect(document.querySelectorAll('#card-canvas .sticker-el')).toHaveLength(1);
  });

  test.each(['sticker', 'text', 'tape', 'color', 'background', 'photo'])(
    'opening %s closes the shape panel',
    (tool) => {
      const { document } = app;
      toolButton(document, 'shape').click();
      expect(panelOf(document, 'shape').hidden).toBe(false);
      toolButton(document, tool).click();
      expect(panelOf(document, 'shape').hidden).toBe(true);
      expect(panelOf(document, tool).hidden).toBe(false);
    }
  );

  test.each(['sticker', 'text', 'tape', 'color', 'background', 'shape', 'photo'])(
    '%s panel closes with the close button',
    (tool) => {
      const { document } = app;
      toolButton(document, tool).click();
      const closeButton = panelOf(document, tool).querySelector('.sheet-close');
      expect(closeButton.getAttribute('aria-label')).toBe('Chiudi');
      closeButton.click();
      expect(panelOf(document, tool).hidden).toBe(true);
    }
  );

  test.each(['sticker', 'text', 'tape', 'color', 'background', 'shape', 'photo'])(
    '%s panel closes with a second tap on its tool button',
    (tool) => {
      const { document } = app;
      toolButton(document, tool).click();
      expect(panelOf(document, tool).hidden).toBe(false);
      toolButton(document, tool).click();
      expect(panelOf(document, tool).hidden).toBe(true);
    }
  );
});
