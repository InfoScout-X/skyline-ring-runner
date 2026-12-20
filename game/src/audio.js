// Procedural WebAudio: engine hum that follows throttle, ring chime, touchdown thump.
export function makeAudio() {
  let ctx = null, osc = null, gain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    osc = ctx.createOscillator(); osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    gain = ctx.createGain(); gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
  }
  return {
    start() { ensure(); },
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
    engine(throttle, speed, flying) {
      if (!ctx || muted) return;
      osc.frequency.value = 52 + throttle * 74 + speed * 0.22;
      gain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, ctx.currentTime, 0.12);
    },
    chime() {
      if (!ctx || muted) return;
      [880, 1318].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.5);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.09); o.stop(ctx.currentTime + i * 0.09 + 0.55);
      });
    },
  };
}
