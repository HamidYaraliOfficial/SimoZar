// ساخت کلید ریلیز اختصاصی همین اپ (JKS، RSA 4096، ۳۰+ سال). اجرا: node scripts/make-keystore.mjs
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.env.KEYSTORE_DIR || path.join(root, '..', 'Keystore');
const file = path.join(dir, 'simozar-release.jks');
const alias = 'simozar';
if (fs.existsSync(file)) { console.error('کلید از قبل وجود دارد:', file, '\nبرای جلوگیری از گم‌شدن کلید قبلی، چیزی بازنویسی نشد.'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const pass = crypto.randomBytes(24).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 28);
execFileSync('keytool', ['-genkeypair', '-v', '-keystore', file, '-storetype', 'JKS', '-alias', alias, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '11000',
  '-storepass', pass, '-keypass', pass, '-dname', 'CN=Hamid Yarali, OU=SimoZar, O=Hamid Yarali'], { stdio: 'inherit' });
fs.writeFileSync(path.join(dir, 'keystore.properties'), `storeFile=simozar-release.jks\nstorePassword=${pass}\nkeyAlias=${alias}\nkeyPassword=${pass}\n`);
fs.writeFileSync(path.join(dir, 'KEYSTORE_INFO.txt'),
`⚠️ محرمانه — این پوشه را هرگز در Git، چت یا اینترنت قرار ندهید ⚠️
CONFIDENTIAL — never commit or share this folder.

فایل کلید / Keystore : simozar-release.jks
نوع / Type          : JKS, RSA 4096, اعتبار ≈ 30 سال
Alias               : ${alias}
Store password      : ${pass}
Key password        : ${pass}
Owner               : CN=Hamid Yarali, OU=SimoZar, O=Hamid Yarali

* همین کلید برای همهٔ آپدیت‌های بعدی لازم است؛ اگر گم شود دیگر نمی‌توانید آپدیت منتشر کنید.
* از این فایل و رمزها چند نسخهٔ پشتیبان در جاهای امن (مثلاً فلش و مدیر رمز) نگه دارید.
* Losing this key means you can never publish an update under the same package name.
`);
console.log('Keystore ساخته شد:', dir);
