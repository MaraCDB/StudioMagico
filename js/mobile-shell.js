(function (root) {
  let fullscreenController = null;
  const headerActionClasses = ['action-btn-undo', 'action-btn-redo'];
  const menuActionClasses = [
    'action-btn-print',
    'action-btn-save-draft',
    'action-btn-coordinate',
    'action-btn-save-tpl',
    'action-btn-export',
  ];
  const openSheetSelector = '#toolbar > [id^="panel-"], #tape-popup, #color-bar';
  const desktopSheetSelector = '#toolbar > [id^="panel-"]';
  const desktopPanelGap = 16;
  const stripSelector = '.sticker-grid, .color-palette, .color-grid, .bg-palette, .tape-preview-grid, .shape-grid, .font-grid';
  const freeModeLabels = {
    colora: 'Colora',
    libero: 'Crea libero',
  };

  function findActionWrap(className) {
    const button = root.document.querySelector(`.${className}`);
    return button ? button.closest('.action-btn-wrap') : null;
  }

  function findWraps(classNames) {
    return classNames.map(findActionWrap).filter(Boolean);
  }

  function findMenuSeparator(menuItems) {
    let separator = menuItems.querySelector('.more-menu-separator');
    if (!separator) {
      separator = root.document.createElement('div');
      separator.className = 'more-menu-separator';
      separator.setAttribute('role', 'separator');
    }
    return separator;
  }

  /**
   * Places the editor action buttons the same way on every layout.
   * Undo and redo go to the top bar. The Finito! tray gets print, save, template and image,
   * then a separator, then restart and clear.
   * Nodes are moved, never cloned, so every listener stays unique.
   */
  function relocateActionButtons() {
    const doc = root.document;
    const headerActions = doc.getElementById('editor-bar-actions');
    const menuItems = doc.getElementById('more-menu-items');
    if (headerActions) findWraps(headerActionClasses).forEach((wrap) => headerActions.appendChild(wrap));
    if (!menuItems) return;
    const menuNodes = [...findWraps(menuActionClasses), findMenuSeparator(menuItems)];
    const restartButton = doc.getElementById('btn-restart');
    if (restartButton) menuNodes.push(restartButton);
    const clearWrap = findActionWrap('action-btn-clear');
    if (clearWrap) menuNodes.push(clearWrap);
    menuNodes.forEach((node) => {
      if (node.matches('button')) node.setAttribute('role', 'menuitem');
      else if (node.classList.contains('action-btn-wrap')) {
        node.setAttribute('role', 'none');
        const button = node.querySelector('button');
        if (button) button.setAttribute('role', 'menuitem');
      }
      menuItems.appendChild(node);
    });
  }

  function getAvailableMenuItems() {
    const menuItems = root.document.getElementById('more-menu-items');
    if (!menuItems) return [];
    return [...menuItems.querySelectorAll('[role="menuitem"]')]
      .filter((item) => !item.disabled && !item.closest('[hidden]'));
  }

  function moveMenuFocus(event) {
    const items = getAvailableMenuItems();
    if (!items.length) return;
    const currentIndex = items.indexOf(root.document.activeElement);
    const lastIndex = items.length - 1;
    const targetIndexByKey = {
      ArrowDown: currentIndex >= lastIndex ? 0 : currentIndex + 1,
      ArrowUp: currentIndex <= 0 ? lastIndex : currentIndex - 1,
      Home: 0,
      End: lastIndex,
    };
    if (!(event.key in targetIndexByKey)) return;
    event.preventDefault();
    items[targetIndexByKey[event.key]].focus();
  }

  /**
   * Whether the overflow menu is open.
   * @returns {boolean}
   */
  function isMoreMenuOpen() {
    const menu = root.document.getElementById('more-menu');
    return Boolean(menu) && !menu.hidden;
  }

  function setMoreMenuOpen(isOpen) {
    const menu = root.document.getElementById('more-menu');
    if (!menu) return;
    menu.hidden = !isOpen;
    const trigger = root.document.getElementById('btn-more');
    if (trigger) trigger.setAttribute('aria-expanded', String(isOpen));
  }

  /**
   * Opens the overflow menu and focuses its first available item.
   */
  function openMoreMenu() {
    setMoreMenuOpen(true);
    const [firstItem] = getAvailableMenuItems();
    if (firstItem) firstItem.focus();
  }

  /**
   * Closes the overflow menu.
   */
  function closeMoreMenu() {
    setMoreMenuOpen(false);
  }

  /**
   * Closes the overflow menu and returns focus to its trigger.
   */
  function dismissMoreMenu() {
    closeMoreMenu();
    const trigger = root.document.getElementById('btn-more');
    if (trigger) trigger.focus();
  }

  /**
   * Writes the current format in the editor header chip.
   * @param {string} cardType - format id such as 'biglietto', 'colora' or 'libero'
   */
  function setModeChip(cardType) {
    const chip = root.document.getElementById('editor-mode-chip');
    if (!chip) return;
    chip.textContent = chipLabel(cardType);
  }

  function chipLabel(cardType) {
    if (freeModeLabels[cardType]) return freeModeLabels[cardType];
    const formats = (root.wizard && root.wizard.FORMATS) || [];
    const format = formats.find((candidate) => candidate.id === cardType);
    return format ? format.nome : '';
  }

  function wireMoreMenu() {
    const doc = root.document;
    const trigger = doc.getElementById('btn-more');
    const menu = doc.getElementById('more-menu');
    const menuItems = doc.getElementById('more-menu-items');
    if (trigger) {
      trigger.addEventListener('click', () => {
        if (isMoreMenuOpen()) closeMoreMenu();
        else openMoreMenu();
      });
    }
    if (menu) {
      menu.addEventListener('click', (event) => {
        if (event.target !== menu) return;
        dismissMoreMenu();
      });
    }
    if (menuItems) {
      menuItems.addEventListener('click', (event) => {
        if (!event.target.closest('button')) return;
        dismissMoreMenu();
      }, true);
      menuItems.addEventListener('keydown', (event) => {
        if (event.key === 'Tab') dismissMoreMenu();
        else moveMenuFocus(event);
      });
    }
    doc.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !isMoreMenuOpen()) return;
      dismissMoreMenu();
    });
  }

  /**
   * Publishes the real height of the desktop tool tray as --toolbar-height on the root element, so the side panel column stops above it
   * even when the tray wraps to several rows. Removed outside desktop and while the tray is not laid out.
   */
  function syncToolbarHeight() {
    const rootStyle = root.document.documentElement.style;
    const toolbar = root.document.getElementById('toolbar');
    const height = toolbar && root.LayoutMode.getMode() === 'desktop' ? toolbar.offsetHeight : 0;
    if (height > 0) rootStyle.setProperty('--toolbar-height', `${height}px`);
    else rootStyle.removeProperty('--toolbar-height');
  }

  /**
   * Measures the open tool sheets and the colour bar, and tells the stage how much of its edge they cover.
   * Portrait mobile: the tallest sheet covers the bottom edge. Landscape: the widest side column covers the right edge.
   * Desktop: the widest panel column covers the right edge, plus a 16px gap; the tape popup is not a column and is ignored.
   * Whenever there is a right inset the zoom controls shift left of it through --sheet-inset-right on the stage.
   * The bottom inset is 0 outside portrait mobile, and every inset is 0 when no sheet is open.
   */
  function syncSheetInset() {
    if (!root.SheetStage) return;
    syncToolbarHeight();
    const mode = root.LayoutMode.getMode();
    const isPortrait = mode === 'mobile';
    const isDesktop = mode === 'desktop';
    const measure = isPortrait ? 'offsetHeight' : 'offsetWidth';
    let inset = 0;
    root.document.querySelectorAll(isDesktop ? desktopSheetSelector : openSheetSelector).forEach((sheet) => {
      if (!sheet.hidden) inset = Math.max(inset, sheet[measure]);
    });
    const rightInset = isPortrait || inset === 0 ? 0 : inset + (isDesktop ? desktopPanelGap : 0);
    const stage = root.document.getElementById('canvas-wrapper');
    if (stage) {
      if (rightInset > 0) stage.style.setProperty('--sheet-inset-right', `${rightInset}px`);
      else stage.style.removeProperty('--sheet-inset-right');
    }
    root.SheetStage.setBottomInset(isPortrait ? inset : 0);
    root.SheetStage.setRightInset(rightInset);
  }

  /**
   * Adds a drag handle and a close button to a tool sheet, once. The close button shows on every layout; the handle is a phone sheet detail styled by the mobile CSS.
   * @param {HTMLElement} panelEl
   * @param {() => void} onClose called when the close button is pressed
   */
  function decorateSheet(panelEl, onClose) {
    if (!panelEl || panelEl.dataset.sheetDecorated) return;
    panelEl.dataset.sheetDecorated = 'true';
    const doc = root.document;
    const handle = doc.createElement('div');
    handle.className = 'sheet-handle';
    handle.setAttribute('aria-hidden', 'true');
    const closeButton = doc.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'sheet-close';
    closeButton.setAttribute('aria-label', 'Chiudi');
    closeButton.innerHTML = root.UiIcons.svg('x');
    closeButton.addEventListener('click', (event) => {
      event.stopPropagation();
      onClose();
    });
    panelEl.prepend(handle, closeButton);
    if (typeof root.ResizeObserver === 'function') {
      new root.ResizeObserver(syncSheetInset).observe(panelEl);
    }
  }

  function scrollStripWithWheel(strip, event) {
    const maxScroll = strip.scrollWidth - strip.clientWidth;
    const canScroll = event.deltaY > 0 ? strip.scrollLeft < maxScroll : strip.scrollLeft > 0;
    if (!canScroll) return;
    event.preventDefault();
    strip.scrollLeft += event.deltaY;
  }

  function wireDockWheel() {
    const toolbar = root.document.getElementById('toolbar');
    if (!toolbar) return;
    toolbar.addEventListener('wheel', (event) => {
      if (!root.LayoutMode.isMobile() || event.deltaX !== 0) return;
      const strip = event.target.closest(stripSelector);
      if (strip) {
        scrollStripWithWheel(strip, event);
        return;
      }
      if (event.target.closest(openSheetSelector) || root.LayoutMode.getMode() !== 'mobile') return;
      event.preventDefault();
      toolbar.scrollLeft += event.deltaY;
    }, { passive: false });
  }

  function wireFullscreen() {
    const doc = root.document;
    const button = doc.getElementById('btn-fullscreen');
    const dismissButton = doc.getElementById('rotate-hint-dismiss');
    if (!button || !root.FullscreenMode) return null;
    const controller = root.FullscreenMode.create();
    button.hidden = !root.LayoutMode.isMobile();
    button.addEventListener('click', () => controller.toggle());
    if (dismissButton) dismissButton.addEventListener('click', () => controller.dismissRotateHint());
    const exitHintButton = doc.getElementById('rotate-hint-exit');
    if (exitHintButton) exitHintButton.addEventListener('click', () => controller.exit());
    const hint = doc.getElementById('rotate-hint');
    let hintWasVisible = false;
    controller.onChange((state) => {
      if (hint && state.showRotateHint !== hintWasVisible) {
        if (state.showRotateHint) {
          if (dismissButton) dismissButton.focus();
        } else if (hint.contains(doc.activeElement)) {
          button.focus();
        }
        hintWasVisible = state.showRotateHint;
      }
      button.innerHTML = root.UiIcons.svg(state.active ? 'corners-in' : 'corners-out');
      button.setAttribute('aria-label', state.active ? 'Esci da schermo intero' : 'Schermo intero');
      if (root.SheetStage) root.SheetStage.refitKeepingZoom();
    });
    return controller;
  }

  /**
   * Leaves fullscreen when it is active. Does nothing otherwise.
   */
  function exitFullscreen() {
    if (fullscreenController && fullscreenController.getState().active) fullscreenController.exit();
  }

  /**
   * Leaves an active fullscreen when the screen changes, unless it is marked to stay across screens.
   */
  function exitFullscreenOnScreenChange() {
    if (fullscreenController && !fullscreenController.getState().keepsAcrossScreens) exitFullscreen();
  }

  function nativeFullscreenElement() {
    const doc = root.document;
    return doc.fullscreenElement || doc.webkitFullscreenElement;
  }

  function isAnyFullscreenActive() {
    return Boolean((fullscreenController && fullscreenController.getState().active) || nativeFullscreenElement());
  }

  function exitAnyFullscreen() {
    if (fullscreenController && fullscreenController.getState().active) {
      fullscreenController.exit();
      return;
    }
    if (!nativeFullscreenElement()) return;
    const doc = root.document;
    const exitNative = doc.exitFullscreen || doc.webkitExitFullscreen;
    if (exitNative) Promise.resolve(exitNative.call(doc)).catch(() => {});
  }

  function syncHomeFullscreenButtons() {
    const doc = root.document;
    const enterButton = doc.getElementById('btn-fullscreen-enter');
    const exitButton = doc.getElementById('btn-fullscreen-exit');
    if (!enterButton || !exitButton) return;
    const focusedElement = doc.activeElement;
    const active = isAnyFullscreenActive();
    enterButton.hidden = active || !root.LayoutMode.isMobile();
    exitButton.hidden = !active;
    if (focusedElement === enterButton && enterButton.hidden && !exitButton.hidden) exitButton.focus();
    else if (focusedElement === exitButton && exitButton.hidden && !enterButton.hidden) enterButton.focus();
  }

  function wireHomeFullscreenButtons() {
    const doc = root.document;
    const enterButton = doc.getElementById('btn-fullscreen-enter');
    const exitButton = doc.getElementById('btn-fullscreen-exit');
    if (!enterButton || !exitButton) return;
    exitButton.addEventListener('click', exitAnyFullscreen);
    if (fullscreenController) {
      enterButton.addEventListener('click', () => fullscreenController.enter({ keepAcrossScreens: true }));
      fullscreenController.onChange(syncHomeFullscreenButtons);
    }
    doc.addEventListener('fullscreenchange', syncHomeFullscreenButtons);
    doc.addEventListener('webkitfullscreenchange', syncHomeFullscreenButtons);
    syncHomeFullscreenButtons();
  }

  function init() {
    wireMoreMenu();
    wireDockWheel();
    fullscreenController = wireFullscreen();
    wireHomeFullscreenButtons();
    relocateActionButtons();
    const toolbar = root.document.getElementById('toolbar');
    if (toolbar && typeof root.ResizeObserver === 'function') {
      new root.ResizeObserver(syncSheetInset).observe(toolbar);
    }
    root.LayoutMode.onChange((mode) => {
      relocateActionButtons();
      closeMoreMenu();
      const fullscreenButton = root.document.getElementById('btn-fullscreen');
      if (fullscreenButton) fullscreenButton.hidden = mode === 'desktop';
      if (mode === 'desktop') {
        exitFullscreen();
        root.tools.color.expand();
      }
      if (root.SheetStage) root.SheetStage.refitKeepingZoom();
      syncSheetInset();
      syncHomeFullscreenButtons();
    });
  }

  root.document.addEventListener('DOMContentLoaded', init);

  root.MobileShell = {
    relocateActionButtons,
    openMoreMenu,
    closeMoreMenu,
    dismissMoreMenu,
    isMoreMenuOpen,
    setModeChip,
    decorateSheet,
    syncSheetInset,
    exitFullscreenOnScreenChange,
  };
})(window);
