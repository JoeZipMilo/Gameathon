/* Small visual "juice" layer for Wildflower: particles, floating text, screen shake and vignettes.
 * It only draws into the context it is handed, so it has no dependency on game state. */
(function (global) {
  'use strict';

  const particles = [];
  const texts = [];
  const MAX_PARTICLES = 160;
  const MAX_TEXTS = 8;
  let shakeMag = 0, shakeTime = 0, shakeDur = 0;
  let flashColor = null, flashTime = 0, flashDur = 0;
  const vignettes = {};

  const reducedMotion = () => Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function push(p) { if (particles.length >= MAX_PARTICLES) particles.shift(); particles.push(p); }

  function sparkle(x, y, color = '#ffd35c', count = 10) {
    if (reducedMotion()) count = Math.min(count, 3);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 25 + Math.random() * 55;
      push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 28, gravity: 70, life: 0.55 + Math.random() * 0.45, max: 1, size: 2 + Math.floor(Math.random() * 2), color });
    }
  }

  function dust(x, y, color = 'rgba(214,186,140,0.55)') {
    if (reducedMotion()) return;
    push({ x: x + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * 14, vy: -6 - Math.random() * 8, gravity: 0, life: 0.35 + Math.random() * 0.2, max: 1, size: 2 + Math.floor(Math.random() * 2), color });
  }

  // Labels that arrive together are staggered so they never print on top of each other.
  let clock = 0, nextTextAt = 0;
  function floatText(x, y, text, color = '#f1e7c4') {
    if (texts.length >= MAX_TEXTS) texts.shift();
    const delay = Math.max(0, nextTextAt - clock);
    nextTextAt = clock + delay + 0.45;
    texts.push({ x: Math.max(60, Math.min(900, x)), y: Math.max(18, y), text, color, delay, life: 1.5, max: 1.5 });
  }

  function shake(magnitude = 4, duration = 0.25) {
    if (reducedMotion()) return;
    shakeMag = Math.max(shakeMag * (shakeTime > 0 ? 1 : 0), magnitude); shakeDur = duration; shakeTime = duration;
  }

  function flash(color = 'rgba(190,40,30,0.35)', duration = 0.35) {
    if (reducedMotion()) return;
    flashColor = color; flashDur = duration; flashTime = duration;
  }

  function update(dt) {
    clock += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (flashTime > 0) flashTime = Math.max(0, flashTime - dt);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      if (t.delay > 0) { t.delay -= dt; continue; }
      t.life -= dt; t.y -= 16 * dt;
      if (t.life <= 0) texts.splice(i, 1);
    }
  }

  /** Call right after ctx.save() and before drawing the world. */
  function applyShake(ctx) {
    if (shakeTime <= 0) return;
    const k = shakeTime / shakeDur;
    ctx.translate(Math.round((Math.random() - 0.5) * 2 * shakeMag * k), Math.round((Math.random() - 0.5) * 2 * shakeMag * k));
  }

  function draw(ctx) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    if (texts.length) {
      ctx.save();
      ctx.font = '700 11px "IBM Plex Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3;
      for (const t of texts) {
        if (t.delay > 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, t.life / (t.max * 0.5)));
        ctx.strokeStyle = 'rgba(12,12,10,0.85)'; ctx.strokeText(t.text, Math.round(t.x), Math.round(t.y));
        ctx.fillStyle = t.color; ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
      }
      ctx.restore();
    }
  }

  function makeVignette(width, height, rgb, inner) {
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const g = c.getContext('2d'), grad = g.createRadialGradient(width / 2, height / 2, Math.min(width, height) * inner, width / 2, height / 2, Math.hypot(width, height) / 2);
    grad.addColorStop(0, `rgba(${rgb},0)`); grad.addColorStop(1, `rgba(${rgb},1)`);
    g.fillStyle = grad; g.fillRect(0, 0, width, height);
    return c;
  }
  function vignette(kind, width, height) {
    const key = `${kind}:${width}x${height}`;
    if (!vignettes[key]) vignettes[key] = kind === 'dark' ? makeVignette(width, height, '8,8,6', 0.38) : kind === 'fear' ? makeVignette(width, height, '58,18,92', 0.3) : makeVignette(width, height, '120,18,14', 0.3);
    return vignettes[key];
  }

  /** Soft screen-edge darkening always; purple pulse at low sanity; red pulse at low health. */
  function drawOverlays(ctx, width, height, sanity, health, now) {
    ctx.save();
    ctx.globalAlpha = 0.34; ctx.drawImage(vignette('dark', width, height), 0, 0);
    const pulse = reducedMotion() ? 0.5 : 0.5 + 0.5 * Math.sin(now / 520);
    if (sanity < 30) { ctx.globalAlpha = (0.2 + (30 - sanity) / 30 * 0.5) * (0.65 + 0.35 * pulse); ctx.drawImage(vignette('fear', width, height), 0, 0); }
    if (health < 35) { ctx.globalAlpha = (0.2 + (35 - health) / 35 * 0.5) * (0.6 + 0.4 * pulse); ctx.drawImage(vignette('blood', width, height), 0, 0); }
    if (flashTime > 0 && flashColor) { ctx.globalAlpha = flashTime / flashDur; ctx.fillStyle = flashColor; ctx.fillRect(0, 0, width, height); }
    ctx.restore();
  }

  global.Fx = { sparkle, dust, floatText, shake, flash, update, applyShake, draw, drawOverlays };
})(window);
