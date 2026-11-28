"""تست‌های تکمیلی: موتور قدیمی (حذف APIهای جدید)، صفحهٔ خطای boot.js، گوشی کوچک، تقویم میلادی و ارقام انگلیسی."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_helpers import *
import e2e_helpers as H
SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots') + '/'
fails = []
def check(n, c, x=''):
    print(('PASS' if c else 'FAIL'), n, x)
    if not c: fails.append(n)

OLD = """
try{ delete window.WeakRef; delete window.FinalizationRegistry; }catch(e){}
Element.prototype.replaceChildren = undefined;
Array.prototype.flat = undefined; Array.prototype.flatMap = undefined; Array.prototype.at = undefined; String.prototype.at = undefined;
Object.fromEntries = undefined; String.prototype.replaceAll = undefined; Promise.allSettled = undefined; Array.prototype.findLast = undefined;
"""
def quick_flow(page, st, tag):
    page.goto(ORIGIN + '/index.html'); page.wait_for_timeout(900)
    check(tag + ' boot overlay removed', page.query_selector('#boot') is None)
    page.get_by_text('رد کردن', exact=True).first.click(); page.wait_for_timeout(300)
    check(tag + ' skip → app usable, default cats loaded', page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1')).categories.length") >= 25)
    check(tag + ' empty-state shows create account', page.get_by_text('ساخت اولین حساب').count() >= 1)
    page.get_by_text('ساخت اولین حساب').first.click(); page.wait_for_timeout(250)
    page.get_by_placeholder('مثلاً: حساب ملی').fill('نقد'); page.get_by_role('button', name='ذخیره', exact=True).click(); page.wait_for_timeout(300)
    page.click('.fab'); page.wait_for_timeout(300); page.locator('.amount-in').fill('1234'); page.get_by_role('button', name='ذخیره', exact=True).click(); page.wait_for_timeout(300)
    n = page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1')).txs.length"); check(tag + ' tx saved', n == 1)
    check(tag + ' no JS errors', st['errors'] == [], str(st['errors'])); check(tag + ' no external', st['external'] == [])

with sync_playwright() as p:
    # 1) موتور قدیمی
    b, ctx, page, st = start(p, 393, 851, [OLD]); quick_flow(page, st, 'legacy-engine'); page.screenshot(path=SH + 'x1_legacy.png'); b.close()
    # 2) گوشی کوچک
    b, ctx, page, st = start(p, 360, 640); quick_flow(page, st, 'small-360x640')
    ov = page.evaluate("document.documentElement.scrollWidth > window.innerWidth"); check('small: no horizontal overflow', not ov)
    page.screenshot(path=SH + 'x2_small.png'); b.close()
    # 3) صفحهٔ خطا: app.js خراب
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 393, 'height': 851}, user_agent=H.UA)
    def handle(route):
        url = route.request.url
        if url.endswith('/app.js'): return route.fulfill(status=200, body='throw new Error("خرابی عمدی game.js");', headers={'Content-Type': 'application/javascript'})
        path = url[len(ORIGIN):].split('?')[0] or '/index.html'
        if path == '/': path = '/index.html'
        fp = os.path.join(H.ROOT, path.lstrip('/'))
        route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': H.MIME.get(os.path.splitext(fp)[1], 'text/plain')}) if os.path.isfile(fp) else route.fulfill(status=404, body='')
    ctx.route('**/*', handle); pg = ctx.new_page(); pg.goto(ORIGIN + '/index.html'); pg.wait_for_timeout(800)
    txt = pg.inner_text('#boot') if pg.query_selector('#boot') else ''
    check('error page shows stage/error/Chrome/screen', 'خرابی عمدی' in txt and 'Chrome/WebView' in txt and 'مرحله' in txt and 'صفحه' in txt, txt.replace('\n', ' | ')[:160])
    pg.screenshot(path=SH + 'x3_error_page.png'); b.close()
    # 4) میلادی + ارقام انگلیسی
    b, ctx, page, st = start(p, 393, 851)
    page.goto(ORIGIN + '/index.html'); page.wait_for_timeout(800); page.get_by_text('رد کردن', exact=True).first.click(); page.wait_for_timeout(300)
    page.get_by_text('بیشتر', exact=True).first.click(); page.get_by_text('تنظیمات', exact=True).first.click(); page.wait_for_timeout(300)
    page.get_by_text('123 انگلیسی').click(); page.get_by_text('میلادی', exact=True).click(); page.wait_for_timeout(300)
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(300)
    page.get_by_text('خانه', exact=True).first.click(); page.wait_for_timeout(300)
    t = page.inner_text('.top'); check('gregorian + english digits in header', '2026' in t and 'نوامبر' in t, t.replace('\n', ' | '))
    check('no JS errors (gregorian)', st['errors'] == [], str(st['errors'])); page.screenshot(path=SH + 'x4_gregorian.png'); b.close()
print('\nFAILED:' if fails else '\nALL PASSED', fails); sys.exit(1 if fails else 0)
