# Wood-table UI redesign — design

Date: 2026-11-30. Status: approved by the owner 2026-12-01. New delivery, to land before SMG-3 (theme kits).

## Intent

The owner finds the current interface "Claude mode": pastel gradients, white rounded cards, soft coloured shadows, emoji icons, Baloo 2 + Quicksand. It reads as a generic AI/SaaS template. The app is used by a young child (3-7) and a parent together, so the interface must speak through pictures first and words second.

New direction: **a light wooden table with physical objects on it**. The app makes paper pieces that get printed, so "a sheet lying on the table" is literal, not decoration.

## Goals

- One visual language across every screen: home, wizard (3 steps), colouring gallery, editor, drafts, favourites, free-sheet setup.
- Fewer words, bigger targets; picture first, one short word next to it.
- No system emoji anywhere in the UI chrome.
- Editor: no wall of buttons; the sheet sits in the middle of the table with wood around it.

## Non-goals

- No change to flows, state, saving (drafts, user templates), filters, canvas tools, zoom/pan, undo/redo, A4 print (SMG-8), PNG export, back navigation (SMG-2), mobile dock and fullscreen landscape (delivery A).
- Theme art inside the cards (templates in `js/templates.js`) is not touched: that is SMG-3.
- Fonts offered to the user for card text (Pacifico, Caveat, Bangers, …) are not touched.

## Anti-goals (failure even if it works)

- Trading one trend for another: no thick black outlines with hard offset shadows ("neubrutalism") as in the owner's first HTML mockups.
- Old styles leaking back: no leftover gradients, coloured glows or Baloo/Quicksand at the end.
- Breaking print or the phone layout the owner already tested by hand.
- Wood or UI chrome showing up in a printed page or an exported PNG.

## Visual language (owner decisions)

- **Background**: real wood photo `legno.jpg` (1024×1024, light birch), tiled, on every screen. Replaces the SVG wave lines of the HTML mockups.
- **3D only for the big moments** (option A): the three home pieces ("pedine") and the icons of the two secondary home buttons. Everything else uses SVG icons.
- **Buttons look like stickers**: light pill with a thin rim and a soft shadow on the wood, a small coloured icon and one short word — like the "Riprendi bozza" / "I miei preferiti" pills in the owner's reference image `home.jpg` (our labels: "Riprendi bozza" / "I miei modelli"). No black outlines.
- **Fonts**: Fredoka for titles and labels, Nunito for the little running text. This is UI chrome only: Baloo 2 and Quicksand stay loaded because Baloo 2 is the default card text font and both are in the font list offered to the user.
- **Logo**: `LOGO.png` (602×580, transparent die-cut watercolour sticker, rainbow + brush). It is one more physical object on the table; the shadow is added by CSS.
- **Palette**: taken from the pedine (blue, purple, yellow, mint) and the logo's rainbow; text in a dark ink.

## Screens

### Home (`#screen-menu`)

Reference: `home.jpg`.

```
 [logo sticker]        Cosa creiamo oggi?

    (hat pedina)     (brush pedina)     (pencil pedina)
    Magia Wizard        Colora          Foglio libero

        ( Riprendi bozza )            ( I miei modelli )
```

- The three paths are the three 3D pedine (hat + wand = wizard, brush + paint pot = colora, pencil on paper = free sheet), each with one word under it. They replace the three cards.
- Hover (mouse): the pedina lifts a little and swings like a bell, pivoting at its base; its shadow on the wood spreads while it is lifted.
- Touch: on tap the pedina does one short swing, then the path opens (so the child sees it "answered").
- Secondary actions (drafts, favourites) are sticker buttons at the bottom, quieter than the pedine.
- `prefers-reduced-motion`: no swing; a plain lift only.

### Wizard step 1 — choose the format

- Each format is a **miniature white sheet with its real proportions** (striscione long and low, segnalibro narrow and tall, certificato portrait, invito, biglietto), slightly tilted, held by a piece of tape, one word under it. Drawn by code, no images to generate.

### Wizard step 2 — choose the theme

- Each theme is shown as the same miniature sheet, already decorated. Until SMG-3 lands, the decoration is today's SVG template from `js/templates.js` for the chosen format, rendered small; SMG-3 later swaps in the new kits.
- This is new work: today step 2 cards and the step 3 preview show only a background colour plus `template.emoji` (`renderCardParts`, `js/wizard.js`). The template emoji goes away (it is UI chrome).

### Wizard step 3 — texts

- Used mostly by the parent. Few big fields, each looking like a strip of paper on the table; next to them, the miniature sheet preview updates while typing.
- Live text on the preview is new behaviour (today the input handler only writes `APP_STATE.testi`, `js/wizard.js`). The owner accepted it in the conversation. Text placement on the miniature is approximate (one block per field, inside the template's text zone); it does not have to match the editor pixel for pixel.

### Colouring gallery (`#screen-colora`)

- Drawings are white slips slightly tilted with a piece of tape, the same object as wizard step 1.
- Filters (Animali, Festa, …) are sticker buttons with a small icon.

### Drafts, favourites, free-sheet setup

- Drafts and favourites: slips on the table, like the gallery.
- Free sheet setup: sizes chosen with big sticker buttons.

### Editor

```
 (home)                          (undo) (redo)   ( Finito! )
 ┌──────────────────────────────────────────────────────┐
 │                 sheet lying on the table             │
 └──────────────────────────────────────────────────────┘
 [Sticker][Testo][Nastro][Colore][Forme][Sfondo][Foto]
```

- **Top, always visible**: Home, Undo, Redo, as icons only. Home goes to the home screen and keeps the work in `APP_STATE`, exactly like the logo today (owner decision: a child's accidental tap never loses work).
- **Ricomincia** (`#btn-restart`, resets the wizard) moves into the "Finito!" tray, at the bottom next to Cancella tutto, separated from the four main choices.
- **One "Finito!" sticker** opens a small tray with four big choices: **Stampa** (print), **Salva** (save draft), **Modello** (save as user template, a reusable model offered again in wizard step 2), **Immagine** (export PNG). **Cancella tutto** (clear) sits at the bottom of the same tray, visually separated, so a child cannot hit it next to Undo.
- **Bottom tray**: the seven creative tools as sticker buttons.
- Label renames, behaviour unchanged: "Washi tape" → "Nastro", "Carica" → "Foto", "Ripristina" → "Ripeti", "Salva bozza" → "Salva", "Salva template" → "Modello", home "I miei template" → "I miei modelli", "Esporta PNG" → "Immagine".
- On desktop the actions leave the toolbar and go behind "Finito!", the same split the phone layout already uses (see How it works today).
- Phone (builder call): "Finito!" replaces `⋯` (`#btn-more`) and opens the same `#more-menu` content; fullscreen (`#btn-fullscreen`) stays an icon in the top bar. The phone keeps every delivery-A behaviour.
- Tool panels and popups (sticker, colour, tape, shape, font), modals (save template, template preview), confirm dialogs and toasts are in scope: they get the same language, otherwise the old look leaks back.

### Header and step bar (builder call)

- The global header shrinks to the logo sticker, small, top-left on every screen except the editor. Tapping it goes to the home and keeps `APP_STATE`, as the logo does today. The `🎨` emoji in the header goes away.
- The wizard step bar (1 Tipo / 2 Tema / 3 Testi) stays, restyled as three small stickers; the current step is lifted.
- In the editor the header is absorbed by the top bar (Home, Undo, Redo, Finito).

## Behaviour changes in this delivery

Everything else is look and layout. These are the only behaviour changes:
1. Desktop editor actions move behind "Finito!"; Ricomincia joins them at the bottom of the tray on every layout.
2. Wizard step 2 shows the real template SVG in miniature.
3. Wizard step 3 preview shows the typed text live.
4. Home pedine swing on hover and on tap.

## How it works today (relevant facts)

- No build step: `index.html`, `css/style.css` (4,613 lines), plain JS in `js/`, served as files. Tests run in Jest with jsdom; lint with ESLint.
- `css/style.css` holds the delivery-A tokens (`--magic-*`, `--grad-*`, `--shadow-*`, Baloo 2 / Quicksand), screen styles, the mobile dock (`--dock-size`), safe-area and fullscreen rules, and the SMG-8 `@media print` rules.
- UI emoji live in JS strings: `js/editor.js` (action buttons ~L2770-2900), `js/tools.js` (tool buttons), `js/wizard.js` (step titles), `js/mobile-shell.js` (`freeModeLabels`).
- `js/mobile-shell.js` `relocateActionButtons(mode)`: on mobile, undo/redo move to `#editor-bar-actions` and the other actions plus `#btn-restart` and clear move to the overflow menu `#more-menu` / `#more-menu-items` (`#btn-more`); on desktop they go back into `#toolbar` after `.action-divider`. Nodes are moved, never cloned.
- Code-reading tests read `css/style.css` or `index.html` as text: `tests/print-css.test.js`, `sticker-stacking`, `desktop-touch-action`, `mobile-editor-safe-area`, `mobile-editor-prevents-min-height-overflow`, `export-print-hides-selection-ui`, `wizard-user-template-filter`, `helpers/load-app.js`. They must follow the rules to their new files.

## Approaches

- **A. Reskin the existing CSS in place.** Change the tokens at the top of `style.css`, adjust rules screen by screen, few DOM changes. Lowest risk, tests stay green; but old gradients and shadows stay buried in 4,600 lines and keep resurfacing — the look the owner wants gone.
- **B. New stylesheet from scratch in one go.** Delete `style.css`, rewrite everything into per-screen files keeping only the classes and IDs JS uses. Cleanest, but dock, safe-area, fullscreen and A4 print are all rewritten at once, and a mistake there only shows on the phone or on paper. Highest risk.
- **C. New files, one screen at a time. (Chosen by the owner.)** First a shared layer (tokens, wood, sticker button, fonts, icon sprite). Then one screen per step — home, wizard, gallery, editor, drafts/favourites/free setup — each moved to its own new file while deleting that screen's old rules from `style.css` in the same step. Print and mobile-dock rules are moved verbatim, not rewritten. At the end `style.css` holds nothing of the old look. Each step is checked on the phone. Cost: for a few steps old and new styles coexist.

## Assets

Owner's sources live outside the repo in `C:\Users\Mara\Workspace\_materiale\lab\Studio Magico\`: `LOGO.png`, `pedine_home.png` (1041×1024, transparent, the three pedine in one image), `legno.jpg`, `home.jpg` (reference only). They are copied into the repo as app assets (folder chosen by the builder, e.g. `assets/ui/`).

- `pedine_home.png` is split once into three transparent PNGs, one per pedina, cropped to their bounding box, and the three files are committed. No runtime splitting and no new npm dependency (a one-off local tool is fine, not committed).
- Each pedina is about 290 px wide in the source. That is sharp up to about 145 CSS px on a 2× screen; shown bigger it will be soft. A larger render from the owner can replace the files later without code changes.
- Icons: an existing coherent open set (Phosphor, duotone, MIT), recoloured with the palette, bundled as one SVG sprite. Builder's call, owner may veto.

## Constraints

- Print and PNG export output must stay identical to today: wood, chrome and pedine never appear in them.
- Delivery-A behaviour stays: dock, safe-area, double tap, fullscreen landscape, back gesture.
- ESLint passes, all existing tests pass (374 at `ee250cb`), new or changed code has unit tests.
- Untracked owner files in the repo (`docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`) are not committed.

## Left to the builder

- File split and names of the new stylesheets, and their load order in `index.html`.
- Exact token values (colours, radii, shadow) within the language above.
- Swing animation timing and angle.
- How the "Finito!" tray reuses `#more-menu` on desktop.
- Which Phosphor glyph maps to which tool and action.
