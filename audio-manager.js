/* Audio layer for Wildflower.
 * Sounds come from assets/audio/* when those files exist; otherwise they are synthesised by
 * synth-audio.js (WildflowerSynth) so the game is never silent. Volume/mute settings persist
 * in localStorage. */
(function (global) {
  'use strict';

  const catalog = {
    music_menu: 'assets/audio/music/music_menu.ogg',
    music_village_day: 'assets/audio/music/music_village_day.ogg',
    music_escape: 'assets/audio/music/music_escape.ogg',
    music_ending_lima: 'assets/audio/music/music_ending_lima.ogg',
    music_ending_cusco: 'assets/audio/music/music_ending_cusco.ogg',
    amb_village_day: 'assets/audio/ambience/amb_village_day.ogg',
    amb_night: 'assets/audio/ambience/amb_night.ogg',
    amb_house_interior: 'assets/audio/ambience/amb_house_interior.ogg',
    amb_burning_house: 'assets/audio/ambience/amb_burning_house.ogg',
    amb_bus: 'assets/audio/ambience/amb_bus.ogg',
    amb_marcapomacocha: 'assets/audio/ambience/amb_marcapomacocha.ogg',
    amb_lima_room: 'assets/audio/ambience/amb_lima_room.ogg',
    sfx_flower_pickup: 'assets/audio/sfx/sfx_flower_pickup.wav',
    sfx_clue_pickup: 'assets/audio/sfx/sfx_clue_pickup.wav',
    sfx_notebook_add: 'assets/audio/sfx/sfx_notebook_add.wav',
    sfx_item_pickup: 'assets/audio/sfx/sfx_item_pickup.wav',
    sfx_dialogue_blip: 'assets/audio/sfx/sfx_dialogue_blip.wav',
    sfx_footstep_dirt: 'assets/audio/sfx/sfx_footstep_dirt.wav',
    sfx_footstep_wood: 'assets/audio/sfx/sfx_footstep_wood.wav',
    sfx_gunshot_distant_01: 'assets/audio/sfx/sfx_gunshot_distant_01.ogg',
    sfx_gunshot_distant_02: 'assets/audio/sfx/sfx_gunshot_distant_02.ogg',
    sfx_gunshot_distant_03: 'assets/audio/sfx/sfx_gunshot_distant_03.ogg',
    sfx_explosion_distant: 'assets/audio/sfx/sfx_explosion_distant.ogg',
    sfx_truck_engine_distant: 'assets/audio/sfx/sfx_truck_engine_distant.ogg',
    ui_confirm: 'assets/audio/ui/ui_confirm.wav',
    ui_cancel: 'assets/audio/ui/ui_cancel.wav',
    ui_menu_move: 'assets/audio/ui/ui_menu_move.wav'
  };

  const config = { quickFade: 0.5, dayFade: 2, dangerFade: 1, dangerReturnFade: 3, master: 0.7, music: 0.45, ambience: 0.72, sfx: 0.8 };
  let context = null, masterGain = null, musicBus = null, ambienceBus = null, sfxBus = null;
  let musicNode = null, ambienceNode = null, escapeLayer = null, sceneStartTime = 0;
  let musicRequest = 0, ambienceRequest = 0, musicPendingName = null, ambiencePendingName = null, musicStoppedByCommand = false, lastMoodLow = null;
  let currentScene = null, unlocked = false, muted = false, mood = 100, dangerActive = false;
  const bufferCache = new Map();
  const silentBuffer = () => context.createBuffer(1, context.sampleRate, context.sampleRate);
  const SETTINGS_KEY = 'wildflower-settings-v1';
  const listeners = new Set();
  // Browsers block fetch() on file:// pages, and after three failed loads we assume no audio pack is installed and stop probing the network.
  let fileFailures = 0, fileSuccesses = 0;
  const filesLikelyMissing = () => global.location.protocol === 'file:' || (fileSuccesses === 0 && fileFailures >= 3);

  function loadSettings() {
    try {
      const saved = JSON.parse(global.localStorage.getItem(SETTINGS_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return;
      ['master', 'music', 'ambience', 'sfx'].forEach(key => { if (Number.isFinite(saved[key])) config[key] = Math.max(0, Math.min(1, saved[key])); });
      muted = Boolean(saved.muted);
    } catch (error) { /* Settings are optional. */ }
  }
  function saveSettings() {
    try { global.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ master: config.master, music: config.music, ambience: config.ambience, sfx: config.sfx, muted })); } catch (error) { /* Storage is optional. */ }
    listeners.forEach(fn => { try { fn(getSettings()); } catch (error) { /* ignore listener errors */ } });
  }
  function getSettings() { return { master: config.master, music: config.music, ambience: config.ambience, sfx: config.sfx, muted }; }
  function onSettingsChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  loadSettings();

  function ensureContext() {
    if (context) return true;
    const AudioContextClass = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextClass) { console.warn('[AudioManager] Web Audio is unavailable; game continues silently.'); return false; }
    try {
      context = new AudioContextClass();
      masterGain = context.createGain(); musicBus = context.createGain(); ambienceBus = context.createGain(); sfxBus = context.createGain();
      const musicFilter = context.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 20000;
      const ambienceFilter = context.createBiquadFilter(); ambienceFilter.type = 'lowpass'; ambienceFilter.frequency.value = 20000;
      musicBus.connect(musicFilter).connect(masterGain);
      ambienceBus.connect(ambienceFilter).connect(masterGain);
      sfxBus.connect(masterGain); masterGain.connect(context.destination);
      ensureContext.filters = { musicFilter, ambienceFilter };
      applyVolumes(0);
      return true;
    } catch (error) { console.warn('[AudioManager] Could not initialize audio; game continues silently.', error); return false; }
  }

  async function unlock() {
    if (!ensureContext()) return;
    try { await context.resume(); unlocked = true; } catch (error) { console.warn('[AudioManager] Audio unlock was blocked; game continues silently.', error); }
  }

  async function loadBuffer(name) {
    if (!ensureContext()) return null;
    if (bufferCache.has(name)) return bufferCache.get(name);
    const path = catalog[name];
    if (!path) { console.warn(`[AudioManager] Unknown sound "${name}".`); return silentBuffer(); }
    const synthesise = () => new Promise(resolve => {
      // Defer so a heavier loop (music) never blocks the frame that asked for it.
      setTimeout(() => {
        try {
          const made = global.WildflowerSynth && global.WildflowerSynth.generate(name, context.sampleRate);
          if (!made) return resolve(silentBuffer());
          const buffer = context.createBuffer(1, made.data.length, made.sampleRate);
          buffer.copyToChannel(made.data, 0);
          resolve(buffer);
        } catch (error) { console.warn(`[AudioManager] Could not synthesise "${name}".`, error); resolve(silentBuffer()); }
      }, 0);
    });
    const pending = (filesLikelyMissing() ? Promise.reject(new Error('audio pack not installed')) : fetch(path).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    }).then(data => context.decodeAudioData(data)).then(buffer => { fileSuccesses++; return buffer; }))
      .catch(error => {
        fileFailures++;
        if (fileFailures <= 1) console.info(`[AudioManager] No audio file for "${name}" (${error.message}); using synthesised sound.`);
        return synthesise();
      });
    bufferCache.set(name, pending);
    return pending;
  }

  function ramp(param, value, seconds) {
    const now = context.currentTime;
    param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); param.linearRampToValueAtTime(value, now + Math.max(0, seconds));
  }

  function makeLoop(buffer, bus, name, fadeIn, startAt = context.currentTime) {
    const source = context.createBufferSource(), gain = context.createGain();
    const filter = bus === musicBus ? context.createBiquadFilter() : null;
    source.buffer = buffer; source.loop = true; gain.gain.setValueAtTime(0, startAt);
    if (filter) { filter.type = 'lowpass'; filter.frequency.setValueAtTime(mood < 30 ? 2600 : 20000, startAt); source.connect(filter).connect(gain).connect(bus); }
    else source.connect(gain).connect(bus);
    source.start(startAt); gain.gain.linearRampToValueAtTime(1, startAt + Math.max(0, fadeIn));
    return { source, gain, filter, name };
  }

  function fadeNode(node, fadeOut) {
    if (!node) return;
    ramp(node.gain.gain, 0, fadeOut);
    try { node.source.stop(context.currentTime + Math.max(0.02, fadeOut) + 0.03); } catch (_) { /* already stopped */ }
  }

  async function playMusic(name, options = {}) {
    if (!ensureContext() || !unlocked) return;
    musicStoppedByCommand = false;
    const requestId = ++musicRequest;
    musicPendingName = name;
    const fadeIn = options.fadeIn ?? config.quickFade;
    const buffer = await loadBuffer(name);
    if (!unlocked || requestId !== musicRequest) return;
    musicPendingName = null;
    const old = musicNode;
    const next = makeLoop(buffer, musicBus, name, fadeIn);
    musicNode = next; sceneStartTime = context.currentTime;
    if (old) fadeNode(old, fadeIn);
    applyMood();
  }

  async function playAmbience(name, options = {}) {
    if (!ensureContext() || !unlocked) return;
    const requestId = ++ambienceRequest;
    ambiencePendingName = name;
    const fadeIn = options.fadeIn ?? config.quickFade;
    const buffer = await loadBuffer(name);
    if (!unlocked || requestId !== ambienceRequest) return;
    ambiencePendingName = null;
    const old = ambienceNode;
    ambienceNode = makeLoop(buffer, ambienceBus, name, fadeIn);
    if (old) fadeNode(old, fadeIn);
    applyMood();
  }

  function stopMusic(options = {}) {
    if (!context) return;
    musicStoppedByCommand = true;
    musicRequest++; musicPendingName = null;
    const fadeOut = options.fadeOut ?? config.quickFade;
    fadeNode(musicNode, fadeOut); musicNode = null;
  }

  function stopAmbience(options = {}) {
    if (!context) return;
    const fadeOut = options.fadeOut ?? config.quickFade;
    fadeNode(ambienceNode, fadeOut); ambienceNode = null;
  }

  async function playSfx(name, options = {}) {
    if (!ensureContext() || !unlocked) return;
    const buffer = await loadBuffer(name);
    if (!unlocked) return;
    const source = context.createBufferSource(), gain = context.createGain(), filter = context.createBiquadFilter();
    const distantEvent = /gunshot|explosion|truck_engine/.test(name);
    const distance = Math.max(distantEvent ? 0.86 : 0, Math.min(1, options.distance || 0));
    const variation = Math.max(0, Math.min(0.5, options.pitchVariation || 0));
    source.buffer = buffer; source.playbackRate.value = 1 + (Math.random() * 2 - 1) * variation;
    filter.type = 'lowpass'; filter.frequency.value = 20000 - distance * 18300;
    gain.gain.value = Math.max(0, Math.min(1, options.volume ?? 1)) * (1 - distance * 0.78);
    source.connect(filter).connect(gain).connect(sfxBus); source.start();
  }

  function applyVolumes(seconds = 0.08) {
    if (!context) return;
    const now = context.currentTime, target = value => muted ? 0 : value;
    ramp(masterGain.gain, target(config.master), seconds);
    ramp(musicBus.gain, config.music, seconds); ramp(ambienceBus.gain, config.ambience * (mood < 30 ? 0.82 : 1), seconds); ramp(sfxBus.gain, config.sfx, seconds);
  }

  const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
  function setMasterVolume(value) { config.master = clamp01(value); applyVolumes(); saveSettings(); }
  function setMusicVolume(value) { config.music = clamp01(value); applyVolumes(); saveSettings(); }
  function setAmbienceVolume(value) { config.ambience = clamp01(value); applyVolumes(); saveSettings(); }
  function setSfxVolume(value) { config.sfx = clamp01(value); applyVolumes(); saveSettings(); }
  function toggleMute() { muted = !muted; applyVolumes(0.1); saveSettings(); return muted; }
  function isMuted() { return muted; }

  function setMood(value) {
    mood = Math.max(0, Math.min(100, Number(value)));
    applyMood();
  }

  function applyMood() {
    if (!context || !ensureContext.filters) return;
    const low = mood < 30;
    if (lastMoodLow === low) return;
    lastMoodLow = low;
    const now = context.currentTime;
    ensureContext.filters.musicFilter.frequency.setTargetAtTime(low ? 2800 : 20000, now, 0.35);
    ensureContext.filters.ambienceFilter.frequency.setTargetAtTime(low ? 4200 : 20000, now, 0.35);
  }

  async function startEscapeLayer() {
    if (!ensureContext() || !unlocked || escapeLayer) return;
    const buffer = await loadBuffer('music_escape');
    if (!unlocked || escapeLayer) return;
    const beatSeconds = 60 / 65;
    const now = context.currentTime;
    const elapsed = Math.max(0, now - sceneStartTime);
    const toBeat = beatSeconds - (elapsed % beatSeconds);
    const startAt = now + toBeat;
    escapeLayer = makeLoop(buffer, musicBus, 'music_escape', config.quickFade, startAt);
  }

  function stopEscapeLayer() { if (!escapeLayer) return; fadeNode(escapeLayer, config.quickFade); escapeLayer = null; }

  function sceneFor(map, day, time, isBurning, endingRoute) {
    if (map === 'final_room' && endingRoute) return { music: endingRoute === 'lima' ? 'music_ending_lima' : 'music_ending_cusco', ambience: 'amb_lima_room' };
    const night = time === 'night';
    const ambience = map === 'bus' ? 'amb_bus'
      : map === 'house' || map === 'neighborHome' ? 'amb_house_interior'
        : map === 'marcapomacocha' || map === 'pasture' ? (night ? 'amb_night' : 'amb_marcapomacocha')
          : isBurning ? 'amb_burning_house'
            : night ? 'amb_night' : 'amb_village_day';
    return { music: 'music_village_day', ambience };
  }

  function syncScene(map, day, time, sanity, isBurning = false, endingRoute = null) {
    setMood(sanity);
    const next = sceneFor(map, day, time, isBurning, endingRoute);
    if (!unlocked) { currentScene = { ...next, map, day, time }; return; }
    const changedMap = !currentScene || currentScene.map !== map || currentScene.time !== time;
    const changedDay = !currentScene || currentScene.day !== day;
    const duration = changedDay ? config.dayFade : config.quickFade;
    const musicSceneChanged = !currentScene || currentScene.music !== next.music || changedDay;
    if (musicSceneChanged || (!musicNode && musicPendingName !== next.music && !musicStoppedByCommand)) playMusic(next.music, { fadeIn: duration });
    if (!currentScene || currentScene.ambience !== next.ambience || changedMap || changedDay || (!ambienceNode && ambiencePendingName !== next.ambience)) playAmbience(next.ambience, { fadeIn: duration });
    currentScene = { ...next, map, day, time };
  }

  function beginDanger() {
    if (!context || !unlocked || dangerActive) return;
    dangerActive = true;
    if (musicNode) ramp(musicNode.gain.gain, 0, config.dangerFade);
    if (escapeLayer) ramp(escapeLayer.gain.gain, 0, config.dangerFade);
    if (ambienceNode) ramp(ambienceNode.gain.gain, 1, config.dangerFade);
  }
  function endDanger() {
    if (!context || !unlocked || !dangerActive) return;
    dangerActive = false;
    if (musicNode) ramp(musicNode.gain.gain, 1, config.dangerReturnFade);
    if (escapeLayer) ramp(escapeLayer.gain.gain, 1, config.dangerReturnFade);
  }

  function initDebugPanel(panel) {
    if (!panel) return;
    const grid = panel.querySelector('[data-audio-tests]');
    Object.keys(catalog).forEach(name => {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = name;
      button.addEventListener('click', () => {
        if (name.startsWith('music_')) playMusic(name, { fadeIn: 0.2 });
        else if (name.startsWith('amb_')) playAmbience(name, { fadeIn: 0.2 });
        else playSfx(name, { distance: name.includes('distant') ? 0.85 : 0, pitchVariation: name === 'sfx_dialogue_blip' ? 0.08 : 0 });
      }); grid.append(button);
    });
    panel.querySelectorAll('[data-audio-volume]').forEach(slider => { slider.value = config[slider.dataset.audioVolume] ?? slider.value; });
    const muteButton = panel.querySelector('[data-audio-mute]');
    if (muteButton) muteButton.textContent = muted ? 'Unmute' : 'Mute';
    onSettingsChange(settings => {
      panel.querySelectorAll('[data-audio-volume]').forEach(slider => { slider.value = settings[slider.dataset.audioVolume]; });
      if (muteButton) muteButton.textContent = settings.muted ? 'Unmute' : 'Mute';
    });
    panel.querySelectorAll('[data-audio-volume]').forEach(slider => slider.addEventListener('input', () => {
      const setters = { master: setMasterVolume, music: setMusicVolume, ambience: setAmbienceVolume, sfx: setSfxVolume };
      setters[slider.dataset.audioVolume]?.(slider.value);
    }));
    panel.querySelector('[data-audio-mute]')?.addEventListener('click', event => {
      event.currentTarget.textContent = toggleMute() ? 'Unmute' : 'Mute';
    });
  }

  const AudioManager = { catalog, config, getSettings, onSettingsChange, isMuted, unlock, playMusic, stopMusic, playAmbience, stopAmbience, playSfx, setMasterVolume, setMusicVolume, setAmbienceVolume, setSfxVolume, toggleMute, setMood, syncScene, startEscapeLayer, stopEscapeLayer, beginDanger, endDanger, initDebugPanel };
  global.AudioManager = AudioManager;

  // Do not burn audio (or battery) while the tab is hidden.
  global.document.addEventListener('visibilitychange', () => {
    if (!context || !unlocked) return;
    if (global.document.hidden) context.suspend().catch(() => {});
    else context.resume().catch(() => {});
  });
})(window);
