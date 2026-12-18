const { loadApp } = require('./helpers/load-app');

const mobileViewport = { width: 390, height: 844 };

function boot() {
  const app = loadApp(mobileViewport);
  app.window.scrollTo = () => {};
  return app;
}

function openChoiceDialog(window, { onDismiss = jest.fn(), onStay = jest.fn(), onLeave = jest.fn() } = {}) {
  window.editor._showChoiceDialog(
    'Vuoi uscire?',
    [
      { label: 'Resta', className: 'confirm-btn-no', onSelect: onStay },
      { label: 'Esci', className: 'confirm-btn-yes', onSelect: onLeave },
    ],
    onDismiss
  );
  return { onDismiss, onStay, onLeave };
}

function dialogButtons(document) {
  return [...document.querySelectorAll('#confirm-dialog .confirm-btn')];
}

function pressKey(window, target, init) {
  const event = new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe('choice dialog keyboard and focus', () => {
  test('focuses the first button on open', () => {
    const { window, document } = boot();
    openChoiceDialog(window);
    expect(document.activeElement.textContent).toBe('Resta');
  });

  test('escape closes and calls onDismiss', () => {
    const { window, document } = boot();
    const { onDismiss, onStay, onLeave } = openChoiceDialog(window);
    pressKey(window, document.activeElement, { key: 'Escape' });
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('confirm-overlay')).toBeNull();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onStay).not.toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('escape does not reach document listeners', () => {
    const { window, document } = boot();
    const documentSpy = jest.fn();
    document.addEventListener('keydown', documentSpy);
    openChoiceDialog(window);
    pressKey(window, document.activeElement, { key: 'Escape' });
    expect(documentSpy).not.toHaveBeenCalled();
  });

  test('tab wraps inside the dialog', () => {
    const { window, document } = boot();
    openChoiceDialog(window);
    const [first, last] = dialogButtons(document);

    last.focus();
    const forward = pressKey(window, last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    expect(forward.defaultPrevented).toBe(true);

    const backward = pressKey(window, first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    expect(backward.defaultPrevented).toBe(true);
  });

  test('focus returns to the opener on close', () => {
    const { window, document } = boot();
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    openChoiceDialog(window);
    dialogButtons(document).find((button) => button.textContent === 'Resta').click();
    expect(document.activeElement).toBe(opener);
  });

  test('close survives a removed opener', () => {
    const { window, document } = boot();
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const focusSpy = jest.spyOn(opener, 'focus');
    openChoiceDialog(window);
    opener.remove();
    expect(() => pressKey(window, document.activeElement, { key: 'Escape' })).not.toThrow();
    expect(focusSpy).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(opener);
  });

  test('dialog is named by its message', () => {
    const { window, document } = boot();
    openChoiceDialog(window);
    const message = document.querySelector('#confirm-dialog .confirm-message');
    const dialog = document.getElementById('confirm-dialog');
    expect(message.id).toBe('confirm-message');
    expect(dialog.getAttribute('aria-labelledby')).toBe('confirm-message');
    expect(dialog.hasAttribute('aria-describedby')).toBe(false);
  });

  test('confirm dialog keeps no/yes order and calls onYes', () => {
    const { window, document } = boot();
    const onYes = jest.fn();
    window.editor._showConfirmDialog('Eliminare?', 'Sì', 'No', onYes);
    const buttons = dialogButtons(document);
    expect(buttons.map((button) => button.textContent)).toEqual(['No', 'Sì']);
    expect(buttons[0].classList.contains('confirm-btn-no')).toBe(true);
    expect(buttons[1].classList.contains('confirm-btn-yes')).toBe(true);

    pressKey(window, document.activeElement, { key: 'Escape' });
    expect(onYes).not.toHaveBeenCalled();
    expect(document.getElementById('confirm-dialog')).toBeNull();

    window.editor._showConfirmDialog('Eliminare?', 'Sì', 'No', onYes);
    dialogButtons(document)[1].click();
    expect(onYes).toHaveBeenCalledTimes(1);
  });
});
