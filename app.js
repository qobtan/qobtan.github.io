const SUPA_URL = 'https://aiqfiiuozweqbqlgivqj.supabase.co';
const SUPA_ANON = 'sb_publishable_POz8lTd9lNj2xId7tzghHQ_dkEbX3n9';
let PRODUCTS = window.PRODUCTS || [];
const WA = '201028540358';
const $ = s => document.querySelector(s);
const view = $('#view');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
let cart = store.get('cart', {});
let info = store.get('info', { name: '', phone: '', address: '' });
let CAT = 'منظفات';
const CATS = [['منظفات', 'منظفات 🧴'], ['عطور', 'عطور وبخور 🪔'], ['شخصية', 'العناية الشخصية 🧼']];
const normCat = v => { const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return s === 'عطور' ? 'عطور' : s === 'شخصية' ? 'شخصية' : 'منظفات'; };
let tab = /tab=orders/.test(location.search) ? 'orders' : 'shop', q = '', det = null;
const OPEN_LOY = /[?&](loy|card)=1/.test(location.search); let OPEN_LOY_DONE = false;
/* كارت مطبوع: ?card=QB-0001 */
let PENDCARD = (function () { try { const m = /[?&]card=([A-Za-z0-9_-]{2,32})/.exec(location.search); if (m && m[1] !== '1') { const c = m[1].toUpperCase(); try { store.set('pendcard', c); } catch (e) {} return c; } return String(store.get('pendcard', '') || ''); } catch (e) { return ''; } })();
const isApp = () => { try { return !!(window.AndroidFCM && window.AndroidFCM.ver); } catch (e) { return false; } };
let LOY_GAINED = 0, LOY_GAINED_AT = 0;
let OFFONLY = /[?&]offers=1/.test(location.search);
let PEND = (function () { const m = /[?&]p=(\d+)/.exec(location.search); return m ? +m[1] : 0; })();
if (PEND) { try { history.replaceState({ root: 1 }, '', location.pathname); } catch (e) {} }
function applyPend() { if (!PEND) return false; if (!PRODUCTS.some(p => p.id === PEND)) return false; det = PEND; PEND = 0; return true; }
const money = n => n + ' ج.م';
let FEE = store.get('fee', 25);
let CALLP = String(store.get('callp', '') || ''), CALLH = String(store.get('callh', '') || '');
let AREAS = (() => { const a = store.get('areas', []); return Array.isArray(a) ? a : []; })(), AREAFEE = store.get('areafee', 15);
let CREDIT = 0, CREDPH = '', REVS = store.get('revs', null), IMGS = store.get('rimgs', []), IMGD = {};
let WHEEL = null, WROT = 0, WSPIN = false, WHEELLOADED = false, WAUTO = false;
let LOY = null, LOYLOADED = false;
const arNorm = s => String(s == null ? '' : s).toLowerCase().replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A').replace(/[^\u0621-\u063A\u0641-\u064A0-9a-z]/g, '');
const areaHit = () => { const n = arNorm(info.address); if (!n) return ''; for (const a of AREAS) { const an = arNorm(a); if (an && n.indexOf(an) >= 0) return String(a).trim(); } return ''; };
const feeNow = () => areaHit() ? +AREAFEE : FEE;
const areaHint = () => { const a = areaHit(); return a ? '✓ التوصيل في ' + esc(a) + ' بـ ' + money(+AREAFEE) + ' بدل ' + money(FEE) : ''; };
const disc = () => CREDIT > 0 ? feeNow() : 0;
const wheelCut = () => { if (!WHEEL || !WHEEL.open_prize) return 0; const p = WHEEL.open_prize, t = total(); let c = p.kind === 'pct' ? Math.round(t * (+p.value || 0) / 100) : p.kind === 'fixed' ? (+p.value || 0) : 0; return Math.min(Math.max(c, 0), t); };
const grand = () => total() + feeNow() - disc() - wheelCut();
async function loadLoyalty() {
  const ph = String(info.phone || (store.get('reg', {}) || {}).phone || '').replace(/\D/g, '');
  if (ph.length < 10) { LOY = null; loyBtnSync(); return; }
  const r = await rp('loyalty_state', { p_phone: ph });
  LOY = (r && typeof r.filled !== 'undefined') ? r : null;
  loyBtnSync();
  if (LOY && LOY.on) {
    const nowF = Math.min(10, +LOY.filled || 0);
    const seenF = store.get('loyfilled', -1);
    if (typeof seenF === 'number' && seenF >= 0 && nowF > seenF) {
      LOY_GAINED = nowF; LOY_GAINED_AT = Date.now();
      setTimeout(() => { try { wPlay('stamp'); } catch (e) {} }, 170);
    }
    store.set('loyfilled', nowF);
  }
  if (OPEN_LOY && LOY && LOY.on && !OPEN_LOY_DONE) { OPEN_LOY_DONE = true; setTimeout(() => { try { openLoy(); } catch (e) {} }, 350); }
  if (det === null && (tab === 'shop' || tab === 'orders')) render(true);
}
function loyStampDefs() {
  if (document.getElementById('loy-svgdefs')) return;
  const d = document.createElement('div');
  d.id = 'loy-svgdefs';
  d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs>'
    + '<filter id="lsRough" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="0.3"/></filter>'
    + '<filter id="lsInk" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="4" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.25 1.4" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>'
    + '<filter id="lsRough2" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="21" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="1.7" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="0.22"/></filter>'
    + '</defs></svg>';
  document.body.appendChild(d);
}
let LOY_STAMP_N = 0;
function loyStamp() {
  const id = 'lsA' + (++LOY_STAMP_N);
  const ring = (r, w) => '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="#0b2a4a" stroke-width="' + w + '"/>';
  const rings = ring(43, 3.4) + ring(35, 1.5);
  return '<svg viewBox="0 0 100 100" class="lst" style="transform:rotate(-6deg)">'
    + '<g filter="url(#lsRough)" opacity=".93">' + rings + '</g>'
    + '<g filter="url(#lsInk)" opacity=".9">' + rings + '</g>'
    + '<g filter="url(#lsRough2)" opacity=".9">'
    + '<path id="' + id + '" d="M50,50 m-33,0 a33,33 0 1,1 66,0" fill="none"/>'
    + '<text font-size="12.4" font-weight="800" fill="#0b2a4a" font-family="Tahoma,Arial"><textPath href="#' + id + '" startOffset="50%" text-anchor="middle">منظفات القبطان</textPath></text>'
    + '<text x="50" y="57" font-size="11" font-weight="900" fill="#0b2a4a" text-anchor="middle" font-family="Tahoma,Arial" textLength="46" lengthAdjust="spacingAndGlyphs">منظفات</text>'
    + '<text x="50" y="70" font-size="12.5" font-weight="900" fill="#0b2a4a" text-anchor="middle" font-family="Tahoma,Arial" textLength="50" lengthAdjust="spacingAndGlyphs">القبطان</text>'
    + '</g></svg>';
}
function loyaltyCard() {
  if (!LOY || !LOY.on) return '';
  if (!LOY.bound) return '<button type="button" class="lcard" data-loybind="1">'
    + '<div class="lhd"><b>🎫 اربط كارتك</b><small>عندك كارت القبطان المطبوع؟ اضغط واكتب الكود اللي عليه</small></div>'
    + '<span class="lmore">ربط الكارت ‹</span></button>';
  const filled = Math.min(10, +LOY.filled || 0);
  const full = filled >= 10;
  let cells = '';
  const fresh = (LOY_GAINED && (Date.now() - LOY_GAINED_AT) < 4000) ? filled - 1 : -1;
  for (let i = 0; i < 10; i++) cells += '<i class="lslot' + (i < filled ? ' on' : '') + '">' + (i < filled ? (i === fresh ? loyStamp().replace('class="lst"', 'class="lst drop"') : loyStamp()) : '') + '</i>';
  const rw = esc(LOY.reward || 'هدية');
  const ttl = esc(LOY.title || 'كارت القبطان');
  return '<button type="button" class="lcard' + (full ? ' full' : '') + '" data-loy="1">'
    + '<div class="lhd"><b>' + (full ? '🎉 كسبت هدية!' : ttl) + '</b><small>' + (full ? (rw + ' هتتسجل مع طلبك الجاي مجاناً') : ('فاضل ' + (10 - filled) + ' طلب وتكسب ' + rw)) + '</small></div>'
    + '<div class="lslots">' + cells + '</div>'
    + '<span class="lmore">اضغط لعرض الكارت ‹</span></button>';
}
function reorder(id) {
  const o = (MYDATA || []).find(x => x.id === id); if (!o) return;
  const its = o.items || []; let n = 0, miss = 0;
  its.forEach(it => {
    const p = PRODUCTS.find(x => x.id === it.id);
    if (!p || !sellable(p)) { miss++; return; }
    if (hasSz(p)) {
      const sz = it.opt ? sizeOf(p, it.opt) : null;
      if (!sz) { miss++; return; }
      const k = p.id + '~#' + sz.name; cart[k] = (cart[k] || 0) + (+it.qty || 1);
    } else if (p.opts) {
      if (!it.opt || p.opts.choices.indexOf(it.opt) < 0) { miss++; return; }
      const k = p.id + '~' + it.opt; cart[k] = (cart[k] || 0) + (+it.qty || 1);
    } else { cart[p.id] = (cart[p.id] || 0) + (+it.qty || 1); }
    n++;
  });
  if (!n) { alert('منتجات الطلب ده مش متاحة دلوقتي.'); return; }
  store.set('cart', cart); cartSync(); tab = 'cart'; det = null; render(); scrollTo(0, 0);
  if (miss) note('بعض منتجات الطلب مش متاحة أو محتاجة تختار حجمها تاني');
}
(function () {
  if (document.getElementById('loy-css')) return;
  const st = document.createElement('style');
  st.id = 'loy-css';
  st.textContent = '.lcard{margin:10px 0 4px;padding:12px 12px 14px;border-radius:18px;background:linear-gradient(135deg,#0e2b4d,#123a63);border:1px solid rgba(245,201,69,.35);color:#fff}'
    + '.lcard.full{background:linear-gradient(135deg,#1d4d2a,#0f3b22);border-color:#f5c945;box-shadow:0 0 0 2px rgba(245,201,69,.35),0 10px 24px rgba(0,0,0,.35)}'
    + '.lcard .lhd{display:flex;flex-direction:column;gap:2px;margin-bottom:10px}'
    + '.lcard .lhd b{color:#f5c945;font-size:15px}'
    + '.lcard .lhd small{color:#cfe0f0;font-size:12px;font-weight:700}'
    + '.lslots{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;direction:ltr}'
    + '.lslot{height:62px;border-radius:10px;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:15px;font-weight:900;color:#0b2a4a;position:relative;overflow:visible}'
    + '.lslot .lst{width:58px;height:58px;display:block;position:absolute}'
    + '@keyframes ldrop{0%{transform:translateY(-48px) rotate(-18deg) scale(1.3);opacity:0}55%{transform:translateY(2px) rotate(-6deg) scale(1);opacity:1}78%{transform:translateY(-3px) rotate(-6deg) scale(1.03)}100%{transform:translateY(0) rotate(-6deg) scale(1)}}'
    + '.lst.drop{animation:ldrop .34s cubic-bezier(.2,.9,.3,1) both}'
    + '.sgo{position:fixed;inset:0;z-index:10001;background:rgba(4,12,20,.8);display:flex;align-items:center;justify-content:center;padding:20px}'
    + '.sgoin{background:linear-gradient(160deg,#0e2b4d,#0b1a2b);border:1px solid rgba(245,201,69,.45);border-radius:22px;padding:22px 18px;text-align:center;color:#fff;width:100%;max-width:330px;animation:lup .2s ease-out}'
    + '.sgoSlot{width:124px;height:124px;margin:8px auto 14px;border-radius:18px;background:linear-gradient(135deg,#f5c945,#d8a219);position:relative;display:flex;align-items:center;justify-content:center}'
    + '.sgoSlot .lst{width:106px;height:106px;position:absolute;display:block}'
    + '.sgoTx{font-size:16px;font-weight:900;color:#f5c945;line-height:1.6}'
    + '.sgoTx small{display:block;color:#cfe0f0;font-weight:700;font-size:13.5px;margin-top:6px}'
    + '.lslot.on{background:linear-gradient(135deg,#f5c945,#d8a219);border-color:#f5c945}'
    + '.lcard{display:block;width:100%;text-align:right;font-family:inherit;cursor:pointer}'
    + '.lmore{display:block;margin-top:9px;color:#f5c945;font-size:11px;font-weight:800}'
    + '.lsheet{position:fixed;inset:0;z-index:9999;background:rgba(4,12,20,.72);display:flex;align-items:flex-end;justify-content:center;padding:0}'
    + '.lscard{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:linear-gradient(160deg,#0e2b4d,#0b1a2b);border:1px solid rgba(245,201,69,.4);border-radius:22px 22px 0 0;padding:18px 16px 22px;color:#fff;animation:lup .18s ease-out}'
    + '@keyframes lup{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}'
    + '.lshd{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}'
    + '.lshd b{color:#f5c945;font-size:18px}'
    + '.lsx{background:rgba(255,255,255,.1);border:0;color:#fff;width:34px;height:34px;border-radius:50%;font-size:16px;cursor:pointer}'
    + '.lsbig{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:6px 0 16px;direction:ltr}'
    + '.ls2slot{height:56px;border-radius:12px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:22px;font-weight:900;color:#0b2a4a;position:relative;overflow:visible}'
    + '.ls2slot .lst{width:54px;height:54px;display:block;position:absolute}'
    + '.ls2slot.on{background:linear-gradient(135deg,#f5c945,#d8a219);border-color:#f5c945}'
    + '.lsrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 0;border-bottom:1px dashed rgba(255,255,255,.12);font-size:14px}'
    + '.lsrow span{color:#cfe0f0;font-weight:700}'
    + '.lsrow b{color:#fff;font-weight:900;text-align:left}'
    + '.lsnote{margin:14px 0 0;padding:12px;border-radius:14px;background:rgba(245,201,69,.14);border:1px solid rgba(245,201,69,.5);color:#f7e7a8;font-size:13px;font-weight:800;line-height:1.6}'
    + '.lsgo{display:block;width:100%;margin-top:16px;padding:13px;border:0;border-radius:14px;background:linear-gradient(135deg,#f5c945,#dfa62a);color:#0b2a4a;font-weight:900;font-size:15px;font-family:inherit;cursor:pointer}'
    + '.tabs button#loytab{font-size:11px;white-space:nowrap}'
    + '.cats{gap:3px}.cats .cat{font-size:11.5px;padding:0;letter-spacing:-.2px;overflow:hidden}';
  document.head.appendChild(st);
  try { loyStampDefs(); } catch (e) {}
})();
function cardBanOff() { try { const x = document.getElementById('cardban'); if (x) x.remove(); } catch (e) {} }
async function bindCard(code, ph) {
  code = String(code || '').trim().toUpperCase(); ph = String(ph || '').replace(/\D/g, '');
  if (!code || ph.length < 10) return null;
  let r = null;
  try { r = await rp('card_bind', { p_code: code, p_phone: ph }); } catch (e) { return null; }
  if (!r || typeof r !== 'object') return null;
  if (r.ok) { PENDCARD = ''; try { store.set('pendcard', ''); } catch (e) {} cardBanOff(); note('✅ اتربط كارت القبطان بكود ' + r.code); try { await loadLoyalty(); render(true); } catch (e) {} return 'ok'; }
  const rs = r.reason || '';
  if (rs === 'already') { PENDCARD = ''; try { store.set('pendcard', ''); } catch (e) {} cardBanOff(); note('عندك كارت مربوط بالفعل — كود ' + (r.code || '')); try { await loadLoyalty(); render(true); } catch (e) {} return 'already'; }
  if (rs === 'used') { PENDCARD = ''; try { store.set('pendcard', ''); } catch (e) {} cardBanOff(); note('⚠️ الكارت ده مستعمل على حساب تاني'); try { await loadLoyalty(); render(true); } catch (e) {} return 'used'; }
  if (rs === 'bad') { PENDCARD = ''; try { store.set('pendcard', ''); } catch (e) {} cardBanOff(); note('❌ الكود مش صح — راجع الكود اللي على الكارت'); return 'bad'; }
  return null;
}
let CARDBUSY = false;
async function bindPending(ph) {
  const code = PENDCARD || String((store.get('pendcard', '') || ''));
  const phone = String(ph || (info && info.phone) || '').replace(/\D/g, '');
  if (!code || phone.length < 10 || CARDBUSY) return null;
  CARDBUSY = true;
  try { return await bindCard(code, phone); } catch (e) { return null; } finally { CARDBUSY = false; }
}
function cardBanner() {
  try {
    if (!PENDCARD || isApp()) return;
    if (document.getElementById('cardban')) return;
    const b = document.createElement('div'); b.id = 'cardban';
    b.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;z-index:100000;background:#0b2a4a;color:#fff;padding:12px 14px;display:flex;gap:10px;align-items:center;font-family:inherit;direction:rtl;box-shadow:0 -8px 24px rgba(0,0,0,.25)');
    b.innerHTML = '<div style="flex:1;font-size:13px;font-weight:800;line-height:1.45">كارتك <b style="color:#f7d05a">' + esc(PENDCARD) + '</b> مستني يتفعّل.<br><span style="font-weight:600;opacity:.85">نزّل تطبيق القبطان وافتح نفس اللينك عشان الكارت يتربط بحسابك.</span></div>'
      + '<a href="download.html?card=' + encodeURIComponent(PENDCARD) + '" style="flex:none;background:linear-gradient(135deg,#f7d05a,#e0ac25);color:#071b31;text-decoration:none;font-weight:900;font-size:13px;padding:11px 14px;border-radius:12px">نزّل التطبيق</a>'
      + '<button type="button" aria-label="قفل" id="cardbanx" style="flex:none;background:transparent;border:0;color:#9fb3c8;font-size:18px;font-weight:800;padding:4px 2px">✕</button>';
    document.body.appendChild(b);
    b.querySelector('#cardbanx').addEventListener('click', () => b.remove());
  } catch (e) {}
}
function openBind(pre) {
  const old = document.getElementById('loysheet'); if (old) old.remove();
  const d = document.createElement('div'); d.id = 'loysheet';
  d.innerHTML = '<div class="lsheet"><div class="lscard">'
    + '<div class="lshd"><b>🎫 اربط كارت القبطان</b><button type="button" class="lsx" data-loyx="1" aria-label="قفل">✕</button></div>'
    + '<div style="padding:2px 4px 0;text-align:center;font-size:13px;color:#5a6b7d;font-weight:700">اكتب الكود اللي مطبوع على الكارت</div>'
    + '<style>#bindcode::placeholder{color:#a9bccf;font-weight:700}</style>'
    + '<input id="bindcode" autocomplete="off" autocapitalize="characters" placeholder="QB-0001" value="' + esc(pre || '') + '" style="width:100%;box-sizing:border-box;margin:10px 0 4px;padding:13px;border:2px solid #d9a93a;border-radius:12px;text-align:center;font-family:inherit;font-size:18px;font-weight:800;direction:ltr;background:#fff;color:#0b2a4a">'
    + '<div id="bindmsg" style="min-height:18px;text-align:center;font-size:13px;font-weight:800;color:#b3261e;margin:2px 0 8px"></div>'
    + '<button type="button" class="lsgo" id="bindgo">اربط الكارت</button>'
    + '<button type="button" class="lsgo" data-loyx="1" style="background:#eef3f8;color:#0b2a4a">بعدين</button>'
    + '</div></div>';
  document.body.appendChild(d);
  const inp = d.querySelector('#bindcode'), b = d.querySelector('#bindgo'), m = d.querySelector('#bindmsg');
  try { setTimeout(() => { inp.focus(); }, 120); } catch (e) {}
  b.addEventListener('click', async () => {
    const c = String(inp.value || '').trim().toUpperCase();
    if (c.length < 4) { m.textContent = 'اكتب الكود كامل'; return; }
    b.disabled = true; b.textContent = 'بيتربط...'; m.textContent = '';
    const res = await bindCard(c, String((info && info.phone) || '').replace(/\D/g, ''));
    b.disabled = false; b.textContent = 'اربط الكارت';
    if (res === 'ok' || res === 'already') { d.remove(); return; }
    m.textContent = res === 'used' ? 'الكارت ده مستعمل على حساب تاني' : res === 'bad' ? 'الكود مش صح — راجع الكود اللي على الكارت' : 'مفيش اتصال، جرّب تاني';
  });
}
function loySheetHtml() {
  if (!LOY || !LOY.on) return '';
  const filled = Math.min(10, +LOY.filled || 0), full = filled >= 10;
  let cells = '';
  for (let i = 0; i < 10; i++) cells += '<i class="ls2slot' + (i < filled ? ' on' : '') + '">' + (i < filled ? loyStamp() : '') + '</i>';
  const rw = esc(LOY.reward || 'هدية');
  const ttl = esc(LOY.title || 'كارت القبطان');
  const lastLbl = (LOY.last && LOY.last.label) ? esc(LOY.last.label) : '';
  const lastAt = (LOY.last && LOY.last.at) ? fmtDate(LOY.last.at) : '';
  return '<div class="lsheet" id="loysheet"><div class="lscard">'
    + '<div class="lshd"><b>🎫 ' + ttl + '</b><button type="button" class="lsx" data-loyx="1" aria-label="قفل">✕</button></div>'
    + '<div class="lsbig">' + cells + '</div>'
    + '<div class="lsrow"><span>الطلبات الفاضلة</span><b>' + (full ? '٠ — كارتك كامل' : (10 - filled) + ' طلب') + '</b></div>'
    + '<div class="lsrow"><span>كود الكارت</span><b>' + esc(LOY.card || '—') + '</b></div>'
    + '<div class="lsrow"><span>اسم الهدية</span><b>' + rw + '</b></div>'
    + '<div class="lsrow"><span>آخر هدية اتاخدت</span><b>' + (lastLbl ? (lastLbl + (lastAt ? ' · ' + lastAt : '')) : 'لسه مفيش') + '</b></div>'
    + (full ? '<div class="lsnote">🎉 كارتك كامل — ' + rw + ' هتتسجل مع طلبك الجاي مجاناً</div>' : '')
    + '<button type="button" class="lsgo" id="loyshare" style="background:linear-gradient(135deg,#f7d05a,#e0ac25);color:#071b31;margin-bottom:8px">📤 شارك كارتك</button>'
    + '<div id="loyprev" style="text-align:center"></div>'
    + '<button type="button" class="lsgo" data-loyx="1">تمام</button>'
    + '</div></div>';
}
function openLoy() {
  const old = document.getElementById('loysheet'); if (old) old.remove();
  if (!LOY || !LOY.on) { try { loadLoyalty().then(() => openLoy()); } catch (e) {} return; }
  const d = document.createElement('div');
  d.innerHTML = loySheetHtml();
  const el = d.firstChild; if (!el) return;
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
}
function loyBtnSync() { const b = document.getElementById('loytab'); if (b) b.hidden = !(LOY && LOY.on); }
function closeLoy() {
  const s = document.getElementById('loysheet'); if (s) s.remove();
  document.body.style.overflow = '';
}
document.addEventListener('click', e => {
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('[data-loyx]')) { e.preventDefault(); closeLoy(); return; }
  if (t.closest('[data-loybind]')) { e.preventDefault(); openBind(PENDCARD); return; }
  if (t.closest('[data-loy],[data-loybtn]')) { e.preventDefault(); openLoy(); }
}, true);
(function () {
  const nav = document.querySelector('.tabs');
  if (!nav || document.getElementById('loytab')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'loytab'; b.setAttribute('data-loybtn', '1'); b.textContent = '🎫 كارت القبطان'; b.hidden = true;
  nav.appendChild(b);
})();
const wOkMin = () => { const m = +((WHEEL && WHEEL.min) || 0); return m <= 0 || total() >= m; };
const rp = async (n, b) => { try { const r = await fetch(SUPA_URL + '/rest/v1/rpc/' + n, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
(function () { const m = /[?&]ref=([A-Za-z0-9]+)/.exec(location.search); if (m) { try { localStorage.setItem('refcode', JSON.stringify(m[1].toUpperCase())); } catch (e) {} } })();

/* ===== عجلة الحظ ===== */
async function loadWheelState() {
  const ph = String(info.phone || (store.get('reg', {}) || {}).phone || '').replace(/\D/g, '');
  if (ph.length < 10) { WHEEL = null; return; }
  const r = await rp('wheel_state', { p_phone: ph, p_total: total() });
  WHEEL = (r && typeof r.on !== 'undefined') ? r : null;
  if (det === null && (tab === 'shop' || tab === 'cart' || tab === 'invite')) render(true);
}
function wheelBanner() {
  if (!WHEEL || !WHEEL.on || !WHEEL.day_ok) return '';
  const p = WHEEL.open_prize;
  if (p) return '<button type="button" class="wbanner won" data-wheel="1"><span class="wbi">🎉</span><span class="wbt"><b>مبروك! كسبت ' + esc(p.label) + '</b><small>' + (p.kind === 'gift' ? 'الهدية هتتسجل مع طلبك الجاي' : 'الخصم هيتطبق على طلبك الجاي أوتوماتيك') + '</small></span><i>‹</i></button>';
  if ((WHEEL.left || 0) <= 0) {
    return '<div class="wbanner locked"><span class="wbi">🎡</span><span class="wbt"><b>لفيت قبل كده</b><small>الجايزة اللي كسبتها مستنياك على طلبك الجاي</small></span></div>';
  }
  const wmin = +(WHEEL.min || 0);
  if ((+WHEEL.invite_spins || 0) > 0 && wmin > 0 && !wOkMin()) {
    return '<button type="button" class="wbanner" data-wheel="1"><span class="wbi">🎡</span><span class="wbt"><b>عندك لفة من دعواتك</b><small>لفة مستنية من دعواتك — الف العجلة واكسب جايزة</small></span><i>‹</i></button>';
  }
  if (wmin > 0 && !wOkMin()) {
    const t = total(), need = Math.max(0, wmin - t);
    return '<div class="wbanner locked"><span class="wbi">🔒</span><span class="wbt"><b>عجلة الحظ بتفتح لما سلة طلبك توصل ' + wmin + ' ج.م</b><small>' + (t > 0 ? 'سلتك دلوقتي ' + t + ' ج.م — فاضل ' + need + ' ج.م وتلف' : 'ضيف ' + wmin + ' ج.م للسلة، وبعدها تقدر تلف وتكسب خصم') + '</small></span></div>';
  }
  if ((WHEEL.left || 0) <= 0) return '';
  return '<button type="button" class="wbanner" data-wheel="1"><span class="wbi">🎡</span><span class="wbt"><b>' + esc(WHEEL.title || 'عجلة الحظ') + '</b><small>' + esc(WHEEL.sub || 'لف العجلة واكسب خصم على طلبك') + '</small></span><i>‹</i></button>';
}
function wAutoMaybe() {
  if (!WHEEL || !WHEEL.on || !WHEEL.day_ok) return;
  const wmin = +(WHEEL.min || 0);
  if (wmin <= 0) return;
  const t = total();
  const ov = document.getElementById('wovl');
  if (t < wmin) {
    WAUTO = false;
    if (ov && !WSPIN) { ov.remove(); }
    return;
  }
  if (WAUTO || WHEEL.open_prize || (WHEEL.left || 0) <= 0 || !wOkMin()) return;
  WAUTO = true;
  setTimeout(function () {
    if (!document.getElementById('wovl') && tab === 'cart' && (WHEEL.left || 0) > 0) openWheel();
  }, 350);
}
(function () {
  if (document.getElementById('wlab-css')) return;
  const st = document.createElement('style');
  st.id = 'wlab-css';
  st.textContent = '.wlab{padding-top:46px}.wlab span{max-width:72px}';
  document.head.appendChild(st);
})();
function wFitName(label) {
  const s0 = String(label == null ? '' : label).trim();
  if (!s0) return { lines: ['—'], fs: 14 };
  const cap = 13;
  let lines = null;
  if (s0.length <= 9) lines = [s0];
  else {
    const ws = s0.split(/\s+/);
    let best = null, bestMax = 1e9;
    for (let k = 1; k < ws.length; k++) {
      const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' ');
      if (a.length > cap || b.length > cap) continue;
      const mx = Math.max(a.length, b.length);
      if (mx < bestMax) { bestMax = mx; best = [a, b]; }
    }
    if (best) lines = best;
    else {
      const ws2 = s0.split(/\s+/);
      let cur = '', out = [];
      for (let k = 0; k < ws2.length; k++) {
        const w = ws2[k];
        if (!cur) cur = w;
        else if ((cur + ' ' + w).length <= cap) cur += ' ' + w;
        else { out.push(cur); cur = w; }
      }
      if (cur) out.push(cur);
      lines = out.length > 2 ? [out[0], out.slice(1).join(' ')] : out;
      lines = lines.map(function (l) {
        if (l.length <= cap) return l;
        const parts = l.split(' ');
        let o = '';
        for (let k = 0; k < parts.length; k++) {
          const q = parts[k];
          if (!o) o = q; else if ((o + ' ' + q).length <= cap - 1) o += ' ' + q; else break;
        }
        if (!o) o = l.slice(0, cap - 1);
        return o + '…';
      });
    }
  }
  const maxLen = Math.max.apply(null, lines.map(function (l) { return l.length; }));
  const fs = maxLen <= 6 ? 15 : maxLen <= 8 ? 13.5 : maxLen <= 10 ? 12.2 : maxLen <= 12 ? 11.2 : 10.4;
  return { lines: lines, fs: fs };
}
function wShort(p) { return p.kind === 'pct' ? (p.value + '%') : p.kind === 'fixed' ? (p.value + ' ج') : p.kind === 'gift' ? '🎁' : 'معلش'; }
function wheelShort(p) {
  const k = String((p && p.kind) || '');
  const v = +(p && p.value) || 0;
  if (k === 'pct') return v + '%';
  if (k === 'fixed') return v + ' ج';
  if (k === 'none') return 'حظ أوفر';
  let t = String((p && p.label) || 'هدية').trim();
  t = t.replace(/حجم\s*\d+\s*(جرام|جم|مل|لتر)?/g, ' ').replace(/\d+\s*(جرام|جم|مل|لتر)?/g, ' ').replace(/\s+/g, ' ').trim();
  const w = t.split(' ').filter(Boolean);
  return w.length ? w.slice(0, 2).join(' ') : 'هدية';
}
const WCOLS = ['#ffffff', '#0e2b4d'];
const WBLB = Array.from({ length: 12 }, (_, i) => '<i style="--i:' + i + '"></i>').join('');
const WAUD = { spin: null, win: null, lose: null, inv: null, stamp: null };
function wPreload() {
  try {
    WAUD.spin = new Audio('wheel-spin.mp3'); WAUD.spin.preload = 'auto'; WAUD.spin.volume = 0.6;
    WAUD.win = new Audio('wheel-win.mp3'); WAUD.win.preload = 'auto'; WAUD.win.volume = 0.8;
    WAUD.lose = new Audio('wheel-lose.mp3'); WAUD.lose.preload = 'auto'; WAUD.lose.volume = 0.55;
    WAUD.inv = new Audio('invite-win.mp3'); WAUD.inv.preload = 'auto'; WAUD.inv.volume = 0.8;
    WAUD.stamp = new Audio('stamp.mp3'); WAUD.stamp.preload = 'auto'; WAUD.stamp.volume = 0.85;
  } catch (e) {}
}
wPreload();
function wPlay(which) {
  try {
    if (bgmMuted()) return;
    const a = WAUD[which]; if (!a) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  } catch (e) {}
}
function openWheel() {
  if (!WHEEL || !WHEEL.on || !WHEEL.day_ok) return;
  const prizes = (WHEEL.prizes || []);
  if (prizes.length < 2) { alert('العجلة لسه مش جاهزة. جرّب بعد شوية.'); return; }
  const n = prizes.length, seg = 360 / n;
  const cols = WCOLS;
  const stops = prizes.map((p, i) => cols[i % cols.length] + ' ' + (i * seg) + 'deg ' + ((i + 1) * seg) + 'deg').join(',');
  const labs = prizes.map((p, i) => {
    const f = wFitName(wheelShort(p));
    const txt = f.lines.map(esc).join('<br>');
    return '<div class="wlab" style="transform:rotate(' + (i * seg + seg / 2) + 'deg)"><span style="transform:rotate(' + (-(i * seg + seg / 2)) + 'deg);color:' + (i % 2 ? '#f7e7a8' : '#0b2a4a') + ';font-size:' + f.fs + 'px;line-height:1.08;display:inline-block;max-width:84px">' + txt + '</span></div>';
  }).join('');
  const ov = document.createElement('div');
  ov.className = 'wovl'; ov.id = 'wovl';
  ov.innerHTML = '<div class="wcard">'
    + '<button type="button" class="wx" data-wclose="1" aria-label="قفل">✕</button>'
    + '<h2>' + esc(WHEEL.title || 'عجلة الحظ') + '</h2>'
    + '<p>' + esc(WHEEL.sub || '') + '</p>'
    + '<div class="wwrap"><div class="wbulbs">' + WBLB + '</div><div class="wptr"><i></i></div><div class="wface" id="wface" style="background:conic-gradient(from 0deg,' + stops + ');transform:rotate(' + WROT + 'deg)">'
    + '<div class="whub"><img src="logo.jpg" alt=""></div>' + labs + '</div></div>'
    + '<button type="button" class="wgo" id="wgo">لف العجلة</button>'
    + '<div class="wmsg" id="wmsg"></div>'
    + '<small class="wfoot">الخصم بيتحسب على إجمالي المنتجات، وبيتطبق مرة واحدة على أول طلب بعد الفوز.</small>'
    + '</div>';
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const face = ov.querySelector('#wface');
  face.style.transform = 'rotate(' + WROT + 'deg)';
  ov.querySelector('#wgo').addEventListener('click', () => spinWheel(prizes, n, seg, face));
}
const WSTOP = 3050;
async function spinWheel(prizes, n, seg, face) {
  if (WSPIN) return;
  if (!prizes || !prizes.length) {
    prizes = (WHEEL && WHEEL.prizes) || []; n = prizes.length; seg = 360 / n;
    face = document.getElementById('wface');
  }
  if (!face || prizes.length < 2) return;
  const ph = String(info.phone || (store.get('reg', {}) || {}).phone || '').replace(/\D/g, '');
  const btn = document.getElementById('wgo'), msg = document.getElementById('wmsg');
  WSPIN = true; if (btn) { btn.disabled = true; btn.textContent = 'بتلف...'; }
  wPlay('spin');
  const r = await rp('wheel_spin', { p_phone: ph, p_total: total() });
  if (!r || !r.ok) {
    WSPIN = false; if (btn) { btn.disabled = false; btn.textContent = 'لف العجلة'; }
    try { if (WAUD.spin) WAUD.spin.pause(); } catch (e) {}
    const m = String((r && r.message) || '');
    if (msg) msg.textContent = /min_order/.test(m) ? 'العجلة بتفتح بعد طلب ' + (+(WHEEL && WHEEL.min) || 0) + ' ج.م أو أكتر.' : /limit/.test(m) ? 'لفيت قبل كده. الخصم اللي كسبته مستنيك على طلبك الجاي.' : /not today|off/.test(m) ? 'العجلة مقفولة دلوقتي.' : 'مش عارف ألف دلوقتي. جرّب تاني.';
    return;
  }
  const idx = prizes.findIndex(p => p.id === r.prize.id);
  const i = idx < 0 ? 0 : idx;
  const targetMod = (360 - (i * seg + seg / 2) + 360) % 360;
  const cur = ((WROT % 360) + 360) % 360;
  const delta = ((targetMod - cur) + 360) % 360;
  WROT += 360 * 5 + delta;
  face.style.transform = 'rotate(' + WROT + 'deg)';
  setTimeout(async () => {
    WSPIN = false;
    if (btn) { btn.disabled = false; btn.textContent = 'تمام'; }
    const p = r.prize;
    // جرس المكسب جوه ملف اللفة نفسه — بنقطع الصوت ونشغّل صوت الخسارة بس لو النتيجة «معلش»
    if (p.kind === 'none') { try { if (WAUD.spin) WAUD.spin.pause(); } catch (e) {} wPlay('lose'); }
    if (p.kind === 'none') { if (msg) msg.textContent = 'معلش، المرة الجاية 🍀'; }
    else if (p.kind === 'gift') { if (msg) msg.innerHTML = 'مبروك! كسبت <b>' + esc(p.label) + '</b> — هتتسجل مع طلبك الجاي 🎁';  }
    else { if (msg) msg.innerHTML = 'مبروك! كسبت <b>' + esc(p.label) + '</b> — هيتطبق على طلبك الجاي.';  }
    const inInv = !!(btn && btn.closest('.iwheel'));
    if (btn) btn.onclick = () => {
      if (inInv) { INV = null; loadInvite(); loadWheelState(); return; }
      const o = document.getElementById('wovl'); if (o) { o.classList.remove('on'); setTimeout(() => o.remove(), 250); }
      loadWheelState();
    };
    await loadWheelState();
  }, WSTOP + 60);
}
async function loadCredit() { const ph = (info.phone || '').replace(/\D/g, ''); if (ph.length < 10 || ph === CREDPH) return; CREDPH = ph; const r = await rp('ref_credit', { p_phone: ph }); const n = r && r.available > 0 ? 1 : 0; if (n !== CREDIT) { CREDIT = n; if (tab === 'cart' && det === null) render(true); } }
let PAY = store.get('pay', 'cash'); if (PAY !== 'vodafone') PAY = 'cash';
let SLOT = store.get('slot', '') || '';
const SLOT_H = [10,11,12,13,14,15,16,17,18,19,20,21,22];
function slotList() {
  const out = []; const now = Date.now(); const b = new Date();
  for (let d = 0; d < 3 && out.length < 24; d++) {
    for (const h of SLOT_H) {
      const t = new Date(b.getFullYear(), b.getMonth(), b.getDate() + d, h, 0, 0, 0);
      if (t.getTime() - now < 50 * 60 * 1000) continue;
      out.push({ t: t, d: d, h: h });
      if (out.length >= 18) break;
    }
  }
  return out;
}
const AR_H = ['١٢','١','٢','٣','٤','٥','٦','٧','٨','٩','١٠','١١'];
function slotLabel(x) {
  const h = x.h, nm = h < 12 ? 'الصبح' : h < 16 ? 'الظهر' : h < 19 ? 'العصر' : 'بالليل';
  const h12 = h > 12 ? h - 12 : h;
  const pre = x.d === 0 ? 'النهاردة' : x.d === 1 ? 'بكرة' : 'بعد بكرة';
  return pre + ' — ' + AR_H[h12 % 12] + ' ' + nm;
}
function slotOpts() {
  return '<option value="">من غير تحديد</option>' + slotList().map(x => {
    const v = x.t.toISOString();
    return '<option value="' + v + '"' + (SLOT === v ? ' selected' : '') + '>' + slotLabel(x) + '</option>';
  }).join('');
}
let CTMR = null, CLAST = '';
function cartReport() {
  try {
    if (!PRODUCTS.length) return;
    const did = localStorage.getItem('did') || ''; if (!did) return;
    const L = lines(); const n = L.reduce((s, x) => s + x.q, 0); const tot = Math.round(L.reduce((s, x) => s + x.q * x.price, 0));
    const key = n + ':' + tot; if (key === CLAST) return; CLAST = key;
    const ph = String((store.get('reg', {}) || {}).phone || (store.get('info', {}) || {}).phone || '').replace(/[^0-9]/g, '');
    const fn = n > 0 ? 'cart_touch' : 'cart_clear';
    const body = n > 0 ? { p_did: did, p_items: n, p_total: tot, p_phone: ph } : { p_did: did };
    fetch(SUPA_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  } catch (e) {}
}
function cartSync(now) {
  try { clearTimeout(CTMR); if (now) { cartReport(); return; } CTMR = setTimeout(cartReport, 4000); } catch (e) {}
}
let ADS = [], ADI = 0, ADTIMER = null, ADSEEN = {};
async function loadAds() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/ads_active', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: '{}' });
    const d = await r.json();
    ADS = Array.isArray(d) ? d : [];
  } catch (e) { ADS = []; }
  if (tab === 'shop' && det === null) { try { paintAds(); } catch (e) {} }
}
function adHref(a) { return a.link ? String(a.link) : (a.phone ? 'https://wa.me/' + String(a.phone).replace(/[^0-9]/g, '') : ''); }
function adHit(id, kind) {
  try { fetch(SUPA_URL + '/rest/v1/rpc/ad_hit', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: +id, p_kind: kind }) }).catch(() => {}); } catch (e) {}
}
function paintAds() {
  const box = document.getElementById('adstrip');
  if (ADTIMER) { clearInterval(ADTIMER); ADTIMER = null; }
  if (!box) return;
  if (!ADS.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
  box.style.display = 'block';
  const show = () => {
    const el = document.getElementById('adstrip');
    if (!el) { if (ADTIMER) { clearInterval(ADTIMER); ADTIMER = null; } return; }
    const a = ADS[ADI % ADS.length]; ADI++;
    const href = adHref(a);
    el.innerHTML = '<a class="adc" ' + (href ? 'href="' + esc(href) + '" target="_blank" rel="noopener" ' : '') + 'data-adclick="' + a.id + '">'
      + (a.img ? '<img src="' + esc(a.img) + '" alt="">' : '<span class="adico">📣</span>')
      + '<span class="adt"><b>' + esc(a.title || '') + '</b>' + (a.sub ? '<small>' + esc(a.sub) + '</small>' : '') + '<span class="adlbl">إعلان</span></span>'
      + '<i class="adgo">‹</i></a>';
    if (!ADSEEN[a.id]) { ADSEEN[a.id] = 1; adHit(a.id, 'view'); }
  };
  show();
  if (ADS.length > 1) ADTIMER = setInterval(show, 6000);
}
let PRAT = {}, PBOUGHT = [], PRATED = {};
function ratLine(p, big) {
  const r = PRAT[p.id]; if (!r || !r.n) return '';
  const avg = (Math.round((+r.avg) * 10) / 10).toFixed(1);
  const full = Math.max(0, Math.min(5, Math.round(+r.avg)));
  if (big) {
    return '<div class="ratebig"><span class="rbs">' + '★'.repeat(full) + '<i>' + '★'.repeat(5 - full) + '</i></span>'
      + '<b>' + avg + '</b><span class="rbm">من 5</span><span class="rbn">— من ' + r.n + ' عميل</span></div>';
  }
  return '<div class="rateline">★ ' + avg + '<span>(' + r.n + ')</span></div>';
}
async function loadRatings() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/product_ratings_all', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: '{}' });
    const d = await r.json();
    if (Array.isArray(d)) { PRAT = {}; d.forEach(x => { PRAT[+x.product_id] = { avg: +x.avg, n: +x.n }; }); }
  } catch (e) {}
}
async function loadMyRatings() {
  try {
    const ph = String((store.get('reg', {}) || {}).phone || (store.get('info', {}) || {}).phone || '').replace(/[^0-9]/g, '');
    if (ph.length < 10) return;
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/my_rating_data', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: ph }) });
    const d = await r.json();
    if (d && !d.code) { PBOUGHT = (d.bought || []).map(Number); PRATED = d.rated || {}; }
  } catch (e) {}
}
async function rateProduct(pid, stars) {
  try {
    const ph = String((store.get('reg', {}) || {}).phone || (store.get('info', {}) || {}).phone || '').replace(/[^0-9]/g, '');
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/rate_product', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: ph, p_product_id: pid, p_stars: stars }) });
    const d = await r.json();
    if (d && d.ok) { PRATED[pid] = stars; PRAT[pid] = { avg: +d.avg, n: +d.n }; render(true); }
    else alert('التقييم متاح بعد ما يوصلك المنتج وتأكده.');
  } catch (e) {}
}
function rateWidget(p) {
  if (PBOUGHT.indexOf(p.id) < 0) return '';
  const cur = +PRATED[p.id] || 0;
  return '<div style="margin:10px 0;display:flex;align-items:center;gap:4px;flex-wrap:wrap"><span style="font-size:13px;font-weight:800;color:#0b2a4a">' + (cur ? 'تقييمك:' : 'قيّم المنتج:') + '</span>' + [1,2,3,4,5].map(n => '<button type="button" data-ratep="' + p.id + '" data-stars="' + n + '" aria-label="' + n + ' نجوم" style="background:none;border:0;padding:0 1px;font-size:24px;line-height:1;cursor:pointer;color:' + (cur >= n ? '#e0a800' : '#cfcfcf') + '">★</button>').join('') + '</div>';
}
let VF = store.get('vf', '01028540358');
const vfLine = () => `للدفع عبر فودافون كاش، حوّل إجمالي طلبك على الرقم التالي، ونتشرف بخدمتك 🌹<div style="margin-top:6px"><b dir="ltr">${esc(VF)}</b> <button type="button" class="vfcopy" data-copy="${esc(VF)}">نسخ</button></div>`;
const payLabel = p => p === 'vodafone' ? 'فودافون كاش' : 'كاش عند الاستلام';
const THX = 'سعداء بخدمة حضرتك 🌹';
async function loadFee() { try { const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=key,value&key=in.(delivery_fee,vodafone_number,delivery_areas,delivery_fee_area,call_phone,call_hours)', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } }); const d = await r.json(); if (!Array.isArray(d)) return; d.forEach(x => { if (x.key === 'delivery_fee') { const v = parseFloat(x.value); if (!isNaN(v)) { FEE = v; store.set('fee', v); } } if (x.key === 'vodafone_number') { VF = (x.value || '').trim(); store.set('vf', VF); } if (x.key === 'delivery_areas') { AREAS = String(x.value || '').split(/[\n,\u060C;\u061B]+/).map(s => s.trim()).filter(Boolean); store.set('areas', AREAS); } if (x.key === 'delivery_fee_area') { const v = parseFloat(x.value); if (!isNaN(v)) { AREAFEE = v; store.set('areafee', v); } } if (x.key === 'call_phone') { CALLP = String(x.value || '').trim(); store.set('callp', CALLP); } if (x.key === 'call_hours') { CALLH = String(x.value || '').trim(); store.set('callh', CALLH); } }); render(true); } catch (e) {} }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ck = (p, c) => c ? p.id + '~' + c : '' + p.id;
const sellable = p => !!(p && ((p.sizes && p.sizes.length) ? p.sizes.some(z => +z.price > 0) : +p.price > 0));
const sizeOf = (p, n) => { if (!p || !p.sizes) return null; for (const z of p.sizes) if (z.name === n) return z; return null; };
const minPrice = p => (p && p.sizes && p.sizes.length) ? Math.min.apply(null, p.sizes.map(z => +z.price || 0)) : (+p.price || 0);
const hasSz = p => !!(p && p.sizes && p.sizes.length);
let SEL = '';
const lines = () => { const out = []; for (const k in cart) { const q = cart[k]; if (!(q > 0)) continue; const i = k.indexOf('~'); const id = +(i < 0 ? k : k.slice(0, i)); const c = i < 0 ? '' : k.slice(i + 1); const p = PRODUCTS.find(x => x.id === id); if (!sellable(p)) continue; const isSz = c.charAt(0) === '#'; const sn = isSz ? c.slice(1) : ''; const sz = isSz ? sizeOf(p, sn) : null; if (isSz && !sz) continue; if (!isSz && (p.opts ? !p.opts.choices.includes(c) : c)) continue; const price = sz ? (+sz.price || 0) : p.price; if (!(price > 0)) continue; out.push({ k, p, c, q, id, sz, opt: sz ? sn : c, sub: sz ? ('الحجم: ' + sn) : (c ? (p.opts.title + ': ' + c) : ''), name: sz ? `${p.name} (${sn})` : (c ? `${p.name} (${p.opts.title}: ${c})` : p.name), price, img: p.img || p.poster || '' }); } return out; };
const count = () => lines().reduce((s, l) => s + l.q, 0);
const total = () => lines().reduce((s, l) => s + l.q * l.price, 0);
const pq = p => lines().filter(l => l.id === p.id).reduce((s, l) => s + l.q, 0);
let VFIMG = '';
function vfPick(f) {
  const im = new Image(), rd = new FileReader();
  rd.onload = () => { im.onload = () => {
    const max = 800, k = Math.min(1, max / Math.max(im.width, im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width * k) || 1; c.height = Math.round(im.height * k) || 1;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    VFIMG = c.toDataURL('image/jpeg', 0.6);
    const th = document.getElementById('vf-thumb');
    if (th) th.innerHTML = '<img src="' + VFIMG + '" style="max-width:130px;border-radius:10px;margin-top:8px;border:1.5px solid #d9a93a">';
  }; im.src = rd.result; };
  rd.readAsDataURL(f);
}
document.addEventListener('change', e => { if (e.target && e.target.id === 'vf-img' && e.target.files && e.target.files[0]) vfPick(e.target.files[0]); });
function change(k, d) {
  const K = String(k || ''), i = K.indexOf('~'), id = +(i < 0 ? K : K.slice(0, i));
  if (d > 0) {
    const p = PRODUCTS.find(x => x.id === id);
    if (p) {
      if (!sellable(p)) { note('المنتج ده غير متاح حاليًا'); return; }
      if (hasSz(p)) { const c = i < 0 ? '' : K.slice(i + 1); const sz = c.charAt(0) === '#' ? sizeOf(p, c.slice(1)) : null; if (!sz) { note('اختار الحجم الأول'); openP(p.id); return; } }
      else if (p.opts) { const c = i < 0 ? '' : K.slice(i + 1); if (!c || p.opts.choices.indexOf(c) < 0) { note('اختار ' + p.opts.title + ' الأول'); openP(p.id); return; } }
    }
  }
  cart[k] = Math.max(0, (cart[k] || 0) + d); store.set('cart', cart); render(true); cartSync();
}
function badge() { const b = $('#badge'); b.hidden = count() === 0; b.textContent = count(); const ob = $('#obadge'); if (ob) { const n = MYDATA ? MYDATA.length : MYO.length; ob.hidden = n === 0; ob.textContent = n; } }
function ctl(p, isDet) {
  if (!sellable(p)) return '<button class="add dis" type="button" disabled>غير متاح</button>';
  if (hasSz(p)) {
    if (!isDet) { const n = pq(p); return `<button class="add" data-open="${p.id}">${n ? 'في السلة (' + n + ') ‹' : 'اختار الحجم'}</button>`; }
    const k = SEL ? ck(p, '#' + SEL) : '', n = k ? (cart[k] || 0) : 0;
    return !SEL ? `<button class="add dis" type="button" disabled>اختار الحجم الأول</button>` : n === 0 ? `<button class="add" data-add="${esc(k)}">أضف للسلة</button>` : `<div class="step"><button data-dec="${esc(k)}" aria-label="نقص">−</button><bdi>${n}</bdi><button data-inc="${esc(k)}" aria-label="زود">+</button></div>`;
  }
  if (p.opts) {
    if (!isDet) { const n = pq(p); return `<button class="add" data-open="${p.id}">${n ? 'في السلة (' + n + ') ‹' : 'اختار ' + esc(p.opts.title)}</button>`; }
    const k = SEL ? ck(p, SEL) : '', n = k ? (cart[k] || 0) : 0;
    const chips = `<div class="opts"><div class="ot">${esc(p.opts.title)} <i>(لازم تختار)</i></div><div class="och">${p.opts.choices.map(c => `<button type="button" class="optc${SEL === c ? ' on' : ''}" data-sel="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>`;
    return chips + (!SEL ? `<button class="add dis" type="button" disabled>اختار ${esc(p.opts.title)} الأول</button>` : n === 0 ? `<button class="add" data-add="${esc(k)}">أضف للسلة</button>` : `<div class="step"><button data-dec="${esc(k)}" aria-label="نقص">−</button><bdi>${n}</bdi><button data-inc="${esc(k)}" aria-label="زود">+</button></div>`);
  }
  const n = cart[p.id] || 0;
  return n === 0 ? `<button class="add" data-add="${p.id}">أضف للسلة</button>`
    : `<div class="step"><button data-dec="${p.id}" aria-label="نقص">−</button><bdi>${n}</bdi><button data-inc="${p.id}" aria-label="زود">+</button></div>`;
}
const offOn = p => !!(p.offer && p.price > 0 && (!p.until || p.until > Date.now()));
try { const st = document.createElement('style'); st.textContent = '.dimg{position:relative;background:transparent;text-align:center;border-radius:14px;overflow:hidden}.dimg img{display:inline-block;width:auto;max-width:100%;max-height:66vh;height:auto;object-fit:contain;background:#fff;border-radius:14px}.pw img{object-fit:cover}.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0 8px}.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;aspect-ratio:1/1;padding:8px 4px;border-radius:18px;background:linear-gradient(160deg,#12253f,#0a1729);border:1px solid rgba(201,162,39,.5);color:#fff;box-shadow:0 6px 16px rgba(0,0,0,.35)}.tile svg{width:52px;height:52px}.tile b{font-size:13px;font-weight:800;text-align:center;line-height:1.3}.backrow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0}.seccur{font-size:13px;font-weight:800;color:#c9a227}.cdown{display:block;text-align:right;clear:both;margin:6px 0 0;padding:5px 10px;border-radius:10px;background:#fff6d9;border:1px solid #e9c964;color:#7a5c00;font-weight:800;font-size:12.5px}.cd2{margin:2px 0 6px;font-size:11.5px;font-weight:800;color:#8a6a10}.offcd{position:absolute;bottom:8px;inset-inline-start:8px;z-index:4;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:900;color:#7a5c00;background:#fff6d9;border:1px solid #e9c964;white-space:nowrap}'; document.head.appendChild(st); } catch (e) {}
function offLeft(ms) {
  if (ms <= 0) return '';
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return 'باقي ' + d + ' يوم' + (h % 24 ? ' و' + (h % 24) + ' ساعة' : '');
  if (h > 0) return 'باقي ' + h + ' ساعة' + (m % 60 ? ' و' + (m % 60) + ' دقيقة' : '');
  return 'باقي ' + Math.max(1, m) + ' دقيقة';
}
function offPct(p) { return offOn(p) && p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0; }
function pname(s){ try { return String(s).replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}\u{2600}-\u{27BF}]/gu,'').replace(/\s+/g,' ').trim(); } catch(e){ return String(s); } }
let FAV = store.get('fav', []) || [];
if (!Array.isArray(FAV)) FAV = [];
let FAVDROP = null;
const isFav = id => FAV.indexOf(+id) > -1;
function favPaint() { try { document.querySelectorAll('[data-fav]').forEach(b => { const on = isFav(b.dataset.fav); b.classList.toggle('on', on); b.textContent = on ? '♥' : '♡'; }); } catch (e) {} }
function toggleFav(id) {
  id = +id;
  const i = FAV.indexOf(id);
  if (i > -1) FAV.splice(i, 1); else FAV.push(id);
  store.set('fav', FAV);
  favPush(id, i < 0);
  favPaint();
  if (tab === 'fav') render(true);
}
let FAVPH = '';
function favPhone() {
  const p = String(((store.get('reg', {}) || {}).phone) || ((store.get('info', {}) || {}).phone) || '').replace(/\D/g, '');
  return p.length >= 10 ? p : '';
}
function favPush(id, on) {
  const ph = favPhone(); if (!ph) return;
  try {
    fetch(SUPA_URL + '/rest/v1/rpc/fav_set', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: ph, p_pid: +id, p_on: !!on }) }).catch(() => {});
  } catch (e) {}
}
async function loadFavs() {
  const ph = favPhone(); if (!ph || ph === FAVPH) return;
  FAVPH = ph;
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/fav_list', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: ph }) });
    const d = await r.json();
    if (!Array.isArray(d)) return;
    const db = d.map(Number).filter(n => n > 0);
    if (db.length) {
      const same = db.length === FAV.length && db.every(x => FAV.indexOf(x) > -1);
      if (!same) { FAV = db; store.set('fav', FAV); favPaint(); if (tab === 'fav') render(true); }
    } else if (FAV.length) {
      FAV.forEach(x => favPush(x, true));
    }
  } catch (e) {}
}
function favCheck() {
  try {
    if (!FAV.length) return;
    const seen = store.get('favp', {}) || {};
    const next = Object.assign({}, seen);
    let drop = null;
    FAV.forEach(id => {
      const p = PRODUCTS.find(x => x.id === id);
      if (!p || !sellable(p)) return;
      const cur = hasSz(p) ? minPrice(p) : (+p.price || 0);
      if (!(cur > 0)) return;
      const old = +seen[id] || 0;
      if (old > 0 && cur < old && !drop) drop = { p: p, old: old, cur: cur };
      next[id] = cur;
    });
    store.set('favp', next);
    if (!drop) return;
    FAVDROP = drop;
    render(true);
    try {
      if (window.Notification && Notification.permission === 'granted') new Notification('سعر نزل في المفضلة ❤️', { body: pname(drop.p.name) + ' بقى ' + drop.cur + ' ج.م بدل ' + drop.old, icon: 'icon-192.png', dir: 'rtl', tag: 'fav' + drop.p.id });
    } catch (e) {}
  } catch (e) {}
}
function favBanner() {
  if (!FAVDROP) return '';
  const d = FAVDROP;
  return '<div class="favdrop"><button type="button" class="favgo" data-open="' + d.p.id + '"><b>🎉 سعر ' + esc(pname(d.p.name)) + ' نزل</b><small>' + money(d.cur) + ' بدل ' + money(d.old) + ' — من المفضلة</small></button><button type="button" class="favx" data-favx="1" aria-label="قفل">✕</button></div>';
}
function favView() {
  const list = PRODUCTS.filter(p => isFav(p.id));
  let h = '<div class="sec"><span>❤️ المفضلة</span><em>' + (list.length ? list.length + ' منتج' : '') + '</em></div>';
  if (!list.length) h += '<div class="empty">لسه مضفتش حاجة — دوس على القلب ♡ في أي منتج وهتلاقيه هنا.<br><button class="go" data-tab="shop">اتفرج على المنتجات</button></div>';
  else h += '<div class="grid" id="grid">' + list.map(cardHtml).join('') + '</div>';
  view.innerHTML = h;
  favPaint();
}
function cardHtml(p) {
  const off = offOn(p), pct = offPct(p);
  return `<div class="card${pq(p) > 0 ? ' in' : ''}${off ? ' off' : ''}" data-open="${p.id}"><div class="pw"><button type="button" class="favb${isFav(p.id) ? ' on' : ''}" data-fav="${p.id}" aria-label="المفضلة">${isFav(p.id) ? '♥' : '♡'}</button>${off ? `<span class="offb">عرض${pct > 0 ? ' −' + pct + '%' : ''}</span>` : ''}${p.video ? `<img class="pimg ph" data-pimg="${p.id}"${(p.img || p.poster) ? ` src="${esc(p.img || p.poster)}" alt="${esc(pname(p.name))}"` : ' alt=""'}><video class="pvid" data-pvid="${p.id}" data-vsrc="${esc(p.video)}" muted loop playsinline preload="none"></video><span class="vplay">▶</span>` : `<img class="pimg ph" data-pimg="${p.id}"${p.img ? ` src="${p.img}" alt="${esc(pname(p.name))}"` : ' alt=""'}>`}</div>
  <div class="t">${esc(pname(p.name))}</div>${ratLine(p)}${(()=>{const l=p.desc?String(p.desc.intro||'').split('\n').map(s=>s.trim()).filter(Boolean)[0]||'':'';return l?`<div class="ds">${esc(l.replace(/^[✓•]\s*/,''))}</div>`:''})()}${p.detail && p.price > 0 ? `<div class="sz">${esc(p.detail)}</div>` : ''}<div class="more">التفاصيل ‹</div><div class="pr">${sellable(p) ? `${hasSz(p) ? 'من ' : ''}<b>${minPrice(p)}</b> ج.م${off && p.old > p.price && !hasSz(p) ? `<s>${p.old}</s>` : ''}` : '<span class="soon">غير متاح</span>'}</div>${off && p.until ? `<div class="cd2">⏳ ${offLeft(p.until - Date.now())}</div>` : ''}${ctl(p)}</div>`;
}
const TILE_ICONS = {
 'منظفات': '<svg viewBox="0 0 64 64" fill="none" stroke="#c9a227" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M26 6h12v7H26z"/><path d="M24 13h16v6l4 6v29a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V25l4-6z"/><path d="M20 33h24"/><circle cx="32" cy="43" r="5.5"/></svg>',
 'عطور': '<svg viewBox="0 0 64 64" fill="none" stroke="#c9a227" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M20 42h24l-3 12H23z"/><path d="M23 42c0-7 4-11 9-11s9 4 9 11"/><path d="M32 26c-3-4 2-7 0-11"/><path d="M40 24c-2-4 2-6 0-10"/><path d="M16 54h32"/></svg>',
 'شخصية': '<svg viewBox="0 0 64 64" fill="none" stroke="#c9a227" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><rect x="13" y="31" width="38" height="20" rx="9"/><circle cx="26" cy="20" r="5"/><circle cx="39" cy="16" r="3.5"/><path d="M21 39h22"/></svg>'
};
const TILE_TXT = { 'منظفات': 'صابون · جل · مساحيق', 'عطور': 'بخور · معطرات', 'شخصية': 'صابون · عناية' };
let CATON = false;

function tileImg(cat){ const ps = PRODUCTS.filter(p => normCat(p.cat) === cat); const w = ps.find(p => p.img); return {img:(w && w.img) || 'logo.jpg', n:ps.length}; }
const CATEMO = { 'منظفات': '\u{1F9F4}', 'عطور': '\u{1FA94}', 'شخصية': '\u{1F9FC}' };
function tilesOnly(){
  return `<div class="tiles">` + CATS.map(c => { const t = tileImg(c[0]); const em = CATEMO[c[0]] || '\u{1F6CD}\u{FE0F}'; return `<button type="button" class="tile tileE" data-cat="${c[0]}"><span class="emc"><span class="emo">${em}</span></span><b>${c[1].replace(/\s*\S+$/, '')}</b><small>${t.n} منتج</small></button>`; }).join('') + `</div>`;
}
function tilesMore(){
  const off = PRODUCTS.filter(offOn).length ? `<button type="button" class="offbar" data-offjump="1"><span><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="vertical-align:-2px"><path d="M12 2s5 4.3 5 9a5 5 0 0 1-10 0c0-1.6.6-2.9 1.4-3.9.6.9 1 1.9 1.8 2.5-.2-2 .8-5.2 1.8-7.6z" fill="#f5c945"/></svg> عروض شغالة دلوقتي — ${PRODUCTS.filter(offOn).length} منتج عليه خصم</span><i>‹</i></button>` : '';
  const n = PRODUCTS.filter(p => normCat(p.cat) === 'منظفات').length;
  return off + `<div class="sec"><span>منتجات المنظفات</span><em>${n} منتج</em></div><div class="grid" id="grid"></div><div id="empty"></div>`;
}
function tilesBlock(){ return tilesOnly() + tilesMore(); }

function catStrip(){
  return `<div class="ctiles">` + CATS.map(c => { const em = CATEMO[c[0]] || '\u{1F6CD}\u{FE0F}'; const on = normCat(c[0]) === CAT; const t = tileImg(c[0]); return `<button type="button" class="ctile${on ? ' on' : ''}" data-cat="${c[0]}"><span class="emc"><span class="emo">${em}</span></span><b>${c[1].replace(/\s*\S+$/, '')}</b><small>${t.n} منتج</small></button>`; }).join('') + `</div>`;
}

function shop() {
  if (!WHEELLOADED) { WHEELLOADED = true; loadWheelState(); }
  if (!LOYLOADED) { LOYLOADED = true; loadLoyalty(); }
  const showTiles = !CATON && !q.trim() && !OFFONLY;
  view.innerHTML = `${OFFONLY ? '<div class="sec" style="margin-top:8px"><span>🔥 العروض الشغالة</span><em>' + PRODUCTS.filter(offOn).length + ' عرض</em></div>' : ''}${showTiles ? tilesOnly() : catStrip()}<div id="adstrip" style="display:none"></div><div class="askbar"><button type="button" class="asktxt" data-ask="1"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="flex:none"><rect x="3.2" y="7.4" width="17.6" height="12.8" rx="4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="9.2" cy="13.4" r="1.5" fill="currentColor"/><circle cx="14.8" cy="13.4" r="1.5" fill="currentColor"/><path d="M12 4.4V7.4" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="3" r="1.5" fill="currentColor"/></svg><span>اسأل القبطان — إيه أنسب حاجة ليك؟</span></button>${vHas() ? '<button type="button" class="askmic" data-mic="home" aria-label="اطلب بصوتك"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3.4a2.8 2.8 0 0 1 2.8 2.8v5a2.8 2.8 0 0 1-5.6 0v-5A2.8 2.8 0 0 1 12 3.4z"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0"/><path d="M12 17.8v2.8"/><path d="M8.8 20.6h6.4"/></svg></button>' : ''}</div>
  ${favBanner()}${wheelBanner()}${loyaltyCard()}
  ${showTiles ? tilesMore() : `<div class="grid" id="grid"></div><div id="empty"></div>`}
  ${count() ? `<div class="bar"><div><span>${count()} قطعة</span><b>${money(total())}</b></div><button class="go" data-tab="cart">كمّل الطلب</button></div>` : ''}`;
  const qi = $('#q');
  if (qi) qi.addEventListener('input', e => { q = e.target.value; shop(); const n = $('#q'); if (n) { n.focus(); n.setSelectionRange(q.length, q.length); } });
  view.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { OFFONLY = false; const was = CATON; CAT = b.dataset.cat; CATON = true; q = ''; try { if (was) history.replaceState({ c: CAT }, ''); else history.pushState({ c: CAT }, ''); } catch (e) {} shop(); }));
  const bk = view.querySelector('[data-back]'); if (bk) bk.addEventListener('click', () => { CATON = false; OFFONLY = false; shop(); });
  if (showTiles) { const g = $('#grid'); if (g) { const list = PRODUCTS.filter(p => normCat(p.cat) === 'منظفات'); g.innerHTML = list.map(cardHtml).join(''); const em = $('#empty'); if (em) em.innerHTML = list.length ? '' : '<div class="empty">مفيش منتجات في القسم ده لسه</div>'; } }
  else shopGrid();
  try { paintAds(); } catch (e) {}
  try { vidObserve(); } catch (e) {}
}
function shopGrid() {
  const list = PRODUCTS.filter(p => (OFFONLY ? offOn(p) : (CAT === 'الكل' || normCat(p.cat) === CAT)) && (!q.trim() || p.name.includes(q.trim())));
  $('#grid').innerHTML = list.map(cardHtml).join('');
  const ce = $('#cnt'); if (ce) ce.textContent = list.length + ' منتج';
  const em = $('#empty'); if (em) em.innerHTML = list.length ? '' : '<div class="empty">' + (q.trim() ? 'مفيش منتج بالاسم ده' : 'مفيش منتجات في القسم ده لسه') + '</div>';
}
function waLink() {
  const L = lines();
  const msg = ['طلب جديد من تطبيق منظفات القبطان', ...L.map(l => `${l.q} × ${l.name} = ${money(l.price * l.q)}`),
    `إجمالي المنتجات: ${money(total())}`, `خدمة توصيل: ${money(feeNow() - disc())}`, `الإجمالي: ${money(grand())}`, `الدفع: ${payLabel(PAY)}`, `الاسم: ${info.name.trim()}`, `التليفون: ${info.phone.trim()}`, `العنوان (الفيوم): ${info.address.trim()}`, THX].join('\n');
  return `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
}
function ready() { return lines().length > 0 && info.name.trim() && info.phone.trim() && info.address.trim(); }
function cartShareTxt() {
  const L = lines();
  if (!L.length) return '';
  let t = '🛒 سلة من منظفات القبطان:\n';
  L.forEach(l => { t += '• ' + l.p.name + (l.c ? ' (' + l.c + ')' : '') + ' ×' + l.q + ' = ' + money(l.price * l.q) + '\n'; });
  t += '\nإجمالي المنتجات: ' + money(total()) + '\n';
  t += 'اطلب من هنا: https://qobtan.github.io';
  return t;
}
function cartShareHref() { return 'https://wa.me/?text=' + encodeURIComponent(cartShareTxt()); }

/* ===== مشاركة السلة كصورة على واتساب ===== */
let LOGOIMG = null;
function loadLogoImg() {
  return new Promise(res => {
    if (LOGOIMG) return res(LOGOIMG);
    const im = new Image();
    const t = setTimeout(() => res(null), 2500);
    im.onload = () => { clearTimeout(t); LOGOIMG = im; res(im); };
    im.onerror = () => { clearTimeout(t); res(null); };
    im.src = 'logo.jpg';
  });
}
function rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function cartCanvas() {
  const L = lines();
  const W = 1080, pad = 54;
  const navy = '#0b2a4a', navy2 = '#123a63', gold = '#f5c945', cream = '#fffaf0', gray = '#5b6b80', line = '#e6ddc8';
  const bf = 'system-ui, "Noto Naskh Arabic", "Noto Sans Arabic", Tahoma, sans-serif';
  const hf = '"Aref Ruqaa", Cairo, ' + bf;
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  const maxName = W - pad * 2 - 210;
  ctx.font = '700 34px ' + bf;
  const rows = L.map(l => {
    const words = String(l.name).split(' ');
    const ls = []; let cur = '';
    words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxName && cur) { ls.push(cur); cur = w; } else { cur = t; } });
    if (cur) ls.push(cur);
    return { l: l, ls: ls, h: Math.max(104, 44 + ls.length * 44 + 26) };
  });
  const rowsH = rows.reduce((s, r) => s + r.h, 0);
  const headH = 236, titleH = 96, sumH = 320, footH = 120;
  const H = headH + titleH + rowsH + 20 + sumH + footH + 30;
  cv.width = W; cv.height = H;
  ctx.fillStyle = cream; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, W, headH);
  g.addColorStop(0, navy); g.addColorStop(1, navy2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, headH);
  ctx.fillStyle = gold; ctx.fillRect(0, headH - 6, W, 6);
  const lr = 62, lcx = W - pad - lr, lcy = headH / 2;
  ctx.beginPath(); ctx.arc(lcx, lcy, lr + 5, 0, Math.PI * 2); ctx.fillStyle = gold; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(lcx, lcy, lr, 0, Math.PI * 2); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
  if (LOGOIMG) { ctx.save(); ctx.clip(); ctx.drawImage(LOGOIMG, lcx - lr, lcy - lr, lr * 2, lr * 2); ctx.restore(); }
  ctx.restore();
  ctx.direction = 'rtl';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'right';
  ctx.fillStyle = gold; ctx.font = '700 56px ' + hf;
  ctx.fillText('منظفات القبطان', lcx - lr - 34, lcy + 6);
  ctx.fillStyle = 'rgba(255,250,240,.82)'; ctx.font = '600 27px ' + bf;
  ctx.fillText('توصيل داخل الفيوم', lcx - lr - 34, lcy + 48);
  const ty = headH + 62;
  ctx.fillStyle = navy; ctx.font = '800 40px ' + bf; ctx.textAlign = 'right';
  ctx.fillText('سلة الطلب', W - pad, ty);
  ctx.fillStyle = gray; ctx.font = '600 26px ' + bf; ctx.textAlign = 'left';
  ctx.fillText(count() + ' قطعة', pad, ty);
  let y = headH + titleH;
  rows.forEach((r, i) => {
    const l = r.l;
    ctx.textAlign = 'right'; ctx.fillStyle = navy; ctx.font = '700 34px ' + bf;
    r.ls.forEach((ln, j) => ctx.fillText(ln, W - pad, y + 44 + j * 44));
    ctx.fillStyle = gray; ctx.font = '600 26px ' + bf;
    ctx.fillText(l.q + ' × ' + money(l.price), W - pad, y + 44 + r.ls.length * 44 + 6);
    ctx.textAlign = 'left'; ctx.fillStyle = navy; ctx.font = '800 36px ' + bf;
    ctx.fillText(money(l.price * l.q), pad, y + 44);
    y += r.h;
    if (i < rows.length - 1) { ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(pad, y - 12); ctx.lineTo(W - pad, y - 12); ctx.stroke(); ctx.setLineDash([]); }
  });
  const sy = y + 20, sh = sumH - 20;
  ctx.save(); ctx.shadowColor = 'rgba(11,42,74,.10)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rrPath(ctx, pad, sy, W - pad * 2, sh, 28); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  rrPath(ctx, pad, sy, W - pad * 2, sh, 28); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke();
  const dlv = feeNow() - disc();
  const srows = [['إجمالي المنتجات', money(total())], ['خدمة توصيل', dlv > 0 ? money(dlv) : 'مجاني']];
  if (wheelCut()) srows.push(['خصم العجلة', '-' + money(wheelCut())]);
  srows.forEach((r, i) => {
    ctx.textAlign = 'right'; ctx.fillStyle = gray; ctx.font = '700 32px ' + bf;
    ctx.fillText(r[0], W - pad - 28, sy + 58 + i * 52);
    ctx.textAlign = 'left'; ctx.fillStyle = navy; ctx.font = '800 32px ' + bf;
    ctx.fillText(r[1], pad + 28, sy + 58 + i * 52);
  });
  const bh = 84, by = sy + sh - bh - 16;
  const g2 = ctx.createLinearGradient(0, by, 0, by + bh); g2.addColorStop(0, '#f5c945'); g2.addColorStop(1, '#d8a219');
  rrPath(ctx, pad + 14, by, W - pad * 2 - 28, bh, 20); ctx.fillStyle = g2; ctx.fill();
  ctx.textAlign = 'right'; ctx.fillStyle = navy; ctx.font = '800 36px ' + bf;
  ctx.fillText('الإجمالي', W - pad - 44, by + bh / 2 + 13);
  ctx.textAlign = 'left'; ctx.font = '900 42px ' + bf;
  ctx.fillText(money(grand()), pad + 44, by + bh / 2 + 15);
  const fy = H - footH - 30;
  ctx.fillStyle = navy; ctx.fillRect(0, fy, W, footH + 30);
  ctx.fillStyle = gold; ctx.fillRect(0, fy, W, 5);
  ctx.textAlign = 'center'; ctx.fillStyle = cream; ctx.font = '800 34px ' + bf;
  ctx.fillText('للطلب: 01028540358', W / 2, fy + 56);
  ctx.fillStyle = 'rgba(255,250,240,.75)'; ctx.font = '600 24px ' + bf;
  ctx.fillText('منظفات القبطان — توصيل داخل الفيوم', W / 2, fy + 96);
  return cv;
}
function cartBlob() {
  return new Promise(res => {
    loadLogoImg().then(() => {
      let cv = null;
      try { cv = cartCanvas(); } catch (e) { return res(null); }
      try { cv.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); }
    }).catch(() => res(null));
  });
}
async function shareCartImage() {
  if (!lines().length) { note('السلة فاضية'); return; }
  note('بنجهّز صورة السلة…');
  let blob = null;
  try { blob = await cartBlob(); } catch (e) { blob = null; }
  if (!blob) { note('مش عارفين نجهّز الصورة، جرب تاني'); return; }
  const txt = cartShareTxt();
  const fname = 'سلة-القبطان.png';
  let file = null;
  try { file = new File([blob], fname, { type: 'image/png' }); } catch (e) { file = null; }
  if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
    try { await navigator.share({ files: [file], text: txt, title: 'سلة منظفات القبطان' }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 8000);
  } catch (e) {}
  copyRaw(txt, () => {});
  note('الصورة اتحفظت، ابعتها على واتساب');
}
function sumHtml() {
  const ah = areaHit();
  return `<div><span>عدد القطع</span><b>${count()}</b></div><div><span>إجمالي المنتجات</span><b>${money(total())}</b></div><div><span>خدمة توصيل${ah ? ' (' + esc(ah) + ')' : ''}${disc() ? ' (توصيل مجاني - دعوة أصدقاء)' : ''}</span><b>${money(feeNow() - disc())}</b></div>${WHEEL && WHEEL.open_prize && WHEEL.open_prize.kind === 'gift' ? `<div class="wcut gift"><span>🎁 هدية العجلة: ${esc(WHEEL.open_prize.label)}</span><b>مجاناً</b></div>` : ''}${wheelCut() ? `<div class="wcut"><span>🎡 خصم العجلة</span><b>-${money(wheelCut())}</b></div>` : ''}<div class="gt"><span>الإجمالي</span><b>${money(grand())}</b></div>`;
}
function cartView() {
  const L = lines();
  view.innerHTML = `<div class="sec"><span>سلتك</span><em>${count()} قطعة</em></div>` + (L.length === 0 ? '<div class="empty">السلة فاضية<br><button class="go" data-tab="shop">ارجع للمنتجات</button></div>' : `
  <div class="lines">${L.map(l => `<div class="l2">${l.img ? `<img src="${l.img}" alt="">` : ''}<div class="li"><b>${esc(l.p.name)}</b>${l.sub ? `<span class="lo">${esc(l.sub)}</span>` : ''}<span>${l.q} × ${money(l.price)}</span><span class="lt">${money(l.price * l.q)}</span></div>
  <div class="step"><button data-dec="${esc(l.k)}">−</button><bdi>${l.q}</bdi><button data-inc="${esc(l.k)}">+</button></div></div>`).join('')}</div>
  ${wheelBanner()}<div class="sum" id="sumbox">${sumHtml()}</div><div class="thx" style="text-align:center;color:#0b2a4a;font-weight:700;margin:8px 0">${THX}</div>
${refNote()}<div class="sec"><span>بيانات التوصيل</span><em>الفيوم</em></div>
  <label class="f"><span>الاسم</span><input type="text" id="f-name" value="${esc(info.name)}" autocomplete="name"></label>
  <label class="f"><span>رقم التليفون</span><input type="tel" id="f-phone" value="${esc(info.phone)}" autocomplete="tel"></label>
  <label class="f"><span>العنوان بالتفصيل</span><input type="text" id="f-address" value="${esc(info.address)}" autocomplete="street-address"></label>
  <div class="note" id="areahint" style="margin:-6px 0 10px;color:#1a7f43;font-weight:700">${areaHint()}</div>
  <div class="f"><span>طريقة الدفع</span><div class="pay"><button type="button" class="pb${PAY === 'cash' ? ' on' : ''}" data-pay="cash">كاش عند الاستلام</button><button type="button" class="pb${PAY === 'vodafone' ? ' on' : ''}" data-pay="vodafone">فودافون كاش</button></div></div>
  <label class="f"><span>ميعاد التوصيل (اختياري)</span><select id="f-slot" style="width:100%;padding:11px;border-radius:12px;border:1px solid #d8d2c4;background:#fff;font-family:inherit;font-size:14px">${slotOpts()}</select></label>
  ${PAY === 'vodafone' && VF ? `<div class="vfnote">${vfLine()}</div><label class="f"><span>صورة التحويل (اختياري)</span><input type="file" id="vf-img" accept="image/*" style="width:100%;padding:8px;border:1.5px solid #d8d2c4;border-radius:12px;background:#fff;font-family:inherit;font-size:13px"></label><div id="vf-thumb" style="text-align:center"></div>` : ''}
  <div id="sendbox"></div><div class="note">الطلب بيوصل لمنظفات القبطان على طول، ومش بيتأكد غير لما يكلموك.</div>`);
  if (L.length) {
    const shbtn = '<span class="wasvg"><svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#25D366"/><path fill="#fff" d="M23.5 19.3c-.4-.2-2.2-1.1-2.6-1.2-.4-.1-.6-.2-.9.2-.3.4-.9 1.2-1.1 1.4-.2.2-.4.3-.8.1-.4-.2-1.5-.6-2.9-1.8-1.1-1-1.8-2.2-2-2.6-.2-.4 0-.6.1-.8.1-.1.4-.5.6-.8.2-.2.3-.4.4-.6.1-.2.1-.4 0-.6-.1-.2-.9-2.1-1.2-2.9-.3-.8-.6-.7-.9-.7h-.7c-.2 0-.6.1-1 .5-.3.4-1.2 1.2-1.2 3s1.2 3.5 1.4 3.7c.2.2 2.4 3.7 5.8 5.2 3.4 1.5 3.4 1 4 .9.6-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.1-.3-.2-.7-.4z"/></svg></span>';
    const upd = () => { const sbx = $('#sendbox'); if (!sbx) return; sbx.innerHTML = ready()
      ? `<div class="cartbtns"><button class="wa" id="place" type="button">ابعت الطلب</button><button class="wa2" id="sharecart" type="button">${shbtn}شارك السلة على واتساب</button></div><div class="msg-p" id="pmsg" style="text-align:center;margin-top:8px;font-size:13px"></div>`
      : `<button class="wa2 wide" id="sharecart" type="button">${shbtn}شارك السلة على واتساب</button><div class="hint">اكتب الاسم والتليفون والعنوان عشان زرار الإرسال يظهر.</div>`; };
    for (const [id, k] of [['f-name', 'name'], ['f-phone', 'phone'], ['f-address', 'address']]) $('#' + id).addEventListener('input', e => { info[k] = e.target.value; store.set('info', info); upd(); if (k === 'address') { const sb = $('#sumbox'); if (sb) sb.innerHTML = sumHtml(); const ah = $('#areahint'); if (ah) ah.innerHTML = areaHint(); } });
    upd();
    const fsl = $('#f-slot'); if (fsl) fsl.addEventListener('change', e => { SLOT = e.target.value || ''; store.set('slot', SLOT); });
  }
  wAutoMaybe();
}

/* ===== مشاركة المنتج: واتساب / فيسبوك / نسخ ===== */
const SITE = 'https://qobtan.github.io/';
const shareTxt = p => p.name + (sellable(p) ? ' - ' + (hasSz(p) ? 'من ' : '') + money(minPrice(p)) : '') + '\nمنظفات القبطان (توصيل داخل الفيوم)';
function warmShare(p) {
  try {
    const k = 'spl' + p.id;
    if (localStorage.getItem(k) !== null) return;
    fetch('pr' + p.id + '.html', { method: 'HEAD', cache: 'no-store' }).then(r => localStorage.setItem(k, r.ok ? '1' : '0')).catch(() => {});
  } catch (e) {}
}
function sharePageUrl(p) { let ok = '0'; try { ok = localStorage.getItem('spl' + p.id) || '1'; } catch (e) { ok = '1'; } return SITE + (ok === '0' ? '?p=' + p.id : 'pr' + p.id + '.html'); }
function shareLink(p) {
  const k = 'spl' + p.id, fb = SITE + '?p=' + p.id;
  try { const c = localStorage.getItem(k); if (c === '1') return Promise.resolve(SITE + 'pr' + p.id + '.html'); if (c === '0') return Promise.resolve(fb); } catch (e) {}
  return fetch('pr' + p.id + '.html', { method: 'HEAD', cache: 'no-store' }).then(r => { try { localStorage.setItem(k, r.ok ? '1' : '0'); } catch (e) {} return r.ok ? SITE + 'pr' + p.id + '.html' : fb; }).catch(() => SITE + 'pr' + p.id + '.html');
}
function shareImgUrl(p) {
  const abs = u => /^(https?:|data:)/.test(u) ? u : SITE + String(u).replace(/^\.?\//, '');
  const fb = p && p.img ? abs(p.img) : '';
  const k = 'spi' + (p && p.id);
  let c = null; try { c = sessionStorage.getItem(k); } catch (e) {}
  if (c === '1') return Promise.resolve(SITE + 'share/p' + p.id + '.jpg');
  if (c === '0') return Promise.resolve(fb);
  return fetch('share/p' + p.id + '.jpg', { method: 'HEAD', cache: 'no-store' })
    .then(r => { try { sessionStorage.setItem(k, r.ok ? '1' : '0'); } catch (e) {} return r.ok ? SITE + 'share/p' + p.id + '.jpg' : fb; })
    .catch(() => fb);
}
function nativeShare(p, pkg) {
  if (!p || !window.AndroidFCM || !AndroidFCM.shareImg || appVer() < 12) return false;
  const txt = shareTxt(p) + '\n' + sharePageUrl(p);
  copyRaw(txt, () => {});
  try { lastShare = { p: p, at: Date.now() }; } catch (e) {}
  shareImgUrl(p).then(u => { try { AndroidFCM.shareImg(u || '', txt, pkg || ''); } catch (e) {} });
  return true;
}
function nativeShareText(p) {
  if (!p || !window.AndroidFCM || !AndroidFCM.shareImg || appVer() < 12) return false;
  const txt = shareTxt(p) + '\n' + sharePageUrl(p);
  copyRaw(txt, () => {});
  try { AndroidFCM.shareImg('', txt, ''); } catch (e) {}
  return true;
}
let lastShare = null;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !lastShare) return;
  if (Date.now() - lastShare.at > 120000) { lastShare = null; return; }
  const p = lastShare.p; lastShare = null;
  if (document.getElementById('shsh') || !p) return;
  openShare(p, sharePageUrl(p), shareTxt(p));
});
function shareProduct(p) {
  if (!p) return;
  const txt = shareTxt(p);
  if (appVer() >= 12) { openShare(p, sharePageUrl(p), txt); return; }
  if (navigator.share) {
    const url = sharePageUrl(p);
    warmShare(p);
    try { navigator.share({ title: p.name, text: txt, url: url }).catch(err => { if (!err || err.name !== 'AbortError') shareLink(p).then(u => openShare(p, u, txt)); }); return; } catch (e) {}
  }
  shareLink(p).then(u => openShare(p, u, txt)).catch(() => openShare(p, sharePageUrl(p), txt));
}
function openShare(p, url, txt) {
  closeShare();
  const d = document.createElement('div'); d.id = 'shsh';
  openShare._p = p;
  d.innerHTML = '<div class="shsh-bg" data-shx="1"></div><div class="shsh-p">'
    + '<div class="shsh-t">مشاركة: ' + esc(pname(p.name)) + '</div>'
    + (appVer() >= 12 ? '<div class="shsh-hint">بنبعت صورة المنتج مع الكابشن (الاسم والسعر واللينك). لو التطبيق مش بيظهر الكابشن، هو متنسوخ على الموبايل — الصقه في الرسالة، أو دوس «مشاركة النص بس».</div>' : '')
    + '<a class="shsh-o" href="https://wa.me/?text=' + encodeURIComponent(txt + '\n' + url) + '" target="_blank" rel="noopener"><i>💬</i>واتساب</a>'
    + '<a class="shsh-o" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url) + '" target="_blank" rel="noopener"><i>f</i>فيسبوك (بوست)</a>'
    + '<button class="shsh-o" type="button" data-shmsg="' + esc(url) + '" data-shpkg="com.facebook.orca"><i>✉</i>ماسنجر (محادثة)</button>'
    + '<button class="shsh-o" type="button" data-shcopy="' + esc(url) + '"><i>🔗</i>نسخ اللينك</button>'
    + (appVer() >= 12 ? '<button class="shsh-o" type="button" data-shtxt="1"><i>✎</i>مشاركة النص بس (الاسم والسعر واللينك)</button>' : '')
    + '<button class="shsh-x" type="button" data-shx="1">إلغاء</button></div>';
  document.body.appendChild(d);
  d.addEventListener('click', e => {
    const st = e.target.closest('[data-shtxt]');
    if (st) { nativeShareText(openShare._p); closeShare(); return; }
    const wa = e.target.closest('a.shsh-o');
    if (wa && nativeShare(openShare._p, 'com.whatsapp')) { e.preventDefault(); closeShare(); return; }
    if (e.target.closest('a')) setTimeout(closeShare, 400);
  });
}
function closeShare() { const d = document.getElementById('shsh'); if (d) d.remove(); }
function copyRaw(v, cb) {
  let done = false;
  const fin = ok => { if (done) return; done = true; if (cb) cb(ok); };
  const legacy = () => { let ok = false; try { const ta = document.createElement('textarea'); ta.value = v; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy') !== false; ta.remove(); } catch (e) { ok = false; } fin(ok); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(() => fin(true)).catch(legacy);
      setTimeout(() => { if (!done) legacy(); }, 700);
      return;
    }
  } catch (e) {}
  legacy();
}
function copyTxt(v, btn) { copyRaw(v, ok => { if (btn) btn.innerHTML = ok ? '<i>✓</i>اتنسخ اللينك' : '<i>🔗</i>' + v; }); }
function showToast(t) {
  const p = document.querySelector('#shsh .shsh-p'); if (!p) return;
  let d = p.querySelector('.shsh-toast');
  if (!d) { d = document.createElement('div'); d.className = 'shsh-toast'; p.appendChild(d); }
  d.textContent = t; d.classList.add('on');
  clearTimeout(d._t); d._t = setTimeout(() => d.classList.remove('on'), 3500);
}
function note(t) {
  try {
    let d = document.getElementById('qnote');
    if (!d) { d = document.createElement('div'); d.id = 'qnote'; d.setAttribute('style', 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9999;max-width:86vw;padding:11px 18px;border-radius:14px;background:#0b2a4a;color:#fff;font-family:inherit;font-size:14px;font-weight:800;box-shadow:0 8px 24px rgba(0,0,0,.28);opacity:0;transition:opacity .2s;text-align:center;direction:rtl;pointer-events:none'); document.body.appendChild(d); }
    d.textContent = t; d.style.opacity = '1';
    clearTimeout(d._t); d._t = setTimeout(() => { d.style.opacity = '0'; }, 2600);
  } catch (e) {}
}
function pruneCart() {
  if (!PRODUCTS.length) return 0;
  let ch = 0;
  for (const k in cart) {
    const i = k.indexOf('~'), id = +(i < 0 ? k : k.slice(0, i)), c = i < 0 ? '' : k.slice(i + 1);
    const p = PRODUCTS.find(x => x.id === id);
    if (!p) continue;
    let ok = sellable(p);
    if (ok && hasSz(p)) { const sz = c.charAt(0) === '#' ? sizeOf(p, c.slice(1)) : null; ok = !!sz; }
    else if (ok && p.opts) { ok = !!(c && p.opts.choices.indexOf(c) > -1); }
    else if (ok) { ok = !c; }
    if (!ok) { delete cart[k]; ch++; }
  }
  if (ch) { store.set('cart', cart); try { note('شيلنا من سلتك ' + ch + ' منتج مش متاح أو محتاج تختار حجمه من جديد'); } catch (e) {} }
  return ch;
}
function appVer() { try { return (window.AndroidFCM && AndroidFCM.ver) ? (parseInt(AndroidFCM.ver(), 10) || 0) : 0; } catch (e) { return 0; } }
function openMessenger(url) {
  const copyMsg = ok => showToast(ok ? 'اللينك اتنسخ، افتح ماسنجر والصقه في المحادثة' : 'انسخ اللينك من الزرار اللي تحت والصقه في المحادثة');
  if (window.AndroidFCM && appVer() >= 11) {
    copyRaw(url, () => {});
    try { location.href = 'fb-messenger://share/?link=' + encodeURIComponent(url); return; } catch (e) {}
  }
  copyRaw(url, copyMsg);
}
function detailView(p) {
  const n = cart[p.id] || 0;
  const szSel = hasSz(p) ? sizeOf(p, SEL) : null;
  const shown = hasSz(p) ? (szSel ? (+szSel.price || 0) : minPrice(p)) : p.price;
  const rows = hasSz(p) ? (SEL ? [['الحجم', SEL]] : []) : [['السعر', p.price > 0 ? money(p.price) : 'هيتأكد قريبًا']];
  if (p.detail) rows.push(['تفاصيل', p.detail]);
  view.innerHTML = `<button class="back" data-back="1">› رجوع للمنتجات</button>
  <div class="dimg">${offOn(p) ? `<span class="offb offb2">عرض${offPct(p) > 0 ? ' −' + offPct(p) + '%' : ''}</span>` : ''}${p.video ? `<video class="dvid" data-dvid="1" src="${esc(p.video)}"${(p.img || p.poster) ? ` poster="${esc(p.img || p.poster)}"` : ''} playsinline loop preload="auto"></video><button type="button" class="vsnd" data-vsnd="1">🔇 الصوت مقفول</button>` : (p.img ? `<img src="${p.img}" alt="${esc(pname(p.name))}">` : '<div class="ph"></div>')}</div>
  <div class="dtrow"><h2 class="dt">${esc(pname(p.name))}</h2><button type="button" class="favd${isFav(p.id) ? ' on' : ''}" data-fav="${p.id}" aria-label="المفضلة">${isFav(p.id) ? '♥' : '♡'}</button></div>${ratLine(p, true)}${rateWidget(p)}<div class="dp">${shown > 0 ? `${hasSz(p) && !szSel ? 'من ' : ''}<b>${shown}</b> ج.م${offOn(p) && p.old > p.price && !hasSz(p) ? `<s>${p.old}</s>` : ''}` : '<span class="soon">غير متاح</span>'}</div>${hasSz(p) ? `<div class="opts szsel"><div class="ot">اختار الحجم <i>(السعر بيتغير على حسب الحجم)</i></div><div class="och">${p.sizes.map(z => `<button type="button" class="optc${SEL === z.name ? ' on' : ''}" data-sel="${esc(z.name)}"><span>${esc(z.name)}</span><b>${money(z.price)}</b></button>`).join('')}</div></div>` : ''}${offOn(p) && p.until ? `<div class="cdown">⏳ ${offLeft(p.until - Date.now())} وينتهي العرض</div>` : ''}
  ${p.desc ? `<div class="dd">${String(p.desc.intro || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => /^[✓•]/.test(s) ? `<p class="ck"><i>✓</i>${esc(s.replace(/^[✓•]\s*/, ''))}</p>` : `<p>${esc(s)}</p>`).join('')}${p.desc.pts.map(t => `<p class="ck"><i>✓</i>${esc(t)}</p>`).join('')}</div>` : ''}
  <div class="sum">${rows.map(r => `<div><span>${r[0]}</span><b>${esc(r[1])}</b></div>`).join('')}</div>
  <div class="dctl">${ctl(p, true)}</div><button class="shr" data-share="${p.id}">مشاركة المنتج</button>${count() ? `<div class="bar"><div><span>${count()} قطعة</span><b>${money(total())}</b></div><button class="go" data-tab="cart">كمّل الطلب</button></div>` : ''}`;
  playDetailVideo();
}
let VIDOBS = null;
function vidObserve() {
  const vs = document.querySelectorAll('video[data-vsrc]');
  if (!vs.length) return;
  if (!('IntersectionObserver' in window)) { vs.forEach(v => { if (!v.src) v.src = v.dataset.vsrc; v.muted = true; const q = v.play(); if (q && q.catch) q.catch(() => {}); }); return; }
  if (!VIDOBS) VIDOBS = new IntersectionObserver(es => { es.forEach(en => { const v = en.target; if (en.isIntersecting) { if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = v.dataset.vsrc; } v.muted = true; const q = v.play(); if (q && q.catch) q.catch(() => {}); } else { try { v.pause(); } catch (x) {} } }); }, { rootMargin: '500px 0px', threshold: 0.05 });
  vs.forEach(v => { if (v.dataset.obs) return; v.dataset.obs = '1'; VIDOBS.observe(v); });
}
function setVidBtn(b, muted) { if (b) { b.textContent = muted ? '🔇 الصوت مقفول' : '🔊 الصوت شغال'; b.classList.toggle('on', muted); } }
function playDetailVideo() {
  const v = view.querySelector('video[data-dvid]');
  if (!v) return;
  const b = view.querySelector('[data-vsnd]');
  v.muted = false; v.volume = 1;
  const q = v.play();
  if (q && q.catch) q.catch(() => { v.muted = true; setVidBtn(b, true); const q2 = v.play(); if (q2 && q2.catch) q2.catch(() => {}); });
  setVidBtn(b, false);
}
function toggleVidSound(btn) {
  const box = btn.closest('.dimg') || view;
  const v = box.querySelector('video[data-dvid]');
  if (!v) return;
  v.muted = !v.muted;
  if (!v.muted) { v.volume = 1; const q = v.play(); if (q && q.catch) q.catch(() => {}); }
  setVidBtn(btn, v.muted);
}
function openP(id) { det = id; SEL = ''; history.pushState({ d: id }, ''); render(); scrollTo(0, 0); const p = PRODUCTS.find(x => x.id === id); if (p) warmShare(p); }
function closeP() { det = null; render(); }
addEventListener('popstate', () => { if (det !== null) { closeP(); return; } if (CATON) { CATON = false; CAT = 'منظفات'; q = ''; tab = 'shop'; shop(); scrollTo(0, 0); } });
const BDAYCFG = { on: false, gift: '' };
let BDAY = store.get('bday', '') || '';
function bdToday() {
  if (!BDAY) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(BDAY);
  if (!m) return false;
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit' }).formatToParts(new Date());
    const dd = (p.find(x => x.type === 'day') || {}).value, mm = (p.find(x => x.type === 'month') || {}).value;
    return dd === m[3] && mm === m[2];
  } catch (e) { return false; }
}
function bdayBanner() { return ''; }

async function loadBday() {
  const r = store.get('reg', {}) || {};
  if (!r.phone) return;
  try {
    const res = await fetch(SUPA_URL + '/rest/v1/rpc/app_me', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: r.phone, p_did: localStorage.getItem('did') || '' }) });
    const d = await res.json();
    if (!res.ok || !d || typeof d !== 'object') return;
    if (d.birthday) { BDAY = String(d.birthday).slice(0, 10); store.set('bday', BDAY); }
    if (d.bday_on !== undefined) BDAYCFG.on = !!d.bday_on;
    if (d.gift !== undefined) BDAYCFG.gift = String(d.gift || '');
    render(true);
  } catch (e) {}
}
const RV = {};
let RC = null, RCID = 0;
const REC = {
  mime() { const c = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']; for (const m of c) { try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} } return ''; },
  async start(onTick, onEnd) {
    if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('nosupport');
    const st = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mt = REC.mime(); let rec;
    try { rec = new MediaRecorder(st, mt ? { mimeType: mt, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }); } catch (e) { rec = new MediaRecorder(st); }
    const parts = []; const t0 = Date.now(); let done = false, cancel = false;
    rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const fin = c => { if (done) return; done = true; cancel = c; clearInterval(tick); try { rec.stop(); } catch (e) {} };
    const tick = setInterval(() => { const sec = Math.floor((Date.now() - t0) / 1000); onTick(sec); if (sec >= 60) fin(false); }, 250);
    rec.onstop = () => { try { st.getTracks().forEach(t => t.stop()); } catch (e) {} if (cancel) return; const dur = Math.max(1, Math.min(60, Math.round((Date.now() - t0) / 1000))); const bl = new Blob(parts, { type: rec.mimeType || mt || 'audio/webm' }); onEnd({ blob: bl, mime: String(rec.mimeType || mt || 'audio/webm').split(';')[0], dur: dur }); };
    try { rec.start(); } catch (e) { throw e; }
    return { stop: () => fin(false), cancel: () => fin(true) };
  }
};
function vrateHtml(id) {
  const v = RV[id];
  if (v && v.state === 'ready') return '<div class="vrow"><button type="button" class="vp2" data-vplay="' + id + '" aria-label="اسمع">▶</button><small>صوتك (' + v.dur + ' ثانية)</small><button type="button" class="vdel" data-vdel="' + id + '">امسح</button></div>';
  return '<button type="button" class="vmk" data-vrate="' + id + '">🎤 قيّم بالصوت كمان (اختياري)</button>';
}
async function vRecStart(id) {
  const box = $('#vrt-' + id); if (!box) return;
  if (RC) { try { RC.cancel(); } catch (e) {} RC = null; }
  try {
    RCID = id;
    RC = await REC.start(sec => { const e = $('#vt-' + id); if (e) e.textContent = sec + ' ث'; }, v => {
      RC = null;
      RV[id] = { state: 'ready', blob: v.blob, mime: v.mime, dur: v.dur };
      const b2 = $('#vrt-' + id); if (b2) b2.innerHTML = vrateHtml(id);
    });
    box.innerHTML = '<div class="vrow rec"><b>● بيسجّل</b><span id="vt-' + id + '">0 ث</span><button type="button" class="vgo" data-vstop="' + id + '">خلصت ➤</button><button type="button" class="vdel" data-vcancel="' + id + '">إلغاء</button></div>';
  } catch (e) {
    box.innerHTML = '<div class="verr">' + (/Permission|NotAllowed|denied/i.test(String(e && (e.name || e.message))) ? 'لازم تسمح للتطبيق بالمايك عشان تسجّل صوت (من إعدادات الموبايل لو رفضت قبل كده).' : 'التسجيل مش شغال على الجهاز ده.') + '</div>';
  }
}
let RVA = null;
function vPlay(id) {
  const v = RV[id]; if (!v || !v.blob) return;
  try {
    if (RVA && !RVA.paused) { RVA.pause(); RVA = null; return; }
    const u = URL.createObjectURL(v.blob); RVA = new Audio(u);
    RVA.onended = () => { try { URL.revokeObjectURL(u); } catch (e) {} RVA = null; };
    RVA.play().catch(() => {});
  } catch (e) {}
}
let MYO = store.get('myorders', []);
let MYDATA = null, MYERR = false;
const RATE = {};
async function sendRate(id, btn) {
  const m = $('#rm-' + id), n = RATE[id], ref = MYO.find(o => o.id === id);
  if (!n) { m.textContent = 'اختار عدد النجوم الأول'; m.style.color = '#b3261e'; return; }
  if (!ref) return;
  btn.disabled = true; btn.textContent = 'بيتبعت...';
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/rate_order', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_token: ref.token, p_rating: n, p_comment: ($('#rc-' + id) || {}).value || '' }) });
    const ok = await r.json();
    if (!r.ok) throw new Error('x');
    let vsent = false;
    const vv = RV[id];
    if (vv && vv.state === 'ready' && vv.blob) {
      try {
        const b64 = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '').split(',')[1] || ''); fr.onerror = () => res(''); fr.readAsDataURL(vv.blob); });
        if (b64) {
          const rv = await fetch(SUPA_URL + '/rest/v1/rpc/rate_order_voice', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_token: ref.token, p_data: b64, p_mime: vv.mime, p_dur: vv.dur }) });
          vsent = rv.ok;
        }
      } catch (e) {}
      delete RV[id];
    }
    MYO = MYO.filter(o => o.id !== id); store.set('myorders', MYO); MYDATA = (MYDATA || []).filter(o => o.id !== id);
    const card = document.querySelector('[data-rate="' + id + '"]');
    if (card) card.innerHTML = '<div class="rt" style="text-align:center;font-weight:700;color:#0b2a4a">' + (ok ? 'شكرًا على تقييمك ' + '★'.repeat(n) + (vsent ? ' — ووصلنا صوتك 🎤' : '') : 'اتسجّل تقييم الطلب ده قبل كده') + '<br>' + THX + '</div>';
    setTimeout(() => { if (tab === 'orders') render(true); badge(); }, 2500);
  } catch (e) { btn.disabled = false; btn.textContent = 'ابعت التقييم'; m.textContent = 'مفيش اتصال. جرّب تاني.'; m.style.color = '#b3261e'; }
}
const MYST = { new: 'استلمنا طلبك', confirmed: 'اتأكد طلبك', shipping: 'في الطريق ليك' };
const MYSTEPS = ['new', 'confirmed', 'shipping'];
async function loadMyOrders() {
  fcmSync();
  if (!MYO.length) { MYDATA = []; MYERR = false; if (tab === 'orders') render(true); badge(); return; }
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/my_orders', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_refs: MYO }) });
    const d = await r.json();
    if (!r.ok || !Array.isArray(d)) throw new Error('x');
    MYDATA = d; MYERR = false;
    if (!FIRSTTHX) {
      const fd = d.filter(o => o.status === 'delivered')[0];
      if (fd) {
        FIRSTTHX = String(fd.id); store.set('firstthx', FIRSTTHX);
        const ph = String((info.phone || (store.get('reg', {}) || {}).phone || '')).replace(/\D/g, '');
        if (ph.length >= 10) rp('ref_get_code', { p_phone: ph }).then(c => { if (c && c.code) { THXCODE = c.code; store.set('firstthxcode', c.code); if (tab === 'orders') render(true); } }).catch(() => {});
        try { if (window.Notification && Notification.permission === 'granted') new Notification('شكرًا ليك 🌹', { body: 'أول طلب ليك وصل — كود دعوتك مستنيك في طلباتي', icon: 'icon-192.png', dir: 'rtl', tag: 'firstthx' }); } catch (e) {}
      }
    }
    const alive = new Set(d.map(o => o.id));
    const keep = MYO.filter(o => alive.has(o.id));
    if (keep.length !== MYO.length) { MYO = keep; store.set('myorders', MYO); }
  } catch (e) { MYERR = true; }
  badge(); if (tab === 'orders' && !det) { const y = scrollY; render(true); scrollTo(0, y); }
}
const fmtDate = s => { try { return new Date(s).toLocaleString('ar-EG', { weekday: 'short', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };

const VAPID = 'BF7ApvD2DmsAO2DFWle6vjJAb0OwRMxrap55nxCvBgSzRwkWaQciiNu2mdDWG6NBJeFn0GIUN3oaA9UFNKx_RGU';
const u8 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); };
const canPush = () => !window.AndroidFCM && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function pushSave(ref) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(VAPID) });
  const r = await fetch(SUPA_URL + '/rest/v1/rpc/save_push', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: ref.id, p_token: ref.token, p_sub: sub.toJSON() }) });
  return r.ok && (await r.json()) === true;
}
async function enablePush(btn) {
  const say = (t) => { let m = btn.parentNode.querySelector('.pm'); if (!m) { m = document.createElement('div'); m.className = 'pm'; m.style.cssText = 'margin-top:10px;font-size:13px;color:#ffd9d9;line-height:1.7'; btn.parentNode.appendChild(m); } m.innerHTML = t; };
  try {
    let perm = Notification.permission;
    if (perm === 'denied') { say('الإشعارات متقفولة للموقع ده في المتصفح. افتح القفل 🔒 جنب عنوان الموقع فوق، اختار «الأذونات» أو «إعدادات الموقع»، وخلّي «الإشعارات» = سماح، وبعدين اضغط الزرار تاني.'); return; }
    perm = await Notification.requestPermission();
    if (perm === 'denied') { say('اتقفلت الإشعارات. افتح القفل 🔒 جنب عنوان الموقع، «الأذونات»، وخلّي الإشعارات = سماح، وجرّب تاني.'); return; }
    if (perm !== 'granted') { say('ما اخترتش «سماح». اضغط الزرار تاني واختار «سماح».'); return; }
    let ok = 0, err = '';
    for (const o of MYO) { try { if (await pushSave(o)) ok++; } catch (e) { err = (e && e.name ? e.name : 'x') + ': ' + (e && e.message ? e.message : ''); } }
    if (!ok) { say('الإذن اتفعّل بس التسجيل ما كملش (' + esc(err.slice(0, 80)) + '). جرّب تاني بعد شوية.'); return; }
    store.set('pushon', 1); JUST && (JUST.askPush = false); btn.parentNode.innerHTML = '🔔 تمام، هنبعتلك إشعار مع كل خطوة في طلبك';
  } catch (e) { say('حصلت مشكلة (' + esc(((e && e.name) || '') + ' ' + ((e && e.message) || '')).slice(0, 90) + ').'); }
}

async function fcmSync() {
  try {
    if (!window.AndroidFCM) return;
    const t = AndroidFCM.token(); if (!t) return;
    const did = localStorage.getItem('did') || '';
    const dk = did + '|' + t.slice(-12);
    if (did && store.get('devpush', '') !== dk) {
      const ph = String((store.get('reg', {}) || {}).phone || (store.get('info', {}) || {}).phone || '').replace(/[^0-9]/g, '');
      const dr = await fetch(SUPA_URL + '/rest/v1/rpc/save_device_push', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_did: did, p_fcm: t, p_phone: ph }) });
      if (dr.ok) store.set('devpush', dk);
    }
    const done = store.get('fcmdone', {});
    for (const o of MYO) {
      const k = o.id + ':' + t.slice(-12);
      if (done[k]) continue;
      const r = await fetch(SUPA_URL + '/rest/v1/rpc/save_fcm', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: o.id, p_token: o.token, p_fcm: t }) });
      if (r.ok && (await r.json()) === true) { done[k] = 1; store.set('fcmdone', done); }
    }
  } catch (e) {}
}
let JUST = null;
function invBtn(o) {
  const ref = (MYO || []).filter(x => x.id === o.id)[0];
  const tk = ref && ref.token ? ref.token : '';
  if (!tk) return '';
  return '<a class="go ghost" href="invoice.html?id=' + o.id + '&t=' + tk + '" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;width:100%;margin-top:8px">🧾 فاتورة PDF</a>';
}
let FIRSTTHX = store.get('firstthx', '') || '';
let THXCODE = store.get('firstthxcode', '') || '';
function firstThxCard() {
  if (!FIRSTTHX) return '';
  const nm = String(((store.get('reg', {}) || {}).name) || '').split(' ')[0];
  return '<div class="fthx"><div class="fth"><b>شكرًا' + (nm ? ' يا ' + esc(nm) : '') + ' 🌹</b><button type="button" class="fthx2" data-fthx="1" aria-label="قفل">✕</button></div>'
    + '<p>أول طلب ليك وصل — نورت القبطان. ده كود دعوتك، ابعته لأصحابك:</p>'
    + '<div class="fthc" dir="ltr">' + esc(THXCODE || '…') + (THXCODE ? '<button type="button" class="vfcopy" data-copy="' + esc(THXCODE) + '">نسخ</button>' : '') + '</div>'
    + '<small>كل ٣ أصحاب يطلبوا بكودك = لفة على عجلة الحظ 🎡</small></div>';
}
function fbHtml(id) {
  return '<div class="askfb" id="fb-' + id + '"><div class="askq">عجبتك المنتجات؟</div><div class="askb2"><button type="button" class="fby" data-fb="1" data-oid="' + id + '">👍 أيوه</button><button type="button" class="fbn" data-fb="0" data-oid="' + id + '">👎 لأ</button></div></div>';
}
const FBREASONS = ['اتأخر', 'حاجة ناقصة', 'مش زي المتوقع'];
async function fbSend(id, like, reason) {
  const ref = MYO.find(o => o.id === id);
  if (!ref) return false;
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/order_feedback', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_token: ref.token, p_like: like, p_reason: reason || null }) });
    return r.ok;
  } catch (e) { return false; }
}
function fbPick(id, like) {
  const box = $('#fb-' + id);
  if (!box) return;
  if (like) {
    box.innerHTML = '<div class="fbt ok">🙏 شكرًا ليك! لو حابب، قيّمنا بالنجوم تحت ⭐</div>';
    fbSend(id, true);
  } else {
    box.innerHTML = '<div class="askq">آسفين — إيه اللي مش عاجبك؟</div><div class="fbr">' + FBREASONS.map(r => '<button type="button" class="fbrb" data-fbr="' + r + '" data-oid="' + id + '">' + r + '</button>').join('') + '</div>';
  }
}
async function fbReason(id, reason) {
  const box = $('#fb-' + id);
  if (box) box.innerHTML = '<div class="fbt">بنعتذر — هنكلمك على رقمك بسرعة 🙏</div>';
  await fbSend(id, false, reason);
}
function ordersView() {
  let h = loyaltyCard();
  h += firstThxCard();
  h += (JUST ? '<div class="empty" style="padding:14px 0 4px"><b style="font-size:20px">✅ الطلب اتبعت</b><br>رقم طلبك #' + JUST.id + '<br>الإجمالي ' + money(JUST.gt) + ' (شامل التوصيل)<br>' + (JUST.gift ? '<div style="margin:12px 0;padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,#f5c945,#dfa62a);color:#0b2a4a;font-weight:800;font-size:15px;line-height:1.6">🎉 مبروك! كسبت ' + esc(JUST.gift) + ' — اتحطت في طلبك</div>' : '') + THX + '<br>' + (JUST.pay === 'vodafone' ? (VF ? '<div class="vfnote" style="margin:10px 0">' + vfLine() + '</div>' : '') : 'هنكلمك على رقمك لتأكيد الطلب والتوصيل.') + (JUST.askPush ? '<div class="pushc"><b>🔔 عايز تعرف حالة طلبك أول بأول؟</b><span>فعّل الإشعارات وهنبعتلك رسالة لما الطلب يتأكد، يخرج للتوصيل، ويوصل.</span><button type="button" class="go" data-push="1">فعّل الإشعارات</button></div>' : '') + '</div>' : '') + '<div class="sec"><span>طلباتي</span><em>' + (MYDATA ? MYDATA.length + ' طلب' : '') + '</em></div>';
  if (MYDATA === null) h += '<div class="empty">بنحمّل طلباتك...</div>';
  else if (!MYDATA.length) h += '<div class="empty">' + (MYERR ? 'مفيش اتصال دلوقتي. جرّب تاني بعد شوية.' : 'مفيش طلبات شغالة دلوقتي.') + '<br><button class="go" data-tab="shop">ابدأ اطلب</button></div>';
  else {
    if (MYERR) h += '<div class="note">مفيش اتصال دلوقتي، الحالة ممكن تكون مش آخر تحديث.</div>';
    h += MYDATA.map(o => {
      if (o.status === 'delivered') return '<div class="mo rate" data-rate="' + o.id + '"><div class="mh"><b>طلب #' + (o.order_no || o.id) + '</b><span class="mst s-delivered">اتسلّم ✓</span></div>' + fbHtml(o.id) + '<div class="rt" style="font-size:13px;opacity:.85">ولو حابب قيّمنا بالنجوم:</div><div class="stars" data-for="' + o.id + '">' + [1,2,3,4,5].map(n => '<button type="button" class="star" data-star="' + n + '" data-oid="' + o.id + '" aria-label="' + n + '">★</button>').join('') + '</div><input type="text" class="rc" id="rc-' + o.id + '" maxlength="300" placeholder="تعليق قصير (اختياري)"><div class="vrt" id="vrt-' + o.id + '">' + vrateHtml(o.id) + '</div><div class="rmsg" id="rm-' + o.id + '"></div><div class="rbtns"><button type="button" class="go" data-sendrate="' + o.id + '">ابعت التقييم</button><button type="button" class="go ghost" data-skiprate="' + o.id + '">مش دلوقتي</button></div></div>';
      const idx = Math.max(0, MYSTEPS.indexOf(o.status));
      const SI = [['✅', 'اتأكد'], ['📦', 'بيتجهز'], ['🚚', 'في الطريق'], ['🎁', 'اتسلم']];
      const GOLD = '#c9a227', GREY = '#9aa6b6';
      const steps = SI.map((s, i) => '<div class="stp' + (i < idx ? ' done' : i === idx ? ' cur' : '') + '"><i style="color:' + (i <= idx ? GOLD : GREY) + '">' + (i < idx ? '✓' : s[0]) + '</i><span style="color:' + (i <= idx ? GOLD : GREY) + '">' + s[1] + '</span></div>').join('');
      const bar = o.status === 'canceled' ? '<div class="stps2"><div class="stp cur" style="flex:1;color:#b3261e;font-size:14px">✕ الأوردر ملغي</div></div>' : '<div class="stps2" style="--n:' + idx + '">' + steps + '</div>';
      const its = (o.items || []).map(it => { const p = PRODUCTS.find(x => x.id === it.id); return '<div class="l3">' + (p && p.img ? '<img src="' + p.img + '" alt="">' : '<div class="ph"></div>') + '<div class="li3"><b>' + esc(it.name) + '</b><span class="q">الكمية ' + it.qty + ' × ' + money(it.price) + '</span></div><div class="lt3">' + money(it.qty * it.price) + '</div></div>'; }).join('');
      return '<div class="mo2"><div class="mh2"><div><small>رقم الطلب</small><b>#' + (o.order_no || o.id) + '</b></div><span class="chip s-' + esc(o.status) + '">' + esc(MYST[o.status] || o.status) + '</span></div>' + (o.status === 'shipping' ? '<div class="coming"><b>🚚 طلبك جاي بعد شوية</b><span>خليك مستعد — طلبك في السكة وواصل قريب</span></div><button class="go" data-recv="' + o.id + '" style="width:100%;margin:8px 0 0;border:0;cursor:pointer">استلمت الطلب ✅</button>' : '') + '<div class="md2">🗓 ' + esc(fmtDate(o.created_at)) + '</div>' + bar + '<div class="sh">المنتجات</div><div class="lines3">' + its + '</div><div class="sum2"><div><span>إجمالي المنتجات</span><b>' + money(+o.subtotal || (+o.total - +o.delivery_fee)) + '</b></div><div><span>خدمة التوصيل</span><b>' + money(+o.delivery_fee) + '</b></div><div class="gt2"><span>الإجمالي</span><b>' + money(+o.total) + '</b></div></div><div class="pay2">' + (o.payment === 'vodafone' ? '📱' : '💵') + ' الدفع: ' + payLabel(o.payment) + '</div>' + (o.status !== 'canceled' ? '<button type="button" class="go ghost" data-reorder="' + o.id + '" style="width:100%;margin-top:8px">🔁 اطلب تاني</button>' + invBtn(o) : '') + '</div>';
    }).join('') + '<div class="thx" style="text-align:center;color:#0b2a4a;font-weight:700;margin:12px 0">' + THX + '</div>';
  }
  view.innerHTML = h;
}

/* ===== اسأل القبطان ===== */
(function () {
  if (document.getElementById('ask-css')) return;
  const st = document.createElement('style'); st.id = 'ask-css';
  st.textContent = '.askp{display:flex;gap:10px;align-items:center;background:#10222f;border:1px solid rgba(245,201,69,.25);border-radius:16px;padding:10px;margin:8px 0}'
    + '.askp img{width:78px;height:78px;object-fit:cover;border-radius:12px;flex:0 0 auto;background:#fff}'
    + '.askb{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}'
    + '.askb b{color:#fff;font-size:13px;font-weight:800;line-height:1.35}'
    + '.askb span{color:#cfe0f0;font-size:12px}'
    + '.askb span b{color:#f5c945;font-size:14px}'
    + '.askp .go{flex:0 0 auto;padding:9px 12px;font-size:13px;border-radius:12px}'
    + '.askrow{display:flex;gap:6px;align-items:center;margin:10px 0}'
    + '.askrow2{display:flex;gap:8px;align-items:stretch;margin:6px 0 8px}'
    + '.askbar{display:flex;align-items:center;gap:4px;margin:10px 0;background:#fff;border-radius:999px;padding:5px;box-shadow:0 4px 14px rgba(0,0,0,.13)}'
    + '.asktxt{flex:1;min-width:0;display:flex;align-items:center;gap:7px;border:0;background:none;font:inherit;font-size:13px;font-weight:800;color:#0b2a4a;text-align:right;padding:9px 10px;cursor:pointer}'
    + '.asktxt span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.askin{flex:1;min-width:0;display:flex;align-items:center;gap:2px;background:#fff;border:1px solid #d8d2c4;border-radius:14px;padding:2px 3px 2px 2px}'
    + '.askin #askq{flex:1;min-width:0;border:0;background:none;font-family:inherit;font-size:14px;padding:9px 8px;outline:none}'
    + '.askmic{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:#f5c945;color:#0b2a4a;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 2px 6px rgba(11,42,74,.18)}'
    + '.askmic.rec{background:#e2574c;color:#fff;animation:micp 1.1s infinite}'
    + '.askmic.busy{opacity:.7}'
    + '.vhint{margin:0 0 8px;font-size:12.5px;font-weight:800;color:#0b6b3a}'
    + '@keyframes micp{0%{box-shadow:0 0 0 0 rgba(226,87,76,.5)}70%{box-shadow:0 0 0 9px rgba(226,87,76,0)}100%{box-shadow:0 0 0 0 rgba(226,87,76,0)}}';
  document.head.appendChild(st);
})();

/* ===== اطلب بصوتك (مايك) ===== */
const VSR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const VREC = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
const VURL = SUPA_URL + '/functions/v1/voice-ask';
let V = { rec: null, stream: null, chunks: [], mode: '', mime: '', on: false, text: '', timer: 0, tried: '', lock: 0 };
function vHas() { return !!(VSR || VREC); }
function vParts() { return { b: document.querySelector('[data-mic]'), h: document.getElementById('vhint'), i: document.getElementById('askq') }; }
function vUi(s) {
  const p = vParts();
  V.on = (s === 'listen' || s === 'busy');
  if (p.b) { p.b.classList.toggle('rec', s === 'listen'); p.b.classList.toggle('busy', s === 'busy'); if (!p.b.querySelector('svg')) p.b.textContent = (s === 'busy') ? '⏳' : '🎤'; }
  if (p.h) { p.h.hidden = (s === 'idle'); p.h.textContent = s === 'listen' ? (V.mode === 'rec' ? 'بسمعك… اتكلم وبعدين دوس المايك تاني' : 'بسمعك… اتكلم') : (s === 'busy' ? 'بجيب الكلام…' : ''); }
}
function vSay(m) {
  const p = vParts(); V.on = false;
  if (p.b) { p.b.classList.remove('rec', 'busy'); if (!p.b.querySelector('svg')) p.b.textContent = '🎤'; }
  if (p.h) { p.h.hidden = false; p.h.textContent = m; }
}
function vDead() { vSay('المايك مش شغال على جهازك، اكتب اللي محتاجه'); }
function vStopStream() { try { if (V.stream) V.stream.getTracks().forEach(x => x.stop()); } catch (e) {} V.stream = null; }
function vCancel() {
  clearTimeout(V.timer); V.on = false;
  try { if (V.rec && V.rec.state && V.rec.state !== 'inactive') { if (V.rec.abort) V.rec.abort(); else V.rec.stop(); } } catch (e) {}
  vStopStream(); V.rec = null; V.chunks = []; V.mode = ''; V.text = '';
}
function vStop() {
  clearTimeout(V.timer);
  try { if (V.rec && V.rec.state !== 'inactive') V.rec.stop(); } catch (e) {}
}
function vGo() {
  if (VSR) return vSr();
  if (VREC) return vRec();
  return vDead();
}
function vSend(t) {
  const q = String(t || '').replace(/\s+/g, ' ').trim();
  V.lock = 1;
  try { if (V.rec) { if (V.rec.abort) V.rec.abort(); else if (V.rec.state !== 'inactive') V.rec.stop(); } } catch (e) {}
  const p = vParts(); if (p.i) p.i.value = q;
  V.rec = null; V.on = false;
  if (!q) return vSay('مسمعتش حاجة — دوس المايك تاني أو اكتب اللي محتاجه');
  askSubmit(q);
}
function vSr() {
  let r;
  try { r = new VSR(); } catch (e) { return vDead(); }
  V.mode = 'sr'; V.text = ''; V.rec = r; V.lock = 0;
  r.lang = 'ar-EG'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let done = false;
  r.onstart = () => vUi('listen');
  r.onresult = e => {
    if (V.lock) return;
    let it = '', f = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) f += t; else it += t; }
    if (f) V.text = (V.text + ' ' + f).trim();
    const p = vParts(); if (p.i) p.i.value = (V.text + ' ' + it).trim();
  };
  r.onerror = e => {
    done = true; V.rec = null;
    const er = (e && e.error) || '';
    if ((er === 'not-allowed' || er === 'service-not-allowed' || er === 'network') && VREC && V.tried !== 'rec') { V.tried = 'rec'; return vRec(); }
    if (er === 'no-speech') return vSay('مسمعتش حاجة — دوس المايك تاني أو اكتب اللي محتاجه');
    if (er === 'aborted') { vUi('idle'); return; }
    return vDead();
  };
  r.onend = () => {
    V.rec = null; if (done) return; done = true;
    const t = (V.text || '').trim();
    if (t) return vSend(t);
    return vSay('مسمعتش حاجة — دوس المايك تاني أو اكتب اللي محتاجه');
  };
  try { r.start(); vUi('listen'); } catch (e) { vDead(); }
}
function vRec() {
  V.mode = 'rec'; V.text = ''; V.chunks = []; V.lock = 0;
  navigator.mediaDevices.getUserMedia({ audio: true }).then(st => {
    V.stream = st;
    let mime = '';
    const cands = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
    for (const m of cands) { try { if (window.MediaRecorder.isTypeSupported(m)) { mime = m; break; } } catch (e) {} }
    V.mime = mime;
    let rec = null;
    try { rec = mime ? new MediaRecorder(st, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(st); } catch (e) { rec = null; }
    if (!rec) { vStopStream(); return vDead(); }
    V.rec = rec;
    rec.ondataavailable = e => { if (e.data && e.data.size) V.chunks.push(e.data); };
    rec.onstop = () => { vStopStream(); vUp(); };
    try { rec.start(); } catch (e) { vStopStream(); return vDead(); }
    vUi('listen');
    V.timer = setTimeout(() => { try { if (V.rec && V.rec.state !== 'inactive') V.rec.stop(); } catch (e) {} }, 20000);
  }).catch(() => vDead());
}
async function vUp() {
  vUi('busy');
  try {
    const blob = new Blob(V.chunks, { type: V.mime || 'audio/webm' });
    if (!blob.size) return vSay('مسمعتش حاجة — دوس المايك تاني أو اكتب اللي محتاجه');
    const b64 = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '').split(',')[1] || ''); fr.onerror = () => res(''); fr.readAsDataURL(blob); });
    if (!b64) return vDead();
    const r = await fetch(VURL, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: b64, mime: V.mime || 'audio/webm' }) });
    const d = await r.json().catch(() => null);
    const t = d && d.text ? String(d.text).trim() : '';
    if (!r.ok || !t) return vSay('مقدرتش أسمعك — اكتب اللي محتاجه');
    return vSend(t);
  } catch (e) { return vSay('مقدرتش أسمعك — اكتب اللي محتاجه'); }
}
let ASKT = null;
const ARN = t => String(t || '')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[^\u0600-\u06FFa-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim();
const ASK_TAGS = [
  { k: ['مواعين', 'صحون', 'اطباق', 'جلي', 'طبق', 'كوبايات'], tag: 'dishes' },
  { k: ['غسيل', 'هدوم', 'ملابس', 'غساله', 'بقع', 'اوتوماتيك', 'مسحوق'], tag: 'laundry' },
  { k: ['ارض', 'ارضيه', 'سيراميك', 'بلاط', 'تلميع', 'مساحه'], tag: 'floor' },
  { k: ['حمام', 'تواليت', 'مرحاض', 'حوض'], tag: 'bath' },
  { k: ['مطهر', 'كلور', 'تعقيم', 'ديتول', 'جراثيم'], tag: 'disinfect' },
  { k: ['معطر', 'بخور', 'ريحه', 'عطر', 'فواحه', 'جو'], tag: 'fragrance' },
  { k: ['شعر', 'شامبو', 'بشره', 'جسم', 'استحمام', 'صابون'], tag: 'personal' },
  { k: ['قوي', 'تقيل', 'مركز', 'شديد'], tag: 'strong' },
  { k: ['رخيص', 'اقتصادي', 'ارخص', 'سعر'], tag: 'cheap' },
  { k: ['عرض', 'عروض', 'خصم'], tag: 'offer' }
];
const ASK_HEALTH = ['حساسيه', 'مرض', 'جلد', 'حكه', 'طفح', 'علاج', 'دكتور', 'طبيه'];
function askTags(q) {
  const n = ARN(q); const out = [];
  ASK_TAGS.forEach(t => { if (t.k.some(k => n.indexOf(ARN(k)) > -1)) out.push(t.tag); });
  return out;
}
function askScore(p, n, tags) {
  let sc = 0;
  const hay = ARN((p.name || '') + ' ' + (p.detail || '') + ' ' + ((p.desc && p.desc.intro) || ''));
  n.split(' ').filter(w => w.length > 2).forEach(w => { if (hay.indexOf(w) > -1) sc += 2; });
  const cat = normCat(p.cat);
  if (tags.indexOf('fragrance') > -1 && cat === 'عطور') sc += 4;
  if (tags.indexOf('personal') > -1 && cat === 'شخصية') sc += 4;
  if (tags.indexOf('dishes') > -1 && /مواعين|صحون|جلي/.test(hay)) sc += 5;
  if (tags.indexOf('laundry') > -1 && /غسيل|مسحوق|جل|اوتوماتيك|ملابس|كلور/.test(hay)) sc += 5;
  if (tags.indexOf('floor') > -1 && /ارض|سيراميك|تلميع|كلور|منظف/.test(hay)) sc += 4;
  if (tags.indexOf('bath') > -1 && /حمام|تواليت|مطهر|كلور/.test(hay)) sc += 3;
  if (tags.indexOf('disinfect') > -1 && /ديتول|كلور|مطهر|تعقيم/.test(hay)) sc += 4;
  if (tags.indexOf('strong') > -1 && /مركز|قوي|جل/.test(hay)) sc += 1;
  if (tags.indexOf('cheap') > -1) sc += (p.price > 0 && p.price <= 40) ? 2 : 0;
  if (tags.indexOf('offer') > -1 && p.offer) sc += 3;
  return sc;
}
const ASK_FAQ = [
  { k: ['توصيل', 'الشحن', 'يوصل', 'بتوصلوا', 'التوصيل بكام'], a: () => ('التوصيل داخل الفيوم بـ ' + (FEE || 25) + ' ج.م على كل أوردر' + (AREAS.length ? '، و' + (+AREAFEE) + ' ج.م لو العنوان في ' + AREAS.join(' أو ') : '') + '، وبيوصلك لحد الباب.') },
  { k: ['امتي', 'امتى', 'مواعيد', 'ميعاد', 'وقت التوصيل'], a: () => ('بنوصل من ١٠ الصبح لحد ٩ بالليل. وفي صفحة الطلب تقدر تختار الساعة اللي تناسبك.') },
  { k: ['دفع', 'فودافون', 'كاش', 'فيزا', 'الفلوس'], a: () => ('الدفع كاش عند الاستلام، أو فودافون كاش على الرقم اللي بيظهرلك في صفحة الطلب.') },
  { k: ['ازاي اطلب', 'إزاي أطلب', 'اطلب ازاي', 'طريقة الطلب'], a: () => ('اختار المنتج، دوس «أضف للسلة»، وبعدين السلة و«ابعت الطلب». محتاج اسمك وتليفونك وعنوانك بس.') },
  { k: ['عجله', 'عجلة', 'لفة', 'اللفة'], a: () => ('عجلة الحظ بتلف مع طلباتك، ولو كسبت جايزة بتتحط في طلبك على طول.') },
  { k: ['كارت', 'القبطان'], a: () => ('كارت القبطان بيجمع طلباتك، ولما تكمل بتكسب هدية.') },
  { k: ['سعر', 'بكام', 'اسعار', 'غالي', 'رخيص'], a: () => { const ps = PRODUCTS.filter(p => p.price > 0).map(p => p.price); return 'الأسعار مكتوبة على كل منتج، وأرخص حاجة عندنا بـ ' + Math.min.apply(null, ps) + ' ج.م.'; } },
  { k: ['شكوي', 'شكوى', 'متاخر', 'متأخر', 'مشكلة', 'مشكله', 'طلبي فين', 'اوردر'], a: null },
  { k: ['عايز اطلب حاجه مش موجوده', 'مش موجود', 'طلب خاص'], a: null }
];
function askFaq(n) {
  for (const f of ASK_FAQ) { if (f.k.some(k => n.indexOf(ARN(k)) > -1)) return f; }
  return null;
}
function askAnswer(q) {
  const n = ARN(q);
  if (!n) return { kind: 'ask', text: 'اكتب سؤالك وأنا أرشحلك من منتجاتنا.' };
  if (ASK_HEALTH.some(h => n.indexOf(ARN(h)) > -1)) return { kind: 'none', text: 'الحاجات الطبيه مش من شغلي — اسأل دكتور أو صيدلي. أقدر أساعدك في المنظفات والعطور.' };
  const fq = askFaq(n);
  if (fq) {
    if (fq.a) return { kind: 'text', text: fq.a() };
    return { kind: 'wa', text: 'الحالة دي محتاجة القبطان بنفسه — اضغط واتساب وأنا أجهزلك الرسالة.' };
  }
  const tags = askTags(q);
  if (!tags.length && n.split(' ').length < 3) return { kind: 'ask', text: 'عايز أعرف سؤالك عن إيه بالظبط: مواعين، غسيل، أرضيات، حمام، عطور، ولا حاجة شخصية؟' };
  const scored = PRODUCTS.filter(p => p.price > 0).map(p => ({ p: p, sc: askScore(p, n, tags) }))
    .filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
  if (!scored.length || scored[0].sc < 2) return { kind: 'ask', text: 'مش واضح لي أقصد إيه. تحب أساعدك في مواعين، غسيل، أرضيات، حمام، عطور، ولا حاجة شخصية؟' };
  return { kind: 'ok', items: scored.slice(0, 2).map(x => x.p) };
}
function waAsk(q) {
  const txt = 'أهلاً منظفات القبطان، عندي استفسار: ' + (q || '').trim();
  return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(txt);
}
const AI_URL = SUPA_URL + '/functions/v1/ai-ask';
let AIB = 0;
function aiCatalog() { return PRODUCTS.filter(p => sellable(p)).map(p => ({ id: p.id, name: p.name, price: minPrice(p), cat: normCat(p.cat) })); }
async function aiAsk(q) {
  try {
    const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), 12000) : 0;
    const r = await fetch(AI_URL, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ q: q, items: aiCatalog() }), signal: ctl ? ctl.signal : undefined });
    if (tm) clearTimeout(tm);
    const d = await r.json();
    if (!r.ok || !d || d.ok !== true || !d.answer) return null;
    return d;
  } catch (e) { return null; }
}
function askCard(p) {
  return '<div class="askp">' + (p.img ? '<img src="' + p.img + '" alt="">' : '') +
    '<div class="askb"><b>' + esc(pname(p.name)) + '</b><span>' + (p.detail ? esc(p.detail) + ' · ' : '') + '<b>' + (hasSz(p) ? 'من ' : '') + money(minPrice(p)) + '</b></span></div>' +
    '<button type="button" class="go" data-askadd="' + p.id + '">أضف للسلة</button></div>';
}
function askView() {
  const st = ASKT || { q: '', ans: null };
  let h = '<button class="back" data-back="1">› رجوع للمنتجات</button><div class="sec"><span><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="vertical-align:-2px"><rect x="3.2" y="7.4" width="17.6" height="12.8" rx="4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="9.2" cy="13.4" r="1.5" fill="currentColor"/><circle cx="14.8" cy="13.4" r="1.5" fill="currentColor"/><path d="M12 4.4V7.4" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="3" r="1.5" fill="currentColor"/></svg> اسأل القبطان</span></div>';
  h += '<div class="note">اسألني عن أي حاجة في المنظفات أو العطور وأنا أرشحلك من منتجاتنا بس.' + (vHas() ? ' أو دوس 🎤 واتكلم.' : '') + '</div>';
  h += '<div class="askrow"><div class="askin"><input id="askq" type="text" placeholder="مثال: إيه أنسب صابون للمواعين؟" value="' + esc(st.q) + '">' + (vHas() ? '<button type="button" class="askmic" data-mic="ask" aria-label="اطلب بصوتك" title="اطلب بصوتك"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3.4a2.8 2.8 0 0 1 2.8 2.8v5a2.8 2.8 0 0 1-5.6 0v-5A2.8 2.8 0 0 1 12 3.4z"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0"/><path d="M12 17.8v2.8"/><path d="M8.8 20.6h6.4"/></svg></button>' : '') + '</div><button type="button" class="go" data-askgo="1">اسأل</button></div>' + (vHas() ? '<div class="vhint" id="vhint" hidden></div>' : '');
  if (st.ai && !st.ans) h += '<div class="note" style="opacity:.7">⏳ بجيب أقرب حاجة ليك…</div>';
  if (st.ans) {
    if (st.ans.kind === 'ok') h += '<div class="empty" style="text-align:right">' + (st.ans.text ? esc(st.ans.text) : 'أقرب حاجة لسؤالك:') + '</div>' + st.ans.items.map(askCard).join('');
    else if (st.ans.kind === 'wa') h += '<div class="empty">' + esc(st.ans.text) + '</div><a class="go" style="display:block;text-align:center;text-decoration:none;margin-top:8px" href="' + waAsk(st.q) + '" target="_blank" rel="noopener">💬 كلّم القبطان على واتساب</a>';
    else h += '<div class="empty">' + esc(st.ans.text) + '</div>';
  }
  view.innerHTML = h;
  try {
    const sp = +((WHEEL && WHEEL.invite_spins) || 0);
    if (sp > 0) { const k = 'invwsnd' + sp; if (store.get(k, '') !== '1') { store.set(k, '1'); setTimeout(() => wPlay('inv'), 450); } }
  } catch (e) {}
}
function askSubmit(q) {
  q = String(q || '');
  if (!q.trim()) { ASKT = { q: '', ans: { kind: 'ask', text: 'اكتب سؤالك وأنا أرشحلك من منتجاتنا.' } }; if (tab === 'ask') render(true); return; }
  const local = askAnswer(q);
  const my = ++AIB;
  let shown = false;
  const show = (ans) => { if (shown || my !== AIB) return; shown = true; clearTimeout(tm); ASKT = { q: q, ans: ans }; if (tab === 'ask') render(true); };
  ASKT = { q: q, ans: null, ai: 1 }; if (tab === 'ask') render(true);
  const tm = setTimeout(() => { if (local && my === AIB) show(local); }, 4000);
  aiAsk(q).then(d => {
    if (my !== AIB) { clearTimeout(tm); return; }
    let ans = local;
    if (d) {
      if (/^HANDOFF/i.test(String(d.answer).trim())) ans = { kind: 'wa', text: 'الحالة دي محتاجة القبطان بنفسه — اضغط واتساب وأنا أجهزلك الرسالة.' };
      else {
        let items = (d.ids || []).map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean).slice(0, 2);
        if (!items.length && local && local.items) items = local.items;
        ans = items.length ? { kind: 'ok', items: items, text: d.answer } : { kind: 'text', text: d.answer };
      }
    }
    show(ans);
  });
}
function render(keepScroll) { try { loadFavs(); } catch (e) {} badge(); syncRevTab(); document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); const y = scrollY; if (det !== null && tab === 'shop') detailView(PRODUCTS.find(p => p.id === det)); else tab === 'shop' ? shop() : tab === 'ask' ? askView() : tab === 'reviews' ? reviewsView() : tab === 'orders' ? ordersView() : tab === 'invite' ? inviteView() : tab === 'fav' ? favView() : (cartView(), loadCredit()); if (keepScroll) scrollTo(0, y); try { vidObserve(); } catch (e) {} }
async function placeOrder(btn) {
  if (!ready()) return;
  const L = lines();
  const items = L.map(l => ({ id: l.id, name: l.name, qty: l.q, price: l.price, opt: l.opt || undefined }));
  const msg = $('#pmsg'); btn.disabled = true; btn.textContent = 'بيتبعت...';
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/place_order_v2', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_name: info.name.trim(), p_phone: info.phone.trim(), p_address: info.address.trim(), p_city: 'الفيوم', p_payment: PAY, p_items: items, p_total: grand() }) });
    const res = await r.json();
    if (!r.ok && res && /not registered/.test(res.message || '')) { store.set('reg', null); location.reload(); return; }
    if (!r.ok && res && /too many/.test(res.message || '')) { const er = new Error('lim'); er.lim = 1; throw er; }
    const id = res && res.id;
    if (!r.ok || typeof id !== 'number' || !res.token) throw new Error('x');
    MYO = MYO.filter(o => o.id !== id); MYO.unshift({ id: id, token: res.token }); store.set('myorders', MYO); MYDATA = null;
    try { if (VFIMG) { fetch(SUPA_URL + '/rest/v1/rpc/order_set_vfimg', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_token: res.token, p_img: VFIMG }) }).catch(() => {}); VFIMG = ''; } } catch (e) {}
    try { fetch(SUPA_URL + '/rest/v1/rpc/order_set_did', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_token: res.token, p_did: localStorage.getItem('did') || '' }) }).catch(() => {}); } catch (e) {}
    try { if (SLOT) fetch(SUPA_URL + '/rest/v1/rpc/order_set_slot', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_token: res.token, p_slot: SLOT }) }).catch(() => {}); } catch (e) {}
    let dsc = 0; try { const rc = store.get('refcode', ''); if (rc) { await rp('ref_apply', { p_code: rc, p_order_id: id, p_token: res.token }); store.set('refcode', ''); } if (CREDIT > 0) { const u = await rp('ref_use_credit', { p_order_id: id, p_token: res.token }); if (u && u.ok) dsc = +u.discount || 0; CREDIT = 0; CREDPH = ''; } } catch (e) {}
    try { if (WHEEL && WHEEL.open_prize) { const wu = await rp('wheel_use', { p_phone: info.phone.trim(), p_order_id: id, p_token: res.token }); if (wu && wu.ok) { dsc += (+wu.discount || 0); } WHEEL.open_prize = null; } } catch (e) {}
    let LOYG = ''; try { const lu = await rp('loyalty_use', { p_phone: info.phone.trim(), p_order_id: id, p_token: res.token }); if (lu && lu.ok && lu.gift) LOYG = lu.gift; LOY = null; LOYLOADED = false; } catch (e) {}
    const wl = waLink(); const gt = total() + feeNow() - dsc; const payP = PAY; try { if (localStorage.getItem('mute') !== '1') { const oa = new Audio('order.mp3'); oa.play().catch(() => {}); } } catch (e) {}
    cart = {}; store.set('cart', cart); badge(); CLAST = ''; cartSync(1);
    JUST = { id: id, gt: gt, pay: payP, askPush: false, gift: LOYG }; if (canPush()) { if (Notification.permission === 'granted') pushSave({ id: id, token: res.token }).catch(() => {}); else if (Notification.permission === 'default') JUST.askPush = true; } tab = 'orders'; det = null; render(); scrollTo(0, 0); loadMyOrders();
  } catch (err) {
    btn.disabled = false; btn.textContent = 'ابعت الطلب';
    msg.style.color = '#b3261e'; if (err && err.lim) { msg.innerHTML = 'عندك طلبات لسه مستنية تأكيد أو وصلت الحد اليومي. استنى لما نكلمك أو كلمنا على واتساب.'; return; } msg.innerHTML = 'مفيش اتصال أو حصلت مشكلة. جرّب تاني، أو ابعت الطلب على واتساب: <a href="' + waLink() + '" target="_blank" rel="noopener" style="color:#1a9a52;font-weight:700">واتساب</a>';
  }
}
document.addEventListener('click', e => {
  const sx = e.target.closest('[data-shx]'); if (sx) { closeShare(); return; }
  const sc = e.target.closest('[data-shcopy]'); if (sc) { copyTxt(sc.dataset.shcopy, sc); return; }
  const sm = e.target.closest('[data-shmsg]'); if (sm) { if (nativeShare(openShare._p, sm.dataset.shpkg || '')) { closeShare(); return; } openMessenger(sm.dataset.shmsg); return; }
  const wb = e.target.closest('[data-wheel]'); if (wb) { openWheel(); return; }
  const wc = e.target.closest('[data-wclose]'); if (wc) { const o = document.getElementById('wovl'); if (o) { o.classList.remove('on'); setTimeout(() => o.remove(), 250); } return; }
  const shc = e.target.closest('#sharecart');
  if (shc) { shareCartImage(); return; }
  const pl = e.target.closest('#place');
  if (pl) { placeOrder(pl); return; }
  const wa = e.target.closest('a.wa');
  if (wa && /Android/i.test(navigator.userAgent)) { e.preventDefault(); location.href = wa.href; return; }
  const t = e.target.closest('button');
  if (!t) { const vd = e.target.closest('video[data-dvid]'); if (vd) { if (vd.paused) { const q = vd.play(); if (q && q.catch) q.catch(() => {}); } else vd.pause(); return; } const c = e.target.closest('[data-open]'); if (c) openP(+c.dataset.open); return; }
  if (t.dataset.vsnd) { toggleVidSound(t); return; }
  if (t.dataset.back) { vCancel(); if (history.state && history.state.d) history.back(); else closeP(); }
  else if (t.dataset.offjump) { const p = PRODUCTS.filter(offOn)[0]; if (!p) return; const oc = normCat(p.cat); if (oc !== CAT) { CAT = oc; document.querySelectorAll('#cats .cat').forEach(x => x.classList.toggle('on', x.dataset.cat === CAT)); } if (q) { q = ''; const qi = $('#q'); if (qi) qi.value = ''; } openP(p.id); }
  else if (t.dataset.share) { shareProduct(PRODUCTS.find(x => x.id === +t.dataset.share)); }
  else if (t.dataset.star) { const id = +t.dataset.oid, n = +t.dataset.star; RATE[id] = n; document.querySelectorAll('.star[data-oid="' + id + '"]').forEach(b => b.classList.toggle('on', +b.dataset.star <= n)); }
  else if (t.dataset.skiprate) { const id = +t.dataset.skiprate; MYO = MYO.filter(o => o.id !== id); store.set('myorders', MYO); MYDATA = (MYDATA || []).filter(o => o.id !== id); render(true); }
  else if (t.dataset.push) { enablePush(t); }
  else if (t.dataset.sendrate) { sendRate(+t.dataset.sendrate, t); }
  else if (t.dataset.fav) { toggleFav(+t.dataset.fav); }
  else if (t.dataset.fb) { fbPick(+t.dataset.oid, t.dataset.fb === '1'); }
  else if (t.dataset.fthx) { FIRSTTHX = ''; store.set('firstthx', ''); render(true); }
  else if (t.dataset.fbr) { fbReason(+t.dataset.oid, t.dataset.fbr); }
  else if (t.dataset.favx) { FAVDROP = null; render(true); }
  else if (t.dataset.vrate) { vRecStart(+t.dataset.vrate); }
  else if (t.dataset.vstop) { if (RC) { RC.stop(); RC = null; } }
  else if (t.dataset.vcancel) { if (RC) { RC.cancel(); RC = null; } const id = +t.dataset.vcancel; delete RV[id]; const b2 = $('#vrt-' + id); if (b2) b2.innerHTML = vrateHtml(id); }
  else if (t.dataset.vplay) { vPlay(+t.dataset.vplay); }
  else if (t.dataset.vdel) { const id = +t.dataset.vdel; delete RV[id]; const b2 = $('#vrt-' + id); if (b2) b2.innerHTML = vrateHtml(id); }
  else if (t.dataset.pay) { PAY = t.dataset.pay; store.set('pay', PAY); render(true); }
  else if (t.dataset.adclick) { adHit(t.dataset.adclick, 'click'); }
  else if (t.dataset.ratep) { rateProduct(+t.dataset.ratep, +t.dataset.stars); }
  else if (t.dataset.reorder) { reorder(+t.dataset.reorder); }
  else if (t.dataset.recv) { confirmReceived(+t.dataset.recv, t); }
  else if (t.dataset.ask) { vCancel(); ASKT = { q: '', ans: null }; tab = 'ask'; render(); scrollTo(0, 0); }
  else if (t.dataset.askgo) { askSubmit(($('#askq') || {}).value || ''); }
  else if (t.dataset.mic) {
    if (V.on) { vStop(); return; }
    if (t.dataset.mic === 'home') { vCancel(); ASKT = { q: '', ans: null }; tab = 'ask'; render(); scrollTo(0, 0); vGo(); return; }
    vGo();
    return;
  }
  else if (t.dataset.askadd) { const p = PRODUCTS.find(x => x.id === +t.dataset.askadd); if (p) { if (!sellable(p)) { note('المنتج ده غير متاح حاليًا'); } else if (hasSz(p) || p.opts) { note('اختار ' + (hasSz(p) ? 'الحجم' : p.opts.title) + ' الأول'); openP(p.id); } else { change('' + p.id, 1); t.textContent = 'اتضاف ✓'; } } }
  else if (t.dataset.copy) { try { navigator.clipboard.writeText(t.dataset.copy); t.textContent = 'اتنسخ ✓'; } catch (e) { t.textContent = t.dataset.copy; } }
  else if (t.dataset.tab) { vCancel(); det = null; JUST = null; tab = t.dataset.tab; render(); scrollTo(0, 0); if (tab === 'orders') loadMyOrders(); if (tab === 'invite') loadWheelState(); }
  else if (t.dataset.open) openP(+t.dataset.open);
  else if (t.dataset.sel) { SEL = t.dataset.sel; render(true); }
  else if (t.dataset.add) change(t.dataset.add, 1);
  else if (t.dataset.inc) change(t.dataset.inc, 1);
  else if (t.dataset.dec) change(t.dataset.dec, -1);
});

const cachedLive = store.get('liveProducts', null);
if (Array.isArray(cachedLive) && cachedLive.length) PRODUCTS = cachedLive;
pruneCart();
applyPend();
render(); loadRevData(); if (tab === 'orders') loadMyOrders();
try { cardBanner(); if (PENDCARD && String((info && info.phone) || '').length >= 10) setTimeout(() => { bindPending(); }, 600); } catch (e) {}
async function liveProducts() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/products?select=id,name,detail,price,cat,offer,old_price,offer_until,opts,sort,stock&order=sort.asc', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
    if (!r.ok) return;
    const rows = await r.json();
    if (!Array.isArray(rows) || !rows.length) return;
    const oldImg = {};
    (cachedLive || []).forEach(p => { if (p && p.img) oldImg[p.id] = p.img; });
    (PRODUCTS || []).forEach(p => { if (p && p.img) oldImg[p.id] = p.img; });
    PRODUCTS = rows.map(x => ({ id: x.id, name: x.name, detail: x.detail || '', until: x.offer_until ? +new Date(x.offer_until) : 0, price: (x.offer === true && x.offer_until && +new Date(x.offer_until) <= Date.now() && +x.old_price > 0) ? +x.old_price : (+x.price || 0), img: x.img || '', poster: (x.opts && typeof x.opts.poster === 'string' && /^https:\/\//.test(x.opts.poster)) ? x.opts.poster : '', video: (x.opts && typeof x.opts.video === 'string' && /^https:\/\//.test(x.opts.video)) ? x.opts.video : '', cat: normCat(x.cat), offer: x.offer === true, old: +x.old_price || 0, opts: (x.opts && Array.isArray(x.opts.choices) && x.opts.choices.length) ? { title: x.opts.title || 'الاختيار', choices: x.opts.choices.map(String) } : null, sizes: (x.opts && Array.isArray(x.opts.sizes) ? x.opts.sizes : []).map(z => ({ name: String((z && (z.name || z.n)) || '').trim(), price: +(z && (z.price || z.p)) || 0 })).filter(z => z.name && z.price > 0).length ? (x.opts.sizes.map(z => ({ name: String((z && (z.name || z.n)) || '').trim(), price: +(z && (z.price || z.p)) || 0 })).filter(z => z.name && z.price > 0)) : null, desc: (x.intro || (Array.isArray(x.pts) && x.pts.length)) ? { intro: x.intro || '', pts: Array.isArray(x.pts) ? x.pts : [] } : null }));
    PRODUCTS.forEach(p => { if (oldImg[p.id]) p.img = oldImg[p.id]; });
    pruneCart();
    
/* ===== فيديو رأس السنة ٢٠٢٧ — من ١٢:٠٠ لـ ١٢:٢٥ بالليل ===== */
function nyPreload() {
  try {
    const start = new Date('2027-01-01T00:00:00+02:00').getTime();
    const end = start + 30 * 60 * 1000;
    if (Date.now() < start || Date.now() > end) return;
    if (sessionStorage.getItem('nyv2027') === '1') return;
    if (document.getElementById('nypre')) return;
    const l = document.createElement('link');
    l.id = 'nypre'; l.rel = 'preload'; l.as = 'video'; l.href = 'ny2027-v3.mp4?v=274';
    document.head.appendChild(l);
    const pv = document.createElement('video');
    pv.id = 'nyprevid'; pv.src = 'ny2027-v3.mp4?v=274'; pv.preload = 'auto'; pv.muted = true; pv.playsInline = true;
    pv.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px';
    document.body.appendChild(pv);
  } catch (e) {}
}
function nyVideo() {
  try {
    const start = new Date('2027-01-01T00:00:00+02:00').getTime();
    const end = start + 30 * 60 * 1000;
    const now = Date.now();
    if (now < start || now > end) return;
    if (sessionStorage.getItem('nyv2027') === '1') return;
    sessionStorage.setItem('nyv2027', '1');
    const d = document.createElement('div');
    d.id = 'nyv';
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden';
    d.innerHTML = '<video id="nyvv" src="ny2027-v3.mp4?v=274" poster="ny2027.jpg?v=274" playsinline webkit-playsinline muted autoplay loop preload="auto" style="width:100%;height:100%;object-fit:contain;background:#000"></video>'
      + '<button type="button" id="nyvx" aria-label="قفل" style="position:absolute;top:14px;left:14px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:18px;cursor:pointer;z-index:3">✕</button>'
      + '<button type="button" id="nyvplay" style="position:absolute;inset:0;width:100%;height:100%;border:0;background:rgba(0,0,0,.15);display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;cursor:pointer;z-index:2">'
      + '<span style="width:88px;height:88px;border-radius:50%;background:rgba(11,42,74,.82);border:2px solid rgba(245,201,69,.85);display:flex;align-items:center;justify-content:center;color:#f5c945;font-size:34px;padding-left:6px;box-shadow:0 8px 26px rgba(0,0,0,.5)">▶</span>'
      + '<span style="font-family:inherit;font-weight:900;font-size:16px;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.8)">دوس للتشغيل</span></button>'
      + '<button type="button" id="nyvs" style="position:absolute;bottom:20px;left:50%;transform:translateX(-50%);padding:11px 20px;border-radius:999px;border:1px solid rgba(245,201,69,.65);background:rgba(11,42,74,.85);color:#f5c945;font-family:inherit;font-weight:800;font-size:14px;cursor:pointer;z-index:3;display:none">🔊 شغّل الصوت</button>';
    document.body.appendChild(d);
    try { if (typeof BG !== 'undefined' && BG) BG.pause(); } catch (e) {}
    const v = document.getElementById('nyvv');
    const pb = document.getElementById('nyvplay');
    const sb = document.getElementById('nyvs');
    const hidePlay = () => { if (pb) pb.style.display = 'none'; };
    const start_ = (withSound) => {
      try { v.muted = !withSound; if (withSound) v.volume = 1; } catch (e) {}
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
      hidePlay();
      if (sb) sb.style.display = 'none';
    };
    const tryPlay = async (allowSound) => {
      if (!v.paused) { hidePlay(); return true; }
      try {
        v.muted = !allowSound;
        if (allowSound) v.volume = 1;
        await v.play();
        hidePlay();
        if (allowSound) { if (sb) sb.style.display = 'none'; }
        else { if (sb) sb.style.display = 'block'; }
        return true;
      } catch (err) {
        if (allowSound) return tryPlay(false);
        if (pb) pb.style.display = 'flex';
        if (sb) sb.style.display = 'block';
        return false;
      }
    };
    tryPlay(true);
    v.addEventListener('loadeddata', () => { if (v.paused && v.readyState >= 2) tryPlay(false); });
    v.addEventListener('canplay', () => { if (v.paused) tryPlay(false); });
    v.addEventListener('error', () => { try { v.load(); } catch (e) {} });
    setTimeout(() => { if (v.paused) tryPlay(false); }, 900);
    setTimeout(() => { if (v.paused) tryPlay(false); }, 2200);
    const once = () => { if (v.paused) tryPlay(true); window.removeEventListener('scroll', once); document.removeEventListener('touchstart', once); };
    window.addEventListener('scroll', once, { passive: true });
    document.addEventListener('touchstart', once, { passive: true });
    d.addEventListener('click', (e) => { if (e.target && e.target.closest && e.target.closest('#nyvx')) return; start_(true); });
    v.addEventListener('playing', hidePlay);
    v.addEventListener('ended', () => { if (sb) sb.style.display = 'none'; hidePlay(); });
    const x = document.getElementById('nyvx');
    if (x) x.addEventListener('click', (e) => { e.stopPropagation(); try { v.pause(); } catch (er) {} d.remove(); });
  } catch (e) {}
}
store.set('liveProducts', PRODUCTS); cartSync(1); loadRatings().then(() => { if (tab === 'shop') render(true); }); loadMyRatings(); loadAds(); nyPreload(); nyVideo();
    applyPend();
    render(true);
    loadImgs();
    favCheck();
  } catch (e) {}
}
function patchImgs(ids) {
  ids.forEach(id => {
    const p = PRODUCTS.find(q => q.id === id);
    if (!p || !p.img) return;
    document.querySelectorAll('img[data-pimg="' + id + '"]').forEach(im => { if (!im.getAttribute('src')) im.src = p.img; });
    document.querySelectorAll('video[data-pvid="' + id + '"]').forEach(v => { if (!v.getAttribute('poster')) v.poster = p.img; });
  });
}
let IMGLOADING = false;
async function loadImgs() {
  if (IMGLOADING) return; IMGLOADING = true;
  try {
    const onScreen = [...document.querySelectorAll('img[data-pimg]')].filter(i => !i.getAttribute('src')).map(i => +i.dataset.pimg);
    const rest = PRODUCTS.filter(p => !p.img).map(p => p.id);
    const need = [...new Set(onScreen.concat(rest))];
    for (let i = 0; i < need.length; i += 10) {
      const ids = need.slice(i, i + 10);
      try {
        const r = await fetch(SUPA_URL + '/rest/v1/products?select=id,img&id=in.(' + ids.join(',') + ')', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
        if (r.ok) {
          const rows = await r.json();
          rows.forEach(x => { const p = PRODUCTS.find(q => q.id === x.id); if (p) p.img = x.img || ''; });
          patchImgs(ids);
        }
      } catch (e) {}
    }
    try { store.set('liveProducts', PRODUCTS); } catch (e) {}
  } catch (e) {} finally { IMGLOADING = false; }
}
function updateTimedOffers() {
  const now = Date.now();
  let hasActiveTimedOffer = false;
  let changed = false;
  for (const p of PRODUCTS) {
    if (!p.offer || !p.until) continue;
    if (p.until > now) {
      hasActiveTimedOffer = true;
      continue;
    }
    if (p.old > 0 && p.price !== p.old) p.price = p.old;
    p.offer = false;
    changed = true;
  }
  if (changed) {
    try { store.set('liveProducts', PRODUCTS); } catch (e) {}
  }
  if (tab === 'shop' && (hasActiveTimedOffer || changed)) render(true);
  else if (tab === 'cart' && changed) render(true);
}
setInterval(() => {
  if (!document.hidden) updateTimedOffers();
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateTimedOffers();
});
liveProducts();
(function () { try { let did = localStorage.getItem('did'); if (!did) { did = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)); localStorage.setItem('did', did); } fetch(SUPA_URL + '/rest/v1/rpc/app_ping', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: did, p_ua: (navigator.userAgent || '').slice(0, 400) }) }).catch(() => {}); } catch (e) {} })();
loadFee(); loadBday();

/* bgm */
let BG = null;
function bgmMuted() { try { return localStorage.getItem('mute') === '1'; } catch (e) { return false; } }
const BGM_ON = true;
function startBgm() {
  if (!BGM_ON) return;
  try {
    if (!BG) { BG = new Audio('bgm.mp3'); BG.loop = true; BG.volume = 0.35; }
    if (bgmMuted()) { BG.pause(); return; }
    BG.play().catch(() => {});
  } catch (e) {}
}
function bgmSync() { if (!BG) return; if (bgmMuted()) BG.pause(); else BG.play().catch(() => {}); }
(function () { const f = () => { if (document.getElementById('salatSplash')) return; startBgm(); ['pointerdown', 'touchstart', 'keydown'].forEach(t => removeEventListener(t, f, true)); }; ['pointerdown', 'touchstart', 'keydown'].forEach(t => addEventListener(t, f, true)); })();
document.addEventListener('visibilitychange', () => { if (!BG) return; if (document.hidden) BG.pause(); else bgmSync(); });
/* salatSplash */
(function () {
  const s = document.createElement('div');
  s.id = 'salatSplash';
  s.setAttribute('style', 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,#123a63,#071b31);transition:opacity .7s ease;opacity:1;cursor:pointer');
  const bar = '<div style="width:70px;height:2px;margin:0 auto 22px;background:#f5c945;border-radius:2px"></div>';
  const bar2 = '<div style="width:70px;height:2px;margin:22px auto 0;background:#f5c945;border-radius:2px"></div>';
  const show = (t, sub) => { s.innerHTML = '<div style="text-align:center;padding:24px">' + bar + '<div style="font-size:32px;font-weight:800;color:#f5c945;line-height:1.7;font-family:inherit">' + t + '</div>' + bar2 + '<div style="margin-top:18px;font-size:14px;color:#d9e2ee">' + sub + '</div></div>'; };
  show('صلّي على النبي محمد ﷺ', 'منظفات القبطان');
  document.body.appendChild(s);
  let closed = false, timer = null, started = false;
  const close = () => { if (closed) return; closed = true; if (started) setTimeout(startBgm, 0); s.style.opacity = '0'; s.style.pointerEvents = 'none'; setTimeout(() => s.remove(), 800); };
  s.addEventListener('click', close);
  try {
    const a1 = new Audio('salat.mp3'), a2 = new Audio('welcome.mp3'); a1.preload = 'auto'; a2.preload = 'auto';
    a1.onplaying = () => { if (started) return; started = true; clearTimeout(timer); timer = setTimeout(close, 15000); };
    a1.onended = () => { if (!closed) show('أهلاً وسهلاً بكم', 'في منظفات القبطان'); a2.play().catch(() => {}); };
    a2.onended = () => { setTimeout(close, 500); startBgm(); };
    const go = () => { a1.play().catch(() => {}); };
    a1.play().catch(() => {
      const once = () => { go(); ['pointerdown', 'touchstart', 'keydown'].forEach(t => removeEventListener(t, once, true)); };
      ['pointerdown', 'touchstart', 'keydown'].forEach(t => addEventListener(t, once, true));
    });
  } catch (e) {}
  timer = setTimeout(() => { if (!started) close(); }, 3800);
})();

/* uiSounds */
(function () {
  let ctx = null, muted = false;
  try { muted = localStorage.getItem('mute') === '1'; } catch (e) {}
  const AC = window.AudioContext || window.webkitAudioContext;
  const get = () => { if (!AC) return null; if (!ctx) { try { ctx = new AC(); } catch (e) { return null; } } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; };
  const tone = (c, f, t0, dur, vol, type, f2) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  };
  const play = kind => {
    if (muted) return; const c = get(); if (!c) return; const t = c.currentTime + 0.005;
    if (kind === 'add') { tone(c, 660, t, 0.09, 0.12, 'sine'); tone(c, 990, t + 0.07, 0.14, 0.12, 'sine'); }
    else if (kind === 'ok') { tone(c, 523, t, 0.12, 0.12, 'sine'); tone(c, 659, t + 0.1, 0.12, 0.12, 'sine'); tone(c, 784, t + 0.2, 0.22, 0.12, 'sine'); }
    else if (kind === 'minus') { tone(c, 520, t, 0.05, 0.1, 'triangle', 360); }
    else if (kind === 'tab') { tone(c, 700, t, 0.05, 0.09, 'triangle', 520); }
    else { tone(c, 900, t, 0.035, 0.1, 'triangle', 600); }
  };
  window.uiSound = play;
  const kindOf = el => {
    if (el.closest('#salatSplash')) return null;
    if (el.closest('#place')) return 'tick';
    if (el.closest('[data-add]')) return 'add';
    const b = el.closest('button, .pay button, .vfcopy, a, [data-tab], [data-d], [data-det], .card');
    if (!b) return null;
    if (b.dataset && b.dataset.tab) return 'tab';
    if (b.textContent.trim() === '−' || b.textContent.trim() === '-') return 'minus';
    return 'tick';
  };
  let dx = 0, dy = 0, moved = false, down = false;
  addEventListener('pointerdown', e => { dx = e.clientX; dy = e.clientY; moved = false; down = true; }, true);
  addEventListener('pointermove', e => { if (down && (Math.abs(e.clientX - dx) > 8 || Math.abs(e.clientY - dy) > 8)) moved = true; }, true);
  addEventListener('pointercancel', () => { moved = true; down = false; }, true);
  addEventListener('scroll', () => { moved = true; }, true);
  addEventListener('pointerup', () => { down = false; }, true);
  addEventListener('click', e => { if (moved) { moved = false; return; } if (e.target.closest && e.target.closest('#muteBtn')) return; const k = e.target.closest ? kindOf(e.target) : null; if (k) play(k); }, true);
  const m = document.createElement('button');
  m.id = 'muteBtn'; m.type = 'button'; m.setAttribute('aria-label', 'الصوت');
  m.setAttribute('style', 'position:fixed;top:10px;left:10px;z-index:50;width:34px;height:34px;border-radius:50%;border:1px solid rgba(245,201,69,.6);background:rgba(7,27,49,.55);color:#f5c945;font-size:16px;line-height:1;padding:0;cursor:pointer');
  const paint = () => { m.innerHTML = muted ? "<svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"M4 9.2v5.6h3.6L13 18.6V5.4L7.6 9.2H4z\" fill=\"#8fa3b8\"/><path d=\"M16 9.5l5 5M21 9.5l-5 5\" fill=\"none\" stroke=\"#8fa3b8\" stroke-width=\"1.9\" stroke-linecap=\"round\"/></svg>" : "<svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"M4 9.2v5.6h3.6L13 18.6V5.4L7.6 9.2H4z\" fill=\"#f5c945\"/><path d=\"M15.6 8.7a4.7 4.7 0 0 1 0 6.6M18.2 6.2a8.2 8.2 0 0 1 0 11.6\" fill=\"none\" stroke=\"#f5c945\" stroke-width=\"1.9\" stroke-linecap=\"round\"/></svg>"; m.classList.toggle('off', muted); m.setAttribute('aria-pressed', muted ? 'true' : 'false'); };
  paint();
  m.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('mute', muted ? '1' : '0'); } catch (e) {} paint(); bgmSync(); if (!muted) play('tick'); });
  (document.querySelector('.hero') || document.body).appendChild(m);
})();

/* myOrdersRefresh */
loadMyOrders();
setInterval(() => { if (!document.hidden) loadMyOrders(); }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadMyOrders(); });

/* ===== دعوة صديق ===== */
let INV = null, INVBUSY = false;
const refNote = () => { const rc = store.get('refcode', ''); return rc && !MYO.length ? '<div class="vfnote" style="margin-bottom:12px">🎁 كود دعوة صديقك <b dir="ltr">' + esc(rc) + '</b> متسجل. أول طلب ليك هيحسبه له.</div>' : ''; };
async function loadInvite() {
  const ph = (info.phone || '').replace(/\D/g, ''); if (ph.length < 10 || INVBUSY) return; INVBUSY = true;
  const r = await rp('ref_get_code', { p_phone: ph }); INVBUSY = false; INV = r && r.code ? r : false; if (tab === 'invite') inviteView();
}
function invLeftText(n) {
  n = Math.max(0, Math.min(3, +n || 0));
  if (n >= 3) return 'العجلة فتحت — لفّها';
  if (n === 2) return 'فاضلة دعوة واحدة';
  if (n === 1) return 'فاضل دعوتين';
  return 'فاضل ٣ دعوات';
}
function wDayText() {
  const d = (WHEEL && Array.isArray(WHEEL.days)) ? WHEEL.days : [];
  const nm = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  if (!d.length) return 'قريب';
  return 'يوم ' + d.map(x => nm[+x] || '').filter(Boolean).join(' و');
}
function inviteWheel() {
  const prizes = (WHEEL && WHEEL.prizes) || [];
  if (prizes.length < 2) return '';
  const spins = +WHEEL.invite_spins || 0;
  const open = spins > 0;
  const canSpin = !!WHEEL.on; // عجلة الدعوات شغالة أي يوم
  const prog = Math.max(0, Math.min(3, +(INV && INV.progress) || 0));
  const n = prizes.length, seg = 360 / n;
  const cols = WCOLS;
  const stops = prizes.map((p, i) => cols[i % cols.length] + ' ' + (i * seg) + 'deg ' + ((i + 1) * seg) + 'deg').join(',');
  const labs = prizes.map((p, i) => {
    const f = wFitName(wheelShort(p));
    return '<div class="wlab" style="transform:rotate(' + (i * seg + seg / 2) + 'deg)"><span style="transform:rotate(' + (-(i * seg + seg / 2)) + 'deg);color:' + (i % 2 ? '#f7e7a8' : '#0b2a4a') + ';font-size:' + f.fs + 'px;line-height:1.08;display:inline-block;max-width:84px">' + f.lines.map(esc).join('<br>') + '</span></div>';
  }).join('');
  const face = '<div class="wface" id="wface" style="background:conic-gradient(from 0deg,' + stops + ');transform:rotate(' + WROT + 'deg)"><div class="whub"><img src="logo.jpg" alt=""></div>' + labs + '</div>';
  return '<div class="iwheel' + (open ? ' open' : '') + '">'
    + '<div class="iwt">' + esc(WHEEL.title || 'عجلة الحظ') + '</div>'
    + '<div class="wwrap iwwrap"><div class="wbulbs">' + WBLB + '</div><div class="wptr"><i></i></div>' + face + (open ? '' : '<div class="iwveil"></div><div class="iwlock">🔒</div>') + '</div>'
    + (open
      ? (canSpin
        ? '<div class="iwmsg ok"><b>العجلة فتحت — لفّها</b><small>لفة واحدة من دعواتك، والجايزة بتتسجل مع طلبك الجاي.</small></div><button type="button" class="wgo" id="wgo">لف العجلة</button><div class="wmsg" id="wmsg"></div>'
        : '<div class="iwmsg"><b>لفتك جاهزة — العجلة بتفتح ' + wDayText() + '</b><small>لفتك محفوظة وهتلاقيها هنا أول ما العجلة تفتح.</small></div>')
      : '<div class="iwmsg"><b>' + invLeftText(prog) + '</b><small>كل صاحب يطلب أول أوردر بكودك بيتحسب. أول ما توصل ٣، العجلة تفتح هنا على طول.</small></div>')
    + '</div>';
}
function inviteView() {
  const ph = (info.phone || '').replace(/\D/g, '');
  const link = location.origin + location.pathname + '?ref=' + (INV && INV.code || '');
  const txt = 'جرّب تطبيق منظفات القبطان، توصيل لحد البيت في الفيوم 🧴\nاستخدم كود الدعوة ' + (INV && INV.code || '') + ' عند أول طلب.\n' + link;
  let h = '<div class="invh"><div class="invi">🎁</div><h2>ادعو 3 أصحاب واكسب لفة على عجلة الحظ</h2><p>كل صاحب يطلب أول أوردر بكودك ويستلمه، تقدّمك بيزيد خطوة. لما توصل ٣، العجلة تفتح على طول وتاخد لفتك.</p></div>';
  if (ph.length < 10) h += '<label class="f"><span>اكتب رقم تليفونك عشان نطلعلك كودك</span><input type="tel" id="inv-phone" placeholder="01xxxxxxxxx"></label><button class="go" id="inv-go" type="button" style="width:100%">هات كودي</button>';
  else if (INV === null) { h += '<div class="hint">بنحضّر كودك...</div>'; loadInvite(); }
  else if (INV === false) h += '<div class="hint">مفيش اتصال دلوقتي. جرّب تاني.</div><button class="go" id="inv-retry" type="button">إعادة المحاولة</button>';
  else {
    const INVPRG = (+INV.spins || 0) > 0 ? 3 : Math.max(0, Math.min(3, +(INV.progress) || 0));
    h += '<div class="invc"><small>كودك</small><b dir="ltr">' + esc(INV.code) + '</b><button type="button" class="vfcopy" data-copy="' + esc(INV.code) + '">نسخ</button></div>'
      + '<a class="wa" id="inv-wa" href="https://wa.me/?text=' + encodeURIComponent(txt) + '" target="_blank" rel="noopener">ابعت الدعوة على واتساب</a>'
      + '<div class="invp"><div class="invpt">تقدّمك للفة الجاية: <b>' + INVPRG + ' من 3</b></div><div class="invbar"><i style="width:' + Math.round(INVPRG / 3 * 100) + '%"></i></div><div class="invleft' + ((+INV.spins || 0) > 0 ? ' ok' : '') + '">' + invLeftText(INVPRG) + '</div></div>' + inviteWheel()
      + '<div class="invs"><div><b>' + INV.invited + '</b><span>صحاب طلبوا بكودك</span></div><div><b>' + INV.delivered + '</b><span>طلباتهم اتسلمت</span></div><div><b>' + (+INV.spins || 0) + '</b><span>لفة متاحة</span></div></div>'
      + '<div class="note">كل صديق بيتحسب لما أول أوردر ليه يتسلم. مينفعش تستخدم كودك لنفسك، وكل صديق ليه مرة واحدة بس.</div>';
  }
  if (!MYO.length) h += '<div class="sec" style="display:block;margin-top:22px"><span style="display:block;font-size:17px;color:#fff;font-weight:700">عندك كود من صديق؟</span></div><div style="display:flex;gap:8px"><input type="text" id="inv-code" dir="ltr" placeholder="مثال: QA1B2C3" value="' + esc(store.get('refcode', '')) + '" style="flex:1;padding:14px;border-radius:14px;border:1.5px solid #e1e8f2;font-size:16px;text-transform:uppercase"><button class="go" id="inv-save" type="button">حفظ</button></div><div class="note" id="inv-msg"></div>';
  view.innerHTML = h;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'wgo' && b.closest('.iwheel')) { spinWheel(); return; }
  if (b.id === 'inv-go') { const v = ($('#inv-phone').value || '').replace(/\D/g, ''); if (v.length < 10) return; info.phone = v; store.set('info', info); INV = null; inviteView(); }
  else if (b.id === 'inv-retry') { INV = null; inviteView(); }
  else if (b.id === 'inv-save') { const v = ($('#inv-code').value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); store.set('refcode', v); $('#inv-msg').textContent = v ? 'اتسجل الكود ✓ هيتحسب لصاحبك مع أول طلب ليك.' : 'اتمسح الكود.'; }
});
document.addEventListener('change', e => { if (e.target.id === 'f-phone') { info.phone = e.target.value; store.set('info', info); CREDPH = ''; loadCredit(); } });

/* ===== آراء عملائنا ===== */

const starsH = n => '<span class="rv-st">' + '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i></span>';
function revHtml() {
  const hasT = REVS && REVS.count, hasI = IMGS && IMGS.length; if (!hasT && !hasI) return '';
  const dt = x => { try { return new Date(x).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (e) { return ''; } };
  let h = '<div class="rv">';
  if (hasT) h += '<div class="rv-h"><h3>آراء عملائنا</h3><div class="rv-a"><b>' + REVS.avg + '</b> ' + starsH(Math.round(REVS.avg)) + '<small>من ' + REVS.count + ' تقييم</small></div></div><div class="rv-l">' + REVS.items.map(r => '<div class="rv-c">' + starsH(r.rating) + (r.comment ? '<p>' + esc(r.comment) + '</p>' : '') + '<small>' + esc(r.name) + ' · ' + dt(r.created_at) + '</small></div>').join('') + '</div>';
  else h += '<div class="rv-h"><h3>آراء عملائنا</h3></div>';
  if (hasI) h += (hasT ? '<div class="rg-t">صور من رسايل عملائنا</div>' : '') + '<div class="rg">' + IMGS.map(id => '<button type="button" class="rg-b" data-rimg="' + id + '"><img alt="رأي عميل" data-rid="' + id + '"' + (IMGD[id] ? ' src="' + IMGD[id] + '"' : '') + '></button>').join('') + '</div>';
  return h + '</div>';
}
function fillImgs() { document.querySelectorAll('#revs img[data-rid]').forEach(im => { const id = im.dataset.rid; if (IMGD[id]) { if (!im.src) im.src = IMGD[id]; return; } if (im.dataset.ld) return; im.dataset.ld = 1; rp('get_review_img', { p_id: +id }).then(v => { if (typeof v === 'string' && v) { IMGD[id] = v; im.src = v; } }); }); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rimg]'); if (!b) return; const src = IMGD[b.dataset.rimg] || (b.querySelector('img') || {}).src; if (!src) return; const o = document.createElement('div'); o.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:rgba(7,27,49,.94);display:flex;align-items:center;justify-content:center;padding:12px;cursor:zoom-out'); o.innerHTML = '<img src="' + src + '" style="max-width:100%;max-height:100%;border-radius:12px;box-shadow:0 0 0 2px #d9a93a">'; o.onclick = () => o.remove(); document.body.appendChild(o); });
function syncRevTab() { const b = document.querySelector('#m-rev'); if (!b) return; const has = !!((REVS && REVS.count) || (IMGS && IMGS.length)); b.hidden = !has; if (!has && tab === 'reviews') { tab = 'shop'; render(); } }
function reviewsView() { view.innerHTML = '<div id="revs">' + (revHtml() || '<div class="empty">لسه مفيش آراء.</div>') + '</div>'; fillImgs(); }
function loadRevData() {
  if (loadRevData.busy) return; loadRevData.busy = true; let n = 2; const done = () => { if (--n === 0) loadRevData.busy = false; };
  const upd = () => { syncRevTab(); if (tab === 'reviews') reviewsView(); };
  rp('get_review_imgs', {}).then(l => { done(); if (Array.isArray(l)) { const o = JSON.stringify(IMGS); IMGS = l; store.set('rimgs', l); if (JSON.stringify(l) !== o) upd(); else syncRevTab(); } });
  rp('get_reviews', {}).then(r => { done(); if (r && typeof r.count === 'number') { const old = JSON.stringify(REVS); REVS = r; store.set('revs', r); if (JSON.stringify(r) !== old) upd(); else syncRevTab(); } });
}

/* ===== سحب للتحديث ===== */
(function () {
  const ind = document.createElement('div'); ind.id = 'ptr'; ind.innerHTML = '<i></i><span>اسحب للتحديث</span>'; document.body.appendChild(ind);
  const sp = ind.querySelector('span'); let y0 = 0, dy = 0, on = false, busy = false; const TH = 80;
  const set = (d, txt) => { ind.style.transform = 'translate(-50%,' + (d - 70) + 'px)'; ind.style.opacity = Math.min(1, d / 40); ind.querySelector('i').style.transform = 'rotate(' + (d * 4) + 'deg)'; if (txt) sp.textContent = txt; };
  addEventListener('touchstart', e => { if (busy || e.touches.length !== 1) return; if ((window.scrollY || document.documentElement.scrollTop || 0) > 0 || document.querySelector('[style*="z-index:99999"]')) { on = false; return; } y0 = e.touches[0].clientY; dy = 0; on = true; }, { passive: true });
  addEventListener('touchmove', e => { if (!on || busy) return; const d = e.touches[0].clientY - y0; if (d <= 0) { dy = 0; set(0); return; } if ((window.scrollY || 0) > 0) { on = false; set(0); return; } dy = Math.min(d * 0.5, 110); if (e.cancelable) e.preventDefault(); ind.classList.remove('go'); set(dy, dy >= TH ? 'سيب للتحديث' : 'اسحب للتحديث'); }, { passive: false });
  const end = async () => {
    if (!on || busy) return; on = false;
    if (dy < TH) { ind.style.transition = 'transform .25s,opacity .25s'; set(0); setTimeout(() => { ind.style.transition = ''; }, 300); return; }
    busy = true; ind.style.transition = 'transform .2s'; set(TH - 20, 'بيتحدّث...'); ind.classList.add('go');
    const t0 = Date.now();
    try { loadRevData.busy = false; CREDPH = ''; const jobs = [liveProducts(), loadFee(), loadRevData(), loadMyOrders()]; try { jobs.push(navigator.serviceWorker.getRegistrations().then(rg => Promise.all(rg.map(r => r.update().catch(() => {}))))); } catch (e) {} await Promise.race([Promise.all(jobs.map(p => Promise.resolve(p).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
    const left = 800 - (Date.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left));
    sp.textContent = 'تم التحديث ✓'; ind.classList.remove('go'); await new Promise(r => setTimeout(r, 450));
    ind.style.transition = 'transform .3s,opacity .3s'; set(0); setTimeout(() => { ind.style.transition = ''; busy = false; }, 350);
  };
  addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', end, { passive: true });
})();

(function(){const n=document.querySelector('.tabs');if(!n)return;const f=()=>n.classList.toggle('stuck',(window.scrollY||0)>110);addEventListener('scroll',f,{passive:true});f();})();

/* ===== تسجيل العملاء (اسم + رقم تليفون) ===== */
(function () {
  if (store.get('reg', null)) return;
  const g = document.createElement('div'); g.id = 'reg';
  g.innerHTML = `<div class="rbox"><img src="logo.jpg" alt=""><h2>أهلاً بيك في منظفات القبطان</h2><p class="rg">سجّل اسمك ورقمك مرة واحدة وكمّل طلبك</p><p class="rsb">اكتب رقمك وهنرجّعلك حسابك على موبايلك</p>
  <input class="rg" type="text" id="r-name" placeholder="الاسم" autocomplete="name" value="${esc(info.name || '')}">
  <input type="tel" id="r-phone" placeholder="رقم التليفون (01xxxxxxxxx)" autocomplete="tel" inputmode="numeric" value="${esc(info.phone || '')}">
  
  <div id="r-g" class="rg"><button type="button" data-g="ذكر">👨 ذكر</button><button type="button" data-g="أنثى">👩 أنثى</button></div>
  <label id="r-pl" class="rg"><span id="r-pv">📷</span> صورتك (اختياري)<input type="file" id="r-photo" accept="image/*" hidden></label>
  <button type="button" id="r-go" class="rg">سجّل وادخل</button><button type="button" id="r-rgo" class="rsb">ادخل لحسابي</button><div id="r-msg"></div><button type="button" id="r-sw" class="r-lnk">عندي حساب قبل كده</button>
  <div id="r-help">🎧 لو في مشكلة في الدخول كلم خدمة العملاء على واتساب 01028540358<a href="https://wa.me/201028540358" target="_blank" rel="noopener">💬 واتساب خدمة العملاء</a></div>
  <small>بياناتك بتستخدم لتوصيل طلباتك بس، ومش بنشاركها مع حد. <a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a></small></div>`;
  document.body.appendChild(g);
  const HW = () => { try { return (window.AndroidFCM && AndroidFCM.hwid) ? String(AndroidFCM.hwid() || '') : ''; } catch (e) { return ''; } };
  const msg = g.querySelector('#r-msg'); let PH = null, GN = '';
  g.querySelectorAll('#r-g button').forEach(b => b.addEventListener('click', () => { GN = b.dataset.g; g.querySelectorAll('#r-g button').forEach(x => x.classList.toggle('on', x === b)); }));
  g.querySelector('#r-photo').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const im = new Image(), rd = new FileReader(); rd.onload = () => { im.onload = () => { const s = 200, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), m = Math.min(im.width, im.height); x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, s, s); PH = c.toDataURL('image/jpeg', 0.72); const pv = g.querySelector('#r-pv'); pv.innerHTML = '<img src="' + PH + '" alt="">'; }; im.src = rd.result; }; rd.readAsDataURL(f); });
  const go = async () => {
    const nm = g.querySelector('#r-name').value.trim(); let ph = g.querySelector('#r-phone').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (ph.startsWith('20')) ph = '0' + ph.slice(2);
    if (nm.length < 2) { msg.textContent = 'اكتب اسمك'; return; }
    if (!/^01[0125][0-9]{8}$/.test(ph)) { msg.textContent = 'اكتب رقم موبايل مصري صح (11 رقم بيبدأ بـ 01)'; return; }
    if (!GN) { msg.textContent = 'اختار ذكر ولا أنثى'; return; }
    const b = g.querySelector('#r-go'); b.disabled = true; b.textContent = 'ثانية...'; msg.textContent = '';
    try {
      const r = await fetch(SUPA_URL + '/rest/v1/rpc/app_register', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_name: nm, p_phone: ph, p_did: localStorage.getItem('did') || '', p_gender: GN, p_photo: PH, p_hw: HW() }) });
      if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e2) {} const er = new Error('x'); er.m = m; throw er; }
    } catch (e) { b.disabled = false; b.textContent = 'سجّل وادخل'; msg.textContent = /phone exists/.test(e.m || '') ? 'الرقم ده مسجل قبل كده. لو ده حسابك دوس «عندي حساب قبل كده» وادخل برقمك. 🎧 ولو في مشكلة كلم خدمة العملاء على واتساب 01028540358' : /device limit/.test(e.m || '') ? 'الجهاز ده سجّل أكتر من رقم. 🎧 كلمنا على واتساب 01028540358' : /bad/.test(e.m || '') ? 'راجع البيانات واكتبها صح' : 'مفيش اتصال، جرّب تاني'; return; }
    try { if (PH) localStorage.setItem('regphoto', PH); } catch (e4) {} store.set('reg', { name: nm, phone: ph, gender: GN }); info.name = nm; info.phone = ph; store.set('info', info); g.remove(); try { render(true); } catch (e3) {}
    try { cardBanner(); bindPending(ph); loadLoyalty(); } catch (e5) {}
  };
  const sw = g.querySelector('#r-sw'), setRs = on => { g.classList.toggle('rs', on); sw.textContent = on ? 'مش عندي حساب، عايز أسجّل' : 'عندي حساب قبل كده'; msg.textContent = ''; };
  sw.addEventListener('click', () => setRs(!g.classList.contains('rs')));
  g._rs = setRs;
  const rgo = async () => {
    let ph = g.querySelector('#r-phone').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (ph.startsWith('20')) ph = '0' + ph.slice(2);
    if (!/^01[0125][0-9]{8}$/.test(ph)) { msg.textContent = 'اكتب رقم موبايل مصري صح (11 رقم بيبدأ بـ 01)'; return; }
    const b = g.querySelector('#r-rgo'); b.disabled = true; b.textContent = 'ثانية...'; msg.textContent = '';
    try {
      const r = await fetch(SUPA_URL + '/rest/v1/rpc/app_restore2', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: ph, p_did: localStorage.getItem('did') || '', p_hw: HW() }) });
      if (!r.ok) throw new Error('x'); const d = await r.json();
      b.disabled = false; b.textContent = 'ادخل لحسابي';
      if (!d || !d.ok) { msg.textContent = d && d.reason === 'locked' ? 'جرّبت كتير غلط. استنى ' + (d.mins || 60) + ' دقيقة وجرّب تاني، أو كلم خدمة العملاء على واتساب 01028540358' : d && d.reason === 'otherphone' ? 'الرقم ده مش مسجّل على الموبايل ده. لو غيّرت موبايلك كلم خدمة العملاء على واتساب 01028540358 وهنفعّله على موبايلك الجديد' + (d.left != null ? ' (فاضل ' + d.left + ' محاولات)' : '') : d && d.reason === 'device' ? 'الجهاز ده سجّل أكتر من رقم. 🎧 كلمنا على واتساب 01028540358' : 'مش قادر أرجّع الحساب. كلم خدمة العملاء على واتساب 01028540358'; return; }
      try { if (d.photo) localStorage.setItem('regphoto', d.photo); } catch (e4) {}
      store.set('reg', { name: d.name, phone: d.phone, gender: d.gender }); info.name = d.name; info.phone = d.phone; store.set('info', info); g.remove(); try { render(true); } catch (e3) {}
      try { cardBanner(); bindPending(d.phone); loadLoyalty(); } catch (e5) {}
    } catch (e) { b.disabled = false; b.textContent = 'ادخل لحسابي'; msg.textContent = 'مفيش اتصال، جرّب تاني'; }
  };
  g.querySelector('#r-rgo').addEventListener('click', rgo);
  g.querySelector('#r-go').addEventListener('click', go);
  g.addEventListener('keydown', e => { if (e.key === 'Enter') (g.classList.contains('rs') ? rgo : go)(); });
})();

/* قايمة الحساب ☰ */
(function () {
  const hero = document.querySelector('.hero'); if (!hero) return;
  const hb = document.createElement('button'); hb.id = 'hb'; hb.type = 'button'; hb.setAttribute('aria-label', 'القايمة'); hb.innerHTML = '<i></i><i></i><i></i>'; hero.appendChild(hb);
  const mn = document.createElement('div'); mn.id = 'mn'; mn.hidden = true; document.body.appendChild(mn);
  const open = () => {
    const r = store.get('reg', {}) || {}; let ph = ''; try { ph = localStorage.getItem('regphoto') || ''; } catch (e) {}
    const av = /^data:image\//.test(ph) ? '<img src="' + esc(ph) + '" alt="">' : '<span>' + esc((r.name || '👤').trim().charAt(0)) + '</span>';
    const rows = [['📞', r.phone], ].filter(x => x[1]).map(x => '<div>' + x[0] + ' <b>' + esc(String(x[1])) + '</b></div>').join('');
    const rv = document.querySelector('#m-rev-flag'); const hasRev = !!((REVS && REVS.count) || (IMGS && IMGS.length));
    mn.innerHTML = '<div class="mn-bg" data-mclose="1"></div><div class="mn-p"><div class="mn-acc"><label class="mn-av" id="mn-avl">' + av + '<em>📷</em><input type="file" id="mn-ph" accept="image/*" hidden></label><div class="mn-nm">' + esc(r.name || 'حسابي') + '</div><div class="mn-inf">' + rows + '</div></div>'
      + '<button type="button" id="mn-chat">🎧 خدمة العملاء<b id="mn-cu" hidden></b></button>' + '<button type="button" id="mn-edit">✏️ تعديل بياناتي</button><div id="mn-ef" hidden></div><button type="button" data-tab="fav" data-mclose="1">❤️ المفضلة</button><button type="button" data-tab="invite" data-mclose="1">🎁 دعوة صحابك</button>' + (hasRev ? '<button type="button" id="m-rev" data-tab="reviews" data-mclose="1">⭐ آراء العملاء</button>' : '')
      + '<button type="button" class="mn-x" data-mclose="1">إغلاق</button></div>';
    mn.hidden = false;
  };
  hb.addEventListener('click', open);
  const rpc = async (b) => { const r = await fetch(SUPA_URL + '/rest/v1/rpc/app_update_profile', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ p_phone: (store.get('reg', {}) || {}).phone, p_did: localStorage.getItem('did') || '' }, b)) }); if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) {} throw new Error(m || 'x'); } };
  mn.addEventListener('change', e => { if (e.target.id !== 'mn-ph') return; const f = e.target.files[0]; if (!f) return; const im = new Image(), rd = new FileReader(); rd.onload = () => { im.onload = async () => { const s = 200, c = document.createElement('canvas'); c.width = c.height = s; const k = Math.max(s / im.width, s / im.height), w = im.width * k, h = im.height * k; c.getContext('2d').drawImage(im, (s - w) / 2, (s - h) / 2, w, h); const d = c.toDataURL('image/jpeg', 0.8); const box = mn.querySelector('.mn-av'); try { await rpc({ p_photo: d }); localStorage.setItem('regphoto', d); const old = box.querySelector('img,span'); if (old) old.remove(); const ni = new Image(); ni.src = d; box.prepend(ni); } catch (er) { alert(/not allowed/.test(er.message) ? 'مش قادر أحفظ الصورة من الجهاز ده. كلم خدمة العملاء.' : 'مفيش اتصال، جرّب تاني'); } }; im.src = rd.result; }; rd.readAsDataURL(f); });
  mn.addEventListener('click', e => {
    if (e.target.closest('#mn-chat')) { mn.hidden = true; openChat(); return; }
    if (e.target.closest('#mn-edit')) { const r = store.get('reg', {}) || {}, f = mn.querySelector('#mn-ef'); f.hidden = !f.hidden; if (!f.hidden) { f.innerHTML = '<input id="ef-n" type="text" value="' + esc(r.name || '') + '" placeholder="الاسم"><input id="ef-p" type="text" value="' + esc(r.phone || '') + '" disabled><div id="ef-g"><button type="button" data-g="ذكر" class="' + (r.gender === 'ذكر' ? 'on' : '') + '">👨 ذكر</button><button type="button" data-g="أنثى" class="' + (r.gender === 'أنثى' ? 'on' : '') + '">👩 أنثى</button></div><button type="button" id="ef-s">حفظ</button><div id="ef-m"></div>'; } return; }
    const gb = e.target.closest('#ef-g button'); if (gb) { mn.querySelectorAll('#ef-g button').forEach(x => x.classList.toggle('on', x === gb)); return; }
    if (e.target.closest('#ef-s')) { const r = store.get('reg', {}) || {}, nm = mn.querySelector('#ef-n').value.trim(), gn = (mn.querySelector('#ef-g .on') || {}).dataset; const m = mn.querySelector('#ef-m');
      if (nm.length < 2) { m.textContent = 'اكتب اسمك'; return; } if (!gn) { m.textContent = 'اختار ذكر ولا أنثى'; return; }
      m.textContent = 'ثانية...';
      rpc({ p_name: nm, p_gender: gn.g }).then(async () => {
        r.name = nm; r.gender = gn.g; store.set('reg', r); info.name = nm; store.set('info', info);
        m.textContent = 'اتحفظ ✓'; setTimeout(open, 700);
      }).catch(er => { m.textContent = /not allowed/.test(er.message) ? 'مش قادر أحفظ من الجهاز ده. كلم خدمة العملاء.' : 'مفيش اتصال، جرّب تاني'; }); return; }
    if (e.target.closest('#mn-avl, #mn-ef, #mn-edit')) return; if (e.target.closest('[data-mclose]')) setTimeout(() => { mn.hidden = true; }, 0); });
})();

/* شات خدمة العملاء */
(function () {
const VREC = {
  mime() { const c = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']; for (const m of c) { try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} } return ''; },
  async start(onTick, onEnd) {
    if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('nosupport');
    const st = await navigator.mediaDevices.getUserMedia({ audio: true }); const mt = VREC.mime(); let rec; try { rec = new MediaRecorder(st, mt ? { mimeType: mt, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }); } catch (e) { rec = new MediaRecorder(st); }
    const parts = []; const t0 = Date.now(); let cancel = false, done = false;
    rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); onTick(s); if (s >= 60) fin(false); }, 250);
    const fin = c => { if (done) return; done = true; cancel = c; clearInterval(tick); try { rec.stop(); } catch (e) {} };
    rec.onstop = () => { st.getTracks().forEach(t => t.stop()); if (cancel) return; const dur = Math.max(1, Math.min(60, Math.round((Date.now() - t0) / 1000))); const bl = new Blob(parts, { type: (rec.mimeType || mt || 'audio/webm') }); const fr = new FileReader(); fr.onload = () => { const u = String(fr.result), i = u.indexOf(','); let m = (u.slice(5, u.indexOf(';')) || 'audio/webm').split(';')[0]; onEnd({ data: u.slice(i + 1), mime: m, dur }); }; fr.readAsDataURL(bl); };
    rec.start(); return { stop: () => fin(false), cancel: () => fin(true) };
  },
  fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  btn(x) { const m = /^v:(\d+)$/.exec(x.b); return m ? '<button type="button" class="vp" data-vid="' + x.id + '"><b>▶</b><u></u><small>' + VREC.fmt(+m[1]) + '</small></button>' : null; },
  async play(b, getter) { if (b._a && !b._a.paused) { b._a.pause(); b.firstChild.textContent = '▶'; return; } if (!b._a) { b.firstChild.textContent = '…'; let r = null; try { r = await getter(b.dataset.vid); } catch (e) {} if (!r || !r.ok) { b.firstChild.textContent = '✕'; b.querySelector('small').textContent = 'الصوت اتمسح'; return; } b._a = new Audio('data:' + r.mime + ';base64,' + r.data); const a = b._a; a.onended = () => { b.firstChild.textContent = '▶'; b.querySelector('u').style.setProperty('--w','0'); }; a.ontimeupdate = () => { if (a.duration) b.querySelector('u').style.setProperty('--w',(a.currentTime / a.duration * 100) + '%'); }; } b._a.play().then(() => { b.firstChild.textContent = '⏸'; }).catch(() => { b.firstChild.textContent = '▶'; }); }
};

  const rpcC = async (fn, b) => { const r = await fetch(SUPA_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ p_phone: (store.get('reg', {}) || {}).phone, p_did: localStorage.getItem('did') || '' }, b)) }); let d = null; try { d = await r.json(); } catch (e) {} if (!r.ok) throw new Error((d && d.message) || 'x'); return d; };
  let box = null, timer = null, last = '';
  const hm = s => new Date(s).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
  const draw = L => { const key = JSON.stringify(L.map(x => x.id)); if (key === last) return; last = key; const m = box.querySelector('#ch-list'); const atEnd = m.scrollHeight - m.scrollTop - m.clientHeight < 80; const prevTop = m.scrollTop; m.innerHTML = L.length ? L.map(x => '<div class="cm ' + (x.s === 'c' ? 'me' : 'ad') + '">' + (x.a ? '<b style="display:block;font-size:10.5px;color:#8aa4bd;font-weight:700;margin-bottom:2px">🤖 مساعد القبطان</b>' : '') + (VREC.btn(x) || IMGF(x) || '<span>' + esc(x.b) + '</span>') + '<i>' + hm(x.t) + (x.s === 'c' ? '<b class="tk">✓✓</b>' : '') + '</i></div>').join('') : '<div class="cm0">ابعتلنا رسالتك وهنرد عليك هنا 🎧<br><small style="opacity:.65;font-size:11.5px">مساعد القبطان بيرد على الأسئلة السريعة، والقبطان بنفسه بيرد على أي حاجة تانية.</small></div>'; if (atEnd || m.dataset.f !== '1') { m.scrollTop = m.scrollHeight; m.dataset.f = '1'; } else { m.scrollTop = prevTop; } };
  const pull = async () => { try { draw(await rpcC('chat_get', {})); } catch (e) { if (/not allowed/.test(e.message)) box.querySelector('#ch-list').innerHTML = '<div class="cm0">مش قادر أفتح المحادثة من الجهاز ده. كلم خدمة العملاء على واتساب.</div>'; } };
  const pingSoon = () => {
    try {
      const l = box && box.querySelector('#ch-list');
      if (l) { const ty = document.createElement('div'); ty.className = 'cm ad'; ty.id = 'ch-typ'; ty.innerHTML = '<span style="opacity:.7">مساعد القبطان بيكتب…</span>'; l.appendChild(ty); l.scrollTop = l.scrollHeight; setTimeout(() => { const t2 = document.getElementById('ch-typ'); if (t2) t2.remove(); }, 75000); }
      const reg = store.get('reg', {}) || {};
      if (!reg.phone) return;
      const go = () => { try { fetch(SUPA_URL + '/functions/v1/cs-bot', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'ping', phone: reg.phone, did: localStorage.getItem('did') || '' }) }).then(() => setTimeout(pull, 1500)).catch(() => {}); } catch (e) {} };
      setTimeout(go, 14000);
    } catch (e) {}
  };
  window.openChat = () => {
    if (!(store.get('reg', null))) return; last = '';
    box = document.createElement('div'); box.id = 'chat';
    box.innerHTML = '<div class="ch-h"><button type="button" id="ch-x">›</button><b>🎧 خدمة العملاء</b></div><div id="ch-list"></div><div class="ch-f"><div class="ch-in"><button type="button" id="ch-cam" aria-label="الكاميرا"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 8.6A2.6 2.6 0 0 1 5.6 6h1.5l1.1-1.5a2 2 0 0 1 1.6-.8h4.4a2 2 0 0 1 1.6.8L16.9 6h1.5A2.6 2.6 0 0 1 21 8.6v7.8A2.6 2.6 0 0 1 18.4 19H5.6A2.6 2.6 0 0 1 3 16.4z"/><circle cx="12" cy="12.4" r="3.3"/></svg></button><button type="button" id="ch-img" aria-label="المعرض"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.5 11.6 12.3 19.8a5.4 5.4 0 0 1-7.6-7.6l8.6-8.6a3.6 3.6 0 0 1 5.1 5.1l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/></svg></button><textarea id="ch-t" rows="1" placeholder="مراسلة" maxlength="1000"></textarea></div><button type="button" id="ch-m" aria-label="رسالة صوتية" data-mode="m"><svg class="ic-mic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3.2a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z"/><path d="M5.2 11.2a6.8 6.8 0 0 0 13.6 0"/><path d="M12 18v3"/><path d="M8.6 21h6.8"/></svg><svg class="ic-send" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4 20.9 12a.65.65 0 0 0 0-1.1L3.4 2.6a.6.6 0 0 0-.83.72L5.1 9.5 14.6 12 5.1 14.5l-2.53 6.18a.6.6 0 0 0 .83.72z"/></svg></button><button type="button" id="ch-s" aria-label="إرسال" style="display:none"><svg class="ic-send" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4 20.9 12a.65.65 0 0 0 0-1.1L3.4 2.6a.6.6 0 0 0-.83.72L5.1 9.5 14.6 12 5.1 14.5l-2.53 6.18a.6.6 0 0 0 .83.72z"/></svg></button></div><div class="ch-r" hidden><button type="button" id="ch-rc">🗑</button><span id="ch-rt">0:00</span><em>● بيسجّل...</em><button type="button" id="ch-rs">إرسال ➤</button></div>';
    document.body.appendChild(box); document.body.style.overflow = 'hidden';
    try { chCallUI(box); } catch (e) {}
    const close = () => { clearInterval(timer); if (typeof rc !== 'undefined' && rc) rc.cancel(); box.querySelectorAll('.vp').forEach(b => { if (b._a) b._a.pause(); }); box.remove(); document.body.style.overflow = ''; box = null; };
    box.querySelector('#ch-x').onclick = close;
    const send = async () => { const t = box.querySelector('#ch-t'), v = t.value.trim(); if (!v) return; const b = box.querySelector('#ch-s'); b.disabled = true; try { await rpcC('chat_send', { p_body: v }); t.value = ''; await pull(); pingSoon(); } catch (e) { alert(/too many/.test(e.message) ? 'رسايل كتير. استنى شوية.' : /not allowed/.test(e.message) ? 'مش قادر أبعت من الجهاز ده.' : 'مفيش اتصال، جرّب تاني'); } b.disabled = false; };
    box.querySelector('#ch-s').onclick = send;
    box.querySelector('#ch-t').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

    let rc = null; const f = box.querySelector('.ch-f'), rr = box.querySelector('.ch-r');
    const showR = on => { f.hidden = on; rr.hidden = !on; };
    box.querySelector('#ch-m').onclick = async () => { try { rc = await VREC.start(s => { box.querySelector('#ch-rt').textContent = VREC.fmt(s); }, async v => { try { await rpcC('chat_send_voice', { p_data: v.data, p_mime: v.mime, p_dur: v.dur }); await pull(); } catch (e) { alert(/too many/.test(e.message) ? 'وصلت للحد اليومي للرسايل الصوتية. اكتب رسالتك.' : /not allowed/.test(e.message) ? 'مش قادر أبعت من الجهاز ده.' : 'الصوت ماتبعتش، جرّب تاني'); } showR(false); }); box.querySelector('#ch-rt').textContent = '0:00'; showR(true); } catch (e) { alert(/Permission|NotAllowed|denied/i.test(String(e && (e.name || e.message))) ? 'لازم تسمح للتطبيق بالمايك عشان تسجّل صوت (من إعدادات الموبايل لو رفضت قبل كده).' : 'التسجيل مش شغال على الجهاز ده. اكتب رسالتك.'); } };
    box.querySelector('#ch-rc').onclick = () => { if (rc) rc.cancel(); rc = null; showR(false); };
    box.querySelector('#ch-rs').onclick = () => { if (rc) { box.querySelector('#ch-rs').disabled = true; rc.stop(); rc = null; setTimeout(() => { box.querySelector('#ch-rs') && (box.querySelector('#ch-rs').disabled = false); }, 3000); } };
    box.addEventListener('click', e => { const b = e.target.closest('.vp'); if (b) VREC.play(b, id => rpcC('chat_audio_get', { p_id: +id })); });
    pull(); timer = setInterval(() => { if (document.hidden) return; pull(); }, 5000);
  };
  const unread = async () => { if (!(store.get('reg', null))) return; try { const n = await rpcC('chat_unread', {}); const h = document.querySelector('#hb'); if (h) h.classList.toggle('dot', n > 0); window.__cu = n; const c = document.querySelector('#mn-cu'); if (c) { c.textContent = n; c.hidden = !n; } } catch (e) {} };
  unread(); setInterval(() => { if (!document.hidden) unread(); }, 45000);
  document.addEventListener('click', e => { if (e.target.closest('#hb')) setTimeout(() => { const c = document.querySelector('#mn-cu'); if (c && window.__cu) { c.textContent = window.__cu; c.hidden = false; } }, 30); });
})();

/* فتح واتساب والاتصال برّه التطبيق (target=_blank جوه الـ APK) */
document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a) return; const h = a.getAttribute('href') || ''; if (/^(https?:\/\/(wa\.me|api\.whatsapp\.com)|whatsapp:|tel:|mailto:)/i.test(h)) { e.preventDefault(); location.href = h; } }, true);

;(function(){try{const r=store.get('reg',null);if(!r||!r.phone||!window.AndroidFCM||!AndroidFCM.hwid)return;const hw=String(AndroidFCM.hwid()||'');if(!hw)return;fetch(SUPA_URL+'/rest/v1/rpc/app_bind',{method:'POST',headers:{apikey:SUPA_ANON,Authorization:'Bearer '+SUPA_ANON,'Content-Type':'application/json'},body:JSON.stringify({p_phone:r.phone,p_did:localStorage.getItem('did')||'',p_hw:hw})}).catch(()=>{});}catch(e){}})();

(function(){
 if(window.__IMGS) return; window.__IMGS=1;
 var SU='https://aiqfiiuozweqbqlgivqj.supabase.co', AK='sb_publishable_POz8lTd9lNj2xId7tzghHQ_dkEbX3n9';
 window.IMGF=function(x){ var m=/^\[\[img\]\](https:\/\/\S+)$/.exec(String((x&&x.b)||'')); if(!m) return null; return '<img class="cimg" src="'+m[1].replace(/"/g,'')+'" alt="صورة" loading="lazy">'; };
 function shrink(file,cb){
   var img=new Image(), fr=new FileReader();
   fr.onload=function(){ img.onload=function(){
     var mx=1280, w=img.width, h=img.height;
     if(w>mx||h>mx){ var s=Math.min(mx/w,mx/h); w=Math.round(w*s); h=Math.round(h*s); }
     var c=document.createElement('canvas'); c.width=w; c.height=h;
     try{ c.getContext('2d').drawImage(img,0,0,w,h); }catch(e){ return cb(file); }
     c.toBlob(function(b){ cb(b||file); },'image/jpeg',0.72);
   }; img.onerror=function(){ cb(file); }; img.src=fr.result; };
   fr.onerror=function(){ cb(file); }; fr.readAsDataURL(file);
 }
 function phone(){ try{ if(typeof CHP!=='undefined' && CHP && CHP.phone) return CHP.phone; }catch(e){} try{ return (store.get('reg',{})||{}).phone||'x'; }catch(e){ return 'x'; } }
 function up(blob,cb){
   var path=String(phone()).replace(/[^0-9]/g,'')+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,7)+'.jpg';
   fetch(SU+'/storage/v1/object/chatimg/'+path,{method:'POST',headers:{apikey:AK,Authorization:'Bearer '+AK,'Content-Type':'image/jpeg'},body:blob})
     .then(function(r){ if(!r.ok) throw new Error('up'+r.status); cb(null, SU+'/storage/v1/object/public/chatimg/'+path); })
     .catch(function(e){ cb(e); });
 }
 function busy(on){ var b=document.getElementById('imgbusy'); if(!on){ if(b) b.remove(); return; } if(b) return; b=document.createElement('div'); b.id='imgbusy'; b.innerHTML='<em>بترفع الصورة…</em>'; document.body.appendChild(b); }
 async function sendImg(url){
   try{
     if(typeof PIN!=='undefined' && typeof CHP!=='undefined' && CHP && CHP.phone){
       var r=await rpc('admin_chat_send',{p_pin:PIN,p_phone:CHP.phone,p_body:'[[img]]'+url}).catch(function(){return null;});
       if(r&&r.ok){ var cl=document.querySelector('#chatbox .cl'); if(cl) cl.dataset.k=''; openChatThread(CHP.phone,CHP.name,true); } else alert('الصورة ماتبعتتش، جرّب تاني');
       return;
     }
     var reg=store.get('reg',{})||{};
     var res=await fetch(SU+'/rest/v1/rpc/chat_send',{method:'POST',headers:{apikey:AK,Authorization:'Bearer '+AK,'Content-Type':'application/json'},body:JSON.stringify({p_phone:reg.phone,p_did:localStorage.getItem('did')||'',p_body:'[[img]]'+url})});
     if(!res.ok) alert('الصورة ماتبعتتش، جرّب تاني');
   }catch(e){ alert('الصورة ماتبعتتش، جرّب تاني'); }
 }
 function ensure(){
   if(document.getElementById('asheet')) return;
   var s=document.createElement('div'); s.id='asheet'; s.hidden=true;
   s.innerHTML='<button type="button" class="asb" data-pick="g"><b>🖼️</b><span>المعرض</span></button><button type="button" class="asb" data-pick="c"><b>📷</b><span>الكاميرا</span></button>';
   document.body.appendChild(s);
   var i1=document.createElement('input'); i1.type='file'; i1.accept='image/*'; i1.id='afile_g'; i1.hidden=true; document.body.appendChild(i1);
   var i2=document.createElement('input'); i2.type='file'; i2.accept='image/*'; i2.setAttribute('capture','environment'); i2.id='afile_c'; i2.hidden=true; document.body.appendChild(i2);
 }
 document.addEventListener('change',function(ev){
   var inp=ev.target;
   if(!inp || (inp.id!=='afile_g' && inp.id!=='afile_c')) return;
   var f=inp.files && inp.files[0]; inp.value=''; if(!f) return;
   if(!/^image\//.test(f.type)) { alert('الملف ده مش صورة'); return; }
   busy(true);
   shrink(f,function(blob){ up(blob,function(err,url){ busy(false); if(err||!url){ alert('الصورة ماترفعتش، جرّب تاني'); return; } sendImg(url); }); });
 });
 document.addEventListener('click',function(ev){
   var t=ev.target;
   if(t.closest && t.closest('#chimg,#ch-img')){ ensure(); var pn=document.querySelector('.pkp'); if(pn) pn.hidden=true; var sh0=document.getElementById('asheet'); if(sh0) sh0.hidden=true; var g0=document.getElementById('afile_g'); if(g0) g0.click(); return; }
   var b=t.closest && t.closest('.asb');
   if(b){ var s2=document.getElementById('asheet'); if(s2) s2.hidden=true; var id=b.getAttribute('data-pick')==='c'?'afile_c':'afile_g'; var el=document.getElementById(id); if(el) el.click(); return; }
   var s3=document.getElementById('asheet'); if(s3 && !s3.hidden && !t.closest('#asheet')) s3.hidden=true;
 });
})();

(function(){
 if(window.__MICSW) return; window.__MICSW=1;
 document.addEventListener('input', function(ev){
   var t=ev.target; if(!t || t.tagName!=='TEXTAREA') return;
   var sc=t.closest('.cth')||t.closest('#chat'); if(!sc) return;
   var mic=sc.querySelector('#chmic')||sc.querySelector('#ch-m'); if(!mic) return;
   var has=t.value.trim().length>0;
   mic.dataset.mode=has?'s':'m';
 });
 document.addEventListener('click', function(ev){
   var t=ev.target;
   if(!t || !t.closest) return;
   var cam=t.closest('#chcam,#ch-cam');
   if(cam){ ev.preventDefault(); ev.stopPropagation();
     var ce=document.getElementById('afile_c'); if(ce) ce.click(); return; }
   var mic=t.closest('#chmic,#ch-m');
   if(mic && mic.dataset.mode==='s'){
     ev.preventDefault(); ev.stopPropagation();
     var sc=mic.closest('.cth')||mic.closest('#chat');
     var send=sc && (sc.querySelector('#chsend')||sc.querySelector('#ch-s'));
     if(send){ send.click(); }
     setTimeout(function(){ mic.dataset.mode='m'; }, 400);
   }
 }, true);
})();
/* full-screen image viewer (WhatsApp style) */
(function () {
  var ov = null, sc = 1, tx = 0, ty = 0, d0 = 0, s0 = 1, lastTap = 0, baseX = 0, baseY = 0;
  function el() { return ov && ov.querySelector('img'); }
  function apply() { var im = el(); if (!im) return; im.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ')'; }
  function reset() { sc = 1; tx = 0; ty = 0; }
  function close() { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); ov = null; reset(); }
  function open(src) {
    close();
    ov = document.createElement('div');
    ov.className = 'imgview';
    ov.innerHTML = '<img alt="" src="' + String(src).replace(/"/g, '&quot;') + '">' +
      '<button type="button" class="imgview-x" aria-label="إغلاق"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    document.body.appendChild(ov);
    var im = el();
    im.style.transformOrigin = 'center center';
    ov.addEventListener('click', function (e) {
      if (e.target === ov || (e.target.closest && e.target.closest('.imgview-x'))) close();
    });
    ov.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        s0 = sc;
      } else if (e.touches.length === 1 && sc > 1.05) {
        baseX = e.touches[0].clientX - tx; baseY = e.touches[0].clientY - ty;
      }
    }, { passive: true });
    ov.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && d0 > 0) {
        var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        sc = Math.min(5, Math.max(1, s0 * d / d0));
        if (sc <= 1.02) { sc = 1; tx = 0; ty = 0; }
        apply(); e.preventDefault();
      } else if (e.touches.length === 1 && sc > 1.05) {
        tx = e.touches[0].clientX - baseX; ty = e.touches[0].clientY - baseY; apply(); e.preventDefault();
      }
    }, { passive: false });
    ov.addEventListener('touchend', function () {
      if (sc <= 1.02) { sc = 1; tx = 0; ty = 0; apply(); }
      d0 = 0;
      var now = Date.now();
      if (now - lastTap < 300) { sc = sc > 1.05 ? 1 : 2.6; if (sc === 1) { tx = 0; ty = 0; } apply(); }
      lastTap = now;
    });
  }
  window.QIMG = open;
  document.addEventListener('click', function (e) {
    var im = e.target && e.target.closest ? e.target.closest('img.cimg') : null;
    if (!im || !im.src) return;
    e.preventDefault(); e.stopPropagation(); open(im.src);
  }, true);
})();

function stampGainShow(left, gained) {
  if (document.getElementById('sgo')) return;
  if (!LOY || !LOY.on) return;
  left = Math.max(0, +left || 0);
  const d = document.createElement('div');
  d.id = 'sgo'; d.className = 'sgo';
  d.innerHTML = '<div class="sgoin"><div class="sgoSlot">' + loyStamp().replace('class="lst"', 'class="lst drop"') + '</div>'
    + '<div class="sgoTx">اتسجل ختم جديد 🎉<small>' + (left > 0 ? ('فاضلك ' + left + ' ختم على الهدية') : 'كارتك كامل — الهدية مع طلبك الجاي') + '</small></div>'
    + '<button type="button" class="go" style="width:100%;margin-top:14px;border:0">تمام</button></div>';
  document.body.appendChild(d);
  d.addEventListener('click', e => { if (e.target === d || (e.target.closest && e.target.closest('button'))) d.remove(); });
}

/* ===== تأكيد استلام العميل ===== */
async function confirmReceived(id, btn) {
  const m = (MYO || []).find(x => +x.id === +id);
  if (!m) return;
  if (!confirm('أكد إنك استلمت الطلب؟')) return;
  const old = btn.textContent; btn.disabled = true; btn.textContent = 'بيتأكد...';
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/order_confirm_received', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: +id, p_token: m.token }) });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok || !d || !d.ok) throw new Error((d && d.err) || 'x');
    MYDATA = null; render(true); loadMyOrders();
    try { await loadLoyalty(); if (LOY && LOY.on && LOY_GAINED) { const g = +LOY_GAINED || 0; LOY_GAINED = 0; stampGainShow(Math.max(0, 10 - (+LOY.filled || 0)), g); } } catch (e) {}
  } catch (e) {
    btn.disabled = false; btn.textContent = old;
    alert('مش قادرين نأكد الاستلام دلوقتي. لو الاستلام حصل كلمنا على واتساب.');
  }
}

/* ===== كارت العميل الرقمي (صورة تتشارك) ===== */
function buildLoyCard() {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#123a6b'); g.addColorStop(0.5, '#0b2547'); g.addColorStop(1, '#071b31');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#d9a93a'; x.lineWidth = 10; x.strokeRect(28, 28, W - 56, H - 56);
  const nm = (info.name || (store.get('reg', {}) || {}).name || 'عميل القبطان');
  const filled = Math.min(10, +(LOY && LOY.filled) || 0);
  const ttl = (LOY && LOY.title) || 'كارت القبطان';
  const rw = (LOY && LOY.reward) || 'هدية';
  x.textAlign = 'center';
  x.fillStyle = '#f6d77b'; x.font = 'bold 74px Tahoma, system-ui, sans-serif';
  x.fillText('منظفات القبطان', W / 2, 190);
  x.fillStyle = '#dbe7f5'; x.font = '40px Tahoma, system-ui, sans-serif';
  x.fillText('الفيوم — نظافة .. ثقة .. جودة', W / 2, 250);
  x.fillStyle = '#f5c945'; x.font = 'bold 62px Tahoma, system-ui, sans-serif';
  x.fillText(ttl, W / 2, 400);
  x.fillStyle = '#ffffff'; x.font = 'bold 66px Tahoma, system-ui, sans-serif';
  x.fillText(nm, W / 2, 520);
  const sw = 78, gap = 18, total = 10 * sw + 9 * gap, sx = (W - total) / 2, sy = 620;
  for (let i = 0; i < 10; i++) {
    const cx = sx + i * (sw + gap);
    x.beginPath(); x.arc(cx + sw / 2, sy + sw / 2, sw / 2, 0, Math.PI * 2);
    if (i < filled) { x.fillStyle = '#f5c945'; x.fill(); x.fillStyle = '#071b31'; x.font = 'bold 44px Tahoma, sans-serif'; x.fillText('✓', cx + sw / 2, sy + sw / 2 + 16); }
    else { x.strokeStyle = '#4a6a8f'; x.lineWidth = 5; x.stroke(); }
  }
  x.fillStyle = '#dbe7f5'; x.font = '42px Tahoma, system-ui, sans-serif';
  const arN = n => String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  x.fillText(filled >= 10 ? ('كارتك كامل — ' + rw + ' هديتك') : ('فاضل ' + arN(10 - filled) + ' طلب وتكسب ' + rw), W / 2, 830);
  x.fillStyle = '#f6d77b'; x.font = 'bold 44px Tahoma, system-ui, sans-serif';
  x.fillText('اطلب من', W / 2, 1075);
  x.fillStyle = '#ffffff'; x.font = 'bold 54px Arial, system-ui, sans-serif';
  x.fillText('qobtan.github.io', W / 2, 1145);
  x.fillStyle = '#dbe7f5'; x.font = '38px Tahoma, system-ui, sans-serif';
  x.fillText('واتساب: 01028540358', W / 2, 1215);
  return c;
}
async function shareLoyCard() {
  const c = buildLoyCard();
  const prev = document.getElementById('loyprev');
  const data = c.toDataURL('image/jpeg', 0.9);
  if (prev) prev.innerHTML = '<img src="' + data + '" style="max-width:100%;border-radius:14px;margin:8px 0;border:2px solid #d9a93a">';
  c.toBlob(async b => {
    try {
      const f = new File([b], 'qobtan-card.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'كارت القبطان' }); return; }
    } catch (e) {}
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'qobtan-card.jpg';
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {}
  }, 'image/jpeg', 0.9);
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('#loyshare');
  if (b) { e.preventDefault(); shareLoyCard(); }
}, true);

/* ===== زرار خدمة العملاء العايم: نصه على حرف الشاشة + يتسحب ويتحفظ مكانه ===== */
(function () {
  if (document.getElementById('sfab')) return;
  var SIZE = 56, HALF = 28;
  var st = document.createElement('style');
  st.id = 'sfab-css';
  st.textContent = '#sfab{position:fixed;left:-28px;top:56%;width:56px;height:56px;border-radius:50%;padding:0;font:inherit;'
    + 'background:linear-gradient(135deg,#123c6f,#0b2a4a);border:2px solid #d9a93a;'
    + 'box-shadow:0 8px 20px rgba(11,42,74,.35),inset 0 1px 0 rgba(255,255,255,.14);'
    + 'z-index:99998;display:flex;align-items:center;justify-content:center;opacity:.88;'
    + 'touch-action:none;-webkit-tap-highlight-color:transparent;text-decoration:none;'
    + 'user-select:none;-webkit-user-drag:none;cursor:pointer;'
    + 'transition:opacity .18s ease,left .22s cubic-bezier(.22,.9,.3,1),right .22s cubic-bezier(.22,.9,.3,1),top .22s cubic-bezier(.22,.9,.3,1)}'
    + '#sfab svg{width:25px;height:25px;display:block;color:#f6d77b;transition:transform .18s ease}'
    + '#sfab.outl svg{transform:translateX(14px)}'
    + '#sfab.outr svg{transform:translateX(-14px)}'
    + '#sfab.drag{transition:opacity .18s ease;opacity:.98;transform:scale(1.04)}'
    + '#sfab:active{opacity:1}'
    + '@media(hover:hover){#sfab:hover{opacity:1}}'
    + '@media(max-width:360px){#sfab{width:52px;height:52px}#sfab svg{width:23px;height:23px}}';
  document.head.appendChild(st);

  var a = document.createElement('button');
  a.type = 'button';
  a.id = 'sfab';
  a.setAttribute('aria-label', 'كلم خدمة العملاء');
  a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M4.2 13.2v-1.1a7.8 7.8 0 0 1 15.6 0v1.1"/>'
    + '<rect x="2.4" y="12.6" width="4.3" height="6.8" rx="2.15"/>'
    + '<rect x="17.3" y="12.6" width="4.3" height="6.8" rx="2.15"/>'
    + '<path d="M19.4 19.4v.5a2.2 2.2 0 0 1-2.2 2.2h-3.9"/></svg>';
  document.body.appendChild(a);

  var vw = function () { return window.innerWidth || document.documentElement.clientWidth || 360; };
  var vh = function () { return window.innerHeight || document.documentElement.clientHeight || 640; };
  var sz = function () { return a.offsetWidth || SIZE; };

  var pos = null;
  try { pos = JSON.parse(localStorage.getItem('sfabpos') || 'null'); } catch (e) {}
  if (!pos || (pos.s !== 'l' && pos.s !== 'r') || typeof pos.y !== 'number' || !isFinite(pos.y)) pos = { s: 'l', y: .56 };

  function apply(p) {
    var s = sz(), half = s / 2;
    var y = Math.max(8, Math.min(vh() - s - 8, Math.round(p.y * vh())));
    a.style.top = y + 'px';
    if (p.s === 'l') { a.style.left = (-half) + 'px'; a.style.right = 'auto'; }
    else { a.style.left = 'auto'; a.style.right = (-half) + 'px'; }
    a.classList.toggle('outl', p.s === 'l');
    a.classList.toggle('outr', p.s === 'r');
  }
  apply(pos);

  var down = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0, pid = null;

  a.addEventListener('pointerdown', function (e) {
    if (e.button && e.button !== 0) return;
    down = true; moved = false; pid = e.pointerId;
    var r = a.getBoundingClientRect();
    sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
    a.classList.remove('outl', 'outr');
    a.classList.add('drag');
    a.style.transition = 'none';
    try { a.setPointerCapture(pid); } catch (err) {}
  });

  a.addEventListener('pointermove', function (e) {
    if (!down || e.pointerId !== pid) return;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved && Math.sqrt(dx * dx + dy * dy) < 10) return;
    moved = true;
    e.preventDefault();
    var s = sz();
    var nx = Math.max(0, Math.min(vw() - s, ox + dx));
    var ny = Math.max(0, Math.min(vh() - s, oy + dy));
    a.style.left = nx + 'px'; a.style.right = 'auto'; a.style.top = ny + 'px';
  });

  function endDrag(e) {
    if (!down) return;
    down = false;
    a.classList.remove('drag');
    a.style.transition = '';
    try { a.releasePointerCapture(pid); } catch (err) {}
    if (!moved) { apply(pos); return; }
    var r = a.getBoundingClientRect(), s = sz();
    var cx = r.left + s / 2;
    pos = { s: cx < vw() / 2 ? 'l' : 'r', y: Math.max(8, Math.min(vh() - s - 8, r.top)) / vh() };
    try { localStorage.setItem('sfabpos', JSON.stringify(pos)); } catch (err) {}
    a.style.left = ''; a.style.right = '';
    apply(pos);
  }
  a.addEventListener('pointerup', endDrag);
  a.addEventListener('pointercancel', function () { if (down) { down = false; moved = false; a.classList.remove('drag'); a.style.transition = ''; apply(pos); } });
  a.addEventListener('click', function (e) {
    e.preventDefault();
    if (moved) { moved = false; return; }
    try {
      if (!store.get('reg', null)) {
        var g = document.getElementById('reg');
        if (g) { var f = g.querySelector('#r-name'); if (f) try { f.focus(); } catch (err2) {} }
        return;
      }
      if (window.openChat) window.openChat();
    } catch (err) {}
  });

  addEventListener('resize', function () { if (!down) apply(pos); }, { passive: true });
  addEventListener('orientationchange', function () { setTimeout(function () { apply(pos); }, 250); }, { passive: true });

  var sync = function () { a.style.display = (document.getElementById('chat') || document.getElementById('reg')) ? 'none' : 'flex'; };
  try { new MutationObserver(sync).observe(document.body, { childList: true }); } catch (e) {}
  sync();
})();


/* ===== زرار «اتصل» في شات خدمة العملاء ===== */
function callNums() {
  var t = String(CALLH || '').replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
  var m = t.match(/\d+/g);
  if (!m || m.length < 2) return null;
  var a = +m[0], b = +m[1];
  if (b <= a) b += 12;
  return [a, b];
}
function callOpenNow() {
  var w = callNums();
  if (!w) return true;
  var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
  return h >= w[0] && h < w[1];
}
function chCallUI(box) {
  if (!CALLP) return;
  var hd = box.querySelector('.ch-h'); if (!hd) return;
  if (!document.getElementById('chcallcss')) {
    var st = document.createElement('style'); st.id = 'chcallcss';
    st.textContent = '.ch-call{margin-inline-start:auto;background:linear-gradient(135deg,#f6d77b,#d9a93a);color:#0b2a4a;'
      + 'font-weight:900;font-size:13px;padding:8px 15px;border-radius:999px;text-decoration:none;white-space:nowrap;'
      + 'display:flex;align-items:center;gap:5px;box-shadow:0 3px 10px rgba(217,169,58,.35)}'
      + '.ch-hours{display:flex;flex-direction:column;gap:2px;padding:7px 14px;background:#0b2a4a;color:#cfe0f0;'
      + 'font-size:11.5px;font-weight:700;border-bottom:1px solid rgba(217,169,58,.35)}'
      + '.ch-hours .closed{color:#f7d05a;font-weight:800}';
    document.head.appendChild(st);
  }
  var a = document.createElement('a');
  a.className = 'ch-call';
  a.href = 'tel:' + String(CALLP).replace(/[^\d+]/g, '');
  a.setAttribute('aria-label', 'اتصل بخدمة العملاء');
  a.textContent = '📞 اتصل';
  hd.appendChild(a);
  if (CALLH || !callOpenNow()) {
    var line = document.createElement('div');
    line.className = 'ch-hours';
    if (CALLH) { var s1 = document.createElement('span'); s1.textContent = '🕐 ' + CALLH; line.appendChild(s1); }
    if (!callOpenNow()) { var s2 = document.createElement('span'); s2.className = 'closed'; s2.textContent = 'القبطان مشغول دلوقتي، ابعت رسالتك وهنرد أول ما نفتح'; line.appendChild(s2); }
    hd.insertAdjacentElement('afterend', line);
  }
}
