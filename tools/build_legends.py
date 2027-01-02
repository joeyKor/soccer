"""레전드 30명 -> data/legends.js, photos/leg_*.jpg     사용법: python build_legends.py"""
import json,os,hashlib
from PIL import Image,ImageOps
H=os.path.dirname(os.path.abspath(__file__));R=H+'/..';S=H+'/source/legends'
M=json.load(open(S+'/meta.json',encoding='utf8'))
# 위키 제목|id|전체 이름|짧은 이름|나라|등번호|포지션|능력|가격(만 유로)|속도,슛,패스,수비,체력|사진 자르기(가운데x,위y,크기)
T="""Lev Yashin|yashin|레프 야신|야신|소련|1|GK|96|6000|62,30,74,52,82|.5,.02,.8
Gianluigi Buffon|buffon|잔루이지 부폰|부폰|이탈리아|1|GK|95|5000|56,28,76,52,82|.5,.05,.7
Iker Casillas|casillas|이케르 카시야스|카시야스|스페인|1|GK|93|4000|62,28,72,46,80|.5,0,.45
Petr Čech|cech|페트르 체흐|체흐|체코|1|GK|90|1800|56,28,70,48,80|.5,.02,.85
Paolo Maldini|maldini|파올로 말디니|말디니|이탈리아|3|LB/CB|96|6500|86,58,85,98,92|.55,.05,.6
Franz Beckenbauer|beckenbauer|프란츠 베켄바워|베켄바워|독일|5|CB/DM|96|7000|83,78,94,95,92|.45,0,.7
Cafu|cafu|카푸|카푸|브라질|2|RB/RW|93|4200|93,68,86,87,99|.55,.05,.8
Roberto Carlos|rcarlos|호베르투 카를루스|카를루스|브라질|3|LB/LW|93|4800|95,90,86,84,94|.5,.05,.75
Carles Puyol|puyol|카를레스 푸욜|푸욜|스페인|5|CB/RB|91|3500|78,45,75,94,92|.48,0,.5
Fabio Cannavaro|cannavaro|파비오 칸나바로|칸나바로|이탈리아|15|CB|93|4000|83,42,73,97,90|.4,.05,.65
Nemanja Vidić|vidic|네마냐 비디치|비디치|세르비아|15|CB|89|2000|72,48,70,93,88|.52,.03,.75
Philipp Lahm|lahm|필리프 람|람|독일|21|LB/RB/DM|90|2800|84,72,89,90,95|.5,.05,.85
Zinedine Zidane|zidane|지네딘 지단|지단|프랑스|10|AM/CM|97|10000|81,91,98,68,86|.45,.03,.85
Andrés Iniesta|iniesta|안드레스 이니에스타|이니에스타|스페인|8|CM/AM/LW|95|6000|83,81,97,70,84|.34,.38,.48
Xavi Hernández|xavi|차비 에르난데스|사비|스페인|6|CM/DM|94|5500|74,76,99,74,91|.45,.08,.7
Andrea Pirlo|pirlo|안드레아 피를로|피를로|이탈리아|21|DM/CM|92|4500|66,83,98,70,80|.5,.03,.85
Steven Gerrard|gerrard|스티븐 제라드|제라드|잉글랜드|8|CM/AM/DM|92|4200|81,92,91,82,95|.45,.08,.7
Frank Lampard|lampard|프랭크 램퍼드|램퍼드|잉글랜드|18|CM/AM|91|3800|77,92,89,75,95|.5,.02,.7
David Beckham|beckham|데이비드 베컴|베컴|잉글랜드|23|RW/CM|90|4000|78,87,97,68,95|.5,.05,.85
Park Ji-sung|parkjs|박지성|박지성|대한민국|13|RW/LW/CM|87|2000|88,80,83,80,99|.5,.05,.7
Lionel Messi|messi|리오넬 메시|메시|아르헨티나|10|RW/ST/AM|99|15000|94,98,99,40,86|.48,0,.65
Cristiano Ronaldo|cronaldo|크리스티아누 호날두|호날두|포르투갈|7|LW/ST/RW|98|13500|96,99,86,40,94|.45,0,.6
Son Heung-min|son|손흥민|손흥민|대한민국|7|LW/ST/RW|91|4500|94,94,85,46,89|.5,.05,.75
Thierry Henry|henry|티에리 앙리|앙리|프랑스|14|ST/LW|95|7000|98,95,87,44,87|.5,0,.8
Pelé|pele|펠레|펠레|브라질|10|ST/AM|98|13000|95,98,93,48,91|.42,.1,.65
Diego Maradona|maradona|디에고 마라도나|마라도나|아르헨티나|10|AM/ST|98|13000|93,94,98,46,87|.48,.15,.6
Ronaldo (Brazilian footballer)|ronaldo9|호나우두|호나우두|브라질|9|ST|97|11000|97,99,83,38,81|.5,0,.8
Ronaldinho|ronaldinho|호나우지뉴|호나우지뉴|브라질|10|LW/AM|95|7500|92,90,96,42,81|.45,.03,.8
Johan Cruyff|cruyff|요한 크라위프|크루이프|네덜란드|14|LW/ST/AM|96|9000|92,93,95,50,87|.5,.05,.75
Cha Bum-kun|chabk|차범근|차범근|대한민국|11|RW/ST|90|3000|95,91,80,48,92|.5,.08,.65"""
# 필살기: 종류(엔진 동작), 이름, 세기, 설명
SP={
 'yashin':('save','검은 거미손',1.0,'다음 유효 슛 하나를 반드시 막아요.'),
 'buffon':('save','철벽 선방',1.0,'다음 유효 슛 하나를 반드시 막아요.'),
 'casillas':('save','번개 반사',1.0,'다음 유효 슛 하나를 반드시 막아요.'),
 'cech':('save','헤드기어 수호신',1.0,'다음 유효 슛 하나를 반드시 막아요.'),
 'maldini':('wall','완벽 수비',1.15,'한동안 상대의 공을 척척 빼앗고, 동료들도 더 단단해져요.'),
 'beckenbauer':('pass','황제의 롱패스',1.0,'수비를 한 번에 뚫는 패스로 동료에게 골 기회를 만들어요.'),
 'cafu':('engine','멈추지 않는 기차',1.0,'팀 전체의 체력을 채우고, 한동안 모두 더 빠르고 강하게 뛰어요.'),
 'rcarlos':('power','UFO 슛',1.1,'골문 30미터 안에서 막기 힘든 슛을 날려요.'),
 'puyol':('wall','사자의 심장',1.0,'한동안 상대의 공을 척척 빼앗고, 동료들도 더 단단해져요.'),
 'cannavaro':('wall','베를린의 장벽',1.1,'한동안 상대의 공을 척척 빼앗고, 동료들도 더 단단해져요.'),
 'vidic':('wall','강철 태클',1.0,'한동안 상대의 공을 척척 빼앗고, 동료들도 더 단단해져요.'),
 'lahm':('dribble','측면 돌파',.9,'수비수를 모두 제치고 골문으로 달려가요.'),
 'zidane':('dribble','마르세유 턴',1.0,'수비수를 모두 제치고 골문으로 달려가요.'),
 'iniesta':('pass','마법의 패스',1.1,'수비를 한 번에 뚫는 패스로 동료에게 골 기회를 만들어요.'),
 'xavi':('pass','칼날 패스',1.1,'수비를 한 번에 뚫는 패스로 동료에게 골 기회를 만들어요.'),
 'pirlo':('pass','한 방에 뚫는 패스',1.0,'수비를 한 번에 뚫는 패스로 동료에게 골 기회를 만들어요.'),
 'gerrard':('power','대포알 중거리 슛',1.0,'골문 30미터 안에서 막기 힘든 슛을 날려요.'),
 'lampard':('power','달려들며 강슛',1.0,'골문 30미터 안에서 막기 힘든 슛을 날려요.'),
 'beckham':('pass','휘어지는 크로스',1.0,'수비를 한 번에 뚫는 패스로 동료에게 골 기회를 만들어요.'),
 'parkjs':('engine','두 개의 심장',1.1,'팀 전체의 체력을 채우고, 한동안 모두 더 빠르고 강하게 뛰어요.'),
 'messi':('dribble','슈퍼 드리블',1.25,'수비수를 모두 제치고 골문으로 달려가요.'),
 'cronaldo':('header','슈퍼 헤더',1.15,'동료의 크로스를 높이 뛰어올라 머리로 꽂아 넣어요.'),
 'son':('power','손흥민 존 감아차기',1.05,'골문 30미터 안에서 막기 힘든 슛을 날려요.'),
 'henry':('dribble','번개 돌파',1.05,'수비수를 모두 제치고 골문으로 달려가요.'),
 'pele':('header','오버헤드킥',1.15,'높이 온 크로스를 몸을 뒤로 눕히며 발로 차 넣어요.'),
 'maradona':('dribble','60미터 질주',1.2,'수비수를 모두 제치고 골문으로 달려가요.'),
 'ronaldo9':('power','황제의 마무리',1.15,'골문 30미터 안에서 막기 힘든 슛을 날려요.'),
 'ronaldinho':('pass','노룩 패스',1.1,'수비를 한 번에 뚫는 패스로 동료에게 골 기회를 만들어요.'),
 'cruyff':('dribble','크루이프 턴',1.1,'수비수를 모두 제치고 골문으로 달려가요.'),
 'chabk':('power','차붐 강슛',1.0,'골문 30미터 안에서 막기 힘든 슛을 날려요.'),
}
out=[];cred=[]
for l in T.split('\n'):
    t,i,nm,sh,na,no,ro,ov,pr,at,cr=l.split('|');m=M[t];pid='leg_'+i;ov=int(ov)
    im=ImageOps.exif_transpose(Image.open(f"{S}/img/{m['q']}")).convert('RGB');w,h=im.size;cx,ty,sz=map(float,cr.split(','));sd=min(sz*w,w,h)
    x=min(max(cx*w-sd/2,0),w-sd);y=min(max(ty*w,0),h-sd);im.crop((int(x),int(y),int(x+sd),int(y+sd))).resize((200,200),Image.LANCZOS).save(f'{R}/photos/{pid}.jpg',quality=86)
    a=dict(zip(('pac','sho','pas','def','sta'),map(int,at.split(','))));a['gk']=ov if ro=='GK' else 12+hashlib.md5(i.encode()).digest()[0]%8
    out.append(dict(id=pid,team='leg',legend=1,no=int(no),name=nm,short=sh,nation=na,roles=ro.split('/'),ovr=ov,**a,value=int(pr)*10000,sp=dict(zip('knvt',SP[i]))));c=m['cred'];cred.append([pid,nm,c['a'][:90] or '작자 미상',c['l'],c['u'],c['s']])
assert len(out)==30 and len({p['id'] for p in out})==30
D=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
open(f'{R}/data/legends.js','w',encoding='utf8').write("// 레전드 센터. value는 리그 52경기 대여 가격(유로). 능력치는 전성기를 생각해 정한 게임용 추정치입니다.\nconst LEGEND_TEAM = "+D(dict(id='leg',name='레전드 올스타',nation='레전드 센터',c1='#1d1a14',c2='#d9a520',formation='4-3-3'))+";\nconst LEGENDS = [\n"+',\n'.join(map(D,out))+'\n];\nconst LEGEND_CREDITS = [\n'+',\n'.join(map(D,cred))+'\n];\n')
print('레전드',len(out),'가격',min(p['value'] for p in out),max(p['value'] for p in out))
