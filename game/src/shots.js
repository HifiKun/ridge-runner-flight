// Screenshot staging: ?shot=start|play|ring|end (with &seed=N) paints one
// fixed scene instead of running the loop, then sets window.__shotReady.
// The scenes are the game's own code rendering its own world, so the
// screenshots are real renders of the game.
import { createWorld, stepWorld } from './world.js';
import { nextRing } from './rings.js';

export function stageShot(name, world, render, hud) {
  const s = world.state;
  // Paint many frames so the chase camera eases into place behind the plane.
  const paint = () => {
    for (let i = 0; i < 45; i += 1) render.frame(s, 1 / 60, 1.2 + i / 60);
  };
  // Lift the overlay card to the top of the frame so the aircraft and the
  // runway stay visible below it in the title and end shots.
  const screenEl = document.getElementById('screen');
  const liftCard = () => {
    if (screenEl) {
      screenEl.style.alignItems = 'flex-start';
      screenEl.style.paddingTop = '80px';
    }
  };

  if (name === 'start') {
    // On the runway at dawn light, title screen up, instruments lit.
    s.x = 0;
    s.z = 250;
    s.y = 31;
    s.heading = Math.PI;
    s.pitch = 0;
    s.roll = 0;
    s.speed = 0;
    s.throttle = 0.35;
    s.fuel = 100;
    liftCard();
    hud.showScreen(hud.titleScreen(1250));
    hud.update(s, nextRing(world.rings));
    paint();
  } else if (name === 'play') {
    // Mid-course: banking toward the next ring, HUD live, ring dead ahead.
    const target = world.rings[2];
    target.flown = false;
    world.rings[0].flown = true;
    world.rings[1].flown = true;
    s.ringsFlown = 2;
    s.score = 260;
    s.x = target.x - 95;
    s.z = target.z + 150;
    s.y = target.y + 6;
    s.heading = Math.atan2(-(target.x - s.x), -(target.z - s.z));
    s.pitch = -0.06;
    s.roll = 0.42;
    s.speed = 92;
    s.throttle = 0.72;
    s.fuel = 78;
    s.time = 74;
    hud.showScreen('');
    hud.update(s, target);
    paint();
  } else if (name === 'ring') {
    // Threading the hoop: ring filling the frame, mountains behind.
    const target = world.rings[4];
    s.x = target.x - 30;
    s.z = target.z + 52;
    s.y = target.y + 2;
    s.heading = Math.atan2(-(target.x - s.x), -(target.z - s.z));
    s.pitch = 0.02;
    s.roll = -0.18;
    s.speed = 104;
    s.throttle = 0.85;
    s.fuel = 61;
    s.time = 148;
    s.ringsFlown = 4;
    s.score = 540;
    world.rings.forEach((r, i) => { r.flown = i < 4; });
    hud.showScreen('');
    hud.update(s, target);
    paint();
  } else {
    // Mission complete: parked on the runway at golden light, end card up.
    s.x = 0;
    s.z = 250;
    s.y = 31;
    s.heading = Math.PI;
    s.pitch = 0;
    s.roll = 0;
    s.speed = 0;
    s.throttle = 0;
    s.fuel = 34;
    s.time = 312;
    s.ringsFlown = 10;
    s.score = 1980;
    s.complete = true;
    world.rings.forEach((r) => { r.flown = true; });
    liftCard();
    hud.showScreen(hud.endScreen(s, 1250, true));
    hud.update(s, null);
    paint();
  }
  window.__shotReady = true;
}

export { stepWorld };
