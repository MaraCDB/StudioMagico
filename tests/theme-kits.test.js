const CAMPI_FIELDS = {
  biglietto: ['a_chi', 'messaggio', 'firma'],
  striscione: ['principale', 'secondario'],
  certificato: ['premiato', 'motivazione', 'firmato_da'],
  segnalibro: ['nome', 'frase'],
  invito: ['festeggiato', 'quando', 'dove']
};
const VIEWBOXES = {
  invito: [800, 566],
  biglietto: [800, 533],
  certificato: [566, 800],
  segnalibro: [267, 800],
  striscione: [1200, 300]
};

function loadThemeKits(readyIds) {
  jest.resetModules();
  global.THEME_KITS_READY = readyIds;
  return require('../js/theme-kits');
}

afterEach(() => {
  delete global.THEME_KITS_READY;
});

describe('ThemeKits registry', () => {
  test('lists the six kits with five-colour palettes and accent equal to the first colour', () => {
    const ThemeKits = loadThemeKits([]);
    expect(ThemeKits.KITS.map((kit) => kit.id)).toEqual(
      ['birthday', 'christmas', 'animals', 'space', 'unicorn', 'test']
    );
    ThemeKits.KITS.forEach((kit) => {
      expect(kit.palette).toHaveLength(5);
      expect(kit.accent).toBe(kit.palette[0]);
      expect(kit.font).toBe('Baloo 2');
      expect(typeof kit.background).toBe('string');
    });
    expect(ThemeKits.getKit('christmas').palette).toEqual(
      ['#1E5F3F', '#2E7D5A', '#E63946', '#F4D35E', '#FFFFFF']
    );
    expect(ThemeKits.getKit('test').label).toBe('Prova');
    expect(ThemeKits.getKit('test').palette).toEqual(ThemeKits.getKit('birthday').palette);
  });

  test('getKit returns null for an unknown id', () => {
    expect(loadThemeKits([]).getKit('nope')).toBeNull();
  });

  test('isTestMode is true only with kit=test in the query', () => {
    const ThemeKits = loadThemeKits([]);
    expect(ThemeKits.isTestMode('?kit=test')).toBe(true);
    expect(ThemeKits.isTestMode('?a=1&kit=test')).toBe(true);
    expect(ThemeKits.isTestMode('?kit=other')).toBe(false);
    expect(ThemeKits.isTestMode('')).toBe(false);
    expect(ThemeKits.isTestMode(undefined)).toBe(false);
  });

  test('availableKits returns nothing when no kit is ready and test mode is off', () => {
    expect(loadThemeKits([]).availableKits('')).toEqual([]);
  });

  test('availableKits keeps KITS order for ready kits and ignores unknown ids', () => {
    const ThemeKits = loadThemeKits(['space', 'birthday', 'ghost']);
    expect(ThemeKits.availableKits('').map((kit) => kit.id)).toEqual(['birthday', 'space']);
  });

  test('availableKits adds the test kit last in test mode only', () => {
    const ThemeKits = loadThemeKits(['birthday']);
    expect(ThemeKits.availableKits('?kit=test').map((kit) => kit.id)).toEqual(['birthday', 'test']);
    expect(ThemeKits.availableKits('').map((kit) => kit.id)).toEqual(['birthday']);
  });

  test('availableKits defaults to the current location search', () => {
    const ThemeKits = loadThemeKits([]);
    globalThis.window.history.pushState({}, '', '/?kit=test');
    try {
      expect(ThemeKits.availableKits().map((kit) => kit.id)).toEqual(['test']);
    } finally {
      globalThis.window.history.pushState({}, '', '/');
    }
  });

  test('kitForThemeName matches the label of an available kit only', () => {
    const ThemeKits = loadThemeKits(['birthday']);
    expect(ThemeKits.kitForThemeName('Compleanno', '').id).toBe('birthday');
    expect(ThemeKits.kitForThemeName('Natale', '')).toBeNull();
    expect(ThemeKits.kitForThemeName('Prova', '')).toBeNull();
    expect(ThemeKits.kitForThemeName('Prova', '?kit=test').id).toBe('test');
  });

  test('pieceSrc builds the asset path', () => {
    expect(loadThemeKits([]).pieceSrc('test', 'hero')).toBe('assets/themes/test/hero.webp');
  });
});

describe('ThemeKits recipes', () => {
  const tipos = Object.keys(VIEWBOXES);

  test.each(tipos)('%s recipe has the expected viewBox, zones for its fields and a badge', (tipo) => {
    const { RECIPES } = loadThemeKits([]);
    const recipe = RECIPES[tipo];
    expect(recipe.viewBox).toEqual(VIEWBOXES[tipo]);
    const zoneFields = recipe.zones.flatMap((zone) => zone.fields);
    expect([...zoneFields].sort()).toEqual([...CAMPI_FIELDS[tipo]].sort());
    recipe.zones.forEach((zone) => {
      expect(zone.x).toBeGreaterThanOrEqual(0);
      expect(zone.y).toBeGreaterThanOrEqual(0);
      expect(zone.x + zone.width).toBeLessThanOrEqual(recipe.viewBox[0]);
      expect(zone.y + zone.height).toBeLessThanOrEqual(recipe.viewBox[1]);
    });
    expect(recipe.badge).toEqual(
      expect.objectContaining({ xPct: expect.any(Number), yPct: expect.any(Number), widthPct: expect.any(Number) })
    );
    recipe.pieces.forEach((placement) => {
      expect(placement).toEqual(expect.objectContaining({
        piece: expect.any(String),
        xPct: expect.any(Number),
        yPct: expect.any(Number),
        widthPct: expect.any(Number),
        rotation: expect.any(Number),
        z: expect.any(Number)
      }));
    });
  });

  test.each(tipos)('%s placements and badge stay inside the sheet percentages', (tipo) => {
    const recipe = loadThemeKits([]).RECIPES[tipo];
    [...recipe.pieces, recipe.badge].forEach((item) => {
      expect(item.xPct).toBeGreaterThanOrEqual(0);
      expect(item.xPct).toBeLessThanOrEqual(100);
      expect(item.yPct).toBeGreaterThanOrEqual(0);
      expect(item.yPct).toBeLessThanOrEqual(100);
      expect(item.widthPct).toBeGreaterThan(0);
      expect(item.widthPct).toBeLessThanOrEqual(100);
    });
  });

  test.each(['invito', 'biglietto'])('%s keeps the scene on the left and the texts on the right', (tipo) => {
    const recipe = loadThemeKits([]).RECIPES[tipo];
    const hero = recipe.pieces.find((placement) => placement.piece === 'hero');
    expect(hero.xPct).toBeLessThan(50);
    expect(hero.yPct).toBeGreaterThan(50);
    recipe.zones.forEach((zone) => {
      expect(zone.x).toBeGreaterThanOrEqual(recipe.viewBox[0] / 2);
    });
  });

  test('segnalibro has a tall placement and no hero', () => {
    const pieces = loadThemeKits([]).RECIPES.segnalibro.pieces.map((placement) => placement.piece);
    expect(pieces).toContain('tall');
    expect(pieces).not.toContain('hero');
  });

  test.each(['invito', 'biglietto', 'certificato', 'striscione'])('%s has hero, sidekick and garland', (tipo) => {
    const pieces = loadThemeKits([]).RECIPES[tipo].pieces.map((placement) => placement.piece);
    expect(pieces).toEqual(expect.arrayContaining(['hero', 'sidekick', 'garland']));
  });

  test('biglietto garland hangs from the top edge of the card', () => {
    const garland = loadThemeKits([]).RECIPES.biglietto.pieces.find((placement) => placement.piece === 'garland');
    expect(garland).toMatchObject({ xPct: 50, yPct: 11, widthPct: 96, rotation: 0 });
  });

  test('buildKitTemplate returns an svg with the viewBox and one text zone per recipe zone', () => {
    const ThemeKits = loadThemeKits([]);
    const template = ThemeKits.buildKitTemplate('test', 'invito');
    expect(template.kitId).toBe('test');
    expect(template.nome).toBe('Prova');
    expect(template.coloreAccento).toBe(ThemeKits.getKit('test').accent);
    expect(template.background).toBe(ThemeKits.getKit('test').background);
    expect(template.svg).toContain('viewBox="0 0 800 566"');
    expect(template.svg).toContain('class="template-svg"');
    expect(template.svg).toContain('preserveAspectRatio="none"');
    const zoneCount = (template.svg.match(/data-text-zone="/g) || []).length;
    expect(zoneCount).toBe(ThemeKits.RECIPES.invito.zones.length);
    expect(template.svg).toContain('data-text-zone="festeggiato|quando|dove"');
  });

  test('buildKitTemplate parses as svg with the zone rects', () => {
    const ThemeKits = loadThemeKits([]);
    const template = ThemeKits.buildKitTemplate('test', 'striscione');
    const holder = globalThis.document.createElement('div');
    holder.innerHTML = template.svg;
    const zones = holder.querySelectorAll('rect[data-text-zone]');
    expect(zones).toHaveLength(ThemeKits.RECIPES.striscione.zones.length);
    expect(zones[0].getAttribute('fill')).toBe('#FFFFFF');
    expect(zones[0].getAttribute('opacity')).toBe('0.42');
    expect(zones[0].getAttribute('rx')).toBe('24');
  });

  test('buildKitTemplate and buildRecipePieces return null and [] for unknown input', () => {
    const ThemeKits = loadThemeKits([]);
    expect(ThemeKits.buildKitTemplate('nope', 'invito')).toBeNull();
    expect(ThemeKits.buildKitTemplate('test', 'nope')).toBeNull();
    expect(ThemeKits.buildRecipePieces('nope', 'invito', () => 'x')).toEqual([]);
    expect(ThemeKits.buildRecipePieces('test', 'nope', () => 'x')).toEqual([]);
  });

  test('buildRecipePieces drops ground and takes each id from the generator', () => {
    const ThemeKits = loadThemeKits([]);
    let counter = 0;
    const result = ThemeKits.buildRecipePieces('test', 'biglietto', () => `id-${counter++}`);
    const recipePieces = ThemeKits.RECIPES.biglietto.pieces.filter((placement) => placement.piece !== 'ground');
    expect(result).toHaveLength(recipePieces.length);
    expect(result.map((piece) => piece.piece)).not.toContain('ground');
    expect(result.map((piece) => piece.id)).toEqual(recipePieces.map((_, index) => `id-${index}`));
    result.forEach((piece, index) => {
      expect(piece).toEqual({
        id: `id-${index}`,
        kitId: 'test',
        piece: recipePieces[index].piece,
        xPct: recipePieces[index].xPct,
        yPct: recipePieces[index].yPct,
        widthPct: recipePieces[index].widthPct,
        rotation: recipePieces[index].rotation,
        z: recipePieces[index].z
      });
    });
  });
});

describe('ThemeKits lettering presets', () => {
  test('birthday adds its own phrase after the shared ones', () => {
    expect(loadThemeKits([]).letteringPresets('birthday')).toEqual(
      ['Auguri!', 'Sei invitato!', 'Grazie!', 'Evviva!', 'Bravo!', 'Buon compleanno!']
    );
  });

  test('christmas ends with its own phrase', () => {
    const presets = loadThemeKits([]).letteringPresets('christmas');
    expect(presets[presets.length - 1]).toBe('Buon Natale!');
  });

  test.each(['space', 'animals', 'unicorn', 'test'])('%s has only the five shared phrases', (kitId) => {
    expect(loadThemeKits([]).letteringPresets(kitId)).toHaveLength(5);
  });

  test('unknown kit has no presets', () => {
    expect(loadThemeKits([]).letteringPresets('nope')).toEqual([]);
  });
});

describe('ThemeKits.parseAge', () => {
  test.each([
    ['', null],
    ['0', null],
    ['100', null],
    ['5.5', null],
    ['abc', null],
    [' 7 ', 7],
    ['1', 1],
    ['99', 99],
    [undefined, null],
    [null, null]
  ])('parseAge(%j) is %j', (input, expected) => {
    expect(loadThemeKits([]).parseAge(input)).toBe(expected);
  });
});

describe('ThemeKits recipe frames', () => {
  test('buildRecipeFrames gives the biglietto polaroid', () => {
    const ThemeKits = loadThemeKits([]);
    let counter = 0;
    expect(ThemeKits.buildRecipeFrames('test', 'biglietto', () => `id-${counter++}`)).toEqual([{
      id: 'id-0',
      frame: 'polaroid',
      src: null,
      aspect: 1,
      xPct: 30,
      yPct: 50,
      widthPct: 27,
      rotation: 10,
      fromRecipe: true
    }]);
  });

  test('buildRecipeFrames returns [] for segnalibro and for an unknown kit', () => {
    const ThemeKits = loadThemeKits([]);
    expect(ThemeKits.buildRecipeFrames('test', 'segnalibro', () => 'x')).toEqual([]);
    expect(ThemeKits.buildRecipeFrames('nope', 'biglietto', () => 'x')).toEqual([]);
  });

  test('recipe frames stay inside the sheet percentages', () => {
    const frames = loadThemeKits([]).RECIPES.biglietto.frames;
    frames.forEach((item) => {
      ['xPct', 'yPct', 'widthPct'].forEach((key) => {
        expect(item[key]).toBeGreaterThanOrEqual(0);
        expect(item[key]).toBeLessThanOrEqual(100);
      });
    });
  });

  test('releaseRecipeFrames drops empty recipe frames and unmarks filled ones', () => {
    const ThemeKits = loadThemeKits([]);
    const plain = { id: 'a', src: 'data:image/png;base64,AA' };
    const filled = { id: 'b', src: 'data:image/png;base64,BB', fromRecipe: true };
    const empty = { id: 'c', src: null, frame: 'polaroid', fromRecipe: true };
    expect(ThemeKits.releaseRecipeFrames([plain, filled, empty]))
      .toEqual([plain, { id: 'b', src: 'data:image/png;base64,BB' }]);
  });
});
