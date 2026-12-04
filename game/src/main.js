// Starward Survey: the game loop. A fixed-step simulation at 60 Hz, a canvas renderer, and
// the title / play / end screens. `?shot=<name>&seed=<n>` stages a deterministic screenshot
// scene instead of starting at the title screen.
import { BEST_KEY, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_COLLECTED, EVENT_DOCKED, EVENT_HAZARD, EVENT_SCANNED, PHASE_LOST, PHASE_PLAY, PHASE_TITLE, PHASE_WON, pickNavTarget, resetState, startScan, stepWorld } from './world.js';
import { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, cameraFor, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const world = createWorld();
const input = createInput(canvas);
const audio = createAudio();
resetState(world);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let screen = SCREEN_TITLE;
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  world.state.phase = screen === SCREEN_TITLE ? PHASE_TITLE : PHASE_PLAY;
  if (screen === SCREEN_WON) world.state.phase = PHASE_WON;
  if (screen === SCREEN_LOST) world.state.phase = PHASE_LOST;
} else {
  const saved = Number(localStorage.getItem(BEST_KEY) ?? 0);
  if (Number.isFinite(saved)) world.state.best = saved;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let accumulator = 0;
let statusTimer = 0;
let warnedLowFuel = false;

function announce(text) {
  status.textContent = text;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += dt;
  input.poll();

  const state = world.state;

  if (!shot) {
    if (state.phase === PHASE_TITLE && (input.keys.has('Enter') || input.clicked)) {
      audio.unlock();
      state.phase = PHASE_PLAY;
      screen = SCREEN_PLAY;
      input.clicked = false;
      announce('Survey started. Fly to the first site and press E to scan it.');
    }
    if ((state.phase === PHASE_WON || state.phase === PHASE_LOST) && input.keys.has('KeyR')) {
      resetState(world);
      state.phase = PHASE_PLAY;
      screen = SCREEN_PLAY;
      announce('New survey started.');
    }
  }

  // In screenshot mode the staged scene is frozen: the autopilot already played the real
  // rules forward, and the frame must not drift away from it while the shot is taken.
  if (state.phase === PHASE_PLAY && !shot) {
    if (input.keys.has('KeyM')) {
      audio.muted = !audio.muted;
      input.keys.delete('KeyM');
    }
    if (input.consumeScan()) {
      audio.unlock();
      if (startScan(world)) audio.scan();
    }
    if (input.consumeClearNav()) state.navTarget = null;
    const click = input.consumeClick();
    if (click) {
      audio.unlock();
      const cam = cameraFor(state, window.innerWidth, window.innerHeight);
      const wx = cam.x + click.x / cam.scale;
      const wy = cam.y + click.y / cam.scale;
      const picked = pickNavTarget(state, wx, wy);
      if (picked) announce(`Course set for ${picked.name}.`);
    }
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepWorld(world, { x: input.thrustX, y: input.thrustY }, input.brake);
      if (events & EVENT_SCANNED) audio.scan();
      if (events & EVENT_COLLECTED) audio.collect();
      if (events & EVENT_DOCKED) audio.dock();
      if (events & EVENT_HAZARD) audio.hazard();
      if (!warnedLowFuel && state.ship.fuel < 25) {
        warnedLowFuel = true;
        audio.warn();
        announce('Warning: fuel low. Head for Hearthgate or a fuel cache.');
      }
      if (state.ship.fuel > 30) warnedLowFuel = false;
      if (state.phase === PHASE_WON) {
        screen = SCREEN_WON;
        saveBest();
        announce(`Survey complete. ${state.credits} credits.`);
      } else if (state.phase === PHASE_LOST) {
        screen = SCREEN_LOST;
        saveBest();
        announce(`Mission over. ${state.endReason}`);
      }
    }
  } else {
    accumulator = 0;
  }

  statusTimer += dt;
  if (statusTimer > 2 && state.phase === PHASE_PLAY) {
    statusTimer = 0;
    announce(`Fuel ${Math.round(state.ship.fuel)}, hull ${Math.round(state.ship.hull)}, ${state.credits} credits, ${state.discoveries} of ${state.sites.length} sites surveyed, ${Math.round(state.timeLeft)} seconds left.`);
  }

  render(ctx, world, screen, window.innerWidth, window.innerHeight);
}

function saveBest() {
  const state = world.state;
  if (state.credits > state.best) {
    state.best = state.credits;
    try {
      localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Best score is a nicety; storage may be unavailable.
    }
  }
}

requestAnimationFrame(frame);
