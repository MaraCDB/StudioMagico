# Desktop workspace: a fixed, centred "table" for the editor (SMG-10)

Short design. Delivery C (graphics), board task SMG-10. Approved by the owner on 2026-12-04.

## Intent

On a large PC monitor (owner's: 2560 px wide) the editor is scattered: the top bar spans the whole screen, so the home button and "Finito!" sit at opposite edges, far from the sheet. The owner's point: whatever the screen size, the work happens at the same size. The editor on PC gets a fixed working area, centred, with wood all around it.

## Goals

- On desktop (`min-width: 761px` and `min-height: 501px`, the existing desktop query) the editor top bar, the sheet stage and the tool dock share one centred column at most **1280 px** wide.
- The sheet fits the available **height** as well as the width, so on a short screen it never sits under the fixed tool dock.

## Non-goals

- Phone layout (portrait and landscape): unchanged.
- Tools in a side column (option B, Canva style): rejected by the owner.
- Moving the tool panels: they keep opening above the dock.
- A visible border or frame around the table (builder call, see below).

## Anti-goals

- Print, PNG export, drafts or element sizes change. The sheet keeps its fixed internal size per format (`js/stage.js` fixed sizes) and is only scaled by transform, so this must stay true.
- Zoom −/+/fit behaves differently from today, apart from the fit now respecting height.

## Approaches

- **A — centred table, tools at the bottom (chosen).** Same structure as today, constrained to a centred column; fit also uses height. Small change, low risk. Trade-off: an open panel still covers the lower part of the sheet.
- **B — centred table, tools in a left column, panel beside the sheet.** Panel never covers the sheet; more work and the PC layout diverges from the phone. Rejected by the owner.
- A table that grows with the monitor: recreates today's problem. Discarded.

## Design

- Desktop editor max width 1280 px (today `#editor` has `max-width: 1400px` in `css/editor.css`). The editor top bar (`.editor-bar` inside `.app-header`, `css/editor.css`, `css/base.css`) is constrained to the same centred width, so home/chip on its left edge and undo/redo/zoom/"Finito!" on its right edge line up with the table edges.
- Desktop fit in `js/stage.js` `fit()` and `availableStage()`: today `computeFitScale` gets `height: Infinity`; it gets the real available height instead: viewport height minus the stage top offset minus the space reserved for the fixed dock (today `padding-bottom: 128px` on `#editor`). The stage height still follows the scaled sheet.
- No visible border: alignment alone defines the table. **Builder call**, owner may ask for a subtle frame later.

## Verification

- ESLint and the full Jest suite green; new/updated tests for the 1280 px column (top bar and editor) and for the height-aware desktop fit.
- Print output identical to baseline (sheet internal size untouched).
- Owner check on the 2560 px monitor.

## Left to the builder

- Exact CSS used to centre the top bar (max-width on `.app-header` in editor mode vs. on `.editor-bar`).
- Exact reserved height for the dock and a sensible minimum fit scale on very short windows.
