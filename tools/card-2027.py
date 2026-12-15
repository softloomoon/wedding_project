from fontTools.ttLib import TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import math
coll = TTCollection("/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc")
F = [f for f in coll.fonts if "KR" in f["name"].getDebugName(1)][0]
GS, CMAP, HM = F.getGlyphSet(), F.getBestCmap(), F["hmtx"]
UPM = F["head"].unitsPerEm
def text(s, x, y, size, anchor="start", track=0):
    sc = size / UPM
    w = sum(HM[CMAP[ord(c)]][0] for c in s) * sc + track * (len(s) - 1)
    if anchor == "middle": x -= w / 2
    pen = SVGPathPen(GS); cx = x
    for c in s:
        g = CMAP[ord(c)]
        GS[g].draw(TransformPen(pen, (sc, 0, 0, -sc, cx, y)))
        cx += HM[g][0] * sc + track
    return pen.getCommands()
K = "#2b1d1f"  # outline ink
RED, GOLD, CREAM, PINK = "#e0464f", "#f6c544", "#fff7e4", "#f7a8b8"
o = []
A = o.append
A('<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1000" viewBox="0 0 1500 1000">')
A('<rect width="1500" height="1000" fill="#fff"/>')
L = f'stroke="{K}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"'
def heart(cx, cy, s, fill=RED, sw=7):
    return f'<path d="M{cx} {cy+s*.9} C{cx-s*1.5} {cy-s*.1} {cx-s*.9} {cy-s*1.15} {cx} {cy-s*.45} C{cx+s*.9} {cy-s*1.15} {cx+s*1.5} {cy-s*.1} {cx} {cy+s*.9}Z" fill="{fill}" stroke="{K}" stroke-width="{sw}" stroke-linejoin="round"/>'
def star(cx, cy, r, fill=GOLD, sw=7, rot=0):
    pts = []
    for i in range(10):
        a = math.radians(rot - 90 + i * 36); rr = r if i % 2 == 0 else r * .45
        pts.append(f"{cx+rr*math.cos(a):.1f},{cy+rr*math.sin(a):.1f}")
    return f'<polygon points="{" ".join(pts)}" fill="{fill}" stroke="{K}" stroke-width="{sw}" stroke-linejoin="round"/>'
def spark(cx, cy, r, fill=GOLD):
    return f'<path d="M{cx} {cy-r} Q{cx+r*.18} {cy-r*.18} {cx+r} {cy} Q{cx+r*.18} {cy+r*.18} {cx} {cy+r} Q{cx-r*.18} {cy+r*.18} {cx-r} {cy} Q{cx-r*.18} {cy-r*.18} {cx} {cy-r}Z" fill="{fill}" stroke="{K}" stroke-width="6" stroke-linejoin="round"/>'

# ---- 점괘 두루마리 (왼쪽) ----
A('<g transform="translate(70 25) scale(.94) rotate(-4 470 520)">')
A(f'<rect x="150" y="150" width="640" height="720" fill="{CREAM}" {L}/>')
for yy in (500, 600, 700):
    A(f'<line x1="200" y1="{yy+28}" x2="740" y2="{yy+28}" stroke="#9fc3e6" stroke-width="4"/>')
for y0 in (120, 850):
    A(f'<rect x="118" y="{y0}" width="704" height="52" rx="26" fill="#c98b4a" {L}/>')
    A(f'<circle cx="118" cy="{y0+26}" r="30" fill="{RED}" {L}/><circle cx="822" cy="{y0+26}" r="30" fill="{RED}" {L}/>')
A(f'<path d="{text("2027", 470, 352, 190, "middle", 6)}" fill="{RED}" stroke="{K}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>')
A(f'<path d="{text("나의 운명은?", 470, 470, 92, "middle")}" fill="{K}"/>')
A(f'<path d="M215 495 C340 478 520 476 735 486" fill="none" stroke="{RED}" stroke-width="9" stroke-linecap="round"/>')
rows = [("연애운", "h", 3), ("결혼운", "h", 3), ("재물운", "s", 2)]
for i, (t, kind, n) in enumerate(rows):
    yy = 585 + i * 100
    A(f'<path d="{text(t, 215, yy, 60)}" fill="{K}"/>')
    for j in range(3):
        cx = 480 + j * 82; on = j < n
        if kind == "h": A(heart(cx, yy - 22, 26, RED if on else "#fff", 6))
        else: A(star(cx, yy - 22, 32, GOLD if on else "#fff", 6))
A(f'<path d="{text("…", 715, yy, 60)}" fill="#9a8a8c"/>')
A('</g>')

# ---- 붉은 양 (정미년) + 복주머니 (오른쪽) ----
S = 'transform="translate(1090 545) scale(.96)"'
A(f'<g {S}>')
wool = [(0,-170,120),(-120,-120,95),(120,-120,95),(-160,-10,95),(160,-10,95),(-110,90,100),(110,90,100),(0,120,110),(0,-20,150)]
for lx in (-95, -35, 35, 95):
    A(f'<rect x="{lx-22}" y="160" width="44" height="110" rx="20" fill="#5a3a3d" {L}/>')
for (x, y, r) in wool: A(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{K}" stroke="{K}" stroke-width="16"/>')
for (x, y, r) in wool: A(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff"/>')
# horns
A(f'<path d="M-95 -175 C-170 -215 -205 -120 -150 -105 C-110 -95 -110 -150 -140 -145" fill="none" stroke="{K}" stroke-width="30" stroke-linecap="round"/>')
A(f'<path d="M-95 -175 C-170 -215 -205 -120 -150 -105 C-110 -95 -110 -150 -140 -145" fill="none" stroke="#e8b46a" stroke-width="16" stroke-linecap="round"/>')
A(f'<path d="M95 -175 C170 -215 205 -120 150 -105 C110 -95 110 -150 140 -145" fill="none" stroke="{K}" stroke-width="30" stroke-linecap="round"/>')
A(f'<path d="M95 -175 C170 -215 205 -120 150 -105 C110 -95 110 -150 140 -145" fill="none" stroke="#e8b46a" stroke-width="16" stroke-linecap="round"/>')
# face
A(f'<ellipse cx="0" cy="-60" rx="108" ry="98" fill="#fde2cf" {L}/>')
for d in ("M-60 -95 Q-40 -120 -20 -95", "M20 -95 Q40 -120 60 -95"):
    A(f'<path d="{d}" fill="none" stroke="{K}" stroke-width="9" stroke-linecap="round"/>')
A(f'<ellipse cx="-68" cy="-50" rx="22" ry="13" fill="{PINK}"/><ellipse cx="68" cy="-50" rx="22" ry="13" fill="{PINK}"/>')
A(f'<path d="M-22 -45 Q-11 -28 0 -45 Q11 -28 22 -45" fill="none" stroke="{K}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>')
# fluffy top tuft
for (x, y, r) in [(-35,-150,36),(0,-165,40),(35,-150,36)]:
    A(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" {L}/>')
# 복주머니
A('<g transform="translate(0 95) rotate(6)">')
A(f'<path d="M-70 -40 C-120 10 -110 110 0 115 C110 110 120 10 70 -40 Z" fill="{RED}" {L}/>')
A(f'<path d="M-62 -42 L-80 -82 Q0 -60 80 -82 L62 -42 Z" fill="{RED}" {L}/>')
A(f'<path d="M-62 -40 Q0 -25 62 -40" fill="none" stroke="{GOLD}" stroke-width="14" stroke-linecap="round"/>')
A(f'<path d="M-62 -40 Q0 -25 62 -40" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round" opacity=".0"/>')
A(f'<circle cx="0" cy="40" r="42" fill="#fff4cf" stroke="{K}" stroke-width="6"/>')
A(f'<path d="{text("福", 0, 70, 66, "middle")}" fill="{RED}"/>')
A('</g>')
# hooves (arms) holding pouch
A(f'<ellipse cx="-92" cy="95" rx="30" ry="24" fill="#5a3a3d" {L}/><ellipse cx="92" cy="95" rx="30" ry="24" fill="#5a3a3d" {L}/>')
A('</g>')

# ---- 반짝이·별·하트 ----
A(spark(1000, 140, 44)); A(spark(1405, 300, 30, PINK)); A(star(1340, 135, 40, GOLD, 7, 10))
A(heart(1430, 470, 26, "#f7a8b8")); A(heart(895, 905, 24)); A(star(920, 260, 26, "#8fc1ee", 6, -10))
A(spark(1395, 850, 34)); 
for (x, y, a, c) in [(110, 90, 30, "#4caf50"), (1450, 640, -20, "#7fb2e5"), (860, 640, 15, GOLD)]:
    A(f'<line x1="{x}" y1="{y}" x2="{x+30*math.cos(math.radians(a))}" y2="{y+30*math.sin(math.radians(a))}" stroke="{c}" stroke-width="9" stroke-linecap="round"/>')
A('</svg>')
open("saju/2027-card.svg", "w").write("\n".join(o))
print("ok")
