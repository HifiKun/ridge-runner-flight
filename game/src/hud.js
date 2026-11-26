// The HUD: lit instruments over the 3D view — altitude, speed and heading,
// an artificial horizon, throttle and fuel gauges, the ring count and the
// timer — plus the title, pause and end screens. All DOM, drawn over the canvas.
// Altitude reads above ground level, from the terrain height under the plane.
import { PALETTE, RINGS } from './config.js';
import { heightAt } from './terrain.js';

export function createHud(root) {
  root.innerHTML = `
  <div id="hud" class="hud">
    <div class="panel gauges">
      <div class="gauge"><span class="label">ALT</span><span class="value" id="hud-alt">0</span><span class="unit">m</span></div>
      <div class="gauge"><span class="label">SPD</span><span class="value" id="hud-spd">0</span><span class="unit">km/h</span></div>
      <div class="gauge"><span class="label">HDG</span><span class="value" id="hud-hdg">000°</span></div>
    </div>
    <div class="panel horizon-box">
      <canvas id="hud-horizon" width="150" height="110"></canvas>
      <div class="horizon-caption">ATTITUDE</div>
    </div>
    <div class="panel right">
      <div class="row"><span class="label">SCORE</span><span class="value" id="hud-score">0</span></div>
      <div class="row"><span class="label">RINGS</span><span class="value" id="hud-rings">0/${RINGS.count}</span></div>
      <div class="row"><span class="label">TIME</span><span class="value" id="hud-time">0:00</span></div>
      <div class="bar"><span class="label">THR</span><div class="track"><div id="hud-thr" class="fill thr"></div></div></div>
      <div class="bar"><span class="label">FUEL</span><div class="track"><div id="hud-fuel" class="fill fuel"></div></div></div>
      <div class="row"><span class="label">LIVES</span><span class="value" id="hud-lives">✈ ✈ ✈</span></div>
    </div>
    <div id="hud-compass" class="compass"></div>
    <div id="hud-msg" class="msg"></div>
    <div id="hud-next" class="next"></div>
    <div class="hint">Arrows / WASD fly · Shift throttle up · Ctrl throttle down · Mouse: hold + move to bank · P pause · M mute</div>
  </div>
  <div id="screen" class="screen"></div>`;

  const el = (id) => root.querySelector(`#${id}`);
  const horizon = el('hud-horizon').getContext('2d');

  function drawHorizon(pitch, roll) {
    const w = 150;
    const h = 110;
    const cx = w / 2;
    const cy = h / 2;
    horizon.save();
    horizon.clearRect(0, 0, w, h);
    horizon.beginPath();
    horizon.arc(cx, cy, 52, 0, Math.PI * 2);
    horizon.clip();
    horizon.translate(cx, cy);
    horizon.rotate(-roll);
    horizon.translate(0, pitch * 90);
    horizon.fillStyle = '#3f8fd2';
    horizon.fillRect(-60, -60, 120, 60);
    horizon.fillStyle = '#7a5a34';
    horizon.fillRect(-60, 0, 120, 60);
    horizon.strokeStyle = '#fff';
    horizon.lineWidth = 2;
    horizon.beginPath();
    horizon.moveTo(-60, 0);
    horizon.lineTo(60, 0);
    horizon.stroke();
    horizon.restore();
    horizon.strokeStyle = '#ffc93c';
    horizon.lineWidth = 3;
    horizon.beginPath();
    horizon.moveTo(cx - 26, cy);
    horizon.lineTo(cx - 8, cy);
    horizon.moveTo(cx + 8, cy);
    horizon.lineTo(cx + 26, cy);
    horizon.moveTo(cx, cy - 4);
    horizon.lineTo(cx, cy + 4);
    horizon.stroke();
    horizon.strokeStyle = 'rgba(255,255,255,0.85)';
    horizon.lineWidth = 2;
    horizon.beginPath();
    horizon.arc(cx, cy, 52, 0, Math.PI * 2);
    horizon.stroke();
  }

  function compass(headingDeg) {
    const marks = [];
    for (let d = -60; d <= 60; d += 15) {
      const deg = ((Math.round(headingDeg) + d + 360) % 360);
      const label = deg % 90 === 0 ? ['N', 'E', 'S', 'W'][deg / 90] : String(deg).padStart(3, '0');
      marks.push(`<span class="${d === 0 ? 'cur' : ''}">${label}</span>`);
    }
    el('hud-compass').innerHTML = marks.join('');
  }

  function fmtTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function update(state, target) {
    const agl = Math.max(0, state.y - heightAt(state.x, state.z));
    el('hud-alt').textContent = String(Math.round(agl * 3.2));
    el('hud-spd').textContent = String(Math.round(state.speed * 3.6));
    const hdg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
    el('hud-hdg').textContent = `${String(Math.round(hdg)).padStart(3, '0')}°`;
    el('hud-score').textContent = String(state.score);
    el('hud-rings').textContent = `${state.ringsFlown}/${RINGS.count}`;
    el('hud-time').textContent = fmtTime(state.time);
    el('hud-thr').style.width = `${Math.round(state.throttle * 100)}%`;
    const fuelEl = el('hud-fuel');
    fuelEl.style.width = `${Math.round(state.fuel)}%`;
    fuelEl.classList.toggle('low', state.fuel < 25);
    el('hud-lives').textContent = '✈ '.repeat(Math.max(0, state.lives)).trim() || '—';
    const msg = state.time - state.messageAt < 3.5 ? state.message : '';
    el('hud-msg').textContent = msg;
    el('hud-next').textContent = target
      ? `NEXT RING → ${Math.round(Math.hypot(target.x - state.x, target.z - state.z))}m · ${Math.round(Math.max(0, target.y - heightAt(target.x, target.z)) * 3.2)}m alt`
      : 'COURSE COMPLETE — land on the runway!';
    drawHorizon(state.pitch, state.roll);
    compass(hdg);
  }

  function showScreen(html) {
    el('screen').innerHTML = html;
    el('screen').style.display = html ? 'flex' : 'none';
  }

  function titleScreen(best) {
    return `<div class="card">
      <h1>RIDGE RUNNER</h1>
      <p class="sub">Kestrel Courier · a low-poly flight game</p>
      <p>Fly the valley course: thread all <b>10 golden rings</b>, mind your fuel,
      and bring the Kestrel home to the runway. Gentle landings only — the ridge
      is not forgiving.</p>
      <p class="keys">Arrows / WASD — pitch &amp; bank &nbsp;·&nbsp; Shift / Ctrl — throttle<br>
      Mouse (hold + move) — bank &nbsp;·&nbsp; P — pause &nbsp;·&nbsp; M — mute</p>
      ${best > 0 ? `<p class="best">BEST SCORE ${best}</p>` : ''}
      <p class="go">Press <b>Space</b> or click to fly</p>
    </div>`;
  }

  function endScreen(state, best, won) {
    return `<div class="card">
      <h1>${won ? 'COURSE COMPLETE' : 'FLIGHT OVER'}</h1>
      <p class="sub">${won ? 'Every ring flown — the Kestrel is a legend of the valley.' : 'The Kestrel is down. The valley keeps its secrets.'}</p>
      <p class="big">SCORE ${state.score} · RINGS ${state.ringsFlown}/${RINGS.count} · TIME ${fmtTime(state.time)}</p>
      ${state.score > best ? '<p class="best">NEW BEST SCORE!</p>' : `<p class="best">BEST ${Math.max(best, state.score)}</p>`}
      <p class="go">Press <b>Space</b> to fly again</p>
    </div>`;
  }

  return { update, showScreen, titleScreen, endScreen };
}

export const HUD_CSS = `
.hud { position: fixed; inset: 0; pointer-events: none; font-family: ${PALETTE ? 'system-ui, sans-serif' : ''}; color: #eaf6ff; text-shadow: 0 1px 3px rgba(0,0,0,.7); z-index: 5; }
.panel { position: absolute; background: rgba(8, 20, 32, 0.55); border: 1px solid rgba(234,246,255,.35); border-radius: 10px; padding: 10px 14px; backdrop-filter: blur(2px); }
.gauges { top: 14px; left: 14px; display: flex; gap: 18px; }
.gauge { display: flex; flex-direction: column; align-items: center; min-width: 64px; }
.label { font-size: 11px; letter-spacing: 2px; color: #9fd8ef; }
.value { font-size: 26px; font-weight: 700; color: #eaf6ff; }
.unit { font-size: 11px; color: #9fd8ef; }
.horizon-box { top: 14px; left: 50%; transform: translateX(-50%); padding: 8px; text-align: center; }
.horizon-caption { font-size: 10px; letter-spacing: 3px; color: #9fd8ef; margin-top: 2px; }
.right { top: 14px; right: 14px; min-width: 190px; display: flex; flex-direction: column; gap: 6px; }
.right .row { display: flex; justify-content: space-between; gap: 12px; }
.right .value { font-size: 18px; }
.bar { display: flex; align-items: center; gap: 8px; }
.track { flex: 1; height: 10px; background: rgba(255,255,255,.18); border-radius: 5px; overflow: hidden; }
.fill { height: 100%; border-radius: 5px; }
.fill.thr { background: #4fc3f7; }
.fill.fuel { background: #37d67a; }
.fill.fuel.low { background: #ff5a4e; }
.compass { position: absolute; top: 182px; left: 50%; transform: translateX(-50%); display: flex; gap: 22px; font-size: 13px; font-weight: 600; background: rgba(8,20,32,.45); padding: 4px 14px; border-radius: 8px; }
.compass .cur { color: #ffc93c; font-size: 16px; }
.msg { position: absolute; top: 34%; left: 50%; transform: translateX(-50%); font-size: 26px; font-weight: 800; color: #ffc93c; text-align: center; white-space: nowrap; }
.next { position: absolute; bottom: 52px; left: 50%; transform: translateX(-50%); font-size: 15px; font-weight: 600; background: rgba(8,20,32,.55); padding: 6px 14px; border-radius: 8px; }
.hint { position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); font-size: 12px; color: rgba(234,246,255,.75); white-space: nowrap; }
.screen { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(4, 12, 20, 0.45); z-index: 10; }
.card { max-width: 560px; margin: 0 20px; background: rgba(8, 22, 36, 0.88); border: 1px solid rgba(255,201,60,.5); border-radius: 16px; padding: 28px 34px; color: #eaf6ff; text-align: center; font-family: system-ui, sans-serif; }
.card h1 { margin: 0 0 4px; font-size: 44px; letter-spacing: 6px; color: #ffc93c; }
.card .sub { margin: 0 0 14px; color: #9fd8ef; letter-spacing: 1px; }
.card p { line-height: 1.55; font-size: 15px; }
.card .keys { font-size: 13px; color: #cfe8f5; background: rgba(255,255,255,.06); border-radius: 8px; padding: 10px; }
.card .best { color: #37d67a; font-weight: 700; }
.card .big { font-size: 19px; font-weight: 700; }
.card .go { color: #ffc93c; font-weight: 700; font-size: 17px; }
`;
