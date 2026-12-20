// Skyline Ring Runner — missions, palette and tuning in one place.
export const MISSIONS = [
  {
    id: 'valley', name: '1 · Valley Courier', brief: 'Thread 10 rings down the river valley, then land on Runway 36.',
    rings: 10, fuel: 100, timeOfDay: 0.42, wind: 2, start: { x: -60, y: 205, z: -760, heading: 6, speed: 58 },
  },
  {
    id: 'coast', name: '2 · Coastline Dash', brief: 'Bank along the sunset coast through 12 rings. Mind the sea breeze.',
    rings: 12, fuel: 88, timeOfDay: 0.82, wind: 7, start: { x: -520, y: 235, z: -520, heading: 18, speed: 64 },
  },
  {
    id: 'dusk', name: '3 · Dusk Landing', brief: 'Low fuel, fading light: 8 rings and a gentle touchdown, no go-around.',
    rings: 8, fuel: 46, timeOfDay: 0.93, wind: 4, start: { x: 40, y: 250, z: -240, heading: 2, speed: 55 },
  },
];
export const RUNWAY = { x: 260, z0: 2350, z1: 3150, width: 92, elev: 18, heading: 0 };
export const LIMITS = { stall: 26, vne: 118, ceiling: 720, ringRadius: 36 };
export const PALETTE = {
  ink: '#10202e', cream: '#fff4d6', gold: '#ffc53d', cyan: '#46e0d4', red: '#e4572e',
  panel: 'rgba(10,24,36,.78)', panelLine: 'rgba(140,220,255,.35)',
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (r) => r * 180 / Math.PI;
export const rad = (d) => d * Math.PI / 180;
export function wrapHeading(h) { return ((h % 360) + 360) % 360; }
export function headingText(h) { return String(Math.round(wrapHeading(h))).padStart(3, '0') + '°'; }
