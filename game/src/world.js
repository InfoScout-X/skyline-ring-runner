// Procedural valley/coast terrain, the ring course, runway town and scatter.
import { RUNWAY, clamp, lerp } from './config.js';

export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export function riverX(z) { return -260 + 190 * Math.sin(z / 720) + 60 * Math.sin(z / 263); }

export function terrainHeight(x, z) {
  // Rolling farmland in the valley, a mountain wall to the east and north,
  // and the sea falling away to the west: one recognisable place.
  let h = 34 + 22 * Math.sin(x / 390 + 1.7) * Math.cos(z / 460)
        + 13 * Math.sin(x / 151) * Math.sin(z / 197 + 2.1)
        + 26 * hash2(Math.floor(x / 240), Math.floor(z / 240));
  const east = clamp((x - 520) / 900, 0, 1);
  h += east * east * (330 + 120 * Math.sin(z / 520) + 90 * Math.sin((x + z) / 310));
  const north = clamp((z - 3300) / 900, 0, 1);
  h += north * north * 300;
  const south = clamp((-z - 1500) / 900, 0, 1);
  h += south * south * 190;
  // Carve the river channel.
  const dRiver = Math.abs(x - riverX(z));
  h = lerp(6, h, clamp((dRiver - 34) / 150, 0, 1));
  // Coast: below x=-850 the land shelves under the sea.
  const coast = clamp((-x - 700) / 520, 0, 1);
  h = lerp(h, -26, coast * coast);
  // Flatten the airfield plateau around the runway and town.
  const dx = Math.abs(x - RUNWAY.x), dz = z < RUNWAY.z0 ? RUNWAY.z0 - z : z > RUNWAY.z1 ? z - RUNWAY.z1 : 0;
  const dField = Math.hypot(Math.max(0, dx - 150), dz);
  h = lerp(RUNWAY.elev, h, clamp(dField / 420, 0, 1));
  // Keep the Runway 36 approach corridor clear of hills.
  if (z > 1050 && z < RUNWAY.z0 && dx < 230) {
    h = lerp(Math.min(h, 30), h, clamp((dx - 110) / 120, 0, 1));
  }
  return h;
}

export function groundColour(x, z, h) {
  if (h < 1.5) return '#1d6f9e';                       // sea / river water
  if (h < 9) return '#d9c08a';                         // sand and river banks
  if (h > 330) return '#eef3f6';                       // snow caps
  if (h > 235) return '#7d7468';                       // bare rock
  if (h > 150) return '#5d7a4a';                       // high pasture / pine
  const fx = Math.floor(x / 210), fz = Math.floor(z / 210);
  const pick = hash2(fx, fz);
  if (pick > 0.86) return '#3e6b35';                   // woodland block
  const fields = ['#7fae4c', '#93bc55', '#c9b458', '#6da34e', '#a8bf5e', '#86a94f'];
  return fields[Math.floor(pick * fields.length) % fields.length];
}

export function makeCourse(mission) {
  // Rings wind up the valley toward the runway; later missions fly lower.
  const rings = [];
  const n = mission.rings;
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const z = -420 + t * 2550;
    let x = riverX(z) * (1 - t * 0.55) + 260 * t * t + Math.sin(i * 1.35) * 130;
    if (mission.id === 'coast') x -= 400 * Math.sin(Math.PI * t); // swing out over the shore
    const y = 205 - t * 55 + Math.sin(i * 0.9) * 42 + (mission.id === 'dusk' ? -28 : 0);
    rings.push({ x, y: Math.max(y, terrainHeight(x, z) + 78), z, r: 36, state: 'todo' });
  }
  return rings;
}

export const TOWN = (() => {
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 7), b = hash2(i, 13);
    const x = RUNWAY.x + 190 + a * 420, z = 2250 + b * 850;
    houses.push({ x, z, w: 22 + a * 20, d: 18 + b * 16, h: 12 + hash2(i, 29) * 16, tone: i % 5 });
  }
  return houses;
})();

export function scatterTrees(cx, cz, count = 260) {
  const trees = [];
  const cell = 90;
  const gx = Math.floor(cx / cell), gz = Math.floor(cz / cell);
  for (let i = -9; i <= 9 && trees.length < count; i++) {
    for (let j = -9; j <= 9 && trees.length < count; j++) {
      const x = (gx + i) * cell + hash2(gx + i, gz + j) * cell;
      const z = (gz + j) * cell + hash2(gz + j, gx + i) * cell;
      const h = terrainHeight(x, z);
      const onField = Math.abs(x - RUNWAY.x) < 210 && z > 1150 && z < 3350;
      if (h > 12 && h < 190 && !onField && hash2(x, z) > 0.5) trees.push({ x, y: h, z, s: 0.65 + hash2(z, x) * 0.7 });
    }
  }
  return trees;
}

export const CLOUDS = (() => {
  const clouds = [];
  for (let i = 0; i < 70; i++) {
    clouds.push({
      x: -1800 + hash2(i, 3) * 3800, y: 390 + hash2(i, 5) * 190,
      z: -1600 + hash2(i, 11) * 5600, s: 90 + hash2(i, 17) * 190,
    });
  }
  return clouds;
})();
