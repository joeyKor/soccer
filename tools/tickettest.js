// 티켓 점검: node tools/tickettest.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), R = path.join(__dirname, '..');
for (const f of ['data/players.js', 'data/legends.js', 'js/engine.js', 'js/league.js', 'js/market.js']) vm.runInThisContext(fs.readFileSync(path.join(R, f), 'utf8').replace(/^const (\w+)/gm, 'var $1'));
const s = League.create('seo', 5), M = Market, cash = () => s.money.seo;
assert.equal(M.tickets(s, 'league'), 0); assert.equal(M.useTicket(s, 'league'), false);
assert.equal(M.buyTicket(s, 'league', false), false, '훈련 전에는 못 산다'); assert.equal(M.ticketBlocked(s, 'league', false), 'study'); assert.equal(cash(), 2e7);
for (let i = 1; i <= 3; i++) { assert(M.buyTicket(s, 'league', true)); assert.equal(cash(), 2e7 - i * 15e5); } assert.equal(M.ticketBlocked(s, 'league', true), 'full'); assert.equal(M.buyTicket(s, 'league', true), false);
assert(M.buyTicket(s, 'friendly', true)); assert.equal(cash(), 2e7 - 45e5 - 1e6); assert.deepEqual(s.tk, { league: 3, friendly: 1 }); assert.equal(M.book(s).ticket, -55e5);
assert(M.useTicket(s, 'league')); assert.deepEqual(s.tk, { league: 2, friendly: 1 });
s.money.seo = 999999; assert.equal(M.ticketBlocked(s, 'friendly', true), 'poor'); assert.equal(M.buyTicket(s, 'friendly', true), false); assert.equal(M.buyTicket(s, 'constructor', true), false);
const n = M.next(s, 9); assert.deepEqual(n.tk, { league: 2, friendly: 1 }); assert(League.valid(n)); s.tk = { league: 99, friendly: 'x' }; assert.equal(M.tickets(s, 'league'), 3); assert.equal(M.tickets(s, 'friendly'), 0); delete s.tk; assert.equal(M.tickets(s, 'league'), 0); assert(League.valid(s)); assert.equal(M.tickets(null, 'league'), 0);
console.log('통과');
