# Phone home fully visible, and a fullscreen button on it (SMG-61)

Date: 2026-12-28. Board: SMG-61. Baseline: commit 8406c7c, lint clean, 2106 tests in 103 suites.

## Why

The owner reported on 2026-12-27 that the home has no fullscreen button and that, with the phone sideways, it cannot be used. The home never scrolls (`height: 100dvh; overflow: hidden`), so what does not fit is lost.

Measured on the baseline with both notes, in px:

| Window | What is wrong |
|---|---|
| 800x250 | notes cut by 39 to 40 |
| 740x260 | notes cut by 30 to 31 |
| 667x230 | notes cut by 59, cards by 4 to 10 |
| 320x568 | "I miei modelli" cut by 32; without notes the Lab logo overlaps the "Crea" card by 4 |
| 360x640, 390x700 | nothing cut, but the "Wizard" and "Colora" cards overlap by about 2 |

Cause: the home sizes shrink with the window only down to their `clamp()` minimums. Sideways these are reached at about 300 px of height.

## Goals

- On a phone, upright or sideways, with or without notes, everything on the home is visible and nothing overlaps.
- A child or a parent can start fullscreen from the home, and it stays on while they move around the app.
- The fullscreen started from the editor behaves as before.

## Owner decisions (2026-12-27)

1. "Schermo intero" button top right on the home, phone only, upright and sideways, in the same place as the exit button. The Lab logo stays bottom right on phone and computer.
2. Started from the home, fullscreen does not lock or turn the screen, and stays on between screens until the user leaves it.
3. Sideways the home shrinks enough to show the notes even without fullscreen. 320x568 is fixed too.
4. "Riprendi bozza" becomes "Bozze". "I miei modelli" stays.

## Proposals the owner has not approved yet

1. **Fullscreen started from the editor keeps closing when the editor is left**, as today. Only the one started from the home stays on.
2. **Header fix.** Up to 760 px wide, the exit button adds a 54 px row to the header of every screen other than the home and the editor. This was rarely seen, because leaving the editor also left fullscreen. With a fullscreen that stays on it would be there all the time, so the button moves to the free space at the right of the logo.
3. **JavaScript design**, section "Fullscreen" below.

## Non-goals

The home on tablet and computer, apart from the name "Bozze". Print. Any change to the fullscreen of the editor.

## Approaches

1. **Picked: separate CSS blocks for the low sideways screen and for the compact upright screen.** The shared values stay as they are.
2. Lowering the shared `clamp()` minimums. Rejected: the upright phone and the tablets would change too.
3. Letting the home scroll. Not taken: the owner asked for a home that shrinks enough.
4. Lab logo top left, or fullscreen button top centre. Rejected: the first corner is the home button, the second place holds the banner.

## Design

Values marked "measured" come from a prototype outside the repository, on the baseline code, in Chrome with touch emulation. The exact CSS is in the plan.

### Upright

- The gap between the cards is a fixed 15 px. The cards are tilted by 2 or 3 degrees, so their corners go beyond the box by about 10.5 px in all; the rest is the visible gap.
- The figure in the card gives back 6 px of height to pay for that gap.
- The notes keep a free corner for the Lab logo, as wide as the logo plus 8 px. In a container narrower than 340 px they are aligned left; from 340 px they are centred, with the same space on both sides.
- Compact block, up to 620 px high or up to 351 px wide: narrower cards, less padding, and a figure that takes the height that is left.

351 and not 339: with the wooden frame the container is 12 px narrower than the window, and in fullscreen it is equal. A window query and a container query with the same number do not switch together. With 339 the "Crea" card and the "Bozze" note overlapped at 340 to 351 px.

### Sideways, up to 320 px high

Smaller banner, no vertical offsets on the cards, three cards that share the width left by the logo and the button, and a figure that takes the height that is left. The notes stay at least 44 px high.

### Result (measured)

Each size with no notes, only drafts, only templates, both, and both with 12 items.

| Set | Rows | Cut |
|---|---|---|
| Upright with the frame, 25 sizes from 320x568 to 740x1180 | 125 | 0 |
| Upright in fullscreen, 24 sizes from 320x568 to 600x960 | 120 | 0 |
| Sideways with the frame, 12 sizes from 568x230 to 1024x600 | 60 | 0 |
| Sideways in fullscreen, the same 12 sizes | 60 | 0 |

Cards at least 4 px apart when upright. Notes at least 44 px high. No contact with the logo, the button or the Lab logo in these sets.

Low upright windows, for phones with the browser bars visible: from 360 px wide nothing is cut or overlaps down to 500 px high, the lowest height measured. At 320 px wide the same holds from 530 px.

Height of the figure, in px:

| Window | Before | With the frame | Fullscreen |
|---|---|---|---|
| 320x568 | 61 | 49 | 53 |
| 360x560 | 60 | 46 | not measured |
| 360x640 | 69 | 63 | 64 |
| 390x700 | 76 | 70 | 71 |
| 667x230 | 96 | 44 | 56 |
| 740x260 | 96 | 74 | 86 |
| 800x250 | 96 | 64 | 76 |

### Fullscreen

- `FullscreenMode.enter({ keepAcrossScreens })`, default `false`. With `true` it does not lock the orientation, does not show the rotate hint, and `getState().keepsAcrossScreens` is `true` until fullscreen ends, however it ends.
- `toggle()`, used by the editor, always enters without the option. So a fullscreen started from the home, then switched off and on again in the editor, belongs to the editor and closes with it.
- `editor._setBodyMode`, which runs at every screen change, calls `MobileShell.exitFullscreenOnScreenChange()`. It leaves fullscreen unless it is marked to stay. It replaces the exported `exitFullscreen`.
- Moving to the computer layout still leaves fullscreen in every case.
- In the editor, a fullscreen started from the home shows no rotate hint and does not turn the phone. The editor button shows it as active and can switch it off.

### Buttons

- New `#btn-fullscreen-enter` in the header, right after `#btn-fullscreen-exit`, with `aria-label="Schermo intero"`. Same style and same position; at most one of the two is visible.
- Exit is visible when any fullscreen is active, as today. Enter is visible when none is active and the layout is the phone one. CSS hides enter on every screen other than the home.
- One function sets both. If the button that disappears had the focus and the other one appears, the focus moves there.

### Header on the other screens

Up to 760 px wide, outside the home and the editor, the exit button is placed at the top right, 14 px from the top and at least 16 px from the right edge, and takes no row of its own.

Measured in fullscreen at 7 sizes on Wizard, Colora, Crea, drafts and templates: header 72 px, 90 in the wizard, the same as without the button (126 and 144 without the fix). At 844x390 it stays 76. No contact with the logo or the step bar, no sideways scroll. The prototype used a plain `right: 16px`.

## Accepted limits

- **Small gaps.** With both notes, the two notes are 1.7 to 3.9 px apart in the measured sets, down to 0.8 at 360x500. "Crea" and "Bozze" are 2.9 to 3.1 px apart at 320x568. Sideways: banner and "Wizard" 3.2 to 3.4, logo and "Wizard" 2.4 at 640x360, the cards and "I miei modelli" 3.4 to 3.6 at 800x321.
- The tape strips stick out of the notes, as today, and with both notes the strip can cover the edge of what is above: the other note, or the "Crea" card at 320x568.
- At 320 px wide and less than 530 px high, "Crea" and "Bozze" overlap; under 520 px "I miei modelli" is cut.
- A quick double tap on the button enters and leaves fullscreen, because the exit button appears in the same place.
- "Phone" is the layout, not the device: a computer window narrower than 760 px has the button; a tablet wider than 760 px and higher than 500 px does not. A foldable that opens to the computer layout leaves fullscreen.
- On a browser without the Fullscreen API, such as an iPhone, the button only removes the wooden frame: the browser bars stay. Covered by tests only, no such phone is available.
- Reloading the page leaves fullscreen. On Android the back gesture leaves fullscreen first.
- Exit pressed on a screen other than the home leaves the focus on the page body, as today.
- The safe areas of phones with a notch cannot be measured in emulation.

## Files

`css/home.css`, `css/base.css`, `index.html`, `js/fullscreen.js`, `js/mobile-shell.js`, `js/editor.js`, `tests/home-screen.test.js`, `tests/fullscreen.test.js`, `tests/mobile-shell.test.js`.

## Tests

jsdom has no layout and no Fullscreen API. The unit tests cover the CSS values, the option of `enter`, the two buttons, the focus, every screen change, a slow browser answer, a native exit, and the change of layout. The existing fullscreen tests stay unchanged and must pass: they pin the behaviour of the editor.

## Verification in the browser

The sizes of the board card and those of the prototype again, on the real code, with and without fullscreen; the header on the other screens; rotation; tablet and computer. Then the owner tests on their own phone, upright and sideways: only a real phone shows the browser bars, the real fullscreen and the notch.
