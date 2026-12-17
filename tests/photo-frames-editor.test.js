const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');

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

  test('an empty frame has the photo handles and the delete button removes it', () => {
    const { window, document, editor } = startCardEditor();
    const id = editor.addEmptyFrame();
    const element = document.querySelector(`.photo-el[data-id="${id}"]`);

    expect(element.querySelectorAll('.photo-handle')).toHaveLength(4);
    expect(element.querySelector('.photo-rotate-handle')).not.toBeNull();
    const deleteButton = element.querySelector('.photo-delete-btn');
    expect(deleteButton).not.toBeNull();

    deleteButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

    expect(window.APP_STATE.photos.find(photo => photo.id === id)).toBeUndefined();
    expect(document.querySelector(`.photo-el[data-id="${id}"]`)).toBeNull();
  });

  test('placeholder is hidden in print and export', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'print.css'), 'utf8');
    const rules = css.split('}').map(rule => rule.trim());
    const hasRule = prefix => rules.some(rule => {
      const selector = rule.split('{')[0];
      return selector.includes('.frame-placeholder') && selector.includes(prefix);
    });

    expect(hasRule('body.printing')).toBe(true);
    expect(hasRule('body.exporting-png #card-canvas')).toBe(true);
  });
});
