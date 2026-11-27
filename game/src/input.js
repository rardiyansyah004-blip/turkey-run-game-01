// Keyboard, mouse and touch input. All moves are one-shot presses, queued as bit
// flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice. The v2 controls: Left/Right (or A/D) change lane,
// Up/W/Space jumps, Down/S ducks/slides, Enter confirms, P pauses, M mutes.
// A tap on the canvas jumps while running and starts or restarts on the title
// and end screens; swipes steer (left/right lane, up jump, down duck). A tap is
// only fired on pointer-up, after the gesture is known to be a tap — otherwise
// a swipe down to duck would also queue the jump from pointer-down, and the
// turkey would jump instead of sliding. The on-screen pause and mute buttons
// are hit-tested by the loop, which asks takePointer() whether the latest
// presses came from a pointer at all — a keyboard Space must never mute just
// because the mouse happens to rest on the mute button.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_MUTE = 8;
export const ACTION_LEFT = 16;
export const ACTION_RIGHT = 32;
export const ACTION_SLIDE = 64;

const JUMP_KEYS = new Set(['ArrowUp', 'KeyW', 'Space']);
const SLIDE_KEYS = new Set(['ArrowDown', 'KeyS']);
const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const CONFIRM_KEYS = new Set(['Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

/** Pixels a pointer must travel to count as a swipe rather than a tap. */
const SWIPE_PX = 50;
/** A press longer than this is a hold, not a tap, and jumps nothing. */
const TAP_MS = 400;

export function createInput(canvas) {
  let actions = 0;
  /** True when a pointer press contributed to the actions waiting to be taken. */
  let pointerDown = false;
  /** Last pointer position in canvas CSS pixels, for button hit tests. */
  let pointer = { x: -1, y: -1 };
  /** Where the current pointer gesture started, for swipe detection. */
  let gestureStart = null;
  let gestureTime = 0;
  let gestureFired = { left: false, right: false, up: false, down: false };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (JUMP_KEYS.has(event.code)) actions |= ACTION_JUMP;
    else if (SLIDE_KEYS.has(event.code)) actions |= ACTION_SLIDE;
    else if (LEFT_KEYS.has(event.code)) actions |= ACTION_LEFT;
    else if (RIGHT_KEYS.has(event.code)) actions |= ACTION_RIGHT;
    else if (CONFIRM_KEYS.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE_KEYS.has(event.code)) actions |= ACTION_PAUSE;
    else if (MUTE_KEYS.has(event.code)) actions |= ACTION_MUTE;
    else return;
    event.preventDefault();
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (event) => {
    pointer = canvasPoint(event);
    pointerDown = true;
    gestureStart = pointer;
    gestureTime = performance.now();
    gestureFired = { left: false, right: false, up: false, down: false };
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = canvasPoint(event);
    if (!gestureStart) return;
    const dx = pointer.x - gestureStart.x;
    const dy = pointer.y - gestureStart.y;
    if (dx > SWIPE_PX && !gestureFired.right) {
      gestureFired.right = true;
      actions |= ACTION_RIGHT;
    } else if (dx < -SWIPE_PX && !gestureFired.left) {
      gestureFired.left = true;
      actions |= ACTION_LEFT;
    }
    if (dy > SWIPE_PX && !gestureFired.down) {
      gestureFired.down = true;
      actions |= ACTION_SLIDE;
    } else if (dy < -SWIPE_PX && !gestureFired.up) {
      gestureFired.up = true;
      actions |= ACTION_JUMP;
    }
  });
  function endGesture() {
    if (!gestureStart) return;
    const moved = Math.hypot(pointer.x - gestureStart.x, pointer.y - gestureStart.y);
    const quick = performance.now() - gestureTime < TAP_MS;
    const swiped = gestureFired.left || gestureFired.right || gestureFired.up || gestureFired.down;
    // A quick, near-stationary press is a tap: jump (and confirm on menus).
    if (!swiped && quick && moved < 12) actions |= ACTION_JUMP | ACTION_CONFIRM;
    gestureStart = null;
  }
  canvas.addEventListener('pointerup', endGesture);
  canvas.addEventListener('pointercancel', () => {
    gestureStart = null;
  });

  return {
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
