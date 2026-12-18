(function (root) {
  const edgeMargin = 22;
  const handleNames = ['n', 's', 'e', 'w', 'nw', 'ne', 'se', 'sw'];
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

  let stageEl = null;
  let sheetEl = null;
  let layerEl = null;
  let outlineEl = null;
  let rotateEl = null;
  let deleteEl = null;
  let handleEls = {};
  let currentShapeId = null;
  let teardown = null;

  function currentShape() {
    return currentShapeId ? root.editor.getShape(currentShapeId) : undefined;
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
   * Repositions the handles of the selected shape. Handles that would fall outside
   * the visible stage area are pinned to its nearest inner point, clear of the zoom controls.
   * The rotate handle and the delete button step inward to stay 44 px from the other points.
   */
  function refresh() {
    const shape = currentShape();
    if (!layerEl || !shape) {
      hide();
      return;
    }
    const stageRect = stageEl.getBoundingClientRect();
    const points = root.ShapeGeometry.handlePoints(shape, sheetEl.getBoundingClientRect());
    const area = usableArea(stageRect);
    const blocked = area ? zoomControlsRect(stageRect) : null;
    const toLocal = (point) => ({ x: point.x - stageRect.left, y: point.y - stageRect.top });
    const pinHandle = (point) => (area ? root.ShapeGeometry.pinPoint(toLocal(point), area, edgeMargin, blocked) : toLocal(point));
    const placeControl = (point, placedPoints) => (area
      ? root.ShapeGeometry.separatePoint(toLocal(point), placedPoints, area, edgeMargin, blocked)
      : toLocal(point));
    const handlePositions = handleNames.map((name) => pinHandle(points[name]));
    const rotatePosition = placeControl(points.rotate, handlePositions);
    const deletePosition = placeControl(points.remove, [...handlePositions, rotatePosition]);
    handleNames.forEach((name, index) => placeAt(handleEls[name], handlePositions[index]));
    placeAt(rotateEl, rotatePosition);
    placeAt(deleteEl, deletePosition);
    placeOutline(points.outline.map(toLocal), shape.rotation || 0);
    layerEl.hidden = false;
  }

  /** Hides the layer and forgets the selected shape. */
  function hide() {
    currentShapeId = null;
    if (layerEl) layerEl.hidden = true;
  }

  /**
   * Shows the handles of a shape.
   * @param {string} id shape id
   */
  function showShape(id) {
    currentShapeId = id;
    refresh();
  }

  /** @returns {string|null} id of the shape whose handles are shown */
  function currentId() {
    return currentShapeId;
  }

  function startState() {
    const shape = currentShape();
    if (!shape) return null;
    return {
      shape: {
        xPct: shape.xPct,
        yPct: shape.yPct,
        widthPct: shape.widthPct,
        heightPct: shape.heightPct,
        rotation: shape.rotation || 0,
      },
      sheetRect: sheetEl.getBoundingClientRect(),
    };
  }

  function restoreShape(start) {
    if (currentShapeId && root.editor.getShape(currentShapeId)) {
      root.editor.updateShape(currentShapeId, start.shape, { snapshot: false });
    }
  }

  function attachResize(handleEl, handleName) {
    let start = null;
    let grabOffset = null;
    let snapshotTaken = false;
    root.PointerDrag.attach(handleEl, {
      onStart: (event) => {
        start = startState();
        if (!start) return false;
        event.stopPropagation();
        const exactPoint = root.ShapeGeometry.handlePoints(start.shape, start.sheetRect)[handleName];
        grabOffset = { x: event.clientX - exactPoint.x, y: event.clientY - exactPoint.y };
        snapshotTaken = false;
      },
      onMove: (event) => {
        const pointer = {
          x: event.clientX - grabOffset.x - start.sheetRect.left,
          y: event.clientY - grabOffset.y - start.sheetRect.top,
        };
        const sheet = { width: start.sheetRect.width, height: start.sheetRect.height };
        const changed = root.editor.updateShape(
          currentShapeId,
          root.ShapeGeometry.resizeFromHandle(start.shape, handleName, pointer, sheet),
          { snapshot: !snapshotTaken },
        );
        if (changed) snapshotTaken = true;
      },
      onCancel: () => restoreShape(start),
    });
  }

  function attachRotate(handleEl) {
    let start = null;
    let centre = null;
    let startAngle = 0;
    let snapshotTaken = false;
    root.PointerDrag.attach(handleEl, {
      onStart: (event) => {
        start = startState();
        if (!start) return false;
        event.stopPropagation();
        centre = {
          x: start.sheetRect.left + start.shape.xPct / 100 * start.sheetRect.width,
          y: start.sheetRect.top + start.shape.yPct / 100 * start.sheetRect.height,
        };
        startAngle = Math.atan2(event.clientY - centre.y, event.clientX - centre.x);
        snapshotTaken = false;
      },
      onMove: (event) => {
        const angle = Math.atan2(event.clientY - centre.y, event.clientX - centre.x);
        const changed = root.editor.updateShape(
          currentShapeId,
          { rotation: (start.shape.rotation + (angle - startAngle) * 180 / Math.PI) % 360 },
          { snapshot: !snapshotTaken },
        );
        if (changed) snapshotTaken = true;
      },
      onCancel: () => restoreShape(start),
    });
  }

  function buildLayer() {
    layerEl.replaceChildren();
    outlineEl = document.createElement('div');
    outlineEl.className = 'selection-outline';
    layerEl.appendChild(outlineEl);
    handleEls = {};
    handleNames.forEach((name) => {
      const handleEl = document.createElement('div');
      handleEl.className = `shape-handle shape-handle-${name}`;
      handleEl.style.cursor = handleCursors[name];
      layerEl.appendChild(handleEl);
      attachResize(handleEl, name);
      handleEls[name] = handleEl;
    });
    rotateEl = document.createElement('div');
    rotateEl.className = 'shape-rotate-handle';
    rotateEl.textContent = '⟳';
    layerEl.appendChild(rotateEl);
    attachRotate(rotateEl);
    deleteEl = document.createElement('div');
    deleteEl.className = 'shape-delete-btn';
    deleteEl.textContent = '×';
    deleteEl.addEventListener('pointerdown', (event) => event.stopPropagation());
    deleteEl.addEventListener('click', (event) => {
      event.stopPropagation();
      if (currentShapeId) root.editor._removeShape(currentShapeId);
    });
    layerEl.appendChild(deleteEl);
  }

  /**
   * Builds the layer inside the stage and keeps it in step with the sheet view.
   * @param {HTMLElement} stage the clipping stage that holds the sheet
   * @param {HTMLElement} sheet the sheet element
   */
  function mount(stage, sheet) {
    if (teardown) teardown();
    stageEl = stage;
    sheetEl = sheet;
    layerEl = stage.querySelector('#selection-layer');
    if (!layerEl) {
      layerEl = document.createElement('div');
      layerEl.id = 'selection-layer';
      stage.appendChild(layerEl);
    }
    layerEl.hidden = true;
    currentShapeId = null;
    buildLayer();
    const stopViewChanges = root.SheetStage.onViewChange(refresh);
    root.addEventListener('resize', refresh);
    teardown = () => {
      stopViewChanges();
      root.removeEventListener('resize', refresh);
      teardown = null;
    };
  }

  const api = { mount, showShape, hide, refresh, currentId };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SelectionLayer = api;
})(typeof window !== 'undefined' ? window : globalThis);
