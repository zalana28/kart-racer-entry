// Screen-space HUD: lap counter, position, item slot, speedometer,
// live standings, minimap, countdown lights and the results panel.
// Everything is sized to stay readable when a screenshot is shrunk.

import { drawItemIcon } from './items.js';
import { drawKart } from './karts.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function panel(ctx, x, y, w, h, fill = 'rgba(10, 34, 29, 0.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.lineWidth = 2; ctx.stroke();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function drawLapAndPosition(ctx, state) {
  const player = state.karts[0];
  const position = state.standings.indexOf(player) + 1;
  panel(ctx, 18, 16, 238, 96);
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('LAP', 38, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(`${Math.min(player.lap, state.totalLaps)}/${state.totalLaps}`, 36, 94);
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('POSITION', 148, 46);
  ctx.fillStyle = position === 1 ? '#7CFC9A' : '#ffffff';
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(`${position}`, 150, 94);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`/${state.karts.length}`, 182, 94);
  // Race clock under the panel.
  panel(ctx, 18, 120, 150, 36, 'rgba(10, 34, 29, 0.62)');
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`⏱ ${formatTime(state.raceTime)}`, 32, 145);
  if (state.bestLap) {
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`BEST ${formatTime(state.bestLap)}`, 182, 143);
  }
}

export function drawStandings(ctx, state) {
  const x = 18, y = 168, w = 196, rowH = 27;
  panel(ctx, x, y, w, rowH * state.standings.length + 14, 'rgba(10, 34, 29, 0.62)');
  state.standings.forEach((kart, i) => {
    const ry = y + 8 + i * rowH;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(230, 57, 70, 0.85)';
      ctx.beginPath(); ctx.roundRect(x + 6, ry, w - 12, rowH - 3, 8); ctx.fill();
    }
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(x + 24, ry + 12, 8, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${kart.driver.toUpperCase()}`, x + 40, ry + 18);
    if (kart.finished) {
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('🏁', x + w - 14, ry + 18);
      ctx.textAlign = 'left';
    }
  });
}

export function drawMinimap(ctx, state) {
  const { samples, karts } = state;
  const w = 252, h = 172, x = 1280 - w - 18, y = 16;
  panel(ctx, x, y, w, h, 'rgba(10, 34, 29, 0.72)');
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('EMBER BAY CIRCUIT', x + 16, y + 24);
  const scale = Math.min((w - 28) / 2200, (h - 48) / 1500);
  const ox = x + (w - 2200 * scale) / 2, oy = y + 34 + (h - 44 - 1500 * scale) / 2;
  const px = (wx) => ox + wx * scale, py = (wy) => oy + wy * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => (i === 0 ? ctx.moveTo(px(s.x), py(s.y)) : ctx.lineTo(px(s.x), py(s.y))));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4f5a'; ctx.lineWidth = 4;
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(px(samples[0].x) - 2, py(samples[0].y) - 7, 4, 14);
  for (const kart of karts) {
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(px(kart.x), py(kart.y), kart.isPlayer ? 6.5 : 5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  }
}

export function drawItemSlot(ctx, state) {
  const player = state.karts[0];
  const x = 18, y = 720 - 128, size = 104;
  panel(ctx, x, y, size + 92, size);
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('ITEM · SPACE', x + 14, y + 24);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 14, y + 32, 62, 62, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  if (player.item) {
    drawItemIcon(ctx, player.item.id, x + 45, y + 63, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 17px ${FONT}`;
    const words = player.item.name.split(' ');
    words.forEach((word, i) => ctx.fillText(word, x + 88, y + 56 + i * 21));
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('?', x + 45, y + 76);
    ctx.textAlign = 'left';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('grab a', x + 88, y + 56);
    ctx.fillText('crate!', x + 88, y + 77);
  }
  if (player.shield > 0) {
    ctx.fillStyle = '#9be7ff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('🛡 SHIELD', x + size + 80, y + 24);
    ctx.textAlign = 'left';
  }
}

export function drawSpeedometer(ctx, state) {
  const player = state.karts[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  const cx = 1280 - 108, cy = 720 - 92, r = 74;
  ctx.fillStyle = 'rgba(10, 34, 29, 0.78)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  const start = Math.PI * 0.78, sweep = Math.PI * 1.44;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r - 16, start, start + sweep); ctx.stroke();
  const frac = Math.min(1, kmh / 190);
  ctx.strokeStyle = player.boost > 0 ? '#ff9e00' : '#06d6a0';
  ctx.beginPath(); ctx.arc(cx, cy, r - 16, start, start + sweep * frac); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), cx, cy + 12);
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('km/h', cx, cy + 34);
  if (player.boost > 0) {
    ctx.fillStyle = '#ff9e00';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText('🔥 BOOST!', cx, cy - 30);
  } else if (player.drifting) {
    ctx.fillStyle = '#9be7ff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('DRIFTING…', cx, cy - 30);
  }
}

export function drawToast(ctx, state) {
  if (!state.toast || state.toastUntil < performance.now()) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 34px ${FONT}`;
  const w = ctx.measureText(state.toast).width + 56;
  panel(ctx, 640 - w / 2, 86, w, 58, 'rgba(18, 60, 51, 0.88)');
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(state.toast, 640, 126);
  ctx.restore();
}

export function drawCountdown(ctx, state) {
  if (state.phase !== 'countdown') return;
  const step = Math.ceil(state.countdown);
  ctx.save();
  ctx.textAlign = 'center';
  // Three start lights.
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = 'rgba(10,34,29,0.8)';
    ctx.beginPath(); ctx.arc(640 + (i - 1) * 62, 112, 25, 0, 6.29); ctx.fill();
    ctx.fillStyle = lit ? (state.countdown <= 0.15 ? '#2ee66b' : '#e63946') : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(640 + (i - 1) * 62, 112, 18, 0, 6.29); ctx.fill();
  }
  ctx.font = `bold 76px ${FONT}`;
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(10,34,29,0.85)';
  const text = state.countdown > 0.15 ? String(step) : 'GO!';
  ctx.strokeText(text, 640, 232);
  ctx.fillStyle = state.countdown > 0.15 ? '#ffffff' : '#2ee66b';
  ctx.fillText(text, 640, 232);
  ctx.font = `bold 25px ${FONT}`;
  ctx.fillStyle = '#ffe9a8';
  ctx.strokeText('EMBER BAY GRAND PRIX · 3 LAPS · 8 RACERS', 640, 272);
  ctx.fillText('EMBER BAY GRAND PRIX · 3 LAPS · 8 RACERS', 640, 272);
  ctx.restore();
}

export function drawFinalLapBanner(ctx, state) {
  if (!state.finalLapFlash || performance.now() > state.finalLapFlash) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 54px ${FONT}`;
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(10,34,29,0.85)';
  ctx.strokeText('🏁 FINAL LAP!', 640, 220);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('🏁 FINAL LAP!', 640, 220);
  ctx.restore();
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function drawResults(ctx, state) {
  if (state.phase !== 'finished') return;
  const playerPos = state.standings.indexOf(state.karts[0]) + 1;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 26, 22, 0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  // Panel sits right of centre so the winner crossing the line stays in frame.
  const w = 528, h = 492, x = 724, y = 132, cx = x + w / 2;
  panel(ctx, x, y, w, h, 'rgba(12, 44, 38, 0.94)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('🏁 FINISH!', cx, y + 50);
  ctx.fillStyle = playerPos === 1 ? '#7CFC9A' : '#ffffff';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(playerPos === 1 ? 'YOU WIN! 🏆' : `YOU FINISHED ${ORDINALS[playerPos - 1]}`, cx, y + 108);
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Your time ${formatTime(state.karts[0].finishTime || state.raceTime)}` +
    (state.bestLap ? ` · best lap ${formatTime(state.bestLap)}` : ''), cx, y + 142);
  state.standings.forEach((kart, i) => {
    const ry = y + 172 + i * 36;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(230,57,70,0.85)';
      ctx.beginPath(); ctx.roundRect(x + 34, ry - 24, w - 68, 33, 9); ctx.fill();
    }
    const ghost = { ...kart, x: x + 78, y: ry - 8, angle: 0, boost: 0, shield: 0, steerVisual: 0 };
    drawKart(ctx, ghost, 0.52);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${ORDINALS[i]}  ${kart.driver.toUpperCase()}`, x + 112, ry);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : 'racing…', x + w - 48, ry);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press R to race again', cx, y + h - 24);
  ctx.restore();
}

export function drawPaused(ctx, state) {
  if (state.phase !== 'paused') return;
  ctx.save();
  ctx.fillStyle = 'rgba(8,26,22,0.5)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('PAUSED', 640, 340);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('P to resume · R to restart', 640, 388);
  ctx.restore();
}

export function drawHud(ctx, state) {
  drawLapAndPosition(ctx, state);
  drawStandings(ctx, state);
  drawMinimap(ctx, state);
  drawItemSlot(ctx, state);
  drawSpeedometer(ctx, state);
  drawToast(ctx, state);
  drawFinalLapBanner(ctx, state);
  drawCountdown(ctx, state);
  drawResults(ctx, state);
  drawPaused(ctx, state);
}
