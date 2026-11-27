// Every pixel is drawn here, in code, from scratch: the sunset farm, the night
// forest edge, Tilly the turkey, Farmer Bram, the oven, the carving knife, the hay
// bales and fences, the corn and feathers, and every screen. No images, no fonts
// loaded from anywhere — just canvas paths and system fonts. (No emoji anywhere:
// a headless or bare system font may have none, and a missing-glyph box in the
// cover shot would sink the entry.)
//
// Layout note for the title screen: the big turkey stands BELOW the subtitle,
// never over it — her head clears the subtitle line by a good margin, and the
// story lines clear her feet. The farmer is clamped to x >= 60 in play so he is
// always fully in frame, looming from the left edge instead of sliding half off it.

import { ESCAPE_DISTANCE, FARMER, FIELD, LANES, LIVES, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixHex(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1);
  const b = p(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  function toCssRect(logical) {
    const dpr = window.devicePixelRatio || 1;
    return {
      x: (offsetX + logical.x * scale) / dpr,
      y: (offsetY + logical.y * scale) / dpr,
      w: (logical.w * scale) / dpr,
      h: (logical.h * scale) / dpr,
    };
  }

  const buttons = {
    mute: { x: 1196, y: 12, w: 68, h: 44 },
    pause: { x: 1120, y: 12, w: 68, h: 44 },
  };

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align = 'center', weight = 700) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function sky(state) {
    const n = state.night;
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, mixHex(PALETTE.skyDayTop, PALETTE.skyNightTop, n));
    g.addColorStop(0.55, mixHex(PALETTE.skyDayMid, PALETTE.skyNightMid, n));
    g.addColorStop(1, mixHex(PALETTE.skyDayLow, PALETTE.skyNightLow, n));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (n < 0.6) {
      // Low golden sun over the farm.
      const sx = 1050;
      const sy = 150;
      const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 180);
      glow.addColorStop(0, 'rgba(255,243,196,0.95)');
      glow.addColorStop(0.4, 'rgba(255,200,90,0.45)');
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 190, sy - 190, 380, 380);
      ctx.fillStyle = PALETTE.sun;
      ctx.beginPath();
      ctx.arc(sx, sy, 52, 0, TAU);
      ctx.fill();
    } else {
      // Moon and early stars.
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.arc(1050, 130, 44, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(220,210,180,0.5)';
      ctx.beginPath();
      ctx.arc(1036, 122, 9, 0, TAU);
      ctx.arc(1062, 142, 6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 40; i += 1) {
        const sx = (i * 317) % FIELD.width;
        const sy = (i * 173) % 300 + 20;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 0.7 + i));
        ctx.globalAlpha = tw * n;
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    }
    // Slow clouds.
    ctx.fillStyle = n > 0.5 ? 'rgba(200,200,230,0.16)' : 'rgba(255,244,220,0.75)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 420 - state.scroll * 0.12) % 1500 + 1500) % 1500 - 120;
      const cy = 70 + i * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74, 20, 0, 0, TAU);
      ctx.ellipse(cx + 44, cy + 6, 54, 16, 0, 0, TAU);
      ctx.ellipse(cx - 48, cy + 8, 46, 14, 0, 0, TAU);
      ctx.fill();
    }
  }

  function farm(state) {
    const n = state.night;
    // Far hills.
    ctx.fillStyle = mixHex(PALETTE.hillFar, '#4a2c4a', n * 0.7);
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, 452 - Math.sin(x * 0.006 + 1) * 26);
    ctx.lineTo(FIELD.width, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    // The red barn and its windmill, drifting slowly with the parallax.
    const bx = 900 - ((state.scroll * 0.25) % 1600);
    ctx.fillStyle = mixHex(PALETTE.barn, '#3a1a20', n * 0.6);
    ctx.fillRect(bx, 330, 150, 130);
    ctx.fillStyle = mixHex(PALETTE.barnRoof, '#2a1210', n * 0.6);
    ctx.beginPath();
    ctx.moveTo(bx - 12, 334);
    ctx.lineTo(bx + 75, 282);
    ctx.lineTo(bx + 162, 334);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mixHex('#f2e6c8', '#8a8290', n * 0.6);
    ctx.fillRect(bx + 58, 380, 34, 80);
    ctx.strokeStyle = mixHex('#f2e6c8', '#8a8290', n * 0.6);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx + 58, 380);
    ctx.lineTo(bx + 92, 414);
    ctx.moveTo(bx + 92, 380);
    ctx.lineTo(bx + 58, 414);
    ctx.stroke();
    // Windmill.
    const wx = 1120 - ((state.scroll * 0.3) % 1600);
    ctx.strokeStyle = mixHex('#6b4a2e', '#33241e', n * 0.6);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(wx - 26, 460);
    ctx.lineTo(wx, 340);
    ctx.lineTo(wx + 26, 460);
    ctx.stroke();
    const rot = state.time * 0.9;
    ctx.save();
    ctx.translate(wx, 340);
    ctx.rotate(rot);
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -52);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(26, -46);
      ctx.lineTo(0, -52);
      ctx.closePath();
      ctx.fillStyle = mixHex('#e8dcc0', '#7a7488', n * 0.6);
      ctx.fill();
    }
    ctx.restore();
    // Near hill.
    ctx.fillStyle = mixHex(PALETTE.hillNear, '#3d2440', n * 0.7);
    ctx.beginPath();
    ctx.moveTo(0, 520);
    for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, 506 - Math.sin(x * 0.008 + 4) * 18);
    ctx.lineTo(FIELD.width, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
  }

  function ground(state) {
    // Grass field with three worn dirt running lanes.
    ctx.fillStyle = mixHex(PALETTE.groundTop, '#2c3a52', state.night * 0.75);
    ctx.fillRect(0, 420, FIELD.width, 300);
    ctx.fillStyle = mixHex(PALETTE.ground, '#24334a', state.night * 0.75);
    ctx.fillRect(0, 560, FIELD.width, 160);
    for (const laneY of LANES) {
      ctx.fillStyle = mixHex(PALETTE.dirt, '#4a3a55', state.night * 0.6);
      rr(0, laneY - 34, FIELD.width, 62, 30);
      ctx.fill();
      ctx.fillStyle = mixHex('rgba(0,0,0,0.10)', 'rgba(0,0,0,0.25)', state.night);
      rr(0, laneY + 16, FIELD.width, 12, 6);
      ctx.fill();
    }
    // Scrolling grass tufts and pebbles.
    ctx.strokeStyle = mixHex('#3f6b24', '#1e2c44', state.night * 0.7);
    ctx.lineWidth = 3;
    for (let i = 0; i < 46; i += 1) {
      const gx = ((i * 173 - state.scroll * 1.0) % 1400 + 1400) % 1400 - 60;
      const gy = 430 + ((i * 97) % 270);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 5, gy - 12);
      ctx.moveTo(gx + 4, gy);
      ctx.lineTo(gx + 8, gy - 14);
      ctx.stroke();
    }
    // Fence along the back of the field.
    ctx.fillStyle = mixHex(PALETTE.fence, '#4a3a4a', state.night * 0.6);
    for (let x = -((state.scroll * 1.0) % 90); x < FIELD.width + 90; x += 90) {
      ctx.fillRect(x, 396, 10, 34);
    }
    ctx.fillRect(0, 402, FIELD.width, 6);
    ctx.fillRect(0, 420, FIELD.width, 6);
    // Falling autumn leaves.
    for (const leaf of state.leaves) {
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(Math.sin(leaf.sway) * 0.9);
      ctx.fillStyle = ['#e8a33c', '#c96a2e', '#d2691e'][Math.floor(leaf.s % 3)];
      ctx.beginPath();
      ctx.ellipse(0, 0, leaf.s, leaf.s * 0.55, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // Fireflies after dusk.
    if (state.night > 0.15) {
      for (const fly of state.fireflies) {
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(fly.p * 2));
        ctx.fillStyle = `rgba(255, 230, 120, ${glow * state.night})`;
        ctx.beginPath();
        ctx.arc(fly.x + Math.sin(fly.p) * 14, fly.y + Math.cos(fly.p * 1.3) * 10, 3.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  /** Tilly the turkey, mid-stride. (x, feetY) is where her feet touch the ground. */
  function turkey(x, feetY, runPhase, jump, opts = {}) {
    const big = opts.big || 1;
    const blink = opts.blink || false;
    const bodyY = feetY - jump - 44 * big;
    const legSwing = Math.sin(runPhase) * (jump > 4 ? 0.35 : 1);
    ctx.save();
    ctx.translate(x, bodyY);
    ctx.scale(big, big);
    if (opts.ghost) ctx.globalAlpha = 0.55;
    // Fanned tail feathers.
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.32);
      ctx.fillStyle = PALETTE.tail[i + 2];
      ctx.beginPath();
      ctx.ellipse(-30, -18, 26, 10, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.85)';
      ctx.beginPath();
      ctx.ellipse(-48, -18, 7, 4.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = PALETTE.beak;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 34);
    ctx.lineTo(-6 + legSwing * 16, 44);
    ctx.moveTo(8, 34);
    ctx.lineTo(8 - legSwing * 16, 44);
    ctx.stroke();
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 40, 34, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyLight;
    ctx.beginPath();
    ctx.ellipse(6, 12, 26, 18, 0, 0, TAU);
    ctx.fill();
    // Wing, flapping a little as she runs.
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.save();
    ctx.translate(-4, -2);
    ctx.rotate(-0.25 + Math.sin(runPhase * 1.3) * 0.22);
    ctx.beginPath();
    ctx.ellipse(-6, 0, 22, 13, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Neck and head.
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(30, -30, 9, 18, 0.25, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.head;
    ctx.beginPath();
    ctx.arc(36, -46, 14, 0, TAU);
    ctx.fill();
    // Beak, wattle, eye.
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(46, -50);
    ctx.lineTo(60, -44);
    ctx.lineTo(46, -40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(42, -34, 4.5, 8, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1410';
    if (blink) {
      ctx.fillRect(38, -50, 6, 2);
    } else {
      ctx.beginPath();
      ctx.arc(40, -49, 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Farmer Bram, chasing from the left with his dinner net. */
  function farmer(x, feetY, runPhase, gap, silent = false) {
    const hurry = gap < 12 ? 1.35 : 1;
    const swing = Math.sin(runPhase * hurry) * 0.9;
    ctx.save();
    ctx.translate(x, feetY - 52);
    // Legs in overalls.
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 26);
    ctx.lineTo(-4 + swing * 20, 52);
    ctx.moveTo(8, 26);
    ctx.lineTo(8 - swing * 20, 52);
    ctx.stroke();
    // Body: red shirt, blue overalls.
    ctx.fillStyle = PALETTE.farmerShirt;
    rr(-20, -14, 44, 42, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(-14, 8, 32, 20);
    ctx.fillStyle = PALETTE.farmerShirt;
    ctx.fillRect(-20, -14, 44, 10);
    // Arms reaching forward, one holding the net.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(16, -6);
    ctx.lineTo(44, -16 + swing * 6);
    ctx.moveTo(14, 6);
    ctx.lineTo(40, 2 - swing * 6);
    ctx.stroke();
    // The dinner net.
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(58, -18, 20, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,230,200,0.8)';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(58 - 18, -18 + i * 9);
      ctx.lineTo(58 + 18, -18 + i * 9);
      ctx.moveTo(58 + i * 9, -18 - 18);
      ctx.lineTo(58 + i * 9, -18 + 18);
      ctx.stroke();
    }
    // Head, moustache, straw hat.
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(6, -32, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath();
    ctx.ellipse(12, -26, 8, 3.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(12, -35, 2.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(6, -44, 22, 6, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(6, -48, 12, 7, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (!silent && gap < 12) {
      text("HE'S RIGHT BEHIND YOU!", x + 60, feetY - 128, 20, PALETTE.danger, 'center', 800);
    }
  }

  function hazard(hz, state) {
    const x = hz.x;
    const top = hz.y + 28 - hz.h;
    ctx.save();
    if (hz.kind === 'oven') {
      const flick = Math.sin(state.time * 11 + hz.bob) * 4;
      ctx.fillStyle = PALETTE.oven;
      rr(x - 48, top, 96, 128, 10);
      ctx.fill();
      ctx.fillStyle = '#2a2d36';
      ctx.fillRect(x - 34, top - 26, 22, 30);
      // Roaring mouth and flames.
      ctx.fillStyle = PALETTE.ovenHot;
      rr(x - 34, top + 44, 68, 52, 8);
      ctx.fill();
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = PALETTE.ovenFlame[i];
        ctx.beginPath();
        const fw = 26 - i * 6;
        ctx.ellipse(x, top + 58 + flick * (i + 1) * 0.3, fw, 20 - i * 4, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#cfd6df';
      ctx.fillRect(x - 40, top + 104, 80, 8);
      text('HOT!', x, top + 16, 20, '#ffd23e', 'center', 800);
      ctx.fillStyle = PALETTE.ovenHot;
      ctx.beginPath();
      ctx.arc(x + 34, top + 14, 5, 0, TAU);
      ctx.fill();
    } else if (hz.kind === 'hay') {
      ctx.fillStyle = PALETTE.hay;
      ctx.beginPath();
      ctx.ellipse(x, hz.y + 28 - 46, 48, 46, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = PALETTE.hayDark;
      ctx.lineWidth = 4;
      for (let r = 12; r <= 40; r += 14) {
        ctx.beginPath();
        ctx.ellipse(x, hz.y + 28 - 46, r, r * 0.96, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(x - 46, hz.y - 20);
      ctx.lineTo(x - 58, hz.y - 34);
      ctx.moveTo(x + 40, hz.y - 30);
      ctx.lineTo(x + 56, hz.y - 44);
      ctx.stroke();
    } else if (hz.kind === 'knife') {
      ctx.save();
      ctx.translate(x, hz.y + 28 - 24 + Math.sin(hz.bob) * 5);
      ctx.rotate(Math.sin(hz.bob * 0.7) * 0.5);
      // Spinning carving knife, blade first.
      ctx.fillStyle = PALETTE.knifeBlade;
      ctx.beginPath();
      ctx.moveTo(-56, -10);
      ctx.lineTo(28, -12);
      ctx.lineTo(56, 0);
      ctx.lineTo(28, 12);
      ctx.lineTo(-56, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(-40, -8, 52, 3);
      ctx.fillStyle = PALETTE.knifeHandle;
      rr(-78, -11, 26, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#d8c49a';
      ctx.beginPath();
      ctx.arc(-72, 0, 3, 0, TAU);
      ctx.arc(-60, 0, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
      text('!', x, hz.y - 62, 26, PALETTE.danger, 'center', 800);
    } else {
      // Fence: two posts and rails to jump.
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(x - 42, hz.y + 28 - 58, 12, 58);
      ctx.fillRect(x + 30, hz.y + 28 - 58, 12, 58);
      ctx.beginPath();
      ctx.moveTo(x - 48, hz.y - 14);
      ctx.lineTo(x + 48, hz.y - 14);
      ctx.lineTo(x + 48, hz.y - 4);
      ctx.lineTo(x - 48, hz.y - 4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 48, hz.y - 34);
      ctx.lineTo(x + 48, hz.y - 34);
      ctx.lineTo(x + 48, hz.y - 26);
      ctx.lineTo(x - 48, hz.y - 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function pickup(pk, state) {
    const bobY = Math.sin(pk.bob) * 6;
    const y = pk.y - 8 + bobY;
    if (pk.kind === 'corn') {
      ctx.save();
      ctx.translate(pk.x, y);
      ctx.rotate(Math.sin(pk.bob * 0.6) * 0.25);
      ctx.fillStyle = PALETTE.cornHusk;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(-24, 26);
      ctx.lineTo(-4, 18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, 6);
      ctx.lineTo(24, 26);
      ctx.lineTo(4, 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.corn;
      rr(-15, -22, 30, 34, 14);
      ctx.fill();
      ctx.fillStyle = '#d8a92e';
      for (let r = -14; r <= 10; r += 8) {
        ctx.fillRect(-13, r, 26, 2);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(pk.x, y);
      ctx.rotate(Math.sin(pk.bob) * 0.4);
      ctx.fillStyle = PALETTE.feather;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 20, 0.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.ellipse(-2, -4, 4, 12, 0.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#c9a13a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, 18);
      ctx.lineTo(-6, -18);
      ctx.stroke();
      ctx.restore();
    }
  }

  function hearts(x, y, lives) {
    for (let i = 0; i < LIVES; i += 1) {
      const hx = x + i * 34;
      ctx.save();
      ctx.translate(hx, y);
      ctx.fillStyle = i < lives ? '#ff5a6e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-14, -6, -8, -16, 0, -8);
      ctx.bezierCurveTo(8, -16, 14, -6, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** A little speaker glyph, drawn in paths so it never depends on a font. */
  function speakerIcon(cx, cy, muted) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = PALETTE.text;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-5, -6);
    ctx.lineTo(2, -12);
    ctx.lineTo(2, 12);
    ctx.lineTo(-5, 6);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    if (muted) {
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(18, 8);
      ctx.moveTo(18, -8);
      ctx.lineTo(8, 8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(6, 0, 7, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, 0, 12, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  function hud(state, best, ui) {
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    rr(12, 12, 1096, 64, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(12, 12, 1096, 64, 14);
    ctx.stroke();
    text('SCORE', 44, 30, 15, PALETTE.muted, 'left', 800);
    text(String(Math.floor(state.score)), 44, 58, 26, PALETTE.text, 'left', 800);
    text('DISTANCE', 218, 30, 15, PALETTE.muted, 'left', 800);
    text(`${Math.floor(state.distance)} m`, 218, 58, 26, PALETTE.text, 'left', 800);
    text('BEST', 400, 30, 15, PALETTE.muted, 'left', 800);
    text(String(Math.floor(best)), 400, 58, 26, PALETTE.text, 'left', 800);
    hearts(520, 46, state.lives);
    text('LIVES', 520, 26, 13, PALETTE.muted, 'left', 800);
    // Farmer gap: how close Bram is.
    const gapK = Math.max(0, Math.min(1, state.farmerGap / FARMER.startGap));
    text('FARMER', 660, 30, 15, gapK < 0.35 ? PALETTE.danger : PALETTE.muted, 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(660, 42, 150, 14, 7);
    ctx.fill();
    ctx.fillStyle = gapK < 0.35 ? PALETTE.danger : PALETTE.good;
    rr(660, 42, 150 * gapK, 14, 7);
    ctx.fill();
    text(gapK < 0.35 ? 'CLOSE!' : `${Math.floor(state.farmerGap)} m behind`, 660, 68, 13, PALETTE.text, 'left', 700);
    // Escape progress: the forest at the far end.
    text('ESCAPE', 850, 30, 15, PALETTE.muted, 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(850, 42, 200, 14, 7);
    ctx.fill();
    const prog = Math.max(0, Math.min(1, state.distance / ESCAPE_DISTANCE));
    ctx.fillStyle = PALETTE.good;
    rr(850, 42, 200 * prog, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#2e6b2e';
    ctx.beginPath();
    ctx.moveTo(1062, 30);
    ctx.lineTo(1074, 52);
    ctx.lineTo(1050, 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(1059, 52, 6, 8);
    text(`${Math.floor(state.distance)}/${ESCAPE_DISTANCE} m`, 850, 68, 13, PALETTE.text, 'left', 700);
    // Mute and pause buttons.
    for (const [key, b] of Object.entries(buttons)) {
      ctx.fillStyle = 'rgba(24,14,6,0.78)';
      rr(b.x, b.y, b.w, b.h, 12);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      rr(b.x, b.y, b.w, b.h, 12);
      ctx.stroke();
      if (key === 'mute') speakerIcon(b.x + b.w / 2, b.y + b.h / 2, ui.muted);
      else text('II', b.x + b.w / 2, b.y + b.h / 2 + 1, 20, PALETTE.text, 'center', 800);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    rr(x, y, w, h, 22);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    rr(x, y, w, h, 22);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(290, 90, 700, 546);
    text('~  GOBBLE RUN  ~', 640, 146, 56, PALETTE.text, 'center', 800);
    text('THE GREAT TURKEY ESCAPE', 640, 194, 24, PALETTE.panelEdge, 'center', 800);
    // Tilly stands well below the subtitle: her head clears it by ~35 px.
    turkey(640, 372, state.time * 6, 0, { big: 1.25 });
    text('Thanksgiving is coming, and Tilly the turkey', 640, 442, 21, PALETTE.text);
    text('is on the menu. Run, dodge the oven and the', 640, 470, 21, PALETTE.text);
    text('carving knife, grab corn — and reach the forest!', 640, 498, 21, PALETTE.text);
    text('UP / DOWN  change lane      SPACE / CLICK  jump', 640, 536, 20, PALETTE.muted, 'center', 700);
    text('LEFT / RIGHT  shuffle      P  pause      M  mute', 640, 562, 20, PALETTE.muted, 'center', 700);
    if (best > 0) text(`BEST SCORE  ${Math.floor(best)}`, 640, 590, 20, PALETTE.good, 'center', 800);
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO START', 640, 616, 22, '#ffd76b', 'center', 800);
    ctx.globalAlpha = 1;
  }

  function drawPaused(state, best) {
    ctx.fillStyle = 'rgba(10,6,2,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 250, 400, 220);
    text('PAUSED', 640, 300, 44, PALETTE.text, 'center', 800);
    text('Tilly is catching her breath.', 640, 348, 20, PALETTE.muted);
    text('P or SPACE to keep running', 640, 388, 20, PALETTE.text, 'center', 700);
    text(`Score ${Math.floor(state.score)}  •  ${Math.floor(state.distance)} m`, 640, 424, 18, PALETTE.muted);
  }

  function drawCaught(state, best) {
    ctx.fillStyle = 'rgba(20,4,2,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(240, 110, 800, 500);
    text('CAUGHT!', 640, 168, 64, PALETTE.danger, 'center', 800);
    text('Farmer Bram got you — Thanksgiving dinner is served…', 640, 222, 23, PALETTE.text);
    // Bram, proudly holding the (unharmed, indignant) turkey. Silent: no chase
    // warning on an end screen.
    farmer(500, 430, 0, 0, true);
    turkey(620, 430, 0, 0, { big: 0.9 });
    text('Tilly gave a final gobble and plotted her next escape.', 640, 486, 19, PALETTE.muted);
    text(`SCORE  ${Math.floor(state.score)}      DISTANCE  ${Math.floor(state.distance)} m      BEST  ${Math.floor(best)}`, 640, 528, 21, PALETTE.text, 'center', 800);
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO RUN AGAIN', 640, 572, 24, '#ffd76b', 'center', 800);
    ctx.globalAlpha = 1;
  }

  function drawEscaped(state, best) {
    ctx.fillStyle = 'rgba(4,20,8,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(240, 110, 800, 500);
    text('ESCAPED!', 640, 168, 64, PALETTE.good, 'center', 800);
    text('Tilly burst through the pine forest — no dinner today!', 640, 222, 23, PALETTE.text);
    turkey(640, 400, state.time * 6, Math.abs(Math.sin(state.time * 3)) * 26, { big: 1.4 });
    // Pine trees of freedom.
    for (const tx of [330, 390, 890, 950]) {
      ctx.fillStyle = '#2e6b2e';
      ctx.beginPath();
      ctx.moveTo(tx, 330);
      ctx.lineTo(tx + 34, 420);
      ctx.lineTo(tx - 34, 420);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3a1e';
      ctx.fillRect(tx - 5, 420, 10, 22);
    }
    text(`SCORE  ${Math.floor(state.score)}      DISTANCE  ${Math.floor(state.distance)} m      BEST  ${Math.floor(best)}`, 640, 528, 21, PALETTE.text, 'center', 800);
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO RUN AGAIN', 640, 572, 24, '#ffd76b', 'center', 800);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best, ui, jumpHeight) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2b1608';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    sky(state);
    farm(state);
    ground(state);
    // The world, in play order: pickups, hazards, farmer, turkey.
    for (const pk of state.pickups) pickup(pk, state);
    for (const hz of state.hazards) hazard(hz, state);
    if (screen !== SCREEN_TITLE) {
      // The farmer closes in as the gap shrinks, but never slides half off the
      // left edge: x stays >= 60, so he is always fully readable.
      const farmerX = Math.max(60, 150 - state.farmerGap * 3.5);
      farmer(farmerX, state.player.y + 28, state.player.runPhase, state.farmerGap);
    }
    const p = state.player;
    const blink = Math.floor(state.time * 0.7) % 5 === 0;
    if (!(p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0)) {
      turkey(p.x, p.y + 28, p.runPhase, jumpHeight, { blink });
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) hud(state, best, ui);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused(state, best);
    else if (screen === SCREEN_CAUGHT) drawCaught(state, best);
    else if (screen === SCREEN_ESCAPED) drawEscaped(state, best);
  }

  return {
    draw,
    /** On-screen buttons, in canvas CSS pixels, for the loop's hit test. */
    buttonRects() {
      return { mute: toCssRect(buttons.mute), pause: toCssRect(buttons.pause) };
    },
  };
}
