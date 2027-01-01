// 전술과 선수 능력의 영향력 비교: node tools/tactictest.js   (같은 팀끼리 붙여서 한쪽만 바꾼다)
const fs=require('fs'),path=require('path'),vm=require('vm'),{Worker,isMainThread,parentPort,workerData}=require('worker_threads'),R=path.join(__dirname,'..'),N=240,MIR=['mci','bar','tot','jeo'];
// 이름, 바꿀 것, [우리, 상대]
const C=[['기준(똑같음)',{}],['4-4-2',{formation:'4-4-2'}],['4-2-3-1',{formation:'4-2-3-1'}],['3-5-2',{formation:'3-5-2'}],['5-3-2',{formation:'5-3-2'}],['압박 약하게',{press:0}],['압박 강하게',{press:2}],['패스 짧게',{passing:0}],['패스 길게',{passing:2}],
['[교체없음] 기준',{ai:false}],['[교체없음] 수비적',{ai:false,mentality:0}],['[교체없음] 공격적',{ai:false,mentality:2}],
['능력 +2',{up:2}],['능력 +5',{up:5}],['능력 +10',{up:10}],['엉뚱한 포지션',{mix:1}],
['전북-맨시티 기준',{ai:false},['jeo','mci']],['전북-맨시티 수비+약압박',{ai:false,mentality:0,press:0},['jeo','mci']],['전북-맨시티 공격+강압박',{ai:false,mentality:2,press:2},['jeo','mci']]];
if(isMainThread){const t0=Date.now(),W=Math.min(8,Math.max(1,require('os').cpus().length>>1)),jobs=C.flatMap((c,i)=>[0,1,2,3].map(k=>[i,k])),out=C.map(()=>[0,0,0,0]);
 Promise.all([...Array(W)].map((_,w)=>new Promise((ok,no)=>{const q=new Worker(__filename,{workerData:jobs.filter((_,i)=>i%W===w)});q.on('message',m=>m.forEach(([i,r])=>r.forEach((v,j)=>out[i][j]+=v)));q.on('exit',ok);q.on('error',no)}))).then(()=>{out.forEach((r,i)=>console.log(C[i][0].padEnd(20),`승 ${Math.round(r[0]/N*100)}% 무 ${Math.round(r[1]/N*100)}% 패 ${Math.round((N-r[0]-r[1])/N*100)}% 승점 ${((3*r[0]+r[1])/N).toFixed(2)} 득 ${(r[2]/N).toFixed(2)} 실 ${(r[3]/N).toFixed(2)}`));console.log(((Date.now()-t0)/1000).toFixed(0)+'초')});
}else{for(const f of['js/engine.js','data/players.js'])vm.runInThisContext(fs.readFileSync(path.join(R,f),'utf8').replace(/^const (\w+)/gm,'var $1'));
 const sd=(t,o,tag)=>{const u=o.up||0,l=PLAYERS.filter(p=>p.team===t).map(p=>{const q={...p,id:tag+p.id};for(const k of['ovr','pac','sho','pas','def','sta','gk'])q[k]=Math.min(99,q[k]+u);return q}),f=o.formation||'4-3-3',a=FM.autoPick(l,f);
  if(o.mix)a.xi=[a.xi[0],...a.xi.slice(1).reverse()];
  return{players:l,formation:f,mentality:o.mentality??1,press:o.press??1,passing:1,...(o.passing!==undefined&&{passing:o.passing}),ai:o.ai??true,...a}};
 parentPort.postMessage(workerData.map(([i,k])=>{const[,o,v]=C[i],r=[0,0,0,0];for(let n=k;n<N;n+=4){const[a,b]=v||[MIR[k],MIR[k]],h=(n>>2)%2,x=sd(a,o,'x_'),y=sd(b,{},'y_'),m=FM.Match({seed:5000+n,sides:h?[y,x]:[x,y]}).runToEnd(),p=m.score[h],q=m.score[1-h];r[0]+=p>q;r[1]+=p===q;r[2]+=p;r[3]+=q}return[i,r]}))}
