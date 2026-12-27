const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const sheetRect = { left: 0, top: 0, right: 700, bottom: 466, width: 700, height: 466 };
const stageRect = { left: 0, top: 0, right: 700, bottom: 500, width: 700, height: 500 };
const photoSource = 'data:image/png;base64,AAAA';
const handleSelector = '.layer-handle, .layer-rotate-handle, .layer-delete-btn, .photo-handle, .photo-rotate-handle, .photo-delete-btn, .remove-btn, .drag-handle';

function openEditor() {
  const app = loadApp();
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const document = window.document;
  const canvas = document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => sheetRect;
  document.getElementById('canvas-wrapper').getBoundingClientRect = () => stageRect;
  return { ...app, canvas, document, layer: document.getElementById('selection-layer') };
}

function drag(target, from, to) {
  firePointer(target, 'pointerdown', { clientX: from.x, clientY: from.y });
  firePointer(target, 'pointermove', { clientX: (from.x + to.x) / 2, clientY: (from.y + to.y) / 2 });
  firePointer(target, 'pointermove', { clientX: to.x, clientY: to.y });
  firePointer(target, 'pointerup', { clientX: to.x, clientY: to.y });
}

function clickDelete(window, layer) {
  layer.querySelector('.layer-delete-btn').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

describe('selection layer for every element type', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
  });

  test('a photo shows 4 corner handles, a rotate handle and a delete button in the layer only', () => {
    const { window, layer, canvas } = app;
    window.editor.addPhoto(photoSource, 1);
    expect(layer.hidden).toBe(false);
    const handles = [...layer.querySelectorAll('.layer-handle')];
    expect(handles).toHaveLength(4);
    ['nw', 'ne', 'se', 'sw'].forEach(name => {
      expect(layer.querySelectorAll(`.layer-handle-${name}`)).toHaveLength(1);
    });
    expect(layer.querySelectorAll('.layer-rotate-handle')).toHaveLength(1);
    expect(layer.querySelectorAll('.layer-delete-btn')).toHaveLength(1);
    expect(layer.querySelectorAll('.layer-outline')).toHaveLength(1);
    expect(canvas.querySelector('.photo-el').querySelector(handleSelector)).toBeNull();
    expect(window.SelectionLayer.current()).toEqual({ kind: 'photos', id: window.APP_STATE.photos[0].id });
  });

  test('a shape still shows 8 handles', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    expect(layer.querySelectorAll('.layer-handle')).toHaveLength(8);
    expect(layer.querySelectorAll('.layer-rotate-handle')).toHaveLength(1);
    expect(layer.querySelectorAll('.layer-delete-btn')).toHaveLength(1);
    expect(window.SelectionLayer.currentId()).toBe(window.APP_STATE.shapes[0].id);
  });

  test.each([
    ['stickers', (editor) => { editor.addSticker('A'); return editor; }],
    ['textElements', (editor) => { editor.addTextElement(40, 40); return editor; }],
  ])('a %s element shows only the outline and the delete button, and the button removes it', (kind, add) => {
    const { window, layer, canvas } = app;
    add(window.editor);
    const id = window.APP_STATE[kind][0].id;
    window.editor.selectElement(kind, id);
    expect(layer.hidden).toBe(false);
    expect(layer.querySelectorAll('.layer-outline')).toHaveLength(1);
    expect(layer.querySelectorAll('.layer-delete-btn')).toHaveLength(1);
    expect(layer.querySelector('.layer-handle, .layer-rotate-handle')).toBeNull();
    expect(canvas.querySelector(handleSelector)).toBeNull();

    clickDelete(window, layer);
    expect(window.APP_STATE[kind]).toHaveLength(0);
    expect(layer.hidden).toBe(true);
    expect(window.editor.selectedElement()).toBeNull();
  });

  test('a tape shows the outline only', () => {
    const { window, layer } = app;
    window.APP_STATE.tapes.push({ id: 'tp_1', x1: 10, y1: 20, x2: 60, y2: 20, tipo: 0 });
    window.editor.renderTape(window.APP_STATE.tapes[0]);
    window.editor.selectElement('tapes', 'tp_1');
    expect(layer.hidden).toBe(false);
    expect(layer.querySelectorAll('.layer-outline')).toHaveLength(1);
    expect(layer.querySelector('.layer-handle, .layer-rotate-handle, .layer-delete-btn')).toBeNull();
    expect(window.SelectionLayer.current()).toEqual({ kind: 'tapes', id: 'tp_1' });
    window.tools.tape._closePopup();
    expect(layer.hidden).toBe(true);
  });

  test('a photo corner handle scales around the centre with one undo step, up to 95', () => {
    const { window, layer } = app;
    window.editor.addPhoto(photoSource, 1);
    const data = window.APP_STATE.photos[0];
    const steps = window.APP_STATE.undoStack.length;
    const corner = window.ShapeGeometry.handlePoints(
      { xPct: 50, yPct: 50, widthPct: 35, heightPct: 35, rotation: 0 }, sheetRect,
    ).se;
    const centre = { x: 350, y: sheetRect.height / 2 };
    const twiceAsFar = { x: centre.x + 2 * (corner.x - centre.x), y: centre.y + 2 * (corner.y - centre.y) };
    drag(layer.querySelector('.layer-handle-se'), corner, twiceAsFar);
    expect(data.widthPct).toBeCloseTo(70, 0);
    expect(data.xPct).toBe(50);
    expect(data.yPct).toBe(50);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);

    const grown = window.ShapeGeometry.handlePoints(
      { xPct: 50, yPct: 50, widthPct: 70, heightPct: 70, rotation: 0 }, sheetRect,
    ).se;
    drag(layer.querySelector('.layer-handle-se'), grown, { x: grown.x + 600, y: grown.y + 600 });
    expect(data.widthPct).toBe(95);
  });

  test('a kit piece corner handle scales past the sheet width, up to 130, so the ground covers the bottom edge', () => {
    const { window, layer } = app;
    const data = window.editor.addKitPiece('animals', 'ground');
    const corner = window.ShapeGeometry.handlePoints(
      { xPct: 50, yPct: 50, widthPct: 30, heightPct: 30, rotation: 0 }, sheetRect,
    ).se;
    drag(layer.querySelector('.layer-handle-se'), corner, { x: corner.x + 600, y: corner.y + 600 });
    expect(data.widthPct).toBe(130);
    expect(data.xPct).toBe(50);
  });

  describe('kit pieces on the bookmark sheet', () => {
    const bookmarkRect = { left: 0, top: 0, right: 220, bottom: 660, width: 220, height: 660 };
    const centre = { x: 110, y: 330 };

    function dragCornerBy(factor, data) {
      const { window, layer } = app;
      const corner = window.ShapeGeometry.handlePoints(
        { xPct: 50, yPct: 50, widthPct: data.widthPct, heightPct: data.widthPct, rotation: 0 }, bookmarkRect,
      ).se;
      drag(layer.querySelector('.layer-handle-se'), corner, {
        x: centre.x + factor * (corner.x - centre.x),
        y: centre.y + factor * (corner.y - centre.y),
      });
    }

    beforeEach(() => {
      app.window.APP_STATE.tipo = 'segnalibro';
      app.canvas.getBoundingClientRect = () => bookmarkRect;
    });

    test('a ground placed at 130 grows up to 400', () => {
      const data = app.window.editor.addKitPiece('animals', 'ground');
      data.widthPct = 130;
      dragCornerBy(10, data);
      expect(data.widthPct).toBe(400);
    });

    test('a new ground shrinks from 300 without jumping to 130', () => {
      const data = app.window.editor.addKitPiece('animals', 'ground');
      dragCornerBy(0.8, data);
      expect(data.widthPct).toBeCloseTo(240, 5);
    });

    test('a hero still stops at 130', () => {
      const data = app.window.editor.addKitPiece('animals', 'hero');
      dragCornerBy(10, data);
      expect(data.widthPct).toBe(130);
    });

    test('a ground dragged inwards stops at 5', () => {
      const data = app.window.editor.addKitPiece('animals', 'ground');
      dragCornerBy(0, data);
      expect(data.widthPct).toBe(5);
    });

    test('undoing a new ground while its corner is dragged does not throw', () => {
      const { window, layer } = app;
      const errorMessages = [];
      const collectError = (event) => {
        event.preventDefault();
        errorMessages.push(event.message);
      };
      window.editor.addKitPiece('animals', 'ground');
      window.addEventListener('error', collectError);
      const handle = layer.querySelector('.layer-handle-se');

      firePointer(handle, 'pointerdown', { clientX: 220, clientY: 348 });
      expect(window.PointerDrag.isActive()).toBe(true);
      window.editor.undo();
      firePointer(handle, 'pointermove', { clientX: 200, clientY: 345 });
      firePointer(handle, 'pointerup', { clientX: 200, clientY: 345 });
      window.removeEventListener('error', collectError);

      expect(window.APP_STATE.kitPieces).toEqual([]);
      expect(errorMessages).toEqual([]);
    });
  });

  test('a photo rotate handle turns the photo with one undo step', () => {
    const { window, layer } = app;
    window.editor.addPhoto(photoSource, 1);
    const data = window.APP_STATE.photos[0];
    const steps = window.APP_STATE.undoStack.length;
    const centre = { x: 350, y: sheetRect.height / 2 };
    drag(layer.querySelector('.layer-rotate-handle'), { x: centre.x, y: centre.y - 100 }, { x: centre.x + 100, y: centre.y });
    expect(data.rotation).toBeCloseTo(90, 5);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
  });

  test('scaleFromCentre doubles the width when the pointer is twice as far, and clamps', () => {
    const { scaleFromCentre } = app.window.ShapeGeometry;
    const startBox = { widthPct: 30, heightPct: 15 };
    const centre = { x: 0, y: 0 };
    const limits = { min: 5, max: 95 };
    expect(scaleFromCentre(startBox, { x: 10, y: 0 }, { x: 20, y: 0 }, centre, limits))
      .toEqual({ widthPct: 60, heightPct: 30 });
    expect(scaleFromCentre(startBox, { x: 10, y: 0 }, { x: 100, y: 0 }, centre, limits))
      .toEqual({ widthPct: 95, heightPct: 47.5 });
    expect(scaleFromCentre(startBox, { x: 10, y: 0 }, { x: 0, y: 0 }, centre, limits))
      .toEqual({ widthPct: 5, heightPct: 2.5 });
  });

  test('the change photo button is in the layer only for a filled frame', () => {
    const { window, layer, canvas } = app;
    window.editor.addPhoto(photoSource, 1);
    expect(layer.querySelector('.photo-change-btn')).toBeNull();

    const frameId = window.editor.addEmptyFrame();
    expect(layer.querySelector('.photo-change-btn')).toBeNull();

    window.editor.setPhotoSource(frameId, photoSource, 1);
    const button = layer.querySelector('.photo-change-btn');
    expect(button).not.toBeNull();
    expect(canvas.querySelector('.photo-change-btn')).toBeNull();
    const pickFor = jest.spyOn(window.tools.photo, 'pickFor').mockImplementation(() => {});
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(pickFor).toHaveBeenCalledWith(frameId);
  });

  test('clearSelection hides the layer', () => {
    const { window, layer } = app;
    window.editor.addPhoto(photoSource, 1);
    window.editor.clearSelection();
    expect(layer.hidden).toBe(true);
    expect(window.SelectionLayer.current()).toBeNull();
  });

  test('a sticker is selected at pointer start and the layer follows its drag', () => {
    const { window, layer, canvas } = app;
    window.editor.addSticker('A');
    const data = window.APP_STATE.stickers[0];
    const sticker = canvas.querySelector('.sticker-el');
    const steps = window.APP_STATE.undoStack.length;
    firePointer(sticker, 'pointerdown', { clientX: 315, clientY: 210 });
    expect(window.APP_STATE.selectedStickerId).toBe(data.id);
    expect(layer.hidden).toBe(false);
    const outlineLeft = layer.querySelector('.layer-outline').style.left;
    firePointer(sticker, 'pointermove', { clientX: 385, clientY: 210 });
    firePointer(sticker, 'pointerup', { clientX: 385, clientY: 210 });
    expect(data.x).toBeCloseTo(55, 5);
    expect(layer.querySelector('.layer-outline').style.left).not.toBe(outlineLeft);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
  });

  test('undo keeps the layer on a selected element that still exists and hides it otherwise', () => {
    const { window, layer, canvas } = app;
    window.editor.addPhoto(photoSource, 1);
    const id = window.APP_STATE.photos[0].id;
    const photo = canvas.querySelector('.photo-el');
    drag(photo, { x: 350, y: 233 }, { x: 420, y: 233 });
    window.editor.undo();
    expect(window.SelectionLayer.current()).toEqual({ kind: 'photos', id });
    expect(layer.hidden).toBe(false);

    window.editor.undo();
    expect(window.APP_STATE.photos).toHaveLength(0);
    expect(layer.hidden).toBe(true);
  });

  describe('the click of a tap acts on a layer button only when the press started there', () => {
    const removableKinds = [
      ['photos', '.photo-el', (editor) => editor.addPhoto(photoSource, 1)],
      ['kitPieces', '.kitpiece-el', (editor) => editor.addKitPiece('animals', 'ground')],
      ['badges', '.badge-el', (editor) => editor.addAgeBadge(5)],
      ['letterings', '.lettering-el', (editor) => editor.addLettering('Evviva!', 'pill', 1)],
      ['shapes', '.shape-hit', (editor) => editor.addShape('rettangolo')],
      ['stickers', '.sticker-el', (editor) => editor.addSticker('A')],
    ];

    function press(target) {
      firePointer(target, 'pointerdown', { clientX: 350, clientY: 233 });
      firePointer(target, 'pointerup', { clientX: 350, clientY: 233 });
    }

    function clickOfTap(target) {
      const { window } = app;
      target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 }));
    }

    test.each(removableKinds)('%s: the selecting tap keeps the element, a tap on delete removes it', (kind, selector, addElement) => {
      const { window, layer, canvas } = app;
      addElement(window.editor);
      const { id } = window.APP_STATE[kind][0];
      window.editor.clearSelection();
      const steps = window.APP_STATE.undoStack.length;

      press(canvas.querySelector(selector));
      clickOfTap(layer.querySelector('.layer-delete-btn'));
      expect(window.APP_STATE[kind]).toHaveLength(1);
      expect(window.SelectionLayer.current()).toEqual({ kind, id });
      expect(window.APP_STATE.undoStack).toHaveLength(steps);

      const deleteButton = layer.querySelector('.layer-delete-btn');
      press(deleteButton);
      clickOfTap(deleteButton);
      expect(window.APP_STATE[kind]).toHaveLength(0);
      expect(layer.hidden).toBe(true);
    });

    test('textElements: the tap whose click selects the text keeps it, a tap on delete removes it', () => {
      const { window, layer, canvas } = app;
      const clock = { now: 1000 };
      jest.spyOn(window.Date, 'now').mockImplementation(() => clock.now);
      const id = window.editor.addTextElement(45, 45);
      window.editor.clearSelection();

      const text = canvas.querySelector('.text-el');
      press(text);
      clickOfTap(text);
      expect(window.SelectionLayer.current()).toEqual({ kind: 'textElements', id });
      clickOfTap(layer.querySelector('.layer-delete-btn'));
      expect(window.APP_STATE.textElements).toHaveLength(1);

      clock.now += 351;
      const deleteButton = layer.querySelector('.layer-delete-btn');
      press(deleteButton);
      clickOfTap(deleteButton);
      expect(window.APP_STATE.textElements).toHaveLength(0);
    });

    test('a press on delete that ends elsewhere does not arm the next selecting tap', () => {
      const { window, layer, canvas } = app;
      window.editor.addShape('rettangolo');
      const deleteButton = layer.querySelector('.layer-delete-btn');
      firePointer(deleteButton, 'pointerdown');
      firePointer(canvas, 'pointerup');

      firePointer(canvas, 'pointerdown');
      clickOfTap(deleteButton);
      expect(window.APP_STATE.shapes).toHaveLength(1);
    });

    test('the change photo button ignores the selecting tap and opens on its own tap', () => {
      const { window, layer, canvas } = app;
      const pickFor = jest.spyOn(window.tools.photo, 'pickFor').mockImplementation(() => {});
      const frameId = window.editor.addEmptyFrame();
      window.editor.setPhotoSource(frameId, photoSource, 1);
      window.editor.clearSelection();

      press(canvas.querySelector('.photo-el'));
      clickOfTap(layer.querySelector('.photo-change-btn'));
      expect(pickFor).not.toHaveBeenCalled();

      const icon = layer.querySelector('.photo-change-btn svg');
      press(icon);
      clickOfTap(icon);
      expect(pickFor).toHaveBeenCalledWith(frameId);
    });
  });

  describe('small elements', () => {
    function placeKitPiece(window, geometry) {
      const data = window.editor.addKitPiece('animals', 'ground');
      Object.assign(data, geometry);
      window.SelectionLayer.refresh();
      return data;
    }

    function handleCentre(layer, name) {
      const handleEl = layer.querySelector(`.layer-handle-${name}`);
      return { x: parseFloat(handleEl.style.left), y: parseFloat(handleEl.style.top) };
    }

    function distanceBetween(first, second) {
      return Math.hypot(first.x - second.x, first.y - second.y);
    }

    test('a small kit piece leaves its centre free', () => {
      const { window, layer } = app;
      placeKitPiece(window, { xPct: 50, yPct: 50, widthPct: 5 });
      expect(handleCentre(layer, 'nw')).toEqual({ x: 306, y: 189 });
      expect(handleCentre(layer, 'ne')).toEqual({ x: 394, y: 189 });
      expect(handleCentre(layer, 'se')).toEqual({ x: 394, y: 277 });
      expect(handleCentre(layer, 'sw')).toEqual({ x: 306, y: 277 });
      expect(parseFloat(layer.querySelector('.layer-outline').style.width)).toBeCloseTo(35, 5);
    });

    test('handles pinned over a small element are hidden', () => {
      const { window, layer } = app;
      placeKitPiece(window, { xPct: 3, yPct: 5, widthPct: 5 });
      expect(layer.querySelector('.layer-handle-nw').hidden).toBe(true);
      ['ne', 'se', 'sw'].forEach((name) => {
        expect(layer.querySelector(`.layer-handle-${name}`).hidden).toBe(false);
      });
      const centre = { x: 21, y: 23.3 };
      ['.layer-rotate-handle', '.layer-delete-btn'].forEach((selector) => {
        const element = layer.querySelector(selector);
        const position = { x: parseFloat(element.style.left), y: parseFloat(element.style.top) };
        expect(distanceBetween(position, centre)).toBeGreaterThanOrEqual(44 - 1e-6);
      });
    });

    test('the dragged handle stays visible', () => {
      const { window, layer } = app;
      const data = placeKitPiece(window, { xPct: 5, yPct: 10, widthPct: 30 });
      const northWest = layer.querySelector('.layer-handle-nw');
      firePointer(northWest, 'pointerdown', { clientX: 22, clientY: 22 });
      firePointer(northWest, 'pointermove', { clientX: 33, clientY: 43 });
      expect(data.widthPct).toBe(5);
      expect(northWest.hidden).toBe(false);
      firePointer(northWest, 'pointerup', { clientX: 33, clientY: 43 });
      expect(data.widthPct).toBe(5);
      expect(northWest.hidden).toBe(true);
    });

    test('a cancelled drag restores the size and hides the dragged handle again', () => {
      const { window, layer } = app;
      const data = placeKitPiece(window, { xPct: 3, yPct: 5, widthPct: 5 });
      const handleStates = () => [...layer.querySelectorAll('.layer-handle')].map((handleEl) => ({
        left: handleEl.style.left,
        top: handleEl.style.top,
        hidden: handleEl.hidden,
      }));
      const statesBefore = handleStates();
      const northWest = layer.querySelector('.layer-handle-nw');
      expect(northWest.hidden).toBe(true);
      firePointer(northWest, 'pointerdown', { clientX: 40, clientY: 40 });
      firePointer(northWest, 'pointermove', { clientX: 44, clientY: 44 });
      expect(data.widthPct).toBeGreaterThan(5);
      expect(data.widthPct).toBeLessThan(7);
      expect(northWest.hidden).toBe(false);
      firePointer(northWest, 'pointercancel', { clientX: 44, clientY: 44 });
      expect(data.widthPct).toBe(5);
      expect(handleStates()).toEqual(statesBefore);
    });

    test('a small kit piece still grows from its handle', () => {
      const { window, layer } = app;
      const data = placeKitPiece(window, { xPct: 50, yPct: 50, widthPct: 5 });
      const steps = window.APP_STATE.undoStack.length;
      drag(layer.querySelector('.layer-handle-se'), { x: 394, y: 277 }, { x: 438, y: 321 });
      expect(data.widthPct).toBeCloseTo(10, 0);
      expect(data.xPct).toBe(50);
      expect(data.yPct).toBe(50);
      expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
    });

    test('zooming in brings the handles back', () => {
      const { window, layer, canvas } = app;
      placeKitPiece(window, { xPct: 3, yPct: 5, widthPct: 5 });
      expect(layer.querySelector('.layer-handle-nw').hidden).toBe(true);
      canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 2800, bottom: 1864, width: 2800, height: 1864 });
      window.SelectionLayer.refresh();
      layer.querySelectorAll('.layer-handle').forEach((handleEl) => {
        expect(handleEl.hidden).toBe(false);
      });
      expect(handleCentre(layer, 'se')).toEqual({ x: 154, y: 163.2 });
    });

    test.each([[50, 50], [3, 5], [97, 95], [50, 5], [50, 97]])('the controls of a small photo keep clear of its centre at (%s, %s)', (xPct, yPct) => {
      const { window, layer } = app;
      const frameId = window.editor.addEmptyFrame();
      window.editor.setPhotoSource(frameId, photoSource, 1);
      const data = window.APP_STATE.photos.find((photo) => photo.id === frameId);
      Object.assign(data, { xPct, yPct, widthPct: 5 });
      window.SelectionLayer.refresh();
      const centre = { x: xPct / 100 * sheetRect.width, y: yPct / 100 * sheetRect.height };
      ['.layer-rotate-handle', '.layer-delete-btn', '.photo-change-btn'].forEach((selector) => {
        const element = layer.querySelector(selector);
        const position = { x: parseFloat(element.style.left), y: parseFloat(element.style.top) };
        expect(distanceBetween(position, centre)).toBeGreaterThanOrEqual(44 - 1e-6);
      });
    });

    test('a large kit piece keeps its handles', () => {
      const { window, layer } = app;
      const data = placeKitPiece(window, { xPct: 50, yPct: 50, widthPct: 30 });
      const points = window.ShapeGeometry.handlePoints(
        { xPct: 50, yPct: 50, widthPct: 30, heightPct: 30, rotation: 0 }, sheetRect,
      );
      ['nw', 'ne', 'se', 'sw'].forEach((name) => {
        expect(handleCentre(layer, name)).toEqual({ x: points[name].x, y: points[name].y });
        expect(layer.querySelector(`.layer-handle-${name}`).hidden).toBe(false);
      });
      expect(data.widthPct).toBe(30);
    });
  });
});
