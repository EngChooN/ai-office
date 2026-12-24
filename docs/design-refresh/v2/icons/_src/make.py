# 앱 아이콘 시안 5종 생성 (824 단위 아트 → 1024 원본 / 맥 마스크 / 64·32·16)
import os, subprocess
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

GLASS = '''<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>'''
GLASS_RECT = '<rect width="824" height="824" fill="url(#gl)"/>'
G, AMB, LAV, INK, W = '#4ED38A', '#F2C46C', '#8C7CF7', '#1F202B', '#F6F5FB'

ICONS = {}

ICONS['1-window'] = ('사무실 창', f'''
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9AEF0"/><stop offset="1" stop-color="#5E53BE"/></linearGradient>{GLASS}</defs>
<rect width="824" height="824" fill="url(#bg)"/>
<rect x="152" y="140" width="520" height="760" rx="76" fill="{W}"/>
<rect x="152" y="140" width="260" height="760" rx="0" fill="#fff" opacity=".0"/>
{''.join(f'<rect x="{196+c*152}" y="{196+r*152}" width="128" height="128" rx="34" fill="{col}"/>' for r,row in enumerate([[AMB,'#3A3C50',G],['#3A3C50',AMB,'#3A3C50'],[LAV,'#3A3C50',AMB]]) for c,col in enumerate(row))}
{GLASS_RECT}''')

ICONS['2-face'] = ('AI 직원 얼굴', f'''
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9A8DF7"/><stop offset="1" stop-color="#5146B8"/></linearGradient>{GLASS}</defs>
<rect width="824" height="824" fill="url(#bg)"/>
<line x1="412" y1="215" x2="412" y2="150" stroke="{W}" stroke-width="26" stroke-linecap="round"/>
<circle cx="412" cy="132" r="40" fill="{G}"/>
<rect x="104" y="360" width="64" height="150" rx="32" fill="#DCD8F2"/>
<rect x="656" y="360" width="64" height="150" rx="32" fill="#DCD8F2"/>
<rect x="148" y="210" width="528" height="450" rx="156" fill="{W}"/>
<rect x="208" y="290" width="408" height="250" rx="96" fill="{INK}"/>
<rect x="284" y="350" width="70" height="110" rx="35" fill="{G}"/>
<rect x="470" y="350" width="70" height="110" rx="35" fill="{G}"/>
<rect x="230" y="700" width="364" height="220" rx="110" fill="{W}"/>
{GLASS_RECT}''')

ICONS['3-bubble'] = ('말풍선 + 진행 점', f'''
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E3040"/><stop offset="1" stop-color="#16171D"/></linearGradient>
<radialGradient id="glow" cx=".3" cy=".2" r=".7"><stop offset="0" stop-color="{LAV}" stop-opacity=".45"/><stop offset="1" stop-color="{LAV}" stop-opacity="0"/></radialGradient>{GLASS}</defs>
<rect width="824" height="824" fill="url(#bg)"/><rect width="824" height="824" fill="url(#glow)"/>
<rect x="232" y="128" width="480" height="320" rx="130" fill="{LAV}" opacity=".55"/>
<path d="M262 236 H562 a150 150 0 0 1 150 150 v40 a150 150 0 0 1 -150 150 H330 L198 690 L232 560 a150 150 0 0 1 -120 -134 v-40 a150 150 0 0 1 150 -150 Z" fill="{W}"/>
<circle cx="262" cy="406" r="50" fill="{LAV}"/>
<path d="M238 406 l18 18 l32 -36" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="412" cy="406" r="74" fill="{G}" opacity=".28"/>
<circle cx="412" cy="406" r="50" fill="{G}"/>
<circle cx="562" cy="406" r="44" fill="none" stroke="#C5C7D4" stroke-width="13"/>
<rect width="824" height="824" fill="url(#gl)" opacity=".35"/>''')

ICONS['4-monogram'] = ('AO 모노그램', f'''
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6F4FF"/><stop offset="1" stop-color="#CEC6FA"/></linearGradient>{GLASS}</defs>
<rect width="824" height="824" fill="url(#bg)"/>
<path d="M150 610 L272 238 L394 610" stroke="{INK}" stroke-width="84" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<line x1="208" y1="486" x2="336" y2="486" stroke="{INK}" stroke-width="54" stroke-linecap="round"/>
<circle cx="582" cy="460" r="128" fill="none" stroke="{LAV}" stroke-width="72"/>
<circle cx="582" cy="460" r="38" fill="{G}"/>
{GLASS_RECT}''')

ICONS['5-room'] = ('아이소 사무실 방', f'''
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEECF8"/><stop offset="1" stop-color="#BDB6E6"/></linearGradient>{GLASS}</defs>
<rect width="824" height="824" fill="url(#bg)"/>
<g transform="translate(0,52)" stroke="#3A3C50" stroke-width="18" stroke-linejoin="round">
<polygon points="132,470 412,610 412,656 132,516" fill="#7F8CC0"/>
<polygon points="412,610 692,470 692,516 412,656" fill="#6774AA"/>
<polygon points="412,330 692,470 412,610 132,470" fill="#A9B6E0"/>
<polygon points="132,470 412,330 412,110 132,250" fill="#F4F4F8"/>
<polygon points="412,330 692,470 692,250 412,110" fill="#D3D4E2"/>
<g stroke-width="10">
<path d="M186 396 h52 l-8 54 h-36 Z" fill="#E09A70"/>
</g>
<circle cx="212" cy="362" r="46" fill="#5BB66A" stroke-width="10"/>
<rect x="386" y="360" width="80" height="84" rx="34" fill="{LAV}" stroke-width="10"/>
<circle cx="426" cy="326" r="36" fill="#F3D5B5" stroke-width="10"/>
<polygon points="440,438 540,488 440,538 340,488" fill="#E9A066" stroke-width="10"/>
<polygon points="340,488 440,538 440,574 340,524" fill="#C1702F" stroke-width="10"/>
<polygon points="440,538 540,488 540,524 440,574" fill="#A85E25" stroke-width="10"/>
<circle cx="484" cy="272" r="24" fill="{G}" stroke-width="10"/>
</g>
{GLASS_RECT}''')

def svg(body, mode):
    if mode == 'full':
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><g transform="scale({1024/824})">{body}</g></svg>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><clipPath id="m"><rect x="100" y="100" width="824" height="824" rx="185"/></clipPath>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="10"/><feOffset dy="10"/><feComponentTransfer><feFuncA type="linear" slope=".3"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g filter="url(#sh)"><g clip-path="url(#m)"><g transform="translate(100,100)">{body}</g></g></g>
<rect x="101.5" y="101.5" width="821" height="821" rx="184" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="3"/></svg>'''

for key, (name, body) in ICONS.items():
    d = os.path.join(OUT, key); os.makedirs(d, exist_ok=True)
    for mode in ('full', 'mac'):
        p = os.path.join(d, f'{key}-{mode}.svg')
        open(p, 'w').write(svg(body, mode))
        subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', p, '-o', p[:-4] + '-1024.png'], check=True)
    for s in (64, 32, 16):
        subprocess.run(['rsvg-convert', '-w', str(s), '-h', str(s), os.path.join(d, f'{key}-mac.svg'), '-o', os.path.join(d, f'{key}-mac-{s}.png')], check=True)
    print(key, name)
