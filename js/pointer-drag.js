(function (root) {
  let activeGesture = null;
  let suspended = false;

  function releaseGesture(gesture) {
    root.removeEventListener('pointermove', gesture.onPointerMove);
    root.removeEventListener('pointerup', gesture.onPointerUp);
    root.removeEventListener('pointercancel', gesture.onPointerCancel);
    root.removeEventListener('lostpointercapture', gesture.onPointerCancel);
    if (typeof gesture.target.releasePointerCapture === 'function') {
      try {
        gesture.target.releasePointerCapture(gesture.pointerId);
      } catch {}
    }
    if (activeGesture === gesture) activeGesture = null;
  }

  /**
   * Starts listening for single-pointer drags on an element.
   * Only the primary pointer with the main button starts a gesture; move, up and cancel
   * are tracked on window and filtered by pointerId.
   * @param {Element} target
   * @param {{
   *   onStart?: (event: PointerEvent) => (false|void),
   *   onMove?: (event: PointerEvent, delta: {dx: number, dy: number}) => void,
   *   onEnd?: (event: PointerEvent) => void,
   *   onCancel?: () => void
   * }} handlers onStart returning false skips the gesture without preventDefault
   * @returns {() => void} detach function
   */
  function attach(target, handlers) {
    const onPointerDown = (event) => {
      if (suspended || activeGesture || !event.isPrimary || event.button !== 0) return;
      if (handlers.onStart && handlers.onStart(event) === false) return;
      event.preventDefault();

      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;
      const gesture = { target, pointerId, handlers };

      gesture.onPointerMove = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        if (moveEvent.buttons === 0) {
          gesture.onPointerCancel(moveEvent);
          return;
        }
        if (!handlers.onMove) return;
        handlers.onMove(moveEvent, { dx: moveEvent.clientX - startX, dy: moveEvent.clientY - startY });
      };
      gesture.onPointerUp = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        releaseGesture(gesture);
        if (handlers.onEnd) handlers.onEnd(upEvent);
      };
      gesture.onPointerCancel = (cancelEvent) => {
        if (cancelEvent.pointerId !== pointerId) return;
        releaseGesture(gesture);
        if (handlers.onCancel) handlers.onCancel();
      };

      activeGesture = gesture;
      root.addEventListener('pointermove', gesture.onPointerMove);
      root.addEventListener('pointerup', gesture.onPointerUp);
      root.addEventListener('pointercancel', gesture.onPointerCancel);
      root.addEventListener('lostpointercapture', gesture.onPointerCancel);
      if (typeof target.setPointerCapture === 'function') {
        try {
          target.setPointerCapture(pointerId);
        } catch {}
      }
    };

    target.addEventListener('pointerdown', onPointerDown);
    return () => target.removeEventListener('pointerdown', onPointerDown);
  }

  /**
   * Cancels the running gesture: calls its onCancel and releases the pointer.
   */
  function cancelActive() {
    if (!activeGesture) return;
    const gesture = activeGesture;
    releaseGesture(gesture);
    if (gesture.handlers.onCancel) gesture.handlers.onCancel();
  }

  /**
   * While suspended, new pointerdown events are ignored. A running gesture is not affected.
   * @param {boolean} flag
   */
  function setSuspended(flag) {
    suspended = Boolean(flag);
  }

  /**
   * @returns {boolean} true while a gesture is running
   */
  function isActive() {
    return activeGesture !== null;
  }

  const api = { attach, cancelActive, setSuspended, isActive };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PointerDrag = api;
})(typeof window !== 'undefined' ? window : globalThis);
