// The survey world: the ship, the eight sites, the fuel caches, Hearthgate Station, and the
// mission clock. One fixed-step `step` advances everything; `scan` and docking turn a fly-by
// into a discovery, and every discovery is written to the log.
import { CACHES, HOME, MISSION_SECONDS, SCAN, SHIP, SITES, STEP, WORLD } from './config.js';
import { mulberry32, randomRange } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_SCANNED = 2;
export const EVENT_COLLECTED = 4;
export const EVENT_DOCKED = 8;
export const EVENT_HAZARD = 16;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_WON = 'won';
export const PHASE_LOST = 'lost';

/** A log line: mission time, text, and whether it is the freshest entry. */
export function logLine(state, text) {
  state.log.unshift({ t: state.elapsed, text });
  if (state.log.length > 8) state.log.length = 8;
  state.logFresh = 1.6;
}

function makeStars() {
  const random = mulberry32(20261204);
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 0.6 + random() * 1.7,
      twinkle: random() * Math.PI * 2,
      depth: 0.25 + random() * 0.75,
      warm: random() < 0.22,
    });
  }
  return stars;
}

function makeNebulae() {
  const random = mulberry32(777);
  const nebulae = [];
  const hues = ['#1d2f66', '#3a1d5e', '#0f3d4a', '#4a1d2f'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: randomRange(random, 380, 800),
      color: hues[i % hues.length],
    });
  }
  return nebulae;
}

function makeAsteroids() {
  const random = mulberry32(909);
  const field = SITES.find((s) => s.id === 'vey');
  const rocks = [];
  for (let i = 0; i < 26; i += 1) {
    const a = random() * Math.PI * 2;
    const d = random() * field.radius * 0.92;
    rocks.push({
      x: field.x + Math.cos(a) * d,
      y: field.y + Math.sin(a) * d,
      r: 7 + random() * 13,
      spin: (random() - 0.5) * 0.6,
      angle: random() * Math.PI * 2,
    });
  }
  return rocks;
}

export function createWorld() {
  return {
    stars: makeStars(),
    nebulae: makeNebulae(),
    asteroids: makeAsteroids(),
    state: null,
  };
}

/** A fresh mission: ship parked at Hearthgate, full tank, clock at zero, nothing found yet. */
export function resetState(world) {
  const state = {
    phase: PHASE_TITLE,
    elapsed: 0,
    timeLeft: MISSION_SECONDS,
    ship: {
      x: HOME.x + 130, y: HOME.y + 40,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax,
      thrusting: false,
    },
    sites: SITES.map((s) => ({ ...s, scanned: false, collected: false, scanProgress: 0 })),
    caches: CACHES.map((c) => ({ ...c, used: false })),
    home: { ...HOME },
    credits: 0,
    discoveries: 0,
    log: [],
    logFresh: 0,
    navTarget: null,
    scanPulse: null,
    scanTarget: null,
    flash: null,
    endReason: '',
    best: 0,
  };
  world.state = state;
  logLine(state, 'Wayfinder cleared Hearthgate. Eight sites await survey.');
  logLine(state, 'Fly with WASD or arrows. E scans. Dock close to collect.');
  return state;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest site (or cache, or home) within `range` of the ship, if any. */
export function nearestPointOfInterest(state, range) {
  let best = null;
  let bestD = range;
  for (const site of state.sites) {
    const d = distance(state.ship.x, state.ship.y, site.x, site.y) - site.radius;
    if (d < bestD) { bestD = d; best = { kind: 'site', ref: site, d }; }
  }
  for (const cache of state.caches) {
    if (cache.used) continue;
    const d = distance(state.ship.x, state.ship.y, cache.x, cache.y) - cache.radius;
    if (d < bestD) { bestD = d; best = { kind: 'cache', ref: cache, d }; }
  }
  const hd = distance(state.ship.x, state.ship.y, state.home.x, state.home.y) - state.home.radius;
  if (hd < bestD) { bestD = hd; best = { kind: 'home', ref: state.home, d: hd }; }
  return best;
}

/** Start a scan pulse on the nearest site in range; costs fuel and answers after a sweep. */
export function startScan(world) {
  const state = world.state;
  if (state.phase !== PHASE_PLAY || state.scanPulse) return 0;
  const poi = nearestPointOfInterest(state, SCAN.range);
  if (!poi || poi.kind !== 'site') return 0;
  const site = poi.ref;
  if (site.scanned) return 0;
  if (state.ship.fuel < SHIP.scanCost) return 0;
  state.ship.fuel -= SHIP.scanCost;
  state.scanTarget = site;
  state.scanPulse = { t: 0, x: site.x, y: site.y, r: site.radius };
  return EVENT_SCANNED;
}

/** Finish a scan: reveal the site, pay its survey bonus, and log what was found. */
function finishScan(state) {
  const site = state.scanTarget;
  state.scanPulse = null;
  state.scanTarget = null;
  if (!site || site.scanned) return 0;
  site.scanned = true;
  state.discoveries += 1;
  state.credits += site.value;
  state.flash = { text: `DISCOVERED — ${site.name}: ${site.resource}`, t: 2.4 };
  logLine(state, `Scanned ${site.name} (${site.kind}): ${site.resource} +${site.value} cr. ${site.blurb}`);
  return EVENT_SCANNED;
}

/** Docking: collect a scanned site, refuel at a cache, or refuel at Hearthgate. */
function dockCheck(state) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  let events = 0;
  for (const site of state.sites) {
    if (!site.scanned || site.collected) continue;
    if (distance(ship.x, ship.y, site.x, site.y) < site.radius + SCAN.dockRange && speed < 170) {
      site.collected = true;
      state.credits += site.value;
      state.flash = { text: `COLLECTED — ${site.resource} +${site.value} cr`, t: 2.2 };
      logLine(state, `Collected ${site.resource} at ${site.name}: +${site.value} cr.`);
      events |= EVENT_COLLECTED;
    }
  }
  for (const cache of state.caches) {
    if (cache.used) continue;
    if (distance(ship.x, ship.y, cache.x, cache.y) < cache.radius + 70 && speed < 170) {
      cache.used = true;
      ship.fuel = SHIP.fuelMax;
      logLine(state, `Docked at ${cache.name}: tank refilled to ${SHIP.fuelMax}.`);
      events |= EVENT_DOCKED;
    }
  }
  if (distance(ship.x, ship.y, state.home.x, state.home.y) < state.home.radius + 80 && speed < 170) {
    const before = ship.fuel;
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SCAN.stationRefuel * STEP);
    if (ship.fuel >= SHIP.fuelMax && before < SHIP.fuelMax) {
      logLine(state, 'Hearthgate refuel complete. Tank full.');
      events |= EVENT_DOCKED;
    }
  }
  return events;
}

/** Hazards: heat near Cinderfall, and fast flight through the Vey-9 rocks. */
function hazardCheck(world, state) {
  const ship = state.ship;
  let events = 0;
  const cinder = state.sites.find((s) => s.id === 'cinderfall');
  if (cinder && distance(ship.x, ship.y, cinder.x, cinder.y) < cinder.radius + 150) {
    ship.hull -= SHIP.hazardDrain * STEP;
    events |= EVENT_HAZARD;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 240) {
    for (const rock of world.asteroids) {
      if (distance(ship.x, ship.y, rock.x, rock.y) < rock.r + SHIP.radius + 4) {
        ship.hull -= SHIP.scrapeDrain * STEP;
        events |= EVENT_HAZARD;
        break;
      }
    }
  }
  if (ship.hull <= 0) {
    ship.hull = 0;
    state.phase = PHASE_LOST;
    state.endReason = 'Hull breached. Wayfinder is lost among the stars.';
    logLine(state, 'Hull failure. Mission over.');
    events |= EVENT_OVER;
  }
  return events;
}

/**
 * Advance the world one fixed step. `thrust` is a unit vector (or 0,0) and `brake` damps
 * velocity hard; returns a bitmask of events for sound and screen effects.
 */
export function stepWorld(world, thrust, brake) {
  const state = world.state;
  if (state.phase !== PHASE_PLAY) return 0;
  const ship = state.ship;
  let events = 0;

  state.elapsed += STEP;
  state.timeLeft -= STEP;
  if (state.logFresh > 0) state.logFresh -= STEP;
  if (state.flash && (state.flash.t -= STEP) <= 0) state.flash = null;

  const thrusting = thrust.x !== 0 || thrust.y !== 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    if (ship.fuel > 0) {
      ship.vx += thrust.x * SHIP.accel * STEP;
      ship.vy += thrust.y * SHIP.accel * STEP;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * STEP);
      const target = Math.atan2(thrust.y, thrust.x);
      let diff = target - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turnRate * STEP, Math.min(SHIP.turnRate * STEP, diff));
    }
  } else {
    const target = Math.atan2(ship.vy, ship.vx);
    if (Math.hypot(ship.vx, ship.vy) > 30) {
      let diff = target - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turnRate * STEP * 0.6, Math.min(SHIP.turnRate * STEP * 0.6, diff));
    }
  }
  const drag = brake ? 1.6 : SHIP.drag;
  const keep = Math.max(0, 1 - drag * STEP);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x + ship.vx * STEP));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y + ship.vy * STEP));

  if (state.scanPulse) {
    state.scanPulse.t += STEP;
    if (state.scanPulse.t >= SCAN.sweepSeconds) events |= finishScan(state);
  }

  events |= dockCheck(state);
  events |= hazardCheck(world, state);

  if (state.discoveries >= SITES.length && state.sites.every((s) => s.collected)) {
    state.phase = PHASE_WON;
    state.endReason = 'Full survey complete. Every site mapped, every find brought home.';
    logLine(state, 'Survey complete! All eight sites mapped and collected.');
    events |= EVENT_OVER;
  } else if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.phase = PHASE_LOST;
    state.endReason = 'The mission window closed with sites still unmapped.';
    logLine(state, 'Mission window closed. Time ran out.');
    events |= EVENT_OVER;
  } else if (ship.fuel <= 0 && speed < 12 && !state.scanPulse) {
    state.phase = PHASE_LOST;
    state.endReason = 'Out of fuel, adrift far from Hearthgate. The survey ends here.';
    logLine(state, 'Fuel exhausted. Wayfinder drifts, silent.');
    events |= EVENT_OVER;
  }
  return events;
}

/** Clicking a site (or anywhere) sets the nav target the HUD draws a course line to. */
export function pickNavTarget(state, worldX, worldY) {
  let best = null;
  let bestD = 120;
  for (const site of state.sites) {
    const d = distance(worldX, worldY, site.x, site.y);
    if (d < site.radius + bestD) { bestD = d; best = site; }
  }
  if (!best) {
    for (const cache of state.caches) {
      if (distance(worldX, worldY, cache.x, cache.y) < cache.radius + 60) { best = cache; break; }
    }
  }
  if (!best && distance(worldX, worldY, state.home.x, state.home.y) < state.home.radius + 60) best = state.home;
  state.navTarget = best;
  return best;
}
