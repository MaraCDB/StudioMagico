const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

function openEditor(size) {
  const app = loadApp(size);
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

function toolButton(document, tool) {
  return document.querySelector(`#toolbar .tool-btn[data-tool="${tool}"]`);
}

function photoAction(document, action) {
  return document.querySelector(`#panel-photo [data-photo-action="${action}"]`);
}

describe.each([
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }]
])('Foto panel on %s', (name, size) => {
  let app;

  beforeEach(() => {
    app = openEditor(size);
  });

  test('Foto button opens the panel with the add action and the frame grid', () => {
    const { document, window } = app;
    const panel = document.getElementById('panel-photo');
    expect(panel.hidden).toBe(true);
    toolButton(document, 'photo').click();
    expect(panel.hidden).toBe(false);
    expect(window.tools.photo.panelEl).toBe(panel);
    expect(photoAction(document, 'add-photo').textContent.trim()).toBe('Aggiungi foto');
    expect(photoAction(document, 'add-frame')).toBeNull();
    expect(panel.querySelector('.photo-frames-title').textContent.trim()).toBe('Cornici');
  });

  test('Foto button does not open the picker directly and toggles the panel', () => {
    const { document, window } = app;
    window.tools.photo.fileInputEl.click = jest.fn();
    toolButton(document, 'photo').click();
    expect(window.tools.photo.fileInputEl.click).not.toHaveBeenCalled();
    toolButton(document, 'photo').click();
    expect(document.getElementById('panel-photo').hidden).toBe(true);
  });

  test('Aggiungi foto opens the file picker', () => {
    const { document, window } = app;
    window.tools.photo.fileInputEl.click = jest.fn();
    window.tools.photo.targetPhotoId = 'stale';
    toolButton(document, 'photo').click();
    photoAction(document, 'add-photo').click();
    expect(window.tools.photo.fileInputEl.click).toHaveBeenCalledTimes(1);
    expect(window.tools.photo.targetPhotoId).toBeNull();
    expect(document.getElementById('panel-photo').hidden).toBe(true);
  });

  test('frame grid lists the six frames', () => {
    const { document, window } = app;
    toolButton(document, 'photo').click();
    const buttons = [...document.querySelectorAll('#panel-photo .frame-grid button[data-frame-id]')];
    expect(buttons.map(button => button.dataset.frameId)).toEqual(window.PhotoFrames.FRAMES.map(frame => frame.id));
    buttons.forEach(button => {
      expect(button.querySelector('svg')).not.toBeNull();
      expect(button.title).toBe(window.PhotoFrames.getFrame(button.dataset.frameId).label);
    });
    const clipIds = [...document.querySelectorAll('clipPath')].map(clip => clip.id);
    expect(new Set(clipIds).size).toBe(clipIds.length);
  });

  test('tapping a frame with nothing selected adds that empty frame', () => {
    const { document, window } = app;
    const before = (window.APP_STATE.photos || []).length;
    toolButton(document, 'photo').click();
    expect(document.querySelector('#panel-photo .photo-frames-title').textContent.trim()).toBe('Cornici');
    expect(document.querySelector('#panel-photo [data-frame-id=""]')).toBeNull();
    document.querySelector('#panel-photo [data-frame-id="circle"]').click();
    expect(window.APP_STATE.photos).toHaveLength(before + 1);
    expect(window.APP_STATE.photos[before]).toMatchObject({ frame: 'circle', src: null });
    expect(document.getElementById('panel-photo').hidden).toBe(true);
  });

  test('opening the shape panel closes the photo panel', () => {
    const { document } = app;
    toolButton(document, 'photo').click();
    expect(document.getElementById('panel-photo').hidden).toBe(false);
    toolButton(document, 'shape').click();
    expect(document.getElementById('panel-photo').hidden).toBe(true);
    expect(document.getElementById('panel-shape').hidden).toBe(false);
  });

  test('opening the photo panel closes the sticker panel', () => {
    const { document } = app;
    toolButton(document, 'sticker').click();
    toolButton(document, 'photo').click();
    expect(document.getElementById('panel-sticker').hidden).toBe(true);
    expect(document.getElementById('panel-photo').hidden).toBe(false);
  });
});

describe('Foto panel on phone sheet', () => {
  test('has a close button that closes it', () => {
    const { document } = openEditor({ width: 390, height: 844 });
    toolButton(document, 'photo').click();
    const closeButton = document.querySelector('#panel-photo .sheet-close');
    expect(closeButton).not.toBeNull();
    closeButton.click();
    expect(document.getElementById('panel-photo').hidden).toBe(true);
  });
});

describe('frame grid previews', () => {
  test('preview area has a neutral background so white frame decorations read', () => {
    const rule = readCss('editor').match(/\.frame-grid-btn svg\s*\{([^}]*)\}/);

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/background:\s*#[0-9a-f]{6}/i);
  });
});
