// World rendering: mown grass, kerbs, asphalt, the checkered start line,
// grandstand, pond, trees and bunting — all drawn from code, no assets.

import { TRACK_WIDTH, WORLD, pointAt } from './track.js';
import { drawKart } from './karts.js';
import { drawItemCrate, drawBoostPad, drawOilSlick } from './items.js';

function traceCentreline(ctx, samples) {
  ctx.beginPath();
  samples.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
  ctx.closePath();
}

function strokeBand(ctx, samples, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx, samples);
  ctx.stroke();
}

export function drawGrass(ctx, decor) {
  const g = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  g.addColorStop(0, '#7cc45e');
  g.addColorStop(0.55, '#69b455');
  g.addColorStop(1, '#5aa84e');
  ctx.fillStyle = g;
  ctx.fillRect(-400, -400, WORLD.w + 800, WORLD.h + 800);
  // Mow stripes.
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  for (let x = -400, i = 0; x < WORLD.w + 400; x += 130, i++) {
    if (i % 2 === 0) ctx.fillRect(x, -400, 130, WORLD.h + 800);
  }
  for (const t of decor.tufts) {
    ctx.fillStyle = t.light ? 'rgba(220,255,190,0.20)' : 'rgba(30,90,40,0.18)';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 6.29); ctx.fill();
  }
  // Flower beds.
  const tones = ['#ff8fab', '#ffd166', '#c77dff', '#ffffff'];
  for (const f of decor.flowers) {
    ctx.fillStyle = 'rgba(46,120,60,0.55)';
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.62, 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = tones[f.tone];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, d = f.r * (0.25 + ((i * 37) % 10) / 16);
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * 0.62, 2.6, 0, 6.29);
      ctx.fill();
    }
  }
}

export function drawPond(ctx, now) {
  // A lazy pond inside the loop's west fold, with lily pads and ripples.
  ctx.save();
  ctx.translate(720, 760);
  ctx.rotate(-0.25);
  const water = ctx.createRadialGradient(-60, -40, 30, 0, 0, 300);
  water.addColorStop(0, '#8fe3f0');
  water.addColorStop(0.6, '#4db6d9');
  water.addColorStop(1, '#2b8fc4');
  ctx.fillStyle = '#e8d8a8';
  ctx.beginPath(); ctx.ellipse(0, 0, 292, 168, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(0, 0, 272, 150, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const r = 40 + ((now / 40 + i * 55) % 180);
    ctx.globalAlpha = Math.max(0, 0.5 - r / 420);
    ctx.beginPath(); ctx.ellipse(-70, 20, r, r * 0.5, 0, 0, 6.29); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const [lx, ly] of [[-150, -50], [90, 60], [160, -30], [-30, 85]]) {
    ctx.fillStyle = '#3f9e57';
    ctx.beginPath(); ctx.arc(lx, ly, 15, 0.4, 5.9); ctx.lineTo(lx, ly); ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(lx + 4, ly - 4, 4.5, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

export function drawTrackSurface(ctx, samples) {
  // Sandy runoff, then red/white kerbs, then asphalt with worn centre.
  strokeBand(ctx, samples, TRACK_WIDTH + 64, '#e3cf9e');
  strokeBand(ctx, samples, TRACK_WIDTH + 34, '#d9c48d');
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    ctx.strokeStyle = Math.floor(i / 3) % 2 === 0 ? '#d64545' : '#f7f3e8';
    ctx.lineWidth = TRACK_WIDTH + 20;
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  strokeBand(ctx, samples, TRACK_WIDTH, '#4a4f5a');
  strokeBand(ctx, samples, TRACK_WIDTH - 26, '#535965');
  // Edge lines.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    samples.forEach((s, i) => {
      const x = s.x + s.nx * side * (TRACK_WIDTH / 2 - 7);
      const y = s.y + s.ny * side * (TRACK_WIDTH / 2 - 7);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath(); ctx.stroke();
  }
  // Dashed centre line.
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.75)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 30]);
  traceCentreline(ctx, samples);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawStartLineAndGrid(ctx, samples) {
  const start = pointAt(samples, 0, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  // Checkered band across the full width of the road.
  const rows = 3, cols = 12, cellW = 15, cellH = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#15181d' : '#ffffff';
      ctx.fillRect(-rows * cellW / 2 + r * cellW, -TRACK_WIDTH / 2 + c * cellH, cellW, cellH);
    }
  }
  ctx.restore();
  // Painted grid slots behind the line, two columns of four.
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = pointAt(samples, -6 - row * 7, col === 0 ? -46 : 46);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-34, -24, 68, 48);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(slot + 1), 0, 1);
    ctx.restore();
  }
}

export function drawGantry(ctx, samples, now) {
  // Just past the checkered line, so the line itself stays visible.
  const start = pointAt(samples, 4, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  // Posts either side of the road and a banner across it.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#374151';
    ctx.fillRect(-7, side * (TRACK_WIDTH / 2 + 26) - 7, 14, 14);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-7, side * (TRACK_WIDTH / 2 + 26) - 7, 14, 5);
  }
  const banner = ctx.createLinearGradient(0, -TRACK_WIDTH / 2, 0, TRACK_WIDTH / 2);
  banner.addColorStop(0, '#123c33');
  banner.addColorStop(0.5, '#17604f');
  banner.addColorStop(1, '#123c33');
  ctx.fillStyle = banner;
  ctx.beginPath(); ctx.roundRect(-17, -TRACK_WIDTH / 2 - 24, 34, TRACK_WIDTH + 48, 8); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 25px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ EMBER BAY GRAND PRIX ★', 0, 1);
  ctx.restore();
  // Checkered flags fluttering on the posts.
  for (const side of [-1, 1]) {
    const fx = 0, fy = side * (TRACK_WIDTH / 2 + 26);
    const wave = Math.sin(now / 180 + side) * 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#15181d' : '#ffffff';
        ctx.fillRect(fx + c * 7, fy - 30 + r * 7 + Math.sin(now / 160 + c) * wave * 0.4, 7, 7);
      }
    }
  }
  ctx.restore();
}

export function drawGrandstand(ctx, now) {
  // South of the start straight: tiered seats, a crowd, a striped roof.
  ctx.save();
  ctx.translate(1020, 1452);
  ctx.fillStyle = 'rgba(20,40,25,0.28)';
  ctx.beginPath(); ctx.ellipse(8, 14, 330, 52, 0, 0, 6.29); ctx.fill();
  const crowd = ['#e63946', '#ffd166', '#4cc9f0', '#f4f1de', '#ef476f', '#06d6a0', '#4361ee'];
  for (let row = 0; row < 4; row++) {
    ctx.fillStyle = row % 2 ? '#c9ced6' : '#dde2ea';
    ctx.fillRect(-315, -46 + row * 17, 630, 17);
    for (let i = 0; i < 52; i++) {
      const x = -305 + i * 12 + ((row * 7 + i * 13) % 5);
      const bounce = Math.abs(Math.sin(now / 300 + i * 1.7 + row)) * 2.4;
      ctx.fillStyle = crowd[(i + row * 3) % crowd.length];
      ctx.beginPath(); ctx.arc(x, -38 + row * 17 - bounce, 4.6, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#f2c79b';
      ctx.beginPath(); ctx.arc(x, -44 + row * 17 - bounce, 2.9, 0, 6.29); ctx.fill();
    }
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e63946';
    ctx.beginPath();
    ctx.moveTo(-330 + i * 55, -58);
    ctx.lineTo(-330 + (i + 1) * 55, -58);
    ctx.lineTo(-318 + (i + 1) * 55, -84);
    ctx.lineTo(-318 + i * 55, -84);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#123c33';
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER BAY', 0, 42);
  ctx.restore();
}

export function drawDecor(ctx, decor) {
  for (const rock of decor.rocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.spin);
    ctx.fillStyle = 'rgba(20,40,25,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 5, rock.r, rock.r * 0.6, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.4);
    ctx.lineTo(-rock.r * 0.4, -rock.r * 0.8);
    ctx.lineTo(rock.r * 0.6, -rock.r * 0.6);
    ctx.lineTo(rock.r, rock.r * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c3cad2';
    ctx.beginPath();
    ctx.moveTo(-rock.r * 0.4, -rock.r * 0.8);
    ctx.lineTo(rock.r * 0.6, -rock.r * 0.6);
    ctx.lineTo(0, rock.r * 0.1);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Trees sorted by y so nearer canopies overlap farther trunks.
  const trees = [...decor.trees].sort((a, b) => a.y - b.y);
  for (const tree of trees) {
    ctx.fillStyle = 'rgba(20,40,25,0.28)';
    ctx.beginPath(); ctx.ellipse(tree.x + 7, tree.y + 9, tree.r, tree.r * 0.55, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a4a2b';
    ctx.fillRect(tree.x - 3, tree.y - 2, 6, 10);
    const greens = ['#2e7d46', '#359653', '#43a85c', '#2a6e3f'];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + tree.hue * 3;
      const d = i === 0 ? 0 : tree.r * 0.48;
      ctx.fillStyle = greens[(i + Math.floor(tree.hue * 4)) % greens.length];
      ctx.beginPath();
      ctx.arc(tree.x + Math.cos(a) * d, tree.y - tree.r * 0.25 + Math.sin(a) * d * 0.7,
        tree.r * (i === 0 ? 0.78 : 0.55), 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,220,0.20)';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.55, tree.r * 0.34, 0, 6.29); ctx.fill();
  }
}

export function drawTyreStacks(ctx, samples) {
  // Painted tyre walls guarding the outside of the sharpest corners.
  for (const at of [58, 118, 158, 238]) {
    for (let k = -3; k <= 3; k++) {
      const p = pointAt(samples, at + k * 2.2, TRACK_WIDTH / 2 + 30);
      ctx.fillStyle = 'rgba(20,40,25,0.3)';
      ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 5, 15, 9, 0, 0, 6.29); ctx.fill();
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = (k + layer) % 2 === 0 ? '#e63946' : '#f7f3e8';
        ctx.beginPath(); ctx.arc(p.x, p.y - layer * 5, 14 - layer * 1.5, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#2b2f36';
        ctx.beginPath(); ctx.arc(p.x, p.y - layer * 5, 6.5 - layer, 0, 6.29); ctx.fill();
      }
    }
  }
}

export function drawBunting(ctx, samples, now) {
  // Festive pennant strings across the start straight.
  for (const at of [-20, 28]) {
    const left = pointAt(samples, at, -(TRACK_WIDTH / 2 + 18));
    const right = pointAt(samples, at, TRACK_WIDTH / 2 + 18);
    const tones = ['#e63946', '#ffd166', '#4cc9f0', '#06d6a0', '#ef476f'];
    ctx.strokeStyle = 'rgba(30,40,35,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const x = left.x + (right.x - left.x) * t;
      const y = left.y + (right.y - left.y) * t + Math.sin(t * Math.PI) * 26;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      const x = left.x + (right.x - left.x) * t;
      const y = left.y + (right.y - left.y) * t + Math.sin(t * Math.PI) * 26;
      const sway = Math.sin(now / 240 + i) * 2;
      ctx.fillStyle = tones[i % tones.length];
      ctx.beginPath();
      ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.lineTo(x + sway, y + 17);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const life = p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, Math.min(1, life));
    ctx.fillStyle = p.colour;
    if (p.shape === 'rect') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin + p.life * 6);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.grow ? 2 - life : 1), 0, 6.29); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawNameTag(ctx, kart, position) {
  ctx.save();
  ctx.translate(kart.x, kart.y - 46);
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  const label = kart.isPlayer ? `▼ YOU · ${position}` : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(230,57,70,0.92)' : 'rgba(15,35,30,0.72)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -11, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

// One full frame of the world, camera already applied by the caller.
export function drawWorld(ctx, state, now) {
  const { samples, decor, crates, pads, slicks, karts, particles, standings } = state;
  drawGrass(ctx, decor);
  drawPond(ctx, now);
  drawTrackSurface(ctx, samples);
  drawStartLineAndGrid(ctx, samples);
  for (const pad of pads) drawBoostPad(ctx, pad, now);
  for (const slick of slicks) drawOilSlick(ctx, slick);
  drawGrandstand(ctx, now);
  drawTyreStacks(ctx, samples);
  for (const crate of crates) drawItemCrate(ctx, crate, now);
  drawParticles(ctx, particles.filter((p) => p.layer === 'ground'));
  const byY = [...karts].sort((a, b) => a.y - b.y);
  for (const kart of byY) drawKart(ctx, kart);
  drawParticles(ctx, particles.filter((p) => p.layer !== 'ground'));
  for (const kart of karts) {
    const pos = standings.indexOf(kart) + 1;
    drawNameTag(ctx, kart, pos);
  }
  drawDecor(ctx, decor);
  drawGantry(ctx, samples, now);
  drawBunting(ctx, samples, now);
}
