import os, mimetypes, json
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'www')
ORIGIN = 'https://appassets.androidplatform.net'
UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
MIME = {'.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.json': 'application/json'}

def start(p, w=393, h=851, init_scripts=()):
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA, locale='fa-IR')
    for s in init_scripts: ctx.add_init_script(s)
    state = {'external': [], 'errors': [], 'console': []}
    def handle(route):
        url = route.request.url
        if url.startswith(ORIGIN):
            path = url[len(ORIGIN):].split('?')[0] or '/'
            if path == '/': path = '/index.html'
            fp = os.path.join(ROOT, path.lstrip('/'))
            if os.path.isfile(fp):
                route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': MIME.get(os.path.splitext(fp)[1], 'application/octet-stream')})
            else: route.fulfill(status=404, body='nf')
        else:
            state['external'].append(url); route.abort()
    ctx.route('**/*', handle)
    page = ctx.new_page()
    page.on('pageerror', lambda e: state['errors'].append(str(e)))
    page.on('console', lambda m: state['console'].append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    return b, ctx, page, state
