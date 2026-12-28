const { loadApp, createAppWindow, bootApp, evaluateMediaQuery } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');
const { mediaBlock, ruleBody } = require('./helpers/css-rules');

const menuOrder = [
  'action-btn-print',
  'action-btn-save-draft',
  'action-btn-coordinate',
  'action-btn-save-tpl',
  'action-btn-export',
];

function startEditor(window, tipo) {
  window.scrollTo = () => {};
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo] ? window.TEMPLATES[tipo][0] : { nome: 'Colora', svg: null };
  window.editor.init();
}

function openEditor(tipo = 'biglietto', size = { width: 390, height: 844 }) {
  const app = loadApp(size);
  startEditor(app.window, tipo);
  return app;
}

function openEditorWithResizableViewport(width, height) {
  const window = createAppWindow({ width, height });
  const viewport = { width, height };
  const listeners = new Set();
  window.matchMedia = (query) => ({
    get matches() {
      return evaluateMediaQuery(query, viewport.width, viewport.height);
    },
    media: query,
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener),
  });
  bootApp(window);
  startEditor(window, 'biglietto');
  return {
    window,
    document: window.document,
    resize(nextWidth, nextHeight) {
      viewport.width = nextWidth;
      viewport.height = nextHeight;
      [...listeners].forEach((listener) => listener());
    },
  };
}

function sizeStage(document, width, height) {
  const stage = document.getElementById('canvas-wrapper');
  Object.defineProperty(stage, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(stage, 'clientHeight', { value: height, configurable: true });
  return stage;
}

function classOf(wrap) {
  return [...wrap.firstElementChild.classList].find((name) => name.startsWith('action-btn-'));
}

function keydown(window, key) {
  window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
}

describe('mobile shell', () => {
  test('actions move to header and menu on mobile', () => {
    const { document } = openEditor();
    const headerActions = document.getElementById('editor-bar-actions');
    const menuItems = document.getElementById('more-menu-items');
    expect([...headerActions.children].map(classOf)).toEqual(['action-btn-undo', 'action-btn-redo']);
    const menuIds = [...menuItems.children].map((node) => {
      if (node.id === 'btn-restart') return 'btn-restart';
      return node.classList.contains('more-menu-separator') ? 'more-menu-separator' : classOf(node);
    });
    expect(menuIds).toEqual([...menuOrder, 'more-menu-separator', 'btn-restart', 'action-btn-clear']);
    expect(document.querySelectorAll('#toolbar .action-btn-wrap')).toHaveLength(0);
  });

  test('actions stay in the top bar and tray on desktop', () => {
    const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
    window.MobileShell.relocateActionButtons('desktop');
    expect(document.querySelectorAll('#toolbar .action-btn-wrap')).toHaveLength(0);
    expect([...document.getElementById('editor-bar-actions').children].map(classOf)).toEqual(['action-btn-undo', 'action-btn-redo']);
    expect([...document.getElementById('more-menu-items').children]).toHaveLength(8);
    expect(document.getElementById('btn-restart').parentNode).toBe(document.getElementById('more-menu-items'));
  });

  test('relocating back and forth keeps single nodes', () => {
    const { window, document } = openEditor();
    window.MobileShell.relocateActionButtons('desktop');
    window.MobileShell.relocateActionButtons('mobile');
    window.MobileShell.relocateActionButtons('mobile-landscape');
    expect(document.querySelectorAll('.action-btn-wrap')).toHaveLength(8);
    expect(document.querySelectorAll('#btn-restart')).toHaveLength(1);
  });

  test('re-initializing the editor does not duplicate action buttons', () => {
    const { window, document } = openEditor();
    window.editor.init();
    expect(document.querySelectorAll('.action-btn-wrap')).toHaveLength(8);
    expect(document.querySelectorAll('.action-btn-undo')).toHaveLength(1);
  });

  test('layout change moves the actions and closes the menu', () => {
    const app = openEditorWithResizableViewport(390, 844);
    const { window, document } = app;
    window.MobileShell.openMoreMenu();
    app.resize(1280, 800);
    expect(document.querySelectorAll('#toolbar .action-btn-wrap')).toHaveLength(0);
    expect(document.getElementById('editor-bar-actions').children).toHaveLength(2);
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    app.resize(390, 844);
    expect(document.getElementById('editor-bar-actions').children).toHaveLength(2);
    expect(document.getElementById('more-menu-items').children).toHaveLength(8);
  });

  test('undo from header still works', () => {
    const { window, document } = openEditor();
    const undoSpy = jest.spyOn(window.editor, 'undo').mockImplementation(() => {});
    document.querySelector('#editor-bar-actions .action-btn-undo').click();
    expect(undoSpy).toHaveBeenCalledTimes(1);
  });

  test('undo and redo badges keep updating in the header', () => {
    const { window, document } = openEditor();
    window.APP_STATE.undoStack = [{}, {}];
    window.editor._updateUndoRedoBadges();
    expect(document.querySelector('#editor-bar-actions .undo-badge').textContent).toBe('2');
  });

  test('menu actions keep their handlers', () => {
    const { window, document } = openEditor();
    const exportSpy = jest.spyOn(window.editor, 'exportPNG').mockImplementation(() => {});
    window.MobileShell.openMoreMenu();
    document.querySelector('#more-menu-items .action-btn-export').click();
    expect(exportSpy).toHaveBeenCalledTimes(1);
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
  });

  test('clear all from the menu still asks for confirmation', () => {
    const { window, document } = openEditor();
    window.MobileShell.openMoreMenu();
    document.querySelector('#more-menu-items .action-btn-clear').click();
    expect(document.getElementById('confirm-dialog')).not.toBeNull();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
  });

  test('restart button in the menu still runs its handlers', () => {
    const { window, document } = openEditor();
    const showMenuSpy = jest.spyOn(window.editor, '_showMenu');
    window.MobileShell.openMoreMenu();
    document.getElementById('btn-restart').click();
    expect(showMenuSpy).toHaveBeenCalled();
    expect(window.APP_STATE.tipo).toBeNull();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
  });

  describe('tool sheets', () => {
    function stubPanelHeight(document, tool, height) {
      const panel = document.getElementById(`panel-${tool}`);
      Object.defineProperty(panel, 'offsetHeight', { configurable: true, value: height });
      return panel;
    }

    test('opening a sheet sets stage inset', () => {
      const { window, document } = openEditor();
      const insetSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
      stubPanelHeight(document, 'sticker', 300);
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(insetSpy).toHaveBeenLastCalledWith(300);
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(insetSpy).toHaveBeenLastCalledWith(0);
    });

    test('switching sheets measures the sheet that stays open', () => {
      const { window, document } = openEditor();
      const insetSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
      stubPanelHeight(document, 'sticker', 300);
      stubPanelHeight(document, 'text', 220);
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      document.querySelector('#toolbar .tool-btn[data-tool="text"]').click();
      expect(insetSpy).toHaveBeenLastCalledWith(220);
    });

    test('closing with the close button resets the inset', () => {
      const { window, document } = openEditor();
      const insetSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
      stubPanelHeight(document, 'shape', 180);
      document.querySelector('#toolbar .tool-btn[data-tool="shape"]').click();
      expect(insetSpy).toHaveBeenLastCalledWith(180);
      document.querySelector('#panel-shape .sheet-close').click();
      expect(insetSpy).toHaveBeenLastCalledWith(0);
    });

    test('desktop sheets never inset the stage', () => {
      const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
      const insetSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
      stubPanelHeight(document, 'sticker', 300);
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(insetSpy).toHaveBeenLastCalledWith(0);
    });

    test('landscape sheets never inset the stage from the bottom', () => {
      const { window, document } = openEditor('biglietto', { width: 844, height: 390 });
      const insetSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
      stubPanelHeight(document, 'sticker', 300);
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(insetSpy).toHaveBeenLastCalledWith(0);
    });

    test('landscape open panel insets the stage from the right by the panel width', () => {
      const { window, document } = openEditor('biglietto', { width: 844, height: 390 });
      const rightSpy = jest.spyOn(window.SheetStage, 'setRightInset');
      const panel = document.getElementById('panel-sticker');
      Object.defineProperty(panel, 'offsetWidth', { configurable: true, value: 320 });
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(rightSpy).toHaveBeenLastCalledWith(320);
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(rightSpy).toHaveBeenLastCalledWith(0);
    });

    test('landscape panel exposes its width to the zoom controls and clears it on close', () => {
      const { document } = openEditor('biglietto', { width: 844, height: 390 });
      const wrapper = document.getElementById('canvas-wrapper');
      const panel = document.getElementById('panel-sticker');
      Object.defineProperty(panel, 'offsetWidth', { configurable: true, value: 320 });
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(wrapper.style.getPropertyValue('--sheet-inset-right')).toBe('320px');
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(wrapper.style.getPropertyValue('--sheet-inset-right')).toBe('');
    });

    test('portrait sheets never inset the stage from the right', () => {
      const { window, document } = openEditor();
      const rightSpy = jest.spyOn(window.SheetStage, 'setRightInset');
      const panel = document.getElementById('panel-sticker');
      Object.defineProperty(panel, 'offsetWidth', { configurable: true, value: 390 });
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(rightSpy).toHaveBeenLastCalledWith(0);
    });

    test('desktop panel insets the stage from the right by its width plus 16px and clears it on close', () => {
      const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
      const rightSpy = jest.spyOn(window.SheetStage, 'setRightInset');
      const bottomSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
      const wrapper = document.getElementById('canvas-wrapper');
      const panel = document.getElementById('panel-sticker');
      Object.defineProperty(panel, 'offsetWidth', { configurable: true, value: 360 });
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(rightSpy).toHaveBeenLastCalledWith(376);
      expect(bottomSpy).toHaveBeenLastCalledWith(0);
      expect(wrapper.style.getPropertyValue('--sheet-inset-right')).toBe('376px');
      document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
      expect(rightSpy).toHaveBeenLastCalledWith(0);
      expect(wrapper.style.getPropertyValue('--sheet-inset-right')).toBe('');
    });

    test('desktop publishes the real tray height as --toolbar-height and clears it on phones', () => {
      const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
      const toolbar = document.getElementById('toolbar');
      Object.defineProperty(toolbar, 'offsetHeight', { configurable: true, value: 146 });
      window.MobileShell.syncSheetInset();
      expect(document.documentElement.style.getPropertyValue('--toolbar-height')).toBe('146px');
      const phone = openEditor('biglietto', { width: 390, height: 844 });
      Object.defineProperty(phone.document.getElementById('toolbar'), 'offsetHeight', { configurable: true, value: 146 });
      phone.window.MobileShell.syncSheetInset();
      expect(phone.document.documentElement.style.getPropertyValue('--toolbar-height')).toBe('');
    });

    test('desktop ignores the tape popup', () => {
      const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
      const rightSpy = jest.spyOn(window.SheetStage, 'setRightInset');
      const popup = document.createElement('div');
      popup.id = 'tape-popup';
      document.body.appendChild(popup);
      Object.defineProperty(popup, 'offsetWidth', { configurable: true, value: 300 });
      window.MobileShell.syncSheetInset();
      expect(rightSpy).toHaveBeenLastCalledWith(0);
    });

    test('decorateSheet adds one handle and one close button, once', () => {
      const { window, document } = openEditor();
      const panel = document.getElementById('panel-color');
      const onClose = jest.fn();
      window.MobileShell.decorateSheet(panel, onClose);
      window.MobileShell.decorateSheet(panel, onClose);
      expect(panel.querySelectorAll('.sheet-handle')).toHaveLength(1);
      expect(panel.querySelectorAll('.sheet-close')).toHaveLength(1);
      expect(panel.querySelector('.sheet-close').getAttribute('aria-label')).toBe('Chiudi');
      expect(panel.querySelector('.sheet-close svg.ui-icon-x')).not.toBeNull();
    });

    test('every tool panel is decorated after the editor starts', () => {
      const { document } = openEditor();
      ['sticker', 'text', 'tape', 'color', 'background', 'shape'].forEach((tool) => {
        expect(document.querySelectorAll(`#panel-${tool} .sheet-close`)).toHaveLength(1);
      });
    });

    test('re-initializing the editor keeps a single close button per panel', () => {
      const { window, document } = openEditor();
      window.editor.init();
      expect(document.querySelectorAll('#panel-sticker .sheet-close')).toHaveLength(1);
    });

    test('washi popup is decorated and closes with its close button', () => {
      const { window, document } = openEditor();
      window.tools.tape._selectTape('t1', 10, 10);
      const popup = document.getElementById('tape-popup');
      expect(popup.querySelectorAll('.sheet-close')).toHaveLength(1);
      popup.querySelector('.sheet-close').click();
      expect(document.getElementById('tape-popup')).toBeNull();
    });

    test('vertical wheel scrolls the dock sideways', () => {
      const { document } = openEditor();
      const toolbar = document.getElementById('toolbar');
      toolbar.scrollLeft = 0;
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      toolbar.dispatchEvent(wheel);
      expect(toolbar.scrollLeft).toBe(40);
      expect(wheel.defaultPrevented).toBe(true);
    });

    test('horizontal wheel is left to the browser', () => {
      const { document } = openEditor();
      const toolbar = document.getElementById('toolbar');
      toolbar.scrollLeft = 0;
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 10, bubbles: true, cancelable: true });
      toolbar.dispatchEvent(wheel);
      expect(toolbar.scrollLeft).toBe(0);
      expect(wheel.defaultPrevented).toBe(false);
    });

    test('wheel over an open sheet is not hijacked by the dock', () => {
      const { document } = openEditor();
      const toolbar = document.getElementById('toolbar');
      const panel = document.getElementById('panel-sticker');
      panel.hidden = false;
      toolbar.scrollLeft = 0;
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      panel.dispatchEvent(wheel);
      expect(toolbar.scrollLeft).toBe(0);
      expect(wheel.defaultPrevented).toBe(false);
    });

    function stubScrollableStrip(strip, { scrollWidth = 600, clientWidth = 300 } = {}) {
      Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: scrollWidth });
      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: clientWidth });
    }

    test('vertical wheel over a horizontal strip scrolls the strip, not the dock', () => {
      const { document } = openEditor();
      const toolbar = document.getElementById('toolbar');
      const strip = document.querySelector('#panel-sticker .sticker-grid');
      stubScrollableStrip(strip);
      strip.scrollLeft = 0;
      toolbar.scrollLeft = 0;
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      strip.dispatchEvent(wheel);
      expect(strip.scrollLeft).toBe(40);
      expect(toolbar.scrollLeft).toBe(0);
      expect(wheel.defaultPrevented).toBe(true);
    });

    test('vertical wheel over a strip in landscape scrolls the strip', () => {
      const { document } = openEditor('biglietto', { width: 844, height: 390 });
      const strip = document.querySelector('#panel-sticker .sticker-grid');
      stubScrollableStrip(strip);
      strip.scrollLeft = 0;
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      strip.dispatchEvent(wheel);
      expect(strip.scrollLeft).toBe(40);
      expect(wheel.defaultPrevented).toBe(true);
    });

    test('wheel over a strip at its end is left to the sheet scroll', () => {
      const { document } = openEditor();
      const strip = document.querySelector('#panel-sticker .sticker-grid');
      stubScrollableStrip(strip);
      strip.scrollLeft = 300;
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      strip.dispatchEvent(wheel);
      expect(wheel.defaultPrevented).toBe(false);
    });

    test('wheel over a strip that does not overflow is left alone', () => {
      const { document } = openEditor();
      const strip = document.querySelector('#panel-sticker .sticker-grid');
      stubScrollableStrip(strip, { scrollWidth: 300, clientWidth: 300 });
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      strip.dispatchEvent(wheel);
      expect(wheel.defaultPrevented).toBe(false);
    });

    test('wheel does not hijack the desktop toolbar', () => {
      const { document } = openEditor('biglietto', { width: 1280, height: 800 });
      const toolbar = document.getElementById('toolbar');
      const wheel = new document.defaultView.WheelEvent('wheel', { deltaY: 40, deltaX: 0, bubbles: true, cancelable: true });
      toolbar.dispatchEvent(wheel);
      expect(wheel.defaultPrevented).toBe(false);
    });
  });

  describe('overflow menu', () => {
    test('opens from the trigger and toggles aria-expanded', () => {
      const { window, document } = openEditor();
      const trigger = document.getElementById('btn-more');
      expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
      trigger.click();
      expect(window.MobileShell.isMoreMenuOpen()).toBe(true);
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      trigger.click();
      expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    test('more menu closes on backdrop and Escape', () => {
      const { window, document } = openEditor();
      window.MobileShell.openMoreMenu();
      document.getElementById('more-menu').click();
      expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
      window.MobileShell.openMoreMenu();
      keydown(window, 'Escape');
      expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    });

    test('Escape and backdrop tap return focus to the Finito! button', () => {
      const { window, document } = openEditor();
      const trigger = document.getElementById('btn-more');
      window.MobileShell.openMoreMenu();
      keydown(window, 'Escape');
      expect(document.activeElement).toBe(trigger);
      trigger.blur();
      window.MobileShell.openMoreMenu();
      document.getElementById('more-menu').click();
      expect(document.activeElement).toBe(trigger);
    });

    test('choosing an item does not steal focus back to the Finito! button', () => {
      const { window, document } = openEditor();
      const modalField = document.createElement('input');
      document.body.appendChild(modalField);
      window.editor._showSaveDraftModal = jest.fn(() => modalField.focus());
      window.MobileShell.openMoreMenu();
      document.querySelector('#more-menu-items .action-btn-save-draft').click();
      expect(document.activeElement).toBe(modalField);
    });

    test('clicking inside the menu panel outside a button keeps it open', () => {
      const { window, document } = openEditor();
      window.MobileShell.openMoreMenu();
      document.getElementById('more-menu-items').click();
      expect(window.MobileShell.isMoreMenuOpen()).toBe(true);
    });

    test('other keys do not close it', () => {
      const { window } = openEditor();
      window.MobileShell.openMoreMenu();
      keydown(window, 'Enter');
      expect(window.MobileShell.isMoreMenuOpen()).toBe(true);
    });

    test('closes after choosing an item', () => {
      const { window, document } = openEditor();
      window.editor._showSaveDraftModal = jest.fn();
      window.MobileShell.openMoreMenu();
      document.querySelector('#more-menu-items .action-btn-save-draft').click();
      expect(window.editor._showSaveDraftModal).toHaveBeenCalledTimes(1);
      expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    });
  });

  test('save template hidden in colora', () => {
    const { document } = openEditor('colora');
    const saveTemplate = document.querySelector('#more-menu-items .action-btn-save-tpl').closest('.action-btn-wrap');
    expect(saveTemplate.hidden).toBe(true);
  });

  test('save template visible in a wizard format', () => {
    const { document } = openEditor('biglietto');
    const saveTemplate = document.querySelector('#more-menu-items .action-btn-save-tpl').closest('.action-btn-wrap');
    expect(saveTemplate.hidden).toBe(false);
  });

  describe('mode chip', () => {
    test('mode chip shows the format', () => {
      const { document } = openEditor('biglietto');
      expect(document.getElementById('editor-mode-chip').textContent).toBe('Biglietto');
    });

    test('free mode with a fixed format shows Crea libero', () => {
      const { window, document } = openEditor();
      window.editor.initFree('biglietto', '#FFF8F0');
      expect(document.getElementById('editor-mode-chip').textContent).toBe('Crea libero');
    });

    test('wizard piece after a free piece shows the format name', () => {
      const { window, document } = openEditor();
      window.editor.initFree('biglietto', '#FFF8F0');
      window.wizard.restartWizard();
      startEditor(window, 'biglietto');
      expect(document.getElementById('editor-mode-chip').textContent).toBe('Biglietto');
    });

    test.each([
      ['colora', 'Colora'],
      ['libero', 'Crea libero'],
      ['invito', 'Invito'],
      ['striscione', 'Striscione'],
    ])('setModeChip(%s)', (tipo, label) => {
      const { window, document } = openEditor();
      window.MobileShell.setModeChip(tipo);
      expect(document.getElementById('editor-mode-chip').textContent).toBe(label);
    });

    test('unknown format clears the chip', () => {
      const { window, document } = openEditor();
      window.MobileShell.setModeChip(null);
      expect(document.getElementById('editor-mode-chip').textContent).toBe('');
    });

    test('editor init in colora sets the chip', () => {
      const { document } = openEditor('colora');
      expect(document.getElementById('editor-mode-chip').textContent).toBe('Colora');
    });
  });

  describe('fullscreen button', () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    test('is hidden on desktop and visible on mobile', () => {
      expect(openEditor('biglietto', { width: 1280, height: 800 }).document.getElementById('btn-fullscreen').hidden).toBe(true);
      expect(openEditor().document.getElementById('btn-fullscreen').hidden).toBe(false);
    });

    test('toggles pseudo fullscreen, icon, label and rotate hint', async () => {
      const { document } = openEditor();
      const button = document.getElementById('btn-fullscreen');
      button.click();
      await flush();
      expect(document.body.classList.contains('pseudo-fullscreen')).toBe(true);
      expect(document.body.classList.contains('rotate-hint-visible')).toBe(true);
      expect(button.querySelector('svg.ui-icon-corners-in')).not.toBeNull();
      expect(button.getAttribute('aria-label')).toBe('Esci da schermo intero');
      document.getElementById('rotate-hint-dismiss').click();
      expect(document.body.classList.contains('rotate-hint-visible')).toBe(false);
      button.click();
      await flush();
      expect(document.body.classList.contains('fullscreen-active')).toBe(false);
      expect(button.querySelector('svg.ui-icon-corners-out')).not.toBeNull();
      expect(button.getAttribute('aria-label')).toBe('Schermo intero');
    });

    test('refits the stage on every state change without dropping the zoom', async () => {
      const { window, document } = openEditor();
      const fitSpy = jest.spyOn(window.SheetStage, 'fit');
      const refitSpy = jest.spyOn(window.SheetStage, 'refitKeepingZoom');
      document.getElementById('btn-fullscreen').click();
      await flush();
      expect(refitSpy).toHaveBeenCalled();
      expect(fitSpy).not.toHaveBeenCalled();
    });

    test('keeps the zoomed scale after entering and leaving fullscreen', async () => {
      const { window, document } = openEditor();
      sizeStage(document, 390, 600);
      window.SheetStage.fit();
      window.SheetStage.zoomIn();
      const zoomedScale = window.SheetStage.getView().scale;
      const button = document.getElementById('btn-fullscreen');
      button.click();
      await flush();
      expect(window.SheetStage.getView().scale).toBe(zoomedScale);
      button.click();
      await flush();
      expect(window.SheetStage.getView().scale).toBe(zoomedScale);
    });

    test('keeps a stage at fit at fit after entering fullscreen', async () => {
      const { window, document } = openEditor();
      sizeStage(document, 390, 600);
      window.SheetStage.fit();
      document.getElementById('btn-fullscreen').click();
      await flush();
      expect(window.SheetStage.isAtFit()).toBe(true);
    });

    test('landscape phone shows no rotate hint', async () => {
      const { document } = openEditor('biglietto', { width: 844, height: 390 });
      document.getElementById('btn-fullscreen').click();
      await flush();
      expect(document.body.classList.contains('fullscreen-active')).toBe(true);
      expect(document.body.classList.contains('rotate-hint-visible')).toBe(false);
    });

    test('leaving the mobile layout hides the button and exits fullscreen', async () => {
      const app = openEditorWithResizableViewport(390, 844);
      const button = app.document.getElementById('btn-fullscreen');
      button.click();
      await flush();
      app.resize(1280, 800);
      await flush();
      expect(button.hidden).toBe(true);
      expect(app.document.body.classList.contains('fullscreen-active')).toBe(false);
    });
  });

  describe('layout mode change', () => {
    test('keeps the zoomed scale when the phone rotates', () => {
      const app = openEditorWithResizableViewport(390, 844);
      sizeStage(app.document, 390, 600);
      app.window.SheetStage.fit();
      for (let step = 0; step < 3; step += 1) app.window.SheetStage.zoomIn();
      const zoomedScale = app.window.SheetStage.getView().scale;
      sizeStage(app.document, 844, 390);
      app.resize(844, 390);
      expect(app.window.SheetStage.getView().scale).toBe(zoomedScale);
      expect(app.window.SheetStage.isAtFit()).toBe(false);
    });

    test('keeps a stage at fit at fit when the phone rotates', () => {
      const app = openEditorWithResizableViewport(390, 844);
      sizeStage(app.document, 390, 600);
      app.window.SheetStage.fit();
      sizeStage(app.document, 844, 390);
      app.resize(844, 390);
      expect(app.window.SheetStage.isAtFit()).toBe(true);
    });
  });

  test('wizard exposes the formats list', () => {
    const { window } = loadApp();
    expect(window.wizard.FORMATS.map((format) => format.id)).toEqual([
      'biglietto', 'striscione', 'certificato', 'segnalibro', 'invito',
    ]);
  });
});

describe('leaving the editor exits fullscreen', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const fullscreenClasses = ['fullscreen-active', 'pseudo-fullscreen', 'rotate-hint-visible'];

  async function enterFullscreen(app) {
    app.document.getElementById('btn-fullscreen').click();
    await flush();
  }

  test.each([
    ['header logo', ({ document }) => document.getElementById('header-logo').click()],
    ['editor home button', ({ document }) => document.getElementById('btn-editor-home').click()],
    ['restart button', ({ document }) => document.getElementById('btn-restart').click()],
    ['exitEditor', ({ window }) => window.editor.exitEditor()],
  ])('%s leaves fullscreen', async (name, leave) => {
    const app = openEditor();
    await enterFullscreen(app);
    expect(app.document.body.classList.contains('fullscreen-active')).toBe(true);
    expect(app.document.body.classList.contains('pseudo-fullscreen')).toBe(true);
    leave(app);
    await flush();
    fullscreenClasses.forEach((className) => {
      expect(app.document.body.classList.contains(className)).toBe(false);
    });
    expect(app.document.getElementById('btn-fullscreen').getAttribute('aria-label')).toBe('Schermo intero');
  });

  test('native fullscreen is exited when leaving the editor', async () => {
    const app = openEditor();
    const { document } = app;
    document.documentElement.requestFullscreen = jest.fn(() => {
      Object.defineProperty(document, 'fullscreenElement', { value: document.documentElement, configurable: true });
      return Promise.resolve();
    });
    document.exitFullscreen = jest.fn(() => {
      Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });
      return Promise.resolve();
    });
    await enterFullscreen(app);
    app.window.editor.exitEditor();
    await flush();
    expect(document.exitFullscreen).toHaveBeenCalledTimes(1);
  });

  test('showing a screen without fullscreen does not call exit', () => {
    const { window, document } = loadApp({ width: 1280, height: 800 });
    document.exitFullscreen = jest.fn(() => Promise.resolve());
    expect(() => window.editor._showMenu()).not.toThrow();
    expect(document.exitFullscreen).not.toHaveBeenCalled();
    fullscreenClasses.forEach((className) => {
      expect(document.body.classList.contains(className)).toBe(false);
    });
  });
});

describe('fullscreen exit button outside the editor', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  function setNativeFullscreen(app, element) {
    Object.defineProperty(app.document, 'fullscreenElement', { value: element, configurable: true });
    app.document.dispatchEvent(new app.window.Event('fullscreenchange'));
  }

  test('is hidden on the home when fullscreen is off', () => {
    const app = openEditor();
    app.window.editor._showMenu();
    expect(app.document.getElementById('btn-fullscreen-exit').hidden).toBe(true);
  });

  test('shows on the home while the document is natively fullscreen and exits it on click', async () => {
    const app = openEditor();
    app.window.editor._showMenu();
    app.document.exitFullscreen = jest.fn(() => {
      setNativeFullscreen(app, null);
      return Promise.resolve();
    });
    const button = app.document.getElementById('btn-fullscreen-exit');
    setNativeFullscreen(app, app.document.documentElement);
    expect(button.hidden).toBe(false);
    button.click();
    await flush();
    expect(app.document.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(button.hidden).toBe(true);
  });

  test('follows the app fullscreen state and leaves pseudo fullscreen on click', async () => {
    const app = openEditor();
    const button = app.document.getElementById('btn-fullscreen-exit');
    app.document.getElementById('btn-fullscreen').click();
    await flush();
    expect(button.hidden).toBe(false);
    button.click();
    await flush();
    expect(app.document.body.classList.contains('fullscreen-active')).toBe(false);
    expect(button.hidden).toBe(true);
  });

  test('is never shown inside the editor', () => {
    expect(readCss('base')).toMatch(/body\[class\*="mode-editor-"\] #btn-fullscreen-exit\s*\{\s*display:\s*none;/);
  });
});

describe('fullscreen button on the home', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const phone = { width: 390, height: 844 };

  const byId = (app, id) => app.document.getElementById(id);
  const enterButtonOf = (app) => byId(app, 'btn-fullscreen-enter');
  const exitButtonOf = (app) => byId(app, 'btn-fullscreen-exit');
  const isFullscreen = (app) => app.document.body.classList.contains('fullscreen-active');

  function setNativeElement(app, element) {
    Object.defineProperty(app.document, 'fullscreenElement', { value: element, configurable: true });
  }

  function changeNativeFullscreen(app, element) {
    setNativeElement(app, element);
    app.document.dispatchEvent(new app.window.Event('fullscreenchange'));
  }

  async function enterFromHome(app) {
    enterButtonOf(app).click();
    await flush();
  }

  test('sits in the header right after the exit button', () => {
    const app = loadApp(phone);
    const button = enterButtonOf(app);
    expect(button.parentElement.matches('.app-header')).toBe(true);
    expect(button.previousElementSibling).toBe(exitButtonOf(app));
    expect(button.getAttribute('aria-label')).toBe('Schermo intero');
    expect(button.querySelector('svg.ui-icon-corners-out')).not.toBeNull();
  });

  test.each([
    [390, 844],
    [844, 390],
  ])('shows on a %ix%i phone, without the exit button', (width, height) => {
    const app = loadApp({ width, height });
    expect(enterButtonOf(app).hidden).toBe(false);
    expect(exitButtonOf(app).hidden).toBe(true);
  });

  test('is absent on the computer', () => {
    expect(enterButtonOf(loadApp({ width: 1280, height: 800 })).hidden).toBe(true);
  });

  test('enters fullscreen without the rotate hint and swaps the buttons', async () => {
    const app = loadApp(phone);
    await enterFromHome(app);
    expect(isFullscreen(app)).toBe(true);
    expect(app.document.body.classList.contains('rotate-hint-visible')).toBe(false);
    expect(enterButtonOf(app).hidden).toBe(true);
    expect(exitButtonOf(app).hidden).toBe(false);
  });

  test('moves the focus to the button that takes the place of the focused one', async () => {
    const app = loadApp(phone);
    enterButtonOf(app).focus();
    await enterFromHome(app);
    expect(app.document.activeElement).toBe(exitButtonOf(app));
    exitButtonOf(app).click();
    await flush();
    expect(app.document.activeElement).toBe(enterButtonOf(app));
  });

  test('leaves the focus on another element', async () => {
    const app = loadApp(phone);
    const card = byId(app, 'path-wizard');
    card.focus();
    await enterFromHome(app);
    expect(app.document.activeElement).toBe(card);
  });

  test.each([
    '_showWizard',
    '_showColora',
    '_showScreenFree',
    '_showDrafts',
    '_showMyTemplates',
    '_showMenu',
  ])('stays on after %s', async (showScreen) => {
    const app = loadApp(phone);
    await enterFromHome(app);
    app.window.editor[showScreen]();
    await flush();
    expect(isFullscreen(app)).toBe(true);
    expect(exitButtonOf(app).hidden).toBe(false);
  });

  test('stays on through the editor', async () => {
    const app = loadApp(phone);
    await enterFromHome(app);
    startEditor(app.window, 'biglietto');
    app.window.editor.exitEditor();
    await flush();
    expect(isFullscreen(app)).toBe(true);
  });

  test('is left from another screen with the exit button', async () => {
    const app = loadApp(phone);
    await enterFromHome(app);
    app.window.editor._showWizard();
    expect(isFullscreen(app)).toBe(true);
    exitButtonOf(app).click();
    await flush();
    expect(isFullscreen(app)).toBe(false);
    expect(enterButtonOf(app).hidden).toBe(false);
  });

  test('belongs to the editor once restarted there', async () => {
    const app = loadApp(phone);
    await enterFromHome(app);
    startEditor(app.window, 'biglietto');
    byId(app, 'btn-fullscreen').click();
    await flush();
    expect(isFullscreen(app)).toBe(false);
    byId(app, 'btn-fullscreen').click();
    await flush();
    expect(isFullscreen(app)).toBe(true);
    app.window.editor.exitEditor();
    await flush();
    expect(isFullscreen(app)).toBe(false);
  });

  test('is not lost when the screen changes during a slow request', async () => {
    const app = loadApp(phone);
    let grantRequest;
    app.document.documentElement.requestFullscreen = jest.fn(() => new Promise((resolve) => {
      grantRequest = resolve;
    }));
    enterButtonOf(app).click();
    app.window.editor._showWizard();
    setNativeElement(app, app.document.documentElement);
    grantRequest();
    await flush();
    expect(isFullscreen(app)).toBe(true);
    app.window.editor._showColora();
    await flush();
    expect(isFullscreen(app)).toBe(true);
  });

  test('swaps the buttons back after a native exit', async () => {
    const app = loadApp(phone);
    app.document.documentElement.requestFullscreen = jest.fn(() => {
      setNativeElement(app, app.document.documentElement);
      return Promise.resolve();
    });
    await enterFromHome(app);
    expect(exitButtonOf(app).hidden).toBe(false);
    changeNativeFullscreen(app, null);
    expect(enterButtonOf(app).hidden).toBe(false);
    expect(exitButtonOf(app).hidden).toBe(true);
  });

  test('gives way to the exit button on a native fullscreen the app did not start', () => {
    const app = loadApp(phone);
    changeNativeFullscreen(app, app.document.documentElement);
    expect(enterButtonOf(app).hidden).toBe(true);
    expect(exitButtonOf(app).hidden).toBe(false);
  });

  test('ends and hides on the computer layout, then comes back on the phone one', async () => {
    const app = openEditorWithResizableViewport(390, 844);
    app.window.editor._showMenu();
    await enterFromHome(app);
    app.resize(1280, 800);
    await flush();
    expect(isFullscreen(app)).toBe(false);
    expect(enterButtonOf(app).hidden).toBe(true);
    app.resize(390, 844);
    expect(enterButtonOf(app).hidden).toBe(false);
  });

  test('CSS keeps it on the home and takes the exit button out of the header rows', () => {
    const css = readCss('base');
    const narrow = mediaBlock(css, '@media (max-width: 760px)');
    expect(ruleBody(css, 'body:not(.mode-menu) #btn-fullscreen-enter')).toMatch(/display:\s*none/);
    const exitRule = ruleBody(narrow, 'body:not(.mode-menu) #btn-fullscreen-exit');
    expect(exitRule).toMatch(/position:\s*absolute/);
    expect(exitRule).toContain('top: calc(14px + env(safe-area-inset-top, 0px))');
    expect(exitRule).toContain('right: max(16px, env(safe-area-inset-right, 0px))');
    expect(ruleBody(narrow, 'body:not(.mode-menu):not([class*="mode-editor-"]) .app-header'))
      .toMatch(/position:\s*relative/);
  });

  test('CSS keeps the header of the other screens out of the phone camera area', () => {
    const css = readCss('base');
    const narrowQuery = '@media (max-width: 760px)';
    const selector = 'body:not(.mode-menu):not([class*="mode-editor-"]) .app-header';
    const wideRule = ruleBody(css.slice(0, css.indexOf(narrowQuery)), selector);
    const narrowRule = ruleBody(mediaBlock(css, narrowQuery), selector);
    [[wideRule, 12, 20], [narrowRule, 10, 16]].forEach(([rule, top, side]) => {
      expect(rule).toContain(`padding-top: calc(${top}px + env(safe-area-inset-top, 0px))`);
      expect(rule).toContain(`padding-right: calc(${side}px + env(safe-area-inset-right, 0px))`);
      expect(rule).toContain(`padding-left: calc(${side}px + env(safe-area-inset-left, 0px))`);
    });
  });
});
