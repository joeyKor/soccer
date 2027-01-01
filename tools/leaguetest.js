// 리그 점검: node tools/leaguetest.js
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),R=path.join(__dirname,'..');
for(const f of['js/engine.js','data/players.js','data/legends.js','js/market.js','js/league.js'])vm.runInThisContext(fs.readFileSync(path.join(R,f),'utf8').replace(/^const (\w+)/gm,'var $1'));
const ids=TEAMS.map(t=>t.id);let run=0;
for(let seed=0;seed<2000;seed++){const f=League.schedule(ids,seed*7919),pair={},home={},seq={};assert.equal(f.length,League.ROUNDS);
 f.forEach(r=>{assert.equal(r.length,League.GAMES);assert.equal(new Set(r.flat()).size,TEAMS.length);r.forEach(([h,a])=>{pair[h+a]=(pair[h+a]||0)+1;home[h]=(home[h]||0)+1;(seq[h]=seq[h]||[]).push(1);(seq[a]=seq[a]||[]).push(0)})});
 assert.equal(Object.keys(pair).length,League.ROUNDS*League.GAMES);ids.forEach(t=>{assert.equal(home[t],League.ROUNDS/2);for(const m of seq[t].join('').match(/0+|1+/g))run=Math.max(run,m.length)})}
console.log('일정 2000개 통과, 홈/원정 최대 연속',run);
// 한 시즌: 끊김 없이 진행한 것과, 매 경기 저장·불러오기를 한 것이 같아야 한다
const t0=Date.now();let a=League.create('jnd',12345),b=League.create('jnd',12345),G=0,A=0;
const HALF=3; // 저장·불러오기 비교는 앞의 3라운드로 확인
while(!League.done(a)){const r=a.round;if(r<HALF){while(b.round===r){League.simNext(b);b=JSON.parse(JSON.stringify(b));assert(League.valid(b))}}
 while(a.round===r){League.simNext(a)}if(r<HALF)assert.deepEqual(a,b)}
const T=League.table(a),sum=k=>T.reduce((n,t)=>n+t[k],0);a.results.flat().forEach(q=>G+=q[0]+q[1]);
assert(T.every(t=>t.p===League.ROUNDS&&t.w+t.d+t.l===League.ROUNDS&&t.pts===t.w*3+t.d));assert.equal(sum('gf'),G);assert.equal(sum('ga'),G);assert.equal(sum('w'),sum('l'));
assert.equal(Object.values(a.goals).reduce((x,y)=>x+y,0),G);assert(League.valid(a)&&!League.valid({...a,round:3})&&!League.valid(null));
console.log('시즌 기록 통과',G+'골',((Date.now()-t0)/1000).toFixed(0)+'초');
console.log(T.map((t,i)=>`${i+1}.${t.id} ${t.pts}`).join(' '));for(const k of['goals','assists'])console.log(k,League.leaders(a,k,6).map(x=>x.rank+' '+PLAYERS.find(p=>p.id===x.id).short+' '+x.n).join(', '));
console.log('저장 크기',JSON.stringify(a).length);
