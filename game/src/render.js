// Every pixel is drawn here, in code, from scratch: the sunset farm, the night
// forest edge, Tilly the turkey, Farmer Bram, the oven, the tractors, the fences,
// the corn and Turbo Feathers, and every screen. No images, no fonts loaded from
// anywhere — just canvas paths and system fonts. (No emoji anywhere, and no
// geometric glyphs in small text either: a headless or bare system font may have
// none, and a missing-glyph box in the cover shot would sink the entry. Control
// badges use plain words, and the play buttons are plain text.)
//
// v2 art: a detailed turkey (layered tail fan, flapping wings, squash-and-stretch
// on jumps and landings, a ground shadow that shrinks as she rises), eight
// hazard kinds with clear silhouettes — Low (pumpkin, hay bale) to jump, High
// (clothesline, low branch) to duck, Full-Lane (fence, tractor, oven) to dodge
// by lane, mud to jump or stumble in — plus a scrolling farm-to-forest backdrop
// (silos, swaying maple trees, pines closing in as the forest nears), dust and
// feather trails, Turbo speed lines, and a farmer silhouette that creeps along
// the bottom edge as the farmer closes in.
//
// v3 art: the 1,200 m escape is three visual zones. Zone 1 (0–400 m) is the
// barnyard on golden straw with wooden fences; zone 2 (400–850 m) crosses
// Pumpkin Creek on wooden bridge planks over blue-dusk water, pumpkin lanterns
// glowing along the track edges; zone 3 (850–1,200 m) is dark mossy forest,
// the fireflies growing denser and denser to the SANCTUARY gate. A toast banner
// announces each crossing, a small zone chip rides in the HUD, and the best
// score is shown as a gold BEST badge on the title and escaped screens.
//
// v4 art: the Harvest Stampede brings the farmer's headlights (a warm cone
// sweeping the track) and pulsing amber telegraph markers where the next wave
// will land; a close shave bursts gold sparkles and a rising "CLOSE SHAVE!
// +N" text, and the TURBO meter under the HUD fills with every shave; both
// end screens now carry the Sanctuary Scorecard — six run stats in a table
// plus the S/A/B/C rank medal — beside the turkey, with 1-Click Replay on
// the RUN AGAIN button (Space/Enter, as before).
//
// Layout note for the title screen: the big turkey stands BELOW the subtitle,
// never over it — her head clears the subtitle line by a good margin, and the
// story lines clear her feet. The farmer is clamped to x >= 60 in play so he is
// always fully in frame, looming from the left edge instead of sliding half off it.

import { BANNER_FADE, BANNER_SECONDS, ESCAPE_DISTANCE, FARMER, FIELD, LANES, LIVES, PALETTE, PLAYER, TURBO, ZONES, rankMedal, zoneOf } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mixHex(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1);
  const b = p(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

/** Thousands separators, e.g. 37012 -> '37,012'. */
function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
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
  // Set when the title / end screens draw, so clicks on them can be hit-tested.
  let playRect = { x: -9999, y: -9999, w: 0, h: 0 };
  let againRect = { x: -9999, y: -9999, w: 0, h: 0 };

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

  /** A gold pill with dark text: the BEST badge and the zone-crossing toast. */
  function pillBadge(cx, y, label, size = 18) {
    ctx.font = `800 ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
    const w = ctx.measureText(label).width + 40;
    ctx.fillStyle = PALETTE.badgeGold;
    rr(cx - w / 2, y - 16, w, 32, 16);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    rr(cx - w / 2, y - 16, w, 32, 16);
    ctx.stroke();
    ctx.fillStyle = PALETTE.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, y + 1);
  }

  /**
   * v4: the rank medal pill for the Sanctuary Scorecard — the grade letter in
   * its medal colour (S gold, A green, B sky blue, C silver) with the title
   * beside it, e.g. "S-RANK — THANKSGIVING LEGEND". A soft drop shadow lifts
   * it off the panel so the medal reads as the headline of the scorecard.
   */
  function medalPill(cx, y, score, size = 20) {
    const m = rankMedal(score);
    const color = m.grade === 'S' ? PALETTE.medalS : m.grade === 'A' ? PALETTE.medalA : m.grade === 'B' ? PALETTE.medalB : PALETTE.medalC;
    const label = `${m.grade}-RANK — ${m.title}`;
    ctx.font = `800 ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
    const w = ctx.measureText(label).width + 44;
    // Soft shadow under the pill.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(cx - w / 2, y - 17 + 3, w, 34, 17);
    ctx.fill();
    ctx.fillStyle = color;
    rr(cx - w / 2, y - 17, w, 34, 17);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    rr(cx - w / 2, y - 17, w, 34, 17);
    ctx.stroke();
    ctx.fillStyle = PALETTE.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, y + 1);
  }

  /**
   * v4: the Sanctuary Scorecard table — six run stats, label left and value
   * right, in a column `w` wide starting at (`x`, `y`). Returns the y just
   * below the last row, so the caller can place the medal under it.
   */
  function scorecard(state, x, y, w) {
    const rows = [
      ['DISTANCE', `${fmt(state.distance)} m`],
      ['GOLDEN CORN', String(state.cornEaten)],
      ['HAZARDS DODGED', String(state.dodged)],
      ['CLOSE SHAVES', String(state.closeShaves)],
      ['MAX MULTIPLIER', `x${state.maxMultiplier.toFixed(1)}`],
      ['FINAL SCORE', fmt(state.score)],
    ];
    const rowH = 30;
    rows.forEach(([label, value], i) => {
      const ry = y + i * rowH;
      text(label, x, ry, 17, PALETTE.muted, 'left', 700);
      text(value, x + w, ry, 20, label === 'FINAL SCORE' ? PALETTE.good : PALETTE.text, 'right', 800);
    });
    return y + rows.length * rowH;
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
    // How close the forest is: pines creep in along the horizon as the run nears 1,200 m.
    const forestK = clamp01((state.distance - 800) / 400);
    // Far hills, greening as the forest nears.
    ctx.fillStyle = mixHex(mixHex(PALETTE.hillFar, '#4a2c4a', n * 0.7), '#5a6b3a', forestK * 0.55);
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, 452 - Math.sin(x * 0.006 + 1) * 26);
    ctx.lineTo(FIELD.width, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    // Pine silhouettes on the far ridge, fading in with the forest.
    if (forestK > 0.02) {
      ctx.fillStyle = `rgba(30,74,30,${0.75 * forestK})`;
      for (let i = 0; i < 14; i += 1) {
        const px = 40 + i * 92;
        const ph = 34 + ((i * 37) % 30);
        const py = 452 - Math.sin(px * 0.006 + 1) * 26;
        ctx.beginPath();
        ctx.moveTo(px, py - ph);
        ctx.lineTo(px + 16, py);
        ctx.lineTo(px - 16, py);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Grain silos, drifting slowly with the parallax.
    for (let s = 0; s < 2; s += 1) {
      const sx = 620 + s * 90 - ((state.scroll * 0.2) % 1600);
      if (sx < -80 || sx > FIELD.width + 80) continue;
      ctx.fillStyle = mixHex(PALETTE.silo, '#4a4e58', n * 0.6);
      ctx.fillRect(sx, 330, 56, 130);
      ctx.fillStyle = mixHex(PALETTE.siloTop, '#3a3e46', n * 0.6);
      ctx.beginPath();
      ctx.ellipse(sx + 28, 330, 28, 16, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = mixHex('rgba(0,0,0,0.18)', 'rgba(0,0,0,0.3)', n);
      ctx.lineWidth = 3;
      for (let ly = 352; ly < 450; ly += 24) {
        ctx.beginPath();
        ctx.moveTo(sx, ly);
        ctx.lineTo(sx + 56, ly);
        ctx.stroke();
      }
    }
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
    // Maple trees with autumn canopies, mid-parallax, swaying gently and shedding leaves.
    for (let m = 0; m < 3; m += 1) {
      const mx = 240 + m * 520 - ((state.scroll * 0.35) % 1600);
      if (mx < -90 || mx > FIELD.width + 90) continue;
      const mc = PALETTE.maple[m % 3];
      const sway = Math.sin(state.time * 0.8 + m * 2) * 4;
      ctx.fillStyle = mixHex('#5d3a1e', '#33241e', n * 0.6);
      ctx.fillRect(mx - 5, 420, 10, 44);
      ctx.fillStyle = mixHex(mc, '#6a3a2a', n * 0.5);
      ctx.beginPath();
      ctx.arc(mx + sway, 396, 42, 0, TAU);
      ctx.arc(mx - 32 + sway, 414, 28, 0, TAU);
      ctx.arc(mx + 32 + sway, 414, 28, 0, TAU);
      ctx.fill();
      ctx.fillStyle = mixHex(PALETTE.maple[(m + 1) % 3], '#7a3a2a', n * 0.5);
      ctx.beginPath();
      ctx.arc(mx - 12 + sway, 384, 18, 0, TAU);
      ctx.arc(mx + 16 + sway, 388, 14, 0, TAU);
      ctx.fill();
    }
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
    // v3: the field under Tilly's feet changes with the zone — golden straw in
    // the barnyard, a wooden bridge over a blue-dusk creek, dark mossy forest.
    // The lane geometry never changes, so the hitboxes stay exactly where v2
    // put them; only the paint changes.
    const zone = zoneOf(state.distance);
    const n = state.night;
    const fieldTop = zone === 1 ? PALETTE.creekTop : zone === 2 ? PALETTE.forestTop : mixHex(PALETTE.groundTop, '#c9a44a', 0.45);
    const fieldBot = zone === 1 ? PALETTE.creekBot : zone === 2 ? PALETTE.forestBot : mixHex(PALETTE.ground, '#a8873a', 0.35);
    const nightTop = zone === 1 ? '#1a2438' : zone === 2 ? '#16241a' : '#2c3a52';
    const nightBot = zone === 1 ? '#141d2c' : zone === 2 ? '#101c12' : '#24334a';
    ctx.fillStyle = mixHex(fieldTop, nightTop, n * 0.75);
    ctx.fillRect(0, 420, FIELD.width, 300);
    ctx.fillStyle = mixHex(fieldBot, nightBot, n * 0.75);
    ctx.fillRect(0, 560, FIELD.width, 160);

    if (zone === 1) {
      // Pumpkin Creek: wooden bridge planks over the water, one planked lane
      // per running lane, with cross-plank seams, nail dots and water glints
      // between the boards.
      for (const laneY of LANES) {
        ctx.fillStyle = mixHex(PALETTE.plank, '#3a2c1c', n * 0.55);
        rr(0, laneY - 34, FIELD.width, 62, 8);
        ctx.fill();
        ctx.strokeStyle = mixHex(PALETTE.plankDark, '#2a2013', n * 0.55);
        ctx.lineWidth = 3;
        const off = -((state.scroll * 1.0) % 64);
        for (let x = off; x < FIELD.width + 64; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, laneY - 34);
          ctx.lineTo(x, laneY + 28);
          ctx.stroke();
        }
        ctx.fillStyle = mixHex(PALETTE.plankNail, '#241a10', n * 0.55);
        for (let x = off + 32; x < FIELD.width + 64; x += 64) {
          ctx.beginPath();
          ctx.arc(x - 14, laneY - 18, 2.5, 0, TAU);
          ctx.arc(x + 14, laneY + 12, 2.5, 0, TAU);
          ctx.fill();
        }
        // Water glints between the planks.
        ctx.fillStyle = mixHex(PALETTE.creekShine, 'rgba(140,170,210,0.18)', n * 0.4);
        for (let i = 0; i < 8; i += 1) {
          const wx = ((i * 197 - state.scroll * 0.6) % 1400 + 1400) % 1400 - 60;
          const wy = laneY + 34 + ((i * 53) % 22);
          ctx.fillRect(wx, wy, 54, 3);
        }
      }
      // Bridge rails along the back of the track.
      ctx.fillStyle = mixHex(PALETTE.plankDark, '#2a2013', n * 0.55);
      for (let x = -((state.scroll * 1.0) % 110); x < FIELD.width + 110; x += 110) {
        ctx.fillRect(x, 392, 12, 40);
      }
      ctx.fillRect(0, 398, FIELD.width, 7);
      ctx.fillRect(0, 418, FIELD.width, 7);
      // Pumpkin lanterns glowing along the track edges (just above the top
      // lane and just below the bottom lane, clear of the turkey's path).
      for (const ly of [432, 694]) {
        for (let i = 0; i < 6; i += 1) {
          const lx = ((i * 283 - state.scroll * 1.0) % 1600 + 1600) % 1600 - 80;
          const flick = 0.75 + 0.25 * Math.sin(state.time * 3 + i * 2);
          const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 46);
          glow.addColorStop(0, `rgba(255,150,40,${0.5 * flick})`);
          glow.addColorStop(1, 'rgba(255,150,40,0)');
          ctx.fillStyle = glow;
          ctx.fillRect(lx - 46, ly - 46, 92, 92);
          ctx.fillStyle = mixHex(PALETTE.pumpkin, '#7a3c10', n * 0.4);
          ctx.beginPath();
          ctx.ellipse(lx, ly, 20, 15, 0, 0, TAU);
          ctx.fill();
          // Jack-o'-lantern face: triangle eyes and a jagged grin.
          ctx.fillStyle = '#2a1608';
          ctx.beginPath();
          ctx.moveTo(lx - 10, ly - 6);
          ctx.lineTo(lx - 5, ly - 1);
          ctx.lineTo(lx - 10, ly + 2);
          ctx.closePath();
          ctx.moveTo(lx + 10, ly - 6);
          ctx.lineTo(lx + 5, ly - 1);
          ctx.lineTo(lx + 10, ly + 2);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(lx - 9, ly + 6);
          ctx.lineTo(lx - 3, ly + 10);
          ctx.lineTo(lx + 3, ly + 6);
          ctx.lineTo(lx + 9, ly + 10);
          ctx.lineTo(lx + 9, ly + 7);
          ctx.lineTo(lx - 9, ly + 7);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else {
      // Dirt lanes — golden straw in the barnyard, darker with moss creeping
      // in through the deep woods.
      for (const laneY of LANES) {
        ctx.fillStyle = zone === 2 ? mixHex(PALETTE.forestDirt, '#2a2418', n * 0.6) : mixHex(PALETTE.dirt, '#4a3a55', n * 0.6);
        rr(0, laneY - 34, FIELD.width, 62, 30);
        ctx.fill();
        ctx.fillStyle = mixHex('rgba(0,0,0,0.10)', 'rgba(0,0,0,0.25)', n);
        rr(0, laneY + 16, FIELD.width, 12, 6);
        ctx.fill();
        if (zone === 2) {
          ctx.fillStyle = mixHex(PALETTE.moss, '#1e2c18', n * 0.5);
          for (let i = 0; i < 26; i += 1) {
            const mx = ((i * 211 - state.scroll * 1.0) % 1400 + 1400) % 1400 - 60;
            const my = laneY - 26 + ((i * 67) % 52);
            ctx.beginPath();
            ctx.ellipse(mx, my, 9, 5, 0, 0, TAU);
            ctx.fill();
          }
        }
      }
      // Scrolling grass tufts — moss clumps in the deep woods.
      ctx.strokeStyle = zone === 2 ? mixHex('#2e4a22', '#16241a', n * 0.7) : mixHex('#3f6b24', '#1e2c44', n * 0.7);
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
      // Fence along the back of the field, with perspective posts.
      ctx.fillStyle = mixHex(PALETTE.fence, '#4a3a4a', n * 0.6);
      for (let x = -((state.scroll * 1.0) % 90); x < FIELD.width + 90; x += 90) {
        ctx.fillRect(x, 396, 10, 34);
      }
      ctx.fillRect(0, 402, FIELD.width, 6);
      ctx.fillRect(0, 420, FIELD.width, 6);
    }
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
    // Dust puffs and loose feathers kicked up behind the turkey.
    for (const pt of state.particles) {
      const a = clamp01(pt.life / pt.maxLife);
      if (pt.kind === 'dust') {
        ctx.fillStyle = `rgba(214, 186, 140, ${0.5 * a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.s * (1.6 - a * 0.6), 0, TAU);
        ctx.fill();
      } else if (pt.kind === 'spark') {
        // v4: gold close-shave sparkles — bright, star-shaped, fading fast.
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = `rgba(255, 215, 107, ${0.95 * a})`;
        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) {
          const ang = (i * Math.PI) / 4;
          const rad = i % 2 === 0 ? pt.s : pt.s * 0.4;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = `rgba(255, 215, 107, ${0.9 * a})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, pt.s, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    // Speed lines while the Turbo Feather sprints.
    if (state.turboTimer > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 10; i += 1) {
        const ly = 440 + ((i * 53 + Math.floor(state.time * 900) * 7) % 260);
        const lx = ((i * 311 - state.time * 1400) % 1500 + 1500) % 1500 - 120;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 70 + (i % 3) * 30, ly);
        ctx.stroke();
      }
    }
    // Fireflies after dusk — denser the deeper the forest (v3): twice as many
    // over the creek, three times as many in the deep woods.
    if (state.night > 0.15) {
      const flyMult = zone === 2 ? 3 : zone === 1 ? 2 : 1;
      for (let k = 0; k < flyMult; k += 1) {
        for (const fly of state.fireflies) {
          const fx = (fly.x + k * 211) % FIELD.width;
          const fy = 80 + ((fly.y - 80 + k * 137) % 380);
          const glow = 0.35 + 0.65 * Math.abs(Math.sin(fly.p * 2 + k));
          ctx.fillStyle = `rgba(255, 230, 120, ${glow * state.night})`;
          ctx.beginPath();
          ctx.arc(fx + Math.sin(fly.p + k) * 14, fy + Math.cos(fly.p * 1.3 + k) * 10, 3.4, 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  /**
   * Tilly the turkey, mid-stride. (x, feetY) is where her feet touch the ground;
   * `jump` is her height off it. opts: big (scale), blink, ghost, sliding,
   * landT (landing squash), vz (vertical velocity, for stretch).
   */
  function turkey(x, feetY, runPhase, jump, opts = {}) {
    const big = opts.big || 1;
    const blink = opts.blink || false;
    const sliding = opts.sliding || false;
    const vz = opts.vz || 0;
    // Ground shadow: shrinks and fades as she rises.
    const shadowK = clamp01(1 - jump / 260);
    ctx.fillStyle = `rgba(0,0,0,${0.32 * shadowK})`;
    ctx.beginPath();
    ctx.ellipse(x, feetY + 4, 44 * big * (0.6 + 0.4 * shadowK), 9 * big * (0.6 + 0.4 * shadowK), 0, 0, TAU);
    ctx.fill();
    // Squash-and-stretch: stretch while rising or falling fast, squash on landing,
    // low and wide while sliding.
    let sx = 1;
    let sy = 1;
    if (sliding) {
      sx = 1.28;
      sy = 0.55;
    } else if (jump > 4) {
      const stretch = 1 + Math.min(0.14, Math.abs(vz) / 7000);
      sx = 2 - stretch;
      sy = stretch;
    } else if (opts.landT > 0) {
      sx = 1.18;
      sy = 0.82;
    }
    const bodyY = feetY - jump - (sliding ? 22 : 44) * big;
    const legSwing = Math.sin(runPhase) * (jump > 4 ? 0.35 : 1);
    ctx.save();
    ctx.translate(x, bodyY);
    ctx.scale(big * sx, big * sy);
    if (opts.ghost) ctx.globalAlpha = 0.55;
    // Fanned tail feathers: two layered rows with eye spots.
    for (let row = 0; row < 2; row += 1) {
      for (let i = -2; i <= 2; i += 1) {
        ctx.save();
        ctx.rotate(i * 0.32);
        ctx.fillStyle = PALETTE.tail[i + 2];
        ctx.beginPath();
        ctx.ellipse(-30 - row * 6, -18 + row * 8, 26 - row * 7, 10 - row * 2, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,200,0.85)';
        ctx.beginPath();
        ctx.ellipse(-48 - row * 6, -18 + row * 8, 7, 4.5, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    // Legs (tucked while sliding).
    ctx.strokeStyle = PALETTE.beak;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    if (!sliding) {
      ctx.beginPath();
      ctx.moveTo(-6, 34);
      ctx.lineTo(-6 + legSwing * 16, 44);
      ctx.moveTo(8, 34);
      ctx.lineTo(8 - legSwing * 16, 44);
      ctx.stroke();
    }
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 40, 34, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyLight;
    ctx.beginPath();
    ctx.ellipse(6, 12, 26, 18, 0, 0, TAU);
    ctx.fill();
    // Feather scallops on the breast.
    ctx.strokeStyle = 'rgba(107,61,34,0.55)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r += 1) {
      ctx.beginPath();
      ctx.arc(2 + r * 4, 6 + r * 8, 12 - r * 2, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
    // Far wing (darker, behind the body) and near wing, flapping.
    const flap = jump > 4
      ? -0.7 + Math.sin(runPhase * 2.2) * 0.35
      : -0.25 + Math.sin(runPhase * 1.3) * 0.22;
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.save();
    ctx.translate(-10, -8);
    ctx.rotate(0.3);
    ctx.beginPath();
    ctx.ellipse(-6, 0, 18, 10, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.save();
    ctx.translate(-4, -2);
    ctx.rotate(flap);
    ctx.beginPath();
    ctx.ellipse(-6, 0, 22, 13, -0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(201,141,84,0.7)';
    ctx.beginPath();
    ctx.ellipse(-10, 2, 12, 5, -0.4, 0, TAU);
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
    // Snood over the beak, beak, wattle, eye.
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(48, -52, 3, 7, 0.4, 0, TAU);
    ctx.fill();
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
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(41, -50, 1.2, 0, TAU);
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

  /**
   * The pursuer as a dark silhouette along the bottom edge of the track: the
   * closer the farmer (proximity 0..1), the further right he looms.
   */
  function farmerSilhouette(x, feetY, runPhase) {
    const swing = Math.sin(runPhase) * 0.9;
    ctx.save();
    ctx.translate(x, feetY - 40);
    ctx.fillStyle = 'rgba(20, 10, 6, 0.85)';
    ctx.strokeStyle = 'rgba(20, 10, 6, 0.85)';
    // Legs.
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 18);
    ctx.lineTo(-4 + swing * 16, 40);
    ctx.moveTo(8, 18);
    ctx.lineTo(8 - swing * 16, 40);
    ctx.stroke();
    // Body and head.
    rr(-16, -10, 36, 32, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(4, -24, 12, 0, TAU);
    ctx.fill();
    // Hat brim and the net, raised.
    ctx.beginPath();
    ctx.ellipse(4, -33, 18, 5, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.lineTo(38, -14 + swing * 5);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(48, -16, 14, 0, TAU);
    ctx.stroke();
    ctx.restore();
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
      // Loose straw sticking out.
      ctx.beginPath();
      ctx.moveTo(x - 46, hz.y - 20);
      ctx.lineTo(x - 58, hz.y - 34);
      ctx.moveTo(x + 40, hz.y - 30);
      ctx.lineTo(x + 56, hz.y - 44);
      ctx.moveTo(x - 20, hz.y - 58);
      ctx.lineTo(x - 30, hz.y - 72);
      ctx.stroke();
    } else if (hz.kind === 'pumpkin') {
      // A fat ridged pumpkin, low enough to jump.
      ctx.fillStyle = PALETTE.pumpkin;
      ctx.beginPath();
      ctx.ellipse(x, hz.y + 28 - 24, 36, 26, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = PALETTE.pumpkinDark;
      ctx.lineWidth = 3;
      for (const off of [-18, 0, 18]) {
        ctx.beginPath();
        ctx.ellipse(x + off, hz.y + 28 - 24, 8, 24, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.pumpkinStem;
      ctx.fillRect(x - 3, hz.y - 52, 7, 12);
      ctx.beginPath();
      ctx.ellipse(x + 12, hz.y - 46, 12, 5, -0.5, 0, TAU);
      ctx.fill();
    } else if (hz.kind === 'clothesline') {
      // Two posts and a sagging line of washing: duck under it.
      const sway = Math.sin(hz.bob) * 3;
      ctx.fillStyle = PALETTE.fenceDark;
      ctx.fillRect(x - 60, hz.y + 28 - 118, 8, 118);
      ctx.fillRect(x + 52, hz.y + 28 - 118, 8, 118);
      ctx.strokeStyle = PALETTE.clothesline;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 56, hz.y - 84);
      ctx.quadraticCurveTo(x, hz.y - 66 + sway, x + 56, hz.y - 84);
      ctx.stroke();
      // A shirt, a sock and a towel on the line.
      const items = [
        { dx: -32, w: 26, h: 30, c: '#c0392b' },
        { dx: 0, w: 12, h: 22, c: '#f2e6c8' },
        { dx: 28, w: 24, h: 26, c: '#2e5fa3' },
      ];
      for (const it of items) {
        const iy = hz.y - 78 + Math.sin(hz.bob + it.dx) * 2;
        ctx.fillStyle = it.c;
        ctx.fillRect(x + it.dx - it.w / 2, iy, it.w, it.h);
        ctx.fillStyle = '#8a6b42';
        ctx.fillRect(x + it.dx - 3, iy - 4, 6, 5);
      }
    } else if (hz.kind === 'branch') {
      // A low branch with leaves: duck under it.
      const sway = Math.sin(hz.bob * 0.8) * 4;
      ctx.strokeStyle = PALETTE.branch;
      ctx.lineCap = 'round';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(x - 58, hz.y - 96 + sway);
      ctx.quadraticCurveTo(x, hz.y - 108 + sway, x + 58, hz.y - 92 + sway);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 20, hz.y - 100 + sway);
      ctx.lineTo(x - 34, hz.y - 122 + sway);
      ctx.moveTo(x + 24, hz.y - 102 + sway);
      ctx.lineTo(x + 38, hz.y - 124 + sway);
      ctx.stroke();
      ctx.fillStyle = PALETTE.leafGreen;
      for (const [lx, ly, lr] of [[-30, -112, 12], [8, -118, 13], [36, -108, 11], [-8, -104, 10]]) {
        ctx.beginPath();
        ctx.ellipse(x + lx, hz.y + ly + sway, lr, lr * 0.6, 0.4, 0, TAU);
        ctx.fill();
      }
    } else if (hz.kind === 'fence') {
      // A tall wooden fence with a red warning flag: change lane, never jump it.
      ctx.fillStyle = PALETTE.fence;
      for (const px of [-42, 0, 30]) {
        ctx.fillRect(x + px - 6, hz.y + 28 - 96, 12, 96);
        ctx.beginPath();
        ctx.moveTo(x + px - 6, hz.y + 28 - 96);
        ctx.lineTo(x + px, hz.y + 28 - 108);
        ctx.lineTo(x + px + 6, hz.y + 28 - 96);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.fenceDark;
      for (const ry of [-74, -44, -16]) {
        ctx.fillRect(x - 48, hz.y + ry, 96, 9);
      }
      // Red flag on top: this one ends the run.
      ctx.fillStyle = PALETTE.danger;
      ctx.beginPath();
      ctx.moveTo(x + 30, hz.y + 28 - 108);
      ctx.lineTo(x + 52, hz.y + 28 - 100);
      ctx.lineTo(x + 30, hz.y + 28 - 90);
      ctx.closePath();
      ctx.fill();
    } else if (hz.kind === 'tractor') {
      // A farm tractor: big rear wheel, small front wheel, cabin, exhaust.
      const bobY = Math.sin(hz.bob) * 2;
      ctx.fillStyle = PALETTE.tractor;
      rr(x - 62, hz.y + 28 - 96 + bobY, 116, 52, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.tractorDark;
      ctx.fillRect(x - 62, hz.y + 28 - 52 + bobY, 116, 12);
      // Cabin with window.
      ctx.fillStyle = PALETTE.tractorDark;
      ctx.fillRect(x - 8, hz.y + 28 - 122 + bobY, 44, 34);
      ctx.fillStyle = '#bfe0f2';
      ctx.fillRect(x - 2, hz.y + 28 - 116 + bobY, 32, 22);
      // Exhaust pipe with a smoke puff.
      ctx.fillStyle = '#3c3f4a';
      ctx.fillRect(x + 40, hz.y + 28 - 118 + bobY, 8, 34);
      ctx.fillStyle = 'rgba(120,120,120,0.7)';
      ctx.beginPath();
      ctx.arc(x + 44, hz.y + 28 - 128 + bobY + Math.sin(state.time * 5) * 3, 8, 0, TAU);
      ctx.fill();
      // Wheels.
      for (const [wx, wr] of [[-34, 26], [44, 17]]) {
        ctx.fillStyle = PALETTE.tractorWheel;
        ctx.beginPath();
        ctx.arc(x + wx, hz.y + 28 - wr + bobY, wr, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#8a8f98';
        ctx.beginPath();
        ctx.arc(x + wx, hz.y + 28 - wr + bobY, wr * 0.45, 0, TAU);
        ctx.fill();
      }
      // Headlight.
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x + 56, hz.y + 28 - 84 + bobY, 6, 0, TAU);
      ctx.fill();
    } else if (hz.kind === 'mud') {
      // A mud puddle: jump it, or stumble through it.
      ctx.fillStyle = PALETTE.mudDark;
      ctx.beginPath();
      ctx.ellipse(x, hz.y + 26, 50, 11, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.mud;
      ctx.beginPath();
      ctx.ellipse(x, hz.y + 24, 44, 8, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.mudShine;
      ctx.beginPath();
      ctx.ellipse(x - 14, hz.y + 22, 16, 3, -0.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.mudDark;
      ctx.beginPath();
      ctx.arc(x + 30, hz.y + 16, 3, 0, TAU);
      ctx.arc(x - 34, hz.y + 18, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function pickup(pk, state) {
    const bobY = Math.sin(pk.bob) * 6;
    const y = pk.y - 8 + bobY;
    if (pk.kind === 'corn') {
      // Golden corn, glowing so it reads as a prize at speed.
      const glow = ctx.createRadialGradient(pk.x, y, 4, pk.x, y, 42);
      glow.addColorStop(0, 'rgba(242,201,76,0.55)');
      glow.addColorStop(1, 'rgba(242,201,76,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(pk.x - 42, y - 42, 84, 84);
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
      // Turbo Feather: bright, with sparkles — this one sprints and magnetises corn.
      const glow = ctx.createRadialGradient(pk.x, y, 4, pk.x, y, 46);
      glow.addColorStop(0, 'rgba(255,215,107,0.7)');
      glow.addColorStop(1, 'rgba(255,215,107,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(pk.x - 46, y - 46, 92, 92);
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
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const [sx, sy] of [[-20, -18], [18, -22], [22, 10]]) {
        ctx.beginPath();
        ctx.arc(pk.x + sx, y + sy + Math.sin(state.time * 4 + sx) * 3, 2, 0, TAU);
        ctx.fill();
      }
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
    // Top bar: score, multiplier, corn, best, lives, farmer gap, escape progress.
    ctx.fillStyle = PALETTE.panel;
    rr(12, 12, 1096, 64, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(12, 12, 1096, 64, 14);
    ctx.stroke();
    text('SCORE', 44, 30, 15, PALETTE.muted, 'left', 800);
    text(String(Math.floor(state.score)), 44, 58, 26, PALETTE.text, 'left', 800);
    // Multiplier: grows with corn and clean dodges, resets on a major hit.
    text('MULT', 200, 30, 15, PALETTE.muted, 'left', 800);
    text(`x${state.multiplier.toFixed(1)}`, 200, 58, 26, state.multiplier > 1 ? PALETTE.good : PALETTE.text, 'left', 800);
    // Corn counter.
    text('CORN', 296, 30, 15, PALETTE.muted, 'left', 800);
    ctx.fillStyle = PALETTE.corn;
    ctx.beginPath();
    ctx.ellipse(306, 56, 7, 10, 0, 0, TAU);
    ctx.fill();
    text(String(state.cornEaten), 320, 58, 26, PALETTE.text, 'left', 800);
    text('BEST', 396, 30, 15, PALETTE.muted, 'left', 800);
    text(String(Math.floor(best)), 396, 58, 26, PALETTE.text, 'left', 800);
    hearts(516, 46, state.lives);
    text('LIVES', 516, 26, 13, PALETTE.muted, 'left', 800);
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
    // Escape progress: the forest at the far end, with a tick for the best run.
    text('ESCAPE TO FOREST', 850, 30, 15, PALETTE.muted, 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(850, 42, 200, 14, 7);
    ctx.fill();
    const prog = Math.max(0, Math.min(1, state.distance / ESCAPE_DISTANCE));
    ctx.fillStyle = PALETTE.good;
    rr(850, 42, 200 * prog, 14, 7);
    ctx.fill();
    const bestDist = ui.bestDist || 0;
    if (bestDist > 0) {
      const bx = 850 + 200 * Math.max(0, Math.min(1, bestDist / ESCAPE_DISTANCE));
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.moveTo(bx, 38);
      ctx.lineTo(bx + 5, 48);
      ctx.lineTo(bx - 5, 48);
      ctx.closePath();
      ctx.fill();
    }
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
    // v4: the TURBO meter — a gold bar that fills with close shaves (0..1)
    // and runs full while a Turbo lasts, with the charge or the seconds
    // beside it. It only shows once a shave has charged it (or a Turbo runs).
    if (state.turboTimer > 0 || state.turboCharge > 0.02) {
      ctx.fillStyle = 'rgba(24,14,6,0.78)';
      rr(12, 84, 150, 30, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      rr(12, 84, 150, 30, 10);
      ctx.stroke();
      const fillK = state.turboTimer > 0 ? 1 : state.turboCharge;
      ctx.fillStyle = 'rgba(255,215,107,0.9)';
      rr(15, 87, 144 * fillK, 24, 8);
      ctx.fill();
      text(state.turboTimer > 0 ? `TURBO ${state.turboTimer.toFixed(1)}s` : `TURBO ${Math.round(state.turboCharge * 100)}%`, 172, 100, 16, PALETTE.text, 'left', 800);
    }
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
    // v3: the current zone, as a small chip under the buttons.
    const zone = zoneOf(state.distance);
    const zlabel = `ZONE ${zone + 1} • ${ZONES[zone].name}`;
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    const zw = ctx.measureText(zlabel).width + 22;
    ctx.fillStyle = 'rgba(24,14,6,0.78)';
    rr(1208 - zw, 84, zw, 26, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,201,76,0.7)';
    ctx.lineWidth = 1.5;
    rr(1208 - zw, 84, zw, 26, 9);
    ctx.stroke();
    text(zlabel, 1208 - zw / 2, 98, 13, PALETTE.panelEdge, 'center', 800);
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

  /** A control badge: a key chip and its action, drawn as one rounded chip. */
  function badge(cx, y, key, label) {
    const w = 30 + key.length * 11 + 12 + label.length * 9;
    const x = cx - w / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rr(x, y - 17, w, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,201,76,0.7)';
    ctx.lineWidth = 1.5;
    rr(x, y - 17, w, 34, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffd76b';
    rr(x + 8, y - 11, 30 + key.length * 11 - 12, 22, 6);
    ctx.fill();
    text(key, x + 8 + (30 + key.length * 11 - 12) / 2, y + 1, 15, '#3a2408', 'center', 800);
    text(label, x + 8 + (30 + key.length * 11 - 12) + 8, y + 1, 16, PALETTE.text, 'left', 700);
  }

  function bigButton(rect, label, pulse) {
    ctx.fillStyle = pulse ? '#ffcf4d' : '#f2c94c';
    rr(rect.x, rect.y, rect.w, rect.h, 16);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    rr(rect.x, rect.y, rect.w, rect.h, 16);
    ctx.stroke();
    text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 26, '#3a2408', 'center', 800);
  }

  /** A small golden corn cob, used as decoration beside the title. */
  function miniCorn(cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.25);
    ctx.fillStyle = PALETTE.corn;
    rr(-7 * s, -12 * s, 14 * s, 20 * s, 7 * s);
    ctx.fill();
    ctx.fillStyle = PALETTE.cornHusk;
    ctx.beginPath();
    ctx.moveTo(-7 * s, 4 * s);
    ctx.lineTo(-11 * s, 14 * s);
    ctx.lineTo(-2 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(7 * s, 4 * s);
    ctx.lineTo(11 * s, 14 * s);
    ctx.lineTo(2 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** v3: the gold BEST badge line for the title / escaped screens. */
  function bestBadgeLabel(best, ui) {
    let label = `BEST: ${fmt(best)}`;
    if (ui.bestDist > 0) label += `  •  BEST DISTANCE ${fmt(ui.bestDist)} m`;
    if (ui.escapes > 0) label += `  •  ESCAPES ${ui.escapes}`;
    return label;
  }

  function drawTitle(state, best, ui) {
    playRect = { x: 520, y: 556, w: 240, h: 52 };
    panel(290, 80, 700, 560);
    text('~  GOBBLE RUN  ~', 640, 136, 56, PALETTE.text, 'center', 800);
    text('THE GREAT TURKEY ESCAPE', 640, 182, 24, PALETTE.panelEdge, 'center', 800);
    miniCorn(352, 182, 1);
    miniCorn(928, 182, 1);
    if (best > 0 || ui.bestDist > 0 || ui.escapes > 0) {
      pillBadge(640, 214, bestBadgeLabel(best, ui), 18);
    }
    // Tilly idles below the subtitle, bobbing with her tail fanned.
    turkey(640, 350, state.time * 6, Math.abs(Math.sin(state.time * 2)) * 10, { big: 1.25, blink: Math.floor(state.time * 0.7) % 5 === 0 });
    text('Thanksgiving is coming, and Tilly the turkey', 640, 428, 21, PALETTE.text);
    text('is on the menu. Jump the pumpkins, duck the', 640, 456, 21, PALETTE.text);
    text('clotheslines, dodge the fences — reach the forest!', 640, 484, 21, PALETTE.text);
    badge(400, 522, 'LEFT RIGHT', 'LANE');
    badge(640, 522, 'UP / SPACE', 'JUMP');
    badge(880, 522, 'DOWN', 'DUCK');
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 4);
    bigButton(playRect, 'PLAY', pulse > 0.85);
    text('or press SPACE / click anywhere', 640, 626, 16, PALETTE.muted, 'center', 700);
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

  /** A five-pointed star, for the dizzy stars over a caught turkey. */
  function star(cx, cy, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  /**
   * v4: the end screens share one panel and one scorecard. The turkey (or the
   * farmer with her) stands on the left, the scorecard table and the rank
   * medal on the right, and RUN AGAIN + "or press SPACE" at the bottom —
   * Space/Enter is the 1-Click Replay, no delay, as before.
   */
  function drawCaught(state, best) {
    againRect = { x: 520, y: 572, w: 240, h: 50 };
    // Spotlight vignette: dark edges, a lit circle on the turkey.
    const vig = ctx.createRadialGradient(640, 400, 90, 640, 400, 620);
    vig.addColorStop(0, 'rgba(20,4,2,0.15)');
    vig.addColorStop(0.55, 'rgba(20,4,2,0.55)');
    vig.addColorStop(1, 'rgba(8,2,0,0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(220, 64, 840, 592);
    text('CAUGHT!', 640, 132, 60, PALETTE.danger, 'center', 800);
    text('Farmer Bram got you — Thanksgiving dinner is served…', 640, 178, 23, PALETTE.text);
    // Bram, proudly holding the (unharmed, indignant) turkey. Silent: no chase
    // warning on an end screen.
    farmer(430, 420, 0, 0, true);
    turkey(570, 420, 0, 0, { big: 0.9 });
    // The dinner net tangled over her, and dizzy stars circling her head.
    ctx.strokeStyle = 'rgba(240,230,200,0.9)';
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(570, 386);
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-52, i * 16);
      ctx.lineTo(52, i * 16 + 10);
      ctx.moveTo(i * 20, -44);
      ctx.lineTo(i * 20 + 8, 44);
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 3; i += 1) {
      const ang = state.time * 1.6 + (i * TAU) / 3;
      star(570 + Math.cos(ang) * 52, 330 + Math.sin(ang) * 14, 9, '#ffd76b');
    }
    // The Sanctuary Scorecard: six run stats plus the rank medal.
    scorecard(state, 700, 290, 320);
    medalPill(860, 490, state.score, 20);
    text(`BEST  ${fmt(best)}`, 860, 524, 18, PALETTE.muted, 'center', 700);
    text('Tilly gave a final gobble and plotted her next escape.', 640, 556, 19, PALETTE.muted);
    bigButton(againRect, 'RUN AGAIN', false);
    text('or press SPACE', 640, 638, 16, PALETTE.muted, 'center', 700);
  }

  function drawEscaped(state, best, ui) {
    againRect = { x: 520, y: 572, w: 240, h: 50 };
    // A woodland clearing: deep green, pines closing in.
    ctx.fillStyle = 'rgba(4,20,8,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const tx of [180, 260, 1020, 1100]) {
      ctx.fillStyle = PALETTE.pineDark;
      ctx.beginPath();
      ctx.moveTo(tx, 180);
      ctx.lineTo(tx + 60, 420);
      ctx.lineTo(tx - 60, 420);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3a1e';
      ctx.fillRect(tx - 8, 420, 16, 34);
    }
    panel(220, 64, 840, 592);
    text('ESCAPED!', 640, 128, 60, PALETTE.good, 'center', 800);
    text('Tilly burst through the pine forest — no dinner today!', 640, 172, 23, PALETTE.text);
    // The wooden sanctuary sign.
    ctx.fillStyle = PALETTE.signDark;
    ctx.fillRect(300, 250, 12, 90);
    ctx.fillRect(968, 250, 12, 90);
    ctx.fillStyle = PALETTE.signWood;
    rr(280, 240, 720, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.signDark;
    ctx.lineWidth = 3;
    rr(280, 240, 720, 56, 10);
    ctx.stroke();
    text('-  SANCTUARY REACHED  -', 640, 269, 28, '#fff3c4', 'center', 800);
    // A celebratory feather burst around the turkey, who stands left while
    // the scorecard takes the right side of the panel.
    for (let i = 0; i < 12; i += 1) {
      const ang = (i * TAU) / 12 + state.time * 0.5;
      const r = 65 + 18 * Math.sin(state.time * 2 + i);
      const fx = 400 + Math.cos(ang) * r;
      const fy = 380 + Math.sin(ang) * r * 0.7;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(ang);
      ctx.fillStyle = `rgba(255, 215, 107, ${0.75 + 0.25 * Math.sin(state.time * 3 + i)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 13, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    turkey(400, 430, state.time * 6, Math.abs(Math.sin(state.time * 3)) * 26, { big: 1.1 });
    // The Sanctuary Scorecard: six run stats plus the rank medal. It starts
    // at y=315, BELOW the wooden sign (which ends at y=296) — the v4 draft
    // had it at 290, so the DISTANCE row sat on the sign's bottom edge.
    scorecard(state, 700, 315, 320);
    medalPill(860, 505, state.score, 20);
    // v3: the gold BEST badge, under the medal (moved down with the card).
    pillBadge(640, 545, bestBadgeLabel(best, ui), 18);
    bigButton(againRect, 'RUN AGAIN', false);
    text('or press SPACE', 640, 638, 16, PALETTE.muted, 'center', 700);
  }

  /** The zone-crossing toast: a gold banner under the HUD, fading in and out. */
  function zoneBanner(state) {
    if (!state.bannerText || state.bannerT <= 0) return;
    const fadeIn = clamp01((BANNER_SECONDS - state.bannerT) / BANNER_FADE.in);
    const fadeOut = clamp01(state.bannerT / BANNER_FADE.out);
    const a = Math.min(fadeIn, fadeOut);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    pillBadge(640, 108, state.bannerText, 22);
    ctx.restore();
  }

  /** v4: the Stampede alarm — a red "HARVEST STAMPEDE!" pill under the zone banner. */
  function stampedeBanner(state) {
    const st = state.stampede;
    if (!st.active || st.bannerT <= 0) return;
    const a = clamp01(st.bannerT / 1);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '800 20px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    const label = 'HARVEST STAMPEDE!';
    const w = ctx.measureText(label).width + 40;
    ctx.fillStyle = PALETTE.stampedeRed;
    rr(640 - w / 2, 150 - 16, w, 32, 16);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    rr(640 - w / 2, 150 - 16, w, 32, 16);
    ctx.stroke();
    ctx.fillStyle = '#fff7e8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 640, 151);
    ctx.restore();
  }

  /**
   * v4: the Stampede's live FX — the farmer's headlights washing the track
   * from the left in a warm cone (bright at the lamp, fading to nothing at
   * the right edge, with a tighter bright core), and a pulsing amber
   * telegraph where each wave will land: a washed lane at the right edge,
   * a warning diamond with "!" and an expanding pulse ring — paint only, the
   * hazard itself spawns when the telegraph expires.
   */
  function stampedeFx(state, farmerX, farmerY) {
    const st = state.stampede;
    if (!st.active) return;
    // Headlight cone: warm light from the farmer's lamp, widening right.
    const fx = farmerX + 60;
    const fy = farmerY;
    const cone = ctx.createLinearGradient(fx, 0, FIELD.width, 0);
    cone.addColorStop(0, 'rgba(255, 220, 120, 0.30)');
    cone.addColorStop(0.45, 'rgba(255, 220, 120, 0.12)');
    cone.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 14);
    ctx.lineTo(FIELD.width, fy - 150);
    ctx.lineTo(FIELD.width, fy + 150);
    ctx.lineTo(fx, fy + 14);
    ctx.closePath();
    ctx.fill();
    // A tighter bright core inside the cone, from the lamp to mid-track.
    const core = ctx.createLinearGradient(fx, 0, FIELD.width * 0.5, 0);
    core.addColorStop(0, 'rgba(255, 232, 160, 0.22)');
    core.addColorStop(1, 'rgba(255, 232, 160, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 8);
    ctx.lineTo(FIELD.width * 0.5, fy - 70);
    ctx.lineTo(FIELD.width * 0.5, fy + 70);
    ctx.lineTo(fx, fy + 8);
    ctx.closePath();
    ctx.fill();
    // Two bright headlight dots at the farmer.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(fx - 8, fy - 22, 6, 0, TAU);
    ctx.arc(fx - 8, fy - 34, 6, 0, TAU);
    ctx.fill();
    // Telegraphs: a pulsing amber wash over the threatened lane's right edge,
    // a warning diamond with "!" and an expanding pulse ring.
    for (const tg of st.telegraphs) {
      const ly = LANES[tg.lane];
      const pulse = 0.45 + 0.45 * Math.sin(state.time * 12 + tg.lane * 2);
      ctx.fillStyle = `rgba(255, 176, 46, ${0.16 * pulse + 0.08})`;
      rr(1120, ly - 34, 160, 68, 8);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 176, 46, ${pulse})`;
      ctx.lineWidth = 3;
      rr(1120, ly - 34, 160, 68, 8);
      ctx.stroke();
      // Warning diamond with "!" and an expanding pulse ring around it.
      const dx = 1210;
      const dy = ly;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = `rgba(255, 176, 46, ${0.55 + 0.45 * pulse})`;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.restore();
      ctx.strokeStyle = `rgba(255, 176, 46, ${0.5 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(dx, dy, 26 + 6 * Math.sin(state.time * 12 + tg.lane), 0, TAU);
      ctx.stroke();
      text('!', dx, dy + 1, 26, '#3a2408', 'center', 800);
    }
  }

  /** v4: floating bonus texts ("CLOSE SHAVE! +625") rising and fading over the turkey. */
  function floatTexts(state) {
    for (const ft of state.floatTexts) {
      const a = clamp01(ft.t / ft.maxT);
      if (a <= 0) continue;
      ctx.save();
      ctx.globalAlpha = a;
      text(ft.text, ft.x, ft.y + 2, 22, '#3a2408', 'center', 800);
      text(ft.text, ft.x, ft.y, 22, PALETTE.shaveGold, 'center', 800);
      ctx.restore();
    }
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
    // The world, in play order: pickups, hazards, pursuer silhouette, farmer, turkey.
    for (const pk of state.pickups) pickup(pk, state);
    for (const hz of state.hazards) hazard(hz, state);
    if (screen === SCREEN_PLAY && state.farmerProximity > 0.12) {
      // The pursuer creeps along the bottom edge as he closes in.
      const silX = lerp(30, 330, state.farmerProximity);
      farmerSilhouette(silX, 706, state.player.runPhase);
    }
    // The farmer belongs to the live run only: the end screens draw their own
    // farmer (caught) or none at all (escaped — he lost).
    let farmerX = 0;
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      // The farmer closes in as the gap shrinks, but never slides half off the
      // left edge: x stays >= 60, so he is always fully readable.
      farmerX = Math.max(60, 150 - state.farmerGap * 3.5);
      farmer(farmerX, state.player.y + 28, state.player.runPhase, state.farmerGap);
    }
    const p = state.player;
    const blink = Math.floor(state.time * 0.7) % 5 === 0;
    // The world turkey is drawn only on the live run: the title and the end
    // screens draw their own turkey in the panel, so a second one must not
    // poke out from behind it.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      if (!(p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0)) {
        turkey(p.x, p.y + 28, p.runPhase, jumpHeight, {
          blink,
          sliding: p.slideT >= 0,
          landT: p.landT,
          vz: p.vz,
        });
      }
      // v4: Stampede headlights + telegraphs, and close-shave floating texts.
      stampedeFx(state, farmerX, p.y + 28);
      floatTexts(state);
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) hud(state, best, ui);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) zoneBanner(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) stampedeBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best, ui);
    else if (screen === SCREEN_PAUSED) drawPaused(state, best);
    else if (screen === SCREEN_CAUGHT) drawCaught(state, best);
    else if (screen === SCREEN_ESCAPED) drawEscaped(state, best, ui);
  }

  return {
    draw,
    /** On-screen buttons, in canvas CSS pixels, for the loop's hit test. */
    buttonRects() {
      return {
        mute: toCssRect(buttons.mute),
        pause: toCssRect(buttons.pause),
        play: toCssRect(playRect),
        again: toCssRect(againRect),
      };
    },
  };
}
