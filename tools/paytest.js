// 경기마다 주급, 수당, 입장료와 선수단 최대 인원 점검: node tools/paytest.js [팀] [시즌 수]   (진짜 경기로 시즌을 돌린다)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),R=path.join(__dirname,'..');
for(const f of['js/engine.js','data/players.js','data/legends.js','js/market.js','js/league.js'])vm.runInThisContext(fs.readFileSync(path.join(R,f),'utf8').replace(/^const (\w+)/gm,'var $1'));
const me=process.argv[2]||'seo',years=+process.argv[3]||1,M=v=>Math.round(v/1e4)+'만',led=s=>s.ledger.reduce((a,b)=>a+b.amt,0);
{ // 규칙만 빠르게
 let s=League.create('tot',1);Market.apply(s);TEAMS.forEach(t=>s.money[t.id]=900e6);s.market={seed:1,tries:{},best:{},done:{},news:[]};const buyable=()=>PLAYERS.find(p=>p.team!=='tot'&&!Market.blocked(s,p)),worst=()=>Market.own('tot').filter(p=>!Market.sellBlocked(s,p)).sort((a,b)=>a.ovr-b.ovr)[0];
 assert.equal(Market.own('tot').length,28);assert(!buyable());for(let i=0;i<3;i++){const p=worst();assert(Market.sell(s,p,Market.bids(s,p)[0].team))}assert(Market.full(s)&&!buyable());
 for(let i=0;i<4;i++){const q=worst();assert(Market.sell(s,q,Market.bids(s,q)[0].team));const p=buyable();assert(Market.offer(s,p,Market.ask(s,p)).ok);assert.equal(Market.own('tot').length,Market.CAP);assert(!buyable())}
 s=League.create('rma',2);Market.apply(s);s.money.rma=3e5;s.ledger[0].amt=3e5;const w=Market.wages('rma');let q=Market.payday(s,-1,false,'가');assert.deepEqual([q.pay,q.debt,s.money.rma],[3e5,w-3e5,0]);q=Market.payday(s,-1,false,'나');assert.equal(s.debt,2*w-3e5);assert.equal(s.money.rma,0);
 assert(Market.hireBlocked(s,LEGENDS[0]));assert(League.valid(JSON.parse(JSON.stringify(s))));assert.equal(Market.next(s,3).debt,s.debt);Market.earn(s,'quiz',5e6,'문제');assert.equal(s.debt,0);assert.equal(s.money.rma,5e6+3e5-2*w);assert.equal(led(s),s.money.rma);
 const o=Market.book(s);assert.equal(Object.values(o).reduce((a,b)=>a+b,0),s.money.rma);
 s=League.create('seo',5);delete s.fee;Market.apply(s);s.round=26;s.results=s.fixtures.map(r=>r.map(()=>[1,1]));assert(Market.open(s));assert(s.ledger.some(x=>x.text==='26무 수당'&&x.amt===26*4e5)); // 예전에 하던 시즌은 끝에 모두 받는다
 Market.apply(null)}
let s=League.create(me,11);Market.apply(s);
for(let y=0;y<years;y++){let low=1e12,home=0;const w0=Market.wages(me),m0=s.money[me];
 while(!League.done(s)){const i=League.myIndex(s),[h,a]=s.fixtures[s.round][i],seed=League.matchSeed(s,s.round,i),m=FM.Match({seed,sides:[League.aiSide(h,a,seed,s.cond),League.aiSide(a,h,seed,s.cond)]}).runToEnd();
  const b=s.money[me],q=League.record(s,m);assert.equal(s.money[me],b+q.net);assert.equal(League.record(s,m),null);if(h===me)home++;low=Math.min(low,s.money[me]);while(!League.simNext(s));assert.equal(led(s),s.money[me])}
 assert.equal(home,13);const t=League.table(s),r=t.find(x=>x.id===me),fee=Market.book(s).fee||0;assert.equal(fee,r.w*1e6+r.d*4e5);Market.open(s);assert.equal(Market.book(s).fee||0,fee,'수당을 두 번 주지 않는다');
 const o=Market.book(s);console.log(me,y+1+'시즌',t.indexOf(r)+1+'위',`${r.w}승${r.d}무`,'주급/경기',M(w0),'| 수당',M(o.fee||0),'입장료',M(o.gate),'주급',M(o.wage),'상금',M(o.prize),'| 가장 적을 때',M(low),'시즌 이익',M(s.money[me]-m0),'밀림',M(s.debt||0));
 s=Market.next(JSON.parse(JSON.stringify(s)),y+20);assert(League.valid(s));Market.apply(s)}
console.log('통과');
