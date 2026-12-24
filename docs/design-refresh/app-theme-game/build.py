# template.html의 assets/*.png를 data URI로 넣어 한 파일로 만든다
import re, base64, os
d = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(d, "template.html"), encoding="utf-8").read()
def rep(m):
    p = os.path.join(d, m.group(0))
    return "data:image/png;base64," + base64.b64encode(open(p, "rb").read()).decode()
# JS 안의 A("…") 경로는 런타임에 만들어지므로 미리 표로 넣는다
names = sorted(f[:-4] for f in os.listdir(os.path.join(d, "assets")) if f.endswith(".png"))
table = "{" + ",".join(f'"{n}":"assets/{n}.png"' for n in names) + "}"
src = src.replace('const A = (n) => `assets/${n}.png`;', f"const IMG = {table};\nconst A = (n) => IMG[n];")
out = re.sub(r"assets/[\w-]+\.png", rep, src)
open(os.path.join(d, "game-theme-3.html"), "w", encoding="utf-8").write(out)
print(len(out))
