(function (root) {
  const actionClassOrder = [
    'action-btn-undo',
    'action-btn-redo',
    'action-btn-clear',
    'action-btn-print',
    'action-btn-export',
    'action-btn-save-draft',
    'action-btn-save-tpl',
  ];
  const headerActionClasses = ['action-btn-undo', 'action-btn-redo'];
  const menuActionClasses = [
    'action-btn-save-draft',
    'action-btn-save-tpl',
    'action-btn-export',
    'action-btn-print',
  ];
  const openSheetSelector = '#toolbar > [id^="panel-"], #tape-popup';
  const stripSelector = '.sticker-grid, .color-palette, .color-grid, .bg-palette, .tape-preview-grid, .shape-grid, .font-grid';
  const freeModeLabels = {
    colora: '🎨 Colora',
    libero: '✏️ Crea libero',
  };

  function findActionWrap(className) {
    const button = root.document.querySelector(`.${className}`);
    return button ? button.closest('.action-btn-wrap') : null;
  }

  function findWraps(classNames) {
    return classNames.map(findActionWrap).filter(Boolean);
  }

  /**
   * Moves the editor action buttons to where the current layout wants them.
   * Mobile: undo and redo go to the header bar, the rest and the restart button go to the overflow menu.
   * Desktop: everything goes back to the toolbar and the restart button to the top of the editor.
   * Nodes are moved, never cloned, so every listener stays unique.
   * @param {'desktop' | 'mobile' | 'mobile-landscape'} mode
   */
  function relocateActionButtons(mode) {
    const doc = root.document;
    const restartButton = doc.getElementById('btn-restart');
    if (mode === 'desktop') {
      const toolbar = doc.getElementById('toolbar');
      const editor = doc.getElementById('editor');
      if (restartButton && editor && restartButton.parentNode !== editor) {
        editor.insertBefore(restartButton, editor.firstChild);
      }
      const divider = toolbar && toolbar.querySelector('.action-divider');
      if (!divider) return;
      let anchor = divider;
      findWraps(actionClassOrder).forEach((wrap) => {
        anchor.after(wrap);
        anchor = wrap;
      });
      return;
    }
    const headerActions = doc.getElementById('editor-bar-actions');
    const menuItems = doc.getElementById('more-menu-items');
    if (headerActions) findWraps(headerActionClasses).forEach((wrap) => headerActions.appendChild(wrap));
    if (!menuItems) return;
    const menuNodes = findWraps(menuActionClasses);
    if (restartButton) menuNodes.push(restartButton);
    const clearWrap = findActionWrap('action-btn-clear');
    if (clearWrap) menuNodes.push(clearWrap);
    menuNodes.forEach((node) => menuItems.appendChild(node));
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
   * Opens the overflow menu.
   */
  function openMoreMenu() {
    setMoreMenuOpen(true);
  }

  /**
   * Closes the overflow menu.
   */
  function closeMoreMenu() {
    setMoreMenuOpen(false);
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
    return format ? `${format.emoji} ${format.nome}` : '';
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
        if (event.target === menu) closeMoreMenu();
      });
    }
    if (menuItems) {
      menuItems.addEventListener('click', (event) => {
        if (event.target.closest('button')) closeMoreMenu();
      }, true);
    }
    doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isMoreMenuOpen()) closeMoreMenu();
    });
  }

  /**
   * Measures the open tool sheets and tells the stage how much of its edge they cover.
   * Portrait mobile: the tallest sheet covers the bottom edge. Landscape: the widest side column covers the right edge,
   * and the zoom controls shift left of it through --sheet-inset-right on the stage.
   * Both insets are 0 on desktop and when no sheet is open.
   */
  function syncSheetInset() {
    if (!root.SheetStage) return;
    const mode = root.LayoutMode.getMode();
    const measure = mode === 'mobile' ? 'offsetHeight' : 'offsetWidth';
    let inset = 0;
    if (mode !== 'desktop') {
      root.document.querySelectorAll(openSheetSelector).forEach((sheet) => {
        if (!sheet.hidden) inset = Math.max(inset, sheet[measure]);
      });
    }
    const isLandscape = mode === 'mobile-landscape';
    const stage = root.document.getElementById('canvas-wrapper');
    if (stage) {
      if (isLandscape && inset) stage.style.setProperty('--sheet-inset-right', `${inset}px`);
      else stage.style.removeProperty('--sheet-inset-right');
    }
    root.SheetStage.setBottomInset(isLandscape ? 0 : inset);
    root.SheetStage.setRightInset(isLandscape ? inset : 0);
  }

  /**
   * Adds a drag handle and a close button to a tool sheet, once. Both are shown by the mobile CSS only.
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
    controller.onChange((state) => {
      button.innerHTML = root.UiIcons.svg(state.active ? 'corners-in' : 'corners-out');
      button.setAttribute('aria-label', state.active ? 'Esci da schermo intero' : 'Schermo intero');
      if (root.SheetStage) root.SheetStage.refitKeepingZoom();
    });
    return controller;
  }

  function init() {
    wireMoreMenu();
    wireDockWheel();
    const fullscreen = wireFullscreen();
    relocateActionButtons(root.LayoutMode.getMode());
    root.LayoutMode.onChange((mode) => {
      relocateActionButtons(mode);
      if (mode === 'desktop') closeMoreMenu();
      const fullscreenButton = root.document.getElementById('btn-fullscreen');
      if (fullscreenButton) fullscreenButton.hidden = mode === 'desktop';
      if (fullscreen && mode === 'desktop') fullscreen.exit();
      if (root.SheetStage) root.SheetStage.refitKeepingZoom();
      syncSheetInset();
    });
  }

  root.document.addEventListener('DOMContentLoaded', init);

  root.MobileShell = {
    relocateActionButtons,
    openMoreMenu,
    closeMoreMenu,
    isMoreMenuOpen,
    setModeChip,
    decorateSheet,
    syncSheetInset,
  };
})(window);
