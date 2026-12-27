// 효과음과 배경음악을 모두 WebAudio로 합성한다.
let ac, master, noiseBuf, muted = false, musicTimer = null, step = 0, nextT = 0;
export function initAudio() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
function tone(f0, f1, dur, type = 'square', vol = 0.15, at = 0) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
function noise(freq, dur, vol = 0.3, at = 0) {
  if (!ac) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.3); s.stop(t + dur);
}
export const sfx = {
  jump: () => tone(330, 720, 0.16, 'square', 0.09),
  land: () => noise(500, 0.08, 0.15),
  warn: () => { tone(190, 170, 0.1, 'sawtooth', 0.07); tone(190, 170, 0.1, 'sawtooth', 0.07, 0.13); },
  slide: () => noise(260, 0.35, 0.4),
  slam: () => { noise(700, 0.25, 0.5); tone(95, 38, 0.28, 'sine', 0.5); },
  stomp: () => { tone(520, 140, 0.18, 'triangle', 0.35); tone(300, 900, 0.14, 'square', 0.07, 0.05); },
  fall: () => tone(900, 110, 0.75, 'triangle', 0.25),
  tick: () => tone(660, 650, 0.12, 'square', 0.1),
  go: () => { tone(990, 990, 0.35, 'square', 0.12); tone(1320, 1320, 0.35, 'square', 0.08); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'square', 0.12, i * 0.12)),
};
const BASS = [0, 0, 7, 0, 5, 5, 7, 7], MEL = [12, null, 16, 19, null, 16, 14, 12, 17, null, 21, 19, 16, null, 14, null];
export function music(on, getRate = () => 1) {
  clearInterval(musicTimer); musicTimer = null;
  if (!on || !ac) return;
  step = 0; nextT = ac.currentTime + 0.05;
  musicTimer = setInterval(() => {
    if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime;
    while (nextT < ac.currentTime + 0.12) {
      const at = nextT - ac.currentTime, hz = n => 196 * 2 ** (n / 12);
      const b = BASS[(step >> 1) % 8], m = MEL[step % 16];
      if (step % 2 === 0) tone(hz(b - 12), hz(b - 12), 0.14, 'triangle', 0.2, Math.max(0, at));
      else noise(5000, 0.03, 0.05, Math.max(0, at));
      if (m !== null) tone(hz(m), hz(m), 0.12, 'square', 0.035, Math.max(0, at));
      step++; nextT += 0.15 / getRate();
    }
  }, 40);
}
