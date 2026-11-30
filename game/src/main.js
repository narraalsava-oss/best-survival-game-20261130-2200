// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the world. ?shot=start|play|craft|night|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, EVENT_BANISH, EVENT_CRAFT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_CRAFT_CAMPFIRE, ACTION_CRAFT_MEAL, ACTION_CRAFT_PANEL,
  ACTION_CRAFT_TORCH, ACTION_EAT_BERRY, ACTION_EAT_MEAL, ACTION_GATHER, ACTION_PAUSE,
  ACTION_SWING, ACTION_TORCH, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let last = performance.now();
  let lastHits = { invSlots: [], craftButtons: [] };
  let wasNight = false;

  // A test hook for play-testing: the live world and the last frame's HUD
  // hit areas. It changes nothing about the game itself.
  window.__emberfall = {
    world,
    get state() { return world.state; },
    get hits() { return lastHits; },
    get screen() { return screen; },
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    screen = SCREEN_PLAY;
    wasNight = false;
    audio.unlock();
    announce('Playing. Gather wood and stone before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = world.state.stats.daysSurvived;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`Game over. You survived ${days} days. Best ${best}.`);
  }

  /** Turn a canvas click into a world action: HUD buttons, or a walk order. */
  function handleClick(click, hits) {
    if (!click) return null;
    const scale = renderer.viewTransform().scale;
    const ox = renderer.viewTransform().ox;
    const oy = renderer.viewTransform().oy;
    const sx = (click.x * (window.devicePixelRatio || 1) - ox) / scale;
    const sy = (click.y * (window.devicePixelRatio || 1) - oy) / scale;
    // Inventory slots: berries and meals are eaten on click.
    for (const slot of hits.invSlots || []) {
      if (sx >= slot.x && sx < slot.x + slot.w && sy >= slot.y && sy < slot.y + slot.h) {
        if (slot.key === 'berries') return { eatBerry: true };
        if (slot.key === 'meal') return { eatMeal: true };
        return {};
      }
    }
    for (const button of hits.craftButtons || []) {
      if (sx >= button.x && sx < button.x + button.w && sy >= button.y && sy < button.y + button.h) {
        return { craft: button.key };
      }
    }
    // Otherwise it is a walk order in world space.
    const camX = Math.min(Math.max(world.state.player.x, 640), 2600 - 640) - 640;
    const camY = Math.min(Math.max(world.state.player.y, 400), 1800 - 400) - 400;
    const wx = camX + sx;
    const wy = camY + sy;
    let resource = null;
    let bestD = 60 * 60;
    for (const r of world.state.resources) {
      if (r.amount <= 0) continue;
      const dx = r.x - wx;
      const dy = r.y - wy;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; resource = r; }
    }
    if (resource) return { clickResource: resource };
    return { clickX: wx, clickY: wy };
  }

  function handleActions(dt) {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (click && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const clickAction = handleClick(click, lastHits);
    const dir = input.direction();
    const act = {
      dx: dir.x, dy: dir.y,
      gather: input.gatherHeld() || (actions & ACTION_GATHER) !== 0,
      swing: (actions & ACTION_SWING) !== 0,
      eatBerry: (actions & ACTION_EAT_BERRY) !== 0,
      eatMeal: (actions & ACTION_EAT_MEAL) !== 0,
      toggleTorch: (actions & ACTION_TORCH) !== 0,
      toggleCraft: (actions & ACTION_CRAFT_PANEL) !== 0,
      craft: null,
    };
    if (actions & ACTION_CRAFT_CAMPFIRE) act.craft = 'campfire';
    if (actions & ACTION_CRAFT_TORCH) act.craft = 'torch';
    if (actions & ACTION_CRAFT_MEAL) act.craft = 'meal';
    if (clickAction) Object.assign(act, clickAction);
    const events = stepWorld(world, act, dt);
    if (events & EVENT_HIT) {
      audio.hurt();
      announce('A wisp bit you!');
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_BANISH) audio.banish();
    if (events & EVENT_OVER) endGame();
    const night = world.state.daylight < 0.5;
    if (night && !wasNight) {
      audio.night();
      announce('Night falls. The wisps are coming.');
    }
    if (!night && wasNight) {
      audio.dawn();
      announce('Dawn. You survived another night.');
    }
    wasNight = night;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      // The vale lives behind the title: the clock turns, the wind moves.
      // The wanderer is kept fed and hale here — this is a backdrop, not a run.
      stepWorld(world, { dx: 0, dy: 0, gather: false, swing: false, eatBerry: false, eatMeal: false, toggleTorch: false, toggleCraft: false, craft: null }, dt);
      world.state.player.hp = 100;
      world.state.player.hunger = 100;
      world.state.player.dead = false;
      handleActions(dt);
    } else {
      handleActions(dt);
    }
    lastHits = renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall Vale. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
