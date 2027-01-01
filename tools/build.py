"""roster.txt + 수집한 위키 자료 -> data/players.js, data/credits.js, photos/
사용법: python build.py <수집 폴더>   (사진만 바꿀 때는 필요 없음: photos 폴더의 파일을 교체하면 됨)"""
import sys,json,re,os,hashlib,datetime
from PIL import Image,ImageOps
S=sys.argv[1]; R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
raw=json.load(open(S+'/raw.json',encoding='utf8')); M=json.load(open(S+'/meta.json',encoding='utf8'))
NOW=2027
TEAMS=dict(ars=('아스날','잉글랜드','#db0718','#ffffff','4-3-3'),atm=('AT 마드리드','스페인','#c8202f','#1f2f6b','4-4-2'),liv=('리버풀','잉글랜드','#b5101f','#f6e9c9','4-2-3-1'),
 tot=('토트넘','잉글랜드','#16204d','#ffffff','4-3-3'),mun=('맨체스터 유나이티드','잉글랜드','#c70101','#1b1b1b','4-2-3-1'),che=('첼시','잉글랜드','#0a3fa8','#ffffff','4-2-3-1'),mci=('맨체스터 시티','잉글랜드','#6cb4e4','#14284b','4-3-3'),bar=('바르셀로나','스페인','#1d3f94','#f0b41c','4-2-3-1'),
 rma=('레알 마드리드','스페인','#f4f4f8','#3b2f86','4-3-3'),bay=('바이에른 뮌헨','독일','#d5072d','#ffffff','4-2-3-1'),psg=('파리 생제르맹','프랑스','#0c2a5e','#e8314a','4-3-3'),
 seo=('FC 서울','대한민국','#a8122a','#111111','4-4-2'),jnd=('전남 드래곤즈','대한민국','#ffd400','#111111','4-2-3-1'),jeo=('전북 현대','대한민국','#0b5c3b','#ffe14a','4-3-3'))
P=dict(GK=(-32,-50,-14,-40,-14),CB=(-8,-38,-10,2,-3),LB=(2,-22,-4,-4,3),RB=(2,-22,-4,-4,3),DM=(-9,-16,1,-1,3),CM=(-5,-9,3,-8,3),AM=(-2,-2,3,-28,-3),LW=(4,-1,-3,-38,-3),RW=(4,-1,-3,-38,-3),ST=(0,3,-11,-44,-3))
# 사진 자르기: 가운데 x, 위쪽 y, 한 변 (모두 사진 너비 대비 비율)
CROP={k:tuple(v) for k,v in json.load(open(os.path.join(os.path.dirname(__file__),'crops.json'))).items()}
out=[];cred=[];team=None;miss=[]
for ln in open(os.path.join(os.path.dirname(__file__),'roster.txt'),encoding='utf8'):
    ln=ln.split('#')[0].strip() if not ln.startswith('#') else ''
    if not ln: continue
    if ln[0]=='@': team=ln[1:];continue
    f=ln.split(); no=int(f[0]); roles=f[1].split('/'); o=int(f[2]); nm,_,sh=f[3].partition('='); nm=nm.replace('_',' '); sh=sh or nm.split()[-1]
    opt=f[4:]; key=next((x[4:].replace('_',' ') for x in opt if x.startswith('key=')),None); alt=next((x[4:] for x in opt if x.startswith('alt=')),str(no))
    est=next((int(x[1:]) for x in opt if x[0]=='~'),None)
    src=[x for x in raw[team] if (x[3]==key if key else x[0]==alt)]
    if not src and nm in ('도도',): src=[x for x in raw[team] if x[3]=='Dodô']
    if nm in('이상민',): pass
    m=M.get(src[0][4]) if src and src[0][4] else None
    if not src and not (key and re.match('[가-힣]',key)): miss.append((team,no,nm))
    if m and not m.get('human'): m=None
    birth=(m or {}).get('birth') or ''
    if re.match(r'\d{4}-\d\d-\d\d',birth) and birth[5:7]!='00': age=NOW-int(birth[:4])-(birth[5:]>'01-01')
    elif birth: age=NOW-int(birth[:4])-1
    elif est: age=NOW-est-1
    else: age=24; miss.append((team,no,nm,'age'))
    isEst=not birth
    pid=f'{team}_{no:02d}'; h=hashlib.md5(pid.encode()).digest(); b=P[roles[0]]
    a=[o+b[i]+h[i]%5-2 for i in range(5)]
    if age>=32: a[0]-=(age-31)*2; a[4]-=(age-31)
    if age<=21: a[0]+=2
    gk=o if roles[0]=='GK' else 12+h[5]%8
    at=dict(zip(('pac','sho','pas','def','sta'),a),gk=gk)
    for x in opt:
        t=re.match(r'(pac|sho|pas|def|sta|gk)([+-]\d+)$',x)
        if t: at[t[1]]+=int(t[2])
    at={k:max(8,min(97,v)) for k,v in at.items()}
    af=1.15 if age<=21 else 1.1 if age<=25 else 1.0 if age<=28 else .92 if age<=32 else .85 # 나이가 고정이라 차이를 작게
    base=max(.25,((o-60)/10)**3.1*3.3*(.75 if roles[0]=='GK' else 1)); val=round(base*af*10)*100000
    val=int(max(200000,val))
    photo=False
    if m and m.get('q') and os.path.exists(f"{S}/img/{m['q']}"):
        im=ImageOps.exif_transpose(Image.open(f"{S}/img/{m['q']}")).convert('RGB'); w,hh=im.size
        cx,ty,sz=CROP.get(pid,(.5,0,.86)); sd=min(sz*w,hh,w); x0=min(max(cx*w-sd/2,0),w-sd); y0=min(max(ty*w,0),hh-sd)
        im.crop((int(x0),int(y0),int(x0+sd),int(y0+sd))).resize((200,200),Image.LANCZOS).save(f'{R}/photos/{pid}.jpg',quality=86)
        photo=True; c=m['cred']; cred.append([pid,nm,c['a'][:90] or '작자 미상',c['l'],c['u'],c['s']])
    out.append(dict(id=pid,team=team,no=no,name=nm,short=sh,roles=roles,ovr=o,age=age,**({'ageEst':1} if isEst else {}),**at,value=val,**({'photo':1} if photo else {})))
ids=[p['id'] for p in out]; assert len(ids)==len(set(ids)),[i for i in ids if ids.count(i)>1]
D=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
tm=[dict(id=k,name=v[0],nation=v[1],c1=v[2],c2=v[3],formation=v[4]) for k,v in TEAMS.items()]
open(f'{R}/data/players.js','w',encoding='utf8').write('// 한 줄에 한 명. 직접 고쳐도 됩니다. ovr 종합, pac 속도, sho 슛, pas 패스, def 수비, sta 체력, gk 골키핑 (0~99)\n// 명단: 위키백과 2026-27 시즌 (2027-01-01 확인). 능력치와 몸값은 게임용 추정치이며 공식 수치가 아닙니다.\nconst TEAMS = [\n'+',\n'.join(map(D,tm))+'\n];\nconst PLAYERS = [\n'+',\n'.join(map(D,out))+'\n];\n')
open(f'{R}/data/credits.js','w',encoding='utf8').write('// 사진 출처: [선수 id, 이름, 촬영자, 라이선스, 라이선스 주소, 원본 주소] (원본을 정사각형으로 잘라 사용)\nconst PHOTO_CREDITS = [\n'+',\n'.join(map(D,cred))+'\n];\n')
print('players',len(out),'photos',len(cred),'missing',miss)
for t in TEAMS:
    l=[p for p in out if p['team']==t]; print(t,len(l),'top11',round(sum(sorted((p['ovr'] for p in l),reverse=True)[:11])/11,1),'photos',sum('photo' in p for p in l))
