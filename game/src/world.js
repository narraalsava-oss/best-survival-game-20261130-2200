// The vale itself: what grows in it, what the player builds in it, and the
// one fixed step that advances everything — clock, hunger, gathering,
// crafting, wisps and weather — from the actions the player took.
import {
  BUSH_BERRIES_PER_PICK, BUSH_PICKS, BUSH_REGROW_SECONDS, CAMPFIRE_FUEL_SECONDS,
  DAY_LENGTH, EVENT_BANISH, EVENT_CRAFT, EVENT_NONE, EVENT_OVER, EVENT_PICKUP,
  GATHER_RANGE, GATHER_SECONDS, HEALTH_REGEN_HUNGER_FLOOR,
  HEALTH_REGEN_PER_SECOND, HUNGER_DRAIN_PER_SECOND, MAX_HEALTH, MAX_HUNGER, MEAL_BERRIES,
  PLAYER_SPEED, ROCK_HITS, ROCK_REGROW_SECONDS, ROCK_STONE_PER_HIT,
  STARVE_DAMAGE_PER_SECOND, SWING_COOLDOWN, TREE_CHOPS,
  TREE_REGROW_SECONDS, TREE_WOOD_PER_CHOP, WISP_SPAWN_INTERVAL, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { daylightAt, isNight, planRain, rainingAt } from './daynight.js';
import { craftCampfire, craftMeal, craftTorch, eatBerry, eatMeal } from './crafting.js';
import { spawnWisp, stepWisps } from './creatures.js';

let nextResourceId = 1;

function scatter(random, count, margin, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = random.range(margin, WORLD_WIDTH - margin);
    const y = random.range(margin, WORLD_HEIGHT - margin);
    let ok = true;
    for (let i = 0; i < avoid.length; i += 1) {
      const dx = x - avoid[i].x;
      const dy = y - avoid[i].y;
      if (dx * dx + dy * dy < 130 * 130) { ok = false; break; }
    }
    for (let i = 0; i < spots.length; i += 1) {
      const dx = x - spots[i].x;
      const dy = y - spots[i].y;
      if (dx * dx + dy * dy < 95 * 95) { ok = false; break; }
    }
    if (ok) spots.push({ x, y });
  }
  return spots;
}

function makeResource(kind, x, y, random) {
  const base = { id: nextResourceId, kind, x, y, regrowAt: 0, sway: random.range(0, Math.PI * 2) };
  nextResourceId += 1;
  if (kind === 'tree') return { ...base, amount: TREE_CHOPS, maxAmount: TREE_CHOPS, size: random.range(26, 40) };
  if (kind === 'rock') return { ...base, amount: ROCK_HITS, maxAmount: ROCK_HITS, size: random.range(20, 30) };
  return { ...base, amount: BUSH_PICKS, maxAmount: BUSH_PICKS, size: random.range(20, 28) };
}

export function createWorld(random) {
  const centre = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  const resources = [];
  for (const spot of scatter(random, 42, 90, [centre])) resources.push(makeResource('tree', spot.x, spot.y, random));
  for (const spot of scatter(random, 22, 90, [centre])) resources.push(makeResource('rock', spot.x, spot.y, random));
  for (const spot of scatter(random, 16, 90, [centre])) resources.push(makeResource('bush', spot.x, spot.y, random));
  const flowers = [];
  for (let i = 0; i < 90; i += 1) {
    flowers.push({
      x: random.range(40, WORLD_WIDTH - 40),
      y: random.range(40, WORLD_HEIGHT - 40),
      hue: random.pick(['#e8a2c0', '#f2d06b', '#b7a6f2', '#f08a5c']),
      size: random.range(3, 6),
    });
  }
  const patches = [];
  for (let i = 0; i < 70; i += 1) {
    patches.push({
      x: random.range(0, WORLD_WIDTH),
      y: random.range(0, WORLD_HEIGHT),
      rx: random.range(60, 220),
      ry: random.range(40, 140),
      shade: random.pick(['#5d8a43', '#6b9a4c', '#547e3c', '#7aa355']),
    });
  }
  return {
    random,
    state: freshState(random, resources, flowers, patches, centre),
    resources,
    flowers,
    patches,
  };
}

function freshState(random, resources, flowers, patches, centre) {
  return {
    time: 0,
    day: 1,
    daylight: 1,
    player: {
      x: centre.x, y: centre.y, facingX: 0, facingY: 1, walkPhase: 0, moving: false,
      hp: MAX_HEALTH, hunger: MAX_HUNGER,
      inv: { wood: 0, stone: 0, berries: 0, meal: 0, torch: 0 },
      torchLit: false, swingTimer: 0, hurtTimer: 0, swingAngle: 0,
      gather: null, moveTarget: null, dead: false,
    },
    resources,
    flowers,
    patches,
    campfires: [],
    wisps: [],
    stats: { gathered: 0, crafted: 0, banished: 0, eaten: 0, daysSurvived: 0 },
    showers: planRain(random, 12),
    rain: null,
    messages: [],
    ui: { craftOpen: false },
    wispTimer: 6,
    objective: 'Gather wood and stone — build a campfire before nightfall.',
  };
}

export function resetWorld(world) {
  nextResourceId = 1;
  const centre = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  const random = world.random;
  const resources = [];
  for (const spot of scatter(random, 42, 90, [centre])) resources.push(makeResource('tree', spot.x, spot.y, random));
  for (const spot of scatter(random, 22, 90, [centre])) resources.push(makeResource('rock', spot.x, spot.y, random));
  for (const spot of scatter(random, 16, 90, [centre])) resources.push(makeResource('bush', spot.x, spot.y, random));
  world.resources = resources;
  world.state = freshState(random, resources, world.flowers, world.patches, centre);
}

function nearestResource(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (let i = 0; i < state.resources.length; i += 1) {
    const r = state.resources[i];
    if (r.amount <= 0) continue;
    const dx = r.x - x;
    const dy = r.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function say(state, text, seconds) {
  state.messages.push({ text, until: state.time + (seconds || 4) });
  if (state.messages.length > 3) state.messages.shift();
}

function finishGather(state, resource) {
  const p = state.player;
  if (resource.kind === 'tree') {
    p.inv.wood += TREE_WOOD_PER_CHOP;
    say(state, `+${TREE_WOOD_PER_CHOP} wood`, 2.5);
  } else if (resource.kind === 'rock') {
    p.inv.stone += ROCK_STONE_PER_HIT;
    say(state, `+${ROCK_STONE_PER_HIT} stone`, 2.5);
  } else {
    p.inv.berries += BUSH_BERRIES_PER_PICK;
    say(state, `+${BUSH_BERRIES_PER_PICK} emberberries`, 2.5);
  }
  resource.amount -= 1;
  state.stats.gathered += 1;
  if (resource.amount <= 0) {
    const delay = resource.kind === 'tree' ? TREE_REGROW_SECONDS : resource.kind === 'rock' ? ROCK_REGROW_SECONDS : BUSH_REGROW_SECONDS;
    resource.regrowAt = state.time + delay;
  }
}

/**
 * Advance the world one fixed step. `act` carries this step's player intent:
 * {dx, dy, gather, swing, eatBerry, eatMeal, toggleTorch, toggleCraft,
 *  craft: 'campfire'|'torch'|'meal'|null, clickX, clickY, clickResource}.
 * Returns an event bitmask.
 */
export function stepWorld(world, act, dt) {
  const state = world.state;
  const p = state.player;
  let events = EVENT_NONE;
  if (p.dead) return EVENT_OVER;

  state.time += dt;
  state.day = Math.floor(state.time / DAY_LENGTH) + 1;
  state.daylight = daylightAt(state.time % DAY_LENGTH);
  state.rain = rainingAt(state.showers, state.time);
  state.messages = state.messages.filter((m) => m.until > state.time);

  // --- hunger and health -------------------------------------------------
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SECOND * dt);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DAMAGE_PER_SECOND * dt;
    if (state.time % 1 < dt) say(state, 'Starving! Eat something!', 1.2);
  } else if (p.hunger > HEALTH_REGEN_HUNGER_FLOOR && p.hp < MAX_HEALTH) {
    p.hp = Math.min(MAX_HEALTH, p.hp + HEALTH_REGEN_PER_SECOND * dt);
  }
  p.swingTimer = Math.max(0, p.swingTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);

  // --- eating, torch, craft panel ---------------------------------------
  if (act.eatBerry) events |= eatBerry(state) ? EVENT_PICKUP : EVENT_NONE;
  if (act.eatMeal) events |= eatMeal(state) ? EVENT_PICKUP : EVENT_NONE;
  if (act.toggleTorch) {
    if (p.inv.torch > 0) {
      p.torchLit = !p.torchLit;
      say(state, p.torchLit ? 'Torch lit — the dark keeps its distance.' : 'Torch put out.', 2.5);
    } else say(state, 'No torch yet — craft one from 2 wood.', 3);
  }
  if (act.toggleCraft) state.ui.craftOpen = !state.ui.craftOpen;
  if (act.craft === 'campfire') events |= craftCampfire(state) ? EVENT_CRAFT : EVENT_NONE;
  if (act.craft === 'torch') events |= craftTorch(state) ? EVENT_CRAFT : EVENT_NONE;
  if (act.craft === 'meal') events |= craftMeal(state) ? EVENT_CRAFT : EVENT_NONE;

  // --- mouse: click a resource to walk to it, click ground to walk there -
  if (act.clickResource) {
    p.moveTarget = { x: act.clickResource.x, y: act.clickResource.y, resource: act.clickResource };
  } else if (act.clickX !== undefined) {
    p.moveTarget = { x: act.clickX, y: act.clickY, resource: null };
    p.gather = null;
  }

  // --- movement -----------------------------------------------------------
  let dx = act.dx || 0;
  let dy = act.dy || 0;
  if (p.moveTarget) {
    const tx = p.moveTarget.x - p.x;
    const ty = p.moveTarget.y - p.y;
    const dist = Math.hypot(tx, ty);
    const stopAt = p.moveTarget.resource ? GATHER_RANGE * 0.8 : 10;
    if (dist > stopAt) {
      dx = tx / dist;
      dy = ty / dist;
    } else {
      if (p.moveTarget.resource && p.moveTarget.resource.amount > 0) {
        p.gather = { resource: p.moveTarget.resource, progress: p.gather ? p.gather.progress : 0 };
      }
      p.moveTarget = null;
    }
  }
  const moving = dx !== 0 || dy !== 0;
  if (moving) {
    const len = Math.hypot(dx, dy);
    p.x = Math.min(WORLD_WIDTH - 24, Math.max(24, p.x + (dx / len) * PLAYER_SPEED * dt));
    p.y = Math.min(WORLD_HEIGHT - 24, Math.max(24, p.y + (dy / len) * PLAYER_SPEED * dt));
    p.facingX = dx / len;
    p.facingY = dy / len;
    p.walkPhase += dt * 9;
    p.moving = true;
    p.gather = null;
  } else {
    p.moving = false;
  }

  // --- gathering ----------------------------------------------------------
  if (act.gather && !p.gather) {
    const near = nearestResource(state, p.x, p.y, GATHER_RANGE);
    if (near) p.gather = { resource: near, progress: 0 };
  }
  if (p.gather) {
    const r = p.gather.resource;
    const dist = Math.hypot(r.x - p.x, r.y - p.y);
    if (r.amount <= 0 || dist > GATHER_RANGE + 12) {
      p.gather = null;
    } else {
      p.gather.progress += dt / GATHER_SECONDS;
      if (p.gather.progress >= 1) {
        finishGather(state, r);
        events |= EVENT_PICKUP;
        p.gather = act.gather ? { resource: r.amount > 0 ? r : null, progress: 0 } : null;
        if (p.gather && !p.gather.resource) p.gather = null;
      }
    }
  }

  // --- swing --------------------------------------------------------------
  if (act.swing && p.swingTimer <= 0) {
    p.swingTimer = SWING_COOLDOWN;
    p.swingAngle = Math.atan2(p.facingY, p.facingX);
    events |= stepWispsSwing(state);
  }

  // --- regrowth -----------------------------------------------------------
  for (let i = 0; i < state.resources.length; i += 1) {
    const r = state.resources[i];
    if (r.amount <= 0 && r.regrowAt > 0 && state.time >= r.regrowAt) {
      r.amount = r.maxAmount;
      r.regrowAt = 0;
    }
  }

  // --- campfires burn down ------------------------------------------------
  for (let i = state.campfires.length - 1; i >= 0; i -= 1) {
    state.campfires[i].fuel -= dt;
    if (state.campfires[i].fuel <= 0) {
      state.campfires.splice(i, 1);
      say(state, 'A campfire burned out.', 3);
    }
  }

  // --- wisps ---------------------------------------------------------------
  if (isNight(state.time % DAY_LENGTH)) {
    state.wispTimer -= dt;
    const cap = 2 + Math.min(4, state.day);
    if (state.wispTimer <= 0 && state.wisps.length < cap) {
      spawnWisp(world, state);
      state.wispTimer = WISP_SPAWN_INTERVAL * world.random.range(0.7, 1.3);
    }
  }
  const wispEvents = stepWisps(world, state, dt);
  events |= wispEvents;

  // --- objective line ------------------------------------------------------
  if (state.campfires.length === 0 && p.inv.wood < 5) {
    state.objective = 'Gather wood and stone — build a campfire before nightfall.';
  } else if (state.campfires.length === 0) {
    state.objective = 'Press 1 to build a campfire — night is coming.';
  } else if (state.daylight < 0.75) {
    state.objective = 'Night! Stay near the firelight — wisps fear the flame.';
  } else {
    state.objective = 'Daylight is safe. Gather, cook a meal, keep the fire fed.';
  }

  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    state.stats.daysSurvived = state.day - 1;
    return events | EVENT_OVER;
  }
  return events;
}

/** The stick swing: banish wisps caught in the arc in front of the player. */
function stepWispsSwing(state) {
  const p = state.player;
  let events = EVENT_NONE;
  for (let i = state.wisps.length - 1; i >= 0; i -= 1) {
    const w = state.wisps[i];
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 86 + 18) continue;
    let angle = Math.atan2(dy, dx) - p.swingAngle;
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    if (Math.abs(angle) > 1.9) continue;
    w.hp -= 1;
    const push = 150 / Math.max(30, dist);
    w.x += dx * push * 0.12;
    w.y += dy * push * 0.12;
    if (w.hp <= 0) {
      state.wisps.splice(i, 1);
      state.stats.banished += 1;
      events |= EVENT_BANISH;
      say(state, 'Wisp banished!', 2);
    }
  }
  return events;
}
