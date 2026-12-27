const { readCss } = require('./helpers/read-css');
const { mediaBlock, ruleBody } = require('./helpers/css-rules');
const { loadApp } = require('./helpers/load-app');

const mobileCss = readCss('mobile');
const mobileBlock = mediaBlock(
  mobileCss,
  '@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)'
);
const reducedMotionQuery = '@media (prefers-reduced-motion: reduce)';
const scrollHintReducedMotionBlock =
  mobileBlock
    .split(reducedMotionQuery)
    .slice(1)
    .map((chunk) => mediaBlock(`${reducedMotionQuery}${chunk}`, reducedMotionQuery))
    .find((block) => block.includes('.scroll-hint')) || '';

describe('the phone arrow that says there is more below', () => {
  test('is hidden outside the phone layout', () => {
    const baseRules = mobileCss.slice(0, mobileCss.indexOf('@media'));
    expect(ruleBody(baseRules, '.scroll-hint')).toMatch(/display:\s*none;/);
  });

  test('sits fixed above the anchor on the phone', () => {
    const body = ruleBody(mobileBlock, '.scroll-hint');
    expect(body).toMatch(/position:\s*fixed;/);
    expect(body).toMatch(/display:\s*inline-flex;/);
    expect(body).toMatch(/z-index:\s*30;/);
    expect(body).toMatch(/bottom:\s*calc\(var\(--scroll-hint-offset, 0px\) \+ 12px\);/);
  });

  test('keeps absorbing taps while it fades out', () => {
    const hidden = ruleBody(mobileBlock, '.scroll-hint');
    expect(hidden).toMatch(/visibility:\s*hidden;/);
    expect(hidden).toMatch(/visibility 0s 0\.4s/);
    const visible = ruleBody(mobileBlock, '.scroll-hint.is-visible');
    expect(visible).toMatch(/visibility:\s*visible;/);
    expect(visible).not.toMatch(/0\.4s/);
  });

  test('disappears at once while a screen enters', () => {
    expect(ruleBody(mobileBlock, '.scroll-hint.is-entering')).toMatch(/transition:\s*none;/);
  });

  test.each(['.scroll-hint:hover', '.scroll-hint:active'])('%s does not move', (selector) => {
    expect(ruleBody(mobileBlock, selector)).toMatch(/transform:\s*none;/);
  });

  test('bounces three times, and not at all with reduced motion', () => {
    const icon = '.scroll-hint.is-visible .ui-icon';
    expect(ruleBody(mobileBlock, icon)).toMatch(/animation:\s*scroll-hint-bounce 1\.2s ease-in-out 3;/);
    expect(mediaBlock(mobileBlock, '@keyframes scroll-hint-bounce')).toMatch(/translateY\(4px\)/);
    expect(ruleBody(scrollHintReducedMotionBlock, icon)).toMatch(/animation:\s*none;/);
  });

  test('is a named icon button outside the app frame, hidden at start', () => {
    const { document } = loadApp({ width: 390, height: 844 });
    const button = document.querySelector('body > button#scroll-hint');
    expect(button).not.toBeNull();
    expect(button.getAttribute('aria-label')).toBe('Vai più in basso');
    expect(button.querySelector('svg.ui-icon')).not.toBeNull();
    expect(button.closest('#app-frame')).toBeNull();
    expect(button.classList.contains('is-visible')).toBe(false);
  });
});
