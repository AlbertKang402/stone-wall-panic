// 돌 블록 10개(5열 x 2줄)와 움직임 패턴.
// 아랫줄이 나오면 발판, 윗줄이 나오면 플레이어를 밀어낸다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { sfx } from './audio.js';

export const COLS = 5, W = 2.4, ZIN = 0.15, ZOUT = 2.4;
export const colX = c => (c - 2) * W;
const lerp = (a, b, k) => a + (b - a) * k, rnd = a => a[Math.floor(Math.random() * a.length)];

function stoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 175 + Math.random() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`;
    const s = 1 + Math.random() * 2.5; g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let M, G;
function assets() {
  const tex = stoneTexture(), map = tex.clone(); map.colorSpace = THREE.SRGBColorSpace;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  M = {
    stone: std(0xc3c8d4, { map, bumpMap: tex, bumpScale: 1.2 }),
    brow: std(0xd2d7e2, { map, bumpMap: tex, bumpScale: 1 }),
    line: std(0x878b97), dark: new THREE.MeshBasicMaterial({ color: 0x15161b }),
    eyeOff: std(0x9599a4), eyeOn: std(0xffffff, { roughness: 0.3, emissive: 0x777777 }),
    eyeBad: std(0xff4a2e, { roughness: 0.3, emissive: 0xd01c08 }),
  };
  const body = new RoundedBoxGeometry(W - 0.03, W - 0.03, 4.2, 5, 0.17); body.translate(0, 0, -2.1);
  const s = new THREE.Shape([[-1.0, .56], [-.12, .46], [-.17, .12], [-.5, .0], [-.8, .16]].map(p => new THREE.Vector2(...p)));
  const curve = new THREE.CatmullRomCurve3([[-.98, -.18], [-.72, -.22], [-.5, -.5], [0, -.36], [.5, -.5], [.72, -.22], [.98, -.18]].map(p => new THREE.Vector3(p[0], p[1], 0)));
  const jaw = new THREE.CatmullRomCurve3([[-.74, -1.0], [-.62, -.75], [-.35, -.56], [0, -.48], [.35, -.56], [.62, -.75], [.74, -1.0]].map(p => new THREE.Vector3(p[0], p[1], 0)));
  G = {
    body, socket: new THREE.ShapeGeometry(s), brow: new RoundedBoxGeometry(.82, .42, .3, 4, .1),
    nose: new RoundedBoxGeometry(.3, .62, .22, 4, .1), eye: new THREE.SphereGeometry(.2, 20, 14), pupil: new THREE.CircleGeometry(.085, 18),
    fold: new THREE.TubeGeometry(curve, 40, .035, 8), jaw: new THREE.TubeGeometry(jaw, 40, .06, 8),
    chin: new THREE.SphereGeometry(.5, 24, 16),
  };
}

class Block {
  constructor(scene, col, row, fx) {
    this.col = col; this.row = row; this.fx = fx; this.z = ZIN; this.speed = 0; this.move = null; this.open = 0; this.awake = 0;
    const g = this.group = new THREE.Group(); g.position.set(colX(col), row ? W / 2 : -W / 2, ZIN);
    const add = (geo, mat, x = 0, y = 0, z = 0, cast) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!cast; m.receiveShadow = mat !== M.dark; g.add(m); return m; };
    add(G.body, M.stone, 0, 0, 0, true);
    add(G.socket, M.dark, 0, 0, .006); const s2 = add(G.socket, M.dark.clone(), 0, 0, .006); s2.scale.x = -1; s2.material.side = THREE.DoubleSide;
    this.brows = [-1, 1].map(s => add(G.brow, M.brow, s * .56, .64, .04, true));
    add(G.nose, M.stone, 0, .3, .0); add(G.jaw, M.line); add(G.fold, M.line);
    const chin = add(G.chin, M.stone, 0, -.86, -.02); chin.scale.set(1.05, .56, .14);
    this.eyes = [-1, 1].map(s => add(G.eye, M.eyeOff, s * .5, .23, .0));
    this.eyes.forEach(e => e.scale.set(1, 1, .5));
    this.pupils = [-1, 1].map(s => add(G.pupil, M.dark, s * .5, .23, .108));
    scene.add(g); this.reset(ZIN);
  }
  reset(z) { this.z = this.target = z; this.speed = 0; this.move = null; this.awake = 0; this.open = 0; this.bad = false; }
  get out() { return this.target > 1; }
  // delay초 뒤 움직이기 시작, 그 전 tele초 동안 눈을 뜨고 경고
  go(out, delay, tele, dur, bad) {
    const to = out ? ZOUT : ZIN;
    if (to === this.target) return;
    this.target = to; this.move = { t: 0, delay, tele, dur, from: this.z, to, bad, warned: false, started: false };
  }
  update(dt, look) {
    const m = this.move; this.speed = 0; let shake = 0;
    if (m) {
      m.t += dt;
      if (m.t > m.delay - m.tele) {
        if (!m.warned) { m.warned = true; this.bad = m.bad; if (m.bad) sfx.warn(); }
        this.awake = 0.25; shake = m.bad ? 0.028 : 0.014;
      }
      if (m.t >= m.delay) {
        if (!m.started) { m.started = true; sfx.slide(); this.fx.dust(this.group.position.x, this.group.position.y - 1.1, this.z, 5); }
        const k = Math.min(1, (m.t - m.delay) / m.dur), z = lerp(m.from, m.to, k * k * (3 - 2 * k));
        this.speed = (z - this.z) / dt; this.z = z; shake = 0;
        if (k >= 1) { this.move = null; if (m.to > 1 && this.row) { sfx.slam(); this.fx.shake(.12); } }
      }
    } else this.awake = Math.max(0, this.awake - dt);
    this.open += ((this.awake > 0 ? 1 : 0) - this.open) * Math.min(1, dt * 18);
    const on = this.open > .3, p = this.group.position;
    p.z = this.z; p.x = colX(this.col) + (shake ? (Math.random() - .5) * 2 * shake : 0);
    const mat = on ? (this.bad ? M.eyeBad : M.eyeOn) : M.eyeOff;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      this.eyes[i].material = mat; this.eyes[i].scale.y = .55 + .5 * this.open;
      this.pupils[i].visible = on;
      this.pupils[i].position.x = s * .5 + THREE.MathUtils.clamp((look - p.x) * .03, -.07, .07);
      this.brows[i].position.y = .57 + .1 * this.open;
      this.brows[i].rotation.z = -s * -(this.bad ? .2 * this.open : .03);
    }
  }
}

export class Wall {
  constructor(scene, fx) {
    assets(); this.lo = []; this.up = [];
    for (let c = 0; c < COLS; c++) { this.lo.push(new Block(scene, c, 0, fx)); this.up.push(new Block(scene, c, 1, fx)); }
    this.reset();
  }
  get blocks() { return [...this.lo, ...this.up]; }
  reset() {
    this.lo.forEach(b => b.reset(ZOUT)); this.up.forEach(b => b.reset(ZIN));
    this.safe = [0, 1, 2, 3, 4]; this.timer = 0.4; this.wave = 0;
  }
  // 지금 안전한 열 S에서 다음 안전한 열을 고른다. 어디에 있든 반드시 갈 수 있는 조합만 뽑는다.
  pick(maxDist, lo, hi) {
    const S = this.safe;
    for (let relax = 0; relax < 5; relax++) {
      const found = [];
      for (let mask = 1; mask < 31; mask++) {
        const T = [...Array(COLS).keys()].filter(c => mask >> c & 1);
        if (T.length < lo || T.length > hi + relax || S.every(c => T.includes(c))) continue;
        const gaps = new Set(); let ok = true;
        for (const a of S) {
          const b = T.reduce((p, c) => Math.abs(c - a) < Math.abs(p - a) ? c : p);
          if (Math.abs(b - a) > maxDist) { ok = false; break; }
          let run = 0;
          for (let c = Math.min(a, b) + 1; c < Math.max(a, b); c++) {
            if (S.includes(c) || T.includes(c)) run = 0; else { gaps.add(c); if (++run > 1) ok = false; }
          }
        }
        if (ok) found.push({ T, gaps, score: S.filter(c => T.includes(c)).length });
      }
      if (found.length) { // 많이 움직이게 만드는 조합을 선호
        const min = Math.min(...found.map(f => f.score));
        return rnd(Math.random() < .7 ? found.filter(f => f.score === min) : found);
      }
    }
    return { T: [0, 1, 2, 3, 4], gaps: new Set() };
  }
  nextWave(time) {
    const p = Math.min(1, time / 38);
    const tele = lerp(.5, .2, p), openDur = lerp(.45, .24, p), strike = time > 34 ? 1.07 : lerp(2.7, 1.2, p), closeDur = lerp(.4, .24, p), hold = lerp(.6, .12, p);
    const maxDist = Math.max(1, Math.min(3, Math.floor((strike - tele - openDur - .15) / .5)));
    const { T, gaps } = this.pick(maxDist, p < .25 ? 2 : 1, p < .25 ? 3 : 2);
    const bad = Math.min(strike - .25, lerp(1.7, .95, p));
    for (let c = 0; c < COLS; c++) {
      const lo = this.lo[c], up = this.up[c];
      if (T.includes(c)) { lo.go(true, tele, tele, openDur, false); up.go(false, tele, tele, openDur, false); }
      else if (gaps.has(c)) { lo.go(false, tele, tele, openDur, false); up.go(false, tele, tele, openDur, false); }
      else {
        const kind = this.safe.includes(c) ? rnd(['push', 'push', 'drop', 'both']) : rnd(['push', 'drop', 'both']);
        // 발판이 남는 'push'는 이미 나와 있던 발판에만 쓴다
        lo.go(kind === 'push' && lo.out, strike, bad, closeDur, true);
        up.go(kind !== 'drop', strike, bad, closeDur, true);
      }
    }
    this.safe = T; this.wave++; this.timer = strike + closeDur + hold;
  }
  update(dt, time, look, active) {
    if (active) { this.timer -= dt; if (this.timer <= 0) this.nextWave(time); }
    for (const b of this.lo) b.update(dt, look);
    for (const b of this.up) b.update(dt, look);
  }
  floorAt(x, z, pad = .12) {
    return this.lo.some((b, c) => Math.abs(x - colX(c)) <= W / 2 + (pad > 0 ? .1 : 0) && z < b.z + pad);
  }
}
