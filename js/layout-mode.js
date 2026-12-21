(function (root) {
  const MOBILE_QUERY = '(max-width: 760px), (orientation: landscape) and (max-height: 500px)';
  const MOBILE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 500px)';
  const FRAME_QUERY = '(min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)';
  const COMPACT_FRAME_QUERY =
    '(min-width: 1200px) and (min-height: 501px) and (max-height: 820px) and (hover: hover) and (pointer: fine)';

  function matches(query) {
    return typeof root.matchMedia === 'function' && root.matchMedia(query).matches;
  }

  /**
   * Whether the viewport uses the mobile layout.
   * @returns {boolean}
   */
  function isMobile() {
    return matches(MOBILE_QUERY);
  }

  /**
   * Whether the viewport is a phone held sideways.
   * @returns {boolean}
   */
  function isMobileLandscape() {
    return matches(MOBILE_LANDSCAPE_QUERY);
  }

  /**
   * Whether the viewport shows the app inside the wooden frame.
   * @returns {boolean}
   */
  function isFramed() {
    return matches(FRAME_QUERY);
  }

  /**
   * Width in pixels of the fixed frame edge around the page, 0 when the edge is not drawn.
   * @returns {number}
   */
  function frameEdge() {
    return parseFloat(root.getComputedStyle(root.document.body).getPropertyValue('--frame-edge')) || 0;
  }

  /**
   * Whether the viewport shows the frame in its short-screen variant.
   * @returns {boolean}
   */
  function isCompactFrame() {
    return matches(COMPACT_FRAME_QUERY);
  }

  /**
   * Scrolls the window and the app frame back to the top.
   * @param {'auto' | 'smooth'} [behavior='auto']
   */
  function scrollToTop(behavior = 'auto') {
    root.scrollTo({ top: 0, behavior });
    const frame = root.document && root.document.getElementById('app-frame');
    if (!frame) return;
    if (typeof frame.scrollTo === 'function') frame.scrollTo({ top: 0, behavior });
    else frame.scrollTop = 0;
  }

  /**
   * Current layout mode.
   * @returns {'desktop' | 'mobile' | 'mobile-landscape'}
   */
  function getMode() {
    if (isMobileLandscape()) return 'mobile-landscape';
    return isMobile() ? 'mobile' : 'desktop';
  }

  function listen(mediaQueryList, handler) {
    if (typeof mediaQueryList.addEventListener === 'function') {
      mediaQueryList.addEventListener('change', handler);
      return () => mediaQueryList.removeEventListener('change', handler);
    }
    if (typeof mediaQueryList.addListener === 'function') {
      mediaQueryList.addListener(handler);
      return () => mediaQueryList.removeListener(handler);
    }
    return () => {};
  }

  /**
   * Calls the listener whenever the layout mode changes.
   * @param {(mode: 'desktop' | 'mobile' | 'mobile-landscape') => void} listener
   * @returns {() => void} unsubscribe function
   */
  function onChange(listener) {
    if (typeof root.matchMedia !== 'function') return () => {};
    let currentMode = getMode();
    const handleChange = () => {
      const nextMode = getMode();
      if (nextMode === currentMode) return;
      currentMode = nextMode;
      listener(nextMode);
    };
    const stopMobile = listen(root.matchMedia(MOBILE_QUERY), handleChange);
    const stopLandscape = listen(root.matchMedia(MOBILE_LANDSCAPE_QUERY), handleChange);
    return () => {
      stopMobile();
      stopLandscape();
    };
  }

  const api = {
    MOBILE_QUERY,
    MOBILE_LANDSCAPE_QUERY,
    FRAME_QUERY,
    COMPACT_FRAME_QUERY,
    isMobile,
    isMobileLandscape,
    isFramed,
    frameEdge,
    isCompactFrame,
    scrollToTop,
    getMode,
    onChange,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LayoutMode = api;
})(typeof window !== 'undefined' ? window : globalThis);
