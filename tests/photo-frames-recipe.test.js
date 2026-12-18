const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const textRect = { left: 350, top: 120, right: 650, bottom: 150, width: 300, height: 30 };

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function typeInto(window, selector, value) {
  const input = window.document.querySelector(selector);
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

function stubLayout(window) {
  window.HTMLCanvasElement.prototype.getContext = () => null;
  Object.defineProperty(window.SVGSVGElement.prototype, 'viewBox', {
    configurable: true,
    get() {
      const [x, y, width, height] = this.getAttribute('viewBox').split(/\s+/).map(Number);
      return { baseVal: { x, y, width, height } };
    }
  });
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return this.id === 'card-canvas' ? canvasRect : textRect;
  };
}

function startKitEditor(tipo = 'biglietto') {
  const app = loadApp();
  const { window, document } = app;
  window.THEME_KITS_READY = [];
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  stubLayout(window);
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  click(window, document.querySelector('#step2 [data-kit-id="test"]'));
  window.wizard.goToStep(3);
  typeInto(window, `.wizard-input[data-field="${window.wizard.CAMPI_PER_TIPO[tipo][0].id}"]`, 'Marco');
  typeInto(window, '[data-field="age"]', '5');
  click(window, document.getElementById('btn-start-editor'));
  return app;
}

function canvasChildren(document) {
  return [...document.getElementById('card-canvas').children];
}

function expectRecipeFrameBeforePieces(document) {
  const children = canvasChildren(document);
  const frameIndex = children.findIndex(el => el.classList.contains('is-recipe-frame'));
  const firstPieceIndex = children.findIndex(el => el.classList.contains('kitpiece-el'));
  const svgIndex = children.findIndex(el => el.matches('svg.template-svg'));
  expect(frameIndex).toBeGreaterThan(svgIndex);
  expect(firstPieceIndex).toBeGreaterThan(frameIndex);
  expect(children.filter(el => el.classList.contains('is-recipe-frame'))).toHaveLength(1);
}

describe('recipe photo frame', () => {
  test('a fresh kit sheet gets one empty recipe frame', () => {
    const { window, document } = startKitEditor();
    const frames = window.APP_STATE.photos.filter(photo => photo.fromRecipe);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({
      frame: 'polaroid', src: null, aspect: 1, xPct: 30, yPct: 50, widthPct: 27, rotation: 10
    });
    expect(document.querySelector(`.photo-el.is-recipe-frame[data-id="${frames[0].id}"]`)).not.toBeNull();
  });

  test('an invito sheet starts with the recipe polaroid frame', () => {
    const { window } = startKitEditor('invito');
    const frames = window.APP_STATE.photos.filter(photo => photo.fromRecipe);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({
      frame: 'polaroid', src: null, xPct: 30, yPct: 50, widthPct: 27, rotation: 10
    });
  });

  test('a segnalibro sheet gets no recipe frame', () => {
    const { window } = startKitEditor('segnalibro');
    expect(window.APP_STATE.photos.filter(photo => photo.fromRecipe)).toHaveLength(0);
  });

  test('recipe frame comes before the kit pieces in the DOM', () => {
    const { window, document } = startKitEditor();
    expectRecipeFrameBeforePieces(document);

    window.editor.addSticker('A');
    window.editor.undo();
    expectRecipeFrameBeforePieces(document);
    window.editor.redo();
    expectRecipeFrameBeforePieces(document);

    window.editor.renderAll();
    expectRecipeFrameBeforePieces(document);
  });

  test('filling the recipe frame keeps its place before the kit pieces', () => {
    const { window, document } = startKitEditor();
    const frame = window.APP_STATE.photos.find(photo => photo.fromRecipe);
    window.editor.setPhotoSource(frame.id, 'data:image/jpeg;base64,AAAA', 1.5);
    expectRecipeFrameBeforePieces(document);
    expect(document.querySelector(`.photo-el[data-id="${frame.id}"] image`)).not.toBeNull();
  });

  test('a child frame stays after the kit pieces', () => {
    const { window, document } = startKitEditor();
    const childId = window.editor.addEmptyFrame('polaroid');
    const children = canvasChildren(document);
    const childIndex = children.findIndex(el => el.dataset.id === childId);
    const lastPieceIndex = children.map(el => el.classList.contains('kitpiece-el')).lastIndexOf(true);
    expect(childIndex).toBeGreaterThan(lastPieceIndex);
  });

  test('a draft restore does not add a second frame', () => {
    const { window } = startKitEditor();
    const state = window.APP_STATE;
    state.kitPieces = [];
    state._restoredFromDraft = true;
    state.photos = [];
    window.editor.init();
    expect(state.photos).toHaveLength(0);
    state._restoredFromDraft = false;
    state.photos = [{ id: 'ph_x', frame: 'polaroid', src: null, aspect: 1, fromRecipe: true,
      xPct: 30, yPct: 50, widthPct: 27, rotation: 10 }];
    window.editor.init();
    expect(state.photos).toHaveLength(1);
  });

  test('kit change drops the empty recipe frame and keeps a filled one without fromRecipe', () => {
    const empty = startKitEditor();
    empty.window.wizard.goToStep(2);
    click(empty.window, empty.document.querySelector('#step2 .template-card:not([data-kit-id])'));
    expect(empty.window.APP_STATE.photos.filter(photo => photo.fromRecipe || photo.frame)).toHaveLength(0);

    const filled = startKitEditor();
    const frame = filled.window.APP_STATE.photos.find(photo => photo.fromRecipe);
    filled.window.editor.setPhotoSource(frame.id, 'data:image/jpeg;base64,AAAA', 1.5);
    filled.window.wizard.goToStep(2);
    click(filled.window, filled.document.querySelector('#step2 .template-card:not([data-kit-id])'));
    const kept = filled.window.APP_STATE.photos.find(photo => photo.id === frame.id);
    expect(kept).toBeDefined();
    expect(kept.src).toBe('data:image/jpeg;base64,AAAA');
    expect('fromRecipe' in kept).toBe(false);
  });

  test('Clear all empties the recipe frame and removes a child frame', () => {
    const { window, document } = startKitEditor();
    const recipeFrame = window.APP_STATE.photos.find(photo => photo.fromRecipe);
    window.editor.setPhotoSource(recipeFrame.id, 'data:image/jpeg;base64,AAAA', 1.5);
    const childId = window.editor.addEmptyFrame('polaroid');

    window.editor.clearAll();
    click(window, document.querySelector('#confirm-dialog .confirm-btn-yes'));

    expect(window.APP_STATE.photos.map(photo => photo.id)).toEqual([recipeFrame.id]);
    expect(window.APP_STATE.photos[0]).toMatchObject({ src: null, fromRecipe: true });
    expect(document.querySelector(`.photo-el[data-id="${childId}"]`)).toBeNull();
    expect(document.querySelector(`.photo-el.is-recipe-frame[data-id="${recipeFrame.id}"] image`)).toBeNull();
    expectRecipeFrameBeforePieces(document);
  });
});

describe('recipe frame released by removing its frame', () => {
  test('Clear all leaves no src-less entry without a frame', () => {
    const { window, document } = startKitEditor();
    const recipeFrame = window.APP_STATE.photos.find(photo => photo.fromRecipe);
    window.editor.setPhotoSource(recipeFrame.id, 'data:image/jpeg;base64,AAAA', 1.5);
    window.editor._selectPhoto(recipeFrame.id);

    document.querySelector('#toolbar .tool-btn[data-tool="photo"]').click();
    document.querySelector('#panel-photo [data-frame-id=""]').click();
    expect(window.APP_STATE.photos.find(photo => photo.id === recipeFrame.id)).not.toHaveProperty('fromRecipe');

    window.editor.clearAll();
    click(window, document.querySelector('#confirm-dialog .confirm-btn-yes'));

    expect(window.APP_STATE.photos.filter(photo => !photo.src && !photo.frame)).toEqual([]);
    expect(window.APP_STATE.photos).toEqual([]);
  });
});

describe('recipe frame stacking while selected', () => {
  function zIndexOf(css, selector) {
    const escapedSelector = selector.replace(/[.]/g, '\\.');
    const rule = css.match(new RegExp(`(?:^|\\})\\s*${escapedSelector}\\s*\\{([^}]*)\\}`));
    const declaration = rule && rule[1].match(/z-index:\s*(-?\d+|auto)/);
    return declaration ? declaration[1] : null;
  }

  test('selected recipe frame paints above kit pieces and below text', () => {
    const css = readCss('canvas');
    const selectedFrameZ = zIndexOf(css, '.photo-el.is-recipe-frame.selected');
    const kitPieceZ = zIndexOf(css, '.kitpiece-el');

    expect(selectedFrameZ).not.toBeNull();
    expect(Number(selectedFrameZ)).toBeGreaterThan(kitPieceZ === null || kitPieceZ === 'auto' ? 0 : Number(kitPieceZ));
    expect(Number(selectedFrameZ)).toBeLessThan(40);
  });

  test('unselected recipe frame keeps z-index auto so kit pieces paint over it', () => {
    expect(zIndexOf(readCss('canvas'), '.photo-el.is-recipe-frame')).toBe('auto');
  });

  describe('print and export drop the selected lift', () => {
    const resetsZIndex = (source, selectorPattern) => source.split('}').some(rule => {
      const open = rule.lastIndexOf('{');
      return open >= 0
        && selectorPattern.test(rule.slice(0, open).trim())
        && /z-index:\s*auto\s*!important/.test(rule.slice(open + 1));
    });
    const printCss = readCss('print');
    const printMediaStart = printCss.indexOf('@media print');

    test('body.printing resets the z-index of a selected recipe frame', () => {
      expect(resetsZIndex(printCss.slice(0, printMediaStart), /^body\.printing \.photo-el\.is-recipe-frame\.selected$/)).toBe(true);
    });

    test('body.exporting-png resets the z-index of a selected recipe frame', () => {
      expect(resetsZIndex(printCss.slice(0, printMediaStart), /^body\.exporting-png #card-canvas \.photo-el\.is-recipe-frame\.selected$/)).toBe(true);
    });

    test('@media print resets the z-index of a selected recipe frame', () => {
      expect(resetsZIndex(printCss.slice(printMediaStart), /\.photo-el\.is-recipe-frame\.selected$/)).toBe(true);
    });
  });
});
