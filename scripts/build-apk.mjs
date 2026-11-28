// ساخت APK ریلیز بدون Gradle: aapt + javac + dx/d8 + zipalign + apksigner (v1+v2+v3).
// پیش‌نیاز: Node 18+، JDK 11+، ابزارهای Android build-tools (aapt, zipalign, apksigner, dx یا d8) و android.jar (API 34).
// متغیرهای محیطی: ANDROID_HOME, ANDROID_JAR, KEYSTORE_DIR, OUT_DIR
import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [maj, min, pat] = pkg.version.split('.').map(Number);
const versionCode = maj * 10000 + min * 100 + pat;
const PACKAGE = 'com.hamidyarali.simozar';
const work = path.join(root, 'build', 'apk');
const out = process.env.OUT_DIR || path.join(root, 'dist');
const ksDir = process.env.KEYSTORE_DIR || path.join(root, '..', 'Keystore');
const log = m => console.log('▶', m);
const die = m => { console.error('✖', m); process.exit(1); };

// ---------- پیدا کردن ابزارها ----------
function which(name) { const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null; }
function sdkTool(name) {
  const home = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (home && fs.existsSync(path.join(home, 'build-tools'))) {
    const vs = fs.readdirSync(path.join(home, 'build-tools')).sort().reverse();
    for (const v of vs) for (const ext of ['', '.bat', '.exe']) { const p = path.join(home, 'build-tools', v, name + ext); if (fs.existsSync(p)) return p; }
  }
  for (const p of ['/usr/lib/android-sdk/build-tools/debian/' + name]) if (fs.existsSync(p)) return p;
  return which(name);
}
const AAPT = sdkTool('aapt'), ZIPALIGN = sdkTool('zipalign'), APKSIGNER = sdkTool('apksigner'), DX = sdkTool('dx'), D8 = sdkTool('d8');
let ANDROID_JAR = process.env.ANDROID_JAR;
if (!ANDROID_JAR && process.env.ANDROID_HOME) { const d = path.join(process.env.ANDROID_HOME, 'platforms'); if (fs.existsSync(d)) { const v = fs.readdirSync(d).sort().reverse()[0]; if (v) ANDROID_JAR = path.join(d, v, 'android.jar'); } }
for (const [n, v] of [['aapt', AAPT], ['zipalign', ZIPALIGN], ['apksigner', APKSIGNER], ['dx یا d8', DX || D8], ['ANDROID_JAR', ANDROID_JAR]]) if (!v) die(`ابزار «${n}» پیدا نشد. ANDROID_HOME یا ANDROID_JAR را تنظیم کنید.`);
const run = (cmd, args, o) => execFileSync(cmd, args, Object.assign({ stdio: ['ignore', 'inherit', 'inherit'] }, o || {}));

// ---------- کلید ریلیز (بدون fallback به دیباگ) ----------
let ks;
if (process.env.KEYSTORE_FILE) ks = { storeFile: process.env.KEYSTORE_FILE, storePassword: process.env.KEYSTORE_PASSWORD, keyAlias: process.env.KEY_ALIAS, keyPassword: process.env.KEY_PASSWORD };
else {
  const pf = path.join(ksDir, 'keystore.properties');
  if (!fs.existsSync(pf)) die('کلید ریلیز پیدا نشد (' + pf + '). ابتدا اجرا کنید: node scripts/make-keystore.mjs');
  ks = Object.fromEntries(fs.readFileSync(pf, 'utf8').split(/\r?\n/).filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
}
if (ks.storeFile && !path.isAbsolute(ks.storeFile)) ks.storeFile = path.resolve(ksDir, ks.storeFile);
if (!ks.storeFile || !fs.existsSync(ks.storeFile) || /debug\.keystore$/i.test(ks.storeFile)) die('فایل کلید ریلیز نامعتبر است (کلید دیباگ مجاز نیست).');

// ---------- ۱) وب ----------
log('بیلد وب'); run('node', [path.join(root, 'scripts/build-web.mjs')]);
fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
const assets = path.join(work, 'assets'); fs.cpSync(path.join(root, 'build/www'), path.join(assets, 'www'), { recursive: true });

// ---------- ۲) Manifest (تزریق package/نسخه/sdk به manifest مشترک با Gradle) ----------
const mainDir = path.join(root, 'android/app/src/main');
let mf = fs.readFileSync(path.join(mainDir, 'AndroidManifest.xml'), 'utf8');
mf = mf.replace(/<manifest\b([^>]*)>/, `<manifest$1 package="${PACKAGE}" android:versionCode="${versionCode}" android:versionName="${pkg.version}">\n    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34"/>`);
const mfPath = path.join(work, 'AndroidManifest.xml'); fs.writeFileSync(mfPath, mf);

// ---------- ۳) Java → dex ----------
log('کامپایل Java');
const classes = path.join(work, 'classes'); fs.mkdirSync(classes, { recursive: true });
const javaFiles = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : p.endsWith('.java') && javaFiles.push(p); } })(path.join(mainDir, 'java'));
run('javac', ['-source', '8', '-target', '8', '-Xlint:-options', '-encoding', 'UTF-8', '-classpath', ANDROID_JAR, '-d', classes, ...javaFiles]);
log('تبدیل به dex');
const classFiles = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : p.endsWith('.class') && classFiles.push(p); } })(classes);
if (DX) run(DX, ['--dex', '--min-sdk-version=24', '--output=' + path.join(work, 'classes.dex'), classes]);
else run(D8, ['--min-api', '24', '--lib', ANDROID_JAR, '--output', work, ...classFiles]);
if (!fs.existsSync(path.join(work, 'classes.dex'))) die('classes.dex ساخته نشد.');

// ---------- ۴) بسته‌بندی منابع + assets ----------
log('aapt package');
const unsigned = path.join(work, 'unsigned.apk');
run(AAPT, ['package', '-f', '-M', mfPath, '-S', path.join(mainDir, 'res'), '-A', assets, '-I', ANDROID_JAR, '--min-sdk-version', '24', '--target-sdk-version', '34', '--version-code', String(versionCode), '--version-name', pkg.version, '-F', unsigned]);
run(AAPT, ['add', unsigned, 'classes.dex'], { cwd: work });

// ---------- ۵) zipalign + امضا ----------
log('zipalign'); const aligned = path.join(work, 'aligned.apk'); run(ZIPALIGN, ['-f', '-p', '4', unsigned, aligned]);
log('امضا v1+v2+v3');
fs.mkdirSync(out, { recursive: true });
const finalApk = path.join(out, `simozar-${pkg.version}-release.apk`);
const sign = [...(APKSIGNER.endsWith('.jar') ? [] : []), 'sign', '--ks', ks.storeFile, '--ks-key-alias', ks.keyAlias, '--ks-pass', 'env:KS_PASS', '--key-pass', 'env:KEY_PASS', '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--min-sdk-version', '24', '--out', finalApk, aligned];
run(APKSIGNER, sign, { env: Object.assign({}, process.env, { KS_PASS: ks.storePassword, KEY_PASS: ks.keyPassword }) });

// ---------- ۶) راستی‌آزمایی (اگر خراب بود، بیلد شکست‌خورده است) ----------
log('بررسی امضا');
const v = spawnSync(APKSIGNER, ['verify', '--verbose', '--print-certs', finalApk], { encoding: 'utf8' });
const rep = (v.stdout || '') + (v.stderr || '');
if (v.status !== 0) die('verify ناموفق:\n' + rep);
if (/Android Debug/i.test(rep)) die('APK با کلید دیباگ امضا شده است! (CN=Android Debug)');
if (!/v2 scheme[^\n]*: true/i.test(rep)) die('امضای v2 فعال نیست.');
const sha = crypto.createHash('sha256').update(fs.readFileSync(finalApk)).digest('hex');
fs.writeFileSync(finalApk + '.sha256', `${sha}  ${path.basename(finalApk)}\n`);
fs.writeFileSync(path.join(out, 'CERTIFICATE.txt'), rep.replace(/\r/g, ''));
const dump = spawnSync(AAPT, ['dump', 'badging', finalApk], { encoding: 'utf8' }).stdout || '';
const perms = (dump.match(/uses-permission[^\n]*/g) || []);
if (perms.length) die('APK مجوز دارد: ' + perms.join('; '));
if (/application-debuggable/.test(dump)) die('APK قابل دیباگ است.');
console.log('\n✔ APK آماده:', finalApk, '\n  SHA-256:', sha, '\n  versionCode:', versionCode, ' versionName:', pkg.version, ' permissions: none');
