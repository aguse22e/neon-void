// Keyboard and mouse input: arrows/WASD steer, Enter/Space/click confirms,
// P pauses, M mutes. Pointer position is tracked for mouse steering.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEY_VECTORS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  const pointer = { x: 0, y: 0, down: false };
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.code in KEY_VECTORS) {
      keys.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Enter' || event.code === 'Space') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.down = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    pointer.down = false;
  });

  return {
    keysVector() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const v = KEY_VECTORS[code];
        if (v) {
          x += v[0];
          y += v[1];
        }
      }
      if (x !== 0 && y !== 0) {
        const d = Math.sqrt(2);
        x /= d;
        y /= d;
      }
      return { x, y };
    },
    pointer() {
      return pointer;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
