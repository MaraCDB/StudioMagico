(function (root) {
  let activeGesture = null;
  let suspended = false;

  function releaseGesture(gesture) {
    root.removeEventListener('pointermove', gesture.onPointerMove);
    root.removeEventListener('pointerup', gesture.onPointerUp);
    root.removeEventListener('pointercancel', gesture.onPointerCancel);
    root.removeEventListener('lostpointercapture', gesture.onLostPointerCapture);
    if (typeof gesture.target.releasePointerCapture === 'function') {
      try {
        gesture.target.releasePointerCapture(gesture.pointerId);
      } catch {}
    }
    if (activeGesture === gesture) activeGesture = null;
  }

  function abortGesture(gesture) {
    releaseGesture(gesture);
    if (!gesture.waiting && gesture.handlers.onCancel) gesture.handlers.onCancel();
  }

  function capturePointer(gesture) {
    if (typeof gesture.target.setPointerCapture !== 'function') return;
    try {
      gesture.target.setPointerCapture(gesture.pointerId);
    } catch {}
  }

  /**
   * Starts listening for single-pointer drags on an element.
   * Only the primary pointer with the main button starts a gesture; move, up and cancel
   * are tracked on window and filtered by pointerId.
   * @param {Element} target
   * @param {{
   *   shouldStart?: (event: PointerEvent, delta: {dx: number, dy: number}) => boolean,
   *   onStart?: (event: PointerEvent) => (false|void),
   *   onMove?: (event: PointerEvent, delta: {dx: number, dy: number}) => void,
   *   onEnd?: (event: PointerEvent, delta: {dx: number, dy: number}) => void,
   *   onCancel?: () => void
   * }} handlers onStart returning false skips the gesture without preventDefault.
   * With shouldStart, pointerdown neither calls onStart nor prevents the default: the first move
   * that satisfies it passes that move event to onStart, then captures the pointer and calls onMove.
   * A gesture that ends before then calls no handler.
   * @returns {() => void} detach function
   */
  function attach(target, handlers) {
    const onPointerDown = (event) => {
      if (suspended || activeGesture || !event.isPrimary || event.button !== 0) return;
      if (!handlers.shouldStart) {
        if (handlers.onStart && handlers.onStart(event) === false) return;
        event.preventDefault();
      }

      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;
      const gesture = { target, pointerId, handlers, waiting: Boolean(handlers.shouldStart) };
      const deltaTo = ({ clientX, clientY }) => ({ dx: clientX - startX, dy: clientY - startY });

      gesture.onPointerMove = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        if (moveEvent.buttons === 0) {
          gesture.onPointerCancel(moveEvent);
          return;
        }
        const delta = deltaTo(moveEvent);
        if (gesture.waiting) {
          if (!handlers.shouldStart(moveEvent, delta)) return;
          gesture.waiting = false;
          if (handlers.onStart && handlers.onStart(moveEvent) === false) releaseGesture(gesture);
          if (activeGesture !== gesture) return;
          capturePointer(gesture);
        }
        if (handlers.onMove) handlers.onMove(moveEvent, delta);
      };
      gesture.onPointerUp = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        releaseGesture(gesture);
        if (!gesture.waiting && handlers.onEnd) handlers.onEnd(upEvent, deltaTo(upEvent));
      };
      gesture.onPointerCancel = (cancelEvent) => {
        if (cancelEvent.pointerId !== pointerId) return;
        abortGesture(gesture);
      };
      gesture.onLostPointerCapture = (lostEvent) => {
        const lost = lostEvent.target;
        const fromDescendant =
          handlers.shouldStart && lost !== target && lost instanceof root.Node && target.contains(lost);
        if (!fromDescendant) gesture.onPointerCancel(lostEvent);
      };

      activeGesture = gesture;
      root.addEventListener('pointermove', gesture.onPointerMove);
      root.addEventListener('pointerup', gesture.onPointerUp);
      root.addEventListener('pointercancel', gesture.onPointerCancel);
      root.addEventListener('lostpointercapture', gesture.onLostPointerCapture);
      if (!gesture.waiting) capturePointer(gesture);
    };

    target.addEventListener('pointerdown', onPointerDown);
    return () => target.removeEventListener('pointerdown', onPointerDown);
  }

  /**
   * Cancels the running gesture: calls its onCancel and releases the pointer.
   * A gesture still waiting for its start condition is dropped without calling any handler.
   */
  function cancelActive() {
    if (activeGesture) abortGesture(activeGesture);
  }

  /**
   * While suspended, new pointerdown events are ignored. A running gesture is not affected.
   * @param {boolean} flag
   */
  function setSuspended(flag) {
    suspended = Boolean(flag);
  }

  /**
   * @returns {boolean} true while a gesture is running or waiting for its start condition
   */
  function isActive() {
    return activeGesture !== null;
  }

  const api = { attach, cancelActive, setSuspended, isActive };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PointerDrag = api;
})(typeof window !== 'undefined' ? window : globalThis);
