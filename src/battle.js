/* ============================================================
   Battle — turn-based party vs. animals arena
   Canvas 256x224. Phases: intro -> select -> anim -> enemyTurn -> victory/defeat
   ============================================================ */
window.Battle = (function () {
  const CANVAS_W = 256;
  const CANVAS_H = 224;

  const MENU = ['ATTACK', 'MAGIC', 'ITEM', 'GUARD', 'RUN'];

  const state = {
    party: [], enemies: [], items: [],
    phase: 'intro', phaseT: 0,
    actorIdx: 0, menuIndex: 0,
    message: '', messageT: 0,
    floats: [], particles: [], anims: [],
    shake: 0, flash: 0,
    totalCoins: 0, totalExp: 0, levelUps: 0,
    bossBattle: false, runSuccess: false,
    victory: false, defeat: false, fled: false,
    enemyTurnQueue: [], enemyTurnIdx: 0,
    currentAction: null, animData: {},
    stars: [],
    time: 0,
  };

  function freshParty(gameState) {
    return gameState.party.map((m) => ({
      ...m,
      hp: m.hp, mp: m.mp, alive: m.hp > 0,
      guarding: false, level: m.level || 1, exp: m.exp || 0,
    }));
  }

  function freshEnemies(defs) {
    return defs.map((d) => ({
      ...d,
      hp: d.maxHP, maxHP: d.maxHP, alive: true,
      flash: 0, shakeX: 0, deathT: 0, bobPhase: Math.random() * Math.PI * 2,
      special: d.special || null,
    }));
  }

  function init(gameState, enemyDefs, opts) {
    opts = opts || {};
    state.party = freshParty(gameState);
    state.enemies = freshEnemies(enemyDefs);
    state.items = gameState.items.map((i) => ({ ...i }));
    state.phase = 'intro';
    state.phaseT = 0;
    state.actorIdx = state.party.findIndex((m) => m.alive);
    if (state.actorIdx < 0) state.actorIdx = 0;
    state.menuIndex = 0;
    state.message = opts.boss ? 'The Blackfang Catlord appears!' : 'Wild animals block the way!';
    state.messageT = 0;
    state.floats = []; state.particles = []; state.anims = [];
    state.shake = 0; state.flash = 0;
    state.totalCoins = 0; state.totalExp = 0; state.levelUps = 0;
    state.bossBattle = !!opts.boss;
    state.runSuccess = false;
    state.victory = false; state.defeat = false; state.fled = false;
    state.enemyTurnQueue = []; state.enemyTurnIdx = 0;
    state.currentAction = null; state.animData = {}; state.animApplied = false;
    state.enemyAnim = null; state.enemyLungeT = 0;
    state.time = 0;
    state.stars = [];
    for (let i = 0; i < 26; i++) {
      state.stars.push({ x: Math.random() * CANVAS_W, y: Math.random() * 88, s: Math.random() < 0.5 ? 1 : 2, tw: Math.random() * 6 });
    }
    if (state.phase === 'intro') window.AudioSys.stopMusic();
    window.AudioSys.playMusic('battle');
  }

  /* helpers */
  function livingParty() { return state.party.filter((m) => m.alive); }
  function livingEnemies() { return state.enemies.filter((e) => e.alive); }
  function lowestPartyHp() {
    const living = livingParty();
    return living.reduce((a, b) => (a.hp / a.maxHP <= b.hp / b.maxHP ? a : b), living[0]);
  }
  function livingEnemyTargets(mode) {
    const living = livingEnemies();
    if (mode === 'aoe') return living;
    // default: lowest HP enemy sometimes, else random
    if (Math.random() < 0.3) {
      return [living.reduce((a, b) => (a.hp <= b.hp ? a : b))];
    }
    return [living[Math.floor(Math.random() * living.length)]];
  }
  function variance() { return 0.78 + Math.random() * 0.44; }
  function calcDamage(atk, mult) {
    return Math.max(2, Math.round(atk * mult * variance()));
  }
  function heal(target, amount) {
    const amt = Math.min(amount, target.maxHP - target.hp);
    target.hp += amt;
    return amt;
  }
  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1 });
  }
  function addParticleBurst(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (speed || 40) * (0.5 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 30, life: 0.7 + Math.random() * 0.4, color, size: 2 + Math.random() * 2 });
    }
  }
  function setMsg(msg, t) {
    state.message = msg;
    state.messageT = t || 1.4;
  }

  function firstLivingActor() {
    const i = state.party.findIndex((m) => m.alive);
    state.actorIdx = i < 0 ? 0 : i;
    state.menuIndex = 0;
  }

  function guardNext() {
    state.party.forEach((m) => (m.guarding = false));
  }

  /* ---------- actions ---------- */
  function actorAction() {
    const actor = state.party[state.actorIdx];
    if (!actor || !actor.alive) return null;
    const action = MENU[state.menuIndex];
    if (action === 'ATTACK') {
      const targets = livingEnemyTargets('single');
      return { kind: 'attack', actor, targets, label: actor.name + ' attacks!' };
    }
    if (action === 'MAGIC') {
      if (actor.mp < actor.magicCost) {
        setMsg(actor.name + ' is too tired to cast!', 1.6);
        state.currentAction = null;
        return null;
      }
      const targets = actor.magicKind === 'aoe' ? livingEnemies() : livingEnemyTargets('single');
      return { kind: 'magic', actor, targets, label: actor.name + ' casts ' + actor.magicName + '!' };
    }
    if (action === 'ITEM') {
      const potion = state.items.find((i) => i.id === 'potion' && i.count > 0);
      const elixir = state.items.find((i) => i.id === 'elixir' && i.count > 0);
      const dead = state.party.find((m) => !m.alive);
      if (dead && elixir) {
        const target = dead;
        return { kind: 'item', itemId: 'elixir', actor, target, label: actor.name + ' uses Elixir on ' + target.name + '!' };
      }
      const target = lowestPartyHp();
      if (!target || target.hp >= target.maxHP) {
        // try elixir if we have one and everyone is healthy
        if (elixir) return { kind: 'item', itemId: 'elixir', actor, target: target, label: actor.name + ' uses Elixir!' };
        setMsg('No one is hurt and no elixirs!', 1.5);
        state.currentAction = null;
        return null;
      }
      if (potion) return { kind: 'item', itemId: 'potion', actor, target, label: actor.name + ' uses a Potion on ' + target.name + '!' };
      if (elixir) return { kind: 'item', itemId: 'elixir', actor, target, label: actor.name + ' uses an Elixir!' };
      setMsg('No items left!', 1.5);
      state.currentAction = null;
      return null;
    }
    if (action === 'GUARD') {
      return { kind: 'guard', actor, label: actor.name + ' braces!' };
    }
    if (action === 'RUN') {
      if (state.bossBattle) return { kind: 'run', actor, label: 'The gate is sealed!', forcedFail: true };
      return { kind: 'run', actor, label: actor.name + ' tries to flee!' };
    }
    return null;
  }

  function currentTargetPosition(target) {
    // returns {x,y} in canvas coords
    const enemies = state.enemies;
    const idx = enemies.indexOf(target);
    const pos = enemyPos(idx, enemies.length);
    return pos;
  }

  function enemyPos(idx, total) {
    // base positions in canvas coords (feet center)
    if (total === 1) return { x: 172, y: 118 };
    if (total === 2) return idx === 0 ? { x: 138, y: 116 } : { x: 204, y: 116 };
    return [{ x: 118, y: 118 }, { x: 172, y: 118 }, { x: 226, y: 118 }][idx];
  }

  function startAnim(action) {
    state.animData = { action };
    state.phase = 'anim';
    state.phaseT = 0;

    const actor = action.actor;
    if (action.kind === 'attack') {
      window.AudioSys.sfx.jump();
      setMsg(action.label, 1.2);
    } else if (action.kind === 'magic') {
      window.AudioSys.sfx.magic();
      setMsg(action.label, 1.3);
    } else if (action.kind === 'item') {
      window.AudioSys.sfx.heal();
      setMsg(action.label, 1.3);
    } else if (action.kind === 'guard') {
      window.AudioSys.sfx.select();
      setMsg(action.label, 1.1);
    } else if (action.kind === 'run') {
      window.AudioSys.sfx.run();
      setMsg(action.label, 1.2);
    }
  }

  function enemyActorAction(enemy) {
    // choose a target
    const living = livingParty();
    if (living.length === 0) return null;
    const useSpecial = enemy.special && Math.random() < 0.35;
    const skillName = useSpecial ? enemy.special.name : 'Attack';
    const mult = useSpecial ? enemy.special.pow : 1.1;
    const targets = useSpecial && enemy.special.kind === 'aoe'
      ? living
      : [useSpecial ? living[Math.floor(Math.random() * living.length)] : living[Math.floor(Math.random() * living.length)]];
    const label = enemy.name + ' uses ' + skillName + '!';
    return { kind: 'enemyAttack', enemy, skillName, mult, targets, special: useSpecial };
  }

  function executeEnemyAction(action) {
    const enemies = state.enemies;
    const idx = enemies.indexOf(action.enemy);
    window.AudioSys.sfx.hit();
    const pos = enemyPos(idx, enemies.length);
    action.targets.forEach((t) => {
      const guarding = t.guarding;
      let dmg = calcDamage(action.enemy.atk, action.mult * 1.5);
      if (guarding) dmg = Math.round(dmg * 0.5);
      t.hp = Math.max(0, t.hp - dmg);
      if (t.hp <= 0) t.alive = false;
      addFloat(40, 70 + Math.random() * 30, '-' + dmg, '#ff7a7a');
      window.AudioSys.sfx[t.alive ? 'hurt' : 'ko']();
      addParticleBurst(40, 110, 6, '#ff8a8a', 36);
    });
    state.shake = 6;
    if (action.enemy.special && action.special && action.enemy.special.kind === 'aoe') {
      addParticleBurst(100, 80, 14, '#c84dff', 46);
    }
  }

  function executeAction(action) {
    if (action.kind === 'attack') {
      const target = action.targets[0];
      const idx = state.enemies.indexOf(target);
      const pos = enemyPos(idx, state.enemies.length);
      const dmg = calcDamage(action.actor.atk * 1.6, 1);
      target.hp = Math.max(0, target.hp - dmg);
      if (target.hp <= 0) target.alive = false;
      addFloat(pos.x, 46, '-' + dmg, '#ffe14d');
      target.flash = 0.35;
      target.shakeX = 5;
      window.AudioSys.sfx.hit();
      addParticleBurst(pos.x, 96, 7, '#ffe14d', 40);
      return { done: true };
    }
    if (action.kind === 'magic') {
      const actor = action.actor;
      actor.mp = Math.max(0, actor.mp - actor.magicCost);
      const isAoe = actor.magicKind === 'aoe';
      const targets = isAoe ? action.targets.filter((t) => t.alive) : [action.targets[0]];
      targets.forEach((target) => {
        const idx = state.enemies.indexOf(target);
        const pos = enemyPos(idx, state.enemies.length);
        const pow = isAoe ? 1.6 : 2.2;
        const dmg = calcDamage(actor.mag * pow, 1);
        target.hp = Math.max(0, target.hp - dmg);
        if (target.hp <= 0) target.alive = false;
        addFloat(pos.x, 46, '-' + dmg, '#c78bff');
        target.flash = 0.4;
        target.shakeX = 6;
        window.AudioSys.sfx.magic();
        addParticleBurst(pos.x, 90, 14, '#c78bff', 52);
      });
      state.flash = 0.35;
      return { done: true };
    }
    if (action.kind === 'item') {
      const item = state.items.find((i) => i.id === action.itemId);
      if (item && item.count > 0) {
        item.count--;
        const target = action.target;
        if (action.itemId === 'elixir') {
          if (!target.alive) {
            target.alive = true;
            target.hp = Math.min(target.maxHP, Math.round(target.maxHP * 0.3));
            addFloat(40, 66, 'REVIVED!', '#7dff9a');
          } else {
            const amt = heal(target, 30);
            addFloat(40, 70, '+' + amt, '#7dff9a');
          }
        } else {
          // potion
          const amt = heal(target, 45);
          addFloat(40, 66, '+' + amt, '#7dff9a');
        }
        window.AudioSys.sfx.heal();
        addParticleBurst(40, 100, 10, '#7dff9a', 34);
      }
      return { done: true };
    }
    if (action.kind === 'guard') {
      action.actor.guarding = true;
      window.AudioSys.sfx.select();
      addFloat(40, 70, 'GUARD', '#9fd8ff');
      return { done: true };
    }
    if (action.kind === 'run') {
      const enemies = livingEnemies();
      if (action.forcedFail) {
        state.message = action.label + ' (locked in!)';
        window.AudioSys.sfx.cancel();
        return { done: true };
      }
      const playerSpd = livingParty().reduce((a, b) => Math.max(a, b.spd), 1);
      const enemyMax = state.enemies.reduce((a, b) => Math.max(a, b.spd || 1), 1);
      let chance = 0.62 + (playerSpd - enemyMax) * 0.05;
      if (state.bossBattle) chance = 0;
      if (enemies.length > 2) chance -= 0.15;
      chance = Math.max(0.15, Math.min(0.95, chance));
      if (Math.random() < chance) {
        state.runSuccess = true;
        state.fled = true;
        window.AudioSys.sfx.run();
        setMsg('Escaped successfully!', 1.6);
        return { done: true };
      }
      window.AudioSys.sfx.cancel();
      setMsg('Could not escape!', 1.4);
      return { done: true };
    }
    return { done: true };
  }

  /* ---------- main update ---------- */
  function setPhase(phase, data) {
    state.phase = phase;
    state.phaseT = 0;
    if (data) Object.assign(state, data);
  }

  function applyExpAndLevelUps(exp) {
    state.party.forEach((m) => {
      if (m.hp <= 0 && !m.alive) { /* dead members still earn exp */ }
      m.exp = (m.exp || 0) + exp;
      while (m.exp >= 30 * m.level && m.level < 20) {
        m.exp -= 30 * m.level;
        m.level += 1;
        m.maxHP += 7;
        m.maxMP += 3;
        m.atk += 2;
        m.mag += 1.5;
        m.spd += 0.5;
        m.def += 1;
        m.hp = Math.min(m.maxHP, m.hp + Math.round(m.maxHP * 0.45));
        state.levelUps += 1;
        window.AudioSys.sfx.levelup();
      }
    });
  }

  function startAnimation(action) {
    state.currentAction = action;
    state.animApplied = false;
    state.enemyAnim = null;
    state.enemyLungeT = 0;
    startAnim(action);
  }

  function update(dt, input) {
    state.time += dt;
    state.phaseT += dt;
    if (state.messageT > 0) state.messageT -= dt;
    state.shake = Math.max(0, state.shake - dt * 30);
    state.enemyLungeT = Math.max(0, state.enemyLungeT - dt);
    state.flash = Math.max(0, state.flash - dt * 2.2);

    // floats
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      f.y -= dt * 22;
      f.life -= dt * 0.95;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    // particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    // enemy flash/shake decay
    state.enemies.forEach((e) => {
      e.flash = Math.max(0, e.flash - dt * 2.4);
      e.shakeX = Math.max(0, e.shakeX - dt * 26);
      if (!e.alive) e.deathT += dt;
    });

    switch (state.phase) {
      case 'intro':
        if (state.phaseT > 1.0) setPhase('select');
        break;
      case 'select':
        handleSelectInput(input);
        break;
      case 'anim':
        handleAnim(dt, input);
        break;
      case 'enemyTurn':
        handleEnemyTurn(dt, input);
        break;
      case 'victory':
        // confetti trickle
        if (Math.random() < 0.35) {
          const colors = ['#ffe14d', '#ff8fc0', '#7dff9a', '#8fd3ff', '#c78bff'];
          addParticleBurst(40 + Math.random() * 180, 26 + Math.random() * 60, 2, colors[Math.floor(Math.random() * colors.length)], 50);
        }
        if (state.phaseT > 2.6 || (input && (input.confirm || input.enter))) {
          state.victory = true;
          return 'end'; // caller decides what to do
        }
        break;
      case 'defeat':
        if (state.phaseT > 1.8 || (input && (input.confirm || input.enter))) {
          state.defeat = true;
          return 'end';
        }
        break;
      case 'fled':
        if (state.phaseT > 1.6 || (input && (input.confirm || input.enter))) {
          return 'end';
        }
        break;
    }
    return null;
  }

  function handleSelectInput(input) {
    if (!input) return;
    const actor = state.party[state.actorIdx];
    if (!actor || !actor.alive) { firstLivingActor(); return; }

    if (input.upJust || input.downJust) {
      const old = state.menuIndex;
      state.menuIndex = (state.menuIndex + (input.downJust ? 1 : -1) + MENU.length) % MENU.length;
      if (state.menuIndex !== old) window.AudioSys.sfx.menu();
    }
    if (input.confirm || input.enter) {
      const action = actorAction();
      if (!action) {
        // action was invalid; ensure menu doesn't consume the key
        return;
      }
      window.AudioSys.sfx.select();
      startAnimation(action);
    }
    if (input.cancel) {
      // allow canceling back to previous member for variety (no-op)
      return;
    }
  }

  function handleAnim(dt, input) {
    const action = state.currentAction;
    if (!action) {
      state.animApplied = false;
      setPhase('select');
      return;
    }
    const el = state.phaseT;
    if (el < 0.75) return;
    if (state.animApplied) {
      // effect was already applied; nothing more to do until afterAction moved us on
      return;
    }
    state.animApplied = true;
    executeAction(action);
    // check outcomes in order
    if (state.fled) { setPhase('fled'); return; }
    if (livingEnemies().length === 0) {
      setPhase('victory');
      window.AudioSys.sfx.victory();
      const coins = state.enemies.reduce((a, e) => a + (e.coins || 0), 0);
      const exp = state.enemies.reduce((a, e) => a + (e.exp || 0), 0);
      state.totalCoins = coins;
      state.totalExp = exp;
      applyExpAndLevelUps(exp);
      return;
    }

    if (livingParty().length === 0) {
      setPhase('defeat');
      window.AudioSys.sfx.defeat();
      return;
    }
    afterAction(action);
  }

  function afterAction(action) {
    state.animApplied = false;
    // find next living party member after current actor
    let next = -1;
    for (let i = state.actorIdx + 1; i < state.party.length; i++) {
      if (state.party[i].alive) { next = i; break; }
    }
    if (next === -1) {
      startEnemyTurn();
      return;
    }
    state.actorIdx = next;
    state.menuIndex = 0;
    setPhase('select');
  }

  function startEnemyTurn() {
    state.enemyTurnQueue = state.enemies.filter((e) => e.alive);
    state.enemyTurnIdx = 0;
    setPhase('enemyTurn');
  }

  function handleEnemyTurn(dt, input) {
    if (state.enemyTurnIdx >= state.enemyTurnQueue.length) {
      // round complete: reset guarding, back to first living party member
      state.party.forEach((m) => (m.guarding = false));
      state.animApplied = false;
      firstLivingActor();
      setPhase('select');
      return;
    }
    const enemy = state.enemyTurnQueue[state.enemyTurnIdx];
    if (!enemy.alive) {
      state.enemyTurnIdx++;
      return;
    }
    const el = state.phaseT;
    if (el < 0.55) return;
    // apply the enemy action now
    const action = enemyActorAction(enemy);
    if (action) {
      state.enemyAnim = action;
      state.enemyLungeT = 0.4;
      executeEnemyAction(action);
      state.enemyTurnIdx++;
    }
    state.animApplied = false;
    state.phaseT = 0;
  }

  /* ---------- rendering ---------- */
  function text(ctx, str, x, y, size, color, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(str, x, y);
  }

  function rr(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawMoon(ctx) {
    ctx.save();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(28, 26, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2140'; // shadow to make crescent
    ctx.beginPath(); ctx.arc(35, 21, 12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCatSilhouette(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    // body
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // head
    ctx.beginPath(); ctx.arc(2, -9, 6, 0, Math.PI * 2); ctx.fill();
    // ears
    ctx.beginPath();
    ctx.moveTo(-3, -12); ctx.lineTo(-4, -19); ctx.lineTo(0, -14);
    ctx.moveTo(5, -13); ctx.lineTo(7, -19); ctx.lineTo(9, -12);
    ctx.fill();
    // tail
    ctx.lineWidth = 3; ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(-9, -2); ctx.quadraticCurveTo(-18, -8, -15, -18); ctx.stroke();
    ctx.restore();
  }

  function enemyScale() {
    const total = state.enemies.length;
    if (total === 1) return state.enemies[0].boss ? 2.4 : 1.75;
    if (total === 2) return 1.3;
    return 1.0;
  }

  function drawEnemy(ctx, enemy, idx) {
    const s = state;
    const total = state.enemies.length;
    const scale = enemyScale();
    const pos = enemyPos(idx, total);
    const base = scale * 40;
    const bob = Math.sin(s.time * 2.2 + enemy.bobPhase) * 2;
    let alpha = 1, dy = 0, dx = enemy.shakeX;
    if (!enemy.alive) {
      alpha = Math.max(0, 1 - enemy.deathT * 1.6);
      dy = enemy.deathT * 10;
    }
    // lunge toward party during enemy turn
    let lunge = 0;
    if (s.enemyLungeT > 0 && s.enemyAnim) {
      const enemyIdx = state.enemies.indexOf(s.enemyAnim.enemy);
      if (enemyIdx === idx) lunge = Math.sin((0.4 - s.enemyLungeT) / 0.4 * Math.PI) * 10;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(pos.x - dx - lunge * 0.6), Math.round(pos.y + bob + dy));
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 0, base * 0.36, base * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    // sprite
    const sprite = enemySprite(enemy);
    const w = base, h = base;
    ctx.drawImage(sprite, -w / 2, -h - 2, w, h);
    // flash overlay
    if (enemy.flash > 0) {
      ctx.globalAlpha = Math.min(1, enemy.flash * 2.4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(sprite, -w / 2, -h - 2, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // HP bar & name (only when alive)
    if (enemy.alive) {
      const bw = Math.max(42, base * 0.7);
      const labelX = Math.max(46, Math.min(pos.x, CANVAS_W - 46));
      const bx = pos.x - bw / 2;
      const by = pos.y - base - 9;
      text(ctx, enemy.shortName || enemy.name, labelX, by - 8, 5, '#e8e0ff', 'center');
      ctx.fillStyle = '#1a1428'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = '#3a2438'; ctx.fillRect(bx, by, bw, 5);
      const ratio = enemy.hp / enemy.maxHP;
      const col = ratio > 0.5 ? '#57d968' : ratio > 0.25 ? '#ffd54d' : '#ff5d5d';
      ctx.fillStyle = col; ctx.fillRect(bx, by, Math.max(0, Math.round(bw * ratio)), 5);
    }
  }

  function drawPartySprite(ctx, actor, phase) {
    // active party sprite at left of arena
    const baseX = 30, baseFeet = 120;
    let dx = 0;
    if (phase === 'anim' && state.currentAction) {
      const action = state.currentAction;
      const t = Math.min(1, state.phaseT / 0.4);
      if (action.kind === 'attack' || action.kind === 'magic') {
        // lunge right toward enemies
        dx = Math.sin(t * Math.PI) * 26;
      } else if (action.kind === 'guard') {
        dx = -3;
      } else if (action.kind === 'item') {
        dx = Math.sin(t * Math.PI) * 10;
      } else if (action.kind === 'run') {
        dx = -Math.sin(t * Math.PI) * 30;
      }
    }
    const bob = Math.sin(state.time * 3.4) * 1.5;
    const sprite = memberSprite(actor);
    const scale = 0.78;
    const w = 40 * scale;
    const h = 40 * scale;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(baseX + dx, baseFeet + 2, w * 0.36, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(sprite, Math.round(baseX + dx - w / 2), Math.round(baseFeet - h + bob + 2), w, h);
  }

  function memberSprite(a) {
    if (a.portrait === 'dog') return window.Sprites.dogSprite(a.body, a.ear, a.iris, a.cream);
    return window.Sprites.drawCat();
  }
  function enemySprite(enemy) {
    const p = enemy.kind;
    const S = window.Sprites;
    if (p === 'cat') return S.cached('cat|' + enemy.body + '|' + enemy.ear, () => S.drawCat({ body: enemy.body, ear: enemy.ear }));
    if (p === 'frog') return S.cached('frog', () => S.drawFrog());
    if (p === 'rat') return S.cached('rat|' + enemy.body, () => S.drawRat());
    if (p === 'owl') return S.cached('owl', () => S.drawOwl());
    if (p === 'boar') return S.cached('boar|' + enemy.body, () => S.drawBoar());
    if (p === 'catlord') return S.cached('catlord', () => S.drawCatLord());
    return S.drawCat();
  }

  /* ---------- public API ---------- */
  function getOutcome() {
    if (state.fled) return 'fled';
    if (state.defeat) return 'defeat';
    if (state.victory) return 'victory';
    return null;
  }

  function render(ctx) {
    const s = state;
    const W = CANVAS_W, H = CANVAS_H;
    // ---- background ----
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1c1430');
    sky.addColorStop(0.55, '#2e2148');
    sky.addColorStop(1, '#3a2a55');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // stars
    s.stars.forEach((star) => {
      const a = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(s.time * 2.2 + star.tw));
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      ctx.fillRect(Math.round(star.x), Math.round(star.y), star.s, star.s);
    });
    drawMoon(ctx);
    // distant silhouettes
    ctx.fillStyle = '#241b3a';
    drawCatSilhouette(ctx, 26, 108, 1.1, '#241b3a');
    drawCatSilhouette(ctx, 236, 106, 1.3, '#241b3a');
    ctx.fillStyle = '#241b3a';
    ctx.fillRect(0, 112, W, 12);
    ctx.fillStyle = '#17201a';
    ctx.fillRect(0, 122, W, 8);
    // arena ground line
    ctx.fillStyle = '#2f4032';
    ctx.fillRect(0, 118, W, 2);

    // enemy flash / shake applied inside drawEnemy
    s.enemies.forEach((e, i) => drawEnemy(ctx, e, i));

    // active party sprite
    const actor = s.party[s.actorIdx];
    if ((s.phase === 'select' || s.phase === 'anim') && actor && actor.alive) {
      drawPartySprite(ctx, actor, s.phase);
    }

    // ---- particles ----
    s.particles.forEach((p) => {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    });
    ctx.globalAlpha = 1;
    // ---- damage floats ----
    s.floats.forEach((f) => {
      ctx.globalAlpha = Math.min(1, f.life * 1.6);
      text(ctx, f.text, Math.round(f.x), Math.round(f.y), 7, f.color, 'center');
    });
    ctx.globalAlpha = 1;

    // ---- message strip ----
    rr(ctx, 4, 128, W - 8, 18, 3, 'rgba(14,10,26,0.88)');
    ctx.strokeStyle = '#4a3a6e'; ctx.lineWidth = 1; ctx.strokeRect(5, 129, W - 10, 16);
    text(ctx, s.message || '', W / 2, 134, 5, '#fbf7ff', 'center');

    // ---- party panel ----
    ctx.fillStyle = 'rgba(12,9,22,0.85)';
    ctx.fillRect(0, 152, 156, H - 152);
    // (party + menu drawn over the panel)
    drawPartyPanel(ctx);

    // ---- menu ----
    drawMenu(ctx);

    // ---- overlays ----
    if (s.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (s.flash * 0.35).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (s.shake > 0) {
      // shake is visual only; applied in drawEnemy via shakeX — apply screen shake by translating whole canvas
    }
    if (s.phase === 'victory') drawVictory(ctx);
    if (s.phase === 'defeat') drawDefeat(ctx);
  }

  function drawPartyPanel(ctx) {
    const s = state;
    const rowH = 21;
    const startY = 154;
    for (let i = 0; i < s.party.length; i++) {
      const m = s.party[i];
      const y = startY + i * rowH;
      // highlight current actor
      const isActor = i === s.actorIdx && (s.phase === 'select' || s.phase === 'anim') && m.alive;
      if (isActor) {
        ctx.fillStyle = 'rgba(90,60,150,0.35)';
        ctx.fillRect(2, y, 152, rowH - 2);
      }
      // portrait
      const portrait = window.Sprites.drawDogPortrait({ body: m.body, ear: m.ear, iris: m.iris, cream: m.cream }, 20);
      ctx.drawImage(portrait, 5, y + 1, 20, 20);
      if (!m.alive) {
        ctx.fillStyle = 'rgba(20,16,30,0.65)';
        ctx.fillRect(5, y + 1, 20, 20);
        text(ctx, 'KO', 6, y + 7, 6, '#ff6b6b');
      }
      // name + level on one line
      text(ctx, m.name, 28, y + 1, 5, m.alive ? '#fbf7ff' : '#6f648a');
      text(ctx, 'Lv' + m.level, 155, y + 1, 4, '#d8b4e0', 'right');
      // HP bar
      const hpY = y + 8;
      ctx.fillStyle = '#241a2e'; ctx.fillRect(28, hpY, 104, 4);
      const hpR = Math.max(0, m.hp / m.maxHP);
      ctx.fillStyle = hpR > 0.5 ? '#57d968' : hpR > 0.25 ? '#ffd54d' : '#ff5d5d';
      ctx.fillRect(28, hpY, Math.round(104 * hpR), 4);
      text(ctx, m.hp + '/' + m.maxHP, 155, hpY, 4, '#cbbfe0', 'right');
      // MP bar
      const mpY = y + 14;
      ctx.fillStyle = '#241a2e'; ctx.fillRect(28, mpY, 104, 4);
      const mpR = m.maxMP > 0 ? Math.max(0, m.mp / m.maxMP) : 0;
      ctx.fillStyle = '#5cb3ff';
      ctx.fillRect(28, mpY, Math.round(104 * mpR), 4);
      text(ctx, m.mp + '/' + m.maxMP, 155, mpY, 4, '#cbbfe0', 'right');
    }
  }

  function drawMenu(ctx) {
    const s = state;
    const x = 162, y = 154, w = 90, h = 66;
    rr(ctx, x - 2, y - 2, w + 4, h + 4, 4, 'rgba(20,15,32,0.92)');
    ctx.strokeStyle = '#4a3a6e'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, w + 1, h + 1);
    text(ctx, 'TURN', x + w / 2, y + 2, 4, '#9d8cc7', 'center');
    const actor = s.party[s.actorIdx];
    text(ctx, actor && actor.alive ? actor.name.toUpperCase() : '—', x + w / 2, y + 8, 4, '#ffe14d', 'center');
    for (let i = 0; i < MENU.length; i++) {
      const my = y + 16 + i * 10;
      const active = i === s.menuIndex && s.phase === 'select';
      if (active) {
        ctx.fillStyle = '#3a2a5e';
        ctx.fillRect(x, my - 1, w, 9);
        // cursor arrow
        const bounce = Math.round(Math.sin(s.time * 8) * 2);
        drawArrow(ctx, x - 6 + bounce, my + 1, '#ffe14d');
      }
      text(ctx, MENU[i], x + 6, my, 4, active ? '#ffffff' : '#9a8fc0');
    }
  }

  function drawArrow(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 7, y + 3);
    ctx.lineTo(x, y + 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawVictory(ctx) {
    const s = state;
    const t = Math.min(1, s.phaseT / 0.8);
    ctx.fillStyle = 'rgba(10,6,20,' + (0.45 * t).toFixed(2) + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const pop = 1 + Math.sin(Math.min(1, s.phaseT) * Math.PI) * 0.18;
    ctx.save();
    ctx.translate(CANVAS_W / 2, 84);
    ctx.scale(pop, pop);
    text(ctx, 'VICTORY!', 0, -14, 16, '#ffe14d', 'center');
    text(ctx, '+' + s.totalCoins + ' coins  +' + s.totalExp + ' XP', 0, 8, 6, '#fbf7ff', 'center');
    ctx.restore();
  }

  function drawDefeat(ctx) {
    const s = state;
    const t = Math.min(1, s.phaseT / 1.6);
    ctx.fillStyle = 'rgba(20,8,16,' + (0.6 * t).toFixed(2) + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    text(ctx, 'DEFEATED...', CANVAS_W / 2, 78, 14, '#ff8a8a', 'center');
    if (s.phaseT > 0.8) text(ctx, 'The whiskers win this time...', CANVAS_W / 2, 108, 5, '#d8c8c8', 'center');
  }

  return {
    init, update, render, get state() { return state; }, getOutcome,
    CANVAS_W, CANVAS_H, MENU,
  };
})();
