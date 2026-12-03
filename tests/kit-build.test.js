/**
 * @jest-environment node
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '..', 'scripts')] }));
sharp.cache(false);
const { PIECE_SPECS, checkPiece, isKitReady, renderReadyFile, buildKit } = require('../scripts/kit-build');

const validPiece = { name: 'hero', width: 2000, height: 1800, hasAlpha: true, cornersTransparent: true };

describe('checkPiece', () => {
  test('accepts a hero meeting the minimum', () => {
    expect(checkPiece(validPiece)).toEqual([]);
  });

  test('rejects a hero below the long side minimum', () => {
    const errors = checkPiece({ ...validPiece, width: 1999, height: 1999 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('2000');
  });

  test('rejects a garland that is too short', () => {
    const errors = checkPiece({ ...validPiece, name: 'garland', width: 3000, height: 700 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('750');
  });

  test('rejects an image without alpha', () => {
    const errors = checkPiece({ ...validPiece, hasAlpha: false });
    expect(errors.some((message) => message.includes('trasparen'))).toBe(true);
  });

  test('rejects opaque corners', () => {
    const errors = checkPiece({ ...validPiece, cornersTransparent: false });
    expect(errors.some((message) => message.includes('angoli'))).toBe(true);
  });

  test('rejects an unknown piece name', () => {
    const errors = checkPiece({ ...validPiece, name: 'Hero' });
    expect(errors.some((message) => message.includes('nome'))).toBe(true);
  });
});

describe('isKitReady', () => {
  const requiredNames = Object.keys(PIECE_SPECS).filter((name) => PIECE_SPECS[name].required);
  const allRequiredOk = requiredNames.map((name) => ({ name, errors: [] }));

  test('is false when a required piece is missing', () => {
    expect(isKitReady(allRequiredOk.slice(1))).toBe(false);
  });

  test('is false when a required piece has errors', () => {
    const results = allRequiredOk.map((result, index) => (index === 0 ? { ...result, errors: ['x'] } : result));
    expect(isKitReady(results)).toBe(false);
  });

  test('is true when only ground is missing', () => {
    expect(requiredNames).not.toContain('ground');
    expect(isKitReady(allRequiredOk)).toBe(true);
  });
});

describe('renderReadyFile', () => {
  test('writes the ready ids as a window global', () => {
    expect(renderReadyFile(['birthday'])).toContain('window.THEME_KITS_READY = ["birthday"];');
  });

  test('writes an empty list', () => {
    expect(renderReadyFile([])).toContain('window.THEME_KITS_READY = [];');
  });
});

describe('buildKit', () => {
  let tmpRoot;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-build-'));
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  test('converts a valid hero and reports the other required pieces as missing', async () => {
    const srcRoot = path.join(tmpRoot, 'src');
    const outRoot = path.join(tmpRoot, 'out');
    fs.mkdirSync(path.join(srcRoot, 'fixture'), { recursive: true });
    const circle = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="2000"><circle cx="1000" cy="1000" r="900" fill="#e91e63"/></svg>'
    );
    await sharp(circle).png().toFile(path.join(srcRoot, 'fixture', 'hero.png'));

    const results = await buildKit('fixture', { srcRoot, outRoot });

    expect(results.find((result) => result.name === 'hero').errors).toEqual([]);
    const missingRequired = Object.keys(PIECE_SPECS).filter((name) => PIECE_SPECS[name].required && name !== 'hero');
    missingRequired.forEach((name) => {
      expect(results.find((result) => result.name === name).errors).not.toEqual([]);
    });
    expect(results.find((result) => result.name === 'ground')).toBeUndefined();
    expect(isKitReady(results)).toBe(false);

    const outFile = path.join(outRoot, 'fixture', 'hero.webp');
    expect(fs.existsSync(outFile)).toBe(true);
    const metadata = await sharp(outFile).metadata();
    expect(Math.max(metadata.width, metadata.height)).toBe(1600);
    expect(metadata.format).toBe('webp');
  });

  test('does not write a webp for an invalid piece', async () => {
    const srcRoot = path.join(tmpRoot, 'src');
    const outRoot = path.join(tmpRoot, 'out');
    fs.mkdirSync(path.join(srcRoot, 'fixture'), { recursive: true });
    await sharp({ create: { width: 2000, height: 2000, channels: 3, background: '#ffffff' } })
      .png()
      .toFile(path.join(srcRoot, 'fixture', 'hero.png'));

    const results = await buildKit('fixture', { srcRoot, outRoot });

    expect(results.find((result) => result.name === 'hero').errors.length).toBeGreaterThan(0);
    expect(fs.existsSync(path.join(outRoot, 'fixture', 'hero.webp'))).toBe(false);
  });
});
