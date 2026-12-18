const { readCss } = require('./helpers/read-css');

describe('bucket cursor', () => {
  test('the whole sheet shows a crosshair while the bucket is active, like the brush', () => {
    const canvasCss = readCss('canvas');
    expect(canvasCss).toMatch(/#card-canvas\.bucket-tab-active,\s*#card-canvas\.bucket-tab-active \*\s*\{\s*cursor:\s*crosshair;/);
    expect(canvasCss).toMatch(/#brush-canvas\.brush-tab-active\s*\{[^}]*cursor:\s*crosshair;/);
  });
});
