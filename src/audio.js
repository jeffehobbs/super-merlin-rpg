/* ============================================================
   AudioSys — chiptune SFX + simple music loop (Web Audio API)
   ============================================================ */
window.AudioSys = (() => {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let musicTimer = null;
  let noiseBuffer = null;
  let muted = false;
  let started = false;

  const state = { muted: false };

  function init() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.32;
      musicGain.connect(master);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.6;
      sfxGain.connect(master);
      // white-noise buffer for percussive SFX
      const len = ctx.sampleRate * 0.5;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) {
      ctx = null;
    }
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function tone({ freq = 440, dur = 0.12, type = 'square', vol = 0.4, when = 0, slideTo = null, dest = null }) {
    if (!ctx || muted) return;
    const t = now() + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function noise({ dur = 0.15, vol = 0.5, when = 0, hp = 0, lp = 20000 } = {}) {
    if (!ctx || muted) return;
    const t = now() + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = src;
    if (lp < 20000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
    if (hp > 0) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
    node.connect(g);
    g.connect(sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function chord({ freqs = [], dur = 0.12, type = 'square', vol = 0.3, when = 0, dest = null }) {
    freqs.forEach((f) => tone({ freq: f, dur, type, vol, when, dest }));
  }

  const sfx = {
    menu() { tone({ freq: 620, dur: 0.05, type: 'square', vol: 0.25 }); },
    select() { tone({ freq: 880, dur: 0.07, type: 'square', vol: 0.3 }); tone({ freq: 1180, dur: 0.1, type: 'square', vol: 0.2, when: 0.05 }); },
    cancel() { tone({ freq: 330, dur: 0.1, type: 'triangle', vol: 0.25 }); },
    step() { tone({ freq: 180 + Math.random() * 60, dur: 0.03, type: 'square', vol: 0.08 }); },
    bump() { tone({ freq: 110, dur: 0.09, type: 'square', vol: 0.3, slideTo: 60 }); noise({ dur: 0.06, vol: 0.15, lp: 500 }); },
    jump() { tone({ freq: 300, dur: 0.18, type: 'square', vol: 0.3, slideTo: 900 }); },
    encounter() {
      tone({ freq: 196, dur: 0.12, type: 'sawtooth', vol: 0.35 });
      tone({ freq: 147, dur: 0.18, type: 'sawtooth', vol: 0.35, when: 0.12 });
      noise({ dur: 0.25, vol: 0.2, lp: 900, when: 0.12 });
    },
    hit() {
      noise({ dur: 0.12, vol: 0.5, lp: 1300 });
      tone({ freq: 130, dur: 0.14, type: 'square', vol: 0.4, slideTo: 50 });
    },
    heavyHit() {
      noise({ dur: 0.22, vol: 0.6, lp: 900 });
      tone({ freq: 90, dur: 0.24, type: 'sawtooth', vol: 0.5, slideTo: 40 });
    },
    hurt() { tone({ freq: 420, dur: 0.22, type: 'sawtooth', vol: 0.35, slideTo: 140 }); noise({ dur: 0.1, vol: 0.2, lp: 800, when: 0.05 }); },
    heal() {
      tone({ freq: 523, dur: 0.09, type: 'triangle', vol: 0.3 });
      tone({ freq: 659, dur: 0.09, type: 'triangle', vol: 0.3, when: 0.08 });
      tone({ freq: 784, dur: 0.16, type: 'triangle', vol: 0.3, when: 0.16 });
    },
    magic() {
      tone({ freq: 1309, dur: 0.08, type: 'square', vol: 0.22 });
      tone({ freq: 1047, dur: 0.08, type: 'square', vol: 0.22, when: 0.06 });
      tone({ freq: 1568, dur: 0.12, type: 'square', vol: 0.22, when: 0.12 });
      tone({ freq: 2093, dur: 0.2, type: 'triangle', vol: 0.25, when: 0.18 });
    },
    ko() { tone({ freq: 392, dur: 0.2, type: 'sawtooth', vol: 0.35, slideTo: 80 }); noise({ dur: 0.2, vol: 0.3, lp: 700, when: 0.06 }); },
    koEnemy() {
      tone({ freq: 500, dur: 0.16, type: 'square', vol: 0.35, slideTo: 160 });
      noise({ dur: 0.14, vol: 0.25, lp: 1000, when: 0.02 });
    },
    coin() { tone({ freq: 988, dur: 0.07, type: 'square', vol: 0.3 }); tone({ freq: 1319, dur: 0.3, type: 'square', vol: 0.3, when: 0.07 }); },
    levelup() {
      [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'square', vol: 0.3, when: i * 0.11 }));
      tone({ freq: 1319, dur: 0.35, type: 'square', vol: 0.32, when: 0.46 });
    },
    victory() {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, dur: 0.16, type: 'square', vol: 0.3, when: i * 0.13 }));
      tone({ freq: 1568, dur: 0.5, type: 'square', vol: 0.32, when: 0.92 });
    },
    defeat() {
      [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'sawtooth', vol: 0.3, when: i * 0.28 }));
    },
    run() { tone({ freq: 700, dur: 0.06, type: 'square', vol: 0.2, slideTo: 1100 }); tone({ freq: 900, dur: 0.1, type: 'square', vol: 0.2, when: 0.08, slideTo: 1400 }); },
    fanfare() {
      [659, 784, 988, 1319, 1568].forEach((f, i) => tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.28, when: i * 0.1 }));
    },
  };

  /* ---- Music: small chiptune sequencer ---- */
  // Melody: sequence of [freq, steps]; 0 = rest
  const MELODY = [
    [523, 1], [523, 1], [659, 2], [587, 1], [523, 1], [440, 2], [494, 2], [440, 2],
    [392, 1], [440, 1], [523, 2], [587, 1], [659, 2], [587, 1], [523, 3],
    [392, 1], [440, 1], [523, 2], [587, 1], [659, 2], [784, 2], [659, 1], [587, 1],
    [523, 2], [494, 2], [440, 2], [392, 2],
  ];
  const BASS = [131, 131, 165, 165, 196, 196, 165, 196];
  const MUSIC_STEP_MS = 220;
  const BATTLE_MELODY = [440, 440, 523, 440, 587, 523, 440, 330, 392, 392, 440, 523, 587, 523, 440, 330];

  let musicTimerId = null;
  let musicStep = 0;

  function resetMelody() {
    MELODY.forEach((m) => {});
    musicStep = 0;
  }

  function musicStepFn() {
    if (!ctx || muted || !musicTimerId) return;
    // flatten melody into a per-step note list
    const steps = [];
    for (const [freq, count] of MELODY) for (let i = 0; i < count; i++) steps.push(freq);
    const total = steps.length;
    const freq = steps[musicStep % total];
    if (freq) tone({ freq, dur: MUSIC_STEP_MS / 1000 * 0.9, type: 'square', vol: 0.14, dest: musicGain });
    if (musicStep % 4 === 0) {
      const bassIdx = Math.floor(musicStep / 4) % BASS.length;
      tone({ freq: BASS[bassIdx], dur: 0.5, type: 'triangle', vol: 0.28, dest: musicGain });
    }
    musicStep++;
    if (musicStep >= total * 4) musicStep = 0;
  }

  function battleStep() {
    if (!ctx || muted || !musicTimerId) return;
    const f = BATTLE_MELODY[musicStep % BATTLE_MELODY.length];
    tone({ freq: f, dur: 0.16, type: 'square', vol: 0.12, dest: musicGain });
    if (musicStep % 8 === 0) tone({ freq: 65, dur: 0.4, type: 'triangle', vol: 0.28, dest: musicGain });
    if (musicStep % 8 === 4) tone({ freq: 98, dur: 0.35, type: 'triangle', vol: 0.22, dest: musicGain });
    musicStep++;
  }

  function playMusic(name = 'overworld') {
    if (!ctx || muted) return;
    stopMusic();
    musicStep = 0;
    if (name === 'battle') {
      musicTimerId = setInterval(battleStep, 150);
    } else {
      musicTimerId = setInterval(musicStepFn, MUSIC_STEP_MS);
    }
  }

  function stopMusic() {
    if (musicTimerId) { clearInterval(musicTimerId); musicTimerId = null; }
  }

  function toggleMute() {
    muted = !muted;
    state.muted = muted;
    if (master) master.gain.value = muted ? 0 : 0.55;
    return muted;
  }

  function resume() {
    // iOS: play through the silent switch, and unlock with a silent buffer inside the gesture
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (ctx && ctx.state !== 'running') {
      ctx.resume();
      try {
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
      } catch (e) {}
    }
  }

  return {
    init, resume, sfx, playMusic, stopMusic, toggleMute,
    get muted() { return muted; },
    get musicPlaying() { return !!musicTimerId; },
  };
})();
