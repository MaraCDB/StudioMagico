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

  function init() {
    wireMoreMenu();
    relocateActionButtons(root.LayoutMode.getMode());
    root.LayoutMode.onChange((mode) => {
      relocateActionButtons(mode);
      if (mode === 'desktop') closeMoreMenu();
      if (root.SheetStage) root.SheetStage.fit();
    });
  }

  root.document.addEventListener('DOMContentLoaded', init);

  root.MobileShell = {
    relocateActionButtons,
    openMoreMenu,
    closeMoreMenu,
    isMoreMenuOpen,
    setModeChip,
  };
})(window);
