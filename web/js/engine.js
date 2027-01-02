/* 경기 엔진 (화면과 완전히 분리)
 *
 * 멀티플레이 대비 규칙: 같은 seed + 같은 명령(commands)이면 어느 컴퓨터에서나 결과가 같아야 한다.
 *  - Math.random / Date / sin / cos / exp / pow / hypot 금지 (브라우저마다 값이 다를 수 있음)
 *  - 사칙연산, Math.sqrt / abs / min / max / floor 와 아래 rng()만 사용
 *  - 교체, 전술 변경은 반드시 match.command()로 넣는다
 */
(function (root) {
  'use strict';
  const W = 105, H = 68, CY = H / 2, GOAL = 3.66, DT = 0.05;
  const HALF_TICKS = 3000, TICKS = HALF_TICKS * 2; // 1틱 = 경기 시간 0.9초
  const MAX_SUBS = 5, LEGEND_K = (root.LEGEND_TEST === undefined ? 1.15 : root.LEGEND_TEST), SEEK = .006;

  // x: 자기 골대(0) → 상대 골대(1), y: 왼쪽(0) → 오른쪽(1)
  const S = (role, x, y) => ({ role, x, y });
  /* 전술 상성 (가위바위보). 값 = [내 선택][상대 선택], 1 유리, -1 불리
   * 성향: 수비적(역습) > 공격적 > 균형 > 수비적
   * 패스와 상대 압박: 길게 > 강한 압박 > 짧게 > 약한 압박 > 길게 */
  const MENT = [[0, -1, 1], [1, 0, -1], [-1, 1, 0]], PASS = [[1, 0, -1], [0, 0, 0], [-1, 0, 1]];
  /** a 입장에서 b와의 상성 [성향, 내 패스 대 상대 압박, 내 압박 대 상대 패스] */
  const clash = (a, b) => [MENT[a.mentality][b.mentality], PASS[a.passing][b.press], -PASS[b.passing][a.press]];
  // CLASH: 상성 1점이 양 팀 능력에 주는 차이의 절반. EVEN: 상성과 상관없이 한 전술만 늘 유리하지 않게 맞추는 값 (tools/clashtest.js로 측정)
  const CLASH = root.CLASH_TEST === undefined ? .6 : root.CLASH_TEST;
  const EVEN = root.EVEN_TEST || { mentality: [.4, 0, -.9], press: [0, 0, 0], passing: [-.6, 0, 1.5] };
  /* 레전드 필살기. 한 경기에 USES번. 명령 {type:'skill', side, id}로 준비하면 알맞은 순간에 저절로 나간다
   * shot: 강한 슛을 막을 확률을 줄이는 정도, gift: 받은 동료의 슛, again: 막힌 필살기 슛이 코너킥 대신 동료에게 튕길 확률, wall/engine: 지속 시간(틱), up: 팀 능력 상승 */
  const USES = 2, SK = root.SKILL_TEST || { shot: .45, head: .42, run: .28, gift: .2, again: .5, wall: 1200, guard: 3.5, engine: 900, up: 3.2 };
  /** 선방 필살기가 필살기 슛을 확실히 막을 확률: 두 선수 몸값을 더한 것 중 골키퍼의 몫 (보통 슛은 늘 막는다) */
  const guard = (keeper, shooter) => keeper > 0 && shooter > 0 ? keeper / (keeper + shooter) : .5;
  const FORMATIONS = {
    '4-3-3': [S('GK', .03, .5), S('LB', .22, .14), S('CB', .16, .37), S('CB', .16, .63), S('RB', .22, .86), S('DM', .38, .5), S('CM', .5, .3), S('CM', .5, .7), S('LW', .74, .14), S('ST', .82, .5), S('RW', .74, .86)],
    '4-4-2': [S('GK', .03, .5), S('LB', .21, .14), S('CB', .16, .37), S('CB', .16, .63), S('RB', .21, .86), S('LW', .55, .12), S('CM', .44, .38), S('CM', .44, .62), S('RW', .55, .88), S('ST', .8, .38), S('ST', .8, .62)],
    '4-2-3-1': [S('GK', .03, .5), S('LB', .22, .14), S('CB', .16, .37), S('CB', .16, .63), S('RB', .22, .86), S('DM', .38, .36), S('CM', .4, .64), S('LW', .68, .14), S('AM', .64, .5), S('RW', .68, .86), S('ST', .82, .5)],
    '3-5-2': [S('GK', .03, .5), S('CB', .17, .25), S('CB', .15, .5), S('CB', .17, .75), S('LB', .46, .1), S('CM', .46, .33), S('DM', .38, .5), S('CM', .46, .67), S('RB', .46, .9), S('ST', .8, .38), S('ST', .8, .62)],
    '5-3-2': [S('GK', .03, .5), S('LB', .25, .1), S('CB', .15, .3), S('CB', .14, .5), S('CB', .15, .7), S('RB', .25, .9), S('CM', .46, .28), S('DM', .4, .5), S('CM', .46, .72), S('ST', .77, .38), S('ST', .8, .62)]
  };

  // 포지션이 얼마나 비슷한지 (1 = 제 포지션)
  const NEAR = {
    CB: { DM: .9, LB: .9, RB: .9 }, LB: { CB: .88, RB: .92, LW: .88 }, RB: { CB: .88, LB: .92, RW: .88 },
    DM: { CM: .97, CB: .9, AM: .9 }, CM: { DM: .97, AM: .96 }, AM: { CM: .96, LW: .93, RW: .93, ST: .93, DM: .88 },
    LW: { RW: .97, AM: .93, ST: .92, LB: .84 }, RW: { LW: .97, AM: .93, ST: .92, RB: .84 }, ST: { LW: .92, RW: .92, AM: .92 }
  };
  function fit(player, role) {
    if (player.roles.indexOf(role) >= 0) return 1;
    if (role === 'GK' || player.roles[0] === 'GK') return .35;
    let best = .78;
    for (const r of player.roles) { const v = (NEAR[role] || {})[r]; if (v && v > best) best = v; }
    return best;
  }

  /** 골을 넣을 수 있는 레전드는 최전방에 먼저 세운다 */
  const star = (p, role) => p.legend && role === 'ST' && fit(p, role) === 1 ? 1.08 : 1;
  /** 포지션에 맞춰 최고의 선발 11명 + 교체 9명을 고른다 */
  /** 남은 체력이 능력에 주는 영향: 60까지는 그대로, 그 아래로 점점 크게 줄고 30 아래는 지친 상태 */
  const ST = root.STAM_TEST || { slope: .02, use: .85 }; // use: 닳는 속도, slope: 60 아래에서 1마다 줄어드는 힘
  const drop = e => e >= 60 ? 1 : 1 - (60 - e) * ST.slope;
  const TIRED = 30, COST = 10; // 지침 기준, 필살기 한 번에 쓰는 체력
  /** 지친 채로 시작하는 선수는 경기 전체로 볼 때 이만큼 손해 */
  const fresh = (p, en) => en && en[p.id] !== undefined ? 1 - (100 - en[p.id]) * .005 : 1;
  /** en: {선수id: 남은 체력}. 있으면 지친 선수를 덜 뽑는다 */
  function autoPick(players, formation, en) {
    const slots = FORMATIONS[formation], used = {}, xi = new Array(11).fill(null);
    const pairs = [];
    slots.forEach((s, i) => players.forEach(p => pairs.push([p.ovr * fit(p, s.role) * (p.roles[0] === s.role ? 1.004 : 1) * star(p, s.role) * fresh(p, en), i, p])));
    pairs.sort((a, b) => b[0] - a[0] || a[1] - b[1] || (a[2].id < b[2].id ? -1 : 1));
    for (const [, i, p] of pairs) if (!xi[i] && !used[p.id]) { xi[i] = p.id; used[p.id] = 1; }
    // 두 자리를 바꿔 더 좋아지면 바꾼다
    const by = {}; players.forEach(p => by[p.id] = p);
    const val = (id, i) => by[id].ovr * fit(by[id], slots[i].role) * star(by[id], slots[i].role) * fresh(by[id], en);
    for (let n = 0; n < 3; n++) for (let a = 0; a < 11; a++) for (let b = a + 1; b < 11; b++)
      if (val(xi[a], b) + val(xi[b], a) > val(xi[a], a) + val(xi[b], b) + .01) { const t = xi[a]; xi[a] = xi[b]; xi[b] = t; }
    const rest = players.filter(p => !used[p.id]).sort((a, b) => b.ovr * fresh(b, en) - a.ovr * fresh(a, en) || (a.id < b.id ? -1 : 1));
    const gk = rest.find(p => p.roles[0] === 'GK');
    const bench = (gk ? [gk] : []).concat(rest.filter(p => p.roles[0] !== 'GK'), rest.filter(p => p.roles[0] === 'GK' && p !== gk)).slice(0, 9).map(p => p.id);
    return { xi, bench };
  }

  function makeRng(seed) { // mulberry32: 정수 연산만 사용
    let a = seed >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.state = () => a >>> 0;
    return f;
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const len = (x, y) => Math.sqrt(x * x + y * y);

  /**
   * setup = { seed, sides: [home, away] }
   * side  = { players:[...], formation, xi:[11 id], bench:[id], mentality:0~2, press:0~2, passing:0~2, ai:bool, energy:{id:시작 체력} (없으면 100) }
   */
  function Match(setup) {
    const rng = makeRng(setup.seed);
    const noise = () => rng() + rng() + rng() - 1.5; // -1.5 ~ 1.5, 가운데가 많음
    const M = { tick: 0, half: 1, finished: false, score: [0, 0], events: [], log: [], W, H, TICKS, HALF_TICKS };
    const queue = [];
    const sides = M.sides = setup.sides.map((s, i) => {
      const by = {}; s.players.forEach(p => by[p.id] = p);
      return {
        i, by, formation: s.formation, mentality: s.mentality, press: s.press, passing: s.passing, ai: s.ai || false, clash: [0, 0, 0], clashSum: [0, 0, 0], plus: 0, boost: 0, up: 0, auto: !!s.ai, sp: skillBook(s, i),
        bench: s.bench.slice(), off: [], start: s.energy || {}, left: {}, autoSub: false, subs: 0, aiSubAt: [3700 + i * 90, 4500 + i * 70, 5200 + i * 50],
        stats: { shots: 0, onTarget: 0, passes: 0, passOk: 0, fouls: 0, corners: 0, poss: 0, tackles: 0, saves: 0, xg: 0 },
        pl: s.xi.map((id, k) => agent(by[id], i, k))
      };
    });
    function skillBook(s, i) { // 컴퓨터 팀은 선발 레전드 중 2명만, 한 번씩 필살기를 쓴다
      const o = {}, by = {}; s.players.forEach(p => by[p.id] = p); let l = s.players.filter(p => p.sp).map(p => p.id);
      if (s.ai) { const g = makeRng((setup.seed ^ (i + 1) * 40503) >>> 0); l = s.xi.filter(id => by[id].sp).map(id => [g(), id]).sort((a, b) => a[0] - b[0]).slice(0, 2).map(q => q[1]); }
      l.forEach(id => o[id] = { left: s.ai ? 1 : USES, arm: false }); return o;
    }
    const ball = M.ball = { x: W / 2, y: CY, z: 0, vx: 0, vy: 0, owner: null, mode: 'dead', last: null };
    const pstats = M.pstats = {};
    const ps = a => pstats[a.p.id] || (pstats[a.p.id] = { side: a.side, goals: 0, assists: 0, shots: 0, saves: 0, tackles: 0, passOk: 0, yellow: 0, red: 0, r: 6.4 });
    sides.forEach(s => s.pl.forEach(ps));
    let dead = null, flight = null, prevPasser = null, kickSide = rng() < .5 ? 0 : 1;
    const firstKick = kickSide;

    function first(side, id) { const e = setup.sides[side].energy; return e && e[id] !== undefined ? e[id] : 100; }
    function agent(p, side, slot) {
      return { p, side, slot, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, energy: first(side, p.id), fit: 1, think: 0, wx: 0, wy: 0, wt: 0, run: 0, stun: 0, sent: false, hot: 0, hotV: 0, wall: 0 };
    }
    const dirOf = s => (M.half === 1) === (s === 0) ? 1 : -1;
    const fx = (s, x) => dirOf(s) === 1 ? x : W - x; // 팀 기준 ↔ 경기장 좌표
    const fy = (s, y) => dirOf(s) === 1 ? y : H - y;
    const slotOf = a => FORMATIONS[sides[a.side].formation][a.slot];
    const live = s => sides[s].pl.filter(a => !a.sent);
    const keeper = s => sides[s].pl.find(a => !a.sent && slotOf(a).role === 'GK') || live(s)[0];
    const isGK = a => a === keeper(a.side);
    /** 실제 적용 능력치: 팀 간 격차를 줄이고, 체력과 포지션 적합도를 반영 */
    function at(a, k) {
      const base = 76 + (a.p[k] - 76) * (a.p.legend ? LEGEND_K : .5) + sides[a.side].plus + (sides[a.side].boost > 0 ? sides[a.side].up : 0); // 레전드는 전성기 능력이 더 그대로 나온다
      return base * a.fit * drop(a.energy);
    }
    /* ---------- 필살기 ---------- */
    const armed = (a, k) => { const q = sides[a.side].sp[a.p.id]; return !!q && q.arm && a.p.sp.k === k; };
    function fire(a) { sides[a.side].sp[a.p.id].arm = false; const q = ps(a); q.skills = (q.skills || 0) + 1; q.r += .15; ev('skill', a.side, a, { n: a.p.sp.n, k: a.p.sp.k }); }
    function ready(T, id) {
      const q = T.sp[id], a = T.pl.find(z => z.p.id === id && !z.sent); if (!q || !a || q.arm || q.left < 1 || a.wall > 0 || a.hot > 0 || a.energy < TIRED) return false;
      q.left--; q.arm = true; a.energy = Math.max(8, a.energy - COST); const k = a.p.sp.k, v = a.p.sp.v;
      const lift = (t, up) => { T.up = T.boost > 0 ? Math.max(T.up, up) : up; T.boost = Math.max(T.boost, Math.round(t * v)); };
      if (k === 'wall') { fire(a); a.wall = Math.round(SK.wall * v); lift(SK.wall, SK.guard); }
      if (k === 'engine') { fire(a); lift(SK.engine, SK.up * v); for (const z of live(a.side)) z.energy = Math.min(100, z.energy + 30); }
      return true;
    }
    function autoSkill(T) { // 전반과 후반에 한 번씩
      for (const a of T.pl) { const q = T.sp[a.p.id]; if (q && q.left && M.tick >= (q.left === USES ? 600 : T.ai ? 1500 : 3200) + a.slot * 70) ready(T, a.p.id); }
    }
    /** 공을 잡은 선수 차례에 나가는 필살기. 나갔으면 true */
    function special(a) {
      const s = a.side, x = fx(s, a.x), gc = goalChance(a); if (isGK(a)) return false;
      const head = x > 52 && live(s).find(m => m !== a && armed(m, 'header') && fx(s, m.x) > W - 34 && len(m.x - a.x, m.y - a.y) > 4);
      if (head) { fire(head); kill(a, head, W - 7, CY + (head.y - CY) * .35, true, SK.head * head.p.sp.v); return true; }
      if (armed(a, 'power') && gc > .012) { fire(a); a.by = null; shoot(a, false, false, SK.shot * a.p.sp.v); return true; }
      if (armed(a, 'pass') && x > 26) {
        const m = live(s).filter(q => q !== a && !isGK(q) && fx(s, q.x) > x - 4).sort((p, q) => fx(s, q.x) + at(q, 'sho') * .5 - Math.abs(q.y - CY) * .5 - (fx(s, p.x) + at(p, 'sho') * .5 - Math.abs(p.y - CY) * .5) || p.slot - q.slot)[0];
        if (m) { fire(a); kill(a, m, W - 13, CY + (m.y - CY) * .6, false, SK.gift * a.p.sp.v); return true; }
      }
      if (armed(a, 'dribble') && x > 32) { fire(a); a.by = null; a.hot = Math.round(300 * a.p.sp.v); a.hotV = SK.run * a.p.sp.v; }
      if (a.hot > 0) {
        if (gc > .22 || gc > .08 && a.hot < 30) { const v = a.hotV; a.hot = 0; shoot(a, false, false, v); return true; }
        a.drX = fx(s, Math.min(x + 9, W - 6)); a.drY = clamp(a.y + clamp(CY - a.y, -5, 5), 2, H - 2); a.think = 5; return true;
      }
      return false;
    }
    /** 끊을 수 없는 패스: 받는 선수가 닿을 만한 곳 중 골문에 가까운 곳으로 */
    function kill(a, m, gx, gy, head, v) {
      const s = a.side, mx = fx(s, m.x), ex = fx(s, Math.min(Math.max(mx, Math.min(mx + 9, gx)), W - 4)), ey = m.y + clamp(gy - m.y, -7, 7), d = len(ex - a.x, ey - a.y);
      pass(a, { m, ex, ey, d, sp: clamp(11 + d * .42, 13, 25), loft: head || d > 24, sure: true, head, v }, 0);
    }
    function refit(s) { sides[s].pl.forEach(a => a.fit = fit(a.p, slotOf(a).role)); }
    function reclash() {
      sides.forEach((T, i) => { T.clash = clash(T, sides[1 - i]); });
      sides.forEach(T => { const c = T.clash; T.plus = (c[0] + c[1] + c[2]) * CLASH + EVEN.mentality[T.mentality] + EVEN.press[T.press] + EVEN.passing[T.passing]; });
    }
    refit(0); refit(1); reclash();
    function ev(type, side, a, extra) {
      const e = Object.assign({ tick: M.tick, min: minute(), type, side, id: a ? a.p.id : null }, extra || {});
      M.events.push(e); return e;
    }
    function minute() { return Math.min(M.half === 1 ? 45 : 90, Math.floor(M.tick * 90 / TICKS) + 1); }
    M.minute = minute;

    function kickoff(s) {
      for (const t of [0, 1]) for (const a of live(t)) {
        const sl = slotOf(a);
        a.tx = fx(t, Math.min(sl.x * W * .58 + 1, W / 2 - 1.5)); a.ty = fy(t, sl.y * H);
      }
      const o = live(s).filter(a => !isGK(a)).sort((a, b) => slotOf(b).x - slotOf(a).x || Math.abs(slotOf(a).y - .5) - Math.abs(slotOf(b).y - .5));
      stop('kickoff', s, W / 2, CY, 36, o[0]);
      o[0].tx = W / 2; o[0].ty = CY;
      if (o[1]) { o[1].tx = fx(s, W / 2 - 3); o[1].ty = CY + 7; }
    }
    function stop(kind, s, x, y, wait, taker) {
      ball.mode = 'dead'; ball.owner = null; ball.vx = ball.vy = 0; ball.z = 0; flight = null; prevPasser = null;
      if (!taker) {
        let bd = 1e9;
        for (const a of live(s)) { if (isGK(a) && kind !== 'goalkick') continue; const d = len(a.x - x, a.y - y); if (d < bd) { bd = d; taker = a; } }
        if (kind === 'goalkick') taker = keeper(s);
      }
      dead = { kind, s, x, y, until: M.tick + wait, max: M.tick + wait + 110, taker };
    }
    // 시작 배치
    kickoff(kickSide);
    for (const s of sides) for (const a of s.pl) { a.x = a.tx; a.y = a.ty; }

    M.command = function (c) { // {side, type:'sub'|'tactic'|'swap', tick?...}
      c = Object.assign({}, c); c.tick = Math.max(c.tick || 0, M.tick);
      queue.push(c); return c;
    };
    function apply(c) {
      const T = sides[c.side];
      if (c.type === 'skill') { if (ready(T, c.id)) M.log.push(c); return; }
      if (c.type === 'auto') { if (c.on !== undefined) T.auto = !!c.on; if (c.subs) T.autoSub = true; M.log.push(c); return; }
      if (c.type === 'tactic') {
        for (const k of ['mentality', 'press', 'passing']) if (c[k] !== undefined) T[k] = clamp(c[k] | 0, 0, 2);
        if (c.formation && FORMATIONS[c.formation] && c.formation !== T.formation) {
          T.formation = c.formation;
          const sl = FORMATIONS[c.formation], free = sl.map((_, i) => i), left = T.pl.slice();
          // 뛰고 있는 선수들을 새 포메이션에 가장 잘 맞게 배치
          while (left.length) {
            let b = -1, bi = 0, bj = 0;
            left.forEach((a, i) => free.forEach((f, j) => { const v = fit(a.p, sl[f].role) * (a.p.roles[0] === sl[f].role ? 1.02 : 1) * (a.p.roles[0] === 'GK' ? 2 : 1); if (v > b) { b = v; bi = i; bj = j; } }));
            left[bi].slot = free[bj]; left.splice(bi, 1); free.splice(bj, 1);
          }
        }
        ev('tactic', c.side, null, { auto: !!c.auto, mentality: T.mentality });
      } else if (c.type === 'sub') {
        const a = T.pl.find(q => q.p.id === c.out && !q.sent), k = T.bench.indexOf(c.in);
        if (!a || k < 0 || T.subs >= MAX_SUBS) return; a.hot = a.wall = 0;
        const out = a.p; T.bench.splice(k, 1); T.off.push(out.id); T.subs++; T.left[out.id] = a.energy;
        a.p = T.by[c.in]; a.energy = first(c.side, c.in); a.stun = 0; ps(a);
        ev('sub', c.side, a, { out: out.id });
      } else if (c.type === 'lineup') { // 포메이션 + 자리 + 교체를 한 번에: xi[자리번호] = 선수 id
        const now = {}; T.pl.forEach(q => now[q.p.id] = q);
        const xi = c.xi, uniq = {}; xi.forEach(id => uniq[id] = 1);
        const ins = xi.filter(id => !now[id]), outs = T.pl.filter(q => !uniq[q.p.id]);
        if (xi.length !== 11 || Object.keys(uniq).length !== 11 || !FORMATIONS[c.formation]) return;
        if (outs.some(q => q.sent) || ins.some(id => T.bench.indexOf(id) < 0) || T.subs + ins.length > MAX_SUBS) return;
        T.formation = c.formation;
        ins.forEach((id, i) => {
          const q = outs[i], out = q.p.id; T.bench.splice(T.bench.indexOf(id), 1); T.off.push(out); T.subs++; T.left[out] = q.energy;
          q.p = T.by[id]; q.energy = first(c.side, id); q.stun = q.hot = q.wall = 0; now[id] = q; ps(q); ev('sub', c.side, q, { out });
        });
        xi.forEach((id, i) => now[id].slot = i);
        for (const k of ['mentality', 'press', 'passing']) if (c[k] !== undefined) T[k] = clamp(c[k] | 0, 0, 2);
      } else if (c.type === 'swap') {
        const a = T.pl.find(q => q.p.id === c.a), b = T.pl.find(q => q.p.id === c.b);
        if (a && b) { const t = a.slot; a.slot = b.slot; b.slot = t; }
      }
      refit(c.side); reclash(); M.log.push(c);
    }
    function aiCoach(T) {
      if (T.aiSubAt.length && M.tick >= T.aiSubAt[0]) {
        T.aiSubAt.shift();
        const tired = T.pl.filter(a => !a.sent && !isGK(a)).sort((a, b) => a.energy - b.energy || a.slot - b.slot).slice(0, 4);
        let done = 0;
        for (const a of tired) {
          if (done >= 2 || T.subs >= MAX_SUBS) break;
          const role = slotOf(a).role;
          let best = null, bv = a.p.ovr * a.fit * drop(Math.max(0, a.energy - 12)) * .97;
          for (const id of T.bench) { const p = T.by[id]; if (p.roles[0] === 'GK') continue; const v = p.ovr * fit(p, role) * drop(first(T.i, id) - 12); if (v > bv) { bv = v; best = id; } }
          if (best) { apply({ type: 'sub', side: T.i, out: a.p.id, in: best, tick: M.tick, auto: true }); done++; }
        }
      }
      if (M.tick === 4600 && T.ai === true) {
        const d = M.score[T.i] - M.score[1 - T.i], m = d < 0 ? 2 : d > 1 ? 0 : T.mentality;
        if (m !== T.mentality) apply({ type: 'tactic', side: T.i, mentality: m, tick: M.tick, auto: true });
      }
    }

    /* ---------- 위치 잡기 ---------- */
    function offsideLine(s) { // 공격팀 s 기준 최종 수비 라인 (팀 기준 x)
      let a = 0, b = 0;
      for (const o of live(1 - s)) { const x = fx(s, o.x); if (x > a) { b = a; a = x; } else if (x > b) b = x; }
      return Math.max(b, W / 2, fx(s, ball.x));
    }
    function position() {
      const poss = ball.owner ? ball.owner.side : flight ? flight.side : ball.last ? ball.last.side : 0;
      for (const s of [0, 1]) {
        const T = sides[s], att = poss === s, bx = fx(s, ball.x), by = fy(s, ball.y), ment = (T.mentality - 1);
        const line = att ? offsideLine(s) : 0, team = live(s), opp = live(1 - s);
        for (const a of team) {
          const sl = slotOf(a), wing = sl.role === 'LW' || sl.role === 'RW';
          if (isGK(a)) {
            const gx = clamp(1.2 + (bx - 20) * .1, 1, 9), far = Math.max(bx, 1);
            a.tx = fx(s, gx); a.ty = fy(s, CY + (by - CY) * clamp(gx / far + .12, .12, .75) * .8);
            if (ball.mode === 'loose' && bx < 14 && Math.abs(by - CY) < 14) { a.tx = ball.x; a.ty = ball.y; }
            continue;
          }
          if (--a.wt <= 0) {
            a.wt = 25 + Math.floor(rng() * 30); a.wx = (rng() - .5) * 7; a.wy = (rng() - .5) * 8;
            a.run = att && sl.x > .42 && rng() < .26 + ment * .1 + (sl.x > .6 ? .16 : 0) + (a.p.legend && a.p.sho > 84 ? .2 : 0) ? 1 : 0;
          }
          let x = sl.x * W * .55 + bx * .45 + ment * (sl.x > .3 ? 5 : 3) + (att ? 5 : -4) + a.wx * (att ? 1 : .35);
          const nar = att ? .78 : .62;
          let y = sl.y * H * nar + by * (1 - nar) + a.wy * (att ? 1 : .35);
          if (att) {
            if (bx > 48 && armed(a, 'header')) { a.run = 1; y += (CY - y) * .7; }
            if (bx > 50 && armed(a, 'power')) { x = Math.max(x, W - 26); y += (CY - y) * .7; }
            if (a.run) { x = Math.max(x, line + 3); y += (CY - y) * (wing ? .6 : .3); }
            // 공이 상대 진영에 있으면 측면 공격수와 공격형 미드필더가 골문 쪽으로 파고든다
            if (bx > 62 && (wing || sl.role === 'AM')) { const far = (by - CY) * (sl.y - .5) < 0; y += (CY + (sl.y - .5) * 20 - y) * (far ? .8 : .45); x = Math.max(x, bx - (far ? 2 : 6)); }
            x = Math.min(x, flight ? W - 4 : line - .4, W - 5);
          } else {
            x = Math.max(x, 7);
            // 근처 상대 선수를 골대 쪽에서 막는다
            let o = null, od = 11;
            for (const q of opp) { const d = len(fx(s, q.x) - x, fy(s, q.y) - y); if (d < od) { od = d; o = q; } }
            if (o && sl.x < .6) { x += (fx(s, o.x) - 1.8 - x) * .6; y += (fy(s, o.y) + (CY - fy(s, o.y)) * .08 - y) * .6; }
          }
          a.tx = fx(s, clamp(x, 2, W - 2)); a.ty = fy(s, clamp(y, 2, H - 2));
        }
        if (ball.mode === 'dead') continue;
        const near = team.filter(a => !isGK(a) && a.stun <= 0).sort((a, b) => len(a.x - ball.x, a.y - ball.y) - len(b.x - ball.x, b.y - ball.y) || a.slot - b.slot);
        if (ball.mode === 'loose') { for (const a of near.slice(0, 2)) { a.tx = ball.x + ball.vx * .3; a.ty = ball.y + ball.vy * .3; } }
        else if (!att && ball.owner) { // 압박
          const n = T.press === 2 ? 3 : T.press === 1 ? 2 : 1, zone = [50, 72, 105][T.press];
          near.slice(0, n).forEach((a, i) => {
            if (i > 0 && (bx > zone || len(a.x - ball.x, a.y - ball.y) > 9 + T.press * 5)) return;
            if (i === 0 && bx > zone + 22) return;
            const lead = .25; a.tx = ball.x + ball.owner.vx * lead - dirOf(s) * (i ? 1.5 : .3); a.ty = ball.y + ball.owner.vy * lead + (i === 2 ? 1.5 : 0);
          });
        }
        if (!att && ball.owner && bx < 70) for (const a of team) if (a.wall > 0) { a.tx = ball.x + ball.owner.vx * .25 - dirOf(s) * .3; a.ty = ball.y + ball.owner.vy * .25; }
        if (flight && flight.kind === 'pass') {
          if (flight.side === s && !flight.to.sent) { flight.to.tx = flight.ex; flight.to.ty = flight.ey; }
          else if (flight.side !== s && near[0]) {
            let c = null, cd = 1e9; for (const a of team) { if (isGK(a) && bx > 22) continue; const d = len(a.x - flight.ex, a.y - flight.ey); if (d < cd) { cd = d; c = a; } }
            if (c && cd < 14) { c.tx = flight.ex; c.ty = flight.ey; }
          }
        }
      }
    }
    function corner(s, x, y) { // 코너킥 때 양 팀 배치
      const atk = live(s).filter(a => !isGK(a) && a !== dead.taker).sort((a, b) => slotOf(b).x - slotOf(a).x || a.slot - b.slot);
      atk.forEach((a, i) => { if (i < 6) { a.tx = fx(s, W - 6 - (i % 3) * 3.5); a.ty = CY - 9 + i * 3.6; } else { a.tx = fx(s, W - 32 - (i - 6) * 9); a.ty = CY - 12 + (i - 6) * 12; } });
      live(1 - s).filter(a => !isGK(a)).sort((a, b) => a.slot - b.slot).forEach((a, i) => { a.tx = fx(s, W - (i < 8 ? 4.5 + (i % 3) * 3.5 : 26)); a.ty = CY - 10 + (i % 8) * 2.9; });
      const g = keeper(1 - s); g.tx = fx(s, W - 1); g.ty = CY;
    }

    function move() {
      for (const s of [0, 1]) for (const a of live(s)) {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = len(dx, dy), own = ball.owner === a;
        let v = (4.1 + at(a, 'pac') * .052) * (own ? .86 : 1);
        if (a.hot > 0) { a.hot--; v *= 1.25; } if (a.wall > 0) { a.wall--; v *= 1.2; } if (flight && flight.sure && flight.to === a) v *= 1.3;
        if (a.stun > 0) { a.stun--; v *= .25; }
        const urgent = own || a.run || (ball.mode === 'dead') || len(a.x - ball.x, a.y - ball.y) < 14;
        if (!urgent) v *= .78; else if (a.energy < TIRED) v *= .9; // 지친 선수는 전력 질주를 못 한다
        if (ball.mode === 'dead') v = Math.max(v, 10);
        const k = d > .01 ? Math.min(v, d * 3.2) / d : 0, ac = .13;
        a.vx += (dx * k - a.vx) * ac; a.vy += (dy * k - a.vy) * ac;
        a.x = clamp(a.x + a.vx * DT, -1, W + 1); a.y = clamp(a.y + a.vy * DT, -1, H + 1);
        const sp = len(a.vx, a.vy);
        if (ball.mode !== 'dead') a.energy = Math.max(8, a.energy - sp * sp * .0004 * ST.use * (1.75 - a.p.sta / 100) * (.88 + sides[s].press * .14) * (isGK(a) ? .3 : 1));
      }
      // 겹침 방지
      const all = live(0).concat(live(1));
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy);
        if (d < 1.1 && d > .001) { const q = (1.1 - d) * .25 / d; a.x -= dx * q; a.y -= dy * q; b.x += dx * q; b.y += dy * q; }
      }
    }

    /* ---------- 공 다루기 ---------- */
    function take(a) {
      const f = flight; ball.owner = a; ball.mode = 'held'; ball.z = 0; ball.vx = ball.vy = 0; flight = null;
      if (f && f.kind === 'pass') {
        if (a.side === f.side) { sides[a.side].stats.passOk++; ps(f.from).passOk++; ps(f.from).r += .012; prevPasser = f.from === a ? null : f.from; }
        else { prevPasser = null; ps(a).r += .06; ps(f.from).r -= .02; }
      } else if (!ball.last || ball.last.side !== a.side) prevPasser = null;
      ball.last = a; a.run = 0;
      a.drX = clamp(a.x + dirOf(a.side) * 4, 2, W - 2); a.drY = a.y;
      a.think = 5 + Math.floor(rng() * 7);
      if (f && f.sure && f.to === a) { a.by = f.head ? null : f.from.p; if (f.head) return shoot(a, true, false, f.v); a.hot = 170; a.hotV = f.v; a.think = 1; return; }
      const gx = fx(a.side, a.x);
      if (f && f.loft && gx > W - 15 && Math.abs(a.y - CY) < 11 && a.side === f.side) shoot(a, true);
    }
    function pressure(a) { let p = 0; for (const o of live(1 - a.side)) { const d = len(o.x - a.x, o.y - a.y); if (d < 5) p += (5 - d) / 5; } return Math.min(p, 2); }
    function goalChance(a) { // 슛 위치의 좋은 정도 0~1
      const x = W - fx(a.side, a.x), y = Math.abs(a.y - CY), d = len(x, y);
      if (d > 32) return 0;
      const angle = clamp(x / Math.max(d, 1), .08, 1), close = 1 - d / 34;
      return close * close * angle;
    }
    function lane(ax, ay, bx, by, s) { // 패스 길이 얼마나 열려 있는지
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1; let m = 9;
      for (const o of live(1 - s)) {
        const t = ((o.x - ax) * dx + (o.y - ay) * dy) / L; if (t < .04 || t > 1.08) continue;
        const d = len(o.x - ax - dx * t, o.y - ay - dy * t) / (.45 + t * .75); if (d < m) m = d;
      }
      return m;
    }
    function decide(a) {
      const s = a.side, T = sides[s], x = fx(s, a.x), pr = pressure(a), gc = goalChance(a), gk = isGK(a);
      if (special(a)) return;
      let best = null, bu = -1e9;
      const offer = (u, act) => { u += noise() * .11; if (u > bu) { bu = u; best = act; } };
      if (gc > .03 && !gk) offer(gc * 2.6 + (at(a, 'sho') - 76) * .007 + (T.mentality - 1) * .04 - pr * .04 + .2, { k: 'shot' });
      for (const m of live(s)) {
        if (m === a || (isGK(m) && (x > 40 || pr < .8))) continue;
        const d0 = len(m.x - a.x, m.y - a.y); if (d0 < 4 || d0 > 48) continue;
        const sp = clamp(11 + d0 * .42, 13, 25), t = d0 / sp, lead = m.run ? 1.25 : .8;
        const ex = clamp(m.x + m.vx * t * lead + (m.run ? dirOf(s) * 2.5 : 0), 1.5, W - 1.5), ey = clamp(m.y + m.vy * t * lead, 1.5, H - 1.5);
        const d = len(ex - a.x, ey - a.y), mx = fx(s, ex), prog = (mx - x) / 30;
        const wide = Math.abs(a.y - CY) > 15 && x > W - 26 && mx > W - 17 && Math.abs(ey - CY) < 11;
        const loft = wide || d > 27, ln = lane(a.x, a.y, ex, ey, s);
        let open = 6; for (const o of live(1 - s)) { const q = len(o.x - ex, o.y - ey); if (q < open) open = q; }
        const safe = clamp((loft ? 2.6 : ln) / 3, 0, 1) * .5 + open / 6 * .28;
        let u = safe - .3 + prog * (.44 + (T.mentality - 1) * .07 + (T.passing - 1) * .08) + goalChance({ side: s, x: ex, y: ey }) * .75;
        u -= Math.abs(d - [12, 15, 19][T.passing]) * (T.passing === 2 ? .006 : .0095);
        if (loft && !wide) u -= [.22, .14, .09][T.passing];
        if (wide) u += .15;
        if (mx > 60) u += (at(m, 'sho') - 80) * (m.p.legend ? SEEK * 2 : SEEK); // 앞쪽에서는 골을 잘 넣는 동료를 더 찾는다
        if (gk) u += .1;
        if (x > 20 && (armed(m, 'dribble') || armed(m, 'power') || armed(m, 'pass'))) u += armed(m, 'power') ? .4 : .22; // 필살기를 준비한 동료에게
        u += pr * .1;
        offer(u, { k: 'pass', m, ex, ey, d, sp, loft });
      }
      // 드리블
      let ahead = 9; for (const o of live(1 - s)) { const rx = fx(s, o.x) - x; if (rx > -1 && rx < 9) { const q = len(rx, (o.y - a.y) * 1.1); if (q < ahead) ahead = q; } }
      if (!gk) offer(.1 + ahead * .034 + (at(a, 'pac') - 76) * .006 - pr * .14 + (x > 60 ? .04 : 0), { k: 'run' });
      if (!best || best.k === 'run') {
        const goalY = Math.abs(a.y - CY) > 14 && x < W - 34 ? a.y : CY;
        let ty = a.y + clamp(goalY - a.y, -6, 6) + noise() * 3;
        for (const o of live(1 - s)) { const rx = fx(s, o.x) - x; if (rx > 0 && rx < 7 && Math.abs(o.y - a.y) < 3) ty += o.y > a.y ? -4 : 4; }
        a.drX = fx(s, Math.min(x + 9, W - 4)); a.drY = clamp(ty, 2, H - 2); a.think = 8 + Math.floor(rng() * 7);
      } else if (best.k === 'shot') shoot(a, false);
      else pass(a, best, pr);
    }
    function pass(a, o, pr) {
      const e = o.sure ? 0 : (106 - at(a, 'pas')) * .0021 * (1 + pr * .35) * (o.loft ? .8 : 1) * o.d;
      const ex = o.ex + noise() * e, ey = o.ey + noise() * e, d = Math.max(len(ex - a.x, ey - a.y), .5);
      ball.owner = null; ball.mode = 'pass'; ball.x = a.x; ball.y = a.y; ball.vx = (ex - a.x) / d * o.sp; ball.vy = (ey - a.y) / d * o.sp;
      flight = { kind: 'pass', side: a.side, from: a, to: o.m, ex, ey, loft: o.loft, t: 0, T: d / o.sp, tried: {}, sure: !!o.sure, head: !!o.head, v: o.v };
      sides[a.side].stats.passes++; ball.last = a; a.stun = 2;
    }
    function shoot(a, head, pen, pow) { // pow: 필살기 슛 (막을 확률이 이만큼 줄고, 수비에 막히지 않는다)
      const s = a.side, gx = fx(s, W), d = len(gx - a.x, CY - a.y), pr = pen ? 0 : pressure(a), sk = at(a, 'sho');
      const sgn = rng() < .5 ? -1 : 1, aim = CY + sgn * (1.3 + rng() * 1.9);
      const er = (112 - sk) * (pen ? .019 : .0024 * d + .012) * (1 + pr * .3) * (head ? 1.35 : 1) * (pow ? .2 : 1);
      const ey = aim + noise() * er * 2.1, ez = Math.abs(.9 + noise() * er * .75 + rng() * .5), sp = (head ? 15 : 20) + sk * .07 + (pow ? 4 : 0);
      const D = Math.max(len(gx - a.x, ey - a.y), .5);
      const xg = pen ? .76 : pow ? .5 : clamp(goalChance(a) * .62 * (head ? .6 : 1) * (1 - pr * .15), .01, .7);
      ball.owner = null; ball.mode = 'shot'; ball.x = a.x; ball.y = a.y; ball.vx = (gx - a.x) / D * sp; ball.vy = (ey - a.y) / D * sp;
      flight = { kind: 'shot', side: s, from: a, assist: prevPasser && prevPasser.side === s && prevPasser !== a ? prevPasser : null, ex: gx, ey, ez, t: 0, T: D / sp, d, tried: {}, pen: !!pen, sk, sp, xg, pow: pow || 0, worth: pow ? (a.by || a.p).value : 0 }; // worth: 필살기를 쓴 선수(패스라면 패스한 선수)의 몸값
      const st = sides[s].stats; st.shots++; st.xg += xg; ps(a).shots++; ball.last = a; a.stun = 6;
      flight.ev = ev('shot', s, a, { head, pen: !!pen, xg, d: Math.round(d) });
    }
    function loose(vx, vy) { ball.owner = null; ball.mode = 'loose'; ball.vx = vx; ball.vy = vy; ball.z = 0; flight = null; }

    function goal(f) {
      const s = f.side; M.score[s]++; sides[s].stats.onTarget++;
      const q = ps(f.from); q.goals++; q.r += 1.05; if (f.assist) { ps(f.assist).assists++; ps(f.assist).r += .6; }
      for (const a of live(1 - s)) if (isGK(a) || slotOf(a).x < .3) ps(a).r -= .22;
      f.ev.result = 'goal';
      ev('goal', s, f.from, { assist: f.assist ? f.assist.p.id : null, pen: f.pen, score: M.score.slice() });
      kickoff(1 - s); dead.until = M.tick + 75; dead.hold = M.tick + 40; dead.gx = ball.x; dead.gy = ball.y;
    }
    function shotArrives() {
      const f = flight, s = f.side, g = keeper(1 - s), on = Math.abs(f.ey - CY) < GOAL && f.ez < 2.44;
      if (!on && f.pow) { parried(f, g); return second(f, g); }
      if (!on) {
        f.ev.result = Math.abs(Math.abs(f.ey - CY) - GOAL) < .18 && f.ez < 2.5 ? 'post' : 'off';
        if (f.ev.result === 'post') return loose(-dirOf(s) * (7 + rng() * 5), (rng() - .5) * 12);
        return stop('goalkick', 1 - s, fx(1 - s, 5.5), CY + (f.ey > CY ? 5 : -5), 22);
      }
      const reach = Math.abs(f.ey - g.y), skill = at(g, 'gk');
      let p = .97 + (skill - 78) * .0105 - reach * .145 - (f.sp - 24) * .018 - Math.max(0, 15 - f.d) * .024 - (f.sk - 78) * .003 - (f.ez > 1.7 ? .06 : 0);
      if (f.pen) p = .2 + (skill - 78) * .006;
      p = clamp(p, .05, .96); if (f.pow) p = clamp(Math.max(p, .7) * (1 - f.pow), .1, .9);
      const hit = armed(g, 'save'); if (hit) fire(g); const sure = hit && (!f.pow || rng() < guard(g.p.value, f.worth));
      if (rng() < p || sure) {
        parried(f, g); if (f.pow && !sure) return second(f, g);
        if (rng() < .5) { ball.x = g.x; ball.y = g.y; flight = null; take(g); g.think = 22; }
        else if (rng() < .6) cornerKick(s, f.ey > CY ? H : 0);
        else loose(-dirOf(s) * (5 + rng() * 6), (f.ey > CY ? 1 : -1) * (3 + rng() * 7));
      } else goal(f);
    }
    function parried(f, g) {
      const s = f.side; sides[s].stats.onTarget++; sides[1 - s].stats.saves++; const q = ps(g); q.saves++; q.r += .28; f.ev.result = 'save';
      ev('save', 1 - s, g, { by: f.from.p.id });
    }
    /** 막힌 필살기 슛: 골키퍼가 잡지 못하고 코너킥이 되거나, 가까운 동료 쪽으로 튕긴다 (상대도 필살기로 막으면 해당 없음) */
    function second(f, g) {
      const s = f.side; if (rng() >= SK.again) return cornerKick(s, f.ey > CY ? H : 0);
      const px = fx(s, W - 9), m = live(s).filter(a => !isGK(a)).sort((a, b) => len(a.x - px, a.y - CY) - len(b.x - px, b.y - CY) || a.slot - b.slot)[0];
      ball.x = fx(s, W - 2.5); ball.y = clamp(f.ey, CY - GOAL, CY + GOAL); g.stun = Math.max(g.stun, 8);
      const dx = (m ? m.x : px) - ball.x, dy = (m ? m.y : CY) - ball.y, d = len(dx, dy) || 1, v = clamp(d * .045 / DT, 6, 16); loose(dx / d * v, dy / d * v);
    }
    function cornerKick(s, y) {
      sides[s].stats.corners++; stop('corner', s, fx(s, W - .4), y > CY ? H - .4 : .4, 44);
      ev('corner', s, dead.taker);
    }

    function fly() {
      const f = flight; f.t += DT;
      ball.x += ball.vx * DT; ball.y += ball.vy * DT;
      const u = clamp(f.t / f.T, 0, 1);
      if (f.kind === 'shot') {
        ball.z = f.ez * u;
        for (const o of live(1 - f.side)) {
          if (isGK(o) || f.pen || f.pow || f.tried[o.p.id]) continue;
          if (len(o.x - ball.x, o.y - ball.y) < .95) {
            f.tried[o.p.id] = 1;
            if (rng() < .42 + (at(o, 'def') - 76) * .006) {
              f.ev.result = 'block'; ps(o).r += .12;
              if (rng() < .5) return cornerKick(f.side, ball.y); return loose(-ball.vx * (.1 + rng() * .2), (rng() - .5) * 14);
            }
          }
        }
        if (f.t >= f.T) { ball.x = f.ex; ball.y = f.ey; shotArrives(); }
        return;
      }
      ball.z = f.loft ? 4 * (f.T * 2.6) * u * (1 - u) : 0;
      if (out()) return;
      for (const t of [1 - f.side, f.side]) for (const a of live(t)) {
        if (a === f.from && f.t < .5) continue;
        if (f.sure && t !== f.side) continue;
        if (ball.z > 2.1 || a.stun > 3) continue;
        const d = len(a.x - ball.x, a.y - ball.y);
        if (t === f.side) { if (d < 1.25 && (a === f.to || f.t > .25)) { take(a); return; } }
        else if (d < (isGK(a) ? 1.9 : 1.15) && !f.tried[a.p.id]) {
          f.tried[a.p.id] = 1;
          const p = isGK(a) ? .9 : a.wall > 0 ? .8 : (f.loft ? .36 : .22) + (sides[t].mentality === 0 ? .05 : 0) + (at(a, 'def') - 76) * .011 + (a.p.legend ? .1 : 0);
          if (rng() < p) { sides[t].stats.tackles++; take(a); return; }
        }
      }
      if (f.sure && f.t >= f.T && !f.to.sent && len(f.to.x - ball.x, f.to.y - ball.y) < 6) { take(f.to); return; }
      if (f.t > f.T + .15) loose(ball.vx * .55, ball.vy * .55);
    }
    function out() {
      if (ball.y < 0 || ball.y > H) { stop('throw', 1 - ball.last.side, clamp(ball.x, 1, W - 1), ball.y < 0 ? .2 : H - .2, 14); return true; }
      if (ball.x < 0 || ball.x > W) {
        const def = (ball.x < 0) === (dirOf(0) === 1) ? 0 : 1; // 이 골라인을 지키는 팀
        if (ball.last.side === def) cornerKick(1 - def, ball.y); else stop('goalkick', def, fx(def, 5.5), CY + (ball.y > CY ? 5 : -5), 22);
        return true;
      }
      return false;
    }
    function rollLoose() {
      ball.x += ball.vx * DT; ball.y += ball.vy * DT; ball.vx *= .965; ball.vy *= .965;
      if (out()) return;
      let c = null, cd = 1.25;
      for (const s of [0, 1]) for (const a of live(s)) { if (a.stun > 0) continue; const d = len(a.x - ball.x, a.y - ball.y) - at(a, 'pac') * .002 - rng() * .2; if (d < cd) { cd = d; c = a; } }
      if (c) take(c);
    }
    function foul(d, a) {
      const s = a.side; sides[d.side].stats.fouls++;
      const x = fx(s, a.x), box = x > W - 16.5 && Math.abs(a.y - CY) < 20;
      const pen = box && rng() < .34; if (box && !pen) return false;
      ev('foul', d.side, d, { on: a.p.id });
      if (rng() < (pen ? .4 : .15)) {
        const q = ps(d); q.yellow++; q.r -= .3; ev('yellow', d.side, d);
        if (q.yellow === 2) { q.red = 1; q.r -= 1; d.sent = true; d.x = -50; ev('red', d.side, d); }
      }
      if (pen) {
        const t = live(s).filter(q => !isGK(q)).sort((p, q) => q.p.sho - p.p.sho || p.slot - q.slot)[0];
        stop('penalty', s, fx(s, W - 11), CY, 60, t); ev('penalty', s, t);
      } else stop('freekick', s, a.x, a.y, 20, x > W - 31 ? live(s).find(q => armed(q, 'power')) : undefined); // 골문 가까운 프리킥은 강슛을 준비한 선수가 찬다
      return true;
    }
    function tackles() {
      const a = ball.owner; if (!a || isGK(a) || a.hot > 0) return; // 필살 드리블은 빼앗을 수 없다
      for (const d of live(1 - a.side)) {
        if (d.stun > 0 || isGK(d)) continue;
        if (len(d.x - a.x, d.y - a.y) > 1.55) continue;
        if (d.wall > 0) { if (rng() < .3) { sides[d.side].stats.tackles++; ps(d).tackles++; ps(d).r += .09; a.stun = 12; take(d); return; } continue; }
        if (rng() > .044 + (d.p.legend ? .03 : 0) + sides[d.side].press * .014 + (sides[d.side].mentality === 0 ? .012 : 0)) continue;
        const win = .4 + (d.p.legend ? .14 : 0) - (a.p.legend ? .14 : 0) + (at(d, 'def') - (at(a, 'pac') * .45 + at(a, 'pas') * .55)) * .011;
        const r = rng();
        if (r < win) {
          sides[d.side].stats.tackles++; ps(d).tackles++; ps(d).r += .09; ps(a).r -= .04; a.stun = 12;
          if (rng() < .62) take(d); else { ball.last = d; loose((rng() - .5) * 10, (rng() - .5) * 10); }
          return;
        }
        if (rng() < .17 + sides[d.side].press * .025 && foul(d, a)) return;
        d.stun = 14;
      }
    }

    function deadTick() {
      const D = dead, k = D.taker;
      if (D.hold && M.tick < D.hold) { ball.x = D.gx; ball.y = D.gy; } else { ball.x = D.x; ball.y = D.y; }
      if (D.kind !== 'kickoff') {
        position();
        if (D.kind === 'corner') corner(D.s, D.x, D.y);
        if (D.kind === 'penalty') {
          for (const t of [0, 1]) live(t).forEach((a, i) => { if (!isGK(a) && a !== k) { a.tx = fx(D.s, W - 19 - (i % 3) * 2); a.ty = 8 + i * 5; } });
          const g = keeper(1 - D.s); g.tx = fx(D.s, W - .6); g.ty = CY;
        }
        if (D.kind === 'freekick' || D.kind === 'throw') for (const a of live(1 - D.s)) { const d = len(a.tx - D.x, a.ty - D.y); if (d < 6) { a.tx += (a.tx - D.x + .01) / (d + .1) * (6 - d); a.ty += (a.ty - D.y + .01) / (d + .1) * (6 - d); } }
        k.tx = D.x - (D.kind === 'penalty' ? dirOf(D.s) * .6 : 0); k.ty = D.y;
      }
      if (M.tick < D.until) return;
      if (len(k.x - D.x, k.y - D.y) > 1.3 && M.tick < D.max) return;
      if (D.kind !== 'kickoff') { k.x = D.x; k.y = D.y; }
      dead = null; ball.owner = k; ball.mode = 'held'; ball.last = k; k.vx = k.vy = 0; prevPasser = null; k.think = 1;
      if (D.kind === 'penalty') return shoot(k, false, true);
      if (D.kind === 'corner') {
        const c = live(k.side).filter(a => a !== k && !isGK(a) && fx(k.side, a.x) > W - 18);
        if (c.length) { const m = c[Math.floor(rng() * c.length)], d = len(m.x - k.x, m.y - k.y); return pass(k, { m, ex: m.x, ey: m.y, d, sp: 19, loft: true }, 0); }
      }
      if (D.kind === 'freekick' && !armed(k, 'power') && goalChance(k) > .06 && rng() < .45) return shoot(k, false);
      decide(k); if (ball.owner === k) k.think = 3;
    }

    M.step = function () {
      if (M.finished) return;
      for (let i = 0; i < queue.length;) { if (queue[i].tick <= M.tick) apply(queue.splice(i, 1)[0]); else i++; }
      for (const T of sides) { if (T.ai || T.autoSub) aiCoach(T); if (T.auto) autoSkill(T); if (T.boost > 0) T.boost--; }
      if (ball.mode === 'dead') deadTick();
      else {
        position();
        const o = ball.owner;
        if (o) {
          if (o.sent) { loose(0, 0); }
          else {
            sides[o.side].stats.poss++;
            if (--o.think <= 0) decide(o);
            if (ball.owner === o) { if (o.drX === undefined || isGK(o)) { o.tx = o.x; o.ty = o.y; } else { o.tx = o.drX; o.ty = o.drY; } }
          }
        }
      }
      move();
      if (ball.mode === 'held' && ball.owner) {
        const o = ball.owner, v = len(o.vx, o.vy) || 1; ball.x = clamp(o.x + o.vx / v * .7, .1, W - .1); ball.y = clamp(o.y + o.vy / v * .7, .1, H - .1); ball.z = 0;
        tackles();
      } else if (flight) fly();
      else if (ball.mode === 'loose') rollLoose();
      for (const T of sides) for (let i = 0; i < 3; i++) T.clashSum[i] += T.clash[i];
      M.tick++;
      if (M.tick === HALF_TICKS) {
        ev('half', null, null); M.half = 2; kickoff(1 - firstKick);
        for (const s of sides) for (const a of s.pl) if (!a.sent) { a.x = a.tx; a.y = a.ty; a.vx = a.vy = 0; a.energy = Math.min(100, a.energy + 6); }
        ball.x = W / 2; ball.y = CY;
      }
      if (M.tick >= TICKS) { M.finished = true; ev('full', null, null); }
    };
    M.runToEnd = function () { while (!M.finished) M.step(); return M; };
    M.shotInfo = () => !!flight && (flight.pow > 0 || flight.sure); // 필살기로 나간 공인지
    M.shooting = () => !!flight && flight.kind === 'shot'; // 슛이 날아가는 중인지
    M.ready = (s, id) => { const T = sides[s], q = T.sp[id], a = T.pl.find(z => z.p.id === id && !z.sent); return q ? { tired: !!a && a.energy < TIRED, left: q.left, arm: q.arm, on: !!a, busy: !!a && (a.hot > 0 || a.wall > 0 || a.p.sp.k === 'engine' && T.boost > 0) } : null; };
    /** 뛴 선수들의 남은 체력 */
    M.energyLeft = s => { const o = Object.assign({}, sides[s].left); sides[s].pl.forEach(a => o[a.p.id] = a.energy); return o; };
    M.slotOf = slotOf; M.dirOf = dirOf;
    M.deadKind = () => dead ? dead.kind : null;
    /** 두 컴퓨터의 상태가 같은지 비교하는 값 */
    M.checksum = function () {
      let h = rng.state(); const add = v => { h = Math.imul(h ^ Math.floor(v * 1000), 16777619) >>> 0; };
      add(ball.x); add(ball.y); sides.forEach(s => s.pl.forEach(a => { add(a.x); add(a.y); add(a.energy); })); add(M.score[0]); add(M.score[1]); return h;
    };
    return M;
  }

  root.FM = { guard, drop, fresh, TIRED, COST, USES, clash, FORMATIONS, star, fit, autoPick, Match, makeRng, TICKS, HALF_TICKS, MAX_SUBS, W, H };
})(typeof window !== 'undefined' ? window : globalThis);
