/* Procedural sound for Wildflower.
 *
 * The project ships without audio files (assets/audio/...). Rather than staying
 * silent, AudioManager asks this module to synthesise every catalogued sound on
 * demand. Drop real files into assets/audio/ and they automatically take over.
 * Everything here is deterministic (seeded noise) and cheap: buffers are built
 * lazily the first time a sound is requested and then cached by AudioManager.
 */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(name) { let h = 2166136261; for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  const lowpass = (cutoff, sr) => { const a = 1 - Math.exp(-TAU * cutoff / sr); let y = 0; return x => (y += a * (x - y)); };
  const highpass = (cutoff, sr) => { const lp = lowpass(cutoff, sr); return x => x - lp(x); };

  /** Add a decaying tone into buf (wraps around the end so loops stay seamless when wrap=true). */
  function addTone(buf, start, dur, freq, amp, opts = {}) {
    const sr = opts.sr, n = buf.length, wrap = opts.wrap;
    const attack = opts.attack ?? 0.01, decay = opts.decay ?? 4, harmonics = opts.harmonics || [1];
    const vib = opts.vibrato || 0, breath = opts.breath || 0, glide = opts.glide || 0;
    const noise = breath ? rng(Math.floor(start * 1000) + 7) : null;
    const lp = breath ? lowpass(freq * 3, sr) : null;
    const total = Math.floor(dur * sr), s0 = Math.floor(start * sr);
    let phase = 0;
    for (let i = 0; i < total; i++) {
      const t = i / sr;
      const env = Math.min(1, t / attack) * Math.exp(-decay * t) * Math.min(1, (dur - t) / 0.05);
      const f = freq * (1 + glide * (t / dur)) * (1 + vib * Math.sin(TAU * 5.2 * t) * Math.min(1, t / 0.3));
      phase += TAU * f / sr;
      let v = 0;
      for (let h = 0; h < harmonics.length; h++) v += Math.sin(phase * (h + 1)) * harmonics[h];
      if (breath) v += lp((noise() * 2 - 1)) * breath * 2.2;
      const idx = s0 + i;
      if (idx >= n && !wrap) break;
      buf[idx % n] += v * env * amp;
    }
  }

  function normalize(buf, peak) {
    let max = 0; for (let i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i]));
    if (max > 0) { const k = peak / max; for (let i = 0; i < buf.length; i++) buf[i] *= k; }
  }
  function fadeEdges(buf, sr, ms = 6) {
    const f = Math.floor(sr * ms / 1000);
    for (let i = 0; i < f && i < buf.length; i++) { const k = i / f; buf[i] *= k; buf[buf.length - 1 - i] *= k; }
  }
  /** Make a noise-based buffer loop by cross-fading its tail into its head. */
  function makeLoop(buf, sr, seconds = 0.6) {
    const f = Math.min(Math.floor(sr * seconds), Math.floor(buf.length / 3)), n = buf.length - f;
    const out = new Float32Array(n);
    out.set(buf.subarray(0, n));
    for (let i = 0; i < f; i++) { const k = i / f; out[i] = out[i] * k + buf[n + i] * (1 - k); }
    return out;
  }
  function noiseBuf(sr, seconds, seed, filterFn) {
    const r = rng(seed), n = Math.floor(sr * seconds), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = r() * 2 - 1; b[i] = filterFn ? filterFn(x, i / sr) : x; }
    return b;
  }

  /* ---------------------------- one-shots ---------------------------- */
  const oneShots = {
    ui_confirm(sr) { const b = new Float32Array(sr * 0.16); addTone(b, 0, 0.07, 660, 0.5, { sr, decay: 14 }); addTone(b, 0.055, 0.1, 880, 0.5, { sr, decay: 14 }); return b; },
    ui_cancel(sr) { const b = new Float32Array(sr * 0.16); addTone(b, 0, 0.07, 440, 0.5, { sr, decay: 14 }); addTone(b, 0.055, 0.1, 330, 0.5, { sr, decay: 14 }); return b; },
    ui_menu_move(sr) { const b = new Float32Array(sr * 0.07); addTone(b, 0, 0.06, 540, 0.45, { sr, decay: 30 }); return b; },
    sfx_dialogue_blip(sr) { const b = new Float32Array(sr * 0.07); addTone(b, 0, 0.06, 300, 0.5, { sr, decay: 28, harmonics: [1, 0.4] }); return b; },
    sfx_footstep_dirt(sr) {
      const lp = lowpass(900, sr), r = rng(11), b = new Float32Array(sr * 0.14);
      for (let i = 0; i < b.length; i++) b[i] = lp(r() * 2 - 1) * Math.exp(-i / sr * 38);
      return b;
    },
    sfx_footstep_wood(sr) {
      const b = new Float32Array(sr * 0.14), bp = highpass(250, sr), lp = lowpass(1800, sr), r = rng(12);
      for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = lp(bp(r() * 2 - 1)) * Math.exp(-t * 55) * 0.7 + Math.sin(TAU * 120 * t) * Math.exp(-t * 40) * 0.5; }
      return b;
    },
    sfx_item_pickup(sr) { const b = new Float32Array(sr * 0.34); addTone(b, 0, 0.18, midi(72), 0.5, { sr, decay: 9, harmonics: [1, 0.3] }); addTone(b, 0.09, 0.22, midi(79), 0.5, { sr, decay: 9, harmonics: [1, 0.3] }); return b; },
    sfx_flower_pickup(sr) { const b = new Float32Array(sr * 0.7); [81, 88, 93].forEach((m, i) => addTone(b, i * 0.07, 0.5, midi(m), 0.35, { sr, decay: 5, harmonics: [1, 0.15] })); return b; },
    sfx_clue_pickup(sr) { const b = new Float32Array(sr * 0.9); [69, 72, 76, 81].forEach((m, i) => addTone(b, i * 0.1, 0.6, midi(m), 0.32, { sr, decay: 4.5, harmonics: [1, 0.25, 0.1] })); return b; },
    sfx_notebook_add(sr) {
      const b = new Float32Array(sr * 0.32), r = rng(21), hp = highpass(1500, sr);
      for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = hp(r() * 2 - 1) * Math.exp(-t * 14) * (0.5 + 0.5 * Math.sin(TAU * 38 * t)) * 0.6; }
      addTone(b, 0.13, 0.15, 1180, 0.2, { sr, decay: 20 });
      return b;
    },
    sfx_gunshot(sr, seed) {
      const b = new Float32Array(sr * 1.8), r = rng(seed), lp = lowpass(2600, sr), lp2 = lowpass(260, sr);
      for (let i = 0; i < b.length; i++) {
        const t = i / sr, cut = Math.exp(-t * 3);
        b[i] = lp(r() * 2 - 1) * Math.exp(-t * 11) * 0.9 + lp2(r() * 2 - 1) * Math.exp(-t * 3.2) * 0.8 * cut + Math.sin(TAU * (70 - t * 30) * t) * Math.exp(-t * 14) * 0.7;
      }
      for (const [d, g] of [[0.23, 0.38], [0.51, 0.22], [0.9, 0.12]]) { const o = Math.floor(d * sr); for (let i = b.length - 1; i >= o; i--) b[i] += b[i - o] * g; }
      return b;
    },
    sfx_explosion_distant(sr) {
      const b = new Float32Array(sr * 3), r = rng(31), lp = lowpass(180, sr);
      for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = lp(r() * 2 - 1) * 4 * Math.min(1, t / 0.03) * Math.exp(-t * 1.6) + Math.sin(TAU * 42 * t) * Math.exp(-t * 2.4) * 0.6; }
      return b;
    },
    sfx_truck_engine_distant(sr) {
      const b = new Float32Array(sr * 2.4), lp = lowpass(320, sr), r = rng(41);
      for (let i = 0; i < b.length; i++) {
        const t = i / sr, wob = 1 + 0.18 * Math.sin(TAU * 9 * t), saw = ((t * 52 * wob) % 1) * 2 - 1;
        b[i] = lp(saw * 0.8 + (r() * 2 - 1) * 0.3) * Math.min(1, t / 0.4) * Math.min(1, (2.4 - t) / 0.6);
      }
      return b;
    }
  };

  /* ---------------------------- ambience ---------------------------- */
  function windBed(sr, seconds, seed, cutoff, gust) {
    const lp = lowpass(cutoff, sr), lp2 = lowpass(cutoff * 0.4, sr);
    return noiseBuf(sr, seconds, seed, (x, t) => (lp(x) * 0.7 + lp2(x) * 0.9) * (0.55 + gust * Math.sin(TAU * 0.19 * t) * Math.sin(TAU * 0.07 * t + 1)));
  }
  function sprinkle(buf, sr, seed, count, fn) { const r = rng(seed); for (let i = 0; i < count; i++) fn(Math.floor(r() * (buf.length - sr * 1.5)) / sr, r); }

  const ambiences = {
    amb_village_day(sr) {
      const b = windBed(sr, 10, 101, 700, 0.4);
      sprinkle(b, sr, 102, 4, (t, r) => { const f = 2200 + r() * 1200; for (let k = 0; k < 3; k++) addTone(b, t + k * 0.11, 0.09, f, 0.05, { sr, decay: 12, glide: 0.35 }); });
      return makeLoop(b, sr);
    },
    amb_marcapomacocha(sr) {
      const b = windBed(sr, 10, 111, 1100, 0.7);
      sprinkle(b, sr, 112, 1, (t) => { addTone(b, t, 1.8, 392, 0.025, { sr, decay: 1.8, harmonics: [1, 0.2] }); });
      return makeLoop(b, sr);
    },
    amb_night(sr) {
      const b = windBed(sr, 10, 121, 450, 0.5);
      for (let i = 0; i < b.length; i++) { const t = i / sr, pulse = Math.max(0, Math.sin(TAU * 7 * t)) * (0.5 + 0.5 * Math.sin(TAU * 0.35 * t)); b[i] += Math.sin(TAU * 4300 * t + Math.sin(TAU * 60 * t) * 2) * pulse * 0.025; }
      return makeLoop(b, sr);
    },
    amb_house_interior(sr) {
      const b = noiseBuf(sr, 8, 131, (() => { const lp = lowpass(220, sr); return x => lp(x) * 0.5; })());
      for (let i = 0; i < b.length; i++) b[i] += Math.sin(TAU * 60 * i / sr) * 0.02;
      sprinkle(b, sr, 132, 1, (t) => addTone(b, t, 0.4, 150, 0.06, { sr, decay: 6, glide: -0.3, harmonics: [1, 0.5, 0.3] }));
      return makeLoop(b, sr);
    },
    amb_burning_house(sr) {
      const lp = lowpass(520, sr), r = rng(141), b = noiseBuf(sr, 8, 142, x => lp(x) * 1.3);
      for (let i = 0; i < 160; i++) { const o = Math.floor(r() * (b.length - 300)), len = 40 + Math.floor(r() * 200), g = 0.3 + r() * 0.6; for (let k = 0; k < len; k++) b[o + k] += (r() * 2 - 1) * g * Math.exp(-k / (len * 0.25)); }
      return makeLoop(b, sr);
    },
    amb_bus(sr) {
      const lp = lowpass(260, sr), lp2 = lowpass(1400, sr), r = rng(151), n = Math.floor(sr * 6), b = new Float32Array(n);
      for (let i = 0; i < n; i++) { const t = i / sr; b[i] = lp(((t * 46 * (1 + 0.04 * Math.sin(TAU * 0.5 * t))) % 1) * 2 - 1) * 0.9 + lp2(r() * 2 - 1) * 0.25 + Math.sin(TAU * 6 * t) * 0.03; }
      return makeLoop(b, sr, 0.4);
    },
    amb_lima_room(sr) {
      const lp = lowpass(300, sr), b = noiseBuf(sr, 10, 161, x => lp(x) * 0.6);
      for (let i = 0; i < b.length; i++) b[i] += Math.sin(TAU * 50 * i / sr) * 0.02;
      sprinkle(b, sr, 162, 2, (t) => addTone(b, t, 0.9, 520, 0.015, { sr, decay: 4, glide: -0.2 }));
      return makeLoop(b, sr);
    }
  };

  /* ------------------------------ music ------------------------------ */
  // Slow generative Andean-flavoured loops: drone + pentatonic pan-flute phrases.
  function musicLoop(sr, o) {
    const seconds = o.bars * o.beats * 60 / o.bpm, n = Math.floor(seconds * sr), b = new Float32Array(n), beat = 60 / o.bpm;
    const r = rng(o.seed);
    // Drone + soft fifth, swelling once per loop.
    const droneLp = lowpass(500, sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr, swell = 0.65 + 0.35 * Math.sin(TAU * t / seconds * 2);
      b[i] += droneLp(Math.sin(TAU * midi(o.root - 24) * t) + 0.5 * Math.sin(TAU * midi(o.root - 17) * t) + 0.3 * Math.sin(TAU * midi(o.root - 12) * t)) * 0.09 * swell;
    }
    // Pad chords every two bars.
    const chords = o.chords;
    for (let c = 0; c < chords.length; c++) {
      const start = c * seconds / chords.length;
      chords[c].forEach(semi => addTone(b, start, seconds / chords.length + 1.2, midi(o.root + semi), 0.05, { sr, wrap: true, attack: 1.2, decay: 0.25, harmonics: [1, 0.2] }));
    }
    // Melody on the scale, wandering with a bias to stay near the previous note.
    let idx = Math.floor(o.scale.length / 2);
    for (let step = 0; step < o.bars * o.beats * 2; step++) {
      if (r() < o.rest) continue;
      idx = Math.max(0, Math.min(o.scale.length - 1, idx + Math.floor(r() * 5) - 2));
      const len = (r() < 0.35 ? 3 : 1.5) * beat * 0.5 * (o.bpm < 60 ? 2 : 1.4);
      addTone(b, step * beat / 2, len, midi(o.root + 12 + o.scale[idx]), o.melody, { sr, wrap: true, attack: 0.07, decay: 1.4, vibrato: 0.006, breath: 0.03, harmonics: [1, 0.12] });
    }
    return b;
  }
  const A_MINOR_PENT = [0, 3, 5, 7, 10, 12, 15], C_MAJOR_PENT = [0, 2, 4, 7, 9, 12, 14];

  const music = {
    music_menu(sr) { return musicLoop(sr, { seed: 201, root: 57, bpm: 52, bars: 8, beats: 4, scale: A_MINOR_PENT, chords: [[0, 7, 12], [-2, 5, 10], [0, 7, 12], [-4, 3, 8]], melody: 0.16, rest: 0.45 }); },
    music_village_day(sr) { return musicLoop(sr, { seed: 211, root: 60, bpm: 66, bars: 8, beats: 4, scale: C_MAJOR_PENT, chords: [[0, 7, 12], [-3, 4, 9], [-5, 2, 7], [0, 7, 12]], melody: 0.15, rest: 0.4 }); },
    music_ending_lima(sr) { return musicLoop(sr, { seed: 221, root: 62, bpm: 56, bars: 8, beats: 4, scale: C_MAJOR_PENT, chords: [[0, 7, 12], [5, 12, 16], [-3, 4, 9], [0, 7, 12]], melody: 0.17, rest: 0.35 }); },
    music_ending_cusco(sr) { return musicLoop(sr, { seed: 231, root: 55, bpm: 48, bars: 8, beats: 4, scale: A_MINOR_PENT, chords: [[0, 7, 12], [-4, 3, 8], [-2, 5, 10], [0, 7, 12]], melody: 0.16, rest: 0.5 }); },
    music_escape(sr) {
      // 65 BPM (matches AudioManager's beat alignment): heartbeat thumps + tense tremolo.
      const beat = 60 / 65, n = Math.floor(sr * beat * 8), b = new Float32Array(n), r = rng(241), lp = lowpass(700, sr);
      for (let k = 0; k < 8; k++) {
        const s = Math.floor(k * beat * sr);
        for (let i = 0; i < sr * 0.35 && s + i < n; i++) { const t = i / sr; b[s + i] += Math.sin(TAU * (62 - 18 * t) * t) * Math.exp(-t * 14) * 0.9; }
        const s2 = s + Math.floor(beat * 0.25 * sr);
        for (let i = 0; i < sr * 0.25 && s2 + i < n; i++) { const t = i / sr; b[s2 + i] += Math.sin(TAU * 54 * t) * Math.exp(-t * 18) * 0.5; }
      }
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        b[i] += lp(Math.sin(TAU * midi(45) * t) * 0.4 + Math.sin(TAU * midi(46) * t) * 0.3) * 0.25 * (0.6 + 0.4 * Math.sin(TAU * 4.33 * t));
        b[i] += (Math.sin(TAU * midi(81) * t) * Math.max(0, Math.sin(TAU * 2.17 * t)) * 0.02) + (r() * 2 - 1) * 0.004;
      }
      return b;
    }
  };

  /**
   * Returns { data: Float32Array (mono), sampleRate } for a catalogued sound name, or null if unknown.
   * Music is rendered at a low sample rate: it is mellow and low-passed anyway, and this keeps the
   * one-off synthesis cost (and any main-thread hitch) small. AudioBuffers resample on playback.
   */
  function generate(name, sampleRate) {
    const gun = /^sfx_gunshot_distant_0(\d)$/.exec(name);
    if (music[name]) { const sr = 16000, data = music[name](sr); normalize(data, 0.55); return { data, sampleRate: sr }; }
    if (ambiences[name]) { const data = ambiences[name](sampleRate); normalize(data, 0.5); return { data, sampleRate }; }
    let data = null;
    if (gun) data = oneShots.sfx_gunshot(sampleRate, 300 + Number(gun[1]) * 17);
    else if (oneShots[name]) data = oneShots[name](sampleRate);
    if (!data) return null;
    normalize(data, 0.8);
    fadeEdges(data, sampleRate);
    return { data, sampleRate };
  }

  global.WildflowerSynth = { generate, has: name => Boolean(/^sfx_gunshot_distant_0\d$/.test(name) || oneShots[name] || ambiences[name] || music[name]) };
})(window);
