// Keyboard + mouse input. Held keys, one-shot presses, pointer position and clicks.
// Aurora Drift — core/input.js
export const ACTION = {
  THRUST: 1, LEFT: 2, RIGHT: 4, BRAKE: 8,
  SCAN: 16, MAP: 32, PAUSE: 64, DOCK: 128, CONFIRM: 256,
};

/** Create input state and bind DOM listeners (browser only; safe to construct in Node). */
export function createInput() {
  const input = {
    keys: new Set(),
    pressed: new Set(),   // one-shot: consumed by takePressed()
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    wheel: 0,
    attach(target) {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        if (!e.repeat) input.pressed.add(e.key.toLowerCase());
        input.keys.add(e.key.toLowerCase());
      });
      target.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
      target.addEventListener('blur', () => input.keys.clear());
      target.addEventListener('mousemove', (e) => {
        const r = target.getBoundingClientRect?.() ?? { left: 0, top: 0, width: 1280, height: 720 };
        input.mouse.x = ((e.clientX - r.left) / r.width) * 1280;
        input.mouse.y = ((e.clientY - r.top) / r.height) * 720;
      });
      target.addEventListener('mousedown', (e) => {
        input.mouse.down = true;
        const r = target.getBoundingClientRect?.() ?? { left: 0, top: 0, width: 1280, height: 720 };
        input.mouse.clickX = ((e.clientX - r.left) / r.width) * 1280;
        input.mouse.clickY = ((e.clientY - r.top) / r.height) * 720;
        input.mouse.clicked = true;
      });
      target.addEventListener('mouseup', () => { input.mouse.down = false; });
      target.addEventListener('wheel', (e) => { input.wheel += e.deltaY; }, { passive: true });
    },
  };
  return input;
}

export function held(input, key) { return input.keys.has(key); }

/** One-shot press: true once per physical keydown. */
export function pressed(input, key) {
  if (input.pressed.has(key)) { input.pressed.delete(key); return true; }
  return false;
}

/** Drain all pending one-shot presses (call once per frame). */
export function takePressed(input) {
  const out = new Set(input.pressed);
  input.pressed.clear();
  return out;
}

/** Held-key steering as ACTION flags. */
export function steering(input) {
  let a = 0;
  if (held(input, 'w') || held(input, 'arrowup')) a |= ACTION.THRUST;
  if (held(input, 'a') || held(input, 'arrowleft')) a |= ACTION.LEFT;
  if (held(input, 'd') || held(input, 'arrowright')) a |= ACTION.RIGHT;
  if (held(input, 's') || held(input, 'arrowdown') || held(input, ' ')) a |= ACTION.BRAKE;
  if (held(input, 'x')) a |= ACTION.SCAN;
  return a;
}
