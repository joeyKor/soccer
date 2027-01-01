/* 한자 승부차기 규칙 (화면과 분리): 한자를 보고 음을 직접 쓴다. 한 번 틀리거나 모르겠다고 하면 훈을 힌트로 보여준다
 * 기록 rec = {글자: n}: 없으면 새 한자, 0 틀린 한자, 1 한 번 맞힘, 2 외운 한자
 * 한 판 10개는 세 급수(USE)를 합친 곳에서 무작위로 고른다: 틀린 것 최대 4, 새것 4(틀린 것이 쌓이면 2나 0), 나머지는 맞힌 적 있는 것. 모자라면 서로 채운다 */
(function (root) {
  'use strict';
  const SIZE = 10, USE = ['gjun4', 'g4', 'gjun3'], BY = {}; HANJA.forEach(g => g.list.forEach(([c, h, e]) => BY[c] = { c, h, e, g: g.id })); // 3급도 옮긴 기록을 잃지 않게 BY에는 둔다
  const GRADE = Object.fromEntries(HANJA.map(g => [g.id, g])), POOL = Object.values(BY).filter(x => USE.includes(x.g)), name = x => `${x.h} ${x.e}`;
  const clean = r => { const o = {}; if (r && typeof r === 'object') Object.keys(r).forEach(k => { if (Object.hasOwn(BY, k) && [0, 1, 2].includes(r[k])) o[k] = r[k]; }); return o; };
  /** id가 없으면 세 급수 모두 */
  const count = (rec, id) => { const l = id ? POOL.filter(x => x.g === id) : POOL, n = v => l.filter(x => rec[x.c] === v).length; return { all: l.length, done: n(2), wrong: n(0), once: n(1) }; };
  /** res: 2 한 번에 맞힘, 1 두 번째에 맞힘(제자리), 0 못 맞힘 */
  const mark = (rec, c, res) => { rec[c] = res === 2 ? Math.min(2, (rec[c] || 0) + 1) : res ? rec[c] || 0 : 0; return rec[c]; };
  function round(rec, rng) {
    const mix = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const l = mix(POOL), of = v => l.filter(x => rec[x.c] === v), wrong = of(0), fresh = of(undefined), two = of(2), known = two.splice(0, 1).concat(of(1), two); // 외운 한자는 한 개만 섞고, 한 번 맞힌 것을 먼저 낸다
    const pick = wrong.splice(0, 4).concat(fresh.splice(0, of(0).length < 4 ? 4 : of(0).length < 12 ? 2 : 0)); // 틀린 것이 쌓이면 새 한자를 줄인다
    for (const more of [known, fresh, wrong]) pick.push(...more.splice(0, SIZE - pick.length)); return mix(pick);
  }
  /** 낱말 첫머리에서 바뀌는 소리: 렬 → 열, 락 → 낙, 녀 → 여. 바뀌지 않으면 '' */
  function soft(e) {
    const n = e.charCodeAt(0) - 0xac00, a = Math.floor(n / 588), v = Math.floor(n % 588 / 28), y = [2, 3, 6, 7, 12, 17, 20].includes(v), to = a === 5 ? (y ? 11 : 2) : a === 2 && y ? 11 : -1;
    return to < 0 ? '' : String.fromCharCode(0xac00 + to * 588 + n % 588);
  }
  /** 쓴 답: 2 맞음, 1 첫머리 소리로 씀(맞음), 0 틀림, -1 한글 한 글자가 아님. 훈까지 쓴 답도 받는다 */
  function check(x, text) {
    let t = text.normalize('NFC').replace(/[\s,]/g, ''); for (const h of [x.h.replace(/[\s,]/g, ''), ...x.h.split(', ').map(q => q.replace(/\s/g, ''))]) if (t.length === h.length + 1 && t.startsWith(h)) { t = t.slice(-1); break; }
    return !/^[가-힣]$/.test(t) ? -1 : t === x.e ? 2 : t === soft(x.e) ? 1 : 0;
  }
  root.Hanja = { SIZE, USE, GRADE, BY, POOL, name, clean, count, mark, round, check, soft };
})(typeof window !== 'undefined' ? window : globalThis);
