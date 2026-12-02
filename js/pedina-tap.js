(function (root) {
  const defaultSwingDelayMs = 450;
  const swingingClass = 'is-swinging';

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
   * @param {HTMLElement} button The pedina button.
   * @param {() => void} onOpen Called when the path should open.
   * @param {{delayMs?: number, prefersReducedMotion?: () => boolean}} [options]
   * @returns {void}
   */
  function bind(button, onOpen, options = {}) {
    const delayMs = options.delayMs ?? defaultSwingDelayMs;
    const prefersReducedMotion = options.prefersReducedMotion ?? readPrefersReducedMotion;
    let isSwinging = false;

    button.addEventListener('click', () => {
      if (isSwinging) return;
      if (prefersReducedMotion()) {
        onOpen();
        return;
      }
      isSwinging = true;
      button.classList.add(swingingClass);
      setTimeout(() => {
        isSwinging = false;
        button.classList.remove(swingingClass);
        onOpen();
      }, delayMs);
    });
  }

  const api = { bind };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PedinaTap = api;
})(typeof window !== 'undefined' ? window : globalThis);
