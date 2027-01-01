/* 훈련: 과목 고르기 → 놀이 고르기 → 문제 풀이. 번 상금은 ctx.reward로 우리 팀 돈에 더한다.
 * ctx = { app, store, won, seed(), team(내 팀 이름 또는 ''), left(과목: 오늘 더 받을 수 있는 상금), cap(과목: 하루 상금), reward(금액, 설명, 과목) 과목은 ar(수식양궁), sy(심볼 로직), hanja, eng이고 math는 ar과 sy를 합친 것, crumb(글), ask(제목, 글, 버튼, 함수), exit() } */
(function (root) {
  'use strict';
  const A = root.Archery, K = root.Hanja, Y = root.SymbolLogic, E = root.English, SUB = { math: '수학', hanja: '한자', eng: '영어' }, NAME = Object.assign({ ar: '수식양궁', sy: '심볼 로직' }, SUB), LV = A.LEVELS, $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
  let C = null, redo = null;
  /* 휴대폰에서 글자를 쓰는 동안에는 body에 kb를 붙여 문제와 입력칸을 화면 맨 위에 모은다 (style.css의 body.kb).
   * 키보드가 올라온 것을 알려 주지 않는 브라우저가 있어서, 키보드가 아니라 입력칸이 선택됐는지로 정한다.
   * 가려진 높이를 알 수 있으면(seen) 그 자리에 맞추고, 모르면 가장 작게(low) 모은다 */
  const vv = root.visualViewport || { get width() { return innerWidth; }, get height() { return innerHeight; }, offsetTop: 0, offsetLeft: 0, addEventListener(t, f) { root.addEventListener(t, f); } }; let tall = vv.height, wide = vv.width;
  const touch = () => matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0 && innerWidth <= 900 || /Android|iPhone|iPad/i.test(navigator.userAgent);
  const grab = e => { e.focus({ preventScroll: true }); fitKeys(); };
  function fitKeys() {
    const e = document.activeElement, on = !!e && ['sa', 'hi', 'ei', 'h0', 'h1', 'h2', 'h3'].includes(e.id) && !e.disabled && touch(), B = document.body, was = B.className; if (Math.abs(vv.width - wide) > 40) { wide = vv.width; tall = 0; }
    tall = Math.max(tall, vv.height); const seen = on && tall - vv.height > 120;
    if (on) for (const [k, v] of [['--vt', vv.offsetTop], ['--vl', vv.offsetLeft], ['--vw', vv.width], ['--vh', vv.height]]) B.style.setProperty(k, (v || 0) + 'px');
    B.classList.toggle('kb', on); B.classList.toggle('seen', seen); B.classList.toggle('low', on && (!seen || vv.height < 340));
    if (B.className !== was) { if (!on) scrollTo(0, 0); if (redo) redo(); }
  }
  ['resize', 'scroll'].forEach(t => vv.addEventListener(t, fitKeys)); document.addEventListener('focusin', fitKeys); document.addEventListener('focusout', () => setTimeout(fitKeys, 50));
  document.addEventListener('mousedown', e => { const b = document.body.classList.contains('kb') && e.target.closest('button'); if (b && b.dataset.a !== 'bk') e.preventDefault(); }); // 듣기나 모르겠어요를 눌러도 키보드가 내려가지 않게 한다
  const head = (t, back) => { C.crumb(t); scrollTo(0, 0); return `<div class="row"><h1>${t}</h1><span class="sp"></span><button class="btn" data-a="bk">${back}</button></div>`; };
  const purse = k => !C.team() ? '리그를 시작해 내 팀이 생기면 상금을 받을 수 있어요. 지금은 연습으로 풀어요.' : C.left(k) ? `오늘 ${NAME[k]} 훈련으로 ${C.won(C.left(k))}까지 더 벌 수 있어요.` : `오늘 받을 수 있는 ${NAME[k]} 상금 ${C.won(C.cap(k))}를 모두 받았어요. 연습은 계속할 수 있어요.`;
  /** 과목 하나의 오늘 진행: 하루 상금을 모두 받으면 완료 */
  const full = k => C.team() && !C.left(k), badge = k => full(k) ? '<em class="dn1">오늘 완료</em>' : '';
  const bar = k => C.team() ? `<i class="pbar" aria-hidden="true"><i style="width:${(C.cap(k) - C.left(k)) / C.cap(k) * 100}%"></i></i><span>${full(k) ? `오늘 상금 ${C.won(C.cap(k))}를 모두 받았어요.` : `오늘 ${C.won(C.cap(k))} 가운데 <b>${C.left(k) < C.cap(k) ? C.won(C.cap(k) - C.left(k)) : '0유로'}</b> 받음`}</span>` : '';
  function open(ctx) {
    C = ctx; const n = Object.keys(SUB).filter(full).length;
    C.app.innerHTML = `${head('훈련', '홈으로')}<p class="dim">문제를 풀면 상금을 받아요. 모은 돈으로 좋은 선수를 데려오세요.</p><p class="note">${!C.team() ? purse() : n === 3 ? '오늘 훈련을 모두 완료했어요! 연습은 계속할 수 있어요.' : `한 과목에서 상금 ${C.won(C.cap('hanja'))}를 모두 받으면 오늘 완료예요.${n ? ` 지금까지 ${n}과목을 완료했어요.` : ''}`}</p><div class="menu">
      <button class="opt${full('math') ? ' fin' : ''}" data-a="math"><b>수학${badge('math')}</b><span>수식양궁과 심볼 로직을 해요.</span>${bar('math')}</button>
      <button class="opt${full('hanja') ? ' fin' : ''}" data-a="hj"><b>한자${badge('hanja')}</b><span>한자를 보고 음을 써서 승부차기를 해요.</span>${bar('hanja')}</button>
      <button class="opt${full('eng') ? ' fin' : ''}" data-a="en"><b>영어${badge('eng')}</b><span>뜻을 보고 영어 스펠링을 써서 골을 넣어요.</span>${bar('eng')}</button></div>`;
    $('[data-a=bk]').onclick = C.exit; $('[data-a=math]').onclick = math; $('[data-a=hj]').onclick = hanja; $('[data-a=en]').onclick = english;
  }
  function math() {
    C.app.innerHTML = `${head('수학 훈련', '뒤로')}<p class="note">${C.team() && C.left('math') ? '수식양궁과 심볼 로직을 둘 다 완료하면 오늘 수학 완료예요.' : purse('math')}</p><div class="menu"><button class="opt${full('ar') ? ' fin' : ''}" data-a="ar"><b>수식양궁${badge('ar')}</b><span>숫자 4개와 기호로 식을 만들어 과녁의 수를 맞혀요. 어려운 과녁일수록 상금이 많아요.</span>${bar('ar')}</button>
      <button class="opt${full('sy') ? ' fin' : ''}" data-a="sy"><b>심볼 로직${badge('sy')}</b><span>예시를 보고 ★ 같은 기호가 어떤 계산인지 알아내요.</span>${bar('sy')}</button></div>`;
    $('[data-a=bk]').onclick = () => open(C); $('[data-a=ar]').onclick = archery; $('[data-a=sy]').onclick = symbol;
  }

  /* ---------- 수식양궁 ---------- */
  const OPS = [['+', '+', '더하기'], ['-', '−', '빼기'], ['×', '×', '곱하기'], ['÷', '÷', '나누기'], ['(', '(', '괄호 열기'], [')', ')', '괄호 닫기'], ['²', 'x²', '제곱'], ['³', 'x³', '세제곱'], ['√', '√', '루트'], ['!', 'n!', '팩토리얼']];
  const has = (w, a, b) => '136780'.includes(String(w).slice(-1)) ? a : b; // 숫자 뒤의 조사: 일 삼 육 칠 팔 영은 받침이 있다
  const face = (t, hit) => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" class="c"/><circle cx="50" cy="50" r="40" class="w"/><circle cx="50" cy="50" r="33" class="c"/><circle cx="50" cy="50" r="25" class="w"/><text x="50" y="${t.v > 99 ? 57 : 59}" font-size="${t.v > 99 ? 21 : 27}">${t.v}</text>${hit ? '<g class="ar"><path d="M70 30 92 8"/><path d="M85 15v-9M85 15h9M79 21v-9M79 21h9"/></g>' : ''}</svg>`;
  const load = () => { const q = C.store.get('arch'); return q && q.v === 2 && Array.isArray(q.nums) && q.nums.length === 4 && q.nums.every(n => Number.isInteger(n) && n > 0 && n < 8) && Array.isArray(q.t) && q.t.length === 10 && q.t.every(t => Number.isInteger(t.v) && LV[t.lv] && typeof t.ex === 'string' && /^[\d ()+×÷²³√!-]+$/.test(t.ex)) && Array.isArray(q.hit) ? q : null; };
  function archery() {
    const fresh = () => { const b = A.board(C.seed()); return { v: b.v, nums: b.nums, t: b.t, hit: [], over: false }; };
    let g = load() || fresh(), ex, val, shot = -1; // ex: 누른 차례 ({c: 숫자 자리} 또는 {o: 기호}), val: 쏜 식의 값
    const save = () => C.store.set('arch', g), reset = () => { ex = []; val = ''; };
    reset(); save();
    C.app.innerHTML = `${head('수식양궁', '뒤로')}<p class="note" id="pu"></p><div class="arch"><section><div id="tg" class="tg"></div></section>
      <section class="bow"><p class="how">숫자 <b>4개를 모두 한 번씩</b> 써서 과녁의 수를 만들어요.</p><output id="ex" class="ex" aria-label="만든 식"></output><div id="cd" class="cd"></div><div id="op" class="ops2"></div><p class="msg ok" id="say" role="status"></p><div class="row" id="ct"></div>
      <details><summary>기호가 궁금해요</summary><ul><li><b>x²</b> 제곱: 같은 수를 두 번 곱해요. 4² = 4 × 4 = 16</li><li><b>x³</b> 세제곱: 같은 수를 세 번 곱해요. 2³ = 2 × 2 × 2 = 8</li><li><b>√</b> 루트: 두 번 곱해서 그 수가 되는 수예요. 3 × 3 = 9이니까 √9 = 3</li><li><b>n!</b> 팩토리얼: 1까지 차례로 모두 곱해요. 4! = 4 × 3 × 2 × 1 = 24</li><li><b>( )</b> 괄호: 괄호 안을 가장 먼저 계산해요. (2 + 3) × 4 = 20이지만 2 + 3 × 4 = 14</li></ul></details></section></div>`;
    $('[data-a=bk]').onclick = math;
    const say = (t, bad) => { const e = $('#say'); e.textContent = t || ''; e.className = 'msg' + (bad ? '' : ' ok'); };
    const done = () => g.over || g.hit.length === g.t.length;
    const end = () => ex.length && (ex[ex.length - 1].c !== undefined || ')²³!'.includes(ex[ex.length - 1].o)); // 수가 끝난 자리인지
    const open = () => ex.reduce((n, e) => n + (e.o === '(') - (e.o === ')'), 0), rest = () => 4 - ex.filter(e => e.c !== undefined).length, full = () => end() && !open() && !rest();
    const str = () => ex.map(e => e.c !== undefined ? g.nums[e.c] : '+-×÷'.includes(e.o) ? ` ${e.o} ` : e.o).join('');
    /** 지금 누를 수 없는 이유. 누를 수 있으면 '' */
    const cant = k => {
      if (typeof k === 'number') return ex.some(e => e.c === k) ? '이미 쓴 숫자예요. 숫자는 한 번씩만 쓸 수 있어요.' : end() ? '숫자 앞에 기호를 먼저 넣으세요.' : '';
      if (k === '(' || k === '√') return end() ? `${k === '(' ? '괄호' : '루트'} 앞에 더하기나 곱하기 같은 기호를 먼저 넣으세요.` : rest() ? '' : '숫자를 모두 썼어요.';
      if (!end()) return '먼저 숫자를 넣으세요.'; if (k === ')') return open() ? '' : '먼저 여는 괄호가 있어야 해요.';
      return '+-×÷'.includes(k) && !rest() ? '숫자를 모두 썼어요.' : '';
    };
    const guide = () => done() ? '' : full() ? '식이 완성됐어요. 계산해 보고 활을 쏘세요!' : !ex.length ? '숫자와 기호를 눌러 식을 만드세요.' : end() && !rest() ? '괄호를 닫아 주세요.' : end() ? '기호를 고르세요.' : '숫자를 고르세요.';
    function draw(msg, bad) {
      const at = document.activeElement && document.activeElement.dataset.f;
      $('#pu').textContent = purse('ar');
      $('#tg').innerHTML = LV.map((l, lv) => `<div class="tr l${lv}"><p><b>${l.name}</b> ${C.won(l.prize)}</p><div>${g.t.map((t, i) => t.lv === lv ? `<div class="t ${g.hit.includes(i) ? 'hit' : ''} ${i === shot ? 'now' : ''}">${face(t, g.hit.includes(i))}<small>${g.hit.includes(i) ? '맞혔어요' : g.over ? t.ex : ''}</small></div>` : '').join('')}</div></div>`).join('');
      $('#tg').classList.toggle('sols', g.over);
      $('#ex').innerHTML = ex.length ? `<b>${str()}</b>${'<i>)</i>'.repeat(open())}${val ? `<span>= ${val}</span>` : ''}` : '<small>여기에 식이 나와요</small>';
      $('#cd').innerHTML = g.nums.map((n, i) => `<button type="button" class="num4 ${ex.some(e => e.c === i) ? 'used' : ''} ${cant(i) ? 'no' : ''}" data-f="c${i}" data-c="${i}" ${done() ? 'disabled' : ''}><b class="num">${n}</b></button>`).join('');
      $('#op').innerHTML = OPS.map(([k, t, n]) => `<button type="button" class="btn ${cant(k) ? 'no' : ''}" data-f="${k}" data-o="${k}" ${done() ? 'disabled' : ''}><b>${t}</b><small>${n}</small></button>`).join('');
      $('#ct').innerHTML = done() ? '<button class="btn main shoot" data-f="nw" data-a="nw">새 과녁</button>' : `<button class="btn main shoot" data-f="sh" data-a="sh" ${full() ? '' : 'disabled'}>활 쏘기</button><button class="btn" data-f="ud" data-a="ud" ${ex.length ? '' : 'disabled'}>지우기</button><button class="btn" data-f="rs" data-a="rs" ${ex.length ? '' : 'disabled'}>모두 지우기</button><span class="sp"></span><button class="btn" data-f="gv" data-a="gv">풀이 보기</button>`;
      say(msg === undefined ? guide() : msg, bad);
      $$('[data-c]').forEach(b => b.onclick = () => put(+b.dataset.c)); $$('[data-o]').forEach(b => b.onclick = () => put(b.dataset.o)); shot = -1;
      const on = (k, f) => { const b = $(`[data-a=${k}]`, $('#ct')); if (b) b.onclick = f; };
      on('sh', shoot); on('ud', () => { ex.pop(); val = ''; draw(); }); on('rs', () => { reset(); draw(); });
      on('gv', () => C.ask('풀이를 볼까요?', '남은 과녁의 풀이가 모두 나오고, 이 과녁판은 끝나요. 맞혀서 받은 상금은 그대로 있어요.', '풀이 보기', () => { g.over = true; save(); reset(); draw('풀이를 살펴보고 새 과녁에 도전해 보세요.'); }));
      on('nw', () => { g = fresh(); save(); reset(); draw(); scrollTo(0, 0); });
      const f = at && $(`[data-f="${at}"]`); if (f && !f.disabled) f.focus({ preventScroll: true });
    }
    function put(k) { const why = cant(k); if (why) return draw(why, true); ex.push(typeof k === 'number' ? { c: k } : { o: k }); val = ''; draw(); }
    function shoot() {
      const s = str(), c = A.read(s); if (c.why) return draw(c.why, true);
      const n = A.show(c.v), i = g.t.findIndex(t => c.v.d === 1 && t.v === c.v.n); val = n;
      if (i < 0) return draw(`${n}${has(n, '은', '는')} 과녁에 없어요. 식을 지우고 다른 방법을 찾아보세요.`, true);
      if (g.hit.includes(i)) return draw(`${n}${has(n, '은', '는')} 이미 맞힌 과녁이에요. 다른 수를 만들어 보세요.`, true);
      const got = C.reward(LV[g.t[i].lv].prize, '수식양궁 상금', 'ar'); g.hit.push(i); save(); shot = i; reset();
      draw(`명중! ${s} = ${n}. ${got ? `${C.won(got)}를 벌었어요.` : '잘했어요.'}${g.hit.length === g.t.length ? ' 과녁을 모두 맞혔어요!' : ''}`);
      const e = $('.t.now'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    draw();
  }

  /* ---------- 심볼 로직 ---------- */
  function symbol() {
    const Q = Y.round(FM.makeRng(C.seed())), log = []; let n = 0, tries = 0, sum = 0, own = null; // own: 내가 고른 수로 만든 예시. log: 2 한 번에, 1 힌트를 보고, 0 못 맞힘
    C.app.innerHTML = `${head('심볼 로직', '그만하기')}<p class="note" id="pu"></p><div class="sy"><div class="row pk-top"><span id="pn"></span><span class="sp"></span><span class="pk-pips" id="pp"></span></div>
      <p class="how">예시를 보고 기호가 어떤 계산인지 알아내세요. 기호는 늘 같은 방법으로 계산해요.</p><div id="se" class="sy-e"></div>
      <form id="sf" class="sy-q"><label for="sa" id="sq"></label><input id="sa" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="?"><button class="btn main">확인</button></form><form id="sh" class="sy-q sy-h" hidden></form>
      <p id="say" role="status"></p><div id="sx"></div><div class="row"><button class="btn" data-a="gu">모르겠어요</button><button class="btn main shoot" data-a="nx" hidden>다음</button></div></div>`;
    $('[data-a=bk]').onclick = math; const inp = $('#sa'), ok = $('#sf .btn'), gu = $('[data-a=gu]'), nx = $('[data-a=nx]');
    const say = (t, c) => { $('#say').className = 'msg' + (c ? ' ok' : ''); $('#say').textContent = t; };
    function draw() {
      const p = Q[n], l = Y.LEVELS[p.lv]; $('#pu').textContent = purse('sy'); $('#pn').innerHTML = `${n + 1}번 문제, <b class="sl${p.lv}">${l.name}</b> ${C.won(l.prize)}`;
      $('#pp').innerHTML = Q.map((_, i) => `<i class="${log[i] === undefined ? '' : log[i] ? 'o' : 'x'}"></i>`).join('');
      $('#se').innerHTML = p.syms.map((s, k) => `<div>${s.ex.slice(0, 3).concat(tries ? [own ? own[k] : s.ex[3]] : []).map(([a, b, v], i) => `<p class="${i === 3 ? 'new' : ''}">${a} <b>${s.m}</b> ${b} = <span>${v}</span></p>`).join('')}</div>`).join(''); $('#sq').textContent = `${p.ask} =`;
    }
    function next() { tries = 0; own = null; inp.value = ''; inp.disabled = ok.disabled = false; gu.hidden = false; nx.hidden = true; $('#sx').innerHTML = ''; draw(); say('규칙을 찾아 답을 써 보세요.', 1); grab(inp); }
    function close(res) {
      const p = Q[n], got = res ? C.reward(Y.LEVELS[p.lv].prize / (res === 2 ? 1 : 2), '심볼 로직 상금', 'sy') : 0; log[n] = res; sum += got; tries = 1; draw(); $$('#se .new').forEach(e => e.classList.remove('new'));
      inp.value = p.ans; inp.disabled = ok.disabled = true; gu.hidden = true; nx.hidden = false; nx.textContent = n < Q.length - 1 ? '다음' : '결과 보기';
      say(res ? `정답! ${got ? `${C.won(got)}를 벌었어요.` : '잘했어요.'}` : `정답은 ${p.ans}${has(p.ans, '이에요', '예요')}. 규칙을 살펴보세요.`, res);
      $('#sx').innerHTML = `<div class="sy-x">${p.syms.map(s => `<p><b>${s.m}</b> 규칙: ${Y.rule(s.r)}</p>`).join('')}${p.steps.map(t => `<p class="num">${t}</p>`).join('')}</div>`; nx.focus({ preventScroll: true });
    }
    $('#sf').onsubmit = e => {
      e.preventDefault(); if (log[n] !== undefined) return; const v = inp.value.trim(); if (!/^\d+$/.test(v)) return say('답을 숫자로 써 주세요.');
      if (+v === Q[n].ans) return close(tries ? 1 : 2); if (tries) return close(0);
      tries = 1; draw(); say(`${v}${has(v, '은', '는')} 아니에요. 예시를 하나 더 줄게요. 이번에 맞히면 상금의 절반을 받아요.`); inp.select();
    };
    /* 모르겠어요를 처음 누르면 아이가 고른 두 수로 예시를 만들어 준다 */
    const pf = $('#sh'), picking = () => !pf.hidden;
    function pick() {
      const p = Q[n], box = (i, t) => `<input id="h${i}" type="text" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="${t}">`;
      pf.innerHTML = `<div>${p.syms.map((s, i) => `<p>${box(i * 2, `${s.m} 앞 수`)} <b>${s.m}</b> ${box(i * 2 + 1, `${s.m} 뒤 수`)} = ?</p>`).join('')}</div><button class="btn main">보기</button>`;
      $('#sf').hidden = true; pf.hidden = false; gu.textContent = '대신 골라 주세요'; say(`알고 싶은 두 수를 ${p.syms.length > 1 ? '기호마다 ' : ''}넣어 보세요. 답을 보여 줄게요.`, 1); grab($('#h0'));
    }
    function shown(l) {
      own = l; tries = 1; pf.hidden = true; $('#sf').hidden = false; gu.textContent = '모르겠어요'; draw(); say(`${l ? '고른 수로 만든 예시예요' : '예시를 하나 더 줄게요'}. 이번에 맞히면 상금의 절반을 받아요.`, 1); grab(inp);
    }
    pf.onsubmit = e => {
      e.preventDefault(); if (!picking()) return; const p = Q[n], f = [...pf.querySelectorAll('input')], no = f.find(x => !x.value.trim()); if (no) return grab(no);
      const got = []; for (let i = 0; i < p.syms.length; i++) {
        const [a, b] = [f[i * 2], f[i * 2 + 1]].map(x => /^\d+$/.test(x.value.trim()) ? +x.value : NaN), r = Y.probe(p, i, a, b);
        if (r.why) { say({ num: '1부터 99까지의 수를 넣어 주세요.', same: '이미 예시에 있는 두 수예요. 다른 수를 넣어 보세요.', ask: '문제를 푸는 데 쓰는 두 수는 안 돼요. 다른 수를 넣어 보세요.', no: `${p.syms[i].m}${p.syms.length > 1 ? ' 기호' : ''}에는 넣을 수 없는 두 수예요. 예시의 두 수가 어떤 사이인지 보고 다시 골라 보세요.` }[r.why]); grab(f[i * 2]); return f[i * 2].select(); }
        got.push([a, b, r.v]);
      }
      shown(got);
    };
    gu.onclick = () => tries ? close(0) : picking() ? shown(null) : pick();
    nx.onclick = () => {
      if (++n < Q.length) return next(); const good = log.filter(x => x).length;
      C.app.innerHTML = `${head(`${Q.length}문제 중 ${good}문제 정답!`, '뒤로')}<p class="note">${sum ? `상금 ${C.won(sum)}를 벌었어요. ` : ''}${purse('sy')}</p><div class="list sy-r">${Q.map((p, i) => `<div class="bk"><span><b>${Y.LEVELS[p.lv].name}</b> ${p.ask} = ${p.ans}<br><span class="dim">${p.syms.map(s => `${s.m} ${Y.rule(s.r)}`).join(', ')}</span></span><b class="${log[i] ? 'pos' : 'neg'}">${['못 맞힘', '힌트 보고 정답', '정답'][log[i]]}</b></div>`).join('')}</div><p><button class="btn main shoot" data-a="ag">한 판 더</button></p>`;
      $('[data-a=bk]').onclick = math; $('[data-a=ag]').onclick = symbol;
    };
    next();
  }

  /* ---------- 한자 승부차기 ---------- */
  const load2 = () => K.clean(C.store.get('hanja'));
  const word = x => `<div class="pk-w"><b class="hj">${x.c}</b><span>${K.name(x)}</span></div>`;
  function hanja() {
    const rec = load2(), a = K.count(rec), wrong = K.POOL.filter(x => rec[x.c] === 0);
    C.app.innerHTML = `${head('한자 승부차기', '뒤로')}<p class="note">${purse('hanja')}</p><div class="menu"><button class="opt pk-me" data-a="go"><small>한 판에 10번</small><b>승부차기 시작</b><span>준4급, 4급, 준3급에서 아무 한자나 나와요. 한자를 보고 음을 쓰세요. 모르면 훈을 힌트로 볼 수 있어요. 두 번 맞힌 한자는 외운 한자가 돼요.</span><i class="pbar" aria-hidden="true"><i style="width:${a.done / a.all * 100}%"></i></i><span>${a.all}자 중 <b class="num">${a.done}자</b> 외움</span></button></div>
      <div class="hj-g">${K.USE.map(id => { const n = K.count(rec, id), g = K.GRADE[id]; return `<div><b>${g.name}</b> 한 골에 ${C.won(g.prize)}<i class="pbar" aria-hidden="true"><i style="width:${n.done / n.all * 100}%"></i></i>${n.all}자 중 ${n.done}자 외움</div>`; }).join('')}</div>${wrong.length ? `<h2>다시 볼 한자 ${wrong.length}자</h2><div class="pk-l">${wrong.slice(0, 40).map(word).join('')}</div>` : ''}`;
    $('[data-a=bk]').onclick = () => open(C); $('[data-a=go]').onclick = shootout;
  }
  const KEEPER = '<svg class="pk-gk" viewBox="0 0 44 90" aria-hidden="true"><circle cx="22" cy="12" r="10" fill="#f0c09a"/><path d="M4 30 22 26 40 30" stroke="#ff9d1e" stroke-width="9" stroke-linecap="round" fill="none"/><rect x="12" y="25" width="20" height="32" rx="4" fill="#ff9d1e"/><path d="M17 58V84M27 58V84" stroke="#13231b" stroke-width="8" stroke-linecap="round"/></svg>';
  function shootout() {
    const rec = load2(), rng = FM.makeRng(C.seed()), Q = K.round(rec, rng), log = []; let n = 0, got = 0, sum = 0, tries = 0;
    C.app.innerHTML = `${head('한자 승부차기', '그만하기')}<div class="row pk-top"><span id="pn"></span><span class="sp"></span><span class="pk-pips" id="pp"></span></div><div class="hj-q" id="pq"></div>
      <form id="hf" class="pk-goal hw"><div class="pk-net"></div>${KEEPER}<i class="pk-ball" aria-hidden="true"></i><div class="hw-f"><label for="hi">음</label><input id="hi" type="text" lang="ko" autocomplete="off" autocorrect="off" spellcheck="false"><button class="btn">슛</button></div></form>
      <div class="pk-say"><p id="say" role="status"></p><button class="btn" data-a="gu">모르겠어요</button><button class="btn main" data-a="nx" hidden>다음</button></div>`;
    $('[data-a=bk]').onclick = hanja; const ball = $('.pk-ball'), gk = $('.pk-gk'), nx = $('[data-a=nx]'), gu = $('[data-a=gu]'), inp = $('#hi'), shot = $('#hf .btn'), say = (t, c) => { $('#say').className = c || ''; $('#say').textContent = t; };
    const pips = () => { $('#pp').innerHTML = Q.map((_, i) => `<i class="${log[i] === undefined ? '' : log[i] ? 'o' : 'x'}"></i>`).join(''); };
    function draw() {
      const x = Q[n]; tries = 0; $('#pn').textContent = `${n + 1}번째 공, ${K.GRADE[x.g].name} ${C.won(K.GRADE[x.g].prize)}`; $('#pq').innerHTML = `<b class="hj">${x.c}</b><span id="hh" hidden>${x.h} <i id="ha" class="gap"></i></span>`; // 훈은 힌트라서 숨겨 둔다
      ball.className = 'pk-ball'; gk.setAttribute('class', 'pk-gk'); nx.hidden = true; gu.hidden = false; inp.value = ''; inp.className = ''; inp.disabled = shot.disabled = false; say('이 한자의 음을 한글로 쓰고 차세요.'); pips(); grab(inp);
    }
    function close(res, how) {
      const x = Q[n], g = K.GRADE[x.g], state = K.mark(rec, x.c, res); C.store.set('hanja', rec); log[n] = res; const pay = res ? C.reward(res === 2 ? g.prize : Math.ceil(g.prize / 2e4) * 1e4, '한자 승부차기 상금', 'hanja') : 0; if (res) { got++; sum += pay; }
      const k = Math.floor(rng() * 4); ball.classList.add((res ? 'b' : 's') + k); gk.setAttribute('class', `pk-gk b${res ? 3 - k : k}`); // 맞히면 골키퍼가 반대로 뛴다
      inp.value = x.e; inp.className = res ? 'ok' : 'no'; inp.disabled = shot.disabled = true; gu.hidden = true; $('#hh').hidden = false; $('#ha').className = 'gap on'; $('#ha').textContent = x.e;
      const be = (x.e.charCodeAt(0) - 0xac00) % 28 ? '이에요' : '예요'; say(res ? `골! ${K.name(x)}. ${how === 1 ? `바른 음은 ${x.e}${be}. ` : ''}${pay ? `${C.won(pay)}를 벌었어요.` : '잘했어요.'}${res === 2 && state === 2 ? ' 외운 한자예요!' : ''}` : `막혔어요. 정답은 ${K.name(x)}${be}. 다음 판에 먼저 나와요.`, res ? 'o' : 'x');
      nx.textContent = n < Q.length - 1 ? '다음' : '결과 보기'; nx.hidden = false; nx.focus({ preventScroll: true }); pips();
    }
    const help = () => { $('#hh').hidden = false; return '훈을 보여줄게요. 이번에 맞히면 상금의 절반쯤을 받아요.'; };
    $('#hf').onsubmit = e => {
      e.preventDefault(); if (log[n] !== undefined) return; const t = inp.value, r = K.check(Q[n], t); if (!t.trim()) return say('음을 한글 한 글자로 써 주세요.', 'x');
      if (r < 0) return say(/[a-z]/i.test(t) ? '영어가 들어갔어요. 한/영 키를 눌러 한글로 바꿔 주세요.' : '음만 한글 한 글자로 써 주세요.', 'x'); if (r) return close(tries ? 1 : 2, r);
      if (tries++) return close(0); say(`${t.trim().slice(-1)}${(t.trim().slice(-1).charCodeAt(0) - 0xac00) % 28 ? '은' : '는'} 아니에요. ${help()}`, 'x'); inp.select();
    };
    gu.onclick = () => { if (tries++) return close(0); say(help()); inp.value = ''; grab(inp); };
    nx.onclick = () => { if (++n < Q.length) draw(); else end(); };
    function end() {
      const miss = Q.filter((_, i) => !log[i]), c = K.count(rec);
      C.app.innerHTML = `${head(`10번 차서 ${got}골!`, '뒤로')}<p class="note">${sum ? `상금 ${C.won(sum)}를 벌었어요. ` : ''}${purse('hanja')}</p><p>${c.all}자 중 <b>${c.done}자</b>를 외웠어요.</p>${miss.length ? `<h2>다시 볼 한자</h2><p class="dim">소리 내어 읽어 보세요. 다음 판에 먼저 나와요.</p><div class="pk-l">${miss.map(word).join('')}</div>` : '<h2>모두 맞혔어요!</h2>'}<p><button class="btn main shoot" data-a="ag">한 판 더</button></p>`;
      $('[data-a=bk]').onclick = hanja; $('[data-a=ag]').onclick = shootout;
    }
    draw();
  }

  /* ---------- 영어 스펠링 훈련 ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load3 = () => E.clean(C.store.get('eng')), today = () => { const n = new Date(); return Math.floor((n - n.getTimezoneOffset() * 6e4) / 864e5); };
  // 발음: 기기에 들어 있는 영어 목소리를 쓴다. 없으면 글자로 보여준다
  const synth = root.speechSynthesis, voice = () => { const l = synth ? synth.getVoices().filter(v => /^en/i.test(v.lang)) : []; return l.find(v => /en.US/i.test(v.lang) && v.localService) || l.find(v => /en.US/i.test(v.lang)) || l[0]; };
  if (synth) synth.getVoices(); // 첫 부름에 목소리 목록을 준비하게 한다
  function speak(t) { const v = voice(); if (!v) return; synth.cancel(); const q = new SpeechSynthesisUtterance(t); q.voice = v; q.lang = v.lang; q.rate = .85; synth.speak(q); }
  const SPK = '<svg viewBox="0 0 24 24" width="1.2em" height="1.2em" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.500 8.500 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const lit = x => x.f ? esc(E.blank(x, '\u0001')).replace(/\u0001/g, `<mark>${esc(x.f)}</mark>`) : esc(x.s); // 예문에서 배우는 단어를 눈에 띄게
  const card = x => `<div class="en-w"><div><b>${esc(x.w)}</b>${voice() ? `<button class="spk" data-s="${esc(x.w)}" aria-label="${esc(x.w)} 발음 듣기">${SPK}</button>` : ''}</div><span>${esc(x.m)}</span><p>${lit(x)}${voice() ? ` <button class="spk ss" data-s="${esc(x.s)}" aria-label="예문 듣기">${SPK}</button>` : ''}</p></div>`;
  const spk = () => $$('[data-s]').forEach(b => b.onclick = () => speak(b.dataset.s));
  function english() {
    const rec = load3(), n = E.count(rec), due = E.dues(rec, today()).length, l = E.ALL.filter(x => rec[x.k]), hard = l.filter(x => rec[x.k][3] > 1).sort((p, q) => rec[q.k][3] - rec[p.k][3]).slice(0, 30);
    const box = (q, name, open) => q.length ? `<details${open ? ' open' : ''}><summary>${name} ${q.length}개</summary><div class="en-l">${q.map(card).join('')}</div></details>` : '';
    C.app.innerHTML = `${head('영어 스펠링', '뒤로')}<p class="note">${purse('eng')}</p><div class="menu"><button class="opt pk-me" data-a="go"><small>한 판에 8문제</small><b>스펠링 쓰기 시작</b><span>단어 ${n.all.toLocaleString()}개 가운데 아무 단어나 나와요. 세 번 맞히면 외운 단어가 돼요.</span><span><b class="num">${n.done}개</b> 외움${n.going ? `, ${n.going}개 배우는 중` : ''}${due ? `, 오늘 복습할 단어 ${due}개` : ''}</span></button></div>
      <div class="en-d">${box(hard, '자주 틀리는 단어', 1)}${box(l.filter(x => rec[x.k][0] < 3), '배우는 단어')}${box(l.filter(x => rec[x.k][0] >= 3), '외운 단어')}</div>`;
    $('[data-a=bk]').onclick = () => open(C); $('[data-a=go]').onclick = spelling; spk();
  }
  function spelling() {
    const rec = load3(), d = today(), rng = FM.makeRng(C.seed()), { q: Q, news } = E.round(rec, d, rng), log = [], ups = []; let n = 0, sum = 0;
    const quit = () => { if (synth) synth.cancel(); english(); };
    if (!news.length) return play();
    C.app.innerHTML = `${head('새 단어를 만나요', '그만하기')}<p class="dim">소리 내어 읽고 스펠링을 잘 보세요. 다 봤으면 문제를 풀어요.</p><div class="en-l">${news.map(card).join('')}</div><p><button class="btn main shoot" data-a="go">문제 풀기</button></p>`;
    $('[data-a=bk]').onclick = quit; $('[data-a=go]').onclick = play; spk();

    function play() {
      C.app.innerHTML = `${head('영어 스펠링', '그만하기')}<div class="row pk-top"><span id="pn"></span><span class="sp"></span><span class="pk-pips" id="pp"></span></div><div class="en-q" id="eq"></div><form id="ef" class="en-p"></form><div class="pk-say"><p id="say" role="status"></p><button class="btn" data-a="gu">모르겠어요</button><button class="btn main" data-a="nx" hidden>다음</button></div><div id="ec"></div>`;
      $('[data-a=bk]').onclick = quit; $('[data-a=nx]').onclick = () => { if (++n < Q.length) draw(); else end(); }; draw();
    }
    function draw() {
      const x = Q[n], kd = E.kind(rec, x.k), sent = kd === 'write' && x.f, { ans, tail } = E.target(x, kd), key = E.letters(ans), W = E.slots(ans), other = key !== E.letters(x.w), stage = E.stage(rec, x.k);
      let tries = 0, hint = E.hints(ans, kd, rng); const nx = $('[data-a=nx]'), gu = $('[data-a=gu]'), v = !!voice(), read = x.f ? x.s : x.w; // 문제와 함께 예문을 읽어 준다. 예문에 그 단어가 없으면 단어를 읽는다
      if (synth) synth.cancel();
      const say = (m, cl) => { $('#say').className = cl || ''; $('#say').textContent = m; };
      $('#pn').textContent = `${n + 1}번 문제, ${stage >= 3 ? '복습 ' : ''}${sent ? '문장에 쓰기' : '스펠링 쓰기'} ${C.won(E.PRIZE[kd])}`; $('#pp').innerHTML = Q.map((_, i) => `<i class="${log[i] === undefined ? '' : log[i] ? 'o' : 'x'}"></i>`).join('');
      nx.hidden = true; gu.hidden = false; $('#ec').innerHTML = '';
      $('#eq').innerHTML = `${x.f ? `<p class="en-s">${esc(E.blank(x, '\u0001' + tail)).replace(/\u0001/g, '<i class="gap"></i>')}</p>` : ''}<p class="en-m">${esc(x.m)}</p>${v ? `<button type="button" class="spk" data-s="${esc(read)}">${SPK} ${x.f ? '예문' : '단어'} 듣기</button>` : ''}`; spk();
      let at = 0; const max = Math.max(...W.map(w => w.length)), size = Math.max(max, Math.min(key.length, 9));
      $('#ef').innerHTML = `<i class="gl2" aria-hidden="true"></i><div class="sl" style="--n:${size}" aria-hidden="true">${W.map(w => `<span class="wd">${w.map(q => { const i = at++; return `<span class="lt" data-i="${i}"></span>${q.tail ? '<span class="ap">’</span>' : ''}`; }).join('')}</span>`).join('')}</div><i class="eb" aria-hidden="true"></i><input id="ei" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="en" aria-label="${esc(x.m)}의 영어 스펠링 쓰기, ${key.length}글자"><button class="btn shoot2">슛</button>`;
      const inp = $('#ei'), box = $('#ef'), ball = $('.eb'), lt = $$('.lt'), low = [...ans.replace(/[^a-z]/gi, '')]; let val = '';
      function show() {
        lt.forEach((e, i) => { e.textContent = val[i] !== undefined ? val[i] : hint.has(i) ? low[i] : ''; e.className = `lt${val[i] !== undefined ? ' in' : ''}${i === val.length && log[n] === undefined ? ' now' : ''}`; });
        if (log[n] !== undefined) return; const e = lt[Math.min(val.length, lt.length - 1)], a = e.getBoundingClientRect(), b = box.getBoundingClientRect(); ball.style.left = a.left - b.left + a.width / 2 + 'px'; ball.style.top = a.bottom - b.top + 17 + 'px';
      }
      const first = other ? '문장에 맞게 모양이 조금 바뀐 단어예요. 끝까지 쓰세요.' : sent ? '문장의 빈칸에 들어갈 스펠링을 쓰세요.' : kd === 'half' ? '보이는 글자를 도움 삼아 빈칸에 들어갈 스펠링을 쓰세요.' : '예문을 읽고 빈칸에 들어갈 스펠링을 쓰세요.';
      redo = () => { if (document.contains(box)) show(); }; say(first); show(); grab(inp); if (v) speak(read);
      function close(res) {
        if (log[n] !== undefined) return; const now = E.mark(rec, x.k, res, d); C.store.set('eng', rec); log[n] = res; const pay = res ? C.reward(E.PRIZE[kd] / (res === 2 ? 1 : 2), '영어 스펠링 상금', 'eng') : 0; sum += pay; if (now >= 3 && stage < 3) ups.push(x);
        $('#pp').children[n].className = res ? 'o' : 'x'; inp.disabled = true; $('.shoot2').disabled = true; gu.hidden = true;
        lt.forEach((e, i) => { e.textContent = low[i]; e.className = `lt ${res || val[i] === key[i] ? 'ok' : 'no'}`; }); $$('.gap').forEach(q => { q.className = 'gap on'; q.textContent = ans; });
        if (res) { const g = $('.gl2'); ball.style.left = '50%'; ball.style.top = g.offsetTop + 24 + 'px'; } // 휴대폰에서는 골대가 아래쪽에 있다
        say(res ? `골! ${pay ? `${C.won(pay)}를 벌었어요.` : '잘했어요.'}${now >= 3 && stage < 3 ? ' 외운 단어예요!' : ''}` : '막혔어요. 빨간 글자를 잘 보세요. 다음 판에 먼저 나와요.', res ? 'o' : 'x');
        $('#ec').innerHTML = card(x); spk(); speak(x.s); nx.textContent = n < Q.length - 1 ? '다음' : '결과 보기'; nx.hidden = false; nx.focus({ preventScroll: true });
      }
      inp.oninput = () => { if (/[ㄱ-힣]/.test(inp.value)) say('한글이 들어갔어요. 한/영 키를 눌러 영어로 바꿔 주세요.', 'x'); val = E.letters(inp.value).slice(0, key.length); show(); };
      box.onclick = () => grab(inp);
      box.onsubmit = e => {
        e.preventDefault(); if (log[n] !== undefined) return; if (!val) return say('영어로 스펠링을 써 주세요.', 'x'); if (val === key) return close(tries ? 1 : 2);
        if (other && val === E.letters(x.w)) return say('거의 맞았어요! 문장에 맞게 끝이나 모양을 바꿔 보세요.'); if (val.length < key.length) return say(`아직 ${key.length - val.length}글자가 남았어요. 끝까지 써 보세요.`, 'x');
        if (tries++) return close(0); const bad = [...key].filter((q, i) => val[i] !== q).length; [...key].forEach((q, i) => { if (val[i] === q) hint.add(i); }); // 맞은 자리는 보여주고 다시 쓰게 한다
        val = inp.value = ''; show(); say(`${bad}글자가 달라요. 맞은 글자를 남겨 둘게요. 이번에 맞히면 상금의 절반을 받아요.`, 'x'); grab(inp);
      };
      gu.onclick = () => { if (tries++) return close(0); const rest = low.map((_, i) => i).filter(i => !hint.has(i)).sort(() => rng() - .5); rest.slice(0, Math.ceil(rest.length / 2)).forEach(i => hint.add(i)); show(); say('글자를 더 보여줄게요. 이번에 맞히면 상금의 절반을 받아요.'); grab(inp); };
    }
    function end() {
      const ok = log.filter(v => v).length, miss = [...new Set(Q.filter((_, i) => !log[i]))], c = E.count(rec);
      C.app.innerHTML = `${head(`${Q.length}문제 중 ${ok}골!`, '단어장 보기')}<p class="note">${sum ? `상금 ${C.won(sum)}를 벌었어요. ` : ''}${purse('eng')}</p><p>지금까지 <b>${c.done}개</b>를 외웠고 ${c.going}개를 배우고 있어요.</p>${ups.length ? `<h2 class="en-h">이번에 외운 단어</h2><div class="en-l">${ups.map(card).join('')}</div>` : ''}${miss.length ? `<h2 class="en-h">다시 볼 단어</h2><p class="dim">소리 내어 읽고 한 번씩 써 보세요. 다음 판에 먼저 나와요.</p><div class="en-l">${miss.map(card).join('')}</div>` : ''}<p><button class="btn main shoot" data-a="ag">한 판 더</button></p>`;
      $('[data-a=bk]').onclick = english; $('[data-a=ag]').onclick = spelling; spk();
    }
  }
  root.Train = { open };
})(window);
