// 심볼 로직 점검: node tools/symboltest.js [판 수]
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), R = path.join(__dirname, '..');
for (const f of ['js/engine.js', 'js/symbol.js']) vm.runInThisContext(fs.readFileSync(path.join(R, f), 'utf8'));
const S = SymbolLogic, N = +process.argv[2] || 200, rng = FM.makeRng(5), all = S.TYPES.flat(2), t0 = Date.now();
// 풀이 글을 처음부터 읽어 계산한다 (규칙의 계산과 따로)
function read(t) {
  const num = s => { assert(/^[\d ()+×÷-]+$/.test(s), s); return Function(`return ${s.replace(/×/g, '*').replace(/÷/g, '/')}`)(); };
  t = t.replace(/이어 붙이기\(([^,]+), ([^)]+)\)/g, (_, a, b) => `${num(a)}${num(b)}`).replace(/몫 (\d+) \+ 나머지 (\d+)/, '$1 + $2');
  let m = t.match(/^(\d+) ÷ (\d+)의 (몫|나머지)$/); if (m) return m[3] === '몫' ? Math.floor(m[1] / m[2]) : m[1] % m[2];
  return num(t);
}
let slow = 0, max = 0, n = 0; const used = new Map(), show = {}, refused = {};
for (let k = 0; k < N; k++) {
  const t = Date.now(), l = S.round(rng); slow = Math.max(slow, Date.now() - t); assert.deepEqual(l.map(p => p.lv), S.PLAN); assert.notEqual(l[1].type, l[2].type);
  for (const p of l) {
    n++; assert(Number.isInteger(p.ans) && p.ans >= 0 && p.ans < 100000); max = Math.max(max, p.ans);
    for (const s of p.syms) {
      used.set(s.r, (used.get(s.r) || 0) + 1); assert.equal(new Set(s.ex.map(String)).size, 4);
      for (const [a, b, v] of s.ex) { assert(Number.isInteger(v) && v >= 0); assert.equal(read(s.r.t(a, b)), v, s.r.t(a, b)); }
      if (s.r.on === 'mix') assert.equal(new Set(s.ex.slice(0, 3).map(([a, b]) => a > b)).size, 2, '큰 수가 앞과 뒤에 모두 나와야 한다');
    }
    if (p.lv < 3) {
      const s = p.syms[0], [x, y] = p.ask.match(/\d+/g).map(Number); assert(!s.ex.some(([a, b]) => a === x && b === y));
      for (const q of all) if (q.z <= s.r.z && s.ex.slice(0, 3).every(([a, b, v]) => q.f(a, b) === v)) assert.equal(q.f(x, y), p.ans, `${s.r.name} / ${q.name}`);
      show[s.r.name] = show[s.r.name] || s.ex.slice(0, 3).map(([a, b, v]) => `${a}${s.m}${b}=${v}`).join(' ') + `  → ${p.steps[0]}`;
    } else assert(p.syms.every(s => s.r.on === '' || s.r.on === 'mix'));
    // 아이가 고른 수로 만드는 예시: 보여준 답은 규칙과 같고, 문제의 수와 이미 나온 수는 거절한다
    p.syms.forEach((s, i) => {
      for (let a = 1; a <= 30; a++) for (let b = 1; b <= 30; b++) { const r = S.probe(p, i, a, b); if (r.why) { refused[r.why] = (refused[r.why] || 0) + 1; continue; } assert(Number.isInteger(r.v) && r.v >= 0); assert.equal(read(s.r.t(a, b)), r.v, s.r.t(a, b)); }
      assert(['ask', 'same'].includes(S.probe(p, i, ...p.use[i]).why)); assert.equal(S.probe(p, i, s.ex[0][0], s.ex[0][1]).why, 'same'); assert.equal(S.probe(p, i, s.ex[3][0], s.ex[3][1]).v, p.use[i][0] === s.ex[3][0] && p.use[i][1] === s.ex[3][1] ? undefined : s.ex[3][2]);
      for (const [a, b] of [[0, 3], [3, 0], [100, 2], [NaN, 2], [1.5, 2]]) assert.equal(S.probe(p, i, a, b).why, 'num');
    });
    p.steps.forEach(t => { const m = t.match(/^\d+ . \d+ = (.+) = (\d+)$/); assert.equal(read(m[1]), +m[2], t); }); assert(p.steps[p.steps.length - 1].endsWith(`= ${p.ans}`));
  }
}
console.log('고른 수 거절', JSON.stringify(refused)); console.log('통과', n + '문제, 유형', S.TYPES.map(l => l.length).join('+'), '규칙', S.TYPES.map(l => l.flat().length).join('+') + '=' + all.length, '쓰인 규칙', used.size, '가장 큰 답', max, '가장 느린 판', slow + 'ms', ((Date.now() - t0) / 1000).toFixed(1) + '초');
const plain = l => l.flat().filter(r => r.on === '' || r.on === 'mix').length; console.log('최고 짝', plain(S.TYPES[0]) * plain(S.TYPES[1]) * 2);
all.filter(r => r.on && r.on !== 'gt' || r.name.startsWith('이어')).forEach(r => console.log('  ' + r.name + ': ' + show[r.name]));
