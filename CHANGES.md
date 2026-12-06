# Wildflower (1989) — improvements

Source: the latest `JoeZipMilo/Gameathon` `main` (commit `419b5c2`, "Add files via upload", Dec 5 2026 4:07 PM PT).
That is a single-page browser game (HTML canvas + vanilla JS, no build step). The local clones on this Mac were
stale (they only contained empty placeholder folders), so the files were copied from the GitHub copy.
Nothing here was pushed anywhere; this folder has no remote.

## How to run
Open `index.html` in a browser (double-click works), or from this folder run `python3 -m http.server` and visit
http://localhost:8000. Phone/tablet: touch controls appear automatically (`?touch=1` forces them on, `?touch=0` off).
The original unmodified files are in the first git commit (`git diff HEAD~1` shows everything that changed).

## Structure
`index.html` used to contain full inline copies of the CSS and both scripts (and `game.js`, `audio-manager.js`,
`style.css` were unused duplicates). Now `index.html` is markup only and loads real files, so there is one source of truth:

| File | Role |
| --- | --- |
| `index.html` | markup, overlays, pause/confirm dialogs, touch controls |
| `style.css` | all styles (original + new "Enhancements" section) |
| `game.js` | game state, maps, drawing, quests, main loop |
| `audio-manager.js` | Web Audio layer (now with persisted settings + synth fallback) |
| `synth-audio.js` | NEW: procedural music, ambience and sound effects |
| `fx.js` | NEW: particles, floating text, screen shake, vignettes |
| `ui-extras.js` | NEW: pause menu, confirm dialog, shortcuts, touch controls, progress tracking |

## Bugs fixed
- **The game was silent.** The audio code referenced `assets/audio/*` files that don't exist in the repo. Every sound
  is now synthesised on demand (real files in `assets/audio/` still take over automatically if you add them). No more
  failed-fetch console spam on `file://`.
- **Soft-lock after dying with no checkpoint**: the "Try Again" button did nothing and left the overlay stuck. It now restarts cleanly.
- **"Start Game" silently deleted a saved game.** It now asks for confirmation first.
- **Hazards kept running while you read dialogue / the inventory** (bus-escape militants, curfew sanity drain). The world now freezes whenever a menu, dialogue or the inventory is open.
- **Night patrols used wall-clock time**, so they jumped after any pause; they now use game time.
- **Restoring a checkpoint** left escape music/danger audio playing and didn't reset patrol danger state; fixed.
- **One thrown error froze the whole game** (the animation loop was only rescheduled at the end of the frame). The loop is now scheduled first and errors are contained.
- Space/arrow handling no longer breaks range sliders; HUD buttons no longer keep focus and re-trigger when you press Space/E.
- Missing `day3Complete` quest flag initialised.

## New features
- **Pause menu** (P or Esc, or the ❚❚ button): resume, master/music/effects volume, sound on/off, restart the current day, quit to title. The game also auto-pauses when you switch tabs.
- **Sound toggle** in the HUD (M key); volume/mute choices persist in `localStorage`.
- **Mobile/touch controls**: on-screen movement stick + interact button, tap-to-stir button in the cooking minigame; the layout docks them under the canvas on portrait phones.
- **Keyboard shortcuts**: I inventory, J clue journal, P pause, M mute (E/Space/WASD/arrows unchanged).
- **Progress tracking**: endings discovered (Lima / Cusco), journeys completed and best final sanity are saved and shown on the title and summary screens ("New ending discovered!").
- Title screen shows "Continue Saved Game · Day N" and the controls; the Start button is focused so Enter works.
- Responsive scaling: the game fits the window height as well as the width; HUD wraps instead of overflowing; short landscape phones get a compact layout.
- Reduced-motion support (`prefers-reduced-motion`): no screen shake/flashes, minimal particles.
- Favicon, theme color, `<noscript>` message.

## Juice / polish
- Pickup sparkles and floating labels (`+ Yellow Flower`, `Clue added to journal`), floating `+8 sanity` / `-15 health` style stat feedback.
- Footstep dust, screen shake on gunshots and hits, red flash on damage.
- Soft vignette; purple pulsing edges at low sanity; red pulse at low health.
- Procedural Andean-flavoured music (pan-flute phrases over a drone), tense heartbeat loop for escapes, wind/crickets/crackling-fire/bus ambience, footsteps, pickups, UI blips, distant gunshots.

## Performance
- HUD updates are cached and only touch the DOM when a value changes (previously several `querySelector` calls and DOM writes every frame during curfew/survival).
- Inventory/clue lists rebuild only when their contents change.
- Cached vignette canvases, capped particle/text counts, audio context suspended while the tab is hidden.

## Tested
Headless Chrome: a scripted full playthrough (Day 1 → ending summary) plus pause/save/continue/death/touch/responsive
flows ran with zero console errors.
