// Keyboard + mouse controls. Arrows/WASD fly, R/F throttle, drag steers.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, throttle: 0 };
  let drag = null;
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    hooks.key(e.key.toLowerCase());
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    input.roll = Math.max(-1, Math.min(1, (e.clientX - drag.x) / 130));
    input.pitch = Math.max(-1, Math.min(1, (drag.y - e.clientY) / 130));
  });
  const end = () => { drag = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  input.poll = () => {
    if (!drag) {
      input.roll = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      input.pitch = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
    }
    input.throttle = (keys.has('r') || keys.has('shift') ? 1 : 0) - (keys.has('f') || keys.has('control') ? 1 : 0);
    return input;
  };
  return input;
}
