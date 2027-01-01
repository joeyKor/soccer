// 영어 스펠링 훈련 점검: node tools/englishtest.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), R = path.join(__dirname, '..');
vm.runInThisContext(['js/engine.js', 'data/english.js', 'js/english.js'].map(f => fs.readFileSync(path.join(R, f), 'utf8')).join('\n')); const E = English, rng = FM.makeRng(3); let long = '', word = '', odd = 0, base = 0, tails = 0;
assert.equal(E.ALL.length, Object.keys(E.BY).length);
for (const x of E.ALL) {
  assert(x.w && x.m && x.s && !/[<>]/.test(x.w + x.m + x.s)); if (x.f) { const b = E.blank(x, '____'); assert(b.includes('____') && !b.toLowerCase().split(/[^a-z']+/).includes(x.f.toLowerCase()), b + x.f); }
  for (const kd of ['half', 'first', 'write']) { const q = E.target(x, kd); assert.equal((q.ans + q.tail).toLowerCase(), (x.f || x.w).toLowerCase()); if (kd === 'half') { if (E.letters(q.ans) !== E.letters(x.w)) odd++; else base++; if (q.tail) tails++; } }
  for (const t of [x.w, x.f || x.w]) { const s = E.slots(t), n = s.flat().length; assert.equal(s.flat().map(q => q.c).join('').toLowerCase(), E.letters(t), t); assert(s.every(w => w.length), t); if (n > E.letters(long).length) long = t; s.forEach(w => { if (w.length > word.length) word = w.map(q => q.c).join(''); });
    const h = E.hints(t, 'half', rng), f = E.hints(t, 'first', rng); assert(h.has(0) && f.size === s.length); assert(n < 3 || h.size < n, t); }
}
console.log('단어', E.ALL.length, '가장 긴 답', long, '가장 긴 단어', word, '/ 배울 때 원래 단어를 씀', base, '(꼬리를 보여줌', tails + ')', '예문 모양을 씀', odd);
{ const r = {}, k = E.ALL[0].k; assert.equal(E.kind(r, k), 'half'); E.mark(r, k, 2, 1); assert.equal(E.kind(r, k), 'first'); E.mark(r, k, 1, 1); assert.equal(E.kind(r, k), 'first'); E.mark(r, k, 2, 1); assert.equal(E.kind(r, k), 'write'); E.mark(r, k, 0, 1); assert.deepEqual(r[k], [1, 1, 1, 1]); E.mark(r, k, 2, 1); E.mark(r, k, 2, 1); assert.equal(r[k][0], 3); E.mark(r, k, 2, 3); assert.deepEqual(r[k].slice(0, 2), [3, 1]); assert.equal(E.dues(r, 4).length, 1); E.mark(r, k, 2, 4); assert.equal(r[k][0], 4); E.mark(r, k, 2, 11); assert.equal(r[k][0], 5); E.mark(r, k, 0, 12); assert.equal(r[k][0], 2);
  assert.deepEqual(E.clean({ [k]: [9, 1, 0, 0], zzzz: [1, 1, 0, 0], constructor: [1, 1, 0, 0] }), {}); assert.equal(E.merge({ [k]: [1, 9, 0, 0] }, { [k]: [3, 2, 0, 0] })[k][0], 3); }
// 무작위: 첫 판에 나오는 새 단어가 고르게 퍼지는지
{ const s = new Map(); for (let i = 0; i < 3000; i++) E.round({}, 1, rng).news.forEach(x => s.set(x.k, (s.get(x.k) || 0) + 1)); const v = [...s.values()]; assert(s.size > E.ALL.length * .98); assert(Math.max(...v) < 20); console.log('첫 판 3000번에 나온 서로 다른 새 단어', s.size); }
for (const p of [1, .8, .6]) {
  const rec = {}; let pay = 0, n = 0; const at = {}; for (let d = 0; d < 60; d++) { for (let b = 0; b < 2; b++) {
    const { q, news } = E.round(rec, d, rng); assert.equal(q.length, 8); assert(news.length <= 4 && news.every(x => !rec[x.k]));
    for (const x of q) { const kd = E.kind(rec, x.k), r = rng() < p ? 2 : rng() < .5 ? 1 : 0; pay += r ? E.PRIZE[kd] / (r === 2 ? 1 : 2) : 0; n++; E.mark(rec, x.k, r, d); } } at[d + 1] = E.count(rec).done; }
  console.log(`정답률 ${p * 100}%: 하루 2판씩 7일 ${at[7]}개, 30일 ${at[30]}개, 60일 ${at[60]}개 외움. 한 판 평균 상금 ${(pay / (n / 8) / 1e4).toFixed(0)}만`);
}
console.log('통과');
