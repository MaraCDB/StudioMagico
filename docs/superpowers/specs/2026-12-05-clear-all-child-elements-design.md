# Clear all removes child-added badges, photos, shapes and letterings (SMG-13)

Approved by the owner 2026-12-05.

## Intent

"Cancella tutto" must remove everything the child added. Owner: "tutti, se si chiama cancella tutto". SMG-11 left badges, photos, shapes and letterings in place.

## Goals

- Child-added badges, photos, shapes and letterings disappear on Clear all.
- Still kept, as in SMG-11: recipe kit pieces, the recipe badge, items seeded by a user template (matched by snapshot id).
- Selection of the cleared element types is reset.
- Undo restores everything (the snapshot is already saved before clearing).

## Non-goals

- No change to the confirm dialog text or to the other collections.
- No migration of old drafts.

## Approaches

1. **Flag child-added badges (`childAdded: true`)**, chosen. Same pattern as `addKitPiece`. Old drafts: badges without the flag stay, consistent with the SMG-11 rule for kit pieces.
2. Flag the recipe badge instead (`fromRecipe`). Rejected: in old drafts the recipe badge has no flag and would be deleted.

Photos, shapes and letterings never come from the recipe, so they need no flag.

## Design

- `addAgeBadge` (js/editor.js) sets `childAdded: true` on the new badge.
- `_doClearAll`:
  - `badges = _keepTemplateItems('badges', badge => badge.childAdded !== true)`
  - `photos`, `shapes`, `letterings = _keepTemplateItems(key, () => false)`
  - reset `selectedBadgeId`, `selectedPhotoId`, `selectedShapeId`, `selectedLetteringId`.
- Tests in tests/clear-all.test.js.
