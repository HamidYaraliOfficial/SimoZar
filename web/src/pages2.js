import { S, dg, num, money, amt, unit, dateStr, dateShort, dayName, rel, PERIODS, BUDGET_PERIODS, pctStr, cmp } from './ctx.js';
import { h, icon, openSheet, liveSheet, toast, confirmBox, field, chips, seg, select, amountInput, dateField, emptyState, clear } from './ui.js';
import * as J from './jalali.js';
import { barChart, lineChart, donut, progress } from './charts.js';
import { RANGES, rangeOf, prevRange, flowBuckets, balanceTrend, catColor, txVisual, txTitle } from './lib.js';
import { txRow, openAddTx } from './pages1.js';
import { isOp } from './store.js';
import { openExport } from './pages5.js';
import { accentColor } from './lib.js';

// ===================== بودجه =====================
export function budgetPage() {
  const root = h('div', { class: 'vstack', style: '--g:12px' });
  const list = S.d.budgets;
  const sts = list.map(b => ({ b, st: S.budgetStatus(b) }));
  const mainB = sts.filter(x => x.b.period === 'month');
  const tot = mainB.reduce((a, x) => ({ cap: a.cap + x.b.amount, spent: a.spent + x.st.spent }), { cap: 0, spent: 0 });
  if (mainB.length) {
    const pct = tot.cap ? tot.spent / tot.cap * 100 : 0, lv = pct >= 100 ? 'over' : pct >= 80 ? 'near' : '';
    root.appendChild(h('div', { class: 'hero' }, h('div', { class: 'lab' }, 'مانده بودجه‌های ماهانه'), h('div', { class: 'big num' }, money(tot.cap - tot.spent)),
      h('div', { class: 'lab', style: { margin: '8px 0 10px' } }, 'مصرف‌شده ' + money(tot.spent) + ' از ' + money(tot.cap) + ' (' + pctStr(pct) + ')'),
      h('div', { class: 'pbar ' + lv, style: { background: 'rgba(255,255,255,.25)', position: 'relative', zIndex: 1 } }, h('i', { style: { width: Math.min(100, pct) + '%', background: '#fff' } }))));
  }
  root.appendChild(h('div', { class: 'hstack' }, h('button', { class: 'btn grow', onclick: () => openBudgetForm() }, '＋ بودجهٔ جدید'),
    S.d.budgets.some(b => b.period === 'custom' && b.to < J.today()) ? h('button', { class: 'btn ghost', onclick: () => { const n = S.copyLastMonthBudgets(); toast(n ? dg(n) + ' بودجه به ماه جاری کپی شد' : 'موردی برای کپی نبود'); } }, 'کپی بودجه ماه قبل') : null));
  const over = sts.filter(x => x.st.level === 'over');
  if (over.length) root.appendChild(h('div', { class: 'card', style: { borderColor: 'var(--bad)' } }, h('h3', { class: 'bad' }, 'عبور از سقف بودجه'), over.map(x => h('div', { class: 'kv' }, h('span', null, (x.b.cat ? S.catName(x.b.cat) : 'کل هزینه‌ها') + ' (' + BUDGET_PERIODS[x.b.period] + ')'), h('span', { class: 'bad bold num' }, money(-x.st.left))))));
  if (!list.length) root.appendChild(h('div', { class: 'card' }, emptyState('🎯', 'هنوز بودجه‌ای تعریف نشده', 'برای هر دستهٔ هزینه یک سقف ماهانه، هفتگی یا سالانه تعیین کنید.')));
  sts.forEach(x => {
    const b = x.b, st = x.st, c = b.cat ? S.cat(b.cat) : null;
    root.appendChild(h('div', { class: 'card tap', onclick: () => openBudgetForm(b) },
      h('div', { class: 'hstack' }, h('div', { class: 'ci', style: { width: '40px', height: '40px', borderRadius: '13px', background: 'var(--chip)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '19px', marginLeft: '12px' } }, c ? c.icon : '🎯'),
        h('div', { class: 'grow' }, h('div', { class: 'bold' }, c ? c.name : 'کل هزینه‌ها'), h('div', { class: 'small muted' }, BUDGET_PERIODS[b.period] + (b.period === 'custom' ? ' • ' + dateShort(b.from) + ' تا ' + dateShort(b.to) : ''))),
        h('span', { class: 'badge ' + (st.level === 'over' ? 'bad' : st.level === 'near' ? 'warn' : 'ok') }, st.level === 'over' ? 'عبور از سقف' : st.level === 'near' ? 'نزدیک سقف' : 'عادی')),
      h('div', { style: { margin: '12px 0 8px' } }, progress(st.pct, st.level)),
      h('div', { class: 'hstack small', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted num' }, 'مصرف: ' + money(st.spent) + ' (' + pctStr(st.pct) + ')'), h('span', { class: 'num ' + (st.left < 0 ? 'bad' : '') }, (st.left < 0 ? 'بیش از سقف: ' : 'مانده: ') + money(Math.abs(st.left))))));
  });
  return root;
}
function openBudgetForm(b) {
  const st = { cat: b ? b.cat || '' : '', period: b ? b.period : 'month', from: b ? b.from : '', to: b ? b.to : '' };
  openSheet(b ? 'ویرایش بودجه' : 'بودجهٔ جدید', close => {
    const cats = [{ v: '', l: 'کل هزینه‌ها' }].concat(S.d.categories.filter(c => c.kind === 'expense' && !c.archived).map(c => ({ v: c.id, l: c.icon + ' ' + c.name })));
    const am = amountInput(b ? b.amount : null), warn = h('input', { class: 'input', type: 'number', min: 1, max: 100, value: b ? b.warn : S.s.budgetWarn, style: 'direction:ltr;text-align:center' });
    const rng = h('div'); const dr = () => { clear(rng); if (st.period === 'custom') { const f = dateField(st.from || J.today(), v => (st.from = v)), t = dateField(st.to || J.addDays(J.today(), 30), v => (st.to = v)); if (!st.from) st.from = f.get(); if (!st.to) st.to = t.get(); rng.appendChild(h('div', { class: 'grid2' }, field('از', f), field('تا', t))); } };
    dr(); const err = h('div', { class: 'err' });
    return h('div', null,
      field('دسته‌بندی', select(cats, st.cat, v => (st.cat = v))),
      field('دوره', chips(Object.keys(BUDGET_PERIODS).map(k => ({ v: k, l: BUDGET_PERIODS[k] })), st.period, v => { st.period = v; dr(); })), rng,
      field('سقف بودجه (' + unit().label + ')', am), field('هشدار نزدیک‌شدن به سقف (درصد)', warn), err,
      h('div', { class: 'hstack' },
        h('button', { class: 'btn grow', onclick: () => { try {
          const a = am.get(); if (a === null) throw new Error('سقف بودجه را وارد کنید.');
          const w = Math.max(1, Math.min(100, Math.round(Number(warn.value) || 80)));
          if (b) { if (a <= 0) throw new Error('سقف بودجه باید بزرگ‌تر از صفر باشد.'); Object.assign(b, { cat: st.cat || null, amount: a, period: st.period, warn: w, from: st.from, to: st.to }); S.commit(); }
          else S.addBudget({ cat: st.cat || null, amount: a, period: st.period, warn: w, from: st.from, to: st.to });
          close(); toast('بودجه ذخیره شد'); } catch (e) { err.textContent = e.message; } } }, 'ذخیره'),
        b ? h('button', { class: 'btn danger', onclick: async () => { if (!await confirmBox('این بودجه حذف شود؟', 'حذف', true)) return; close(); const snap = S.snapshot(); S.d.budgets = S.d.budgets.filter(x => x.id !== b.id); S.commit(); toast('بودجه حذف شد', () => S.restore(snap)); } }, icon('trash')) : null));
  });
}

// ===================== گزارش‌ها =====================
const R = { tab: 'expense', range: 'month', acc: '', cat: '' };
function sumQ(q) { let s = 0; S.query(q).forEach(t => { if (isOp(t)) s += t.amount; }); return s; }
const delta = (cur, prev) => (prev > 0 ? ((cur - prev) / prev * 100) : null);
export function reportsPage() {
  const root = h('div', { class: 'vstack', style: '--g:12px' }), body = h('div', { class: 'vstack', style: '--g:12px' });
  const tabs = h('div', { class: 'tabs' });
  const T = [['expense', 'هزینه'], ['income', 'درآمد'], ['cash', 'جریان نقدی'], ['debt', 'بدهی و طلب'], ['tags', 'برچسب‌ها'], ['fc', 'پیش‌بینی و ثروت']];
  const dt = () => { clear(tabs); T.forEach(x => tabs.appendChild(h('button', { class: R.tab === x[0] ? 'on' : '', onclick: () => { R.tab = x[0]; dt(); draw(); } }, x[1]))); }; dt();
  const accSel = select([{ v: '', l: 'همه حساب‌ها' }].concat(S.d.accounts.map(a => ({ v: a.id, l: a.name }))), R.acc, v => { R.acc = v; draw(); });
  const catSel = select([{ v: '', l: 'همه دسته‌ها' }].concat(S.d.categories.map(c => ({ v: c.id, l: c.icon + ' ' + c.name }))), R.cat, v => { R.cat = v; draw(); });
  root.appendChild(h('button', { class: 'btn ghost sm', style: { alignSelf: 'flex-start' }, onclick: () => openExport() }, '⬇ خروجی گزارش (Excel / PDF)'));
  root.appendChild(tabs);
  root.appendChild(chips(RANGES, R.range, v => { R.range = v; draw(); }));
  root.appendChild(h('div', { class: 'grid2' }, accSel, catSel));
  root.appendChild(body);
  function draw() {
    clear(body);
    const [from, to] = rangeOf(R.range), [pf, pt] = prevRange(from, to), kind = R.tab;
    if (kind === 'tags') { catSel.style.display = 'none'; return drawTags(from, to); }
    if (kind === 'fc') { catSel.style.display = 'none'; return drawForecast(); }
    catSel.style.display = (kind === 'expense' || kind === 'income') ? '' : 'none';
    if (kind === 'expense' || kind === 'income') {
      const q = { from, to, type: kind, acc: R.acc, cat: R.cat }, total = sumQ(q), prev = sumQ(Object.assign({}, q, { from: pf, to: pt })), dl = delta(total, prev);
      const list = S.query(q).filter(t => isOp(t));
      const days = Math.max(1, Math.min(J.diffDays(to, from), J.diffDays(J.today(), from)) + 1);
      body.appendChild(h('div', { class: 'grid2' },
        kpi(kind === 'expense' ? 'مجموع هزینه' : 'مجموع درآمد', money(total), kind === 'expense' ? 'bad' : 'ok'),
        kpi('نسبت به دورهٔ قبل', dl == null ? '—' : (dl > 0 ? '▲ ' : dl < 0 ? '▼ ' : '') + pctStr(Math.abs(dl)), dl == null ? '' : ((dl > 0) === (kind === 'expense') ? 'bad' : 'ok'))));
      const cats = S.byCategory(from, to, kind, R.acc).filter(c => !R.cat || c.cat === R.cat);
      const byDay = {}; list.forEach(t => { byDay[t.date] = (byDay[t.date] || 0) + t.amount; });
      const topDay = Object.keys(byDay).sort((a, b) => byDay[b] - byDay[a])[0];
      body.appendChild(h('div', { class: 'card' },
        kv(kind === 'expense' ? 'میانگین هزینهٔ روزانه' : 'میانگین درآمد روزانه', money(Math.round(total / days))),
        cats[0] ? kv(kind === 'expense' ? 'بیشترین دستهٔ هزینه' : 'بیشترین منبع درآمد', S.catName(cats[0].cat) + ' (' + money(cats[0].amount) + ')') : null,
        topDay ? kv(kind === 'expense' ? 'پرهزینه‌ترین روز' : 'پردرآمدترین روز', dateStr(topDay) + ' (' + money(byDay[topDay]) + ')') : null,
        kv('تعداد تراکنش', dg(list.length))));
      const buckets = flowBuckets(R.range, R.acc).map(b => ({ label: b.label, v: kind === 'expense' ? b.b : b.a, tip: b.tip }));
      body.appendChild(h('div', { class: 'card' }, h('h3', null, kind === 'expense' ? 'روند هزینه' : 'روند درآمد'), buckets.length > 1 ? lineChart(buckets.map(b => ({ label: b.label, v: b.v, tip: b.tip })), kind === 'expense' ? '#F04438' : '#12B76A') : emptyState('📈', 'داده کافی نیست', '')));
      body.appendChild(h('div', { class: 'card' }, h('h3', null, 'سهم دسته‌ها'), cats.length ? donut(cats.map(c => ({ label: S.catName(c.cat), v: c.amount, color: catColor(c.cat), tip: S.catName(c.cat) + ': ' + money(c.amount) + ' (' + pctStr(c.amount / (total || 1) * 100) + ')' })), 'مجموع', S.s.hide ? '••••' : cmp(total)) : emptyState('📊', 'داده‌ای برای نمایش نیست', 'در این بازه تراکنشی ثبت نشده است.')));
      if (kind === 'expense') {
        const vals = S.query({ type: 'expense', acc: R.acc }).filter(t => isOp(t)).map(t => t.amount);
        if (vals.length >= 8) {
          const mean = vals.reduce((a, b) => a + b, 0) / vals.length, sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / vals.length), lim = mean + 2 * sd;
          const odd = list.filter(t => t.amount > lim).slice(0, 5);
          if (odd.length) body.appendChild(h('div', { class: 'card' }, h('h3', null, 'هزینه‌های غیرمعمول'), h('div', { class: 'small muted', style: { marginBottom: '6px' } }, 'بیش از دو انحراف معیار بالاتر از الگوی تاریخی شما'), odd.map(t => txRow(t, { showDate: true }))));
        }
      }
    } else if (kind === 'cash') {
      const cf = S.cashflow(from, to, R.acc);
      body.appendChild(h('div', { class: 'grid2' }, kpi('ورودی پول', money(cf.in), 'ok'), kpi('خروجی پول', money(cf.out), 'bad')));
      body.appendChild(h('div', { class: 'card' }, kv('خالص جریان نقدی', money(cf.net)), h('div', { class: 'small muted', style: { marginTop: '6px' } }, 'شامل دریافت/پرداخت بدهی و طلب و قسط؛ بدون انتقال‌های داخلی بین حساب‌ها.')));
      body.appendChild(h('div', { class: 'card' }, h('h3', null, 'ورودی و خروجی'), barChart(flowBuckets(R.range, R.acc), ['#12B76A', '#F04438'])));
      const tr = balanceTrend(R.range, R.acc);
      body.appendChild(h('div', { class: 'card' }, h('h3', null, 'روند موجودی'), tr.length > 1 ? lineChart(tr, accentColor()) : emptyState('📈', 'داده کافی نیست', '')));
      const mt6 = S.monthlyTable(6);
      body.appendChild(h('div', { class: 'card' }, h('h3', null, 'مقایسهٔ ماه‌ها'), h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tbl' }, h('tr', null, ['ماه', 'درآمد', 'هزینه', 'خالص'].map(x => h('th', null, x))), mt6.map(m => h('tr', null, h('td', null, J.monthNames(S.cal)[J.parts(m.date, S.cal).m - 1]), h('td', { class: 'n ok' }, cmp(m.income)), h('td', { class: 'n bad' }, cmp(m.expense)), h('td', { class: 'n ' + (m.net < 0 ? 'bad' : '') }, (m.net < 0 ? '−' : '') + cmp(Math.abs(m.net)))))))));
    } else {
      const t = J.today(), nx = J.addDays(t, 30);
      const debts = S.d.debts.filter(d => d.kind === 'debt' && S.debtRemaining(d)), creds = S.d.debts.filter(d => d.kind === 'credit' && S.debtRemaining(d));
      const sum = l => l.reduce((s, d) => s + S.debtRemaining(d), 0);
      const od = l => l.filter(d => S.debtStatus(d) === 'overdue');
      body.appendChild(h('div', { class: 'grid2' }, kpi('مجموع بدهی', money(sum(debts)), 'bad'), kpi('مجموع طلب', money(sum(creds)), 'ok'), kpi('بدهی سررسیدشده', money(sum(od(debts))), od(debts).length ? 'bad' : ''), kpi('طلب سررسیدشده', money(sum(od(creds))), od(creds).length ? 'warnc' : '')));
      const upcoming = [];
      S.d.insts.forEach(i => S.instSchedule(i, t).forEach(s => { if (s.status !== 'paid' && s.due <= nx) upcoming.push({ date: s.due, title: 'قسط ' + i.name + ' (' + s.n + '/' + i.count + ')', amount: i.amount }); }));
      debts.forEach(d => { if (d.due && d.due <= nx) upcoming.push({ date: d.due, title: 'بدهی به ' + d.party, amount: S.debtRemaining(d) }); });
      upcoming.sort((a, b) => a.date.localeCompare(b.date));
      const sumUp = upcoming.reduce((s, x) => s + x.amount, 0);
      body.appendChild(h('div', { class: 'card' }, h('h3', null, 'پرداخت‌های ۳۰ روز آینده'), upcoming.length ? [h('div', { class: 'bold num', style: { marginBottom: '6px' } }, 'جمع: ' + money(sumUp)), upcoming.map(x => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 't' }, x.title), h('div', { class: 'small muted' }, dateStr(x.date) + ' • ' + rel(x.date))), h('div', { class: 'amt num' }, money(x.amount))))] : emptyState('✅', 'پرداخت نزدیکی ندارید', '')));
    }
  }
  function drawTags(from, to) {
    const tt = S.tagTotals(from, to);
    if (!tt.length) { body.appendChild(h('div', { class: 'card' }, emptyState('🏷', 'برچسبی در این بازه نیست', 'هنگام ثبت تراکنش، برچسب‌هایی مثل «سفر» یا «کار» اضافه کنید.'))); return; }
    const mx = Math.max.apply(null, tt.map(x => x.expense + x.income)) || 1;
    body.appendChild(h('div', { class: 'card' }, h('h3', null, 'جمع به تفکیک برچسب'), tt.map(x => h('div', { style: { marginBottom: '12px' } }, h('div', { class: 'hstack', style: { justifyContent: 'space-between', marginBottom: '4px' } }, h('span', { class: 'bold' }, '#' + x.tag), h('span', { class: 'small muted num' }, dg(x.count) + ' تراکنش')),
      progress((x.expense + x.income) / mx * 100, ''), h('div', { class: 'hstack small', style: { justifyContent: 'space-between', marginTop: '4px' } }, h('span', { class: 'bad num' }, x.expense ? 'هزینه: ' + money(x.expense) : ''), h('span', { class: 'ok num' }, x.income ? 'درآمد: ' + money(x.income) : ''))))));
  }
  function drawForecast() {
    const nw = S.netWorth(), fc = S.forecast(30);
    body.appendChild(h('div', { class: 'hero' }, h('div', { class: 'lab' }, 'ثروت خالص'), h('div', { class: 'big num' }, money(nw.net)), h('div', { class: 'lab', style: { marginTop: '6px' } }, 'موجودی حساب‌ها + طلب‌ها − بدهی‌ها')));
    body.appendChild(h('div', { class: 'card' }, kv('دارایی (حساب‌های مثبت)', money(nw.assets)), nw.accLiab ? kv('حساب‌های منفی', money(-nw.accLiab)) : null, kv('طلب‌ها', money(nw.receivable)), kv('بدهی‌ها', money(-nw.debt))));
    const acc = S.d.accounts.filter(a => !a.archived && S.balance(a.id) > 0).map(a => ({ label: a.name, v: S.balance(a.id), color: a.color, tip: a.name + ': ' + money(S.balance(a.id)) }));
    if (acc.length) body.appendChild(h('div', { class: 'card' }, h('h3', null, 'ترکیب دارایی'), donut(acc, 'دارایی', S.s.hide ? '••••' : cmp(nw.assets))));
    const pts = fc.points.map((p, i) => ({ label: dg(J.parts(p.date, S.cal).d), v: p.balance, tip: dateStr(p.date) + ' — موجودی پیش‌بینی‌شده: ' + money(p.balance) }));
    body.appendChild(h('div', { class: 'card' }, h('h3', null, 'پیش‌بینی موجودی ۳۰ روز آینده'), lineChart(pts, fc.min.balance < 0 ? '#F04438' : accentColor()),
      h('div', { class: 'small muted', style: { marginTop: '8px' } }, 'براساس تکرارشونده‌ها، اقساط، سررسید بدهی/طلب و میانگین هزینهٔ روزانهٔ ۳۰ روز اخیر (' + money(fc.avgDaily) + ' در روز).'),
      kv('موجودی پایان ۳۰ روز', money(fc.end)), kv('کم‌ترین موجودی', money(fc.min.balance) + ' (' + dateStr(fc.min.date) + ')')));
  }
  draw();
  return root;
}
const kpi = (l, v, c) => h('div', { class: 'card', style: { padding: '12px' } }, h('div', { class: 'small muted' }, l), h('div', { class: 'bold num ' + (c || ''), style: { fontSize: '15px', marginTop: '2px' } }, v));
const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('span', { class: 'bold num', style: { textAlign: 'left' } }, v));

// ===================== تقویم مالی =====================
let calAnchor = null, calSel = null, calHeat = true;
export function openCalendar() {
  calAnchor = J.today(); calSel = J.today();
  liveSheet('تقویم مالی', () => {
    const cal = S.cal, p = J.parts(calAnchor, cal), [mf, mt] = J.monthRange(calAnchor, cal), names = J.monthNames(cal);
    const ev = {}; const E = d => (ev[d] = ev[d] || { inc: 0, exp: 0, due: 0, rec: 0 });
    S.d.txs.forEach(t => { if (t.date >= mf && t.date <= mt && t.type !== 'transfer') { if (t.type === 'income') E(t.date).inc++; else E(t.date).exp++; } });
    S.d.insts.forEach(i => S.instSchedule(i).forEach(s => { if (s.status !== 'paid' && s.due >= mf && s.due <= mt) E(s.due).due++; }));
    S.d.debts.forEach(d => { if (d.due && S.debtRemaining(d) && d.due >= mf && d.due <= mt) E(d.due).due++; });
    S.d.recs.filter(r => r.active).forEach(r => { for (let n = 0; n < 800; n++) { const d = J.addPeriod(r.start, r.period, n, cal); if (d > mt || (r.end && d > r.end)) break; if (d >= mf && d > J.today()) E(d).rec++; } });
    const root = h('div', null);
    root.appendChild(h('div', { class: 'hstack', style: { justifyContent: 'space-between', marginBottom: '10px' } },
      h('button', { class: 'icon-btn', onclick: () => { calAnchor = J.addMonths(mf, -1, cal); S.commit(); } }, icon('chevr')), h('div', { class: 'bold' }, names[p.m - 1] + ' ' + dg(p.y)), h('button', { class: 'icon-btn', onclick: () => { calAnchor = J.addMonths(mf, 1, cal); S.commit(); } }, icon('chev'))));
    const exMap = {}; S.d.txs.forEach(x => { if (x.type === 'expense' && isOp(x) && x.date >= mf && x.date <= mt) exMap[x.date] = (exMap[x.date] || 0) + x.amount; });
    const mxE = Math.max.apply(null, [1].concat(Object.keys(exMap).map(k => exMap[k])));
    const heatStyle = iso => (calHeat && exMap[iso] && iso !== calSel ? { background: 'rgba(240,68,56,' + (0.1 + 0.55 * exMap[iso] / mxE).toFixed(2) + ')' } : null);
    const g = h('div', { class: 'cal' }); J.WD_SHORT.forEach(w => g.appendChild(h('div', { class: 'wd' }, w)));
    for (let i = 0; i < J.weekdayIdx(mf); i++) g.appendChild(h('div'));
    const len = J.monthLen(p.y, p.m, cal), t = J.today();
    for (let d = 1; d <= len; d++) {
      const iso = J.fromParts(p.y, p.m, d, cal), e = ev[iso] || {};
      g.appendChild(h('button', { class: 'dy' + (iso === t ? ' today' : '') + (iso === calSel ? ' sel' : '') + (calHeat && exMap[iso] ? ' heat' : ''), style: heatStyle(iso), onclick: () => { calSel = iso; S.commit(); } }, dg(d),
        h('span', { class: 'dots' }, e.inc ? h('i', { style: { background: '#12B76A' } }) : null, e.exp ? h('i', { style: { background: '#F04438' } }) : null, e.due ? h('i', { style: { background: '#F79009' } }) : null, e.rec ? h('i', { style: { background: '#155EEF' } }) : null)));
    }
    root.appendChild(g);
    root.appendChild(h('div', { style: { marginTop: '10px' } }, h('button', { class: 'chip' + (calHeat ? ' on' : ''), onclick: () => { calHeat = !calHeat; S.commit(); } }, '🔥 نقشهٔ حرارتی هزینه')));
    root.appendChild(h('div', { class: 'legend', style: { marginTop: '10px' } }, [['#12B76A', 'درآمد'], ['#F04438', 'هزینه'], ['#F79009', 'سررسید'], ['#155EEF', 'تکرارشونده']].map(x => h('span', null, h('i', { style: { background: x[0] } }), x[1]))));
    // خلاصهٔ روز
    const day = calSel, dt = S.totals(day, day), txs = S.query({ from: day, to: day });
    const card = h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', null, dayName(day) + ' ' + dateStr(day)),
      h('div', { class: 'hstack', style: { marginBottom: '6px' } }, h('div', { class: 'grow' }, h('div', { class: 'small muted' }, 'درآمد'), h('div', { class: 'bold ok num' }, money(dt.income))), h('div', { class: 'grow' }, h('div', { class: 'small muted' }, 'هزینه'), h('div', { class: 'bold bad num' }, money(dt.expense)))));
    const dues = []; S.d.insts.forEach(i => S.instSchedule(i).forEach(s => { if (s.status !== 'paid' && s.due === day) dues.push('سررسید قسط ' + i.name + ' (' + dg(s.n) + '/' + dg(i.count) + ') — ' + money(i.amount)); }));
    S.d.debts.forEach(d => { if (d.due === day && S.debtRemaining(d)) dues.push((d.kind === 'debt' ? 'سررسید بدهی به ' : 'موعد دریافت از ') + d.party + ' — ' + money(S.debtRemaining(d))); });
    dues.forEach(x => card.appendChild(h('div', { class: 'small warnc', style: { margin: '4px 0' } }, '⏰ ' + x)));
    if (txs.length) txs.forEach(x => card.appendChild(txRow(x))); else if (!dues.length) card.appendChild(h('div', { class: 'small muted' }, 'رویدادی در این روز نیست.'));
    card.appendChild(h('button', { class: 'btn ghost sm', style: { marginTop: '10px' }, onclick: () => openAddTx({}) }, '＋ ثبت تراکنش'));
    root.appendChild(card);
    return root;
  });
}
