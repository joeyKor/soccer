// 한자 승부차기 점검: node tools/hanjatest.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), R = path.join(__dirname, '..');
for (const f of ['js/engine.js', 'data/hanja.js', 'js/hanja.js']) vm.runInThisContext(fs.readFileSync(path.join(R, f), 'utf8').replace(/^const (\w+)/gm, 'var $1'));
const H = Hanja, rng = FM.makeRng(7); assert.deepEqual(HANJA.map(g => g.list.length), [150, 199, 200, 200]); assert.equal(Object.keys(H.BY).length, 749); assert.equal(H.POOL.length, 549);
// 답 확인
const x = c => H.BY[c]; assert.equal(H.check(x('烈'), ' 렬 '), 2); assert.equal(H.check(x('烈'), '열'), 1); assert.equal(H.check(x('落'), '낙'), 1); assert.equal(H.check(x('念'), '염'), 1); assert.equal(H.check(x('烈'), '넬'), 0); assert.equal(H.check(x('烈'), 'fuf'), -1); assert.equal(H.check(x('烈'), 'ㄹ'), -1); assert.equal(H.check(x('烈'), '매울 렬'), 2); assert.equal(H.check(x('級'), '등급 급'), 2); assert.equal(H.check(x('級'), '등급'), -1);
for (const q of H.POOL) { assert(/^[가-힣]$/.test(q.e)); assert.equal(H.check(q, q.e), 2); assert.equal(H.check(q, H.name(q)), 2); const s = H.soft(q.e); if (s) assert.equal(H.check(q, s), 1); }
console.log('첫머리 소리도 받는 한자', H.POOL.filter(q => H.soft(q.e)).map(q => `${q.c}${q.e}/${H.soft(q.e)}`).join(' '));
// 단계
{ const r = {}; assert.equal(H.mark(r, '加', 1), 0); assert.equal(H.mark(r, '加', 2), 1); assert.equal(H.mark(r, '加', 1), 1); assert.equal(H.mark(r, '加', 2), 2); assert.equal(H.mark(r, '加', 1), 2); assert.equal(H.mark(r, '加', 0), 0); }
// 무작위: 급수가 한자 수만큼 고르게 나오는지
{ const n = { gjun4: 0, g4: 0, gjun3: 0 }; for (let i = 0; i < 3000; i++) H.round({}, rng).forEach(q => n[q.g]++); for (const g of H.USE) assert(Math.abs(n[g] / 30000 - H.count({}, g).all / 549) < .02); console.log('급수 비율', JSON.stringify(n)); }
for (const p of [1, .8, .5]) {
  const rec = {}, at = {}; let pay = 0, n = 0; while (n < 400 && H.count(rec).done < 549) {
    n++; const b = H.count(rec), q = H.round(rec, rng); assert.equal(q.length, 10); assert.equal(new Set(q).size, 10); assert(q.filter(o => rec[o.c] === 0).length >= Math.min(4, b.wrong), '틀린 것이 먼저 나온다'); assert(q.every(o => H.USE.includes(o.g)));
    for (const o of q) { const r = rng() < p ? 2 : rng() < .5 ? 1 : 0; pay += r ? H.GRADE[o.g].prize / (r === 2 ? 1 : 2) : 0; H.mark(rec, o.c, r); } at[n] = H.count(rec).done;
  }
  console.log(`정답률 ${p * 100}%: 60판 ${at[60]}자, 120판 ${at[120]}자, ${n}판에 ${H.count(rec).done}/549자 외움. 한 판 평균 상금 ${(pay / n / 1e4).toFixed(0)}만`);
}
assert.deepEqual(H.clean({ 加: 2, 可: 5, x: 1, constructor: 1, 角: 0 }), { 加: 2, 角: 0 }); assert.deepEqual(H.clean(null), {});
console.log('통과');
