/* 영어 스펠링 훈련 규칙 (화면과 분리)
 * 기록 rec = {단어: [단계, 마지막으로 푼 날, 틀려서 다시 나올지(0|1), 틀린 횟수]}
 * 모든 문제는 스펠링을 직접 쓴다. 단계 0 글자 반쯤 보고 쓰기 → 1 첫 글자만 보고 쓰기 → 2 예문에 나온 모양 쓰기 → 3 외움(3일 뒤 복습) → 4(7일 뒤 복습) → 5 완전히 외움
 * 한 번에 맞히면 한 단계 위로, 두 번째에 맞히면 그대로, 못 맞히면 한 단계 아래로 간다 */
(function (root) {
  'use strict';
  const SIZE = 8, NEW = 4, WAIT = { 3: 3, 4: 7 }, PRIZE = { half: 60000, first: 120000, write: 200000 }, BY = {};
  const ALL = ENGLISH.map(([w, m, s, f]) => BY[w.toLowerCase()] = { k: w.toLowerCase(), w, m, s, f: f === 1 ? w : f });
  const clean = r => { const o = {}; if (r && typeof r === 'object') Object.keys(r).forEach(k => { const v = r[k]; if (Object.hasOwn(BY, k) && Array.isArray(v) && v.length === 4 && v.every(n => Number.isInteger(n) && n >= 0) && v[0] <= 5 && v[2] <= 1) o[k] = v.slice(); }); return o; };
  const merge = (a, b) => { const o = clean(a), q = clean(b); Object.keys(q).forEach(k => { if (!o[k] || q[k][0] > o[k][0] || q[k][0] === o[k][0] && q[k][1] > o[k][1]) o[k] = q[k]; }); return o; };
  const st = (rec, k) => rec[k] ? rec[k][0] : -1, due = (rec, k, d) => { const r = rec[k]; return !!r && WAIT[r[0]] !== undefined && d - r[1] >= WAIT[r[0]]; };
  const count = rec => { const l = Object.values(rec); return { all: ALL.length, done: l.filter(r => r[0] >= 3).length, going: l.filter(r => r[0] < 3).length }; };
  const dues = (rec, d) => Object.keys(rec).filter(k => due(rec, k, d));
  /** res: 2 한 번에, 1 두 번째에, 0 못 맞힘 */
  function mark(rec, k, res, d) {
    const r = rec[k] || [0, d, 0, 0]; let n = r[0]; if (res === 2) n = n < 3 ? n + 1 : due(rec, k, d) ? n + 1 : n; else if (!res) n = Math.max(0, Math.min(n, 3) - 1);
    rec[k] = [n, n === r[0] && n >= 3 ? r[1] : d, res ? 0 : 1, r[3] + (res ? 0 : 1)]; return n; // 복습할 날이 아닐 때 푼 것은 날짜를 미루지 않는다
  }
  const kind = (rec, k) => { const n = st(rec, k); return n < 1 ? 'half' : n === 1 ? 'first' : 'write'; };
  /** 한 판 8문제: 틀린 것 3, 복습할 날이 된 것 2, 배우는 것 4까지 넣고 아무 새 단어(4까지)로 채운다. 그래도 모자라면 덜 익힌 단어를 한 번 더 낸다 */
  function round(rec, d, rng) {
    const mix = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const l = mix(ALL), pick = [], add = (q, n) => q.forEach(x => { if (n > 0 && pick.length < SIZE && !pick.includes(x)) { pick.push(x); n--; } });
    const going = l.filter(x => { const n = st(rec, x.k); return n >= 0 && n < 3; }), wrong = going.filter(x => rec[x.k][2]), due2 = mix(dues(rec, d)).sort((a, b) => rec[a][1] - rec[b][1]).map(k => BY[k]), fresh = l.filter(x => !rec[x.k]);
    add(wrong, 3); add(due2, 2); add(going.filter(x => !rec[x.k][2]).sort((a, b) => rec[a.k][1] - rec[b.k][1]), 4); add(fresh, NEW); add(wrong, 9); add(going, 9); add(due2, 9);
    const news = pick.filter(x => !rec[x.k]), q = mix(pick), low = q.filter(x => st(rec, x.k) < 3);
    for (let i = 0; q.length < SIZE && low.length; i++) q.push(low[i % low.length]);
    for (const x of l) { if (q.length >= SIZE) break; if (!q.includes(x)) q.push(x); } // 모두 외운 뒤의 연습
    return { q, news };
  }
  const letters = t => t.replace(/[^a-z]/gi, '').toLowerCase(); // 띄어쓰기, 붙임표, 따옴표는 안 써도 된다
  /** 글자 자리: 단어마다 [글자, ...]. 따옴표는 글자에 붙여 그대로 보여준다 */
  const slots = t => t.split(/[ -]/).map(w => [...w.matchAll(/([a-z])('?)/gi)].map(m => ({ c: m[1], tail: m[2] })));
  /** 처음에 보여줄 글자 자리(0부터). half는 첫 글자와 나머지의 반쯤, 그 밖에는 단어마다 첫 글자 */
  function hints(t, kd, rng) {
    const out = new Set(), W = slots(t); let n = 0; for (const w of W) { out.add(n); if (kd === 'half') { const rest = w.map((_, i) => n + i).slice(1).sort(() => rng() - .5); rest.slice(0, Math.floor(rest.length / 2)).forEach(i => out.add(i)); } n += w.length; } return out;
  }
  /** 쓸 답 ans와 예문에서 빈칸 뒤에 그대로 보여줄 꼬리 tail. 외우는 중에는 원래 단어를 쓰고(allow + s), 꼬리로 나눌 수 없거나 마지막 단계면 예문에 나온 모양을 통째로 쓴다 */
  function target(x, kd) {
    if (!x.f) return { ans: x.w, tail: '' }; const t = x.f.slice(x.w.length);
    return kd !== 'write' && x.f.toLowerCase().startsWith(x.k) && /^('s|s|es|d|ed|r|er|st|est|ing)?$/.test(t) ? { ans: x.f.slice(0, x.w.length), tail: t } : { ans: x.f, tail: '' };
  }
  /** 예문에서 답 자리를 비운다 */
  const blank = (x, fill) => x.s.split(x.f).join(fill);
  root.English = { SIZE, PRIZE, BY, ALL, clean, merge, count, dues, mark, kind, round, letters, slots, hints, target, blank, stage: (rec, k) => st(rec, k) };
})(typeof window !== 'undefined' ? window : globalThis);
