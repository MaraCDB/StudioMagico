(function (root) {
  const PORTRAIT_QUERY = '(orientation: portrait)';

  function listen(target, type, handler) {
    if (target && typeof target.addEventListener === 'function') target.addEventListener(type, handler);
  }

  function listenMediaQuery(mediaQueryList, handler) {
    if (!mediaQueryList) return;
    if (typeof mediaQueryList.addEventListener === 'function') mediaQueryList.addEventListener('change', handler);
    else if (typeof mediaQueryList.addListener === 'function') mediaQueryList.addListener(handler);
  }

  /**
   * Creates the landscape fullscreen controller.
   * It uses the native Fullscreen API and falls back to a pseudo-fullscreen body class when the API is missing or rejects.
   * @param {{doc?: Document, screenObj?: Screen, matchMediaFn?: (query: string) => MediaQueryList, bodyEl?: HTMLElement}} [options]
   * @returns {{enter: (options?: {keepAcrossScreens?: boolean}) => Promise<void>, exit: () => Promise<void>, toggle: () => Promise<void>, getState: () => {active: boolean, native: boolean, pseudo: boolean, showRotateHint: boolean, keepsAcrossScreens: boolean}, dismissRotateHint: () => void, onChange: (listener: (state: object) => void) => () => void}}
   */
  function create({
    doc = root.document,
    screenObj = root.screen,
    matchMediaFn = root.matchMedia && root.matchMedia.bind(root),
    bodyEl = root.document && root.document.body,
  } = {}) {
    const listeners = new Set();
    const portraitQuery = matchMediaFn ? matchMediaFn(PORTRAIT_QUERY) : null;
    let active = false;
    let native = false;
    let hintDismissed = false;
    let keepsAcrossScreens = false;
    let lastSnapshot = '';

    function getState() {
      const portrait = Boolean(portraitQuery && portraitQuery.matches);
      return {
        active,
        native,
        pseudo: active && !native,
        showRotateHint: active && portrait && !hintDismissed,
        keepsAcrossScreens,
      };
    }

    function sync() {
      const state = getState();
      bodyEl.classList.toggle('fullscreen-active', state.active);
      bodyEl.classList.toggle('pseudo-fullscreen', state.pseudo);
      bodyEl.classList.toggle('rotate-hint-visible', state.showRotateHint);
      const snapshot = JSON.stringify(state);
      if (snapshot === lastSnapshot) return;
      lastSnapshot = snapshot;
      listeners.forEach((listener) => listener(state));
    }

    function nativeElement() {
      return doc.fullscreenElement || doc.webkitFullscreenElement;
    }

    async function requestNative() {
      const element = doc.documentElement;
      const request = element.requestFullscreen || element.webkitRequestFullscreen;
      if (!request) return false;
      try {
        await request.call(element);
        return true;
      } catch {
        return false;
      }
    }

    async function lockLandscape() {
      try {
        await screenObj.orientation.lock('landscape');
      } catch {
        return;
      }
    }

    function unlockOrientation() {
      try {
        if (screenObj && screenObj.orientation && screenObj.orientation.unlock) screenObj.orientation.unlock();
      } catch {
        return;
      }
    }

    function reset() {
      active = false;
      native = false;
      keepsAcrossScreens = false;
      unlockOrientation();
      sync();
    }

    /**
     * Enters fullscreen, natively when possible, and tries to lock the orientation to landscape.
     * With `keepAcrossScreens` it neither locks the orientation nor shows the rotate hint, and the state
     * marks the fullscreen as one to keep across screens until it ends.
     * @param {{keepAcrossScreens?: boolean}} [options]
     * @returns {Promise<void>}
     */
    async function enter({ keepAcrossScreens = false } = {}) {
      hintDismissed = keepAcrossScreens;
      native = await requestNative();
      active = true;
      keepsAcrossScreens = keepAcrossScreens;
      sync();
      if (!keepAcrossScreens) await lockLandscape();
    }

    /**
     * Leaves fullscreen and unlocks the orientation.
     * @returns {Promise<void>}
     */
    async function exit() {
      const wasNative = native;
      reset();
      if (!wasNative || !nativeElement()) return;
      const exitNative = doc.exitFullscreen || doc.webkitExitFullscreen;
      try {
        await exitNative.call(doc);
      } catch {
        return;
      }
    }

    /**
     * Enters fullscreen when inactive, leaves it when active.
     * @returns {Promise<void>}
     */
    function toggle() {
      return active ? exit() : enter();
    }

    /**
     * Hides the rotate hint until the next enter.
     */
    function dismissRotateHint() {
      hintDismissed = true;
      sync();
    }

    /**
     * Subscribes to state changes.
     * @param {(state: object) => void} listener
     * @returns {() => void} unsubscribe
     */
    function onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }

    function handleFullscreenChange() {
      if (native && !nativeElement()) reset();
      else sync();
    }

    listen(doc, 'fullscreenchange', handleFullscreenChange);
    listen(doc, 'webkitfullscreenchange', handleFullscreenChange);
    listen(screenObj && screenObj.orientation, 'change', sync);
    listenMediaQuery(portraitQuery, sync);
    sync();

    return { enter, exit, toggle, getState, dismissRotateHint, onChange };
  }

  const api = { create };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FullscreenMode = api;
})(typeof window !== 'undefined' ? window : globalThis);
