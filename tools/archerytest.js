// 수식양궁 점검: node tools/archerytest.js [판 수]   (나온 풀이를 따로 계산해 보고, 난이도가 맞는지 제한 없는 완전 탐색으로 다시 센다)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),R=path.join(__dirname,'..');
for(const f of['js/engine.js','js/archery.js'])vm.runInThisContext(fs.readFileSync(path.join(R,f),'utf8'));
const A=Archery,N=+process.argv[2]||60,t0=Date.now();
// 글로 쓴 수식을 처음부터 읽어 계산하는 별도 계산기
const F=n=>n<2?1:n*F(n-1);function read(s){let i=0;s=s.replace(/ /g,'');const ds=[];
 const atom=()=>{let v;if(s[i]==='√'){i++;const x=atom();v=Math.sqrt(x);return v}if(s[i]==='('){i++;v=sum();assert.equal(s[i++],')')}else{v=+s[i];assert(v>=1&&v<=7,s);ds.push(v);i++}while('²³!'.includes(s[i]||' ')){if(s[i]==='²')v*=v;else if(s[i]==='³')v=v*v*v;else{assert(Math.abs(v-Math.round(v))<1e-9);v=F(Math.round(v))}i++}return v};
 const mul=()=>{let v=atom();while(s[i]==='×'||s[i]==='÷'){const o=s[i++],w=atom();v=o==='×'?v*w:v/w}return v};const sum=()=>{let v=mul();while(s[i]==='+'||s[i]==='-'){const o=s[i++],w=mul();v=o==='+'?v+w:v-w}return v};
 const v=sum();assert.equal(i,s.length,s);return{v,ds:ds.sort().join('')}}
// 사칙연산만으로 만들 수 있는 모든 수 (음수, 분수 모두 허용)
function basic(l,out){if(l.length===1){out.add(Math.round(l[0]*1e6)/1e6);return out}for(let i=0;i<l.length;i++)for(let j=0;j<l.length;j++)if(i!==j){const r=l.filter((_,k)=>k!==i&&k!==j),a=l[i],b=l[j];for(const v of[a+b,a*b,a-b,b?a/b:NaN])if(v===v)basic([...r,v],out)}return out}
let special=[0,0,0,0],slow=0,ex={};
for(let s=1;s<=N;s++){const t=Date.now(),b=A.board(s*7919);slow=Math.max(slow,Date.now()-t);assert.equal(b.t.length,10);assert.equal(new Set(b.t.map(q=>q.v)).size,10);const B=basic(b.nums,new Set());
 for(const q of b.t){const r=read(q.ex),g=A.read(q.ex);assert(g.v&&g.v.d===1&&g.v.n===q.v,q.ex);assert(Math.abs(r.v-q.v)<1e-6,q.ex+' = '+q.v);assert.equal(r.ds,b.nums.slice().sort().join(''));const n=(q.ex.match(/[²³!√]/g)||[]).length;assert.equal(n,Math.max(0,q.lv-1),q.ex);assert.equal(B.has(q.v),q.lv<2,`${b.nums} ${q.v}`);(ex[q.lv]=ex[q.lv]||[]).push(`${q.v} = ${q.ex}`)}}
const is=(e,w)=>{const r=A.read(e);assert.equal(r.why?'X':A.show(r.v),w,e)};[['2+3×4','14'],['(2+3)×4','20'],['7-3-2','2'],['7÷2','7/2'],['2³','8'],['(1+2)³','27'],['√4!','2'],['√(4!+1)','5'],['√3²','3'],['√√(4²)','2'],['((2+3)×4)','20'],['3!²','36'],['3-7','-4'],['√3','X'],['5÷(2-2)','X'],['(2-3)!','X'],['7!!','X'],['(2+3','X'],['2+','X'],['2+3)','X'],['','X'],['7!³','X']].forEach(x=>is(...x));
console.log('통과',N+'판, 가장 느린 판',slow+'ms,',((Date.now()-t0)/1000).toFixed(1)+'초');A.LEVELS.forEach((l,i)=>console.log(l.name,ex[i].slice(0,40).filter((_,k)=>k%8===0).join('   ')));
console.log('한 판을 모두 맞히면',A.LEVELS.reduce((n,l)=>n+l.prize*l.count,0)/1e4+'만');
