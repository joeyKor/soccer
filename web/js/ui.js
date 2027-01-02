/* 화면: 첫 화면 → 팀 선택 → (리그) → 전술 → 경기 → 결과, 시즌이 끝나면 이적 시장 */
(function () {
  'use strict';
  const $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
  const app = $('#app'), dlg = $('#dlg'), BY = {}, TM = {}, SQ = {};
  PLAYERS.concat(LEGENDS).forEach(p => BY[p.id] = p); TEAMS.concat(LEGEND_TEAM).forEach(t => TM[t.id] = t);
  /** 리그에서는 이적한 선수단, 친선 경기에서는 원래 선수단을 쓴다 */
  function roster(s) { Market.apply(s); TEAMS.concat(LEGEND_TEAM).forEach(t => SQ[t.id] = Market.squad(t.id)); }
  const ROLE = { GK: '골키퍼', CB: '중앙 수비', LB: '왼쪽 수비', RB: '오른쪽 수비', DM: '수비형 미드필더', CM: '미드필더', AM: '공격형 미드필더', LW: '왼쪽 공격', RW: '오른쪽 공격', ST: '공격수' };
  const ATTR = { pac: '속도', sho: '슛', pas: '패스', def: '수비', sta: '체력', gk: '골키핑' };
  const OPT = { mentality: ['성향', ['수비적', '균형', '공격적']], press: ['압박', ['약하게', '보통', '강하게']], passing: ['패스', ['짧게', '균형', '길게']] };
  const S = { me: null, op: null, tac: null, speed: 1, names: false, mode: 'friendly', side: 0, season: null, pal: null, live: null }; let loop = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const on = FMView.textOn;
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  const won = v => { const m = Math.round(v / 1e4), e = Math.floor(m / 1e4), r = m % 1e4; return (e ? e + '억 ' : '') + (r ? r.toLocaleString() + '만 ' : '') + '유로'; };
  const VER = document.documentElement.dataset.ver || '';
  const PHOTO = !document.documentElement.hasAttribute('data-nophoto'); // 인터넷판은 사진 없이 등번호만 (tools/build_web.py)
  const av = p => `<span class="av${p.legend ? ' lg' : ''}" style="--tc:${TM[p.team].c1};--tx:${on(TM[p.team].c1)}">${p.no}${PHOTO ? `<img src="photos/${p.pic || p.id}.jpg" alt="" draggable="false" onerror="this.remove()">` : ''}</span>`;
  const power = t => League.power(t.id);
  /* 체험 모드(관리자만)에서는 모든 기록을 try. 칸에 따로 적는다. TRY는 저장하지 않으므로 새로고침하면 늘 진짜 리그로 돌아온다 */
  let TRY = false; const at = k => (TRY && k !== 'name' ? 'try.' : 'fm.') + k;
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(at(k))); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(at(k), JSON.stringify(v)); return true; } catch (e) { return false; } } };
  const home = () => TM[S.side ? S.op : S.me], away = () => TM[S.side ? S.me : S.op];
  function theme(t) { $('#homeBtn').hidden = false; const r = document.documentElement.style; r.setProperty('--c1', t ? t.c1 : '#13231b'); r.setProperty('--on1', on(t ? t.c1 : '#13231b')); }

  /* ---------- 하루에 할 수 있는 경기 수 ---------- */
  const LIMIT = { league: 3, friendly: 2 }; // friendly는 실시간 대전 (메뉴에서 뺀 친선 경기와 친구 팀 경기도 함께 센다)
  /** 수학 놀이마다 오늘 받은 상금. 나눠 적기 전(ar, sy가 없는 날)의 기록은 장부에서 찾는다 */
  const part = (q, k, d, text) => Number.isInteger(q[k]) && q[k] >= 0 ? q[k] : S.season ? S.season.ledger.filter(x => x.src === 'quiz' && x.day === d && x.text === text).reduce((n, x) => n + x.amt, 0) : 0;
  const day = () => { const n = new Date(), d = `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`, q = store.get('day') || S.day, num = v => Number.isInteger(v) && v > 0 ? v : 0; return q && q.d === d ? { d, league: num(q.league), friendly: num(q.friendly), quiz: num(q.quiz), ar: part(q, 'ar', d, '수식양궁 상금'), sy: part(q, 'sy', d, '심볼 로직 상금'), hanja: num(q.hanja), eng: num(q.eng), room: q.room, xl: num(q.xl), xf: num(q.xf), tl: num(q.tl), tf: num(q.tf) } : { d, league: 0, friendly: 0, quiz: 0, ar: 0, sy: 0, hanja: 0, eng: 0, xl: 0, xf: 0, tl: 0, tf: 0 }; }; // xl, xf: 관리자가 오늘만 더해 준 경기 수. tl, tf: 오늘 쓴 티켓
  const MORE = { league: 'xl', friendly: 'xf' }, USED = { league: 'tl', friendly: 'tf' }, most = k => { const q = day(); return LIMIT[k] + q[MORE[k]] + q[USED[k]]; };
  /** base: 티켓 없이 남은 횟수, usable: 오늘 쓸 수 있는 가진 티켓 */
  const base = k => Math.max(0, most(k) - day()[k]), usable = k => Math.min(Market.tickets(S.season, k), Math.max(0, Market.USE - day()[USED[k]])), left = k => TRY ? 99 : base(k) + usable(k);
  /** 경기를 시작할 때 센다. 중간에 나가도 돌려주지 않는다 */
  const count = (k, room) => { if (TRY) return; const q = day(); if (!base(k) && usable(k) && Market.useTicket(S.season, k)) { q[USED[k]]++; saveSeason(); } q[k]++; if (room) q.room = room; S.day = q; store.set('day', q); };
  const KIND = { league: '리그 경기', friendly: '실시간 대전' };
  const today = k => TRY ? '체험 중에는 하루 경기 수를 세지 않아요.' : left(k) ? `오늘 ${KIND[k]}를 ${left(k)}번 더 할 수 있어요.${usable(k) ? ` 티켓 ${usable(k)}장까지 더한 횟수예요.` : ''}`.replace('대전를', '대전을') : `오늘 할 수 있는 ${KIND[k]} ${most(k)}번을 모두 했어요. ${S.season && day()[USED[k]] < Market.USE ? '티켓이 있으면 더 할 수 있어요.' : '내일 다시 만나요!'}`;

  /* ---------- 훈련 (문제 풀이) ---------- */
  const QUIZ = 1500000, SUBJ = { math: 'quiz', hanja: 'hanja', eng: 'eng', ar: 'ar', sy: 'sy' }, HALF = { ar: 1, sy: 1 }, capOf = k => HALF[k] ? QUIZ / 2 : QUIZ; // 과목마다 하루에 받을 수 있는 상금. 수학은 수식양궁(ar)과 심볼 로직(sy)이 반씩이다. SUBJ는 fm.day에 적는 이름
  const quizLeft = k => { const q = day(), l = Math.max(0, capOf(k) - q[SUBJ[k]]); return HALF[k] ? Math.min(l, Math.max(0, QUIZ - q.quiz)) : l; };
  function training() {
    cancelAnimationFrame(loop); const s = S.season; theme(s ? TM[s.me] : null);
    Train.open({
      app, store, won, ask, cap: capOf, team: () => s ? TM[s.me].name : '', left: quizLeft, cash: cashOf, exit: start, seed: () => Math.floor(Math.random() * 4294967296), crumb: t => { $('#crumb').textContent = t; },
      reward(amt, text, k) { const g = s ? Math.min(amt, quizLeft(k)) : 0; if (!g) return 0; const q = day(); q[SUBJ[k]] += g; if (HALF[k]) q.quiz += g; S.day = q; store.set('day', q); Market.earn(s, 'quiz', g, text, q.d); saveSeason(); return g; }
    });
  }

  /* ---------- 친선전 내기 ---------- */
  const cashOf = () => S.season ? S.season.money[S.season.me] : 0;
  const stakeOf = () => S.season ? Math.max(...Market.STAKES.filter(v => v <= Math.min(S.stake || 1e6, Math.max(0, cashOf())))) : 0; // 고른 상금을 낼 수 없으면 낼 수 있는 만큼
  /** 필살기 보너스까지 넣은 가장 좋은 11명의 평균 */
  const might = (l, f) => { const q = FM.autoPick(l, f), by = {}; l.forEach(p => by[p.id] = p); return q.xi.reduce((n, id, i) => n + by[id].ovr * FM.star(by[id], FM.FORMATIONS[f][i].role), 0) / 11; };
  const gap = () => might(S.op === 'leg' ? SQ.leg.map(p => Object.assign({}, p, { legend: 0 })) : SQ[S.op], TM[S.op].formation) - might(SQ[S.me], TM[S.me].formation);
  const money = v => v ? won(v) : '상금 없이';
  function betBar(root, d, changed) { // d가 null이면 서로 같은 돈을 건다 (실시간 대전)
    const draw = () => {
      const st = stakeOf(); if (!S.season) { root.innerHTML = '<p class="dim">리그를 시작해 내 팀이 생기면 승리 상금을 정할 수 있어요.</p>'; return; }
      root.innerHTML = `<b>승리 상금을 골라요</b><div class="row">${Market.STAKES.filter(v => v).map(v => `<button type="button" class="btn" data-st="${v}" aria-pressed="${v === st}" ${v > cashOf() ? 'disabled' : ''}>${money(v)}</button>`).join('')}</div><p>${st ? `이기면 승리 상금 <b class="up">+${won(d === null ? st : Market.reward(st, d))}</b>, 지면 <b class="dn">-${won(st)}</b>, 비기면 그대로예요.${d === null ? '' : d > 1.5 ? ' 상대가 더 강해서 이기면 많이 받아요.' : d < -1.5 ? ' 상대가 더 약해서 이겨도 조금만 받아요.' : ''}` : `가진 돈이 ${won(Market.STAKES[1])}보다 적어서 승리 상금 없이 경기해요.`} <span class="dim">가진 돈 ${cashOf() ? won(cashOf()) : '0유로'}</span></p>`;
      $$('[data-st]', root).forEach(b => b.onclick = () => { S.stake = +b.dataset.st; draw(); changed && changed(); });
    }; draw();
  }

  /* ---------- 체력 ---------- */
  /** 리그에서 다음 경기를 시작할 때의 체력. 친선은 늘 100 */
  const conds = () => S.mode === 'league' && S.season ? S.season.cond : {};
  const condOf = id => conds()[id] === undefined ? 100 : conds()[id];
  const elv = e => e < 40 ? 'vlo' : e < 62 ? 'lo' : '';

  /* ---------- 선수 카드 ---------- */
  const lv = v => v >= 90 ? 'l5' : v >= 82 ? 'l4' : v >= 72 ? 'l3' : v >= 60 ? 'l2' : 'l1';
  const keys = p => Object.keys(ATTR).filter(k => k !== 'gk' || p.roles[0] === 'GK'); // 골키핑은 골키퍼에게만 보여준다
  const stats = p => `<div class="attrs">${keys(p).map(k => `<div><span>${ATTR[k]}</span><b class="${lv(p[k])}">${p[k]}</b></div>`).join('')}</div>`;
  const AVG = {}; // 같은 포지션 평균 (14팀 기준)
  PLAYERS.forEach(p => { const a = AVG[Market.group(p)] = AVG[Market.group(p)] || { n: 0 }; a.n++; Object.keys(ATTR).forEach(k => a[k] = (a[k] || 0) + p[k]); });
  const SKILL = [['gk', 86, '슈퍼 세이브'], ['pac', 88, '번개 같은 발'], ['sho', 86, '골 사냥꾼'], ['pas', 87, '패스 마법사'], ['def', 85, '철벽 수비'], ['sta', 88, '지치지 않는 체력']];
  const SPOT = { GK: [50, 92], LB: [14, 74], CB: [50, 78], RB: [86, 74], DM: [50, 60], CM: [50, 45], AM: [50, 30], LW: [15, 24], RW: [85, 24], ST: [50, 12] };
  function radar(p) {
    const ks = keys(p), n = ks.length, g = AVG[Market.group(p)], C = 110, R = 74, at = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [C + Math.cos(a) * r, C + Math.sin(a) * r]; };
    const poly = fn => ks.map((k, i) => at(i, fn(k)).map(v => v.toFixed(1)).join()).join(' '), sc = v => R * Math.max(.06, (v - 20) / 80);
    return `<svg class="rad" viewBox="0 0 220 214" role="img" aria-label="${ks.map(k => `${ATTR[k]} ${p[k]}`).join(', ')}">${[1, .75, .5, .25].map(q => `<polygon class="g" points="${poly(() => R * q)}"/>`).join('')}${ks.map((k, i) => { const [x, y] = at(i, R); return `<line class="g" x1="${C}" y1="${C}" x2="${x}" y2="${y}"/>`; }).join('')}
      <polygon class="me" points="${poly(k => sc(p[k]))}"/><polygon class="avg" points="${poly(k => sc(g[k] / g.n))}"/>${ks.map((k, i) => { const [x, y] = at(i, R + 18); return `<text x="${x}" y="${y + 4}" text-anchor="middle">${ATTR[k]}</text>`; }).join('')}</svg>`;
  }
  /** extra: 능력치 위에 끼워 넣을 내용 (레전드 센터의 영입 칸) */
  function playerInfo(id, extra) {
    const p = BY[id], t = TM[p.team], pd = $('#pd'), s = S.mode === 'league' ? S.season : null, lg = s && s.legends[id], stars = p.ovr >= 88 ? 5 : p.ovr >= 84 ? 4 : p.ovr >= 79 ? 3 : p.ovr >= 74 ? 2 : 1;
    const tags = SKILL.filter(([k, v]) => p[k] >= v && (k !== 'gk' || p.roles[0] === 'GK')).map(q => q[2]); if (p.roles.length > 2) tags.push('여러 자리 가능');
    const field = keys(p), g = AVG[Market.group(p)], best = field.slice().sort((a, b) => (p[b] - g[b] / g.n) - (p[a] - g[a] / g.n))[0];
    const rank = k => { const n = s[k][id] || 0; return n ? `리그 ${Object.keys(s[k]).filter(q => s[k][q] > n).length + 1}위` : ''; }, cell = (n, v, x) => `<div><span class="dim">${n}</span><b class="num">${v}</b>${x ? `<small>${x}</small>` : ''}</div>`;
    const spots = Object.keys(SPOT).filter(r => p.roles[0] === 'GK' ? r === 'GK' : r !== 'GK').map(r => { const q = FM.fit(p, r), c = p.roles[0] === r ? 'm1' : q === 1 ? 'm2' : q >= .9 ? 'm3' : 'm4'; return `<i class="${c}" style="left:${SPOT[r][0]}%;top:${SPOT[r][1]}%" title="${ROLE[r]}">${r}</i>`; }).join('');
    pd.innerHTML = `<button class="btn px" aria-label="닫기">닫기</button><div class="pc"><div class="pf ${p.legend ? 'gold' : ''}" style="--tc:${p.legend ? LEGEND_TEAM.c1 : t.c1};--tx:${p.legend ? "#f6d77a" : on(t.c1)}"><div class="pt"><strong class="num">${p.ovr}</strong><b>${p.roles[0]}</b></div><span class="bn num" aria-hidden="true">${p.no}</span>${av(p)}
        <h2>${esc(p.name)}</h2><p>${t.name}, ${p.no}번</p><div class="star" role="img" aria-label="별 ${stars}개">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></div></div>
      <div class="pb"><div class="ti pi">${cell('포지션', ROLE[p.roles[0]])}${p.legend ? cell('나라', p.nation) + cell('대여 가격', won(p.value)) : cell('나이', `${p.ageEst ? '약 ' : ''}${p.age}세`) + cell('몸값', won(p.value))}</div>
        ${extra || ''}${p.sp ? `<div class="spx"><small>필살기</small><b>${p.sp.n}</b><p>${esc(p.sp.t)}${['power', 'dribble', 'pass', 'header'].includes(p.sp.k) ? ' 골키퍼에게 막혀도 코너킥을 얻거나 공이 동료 쪽으로 튕겨요.' : ''} 한 경기에 ${FM.USES}번, 쓸 때마다 체력이 ${FM.COST} 줄어요.</p></div>` : ''}${s && p.team !== 'leg' ? `<div class="cnd"><span>지금 남은 체력</span><div class="bb"><i class="${condOf(id) < 80 ? 'vlo' : condOf(id) < 93 ? 'lo' : ''}" style="width:${condOf(id)}%"></i></div><b class="num">${condOf(id)}</b></div>` : ''}<div class="tags">${tags.map(q => `<span>${q}</span>`).join('')}<em>가장 돋보이는 능력: ${ATTR[best]}</em></div>
        <div class="pg"><div>${radar(p)}<p class="dim lgd">점선은 같은 포지션 선수들의 평균이에요.</p></div><div class="bars">${field.map(k => `<div><span>${ATTR[k]}</span><div class="bb"><i class="${lv(p[k])}" style="width:${p[k]}%"></i></div><b class="num">${p[k]}</b></div>`).join('')}</div></div>
        <div class="pg"><div><h3>뛸 수 있는 자리</h3><div class="mp">${spots}</div><p class="dim lgd"><i class="m1"></i>주 포지션 <i class="m2"></i>잘함 <i class="m3"></i>가능 <i class="m4"></i>서투름</p></div>
          <div>${p.legend && s && !lg && !s.goals[id] && !s.assists[id] ? '<h3>시즌 기록</h3><p class="dim">리그에서 뛰면 골과 도움이 여기에 쌓여요.</p>' : s ? `<h3>${s.no}번째 시즌 기록</h3><div class="ti rc">${cell('골', s.goals[id] || 0, rank('goals'))}${cell('도움', s.assists[id] || 0, rank('assists'))}</div>` : ''}${lg ? `<p class="note">우리 팀과 리그 ${lg.left}경기 더 함께해요. 지금까지 ${lg.g}골 ${lg.a}도움이에요.</p>` : ''}${s ? '' : '<h3>시즌 기록</h3><p class="dim">리그에서 골과 도움 기록을 볼 수 있어요.</p>'}</div></div></div></div>`;
    $('.px', pd).onclick = () => pd.close(); pd.onclick = e => { if (e.target === pd) pd.close(); };
    if (!pd.open) pd.showModal(); pd.scrollTop = 0;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-info]'); if (b) playerInfo(b.dataset.info); });

  /* ---------- 팀 선택 ---------- */
  function select(stage) {
    cancelAnimationFrame(loop); const pickOp = stage === 'op', me = TM[S.me];
    theme(pickOp ? me : null); $('#crumb').textContent = pickOp ? me.name : '';
    app.innerHTML = `<div class="row"><h1>${pickOp ? '누구와 경기할까요?' : TRY ? '체험할 팀을 골라요' : S.mode === 'league' ? '리그에서 어느 팀을 맡을까요?' : '어느 팀을 맡을까요?'}</h1><span class="sp"></span>${pickOp ? '<button class="btn" data-a="back">내 팀 다시 고르기</button><button class="btn" data-a="rand">아무 팀이나</button>' : ''}</div>
      <div class="teams">${(pickOp ? [LEGEND_TEAM].concat(TEAMS) : TRY ? TEAMS.slice().sort((a, b) => (b.id === kid) - (a.id === kid)) : TEAMS).map(t => {
      const stars = SQ[t.id].slice().sort((a, b) => b.ovr - a.ovr).slice(0, 4);
      return `<button class="team" data-t="${t.id}" ${pickOp && t.id === S.me ? 'disabled' : ''} style="--tc:${t.c1};--tc2:${t.c2};--tx:${on(t.c1)}"><b>${t.name}</b><small>${TRY && t.id === kid ? '진짜 리그에서 맡은 팀' : t.nation}</small><span class="stars">${stars.map(av).join('')}<span class="pw num" title="선발 평균 능력치">${power(t)}</span></span></button>`;
    }).join('')}</div>`;
    const go = id => { if (pickOp) { S.op = id; tactics(); } else if (TRY) newTry(id); else if (S.mode === 'league') newSeason(id, 1); else { S.me = id; S.side = 0; S.tac = load(id); select('op'); } scrollTo(0, 0); };
    $$('.team').forEach(b => b.onclick = () => go(b.dataset.t));
    if (pickOp) { $('[data-a=back]').onclick = () => select(); $('[data-a=rand]').onclick = () => { const l = TEAMS.filter(t => t.id !== S.me); go(l[Math.floor(Math.random() * l.length)].id); }; }
  }
  function load(id) {
    const s = ((S.mode === 'league' || S.pal) && store.get('ltac.' + id)) || store.get('tac.' + id), ok = s && FM.FORMATIONS[s.formation] && Array.isArray(s.xi) && s.xi.length === 11 && Array.isArray(s.bench);
    return ok ? mend(s, id) : Object.assign({ formation: TM[id].formation, mentality: 1, press: 1, passing: 1 }, FM.autoPick(SQ[id], TM[id].formation));
  }

  /** 떠난 선수의 자리만 남은 선수 중 가장 알맞은 선수로 채운다 */
  function mend(s, id) {
    const seen = {}, keep = q => BY[q] && SQ[id].includes(BY[q]) && !seen[q] ? (seen[q] = 1, q) : null, xi = s.xi.map(keep), bench = s.bench.map(keep).filter(Boolean).slice(0, 9), free = () => SQ[id].filter(p => !xi.includes(p.id));
    FM.FORMATIONS[s.formation].forEach((q, i) => { if (!xi[i]) xi[i] = free().sort((a, b) => b.ovr * FM.fit(b, q.role) - a.ovr * FM.fit(a, q.role))[0].id; });
    const out = bench.filter(q => !xi.includes(q)), rest = free().filter(p => !out.includes(p.id)).sort((a, b) => b.ovr - a.ovr), gk = p => p.roles[0] === 'GK';
    while (out.length < 9) { const i = out.some(q => gk(BY[q])) ? rest.findIndex(p => !gk(p)) : rest.findIndex(gk); out.push(rest.splice(Math.max(i, 0), 1)[0].id); }
    return Object.assign({}, s, { xi, bench: out });
  }

  /* ---------- 전술판 (경기 전 / 경기 중 공용) ---------- */
  // live = {energy:{id:값}, sent:Set, off:[id], left:남은 교체, startXi:[id]}
  function board(root, tac, live, changed, foe) {
    let sel = null, msg = '';
    const squad = SQ[S.me];
    const where = id => tac.xi.includes(id) ? 'xi' : tac.bench.includes(id) ? 'bench' : 'rest';
    const locked = id => live && (live.off.includes(id) || where(id) === 'rest');
    const energy = id => live ? (live.energy[id] === undefined ? condOf(id) : live.energy[id]) : S.mode === 'league' ? condOf(id) : null;
    const bar = id => { const e = energy(id); return e === null ? '' : `<span class="en" title="체력 ${Math.round(e)}"><i class="${live ? elv(e) : e < 80 ? 'vlo' : e < 93 ? 'lo' : ''}" style="width:${e}%"></i></span>`; };
    function swap(a, b) {
      msg = '';
      if (a === b) return;
      if (locked(a) || locked(b)) { msg = '이미 교체되어 나온 선수는 다시 뛸 수 없어요.'; return; }
      if (live && (live.sent.has(a) && where(b) !== 'xi' || live.sent.has(b) && where(a) !== 'xi')) { msg = '퇴장당한 선수는 교체할 수 없어요.'; return; }
      const L = { xi: tac.xi.slice(), bench: tac.bench.slice() }, wa = where(a), wb = where(b), ia = wa !== 'rest' && L[wa].indexOf(a), ib = wb !== 'rest' && L[wb].indexOf(b);
      if (wa !== 'rest') L[wa][ia] = b; if (wb !== 'rest') L[wb][ib] = a;
      if (live && L.xi.filter(id => !live.startXi.includes(id)).length > live.left) { msg = `교체는 한 경기에 ${FM.MAX_SUBS}명까지만 할 수 있어요.`; return; }
      tac.xi = L.xi; tac.bench = L.bench; changed && changed();
    }
    function pick(id) { if (sel && sel !== id) { swap(sel, id); sel = null; } else sel = sel === id ? null : id; draw(id); }
    function card(id) {
      const p = BY[id]; if (!p) return '<div class="card dim">선수를 누르면 능력치가 보여요. 이어서 다른 선수를 누르면 두 선수의 자리가 바뀌어요.</div>';
      return `<div class="card">${av(p)}<div style="flex:1"><h2>${esc(p.name)}</h2><div class="dim" style="font-size:13px">${p.roles.map(r => ROLE[r]).join(', ')} / ${p.legend ? `${p.nation} 레전드${S.season && S.season.legends[id] ? `, 리그 ${S.season.legends[id].left}경기 남음` : ''}` : `${p.ageEst ? '약 ' : ''}${p.age}세 / ${won(p.value)}`}</div>${stats(p)}<button class="lk" data-info="${p.id}">선수 카드 보기</button></div></div>`;
    }
    function draw(show) {
      const keep = $('.scroll', root) ? $('.scroll', root).scrollTop : 0, slots = FM.FORMATIONS[tac.formation], order = l => l.slice().sort((a, b) => (BY[b].roles[0] === 'GK') - (BY[a].roles[0] === 'GK') || BY[b].ovr - BY[a].ovr);
      const rest = order(squad.map(p => p.id).filter(id => where(id) === 'rest'));
      const line = id => { const p = BY[id]; return `<button class="pl ${sel === id ? 'sel' : ''}" data-p="${id}" draggable="true" ${locked(id) ? 'disabled' : ''}>${av(p)}<span><b>${esc(p.short)}</b><span class="dim num" style="font-size:12.5px">${p.no}번</span></span><span class="dim" style="font-size:13px">${p.roles.join('/')}</span><span class="ov num">${p.ovr}</span><span>${bar(id)}</span></button>`; };
      root.innerHTML = `<div class="board"><div><div class="pitch"><svg viewBox="0 0 68 84" preserveAspectRatio="none"><path d="M2 2H66V82H2ZM2 30H66M14 82V67H54V82M25 82V76H43V82M25 30A9 9 0 0 0 43 30"/></svg>
        ${slots.map((s, i) => { const id = tac.xi[i], p = BY[id], f = FM.fit(p, s.role), x = 50 + (s.y - .5) * 88, y = 92 - s.x * 99; return `<button class="tok ${sel === id ? 'sel' : ''} ${live && live.sent.has(id) ? 'out' : ''}" data-p="${id}" draggable="true" style="left:${x}%;top:${y}%">${av(p)}<span class="nm">${esc(p.short)}</span>${live && live.sent.has(id) ? '<span class="ro">퇴장</span>' : `<span class="ro ${f < 1 ? 'bad' : ''}" title="${f < 1 ? '제 포지션이 아니라 능력이 줄어요' : ROLE[s.role]}">${s.role} ${Math.round(p.ovr * f)}</span>`}${bar(id)}</button>`; }).join('')}</div></div>
        <div>${foe ? scout(foe) : ''}<div class="opts"><div><span>포메이션</span>${Object.keys(FM.FORMATIONS).map(f => `<button class="btn" data-f="${f}" aria-pressed="${f === tac.formation}">${f}</button>`).join('')}</div>
        ${Object.keys(OPT).map(k => `<div><span>${OPT[k][0]}</span>${OPT[k][1].map((n, i) => `<button class="btn" data-o="${k}" data-v="${i}" aria-pressed="${tac[k] === i}">${n}</button>`).join('')}</div>`).join('')}</div>
        ${card(show || sel)}<div class="msg" role="status">${msg}</div>
        <div class="list scroll"><h3>교체 선수${live ? ` (${live.left - tac.xi.filter(id => !live.startXi.includes(id)).length}명 더 교체 가능)` : ''}</h3>${order(tac.bench).map(line).join('')}${!live && rest.length ? `<h3>명단 제외</h3>${rest.map(line).join('')}` : ''}${live && live.off.length ? `<h3>교체되어 나온 선수</h3>${live.off.map(line).join('')}` : ''}</div></div></div>`;
      $('.scroll', root).scrollTop = keep; if (foe) $('details', root).ontoggle = e => { S.rules = e.target.open; };
      $$('[data-p]', root).forEach(b => {
        const id = b.dataset.p; b.onclick = () => pick(id);
        b.ondragstart = e => { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; };
        b.ondragover = e => e.preventDefault(); b.ondrop = e => { e.preventDefault(); const a = e.dataTransfer.getData('text/plain'); if (BY[a] && BY[a].team === S.me) { swap(a, id); sel = null; draw(a); } };
      });
      $$('[data-f]', root).forEach(b => b.onclick = () => { reform(tac, b.dataset.f, live); changed && changed(); draw(); });
      $$('[data-o]', root).forEach(b => b.onclick = () => { tac[b.dataset.o] = +b.dataset.v; changed && changed(); draw(show); });
    }
    draw(); return { draw };
  }
  /** 같은 11명을 새 포메이션에 맞게 다시 세운다 */
  function reform(tac, f) {
    const r = FM.autoPick(tac.xi.map(id => BY[id]), f); tac.formation = f; tac.xi = r.xi;
  }

  function tactics() {
    cancelAnimationFrame(loop); const me = TM[S.me], op = TM[S.op]; theme(me); $('#crumb').textContent = (S.mode === 'league' ? `${S.season.round + 1}라운드, ` : '') + `${home().name} 대 ${away().name}`;
    app.innerHTML = `<div class="row"><h1>${josa(op.name, '과', '와')}의 경기 준비</h1><span class="sp"></span><button class="btn" data-a="op">${S.mode === 'league' ? '리그로 돌아가기' : '상대 바꾸기'}</button><button class="btn" data-a="auto">자동 선발</button><button class="btn main" data-a="go">경기 시작</button></div>${S.mode === 'league' ? '<p class="dim" style="margin:0 0 10px">막대는 남은 체력이에요. 많이 뛴 선수는 쉬게 하면 회복해요. 자동 선발은 체력까지 보고 뽑아요.</p>' : '<section class="bet" id="bt"></section>'}<p class="note" id="dy">${today(S.mode === 'league' ? 'league' : 'friendly')}${tkBtn(S.mode === 'league' ? 'league' : 'friendly')}</p><div id="bd"></div>`;
    if (S.mode === 'league') { const l = SQ[S.op].filter(p => p.legend); if (l.length) $('#dy').insertAdjacentHTML('afterend', l.map(p => `<div class="rvn">${av(p)}<div><b>상대 팀에 레전드 ${josa(esc(p.short), '이', '가')} 있어요!</b><p>필살기 <b>${p.sp.n}</b>: ${esc(p.sp.t)}</p></div></div>`).join('')); }
    if (S.mode !== 'league') betBar($('#bt'), gap());
    shopLink(tactics); $('[data-a=go]').disabled = !left(S.mode === 'league' ? 'league' : 'friendly');
    if (S.mode !== 'league') S.seed = Math.floor(Math.random() * 4294967296);
    const save = () => S.pal || store.set((S.mode === 'league' ? 'ltac.' : 'tac.') + S.me, S.tac); const b = board($('#bd'), S.tac, null, save, rival());
    $('[data-a=op]').onclick = () => S.mode === 'league' ? hub() : S.pal ? pals() : select('op');
    $('[data-a=auto]').onclick = () => { Object.assign(S.tac, FM.autoPick(SQ[S.me], S.tac.formation, conds())); save(); b.draw(); };
    $('[data-a=go]').onclick = () => { if (!left(S.mode === 'league' ? 'league' : 'friendly')) return tactics(); save(); play(); }; // 자정이 지났거나 다른 창에서 했을 수 있어 한 번 더 본다
  }

  /* ---------- 전술 상성 ---------- */
  const CLUE = {
    mentality: ['뒤로 물러나 골문을 지켜요.', '공격과 수비에 골고루 힘을 써요.', '수비수까지 앞으로 나와서 뒤가 비어 있어요.'],
    press: ['달려들지 않고 멀리서 기다려요.', '적당히 다가와서 막아요.', '공을 잡으면 여럿이 바로 달려들어요.'],
    passing: ['가까운 동료에게 짧게 이어 가요.', '짧은 패스와 긴 패스를 섞어 써요.', '앞쪽으로 길게 뻥 차서 보내요.']
  };
  const RULES = [['성향', [['수비적', '공격적', '비어 있는 뒤로 역습해요'], ['공격적', '균형', '힘으로 밀어붙여요'], ['균형', '수비적', '서두르지 않고 빈틈을 찾아요']]],
    ['패스와 압박', [['긴 패스', '강한 압박', '달려드는 선수들 머리 위로 넘겨요'], ['강한 압박', '짧은 패스', '가까운 패스를 가로채요'], ['짧은 패스', '약한 압박', '편하게 공을 돌려요'], ['약한 압박', '긴 패스', '뒤에서 기다리다 끊어요']]]];
  const scout = t => `<div class="sct"><h3>${esc(t.name)}의 전술</h3>${Object.keys(OPT).map(k => `<div><span>${OPT[k][0]}</span><b>${OPT[k][1][t[k]]}</b><span class="dim">${CLUE[k][t[k]]}</span></div>`).join('')}
    <details ${S.rules ? 'open' : ''}><summary>무엇이 무엇을 이길까?</summary>${RULES.map(([n, l]) => `<h4>${n}</h4>${l.map(r => `<p><b>${r[0]}</b> → ${r[1]} <span class="dim">${r[2]}</span></p>`).join('')}`).join('')}<p class="dim">화살표 왼쪽이 이겨요. 보통 압박과 균형 패스는 유리하지도 불리하지도 않아요.</p></details></div>`;
  /** 경기가 끝난 뒤: 내 전술이 상대 전술에 얼마나 통했는지 */
  function review(M) {
    const c = M.sides[S.side].clashSum.map(v => v / M.tick), txt = [['성향 대결에서 앞섰어요.', '성향 대결에서 밀렸어요.'], ['우리 패스가 상대 압박을 잘 뚫었어요.', '우리 패스가 상대 압박에 자주 걸렸어요.'], ['우리 압박이 상대 패스를 잘 막았어요.', '상대 패스가 우리 압박을 잘 피했어요.']];
    const l = c.map((v, i) => Math.abs(v) < .25 ? '' : `<li class="${v > 0 ? 'up' : 'dn'}"><b>${v > 0 ? '통했어요' : '아쉬워요'}</b> ${txt[i][v > 0 ? 0 : 1]}</li>`).filter(Boolean);
    return `<div class="rev"><h3>전술 돌아보기</h3>${l.length ? `<ul>${l.join('')}</ul>` : '<p>양 팀 전술이 팽팽했어요.</p>'}</div>`;
  }
  const rival = () => S.pal ? { name: TM.pal.name, mentality: S.pal.mentality, press: S.pal.press, passing: S.pal.passing } : aiRival();
  const aiRival = () => { // 이번 상대의 전술. 리그는 경기마다 정해져 있고, 친선은 경기 준비에 들어올 때 정한다
    const a = League.aiSide(S.op, S.me, S.mode === 'league' ? League.matchSeed(S.season, S.season.round, League.myIndex(S.season)) : S.seed, conds());
    return { name: TM[S.op].name, mentality: a.mentality, press: a.press, passing: a.passing };
  };

  /** 올스타전에 나오는 20명. 경기마다 달라진다 */
  function allStars() {
    const n = { GK: 2, DF: 6, MF: 6, FW: 6 }, l = SQ.leg.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    return l.filter(p => n[Market.group(p)]-- > 0).map(p => Object.assign({}, p, { legend: 0 })); // 친선에서는 레전드 보정을 빼서 해볼 만하게
  }

  /* ---------- 경기 ---------- */
  function play() {
    const op = TM[S.op], H = home(), A = away(), K = FMView.kits(H, A), mine = S.side, league = S.mode === 'league';
    const lv = S.live, my = Object.assign({ players: SQ[S.me], ai: false, energy: conds() }, S.tac), ai = lv ? null : S.pal ? Object.assign({ players: SQ.pal, ai: true }, S.pal.tac) : Object.assign(League.aiSide(op.id, S.me, 0, conds()), rival());
    if (op.id === 'leg') { const l = allStars(); Object.assign(ai, { players: l }, FM.autoPick(l, op.formation)); }
    const M = FM.Match(lv ? lv.setup : { seed: league ? League.matchSeed(S.season, S.season.round, League.myIndex(S.season)) : Math.floor(Math.random() * 4294967296), sides: mine ? [ai, my] : [my, ai] });
    if (league) count('league');
    else if (!lv || day().room !== lv.code) { // 실시간 대전을 새로고침으로 이어 할 때는 다시 세지 않는다
      const st = lv ? (lv.side ? lv.opp : lv.out).bet : stakeOf(); count('friendly', lv && lv.code);
      if (S.season) { Market.bet(S.season, st, lv ? st : Market.reward(st, gap()), lv && lv.code); saveSeason(); }
    }
    const send = c => lv ? lv.cmd(c) : M.command(c); window.__match = M; // 점검용
    let prev = null, acc = 0, last = 0, paused = false, seen = 0, hide = 0;
    app.innerHTML = `<div class="score" style="--hc:${K[0].c};--hx:${on(K[0].c)};--ac:${K[1].c};--ax:${on(K[1].c)}"><div class="h">${H.name}</div><div class="m"><strong id="sc">0 : 0</strong><small id="ck">전반 1분</small></div><div class="a">${A.name}</div></div>
      <div class="match"><div><div class="field"><canvas aria-label="2D 경기 화면" role="img"></canvas><div id="bn"></div>${lv ? '<div id="to" hidden></div>' : ''}</div>
      <div class="row ctl">${lv ? '<button class="btn gold" id="tm">작전 시간</button>' : ''}${lv ? '' : '<button class="btn main" id="pz">일시정지</button>'}<button class="btn ${lv ? 'main' : ''}" id="tc">교체·전술</button><span class="sp"></span><button class="btn" id="nm" aria-pressed="${S.names}">이름 표시</button>${lv ? '<button class="btn" id="lx">나가기</button>' : `${[1, 2, 4].map(v => `<button class="btn" data-v="${v}" aria-pressed="${v === S.speed}">${v}배속</button>`).join('')}<button class="btn" id="sk">결과 바로 보기</button>`}</div></div>
      <div class="side"><div id="net" role="status"></div><div id="tip" role="status"></div><div id="sp"></div><div class="stats" id="st"></div><div class="feed" id="fd" aria-label="경기 중계"></div></div></div>`;
    const cv = $('canvas'), view = new FMView.View(cv, K), nm = id => BY[id].short;
    const snap = () => { const a = []; for (const s of M.sides) for (const q of s.pl) a.push({ x: q.x, y: q.y }); a.ball = { x: M.ball.x, y: M.ball.y, z: M.ball.z }; return a; };
    const say = { skill: e => `${e.side === mine ? '우리 팀' : '상대 팀'} 필살기! ${nm(e.id)}의 ${e.n}!`, goal: e => `골! ${josa(nm(e.id), '이', '가')} 넣었습니다.${e.assist ? ` 도움 ${nm(e.assist)}.` : e.pen ? ' 페널티킥.' : ''} ${e.score[0]} : ${e.score[1]}`, save: e => `${nm(e.id)}, ${nm(e.by)}의 슛을 막아냅니다.`, yellow: e => `${nm(e.id)}, 경고를 받습니다.`, red: e => `${nm(e.id)}, 퇴장입니다!`, penalty: () => '페널티킥이 선언됩니다!', sub: e => `${TM[BY[e.id].team].name} 교체: ${nm(e.out)} 대신 ${nm(e.id)}`, half: () => '전반전이 끝났습니다.', full: () => '경기가 끝났습니다.', tactic: e => e.side !== mine && e.auto ? `${josa(op.name, '이', '가')} 전술을 ${OPT.mentality[1][e.mentality]}으로 바꿨습니다!` : '', corner: e => `${[H, A][e.side].name}의 코너킥.`, shot: e => e.result === 'off' ? `${nm(e.id)}의 슛이 빗나갑니다.` : e.result === 'post' ? `${nm(e.id)}의 슛이 골대를 맞습니다!` : e.result === 'block' ? `${nm(e.id)}의 슛이 수비에 막힙니다.` : '' };
    function feed() {
      while (seen < M.events.length) {
        const e = M.events[seen]; if (e.type === 'shot' && !e.result && !M.finished) break; seen++;
        const t = say[e.type] && say[e.type](e); if (!t) continue;
        $('#fd').insertAdjacentHTML('afterbegin', `<p class="${e.type === 'goal' ? 'g' : e.type === 'skill' ? 'k' : ''}"><span>${e.min}'</span><span>${esc(t)}</span></p>`);
        if (e.type === 'skill') { const p = BY[e.id]; $('#bn').innerHTML = `<div class="goalb skb" style="--tc:#1d1a14;--tx:#ffd76a">${av(p)}<div><small>${e.side === mine ? '우리 팀' : '상대 팀'} ${esc(p.short)}의 필살기</small><b>${e.n}!</b></div></div>`; hide = performance.now() + Math.max(700, 1200 / S.speed); }
        if (e.type === 'goal') { const p = BY[e.id], T = TM[p.team]; $('#bn').innerHTML = `<div class="goalb" style="--tc:${T.c1};--tx:${on(T.c1)}">${av(p)}<div><b>골! ${esc(p.short)}</b>${T.name} ${e.min}분</div></div>`; hide = performance.now() + Math.max(800, 1600 / S.speed); }
      }
    }
    function hud() {
      $('#sc').textContent = M.score.join(' : '); $('#ck').textContent = M.finished ? '경기 종료' : `${M.half === 1 ? '전반' : '후반'} ${M.minute()}분`;
      $('#st').innerHTML = statRows(M); skills(); tip();
    }
    // 필살기 버튼: 내 팀 레전드가 있을 때만 보인다
    const mySp = Object.keys(M.sides[mine].sp); const went = {}, wait = id => lv && went[id] > performance.now(); let auto = !!store.get('auto'), spKey = '';
    if (lv) { lv.begin(M, () => { prev = snap(); M.step(); }); const l = lv.out.log.filter(c => c.type === 'auto').pop(); if (l) auto = l.on; }
    if (mySp.length && auto && !(lv && lv.out.log.length)) send({ type: 'auto', side: mine, on: true });
    function skills() {
      if (!mySp.length) return; const rest = !!lv && !!lv.stop, now = M.minute(), q = mySp.map(id => { const at = M.events.filter(e => e.type === 'skill' && e.id === id).map(e => e.min); return [id, M.ready(mine, id), wait(id), at, at.length > 0 && now - at[at.length - 1] < 7]; }), key = JSON.stringify([q, auto, rest]); if (key === spKey) return; spKey = key;
      // 칸 하나가 필살기 한 번: 썼으면 몇 분에 썼는지, 눌러 두었으면 준비 중, 아니면 안 씀
      const pips = (z, at) => Array.from({ length: FM.USES }, (_, i) => at[i] !== undefined ? `<i class="u">✓ ${at[i]}분에 씀</i>` : i >= FM.USES - z.left ? '<i class="r">안 씀</i>' : z.on ? '<i class="w">준비 중</i>' : '<i class="u">못 씀</i>').join('');
      $('#sp').innerHTML = `<div class="sph"><b>필살기</b><span class="dim">${FM.USES}번씩, 쓸 때마다 체력 ${FM.COST}</span></div><button class="asw" data-auto role="switch" aria-checked="${auto}"><i aria-hidden="true"></i><span><b>자동 ${auto ? '켜짐' : '꺼짐'}</b><small>${auto ? '알맞은 때에 저절로 써요.' : '쓰고 싶을 때 아래 선수를 누르세요.'}</small></span></button><div class="sps">${q.map(([id, z, w, at, hot]) => {
        const p = BY[id], can = z.on && !rest && !z.busy && !z.arm && z.left > 0 && !z.tired && !w, st = !z.on ? '경기장에 없어요' : z.busy ? '지금 쓰는 중!' : hot ? '방금 썼어요!' : z.arm ? '기회를 기다려요' : !z.left ? '모두 썼어요' : rest ? '작전 시간이 끝나면 써요' : z.tired ? '지쳐서 못 써요' : w ? '곧 준비해요' : '누르면 써요';
        return `<button class="spb ${z.on && (z.busy || hot) ? 'hot' : z.on && z.arm ? 'arm' : ''}" data-sk="${id}" title="${esc(p.sp.t)}" ${can ? '' : 'disabled'}>${av(p)}<span><b>${p.sp.n}</b><small>${esc(p.short)} <strong>${st}</strong></small><span class="pips">${pips(z, at)}</span></span></button>`; }).join('')}</div>`;
      $$('[data-sk]').forEach(b => b.onclick = () => { send({ type: 'skill', side: mine, id: b.dataset.sk }); b.disabled = true; if (lv) { went[b.dataset.sk] = performance.now() + 2500; skills(); } if (paused) pause(false); });
      $('[data-auto]').onclick = () => { auto = !auto; store.set('auto', auto); send({ type: 'auto', side: mine, on: auto }); skills(); };
    }
    // 지친 선수 교체 알림: 50분이 지나면 가장 지친 선수와 가장 알맞은 교체 선수를 보여준다
    const skip = {}; let tipKey = '';
    function advice() {
      const T = M.sides[mine]; if (lv && lv.stop || M.tick < 3300 || M.finished || T.subs >= FM.MAX_SUBS) return null;
      for (const a of T.pl.filter(a => !a.sent && a.energy < 50 && !skip[a.p.id] && M.slotOf(a).role !== 'GK').sort((x, y) => x.energy - y.energy)) {
        const role = M.slotOf(a).role, sc = (p, e) => p.ovr * FM.fit(p, role) * FM.drop(Math.max(0, e - 12)), c = T.bench.map(id => BY[id]).filter(p => p.roles[0] !== 'GK').sort((x, y) => sc(y, condOf(y.id)) - sc(x, condOf(x.id)))[0];
        if (c && sc(c, condOf(c.id)) > sc(a.p, a.energy)) return [a, c];
      }
      return null;
    }
    function tip() {
      const q = advice(), key = q ? q[0].p.id + q[1].id + Math.round(q[0].energy / 5) : ''; if (key === tipKey) return; tipKey = key;
      if (!q) { $('#tip').innerHTML = ''; return; } const [a, c] = q;
      $('#tip').innerHTML = `<p><b>${josa(a.p.short, '이', '가')} 지쳤어요!</b> ${esc(c.short)}으로 바꿀까요?</p>`.replace(`${esc(c.short)}으로`, esc(josa2(c.short))) + `<div class="tp">${av(a.p)}<span class="en"><i class="${elv(a.energy)}" style="width:${a.energy}%"></i></span><b>→</b>${av(c)}<span class="en"><i style="width:${condOf(c.id)}%"></i></span></div><div class="row"><button class="btn main" data-y>바꾸기</button><button class="btn" data-n>더 뛰게 하기</button><small class="dim num">${FM.MAX_SUBS - M.sides[mine].subs}명 교체 가능</small></div>`;
      $('[data-y]').onclick = () => { send({ type: 'sub', side: mine, out: a.p.id, in: c.id }); skip[a.p.id] = 1; $('#tip').innerHTML = ''; if (paused) pause(false); };
      $('[data-n]').onclick = () => { skip[a.p.id] = 1; tip(); };
    }
    const RATE = FM.TICKS / 60; // 1배속에서 한 경기 60초 (실시간 대전과 같다)
    let lastHud = 0;
    function frame(now) {
      if (!cv.isConnected) return;
      const dt = Math.min(now - (last || now), 100); last = now;
      if (lv) { lv.drive(now); acc = lv.stop ? 1 : lv.acc; if (stopped !== lv.stop) { stopped = lv.stop; stopped ? halted() : resumed(); } }
      else if (!paused) { acc += dt / 1000 * RATE * S.speed; while (acc >= 1 && !M.finished) { prev = snap(); M.step(); acc--; } }
      if (hide && now > hide) { $('#bn').innerHTML = ''; hide = 0; }
      view.draw(M, prev, paused ? 1 : Math.min(acc, 1), S.names, mine); feed();
      if (now - lastHud > 200) { hud(); if (lv) { line(); clock(); } lastHud = now; }
      if (M.finished) { hud(); setTimeout(() => { if (cv.isConnected) result(M); }, 900); return; }
      loop = requestAnimationFrame(frame);
    }
    /* 작전 시간: 두 감독이 함께 전술을 바꾼다. 바꾼 내용은 경기가 다시 시작될 때 상대에게 보인다 */
    let stopped = null, open = null, plan = null, toKey = '', miss = 0; // open 열려 있는 전술 창 { put 바꾼 것 보내기, close }
    const whose = () => lv.stop.side === mine ? '내 작전 시간' : `${op.name} 작전 시간`;
    function halted() { plan = null; if (!dlg.open) $('#tc').onclick(); clock(); }
    function resumed() { if (open) { open.put(); open.close(); } plan = null; clock(); }
    function finish() { if (open) { open.put(); open.close(); } lv.ready(); clock(); }
    function clock() {
      const z = lv.stop, me = z && lv.readyOf(mine), sec = z ? Math.ceil(lv.rest()) : 0, b = $('#tm'); if (!b) return;
      const t = lv.used[mine] ? '작전 시간 다 씀' : lv.calling() ? '곧 멈춰요' : '작전 시간'; if (b.textContent !== t) b.textContent = t; b.disabled = !lv.canTime();
      if (lv.missed > miss) { miss = lv.missed; $('#fd').insertAdjacentHTML('afterbegin', `<p><span>${M.minute()}'</span><span>친구가 먼저 작전 시간을 불렀어요. 내 작전 시간은 그대로 남아 있어요.</span></p>`); }
      const key = z ? `${z.tick}/${me}/${lv.solo || lv.readyOf(1 - mine)}` : '', el = $('#to');
      if (key !== toKey) {
        toKey = key; el.hidden = !z;
        el.innerHTML = z ? `<b>${esc(whose())}</b><strong class="num"></strong><p>${me ? '나는 준비를 마쳤어요.' : '교체와 전술을 바꿀 수 있어요.'}<br>${lv.solo ? '친구와 연결이 끊겼어요.' : lv.readyOf(1 - mine) ? '친구는 준비를 마쳤어요.' : '친구는 작전을 짜는 중이에요.'}</p><div class="row"><button class="btn" data-a="tc">교체·전술</button>${me ? '' : '<button class="btn main" data-a="rd">준비 끝</button>'}</div>` : '';
        if (z) { $('[data-a=tc]', el).onclick = () => $('#tc').onclick(); if (!me) $('[data-a=rd]', el).onclick = finish; }
      }
      if (z) $('strong', el).textContent = sec;
      if (open) { const n = $('#ln'); n.className = z ? 'lnt' : 'dim'; n.innerHTML = z ? `<b>${esc(whose())}</b> <strong class="num">${sec}초</strong> 남았어요. ${lv.solo ? '' : lv.readyOf(1 - mine) ? '친구는 준비를 마쳤어요. ' : ''}시간이 다 되면 바꾼 대로 시작해요.` : '이 창을 보는 동안에도 경기가 계속돼요. 천천히 바꾸고 싶으면 작전 시간을 부르세요.'; $('[data-a=ok]', dlg).textContent = z ? '준비 끝' : '적용하기'; $('[data-a=x]', dlg).textContent = z ? '경기장 보기' : '취소'; }
    }
    if (lv) $('#tm').onclick = () => { lv.time(); clock(); };
    // 실시간 대전의 연결 상태
    function line() {
      const w = lv.wait(), t = lv.solo ? '친구와 연결이 끊겼어요. 남은 시간은 컴퓨터가 친구 팀을 맡아요.' : w > 1.5 ? `친구의 신호를 기다리고 있어요. ${Math.max(0, Math.ceil(lv.LOST - w))}초 뒤에는 컴퓨터가 맡아요.` : '';
      if ($('#net').textContent !== t) $('#net').textContent = t;
    }
    const pause = v => { if (lv) return; paused = v; $('#pz').textContent = v ? '계속하기' : '일시정지'; };
    if (lv) $('#lx').onclick = () => ask('대전에서 나갈까요?', `나가면 다시 들어올 수 없고, 친구는 컴퓨터와 남은 경기를 해요.${S.season && S.season.bet ? ' 상금으로 낸 돈은 돌려받지 못해요.' : ''}`, '나가기', () => lv.quit());
    else $('#pz').onclick = () => pause(!paused);
    $('#nm').onclick = e => { S.names = !S.names; e.target.setAttribute('aria-pressed', S.names); };
    $$('[data-v]').forEach(b => b.onclick = () => { S.speed = +b.dataset.v; $$('[data-v]').forEach(q => q.setAttribute('aria-pressed', q === b)); });
    if (!lv) $('#sk').onclick = () => { cancelAnimationFrame(loop); M.command({ type: 'auto', side: mine, on: true, subs: true }); M.runToEnd(); // 바로 보기에서는 남은 필살기와 교체를 알아서 쓴다
      result(M); };
    $('#tc').onclick = () => {
      const was = paused; pause(true); const T = M.sides[mine], xi = new Array(11); T.pl.forEach(a => xi[a.slot] = a.p.id);
      const tac = plan ? JSON.parse(plan) : { formation: T.formation, mentality: T.mentality, press: T.press, passing: T.passing, xi, bench: T.bench.slice() };
      const live = { energy: {}, sent: new Set(T.pl.filter(a => a.sent).map(a => a.p.id)), off: T.off.slice(), left: FM.MAX_SUBS - T.subs, startXi: xi.slice() }; T.pl.forEach(a => live.energy[a.p.id] = a.energy);
      dlg.className = ''; dlg.innerHTML = `<div class="row"><h2>교체와 전술 (${M.minute()}분, ${M.score.join(' : ')})</h2><span class="sp"></span><button class="btn" data-a="x">취소</button><button class="btn main" data-a="ok">${lv ? '적용하기' : '적용하고 계속'}</button></div>${lv ? '<p class="dim" id="ln"></p>' : ''}<div id="lb"></div>`;
      board($('#lb'), tac, live, null, Object.assign({ name: op.name }, ...Object.keys(OPT).map(k => ({ [k]: M.sides[1 - mine][k] })))); dlg.showModal();
      const same = JSON.stringify(tac), close = () => { dlg.onclose = null; open = null; if (dlg.open) dlg.close(); pause(was); };
      const put = () => { const now = JSON.stringify(tac); if (lv && now === same) return; send({ type: 'lineup', side: mine, formation: tac.formation, xi: tac.xi, mentality: tac.mentality, press: tac.press, passing: tac.passing }); if (lv && lv.stop) plan = now; };
      if (lv) { open = { put, close }; clock(); }
      dlg.onclose = close; $('[data-a=x]', dlg).onclick = close;
      $('[data-a=ok]', dlg).onclick = () => { if (lv && lv.stop) return finish(); put(); close(); pause(false); };
    };
    hud(); loop = requestAnimationFrame(frame); scrollTo(0, 0);
  }
  function statRows(M) {
    const a = M.sides[0].stats, b = M.sides[1].stats, t = a.poss + b.poss || 1, h = Math.round(a.poss / t * 100), pc = s => s.passes ? Math.round(s.passOk / s.passes * 100) + '%' : '-';
    return [[h + '%', '점유율', 100 - h + '%'], [a.shots, '슛', b.shots], [a.onTarget, '유효 슛', b.onTarget], [pc(a), '패스 성공', pc(b)], [a.corners, '코너킥', b.corners], [a.fouls, '반칙', b.fouls]].map(r => `<b>${r[0]}</b><span>${r[1]}</span><b>${r[2]}</b>`).join('');
  }

  /* ---------- 결과 ---------- */
  const cash0 = v => v ? won(v) : '0유로', plus = v => (v < 0 ? '-' : '+') + cash0(Math.abs(v));
  const payCard = q => `<section class="pay"><h2>이번 경기에서 번 돈과 쓴 돈</h2><div>${[[q.fee > 5e5 ? '승리 수당' : '무승부 수당', q.fee], ['홈 경기 입장료', q.gate], [q.old && q.pay > q.due ? '선수 주급 (밀린 주급도 함께)' : '선수 주급', -q.pay]].filter(x => x[1]).map(([n, v]) => `<span>${n}<b class="num ${v < 0 ? 'neg' : ''}">${plus(v)}</b></span>`).join('')}<span class="tot">${q.net < 0 ? '줄어든 돈' : '늘어난 돈'}<b class="num ${q.net < 0 ? 'neg' : ''}">${cash0(Math.abs(q.net))}</b></span></div><p>가진 돈은 <b>${cash0(cashOf())}</b>예요.${q.debt ? ` 돈이 모자라 주급 <b class="neg">${won(q.debt)}</b>가 밀렸어요. 다음에 번 돈으로 먼저 갚아요.` : ''}</p></section>`;
  function result(M) {
    if (!app.contains($('canvas'))) return; // 그 사이 다른 화면으로 나간 경우
    if (dlg.open) dlg.close();
    const H = home(), A = away(), [x, y] = M.score, K = FMView.kits(H, A), d = (x - y) * (S.side ? -1 : 1), league = S.mode === 'league';
    const pay = league ? League.record(S.season, M) : null; if (league) saveSeason();
    const paid = !league && S.season && (!S.live || S.season.bet && S.season.bet.room === S.live.code) ? Market.settle(S.season, d) : null; if (paid !== null) saveSeason();
    const purse = paid === null ? '' : `<p class="purse ${paid > 0 ? 'w' : paid < 0 ? 'l' : ''}">${paid > 0 ? `승리 상금 <b>${won(paid)}</b>를 받았어요!` : paid < 0 ? `경기에 져서 <b>${won(-paid)}</b>를 상대에게 주었어요.` : '비겨서 상금으로 낸 돈을 돌려받았어요.'} 가진 돈은 ${cashOf() ? won(cashOf()) : '0유로'}예요.</p>`;
    const rate = id => { const q = M.pstats[id]; return Math.max(3, Math.min(10, q.r + (M.score[q.side] > M.score[1 - q.side] ? .35 : M.score[q.side] < M.score[1 - q.side] ? -.25 : 0))); };
    const best = Object.keys(M.pstats).sort((a, b) => rate(b) - rate(a))[0], goals = s => M.events.filter(e => e.type === 'goal' && e.side === s).map(e => `${BY[e.id].short} ${e.min}'${e.pen ? ' (PK)' : ''}`).join(', ');
    const came = {}; M.events.filter(e => e.type === 'sub').forEach(e => came[e.id] = e); // 교체로 들어온 선수
    const byCoach = M.log.filter(c => c.type === 'sub' && c.side === S.side && c.auto).length;
    const tbl = (t, s) => { const all = Object.keys(M.pstats).filter(id => M.pstats[id].side === s).sort((a, b) => rate(b) - rate(a)), on2 = all.filter(id => came[id]); return `<div class="list"><h3>${t.name} 선발</h3>${rows(all.filter(id => !came[id]))}${on2.length ? `<h3>교체로 들어온 선수</h3>${s === S.side && byCoach ? `<p class="dim cm">결과 바로 보기를 눌러서 코치가 지친 선수 ${byCoach}명을 바꿨어요.</p>` : ''}${rows(on2)}` : ''}</div>`; };
    const rows = l => l.map(id => { const q = M.pstats[id], p = BY[id], n = [q.goals && `골 ${q.goals}`, q.assists && `도움 ${q.assists}`, q.saves && `선방 ${q.saves}`, q.skills && `필살기 ${q.skills}`, q.red ? '퇴장' : q.yellow && '경고'].filter(Boolean).join(', '); return `<button class="pl" data-info="${id}">${av(p)}<span><b>${esc(p.short)}</b>${came[id] ? `<span class="dim" style="font-size:12.5px">${came[id].min}분, ${esc(BY[came[id].out].short)} 대신</span>` : ''}</span><span class="dim" style="font-size:13px">${n}</span><span class="ov num">${rate(id).toFixed(1)}</span></button>`; }).join('');
    app.innerHTML = `<div class="row"><h1>${d > 0 ? '이겼습니다!' : d < 0 ? '아쉽게 졌습니다' : '비겼습니다'}</h1><span class="sp"></span>${S.live ? '<button class="btn main" data-a="lv">새 대전 하기</button>' : league ? '<button class="btn main" data-a="hub">순위표 보기</button>' : left('friendly') ? '<button class="btn" data-a="op">다른 상대</button><button class="btn main" data-a="re">다시 경기</button>' : '<button class="btn main" data-a="hm">홈으로</button>'}</div>
      <div class="score" style="margin-top:16px;--hc:${K[0].c};--hx:${on(K[0].c)};--ac:${K[1].c};--ax:${on(K[1].c)}"><div class="h">${H.name}</div><div class="m"><strong>${x} : ${y}</strong><small>경기 종료</small></div><div class="a">${A.name}</div></div>
      <div class="row" style="margin:8px 0 16px;justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><span style="flex:1;text-align:right">${goals(0)}</span><span style="width:90px"></span><span style="flex:1">${goals(1)}</span></div>
      ${pay ? payCard(pay) : ''}${purse}${review(M)}<div class="res"><button class="card" style="margin:0" data-info="${best}">${av(BY[best])}<div><span class="dim">오늘의 선수</span><h2>${esc(BY[best].name)}</h2><span>${TM[BY[best].team].name}, 평점 ${rate(best).toFixed(1)}</span></div></button><div class="stats">${statRows(M)}</div>${tbl(H, 0)}${tbl(A, 1)}</div>`;
    scrollTo(0, 0);
    if (S.live) {
      const R = S.live, note = t => $('.score').insertAdjacentHTML('beforebegin', `<p class="note">${t}</p>`); let told = false;
      $('[data-a=lv]').onclick = () => { R.leave(); S.live = null; lobby(); };
      R.news = () => { const e = R.opp && R.opp.end; if (told || R.solo || !e) return; told = true; if (e.sum !== R.out.end.sum) note('두 화면의 경기가 서로 달라졌어요. 둘 다 새로고침한 다음 다시 해 주세요.'); R.close(); };
      if (R.solo) { note('친구와 연결이 끊겨서 남은 시간은 컴퓨터가 친구 팀을 맡았어요.'); R.close(); } else R.news(); return;
    }
    if (league) { $('[data-a=hub]').onclick = hub; return; }
    if ($('[data-a=hm]')) { $('[data-a=hm]').onclick = start; return; }
    $('[data-a=op]').onclick = () => S.pal ? pals() : select('op'); $('[data-a=re]').onclick = tactics;
  }

  /* ---------- 첫 화면 ---------- */
  const coach = () => { const n = S.name || store.get('name'); return typeof n === 'string' ? n.trim().slice(0, 10) : ''; };
  /** 경기장 배경(title.js) 위에 내용을 얹는다. 게임을 켠 뒤 처음 한 번은 시작 버튼만 보이고, 누르면 슛과 함께 내용이 나온다 */
  function stage(html, t, ready) {
    cancelAnimationFrame(loop); theme(null); $('#homeBtn').hidden = true; $('#crumb').textContent = ''; const wait = !S.open;
    app.innerHTML = `<section class="gh${wait ? ' wait' : ''}"><canvas class="sc" aria-hidden="true"></canvas><h1 class="sr">Math Soccer</h1>${wait ? '<button class="go1" data-a="st">시작하기</button>' : ''}<div class="gh-in">${html}</div></section>`;
    const box = $('.gh'), c1 = t ? t.c1 : '#0f6b45', any = l => l[Math.floor(Math.random() * l.length)], n = () => 2 + Math.floor(Math.random() * 8), words = [];
    for (let i = 0; i < 6; i++) { const a = n(), b = n(), c = n(), h = any(HANJA[2].list), e = any(English.ALL); words.push(i % 2 ? `${a} × ${b} = ${a * b}` : `(${a} + ${b}) × ${c} = ${(a + b) * c}`, `${h[0]} ${h[1]}`, `${e.w} ${e.m}`); }
    const sc = Title.scene($('.sc'), { c1, fg: on(c1) === '#fff' || on(c1) === '#ffffff' ? '#ffffff' : '#13231b', flags: TEAMS.map(q => [q.c1, q.c2]), words, wait });
    if (!wait) ready(); else { const st = $('.go1'); box.onclick = () => { if (!box.isConnected) return; box.onclick = null; st.disabled = true; sc.kick(() => { S.open = true; if (!box.isConnected) return; box.classList.remove('wait'); st.remove(); ready(); }); }; st.focus({ preventScroll: true }); }
    scrollTo(0, 0);
  }
  /** 감독 이름 정하기. 이 기기에 저장하고, 실시간 대전 방에 들어갈 때만 상대에게 보낸다. after: 정한 뒤 돌아갈 화면 */
  function naming(after) {
    const old = coach(), back = typeof after === 'function' ? after : start;
    stage(`<div class="gh-n"><h2>${old ? '감독 이름 바꾸기' : '감독님, 이름을 알려 주세요'}</h2><form id="nf"><label for="ni">감독 이름 (10글자까지)</label><input id="ni" maxlength="10" autocomplete="off" spellcheck="false" value="${esc(old)}"><button class="btn main">${old ? '바꾸기' : '감독 시작하기'}</button></form><p class="note" id="nn" role="status" hidden></p><p class="dim">이름은 이 기기에 저장돼요. 실시간 대전을 할 때는 상대에게도 보이니, 성까지 쓰지 말고 별명처럼 지어 주세요.</p>${old ? '<button class="lk" data-a="bk">바꾸지 않고 돌아가기</button>' : ''}</div>`, S.season && TM[S.season.me], () => $('#ni').focus({ preventScroll: true }));
    if (old) $('[data-a=bk]').onclick = () => back();
    $('#nf').onsubmit = e => { e.preventDefault(); const n = $('#ni').value.replace(/\s+/g, ' ').trim(); if (!n) { $('#nn').textContent = '이름을 한 글자 이상 적어 주세요.'; $('#nn').hidden = false; return; } S.name = n; store.set('name', n); back(); };
  }
  function start() {
    if (TRY) { const q = store.get('season'); S.pal = null; S.season = League.valid(q) && q.try ? q : null; if (S.season) return hub(); S.mode = 'league'; roster(null); return select(); }
    const q = League.upgrade(store.get('season')), ok = League.valid(q); S.pal = null; S.season = ok ? q : null; if (S.live) { S.live.leave(); S.live = null; }
    const best = id => SQ[id].slice().sort((a, b) => b.ovr - a.ovr)[0]; let big = '';
    if (ok) {
      roster(q); const t = TM[q.me], rank = League.table(q).findIndex(r => r.id === q.me) + 1, play = !q.market && !League.done(q) && !League.hasMine(q), m = play && q.fixtures[q.round][League.myIndex(q)], h = m && m[0] === q.me, op = m && TM[m[h ? 1 : 0]];
      big = `<button class="gt big" data-a="go" style="--tc:${t.c1};--tx:${on(t.c1)}"><small>리그 이어하기</small><b>${t.name}</b><span>${q.no}번째 시즌${q.round ? `, ${League.done(q) ? '최종' : '현재'} ${rank}위` : ''}</span><span class="vs">${av(best(q.me))}${op ? `<i>대</i>${av(best(op.id))}<em>${q.round + 1}라운드 ${h ? '홈' : '원정'} 경기<br><b>${op.name}</b></em>` : `<em><b>${q.market ? '이적 시장이 열려 있어요' : League.done(q) ? '시즌이 끝났어요' : '다른 팀 경기가 남았어요'}</b></em>`}</span><span class="lf">${left('league') ? `오늘 ${left('league')}경기 더 할 수 있어요` : '오늘 리그 경기를 모두 했어요'}</span></button>`;
    } else big = `<button class="gt big" data-a="new" style="--tc:#0f6b45;--tx:#fff"><small>여기서 시작해요</small><b>새 리그 시작</b><span>${TEAMS.length}팀 가운데 내 팀을 고르고 ${League.ROUNDS}라운드를 치러요.</span><span class="vs">${['mci', 'bar', 'rma', 'bay'].map(id => TM[id] && SQ[id] ? av(best(id)) : '').join('')}</span><span class="lf">시작 자금 ${won(Market.START)}</span></button>`;
    roster(null); S.season = ok ? q : null; if (!coach()) return naming();
    const pz = k => quizLeft(k) ? won(quizLeft(k)) : '완료';
    stage(`<div class="hud"><button data-a="nm" aria-label="${esc(coach())} 감독, 이름 바꾸기"><b>${esc(coach())}</b> 감독</button>${ok ? `<span><i>가진 돈 </i><b class="num">${cash0(cashOf())}</b></span>` : ''}</div>
      ${q && !ok ? `<p class="note">리그가 ${TEAMS.length}팀으로 바뀌어 예전 리그는 이어서 할 수 없어요. 새 리그를 시작해 주세요.</p>` : ''}<div class="gg">${big}
      <button class="gt tr1" data-a="tn"><b>훈련</b><span>문제를 풀어 선수 살 돈을 벌어요.</span><span class="art" aria-hidden="true">7×8<i class="hj">學</i></span><span class="lf">오늘 남은 상금<br>수학 ${pz('math')}<br>한자 ${pz('hanja')}<br>영어 ${pz('eng')}</span></button>
      <button class="gt du" data-a="lv"><b>실시간 대전</b><span>방 코드로 만나 친구와 겨뤄요.</span><span class="art" aria-hidden="true">1:1</span><span class="lf">${left('friendly') ? `오늘 ${left('friendly')}번 더 할 수 있어요` : '오늘 대전을 모두 했어요'}</span></button>
      ${ok ? `<button class="gt sh" data-a="sh"><b>상점</b><span>티켓을 사면 경기를 더 할 수 있어요.</span><span class="lf">리그 티켓 ${Market.tickets(q, 'league')}장<br>대전 티켓 ${Market.tickets(q, 'friendly')}장</span></button>` : ''}</div>
      <div class="gl">${ok ? '<button data-a="fm">명예의 전당</button>' : ''}<button data-a="set">설정</button></div>`, ok && TM[q.me], () => {});
    const fresh = () => { S.mode = 'league'; select(); }, t = ok && TM[q.me];
    $('[data-a=nm]').onclick = naming; $('[data-a=tn]').onclick = training; $('[data-a=set]').onclick = setup; if (ok) { $('[data-a=go]').onclick = hub; $('[data-a=sh]').onclick = () => shop(start); $('[data-a=fm]').onclick = () => fame(start); }
    const again = () => ok ? ask('새 리그를 시작할까요?', `${t.name}의 ${q.no}번째 시즌 기록과 선수단, 돈이 지워지고 되돌릴 수 없어요. 명예의 전당 기록은 남아요.`, '지우고 새로 시작', fresh) : fresh();
    if (!ok) $('[data-a=new]').onclick = again;
    function setup() { // 자주 쓰지 않는 메뉴는 여기에 모은다
      const L = [ok && ['새 리그 시작', '지금 리그를 지우고 처음부터 해요.', again], ['저장 옮기기', '다른 기기에서 이어서 해요.', () => move(ok ? q : null)], [PHOTO ? '사진 출처' : '게임 안내', PHOTO ? '게임에 쓴 사진을 찍은 사람들이에요.' : '이 게임을 소개해요.', credits], ['관리자', '비밀번호가 필요해요.', admin]].filter(Boolean);
      dlg.className = 'small'; dlg.onclose = null; dlg.innerHTML = `<div class="row"><h2>설정</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div><div class="set">${L.map((x, i) => `<button data-i="${i}"><b>${x[0]}</b><span class="dim">${x[1]}</span></button>`).join('')}</div><p class="dim ver">${VER ? `게임 판 번호 ${VER}` : '내 컴퓨터에 있는 게임'}</p>`;
      $('[data-a=x]', dlg).onclick = () => dlg.close(); $$('[data-i]', dlg).forEach(b => b.onclick = () => { dlg.close(); L[b.dataset.i][2](); }); dlg.showModal();
    }
    $('[data-a=lv]').onclick = () => ok ? lobby() : ask('먼저 내 팀이 필요해요', '리그를 시작해 팀을 고르면 그 팀으로 친구와 대전할 수 있어요.', '리그 시작', fresh);
  }

  /* ---------- 친구 팀과 경기 (사용자 요청으로 홈 메뉴에서 뺐다. 다시 쓰려면 start()에 pals()를 부르는 버튼을 넣는다) ---------- */
  const WHY = { net: '서버에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.', deny: '서버가 허락하지 않았어요. 선생님이나 부모님께 알려 주세요.', none: '그런 코드의 팀이 없어요. 글자를 다시 확인해 주세요.', noroom: '그런 방이 없어요. 글자를 다시 확인해 주세요.', full: '이미 두 명이 들어간 방이에요.', gone: '이미 끝난 방이에요. 방을 새로 만들어 주세요.', poor: '가진 돈이 이 방의 승리 상금보다 적어서 들어갈 수 없어요. 친구에게 상금을 낮춰서 방을 만들어 달라고 해 주세요.', badroom: '이 방에는 들어갈 수 없어요. 방을 새로 만들어 주세요.', bad: '이 팀은 불러올 수 없어요. 친구에게 코드를 다시 만들어 달라고 해 주세요.', old: '게임이 새로 바뀌었어요. 새로고침한 다음 다시 해 주세요.' };
  const myNick = () => { let n = store.get('nick'); if (!Number.isInteger(n) || n < 0 || n >= Net.NICKS) { n = Net.rnd(Net.NICKS); store.set('nick', n); } return n; };
  function pals() {
    cancelAnimationFrame(loop); const s = S.season; S.mode = 'friendly'; S.me = s.me; S.side = 0; S.pal = {}; S.op = null; roster(s); theme(TM[s.me]); $('#crumb').textContent = '친구 팀과 경기';
    let nick = myNick();
    const mine = () => { const q = store.get('mycode'); return q && Net.okCode(String(q.code)) && typeof q.key === 'string' ? q : null; }, old = (store.get('pals') || []).filter(q => q && Net.okCode(String(q.code)) && typeof q.name === 'string');
    app.innerHTML = `<div class="row"><h1>친구 팀과 경기</h1><span class="sp"></span></div><p class="dim">모두 체력 100으로 시작하고, 리그 기록은 바뀌지 않아요. 친구 팀은 컴퓨터가 감독해요. 승리 상금은 내 돈만 오르내리고, 친구 돈은 그대로예요.</p><p class="note">${today('friendly')}</p>
      <div class="pals"><section><h2>내 팀 코드</h2><p>별명 <b id="nk"></b> <button class="btn" data-a="nk">다른 별명</button></p><div id="cd"></div><button class="btn main" data-a="up"></button><p class="dim">선수단과 전술, 별명만 서버에 올라가요. 코드를 아는 사람은 누구나 이 팀과 경기할 수 있어요.</p><p class="note" id="um" role="status" hidden></p></section>
      <section><h2>친구 코드로 경기하기</h2><form id="pf"><label for="pi">친구에게 받은 6글자</label><input id="pi" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7M2QP"><label class="ck"><input type="checkbox" id="nl" ${S.noLeg ? 'checked' : ''}> 두 팀 모두 레전드 없이</label><button class="btn main">친구 팀 불러오기</button></form><p class="note" id="pm" role="status" hidden></p>
      ${old.length ? `<h3>전에 만난 팀</h3><div class="list">${old.map(q => `<button class="pl pf1" data-code="${q.code}"><b>${esc(q.name)}</b><span class="dim num">${q.code}</span></button>`).join('')}</div>` : ''}</section></div>`;
    const tell = (id, t) => { const m = $(id); if (m) { m.textContent = t; m.hidden = !t; } }, up = $('[data-a=up]');
    const show = () => { const q = mine(); $('#nk').textContent = Net.nick(nick); $('#cd').innerHTML = q ? `<div class="code"><b class="num">${q.code}</b><button class="btn" data-a="cp">복사</button></div>` : ''; up.textContent = q ? '지금 팀으로 바꿔 올리기' : '내 팀 코드 만들기'; if (q) $('[data-a=cp]').onclick = () => navigator.clipboard.writeText(q.code).then(() => tell('#um', '코드를 복사했어요. 친구에게 보내 주세요.'), () => tell('#um', '복사하지 못했어요. 코드를 직접 적어 주세요.')); };
    show();
    $('[data-a=nk]').onclick = () => { nick = Net.rnd(Net.NICKS); store.set('nick', nick); show(); if (mine()) tell('#um', '새 별명은 팀을 다시 올리면 친구에게 보여요.'); };
    up.onclick = async () => {
      up.disabled = true; tell('#um', '올리는 중이에요.'); const had = mine();
      try { const q = await Net.upload(s.me, SQ[s.me], load(s.me), nick, had); store.set('mycode', q); if (!up.isConnected) return; show(); tell('#um', had ? '지금 팀으로 바꿨어요. 코드는 그대로예요.' : '코드를 만들었어요. 친구에게 알려 주세요.'); } catch (e) { tell('#um', WHY[e.why] || WHY.net); }
      up.disabled = false;
    };
    const meet = async raw => {
      const code = Net.clean(raw), b = $('#pf button'); if (!Net.okCode(code)) return tell('#pm', '코드는 6글자예요. I, O, 0, 1은 쓰지 않아요.');
      b.disabled = true; tell('#pm', '친구 팀을 불러오는 중이에요.'); S.noLeg = $('#nl').checked;
      try { const q = await Net.fetchTeam(code); if (!b.isConnected) return; enter(q, code, old); } catch (e) { tell('#pm', e.why ? WHY[e.why] : WHY.bad); b.disabled = false; }
    };
    $('#pf').onsubmit = e => { e.preventDefault(); meet($('#pi').value); }; $$('.pf1').forEach(b => b.onclick = () => meet(b.dataset.code)); scrollTo(0, 0);
  }
  /* ---------- 실시간 대전 (통신은 live.js) ---------- */
  function lobby() {
    cancelAnimationFrame(loop); const s = S.season; S.mode = 'friendly'; S.me = s.me; S.side = 0; S.pal = {}; S.op = null; roster(s); theme(TM[s.me]); $('#crumb').textContent = '실시간 대전'; $('#homeBtn').hidden = false; const nick = myNick(), name = Net.okName(coach());
    app.innerHTML = `<div class="row"><h1>실시간 대전</h1><span class="sp"></span></div><section class="jn"><h2>친구 방에 들어가기</h2><form id="pf"><label for="pi">친구에게 받은 방 코드 6글자</label><input id="pi" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7M2QP"><button class="btn main">들어가기</button></form></section><p class="note" id="lm" role="status" hidden></p><p class="note">${today('friendly')}${tkBtn('friendly')}</p><p>상대에게 <b id="nk">${esc(`${name || Net.nick(nick)}의 ${TM[s.me].name}`)}</b>${josa2(TM[s.me].name).slice(TM[s.me].name.length)} 보여요. <button class="btn" data-a="nk">이름 바꾸기</button></p>
      <div class="pals"><section><h2>방 만들기</h2><p class="dim">방 코드가 나오면 친구에게 알려 주세요.</p><label class="ck"><input type="checkbox" id="nl" ${S.noLeg ? 'checked' : ''}> 두 팀 모두 레전드 없이</label><div class="bet" id="bt"></div><p><button class="btn main" data-a="mk">방 만들기</button></p></section></div><p class="dim">둘이 동시에 들어와 직접 감독해요. 모두 체력 100으로 시작하고, 리그 기록은 바뀌지 않아요. 방을 만든 사람이 승리 상금을 정하면 둘이 똑같이 내고, 이긴 사람이 받아요.</p>`;
    const say = t => { const m = $('#lm'); if (m) { m.textContent = t; m.hidden = !t; } }, btns = ['[data-a=mk]', '#pf button'].map(q => $(q)), team = () => ({ v: Net.V, nick, ...(name && { name }), team: s.me, data: Net.pack(SQ[s.me], load(s.me)) });
    const go = async (fn, t) => {
      if (!left('friendly')) return say(today('friendly')); btns.forEach(b => b.disabled = true); say(t);
      try { const R = await fn(); if (!btns[0].isConnected) return R.leave(); enterRoom(R); } catch (e) { say(WHY[e.why] || WHY.net); btns.forEach(b => b.disabled = false); }
    };
    shopLink(lobby); betBar($('#bt'), null); if (!left('friendly')) btns.forEach(b => b.disabled = true);
    $('[data-a=nk]').onclick = () => naming(lobby);
    $('[data-a=mk]').onclick = () => { S.noLeg = $('#nl').checked; go(() => Live.create(team(), S.noLeg, stakeOf()), '방을 만드는 중이에요.'); };
    $('#pf').onsubmit = e => { e.preventDefault(); const c = Net.clean($('#pi').value); if (!Net.okCode(c)) return say('코드는 6글자예요. I, O, 0, 1은 쓰지 않아요.'); go(() => Live.join(c, team(), cashOf()), '방에 들어가는 중이에요.'); }; scrollTo(0, 0);
  }
  /** 방에 들어온 뒤의 흐름: 기다리기 → 전술 → 준비 완료 → 경기. 소식이 올 때마다 다시 불린다 */
  function enterRoom(R) {
    S.live = R; S.mode = 'friendly'; S.pal = {}; let stage = '';
    const quit = t => { if (S.live !== R) return; R.leave(); S.live = null; start(); if (t) ask('대전이 끝났어요', t, '확인', () => {}); };
    const T = ['rh', 'rg'], raw = id => id.slice(3);
    /** 두 기기에서 똑같은 번호표로 두 팀을 세운다 */
    function mount(side, q, noLeg) { build(T[side], q, noLeg); return side; }
    const tacOf = (side, q) => mend({ formation: q.formation, mentality: q.mentality, press: q.press, passing: q.passing, xi: q.xi.map(id => `${T[side]}_${id}`), bench: q.bench.map(id => `${T[side]}_${id}`) }, T[side]);
    R.onchange = () => {
      if (S.live !== R) return; const o = R.opp, out = R.out;
      if (R.denied) return quit(WHY.deny); if (stage === 'play') return R.news && R.news(); if (o && o.old) return quit(WHY.old); if (o && (o.bye || o.solo !== undefined)) return quit('친구가 방에서 나갔어요.');
      const next = !o ? 'wait' : out.tac === undefined ? 'prep' : o.tac === undefined ? 'ready' : 'play';
      if (next === stage) { if (next === 'prep' && o.tac !== undefined) { $('#lm').textContent = '친구는 준비를 마쳤어요. 기다리고 있어요!'; $('#lm').hidden = false; } return; }
      const was = stage; stage = next; cancelAnimationFrame(loop);
      if (o && was !== 'prep' && was !== 'ready') {
        const noLeg = (R.side ? o : out).noLeg === true, me = Net.read(out.team); mount(R.side, me, noLeg); mount(1 - R.side, o.squad, noLeg);
        S.side = R.side; S.me = T[R.side]; S.op = T[1 - R.side]; S.tac = tacOf(R.side, me); theme(TM[S.me]); $('#crumb').textContent = `${home().name} 대 ${away().name}`;
      }
      if (next === 'wait') {
        app.innerHTML = `<div class="row"><h1>${out.tac === undefined ? '친구를 기다리는 중' : '다시 연결하는 중'}</h1><span class="sp"></span><button class="btn" data-a="lv">나가기</button></div><section class="room"><p>친구가 <b>실시간 대전</b>에서 이 코드를 넣으면 시작해요.</p><div class="code"><b class="num">${R.code}</b><button class="btn" data-a="cp">복사</button></div><p class="dim" id="lm" role="status">이 화면을 열어 두세요.</p></section>`;
        $('[data-a=cp]').onclick = () => navigator.clipboard.writeText(R.code).then(() => { $('#lm').textContent = '코드를 복사했어요. 친구에게 보내 주세요.'; }, () => { $('#lm').textContent = '복사하지 못했어요. 코드를 직접 적어 주세요.'; });
      } else if (next === 'prep') {
        app.innerHTML = `<div class="row"><h1>${josa(TM[S.op].name, '과', '와')}의 대전 준비</h1><span class="sp"></span><button class="btn" data-a="lv">나가기</button><button class="btn" data-a="auto">자동 선발</button><button class="btn main" data-a="go">준비 완료</button></div><p class="dim" style="margin:0 0 10px">친구에게는 내 전술이 보이지 않아요. 둘 다 준비를 마치면 바로 시작해요.</p><p class="purse">${(R.side ? o : out).bet ? `승리 상금은 <b>${won((R.side ? o : out).bet)}</b>예요. 진 사람이 이긴 사람에게 주고, 비기면 그대로예요.` : '승리 상금 없이 하는 경기예요.'}</p><p class="note" id="lm" role="status" ${o.tac === undefined ? 'hidden' : ''}>친구는 준비를 마쳤어요. 기다리고 있어요!</p><div id="bd"></div>`;
        const b = board($('#bd'), S.tac, null, null, null); $('[data-a=auto]').onclick = () => { Object.assign(S.tac, FM.autoPick(SQ[S.me], S.tac.formation)); b.draw(); };
        $('[data-a=go]').onclick = () => { const d = JSON.parse(out.team.data); out.tac = JSON.stringify(Object.assign(d, { f: S.tac.formation, t: [S.tac.mentality, S.tac.press, S.tac.passing], xi: S.tac.xi.map(raw), b: S.tac.bench.map(raw) })); R.send(); R.onchange(); };
      } else if (next === 'ready') app.innerHTML = `<div class="row"><h1>준비를 마쳤어요</h1><span class="sp"></span><button class="btn" data-a="lv">나가기</button></div><p>${esc(TM[S.op].name)} 감독이 전술을 짜고 있어요. 준비가 끝나면 바로 시작해요.</p>`;
      else {
        const mine = Net.read(Object.assign({}, out.team, { data: out.tac })), q = R.side ? [o.tactic, mine] : [mine, o.tactic];
        R.setup = { seed: ((R.side ? o.seed : out.seed) ^ (R.side ? out.seed : o.seed)) >>> 0, sides: q.map((z, i) => Object.assign({ players: SQ[T[i]], ai: false }, tacOf(i, z))) }; play();
      }
      const x = $('[data-a=lv]'); if (x) x.onclick = () => quit(); scrollTo(0, 0);
    };
    R.quit = quit; R.onchange();
  }
  /** 받은 팀을 tid라는 팀으로 세운다. 같은 선수가 두 팀에 있을 수 있어서 번호표(id)를 따로 붙인다 */
  function build(tid, q, noLeg) {
    TM[tid] = Object.assign({}, q.team, { id: tid, name: `${q.name || q.nick}의 ${q.team.name}`, formation: q.formation });
    SQ[tid] = q.players.filter(z => !(noLeg && z.p.legend)).map(z => { const id = `${tid}_${z.p.id}`; return BY[id] = Object.assign({}, z.p, { id, pic: z.p.id, team: tid, no: z.no }); });
  }
  /** 불러온 팀을 'pal' 팀으로 세운다. */
  function enter(q, code, old) {
    const id = k => 'pal_' + k, no = p => !(S.noLeg && p.legend);
    build('pal', q, S.noLeg);
    SQ[S.me] = SQ[S.me].filter(no); S.op = 'pal';
    const tac = mend({ formation: q.formation, mentality: q.mentality, press: q.press, passing: q.passing, xi: q.xi.map(id), bench: q.bench.map(id) }, 'pal');
    S.pal = { mentality: q.mentality, press: q.press, passing: q.passing, tac }; S.tac = load(S.me);
    store.set('pals', [{ code, name: TM.pal.name }].concat(old.filter(z => z.code !== code)).slice(0, 5)); tactics();
  }

  /* ---------- 상점 ---------- */
  const TKN = { league: '리그 티켓', friendly: '대전 티켓' }, studied = () => { const q = day(); return q.quiz + q.hanja + q.eng > 0; };
  /** 오늘 경기를 다 했을 때 안내 옆에 붙는 버튼 */
  const tkBtn = k => S.season && !left(k) && day()[USED[k]] < Market.USE ? ` <button type="button" class="btn" data-shop>티켓 사기</button>` : '';
  const shopLink = back => { const b = $('[data-shop]', app); if (b) b.onclick = () => shop(back); };
  function shop(back) {
    cancelAnimationFrame(loop); const s = S.season; theme(TM[s.me]); $('#crumb').textContent = '상점'; scrollTo(0, 0);
    const draw = msg => {
      const ok = studied(), card = k => {
        const n = Market.tickets(s, k), u = day()[USED[k]], why = Market.ticketBlocked(s, k, ok), price = Market.TICKET[k];
        return `<section class="tk ${k}"><div class="tk-m"><small>${KIND[k]} 1번</small><h2>${TKN[k]}</h2><p>오늘 ${KIND[k]} ${LIMIT[k]}번을 다 한 뒤에 한 번 더 할 수 있어요.</p><p class="tk-n"><b>${n}장</b> 가지고 있어요. 오늘 ${Market.USE}장 가운데 ${u}장을 썼어요.</p></div><div class="tk-s"><b class="num">${won(price)}</b><button class="btn" data-buy="${k}" ${why ? 'disabled' : ''}>${why === 'full' ? `${Market.HOLD}장 다 모음` : why === 'poor' ? '돈이 모자라요' : '사기'}</button></div></section>`;
      };
      app.innerHTML = `<div class="row"><h1>상점</h1><span class="sp"></span><button class="btn" data-a="bk">뒤로</button></div><p>가진 돈 <b class="num">${cash0(cashOf())}</b></p>${ok ? '' : '<p class="note">오늘 훈련에서 상금을 한 번이라도 받으면 티켓을 살 수 있어요. <button type="button" class="btn" data-a="tn">훈련하러 가기</button></p>'}<p class="note" id="sm" role="status" ${msg ? '' : 'hidden'}>${msg || ''}</p>
        <div class="tks">${Object.keys(Market.TICKET).map(card).join('')}</div><ul class="dim tk-r"><li>티켓은 경기를 시작할 때 저절로 쓰여요.</li><li>종류마다 하루에 ${Market.USE}장까지 쓸 수 있고, ${Market.HOLD}장까지 모아 둘 수 있어요.</li><li>경기를 중간에 나가면 티켓은 돌아오지 않아요.</li></ul>`;
      $('[data-a=bk]').onclick = back; if (!ok) $('[data-a=tn]').onclick = training;
      $$('[data-buy]').forEach(b => b.onclick = () => { const k = b.dataset.buy; ask(`${TKN[k]}을 살까요?`, `${won(Market.TICKET[k])}를 내고, 사고 나면 ${cash0(cashOf() - Market.TICKET[k])}가 남아요. 산 티켓은 되팔 수 없어요.`, '사기', () => { const y = Market.buyTicket(s, k, studied()); if (y) saveSeason(); draw(y ? `${TKN[k]}을 샀어요. 이제 ${Market.tickets(s, k)}장이 있어요.` : '티켓을 살 수 없었어요. 다시 확인해 주세요.'); }); });
    };
    draw('');
  }

  /* ---------- 관리자 모드: 오늘 할 수 있는 경기 수를 늘린다 ---------- */
  // 비밀번호는 그대로 적지 않고 계산한 값만 둔다. 서버가 없는 게임이라 아이가 함부로 누르지 못하게 하는 정도의 잠금이다
  const PIN = 3599071094, pin = t => { let h = 2166136261; for (const c of 'math-soccer:' + t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }, EXTRA = 20, TRIES = 5, REST = 60000;
  function admin() {
    const top = t => `<div class="row"><h2>${t}</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div>`, out = () => { $('[data-a=x]', dlg).onclick = () => dlg.close(); };
    dlg.className = 'small'; dlg.onclose = null;
    dlg.innerHTML = `${top('관리자 모드')}<form id="af" class="adm-f"><label for="ap">비밀번호</label><input id="ap" type="password" inputmode="numeric" autocomplete="off" maxlength="12"><button class="btn main">들어가기</button></form><p class="note" id="am" role="status" hidden></p>`;
    const inp = $('#ap'), say = t => { const m = $('#am'); m.textContent = t; m.hidden = false; }; out();
    $('#af').onsubmit = e => {
      e.preventDefault(); const q = store.get('adm') || {}, wait = Math.min(q.t - Date.now(), REST); if (wait > 0) { inp.value = ''; return say(`여러 번 틀렸어요. ${Math.ceil(wait / 1000)}초 뒤에 다시 해 주세요.`); }
      if (!inp.value) return say('비밀번호를 써 주세요.');
      if (pin(inp.value) === PIN) { store.set('adm', {}); return panel(); }
      const n = (q.n || 0) + 1; store.set('adm', n >= TRIES ? { t: Date.now() + REST } : { n }); inp.value = ''; inp.focus(); say(n >= TRIES ? '여러 번 틀렸어요. 1분 뒤에 다시 해 주세요.' : '비밀번호가 달라요.');
    };
    function panel() {
      dlg.onclose = () => { dlg.onclose = null; start(); }; // 홈 화면의 남은 횟수를 고쳐 쓴다
      dlg.innerHTML = `${top('관리자 모드')}<p class="dim">오늘 할 수 있는 경기를 늘려요. 밤 12시가 지나면 원래 횟수로 돌아가요.</p>${Object.keys(LIMIT).map(k => `<div class="adm"><div><b>${KIND[k]}</b><span data-n="${k}" role="status"></span></div><button class="btn" data-m="${k}" aria-label="${KIND[k]} 1번 빼기">1번 빼기</button><button class="btn main" data-p="${k}" aria-label="${KIND[k]} 1번 추가">1번 추가</button></div>`).join('')}`; out();
      const show = () => Object.keys(LIMIT).forEach(k => { const x = day()[MORE[k]]; $(`[data-n=${k}]`, dlg).innerHTML = `오늘 <b class="num">${base(k)}번</b> 남음 (기본 ${LIMIT[k]}번${x ? `, 추가 ${x}번` : ''})`; $(`[data-m=${k}]`, dlg).disabled = !x || !base(k); $(`[data-p=${k}]`, dlg).disabled = x >= EXTRA; });
      const add = (k, v) => { const q = day(), x = MORE[k]; if (v < 0 && !base(k)) return show(); q[x] = Math.max(0, Math.min(EXTRA, q[x] + v)); S.day = q; store.set('day', q); show(); };
      $$('[data-p]', dlg).forEach(b => b.onclick = () => add(b.dataset.p, 1)); $$('[data-m]', dlg).forEach(b => b.onclick = () => add(b.dataset.m, -1)); show(); $('[data-p]', dlg).focus();
      const old = saved(), box = document.createElement('section'); box.className = 'tryb'; // 체험 모드
      box.innerHTML = `<h3>체험 모드</h3><p class="dim">10억 유로로 레전드와 이적 시장을 써 봐요. 아이의 진짜 리그와 따로 저장돼요.</p>${old ? `<p>지난 체험: ${about(old)}</p>` : ''}<div class="row">${old ? '<button class="btn main" data-t="go">이어서 체험하기</button>' : ''}<button class="btn ${old ? '' : 'main'}" data-t="new">${old ? '새로 체험하기' : '체험 모드 시작'}</button></div>`; dlg.append(box);
      $$('[data-t]', box).forEach(b => b.onclick = () => { dlg.onclose = null; dlg.close(); enterTry(b.dataset.t === 'new'); });
    }
    dlg.showModal(); inp.focus();
  }

  /* ---------- 체험 모드 (관리자만) ---------- */
  let kid = null; // 진짜 리그에서 맡은 팀
  const saved = () => { try { const q = JSON.parse(localStorage.getItem('try.season')); return League.valid(q) && q.try ? q : null; } catch (e) { return null; } };
  const ribbon = document.createElement('div'); ribbon.id = 'try'; ribbon.hidden = true; $('#top').after(ribbon);
  ribbon.innerHTML = '<span><b>체험 중</b> <span>진짜 리그에는 남지 않아요.</span></span><button type="button" class="btn">체험 끝내기</button>'; $('button', ribbon).onclick = () => leaveTry();
  function enterTry(fresh) {
    kid = S.season && S.season.me; cancelAnimationFrame(loop); TRY = true; ribbon.hidden = false; S.season = null; S.mode = 'league'; if (!fresh) return start(); roster(null); select(); scrollTo(0, 0);
  }
  function newTry(id) { // 지난 체험은 새 팀을 고른 다음에 지운다
    Object.keys(localStorage).filter(k => k.startsWith('try.')).forEach(k => localStorage.removeItem(k));
    const s = League.create(id, Math.floor(Math.random() * 4294967296), 1); s.try = 1; roster(s); Market.fill(s); Market.openTry(s); S.season = s; saveSeason(); hub();
  }
  function leaveTry() { ask('체험을 끝낼까요?', '진짜 리그로 돌아가요. 체험하던 팀은 남아 있어서 관리자 모드에서 이어서 할 수 있어요.', '체험 끝내기', () => { cancelAnimationFrame(loop); TRY = false; ribbon.hidden = true; S.season = null; S.tac = null; roster(null); start(); }); }
  /** 체험 중에만 보이는 버튼들. back: 누른 뒤 다시 그릴 화면 */
  const tryRow = s => TRY ? `<div class="row tryr"><button class="btn" data-a="tf" ${s.money[s.me] >= Market.TRY_CASH ? 'disabled' : ''}>10억 유로까지 돈 채우기</button>${s.market || League.done(s) ? '' : '<button class="btn" data-a="tm">이적 시장 열기</button>'}</div>` : '';
  function tryWire(s, back) {
    const f = $('[data-a=tf]', app), m = $('[data-a=tm]', app); if (f) f.onclick = () => { Market.fill(s); saveSeason(); back(); }; if (m) m.onclick = () => { if (Market.openTry(s)) { saveSeason(); hub(); } };
  }

  /* ---------- 저장 옮기기 ---------- */
  const about = q => `${TM[q.me].name}, ${q.no}번째 시즌 ${q.round ? `${q.round}라운드까지` : '개막 전'}`;
  const TAC = /^l?tac\.[a-z]+$/;
  function move(cur) {
    dlg.className = 'small'; dlg.onclose = null;
    dlg.innerHTML = `<div class="row"><h2>저장 옮기기</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div>
      <h3>1. 지금 쓰는 기기에서</h3><p class="dim">${cur ? `${about(cur)}. 이 리그를 파일로 만들어요.` : '아직 진행 중인 리그가 없어요.'}</p><button class="btn main" data-a="sv" ${cur ? '' : 'disabled'}>저장 파일 만들기</button>
      <h3>2. 새로 쓸 기기에서</h3><p class="dim">만든 파일을 그 기기로 보낸 다음, 여기에서 골라 주세요.</p><button class="btn main" data-a="ld">저장 파일 불러오기</button><input type="file" accept=".json,application/json" hidden>
      <p class="note" id="mvm" role="status" hidden></p>`;
    const say = t => { const m = $('#mvm'); m.textContent = t; m.hidden = false; }, file = $('input', dlg);
    $('[data-a=x]', dlg).onclick = () => dlg.close();
    $('[data-a=sv]', dlg).onclick = () => {
      const tac = {}; TEAMS.forEach(t => ['tac.', 'ltac.'].forEach(k => { const v = store.get(k + t.id); if (v) tac[k + t.id] = v; }));
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({ game: 'eleven', season: cur, tac, hanja: Hanja.clean(store.get('hanja')), eng: English.clean(store.get('eng')) })], { type: 'application/json' }));
      a.href = url; a.download = `MathSoccer_${TM[cur.me].name.replace(/\s/g, '')}_${cur.no}시즌_${cur.round}라운드.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      say('저장 파일을 만들었어요. 다운로드 폴더를 확인해 주세요.');
    };
    $('[data-a=ld]', dlg).onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      let d = null; try { d = f.size < 1e6 ? readSave(JSON.parse(await f.text())) : null; } catch (e) { d = null; }
      if (!d) return say('이 파일은 불러올 수 없어요. 저장 옮기기에서 만든 파일인지 확인해 주세요.');
      const put = () => { const ok = store.set('season', d.season) && Object.keys(d.tac).every(k => store.set(k, d.tac[k])); const mine = Hanja.clean(store.get('hanja')); Object.keys(d.hanja).forEach(c => mine[c] = Math.max(d.hanja[c], mine[c] || 0)); store.set('hanja', mine); store.set('eng', English.merge(store.get('eng'), d.eng)); start(); // 외운 한자는 두 기기 중 더 잘한 기록을 남긴다
        if (!ok) ask('저장하지 못했어요', '이 브라우저의 저장 공간을 쓸 수 없어요.', '확인', () => {}); };
      dlg.close(); if (cur) ask('이 리그로 바꿀까요?', `불러올 리그: ${about(d.season)}<br>지금 이 기기의 리그(${about(cur)})는 지워지고 되돌릴 수 없어요.`, '바꾸기', put); else put();
    };
    dlg.showModal();
  }
  /** 저장 파일은 다른 사람이 고쳤을 수도 있다: 모양이 맞고 태그가 될 글자가 없을 때만 받는다. 아니면 null */
  function readSave(d) {
    const clean = v => typeof v === 'string' ? !/[<>"&]/.test(v) : v === null || typeof v === 'boolean' ? true : typeof v === 'number' ? Number.isFinite(v) : typeof v === 'object' && Object.keys(v).every(k => clean(k) && clean(v[k]));
    if (!d || d.game !== 'eleven' || !d.season || !clean(d)) return null;
    const s = League.upgrade(d.season), has = (o, t) => !!o && typeof o === 'object' && Object.keys(o).every(k => Object.hasOwn(t, k)), nums = o => Object.values(o).every(Number.isFinite);
    if (!League.valid(s) || s.try || ![s.goals, s.assists, s.cond].every(o => has(o, BY) && nums(o)) || !nums(s.money) || !Number.isInteger(s.no) || !Number.isInteger(s.round)) return null;
    if (!Object.values(s.cond).every(e => e >= 0 && e <= 100) || !s.legLog.every(q => q && Object.hasOwn(BY, q.id)) || !s.hist.every(q => q && Object.hasOwn(TM, q.champ)) || !s.ledger.every(q => q && Number.isFinite(q.amt) && typeof q.text === 'string')) return null;
    try { League.table(s); } catch (e) { return null; }
    const tac = {}; Object.keys(d.tac || {}).filter(k => TAC.test(k) && TM[k.split('.')[1]]).forEach(k => tac[k] = d.tac[k]);
    return { season: s, tac, hanja: Hanja.clean(d.hanja), eng: English.clean(d.eng) };
  }
  function ask(title, text, yes, fn) {
    dlg.className = 'small'; dlg.onclose = null; dlg.innerHTML = `<h2>${title}</h2><p>${text}</p><div class="row"><span class="sp"></span><button class="btn" data-a="x">취소</button><button class="btn main" data-a="ok">${yes}</button></div>`;
    $('[data-a=x]', dlg).onclick = () => dlg.close(); $('[data-a=ok]', dlg).onclick = () => { dlg.close(); fn(); }; dlg.showModal();
  }

  /* ---------- 리그 ---------- */
  function newSeason(id, no) { const old = S.season || League.upgrade(store.get('season')), hof = League.valid(old) ? Market.honors(old) : []; S.season = League.create(id, Math.floor(Math.random() * 4294967296), no); S.season.hof = hof; saveSeason(); hub(); }
  let saveOk = true;
  function saveSeason() { saveOk = store.set('season', S.season); }
  function hub(justPlayed) {
    cancelAnimationFrame(loop); const s = S.season, me = TM[s.me]; S.mode = 'league'; S.pal = null; S.me = s.me; roster(s); S.tac = load(s.me); theme(me);
    $('#crumb').textContent = `${me.name}, ${s.no}번째 시즌`; scrollTo(0, 0);
    if (s.market) return market();
    if (League.hasMine(s)) return others(s);
    const end = League.done(s), past = Market.honors(s).slice().reverse(), T = League.table(s), rank = T.findIndex(r => r.id === s.me) + 1; let tab = 'goals', view = end ? League.ROUNDS - 1 : justPlayed === true ? s.round - 1 : s.round;
    let top;
    if (end) {
      const c = TM[T[0].id], g = League.leaders(s, 'goals', 1)[0], as = League.leaders(s, 'assists', 1)[0];
      top = `<div class="next" style="--tc:${c.c1};--tx:${on(c.c1)}"><div><small>시즌 종료</small><h1>${rank === 1 ? `${me.name} 우승!` : `${c.name} 우승`}</h1><span>${rank === 1 ? `승점 ${T[0].pts}점으로 정상에 올랐습니다.` : `${josa(me.name, '은', '는')} ${rank}위로 시즌을 마쳤습니다.`}${g ? ` 득점왕은 ${BY[g.id].short} (${g.n}골)입니다.` : ''}${as ? ` 도움왕은 ${BY[as.id].short} (${as.n}도움)입니다.` : ''}</span></div><span class="sp"></span><button class="btn" data-a="mk">이적 시장 열기</button></div>`;
    } else {
      const m = s.fixtures[s.round][League.myIndex(s)], h = m[0] === s.me, op = TM[m[h ? 1 : 0]]; S.op = op.id; S.side = h ? 0 : 1;
      const star = SQ[op.id].slice().sort((a, b) => b.ovr - a.ovr)[0], pos = T.findIndex(r => r.id === op.id) + 1;
      top = `<div class="next" style="--tc:${op.c1};--tx:${on(op.c1)}">${av(star)}<div><small>${s.round + 1}라운드, ${h ? '홈' : '원정'} 경기</small><h1>${josa(op.name, '과', '와')} 만납니다</h1><span>${s.round ? `상대는 현재 ${pos}위, ` : ''}전력 ${power(op)} (우리 ${power(me)})</span></div><span class="sp"></span><button class="btn" data-a="prep">경기 준비</button></div>`;
    }
    if (end) saveSeason(); top += wallet(s) + notes(s);
    app.innerHTML = `${top}${saveOk ? '' : '<p class="msg">이 브라우저에 저장할 수 없어요. 창을 닫으면 기록이 사라집니다.</p>'}<div class="hub"><section><h2>순위표 <small class="dim">팀을 누르면 정보가 나와요</small></h2><div class="list tw"><table class="tb"><thead><tr><th>순위</th><th class="l">팀</th><th>경기</th><th>승</th><th>무</th><th>패</th><th class="o">득점</th><th class="o">실점</th><th>득실</th><th>승점</th><th class="o">최근 5경기</th></tr></thead><tbody>
      ${T.map((r, i) => `<tr data-team="${r.id}" class="${r.id === s.me ? 'me' : ''}"><td>${i + 1}</td><td class="l"><button class="tn"><i class="chip" style="background:${TM[r.id].c1};border-color:${TM[r.id].c2}"></i>${TM[r.id].name}</button></td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td class="o">${r.gf}</td><td class="o">${r.ga}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td><td class="o">${r.form.slice(-5).map(f => `<span class="f f${f === '승' ? 'w' : f === '무' ? 'd' : 'l'}">${f}</span>`).join('')}</td></tr>`).join('')}</tbody></table></div></section>
      <section><div class="row"><button class="btn" data-k="goals">득점 순위</button><button class="btn" data-k="assists">도움 순위</button></div><div id="ld"></div>
      <div class="row" style="margin:20px 0 8px"><h2 style="margin:0">지난 리그</h2><span class="sp"></span><button class="btn" data-a="fm">명예의 전당</button></div><div class="list">${past.length ? past.map((q, i) => `<div class="hs"><b>${past.length - i}회</b><span>내 팀 ${q.rank}위</span><span class="dim">우승 ${TM[q.champ].name}</span></div>`).slice(0, 5).join('') : '<p class="dim" style="padding:0 14px">아직 끝난 리그가 없어요.</p>'}</div>
      <div class="row rd"><button class="btn" id="pv" aria-label="이전 라운드">‹</button><h2 id="rn"></h2><button class="btn" id="nx" aria-label="다음 라운드">›</button></div><div class="list" id="fx"></div></section></div>`;
    const lead = () => {
      $$('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === tab)); const l = League.leaders(s, tab, 10);
      $('#ld').innerHTML = `<div class="list" style="margin-top:10px">${l.length ? l.map(q => { const p = BY[q.id]; return `<button class="pl ld ${p.team === s.me ? 'sel' : ''}" data-info="${p.id}"><span class="num">${q.rank}</span>${av(p)}<span><b>${esc(p.short)}</b><span class="dim" style="font-size:12.5px">${p.legend ? p.team === 'leg' ? '레전드' : `레전드, ${TM[p.team].name}` : TM[p.team].name}</span></span><span class="ov num">${q.n}</span></button>`; }).join('') : '<p class="dim" style="padding:0 14px">아직 기록이 없어요. 첫 경기를 치르면 나타나요.</p>'}</div>`;
    };
    const fix = () => {
      $('#rn').textContent = `${view + 1}라운드`; $('#pv').disabled = view === 0; $('#nx').disabled = view === League.ROUNDS - 1;
      $('#fx').innerHTML = s.fixtures[view].map((m, k) => `<div class="fx ${m.includes(s.me) ? 'sel' : ''}"><span>${TM[m[0]].name}</span><b class="num">${s.results[view] ? s.results[view][k].join(' : ') : '대'}</b><span>${TM[m[1]].name}</span></div>`).join('');
    };
    $$('[data-k]').forEach(b => b.onclick = () => { tab = b.dataset.k; lead(); }); $('#pv').onclick = () => { view--; fix(); }; $('#nx').onclick = () => { view++; fix(); }; lead(); fix();
    $$('[data-team]').forEach(r => r.onclick = () => teamInfo(r.dataset.team));
    $('[data-a=fm]').onclick = () => fame(hub); $('[data-a=hall]').onclick = hall; $('[data-a=book]').onclick = book; if (!TRY) { $('[data-a=tn]').onclick = training; $('[data-a=sh]').onclick = () => shop(hub); } shopLink(hub); tryWire(s, hub);
    if (end) $('[data-a=mk]').onclick = () => { Market.open(s); saveSeason(); hub(); };
    else $('[data-a=prep]').onclick = () => { tactics(); scrollTo(0, 0); };
  }
  /* ---------- 팀 정보 ---------- */
  const starsOf = v => v >= 86 ? 5 : v >= 83 ? 4 : v >= 79 ? 3 : v >= 75 ? 2 : 1;
  /** 실제 구단 마크 대신 팀 색으로 그린 방패 */
  const crest = t => `<svg class="crest" viewBox="0 0 100 116" aria-hidden="true"><path d="M50 3 95 16V60C95 86 74 103 50 113 26 103 5 86 5 60V16Z" fill="${t.c1}" stroke="#fff" stroke-width="5"/><path d="M50 11 87 22V60C87 81 70 96 50 104 30 96 13 81 13 60V22Z" fill="none" stroke="${t.c2}" stroke-width="4"/><path d="M14 72H86C83 79 78 85 72 90H28C22 85 17 79 14 72Z" fill="${t.c2}"/><text x="50" y="59" text-anchor="middle" font-size="29" font-weight="800" fill="${on(t.c1)}">${t.id.toUpperCase()}</text></svg>`;
  /** 선발 11명과 공격·미드필드·수비·골키퍼 전력 */
  function lineup(id) {
    const q = id === S.season.me ? S.tac : Object.assign({ formation: TM[id].formation }, FM.autoPick(SQ[id], TM[id].formation, conds())), slots = FM.FORMATIONS[q.formation], L = { FW: [], MF: [], DF: [], GK: [] };
    slots.forEach((z, i) => { const p = BY[q.xi[i]]; L[Market.group({ roles: [z.role] })].push(p.ovr * FM.fit(p, z.role)); });
    const avg = l => l.length ? Math.round(l.reduce((x, y) => x + y, 0) / l.length) : 0;
    return { formation: q.formation, xi: q.xi, slots, line: { FW: avg(L.FW), MF: avg(L.MF), DF: avg(L.DF), GK: avg(L.GK) } };
  }
  function teamInfo(id) {
    const s = S.season, t = TM[id], T = League.table(s), i = T.findIndex(r => r.id === id), r = T[i], mine = id === s.me, us = TM[s.me], st = League.STYLE[id], g = p => s.goals[p.id] || 0, as = p => s.assists[p.id] || 0;
    const X = {}; TEAMS.forEach(q => X[q.id] = lineup(q.id)); const x = X[id], list = SQ[id].slice().sort((a, b) => b.ovr - a.ovr), LN = { FW: '공격', MF: '미드필드', DF: '수비', GK: '골키퍼' };
    const games = s.fixtures.map((l, n) => { const k = l.findIndex(m => m.includes(id)), m = l[k], h = m[0] === id, sc = s.results[n] && s.results[n][k]; return { n, h, op: m[h ? 1 : 0], a: sc && sc[h ? 0 : 1], b: sc && sc[h ? 1 : 0], done: !!sc }; });
    const mark = q => q.a > q.b ? ['승', 'w'] : q.a === q.b ? ['무', 'd'] : ['패', 'l'], row = q => `<div class="gm"><span class="dim num">${q.n + 1}R</span><span>${q.h ? '홈' : '원정'}</span><b>${TM[q.op].name}</b>${q.done ? `<span class="num">${q.a} : ${q.b}</span><span class="f f${mark(q)[1]}">${mark(q)[0]}</span>` : '<span class="dim">예정</span><span></span>'}</div>`;
    const past = games.filter(q => q.done), next = games.find(q => !q.done), form = past.slice(-5).map(q => `<span class="f f${mark(q)[1]}">${mark(q)[0]}</span>`).join(''), str = starsOf(power(t));
    const box = (n, v, e) => `<div><span class="dim">${n}</span><b class="num">${v}</b>${e ? `<small>${e}</small>` : ''}</div>`, rk = f => 1 + T.filter(q => f(q) > f(r)).length;
    const first = (fn, n, e) => { const p = list.slice().sort((a, b) => fn(b) - fn(a) || b.ovr - a.ovr)[0]; return fn(p) ? [n, p, e(p)] : null; };
    const key = [['에이스', list[0], `종합 ${list[0].ovr}`], first(g, '득점 1위', p => `${g(p)}골`), first(as, '도움 1위', p => `${as(p)}도움`)].filter(Boolean);
    const face = (p, sub) => `<button class="fc" data-info="${p.id}"><strong class="num">${p.ovr}</strong>${av(p)}<b>${esc(p.short)}</b><span class="dim">${sub}</span></button>`;
    const pos = past.map((q, n) => League.table(Object.assign({}, s, { results: s.results.slice(0, n + 1) })).findIndex(z => z.id === id) + 1), N = TEAMS.length;
    const px = n => 30 + n * (past.length > 1 ? 460 / (past.length - 1) : 0), py = v => 14 + (v - 1) * 112 / (N - 1);
    const pane = {
      main: () => `<div class="cg"><div><h3>${mine ? '우리 선발' : '예상 선발'} <small class="dim">${x.formation}</small></h3><div class="pitch lp"><svg viewBox="0 0 68 84" preserveAspectRatio="none"><path d="M2 2H66V82H2ZM2 30H66M14 82V67H54V82M25 82V76H43V82M25 30A9 9 0 0 0 43 30"/></svg>${x.slots.map((z, k) => { const p = BY[x.xi[k]]; return `<button class="tok" data-info="${p.id}" style="left:${50 + (z.y - .5) * 86}%;top:${91 - z.x * 98}%">${av(p)}<span class="nm">${esc(p.short)}</span><span class="ro">${z.role} ${Math.round(p.ovr * FM.fit(p, z.role))}</span></button>`; }).join('')}</div></div>
        <div><h3>전력 ${mine ? '' : `<small class="dim">우리 팀과 비교</small>`}</h3><div class="cmp">${Object.keys(LN).map(k => { const v = x.line[k], w = X[s.me].line[k], n = 1 + TEAMS.filter(q => X[q.id].line[k] > v).length, wd = z => Math.max(4, (z - 50) * 2); return `<div><span>${LN[k]}<small>리그 ${n}위</small></span><div class="two"><div class="bb"><i style="width:${wd(v)}%;background:#14713d"></i></div>${mine ? '' : `<div class="bb us"><i style="width:${wd(w)}%"></i></div>`}</div><b class="num">${v}${mine ? '' : `<small>${w}</small>`}</b></div>`; }).join('')}</div>${mine ? '' : `<p class="dim lgd"><i style="background:#14713d"></i>${t.name} <i style="background:#e0a100"></i>${us.name}</p>`}
        <h3>주요 선수</h3><div class="fcs k3">${key.map(([n, p, e]) => face(p, `${n}<br>${e}`)).join('')}</div>
        ${mine ? '' : `<h3>즐겨 쓰는 전술</h3><div class="tags"><span>${OPT.press[1][st[0]]} 압박</span><span>패스 ${OPT.passing[1][st[1]]}</span></div><p class="dim">경기마다 바뀔 수 있으니 경기 준비에서 확인하세요.</p>`}</div></div>
        ${mine ? '' : `<h3>우리 팀과의 경기</h3><div class="list">${games.filter(q => q.op === s.me).map(row).join('')}</div>`}`,
      squad: () => [['GK', '골키퍼'], ['DF', '수비수'], ['MF', '미드필더'], ['FW', '공격수']].map(([k, n]) => { const l = list.filter(p => Market.group(p) === k); return `<h3>${n} <small class="dim">${l.length}명</small></h3><div class="fcs">${l.map(p => face(p, `${p.roles[0]}, ${p.no}번${x.xi.includes(p.id) ? '<em>선발</em>' : ''}`)).join('')}</div>`; }).join(''),
      log: () => `<h3>시즌 성적</h3><div class="ti">${box('승점', r.pts)}${box('승 무 패', `${r.w} ${r.d} ${r.l}`)}${box('득점', r.gf, r.p ? `${rk(q => q.gf)}위` : '')}${box('실점', r.ga, r.p ? `최소 ${rk(q => -q.ga)}위` : '')}${box('득실', (r.gf - r.ga > 0 ? '+' : '') + (r.gf - r.ga))}</div>
        ${past.length > 1 ? `<h3>순위 변화</h3><svg class="rk" viewBox="0 0 510 150" role="img" aria-label="라운드별 순위: ${pos.join(', ')}">${[1, 7, N].map(v => `<line x1="30" x2="490" y1="${py(v)}" y2="${py(v)}"/><text x="22" y="${py(v) + 4}" text-anchor="end">${v}</text>`).join('')}<polyline points="${pos.map((v, n) => px(n).toFixed(1) + ',' + py(v).toFixed(1)).join(' ')}"/>${pos.map((v, n) => `<circle cx="${px(n)}" cy="${py(v)}" r="${n === pos.length - 1 ? 6 : 3}"/>`).join('')}<text x="30" y="146">1라운드</text><text x="490" y="146" text-anchor="end">${past.length}라운드, ${pos[pos.length - 1]}위</text></svg>` : ''}
        <h3>전체 일정</h3><div class="list">${games.map(q => row(q).replace('class="gm"', `class="gm${q === next ? ' nx' : ''}"`)).join('')}</div>`
    };
    dlg.className = 'club'; dlg.onclose = null;
    dlg.innerHTML = `<div class="ch" style="--tc:${t.c1};--tx:${on(t.c1)};--t2:${t.c2}"><span class="wm" aria-hidden="true">${t.id.toUpperCase()}</span>${crest(t)}<div class="ct"><small>${t.nation}${mine ? ', 우리 팀' : ''}</small><h1>${t.name}</h1><div class="star" role="img" aria-label="별 ${str}개">${'★'.repeat(str)}<span>${'★'.repeat(5 - str)}</span></div></div>
        <div class="cs"><div><b class="num">${s.round ? i + 1 : '-'}</b><span>순위</span></div><div><b class="num">${power(t)}</b><span>전력</span></div><div><b class="num">${r.pts}</b><span>승점</span></div></div>${form ? `<div class="cf"><span>최근 경기</span>${form}</div>` : ''}<button class="btn" data-a="x">닫기</button></div>
      <div class="ctab" role="tablist">${[['main', '한눈에 보기'], ['squad', `선수단 ${list.length}명`], ['log', '성적과 일정']].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</div><div class="cb" role="tabpanel"></div>`;
    const show = k => { $$('[data-tab]', dlg).forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k)); $('.cb', dlg).innerHTML = pane[k](); $('.cb', dlg).scrollTop = 0; };
    $$('[data-tab]', dlg).forEach(b => b.onclick = () => show(b.dataset.tab)); $('[data-a=x]', dlg).onclick = () => dlg.close(); show('main');
    dlg.showModal();
  }

  /* ---------- 명예의 전당: 끝난 리그의 우승팀, 득점왕, 도움왕 ---------- */
  function fame(back) {
    cancelAnimationFrame(loop); const s = S.season; roster(s); const l = Market.honors(s), n = l.length, mine = l.filter(q => q.champ === q.me).length; saveSeason(); theme(null); $('#homeBtn').hidden = false; $('#crumb').textContent = '명예의 전당'; scrollTo(0, 0);
    const who = (t, unit, name) => `<div class="fm-k"><small>${name}</small>${t ? t.l.map(([id, tm]) => `<div>${av(BY[id])}<span><b>${esc(BY[id].short)}</b>${tm ? `<span class="dim">${TM[tm].name}</span>` : ''}</span></div>`).join('') + `<strong class="num">${t.n}${unit}${t.more ? `<small>함께 1위 ${t.more}명 더</small>` : ''}</strong>` : '<p class="dim">기록이 없어요.</p>'}</div>`;
    const top = k => { let b = null; l.forEach((q, i) => { if (q[k] && (!b || q[k].n > b.t.n)) b = { t: q[k], i }; }); return b; }, rec = (b, unit, name) => b ? `<div class="fm-r">${av(BY[b.t.l[0][0]])}<div><small>${name}</small><b>${esc(BY[b.t.l[0][0]].short)} ${b.t.n}${unit}</b><span class="dim">${b.i + 1}회 리그</span></div></div>` : '';
    const cups = {}; l.forEach(q => { cups[q.champ] = (cups[q.champ] || 0) + 1; }); const rank = Object.keys(cups).sort((a, b) => cups[b] - cups[a] || (TM[a].name < TM[b].name ? -1 : 1)), now = !League.done(s);
    app.innerHTML = `<div class="next fm-t"><div><small>리그가 끝날 때마다 여기에 남아요</small><h1>명예의 전당</h1><span>${n ? `지금까지 리그 ${n}번, 내 우승 ${mine}번` : '아직 끝난 리그가 없어요'}</span></div><span class="sp"></span><button class="btn" data-a="bk">돌아가기</button></div>
      ${now ? `<p class="note">지금 ${n + 1}회 리그를 하고 있어요. ${League.ROUNDS}라운드 가운데 ${s.round}라운드를 마쳤어요.</p>` : ''}
      ${n ? `<div class="fm-s">${rec(top('g'), '골', '한 리그 최다 득점')}${rec(top('a'), '도움', '한 리그 최다 도움')}<div class="fm-r fm-c"><div><small>우승 횟수</small>${rank.slice(0, 5).map(t => `<span><i class="chip" style="background:${TM[t].c1};border-color:${TM[t].c2}"></i>${TM[t].name} <b class="num">${cups[t]}번</b></span>`).join('')}</div></div></div>
      <div class="fm-l">${l.map((q, i) => { const c = TM[q.champ], my = q.champ === q.me; return `<section class="fm ${my ? 'my' : ''}"><div class="fm-h" style="--tc:${c.c1};--tx:${on(c.c1)}"><b class="num">${i + 1}회</b>${crest(c)}<div><small>${my ? '내 팀 우승!' : '우승'}</small><h2>${c.name}</h2>${q.pts === null ? '' : `<span>승점 ${q.pts}점</span>`}</div></div><div class="fm-b">${who(q.g, '골', '득점왕')}${who(q.a, '도움', '도움왕')}</div><p class="dim">${my ? `내가 이끈 ${TM[q.me].name}의 우승이에요.` : `내 팀 ${josa(TM[q.me].name, '은', '는')} ${q.rank}위였어요.`}</p></section>`; }).reverse().join('')}</div>` : '<p>리그를 끝까지 마치면 우승팀과 득점왕, 도움왕이 1회 리그로 기록돼요. 첫 우승에 도전해 보세요!</p>'}`;
    $('[data-a=bk]').onclick = () => back();
  }

  /* ---------- 레전드 센터: 레전드를 리그 52경기 동안 빌린다 ---------- */
  const wallet = s => `<div class="wal"><span>가진 돈 <b class="num">${cash0(s.money[s.me])}</b><small class="dim">경기마다 주급 ${won(Market.wages(s.me))}</small></span><span class="legs">${Object.keys(s.legends).map(id => `<span title="${esc(BY[id].short)}, 리그 ${s.legends[id].left}경기 남음">${av(BY[id])}<small class="num">${s.legends[id].left}경기</small></span>`).join('')}</span><span class="sp"></span>${TRY ? '' : '<button class="btn" data-a="tn">훈련</button><button class="btn" data-a="sh">상점</button>'}<button class="btn" data-a="book">장부</button><button class="btn gold" data-a="hall">레전드 센터</button></div>${s.debt ? `<p class="note">주급 ${won(s.debt)}가 밀려 있어요. 돈을 벌면 먼저 갚고, 다 갚을 때까지 선수를 데려올 수 없어요.</p>` : ''}${tryRow(s)}`;
  function notes(s) {
    const gone = s.legLog.filter(q => q.no === s.no && q.round === s.round), soon = Object.keys(s.legends).filter(id => s.legends[id].left <= 5);
    const tiredXi = League.done(s) || s.market ? [] : S.tac.xi.filter(id => condOf(id) < 93);
    const rv = League.done(s) && s.market ? Object.keys(s.rivals || {}) : [];
    return (rv.length ? `<p class="note">강한 팀들이 다음 시즌을 함께할 레전드를 데려갔어요: ${rv.map(id => `${TM[s.rivals[id].team].name}의 <b>${esc(BY[id].short)}</b>`).join(', ')}. 레전드 센터에서 같은 값에 데려올 수 있어요.</p>` : '') + (League.done(s) || s.market ? '' : `<p class="note">${today('league')}${tkBtn('league')}</p>`) + (tiredXi.length ? `<p class="note">선발 ${tiredXi.length}명에게 지난 경기의 피로가 남아 있어요. 경기 준비에서 쉬게 할 선수를 골라 보세요.</p>` : '') + gone.map(q => `<p class="note">${josa(BY[q.id].short, '이', '가')} ${Market.LEG_GAMES}경기 동안 ${q.g}골 ${q.a}도움을 남기고 레전드 센터로 돌아갔어요. 빈자리는 다른 선수로 채웠어요.</p>`).join('') + soon.map(id => `<p class="note">${josa(BY[id].short, '과', '와')} 함께할 리그 경기가 ${s.legends[id].left}경기 남았어요.</p>`).join('');
  }
  function hall() {
    const s = S.season, cash = s.money[s.me], tiers = [['3,000만 유로까지', 0, 3e7], ['6,000만 유로까지', 3e7, 6e7], ['1억 유로까지', 6e7, 1e8], ['역대 최고의 선수들', 1e8, 1e12]]; scrollTo(0, 0);
    app.innerHTML = `<div class="next" style="--tc:${LEGEND_TEAM.c1};--tx:#f6d77a"><div><small>리그 ${Market.LEG_GAMES}경기 동안 함께해요. 한 번에 ${Market.LEG_MAX}명까지예요.</small><h1>레전드 센터</h1><span>가진 돈 ${won(cash)}, 함께하는 레전드 ${Object.keys(s.legends).length}명</span></div><span class="sp"></span><button class="btn" data-a="back">돌아가기</button></div>${tryRow(s)}<p class="msg ok" id="say" role="status"></p>
      ${tiers.map(([n, lo, hi]) => `<h2 class="tier">${n}</h2><div class="hall">${LEGENDS.filter(p => p.value > lo && p.value <= hi).sort((a, b) => a.value - b.value || b.ovr - a.ovr).map(p => { const l = s.legends[p.id]; return `<button class="lc ${l ? 'on' : ''}" data-p="${p.id}"><strong class="num">${p.ovr}<small>${p.roles[0]}</small></strong>${av(p)}<b>${esc(p.short)}</b><span class="dim">${p.nation}</span><span class="skn">${p.sp.n}</span><span class="mini">${(p.roles[0] === 'GK' ? ['gk', 'pas', 'sta'] : ['pac', 'sho', 'pas', 'def']).map(k => `<span>${ATTR[k]}<b class="num">${p[k]}</b></span>`).join('')}</span>${l ? `<em class="num">${l.left}경기 남음</em>` : `${Market.rivalOf(s, p.id) ? `<em class="rv">${TM[p.team].name}</em>` : ''}<span class="pri num ${cash < p.value ? '' : 'can'}">${won(p.value)}</span>`}</button>`; }).join('')}</div>`).join('')}
      ${s.legLog.length ? `<h2 class="tier">함께했던 레전드</h2><div class="list" style="max-width:640px">${s.legLog.slice(0, 20).map(q => `<div class="bk">${av(BY[q.id])}<span><b>${esc(BY[q.id].short)}</b> <span class="dim">${q.no}번째 시즌에 돌아감</span></span><b class="num">${q.g}골 ${q.a}도움</b></div>`).join('')}</div>` : ''}`;
    $('[data-a=back]').onclick = hub; tryWire(s, hall);
    $$('.lc').forEach(b => b.onclick = () => {
      const p = BY[b.dataset.p], why = Market.hireBlocked(s, p), short = !s.legends[p.id] && s.money[s.me] < p.value;
      const l = s.legends[p.id], pc = Math.min(100, s.money[s.me] / p.value * 100);
      playerInfo(p.id, `<div class="hire">${l ? `<b>함께하는 중이에요</b><div class="bb"><i style="width:${l.left / Market.LEG_GAMES * 100}%"></i></div><p>리그 ${l.left}경기가 남았어요.</p>${TRY ? '<button class="btn" data-a="bye">돌려보내기</button>' : ''}`
        : `${Market.rivalOf(s, p.id) ? `<p>지금은 <b>${josa(TM[p.team].name, '과', '와')}</b> 함께하고 있어요. 같은 값에 우리 팀으로 데려올 수 있어요.</p>` : ''}<div class="row"><div><b>${won(p.value)}</b><p>리그 ${Market.LEG_GAMES}경기(두 시즌 분량) 동안 함께해요. 쉬는 경기도 세지만, 실시간 대전은 세지 않아요.</p></div><span class="sp"></span>${why ? '' : '<button class="btn gold" data-a="ok">데려오기</button>'}</div>${short ? `<div class="bb"><i style="width:${pc}%"></i></div><p>지금 ${won(s.money[s.me])}, <b>${won(p.value - s.money[s.me])}</b> 더 필요해요.</p>` : why ? `<p class="msg">${why}${TRY ? ' 함께하는 레전드를 눌러 돌려보내면 바꿀 수 있어요.' : ''}</p>` : ''}`}</div>`);
      const ok = $('#pd [data-a=ok]'), bye = $('#pd [data-a=bye]');
      if (bye) bye.onclick = () => { if (!Market.dismiss(s, p)) return; roster(s); S.tac = load(s.me); store.set('ltac.' + s.me, S.tac); saveSeason(); $('#pd').close(); hall(); $('#say').textContent = `${josa(p.short, '을', '를')} 돌려보냈어요. 다른 레전드를 골라 보세요.`; };
      if (ok) ok.onclick = () => { if (!Market.hire(s, p)) return; roster(s); const t = place(p); store.set('ltac.' + s.me, S.tac); saveSeason(); $('#pd').close(); hall(); $('#say').textContent = `${josa(p.short, '이', '가')} 우리 팀에 왔어요! 등번호는 ${p.no}번이에요. ${t}`; };
    });
  }
  /** 새로 온 선수를 가장 도움이 되는 선발 자리에 넣는다 */
  function place(p) {
    const q = FM.FORMATIONS[S.tac.formation]; let bi = -1, bv = 0;
    q.forEach((z, i) => { const c = BY[S.tac.xi[i]], v = p.ovr * FM.fit(p, z.role) * FM.star(p, z.role) - c.ovr * FM.fit(c, z.role) * FM.star(c, z.role); if (v > bv) { bv = v; bi = i; } });
    const rest = S.tac.bench.filter(id => id !== p.id);
    if (bi < 0) { S.tac.bench = [rest[0], p.id].concat(rest.slice(1)).slice(0, 9); return '교체 명단에 넣었어요.'; }
    const old = S.tac.xi[bi]; S.tac.xi[bi] = p.id; S.tac.bench = (BY[old].roles[0] === 'GK' ? [old].concat(rest.filter(id => BY[id].roles[0] !== 'GK')) : [rest[0], old].concat(rest.slice(1))).slice(0, 9);
    S.tac = mend(S.tac, S.me); return `${BY[old].short} 대신 선발에 넣었어요.`;
  }

  /* ---------- 이적 시장 ---------- */
  const mk = { tab: 'buy', pos: '', team: '', sort: 'ovr', can: false, n: 40 };
  /* ---------- 장부 ---------- */
  const SRC = { start: '시작 자금', refund: '대여비 돌려받음', fee: '경기 수당', gate: '입장료', prize: '시즌 상금', quiz: '훈련 상금', sale: '선수 판매', bet: '실시간 대전 상금', ticket: '티켓', wage: '선수 주급', buy: '선수 영입', legend: '레전드 대여', try: '체험 돈' };
  function bookHtml(s) {
    const o = Market.book(s), k = Object.keys(SRC).filter(q => o[q]), up = k.filter(q => o[q] > 0), dn = k.filter(q => o[q] < 0), sum = l => l.reduce((n, q) => n + o[q], 0), max = Math.max(1, ...k.map(q => Math.abs(o[q])));
    const first = s.money[s.me] - sum(k), col = (t, l, c) => `<div class="list"><h3>${t} <b class="num ${c}">${cash0(Math.abs(sum(l)))}</b></h3>${l.sort((a, b) => Math.abs(o[b]) - Math.abs(o[a])).map(q => `<div class="bk bar"><span>${SRC[q]}<i class="${c}" style="width:${Math.max(2, Math.abs(o[q]) / max * 100)}%"></i></span><b class="num">${won(Math.abs(o[q]))}</b></div>`).join('') || '<p class="dim" style="padding:0 14px">아직 없어요.</p>'}</div>`;
    return `<p>${first ? `${s.no}번째 시즌을 <b>${cash0(Math.max(0, first))}</b>로 시작해서 ` : ''}지금 가진 돈은 <b>${cash0(s.money[s.me])}</b>예요.${s.debt ? ` 밀린 주급은 <b class="neg">${won(s.debt)}</b>예요.` : ''}</p><div class="res bks">${col('이번 시즌에 번 돈', up, 'pos')}${col('이번 시즌에 쓴 돈', dn, 'neg')}</div>
      <div class="list" style="margin-top:14px"><h3>최근 기록</h3>${s.ledger.slice(0, 40).map(q => `<div class="bk"><span>${esc(q.text)}<span class="dim">${q.parts ? '<br>' + ['fee', 'gate', 'wage'].filter(x => q.parts[x]).map(x => `${SRC[x]} ${plus(q.parts[x])}`).join(', ') : ` ${q.no}번째 시즌`}</span></span><b class="num ${q.amt < 0 ? 'neg' : ''}">${plus(q.amt)}</b></div>`).join('') || '<p class="dim" style="padding:0 14px">아직 기록이 없어요.</p>'}</div>`;
  }
  function book() {
    dlg.className = ''; dlg.onclose = null; dlg.innerHTML = `<div class="row" style="margin-bottom:12px"><h2>장부</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div>${bookHtml(S.season)}`;
    $('[data-a=x]', dlg).onclick = () => dlg.close(); dlg.showModal(); dlg.scrollTop = 0;
  }
  function market() {
    const s = S.season, me = TM[s.me], cash = () => s.money[s.me], POS = { GK: '골키퍼', DF: '수비수', MF: '미드필더', FW: '공격수' }, last = s.hist[s.hist.length - 1], mid = !League.done(s); // mid: 체험 중에 시즌 도중 연 시장
    const row = (p, extra) => `<button class="pl mk" data-p="${p.id}">${av(p)}<span><b>${esc(p.short)}</b><span class="dim" style="font-size:12.5px">${extra}</span></span><span class="dim ro2">${p.roles.join('/')}</span><span class="ov num">${p.ovr}</span><span class="num pr">${won(p.value)}</span></button>`;
    const head = '<div class="pl mk hd"><span></span><span>선수</span><span class="ro2">포지션</span><span class="ov">능력</span><span class="pr">몸값</span></div>';
    app.innerHTML = `<div class="next" style="--tc:${me.c1};--tx:${on(me.c1)}"><div><small>${mid ? '체험 중에는 언제든 열 수 있어요' : `${s.no}번째 시즌을 ${last.rank}위로 마쳤어요`}</small><h1>이적 시장</h1><span id="cash"></span></div><span class="sp"></span><button class="btn" data-a="next">${mid ? '시장 닫고 리그로' : `${s.no + 1}번째 시즌 시작`}</button></div>${notes(s)}${tryRow(s)}
      <div class="row" style="margin:18px 0 12px">${[['buy', '영입하기'], ['sell', '판매하기'], ['book', '장부와 소식']].map(([k, n]) => `<button class="btn" data-k="${k}">${n}</button>`).join('')}<span class="sp"></span>${TRY ? '' : '<button class="btn" data-a="tn">훈련</button>'}<button class="btn gold" data-a="hall">레전드 센터</button></div><p class="msg ok" id="say" role="status"></p><div id="mb"></div>`;
    const say = t => { $('#say').textContent = t || ''; };
    function draw() {
      $('#cash').textContent = `가진 돈 ${cash0(cash())}, 선수 ${Market.own(s.me).length}명 (최대 ${Market.CAP}명), 경기마다 주급 ${won(Market.wages(s.me))}${Object.keys(s.legends).length ? `, 레전드 ${Object.keys(s.legends).length}명` : ''}`;
      $$('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === mk.tab));
      const note = Market.full(s) ? `<p class="note">선수단이 꽉 찼어요 (${Market.own(s.me).length}/${Market.CAP}명). ${Market.own(s.me).length > Market.CAP ? `${Market.own(s.me).length - Market.CAP + 1}명을 팔아야` : '한 명을 팔아야'} 새 선수를 한 명 데려올 수 있어요.</p>` : '';
      if (mk.tab === 'buy') {
        const l = PLAYERS.filter(p => p.team !== s.me && (!mk.pos || Market.group(p) === mk.pos) && (!mk.team || p.team === mk.team) && (!mk.can || p.value <= cash())).sort((a, b) => mk.sort === 'cheap' ? a.value - b.value || b.ovr - a.ovr : b.ovr - a.ovr || a.value - b.value);
        const opt = (v, n, c) => `<option value="${v}" ${v === c ? 'selected' : ''}>${n}</option>`;
        $('#mb').innerHTML = `${note}<div class="row flt"><select data-s="pos" aria-label="포지션">${opt('', '모든 포지션', mk.pos)}${Object.keys(POS).map(k => opt(k, POS[k], mk.pos)).join('')}</select><select data-s="team" aria-label="팀">${opt('', '모든 팀', mk.team)}${TEAMS.filter(t => t.id !== s.me).map(t => opt(t.id, t.name, mk.team)).join('')}</select><select data-s="sort" aria-label="정렬">${opt('ovr', '능력 높은 순', mk.sort)}${opt('cheap', '몸값 낮은 순', mk.sort)}</select><label><input type="checkbox" ${mk.can ? 'checked' : ''}> 내 돈으로 살 만한 선수만</label></div>
          <div class="list">${head}${l.slice(0, mk.n).map(p => row(p, `${TM[p.team].name}, ${p.ageEst ? '약 ' : ''}${p.age}세`)).join('') || '<p class="dim" style="padding:0 14px">조건에 맞는 선수가 없어요. 조건을 바꿔 보세요.</p>'}</div>${l.length > mk.n ? `<button class="btn" id="more" style="margin-top:12px">더 보기 (${l.length - mk.n}명 남음)</button>` : ''}`;
        $$('[data-s]').forEach(q => q.onchange = () => { mk[q.dataset.s] = q.value; mk.n = 40; draw(); }); $('.flt input').onchange = e => { mk.can = e.target.checked; mk.n = 40; draw(); };
        if ($('#more')) $('#more').onclick = () => { mk.n += 40; draw(); };
        $$('#mb [data-p]').forEach(b => b.onclick = () => buy(BY[b.dataset.p]));
      } else if (mk.tab === 'sell') {
        const l = Market.own(s.me).sort((a, b) => b.ovr - a.ovr), xi = S.tac.xi;
        $('#mb').innerHTML = `${note}<div class="list">${head}${l.map(p => row(p, `${xi.includes(p.id) ? '선발' : '후보'}, 주급 ${won(Market.wage(p))}`)).join('')}</div>`; $$('#mb [data-p]').forEach(b => b.onclick = () => sell(BY[b.dataset.p]));
      } else {
        $('#mb').innerHTML = `${bookHtml(s)}<div style="margin-top:14px">
          <div class="list"><h3>다른 팀 이적 소식</h3>${s.market.news.length ? s.market.news.map(q => `<div class="bk">${av(BY[q.id])}<span><b>${esc(BY[q.id].short)}</b><br><span class="dim">${q.from === 'leg' ? '레전드 센터' : TM[q.from].name}에서 ${josa2(TM[q.to].name)}</span></span><b class="num">${won(q.amt)}</b></div>`).join('') : '<p class="dim" style="padding:0 14px">이번에는 다른 팀끼리의 이적이 없어요.</p>'}</div></div>`;
      }
    }
    const info = p => `<div class="card">${av(p)}<div style="flex:1"><h2>${esc(p.name)}</h2><div class="dim" style="font-size:13px">${TM[p.team].name} / ${p.roles.map(r => ROLE[r]).join(', ')} / ${p.ageEst ? '약 ' : ''}${p.age}세</div>${stats(p)}<button class="lk" data-info="${p.id}">선수 카드 보기</button></div></div>`;
    const done = t => { roster(s); S.tac = load(s.me); store.set('ltac.' + s.me, S.tac); saveSeason(); dlg.close(); say(t); draw(); };
    const top = t => `<div class="row" style="margin-bottom:12px"><h2>${t}</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div>`;
    function buy(p) {
      const slots = FM.FORMATIONS[S.tac.formation]; let cmp = '', d = -99;
      slots.forEach((q, i) => { const c = BY[S.tac.xi[i]], a = Math.round(p.ovr * FM.fit(p, q.role)), b = Math.round(c.ovr * FM.fit(c, q.role)); if (a - b > d) { d = a - b; cmp = a > b ? `우리 팀 ${q.role} 자리의 ${c.short}(${b})보다 ${a - b} 높아요.` : '지금 선발 선수들보다 높지 않아요.'; } });
      const step = Math.max(Market.UNIT, Market.unit(p.value * .05)); let amt = Math.max(Market.UNIT, Math.min(s.market.best[p.id] ? s.market.best[p.id] + step : p.value, Market.unit(cash() - Market.UNIT / 2))), msg = '';
      const show = () => {
        const why = Market.blocked(s, p), poor = cash() < Market.UNIT;
        dlg.className = 'small'; dlg.onclose = null; dlg.innerHTML = `${top('영입 제안')}${info(p)}<p>몸값은 <b>${won(p.value)}</b>, 가진 돈은 <b>${cash0(cash())}</b>예요. 데려오면 주급을 경기마다 <b>${won(Market.wage(p))}</b>씩 줘요. ${cmp}</p>${why || poor ? '' : `<div class="ofr"><button class="btn" data-d="-1" aria-label="금액 내리기">−</button><output>${won(amt)}</output><button class="btn" data-d="1" aria-label="금액 올리기" ${amt + step > cash() ? 'disabled' : ''}>+</button></div><p class="dim">주전이나 인기 선수는 몸값보다 더 줘야 해요. 제안은 ${Market.TRIES - (s.market.tries[p.id] || 0)}번 할 수 있어요.</p>`}<p class="msg" role="status">${msg || why || (poor ? '가진 돈이 없어요.' : '')}</p>${why || poor ? (why.startsWith('선수단은') ? '<div class="row"><span class="sp"></span><button class="btn main" data-a="sl">팔 선수 고르기</button></div>' : '') : '<div class="row"><span class="sp"></span><button class="btn main" data-a="ok">제안하기</button></div>'}`;
        if ($('[data-a=sl]', dlg)) $('[data-a=sl]', dlg).onclick = () => { dlg.close(); mk.tab = 'sell'; draw(); say('팔 선수를 고르세요.'); };
        $('[data-a=x]', dlg).onclick = () => dlg.close(); $$('[data-d]', dlg).forEach(b => b.onclick = () => { amt = Math.max(step, amt + step * b.dataset.d); msg = ''; show(); $(`[data-d="${b.dataset.d}"]`, dlg).focus(); });
        if ($('[data-a=ok]', dlg)) $('[data-a=ok]', dlg).onclick = () => { const r = Market.offer(s, p, amt); if (r.ok) return done(`${josa(p.short, '을', '를')} ${won(amt)}에 영입했어요! 등번호는 ${p.no}번이에요.`); msg = r.msg; saveSeason(); show(); };
      };
      show(); if (!dlg.open) dlg.showModal();
    }
    function sell(p) {
      const why = Market.sellBlocked(s, p), l = why ? [] : Market.bids(s, p);
      dlg.className = 'small'; dlg.onclose = null; dlg.innerHTML = `${top('선수 판매')}${info(p)}<p>몸값은 <b>${won(p.value)}</b>예요. 팔면 경기마다 주급 <b>${won(Market.wage(p))}</b>를 아껴요.</p>${why ? `<p class="msg">${why}</p>` : l.length ? `<div class="list"><h3>사겠다는 팀</h3>${l.map(b => `<div class="bk"><span>${TM[b.team].name}</span><b class="num">${won(b.amt)}</b><button class="btn" data-t="${b.team}">팔기</button></div>`).join('')}</div>` : '<p class="msg">지금은 사겠다는 팀이 없어요.</p>'}`;
      $('[data-a=x]', dlg).onclick = () => dlg.close(); $$('[data-t]', dlg).forEach(b => b.onclick = () => { const q = l.find(z => z.team === b.dataset.t); if (Market.sell(s, p, q.team)) done(`${josa(p.short, '을', '를')} ${TM[q.team].name}에 ${won(q.amt)}에 팔았어요.`); }); dlg.showModal();
    }
    $$('[data-k]').forEach(b => b.onclick = () => { mk.tab = b.dataset.k; say(''); draw(); });
    $('[data-a=hall]').onclick = hall; if (!TRY) $('[data-a=tn]').onclick = training; tryWire(s, hub);
    $('[data-a=next]').onclick = () => mid ? (s.market = null, saveSeason(), hub()) : ask('이적 시장을 닫을까요?', `${s.no + 1}번째 시즌이 시작되고, 다음 이적 시장은 시즌이 끝난 뒤에 열려요. 남은 돈 ${won(cash())}는 그대로 있어요.`, '새 시즌 시작', () => { S.season = Market.next(s, Math.floor(Math.random() * 4294967296)); saveSeason(); hub(); });
    draw();
  }
  const josa2 = w => { const c = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return w + (c && c !== 8 ? '으로' : '로'); };

  /** 내 경기 뒤 같은 라운드의 다른 경기를 한 경기씩 계산한다 (화면이 멈추지 않게) */
  function others(s) {
    app.innerHTML = '<h1>다른 경기장 소식을 기다리는 중</h1><p class="dim" id="wt" role="status"></p>';
    const step = () => {
      if (S.season !== s || !$('#wt')) return;
      const over = League.simNext(s); saveSeason(); if (over) return hub(true);
      $('#wt').textContent = `${League.GAMES}경기 중 ${Object.keys(s.cur).length}경기가 끝났어요.`; setTimeout(step, 15);
    };
    setTimeout(step, 30);
  }

  $('#homeBtn').onclick = $('#brand').onclick = () => {
    if (S.live && !S.live.out.end) return ask('대전에서 나갈까요?', '나가면 이 방에 다시 들어올 수 없어요.', '나가기', start);
    if ($('canvas:not(.sc)', app) && !window.__match.finished) return ask('경기를 그만두고 홈으로 갈까요?', TRY ? '이 경기는 기록되지 않아요.' : `이 경기는 기록되지 않고, 오늘 경기 횟수는 돌아오지 않아요.${S.mode !== 'league' && S.season && S.season.bet ? ' 상금으로 낸 돈도 돌려받지 못해요.' : ''}`, '홈으로', start);
    start();
  };
  /* 뒤로가기: 게임 밖으로 나가지 않고 앞 화면으로 간다. 화면을 누를 때마다 뒤로 갈 칸을 STEPS개까지 쌓아 두고, 뒤로가기 한 번에 한 칸씩 쓴다.
     누르지 않고 쌓은 칸은 크롬이 건너뛰므로 누를 때만 쌓는다. 홈에서는 한 번 더 누르면 나간다 */
  const STEPS = 6; let depth = history.state && history.state.fm || 0, landed = null;
  const stock = () => { if (landed) return; try { while (depth < STEPS) history.pushState({ fm: depth + 1 }, ''), depth++; } catch (e) { /* 못 쌓으면 예전처럼 나간다 */ } };
  addEventListener('click', e => { if (e.isTrusted) stock(); }, true); addEventListener('keydown', e => { if (e.isTrusted && e.key !== 'Escape') stock(); }, true);
  /** 쌓은 칸을 모두 비운 뒤 f를 한다 */
  const unwind = f => { if (!depth) return f(); landed = f; history.go(-depth); };
  addEventListener('popstate', e => {
    const was = depth; depth = e.state && e.state.fm || 0; if (landed) { const f = landed; landed = null; return f(); } if (depth < was) goBack();
  });
  function goBack() {
    const pd = $('#pd'), b = $('[data-a=back],[data-a=bk],[data-a=hub]', app) || S.mode === 'league' && $('[data-a=op]', app);
    if (pd.open) return pd.close(); if (dlg.open) return dlg.close();
    if (S.live && !S.live.out.end || $('canvas:not(.sc)', app) && !window.__match.finished) return $('#homeBtn').onclick(); // 경기와 대전은 물어보고 나간다
    if (b) return b.click(); if (TRY) return leaveTry(); if (!$('.gh')) return start();
    unwind(() => { const t = $('#bye') || document.body.appendChild(Object.assign(document.createElement('p'), { id: 'bye' })); t.setAttribute('role', 'status'); t.textContent = '한 번 더 누르면 게임에서 나가요.'; clearTimeout(goBack.t); goBack.t = setTimeout(() => t.remove(), 3000); });
  }
  addEventListener('beforeunload', e => { if ((!S.live || !depth && !S.live.out.end) && $('canvas:not(.sc)', app) && !window.__match.finished) e.preventDefault(); }); // 실수로 새로고침해 횟수를 잃지 않게 묻는다
  function credits() {
    if (!PHOTO) {
      dlg.className = 'small'; dlg.onclose = null; dlg.innerHTML = `<div class="row"><h2>게임 안내</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div><p>공부하면서 즐기려고 만든 무료 팬 게임이에요. 구단, 선수, 리그와 아무 관계가 없고 돈을 받지 않아요.</p><p>능력치와 몸값은 게임을 위해 정한 값이고 공식 기록이 아니에요.</p><p>게임 기록은 이 기기의 브라우저에 저장돼요. 실시간 대전을 할 때만 선수단과 전술, 경기 중 명령, 감독 이름이 서버에 올라가요. 감독 이름은 대전이 끝나면 지워져요. 진짜 이름 말고 별명을 쓰세요. 이메일은 받지 않아요.</p>`;
      $('[data-a=x]', dlg).onclick = () => dlg.close(); dlg.showModal(); return;
    }
    const link = (u, t) => /^https?:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
    dlg.className = 'small'; dlg.onclose = null; dlg.innerHTML = `<div class="row"><h2>사진 출처</h2><span class="sp"></span><button class="btn" data-a="x">닫기</button></div><p class="dim">위키미디어 공용의 사진을 정사각형으로 잘라 썼습니다. 능력치와 몸값은 게임용 추정치입니다.</p><table>${PHOTO_CREDITS.concat(LEGEND_CREDITS).map(c => `<tr><td>${link(c[5], c[1])}</td><td>${esc(c[2])}</td><td>${link(c[4], c[3])}</td></tr>`).join('')}</table>`;
    $('[data-a=x]', dlg).onclick = () => dlg.close(); dlg.showModal();
  }
  /* 인터넷판은 브라우저가 예전 첫 화면을 잠시 보관한다. 새 판이 나왔으면 홈 화면에 있을 때만 바꿔 연다 (VER은 tools/build_web.py가 넣는다) */
  async function renew() {
    if (!VER || !/^http/.test(location.protocol) || document.hidden) return;
    try {
      const r = await fetch(location.pathname, { cache: 'no-store', signal: AbortSignal.timeout(8000) }), m = r.ok && /data-ver="([0-9a-f]{6})"/.exec(await r.text());
      if (!m || m[1] === VER || sessionStorage.getItem('fm.renew') === m[1] || !$('.gh') || $('#nf') || dlg.open || S.live) return;
      sessionStorage.setItem('fm.renew', m[1]); unwind(() => location.replace(location.pathname + '?v=' + m[1])); // 같은 판으로는 한 번만 바꾼다
    } catch (e) { /* 인터넷이 안 되면 지금 판으로 한다 */ }
  }
  document.addEventListener('visibilitychange', renew);
  start(); renew(); { const R = Live.resume(); if (R) enterRoom(R); } // 대전 중에 새로고침했으면 이어서 한다
})();
