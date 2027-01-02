/* 이적 시장과 돈 (화면과 분리).
 * 시즌 객체에 이어지는 값: money{팀:유로}, moved{선수:팀}, nos{선수:등번호}, ledger[내 팀 장부], hist[지난 시즌], market(열려 있을 때만)
 * legends{레전드: {left 남은 리그 경기, no 등번호, g 골, a 도움}}, rivals{레전드: {team 데려간 컴퓨터 팀, no, paid 낸 돈}}(없을 수도 있다), legLog[레전드 센터로 돌아간 기록], hof[명예의 전당: 끝난 리그마다 한 칸]
 * 나이와 능력치는 바뀌지 않는다. 장부의 src: start 시작 자금, prize 상금, sale 판매, buy 영입, legend 레전드, quiz 문제 풀이(나중에 연결), match 리그 한 경기(parts에 fee 수당, gate 입장료, wage 주급), wage 밀린 주급
 * debt 밀린 주급, fee{w,d} 이번 시즌에 이미 수당을 받은 승과 무 */
(function (root) {
  'use strict';
  const MIN = 20, CAP = 25 /* 내 선수단 최대 (레전드 제외) */, MAX = 32 /* 컴퓨터 팀 최대 */, GATE = 500000 /* 홈 경기 입장료 */, MIN_GK = 2, TRIES = 3, LEG_GAMES = 52, LEG_MAX = 3, START = 20000000, UNIT = 100000, M1 = 1000000;
  const GROUP = { GK: 'GK', CB: 'DF', LB: 'DF', RB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', LW: 'FW', RW: 'FW', ST: 'FW' }, NEED = { GK: 2, DF: 6, MF: 4, FW: 3 };
  const unit = v => Math.round(v / UNIT) * UNIT, group = p => GROUP[p.roles[0]];
  /* 승리 상금: 시작할 때 돈을 미리 빼고, 이기면 낸 돈 + 상금, 비기면 낸 돈을 돌려준다. 중간에 나가면 진 것과 같다 */
  const STAKES = [0, 500000, 1000000]; // 0은 고를 수 없고, 가진 돈이 50만보다 적을 때만 쓴다
  // [상대 전력 - 우리 전력, 이겼을 때 받는 배수]: 16팀을 1,400번 붙여서 잰 승률로 정했다
  const ODDS = [[-15, .1], [-12, .2], [-9, .35], [-6, .6], [-3, .8], [0, 1], [3, 1.3], [6, 1.6], [9, 2.2], [12, 4]];
  function odds(d) { if (d <= ODDS[0][0]) return ODDS[0][1]; for (let i = 1; i < ODDS.length; i++) if (d <= ODDS[i][0]) { const [a, x] = ODDS[i - 1], [b, y] = ODDS[i]; return x + (y - x) * (d - a) / (b - a); } return ODDS[ODDS.length - 1][1]; }
  const reward = (stake, d) => stake ? Math.max(UNIT, unit(stake * odds(d))) : 0;
  function bet(s, stake, gain, room) { delete s.bet; if (!STAKES.includes(stake) || !stake || s.money[s.me] < stake) return false; earn(s, 'bet', -stake, '승리 상금으로 낸 돈'); s.bet = { stake, gain, room: room || '' }; return true; }
  /** d: 골 차이(우리 - 상대). 늘어난 돈을 돌려준다. 건 돈이 없으면 null */
  function settle(s, d) { const b = s.bet; if (!b) return null; delete s.bet; if (d > 0) earn(s, 'bet', b.stake + b.gain, '승리 상금'); else if (d === 0) earn(s, 'bet', b.stake, '비겨서 돌려받음'); return d > 0 ? b.gain : d === 0 ? 0 : -b.stake; }
  const squad = t => PLAYERS.concat(LEGENDS).filter(p => p.team === t), own = t => PLAYERS.filter(p => p.team === t), byId = id => PLAYERS.find(p => p.id === id) || LEGENDS.find(p => p.id === id), form = t => TEAMS.find(q => q.id === t).formation;
  function hash(seed, text) { let h = (seed ^ 0x811C9DC5) >>> 0; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return FM.makeRng(h)(); }

  /* 경기 티켓: 하루 기본 횟수를 다 쓴 뒤에 한 장씩 쓴다. s.tk = {league, friendly} 가진 장수. 오늘 쓴 장수는 ui.js의 fm.day에 있다 */
  const TICKET = { league: 1500000, friendly: 1000000 }, HOLD = 3 /* 종류마다 모아 둘 수 있는 장수 */, USE = 2 /* 종류마다 하루에 쓸 수 있는 장수 */;
  const tickets = (s, k) => { const n = s && s.tk && s.tk[k]; return Number.isInteger(n) && n > 0 ? Math.min(n, HOLD) : 0; };
  /** 살 수 없는 까닭. 살 수 있으면 ''. studied: 오늘 훈련 상금을 받았는지 */
  const ticketBlocked = (s, k, studied) => !studied ? 'study' : tickets(s, k) >= HOLD ? 'full' : s.money[s.me] < TICKET[k] ? 'poor' : '';
  const setTicket = (s, k, n) => { s.tk = { league: tickets(s, 'league'), friendly: tickets(s, 'friendly'), [k]: n }; };
  function buyTicket(s, k, studied) { if (!Object.hasOwn(TICKET, k) || ticketBlocked(s, k, studied)) return false; setTicket(s, k, tickets(s, k) + 1); earn(s, 'ticket', -TICKET[k], k === 'league' ? '리그 티켓' : '대전 티켓'); return true; }
  function useTicket(s, k) { const n = tickets(s, k); if (!n) return false; setTicket(s, k, n - 1); return true; }

  function career() { const money = {}; TEAMS.forEach(t => money[t.id] = 0); return { money, moved: {}, nos: {}, ledger: [], hist: [], market: null, legends: {}, legLog: [] }; }
  /** 선수들의 현재 소속과 등번호를 시즌에 맞춘다. null이면 원래 소속 */
  function apply(s) {
    PLAYERS.forEach(p => { if (p.team0 === undefined) { p.team0 = p.team; p.no0 = p.no; } p.team = s && s.moved[p.id] || p.team0; p.no = s && s.nos[p.id] || p.no0; });
    LEGENDS.forEach(p => { if (p.no0 === undefined) p.no0 = p.no; const l = s && s.legends[p.id], r = s && s.rivals && s.rivals[p.id]; p.team = l ? s.me : r ? r.team : 'leg'; p.no = l ? l.no : r ? r.no : p.no0; });
  }
  function log(s, src, amt, text, parts) { const q = { no: s.no, src, amt, text }; if (parts) q.parts = parts; s.ledger.unshift(q); s.ledger.length = Math.min(s.ledger.length, 300); }
  /** 돈이 들어오는 유일한 통로. 문제 풀이 보상도 earn(s, 'quiz', 금액, 설명)으로 넣으면 된다. 밀린 주급이 있으면 먼저 갚는다 */
  function earn(s, src, amt, text, day) { // day를 주면 같은 날 같은 이름의 돈을 장부 한 줄로 모은다
    s.money[s.me] += amt; const o = day && s.ledger.find(q => q.day === day && q.src === src && q.text === text && q.no === s.no);
    if (o) o.amt += amt; else { log(s, src, amt, text); if (day) s.ledger[0].day = day; }
    if (amt > 0 && s.debt > 0) { const pay = Math.min(s.debt, s.money[s.me]); s.debt -= pay; s.money[s.me] -= pay; log(s, 'wage', -pay, '밀린 주급 갚기'); }
  }
  /** 리그 한 경기의 주급. 능력치가 높을수록 비싸고, 레전드는 대여비를 냈으니 받지 않는다 */
  const wage = p => p.legend ? 0 : Math.max(1, Math.round(Math.max(0, p.ovr - 60) ** 2 / 160)) * 10000;
  const wages = t => own(t).reduce((n, p) => n + wage(p), 0);
  /** 내 리그 경기가 끝나면 한 번: 수당과 입장료를 받고 주급을 준다. 모자란 주급은 밀린다(돈은 0 아래로 가지 않는다). d: 골 차이(우리 - 상대) */
  function payday(s, d, atHome, text) {
    const fee = d > 0 ? M1 : d === 0 ? 4 * UNIT : 0, gate = atHome ? GATE : 0, due = wages(s.me), old = s.debt || 0, f = s.fee || (s.fee = { w: 0, d: 0 });
    // 이 기능이 생기기 전에 치른 경기의 수당은 시즌 끝에 open()이 준다
    if (d > 0) f.w++; else if (d === 0) f.d++;
    const have = s.money[s.me] + fee + gate, pay = Math.min(have, due + old); s.money[s.me] = have - pay; s.debt = due + old - pay;
    log(s, 'match', fee + gate - pay, text, { fee, gate, wage: -pay }); return { fee, gate, due, old, pay, debt: s.debt, net: fee + gate - pay };
  }
  /** 이번 시즌 장부를 종류별로 더한다 */
  function book(s) { const o = {}; s.ledger.filter(q => q.no === s.no).forEach(q => { const l = q.parts || { [q.src]: q.amt }; for (const k in l) o[k] = (o[k] || 0) + l[k]; }); return o; }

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

  /* ---------- 명예의 전당: 끝난 리그의 우승팀, 득점왕, 도움왕 ----------
   * 한 칸 = { k 시즌 구별값, me 내 팀, rank 내 순위, champ 우승팀, pts 우승 승점(모르면 null), g·a { n 기록, l [[선수, 팀]], more 더 있는 공동 1위 수 } 또는 null }. 새 리그를 시작해도 이어진다 */
  const KEEP = 300, whole = (v, a) => Number.isInteger(v) && v >= a, tid = t => TEAMS.some(q => q.id === t);
  const okTop = t => t === null || !!t && whole(t.n, 1) && whole(t.more, 0) && Array.isArray(t.l) && t.l.length > 0 && t.l.length <= 3 && t.l.every(q => Array.isArray(q) && !!byId(q[0]) && (q[1] === null || tid(q[1])));
  const okHof = q => !!q && typeof q.k === 'string' && tid(q.me) && tid(q.champ) && whole(q.rank, 1) && q.rank <= TEAMS.length && (q.pts === null || whole(q.pts, 0)) && okTop(q.g) && okTop(q.a);
  const keyOf = s => `${s.seed}-${s.no}`;
  function best(s, key, old) { // 공동 1위는 세 명까지 적는다. old: 이적이 끝난 뒤라 그때의 팀을 알 수 없다
    const l = League.leaders(s, key, 999).filter(q => q.rank === 1); if (!l.length) return null;
    return { n: l[0].n, l: l.slice(0, 3).map(({ id }) => { const p = byId(id); return [id, p.legend ? s.legends[id] || !rivalOf(s, id) && !old ? s.me : old ? null : rivalOf(s, id).team : old ? null : s.moved[id] || p.team0 || p.team]; }), more: Math.max(0, l.length - 3) };
  }
  /** 지금까지의 기록. 리그가 끝났는데 아직 없으면 적는다. 예전 저장은 지난 시즌 기록(도움왕 없음)으로 채운다 */
  function honors(s) {
    if (!Array.isArray(s.hof)) s.hof = s.hist.filter(q => q && tid(q.champ) && !(s.market && q.no === s.no)).map(q => ({ k: `old-${q.no}`, me: s.me, rank: q.rank, champ: q.champ, pts: q.rank === 1 ? q.pts : null, g: q.top && byId(q.top) && q.goals > 0 ? { n: q.goals, l: [[q.top, null]], more: 0 } : null, a: null }));
    s.hof = s.hof.filter(okHof);
    if (League.done(s) && !s.hof.some(q => q.k === keyOf(s))) { const T = League.table(s); s.hof.push({ k: keyOf(s), me: s.me, rank: T.findIndex(r => r.id === s.me) + 1, champ: T[0].id, pts: T[0].pts, g: best(s, 'goals', !!s.market), a: best(s, 'assists', !!s.market) }); }
    if (s.hof.length > KEEP) s.hof = s.hof.slice(-KEEP);
    return s.hof;
  }

  /** 시즌을 마감하고 시장을 연다. 상금은 여기서 한 번만 지급된다. */
  function open(s) {
    if (s.market || !League.done(s)) return false; honors(s);
    const T = League.table(s), rank = T.findIndex(r => r.id === s.me) + 1, top = League.leaders(s, 'goals', 1)[0];
    T.forEach((r, i) => {
      const q = income(r, i + 1), f = s.fee || { w: 0, d: 0 };
      if (r.id === s.me) { earn(s, 'prize', q.prize, `${i + 1}위 상금`); const w = r.w - f.w, n = r.d - f.d; if (w > 0) earn(s, 'fee', w * M1, `${w}승 수당`); if (n > 0) earn(s, 'fee', n * 4 * UNIT, `${n}무 수당`); }
      else s.money[r.id] += q.prize + q.win + q.draw + Math.max(0, League.power(r.id) - 70) * 2 * M1;
    });
    s.hist.push({ no: s.no, champ: T[0].id, rank, pts: T[rank - 1].pts, top: top ? top.id : null, goals: top ? top.n : 0 });
    s.market = { seed: (s.seed ^ 0x5F3759DF) >>> 0, tries: {}, best: {}, done: {}, news: [] };
    rivalDeals(s, rank, T); aiDeals(s); return true;
  }
  /* ---------- 체험 모드 (관리자만): s.try가 있는 시즌에서만 된다. 진짜 리그와 따로 저장한다 ---------- */
  const TRY_CASH = 1000000000, TRY_AI = 150000000;
  /** 돈을 10억 유로까지 채운다 */
  function fill(s) { const n = TRY_CASH - s.money[s.me]; if (!s.try || n <= 0) return false; earn(s, 'try', n, '체험 돈 채우기'); return true; }
  /** 시즌 중에도 시장을 연다. 다른 팀도 선수를 살 수 있게 돈을 채워 준다 */
  function openTry(s) {
    if (!s.try || s.market || League.hasMine(s)) return false; TEAMS.forEach(t => { if (t.id !== s.me) s.money[t.id] = Math.max(s.money[t.id], TRY_AI); });
    s.try++; s.market = { seed: Math.imul(s.seed ^ s.try, 0x9E3779B1) >>> 0, tries: {}, best: {}, done: {}, news: [] }; return true; // 다른 팀끼리는 사고팔지 않는다. 체험하는 사람이 누구든 살 수 있어야 한다
  }
  /** 함께하는 레전드를 바로 돌려보낸다 */
  function dismiss(s, p) { if (!s.try || !s.legends[p.id]) return false; delete s.legends[p.id]; p.team = 'leg'; p.no = p.no0 || p.no; return true; }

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
  const full = s => own(s.me).length >= CAP;
  /** 영입할 수 없는 이유. 없으면 '' */
  function blocked(s, p) {
    if (s.market.done[p.id]) return '이번 이적 시장에서 이미 팀을 옮긴 선수예요.';
    if (s.debt > 0) return '밀린 주급을 다 갚아야 선수를 데려올 수 있어요.';
    if (full(s)) return `선수단은 ${CAP}명까지예요. 지금 ${own(s.me).length}명이라 먼저 ${own(s.me).length - CAP + 1}명을 팔아야 해요.`;
    if (!canLose(p.team, p, true)) return '이 팀은 그 포지션에 선수가 모자라 팔지 않아요.';
    if ((s.market.tries[p.id] || 0) >= TRIES) return '협상이 끝났어요. 다음 이적 시장에서 다시 시도하세요.';
    return '';
  }
  function offer(s, p, amt) {
    const why = blocked(s, p); if (why) return { ok: false, msg: why };
    if (amt > s.money[s.me]) return { ok: false, msg: '가진 돈보다 많이 제안할 수 없어요.' };
    const need = ask(s, p), from = p.team;
    if (amt >= need) {
      s.money[s.me] -= amt; s.money[from] += amt; log(s, 'buy', -amt, `${p.short} 영입`);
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
  /* ---------- 컴퓨터 팀의 레전드: 지난 시즌 RIVAL_TOP위 안의 컴퓨터 팀이 한 명씩, 한 시즌 동안 ----------
   * 내 팀이 그 순위 안에 들었거나 레전드와 함께할 때만 한다. RIVAL_MAX보다 비싼 레전드는 사람 몫으로 남긴다 */
  const RIVAL_TOP = 3, RIVAL_MAX = 60000000, rivalOf = (s, id) => s.rivals && s.rivals[id] || null;
  const okRivals = s => s.rivals === undefined || !!s.rivals && typeof s.rivals === 'object' && Object.keys(s.rivals).every(id => { const r = s.rivals[id]; return LEGENDS.some(p => p.id === id) && !(s.legends && s.legends[id]) && !!r && r.team !== s.me && TEAMS.some(t => t.id === r.team) && Number.isInteger(r.no) && r.no > 0 && r.no < 1000 && Number.isFinite(r.paid) && r.paid >= 0; });
  function rivalDeals(s, rank, T) {
    Object.keys(s.rivals || {}).forEach(id => { const p = byId(id); if (p) { p.team = 'leg'; p.no = p.no0 || p.no; } }); s.rivals = {}; // 지난 시즌에 함께한 레전드는 돌아간다
    if (rank > RIVAL_TOP && !Object.keys(s.legends).length) return;
    const rng = FM.makeRng((s.market.seed ^ 0x2545F491) >>> 0);
    T.slice(0, RIVAL_TOP).filter(r => r.id !== s.me).forEach(({ id: t }) => {
      const line = lineup(t); let best = null, bv = 0;
      for (const p of LEGENDS) { const w = rng(); if (p.team !== 'leg' || p.value > RIVAL_MAX || p.value > s.money[t]) continue; const v = gain(line, p) * (.5 + w); if (v > bv) { bv = v; best = p; } }
      if (!best) return; const no = seat(s, best, t);
      s.money[t] -= best.value; s.rivals[best.id] = { team: t, no, paid: best.value }; best.team = t; best.no = no; s.market.news.push({ id: best.id, from: 'leg', to: t, amt: best.value });
    });
  }
  /** 레전드는 자기 번호를 쓰고, 그 번호를 쓰던 선수가 바꾼다 (레전드끼리 겹치면 나중에 온 쪽이 바꾼다) */
  function seat(s, p, t) {
    const used = {}; squad(t).forEach(q => used[q.no] = 1); const no = p.no0 || p.no; if (!used[no]) return no;
    let n = 2; while (used[n]) n++; const q = squad(t).find(z => z.no === no); if (q.legend) return n; q.no = n; s.nos[q.id] = n; return no;
  }
  /* ---------- 레전드 센터: 리그 52경기 대여 ---------- */
  function hireBlocked(s, p) {
    if (s.legends[p.id]) return `함께하는 중이에요. 리그 ${s.legends[p.id].left}경기가 남았어요.`;
    if (Object.keys(s.legends).length >= LEG_MAX) return `레전드는 한 번에 ${LEG_MAX}명까지 함께할 수 있어요.`;
    if (s.debt > 0) return '밀린 주급을 다 갚아야 데려올 수 있어요.';
    if (s.money[s.me] < p.value) return '돈이 더 필요해요.';
    return '';
  }
  function hire(s, p) {
    if (!p.legend || hireBlocked(s, p)) return false;
    const r = rivalOf(s, p.id); if (r) { s.money[r.team] += r.paid; delete s.rivals[p.id]; p.team = 'leg'; } // 컴퓨터 팀에 있던 레전드도 같은 값에 데려온다. 그 팀은 낸 돈을 돌려받는다
    const no = seat(s, p, s.me);
    s.money[s.me] -= p.value; log(s, 'legend', -p.value, `레전드 ${p.short}`);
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
  function next(s, seed) { const n = League.create(s.me, seed, s.no + 1); for (const k of ['money', 'moved', 'nos', 'ledger', 'hist', 'legends', 'legLog']) n[k] = s[k]; if (s.debt) n.debt = s.debt; if (s.tk) n.tk = s.tk; if (s.try) n.try = s.try; if (s.rivals) n.rivals = s.rivals; n.hof = honors(s); return n; }

  root.Market = { okRivals, rivalOf, RIVAL_MAX, fill, openTry, dismiss, TRY_CASH, honors, TICKET, HOLD, USE, tickets, ticketBlocked, buyTicket, useTicket, CAP, GATE, wage, wages, payday, book, full, STAKES, odds, reward, bet, settle, START, LEG_GAMES, LEG_MAX, hireBlocked, hire, afterRound, own, MIN, MAX, TRIES, UNIT, career, apply, earn, income, open, ask, blocked, offer, bids, sellBlocked, sell, next, squad, lineup, gain, unit, group };
})(typeof window !== 'undefined' ? window : globalThis);
