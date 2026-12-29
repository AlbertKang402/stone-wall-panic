// 조이스틱(게임패드) → 키보드 변환. 게임마다 다른 버튼 배치는 index.html의 window.JOYSTICK에 있어요.
// players: [{ up, down, left, right, btn: { A: 'Space', ... } }]  조이스틱 1번 = 1P, 2번 = 2P ...
//   look: { up, down, left, right }  오른쪽 스틱 (살짝 기울이면 천천히) · dpad: true  방향 버튼을 이동 대신 btn의 UP·DOWN·LEFT·RIGHT로
// center: [x, y]  조이스틱을 쓰는 동안 마우스 조준점을 둘 화면 위치(0~1) · aim(sticks, dt): 게임이 스틱 값을 직접 받는 함수
// menus:   [{ sel, def, mode, pause }]  화면에 보이는 첫 메뉴가 지금 메뉴
//          mode 'nav'(기본): 버튼 사이를 옮겨 다님 · 'arrows': 게임의 방향키 메뉴 사용 · 'pick': 좌우와 버튼만 게임 키로 보냄
(() => {
  const C = window.JOYSTICK; if (!C || !navigator.getGamepads) return;
  const NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'LS', 'RS', 'UP', 'DOWN', 'LEFT', 'RIGHT'];
  const KEYNAME = { Space: ' ', Escape: 'Escape', Enter: 'Enter' };
  const fire = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: KEYNAME[code] || code.replace(/^(Key|Digit)/, '').toLowerCase(), bubbles: true, cancelable: true }));
  const tap = (code) => { fire('keydown', code); fire('keyup', code); };
  const pads = new Map(); // gamepad.index → { slot, prev, block, used }
  let held = new Set(), ctx = null, cur = null, guard = 0, dirWas = '', dirAt = 0, last = 0, mouseMoved = true;

  const css = document.createElement('style');
  css.textContent = '.joy-on{outline:5px solid #ffd400!important;outline-offset:4px!important;box-shadow:0 0 0 4px #222!important}#joy-tip{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;max-width:92vw;padding:10px 20px;border-radius:14px;background:#1b2433ee;color:#fff;font:600 17px/1.45 -apple-system,"Apple SD Gothic Neo",sans-serif;text-align:center;pointer-events:none;transition:opacity .4s}';
  document.head.append(css);
  let tipT = 0;
  function tip(text) {
    let el = document.getElementById('joy-tip'); if (!el) { el = document.createElement('div'); el.id = 'joy-tip'; document.body.append(el); }
    el.textContent = '🎮 ' + text; el.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => { el.style.opacity = 0; }, 6000);
  }

  const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const menuNow = () => C.menus.find((m) => { const el = document.querySelector(m.sel); return el && seen(el); }) || null;
  const items = () => [...document.querySelector(ctx.sel).querySelectorAll('button')].filter((b) => !b.disabled && seen(b));
  function mark(el) {
    if (cur && cur !== el) { cur.classList.remove('joy-on'); cur.blur(); }
    cur = el || null; if (cur) { cur.classList.add('joy-on'); cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'nearest' }); }
  }
  function move(dir) {
    const a = cur.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best = null, bd = 1e9;
    for (const b of items()) {
      if (b === cur) continue; const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - ax, dy = r.y + r.height / 2 - ay;
      const go = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy, side = Math.abs(dir === 'left' || dir === 'right' ? dy : dx);
      if (go < 4 || ((dir === 'left' || dir === 'right') && side > (a.height + r.height) / 2)) continue;
      const d = go + side * (dir === 'left' || dir === 'right' ? 2 : .5); if (d < bd) { bd = d; best = b; }
    }
    if (best) mark(best);
  }

  // 스틱(여덟 방향)과 방향 버튼
  const curve = (v) => { const a = Math.abs(v || 0); return a < .15 ? 0 : Math.sign(v) * ((a - .15) / .85) ** 1.7; };
  function read(p, dpad) {
    const on = (i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > .5);
    const x = p.axes[0] || 0, y = p.axes[1] || 0, m = Math.hypot(x, y), s = m > .4 ? .4 : 9;
    return {
      left: (dpad && on(14)) || x / (m || 1) < -s, right: (dpad && on(15)) || x / (m || 1) > s, up: (dpad && on(12)) || y / (m || 1) < -s, down: (dpad && on(13)) || y / (m || 1) > s,
      lx: curve(x), ly: curve(y), rx: curve(p.axes[2]), ry: curve(p.axes[3]),
      btn: new Set(NAMES.filter((_, i) => on(i))),
    };
  }
  function hold(want) {
    for (const c of held) if (!want.has(c)) fire('keyup', c);
    for (const c of want) if (!held.has(c)) fire('keydown', c);
    held = want;
  }

  function menuInput(r, hit, t) {
    const dir = ['up', 'down', 'left', 'right'].find((d) => r[d]) || '';
    return { dir, ok: hit.has('A') || (hit.has('MENU') && !ctx.pause), back: hit.has('B') || (hit.has('MENU') && ctx.pause) };
  }

  function frame() {
    const t = performance.now(), dt = Math.min(.05, (t - last) / 1000); last = t;
    const now = [...navigator.getGamepads()].filter((p) => p && p.connected && p.buttons.length > 1);
    for (const [i, s] of pads) if (!now.some((p) => p.index === i)) {
      pads.delete(i); if (t - s.used < 60000) { tip('조이스틱 연결이 끊겼어요'); if (!menuNow()) tap('Escape'); }
    }
    if (!now.length) { if (held.size) hold(new Set()); if (cur) mark(null); ctx = null; return; }

    const m = menuNow();
    const state = now.map((p) => {
      let s = pads.get(p.index); const r = read(p, m || !s || !C.players[s.slot]?.dpad);
      if (!s) {
        let slot = 0; while ([...pads.values()].some((q) => q.slot === slot)) slot++;
        pads.set(p.index, s = { slot, prev: new Set(), block: new Set(r.btn), used: t, duty: {} });
        tip(C.hint);
      }
      return { s, r };
    });

    if (m !== ctx) { // 화면이 바뀌면 누르고 있던 버튼은 뗄 때까지 무시
      hold(new Set()); for (const { s, r } of state) s.block = new Set(r.btn);
      if (cur) mark(null); ctx = m; guard = t + 300; dirWas = 'wait';
    }
    const want = new Set(); let dir = '', ok = false, back = false, start = false;
    for (const { s, r } of state) {
      for (const b of s.block) if (!r.btn.has(b)) s.block.delete(b);
      const live = new Set([...r.btn].filter((b) => !s.block.has(b))), hit = new Set([...live].filter((b) => !s.prev.has(b)));
      s.prev = live; if (r.btn.size || r.left || r.right || r.up || r.down || r.rx || r.ry) s.used = t;
      if (!ctx || ctx.mode === 'pick') {
        const k = C.players[s.slot]; if (k) {
          for (const d of ctx ? ['left', 'right'] : ['left', 'right', 'up', 'down']) if (r[d] && k[d]) want.add(k[d]);
          if (!ctx && k.look) for (const [d, v] of [['left', -r.rx], ['right', r.rx], ['up', -r.ry], ['down', r.ry]]) {
            // 기울인 만큼만 키를 눌렀다 뗐다 해서 속도를 조절
            if (v <= 0 || !k.look[d]) { s.duty[d] = 0; continue; } s.duty[d] = (s.duty[d] || 0) + Math.min(1, v); if (s.duty[d] >= 1) { s.duty[d] -= 1; want.add(k.look[d]); }
          }
          for (const b of live) if (k.btn && k.btn[b] && !(ctx && b !== 'A')) want.add(k.btn[b]);
        }
        if (ctx) back ||= hit.has('B'); else {
          start ||= hit.has('MENU');
          if (C.aim && s.slot === 0) C.aim({ lx: r.lx, ly: r.ly, rx: r.rx, ry: r.ry, btn: live }, dt);
          if (C.center && mouseMoved && s.used === t) { mouseMoved = false; dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth * C.center[0], clientY: innerHeight * C.center[1] })); }
        }
      } else { const q = menuInput(r, hit, t); dir ||= q.dir; ok ||= q.ok; back ||= q.back; }
    }
    hold(want);
    if (!ctx) { if (start) tap('Escape'); return; }
    if (ctx.mode === 'pick') { if (back) tap('Escape'); return; }

    // 메뉴
    const nav = ctx.mode !== 'arrows';
    if (nav && (!cur || !cur.isConnected || !seen(cur))) { const l = items(); mark((ctx.def && l.find((b) => b.matches(ctx.def))) || l[0]); }
    let go = ''; if (!dir) dirWas = ''; else if (dirWas !== 'wait') {
      if (dir !== dirWas) { go = dir; dirAt = t + 380; } else if (t > dirAt) { go = dir; dirAt = t + 150; } dirWas = dir;
    }
    if (t < guard) return;
    if (go) { if (nav) { if (cur) move(go); } else tap('Arrow' + go[0].toUpperCase() + go.slice(1)); }
    else if (ok) { if (nav) cur?.click(); else tap('Enter'); }
    else if (back) tap('Escape');
  }
  addEventListener('mousemove', (e) => { if (e.isTrusted) mouseMoved = true; });
  addEventListener('blur', () => { held = new Set(); });
  setInterval(frame, 16); // 화면이 무거워져도 짧게 누른 버튼을 놓치지 않게 따로 확인
})();
