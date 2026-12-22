// Ember Bay Kart Grand Prix — race state, kart physics, rival AI, laps,
// items in play, particles, camera and the deterministic screenshot poses
// (?shot=grid|race|items|finish) used to photograph the real game.

import { buildTrackSamples, pointAt, nearestSample, scatterDecor, TRACK_WIDTH } from './track.js';
import { makeKart } from './karts.js';
import { makeItemCrates, makeBoostPads, rollItem, ITEMS } from './items.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VIEW_W = 1280, VIEW_H = 720;
const TOTAL_LAPS = 3;
const MAX_SPEED = 438, BOOST_SPEED = 606, OFFROAD_SPEED = 215;

const samples = buildTrackSamples();
const N = samples.length;

const state = {
  samples,
  decor: scatterDecor(samples),
  crates: makeItemCrates(samples),
  pads: makeBoostPads(samples),
  slicks: [],
  karts: [],
  standings: [],
  particles: [],
  totalLaps: TOTAL_LAPS,
  phase: 'countdown',
  countdown: 3.2,
  lastBeep: 4,
  raceTime: 0,
  bestLap: 0,
  lapStartedAt: 0,
  toast: '',
  toastUntil: 0,
  finalLapFlash: 0,
  camera: { x: 700, y: 1290, zoom: 0.86 },
  shot: new URLSearchParams(location.search).get('shot'),
};

const keys = new Set();
let pointerSteer = 0;
let pointerDownAt = 0;

function gridSlotOf(rosterIndex) {
  // Player starts 5th: close enough to fight, far enough to need items.
  return [4, 0, 2, 5, 1, 6, 3, 7][rosterIndex];
}

function placeOnGrid() {
  state.karts = [];
  for (let i = 0; i < 8; i++) {
    const kart = makeKart(i, gridSlotOf(i));
    const slot = kart.gridIndex;
    const row = Math.floor(slot / 2), col = slot % 2;
    const at = -6 - row * 7;
    const p = pointAt(samples, at, col === 0 ? -46 : 46);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.sampleHint = ((at % N) + N) % N;
    kart.progress = at;
    kart.aiOffset = col === 0 ? -34 : 34;
    state.karts.push(kart);
  }
  updateStandings();
}

function resetRace() {
  state.crates = makeItemCrates(samples);
  state.slicks = [];
  state.particles = [];
  state.phase = 'countdown';
  state.countdown = 3.2;
  state.lastBeep = 4;
  state.raceTime = 0;
  state.bestLap = 0;
  state.lapStartedAt = 0;
  state.toast = '';
  placeOnGrid();
  const player = state.karts[0];
  state.camera.x = player.x + 130;
  state.camera.y = player.y - 40;
  state.camera.zoom = 0.86;
}

function updateStandings() {
  state.standings = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

function toast(text, ms = 2200) {
  state.toast = text;
  state.toastUntil = performance.now() + ms;
}

function spawnParticles(x, y, count, opts = {}) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (opts.speed ?? 60) * (0.3 + Math.random());
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp + (opts.vx ?? 0),
      vy: Math.sin(a) * sp + (opts.vy ?? 0) - (opts.rise ?? 0),
      life: 1, maxLife: 1,
      ttl: (opts.ttl ?? 0.7) * (0.6 + Math.random() * 0.7),
      age: 0,
      size: (opts.size ?? 5) * (0.6 + Math.random() * 0.9),
      colour: opts.colours[Math.floor(Math.random() * opts.colours.length)],
      shape: opts.shape ?? 'circle',
      layer: opts.layer ?? 'air',
      grow: opts.grow ?? false,
      spin: Math.random() * 6.28,
      gravity: opts.gravity ?? 0,
    });
  }
}

function stepParticles(dt) {
  for (const p of state.particles) {
    p.age += dt;
    p.life = Math.max(0, 1 - p.age / p.ttl);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= 0.985; p.vy *= 0.985;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Shared kart motion: velocity is a vector, grip pulls it toward the nose,
// drifting loosens that grip and charges a mini-boost on release.
function driveKart(kart, input, dt) {
  const near = nearestSample(samples, kart.x, kart.y, kart.sampleHint);
  kart.sampleHint = near.index;
  const onRoad = Math.abs(near.lateral) <= TRACK_WIDTH / 2;
  kart.onRoad = onRoad;

  const forwardX = Math.cos(kart.angle), forwardY = Math.sin(kart.angle);
  let fwd = kart.vx * forwardX + kart.vy * forwardY;
  let latX = kart.vx - forwardX * fwd, latY = kart.vy - forwardY * fwd;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    fwd *= Math.max(0, 1 - dt * 3.2);
    input = { steer: 0, throttle: 0, brake: 0, drift: false };
  }

  const wasDrifting = kart.drifting;
  kart.drifting = input.drift && Math.abs(input.steer) > 0.1 && fwd > 190;
  if (kart.drifting) {
    kart.driftCharge = Math.min(1.4, kart.driftCharge + dt);
    if (Math.random() < 0.75) {
      spawnParticles(kart.x - forwardX * 18, kart.y - forwardY * 18, 2, {
        colours: ['rgba(255,255,255,0.85)', 'rgba(210,220,230,0.7)'],
        speed: 26, size: 7, ttl: 0.55, layer: 'ground', grow: true,
      });
    }
  } else if (wasDrifting && kart.driftCharge > 0.55) {
    kart.boost = Math.max(kart.boost, 0.45 + kart.driftCharge * 0.35);
    if (kart.isPlayer) { toast('💨 DRIFT BOOST!'); sfx.boostWhoosh(); }
    kart.driftCharge = 0;
  } else if (!kart.drifting) {
    kart.driftCharge = Math.max(0, kart.driftCharge - dt * 2);
  }

  const steerPower = (kart.drifting ? 2.55 : 1.95) * Math.min(1, Math.abs(fwd) / 150 + 0.12);
  kart.angle += input.steer * steerPower * dt * (fwd < -4 ? -1 : 1);
  kart.steerVisual += (input.steer - kart.steerVisual) * Math.min(1, dt * 10);

  const topSpeed = kart.boost > 0 ? BOOST_SPEED : (onRoad ? MAX_SPEED : OFFROAD_SPEED);
  if (kart.boost > 0) {
    kart.boost -= dt;
    fwd += 620 * dt;
    spawnParticles(kart.x - forwardX * 26, kart.y - forwardY * 26, 2, {
      colours: ['#ffd166', '#ff9e00', '#ff5d3a'], speed: 40, size: 4.5, ttl: 0.32,
      vx: -forwardX * 130, vy: -forwardY * 130,
    });
  }
  if (input.throttle) fwd += (onRoad ? 355 : 215) * dt;
  if (input.brake) fwd -= (fwd > 12 ? 520 : 190) * dt;
  fwd -= fwd * (onRoad ? 0.32 : 1.15) * dt;
  fwd = Math.max(-130, Math.min(topSpeed, fwd));

  const grip = kart.drifting ? 2.1 : 8.5;
  latX *= Math.max(0, 1 - grip * dt);
  latY *= Math.max(0, 1 - grip * dt);

  const nx = Math.cos(kart.angle), ny = Math.sin(kart.angle);
  kart.vx = nx * fwd + latX;
  kart.vy = ny * fwd + latY;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwd;
  kart.wheelSpin += fwd * dt;

  // Progress along the spline, unwrapped so laps accumulate.
  const after = nearestSample(samples, kart.x, kart.y, kart.sampleHint);
  let delta = after.index - kart.sampleHint;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  kart.progress += delta;
  kart.sampleHint = after.index;
  kart.lateral = after.lateral;
}

function playerInput() {
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0) + pointerSteer,
    throttle: keys.has('arrowup') || keys.has('w') ? 1 : 0,
    brake: keys.has('arrowdown') || keys.has('s') ? 1 : 0,
    drift: keys.has('shift'),
  };
}

// Rivals aim at a point up the road, shifted to their own racing line,
// easing off for tight bends and rubber-banding gently toward the player.
function aiInput(kart, dt) {
  const lookAhead = 13 + Math.abs(kart.speed) / 26;
  kart.aiWobble += dt * 0.35;
  const line = kart.aiOffset + Math.sin(kart.aiWobble + kart.gridIndex) * 26;
  const target = pointAt(samples, kart.sampleHint + lookAhead, line);
  const wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steer = Math.max(-1, Math.min(1, angleDelta(wanted, kart.angle) * 2.4));

  const here = samples[kart.sampleHint];
  const ahead = samples[(kart.sampleHint + 15) % N];
  const bend = Math.abs(angleDelta(ahead.angle, here.angle));
  const playerProgress = state.karts[0].progress;
  const rubber = Math.max(-0.045, Math.min(0.06, (playerProgress - kart.progress) / 2600));
  const pace = kart.skill + 0.035 + rubber;
  const cornerSpeed = MAX_SPEED * pace * (bend > 0.85 ? 0.7 : bend > 0.5 ? 0.84 : bend > 0.28 ? 0.94 : 1.02);

  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0) useItem(kart);

  return {
    steer,
    throttle: kart.speed < cornerSpeed ? 1 : 0,
    brake: kart.speed > cornerSpeed + 55 ? 1 : 0,
    drift: bend > 0.62 && kart.speed > 300,
  };
}

function useItem(kart) {
  if (!kart.item || kart.finished) return;
  const item = kart.item;
  kart.item = null;
  kart.itemTimer = 3 + Math.random() * 5;
  if (item.id === 'pepper') {
    kart.boost = Math.max(kart.boost, 1.7);
    if (kart.isPlayer) { toast('🔥 TURBO PEPPER!'); sfx.boostWhoosh(); }
  } else if (item.id === 'bubble') {
    kart.shield = 9;
    if (kart.isPlayer) toast('🛡 BUBBLE SHIELD UP!');
  } else if (item.id === 'comet') {
    kart.boost = Math.max(kart.boost, 2.6);
    kart.shield = Math.max(kart.shield, 2.6);
    if (kart.isPlayer) { toast('☄️ COMET STAR!'); sfx.boostWhoosh(); }
  } else if (item.id === 'slick') {
    state.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 44,
      y: kart.y - Math.sin(kart.angle) * 44,
      spin: Math.random() * 6.28, owner: kart, age: 0,
    });
    if (kart.isPlayer) toast('🛢️ OIL SLICK DROPPED!');
  }
}

function checkPickups(kart) {
  if (kart.item || kart.finished) return;
  for (const crate of state.crates) {
    if (crate.taken > 0) continue;
    if ((crate.x - kart.x) ** 2 + (crate.y - kart.y) ** 2 < 40 ** 2) {
      crate.taken = 6;
      const position = state.standings.indexOf(kart) + 1;
      kart.item = rollItem(position, state.karts.length);
      kart.itemTimer = 1.6 + Math.random() * 4;
      spawnParticles(crate.x, crate.y, 16, {
        colours: ['#ffd166', '#ffffff', '#ffb703'], speed: 95, size: 4, ttl: 0.55,
      });
      if (kart.isPlayer) {
        toast(`🎁 ${kart.item.name} — SPACE TO USE!`);
        sfx.pickupChime();
      }
      return;
    }
  }
}

function checkHazards(kart, dt) {
  for (const pad of state.pads) {
    if ((pad.x - kart.x) ** 2 + (pad.y - kart.y) ** 2 < 58 ** 2 && kart.boost < 0.55) {
      kart.boost = 0.85;
      if (kart.isPlayer) { toast('⚡ BOOST PAD!'); sfx.boostWhoosh(); }
    }
  }
  for (const slick of state.slicks) {
    if (slick.owner === kart && slick.age < 1.2) continue;
    if ((slick.x - kart.x) ** 2 + (slick.y - kart.y) ** 2 < 34 ** 2 && kart.spin <= 0) {
      if (kart.shield > 0) {
        kart.shield = 0;
        slick.age = 999;
        spawnParticles(kart.x, kart.y, 18, {
          colours: ['#9be7ff', '#ffffff'], speed: 110, size: 4, ttl: 0.5,
        });
        if (kart.isPlayer) toast('🛡 SHIELD SAVED YOU!');
      } else {
        kart.spin = 1.05;
        slick.age = 999;
        spawnParticles(kart.x, kart.y, 14, {
          colours: ['#3a3f4a', '#ffd166'], speed: 80, size: 5, ttl: 0.6,
        });
        if (kart.isPlayer) { toast('💫 YOU SPUN OUT!'); sfx.spinWobble(); }
      }
    }
  }
  if (kart.shield > 0) kart.shield -= dt;
}

function collideKarts() {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < 46 ** 2) {
        const d = Math.sqrt(d2), push = (46 - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const bump = 46;
        a.vx -= ux * bump; a.vy -= uy * bump;
        b.vx += ux * bump; b.vy += uy * bump;
      }
    }
  }
}

function updateLaps(kart) {
  const lap = Math.max(1, Math.floor(kart.progress / N) + 1);
  if (lap !== kart.lap) {
    kart.lap = lap;
    if (kart.isPlayer && state.phase === 'racing') {
      const lapTime = state.raceTime - state.lapStartedAt;
      if (lap > 1 && lapTime > 8) {
        if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
      }
      state.lapStartedAt = state.raceTime;
      if (lap === TOTAL_LAPS) {
        state.finalLapFlash = performance.now() + 2400;
        toast('🏁 FINAL LAP — BRING IT HOME!', 2400);
      } else if (lap <= TOTAL_LAPS) {
        toast(`LAP ${lap}/${TOTAL_LAPS}`);
      }
    }
  }
  if (!kart.finished && kart.progress >= TOTAL_LAPS * N) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    spawnParticles(kart.x, kart.y, 70, {
      colours: ['#e63946', '#ffd166', '#4cc9f0', '#06d6a0', '#ef476f'],
      speed: 190, size: 8, ttl: 1.5, shape: 'rect', gravity: 260, rise: 150,
    });
    if (kart.isPlayer) {
      state.phase = 'finished';
      sfx.fanfare();
    }
  }
}

// ---- race loop ---------------------------------------------------------

function update(dt) {
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const step = Math.ceil(state.countdown);
    if (step !== state.lastBeep && step >= 0) { state.lastBeep = step; sfx.beep(step === 0); }
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.lapStartedAt = 0;
      toast('GO! GO! GO!', 1400);
    }
    stepParticles(dt);
    return;
  }
  if (state.phase !== 'racing' && state.phase !== 'finished') return;

  if (state.phase === 'racing') state.raceTime += dt;
  for (const crate of state.crates) if (crate.taken > 0) crate.taken -= dt;
  for (const slick of state.slicks) slick.age += dt;
  state.slicks = state.slicks.filter((s) => s.age < 26);

  for (const kart of state.karts) {
    const input = kart.isPlayer && state.phase === 'racing'
      ? playerInput()
      : aiInput(kart, dt);
    driveKart(kart, input, dt);
    checkPickups(kart);
    checkHazards(kart, dt);
    updateLaps(kart);
  }
  collideKarts();
  updateStandings();
  stepParticles(dt);

  const player = state.karts[0];
  const lookX = player.x + player.vx * 0.34;
  const lookY = player.y + player.vy * 0.34;
  const ease = Math.min(1, dt * 3.4);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
  const targetZoom = 0.92 - Math.min(1, Math.abs(player.speed) / BOOST_SPEED) * 0.13;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 2);
  sfx.setEngine(Math.min(1, Math.abs(player.speed) / MAX_SPEED), player.boost > 0);
}

function render(now) {
  const cam = state.camera;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#5aa84e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, state, now);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawHud(ctx, state);
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!state.shot) update(dt);
  else stepParticles(Math.min(dt, 0.016));
  render(now);
  requestAnimationFrame(frame);
}

// ---- input: keyboard drives, mouse steers and fires the item -----------

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  sfx.ensureAudio();
  if (key === ' ' || key === 'e') {
    if (state.phase === 'racing') useItem(state.karts[0]);
    return;
  }
  if (key === 'p') {
    if (state.phase === 'racing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'racing';
    return;
  }
  if (key === 'r') { resetRace(); return; }
  keys.add(key === 'shift' ? 'shift' : key);
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

canvas.addEventListener('pointerdown', (event) => {
  sfx.ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW_W;
  const y = (event.clientY - rect.top) / rect.height * VIEW_H;
  pointerDownAt = performance.now();
  // Clicking the item slot fires the item; holding elsewhere steers
  // toward that side of the screen.
  if (x < 230 && y > VIEW_H - 140) {
    if (state.phase === 'racing') useItem(state.karts[0]);
    pointerSteer = 0;
  } else {
    pointerSteer = x < VIEW_W / 2 ? -1 : 1;
    if (state.phase === 'countdown') keys.add('arrowup');
  }
});
window.addEventListener('pointerup', () => {
  pointerSteer = 0;
  keys.delete('arrowup');
});

// ---- screenshot poses: real game state, staged for the camera ----------

function stageKart(kart, at, lateral, opts = {}) {
  const p = pointAt(samples, at, lateral);
  kart.x = p.x; kart.y = p.y;
  kart.angle = p.angle + (opts.angleOffset ?? 0);
  kart.sampleHint = ((Math.floor(at) % N) + N) % N;
  kart.progress = opts.progress ?? at;
  kart.lap = opts.lap ?? kart.lap;
  kart.speed = opts.speed ?? 360;
  kart.vx = Math.cos(kart.angle) * kart.speed;
  kart.vy = Math.sin(kart.angle) * kart.speed;
  kart.boost = opts.boost ?? 0;
  kart.shield = opts.shield ?? 0;
  kart.spin = opts.spin ?? 0;
  kart.drifting = opts.drifting ?? false;
  kart.steerVisual = opts.steer ?? 0;
  kart.item = opts.item ? ITEMS[opts.item] : null;
  kart.finished = opts.finished ?? false;
  kart.finishTime = opts.finishTime ?? 0;
}

function burst(x, y, colours, count = 26, shape = 'circle') {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const d = 24 + Math.random() * 90;
    state.particles.push({
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d - Math.random() * 36,
      vx: Math.cos(a) * 36, vy: -24 - Math.random() * 40,
      life: 1, maxLife: 1, ttl: 2.4, age: Math.random() * 0.5,
      size: 5 + Math.random() * 5, colour: colours[i % colours.length],
      shape, layer: 'air', grow: false, spin: Math.random() * 6.28, gravity: shape === 'rect' ? 90 : 0,
    });
  }
}

function stageShot(name) {
  const [player, pip, nova, bram, suki, otto, vesk, mira] = state.karts;
  state.phase = 'racing';
  if (name === 'grid') {
    // Cover: full grid under the gantry, item crates waiting up the road.
    state.phase = 'countdown';
    state.countdown = 2.35;
    state.raceTime = 0;
    const c = pointAt(samples, 0, 0);
    state.camera = { x: c.x - 218, y: c.y - 34, zoom: 0.74 };
  } else if (name === 'race') {
    // Mid-race on lap 2: player drifting with a pepper boost lit.
    state.raceTime = 19.36;
    state.bestLap = 14.42;
    const base = N + 96;
    stageKart(vesk, 118, -30, { progress: base + 22, lap: 2, speed: 402, item: 'slick' });
    stageKart(nova, 110, 38, { progress: base + 14, lap: 2, speed: 396 });
    stageKart(player, 102, -8, {
      progress: base + 6, lap: 2, speed: 512, boost: 1.4, drifting: true,
      steer: 0.8, angleOffset: 0.34, item: 'bubble',
    });
    stageKart(suki, 96, 44, { progress: base, lap: 2, speed: 388, shield: 5 });
    stageKart(pip, 90, -46, { progress: base - 6, lap: 2, speed: 381 });
    stageKart(bram, 84, 20, { progress: base - 12, lap: 2, speed: 374 });
    stageKart(mira, 78, -24, { progress: base - 18, lap: 2, speed: 368 });
    stageKart(otto, 71, 40, { progress: base - 25, lap: 2, speed: 359 });
    const c = pointAt(samples, 101, 0);
    state.camera = { x: c.x, y: c.y, zoom: 0.84 };
    toast('🔥 TURBO PEPPER BOOST!', 60000);
    burst(player.x - 30, player.y + 16, ['rgba(255,255,255,0.9)', 'rgba(210,220,230,0.75)'], 20);
  } else if (name === 'items') {
    // The crate row: shield up, comet in hand, a rival spinning on oil.
    state.raceTime = 24.18;
    state.bestLap = 14.1;
    const base = N + 52;
    stageKart(nova, 66, -34, { progress: base + 14, lap: 2, speed: 398 });
    stageKart(vesk, 60, 30, { progress: base + 8, lap: 2, speed: 392, item: 'pepper' });
    stageKart(player, 54, -6, {
      progress: base + 2, lap: 2, speed: 405, shield: 6, item: 'comet', steer: -0.3,
    });
    stageKart(bram, 47, 42, { progress: base - 5, lap: 2, speed: 120, spin: 0.8, angleOffset: 2.2 });
    stageKart(suki, 44, -48, { progress: base - 8, lap: 2, speed: 386 });
    stageKart(pip, 38, 8, { progress: base - 14, lap: 2, speed: 379, boost: 1.1 });
    stageKart(mira, 32, -30, { progress: base - 20, lap: 2, speed: 371 });
    stageKart(otto, 26, 36, { progress: base - 26, lap: 2, speed: 363 });
    state.slicks.push({ x: bram.x - 8, y: bram.y + 26, spin: 0.7, owner: player, age: 2 });
    const c = pointAt(samples, 53, 0);
    state.camera = { x: c.x, y: c.y, zoom: 0.86 };
    toast('🎁 COMET STAR — SPACE TO USE!', 60000);
    burst(player.x, player.y - 24, ['#ffd166', '#ffffff', '#ffb703'], 22);
  } else if (name === 'finish') {
    // Player crosses first under confetti; results panel tells the story.
    state.phase = 'finished';
    state.raceTime = 44.64;
    state.bestLap = 14.37;
    const total = TOTAL_LAPS * N;
    stageKart(player, -1.5, 30, {
      progress: total + 2, lap: 3, speed: 448, boost: 0.9,
      finished: true, finishTime: 44.64,
    });
    stageKart(vesk, -7, 38, { progress: total - 7, lap: 3, speed: 420, item: 'pepper' });
    stageKart(nova, -13, -44, { progress: total - 13, lap: 3, speed: 414, shield: 4 });
    stageKart(suki, -20, 16, { progress: total - 20, lap: 3, speed: 406 });
    stageKart(pip, -27, -30, { progress: total - 27, lap: 3, speed: 398 });
    stageKart(bram, -34, 44, { progress: total - 34, lap: 3, speed: 390 });
    stageKart(mira, -41, -16, { progress: total - 41, lap: 3, speed: 383 });
    stageKart(otto, -49, 28, { progress: total - 49, lap: 3, speed: 376 });
    const c = pointAt(samples, 0, 0);
    state.camera = { x: c.x + 132, y: c.y - 30, zoom: 0.74 };
    burst(player.x, player.y - 30, ['#e63946', '#ffd166', '#4cc9f0', '#06d6a0', '#ef476f'], 90, 'rect');
    burst(c.x + 90, c.y - 90, ['#ffd166', '#ef476f', '#4cc9f0'], 50, 'rect');
  }
  updateStandings();
}

resetRace();
if (state.shot) stageShot(state.shot);
window.__emberBay = state;
requestAnimationFrame(frame);
