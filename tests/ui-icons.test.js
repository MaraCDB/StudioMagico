const UiIcons = require('../js/ui-icons');

const REQUIRED = [
  'house', 'arrow-counter-clockwise', 'arrow-clockwise', 'check-fat', 'printer', 'floppy-disk',
  'star', 'image', 'arrows-counter-clockwise', 'trash', 'sticker', 'text-aa', 'tape',
  'paint-brush', 'shapes', 'paint-roller', 'camera', 'corners-out', 'corners-in', 'notebook',
  'x', 'arrow-left', 'arrow-right', 'arrow-up', 'arrow-down', 'arrow-down-right', 'arrow-up-right',
  'paint-bucket', 'eraser', 'check-circle', 'x-circle', 'play', 'hourglass', 'paw-print',
  'pizza', 'heart', 'sparkle', 'confetti', 'globe', 'cake', 'tree-evergreen', 'rocket', 'horse',
  'tree', 'car', 'magic-wand', 'file', 'ruler', 'upload-simple', 'palette', 'gradient',
  'envelope-simple', 'envelope-open', 'flag-banner', 'certificate', 'bookmark-simple', 'plus', 'minus',
  'align-center-horizontal', 'align-center-vertical', 'crosshair-simple',
];

describe('UiIcons', () => {
  test('every name renders an svg with its class', () => {
    UiIcons.names.forEach((name) => {
      const markup = UiIcons.svg(name);
      expect(markup).toContain(`class="ui-icon ui-icon-${name}"`);
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain('class="ui-icon-duo"');
      expect(markup).toContain('class="ui-icon-line"');
    });
  });

  test('extra class is appended after the icon classes', () => {
    expect(UiIcons.svg('house', 'big')).toContain('class="ui-icon ui-icon-house big"');
  });

  test('unknown name throws', () => {
    expect(() => UiIcons.svg('nope')).toThrow('Unknown icon: nope');
  });

  test('hydrate fills data-icon elements', () => {
    const { document } = globalThis;
    document.body.innerHTML = '<span data-icon="house"></span><i data-icon="star"></i>';
    UiIcons.hydrate(document);
    expect(document.querySelector('span svg.ui-icon-house')).not.toBeNull();
    expect(document.querySelector('i svg.ui-icon-star')).not.toBeNull();
  });

  test('names cover the plan icon list', () => {
    expect(UiIcons.names).toEqual(expect.arrayContaining(REQUIRED));
  });
});
