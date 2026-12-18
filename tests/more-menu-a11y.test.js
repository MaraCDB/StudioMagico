const { loadApp } = require('./helpers/load-app');

function openEditor() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

function menuButtons(document) {
  return [...document.querySelectorAll('#more-menu-items button')];
}

function availableItems(document) {
  return [...document.querySelectorAll('#more-menu-items [role="menuitem"]')]
    .filter((item) => !item.disabled && !item.closest('[hidden]'));
}

function pressKey(window, target, key) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('overflow menu accessibility', () => {
  test('menu container is role menu', () => {
    const { document } = openEditor();
    expect(document.getElementById('more-menu-items').getAttribute('role')).toBe('menu');
  });

  test('every action button is a menuitem', () => {
    const { document } = openEditor();
    const menuItems = document.getElementById('more-menu-items');
    const buttons = menuButtons(document);
    expect(buttons.length).toBeGreaterThan(0);
    buttons.forEach((button) => expect(button.getAttribute('role')).toBe('menuitem'));
    expect(menuItems.querySelector('.more-menu-separator').getAttribute('role')).toBe('separator');
    menuButtons(document).forEach((button) => {
      const wrapper = button.parentElement;
      if (wrapper !== menuItems) expect(wrapper.getAttribute('role')).toBe('none');
    });
  });

  test('opening focuses the first available item', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    expect(document.activeElement).toBe(availableItems(document)[0]);
  });

  test('arrow keys move and wrap', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    const items = availableItems(document);
    const first = items[0];
    const last = items[items.length - 1];

    last.focus();
    expect(pressKey(window, last, 'ArrowDown').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);

    pressKey(window, first, 'ArrowUp');
    expect(document.activeElement).toBe(last);

    pressKey(window, last, 'Home');
    expect(document.activeElement).toBe(first);

    pressKey(window, first, 'End');
    expect(document.activeElement).toBe(last);

    pressKey(window, last, 'ArrowUp');
    expect(document.activeElement).toBe(items[items.length - 2]);
  });

  test('arrow keys skip hidden and disabled items', () => {
    const { window, document } = openEditor();
    const buttons = menuButtons(document);
    const hiddenButton = buttons[1];
    const disabledButton = buttons[2];
    hiddenButton.parentElement.hidden = true;
    disabledButton.disabled = true;

    window.MobileShell.openMoreMenu();
    const visited = new Set([document.activeElement]);
    for (let step = 0; step < buttons.length + 2; step += 1) {
      pressKey(window, document.activeElement, 'ArrowDown');
      visited.add(document.activeElement);
    }
    expect(visited.has(hiddenButton)).toBe(false);
    expect(visited.has(disabledButton)).toBe(false);
    expect(visited.size).toBe(availableItems(document).length);
  });

  test('tab closes the menu and focuses the trigger without blocking the browser', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    const tabEvent = pressKey(window, document.activeElement, 'Tab');
    expect(document.getElementById('more-menu').hidden).toBe(true);
    expect(document.activeElement).toBe(document.getElementById('btn-more'));
    expect(tabEvent.defaultPrevented).toBe(false);
  });

  test('dismissMoreMenu closes the menu and focuses the trigger', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    window.MobileShell.dismissMoreMenu();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(document.getElementById('btn-more'));
  });

  test('closeMoreMenu leaves focus alone', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    const focusedItem = document.activeElement;
    window.MobileShell.closeMoreMenu();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(focusedItem);
  });

  test('item click closes and returns focus to the trigger', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    const restartButton = document.getElementById('btn-restart');
    expect(restartButton.closest('#more-menu-items')).not.toBeNull();
    restartButton.click();
    expect(document.getElementById('more-menu').hidden).toBe(true);
    expect(document.activeElement).toBe(document.getElementById('btn-more'));
  });
});
