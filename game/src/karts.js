// The eight racers of Ember Bay and how a kart is drawn, top-down with a
// soft shadow, fat rear tyres, a spoiler and a striped helmet.

export const RACERS = [
  { name: 'YOU',    driver: 'You',    body: '#e63946', trim: '#ffd166', helmet: '#ffffff', skill: 1.00 },
  { name: 'PIP',    driver: 'Pip',    body: '#2a9d8f', trim: '#f4f1de', helmet: '#264653', skill: 0.965 },
  { name: 'NOVA',   driver: 'Nova',   body: '#4361ee', trim: '#b8f1ff', helmet: '#ffd60a', skill: 0.985 },
  { name: 'BRAM',   driver: 'Bram',   body: '#f77f00', trim: '#3d348b', helmet: '#ffffff', skill: 0.95 },
  { name: 'SUKI',   driver: 'Suki',   body: '#ef476f', trim: '#ffffff', helmet: '#118ab2', skill: 0.975 },
  { name: 'OTTO',   driver: 'Otto',   body: '#06d6a0', trim: '#073b4c', helmet: '#ef476f', skill: 0.94 },
  { name: 'VESK',   driver: 'Vesk',   body: '#7209b7', trim: '#f72585', helmet: '#4cc9f0', skill: 0.99 },
  { name: 'MIRA',   driver: 'Mira',   body: '#ffb703', trim: '#023047', helmet: '#e63946', skill: 0.955 },
];

export function makeKart(rosterIndex, gridIndex) {
  const r = RACERS[rosterIndex];
  return {
    ...r,
    isPlayer: rosterIndex === 0,
    gridIndex,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    sampleHint: 0, progress: 0, lap: 1, finished: false, finishTime: 0,
    item: null, boost: 0, shield: 0, spin: 0, driftCharge: 0, drifting: false,
    aiOffset: 0, aiWobble: Math.random() * 6.28, itemTimer: 2 + Math.random() * 4,
    steerVisual: 0, wheelSpin: 0,
  };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTyre(ctx, x, y, w, h, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer);
  ctx.fillStyle = '#191d23';
  roundedRect(ctx, -w / 2, -h / 2, w, h, 4);
  ctx.fill();
  ctx.fillStyle = '#454d59';
  roundedRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 3);
  ctx.fill();
  ctx.fillStyle = '#cfd6df';
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 6.29); ctx.fill();
  ctx.restore();
}

// Drawn nose-up (+x is forward after rotation). `scale` lets the HUD and
// results panel reuse the same little machine at other sizes.
export function drawKart(ctx, kart, scale = 1) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  ctx.scale(scale, scale);

  // Ground shadow, offset down-sun.
  ctx.fillStyle = 'rgba(20, 40, 25, 0.32)';
  ctx.beginPath(); ctx.ellipse(3, 7, 30, 19, 0, 0, 6.29); ctx.fill();

  // Exhaust flames while boosting.
  if (kart.boost > 0) {
    const flick = 14 + Math.sin(performance.now() / 28 + kart.gridIndex) * 6;
    for (const side of [-8, 8]) {
      const flame = ctx.createLinearGradient(-24, side, -24 - flick - 16, side);
      flame.addColorStop(0, '#fff3b0');
      flame.addColorStop(0.45, '#ff9e00');
      flame.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-23, side - 4.5);
      ctx.lineTo(-24 - flick - 18, side);
      ctx.lineTo(-23, side + 4.5);
      ctx.closePath(); ctx.fill();
    }
  }

  // Tyres: skinny fronts that visibly steer, fat rears.
  drawTyre(ctx, 17, -16, 13, 8, kart.steerVisual * 0.45);
  drawTyre(ctx, 17, 16, 13, 8, kart.steerVisual * 0.45);
  drawTyre(ctx, -16, -17, 16, 11, 0);
  drawTyre(ctx, -16, 17, 16, 11, 0);

  // Chassis and nose cone.
  ctx.fillStyle = kart.body;
  roundedRect(ctx, -24, -14, 48, 28, 9); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -11); ctx.lineTo(31, -4); ctx.lineTo(33, 0);
  ctx.lineTo(31, 4); ctx.lineTo(12, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundedRect(ctx, -22, -13, 44, 8, 6); ctx.fill();

  // Racing stripe down the spine.
  ctx.fillStyle = kart.trim;
  roundedRect(ctx, -23, -3.4, 52, 6.8, 3); ctx.fill();

  // Side pods.
  ctx.fillStyle = kart.trim;
  roundedRect(ctx, -6, -17, 20, 6, 3); ctx.fill();
  roundedRect(ctx, -6, 11, 20, 6, 3); ctx.fill();

  // Seat, driver suit and helmet with a centre stripe.
  ctx.fillStyle = '#22262e';
  roundedRect(ctx, -17, -10, 20, 20, 7); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-4, 0, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 7.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.fillRect(-10.5, -2.2, 15, 4.4);
  ctx.fillStyle = 'rgba(20,30,45,0.85)';
  ctx.beginPath(); ctx.ellipse(2.5, 0, 3.4, 5.2, 0, 0, 6.29); ctx.fill();

  // Steering wheel.
  ctx.strokeStyle = '#15181d'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(8, 0, 5, 0, 6.29); ctx.stroke();

  // Rear spoiler on two struts.
  ctx.fillStyle = '#22262e';
  ctx.fillRect(-26, -11, 3, 4); ctx.fillRect(-26, 7, 3, 4);
  ctx.fillStyle = kart.trim;
  roundedRect(ctx, -29, -16, 6, 32, 2.5); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-29, -16, 6, 5); ctx.fillRect(-29, 11, 6, 5);

  ctx.restore();

  // Bubble shield rides above everything, in world space.
  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const pulse = 1 + Math.sin(performance.now() / 160) * 0.045;
    ctx.scale(pulse, pulse);
    const bubble = ctx.createRadialGradient(-10, -12, 4, 0, 0, 40);
    bubble.addColorStop(0, 'rgba(255,255,255,0.5)');
    bubble.addColorStop(0.55, 'rgba(120,220,255,0.16)');
    bubble.addColorStop(1, 'rgba(60,170,255,0.38)');
    ctx.fillStyle = bubble;
    ctx.beginPath(); ctx.arc(0, 0, 39, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.9)'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}
