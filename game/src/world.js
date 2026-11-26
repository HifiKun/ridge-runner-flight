// The flight model and the game rules. Arcade physics: throttle sets speed,
// banking turns the plane, pitch climbs and dives, and lift needs speed —
// pull up too slowly and the plane sinks. Rings, fuel, lives and the timer
// live here; rendering only reads this state.
import { LIVES, PLANE, RINGS, STEP, WORLD } from './config.js';
import { heightAt } from './terrain.js';
import { nextRing } from './rings.js';

export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_LANDED = 4;
export const EVENT_OUT_OF_FUEL = 8;
export const EVENT_COMPLETE = 16;

export function createWorld(seed, rings) {
  const state = {
    x: PLANE.startX,
    y: 0,
    z: PLANE.startZ,
    heading: PLANE.startHeading,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: PLANE.fuelCapacity,
    score: 0,
    ringsFlown: 0,
    lives: LIVES,
    time: 0,
    message: '',
    messageAt: 0,
    crashed: false,
    landed: false,
    complete: false,
    outOfFuel: false,
    best: 0,
  };
  state.y = heightAt(state.x, state.z) + 3.2;
  return { state, rings, seed };
}

export function resetFlight(world) {
  const s = world.state;
  s.x = PLANE.startX;
  s.z = PLANE.startZ;
  s.y = heightAt(s.x, s.z) + 3.2;
  s.heading = PLANE.startHeading;
  s.pitch = 0;
  s.roll = 0;
  s.speed = 0;
  s.throttle = 0;
  s.fuel = PLANE.fuelCapacity;
  s.score = 0;
  s.ringsFlown = 0;
  s.lives = LIVES;
  s.time = 0;
  s.crashed = false;
  s.landed = false;
  s.complete = false;
  s.outOfFuel = false;
  world.rings.forEach((r) => { r.flown = false; });
}

function say(world, text) {
  world.state.message = text;
  world.state.messageAt = world.state.time;
}

export function stepWorld(world, dt, controls) {
  const s = world.state;
  let events = 0;
  s.time += dt;

  s.throttle = Math.max(0, Math.min(1, s.throttle + controls.throttle * dt * 0.6));
  const targetSpeed = PLANE.minSpeed + s.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 0.5);
  if (s.fuel <= 0) {
    s.outOfFuel = true;
    s.speed = Math.max(PLANE.minSpeed * 0.4, s.speed - dt * 14);
    if (!s.complete && s.message !== 'OUT OF FUEL — glide to the runway!') say(world, 'OUT OF FUEL — glide to the runway!');
  } else {
    s.fuel = Math.max(0, s.fuel - PLANE.fuelBurn * dt * (0.4 + s.throttle));
  }

  const rollTarget = controls.roll * 0.9;
  s.roll += (rollTarget - s.roll) * Math.min(1, dt * 3.2);
  s.heading -= Math.sin(s.roll) * PLANE.turnRate * (s.speed / PLANE.cruiseSpeed) * dt;
  const pitchTarget = controls.pitch * 0.42;
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 2.6);

  const lift = Math.min(1, s.speed / PLANE.cruiseSpeed);
  const climb = Math.sin(s.pitch) * s.speed * PLANE.climbRate * lift - (1 - lift) * 9 * dt * 10;
  const forwardX = -Math.sin(s.heading);
  const forwardZ = -Math.cos(s.heading);
  s.x += forwardX * Math.cos(s.pitch) * s.speed * dt;
  s.z += forwardZ * Math.cos(s.pitch) * s.speed * dt;
  s.y += climb * dt;

  // Stay inside the valley bowl.
  const half = WORLD.size / 2 - 60;
  if (Math.abs(s.x) > half || Math.abs(s.z) > half) {
    s.heading += Math.PI;
    s.x = Math.max(-half, Math.min(half, s.x));
    s.z = Math.max(-half, Math.min(half, s.z));
    say(world, 'Turn back — edge of the valley!');
  }

  // Ring passes: within the hoop's radius while crossing its plane.
  const target = nextRing(world.rings);
  if (target) {
    const dx = s.x - target.x;
    const dy = s.y - target.y;
    const dz = s.z - target.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < target.radius) {
      target.flown = true;
      s.ringsFlown += 1;
      const timeBonus = Math.max(0, RINGS.timeBonusPerRing - Math.floor(s.time / 60));
      s.score += RINGS.points + timeBonus * 5;
      s.fuel = Math.min(PLANE.fuelCapacity, s.fuel + 12);
      say(world, `RING ${s.ringsFlown}/${RINGS.count}  +${RINGS.points}  fuel +12`);
      events |= EVENT_RING;
      if (s.ringsFlown >= RINGS.count) {
        s.complete = true;
        s.score += 500;
        say(world, 'COURSE COMPLETE! Land on the runway for +250');
        events |= EVENT_COMPLETE;
      }
    }
  }

  // Ground: landing on the runway is a soft touchdown, anything else is a crash.
  const ground = heightAt(s.x, s.z);
  const overRunway = Math.abs(s.x) < 13 && s.z > 100 && s.z < 400;
  if (s.y <= ground + 2.4) {
    const gentle = Math.abs(s.pitch) < 0.12 && s.speed < 62 && overRunway;
    if (gentle) {
      s.y = ground + 2.4;
      s.speed = Math.max(0, s.speed - dt * 30);
      if (!s.landed && s.speed < 12) {
        s.landed = true;
        if (s.complete) s.score += 250;
        say(world, s.complete ? 'LANDED — course complete! +250' : 'LANDED — press Space to take off again');
        events |= EVENT_LANDED;
      }
    } else {
      s.crashed = true;
      s.lives -= 1;
      events |= EVENT_CRASH;
    }
  }
  // Ceiling.
  if (s.y > 320) {
    s.y = 320;
    s.pitch = Math.min(s.pitch, 0);
  }
  return events;
}

export function respawnAfterCrash(world) {
  const s = world.state;
  s.x = PLANE.startX;
  s.z = PLANE.startZ;
  s.y = heightAt(s.x, s.z) + 3.2;
  s.heading = PLANE.startHeading;
  s.pitch = 0;
  s.roll = 0;
  s.speed = 0;
  s.throttle = 0;
  s.fuel = Math.max(PLANE.fuelCapacity * 0.6, s.fuel);
  s.crashed = false;
  say(world, s.lives > 0 ? `Back on the runway — ${s.lives} ${s.lives === 1 ? 'life' : 'lives'} left` : 'No lives left');
}

export { STEP };
