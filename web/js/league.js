/* 리그 진행 (화면과 분리). 시즌 상태는 JSON으로 그대로 저장할 수 있는 단순 객체다.
 * season = { v, me, seed, no, round, fixtures[라운드][경기]=[홈,원정], results[라운드][경기]=[홈골,원정골],
 *            cond: {선수id: 다음 경기를 시작할 때의 체력} (100이면 생략),
 *            cur: 진행 중인 라운드의 경기별 기록, goals/assists: {선수id:수} } */
(function (root) {
  'use strict';
  const VERSION = 4, REST = .85, GAMES = TEAMS.length / 2, ROUNDS = (TEAMS.length - 1) * 2, squad = id => Market.squad(id), team = id => TEAMS.find(t => t.id === id), side = id => id === 'leg' ? LEGEND_TEAM : team(id), known = id => PLAYERS.some(p => p.id === id) || LEGENDS.some(p => p.id === id);

  /** 홈앤어웨이 (원형 배치법, 팀 수는 짝수). 14팀이면 26라운드. 후반기는 전반기의 홈·원정을 뒤집는다. */
  function schedule(ids, seed) {
    const rng = FM.makeRng(seed), a = ids.slice(), n = a.length, first = [];
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    for (let r = 0; r < n - 1; r++) {
      const list = [r % 2 ? [a[n - 1], a[r]] : [a[r], a[n - 1]]];
      for (let k = 1; k < n / 2; k++) { const x = a[(r + k) % (n - 1)], y = a[(r - k + n - 1) % (n - 1)]; list.push(k % 2 ? [y, x] : [x, y]); }
      first.push(list);
    }
    return first.concat(first.map(l => l.map(m => [m[1], m[0]])));
  }
  function create(me, seed, no) {
    const s = { v: VERSION, me, seed: seed >>> 0, no: no || 1, round: 0, fixtures: schedule(TEAMS.map(t => t.id), seed), results: [], cur: {}, goals: {}, assists: {}, cond: {}, ...Market.career() };
    Market.earn(s, 'start', Market.START, '시작 자금'); // 다음 시즌은 Market.next가 지난 돈으로 덮어쓰므로 새 리그에만 들어간다
    return s;
  }
  /** 예전 저장(v1 이적 시장 없음, v2 레전드 없음, v3 체력 없음)을 이어서 쓸 수 있게 바꾼다 */
  function upgrade(s) {
    if (!s || !(s.v >= 1 && s.v < VERSION)) return s;
    const n = Object.assign({}, Market.career(), { cond: {} }, s, { v: VERSION }), leg = id => LEGENDS.some(p => p.id === id);
    // 레전드 센터에서 빠진 선수를 데려온 상태였다면 낸 돈을 돌려준다
    const old = { leg_leewj: '이운재', leg_hongmb: '홍명보', leg_leeyp: '이영표' }, gone = Object.keys(n.legends).filter(id => !leg(id));
    if (gone.length) {
      n.legends = Object.assign({}, n.legends); n.money = Object.assign({}, n.money); n.ledger = n.ledger.slice();
      gone.forEach(id => { delete n.legends[id]; const q = n.ledger.find(z => z.src === 'legend' && z.text === `레전드 ${old[id]}`); if (q) Market.earn(n, 'refund', -q.amt, `${old[id]} 대여비 돌려받음`); });
    }
    n.legLog = n.legLog.filter(q => leg(q.id)); return n;
  }
  /** 저장된 값이 지금 데이터로 이어서 할 수 있는 상태인지 */
  function valid(s) {
    return !!s && s.v === VERSION && (s.debt === undefined || Number.isFinite(s.debt) && s.debt >= 0) && (s.fee === undefined || !!s.fee && Number.isInteger(s.fee.w) && Number.isInteger(s.fee.d)) && !!team(s.me) && Array.isArray(s.fixtures) && s.fixtures.length === ROUNDS && s.fixtures.every(r => r.length === GAMES && r.every(m => team(m[0]) && team(m[1])))
      && Array.isArray(s.results) && s.round === s.results.length && s.round <= ROUNDS && !!s.cur && !!s.goals && !!s.assists && !!s.cond
      && !!s.money && TEAMS.every(t => s.money[t.id] >= 0) && !!s.moved && Object.keys(s.moved).every(id => PLAYERS.some(p => p.id === id) && team(s.moved[id])) && !!s.nos && Array.isArray(s.ledger) && Array.isArray(s.hist) && !!s.legends && Object.keys(s.legends).every(id => LEGENDS.some(p => p.id === id)) && Array.isArray(s.legLog) && Market.okRivals(s) && (!s.market || done(s) || !!s.try);
  }
  const done = s => s.round >= s.fixtures.length;
  const myIndex = s => s.fixtures[s.round].findIndex(m => m.indexOf(s.me) >= 0);
  /** 경기마다 정해진 seed: 새로고침해도 같은 경기가 된다 */
  function matchSeed(s, r, i) { let h = s.seed ^ 0x9E3779B9; for (const v of [r + 1, i + 1]) { h = Math.imul(h ^ v, 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA6B); } return h >>> 0; }
  const power = id => { const t = side(id), l = squad(id), by = {}; l.forEach(p => by[p.id] = p); return Math.round(FM.autoPick(l, t.formation).xi.reduce((n, q) => n + by[q].ovr, 0) / 11); };
  // 팀마다 즐겨 쓰는 [압박, 패스] (게임용 추정). 열 번에 여섯 번은 이대로, 나머지는 바꿔서 나온다
  const STYLE = { bar: [2, 0], mci: [2, 0], psg: [2, 0], ars: [1, 0], liv: [2, 2], bay: [2, 1], tot: [2, 2], mun: [1, 2], che: [1, 1], rma: [0, 2], atm: [0, 2], seo: [1, 0], jeo: [0, 2], jnd: [0, 1], leg: [1, 0] };
  /** 이번 경기에 쓸 전술. 같은 seed면 늘 같아서 경기 전 힌트와 실제 경기가 일치한다 */
  function aiTactic(id, d, seed) {
    const st = STYLE[id] || [1, 1]; let h = seed >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const rng = FM.makeRng(h); rng(); const w = d > 5 ? [.1, .45] : d < -5 ? [.55, .9] : [.33, .67], q = rng(), own = v => rng() < .6 ? v : Math.floor(rng() * 3);
    return { mentality: q < w[0] ? 0 : q < w[1] ? 1 : 2, press: own(st[0]), passing: own(st[1]) };
  }
  function aiSide(id, opp, seed, cond) {
    const t = side(id), l = squad(id), d = power(id) - power(opp);
    return Object.assign({ players: l, formation: t.formation, ai: true }, aiTactic(id, d, seed || 0), FM.autoPick(l, t.formation, cond), { energy: cond || {} });
  }
  function summary(M) {
    const g = M.events.filter(e => e.type === 'goal');
    return { sc: M.score.slice(), g: g.map(e => e.id), a: g.map(e => e.assist).filter(Boolean), e: [0, 1].map(i => { const o = M.energyLeft(i); Object.keys(o).forEach(id => o[id] = Math.round(o[id])); return o; }) };
  }
  /** 내 경기 결과를 이번 라운드에 기록 */
  /** 내 경기를 기록하고 그 경기의 돈을 정산한다. 정산 내용을 돌려주고, 이미 기록한 경기면 null */
  function record(s, M) {
    if (done(s)) return null; const i = myIndex(s), again = !!s.cur[i], [h, a] = s.fixtures[s.round][i], sc = (s.cur[i] = summary(M)).sc; if (again) return null;
    const atHome = h === s.me; return Market.payday(s, (sc[0] - sc[1]) * (atHome ? 1 : -1), atHome, `${s.round + 1}라운드 ${team(atHome ? a : h).name}전`);
  }
  const hasMine = s => !done(s) && !!s.cur[myIndex(s)];
  /** 다른 팀 경기를 하나 계산한다. 라운드가 끝나면 true */
  function simNext(s) {
    const list = s.fixtures[s.round], i = list.findIndex((m, k) => !s.cur[k]);
    if (i >= 0) { const [h, a] = list[i], seed = matchSeed(s, s.round, i); s.cur[i] = summary(FM.Match({ seed, sides: [aiSide(h, a, seed, s.cond), aiSide(a, h, seed, s.cond)] }).runToEnd()); }
    if (list.some((m, k) => !s.cur[k])) return false;
    const add = (o, l) => l.forEach(id => o[id] = (o[id] || 0) + 1);
    s.results.push(list.map((m, k) => s.cur[k].sc)); list.forEach((m, k) => { add(s.goals, s.cur[k].g); add(s.assists, s.cur[k].a); });
    const all = k => list.reduce((l, m, i) => l.concat(s.cur[i][k]), []), g = all('g'), a = all('a');
    // 다음 경기까지 쉬면서 모자란 체력의 85%를 되찾는다
    const end = Object.assign({}, ...list.map((m, i) => Object.assign({}, ...(s.cur[i].e || [])))), cond = {};
    PLAYERS.concat(LEGENDS).forEach(({ id }) => { const e = end[id] !== undefined ? end[id] : s.cond[id] === undefined ? 100 : s.cond[id], n = Math.round(e + (100 - e) * REST); if (n < 99) cond[id] = n; });
    s.cond = cond; s.cur = {}; s.round++; Market.afterRound(s, g, a); return true;
  }
  /** 승점 → 골득실 → 다득점 → 승리 수 → 이름 순 */
  function table(s) {
    const T = {}; TEAMS.forEach(t => T[t.id] = { id: t.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] });
    s.results.forEach((r, i) => r.forEach((q, k) => s.fixtures[i][k].forEach((id, j) => {
      const t = T[id], f = q[j], g = q[1 - j]; t.p++; t.gf += f; t.ga += g;
      if (f > g) { t.w++; t.pts += 3; t.form.push('승'); } else if (f === g) { t.d++; t.pts++; t.form.push('무'); } else { t.l++; t.form.push('패'); }
    })));
    return Object.values(T).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || b.w - a.w || (team(a.id).name < team(b.id).name ? -1 : 1));
  }
  /** 같은 기록이면 같은 순위 */
  function leaders(s, key, n) {
    const o = s[key], other = s[key === 'goals' ? 'assists' : 'goals'], l = Object.keys(o).filter(known).sort((a, b) => o[b] - o[a] || (other[b] || 0) - (other[a] || 0) || (a < b ? -1 : 1));
    return l.slice(0, n || 10).map(id => ({ id, n: o[id], rank: l.findIndex(q => o[q] === o[id]) + 1 }));
  }
  root.League = { STYLE, ROUNDS, GAMES, schedule, create, upgrade, valid, done, myIndex, matchSeed, power, aiSide, record, hasMine, simNext, table, leaders };
})(typeof window !== 'undefined' ? window : globalThis);
