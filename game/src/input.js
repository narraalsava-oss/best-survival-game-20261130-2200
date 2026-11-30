// Keyboard and mouse, read fresh every frame. Movement keys are held state;
// every other key is an edge — takeActions() returns it once, then clears it.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_SWING = 8;
export const ACTION_EAT_BERRY = 16;
export const ACTION_EAT_MEAL = 32;
export const ACTION_TORCH = 64;
export const ACTION_CRAFT_PANEL = 128;
export const ACTION_CRAFT_CAMPFIRE = 256;
export const ACTION_CRAFT_TORCH = 512;
export const ACTION_CRAFT_MEAL = 1024;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') queued |= ACTION_CONFIRM;
    if (event.code === 'Escape' || event.code === 'KeyP') queued |= ACTION_PAUSE;
    if (event.code === 'KeyE') queued |= ACTION_GATHER;
    if (event.code === 'KeyQ') queued |= ACTION_EAT_BERRY;
    if (event.code === 'KeyF') queued |= ACTION_EAT_MEAL;
    if (event.code === 'KeyT') queued |= ACTION_TORCH;
    if (event.code === 'KeyC') queued |= ACTION_CRAFT_PANEL;
    if (event.code === 'Digit1') queued |= ACTION_CRAFT_CAMPFIRE;
    if (event.code === 'Digit2') queued |= ACTION_CRAFT_TORCH;
    if (event.code === 'Digit3') queued |= ACTION_CRAFT_MEAL;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (event.button === 0) click = { x: mouse.x, y: mouse.y };
    if (event.button === 2) queued |= ACTION_SWING;
  }
  function onContextMenu(event) {
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    /** Held movement as a unit vector (0,0 when still). */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) { x += move[0]; y += move[1]; }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Is the gather key held down right now? */
    gatherHeld() {
      return held.has('KeyE');
    },
    /** Edge-triggered actions since the last call; clears them. */
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
    /** A click since the last call, in canvas pixels, or null. */
    takeClick() {
      const out = click;
      click = null;
      return out;
    },
    mouse() {
      return mouse;
    },
  };
}
