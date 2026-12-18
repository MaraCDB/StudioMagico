const { loadApp, createAppWindow, bootApp } = require('./helpers/load-app');

const mobileViewport = { width: 390, height: 844 };

function pressBack(window) {
  window.dispatchEvent(new window.PopStateEvent('popstate', { state: null }));
}

function activeStepId(document) {
  return document.querySelector('.wizard-step.active').id;
}

function showWizardStep(window, step) {
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.APP_STATE.testi = { titolo: 'Ciao' };
  window.editor._showWizard();
  window.wizard.goToStep(step);
}

function showScreen(window, screen) {
  const screenIds = {
    free: ['screen-free', 'free'],
    colora: ['screen-colora', 'colora'],
    'my-tpls': ['screen-my-templates', 'my-tpls'],
    drafts: ['screen-drafts', 'drafts'],
  };
  const [elementId, mode] = screenIds[screen];
  window.document.getElementById('screen-menu').hidden = true;
  window.document.getElementById(elementId).hidden = false;
  window.editor._setBodyMode(mode);
}

function loadAppWithPushStateSpy() {
  const window = createAppWindow(mobileViewport);
  const pushState = jest.spyOn(window.history, 'pushState');
  bootApp(window);
  return { window, document: window.document, pushState };
}

describe('back navigation', () => {
  afterEach(() => jest.restoreAllMocks());

  test('currentScreen maps body mode and wizard step', () => {
    const { window, document } = loadApp(mobileViewport);
    showWizardStep(window, 2);
    expect(document.body.classList.contains('mode-wizard')).toBe(true);
    expect(window.BackNavigation.currentScreen()).toBe('wizard-2');
    window.editor._showMenu();
    expect(window.BackNavigation.currentScreen()).toBe('menu');
    window.editor._setBodyMode('editor-colora');
    expect(window.BackNavigation.currentScreen()).toBe('editor-colora');
  });

  test('back on wizard step 3 goes to step 2 and keeps choices', () => {
    const { window, document } = loadApp(mobileViewport);
    showWizardStep(window, 3);
    expect(activeStepId(document)).toBe('step3');
    pressBack(window);
    expect(activeStepId(document)).toBe('step2');
    expect(window.APP_STATE.tipo).toBe('biglietto');
    expect(window.APP_STATE.template).toBe(window.TEMPLATES.biglietto[0]);
    expect(window.APP_STATE.testi.titolo).toBe('Ciao');
  });

  test('back on wizard step 2 goes to step 1', () => {
    const { window, document } = loadApp(mobileViewport);
    showWizardStep(window, 2);
    pressBack(window);
    expect(activeStepId(document)).toBe('step1');
  });

  describe.each(['wizard-1', 'free', 'colora', 'my-tpls', 'drafts'])('back on %s', (screen) => {
    test('shows the menu', () => {
      const { window, document } = loadApp(mobileViewport);
      if (screen === 'wizard-1') showWizardStep(window, 1);
      else showScreen(window, screen);
      expect(window.BackNavigation.currentScreen()).toBe(screen);
      pressBack(window);
      expect(document.getElementById('screen-menu').hidden).toBe(false);
      expect(document.body.classList.contains('mode-menu')).toBe(true);
    });
  });

  test('back on the menu leaves the site', () => {
    const { window, document } = loadApp(mobileViewport);
    window.editor._showMenu();
    const back = jest.spyOn(window.history, 'back').mockImplementation(() => {});
    pressBack(window);
    expect(back).toHaveBeenCalledTimes(1);
    expect(document.getElementById('screen-menu').hidden).toBe(false);
  });

  test('back with the more menu open only closes it', () => {
    const { window, document } = loadApp(mobileViewport);
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    expect(window.BackNavigation.currentScreen()).toBe('editor-wizard');
    document.getElementById('btn-more').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.MobileShell.isMoreMenuOpen()).toBe(true);
    pressBack(window);
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    expect(window.BackNavigation.currentScreen()).toBe('editor-wizard');
    expect(document.getElementById('editor').hidden).toBe(false);
  });

  test.each(['my-tpls', 'drafts'])('back on %s with a confirm open closes it and stays', (screen) => {
    const { window, document } = loadApp(mobileViewport);
    const screenElementIds = { 'my-tpls': 'screen-my-templates', drafts: 'screen-drafts' };
    const onYes = jest.fn();
    showScreen(window, screen);
    window.editor._showConfirmDialog('Eliminare?', 'Sì', 'No', onYes);
    expect(document.getElementById('confirm-dialog')).not.toBeNull();
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('confirm-overlay')).toBeNull();
    expect(window.BackNavigation.currentScreen()).toBe(screen);
    expect(document.getElementById(screenElementIds[screen]).hidden).toBe(false);
    expect(onYes).not.toHaveBeenCalled();
    pressBack(window);
    expect(window.BackNavigation.currentScreen()).toBe('menu');
  });

  test('back with a confirm open returns focus to its opener and runs onDismiss', () => {
    const { window, document } = loadApp(mobileViewport);
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const onDismiss = jest.fn();
    window.editor._showChoiceDialog('Vuoi uscire?', [{ label: 'Resta', className: 'confirm-btn-no' }], onDismiss);
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(window.editor._dismissOpenChoiceDialog).toBeNull();
  });

  test('back with the more menu open closes it and focuses the trigger', () => {
    const { window, document } = loadApp(mobileViewport);
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    window.MobileShell.openMoreMenu();
    pressBack(window);
    expect(window.MobileShell.isMoreMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(document.getElementById('btn-more'));
  });

  test('back with confirm and more menu open closes only the confirm', () => {
    const { window, document } = loadApp(mobileViewport);
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    window.MobileShell.openMoreMenu();
    window.editor._showConfirmDialog('Eliminare?', 'Sì', 'No', jest.fn());
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('confirm-overlay')).toBeNull();
    expect(window.MobileShell.isMoreMenuOpen()).toBe(true);
  });

  test('editor screens are handled without leaving until a handler is registered', () => {
    const { window } = loadApp(mobileViewport);
    window.editor._setBodyMode('editor-free');
    window.editor.saveSnapshot();
    expect(window.BackNavigation.handleBack()).toBe('handled');
    expect(window.BackNavigation.currentScreen()).toBe('editor-free');
  });

  test('editor screens call the registered handler', () => {
    const { window } = loadApp(mobileViewport);
    const handler = jest.fn();
    window.BackNavigation.registerEditorBackHandler(handler);
    window.editor._setBodyMode('editor-wizard');
    expect(window.BackNavigation.handleBack()).toBe('handled');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('unknown screen leaves', () => {
    const { window, document } = loadApp(mobileViewport);
    [...document.body.classList]
      .filter((className) => className.startsWith('mode-'))
      .forEach((className) => document.body.classList.remove(className));
    expect(window.BackNavigation.currentScreen()).toBe('unknown');
    expect(window.BackNavigation.handleBack()).toBe('leave');
  });

  describe('sentinel', () => {
    test('forward onto the sentinel does nothing', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      showWizardStep(window, 2);
      pushState.mockClear();
      window.dispatchEvent(new window.PopStateEvent('popstate', { state: { studioMagicoSentinel: true } }));
      expect(activeStepId(document)).toBe('step2');
      expect(pushState).not.toHaveBeenCalled();
    });

    test('escape does not arm the sentinel', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(pushState).not.toHaveBeenCalled();
      document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', bubbles: true }));
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    test('pen pointerdown does not arm, pen pointerup does', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      const penEvent = (type) => {
        const event = new window.Event(type, { bubbles: true });
        Object.defineProperty(event, 'pointerType', { value: 'pen' });
        return event;
      };
      document.dispatchEvent(penEvent('pointerdown'));
      expect(pushState).not.toHaveBeenCalled();
      document.dispatchEvent(penEvent('pointerup'));
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    test('arms on first pointerdown, not before', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      expect(pushState).not.toHaveBeenCalled();
      document.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
      expect(pushState).toHaveBeenCalledTimes(1);
      expect(pushState.mock.calls[0][0]).toEqual({ studioMagicoSentinel: true });
      document.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    test('arms on first keydown', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', bubbles: true }));
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    test('a touch pointerdown does not arm, the following pointerup does', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      const touchDown = new window.Event('pointerdown', { bubbles: true });
      Object.defineProperty(touchDown, 'pointerType', { value: 'touch' });
      document.dispatchEvent(touchDown);
      expect(pushState).not.toHaveBeenCalled();
      document.dispatchEvent(new window.Event('pointerup', { bubbles: true }));
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    test('armSentinel does not push twice when the sentinel is the current entry', () => {
      const { window, pushState } = loadAppWithPushStateSpy();
      window.BackNavigation.armSentinel();
      expect(pushState).toHaveBeenCalledTimes(1);
      window.history.replaceState({ studioMagicoSentinel: true }, '');
      window.BackNavigation.armSentinel();
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    test('re-arms after a handled back, not after leaving', () => {
      const { window, document, pushState } = loadAppWithPushStateSpy();
      showWizardStep(window, 3);
      document.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
      window.history.replaceState(null, '');
      expect(pushState).toHaveBeenCalledTimes(1);
      pressBack(window);
      expect(pushState).toHaveBeenCalledTimes(2);

      window.editor._showMenu();
      jest.spyOn(window.history, 'back').mockImplementation(() => {});
      pressBack(window);
      expect(pushState).toHaveBeenCalledTimes(2);
    });
  });
});
