const SafeValues = require('../js/safe-values.js');
const PhotoFrames = require('../js/photo-frames.js');
const { document } = globalThis;

test('isSafeRasterDataUri accepts raster data URIs only', () => {
  expect(SafeValues.isSafeRasterDataUri('data:image/jpeg;base64,AAAA')).toBe(true);
  expect(SafeValues.isSafeRasterDataUri('data:image/svg+xml;base64,AAAA')).toBe(false);
  expect(SafeValues.isSafeRasterDataUri('javascript:alert(1)')).toBe(false);
  expect(SafeValues.isSafeRasterDataUri(null)).toBe(false);
});

test('polaroid is in the catalogue with a 100x120 viewBox', () => {
  expect(PhotoFrames.getFrame('polaroid').viewBox).toEqual([100, 120]);
  expect(PhotoFrames.frameAspect('polaroid')).toBeCloseTo(100 / 120);
  expect(PhotoFrames.getFrame('nope')).toBeNull();
  expect(PhotoFrames.frameAspect('nope')).toBe(1);
});

test('filled frame clips the photo with slice', () => {
  const svg = PhotoFrames.buildFrameSvg(document, 'polaroid', 'data:image/png;base64,AAAA', 'photo-frame-clip-1');
  const image = svg.querySelector('image');
  expect(image.getAttribute('href')).toBe('data:image/png;base64,AAAA');
  expect(image.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
  expect(image.getAttribute('clip-path')).toBe('url(#photo-frame-clip-1)');
  expect(svg.querySelector('clipPath#photo-frame-clip-1')).not.toBeNull();
});

test('empty or unsafe src draws the outline and no image', () => {
  [null, 'javascript:alert(1)'].forEach(src => {
    const svg = PhotoFrames.buildFrameSvg(document, 'polaroid', src, 'photo-frame-clip-2');
    expect(svg.querySelector('image')).toBeNull();
    expect(svg.querySelector('[stroke-dasharray]')).not.toBeNull();
  });
});

test('unknown frame builds nothing', () => {
  expect(PhotoFrames.buildFrameSvg(document, 'nope', null, 'photo-frame-clip-3')).toBeNull();
});

test('clip ids are unique', () => {
  expect(PhotoFrames.newClipId()).not.toBe(PhotoFrames.newClipId());
});

const CATALOGUE_IDS = ['polaroid', 'rounded', 'circle', 'pin', 'stamp', 'puzzle'];

test('FRAMES ids are in catalogue order', () => {
  expect(PhotoFrames.FRAMES.map(frame => frame.id)).toEqual(CATALOGUE_IDS);
});

test('each frame builds a filled svg with a clip and an empty svg with no image', () => {
  CATALOGUE_IDS.forEach(id => {
    const filled = PhotoFrames.buildFrameSvg(document, id, 'data:image/png;base64,AAAA', 'photo-frame-clip-9');
    expect(filled.querySelector('clipPath#photo-frame-clip-9 path').getAttribute('d')).toMatch(/^M.+Z$/);
    expect(filled.querySelector('image').getAttribute('clip-path')).toBe('url(#photo-frame-clip-9)');
    expect(filled.querySelector('[stroke-dasharray]')).toBeNull();
    const empty = PhotoFrames.buildFrameSvg(document, id, null, 'photo-frame-clip-9');
    expect(empty.querySelector('image')).toBeNull();
    expect(empty.querySelector('[stroke-dasharray]')).not.toBeNull();
  });
});

test('new frames keep their aspect ratios', () => {
  expect(PhotoFrames.frameAspect('rounded')).toBe(1);
  expect(PhotoFrames.frameAspect('circle')).toBe(1);
  expect(PhotoFrames.frameAspect('pin')).toBeCloseTo(100 / 125);
  expect(PhotoFrames.frameAspect('stamp')).toBeCloseTo(100 / 120);
  expect(PhotoFrames.frameAspect('puzzle')).toBe(1);
});

function documentPosition(first, second) {
  return first.compareDocumentPosition(second) & document.defaultView.Node.DOCUMENT_POSITION_FOLLOWING;
}

test.each(['rounded', 'circle', 'pin', 'puzzle'])('%s border paints above the photo when filled', id => {
  const svg = PhotoFrames.buildFrameSvg(document, id, 'data:image/png;base64,AAAA', 'photo-frame-clip-10');
  const image = svg.querySelector('image');
  const border = svg.querySelector('[stroke]:not([stroke-dasharray])');
  expect(documentPosition(image, border)).toBeTruthy();
});

test.each(['rounded', 'circle', 'pin', 'puzzle'])('%s empty state keeps decoration then outline', id => {
  const svg = PhotoFrames.buildFrameSvg(document, id, null, 'photo-frame-clip-11');
  const border = svg.querySelector('[stroke]:not([stroke-dasharray])');
  const outline = svg.querySelector('[stroke-dasharray]');
  expect(documentPosition(border, outline)).toBeTruthy();
});

test.each(['polaroid', 'stamp'])('%s card paints below the photo when filled', id => {
  const svg = PhotoFrames.buildFrameSvg(document, id, 'data:image/png;base64,AAAA', 'photo-frame-clip-12');
  const image = svg.querySelector('image');
  const card = svg.querySelector('[fill="#FFFFFF"]');
  expect(documentPosition(card, image)).toBeTruthy();
});
