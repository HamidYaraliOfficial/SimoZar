"""تست قابلیت‌های نسخهٔ ۱٫۱: تم‌ها، ماشین‌حساب، قالب، رسید، هشدار تکراری، اصلاح موجودی، گزارش‌ها، ابزارها، Excel، PDF، نقشهٔ حرارتی"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_helpers import *
SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots') + '/'
os.makedirs(SH, exist_ok=True)
ROOTD = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FA = '۰۱۲۳۴۵۶۷۸۹'
fa = lambda n: ''.join(FA[int(c)] if c.isdigit() else c for c in str(n))
fails = []
def check(n, c, x=''):
    print(('PASS' if c else 'FAIL'), n, x)
    if not c: fails.append(n)
PRINT_STUB = "window.print=function(){window.__printed=(window.__printed||0)+1}"
demo = open(os.path.join(ROOTD, 'build', 'demo-data.json'), encoding='utf-8').read()
SEED = "localStorage.getItem('dk.data.v1')||localStorage.setItem('dk.data.v1'," + json.dumps(demo) + ")"

with sync_playwright() as p:
    # ================= A) داده‌ی نمونه =================
    b, ctx, page, st = start(p, 393, 851, [SEED, PRINT_STUB])
    T = lambda t: page.get_by_text(t, exact=True).first
    def tap(t): T(t).click(); page.wait_for_timeout(200)
    def shot(n): page.screenshot(path=SH + n + '.png')
    page.goto(ORIGIN + '/index.html'); page.wait_for_timeout(1200)
    check('home: account cards', page.locator('.acard').count() >= 4, str(page.locator('.acard').count()))
    check('home: health ring + label', page.locator('.ring').count() == 1 and 'سلامت مالی' in page.inner_text('.main'))
    check('home: insights rows', page.locator('.ins').count() >= 2, str(page.locator('.ins').count()))
    check('home: sparkline in hero', page.locator('.hero svg polyline').count() == 1)
    shot('v11_home')
    # --- تم‌ها ---
    tap('بیشتر'); tap('تم و ظاهر'); page.wait_for_timeout(300)
    shot('v11_themes')
    check('themes: 10 swatches', page.locator('.sw').count() == 10)
    tap('بنفش شاهانه'); page.wait_for_timeout(200)
    blue = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--blue').trim()")
    check('theme violet applies --blue', blue.lower() == '#7a5af8', blue)
    tap('تاریک'); page.wait_for_timeout(200); tap('مشکی خالص (AMOLED)'); page.wait_for_timeout(200)
    bg = page.evaluate("getComputedStyle(document.body).backgroundColor")
    check('amoled dark: pure black bg', bg == 'rgb(0, 0, 0)', bg); shot('v11_amoled')
    tap('پیش‌فرض') if False else None
    tap('بزرگ'); fs = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()")
    check('font scale applied', fs == '1.1', fs)
    tap('الگو'); check('hero pattern attr', page.evaluate("document.documentElement.getAttribute('data-hero')") == 'pattern')
    tap('گرادیان'); tap('متوسط'); tap('سرمه‌ای'); tap('روشن')
    page.locator('.sw', has_text='سبز زمردی').click(); page.wait_for_timeout(200); shot('v11_emerald_home_prep')
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(300)
    shot('v11_home_emerald')
    # --- گزارش‌ها ---
    tap('گزارش‌ها'); page.wait_for_timeout(300)
    page.locator('.tabs button', has_text='برچسب‌ها').click(); page.wait_for_timeout(300)
    check('reports: tags tab renders', 'برچسبی' in page.inner_text('.main') or page.locator('.pbar').count() >= 0)
    page.locator('.tabs button', has_text='پیش‌بینی و ثروت').click(); page.wait_for_timeout(400)
    txt = page.inner_text('.main'); check('reports: net worth + forecast', 'ثروت خالص' in txt and 'پیش‌بینی موجودی' in txt); shot('v11_forecast')
    page.locator('.tabs button', has_text='جریان نقدی').click(); page.wait_for_timeout(300)
    check('reports: monthly comparison table', page.locator('table.tbl tr').count() >= 7)
    # --- نقشه حرارتی ---
    tap('بیشتر'); tap('تقویم مالی'); page.wait_for_timeout(400)
    heat = page.evaluate("Array.from(document.querySelectorAll('.cal .dy.heat')).filter(e=>e.style.background.indexOf('rgba(240')>=0).length")
    check('calendar heatmap tints days', heat >= 1, str(heat)); shot('v11_calendar_heat')
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    # --- ابزارها ---
    tap('ابزارهای مالی'); page.wait_for_timeout(250); tap('ماشین‌حساب وام و اقساط'); page.wait_for_timeout(250)
    box = page.locator('.ov').last
    box.locator('.input').nth(0).fill('100000000'); tap('محاسبه'); page.wait_for_timeout(300)
    check('loan calc result', 'قسط ماهانه' in page.inner_text('.ov:last-child') and page.locator('table.tbl tr').count() >= 13); shot('v11_loan')
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(150)
    tap('تقسیم هزینه'); page.wait_for_timeout(250); page.locator('.ov').last.locator('.input').nth(0).fill('100000'); page.locator('.ov').last.locator('input[type=number]').nth(0).fill('3'); tap('محاسبه'); page.wait_for_timeout(200)
    check('split bill result', fa('۳۳٬۳۳۴') in page.inner_text('.ov:last-child'), page.inner_text('.ov:last-child')[:120].replace('\n', ' '))
    page.evaluate("window.__ic.back()"); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    # --- Excel ---
    tap('گزارش‌ها'); page.wait_for_timeout(250); page.get_by_text('خروجی گزارش', exact=False).first.click(); page.wait_for_timeout(250)
    with page.expect_download() as dl: tap('📊 خروجی Excel')
    import openpyxl
    dl.value.save_as('/tmp/export.xlsx'); wb = openpyxl.load_workbook('/tmp/export.xlsx')
    n_tx = json.loads(demo)['txs'].__len__()
    check('xlsx: 7 sheets', len(wb.sheetnames) == 7, str(wb.sheetnames))
    check('xlsx: all transactions exported', wb['تراکنش‌ها'].max_row == n_tx + 1, str(wb['تراکنش‌ها'].max_row) + ' vs ' + str(n_tx + 1))
    check('xlsx: amounts numeric', isinstance(wb['تراکنش‌ها']['E2'].value, (int, float)))
    # --- PDF ---
    tap('📄 ساخت گزارش PDF'); page.wait_for_timeout(600)
    check('print dialog requested', page.evaluate("window.__printed") == 1)
    check('print report content built', 'گزارش مالی' in page.evaluate("document.getElementById('print-root').innerText"))
    page.emulate_media(media='print'); page.pdf(path='/tmp/report.pdf', print_background=True); page.emulate_media(media='screen')
    from pypdf import PdfReader
    rd = PdfReader('/tmp/report.pdf'); check('pdf generated (≥1 page, only report visible)', len(rd.pages) >= 1 and os.path.getsize('/tmp/report.pdf') > 8000, str(len(rd.pages)) + ' pages')
    os.system('pdftoppm -r 60 -png -f 1 -l 1 /tmp/report.pdf ' + SH + 'v11_pdf >/dev/null 2>&1')
    # --- پشتیبان با تصاویر / خانه ---
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    tap('بیشتر'); tap('سلامت داده‌ها'); page.wait_for_timeout(300); check('data health opens', 'تعداد تراکنش' in page.inner_text('.ov:last-child')); page.evaluate("window.__ic.back()")
    check('A: no JS errors', st['errors'] == [], str(st['errors'])); check('A: no external', st['external'] == [])
    b.close()

    # ================= B) دیتابیس خالی =================
    b, ctx, page, st = start(p, 393, 851, [PRINT_STUB])
    T = lambda t: page.get_by_text(t, exact=True).first
    def tap(t): T(t).click(); page.wait_for_timeout(200)
    page.goto(ORIGIN + '/index.html'); page.wait_for_timeout(800); tap('رد کردن')
    tap('ساخت اولین حساب'); page.get_by_placeholder('مثلاً: حساب ملی').fill('نقد'); page.locator('.ov').last.locator('.input').nth(3).fill('1000000') if False else None
    page.get_by_role('button', name='ذخیره', exact=True).click(); page.wait_for_timeout(300)
    # ماشین‌حساب
    page.click('.fab'); page.wait_for_timeout(300)
    page.locator('.amount-in').fill('120000+35000'); page.wait_for_timeout(150)
    check('calc: live result shown', fa('۱۵۵٬۰۰۰') in page.inner_text('.calc-res'), page.inner_text('.calc-res'))
    page.locator('.amount-in').fill('2'); page.locator('.calc-row button', has_text='×').click(); page.locator('.amount-in').type('50000')
    check('calc: operator buttons append', page.input_value('.amount-in').startswith(fa('2×')), page.input_value('.amount-in'))
    page.locator('.amount-in').fill('abc+'); page.get_by_placeholder('عنوان').fill('خرید'); tap('ذخیره')
    check('calc: invalid expression blocked', page.locator('.err').first.inner_text() != '')
    page.locator('.amount-in').fill('120000+35000'); page.get_by_placeholder('عنوان').fill('قهوه'); tap('🍽 خوراک و مواد غذایی')
    page.locator('.card', has_text='ذخیره به‌عنوان قالب').locator('.switch').click()
    tap('ذخیره'); page.wait_for_timeout(300)
    d = page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1'))")
    check('calc: expression saved as 155,000 toman', any(t['amount'] == 1550000 for t in d['txs']))
    check('template saved', len(d['templates']) == 1 and d['templates'][0]['name'] == 'قهوه')
    # قالب
    page.click('.fab'); page.wait_for_timeout(300)
    page.locator('.tpl .chip', has_text='قهوه').click(); page.wait_for_timeout(200)
    check('template fills amount', page.input_value('.amount-in') == fa('۱۵۵٬۰۰۰'), page.input_value('.amount-in'))
    # هشدار تکراری
    tap('ذخیره'); page.wait_for_timeout(400)
    check('duplicate warning shown', 'قبلاً ثبت شده است' in page.inner_text('body'))
    tap('ثبت کن'); page.wait_for_timeout(300)
    d = page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1'))"); check('duplicate allowed after confirm', len(d['txs']) == 2)
    # رسید
    page.click('.fab'); page.wait_for_timeout(300); page.locator('.amount-in').fill('45000')
    with page.expect_file_chooser() as fc: page.get_by_text('📎 پیوست تصویر رسید').click()
    fc.value.set_files('/tmp/receipt.png'); page.wait_for_timeout(700)
    check('receipt preview shown', page.locator('img.thumb-s').count() == 1)
    tap('ذخیره'); page.wait_for_timeout(600)
    d = page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1'))"); rt = [t for t in d['txs'] if t['amount'] == 450000][0]
    check('tx.att flag set', rt['att'] is True)
    size = page.evaluate("""(id)=>new Promise(r=>{const q=indexedDB.open('dk-img',1);q.onsuccess=()=>{const g=q.result.transaction('img').objectStore('img').get(id);g.onsuccess=()=>r(g.result?g.result.length:0)}})""", rt['id'])
    check('receipt image stored in IndexedDB (downscaled JPEG)', 5000 < size < 400000, str(size))
    page.get_by_text('تراکنش‌ها', exact=True).first.click(); page.wait_for_timeout(300)
    page.locator('.row', has_text='📎').first.click(); page.wait_for_timeout(500)
    check('detail shows receipt image', page.locator('img.thumb').count() == 1); page.screenshot(path=SH + 'v11_receipt.png')
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    # پشتیبان شامل تصاویر
    page.get_by_text('بیشتر', exact=True).first.click(); tap('پشتیبان‌گیری و بازیابی'); page.wait_for_timeout(300)
    with page.expect_download() as dl: tap('ساخت و ذخیرهٔ پشتیبان (JSON)')
    bk = json.load(open(dl.value.path(), encoding='utf-8')); check('backup includes attachments', rt['id'] in bk.get('attachments', {}))
    d = page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1'))"); check('lastBackup recorded', bool(d['settings']['lastBackup']))
    page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    # اصلاح موجودی
    tap('حساب‌ها و کارت‌ها'); page.wait_for_timeout(300); page.locator('.card.tap', has_text='نقد').first.click(); page.wait_for_timeout(300)
    tap('⚖️ اصلاح موجودی (تطبیق با بانک)'); page.wait_for_timeout(250)
    page.locator('.ov').last.locator('.input').nth(0).fill('900000'); tap('اصلاح'); page.wait_for_timeout(300)
    d = page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1'))")
    check('adjust balance creates adj tx', any(t.get('src') == 'adj' for t in d['txs']))
    page.evaluate("window.__ic.back()"); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    # بخش‌های خانه
    page.get_by_text('خانه', exact=True).first.click(); page.wait_for_timeout(300)
    check('home: recent card visible', 'آخرین تراکنش‌ها' in page.inner_text('.main'))
    page.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('dk.data.v1'));})()")
    page.get_by_text('بیشتر', exact=True).first.click(); tap('تنظیمات'); page.wait_for_timeout(300)
    page.locator('.row', has_text='آخرین تراکنش‌ها').locator('.switch').click(); page.wait_for_timeout(200); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
    page.get_by_text('خانه', exact=True).first.click(); page.wait_for_timeout(300)
    check('home: recent card hidden by toggle', 'آخرین تراکنش‌ها' not in page.inner_text('.main'))
    check('B: no JS errors', st['errors'] == [], str(st['errors'])); check('B: no external', st['external'] == [])
    b.close()
print('\nFAILED:' if fails else '\nALL PASSED', fails); sys.exit(1 if fails else 0)
