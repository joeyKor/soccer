"""한자 자료 만들기: python tools/build_hanja.py [원본 폴더]  ->  data/hanja.js
원본(hanja_jun4, 4, jun3, 3 .json)은 읽기만 한다. 글자 뒤의 빈칸을 지우고 겹치는 것이 없는지 확인한다."""
import json, sys, unicodedata
from pathlib import Path
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else r'E:\flutter\hanja\assets'); OUT = Path(__file__).resolve().parent.parent / 'data' / 'hanja.js'
GRADES = [('jun4', '준4급', 20000), ('4', '4급', 30000), ('jun3', '준3급', 90000), ('3', '3급', 110000)]
FIX = {'暴': ('사나울', '폭')}  # 원본은 '사나울(폭) 포'
seen, sound, out = set(), {}, []
for key, name, prize in GRADES:
    rows = []
    for x in json.loads((SRC / f'hanja_{key}.json').read_text(encoding='utf8')):
        raw = x['character'].strip(); c = unicodedata.normalize('NFC', raw)  # 호환용 한자(모양만 같은 다른 코드)를 표준 글자로
        if c != raw: print('표준 글자로 바꿈:', c, hex(ord(raw)), '->', hex(ord(c)))
        h, e = ', '.join(p.strip() for p in x['hoon'].split(',')), x['eum'].strip(); h, e = FIX.get(c, (h, e))
        assert len(c) == 1 and len(e) == 1 and h and not set(h) & set('<>"&()'), x; assert c not in seen, c; seen.add(c)
        for p in h.split(', '):
            if (p, e) in sound: print('뜻과 음이 겹침:', p, e, sound[p, e], c)
            sound[p, e] = c
        rows.append([c, h, e])
    out.append({'id': 'g' + key, 'name': name, 'prize': prize, 'list': rows}); print(name, len(rows))
OUT.write_text('/* 급수별 한자 [글자, 훈, 음]. tools/build_hanja.py가 만든다 */\nconst HANJA = [\n' + ',\n'.join(json.dumps(g, ensure_ascii=False, separators=(',', ':')) for g in out) + '\n];\n', encoding='utf8', newline='\n')
