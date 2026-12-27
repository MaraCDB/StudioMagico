(function (root) {
  const visibleClass = 'is-visible';
  const enteringClass = 'is-entering';
  const offsetProperty = '--scroll-hint-offset';
  const navigationRowSelector = '#wizard .nav-buttons, #screen-free .nav-buttons';
  const enteringSelector = '.wizard-step, .free-container';
  const typingSelector = 'textarea, input[type="text"], input[type="number"]';
  const observedSectionIds = ['step1', 'step2', 'step3', 'screen-free'];
  const minimumRemainingPixels = 24;
  const scrolledScreenFraction = 0.85;
  let hint = null;
  let isUpdatePending = false;

  function readPrefersReducedMotion() {
    try {
      return Boolean(root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function findNavigationRow() {
    const rows = [...root.document.querySelectorAll(navigationRowSelector)];
    return rows.find((row) => row.getClientRects().length > 0);
  }

  function measure(row) {
    const rowBox = row.getBoundingClientRect();
    const contentBox = row.previousElementSibling.getBoundingClientRect();
    return {
      remaining: Math.max(contentBox.bottom - rowBox.top, rowBox.bottom - root.innerHeight),
      anchor: Math.min(rowBox.top, root.innerHeight),
    };
  }

  function isEntering(row) {
    const screen = row.closest(enteringSelector);
    if (typeof screen.getAnimations !== 'function') return false;
    return screen.getAnimations().some((animation) => animation.playState === 'running');
  }

  function isTyping() {
    return Boolean(root.document.activeElement?.matches(typingSelector));
  }

  function update() {
    const row = root.LayoutMode.isMobile() ? findNavigationRow() : undefined;
    const measures = row && measure(row);
    const isScreenEntering = Boolean(row) && isEntering(row);
    const isVisible = Boolean(measures)
      && measures.remaining > minimumRemainingPixels
      && !isTyping()
      && !isScreenEntering;
    hint.classList.toggle(enteringClass, isScreenEntering);
    hint.classList.toggle(visibleClass, isVisible);
    if (isVisible) hint.style.setProperty(offsetProperty, `${root.innerHeight - measures.anchor}px`);
  }

  function scheduleUpdate() {
    if (isUpdatePending) return;
    isUpdatePending = true;
    root.requestAnimationFrame(() => {
      isUpdatePending = false;
      update();
    });
  }

  function scrollDown() {
    const row = findNavigationRow();
    if (!row) return;
    const behavior = readPrefersReducedMotion() ? 'auto' : 'smooth';
    root.scrollBy({ top: measure(row).anchor * scrolledScreenFraction, behavior });
  }

  function observeSectionSizes() {
    if (typeof root.ResizeObserver !== 'function') return;
    const observer = new root.ResizeObserver(update);
    observedSectionIds.forEach((id) => observer.observe(root.document.getElementById(id)));
  }

  function init() {
    hint = root.document.getElementById('scroll-hint');
    hint.addEventListener('click', scrollDown);
    root.addEventListener('scroll', scheduleUpdate, { passive: true });
    root.addEventListener('resize', scheduleUpdate);
    ['focusin', 'focusout', 'animationend', 'animationcancel'].forEach((type) => {
      root.document.addEventListener(type, scheduleUpdate);
    });
    observeSectionSizes();
  }

  root.document.addEventListener('DOMContentLoaded', init);
})(typeof window !== 'undefined' ? window : globalThis);
