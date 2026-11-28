(function (root) {
  const doubleTapWindowMs = 350;
  const tapMoveTolerancePx = 3;

  /**
   * Creates a tracker that reports whether a tap completes a double tap on the same element.
   * @returns {{register: (element: Element) => boolean, reset: () => void}}
   */
  function createTapTracker() {
    let lastTap = { element: null, time: 0 };

    function reset() {
      lastTap = { element: null, time: 0 };
    }

    function register(element) {
      const now = Date.now();
      const isDoubleTap = lastTap.element === element && now - lastTap.time <= doubleTapWindowMs;
      if (isDoubleTap) reset();
      else lastTap = { element, time: now };
      return isDoubleTap;
    }

    return { register, reset };
  }

  /**
   * Runs the handler on a double tap or a native double click on the element, once per gesture.
   * A press that moved more than the tap tolerance is a drag and never counts as a tap.
   * @param {Element} element
   * @param {(event: Event) => void} handler
   */
  function onDoubleTap(element, handler) {
    const tracker = createTapTracker();
    let pressStart = null;
    let handledAt = -Infinity;

    function run(event) {
      tracker.reset();
      handledAt = Date.now();
      handler(event);
    }

    function onPointerDown(event) {
      pressStart = { x: event.clientX, y: event.clientY };
    }

    function onClick(event) {
      const wasDrag = pressStart !== null
        && Math.hypot(event.clientX - pressStart.x, event.clientY - pressStart.y) > tapMoveTolerancePx;
      pressStart = null;
      if (wasDrag) {
        tracker.reset();
        return;
      }
      if (tracker.register(element)) run(event);
    }

    function onDoubleClick(event) {
      if (Date.now() - handledAt <= doubleTapWindowMs) return;
      run(event);
    }

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('click', onClick);
    element.addEventListener('dblclick', onDoubleClick);
  }

  const api = { createTapTracker, onDoubleTap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DoubleTap = api;
})(typeof window !== 'undefined' ? window : globalThis);
