/* ============================================================
   Game — state machine, main loop, input, title/ending screens
   Screens: title -> dialog -> overworld <-> battle (-> ending)
   Canvas 256x224
   ============================================================ */
window.Game = (function () {
  const CANVAS_W = 256, CANVAS_H = 224;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Draw at the display's real resolution (an integer multiple of 256x224) so
  // text stays sharp; game code keeps working in 256x224 units via the transform.
  let renderScale = 0;
  function fitCanvas() {
    const cssW = canvas.getBoundingClientRect().width || CANVAS_W;
    const dpr = window.devicePixelRatio || 1;
    const s = Math.max(1, Math.min(6, Math.ceil((cssW * dpr) / CANVAS_W)));
    if (s === renderScale) return;
    renderScale = s;
    canvas.width = CANVAS_W * s;
    canvas.height = CANVAS_H * s;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  fitCanvas();
  if (window.ResizeObserver) new ResizeObserver(fitCanvas).observe(canvas);
  window.addEventListener('resize', fitCanvas);

  const SAVE_KEY = 'super-merlin-rpg-best';

  const state = {
    screen: 'title',
    time: 0,
    titleT: 0,
    coins: 0,
    battlesWon: 0,
    bossDefeated: false,
    bossWarpDone: false,
    dialogIdx: 0,
    dialogT: 0,
    endingT: 0,
    endingData: null,
    best: loadBest(),
    party: null,
    items: [],
    muted: false,
    pendingEncounter: null,
    keys: {},
    justPressed: {},
    clickQueued: false,
    lastTime: 0,
    frame: 0,
  };

  function loadBest() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { coins: 0, battles: 0 };
  }
  function saveBest() {
    try {
      state.best.coins = Math.max(state.best.coins || 0, state.coins);
      state.best.battles = Math.max(state.best.battles || 0, state.battlesWon);
      localStorage.setItem(SAVE_KEY, JSON.stringify(state.best));
    } catch (e) {}
  }

  function newParty() {
    return window.GameData.PARTY.map((m) => ({
      ...m,
      level: 1,
      exp: 0,
      maxHP: m.maxHP,
      maxMP: m.maxMP,
      hp: m.maxHP,
      mp: m.maxMP,
      atk: m.atk,
      mag: m.mag,
      spd: m.spd,
      def: m.def,
      alive: true,
      guarding: false,
    }));
  }

  function newItems() {
    return window.GameData.ITEMS.map((i) => ({ ...i, count: i.count }));
  }

  function resetRun() {
    state.coins = 0;
    state.battlesWon = 0;
    state.bossDefeated = false;
    state.bossWarpDone = false;
    state.party = newParty();
    state.items = newItems();
    state.endingT = 0;
    state.endingData = null;
  }

  /* ---------------- input -------------------- */
  const PRESS = () => (document.body.classList.contains('touch') ? 'PRESS A' : 'PRESS ENTER');
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(k)) e.preventDefault();
    const m = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      Enter: 'confirm', Space: 'confirm',
      Escape: 'cancel', Backspace: 'cancel', KeyX: 'cancel',
      KeyM: 'mute', KeyR: 'restart', KeyP: 'pause',
    };
    const code = e.code || '';
    const mapped = m[code] || m[k];
    if (!mapped) return;
    if (!state.keys[mapped]) state.justPressed[mapped] = true;
    state.keys[mapped] = true;
    // first user gesture: init audio
    if (mapped !== 'mute' || true) {
      window.AudioSys.init();
      window.AudioSys.resume();
    }
    if (mapped === 'mute') {
      state.muted = window.AudioSys.toggleMute();
    }
  });
  window.addEventListener('keyup', (e) => {
    const m = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      Enter: 'confirm', Space: 'confirm',
      Escape: 'cancel', Backspace: 'cancel', KeyX: 'cancel',
    };
    const mapped = m[e.code || e.key];
    if (mapped) state.keys[mapped] = false;
  });

  // on-screen buttons (touch controls) feed the same key state as the keyboard
  function setVirtualKey(name, down) {
    if (down) {
      window.AudioSys.init();
      window.AudioSys.resume();
      if (!state.keys[name]) state.justPressed[name] = true;
      if (name === 'mute') state.muted = window.AudioSys.toggleMute();
    }
    state.keys[name] = down;
  }

  canvas.addEventListener('pointerdown', () => {
    window.AudioSys.init();
    window.AudioSys.resume();
    state.clickQueued = true;
  });

  function input() {
    const held = state.keys;
    const just = state.justPressed;
    return {
      up: held.up === true,
      down: held.down === true,
      left: held.left === true,
      right: held.right === true,
      upJust: just.up === true,
      downJust: just.down === true,
      confirm: just.confirm === true || state.clickQueued,
      enter: just.confirm === true || state.clickQueued,
      cancel: just.cancel === true,
      mute: just.mute === true,
      restart: just.restart === true,
      pause: just.pause === true,
    };
  }

  function endFrame() {
    state.justPressed = {};
    state.clickQueued = false;
  }

  /* ---------------- battle helpers -------------------- */
  function randomWildEnemies() {
    const data = window.GameData;
    const pool = data.ENEMIES;
    const count = Math.random() < 0.62 ? 1 : (Math.random() < 0.78 ? 2 : 3);
    const picked = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push({ ...pool[idx] });
    }
    return picked;
  }

  function startBattle(enemies, opts) {
    state.screen = 'battle';
    state.pendingEncounter = null;
    const gs = {
      party: state.party,
      items: state.items,
      coins: state.coins,
      battlesWon: state.battlesWon,
      bossDefeated: state.bossDefeated,
    };
    window.Battle.init(gs, enemies, opts || {});
  }

  function applyBattleOutcome(outcome) {
    const battle = window.Battle.state;
    if (outcome === 'fled') {
      // nothing gained; keep items as-is (already consumed), keep party
      state.party = battle.party.map((m) => ({ ...m }));
      state.items = battle.items.map((i) => ({ ...i }));
      state.screen = 'overworld';
      window.AudioSys.playMusic('overworld');
      return;
    }
    if (outcome === 'defeat') {
      state.screen = 'gameover';
      return;
    }
    // victory
    state.coins += battle.totalCoins;
    state.battlesWon += 1;
    state.party = battle.party.map((m) => ({
      ...m,
      alive: m.hp > 0,
    }));
    state.items = battle.items.map((i) => ({ ...i }));
    window.Battle.state.totalCoins = 0; // consumed display
    if (window.Battle.state.bossBattle) {
      state.bossDefeated = true;
      state.screen = 'ending';
      state.endingData = {
        coins: state.coins,
        battles: state.battlesWon,
        kills: state.battlesWon,
      };
      state.endingT = 0;
      return;
    }
    state.screen = 'overworld';
    window.AudioSys.playMusic('overworld');
  }

  /* ---------------- loop -------------------- */
  function update(dt) {
    state.time += dt;
    state.titleT += dt;
    const inp = input();

    switch (state.screen) {
      case 'title': updateTitle(inp); break;
      case 'dialog': updateDialog(inp, dt); break;
      case 'overworld': updateOverworld(inp, dt); break;
      case 'battle': updateBattle(inp, dt); break;
      case 'ending': updateEnding(inp, dt); break;
      case 'gameover': updateGameover(inp); break;
    }

    state.isPlaying = state.screen !== 'title' && state.screen !== 'gameover';
    endFrame();
  }

  function startTitle() {
    state.screen = 'title';
    state.titleT = 0;
    window.AudioSys.stopMusic();
  }

  function toDialog() {
    resetRun();
    state.screen = 'dialog';
    state.dialogIdx = 0;
    state.dialogT = 0;
    window.AudioSys.init();
    window.AudioSys.playMusic('overworld');
  }

  function toOverworld() {
    state.screen = 'overworld';
    window.Overworld.init();
    window.AudioSys.playMusic('overworld');
  }

  /* ---------------- screens -------------------- */
  function updateTitle(inp) {
    if (inp.confirm) {
      window.AudioSys.sfx.select();
      toDialog();
    }
  }

  function updateDialog(inp, dt) {
    const line = window.GameData.DIALOG_INTRO[state.dialogIdx];
    if (!line) {
      toOverworld();
      return;
    }
    state.dialogT = (state.dialogT || 0) + dt;
    if (inp.confirm) {
      window.AudioSys.sfx.menu();
      const shown = Math.floor(state.dialogT * 22);
      const full = line.text;
      if (shown < full.length) {
        // first press completes the typing
        state.dialogT = Math.ceil(full.length / 22) + 0.01;
        return;
      }
      state.dialogIdx++;
      state.dialogT = 0;
      if (state.dialogIdx >= window.GameData.DIALOG_INTRO.length) {
        toOverworld();
      }
    }
  }

  function ensureOverworld() {
    if (!window.Overworld.state.started || !window.Overworld.state.player) {
      window.Overworld.init();
    }
  }

  function updateOverworld(inp, dt) {
    ensureOverworld();
    const event = window.Overworld.update(dt, inp);
    if (event === 'encounter') {
      const enemies = randomWildEnemies();
      window.AudioSys.sfx.encounter();
      startBattle(enemies, { boss: false });
      return;
    }
    if (event === 'warp') {
      // gate — boss (or re-enter castle)
      if (state.bossDefeated) {
        // already defeated; no more boss — bounce
        window.AudioSys.sfx.bump();
        return;
      }
      window.AudioSys.sfx.encounter();
      startBattle([{ ...window.GameData.BOSS }], { boss: true });
      return;
    }
  }

  function updateBattle(inp, dt) {
    const result = window.Battle.update(dt, inp);
    if (result === 'end') {
      const outcome = window.Battle.getOutcome();
      applyBattleOutcome(outcome);
    }
  }

  function updateEnding(inp, dt) {
    state.endingT += dt;
    if (state.endingT > 12.0 || inp.confirm) {
      state.screen = 'overworld';
      state.bossWarpDone = true;
      window.AudioSys.playMusic('overworld');
    }
  }

  function updateGameover(inp) {
    if (inp.confirm || inp.restart) {
      resetRun();
      startTitle();
    }
  }

  /* ---------------- rendering -------------------- */
  function drawText(ctx, str, x, y, size, color, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }

  function drawTitle(ctx) {
    const t = state.titleT;
    // starry sky
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    sky.addColorStop(0, '#120a2e');
    sky.addColorStop(0.6, '#2e1a4e');
    sky.addColorStop(1, '#3d2a5e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // stars
    for (let i = 0; i < 40; i++) {
      const x = (i * 67.13) % CANVAS_W;
      const y = (i * 37.7) % 150;
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2 + i));
      ctx.fillStyle = 'rgba(255,244,200,' + a.toFixed(2) + ')';
      ctx.fillRect(Math.round(x), Math.round(y), i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
    }
    // crescent moon (top-left corner, clear of logo)
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(32, 32, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#120a2e';
    ctx.beginPath(); ctx.arc(39, 27, 11, 0, Math.PI * 2); ctx.fill();
    // rolling hills
    ctx.fillStyle = '#1b3a2e';
    ctx.beginPath();
    ctx.moveTo(0, 170); ctx.quadraticCurveTo(60, 138, 130, 162); ctx.quadraticCurveTo(200, 186, 256, 156);
    ctx.lineTo(256, 224); ctx.lineTo(0, 224); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#12291f';
    ctx.beginPath();
    ctx.moveTo(0, 196); ctx.quadraticCurveTo(80, 176, 160, 196); ctx.quadraticCurveTo(220, 210, 256, 190);
    ctx.lineTo(256, 224); ctx.lineTo(0, 224); ctx.closePath(); ctx.fill();
    // title logo
    const bob = Math.round(Math.sin(t * 1.8) * 3);
    textShadow(ctx, 'SUPER', CANVAS_W / 2, 46 + bob, 20, '#ffe14d', 'center');
    textShadow(ctx, 'MERLIN RPG', CANVAS_W / 2, 74 + bob, 20, '#8fd3ff', 'center');
    textSmall(ctx, '— Valley of Whiskers —', CANVAS_W / 2, 100 + bob, 6, '#e8d8ff', 'center');
    // Merlin on the left, Catlord on the right
    const dog = window.Sprites.dogSprite('#3a3148', '#241d30', '#8fd3ff', '#f3e3c3');
    const catlord = window.Sprites.cached('catlord', () => window.Sprites.drawCatLord());
    ctx.drawImage(dog, 6, 156 + Math.round(Math.sin(t * 2.4) * 2), 40, 40);
    ctx.drawImage(catlord, 210, 152 + Math.round(Math.sin(t * 2.1 + 1) * 2), 40, 40);
    // press enter
    if (Math.floor(t * 1.6) % 2 === 0) {
      textSmall(ctx, PRESS(), CANVAS_W / 2, 118, 7, '#fbf7ff', 'center');
    }
    textSmall(ctx, 'HIGHSCORES: ' + state.best.coins + ' coins · ' + state.best.battles + ' battles', CANVAS_W / 2, 204, 5, '#9d8cc7', 'center');
  }

  function textShadow(ctx, str, x, y, size, color, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#1a0f2e'; ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function textSmall(ctx, str, x, y, size, color, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }

  function wrapText(ctx, str, maxWidth, size) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    const words = str.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawDialog(ctx) {
    const line = window.GameData.DIALOG_INTRO[state.dialogIdx];
    if (!line) { drawTitle(ctx); return; }
    // starry backdrop
    ctx.fillStyle = '#120a2e';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (let i = 0; i < 26; i++) {
      const x = (i * 67.13) % CANVAS_W;
      const y = (i * 37.7) % 190;
      const a = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(state.time * 2 + i));
      ctx.fillStyle = 'rgba(255,244,200,' + a.toFixed(2) + ')';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    textSmall(ctx, 'SUPER MERLIN RPG', CANVAS_W / 2, 12, 9, '#ffe14d', 'center');
    // speech box: full-width panel, portrait inside at left
    ctx.fillStyle = '#0e0a1c';
    ctx.fillRect(8, 44, 240, 96);
    ctx.strokeStyle = '#4a3a6e'; ctx.lineWidth = 2;
    ctx.strokeRect(9.5, 45.5, 237, 93);
    // speaker name tag overlapping box top edge
    ctx.fillStyle = '#2a1f45'; ctx.fillRect(18, 38, 104, 18);
    ctx.strokeStyle = '#4a3a6e'; ctx.lineWidth = 1; ctx.strokeRect(18.5, 38.5, 103, 17);
    textSmall(ctx, line.speaker, 24, 43, 6, '#ffe14d');
    // portrait (left inside box)
    const isMerlin = line.speaker === 'Merlin';
    const isBiscuit = line.speaker === 'Biscuit';
    const isWaffles = line.speaker === 'Waffles';
    const portrait = window.Sprites.dogSprite(
      isMerlin ? '#3a3148' : (isBiscuit ? '#f0e6d2' : '#b98a5c'),
      isMerlin ? '#241d30' : (isBiscuit ? '#d9c39a' : '#8a6238'),
      isMerlin ? '#8fd3ff' : (isBiscuit ? '#6fbf6f' : '#c98fd8'),
      '#f3e3c3'
    );
    ctx.fillStyle = '#1a1430'; ctx.fillRect(16, 62, 48, 48);
    ctx.strokeStyle = '#3a2c5a'; ctx.strokeRect(16.5, 62.5, 47, 47);
    ctx.drawImage(portrait, 17, 63, 46, 46);
    // typed text (wrapped, to the right of portrait)
    const full = line.text;
    const shown = Math.floor(state.dialogT * 22);
    const txt = full.slice(0, shown);
    const lines = wrapText(ctx, txt, 150, 6);
    let ty = 68;
    for (const l of lines) {
      textSmall(ctx, l, 72, ty, 6, '#fbf7ff');
      ty += 12;
    }
    if (shown >= full.length) {
      const blink = Math.floor(state.time * 2.4) % 2 === 0;
      if (blink) textSmall(ctx, '▼', 240, 128, 6, '#ffe14d', 'center');
    }
    // page dots
    const total = window.GameData.DIALOG_INTRO.length;
    for (let i = 0; i < total; i++) {
      ctx.fillStyle = i === state.dialogIdx ? '#ffe14d' : '#3a2c5a';
      ctx.beginPath(); ctx.arc(CANVAS_W / 2 - (total - 1) * 6 + i * 12, 156, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawEnding(ctx) {
    const t = Math.min(1, state.endingT / 1.2);
    ctx.fillStyle = '#0e0a1c';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const pop = 1 + Math.sin(Math.min(1, state.endingT) * Math.PI) * 0.1;
    ctx.save();
    ctx.translate(CANVAS_W / 2, 82);
    ctx.scale(pop, pop);
    textShadow(ctx, 'VALLEY SAVED!', 0, -18, 14, '#ffe14d', 'center');
    ctx.restore();
    const dog = window.Sprites.dogSprite('#3a3148', '#241d30', '#8fd3ff', '#f3e3c3');
    ctx.drawImage(dog, CANVAS_W / 2 - 20, 108, 40, 40);
    textSmall(ctx, 'The cats retreat to the old castle.', CANVAS_W / 2, 150, 5, '#e8d8ff', 'center');
    textSmall(ctx, 'Merlin & Co. drive off home!', CANVAS_W / 2, 160, 5, '#e8d8ff', 'center');
    textSmall(ctx, 'coins: ' + state.coins + '   battles won: ' + state.battlesWon, CANVAS_W / 2, 184, 5, '#9d8cc7', 'center');
    if (Math.floor(state.time * 1.8) % 2 === 0) {
      textSmall(ctx, PRESS(), CANVAS_W / 2, 202, 6, '#fbf7ff', 'center');
    }
  }

  function drawGameover(ctx) {
    ctx.fillStyle = '#160a14';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const dog = window.Sprites.dogSprite('#9a9a9a', '#5a5a6a', '#c8c8d8', '#e8dcc8');
    ctx.drawImage(dog, 106, 48, 44, 44);
    textShadow(ctx, 'GAME OVER', CANVAS_W / 2, 100, 14, '#ff8a8a', 'center');
    textSmall(ctx, 'The Valley of Whiskers is under paw...', CANVAS_W / 2, 128, 5, '#d8c8c8', 'center');
    textSmall(ctx, 'coins: ' + state.coins + '   battles won: ' + state.battlesWon, CANVAS_W / 2, 144, 5, '#9d8cc7', 'center');
    if (Math.floor(state.time * 1.8) % 2 === 0) {
      textSmall(ctx, PRESS() + ' TO TRY AGAIN', CANVAS_W / 2, 180, 5, '#fbf7ff', 'center');
    }
  }

  /* ---------------- main loop -------------------- */
  function render() {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    switch (state.screen) {
      case 'title': drawTitle(ctx); break;
      case 'dialog': drawDialog(ctx); break;
      case 'overworld':
        ensureOverworld();
        window.Overworld.render(ctx);
        // HUD
        drawHud(ctx);
        break;
      case 'battle':
        window.Battle.render(ctx);
        break;
      case 'ending': drawEnding(ctx); break;
      case 'gameover': drawGameover(ctx); break;
    }
    if (!state.isPlaying && state.screen === 'title') {} // no-op
  }

  function drawHud(ctx) {
    // coins / battles strip — top-right, inside one panel
    const hx = CANVAS_W - 112, hy = 3, hw = 108, hh = 26;
    ctx.fillStyle = 'rgba(12,9,22,0.82)';
    ctx.fillRect(hx, hy, hw, hh);
    ctx.strokeStyle = '#4a3a6e'; ctx.lineWidth = 1;
    ctx.strokeRect(hx + 0.5, hy + 0.5, hw - 1, hh - 1);
    // coin icon
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath(); ctx.arc(hx + 9, hy + 9, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a227'; ctx.fillRect(hx + 8, hy + 7, 2.5, 4);
    textSmall(ctx, String(state.coins), hx + 18, hy + 5, 7, '#ffe14d');
    textSmall(ctx, 'WINS ' + state.battlesWon, hx + 9, hy + 15, 5, '#9d8cc7');
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - state.lastTime) / 1000 || 0.016);
    state.lastTime = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function start() {
    state.party = newParty();
    state.items = newItems();
    startTitle();
    requestAnimationFrame((ts) => { state.lastTime = ts; loop(ts); });
  }

  return { start, state, update, render, setVirtualKey, CANVAS_W, CANVAS_H };
})();
