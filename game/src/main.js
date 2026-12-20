// Skyline Ring Runner — game loop, mission flow and screenshot presets.
import { newFlight, startFlight, stepFlight } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, drawOverlay } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const audio = makeAudio();
let state = newFlight(0);
let paused = false;
let lastRing = 0;

function chooseMission(i) {
  const camera = state.camera;
  state = newFlight(i); state.camera = camera; lastRing = 0;
}
const input = makeInput(canvas, {
  key(k) {
    if (k === 'enter' || k === ' ') {
      audio.start();
      if (state.mode !== 'flying') { startFlight(state); lastRing = 0; }
    } else if (k === '1' || k === '2' || k === '3') {
      chooseMission(Number(k) - 1);
      if (state.mode === 'title') startFlight(state);
    } else if (k === 'c') {
      state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    } else if (k === 'p') paused = !paused;
    else if (k === 'm') audio.toggleMute();
  },
});

// Deterministic in-flight scenes for the entry screenshots (?shot=1..4).
// Each is the real game state, rendered by the real renderer.
function applyShot(n) {
  const setups = {
    1: () => { // cover: valley chase, gold ring ahead, river + fields + peaks
      chooseMission(0); startFlight(state);
      const ring = state.rings[2];
      Object.assign(state, { x: ring.x - 26, y: ring.y + 16, z: ring.z - 330, heading: 7, pitch: 2, roll: -11, speed: 59, throttle: 0.66, fuel: 82, score: 640, time: 34 });
      state.rings[0].state = state.rings[1].state = 'done'; state.ringIndex = 2;
    },
    2: () => { // sunset coast, banking toward the next ring over the sea edge
      chooseMission(1); startFlight(state);
      const ring = state.rings[4];
      Object.assign(state, { x: ring.x + 190, y: ring.y + 38, z: ring.z - 450, heading: 337, pitch: 4, roll: -28, speed: 67, throttle: 0.78, fuel: 61, score: 1510, time: 58 });
      state.rings.forEach((r, i) => { if (i < 4) r.state = 'done'; }); state.ringIndex = 4;
    },
    3: () => { // final approach: runway, town, threshold and edge lights ahead
      chooseMission(0); startFlight(state);
      Object.assign(state, { x: 248, y: 82, z: 1930, heading: 1, pitch: -5, roll: 5, speed: 39, throttle: 0.34, fuel: 38, score: 3180, time: 96 });
      state.rings.forEach((r) => { r.state = 'done'; }); state.ringIndex = state.rings.length;
      state.message = 'All rings! Line up on Runway 36 and land gently.'; state.messageT = 9;
    },
    4: () => { // cockpit at dusk: lit instruments, ring over the ridge
      chooseMission(2); startFlight(state); state.camera = 'cockpit';
      const ring = state.rings[3];
      Object.assign(state, { x: ring.x - 40, y: ring.y + 20, z: ring.z - 390, heading: 5, pitch: 3, roll: 14, speed: 56, throttle: 0.7, fuel: 29, hull: 88, score: 980, time: 47 });
      state.rings.forEach((r, i) => { if (i < 3) r.state = 'done'; }); state.ringIndex = 3;
    },
  };
  (setups[n] || setups[1])();
  state.message = state.message || ''; // keep briefs out of the frame
  if (n !== 3) state.messageT = 0;
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot') || window.__SHOT;
if (shot) applyShot(Number(shot));
window.__skyline = { get state() { return state; }, applyShot, startFlight: () => startFlight(state) };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (!paused && !shot) {
    stepFlight(state, input.poll(), dt);
    if (state.ringIndex > lastRing) { lastRing = state.ringIndex; audio.chime(); }
    audio.engine(state.throttle, state.speed, state.mode === 'flying');
  }
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake * 9, (Math.random() - 0.5) * state.shake * 9);
  drawScene(ctx, state, W, H, shot ? 12.5 : t);
  drawHud(ctx, state, W, H, shot ? 12.5 : t);
  drawOverlay(ctx, state, W, H);
  if (paused && state.mode === 'flying') {
    ctx.fillStyle = 'rgba(6,18,30,.45)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff4d6'; ctx.font = '800 44px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', W / 2, H / 2);
  }
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
