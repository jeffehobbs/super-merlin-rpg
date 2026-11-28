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

  /* ---------- Shared cute bits ---------- */
  const BLUSH = '#ff9db5';
  const BLUSH_SOFT = 'rgba(255, 110, 150, 0.55)';
  const PUPIL = '#14101f';
  function blush(g, x, y) {
    rect(g, x - 2, y, 4, 2, BLUSH_SOFT);
    rect(g, x - 1, y, 1, 1, 'rgba(255,255,255,0.35)');
  }
  // big sparkly eye: dark pupil, colored lower half, two highlights
  function cuteEye(g, x, y, iris) {
    ellipse(g, x, y, 3, 4, PUPIL);
    rect(g, x - 2, y + 1, 5, 2, iris);
    rect(g, x - 1, y + 3, 3, 1, iris);
    rect(g, x - 2, y - 3, 2, 2, '#ffffff');
    rect(g, x + 1, y + 1, 1, 1, '#ffffff');
  }
  // happy closed eye: ^
  function happyEye(g, x, y) {
    rect(g, x - 3, y + 1, 1, 1, OUTLINE);
    rect(g, x - 2, y, 1, 1, OUTLINE);
    rect(g, x - 1, y - 1, 3, 1, OUTLINE);
    rect(g, x + 2, y, 1, 1, OUTLINE);
    rect(g, x + 3, y + 1, 1, 1, OUTLINE);
  }
  // little "w" mouth centered on x
  function wMouth(g, x, y) {
    rect(g, x - 2, y, 1, 1, OUTLINE);
    rect(g, x - 1, y + 1, 1, 1, OUTLINE);
    rect(g, x, y, 1, 1, OUTLINE);
    rect(g, x + 1, y + 1, 1, 1, OUTLINE);
    rect(g, x + 2, y, 1, 1, OUTLINE);
  }

  /* ---------- Dog family (good guys) ---------- */
  function drawDog(opts) {
    const { body = '#3a3148', ear = '#241d30', cream = '#f3e3c3', iris = '#8fd3ff', blink = false, collar = '#e8505b', pointy = false } = opts || {};
    const [c, g] = makeCanvas(40, 40);
    // wagging tail (behind body)
    ellipse(g, 30, 28, 3, 4, OUTLINE);
    ellipse(g, 30, 28, 2, 3, ear);
    rect(g, 30, 25, 1, 1, cream);
    // round little body
    ellipse(g, 20, 31, 8, 6, OUTLINE);
    ellipse(g, 20, 31, 7, 5, body);
    ellipse(g, 20, 32, 4, 3, cream);
    // stubby paws with toe beans
    ellipse(g, 15, 36, 3, 2, OUTLINE); ellipse(g, 15, 36, 2, 1, cream);
    ellipse(g, 25, 36, 3, 2, OUTLINE); ellipse(g, 25, 36, 2, 1, cream);
    rect(g, 15, 36, 1, 1, '#ffb3c8'); rect(g, 25, 36, 1, 1, '#ffb3c8');
    // big chibi head
    ellipse(g, 20, 15, 13, 11, OUTLINE);
    ellipse(g, 20, 15, 12, 10, body);
    // soft forehead blaze (tan blaze on the pointy-faced shepherd)
    ellipse(g, 20, 8, 3, 2, pointy ? cream : (body === '#3a3148' ? '#4a4060' : cream));
    // collar + gold tag
    rect(g, 14, 25, 13, 2, OUTLINE);
    rect(g, 15, 25, 11, 1, collar);
    rect(g, 19, 26, 3, 2, '#ffd54d');
    rect(g, 19, 26, 1, 1, '#fff2b0');
    // ears: floppy drapes, or tall pointy triangles (Belgian Shepherd)
    if (pointy) {
      triUp(g, 3, 0, 10, 13, OUTLINE);
      triUp(g, 4, 2, 8, 10, ear);
      triUp(g, 6, 6, 4, 6, '#ffb3c8');
      triUp(g, 27, 0, 10, 13, OUTLINE);
      triUp(g, 28, 2, 8, 10, ear);
      triUp(g, 30, 6, 4, 6, '#ffb3c8');
    } else {
      ellipse(g, 7, 15, 4, 8, OUTLINE);
      ellipse(g, 7, 15, 3, 7, ear);
      ellipse(g, 33, 15, 4, 8, OUTLINE);
      ellipse(g, 33, 15, 3, 7, ear);
    }
    // eyes
    if (blink) { happyEye(g, 15, 16); happyEye(g, 25, 16); }
    else { cuteEye(g, 15, 16, iris); cuteEye(g, 25, 16, iris); }
    blush(g, 12, 21); blush(g, 28, 21);
    // muzzle: button nose + smile + tongue, or a wedge snout for the pointy-faced shepherd
    if (pointy) {
      rect(g, 16, 19, 8, 2, cream);
      rect(g, 17, 21, 6, 2, cream);
      rect(g, 17, 23, 6, 2, cream);
      rect(g, 18, 25, 4, 2, cream);
      rect(g, 19, 27, 2, 2, OUTLINE);
      rect(g, 20, 27, 1, 1, '#6a5f80');
      rect(g, 18, 29, 4, 1, OUTLINE);
    } else {
      ellipse(g, 20, 22, 4, 3, cream);
      rect(g, 19, 19, 3, 2, OUTLINE);
      rect(g, 19, 19, 1, 1, '#6a5f80');
      wMouth(g, 20, 22);
      rect(g, 20, 24, 1, 1, '#ff8fa8');
    }
    return c;
  }

  function drawDogClosedEyes() {
    return drawDog({ blink: true });
  }

  /* ---------- Cats & other animals (mischievous but cute) ---------- */
  function drawCat(opts) {
    const { body = '#8a8a92', ear = '#63636d', outline = OUTLINE, belly = '#f5efe0', eye = '#ffe14d', spots = false } = opts || {};
    const [c, g] = makeCanvas(40, 40);
    // curly tail
    line(g, 26, 33, 32, 30, outline, 4);
    line(g, 32, 30, 33, 22, outline, 4);
    line(g, 26, 33, 32, 30, body, 2);
    line(g, 32, 30, 33, 22, body, 2);
    rect(g, 32, 20, 3, 3, outline); rect(g, 33, 21, 1, 2, ear);
    // body
    ellipse(g, 20, 31, 8, 6, outline);
    ellipse(g, 20, 31, 7, 5, body);
    ellipse(g, 20, 32, 4, 3, belly);
    // paws
    ellipse(g, 15, 36, 3, 2, outline); ellipse(g, 15, 36, 2, 1, belly);
    ellipse(g, 25, 36, 3, 2, outline); ellipse(g, 25, 36, 2, 1, belly);
    // ears with pink insides
    triUp(g, 6, 2, 10, 11, outline);
    triUp(g, 24, 2, 10, 11, outline);
    triUp(g, 8, 5, 6, 8, body);
    triUp(g, 26, 5, 6, 8, body);
    triUp(g, 9, 8, 4, 4, '#ffb3c8');
    triUp(g, 27, 8, 4, 4, '#ffb3c8');
    // head
    ellipse(g, 20, 16, 12, 10, outline);
    ellipse(g, 20, 16, 11, 9, body);
    // white spots: forehead + cheek + body patches
    if (spots) {
      ellipse(g, 20, 8, 3, 2, '#f5f0e0');
      ellipse(g, 27, 11, 2, 2, '#f5f0e0');
      ellipse(g, 11, 27, 3, 2, '#f5f0e0');
      ellipse(g, 26, 32, 2, 2, '#f5f0e0');
    }
    // big round eyes with a little slit pupil
    circle(g, 15, 16, 4, outline);
    circle(g, 25, 16, 4, outline);
    circle(g, 15, 16, 3, eye);
    circle(g, 25, 16, 3, eye);
    rect(g, 15, 14, 1, 5, PUPIL); rect(g, 25, 14, 1, 5, PUPIL);
    rect(g, 13, 14, 1, 1, '#ffffff'); rect(g, 23, 14, 1, 1, '#ffffff');
    rect(g, 14, 13, 1, 1, '#ffffff'); rect(g, 24, 13, 1, 1, '#ffffff');
    blush(g, 11, 21); blush(g, 29, 21);
    // nose + ω mouth
    rect(g, 19, 20, 3, 1, '#ff8fa8'); rect(g, 20, 21, 1, 1, '#ff8fa8');
    wMouth(g, 20, 22);
    // whiskers
    rect(g, 4, 19, 4, 1, outline); rect(g, 4, 22, 4, 1, outline);
    rect(g, 32, 19, 4, 1, outline); rect(g, 32, 22, 4, 1, outline);
    return c;
  }

  function drawFrog() {
    const [c, g] = makeCanvas(40, 40);
    const GREEN = '#6bcb46', DARK = '#4d9b32';
    // feet
    ellipse(g, 9, 34, 4, 2, OUTLINE); ellipse(g, 9, 34, 3, 1, DARK);
    ellipse(g, 31, 34, 4, 2, OUTLINE); ellipse(g, 31, 34, 3, 1, DARK);
    // eye bumps
    circle(g, 13, 12, 6, OUTLINE); circle(g, 13, 12, 5, GREEN);
    circle(g, 27, 12, 6, OUTLINE); circle(g, 27, 12, 5, GREEN);
    // round body
    ellipse(g, 20, 24, 13, 10, OUTLINE);
    ellipse(g, 20, 24, 12, 9, GREEN);
    rect(g, 9, 13, 23, 4, GREEN); // join bumps to body
    ellipse(g, 20, 29, 8, 4, '#c8f0a0');
    // shiny dark eyes
    circle(g, 13, 12, 3, PUPIL); circle(g, 27, 12, 3, PUPIL);
    rect(g, 11, 10, 2, 2, '#ffffff'); rect(g, 25, 10, 2, 2, '#ffffff');
    rect(g, 14, 13, 1, 1, '#ffffff'); rect(g, 28, 13, 1, 1, '#ffffff');
    blush(g, 10, 21); blush(g, 30, 21);
    // big content smile
    rect(g, 15, 20, 1, 1, OUTLINE);
    rect(g, 16, 21, 9, 1, OUTLINE);
    rect(g, 25, 20, 1, 1, OUTLINE);
    // little spots
    rect(g, 24, 17, 2, 1, DARK); rect(g, 13, 26, 2, 1, DARK); rect(g, 28, 25, 1, 1, DARK);
    return c;
  }

  function drawRat() {
    const [c, g] = makeCanvas(40, 40);
    const FUR = '#a89ec2';
    // curly pink tail
    line(g, 28, 32, 35, 31, OUTLINE, 2);
    line(g, 35, 31, 36, 26, OUTLINE, 2);
    rect(g, 36, 25, 1, 1, '#ffb3c8');
    // body
    ellipse(g, 20, 31, 8, 6, OUTLINE);
    ellipse(g, 20, 31, 7, 5, FUR);
    ellipse(g, 20, 32, 4, 3, '#e2dcef');
    ellipse(g, 15, 36, 3, 2, OUTLINE); ellipse(g, 15, 36, 2, 1, '#ffb3c8');
    ellipse(g, 25, 36, 3, 2, OUTLINE); ellipse(g, 25, 36, 2, 1, '#ffb3c8');
    // huge round ears
    circle(g, 9, 9, 7, OUTLINE); circle(g, 9, 9, 6, '#b0a4c8'); circle(g, 9, 10, 4, '#ffb3c8');
    circle(g, 31, 9, 7, OUTLINE); circle(g, 31, 9, 6, '#b0a4c8'); circle(g, 31, 10, 4, '#ffb3c8');
    // head
    ellipse(g, 20, 18, 11, 9, OUTLINE);
    ellipse(g, 20, 18, 10, 8, FUR);
    ellipse(g, 20, 23, 5, 3, '#e2dcef');
    // eyes
    circle(g, 15, 18, 3, PUPIL); circle(g, 25, 18, 3, PUPIL);
    rect(g, 13, 16, 2, 2, '#ffffff'); rect(g, 23, 16, 2, 2, '#ffffff');
    rect(g, 16, 19, 1, 1, '#ffffff'); rect(g, 26, 19, 1, 1, '#ffffff');
    blush(g, 12, 22); blush(g, 28, 22);
    // nose + buck teeth
    circle(g, 20, 21, 1, '#ff8fa8');
    rect(g, 19, 23, 3, 2, '#ffffff');
    rect(g, 20, 23, 1, 2, '#c9c0dc');
    // whiskers
    rect(g, 5, 21, 5, 1, OUTLINE); rect(g, 30, 21, 5, 1, OUTLINE);
    return c;
  }

  function drawOwl() {
    const [c, g] = makeCanvas(40, 40);
    const FEATHER = '#8a6a4a', FACE = '#e2c497';
    // ear tufts
    triUp(g, 7, 3, 8, 9, OUTLINE); triUp(g, 8, 5, 6, 7, FEATHER);
    triUp(g, 25, 3, 8, 9, OUTLINE); triUp(g, 26, 5, 6, 7, FEATHER);
    // round fluffy body
    ellipse(g, 20, 22, 13, 13, OUTLINE);
    ellipse(g, 20, 22, 12, 12, FEATHER);
    ellipse(g, 20, 29, 7, 5, FACE);
    rect(g, 16, 27, 2, 1, '#a87f58'); rect(g, 22, 27, 2, 1, '#a87f58'); rect(g, 19, 30, 2, 1, '#a87f58');
    // little wings
    ellipse(g, 8, 25, 3, 6, OUTLINE); ellipse(g, 8, 25, 2, 5, '#6a5038');
    ellipse(g, 32, 25, 3, 6, OUTLINE); ellipse(g, 32, 25, 2, 5, '#6a5038');
    // heart-shaped face discs
    circle(g, 15, 17, 6, FACE); circle(g, 25, 17, 6, FACE);
    // big golden eyes
    circle(g, 15, 17, 4, '#ffc93c'); circle(g, 25, 17, 4, '#ffc93c');
    circle(g, 15, 17, 3, PUPIL); circle(g, 25, 17, 3, PUPIL);
    rect(g, 13, 15, 2, 2, '#ffffff'); rect(g, 23, 15, 2, 2, '#ffffff');
    rect(g, 16, 18, 1, 1, '#ffffff'); rect(g, 26, 18, 1, 1, '#ffffff');
    blush(g, 12, 23); blush(g, 28, 23);
    // tiny beak
    rect(g, 19, 21, 3, 2, '#ffb23c'); rect(g, 20, 23, 1, 1, '#ffb23c');
    // feet
    rect(g, 15, 34, 4, 2, '#ffb23c'); rect(g, 22, 34, 4, 2, '#ffb23c');
    return c;
  }

  function drawBoar() {
    const [c, g] = makeCanvas(40, 40);
    const HIDE = '#7a5a44';
    // ears
    triUp(g, 7, 5, 9, 9, OUTLINE); triUp(g, 8, 7, 7, 7, HIDE); triUp(g, 10, 10, 3, 3, '#e0a898');
    triUp(g, 24, 5, 9, 9, OUTLINE); triUp(g, 25, 7, 7, 7, HIDE); triUp(g, 27, 10, 3, 3, '#e0a898');
    // stubby legs
    rect(g, 11, 32, 6, 5, OUTLINE); rect(g, 12, 32, 4, 4, HIDE);
    rect(g, 23, 32, 6, 5, OUTLINE); rect(g, 24, 32, 4, 4, HIDE);
    // round body
    ellipse(g, 20, 23, 14, 11, OUTLINE);
    ellipse(g, 20, 23, 13, 10, HIDE);
    ellipse(g, 20, 30, 8, 3, '#c9a68a');
    // tufty mohawk
    rect(g, 17, 11, 2, 3, '#4e3826'); rect(g, 20, 10, 2, 4, '#4e3826'); rect(g, 23, 11, 2, 3, '#4e3826');
    // eyes
    circle(g, 12, 18, 3, PUPIL); circle(g, 28, 18, 3, PUPIL);
    rect(g, 10, 16, 2, 2, '#ffffff'); rect(g, 26, 16, 2, 2, '#ffffff');
    rect(g, 13, 19, 1, 1, '#ffffff'); rect(g, 29, 19, 1, 1, '#ffffff');
    blush(g, 10, 23); blush(g, 30, 23);
    // pink snout
    ellipse(g, 20, 22, 6, 4, OUTLINE);
    ellipse(g, 20, 22, 5, 3, '#e0a898');
    rect(g, 18, 21, 1, 2, OUTLINE); rect(g, 22, 21, 1, 2, OUTLINE);
    // tiny tusks + smile
    rect(g, 14, 26, 1, 2, '#ffffff'); rect(g, 26, 26, 1, 2, '#ffffff');
    rect(g, 18, 27, 1, 1, OUTLINE); rect(g, 19, 28, 3, 1, OUTLINE); rect(g, 22, 27, 1, 1, OUTLINE);
    return c;
  }

  function drawCatLord() {
    const [c, g] = makeCanvas(48, 48);
    const FUR = '#4a3a5e';
    // tail
    line(g, 36, 40, 43, 31, OUTLINE, 3);
    line(g, 36, 40, 43, 31, FUR, 1);
    // chubby body
    ellipse(g, 24, 39, 10, 7, OUTLINE);
    ellipse(g, 24, 39, 9, 6, FUR);
    ellipse(g, 24, 41, 5, 3, '#6a5a7e');
    // royal sash
    line(g, 16, 35, 31, 44, '#a02c4a', 2);
    ellipse(g, 19, 45, 3, 2, OUTLINE); ellipse(g, 19, 45, 2, 1, '#6a5a7e');
    ellipse(g, 29, 45, 3, 2, OUTLINE); ellipse(g, 29, 45, 2, 1, '#6a5a7e');
    // ears
    triUp(g, 7, 6, 13, 13, OUTLINE); triUp(g, 9, 9, 9, 10, FUR); triUp(g, 11, 12, 5, 6, '#ff9db5');
    triUp(g, 28, 6, 13, 13, OUTLINE); triUp(g, 30, 9, 9, 10, FUR); triUp(g, 32, 12, 5, 6, '#ff9db5');
    // big round head
    ellipse(g, 24, 22, 15, 12, OUTLINE);
    ellipse(g, 24, 22, 14, 11, FUR);
    // smug half-lidded eyes
    for (const ex of [18, 30]) {
      circle(g, ex, 22, 4, OUTLINE);
      circle(g, ex, 22, 3, '#ff5d7a');
      rect(g, ex, 21, 1, 4, PUPIL);
      rect(g, ex - 4, 17, 9, 4, FUR);
      rect(g, ex - 3, 20, 7, 1, OUTLINE);
      rect(g, ex - 2, 22, 1, 1, '#ffffff');
    }
    blush(g, 13, 28); blush(g, 35, 28);
    // ermine collar
    ellipse(g, 24, 34, 10, 2, OUTLINE);
    rect(g, 15, 33, 19, 2, '#f5efe0');
    rect(g, 18, 33, 1, 1, PUPIL); rect(g, 24, 34, 1, 1, PUPIL); rect(g, 30, 33, 1, 1, PUPIL);
    // nose, ω mouth, tiny fang
    rect(g, 23, 26, 3, 1, '#ff8fa8'); rect(g, 24, 27, 1, 1, '#ff8fa8');
    wMouth(g, 24, 28);
    rect(g, 25, 30, 1, 1, '#ffffff');
    // whiskers
    rect(g, 6, 25, 5, 1, OUTLINE); rect(g, 6, 28, 5, 1, OUTLINE);
    rect(g, 37, 25, 5, 1, OUTLINE); rect(g, 37, 28, 5, 1, OUTLINE);
    // crown
    triUp(g, 15, 1, 7, 9, OUTLINE); triUp(g, 20, 0, 8, 10, OUTLINE); triUp(g, 26, 1, 7, 9, OUTLINE);
    rect(g, 15, 8, 18, 5, OUTLINE);
    triUp(g, 16, 3, 5, 6, '#ffd54d'); triUp(g, 21, 2, 6, 7, '#ffd54d'); triUp(g, 27, 3, 5, 6, '#ffd54d');
    rect(g, 16, 9, 16, 3, '#ffd54d');
    rect(g, 23, 9, 2, 2, '#ff4d6d'); rect(g, 18, 10, 1, 1, '#5cb3ff'); rect(g, 29, 10, 1, 1, '#5cb3ff');
    return c;
  }

  /* ---------- Portraits ---------- */
  function drawDogPortrait(opts, size = 24) {
    const { body = '#3a3148', ear = '#241d30', iris = '#8fd3ff', cream = '#f3e3c3', pointy = false } = opts || {};
    const [c, g] = makeCanvas(20, 20);
    ellipse(g, 10, 10, 9, 8, OUTLINE);
    ellipse(g, 10, 10, 8, 7, body);
    if (pointy) {
      triUp(g, 1, 0, 5, 7, OUTLINE); triUp(g, 2, 1, 3, 5, ear);
      triUp(g, 14, 0, 5, 7, OUTLINE); triUp(g, 15, 1, 3, 5, ear);
    } else {
      ellipse(g, 3, 10, 3, 6, OUTLINE); ellipse(g, 3, 10, 2, 5, ear);
      ellipse(g, 17, 10, 3, 6, OUTLINE); ellipse(g, 17, 10, 2, 5, ear);
    }
    for (const ex of [7, 13]) {
      circle(g, ex, 10, 2, PUPIL);
      rect(g, ex - 1, 11, 3, 1, iris);
      rect(g, ex - 1, 9, 1, 1, '#ffffff');
    }
    rect(g, 4, 13, 2, 1, BLUSH); rect(g, 14, 13, 2, 1, BLUSH);
    if (pointy) {
      rect(g, 7, 13, 6, 2, cream);
      rect(g, 8, 15, 4, 2, cream);
      rect(g, 8, 17, 4, 2, OUTLINE);
      rect(g, 9, 16, 2, 1, '#6a5f80');
    } else {
      ellipse(g, 10, 14, 3, 2, cream);
      rect(g, 9, 13, 2, 1, OUTLINE);
      rect(g, 9, 15, 1, 1, OUTLINE); rect(g, 11, 15, 1, 1, OUTLINE);
    }
    if (size === 20) return c;
    const [out, og] = makeCanvas(size, size);
    og.imageSmoothingEnabled = false;
    og.drawImage(c, 0, 0, size, size);
    return out;
  }

  function drawCatPortrait(opts, size = 24) {
    const { body = '#8a8a92', ear = null, belly = '#f5efe0', eye = '#ffe14d', spots = false } = opts || {};
    const k = size / 40;
    const [c, g] = makeCanvas(size, size);
    const cx = 20 * k;
    // ears (scaled to the 40x40 design grid)
    triUp(g, 7 * k, 3 * k, 9 * k, 10 * k, OUTLINE);
    triUp(g, 24 * k, 3 * k, 9 * k, 10 * k, OUTLINE);
    triUp(g, 9 * k, 5 * k, 5 * k, 8 * k, body);
    triUp(g, 26 * k, 5 * k, 5 * k, 8 * k, body);
    triUp(g, 10 * k, 8 * k, 3 * k, 4 * k, '#ffb3c8');
    triUp(g, 27 * k, 8 * k, 3 * k, 4 * k, '#ffb3c8');
    // head
    ellipse(g, cx, 21 * k, 12.5 * k, 10 * k, OUTLINE);
    ellipse(g, cx, 21 * k, 11.5 * k, 9 * k, body);
    if (spots) {
      ellipse(g, 16 * k, 13.5 * k, 2.6 * k, 1.8 * k, '#f5f0e0');
      ellipse(g, 26.5 * k, 16 * k, 1.8 * k, 1.4 * k, '#f5f0e0');
      ellipse(g, 17 * k, 25 * k, 2.2 * k, 1.6 * k, '#f5f0e0');
    }
    // eyes
    circle(g, 15 * k, 20 * k, 3 * k, eye);
    circle(g, 25 * k, 20 * k, 3 * k, eye);
    circle(g, 15 * k, 20 * k, 1.3 * k, OUTLINE);
    circle(g, 25 * k, 20 * k, 1.3 * k, OUTLINE);
    rect(g, 14.2 * k, 18.6 * k, 1.2 * k, 1.2 * k, '#ffffff');
    rect(g, 24.2 * k, 18.6 * k, 1.2 * k, 1.2 * k, '#ffffff');
    // muzzle + nose
    ellipse(g, cx, 27 * k, 3.6 * k, 2.4 * k, belly);
    circle(g, cx, 25.4 * k, 0.9 * k, '#ff8fa8');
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

  /* ---------- Castle (one composite image over the castle footprint) ----------
     176x80: x 0 = map column 11, y 0 = map row 0. Footprint rows 1-4 are solid
     except the 3-tile gate (columns 15-17 of row 4 = x 64..112, y 64..80). */
  const CASTLE = { col: 11, row: 0, w: 176, h: 80, gateX: 64, gateW: 48 };
  function drawCastle() {
    const [c, g] = makeCanvas(CASTLE.w, CASTLE.h);
    const LIGHT = '#b9b3cc', STONE = '#968fab', MID = '#7d7694', DARK = '#615a7a', SHADOW = '#47415e';
    const ROOF = '#d4483c', ROOF_HI = '#ff7a6a', ROOF_DK = '#962f28';
    const GOLD = '#ffd54d', GLOW = '#ffe08a', DOOR = '#191428';

    // stone block with mortar lines and a lit left edge / shaded right edge
    function wall(x, y, w, h, base, lit, shade) {
      rect(g, x - 1, y - 1, w + 2, h + 2, OUTLINE);
      rect(g, x, y, w, h, base);
      for (let yy = y + 5, row = 0; yy < y + h; yy += 6, row++) {
        rect(g, x, yy, w, 1, shade);
        for (let xx = x + (row % 2 ? 4 : 8); xx < x + w - 1; xx += 9) rect(g, xx, yy - 5, 1, 5, shade);
      }
      rect(g, x, y, 2, h, lit);
      rect(g, x + w - 2, y, 2, h, shade);
    }
    // battlements along the top of a wall
    function merlons(x, y, w, base) {
      for (let xx = x; xx + 5 <= x + w; xx += 8) {
        rect(g, xx - 1, y - 6, 7, 7, OUTLINE);
        rect(g, xx, y - 5, 5, 5, base);
        rect(g, xx, y - 5, 5, 1, LIGHT);
      }
    }
    // pointed roof cone
    function cone(cx, top, h, halfW) {
      for (let i = 0; i < h; i++) {
        const half = Math.round(halfW * (i + 1) / h);
        rect(g, cx - half - 1, top + i, half * 2 + 3, 1, OUTLINE);
        rect(g, cx - half, top + i, half * 2 + 1, 1, ROOF);
        rect(g, cx - half, top + i, Math.max(1, Math.round(half * 0.6)), 1, ROOF_HI);
        rect(g, cx + Math.round(half * 0.5), top + i, Math.max(1, half - Math.round(half * 0.5) + 1), 1, ROOF_DK);
        if (i % 4 === 3) rect(g, cx - half, top + i, half * 2 + 1, 1, ROOF_DK);
      }
      rect(g, cx, top - 2, 1, 3, GOLD); // finial
    }
    function windowArch(x, y, w, h) {
      rect(g, x - 1, y, w + 2, h + 1, OUTLINE);
      rect(g, x, y + 1, w, h - 1, GLOW);
      rect(g, x + 1, y - 1, w - 2, 1, OUTLINE);
      rect(g, x, y + 1, w, 1, '#fff6c8');
      rect(g, x + Math.floor(w / 2), y + 1, 1, h - 1, OUTLINE); // mullion
    }
    function flag(x, y, color) {
      rect(g, x, y, 1, 8, OUTLINE);
      rect(g, x + 1, y, 6, 4, color);
      rect(g, x + 1, y + 4, 4, 1, color);
      rect(g, x + 2, y + 1, 2, 1, GOLD);
    }

    // central keep (behind) with a tall middle tower
    wall(36, 24, 104, 34, STONE, LIGHT, MID);
    merlons(37, 24, 102, STONE);
    windowArch(50, 34, 6, 9); windowArch(120, 34, 6, 9);
    wall(74, 12, 28, 44, LIGHT, '#d2cde0', STONE);
    cone(88, 1, 12, 16);
    flag(88, 0, '#7b5cc4');
    // round window on the middle tower
    circle(g, 88, 25, 4, OUTLINE); circle(g, 88, 25, 3, GLOW);
    rect(g, 88, 22, 1, 7, OUTLINE); rect(g, 85, 25, 7, 1, OUTLINE);
    windowArch(85, 36, 6, 8);

    // corner towers
    for (const tx of [0, 146]) {
      wall(tx + 1, 22, 28, 58, STONE, LIGHT, DARK);
      merlons(tx + 2, 22, 27, STONE);
      cone(tx + 15, 4, 14, 16);
      windowArch(tx + 12, 34, 5, 9);
      rect(g, tx + 14, 54, 2, 6, OUTLINE); // arrow slit
    }
    flag(15, 0, '#e8505b'); flag(161, 0, '#e8505b');

    // front curtain wall
    wall(30, 52, 116, 28, MID, STONE, DARK);
    merlons(31, 52, 114, MID);

    // banners either side of the gate
    for (const bx of [44, 124]) {
      rect(g, bx - 1, 55, 10, 17, OUTLINE);
      rect(g, bx, 56, 8, 14, '#6a3fa0');
      rect(g, bx, 56, 8, 1, GOLD);
      rect(g, bx + 2, 60, 1, 1, GOLD); rect(g, bx + 5, 60, 1, 1, GOLD); // paw print
      rect(g, bx + 3, 62, 2, 2, GOLD);
      rect(g, bx + 3, 70, 2, 1, OUTLINE); // notched tail
    }

    // the great gate: stone arch, dark opening, raised portcullis
    const gx = CASTLE.gateX, gw = CASTLE.gateW, cx = gx + gw / 2;
    ellipse(g, cx, 66, gw / 2 + 2, 14, OUTLINE);
    ellipse(g, cx, 66, gw / 2 + 1, 13, LIGHT);
    rect(g, gx - 1, 66, gw + 2, 14, LIGHT);
    ellipse(g, cx, 67, gw / 2 - 3, 11, DOOR);
    rect(g, gx + 3, 67, gw - 6, 13, DOOR);
    for (let xx = gx + 6; xx < gx + gw - 5; xx += 5) rect(g, xx, 57, 1, 10, '#4a4560');
    rect(g, gx + 4, 63, gw - 8, 1, '#4a4560');
    for (let xx = gx + 6; xx < gx + gw - 5; xx += 5) rect(g, xx, 66, 1, 2, '#6e6885'); // spikes
    rect(g, cx - 2, 53, 5, 4, GOLD); rect(g, cx - 1, 54, 3, 2, ROOF); // keystone crest
    // warm light spilling out of the doorway
    rect(g, gx + 8, 74, gw - 16, 6, '#2c2240');
    rect(g, gx + 14, 77, gw - 28, 3, '#3a2c52');
    return c;
  }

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
  function dogSprite(body, ear, iris, cream, blink = false, pointy = false) {
    return cached('dog|' + body + '|' + ear + '|' + iris + '|' + cream + '|' + blink + '|' + pointy,
      () => drawDog({ body, ear, iris, cream, blink, pointy }));
  }

  function catSprite(body, ear, eye, belly, spots = false) {
    return cached('cat|' + body + '|' + ear + '|' + eye + '|' + belly + '|' + spots,
      () => drawCat({ body, ear, eye, belly, spots }));
  }

  // Party-member helpers: pick the right sprite/portrait from the data flags
  function memberSprite(m) {
    if (m.portrait === 'dog') return dogSprite(m.body, m.ear, m.iris, m.cream, false, m.style === 'shepherd');
    return catSprite(m.body, m.ear, m.iris, m.cream, m.style === 'spotted');
  }
  function memberPortrait(m, size = 20) {
    if (m.portrait === 'dog') return drawDogPortrait({ body: m.body, ear: m.ear, iris: m.iris, cream: m.cream, pointy: m.style === 'shepherd' }, size);
    return drawCatPortrait({ body: m.body, ear: m.ear, belly: m.cream, eye: m.iris, spots: m.style === 'spotted' }, size);
  }

  return {
    OUTLINE,
    drawDog, drawDogClosedEyes, dogSprite, drawCat, drawFrog, drawRat, drawOwl, drawBoar, drawCatLord,
    drawDogPortrait, drawCatPortrait,
    catSprite, memberSprite, memberPortrait,
    drawCastle, CASTLE,
    tiles, sparkle,
    cached,
  };
})();
