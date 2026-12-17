(function (root) {
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  const CLIP_ID_PREFIX = 'photo-frame-clip-';
  let clipIdCounter = 0;

  const FRAMES = [
    {
      id: 'polaroid',
      label: 'Polaroid',
      viewBox: [100, 120],
      window: { x: 6, y: 6, width: 88, height: 88 },
      clipPath: 'M6 6H94V94H6Z',
      decoration: [
        {
          tag: 'rect',
          attrs: { x: 0, y: 0, width: 100, height: 120, rx: 2, fill: '#FFFFFF', stroke: '#E2D8C6', 'stroke-width': 0.8 }
        }
      ],
      emptyOutline: {
        tag: 'rect',
        attrs: {
          x: 6,
          y: 6,
          width: 88,
          height: 88,
          fill: 'none',
          stroke: '#C9BFAE',
          'stroke-width': 0.8,
          'stroke-dasharray': '3 2'
        }
      }
    }
  ];

  function safeValues() {
    return typeof module !== 'undefined' && module.exports ? require('./safe-values.js') : root.SafeValues;
  }

  /**
   * Finds a frame definition by id.
   * @param {unknown} id frame id
   * @returns {object|null} the frame, or null when the id is unknown
   */
  function getFrame(id) {
    return FRAMES.find(frame => frame.id === id) || null;
  }

  /**
   * Width over height of a frame's viewBox.
   * @param {unknown} id frame id
   * @returns {number} the aspect ratio, 1 for an unknown frame
   */
  function frameAspect(id) {
    const frame = getFrame(id);
    return frame ? frame.viewBox[0] / frame.viewBox[1] : 1;
  }

  /**
   * Returns a new unique id for a clipPath, safe inside url(#...).
   * @returns {string} the clip id
   */
  function newClipId() {
    clipIdCounter += 1;
    return CLIP_ID_PREFIX + clipIdCounter;
  }

  function createShape(document, shape) {
    const element = document.createElementNS(SVG_NAMESPACE, shape.tag);
    Object.keys(shape.attrs).forEach(name => element.setAttribute(name, String(shape.attrs[name])));
    return element;
  }

  /**
   * Builds the inline SVG of a frame: decoration, then the photo clipped to the
   * frame window, or the empty outline when there is no safe photo.
   * @param {Document} document document used to create the elements
   * @param {string} frameId frame id
   * @param {string|null} src raster data URI of the photo
   * @param {string} clipId id for the frame's clipPath
   * @returns {SVGSVGElement|null} the svg, or null when the frame is unknown
   */
  function buildFrameSvg(document, frameId, src, clipId) {
    const frame = getFrame(frameId);
    if (!frame) return null;
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + frame.viewBox[0] + ' ' + frame.viewBox[1]);
    svg.setAttribute('xmlns', SVG_NAMESPACE);

    const clipPath = document.createElementNS(SVG_NAMESPACE, 'clipPath');
    clipPath.setAttribute('id', clipId);
    const clipShape = document.createElementNS(SVG_NAMESPACE, 'path');
    clipShape.setAttribute('d', frame.clipPath);
    clipPath.appendChild(clipShape);
    svg.appendChild(clipPath);

    frame.decoration.forEach(shape => svg.appendChild(createShape(document, shape)));

    if (safeValues().isSafeRasterDataUri(src)) {
      const image = document.createElementNS(SVG_NAMESPACE, 'image');
      image.setAttribute('href', src);
      image.setAttribute('x', String(frame.window.x));
      image.setAttribute('y', String(frame.window.y));
      image.setAttribute('width', String(frame.window.width));
      image.setAttribute('height', String(frame.window.height));
      image.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      image.setAttribute('clip-path', 'url(#' + clipId + ')');
      svg.appendChild(image);
    } else {
      svg.appendChild(createShape(document, frame.emptyOutline));
    }
    return svg;
  }

  const api = { FRAMES, getFrame, frameAspect, buildFrameSvg, newClipId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PhotoFrames = api;
})(typeof window !== 'undefined' ? window : globalThis);
