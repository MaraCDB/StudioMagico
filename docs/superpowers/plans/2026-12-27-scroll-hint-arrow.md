# Phone Scroll Hint Arrow (SMG-59) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the phone, an arrow in the three wizard steps and in "Crea libero" shows that content remains below, and a tap scrolls to it.

**Architecture:** One static button, a child of `body` outside `#app-frame`, hidden by default in CSS. A new self-starting module, `js/scroll-hint.js`, reads the geometry of the visible navigation row, toggles the class `is-visible` and sets one CSS variable for the position. No existing module changes.

**Tech Stack:** plain browser JavaScript and CSS, Jest with jsdom, no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-27-scroll-hint-arrow-design.md`. Read it before any task.

## Global Constraints

- Branch `feat/wood-table-redesign`, no worktree, no other branch. No code before the owner's ok to this plan.
- Exact values: threshold 24 px, gap 12 px, jump 85%, z-index 30, bounce 4 px in 1.2 s three times, fade 0.2 s, taps absorbed for 0.4 s.
- Phone only. Computer, home, Colora, drafts, templates, editor and print stay as they are.
- Do not touch `@page`, `--print-scale` or `css/print.css`.
- English identifiers. No code comments, except JSDoc on public functions.
- Code first, then its tests, then one run of the named suites before the commit. No red-green loop.
- After any change in `js/` or `css/`: `npm run stamp`, then stage `index.html`.
- Stage files by name. Never stage `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG` or `wizard_cards/`.
- No `Co-Authored-By` trailer that names Claude or Anthropic.
- Lint and tests run only through the `gate-runner` agent, never while a browser is working. Shell commands that contain the word "jest" are blocked by a hook: use `npm test -- <files>`. `--findRelatedTests` finds nothing in this repo: name the suites.
- The server on port 8765 is already running: do not start or stop it.

## Review Focus

1. A step change while the arrow is visible must not show it over the entering step (Task 2, "entrance animation").
2. A quick second tap on the disappearing arrow must not reach the card underneath (Task 1, "taps absorbed"; Task 2, "hiding keeps the offset").
3. A tap that arrives when the screen has just changed must not throw (Task 2, "tap without a row").
4. After typing, leaving the field must bring the arrow back without a scroll (Task 2, "typing").
5. Content that grows without any event must bring the arrow back (Task 2, "size change").

---

### Task 1: Button and style

**Files:**
- Modify: `index.html:435` (after `#rotate-hint`), `css/mobile.css:3` and `css/mobile.css:453` (after the reduced-motion rule of `.rotate-hint-icon`, inside the first mobile block)
- Create: `tests/scroll-hint-css.test.js`

**Interfaces:**
- Produces: `button#scroll-hint`, shown by the class `is-visible`; CSS variable `--scroll-hint-offset` on the button, in px, the distance from the bottom of the viewport to the anchor.

- [ ] **Step 1: Add the button to `index.html`**

```html
<button type="button" id="scroll-hint" class="scroll-hint ui-sticker ui-sticker-icon-only" aria-label="Vai più in basso"><span data-icon="arrow-down" aria-hidden="true"></span></button>
```

`js/editor.js` already fills every `data-icon` at start.

- [ ] **Step 2: Add the style to `css/mobile.css`**

Outside the media blocks, next to `.rotate-hint`: `.scroll-hint { display: none; }`. Inside the first mobile block:

```css
.scroll-hint {
  position: fixed;
  bottom: calc(var(--scroll-hint-offset, 0px) + 12px);
  left: 50%;
  z-index: 30;
  display: inline-flex;
  margin-left: calc(var(--ui-touch-target) / -2);
  background: var(--ui-paper);
  border-radius: 50%;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s ease, visibility 0s 0.4s;
}

.scroll-hint:hover,
.scroll-hint:active {
  transform: none;
}

.scroll-hint.is-visible {
  opacity: 1;
  visibility: visible;
  transition: opacity 0.2s ease;
}

.scroll-hint.is-visible .ui-icon {
  animation: scroll-hint-bounce 1.2s ease-in-out 3;
}

@keyframes scroll-hint-bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(4px); }
}

@media (prefers-reduced-motion: reduce) {
  .scroll-hint.is-visible .ui-icon {
    animation: none;
  }
}
```

- [ ] **Step 3: Write `tests/scroll-hint-css.test.js`** with `mediaBlock` and `ruleBody` from `tests/helpers/css-rules.js`, `readCss` from `tests/helpers/read-css.js` and `loadApp`

| Test | Assertions |
|---|---|
| hidden outside the phone layout | the text of `mobile.css` before the first `@media` has `display: none` for `.scroll-hint` |
| place on the phone | in the first mobile block: `position: fixed`, `z-index: 30`, `bottom: calc(var(--scroll-hint-offset, 0px) + 12px)` |
| taps absorbed while it fades | `.scroll-hint` there has `visibility: hidden` and `visibility 0s 0.4s`; `.scroll-hint.is-visible` has `visibility: visible` and no `0.4s` |
| no hover or press movement | `.scroll-hint:hover` and `.scroll-hint:active` have `transform: none` |
| bounce | the visible icon has `1.2s ease-in-out 3`; in the reduced-motion block that contains it, `animation: none` |
| markup | `loadApp({ width: 390, height: 844 })`: `body > button#scroll-hint` exists, has `aria-label` "Vai più in basso", contains `svg.ui-icon`, is outside `#app-frame`, has no class `is-visible` |

- [ ] **Step 4: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/scroll-hint-css.test.js tests/no-legacy-style.test.js tests/base-css.test.js tests/chrome-no-emoji.test.js tests/print-css.test.js tests/dialog-layers.test.js tests/a11y-polish.test.js tests/desktop-frame.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes.

- [ ] **Step 5: Commit**

```bash
git add index.html css/mobile.css tests/scroll-hint-css.test.js
git commit -m "feat(wizard): add the scroll hint button and its style (SMG-59)"
```

---

### Task 2: The module

**Files:**
- Create: `js/scroll-hint.js`, `tests/scroll-hint.test.js`
- Modify: `index.html:456` (script tag right after `js/layout-mode.js`; `npm run stamp` adds the version)

**Interfaces:**
- Consumes: `#scroll-hint`, `is-visible`, `--scroll-hint-offset` (Task 1); `LayoutMode.isMobile(): boolean`.
- Produces: nothing for other modules. It starts itself with `root.document.addEventListener('DOMContentLoaded', init)`, like `js/back-navigation.js`, and exports nothing.

- [ ] **Step 1: Write `js/scroll-hint.js`**, wrapped like `js/pedina-tap.js`

| Function | Rule |
|---|---|
| `findNavigationRow(): HTMLElement \| undefined` | first of `#wizard .nav-buttons, #screen-free .nav-buttons` with `getClientRects().length > 0` |
| `measure(row): { remaining: number, anchor: number }` | with `content = row.previousElementSibling`: `remaining = max(content.bottom - row.top, row.bottom - innerHeight)`, `anchor = min(row.top, innerHeight)` |
| `isEntering(row): boolean` | an animation of `row.closest('.wizard-step, .free-container')` has `playState === 'running'`; `false` when `getAnimations` is not a function. Call it without `subtree` |
| `isTyping(): boolean` | the active element matches `textarea, input[type="text"], input[type="number"]` |
| `update(): void` | toggles `is-visible` with the five conditions of the spec. Sets `--scroll-hint-offset` to `innerHeight - anchor` px only when visible |
| `scheduleUpdate(): void` | runs `update` once in the next `requestAnimationFrame`, however many times it is called before |
| `scrollDown(): void` | no row: return. Otherwise `root.scrollBy({ top: anchor * 0.85, behavior })`, with `behavior` `'auto'` under reduced motion and `'smooth'` otherwise |

`init` binds the click to `scrollDown` and `scheduleUpdate` to: window `scroll` (passive) and `resize`; document `focusin`, `focusout`, `animationend`, `animationcancel`; one `root.ResizeObserver`, behind a `typeof` check, on `#step1`, `#step2`, `#step3` and `#screen-free`.

Read `prefers-reduced-motion` at each tap and inside `try/catch`, as `js/pedina-tap.js:6` does: `tests/helpers/load-app.js` throws on that query. Use `innerHeight`, not `clientHeight`: it follows the browser bars.

- [ ] **Step 2: Write `tests/scroll-hint.test.js`**

Setup: `loadApp({ width: 390, height: 700 })`, `window.scrollBy = jest.fn()`. A helper `layOut(row, { contentBottom, rowTop, rowBottom })` stubs `getClientRects` on the row and `getBoundingClientRect` on the row and on its previous sibling. Call it after `goToStep`, which rebuilds the row. After each trigger wait for one `requestAnimationFrame`.

```js
test.each([
  ['sticky row covering 25 px', { contentBottom: 655, rowTop: 630, rowBottom: 700 }, true],
  ['sticky row covering 24 px', { contentBottom: 654, rowTop: 630, rowBottom: 700 }, false],
  ['row 25 px below the screen', { contentBottom: 0, rowTop: 655, rowBottom: 725 }, true],
  ['row 24 px below the screen', { contentBottom: 0, rowTop: 654, rowBottom: 724 }, false],
])('%s: visible %s', async (name, box, visible) => {
  layOut(stepRow(), box);
  window.dispatchEvent(new window.Event('scroll'));
  await nextFrame();
  expect(hint().classList.contains('is-visible')).toBe(visible);
});
```

| Test | Assertions |
|---|---|
| the four screens | `test.each` over steps 1, 2, 3 and `#screen-free`: visible with content below |
| Crea libero with "Tinta unita" | the previous sibling is hidden and its rectangle is all zeros, row at 929 to 999: visible, offset `0px` |
| no row | nothing laid out (home): not visible |
| Colora | only `#screen-colora .nav-buttons` laid out: not visible |
| computer | 1280x800, row laid out with content below: not visible |
| offset in the wizard | row top 630, height 700: `--scroll-hint-offset` is `70px` |
| hiding keeps the offset | then content bottom 630 and row top 624: not visible, offset still `70px` |
| entrance animation | step section with `getAnimations` returning one `running`: not visible; the same one `finished` still in the list, then `animationend`: visible |
| cancelled entrance | `running`, then an empty list and `animationcancel`: visible |
| no `getAnimations` | visible at once |
| typing | `test.each` over a text input, a textarea and a number input: focus hides, blur shows again, with no scroll event |
| colour input | focus on `#bg-custom`: still visible |
| tap | row top 630: `scrollBy` called once with `{ top: 535.5, behavior: 'smooth' }` |
| tap with the row below the screen | row top 929: `top` is 595 |
| tap with reduced motion | `matchMedia` stub that matches the reduced query: `behavior` `'auto'` |
| tap without a row | no call, no error |
| resize | `innerHeight` 390 and row top 328, then `resize`: offset `62px` |
| size change | app booted with a fake `ResizeObserver` (`createAppWindow`, then `bootApp`): it observes exactly the four sections, and its callback makes the arrow visible |
| one update per frame | three `scroll` events before the frame: `requestAnimationFrame` called once |

- [ ] **Step 3: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/scroll-hint.test.js tests/scroll-hint-css.test.js tests/wizard-mobile.test.js tests/wizard-double-tap.test.js tests/wizard-live-preview.test.js tests/layout-mode.test.js tests/back-navigation.test.js tests/mobile-shell.test.js tests/fullscreen.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes, existing tests unchanged.

- [ ] **Step 4: Commit**

```bash
git add js/scroll-hint.js index.html tests/scroll-hint.test.js
git commit -m "feat(wizard): show an arrow on the phone when content remains below (SMG-59)"
```

---

### Task 3: Verification and publication

**Files:** none, unless the checks find a defect.

- [ ] **Step 1: Review the whole diff** from the plan commit to HEAD against the spec and this plan. Fix Critical and Important findings before going on. No security review: the change touches no route, token, user text or external call.

- [ ] **Step 2: Browser check** with a `browser` agent and touch emulation at 390x844, 390x700, 360x640, 667x375 and 844x390. After opening a screen wait at least 1.2 s before measuring.
  - Steps 1, 2, 3 and Crea libero: visible exactly when more than 24 px remain, 12 px above the row or the screen edge, no overlap with the buttons of the row, gone at the end.
  - Taps reach the end without skipping content. After a tap the distance is still 12 px.
  - During the entrance of each screen, sampled at every frame, the arrow is never visible.
  - Double taps at 80, 200 and 350 ms: the step does not change and no card gets selected.
  - "Misura libera" and "Sfumatura" bring it back when the content grows. Focus in a text and in a number field hides it, blur brings it back.
  - Rotation with step 3 open, in both directions: right place, no scroll.
  - Three bounces, then still. With reduced motion: no bounce, instant scroll, visible at once.
  - Absent on home, Colora, drafts, templates, editor, print preview, and on the computer at 1440x900.
  - No sideways overflow, no console errors.

- [ ] **Step 3: Full gates** with `gate-runner`, after the browser has finished: `npm run lint`, then `npm test -- --maxWorkers=1`.
Expected: lint exits 0 and the whole suite passes. The baseline on `2031c90` is 2062 tests; this plan adds 2 suites. The repo has no build or type check.

- [ ] **Step 4: Save the state** in the project memory (`scroll-hint-arrow.md`) and in Archivist `phone-scroll-hint-arrow`.

- [ ] **Step 5: Publish**, only if Steps 1 to 3 are all green: push `feat/wood-table-redesign`, fast-forward `main` to it and push `main`. Check that the live site serves the new asset versions.

- [ ] **Step 6: Board.** Move SMG-59 to `in-review` with commits, tests and browser evidence, and a comment with the owner's test steps on the phone, upright and sideways, including the keyboard and the browser bars. It goes to `done` only after that test.
