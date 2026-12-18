// Locally synthesised bells and wind. No audio downloads or autoplay.
export function sound() {
  let ctx,
    master,
    wind,
    muted = false,
    last = 0,
    beat = 0;
  function note(hz, duration, volume = 0.1, offset = 0, type = "sine") {
    if (!ctx) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime + offset;
    osc.type = type;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.017);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
  function start() {
    if (ctx || !window.AudioContext) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.46;
    master.connect(ctx.destination);
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    wind = ctx.createGain();
    wind.gain.value = 0.06;
    source.buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = source.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
    filter.frequency.value = 650;
    source.loop = true;
    source.connect(filter).connect(wind).connect(master);
    source.start();
  }
  window.addEventListener("keydown", start, { once: true });
  window.addEventListener("pointerdown", start, { once: true });
  return {
    mute() {
      start();
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.46;
      return muted;
    },
    cue(type) {
      if (!ctx || muted) return;
      if (type === "woof") {
        for (const offset of [0, 0.15]) {
          const now = ctx.currentTime + offset;
          const osc = ctx.createOscillator(),
            gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(352, now);
          osc.frequency.exponentialRampToValueAtTime(635, now + 0.038);
          osc.frequency.exponentialRampToValueAtTime(198, now + 0.119);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.12, now + 0.023);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(gain).connect(master);
          osc.start(now);
          osc.stop(now + 0.125);
        }
      } else if (type === "hit") {
        note(98, 0.17, 0.14, 0, "triangle");
        note(530, 0.12, 0.05);
      } else if (type === "hurt") note(61, 0.45, 0.28, 0, "triangle");
      else if (type === "victory")
        [293, 440, 587, 740, 880, 1174].forEach((n, i) =>
          note(n, 3, 0.16, i * 0.19),
        );
      else {
        note(659, 0.64, 0.09);
        note(988, 0.84, 0.066, 0.1);
      }
    },
    tick(cave, rain) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      if (now < last) return;
      wind.gain.setTargetAtTime(cave ? 0.021 : rain ? 0.23 : 0.06, now, 0.6);
      const n = (
        cave
          ? [146, 220, 293, 329, 220, 146, 165, 196]
          : [293, 440, 587, 659, 493, 440, 329, 392, 293, 220, 293, 392]
      )[beat++ % (cave ? 8 : 12)];
      note(n, 2.7, 0.045);
      note(n / 2, 3, 0.036, 0.2);
      note(n * 2, 1.4, 0.015, 0.01);
      last = now + (beat % 4 === 0 ? 4.4 : 1.03);
    },
  };
}
