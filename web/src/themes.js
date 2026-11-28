// تم‌های رنگی + سبک‌های ظاهری
export const ACCENTS = [
  { id: 'simozar', name: 'زمرد و زر (پیش‌فرض)', c1: '#0E9F6E', c2: '#064E3B' },
  { id: 'blue', name: 'آبی اقیانوسی', c1: '#155EEF', c2: '#103B8C' },
  { id: 'violet', name: 'بنفش شاهانه', c1: '#7A5AF8', c2: '#4A2FB8' },
  { id: 'emerald', name: 'سبز زمردی', c1: '#12B76A', c2: '#067647' },
  { id: 'teal', name: 'فیروزه‌ای', c1: '#06AED4', c2: '#0E7090' },
  { id: 'orange', name: 'نارنجی غروب', c1: '#F79009', c2: '#B54708' },
  { id: 'rose', name: 'صورتی رز', c1: '#F63D68', c2: '#A11043' },
  { id: 'ruby', name: 'یاقوتی', c1: '#D92D20', c2: '#7A271A' },
  { id: 'graphite', name: 'گرافیت', c1: '#475467', c2: '#101828' },
  { id: 'gold', name: 'طلایی', c1: '#CA8504', c2: '#7A4A06' }
];
export const HERO_STYLES = [{ v: 'gradient', l: 'گرادیان' }, { v: 'solid', l: 'ساده' }, { v: 'pattern', l: 'الگو' }];
export const FONT_SCALES = [{ v: '0.92', l: 'کوچک' }, { v: '1', l: 'متوسط' }, { v: '1.1', l: 'بزرگ' }, { v: '1.22', l: 'خیلی بزرگ' }];
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join(''); };
export function accentOf(id) { return ACCENTS.find(a => a.id === id) || ACCENTS[0]; }
/** مقادیر CSS variable برای تم انتخاب‌شده */
export function themeVars(accent, dark) {
  const a = accentOf(accent);
  return {
    '--blue': a.c1, '--deep': a.c2, '--hero1': a.c1, '--hero2': dark ? mix(a.c2, '#000000', .35) : a.c2,
    '--lblue': dark ? mix('#111827', a.c1, .18) : mix('#FFFFFF', a.c1, .09), '--blue-shadow': a.c1 + '47'
  };
}
export const AMOLED = { '--bg': '#000000', '--surface': '#0A0A0C', '--card': '#121216', '--bd': '#23242B', '--chip': '#1A1B22' };
