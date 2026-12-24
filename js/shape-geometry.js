(function (root) {
  const SHAPE_DEFAULTS = Object.freeze({
    stroke: '#2A2438',
    strokeWidth: 2,
    cornerRadius: 0,
    minSize: 3,
    maxSize: 300,
  });
  const defaultFill = '#FFFFFF';
  const legacyDefaultWidthPct = 20;
  const fullSquareBox = [0, 0, 100, 100];
  const minStrokeWidth = 1;
  const maxStrokeWidth = 12;
  const maxCornerRadius = 50;
  const roundableShapes = ['quadrato', 'rettangolo'];
  const minTouchDistance = 44;
  const rotateHandleDistance = minTouchDistance;
  const removeButtonDistance = minTouchDistance;
  const maxSeparationSteps = 6;
  const diagonalUnit = Math.SQRT1_2;
  const handleSigns = {
    n: [0, -1],
    s: [0, 1],
    e: [1, 0],
    w: [-1, 0],
    ne: [1, -1],
    nw: [-1, -1],
    se: [1, 1],
    sw: [-1, 1],
  };

  function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
  }

  function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  }

  function clampedNumber(value, fallback, minimum, maximum) {
    return clamp(finiteOr(value, fallback), minimum, maximum);
  }

  function formatNumber(value) {
    return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : '0';
  }

  function rotatePoint(point, radians) {
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return { x: point.x * cosine - point.y * sine, y: point.x * sine + point.y * cosine };
  }

  /**
   * Normalises a fill value: a safe colour is kept, anything else becomes white.
   * @param {*} value stored fill, '#hex' or 'none'
   * @param {function(*): boolean} isSafeColor colour validator
   * @returns {string} a safe fill value
   */
  function normalizeFill(value, isSafeColor) {
    return typeof value === 'string' && isSafeColor(value) ? value : defaultFill;
  }

  /**
   * Builds a clean copy of a stored shape. Legacy shapes (no heightPct) are migrated
   * from their square box to the tight box of their catalog entry.
   * @param {object} data stored shape, untrusted
   * @param {Object<string, {box: number[]}>} catalog shape catalog keyed by shape name
   * @param {function(*): boolean} isSafeColor colour validator, true for '#hex' and 'none'
   * @param {{sheetAspect?: number, fill?: string}} [options] sheetAspect is sheet height over width, fill is the normalised fill
   * @returns {object|null} the normalised shape, or null when the shape type is unknown
   */
  function normalizeShape(data, catalog, isSafeColor, { sheetAspect = 1, fill } = {}) {
    if (!data || typeof data !== 'object') return null;
    if (typeof data.shape !== 'string' || !Object.prototype.hasOwnProperty.call(catalog, data.shape)) return null;
    const { minSize, maxSize } = SHAPE_DEFAULTS;
    const isLegacy = !Number.isFinite(data.heightPct);
    let xPct = finiteOr(data.xPct, 50);
    let yPct = finiteOr(data.yPct, 50);
    let widthPct = finiteOr(data.widthPct, legacyDefaultWidthPct);
    let heightPct = data.heightPct;
    if (isLegacy) {
      const catalogBox = catalog[data.shape].box;
      const [boxLeft, boxTop, boxWidth, boxHeight] = Array.isArray(catalogBox) ? catalogBox : fullSquareBox;
      const boxOffset = rotatePoint({
        x: widthPct * (boxLeft + boxWidth / 2 - 50) / 100,
        y: widthPct * (boxTop + boxHeight / 2 - 50) / 100,
      }, finiteOr(data.rotation, 0) * Math.PI / 180);
      const aspect = Number.isFinite(sheetAspect) && sheetAspect > 0 ? sheetAspect : 1;
      const legacyWidthPct = widthPct;
      widthPct = legacyWidthPct * boxWidth / 100;
      heightPct = legacyWidthPct * boxHeight / 100;
      xPct += boxOffset.x;
      yPct += boxOffset.y / aspect;
    }
    const strokeCandidate = typeof data.stroke === 'string' && isSafeColor(data.stroke)
      ? data.stroke
      : SHAPE_DEFAULTS.stroke;
    const stroke = strokeCandidate === 'none' && fill === 'none' ? SHAPE_DEFAULTS.stroke : strokeCandidate;
    const isRoundable = roundableShapes.includes(data.shape);
    return {
      id: data.id,
      shape: data.shape,
      xPct: clamp(xPct, 0, 100),
      yPct: clamp(yPct, 0, 100),
      widthPct: clamp(widthPct, minSize, maxSize),
      heightPct: clamp(heightPct, minSize, maxSize),
      rotation: finiteOr(data.rotation, 0),
      stroke,
      strokeWidth: clampedNumber(data.strokeWidth, SHAPE_DEFAULTS.strokeWidth, minStrokeWidth, maxStrokeWidth),
      cornerRadius: isRoundable
        ? clampedNumber(data.cornerRadius, SHAPE_DEFAULTS.cornerRadius, 0, maxCornerRadius)
        : 0,
    };
  }

  /**
   * Converts a shape to sheet pixels. heightPct is a percent of the sheet width.
   * @param {{xPct: number, yPct: number, widthPct: number, heightPct: number}} shape
   * @param {{width: number, height: number}} sheet sheet size in px
   * @returns {{cx: number, cy: number, width: number, height: number}}
   */
  function toPixels(shape, sheet) {
    return {
      cx: shape.xPct / 100 * sheet.width,
      cy: shape.yPct / 100 * sheet.height,
      width: shape.widthPct / 100 * sheet.width,
      height: shape.heightPct / 100 * sheet.width,
    };
  }

  function sizeFactorLimits(startWidth, startHeight, minimumPx, maximumPx) {
    return {
      lowest: minimumPx / Math.min(startWidth, startHeight),
      highest: maximumPx / Math.max(startWidth, startHeight),
    };
  }

  function targetSize(start, signs, anchorRelativePointer, sheetWidth) {
    const [signX, signY] = signs;
    const minimumPx = SHAPE_DEFAULTS.minSize / 100 * sheetWidth;
    const maximumPx = SHAPE_DEFAULTS.maxSize / 100 * sheetWidth;
    if (signX !== 0 && signY !== 0) {
      const diagonalX = signX * start.width;
      const diagonalY = signY * start.height;
      const rawFactor = (anchorRelativePointer.x * diagonalX + anchorRelativePointer.y * diagonalY) /
        (diagonalX * diagonalX + diagonalY * diagonalY);
      const { lowest, highest } = sizeFactorLimits(start.width, start.height, minimumPx, maximumPx);
      const factor = Math.max(lowest, Math.min(highest, rawFactor));
      return { width: start.width * factor, height: start.height * factor };
    }
    return {
      width: signX !== 0 ? clamp(anchorRelativePointer.x * signX, minimumPx, maximumPx) : start.width,
      height: signY !== 0 ? clamp(anchorRelativePointer.y * signY, minimumPx, maximumPx) : start.height,
    };
  }

  /**
   * Resizes a shape from one handle. The opposite side or corner stays fixed in sheet space,
   * also when the shape is rotated. Corner handles scale in proportion, side handles stretch one axis.
   * The centre stays on the sheet: at the sheet edge the fixed side may drift, the size still follows the pointer.
   * @param {{xPct: number, yPct: number, widthPct: number, heightPct: number, rotation?: number}} start shape at drag start
   * @param {'n'|'s'|'e'|'w'|'ne'|'nw'|'se'|'sw'} handle dragged handle
   * @param {{x: number, y: number}} pointer pointer in sheet px, origin at the sheet top-left
   * @param {{width: number, height: number}} sheet sheet size in px
   * @returns {{xPct: number, yPct: number, widthPct: number, heightPct: number}}
   */
  function resizeFromHandle(start, handle, pointer, sheet) {
    const signs = handleSigns[handle];
    const [signX, signY] = signs;
    const radians = finiteOr(start.rotation, 0) * Math.PI / 180;
    const startPixels = toPixels(start, sheet);
    const anchorOffset = rotatePoint({ x: -signX * startPixels.width / 2, y: -signY * startPixels.height / 2 }, radians);
    const anchor = { x: startPixels.cx + anchorOffset.x, y: startPixels.cy + anchorOffset.y };
    const anchorRelativePointer = rotatePoint({ x: pointer.x - anchor.x, y: pointer.y - anchor.y }, -radians);
    const target = targetSize(startPixels, signs, anchorRelativePointer, sheet.width);

    const centreShift = rotatePoint({
      x: signX * (target.width - startPixels.width) / 2,
      y: signY * (target.height - startPixels.height) / 2,
    }, radians);
    const targetCentre = { x: startPixels.cx + centreShift.x, y: startPixels.cy + centreShift.y };
    return {
      xPct: clamp(targetCentre.x / sheet.width * 100, 0, 100),
      yPct: clamp(targetCentre.y / sheet.height * 100, 0, 100),
      widthPct: target.width / sheet.width * 100,
      heightPct: target.height / sheet.width * 100,
    };
  }

  /**
   * Scales a box around its centre: the factor is the pointer distance from the centre
   * over the distance at drag start. The width is clamped to the limits, the height keeps the start ratio.
   * @param {{widthPct: number, heightPct: number}} startBox box at drag start
   * @param {{x: number, y: number}} startPointer pointer at drag start
   * @param {{x: number, y: number}} pointer current pointer, same space as startPointer
   * @param {{x: number, y: number}} centre box centre, same space as the pointers
   * @param {{min: number, max: number}} limits allowed widthPct range
   * @returns {{widthPct: number, heightPct: number}}
   */
  function scaleFromCentre(startBox, startPointer, pointer, centre, limits) {
    const startDistance = Math.hypot(startPointer.x - centre.x, startPointer.y - centre.y) || 1;
    const distance = Math.hypot(pointer.x - centre.x, pointer.y - centre.y);
    const widthPct = clamp(startBox.widthPct * distance / startDistance, limits.min, limits.max);
    return { widthPct, heightPct: startBox.heightPct * widthPct / startBox.widthPct };
  }

  /**
   * Screen positions of the selection handles for a box of any element type.
   * @param {{xPct: number, yPct: number, widthPct: number, heightPct: number, rotation?: number}} box centre in sheet %, heightPct in sheet-width units
   * @param {{left: number, top: number, width: number, height: number}} sheetRect on-screen sheet rectangle, zoom included
   * @returns {{nw: object, n: object, ne: object, e: object, se: object, s: object, sw: object, w: object, rotate: object, remove: object, outline: object[]}}
   */
  function handlePoints(box, sheetRect) {
    const pixels = toPixels(box, { width: sheetRect.width, height: sheetRect.height });
    const radians = finiteOr(box.rotation, 0) * Math.PI / 180;
    const halfWidth = pixels.width / 2;
    const halfHeight = pixels.height / 2;
    const toScreen = (localX, localY) => {
      const rotated = rotatePoint({ x: localX, y: localY }, radians);
      return { x: sheetRect.left + pixels.cx + rotated.x, y: sheetRect.top + pixels.cy + rotated.y };
    };
    const points = {
      nw: toScreen(-halfWidth, -halfHeight),
      n: toScreen(0, -halfHeight),
      ne: toScreen(halfWidth, -halfHeight),
      e: toScreen(halfWidth, 0),
      se: toScreen(halfWidth, halfHeight),
      s: toScreen(0, halfHeight),
      sw: toScreen(-halfWidth, halfHeight),
      w: toScreen(-halfWidth, 0),
      rotate: toScreen(0, -halfHeight - rotateHandleDistance),
      remove: toScreen(
        halfWidth + removeButtonDistance * diagonalUnit,
        -halfHeight - removeButtonDistance * diagonalUnit,
      ),
    };
    points.outline = [points.nw, points.ne, points.se, points.sw];
    return points;
  }

  /**
   * Box on which the selection handles are placed. A box too small for its handles to leave a
   * 44 px square free at its centre is enlarged symmetrically; any other box is returned as it is.
   * Corner handles only: each half side grows up to 44 px while the two half sides add up to less than 88 px.
   * With side handles: each half side grows to 44 px divided by the larger of |cos| and |sin| of the rotation.
   * @param {{xPct: number, yPct: number, widthPct: number, heightPct: number, rotation?: number}} box centre in sheet %, heightPct in sheet-width units
   * @param {{width: number, height: number}} sheetRect on-screen sheet rectangle, zoom included
   * @param {boolean} hasSideHandles true when the element also has side handles
   * @returns {{xPct: number, yPct: number, widthPct: number, heightPct: number, rotation?: number}} the same object when nothing changes, otherwise an enlarged copy
   */
  function controlBox(box, sheetRect, hasSideHandles) {
    if (!sheetRect.width) return box;
    const halfWidth = box.widthPct / 100 * sheetRect.width / 2;
    const halfHeight = box.heightPct / 100 * sheetRect.width / 2;
    let controlHalfWidth;
    let controlHalfHeight;
    if (hasSideHandles) {
      const radians = finiteOr(box.rotation, 0) * Math.PI / 180;
      const reach = minTouchDistance / Math.max(Math.abs(Math.cos(radians)), Math.abs(Math.sin(radians)));
      controlHalfWidth = Math.max(halfWidth, reach);
      controlHalfHeight = Math.max(halfHeight, reach);
    } else {
      controlHalfWidth = Math.max(halfWidth, Math.min(minTouchDistance, 2 * minTouchDistance - halfHeight));
      controlHalfHeight = Math.max(halfHeight, Math.min(minTouchDistance, 2 * minTouchDistance - halfWidth));
    }
    const epsilon = 1e-6;
    if (controlHalfWidth - halfWidth < epsilon && controlHalfHeight - halfHeight < epsilon) return box;
    return {
      ...box,
      widthPct: controlHalfWidth * 2 / sheetRect.width * 100,
      heightPct: controlHalfHeight * 2 / sheetRect.width * 100,
    };
  }

  /**
   * Moves a point inside an area, keeping a margin from every edge. A point that would
   * fall on a blocked rectangle (or within the margin around it) goes just below it.
   * @param {{x: number, y: number}} point
   * @param {{left: number, top: number, right: number, bottom: number}} area
   * @param {number} margin
   * @param {{left: number, top: number, right: number, bottom: number}|null} [blocked] rectangle to keep clear
   * @returns {{x: number, y: number}}
   */
  function pinPoint(point, area, margin, blocked) {
    const innerLeft = area.left + margin;
    const innerTop = area.top + margin;
    const pinned = {
      x: Math.max(innerLeft, Math.min(area.right - margin, point.x)),
      y: Math.max(innerTop, Math.min(area.bottom - margin, point.y)),
    };
    const isOnBlocked = blocked &&
      pinned.x > blocked.left - margin && pinned.x < blocked.right + margin &&
      pinned.y > blocked.top - margin && pinned.y < blocked.bottom + margin;
    if (isOnBlocked) pinned.y = Math.min(area.bottom - margin, blocked.bottom + margin);
    return pinned;
  }

  /**
   * Pins a control point and, when it lands closer than 44 px to a point already placed,
   * steps it toward the area centre in 44 px steps until it is clear of all of them.
   * When no step is clear, returns the step farthest from the placed points.
   * @param {{x: number, y: number}} point
   * @param {Array<{x: number, y: number}>} placedPoints points already placed on screen
   * @param {{left: number, top: number, right: number, bottom: number}} area
   * @param {number} margin
   * @param {{left: number, top: number, right: number, bottom: number}|null} [blocked] rectangle to keep clear
   * @returns {{x: number, y: number}}
   */
  function separatePoint(point, placedPoints, area, margin, blocked) {
    const pinned = pinPoint(point, area, margin, blocked);
    const towardCentre = { x: (area.left + area.right) / 2 - pinned.x, y: (area.top + area.bottom) / 2 - pinned.y };
    const length = Math.hypot(towardCentre.x, towardCentre.y);
    const direction = length ? { x: towardCentre.x / length, y: towardCentre.y / length } : { x: 0, y: 1 };
    const clearance = (candidate) => Math.min(
      ...placedPoints.map((placed) => Math.hypot(candidate.x - placed.x, candidate.y - placed.y)),
    );
    let farthest = pinned;
    for (let step = 0; step <= maxSeparationSteps; step += 1) {
      const candidate = pinPoint({
        x: pinned.x + direction.x * step * minTouchDistance,
        y: pinned.y + direction.y * step * minTouchDistance,
      }, area, margin, blocked);
      if (clearance(candidate) >= minTouchDistance - 1e-6) return candidate;
      if (clearance(candidate) > clearance(farthest)) farthest = candidate;
    }
    return farthest;
  }

  /**
   * SVG path of a rectangle with rounded corners in a "0 0 width height" space.
   * The radius is a percent of the shorter side, 50 gives a pill or a circle.
   * @param {number} width
   * @param {number} height
   * @param {number} radiusPct 0..50
   * @returns {string} SVG path data
   */
  function roundedRectPath(width, height, radiusPct) {
    const radius = clamp(finiteOr(radiusPct, 0), 0, maxCornerRadius) / 100 * Math.min(width, height);
    const [w, h, r] = [width, height, radius].map(formatNumber);
    if (radius === 0) return `M0,0 H${w} V${h} H0 Z`;
    const farX = formatNumber(width - radius);
    const farY = formatNumber(height - radius);
    const arc = `A${r},${r} 0 0 1`;
    return `M${r},0 H${farX} ${arc} ${w},${r} V${farY} ${arc} ${farX},${h} H${r} ${arc} 0,${farY} V${r} ${arc} ${r},0 Z`;
  }

  const api = {
    SHAPE_DEFAULTS,
    normalizeShape,
    normalizeFill,
    toPixels,
    resizeFromHandle,
    scaleFromCentre,
    handlePoints,
    controlBox,
    pinPoint,
    separatePoint,
    roundedRectPath,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ShapeGeometry = api;
})(typeof window !== 'undefined' ? window : globalThis);
