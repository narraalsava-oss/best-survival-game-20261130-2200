// The night's threat: gloom wisps. They rise after dark, drift toward the
// player's warmth, and fear firelight — a campfire's circle and a lit torch
// both hold them back, and daylight burns them away.
import {
  CAMPFIRE_SAFE_RADIUS, DAY_LENGTH, EVENT_HIT, PLAYER_HURT_COOLDOWN, TORCH_SAFE_RADIUS, WISP_HIT_POINTS,
  WISP_SPEED, WISP_TOUCH_DAMAGE, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { daylightAt } from './daynight.js';

function nearestLight(state, x, y) {
  let best = Infinity;
  for (let i = 0; i < state.campfires.length; i += 1) {
    const f = state.campfires[i];
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < CAMPFIRE_SAFE_RADIUS && d < best) best = d;
  }
  const p = state.player;
  if (p.torchLit && p.inv.torch > 0) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < TORCH_SAFE_RADIUS && d < best) best = d;
  }
  return best;
}

export function spawnWisp(world, state) {
  const p = state.player;
  const angle = world.random.range(0, Math.PI * 2);
  const dist = world.random.range(420, 620);
  const x = Math.min(WORLD_WIDTH - 30, Math.max(30, p.x + Math.cos(angle) * dist));
  const y = Math.min(WORLD_HEIGHT - 30, Math.max(30, p.y + Math.sin(angle) * dist));
  state.wisps.push({
    x, y,
    hp: WISP_HIT_POINTS,
    phase: world.random.range(0, Math.PI * 2),
    wobble: world.random.range(0.6, 1.4),
    hitTimer: 0,
  });
}

/** Move the wisps, burn them at dawn, let them touch the player. */
export function stepWisps(world, state, dt) {
  const p = state.player;
  let events = 0;
  const daylight = daylightAt(state.time % DAY_LENGTH);
  for (let i = state.wisps.length - 1; i >= 0; i -= 1) {
    const w = state.wisps[i];
    w.phase += dt * 2.2;
    w.hitTimer = Math.max(0, w.hitTimer - dt);
    if (daylight > 0.35) {
      // Dawn burns the wisps away.
      state.wisps.splice(i, 1);
      continue;
    }
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const light = nearestLight(state, w.x, w.y);
    let vx = 0;
    let vy = 0;
    if (light < Infinity) {
      // Firelight pushes them back out of the safe circle.
      vx = -dx / dist;
      vy = -dy / dist;
    } else {
      vx = dx / dist;
      vy = dy / dist;
    }
    const wobbleX = Math.cos(w.phase) * 0.5;
    const wobbleY = Math.sin(w.phase * 1.3) * 0.5;
    const speed = WISP_SPEED * w.wobble;
    w.x = Math.min(WORLD_WIDTH - 20, Math.max(20, w.x + (vx + wobbleX * 0.4) * speed * dt));
    w.y = Math.min(WORLD_HEIGHT - 20, Math.max(20, w.y + (vy + wobbleY * 0.4) * speed * dt));
    if (dist < 30 && p.hurtTimer <= 0) {
      p.hp -= WISP_TOUCH_DAMAGE;
      p.hurtTimer = PLAYER_HURT_COOLDOWN;
      events |= EVENT_HIT;
      state.messages.push({ text: `A wisp bit you! -${WISP_TOUCH_DAMAGE} health`, until: state.time + 2 });
    }
  }
  return events;
}
