// firebase-rules.json의 식을 실제로 계산하는 시험용 Realtime Database: node tools/rulesim.js 로 규칙 점검, 다른 시험에서는 require해서 쓴다
const fs = require('fs'), path = require('path'), http = require('http');
String.prototype.matches = function (r) { return r.test(this); };
const get = (o, p) => p.reduce((q, k) => q !== null && typeof q === 'object' && Object.hasOwn(q, k) ? q[k] : null, o);
const set = (o, p, v) => { if (!p.length) return v; const c = o !== null && typeof o === 'object' ? { ...o } : {}, w = set(get(c, [p[0]]), p.slice(1), v); if (w === null) delete c[p[0]]; else c[p[0]] = w; return Object.keys(c).length ? c : null; };
const snap = (root, p) => ({ val: () => get(root, p), exists: () => get(root, p) !== null, child: k => snap(root, p.concat(k.split('/'))), parent: () => snap(root, p.slice(0, -1)), isString: () => typeof get(root, p) === 'string', isNumber: () => typeof get(root, p) === 'number', hasChildren: l => l.every(k => get(root, p.concat(k)) !== null) });
function make(rules) {
  let db = null; const subs = [];
  const test = (x, p, nw, now, v) => typeof x === 'boolean' ? x : x === undefined ? null : !!new Function('data', 'newData', 'now', ...Object.keys(v), 'return ' + x)(snap(db, p), snap(nw, p), now, ...Object.values(v));
  const down = (r, k, v) => r && (r[k] !== undefined ? [r[k], v] : (() => { const w = Object.keys(r).find(q => q[0] === '$'); return w ? [r[w], { ...v, [w]: k }] : [null, v]; })());
  function can(kind, p, nw, now) { let r = rules, v = {}; for (let i = 0; ; i++) { if (!r) return false; if (test(r[kind], p.slice(0, i), nw, now, v)) return true; if (i === p.length) return false; [r, v] = down(r, p[i], v); } }
  function valid(p, nw, now) { // 지나는 길과 그 아래 모두
    let r = rules, v = {}; const ok = (r, q, v) => get(nw, q) === null || !r || test(r['.validate'], q, nw, now, v) !== false;
    const all = (r, q, v) => { if (!ok(r, q, v)) return false; const x = get(nw, q); return x === null || typeof x !== 'object' || Object.keys(x).every(k => { const [a, b] = r ? down(r, k, v) : [null, v]; return all(a, q.concat(k), b); }); };
    for (let i = 0; i < p.length; i++) { if (!ok(r, p.slice(0, i), v)) return false; [r, v] = r ? down(r, p[i], v) : [null, v]; } return all(r, p, v);
  }
  const fill = (x, now) => x !== null && typeof x === 'object' ? x['.sv'] === 'timestamp' ? now : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v, now)])) : x;
  const S = {
    get db() { return db; }, subs, read: p => can('.read', p, db, Date.now()) ? { ok: 1, v: get(db, p) } : { ok: 0 },
    write(list) { const now = Date.now(); let nw = db; for (const [p, v] of list) nw = set(nw, p, fill(v, now)); for (const [p] of list) if (!can('.write', p, nw, now) || !valid(p, nw, now)) return false; db = nw; for (const s of subs) if (list.some(([p]) => p.every((k, i) => i >= s.p.length || s.p[i] === k))) s.send(get(db, s.p)); return true; },
    listen(port, lag = 0) {
      const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,PUT,PATCH,DELETE' };
      S.http = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => setTimeout(() => {
        if (q.method === 'OPTIONS') { r.writeHead(200, H); return r.end(); }
        const p = decodeURIComponent(q.url.split('?')[0]).replace(/\.json$/, '').split('/').filter(Boolean), no = () => { r.writeHead(401, H); r.end('{"error":"Permission denied"}'); };
        if (q.method === 'GET') {
          const z = S.read(p); if (!z.ok) return no(); if (!/event-stream/.test(q.headers.accept || '')) { r.writeHead(200, H); return r.end(JSON.stringify(z.v)); }
          r.writeHead(200, { ...H, 'Content-Type': 'text/event-stream' }); const s = { p, send: v => setTimeout(() => r.write(`event: put\ndata: ${JSON.stringify({ path: '/', data: v })}\n\n`), lag) }; s.send(z.v); subs.push(s); q.on('close', () => subs.splice(subs.indexOf(s), 1)); r.on('close', () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); }); return;
        }
        const v = b ? JSON.parse(b) : null, ok = S.write(q.method === 'PATCH' ? Object.keys(v).map(k => [p.concat(k.split('/')), v[k]]) : [[p, q.method === 'DELETE' ? null : v]]);
        if (!ok) return no(); r.writeHead(204, H); r.end();
      }, lag)); }).listen(port, '127.0.0.1'); return S;
    }
  }; return S;
}
const load = f => make(JSON.parse(fs.readFileSync(f || path.join(__dirname, '../firebase-rules.json'), 'utf8')).rules);
module.exports = { load };
if (require.main === module) {
  const S = load(process.argv[2]), at = { '.sv': 'timestamp' }, K = 'a'.repeat(32), h = c => c.repeat(32), T = ['soccer', 'teams', 'ABCDEF'], R = ['soccer', 'rooms', 'ABCDEF'], pub = { v: 1, nick: 3, team: 'seo', data: '{}', at }, box = (k, n, p) => ({ key: k, n, proof: k + ':' + n, pub: p }); let bad = 0;
  const t = (name, want, got) => { if (want !== got) bad++; console.log(want === got ? 'O' : 'X 틀림', name); }, w = (...l) => S.write(l), m = { s: '{}', at };
  t('팀 만들기', true, w([T, box(K, h('1'), pub)])); t('주인이 고치기', true, w([T, box(K, h('2'), pub)]));
  t('별명만 바꾸기(열쇠 없이)', false, w([[...T, 'pub', 'nick'], 5])); t('별명과 시각(열쇠 없이)', false, w([[...T, 'pub', 'nick'], 5], [[...T, 'pub', 'at'], at])); t('pub 통째로', false, w([[...T, 'pub'], pub]));
  t('틀린 열쇠', false, w([T, box(h('b'), h('3'), pub)])); t('n만 바꾸기', false, w([[...T, 'n'], h('3')], [[...T, 'pub'], pub])); t('같은 n 다시', false, w([T, box(K, h('2'), pub)])); t('열쇠만 바꾸기', false, w([[...T, 'key'], h('b')])); t('열쇠 지우기', false, w([[...T, 'key'], null])); t('팀 지우기', false, w([T, null])); t('전체 지우기', false, w([['soccer'], null]));
  t('열쇠 읽기', false, !!S.read([...T, 'key']).ok); t('증거 읽기', false, !!S.read([...T, 'proof']).ok); t('목록 읽기', false, !!S.read(['soccer', 'teams']).ok); t('팀 읽기', true, !!S.read([...T, 'pub']).ok);
  t('글자 별명', false, w([T, box(K, h('4'), { ...pub, nick: 'hi' })])); t('다른 칸', false, w([T, box(K, h('4'), { ...pub, msg: 'hi' })])); t('긴 자료', false, w([T, box(K, h('4'), { ...pub, data: 'x'.repeat(3001) })])); t('이상한 코드', false, w([['soccer', 'teams', 'abc'], box(K, h('4'), pub)]));
  t('주인 없는 방에 손님', false, w([[...R, 'g'], box(h('c'), h('1'), m)])); t('방 만들기', true, w([[...R, 'h'], box(K, h('1'), m)])); t('손님 들어오기', true, w([[...R, 'g'], box(h('c'), h('1'), m)])); t('세 번째 사람', false, w([[...R, 'g'], box(h('d'), h('2'), m)])); t('손님이 방장 칸에 쓰기', false, w([[...R, 'h'], box(h('c'), h('2'), m)])); t('방장 명령만 고치기', false, w([[...R, 'h', 'pub', 's'], 'x'])); t('방장 이어 쓰기', true, w([[...R, 'h'], box(K, h('2'), m)])); t('다른 자리', false, w([[...R, 'x'], box(K, h('2'), m)])); t('방 읽기', true, !!S.read([...R, 'g', 'pub']).ok); t('방 열쇠 읽기', false, !!S.read([...R, 'g']).ok);
  console.log(bad ? `틀린 것 ${bad}개` : '규칙 모두 맞음'); process.exitCode = bad ? 1 : 0;
}
