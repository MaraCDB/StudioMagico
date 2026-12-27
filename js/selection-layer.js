(function (root) {
  const edgeMargin = 22;
  const minCentreDistance = 44;
  const minHandleDistance = 30;
  const handleNamesByMode = {
    sides: ['n', 's', 'e', 'w', 'nw', 'ne', 'se', 'sw'],
    corners: ['nw', 'ne', 'se', 'sw'],
    none: [],
  };
  const handleCursors = {
    n: 'ns-resize',
    s: 'ns-resize',
    e: 'ew-resize',
    w: 'ew-resize',
    nw: 'nwse-resize',
    se: 'nwse-resize',
    ne: 'nesw-resize',
    sw: 'nesw-resize',
  };
  const centreScaleLimits = { min: 5, max: 95 };

  const descriptors = {};
  let stageEl = null;
  let sheetEl = null;
  let layerEl = null;
  let outlineEl = null;
  let controls = { handles: {}, rotate: null, remove: null, extras: [] };
  let selection = null;
  let teardown = null;
  let draggedControl = null;
  let pressedTarget = null;
  let pressedAt = 0;
  let notifyChange = () => {};
  let discardSnapshot = () => {};

  function selectedDescriptor() {
    return selection ? descriptors[selection.kind] : undefined;
  }

  function usableArea(stageRect) {
    if (!stageRect.width || !stageRect.height) return null;
    const insets = root.SheetStage.getInsets();
    return {
      left: 0,
      top: 0,
      right: stageRect.width - insets.right,
      bottom: stageRect.height - insets.bottom,
    };
  }

  function zoomControlsRect(stageRect) {
    const zoomControls = stageEl.querySelector('.zoom-controls');
    const zoomRect = zoomControls ? zoomControls.getBoundingClientRect() : null;
    if (!zoomRect || !zoomRect.width || !zoomRect.height) return null;
    return {
      left: zoomRect.left - stageRect.left,
      top: zoomRect.top - stageRect.top,
      right: zoomRect.right - stageRect.left,
      bottom: zoomRect.bottom - stageRect.top,
    };
  }

  function axisDistance(first, second) {
    return Math.max(Math.abs(first.x - second.x), Math.abs(first.y - second.y));
  }

  function placeAt(element, point) {
    element.style.left = `${point.x}px`;
    element.style.top = `${point.y}px`;
  }

  function placeOutline(outline, rotation) {
    const [northWest, northEast, southEast, southWest] = outline;
    outlineEl.style.left = `${(northWest.x + southEast.x) / 2}px`;
    outlineEl.style.top = `${(northWest.y + southEast.y) / 2}px`;
    outlineEl.style.width = `${Math.hypot(northEast.x - northWest.x, northEast.y - northWest.y)}px`;
    outlineEl.style.height = `${Math.hypot(southWest.x - northWest.x, southWest.y - northWest.y)}px`;
    outlineEl.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
  }

  /**
   * Repositions the controls of the selected element. Handles that would fall outside
   * the visible stage area are pinned to its nearest inner point, clear of the zoom controls.
   * The rotate handle, the delete button and the extra buttons step inward to stay 44 px from the other points.
   * On an element too small for its handles, the handles sit on an enlarged box so a 44 px square stays free at the centre.
   * A handle moved closer than 44 px to that centre, or closer than 30 px to another visible handle, is hidden,
   * except the one being dragged. Between two such handles the one moved less stays visible.
   * Hides the layer when the selected element no longer exists.
   */
  function refresh() {
    const descriptor = selectedDescriptor();
    if (!layerEl || !descriptor) {
      hide();
      return;
    }
    const sheetRect = sheetEl.getBoundingClientRect();
    const box = descriptor.getBox(selection.id, sheetRect);
    if (!box) {
      hide();
      return;
    }
    const stageRect = stageEl.getBoundingClientRect();
    const handleBox = descriptor.handles === 'none'
      ? box
      : root.ShapeGeometry.controlBox(box, sheetRect, descriptor.handles === 'sides');
    const isEnlarged = handleBox !== box;
    const points = root.ShapeGeometry.handlePoints(handleBox, sheetRect);
    const outline = isEnlarged ? root.ShapeGeometry.handlePoints(box, sheetRect).outline : points.outline;
    const area = usableArea(stageRect);
    const blocked = area ? zoomControlsRect(stageRect) : null;
    const toLocal = (point) => ({ x: point.x - stageRect.left, y: point.y - stageRect.top });
    const pinHandle = (point) => (area ? root.ShapeGeometry.pinPoint(toLocal(point), area, edgeMargin, blocked) : toLocal(point));
    const placeControl = (element, point, placedPoints) => {
      const position = area
        ? root.ShapeGeometry.separatePoint(toLocal(point), placedPoints, area, edgeMargin, blocked)
        : toLocal(point);
      placeAt(element, position);
      placedPoints.push(position);
    };
    const elementCentre = toLocal({
      x: sheetRect.left + box.xPct / 100 * sheetRect.width,
      y: sheetRect.top + box.yPct / 100 * sheetRect.height,
    });
    const placedPoints = isEnlarged ? [elementCentre] : [];
    const handlesByDisplacement = Object.entries(controls.handles).map(([name, handleEl]) => {
      const exactPosition = toLocal(points[name]);
      const position = pinHandle(points[name]);
      const displacement = handleEl === draggedControl ? 0 : axisDistance(position, exactPosition);
      return { handleEl, position, displacement };
    }).sort((first, second) => first.displacement - second.displacement);
    const visiblePositions = [];
    handlesByDisplacement.forEach(({ handleEl, position, displacement }) => {
      placeAt(handleEl, position);
      const isOverCentre = isEnlarged && axisDistance(position, elementCentre) < minCentreDistance - 1e-6;
      const isOverHandle = visiblePositions.some((visible) => axisDistance(position, visible) < minHandleDistance - 1e-6);
      handleEl.hidden = displacement > 0 && (isOverCentre || isOverHandle);
      if (!handleEl.hidden) visiblePositions.push(position);
    });
    placedPoints.push(...visiblePositions);
    if (controls.rotate) placeControl(controls.rotate, points.rotate, placedPoints);
    if (controls.remove) placeControl(controls.remove, points.remove, placedPoints);
    controls.extras.forEach((extraEl) => placeControl(extraEl, points.s, placedPoints));
    placeOutline(outline.map(toLocal), box.rotation || 0);
    layerEl.hidden = false;
  }

  /** Hides the layer and forgets the selected element. */
  function hide() {
    selection = null;
    if (layerEl) layerEl.hidden = true;
    notifyChange();
  }

  /**
   * Registers how the layer reads and writes one element type.
   * @param {string} kind state array name, for example 'photos'
   * @param {{
   *   getBox: function(string, DOMRect): ({xPct: number, yPct: number, widthPct: number, heightPct: number, rotation: number}|undefined),
   *   handles: 'sides'|'corners'|'none',
   *   resize?: 'anchored'|'centre',
   *   scaleLimits?: function(string): {min: number, max: number},
   *   rotate: boolean,
   *   remove: boolean,
   *   update?: function(string, object, {snapshot: boolean}): boolean,
   *   removeElement?: function(string, {startedAt: number, clickCount: number}): void,
   *   extraButtons?: Array<{className: string, label: string, ariaLabel: string, visible: function(string): boolean, onClick: function(string): void}>
   * }} descriptor getBox heightPct is in sheet-width units; scaleLimits returns the widthPct range of a centre resize
   *   for an element id, default 5 to 95; update returns true when the element changed;
   *   removeElement also gets the press on the delete button: start time in ms and click count, 0 without a pointer;
   *   an extra button label is trusted markup
   */
  function registerKind(kind, descriptor) {
    descriptors[kind] = descriptor;
  }

  /**
   * Shows the controls of an element. Visibility of the extra buttons is read here.
   * @param {string} kind registered element type
   * @param {string} id element id
   */
  function show(kind, id) {
    const descriptor = descriptors[kind];
    if (!layerEl || !descriptor) {
      hide();
      return;
    }
    selection = { kind, id };
    buildControls(descriptor, id);
    notifyChange();
    refresh();
  }

  /**
   * Reads the box of any element through its registered type.
   * @param {string} kind registered element type
   * @param {string} id element id
   * @param {DOMRect} sheetRect on-screen rect of the sheet
   * @returns {{xPct: number, yPct: number, widthPct: number, heightPct: number, rotation: number}|undefined}
   *   heightPct is in sheet-width units
   */
  function boxOf(kind, id, sheetRect) {
    const descriptor = descriptors[kind];
    return descriptor ? descriptor.getBox(id, sheetRect) : undefined;
  }

  /**
   * Shows the handles of a shape.
   * @param {string} id shape id
   */
  function showShape(id) {
    show('shapes', id);
  }

  /** @returns {{kind: string, id: string}|null} the element whose controls are shown */
  function current() {
    return selection ? { ...selection } : null;
  }

  /** @returns {string|null} id of the element whose controls are shown */
  function currentId() {
    return selection ? selection.id : null;
  }

  function startState() {
    const descriptor = selectedDescriptor();
    if (!descriptor) return null;
    const sheetRect = sheetEl.getBoundingClientRect();
    const box = descriptor.getBox(selection.id, sheetRect);
    if (!box) return null;
    return { descriptor, id: selection.id, box: { ...box, rotation: box.rotation || 0 }, sheetRect };
  }

  function boxCentre(start) {
    return {
      x: start.sheetRect.left + start.box.xPct / 100 * start.sheetRect.width,
      y: start.sheetRect.top + start.box.yPct / 100 * start.sheetRect.height,
    };
  }

  function attachGesture(controlEl, { begin, patchFor }) {
    let start = null;
    let snapshotTaken = false;
    root.PointerDrag.attach(controlEl, {
      onStart: (event) => {
        start = startState();
        if (!start) return false;
        event.stopPropagation();
        begin(start, event);
        snapshotTaken = false;
        draggedControl = controlEl;
      },
      onMove: (event) => {
        const changed = start.descriptor.update(start.id, patchFor(start, event), { snapshot: !snapshotTaken });
        if (changed) snapshotTaken = true;
        refresh();
      },
      onEnd: () => {
        draggedControl = null;
        refresh();
        notifyChange();
      },
      onCancel: () => {
        start.descriptor.update(start.id, start.box, { snapshot: false });
        if (snapshotTaken) discardSnapshot();
        draggedControl = null;
        refresh();
      },
    });
  }

  function attachResize(handleEl, handleName) {
    let grabOffset = null;
    let startPointer = null;
    let centre = null;
    attachGesture(handleEl, {
      begin: (start, event) => {
        const exactPoint = root.ShapeGeometry.handlePoints(start.box, start.sheetRect)[handleName];
        grabOffset = { x: event.clientX - exactPoint.x, y: event.clientY - exactPoint.y };
        startPointer = { x: event.clientX, y: event.clientY };
        centre = boxCentre(start);
      },
      patchFor: (start, event) => {
        if (start.descriptor.resize === 'centre') {
          return root.ShapeGeometry.scaleFromCentre(
            start.box, startPointer, { x: event.clientX, y: event.clientY }, centre,
            start.descriptor.scaleLimits?.(start.id) || centreScaleLimits,
          );
        }
        const pointer = {
          x: event.clientX - grabOffset.x - start.sheetRect.left,
          y: event.clientY - grabOffset.y - start.sheetRect.top,
        };
        const sheet = { width: start.sheetRect.width, height: start.sheetRect.height };
        return root.ShapeGeometry.resizeFromHandle(start.box, handleName, pointer, sheet);
      },
    });
  }

  function attachRotate(rotateEl) {
    let centre = null;
    let startAngle = 0;
    attachGesture(rotateEl, {
      begin: (start, event) => {
        centre = boxCentre(start);
        startAngle = Math.atan2(event.clientY - centre.y, event.clientX - centre.x);
      },
      patchFor: (start, event) => {
        const angle = Math.atan2(event.clientY - centre.y, event.clientX - centre.x);
        return { rotation: (start.box.rotation + (angle - startAngle) * 180 / Math.PI) % 360 };
      },
    });
  }

  function rememberPressedTarget(event) {
    pressedTarget = event.target;
    pressedAt = Date.now();
  }

  /**
   * Reads the press behind a click on a control that a selection can bring under the finger.
   * @param {Element} controlEl a button or a group of buttons
   * @param {MouseEvent} event the click on the control
   * @returns {{startedAt: number, clickCount: number}|null} start time in ms and click count, 0 without a pointer;
   * null when the press started outside the control, as with the tap that selects an element
   */
  function ownPress(controlEl, event) {
    const hasOwnPress = event.detail === 0 || controlEl.contains(pressedTarget);
    return hasOwnPress ? { startedAt: pressedAt, clickCount: event.detail } : null;
  }

  function attachButtonPress(buttonEl, onPress) {
    buttonEl.addEventListener('pointerdown', (event) => event.stopPropagation());
    buttonEl.addEventListener('click', (event) => {
      event.stopPropagation();
      const press = ownPress(buttonEl, event);
      if (selection && press) onPress(selection.id, press);
    });
  }

  function createButton(className, onClick) {
    const buttonEl = document.createElement('div');
    buttonEl.className = className;
    attachButtonPress(buttonEl, onClick);
    layerEl.appendChild(buttonEl);
    return buttonEl;
  }

  function createExtraButton(extra) {
    const buttonEl = document.createElement('button');
    buttonEl.type = 'button';
    buttonEl.className = extra.className;
    buttonEl.title = extra.ariaLabel;
    buttonEl.setAttribute('aria-label', extra.ariaLabel);
    buttonEl.innerHTML = extra.label;
    attachButtonPress(buttonEl, extra.onClick);
    layerEl.appendChild(buttonEl);
    return buttonEl;
  }

  function buildControls(descriptor, id) {
    layerEl.replaceChildren(outlineEl);
    const handles = {};
    handleNamesByMode[descriptor.handles].forEach((name) => {
      const handleEl = document.createElement('div');
      handleEl.className = `layer-handle layer-handle-${name}`;
      handleEl.style.cursor = handleCursors[name];
      layerEl.appendChild(handleEl);
      attachResize(handleEl, name);
      handles[name] = handleEl;
    });
    let rotateEl = null;
    if (descriptor.rotate) {
      rotateEl = document.createElement('div');
      rotateEl.className = 'layer-rotate-handle';
      rotateEl.textContent = '⟳';
      layerEl.appendChild(rotateEl);
      attachRotate(rotateEl);
    }
    let removeEl = null;
    if (descriptor.remove) {
      removeEl = createButton('layer-delete-btn', (selectedId, press) => {
        descriptor.removeElement(selectedId, press);
        refresh();
      });
      removeEl.textContent = '×';
    }
    const extras = (descriptor.extraButtons || [])
      .filter((extra) => extra.visible(id))
      .map(createExtraButton);
    controls = { handles, rotate: rotateEl, remove: removeEl, extras };
  }

  /**
   * Builds the layer inside the stage and keeps it in step with the sheet view.
   * @param {HTMLElement} stage the clipping stage that holds the sheet
   * @param {HTMLElement} sheet the sheet element
   * @param {{onChange?: function(): void, discardSnapshot?: function(): void}} [options] onChange runs when the
   * controls show, hide or finish a drag; discardSnapshot takes back the undo step of a cancelled drag
   */
  function mount(stage, sheet, { onChange = () => {}, discardSnapshot: discard = () => {} } = {}) {
    if (teardown) teardown();
    stageEl = stage;
    sheetEl = sheet;
    notifyChange = onChange;
    discardSnapshot = discard;
    layerEl = stage.querySelector('#selection-layer');
    if (!layerEl) {
      layerEl = document.createElement('div');
      layerEl.id = 'selection-layer';
      stage.appendChild(layerEl);
    }
    layerEl.hidden = true;
    selection = null;
    outlineEl = document.createElement('div');
    outlineEl.className = 'layer-outline';
    layerEl.replaceChildren(outlineEl);
    controls = { handles: {}, rotate: null, remove: null, extras: [] };
    const stopViewChanges = root.SheetStage.onViewChange(refresh);
    root.addEventListener('resize', refresh);
    root.addEventListener('pointerdown', rememberPressedTarget, true);
    teardown = () => {
      stopViewChanges();
      root.removeEventListener('resize', refresh);
      root.removeEventListener('pointerdown', rememberPressedTarget, true);
      teardown = null;
    };
  }

  const api = { mount, registerKind, show, showShape, hide, refresh, current, currentId, boxOf, ownPress };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SelectionLayer = api;
})(typeof window !== 'undefined' ? window : globalThis);
