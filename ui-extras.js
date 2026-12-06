/* Wildflower UI extras: pause menu, confirm dialog, keyboard shortcuts, sound toggle,
 * on-screen touch controls and persistent progress ("endings discovered", bests).
 * Loaded after game.js, whose top-level bindings (gameState, player, keysDown, ...) it uses. */
(function (global) {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const isButton = element => element && element.tagName === 'BUTTON';

  /* ------------------------------ progress ------------------------------ */
  const PROGRESS_KEY = 'wildflower-progress-v1';
  const progressDefaults = { completions: 0, endings: { lima: false, cusco: false }, bestSanity: 0, bestClues: 0 };

  function readProgress() {
    try {
      const saved = JSON.parse(global.localStorage.getItem(PROGRESS_KEY) || 'null');
      if (saved && typeof saved === 'object') return { ...progressDefaults, ...saved, endings: { ...progressDefaults.endings, ...(saved.endings || {}) } };
    } catch (error) { /* Storage is optional. */ }
    return { ...progressDefaults, endings: { ...progressDefaults.endings } };
  }
  function writeProgress(progress) {
    try { global.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (error) { /* Storage is optional. */ }
  }
  function endingCount(progress) { return Number(progress.endings.lima) + Number(progress.endings.cusco); }

  function recordEnding({ route, clues, sanity }) {
    const before = readProgress(), after = readProgress();
    after.completions += 1;
    if (route === 'lima' || route === 'cusco') after.endings[route] = true;
    after.bestSanity = Math.max(after.bestSanity, sanity);
    after.bestClues = Math.max(after.bestClues, clues);
    writeProgress(after);
    $('#summary-endings').textContent = `${endingCount(after)} / 2`;
    $('#summary-best').textContent = `${after.bestSanity}%`;
    const notes = [];
    if (route && !before.endings[route]) notes.push('New ending discovered!');
    if (before.completions > 0 && sanity > before.bestSanity) notes.push('A new best final sanity.');
    if (endingCount(after) < 2) notes.push(`There is another road: try for the ${route === 'lima' ? 'Cusco' : 'Lima'} ending next time.`);
    $('#summary-note').textContent = notes.join(' ');
    return after;
  }
  global.WildflowerProgress = { read: readProgress, recordEnding };

  function renderTitleProgress() {
    const progress = readProgress(), element = $('#title-progress');
    if (!element) return;
    if (!progress.completions) { element.hidden = true; return; }
    element.hidden = false;
    element.textContent = `Endings discovered: Lima ${progress.endings.lima ? '✓' : '·'}  Cusco ${progress.endings.cusco ? '✓' : '·'}  —  Journeys completed: ${progress.completions}  —  Best final sanity: ${progress.bestSanity}%`;
  }

  /* ------------------------------ confirm ------------------------------ */
  let pendingConfirm = null;
  global.askConfirm = function askConfirm(title, message, okLabel, onOk) {
    pendingConfirm = onOk;
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;
    $('#confirm-ok').textContent = okLabel || 'OK';
    confirmOverlay.hidden = false;
    keysDown.clear();
    $('#confirm-cancel').focus();
  };
  function resolveConfirm(accepted) {
    if (confirmOverlay.hidden) return;
    confirmOverlay.hidden = true;
    const callback = pendingConfirm; pendingConfirm = null;
    if (accepted && callback) callback();
  }
  $('#confirm-ok').addEventListener('click', () => resolveConfirm(true));
  $('#confirm-cancel').addEventListener('click', () => resolveConfirm(false));

  /* ------------------------------ sound ------------------------------ */
  function refreshSoundUi() {
    const muted = AudioManager.isMuted(), settings = AudioManager.getSettings();
    const button = $('#sound-button');
    button.textContent = muted ? '🔇' : '🔊';
    button.setAttribute('aria-pressed', String(muted));
    button.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    $('#pause-sound').textContent = `Sound: ${muted ? 'Off' : 'On'}`;
    $('#pause-master').value = settings.master; $('#pause-music').value = settings.music; $('#pause-sfx').value = settings.sfx;
  }
  function toggleSound() {
    AudioManager.unlock();
    AudioManager.toggleMute();
    if (!AudioManager.isMuted()) AudioManager.playSfx('ui_confirm', { volume: 0.4 });
  }
  AudioManager.onSettingsChange(refreshSoundUi);
  $('#sound-button').addEventListener('click', toggleSound);
  $('#pause-sound').addEventListener('click', toggleSound);
  $('#pause-master').addEventListener('input', event => AudioManager.setMasterVolume(event.target.value));
  $('#pause-music').addEventListener('input', event => AudioManager.setMusicVolume(event.target.value));
  $('#pause-sfx').addEventListener('input', event => AudioManager.setSfxVolume(event.target.value));
  $('#pause-sfx').addEventListener('change', () => AudioManager.playSfx('sfx_item_pickup', { volume: 0.5 }));

  /* ------------------------------ pause ------------------------------ */
  function canPause() {
    return introState.phase === 'playing' && endingRuntime.phase === 'idle' && !choiceOverlayOpen();
  }
  global.openPauseMenu = function openPauseMenu() {
    if (!canPause()) return;
    setInventoryOpen(false);
    keysDown.clear();
    runtime.paused = true;
    pauseMenu.hidden = false;
    $('#pause-info').textContent = `Day ${gameState.day} · ${maps[gameState.currentMap].location}. Your progress is saved automatically at the start of every day.`;
    $('#pause-restart').disabled = !readDailySnapshot();
    refreshSoundUi();
    $('#pause-resume').focus();
  };
  function closePauseMenu() {
    runtime.paused = false;
    pauseMenu.hidden = true;
    keysDown.clear();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  $('#menu-button').addEventListener('click', () => (runtime.paused ? closePauseMenu() : global.openPauseMenu()));
  $('#pause-resume').addEventListener('click', closePauseMenu);
  $('#pause-restart').addEventListener('click', () => {
    const snapshot = readDailySnapshot();
    if (!snapshot) return;
    askConfirm('Restart this day?', `Return to the start of Day ${snapshot.gameState.day}. Anything you did since then will be lost.`, 'Restart Day', () => { closePauseMenu(); restoreDailySave(); });
  });
  $('#pause-quit').addEventListener('click', () => {
    askConfirm('Quit to title?', 'Your daily checkpoint is kept, so you can continue from the title screen. Today\'s unsaved progress is lost.', 'Quit to Title', () => global.location.reload());
  });
  // Switching tabs or apps pauses the game instead of letting hazards run unattended.
  document.addEventListener('visibilitychange', () => { if (document.hidden && canPause()) global.openPauseMenu(); });

  /* --------------------------- keyboard shortcuts --------------------------- */
  const isSpace = event => event.code === 'Space' || event.key === ' ';
  // Space's default action is suppressed by game.js, so activate focused buttons ourselves in menus.
  function activateFocusedButton(event) {
    if (isSpace(event) && !event.repeat && isButton(event.target)) { event.target.click(); return true; }
    return false;
  }

  global.handleGlobalShortcut = function handleGlobalShortcut(event, key) {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    if (!confirmOverlay.hidden) {
      if (key === 'Escape') { resolveConfirm(false); return true; }
      activateFocusedButton(event);
      return true;
    }
    if (runtime.paused || !pauseMenu.hidden) {
      if ((key === 'Escape' || key === 'p') && !event.repeat) { closePauseMenu(); return true; }
      if (key === 'm' && !event.repeat && !typing) { toggleSound(); return true; }
      activateFocusedButton(event);
      return true;
    }
    if (key === 'm' && !event.repeat && !typing) { toggleSound(); return true; }
    if (introState.phase === 'title') return activateFocusedButton(event);
    if (typing || introState.phase !== 'playing' || endingRuntime.phase !== 'idle' || choiceOverlayOpen()) return false;
    if (event.repeat) return false;
    if (key === 'p') { global.openPauseMenu(); return true; }
    if (key === 'i') { AudioManager.playSfx('ui_menu_move', { volume: 0.35 }); setInventoryView('items'); setInventoryOpen(inventoryPanel.hidden); return true; }
    if (key === 'j') {
      AudioManager.playSfx('ui_menu_move', { volume: 0.35 });
      const journalShowing = !inventoryPanel.hidden && !$('#journal-view').hidden;
      if (journalShowing) setInventoryOpen(false); else { setInventoryView('journal'); if (inventoryPanel.hidden) setInventoryOpen(true); }
      return true;
    }
    return false;
  };

  /* ------------------------------ touch controls ------------------------------ */
  const touchControls = $('#touch-controls'), stick = $('#touch-stick'), knob = $('#touch-knob'), actionButton = $('#touch-action');
  const touchKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  let stickPointer = null, stickVector = { x: 0, y: 0 }, stickTimer = null;

  function enableTouchControls() {
    if (!touchControls.hidden) return;
    touchControls.hidden = false;
    document.body.classList.add('has-touch');
  }
  function applyStick() {
    const { x, y } = stickVector, magnitude = Math.hypot(x, y), active = magnitude > 0.28;
    const wants = {
      ArrowLeft: active && x / magnitude < -0.38, ArrowRight: active && x / magnitude > 0.38,
      ArrowUp: active && y / magnitude < -0.38, ArrowDown: active && y / magnitude > 0.38
    };
    touchKeys.forEach(name => { if (wants[name]) keysDown.add(name); else keysDown.delete(name); });
  }
  function updateStick(event) {
    const rect = stick.getBoundingClientRect(), radius = rect.width / 2;
    let dx = event.clientX - (rect.left + radius), dy = event.clientY - (rect.top + radius);
    const distance = Math.hypot(dx, dy), limit = radius * 0.62;
    if (distance > radius) { dx = dx / distance * radius; dy = dy / distance * radius; }
    stickVector = { x: dx / radius, y: dy / radius };
    const shown = Math.min(distance, limit), scale = distance ? shown / distance : 0;
    knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    applyStick();
  }
  function releaseStick() {
    stickPointer = null; stickVector = { x: 0, y: 0 };
    knob.style.transform = '';
    touchKeys.forEach(name => keysDown.delete(name));
    clearInterval(stickTimer); stickTimer = null;
  }
  stick.addEventListener('pointerdown', event => {
    event.preventDefault();
    enableTouchControls();
    stickPointer = event.pointerId;
    try { stick.setPointerCapture(event.pointerId); } catch (error) { /* not capturable */ }
    updateStick(event);
    // game.js clears held keys whenever an overlay opens; re-assert the stick while the finger is down.
    clearInterval(stickTimer); stickTimer = setInterval(applyStick, 60);
  });
  stick.addEventListener('pointermove', event => { if (event.pointerId === stickPointer) updateStick(event); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => stick.addEventListener(type, event => { if (event.pointerId === stickPointer) releaseStick(); }));

  function touchAction() {
    if (!confirmOverlay.hidden || runtime.paused) return;
    if (cookingRuntime.active) { registerCookingTiming(); return; }
    if (introState.phase !== 'playing' || endingRuntime.phase !== 'idle') return;
    if (!dialogue.hidden) { advanceDialogue(); return; }
    if (!gameplayBlocked()) interact();
  }
  actionButton.addEventListener('pointerdown', event => { event.preventDefault(); enableTouchControls(); touchAction(); });
  actionButton.addEventListener('keydown', event => { if (event.key === 'Enter') touchAction(); });
  $('#cooking-tap').addEventListener('click', () => { if (cookingRuntime.active) registerCookingTiming(); });

  const params = new URLSearchParams(global.location.search);
  const coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
  if (params.get('touch') === '1' || (params.get('touch') !== '0' && (coarse || 'ontouchstart' in global))) enableTouchControls();
  window.addEventListener('touchstart', () => { if (params.get('touch') !== '0') enableTouchControls(); }, { once: true, passive: true });

  /* ------------------------------ small polish ------------------------------ */
  // HUD buttons keep focus after a click, which would make Space/E press them again. Drop focus.
  document.addEventListener('click', event => {
    const button = event.target.closest('.hud button, .touch-controls button, .dialogue button');
    if (button) button.blur();
  });
  // Re-sync everything that depends on saved settings/progress.
  refreshSoundUi();
  renderTitleProgress();
  const startButton = $('#start-game');
  if (startButton && !titleScreen.hidden) startButton.focus({ preventScroll: true });
})(window);
