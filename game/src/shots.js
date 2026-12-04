// The screenshot scenes behind ?shot=start|flight|discovery|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple autopilot:
// aim at the nearest unsurveyed site, thrust when the nose is roughly on target, scan when in
// range, drift in slow to dock and collect. The frame is what a real game really looks like,
// and the same seed always gives the same frame.
import { PHASE_LOST, PHASE_PLAY, PHASE_WON, resetState, startScan, stepWorld } from './world.js';
import { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { SCAN, STEP } from './config.js';

const SAMPLE = STEP;
const START_SECONDS = 6;
const FLIGHT_SECONDS = 14;
const DISCOVERY_SECONDS = 22;
const END_LIMIT_SECONDS = 590;

/** Steer toward `target`: thrust only while the heading error is small, brake when close. */
function autopilot(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Close in: coast and brake so the ship can dock instead of overshooting.
  if (dist < 200 && speed > 90) return { x: 0, y: 0, brake: true };
  if (dist < 130 && speed > 40) return { x: 0, y: 0, brake: true };
  if (Math.abs(diff) > 0.5) {
    // Turn toward the target by thrusting sideways to the nose.
    const side = diff > 0 ? 1 : -1;
    return { x: Math.cos(ship.angle + (side * Math.PI) / 2), y: Math.sin(ship.angle + (side * Math.PI) / 2), brake: false };
  }
  if (dist < 260 && speed > 220) return { x: 0, y: 0, brake: false };
  return { x: Math.cos(wantAngle), y: Math.sin(wantAngle), brake: false };
}

/** The next site worth flying to: nearest unscanned, else nearest uncollected. */
function nextTarget(state) {
  let best = null;
  let bestD = Infinity;
  for (const site of state.sites) {
    if (site.scanned && site.collected) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

/** Run the world forward for `seconds`, autopilot flying and scanning as it goes. */
function playForward(world, seconds) {
  const state = world.state;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase !== PHASE_PLAY) break;
    const target = nextTarget(state);
    if (!target) break;
    const d = Math.hypot(target.x - state.ship.x, target.y - state.ship.y) - target.radius;
    if (d < SCAN.range && !target.scanned && !state.scanPulse) startScan(world);
    const thrust = autopilot(state, target);
    stepWorld(world, thrust, thrust.brake);
  }
}

/**
 * Set `world` to the named scene (start, flight, discovery or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetState(world);
  const state = world.state;
  state.phase = PHASE_PLAY;
  if (name !== 'flight' && name !== 'discovery' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, { x: 0, y: 0 }, false);
    state.phase = 'title';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'flight') {
    playForward(world, FLIGHT_SECONDS);
    return { screen: screenForPhase(state) };
  }
  if (name === 'discovery') {
    playForward(world, DISCOVERY_SECONDS);
    return { screen: screenForPhase(state) };
  }
  playForward(world, END_LIMIT_SECONDS);
  return { screen: screenForPhase(state) };
}

/** The screen matching the world's phase after a scene played forward. */
function screenForPhase(state) {
  if (state.phase === PHASE_WON) return SCREEN_WON;
  if (state.phase === PHASE_LOST) return SCREEN_LOST;
  return SCREEN_PLAY;
}
