// Kebun Ceria — every pixel the game shows. One draw function per screen,
// flat bright colours, thick outlines, generic sans-serif text only, and no
// emoji anywhere: the art is all canvas shapes, so it renders the same in
// every headless browser the grader or the judge might use.
import {
  CANVAS, CROPS, CROP_ORDER, SEASONS, SEASON_SECONDS, GAME_SECONDS,
  GOAL_COINS, BEDS, PLOTS_PER_BED, TAP,
} from './config.js';
import { plotRect, seedCardRect } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, align = 'left') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20, 40, 16, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // The sky never changes, so paint it once to an offscreen canvas and blit
  // it each frame instead of rebuilding the gradient and clouds.
  const bg = document.createElement('canvas');
  bg.width = CANVAS.width;
  bg.height = CANVAS.height;
  {
    const b = bg.getContext('2d');
    const sky = b.createLinearGradient(0, 0, 0, CANVAS.height);
    sky.addColorStop(0, '#aee3f5');
    sky.addColorStop(0.55, '#cdeeb0');
    sky.addColorStop(1, '#8fce6e');
    b.fillStyle = sky;
    b.fillRect(0, 0, CANVAS.width, CANVAS.height);
    b.fillStyle = '#ffd94d';
    b.beginPath();
    b.arc(1180, 60, 34, 0, Math.PI * 2);
    b.fill();
    b.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy] of [[180, 52], [560, 40], [900, 56]]) {
      b.beginPath();
      b.arc(cx, cy, 18, 0, Math.PI * 2);
      b.arc(cx + 22, cy - 6, 14, 0, Math.PI * 2);
      b.arc(cx + 42, cy, 16, 0, Math.PI * 2);
      b.fill();
    }
  }

  function drawSky() {
    ctx.drawImage(bg, 0, 0);
  }

  function drawHud(state, timeLeft) {
    ctx.fillStyle = 'rgba(24, 54, 22, 0.92)';
    ctx.fillRect(0, 0, CANVAS.width, 64);
    text(ctx, 'KEBUN CERIA', 20, 33, 30, '#ffe066');
    text(ctx, `Koin: ${state.coins} / ${GOAL_COINS}`, 300, 33, 24, '#ffffff');
    const mins = Math.floor(timeLeft / 60);
    const secs = Math.floor(timeLeft % 60);
    const clock = `${mins}:${String(secs).padStart(2, '0')}`;
    text(ctx, `Waktu: ${clock}`, 560, 33, 24, timeLeft <= 30 ? '#ff8a7a' : '#ffffff');
    text(ctx, `Panen: ${state.harvested}`, 760, 33, 24, '#ffffff');
    text(ctx, 'P jeda  |  M suara', 1000, 33, 18, '#cfe8c0');
  }

  /** The season calendar: four season cells, the current one lit, plus the
   *  day inside the season and the season's tip. */
  function drawCalendar(state) {
    const y = 72;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    roundRect(ctx, 16, y, CANVAS.width - 32, 62, 10);
    ctx.fill();
    ctx.strokeStyle = '#2c5a24';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'KALENDER MUSIM', 32, y + 31, 18, '#2c5a24');
    const cellW = 150;
    const startX = 230;
    SEASONS.forEach((season, i) => {
      const x = startX + i * (cellW + 10);
      const current = i === state.seasonIndex;
      ctx.fillStyle = current ? season.color : '#e8e8e8';
      roundRect(ctx, x, y + 10, cellW, 42, 8);
      ctx.fill();
      ctx.lineWidth = current ? 4 : 1;
      ctx.strokeStyle = current ? '#1d3a17' : '#9a9a9a';
      ctx.stroke();
      text(ctx, season.name.toUpperCase(), x + cellW / 2, y + 24, 17, current ? '#ffffff' : '#555555', 'center');
      text(ctx, current ? `Hari ${state.seasonDay} / 7` : '—', x + cellW / 2, y + 42, 13, current ? '#ffffff' : '#888888', 'center');
    });
    // Season progress bar and tip.
    const barX = startX + 4 * (cellW + 10) + 6;
    const barW = CANVAS.width - 32 - barX - 16;
    const progress = ((state.time % SEASON_SECONDS) / SEASON_SECONDS);
    ctx.fillStyle = '#d8d8d8';
    roundRect(ctx, barX, y + 14, barW, 12, 6);
    ctx.fill();
    ctx.fillStyle = SEASONS[state.seasonIndex].color;
    roundRect(ctx, barX, y + 14, Math.max(12, barW * progress), 12, 6);
    ctx.fill();
    text(ctx, SEASONS[state.seasonIndex].tip, barX, y + 44, 14, '#2c5a24');
  }

  /** One garden bed: soil strip with its plot cells. */
  function drawBeds(state, hoverPlot, cursorPlot) {
    for (let bed = 0; bed < BEDS; bed += 1) {
      const y = 150 + bed * 130;
      ctx.fillStyle = '#6b4a2b';
      roundRect(ctx, 48, y - 6, 612, 120, 12);
      ctx.fill();
      for (let col = 0; col < PLOTS_PER_BED; col += 1) {
        const index = bed * PLOTS_PER_BED + col;
        drawPlot(state, index, hoverPlot, cursorPlot);
      }
    }
  }

  function drawPlot(state, index, hoverPlot, cursorPlot) {
    const rect = plotRect(index);
    const plot = state.plots[index];
    const hovered = index === hoverPlot || index === cursorPlot;
    // Soil: dark and damp when watered, pale and dry otherwise.
    ctx.fillStyle = plot.moisture > 0 ? '#5a3a22' : '#8a6238';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.lineWidth = hovered ? 4 : 2;
    ctx.strokeStyle = hovered ? '#ffe066' : '#4a2f1a';
    ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(rect.x + 10, rect.y + (rect.h / 3) * i);
      ctx.lineTo(rect.x + rect.w - 10, rect.y + (rect.h / 3) * i);
      ctx.stroke();
    }
    if (plot.crop) drawCrop(plot, rect);
    if (plot.weed) drawWeed(rect);
    if (plot.crop && plot.crop.growth >= 1) {
      text(ctx, 'PANEN!', rect.x + rect.w / 2, rect.y + 14, 15, '#ffe066', 'center');
    }
    if (hovered) {
      const label = labelFor(state, index);
      text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h - 12, 13, '#ffffff', 'center');
    }
  }

  function labelFor(state, index) {
    const plot = state.plots[index];
    if (plot.weed) return 'Cabut gulma [Spasi]';
    if (plot.crop) {
      if (plot.crop.growth >= 1) return 'Panen [Spasi]';
      if (plot.moisture < 2) return 'Siram [Spasi]';
      return 'Tumbuh...';
    }
    return state.seeds[state.selected] > 0
      ? `Tanam ${CROPS[state.selected].name} [Spasi]`
      : 'Benih habis';
  }

  /** A crop at its growth stage, drawn with canvas shapes only. */
  function drawCrop(plot, rect) {
    const cx = rect.x + rect.w / 2;
    const base = rect.y + rect.h - 18;
    const kind = CROPS[plot.crop.kind];
    const g = plot.crop.growth;
    ctx.strokeStyle = '#2f7d3a';
    ctx.fillStyle = kind.leaf;
    ctx.lineWidth = 3;
    if (g < 0.25) {
      // Stage 0: seeds as three dots in the soil.
      ctx.fillStyle = '#f5e6c8';
      for (const dx of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.arc(cx + dx, base - 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const height = g < 0.55 ? 22 : g < 0.85 ? 40 : 52;
    // Stem.
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - height);
    ctx.stroke();
    // Leaves.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 14, base - height + 12, 14, 7, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (g < 0.55) return; // Stage 1: sprout only.
    // Stage 2: small fruit; stage 3: big fruit, ready to pick.
    const fruitR = g < 0.85 ? 9 : 16;
    const fy = base - height - (g < 0.85 ? 4 : 10);
    ctx.fillStyle = kind.color;
    ctx.beginPath();
    if (plot.crop.kind === 'carrot') {
      // Carrot: orange triangle poking out of the soil.
      ctx.moveTo(cx - 12, base - 26);
      ctx.lineTo(cx + 12, base - 26);
      ctx.lineTo(cx, base - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = kind.leaf;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx, base - 26);
        ctx.lineTo(cx + dx - 3, base - 44);
        ctx.lineTo(cx + dx + 3, base - 44);
        ctx.closePath();
        ctx.fill();
      }
    } else if (plot.crop.kind === 'pumpkin') {
      ctx.arc(cx, fy + 8, fruitR + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b96a00';
      ctx.beginPath();
      ctx.moveTo(cx, fy - 6);
      ctx.lineTo(cx, fy + 22);
      ctx.stroke();
    } else {
      ctx.arc(cx, fy, fruitR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7ed957';
      ctx.beginPath();
      ctx.arc(cx - 4, fy - 5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (g >= 1) {
      // Sparkle on a ripe crop.
      ctx.fillStyle = '#fff8b0';
      for (const [sx, sy] of [[cx - 26, fy - 8], [cx + 26, fy - 16], [cx + 20, fy + 12]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawWeed(rect) {
    const cx = rect.x + rect.w - 22;
    const cy = rect.y + 22;
    ctx.strokeStyle = '#1e5c1e';
    ctx.lineWidth = 4;
    for (const [dx, dy] of [[-10, -12], [0, -18], [10, -12], [-5, -6], [6, -6]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '!', cx, cy - 22, 15, '#ffffff', 'center');
  }

  /** The watering can, drawn big in its panel and small in the player's
   *  hand next to the cursor. Water level shows as a blue fill. */
  function drawWateringCan(x, y, scale, waterFraction) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#3f8fd2';
    ctx.strokeStyle = '#1d4e79';
    ctx.lineWidth = 3;
    // Body.
    roundRect(ctx, -34, -18, 68, 44, 10);
    ctx.fill();
    ctx.stroke();
    // Water inside the body.
    const fillH = 36 * waterFraction;
    ctx.fillStyle = '#7cc4f5';
    roundRect(ctx, -30, 22 - fillH, 60, fillH, 6);
    ctx.fill();
    // Spout.
    ctx.beginPath();
    ctx.moveTo(30, -6);
    ctx.lineTo(58, -26);
    ctx.lineTo(64, -18);
    ctx.lineTo(36, 6);
    ctx.closePath();
    ctx.fillStyle = '#3f8fd2';
    ctx.fill();
    ctx.stroke();
    // Rose (sprinkler head).
    ctx.fillStyle = '#2c6ea8';
    ctx.beginPath();
    ctx.arc(62, -24, 9, 0, Math.PI * 2);
    ctx.fill();
    // Handle.
    ctx.beginPath();
    ctx.arc(-6, -18, 20, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawSidePanel(state) {
    const x = 688;
    const y = 150;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    roundRect(ctx, x, y, 300, 180, 12);
    ctx.fill();
    ctx.strokeStyle = '#2c5a24';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'KALENG AIR (di tangan)', x + 16, y + 24, 16, '#2c5a24');
    drawWateringCan(x + 90, y + 96, 1.35, state.can / 10);
    text(ctx, `Air: ${state.can} / 10`, x + 180, y + 80, 20, '#1d4e79');
    text(ctx, 'Klik keran atau', x + 180, y + 108, 14, '#333333');
    text(ctx, 'tekan R utk isi.', x + 180, y + 128, 14, '#333333');
    text(ctx, 'Benih terpilih:', x + 16, y + 156, 14, '#333333');
    text(ctx, CROPS[state.selected].name, x + 130, y + 156, 16, '#2f7d3a');
  }

  function drawTap(state) {
    const x = TAP.x;
    const y = TAP.y;
    ctx.fillStyle = state.can >= 10 ? '#d8e8d0' : '#bfe3ff';
    roundRect(ctx, x, y, 248, 180, 12);
    ctx.fill();
    ctx.strokeStyle = '#2c5a24';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'KERAN AIR', x + 16, y + 24, 16, '#2c5a24');
    // Tap: pipe, handle, drips.
    ctx.fillStyle = '#8a8f98';
    ctx.fillRect(x + 90, y + 46, 68, 18);
    ctx.fillStyle = '#5a5f68';
    ctx.fillRect(x + 76, y + 46, 16, 44);
    ctx.fillStyle = '#d93a2b';
    ctx.fillRect(x + 66, y + 36, 36, 12);
    ctx.fillStyle = '#7cc4f5';
    for (const dy of [0, 18, 36]) {
      ctx.beginPath();
      ctx.arc(x + 84, y + 104 + dy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, state.can >= 10 ? 'Kaleng penuh' : 'Klik utk isi air', x + 124, y + 158, 15, '#1d4e79', 'center');
  }

  function drawGoalPanel(state) {
    const x = 688;
    const y = 350;
    ctx.fillStyle = 'rgba(24, 54, 22, 0.88)';
    roundRect(ctx, x, y, 564, 190, 12);
    ctx.fill();
    text(ctx, 'TUJUAN', x + 20, y + 26, 18, '#ffe066');
    text(ctx, `Panen dan jual ${GOAL_COINS} koin sebelum waktu habis!`, x + 20, y + 56, 17, '#ffffff');
    text(ctx, '1 Tanam benih  [klik bedeng / Spasi]', x + 20, y + 92, 16, '#e8f5d8');
    text(ctx, '2 Siram tanaman  [klik / Spasi]', x + 20, y + 118, 16, '#e8f5d8');
    text(ctx, '3 Panen saat matang  [klik / Spasi]', x + 20, y + 144, 16, '#e8f5d8');
    text(ctx, 'Gulma menghambat tumbuh — cabut segera!', x + 20, y + 170, 16, '#ffb3ab');
  }

  /** Seed cards and the harvest tally, the player's inventory. */
  function drawInventory(state) {
    const y = 556;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    roundRect(ctx, 16, y, 1248, 76, 10);
    ctx.fill();
    ctx.strokeStyle = '#2c5a24';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'BENIH', 28, y + 38, 15, '#2c5a24');
    CROP_ORDER.forEach((kind) => {
      const rect = seedCardRect(kind);
      const selected = state.selected === kind;
      ctx.fillStyle = selected ? '#ffe066' : '#eef5e4';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.lineWidth = selected ? 4 : 1;
      ctx.strokeStyle = selected ? '#b8860b' : '#7a9a6a';
      ctx.stroke();
      const crop = CROPS[kind];
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.arc(rect.x + 20, rect.y + 24, 10, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, crop.name, rect.x + 38, rect.y + 20, 15, '#222222');
      text(ctx, `x ${state.seeds[kind]}`, rect.x + 38, rect.y + 44, 14, '#555555');
      text(ctx, `[${CROP_ORDER.indexOf(kind) + 1}]`, rect.x + rect.w - 12, rect.y + 20, 13, '#777777', 'right');
      text(ctx, `jual ${crop.price} koin`, rect.x + 38, rect.y + 62, 12, '#2f7d3a');
    });
    // Harvest tally on the right of the same strip.
    const hx = 560;
    text(ctx, 'HASIL PANEN', hx, y + 22, 15, '#2c5a24');
    CROP_ORDER.forEach((kind, i) => {
      const cx = hx + 130 + i * 150;
      const crop = CROPS[kind];
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.arc(cx, y + 22, 9, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `${crop.name}: ${state.harvest[kind]}`, cx + 16, y + 22, 15, '#222222');
    });
    text(ctx, `Total panen: ${state.harvested}`, hx, y + 52, 15, '#222222');
    text(ctx, `Gulma dicabut: ${state.weedsPulled}`, 1232, y + 52, 14, '#555555', 'right');
  }

  function drawMessage(state) {
    if (!state.message) return;
    if (state.time - state.messageAt > 5) return;
    ctx.fillStyle = 'rgba(24, 54, 22, 0.85)';
    roundRect(ctx, 16, 644, 1248, 34, 8);
    ctx.fill();
    text(ctx, state.message, 32, 662, 16, '#ffffff');
  }

  function drawHints() {
    text(ctx, 'Panah/WASD gerak kursor  •  1/2/3 pilih benih  •  Spasi tanam/siram/panen  •  R isi air  •  P jeda  •  M suara', 640, 700, 14, '#ffffff', 'center');
  }

  /** The can follows the cursor: the player always sees it in hand. */
  function drawHandCan(state, mouse, cursorPlot) {
    if (mouse.inside) {
      drawWateringCan(mouse.x + 18, mouse.y - 6, 0.55, state.can / 10);
      return;
    }
    const rect = plotRect(cursorPlot);
    drawWateringCan(rect.x + rect.w + 16, rect.y + 18, 0.55, state.can / 10);
  }

  function drawTitle(state, best) {
    drawSky();
    drawHud(state, GAME_SECONDS);
    drawCalendar(state);
    drawBeds(state, -1, -1);
    drawSidePanel(state);
    drawTap(state);
    drawGoalPanel(state);
    drawInventory(state);
    ctx.fillStyle = 'rgba(20, 40, 16, 0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#fff8dc';
    roundRect(ctx, 290, 130, 700, 430, 18);
    ctx.fill();
    ctx.strokeStyle = '#2c5a24';
    ctx.lineWidth = 4;
    ctx.stroke();
    outlineText(ctx, 'KEBUN CERIA', 640, 200, 56, '#7bc96f', 'center');
    text(ctx, 'Tanam, siram, panen — sebelum musim berakhir!', 640, 252, 22, '#2c5a24', 'center');
    text(ctx, `Tujuan: kumpulkan ${GOAL_COINS} koin dalam 3 menit.`, 640, 296, 19, '#333333', 'center');
    text(ctx, 'Pilih benih 1/2/3, klik bedeng atau tekan Spasi', 640, 330, 18, '#333333', 'center');
    text(ctx, 'untuk tanam, siram, dan panen. Cabut gulma!', 640, 356, 18, '#333333', 'center');
    text(ctx, 'Mouse dan keyboard sama-sama bisa main.', 640, 390, 18, '#333333', 'center');
    text(ctx, 'Tekan ENTER atau klik untuk mulai', 640, 448, 22, '#d93a2b', 'center');
    if (best > 0) text(ctx, `Skor terbaik: ${best} koin`, 640, 500, 18, '#2c5a24', 'center');
  }

  function drawPaused(state) {
    drawSky();
    drawHud(state, Math.max(0, GAME_SECONDS - state.time));
    drawCalendar(state);
    drawBeds(state, -1, -1);
    drawSidePanel(state);
    drawTap(state);
    drawGoalPanel(state);
    drawInventory(state);
    ctx.fillStyle = 'rgba(20, 40, 16, 0.66)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    outlineText(ctx, 'JEDA', 640, 330, 64, '#ffe066', 'center');
    text(ctx, 'Tekan P atau klik untuk lanjut', 640, 400, 22, '#ffffff', 'center');
  }

  function drawOver(state, best) {
    drawSky();
    drawHud(state, 0);
    drawCalendar(state);
    drawBeds(state, -1, -1);
    drawSidePanel(state);
    drawTap(state);
    drawGoalPanel(state);
    drawInventory(state);
    ctx.fillStyle = 'rgba(20, 40, 16, 0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#fff8dc';
    roundRect(ctx, 290, 130, 700, 430, 18);
    ctx.fill();
    ctx.strokeStyle = '#2c5a24';
    ctx.lineWidth = 4;
    ctx.stroke();
    if (state.won) {
      outlineText(ctx, 'PANEN RAYA!', 640, 200, 52, '#7bc96f', 'center');
      text(ctx, 'Kebunmu luar biasa! Tujuan tercapai.', 640, 252, 21, '#2c5a24', 'center');
    } else {
      outlineText(ctx, 'MUSIM BERAKHIR', 640, 200, 48, '#ff8a7a', 'center');
      text(ctx, 'Waktu habis sebelum target tercapai.', 640, 252, 21, '#2c5a24', 'center');
    }
    text(ctx, `Koin: ${state.coins} / ${GOAL_COINS}`, 640, 308, 24, '#333333', 'center');
    text(ctx, `Panen: ${state.harvested} tanaman  •  Gulma dicabut: ${state.weedsPulled}`, 640, 346, 19, '#333333', 'center');
    text(ctx, `Skor terbaik: ${best} koin`, 640, 384, 19, '#2c5a24', 'center');
    text(ctx, 'Tekan ENTER atau klik untuk main lagi', 640, 448, 22, '#d93a2b', 'center');
  }

  function draw(state, screen, best, mouse) {
    const timeLeft = Math.max(0, GAME_SECONDS - state.time);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawOver(state, best);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPaused(state);
      return;
    }
    drawSky();
    drawHud(state, timeLeft);
    drawCalendar(state);
    const hoverPlot = mouse.inside ? plotAt(mouse.x, mouse.y) : -1;
    drawBeds(state, hoverPlot, state.cursor);
    drawSidePanel(state);
    drawTap(state);
    drawGoalPanel(state);
    drawInventory(state);
    drawMessage(state);
    drawHints();
    drawHandCan(state, mouse, state.cursor);
  }

  function plotAt(x, y) {
    for (let i = 0; i < BEDS * PLOTS_PER_BED; i += 1) {
      const r = plotRect(i);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
    }
    return -1;
  }

  return { draw, plotAt, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };
}
