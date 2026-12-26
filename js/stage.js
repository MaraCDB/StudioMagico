(function (root) {
  const isCommonJs = typeof module !== 'undefined' && module.exports;
  const ZoomMath = isCommonJs ? require('./zoom-math.js') : root.ZoomMath;
  const PointerDrag = isCommonJs ? require('./pointer-drag.js') : root.PointerDrag;
  const LayoutMode = isCommonJs ? require('./layout-mode.js') : root.LayoutMode;

  const mobilePadding = 16;
  const desktopPadding = 48;
  const compactFramePadding = 24;
  const desktopDockReserve = 128;
  const zoomControlsGap = 8;
  const freeSheetHeight = 600;
  const maxZoomScale = 4;
  const wheelZoomBase = 1.0015;
  const wheelLineHeight = 33;

  const fixedSheetSizes = {
    biglietto: { width: 700, height: 700 * 2 / 3 },
    striscione: { width: 900, height: 225 },
    certificato: { width: 500, height: 500 * 297 / 210 },
    segnalibro: { width: 220, height: 660 },
    invito: { width: 600, height: 600 * 210 / 297 },
  };

  const fixedPrintSizes = {
    biglietto: { widthMm: 150, heightMm: 100, pageOrientation: 'portrait' },
    striscione: { widthMm: 280, heightMm: 70, pageOrientation: 'landscape' },
    certificato: { widthMm: 200, heightMm: 200 * 297 / 210, pageOrientation: 'portrait' },
    segnalibro: { widthMm: 50, heightMm: 150, pageOrientation: 'portrait' },
    invito: { widthMm: 148, heightMm: 148 * 210 / 297, pageOrientation: 'portrait' },
  };

  const a4WidthMm = 210;
  const a4HeightMm = 297;
  const printMarginMm = 5;
  const millimetersPerCentimeter = 10;
  const cssPixelsPerMillimeter = 96 / 25.4;

  const coloringSheetSizes = {
    portrait: { width: 560, height: 560 * 297 / 210 },
    landscape: { width: 800, height: 800 * 210 / 297 },
  };

  let stageEl = null;
  let sheetEl = null;
  let indicatorEl = null;
  let sheetSize = { width: 0, height: 0 };
  let view = { scale: 1, x: 0, y: 0 };
  let fitScale = 1;
  let resizeHandler = null;
  let sizeObserver = null;
  let neutralizedDepth = 0;
  let viewBeforeNeutral = null;
  let pendingRefit = null;
  let observedSize = { width: 0, height: 0 };
  let bottomInset = 0;
  let rightInset = 0;
  let unbindStageListeners = null;
  const viewListeners = new Set();
  let pinch = null;
  let panMode = false;
  let panDrag = null;
  const touchPoints = new Map();

  function isMobile() {
    return LayoutMode.isMobile();
  }

  function applyView(nextView) {
    view = nextView;
    sheetEl.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    if (indicatorEl) {
      indicatorEl.textContent = ZoomMath.zoomPercentLabel(view.scale, fitScale);
      indicatorEl.hidden = isAtFit();
    }
    stageEl.classList.toggle('is-zoomed', !isAtFit());
    if (panMode && neutralizedDepth === 0 && isAtFit()) setPanMode(false);
    viewListeners.forEach(listener => listener());
  }

  function isAtFit() {
    return Math.abs(view.scale - fitScale) < 0.001;
  }

  /**
   * Reference size in px of the sheet for a card type.
   * @param {string} cardType
   * @param {{orientation?: string, freeSize?: {w: number, h: number}}} [options]
   * @returns {{width: number, height: number}}
   */
  function sheetReferenceSize(cardType, { orientation = 'portrait', freeSize } = {}) {
    if (cardType === 'libero') {
      const { w, h } = freeSize || { w: 15, h: 10 };
      return { width: freeSheetHeight * w / h, height: freeSheetHeight };
    }
    if (cardType === 'colora') {
      return { ...(coloringSheetSizes[orientation] || coloringSheetSizes.portrait) };
    }
    return { ...(fixedSheetSizes[cardType] || fixedSheetSizes.biglietto) };
  }

  /**
   * Real-size print layout of the sheet on an A4 page.
   * @param {string} cardType
   * @param {{orientation?: string, freeSize?: {w: number, h: number}}} [options]
   * @returns {{pageOrientation: string, widthMm: number, heightMm: number, cropMarks: boolean, scale: number}}
   */
  function printLayout(cardType, options = {}) {
    let layout;
    if (cardType === 'colora') {
      const isLandscape = options.orientation === 'landscape';
      layout = {
        pageOrientation: isLandscape ? 'landscape' : 'portrait',
        widthMm: isLandscape ? a4HeightMm : a4WidthMm,
        heightMm: isLandscape ? a4WidthMm : a4HeightMm,
        cropMarks: false,
      };
    } else if (cardType === 'libero') {
      const { w, h } = options.freeSize || { w: 15, h: 10 };
      const freeWidthMm = w * millimetersPerCentimeter;
      const freeHeightMm = h * millimetersPerCentimeter;
      const isLandscape = freeWidthMm > freeHeightMm;
      const areaWidthMm = (isLandscape ? a4HeightMm : a4WidthMm) - 2 * printMarginMm;
      const areaHeightMm = (isLandscape ? a4WidthMm : a4HeightMm) - 2 * printMarginMm;
      const shrinkFactor = Math.min(1, areaWidthMm / freeWidthMm, areaHeightMm / freeHeightMm);
      layout = {
        pageOrientation: isLandscape ? 'landscape' : 'portrait',
        widthMm: freeWidthMm * shrinkFactor,
        heightMm: freeHeightMm * shrinkFactor,
        cropMarks: true,
      };
    } else {
      layout = { ...(fixedPrintSizes[cardType] || fixedPrintSizes.biglietto), cropMarks: true };
    }
    const referenceWidth = sheetReferenceSize(cardType, options).width;
    return { ...layout, scale: layout.widthMm * cssPixelsPerMillimeter / referenceWidth };
  }

  function desktopStagePadding() {
    return LayoutMode.isCompactFrame() ? compactFramePadding : desktopPadding;
  }

  function desktopAvailableHeight() {
    const stageTop = stageEl.getBoundingClientRect().top;
    const frameEl = LayoutMode.isFramed() ? root.document.getElementById('app-frame') : null;
    if (frameEl) {
      const frameInnerBottom = frameEl.getBoundingClientRect().top + frameEl.clientTop + frameEl.clientHeight;
      return Math.max(0, frameInnerBottom - (stageTop + frameEl.scrollTop) - desktopDockReserve);
    }
    return Math.max(0, root.innerHeight - LayoutMode.frameEdge() - (stageTop + (root.scrollY || 0)) - desktopDockReserve);
  }

  /**
   * Fits the sheet inside the stage and writes the sheet transform.
   * On desktop the fit uses the stage width and the frame or viewport height left below the stage, and the stage height follows the scaled sheet;
   * on mobile the stage is flex and the fit uses both its dimensions.
   * While the sheet is neutralized the refit is postponed until the restore.
   */
  function fit() {
    if (!stageEl || !sheetEl) return;
    if (neutralizedDepth > 0) {
      pendingRefit = fit;
      return;
    }
    applyView(measureFit());
  }

  function measureFit() {
    const mobile = isMobile();
    const padding = mobile ? mobilePadding : desktopStagePadding();
    if (mobile) stageEl.style.height = '';
    const stageWidth = Math.max(0, stageEl.clientWidth - rightInset);
    const stageHeight = mobile ? Math.max(0, stageEl.clientHeight - bottomInset) : sheetSize.height + 2 * padding;
    observedSize = { width: stageEl.clientWidth, height: stageEl.clientHeight };
    if (!stageWidth || !stageHeight || !sheetSize.width || !sheetSize.height) {
      if (!mobile) stageEl.style.height = '';
      fitScale = 1;
      return { scale: 1, x: 0, y: 0 };
    }
    if (mobile) {
      fitScale = ZoomMath.computeFitScale({ width: stageWidth, height: stageHeight }, sheetSize, padding);
      return ZoomMath.centerView({ width: stageWidth, height: stageHeight }, sheetSize, fitScale);
    }
    fitScale = ZoomMath.computeFitScale({ width: stageWidth, height: desktopAvailableHeight() }, sheetSize, padding);
    const scaledStageHeight = sheetSize.height * fitScale + 2 * padding;
    stageEl.style.height = `${scaledStageHeight}px`;
    observedSize = { width: stageEl.clientWidth, height: stageEl.clientHeight };
    return ZoomMath.centerView({ width: stageWidth, height: scaledStageHeight }, sheetSize, fitScale);
  }

  function availableStage() {
    const width = Math.max(0, stageEl.clientWidth - rightInset);
    if (isMobile()) return { width, height: Math.max(0, stageEl.clientHeight - bottomInset) };
    return { width, height: sheetSize.height * fitScale + 2 * desktopStagePadding() };
  }

  function zoomControlsAllowance() {
    const controlsEl = isMobile() ? null : stageEl.querySelector('.zoom-controls');
    const controlsRect = controlsEl ? controlsEl.getBoundingClientRect() : null;
    if (!controlsRect || !controlsRect.height) return 0;
    return Math.max(0, controlsRect.bottom - stageEl.getBoundingClientRect().top + zoomControlsGap);
  }

  function canZoom() {
    if (!stageEl || !sheetEl || neutralizedDepth > 0 || !sheetSize.width || !sheetSize.height) return false;
    const stage = availableStage();
    return stage.width > 0 && stage.height > 0;
  }

  /**
   * Recomputes the fit for the current stage size and keeps the user's zoom: a stage at fit stays at fit,
   * a zoomed stage keeps its scale clamped to [fit, 4] with the pan clamped inside the stage.
   * While the sheet is neutralized the refit is postponed until the restore, unless a full fit is already waiting.
   */
  function refitKeepingZoom() {
    if (!stageEl || !sheetEl) return;
    if (neutralizedDepth > 0) {
      pendingRefit = pendingRefit || refitKeepingZoom;
      return;
    }
    if (isAtFit()) {
      fit();
      return;
    }
    const fitView = measureFit();
    if (!canZoom()) {
      applyView(fitView);
      return;
    }
    const scale = ZoomMath.clampScale(view.scale, fitScale, maxZoomScale);
    applyView(ZoomMath.clampPan({ scale, x: view.x, y: view.y }, availableStage(), sheetSize, zoomControlsAllowance()));
  }

  function handleStageResize() {
    const nextWidth = stageEl.clientWidth;
    const nextHeight = stageEl.clientHeight;
    const widthChanged = nextWidth !== observedSize.width;
    const heightChanged = nextHeight !== observedSize.height;
    if (widthChanged || (heightChanged && isMobile())) refitKeepingZoom();
  }

  function stageOffset() {
    const rect = stageEl.getBoundingClientRect();
    return { x: rect.left, y: rect.top };
  }

  function zoomTo(newScale, focal) {
    const scale = ZoomMath.clampScale(newScale, fitScale, maxZoomScale);
    applyView(ZoomMath.clampPan(ZoomMath.zoomAt(view, scale, focal), availableStage(), sheetSize, zoomControlsAllowance()));
  }

  function zoomStep(direction) {
    if (!canZoom()) return;
    const stage = availableStage();
    zoomTo(
      ZoomMath.stepScale(view.scale, direction, fitScale, maxZoomScale),
      { x: stage.width / 2, y: stage.height / 2 }
    );
  }

  /**
   * Zooms in one step (x1.25) around the stage center.
   */
  function zoomIn() {
    zoomStep(1);
  }

  /**
   * Zooms out one step (/1.25) around the stage center, never below the fit scale.
   */
  function zoomOut() {
    zoomStep(-1);
  }

  /**
   * Returns the sheet to the fit scale, centered.
   */
  function resetToFit() {
    fit();
  }

  /**
   * Sets the height at the bottom of the stage that the mobile fit must leave free; refits when at fit, otherwise keeps the zoom.
   * @param {number} px
   */
  function setBottomInset(px) {
    bottomInset = Math.max(0, Number(px) || 0);
    refitKeepingZoom();
  }

  /**
   * Sets the width at the right of the stage that the fit must leave free (side panel column in phone landscape and on desktop); refits when at fit, otherwise keeps the zoom.
   * @param {number} px
   */
  function setRightInset(px) {
    rightInset = Math.max(0, Number(px) || 0);
    refitKeepingZoom();
  }

  function setPanMode(enabled) {
    panMode = enabled;
    if (!enabled) endPan();
    if (!stageEl) return;
    stageEl.classList.toggle('pan-mode', enabled);
    stageEl.querySelectorAll('[data-zoom-action="pan"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(enabled));
    });
  }

  function togglePanMode() {
    if (!panMode && (!canZoom() || isAtFit())) return;
    setPanMode(!panMode);
  }

  function isHandGesture(event) {
    return panMode && !event.target.closest('.zoom-controls');
  }

  function startPan(event) {
    panDrag = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
    stageEl.classList.add('is-panning');
    if (typeof stageEl.setPointerCapture === 'function') {
      try {
        stageEl.setPointerCapture(event.pointerId);
      } catch {}
    }
  }

  function endPan() {
    if (!panDrag) return;
    const { pointerId } = panDrag;
    panDrag = null;
    if (!stageEl) return;
    stageEl.classList.remove('is-panning');
    if (typeof stageEl.releasePointerCapture === 'function') {
      try {
        stageEl.releasePointerCapture(pointerId);
      } catch {}
    }
  }

  function panBy(deltaX, deltaY) {
    if (!canZoom()) return;
    applyView(ZoomMath.clampPan(
      { scale: view.scale, x: view.x + deltaX, y: view.y + deltaY },
      availableStage(),
      sheetSize,
      zoomControlsAllowance()
    ));
  }

  function localTouchPoint(pointerId, offset) {
    const point = touchPoints.get(pointerId);
    return { x: point.x - offset.x, y: point.y - offset.y };
  }

  function handlePointerDown(event) {
    const handGesture = isHandGesture(event) && event.button === 0;
    if (handGesture) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (event.pointerType !== 'touch') {
      if (handGesture && event.isPrimary && !panDrag) startPan(event);
      return;
    }
    touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touchPoints.size === 1 && handGesture && !panDrag) startPan(event);
    if (touchPoints.size !== 2) return;
    endPan();
    PointerDrag.cancelActive();
    PointerDrag.setSuspended(true);
    if (!canZoom()) return;
    const offset = stageOffset();
    const pointerIds = [...touchPoints.keys()];
    pinch = {
      pointerIds,
      offset,
      startView: view,
      startPoints: pointerIds.map((pointerId) => localTouchPoint(pointerId, offset)),
    };
  }

  function handlePointerMove(event) {
    if (panDrag && event.pointerId === panDrag.pointerId) {
      const deltaX = event.clientX - panDrag.lastX;
      const deltaY = event.clientY - panDrag.lastY;
      panDrag.lastX = event.clientX;
      panDrag.lastY = event.clientY;
      panBy(deltaX, deltaY);
    }
    if (!touchPoints.has(event.pointerId)) return;
    touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!pinch || !pinch.pointerIds.includes(event.pointerId) || !canZoom()) return;
    const currentPoints = pinch.pointerIds.map((pointerId) => localTouchPoint(pointerId, pinch.offset));
    const pinchedView = ZoomMath.pinchView(pinch.startView, pinch.startPoints, currentPoints, {
      minScale: fitScale,
      maxScale: maxZoomScale,
    });
    applyView(ZoomMath.clampPan(pinchedView, availableStage(), sheetSize, zoomControlsAllowance()));
  }

  function handlePointerEnd(event) {
    if (panDrag && event.pointerId === panDrag.pointerId) endPan();
    if (!touchPoints.delete(event.pointerId)) return;
    if (pinch && pinch.pointerIds.includes(event.pointerId)) pinch = null;
    if (touchPoints.size === 0) PointerDrag.setSuspended(false);
  }

  function panWithWheel(event) {
    if (!canZoom() || isAtFit()) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? wheelLineHeight : 1;
    const sideways = event.shiftKey && event.deltaX === 0;
    const deltaX = (sideways ? event.deltaY : event.deltaX) * unit;
    const deltaY = (sideways ? 0 : event.deltaY) * unit;
    panBy(-deltaX, -deltaY);
  }

  function handleWheel(event) {
    if (!event.ctrlKey) {
      panWithWheel(event);
      return;
    }
    event.preventDefault();
    if (!canZoom()) return;
    const deltaPixels = event.deltaMode === 1 ? event.deltaY * wheelLineHeight : event.deltaY;
    const offset = stageOffset();
    zoomTo(
      view.scale * Math.pow(wheelZoomBase, -deltaPixels),
      { x: event.clientX - offset.x, y: event.clientY - offset.y }
    );
  }

  function handleControlClick(event) {
    const control = event.target.closest && event.target.closest('[data-zoom-action]');
    if (!control) return;
    const zoomActions = { in: zoomIn, out: zoomOut, fit: resetToFit, pan: togglePanMode };
    const action = zoomActions[control.dataset.zoomAction];
    if (action) action();
  }

  function hideFromTools(event) {
    if (!isHandGesture(event)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function bindStageListeners() {
    const boundStageEl = stageEl;
    const bindings = [
      [boundStageEl, 'mousedown', hideFromTools, true],
      [boundStageEl, 'click', hideFromTools, true],
      [boundStageEl, 'dblclick', hideFromTools, true],
      [boundStageEl, 'pointerdown', handlePointerDown, true],
      [boundStageEl, 'pointermove', handlePointerMove, true],
      [root, 'pointerup', handlePointerEnd, true],
      [root, 'pointercancel', handlePointerEnd, true],
      [boundStageEl, 'wheel', handleWheel, { passive: false }],
      [boundStageEl, 'click', handleControlClick, false],
    ];
    bindings.forEach(([target, type, handler, options]) => target.addEventListener(type, handler, options));
    unbindStageListeners = () => {
      bindings.forEach(([target, type, handler, options]) => target.removeEventListener(type, handler, options));
    };
  }

  /**
   * Binds the stage and the sheet; safe to call again with new elements.
   * @param {{stageEl: HTMLElement, sheetEl: HTMLElement, indicatorEl?: HTMLElement|null}} elements
   */
  function mount(elements) {
    if (resizeHandler) {
      root.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
    }
    if (sizeObserver) {
      sizeObserver.disconnect();
      sizeObserver = null;
    }
    if (unbindStageListeners) {
      unbindStageListeners();
      unbindStageListeners = null;
    }
    if (touchPoints.size > 0) PointerDrag.setSuspended(false);
    touchPoints.clear();
    pinch = null;
    setPanMode(false);
    stageEl = elements.stageEl;
    sheetEl = elements.sheetEl;
    indicatorEl = elements.indicatorEl || stageEl.querySelector('.zoom-indicator');
    stageEl.style.position = 'relative';
    sheetEl.style.position = 'absolute';
    sheetEl.style.left = '0';
    sheetEl.style.top = '0';
    sheetEl.style.transformOrigin = '0 0';
    setPanMode(false);
    resizeHandler = refitKeepingZoom;
    root.addEventListener('resize', resizeHandler);
    bindStageListeners();
    if (typeof root.ResizeObserver === 'function') {
      sizeObserver = new root.ResizeObserver(handleStageResize);
      sizeObserver.observe(stageEl);
    }
  }

  /**
   * Sets the sheet size in px and refits it.
   * @param {{width: number, height: number}} size
   */
  function setSheetSize(size) {
    sheetSize = { width: size.width, height: size.height };
    sheetEl.style.width = `${sheetSize.width}px`;
    sheetEl.style.height = `${sheetSize.height}px`;
    fit();
  }

  /**
   * @returns {{scale: number, x: number, y: number}}
   */
  function getView() {
    return { ...view };
  }

  /**
   * Registers a callback run after every change of the sheet view (zoom, pan, fit, refit).
   * @param {() => void} callback
   * @returns {() => void} removes the callback
   */
  function onViewChange(callback) {
    viewListeners.add(callback);
    return () => viewListeners.delete(callback);
  }

  /**
   * Space the stage gives up to panels docked at its bottom and right edge.
   * @returns {{bottom: number, right: number}}
   */
  function getInsets() {
    return { bottom: bottomInset, right: rightInset };
  }

  /**
   * @returns {number}
   */
  function getFitScale() {
    return fitScale;
  }

  /**
   * Resets the sheet to scale 1 at the origin with the stage overflow visible.
   * @returns {() => void} restores the previous overflow and view, then runs the refit asked for in the meantime
   */
  function neutralize() {
    if (neutralizedDepth === 0) viewBeforeNeutral = { view, fitScale };
    const previousOverflow = stageEl.style.overflow;
    stageEl.style.overflow = 'visible';
    neutralizedDepth += 1;
    applyView({ scale: 1, x: 0, y: 0 });
    let restored = false;
    return function restore() {
      if (restored) return;
      restored = true;
      stageEl.style.overflow = previousOverflow;
      neutralizedDepth -= 1;
      if (neutralizedDepth > 0) return;
      const refit = pendingRefit;
      pendingRefit = null;
      fitScale = viewBeforeNeutral.fitScale;
      if (!refit) {
        applyView(viewBeforeNeutral.view);
        return;
      }
      view = viewBeforeNeutral.view;
      refit();
    };
  }

  /**
   * Runs fn with the sheet at scale 1 and always restores the previous transform.
   * @template T
   * @param {() => Promise<T>|T} fn
   * @returns {Promise<T>}
   */
  async function withNeutralTransform(fn) {
    const restore = neutralize();
    try {
      return await fn();
    } finally {
      restore();
    }
  }

  /**
   * Unscaled layout size of an element.
   * @param {HTMLElement} el
   * @returns {{width: number, height: number}}
   */
  function layoutSize(el) {
    return { width: el.offsetWidth, height: el.offsetHeight };
  }

  const api = {
    sheetReferenceSize,
    printLayout,
    mount,
    setSheetSize,
    fit,
    refitKeepingZoom,
    getView,
    getFitScale,
    onViewChange,
    getInsets,
    isAtFit,
    zoomIn,
    zoomOut,
    resetToFit,
    setBottomInset,
    setRightInset,
    neutralize,
    withNeutralTransform,
    layoutSize,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SheetStage = api;
})(typeof window !== 'undefined' ? window : globalThis);
