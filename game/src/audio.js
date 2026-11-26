// Synthesised sound only — no audio files. A low engine drone whose pitch
// follows the throttle, a chime when a ring is flown, a thud on a crash and a
// little fanfare when the course is finished. Mute with M.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(lowpass);
      lowpass.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch {
      ctx = null;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    engine(throttle, speed01) {
      if (!ctx || !engineOsc || muted) {
        if (engineGain) engineGain.gain.value = 0;
        return;
      }
      engineOsc.frequency.value = 48 + throttle * 55 + speed01 * 22;
      engineGain.gain.value = 0.045 + throttle * 0.05;
    },
    ring() {
      tone(880, 0.22, 'sine', 0.22);
      tone(1318, 0.3, 'sine', 0.18, 0.09);
    },
    crash() {
      tone(90, 0.5, 'triangle', 0.4);
      tone(55, 0.7, 'sawtooth', 0.25, 0.05);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.12));
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
  };
}
