// 실시간 대전의 작전 시간 점검: node tools/timetest.js [판 수] [첫 번호]   (가짜 시계와 느리고 가끔 끊기는 가짜 통신으로 두 기기를 함께 돌린다)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), ROOT = path.join(__dirname, '..');
for (const f of ['data/players.js', 'data/legends.js', 'js/engine.js', 'js/league.js', 'js/market.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^const (\w+)/gm, 'var $1'));
const real = setImmediate, tick0 = () => new Promise(r => real(r)), T0 = 1.8e12; let now = 0, owner = '', jobs = [], beats = [], db = {}, saved = {}, rng = FM.makeRng(1), cut = {}, bad = false;
globalThis.window = globalThis; Date.now = () => T0 + Math.floor(now); Object.defineProperty(globalThis, 'performance', { value: { now: () => now } });
globalThis.document = { hidden: false }; AbortSignal.timeout = () => undefined;
globalThis.sessionStorage = { setItem: (k, v) => { saved[JSON.parse(v).role] = v; }, getItem: () => saved[owner] || null, removeItem: () => {} };
globalThis.setTimeout = (f, ms) => { const q = { at: now + ms, f }; jobs.push(q); return q; }; globalThis.clearTimeout = q => { jobs = jobs.filter(z => z !== q); };
globalThis.setInterval = (f, ms) => { const q = { at: now + ms, f, ms, owner }; beats.push(q); return q; }; globalThis.clearInterval = q => { beats = beats.filter(z => z !== q); };
globalThis.fetch = (u, o) => { const who = owner; return new Promise((ok, no) => setTimeout(() => {
  if (cut[who] > now || bad && rng() < .03) return no(new Error('net')); const k = u.match(/rooms\/(\w+\/\w)/)[1];
  if (o.method === 'PUT') { db[k] = JSON.parse(o.body).pub; return ok({ ok: true, status: 200 }); } const v = db[k] || null; ok({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) });
}, 30 + rng() * 250)); };
for (const f of ['js/net.js', 'js/live.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const as = (w, f) => { const b = owner; owner = w; try { return f(); } finally { owner = b; } };
async function flow(ms, each) { const end = now + ms; while (now < end) { now += 25; const d = jobs.filter(j => j.at <= now); jobs = jobs.filter(j => j.at > now); d.forEach(j => j.f()); for (const b of beats.slice()) if (b.at <= now) { b.at = now + b.ms; as(b.owner, b.f); } await tick0(); if (each && each() === false) return; } }
const until = async p => { let v, e, done = false; p.then(q => { v = q; done = true; }, q => { e = q; done = true; }); for (let i = 0; i < 2000 && !done; i++) await flow(25); if (e) throw e; assert(done); return v; };
const ids = ['bar', 'seo'], sq = i => PLAYERS.filter(p => p.team === ids[i]), pre = ['rh_', 'rg_'];
const team = i => ({ v: 1, nick: 1, team: ids[i], data: Net.pack(sq(i), Object.assign({ mentality: 1, press: 1, passing: 1, formation: '4-3-3' }, FM.autoPick(sq(i), '4-3-3'))) });
const match = seed => FM.Match({ seed, sides: [0, 1].map(i => { const l = sq(i).map(p => Object.assign({}, p, { id: pre[i] + p.id })); return Object.assign({ players: l, formation: '4-3-3', mentality: 1, press: 1, passing: 1, ai: false }, FM.autoPick(l, '4-3-3')); }) });
const tot = { one: 0, both: 0, missed: 0, reload: 0, alone: 0, long: 0, short: 0 };
async function game(seed) {
  rng = FM.makeRng(seed); jobs = []; beats = []; db = {}; saved = {}; cut = {}; bad = false; const mode = ['both', 'same', 'reload', 'leave', 'cut'][seed % 5], R = [], stops = [[], []], log = [[], []], rd = [0, 1].map(() => rng() < .75), pick = [0, 1].map(() => 200 + Math.floor(rng() * 4900));
  if (mode === 'same') pick[1] = pick[0] + Math.floor(rng() * 120);
  const tag = w => beats.forEach(b => { b.owner = b.owner || w; }); // 누구의 시계인지 적어 두어야 새로고침할 때 옛 기기를 끌 수 있다
  R[0] = await until(as('h', () => Live.create(team(0), false, 0))); tag('h'); R[1] = await until(as('g', () => Live.join(R[0].code, team(1), 0))); tag('g');
  await flow(4000); assert(R[0].opp && R[1].opp); bad = true; // 여기서부터 통신이 가끔 끊긴다
  const start = i => as('hg'[i], () => { const M = match(seed); R[i].begin(M, () => M.step()); }); start(0); start(1);
  const was = [null, null], pressed = [0, 0], acts = [0, 0]; let reloaded = false, left = false, t0 = now, alone = false;
  await flow(260000, () => {
    for (const i of [0, 1]) as('hg'[i], () => {
      if (left && i === 1) return; const r = R[i], M = r.M; if (!M) { if (r.opp) { start(i); was[i] = null; } return; } r.drive(now);
      if (r.stop && !was[i]) { assert(!M.shooting(), '슛 도중에 멈췄다'); stops[i].push([M.tick, r.stop.side]); log[i].push(now); r.at = now; }
      if (r.stop) { assert.equal(M.tick, r.stop.tick, '멈춘 동안 경기가 흘렀다'); assert(!r.canTime()); assert(now - r.at <= 30100, '30초를 넘겨 멈췄다');
        if (acts[i] !== r.stop.tick && now - r.at > 1500) { acts[i] = r.stop.tick; const S = M.sides[i], xi = []; S.pl.forEach(a => xi[a.slot] = a.p.id); r.cmd({ type: 'lineup', formation: S.formation, xi, mentality: (S.mentality + 1) % 3, press: 2, passing: 0 }); }
        if (rd[i] && now - r.at > 3000 + 1500 * i) r.ready(); }
      if (was[i] && !r.stop) (now - r.at > 29000 ? tot.long++ : tot.short++); was[i] = r.stop;
      if (M.tick >= pick[i] && !pressed[i] && r.canTime()) { pressed[i] = 1; r.time(); assert(!r.canTime(), '두 번 부를 수 있다'); }
    });
    if (mode === 'reload' && !reloaded && R[0].stop && now - R[0].at > 2000 && R[1].stop) { reloaded = true; tot.reload++; beats = beats.filter(b => b.owner !== 'g'); R[1] = as('g', () => Live.resume()); assert(R[1]); was[1] = null; }
    if (mode === 'leave' && !left && R[0].stop && R[1].stop && now - R[0].at > 800) { left = true; as('g', () => R[1].leave()); }
    if (mode === 'cut' && !cut.g && R[0].stop) cut.g = now + 8000;
    alone = alone || R[0].solo; return !(R[0].M.finished && (left || R[1].M && R[1].M.finished));
  });
  assert(R[0].M.finished, `${seed} 끝나지 않았다`);
  if (left) { assert(R[0].solo); tot.alone++; } else { assert(R[1].M.finished); assert(!R[0].solo && !R[1].solo, `${seed} 끊긴 것으로 잘못 봤다`); assert.equal(R[0].M.checksum(), R[1].M.checksum(), `${seed} 결과가 다르다`); assert.deepEqual([...new Set(stops[0].map(String))], [...new Set(stops[1].map(String))], `${seed} 멈춘 곳이 다르다`); const n = stops[0].length; assert(n <= 2); assert(stops[0].filter(q => q[1] === 0).length <= 1); n === 2 ? tot.both++ : tot.one++; tot.missed += R[0].missed + R[1].missed; for (const i of [0, 1]) assert.equal(R[i].used[0] + R[i].used[1], n); }
  const sec = (now - t0) / 1000; assert(sec < 145, `${seed} ${sec}초`); return sec;
}
(async () => { const n = +process.argv[2] || 40, a = +process.argv[3] || 1; let max = 0; for (let i = 0; i < n; i++) max = Math.max(max, await game(a + i)); console.log(`작전 시간 통과 ${n}판, 가장 긴 경기 ${max.toFixed(0)}초`, JSON.stringify(tot)); process.exit(0); })().catch(e => { console.log(e.stack.slice(0, 900)); process.exit(1); });
