// 이적 규칙 점검: node tools/markettest.js   (경기 대신 임의의 결과를 넣어 여러 시즌을 빠르게 돌린다)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),R=path.join(__dirname,'..');
for(const f of['js/engine.js','data/players.js','data/legends.js','js/market.js','js/league.js'])vm.runInThisContext(fs.readFileSync(path.join(R,f),'utf8').replace(/^const (\w+)/gm,'var $1'));
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0),t0=Date.now(),st={buy:0,rej:0,sell:0,ai:0,worst:99};
const fill=(s,rng)=>{while(!League.done(s)){s.results.push(s.fixtures[s.round].map(([h,a])=>[h,a].map(t=>Math.floor(rng()*rng()*(League_pow[t]-60)/5))));s.round++}};let League_pow={};
const check=s=>{assert.equal(PLAYERS.length,345);TEAMS.forEach(t=>{const l=Market.own(t.id);assert.equal(Market.squad(t.id).filter(p=>p.legend).length,t.id===s.me?Object.keys(s.legends).length:Object.values(s.rivals||{}).filter(r=>r.team===t.id).length);assert.equal(new Set(Market.squad(t.id).map(p=>p.no)).size,Market.squad(t.id).length);assert(l.length>=20&&l.length<=32,t.id+l.length);assert(l.filter(p=>p.roles[0]==='GK').length>=2,t.id+' GK');assert.equal(new Set(l.map(p=>p.no)).size,l.length,t.id+' 번호');assert(s.money[t.id]>=0);const q=FM.autoPick(l,t.formation);assert(q.xi.every(Boolean)&&q.bench.length===9);const by=Object.fromEntries(l.map(p=>[p.id,p]));FM.FORMATIONS[t.formation].forEach((z,i)=>st.worst=Math.min(st.worst,FM.fit(by[q.xi[i]],z.role)))})};
for(const me of['jnd','rma','seo']){const rng=FM.makeRng(me.charCodeAt(0));let s=League.create(me,rng()*1e9);Market.apply(s);
 for(let y=0;y<8;y++){TEAMS.forEach(t=>League_pow[t.id]=League.power(t.id));fill(s,rng);const b4=sum(s.money);assert(Market.open(s)&&!Market.open(s));st.ai+=s.market.news.length;check(s);const total=sum(s.money);assert(total>b4);
  const mine0=Market.squad(me).map(p=>p.id);
  for(let k=0;k<12;k++){const own=Market.squad(me),p=own[Math.floor(rng()*own.length)],b=Market.bids(s,p);b.forEach(x=>assert(x.amt<=p.value));if(rng()<.35&&b.length&&Market.sell(s,p,b[0].team)){st.sell++;assert.equal(p.team,b[0].team)}
   const o=PLAYERS.filter(q=>q.team!==me&&q.value<s.money[me]),q=o[Math.floor(rng()*o.length)];if(!q)continue;const ask=Market.ask(s,q);assert(ask>=q.value*.95-1e5);
   const r1=Market.offer(s,q,Market.unit(ask*.7));assert(!r1.ok);if(ask<=s.money[me]&&!Market.blocked(s,q)){assert(Market.offer(s,q,ask).ok);st.buy++;assert(Market.sellBlocked(s,q))}else st.rej++}
  check(s);assert.equal(sum(s.money),total,'이적은 돈의 합계를 바꾸지 않는다');
  assert.equal(s.ledger.reduce((a,b)=>a+b.amt,0),s.money[me],'장부 합계 = 가진 돈');
  const j=JSON.parse(JSON.stringify(s));assert(League.valid(j));const who=PLAYERS.map(p=>p.team+p.no).join();Market.apply(null);assert(PLAYERS.every(p=>p.team===p.team0));Market.apply(j);assert.equal(PLAYERS.map(p=>p.team+p.no).join(),who);
  s=Market.next(j,rng()*1e9);assert(League.valid(s)&&s.no===y+2&&!s.market&&s.round===0)}
 console.log(me,'8시즌 뒤',TEAMS.map(t=>t.id+League.power(t.id)+'/'+Market.squad(t.id).length).join(' '),'잔액',Math.round(s.money[me]/1e6)+'M');Market.apply(null)}
// 명예의 전당: 시즌 중 10라운드에 데려와도 정확히 52경기, 이후 전당으로 복귀
{const rng=FM.makeRng(9);let s=League.create('seo',77);Market.apply(s);const L=i=>LEGENDS.find(p=>p.id==='leg_'+i);assert(!Market.hire(s,L('messi')));Market.earn(s,'quiz',500e6,'시험');let n=0;
 const round=()=>{s.results.push(s.fixtures[s.round].map(()=>[1,0]));s.round++;Market.afterRound(s,['leg_messi','leg_messi','ars_07'],['leg_messi'])};
 for(let i=0;i<10;i++)round();assert(Market.squad('seo').some(p=>p.no===10));assert(Market.hire(s,L('messi')));assert.equal(L('messi').no,10);assert(!Market.hire(s,L('messi')));assert(Market.hire(s,L('cech'))&&Market.hire(s,L('son'))&&!Market.hire(s,L('parkjs')));
 assert.equal(s.money.seo,Market.START+500e6-L('messi').value-L('cech').value-L('son').value);assert(Market.sellBlocked(s,L('son')));check(s);
 while(s.legends.leg_messi){if(League.done(s)){Market.open(s);check(s);s=JSON.parse(JSON.stringify(s));assert(League.valid(s));Market.apply(s);s=Market.next(s,n+5)}round();n++;if(n<52)assert.equal(L('messi').team,'seo')}
 assert.equal(n,52);assert.equal(L('messi').team,'leg');assert.deepEqual(s.legLog.find(q=>q.id==='leg_messi'),{id:'leg_messi',g:104,a:52,no:3,round:10});check(s);assert(Market.hire(s,L('messi')));assert.equal(s.ledger.reduce((a,b)=>a+b.amt,0),s.money.seo);
 Market.apply(null);assert(LEGENDS.every(p=>p.team==='leg'));
}
{const a=League.create('jnd',3);assert.equal(a.money.jnd,20e6);assert.equal(sum(a.money),20e6);assert.equal(a.ledger.length,1);a.money.jnd=5e6;const b=Market.next(a,4);assert.equal(b.money.jnd,5e6);assert.equal(b.ledger.length,1);}
// 옛 저장(v1) 이어가기
const o=League.create('che',5);o.v=1;for(const k of['money','moved','nos','ledger','hist','market','legends','legLog'])delete o[k];assert(!League.valid(o)&&League.valid(League.upgrade(o)));assert.equal(League.upgrade(o).money.che,0);
console.log('통과',JSON.stringify(st),((Date.now()-t0)/1000).toFixed(1)+'초');
for(const r of[1,7,14])console.log(r+'위 수입(8승6무)',sum(Market.income({w:8,d:6},r))/1e6+'M');
console.log([95,91,88,85,82,80,77,75,72,70,67].map(o=>o+':'+PLAYERS.filter(p=>p.ovr===o).slice(0,1).map(p=>p.value/1e6+'M')).join(' '));

// 명예의 전당: 끝난 리그마다 한 칸, 두 번 적히지 않고, 예전 저장과 새 리그에서도 이어진다
{const R0=League.ROUNDS,end=(s,g,a)=>{s.results=s.fixtures.map(r=>r.map(m=>[m[0]===s.me?3:0,m[1]===s.me?3:0]));s.round=R0;s.goals=g;s.assists=a;return s},P=i=>PLAYERS.filter(p=>p.team0==='bar'&&p.roles[0]!=='GK')[i].id;
 let s=end(League.create('seo',11),{[P(0)]:9,[P(1)]:9,leg_messi:4},{leg_messi:7,[P(0)]:2});Market.apply(s);assert.equal(Market.honors(s).length,1);assert.equal(Market.honors(s).length,1);assert(Market.open(s));const h=s.hof[0];assert.equal(s.hof.length,1);
 assert.equal(h.champ,'seo');assert.equal(h.rank,1);assert.equal(h.pts,78);assert.equal(h.g.n,9);assert.equal(h.g.l.length,2);assert.equal(h.g.l[0][1],'bar');assert.deepEqual(h.a,{n:7,l:[['leg_messi','seo']],more:0});
 s=Market.next(JSON.parse(JSON.stringify(s)),12);assert(League.valid(s)&&s.hof.length===1&&Market.honors(s).length===1);end(s,{},{});Market.apply(s);assert(Market.open(s));assert.equal(s.hof.length,2);assert.equal(s.hof[1].g,null);
 const o=JSON.parse(JSON.stringify(s));delete o.hof;o.hist[0].top=P(0);o.hist[0].goals=9;assert.deepEqual(Market.honors(o).map(q=>[q.champ,q.g&&q.g.n,q.a]),[['seo',9,null],['seo',null,null]]);
 o.hof=[{k:'x',me:'seo',champ:'<b>',rank:1,pts:1,g:null,a:null},5,null];assert.equal(Market.honors(o).length,1);Market.apply(null);console.log('명예의 전당 통과')}

// 체험 모드: 시즌 중에도 시장이 열리고, 진짜 리그에서는 아무 일도 하지 않는다
{const r=League.create('seo',3);Market.apply(r);const b4=JSON.stringify(r);assert(!Market.fill(r)&&!Market.openTry(r)&&!Market.dismiss(r,LEGENDS[0]));assert.equal(JSON.stringify(r),b4);r.market={};assert(!League.valid(r),'진짜 리그는 시즌 중 시장이 안 된다');
 const s=League.create('seo',4);s.try=1;Market.apply(s);assert(Market.fill(s)&&!Market.fill(s));assert.equal(s.money.seo,1e9);assert(Market.openTry(s)&&!Market.openTry(s));assert(League.valid(JSON.parse(JSON.stringify(s))));
 for(const p of LEGENDS){if(Object.keys(s.legends).length===Market.LEG_MAX){const q=LEGENDS.find(z=>s.legends[z.id]);assert(Market.dismiss(s,q)&&q.team==='leg')}Market.fill(s);assert(Market.hire(s,p),p.short);check(s)}
 const own=Market.squad('seo').filter(p=>!p.legend).sort((a,b)=>b.ovr-a.ovr)[0],bid=Market.bids(s,own);assert(bid.length&&Market.sell(s,own,bid[0].team));const t=PLAYERS.filter(p=>p.team!=='seo'&&!Market.blocked(s,p)).sort((a,b)=>b.value-a.value)[0];Market.fill(s);assert(Market.offer(s,t,Market.ask(s,t)).ok);check(s);
 s.market=null;assert(Market.openTry(s)&&!s.market.done[t.id]);Market.apply(null);console.log('체험 모드 통과')}

// 컴퓨터 팀의 레전드: 조건, 한 팀에 한 명, 값, 돌아가기, 사람이 데려오기
{const end=(s,order)=>{const at=id=>order.indexOf(id);s.results=s.fixtures.map(r=>r.map(([h,a])=>at(h)<at(a)?[2,0]:[0,2]));s.round=League.ROUNDS},ids=TEAMS.map(t=>t.id);let seen=0,took=0;
 for(let g=0;g<30;g++){const me=ids[g%14],rest=ids.filter(t=>t!==me),rk=g%6,order=rest.slice(0,rk).concat(me,rest.slice(rk));let s=League.create(me,g*31+7);Market.apply(s);if(g%2){Market.earn(s,'quiz',3e8,'시험');assert(Market.hire(s,LEGENDS.find(p=>p.id==='leg_gerrard')||LEGENDS[0]))}
  for(let y=0;y<4;y++){end(s,order);const had=Object.keys(s.legends),before=Object.keys(s.rivals||{});assert(Market.open(s));check(s);const r=s.rivals,k=Object.keys(r),on=rk<3||had.length>0;
   assert.equal(k.length,on?order.slice(0,3).filter(t=>t!==me).length:0,`${g} ${y}`);assert.equal(new Set(k.map(i=>r[i].team)).size,k.length);k.forEach(i=>{const p=LEGENDS.find(q=>q.id===i);assert(p.value<=Market.RIVAL_MAX&&!s.legends[i]&&order.slice(0,3).includes(r[i].team)&&p.team===r[i].team);assert(s.market.news.some(q=>q.id===i&&q.from==='leg'));seen++});
   before.filter(i=>!r[i]&&!s.legends[i]).forEach(i=>assert.equal(LEGENDS.find(q=>q.id===i).team,'leg'));
   s=JSON.parse(JSON.stringify(s));assert(League.valid(s));Market.apply(s);check(s);s=Market.next(s,g*9+y);assert(League.valid(s));Market.apply(s);check(s);
   if(y===1&&k.length&&had.length<3){const p=LEGENDS.find(q=>q.id===k[0]),t=p.team,a=s.money[t];Market.earn(s,'quiz',2e8,'시험');const c=s.money[me];assert(Market.hire(s,p));assert.equal(p.team,me);assert(!s.rivals[p.id]&&s.money[t]===a+p.value&&s.money[me]===c-p.value);check(s);assert(League.valid(s));took++}}}
 const bad=League.create('seo',1);bad.rivals={leg_messi:{team:'seo',no:10,paid:1}};assert(!League.valid(bad));bad.rivals={leg_messi:{team:'<b>',no:10,paid:1}};assert(!League.valid(bad));delete bad.rivals;assert(League.valid(bad));
 assert(seen>40&&took>5);Market.apply(null);console.log('컴퓨터 팀 레전드 통과',seen,took)}
