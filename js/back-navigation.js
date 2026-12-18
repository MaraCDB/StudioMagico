(function (root) {
  const sentinelState = { studioMagicoSentinel: true };
  const bodyModeToScreen = [
    ['mode-editor-wizard', 'editor-wizard'],
    ['mode-editor-free', 'editor-free'],
    ['mode-editor-colora', 'editor-colora'],
    ['mode-my-tpls', 'my-tpls'],
    ['mode-drafts', 'drafts'],
    ['mode-colora', 'colora'],
    ['mode-free', 'free'],
    ['mode-menu', 'menu'],
  ];
  const menuReturnScreens = ['wizard-1', 'free', 'colora', 'my-tpls', 'drafts'];
  const previousWizardStep = { 'wizard-2': 1, 'wizard-3': 2 };
  const wizardStepPattern = /^step([123])$/;
  let sentinelArmed = false;
  let editorBackHandler = null;

  function wizardScreen() {
    const activeStep = root.document.querySelector('.wizard-step.active');
    const match = activeStep && wizardStepPattern.exec(activeStep.id);
    return match ? `wizard-${match[1]}` : 'unknown';
  }

  /**
   * Maps the body mode class and the active wizard step to a screen name.
   * @returns {string} 'menu', 'wizard-1' to 'wizard-3', 'free', 'colora', 'my-tpls', 'drafts', 'editor-wizard', 'editor-free', 'editor-colora' or 'unknown'
   */
  function currentScreen() {
    const bodyClasses = root.document.body.classList;
    if (bodyClasses.contains('mode-wizard')) return wizardScreen();
    const entry = bodyModeToScreen.find(([className]) => bodyClasses.contains(className));
    return entry ? entry[1] : 'unknown';
  }

  /**
   * Performs the in-app back for the current screen.
   * @returns {'handled' | 'leave'} 'leave' only on the menu and on an unknown screen
   */
  function handleBack() {
    if (root.document.getElementById('confirm-dialog')) {
      if (root.editor && root.editor._dismissOpenChoiceDialog) {
        root.editor._dismissOpenChoiceDialog();
      } else {
        root.document.querySelectorAll('#confirm-dialog, #confirm-overlay').forEach((element) => element.remove());
      }
      return 'handled';
    }
    if (root.MobileShell && root.MobileShell.isMoreMenuOpen()) {
      root.MobileShell.dismissMoreMenu();
      return 'handled';
    }
    const screen = currentScreen();
    if (screen === 'menu' || screen === 'unknown') return 'leave';
    if (previousWizardStep[screen]) {
      root.wizard.goToStep(previousWizardStep[screen]);
    } else if (menuReturnScreens.includes(screen)) {
      root.editor._showMenu();
    } else if (editorBackHandler) {
      editorBackHandler();
    }
    return 'handled';
  }

  /**
   * Pushes the sentinel history entry unless the current entry already is the sentinel.
   * @returns {void}
   */
  function armSentinel() {
    sentinelArmed = true;
    const currentState = root.history.state;
    if (currentState && currentState.studioMagicoSentinel) return;
    root.history.pushState(sentinelState, '');
  }

  /**
   * Registers the behaviour of the back button on the editor screens.
   * @param {() => void} handler
   * @returns {void}
   */
  function registerEditorBackHandler(handler) {
    editorBackHandler = handler;
  }

  function armOnUserGesture(event) {
    if (event.type === 'keydown' && event.key === 'Escape') return;
    const isTouchPointerDown = event.type === 'pointerdown' && event.pointerType && event.pointerType !== 'mouse';
    if (sentinelArmed || isTouchPointerDown) return;
    armSentinel();
  }

  function warnBeforeUnload(event) {
    if (!currentScreen().startsWith('editor-')) return;
    event.preventDefault();
    event.returnValue = '';
  }

  function handlePopState(event) {
    if (event.state && event.state.studioMagicoSentinel) {
      sentinelArmed = true;
      return;
    }
    sentinelArmed = false;
    if (handleBack() === 'leave') {
      root.history.back();
      return;
    }
    armSentinel();
  }

  /**
   * Wires the gesture listeners that arm the sentinel, the popstate listener and the editor beforeunload warning.
   * @returns {void}
   */
  function init() {
    ['pointerdown', 'pointerup', 'keydown'].forEach((type) => {
      root.document.addEventListener(type, armOnUserGesture, true);
    });
    root.addEventListener('popstate', handlePopState);
    root.addEventListener('beforeunload', warnBeforeUnload);
  }

  root.document.addEventListener('DOMContentLoaded', init);

  root.BackNavigation = {
    currentScreen,
    handleBack,
    armSentinel,
    registerEditorBackHandler,
    init,
  };
})(window);
