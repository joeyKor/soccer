// 밸런스·동기화 점검:  node tools/simtest.js [조합당 경기 수]
const fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..');
vm.runInThisContext(fs.readFileSync(R+'/js/engine.js','utf8'));
vm.runInThisContext(fs.readFileSync(R+'/data/players.js','utf8').replace(/const /g,'var '));
const side=(t,o={})=>{const pl=PLAYERS.filter(p=>p.team===t),f=o.formation||TEAMS.find(x=>x.id===t).formation;return Object.assign({players:pl,formation:f,mentality:1,press:1,passing:1,ai:true},FM.autoPick(pl,f),o)};
const play=(a,b,seed,oa,ob)=>FM.Match({seed,sides:[side(a,oa),side(b,ob)]}).runToEnd();
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');
// 작업을 코어 절반에 나눠 동시에 돌린다
const N=+process.argv[2]||3,VAR={기본:{},공격적:{mentality:2},수비적:{mentality:0},강한압박:{press:2},약한압박:{press:0},짧은패스:{passing:0},긴패스:{passing:2}};for(const f in FM.FORMATIONS)VAR[f]={formation:f};
if(!isMainThread){const out=[];for(const j of workerData){const m=j.v?play('ars','mci',j.s,j.h?{}:VAR[j.v],j.h?VAR[j.v]:{}):play(j.a,j.b,j.s);out.push({j,sc:m.score,st:m.sides.map(s=>s.stats),en:m.sides.map(s=>s.pl.reduce((z,p)=>z+p.energy,0)/11),gr:m.events.filter(e=>e.type==='goal').map(e=>e.id),red:m.events.filter(e=>e.type==='red').length,pen:m.events.filter(e=>e.type==='penalty').length})}parentPort.postMessage(out);return}
(async()=>{
const t0=Date.now(),jobs=[];let c=0;
for(const a of TEAMS)for(const b of TEAMS)if(a!==b)for(let k=0;k<N;k++)jobs.push({a:a.id,b:b.id,s:1000+7*c++});
if(process.argv[3])for(const v in VAR)for(let i=0;i<+process.argv[3];i++)jobs.push({v,h:i%2,s:5000+i});
const W=Math.max(1,Math.min(8,require('os').cpus().length>>1)),res=(await Promise.all([...Array(W)].map((_,w)=>new Promise((ok,no)=>{const k=new Worker(__filename,{argv:process.argv.slice(2),workerData:jobs.filter((_,i)=>i%W===w)});k.on('message',ok);k.on('error',no)})))).flat();
const tab={},S={},hist={},cmp={};TEAMS.forEach(t=>tab[t.id]={w:0,d:0,l:0,gf:0,ga:0});let n=0,goals=0,draws=0,en=0,red=0,pen=0;
for(const q of res){const[x,y]=q.sc;if(q.j.v){const h=q.j.h,f=q.sc[h],g=q.sc[1-h],z=cmp[q.j.v]||(cmp[q.j.v]=[0,0,0,0]);z[0]++;z[1]+=f>g?3:f===g?1:0;z[2]+=f;z[3]+=g;continue}
 n++;goals+=x+y;hist[x+y]=(hist[x+y]||0)+1;if(x===y)draws++;red+=q.red;pen+=q.pen;en+=q.en[0]+q.en[1];
 [0,1].forEach(i=>{for(const k in q.st[i])S[k]=(S[k]||0)+q.st[i][k];const T=tab[i?q.j.b:q.j.a],f=q.sc[i],g=q.sc[1-i];T.gf+=f;T.ga+=g;T[f>g?'w':f<g?'l':'d']++})}
console.log('경기',n,'평균 골',(goals/n).toFixed(2),'무승부',(draws/n*100|0)+'%','퇴장',(red/n).toFixed(2),'PK',(pen/n).toFixed(2),'전체',((Date.now()-t0)/1000).toFixed(0)+'초');
{const c={},by={};let t=0;for(const q of res)if(!q.j.v)for(const id of q.gr){const p=PLAYERS.find(z=>z.id===id);by[p.short]=(by[p.short]||0)+1;c[p.roles[0]]=(c[p.roles[0]]||0)+1;t++}console.log('포지션별 골',Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+Math.round(v/t*100)+'%').join(' '),'| 26경기 환산',Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>k+' '+(v/(n/TEAMS.length*2)*26).toFixed(0)).join(' '))}
console.log('총골 분포',JSON.stringify(hist));console.log('팀당 평균',Object.entries(S).filter(e=>e[0]!='poss').map(e=>e[0]+' '+(e[1]/n/2).toFixed(1)).join(', '),'종료 체력',(en/n/2).toFixed(0));
console.log(Object.entries(tab).sort((a,b)=>b[1].w*3+b[1].d-a[1].w*3-a[1].d).map(([k,t])=>`${k} ${t.w}승${t.d}무${t.l}패 ${t.gf}:${t.ga}`).join(' | '));
for(const k in cmp){const z=cmp[k];console.log(k,'승점/경기',(z[1]/z[0]).toFixed(2),'득실',(z[2]/z[0]).toFixed(2),(z[3]/z[0]).toFixed(2))}
// 동기화: 같은 seed와 명령이면 끝까지 같은 상태여야 한다
const mk=()=>{const m=FM.Match({seed:77,sides:[side('ars',{ai:false}),side('bar')]});return m};
const A=mk(),B=mk();let ok=true;
for(let i=0;i<FM.TICKS;i++){if(i===2000)for(const m of[A,B])m.command({side:0,type:'sub',out:m.sides[0].pl[9].p.id,in:m.sides[0].bench[3],tick:2040});if(i===3500)for(const m of[A,B])m.command({side:0,type:'tactic',formation:'3-5-2',mentality:2,tick:3540});A.step();B.step();if(i%50===0&&A.checksum()!==B.checksum())ok=false}
const C=FM.Match({seed:77,sides:[side('ars',{ai:false}),side('bar')]});for(const c of A.log)if(!c.auto)C.command(c);C.runToEnd();
console.log('동기화',ok,'명령 기록 재생',C.checksum()===A.checksum(),'교체',A.sides[0].subs,'포메이션',A.sides[0].formation);
})();
