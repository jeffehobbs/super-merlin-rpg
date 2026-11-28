/* ============================================================
   Overworld — tile rendering, camera, player movement
   Canvas: 256x224 internal. Tiles 16px.
   ============================================================ */
window.Overworld = (function () {
  const TILE = 16;
  const CANVAS_W = 256;
  const CANVAS_H = 224;

  const state = {
    map: null,
    mapW: 0, mapH: 0,
    player: null,
    camera: { x: 0, y: 0 },
    time: 0,
    stepAccum: 0,
    encounterCooldown: 0,
    moveDir: null,
    facing: 'down',
    walkPhase: 0,
    bossWarped: false,
    started: false,
  };

  const SPRITE_SIZE = 40;

  function init() {
    const data = window.GameData;
    state.map = data.buildMap();
    state.mapW = data.MAP_W;
    state.mapH = data.MAP_H;
    state.player = { x: 16 * TILE + 8, y: (data.MAP_H - 3) * TILE + 8, facing: 'down' };
    state.camera.x = Math.max(0, Math.min(state.player.x - CANVAS_W / 2, state.mapW * TILE - CANVAS_W));
    state.camera.y = Math.max(0, Math.min(state.player.y - CANVAS_H / 2, state.mapH * TILE - CANVAS_H));
    state.encounterCooldown = 0;
    state.walkingDistance = 0;
    state.bossWarped = false;
    state.time = 0;
    state.started = true;
  }

  function tileAt(px, py) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (tx < 0 || ty < 0 || tx >= state.mapW || ty >= state.mapH) return 't';
    return state.map[ty][tx];
  }

  function isWalkablePx(px, py) {
    const tile = tileAt(px, py);
    return window.GameData.isWalkable(tile);
  }

  // square collision box around the feet; same size on both axes so brushing a
  // wall sideways can't leave the player wedged for up/down moves
  const R = 5;
  function boxFree(x, y) {
    return isWalkablePx(x - R, y - R) && isWalkablePx(x + R, y - R) &&
           isWalkablePx(x - R, y + R) && isWalkablePx(x + R, y + R);
  }
  // when blocked, slide toward the center of the current tile if that lane is open
  // (classic corner assist, so one-tile passages don't need pixel-perfect aim)
  function nudge(axis, along, step) {
    const p = state.player;
    const cur = p[axis];
    // nearest open lane: this tile's center, else a neighbor's within one tile
    const here = Math.floor(cur / TILE) * TILE + TILE / 2;
    const open = (c) => (axis === 'x' ? boxFree(c, p.y + along) : boxFree(p.x + along, c));
    const lanes = [here, here - TILE, here + TILE]
      .filter((c) => Math.abs(c - cur) < (c === here ? TILE : TILE - 1) && open(c))
      .sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur));
    if (!lanes.length) return;
    const center = lanes[0];
    if (Math.abs(center - cur) < 0.01) return;
    const next = cur + Math.sign(center - cur) * Math.min(step, Math.abs(center - cur));
    if (axis === 'x' ? boxFree(next, p.y) : boxFree(p.x, next)) p[axis] = next;
  }

  function move(dx, dy) {
    const s = state;
    const p = s.player;
    const step = Math.hypot(dx, dy);
    if (dx !== 0) {
      if (boxFree(p.x + dx, p.y)) p.x += dx;
      else if (dy === 0) nudge('y', dx, step);
    }
    if (dy !== 0) {
      if (boxFree(p.x, p.y + dy)) p.y += dy;
      else if (dx === 0 || !boxFree(p.x + dx, p.y)) nudge('x', dy, step);
    }
    // encounter check on grass tiles
    if (dx !== 0 || dy !== 0) {
      const tile = tileAt(s.player.x, s.player.y);
      if ((tile === 'g' || tile === 'f') && s.encounterCooldown <= 0) {
        s.walkingDistance += Math.abs(dx) + Math.abs(dy);
        if (s.walkingDistance >= 20) {
          s.walkingDistance = 0;
          if (Math.random() < 0.11) {
            s.encounterCooldown = 0.8;
            return 'encounter';
          }
        }
      }
    }
    // gate: walking into the doorway triggers the castle event once, and the
    // player is set back down on the forecourt so returning never re-triggers
    if (dy < 0 && tileAt(p.x, p.y - R) === 'x') {
      const row = Math.floor((p.y - R) / TILE);
      p.y = (row + 1) * TILE + TILE / 2 + 2;
      s.facing = 'down';
      return 'warp';
    }
    return null;
  }

  function update(dt, input) {
    state.time += dt;
    if (state.encounterCooldown > 0) state.encounterCooldown -= dt;

    let dx = 0, dy = 0;
    input = input || {};
    if (input.up) dy -= 1;
    if (input.down) dy += 1;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;

    let event = null;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      const speed = 78 * dt;
      dx = (dx / len) * speed;
      dy = (dy / len) * speed;
      const prevFacing = state.facing;
      if (Math.abs(dx) > Math.abs(dy)) state.facing = dx > 0 ? 'right' : 'left';
      else state.facing = dy > 0 ? 'down' : 'up';
      state.walkPhase += dt * 14;
      event = move(dx, dy);
    } else {
      state.walkPhase = 0;
    }

    // camera: follow player with easing
    const tx = Math.max(0, Math.min(state.player.x - CANVAS_W / 2, state.mapW * TILE - CANVAS_W));
    const ty = Math.max(0, Math.min(state.player.y - CANVAS_H / 2, state.mapH * TILE - CANVAS_H));
    state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 6);
    state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 6);

    return event;
  }

  function drawTiles(ctx) {
    const cam = state.camera;
    const startX = Math.max(0, Math.floor(cam.x / TILE));
    const startY = Math.max(0, Math.floor(cam.y / TILE));
    const endX = Math.min(state.mapW, Math.ceil((cam.x + CANVAS_W) / TILE));
    const endY = Math.min(state.mapH, Math.ceil((cam.y + CANVAS_H) / TILE));
    const tiles = window.Sprites.tiles;
    const shimmer = Math.floor(state.time * 2) % 2 === 1;
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const ch = state.map[y][x];
        let img = tiles.grass;
        if (ch === 'g') img = tiles.grass;
        else if (ch === 'f') img = tiles.flower;
        else if (ch === 'p') img = tiles.path;
        else if (ch === 'w') img = tiles.water;
        else if (ch === 't') img = tiles.tree;
        else if (ch === 'r') img = tiles.rock;
        else if (ch === 'm') img = tiles.mountain;
        else if (ch === 'c') img = tiles.grass;  // castle picture is drawn on top
        else if (ch === 'x') img = tiles.path;
        ctx.drawImage(img, Math.round(x * TILE - cam.x), Math.round(y * TILE - cam.y));
        if (ch === 'w' && shimmer) {
          ctx.fillStyle = 'rgba(160,220,255,0.5)';
          ctx.fillRect(Math.round(x * TILE - cam.x) + 2, Math.round(y * TILE - cam.y) + 7, 10, 1);
        }
      }
    }
    drawCastle(ctx);
  }

  function drawCastle(ctx) {
    const S = window.Sprites;
    const K = S.CASTLE;
    const img = S.cached('castle', () => S.drawCastle());
    const sx = Math.round(K.col * TILE - state.camera.x);
    const sy = Math.round(K.row * TILE - state.camera.y);
    if (sx > CANVAS_W || sy > CANVAS_H || sx + K.w < 0 || sy + K.h < 0) return;
    // soft shadow on the grass
    ctx.fillStyle = 'rgba(20,10,40,0.25)';
    ctx.fillRect(sx + 4, sy + K.h, K.w - 8, 3);
    ctx.drawImage(img, sx, sy);
    // flickering torches beside the gate
    const f = Math.sin(state.time * 13) + Math.sin(state.time * 7.3);
    for (const tx of [K.gateX - 6, K.gateX + K.gateW + 4]) {
      const x = sx + tx, y = sy + 60;
      ctx.fillStyle = '#4e3520'; ctx.fillRect(x, y + 3, 2, 4);
      ctx.fillStyle = f > 0 ? '#ffb23c' : '#ff8a3c'; ctx.fillRect(x - 1, y, 4, 3);
      ctx.fillStyle = '#fff2b0'; ctx.fillRect(x, y + (f > 0.8 ? 0 : 1), 2, 2);
      ctx.fillStyle = 'rgba(255,190,90,0.18)'; ctx.fillRect(x - 4, y - 3, 10, 10);
    }
  }

  function drawPlayer(ctx) {
    const s = state;
    const cam = s.camera;
    const bob = s.walkPhase > 0 ? Math.round(Math.sin(s.walkPhase) * 1.5) : 0;
    const px = Math.round(s.player.x - cam.x - SPRITE_SIZE / 2);
    const py = Math.round(s.player.y - cam.y - SPRITE_SIZE + 6 + bob);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(Math.round(s.player.x - cam.x), Math.round(s.player.y - cam.y - 1), 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    const player = window.GameData.PARTY[0];
    const sprite = window.Sprites.dogSprite(player.body, player.ear, player.iris, player.cream, s.time % 2.4 > 2.2, player.style === 'shepherd');
    ctx.drawImage(sprite, px, py, SPRITE_SIZE, SPRITE_SIZE);
  }

  function render(ctx) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    drawTiles(ctx);
    drawPlayer(ctx);
    // soft vignette
    const vg = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.45, CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(20,10,40,0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  function getGatePos() {
    for (let y = 0; y < state.mapH; y++)
      for (let x = 0; x < state.mapW; x++)
        if (state.map[y][x] === 'x') return { x: x * TILE + 8, y: y * TILE + 8 };
    return null;
  }

  return {
    get CANVAS_W() { return CANVAS_W; },
    get CANVAS_H() { return CANVAS_H; },
    init, update, render, getGatePos,
    state,
  };
})();
