// Lit instruments and HUD: compass, tapes, gauges, minimap, mission panels.
import { PALETTE, RUNWAY, clamp, headingText, rad, wrapHeading } from './config.js';
import { nextTarget } from './flight.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelLine; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function text(ctx, s, x, y, size, colour = '#fff', align = 'left', weight = 700) {
  ctx.fillStyle = colour; ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

export function drawHud(ctx, state, W, H, t) {
  const altFt = Math.max(0, Math.round(state.y * 3.281));
  const spdKt = Math.round(state.speed * 1.944);
  drawTopBar(ctx, state, W, altFt, spdKt);
  drawTape(ctx, 26, H * 0.30, 'SPD', spdKt, 'KT', 20, state.speed < 30 ? '#ff6b5e' : '#7df0c8');
  drawTape(ctx, W - 92, H * 0.30, 'ALT', altFt, 'FT', 400, '#9fd8ff');
  drawGauges(ctx, state, W, H);
  drawMinimap(ctx, state, W, H);
  drawObjective(ctx, state, W, H, t);
  if (state.messageT > 0 && state.mode === 'flying') {
    panel(ctx, W / 2 - 330, H - 158, 660, 42, 21);
    text(ctx, state.message, W / 2, H - 130, 19, '#fff4d6', 'center', 650);
  }
  if (state.shake > 0) {
    ctx.fillStyle = `rgba(255,70,40,${state.shake * 0.16})`; ctx.fillRect(0, 0, W, H);
  }
}

function drawTopBar(ctx, state, W, altFt, spdKt) {
  panel(ctx, 18, 16, 330, 76);
  text(ctx, state.mission.name.toUpperCase(), 34, 44, 17, '#ffc53d');
  text(ctx, `RINGS ${Math.min(state.ringIndex, state.rings.length)}/${state.rings.length}   SCORE ${state.score}`, 34, 72, 19);
  // Compass tape with cardinal ticks, centred on the current heading.
  const cw = 430, cx = W / 2 - cw / 2;
  panel(ctx, cx, 16, cw, 76);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx + 6, 22, cw - 12, 64, 9); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const heading = wrapHeading(Math.round(state.heading / 5) * 5 + d);
    const x = W / 2 + (d - (state.heading % 5)) * 3.4;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? '#fff' : 'rgba(255,255,255,.45)'; ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x, major ? 76 : 68); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] || String(heading / 10).padStart(2, '0');
      text(ctx, label, x, 50, 16, heading === 0 ? '#ffc53d' : '#d9f2ff', 'center');
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffc53d';
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, 18); ctx.lineTo(W / 2 + 9, 18); ctx.lineTo(W / 2, 32); ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${headingText(state.heading)}`, W / 2, 88, 15, '#fff4d6', 'center');
  // Big readable flight numbers: altitude, speed, heading at a glance.
  panel(ctx, W - 348, 16, 330, 76);
  text(ctx, `ALT ${altFt.toLocaleString()} FT`, W - 332, 46, 21, '#9fd8ff');
  text(ctx, `SPD ${spdKt} KT   HDG ${headingText(state.heading)}`, W - 332, 74, 19, '#7df0c8');
}

function drawTape(ctx, x, y, label, value, unit, step, colour) {
  panel(ctx, x, y, 66, 266, 10);
  text(ctx, label, x + 33, y + 24, 13, '#bcd8e8', 'center');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 32, 58, 188, 7); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const yy = y + 126 - (v - value) / step * 42;
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 8, yy); ctx.lineTo(x + 22, yy); ctx.stroke();
    text(ctx, String(v), x + 56, yy + 5, 13, '#d9f2ff', 'right', 600);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(x + 62, y + 126); ctx.lineTo(x + 50, y + 117); ctx.lineTo(x + 50, y + 135); ctx.closePath(); ctx.fill();
  text(ctx, `${value}`, x + 33, y + 240, 19, colour, 'center');
  text(ctx, unit, x + 33, y + 256, 10, '#bcd8e8', 'center');
}

function gauge(ctx, x, y, r, label, value, min, max, colour, format) {
  ctx.fillStyle = '#0d1d2a'; ctx.strokeStyle = 'rgba(160,220,255,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = rad(135 + i * 27);
    ctx.strokeStyle = i % 5 === 0 ? '#fff' : 'rgba(255,255,255,.45)'; ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); ctx.stroke();
  }
  const a = rad(135 + clamp((value - min) / (max - min), 0, 1) * 270);
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#e8f4fa'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
  text(ctx, label, x, y + r - 20, 10.5, '#bcd8e8', 'center', 650);
  text(ctx, format(value), x, y + 17, 13, '#fff', 'center');
}

function attitude(ctx, state, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(rad(-state.roll));
  const pitchPx = clamp(state.pitch, -30, 30) * 1.15;
  ctx.fillStyle = '#3f8fc9'; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#8a6238'; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.5, pitchPx); ctx.lineTo(r * 1.5, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.6;
  for (const d of [-20, -10, 10, 20]) {
    const yy = pitchPx - d * 1.15, w = d % 20 === 0 ? 22 : 13;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(w, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,220,255,.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.lineTo(x - 10, y); ctx.lineTo(x, y + 7); ctx.lineTo(x + 10, y); ctx.lineTo(x + 30, y); ctx.stroke();
  text(ctx, 'ATTITUDE', x, y + r - 9, 10.5, '#fff', 'center', 650);
}

function drawGauges(ctx, state, W, H) {
  const cockpit = state.camera === 'cockpit';
  const y = H - (cockpit ? 92 : 78), r = cockpit ? 62 : 52;
  panel(ctx, 18, H - (cockpit ? 172 : 148), cockpit ? 560 : 470, cockpit ? 156 : 132, 16);
  attitude(ctx, state, 18 + r + 16, y, r);
  gauge(ctx, 18 + r * 3 + 34, y, r, 'AIRSPEED KT', state.speed * 1.944, 0, 240, '#7df0c8', (v) => String(Math.round(v)));
  gauge(ctx, 18 + r * 5 + 52, y, r, 'ALTIMETER FT', state.y * 3.281, 0, 3000, '#9fd8ff', (v) => String(Math.round(v)));
  // Throttle, fuel and hull as lit bars beside the dials.
  const bx = W - 318, by = H - 148;
  panel(ctx, bx, by, 300, 132, 16);
  const bar = (label, value, yy, colour) => {
    text(ctx, label, bx + 18, yy + 5, 13, '#bcd8e8');
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.roundRect(bx + 92, yy - 9, 150, 15, 7); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(bx + 92, yy - 9, 150 * clamp(value, 0, 1), 15, 7); ctx.fill();
    text(ctx, `${Math.round(value * 100)}%`, bx + 284, yy + 5, 13, '#fff', 'right');
  };
  bar('THROTTLE', state.throttle, by + 32, '#ffc53d');
  bar('FUEL', state.fuel / 100, by + 66, state.fuel < 18 ? '#ff6b5e' : '#46e0d4');
  bar('HULL', state.hull / 100, by + 100, state.hull < 35 ? '#ff6b5e' : '#7df0c8');
}

function drawMinimap(ctx, state, W, H) {
  const x = W - 272, y = 108, w = 158, h = 190;
  panel(ctx, x, y, w, h, 12);
  text(ctx, 'CHART', x + 12, y + 20, 12, '#bcd8e8');
  const mapX = (wx) => x + 12 + (wx + 1100) / 2400 * (w - 24);
  const mapY = (wz) => y + h - 12 - (wz + 1000) / 4600 * (h - 40);
  ctx.fillStyle = 'rgba(47,127,196,.55)';
  ctx.fillRect(x + 8, y + 28, mapX(-760) - x - 8, h - 40);
  ctx.strokeStyle = 'rgba(120,200,240,.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let z = -900; z <= 3300; z += 200) {
    const rx = -260 + 190 * Math.sin(z / 720);
    if (z === -900) ctx.moveTo(mapX(rx), mapY(z)); else ctx.lineTo(mapX(rx), mapY(z));
  }
  ctx.stroke();
  ctx.fillStyle = '#e8f4fa';
  ctx.fillRect(mapX(RUNWAY.x) - 3, mapY(RUNWAY.z1), 6, mapY(RUNWAY.z0) - mapY(RUNWAY.z1));
  state.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.state === 'done' ? '#6ee696' : i === state.ringIndex ? '#ffc53d' : '#46e0d4';
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), i === state.ringIndex ? 5 : 3.4, 0, 7); ctx.fill();
  });
  ctx.save(); ctx.translate(mapX(state.x), mapY(state.z)); ctx.rotate(rad(state.heading));
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  void H;
}

function drawObjective(ctx, state, W, H, t) {
  const target = nextTarget(state);
  const dist = Math.hypot(state.x - target.x, state.y - target.y, state.z - target.z);
  const bearing = wrapHeading(Math.atan2(target.x - state.x, target.z - state.z) * 180 / Math.PI);
  let rel = bearing - state.heading;
  while (rel > 180) rel -= 360; while (rel < -180) rel += 360;
  const label = target.runway ? 'RUNWAY 36 — LAND' : `RING ${state.ringIndex + 1}`;
  panel(ctx, W / 2 - 150, 104, 300, 46, 23);
  ctx.save(); ctx.translate(W / 2 - 118, 127); ctx.rotate(rad(rel));
  ctx.fillStyle = '#ffc53d';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, `${label} · ${Math.round(dist)} m`, W / 2 + 14, 134, 17, '#fff4d6', 'center');
  // Centre reticle the pilot flies through the ring with.
  ctx.strokeStyle = 'rgba(255,244,214,.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.46, 17 + Math.sin(t * 3) * 1.5, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 30, H * 0.46); ctx.lineTo(W / 2 - 20, H * 0.46);
  ctx.moveTo(W / 2 + 20, H * 0.46); ctx.lineTo(W / 2 + 30, H * 0.46); ctx.stroke();
}

export function drawOverlay(ctx, state, W, H) {
  if (state.mode === 'flying') return;
  ctx.fillStyle = 'rgba(6,18,30,.46)'; ctx.fillRect(0, 0, W, H);
  const w = 700, x = W / 2 - w / 2, y = H * 0.16;
  panel(ctx, x, y, w, state.mode === 'title' ? 430 : 330, 22);
  if (state.mode === 'title') {
    text(ctx, 'SKYLINE RING RUNNER', W / 2, y + 72, 46, '#fff4d6', 'center', 850);
    text(ctx, 'A courier flight over river, coast and runway', W / 2, y + 108, 20, '#bfe3f5', 'center', 550);
    text(ctx, 'Thread every glowing ring, watch fuel and hull, then land on Runway 36.', W / 2, y + 148, 18, '#fff', 'center', 550);
    text(ctx, '← → / A D  bank & turn      ↑ ↓ / W S  pitch      R / F  throttle', W / 2, y + 196, 19, '#7df0c8', 'center', 650);
    text(ctx, 'Mouse drag steers · C cockpit/chase · P pause · M sound', W / 2, y + 228, 17, '#d9f2ff', 'center', 550);
    text(ctx, 'Press 1, 2 or 3 to choose a mission', W / 2, y + 278, 17, '#ffc53d', 'center');
    text(ctx, state.mission.name + ' — ' + state.mission.brief, W / 2, y + 312, 16.5, '#fff', 'center', 550);
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.roundRect(W / 2 - 150, y + 340, 300, 56, 28); ctx.fill();
    text(ctx, '▶  ENTER — TAKE OFF', W / 2, y + 376, 21, '#fff', 'center', 800);
  } else {
    const won = state.mode === 'won';
    text(ctx, won ? '✈  SORTIE COMPLETE' : '✈  FLIGHT OVER', W / 2, y + 76, 42, won ? '#7df0c8' : '#ffb199', 'center', 850);
    text(ctx, state.reason, W / 2, y + 122, 18, '#fff', 'center', 550);
    text(ctx, `Rings ${Math.min(state.ringIndex, state.rings.length)}/${state.rings.length} · Time ${state.time.toFixed(0)}s · Fuel ${Math.round(state.fuel)}% · Hull ${Math.round(state.hull)}%`,
      W / 2, y + 166, 19, '#d9f2ff', 'center', 600);
    text(ctx, `SCORE ${state.score}`, W / 2, y + 222, 40, '#ffc53d', 'center', 850);
    text(ctx, 'ENTER — fly again · 1/2/3 — choose mission', W / 2, y + 278, 18, '#fff', 'center', 600);
  }
}
