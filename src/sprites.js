/* ============================================================
   Sprites — programmatic pixel art (Integer pixels, SNES style)
   Each sprite is an offscreen canvas ~40x40, nearest-neighbor
   scaled at draw time.
   ============================================================ */
window.Sprites = (() => {
  const OUTLINE = '#1b1526';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }
  function rect(g, x, y, w, h, color) {
    g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function circle(g, cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      rect(g, cx - w, cy + dy, 2 * w + 1, 1, color);
    }
  }
  function ellipse(g, cx, cy, rx, ry, color) {
    for (let dy = -ry; dy <= ry; dy++) {
      const t = 1 - (dy * dy) / (ry * ry);
      if (t < 0) continue;
      const w = Math.floor(rx * Math.sqrt(t));
      rect(g, cx - w, cy + dy, 2 * w + 1, 1, color);
    }
  }
  function triUp(g, x, y, w, h, color) {
    const cx = x + w / 2;
    for (let i = 0; i < h; i++) {
      const t = (i + 1) / h;
      const rw = Math.floor((w / 2) * t);
      rect(g, Math.round(cx - rw), y + i, rw * 2 + 1, 1, color);
    }
  }
  function triDown(g, x, y, w, h, color) {
    const cx = x + w / 2;
    for (let i = 0; i < h; i++) {
      const t = 1 - (i + 1) / h;
      const rw = Math.floor((w / 2) * t);
      rect(g, Math.round(cx - rw), y + i, rw * 2 + 1, 1, color);
    }
  }
  function line(g, x1, y1, x2, y2, color, thickness = 1) {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const x = x1 + (x2 - x1) * (i / steps);
      const y = y1 + (y2 - y1) * (i / steps);
      rect(g, x - (thickness - 1) / 2, y - (thickness - 1) / 2, thickness, thickness, color);
    }
  }

  /* ---------- Dog family (good guys) ---------- */
  function drawDog(opts) {
    const { body = '#3a3148', ear = '#241d30', cream = '#f3e3c3', iris = '#8fd3ff', outline = OUTLINE, boss = false } = opts || {};
    const [c, g] = makeCanvas(40, 40);
    const big = boss ? 1.25 : 1;
    // ears (big floppy ears, drooping down the sides)
    ellipse(g, 8, 15, 5, 11, outline);
    ellipse(g, 8, 15, 4, 10, ear);
    ellipse(g, 32, 15, 5, 11, outline);
    ellipse(g, 32, 15, 4, 10, ear);
    rect(g, 6, 13, 1, 9, ear); rect(g, 33, 13, 1, 9, ear); // outer ear flaps
    // head
    ellipse(g, 20, 14, 11, 10, outline);
    ellipse(g, 20, 14, 10, 9, body);
    // forehead lighter patch
    ellipse(g, 20, 9, 5, 3, body === '#3a3148' ? '#433a56' : cream);
    // big eyes
    circle(g, 14, 13, 4, '#ffffff');
    circle(g, 26, 13, 4, '#ffffff');
    circle(g, 14, 13, 3, iris);
    circle(g, 26, 13, 3, iris);
    circle(g, 14, 13, 1, OUTLINE);
    circle(g, 26, 13, 1, OUTLINE);
    rect(g, 12, 11, 2, 1, '#ffffff'); rect(g, 24, 11, 2, 1, '#ffffff'); // highlight
    // muzzle
    ellipse(g, 20, 21, 7, 5, cream);
    ellipse(g, 20, 21, 7, 5, 'rgba(0,0,0,0)'); // keep
    rect(g, 16, 22, 9, 3, cream); // muzzle lower
    // nose
    circle(g, 20, 18, 2, outline);
    circle(g, 20, 18, 1, '#ff8fa8');
    // mouth + tongue
    line(g, 20, 20, 20, 23, outline, 1);
    rect(g, 19, 23, 3, 2, '#ff8fa8');
    // body
    ellipse(g, 20, 30, 9, 6, outline);
    ellipse(g, 20, 30, 8, 5, body);
    // cream chest patch
    ellipse(g, 20, 29, 5, 4, cream);
    // little legs
    rect(g, 12, 33, 4, 5, outline);
    rect(g, 12, 33, 3, 4, body);
    rect(g, 24, 33, 4, 5, outline);
    rect(g, 24, 33, 3, 4, body);
    rect(g, 11, 37, 4, 2, outline); rect(g, 11, 37, 3, 1, cream);
    rect(g, 24, 37, 4, 2, outline); rect(g, 24, 37, 3, 1, cream);
    // floppy tail to the right
    ellipse(g, 31, 28, 3, 6, outline);
    ellipse(g, 31, 28, 2, 5, ear);
    return c;
  }

  function drawDogClosedEyes() {
    const [c, g] = makeCanvas(40, 40);
    drawDog({ body: '#3a3148', ear: '#241d30' });
    // redraw closed-eye version by cloning canvas then overpaint
    g.drawImage(drawDog(), 0, 0);
    // cover eyes with body color, then draw slit lines
    g.fillStyle = '#3a3148';
    g.fillRect(10, 10, 8, 6); g.fillRect(22, 10, 8, 6);
    g.fillStyle = OUTLINE;
    // closed eye slits
    g.fillRect(12, 13, 4, 1); g.fillRect(24, 13, 4, 1);
    return c;
  }

  /* ---------- Cats & other animals (bad guys) ---------- */
  function drawCat(opts) {
    const { body = '#8a8a92', ear = '#63636d', outline = OUTLINE, belly = '#f5efe0', boss = false } = opts || {};
    const [c, g] = makeCanvas(40, 40);
    // ears (pointy)
    triUp(g, 7, 2, 8, 10, outline);
    triUp(g, 25, 2, 8, 10, outline);
    triUp(g, 9, 5, 5, 7, body);
    triUp(g, 26, 5, 5, 7, body);
    // head
    ellipse(g, 20, 16, 11, 9, outline);
    ellipse(g, 20, 16, 10, 8, body);
    // eyes: slanted slitted (mean feline)
    circle(g, 14, 14, 3, '#ffe14d');
    circle(g, 26, 14, 3, '#ffe14d');
    circle(g, 14, 14, 1, OUTLINE);
    circle(g, 26, 14, 1, OUTLINE);
    // muzzle
    ellipse(g, 20, 21, 6, 4, belly);
    circle(g, 20, 19, 1, '#ff8fa8');
    line(g, 20, 20, 20, 22, outline, 1);
    line(g, 17, 21, 13, 20, outline, 1); line(g, 23, 21, 27, 20, outline, 1); // whisker-ish
    // body
    ellipse(g, 20, 31, 9, 6, outline);
    ellipse(g, 20, 31, 8, 5, body);
    ellipse(g, 20, 30, 5, 4, belly);
    // tail (curled, animated bob)
    line(g, 28, 30, 35, 26, outline, 3);
    line(g, 28, 30, 35, 26, body, 2);
    // legs
    rect(g, 13, 35, 3, 4, outline); rect(g, 13, 35, 2, 3, body);
    rect(g, 24, 35, 3, 4, outline); rect(g, 24, 35, 2, 3, body);
    return c;
  }

  function drawFrog() {
    const [c, g] = makeCanvas(40, 40);
    // big eyes on stalks
    circle(g, 13, 6, 4, OUTLINE); circle(g, 13, 6, 3, '#7ddc4d'); circle(g, 13, 6, 2, '#ffffff'); circle(g, 13, 6, 1, OUTLINE);
    circle(g, 27, 6, 4, OUTLINE); circle(g, 27, 6, 3, '#7ddc4d'); circle(g, 27, 6, 2, '#ffffff'); circle(g, 27, 6, 1, OUTLINE);
    // head/body
    ellipse(g, 20, 22, 13, 10, OUTLINE);
    ellipse(g, 20, 22, 12, 9, '#6bcb46');
    ellipse(g, 20, 26, 8, 5, '#c8f0a0');
    // mouth
    line(g, 11, 21, 29, 21, OUTLINE, 1);
    line(g, 13, 20, 15, 22, '#ffffff', 1);
    // legs
    ellipse(g, 8, 31, 4, 4, OUTLINE); ellipse(g, 8, 31, 3, 3, '#4d9b32');
    ellipse(g, 32, 31, 4, 4, OUTLINE); ellipse(g, 32, 31, 3, 3, '#4d9b32');
    return c;
  }

  function drawRat() {
    const [c, g] = makeCanvas(40, 40);
    // big round ears
    circle(g, 11, 8, 4, OUTLINE); circle(g, 11, 8, 3, '#b0a4c8'); circle(g, 11, 8, 1, '#ff8fa8');
    circle(g, 29, 8, 4, OUTLINE); circle(g, 29, 8, 3, '#b0a4c8'); circle(g, 29, 8, 1, '#ff8fa8');
    // body
    ellipse(g, 20, 24, 12, 8, OUTLINE);
    ellipse(g, 20, 24, 11, 7, '#a89ec2');
    ellipse(g, 20, 27, 7, 4, '#e2dcef');
    // long snout
    line(g, 20, 22, 20, 16, '#a89ec2', 4);
    circle(g, 20, 15, 2, '#ff8fa8');
    // eyes
    circle(g, 13, 19, 2, OUTLINE); circle(g, 27, 19, 2, OUTLINE);
    // nose
    circle(g, 20, 14, 1, '#1b1526');
    circle(g, 20, 14, 1, '#ff8fa8');
    // tail
    line(g, 31, 29, 38, 32, OUTLINE, 2);
    line(g, 31, 29, 38, 32, '#d8b4e0', 1);
    // feet
    rect(g, 13, 31, 5, 3, OUTLINE); rect(g, 22, 31, 5, 3, OUTLINE);
    return c;
  }

  function drawOwl() {
    const [c, g] = makeCanvas(40, 40);
    // ear tufts
    triUp(g, 9, 2, 6, 8, OUTLINE); triUp(g, 9, 4, 4, 6, '#8a6a4a');
    triUp(g, 25, 2, 6, 8, OUTLINE); triUp(g, 25, 4, 4, 6, '#8a6a4a');
    // body
    ellipse(g, 20, 20, 12, 13, OUTLINE);
    ellipse(g, 20, 20, 11, 12, '#8a6a4a');
    // wings
    ellipse(g, 8, 22, 4, 9, OUTLINE); ellipse(g, 8, 22, 3, 8, '#6a5038');
    ellipse(g, 32, 22, 4, 9, OUTLINE); ellipse(g, 32, 22, 3, 8, '#6a5038');
    // big eyes
    circle(g, 14, 14, 5, '#ffffff'); circle(g, 26, 14, 5, '#ffffff');
    circle(g, 14, 14, 3, '#ffffff'); circle(g, 26, 14, 3, '#ffffff');
    circle(g, 14, 14, 2, '#ffc93c'); circle(g, 26, 14, 2, '#ffc93c');
    circle(g, 14, 14, 1, OUTLINE); circle(g, 26, 14, 1, OUTLINE);
    // belly feathers
    ellipse(g, 20, 27, 6, 5, '#d8b888');
    for (let i = 0; i < 3; i++) rect(g, 15 + i * 3, 24 + (i % 2) * 2, 2, 2, '#a87f58');
    // beak
    triUp(g, 18, 18, 4, 4, '#ffb23c');
    rect(g, 19, 20, 2, 2, '#ffb23c');
    // feet
    rect(g, 13, 33, 4, 2, '#ffb23c'); rect(g, 23, 33, 4, 2, '#ffb23c');
    return c;
  }

  function drawBoar() {
    const [c, g] = makeCanvas(40, 40);
    // ears
    triUp(g, 11, 4, 8, 8, OUTLINE); triUp(g, 11, 6, 6, 6, '#7a5a44');
    triUp(g, 21, 4, 8, 8, OUTLINE); triUp(g, 21, 6, 6, 6, '#7a5a44');
    // body
    ellipse(g, 20, 22, 14, 11, OUTLINE);
    ellipse(g, 20, 22, 13, 10, '#7a5a44');
    // belly
    ellipse(g, 20, 27, 9, 5, '#c9a68a');
    // snout
    ellipse(g, 20, 18, 6, 5, OUTLINE);
    ellipse(g, 20, 18, 5, 4, '#9a7460');
    rect(g, 17, 17, 2, 2, '#1b1526'); rect(g, 21, 17, 2, 2, '#1b1526');
    // tusks
    triDown(g, 14, 22, 4, 6, '#ffffff');
    triDown(g, 22, 22, 4, 6, '#ffffff');
    // eyes (angry)
    circle(g, 13, 12, 2, '#ffe14d'); circle(g, 27, 12, 2, '#ffe14d');
    circle(g, 13, 12, 1, OUTLINE); circle(g, 27, 12, 1, OUTLINE);
    // legs
    rect(g, 11, 33, 4, 4, OUTLINE); rect(g, 25, 33, 4, 4, OUTLINE);
    return c;
  }

  function drawCatLord() {
    const [c, g] = makeCanvas(48, 48);
    // crown
    triUp(g, 15, 1, 18, 7, OUTLINE);
    triUp(g, 17, 2, 6, 5, '#ffd54d'); triUp(g, 22, 2, 6, 6, '#ffd54d'); triUp(g, 27, 2, 6, 5, '#ffd54d');
    rect(g, 17, 7, 14, 2, '#ffd54d');
    // ears
    triUp(g, 8, 9, 10, 11, OUTLINE); triUp(g, 8, 11, 8, 9, '#3a2b4d');
    triUp(g, 30, 9, 10, 11, OUTLINE); triUp(g, 30, 11, 8, 9, '#3a2b4d');
    // head
    ellipse(g, 24, 24, 13, 10, OUTLINE);
    ellipse(g, 24, 24, 12, 9, '#4a3a5e');
    ellipse(g, 24, 20, 6, 3, '#5a4a6e');
    // eyes: dramatic red slits
    circle(g, 18, 22, 3, '#ff4d4d'); circle(g, 30, 22, 3, '#ff4d4d');
    circle(g, 18, 22, 1, '#1b1526'); circle(g, 30, 22, 1, '#1b1526');
    // muzzle
    ellipse(g, 24, 29, 5, 3, '#6a5a7e');
    circle(g, 24, 27, 1, '#ff8fa8');
    // body
    ellipse(g, 24, 40, 12, 6, OUTLINE);
    ellipse(g, 24, 40, 11, 5, '#4a3a5e');
    // tail
    line(g, 33, 38, 41, 29, OUTLINE, 3);
    line(g, 33, 38, 41, 29, '#4a3a5e', 2);
    // claws
    rect(g, 15, 44, 4, 3, OUTLINE); rect(g, 29, 44, 4, 3, OUTLINE);
    return c;
  }

  /* ---------- Portraits (16x16) ---------- */
  function drawDogPortrait(opts, size = 24) {
    const { body = '#3a3148', ear = '#241d30', iris = '#8fd3ff', cream = '#f3e3c3' } = opts || {};
    const [c, g] = makeCanvas(size, size);
    const k = size / 40;
    // simplified: ears + head
    ellipse(g, 6, 9 * k, 4, 7 * k, ear);
    ellipse(g, size - 6, 9 * k, 4, 7 * k, ear);
    ellipse(g, size / 2, 9 * k, 8 * k, 8 * k, OUTLINE);
    ellipse(g, size / 2, 9 * k, 7 * k, 7 * k, body);
    circle(g, size / 2 - 3.4 * k, 8 * k, 2 * k, '#ffffff');
    circle(g, size / 2 + 3.4 * k, 8 * k, 2 * k, '#ffffff');
    circle(g, size / 2 - 3.4 * k, 8 * k, 1.4 * k, iris);
    circle(g, size / 2 + 3.4 * k, 8 * k, 1.4 * k, iris);
    ellipse(g, size / 2, 12.5 * k, 3.4 * k, 2.4 * k, cream);
    circle(g, size / 2, 11.5 * k, 1, '#ff8fa8');
    return c;
  }

  function drawCatPortrait(opts, size = 24) {
    const { body = '#8a8a92', belly = '#f5efe0' } = opts || {};
    const [c, g] = makeCanvas(size, size);
    const k = size / 40;
    triUp(g, 4, 3, 6, 8, OUTLINE); triUp(g, 4, 5, 4, 6, body);
    triUp(g, size - 10, 3, 6, 8, OUTLINE); triUp(g, size - 10, 5, 4, 6, body);
    ellipse(g, size / 2, 13 * k, 9 * k, 8 * k, OUTLINE);
    ellipse(g, size / 2, 13 * k, 8 * k, 7 * k, body);
    circle(g, size / 2 - 3.4 * k, 12 * k, 1.8 * k, '#ffe14d');
    circle(g, size / 2 + 3.4 * k, 12 * k, 1.8 * k, '#ffe14d');
    circle(g, size / 2 - 3.4 * k, 12 * k, 0.8 * k, OUTLINE);
    circle(g, size / 2 + 3.4 * k, 12 * k, 0.8 * k, OUTLINE);
    ellipse(g, size / 2, 16.5 * k, 3 * k, 2 * k, belly);
    circle(g, size / 2, 15.5 * k, 0.8 * k, '#ff8fa8');
    return c;
  }

  /* ---------- Tiles (16x16) ---------- */
  const TILE = 16;
  function makeTile(fn) {
    const [c, g] = makeCanvas(TILE, TILE);
    fn(g);
    return c;
  }
  const tiles = {};

  tiles.grass = makeTile((g) => {
    g.fillStyle = '#3fa640'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#358f37';
    g.fillRect(2, 3, 3, 1); g.fillRect(9, 6, 2, 1); g.fillRect(5, 11, 3, 1); g.fillRect(12, 13, 2, 1);
    g.fillStyle = '#54c255';
    g.fillRect(6, 8, 2, 1); g.fillRect(12, 2, 2, 1); g.fillRect(1, 14, 2, 1);
  });
  tiles.flower = makeTile((g) => {
    // grass base + flowers
    const base = makeCanvas(TILE, TILE)[1];
    // draw grass
    g.fillStyle = '#3fa640'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#358f37'; g.fillRect(4, 5, 3, 1); g.fillRect(10, 12, 2, 1);
    // yellow flower
    g.fillStyle = '#ffd54d'; g.fillRect(3, 3, 2, 1); g.fillRect(4, 2, 1, 2);
    g.fillStyle = '#fff2b0'; g.fillRect(3, 3, 1, 1);
    // pink flower
    g.fillStyle = '#ff8fc0'; g.fillRect(10, 9, 2, 1); g.fillRect(11, 8, 1, 2);
    g.fillStyle = '#ffc4dc'; g.fillRect(10, 9, 1, 1);
  });
  tiles.path = makeTile((g) => {
    g.fillStyle = '#d8b878'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#c9a863'; g.fillRect(2, 2, 3, 1); g.fillRect(9, 6, 2, 1); g.fillRect(4, 11, 3, 1);
    g.fillStyle = '#ecd39a'; g.fillRect(8, 3, 2, 1); g.fillRect(12, 12, 2, 1);
  });
  tiles.water = makeTile((g) => {
    g.fillStyle = '#2f7fd4'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#5cb3ff'; g.fillRect(1, 3, 4, 1); g.fillRect(9, 9, 5, 1);
    g.fillStyle = '#1e5fa8'; g.fillRect(2, 12, 4, 1); g.fillRect(11, 5, 3, 1);
  });
  tiles.tree = makeTile((g) => {
    // grass base
    g.fillStyle = '#3fa640'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#358f37'; g.fillRect(2, 12, 3, 1); g.fillRect(10, 3, 2, 1);
    // trunk
    g.fillStyle = '#6a4a2f'; g.fillRect(7, 9, 3, 5);
    g.fillStyle = '#4e3520'; g.fillRect(9, 9, 1, 5);
    // leaves
    g.fillStyle = '#1e6b2e';
    g.fillRect(3, 1, 10, 8); g.fillRect(2, 3, 2, 5); g.fillRect(13, 3, 1, 5);
    g.fillStyle = '#2f9b3d';
    g.fillRect(4, 2, 5, 4); g.fillRect(9, 3, 4, 3);
    g.fillStyle = '#4dd15e'; g.fillRect(5, 2, 2, 2);
  });
  tiles.rock = makeTile((g) => {
    g.fillStyle = '#3fa640'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#7a7a8a'; g.fillRect(3, 6, 10, 6); g.fillRect(5, 4, 6, 3);
    g.fillStyle = '#9a9aaa'; g.fillRect(4, 5, 4, 2);
    g.fillStyle = '#565664'; g.fillRect(10, 10, 2, 1);
  });
  tiles.mountain = makeTile((g) => {
    g.fillStyle = '#3fa640'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#6b6b7a'; g.fillRect(2, 7, 12, 8); g.fillRect(5, 3, 6, 5);
    g.fillStyle = '#8b8b9a'; g.fillRect(6, 4, 4, 3);
    g.fillStyle = '#ffffff'; g.fillRect(6, 3, 3, 2); // snowcap
  });
  tiles.castle = makeTile((g) => {
    // castle wall
    g.fillStyle = '#8d86a0'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#6e6885'; g.fillRect(0, 0, TILE, 2); g.fillRect(0, 14, TILE, 2);
    g.fillStyle = '#a9a3bd'; g.fillRect(1, 3, 3, 3); g.fillRect(6, 4, 3, 2); g.fillRect(11, 3, 3, 2);
  });
  tiles.gate = makeTile((g) => {
    g.fillStyle = '#5e5878'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#3a3550'; g.fillRect(3, 3, 10, 13);
    g.fillStyle = '#221e33'; g.fillRect(5, 5, 6, 11);
    g.fillStyle = '#2a2440'; g.fillRect(7, 5, 2, 11);
    g.fillStyle = '#ffd54d'; g.fillRect(7, 1, 2, 2); // lantern
  });
  tiles.gateTop = makeTile((g) => {
    // castle top with red roof
    g.fillStyle = '#8d86a0'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#d4483c'; g.fillRect(0, 0, TILE, 3); g.fillRect(2, 3, 12, 2);
    g.fillStyle = '#ff7a6a'; g.fillRect(3, 1, 4, 1);
  });

  /* ---------- Particle / sparkle ---------- */
  function sparkle(size = 12, color = '#ffffff') {
    const [c, g] = makeCanvas(size, size);
    g.fillStyle = color;
    g.fillRect(size / 2 - 1, 0, 2, size);
    g.fillRect(0, size / 2 - 1, size, 2);
    return c;
  }

  const cache = new Map();
  function cached(key, fn) {
    if (!cache.has(key)) cache.set(key, fn());
    return cache.get(key);
  }
  function dogSprite(body, ear, iris, cream) {
    return cached('dog|' + body + '|' + ear + '|' + iris + '|' + cream,
      () => drawDog({ body, ear, iris, cream }));
  }

  return {
    OUTLINE,
    drawDog, drawDogClosedEyes, dogSprite, drawCat, drawFrog, drawRat, drawOwl, drawBoar, drawCatLord,
    drawDogPortrait, drawCatPortrait,
    tiles, sparkle,
    cached,
  };
})();
