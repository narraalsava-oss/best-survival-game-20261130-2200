// Everything the eye sees: the vale, its trees and stones, the wanderer, the
// wisps, the firelight, and a HUD drawn in the same warm, hand-painted art.
// The camera follows the player; the world is drawn in world space, the HUD
// in screen space, and the night is a darkness layer with pools of light.
import {
  CAMPFIRE_LIGHT_RADIUS, DAY_LENGTH, GATHER_RANGE, MAX_HEALTH, MAX_HUNGER, PLAYER_RADIUS,
  SWING_ARC, SWING_RANGE, TORCH_LIGHT_RADIUS, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { timeLabel } from './daynight.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TITLE_FONT = 'bold 64px Georgia, serif';
const HEADING_FONT = 'bold 26px Georgia, serif';
const BODY_FONT = '16px "Trebuchet MS", Verdana, sans-serif';
const SMALL_FONT = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
const HUD_FONT = 'bold 15px "Trebuchet MS", Verdana, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(32, 24, 16, 0.82)';
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, fill, empty) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = empty;
  ctx.fill();
  if (fraction > 0) {
    roundRect(ctx, x, y, Math.max(h, w * fraction), h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function viewTransform() {
    const scale = Math.min(canvas.width / VIEW_WIDTH, canvas.height / VIEW_HEIGHT);
    const ox = (canvas.width - VIEW_WIDTH * scale) / 2;
    const oy = (canvas.height - VIEW_HEIGHT * scale) / 2;
    return { scale, ox, oy };
  }

  function cameraFor(state) {
    const p = state.player;
    const v = viewTransform();
    const vw = VIEW_WIDTH;
    const vh = VIEW_HEIGHT;
    const cx = Math.min(Math.max(p.x, vw / 2), WORLD_WIDTH - vw / 2);
    const cy = Math.min(Math.max(p.y, vh / 2), WORLD_HEIGHT - vh / 2);
    return { x: cx - vw / 2, y: cy - vh / 2, ...v };
  }

  function drawGround(state, cam) {
    ctx.fillStyle = '#6f9a48';
    ctx.fillRect(cam.x, cam.y, VIEW_WIDTH, VIEW_HEIGHT);
    for (const patch of state.patches) {
      if (patch.x + patch.rx < cam.x || patch.x - patch.rx > cam.x + VIEW_WIDTH) continue;
      if (patch.y + patch.ry < cam.y || patch.y - patch.ry > cam.y + VIEW_HEIGHT) continue;
      ctx.fillStyle = patch.shade;
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of state.flowers) {
      if (f.x < cam.x - 10 || f.x > cam.x + VIEW_WIDTH + 10) continue;
      if (f.y < cam.y - 10 || f.y > cam.y + VIEW_HEIGHT + 10) continue;
      ctx.fillStyle = f.hue;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff7c0';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTree(r, time) {
    const sway = Math.sin(time * 0.9 + r.sway) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 12, r.size * 0.9, r.size * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    if (r.amount <= 0) {
      ctx.fillStyle = '#7a5a38';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a87c4e';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(r.x - 5, r.y - 6, 10, 22);
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(r.x + sway, r.y - 18, r.size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8a35';
    ctx.beginPath();
    ctx.arc(r.x - r.size * 0.3 + sway, r.y - 30, r.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a047';
    ctx.beginPath();
    ctx.arc(r.x + r.size * 0.28 + sway, r.y - 34, r.size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(r.x - r.size * 0.25 + sway, r.y - 26, r.size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(r) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 8, r.size * 0.9, r.size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    const s = r.size * (0.55 + 0.45 * (r.amount / r.maxAmount));
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(r.x - s, r.y + s * 0.4);
    ctx.lineTo(r.x - s * 0.5, r.y - s * 0.8);
    ctx.lineTo(r.x + s * 0.6, r.y - s * 0.7);
    ctx.lineTo(r.x + s, r.y + s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b5b5bd';
    ctx.beginPath();
    ctx.moveTo(r.x - s * 0.5, r.y - s * 0.8);
    ctx.lineTo(r.x + s * 0.1, r.y - s * 1.05);
    ctx.lineTo(r.x + s * 0.6, r.y - s * 0.7);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(r) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 8, r.size * 0.9, r.size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c5e26';
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.size * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f7d33';
    ctx.beginPath();
    ctx.arc(r.x - r.size * 0.3, r.y - r.size * 0.25, r.size * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r.x + r.size * 0.32, r.y - r.size * 0.2, r.size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    if (r.amount > 0) {
      ctx.fillStyle = '#ff5a3c';
      const berries = 4 + r.amount * 2;
      for (let i = 0; i < berries; i += 1) {
        const a = (i / berries) * Math.PI * 2 + r.sway;
        ctx.beginPath();
        ctx.arc(r.x + Math.cos(a) * r.size * 0.5, r.y + Math.sin(a) * r.size * 0.35 - 2, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCampfire(f, time) {
    const flicker = 1 + Math.sin(time * 11 + f.born) * 0.12 + Math.sin(time * 23) * 0.06;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 10, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 26, f.y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x - 14, f.y - 4);
    ctx.lineTo(f.x + 14, f.y + 4);
    ctx.moveTo(f.x + 14, f.y - 4);
    ctx.lineTo(f.x - 14, f.y + 4);
    ctx.stroke();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 34 * flicker);
    ctx.quadraticCurveTo(f.x + 12, f.y - 8, f.x, f.y + 2);
    ctx.quadraticCurveTo(f.x - 12, f.y - 8, f.x, f.y - 34 * flicker);
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 20 * flicker);
    ctx.quadraticCurveTo(f.x + 7, f.y - 4, f.x, f.y + 2);
    ctx.quadraticCurveTo(f.x - 7, f.y - 4, f.x, f.y - 20 * flicker);
    ctx.fill();
  }

  function drawPlayer(p, time) {
    const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(time * 2) * 1;
    const blink = p.hurtTimer > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 22 + bob);
    ctx.quadraticCurveTo(p.x - 17, p.y + 2, p.x - 14, p.y + 14);
    ctx.lineTo(p.x + 14, p.y + 14);
    ctx.quadraticCurveTo(p.x + 17, p.y + 2, p.x, p.y - 22 + bob);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 16 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x + p.facingX * 3, p.y - 15 + bob + p.facingY * 2, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1a0e';
    ctx.beginPath();
    ctx.arc(p.x + p.facingX * 3 - 2.4, p.y - 16 + bob, 1.4, 0, Math.PI * 2);
    ctx.arc(p.x + p.facingX * 3 + 2.4, p.y - 16 + bob, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Walking staff in the facing hand.
    ctx.strokeStyle = '#5d3d20';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(p.x + p.facingX * 14, p.y + 12);
    ctx.lineTo(p.x + p.facingX * 18, p.y - 26 + bob);
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(p.x + p.facingX * 18, p.y - 28 + bob, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Swing arc while the stick is swinging.
    if (p.swingTimer > 0) {
      const progress = 1 - p.swingTimer / 0.45;
      const a0 = p.swingAngle - SWING_ARC / 2 + progress * SWING_ARC;
      ctx.strokeStyle = 'rgba(255, 240, 180, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, SWING_RANGE * 0.8, a0 - 0.5, a0 + 0.5);
      ctx.stroke();
    }
    ctx.restore();
    // Torch flame carried in the other hand.
    if (p.torchLit && p.inv.torch > 0) {
      const fx = p.x - p.facingX * 14;
      const fy = p.y + 2 + Math.sin(time * 13) * 1.5;
      ctx.fillStyle = '#ff9a2a';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 14);
      ctx.quadraticCurveTo(fx + 6, fy - 2, fx, fy + 2);
      ctx.quadraticCurveTo(fx - 6, fy - 2, fx, fy - 14);
      ctx.fill();
    }
    // Gathering progress ring.
    if (p.gather) {
      const g = p.gather;
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 34, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd23c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 34, 13, -Math.PI / 2, -Math.PI / 2 + g.progress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWisp(w, time) {
    const pulse = 1 + Math.sin(time * 5 + w.phase) * 0.15;
    const glow = ctx.createRadialGradient(w.x, w.y, 2, w.x, w.y, 34 * pulse);
    glow.addColorStop(0, 'rgba(178, 140, 255, 0.55)');
    glow.addColorStop(1, 'rgba(178, 140, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Wavy tail.
    ctx.fillStyle = 'rgba(150, 105, 235, 0.85)';
    ctx.beginPath();
    ctx.moveTo(w.x - 10, w.y + 4);
    ctx.quadraticCurveTo(w.x - 14 + Math.sin(time * 6 + w.phase) * 6, w.y + 18, w.x, w.y + 24);
    ctx.quadraticCurveTo(w.x + 14 + Math.cos(time * 5 + w.phase) * 6, w.y + 18, w.x + 10, w.y + 4);
    ctx.closePath();
    ctx.fill();
    // Body and face.
    ctx.fillStyle = '#c9a6ff';
    ctx.beginPath();
    ctx.arc(w.x, w.y, 13 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efe6ff';
    ctx.beginPath();
    ctx.arc(w.x - 3, w.y - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a3d';
    ctx.beginPath();
    ctx.arc(w.x - 4.5, w.y - 3, 1.8, 0, Math.PI * 2);
    ctx.arc(w.x + 1.5, w.y - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#241a3d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(w.x - 1.5, w.y + 3, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  function drawNightLight(state, cam) {
    const daylight = state.daylight;
    const darkness = (1 - daylight) * 0.62 + (state.rain ? 0.08 : 0);
    if (darkness <= 0.02) return;
    ctx.save();
    ctx.fillStyle = `rgba(10, 12, 34, ${darkness})`;
    ctx.fillRect(cam.x, cam.y, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, radius, color) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const f of state.campfires) glow(f.x, f.y, CAMPFIRE_LIGHT_RADIUS, 'rgba(255, 150, 50, 0.34)');
    const p = state.player;
    if (p.torchLit && p.inv.torch > 0) glow(p.x, p.y, TORCH_LIGHT_RADIUS, 'rgba(255, 170, 60, 0.28)');
    for (const w of state.wisps) glow(w.x, w.y, 60, 'rgba(150, 105, 235, 0.22)');
    ctx.restore();
  }

  function drawRain(state, cam) {
    if (!state.rain) return;
    ctx.strokeStyle = 'rgba(180, 200, 235, 0.5)';
    ctx.lineWidth = 1.5;
    const offset = (state.time * 520) % 26;
    for (let x = cam.x - (cam.x % 26); x < cam.x + VIEW_WIDTH + 26; x += 26) {
      for (let y = cam.y - (cam.y % 26) - offset; y < cam.y + VIEW_HEIGHT + 26; y += 26) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 14);
        ctx.stroke();
      }
    }
  }

  function drawHud(state, best) {
    const p = state.player;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Vitality panel, top-left.
    panel(ctx, 16, 14, 268, 84);
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('♥', 30, 42);
    bar(ctx, 56, 26, 210, 16, p.hp / MAX_HEALTH, '#d94f3d', '#4a2020');
    ctx.fillStyle = '#ffd23c';
    ctx.fillText('●', 30, 74);
    bar(ctx, 56, 58, 210, 16, p.hunger / MAX_HUNGER, '#e8a13c', '#4a3416');
    ctx.fillStyle = '#f5e6c8';
    ctx.font = HUD_FONT;
    ctx.fillText(`${Math.ceil(p.hp)}`, 56, 40);
    ctx.fillText(`${Math.ceil(p.hunger)}`, 56, 72);
    // Objective, top-centre.
    ctx.font = BODY_FONT;
    const obj = state.objective;
    const ow = ctx.measureText(obj).width + 28;
    panel(ctx, (VIEW_WIDTH - ow) / 2, 14, ow, 34);
    ctx.fillStyle = '#f5e6c8';
    ctx.textAlign = 'center';
    ctx.fillText(obj, VIEW_WIDTH / 2, 37);
    ctx.textAlign = 'left';
    drawDayDial(state);
    // Messages under the objective.
    ctx.textAlign = 'center';
    ctx.font = BODY_FONT;
    let my = 66;
    for (const m of state.messages) {
      ctx.fillStyle = 'rgba(20, 14, 8, 0.72)';
      const w = ctx.measureText(m.text).width + 20;
      roundRect(ctx, (VIEW_WIDTH - w) / 2, my, w, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(m.text, VIEW_WIDTH / 2, my + 18);
      my += 32;
    }
    ctx.textAlign = 'left';
    return drawInventoryBar(state);
  }

  function drawDayDial(state) {
    const cx = VIEW_WIDTH - 62;
    const cy = 58;
    panel(ctx, VIEW_WIDTH - 116, 14, 100, 84);
    const t = (state.time % DAY_LENGTH) / DAY_LENGTH;
    const angle = Math.PI * (0.5 + t);
    const sx = cx + Math.cos(angle) * 20;
    const sy = cy + Math.sin(angle) * 20;
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, Math.PI, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = state.daylight > 0.5 ? '#ffd23c' : '#c9b8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5e6c8';
    ctx.font = HUD_FONT;
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${state.day}`, cx, 31);
    ctx.font = SMALL_FONT;
    ctx.fillStyle = state.rain ? '#a8c8f0' : '#cbb98f';
    ctx.fillText(state.rain ? 'Rain' : timeLabel(state.time % DAY_LENGTH), cx, 94);
    ctx.textAlign = 'left';
  }

  function drawInventoryBar(state) {
    const p = state.player;
    const slots = [
      { key: 'wood', label: 'Wood', count: p.inv.wood, color: '#a87c4e', glyph: '▤' },
      { key: 'stone', label: 'Stone', count: p.inv.stone, color: '#9a9aa2', glyph: '⬢' },
      { key: 'berries', label: 'Berries', count: p.inv.berries, color: '#ff5a3c', glyph: '●' },
      { key: 'meal', label: 'Meal', count: p.inv.meal, color: '#e8a13c', glyph: '◉' },
      { key: 'torch', label: 'Torch', count: p.inv.torch, color: '#ffd23c', glyph: '♨' },
    ];
    const slotW = 86;
    const x0 = 16;
    const y0 = VIEW_HEIGHT - 72;
    panel(ctx, x0 - 6, y0 - 6, slots.length * slotW + 12, 68);
    const rects = [];
    slots.forEach((slot, i) => {
      const x = x0 + i * slotW;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(ctx, x + 2, y0, slotW - 8, 56, 8);
      ctx.fill();
      ctx.fillStyle = slot.color;
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(slot.glyph, x + slotW / 2, y0 + 21);
      ctx.fillStyle = '#f5e6c8';
      ctx.font = HUD_FONT;
      ctx.fillText(String(slot.count), x + slotW / 2, y0 + 40);
      ctx.fillStyle = '#cbb98f';
      ctx.font = SMALL_FONT;
      ctx.fillText(slot.label, x + slotW / 2, y0 + 53);
      rects.push({ key: slot.key, x: x + 2, y: y0, w: slotW - 8, h: 56 });
    });
    ctx.textAlign = 'left';
    return { invSlots: rects };
  }

  function drawCraftPanel(state) {
    const p = state.player;
    const recipes = [
      { key: 'campfire', num: '1', name: 'Campfire', cost: '5 wood · 3 stone', ok: p.inv.wood >= 5 && p.inv.stone >= 3, hint: 'Safe light at night' },
      { key: 'torch', num: '2', name: 'Torch', cost: '2 wood', ok: p.inv.wood >= 2, hint: 'Carry light (T)' },
      { key: 'meal', num: '3', name: 'Ember Meal', cost: '3 berries · near fire', ok: p.inv.berries >= 3 && state.campfires.length > 0, hint: 'Restores hunger + health' },
    ];
    const w = 250;
    const h = recipes.length * 62 + 44;
    const x = VIEW_WIDTH - w - 16;
    const y = VIEW_HEIGHT - h - 84;
    panel(ctx, x, y, w, h);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = HEADING_FONT;
    ctx.fillText('Craft  [C]', x + 14, y + 28);
    const rects = [];
    recipes.forEach((r, i) => {
      const ry = y + 40 + i * 62;
      ctx.fillStyle = r.ok ? 'rgba(255, 210, 60, 0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, x + 10, ry, w - 20, 54, 8);
      ctx.fill();
      ctx.strokeStyle = r.ok ? '#ffd23c' : 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = r.ok ? '#ffe9a8' : '#8f8266';
      ctx.font = HUD_FONT;
      ctx.fillText(`[${r.num}] ${r.name}`, x + 22, ry + 19);
      ctx.font = SMALL_FONT;
      ctx.fillStyle = '#cbb98f';
      ctx.fillText(r.cost, x + 22, ry + 35);
      ctx.fillText(r.hint, x + 22, ry + 49);
      rects.push({ key: r.key, x: x + 10, y: ry, w: w - 20, h: 54 });
    });
    return { craftButtons: rects };
  }

  function drawCraftHint() {
    ctx.font = BODY_FONT;
    const text = 'C — crafting';
    const w = ctx.measureText(text).width + 24;
    panel(ctx, VIEW_WIDTH - w - 16, VIEW_HEIGHT - 118, w, 30);
    ctx.fillStyle = '#cbb98f';
    ctx.fillText(text, VIEW_WIDTH - w - 4, VIEW_HEIGHT - 97);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(12, 10, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23c';
    ctx.font = TITLE_FONT;
    ctx.fillText('EMBERFALL VALE', VIEW_WIDTH / 2, 240);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('A survival tale of wood, fire and the dark between days', VIEW_WIDTH / 2, 282);
    panel(ctx, VIEW_WIDTH / 2 - 300, 330, 600, 210);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = BODY_FONT;
    const lines = [
      'WASD / arrows — wander the vale',
      'E (hold) or click — gather wood, stone and emberberries',
      '1 / 2 / 3 — build a campfire, craft a torch, cook a meal',
      'Space or right-click — swing your staff at the gloom wisps',
      'Q — eat berries · F — eat a meal · T — light your torch',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 366 + i * 32));
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('Press SPACE or click to begin', VIEW_WIDTH / 2, 600);
    if (best > 0) {
      ctx.fillStyle = '#cbb98f';
      ctx.font = BODY_FONT;
      ctx.fillText(`Best so far: ${best} day${best === 1 ? '' : 's'} survived`, VIEW_WIDTH / 2, 640);
    }
    ctx.fillStyle = '#8f8266';
    ctx.font = SMALL_FONT;
    ctx.fillText('Gather by day. Keep the fire lit. The wisps come at night.', VIEW_WIDTH / 2, 680);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(12, 10, 24, 0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5e6c8';
    ctx.font = TITLE_FONT;
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
    ctx.font = BODY_FONT;
    ctx.fillText('Press Esc or Space to keep wandering', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 40);
    ctx.textAlign = 'left';
  }

  function drawGameOver(state) {
    ctx.fillStyle = 'rgba(20, 8, 16, 0.72)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a6b';
    ctx.font = TITLE_FONT;
    ctx.fillText('THE VALE CLAIMS YOU', VIEW_WIDTH / 2, 250);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('The fire went out, and the dark came in.', VIEW_WIDTH / 2, 292);
    panel(ctx, VIEW_WIDTH / 2 - 260, 340, 520, 190);
    ctx.font = BODY_FONT;
    const s = state.stats;
    const lines = [
      `Days survived: ${s.daysSurvived}`,
      `Gathered: ${s.gathered} · Crafted: ${s.crafted} · Wisps banished: ${s.banished}`,
      `Meals eaten: ${s.eaten}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 384 + i * 36));
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('Press SPACE to wander again', VIEW_WIDTH / 2, 600);
    ctx.textAlign = 'left';
  }

  /** Paint the whole frame. Returns screen-space hit areas for clicks. */
  function draw(state, screen, best) {
    const cam = cameraFor(state);
    const time = state.time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(cam.scale, 0, 0, cam.scale, cam.ox - cam.x * cam.scale, cam.oy - cam.y * cam.scale);
    drawGround(state, cam);
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, draw: () => (r.kind === 'tree' ? drawTree(r, time) : r.kind === 'rock' ? drawRock(r) : drawBush(r)) });
    for (const f of state.campfires) drawables.push({ y: f.y, draw: () => drawCampfire(f, time) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state.player, time) });
    for (const w of state.wisps) drawables.push({ y: w.y, draw: () => drawWisp(w, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawNightLight(state, cam);
    drawRain(state, cam);
    // World border: the vale's edge is a ring of dark pines.
    ctx.strokeStyle = 'rgba(20, 40, 16, 0.9)';
    ctx.lineWidth = 26;
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.setTransform(cam.scale, 0, 0, cam.scale, cam.ox, cam.oy);
    if (state.player.hurtTimer > 0) {
      ctx.fillStyle = `rgba(200, 30, 20, ${state.player.hurtTimer * 0.22})`;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    }
    let hits = { invSlots: [], craftButtons: [] };
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      hits = drawHud(state, best);
      if (state.ui.craftOpen) hits.craftButtons = drawCraftPanel(state).craftButtons;
      else drawCraftHint();
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawGameOver(state);
    return hits;
  }

  return { draw, viewTransform };
}
