const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const plainRect = { left: 350, top: 120, right: 650, bottom: 150, width: 300, height: 30 };
const placeholderText = 'Tocca per aggiungere una foto';

function stubLayout(window) {
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return this.id === 'card-canvas' ? canvasRect : plainRect;
  };
}

function startCardEditor() {
  const app = loadApp();
  const { window, document } = app;
  window.THEME_KITS_READY = [];
  stubLayout(window);
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  document.querySelector('#step2 .template-card:not([data-kit-id])').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  window.wizard.goToStep(3);
  document.getElementById('btn-start-editor').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  return app;
}

function plainPhoto(overrides = {}) {
  return {
    id: 'p1',
    src: 'data:image/jpeg;base64,AAAA',
    aspect: 1.5,
    widthPct: 35,
    xPct: 50,
    yPct: 50,
    rotation: 0,
    ...overrides
  };
}

describe('editor framed photos', () => {
  test('addEmptyFrame adds a selected empty polaroid with the placeholder', () => {
    const { window, document, editor } = startCardEditor();
    const before = (window.APP_STATE.photos || []).length;

    const id = editor.addEmptyFrame();

    expect(window.APP_STATE.photos).toHaveLength(before + 1);
    expect(window.APP_STATE.photos[before]).toMatchObject({ id, frame: 'polaroid', src: null });
    const element = document.querySelector(`.photo-el[data-id="${id}"]`);
    expect(element.classList.contains('is-framed')).toBe(true);
    expect(element.classList.contains('selected')).toBe(true);
    expect(element.style.aspectRatio.replace(/\s/g, '')).toBe('100/120');
    expect(element.querySelector('svg.photo-frame-svg')).not.toBeNull();
    expect(element.querySelector('.frame-placeholder').textContent).toContain(placeholderText);
    expect(element.querySelector('image')).toBeNull();
  });

  test('undo removes the empty frame', () => {
    const { window, document, editor } = startCardEditor();
    const before = (window.APP_STATE.photos || []).length;
    const id = editor.addEmptyFrame();

    editor.undo();

    expect(window.APP_STATE.photos).toHaveLength(before);
    expect(document.querySelector(`.photo-el[data-id="${id}"]`)).toBeNull();
  });

  test('old plain photo renders as before', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto()];

    editor.renderPhotos();

    const element = document.querySelector('.photo-el[data-id="p1"]');
    expect(element.querySelector(':scope > img').getAttribute('src')).toBe('data:image/jpeg;base64,AAAA');
    expect(element.classList.contains('is-framed')).toBe(false);
    expect(element.querySelector('svg.photo-frame-svg')).toBeNull();
  });

  test('framed photo with a safe source renders the image inside the frame', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ frame: 'polaroid' })];

    editor.renderPhotos();

    const element = document.querySelector('.photo-el[data-id="p1"]');
    expect(element.querySelector('svg.photo-frame-svg image')).not.toBeNull();
    expect(element.querySelector('.frame-placeholder')).toBeNull();
  });

  test('tampered framed photo renders empty', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ frame: 'polaroid', src: 'javascript:alert(1)' })];

    editor.renderPhotos();

    const element = document.querySelector('.photo-el[data-id="p1"]');
    expect(element.querySelector('image')).toBeNull();
    expect(element.querySelector('.frame-placeholder')).not.toBeNull();
  });

  test('unknown frame without src is skipped', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ frame: 'nope', src: null })];

    editor.renderPhotos();

    expect(document.querySelector('.photo-el[data-id="p1"]')).toBeNull();
  });

  test('unknown frame with a src renders as a plain photo', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ frame: 'nope' })];

    editor.renderPhotos();

    const element = document.querySelector('.photo-el[data-id="p1"]');
    expect(element.querySelector(':scope > img')).not.toBeNull();
    expect(element.classList.contains('is-framed')).toBe(false);
  });

  test('an empty frame shows the corner handles in the selection layer and the delete button removes it', () => {
    const { window, document, editor } = startCardEditor();
    const id = editor.addEmptyFrame();
    const layer = document.getElementById('selection-layer');

    expect(layer.querySelectorAll('.layer-handle')).toHaveLength(4);
    expect(layer.querySelector('.layer-rotate-handle')).not.toBeNull();
    const deleteButton = layer.querySelector('.layer-delete-btn');
    expect(deleteButton).not.toBeNull();

    deleteButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

    expect(window.APP_STATE.photos.find(photo => photo.id === id)).toBeUndefined();
    expect(document.querySelector(`.photo-el[data-id="${id}"]`)).toBeNull();
  });

  test('placeholder and change button are hidden in print and export', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'print.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const mediaPrintBody = css.slice(css.indexOf('@media print'));
    const standaloneCss = css.slice(0, css.indexOf('@media print'));
    const hidesIn = (source, scopePattern, className) => source.split('}').some(rule => {
      const open = rule.lastIndexOf('{');
      if (open < 0) return false;
      const selectors = rule.slice(0, open).split(',').map(selector => selector.trim());
      return selectors.some(selector => scopePattern.test(selector) && selector.endsWith(className))
        && /display:\s*none\s*!important/.test(rule.slice(open + 1));
    });

    ['.frame-placeholder', '.photo-change-btn'].forEach(className => {
      expect(hidesIn(standaloneCss, /body\.printing/, className)).toBe(true);
      expect(hidesIn(standaloneCss, /body\.exporting-png #card-canvas/, className)).toBe(true);
      expect(hidesIn(mediaPrintBody, /^\.[a-z-]+$/, className)).toBe(true);
    });
  });
});

describe('editor fill and change a frame', () => {
  const filledSource = 'data:image/png;base64,BBBB';

  function startPicker() {
    const app = startCardEditor();
    const { window } = app;
    window.tools.photo._compressImage = () => Promise.resolve({ src: filledSource, aspect: 2 });
    window.tools.photo.fileInputEl.click = jest.fn();
    app.chooseFile = () => window.tools.photo._onFileChange({
      target: { files: [{ size: 10, name: 'a.png' }], value: '' }
    });
    return app;
  }

  function tap(element) {
    firePointer(element, 'pointerdown', { clientX: 100, clientY: 100 });
    firePointer(element, 'pointerup');
  }

  test('tap on an empty frame opens the picker for it', () => {
    const { window, document, editor } = startPicker();
    const id = editor.addEmptyFrame();

    tap(document.querySelector(`.photo-el[data-id="${id}"]`));

    expect(window.tools.photo.fileInputEl.click).toHaveBeenCalledTimes(1);
    expect(window.tools.photo.targetPhotoId).toBe(id);
  });

  test('chosen file fills the frame without moving it', async () => {
    const app = startPicker();
    const { window, document, editor } = app;
    const id = editor.addEmptyFrame();
    Object.assign(window.APP_STATE.photos.find(photo => photo.id === id), { xPct: 30, yPct: 50, widthPct: 27, rotation: 10 });
    const photosBefore = window.APP_STATE.photos.length;

    window.tools.photo.pickFor(id);
    await app.chooseFile();

    const entry = window.APP_STATE.photos.find(photo => photo.id === id);
    expect(entry).toMatchObject({ src: filledSource, frame: 'polaroid', xPct: 30, yPct: 50, widthPct: 27, rotation: 10 });
    expect(window.APP_STATE.photos).toHaveLength(photosBefore);
    const element = document.querySelector(`.photo-el[data-id="${id}"]`);
    expect(element.querySelector('image').getAttribute('href')).toBe(filledSource);
    expect(element.querySelector('.frame-placeholder')).toBeNull();
    expect(element.classList.contains('selected')).toBe(true);
    expect(window.tools.photo.targetPhotoId).toBeNull();
  });

  test('cancelled picker does not leak into Aggiungi foto', async () => {
    const app = startPicker();
    const { window, editor } = app;
    const id = editor.addEmptyFrame();
    const photosBefore = window.APP_STATE.photos.length;

    window.tools.photo.pickFor(id);
    window.tools.photo._openPicker();
    await app.chooseFile();

    expect(window.APP_STATE.photos).toHaveLength(photosBefore + 1);
    const added = window.APP_STATE.photos[photosBefore];
    expect(added.frame).toBeUndefined();
    expect(added.src).toBe(filledSource);
    expect(window.APP_STATE.photos.find(photo => photo.id === id).src).toBeNull();
  });

  test('undo empties the frame, redo fills it', async () => {
    const app = startPicker();
    const { window, document, editor } = app;
    const id = editor.addEmptyFrame();
    window.tools.photo.pickFor(id);
    await app.chooseFile();

    editor.undo();
    expect(window.APP_STATE.photos.find(photo => photo.id === id).src).toBeNull();
    expect(document.querySelector(`.photo-el[data-id="${id}"] .frame-placeholder`)).not.toBeNull();

    editor.redo();
    expect(window.APP_STATE.photos.find(photo => photo.id === id).src).toBe(filledSource);
    expect(document.querySelector(`.photo-el[data-id="${id}"] image`)).not.toBeNull();
  });

  test('tap on a filled frame only selects it', async () => {
    const app = startPicker();
    const { window, document, editor } = app;
    const id = editor.addEmptyFrame();
    window.tools.photo.pickFor(id);
    await app.chooseFile();
    window.tools.photo.fileInputEl.click.mockClear();
    editor._deselectAllPhotos();

    tap(document.querySelector(`.photo-el[data-id="${id}"]`));

    expect(window.tools.photo.fileInputEl.click).not.toHaveBeenCalled();
    expect(window.APP_STATE.selectedPhotoId).toBe(id);
  });

  test('Cambia foto replaces the image and keeps the frame', async () => {
    const app = startPicker();
    const { window, document, editor } = app;
    const id = editor.addEmptyFrame();
    window.tools.photo.pickFor(id);
    await app.chooseFile();
    window.tools.photo._compressImage = () => Promise.resolve({ src: 'data:image/png;base64,CCCC', aspect: 1 });

    document.querySelector('#selection-layer .photo-change-btn').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await app.chooseFile();

    const entry = window.APP_STATE.photos.find(photo => photo.id === id);
    expect(entry).toMatchObject({ src: 'data:image/png;base64,CCCC', frame: 'polaroid' });
    expect(document.querySelectorAll(`.photo-el[data-id="${id}"]`)).toHaveLength(1);
  });

  test('change button shows only for a selected filled framed photo, never inside the photo', async () => {
    const app = startPicker();
    const { window, document, editor } = app;
    window.APP_STATE.photos = [plainPhoto()];
    editor.renderPhotos();
    editor.selectElement('photos', 'p1');
    expect(document.querySelector('#selection-layer .photo-change-btn')).toBeNull();

    const frameId = editor.addEmptyFrame();
    expect(document.querySelector('#selection-layer .photo-change-btn')).toBeNull();

    window.tools.photo.pickFor(frameId);
    await app.chooseFile();
    expect(window.SelectionLayer.current()).toEqual({ kind: 'photos', id: frameId });
    expect(document.querySelector('#selection-layer .photo-change-btn')).not.toBeNull();
    expect(document.querySelector('.photo-el .photo-change-btn')).toBeNull();
  });
});

describe('editor frame switching from the Foto panel', () => {
  const photoSource = 'data:image/jpeg;base64,AAAA';

  function frameButton(document, frameId) {
    return document.querySelector(`#panel-photo [data-frame-id="${frameId}"]`);
  }

  function openFotoPanel(document) {
    document.querySelector('#toolbar .tool-btn[data-tool="photo"]').click();
  }

  function startWithPlainPhoto() {
    const app = startCardEditor();
    app.window.APP_STATE.photos = [plainPhoto({ xPct: 40, yPct: 60, rotation: 12 })];
    app.editor.renderPhotos();
    app.editor._selectPhoto('p1');
    return app;
  }

  test('a selected plain photo can get a frame and lose it again', () => {
    const { window, document } = startWithPlainPhoto();
    openFotoPanel(document);
    expect(document.querySelector('#panel-photo .photo-frames-title').textContent.trim()).toBe('Cambia la cornice');
    expect(frameButton(document, '').textContent.trim()).toContain('Nessuna cornice');

    frameButton(document, 'circle').click();
    let data = window.APP_STATE.photos.find(photo => photo.id === 'p1');
    expect(data).toMatchObject({ frame: 'circle', src: photoSource, xPct: 40, yPct: 60, rotation: 12, widthPct: 35 });
    let element = document.querySelector('.photo-el[data-id="p1"]');
    expect(element.classList.contains('is-framed')).toBe(true);
    expect(element.querySelector('image')).not.toBeNull();
    expect(element.classList.contains('selected')).toBe(true);
    expect(window.APP_STATE.selectedPhotoId).toBe('p1');

    openFotoPanel(document);
    frameButton(document, '').click();
    data = window.APP_STATE.photos.find(photo => photo.id === 'p1');
    expect(data.frame).toBeUndefined();
    expect(data).toMatchObject({ src: photoSource, xPct: 40, yPct: 60, rotation: 12, widthPct: 35 });
    element = document.querySelector('.photo-el[data-id="p1"]');
    expect(element.classList.contains('is-framed')).toBe(false);
    expect(element.querySelector('img').getAttribute('src')).toBe(photoSource);
    expect(document.querySelectorAll('.photo-el[data-id="p1"]')).toHaveLength(1);
  });

  test('undo leaves nothing selected, so the panel adds a new frame instead of changing one', () => {
    const { window, document, editor } = startCardEditor();
    const id = editor.addEmptyFrame('polaroid');
    editor.setPhotoSource(id, photoSource, 1.5);
    editor.undo();
    expect(window.APP_STATE.selectedPhotoId).toBe(id);
    expect(document.querySelectorAll('.photo-el.selected')).toHaveLength(0);
    const photosBefore = window.APP_STATE.photos.length;

    openFotoPanel(document);
    expect(document.querySelector('#panel-photo .photo-frames-title').textContent.trim()).toBe('Cornici');
    frameButton(document, 'circle').click();

    expect(window.APP_STATE.photos).toHaveLength(photosBefore + 1);
    expect(window.APP_STATE.photos.find(photo => photo.id === id).frame).toBe('polaroid');
  });

  test('Nessuna cornice on a recipe frame releases it into a plain photo', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ id: 'r1', frame: 'rounded', fromRecipe: true })];
    editor.renderPhotos();
    editor._selectPhoto('r1');
    expect(document.querySelector('.photo-el[data-id="r1"]').classList.contains('is-recipe-frame')).toBe(true);

    openFotoPanel(document);
    frameButton(document, '').click();

    const data = window.APP_STATE.photos.find(photo => photo.id === 'r1');
    expect(data).not.toHaveProperty('frame');
    expect(data).not.toHaveProperty('fromRecipe');
    expect(document.querySelector('.photo-el[data-id="r1"]').classList.contains('is-recipe-frame')).toBe(false);
  });

  test('Nessuna cornice is hidden for an empty frame', () => {
    const { document, editor } = startCardEditor();
    editor.addEmptyFrame('stamp');
    openFotoPanel(document);
    expect(document.querySelector('#panel-photo .photo-frames-title').textContent.trim()).toBe('Cambia la cornice');
    expect(frameButton(document, '')).toBeNull();
    expect(frameButton(document, 'puzzle')).not.toBeNull();
  });

  test('a framed photo with an unsafe source keeps its frame and never becomes a plain img', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ id: 'u1', frame: 'polaroid', src: 'data:image/svg+xml,<svg/>' })];
    editor.renderPhotos();
    editor._selectPhoto('u1');

    openFotoPanel(document);
    expect(frameButton(document, '')).toBeNull();

    editor.setPhotoFrame('u1', null);
    expect(window.APP_STATE.photos.find(photo => photo.id === 'u1').frame).toBe('polaroid');
    expect(document.querySelector('.photo-el[data-id="u1"] img')).toBeNull();
  });

  test('switching an empty frame keeps it empty and in place', () => {
    const { window, document, editor } = startCardEditor();
    const id = editor.addEmptyFrame('stamp');
    openFotoPanel(document);
    frameButton(document, 'pin').click();
    expect(window.APP_STATE.photos.find(photo => photo.id === id)).toMatchObject({ frame: 'pin', src: null });
    expect(document.querySelector(`.photo-el[data-id="${id}"] .frame-placeholder`)).not.toBeNull();
  });

  test('setPhotoFrame with null on an empty frame does nothing and takes no snapshot', () => {
    const { window, editor } = startCardEditor();
    const id = editor.addEmptyFrame('stamp');
    editor.setPhotoFrame(id, null);
    expect(window.APP_STATE.photos.find(photo => photo.id === id).frame).toBe('stamp');
    editor.undo();
    expect(window.APP_STATE.photos.find(photo => photo.id === id)).toBeUndefined();
  });

  test('undo restores the previous frame', () => {
    const { window, document, editor } = startWithPlainPhoto();
    editor.setPhotoFrame('p1', 'rounded');
    editor.setPhotoFrame('p1', 'pin');
    editor.undo();
    expect(window.APP_STATE.photos.find(photo => photo.id === 'p1').frame).toBe('rounded');
    expect(document.querySelector('.photo-el[data-id="p1"]').classList.contains('is-framed')).toBe(true);
    editor.undo();
    expect(window.APP_STATE.photos.find(photo => photo.id === 'p1').frame).toBeUndefined();
    expect(document.querySelector('.photo-el[data-id="p1"] img')).not.toBeNull();
  });

  test('the photo stays selected after tapping the Foto button', () => {
    const { window, document } = startWithPlainPhoto();
    openFotoPanel(document);
    expect(window.APP_STATE.selectedPhotoId).toBe('p1');
    expect(document.querySelector('.photo-el[data-id="p1"]').classList.contains('selected')).toBe(true);
  });

  test('a recipe frame keeps its flag and its place under the kit pieces', () => {
    const { window, document, editor } = startCardEditor();
    window.APP_STATE.photos = [plainPhoto({ id: 'r1', frame: 'polaroid', src: null, fromRecipe: true })];
    editor.renderPhotos();
    const canvas = document.getElementById('card-canvas');
    const positionBefore = [...canvas.children].indexOf(canvas.querySelector('.photo-el[data-id="r1"]'));

    editor.setPhotoFrame('r1', 'rounded');

    const element = canvas.querySelector('.photo-el[data-id="r1"]');
    expect(window.APP_STATE.photos.find(photo => photo.id === 'r1')).toMatchObject({ frame: 'rounded', fromRecipe: true });
    expect(element.classList.contains('is-recipe-frame')).toBe(true);
    expect([...canvas.children].indexOf(element)).toBe(positionBefore);
  });
});
