import * as THREE from 'three';
import { Wall, colX } from './wall.js';
import { buildWorld, Fx } from './world.js';
import { Player, CAST, interact } from './players.js';
import { initAudio, toggleMute, music, sfx } from './audio.js';

const ROUND = 45, GOAL = 3, STEP = 1 / 90;
const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .1, 150);
const world = buildWorld(scene), fx = new Fx(scene), wall = new Wall(scene, fx);

const camBase = new THREE.Vector3(0, 6.6, 15.5);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1.6 ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) * 1.6 / camera.aspect)) : 34;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const S = { mode: 'title', paused: false, humans: 2, cpu: 2, players: [], time: 0, count: 0, lastN: 0, round: 0, endT: 0, clock: 0 };

// ── 입력 (한글 입력 상태에서도 동작하도록 e.code 사용)
const KEYS = [
  { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', j: 'Space' },
  { l: 'KeyJ', r: 'KeyL', u: 'KeyI', d: 'KeyK', j: 'ShiftRight' },
];
const down = new Set();
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return;
  if (e.code === 'Space' && S.mode !== 'title' || KEYS.some(k => e.code !== 'Space' && Object.values(k).includes(e.code))) e.preventDefault();
  if (e.repeat) return;
  down.add(e.code);
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape' && ['count', 'play'].includes(S.mode)) setPause(!S.paused);
  if (e.code === 'Enter') {
    e.preventDefault();
    if (S.paused) setPause(false); else if (S.mode === 'title') startMatch(); else if (S.mode === 'result') next();
  }
  if (S.mode === 'play' && !S.paused) S.players.forEach(p => { if (p.human !== null && KEYS[p.human].j === e.code) p.buffer = .12; });
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => { down.clear(); if (['count', 'play'].includes(S.mode)) setPause(true); });

// ── 화면
function big(text) { const b = $('big'); b.textContent = text; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
const stars = n => '★'.repeat(Math.min(GOAL, n)) + '<i>' + '★'.repeat(Math.max(0, GOAL - n)) + '</i>';
function cards() {
  $('cards').innerHTML = S.players.map(p => `<div class="card ${p.rank ? 'out' : ''}" style="--c:${p.def.color}"><b>${p.def.name}</b><span class="stars">${stars(p.stars)}</span><span class="rank">${p.rank}등</span></div>`).join('');
}
function show(id) { for (const s of ['title', 'pause', 'result']) $(s).hidden = s !== id; $('hud').hidden = S.mode === 'title'; }
function setPause(v) { S.paused = v; show(v ? 'pause' : null); down.clear(); music(!v && S.mode === 'play', rate); }
const rate = () => S.time > ROUND - 10 ? 1.35 : 1 + S.time / ROUND * .2;

function setup() {
  S.players.forEach(p => p.dispose(scene));
  const defs = [...CAST.slice(0, S.humans), ...CAST.slice(2, 2 + S.cpu)];
  S.players = defs.map((d, i) => new Player(scene, d, i < S.humans ? i : null)); place();
}
function place() { const n = S.players.length; S.players.forEach((p, i) => p.spawn((i - (n - 1) / 2) * 1.7)); }
function startMatch() { initAudio(); document.activeElement?.blur(); setup(); S.round = 0; startRound(); }
function startRound() {
  S.round++; S.mode = 'count'; S.count = 3.6; S.lastN = 4; S.time = 0; S.paused = false; down.clear();
  wall.reset(); place(); cards(); show(null); $('timer').firstElementChild.textContent = ROUND; $('timer').classList.remove('hot'); $('ff').hidden = true; music(false);
}
function toTitle() { S.mode = 'title'; S.paused = false; music(false); wall.reset(); setup(); show('title'); }
function next() { if (S.over) toTitle(); else startRound(); }

function endRound() {
  const win = S.players.filter(p => p.alive); win.forEach(p => { p.stars++; p.rank = 1; p.cheer = true; });
  S.mode = 'end'; S.endT = 2.3; S.win = win; music(false); sfx.win(); $('ff').hidden = true;
  big(S.players.length === 1 ? (win.length ? '성공!' : '끝!') : win.length ? '승부 끝!' : '무승부!'); cards();
}
function showResult() {
  S.mode = 'result'; const champs = S.players.filter(p => p.stars >= GOAL), solo = S.players.length === 1; S.over = champs.length > 0;
  const names = a => a.map(p => p.def.name).join(', ');
  $('resTitle').textContent = S.over ? `${names(champs)} 최종 우승!` : solo ? (S.win.length ? '45초를 버텼어요!' : `${Math.floor(S.time)}초 버텼어요`) : S.win.length ? `${S.round}라운드 승리: ${names(S.win)}` : `${S.round}라운드 무승부`;
  $('resList').innerHTML = [...S.players].sort((a, b) => b.stars - a.stars || a.rank - b.rank).map(p => `<div class="row" style="--c:${p.def.color}"><span>${p.rank}등</span><span>${p.def.name}</span><span>${stars(p.stars)}</span></div>`).join('');
  $('next').textContent = (S.over ? '처음 화면으로' : '다음 라운드') + ' (Enter)'; $('quit2').hidden = S.over; show('result');
}

// ── 시뮬레이션
function step(dt) {
  S.clock += dt;
  if (S.mode === 'count') {
    S.count -= dt; const n = Math.ceil(S.count - .6);
    if (n !== S.lastN && n >= 0) { S.lastN = n; if (n) { big(n); sfx.tick(); } else { big('시작!'); sfx.go(); S.mode = 'play'; music(true, rate); } }
  }
  const play = S.mode === 'play';
  if (play) {
    S.time += dt; const left = Math.max(0, Math.ceil(ROUND - S.time)), el = $('timer').firstElementChild;
    if (el.textContent !== String(left)) { el.textContent = left; $('timer').classList.toggle('hot', left <= 10); if (left <= 5 && left) sfx.tick(); }
  }
  const alive = S.players.filter(p => p.alive), look = alive.length ? alive.reduce((s, p) => s + p.x, 0) / alive.length : 0;
  wall.update(dt, S.time, look, play);
  for (const p of S.players) {
    if (!play) p.input.x = p.input.z = 0;
    else if (p.human !== null) { const k = KEYS[p.human]; p.input.x = down.has(k.r) - down.has(k.l); p.input.z = down.has(k.d) - down.has(k.u); }
    else p.think(dt, wall, S.time);
    p.update(dt, wall, fx);
    if (p.grounded && Math.hypot(p.vx, p.vz) > 4 && (p.puffT -= dt) < 0) { p.puffT = .11; fx.puff(p.x, .1, p.z, 1, .4); }
  }
  interact(S.players, fx);
  if (play) {
    const out = S.players.filter(p => p.alive && p.falling);
    if (out.length) { const rank = S.players.filter(p => p.alive).length - out.length + 1; out.forEach(p => { p.alive = false; p.rank = rank; }); fx.shake(.15); cards(); }
    const live = S.players.filter(p => p.alive);
    $('ff').hidden = live.some(p => p.human !== null) || live.length < 2;
    if (S.time >= ROUND || live.length <= (S.players.length > 1 ? 1 : 0)) endRound();
  } else if (S.mode === 'end' && (S.endT -= dt) <= 0) showResult();
  fx.update(dt); S.players.forEach(p => p.animate(dt, S.clock));
}

function render() {
  world.update(S.clock); const s = fx.shakeAmt;
  camera.position.set(camBase.x + (Math.random() - .5) * s, camBase.y + (Math.random() - .5) * s, camBase.z); camera.lookAt(0, .15, 0);
  renderer.render(scene, camera);
}
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!S.paused) { acc += dt * ($('ff').hidden ? 1 : 3); while (acc >= STEP) { acc -= STEP; step(STEP); } }
  render();
}

for (const [id, key] of [['optHumans', 'humans'], ['optCpu', 'cpu']]) $(id).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; S[key] = +b.dataset.v;
  $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); b.blur(); setup();
});
$('start').onclick = startMatch; $('resume').onclick = () => setPause(false); $('quit').onclick = $('quit2').onclick = toTitle; $('next').onclick = next;
toTitle(); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.__g = { S, step, render, wall, startRound, startMatch, colX, down, STEP };
