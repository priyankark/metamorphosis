const clips = import.meta.glob("./audio/*.mp3", {
  query: "?url",
  eager: true,
  import: "default",
});
export const words = {
  rail: "Five years on the trains, and the only part of any city I know is the walk from the station.",
  grete:
    "Grete thinks I sleep through her violin practice. I lie very still so she won’t stop.",
  father:
    "Father used to peel an apple in one long strip. I was always afraid he’d cut himself.",
  mName: "Emil?",
  m0: "Emil? It’s half past six. You’ll miss your train.",
  m1: "Darling? Was that you?",
  m2: "I’m coming in. Oh, you’ve left the window open.",
  m3: "Oh! Get away! Horrible little thing.",
  m4: "I made your tea. It’s getting cold.",
  m5: "Two short. One long. Emil?",
  m6: "There you are. I knew it was you.",
  e0: "Half past six? I set the alarm for five.",
  e1: "Those aren’t my hands. Why are there six of them?",
  e2: "That’s my face. I was twenty when she took me there.",
  e3: "Two short knocks, one long. Our secret, since I was little.",
  e4: "Mother, it’s me. I’m right here.",
  e5: "She used to worry about me getting hurt.",
  e6: "I can hear the blood moving under her skin.",
  e7: "I know that voice. Why can’t I understand it?",
  e8: "My name is… My name is…",
  e9: "She heard me. She actually heard me.",
};
let voice;
const samples = new Float32Array(512);
export function speechLevel() {
  if (!voice) return 0;
  voice.getFloatTimeDomainData(samples);
  let total = 0;
  for (const a of samples) total += a * a;
  return Math.min(1, Math.sqrt(total / samples.length) * 6);
}
let ctx,
  master,
  ready,
  loops = {},
  buffers = {},
  active = new Set();
export function initSound() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    const limit = ctx.createDynamicsCompressor();
    master.connect(limit).connect(ctx.destination);
    ready = Promise.all(
      Object.entries(clips).map(async ([p, url]) => {
        const name = p.split("/").pop().slice(0, -4);
        const res = await fetch(url);
        buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
      }),
    );
  }
  ctx.resume();
  return ready;
}
export function pauseAudio(v) {
  if (ctx) v ? ctx.suspend() : ctx.resume();
}
export function gain(v) {
  if (ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02);
}
export function hush() {
  active.forEach((s) => s.stop());
  active.clear();
  loops = {};
}
export function play(
  name,
  v = 1,
  pan = 0,
  speed = 1,
  loop = false,
  filter = 20000,
) {
  // The isolated call at the beginning of Mother's wake-up line returns at the end.
  const call = name === "mName";
  if (call) name = "m0";
  if (!buffers[name]) return 0;
  const s = ctx.createBufferSource(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner(),
    f = ctx.createBiquadFilter();
  s.buffer = buffers[name];
  s.loop = loop;
  s.playbackRate.value = speed;
  g.gain.value = v;
  p.pan.value = pan;
  f.frequency.value = filter;
  s.connect(f).connect(p).connect(g).connect(master);
  if (/^m[0-9]/.test(name)) {
    voice = ctx.createAnalyser();
    voice.fftSize = samples.length;
    s.connect(voice);
  }
  s.onended = () => {
    active.delete(s);
    g.disconnect();
  };
  active.add(s);
  if (call) {
    s.start(0, 0, 1.06);
    return 1.06 / speed;
  }
  s.start();
  if (loop) loops[name] = { s, g, p, f };
  return s.buffer.duration / speed;
}
export function loop(name, vol, speed = 1, pan = 0, cutoff = 18000) {
  if (!loops[name]) play(name, 0, pan, speed, true, cutoff);
  const l = loops[name];
  if (!l) return;
  const set = (param, x) => param.setTargetAtTime(x, ctx.currentTime, 0.12);
  set(l.g.gain, vol);
  set(l.s.playbackRate, speed);
  set(l.p.pan, pan);
  set(l.f.frequency, cutoff);
}
