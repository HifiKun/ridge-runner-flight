// Ridge Runner — every tuning number and colour in one place.
// The world is metres: the runway sits near the origin and the ring course
// runs north (-Z) through a valley between two ridges.
export const WORLD = {
  size: 2400,
  segments: 180,
  seaLevel: 0,
  maxHeight: 170,
  valleyFloor: 26,
};

export const PLANE = {
  minSpeed: 38,
  maxSpeed: 132,
  cruiseSpeed: 78,
  accel: 26,
  drag: 0.12,
  pitchRate: 0.85,
  rollRate: 2.1,
  turnRate: 0.55,
  climbRate: 1.0,
  startX: 0,
  startZ: 250,
  startHeading: Math.PI,
  fuelBurn: 0.55,
  fuelCapacity: 100,
};

export const RINGS = {
  count: 10,
  radius: 16,
  firstGap: 190,
  gap: 165,
  lateralSwing: 170,
  minAlt: 55,
  maxAlt: 130,
  points: 100,
  timeBonusPerRing: 6,
};

export const LIVES = 3;

export const STEP = 1 / 60;

export const PALETTE = {
  skyTop: 0x2f6fb2,
  skyBottom: 0xbfe3f2,
  fog: 0xbfd9e8,
  sun: 0xfff2c0,
  grassLow: 0x5d9b4a,
  grassHigh: 0x7fae5c,
  rock: 0x8a7f74,
  snow: 0xe8eef2,
  sand: 0xc9b083,
  water: 0x2e7fa8,
  runway: 0x3a3f46,
  runwayLine: 0xf2f2e8,
  treeTrunk: 0x6b4a2f,
  treeTop: 0x2f6b34,
  planeBody: 0xe8542f,
  planeWing: 0xf2f2e8,
  planeGlass: 0x9fd8ef,
  ring: 0xffc93c,
  ringDone: 0x37d67a,
  hud: '#eaf6ff',
  hudAmber: '#ffc93c',
  hudDanger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'ridge-runner.best';
export const SEED_DEFAULT = 20261126;
