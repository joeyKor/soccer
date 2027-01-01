/* 이적 시장과 돈 (화면과 분리).
 * 시즌 객체에 이어지는 값: money{팀:유로}, moved{선수:팀}, nos{선수:등번호}, ledger[내 팀 장부], hist[지난 시즌], market(열려 있을 때만)
 * legends{레전드: {left 남은 리그 경기, no 등번호, g 골, a 도움}}, legLog[전당으로 돌아간 기록]
 * 나이와 능력치는 바뀌지 않는다. 장부의 src: start 시작 자금, prize 상금, sale 판매, buy 영입, legend 레전드, quiz 문제 풀이(나중에 연결) */
(function (root) {
  'use strict';
  const MIN = 20, MAX = 32, MIN_GK = 2, TRIES = 3, LEG_GAMES = 52, LEG_MAX = 3, START = 20000000, UNIT = 100000, M1 = 1000000;
  const GROUP = { GK: 'GK', CB: 'DF', LB: 'DF', RB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', LW: 'FW', RW: 'FW', ST: 'FW' }, NEED = { GK: 2, DF: 6, MF: 4, FW: 3 };
  const unit = v => Math.round(v / UNIT) * UNIT, group = p => GROUP[p.roles[0]];
  /* 승리 상금: 시작할 때 돈을 미리 빼고, 이기면 낸 돈 + 상금, 비기면 낸 돈을 돌려준다. 중간에 나가면 진 것과 같다 */
  const STAKES = [0, 1000000, 3000000, 5000000];
  // [상대 전력 - 우리 전력, 이겼을 때 받는 배수]: 16팀을 1,400번 붙여서 잰 승률로 정했다
  const ODDS = [[-15, .1], [-12, .2], [-9, .35], [-6, .6], [-3, .8], [0, 1], [3, 1.3], [6, 1.6], [9, 2.2], [12, 4]];
  function odds(d) { if (d <= ODDS[0][0]) return ODDS[0][1]; for (let i = 1; i < ODDS.length; i++) if (d <= ODDS[i][0]) { const [a, x] = ODDS[i - 1], [b, y] = ODDS[i]; return x + (y - x) * (d - a) / (b - a); } return ODDS[ODDS.length - 1][1]; }
  const reward = (stake, d) => stake ? Math.max(UNIT, unit(stake * odds(d))) : 0;
  function bet(s, stake, gain, room) { delete s.bet; if (!STAKES.includes(stake) || !stake || s.money[s.me] < stake) return false; earn(s, 'bet', -stake, '승리 상금으로 낸 돈'); s.bet = { stake, gain, room: room || '' }; return true; }
  /** d: 골 차이(우리 - 상대). 늘어난 돈을 돌려준다. 건 돈이 없으면 null */
  function settle(s, d) { const b = s.bet; if (!b) return null; delete s.bet; if (d > 0) earn(s, 'bet', b.stake + b.gain, '승리 상금'); else if (d === 0) earn(s, 'bet', b.stake, '비겨서 돌려받음'); return d > 0 ? b.gain : d === 0 ? 0 : -b.stake; }
  const squad = t => PLAYERS.concat(LEGENDS).filter(p => p.team === t), own = t => PLAYERS.filter(p => p.team === t), byId = id => PLAYERS.find(p => p.id === id) || LEGENDS.find(p => p.id === id), form = t => TEAMS.find(q => q.id === t).formation;
  function hash(seed, text) { let h = (seed ^ 0x811C9DC5) >>> 0; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return FM.makeRng(h)(); }

  function career() { const money = {}; TEAMS.forEach(t => money[t.id] = 0); return { money, moved: {}, nos: {}, ledger: [], hist: [], market: null, legends: {}, legLog: [] }; }
  /** 선수들의 현재 소속과 등번호를 시즌에 맞춘다. null이면 원래 소속 */
  function apply(s) {
    PLAYERS.forEach(p => { if (p.team0 === undefined) { p.team0 = p.team; p.no0 = p.no; } p.team = s && s.moved[p.id] || p.team0; p.no = s && s.nos[p.id] || p.no0; });
    LEGENDS.forEach(p => { if (p.no0 === undefined) p.no0 = p.no; const l = s && s.legends[p.id]; p.team = l ? s.me : 'leg'; p.no = l ? l.no : p.no0; });
  }
  /** 돈이 들어오는 유일한 통로. 문제 풀이 보상도 earn(s, 'quiz', 금액, 설명)으로 넣으면 된다. */
  function earn(s, src, amt, text) { s.money[s.me] += amt; s.ledger.unshift({ no: s.no, src, amt, text }); s.ledger.length = Math.min(s.ledger.length, 200); }

  function income(row, rank) { const n = TEAMS.length; return { prize: unit((10 + 50 * (n - rank) / (n - 1)) * M1), win: row.w * M1, draw: row.d * 4 * UNIT }; }
  function lineup(t) { const l = squad(t), x = FM.autoPick(l, form(t)).xi; return FM.FORMATIONS[form(t)].map((q, i) => ({ role: q.role, p: byId(x[i]) })); }
  /** 이 팀에 들어오면 선발이 얼마나 좋아지는지 (음수면 후보) */
  function gain(line, p) { let g = -99; for (const q of line) { const v = p.ovr * FM.fit(p, q.role) - q.p.ovr * FM.fit(q.p, q.role); if (v > g) g = v; } return g; }
  function canLose(t, p, strict) {
    const l = own(t); if (l.length <= MIN) return false;
    const n = l.filter(q => group(q) === group(p)).length; return group(p) === 'GK' ? n > MIN_GK : !strict || n > NEED[group(p)];
  }
  function move(s, p, to) {
    const used = {}; squad(to).forEach(q => used[q.no] = 1); p.team = to; s.moved[p.id] = to;
    if (used[p.no]) { let n = 2; while (used[n]) n++; p.no = n; } s.nos[p.id] = p.no;
  }

  /** 시즌을 마감하고 시장을 연다. 상금은 여기서 한 번만 지급된다. */
  function open(s) {
    if (s.market || !League.done(s)) return false;
    const T = League.table(s), rank = T.findIndex(r => r.id === s.me) + 1, top = League.leaders(s, 'goals', 1)[0];
    T.forEach((r, i) => {
      const q = income(r, i + 1);
      if (r.id === s.me) { earn(s, 'prize', q.prize, `${i + 1}위 상금`); if (q.win) earn(s, 'prize', q.win, `${r.w}승 수당`); if (q.draw) earn(s, 'prize', q.draw, `${r.d}무 수당`); }
      else s.money[r.id] += q.prize + q.win + q.draw + Math.max(0, League.power(r.id) - 70) * 2 * M1;
    });
    s.hist.push({ no: s.no, champ: T[0].id, rank, pts: T[rank - 1].pts, top: top ? top.id : null, goals: top ? top.n : 0 });
    s.market = { seed: (s.seed ^ 0x5F3759DF) >>> 0, tries: {}, best: {}, done: {}, news: [] };
    aiDeals(s); return true;
  }
  /** AI 팀끼리의 이적: 선발이 좋아지고 돈이 되는 선수를 데려온다 */
  function aiDeals(s) {
    const rng = FM.makeRng(s.market.seed), ids = TEAMS.map(t => t.id).filter(t => t !== s.me), count = {};
    for (let n = 0; n < 24 && s.market.news.length < 8; n++) {
      const t = ids[Math.floor(rng() * ids.length)]; if ((count[t] || 0) >= 2 || squad(t).length >= MAX) continue;
      const line = lineup(t); let best = null, bv = 0;
      for (const p of PLAYERS) {
        if (p.team === t || p.team === s.me || s.market.done[p.id]) continue;
        const price = unit(p.value * (1 + rng() * .25)); if (price > s.money[t]) continue;
        const g = gain(line, p); if (g < 1.5) continue;
        const v = g * (.6 + rng() * .8); if (v > bv && canLose(p.team, p, true)) { bv = v; best = { p, price }; }
      }
      if (!best) continue;
      const from = best.p.team; s.money[t] -= best.price; s.money[from] += best.price; move(s, best.p, t); count[t] = (count[t] || 0) + 1;
      s.market.done[best.p.id] = 1; s.market.news.push({ id: best.p.id, from, to: t, amt: best.price });
    }
  }

  /** 상대 팀이 받아들이는 최저 금액. 시장이 열릴 때 정해져서 새로고침해도 같다 */
  function ask(s, p) {
    const l = squad(p.team).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1)), star = l.indexOf(p) < 3, xi = lineup(p.team).some(q => q.p === p);
    return unit(p.value * ((star ? 1.3 : xi ? 1.1 : .96) + hash(s.market.seed, p.id) * .2));
  }
  /** 영입할 수 없는 이유. 없으면 '' */
  function blocked(s, p) {
    if (s.market.done[p.id]) return '이번 이적 시장에서 이미 팀을 옮긴 선수예요.';
    if (own(s.me).length >= MAX) return `선수단은 ${MAX}명까지예요. 먼저 선수를 팔아야 해요.`;
    if (!canLose(p.team, p, true)) return '이 팀은 그 포지션에 선수가 모자라 팔지 않아요.';
    if ((s.market.tries[p.id] || 0) >= TRIES) return '협상이 끝났어요. 다음 이적 시장에서 다시 시도하세요.';
    return '';
  }
  function offer(s, p, amt) {
    const why = blocked(s, p); if (why) return { ok: false, msg: why };
    if (amt > s.money[s.me]) return { ok: false, msg: '가진 돈보다 많이 제안할 수 없어요.' };
    const need = ask(s, p), from = p.team;
    if (amt >= need) {
      s.money[s.me] -= amt; s.money[from] += amt; s.ledger.unshift({ no: s.no, src: 'buy', amt: -amt, text: `${p.short} 영입` });
      move(s, p, s.me); s.market.done[p.id] = 1; return { ok: true };
    }
    s.market.tries[p.id] = (s.market.tries[p.id] || 0) + 1; s.market.best[p.id] = Math.max(s.market.best[p.id] || 0, amt);
    const left = TRIES - s.market.tries[p.id], r = amt / need;
    return { ok: false, left, msg: (r > .93 ? '거절했어요. 그런데 거의 다 왔어요!' : r > .8 ? '거절했어요. 조금 더 필요해요.' : '거절했어요. 많이 부족해요.') + (left ? ` 기회가 ${left}번 남았어요.` : ' 협상이 끝났어요.') };
  }
  /** 내 선수를 사겠다는 팀들 (최대 3팀, 비싼 순) */
  function bids(s, p) {
    const l = [];
    for (const t of TEAMS) {
      if (t.id === s.me || squad(t.id).length >= MAX) continue;
      const g = gain(lineup(t.id), p); if (g < -4) continue;
      const amt = unit(p.value * (.72 + hash(s.market.seed, p.id + t.id) * .18 + (g > 0 ? .05 : 0))); if (amt <= s.money[t.id] && amt > 0) l.push({ team: t.id, amt });
    }
    if (!l.length) { const amt = Math.max(UNIT, unit(p.value * .5)), t = TEAMS.filter(q => q.id !== s.me && squad(q.id).length < MAX && s.money[q.id] >= amt).sort((a, b) => League.power(a.id) - League.power(b.id))[0]; if (t) l.push({ team: t.id, amt }); }
    return l.sort((a, b) => b.amt - a.amt || (a.team < b.team ? -1 : 1)).slice(0, 3);
  }
  function sellBlocked(s, p) {
    if (p.legend) return '레전드는 다른 팀에 팔 수 없어요.';
    if (s.market.done[p.id]) return '이번에 영입한 선수는 다음 이적 시장부터 팔 수 있어요.';
    if (own(s.me).length <= MIN) return `선수단은 최소 ${MIN}명이 필요해요.`;
    if (!canLose(s.me, p, false)) return `골키퍼는 최소 ${MIN_GK}명이 필요해요.`;
    return '';
  }
  function sell(s, p, to) {
    if (p.team !== s.me || sellBlocked(s, p)) return false; const b = bids(s, p).find(q => q.team === to); if (!b) return false;
    s.money[to] -= b.amt; earn(s, 'sale', b.amt, `${p.short} 판매`); move(s, p, to); s.market.done[p.id] = 1; return true;
  }
  /* ---------- 명예의 전당: 리그 52경기 대여 ---------- */
  function hireBlocked(s, p) {
    if (s.legends[p.id]) return `함께하는 중이에요. 리그 ${s.legends[p.id].left}경기가 남았어요.`;
    if (Object.keys(s.legends).length >= LEG_MAX) return `레전드는 한 번에 ${LEG_MAX}명까지 함께할 수 있어요.`;
    if (s.money[s.me] < p.value) return '돈이 더 필요해요.';
    return '';
  }
  function hire(s, p) {
    if (!p.legend || hireBlocked(s, p)) return false;
    const used = {}; squad(s.me).forEach(q => used[q.no] = 1); let no = p.no0 || p.no;
    if (used[no]) { // 레전드는 자기 번호를 쓰고, 그 번호를 쓰던 선수가 바꾼다 (레전드끼리 겹치면 나중에 온 쪽이 바꾼다)
      let n = 2; while (used[n]) n++; const q = squad(s.me).find(z => z.no === no);
      if (q.legend) no = n; else { q.no = n; s.nos[q.id] = n; }
    }
    s.money[s.me] -= p.value; s.ledger.unshift({ no: s.no, src: 'legend', amt: -p.value, text: `레전드 ${p.short}` });
    s.legends[p.id] = { left: LEG_GAMES, no, g: 0, a: 0 }; p.team = s.me; p.no = no; return true;
  }
  /** 리그 한 라운드가 끝날 때마다 한 번 부른다. goals/assists는 그 라운드의 선수 id 목록 */
  function afterRound(s, goals, assists) {
    for (const id of Object.keys(s.legends)) {
      const l = s.legends[id], n = a => a.filter(q => q === id).length; l.g += n(goals); l.a += n(assists);
      if (--l.left > 0) continue;
      s.legLog.unshift({ id, g: l.g, a: l.a, no: s.no, round: s.round }); delete s.legends[id]; const p = byId(id); if (p) { p.team = 'leg'; p.no = p.no0 || p.no; }
    }
  }
  /** 시장을 닫고 다음 시즌을 만든다 */
  function next(s, seed) { const n = League.create(s.me, seed, s.no + 1); for (const k of ['money', 'moved', 'nos', 'ledger', 'hist', 'legends', 'legLog']) n[k] = s[k]; return n; }

  root.Market = { STAKES, odds, reward, bet, settle, START, LEG_GAMES, LEG_MAX, hireBlocked, hire, afterRound, own, MIN, MAX, TRIES, UNIT, career, apply, earn, income, open, ask, blocked, offer, bids, sellBlocked, sell, next, squad, lineup, gain, unit, group };
})(typeof window !== 'undefined' ? window : globalThis);
