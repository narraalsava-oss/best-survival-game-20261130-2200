// The screenshot scenes behind ?shot=start|play|craft|night. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a small autopilot — walk to the nearest thing worth gathering,
// gather it, build a campfire when the wood and stone are in hand, eat when
// hungry, swing when a wisp closes in — so every frame is what a real game
// looks like, and the same seed always gives the same frame.
import { GATHER_RANGE, STEP } from './config.js';
import { EVENT_OVER } from './config.js';
import { resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
const START_SECONDS = 4;
const PLAY_SECONDS = 32;
const CRAFT_SECONDS = 42;
const NIGHT_SECONDS = 71;
const END_LIMIT_SECONDS = 600;

/** The autopilot's intent for one step, from the world as it stands. */
function autopilot(state, fight) {
  const p = state.player;
  const act = { dx: 0, dy: 0, gather: false, swing: false, eatBerry: false, eatMeal: false, toggleTorch: false, toggleCraft: false, craft: null };
  // Eat before the belly empties.
  if (p.hunger < 55 && p.inv.berries > 0) act.eatBerry = true;
  if (p.hunger < 40 && p.inv.meal > 0) act.eatMeal = true;
  // Build the campfire as soon as the materials are in hand.
  if (state.campfires.length === 0 && p.inv.wood >= 5 && p.inv.stone >= 3) {
    act.craft = 'campfire';
    return act;
  }
  // A torch, once, for the walk home at dusk.
  if (p.inv.torch === 0 && p.inv.wood >= 2 && state.campfires.length > 0) act.craft = 'torch';
  // Cook a meal whenever the fire is close and the berries are in hand.
  if (p.inv.berries >= 3 && state.campfires.length > 0) {
    const f = state.campfires[0];
    if (Math.hypot(f.x - p.x, f.y - p.y) < 170) act.craft = 'meal';
  }
  // Swing at any wisp that closes in — unless this scene wants the threat
  // to gather at the fire's edge instead.
  let nearWisp = null;
  let nearD = 95 * 95;
  for (let i = 0; i < state.wisps.length; i += 1) {
    const w = state.wisps[i];
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < nearD) { nearD = d; nearWisp = w; }
  }
  if (nearWisp && fight) {
    act.swing = true;
    const dx = nearWisp.x - p.x;
    const dy = nearWisp.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    act.dx = dx / dist;
    act.dy = dy / dist;
    return act;
  }
  // At night, stay by the fire; by day, gather.
  if (state.campfires.length > 0 && state.daylight < 0.5) {
    const f = state.campfires[0];
    const dx = f.x - p.x;
    const dy = f.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 90) {
      act.dx = dx / dist;
      act.dy = dy / dist;
      return act;
    }
    return act;
  }
  let best = null;
  let bestD = Infinity;
  // Once the fire is lit, gather around it so the camp stays in frame.
  const anchor = state.campfires.length > 0 ? state.campfires[0] : null;
  for (let i = 0; i < state.resources.length; i += 1) {
    const r = state.resources[i];
    if (r.amount <= 0) continue;
    const dx = r.x - p.x;
    const dy = r.y - p.y;
    const d = dx * dx + dy * dy;
    if (anchor) {
      const adx = r.x - anchor.x;
      const ady = r.y - anchor.y;
      const ad = adx * adx + ady * ady;
      if (ad > 500 * 500) continue;
    }
    if (d < bestD) { bestD = d; best = r; }
  }
  if (!best && anchor) {
    // Nothing left near the fire: take the nearest resource anywhere.
    for (let i = 0; i < state.resources.length; i += 1) {
      const r = state.resources[i];
      if (r.amount <= 0) continue;
      const dx = r.x - p.x;
      const dy = r.y - p.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = r; }
    }
  }
  if (!best) return act;
  const dx = best.x - p.x;
  const dy = best.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= GATHER_RANGE * 0.85) {
    act.gather = true;
  } else {
    act.dx = dx / dist;
    act.dy = dy / dist;
  }
  return act;
}

function runFor(world, seconds, stepFn) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (stepFn(world, i) & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Names: start, play, craft, night, end.
 */
export function stageShot(name, world) {
  resetWorld(world);
  const state = world.state;
  if (name === 'start' || !name) {
    runFor(world, START_SECONDS, (w) => stepWorld(w, { dx: 0, dy: 0, gather: false, swing: false, eatBerry: false, eatMeal: false, toggleTorch: false, toggleCraft: false, craft: null }, SAMPLE));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A hurried wanderer who never gathers and never swings: the vale wins.
    const over = runFor(world, END_LIMIT_SECONDS, (w) => stepWorld(w, { dx: 0.4, dy: 0.2, gather: false, swing: false, eatBerry: false, eatMeal: false, toggleTorch: false, toggleCraft: false, craft: null }, SAMPLE));
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.stats.daysSurvived };
  }
  const seconds = name === 'night' ? NIGHT_SECONDS : name === 'craft' ? CRAFT_SECONDS : PLAY_SECONDS;
  const fight = name !== 'night';
  runFor(world, seconds, (w) => stepWorld(w, autopilot(w.state, fight), SAMPLE));
  if (name === 'craft') {
    state.ui.craftOpen = true;
    // Dusk light, fire lit, a meal ready to cook: the crafting moment.
    if (state.campfires.length === 0 && state.player.inv.wood >= 5 && state.player.inv.stone >= 3) {
      stepWorld(world, { dx: 0, dy: 0, gather: false, swing: false, eatBerry: false, eatMeal: false, toggleTorch: false, toggleCraft: false, craft: 'campfire' }, SAMPLE);
    }
  }
  if (name === 'night' && state.player.inv.torch > 0) state.player.torchLit = true;
  const over = state.player.dead;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.stats.daysSurvived };
}
