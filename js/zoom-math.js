(function (root) {
  const minimumScale = 0.05;

  /**
   * Scale that fits the sheet inside the stage, never above 1 and never below 0.05.
   * @param {{width: number, height: number}} stage
   * @param {{width: number, height: number}} sheet
   * @param {number} [padding]
   * @returns {number}
   */
  function computeFitScale(stage, sheet, padding = 16) {
    const widthScale = (stage.width - 2 * padding) / sheet.width;
    const heightScale = (stage.height - 2 * padding) / sheet.height;
    return Math.max(minimumScale, Math.min(1, widthScale, heightScale));
  }

  /**
   * View that centers the scaled sheet inside the stage.
   * @param {{width: number, height: number}} stage
   * @param {{width: number, height: number}} sheet
   * @param {number} scale
   * @returns {{scale: number, x: number, y: number}}
   */
  function centerView(stage, sheet, scale) {
    return {
      scale,
      x: (stage.width - sheet.width * scale) / 2,
      y: (stage.height - sheet.height * scale) / 2,
    };
  }

  /**
   * Keeps a scale between the fit scale and the maximum scale.
   * @param {number} scale
   * @param {number} fitScale
   * @param {number} [maxScale]
   * @returns {number}
   */
  function clampScale(scale, fitScale, maxScale = 4) {
    return Math.min(maxScale, Math.max(fitScale, scale));
  }

  /**
   * View with a new scale that keeps the point under the focal point still.
   * @param {{scale: number, x: number, y: number}} view
   * @param {number} newScale
   * @param {{x: number, y: number}} focal
   * @returns {{scale: number, x: number, y: number}}
   */
  function zoomAt(view, newScale, focal) {
    const ratio = newScale / view.scale;
    return {
      scale: newScale,
      x: focal.x - (focal.x - view.x) * ratio,
      y: focal.y - (focal.y - view.y) * ratio,
    };
  }

  function clampAxis(offset, stageLength, scaledSheetLength, startAllowance = 0) {
    if (scaledSheetLength <= stageLength) return (stageLength - scaledSheetLength) / 2;
    return Math.min(startAllowance, Math.max(stageLength - scaledSheetLength, offset));
  }

  /**
   * Pan limits: a sheet smaller than the stage is centered on that axis, a larger one cannot leave the stage,
   * except that a taller one can go down by the top allowance.
   * @param {{scale: number, x: number, y: number}} view
   * @param {{width: number, height: number}} stage
   * @param {{width: number, height: number}} sheet
   * @param {number} [topAllowance] free space in px allowed above a sheet taller than the stage
   * @returns {{scale: number, x: number, y: number}}
   */
  function clampPan(view, stage, sheet, topAllowance = 0) {
    return {
      scale: view.scale,
      x: clampAxis(view.x, stage.width, sheet.width * view.scale),
      y: clampAxis(view.y, stage.height, sheet.height * view.scale, topAllowance),
    };
  }

  function distanceBetween(first, second) {
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  function midpointOf(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }

  /**
   * View for a two-finger gesture: scales by the finger distance ratio around the initial midpoint and follows the midpoint movement.
   * @param {{scale: number, x: number, y: number}} startView
   * @param {[{x: number, y: number}, {x: number, y: number}]} startPoints
   * @param {[{x: number, y: number}, {x: number, y: number}]} currentPoints
   * @param {{minScale: number, maxScale: number}} limits
   * @returns {{scale: number, x: number, y: number}}
   */
  function pinchView(startView, startPoints, currentPoints, { minScale, maxScale }) {
    const startDistance = distanceBetween(startPoints[0], startPoints[1]);
    const ratio = startDistance > 0 ? distanceBetween(currentPoints[0], currentPoints[1]) / startDistance : 1;
    const scale = clampScale(startView.scale * ratio, minScale, maxScale);
    const startMidpoint = midpointOf(startPoints[0], startPoints[1]);
    const currentMidpoint = midpointOf(currentPoints[0], currentPoints[1]);
    const zoomed = zoomAt(startView, scale, startMidpoint);
    return {
      scale,
      x: zoomed.x + currentMidpoint.x - startMidpoint.x,
      y: zoomed.y + currentMidpoint.y - startMidpoint.y,
    };
  }

  /**
   * One zoom button step: times 1.25 or divided by 1.25, kept between fit and maximum.
   * @param {number} scale
   * @param {1|-1} direction
   * @param {number} fitScale
   * @param {number} [maxScale]
   * @returns {number}
   */
  function stepScale(scale, direction, fitScale, maxScale = 4) {
    const stepFactor = 1.25;
    return clampScale(direction > 0 ? scale * stepFactor : scale / stepFactor, fitScale, maxScale);
  }

  /**
   * Zoom indicator text: the scale as a percentage of the fit scale.
   * @param {number} scale
   * @param {number} fitScale
   * @returns {string}
   */
  function zoomPercentLabel(scale, fitScale) {
    return `${Math.round(scale / fitScale * 100)}%`;
  }

  const api = {
    computeFitScale,
    centerView,
    clampScale,
    zoomAt,
    clampPan,
    pinchView,
    stepScale,
    zoomPercentLabel,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZoomMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
