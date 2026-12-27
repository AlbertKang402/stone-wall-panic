// 절벽, 하늘, 구름, 먼지 효과
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R();

export function buildWorld(scene) {
  // 하늘
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2fc4b4'); gr.addColorStop(.55, '#a6ecd9'); gr.addColorStop(.8, '#eefaf2'); gr.addColorStop(1, '#cfe4f2');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace; scene.background = sky;

  scene.add(new THREE.HemisphereLight(0xe4fbff, 0xd9a468, 1.9));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.7); sun.position.set(-5, 13, 13); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 45 }); scene.add(sun);

  // 바위
  const rockCols = [0xe8b872, 0xf0c98a, 0xd9a262, 0xf3d6a2, 0xc4925e, 0xe2ae6c, 0xb5855a];
  const mats = rockCols.map(color => new THREE.MeshStandardMaterial({ color, roughness: .9 }));
  const grass = new THREE.MeshStandardMaterial({ color: 0x6fbf35, roughness: .9 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x96602f, roughness: .9 });
  const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const rock = (x, y, w, h, front, grassy) => {
    // 잘게 나눈 상자를 둥글린 뒤 울퉁불퉁하게 만든다
    const d = 3, r = Math.min(w, h) * .27, s = R() * 50;
    const geo = mergeVertices(new THREE.BoxGeometry(w, h, d, 14, 16, 10).deleteAttribute('uv').deleteAttribute('normal')), p = geo.attributes.position;
    const v = new THREE.Vector3(), q = new THREE.Vector3(), cl = THREE.MathUtils.clamp;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.set(cl(v.x, r - w / 2, w / 2 - r), cl(v.y, r - h / 2, h / 2 - r), cl(v.z, r - d / 2, d / 2 - r));
      v.sub(q).normalize().multiplyScalar(r).add(q);
      const n = Math.sin(v.x * 2.3 + s) * Math.cos(v.y * 1.7 + s * 2) + Math.sin(v.y * 3.1 + v.z * 2 + s) * .5;
      p.setXYZ(i, v.x + n * .04, v.y + n * .04, v.z + n * .09);
    }
    geo.computeVertexNormals();
    mesh(geo, mats[Math.floor(R() * mats.length)], x, y, front - d / 2);
    if (grassy) {
      const n = Math.ceil(w / .28);
      for (let i = 0; i < n; i++) {
        const b = mesh(new THREE.SphereGeometry(rr(.17, .27), 10, 8), grass, x - w / 2 + (i + .5) * w / n, y + h / 2 - .06, front - rr(.12, .3)); b.scale.set(1.2, .62, 1);
      }
    }
  };
  const bend = x => -.028 * x * x * .5;
  const stack = (x, w, y0, y1, off) => {
    let y = y0;
    while (y < y1 - .3) { let h = Math.min(rr(1.3, 3), y1 - y); if (y1 - y - h < .8) h = y1 - y; rock(x, y + h / 2, w * rr(1, 1.08), h + .06, bend(x) + off + rr(-.22, .02), R() < .3); y += h; }
  };
  for (let x = -5.9; x < 6;) { const w = rr(1.15, 1.75); stack(x + w / 2, w, 2.42, 6.6 + rr(-.3, .5), .02); x += w; }
  for (let x = -5.9; x < 6;) { const w = rr(1.15, 1.75); stack(x + w / 2, w, -13, -2.42, .02); x += w; }
  for (const s of [-1, 1]) { stack(s * 6.72, 1.4, -13, 5.8, .05); stack(s * 7.85, 1.3, -13, 4.4, -.5); stack(s * 8.8, 1.3, -13, 2, -1.3); }
  // 꼭대기 울타리와 선인장
  for (let i = -5; i <= 5; i++) {
    mesh(new THREE.CylinderGeometry(.08, .1, .9, 8), wood, i * 1.15, 7.1, -.7);
    if (i < 5) { const r = mesh(new THREE.CylinderGeometry(.055, .055, 1.2, 6), wood, i * 1.15 + .57, 7.25, -.65); r.rotation.z = Math.PI / 2 + rr(-.08, .08); }
  }
  // 멀리 있는 바위 기둥과 구름 바다
  const far = new THREE.MeshStandardMaterial({ color: 0xdcae8a, roughness: 1 });
  for (const [x, y, z, w, h] of [[-27, -9, -26, 5, 9], [-21, -11, -20, 3, 7], [28, -9, -26, 6, 10], [21, -11, -18, 3, 7], [-34, -8, -40, 7, 14], [37, -8, -40, 6, 13]])
    mesh(new RoundedBoxGeometry(w, h, w, 3, w * .2), far, x, y, z);
  const cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x9fb8c8, emissiveIntensity: .45 }), N = 230;
  const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), cloudM, N), o = new THREE.Object3D();
  for (let i = 0; i < N; i++) { o.position.set(rr(-48, 48), rr(-15.5, -13), rr(-44, 3)); const s = rr(1.4, 3.8); o.scale.set(s * 1.5, s * .7, s); o.updateMatrix(); clouds.setMatrixAt(i, o.matrix); }
  scene.add(clouds);
  return { update(t) { clouds.position.x = Math.sin(t * .05) * 3; } };
}

export class Fx {
  constructor(scene) {
    this.n = 120; this.p = []; this.i = 0; this.shakeAmt = 0; this.o = new THREE.Object3D();
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.16, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x888888 }), this.n);
    this.mesh.frustumCulled = false; scene.add(this.mesh);
    for (let i = 0; i < this.n; i++) this.p.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 });
  }
  spawn(x, y, z, vx, vy, vz, life, s) { Object.assign(this.p[this.i = (this.i + 1) % this.n], { x, y, z, vx, vy, vz, life, max: life, s }); }
  dust(x, y, z, n) { for (let i = 0; i < n; i++) this.spawn(x + (Math.random() - .5) * 2, y, z + .1, (Math.random() - .5) * 1.5, Math.random(), 1 + Math.random(), .5, 1); }
  puff(x, y, z, n = 1, v = 1) { for (let i = 0; i < n; i++) this.spawn(x, y, z, (Math.random() - .5) * 3 * v, Math.random() * 1.5 * v, (Math.random() - .5) * 2 * v, .4, .8); }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  update(dt) {
    this.shakeAmt *= Math.exp(-dt * 9);
    this.p.forEach((p, i) => {
      if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      this.o.position.set(p.x, p.y, p.z); this.o.scale.setScalar(p.life > 0 ? p.s * Math.sin(Math.PI * Math.min(1, p.life / p.max * .85 + .1)) : 0);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
