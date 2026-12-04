// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// viewport; the world itself is much larger and the camera follows the ship, so no rule below
// depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5200, height: 3600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission length: the clock the whole survey must fit inside. */
export const MISSION_SECONDS = 600;

export const SHIP = {
  radius: 13,
  accel: 320,
  maxSpeed: 430,
  /** Velocity kept per second: low damping, so thrust and drift are both visible. */
  drag: 0.12,
  turnRate: 5.2,
  fuelMax: 100,
  /** Fuel burned per second of full thrust: a full tank buys about 38 seconds of burn. */
  fuelBurn: 2.6,
  /** Fuel a scan pulse costs. */
  scanCost: 2,
  hullMax: 100,
  /** Hull lost per second inside a hazard ring. */
  hazardDrain: 8,
  /** Hull lost per second while scraping an asteroid at speed. */
  scrapeDrain: 12,
};

export const SCAN = {
  range: 340,
  /** Seconds a scan pulse takes to answer. */
  sweepSeconds: 0.9,
  /** How close the ship must be to dock and collect a scanned site. */
  dockRange: 96,
  /** Refuel rate while docked at Hearthgate, fuel per second. */
  stationRefuel: 26,
};

export const SCORE = {
  /** Credits for a scanned site, scaled by the site's own value below. */
  surveyBonus: 150,
};

/** The eight survey sites, in order of increasing distance from Hearthgate. */
export const SITES = [
  { id: 'thren', name: 'Thren', kind: 'rocky world', x: 1180, y: 900, radius: 64, color: '#c98a5a', ring: false, resource: 'Iron Ore', value: 120, hazard: null, blurb: 'Rust-red highlands, rich in surface ore.' },
  { id: 'kestrel', name: "Kestrel's Veil", kind: 'gas giant', x: 2100, y: 620, radius: 118, color: '#d9a441', ring: true, resource: 'Helium-3', value: 260, hazard: null, blurb: 'Banded clouds; scoop helium-3 from the upper air.' },
  { id: 'iomara', name: 'Iomara', kind: 'ice moon', x: 2950, y: 1300, radius: 52, color: '#a8d8e8', ring: false, resource: 'Water Ice', value: 180, hazard: null, blurb: 'A cracked ice moon, bright as a lantern.' },
  { id: 'vey', name: 'Vey-9 Field', kind: 'asteroid field', x: 3600, y: 760, radius: 150, color: '#8d94a6', ring: false, resource: 'Xenocrystal', value: 340, hazard: 'asteroids', blurb: 'Slow asteroids hide xenocrystals. Fly gentle here.' },
  { id: 'solace', name: 'Solace', kind: 'green world', x: 2450, y: 2450, radius: 78, color: '#5fae6a', ring: false, resource: 'Biosignatures', value: 300, hazard: null, blurb: 'Clouds, seas and something growing below.' },
  { id: 'cinderfall', name: 'Cinderfall', kind: 'volcanic world', x: 3900, y: 2050, radius: 70, color: '#e05a3a', ring: false, resource: 'Rare Metals', value: 380, hazard: 'heat', blurb: 'Lava rivers. The heat eats hull plating.' },
  { id: 'nadir', name: 'Nadir Deep', kind: 'dark world', x: 4650, y: 2900, radius: 88, color: '#5a5f8a', ring: true, resource: 'Ancient Relic', value: 520, hazard: null, blurb: 'A black planet with a buried signal.' },
  { id: 'beacon', name: 'The Pale Beacon', kind: 'derelict station', x: 4700, y: 480, radius: 46, color: '#e8e4d2', ring: false, resource: 'Lost Archive', value: 600, hazard: null, blurb: 'A silent station, dead for a hundred years.' },
];

/** Fuel caches: small depots that refill the tank when docked. */
export const CACHES = [
  { id: 'cache-a', name: 'Fuel Cache A', x: 1750, y: 1750, radius: 30 },
  { id: 'cache-b', name: 'Fuel Cache B', x: 3950, y: 1300, radius: 30 },
];

/** Hearthgate Station, home base: dock here to refuel. */
export const HOME = { x: 620, y: 1750, radius: 56, name: 'Hearthgate Station' };

export const PALETTE = {
  backdrop: '#05060d',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelBorder: 'rgba(120, 170, 255, 0.35)',
  text: '#e8eefc',
  muted: '#93a3c4',
  accent: '#7fd4ff',
  gold: '#f2c94c',
  green: '#7be495',
  red: '#ff6b5e',
  orange: '#ff9a4d',
  ship: '#dfe9ff',
  flame: '#ffb347',
  scan: '#7fd4ff',
  logNew: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'starward-survey.best';
