# Clear all child-added badges, photos, shapes and letterings (SMG-13) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Cancella tutto" also removes the badges, photos, shapes and letterings the child added.

**Architecture:** `addAgeBadge` flags new badges with `childAdded: true`, like `addKitPiece`. `_doClearAll` filters `badges` by that flag and empties `photos`, `shapes`, `letterings`, keeping user-template items through `_keepTemplateItems`.

**Tech Stack:** vanilla JS (window globals), jest + jsdom (`tests/helpers/load-app`).

**Spec:** docs/superpowers/specs/2026-12-05-clear-all-child-elements-design.md

## Global Constraints

- Kept on Clear all: recipe kit pieces, the recipe badge, items of a user template matched by snapshot id.
- Old drafts: a badge without `childAdded` stays.
- Code, names and tests in English; no code comments except JSDoc on public functions.
- Never stage: docs/theme-kit-production.md, redesign-mockup.html, temi.PNG, wizard_cards/, theme_art/. `git add` only with explicit paths.

## Review Focus

- Undo right after Clear all brings back the child's badge, photo, shape and lettering: test in Task 1.
- A selected photo/shape/lettering/badge at Clear all time leaves no stale selection id: test in Task 1.
- User template carrying photos/shapes/letterings/badges: those survive: test in Task 1.
- Badge from an old draft (no flag) survives: covered by the recipe-badge assertion (recipe badge has no flag).

---

### Task 1: Clear all removes child-added badges, photos, shapes and letterings

**Files:**
- Modify: `js/editor.js` — `addAgeBadge` (~line 1468), `_doClearAll` (~line 3076), JSDoc of `clearAll` (~line 3058)
- Test: `tests/clear-all.test.js`

**Interfaces:**
- Consumes: `editor.addAgeBadge(value, placement)`, `editor.addPhoto(src, aspect)`, `editor.addShape('cerchio')`, `editor.addLettering(text, 'ribbon', 0)`, `editor.undo()`, `editor._keepTemplateItems(key, isSeeded)`.
- Produces: badge data from `addAgeBadge` has `childAdded: true`.

- [ ] **Step 1: Write the failing tests** in `tests/clear-all.test.js`, using the existing `startKitEditor`, `confirmClearAll` helpers.

```js
test('removes the badges, photos, shapes and letterings the child added', () => {
  const { window, document } = startKitEditor();
  const recipeBadgeIds = window.APP_STATE.badges.map(badge => badge.id);
  expect(recipeBadgeIds).toHaveLength(1);
  const childBadge = window.editor.addAgeBadge(7);
  expect(childBadge.childAdded).toBe(true);
  window.editor.addPhoto('data:image/png;base64,AAAA', 1);
  window.editor.addShape('cerchio');
  window.editor.addLettering('Auguri', 'ribbon', 0);

  confirmClearAll(window, document);

  const state = window.APP_STATE;
  expect(state.badges.map(badge => badge.id)).toEqual(recipeBadgeIds);
  expect(state.photos).toEqual([]);
  expect(state.shapes).toEqual([]);
  expect(state.letterings).toEqual([]);
  expect(state.selectedBadgeId).toBeNull();
  expect(state.selectedPhotoId).toBeNull();
  expect(state.selectedShapeId).toBeNull();
  expect(state.selectedLetteringId).toBeNull();
  expect(document.querySelectorAll('.photo-el, .shape-el')).toHaveLength(0);
});

test('undo after clear all brings back the badges, photos, shapes and letterings', () => {
  // same setup as above, then window.editor.undo();
  // expect badges length 2, photos/shapes/letterings length 1 each
});
```

Extend the existing user-template test (snapshot near line 167): add to the snapshot
`photos: [{ id: 'ph_tpl', ... }]`, `shapes: [{ id: 'sh_tpl', shape: 'cerchio', ... }]`, `letterings: [{ id: 'lt_tpl', ... }]`, `badges: [{ id: 'bd_tpl', ..., childAdded: true }]`; seed the same items in `APP_STATE` as the existing test does for the other collections, and assert each collection equals its `_tpl` id after Clear all.

Match the selector of the lettering/badge DOM elements to what `editor.js` creates (check `_createLetteringEl` / `_createBadgeEl` class names) if adding DOM assertions for them.

- [ ] **Step 2: Run them and verify they fail**

Run: `npx jest tests/clear-all.test.js`
Expected: FAIL on `childAdded` and on non-empty `photos`/`shapes`/`letterings`.

- [ ] **Step 3: Implement**

- `addAgeBadge`: set `data.childAdded = true` on the created badge (not in `_createBadgeData`, which also builds the recipe badge).
- `_doClearAll`:
  - `state.badges = this._keepTemplateItems('badges', badge => badge.childAdded !== true);`
  - `state.photos`, `state.shapes`, `state.letterings = this._keepTemplateItems(<key>, () => false);`
  - set `selectedBadgeId`, `selectedPhotoId`, `selectedShapeId`, `selectedLetteringId` to `null`.
- Update the `clearAll` JSDoc: removed list adds badges, photos, shapes, letterings added by the child; kept list says "the recipe badge".

- [ ] **Step 4: Run related tests and lint**

Run: `npx jest --findRelatedTests js/editor.js tests/clear-all.test.js` and `npx eslint js/editor.js tests/clear-all.test.js`
Expected: all PASS, eslint no output.

- [ ] **Step 5: Commit**

```bash
git add js/editor.js tests/clear-all.test.js docs/superpowers/specs/2026-12-05-clear-all-child-elements-design.md docs/superpowers/plans/2026-12-05-clear-all-child-elements.md
git commit -m "fix(editor): Clear all also removes child-added badges, photos, shapes and letterings (SMG-13)"
```
