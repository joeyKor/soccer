/* 실시간 대전의 통신. 화면은 ui.js에 있다.
   두 기기가 같은 경기를 각자 계산하고 명령만 주고받는다. 명령은 D틱(약 1.5초) 뒤에 실행하고,
   "이 틱까지는 새 명령이 없다"는 약속(upto)을 함께 보낸다. 상대가 약속한 틱까지만 경기를 진행하므로 두 화면이 어긋나지 않는다.
   작전 시간: 감독마다 한 번. 'time' 명령이 실행되는 틱(슛이 날아가는 중이면 끝난 뒤)에 두 화면이 멈추고,
   둘 다 준비를 마치거나 REST가 지나면 다시 흐른다. 멈추는 틱은 같은 계산에서 나오므로 늘 같다.
   방: soccer/rooms/코드/{h 방장, g 손님}. 각자 자기 칸에만 쓴다. */
(function () {
  'use strict';
  const D = 150, BEAT = 400, LOBBY = 3000, LOST = 25000, RATE = FM.TICKS / 60, KEY = 'fm.room', REST = 30000, LATE = 300, PROTO = 7; // 한 경기 60초. 속도나 D를 바꾸면 PROTO를 올려 옛 판과 섞이지 않게 한다
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; return h; };
  /** 게임 판이 같은지 보는 값: 능력치 전체와, 정해진 경기 하나를 돌린 결과 */
  let ver = '';
  function version() {
    if (ver) return ver;
    const stat = PLAYERS.concat(LEGENDS).map(p => [p.id, p.roles, p.ovr, p.pac, p.sho, p.pas, p.def, p.sta, p.gk, p.legend, p.sp]), side = a => { const l = PLAYERS.slice(a, a + 25); return Object.assign({ players: l, formation: '4-3-3', mentality: 1, press: 1, passing: 1, ai: true }, FM.autoPick(l, '4-3-3')); };
    return ver = [PROTO, hash(JSON.stringify(stat)).toString(36), FM.Match({ seed: 7, sides: [side(0), side(30)] }).runToEnd().checksum().toString(36)].join('-');
  }
  const str = v => typeof v === 'string' && v.length < 40, opt = v => Number.isInteger(v) && v >= 0 && v <= 2, tick = v => Number.isInteger(v) && v >= 0 && v <= FM.TICKS + D;
  const OK = {
    time: () => true, skill: c => str(c.id), auto: c => typeof c.on === 'boolean', sub: c => str(c.out) && str(c.in),
    lineup: c => Object.hasOwn(FM.FORMATIONS, c.formation) && Array.isArray(c.xi) && c.xi.length === 11 && c.xi.every(str) && opt(c.mentality) && opt(c.press) && opt(c.passing)
  };
  const okCmd = c => !!c && typeof c === 'object' && tick(c.tick) && Object.hasOwn(OK, c.type) && OK[c.type](c);
  /** 상대가 보낸 상태. 모양이 이상하면 null */
  function parse(s) {
    try {
      const o = JSON.parse(s); if (!o || !Number.isFinite(o.q) || !tick(o.upto) || !Array.isArray(o.log) || o.log.length > 200 || !o.log.every(okCmd) || !Number.isInteger(o.seed)) return null; if (!Market.STAKES.includes(o.bet)) o.bet = 0; if (!Number.isInteger(o.go)) o.go = -1;
      if (o.ver !== version()) return { q: o.q, old: true }; o.squad = Net.read(o.team); if (!o.squad) return null;
      if (o.tac !== undefined) { const t = Net.read(Object.assign({}, o.team, { data: o.tac })); if (!t) return null; o.tactic = t; }
      return o;
    } catch (e) { return null; }
  }

  /** role: 'h' 방장, 'g' 손님. out: 내가 보내는 상태 전체 */
  function Room(code, role, key, out) {
    const R = { code, role, side: role === 'h' ? 0 : 1, out, opp: null, seen: performance.now(), heard: 0, denied: false, M: null, solo: false, onchange: null, acc: 0, stop: null, used: [0, 0], missed: 0 };
    const mine = `${Net.DB}rooms/${code}/${role}`, theirs = `${Net.DB}rooms/${code}/${role === 'h' ? 'g' : 'h'}/pub.json`;
    let busy = false, dirty = false, closed = false, es = null, timer = 0, lastSend = 0, polling = false, flows = false, ptr = [0, 0], pend = [[], []], last = 0, view = {}, due = -1, seen = [0, 0], halt = -1e9;
    const tell = () => { if (R.onchange && !closed) R.onchange(); };
    const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ code, role, key, out, t: Date.now() })); } catch (e) { /* 새로고침하면 이어서 못 할 뿐이다 */ } };
    R.send = async function () {
      if (busy) { dirty = true; return; } busy = true;
      do {
        dirty = false; lastSend = performance.now();
        if (R.M && !R.solo) out.upto = Math.min(FM.TICKS, Math.max(out.upto, R.M.tick + D)); // 여기까지는 새 명령을 넣지 않겠다는 약속
        out.q = Math.max(out.q + 1, Date.now()); if (!closed) keep();
        try {
          const r = await fetch(mine + '.json?print=silent', { method: 'PUT', body: Net.seal(key, { s: JSON.stringify(out) }), signal: AbortSignal.timeout(6000), keepalive: closed });
          if (r.status === 401 || r.status === 403) { R.denied = true; busy = false; tell(); return false; } if (!r.ok) throw 0;
        } catch (e) { if (closed) break; dirty = true; await new Promise(q => setTimeout(q, 500)); }
      } while (dirty); busy = false; return true;
    };
    function hear(pub) {
      R.heard = performance.now(); if (!pub || typeof pub.s !== 'string') return; const o = parse(pub.s); if (!o || R.opp && o.q <= R.opp.q) return;
      if (R.opp && R.opp.log && o.log) { const a = R.opp; if (o.log.length < a.log.length) return; o.bet = a.bet; o.noLeg = a.noLeg; if (a.tac !== undefined) { o.tac = a.tac; o.tactic = a.tactic; o.squad = a.squad; o.seed = a.seed; } } // 시작한 뒤에는 팀을 바꿀 수 없다
      R.opp = o; R.seen = performance.now(); pull(1 - R.side, o.log || []); tell();
    }
    function pull(side, log) { while (ptr[side] < log.length) pend[side].push(log[ptr[side]++]); }
    R.listen = function () {
      if (window.EventSource) {
        es = new EventSource(theirs);
        es.addEventListener('put', e => { flows = true; let d; try { d = JSON.parse(e.data); } catch (x) { return; } if (d.path === '/') view = d.data || {}; else view[d.path.slice(1)] = d.data; hear(view); });
        es.addEventListener('patch', e => { try { const d = JSON.parse(e.data); if (d.path === '/') { Object.assign(view, d.data); hear(view); } } catch (x) { /* 다음 확인 때 다시 받는다 */ } });
      }
      timer = setInterval(() => {
        const now = performance.now(), play = R.M && !R.solo; if (now - lastSend > (play ? BEAT : LOBBY) && !(out.end && R.opp && R.opp.end)) R.send();
        // 스트림이 막힌 곳(학교 인터넷 등)에서는 직접 물어본다
        if (now - R.heard > (!flows ? play ? 300 : 2000 : play ? 1500 : 5000) && !polling) { polling = true; fetch(theirs, { signal: AbortSignal.timeout(5000) }).then(r => r.ok ? r.json() : 0).then(d => { if (d !== 0) hear(d); }, () => {}).then(() => { polling = false; }); }
        if (play && document.hidden && R.step) R.drive(now); // 다른 탭을 보는 동안에도 경기는 흘러간다
      }, 200);
    };
    /** 내 명령. 상대에게 알리고, 두 화면에서 같은 틱에 실행한다 */
    R.cmd = function (c) {
      if (!R.M || R.M.finished) return; const raw = id => id.slice(3), q = { type: c.type, tick: R.M.tick + (R.solo ? 0 : D) }; q.tick = Math.max(q.tick, R.solo ? 0 : out.upto);
      for (const k of ['id', 'in', 'out']) if (c[k] !== undefined) q[k] = raw(c[k]); if (c.xi) q.xi = c.xi.map(raw); for (const k of ['on', 'formation', 'mentality', 'press', 'passing']) if (c[k] !== undefined) q[k] = c[k];
      if (out.log.length >= 120 || JSON.stringify(out).length > 11000) return; out.log.push(q); pull(R.side, out.log); if (!R.solo) R.send();
    };
    /** 작전 시간을 부른다. 부를 수 있을 때만 */
    const calls = () => out.log.filter(c => c.type === 'time').length;
    R.canTime = () => !!R.M && !R.M.finished && !R.stop && !R.used[R.side] && calls() === seen[R.side] && Math.max(R.M.tick + (R.solo ? 0 : D), R.solo ? 0 : out.upto) <= FM.TICKS - LATE;
    R.calling = () => calls() > seen[R.side] || due === R.side;
    R.time = () => { if (R.canTime()) R.cmd({ type: 'time' }); };
    /** 작전을 다 짰다고 알린다 */
    R.ready = () => { if (R.stop && out.go !== R.stop.tick) { out.go = R.stop.tick; R.send(); } };
    R.readyOf = s => !!R.stop && (s === R.side ? out.go : R.opp ? R.opp.go : -1) === R.stop.tick;
    R.rest = () => R.stop ? Math.max(0, Math.min(REST, R.stop.end - Date.now())) / 1000 : 0;
    function call(s, tick) { // 상대가 부른 것을 모르고 거의 동시에 불렀으면 없던 일로 하고 기회를 남긴다
      seen[s]++; if (R.used[s] || tick > FM.TICKS - LATE) return; if (due >= 0 || tick <= halt + D) { if (s === R.side) R.missed++; return; } R.used[s] = 1; due = s;
    }
    /** 지금 멈춰 있어야 하는지 */
    function held() {
      const M = R.M;
      if (due >= 0 && !M.shooting()) {
        const t = halt = M.tick, a = out.at; let end = Date.now() + REST;
        if (a && t < a.tick) end = 0; else if (a && t === a.tick) end = a.end; // 새로고침한 뒤 다시 계산하는 중: 지난 작전 시간은 건너뛰고, 하던 것은 남은 만큼만
        if (end > Date.now()) { R.stop = { side: due, tick: t, end }; if (!a || a.tick !== t) { out.at = { tick: t, end }; R.send(); } } due = -1;
      }
      const z = R.stop; if (!z) return false;
      if (Date.now() < z.end && !(R.readyOf(R.side) && (R.solo || R.readyOf(1 - R.side))) && !(!R.solo && R.opp && R.opp.upto > z.tick + D)) return true;
      R.stop = null; if (out.at) out.at.end = 0; keep(); return false;
    }
    function inject() { // 같은 틱이면 늘 방장 것부터
      const M = R.M; for (const s of [0, 1]) while (pend[s].length && pend[s][0].tick <= M.tick) {
        if (pend[s][0].type === 'time') { call(s, pend[s].shift().tick); continue; }
        const c = Object.assign({}, pend[s].shift(), { side: s }), pre = s ? 'rg_' : 'rh_'; delete c.tick;
        for (const k of ['id', 'in', 'out']) if (c[k] !== undefined) c[k] = pre + c[k]; if (c.xi) c.xi = c.xi.map(id => pre + id); M.command(c);
      }
    }
    const free = () => R.solo || R.opp && R.opp.upto > R.M.tick;
    /** 지난 시간만큼 경기를 진행한다. 상대보다 많이 뒤처졌으면(새로고침 등) 빨리 따라간다 */
    R.drive = function (now) {
      const M = R.M, dt = Math.min(now - (last || now), 1500); last = now; if (M.finished) return;
      if (R.stop) { if (held()) { R.acc = 0; if (!R.solo && R.opp && (R.opp.solo !== undefined || R.opp.bye)) R.alone(); return; } last = now; return; }
      const late = R.solo || !R.opp ? 0 : Math.max(Math.min(R.opp.upto, out.upto) - D - M.tick, 0); R.acc = Math.min(R.acc + dt / 1000 * RATE * (late > 450 ? 25 : late > 90 ? 1.6 : 1), 400);
      while (R.acc >= 1 && !M.finished) { if (!free()) { R.acc = 1; break; } inject(); if (held()) { R.acc = 0; break; } R.step(); R.acc--; }
      if (!R.solo && R.opp && !M.finished) { if (R.opp.solo || R.opp.bye || !free() && now - R.seen > LOST) R.alone(); }
      if (M.finished && !out.end) { out.end = { sum: M.checksum(), score: M.score.slice() }; if (!R.solo) { out.upto = FM.TICKS; R.send(); } keep(); }
    };
    /** 상대를 기다리느라 멈춘 시간(초). 아니면 0 */
    R.wait = () => R.M && !R.M.finished && !R.stop && !free() ? Math.max(0, (performance.now() - R.seen) / 1000) : 0; R.LOST = LOST / 1000;
    /** 상대가 돌아오지 않으면 그 팀은 컴퓨터가 맡는다. 되돌리지 않는다 */
    R.alone = function () { if (R.solo) return; R.solo = true; out.solo = R.M.tick; R.M.sides[1 - R.side].ai = true; R.send(); tell(); };
    R.begin = function (M, step) { R.M = M; R.step = step; last = 0; ptr = [0, 0]; pend = [[], []]; due = -1; halt = -1e9; seen = [0, 0]; R.used = [0, 0]; R.stop = null; pull(R.side, out.log); if (R.opp) pull(1 - R.side, R.opp.log); R.send(); };
    const shut = () => { closed = true; clearInterval(timer); if (es) es.close(); forget(); delete out.team.name; }; // 서버에 남는 내 상태에서 감독 이름은 지운다
    R.close = function () { if (closed) return; shut(); if (R.M) R.send(); };
    /** 스스로 나간다 */
    R.leave = function () { if (closed) return; shut(); if (!out.end) out.bye = 1; R.send(); };
    return R;
  }
  const forget = () => { try { sessionStorage.removeItem(KEY); } catch (e) { /* 없음 */ } };
  const fail = why => Object.assign(new Error(why), { why });
  const fresh = (team, noLeg, bet) => ({ q: 0, ver: version(), team, noLeg: !!noLeg, bet: bet || 0, seed: Net.rnd(4294967296), log: [], upto: 0 });
  async function create(team, noLeg, bet) {
    for (let i = 0; i < 2; i++) { const R = Room(Net.newCode(), 'h', Net.newKey(), fresh(team, noLeg, bet)); if (await first(R)) { R.listen(); return R; } } throw fail('deny');
  }
  async function first(R) { let t; const late = new Promise((_, no) => { t = setTimeout(() => no(fail('net')), 9000); }); try { return await Promise.race([R.send(), late]); } catch (e) { R.close(); throw e; } finally { clearTimeout(t); } }
  async function join(code, team, money) {
    let d; try { const r = await fetch(`${Net.DB}rooms/${code}/h/pub.json`, { signal: AbortSignal.timeout(9000) }); if (r.status === 401) throw fail('deny'); if (!r.ok) throw 0; d = await r.json(); } catch (e) { throw e.why ? e : fail('net'); }
    if (!d) throw fail('noroom'); const o = parse(d.s); if (!o) throw fail('badroom'); if (o.old) throw fail('old'); if (o.bye || o.end || o.solo !== undefined) throw fail('gone'); if (o.bet > money) throw fail('poor');
    const R = Room(code, 'g', Net.newKey(), fresh(team)); if (!await first(R)) throw fail('full'); R.listen(); return R;
  }
  /** 새로고침한 뒤 이어서 하기. 이어 갈 방이 없으면 null */
  function resume() {
    try { const d = JSON.parse(sessionStorage.getItem(KEY)); if (!d || Date.now() - d.t > 120000 || d.out.ver !== version() || d.out.end || d.out.bye || d.out.solo !== undefined) return null; const R = Room(d.code, d.role, d.key, d.out); R.listen(); R.send(); return R; } catch (e) { return null; }
  }
  window.Live = { create, join, resume, forget, version };
})();
