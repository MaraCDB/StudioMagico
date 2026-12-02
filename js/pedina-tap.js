(function (root) {
  const defaultSwingDelayMs = 450;
  const swingingClass = 'is-swinging';
  let isOpenPending = false;

  function readPrefersReducedMotion() {
    try {
      return Boolean(root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  /**
   * Makes a home pedina answer a tap with one short swing before its path opens.
   * With reduced motion the path opens at once and no swing class is added.
   * Only one open can be pending on the page: taps on any pedina are ignored meanwhile.
   * @param {HTMLElement} button The pedina button.
   * @param {() => void} onOpen Called when the path should open.
   * @param {{delayMs?: number, prefersReducedMotion?: () => boolean}} [options]
   * @returns {void}
   */
  function bind(button, onOpen, options = {}) {
    const delayMs = options.delayMs ?? defaultSwingDelayMs;
    const prefersReducedMotion = options.prefersReducedMotion ?? readPrefersReducedMotion;

    button.addEventListener('click', () => {
      if (isOpenPending) return;
      if (prefersReducedMotion()) {
        onOpen();
        return;
      }
      isOpenPending = true;
      button.classList.add(swingingClass);
      setTimeout(() => {
        isOpenPending = false;
        button.classList.remove(swingingClass);
        onOpen();
      }, delayMs);
    });
  }

  /**
   * Tells whether a pedina swing is running and its path is about to open.
   * @returns {boolean}
   */
  function hasPendingOpen() {
    return isOpenPending;
  }

  const api = { bind, hasPendingOpen };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PedinaTap = api;
})(typeof window !== 'undefined' ? window : globalThis);
