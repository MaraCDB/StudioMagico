(function (root) {
  const ZoomMath = (typeof module !== 'undefined' && module.exports) ? require('./zoom-math.js') : root.ZoomMath;

  const mobileQuery = '(max-width: 760px), (orientation: landscape) and (max-height: 500px)';
  const mobilePadding = 16;
  const desktopPadding = 48;
  const desktopBottomMargin = 24;
  const desktopMinimumHeight = 320;
  const freeSheetHeight = 600;

  const fixedSheetSizes = {
    biglietto: { width: 700, height: 700 * 2 / 3 },
    striscione: { width: 900, height: 225 },
    certificato: { width: 500, height: 500 * 4 / 3 },
    segnalibro: { width: 220, height: 660 },
    invito: { width: 600, height: 600 * 210 / 297 },
  };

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

  function isMobile() {
    return typeof root.matchMedia === 'function' && root.matchMedia(mobileQuery).matches;
  }

  function applyView(nextView) {
    view = nextView;
    sheetEl.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    if (indicatorEl) {
      indicatorEl.textContent = `${Math.round(view.scale * 100)}%`;
      indicatorEl.hidden = isAtFit();
    }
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
   * Fits the sheet inside the stage and writes the sheet transform.
   * On desktop the stage height follows the scaled sheet; on mobile the stage is flex and keeps its own height.
   */
  function fit() {
    if (!stageEl || !sheetEl) return;
    const mobile = isMobile();
    const padding = mobile ? mobilePadding : desktopPadding;
    const stageWidth = stageEl.clientWidth;
    let stageHeight;
    if (mobile) {
      stageEl.style.height = '';
      stageHeight = stageEl.clientHeight;
    } else {
      const top = stageEl.getBoundingClientRect().top;
      stageHeight = Math.max(desktopMinimumHeight, root.innerHeight - top - desktopBottomMargin);
    }
    if (!stageWidth || !stageHeight || !sheetSize.width || !sheetSize.height) {
      fitScale = 1;
      applyView({ scale: 1, x: 0, y: 0 });
      return;
    }
    fitScale = ZoomMath.computeFitScale({ width: stageWidth, height: stageHeight }, sheetSize, padding);
    if (!mobile) {
      stageHeight = sheetSize.height * fitScale + 2 * padding;
      stageEl.style.height = `${stageHeight}px`;
    }
    applyView(ZoomMath.centerView({ width: stageWidth, height: stageHeight }, sheetSize, fitScale));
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
    stageEl = elements.stageEl;
    sheetEl = elements.sheetEl;
    indicatorEl = elements.indicatorEl || null;
    stageEl.style.position = 'relative';
    sheetEl.style.position = 'absolute';
    sheetEl.style.left = '0';
    sheetEl.style.top = '0';
    sheetEl.style.transformOrigin = '0 0';
    resizeHandler = fit;
    root.addEventListener('resize', resizeHandler);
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
   * @returns {number}
   */
  function getFitScale() {
    return fitScale;
  }

  /**
   * Resets the sheet to scale 1 at the origin with the stage overflow visible.
   * @returns {() => void} restores the previous transform and overflow
   */
  function neutralize() {
    const previousView = view;
    const previousFitScale = fitScale;
    const previousOverflow = stageEl.style.overflow;
    stageEl.style.overflow = 'visible';
    applyView({ scale: 1, x: 0, y: 0 });
    return function restore() {
      stageEl.style.overflow = previousOverflow;
      fitScale = previousFitScale;
      applyView(previousView);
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
    mount,
    setSheetSize,
    fit,
    getView,
    getFitScale,
    isAtFit,
    neutralize,
    withNeutralTransform,
    layoutSize,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SheetStage = api;
})(typeof window !== 'undefined' ? window : globalThis);
