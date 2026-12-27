# Phone arrow "there is more below" (SMG-59)

Date: 2026-12-27. Board: SMG-59. Baseline: commit 2031c90.

## Why

On the phone, in the three wizard steps and in "Crea libero", nothing shows that the page continues below the screen. Reported by the owner on 2026-12-27.

Hidden pixels below the screen, with the page at rest:

| Screen | 390x700 | 390x844 |
|---|---|---|
| Step 1 | 143 | 0 |
| Step 2 | 136 | 0 |
| Step 3 | 666 | 522 |
| Crea libero | 329 | 185 |
| Crea libero, "Misura libera" open | 562 | 418 |

## Goals

- A child sees at a glance that there is more below, and reaches it with a tap.
- The arrow is there only when it is true.
- It never covers "Indietro", "Avanti", "Torna al menu" or "Inizia!" while it is visible.

## Owner decisions (2026-12-27)

1. Round paper-coloured button with a down arrow, bottom centre, above "Indietro" and "Avanti" without covering them.
2. Visible only while content remains below.
3. A tap scrolls down almost one screen.
4. Small bounce, still with reduced motion.
5. Hidden while typing in a field.
6. Phone only: the three wizard steps and "Crea libero".

## Non-goals

Computer, home, Colora, drafts, templates, editor and print stay as they are.

## Approaches

1. **Picked: one button outside `#app-frame`, driven by one module, `js/scroll-hint.js`.** One geometric rule serves the four screens, although the wizard navigation row is sticky and the one in Crea libero scrolls with the page.
2. A sticky arrow inside each screen. Rejected: four copies in different layouts.
3. Fade at the bottom of the page, or automatic scroll to the size fields. Rejected by the owner.
4. Deciding from the page height. Rejected: `body` has `min-height: 100vh`, so with the browser bars visible a short page can scroll with nothing hidden.

## Design

Values and behaviour marked "measured" come from a prototype in emulated touch Chrome at 390x844, 390x700, 360x640, 667x375 and 844x390, outside the repository. The choices in this section are proposals of the design, not yet seen by the owner before this document.

### When it is visible

- `nav` is the rendered `.nav-buttons` inside `#wizard` or `#screen-free`. Every other screen has none, so the arrow is hidden there.
- `content` is `nav.previousElementSibling`.
- `remaining = max(content.bottom - nav.top, nav.bottom - innerHeight)`. The first term is what a sticky row covers; the second is what lies below the screen.

The arrow is visible when all of these hold:

- the layout is mobile (`LayoutMode.isMobile()`);
- `nav` exists;
- `remaining > 24` px (measured: no wrong state on any screen or size);
- nobody is typing: the active element is not a `textarea`, `input[type="text"]` or `input[type="number"]`. Colour inputs do not count;
- the entrance animation of the screen is not running.

In Crea libero with "Tinta unita" the previous sibling of `nav` is the hidden gradient section, whose rectangle is all zeros. Only the second term counts there, and the result is right.

### Entrance animation

Each screen enters with `fadeUp`, which shifts it by up to 24 px for half a second. In the first prototype the arrow followed that movement and entered the navigation row by 9 to 13 px.

The moving element is `nav.closest('.wizard-step, .free-container')`. The arrow stays hidden while one of that element's own `getAnimations()` has `playState === 'running'`, and the state is recalculated when the animation ends or is cancelled. The play state matters, not the length of the list: fill mode `both` keeps finished animations in it. Without an animation, or without `getAnimations`, the arrow can show at once. At a step change the arrow disappears at once, without the fade, and stops receiving taps in the same moment.

Measured: never visible while the animation runs, one single appearance about 15 ms after it ends, 12 px from the row. With reduced motion the CSS removes the animation and the arrow is there from the first frame.

### Position

- `anchor = min(nav.top, innerHeight)`. The arrow sits 12 px above the anchor, centred, 44x44 px.
- In the wizard it stays above the sticky row. In Crea libero it stays at the bottom of the screen and rises with the row when the row comes into view.
- When the arrow hides, its position stays where it was.
- z-index 30: above the sticky row (20), below menus, rotate hint and dialogs (1050 and up).
- The hover and press movement of `.ui-sticker` is removed on the arrow. On touch the hover state stays on after a tap and would lift it by 2 px.

### Tap

The page scrolls down by 85% of `anchor`, so the last visible lines stay in sight. Smooth, or instant with reduced motion. One to three taps reach the end at every measured size. A tap when there is no `nav` does nothing.

### Hiding and the quick second tap

The arrow fades in 0.2 s but keeps receiving taps for 0.4 s. Otherwise the second tap of a quick double tap would reach the wizard card underneath, where a double tap advances the step. Measured with 80, 200 and 350 ms between taps, in the four screens at 390x700, 360x640 and 844x390: the second tap always lands on the arrow and the step never changes.

In Crea libero the row moves under the fading arrow. The arrow passes through the empty space between "Indietro" and "Inizia!", not over the buttons.

### Bounce

The icon moves by 4 px, 1.2 s per bounce, three times at each appearance, then it stays still. The button itself does not move. With reduced motion there is no bounce; the fade stays, because it is not a movement.

### When it recalculates

At most once per frame, after: window `scroll` and `resize`; document `focusin`, `focusout`, `animationend`, `animationcancel`; a size change of `#step1`, `#step2`, `#step3` or `#screen-free`. The last one covers step changes, "Misura libera", "Sfumatura" and images that load late, which send no event of their own. A size change is the exception to the once per frame: it recalculates before the paint, not in the next frame.

### Accessibility and print

A real `button` with `aria-label="Vai più in basso"` and a decorative icon. While hidden it cannot be reached, because of `visibility: hidden`. `css/print.css` already hides every child of `body` other than `#app-frame`.

## Accepted limits

- **Before the first scroll the arrow can cover part of the content**, and takes the tap there. Worst cases: 844x390 Crea libero, half of "Certificato"; 667x375 step 3, part of the label "Messaggio"; 390x844 Crea libero, almost one whole colour. One scroll frees them.
- On Android the back key closes the keyboard but keeps the focus in the field: the arrow returns only after a tap outside it.
- On the white cards the arrow stands out less than on cork: only border, shadow and icon separate it.
- At each step change the arrow disappears for about half a second, until the new step has entered.

## Files

New `js/scroll-hint.js`, `tests/scroll-hint.test.js`, `tests/scroll-hint-css.test.js`. Changed `index.html`, `css/mobile.css`.

## Tests

jsdom has no layout, no `ResizeObserver`, no `getAnimations` and no `scrollBy`: tests stub them. They cover the visibility rule on both layouts of the row, typing, the entrance animation, the offset, the tap with and without reduced motion, every recalculation trigger, and the CSS values above.

## Verification in the browser

Touch emulation at the five sizes above, with the real code: the checks of the prototype again, plus "Misura libera", "Sfumatura", rotation, the absence on all the other screens, and print. Then the owner tests on their own phone, upright and sideways.

Only a real phone can show the on-screen keyboard and the browser bars that appear and disappear.
