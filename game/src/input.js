// Keyboard and mouse input. Arrows or WASD steer, Shift/Ctrl (or W/S) work the
// throttle, Space confirms, P pauses, M mutes. The mouse steers too: hold the
// left button and move, or just move it — the plane follows the pointer.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 0;
  let mouseActive = false;
  let mouseDown = false;

  function keyOf(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(keyOf(e));
    if (e.code === 'Space' || e.code === 'Enter') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
    if (e.code === 'KeyM') actions |= ACTION_MUTE;
    if (e.code === 'KeyR') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyOf(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseActive = true;
  });
  canvas.addEventListener('mousedown', () => { mouseDown = true; });
  window.addEventListener('mouseup', () => { mouseDown = false; });
  canvas.addEventListener('mouseleave', () => { mouseActive = false; });
  canvas.addEventListener('click', () => { actions |= ACTION_CONFIRM; });

  function pitchInput() {
    let v = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) v -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) v += 1;
    return v;
  }
  function rollInput() {
    let v = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) v -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) v += 1;
    if (mouseActive && mouseDown) v += mouseX * 1.4;
    return Math.max(-1, Math.min(1, v));
  }
  function throttleInput() {
    let v = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) v += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) v -= 1;
    return v;
  }

  return {
    pitchInput,
    rollInput,
    throttleInput,
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
