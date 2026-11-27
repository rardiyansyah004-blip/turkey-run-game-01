// input.js — keyboard (and click) input for Wattle's Great Escape.
// One file, one job: track which keys are held, expose edge-triggered
// actions, and keep the game code free of DOM event plumbing.

export function createInput() {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: consumed by takePressed()
  const callbacks = { onAnyKey: null, onRestart: null, onMute: null };

  function keyName(e) {
    // Always lowercase: 'Enter', 'Shift', 'ArrowUp' arrive capitalised,
    // and the game compares against lowercase names.
    const k = e.key.toLowerCase();
    if (k === ' ') return 'space';
    return k;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if (['space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat) pressed.add(k);
    keys.add(k);
    if (callbacks.onAnyKey) callbacks.onAnyKey(k);
  }

  function onKeyUp(e) {
    keys.delete(keyName(e));
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  return {
    // Held keys: movement reads these every frame.
    get moveX() {
      let x = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      return x;
    },
    get moveZ() {
      let z = 0;
      if (keys.has('w') || keys.has('arrowup')) z -= 1;
      if (keys.has('s') || keys.has('arrowdown')) z += 1;
      return z;
    },
    get sprint() { return keys.has('shift'); },
    // Edge-triggered actions: true once per key press.
    takePressed(name) {
      if (pressed.has(name)) { pressed.delete(name); return true; }
      return false;
    },
    clearPressed() { pressed.clear(); },
    onAnyKey(fn) { callbacks.onAnyKey = fn; },
  };
}
