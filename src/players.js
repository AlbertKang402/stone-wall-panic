// 캐릭터 모델, 이동 물리, 컴퓨터 조작
import * as THREE from 'three';
import { W, COLS, colX } from './wall.js';
import { sfx } from './audio.js';

export const CAST = [
  { id: 'uju', name: '우주', tag: '1P', color: '#2467c9' },
  { id: 'dad', name: '아빠', tag: '2P', color: '#1f7f4c' },
  { id: 'rabbit', name: '토토', tag: 'COM', color: '#d8528c' },
  { id: 'bear', name: '곰곰', tag: 'COM', color: '#b3661c' },
];
const RAD = .36, SPEED = 5.6, JUMP = 9, GRAV = 24;
const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });

function model(def) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, m, x, y, z, parent = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const sph = (r, s = 20) => new THREE.SphereGeometry(r, s, 14);
  const main = mat(def.color), skin = mat(0xffd0a6), black = mat(0x1d1a1e), white = mat(0xffffff);
  const animal = def.id === 'rabbit' ? mat(0xfff1f5) : def.id === 'bear' ? mat(0x9a6234) : null, face = animal || skin;
  add(new THREE.CapsuleGeometry(.21, .2, 6, 16), main, 0, .44, 0);
  add(new THREE.TorusGeometry(.215, .035, 8, 20), def.id === 'dad' ? mat(0xf3e3b0) : white, 0, .4, 0).rotation.x = Math.PI / 2;
  const head = new THREE.Group(); head.position.y = .9; body.add(head);
  add(sph(.29), face, 0, 0, 0, head);
  for (const s of [-1, 1]) { add(sph(.042, 12), black, s * .105, .02, .268, head).scale.y = 1.45; }
  if (def.id === 'uju') { // 별 달린 우주 헬멧
    const shell = add(new THREE.SphereGeometry(.355, 24, 18, 0, Math.PI * 2, 0, Math.PI * .56), white, 0, .03, -.05, head); shell.rotation.x = -.62; shell.material.side = THREE.DoubleSide;
    add(new THREE.TorusGeometry(.3, .04, 10, 28), main, 0, .03, .08, head);
    add(new THREE.CylinderGeometry(.015, .015, .2), main, 0, .43, -.05, head);
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .055 : .125; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    add(new THREE.ExtrudeGeometry(st, { depth: .05, bevelEnabled: false }), mat(0xffc928, { emissive: 0x8a5a00 }), 0, .6, -.07, head);
    add(new THREE.BoxGeometry(.3, .32, .16), white, 0, .5, -.25);
  } else if (def.id === 'dad') { // 안경 쓴 아빠
    const hair = add(new THREE.SphereGeometry(.31, 24, 16, 0, Math.PI * 2, 0, Math.PI * .5), black, 0, .04, -.03, head); hair.rotation.x = -.42;
    for (const s of [-1, 1]) { add(new THREE.TorusGeometry(.085, .017, 8, 20), black, s * .11, .02, .285, head); add(sph(.06, 10), skin, s * .29, -.02, 0, head); }
    add(new THREE.BoxGeometry(.06, .017, .017), black, 0, .02, .3, head);
    add(new THREE.BoxGeometry(.08, .2, .03), mat(0xf0b429), 0, .52, .21);
  } else if (def.id === 'rabbit') {
    for (const s of [-1, 1]) { const e = add(new THREE.CapsuleGeometry(.065, .26, 6, 12), face, s * .12, .38, 0, head); e.rotation.z = -s * .16; add(new THREE.CapsuleGeometry(.032, .2, 4, 8), mat(0xff9fbd), s * .12, .38, .045, head).rotation.z = -s * .16; }
  } else for (const s of [-1, 1]) add(sph(.105, 14), face, s * .21, .22, 0, head);
  if (animal) { if (def.id === 'bear') add(sph(.11, 14), mat(0xe5c094), 0, -.08, .23, head); add(sph(.035, 10), def.id === 'bear' ? black : mat(0xff7da6), 0, -.05, .31 + (def.id === 'bear' ? .02 : -.02), head); }
  const limb = (x, y, m, len) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); add(new THREE.CapsuleGeometry(.065, len, 4, 10), m, 0, -len / 2, 0, p); return p; };
  const arms = [-1, 1].map(s => { const a = limb(s * .25, .58, main, .17); add(sph(.08, 12), face, 0, -.24, 0, a); a.userData.s = s; return a; });
  const legs = [-1, 1].map(s => { const l = limb(s * .1, .26, animal || mat(0x34435e), .1); add(sph(.1, 12), black, 0, -.17, .035, l).scale.set(.9, .7, 1.35); return l; });
  // 머리 위 이름표
  const c = document.createElement('canvas'); c.width = 128; c.height = 72; const x = c.getContext('2d');
  x.fillStyle = def.color; x.beginPath(); x.roundRect(8, 4, 112, 46, 12); x.moveTo(50, 48); x.lineTo(78, 48); x.lineTo(64, 68); x.fill();
  x.fillStyle = '#fff'; x.font = '900 34px sans-serif'; x.textAlign = 'center'; x.fillText(def.tag, 64, 39);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, toneMapped: false })); label.scale.set(.72, .405, 1); label.position.y = def.id === 'uju' || def.id === 'rabbit' ? 1.95 : 1.6; label.renderOrder = 5; g.add(label);
  return { g, body, head, arms, legs, label };
}

export class Player {
  constructor(scene, def, human) {
    this.def = def; this.human = human; this.m = model(def); this.stars = 0; this.input = { x: 0, z: 0, jump: false }; scene.add(this.m.g);
  }
  dispose(scene) { scene.remove(this.m.g); this.m.g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  spawn(x) {
    Object.assign(this, { x, y: 0, z: 1.3, vx: 0, vy: 0, vz: 0, grounded: true, alive: true, gone: false, falling: false, stun: 0, safeT: 0, coyote: 0, buffer: 0, rank: 0, face: 0, run: 0, squash: 0, puffT: 0, cheer: false, ai: { wave: -1, wait: 0, col: 2, off: 0 } });
    this.input.x = this.input.z = 0; this.m.g.visible = this.m.label.visible = true; this.m.g.rotation.set(0, 0, 0); this.m.body.rotation.set(0, 0, 0);
  }
  think(dt, wall, time) {
    const a = this.ai, inp = this.input; inp.x = inp.z = 0;
    if (a.wave !== wall.wave) { // 새 패턴: 반응 시간 뒤 가까운 안전한 열로
      if (a.pend !== wall.wave) { a.pend = wall.wave; a.wait = .15 + Math.random() * .3 + (Math.random() < .05 + time * .006 ? .7 : 0); }
      if ((a.wait -= dt) <= 0) {
        a.wave = wall.wave; a.off = (Math.random() - .5) * 1.1;
        a.col = wall.safe.reduce((p, c) => Math.abs(colX(c) - this.x) < Math.abs(colX(p) - this.x) ? c : p);
      }
    }
    const dx = colX(a.col) + a.off - this.x, dir = Math.sign(dx);
    if (Math.abs(dx) > .12) {
      const px = this.x + dir * .5, pc = THREE.MathUtils.clamp(Math.round(px / W + 2), 0, COLS - 1), far = THREE.MathUtils.clamp(pc + dir, 0, COLS - 1);
      let go = wall.up[pc].z < .5;
      if (go && this.grounded && wall.lo[pc].z < this.z + .2) {
        if (pc !== a.col && wall.lo[far].z > this.z + .2 && wall.up[far].z < .5) this.buffer = .1; else go = false;
      }
      if (go) inp.x = dir;
    }
    const dz = 1.15 - this.z; if (Math.abs(dz) > .15) inp.z = Math.sign(dz) * .6;
  }
  update(dt, wall, fx) {
    if (this.gone) return;
    this.stun = Math.max(0, this.stun - dt); this.safeT = Math.max(0, this.safeT - dt); this.buffer -= dt;
    let ix = this.input.x, iz = this.input.z; if (this.stun || this.falling) ix = iz = 0;
    const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    const ac = (this.grounded ? 48 : 26) * dt, ease = (v, t) => v + THREE.MathUtils.clamp(t - v, -ac, ac);
    this.vx = ease(this.vx, ix * SPEED); this.vz = ease(this.vz, iz * SPEED);
    this.coyote = this.grounded ? .08 : this.coyote - dt;
    if (this.buffer > 0 && this.coyote > 0 && !this.stun && !this.falling) { this.vy = JUMP; this.grounded = false; this.coyote = this.buffer = 0; sfx.jump(); fx.puff(this.x, this.y + .1, this.z, 3); }
    if (!this.grounded) this.vy -= GRAV * dt;
    const py = this.y; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    if (this.y > 2.2) { this.y = 2.2; this.vy = Math.min(0, this.vy); }
    // 블록과 충돌: 튀어나오는 블록은 앞으로 밀어낸다
    if (this.y < 2.4 && this.y > -W - .9) for (let c = 0; c < COLS; c++) {
      if (this.y > -1) this.hit(wall.up[c], c, dt); if (this.y < -.12) this.hit(wall.lo[c], c, dt);
    }
    const floor = wall.floorAt(this.x, this.z);
    if (this.grounded && !floor) { this.grounded = false; this.vy = 0; }
    else if (!this.grounded && this.vy <= 0 && py >= -.12 && this.y <= 0 && floor) {
      if (this.vy < -4) { sfx.land(); fx.puff(this.x, .08, this.z, 3); this.squash = .5; }
      this.y = 0; this.vy = 0; this.grounded = true;
    }
    if (!this.falling && this.y < -.7) { this.falling = true; sfx.fall(); this.vz = Math.max(this.vz, 1.6); }
    if (this.y < -13) { this.gone = true; this.m.g.visible = false; }
  }
  hit(b, c, dt) {
    const pz = b.z - (this.z - RAD), px = W / 2 + RAD - Math.abs(this.x - colX(c));
    if (pz <= 0 || px <= 0) return;
    const s = Math.sign(this.x - colX(c)) || 1;
    if (b.speed > .5 ? px < .3 : px < pz) { this.x += s * px; if (this.vx * s < 0) this.vx = 0; }
    else { this.z += pz; this.vz = Math.max(this.vz, b.speed > .5 ? Math.min(7, b.speed) : 0); }
  }
  animate(dt, t) {
    if (this.gone) return;
    const { g, body, head, arms, legs } = this.m, sp = Math.hypot(this.vx, this.vz);
    g.position.set(this.x, this.y, this.z);
    if (sp > .6 && !this.falling && !this.stun) { const d = Math.atan2(this.vx, this.vz); this.face += Math.atan2(Math.sin(d - this.face), Math.cos(d - this.face)) * Math.min(1, dt * 14); }
    else if (this.cheer) this.face *= 1 - Math.min(1, dt * 8);
    this.run += sp * dt * 3.3; const sw = this.grounded ? Math.sin(this.run) * Math.min(1, sp / 3) : 0;
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw; if (!this.grounded) { legs[0].rotation.x = -.7; legs[1].rotation.x = .6; }
    arms.forEach((a, i) => {
      const up = this.falling ? 2.6 + Math.sin(t * 28 + i) * .5 : this.cheer ? 2.6 + Math.sin(t * 10) * .25 : !this.grounded ? 1.7 : .2;
      a.rotation.z = a.userData.s * up; a.rotation.x = i ? sw : -sw;
    });
    this.squash = Math.max(0, this.squash - dt * 3); const q = this.stun ? .55 : 1 - .3 * this.squash;
    const by = body.scale.y + (q - body.scale.y) * Math.min(1, dt * 22); body.scale.set(1 + (1 - by) * .5, by, 1 + (1 - by) * .5);
    body.rotation.set(this.falling ? body.rotation.x + dt * 5 : 0, this.falling ? body.rotation.y : this.face, 0);
    body.position.y = this.cheer && this.grounded ? Math.abs(Math.sin(t * 7)) * .3 : 0;
    head.rotation.z = this.stun ? Math.sin(t * 22) * .3 : 0;
    this.m.label.visible = !this.falling;
  }
}

export function interact(players, fx) {
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
    const a = players[i], b = players[j]; if (a.falling || b.falling || a.gone || b.gone) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, dy = b.y - a.y;
    if (d > .7 || Math.abs(dy) > 1.15) continue;
    const top = dy > 0 ? b : a, low = dy > 0 ? a : b;
    if (Math.abs(dy) > .55) { // 머리 밟기
      if (top.vy < 0) { top.vy = 6.2; top.grounded = false; top.y = low.y + 1.15; if (!low.safeT) { low.stun = .55; low.safeT = 1.8; sfx.stomp(); fx.puff(low.x, low.y + 1, low.z, 6, 1.4); } }
      continue;
    }
    const nx = dx / d, nz = dz / d, push = (.7 - d) / 2; // 몸싸움
    a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
    const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (rel > 0) { const k = rel * .8; a.vx -= nx * k; a.vz -= nz * k; b.vx += nx * k; b.vz += nz * k; }
  }
}
