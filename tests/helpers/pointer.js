/**
 * Dispatches a synthetic pointer-like event on a target.
 * jsdom has no PointerEvent, so a MouseEvent carries the pointer properties.
 * @param {Element|Document|Window} target
 * @param {string} type
 * @param {{pointerId?: number, clientX?: number, clientY?: number, pointerType?: string, isPrimary?: boolean, button?: number, buttons?: number}} [options]
 * @returns {MouseEvent} the dispatched event
 */
function firePointer(
  target,
  type,
  {
    pointerId = 1,
    clientX = 0,
    clientY = 0,
    pointerType = 'touch',
    isPrimary = true,
    button = 0,
    buttons = type === 'pointerdown' || type === 'pointermove' ? 1 : 0,
  } = {}
) {
  const ownerWindow = target.ownerDocument ? target.ownerDocument.defaultView : target.defaultView || target;
  const EventConstructor = ownerWindow.MouseEvent;
  const event = new EventConstructor(type, { bubbles: true, cancelable: true, clientX, clientY, button, buttons });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  Object.defineProperty(event, 'isPrimary', { value: isPrimary });
  target.dispatchEvent(event);
  return event;
}

module.exports = { firePointer };
