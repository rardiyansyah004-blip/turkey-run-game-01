// Keyboard, mouse and touch input. Held keys steer between lanes; one-shot presses
// (jump, start/restart, pause, mute) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice. Clicks
// and taps on the canvas jump while running, and start or restart on the title and
// end screens; the on-screen pause and mute buttons are hit-tested by the loop,
// which asks takePointer() whether the latest presses came from a pointer at all —
// a keyboard Space must never mute just because the mouse happens to rest on the
// mute button.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_MUTE = 8;
export const ACTION_UP = 16;
export const ACTION_DOWN = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const JUMP = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  /** True when a pointer press contributed to the actions waiting to be taken. */
  let pointerDown = false;
  /** Last pointer position in canvas CSS pixels, for button hit tests. */
  let pointer = { x: -1, y: -1 };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) {
      up = true;
      if (!event.repeat) actions |= ACTION_UP;
    } else if (DOWN.has(event.code)) {
      down = true;
      if (!event.repeat) actions |= ACTION_DOWN;
    } else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (event) => {
    pointer = canvasPoint(event);
    pointerDown = true;
    actions |= ACTION_JUMP | ACTION_CONFIRM;
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = canvasPoint(event);
  });

  return {
    /** -1 for up, 1 for down, 0 for neither or both (held keys). */
    laneDirection() {
      return (down ? 1 : 0) - (up ? 1 : 0);
    },
    /** -1 for left, 1 for right, 0 for neither or both (held keys). */
    strafe() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    lastPointer() {
      return pointer;
    },
    /** Whether a pointer press is among the actions waiting to be taken. */
    takePointer() {
      const was = pointerDown;
      pointerDown = false;
      return was;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Queue an action from outside (the loop, handing presses back to step()). */
    queue(action) {
      actions |= action;
    },
  };
}
