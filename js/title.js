/* 시작 화면 배경: 낮 경기장. 관중이 카드 섹션으로 게임 이름을 만들고, 시작하면 공이 골대로 날아간다.
 * Title.scene(canvas, { c1, fg, flags, words, wait }) → { kick(끝나면) }. 캔버스가 화면에서 사라지면 저절로 멈춘다 */
(function (root) {
  'use strict';
  const { min, max, abs, sin, cos, PI, floor, round, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  const CROWD = ['#d8dfe0', '#b9c4c6', '#8fa0a6', '#5f7178', '#c99a7a', '#a87655', '#e3c15a', '#c4574b', '#4d79ab', '#6f9a6b'];
  const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => round(k < 0 ? v * (1 + k) : v + (255 - v) * k)).join()})`; };
  // 축구공의 검은 오각형 12개가 있는 방향 (정이십면체의 꼭짓점)
  const G = (1 + Math.sqrt(5)) / 2, L = hypot(1, G), DIRS = []; for (const a of [1, -1]) for (const b of [G, -G]) DIRS.push([0, a / L, b / L], [a / L, b / L, 0], [b / L, 0, a / L]);

  function scene(cv, o) {
    const g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
    const pal = CROWD.concat([-.1, -.05, 0, .04, .08].map(k => tone(o.c1, k)), [-.08, -.04, 0, .05, .1].map(k => tone(o.fg, k))), A = CROWD.length, B = A + 5;
    let W, H, c, cols, rows, cur, nxt, at, rnd, hz, menu = o.wait ? 0 : 1, moved = -1e9, shot = null, strip, stripW, last = 0;
    const line = m => m ? (W > 760 ? clamp(H * .4, 210, 400) : clamp(H * .33, 190, 300)) : H * .66; // 관중석이 끝나는 높이
    const goal = () => { const w = clamp(W * .32, 170, 400); return { w, h: w * .34 }; }, sky = m => m ? 58 : clamp(H * .08, 44, 84);
    const bow = x => ((x - W / 2) / (W / 2)) ** 2 * min(46, W * .05); // 가장자리로 갈수록 관중석이 높아 보이게
    /** 카드 섹션 무늬: 글자가 들어갈 가장 큰 크기를 한 줄과 두 줄 중에서 고른다 */
    function pattern(m) {
      const out = new Uint8Array(cols * rows), bottom = m ? 3 : Math.ceil(goal().h / c) + 1, top = floor((line(m) - sky(m) - 22) / c), h = top - bottom - 3, w = min(cols - 4, floor(1120 / c));
      const q = document.createElement('canvas'); q.width = cols; q.height = rows; const x = q.getContext('2d', { willReadFrequently: true }); let best = null;
      for (const l of [['MATH SOCCER'], ['MATH', 'SOCCER']]) { x.font = '900 100px "Arial Black",Roboto,"Helvetica Neue",Arial,sans-serif'; const s = min(w / max(...l.map(t => x.measureText(t).width)) * 100, h / l.length / .8); if (!best || s > best.s * 1.05) best = { l, s }; }
      x.font = `900 ${best.s}px "Arial Black",Roboto,"Helvetica Neue",Arial,sans-serif`; x.textAlign = 'center'; const step = best.s * .8, all = step * (best.l.length - 1) + best.s * .72, y0 = rows - bottom - 1.5 - (h - all) / 2 - all + best.s * .72;
      const wide = max(...best.l.map(t => x.measureText(t).width)) / 2 + 4; best.l.forEach((t, i) => x.fillText(t, cols / 2, y0 + i * step)); const d = x.getImageData(0, 0, cols, rows).data, hi = min(top - 1, rows - y0 + best.s * .72 + 4), lo = max(bottom, rows - y0 - all + best.s * .72 - 5);
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const i = r * cols + k, R = rows - 1 - r, on = d[(r * cols + k) * 4 + 3] > 110, card = R >= lo && R <= hi && abs(k - cols / 2) < wide; // R: 아래에서부터 센 줄
        out[i] = on ? B + floor(rnd[i] * 5) : card ? A + floor(rnd[i] * 5) : floor(rnd[i] * A);
      }
      return out;
    }
    /** 카드를 뒤집어 새 무늬로 바꾼다. (cx, cy)에서부터 퍼져 나간다 */
    function flip(m, now, cx, cy, speed) { for (let i = 0; i < cur.length; i++) if (now - at[i] > 260) cur[i] = nxt[i]; nxt = pattern(m); for (let i = 0; i < at.length; i++) at[i] = cur[i] === nxt[i] ? -1e9 : now + hypot(i % cols - cx, floor(i / cols) - cy) * speed + rnd[i] * 90; }
    function size(now) {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || w === W && abs(h - H) < 120 && cur) return; const first = !cur; W = w; H = h; const d = min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      c = clamp(W / 150, 4.4, 9); cols = Math.ceil(W / c); rows = Math.ceil((H * .66 + 60) / c); const n = cols * rows; rnd = Float32Array.from({ length: n }, Math.random); at = new Float64Array(n).fill(-1e9); cur = new Uint8Array(n).map((_, i) => floor(rnd[i] * A)); nxt = cur.slice();
      if (first && !still) flip(menu, now, 0, rows, 7); else cur = nxt = pattern(menu); hz = line(menu); cv.parentNode.style.setProperty('--hz', line(1) + 'px');
      strip = document.createElement('canvas'); const x = strip.getContext('2d'), f = '700 30px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', t = o.words.join('      ') + '      '; x.font = f; stripW = Math.ceil(x.measureText(t).width); strip.width = stripW; strip.height = 44; x.font = f; x.fillStyle = '#ffe27a'; x.textBaseline = 'middle'; x.fillText(t, 0, 23); stripW /= 2;
    }
    function ball(x, y, r, spin) {
      const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(.7, '#eef1f2'); gr.addColorStop(1, '#b4bfc2');
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = gr; g.fill(); g.clip(); g.fillStyle = '#17211c'; g.strokeStyle = '#8b979b'; g.lineWidth = max(1, r * .035);
      const a = .5, b = spin, turn = ([p, q, s]) => { const q1 = q * cos(b) - s * sin(b), s1 = q * sin(b) + s * cos(b); return [p * cos(a) + s1 * sin(a), q1, s1 * cos(a) - p * sin(a)]; }, D = DIRS.map(turn);
      D.forEach((v, i) => D.forEach((u, j) => { if (j > i && v[2] > -.3 && u[2] > -.3 && v[0] * u[0] + v[1] * u[1] + v[2] * u[2] > .4) { g.beginPath(); g.moveTo(x + v[0] * r, y + v[1] * r); g.lineTo(x + u[0] * r, y + u[1] * r); g.stroke(); } }));
      D.forEach((v, i) => {
        if (v[2] < -.15) return; const near = D.filter((u, j) => j !== i && v[0] * u[0] + v[1] * u[1] + v[2] * u[2] > .4), pts = near.map(u => { const p = [0, 1, 2].map(k => v[k] + (u[k] - v[k]) * .34), l = hypot(...p); return [x + p[0] / l * r, y + p[1] / l * r]; }), mx = x + v[0] * r, my = y + v[1] * r;
        pts.sort((p, q) => Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(q[1] - my, q[0] - mx)); g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.fill();
      }); g.restore();
    }
    function draw(now) {
      const k = clamp((now - moved) / 650, 0, 1), m = menu ? (moved > 0 ? ease(k) : 1) : 0, mix = (a, b) => a + (b - a) * m; hz = mix(line(0), line(1)); const top = mix(sky(0), sky(1)), T = now - t0;
      let q = g.createLinearGradient(0, 0, 0, top + 60); q.addColorStop(0, '#4fa9e6'); q.addColorStop(1, '#c4e6fa'); g.fillStyle = q; g.fillRect(0, 0, W, top + 60);
      // 관중석
      g.fillStyle = '#3c4b50'; g.beginPath(); g.moveTo(0, top); g.quadraticCurveTo(W / 2, top + 36, W, top); g.lineTo(W, hz); g.lineTo(0, hz); g.fill();
      const wave = still ? -99 : (T / 1000 % 9 - 1) * cols / 3.2, edge = x => top + 18 - 18 * ((x - W / 2) / (W / 2)) ** 2 + 12;
      for (let x = 0; x < cols; x++) {
        const lift = max(0, 1 - abs(x - wave) / 7) * c * 1.1, px = x * c, up = bow(px), e = edge(px);
        for (let r = rows - 1; r >= 0; r--) {
          const i = r * cols + x, y = hz - (rows - r) * c - up - lift; if (y > hz) continue; if (y < e) break; let id = nxt[i], s = 1; const p = (now - at[i]) / 260;
          if (p < 1) { s = p < 0 ? 1 : abs(cos(PI * p)); if (p < .5) id = cur[i]; }
          g.fillStyle = pal[id]; if (id < A) { g.fillRect(px + c * .14, y + c * .1, c * .72, c * .74); } else g.fillRect(px + .4, y + c * .5 * (1 - s) + .4, c - .8, (c - .8) * s);
        }
      }
      // 가장자리 줄은 난간으로 덮는다
      g.fillStyle = '#3c4b50'; g.beginPath(); g.moveTo(0, hz - bow(0)); for (let x = 0; x <= W; x += 20) g.lineTo(x, hz - bow(x)); g.lineTo(W, hz - bow(W)); g.lineTo(W, hz); g.lineTo(0, hz); g.fill();
      q = g.createLinearGradient(0, top, 0, top + 80); q.addColorStop(0, 'rgba(12,24,30,.6)'); q.addColorStop(1, 'rgba(12,24,30,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, top); g.quadraticCurveTo(W / 2, top + 36, W, top); g.lineTo(W, top + 80); g.lineTo(0, top + 80); g.fill();
      // 지붕과 리그 팀 깃발
      g.strokeStyle = '#f4f7f8'; g.lineWidth = 9; g.beginPath(); g.moveTo(-5, top); g.quadraticCurveTo(W / 2, top + 36, W + 5, top); g.stroke(); g.strokeStyle = '#a9b8bd'; g.lineWidth = 2; g.beginPath(); g.moveTo(-5, top + 5); g.quadraticCurveTo(W / 2, top + 41, W + 5, top + 5); g.stroke();
      g.globalAlpha = 1 - m; const nf = m === 1 ? 0 : W > 760 ? o.flags.length : 7; // 메뉴에서는 이름과 돈이 놓일 자리라 깃발을 내린다
      for (let i = 0; i < nf; i++) {
        const u = (i + .5) / nf, x = u * W, y = top + 72 * u * (1 - u) - 4, [a, b] = o.flags[i]; g.strokeStyle = '#6d7d83'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 30); g.stroke();
        const s = n => still ? 0 : sin(T / 260 + i * 1.3 - n) * 1.8; [[a, 0, 8], [b, 8, 14]].forEach(([col, y1, y2]) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - 30 + y1); g.lineTo(x + 11, y - 30 + y1 + s(1)); g.lineTo(x + 22, y - 30 + y1 + s(2)); g.lineTo(x + 22, y - 30 + y2 + s(2)); g.lineTo(x + 11, y - 30 + y2 + s(1)); g.lineTo(x, y - 30 + y2); g.fill(); });
      }
      g.globalAlpha = 1;
      // 잔디: 아래로 갈수록 넓어지는 줄무늬
      const bh = 28, gy = hz + bh, D = H - gy; for (let i = 0, y = 0; y < 1; i++) { const n = min(1, y + .07 + y * .34); g.fillStyle = i % 2 ? '#3fa35c' : '#379653'; g.fillRect(0, gy + y * D, W, (n - y) * D + 1); y = n; }
      const { w: gw, h: gh } = goal(), cx = W / 2; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, gy + 8); g.lineTo(W, gy + 8); g.moveTo(cx - gw * .85, gy + 8); g.lineTo(cx - gw * 1.25, gy + D * .36); g.lineTo(cx + gw * 1.25, gy + D * .36); g.lineTo(cx + gw * .85, gy + 8); g.stroke();
      // 전광판: 수학 문제와 한자가 흘러간다
      g.fillStyle = '#16211c'; g.fillRect(0, hz, W, bh); g.fillStyle = '#eef3f0'; g.fillRect(0, hz - 3, W, 3); const off = still ? 0 : T / 28 % stripW; for (let x = -off; x < W; x += stripW) g.drawImage(strip, x, hz + 3, stripW, 22);
      // 골대
      const by = gy + 8, hit = shot ? clamp((now - shot.t - 480) / 420, 0, 1) : 0, tx = cx + gw * .3, ty = by - gh * .62;
      if (m < 1) {
        g.save(); g.globalAlpha = 1 - m; const bump = hit > 0 && hit < 1 ? sin(hit * PI) * 13 : 0, P = (x, y) => { const f = bump * max(0, 1 - hypot(x - tx, y - ty) / (gh * .7)); return [x + f * .5, y - f]; };
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; const s = gh / 9; for (let x = cx - gw / 2; x <= cx + gw / 2 + 1; x += s) { g.beginPath(); for (let y = by - gh; y <= by + 1; y += s) g.lineTo(...P(x, y)); g.stroke(); } for (let y = by - gh; y <= by + 1; y += s) { g.beginPath(); for (let x = cx - gw / 2; x <= cx + gw / 2 + 1; x += s) g.lineTo(...P(x, y)); g.stroke(); }
        g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - gw / 2, by); g.lineTo(cx - gw / 2, by - gh); g.lineTo(cx + gw / 2, by - gh); g.lineTo(cx + gw / 2, by); g.stroke();
        const r0 = clamp(W * .05, 30, 46), y0 = min(gy + D * .44, H - max(H * .06, 24) - 84 - r0), p = shot ? clamp((now - shot.t) / 480, 0, 1) : 0, drop = hit * hit * (by - ty - r0 * .34), x = cx + (tx - cx) * p, y = y0 + (ty - y0) * p - sin(PI * p) * 46 + drop, r = r0 * (1 - .66 * p), sy = y0 + r0 + (by - y0 - r0) * p;
        g.fillStyle = `rgba(10,50,25,${.35 - .2 * p})`; g.beginPath(); g.ellipse(x, sy, r * .95, r * .22, 0, 0, 7); g.fill(); ball(x, y, r, .35 - p * 11); g.restore();
      }
    }
    function tick(now) {
      if (!cv.isConnected) return; requestAnimationFrame(tick); if (document.hidden || now - last < 30) return; last = now; size(now); if (!cur) return;
      if (shot && !shot.done && now - shot.t > (still ? 0 : 520)) { shot.done = true; menu = 1; moved = still ? -1e9 : now; if (still) cur = nxt = pattern(1); else flip(1, now, cols / 2, rows, 6); shot.fn(); }
      draw(now);
    }
    requestAnimationFrame(tick);
    return { kick(fn) { if (!shot) shot = { t: performance.now(), fn }; } };
  }
  root.Title = { scene };
})(window);
