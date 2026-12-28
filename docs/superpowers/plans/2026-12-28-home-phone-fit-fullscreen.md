# Phone Home Fit and Fullscreen Button (SMG-61) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the phone the whole home is visible, upright and sideways, at every size of the spec, and a "Schermo intero" button on the home starts a fullscreen that stays on between screens.

**Architecture:** Two new media blocks and a few changed values in `css/home.css` make the home fit; the shared `clamp()` minimums stay as they are. `FullscreenMode.enter()` gets one option that skips the orientation lock and marks the fullscreen as "keeps across screens". `js/mobile-shell.js` owns the new button and decides, at a screen change, whether to leave fullscreen.

**Tech Stack:** plain browser JavaScript and CSS, Jest with jsdom, no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-28-home-phone-fit-fullscreen-design.md`. Read it before any task.

## Global Constraints

- Branch `feat/wood-table-redesign`, no worktree, no other branch. No code before the owner's ok to this plan. After the ok, commit the spec and this plan alone (`docs: add the design and plan of the phone home fit and fullscreen button (SMG-61)`): that is the plan commit named in Task 4.
- Phone means `LayoutMode.isMobile()`: `(max-width: 760px), (orientation: landscape) and (max-height: 500px)`.
- Exact copy: button `aria-label="Schermo intero"`; note label `Bozze`; `I miei modelli` does not change.
- Do not lower the shared `clamp()` minimums of `css/home.css`. Do not touch `@page`, `--print-scale` or `css/print.css`.
- In `css/home.css`, `var()` may use only the tokens `--ui-*`, `--board-*`, `--frame-edge`, `--card-tilt`, `--banner-notch`.
- English identifiers. No code comments, except JSDoc on public functions.
- Code first, then its tests, then one run of the named suites before the commit. No red-green loop.
- After any change in `js/` or `css/`: `npm run stamp`, then stage `index.html`.
- Stage files by name. Never stage `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG` or `wizard_cards/`.
- No `Co-Authored-By` trailer that names Claude or Anthropic.
- Lint and tests run only through the `gate-runner` agent, never while a browser is working. Shell commands that contain the word "jest" are blocked by a hook: use `npm test -- <files>`. `--findRelatedTests` finds nothing in this repo: name the suites.
- The server on port 8765 is already running: do not start or stop it.

## Review Focus

1. A tap on a card right after the fullscreen tap, before the browser has answered, must not lose the fullscreen (Task 3, "slow request").
2. Leaving with the Android back gesture must bring the enter button back and forget the "keeps across screens" mark (Task 2, "native exit"; Task 3, "native exit on the home").
3. Started from the home, switched off and on again in the editor: now it belongs to the editor and closes on leaving it (Task 3, "restarted in the editor").
4. Turning the phone during a fullscreen started from the home must not show the rotate hint (Task 2, "no hint").
5. A browser without the Fullscreen API must behave the same with the pseudo-fullscreen (Task 2, "pseudo mode").

---

### Task 1: The home fits, and "Bozze"

**Files:**
- Modify: `css/home.css:392-454` (portrait block) and right after it, before `@media (prefers-reduced-motion: reduce)`
- Modify: `index.html:95`, `index.html:410`, `js/editor.js:5877`
- Test: `tests/home-screen.test.js:148`, `:357-377`, `:509`

**Interfaces:**
- Consumes: nothing.
- Produces: `.menu-extras` leaves a free corner for `#lab-link`; the top right corner stays free for Task 3.

- [ ] **Step 1: Change three values in the existing portrait block**

| Rule | From | To |
|---|---|---|
| `.menu-paths` | `gap: clamp(6px, 1.2cqh, 16px)` | `gap: 15px` |
| `.pedina-box` | `height: clamp(56px, 11cqh, 120px)` | `height: clamp(56px, calc(11cqh - 6px), 120px)` |
| `.menu-extras` and its `@container (max-width: 375px)` | the pair | the two rules below |

```css
.menu-extras {
  justify-content: flex-start;
  gap: clamp(6px, 1.4cqh, 14px);
  padding-right: calc(clamp(44px, 6cqh, 60px) + 8px);
}

@container (min-width: 340px) {
  .menu-extras {
    justify-content: center;
    padding-left: calc(clamp(44px, 6cqh, 60px) + 8px);
  }
}
```

The `@container` rule must come after the `.menu-extras` rule, or it loses. Do not merge it with the existing `@container (min-width: 340px)` of the banner, which comes earlier.

- [ ] **Step 2: Add the two blocks right after the portrait block, in this order**

```css
@media (max-width: 760px) and (max-height: 620px) and (orientation: portrait), (max-width: 351px) and (orientation: portrait) {
  .path-card {
    width: min(58cqw, 240px);
    padding: 12px 10px 8px;
  }

  .pedina-box {
    height: clamp(36px, calc((100cqh - 410px) / 3), 68px);
  }
}

@media (orientation: landscape) and (max-height: 320px) {
  .menu-banner {
    --banner-height: 34px;
    --banner-font-size: 20px;
  }

  .menu-paths {
    margin-top: 10px;
  }

  #path-wizard,
  #path-colora,
  #path-free {
    margin-top: 0;
  }

  .path-card {
    max-width: calc((100cqw - 190px) / 3);
    padding: 12px 10px 6px;
  }

  .pedina-box {
    height: clamp(40px, calc(100cqh - 174px), 96px);
  }

  .pedina .path-name {
    margin-top: 4px;
    font-size: 16px;
  }

  .note {
    padding-block: 4px;
  }

  .menu-extra-icon {
    width: 28px;
  }
}
```

351 and not 339: with the touch frame the container is 12 px narrower than the window, so the notes stay left-aligned up to a window of 351 px.

- [ ] **Step 3: Rename the note** to `Bozze` in the three places: the label at `index.html:95`, the dialog text at `index.html:410` (`dal menu "Bozze"`), the `aria-label` prefix at `js/editor.js:5877`.

- [ ] **Step 4: Update `tests/home-screen.test.js`**

| Test | Change |
|---|---|
| `extras keep their icon, label and count` | label `Bozze` |
| `drafts note shows the bare count and says it` | `Bozze, 1 bozza salvata` and `Bozze, 3 bozze salvate` |
| `portrait sizes follow the screen height` | the new `gap: 15px` and `height: clamp(56px, calc(11cqh - 6px), 120px)` |
| `notes on narrow phones leave room for the lab logo` | replaced by `notes leave the lab corner free in portrait`: `.menu-extras` in the block has `justify-content: flex-start` and `padding-right: calc(clamp(44px, 6cqh, 60px) + 8px)`; an `@container (min-width: 340px)` holding `.menu-extras` has `justify-content: center` and the same value as `padding-left`, and its index in the block is greater than the index of the `.menu-extras` rule |
| new: `the old drafts label is gone` | `index.html` and `js/editor.js` do not contain `Riprendi bozza` |
| new: `compact portrait block` | the block with the exact query of Step 2 has `width: min(58cqw, 240px)`, `padding: 12px 10px 8px`, `height: clamp(36px, calc((100cqh - 410px) / 3), 68px)`, and comes after the portrait block |
| new: `low landscape block` | the block `(orientation: landscape) and (max-height: 320px)` has `--banner-height: 34px`, `max-width: calc((100cqw - 190px) / 3)`, `height: clamp(40px, calc(100cqh - 174px), 96px)`, `padding-block: 4px`, and no `min-height` |

The shared minimums stay pinned by the existing test `board sizes interpolate between phone and tablet`: do not change it.

- [ ] **Step 5: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/home-screen.test.js tests/board-css.test.js tests/no-legacy-style.test.js tests/chrome-no-emoji.test.js tests/asset-versions.test.js tests/app-smoke.test.js`
Expected: lint exits 0, every suite passes.

- [ ] **Step 6: Commit**

```bash
git add css/home.css index.html js/editor.js tests/home-screen.test.js
git commit -m "fix(home): show the whole home on every phone size and rename the drafts note (SMG-61)"
```

---

### Task 2: A fullscreen that keeps across screens

**Files:**
- Modify: `js/fullscreen.js:18` (JSDoc of `create`: the new types of `enter` and `getState`), `:33-41`, `:86-91`, `:93-103`
- Test: `tests/fullscreen.test.js`

**Interfaces:**
- Produces:
  - `enter({ keepAcrossScreens = false }: { keepAcrossScreens?: boolean } = {}): Promise<void>`
  - `getState(): { active, native, pseudo, showRotateHint, keepsAcrossScreens: boolean }`
  - `toggle()` does not change and always enters without the option.

- [ ] **Step 1: Implement the option in `js/fullscreen.js`**

| Point | Rule |
|---|---|
| `enter` with `keepAcrossScreens: true` | the rotate hint counts as already dismissed; `lockLandscape()` is not called |
| `enter` without it | exactly as today |
| `keepsAcrossScreens` | set together with `active = true`, after the native request has answered; set back to `false` in `reset()` |

- [ ] **Step 2: Add the tests to `tests/fullscreen.test.js`**, with the existing `createFakes`

| Test | Assertions |
|---|---|
| kept fullscreen does not lock | `enter({ keepAcrossScreens: true })`: `requestFullscreen` called once, `orientation.lock` never called, state `{ active: true, native: true, keepsAcrossScreens: true }` |
| no hint | the same in portrait: `showRotateHint` is `false`; still `false` after `setPortrait(false)` and `setPortrait(true)` |
| pseudo mode | `nativeApi: false`: `{ active: true, pseudo: true, keepsAcrossScreens: true, showRotateHint: false }` |
| plain enter | `enter()` and `toggle()`: `keepsAcrossScreens` is `false`, `lock` called with `'landscape'` |
| exit forgets the mark | kept enter, `exit()`: `keepsAcrossScreens` is `false`; then `enter()` in portrait: `showRotateHint` is `true`, `keepsAcrossScreens` is `false` |
| native exit | kept enter, `nativeExit()`: `{ active: false, keepsAcrossScreens: false }` |

- [ ] **Step 3: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/fullscreen.test.js tests/mobile-shell.test.js tests/a11y-polish.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes, existing tests unchanged.

- [ ] **Step 4: Commit**

```bash
git add js/fullscreen.js index.html tests/fullscreen.test.js
git commit -m "feat(fullscreen): allow a fullscreen that does not lock the screen and keeps across screens (SMG-61)"
```

---

### Task 3: The button on the home

**Files:**
- Modify: `index.html:58` (new button right after `#btn-fullscreen-exit`), `css/base.css:266-273` and `:611-617`, `css/home.css:95`, `js/mobile-shell.js:302-363` and `:376`, `js/editor.js:4718-4735`
- Test: `tests/mobile-shell.test.js`, `tests/home-screen.test.js:294`

**Interfaces:**
- Consumes: `enter({ keepAcrossScreens: true })` and `getState().keepsAcrossScreens` (Task 2).
- Produces: `button#btn-fullscreen-enter`; `MobileShell.exitFullscreenOnScreenChange(): void`, which replaces the exported `MobileShell.exitFullscreen`.

- [ ] **Step 1: Add the button to `index.html`**

```html
<button type="button" id="btn-fullscreen-enter" class="ui-sticker ui-sticker-icon-only" aria-label="Schermo intero" hidden><span data-icon="corners-out" aria-hidden="true"></span></button>
```

It goes after the exit button: a test pins the element that follows the header logo and the steps.

- [ ] **Step 2: Style it**

In `css/home.css:95` add `body.mode-menu #btn-fullscreen-enter` to the selector list of `body.mode-menu #btn-fullscreen-exit`, before it. In `css/base.css`:

```css
#btn-fullscreen-enter[hidden],
body:not(.mode-menu) #btn-fullscreen-enter,
#btn-fullscreen-exit[hidden],
body[class*="mode-editor-"] #btn-fullscreen-exit {
  display: none;
}

#btn-fullscreen-enter,
#btn-fullscreen-exit {
  margin-left: auto;
}
```

Inside `@media (max-width: 760px)`, right after its `.app-header` rule, so that the exit button no longer adds a row to the header:

```css
body:not(.mode-menu):not([class*="mode-editor-"]) .app-header {
  position: relative;
}

body:not(.mode-menu) #btn-fullscreen-exit {
  position: absolute;
  top: 14px;
  right: max(16px, env(safe-area-inset-right, 0px));
}
```

The first selector leaves the editor out: its header has its own layout and never shows the exit button.

- [ ] **Step 3: Wire it in `js/mobile-shell.js`**

| Function | Rule |
|---|---|
| `wireHomeFullscreenButtons()` | replaces `wireFullscreenExitButton()`. Click on enter: `fullscreenController.enter({ keepAcrossScreens: true })`. Click on exit: `exitAnyFullscreen()`, unchanged |
| `syncHomeFullscreenButtons()` | the only place that sets `hidden` on the two buttons. Exit is visible when `isAnyFullscreenActive()`; enter is visible when it is not and `LayoutMode.isMobile()`. If the button being hidden has the focus and the other one becomes visible, the focus moves to the other one |
| when it runs | at start, on the controller `onChange`, on `fullscreenchange` and `webkitfullscreenchange`, and at the end of the `LayoutMode.onChange` handler of `init` |
| `exitFullscreenOnScreenChange()` | public, with JSDoc: leaves an active fullscreen unless `getState().keepsAcrossScreens` |
| `exitFullscreen()` | stays, unconditional, for the change to the desktop layout; no longer exported |

In `js/editor.js` `_setBodyMode` calls `MobileShell.exitFullscreenOnScreenChange()`, and its JSDoc says that a fullscreen started from the home stays on.

- [ ] **Step 4: Add the tests to `tests/mobile-shell.test.js`**, in a new `describe('fullscreen button on the home')`. The existing fullscreen tests stay unchanged and pass.

`enterFromHome(app)` clicks `#btn-fullscreen-enter` and awaits the flush. Unless noted, the app is `loadApp({ width: 390, height: 844 })`, where jsdom has no Fullscreen API, so the pseudo mode is used.

| Test | Assertions |
|---|---|
| markup | the button is in `.app-header`, its previous sibling is `#btn-fullscreen-exit`, label "Schermo intero", contains `svg.ui-icon-corners-out` |
| visible on the phone | `test.each` 390x844 and 844x390: enter shown, exit hidden |
| absent on the computer | 1280x800: `hidden` is `true` |
| enter | body has `fullscreen-active`, not `rotate-hint-visible`; enter hidden, exit shown |
| focus | enter focused before the click: afterwards `activeElement` is exit; click on exit: it is enter |
| focus elsewhere | another element focused before the change keeps the focus |
| stays on between screens | `test.each` over `_showWizard`, `_showColora`, `_showScreenFree`, `_showDrafts`, `_showMyTemplates`, `_showMenu`: `fullscreen-active` still there and exit shown |
| stays on through the editor | `startEditor(window, 'biglietto')`, then `editor.exitEditor()`: `fullscreen-active` still there |
| exit from another screen | after `_showWizard`, click on exit: not active, enter `hidden` is `false` |
| restarted in the editor | from the home into the editor; `#btn-fullscreen` twice (off, on); `exitEditor()`: not active |
| slow request | `requestFullscreen` returns a promise resolved by the test; click enter, `_showWizard()`, resolve: `fullscreen-active` is there and stays after `_showColora()` |
| native exit on the home | native request as in the existing test, then `fullscreenElement` null and `fullscreenchange`: enter shown, exit hidden |
| native fullscreen not started by the app | `fullscreenElement` set and `fullscreenchange`: enter hidden, exit shown |
| change to the computer layout | `openEditorWithResizableViewport(390, 844)`, `_showMenu()`, enter, `resize(1280, 800)`: not active, enter hidden; `resize(390, 844)`: enter shown |
| CSS | `base.css` hides `body:not(.mode-menu) #btn-fullscreen-enter`; its `(max-width: 760px)` block has `position: absolute`, `top: 14px` and `right: max(16px, env(safe-area-inset-right, 0px))` for `body:not(.mode-menu) #btn-fullscreen-exit`, and `position: relative` for `body:not(.mode-menu):not([class*="mode-editor-"]) .app-header` |

In `tests/home-screen.test.js:294` check that the shared rule of `css/home.css` names both buttons.

- [ ] **Step 5: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/mobile-shell.test.js tests/fullscreen.test.js tests/home-screen.test.js tests/base-css.test.js tests/a11y-polish.test.js tests/back-navigation.test.js tests/back-navigation-editor.test.js tests/editor-top-bar.test.js tests/desktop-frame.test.js tests/desktop-workspace.test.js tests/mobile-editor-safe-area.test.js tests/more-menu-a11y.test.js tests/chrome-no-emoji.test.js tests/no-legacy-style.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes.

- [ ] **Step 6: Commit**

```bash
git add index.html css/base.css css/home.css js/mobile-shell.js js/editor.js tests/mobile-shell.test.js tests/home-screen.test.js
git commit -m "feat(home): add the fullscreen button on the phone home (SMG-61)"
```

---

### Task 4: Verification and publication

**Files:** none, unless the checks find a defect.

- [ ] **Step 1: Review the whole diff** from the plan commit to HEAD against the spec and this plan. Fix Critical and Important findings before going on. No security review: the change touches no route, token, user text or external call.

- [ ] **Step 2: Browser check** with a `browser` agent and touch emulation. After opening a screen wait at least 1.2 s before measuring.
  - Home at 800x250, 740x260, 667x230, 568x230, 390x700, 360x640, 360x560, 345x640, 320x568, 412x915 and 844x390, each with 0 notes, only drafts, only templates, both, and both with 12 items: nothing cut, no two of logo, banner, button, cards, notes and Lab logo overlap (compare the boxes; the tape strips do not count), notes at least 44 px high. The same with fullscreen on.
  - Fullscreen from the home: stays on through Wizard, Colora, Crea, drafts, templates, the editor and back; no rotate hint in portrait; the exit button closes it on each screen; the enter button comes back on the home.
  - Fullscreen from the editor: rotate hint in portrait, closes on leaving, as before.
  - Header at 320x568, 390x800 and 740x360 with fullscreen on: 72 px, 90 in the wizard, as without the exit button; no contact with the logo or the step bar. The editor header does not change.
  - Turning the phone on the home in both directions, with and without fullscreen.
  - Computer at 1440x900 and tablet at 768x1024 and 1024x600: no enter button, home unchanged except the name "Bozze".
  - Save dialog: the text says "Bozze". No sideways overflow, no console errors.

- [ ] **Step 3: Full gates** with `gate-runner`, after the browser has finished: `npm run lint`, then `npm test -- --maxWorkers=1`. If it dies with "kill EPERM": six runs in sequence, `npm test -- --runInBand --shard=1/6` to `6/6`.
Expected: lint exits 0 and the whole suite passes, with more than the 2106 tests of the baseline. The repo has no build or type check.

- [ ] **Step 4: Save the state** in the project memory (`home-fullscreen-button.md`) and in Archivist: `home-phone-fit-fullscreen`, plus a correction in `smg4-navigation-dialogs` (not every leave path closes fullscreen any more) and in `smg28-home-cork-frame` (label "Bozze", notes rule).

- [ ] **Step 5: Publish**, only if Steps 1 to 3 are all green: push `feat/wood-table-redesign`, fast-forward `main` to it and push `main`. Check that the live site serves the new asset versions.

- [ ] **Step 6: Board.** Move SMG-61 to `in-review` with commits, tests and browser evidence, and a comment with the owner's test steps on the phone, upright and sideways. It goes to `done` only after that test.
