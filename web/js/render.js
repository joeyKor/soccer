/* 2D 경기장 그리기. 엔진 상태를 읽기만 하고 바꾸지 않는다. */
(function () {
  'use strict';
  const W = 105, H = 68, PAD = 4;
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]) * (v - y[i]), 0)); };
  const textOn = c => { const [r, g, b] = rgb(c); return r * .299 + g * .587 + b * .114 > 150 ? '#13231b' : '#ffffff'; };
  /** 두 팀 유니폼 색이 헷갈리지 않게 고른다 */
  function kits(h, a) {
    const pick = (list, avoid) => list.find(c => avoid.every(o => dist(c, o) > 150)) || list[list.length - 1];
    const away = pick([a.c1, a.c2, '#ffffff', '#1b1b1b'], [h.c1]);
    const gk = ['#ff8a1f', '#b05cff', '#19d3c5', '#ffe600'];
    const g0 = pick(gk, [h.c1, away]), g1 = pick(gk.filter(c => c !== g0), [h.c1, away]);
    return [{ c: h.c1, gk: g0 }, { c: away, gk: g1 }];
  }
  /* 필살기 효과: 종류마다 색이 다르다. 경기 배속과 상관없이 SHOW 밀리초 동안 보인다 */
  const GLOW = { save: '#58d6ff', wall: '#7fb2ff', pass: '#d9a0ff', power: '#ff8a3d', dribble: '#ffd23d', header: '#ff7ab8', engine: '#7dffa8' }, SHOW = 1700;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function View(canvas, kit) {
    const ctx = canvas.getContext('2d'); let bg = null, k = 1, seen = -1, shows = []; const trail = new Map();
    const ring = (x, y, r, c, w, al) => { ctx.globalAlpha = Math.max(0, al); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; };
    /** 선수 뒤에 까는 빛: 달리는 선수의 잔상, 발동 순간의 빛줄기와 퍼지는 고리 */
    function under(M, dots, R, now) {
      if (seen < 0) seen = M.events.length; // 이어서 보는 경기의 지난 필살기는 다시 보여주지 않는다
      for (; seen < M.events.length; seen++) { const e = M.events[seen]; if (e.type === 'skill') shows.push({ id: e.id, side: e.side, k: e.k, n: e.n, t: now }); }
      shows = shows.filter(q => now - q.t < SHOW);
      for (const [a, x, y] of dots) { // 잔상
        if (!(a.hot > 0 || a.wall > 0)) { trail.delete(a); continue; }
        const l = trail.get(a) || []; if (!l.length || Math.hypot(l[0][0] - x, l[0][1] - y) > .7) l.unshift([x, y]); l.length = Math.min(l.length, 9); trail.set(a, l);
        ctx.fillStyle = GLOW[a.p.sp && a.p.sp.k] || GLOW.dribble; l.forEach(([u, v], j) => { ctx.globalAlpha = .42 * (1 - j / 9); ctx.beginPath(); ctx.arc(u, v, R * (1 - j * .07), 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
      }
      for (const q of shows) {
        const u = still ? .35 : (now - q.t) / SHOW, c = GLOW[q.k] || GLOW.dribble, d = dots.find(([a]) => a.p.id === q.id && a.side === q.side); if (!d) continue; const [, x, y] = d;
        if (q.k === 'engine') for (const [a, m, n] of dots) if (a.side === q.side) ring(m, n, R + .5 + (u * 2 % 1) * 2.6, c, .6, 1 - u); // 팀 모두가 빛난다
        ctx.save(); ctx.translate(x, y); ctx.globalAlpha = (1 - u) * .85; ctx.fillStyle = c; ctx.rotate(u * 1.4); // 빛줄기
        for (let i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); const r = R + 1 + Math.min(1, u * 4) * (i % 2 ? 4.5 : 6.5); ctx.beginPath(); ctx.moveTo(R * .6, -.55); ctx.lineTo(r, 0); ctx.lineTo(R * .6, .55); ctx.fill(); }
        ctx.restore(); ctx.globalAlpha = (1 - u) * .5; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, R + 1.8, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        ring(x, y, R + 1 + u * 9, c, .8 * (1 - u) + .15, 1 - u); if (u > .15) ring(x, y, R + 1 + (u - .15) * 9, '#ffffff', .35, .8 - u);
      }
    }
    /** 선수 위에 쓰는 필살기 이름 */
    function over(dots, R, now) {
      const f = Math.max(2.7, 13 / ((canvas.clientWidth || 800) / (W + PAD * 2)));
      for (const q of shows) {
        const u = (now - q.t) / SHOW, d = dots.find(([a]) => a.p.id === q.id && a.side === q.side); if (!d) continue;
        ctx.font = `800 ${f}px "Malgun Gothic",sans-serif`; const w = ctx.measureText(q.n).width / 2 + f * .5, x = Math.min(Math.max(d[1], w - PAD + .3), W + PAD - w - .3), up = d[2] - R - 2 - f, y = (up < f * .7 - PAD ? d[2] + R + 2.6 + f : up) - (still ? 0 : Math.min(1, u * 5) * .8);
        ctx.globalAlpha = u > .8 ? (1 - u) * 5 : 1; ctx.fillStyle = 'rgba(16,26,20,.88)'; ctx.fillRect(x - w, y - f * .75, w * 2, f * 1.5); ctx.fillStyle = GLOW[q.k] || GLOW.dribble; ctx.fillRect(x - w, y + f * .75 - .35, w * 2, .35); ctx.fillText(q.n, x, y); ctx.globalAlpha = 1;
      }
    }
    function size() {
      const w = canvas.clientWidth || 800, d = Math.min(window.devicePixelRatio || 1, 2), pw = Math.round(w * d), ph = Math.round(w * (H + PAD * 2) / (W + PAD * 2) * d);
      if (canvas.width === pw && canvas.height === ph && bg) return;
      canvas.width = pw; canvas.height = ph; k = pw / (W + PAD * 2);
      bg = document.createElement('canvas'); bg.width = pw; bg.height = ph; const c = bg.getContext('2d');
      c.fillStyle = '#26794a'; c.fillRect(0, 0, pw, ph); c.scale(k, k); c.translate(PAD, PAD);
      for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#2f8f55' : '#2a854e'; c.fillRect(i * W / 14, 0, W / 14 + .05, H); }
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = .22; c.strokeRect(0, 0, W, H);
      c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 9.15, 0, 7); c.stroke();
      c.fillStyle = '#fff'; for (const x of [W / 2, 11, W - 11]) { c.beginPath(); c.arc(x, H / 2, .35, 0, 7); c.fill(); }
      for (const s of [0, 1]) {
        c.save(); if (s) { c.translate(W, 0); c.scale(-1, 1); }
        c.strokeRect(0, H / 2 - 20.16, 16.5, 40.32); c.strokeRect(0, H / 2 - 9.16, 5.5, 18.32);
        c.beginPath(); c.arc(11, H / 2, 9.15, -.925, .925); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-2, H / 2 - 3.66, 2, 7.32); c.strokeRect(-2, H / 2 - 3.66, 2, 7.32);
        for (const y of [0, H]) { c.beginPath(); c.arc(0, y, 1, y ? -1.571 : 0, y ? 0 : 1.571); c.stroke(); } c.restore();
      }
    }
    /** prev: 직전 틱 좌표, t: 두 틱 사이 비율(0~1) */
    this.draw = function (M, prev, t, names, mine) { // mine: 체력 막대를 보여줄 내 팀
      size(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0); ctx.setTransform(k, 0, 0, k, PAD * k, PAD * k);
      const L = (a, b) => Math.abs(b - a) > 5 ? b : a + (b - a) * t, R = canvas.clientWidth < 560 ? 2 : 1.55;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const owner = M.ball.owner; let i = 0; const dots = [];
      for (const s of M.sides) for (const a of s.pl) { const p = prev ? prev[i] : a; i++; if (!a.sent) dots.push([a, L(p.x, a.x), L(p.y, a.y), M.slotOf(a).role === 'GK']); }
      const now = performance.now(); under(M, dots, R, now);
      for (const [, x, y] of dots) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + .3, y + R * .75, R * .95, R * .5, 0, 0, 7); ctx.fill(); }
      for (const [a, x, y, gk] of dots) {
        const c = gk ? kit[a.side].gk : kit[a.side].c;
        const sp = M.sides[a.side].sp[a.p.id], live = a.hot > 0 || a.wall > 0;
        if (live || sp && sp.arm) { // 필살기: 준비 중이면 얇은 금색 점선, 발동 중이면 퍼지는 금색 빛
          const w = (M.tick % 24) / 24; ctx.strokeStyle = GLOW[a.p.sp.k] || '#ffd23d';
          if (live) { ctx.fillStyle = 'rgba(255,210,61,.35)'; ctx.beginPath(); ctx.arc(x, y, R + 1.3, 0, 7); ctx.fill(); ctx.globalAlpha = 1 - w; ctx.lineWidth = .5; ctx.beginPath(); ctx.arc(x, y, R + .8 + w * 3, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
          else { ctx.lineWidth = .4; ctx.setLineDash([.9, .7]); ctx.beginPath(); ctx.arc(x, y, R + 1.1, w * 2, w * 2 + 6.3); ctx.stroke(); ctx.setLineDash([]); }
        }
        if (a === owner) { ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = .45; ctx.beginPath(); ctx.arc(x, y, R + .55, 0, 7); ctx.stroke(); }
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.strokeStyle = textOn(c) === '#ffffff' ? '#fff' : '#13231b'; ctx.lineWidth = .2; ctx.stroke();
        ctx.fillStyle = textOn(c); ctx.font = `800 ${R * 1.15}px "Malgun Gothic",sans-serif`; ctx.fillText(a.p.no, x, y + .08);
        if (a.side === mine && !gk) { // 남은 체력
          const w = R * 1.9, e = a.energy; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - w / 2 - .12, y - R - 1.05, w + .24, .74); ctx.fillStyle = e < 40 ? '#ff5a4a' : e < 62 ? '#ffc23d' : '#6ff29a'; ctx.fillRect(x - w / 2, y - R - .93, w * e / 100, .5);
        }
        if (names || a === owner) { ctx.font = '700 1.75px "Malgun Gothic",sans-serif'; ctx.lineWidth = .5; ctx.strokeStyle = 'rgba(8,35,20,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(a.p.short, x, y + R + 1.35); ctx.fillStyle = '#fff'; ctx.fillText(a.p.short, x, y + R + 1.35); }
      }
      const b = M.ball, q = prev ? prev.ball : b, bx = L(q.x, b.x), by = L(q.y, b.y), z = L(q.z, b.z), br = .72 + z * .07;
      const fl = M.shotInfo && M.shotInfo();
      if (fl) { const d = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1; for (let j = 7; j > 0; j--) { ctx.fillStyle = `rgba(255,${120 + j * 14},40,${.75 - j * .09})`; ctx.beginPath(); ctx.arc(bx - b.vx / d * j * .8, by - z * .55 - b.vy / d * j * .8, 1.25 - j * .1, 0, 7); ctx.fill(); } }
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(bx + .15 + z * .2, by + .35 + z * .1, .7, .42, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = .2; ctx.beginPath(); ctx.arc(bx, by - z * .55, br, 0, 7); ctx.fill(); ctx.stroke(); over(dots, R, now);
    };
  }
  window.FMView = { View, kits, textOn };
})();
