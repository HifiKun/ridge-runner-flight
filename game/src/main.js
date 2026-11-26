// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// five screens: title, play, paused, crashed and over.
// ?seed=N fixes the valley and the ring course. ?shot=start|play|ring|end (with
// &seed=N) stages that scene instead of running the loop and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, SEED_DEFAULT, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildCourse, markRingFlown, nextRing } from './rings.js';
import { createWorld, resetFlight, respawnAfterCrash, stepWorld } from './world.js';
import { EVENT_COMPLETE, EVENT_CRASH, EVENT_LANDED, EVENT_RING } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { HUD_CSS, createHud } from './hud.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_PAUSED = 'paused';
const SCREEN_OVER = 'over';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEED_DEFAULT;
createRandom(seed);

const style = document.createElement('style');
style.textContent = HUD_CSS;
document.head.appendChild(style);

const canvas = document.getElementById('game');
const hudRoot = document.getElementById('hud-root');
const hud = createHud(hudRoot);
const rings = buildCourse(seed);
const world = createWorld(seed, rings);
const render = createRenderer(canvas, seed, rings);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

if (shot) {
  stageShot(shot, world, render, hud);
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  let crashAt = 0;

  function startGame() {
    audio.unlock();
    resetFlight(world);
    render.ringGroup.children.forEach((child) => {
      if (child.geometry?.type === 'TorusGeometry') child.material = child.userData.ringMat;
    });
    screen = SCREEN_PLAY;
    hud.showScreen('');
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    hud.showScreen(hud.endScreen(world.state, best, won));
    if (won) audio.fanfare();
  }

  function step() {
    const s = world.state;
    const controls = {
      pitch: input.pitchInput(),
      roll: input.rollInput(),
      throttle: input.throttleInput(),
    };
    const events = stepWorld(world, STEP, controls);
    if (events & EVENT_RING) {
      const flown = world.rings.find((r) => r.flown && r.index === s.ringsFlown - 1);
      if (flown) markRingFlown(render.ringGroup, flown);
      audio.ring();
    }
    if (events & EVENT_CRASH) {
      audio.crash();
      crashAt = performance.now();
      if (s.lives <= 0) {
        endGame(false);
      } else {
        screen = SCREEN_TITLE;
        hud.showScreen(`<div class="card"><h1>CRASHED</h1>
          <p class="sub">The Kestrel met the ridge at ${Math.round(s.speed * 3.6)} km/h.</p>
          <p class="big">${s.lives} ${s.lives === 1 ? 'life' : 'lives'} left · Score ${s.score}</p>
          <p class="go">Press <b>Space</b> to get back in the air</p></div>`);
      }
    }
    if (events & EVENT_COMPLETE) audio.fanfare();
    if (events & EVENT_LANDED && s.complete && s.landed) endGame(true);
    audio.engine(s.throttle, s.speed / 132);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    elapsed += dt;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      world.state.message = muted ? 'Sound muted' : 'Sound on';
      world.state.messageAt = world.state.time;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        if (world.state.crashed) respawnAfterCrash(world);
        startGame();
      } else if (screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        hud.showScreen('');
      }
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      hud.showScreen(`<div class="card"><h1>PAUSED</h1>
        <p class="sub">Score ${world.state.score} · Rings ${world.state.ringsFlown}/10 · ${Math.round(world.state.fuel)}% fuel</p>
        <p class="go">Press <b>P</b> or <b>Space</b> to keep flying</p></div>`);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      hud.showScreen('');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) startGame();

    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_TITLE && !world.state.crashed && world.state.time === 0) {
      // Idle drift on the title screen: the plane sits on the runway, clouds move.
    }

    if (screen === SCREEN_TITLE && !world.state.crashed) {
      hud.showScreen(hud.titleScreen(best));
    }
    render.frame(world.state, dt, elapsed);
    hud.update(world.state, nextRing(world.rings));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      hud.showScreen(`<div class="card"><h1>PAUSED</h1><p class="go">Press <b>P</b> or <b>Space</b> to keep flying</p></div>`);
    }
  });

  hud.showScreen(hud.titleScreen(best));
  requestAnimationFrame(frame);
}
