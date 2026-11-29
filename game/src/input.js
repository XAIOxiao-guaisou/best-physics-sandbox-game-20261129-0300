// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start or
// restart, pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.
import { FIELD, TOOLS } from './config.js';
import { toolbarButtons } from './render.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, world, view, callbacks) {
  let actions = 0;
  const drag = { active: false, start: null, current: null, snap: null, startPoint: null };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = view.scale * (window.devicePixelRatio || 1);
    return {
      x: (event.clientX - rect.left) * (window.devicePixelRatio || 1) / scale - view.x / view.scale,
      y: (event.clientY - rect.top) * (window.devicePixelRatio || 1) / scale - view.y / view.scale,
    };
  }

  function toolbarHit(pos) {
    for (const button of toolbarButtons()) {
      if (pos.x >= button.x && pos.x <= button.x + button.w && pos.y >= button.y && pos.y <= button.y + button.h) {
        return button.id;
      }
    }
    return null;
  }

  function pressTool(id) {
    if (id === 'sample') callbacks.sample();
    else if (id === 'test') callbacks.launch();
    else if (id === 'play') callbacks.togglePause();
    else if (id === 'clear') callbacks.clear();
    else world.state.tool = id;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      return;
    }
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) world.state.tool = tool.id;
    else if (event.key === 't' || event.key === 'T') callbacks.launch();
    else if (event.key === 's' || event.key === 'S') callbacks.sample();
    else if (event.key === 'c' || event.key === 'C') callbacks.clear();
    else if (event.key === 'g' || event.key === 'G') callbacks.cycleGravity();
    else if (event.key === 'w' || event.key === 'W') callbacks.cycleWind();
    else if (event.key === 'r' || event.key === 'R') callbacks.reset();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const pos = toField(event);
    const hit = toolbarHit(pos);
    if (hit) {
      pressTool(hit);
      return;
    }
    if (pos.y > FIELD.toolbarY) return;
    const tool = world.state.tool;
    if (tool === 'ball') callbacks.dropBall(pos.x, pos.y);
    else if (tool === 'wheel') callbacks.dropWheel(pos.x, pos.y);
    else if (tool === 'bomb') callbacks.explode(pos.x, pos.y);
    else if (tool === 'erase') callbacks.erase(pos.x, pos.y);
    else if (tool === 'anchor') callbacks.anchor(pos.x, pos.y);
    else if (tool === 'plank') {
      drag.active = true;
      drag.start = pos;
      drag.current = pos;
      drag.tool = 'plank';
    } else {
      // beam / rope: drag from a joint (or a fresh point) to another.
      const snap = world.nearestPoint(pos.x, pos.y);
      drag.active = true;
      drag.start = snap ? { x: snap.x, y: snap.y } : pos;
      drag.startPoint = snap;
      drag.current = pos;
      drag.snap = snap;
      drag.tool = tool;
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!drag.active) return;
    const pos = toField(event);
    drag.current = pos;
    drag.snap = world.nearestPoint(pos.x, pos.y);
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!drag.active) return;
    const pos = toField(event);
    drag.active = false;
    if (drag.tool === 'plank') {
      const angle = Math.atan2(pos.y - drag.start.y, pos.x - drag.start.x);
      callbacks.plank((drag.start.x + pos.x) / 2, (drag.start.y + pos.y) / 2, angle);
    } else if (drag.tool === 'beam' || drag.tool === 'rope') {
      const end = world.nearestPoint(pos.x, pos.y);
      const endPos = end ? { x: end.x, y: end.y } : pos;
      if (Math.hypot(endPos.x - drag.start.x, endPos.y - drag.start.y) > 12) {
        callbacks.join(drag.start.x, drag.start.y, endPos.x, endPos.y, drag.tool);
      }
    }
    drag.start = null;
    drag.current = null;
    drag.snap = null;
  });

  window.addEventListener('blur', () => {
    drag.active = false;
    drag.start = null;
    drag.current = null;
  });

  return {
    drag,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
