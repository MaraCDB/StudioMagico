# SMG-29 verification: one cork surface on every page

- Date: 2026-12-23
- Spec: `docs/superpowers/specs/2026-12-22-pages-cork-design.md`
- Plan: `docs/superpowers/plans/2026-12-22-pages-cork.md` (Task 5)
- NEW: working tree of the commit that adds this file. OLD: `49f889f`, the last commit before SMG-29.

Method: Chromium with playwright-core, cache disabled. Touch emulation at 1180x740, 844x390, 667x375, 390x844 and 360x640; mouse desktop at 1366x657 and 1920x1080. No real device and no paper print were used.

The first run was on `c24fc46` and found defects. One fix wave followed, then a second run on the points it touched. Rows marked "first run" were not repeated in full after the fix wave.

## Results

| Check | Result | Measured |
|---|---|---|
| Home against OLD | PASS | Boxes differ by 0.00 px (0.10 px on the banner at 360x640). Cork patches differ by at most 0.3 levels. |
| Home cork on touch and in fullscreen | PASS | Visible at the 5 touch sizes and at 1100x700. Reaches every edge in fullscreen at 844x390. |
| Desktop inner edge of the frame | PASS | 2-3 levels lighter than OLD at 0 px, at most 1.1 levels apart at 4 px. |
| Grain at fractional zoom | PASS | Same strength as OLD at devicePixelRatio 1, 1.1, 1.25, 1.333, 1.5 and 2 on desktop, and at 1 to 3 on the phone layout. At 1.75 OLD was weaker. |
| Nothing off-screen | PASS | 70 page and size runs: no horizontal page scroll, no element off-screen. |
| Contrast of text on the cork | PASS | Lowest value 6.44:1 at any scroll position (limit 4.5:1). |
| Card names in phone landscape | PASS | No name text covered by the bottom buttons at 844x390 and 667x375. OLD covered up to 5.6 px at 667x375. |
| Banner text to V notch | PASS | At least 8.9 px on every page. "Scegli un disegno da colorare" wraps to two lines at 360, 340 and 320 px. |
| Back button and banner centre | PASS | 0.0 px vertical difference on I miei modelli and Le mie bozze. |
| Long template name (60 characters) | PASS | Two lines with ellipsis at 6 sizes, inside the paper strip. |
| Editor sheet size | PASS | Same as OLD: 24 of 24 format and size combinations (first run); biglietto repeated at 7 sizes. |
| Editor panel labels | PASS | Same computed colour, weight and background as OLD. |
| Print | PASS | `#card-canvas` 566.93x377.94 for biglietto, no cork, strip, banner or logo. The other 3 formats equal OLD (first run). |
| Scroll | PASS | The cork does not move: 0 pixels of difference on step 3 at 1366x657 and with 35 templates at 390x844. |
| Overlays | PASS | "Finito!" menu and dialog stay above the cork (first run). |
| Logo hover, active and focus | PASS | Keeps the -4deg tilt, focus outline visible, 52x52 px (first run). |
| Reduced motion | PASS | No new animation or transition (first run). |
| Network and console | PASS | No request for `cork.svg` or `wood.jpg`, no failed request, no console error. |

## Gates

| Gate | Result |
|---|---|
| `npm run lint` | exit 0 |
| `npx jest --maxWorkers=1` | exit 0, 91 suites, 1607 tests passed |

The project has no build step. `npm run stamp` ran after the last CSS and JS edit.

## Defects found in the first run and fixed

| Defect | Fix |
|---|---|
| Home showed flat `#c79050` instead of cork on touch and in fullscreen | `isolation: isolate` on `body` |
| Text on the cork fell under 4.5:1 while the page scrolled (OLD did too) | Shared paper strip rule in `css/board.css` |
| Card names covered by the bottom buttons in phone landscape | Compact banner and subtitle in the landscape block of `css/wizard.css` |
| Banner text 0-0.4 px from the notch | `--banner-text-gap` on `.page-banner` |
| Banner 6 px above the Back button centre | No bottom margin on the banner inside `.my-tpls-header` |
| Darker inner edge on desktop | Old inset shadow removed from `#app-frame` |
| Grain about half as strong at devicePixelRatio 1.1-1.333 | Grain SVG without a fixed tile size, drawn at 100% 100%; on touch the frame edge is a transparent border |

## Not checked

- Real phones and tablets, Safari and Firefox.
- Scrolling performance on a real phone.
- The empty states of the template and Colora pages after the fix wave.

## Accepted differences

- On the desktop home at devicePixelRatio 1, card labels have colour-fringed edges where OLD had grey ones. Position and size are equal.
- At 667x375, step 1, the bottom buttons cover up to 1.4 px of the paper strip under three names, not the text.
