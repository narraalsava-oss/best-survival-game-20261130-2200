// Emberfall Vale — tuning constants. One place for every number the other
// modules share, so a balance change never means hunting through files.
export const STEP = 1 / 60;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;

// A full day is 90 seconds: 45 s of daylight, 45 s of night, with a 6 s
// dawn and a 6 s dusk easing between them.
export const DAY_LENGTH = 90;
export const DAYLIGHT_SECONDS = 45;
export const TWILIGHT_SECONDS = 6;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 72;
export const GATHER_SECONDS = 0.7;

export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;
// Hunger empties in about three minutes; an empty belly eats health.
export const HUNGER_DRAIN_PER_SECOND = MAX_HUNGER / 180;
export const STARVE_DAMAGE_PER_SECOND = 4;
export const HEALTH_REGEN_PER_SECOND = 1.2;
export const HEALTH_REGEN_HUNGER_FLOOR = 50;

export const BERRY_HUNGER = 14;
export const MEAL_HUNGER = 42;
export const MEAL_HEALTH = 12;

export const CAMPFIRE_WOOD = 5;
export const CAMPFIRE_STONE = 3;
export const CAMPFIRE_FUEL_SECONDS = 150;
export const CAMPFIRE_LIGHT_RADIUS = 230;
export const CAMPFIRE_SAFE_RADIUS = 170;

export const TORCH_WOOD = 2;
export const TORCH_LIGHT_RADIUS = 150;
export const TORCH_SAFE_RADIUS = 95;

export const MEAL_BERRIES = 3;
export const MEAL_COOK_RANGE = 170;

export const WISP_SPAWN_INTERVAL = 8;
export const WISP_SPEED = 92;
export const WISP_TOUCH_DAMAGE = 8;
export const WISP_HIT_POINTS = 2;
export const SWING_RANGE = 86;
export const SWING_ARC = 1.9;
export const SWING_COOLDOWN = 0.45;
export const PLAYER_HURT_COOLDOWN = 0.9;

export const TREE_WOOD_PER_CHOP = 2;
export const TREE_CHOPS = 3;
export const ROCK_STONE_PER_HIT = 2;
export const ROCK_HITS = 2;
export const BUSH_BERRIES_PER_PICK = 3;
export const BUSH_PICKS = 2;
export const TREE_REGROW_SECONDS = 90;
export const BUSH_REGROW_SECONDS = 45;
export const ROCK_REGROW_SECONDS = 120;

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// Local-storage key for the best run (days survived).
export const BEST_KEY = 'emberfall-vale-best-days';

// Step events, as a bitmask: what happened during one world step.
export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;
export const EVENT_BANISH = 16;
