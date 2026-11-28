"""ساخت لوگوی «سیم‌وزر»: assets/logo.svg، PNG لانچر (mdpi..xxxhdpi)، آیکون ۵۱۲ فروشگاه، و وکتور adaptive.
اجرا: python3 scripts/make-icons.py [store_out_dir]      (نیاز: playwright + chromium)"""
import os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RES = os.path.join(ROOT, 'android/app/src/main/res')

def svg(radius=0, size=512):
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512">
<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19C79A"/><stop offset=".5" stop-color="#0B7A66"/><stop offset="1" stop-color="#052F33"/></linearGradient>
 <radialGradient id="glow" cx=".3" cy=".18" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <linearGradient id="silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#D5DEE9"/><stop offset="1" stop-color="#8FA3BA"/></linearGradient>
 <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF0B3"/><stop offset=".5" stop-color="#FBBF24"/><stop offset="1" stop-color="#C96A06"/></linearGradient>
 <filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="16" stdDeviation="15" flood-color="#00140F" flood-opacity=".5"/></filter>
</defs>
<rect width="512" height="512" rx="{radius}" fill="url(#bg)"/><rect width="512" height="512" rx="{radius}" fill="url(#glow)"/>
<g opacity=".10" fill="none" stroke="#fff" stroke-width="2"><circle cx="256" cy="256" r="228"/><circle cx="256" cy="256" r="206"/></g>
<g filter="url(#sh)">
 <circle cx="256" cy="256" r="166" fill="#8A5A0B"/>
 <path d="M256 96A160 160 0 0 0 256 416Z" fill="url(#silver)"/>
 <path d="M256 96A160 160 0 0 1 256 416Z" fill="url(#gold)"/>
</g>
<circle cx="256" cy="256" r="160" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>
<circle cx="256" cy="256" r="128" fill="none" stroke="#000" stroke-opacity=".13" stroke-width="7"/>
<path d="M256 100V412" stroke="#000" stroke-opacity=".16" stroke-width="3"/>
<path d="M132 190A150 150 0 0 1 250 108" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="10" stroke-linecap="round"/>
<g fill="none" stroke="#053B36" stroke-width="27" stroke-linecap="round" stroke-linejoin="round">
 <path d="M172 318L226 264L262 296L346 198"/><path d="M296 198H346V248"/>
</g>
</svg>"""

def adaptive_foreground():
    k = 27 / 160.0; X = lambda x: round(54 + (x - 256) * k, 1); Y = lambda y: round(54 + (y - 256) * k, 1)
    return f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#8A5A0B" android:pathData="M54,25.2 A28.8,28.8 0 1 1 54,82.8 A28.8,28.8 0 1 1 54,25.2 Z"/>
    <path android:fillColor="#E3EAF3" android:pathData="M54,27 A27,27 0 0 0 54,81 Z"/>
    <path android:fillColor="#FBBF24" android:pathData="M54,27 A27,27 0 0 1 54,81 Z"/>
    <path android:fillColor="#00000000" android:strokeColor="#FFFFFF" android:strokeAlpha="0.55" android:strokeWidth="0.6" android:pathData="M54,27 A27,27 0 1 1 54,81 A27,27 0 1 1 54,27 Z"/>
    <path android:fillColor="#00000000" android:strokeColor="#053B36" android:strokeWidth="4.5" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M{X(172)},{Y(318)} L{X(226)},{Y(264)} L{X(262)},{Y(296)} L{X(346)},{Y(198)}"/>
    <path android:fillColor="#00000000" android:strokeColor="#053B36" android:strokeWidth="4.5" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M{X(296)},{Y(198)} L{X(346)},{Y(198)} L{X(346)},{Y(248)}"/>
</vector>
'''

def render(page, svg_text, px, transparent=True):
    page.set_viewport_size({'width': px, 'height': px})
    page.set_content('<style>html,body{margin:0;background:transparent}svg{display:block;width:100%;height:100%}</style>' + svg_text)
    return page.screenshot(omit_background=transparent, clip={'x': 0, 'y': 0, 'width': px, 'height': px})

os.makedirs(os.path.join(ROOT, 'assets'), exist_ok=True)
open(os.path.join(ROOT, 'assets/logo.svg'), 'w', encoding='utf-8').write(svg(0))
os.makedirs(os.path.join(ROOT, 'web/img'), exist_ok=True)
open(os.path.join(ROOT, 'web/img/logo.svg'), 'w', encoding='utf-8').write(svg(112))
open(os.path.join(RES, 'drawable/ic_foreground.xml'), 'w', encoding='utf-8').write(adaptive_foreground())
open(os.path.join(RES, 'drawable/ic_bg.xml'), 'w', encoding='utf-8').write('''<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:startColor="#19C79A" android:centerColor="#0B7A66" android:endColor="#052F33" android:angle="315"/>
</shape>
''')
open(os.path.join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), 'w', encoding='utf-8').write('''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_bg"/>
    <foreground android:drawable="@drawable/ic_foreground"/>
</adaptive-icon>
''')
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(device_scale_factor=1)
    for k, v in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
        os.makedirs(os.path.join(RES, 'mipmap-' + k), exist_ok=True)
        open(os.path.join(RES, 'mipmap-' + k, 'ic_launcher.png'), 'wb').write(render(page, svg(112), v))
    if len(sys.argv) > 1:
        os.makedirs(sys.argv[1], exist_ok=True)
        open(os.path.join(sys.argv[1], 'icon_512x512.png'), 'wb').write(render(page, svg(0), 512, False))
        open(os.path.join(sys.argv[1], 'icon_512x512_rounded.png'), 'wb').write(render(page, svg(112), 512))
    b.close()
print('icons ok')
