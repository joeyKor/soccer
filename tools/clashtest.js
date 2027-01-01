// 전술 상성 점검: node tools/clashtest.js even|clash [경기수] ['{"CLASH_TEST":..,"EVEN_TEST":{..}}']
//  even  상성을 끄고 전술 하나씩만 바꿔 기본 유불리를 잰다 (승점이 기준과 비슷해야 한다)
//  clash 상성 점수(-3~3)별 효과와, 약팀이 상성을 다 맞혔을 때를 잰다
const fs=require('fs'),path=require('path'),vm=require('vm'),{Worker,isMainThread,parentPort,workerData}=require('worker_threads'),R=path.join(__dirname,'..'),MIR=['mci','bar','tot','jeo'];
const mode=process.argv[2]||'clash',N=+process.argv[3]||400,G=JSON.parse(process.argv[4]||'{}'),d=(m,p,s)=>({mentality:m,press:p,passing:s}),O=d(1,1,1);
const C=mode==='even'?[['기준',O,O],['수비적',d(0,1,1),O],['공격적',d(2,1,1),O],['압박 약하게',d(1,0,1),O],['압박 강하게',d(1,2,1),O],['패스 짧게',d(1,1,0),O],['패스 길게',d(1,1,2),O]]:
[['3점: 수비·강압박·길게 대 공격·강압박·짧게',d(0,2,2),d(2,2,0)],['3점: 균형·강압박·짧게 대 수비·약압박·짧게',d(1,2,0),d(0,0,0)],['2점: 강압박·길게 대 강압박·짧게',d(1,2,2),d(1,2,0)],['1점: 수비 대 공격',d(0,1,1),d(2,1,1)],['0점: 같은 전술',d(2,2,0),d(2,2,0)],
['서울-바르사 0점',d(2,2,0),d(2,2,0),['seo','bar']],['서울-바르사 3점',d(0,2,2),d(2,2,0),['seo','bar']],['토트넘-맨시티 3점',d(0,2,2),d(2,2,0),['tot','mci']]];
if(isMainThread){const t0=Date.now(),W=Math.min(8,Math.max(1,require('os').cpus().length>>1)),jobs=C.flatMap((c,i)=>[0,1,2,3].map(k=>[i,k])),out=C.map(()=>[0,0,0,0]);
 Promise.all([...Array(W)].map((_,w)=>new Promise((ok,no)=>{const q=new Worker(__filename,{argv:process.argv.slice(2),workerData:jobs.filter((_,i)=>i%W===w)});q.on('message',m=>m.forEach(([i,r])=>r.forEach((v,j)=>out[i][j]+=v)));q.on('exit',ok);q.on('error',no)}))).then(()=>{out.forEach((r,i)=>console.log(`승 ${Math.round(r[0]/N*100)}% 무 ${Math.round(r[1]/N*100)}% 승점 ${((3*r[0]+r[1])/N).toFixed(2)} 득 ${(r[2]/N).toFixed(2)} 실 ${(r[3]/N).toFixed(2)}  ${C[i][0]}`));console.log(((Date.now()-t0)/1000).toFixed(0)+'초')});
}else{Object.assign(globalThis,mode==='even'?{CLASH_TEST:0}:{},G);for(const f of['js/engine.js','data/players.js'])vm.runInThisContext(fs.readFileSync(path.join(R,f),'utf8').replace(/^const (\w+)/gm,'var $1'));
 const sd=(t,o,tag)=>{const l=PLAYERS.filter(p=>p.team===t).map(p=>({...p,id:tag+p.id}));return{players:l,formation:'4-3-3',...o,ai:'subs',...FM.autoPick(l,'4-3-3')}};
 parentPort.postMessage(workerData.map(([i,k])=>{const[,o,p,v]=C[i],r=[0,0,0,0];for(let n=k;n<N;n+=4){const[a,b]=v||[MIR[k],MIR[k]],h=(n>>2)%2,x=sd(a,o,'x_'),y=sd(b,p,'y_'),m=FM.Match({seed:7000+n,sides:h?[y,x]:[x,y]}).runToEnd(),g=m.score[h],q=m.score[1-h];r[0]+=g>q;r[1]+=g===q;r[2]+=g;r[3]+=q}return[i,r]}))}
