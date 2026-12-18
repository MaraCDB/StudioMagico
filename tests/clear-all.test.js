const { loadApp } = require('./helpers/load-app');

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

function startKitEditor() {
  const app = loadApp();
  const { window, document } = app;
  window.THEME_KITS_READY = [];
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  stubLayout(window);
  window.APP_STATE.tipo = 'invito';
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  click(window, document.querySelector('#step2 [data-kit-id="test"]'));
  window.wizard.goToStep(3);
  typeInto(window, `.wizard-input[data-field="${window.wizard.CAMPI_PER_TIPO.invito[0].id}"]`, 'Marco');
  typeInto(window, '[data-field="age"]', '5');
  click(window, document.getElementById('btn-start-editor'));
  return app;
}

function addChildDecorations(window) {
  window.editor.addSticker('🎈');
  window.editor.addTextElement(10, 10);
  window.APP_STATE.tapes.push({ id: 'tape-child', tipo: 0, x1: 10, y1: 10, x2: 60, y2: 10 });
  window.APP_STATE.brushStrokes.push({ type: 'fill', x: 0.5, y: 0.5, color: '#FF6B9D' });
  window.APP_STATE.coloredZones = { 'zone-1': '#FF6B9D' };
  return window.editor.addKitPiece('test', 'hero');
}

function confirmClearAll(window, document) {
  window.editor.clearAll();
  expect(document.querySelector('#confirm-dialog .confirm-message').textContent)
    .toBe('Vuoi cancellare tutte le decorazioni?');
  click(window, document.querySelector('#confirm-dialog .confirm-btn-yes'));
}

describe('Clear all', () => {
  test('keeps the kit recipe pieces and the badge', () => {
    const { window, document } = startKitEditor();
    const state = window.APP_STATE;
    const recipePieceIds = state.kitPieces.map(piece => piece.id);
    const badgeIds = state.badges.map(badge => badge.id);
    expect(recipePieceIds.length).toBeGreaterThan(0);
    expect(badgeIds).toHaveLength(1);

    addChildDecorations(window);
    confirmClearAll(window, document);

    expect(window.APP_STATE.kitPieces.map(piece => piece.id)).toEqual(recipePieceIds);
    expect(window.APP_STATE.badges.map(badge => badge.id)).toEqual(badgeIds);
  });

  test('removes the texts typed in the template zones and the zones can be filled again', () => {
    const { window, document } = startKitEditor();
    const canvas = document.getElementById('card-canvas');
    const firstField = window.wizard.CAMPI_PER_TIPO.invito[0].id;
    expect(window.APP_STATE.textElements.map(text => text.testo)).toContain('Marco');
    expect(window.APP_STATE.filledZoneFields).toContain(firstField);
    const emptyZonesBefore = canvas.querySelectorAll('.empty-zone').length;

    confirmClearAll(window, document);

    expect(window.APP_STATE.textElements).toEqual([]);
    expect(window.APP_STATE.filledZoneFields).toEqual([]);
    expect(canvas.querySelectorAll('.empty-zone').length).toBeGreaterThan(emptyZonesBefore);

    const zone = [...canvas.querySelectorAll('.empty-zone')]
      .find(element => element.getAttribute('aria-label').includes(window.wizard.CAMPI_PER_TIPO.invito[0].label));
    click(window, zone);
    document.querySelector(`#zone-text-panel [data-field="${firstField}"]`).value = 'Luca';
    click(window, document.getElementById('zone-text-done'));

    expect(window.APP_STATE.textElements.map(text => text.testo)).toEqual(['Luca']);
    expect(window.APP_STATE.filledZoneFields).toEqual([firstField]);
  });

  test('removes what the child added', () => {
    const { window, document } = startKitEditor();
    const childPiece = addChildDecorations(window);
    window.APP_STATE.selectedKitPieceId = childPiece.id;
    confirmClearAll(window, document);

    const state = window.APP_STATE;
    expect(state.stickers).toEqual([]);
    expect(state.textElements).toEqual([]);
    expect(state.tapes).toEqual([]);
    expect(state.brushStrokes).toEqual([]);
    expect(state.coloredZones).toEqual({});
    expect(state.kitPieces.some(piece => piece.id === childPiece.id)).toBe(false);
    expect(state.selectedKitPieceId).toBeNull();
    expect(document.querySelector(`.kitpiece-el[data-id="${childPiece.id}"]`)).toBeNull();
  });

  test('kit pieces of an old draft without the flag stay', () => {
    const { window, document } = startKitEditor();
    const oldDraftPiece = addChildDecorations(window);
    delete oldDraftPiece.childAdded;
    confirmClearAll(window, document);
    expect(window.APP_STATE.kitPieces.some(piece => piece.id === oldDraftPiece.id)).toBe(true);
  });

  test('undo restores everything Clear all removed', () => {
    const { window, document } = startKitEditor();
    const childPiece = addChildDecorations(window);
    const before = JSON.parse(JSON.stringify({
      stickers: window.APP_STATE.stickers,
      textElements: window.APP_STATE.textElements,
      tapes: window.APP_STATE.tapes,
      brushStrokes: window.APP_STATE.brushStrokes,
      coloredZones: window.APP_STATE.coloredZones,
      kitPieces: window.APP_STATE.kitPieces,
      filledZoneFields: window.APP_STATE.filledZoneFields
    }));
    expect(before.filledZoneFields.length).toBeGreaterThan(0);
    confirmClearAll(window, document);
    window.editor.undo();

    const state = window.APP_STATE;
    expect(state.stickers).toEqual(before.stickers);
    expect(state.textElements).toEqual(before.textElements);
    expect(state.tapes).toEqual(before.tapes);
    expect(state.brushStrokes).toEqual(before.brushStrokes);
    expect(state.coloredZones).toEqual(before.coloredZones);
    expect(state.kitPieces).toEqual(before.kitPieces);
    expect(state.filledZoneFields).toEqual(before.filledZoneFields);
    expect(state.textElements.map(text => text.testo)).toContain('Marco');
    expect(state.kitPieces.some(piece => piece.id === childPiece.id)).toBe(true);
  });

  test('keeps what a user template seeded and removes what the child added on top', () => {
    const app = loadApp();
    const { window, document } = app;
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = {
      ...window.TEMPLATES.biglietto[0],
      isUserTemplate: true,
      id: 'utpl_1',
      snapshot: {
        stickers: [{ id: 'sk_tpl', emoji: '⭐', x: 20, y: 20, z: 41 }],
        textElements: [{ id: 'tx_tpl', x: 5, y: 5, testo: 'Ciao', font: 'Baloo 2', size: 24, color: '#2A2438' }],
        tapes: [{ id: 'tape-tpl', tipo: 0, x1: 5, y1: 5, x2: 30, y2: 5 }],
        coloredZones: { 'zone-tpl': '#5BC0EB' },
        kitPieces: [{ id: 'kp_tpl', kitId: 'test', piece: 'hero', childAdded: true }],
        photos: [{ id: 'ph_tpl', src: 'data:image/png;base64,AAAA', aspect: 1, widthPct: 35, xPct: 30, yPct: 30, rotation: 0 }],
        shapes: [{ id: 'sh_tpl', shape: 'cerchio', xPct: 70, yPct: 30, widthPct: 20, rotation: 0 }],
        letterings: [{ id: 'lt_tpl', text: 'Ciao', style: 'ribbon', colorIndex: 0, xPct: 50, yPct: 80, widthPct: 40, rotation: 0, z: 42 }],
        badges: [{ id: 'bd_tpl', value: 3, xPct: 80, yPct: 20, widthPct: 16, rotation: 0, z: 43, childAdded: true }],
        filledZoneFields: ['principale']
      }
    };
    window.editor.init();
    addChildDecorations(window);
    window.editor.addAgeBadge(7);
    window.editor.addPhoto('data:image/png;base64,BBBB', 1);
    window.editor.addShape('cerchio');
    window.editor.addLettering('Auguri', 'ribbon', 1);
    confirmClearAll(window, document);

    const state = window.APP_STATE;
    expect(state.stickers.map(sticker => sticker.id)).toEqual(['sk_tpl']);
    expect(state.textElements.map(text => text.id)).toEqual(['tx_tpl']);
    expect(state.tapes.map(tape => tape.id)).toEqual(['tape-tpl']);
    expect(state.coloredZones).toEqual({ 'zone-tpl': '#5BC0EB' });
    expect(state.kitPieces.map(piece => piece.id)).toEqual(['kp_tpl']);
    expect(state.photos.map(photo => photo.id)).toEqual(['ph_tpl']);
    expect(state.shapes.map(shape => shape.id)).toEqual(['sh_tpl']);
    expect(state.letterings.map(lettering => lettering.id)).toEqual(['lt_tpl']);
    expect(state.badges.map(badge => badge.id)).toEqual(['bd_tpl']);
    expect(state.filledZoneFields).toEqual(['principale']);
  });

  test('removes the badges, photos, shapes and letterings the child added', () => {
    const { window, document } = startKitEditor();
    const recipeBadgeIds = window.APP_STATE.badges.map(badge => badge.id);
    expect(recipeBadgeIds).toHaveLength(1);
    const childBadge = window.editor.addAgeBadge(7);
    expect(childBadge.childAdded).toBe(true);
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
    window.editor.addShape('cerchio');
    window.editor.addLettering('Auguri', 'ribbon', 0);
    expect(document.querySelectorAll('.photo-el:not(.is-recipe-frame), .shape-el, .lettering-el').length).toBe(3);

    confirmClearAll(window, document);

    const state = window.APP_STATE;
    expect(state.badges.map(badge => badge.id)).toEqual(recipeBadgeIds);
    expect(state.photos.filter(photo => !photo.fromRecipe)).toEqual([]);
    expect(state.shapes).toEqual([]);
    expect(state.letterings).toEqual([]);
    expect(state.selectedBadgeId).toBeNull();
    expect(state.selectedPhotoId).toBeNull();
    expect(state.selectedShapeId).toBeNull();
    expect(state.selectedLetteringId).toBeNull();
    expect(document.querySelectorAll('.photo-el:not(.is-recipe-frame), .shape-el, .lettering-el')).toHaveLength(0);
    expect(document.querySelectorAll('.badge-el')).toHaveLength(1);
  });

  test('does not flag the recipe badge as child-added', () => {
    const { window } = startKitEditor();

    expect(window.APP_STATE.badges).toHaveLength(1);
    expect(window.APP_STATE.badges[0].childAdded).toBeUndefined();
  });

  test('undo after clear all brings back the badges, photos, shapes and letterings', () => {
    const { window, document } = startKitEditor();
    window.editor.addAgeBadge(7);
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
    window.editor.addShape('cerchio');
    window.editor.addLettering('Auguri', 'ribbon', 0);
    confirmClearAll(window, document);
    expect(window.APP_STATE.badges).toHaveLength(1);

    window.editor.undo();

    const state = window.APP_STATE;
    expect(state.badges).toHaveLength(2);
    expect(state.photos.filter(photo => !photo.fromRecipe)).toHaveLength(1);
    expect(state.shapes).toHaveLength(1);
    expect(state.letterings).toHaveLength(1);
    expect(document.querySelectorAll('.photo-el:not(.is-recipe-frame)')).toHaveLength(1);
    expect(document.querySelectorAll('.shape-el')).toHaveLength(1);
  });
});
