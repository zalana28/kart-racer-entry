// Pickup crates and the four Ember Bay items. Trailing racers draw the
// stronger comebacks, so a race is never settled before the last lap.

import { pointAt } from './track.js';

export const ITEMS = {
  pepper: { id: 'pepper', name: 'TURBO PEPPER', blurb: 'A fiery burst of speed', colour: '#ff5d3a' },
  bubble: { id: 'bubble', name: 'BUBBLE SHIELD', blurb: 'One free mistake, forgiven', colour: '#4cc9f0' },
  slick:  { id: 'slick',  name: 'OIL SLICK',    blurb: 'Drop it behind you',      colour: '#3a3f4a' },
  comet:  { id: 'comet',  name: 'COMET STAR',   blurb: 'Blazing speed + shield',  colour: '#ffd60a' },
};

// Rows of three crates across the road, spaced around the lap, plus a row
// just past the start line so the grid shot already shows what to grab.
export function makeItemCrates(samples) {
  const rows = [16, 52, 92, 132, 172, 212, 252];
  const crates = [];
  for (const at of rows) {
    for (const lateral of [-52, 0, 52]) {
      const p = pointAt(samples, at, lateral);
      crates.push({ x: p.x, y: p.y, at, lateral, taken: 0, phase: (at + lateral) * 0.37 });
    }
  }
  return crates;
}

// Chevron boost pads on the two fastest straights.
export function makeBoostPads(samples) {
  return [34, 150, 196].map((at) => {
    const p = pointAt(samples, at, 0);
    return { x: p.x, y: p.y, angle: p.angle, at };
  });
}

export function rollItem(position, fieldSize) {
  const behind = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 leading, 1 last
  const table = [
    ['slick', 0.30 - behind * 0.18],
    ['bubble', 0.30],
    ['pepper', 0.30 + behind * 0.10],
    ['comet', 0.10 + behind * 0.38],
  ];
  let roll = Math.random();
  for (const [id, weight] of table) {
    roll -= weight;
    if (roll <= 0) return ITEMS[id];
  }
  return ITEMS.pepper;
}

export function drawItemIcon(ctx, id, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  if (id === 'pepper') {
    // A curved chilli with a green stem and speed lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const dy of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(-13, dy); ctx.lineTo(-7, dy); ctx.stroke(); }
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.quadraticCurveTo(10, -10, 11, 2);
    ctx.quadraticCurveTo(11, 11, 2, 12);
    ctx.quadraticCurveTo(6, 4, 2, -2);
    ctx.quadraticCurveTo(-2, -6, -4, -9);
    ctx.fill();
    ctx.fillStyle = '#2a9d4f';
    ctx.beginPath(); ctx.ellipse(-3, -10, 6, 3.4, -0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(4, -3, 2.2, 5, 0.4, 0, 6.29); ctx.fill();
  } else if (id === 'bubble') {
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 13);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.5, 'rgba(140,225,255,0.45)');
    g.addColorStop(1, 'rgba(60,170,255,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-4.5, -5.5, 3.4, 2.1, -0.7, 0, 6.29); ctx.fill();
  } else if (id === 'slick') {
    ctx.fillStyle = '#23262d';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.quadraticCurveTo(9, -2, 9, 4);
    ctx.quadraticCurveTo(9, 12, 0, 12);
    ctx.quadraticCurveTo(-9, 12, -9, 4);
    ctx.quadraticCurveTo(-9, -2, 0, -13);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,200,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-3, 2, 2.4, 5, 0.25, 0, 6.29); ctx.fill();
  } else {
    // Comet star with a streaming tail.
    const tail = ctx.createLinearGradient(-14, 8, 2, -2);
    tail.addColorStop(0, 'rgba(255,140,0,0)');
    tail.addColorStop(1, 'rgba(255,190,40,0.9)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(3, -6); ctx.lineTo(-14, 9); ctx.lineTo(-5, 11); ctx.lineTo(7, 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 11.5 : 5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = 3 + Math.cos(a) * r, py = -3 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// A floating crate: glowing diamond shell, star core, bobbing over its
// own soft shadow so it reads from across the track.
export function drawItemCrate(ctx, crate, now) {
  if (crate.taken > 0) return;
  const bob = Math.sin(now / 320 + crate.phase) * 4;
  ctx.save();
  ctx.translate(crate.x, crate.y);
  ctx.fillStyle = 'rgba(20,40,25,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 15, 17, 6, 0, 0, 6.29); ctx.fill();
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(now / 700 + crate.phase) * 0.16);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  glow.addColorStop(0, 'rgba(255,230,140,0.75)');
  glow.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
  const shell = ctx.createLinearGradient(0, -22, 0, 22);
  shell.addColorStop(0, '#ffe66d');
  shell.addColorStop(0.5, '#ffb703');
  shell.addColorStop(1, '#fb8500');
  ctx.fillStyle = shell;
  ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.lineTo(17, 0); ctx.lineTo(0, 22); ctx.lineTo(-17, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(146,64,14,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.lineTo(0, 22);
  ctx.moveTo(-17, 0); ctx.lineTo(17, 0);
  ctx.stroke();
  drawItemIcon(ctx, 'comet', 0, 1, 21);
  ctx.restore();
}

export function drawBoostPad(ctx, pad, now) {
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(pad.angle);
  ctx.fillStyle = '#173a5e';
  ctx.beginPath();
  ctx.roundRect(-34, -52, 68, 104, 10);
  ctx.fill();
  const pulse = 0.65 + Math.sin(now / 150) * 0.35;
  ctx.fillStyle = `rgba(80, 220, 255, ${pulse})`;
  for (let i = 0; i < 3; i++) {
    const x = -20 + i * 20;
    ctx.beginPath();
    ctx.moveTo(x, -34); ctx.lineTo(x + 15, 0); ctx.lineTo(x, 34);
    ctx.lineTo(x + 9, 34); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 9, -34);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawOilSlick(ctx, slick) {
  ctx.save();
  ctx.translate(slick.x, slick.y);
  ctx.rotate(slick.spin);
  ctx.fillStyle = 'rgba(18, 20, 28, 0.88)';
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(90, 60, 160, 0.35)';
  ctx.beginPath(); ctx.ellipse(-6, -4, 15, 8, 0.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(120, 220, 255, 0.4)';
  ctx.beginPath(); ctx.ellipse(7, 5, 10, 5, -0.3, 0, 6.29); ctx.fill();
  ctx.restore();
}
