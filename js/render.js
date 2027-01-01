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
  function View(canvas, kit) {
    const ctx = canvas.getContext('2d'); let bg = null, k = 1;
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
      for (const [, x, y] of dots) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + .3, y + R * .75, R * .95, R * .5, 0, 0, 7); ctx.fill(); }
      for (const [a, x, y, gk] of dots) {
        const c = gk ? kit[a.side].gk : kit[a.side].c;
        const sp = M.sides[a.side].sp[a.p.id], live = a.hot > 0 || a.wall > 0;
        if (live || sp && sp.arm) { // 필살기: 준비 중이면 얇은 금색 점선, 발동 중이면 퍼지는 금색 빛
          const w = (M.tick % 24) / 24; ctx.strokeStyle = '#ffd23d';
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
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = .2; ctx.beginPath(); ctx.arc(bx, by - z * .55, br, 0, 7); ctx.fill(); ctx.stroke();
    };
  }
  window.FMView = { View, kits, textOn };
})();
