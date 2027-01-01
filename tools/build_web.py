"""인터넷판 만들기: python tools/build_web.py  ->  web/ 폴더
사진(photos)과 사진 출처(credits.js)는 넣지 않고, 선수는 팀 색과 등번호로 보여준다.
js/css를 고친 뒤에는 이 파일을 다시 실행하고 web/ 안의 파일을 올린다."""
import hashlib, re
from pathlib import Path
R = Path(__file__).resolve().parent.parent; W = R / 'web'
html = (R / 'index.html').read_text(encoding='utf8')
def sub(a, b):
    global html
    assert html.count(a) == 1, a; html = html.replace(a, b)
sub('<html lang="ko">', '<html lang="ko" data-nophoto>')
sub('<title>', '<meta name="robots" content="noindex,nofollow">\n<title>')
sub('<script src="data/credits.js"></script>\n', '')
files = re.findall(r'(?:src|href)="((?:js|css|data)/[^"]+)"', html)
for f in files:
    b = re.sub(rb'(?ms)^const LEGEND_CREDITS = \[.*?^\];\s*', b'', (R / f).read_bytes()); p = W / f; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(b)
    sub(f'"{f}"', f'"{f}?v={hashlib.sha1(b).hexdigest()[:8]}"')  # 고친 파일을 브라우저가 바로 새로 받게 한다
ver = hashlib.sha1(html.encode()).hexdigest()[:6]; sub(' data-nophoto>', f' data-nophoto data-ver="{ver}">')  # 게임이 새 판인지 스스로 확인하는 번호
(W / 'index.html').write_text(html, encoding='utf8', newline='\n')
(W / '.nojekyll').write_text('')
extra = [str(p.relative_to(W)) for p in W.rglob('*') if p.is_file() and '.git' not in p.parts and p.name not in ('index.html', '.nojekyll') and p.relative_to(W).as_posix() not in files]
print('판 번호', ver); print('파일', len(files) + 2, '개,', round(sum(p.stat().st_size for p in W.rglob('*') if p.is_file() and '.git' not in p.parts) / 1024), 'KB'); print('목록에 없는 파일:', extra or '없음')
