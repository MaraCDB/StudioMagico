(function (root) {
  const KIND_RANK = Object.freeze([
    'kitPieces',
    'shapes',
    'photos',
    'brush',
    'tapes',
    'stickers',
    'textElements',
    'badges',
    'letterings',
  ]);
  const BRUSH_KIND = 'brush';
  const BRUSH_ENTRY_ID = 'brush';
  const ELEMENT_KINDS = KIND_RANK.filter((kind) => kind !== BRUSH_KIND);
  const ORDER_VERSION = 1;
  const OVERLAP_EPSILON = 1e-9;

  function itemsOf(state, kind) {
    return (state && state[kind]) || [];
  }

  function hasNumericZ(item) {
    return typeof item.z === 'number' && Number.isFinite(item.z);
  }

  function toEntry(kind, item) {
    return { kind, id: item.id };
  }

  function sortByKey(candidates, keyOf) {
    return candidates
      .map((candidate, index) => ({ candidate, index }))
      .sort((first, second) => keyOf(first.candidate) - keyOf(second.candidate) || first.index - second.index)
      .map((wrapped) => wrapped.candidate);
  }

  /**
   * Today's painting order, bottom to top, for drafts saved before layer numbers existed.
   * @param {object} state document state with the element arrays
   * @returns {Array<{kind: string, id: string}>}
   */
  function legacyOrder(state) {
    const photos = itemsOf(state, 'photos');
    const stickers = itemsOf(state, 'stickers');
    const numericZEntries = [
      ...stickers.filter(hasNumericZ).map((item) => ({ kind: 'stickers', item })),
      ...itemsOf(state, 'badges').map((item) => ({ kind: 'badges', item })),
      ...itemsOf(state, 'letterings').map((item) => ({ kind: 'letterings', item })),
    ];
    const sortedNumericZ = numericZEntries
      .map((wrapped, index) => ({ wrapped, index }))
      .sort(
        (first, second) =>
          (first.wrapped.item.z || 0) - (second.wrapped.item.z || 0) ||
          KIND_RANK.indexOf(first.wrapped.kind) - KIND_RANK.indexOf(second.wrapped.kind) ||
          first.index - second.index
      )
      .map(({ wrapped }) => toEntry(wrapped.kind, wrapped.item));

    return [
      ...photos.filter((item) => item.fromRecipe).map((item) => toEntry('photos', item)),
      ...sortByKey(itemsOf(state, 'kitPieces'), (item) => item.z || 0).map((item) => toEntry('kitPieces', item)),
      ...itemsOf(state, 'shapes').map((item) => toEntry('shapes', item)),
      ...photos.filter((item) => !item.fromRecipe).map((item) => toEntry('photos', item)),
      { kind: BRUSH_KIND, id: BRUSH_ENTRY_ID },
      ...itemsOf(state, 'tapes').map((item) => toEntry('tapes', item)),
      ...stickers.filter((item) => !hasNumericZ(item)).map((item) => toEntry('stickers', item)),
      ...itemsOf(state, 'textElements').map((item) => toEntry('textElements', item)),
      ...sortedNumericZ,
    ];
  }

  /**
   * The order encoded by the saved layer numbers; elements without one go on top.
   * @param {object} state document state
   * @returns {Array<{kind: string, id: string}>} bottom to top
   */
  function currentOrder(state) {
    const ranked = [];
    ELEMENT_KINDS.forEach((kind) => {
      itemsOf(state, kind).forEach((item, index) => {
        ranked.push({ entry: toEntry(kind, item), z: hasNumericZ(item) ? item.z : Infinity, kind, index });
      });
    });
    ranked.push({
      entry: { kind: BRUSH_KIND, id: BRUSH_ENTRY_ID },
      z: hasNumericZ({ z: state.brushLayerZ }) ? state.brushLayerZ : Infinity,
      kind: BRUSH_KIND,
      index: 0,
    });
    ranked.sort(
      (first, second) =>
        compareLayerNumbers(first.z, second.z) ||
        KIND_RANK.indexOf(first.kind) - KIND_RANK.indexOf(second.kind) ||
        first.index - second.index
    );
    return ranked.map((wrapped) => wrapped.entry);
  }

  function compareLayerNumbers(firstZ, secondZ) {
    if (firstZ === secondZ) return 0;
    if (firstZ < secondZ) return -1;
    return 1;
  }

  /**
   * Writes z = 1..N in entry order onto every element and the brush layer.
   * @param {object} state document state, mutated
   * @param {Array<{kind: string, id: string}>} entries bottom to top
   */
  function applyOrder(state, entries) {
    const zByKey = new Map();
    entries.forEach((entry, index) => zByKey.set(`${entry.kind}:${entry.id}`, index + 1));
    ELEMENT_KINDS.forEach((kind) => {
      itemsOf(state, kind).forEach((item) => {
        const z = zByKey.get(`${kind}:${item.id}`);
        if (z !== undefined) item.z = z;
      });
    });
    const brushZ = zByKey.get(`${BRUSH_KIND}:${BRUSH_ENTRY_ID}`);
    if (brushZ !== undefined) state.brushLayerZ = brushZ;
    state.layerOrderVersion = ORDER_VERSION;
  }

  /**
   * Brings the state to a gapless saved order, migrating legacy drafts the first time.
   * @param {object} state document state, mutated
   */
  function normalize(state) {
    applyOrder(state, state.layerOrderVersion === ORDER_VERSION ? currentOrder(state) : legacyOrder(state));
  }

  /**
   * Puts the brush layer back in its place of today's order, above every kit piece, shape and photo,
   * keeping the saved order of the elements; a legacy state is migrated as a whole.
   * @param {object} state document state, mutated
   */
  function resetBrushLayer(state) {
    if (state.layerOrderVersion !== ORDER_VERSION) {
      applyOrder(state, legacyOrder(state));
      return;
    }
    const brushRank = KIND_RANK.indexOf(BRUSH_KIND);
    const elements = currentOrder(state).filter((entry) => entry.kind !== BRUSH_KIND);
    const brushSlot = elements.reduce(
      (slot, entry, index) => (KIND_RANK.indexOf(entry.kind) < brushRank ? index + 1 : slot),
      0
    );
    elements.splice(brushSlot, 0, { kind: BRUSH_KIND, id: BRUSH_ENTRY_ID });
    applyOrder(state, elements);
  }

  /**
   * The layer number a new element needs to land on top.
   * @param {object} state document state
   * @returns {number}
   */
  function nextZ(state) {
    let highest = hasNumericZ({ z: state.brushLayerZ }) ? state.brushLayerZ : 0;
    ELEMENT_KINDS.forEach((kind) => {
      itemsOf(state, kind).forEach((item) => {
        if (hasNumericZ(item) && item.z > highest) highest = item.z;
      });
    });
    return highest + 1;
  }

  function cornersOf(box) {
    const angle = ((box.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfWidth = box.width / 2;
    const halfHeight = box.height / 2;
    return [
      [-halfWidth, -halfHeight],
      [halfWidth, -halfHeight],
      [halfWidth, halfHeight],
      [-halfWidth, halfHeight],
    ].map(([x, y]) => ({ x: box.cx + x * cos - y * sin, y: box.cy + x * sin + y * cos }));
  }

  function projectOnto(corners, axis) {
    const projections = corners.map((corner) => corner.x * axis.x + corner.y * axis.y);
    return { min: Math.min(...projections), max: Math.max(...projections) };
  }

  /**
   * True when two rotated boxes share a non-zero area; touching edges do not count.
   * @param {{cx: number, cy: number, width: number, height: number, rotation: number}} first box in sheet pixels, rotation in degrees
   * @param {{cx: number, cy: number, width: number, height: number, rotation: number}} second same shape as first
   * @returns {boolean}
   */
  function boxesOverlap(first, second) {
    const firstCorners = cornersOf(first);
    const secondCorners = cornersOf(second);
    const axes = [firstCorners, secondCorners].flatMap((corners) => [
      { x: corners[1].x - corners[0].x, y: corners[1].y - corners[0].y },
      { x: corners[3].x - corners[0].x, y: corners[3].y - corners[0].y },
    ]);
    return axes.every((axis) => {
      const length = Math.hypot(axis.x, axis.y);
      if (length === 0) return false;
      const unitAxis = { x: axis.x / length, y: axis.y / length };
      const firstRange = projectOnto(firstCorners, unitAxis);
      const secondRange = projectOnto(secondCorners, unitAxis);
      return (
        firstRange.max - secondRange.min > OVERLAP_EPSILON && secondRange.max - firstRange.min > OVERLAP_EPSILON
      );
    });
  }

  /**
   * Moves one entry just past the nearest overlapping entry in a direction.
   * @param {Array<{kind: string, id: string}>} entries bottom to top
   * @param {{kind: string, id: string}} key the entry to move
   * @param {'up'|'down'} direction
   * @param {function(object, object): boolean} overlaps pair test on entries
   * @returns {Array<{kind: string, id: string}>|null} new order, or null when nothing overlaps in that direction
   */
  function step(entries, key, direction, overlaps) {
    const selectedIndex = entries.findIndex((entry) => entry.kind === key.kind && entry.id === key.id);
    if (selectedIndex === -1) return null;
    const selected = entries[selectedIndex];
    const stepSize = direction === 'up' ? 1 : -1;
    for (let index = selectedIndex + stepSize; index >= 0 && index < entries.length; index += stepSize) {
      if (overlaps(selected, entries[index])) {
        const reordered = entries.filter((_, entryIndex) => entryIndex !== selectedIndex);
        reordered.splice(index, 0, selected);
        return reordered;
      }
    }
    return null;
  }

  const api = {
    KIND_RANK,
    legacyOrder,
    currentOrder,
    applyOrder,
    normalize,
    resetBrushLayer,
    nextZ,
    boxesOverlap,
    step,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LayerOrder = api;
})(typeof window !== 'undefined' ? window : globalThis);
