/* 친구 팀: 내 팀을 코드로 올리고, 친구 코드로 팀을 불러온다. 서버 규칙은 firebase-rules.json */
(function () {
  'use strict';
  const DB = 'https://ranking-1f9bb-default-rtdb.asia-southeast1.firebasedatabase.app/soccer/', V = 1;
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 I, O, 0, 1은 뺐다
  const A = ['용감한', '씩씩한', '똑똑한', '재빠른', '신나는', '든든한', '빛나는', '날쌘', '유쾌한', '멋진', '차분한', '꼼꼼한', '튼튼한', '웃는', '힘찬', '슬기로운', '반가운', '당당한', '따뜻한', '부지런한', '느긋한', '놀라운', '행복한', '푸른'];
  const B = ['호랑이', '독수리', '돌고래', '사자', '치타', '펭귄', '토끼', '거북이', '여우', '곰', '수달', '다람쥐', '고래', '늑대', '판다', '코알라', '부엉이', '너구리', '참새', '기린', '하마', '고양이', '강아지', '공룡'];
  const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const nick = n => `${A[Math.floor(n / B.length)]} ${B[n % B.length]}`;
  const newCode = () => Array.from({ length: 6 }, () => ABC[rnd(ABC.length)]).join('');
  const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const clean = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');
  /** 실시간 대전에서 보여 줄 감독 이름. 글자, 숫자, 빈칸만 남기고 10글자까지. 쓸 수 없으면 '' (그때는 별명을 쓴다) */
  const okName = t => typeof t === 'string' ? t.normalize('NFC').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 ]/g, '').replace(/ +/g, ' ').trim().slice(0, 10).trim() : '';
  const okCode = c => c.length === 6 && [...c].every(q => ABC.includes(q));
  const fail = why => Object.assign(new Error(why), { why });
  async function call(code, tail, opt) {
    let r; try { r = await fetch(DB + 'teams/' + code + tail + '.json' + (opt ? '?print=silent' : ''), Object.assign({ signal: AbortSignal.timeout(10000) }, opt)); } catch (e) { throw fail('net'); }
    if (r.status === 401 || r.status === 403) throw fail('deny'); if (!r.ok) throw fail('net');
    return opt ? true : r.json().catch(() => { throw fail('net'); });
  }
  /** 쓸 때마다 새 n과 '열쇠:n'을 함께 보낸다. 열쇠를 모르면 어느 칸도 고칠 수 없다 (firebase-rules.json) */
  const seal = (key, pub) => { const n = newKey(); return JSON.stringify({ key, n, proof: key + ':' + n, pub: Object.assign({ at: { '.sv': 'timestamp' } }, pub) }); };
  const pack = (squad, tac) => { const no = {}; squad.forEach(p => { if (p.no !== p.no0) no[p.id] = p.no; }); return JSON.stringify({ p: squad.map(p => p.id), no, f: tac.formation, t: [tac.mentality, tac.press, tac.passing], xi: tac.xi, b: tac.bench }); };
  /** squad: 선수단, tac: 전술, mine: 전에 만든 {code, key}. 같은 코드에 새 팀을 덮어쓴다 */
  async function upload(team, squad, tac, n, mine) {
    const data = pack(squad, tac);
    const put = q => call(q.code, '', { method: 'PUT', body: seal(q.key, { v: V, nick: n, team, data }) });
    if (mine) { await put(mine); return mine; }
    for (let i = 0; ; i++) { const q = { code: newCode(), key: newKey() }; try { await put(q); return q; } catch (e) { if (e.why !== 'deny' || i) throw e; } } // 아주 드물게 코드가 겹치면 한 번 더
  }
  /** 받은 자료는 누가 고쳤을 수도 있으니 게임에 있는 선수와 값만 받아들인다 */
  async function fetchTeam(code) {
    const d = await call(code, '/pub'); if (d === null) throw fail('none');
    const q = read(d); if (!q) throw fail(d && d.v > V ? 'old' : 'bad'); return q;
  }
  function read(d) {
    try {
      const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, all = {}; PLAYERS.concat(LEGENDS).forEach(p => all[p.id] = p);
      const t = TEAMS.find(q => q.id === d.team), q = JSON.parse(d.data), ids = q.p, known = id => typeof id === 'string' && Object.hasOwn(all, id);
      if (d.v !== V || !t || !int(d.nick, 0, A.length * B.length - 1) || !Array.isArray(ids) || ids.length > 50 || !ids.every(known) || new Set(ids).size !== ids.length) return null;
      const own = ids.filter(id => !all[id].legend), gk = own.filter(id => all[id].roles[0] === 'GK').length;
      if (own.length < Market.MIN || ids.length - own.length > 3 || !gk || !Object.hasOwn(FM.FORMATIONS, q.f) || !Array.isArray(q.t) || q.t.length !== 3 || !q.t.every(v => int(v, 0, 2))) return null;
      if (!Array.isArray(q.xi) || q.xi.length !== 11 || !Array.isArray(q.b) || q.b.length > 20 || !q.xi.concat(q.b).every(known)) return null;
      const no = id => q.no && int(q.no[id], 1, 99) ? q.no[id] : all[id].no0 || all[id].no;
      return { nick: nick(d.nick), name: okName(d.name), team: t, players: ids.map(id => ({ p: all[id], no: no(id) })), formation: q.f, mentality: q.t[0], press: q.t[1], passing: q.t[2], xi: q.xi, bench: q.b };
    } catch (e) { return null; }
  }
  window.Net = { DB, V, seal, pack, newCode, newKey, upload, fetchTeam, read, nick, NICKS: A.length * B.length, rnd, clean, okCode, okName };
})();
