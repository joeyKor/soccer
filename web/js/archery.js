/* 수식양궁 규칙 (화면과 분리): 1~7 숫자 4개를 모두 한 번씩 써서 과녁 숫자를 만든다.
 * 값은 분수 {n, d}로 정확하게 계산한다. 과녁은 모두 만들 수 있는 수만 나오고, 풀이(ex)를 함께 갖는다.
 * 난이도: 0 쉬움(만드는 방법이 많은 사칙연산), 1 보통(방법이 적은 사칙연산), 2 어려움(제곱·세제곱·루트·팩토리얼이 1번 필요), 3 최고(2번 필요) */
(function (root) {
  'use strict';
  const LEVELS = [{ name: '쉬움', prize: 80000, count: 3 }, { name: '보통', prize: 150000, count: 3 }, { name: '어려움', prize: 300000, count: 2 }, { name: '최고', prize: 500000, count: 2 }];
  const MAX = 100, FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320], LIMIT = 1e6;
  const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  const q = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return { n: n / g || 0, d: d / g }; };
  const root2 = n => { const r = Math.round(Math.sqrt(n)); return r * r === n ? r : -1; };
  const OPS = {
    '+': (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d), '-': (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d),
    '*': (a, b) => q(a.n * b.n, a.d * b.d), '/': (a, b) => b.n ? q(a.n * b.d, a.d * b.n) : null,
    sq: a => q(a.n * a.n, a.d * a.d), cu: a => q(a.n ** 3, a.d ** 3), rt: a => { if (a.n < 0) return null; const n = root2(a.n), d = root2(a.d); return n < 0 || d < 0 ? null : q(n, d); }, fa: a => a.d === 1 && a.n >= 0 && a.n < FACT.length ? q(FACT[a.n], 1) : null
  };
  const SIGN = { '+': ' + ', '-': ' - ', '*': ' × ', '/': ' ÷ ' }, POST = { '²': 'sq', '³': 'cu', '!': 'fa' }, MARK = { sq: '²', cu: '³', fa: '!' };
  /** 풀이 조각: v 값, s 수식, p 괄호가 필요한지 정하는 순위 (5 숫자, 4 제곱 등, 2 곱셈, 1 덧셈) */
  const card = n => ({ v: q(n, 1), s: String(n), p: 5 });
  const text = (op, a, b) => {
    const w = (x, need) => x.p < need ? `(${x.s})` : x.s;
    if (MARK[op]) return { s: w(a, 5) + MARK[op], p: 4 }; if (op === 'rt') return { s: '√' + w(a, 5), p: 4 };
    const p = op === '*' || op === '/' ? 2 : 1; return { s: w(a, p) + SIGN[op] + w(b, op === '-' || op === '/' ? p + 1 : p), p };
  };
  const WHY = { '/': '0으로는 나눌 수 없어요.', rt: '루트는 1, 4, 9, 16, 25처럼 같은 수를 두 번 곱한 수에만 쓸 수 있어요.', fa: '팩토리얼은 0부터 8까지의 수에만 쓸 수 있어요.' };
  function calc(op, a, b) { const v = OPS[op](a, b); if (!v) throw { why: WHY[op] }; if (Math.abs(v.n) > LIMIT || v.d > LIMIT) throw { why: '수가 너무 커져요. 다른 방법을 써 보세요.' }; return v; }
  /** 글로 쓴 식을 계산한다: 괄호 → 제곱·세제곱·루트·팩토리얼 → 곱셈과 나눗셈 → 덧셈과 뺄셈. {v} 또는 {why: 계산할 수 없는 이유} */
  function read(s) {
    s = s.replace(/ /g, ''); let i = 0; const bad = { why: '식이 아직 완성되지 않았어요.' };
    const base = () => { if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw bad; return v; } if (!/[0-9]/.test(s[i] || '')) throw bad; return q(+s[i++], 1); };
    const post = (v, l) => l.reduce((x, c) => calc(POST[c], x), v), marks = () => { const l = []; while (POST[s[i]]) l.push(s[i++]); return l; };
    const atom = () => {
      let n = 0; while (s[i] === '√') { n++; i++; } const b = base(), l = marks(), roots = v => { for (let k = 0; k < n; k++) v = calc('rt', v); return v; };
      // √는 바로 뒤의 수에 먼저 걸린다. √3²처럼 그렇게는 안 되고 제곱을 먼저 하면 되는 식도 받아 준다
      if (!n || !l.length) return post(roots(b), l); try { return post(roots(b), l); } catch (e) { return roots(post(b, l)); }
    };
    const mul = () => { let v = atom(); while (s[i] === '×' || s[i] === '÷') { const o = s[i++] === '×' ? '*' : '/'; v = calc(o, v, atom()); } return v; };
    const sum = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') { const o = s[i++]; v = calc(o, v, mul()); } return v; };
    try { const v = sum(); if (i < s.length) throw bad; return { v }; } catch (e) { if (e && e.why) return { why: e.why }; throw e; }
  }
  const show = v => (v.n < 0 ? '-' : '') + Math.abs(v.n) + (v.d > 1 ? '/' + v.d : '');

  /** 만들 수 있는 모든 수. 값마다 c(제곱·세제곱·루트·팩토리얼을 가장 적게 쓴 횟수, 2까지)와 풀이를 찾는다 */
  function solve(nums) {
    const N = nums.length, full = (1 << N) - 1, M = [], W = [], key = v => v.n * 512 + v.d;
    for (let m = 1; m <= full; m++) {
      const S = M[m] = new Map(), C = W[m] = new Map();
      const put = (v, c, op, a, b) => { if (!v || v.n < 0 || v.n > 6000 || v.d > 400) return; const k = key(v), o = S.get(k); if (!o || c < o.c) S.set(k, { v, c, op, a, b }); };
      if (!(m & (m - 1))) { const n = nums[Math.log2(m)]; put(q(n, 1), 0, 'n'); C.set(n, 1); }
      for (let a = (m - 1) & m; a; a = (a - 1) & m) {
        const b = m ^ a; if (a < b) continue;
        for (const x of M[a].values()) for (const y of M[b].values()) { const c = x.c + y.c; if (c > 2) continue; put(OPS['+'](x.v, y.v), c, '+', x, y); put(OPS['*'](x.v, y.v), c, '*', x, y); put(OPS['-'](x.v, y.v), c, '-', x, y); put(OPS['-'](y.v, x.v), c, '-', y, x); put(OPS['/'](x.v, y.v), c, '/', x, y); put(OPS['/'](y.v, x.v), c, '/', y, x); }
        // 사칙연산과 0 이상의 정수만으로 만드는 방법의 수: 아이가 떠올리기 쉬운 정도
        for (const [x, i] of W[a]) for (const [y, j] of W[b]) { const add = v => C.set(v, (C.get(v) || 0) + i * j); add(x + y); add(x * y); add(Math.abs(x - y)); if (y && x % y === 0) add(x / y); if (x && y % x === 0) add(y / x); }
      }
      for (let c = 0; c < 2; c++) for (const x of [...S.values()]) if (x.c === c) for (const op of ['sq', 'cu', 'rt', 'fa']) put(OPS[op](x.v), c + 1, op, x);
    }
    const out = new Map(); for (const x of M[full].values()) if (x.v.d === 1 && x.v.n >= 1 && x.v.n <= MAX) out.set(x.v.n, { c: x.c, ways: W[full].get(x.v.n) || 0, x }); return out;
  }
  const build = x => x.op === 'n' ? card(x.v.n) : Object.assign({ v: x.v }, text(x.op, build(x.a), x.b && build(x.b)));

  /** 과녁판 하나: {nums, t: [{v, lv, ex}]} */
  function board(seed) {
    const rng = FM.makeRng(seed >>> 0), take = (l, n) => { const r = []; while (r.length < n) r.push(l.splice(Math.floor(rng() * l.length), 1)[0]); return r; };
    for (;;) {
      const nums = [0, 0, 0, 0].map(() => 1 + Math.floor(rng() * 7)); if (nums.some(n => nums.filter(k => k === n).length > 2)) continue;
      const all = solve(nums), l = [...all].map(([v, o]) => ({ v, c: o.c, ways: o.ways, x: o.x })), basic = l.filter(o => !o.c && o.ways).sort((a, b) => b.ways - a.ways || a.v - b.v), n = basic.length;
      const pool = [basic.slice(Math.floor(n * .15), Math.ceil(n * .5)), basic.slice(Math.ceil(n * .65)), // 누구나 바로 떠올리는 맨 앞 15%는 뺀다
        l.filter(o => o.c === 1), l.filter(o => o.c === 2)];
      if (pool.some((p, i) => p.length < LEVELS[i].count * 2)) continue;
      return { v: 2, nums, t: [].concat(...pool.map((p, lv) => take(p, LEVELS[lv].count).sort((a, b) => a.v - b.v).map(o => ({ v: o.v, lv, ex: build(o.x).s })))) };
    }
  }
  root.Archery = { LEVELS, read, show, solve, board };
})(typeof window !== 'undefined' ? window : globalThis);
