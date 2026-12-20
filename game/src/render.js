// Canvas pseudo-3D renderer: sky, terrain mesh, river/coast, town, rings, plane.
import { RUNWAY, clamp, lerp, rad } from './config.js';
import { CLOUDS, TOWN, groundColour, hash2, riverX, scatterTrees, terrainHeight } from './world.js';

export function makeCamera(state, W, H) {
  const h = rad(state.heading), p = rad(state.pitch * 0.72), r = rad(state.roll * 0.55);
  const fwd = { x: Math.sin(h), z: Math.cos(h) };
  const right = { x: Math.cos(h), z: -Math.sin(h) };
  const back = state.camera === 'cockpit' ? 0 : 46;
  const cam = {
    x: state.x - fwd.x * back, y: state.y + (state.camera === 'cockpit' ? 4 : 13), z: state.z - fwd.z * back,
    fwd, right, cosP: Math.cos(p), sinP: Math.sin(p), cosR: Math.cos(r), sinR: Math.sin(r),
    cx: W / 2, cy: H * 0.46, f: H * 1.12, W, H,
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    let cx = dx * right.x + dz * right.z;
    let cz = dx * fwd.x + dz * fwd.z;
    let cy = dy * cam.cosP - cz * cam.sinP;
    cz = dy * cam.sinP + cz * cam.cosP;
    const rx = cx * cam.cosR - cy * cam.sinR;
    const ry = cx * cam.sinR + cy * cam.cosR;
    if (cz < 8) return null;
    return { x: cam.cx + rx / cz * cam.f, y: cam.cy - ry / cz * cam.f, z: cz, s: cam.f / cz };
  };
  return cam;
}

function skyColours(t) {
  // t: 0 dawn … 0.5 noon … 1 dusk
  const day = Math.sin(clamp(t, 0, 1) * Math.PI);
  const top = day > 0.55 ? '#2f7fc4' : '#33477e';
  const mid = day > 0.55 ? '#79b8dd' : '#c97b5a';
  const low = day > 0.55 ? '#dceef2' : '#f6b26b';
  return { top, mid, low, day };
}

export function drawSky(ctx, state, W, H, cam) {
  const c = skyColours(state.mission.timeOfDay);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, c.top); g.addColorStop(0.55, c.mid); g.addColorStop(1, c.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun, placed by mission time, with a soft halo.
  const sunA = rad(-70 + state.mission.timeOfDay * 150 - state.heading * 0.55);
  const sx = W / 2 + Math.sin(sunA) * W * 0.62;
  const sy = H * (0.52 - Math.sin(clamp(state.mission.timeOfDay, 0, 1) * Math.PI) * 0.38);
  if (sx > -160 && sx < W + 160) {
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    halo.addColorStop(0, 'rgba(255,244,190,.95)'); halo.addColorStop(0.18, 'rgba(255,214,120,.55)');
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 190, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff7d8'; ctx.beginPath(); ctx.arc(sx, sy, 27, 0, 7); ctx.fill();
  }
  drawClouds(ctx, state, cam);
}

function drawClouds(ctx, state, cam) {
  const items = [];
  for (const cloud of CLOUDS) {
    const p = cam.project(cloud.x, cloud.y, cloud.z);
    if (p && p.z > 500 && p.z < 4200 && hash2(cloud.x, cloud.z) > 0.38) items.push({ p, cloud });
  }
  items.sort((a, b) => b.p.z - a.p.z);
  for (const { p, cloud } of items) {
    const w = cloud.s * p.s, hgt = w * 0.30;
    if (w < 8 || p.x < -w || p.x > cam.W + w) continue;
    ctx.fillStyle = state.mission.timeOfDay > 0.75 ? 'rgba(255,205,170,.82)' : 'rgba(255,255,255,.88)';
    for (let i = 0; i < 6; i++) {
      const ox = (hash2(cloud.x, i) - 0.5) * w * 1.15;
      const oy = (hash2(cloud.z, i) - 0.5) * hgt * 0.7;
      const rr = w * (0.20 + hash2(i, cloud.x) * 0.18);
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, rr, rr * 0.58, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(120,150,180,.20)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + hgt * 0.34, w * 0.52, hgt * 0.30, 0, 0, 7); ctx.fill();
  }
}

export function drawTerrain(ctx, state, cam) {
  const step = 82, extent = 1500;
  const cx = Math.round((state.x + cam.fwd.x * 850) / step) * step;
  const cz = Math.round((state.z + cam.fwd.z * 850) / step) * step;
  const n = Math.floor(extent / step);
  const pts = new Map();
  const point = (i, j) => {
    const key = i + ',' + j;
    if (!pts.has(key)) {
      const x = cx + i * step, z = cz + j * step;
      const h = Math.max(0, terrainHeight(x, z));
      pts.set(key, { x, z, h, p: cam.project(x, h, z) });
    }
    return pts.get(key);
  };
  const quads = [];
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
    if (!a.p || !b.p || !c.p || !d.p) continue;
    const z = (a.p.z + b.p.z + c.p.z + d.p.z) / 4;
    if (z > 3400) continue;
    quads.push({ a, b, c, d, z, h: (a.h + b.h + c.h + d.h) / 4, x: (a.x + c.x) / 2, zz: (a.z + c.z) / 2 });
  }
  quads.sort((p, q) => q.z - p.z);
  for (const q of quads) {
    ctx.fillStyle = groundColour(q.x, q.zz, q.h);
    // Cheap sun shading: east-facing slopes brighter, distance hazier.
    ctx.beginPath();
    ctx.moveTo(q.a.p.x, q.a.p.y); ctx.lineTo(q.b.p.x, q.b.p.y);
    ctx.lineTo(q.c.p.x, q.c.p.y); ctx.lineTo(q.d.p.x, q.d.p.y); ctx.closePath(); ctx.fill();
    if (q.z > 1500) {
      ctx.fillStyle = `rgba(190,220,235,${clamp((q.z - 1500) / 5200, 0, 0.34)})`;
      ctx.fill();
    }
  }
  drawRiver(ctx, cam);
  drawRunway(ctx, state, cam);
  drawTown(ctx, cam);
  drawTrees(ctx, state, cam);
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return false;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fill(); return true;
}

function drawRiver(ctx, cam) {
  // Bright water ribbon over the carved channel, in segments toward the horizon.
  for (let z = Math.floor((cam.z - 900) / 160) * 160; z < cam.z + 3200; z += 160) {
    const x0 = riverX(z), x1 = riverX(z + 160);
    poly(ctx, [
      cam.project(x0 - 34, 3, z), cam.project(x0 + 34, 3, z),
      cam.project(x1 + 34, 3, z + 160), cam.project(x1 - 34, 3, z + 160),
    ], 'rgba(64,165,205,.92)');
  }
}

function drawRunway(ctx, state, cam) {
  const { x, z0, z1, width, elev } = RUNWAY;
  const hw = width / 2;
  poly(ctx, [cam.project(x - hw - 26, elev + 0.4, z0 - 30), cam.project(x + hw + 26, elev + 0.4, z0 - 30),
             cam.project(x + hw + 26, elev + 0.4, z1 + 30), cam.project(x - hw - 26, elev + 0.4, z1 + 30)], '#8a9a68');
  poly(ctx, [cam.project(x - hw, elev + 0.8, z0), cam.project(x + hw, elev + 0.8, z0),
             cam.project(x + hw, elev + 0.8, z1), cam.project(x - hw, elev + 0.8, z1)], '#39424a');
  // Threshold bars, centreline dashes and edge lights.
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    poly(ctx, [cam.project(x + i * 11 - 3, elev + 1.1, z0 + 12), cam.project(x + i * 11 + 3, elev + 1.1, z0 + 12),
               cam.project(x + i * 11 + 3, elev + 1.1, z0 + 74), cam.project(x + i * 11 - 3, elev + 1.1, z0 + 74)], '#f4f6f2');
  }
  for (let z = z0 + 110; z < z1 - 60; z += 105) {
    poly(ctx, [cam.project(x - 2.2, elev + 1.1, z), cam.project(x + 2.2, elev + 1.1, z),
               cam.project(x + 2.2, elev + 1.1, z + 52), cam.project(x - 2.2, elev + 1.1, z + 52)], '#ffffff');
  }
  const lit = state.mission.timeOfDay > 0.72 || state.ringIndex >= state.rings.length;
  for (let z = z0; z <= z1; z += 100) {
    for (const side of [-1, 1]) {
      const p = cam.project(x + side * (hw + 7), elev + 3, z);
      if (!p) continue;
      ctx.fillStyle = lit ? '#ffd76a' : '#e8f2f2';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(90 * p.s, 1.4, 6), 0, 7); ctx.fill();
      if (lit && p.z < 1700) { ctx.fillStyle = 'rgba(255,205,90,.22)'; ctx.beginPath(); ctx.arc(p.x, p.y, clamp(150 * p.s, 3, 11), 0, 7); ctx.fill(); }
    }
  }
  // Hangar + windsock beside the strip.
  drawBox(ctx, cam, x - 175, elev, z0 + 230, 76, 30, 58, '#9fb4bc', '#7d4b3a');
  drawBox(ctx, cam, x - 175, elev, z0 + 350, 58, 23, 48, '#b8a67e', '#6d7f86');
  // Hangar door slats facing the strip.
  for (let i = 0; i < 5; i++) {
    poly(ctx, [cam.project(x - 136, elev + 2 + i * 5.4, z0 + 202), cam.project(x - 136, elev + 2 + i * 5.4, z0 + 258),
               cam.project(x - 136, elev + 4.6 + i * 5.4, z0 + 258), cam.project(x - 136, elev + 4.6 + i * 5.4, z0 + 202)],
      i % 2 ? '#5d707a' : '#7e959f');
  }
  const sock = cam.project(x + hw + 42, elev + 30, z0 + 90);
  if (sock) {
    ctx.strokeStyle = '#eef'; ctx.lineWidth = Math.max(1.5, 60 * sock.s);
    const base = cam.project(x + hw + 42, elev, z0 + 90);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(sock.x, sock.y); ctx.stroke();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y - 5); ctx.lineTo(sock.x + 34 * sock.s * 8, sock.y + 2);
    ctx.lineTo(sock.x, sock.y + 6); ctx.closePath(); ctx.fill();
  }
}

function drawBox(ctx, cam, x, y, z, w, h, d, wall, roof) {
  const c = [
    cam.project(x - w / 2, y, z - d / 2), cam.project(x + w / 2, y, z - d / 2),
    cam.project(x + w / 2, y, z + d / 2), cam.project(x - w / 2, y, z + d / 2),
    cam.project(x - w / 2, y + h, z - d / 2), cam.project(x + w / 2, y + h, z - d / 2),
    cam.project(x + w / 2, y + h, z + d / 2), cam.project(x - w / 2, y + h, z + d / 2),
  ];
  if (c.some((p) => !p)) return;
  poly(ctx, [c[0], c[1], c[5], c[4]], wall);
  poly(ctx, [c[1], c[2], c[6], c[5]], shade(wall, 0.78));
  poly(ctx, [c[4], c[5], c[6], c[7]], roof);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round((n >> 16) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

function drawTown(ctx, cam) {
  const walls = ['#e8dcc4', '#d9b48f', '#c4d2d8', '#e5c9c0', '#f0e6ce'];
  const roofs = ['#8a4b38', '#5d6d75', '#7a3f34', '#4f6258', '#96604a'];
  const sorted = TOWN.map((house) => ({ house, p: cam.project(house.x, terrainHeight(house.x, house.z), house.z) }))
    .filter((i) => i.p && i.p.z < 3000).sort((a, b) => b.p.z - a.p.z);
  for (const { house } of sorted) {
    drawBox(ctx, cam, house.x, terrainHeight(house.x, house.z), house.z,
      house.w, house.h, house.d, walls[house.tone], roofs[house.tone]);
  }
}

function drawTrees(ctx, state, cam) {
  const trees = scatterTrees(state.x, state.z)
    .map((t) => ({ t, p: cam.project(t.x, t.y, t.z) }))
    .filter((i) => i.p && i.p.z > 30 && i.p.z < 1900)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { t, p } of trees) {
    const hgt = 30 * t.s * p.s, w = hgt * 0.42;
    if (hgt < 3) continue;
    ctx.fillStyle = 'rgba(40,70,35,.35)';
    ctx.beginPath(); ctx.ellipse(p.x + w * 0.4, p.y, w * 0.8, hgt * 0.08, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a4030'; ctx.fillRect(p.x - w * 0.06, p.y - hgt * 0.22, w * 0.12, hgt * 0.22);
    ctx.fillStyle = hash2(t.x, t.z) > 0.5 ? '#2f6338' : '#3d7a3a';
    for (let k = 0; k < 3; k++) {
      const yy = p.y - hgt * (0.18 + k * 0.26), ww = w * (1 - k * 0.24);
      ctx.beginPath(); ctx.moveTo(p.x - ww, yy); ctx.lineTo(p.x + ww, yy); ctx.lineTo(p.x, yy - hgt * 0.42);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawRings(ctx, state, cam, t) {
  const sorted = state.rings.map((ring, i) => ({ ring, i, p: cam.project(ring.x, ring.y, ring.z) }))
    .filter((i) => i.p && i.p.z > 95 && i.i >= state.ringIndex && i.i <= state.ringIndex + 2)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { ring, i } of sorted) {
    const active = i === state.ringIndex, done = ring.state === 'done';
    const pulse = active ? 1 + Math.sin(t * 4.2) * 0.045 : 1;
    const pts = [];
    for (let k = 0; k <= 42; k++) {
      const a = k / 42 * Math.PI * 2;
      const p = cam.project(ring.x + Math.cos(a) * ring.r * pulse, ring.y + Math.sin(a) * ring.r * pulse, ring.z);
      if (p) pts.push(p);
    }
    if (pts.length < 8) continue;
    const colour = done ? 'rgba(110,230,150,.55)' : active ? '#ffc53d' : 'rgba(70,224,212,.78)';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = active ? 'rgba(255,170,40,.30)' : 'rgba(40,180,190,.18)';
    ctx.lineWidth = clamp(1500 / (pts[0].z), 3, 30);
    ringPath(ctx, pts); ctx.stroke();
    ctx.strokeStyle = colour;
    ctx.lineWidth = clamp(620 / pts[0].z, 1.6, 13);
    ringPath(ctx, pts); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = clamp(180 / pts[0].z, 0.8, 4);
    ringPath(ctx, pts); ctx.stroke();
    if (active) {
      const top = cam.project(ring.x, ring.y + ring.r + 16, ring.z);
      const dist = Math.round(Math.hypot(state.x - ring.x, state.y - ring.y, state.z - ring.z));
      if (top && top.z < 2600) {
        ctx.fillStyle = '#fff4d6'; ctx.font = `700 ${clamp(900 / top.z, 11, 22)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.fillText(`▼ ${dist} m`, top.x, top.y);
      }
    }
  }
}
function ringPath(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

export function drawPlane(ctx, state, W, H, t) {
  if (state.camera === 'cockpit') return drawCockpit(ctx, state, W, H, t);
  const cx = W / 2 + Math.sin(rad(state.roll)) * 26;
  const cy = H * 0.73 - state.pitch * 1.1 + Math.sin(t * 2.1) * 2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rad(state.roll * 0.92));
  const u = W / 1280 * 0.80;
  ctx.scale(u, u);
  // Wing shadow-side first, then the lit top surfaces: a built little courier.
  const wing = (side) => {
    const g = ctx.createLinearGradient(0, -20, side * 235, 46);
    g.addColorStop(0, '#f3e3bd'); g.addColorStop(0.55, '#e4572e'); g.addColorStop(1, '#b23a1d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * 18, -34); ctx.lineTo(side * 238, 8); ctx.quadraticCurveTo(side * 252, 20, side * 232, 34);
    ctx.lineTo(side * 34, 38); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,30,15,.55)'; ctx.lineWidth = 2; ctx.stroke();
    // Aileron hinge + cream tip stripe + nav light.
    ctx.strokeStyle = 'rgba(255,244,214,.75)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * 196, 4); ctx.lineTo(side * 214, 30); ctx.stroke();
    ctx.fillStyle = side < 0 ? '#ff4040' : '#35e065';
    ctx.beginPath(); ctx.arc(side * 240, 20, 6, 0, 7); ctx.fill();
    ctx.fillStyle = side < 0 ? 'rgba(255,60,60,.30)' : 'rgba(50,255,110,.30)';
    ctx.beginPath(); ctx.arc(side * 240, 20, 15, 0, 7); ctx.fill();
  };
  wing(-1); wing(1);
  // Tailplane and fin.
  ctx.fillStyle = '#d94f2a';
  ctx.beginPath(); ctx.moveTo(-96, 104); ctx.lineTo(96, 104); ctx.lineTo(74, 128); ctx.lineTo(-74, 128); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,15,.5)'; ctx.stroke();
  // Fuselage: tapered body with a lit spine.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#c94a28'); body.addColorStop(0.38, '#f6e7c8'); body.addColorStop(0.62, '#fff8e6'); body.addColorStop(1, '#c94a28');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.bezierCurveTo(30, -108, 38, -52, 34, 8);
  ctx.bezierCurveTo(30, 66, 18, 108, 7, 132);
  ctx.lineTo(-7, 132);
  ctx.bezierCurveTo(-18, 108, -30, 66, -34, 8);
  ctx.bezierCurveTo(-38, -52, -30, -108, 0, -128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,15,.45)'; ctx.lineWidth = 2; ctx.stroke();
  // Racing stripes down the spine.
  ctx.fillStyle = '#e4572e'; ctx.fillRect(-7, -118, 5, 238); ctx.fillRect(3, -118, 5, 238);
  // Canopy glass with sky reflection and a pilot silhouette.
  const glass = ctx.createLinearGradient(-20, -86, 22, -18);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(0.45, '#2d6f96'); glass.addColorStop(1, '#123a55');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -54, 16, 31, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a2d18'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(-8, -70, 6, 17, -0.35, 0, 7); ctx.fill();
  ctx.fillStyle = '#20303e'; ctx.beginPath(); ctx.arc(0, -46, 9, 0, 7); ctx.fill();
  // Fin rising toward the viewer, with the courier roundel.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.moveTo(-5, 62); ctx.lineTo(0, 18); ctx.lineTo(6, 62); ctx.lineTo(6, 128); ctx.lineTo(-5, 128); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.arc(0, 96, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#1d6f9e'; ctx.beginPath(); ctx.arc(0, 96, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffc53d'; ctx.beginPath(); ctx.arc(0, 96, 3.6, 0, 7); ctx.fill();
  // Propeller blur at the nose + exhaust puffs.
  ctx.strokeStyle = 'rgba(240,248,255,.55)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -130, 46, 7, Math.sin(state.prop) * 0.16, 0, 7); ctx.stroke();
  ctx.fillStyle = '#33424e'; ctx.beginPath(); ctx.arc(0, -130, 8, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(-16 - i * 7, 92 + i * 18, 5 + i * 3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(16 + i * 7, 92 + i * 18, 5 + i * 3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawCockpit(ctx, state, W, H, t) {
  // Nose, wing roots and canopy frame; instruments are drawn by hud.js.
  ctx.fillStyle = '#c94a28';
  ctx.beginPath(); ctx.moveTo(W * 0.42, H); ctx.quadraticCurveTo(W / 2, H * 0.70, W * 0.58, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6e7c8';
  ctx.beginPath(); ctx.moveTo(W * 0.475, H); ctx.quadraticCurveTo(W / 2, H * 0.74, W * 0.525, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,.5)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.735, 95, 13, Math.sin(state.prop) * 0.14, 0, 7); ctx.stroke();
  ctx.fillStyle = '#d94f2a';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.86); ctx.lineTo(W * 0.34, H * 0.94); ctx.lineTo(W * 0.36, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, H); ctx.lineTo(W, H * 0.86); ctx.lineTo(W * 0.66, H * 0.94); ctx.lineTo(W * 0.64, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,32,46,.92)'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(8, H); ctx.quadraticCurveTo(W * 0.10, H * 0.34, W * 0.30, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 8, H); ctx.quadraticCurveTo(W * 0.90, H * 0.34, W * 0.70, 0); ctx.stroke();
  ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(W * 0.30, 4); ctx.quadraticCurveTo(W / 2, -34, W * 0.70, 4); ctx.stroke();
  void t;
}

export function drawScene(ctx, state, W, H, t) {
  const cam = makeCamera(state, W, H);
  drawSky(ctx, state, W, H, cam);
  drawTerrain(ctx, state, cam);
  drawRings(ctx, state, cam, t);
  // Aircraft ground shadow sells the height.
  const ground = Math.max(0, terrainHeight(state.x, state.z));
  const shadow = cam.project(state.x + 26, ground + 1, state.z + 18);
  if (shadow && state.camera === 'chase') {
    const r = clamp(2600 / Math.max(60, state.y - ground), 8, 66);
    ctx.fillStyle = 'rgba(20,40,30,.30)';
    ctx.beginPath(); ctx.ellipse(shadow.x, shadow.y, r, r * 0.30, 0, 0, 7); ctx.fill();
  }
  drawPlane(ctx, state, W, H, t);
  return cam;
}
