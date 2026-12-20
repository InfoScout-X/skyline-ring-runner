// Flight model: throttle/turn discipline, fuel, damage, rings and landing.
import { MISSIONS, RUNWAY, LIMITS, clamp, rad, wrapHeading } from './config.js';
import { makeCourse, terrainHeight } from './world.js';

export function newFlight(missionIndex = 0) {
  const mission = MISSIONS[missionIndex];
  return {
    mode: 'title', missionIndex, mission,
    x: mission.start.x, y: mission.start.y, z: mission.start.z,
    heading: mission.start.heading, pitch: 0, roll: 0,
    speed: mission.start.speed, throttle: 0.62, vy: 0,
    fuel: mission.fuel, hull: 100, score: 0, time: 0,
    rings: makeCourse(mission), ringIndex: 0, message: '', messageT: 0,
    camera: 'chase', landed: false, reason: '', shake: 0, prop: 0,
  };
}

export function startFlight(state) {
  const fresh = newFlight(state.missionIndex);
  Object.assign(state, fresh, { mode: 'flying', camera: state.camera });
  state.message = state.mission.brief; state.messageT = 5;
  return state;
}

export function nextTarget(state) {
  return state.rings[state.ringIndex] || { x: RUNWAY.x, y: RUNWAY.elev + 30, z: (RUNWAY.z0 + RUNWAY.z1) / 2, r: 60, runway: true };
}

export function stepFlight(state, input, dt) {
  if (state.mode !== 'flying') return state;
  dt = Math.min(dt, 0.05);
  state.time += dt; state.prop += dt * (14 + state.throttle * 46);
  state.messageT = Math.max(0, state.messageT - dt);
  state.shake = Math.max(0, state.shake - dt * 2.4);

  // Controls answer at every speed, but a slow wing is a mushy wing.
  const authority = clamp(state.speed / 55, 0.35, 1.25);
  const rollTarget = clamp(input.roll, -1, 1) * 62;
  state.roll += (rollTarget - state.roll) * Math.min(1, dt * 3.4);
  state.pitch = clamp(state.pitch + clamp(input.pitch, -1, 1) * 34 * authority * dt, -32, 30);
  if (!input.pitch) state.pitch += (0 - state.pitch) * dt * 0.55;
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);

  // Bank turns the aircraft; pitch trades speed for height; drag bites fast.
  state.heading = wrapHeading(state.heading + Math.tan(rad(state.roll)) * 21 * authority * dt
    + state.mission.wind * Math.sin(rad(state.heading)) * dt * 0.12);
  const thrust = state.throttle * 26 - 6;
  const gravityTrade = -Math.sin(rad(state.pitch)) * 17;
  const drag = Math.max(0, state.speed - 52) * 0.16;
  state.speed = clamp(state.speed + (thrust + gravityTrade - drag) * dt, 0, LIMITS.vne + 14);
  const stalled = state.speed < LIMITS.stall;
  const liftSink = stalled ? -(LIMITS.stall - state.speed) * 0.55 : 0;
  state.vy = Math.sin(rad(state.pitch)) * state.speed * 0.82 + liftSink;
  if (stalled && state.messageT <= 0) { state.message = 'STALL — nose down, add throttle!'; state.messageT = 1.6; }

  const fwd = rad(state.heading);
  state.x += Math.sin(fwd) * state.speed * dt + state.mission.wind * dt * 0.35;
  state.z += Math.cos(fwd) * state.speed * dt;
  state.y = Math.min(LIMITS.ceiling, state.y + state.vy * dt);
  state.fuel = Math.max(0, state.fuel - dt * (0.32 + state.throttle * 0.85));
  if (state.fuel <= 0) state.throttle = Math.max(0, state.throttle - dt * 0.4);

  checkRing(state);
  checkGround(state);
  return state;
}

function checkRing(state) {
  const ring = state.rings[state.ringIndex];
  if (!ring) return;
  const dz = state.z - ring.z;
  const crossed = Math.abs(dz) < state.speed * 0.04 + 4;
  if (!crossed) return;
  const off = Math.hypot(state.x - ring.x, state.y - ring.y);
  if (off <= ring.r) {
    ring.state = 'done';
    const centred = Math.round((1 - off / ring.r) * 150);
    state.score += 250 + centred;
    state.ringIndex++;
    state.message = state.ringIndex >= state.rings.length
      ? 'All rings! Line up on Runway 36 and land gently.'
      : `Ring ${state.ringIndex}/${state.rings.length}  +${250 + centred}`;
    state.messageT = 2.6;
  } else if (off < ring.r * 2.6 && dz > 0) {
    // A near miss costs hull and pride, but the course stays open behind you.
    state.hull = Math.max(0, state.hull - 6); state.shake = 0.7;
    state.message = 'Missed the ring — turn back for it!'; state.messageT = 2.4;
    ring.z = state.z + 420; // courier rules: the gate re-lights ahead, score docked
    state.score = Math.max(0, state.score - 100);
  }
}

function checkGround(state) {
  const ground = terrainHeight(state.x, state.z);
  const agl = state.y - ground;
  const onRunway = Math.abs(state.x - RUNWAY.x) < RUNWAY.width / 2
    && state.z > RUNWAY.z0 && state.z < RUNWAY.z1;
  if (agl > 3.2) return;
  const headingOk = Math.abs(((state.heading + 180) % 360) - 180) < 22 || Math.abs(state.heading - 180) < 22;
  if (onRunway && headingOk && state.speed < 46 && state.vy > -7 && Math.abs(state.roll) < 18) {
    state.mode = 'won'; state.landed = true;
    const fuelBonus = Math.round(state.fuel * 8), hullBonus = Math.round(state.hull * 4);
    const timeBonus = Math.max(0, Math.round(900 - state.time * 6));
    state.score += 600 + fuelBonus + hullBonus + timeBonus;
    state.reason = `Touchdown on Runway 36. Fuel +${fuelBonus} · Hull +${hullBonus} · Time +${timeBonus}`;
    state.y = ground + 3.2;
  } else {
    state.mode = 'lost'; state.shake = 1;
    state.reason = ground < 2 ? 'Ditched in the water. Keep the blue side down and the speed up.'
      : onRunway ? 'Hard arrival on the runway — slower, flatter, wings level.'
      : 'Flew into the terrain. The valley forgives a lot, but not that.';
    state.y = ground + 3.2;
  }
}

export function selfTest() {
  // Headless check used by main.ts reviewers: fly straight at ring one.
  const s = newFlight(0); s.mode = 'flying';
  const ring = s.rings[0];
  s.x = ring.x; s.y = ring.y; s.z = ring.z - 30; s.heading = 0; s.speed = 58; s.throttle = 0.62;
  for (let i = 0; i < 240 && s.ringIndex === 0; i++) stepFlight(s, { pitch: 0, roll: 0, throttle: 0 }, 1 / 60);
  const ringOk = s.ringIndex === 1 && s.score > 0;
  const t = newFlight(0); t.mode = 'flying';
  t.x = RUNWAY.x; t.z = RUNWAY.z0 + 120; t.y = RUNWAY.elev + 4; t.heading = 0; t.speed = 34; t.vy = -2; t.pitch = -4;
  t.ringIndex = t.rings.length;
  for (let i = 0; i < 240 && t.mode === 'flying'; i++) stepFlight(t, { pitch: 0, roll: 0, throttle: -1 }, 1 / 60);
  return { ringOk, landingOk: t.mode === 'won', score: s.score };
}
