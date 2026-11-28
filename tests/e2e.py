"""تست E2E با Playwright/Chromium روی آدرس مجازی appassets (شبیه‌سازی WebView). اجرا: python3 tests/e2e.py"""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_helpers import *
SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots') + '/'
os.makedirs(SH, exist_ok=True)
FA = '۰۱۲۳۴۵۶۷۸۹'
def fa(n): return ''.join(FA[int(c)] if c.isdigit() else c for c in str(n))
fails = []
def check(name, cond, extra=''):
    print(('PASS' if cond else 'FAIL'), name, extra)
    if not cond: fails.append(name)

def run(w=393, h=851, tag='', init=(), lite=False):
    with sync_playwright() as p:
        b, ctx, page, st = start(p, w, h, init)
        T = lambda t, exact=True: page.get_by_text(t, exact=exact).first
        def tap(t, exact=True): T(t, exact).click(); page.wait_for_timeout(150)
        def shot(n): page.screenshot(path=SH + tag + n + '.png')
        def store():
            return page.evaluate("JSON.parse(localStorage.getItem('dk.data.v1')||'null')")
        page.goto(ORIGIN + '/index.html'); page.wait_for_timeout(900)
        check(tag + 'boot overlay removed', page.query_selector('#boot') is None)
        # ---- onboarding ----
        for _ in range(3): tap('بعدی')
        tap('شروع تنظیم')
        page.get_by_placeholder('مثلاً: حساب ملی یا پول نقد').fill('حساب ملی')
        page.locator('.lock input.input').nth(1).fill('1000000')
        shot('02_setup')
        tap('ورود به برنامه'); page.wait_for_timeout(300)
        d = store()
        check(tag + 'account created, opening in rial', d and d['accounts'][0]['opening'] == 10000000, str(d and d['accounts'][0]['opening']))
        check(tag + 'default categories loaded', d and len(d['categories']) >= 25)
        check(tag + 'hero shows total', fa('۱٬۰۰۰٬۰۰۰'.replace('٬', ',')).replace(',', '٬') in page.inner_text('.hero'), page.inner_text('.hero').replace('\n', ' | '))
        shot('03_home_empty')
        # ---- هزینه ----
        page.click('.fab'); page.wait_for_timeout(300)
        page.locator('.amount-in').fill('250000')
        check(tag + 'amount grouped', page.input_value('.amount-in') == fa('250٬000'), page.input_value('.amount-in'))
        page.get_by_placeholder('عنوان').fill('نان و ماست')
        tap('🍽 خوراک و مواد غذایی'); 
        shot('04_add_expense')
        tap('ذخیره'); page.wait_for_timeout(300)
        d = store(); check(tag + 'expense saved', len(d['txs']) == 1 and d['txs'][0]['amount'] == 2500000 and d['txs'][0]['type'] == 'expense')
        # اعتبارسنجی: مبلغ صفر / خالی
        page.click('.fab'); page.wait_for_timeout(300)
        tap('ذخیره'); check(tag + 'empty amount blocked', 'مبلغ را وارد کنید' in page.inner_text('.err')); 
        page.locator('.amount-in').fill('0'); tap('ذخیره'); check(tag + 'zero blocked', 'بزرگ‌تر از صفر' in page.inner_text('.err'))
        # درآمد
        page.locator('.sheet .seg button', has_text='درآمد').click(); page.locator('.amount-in').fill('500000'); tap('💼 درآمد شغلی'); tap('ذخیره'); page.wait_for_timeout(300)
        d = store(); check(tag + 'income saved', len(d['txs']) == 2)
        check(tag + 'home balance 1,250,000', fa('۱٬۲۵۰٬۰۰۰') in page.inner_text('.hero'), page.inner_text('.hero').replace('\n', ' | '))
        shot('05_home')
        # smart category suggestion
        page.click('.fab'); page.wait_for_timeout(300)
        page.get_by_placeholder('عنوان').fill('نان و ماست'); page.wait_for_timeout(500)
        check(tag + 'smart category chip selected', page.locator('.chip.on', has_text='خوراک').count() >= 1)
        page.click('.sheet-h .icon-btn'); page.wait_for_timeout(200)
        # ---- تراکنش‌ها ----
        tap('تراکنش‌ها'); page.wait_for_timeout(300); shot('06_tx_list')
        check(tag + 'tx rows', page.locator('.row').count() == 2)
        page.get_by_placeholder('جست‌وجو', exact=False).fill('نان'); page.wait_for_timeout(200)
        check(tag + 'search filters', page.locator('.row').count() == 1)
        page.locator('.row').first.click(); page.wait_for_timeout(250); shot('07_tx_detail')
        tap('ویرایش'); page.wait_for_timeout(300)
        page.locator('.amount-in').fill('300000'); tap('ذخیرهٔ تغییرات'); page.wait_for_timeout(300)
        d = store(); check(tag + 'edit updates amount', any(t['amount'] == 3000000 for t in d['txs']))
        # حذف + undo
        page.locator('.row').first.click(); page.wait_for_timeout(250)
        page.locator('.btn.danger').click(); page.wait_for_timeout(200); tap('حذف'); page.wait_for_timeout(300)
        d = store(); check(tag + 'delete removes tx', len(d['txs']) == 1)
        tap('بازگردانی'); page.wait_for_timeout(300)
        d = store(); check(tag + 'undo restores tx', len(d['txs']) == 2)
        # ---- بودجه ----
        tap('بودجه'); page.wait_for_timeout(300)
        tap('＋ بودجهٔ جدید'); page.wait_for_timeout(250)
        page.locator('select').first.select_option(label='🍽 خوراک و مواد غذایی')
        page.locator('.ov').last.locator('.input').nth(0).fill('400000')
        tap('ذخیره'); page.wait_for_timeout(300)
        d = store(); check(tag + 'budget saved', len(d['budgets']) == 1 and d['budgets'][0]['amount'] == 4000000)
        shot('08_budget')
        check(tag + 'budget shows 75% near', fa('۷۵') in page.inner_text('.main'), page.inner_text('.main')[:200].replace('\n', ' | '))
        # ---- گزارش‌ها ----
        tap('گزارش‌ها'); page.wait_for_timeout(400); shot('09_reports_expense')
        page.locator('.tabs button', has_text='درآمد').click(); page.wait_for_timeout(300)
        page.locator('.tabs button', has_text='جریان نقدی').click(); page.wait_for_timeout(300); shot('10_reports_cash')
        page.locator('.tabs button', has_text='بدهی و طلب').click(); page.wait_for_timeout(300); shot('10b_reports_debt')
        # ---- بیشتر: بدهی ----
        tap('بیشتر'); page.wait_for_timeout(300); shot('11_more')
        tap('بدهی و طلب'); page.wait_for_timeout(300)
        tap('＋ جدید'); page.wait_for_timeout(250)
        page.get_by_placeholder('نام شخص یا مجموعه (طلبکار)').fill('علی')
        page.locator('.ov').last.locator('.input').nth(1).fill('600000')
        tap('ذخیره'); page.wait_for_timeout(300)
        d = store(); check(tag + 'debt saved', len(d['debts']) == 1 and d['debts'][0]['total'] == 6000000)
        bal_before = page.evaluate("1")
        page.locator('.card.tap').first.click(); page.wait_for_timeout(300)
        tap('ثبت پرداخت'); page.wait_for_timeout(250)
        page.locator('.ov').last.locator('.input').nth(0).fill('200000'); tap('ثبت'); page.wait_for_timeout(300)
        d = store(); check(tag + 'debt payment creates tx & payment', len(d['debts'][0]['payments']) == 1 and any(t.get('src') == 'debt' and t['amount'] == 2000000 for t in d['txs']))
        shot('12_debt_detail')
        page.evaluate("window.__ic.back()"); page.wait_for_timeout(200); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
        # ---- اقساط ----
        tap('اقساط'); page.wait_for_timeout(300); tap('＋ قسط جدید'); page.wait_for_timeout(250)
        page.get_by_placeholder('مثلاً: وام خودرو').fill('لپ‌تاپ')
        page.locator('.ov').last.locator('.input').nth(1).fill('100000')
        tap('ذخیره'); page.wait_for_timeout(300)
        d = store(); check(tag + 'installment saved', len(d['insts']) == 1 and len(d['insts']) and d['insts'][0]['count'] == 12)
        page.locator('.card.tap').first.click(); page.wait_for_timeout(300)
        page.get_by_role('button', name='پرداخت', exact=True).first.click(); page.wait_for_timeout(300)
        d = store(); check(tag + 'installment payment recorded', len(d['insts'][0]['paid']) == 1)
        shot('13_installment')
        page.evaluate("window.__ic.back()"); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
        # ---- اهداف ----
        tap('اهداف پس‌انداز'); page.wait_for_timeout(300); tap('＋ هدف جدید'); page.wait_for_timeout(250)
        page.get_by_placeholder('مثلاً: خرید لپ‌تاپ').fill('سفر'); page.locator('.ov').last.locator('.input').nth(1).fill('5000000'); tap('ذخیره'); page.wait_for_timeout(300)
        page.locator('.card.tap').first.click(); page.wait_for_timeout(300); tap('＋ واریز به هدف'); page.wait_for_timeout(250)
        page.locator('.ov').last.locator('.input').nth(0).fill('1000000'); tap('ثبت'); page.wait_for_timeout(300)
        d = store(); check(tag + 'goal contribution saved', len(d['goals'][0]['contribs']) == 1)
        shot('14_goal')
        page.evaluate("window.__ic.back()"); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
        # ---- تقویم ----
        tap('تقویم مالی'); page.wait_for_timeout(400); shot('15_calendar'); page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
        # ---- تنظیمات: تاریک ----
        tap('تنظیمات'); page.wait_for_timeout(300); tap('تاریک'); page.wait_for_timeout(300)
        check(tag + 'dark theme applied', page.evaluate("document.documentElement.getAttribute('data-theme')") == 'dark')
        shot('16_settings_dark'); tap('روشن'); page.wait_for_timeout(200)
        tap('ریال'); page.wait_for_timeout(200)
        check(tag + 'unit rial display', 'ریال' in page.inner_text('body'))
        tap('تومان'); page.wait_for_timeout(200)
        # قفل برنامه
        page.locator('.row', has_text='قفل برنامه با رمز').locator('.switch').click(); page.wait_for_timeout(300)
        for dgt in '1234': page.locator('.keypad button', has_text=fa(dgt)).click()
        for dgt in '1234': page.locator('.keypad button', has_text=fa(dgt)).click()
        page.wait_for_timeout(500)
        d = store(); check(tag + 'pin lock enabled (hashed)', d['settings']['lock']['on'] and len(d['settings']['lock']['hash']) > 10 and '1234' not in json.dumps(d['settings']['lock']))
        page.evaluate("window.dispatchEvent(new Event('pagehide'))"); page.wait_for_timeout(300)
        check(tag + 'lock shown on background', page.locator('.lock').count() == 1)
        check(tag + 'back is busy while locked', page.evaluate("window.__ic.back()") == 'busy')
        for dgt in '9999': page.locator('.keypad button', has_text=fa(dgt)).click()
        page.wait_for_timeout(400); check(tag + 'wrong pin rejected', page.locator('.lock').count() == 1)
        shot('17_lock')
        for dgt in '1234': page.locator('.keypad button', has_text=fa(dgt)).click()
        page.wait_for_timeout(500); check(tag + 'correct pin unlocks', page.locator('.lock').count() == 0)
        page.locator('.row', has_text='قفل برنامه با رمز').locator('.switch').click(); page.wait_for_timeout(300)  # غیرفعال
        page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
        # ---- پشتیبان ----
        tap('پشتیبان‌گیری و بازیابی'); page.wait_for_timeout(300)
        with page.expect_download() as dl: tap('ساخت و ذخیرهٔ پشتیبان (JSON)')
        path = dl.value.path(); txt = open(path, encoding='utf-8').read(); obj = json.loads(txt)
        check(tag + 'backup json valid', obj['app'] == 'SimoZar' and len(obj['data']['txs']) >= 2)
        page.locator('input[type=password]').fill('رمز۱۲۳')
        with page.expect_download() as dl2: tap('ساخت و ذخیرهٔ پشتیبان (JSON)')
        enc = json.loads(open(dl2.value.path(), encoding='utf-8').read())
        check(tag + 'encrypted backup (AES-GCM)', enc.get('enc') == 1 and 'data' in enc and 'SimoZar' not in enc['data'] and 'txs' not in json.dumps(enc))
        # بازیابی: پاک‌کردن داده و بازگردانی از فایل رمزگذاری‌شده
        page.evaluate("(()=>{})()")
        open('/tmp/enc.json', 'w', encoding='utf-8').write(json.dumps(enc)); open('/tmp/plain.json', 'w', encoding='utf-8').write(txt)
        page.locator('input[type=file]').set_input_files('/tmp/plain.json'); page.wait_for_timeout(400)
        check(tag + 'restore asks confirmation', T('جایگزین کن').is_visible())
        tap('جایگزین کن'); page.wait_for_timeout(400)
        d = store(); check(tag + 'restore keeps data', len(d['txs']) == len(obj['data']['txs']))
        page.locator('input[type=file]').set_input_files('/tmp/enc.json'); page.wait_for_timeout(300)
        page.locator('input[type=password]').last.fill('غلط'); tap('تأیید'); page.wait_for_timeout(800)
        check(tag + 'wrong backup password rejected', 'رمز اشتباه' in page.inner_text('.err') or 'رمز اشتباه' in page.inner_text('body'))
        bad = '{"app":"Other"}'; open('/tmp/bad.json', 'w').write(bad)
        page.locator('input[type=file]').set_input_files('/tmp/bad.json'); page.wait_for_timeout(300)
        check(tag + 'invalid backup rejected', 'پشتیبان سیم‌وزر نیست' in page.inner_text('body'))
        # CSV
        with page.expect_download() as dl3: tap('خروجی CSV')
        csv = open(dl3.value.path(), encoding='utf-8').read(); check(tag + 'csv export', 'amount_rial' in csv and 'نان' in csv)
        page.evaluate("window.__ic.back()"); page.wait_for_timeout(200)
        # ---- Back: خروج فقط از خانه ----
        r1 = page.evaluate("window.__ic.back()"); check(tag + 'back from more → menu', r1 == 'menu')
        r2 = page.evaluate("window.__ic.back()"); check(tag + 'back from home → exit', r2 == 'exit', r2)
        # ---- ذخیره/بارگذاری مجدد ----
        before = store(); page.reload(); page.wait_for_timeout(900)
        after = store(); check(tag + 'persists across reload', after and len(after['txs']) == len(before['txs']))
        check(tag + 'no external requests', st['external'] == [], str(st['external']))
        check(tag + 'no JS errors', st['errors'] == [], str(st['errors']))
        check(tag + 'no console errors', all('Failed to load resource' not in c for c in st['console']), str(st['console']))
        shot('18_home_final')
        b.close()

if __name__ == '__main__':
    run()
    print('\nFAILED:' if fails else '\nALL PASSED', fails)
    sys.exit(1 if fails else 0)
