/* 심볼 로직 규칙 (화면과 분리): 예시를 보고 기호(★ 등)가 뜻하는 계산을 알아내 새 문제를 푼다.
 * 문제를 낼 때 간단한 규칙 3만여 개를 모두 대 보고, 똑같이 간단하거나 더 간단한데 답이 다른 규칙이
 * 예시에 맞으면 그 문제는 버린다 (답이 둘이 되지 않게) */
(function (root) {
  'use strict';
  const LEVELS = [{ name: '쉬움', prize: 80000 }, { name: '보통', prize: 120000 }, { name: '어려움', prize: 200000 }, { name: '최고', prize: 300000 }], PLAN = [0, 1, 1, 2, 3], MARKS = ['★', '◆', '●', '▲', '■'];
  const join = (a, b) => Number(`${a}${b}`), quo = (a, b) => Math.floor(a / b), { max, min, abs } = Math;
  /* 규칙: f 계산, t 숫자를 넣은 식, name 규칙 설명, z 복잡한 정도, on 숫자 고르는 법
   * on: '' 아무 수나, gt 앞 수가 큼, mix 앞 수가 큰 예와 작은 예를 섞음, div 나머지가 있는 나눗셈, exact 나누어떨어지는 나눗셈, join 이어 붙이기 */
  const val = (k, a, b) => k[0] * a * a + k[1] * b * b + k[2] * a * b + k[3] * a + k[4] * b + k[5];
  const size = k => k.reduce((n, c, i) => n + (c ? 1 : 0) + (i < 5 && abs(c) > 1 ? 1 : 0), 0);
  // 사칙연산 규칙: k는 계수 [a², b², ab, a, b, 상수]
  const P = (k, t, gt) => ({ f: (a, b) => val(k, a, b), t, name: t('앞 수', '뒤 수'), z: size(k), on: gt ? 'gt' : '' });
  const X = (on, z, name, f, t) => ({ f, t, name, z, on });
  const N = (f, ...l) => l.map(f);
  // 난이도마다 [유형, 유형, ...], 유형마다 [규칙, 규칙, ...]. 유형을 먼저 고르고 그 안에서 규칙을 고른다
  const TYPES = [
    [
      N(n => P([0, 0, 0, 1, 1, n], (a, b) => `${a} + ${b} + ${n}`), 1, 2, 3, 4, 5),
      N(n => P([0, 0, 0, 1, 1, -n], (a, b) => `${a} + ${b} - ${n}`), 1, 2),
      [P([0, 0, 0, 2, 1, 0], (a, b) => `${a} × 2 + ${b}`), P([0, 0, 0, 1, 2, 0], (a, b) => `${a} + ${b} × 2`)],
      N(n => P([0, 0, 0, 1, -1, n], (a, b) => `${a} - ${b} + ${n}`, 1), 1, 2, 3),
      [X('mix', 2, '큰 수 - 작은 수', (a, b) => abs(a - b), (a, b) => `${max(a, b)} - ${min(a, b)}`)],
      [X('join', 2, '이어 붙이기(앞 수, 뒤 수)', join, (a, b) => `이어 붙이기(${a}, ${b})`)]
    ], [
      N(n => P([0, 0, 1, 0, 0, n], (a, b) => `${a} × ${b} + ${n}`), 1, 2, 3, 4, 5),
      N(n => P([0, 0, 1, 0, 0, -n], (a, b) => `${a} × ${b} - ${n}`), 1, 2, 3),
      [P([0, 0, 1, 1, 0, 0], (a, b) => `${a} × ${b} + ${a}`), P([0, 0, 1, 0, 1, 0], (a, b) => `${a} × ${b} + ${b}`), P([0, 0, 1, -1, 0, 0], (a, b) => `${a} × ${b} - ${a}`), P([0, 0, 1, 0, -1, 0], (a, b) => `${a} × ${b} - ${b}`)],
      [P([0, 0, 0, 3, 1, 0], (a, b) => `${a} × 3 + ${b}`), P([0, 0, 0, 1, 3, 0], (a, b) => `${a} + ${b} × 3`), P([0, 0, 0, 3, -1, 0], (a, b) => `${a} × 3 - ${b}`, 1)],
      [X('div', 2, '앞 수 ÷ 뒤 수의 몫', quo, (a, b) => `${a} ÷ ${b}의 몫`), X('div', 2, '앞 수 ÷ 뒤 수의 나머지', (a, b) => a % b, (a, b) => `${a} ÷ ${b}의 나머지`)],
      N(n => X('exact', 3, `앞 수 ÷ 뒤 수 + ${n}`, (a, b) => quo(a, b) + n, (a, b) => `${a} ÷ ${b} + ${n}`), 1, 2, 3),
      [X('mix', 3, '큰 수 × 2', (a, b) => max(a, b) * 2, (a, b) => `${max(a, b)} × 2`)],
      [X('join', 2, '이어 붙이기(뒤 수, 앞 수)', (a, b) => join(b, a), (a, b) => `이어 붙이기(${b}, ${a})`), ...N(n => X('join', 3, `이어 붙이기(앞 수, 뒤 수) + ${n}`, (a, b) => join(a, b) + n, (a, b) => `이어 붙이기(${a}, ${b}) + ${n}`), 1, 2, 3)]
    ], [
      [P([0, 0, 1, 1, 1, 0], (a, b) => `${a} × ${b} + ${a} + ${b}`)],
      [P([1, 0, 0, 0, 1, 0], (a, b) => `${a} × ${a} + ${b}`), P([0, 1, 0, 1, 0, 0], (a, b) => `${a} + ${b} × ${b}`), P([1, 0, 0, 0, -1, 0], (a, b) => `${a} × ${a} - ${b}`, 1)],
      [P([1, 1, 0, 0, 0, 0], (a, b) => `${a} × ${a} + ${b} × ${b}`), P([1, -1, 0, 0, 0, 0], (a, b) => `${a} × ${a} - ${b} × ${b}`, 1)],
      N(n => P([0, 0, 0, n, n, 0], (a, b) => `(${a} + ${b}) × ${n}`), 2, 3, 4),
      [P([1, 0, 1, 0, 0, 0], (a, b) => `(${a} + ${b}) × ${a}`), P([0, 1, 1, 0, 0, 0], (a, b) => `(${a} + ${b}) × ${b}`)],
      [P([0, 0, 2, 0, 0, 0], (a, b) => `${a} × ${b} × 2`)],
      [X('div', 3, '앞 수 ÷ 뒤 수의 몫 + 나머지', (a, b) => quo(a, b) + a % b, (a, b) => `몫 ${quo(a, b)} + 나머지 ${a % b}`)],
      [X('exact', 3, '앞 수 ÷ 뒤 수 + 뒤 수', (a, b) => quo(a, b) + b, (a, b) => `${a} ÷ ${b} + ${b}`)],
      [X('mix', 4, '큰 수 × 2 + 작은 수', (a, b) => max(a, b) * 2 + min(a, b), (a, b) => `${max(a, b)} × 2 + ${min(a, b)}`), X('mix', 4, '큰 수 × 2 - 작은 수', (a, b) => max(a, b) * 2 - min(a, b), (a, b) => `${max(a, b)} × 2 - ${min(a, b)}`)],
      [X('join', 4, '이어 붙이기(앞 수, 뒤 수) + 앞 수 + 뒤 수', (a, b) => join(a, b) + a + b, (a, b) => `이어 붙이기(${a}, ${b}) + ${a} + ${b}`)],
      [X('gt', 4, '이어 붙이기(앞 수 - 뒤 수, 앞 수 + 뒤 수)', (a, b) => join(a - b, a + b), (a, b) => `이어 붙이기(${a} - ${b}, ${a} + ${b})`)]
    ]
  ];
  let family = null;
  /** 아이가 떠올릴 만한 다른 규칙들 */
  function others() {
    if (family) return family; family = [];
    for (const c1 of [0, 1, -1, 2]) for (const c2 of [0, 1, -1, 2]) for (const c3 of [0, 1, -1, 2]) for (let p = -3; p <= 5; p++) for (let q = -3; q <= 5; q++) for (let s = -10; s <= 10; s++) { const k = [c1, c2, c3, p, q, s], z = size(k); if (z && z <= 5) family.push({ f: (a, b) => val(k, a, b), z }); }
    for (const base of [max, min, quo, (a, b) => a % b, join, (a, b) => join(b, a), (a, b) => abs(a - b)]) for (const m of [1, 2, 3]) for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) for (let s = -5; s <= 5; s++) family.push({ f: (a, b) => base(a, b) * m + p * a + q * b + s, z: 2 + (m > 1) + abs(p) + abs(q) + (s ? 1 : 0) });
    family.push({ f: (a, b) => join(abs(a - b), a + b), z: 4 }, { f: (a, b) => join(a + b, abs(a - b)), z: 4 }, ...TYPES.flat(2)); return family;
  }
  const fits = (r, ex) => others().filter(o => o.z <= r.z && ex.every(([a, b, v]) => o.f(a, b) === v));

  function problem(lv, rng, skip) {
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1)), any = l => l[Math.floor(rng() * l.length)];
    const pair = (r, used) => {
      for (;;) {
        let b = int(r.on === 'gt' ? 1 : 2, 9), a = r.on === 'div' ? int(10, 40) : r.on === 'exact' ? b * int(2, 9) : int(2, 9);
        if (a === b || r.on === 'gt' && a < b || r.on === 'div' && a % b === 0 || r.on === 'exact' && a > 50 || used.some(([x, y]) => x === a && y === b)) continue;
        if (r.on === 'mix' && used.length === 2 && (a > b) === (used[0][0] > used[0][1]) && (a > b) === (used[1][0] > used[1][1])) continue;
        return [a, b, r.f(a, b)];
      }
    };
    for (;;) {
      const two = lv === 3, marks = MARKS.slice().sort(() => rng() - .5).slice(0, two ? 2 : 1), plain = l => l.map(t => t.filter(r => r.on === '' || r.on === 'mix')).filter(t => t.length), type = two ? null : any(TYPES[lv].filter(t => t !== skip));
      const rs = two ? [any(any(plain(TYPES[0]))), any(any(plain(TYPES[1])))].sort(() => rng() - .5) : [any(type)];
      const sets = rs.map(r => { const ex = []; while (ex.length < 4) ex.push(pair(r, ex)); return ex; }); // 앞의 3개를 보여주고 마지막 하나는 힌트
      const fam = rs.map((r, i) => fits(r, sets[i].slice(0, 3))), line = (i, a, b) => `${a} ${marks[i]} ${b} = ${rs[i].t(a, b)} = ${rs[i].f(a, b)}`;
      if (!two) {
        const q = pair(rs[0], sets[0]); if (q[2] < 0 || fam[0].some(o => o.f(q[0], q[1]) !== q[2])) continue;
        return { lv, type, syms: [{ m: marks[0], r: rs[0], ex: sets[0] }], ask: `${q[0]} ${marks[0]} ${q[1]}`, use: [[q[0], q[1]]], ans: q[2], steps: [line(0, q[0], q[1])] };
      }
      const a = int(2, 6), b = int(2, 6), c = int(2, 6), v = rs[0].f(a, b), w = rs[1].f(v, c); if (v < 2 || v > 30 || w < 1 || a === b) continue;
      if (fam[0].some(o => fam[1].some(u => u.f(o.f(a, b), c) !== w))) continue;
      return { lv, syms: rs.map((r, i) => ({ m: marks[i], r, ex: sets[i] })), ask: `(${a} ${marks[0]} ${b}) ${marks[1]} ${c}`, use: [[a, b], [v, c]], ans: w, steps: [line(0, a, b), line(1, v, c)] };
    }
  }
  /** 아이가 고른 두 수로 i번째 기호의 예시를 만든다: { v } 또는 { why: num 범위 밖, same 이미 있는 예시, ask 문제의 수, no 이 규칙으로 계산할 수 없는 수 } */
  function probe(p, i, a, b) {
    const { r, ex } = p.syms[i], has = l => l.some(([x, y]) => x === a && y === b);
    if (![a, b].every(x => Number.isInteger(x) && x >= 1 && x <= 99)) return { why: 'num' };
    if (has(ex.slice(0, 3))) return { why: 'same' };
    if (has([p.use[i]])) return { why: 'ask' };
    if (r.on === 'gt' && a <= b || r.on === 'exact' && a % b) return { why: 'no' };
    const v = r.f(a, b); return v < 0 ? { why: 'no' } : { v };
  }
  const round = rng => { let last = null; return PLAN.map(lv => { const p = problem(lv, rng, last); last = p.type; return p; }); }; // 보통 두 문제는 서로 다른 유형
  root.SymbolLogic = { LEVELS, PLAN, TYPES, problem, probe, round, rule: r => r.name };
})(typeof window !== 'undefined' ? window : globalThis);
