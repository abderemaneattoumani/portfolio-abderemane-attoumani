/* Ambiance générée en direct : nappes d'orgue lentes, notes rares, grondement près de l'horizon. Aucun fichier audio, aucun droit à payer. */
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const CHORDS = [[33, 45, 52, 60, 64], [29, 41, 48, 57, 64], [36, 43, 52, 59, 67], [31, 43, 50, 59, 62], [33, 45, 52, 59, 64], [26, 38, 45, 57, 65]];
const NOTES = [69, 72, 74, 76, 79, 81, 84, 88];

export function createAudio() {
  let ctx, master, wet, tone, bus, rumble, timer, step = 0, next = 0, on = false, level = { j: 0 }, volume = 0.6;
  const loud = () => 0.9 * volume ** 2; // l'oreille perçoit le volume au carré

  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0; master.connect(comp);
    const len = ctx.sampleRate * 5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8; }
    const rev = ctx.createConvolver(); rev.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.55; wet.connect(rev); rev.connect(master);
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 500; tone.Q.value = 0.4;
    tone.connect(master); tone.connect(wet); newBus();
    const nb = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), nd = nb.getChannelData(0);
    let b = 0; for (let i = 0; i < nd.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = b * 3; }
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 95;
    rumble = ctx.createGain(); rumble.gain.value = 0; src.connect(lp).connect(rumble).connect(master); src.start();
  }
  function newBus() { bus = ctx.createGain(); bus.connect(tone); }
  function pad(notes, t, rise = 4.5) {
    const dur = 13;
    notes.forEach((m, n) => {
      const g = ctx.createGain(); const peak = [0.10, 0.075, 0.05, 0.04, 0.034][n];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + rise); g.gain.setValueAtTime(peak, t + dur - 5); g.gain.linearRampToValueAtTime(0, t + dur);
      const pan = ctx.createStereoPanner(); pan.pan.value = (n - 2) * 0.22; g.connect(pan).connect(bus);
      [[1, 1], [2, 0.42], [3, 0.16], [4, 0.1]].forEach(([mul, a], i) => {
        const o = ctx.createOscillator(), v = ctx.createGain();
        o.frequency.value = hz(m) * mul; o.detune.value = (Math.random() - 0.5) * 9 + (i % 2 ? 4 : -4); v.gain.value = a;
        o.connect(v).connect(g); o.start(t); o.stop(t + dur + 0.1);
      });
    });
  }
  function bell(t) {
    const up = level.j > 4.8 ? 12 : 0, m = NOTES[(Math.random() * NOTES.length) | 0] + (Math.random() < 0.4 ? up : 0);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.028, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    o.connect(g); g.connect(wet); o.start(t); o.stop(t + 3.8);
  }
  function tick() {
    if (!on) return;
    const now = ctx.currentTime;
    if (now > next - 1) { next = Math.max(next, now); pad(CHORDS[step++ % CHORDS.length], next); next += 8.4; }
    if (Math.random() < 0.2) bell(now + Math.random() * 0.5);
  }
  return {
    get on() { return on; },
    toggle(v = !on) {
      if (v === on) return on;
      if (!ctx) { if (!v) return on; setup(); }
      on = v; ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? loud() : 0, ctx.currentTime, on ? 1.4 : 0.25);
      if (on) { tick(); clearInterval(timer); timer = setInterval(tick, 700); } else clearInterval(timer);
      return on;
    },
    set volume(v) { volume = Math.min(1, Math.max(0, v)); if (ctx && on) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(loud(), ctx.currentTime, 0.08); } },
    follow(j) {
      level.j = j; if (!ctx || !on) return;
      const near = Math.exp(-(((j - 4.5) / 0.32) ** 2)), t = ctx.currentTime;
      tone.frequency.setTargetAtTime(near > 0.3 ? 260 : j > 4.8 ? 1500 : 520 + j * 130, t, 0.8);
      rumble.gain.setTargetAtTime(0.03 + near * 0.6, t, 0.5);
    },
    /* On plonge dans l'écran : un souffle monte, l'ancienne nappe s'efface, et la musique repart de son premier accord. */
    rewind(land = 1.1) {
      if (!ctx || !on) return;
      const t = ctx.currentTime, old = bus;
      old.gain.setTargetAtTime(0, t, 0.3); setTimeout(() => old.disconnect(), 4000);
      const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const air = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); air.buffer = b; f.type = 'bandpass'; f.Q.value = 1.1;
      f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(1900, t + land); f.frequency.exponentialRampToValueAtTime(120, t + land + 1.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + land * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + land + 1.7);
      air.connect(f).connect(g); g.connect(master); g.connect(wet); air.start(t); air.stop(t + 3);
      const low = ctx.createOscillator(), lg = ctx.createGain();
      low.frequency.setValueAtTime(82, t + land); low.frequency.exponentialRampToValueAtTime(36, t + land + 1.4);
      lg.gain.setValueAtTime(0, t + land - 0.05); lg.gain.linearRampToValueAtTime(0.34, t + land + 0.04); lg.gain.exponentialRampToValueAtTime(0.0001, t + land + 2.4);
      low.connect(lg).connect(master); low.start(t + land - 0.05); low.stop(t + land + 2.5);
      newBus(); pad(CHORDS[0], t + land, 1.8); step = 1; next = t + land + 8.4;
    },
    hush(h) { if (ctx && on) h ? ctx.suspend() : ctx.resume(); },
  };
}
