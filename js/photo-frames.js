(function (root) {
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  const CLIP_ID_PREFIX = 'photo-frame-clip-';
  let clipIdCounter = 0;

  function perforatedRectPath(offset, width, height, biteCountX, biteCountY, biteRadius) {
    const diameter = biteRadius * 2;
    const gapX = (width / biteCountX / 2 - biteRadius).toFixed(2);
    const gapY = (height / biteCountY / 2 - biteRadius).toFixed(2);
    const horizontalSide = (direction, count) =>
      ('h' + direction * gapX + 'a' + biteRadius + ' ' + biteRadius + ' 0 0 0 ' + direction * diameter + ' 0h' + direction * gapX).repeat(count);
    const verticalSide = (direction, count) =>
      ('v' + direction * gapY + 'a' + biteRadius + ' ' + biteRadius + ' 0 0 0 0 ' + direction * diameter + 'v' + direction * gapY).repeat(count);
    return (
      'M' + offset + ' ' + offset +
      horizontalSide(1, biteCountX) +
      verticalSide(1, biteCountY) +
      horizontalSide(-1, biteCountX) +
      verticalSide(-1, biteCountY) +
      'Z'
    );
  }

  const ROUNDED_PATH = 'M14 2H86A12 12 0 0 1 98 14V86A12 12 0 0 1 86 98H14A12 12 0 0 1 2 86V14A12 12 0 0 1 14 2Z';
  const CIRCLE_PATH = 'M2 50A48 48 0 1 1 98 50A48 48 0 1 1 2 50Z';
  const PIN_PATH ='M50 121L85.64 71.81A44 44 0 1 0 14.36 71.81Z';
  const PUZZLE_PATH =
    'M6 22H41V18.48A9 9 0 1 1 51 18.48V22H76V52H79.52A9 9 0 1 1 79.52 62H76V92H6V62H9.52A9 9 0 1 0 9.52 52H6Z';
  const STAMP_PATH = perforatedRectPath(0.5, 99, 119, 12, 15, 2.2);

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
    },
    {
      id: 'rounded',
      label: 'Rettangolo',
      viewBox: [100, 100],
      window: { x: 2, y: 2, width: 96, height: 96 },
      clipPath: ROUNDED_PATH,
      decorationOver: true,
      decoration: [
        {
          tag: 'rect',
          attrs: { x: 2, y: 2, width: 96, height: 96, rx: 12, fill: 'none', stroke: '#5BC0EB', 'stroke-width': 3 }
        }
      ],
      emptyOutline: {
        tag: 'path',
        attrs: { d: ROUNDED_PATH, fill: 'none', stroke: '#C9BFAE', 'stroke-width': 0.8, 'stroke-dasharray': '3 2' }
      }
    },
    {
      id: 'circle',
      label: 'Cerchio',
      viewBox: [100, 100],
      window: { x: 2, y: 2, width: 96, height: 96 },
      clipPath: CIRCLE_PATH,
      decorationOver: true,
      decoration: [
        {
          tag: 'circle',
          attrs: { cx: 50, cy: 50, r: 48, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 3 }
        }
      ],
      emptyOutline: {
        tag: 'path',
        attrs: { d: CIRCLE_PATH, fill: 'none', stroke: '#C9BFAE', 'stroke-width': 0.8, 'stroke-dasharray': '3 2' }
      }
    },
    {
      id: 'pin',
      label: 'Pin',
      viewBox: [100, 125],
      window: { x: 6, y: 2, width: 88, height: 119 },
      clipPath: PIN_PATH,
      decorationOver: true,
      decoration: [
        {
          tag: 'path',
          attrs: { d: PIN_PATH, fill: 'none', stroke: '#E63946', 'stroke-width': 4, 'stroke-linejoin': 'round' }
        }
      ],
      emptyOutline: {
        tag: 'path',
        attrs: { d: PIN_PATH, fill: 'none', stroke: '#C9BFAE', 'stroke-width': 0.8, 'stroke-dasharray': '3 2' }
      }
    },
    {
      id: 'stamp',
      label: 'Francobollo',
      viewBox: [100, 120],
      window: { x: 10, y: 10, width: 80, height: 100 },
      clipPath: 'M10 10H90V110H10Z',
      decoration: [
        {
          tag: 'path',
          attrs: { d: STAMP_PATH, fill: '#FFFFFF', stroke: '#E2D8C6', 'stroke-width': 0.8 }
        }
      ],
      emptyOutline: {
        tag: 'rect',
        attrs: {
          x: 10,
          y: 10,
          width: 80,
          height: 100,
          fill: 'none',
          stroke: '#C9BFAE',
          'stroke-width': 0.8,
          'stroke-dasharray': '3 2'
        }
      }
    },
    {
      id: 'puzzle',
      label: 'Puzzle',
      viewBox: [100, 100],
      window: { x: 6, y: 2, width: 90, height: 90 },
      clipPath: PUZZLE_PATH,
      decorationOver: true,
      decoration: [
        {
          tag: 'path',
          attrs: { d: PUZZLE_PATH, fill: 'none', stroke: '#9BE564', 'stroke-width': 3, 'stroke-linejoin': 'round' }
        }
      ],
      emptyOutline: {
        tag: 'path',
        attrs: { d: PUZZLE_PATH, fill: 'none', stroke: '#C9BFAE', 'stroke-width': 0.8, 'stroke-dasharray': '3 2' }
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
   * frame window, or the empty outline when there is no safe photo. Frames
   * flagged decorationOver paint the decoration above the photo instead.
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

    const appendDecoration = () => frame.decoration.forEach(shape => svg.appendChild(createShape(document, shape)));
    const isFilled = safeValues().isSafeRasterDataUri(src);
    if (!isFilled || !frame.decorationOver) appendDecoration();

    if (isFilled) {
      const image = document.createElementNS(SVG_NAMESPACE, 'image');
      image.setAttribute('href', src);
      image.setAttribute('x', String(frame.window.x));
      image.setAttribute('y', String(frame.window.y));
      image.setAttribute('width', String(frame.window.width));
      image.setAttribute('height', String(frame.window.height));
      image.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      image.setAttribute('clip-path', 'url(#' + clipId + ')');
      svg.appendChild(image);
      if (frame.decorationOver) appendDecoration();
    } else {
      svg.appendChild(createShape(document, frame.emptyOutline));
    }
    return svg;
  }

  const api = { FRAMES, getFrame, frameAspect, buildFrameSvg, newClipId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PhotoFrames = api;
})(typeof window !== 'undefined' ? window : globalThis);
