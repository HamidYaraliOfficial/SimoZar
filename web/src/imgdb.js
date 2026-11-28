// ذخیرهٔ تصاویر (رسید تراکنش / تصویر هدف) در IndexedDB — جدا از localStorage تا حجم داده‌ها نترکد
const DB = 'dk-img', ST = 'img';
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('IndexedDB در دسترس نیست.'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(ST)) r.result.createObjectStore(ST); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = (mode, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction(ST, mode), s = t.objectStore(ST), r = f(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
export const putImg = (id, data) => tx('readwrite', s => s.put(data, id));
export const getImg = id => tx('readonly', s => s.get(id)).catch(() => null);
export const delImg = id => tx('readwrite', s => s.delete(id)).catch(() => null);
export const allImgKeys = () => tx('readonly', s => s.getAllKeys()).catch(() => []);
export async function allImgs() { const keys = await allImgKeys(), out = {}; for (const k of keys) out[k] = await getImg(k); return out; }
/** حذف تصاویر یتیم (تراکنش/هدفی که دیگر وجود ندارد) */
export async function pruneImgs(keep) { const keys = await allImgKeys(); for (const k of keys) if (!keep.has(k)) await delImg(k); }
