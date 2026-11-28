/* ============================================================
   GameData — characters, enemies, map & dialogue
   ============================================================ */
window.GameData = (() => {
  const PARTY = [
    {
      id: 'merlin', name: 'Merlin', kind: 'dog',
      body: '#3a3148', ear: '#241d30', cream: '#f3e3c3', iris: '#8fd3ff',
      maxHP: 92, maxMP: 26, atk: 15, mag: 13, spd: 7, def: 3,
      magicName: 'Howl of the Hound', magicDesc: 'AoE howl', magicCost: 8, magicKind: 'aoe', magicPow: 12,
      portrait: 'dog',
    },
    {
      id: 'millie', name: 'Millie', kind: 'dog', style: 'shepherd',
      body: '#26202e', ear: '#151020', cream: '#e3c89a', iris: '#6fbf6f',
      maxHP: 62, maxMP: 16, atk: 10, mag: 8, spd: 8, def: 2,
      magicName: 'Squeak Snare', magicDesc: 'single hit', magicCost: 4, magicKind: 'single', magicPow: 10,
      portrait: 'dog',
    },
    {
      id: 'ruthie', name: 'Ruthie', kind: 'cat', style: 'spotted',
      body: '#211d29', ear: '#130f1a', cream: '#f0ead9', iris: '#c98fd8',
      maxHP: 74, maxMP: 18, atk: 12, mag: 9, spd: 6, def: 2,
      magicName: 'Snort Blast', magicDesc: 'single hit', magicCost: 5, magicKind: 'single', magicPow: 11,
      portrait: 'cat',
    },
  ];

  const ENEMIES = [
    {
      id: 'tabby', name: 'Tabby Cat', shortName: 'Tabby', kind: 'cat',
      body: '#8a8a92', ear: '#63636d', boss: false,
      maxHP: 34, atk: 11, mag: 6, spd: 9, exp: 12, coins: 14,
      special: { name: 'Claw Slash', pow: 1.35, kind: 'single' },
    },
    {
      id: 'blackcat', name: 'Rogue Black Cat', shortName: 'Black Cat', kind: 'cat',
      body: '#3a3345', ear: '#241d30', boss: false,
      maxHP: 40, atk: 13, mag: 9, spd: 10, exp: 17, coins: 22,
      special: { name: 'Shadow Pounce', pow: 1.4, kind: 'single' },
    },
    {
      id: 'rat', name: 'Whisker Rat', shortName: 'Rat', kind: 'rat',
      body: '#a89ec2', boss: false,
      maxHP: 26, atk: 9, mag: 5, spd: 12, exp: 9, coins: 11,
      special: { name: 'Bite', pow: 1.3, kind: 'single' },
    },
    {
      id: 'frog', name: 'Bog Frog', shortName: 'Frog', kind: 'frog',
      body: '#6bcb46', boss: false,
      maxHP: 32, atk: 10, mag: 7, spd: 6, exp: 10, coins: 12,
      special: { name: 'Tongue Lash', pow: 1.3, kind: 'single' },
    },
    {
      id: 'owl', name: 'Hooded Owl', shortName: 'Owl', kind: 'owl',
      body: '#8a6a4a', boss: false,
      maxHP: 30, atk: 10, mag: 11, spd: 10, exp: 13, coins: 15,
      special: { name: 'Moonbeam', pow: 1.2, kind: 'aoe' },
    },
    {
      id: 'boar', name: 'Rabid Boar', shortName: 'Boar', kind: 'boar',
      body: '#7a5a44', boss: false,
      maxHP: 44, atk: 14, mag: 6, spd: 8, exp: 16, coins: 20,
      special: { name: 'Tusk Rush', pow: 1.5, kind: 'single' },
    },
  ];

  const BOSS = {
    id: 'catlord', name: 'The Blackfang Catlord', shortName: 'Catlord', kind: 'catlord',
    body: '#4a3a5e', boss: true,
    maxHP: 140, atk: 19, mag: 16, spd: 12, exp: 80, coins: 100,
    special: { name: 'Tail of Doom', pow: 1.7, kind: 'aoe' },
  };

  const ITEMS = [
    { id: 'potion', name: 'Potion', desc: 'Heal 45 HP', count: 5, kind: 'heal', pow: 45 },
    { id: 'elixir', name: 'Elixir', desc: 'Revive + 30 HP', count: 2, kind: 'revive', pow: 30 },
  ];

  /* ---------------- Overworld map ---------------- */
  const MAP_W = 34;
  const MAP_H = 26;
  // chars: g=grass p=path w=water t=tree f=flower r=rock m=mountain c=castle wall
  // x=gate(boss warp) .=plain
  function buildMap() {
    const grid = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) row.push('g');
      grid.push(row);
    }
    const tree = (x, y) => { if (x >= 0 && x < MAP_W && y >= 0 && y < MAP_H) grid[y][x] = 't'; };
    const set = (x, y, ch) => { if (x >= 0 && x < MAP_W && y >= 0 && y < MAP_H) grid[y][x] = ch; };

    // border forest (except top-center castle entrance)
    for (let x = 0; x < MAP_W; x++) { tree(x, 0); tree(x, MAP_H - 1); }
    for (let y = 0; y < MAP_H; y++) { tree(0, y); tree(MAP_W - 1, y); }

    // castle occupying the north-center: rows 1..4, cols 11..21 (drawn as one
    // picture by Sprites.drawCastle); the gate is 3 tiles wide on row 4
    for (let y = 1; y <= 4; y++) for (let x = 11; x <= 21; x++) grid[y][x] = 'c';
    for (let x = 15; x <= 17; x++) grid[4][x] = 'x';

    // path: forecourt in front of the gate, then down the middle of the valley
    for (let x = 14; x <= 18; x++) grid[5][x] = 'p';
    for (let y = 5; y <= MAP_H - 2; y++) grid[y][16] = 'p';
    for (let x = 10; x <= 22; x++) grid[6][x] = 'p';

    // lake on the west, small pond east
    for (let y = 10; y <= 15; y++) for (let x = 4; x <= 7; x++) grid[y][x] = 'w';
    grid[10][6] = 'w';

    // mountains upper-left & upper-right corners
    for (let y = 1; y <= 5; y++) for (let x = 2; x <= 6; x++) grid[y][x] = 'm';
    for (let y = 1; y <= 5; y++) for (let x = 27; x <= 31; x++) grid[y][x] = 'm';

    // flowers scattered
    const flowers = [[9, 9], [20, 9], [8, 19], [25, 18], [12, 13], [21, 13], [6, 20], [26, 11], [18, 22], [10, 16]];
    flowers.forEach(([x, y]) => { if (grid[y][x] === 'g') grid[y][x] = 'f'; });

    // trees & rocks sprinkling (kept off path/water/castle)
    const trees = [[3, 8], [30, 8], [10, 5], [23, 5], [5, 17], [28, 17], [3, 22], [29, 22]];
    trees.forEach(([x, y]) => { if (grid[y][x] === 'g') grid[y][x] = 't'; });
    const rocks = [[8, 21], [25, 21], [12, 18], [20, 20]];
    rocks.forEach(([x, y]) => { if (grid[y][x] === 'g') grid[y][x] = 'r'; });

    return grid;
  }

  function isWalkable(char) {
    return char === 'g' || char === 'p' || char === 'f' || char === '.' || char === 'x';
  }

  const DIALOG_INTRO = [
    { speaker: 'Merlin', text: "The Valley of Whiskers is oppressed!" },
    { speaker: 'Millie', text: "That cat is hiding in the castle..." },
    { speaker: 'Ruthie', text: "Come on Millie, come on, Merlin!" },
  ];

  const INTRO_TITLE = 'SUPER MERLIN RPG';
  const SUBTITLE = '— Valley of Whiskers —';

  return { PARTY, ENEMIES, BOSS, ITEMS, MAP_W, MAP_H, buildMap, isWalkable, DIALOG_INTRO, INTRO_TITLE, SUBTITLE };
})();
