/* boot.js — ES5 خالص؛ پیش از کد اصلی بارگذاری می‌شود.
   ۱) polyfill برای APIهای جدید  ۲) نمایش وضعیت بارگذاری و صفحهٔ خطا (برای WebView قدیمی) */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : this;
  if (!g.globalThis) g.globalThis = g;
  if (!g.WeakRef) { g.WeakRef = function (o) { this._o = o; }; g.WeakRef.prototype.deref = function () { return this._o; }; }
  if (!g.FinalizationRegistry) { g.FinalizationRegistry = function () {}; g.FinalizationRegistry.prototype.register = function () {}; g.FinalizationRegistry.prototype.unregister = function () {}; }
  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function () { while (this.firstChild) this.removeChild(this.firstChild); for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; this.appendChild(typeof a === 'string' ? document.createTextNode(a) : a); } };
  }
  function def(o, n, f) { if (!o[n]) Object.defineProperty(o, n, { value: f, writable: true, configurable: true }); }
  def(Array.prototype, 'flat', function (d) { d = d === undefined ? 1 : d; var r = []; (function f(a, k) { for (var i = 0; i < a.length; i++) { if (Array.isArray(a[i]) && k > 0) f(a[i], k - 1); else r.push(a[i]); } })(this, d); return r; });
  def(Array.prototype, 'flatMap', function (fn, t) { return Array.prototype.map.call(this, fn, t).flat(1); });
  def(Array.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  def(String.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this.charAt(i); });
  def(Object, 'fromEntries', function (it) { var o = {}; var a = Array.prototype.slice.call(it); for (var i = 0; i < a.length; i++) o[a[i][0]] = a[i][1]; return o; });
  def(String.prototype, 'replaceAll', function (s, r) { return typeof s === 'string' ? this.split(s).join(r) : this.replace(s, r); });
  if (g.Promise && !Promise.allSettled) {
    Promise.allSettled = function (ps) { return Promise.all(Array.prototype.map.call(ps, function (p) { return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; }, function (e) { return { status: 'rejected', reason: e }; }); })); };
  }
  def(Array.prototype, 'findLast', function (fn) { for (var i = this.length - 1; i >= 0; i--) if (fn(this[i], i, this)) return this[i]; });

  var stage = 'boot.js';
  var done = false;
  window.__bootStage = function (s) { stage = s; var m = document.getElementById('boot-msg'); if (m) m.textContent = 'در حال بارگذاری… ' + s; };
  window.__bootDone = function () {
    done = true;
    var b = document.getElementById('boot'); if (b && b.parentNode) b.parentNode.removeChild(b);
  };
  function chromeVer() { var m = /Chrome\/(\d+)/.exec(navigator.userAgent); return m ? m[1] : '?'; }
  function report(err) {
    if (done) return;
    var b = document.getElementById('boot'); if (!b) return;
    var gl = '-';
    try { gl = document.createElement('canvas').getContext('webgl2') ? 'WebGL2: yes' : 'WebGL2: no'; } catch (e) { gl = 'WebGL2: err'; }
    var t = 'مرحله: ' + stage + '\nخطا: ' + (err || 'بارگذاری بیش از ۱۲ ثانیه طول کشید') +
      '\nChrome/WebView: ' + chromeVer() + '\n' + gl + '\nصفحه: ' + window.innerWidth + 'x' + window.innerHeight + ' @' + (window.devicePixelRatio || 1) + '\nUA: ' + navigator.userAgent;
    var pre = document.createElement('pre'); pre.className = 'boot-err'; pre.textContent = t;
    var hint = document.createElement('div'); hint.className = 'boot-hint'; hint.textContent = 'لطفاً از این صفحه اسکرین‌شات بگیرید و برای توسعه‌دهنده بفرستید.';
    b.appendChild(hint); b.appendChild(pre);
  }
  window.addEventListener('error', function (e) { report((e && e.message) + (e && e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')); });
  window.addEventListener('unhandledrejection', function (e) { report('Promise: ' + (e && e.reason && (e.reason.message || e.reason))); });
  setTimeout(function () { report(); }, 12000);
})();
