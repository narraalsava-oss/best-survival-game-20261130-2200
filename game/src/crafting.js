// Crafting and eating: the recipes that turn what the player gathered into
// something that answers a danger — fire, light and food.
import {
  BERRY_HUNGER, CAMPFIRE_FUEL_SECONDS, CAMPFIRE_STONE, CAMPFIRE_WOOD, MAX_HEALTH,
  MAX_HUNGER, MEAL_BERRIES, MEAL_COOK_RANGE, MEAL_HEALTH, MEAL_HUNGER, TORCH_WOOD,
} from './config.js';

function say(state, text, seconds) {
  state.messages.push({ text, until: state.time + (seconds || 4) });
  if (state.messages.length > 3) state.messages.shift();
}

function nearCampfire(state) {
  const p = state.player;
  for (let i = 0; i < state.campfires.length; i += 1) {
    const f = state.campfires[i];
    if (Math.hypot(f.x - p.x, f.y - p.y) < MEAL_COOK_RANGE) return true;
  }
  return false;
}

/** 5 wood + 3 stone: a campfire at the player's feet, the night's safe circle. */
export function craftCampfire(state) {
  const p = state.player;
  if (p.inv.wood < CAMPFIRE_WOOD || p.inv.stone < CAMPFIRE_STONE) {
    say(state, `Campfire needs ${CAMPFIRE_WOOD} wood and ${CAMPFIRE_STONE} stone.`, 3);
    return false;
  }
  for (let i = 0; i < state.campfires.length; i += 1) {
    const f = state.campfires[i];
    if (Math.hypot(f.x - p.x, f.y - p.y) < 90) {
      say(state, 'Too close to another campfire.', 3);
      return false;
    }
  }
  p.inv.wood -= CAMPFIRE_WOOD;
  p.inv.stone -= CAMPFIRE_STONE;
  state.campfires.push({ x: p.x, y: p.y + 26, fuel: CAMPFIRE_FUEL_SECONDS, born: state.time });
  state.stats.crafted += 1;
  say(state, 'Campfire built! Its light keeps the wisps away.', 4);
  return true;
}

/** 2 wood: a torch to carry — press T to light it, and the dark keeps back. */
export function craftTorch(state) {
  const p = state.player;
  if (p.inv.wood < TORCH_WOOD) {
    say(state, `A torch needs ${TORCH_WOOD} wood.`, 3);
    return false;
  }
  p.inv.wood -= TORCH_WOOD;
  p.inv.torch += 1;
  p.torchLit = true;
  state.stats.crafted += 1;
  say(state, 'Torch crafted and lit — press T to put it out.', 3.5);
  return true;
}

/** 3 emberberries, cooked at a campfire: a hot meal that feeds and heals. */
export function craftMeal(state) {
  const p = state.player;
  if (p.inv.berries < MEAL_BERRIES) {
    say(state, `A meal needs ${MEAL_BERRIES} emberberries.`, 3);
    return false;
  }
  if (!nearCampfire(state)) {
    say(state, 'Cook at a campfire — stand close to the flames.', 3);
    return false;
  }
  p.inv.berries -= MEAL_BERRIES;
  p.inv.meal += 1;
  state.stats.crafted += 1;
  say(state, 'Cooked an emberberry meal!', 3);
  return true;
}

export function eatBerry(state) {
  const p = state.player;
  if (p.inv.berries <= 0) {
    say(state, 'No emberberries — pick some from the bushes.', 2.5);
    return false;
  }
  if (p.hunger >= MAX_HUNGER) {
    say(state, 'Already full.', 2);
    return false;
  }
  p.inv.berries -= 1;
  p.hunger = Math.min(MAX_HUNGER, p.hunger + BERRY_HUNGER);
  state.stats.eaten += 1;
  return true;
}

export function eatMeal(state) {
  const p = state.player;
  if (p.inv.meal <= 0) {
    say(state, 'No meal yet — cook one at a campfire.', 2.5);
    return false;
  }
  if (p.hunger >= MAX_HUNGER && p.hp >= MAX_HEALTH) {
    say(state, 'Already full and hale.', 2);
    return false;
  }
  p.inv.meal -= 1;
  p.hunger = Math.min(MAX_HUNGER, p.hunger + MEAL_HUNGER);
  p.hp = Math.min(MAX_HEALTH, p.hp + MEAL_HEALTH);
  state.stats.eaten += 1;
  say(state, 'A warm meal — strength returns.', 3);
  return true;
}
