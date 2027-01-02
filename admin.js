const SUPA_URL = 'https://aiqfiiuozweqbqlgivqj.supabase.co';
const SUPA_ANON = 'sb_publishable_POz8lTd9lNj2xId7tzghHQ_dkEbX3n9';
const $ = s => document.querySelector(s);
const nat = { get: () => { try { return (window.AndroidFCM && AndroidFCM.getPin) ? AndroidFCM.getPin() : ''; } catch (e) { return ''; } }, set: v => { try { if (window.AndroidFCM && AndroidFCM.savePin) AndroidFCM.savePin(v); } catch (e) {} } };
let PIN = localStorage.getItem('adminpin') || nat.get() || '';
let rows = [];

/* ===== كاش محلي عشان الفتح يبقى سريع (IndexedDB) ===== */
const DB = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    try { const r = indexedDB.open('qobtan_admin', 1); r.onupgradeneeded = () => { try { r.result.createObjectStore('kv'); } catch (e) {} }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); }
  }));
  const run = (mode, fn) => open().then(db => new Promise(res => {
    try { const t = db.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => res(q ? q.result : true); t.onerror = () => res(null); t.onabort = () => res(null); } catch (e) { res(null); }
  })).catch(() => null);
  return { get: k => run('readonly', s => s.get(k)), set: (k, v) => run('readwrite', s => s.put(v, k)) };
})();
const THUMB = {};            // id -> صورة صغيرة للعرض
let FULL = {};               // id -> الصورة الكاملة (بتتجاب عند الطلب)
function thumbFrom(src, max) {
  return new Promise(res => {
    if (!src) return res('');
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); } };
    const im = new Image();
    im.onload = () => {
      try {
        const iw = im.naturalWidth || 1, ih = im.naturalHeight || 1;
        const k = Math.min(1, (max || 128) / Math.max(iw, ih));
        const w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(im, 0, 0, w, h);
        let u = '';
        try { u = cv.toDataURL('image/webp', 0.7); } catch (e) {}
        if (!u || u.indexOf('data:image/webp') !== 0) { try { u = cv.toDataURL('image/jpeg', 0.7); } catch (e) { u = ''; } }
        fin(u);
      } catch (e) { fin(''); }
    };
    im.onerror = () => fin('');
    setTimeout(() => fin(''), 8000);
    im.src = src;
  });
}
function paintThumbs() {
  try {
    document.querySelectorAll('img[data-tid]').forEach(im => {
      const t = THUMB[im.dataset.tid];
      if (t && im.getAttribute('src') !== t) im.src = t;
    });
  } catch (e) {}
}
function saveProdCache() { try { DB.set('prod', { ts: Date.now(), rows: rows, thumbs: THUMB }); } catch (e) {} }
let TBUSY = false, TPEND = null;
function orderThumbIds() {
  const s = new Set();
  (ORDS || []).forEach(o => (o.items || []).forEach(i => { if (i && i.id != null) s.add(i.id); }));
  return [...s];
}
function onProductsTab() { const e = document.querySelector('#sec-products'); return !!(e && e.classList.contains('on')); }
async function fillThumbs(only) {
  if (TBUSY) { if (!only) TPEND = 'all'; else if (TPEND !== 'all') TPEND = TPEND || only; return; }
  TBUSY = true;
  try {
    const want = only || (rows || []).map(p => p && p.id);
    const miss = want.filter(id => id != null && !THUMB[String(id)]);
    for (let i = 0; i < miss.length; i += 4) {
      const ids = miss.slice(i, i + 4);
      try {
        const r = await api('/rest/v1/products?select=id,img&id=in.(' + ids.join(',') + ')');
        if (!r || !r.ok) return;
        const arr = await r.json();
        for (const p of arr) {
          if (!p || !p.img) continue;
          const t = await thumbFrom(p.img, 128);
          if (t) THUMB[String(p.id)] = t;
        }
        paintThumbs(); saveProdCache();
      } catch (e) { return; }
      await new Promise(r => setTimeout(r, 120));
    }
  } finally {
    TBUSY = false;
    if (TPEND) { const p = TPEND === 'all' ? null : TPEND; TPEND = null; setTimeout(() => fillThumbs(p), 60); }
  }
}
async function fullImg(id) {
  id = +id;
  if (FULL[id]) return FULL[id];
  const p = (rows || []).find(x => x.id === id);
  if (p && p.img) { FULL[id] = p.img; return p.img; }
  try {
    const r = await api('/rest/v1/products?select=id,img&id=eq.' + id);
    if (r && r.ok) { const a = await r.json(); const v = a && a[0] && a[0].img; if (v) { FULL[id] = v; return v; } }
  } catch (e) {}
  return '';
}

const H = () => ({ apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'x-admin-pin': PIN });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, opts) {
  const r = await fetch(SUPA_URL + path, Object.assign({ headers: H() }, opts || {}));
  return r;
}
async function checkPin(p) {
  const r = await fetch(SUPA_URL + '/rest/v1/rpc/check_pin', {
    method: 'POST',
    headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p })
  });
  if (!r.ok) throw new Error('http ' + r.status);
  return (await r.json()) === true;
}



function showSec(s) {
  if (!['today', 'orders', 'products', 'profit', 'forecast', 'pack', 'materials', 'more', 'customers', 'expenses', 'referrals', 'reviews', 'settings', 'users', 'chats', 'visits', 'wheel', 'promises', 'occ', 'cash', 'ads', 'debts'].includes(s)) s = 'today';
  document.querySelectorAll('.tabsec').forEach(e => e.classList.toggle('on', e.id === 'sec-' + s));
  document.querySelectorAll('#bnav button').forEach(b => b.classList.toggle('on', b.dataset.sec === (['customers', 'expenses', 'referrals', 'reviews', 'settings', 'users', 'chats', 'visits', 'forecast', 'pack', 'debts', 'promises', 'occ', 'cash', 'ads', 'wheel'].includes(s) ? 'more' : s)));
  try { localStorage.setItem('admsec', s); } catch (e) {}
  if (s === 'products') { try { fillThumbs(); } catch (e) {} }
  window.scrollTo(0, 0);
}
document.querySelectorAll('#bnav button').forEach(b => b.addEventListener('click', () => { showSec(b.dataset.sec); if (b.dataset.sec === 'today') loadToday(); if (b.dataset.sec === 'orders') loadOrders(); if (b.dataset.sec === 'profit') loadProfit(); if (b.dataset.sec === 'materials') setMS(($('#recbox') && !$('#recbox').hidden) ? 'rec' : 'mat'); if (b.dataset.sec === 'products') loadStock(); }));
document.addEventListener('click', e => { const g = e.target.closest && e.target.closest('#mcmpgo'); if (g) { const pv = document.querySelector('#profit .pv'); if (pv) { try { pv.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (er) { pv.scrollIntoView(); } } } });
document.addEventListener('click', e => { const g = e.target.closest && e.target.closest('[data-go]'); if (g) { showSec(g.dataset.go); if (g.dataset.go === 'customers') loadCustomers(); if (g.dataset.go === 'users') loadUsers(); if (g.dataset.go === 'chats') { CHP = null; loadChats(); } if (g.dataset.go === 'expenses') loadExp(); if (g.dataset.go === 'referrals') loadRef(); if (g.dataset.go === 'reviews') loadRev(); if (g.dataset.go === 'visits') loadVisits(); if (g.dataset.go === 'profit') loadProfit(); if (g.dataset.go === 'forecast') loadForecast(); if (g.dataset.go === 'pack') { loadPack(true).then(renderPack); } if (g.dataset.go === 'wheel') loadWheel(); if (g.dataset.go === 'settings') { loadFeeAdmin(); loadVfAdmin(); loadAreasAdmin(); loadCallAdmin(); } if (g.dataset.go === 'promises') { promLoad(true); } if (g.dataset.go === 'occ') { occPaint(); } if (g.dataset.go === 'cash') { loadCash(); } if (g.dataset.go === 'ads') { loadAdsAdmin(); } if (g.dataset.go === 'debts') { loadDebts(); } } });
function enterPanel() { $('#bnav').hidden = false; const s0 = (new URLSearchParams(location.search).get('tab')) || 'today'; showSec(s0); if (s0 === 'today') loadToday(); if (s0 === 'profit') loadProfit(); if (s0 === 'forecast') loadForecast(); if (s0 === 'pack') loadPack(true).then(renderPack); if (s0 === 'materials') loadMats(); if (s0 === 'settings') { loadFeeAdmin(); loadVfAdmin(); loadAreasAdmin(); } loadStock(); try { loadHeadProfit(); setInterval(() => { try { if (!$('#hdprof').hidden) loadHeadProfit(); } catch (e) {} }, 60000); } catch (e) {}
  setTimeout(() => { try { promLoad(true).then(promRemind); } catch (e) {} }, 1200); }

// ===== الإعلانات =====
let ADSADM = [], ADSFORM = { id: 0, img: '' };
async function loadAdsAdmin() {
  const box = $('#adsbox'); if (!box) return;
  if (!ADSADM.length) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_ads_list', { p_pin: PIN }).catch(() => null);
  ADSADM = (r && r.ok && Array.isArray(r.data)) ? r.data : [];
  renderAdsAdmin();
}
function adsState(a) {
  const t = cashToday();
  if (!a.active) return ['متوقف', '#8a97a8'];
  if (a.starts_on && String(a.starts_on) > t) return ['هيبدأ ' + String(a.starts_on), '#a05b00'];
  if (a.ends_on && String(a.ends_on) < t) return ['خلص ' + String(a.ends_on), '#8a97a8'];
  return ['شغال دلوقتي ✓', '#0a7a3f'];
}
function renderAdsAdmin() {
  const box = $('#adsbox'); if (!box) return;
  const f = ADSFORM;
  let h = '<div class="pcard">'
    + '<b style="font-size:14px;color:var(--navy)">' + (f.id ? 'تعديل إعلان' : 'إعلان جديد') + '</b>'
    + '<label class="lbl">عنوان قصير</label><input id="ad-title" type="text" value="' + esc(f.title || '') + '" placeholder="مثال: محل الورود — خصم ٢٠٪" style="width:100%;padding:10px;border-radius:12px;border:1.5px solid #dde5ef">'
    + '<label class="lbl">سطر وصف (اختياري)</label><input id="ad-sub" type="text" value="' + esc(f.sub || '') + '" placeholder="توصيل مجاني فوق ٢٠٠ جنيه" style="width:100%;padding:10px;border-radius:12px;border:1.5px solid #dde5ef">'
    + '<label class="lbl">رقم واتساب المحل (اختياري)</label><input id="ad-phone" type="tel" inputmode="tel" value="' + esc(f.phone || '') + '" placeholder="01xxxxxxxxx" style="width:100%;padding:10px;border-radius:12px;border:1.5px solid #dde5ef">'
    + '<label class="lbl">لينك (اختياري — لو حطيته بيفتح بدل الواتساب)</label><input id="ad-link" type="url" dir="ltr" value="' + esc(f.link || '') + '" placeholder="https://..." style="width:100%;padding:10px;border-radius:12px;border:1.5px solid #dde5ef">'
    + '<div style="display:flex;gap:8px"><div style="flex:1"><label class="lbl">من تاريخ</label><input id="ad-from" type="date" value="' + esc(f.starts_on || '') + '" style="width:100%;padding:9px;border-radius:12px;border:1.5px solid #dde5ef"></div>'
    + '<div style="flex:1"><label class="lbl">لتاريخ</label><input id="ad-to" type="date" value="' + esc(f.ends_on || '') + '" style="width:100%;padding:9px;border-radius:12px;border:1.5px solid #dde5ef"></div></div>'
    + '<label class="lbl">صورة الإعلان</label><div style="display:flex;align-items:center;gap:10px">'
    + '<img id="ad-prev" src="' + esc(f.img || '') + '" style="width:54px;height:54px;border-radius:12px;object-fit:cover;border:1px solid #dde5ef;' + (f.img ? '' : 'display:none') + '">'
    + '<input id="ad-img" type="file" accept="image/*" style="flex:1;font-size:13px"></div>'
    + '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-weight:800;color:var(--navy)"><input id="ad-active" type="checkbox" ' + ((f.id ? !!f.active : true) ? 'checked' : '') + ' style="width:18px;height:18px"> شغال</label>'
    + '<button class="abtn" type="button" id="ad-save">' + (f.id ? 'حفظ التعديل' : 'إضافة الإعلان') + '</button>'
    + (f.id ? '<button class="abtn ghost" type="button" id="ad-cancel">إلغاء التعديل</button>' : '')
    + '<div id="ad-msg" style="margin-top:8px;font-weight:700"></div>'
    + '</div>';
  if (!ADSADM.length) h += '<div class="hint2">مفيش إعلانات لسه — أول إعلان تضيفه هيظهر في التطبيق على طول.</div>';
  else h += ADSADM.map(a => {
    const st = adsState(a);
    return '<div class="pcard" style="padding:11px 12px"><div style="display:flex;gap:10px;align-items:center">'
      + (a.img ? '<img src="' + esc(a.img) + '" style="width:46px;height:46px;border-radius:10px;object-fit:cover">' : '<div style="width:46px;height:46px;border-radius:10px;background:#eef2f8;display:flex;align-items:center;justify-content:center;font-size:20px">📣</div>')
      + '<div style="flex:1;min-width:0"><b style="display:block;font-size:14px;color:var(--navy)">' + esc(a.title) + '</b>'
      + '<span style="font-size:12px;color:' + st[1] + ';font-weight:800">' + st[0] + '</span></div></div>'
      + '<div style="display:flex;gap:14px;margin-top:8px;font-size:13px;font-weight:800;color:var(--navy)"><span>👁 ' + (+a.views || 0) + ' مشاهدة</span><span>👆 ' + (+a.clicks || 0) + ' دوسة</span></div>'
      + '<div style="display:flex;gap:8px;margin-top:9px"><button class="abtn ghost" type="button" data-adedit="' + a.id + '" style="width:auto;padding:7px 12px;font-size:13px">تعديل</button>'
      + '<button class="abtn ghost" type="button" data-addel="' + a.id + '" style="width:auto;padding:7px 12px;font-size:13px">حذف</button></div></div>';
  }).join('');
  box.innerHTML = h;
  const fileEl = document.getElementById('ad-img');
  if (fileEl) fileEl.addEventListener('change', async e => {
    const fl = e.target.files && e.target.files[0]; if (!fl) return;
    const msg = document.getElementById('ad-msg'); if (msg) { msg.textContent = 'بيترفع...'; msg.style.color = '#8a6d1f'; }
    const url = await shrinkImage(fl);
    if (!url) { if (msg) { msg.textContent = 'الصورة مش مدعومة'; msg.style.color = '#b3261e'; } return; }
    ADSFORM.img = url;
    const pv = document.getElementById('ad-prev'); if (pv) { pv.src = url; pv.style.display = 'block'; }
    if (msg) { msg.textContent = 'الصورة جاهزة ✓'; msg.style.color = '#0a7a3f'; }
  });
  const sv = document.getElementById('ad-save');
  if (sv) sv.addEventListener('click', async () => {
    const g = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
    const title = g('ad-title');
    const msg = document.getElementById('ad-msg');
    if (!title) { if (msg) { msg.textContent = 'اكتب عنوان الإعلان'; msg.style.color = '#b3261e'; } return; }
    sv.disabled = true; sv.textContent = 'بيحفظ...';
    const payload = { p_pin: PIN, p_id: +ADSFORM.id || 0, p_title: title, p_sub: g('ad-sub') || null, p_img: ADSFORM.img || null, p_link: g('ad-link') || null, p_phone: g('ad-phone') || null, p_from: g('ad-from') || null, p_to: g('ad-to') || null, p_active: !!(document.getElementById('ad-active') || {}).checked };
    const r = await rpc('admin_ads_save', payload).catch(() => null);
    if (r && r.ok && r.data && r.data.ok) { ADSFORM = { id: 0, img: '' }; await loadAdsAdmin(); }
    else { sv.disabled = false; sv.textContent = 'حفظ'; if (msg) { msg.textContent = 'مش عارف يحفظ — جرّب تاني'; msg.style.color = '#b3261e'; } }
  });
  const cx = document.getElementById('ad-cancel');
  if (cx) cx.addEventListener('click', () => { ADSFORM = { id: 0, img: '' }; renderAdsAdmin(); });
  box.querySelectorAll('[data-adedit]').forEach(b => b.addEventListener('click', () => {
    const a = ADSADM.find(x => +x.id === +b.dataset.adedit); if (!a) return;
    ADSFORM = { id: a.id, img: a.img || '', title: a.title, sub: a.sub, link: a.link, phone: a.phone, starts_on: a.starts_on, ends_on: a.ends_on, active: a.active };
    renderAdsAdmin(); window.scrollTo(0, 0);
  }));
  box.querySelectorAll('[data-addel]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('تحذف الإعلان ده؟')) return;
    await rpc('admin_ads_del', { p_pin: PIN, p_id: +b.dataset.addel }).catch(() => null);
    ADSFORM = { id: 0, img: '' };
    loadAdsAdmin();
  }));
}

// ===== مطابقة الكاش =====
let CASH = { day: null, orders: [], closed: [], ready: false };
const cashToday = () => cairoDay(new Date());
async function loadCash(keepDay) {
  const box = $('#cashbox');
  if (!box) return;
  if (!CASH.ready) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const [o, c] = await Promise.all([rpc('admin_list_orders', { p_pin: PIN }).catch(() => null), rpc('admin_cash_list', { p_pin: PIN }).catch(() => null)]);
  CASH.orders = (o && o.ok && Array.isArray(o.data)) ? o.data : [];
  CASH.closed = (c && c.ok && Array.isArray(c.data)) ? c.data : [];
  if (!keepDay || !CASH.day) CASH.day = cashToday();
  CASH.ready = true;
  renderCash();
}
function cashDaySum(day) {
  let cash = 0, vf = 0, due = 0, nCash = 0, nVf = 0, nDue = 0;
  CASH.orders.forEach(o => {
    if (cairoDay(o.created_at) !== day) return;
    if (String(o.status) === 'canceled') return;
    const t = +o.total || 0;
    if (o.payment === 'vodafone') { vf += t; nVf++; }
    else if (String(o.status) === 'delivered') { cash += t; nCash++; }
    else { due += t; nDue++; }
  });
  return { cash, vf, due, nCash, nVf, nDue };
}
function cashDiff(actual, expected) {
  const d = Math.round((actual - expected) * 100) / 100;
  if (!actual && !expected) return { txt: 'مظبوط ✓', cls: 'good' };
  if (Math.abs(d) < 0.01) return { txt: 'مظبوط ✓', cls: 'good' };
  return d > 0 ? { txt: 'زايد ' + egp(d), cls: 'over' } : { txt: 'ناقص ' + egp(-d), cls: 'short' };
}
function renderCash() {
  const box = $('#cashbox'); if (!box) return;
  const day = CASH.day || cashToday();
  const s = cashDaySum(day);
  const rec = CASH.closed.find(x => String(x.day) === day);
  const dn = k => new Date(k + 'T12:00:00Z').toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const isToday = day === cashToday();
  let h = '';
  h += '<div class="pcard" style="display:flex;align-items:center;gap:8px;justify-content:space-between">'
    + '<button class="abtn ghost" type="button" data-cashday="-1" style="width:auto;padding:8px 12px">‹ قبل</button>'
    + '<b style="font-size:14px;color:var(--navy)">' + dn(day) + '</b>'
    + '<button class="abtn ghost" type="button" data-cashday="1" style="width:auto;padding:8px 12px"' + (isToday ? ' disabled' : '') + '>بعد ›</button>'
    + '</div>';
  h += '<div class="pcard">'
    + '<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #eef1f6"><span>💵 كاش متوقع (طلبات اتسلّمت)</span><b>' + egp(s.cash) + '</b></div>'
    + '<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #eef1f6"><span>📱 فودافون كاش متوقع</span><b>' + egp(s.vf) + '</b></div>'
    + '<div style="display:flex;justify-content:space-between;padding:7px 0"><span>⏳ آجل / لسه متحصّلش</span><b>' + egp(s.due) + '</b></div>'
    + '<div style="font-size:12px;color:var(--mut);margin-top:4px">' + s.nCash + ' طلب كاش اتسلّم · ' + s.nVf + ' فودافون · ' + s.nDue + ' لسه متسلّمش</div>'
    + '</div>';
  h += '<div class="pcard">'
    + '<label class="lbl">الكاش اللي في إيدك فعلاً</label>'
    + '<input type="number" inputmode="decimal" id="cash-act" value="' + (rec ? rec.cash_actual : '') + '" placeholder="0" style="width:100%;font-size:16px;padding:10px;border-radius:12px;border:1.5px solid #dde5ef;margin-bottom:6px">'
    + '<div id="cash-d1" style="font-weight:800;font-size:14px;margin-bottom:10px"></div>'
    + '<label class="lbl">الفودافون كاش اللي في حسابك</label>'
    + '<input type="number" inputmode="decimal" id="vf-act" value="' + (rec ? rec.vf_actual : '') + '" placeholder="0" style="width:100%;font-size:16px;padding:10px;border-radius:12px;border:1.5px solid #dde5ef;margin-bottom:6px">'
    + '<div id="cash-d2" style="font-weight:800;font-size:14px;margin-bottom:10px"></div>'
    + '<button class="abtn" type="button" id="cash-save">' + (rec ? 'تحديث مطابقة اليوم' : 'قفل اليوم') + '</button>'
    + '<div id="cash-msg" style="margin-top:8px;font-weight:700"></div>'
    + '</div>';
  const hist = CASH.closed.slice(0, 20);
  h += '<div class="stitle" style="font-size:15px;margin:14px 0 8px">سجل المطابقات</div>';
  if (!hist.length) h += '<div class="hint2">لسه مفيش أي يوم اتقفل.</div>';
  else h += hist.map(x => {
    const dc = cashDiff(+x.cash_actual, +x.cash_expected), dv = cashDiff(+x.vf_actual, +x.vf_expected);
    const col = c => c === 'good' ? '#0a7a3f' : c === 'over' ? '#a05b00' : '#b3261e';
    return '<div class="pcard" style="padding:11px 12px"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + dn(String(x.day)) + '</b><button class="abtn ghost" type="button" data-cashdel="' + x.id + '" style="width:auto;padding:4px 9px;font-size:12px">حذف</button></div>'
      + '<div style="font-size:13px;margin-top:6px;color:' + col(dc.cls) + '">كاش: ' + egp(+x.cash_actual) + ' من ' + egp(+x.cash_expected) + ' — ' + dc.txt + '</div>'
      + '<div style="font-size:13px;margin-top:2px;color:' + col(dv.cls) + '">فودافون: ' + egp(+x.vf_actual) + ' من ' + egp(+x.vf_expected) + ' — ' + dv.txt + '</div></div>';
  }).join('');
  box.innerHTML = h;
  const paint = () => {
    const i1 = $('#cash-act'), i2 = $('#vf-act');
    const v1 = i1 ? String(i1.value).trim() : '', v2 = i2 ? String(i2.value).trim() : '';
    const d1 = cashDiff(+v1 || 0, s.cash), d2 = cashDiff(+v2 || 0, s.vf);
    const col = c => c === 'good' ? '#0a7a3f' : c === 'over' ? '#a05b00' : '#b3261e';
    const e1 = $('#cash-d1'), e2 = $('#cash-d2');
    if (e1) {
      if (v1 === '') { e1.textContent = s.cash ? 'اكتب المبلغ اللي في إيدك (' + egp(s.cash) + ')' : 'مفيش كاش متوقع النهاردة'; e1.style.color = '#8a97a8'; }
      else { e1.textContent = d1.txt; e1.style.color = col(d1.cls); }
    }
    if (e2) {
      if (v2 === '') { e2.textContent = s.vf ? 'اكتب مبلغ فودافون كاش (' + egp(s.vf) + ')' : 'مفيش فودافون كاش متوقع النهاردة'; e2.style.color = '#8a97a8'; }
      else { e2.textContent = d2.txt; e2.style.color = col(d2.cls); }
    }
  };
  paint();
  ['cash-act', 'vf-act'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('input', paint); });
  box.querySelectorAll('[data-cashday]').forEach(b => b.addEventListener('click', () => {
    CASH.day = addDays(CASH.day, +b.dataset.cashday); renderCash();
  }));
  const sv = $('#cash-save');
  if (sv) sv.addEventListener('click', async () => {
    const a1 = +($('#cash-act') || {}).value || 0, a2 = +($('#vf-act') || {}).value || 0;
    sv.disabled = true; sv.textContent = 'بيحفظ...';
    const r = await rpc('admin_cash_save', { p_pin: PIN, p_day: day, p_cash_exp: s.cash, p_vf_exp: s.vf, p_cash_act: a1, p_vf_act: a2, p_note: null }).catch(() => null);
    if (r && r.ok && r.data && r.data.ok) { const m = $('#cash-msg'); if (m) { m.textContent = 'اتقفل ✓'; m.style.color = '#0a7a3f'; } await loadCash(true); }
    else { sv.disabled = false; sv.textContent = 'قفل اليوم'; const m = $('#cash-msg'); if (m) { m.textContent = 'مش عارف أحفظ — جرّب تاني'; m.style.color = '#b3261e'; } }
  });
  box.querySelectorAll('[data-cashdel]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('تحذف مطابقة اليوم ده؟')) return;
    await rpc('admin_cash_delete', { p_pin: PIN, p_id: +b.dataset.cashdel }).catch(() => null);
    loadCash(true);
  }));
}

// ===== الأرباح =====
let EXP = [];
const expSum = (f, t) => EXP.filter(x => String(x.day) >= f && String(x.day) <= t).reduce((s, x) => s + +x.amount, 0);
let PF = { orders: [], costs: {}, dcost: 0, per: 'today' };
const cairoDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const addDays = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const egp = n => (Math.round(n * 100) / 100).toLocaleString('en-US') + ' ج.م';
function orderCalc(o) {
  let sales = 0, cost = 0, missing = 0, qty = 0;
  (o.items || []).forEach(i => {
    const q = +i.qty || 0, p = +i.price || 0; qty += q; sales += q * p;
    const c = PF.costs[String(i.id)];
    if (c === undefined) { missing++; } else { cost += q * (+c); }
  });
  const fee = +o.delivery_fee || 0;
  return { sales, cost, fee, dcost: PF.dcost, missing, qty, profit: sales - cost };
}
function periodRange(per) {
  const t = cairoDay(new Date());
  if (per === 'today') return [t, t];
  if (per === 'yday') { const y = addDays(t, -1); return [y, y]; }
  if (per === 'week') return [addDays(t, -6), t];
  return [t.slice(0, 8) + '01', t];
}
function sumRange(from, to, statuses) {
  const r = { n: 0, sales: 0, cost: 0, fee: 0, dcost: 0, profit: 0, missing: 0, qty: 0, prod: {} };
  PF.orders.forEach(o => {
    const k = cairoDay(o.created_at);
    if (k < from || k > to || !statuses.includes(o.status)) return;
    const c = orderCalc(o); r.n++; r.sales += c.sales; r.cost += c.cost; r.fee += c.fee; r.dcost += c.dcost; r.profit += c.profit; r.missing += c.missing; r.qty += c.qty;
    (o.items || []).forEach(i => { r.prod[i.name] = (r.prod[i.name] || 0) + (+i.qty || 0); });
  });
  return r;
}
async function loadProfit() {
  const box = $('#profit');
  if (!box.dataset.ready) box.innerHTML = '<div class="hint2">بيحسب...</div>';
  const [o, c, mm, ee] = await Promise.all([rpc('admin_list_orders', { p_pin: PIN }).catch(() => null), rpc('admin_get_costs', { p_pin: PIN }).catch(() => null), rpc('admin_get_materials', { p_pin: PIN }).catch(() => null), rpc('admin_get_expenses', { p_pin: PIN }).catch(() => null)]);
  EXP = ee && ee.ok && Array.isArray(ee.data) ? ee.data : [];
  PF.mats = mm && mm.ok && Array.isArray(mm.data) ? mm.data : [];
  if (!o || !o.ok || !Array.isArray(o.data) || !c || !c.ok || !c.data) { box.innerHTML = '<div class="msg err">مشكلة في تحميل الحسابات — جرّب تاني</div>'; return; }
  PF.orders = o.data; PF.costs = c.data.costs || {}; PF.dcost = +c.data.delivery_cost || 0;
  if (!(rows && rows.length)) { try { const pr = await api('/rest/v1/products?select=id,name,price&order=sort.asc'); rows = await pr.json(); } catch (e) {} }
  box.dataset.ready = '1'; await loadGoal(); renderProfit();
}
function monthCmpHtml() {
  const t = cairoDay(new Date());
  const mStart = t.slice(0, 8) + '01';
  const dayN = Math.round((new Date(t + 'T12:00:00Z') - new Date(mStart + 'T12:00:00Z')) / 864e5) + 1;
  const pmEnd = addDays(mStart, -1);
  const pmStart = pmEnd.slice(0, 8) + '01';
  const pmSame = addDays(pmStart, dayN - 1);
  const curD = sumRange(mStart, t, ['delivered']);
  const prevD = sumRange(pmStart, pmSame, ['delivered']);
  const curNet = curD.profit - expSum(mStart, t);
  const prevNet = prevD.profit - expSum(pmStart, pmSame);
  if (!prevD.n && !curD.n) return '<div class="pcard" style="background:#f6f7f9;border-color:#dfe3e8"><b style="font-size:14px;color:#5b6b80">📊 مقارنة بالشهر اللي فات: مفيش مقارنة لسه</b><div style="font-size:12.5px;color:#5b6b80;margin-top:4px">لسه مفيش أوردرات مسلّمة في الفترة دي ولا في نفس الفترة من الشهر اللي فات.</div></div>';
  if (!prevD.n) return '<div class="pcard" style="background:#f6f7f9;border-color:#dfe3e8"><b style="font-size:14px;color:#5b6b80">📊 مقارنة بالشهر اللي فات: مفيش مقارنة لسه</b><div style="font-size:12.5px;color:#5b6b80;margin-top:4px">الشهر ده: ' + egp(curNet) + ' · مفيش أوردرات في نفس الفترة من الشهر اللي فات.</div></div>';
  const diff = curNet - prevNet;
  const up = diff >= 0;
  const bg = up ? '#e8f5ec' : '#fdecea', bd = up ? '#9fd3b0' : '#f3b8b1', fg = up ? '#1a7f43' : '#b3261e';
  const head = up ? ('مكسبك أعلى من الشهر اللي فات بـ ' + egp(Math.abs(diff))) : ('المكسب أقل من الشهر اللي فات بـ ' + egp(Math.abs(diff)));
  return '<div class="pcard" id="mcmp" style="background:' + bg + ';border:1.5px solid ' + bd + '">'
    + '<b style="font-size:15px;color:' + fg + '">' + (up ? '▲ ' : '▼ ') + head + '</b>'
    + '<div style="font-size:13px;color:#3c4a5a;margin-top:6px">الشهر ده: ' + egp(curNet) + ' · نفس الفترة الشهر اللي فات: ' + egp(prevNet) + '</div>'
    + '<div style="font-size:12px;color:#6b7787;margin-top:4px">مقارنة أول ' + dayN + ' يوم من الشهر بأول ' + dayN + ' يوم من الشهر اللي فات</div>'
    + '<button class="abtn sec" type="button" id="mcmpgo" style="margin-top:10px">شوف التفاصيل</button></div>';
}
let GOAL = null, GOALT = 'sales', GOALEDIT = false;
async function loadGoal() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=value&key=eq.month_goal', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
    const d = await r.json();
    GOAL = (d && d[0] && d[0].value) ? JSON.parse(d[0].value) : null;
  } catch (e) { GOAL = null; }
  if (GOAL && GOAL.type) GOALT = GOAL.type;
}
function goalMonth() { return cairoDay(new Date()).slice(0, 7); }
function goalCard() {
  const t = cairoDay(new Date()); const mk = goalMonth();
  const mStart = t.slice(0, 8) + '01';
  const dayN = Math.round((new Date(t + 'T12:00:00Z') - new Date(mStart + 'T12:00:00Z')) / 864e5) + 1;
  const daysInMonth = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();
  const left = Math.max(0, daysInMonth - dayN);
  const done = sumRange(mStart, t, ['delivered']);
  const cur = (GOAL && GOAL.type === 'profit') ? (done.profit - expSum(mStart, t)) : done.sales;
  const isNew = !GOAL || GOAL.month !== mk;
  const showForm = isNew || GOALEDIT;
  const unit = (GOALT === 'profit') ? 'مكسب' : 'مبيعات';
  let h = '<div class="pcard" id="goalcard" style="border:1.5px solid #e3c877">';
  h += '<b style="font-size:15px;color:#0b2a4a">🎯 هدف الشهر</b>';
  if (showForm) {
    h += '<div class="hint2" style="margin:6px 0 8px">' + (isNew ? 'الشهر بدأ — حدّد هدفك الشهر ده.' : 'عدّل هدف الشهر.') + '</div>';
    h += '<div style="display:flex;gap:8px;margin-bottom:8px">'
      + '<button type="button" class="ochip ' + (GOALT === 'sales' ? 'on' : '') + '" data-goalt="sales">مبيعات</button>'
      + '<button type="button" class="ochip ' + (GOALT === 'profit' ? 'on' : '') + '" data-goalt="profit">مكسب</button></div>';
    h += '<input id="goalval" type="number" inputmode="numeric" placeholder="مثلاً 5000" value="' + (GOAL && GOAL.amount ? GOAL.amount : '') + '" style="width:100%;padding:12px;border-radius:12px;border:1px solid #d8d2c4;font-family:inherit;font-size:16px;margin-bottom:8px">';
    h += '<button class="abtn" type="button" id="goalsave">حفظ الهدف</button>';
    if (GOALEDIT) h += '<button class="abtn sec" type="button" id="goalcancel" style="margin-top:8px">إلغاء</button>';
  } else {
    const target = +GOAL.amount || 0;
    const pct = target > 0 ? Math.round(cur / target * 100) : 0;
    const rem = Math.max(0, target - cur);
    const w = Math.min(100, Math.max(0, pct));
    h += '<div style="font-size:13px;color:#5b6b80;margin:4px 0 8px">الهدف: ' + egp(target) + ' ' + unit + '</div>';
    h += '<div style="height:14px;border-radius:999px;background:#efe7d2;overflow:hidden"><div style="height:100%;width:' + w + '%;background:linear-gradient(90deg,#f5c945,#d8a219)"></div></div>';
    h += '<div style="display:flex;justify-content:space-between;margin-top:6px;font-size:13.5px;font-weight:800;color:#0b2a4a"><span>' + pct + '٪</span><span>' + egp(Math.round(cur)) + ' من ' + egp(target) + '</span></div>';
    h += '<div style="font-size:13px;color:#5b6b80;margin-top:6px">' + (rem > 0 ? ('فاضل ' + egp(rem) + ' و' + left + ' يوم') : '🎉 وصلت الهدف!') + '</div>';
    h += '<button class="abtn sec" type="button" id="goaledit" style="margin-top:10px">تعديل الهدف</button>';
  }
  h += '</div>';
  return h;
}
function rerenderGoal() { const c = document.getElementById('goalcard'); if (c) c.outerHTML = goalCard(); }
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('[data-goalt],#goalsave,#goaledit,#goalcancel');
  if (!t) return;
  if (t.dataset && t.dataset.goalt) { GOALT = t.dataset.goalt; rerenderGoal(); return; }
  if (t.id === 'goaledit') { GOALEDIT = true; rerenderGoal(); return; }
  if (t.id === 'goalcancel') { GOALEDIT = false; rerenderGoal(); return; }
  if (t.id === 'goalsave') {
    const el = document.getElementById('goalval');
    const v = +(el && el.value) || 0;
    if (!(v > 0)) { toast('اكتب رقم الهدف', true); return; }
    GOAL = { month: goalMonth(), type: GOALT, amount: v };
    GOALEDIT = false;
    const r = await rpc('admin_set_setting', { p_pin: PIN, p_key: 'month_goal', p_value: JSON.stringify(GOAL) }).catch(() => null);
    toast(r && r.ok ? 'اتحفظ الهدف ✅' : 'مش عارف أحفظ — جرّب تاني', !(r && r.ok));
    rerenderGoal();
  }
});
function renderProfit() {
  const box = $('#profit'); const per = PF.per;
  if (per === 'mreport') { renderMonthReport(); return; }
  const [from, to] = periodRange(per);
  const done = sumRange(from, to, ['delivered']);
  const pend = sumRange(from, to, ['new', 'confirmed', 'shipping']);
  const days = (new Date(to + 'T12:00:00Z') - new Date(from + 'T12:00:00Z')) / 864e5 + 1;
  const pf = addDays(from, -days), pt = addDays(from, -1);
  const prev = sumRange(pf, pt, ['delivered']);
  const expD = expSum(from, to); const net = done.profit - expD; const prevNet = prev.profit - expSum(pf, pt);
  const margin = done.sales > 0 ? net / done.sales * 100 : 0;
  const missingProducts = (rows || []).filter(p => PF.costs[String(p.id)] === undefined);
  let cls = 'none', vt = 'لسه مفيش طلبات اتسلّمت في الفترة دي', vs = 'أول ما تسلّم طلب هيظهر مكسبه هنا';
  if (done.n) {
    if (net <= 0) { cls = 'bad'; vt = 'خسران ❌ راجع الأسعار والتكلفة'; }
    else if (margin < 15) { cls = 'warn'; vt = 'مكسبك قليل ⚠️ فكّر ترفّع الأسعار شوية'; }
    else { cls = 'good'; vt = 'شغلك ماشي صح ✅ كمّل'; }
    vs = done.n + ' طلب اتسلّم · نسبة المكسب ' + Math.round(margin) + '%';
  }
  const cmpTxt = per === 'today' || per === 'yday' ? 'إمبارح' : 'الفترة اللي قبلها';
  const cmp = prev.n || done.n ? (net >= prevNet ? '▲ أحسن من ' : '▼ أقل من ') + cmpTxt + ' (' + egp(prevNet) + ')' : '';
  const today = cairoDay(new Date()); const bars = [];
  let mx = 1; for (let i = 6; i >= 0; i--) { const k = addDays(today, -i); const s = sumRange(k, k, ['delivered']); const sp = s.profit - expSum(k, k); bars.push([k, sp]); mx = Math.max(mx, Math.abs(sp)); }
  const dn = k => new Date(k + 'T12:00:00Z').toLocaleDateString('ar-EG', { weekday: 'short', timeZone: 'UTC' });
  const matSpent = (PF.mats || []).filter(m => m.kind === 'buy' && String(m.day) >= from && String(m.day) <= to).reduce((s, m) => s + +m.price, 0);
  const top = Object.entries(done.prod).sort((x, y) => y[1] - x[1]).slice(0, 3);
  const chips = [['today', 'النهاردة'], ['yday', 'إمبارح'], ['week', 'آخر ٧ أيام'], ['month', 'الشهر ده'], ['mreport', '📊 تقرير الشهر']].map(f => `<button type="button" class="ochip ${per === f[0] ? 'on' : ''}" data-pf="${f[0]}">${f[1]}</button>`).join('');
  box.innerHTML = `<div class="pchips">${chips}</div>${monthCmpHtml()}${goalCard()}
  <button class="abtn sec" type="button" data-go="forecast" style="margin:0 0 12px">🔮 توقع الأسبوع الجاي</button>
  <div class="pv ${cls}"><div class="vt">${vt}</div><div class="vp">${egp(net)}</div><div class="vs">${vs}</div>${cmp ? `<div class="vs" style="margin-top:6px">${cmp}</div>` : ''}</div>
  ${missingProducts.length ? `<div class="pwarn">⚠️ ناقص تكلفة ${missingProducts.length} منتج، فالمكسب مش دقيق. اكتب سعر الشراء لكل منتج من القسم اللي تحت.</div>` : ''}
  ${matSpent ? `<div class="pwarn" style="background:#eef3fa;border-color:#c9d6e8;color:#0b2a4a">📦 اشتريت خامات في الفترة دي بـ ${egp(matSpent)}. المبلغ ده مش متخصوم من المكسب فوق عشان التكلفة متتحسبش مرتين. لو سعر شراء المنتج مش شامل الأكياس والعبوات، ضيفها على تكلفة المنتج.</div>` : ''}
  <div class="pgrid">
    <div class="pst"><span>المبيعات</span><b>${egp(done.sales)}</b></div>
    <div class="pst"><span>تكلفة البضاعة</span><b>${egp(done.cost)}</b></div>
    <div class="pst"><span>مكسب قبل المصروفات</span><b>${egp(done.profit)}</b></div>
    <div class="pst"><span>المصروفات (إيجار ومرتبات...)</span><b>${egp(expD)}</b></div>
    <div class="pst"><span>قطع اتباعت</span><b>${done.qty}</b></div>
    <div class="pst"><span>لسه ماتسلمتش</span><b>${pend.n} طلب</b><span>مكسب متوقع ${egp(pend.profit)}</span></div>
  </div>
  <div class="hint2" style="margin:0 4px 12px">🚚 خدمة التوصيل بتاعة شركة التوصيل — مش دخل ولا مصروف عليك، فمش محسوبة في المكسب. الأرباح هنا من المنتجات بس.</div>
  <div class="pcard"><b style="font-size:14px;color:#0b2a4a">مكسب آخر ٧ أيام</b>
    <div class="pbars">${bars.map(b => `<div class="pbar"><em>${b[1] ? Math.round(b[1]) : ''}</em><i class="${b[1] < 0 ? 'neg' : ''}" style="height:${Math.max(2, Math.abs(b[1]) / mx * 90)}%"></i><span>${dn(b[0])}</span></div>`).join('')}</div></div>
  ${top.length ? `<div class="pcard"><b style="font-size:14px;color:#0b2a4a">الأكتر مبيعًا في الفترة</b>${top.map((t, i) => `<div class="crow"><div class="cn">${i + 1}. ${esc(t[0])}</div><b>${t[1]} قطعة</b></div>`).join('')}</div>` : ''}
  <div class="pcard"><b style="font-size:15px;color:#0b2a4a">سعر الشراء (التكلفة) لكل منتج</b>
    <div class="hint2" style="margin:4px 0 8px">اكتب كام بتشتري القطعة. بيتحفظ لوحده. الحسابات بتتحسب على التكلفة الحالية.</div>
    ${(rows || []).map(p => { const c = PF.costs[String(p.id)]; return `<div class="crow"><div class="cn">${esc(p.name)}<small>سعر البيع ${+p.price} ج.م</small></div><input type="number" inputmode="decimal" min="0" class="cin ${c === undefined ? 'miss' : ''}" data-cid="${p.id}" value="${c === undefined ? '' : +c}" placeholder="التكلفة"></div>`; }).join('')}
  </div>` + calcHtml() + daySummaryHtml();
}
document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('[data-pf]'); if (c) { PF.per = c.dataset.pf; renderProfit(); } });
document.addEventListener('change', async e => {
  const el = e.target; if (!el.classList || !el.classList.contains('cin')) return;
  const id = el.dataset.cid; const v = el.value === '' ? null : +el.value;
  if (v === null || isNaN(v) || v < 0) return;
  el.classList.remove('miss', 'ok');
  const r = id === 'delivery' ? await rpc('admin_set_delivery_cost', { p_pin: PIN, p_cost: v }).catch(() => null) : await rpc('admin_set_cost', { p_pin: PIN, p_id: +id, p_cost: v }).catch(() => null);
  if (r && r.ok && r.data === true) { if (id === 'delivery') PF.dcost = v; else PF.costs[id] = v; el.classList.add('ok'); clearTimeout(PF.t); PF.t = setTimeout(() => { const keep = window.scrollY; renderProfit(); window.scrollTo(0, keep); }, 1200); }
  else { el.style.borderColor = '#d93025'; }
});

async function adminFcm() {
  try {
    if (!window.AndroidFCM || !PIN) return;
    const t = AndroidFCM.token(); if (!t) return;
    await fetch(SUPA_URL + '/rest/v1/rpc/admin_save_fcm', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_pin: PIN, p_fcm: t }) });
  } catch (e) {}
}
async function enter() {
  const p = $('#pin').value.trim();
  $('#pinmsg').className = 'msg'; $('#pinmsg').textContent = '...';
  if (!p) { $('#pinmsg').textContent = 'اكتب الرقم السري'; return; }
  let ok = false;
  try { ok = await checkPin(p); } catch (e) { ok = false; }
  if (ok !== true) { $('#pinmsg').className = 'msg err'; $('#pinmsg').textContent = (ok === false ? 'الرقم غلط — جرّب تاني' : 'مش قادر أتأكد من الرقم — راجع النت وجرّب تاني'); return; }
  PIN = p; try { localStorage.setItem('adminpin', p); } catch (e) {} nat.set(p);
  $('#pinbox').hidden = true; $('#panel').hidden = false; enterPanel();
  load(); loadOrders(); adminFcm(); setTimeout(adminFcm, 4000);
}

const P_LITE = 'id,sort,name,detail,price,cat,opts,offer,old_price,offer_until,stock,intro';
let CACHE_P = null;
function cacheProd() {
  if (!CACHE_P) CACHE_P = (async () => {
    const c = await DB.get('prod');
    if (c && Array.isArray(c.rows) && c.rows.length) {
      if (!rows.length) { rows = c.rows; renderList(); }
      Object.assign(THUMB, c.thumbs || {});
      paintThumbs();
    }
  })().catch(() => {});
  return CACHE_P;
}
async function load() {
  // ١) ارسم من الكاش المحلي على طول (من غير نت)
  await cacheProd();
  // ٢) هات قائمة المنتجات الخفيفة (من غير صور) وحدّث
  const r = await api('/rest/v1/products?select=' + P_LITE + '&order=sort.asc').catch(() => null);
  if (!r || !r.ok) { if (!rows.length) $('#list').innerHTML = '<div class="pcard msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  const nr = await r.json().catch(() => null);
  if (Array.isArray(nr) && nr.length) {
    rows = nr;
    renderList(); paintThumbs(); saveProdCache();
    fillThumbs(onProductsTab() ? null : orderThumbIds());
  }
}
let STK = {};
async function loadStock() {
  const r = await rpc('admin_get_stock', { p_pin: PIN }).catch(() => null);
  if (r && r.ok && r.data && typeof r.data === 'object') STK = r.data;
  const c = await rpc('admin_get_costs', { p_pin: PIN }).catch(() => null);
  if (c && c.ok && c.data) { PF.costs = c.data.costs || {}; PF.dcost = +c.data.delivery_cost || 0; }
  if ($('#list')) renderList();
  deadOrders().then(deadPaint);
}
/* تنبيه الأسعار: أقل من التكلفة أو قريب منها أو من غير تكلفة */
function paintPriceWarn() {
  const box = $('#pricewarn'); if (!box) return;
  const costs = PF.costs || {};
  const below = [], near = [], zero = [], noCost = [];
  (rows || []).forEach(p => {
    const c = costs[String(p.id)], pr = +p.price || 0;
    if (c === undefined || c === null || c === '') { noCost.push(p); return; }
    if (!(pr > 0)) { zero.push(p); return; }
    if (pr < +c) below.push(p);
    else if ((pr - +c) / pr < 0.15) near.push(p);
  });
  if (!below.length && !near.length && !zero.length && !noCost.length) { box.innerHTML = ''; return; }
  const row = (p, txt) => `<button class="pli" type="button" data-open="${p.id}"><span class="pn">${esc(p.name)}<small>${txt}</small></span><i>‹</i></button>`;
  box.innerHTML = `<div class="pwarn" style="background:#fdecea;border-color:#f3b9b4;color:#8a1c14">
    <b>⚠️ راجع أسعار المنتجات</b>
    ${below.length ? `<div style="margin:8px 0 4px;font-weight:700">سعر أقل من التكلفة (${below.length})</div>` + below.map(p => row(p, 'سعر ' + (+p.price) + ' ج.م · تكلفة ' + PF.costs[String(p.id)] + ' · بتخسر ' + Math.round(((+(PF.costs[String(p.id)])) - (+p.price)) * 100) / 100 + ' في القطعة')).join('') : ''}
    ${near.length ? `<div style="margin:8px 0 4px;font-weight:700">مكسب قليل، أقل من 15% (${near.length})</div>` + near.map(p => row(p, 'سعر ' + (+p.price) + ' ج.م · تكلفة ' + PF.costs[String(p.id)] + ' · مكسب ' + Math.round(((+p.price) - (+PF.costs[String(p.id)])) * 100) / 100)).join('') : ''}
    ${zero.length ? `<div style="margin:8px 0 4px;font-weight:700">سعره صفر (${zero.length})</div>` + zero.map(p => row(p, 'السعر صفر — لازم تحط سعر')).join('') : ''}
    ${noCost.length ? `<div style="margin:8px 0 4px;font-weight:700">من غير تكلفة مسجلة (${noCost.length})</div><div class="hint2" style="color:#8a1c14">${noCost.slice(0, 8).map(p => esc(p.name)).join('، ')}${noCost.length > 8 ? ' وكمان' : ''}</div><button class="abtn sec" type="button" data-go="profit" style="margin-top:8px">اكتب تكلفة المنتجات</button>` : ''}
  </div>`;
}
const stkOf = id => (STK[String(id)] === undefined ? null : +STK[String(id)]);
function lowCount() { return (rows || []).filter(p => { const s = stkOf(p.id); return s !== null && s < 3; }).length; }
function renderList() {
  if (ORD) return renderOrd();
  try { paintPriceWarn(); } catch (e) {}
  const q = ($('#psearch').value || '').trim().toLowerCase();
  const list = rows.filter(p => !q || (p.name || '').toLowerCase().includes(q));
  $('#pcount').textContent = list.length + ' منتج';
  const lc = lowCount(); const nb = $('#nblow'); if (nb) { nb.hidden = !lc; nb.textContent = lc; }
  const lw = $('#lowwarn'); if (lw) { lw.hidden = !lc; lw.textContent = '⚠️ ' + lc + ' منتج المخزون بتاعه أقل من ٣ قطع: ' + (rows || []).filter(p => { const s = stkOf(p.id); return s !== null && s < 3; }).map(p => p.name).join('، '); }
  const rowHtml = p => { const sk = stkOf(p.id); const low = sk !== null && sk < 3; return `<button class="pli ${low ? 'low' : ''}" type="button" data-open="${p.id}"><img data-tid="${p.id}" src="${esc(THUMB[String(p.id)] || 'logo.jpg')}" alt=""><span class="pn">${esc(p.name)}${p.offer ? '<em class="offchip">🔥 عرض</em>' : ''}${p.detail ? `<small>${esc(p.detail)}</small>` : ''}<small class="stk ${low ? 'lowt' : ''}">${sk === null ? 'المخزون: مش مسجل' : (low ? '⚠️ ' : '') + 'المخزون: ' + sk + ' قطعة'}</small></span><b>${+p.price || 0} <em>ج</em></b><i>‹</i></button>`; };
  $('#list').innerHTML = list.length ? grouped(list).map(g => '<div class="grph">' + g.label + '<small>' + g.items.length + '</small></div>' + g.items.map(rowHtml).join('')).join('') : '<div class="pempty">مفيش منتج بالاسم ده</div>';
}

let ORD = false;
function renderOrd() {
  $('#pcount').textContent = 'اسحب المنتج من ⠿ وحدده في مكانه — الترتيب بيتحفظ لوحده';
  const groups = grouped(rows);
  $('#list').innerHTML = groups.map(g => '<div class="ordgrp" data-cat="' + wesc(g.cat) + '">'
    + '<div class="ordgh">' + g.label + '<small>' + g.items.length + ' منتج</small></div>'
    + g.items.map((p, i) => '<div class="pli rord" data-rid="' + p.id + '"><span class="rdrag" role="button" aria-label="اسحب">⠿</span><em class="no">' + (i + 1) + '</em><img data-tid="' + p.id + '" src="' + esc(THUMB[String(p.id)] || 'logo.jpg') + '" alt=""><span class="pn">' + esc(p.name) + (p.detail ? '<small>' + esc(p.detail) + '</small>' : '') + '</span>'
      + '<select class="mcat" data-mcat="' + p.id + '" aria-label="نقل للقسم">' + CAT_ORDER.map(k => '<option value="' + wesc(k) + '"' + (catOf(p) === k ? ' selected' : '') + '>' + catLabel(k) + '</option>').join('') + '</select></div>').join('')
    + (g.items.length ? '' : '<div class="ordempty">انقل منتجات هنا من خانة القسم في المنتج أو بالسحب</div>')
    + '</div>').join('') || '<div class="pempty">مفيش أقسام</div>';
}
async function saveOrder() {
  const r = await rpc('admin_set_order', { p_pin: PIN, p_ids: rows.map(p => p.id) }).catch(() => null);
  const m = $('#ordmsg'); if (m) { m.textContent = (r && r.ok) ? '✓ اتحفظ' : 'فشل الحفظ، جرّب تاني'; m.style.color = (r && r.ok) ? '#1a7f37' : '#b3261e'; }
  if (!(r && r.ok)) load();
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#ordbtn');
  if (t) { ORD = !ORD; t.textContent = ORD ? '✓ تم' : 'رتّب'; const ps = $('#psearch'); if (ps) { ps.hidden = ORD; ps.value = ''; } const ab = $('#addnew'); if (ab) ab.hidden = ORD; const m = $('#ordmsg'); if (m) m.textContent = ''; renderList(); return; }
});
function openEdit(id) {
  const p = rows.find(x => x.id === id); if (!p) return;
  let o = $('#pedit');
  if (!o) { o = document.createElement('div'); o.id = 'pedit'; document.body.appendChild(o); }
  o.innerHTML = `<div class="phead"><button type="button" id="pclose">‹ رجوع للمنتجات</button></div>` + card(p);
  o.hidden = false; o.scrollTop = 0; document.body.style.overflow = 'hidden';
  fullImg(id).then(u => { const im = o.querySelector('.prow img'); if (u && im) im.src = u; }).catch(() => {});
}
function closeEdit() { const o = $('#pedit'); if (o) o.hidden = true; document.body.style.overflow = ''; renderList(); }
(function () { if (document.getElementById('sz-css')) return; const st = document.createElement('style'); st.id = 'sz-css';
  st.textContent = '.szbox{display:flex;flex-direction:column;gap:8px;margin:4px 0 8px}'
    + '.szrow{display:flex;gap:8px;align-items:center}'
    + '.szrow .sz-n{flex:1 1 auto;min-width:0;margin-top:0 !important}'
    + '.szrow .sz-p{flex:0 0 96px;width:96px !important;margin-top:0 !important}'
    + '.szx{flex:0 0 auto;width:42px;height:42px;border-radius:12px;border:1.5px solid #e3c9c9;background:#fff5f5;color:#b3261e;font-size:17px;cursor:pointer;line-height:1}'
    + '.addsz{width:100%;padding:11px;border-radius:14px;border:1.5px dashed #c9a227;background:#fffaf0;color:#0b2a4a;font-family:inherit;font-weight:800;font-size:14px;cursor:pointer;margin-bottom:6px}';
  document.head.appendChild(st); })();
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-open]'); if (b) openEdit(+b.dataset.open);
  if (e.target.closest && e.target.closest('#pclose')) closeEdit();
  const szAdd = e.target.closest && e.target.closest('[data-szadd]');
  if (szAdd) {
    const box = szAdd.parentNode.querySelector('.szbox'); if (!box) return;
    const d = document.createElement('div'); d.className = 'szrow';
    d.innerHTML = '<input type="text" class="sz-n" placeholder="الحجم، مثال: ١ لتر"><input type="number" class="sz-p" min="0" step="1" placeholder="السعر"><button type="button" class="szx" data-szdel="1" aria-label="حذف الحجم">🗑</button>';
    box.appendChild(d); const f = d.querySelector('.sz-n'); if (f) f.focus(); return;
  }
  const szDel = e.target.closest && e.target.closest('[data-szdel]');
  if (szDel) { const row = szDel.closest('.szrow'); if (row) row.remove(); return; }
});

function card(p) {
  const desc = [(p.intro || '').trim()].concat(Array.isArray(p.pts) ? p.pts.map(s => '✓ ' + s) : []).filter(Boolean).join('\n');
  const vurl = (p.opts && typeof p.opts.video === 'string') ? p.opts.video : (p.video || '');
  return `<div class="pcard" data-id="${p.id}" data-vid="${esc(vurl)}">
  <div class="prow">
    <img src="${esc(THUMB[String(p.id)] || 'logo.jpg')}" alt="">
    <div class="pbody">
      <button class="photobtn" type="button" data-act="img">📷 تغيير الصورة</button>
      <button class="photobtn" type="button" data-act="story" style="background:#0b2a4a;color:#fff;border-color:#0b2a4a">📸 صورة ستوري ٩:١٦</button>
      <button class="photobtn" type="button" data-act="post" style="background:#071b31;color:#f5c945;border-color:#f5c945">صورة بوست للفيسبوك ١٠٨٠×١٣٥٠</button>
      <span class="hint2 imgstat"></span>
      <input type="file" class="f-img" accept="image/*" hidden>
    </div>
  </div>
  <div class="vidrow">
    ${vurl ? `<video class="pv" src="${esc(vurl)}" muted playsinline preload="metadata" controls></video>` : ''}
    <div class="vrow2">
      <button class="photobtn" type="button" data-act="vid">🎬 ${vurl ? 'تغيير فيديو المنتج' : 'ارفع فيديو للمنتج (اختياري)'}</button>
      ${vurl ? '<button class="photobtn vrm" type="button" data-act="vidrm">🗑 شيل الفيديو</button>' : ''}
    </div>
    <span class="hint2 vidstat">${vurl ? '✅ المنتج ده عليه فيديو — العميل هيشوف الفيديو بدل الصورة' : 'لو رفعت فيديو، العميل يشوفه بدل الصورة. من غير فيديو، المنتج يفضل بصورته.'}</span>
    <input type="file" class="f-vid" accept="video/*" hidden>
  </div>
  <label class="lbl">الاسم</label>
  <input type="text" class="f-name" value="${esc(p.name)}">
  <label class="lbl">السعر (ج.م)</label>
  <input type="number" class="f-price" min="0" step="1" value="${+p.price || 0}">
  <label class="lbl">عرض على المنتج</label>
  <div class="offrow"><label class="offsw"><input type="checkbox" class="f-off"${p.offer ? ' checked' : ''}><span>شغّل العرض — يظهر وميض حوالين المنتج وشارة «عرض»</span></label></div>
  <label class="lbl">السعر قبل الخصم (ج.م) — اختياري</label>
  <input type="number" class="f-old" min="0" step="1" value="${p.old_price ? +p.old_price : ''}" placeholder="مثال: 120">
  <div class="hint2" style="margin-top:4px">لو كتبت السعر القديم، العميل هيشوفه مشطوب جنب السعر الحالي.</div>
  <label class="lbl">العرض ينتهي امتى؟ (اختياري)</label>
  <input type="datetime-local" class="f-until" value="${p.offer_until ? new Date(p.offer_until).toISOString().slice(0,16) : ''}">
  <div class="hint2" style="margin-top:4px">لو سيبتها فاضية العرض يفضل مفتوح. لو حددت وقت، العميل يشوف عدّاد تنازلي، ولما يخلص السعر يرجع تلقائي والشارة تختفي.</div>
  <label class="lbl">القسم</label>
  <select class="f-cat"><option value="منظفات"${(p.cat || 'منظفات') === 'منظفات' ? ' selected' : ''}>🧴 منظفات</option><option value="عطور"${p.cat === 'عطور' ? ' selected' : ''}>🪔 عطور وبخور</option><option value="شخصية"${p.cat === 'شخصية' ? ' selected' : ''}>🧼 العناية الشخصية</option></select>
  <label class="lbl">تفاصيل قصيرة (مثال: 4 لتر) — اختياري</label>
  <input type="text" class="f-detail" value="${esc(p.detail || '')}">
  <label class="lbl">المخزون (عدد القطع الموجودة) — بيظهرلك إنت بس</label>
  <input type="number" inputmode="numeric" min="0" step="1" class="f-stock" data-sid="${p.id}" value="${stkOf(p.id) === null ? '' : stkOf(p.id)}" placeholder="اكتب العدد اللي معاك">
  <label class="lbl">الأحجام (اختياري) — لو المنتج ليه أكتر من حجم، وكل حجم بسعر</label>
  <div class="szbox">${(p.opts && Array.isArray(p.opts.sizes) ? p.opts.sizes : []).map(z => `<div class="szrow"><input type="text" class="sz-n" placeholder="الحجم، مثال: ٥٠٠ جم" value="${esc((z && z.name) || '')}"><input type="number" class="sz-p" min="0" step="1" placeholder="السعر" value="${+(z && z.price) || 0}"><button type="button" class="szx" data-szdel="1" aria-label="حذف الحجم">🗑</button></div>`).join('')}</div>
  <button type="button" class="addsz" data-szadd="1">+ أضف حجم</button>
  <div class="hint2" style="margin-top:4px">لو ضفت أحجام، العميل يختار الحجم من صفحة المنتج والسعر يتغير لوحده.</div>
  <label class="lbl">الاختيارات (اختياري) — لو المنتج ليه أكتر من ريحة أو لون</label>
  <input type="text" class="f-otitle" placeholder="اسم الاختيار، مثال: الريحة" value="${esc((p.opts && p.opts.title) || '')}">
  <textarea class="f-ochoices" rows="4" placeholder="اكتب كل اختيار في سطر لوحده">${esc((p.opts && Array.isArray(p.opts.choices) ? p.opts.choices : []).join('\n'))}</textarea>
  <label class="lbl">وصف المنتج</label>
  <textarea class="f-intro" rows="7" placeholder="اكتب وصف المنتج هنا. كل سطر هيظهر لوحده للعميل، وابدأ السطر بعلامة ✓ لو عايزه نقطة.">${esc(desc)}</textarea>
  <button class="abtn" type="button" data-act="save">حفظ التعديلات</button>
  <button class="abtn danger" type="button" data-act="del">حذف المنتج</button>
  <div class="msg"></div>
</div>`;
}

let TOKEN = '';
try { TOKEN = localStorage.getItem('admintok') || ''; } catch (e) { TOKEN = ''; }
function saveSession(j) {
  if (!j || !j.access_token) return false;
  TOKEN = j.access_token;
  try { localStorage.setItem('admintok', TOKEN); if (j.refresh_token) localStorage.setItem('adminrt', j.refresh_token); } catch (e) {}
  return true;
}
function clearSession() {
  TOKEN = '';
  try { localStorage.removeItem('admintok'); localStorage.removeItem('adminrt'); } catch (e) {}
}
async function authSignIn(email, pass) {
  const r = await fetch(SUPA_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: SUPA_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email, password: pass })
  });
  if (!r.ok) return false;
  let j = null; try { j = await r.json(); } catch (e) {}
  return saveSession(j);
}
async function authRefresh() {
  let rt = '';
  try { rt = localStorage.getItem('adminrt') || ''; } catch (e) {}
  if (!rt) return false;
  const r = await fetch(SUPA_URL + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', headers: { apikey: SUPA_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: rt })
  });
  if (!r.ok) { clearSession(); return false; }
  let j = null; try { j = await r.json(); } catch (e) {}
  return saveSession(j);
}
async function rpc(name, payload) {
  const tok = TOKEN || SUPA_ANON;
  const body = Object.assign({}, payload || {});
  if (TOKEN && Object.prototype.hasOwnProperty.call(body, 'p_pin')) body.p_pin = TOKEN;
  const r = await fetch(SUPA_URL + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  let data = null;
  try { data = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, data };
}

async function saveCard(el) {
  const id = +el.dataset.id;
  const msg = el.querySelector('.msg');
  const body = {
    p_name: el.querySelector('.f-name').value.trim(),
    p_price: +el.querySelector('.f-price').value || 0,
    p_detail: el.querySelector('.f-detail').value.trim(),
    p_intro: el.querySelector('.f-intro').value.trim(),
    p_pts: []
  };
  if (!body.p_name) { msg.className = 'msg err'; msg.textContent = 'الاسم مطلوب'; return; }
  msg.className = 'msg'; msg.textContent = 'بيحفظ...';
  const catv = el.querySelector('.f-cat') ? el.querySelector('.f-cat').value : 'منظفات';
  const r = await rpc('admin_update_product', Object.assign({ p_pin: PIN, p_id: id }, body)).catch(() => null);
  const oc = [...new Set((el.querySelector('.f-ochoices').value || '').split('\n').map(s => s.replace(/~/g, '').trim()).filter(Boolean))];
  const ot = (el.querySelector('.f-otitle').value || '').trim() || 'الاختيار';
  const szRows = [...el.querySelectorAll('.szrow')].map(r => ({ name: (r.querySelector('.sz-n').value || '').replace(/[~#]/g, '').trim(), price: +r.querySelector('.sz-p').value || 0 })).filter(z => z.name && z.price > 0);
  const curOpts = ((rows.find(x => x.id === id) || {}).opts) || {};
  const curVid = el.dataset.vid || curOpts.video || '';
  const curPoster = curOpts.poster || '';
  const optsv = (oc.length || szRows.length || curVid) ? Object.assign({}, oc.length ? { title: ot, choices: oc } : {}, szRows.length ? { sizes: szRows } : {}, curVid ? { video: curVid } : {}, (curVid && curPoster) ? { poster: curPoster } : {}) : null;
  await rpc('admin_set_opts', { p_pin: PIN, p_id: id, p_opts: optsv }).catch(() => null);
  const rc = await rpc('admin_set_cat', { p_pin: PIN, p_id: id, p_cat: catv }).catch(() => null);
  const offel = el.querySelector('.f-off'), oldel = el.querySelector('.f-old');
  const offv = !!(offel && offel.checked), oldv = (oldel && +oldel.value) || 0;
  const unel = el.querySelector('.f-until');
  const untilv = (unel && unel.value) ? new Date(unel.value).toISOString() : null;
  await rpc('admin_set_offer', { p_pin: PIN, p_id: id, p_offer: offv, p_old: oldv, p_until: untilv }).catch(() => null);
  const changed = r && r.ok && Array.isArray(r.data) ? r.data.length : 0;
  if (changed > 0) {
    const row = rows.find(x => x.id === id);
    if (row) Object.assign(row, { opts: optsv, cat: catv, name: body.p_name, price: body.p_price, detail: body.p_detail, intro: body.p_intro, pts: [], offer: offv, old_price: oldv || null });
    msg.className = 'msg ok'; msg.textContent = 'اتحفظ — ظهر في المتجر فورًا';
  } else { msg.className = 'msg err'; msg.textContent = 'فشل الحفظ — اتأكد من الرقم السري'; }
  saveProdCache();
}

function wrapTxt(c, txt, x, y, maxW, lh, maxLines) {
  const words = String(txt || '').split(/\s+/).filter(Boolean); let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y + n * lh); n++; line = w; if (n >= maxLines) { line = ''; break; } }
    else line = t;
  }
  if (line && n < maxLines) { c.fillText(line, x, y + n * lh); n++; }
  return n;
}
async function makeStory(el) {
  const nm = (el.querySelector('.f-name').value || '').trim();
  const pr = +el.querySelector('.f-price').value || 0;
  const dt = (el.querySelector('.f-detail').value || '').trim();
  const it = (el.querySelector('.f-intro').value || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3);
  const imgEl = el.querySelector('.prow img');
  const src = (await fullImg(el.dataset.id).catch(() => '')) || (imgEl ? imgEl.getAttribute('src') : '');
  const btn = el.querySelector('[data-act="story"]');
  const old = btn ? btn.textContent : '';
  if (btn) { btn.textContent = 'بيتجهّز...'; btn.disabled = true; }
  try {
    const W = 1080, H = 1920;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b141a'); g.addColorStop(1, '#071b31');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.textAlign = 'center';
    c.fillStyle = '#f5c945'; c.font = '700 40px system-ui, sans-serif';
    c.fillText('منظفات القبطان', W / 2, 110);
    c.fillStyle = 'rgba(245,201,69,.35)'; c.fillRect(W / 2 - 90, 132, 180, 3);
    const boxY = 200, boxH = 820, boxW = 900, boxX = (W - boxW) / 2;
    c.fillStyle = '#0f2233'; c.beginPath();
    const r = 40; c.moveTo(boxX + r, boxY); c.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxH, r); c.arcTo(boxX + boxW, boxY + boxH, boxX, boxY + boxH, r); c.arcTo(boxX, boxY + boxH, boxX, boxY, r); c.arcTo(boxX, boxY, boxX + boxW, boxY, r); c.closePath(); c.fill();
    if (src) {
      const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src;
      await new Promise(res => { im.onload = res; im.onerror = res; setTimeout(res, 6000); });
      if (im.naturalWidth) {
        const k = Math.min((boxW - 60) / im.naturalWidth, (boxH - 60) / im.naturalHeight);
        const iw = im.naturalWidth * k, ih = im.naturalHeight * k;
        c.drawImage(im, boxX + (boxW - iw) / 2, boxY + (boxH - ih) / 2, iw, ih);
      }
    }
    c.fillStyle = '#fff'; c.font = '700 62px system-ui, sans-serif';
    const nl = wrapTxt(c, nm, W / 2, 1140, 900, 76, 3);
    let y = 1140 + (nl - 1) * 76;
    if (dt) { y += 74; c.fillStyle = '#9fb3c8'; c.font = '600 40px system-ui, sans-serif'; c.fillText(dt, W / 2, y); }
    if (pr > 0) { y += 130; c.fillStyle = '#f5c945'; c.font = '800 104px system-ui, sans-serif'; c.fillText(String(pr), W / 2 - 46, y); c.font = '700 46px system-ui, sans-serif'; c.fillText('ج.م', W / 2 + 118, y - 6); }
    if (it.length) {
      c.fillStyle = '#dfe7ee'; c.font = '500 34px system-ui, sans-serif';
      let yy = y + 90;
      for (const ln of it.slice(0, 2)) { yy += 52; wrapTxt(c, ln.replace(/^[✓•]\s*/, ''), W / 2, yy, 880, 44, 2); }
    }
    c.fillStyle = '#f5c945'; c.font = '800 40px system-ui, sans-serif';
    c.fillText('اطلب من تطبيق منظفات القبطان', W / 2, 1790);
    c.fillStyle = '#8fa3b6'; c.font = '500 32px system-ui, sans-serif';
    c.fillText('توصيل داخل الفيوم', W / 2, 1846);
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('no blob');
    const file = new File([blob], 'story-' + (nm || 'product') + '.png', { type: 'image/png' });
    let shared = false;
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nm }); shared = true; } } catch (e) { if (e && e.name === 'AbortError') shared = true; }
    if (!shared) {
      const u = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 20000);
      toast('الصورة اتحفظت في التنزيلات ✓');
    }
  } catch (e) {
    toast('مش قادر أجهّز الصورة: ' + ((e && e.message) || ''), true);
  } finally {
    if (btn) { btn.textContent = old; btn.disabled = false; }
  }
}
/* ===== مولّد صورة بوست للفيسبوك (١٠٨٠×١٣٥٠) ===== */
function pstRR(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function pstImg(src) { if (!src) return Promise.resolve(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; return new Promise(res => { im.onload = () => res(im.naturalWidth ? im : null); im.onerror = () => res(null); setTimeout(() => res(im.naturalWidth ? im : null), 6000); }); }
async function drawPostImg(o) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
  const F = (w, s) => w + ' ' + s + 'px Cairo, "Segoe UI", system-ui, sans-serif';
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a2138'); g.addColorStop(.55, '#081a2e'); g.addColorStop(1, '#060f1c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let rg = c.createRadialGradient(W - 40, 0, 0, W - 40, 0, 620); rg.addColorStop(0, 'rgba(245,201,69,.20)'); rg.addColorStop(1, 'rgba(245,201,69,0)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  rg = c.createRadialGradient(60, H, 0, 60, H, 520); rg.addColorStop(0, 'rgba(245,201,69,.12)'); rg.addColorStop(1, 'rgba(245,201,69,0)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  const lg = await pstImg(o.logo || 'logo.jpg');
  const lr = 52, lx = W - 70 - lr * 2, ly = 58;
  c.save(); c.beginPath(); c.arc(lx + lr, ly + lr, lr, 0, 7); c.closePath(); c.fillStyle = '#fff'; c.fill();
  c.lineWidth = 4; c.strokeStyle = '#f5c945'; c.stroke();
  if (lg) { c.beginPath(); c.arc(lx + lr, ly + lr, lr - 3, 0, 7); c.closePath(); c.clip(); c.drawImage(lg, lx + 3, ly + 3, lr * 2 - 6, lr * 2 - 6); }
  c.restore();
  c.textAlign = 'right'; c.fillStyle = '#f5c945'; c.font = F(900, 52);
  c.fillText(o.brand || 'منظفات القبطان', lx - 28, ly + 50);
  c.fillStyle = '#b9c9da'; c.font = F(600, 26);
  c.fillText(o.slogan || 'نظافة .. ثقة .. جودة', lx - 28, ly + 92);
  c.textAlign = 'center'; c.font = F(700, 26);
  const chipT = o.city || 'الفيوم';
  const chipW = c.measureText(chipT).width + 64;
  c.fillStyle = 'rgba(245,201,69,.14)'; pstRR(c, 70, ly + 22, chipW, 52, 26); c.fill();
  c.strokeStyle = 'rgba(245,201,69,.5)'; c.lineWidth = 2; pstRR(c, 70, ly + 22, chipW, 52, 26); c.stroke();
  c.fillStyle = '#f5c945'; c.fillText(chipT, 70 + chipW / 2, ly + 58);
  const bx = 70, by = 195, bw = W - 140, bh = 545;
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 40; c.shadowOffsetY = 18;
  const pg = c.createLinearGradient(0, by, 0, by + bh); pg.addColorStop(0, '#12293f'); pg.addColorStop(1, '#0d1f31');
  c.fillStyle = pg; pstRR(c, bx, by, bw, bh, 44); c.fill(); c.restore();
  c.strokeStyle = 'rgba(245,201,69,.35)'; c.lineWidth = 2; pstRR(c, bx, by, bw, bh, 44); c.stroke();
  const im = await pstImg(o.img);
  if (im) {
    const pad = 54, maxW = bw - pad * 2, maxH = bh - pad * 2;
    const k = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight);
    const iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    c.save(); pstRR(c, bx + 2, by + 2, bw - 4, bh - 4, 42); c.clip();
    c.drawImage(im, bx + (bw - iw) / 2, by + (bh - ih) / 2, iw, ih); c.restore();
  }
  if (o.offer) {
    c.textAlign = 'center'; c.font = F(800, 30);
    const t = 'عرض خاص', tw = c.measureText(t).width + 56;
    c.fillStyle = '#e23b3b'; pstRR(c, bx + bw - tw - 26, by + 26, tw, 56, 28); c.fill();
    c.fillStyle = '#fff'; c.fillText(t, bx + bw - tw / 2 - 26, by + 64);
  }
  const nameY = by + bh + 88;
  c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = F(900, 62);
  const nl = wrapTxt(c, o.name, W / 2, nameY, W - 180, 74, 2);
  let y = nameY + (nl - 1) * 74;
  if (o.detail) { y += 56; c.fillStyle = '#9fb3c8'; c.font = F(600, 36); c.fillText(o.detail, W / 2, y); }
  if (Array.isArray(o.pts) && o.pts.length) {
    c.fillStyle = '#cfdae6'; c.font = F(500, 33);
    for (const t of o.pts.slice(0, 2)) { y += 46; wrapTxt(c, '✓ ' + String(t).replace(/^[✓•]\s*/, ''), W / 2, y, W - 200, 44, 1); }
  }
  if (o.price > 0) {
    const py = 1145, cx = W / 2;
    if (o.old > o.price) {
      const ot = String(o.old);
      c.textAlign = 'center'; c.font = F(600, 44); c.fillStyle = '#93a3b6';
      c.fillText(ot, cx, py - 92);
      const m = c.measureText(ot);
      const ow = (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0) || m.width;
      c.strokeStyle = '#93a3b6'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx - ow / 2 - 4, py - 106); c.lineTo(cx + ow / 2 + 4, py - 106); c.stroke();
    }
    c.textAlign = 'center'; c.fillStyle = '#f5c945'; c.font = F(900, 108);
    c.fillText(String(o.price) + ' ج.م', cx, py);
  }
  const fy = H - 132;
  const fg = c.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, '#f5c945'); fg.addColorStop(1, '#e0ac25');
  c.fillStyle = fg; c.fillRect(0, fy, W, H - fy);
  c.textAlign = 'center'; c.fillStyle = '#071b31'; c.font = F(900, 40);
  c.fillText(o.cta || 'اطلبه دلوقتي من تطبيق منظفات القبطان', W / 2, fy + 58);
  c.font = F(600, 30); c.fillStyle = 'rgba(7,27,49,.85)';
  c.fillText((o.line2 || 'توصيل داخل الفيوم — واتساب') + ' ' + (o.phone || '01028540358'), W / 2, fy + 104);
  return cv;
}
function postText(o) {
  const L = [];
  L.push('🧴 ' + (o.name || ''));
  if (o.detail) L.push(o.detail);
  if (o.offer && o.old) L.push('🔥 عرض: كان ' + o.old + ' ج.م — دلوقتي ' + o.price + ' ج.م');
  else if (o.price) L.push('💰 السعر: ' + o.price + ' ج.م');
  (o.pts || []).forEach(p => L.push('✅ ' + p));
  L.push('');
  L.push('📞 اطلبه من تطبيق منظفات القبطان — توصيل لباب البيت في الفيوم');
  L.push('🔗 https://qobtan.github.io');
  L.push('');
  L.push('#منظفات_القبطان #الفيوم #تنظيف #منظفات');
  return L.join('\n');
}
function copyTxt(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true).catch(() => false);
  try { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return Promise.resolve(ok); } catch (e) { return Promise.resolve(false); }
}
function postModal(url, name, blob, text) {
  let m = document.getElementById('postmod');
  if (m) m.remove();
  m = document.createElement('div');
  m.id = 'postmod';
  m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(6,15,28,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px;gap:12px;overflow:auto';
  m.innerHTML = '<img src="' + url + '" alt="" style="max-width:96vw;max-height:68vh;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.5)">'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:96vw">'
    + '<button type="button" id="postdl" style="background:#f5c945;color:#071b31;border:0;border-radius:14px;padding:14px 22px;font:800 16px inherit;font-family:inherit;cursor:pointer">نزّل الصورة</button>'
    + '<button type="button" id="postsh" style="background:#0b2a4a;color:#fff;border:2px solid #f5c945;border-radius:14px;padding:14px 22px;font:800 16px inherit;font-family:inherit;cursor:pointer">مشاركة</button>'
    + '<button type="button" id="postx" style="background:transparent;color:#c9d6e6;border:1px solid #4a5f75;border-radius:14px;padding:14px 22px;font:700 15px inherit;font-family:inherit;cursor:pointer">إغلاق</button>'
    + '</div>'
    + '<div style="width:96vw;max-width:560px;background:#0d2136;border:1px solid #2b4257;border-radius:16px;padding:12px">'
    + '<div style="color:#f5c945;font-weight:800;font-size:14px;margin-bottom:6px">الكلام الجاهز للبوست — عدّله زي ما تحب</div>'
    + '<textarea id="posttxt" rows="9" style="width:100%;box-sizing:border-box;border-radius:12px;border:1px solid #2b4257;background:#08192a;color:#e8eef5;padding:10px;font:14px/1.7 inherit;font-family:inherit;resize:vertical">' + esc(text || '') + '</textarea>'
    + '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'
    + '<button type="button" id="postcopy" style="flex:1;background:#f5c945;color:#071b31;border:0;border-radius:12px;padding:12px;font:800 15px inherit;font-family:inherit;cursor:pointer">انسخ الكلام</button>'
    + '<button type="button" id="postboth" style="flex:1;background:#0b2a4a;color:#fff;border:2px solid #f5c945;border-radius:12px;padding:12px;font:800 15px inherit;font-family:inherit;cursor:pointer">انسخ وانزل الصورة</button>'
    + '</div>'
    + '<div style="color:#8fa3b6;font-size:12px;margin-top:8px;line-height:1.7">فيسبوك بياخد الصورة لوحدها وقت المشاركة، فانسخ الكلام والصقه في البوست بعد ما تختار الصورة.</div>'
    + '</div>';
  document.body.appendChild(m);
  const close = () => { m.remove(); setTimeout(() => URL.revokeObjectURL(url), 500); };
  const dl = () => {
    const a = document.createElement('a'); a.href = url; a.download = 'post-' + (name || 'product') + '.png';
    document.body.appendChild(a); a.click(); a.remove(); toast('الصورة نزلت في التنزيلات ✓');
  };
  m.querySelector('#postdl').onclick = dl;
  m.querySelector('#postsh').onclick = async () => {
    try {
      const file = new File([blob], 'post-' + (name || 'product') + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: name });
      else dl();
    } catch (e) { if (e && e.name !== 'AbortError') dl(); }
  };
  const txtEl = m.querySelector('#posttxt');
  m.querySelector('#postcopy').onclick = async () => { const ok = await copyTxt(txtEl.value); toast(ok ? 'الكلام اتنسخ ✓ الصقه في البوست' : 'مش قادر أنسخ — حدد الكلام وانسخه بإيدك', !ok); };
  m.querySelector('#postboth').onclick = async () => { const ok = await copyTxt(txtEl.value); if (!ok) { toast('مش قادر أنسخ الكلام', true); return; } dl(); };
  m.querySelector('#postx').onclick = close;
  m.addEventListener('click', e => { if (e.target === m) close(); });
}
async function makePost(el) {
  const nm = (el.querySelector('.f-name').value || '').trim();
  const pr = +el.querySelector('.f-price').value || 0;
  const oldP = +el.querySelector('.f-old').value || 0;
  const dt = (el.querySelector('.f-detail').value || '').trim();
  const off = !!(el.querySelector('.f-off') && el.querySelector('.f-off').checked);
  const pts = (el.querySelector('.f-intro').value || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2);
  const imgEl = el.querySelector('.prow img');
  const src = (await fullImg(el.dataset.id).catch(() => '')) || (imgEl ? imgEl.getAttribute('src') : '');
  const btn = el.querySelector('[data-act="post"]');
  const old = btn ? btn.textContent : '';
  if (btn) { btn.textContent = 'بيتجهّز...'; btn.disabled = true; }
  try {
    const cv = await drawPostImg({ name: nm, price: pr, old: oldP, detail: dt, pts, img: src, offer: off, logo: 'logo.jpg' });
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('no blob');
    postModal(URL.createObjectURL(blob), nm, blob, postText({ name: nm, price: pr, old: oldP, detail: dt, pts, offer: off }));
  } catch (e) {
    toast('مش قادر أجهّز الصورة: ' + ((e && e.message) || ''), true);
  } finally {
    if (btn) { btn.textContent = old; btn.disabled = false; }
  }
}

async function delCard(el) {
  const id = +el.dataset.id;
  const name = el.querySelector('.f-name').value;
  if (!confirm('تمسح "' + name + '" نهائي؟')) return;
  const r = await rpc('admin_delete_product', { p_pin: PIN, p_id: id }).catch(() => null);
  if (r && r.ok && r.data === true) { rows = rows.filter(x => x.id !== id); closeEdit(); }
  else { const msg = el.querySelector('.msg'); msg.className = 'msg err'; msg.textContent = 'فشل الحذف — اتأكد من الرقم السري'; }
}

async function addNew() {
  const maxId = rows.reduce((m, p) => Math.max(m, p.id), 0);
  const maxSort = rows.reduce((m, p) => Math.max(m, p.sort || 0), 0);
  const body = { p_pin: PIN, p_id: maxId + 1, p_sort: maxSort + 10, p_name: 'منتج جديد', p_price: 0, p_detail: '', p_intro: '', p_pts: [], p_img: '' };
  const r = await rpc('admin_add_product', body).catch(() => null);
  if (r && r.ok && Array.isArray(r.data) && r.data.length) { await load(); openEdit(maxId + 1); } else alert('فشل الإضافة — اتأكد من الرقم السري');
}


function shrinkImage(file) {
  return new Promise(resolve => {
    const img = new Image();
    const rd = new FileReader();
    rd.onerror = () => resolve(null);
    rd.onload = () => { img.onload = () => {
      const max = 600;
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(img.src);
      resolve(cv.toDataURL('image/jpeg', 0.82));
    }; img.onerror = () => resolve(null); img.src = rd.result; };
    rd.readAsDataURL(file);
  });
}

async function uploadImg(el, file) {
  const id = +el.dataset.id;
  const stat = el.querySelector('.imgstat');
  stat.className = 'hint2 imgstat'; stat.textContent = 'بيترفع...';
  const url = await shrinkImage(file);
  if (url) { const pi = el.querySelector('.prow img'); if (pi) pi.src = url; }
  if (!url) { stat.textContent = 'الصورة مش مدعومة'; return; }
  const r2 = await rpc('admin_update_product', { p_pin: PIN, p_id: id, p_img: url }).catch(() => null);
  if (r2 && r2.ok && Array.isArray(r2.data) && r2.data.length) {
    stat.textContent = '✅ الصورة اتغيرت واتحفظت';
    const img = el.querySelector('.prow img'); if (img) img.src = url;
    const row = rows.find(x => x.id === id); if (row) row.img = url;
    FULL[id] = url;
    thumbFrom(url, 128).then(t => { if (t) { THUMB[String(id)] = t; paintThumbs(); saveProdCache(); } });
  } else stat.textContent = '❌ فشل حفظ الصورة — جرّب تاني';
}

/* ---------- فيديو المنتج ---------- */
function vidMime() {
  const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (let i = 0; i < c.length; i++) { try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(c[i])) return c[i]; } catch (e) {} }
  return '';
}

function compressVideo(file, onProg) {
  return new Promise(resolve => {
    const mime = vidMime();
    if (!mime || !HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) { resolve({ blob: null, reason: 'unsupported' }); return; }
    const v = document.createElement('video');
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.muted = false;
    const src = URL.createObjectURL(file);
    let done = false;
    const finish = o => { if (done) return; done = true; try { URL.revokeObjectURL(src); } catch (e) {} resolve(o); };
    v.onerror = () => finish({ blob: null, reason: 'decode' });
    v.onloadedmetadata = async () => {
      try {
        const vw = v.videoWidth || 720, vh = v.videoHeight || 1280;
        const W = Math.min(720, vw);
        const H = Math.max(2, Math.round(vh * (W / vw)));
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const cx = cv.getContext('2d');
        const stream = cv.captureStream(30);
        try { if (v.captureStream) v.captureStream().getAudioTracks().forEach(t => stream.addTrack(t)); } catch (e) {}
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1400000, audioBitsPerSecond: 96000 });
        const chunks = [];
        rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
          const type = String(rec.mimeType || mime || '').split(';')[0];
          const blob = new Blob(chunks, { type: type });
          finish(blob.size ? { blob: blob, mime: type } : { blob: null, reason: 'empty' });
        };
        const draw = () => { if (done) return; try { cx.drawImage(v, 0, 0, W, H); } catch (e) {} if (onProg) onProg(Math.min(1, v.currentTime / (v.duration || 1))); if (!v.ended) requestAnimationFrame(draw); };
        v.onended = () => { try { rec.stop(); } catch (e) {} };
        rec.start(1000);
        try { await v.play(); } catch (e) { v.muted = true; try { await v.play(); } catch (e2) { finish({ blob: null, reason: 'play' }); return; } }
        draw();
      } catch (e) { finish({ blob: null, reason: 'record' }); }
    };
    v.src = src;
    setTimeout(() => { if (!done) { try { v.pause(); } catch (e) {} finish({ blob: null, reason: 'timeout' }); } }, 240000);
  });
}

async function vidKind(blob) {
  try {
    const b = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
    let mp4 = false, webm = false, avc = false;
    if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) mp4 = true;
    if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) webm = true;
    for (let i = 0; i + 3 < b.length; i++) { if (b[i] === 0x61 && b[i + 1] === 0x76 && b[i + 2] === 0x63 && b[i + 3] === 0x31) { avc = true; break; } }
    if (webm) return { type: 'video/webm', ext: 'webm', avc: false };
    if (mp4) return { type: 'video/mp4', ext: 'mp4', avc: avc };
  } catch (e) {}
  return { type: '', ext: '', avc: false };
}

function makePoster(file) {
  return new Promise(resolve => {
    const v = document.createElement('video');
    v.muted = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    const src = URL.createObjectURL(file);
    let done = false;
    const fin = o => { if (done) return; done = true; try { URL.revokeObjectURL(src); } catch (e) {} resolve(o); };
    v.onerror = () => fin(null);
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.25, (v.duration || 1) / 4); } catch (e) { fin(null); } };
    v.onseeked = () => {
      try {
        const vw = v.videoWidth || 720, vh = v.videoHeight || 720;
        const W = Math.min(720, vw), H = Math.max(2, Math.round(vh * (W / vw)));
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        c.getContext('2d').drawImage(v, 0, 0, W, H);
        c.toBlob(b => fin(b), 'image/jpeg', 0.82);
      } catch (e) { fin(null); }
    };
    v.src = src;
    setTimeout(() => fin(null), 10000);
  });
}

async function saveVid(id, url, poster) {
  const row = rows.find(x => x.id === id) || {};
  const o = Object.assign({}, (row.opts && typeof row.opts === 'object') ? row.opts : {});
  if (url) o.video = url; else delete o.video;
  if (poster) o.poster = poster; else if (!url) delete o.poster;
  const keep = (Array.isArray(o.choices) && o.choices.length) || (Array.isArray(o.sizes) && o.sizes.length) || o.video || o.poster;
  const optsv = keep ? o : null;
  const r = await rpc('admin_set_opts', { p_pin: PIN, p_id: id, p_opts: optsv }).catch(() => null);
  if (r && r.ok) { if (row) row.opts = optsv; return true; }
  return false;
}

async function uploadVideo(el, file) {
  const id = +el.dataset.id;
  const stat = el.querySelector('.vidstat');
  const MAX = 15 * 1024 * 1024;
  const say = t => { if (stat) { stat.className = 'hint2 vidstat'; stat.textContent = t; } };
  if (!file) return;
  if (!/^video\//.test(file.type || '')) { say('❌ اختار فيديو من معرض الموبايل'); return; }
  say('بنجهّز الفيديو...');
  let blob = null, mime = '';
  try { const r = await compressVideo(file, f => say('بيتضغط... ' + Math.round(f * 100) + '%')); if (r && r.blob) { blob = r.blob; mime = r.mime || ''; } } catch (e) {}
  const origOk = file.size <= 22 * 1024 * 1024;
  const kind = blob ? await vidKind(blob) : { type: '', ext: '', avc: false };
  let out = null, outMime = '';
  if (file.size <= MAX) { out = file; outMime = file.type || 'video/mp4'; }
  else if (blob && blob.size <= MAX && (kind.avc || kind.ext === 'webm')) { out = blob; outMime = kind.type; }
  else if (origOk) { out = file; outMime = file.type || 'video/mp4'; }
  if (!out) { say('❌ الفيديو كبير ومقدرتش أضغطه على الجهاز ده. جرّب فيديو أقصر (لحد ٢٠ ثانية).'); return; }
  if (out.size > MAX) { say('❌ حجم الفيديو ' + (out.size / 1048576).toFixed(1) + ' ميجا — لازم أقل من ١٥ ميجا. جرّب فيديو أقصر.'); return; }
  const ext = /webm/i.test(outMime) ? 'webm' : 'mp4';
  const path = 'prodvid/p' + id + '-' + Date.now() + '.' + ext;
  say('بيترفع... ' + (out.size / 1048576).toFixed(1) + ' ميجا');
  let r = null;
  try {
    r = await fetch(SUPA_URL + '/storage/v1/object/chatimg/' + path, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': outMime }, body: out });
  } catch (e) {}
  if (!r || !r.ok) { say('❌ فشل رفع الفيديو — اتأكد من النت وجرّب تاني'); return; }
  const url = SUPA_URL + '/storage/v1/object/public/chatimg/' + path;
  say('بنجهّز أول فريم من الفيديو...');
  let poster = '';
  try {
    const pb = await makePoster(out);
    if (pb && pb.size) {
      const ppath = 'poster/p' + id + '-' + Date.now() + '.jpg';
      const pr = await fetch(SUPA_URL + '/storage/v1/object/chatimg/' + ppath, { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'image/jpeg' }, body: pb });
      if (pr.ok) poster = SUPA_URL + '/storage/v1/object/public/chatimg/' + ppath;
    }
  } catch (e) {}
  const ok = await saveVid(id, url, poster);
  if (!ok) { say('❌ الفيديو اترفع بس مش اتحفظ على المنتج — اتأكد من الرقم السري وجرّب تاني'); return; }
  el.dataset.vid = url;
  let pv = el.querySelector('video.pv');
  if (!pv) { pv = document.createElement('video'); pv.className = 'pv'; pv.muted = true; pv.setAttribute('playsinline', ''); pv.preload = 'metadata'; pv.controls = true; const box = el.querySelector('.vidrow'); if (box) box.insertBefore(pv, box.firstChild); }
  if (pv) pv.src = url;
  const vb = el.querySelector('[data-act="vid"]'); if (vb) vb.textContent = '🎬 تغيير فيديو المنتج';
  say('✅ الفيديو اترفع واتحفظ (' + (out.size / 1048576).toFixed(1) + ' ميجا) — العميل هيشوفه بدل الصورة');
}

async function removeVideo(el) {
  if (!confirm('تشيل فيديو المنتج؟ المنتج هيرجع بصورته.')) return;
  const id = +el.dataset.id;
  const stat = el.querySelector('.vidstat');
  const ok = await saveVid(id, '');
  if (ok) { el.dataset.vid = ''; const pv = el.querySelector('video.pv'); if (pv) pv.remove(); if (stat) { stat.className = 'hint2 vidstat'; stat.textContent = '✅ اتشال — المنتج رجع بصورته'; } }
  else if (stat) { stat.className = 'hint2 vidstat'; stat.textContent = '❌ مش قادر أشيله — اتأكد من الرقم السري'; }
}

async function changePin() {
  const o = $('#oldpin').value.trim(), n = $('#newpin').value.trim();
  const m = $('#pin2msg');
  if (n.length < 8) { m.className = 'msg err'; m.textContent = 'الرقم الجديد لازم ٨ خانات على الأقل (يفضل ١٢ رقم)'; return; }
  const r = await fetch(SUPA_URL + '/rest/v1/rpc/set_pin', {
    method: 'POST',
    headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ old_pin: o, new_pin: n })
  });
  const ok = r.ok && (await r.json()) === true;
  if (ok) { PIN = n; localStorage.setItem('adminpin', n); nat.set(n); m.className = 'msg ok'; m.textContent = 'الرقم اتغير — خده بالرقم الجديد'; $('#oldpin').value = ''; $('#newpin').value = ''; }
  else { m.className = 'msg err'; m.textContent = 'الرقم الحالي غلط'; }
}

$('#enter').addEventListener('click', enter);
$('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') enter(); });
$('#logout').addEventListener('click', () => { try { localStorage.removeItem('adminpin'); } catch (e) {} clearSession(); nat.set(''); location.reload(); });
async function enterAuth() {
  const em = ($('#aemail').value || '').trim(), pw = $('#apass').value || '';
  const m = $('#amsg');
  if (!em || !pw) { m.className = 'msg err'; m.textContent = 'اكتب الإيميل والباسورد'; return; }
  m.className = 'msg'; m.textContent = 'بيدخل...';
  const ok = await authSignIn(em, pw).catch(() => false);
  if (!ok) { m.className = 'msg err'; m.textContent = 'الإيميل أو الباسورد غلط'; return; }
  const r = await rpc('check_pin', { p: TOKEN }).catch(() => null);
  if (!r || r.data !== true) { clearSession(); m.className = 'msg err'; m.textContent = 'الحساب ده مش حساب إدارة'; return; }
  m.textContent = '';
  $('#pinbox').hidden = true; $('#panel').hidden = false;
  enterPanel(); load(); loadOrders(); adminFcm(); setTimeout(adminFcm, 4000);
}
$('#aenter').addEventListener('click', enterAuth);
$('#apass').addEventListener('keydown', e => { if (e.key === 'Enter') enterAuth(); });
$('#usepin').addEventListener('click', () => { $('#authbox').hidden = true; $('#pinwrap').hidden = false; const p = $('#pin'); if (p) p.focus(); });
$('#addnew').addEventListener('click', addNew);
$('#psearch').addEventListener('input', renderList);
$('#changepin').addEventListener('click', changePin);
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const el = b.closest('.pcard');
  if (b.dataset.act === 'save') saveCard(el);
  else if (b.dataset.act === 'del') delCard(el);
  else if (b.dataset.act === 'img') el.querySelector('.f-img').click();
  else if (b.dataset.act === 'vid') el.querySelector('.f-vid').click();
  else if (b.dataset.act === 'vidrm') removeVideo(el);
  else if (b.dataset.act === 'story') makeStory(el);
  else if (b.dataset.act === 'post') makePost(el);
});
document.addEventListener('change', e => {
  if (e.target.classList && e.target.classList.contains('f-img') && e.target.files.length) {
    uploadImg(e.target.closest('.pcard'), e.target.files[0]);
  }
  if (e.target.classList && e.target.classList.contains('f-vid') && e.target.files.length) {
    uploadVideo(e.target.closest('.pcard'), e.target.files[0]);
    e.target.value = '';
  }
});
/* ===== شاشة «النهاردة» ===== */
const TD = { orders: [], users: [], loaded: false };
const tdDayOf = s => { try { return new Date(s).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); } catch (e) { return ''; } };
const tdNum = n => (+n || 0).toLocaleString('en-US');
function tdSet(id, v) { const e = document.getElementById(id); if (e) e.textContent = v; }
function tdSetMoney(v) { const e = document.getElementById('td_money'); if (e) e.textContent = tdNum(v); }

async function loadToday(quiet) {
  const foot = document.getElementById('td_foot');
  if (foot && !TD.loaded) foot.textContent = 'بيحمّل...';
  const [o, u] = await Promise.all([
    rpc('admin_list_orders', { p_pin: PIN }).catch(() => null),
    rpc('admin_list_users', { p_pin: PIN }).catch(() => null)
  ]);
  if (!o || !o.ok || !Array.isArray(o.data)) {
    if (foot) foot.textContent = 'مش عارف أجيب الطلبات دلوقتي — اسحب لتحديث';
    return;
  }
  TD.orders = o.data;
  if (u && u.ok && Array.isArray(u.data)) TD.users = u.data;
  TD.loaded = true;
  renderToday();
}

function renderToday() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const all = TD.orders || [];
  const tOrd = all.filter(o => o.status !== 'canceled' && tdDayOf(o.created_at) === today);
  const money = tOrd.reduce((s, o) => s + (+o.total || 0), 0);
  const waiting = all.filter(o => o.status === 'new');
  const newCust = (TD.users || []).filter(x => tdDayOf(x.created_at) === today).length;

  const qty = {};
  tOrd.forEach(o => (o.items || []).forEach(i => { if (i && i.name) qty[i.name] = (qty[i.name] || 0) + (+i.qty || 0); }));
  const top = Object.keys(qty).sort((a, b) => qty[b] - qty[a])[0];

  const dEl = document.getElementById('td_date');
  if (dEl) { try { dEl.textContent = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Cairo' }).format(new Date()); } catch (e) { dEl.textContent = today; } }

  tdSet('td_ord', tdNum(tOrd.length));
  tdSetMoney(money);
  tdSet('td_new', tdNum(waiting.length));
  tdSet('td_newh', waiting.length ? 'دوس تشوفهم' : 'كله متأكد ✓');
  tdSet('td_cust', tdNum(newCust));
  tdSet('td_custh', newCust ? 'سجّلوا في التطبيق النهاردة' : 'لسه محدش سجّل النهاردة');
  tdSet('td_top', top ? tdNum(qty[top]) : '0');
  tdSet('td_toph', top ? top : 'لسه مفيش مبيعات النهاردة');

  const nb = document.getElementById('nbwait');
  if (nb) { nb.textContent = waiting.length || ''; nb.hidden = !waiting.length; }

  const foot = document.getElementById('td_foot');
  if (foot) {
    const t = new Date().toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' });
    const stn = staleList(all).length;
    deadOrders().then(deadPaint);
    foot.innerHTML = 'آخر تحديث ' + t + ' · بيتحدّث لوحده كل ٣٠ ثانية<br>الفلوس = إجمالي طلبات النهاردة من غير الملغي'
      + (stn ? `<div style="margin-top:8px;color:#8a1c14;font-weight:800">⏰ ${stn} ${stn === 1 ? 'طلب واقف' : 'طلبات واقفة'} أكتر من ٢٤ ساعة — <button type="button" id="td_stale" style="background:none;border:0;color:#8a1c14;font:inherit;font-weight:800;text-decoration:underline;cursor:pointer;padding:0">دوس تشوفهم</button></div>` : '');
  }
}

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#td_wait, #td_manual, #td_prods, #td_stale');
  if (!t) return;
  if (t.id === 'td_stale') { OFIL = 'active'; showSec('orders'); if (ORDS && ORDS.length) renderOrders(); loadOrders(); return; }
  if (t.id === 'td_wait') {
    OFIL = 'new';
    showSec('orders');
    if (ORDS && ORDS.length) renderOrders();
    loadOrders();
    return;
  }
  if (t.id === 'td_manual') { showSec('orders'); loadOrders(); openMO(); return; }
  if (t.id === 'td_prods') { showSec('products'); loadStock(); return; }
});

setInterval(() => {
  const sec = document.getElementById('sec-today');
  if (sec && sec.classList.contains('on') && !document.hidden && PIN) loadToday(true);
}, 30000);
document.addEventListener('visibilitychange', () => {
  const sec = document.getElementById('sec-today');
  if (!document.hidden && sec && sec.classList.contains('on') && PIN) loadToday(true);
});

(() => {
  // جلسة حقيقية (إيميل + باسورد) الأول، والرقم السري خطة احتياطية
  if (TOKEN) {
    $('#pinmsg').className = 'msg'; $('#pinmsg').textContent = 'بيفتح...';
    const open = () => { $('#pinmsg').textContent = ''; $('#pinbox').hidden = true; $('#panel').hidden = false; enterPanel(); load(); loadOrders(); adminFcm(); setTimeout(adminFcm, 4000); setTimeout(() => { promLoad(true).then(promRemind); }, 2500); };
    rpc('check_pin', { p: TOKEN }).then(r => {
      const ok = r && r.ok && r.data === true;
      if (ok) { open(); return; }
      authRefresh().then(ok2 => {
        if (!ok2) { clearSession(); $('#pinmsg').className = 'msg err'; $('#pinmsg').textContent = 'الجلسة خلصت — سجّل دخول تاني'; return; }
        rpc('check_pin', { p: TOKEN }).then(r2 => { if (r2 && r2.ok && r2.data === true) open(); else { clearSession(); $('#pinmsg').className = 'msg err'; $('#pinmsg').textContent = 'الجلسة خلصت — سجّل دخول تاني'; } }).catch(() => {});
      }).catch(() => {});
    }).catch(() => { $('#pinmsg').className = 'msg err'; $('#pinmsg').textContent = 'مش قادر أتأكد — راجع النت'; });
    return;
  }
  if (!PIN) { try { $('#pinmsg').textContent = 'v46 | app:' + (window.AndroidFCM && AndroidFCM.getPin ? 'v3' : 'old/none'); } catch (e) {} return; }
  // اتأكد من الرقم الأول — الشاشة متفتحش غير لما السيرفر يوافق
  $('#pinmsg').className = 'msg'; $('#pinmsg').textContent = 'بيتحقق...';
  checkPin(PIN).then(ok => {
    if (ok !== true) {
      try { localStorage.removeItem('adminpin'); } catch (e) {}
      PIN = '';
      $('#panel').hidden = true; $('#pinbox').hidden = false;
      $('#pinmsg').className = 'msg err'; $('#pinmsg').textContent = (ok === false ? 'الرقم غلط أو اتقفل مؤقتاً — اكتب الرقم الصح' : 'مش قادر أتأكد من الرقم — راجع النت');
      return;
    }
    $('#pinmsg').textContent = '';
    $('#pinbox').hidden = true; $('#panel').hidden = false;
    enterPanel(); load(); loadOrders(); adminFcm(); setTimeout(adminFcm, 4000); setTimeout(() => { promLoad(true).then(promRemind); }, 2500);
  }).catch(() => { $('#pinmsg').className = 'msg err'; $('#pinmsg').textContent = 'مش قادر أتأكد من الرقم — راجع النت وجرّب تاني'; });
})();

const ST = { new: 'جديد', confirmed: 'اتأكد', shipping: 'في الطريق', delivered: 'تم التسليم', canceled: 'ملغي' };
let PIMG = {};
function imgOf(it) {
  const v = PIMG[it.id] || THUMB[String(it.id)];
  if (!v) return 'logo.jpg';
  return v;
}
function waCust(phone, o) {
  let n = String(phone).replace(/\D/g, '');
  if (n.startsWith('00')) n = n.slice(2);
  if (n.startsWith('0')) n = '20' + n.slice(1);
  const its = (o.items || []).filter(i => i && i.name).map(i => '• ' + i.name + ' ×' + (+i.qty || 1) + ' = ' + (((+i.qty || 1) * (+i.price || 0))) + ' ج.م');
  const txt = 'أهلاً ' + o.customer_name + ' 🌹 معاك منظفات القبطان.\n'
    + 'تفاصيل طلبك رقم ' + (o.order_no || o.id) + ':\n'
    + (its.length ? its.join('\n') + '\n' : '')
    + 'الإجمالي: ' + (+o.total || 0) + ' ج.م\n'
    + 'التوصيل: ' + (o.address || '') + (o.city ? ' — ' + o.city : '') + '\n'
    + (o.slot_at ? 'ميعاد التوصيل: ' + slotTxt(o.slot_at) + '\n' : '')
    + 'شكراً لثقتك!';
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(txt);
}
async function loadOrders() {
  const box = $('#orders'); if (!box.innerHTML.trim()) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  await cacheProd();
  const r = await rpc('admin_list_orders', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="msg err">مشكلة في تحميل الطلبات</div>'; return; }
  if (!r.data.length) { box.innerHTML = '<div class="hint2">مفيش طلبات لسه.</div>'; return; }
  PIMG = {}; (rows || []).forEach(p => { PIMG[p.id] = THUMB[String(p.id)] || p.img || ''; });
  fillThumbs(orderThumbIds());
  ORDS = r.data; renderOrders();
}
let ORDS = [], OFIL = 'active', ORDM = 'cur', ORDQ = '';
const ordMonthKey = o => cairoDay(o.created_at).slice(0, 7);
const ordMonthName = k => new Date(k + '-01T12:00:00Z').toLocaleDateString('ar-EG', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const OFILS = [['active', 'شغّالة'], ['new', 'جديد'], ['delivered', 'اتسلّم'], ['canceled', 'ملغي'], ['all', 'الكل']];
const NEXT = { new: ['confirmed', '✅ تأكيد الطلب'], confirmed: ['shipping', '🚚 خرج للتوصيل'], shipping: ['delivered', '📦 تم التسليم'] };
function ofilter(o) { return OFIL === 'all' ? true : OFIL === 'active' ? ['new', 'confirmed', 'shipping'].includes(o.status) : o.status === OFIL; }
/* ===== ⏰ طلبات واقفة أكتر من ٢٤ ساعة ===== */
const STALE_H = 24;
const staleList = arr => (arr || []).filter(o => ['new', 'confirmed', 'shipping'].includes(o.status) && (Date.now() - new Date(o.created_at).getTime()) > STALE_H * 3600e3).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
const staleAge = o => { const h = Math.max(1, Math.floor((Date.now() - new Date(o.created_at).getTime()) / 3600e3)); return h >= 48 ? Math.floor(h / 24) + ' يوم' : h + ' ساعة'; };
function staleCard(arr) {
  const st = staleList(arr);
  if (!st.length) return '';
  return `<div class="pwarn" style="background:#fdecea;border-color:#f3b9b4;color:#8a1c14">
    <b>⏰ ${st.length} ${st.length === 1 ? 'طلب واقف' : 'طلبات واقفة'} أكتر من ٢٤ ساعة</b>
    <div class="hint2" style="color:#8a1c14;margin:4px 0 6px">محتاجين حركة منك. التنبيه بيقعد هنا لحد ما تتحرك فيهم — من غير إشعارات متكررة.</div>
    ${st.map(o => `<button class="pli" type="button" data-stale="${o.id}"><span class="pn">#${esc(o.order_no || o.id)} · ${esc(o.customer_name)}<small>${esc(ST[o.status] || o.status)} · واقف من ${staleAge(o)} · ${+o.total} ج.م</small></span><i>‹</i></button>`).join('')}
  </div>`;
}
document.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('[data-stale]'); if (!s) return;
  const go = () => { const el = document.querySelector('.oc[data-oid="' + s.dataset.stale + '"]'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.style.outline = '3px solid #f5c945'; setTimeout(() => { el.style.outline = ''; }, 2600); } };
  if (!document.querySelector('.oc[data-oid="' + s.dataset.stale + '"]')) { OFIL = 'active'; if (ORDS && ORDS.length) renderOrders(); setTimeout(go, 60); } else go();
});
function renderOrders() {
  const box = $('#orders');
  const curM = cairoDay(new Date()).slice(0, 7);
  const months = {};
  ORDS.forEach(o => { const k = ordMonthKey(o); months[k] = (months[k] || 0) + 1; });
  const mkeys = Object.keys(months).sort().reverse();
  const selM = ORDM === 'cur' ? curM : ORDM;
  let data = ORDS.filter(o => ORDM === 'all' ? true : ordMonthKey(o) === selM);
  if (ORDQ.trim()) { const q = ORDQ.trim(); data = data.filter(o => String(o.order_no || o.id).indexOf(q) >= 0 || String(o.customer_name || '').indexOf(q) >= 0); }
  const cnt = k => data.filter(o => k === 'all' ? true : k === 'active' ? ['new', 'confirmed', 'shipping'].includes(o.status) : o.status === k).length;
  const newN = cnt('new'); { const nb = $('#nbnew'); if (nb) { nb.textContent = newN || ''; nb.hidden = !newN; } }
  const fmtD = s => { const d = new Date(s); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' · ' + d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); };
  const mchips = [['cur', 'الشهر الحالي (' + (months[curM] || 0) + ')']]
    .concat(mkeys.filter(k => k !== curM).map(k => [k, ordMonthName(k) + ' (' + months[k] + ')']))
    .concat([['all', 'كل الشهور (' + ORDS.length + ')']]);
  const mbar = '<div class="obar"><input id="ordq" type="search" inputmode="search" placeholder="دور برقم الطلب أو اسم العميل" value="' + esc(ORDQ) + '">'
    + '<div class="omons">' + mchips.map(m => '<button type="button" class="omon' + ((ORDM === m[0]) ? ' on' : '') + '" data-om="' + m[0] + '">' + m[1] + '</button>').join('') + '</div></div>';
  const chips = '<div class="ochips">' + OFILS.map(f => `<button type="button" class="ochip ${OFIL === f[0] ? 'on' : ''}" data-f="${f[0]}">${f[1]}<i>${cnt(f[0])}</i></button>`).join('') + '</div>';
  const list = data.filter(ofilter);
  const stats = '';
  box.innerHTML = mbar + staleCard(data) + sameDayCard(data) + chips + (list.length ? list.map(o => {
    const its = o.items || [];
    const qty = its.reduce((s, i) => s + (+i.qty || 0), 0);
    const first = its[0] ? esc(its[0].name) : '';
    const more = its.length > 1 ? ` +${its.length - 1}` : '';
    const items = its.map(i => i.gift ? `<div class="oit gift"><span class="giftico">🎁</span><div class="oib"><b>${esc(i.name)}</b><span>هدية من عجلة الحظ</span></div><div class="oil gift">مجاناً</div></div>` : `<div class="oit"><img data-tid="${i.id}" src="${esc(imgOf(i))}" alt=""><div class="oib"><b>${esc(i.name)}</b><span>${+i.qty} × ${+i.price} ج.م</span></div><div class="oil">${(+i.qty) * (+i.price)} ج.م</div></div>`).join('');
    const pay = o.payment === 'cash' ? '💵 كاش عند الاستلام' : o.payment === 'vodafone' ? '📱 فودافون كاش' : esc(o.payment);
    const nx = NEXT[o.status];
    return `<div class="oc st-${esc(o.status)}" data-oid="${o.id}">
    <div class="oc-h"><b class="oc-id">#${o.order_no || o.id}</b><span class="bd s-${esc(o.status)}">${esc(ST[o.status] || o.status)}</span><span class="oc-t">${esc(fmtD(o.created_at))}</span></div>
    <div class="oc-who">${esc(o.customer_name)}</div>
    <div class="oc-ad">📍 ${esc(o.address)}${o.city ? ' — ' + esc(o.city) : ''}</div>
    ${o.vf_img ? `<div style="margin:8px 0"><a href="${o.vf_img}" target="_blank" rel="noopener"><img src="${o.vf_img}" style="max-width:130px;border-radius:10px;border:1.5px solid #d9a93a"></a><div style="font-size:12px;color:#8a6d1f;margin-top:4px">📱 صورة تحويل فودافون كاش</div></div>` : ''}
    ${o.slot_at ? `<div class="oc-ad" style="font-weight:800;color:#0b2a4a">🕒 التوصيل: ${esc(slotTxt(o.slot_at))}</div>` : ''}
    <div class="oc-ct"><a class="ob call" href="tel:${esc(o.phone)}">📞 ${esc(o.phone)}</a><a class="ob wa2" href="${esc(waCust(o.phone, o))}">واتساب</a></div>
    <div class="oc-ct oc-inv"><a class="ob inv" href="${esc(invUrl(o))}">🧾 فاتورة</a><a class="ob wa2" href="${esc(waInv(o))}">ابعت الفاتورة واتساب</a></div>
    <div class="oc-ct"><button type="button" class="ob" data-oedit="${o.id}" style="flex:1;background:var(--card2);color:var(--navy);border:1px solid var(--line)">✏️ تعديل الأصناف</button><button type="button" class="ob" data-prom-order="${o.id}" style="flex:1;background:#fdf3d2;color:#0b2a4a;border:1px solid #f5c945">🤝 وعدت العميل</button></div>
    <details class="oc-it"><summary>🧺 ${qty} قطعة — ${first}${more}</summary>${items}</details>
    <div class="oc-tot"><span class="pay">${pay}</span><span class="amt">${+o.total} <small>ج.م</small></span></div>
    ${+o.delivery_fee ? `<div class="oc-fee">منتجات ${+o.subtotal} + خدمة توصيل ${+o.delivery_fee}</div>` : ''}
    ${o.rating ? `<div class="oc-rt"><b>${'★'.repeat(o.rating)}${'☆'.repeat(5 - o.rating)}</b>${o.rating_comment ? `<span>${esc(o.rating_comment)}</span>` : ''}</div>` : ''}
    ${nx ? `<button type="button" class="oc-next" data-to="${nx[0]}">${nx[1]}</button>` : ''}${o.status === 'shipping' ? `<button type="button" class="oc-near" data-near="${o.id}" style="width:100%;margin-top:6px;padding:10px;border:0;border-radius:12px;background:#0f3a6b;color:#f6d77b;font:inherit;font-weight:800;font-size:14px;cursor:pointer">🚚 قول للعميل «طلبك جاي»</button>` : ''}
    <div class="oc-st"><label>تغيير الحالة</label><select class="ost">${Object.keys(ST).map(k => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${ST[k]}</option>`).join('')}</select></div><div class="msg"></div></div>`;
  }).join('') : '<div class="hint2" style="padding:18px 4px;text-align:center">مفيش طلبات هنا.</div>');
}
document.addEventListener('input', e => {
  if (e.target && e.target.id === 'ordq') {
    ORDQ = e.target.value || '';
    const pos = e.target.selectionStart;
    renderOrders();
    const el = document.getElementById('ordq');
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (er) {} }
  }
});
document.addEventListener('click', e => {
  const om = e.target.closest && e.target.closest('[data-om]');
  if (om) { ORDM = om.dataset.om; renderOrders(); return; }
  const c = e.target.closest && e.target.closest('.ochip');
  if (c && c.dataset.f) { OFIL = c.dataset.f; renderOrders(); return; }
  const n = e.target.closest && e.target.closest('.oc-next');
  if (n) { const card = n.closest('.oc'); const sel = card.querySelector('.ost'); n.disabled = true; sel.value = n.dataset.to; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  const nr = e.target.closest && e.target.closest('.oc-near');
  if (nr) { const card = nr.closest('.oc'); const box = card.querySelector('.msg'); nr.disabled = true; nr.textContent = 'بيتبعت...';
    rpc('admin_near_order', { p_pin: PIN, p_id: +nr.dataset.near }).then(r => {
      const ok = r && r.ok;
      if (box) { box.textContent = ok ? '✅ الإشعار اتبعت للعميل' : '⚠️ مش قادر أبعت الإشعار دلوقتي'; box.style.color = ok ? '#1a7f4b' : '#b3261e'; }
      nr.textContent = ok ? '✅ اتبعت' : '🚚 قول للعميل «طلبك جاي»'; nr.disabled = !!ok;
      setTimeout(() => { if (!ok) { nr.disabled = false; } }, 1500);
    }).catch(() => { nr.disabled = false; nr.textContent = '🚚 قول للعميل «طلبك جاي»'; });
  }
});
let OPEND = 0;
function slotTxt(v){ try { const d = new Date(v); if (isNaN(d.getTime())) return ''; const h = +new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hour12:false,timeZone:'Africa/Cairo'}).format(d); const dy = new Intl.DateTimeFormat('ar-EG',{weekday:'long',timeZone:'Africa/Cairo'}).format(d); const nm = h < 12 ? 'الصبح' : h < 16 ? 'الظهر' : h < 19 ? 'العصر' : 'بالليل'; const h12 = h > 12 ? h - 12 : h; const ar = ['١٢','١','٢','٣','٤','٥','٦','٧','٨','٩','١٠','١١'][h12 % 12]; return ar + ' ' + nm + ' — ' + dy; } catch (e) { return ''; } }
function toast(t, bad) { let d = document.getElementById('toast2'); if (!d) { d = document.createElement('div'); d.id = 'toast2'; d.style.cssText = 'position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:99999;padding:11px 22px;border-radius:24px;font:700 15px inherit;font-family:inherit;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.3);transition:opacity .25s;pointer-events:none;opacity:0'; document.body.appendChild(d); } d.textContent = t; d.style.background = bad ? '#d93025' : '#1a9a52'; d.style.opacity = '1'; clearTimeout(toast.t); toast.t = setTimeout(() => { d.style.opacity = '0'; }, bad ? 3500 : 1600); }
document.addEventListener('change', async e => {
  if (!e.target.classList || !e.target.classList.contains('ost')) return;
  const el = e.target.closest('.oc'); if (!el) return;
  const id = +el.dataset.oid, nv = e.target.value, o = ORDS.find(x => x.id === id); if (!o) return;
  const prev = o.status; if (prev === nv) return;
  o.status = nv; renderOrders(); toast('⏳ بيتحفظ...'); OPEND++;
  const r = await rpc('admin_set_order_status', { p_pin: PIN, p_id: id, p_status: nv }).catch(() => null);
  OPEND--;
  if (r && r.ok && r.data === true) { toast('✓ اتحفظ'); }
  else { o.status = prev; renderOrders(); toast('✗ مااتحفظش، جرّب تاني', true); }
});
async function adminRefresh() {
  const s = (document.querySelector('.tabsec.on') || {}).id || 'sec-orders'; const f = { 'sec-today': loadToday, 'sec-orders': loadOrders, 'sec-products': async () => { await load(); await loadStock(); }, 'sec-profit': loadProfit, 'sec-forecast': loadForecast, 'sec-pack': () => loadPack(true).then(renderPack), 'sec-materials': loadMats, 'sec-more': loadUsage, 'sec-customers': loadCustomers, 'sec-users': loadUsers, 'sec-expenses': loadExp, 'sec-referrals': loadRef, 'sec-reviews': loadRev, 'sec-visits': () => loadVisits() }[s];
  if (f) await f();
}
$('#reloadord').addEventListener('click', loadOrders);

async function loadFeeAdmin() { try { const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=value&key=eq.delivery_fee', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } }); const d = await r.json(); $('#feeval').value = d[0] ? d[0].value : 25; } catch (e) {} }
$('#savefee').onclick = async () => { const m = $('#feemsg'); const v = parseFloat($('#feeval').value); if (isNaN(v) || v < 0) { m.className = 'msg err'; m.textContent = 'اكتب رقم صح'; return; }
  const r = await rpc('admin_set_fee', { p_pin: PIN, p_fee: v }).catch(() => null);
  if (r && r.ok) { m.className = 'msg ok'; m.textContent = 'اتحفظت: ' + v + ' ج.م'; } else { m.className = 'msg err'; m.textContent = 'مشكلة في الحفظ'; } };

async function loadCallAdmin() { try { const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=key,value&key=in.(call_phone,call_hours)', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } }); const d = await r.json(); if (!Array.isArray(d)) return; d.forEach(x => { if (x.key === 'call_phone' && $('#callphone')) $('#callphone').value = x.value || ''; if (x.key === 'call_hours' && $('#callhours')) $('#callhours').value = x.value || ''; }); } catch (e) {} }
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('#savecall'); if (!b) return;
  const m = $('#callmsg'); const ph = ($('#callphone').value || '').trim(); const hrs = ($('#callhours').value || '').trim();
  if (ph && !/^0?1[0125][0-9]{8}$/.test(ph.replace(/\D/g, ''))) { m.className = 'msg err'; m.textContent = 'اكتب رقم موبايل مصري صح أو سيب الخانة فاضية'; return; }
  m.className = 'msg'; m.textContent = '...';
  const r = await rpc('admin_set_call', { p_pin: PIN, p_phone: ph, p_hours: hrs }).catch(() => null);
  if (r && r.ok) { m.className = 'msg ok'; m.textContent = 'اتحفظ ✅'; } else { m.className = 'msg err'; m.textContent = 'مشكلة في الحفظ — جرّب تاني'; }
});
async function loadAreasAdmin() { try { const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=key,value&key=in.(delivery_areas,delivery_fee_area)', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } }); const d = await r.json(); if (!Array.isArray(d)) return; d.forEach(x => { if (x.key === 'delivery_areas' && $('#areasval')) $('#areasval').value = x.value || ''; if (x.key === 'delivery_fee_area' && $('#areafeeval')) $('#areafeeval').value = x.value || 15; }); if ($('#areafeeval') && !$('#areafeeval').value) $('#areafeeval').value = 15; } catch (e) {} }
$('#saveareas').onclick = async () => { const m = $('#areasmsg'); const fee = parseFloat($('#areafeeval').value); if (isNaN(fee) || fee < 0) { m.className = 'msg err'; m.textContent = 'اكتب سعر صح'; return; }
  const list = $('#areasval').value.split(/[\n,\u060C;\u061B]+/).map(s => s.trim()).filter(Boolean);
  m.className = 'msg'; m.textContent = '⏳ بيتحفظ...';
  const r = await rpc('admin_set_areas', { p_pin: PIN, p_areas: list.join('\n'), p_fee: fee }).catch(() => null);
  if (r && r.ok) { m.className = 'msg ok'; m.textContent = (list.length ? 'اتحفظ: ' + list.length + ' منطقة بتوصيل ' + fee + ' ج.م' : 'اتحفظ: مفيش مناطق — التوصيل ' + fee + ' مش هيتطبق'); }
  else { m.className = 'msg err'; m.textContent = 'مشكلة في الحفظ — جرّب تاني'; } };

async function loadVfAdmin() { try { const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=value&key=eq.vodafone_number', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } }); const d = await r.json(); $('#vfval').value = d[0] ? d[0].value : ''; } catch (e) {} }
$('#savevf').onclick = async () => { const m = $('#vfmsg'); const v = $('#vfval').value.trim();
  const r = await rpc('admin_set_vf', { p_pin: PIN, p_num: v }).catch(() => null);
  if (r && r.ok) { m.className = 'msg ok'; m.textContent = v ? 'اتحفظ: ' + v : 'اتمسح — الرقم مش هيظهر للعميل'; } else { m.className = 'msg err'; m.textContent = 'مشكلة في الحفظ'; } };

setInterval(() => { try { if (!$('#panel').hidden && !OPEND && ((document.querySelector('.tabsec.on')||{}).id==='sec-orders') && !(document.activeElement && /SELECT|INPUT|TEXTAREA/.test(document.activeElement.tagName)) && document.visibilityState === 'visible') loadOrders(); } catch (e) {} }, 30000);
document.addEventListener('visibilitychange', () => { try { if (document.visibilityState === 'visible' && !$('#panel').hidden) loadOrders(); } catch (e) {} });

document.addEventListener('change', async e => {
  const el = e.target; if (!el.classList || !el.classList.contains('f-stock')) return;
  const v = el.value === '' ? null : Math.floor(+el.value); if (v === null || isNaN(v) || v < 0) return;
  const r = await rpc('admin_set_stock', { p_pin: PIN, p_id: +el.dataset.sid, p_qty: v }).catch(() => null);
  if (r && r.ok && r.data === true) { STK[String(el.dataset.sid)] = v; el.style.borderColor = '#2bc16a'; } else el.style.borderColor = '#d93025';
});

/* ===== الخامات ===== */
let MAT = [];
const todayK = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
async function loadMats() {
  const r = await rpc('admin_get_materials', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { $('#matbox').innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  MAT = r.data; renderMats();
}
function matGroups() {
  const g = {};
  MAT.forEach(m => { const x = g[m.name] || (g[m.name] = { name: m.name, bought: 0, used: 0, spent: 0, log: [] }); if (m.kind === 'buy') { x.bought += +m.qty; x.spent += +m.price; } else x.used += +m.qty; x.log.push(m); });
  return Object.values(g).sort((p, q) => (q.log[0].day + q.log[0].id).localeCompare(p.log[0].day + p.log[0].id));
}
const nf = n => (Math.round(n * 100) / 100).toLocaleString('en-US');
function renderMats() {
  const mk = todayK().slice(0, 7);
  const total = MAT.filter(m => m.kind === 'buy').reduce((s, m) => s + +m.price, 0);
  const month = MAT.filter(m => m.kind === 'buy' && String(m.day).slice(0, 7) === mk).reduce((s, m) => s + +m.price, 0);
  const g = matGroups();
  const names = g.map(x => `<option value="${esc(x.name)}">`).join('');
  $('#matbox').innerHTML = `<div class="pgrid"><div class="pst"><span>صرفت على الخامات الشهر ده</span><b>${egp(month)}</b></div><div class="pst"><span>إجمالي اللي صرفته</span><b>${egp(total)}</b></div></div>
  <details class="pcard matform" id="matform"><summary>+ تسجيل شراء خامة جديد</summary>
    <label class="lbl">اسم الخامة (مثال: أكياس، عبوات فاضية، جراكن)</label><input type="text" id="m-name" list="m-names" autocomplete="off"><datalist id="m-names">${names}</datalist>
    <label class="lbl">العدد اللي جبته</label><input type="number" inputmode="decimal" min="0" id="m-qty">
    <label class="lbl">دفعت كام (الإجمالي بالجنيه)</label><input type="number" inputmode="decimal" min="0" id="m-price">
    <label class="lbl">التاريخ</label><input type="date" id="m-day" value="${todayK()}">
    <label class="lbl">اسم المورّد — اختياري</label><input type="text" id="m-sup">
    <button class="abtn" type="button" id="m-save">حفظ الشراء</button><div class="msg" id="m-msg"></div>
  </details>
  ${g.length ? g.map(x => { const rem = x.bought - x.used; return `<div class="pcard mat"><div class="mh"><b>${esc(x.name)}</b><span class="mrem ${rem <= 0 ? 'zero' : ''}">فاضل ${nf(rem)}</span></div>
    <div class="msub">اشتريت ${nf(x.bought)} · استخدمت ${nf(x.used)} · صرفت ${egp(x.spent)}${x.bought ? ' · متوسط ' + egp(x.spent / x.bought) + ' للواحد' : ''}</div>
    <div class="muse"><input type="number" inputmode="decimal" min="0" placeholder="استخدمت كام؟" data-mu="${esc(x.name)}"><button type="button" class="abtn sec" data-muse="${esc(x.name)}">− استخدمت</button><button type="button" class="abtn" data-mbuy="${esc(x.name)}">+ شراء</button></div>
    <details class="mlog"><summary>السجل (${x.log.length})</summary>${x.log.map(m => `<div class="crow"><div class="cn">${m.kind === 'buy' ? '➕ اشتريت ' : '➖ استخدمت '}${nf(+m.qty)}${m.kind === 'buy' ? ' بـ ' + egp(+m.price) : ''}<small>${esc(String(m.day))}${m.supplier ? ' · ' + esc(m.supplier) : ''}</small></div><button type="button" class="mdel" data-mdel="${m.id}">✕</button></div>`).join('')}</details></div>`; }).join('') : '<div class="pempty">لسه مسجلتش أي خامة. دوس "تسجيل شراء خامة جديد".</div>'}`;
}
async function matAdd(name, kind, qty, price, sup, day, msg) {
  if (!name || !(qty > 0)) { if (msg) { msg.className = 'msg err'; msg.textContent = 'اكتب الاسم والعدد'; } return false; }
  const r = await rpc('admin_add_material', { p_pin: PIN, p_name: name, p_kind: kind, p_qty: qty, p_price: price || 0, p_supplier: sup || '', p_day: day || todayK() }).catch(() => null);
  if (r && r.ok && r.data === true) { await loadMats(); return true; }
  if (msg) { msg.className = 'msg err'; msg.textContent = 'فشل الحفظ — جرّب تاني'; } return false;
}
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  if (t.id === 'm-save') { await matAdd($('#m-name').value.trim(), 'buy', +$('#m-qty').value, +$('#m-price').value, $('#m-sup').value.trim(), $('#m-day').value, $('#m-msg')); return; }
  const u = t.closest('[data-muse]'); if (u) { const n = u.dataset.muse; const inp = [...document.querySelectorAll('[data-mu]')].find(i => i.dataset.mu === n); const q = +inp.value; if (!(q > 0)) { inp.style.borderColor = '#d93025'; return; } u.disabled = true; await matAdd(n, 'use', q, 0, '', todayK()); return; }
  const b = t.closest('[data-mbuy]'); if (b) { const f = $('#matform'); f.open = true; $('#m-name').value = b.dataset.mbuy; f.scrollIntoView({ behavior: 'smooth' }); $('#m-qty').focus(); return; }
  const d = t.closest('[data-mdel]'); if (d) { if (!confirm('تمسح السطر ده؟')) return; const r = await rpc('admin_del_material', { p_pin: PIN, p_id: +d.dataset.mdel }).catch(() => null); if (r && r.ok) loadMats(); }
});

/* ===== 🔮 توقع الأسبوع الجاي ===== */
let FC = { orders: [], mats: [], notes: [], prods: [] };
const fcD = k => { const p = String(k).split('-'); return (+p[2]) + '/' + (+p[1]); };
/* جمع عربي مظبوط: 0 طلب، طلب واحد، طلبين، 3 طلبات، 11 طلب */
function fcPl(n, one, two, few, many) {
  n = Math.abs(Math.round(n)); const r = n % 100;
  if (n === 0) return '0 ' + many;
  if (n === 1) return one;
  if (n === 2) return two;
  if (r >= 3 && r <= 10) return n + ' ' + few;
  return n + ' ' + many;
}
const fcOrd = n => fcPl(n, 'طلب واحد', 'طلبين', 'طلبات', 'طلب');
function fcNorm(s) {
  return String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .split(/\s+/).filter(Boolean).map(w => w.replace(/^ال/, '')).filter(w => w.length > 1);
}
function fcRecipe(name) {
  const w = fcNorm(name); if (!w.length) return null;
  let best = null, bestScore = 0;
  (FC.notes || []).forEach(n => {
    const t = fcNorm(n.title); if (!t.length) return;
    const hit = t.filter(x => w.includes(x)).length;
    if (hit === t.length && hit > bestScore) { best = n; bestScore = hit; }
  });
  return best;
}
const fcPname = it => { const p = (FC.prods || []).find(x => +x.id === +it.id); return p && p.name ? p.name : String(it.name || '').replace(/\s*\(.*$/, ''); };
const fcStock = id => { const p = (FC.prods || []).find(x => +x.id === +id); return p && p.stock !== null && p.stock !== undefined ? +p.stock : null; };
async function loadForecast() {
  const box = $('#fcbox'); if (!box) return;
  if (!box.dataset.ready) box.innerHTML = '<div class="hint2">بيحسب التوقع...</div>';
  const [o, mm, nn] = await Promise.all([
    rpc('admin_list_orders', { p_pin: PIN }).catch(() => null),
    rpc('admin_get_materials', { p_pin: PIN }).catch(() => null),
    rpc('admin_get_notes', { p_pin: PIN }).catch(() => null),
    loadPack().catch(() => null)
  ]);
  if (!o || !o.ok || !Array.isArray(o.data)) { box.innerHTML = '<div class="msg err">مشكلة في تحميل الطلبات — جرّب تاني</div>'; return; }
  FC.orders = o.data;
  FC.mats = (mm && mm.ok && Array.isArray(mm.data)) ? mm.data : [];
  FC.notes = (nn && nn.ok && Array.isArray(nn.data)) ? nn.data : [];
  try { const r = await api('/rest/v1/products?select=id,name,price,stock&order=sort.asc'); const d = await r.json(); FC.prods = Array.isArray(d) ? d : []; } catch (e) { FC.prods = []; }
  box.dataset.ready = '1'; renderForecast();
}
function renderForecast() {
  const box = $('#fcbox'); if (!box) return;
  const today = cairoDay(new Date());
  const all = FC.orders || [];
  const live = all.filter(o => o.status !== 'canceled');
  const canceled = all.length - live.length;
  if (!live.length) {
    box.innerHTML = '<div class="pcard"><div class="pempty">لسه مفيش طلبات كفاية أحسب منها.<br>أول ما يوصلك طلبات حقيقية هتلاقي التوقع هنا.</div></div>';
    return;
  }
  const dayOf = o => cairoDay(o.created_at);
  const W = 28, from28 = addDays(today, -(W - 1));
  const in28 = live.filter(o => { const k = dayOf(o); return k >= from28 && k <= today; });
  const firstK = live.map(dayOf).sort()[0];
  let usedAll = false, days = W, win = in28;
  if (in28.length < 5) {
    usedAll = true; win = live;
    days = Math.max(1, Math.round((new Date(today + 'T12:00:00Z') - new Date(firstK + 'T12:00:00Z')) / 864e5) + 1);
  }
  const n = win.length, perDay = n / days, exp = perDay * 7;
  const sd = Math.sqrt(Math.max(exp, 0.4));
  const lo = Math.max(0, Math.floor(exp - sd)), hi = Math.max(lo + 1, Math.ceil(exp + sd));
  const expTxt = exp >= 1 ? 'حوالي ' + fcOrd(exp) : 'حوالي طلب كل ' + Math.round(7 / Math.max(exp, 0.05)) + ' يوم';
  const basisTxt = usedAll
    ? 'محسوب على ' + fcOrd(n) + ' من ' + fcD(firstK) + ' لـ ' + fcD(today) + ' (أقل من ٢٨ يوم)'
    : 'محسوب على ' + fcOrd(n) + ' في آخر ٢٨ يوم' + (canceled ? '، وشلت ' + fcOrd(canceled) + ' ملغية' : '');
  const avgTotal = win.reduce((s, o) => s + (+o.total || 0), 0) / n;
  const cnt = (a, b) => live.filter(o => { const k = dayOf(o); return k >= a && k <= b; }).length;
  const lastW = cnt(addDays(today, -6), today), prevW = cnt(addDays(today, -13), addDays(today, -7));
  const bars = [];
  for (let i = 4; i >= 0; i--) { const e = addDays(today, -7 * i), s = addDays(e, -6); bars.push([s, cnt(s, e)]); }
  const mxBar = Math.max(1, ...bars.map(b => b[1]));
  const dow = new Date(today + 'T12:00:00Z').getUTCDay();
  const ns = addDays(today, (((6 - dow) + 7) % 7) || 7), ne = addDays(ns, 6);
  const units = {}; let totalUnits = 0;
  win.forEach(o => (o.items || []).forEach(it => { const k = String(it.id); const u = units[k] || (units[k] = { id: it.id, name: fcPname(it), qty: 0 }); u.qty += (+it.qty || 0); totalUnits += (+it.qty || 0); }));
  const list = Object.values(units).map(u => ({ id: u.id, name: u.name, qty: u.qty, expU: u.qty / days * 7 })).sort((a, b) => b.expU - a.expU || b.qty - a.qty);
  const top = list.slice(0, 3);
  const prep = list.filter(u => u.expU >= 0.5).slice(0, 6);
  const thin = n < 10;
  const uTxt = v => v >= 1 ? fcPl(v, 'عبوة واحدة', 'عبوتين', 'عبوات', 'عبوة') : (v > 0 ? 'أقل من عبوة' : '—');
  const matBal = {};
  (FC.mats || []).forEach(m => { const b = matBal[m.name] || (matBal[m.name] = { buy: 0, use: 0 }); if (m.kind === 'buy') b.buy += +m.qty || 0; else b.use += +m.qty || 0; });
  const mats = Object.keys(matBal).map(k => ({ name: k, left: matBal[k].buy - matBal[k].use }));
  const recIds = {}, recs = [];
  prep.forEach(t => { const r = fcRecipe(t.name); if (r && !recIds[r.id]) { recIds[r.id] = 1; recs.push(r); } });
  const anyStock = prep.some(t => fcStock(t.id) !== null);
  box.innerHTML = `<div class="pv none">
    <div class="vt">🔮 توقع الأسبوع الجاي · ${fcD(ns)} – ${fcD(ne)}</div>
    <div class="vp">${expTxt}</div>
    <div class="vs">الرقم ممكن يطلع بين ${lo} و ${fcOrd(hi)}</div>
    <div class="vs" style="margin-top:6px;opacity:.85;font-size:12px">${basisTxt}</div>
  </div>
  ${thin ? `<div class="pwarn">📉 البيانات لسه قليلة، فخد الرقم كتقدير مش وعد. كل ما تسجل طلبات أكتر التوقع يبقى أدق.</div>` : ''}
  <div class="pgrid">
    <div class="pst"><span>الأسبوع اللي فات</span><b>${fcOrd(lastW)}</b></div>
    <div class="pst"><span>اللي قبله</span><b>${fcOrd(prevW)}</b></div>
    <div class="pst"><span>متوسط الطلب</span><b>${egp(Math.round(avgTotal))}</b></div>
    <div class="pst"><span>مبيعات متوقعة</span><b>${egp(Math.round(avgTotal * exp))}</b></div>
  </div>
  <div class="pcard"><b style="font-size:14px;color:#0b2a4a">الطلبات آخر ٥ أسابيع</b>
    <div class="pbars">${bars.map(b => `<div class="pbar"><em>${b[1] || ''}</em><i style="height:${Math.max(2, b[1] / mxBar * 90)}%"></i><span>${fcD(b[0])}</span></div>`).join('')}</div>
    <div class="hint2">كل عمود أسبوع، والرقم فوقه عدد الطلبات اللي جت فيه.</div>
  </div>
  <div class="pcard"><b style="font-size:15px;color:#0b2a4a">أكتر منتج متوقع</b>
    <div class="hint2" style="margin:4px 0 6px">على نفس التوقع</div>
    ${top.map((t, i) => `<div class="crow"><div class="cn">${i + 1}. ${esc(t.name)}<small>${totalUnits ? Math.round(t.qty / totalUnits * 100) + '% من اللي بيتباع' : ''}</small></div><b>${uTxt(t.expU)}</b></div>`).join('')}
  </div>
  <div class="pcard"><b style="font-size:15px;color:#0b2a4a">جهّز إيه قبل الأسبوع</b>
    <div class="hint2" style="margin:4px 0 8px">${anyStock ? 'المتوقع تبيعه ناقص اللي عندك في المخزون' : 'الكمية اللي متوقع تبيعها. سجّل المخزون في المنتجات وأنا أخصمه وأقولك الناقص بالظبط'}</div>
    ${prep.map(t => {
      const st = fcStock(t.id);
      const need = st === null ? null : Math.max(0, Math.ceil(t.expU) - st);
      const r = fcRecipe(t.name);
      const uq = k => fcPl(k, 'عبوة واحدة', 'عبوتين', 'عبوات', 'عبوة');
      const line = need === null
        ? 'اعمل ' + uq(Math.ceil(t.expU) || 1)
        : (need > 0 ? 'اعمل ' + uq(need) + ' زيادة' : 'المخزون كفاية ✅');
      return `<div class="crow" style="align-items:flex-start;flex-direction:column;gap:3px">
        <div class="cn" style="width:100%">${esc(t.name)}<small>متوقع ${uTxt(t.expU)} · ${st === null ? 'المخزون مش مسجل' : 'عندك ' + st + ' في المخزون'}</small></div>
        <div style="font-size:13.5px;font-weight:800;color:${need === null ? '#0b2a4a' : (need === 0 ? '#137a3f' : '#b3261e')}">${line}</div>
        ${r ? `<div style="font-size:12.5px;color:#6b7a8c">التركيبة: ${esc(r.title)}</div>` : ''}
      </div>`;
    }).join('')}
  </div>
  ${packCard(list, matBal)}
  ${recs.length ? `<div class="pcard"><b style="font-size:14px;color:#0b2a4a">هتشتغل من التركيبة دي</b>
    ${recs.map(r => `<details class="mlog" style="margin-top:8px"><summary>${esc(r.title)}</summary><div class="hint2" style="white-space:pre-line;margin-top:8px;line-height:1.9;font-size:13px">${esc(String(r.body || '').trim())}</div></details>`).join('')}
    <div class="hint2" style="margin-top:10px">المقادير دي مكتوبة من غير كمية إنتاج، فمش بقدر أحسب كيلو الخام. اكتب في آخر التركيبة «بتطلع كام عبوة» وأنا أحسبها على توقع الأسبوع.</div>
  </div>` : `<div class="pwarn">🧪 مفيش تركيبة مسجلة للمنتجات اللي فوق، فمش هقدر أقولك الخام المطلوب. ضيفها من «الخامات ← التركيبات».</div>`}
  ${mats.length ? `<div class="pcard"><b style="font-size:14px;color:#0b2a4a">الخام اللي عندك</b>
    ${mats.map(m => `<div class="crow"><div class="cn">${esc(m.name)}</div><b style="color:${m.left <= 0 ? '#b3261e' : '#137a3f'}">فاضل ${Math.round(m.left * 10) / 10}</b></div>`).join('')}
  </div>` : ''}
  <div class="hint2" style="text-align:center;margin:10px 4px 0;line-height:1.7">الحساب: الطلبات اللي اتسجلت ÷ عدد الأيام × ٧. ده تقدير من تاريخ طلباتك، مش وعد.</div>`;
}

/* قايمة التعبئة: زجاجات واستيكرات وأكياس بس، من غير السائل */
function packPlan(prods) {
  const need = {}, missing = [];
  (prods || []).forEach(t => {
    const items = packOf(t.id);
    if (!items.length) { if (t.expU >= 1) missing.push(t.name); return; }
    items.forEach(it => { const k = String(it.n || '').trim(); if (!k || !(+it.q > 0)) return; const u = need[k] || (need[k] = { n: k, q: 0 }); u.q += (+it.q) * t.expU; });
  });
  return { need: Object.values(need).sort((a, b) => b.q - a.q), missing };
}
function packCard(prods, matBal) {
  const plan = packPlan(prods);
  const balN = Object.keys(matBal || {}).map(k => ({ key: k, norm: fcNorm(k).join(' '), bal: matBal[k].buy - matBal[k].use }));
  const haveOf = n => { const nn = fcNorm(n).join(' '); const f = balN.find(x => x.norm === nn); return f ? f.bal : 0; };
  const rows = plan.need.map(it => {
    const q = Math.ceil(it.q), have = Math.round(haveOf(it.n) * 10) / 10, short = Math.max(0, Math.ceil(q - have));
    return `<div class="crow" style="flex-wrap:wrap;gap:6px">
      <div class="cn" style="min-width:120px">${esc(it.n)}<small>محتاج ${q} · عندك ${have}</small></div>
      ${short > 0 ? `<button class="mbtn" type="button" data-pkbuy="${esc(it.n)}" data-q="${short}">اشتريت ${short}</button>` : '<b style="color:#137a3f">كفاية ✅</b>'}
    </div>`;
  }).join('');
  return `<div class="pcard"><b style="font-size:15px;color:#0b2a4a">🧾 قايمة التعبئة للأسبوع</b>
    <div class="hint2" style="margin:4px 0 8px">الزجاجات والاستيكرات والأكياس اللي هتحتاجها على التوقع — من غير السائل.</div>
    ${rows || '<div class="pempty" style="padding:10px 0">مفيش تعبئة مسجلة لمنتجات الأسبوع.</div>'}
    ${plan.missing.length ? `<div class="pwarn" style="margin-top:10px">⚠️ ${plan.missing.length} منتج متوقع أكتر من عبوة الأسبوع ده ومش مسجل تعبئته: ${plan.missing.slice(0, 4).map(esc).join('، ')}${plan.missing.length > 4 ? ' وكمان' : ''}. القايمة فوق ناقصة لحد ما تسجله.</div>` : ''}
    <button class="abtn sec" type="button" data-go="pack" style="margin-top:10px">📦 سجّل تعبئة المنتجات</button>
  </div>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-pkbuy]'); if (!b) return;
  const name = b.dataset.pkbuy, q = +b.dataset.q; if (!(q > 0)) return;
  if (!confirm('تسجل إنك اشتريت ' + q + ' ' + name + '؟')) return;
  b.disabled = true; b.textContent = 'بيسجل...';
  const r = await rpc('admin_add_material', { p_pin: PIN, p_name: name, p_kind: 'buy', p_qty: q, p_price: 0, p_supplier: '', p_day: todayK() }).catch(() => null);
  if (r && r.ok && r.data === true) { b.textContent = '✅ اتسجل'; await loadForecast(); }
  else { b.disabled = false; b.textContent = 'مش عارف أسجل — جرّب تاني'; }
});

/* ===== 📦 التعبئة (الزجاجات والاستيكرات والأكياس) ===== */
const PACK_KEY = '#تعبئة';
let PACK = { items: {}, noteId: null, ready: false, prods: [], editing: null };
async function loadPack(force) {
  if (PACK.ready && !force) return;
  const r = await rpc('admin_get_notes', { p_pin: PIN }).catch(() => null);
  const list = (r && r.ok && Array.isArray(r.data)) ? r.data : [];
  const n = list.find(x => String(x.title || '').trim() === PACK_KEY);
  PACK.noteId = n ? n.id : null;
  let items = {};
  if (n) { try { const j = JSON.parse(String(n.body || '{}')); if (j && j.p && typeof j.p === 'object') items = j.p; } catch (e) {} }
  PACK.items = items; PACK.ready = true;
  try { const pr = await api('/rest/v1/products?select=id,name,price&order=sort.asc'); const d = await pr.json(); if (Array.isArray(d)) PACK.prods = d; } catch (e) {}
}
async function savePack() {
  const body = JSON.stringify({ v: 1, p: PACK.items });
  const r = await rpc('admin_save_note', { p_pin: PIN, p_id: PACK.noteId || null, p_title: PACK_KEY, p_body: body }).catch(() => null);
  if (r && r.ok && r.data) { PACK.noteId = r.data; return true; }
  return false;
}
const packOf = id => { const a = PACK.items[String(id)]; return Array.isArray(a) ? a : []; };
const pkRowHtml = (it, i) => `<div class="pkrow" data-i="${i}"><input type="text" class="pk-n" value="${esc(it.n || '')}" placeholder="اسم الحاجة (زجاجة، استيكر...)"><input type="number" class="pk-q" min="0" step="1" value="${it.q === undefined ? 1 : it.q}" inputmode="decimal"><button type="button" class="pk-x" data-pkx="${i}">✕</button></div>`;
const pkRowsFromDom = () => [...document.querySelectorAll('#pkrows .pkrow')].map(r => ({ n: (r.querySelector('.pk-n').value || '').trim(), q: +r.querySelector('.pk-q').value || 0 }));
function pkPaint(rows) { const b = $('#pkrows'); if (b) b.innerHTML = rows.map((it, i) => pkRowHtml(it, i)).join(''); }
function renderPack() {
  const box = $('#packbox'); if (!box) return;
  const q = (($('#pksearch') || {}).value || '').trim().toLowerCase();
  const all = PACK.prods || [];
  const list = all.filter(p => !q || String(p.name).toLowerCase().includes(q));
  const done = all.filter(p => packOf(p.id).length).length;
  box.innerHTML = `<div class="pcard"><b style="font-size:14px;color:#0b2a4a">تعبئة كل منتج</b>
    <div class="hint2" style="margin:4px 0 8px">اكتب اللي بتاخده العبوة الواحدة: زجاجة، استيكر، كيس. قايمة التعبئة في «توقع الأسبوع» بتتحسب من هنا.</div>
    <div class="hint2">مسجل تعبئته: <b style="color:#0b2a4a">${done}</b> من ${all.length}</div></div>
  <div class="ptools"><input type="search" id="pksearch" placeholder="🔍 دوّر على منتج" value="${esc(q)}"></div>
  <div class="plist">${list.length ? list.map(p => { const n = packOf(p.id).length; return `<button class="pli" type="button" data-pk="${p.id}"><span class="pn">${esc(p.name)}<small>${n ? n + ' حاجات' : '⚠️ التعبئة مش مسجلة'}</small></span><i>‹</i></button>`; }).join('') : '<div class="pempty">مفيش منتج بالاسم ده</div>'}</div>`;
}
function openPack(id) {
  const p = (PACK.prods || []).find(x => +x.id === +id); if (!p) return;
  PACK.editing = +id;
  const items = packOf(id).map(x => ({ n: x.n, q: x.q }));
  if (!items.length) items.push({ n: '', q: 1 });
  let o = $('#pkedit'); if (!o) { o = document.createElement('div'); o.id = 'pkedit'; o.className = 'ovl'; document.body.appendChild(o); }
  o.innerHTML = `<div class="phead"><button type="button" id="pkclose">‹ رجوع</button></div>
    <div class="pcard"><b style="font-size:15px;color:#0b2a4a">${esc(p.name)}</b>
    <div class="hint2" style="margin:6px 0 10px">اللي بتاخده عبوة واحدة من المنتج ده.</div>
    <div id="pkrows">${items.map((it, i) => pkRowHtml(it, i)).join('')}</div>
    <div class="pchips" style="margin-top:10px">${['زجاجة', 'استيكر', 'كيس', 'جرادل', 'علبة'].map(n => `<button class="ochip" type="button" data-pkadd="${n}">+ ${n}</button>`).join('')}</div>
    <button class="abtn sec" type="button" id="pkmore" style="margin-top:10px">+ حاجة تانية</button>
    <button class="abtn" type="button" id="pksave">حفظ</button>
    <div class="msg" id="pkmsg"></div></div>`;
  o.hidden = false; o.scrollTop = 0; document.body.style.overflow = 'hidden';
}
document.addEventListener('input', e => { if (e.target.id === 'pksearch') renderPack(); });
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const op = t.closest('[data-pk]'); if (op) { await loadPack(); openPack(+op.dataset.pk); return; }
  if (t.id === 'pkclose') { const o = $('#pkedit'); if (o) { o.hidden = true; document.body.style.overflow = ''; } renderPack(); return; }
  const add = t.closest('[data-pkadd]'); if (add) { const rows = pkRowsFromDom(); rows.push({ n: add.dataset.pkadd, q: 1 }); pkPaint(rows); return; }
  if (t.id === 'pkmore') { const rows = pkRowsFromDom(); rows.push({ n: '', q: 1 }); pkPaint(rows); return; }
  const del = t.closest('[data-pkx]'); if (del) { const rows = pkRowsFromDom(); rows.splice(+del.dataset.pkx, 1); pkPaint(rows.length ? rows : [{ n: '', q: 1 }]); return; }
  if (t.id === 'pksave') {
    const m = $('#pkmsg'); m.className = 'msg'; m.textContent = 'بيحفظ...';
    const items = pkRowsFromDom().filter(x => x.n);
    const id = String(PACK.editing);
    if (items.length) PACK.items[id] = items; else delete PACK.items[id];
    const ok = await savePack();
    if (ok) { m.className = 'msg ok'; m.textContent = '✅ اتحفظت'; renderPack(); setTimeout(() => { const o = $('#pkedit'); if (o) { o.hidden = true; document.body.style.overflow = ''; } }, 700); }
    else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; }
    return;
  }
});

/* ===== ⭐ بوست جاهز من رأي عميل حقيقي ===== */
let RVPOST = {}, RVORD = null;
async function revOrders() {
  if (RVORD) return RVORD;
  const r = await rpc('admin_list_orders', { p_pin: PIN }).catch(() => null);
  RVORD = (r && r.ok && Array.isArray(r.data)) ? r.data : [];
  return RVORD;
}
async function drawReviewImg(o) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
  const F = (w, s) => w + ' ' + s + 'px Cairo, "Segoe UI", system-ui, sans-serif';
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a2138'); g.addColorStop(.55, '#081a2e'); g.addColorStop(1, '#060f1c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let rg = c.createRadialGradient(W - 40, 0, 0, W - 40, 0, 620); rg.addColorStop(0, 'rgba(245,201,69,.20)'); rg.addColorStop(1, 'rgba(245,201,69,0)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  const lg = await pstImg(o.logo || 'logo.jpg');
  const lr = 52, lx = W - 70 - lr * 2, ly = 58;
  c.save(); c.beginPath(); c.arc(lx + lr, ly + lr, lr, 0, 7); c.closePath(); c.fillStyle = '#fff'; c.fill();
  c.lineWidth = 4; c.strokeStyle = '#f5c945'; c.stroke();
  if (lg) { c.beginPath(); c.arc(lx + lr, ly + lr, lr - 3, 0, 7); c.closePath(); c.clip(); c.drawImage(lg, lx + 3, ly + 3, lr * 2 - 6, lr * 2 - 6); }
  c.restore();
  c.textAlign = 'right'; c.fillStyle = '#f5c945'; c.font = F(900, 52);
  c.fillText('منظفات القبطان', lx - 28, ly + 50);
  c.fillStyle = '#b9c9da'; c.font = F(600, 26);
  c.fillText('نظافة .. ثقة .. جودة', lx - 28, ly + 92);
  // النجوم
  const rate = Math.max(1, Math.min(5, Math.round(+o.rating || 5)));
  c.textAlign = 'center'; c.font = F(800, 74);
  const stW = 82, stX = W / 2 - (stW * 5) / 2 + stW / 2;
  for (let i = 0; i < 5; i++) { c.fillStyle = i < rate ? '#f5c945' : 'rgba(255,255,255,.16)'; c.fillText('★', stX + i * stW, 258); }
  // كارت الرأي
  const bx = 70, by = 320, bw = W - 140, bh = 580;
  c.fillStyle = 'rgba(255,255,255,.06)'; pstRR(c, bx, by, bw, bh, 44); c.fill();
  c.strokeStyle = 'rgba(245,201,69,.35)'; c.lineWidth = 2; pstRR(c, bx, by, bw, bh, 44); c.stroke();
  c.textAlign = 'right'; c.fillStyle = 'rgba(245,201,69,.55)'; c.font = F(900, 120);
  c.fillText('”', bx + bw - 40, by + 120);
  const txt = String(o.comment || '').trim();
  c.textAlign = 'center';
  if (txt) {
    c.fillStyle = '#f2f6fa'; c.font = F(700, 48);
    wrapTxt(c, txt, W / 2, by + 230, bw - 130, 74, 6);
  } else {
    c.fillStyle = '#f2f6fa'; c.font = F(800, 56);
    c.fillText('تقييم ' + rate + ' نجوم', W / 2, by + 250);
  }
  c.textAlign = 'center'; c.fillStyle = '#f5c945'; c.font = F(800, 40);
  c.fillText('— ' + String(o.name || 'عميل'), W / 2, by + bh - 60);
  // صورة المنتج واسمه
  let y = by + bh + 26;
  if (o.img) {
    const im = await pstImg(o.img);
    if (im) {
      const side = 176, ix = 90;
      c.save(); pstRR(c, ix, y, side, side, 32); c.clip();
      const k = Math.max(side / im.naturalWidth, side / im.naturalHeight);
      c.drawImage(im, ix + (side - im.naturalWidth * k) / 2, y + (side - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
      c.restore();
      c.strokeStyle = 'rgba(245,201,69,.5)'; c.lineWidth = 3; pstRR(c, ix, y, side, side, 32); c.stroke();
      if (o.product) {
        c.textAlign = 'right'; c.fillStyle = '#dbe6f0'; c.font = F(700, 38);
        wrapTxt(c, o.product, W - 90, y + 78, 620, 50, 2);
      }
      y += side + 20;
    }
  }
  // الشريط الذهبي
  const bh2 = 108, by2 = H - 190;
  const gg = c.createLinearGradient(0, by2, 0, by2 + bh2); gg.addColorStop(0, '#f5c945'); gg.addColorStop(1, '#d9a93a');
  c.fillStyle = gg; pstRR(c, 70, by2, W - 140, bh2, 30); c.fill();
  c.textAlign = 'center'; c.fillStyle = '#071b31'; c.font = F(900, 46);
  c.fillText('اطلبه دلوقتي من منظفات القبطان', W / 2, by2 + 70);
  c.fillStyle = '#8fa3b6'; c.font = F(600, 30);
  c.fillText('توصيل داخل الفيوم', W / 2, H - 44);
  return cv;
}
function revPostText(o) {
  const L = [];
  L.push('⭐ ' + (o.rating ? o.rating + ' نجوم' : 'رأي عميل') + ' من ' + (o.name || 'عميل'));
  if (o.comment) L.push('«' + o.comment + '»');
  if (o.product) L.push('🛒 ' + o.product);
  L.push('');
  L.push('📞 اطلبه دلوقتي من منظفات القبطان — توصيل لباب البيت في الفيوم');
  L.push('🔗 https://qobtan.github.io');
  L.push('');
  L.push('#منظفات_القبطان #الفيوم #تنظيف #منظفات');
  return L.join('\n');
}
async function makeRevPost(rev) {
  if (!rev) return;
  let prodId = null, prodName = '';
  if (rev.order_id) {
    const os = await revOrders();
    const od = os.find(x => +x.id === +rev.order_id);
    const it = od && od.items && od.items[0];
    if (it) { prodId = it.id; prodName = String(it.name || '').replace(/\s*\(.*$/, ''); }
  }
  const img = prodId ? await fullImg(prodId).catch(() => '') : '';
  const cv = await drawReviewImg({ name: rev.name, rating: rev.rating, comment: rev.comment || '', img, product: prodName, logo: 'logo.jpg' });
  const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
  if (!blob) { toast('مش قادر أجهّز الصورة', true); return; }
  postModal(URL.createObjectURL(blob), 'review-' + (rev.name || 'customer'), blob, revPostText({ name: rev.name, rating: rev.rating, comment: rev.comment, product: prodName }));
}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-rvpost],[data-rvposto]'); if (!b) return;
  const key = b.dataset.rvpost ? 'r' + b.dataset.rvpost : 'o' + b.dataset.rvposto;
  const rev = RVPOST[key]; if (!rev) return;
  const old = b.textContent; b.disabled = true; b.textContent = 'بيتجهّز...';
  try { await makeRevPost(rev); } catch (err) { toast('مش قادر أجهّز البوست: ' + ((err && err.message) || ''), true); }
  finally { b.disabled = false; b.textContent = old; }
});

/* ===== ربح النهاردة في الهيدر ===== */
async function loadHeadProfit() {
  const btn = $('#hdprof'); if (!btn) return;
  const today = cairoDay(new Date());
  const [o, rr, ee] = await Promise.all([
    rpc('admin_list_orders', { p_pin: PIN }).catch(() => null),
    rpc('admin_recipes_all', { p_pin: PIN }).catch(() => null),
    rpc('admin_get_expenses', { p_pin: PIN }).catch(() => null)
  ]);
  if (!o || !o.ok || !Array.isArray(o.data)) { btn.hidden = true; return; }
  const recs = (rr && rr.ok && rr.data && rr.data.ok && Array.isArray(rr.data.data)) ? rr.data.data : [];
  const rc = {}; let anyRecipe = 0;
  recs.forEach(p => { if (+p.items > 0) { rc[String(p.product_id)] = +p.cost; anyRecipe++; } });
  const exp = (ee && ee.ok && Array.isArray(ee.data)) ? ee.data : [];
  const expToday = exp.filter(x => String(x.day) === today).reduce((s, x) => s + (+x.amount || 0), 0);
  let sales = 0, cost = 0, missing = 0, n = 0;
  o.data.forEach(or => {
    if (cairoDay(or.created_at) !== today || or.status !== 'delivered') return;
    n++;
    (or.items || []).forEach(i => {
      const q = +i.qty || 0; sales += q * (+i.price || 0);
      const c = rc[String(i.id)];
      if (c === undefined) missing++; else cost += q * c;
    });
  });
  const val = $('#hdp-val'), lbl = $('#hdp-lbl'), note = $('#hdp-note');
  btn.hidden = false; btn.classList.remove('good', 'bad');
  if (!anyRecipe) {
    lbl.textContent = 'مبيعات النهاردة';
    val.textContent = egp(sales);
    note.textContent = n ? n + ' طلب اتسلّم' : 'لسه مفيش طلبات اتسلّمت النهاردة';
    if (n) note.textContent += ' · سجّل تكلفة الخامات عشان يبان الربح';
    return;
  }
  const net = sales - cost - expToday;
  lbl.textContent = 'ربح النهاردة';
  val.textContent = egp(net);
  btn.classList.add(net < 0 ? 'bad' : 'good');
  let nt = n ? (n + ' طلب · مبيعات ' + egp(sales)) : 'لسه مفيش طلبات اتسلّمت النهاردة';
  if (expToday > 0) nt += ' · مصاريف ' + egp(expToday);
  if (missing > 0) nt = '⚠️ ناقص تكلفة ' + missing + ' صنف · ' + nt;
  note.textContent = nt;
}

/* ===== أسعار الخامات والتكلفة ===== */
let MITEMS = [], MMARGIN = 20, MALERTS = [], RECS = [], RECROWS = [], RECP = null;
const fmtDT = t => { try { const d = new Date(t); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(t).slice(0, 10); } };
const fmtD = t => { try { return new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return String(t).slice(0, 10); } };

async function loadPrices() {
  const box = $('#prbox'); if (!box) return;
  box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const [r, al] = await Promise.all([rpc('admin_mat_list', { p_pin: PIN }).catch(() => null), rpc('admin_mat_alerts', { p_pin: PIN }).catch(() => null)]);
  const d = (r && r.ok && r.data) || null;
  if (!d || !d.ok) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  MITEMS = d.data || []; MMARGIN = +d.margin || 20; MALERTS = (al && al.ok && al.data && Array.isArray(al.data.data)) ? al.data.data : [];
  renderPrices();
}
function renderPrices() {
  const box = $('#prbox'); if (!box) return;
  const alerts = MALERTS.length ? `<div class="pcard alertcard"><b>🔔 تغيّرات في الأسعار</b>${MALERTS.map(a => `<div class="alrow">${esc(a.body)}</div>`).join('')}<button class="abtn sec" type="button" id="al-ok">تمام، شفتها</button></div>` : '';
  const list = MITEMS.length ? MITEMS.map(m => {
    const h = m.hist || []; const prev = h.length > 1 ? +h[1].price : null;
    const up = prev !== null && +m.price > prev;
    return `<div class="pcard mat" data-mat="${m.id}">
      <div class="mh" data-mtoggle="${m.id}"><b>${esc(m.name)}</b><span class="mprice">${nf(+m.price)} ج / ${esc(m.unit || 'كيلو')}</span></div>
      <div class="msub">آخر تحديث: ${fmtD(m.updated_at)}${prev !== null ? ' · قبل كده ' + nf(prev) + ' ج ' + (up ? '📈' : '📉') : ''}${m.supplier ? ' · المورّد: ' + esc(m.supplier) : ''}</div>
      <div class="mped" id="mp-${m.id}" hidden><input type="number" inputmode="decimal" min="0" step="0.01" value="${+m.price}" id="mpv-${m.id}"><button class="abtn" type="button" data-mpsave="${m.id}">حفظ السعر</button></div>
      ${h.length ? `<details class="mlog"><summary>سجل السعر (${h.length})</summary>${h.map(x => `<div class="crow"><div class="cn">${nf(+x.price)} ج <small>${fmtDT(x.at)}</small></div></div>`).join('')}</details>` : ''}
    </div>`;
  }).join('') : '<div class="pempty">لسه مفيش خامات. زوّد أول خامة من تحت 👇</div>';
  box.innerHTML = alerts + `<div class="pcard"><div class="mh"><b>💵 أسعار الخامات</b></div><div class="msub">دوس على اسم الخامة تكتب سعرها الجديد — التكلفة بتتحدّث لوحدها</div></div>${list}
  <details class="pcard matform" id="newmat"><summary>+ خامة جديدة</summary>
    <label class="lbl">اسم الخامة</label><input type="text" id="nm-name" placeholder="مثال: سلفونيك، عطر ليمون، أكياس">
    <label class="lbl">الوحدة</label><select id="nm-unit"><option value="كيلو">كيلو</option><option value="لتر">لتر</option><option value="عبوة">عبوة</option><option value="عدد">عدد</option></select>
    <label class="lbl">السعر للوحدة (جنيه)</label><input type="number" inputmode="decimal" min="0" step="0.01" id="nm-price">
    <label class="lbl">المورّد — اختياري</label><input type="text" id="nm-sup">
    <button class="abtn" type="button" id="nm-save">حفظ الخامة</button><div class="msg" id="nm-msg"></div>
  </details>
  <div class="pcard"><label class="lbl" style="margin-top:0">أقل ربح مقبول (%) — لو ربح منتج قلّ عن كده يظهرلك تحذير</label>
  <div class="mped"><input type="number" inputmode="decimal" min="0" max="100" value="${MMARGIN}" id="mm-val"><button class="abtn" type="button" id="mm-save">حفظ</button></div><div class="msg" id="mm-msg"></div></div>`;
}
async function loadCalc() {
  const box = $('#calcbox'); if (!box) return;
  box.innerHTML = '<div class="hint2">بيحسب...</div>';
  const r = await rpc('admin_recipes_all', { p_pin: PIN }).catch(() => null);
  const d = (r && r.ok && r.data) || null;
  if (!d || !d.ok) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  RECS = d.data || []; MMARGIN = +d.margin || 20; CPK = +d.cpk || 0; BNAME = d.batch || '';
  const withRec = RECS.filter(p => +p.items > 0); const low = withRec.filter(p => +p.margin < MMARGIN);
  box.innerHTML = `<div class="pcard"><div class="mh"><b>🧮 تكلفة المنتجات</b><span class="mprice">${withRec.length} متسجّل</span></div><div class="msub">دوس على المنتج تكتب مكوناته — التكلفة والربح بيتحسبوا لوحدهم</div></div>
  ${low.length ? `<div class="pcard alertcard"><b>⚠️ ربحها قلّ عن ${MMARGIN}%</b>${low.map(p => `<div class="alrow">${esc(p.name)} — ربح ${p.margin}% (${nf(+p.profit)} ج)</div>`).join('')}</div>` : ''}
  <div class="plist">${RECS.map(p => `<button class="pli" type="button" data-rec="${p.product_id}"><span class="pn">${esc(p.name)}<small>يتبيع ${nf(+p.sell)} ج · التكلفة ${+p.items > 0 ? nf(+p.cost) + ' ج' : '—'} · الربح ${+p.items > 0 ? nf(+p.profit) + ' ج (' + p.margin + '%)' : 'لسه مفيش تركيبة'}</small></span>${(+p.items > 0 && +p.margin < MMARGIN) ? '<b class="lowtag">⚠️</b>' : '<i>‹</i>'}</button>`).join('')}</div>`;
}
async function openRecipe(pid) {
  const p = RECS.find(x => String(x.product_id) === String(pid)); if (!p) return;
  const r = await rpc('admin_recipe_get', { p_pin: PIN, p_product: +pid }).catch(() => null);
  if (!r || !r.ok || !r.data || !r.data.ok) { toast('مش قادر أحمّل التركيبة', true); return; }
  RECP = p; RECROWS = (r.data.data || []).map(x => ({ mat_id: +x.mat_id, name: x.name, unit: x.unit, price: +x.price, qty: +x.qty }));
  RECPACK = (p.pack || []).map(x => ({ name: x.name || '', price: +x.price || 0 }));
  if (p.mode === 'mats') RECMODE = 'mats'; else if (p.mode === 'batch') RECMODE = 'batch';
  let o = $('#redx'); if (!o) { o = document.createElement('div'); o.id = 'redx'; document.body.appendChild(o); }
  o.hidden = false; document.body.style.overflow = 'hidden'; o.scrollTop = 0; renderRecipe();
}
const recipeCost = () => RECROWS.reduce((s, r) => s + (+r.qty) * (+r.price), 0);
let RECMODE = 'batch';
function renderRecipe() {
  const o = $('#redx'); const p = RECP; const sell = +p.sell || 0;
  const w = +p.weight || 0; const pack = RECPACK || [];
  const packSum = pack.reduce((s, x) => s + (+x.price || 0), 0);
  const cost = RECMODE === 'batch' ? Math.round((w * CPK + packSum) * 100) / 100 : recipeCost();
  const profit = sell - cost; const mg = sell > 0 ? Math.round(profit * 1000 / sell) / 10 : 0;
  const segs = `<div class="seg" style="margin-bottom:10px"><button type="button" class="${RECMODE === 'batch' ? 'on' : ''}" data-rmode="batch">🧪 بالدفعة</button><button type="button" class="${RECMODE === 'mats' ? 'on' : ''}" data-rmode="mats">🧴 خامة خامة</button></div>`;
  let body;
  if (RECMODE === 'batch') {
    const rows = pack.map((x, i) => `<div class="rrow"><div class="rn">${esc(x.name || 'تغليف')}<small>سعر الوحدة</small></div><input type="number" inputmode="decimal" min="0" step="0.01" value="${+x.price || 0}" data-pk="${i}"><button type="button" class="rx" data-pkdel="${i}">✕</button></div>`).join('');
    body = `<div class="msub">تكلفة الكيلو ${CPK ? nf(CPK) + ' ج' : 'لسه مفيش دفعة مسجلة'}${BNAME ? ' (دفعة: ' + esc(BNAME) + ')' : ''}</div>
      <label class="lbl" style="margin-top:0">الوزن اللي المنتج بياخده من الدفعة (كيلو)</label>
      <div class="mped"><input type="number" inputmode="decimal" min="0" step="0.1" value="${w || ''}" id="r-weight" placeholder="مثال: 4 أو 1"><button class="abtn sec" type="button" id="r-wq" data-w="4">4 ك</button><button class="abtn sec" type="button" id="r-wq" data-w="1">1 ك</button></div>
      <label class="lbl">التغليف (ازازة/جركن + استيكر)</label>
      ${rows || '<div class="pempty">لسه مفيش تغليف — زوّده من تحت</div>'}
      <div class="mped"><input type="text" id="r-pkname" placeholder="اسم التغليف (استيكر)"><input type="number" inputmode="decimal" min="0" step="0.01" id="r-pkprice" placeholder="السعر" style="width:90px"><button class="abtn sec" type="button" id="r-pkadd">+</button></div>`;
  } else {
    const rows = RECROWS.map((r, i) => `<div class="rrow"><div class="rn">${esc(r.name)}<small>${nf(+r.price)} ج / ${esc(r.unit || '')}</small></div><input type="number" inputmode="decimal" min="0" step="0.01" value="${r.qty}" data-rq="${i}"><button type="button" class="rx" data-rdel="${i}">✕</button></div>`).join('');
    const opts = MITEMS.map(m => `<option value="${m.id}">${esc(m.name)} — ${nf(+m.price)} ج/${esc(m.unit || '')}</option>`).join('');
    body = `<div class="msub">الكمية بالوحدة بتاعة الخامة (مثال: 0.05 كيلو = ٥٠ جرام)</div>
      ${rows || '<div class="pempty">لسه مفيش خامات في التركيبة</div>'}
      <label class="lbl">زوّد خامة</label>
      <div class="mped"><select id="r-add">${opts || '<option value="">مفيش خامات — زوّدها من تاب الأسعار</option>'}</select><input type="number" inputmode="decimal" min="0" step="0.01" id="r-qty" placeholder="الكمية" style="width:88px"></div>
      <button class="abtn sec" type="button" id="r-addbtn">+ زوّد للتركيبة</button>`;
  }
  o.innerHTML = `<div class="phead"><button type="button" id="rclose">‹ رجوع</button></div>
  <div class="pcard"><div class="mh"><b>${esc(p.name)}</b><span class="mprice">يتبيع بـ ${nf(sell)} ج</span></div>
  ${segs}${body}
  <div class="rtot"><span>تكلفة الوحدة</span><b id="r-cost">${nf(cost)} ج</b></div>
  <div class="rtot"><span>الربح</span><b id="r-profit">${nf(profit)} ج${sell > 0 ? ' (' + mg + '%)' : ''}</b></div>
  <div id="r-warn">${(sell > 0 && mg < MMARGIN && cost > 0) ? `<div class="msg err">⚠️ ربح ${esc(p.name)} ${mg}% — أقل من ${MMARGIN}% اللي حددته</div>` : ''}</div>
  <button class="abtn" type="button" id="r-save">حفظ التركيبة</button><div class="msg" id="r-msg"></div></div>`;
}
function closeRecipe() { const o = $('#redx'); if (o) o.hidden = true; document.body.style.overflow = ''; loadCalc(); }
function updRecipeTotals() {
  let cost;
  if (RECMODE === 'batch') { const w = +($('#r-weight') || {}).value || 0; const ps = (RECPACK || []).reduce((s, x) => s + (+x.price || 0), 0); cost = Math.round((w * CPK + ps) * 100) / 100; if (RECP) RECP.weight = w; }
  else cost = recipeCost();
  const sell = +(RECP && RECP.sell) || 0; const profit = sell - cost; const mg = sell > 0 ? Math.round(profit * 1000 / sell) / 10 : 0;
  const c = $('#r-cost'), pr = $('#r-profit'), w = $('#r-warn'); if (!c || !pr) return;
  c.textContent = nf(cost) + ' ج'; pr.textContent = nf(profit) + ' ج' + (sell > 0 ? ' (' + mg + '%)' : '');
  if (w) w.innerHTML = (sell > 0 && mg < MMARGIN) ? `<div class="msg err">⚠️ ربح ${mg}% — أقل من ${MMARGIN}% اللي حددته</div>` : '';
}
document.addEventListener('input', e => {
  const t = e.target; if (!t || !t.dataset) return;
  if (t.dataset.rq !== undefined && RECROWS[+t.dataset.rq]) { RECROWS[+t.dataset.rq].qty = +t.value || 0; updRecipeTotals(); }
  if (t.dataset.pk !== undefined && RECPACK[+t.dataset.pk]) { RECPACK[+t.dataset.pk].price = +t.value || 0; updRecipeTotals(); }
  if (t.id === 'r-weight') updRecipeTotals();
});
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const rs = t.closest('[data-rs]');
  if (rs) {
    const v = rs.dataset.rs;
    document.querySelectorAll('[data-rs]').forEach(x => x.classList.toggle('on', x.dataset.rs === v));
    if ($('#calcbox')) $('#calcbox').hidden = v !== 'calc';
    if ($('#notesbox')) $('#notesbox').hidden = v !== 'notes';
    if (v === 'calc') loadCalc(); else loadNotes();
    return;
  }
  const tg = t.closest('[data-mtoggle]');
  if (tg) { const b = $('#mp-' + tg.dataset.mtoggle); if (b) { b.hidden = !b.hidden; if (!b.hidden) { const i = $('#mpv-' + tg.dataset.mtoggle); if (i) { i.focus(); i.select(); } } } return; }
  const sv = t.closest('[data-mpsave]');
  if (sv) {
    const id = +sv.dataset.mpsave; const inp = $('#mpv-' + id); const val = inp ? +inp.value : NaN;
    if (!(val >= 0)) { toast('اكتب سعر صح', true); return; }
    sv.disabled = true;
    const r = await rpc('admin_mat_price', { p_pin: PIN, p_id: id, p_price: val }).catch(() => null);
    sv.disabled = false;
    if (!r || !r.ok || !r.data || !r.data.ok) { toast('مش قادر يحفظ السعر', true); return; }
    const imp = r.data.impact || [];
    if (imp.length) { const a = imp[0]; toast('اتحفظ ✅ — تكلفة ' + a.name + ' بقت ' + nf(+a.new_cost) + ' ج'); }
    else toast('اتحفظ ✅');
    await loadPrices(); if (RECS.length) loadCalc();
    return;
  }
  if (t.id === 'al-ok') { await rpc('admin_mat_alerts_seen', { p_pin: PIN }).catch(() => null); MALERTS = []; renderPrices(); return; }
  if (t.id === 'nm-save') {
    const m = $('#nm-msg'); const nm = $('#nm-name').value.trim(); const un = $('#nm-unit').value; const pr = +$('#nm-price').value || 0; const sp = $('#nm-sup').value.trim();
    if (!nm) { m.className = 'msg err'; m.textContent = 'اكتب اسم الخامة'; return; }
    m.className = 'msg'; m.textContent = 'بيحفظ...';
    const r = await rpc('admin_mat_save', { p_pin: PIN, p_id: null, p_name: nm, p_unit: un, p_supplier: sp || null }).catch(() => null);
    if (!r || !r.ok || !r.data || !r.data.ok) { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; return; }
    if (pr > 0) await rpc('admin_mat_price', { p_pin: PIN, p_id: r.data.data, p_price: pr }).catch(() => null);
    await loadPrices(); toast('اتضافت ✅'); return;
  }
  if (t.id === 'mm-save') {
    const v = +$('#mm-val').value; const m = $('#mm-msg');
    if (!(v >= 0)) { m.className = 'msg err'; m.textContent = 'اكتب رقم'; return; }
    const r = await rpc('admin_mat_margin', { p_pin: PIN, p_val: String(v) }).catch(() => null);
    if (r && r.ok && r.data && r.data.ok) { MMARGIN = v; m.className = 'msg ok'; m.textContent = '✅ اتحفظ'; loadCalc(); } else { m.className = 'msg err'; m.textContent = 'فشل الحفظ'; }
    return;
  }
  const rm = t.closest('[data-rmode]');
  if (rm) { RECMODE = rm.dataset.rmode; if (RECP) RECP.mode = RECMODE; renderRecipe(); return; }
  if (t.dataset && t.dataset.w) { const wi = $('#r-weight'); if (wi) wi.value = t.dataset.w; if (RECP) RECP.weight = +t.dataset.w; updRecipeTotals(); return; }
  if (t.id === 'r-pkadd') { const n = ($('#r-pkname').value || '').trim() || 'تغليف'; const pr = +$('#r-pkprice').value || 0; if (!(pr > 0)) { toast('اكتب سعر التغليف', true); return; } RECPACK.push({ name: n, price: pr }); if (RECP) RECP.pack = RECPACK; renderRecipe(); return; }
  const pkd = t.closest('[data-pkdel]');
  if (pkd) { RECPACK.splice(+pkd.dataset.pkdel, 1); if (RECP) RECP.pack = RECPACK; renderRecipe(); return; }
  if (t.id === 'nb-save') {
    const m = $('#nb-msg'); const nm = ($('#nb-name').value || '').trim(); const wt = +$('#nb-weight').value || 0; const cs = +$('#nb-cost').value || 0;
    if (!(wt > 0)) { m.className = 'msg err'; m.textContent = 'اكتب وزن الدفعة'; return; }
    m.className = 'msg'; m.textContent = 'بيحفظ...';
    const r = await rpc('admin_batch_save', { p_pin: PIN, p_id: null, p_name: nm, p_weight: wt, p_cost: cs }).catch(() => null);
    if (r && r.ok && r.data && r.data.ok) { toast('اتحفظت الدفعة ✅ — تكلفة الكيلو ' + nf(Math.round(cs / wt * 100) / 100) + ' ج'); await loadBatches(); }
    else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; }
    return;
  }
  const rc = t.closest('[data-rec]');
  if (rc) { openRecipe(rc.dataset.rec); return; }
  if (t.id === 'rclose') { closeRecipe(); return; }
  if (t.id === 'r-addbtn') {
    const sel = $('#r-add'); const q = $('#r-qty'); if (!sel || !sel.value) { toast('زوّد خامات الأول من تاب الأسعار', true); return; }
    const id = +sel.value; const qty = +q.value || 0; if (!(qty > 0)) { toast('اكتب الكمية', true); return; }
    const m = MITEMS.find(x => +x.id === id); if (!m) return;
    const ex = RECROWS.find(x => +x.mat_id === id);
    if (ex) ex.qty = Math.round((ex.qty + qty) * 1000) / 1000; else RECROWS.push({ mat_id: id, name: m.name, unit: m.unit, price: +m.price, qty: qty });
    renderRecipe(); return;
  }
  const rd = t.closest('[data-rdel]');
  if (rd) { RECROWS.splice(+rd.dataset.rdel, 1); renderRecipe(); return; }
  if (t.id === 'r-save') {
    const m = $('#r-msg'); m.className = 'msg'; m.textContent = 'بيحفظ...';
    let r;
    if (RECMODE === 'batch') {
      const wt = +($('#r-weight') || {}).value || 0; const pack = (RECPACK || []).filter(x => (+x.price || 0) > 0);
      r = await rpc('admin_cost_set', { p_pin: PIN, p_product: +RECP.product_id, p_weight: wt, p_pack: pack }).catch(() => null);
    } else {
      const rows = RECROWS.filter(x => +x.qty > 0).map(x => ({ mat_id: x.mat_id, qty: +x.qty }));
      r = await rpc('admin_recipe_set', { p_pin: PIN, p_product: +RECP.product_id, p_rows: rows }).catch(() => null);
    }
    if (r && r.ok && r.data && r.data.ok) { toast('اتحفظت التركيبة ✅'); closeRecipe(); } else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; }
    return;
  }
});

/* ===== الدفعات (تكلفة الكيلو) ===== */
let BATCHES = [], CPK = 0, BNAME = '', RECPACK = [];
async function loadBatches() {
  const box = $('#btbox'); if (!box) return;
  box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const [r, rr] = await Promise.all([rpc('admin_batch_list', { p_pin: PIN }).catch(() => null), rpc('admin_recipes_all', { p_pin: PIN }).catch(() => null)]);
  const d = (r && r.ok && r.data) || null;
  if (!d || !d.ok) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  BATCHES = d.data || [];
  if (rr && rr.ok && rr.data && rr.data.ok) { CPK = +rr.data.cpk || 0; BNAME = rr.data.batch || ''; }
  renderBatches();
}
function renderBatches() {
  const box = $('#btbox'); if (!box) return;
  const list = BATCHES.length ? BATCHES.map(b => `<div class="pcard mat"><div class="mh"><b>${esc(b.name || 'دفعة')}</b><span class="mprice">${nf(+b.cpk)} ج / كيلو</span></div>
    <div class="msub">وزنها ${nf(+b.weight)} كيلو · تكلفة خاماتها ${egp(+b.cost)} · ${fmtD(b.at)}</div></div>`).join('')
    : '<div class="pempty">لسه مفيش دفعات. سجّل أول دفعة من تحت 👇</div>';
  box.innerHTML = `<div class="pcard"><div class="mh"><b>🧪 الدفعات</b><span class="mprice">${CPK ? nf(CPK) + ' ج / كيلو' : '—'}</span></div>
    <div class="msub">اجمع تكلفة الخامات اللي دخلت البرميل واكتب وزن البرميل — التطبيق يقسم ويطلع تكلفة الكيلو، وكل المنتجات بتحسب عليها.</div></div>
    ${list}
    <details class="pcard matform" id="newbatch"><summary>+ دفعة جديدة</summary>
      <label class="lbl">اسم الدفعة</label><input type="text" id="nb-name" placeholder="مثال: بريل ليمون — يناير">
      <label class="lbl">وزن الدفعة (كيلو)</label><input type="number" inputmode="decimal" min="1" step="1" id="nb-weight" value="120">
      <label class="lbl">إجمالي تكلفة الخامات (جنيه)</label><input type="number" inputmode="decimal" min="0" step="0.01" id="nb-cost">
      <button class="abtn" type="button" id="nb-save">حفظ الدفعة</button><div class="msg" id="nb-msg"></div>
      <div class="msub" id="nb-prev"></div>
    </details>`;
  const c = $('#nb-cost'), w = $('#nb-weight'), pv = $('#nb-prev');
  const upd = () => { const cc = +c.value || 0, ww = +w.value || 0; pv.textContent = (cc > 0 && ww > 0) ? ('تكلفة الكيلو = ' + nf(Math.round(cc / ww * 100) / 100) + ' ج') : ''; };
  if (c) c.addEventListener('input', upd); if (w) w.addEventListener('input', upd);
}

/* ===== التركيبات (ملحوظات) ===== */
let NOTES = [];
async function loadNotes() {
  const r = await rpc('admin_get_notes', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { $('#notesbox').innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  NOTES = r.data; renderNotes();
}
function renderNotes() {
  const q = (($('#nsearch') || {}).value || '').trim().toLowerCase();
  const list = NOTES.filter(n => String(n.title || '').charAt(0) !== '#').filter(n => !q || (n.title + ' ' + n.body).toLowerCase().includes(q));
  const keep = !!$('#nsearch');
  const head = `<div class="ptools"><input type="search" id="nsearch" placeholder="🔍 دوّر في التركيبات" value="${esc(q)}"><button class="abtn sec" id="nnew" type="button">+ تركيبة</button></div>`;
  const body = list.length ? list.map(n => `<button class="pli nli" type="button" data-note="${n.id}"><span class="pn">${esc(n.title)}<small>${esc(String(n.body).split('\n').filter(Boolean).slice(0, 2).join(' · ').slice(0, 90))}</small></span><i>‹</i></button>`).join('') : '<div class="pempty">لسه مفيش تركيبات. دوس "+ تركيبة" واكتب أول واحدة.</div>';
  if (keep && document.activeElement && document.activeElement.id === 'nsearch') { $('#nlist').innerHTML = body; return; }
  $('#notesbox').innerHTML = head + '<div class="plist" id="nlist">' + body + '</div>';
}
function openNote(id) {
  const n = id ? NOTES.find(x => x.id === id) : { id: null, title: '', body: '' }; if (!n) return;
  let o = $('#nedit'); if (!o) { o = document.createElement('div'); o.id = 'nedit'; o.className = 'ovl'; document.body.appendChild(o); }
  o.innerHTML = `<div class="phead"><button type="button" id="nclose">‹ رجوع للتركيبات</button></div><div class="pcard" data-nid="${n.id || ''}">
    <label class="lbl" style="margin-top:0">اسم التركيبة</label><input type="text" id="n-title" value="${esc(n.title)}" placeholder="مثال: تركيبة بريل ليمون">
    <label class="lbl">المكونات والكميات والخطوات</label><textarea id="n-body" rows="14" placeholder="اكتب المكونات والكميات وطريقة التحضير هنا...">${esc(n.body)}</textarea>
    <button class="abtn" type="button" id="n-save">حفظ</button>${n.id ? '<button class="abtn danger" type="button" id="n-del">حذف التركيبة</button>' : ''}<div class="msg" id="n-msg"></div></div>`;
  o.hidden = false; o.scrollTop = 0; document.body.style.overflow = 'hidden';
}
function closeNote() { const o = $('#nedit'); if (o) o.hidden = true; document.body.style.overflow = ''; renderNotes(); }
document.addEventListener('input', e => { if (e.target.id === 'nsearch') renderNotes(); });
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const sw = t.closest('[data-ms]'); if (sw) { setMS(sw.dataset.ms); return; }
  if (t.id === 'nnew') { openNote(null); return; }
  const nb = t.closest('[data-note]'); if (nb) { openNote(+nb.dataset.note); return; }
  if (t.id === 'nclose') { closeNote(); return; }
  if (t.id === 'n-save') {
    const id = $('#nedit .pcard').dataset.nid; const title = $('#n-title').value.trim(); const m = $('#n-msg');
    if (!title) { m.className = 'msg err'; m.textContent = 'اكتب اسم التركيبة'; return; }
    m.className = 'msg'; m.textContent = 'بيحفظ...';
    const r = await rpc('admin_save_note', { p_pin: PIN, p_id: id ? +id : null, p_title: title, p_body: $('#n-body').value }).catch(() => null);
    if (r && r.ok && r.data) { m.className = 'msg ok'; m.textContent = '✅ اتحفظت'; $('#nedit .pcard').dataset.nid = r.data; await loadNotes(); } else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; }
    return;
  }
  if (t.id === 'n-del') { if (!confirm('تمسح التركيبة دي نهائي؟')) return; const id = +$('#nedit .pcard').dataset.nid; const r = await rpc('admin_del_note', { p_pin: PIN, p_id: id }).catch(() => null); if (r && r.ok) { await loadNotes(); closeNote(); } }
});
function setMS(v) {
  $('#matbox').hidden = v !== 'mat'; $('#recbox').hidden = v !== 'rec'; if ($('#prbox')) $('#prbox').hidden = v !== 'price';
  document.querySelectorAll('[data-ms]').forEach(b => b.classList.toggle('on', b.dataset.ms === v));
  if ($('#btbox')) $('#btbox').hidden = v !== 'batch';
  if (v === 'rec') loadCalc(); else if (v === 'price') loadPrices(); else if (v === 'batch') loadBatches(); else loadMats();
}

/* ===== فاتورة ===== */
const invUrl = o => 'https://qobtan.github.io/invoice.html?id=' + o.id + '&t=' + o.token;
function waInv(o) {
  let n = String(o.phone).replace(/\D/g, ''); if (n.startsWith('00')) n = n.slice(2); if (n.startsWith('0')) n = '20' + n.slice(1);
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent('أهلاً ' + o.customer_name + '، دي فاتورة طلبك رقم ' + (o.order_no || o.id) + ' من منظفات القبطان:\n' + invUrl(o) + '\nشكراً لثقتك 🌹');
}
/* ===== العملاء ===== */
async function loadCustomers() {
  const box = $('#custbox'); box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_list_orders', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  ORDS = r.data; renderCustomers();
}
function custGroups() {
  const g = {};
  ORDS.filter(o => o.status !== 'canceled').forEach(o => {
    const k = String(o.phone).replace(/\D/g, '').slice(-10) || String(o.customer_name);
    const x = g[k] || (g[k] = { name: o.customer_name, phone: o.phone, n: 0, spent: 0, last: o.created_at, o: o });
    x.n++; x.spent += +o.total || 0; if (o.created_at > x.last) { x.last = o.created_at; x.name = o.customer_name; x.o = o; }
  });
  return Object.values(g).sort((p, q) => q.spent - p.spent);
}
function renderCustomers() {
  const all = custGroups(); const qv = (($('#csearch') || {}).value || '').trim().toLowerCase();
  const list = all.filter(c => !qv || (c.name + ' ' + c.phone).toLowerCase().includes(qv));
  const rep = all.filter(c => c.n > 1).length;
  const fd = s => new Date(s).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  const medal = i => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '';
  const body = list.length ? list.map(c => { const i = all.indexOf(c); return `<div class="pcard cust"><div class="mh"><b>${medal(i)} ${esc(c.name)}</b><span class="mrem">${c.n} طلب</span></div>
    <div class="msub">اشترى بـ ${egp(c.spent)} · آخر طلب ${esc(fd(c.last))}${c.n > 1 ? ' · عميل راجع 🔁' : ''}</div>
    <div class="oc-ct"><a class="ob call" href="tel:${esc(c.phone)}">📞 ${esc(c.phone)}</a><a class="ob wa2" href="${esc(waCust(c.phone, c.o))}">واتساب</a><button type="button" class="ob" data-prom-cust="${esc(c.phone)}" data-nm="${esc(c.name)}" style="flex:1;background:#fdf3d2;color:#0b2a4a;border:1px solid #f5c945">🤝 وعد</button></div></div>`; }).join('') : '<div class="pempty">مفيش عملاء لسه. أول ما حد يطلب هيظهر هنا.</div>';
  if ($('#csearch') && document.activeElement && document.activeElement.id === 'csearch') { $('#clist').innerHTML = body; return; }
  $('#custbox').innerHTML = `<div class="pgrid"><div class="pst"><span>عدد العملاء</span><b>${all.length}</b></div><div class="pst"><span>رجعوا طلبوا تاني</span><b>${rep}</b></div></div>
  <div class="ptools"><input type="search" id="csearch" placeholder="🔍 دوّر باسم أو رقم" value="${esc(qv)}"></div><div id="clist">${body}</div>`;
}
document.addEventListener('input', e => { if (e.target.id === 'csearch') renderCustomers(); });
/* ===== المصروفات ===== */
const EK = { delivery: ['🚚', 'توصيل'], rent: ['🏠', 'إيجار'], salary: ['👷', 'مرتبات'], other: ['📎', 'أخرى'] };
let EKSEL = 'rent';
async function loadExp() {
  const r = await rpc('admin_get_expenses', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { $('#expbox').innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  EXP = r.data; renderExp();
}
function renderExp() {
  const mk = todayK().slice(0, 7); const mon = EXP.filter(x => String(x.day).slice(0, 7) === mk);
  const tot = mon.reduce((s, x) => s + +x.amount, 0);
  const by = Object.keys(EK).map(k => [k, mon.filter(x => x.kind === k).reduce((s, x) => s + +x.amount, 0)]).filter(x => x[1] > 0);
  $('#expbox').innerHTML = `<div class="pgrid"><div class="pst"><span>مصروفات الشهر ده</span><b>${egp(tot)}</b></div><div class="pst"><span>بتتخصم من المكسب</span><b>تلقائي</b></div></div>
  ${by.length ? '<div class="msub" style="margin:0 4px 8px">' + by.map(x => EK[x[0]][0] + ' ' + EK[x[0]][1] + ': ' + egp(x[1])).join(' · ') + '</div>' : ''}
  <details class="pcard matform" open><summary>+ تسجيل مصروف</summary>
    <div class="ochips" id="ek">${Object.keys(EK).map(k => `<button type="button" class="ochip ${EKSEL === k ? 'on' : ''}" data-ek="${k}">${EK[k][0]} ${EK[k][1]}</button>`).join('')}</div>
    <label class="lbl">المبلغ (ج.م)</label><input type="number" inputmode="decimal" min="0" id="e-amt">
    <label class="lbl">ملاحظة — اختياري</label><input type="text" id="e-note" placeholder="مثال: إيجار المحل، مرتب أحمد">
    <label class="lbl">التاريخ</label><input type="date" id="e-day" value="${todayK()}">
    <div class="hint2" style="margin-top:6px">خدمة التوصيل بتاعة شركة التوصيل مش مصروف عليك، فمش محسوبة في الأرباح. سجّل هنا بس المصروفات اللي بتدفعها فعلاً.</div>
    <button class="abtn" type="button" id="e-save">حفظ المصروف</button><div class="msg" id="e-msg"></div></details>
  <div class="pcard">${EXP.length ? EXP.slice(0, 60).map(x => `<div class="crow"><div class="cn">${EK[x.kind][0]} ${EK[x.kind][1]} · ${egp(+x.amount)}<small>${esc(String(x.day))}${x.note ? ' · ' + esc(x.note) : ''}</small></div><button type="button" class="mdel" data-edel="${x.id}">✕</button></div>`).join('') : '<div class="pempty">لسه مسجلتش مصروفات.</div>'}</div>`;
}
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const k = t.closest('[data-ek]'); if (k) { EKSEL = k.dataset.ek; document.querySelectorAll('[data-ek]').forEach(b => b.classList.toggle('on', b.dataset.ek === EKSEL)); return; }
  if (t.id === 'e-save') {
    const amt = +$('#e-amt').value, m = $('#e-msg'); if (!(amt > 0)) { m.className = 'msg err'; m.textContent = 'اكتب المبلغ'; return; }
    const r = await rpc('admin_add_expense', { p_pin: PIN, p_kind: EKSEL, p_amount: amt, p_note: $('#e-note').value.trim(), p_day: $('#e-day').value || todayK() }).catch(() => null);
    if (r && r.ok && r.data === true) await loadExp(); else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; } return;
  }
  const d = t.closest('[data-edel]'); if (d) { if (!confirm('تمسح المصروف ده؟')) return; const r = await rpc('admin_del_expense', { p_pin: PIN, p_id: +d.dataset.edel }).catch(() => null); if (r && r.ok) loadExp(); }
});

/* ===== أوردر يدوي ===== */
let MO = { cart: {}, q: '' };
function moTotals() {
  const sub = (rows || []).reduce((s, p) => s + (MO.cart[p.id] || 0) * (+p.price || 0), 0);
  const fee = +($('#mo-fee') ? $('#mo-fee').value : 0) || 0; const n = Object.values(MO.cart).reduce((s, q) => s + q, 0);
  return { sub, fee, n, total: sub + fee };
}
const hasSizes = p => !!(p && p.opts && Array.isArray(p.opts.sizes) && p.opts.sizes.length);
function moList() {
  const q = MO.q.trim().toLowerCase();
  const noSz = (rows || []).filter(hasSizes).length;
  $('#mo-list').innerHTML = (noSz ? '<div class="hint2" style="margin:4px 2px 8px">منتجات ليها أحجام بتتطلب من تطبيق العملاء (العميل يختار الحجم)، مش من الأوردر اليدوي.</div>' : '') + (rows || []).filter(p => !hasSizes(p)).filter(p => !q || (p.name || '').toLowerCase().includes(q)).map(p => { const c = MO.cart[p.id] || 0; return `<div class="crow mo-r ${c ? 'sel' : ''}"><div class="cn">${esc(p.name)}<small>${+p.price} ج.م</small></div><div class="stp"><button type="button" data-mo="-" data-pid="${p.id}">−</button><b>${c}</b><button type="button" data-mo="+" data-pid="${p.id}">+</button></div></div>`; }).join('');
}
function moSum() { const t = moTotals(); $('#mo-sum').innerHTML = `${t.n} قطعة · منتجات ${egp(t.sub)} + توصيل ${egp(t.fee)}<br><b>الإجمالي ${egp(t.total)}</b>`; }
function openMO() {
  MO = { cart: {}, q: '' };
  let o = $('#moedit'); if (!o) { o = document.createElement('div'); o.id = 'moedit'; document.body.appendChild(o); }
  const fee = ($('#feeval') && $('#feeval').value) || 25;
  o.innerHTML = `<div class="phead"><button type="button" id="mo-close">‹ رجوع للطلبات</button></div><div class="pcard">
    <label class="lbl" style="margin-top:0">اسم العميل</label><input type="text" id="mo-name">
    <label class="lbl">رقم التليفون</label><input type="tel" inputmode="tel" id="mo-phone">
    <label class="lbl">العنوان</label><input type="text" id="mo-addr" placeholder="المنطقة والشارع">
    <label class="lbl">المنتجات</label><input type="search" id="mo-q" placeholder="🔍 دوّر على منتج"><div id="mo-list"></div>
    <label class="lbl">خدمة التوصيل (ج.م)</label><input type="number" inputmode="decimal" min="0" id="mo-fee" value="${+fee}">
    <label class="lbl">طريقة الدفع</label><select id="mo-pay"><option value="cash">كاش عند الاستلام</option><option value="vodafone">فودافون كاش</option></select>
    <div class="mo-sum" id="mo-sum"></div>
    <button class="abtn" type="button" id="mo-go">إنشاء الأوردر</button><div class="msg" id="mo-msg"></div></div>`;
  o.hidden = false; o.scrollTop = 0; document.body.style.overflow = 'hidden'; moList(); moSum();
}
function closeMO() { const o = $('#moedit'); if (o) o.hidden = true; document.body.style.overflow = ''; }
document.addEventListener('input', e => { if (e.target.id === 'mo-q') { MO.q = e.target.value; moList(); } if (e.target.id === 'mo-fee') moSum(); });
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  if (t.id === 'mo-open') { openMO(); return; }
  if (t.id === 'mo-close') { closeMO(); loadOrders(); return; }
  const s = t.closest('[data-mo]'); if (s) { const id = s.dataset.pid; const c = MO.cart[id] || 0; MO.cart[id] = Math.max(0, c + (s.dataset.mo === '+' ? 1 : -1)); if (!MO.cart[id]) delete MO.cart[id]; moList(); moSum(); return; }
  if (t.id === 'mo-go') {
    const m = $('#mo-msg'); const name = $('#mo-name').value.trim(), phone = $('#mo-phone').value.trim();
    const items = Object.entries(MO.cart).map(([id, qty]) => ({ id: +id, qty }));
    if (!name || !phone) { m.className = 'msg err'; m.textContent = 'اكتب اسم العميل ورقم التليفون'; return; }
    if (!items.length) { m.className = 'msg err'; m.textContent = 'اختار منتج واحد على الأقل'; return; }
    t.disabled = true; m.className = 'msg'; m.textContent = 'بيعمل الأوردر...';
    const r = await rpc('admin_create_order', { p_pin: PIN, p_name: name, p_phone: phone, p_address: $('#mo-addr').value.trim(), p_payment: $('#mo-pay').value, p_items: items, p_fee: +$('#mo-fee').value || 0, p_status: 'confirmed' }).catch(() => null);
    if (r && r.ok && r.data && r.data.id) {
      const o = { id: r.data.id, token: r.data.token, customer_name: name, phone };
      $('#moedit .pcard').innerHTML = `<div class="stitle" style="text-align:center">✅ الأوردر #${r.data.order_no || o.id} اتعمل</div><div class="msub" style="text-align:center">الإجمالي ${egp(+r.data.total)} · مفيش إشعار اتبعت لحد</div>
        <a class="abtn" style="display:block;text-align:center;text-decoration:none;box-sizing:border-box" href="${esc(invUrl(o))}">🧾 افتح الفاتورة</a>
        <a class="abtn sec" style="display:block;text-align:center;text-decoration:none;box-sizing:border-box;background:#1a9a52;color:#fff" href="${esc(waInv(o))}">ابعت الفاتورة واتساب</a>
        <button class="abtn danger" type="button" id="mo-close" style="background:#eef1f6;color:#0b2a4a">تمام، رجوع للطلبات</button>`;
    } else { t.disabled = false; m.className = 'msg err'; m.textContent = 'فشل إنشاء الأوردر — جرّب تاني'; }
  }
});

/* ===== تعديل أصناف أوردر ===== */
let OE = null;
function oeOpen(id) {
  const o = (ORDS || []).find(x => x.id === id); if (!o) return;
  OE = { id: o.id, no: o.order_no || o.id, who: o.customer_name || '', fee: Math.max(0, +o.delivery_fee || 0), disc: Math.max(0, +o.discount || 0), q: '', items: (o.items || []).map(i => ({ id: +i.id || 0, name: i.name || '', qty: Math.max(1, +i.qty || 1), price: Math.max(0, +i.price || 0), opt: i.opt || '', gift: !!i.gift })) };
  let el = $('#oeedit'); if (!el) { el = document.createElement('div'); el.id = 'oeedit'; document.body.appendChild(el); }
  el.innerHTML = `<div class="phead"><button type="button" id="oe-close">‹ رجوع للطلبات</button></div>
  <div class="pcard">
    <div class="stitle">تعديل أوردر #${esc(OE.no)}${OE.who ? ' — ' + esc(OE.who) : ''}</div>
    <div class="msub">زوّد أو قلّل الكمية، شيل صنف، أو ضيف صنف جديد. الإجمالي بيتحسب لوحده.</div>
    <div id="oe-lines"></div>
    <label class="lbl">➕ أضف صنف</label><input type="search" id="oe-q" placeholder="🔍 دوّر على منتج"><div id="oe-list"></div>
    <label class="lbl">خدمة التوصيل (ج.م)</label><input type="number" inputmode="decimal" min="0" id="oe-fee" value="${+OE.fee}">
    <div class="mo-sum" id="oe-sum"></div>
    <button class="abtn" type="button" id="oe-save">حفظ التعديل</button><div class="msg" id="oe-msg"></div>
  </div>`;
  el.hidden = false; el.scrollTop = 0; document.body.style.overflow = 'hidden';
  oeLines(); oeList(); oeSum();
}
function oeClose() { const el = $('#oeedit'); if (el) el.hidden = true; document.body.style.overflow = ''; OE = null; }
function oeSub() { return (OE ? OE.items : []).reduce((s, i) => s + (+i.qty || 0) * (+i.price || 0), 0); }
function oeLines() {
  const box = $('#oe-lines'); if (!box || !OE) return;
  if (!OE.items.length) { box.innerHTML = '<div class="hint2">مفيش أصناف — ضيف صنف من تحت.</div>'; return; }
  box.innerHTML = OE.items.map((i, n) => `<div class="oel">
    <div class="oel-n">${i.gift ? '🎁 ' : ''}${esc(i.name)}${i.opt && i.name.indexOf(i.opt) < 0 ? ' <small>الحجم: ' + esc(i.opt) + '</small>' : ''}<small>${+i.qty} × ${+i.price} = ${(+i.qty) * (+i.price)} ج.م</small></div>
    <div class="oel-c"><div class="stp"><button type="button" data-oeq="-" data-n="${n}">−</button><b>${+i.qty}</b><button type="button" data-oeq="+" data-n="${n}">+</button></div>
    <input type="number" inputmode="decimal" min="0" data-oeprice="${n}" value="${+i.price}"${i.gift ? ' disabled' : ''}>
    <span class="sp"></span>
    <button type="button" class="mbtn" data-oedel="${n}">✕ شيل</button></div></div>`).join('');
}
function oeList() {
  const box = $('#oe-list'); if (!box || !OE) return;
  const q = (OE.q || '').trim().toLowerCase();
  const list = (rows || []).filter(p => !q || (p.name || '').toLowerCase().includes(q)).slice(0, q ? 40 : 12);
  box.innerHTML = list.length ? list.map(p => {
    const sz = (p.opts && Array.isArray(p.opts.sizes) ? p.opts.sizes : []).map(z => ({ name: String((z && (z.name || z.n)) || '').trim(), price: +(z && (z.price || z.p)) || 0 })).filter(z => z.name);
    return `<div class="crow"><div class="cn">${esc(p.name)}<small>${sz.length ? 'من ' + Math.min.apply(null, sz.map(z => z.price)) + ' ج.م' : (+p.price || 0) + ' ج.م'}</small></div>
      ${sz.length ? sz.map(z => `<button type="button" class="mbtn" data-oeadd="${p.id}" data-oeopt="${esc(z.name)}" data-oep="${z.price}">${esc(z.name)} · ${z.price}</button>`).join('') : `<button type="button" class="mbtn" data-oeadd="${p.id}" data-oep="${+p.price || 0}">➕ ضيف</button>`}</div>`;
  }).join('') : '<div class="hint2">مفيش منتج بالاسم ده.</div>';
}
function oeSum() {
  if (!OE) return; const box = $('#oe-sum'); if (!box) return;
  const sub = oeSub(), fee = Math.max(0, +($('#oe-fee') ? $('#oe-fee').value : 0) || 0);
  const tot = Math.max(sub + fee - (+OE.disc || 0), 0);
  box.innerHTML = `منتجات ${egp(sub)} + توصيل ${egp(fee)}${OE.disc ? ' − خصم ' + egp(OE.disc) : ''}<br><b>الإجمالي ${egp(tot)}</b>`;
}
async function oeSave(btn) {
  if (!OE) return; const m = $('#oe-msg');
  if (!OE.items.length) { m.className = 'msg err'; m.textContent = 'لازم صنف واحد على الأقل'; return; }
  const items = OE.items.map(i => ({ id: +i.id, name: i.name, qty: Math.max(1, +i.qty || 1), price: Math.max(0, +i.price || 0), opt: i.opt || undefined, gift: i.gift ? true : undefined }));
  const fee = Math.max(0, +($('#oe-fee') ? $('#oe-fee').value : 0) || 0);
  btn.disabled = true; m.className = 'msg'; m.textContent = 'بيحفظ...';
  const r = await rpc('admin_update_order_items', { p_pin: PIN, p_id: OE.id, p_items: items, p_fee: fee }).catch(() => null);
  btn.disabled = false;
  if (r && r.ok && r.data && r.data.ok) { toast('اتحفظ ✓ الإجمالي ' + Math.round(+r.data.total) + ' ج.م'); oeClose(); loadOrders(); }
  else { m.className = 'msg err'; m.textContent = 'مش قادر أحفظ — جرّب تاني'; }
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  const ob = t.closest('[data-oedit]'); if (ob) { oeOpen(+ob.dataset.oedit); return; }
  if (t.id === 'oe-close') { oeClose(); return; }
  const q = t.closest('[data-oeq]');
  if (q && OE) { const n = +q.dataset.n, it = OE.items[n]; if (!it) return; if (q.dataset.oeq === '+') it.qty++; else { it.qty--; if (it.qty < 1) OE.items.splice(n, 1); } oeLines(); oeSum(); return; }
  const d = t.closest('[data-oedel]');
  if (d && OE) { OE.items.splice(+d.dataset.oedel, 1); oeLines(); oeSum(); return; }
  const a = t.closest('[data-oeadd]');
  if (a && OE) {
    const pid = +a.dataset.oeadd, p = (rows || []).find(x => x.id === pid); if (!p) return;
    const opt = a.dataset.oeopt || ''; const price = Math.max(0, +a.dataset.oep || 0);
    const ex = OE.items.find(i => +i.id === pid && (i.opt || '') === opt);
    if (ex) ex.qty++; else OE.items.push({ id: pid, name: opt ? p.name + ' (' + opt + ')' : p.name, qty: 1, price: price, opt: opt, gift: false });
    oeLines(); oeSum(); return;
  }
  if (t.id === 'oe-save') { oeSave(t); return; }
});
document.addEventListener('input', e => {
  if (!OE || !e.target) return;
  if (e.target.id === 'oe-q') { OE.q = e.target.value; oeList(); return; }
  if (e.target.id === 'oe-fee') { oeSum(); return; }
  if (e.target.dataset && e.target.dataset.oeprice !== undefined) { const it = OE.items[+e.target.dataset.oeprice]; if (it && !it.gift) { it.price = Math.max(0, +e.target.value || 0); oeSum(); } }
});

/* ===== دعوات الأصدقاء ===== */
async function loadRef() {
  const box = $('#refbox'); box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_ref_list', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  const L = r.data, ST = { new: 'جديد', confirmed: 'اتأكد', shipping: 'في الطريق', delivered: 'اتسلم', canceled: 'اتلغى' };
  const ok = L.filter(x => x.order_status === 'delivered').length, used = L.filter(x => x.used_order).length, un = ok - used;
  box.innerHTML = `<div class="pgrid"><div class="pst"><span>دعوات اتسجلت</span><b>${L.length}</b></div><div class="pst"><span>طلبات صحاب اتسلمت</span><b>${ok}</b></div><div class="pst"><span>توصيل مجاني اتطبق</span><b>${Math.floor(used / 3)}</b></div><div class="pst"><span>توصيل مجاني متاح</span><b>${Math.floor(un / 3)}</b></div></div>
  <div class="hint2" style="margin:0 4px 8px">كل 3 دعوات ناجحة (أول طلب للصديق اتسلم) = توصيل مجاني على طلب جاي لصاحب الكود، بيتطبق تلقائي. الباقي لحد التوصيل الجاي: ${un % 3} من 3 (إجمالي كل العملاء).</div>
  <div class="pcard">${L.length ? L.map(x => `<div class="crow"><div class="cn">${esc(x.referrer_name || 'عميل')} <small>${esc(x.referrer)}</small> دعا ${esc(x.referee_name || 'صديق')} <small>${esc(x.referee)} · كود ${esc(x.code)} · طلب #${x.order_id} (${ST[x.order_status] || esc(x.order_status || '')})</small><small>${x.used_order ? '✅ اتحسبت في توصيل مجاني على طلب #' + x.used_order : (x.order_status === 'delivered' ? '✔️ اتحسبت (مستنية تكمل 3)' : '⏳ مستني تسليم طلب الصديق')}</small></div></div>`).join('') : '<div class="hint2">لسه مفيش دعوات.</div>'}</div>`;
}

/* ===== آراء العملاء ===== */
let REVSTAR = 5;
const stH = n => '<span style="color:#d9a93a">' + '★'.repeat(n) + '</span><span style="color:#c5cfdc">' + '★'.repeat(5 - n) + '</span>';
let VOX = {}, FBK = [];
async function loadVoiceList() {
  VOX = {};
  const r = await rpc('admin_voice_list', { p_pin: PIN }).catch(() => null);
  if (r && r.ok && Array.isArray(r.data)) r.data.forEach(x => { VOX[+x.order_id] = +x.dur || 0; });
}
function voxBtn(oid) {
  if (!oid || !VOX[+oid]) return '';
  return `<button type="button" class="mbtn" data-vox="${oid}">🎤 اسمع صوت العميل (${VOX[+oid]} ث)</button>`;
}
async function playVox(id, btn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = '⏳ بجيب الصوت...';
  try {
    const r = await rpc('admin_order_voice', { p_pin: PIN, p_order_id: +id }).catch(() => null);
    btn.disabled = false; btn.textContent = old;
    if (!r || !r.ok || !r.data || !r.data.data) { toast('الصوت مش موجود', true); return; }
    const a = new Audio('data:' + (r.data.mime || 'audio/webm') + ';base64,' + r.data.data);
    a.play().catch(() => toast('مش قادر يشغّل الصوت', true));
  } catch (e) { btn.disabled = false; btn.textContent = old; }
}
async function loadRev() {
  const box = $('#revbox'); if (!$('#rv-name')) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  await loadVoiceList();
  try { const fr = await rpc('admin_feedback_list', { p_pin: PIN }).catch(() => null); FBK = (fr && fr.ok && Array.isArray(fr.data)) ? fr.data : []; } catch (e) { FBK = []; }
  const r = await rpc('admin_reviews_list', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !r.data || !Array.isArray(r.data.reviews)) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  const ri = await rpc('admin_rimg_list', { p_pin: PIN }).catch(() => null); const IM = ri && ri.ok && Array.isArray(ri.data) ? ri.data : [];
  const R = r.data.reviews, P = r.data.pending, shown = R.filter(x => x.status === 'approved').length;
  RVPOST = {}; R.forEach(x => { RVPOST['r' + x.id] = x; }); P.forEach(x => { RVPOST['o' + x.order_id] = x; });
  box.innerHTML = `<div class="hint2" style="margin:0 4px 8px">اللي بيظهر للعملاء بس الآراء المعتمدة (${shown}). تقييمات العملاء من التطبيق مش بتظهر لحد ما تعتمدها. بيظهر الاسم الأول بس.</div>
  <div class="pcard"><div class="lbl" style="font-weight:800">📷 صور آراء العملاء (سكرين شوت واتساب)</div><div class="hint2">اختار صور من المعرض. بتظهر للعملاء في معرض "آراء عملائنا" وتتفتح كبيرة بالضغط.</div><label class="abtn" style="display:block;text-align:center;cursor:pointer;box-sizing:border-box">+ ارفع صور من المعرض<input type="file" id="rv-file" accept="image/*" multiple style="display:none"></label><div class="msg" id="rv-fmsg"></div>
  <div class="rgt">${IM.length ? IM.map(x => `<div class="rgi ${x.status === 'approved' ? '' : 'off'}"><img src="${x.data}" alt=""><div><button type="button" class="mbtn" data-rist="${x.status === 'approved' ? 'hidden' : 'approved'}" data-riid="${x.id}">${x.status === 'approved' ? 'إخفاء' : 'إظهار'}</button><button type="button" class="mbtn" data-ridel="${x.id}">مسح</button></div></div>`).join('') : '<div class="hint2">لسه مفيش صور.</div>'}</div></div>
  <details class="pcard matform"><summary>+ ضيف رأي وصلك (واتساب مثلًا)</summary>
    <label class="lbl">اسم العميل</label><input type="text" id="rv-name" placeholder="مثال: أم محمد">
    <label class="lbl">التقييم</label><div class="ochips" id="rv-st">${[5, 4, 3, 2, 1].map(n => `<button type="button" class="ochip ${REVSTAR === n ? 'on' : ''}" data-rvs="${n}">${n} ★</button>`).join('')}</div>
    <label class="lbl">كلام العميل زي ما قاله</label><input type="text" id="rv-text" placeholder="الرأي الحقيقي">
    <button class="abtn" type="button" id="rv-add">إضافة ونشر</button><div class="msg" id="rv-msg"></div></details>
  <div class="stitle" style="font-size:16px">👎 ناس قالت إنها مش مبسوطة (${(FBK || []).length})</div>
  <div class="pcard">${(FBK || []).length ? FBK.map(x => `<div class="crow"><div class="cn">${esc(x.name || 'عميل')} <small>طلب #${x.order_id} · ${esc(x.reason || 'من غير سبب')} · ${new Date(x.at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}</small></div><a class="mbtn" href="tel:${esc(x.phone || '')}">📞 اتصل</a><a class="mbtn" href="https://wa.me/2${esc(x.phone || '')}" target="_blank" rel="noopener">واتساب</a></div>`).join('') : '<div class="hint2">مفيش شكاوى.</div>'}</div>
  <div class="stitle" style="font-size:16px">تقييمات من التطبيق مستنية قرارك (${P.length})</div>
  <div class="pcard">${P.length ? P.map(x => `<div class="crow"><div class="cn">${stH(x.rating)} · ${esc(x.name || 'عميل')} <small>طلب #${x.order_id}${x.comment ? ' · ' + esc(x.comment) : ' · من غير تعليق'}</small></div>${voxBtn(x.order_id)}<button type="button" class="mbtn" data-rvo="${x.order_id}" data-rvst="approved">نشر</button><button type="button" class="mbtn" data-rvo="${x.order_id}" data-rvst="hidden">إخفاء</button><button type="button" class="mbtn" data-rvposto="${x.order_id}">بوست من الرأي</button></div>`).join('') : '<div class="hint2">مفيش تقييمات جديدة.</div>'}</div>
  <div class="stitle" style="font-size:16px">الآراء اللي اتحفظت</div>
  <div class="pcard">${R.length ? R.map(x => `<div class="crow"><div class="cn">${stH(x.rating)} · ${esc(x.name)} <small>${x.source === 'manual' ? 'مضاف يدويًا' : 'من التطبيق'} · ${x.status === 'approved' ? '✅ ظاهر للعملاء' : '🚫 مخفي'}${x.comment ? ' · ' + esc(x.comment) : ''}</small></div>${voxBtn(x.order_id)}<button type="button" class="mbtn" data-rvid="${x.id}" data-rvst="${x.status === 'approved' ? 'hidden' : 'approved'}">${x.status === 'approved' ? 'إخفاء' : 'إظهار'}</button><button type="button" class="mbtn" data-rvpost="${x.id}">بوست من الرأي</button>${x.source === 'manual' ? `<button type="button" class="mbtn" data-rvdel="${x.id}">مسح</button>` : ''}</div>`).join('') : '<div class="hint2">لسه مفيش آراء.</div>'}</div>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('button'); if (!t) return;
  if (t.dataset.rvs) { REVSTAR = +t.dataset.rvs; document.querySelectorAll('[data-rvs]').forEach(b => b.classList.toggle('on', +b.dataset.rvs === REVSTAR)); return; }
  if (t.id === 'rv-add') { const m = $('#rv-msg'); const name = $('#rv-name').value.trim(), txt = $('#rv-text').value.trim(); if (!name) { m.className = 'msg err'; m.textContent = 'اكتب اسم العميل'; return; } const r = await rpc('admin_review_add', { p_pin: PIN, p_name: name, p_rating: REVSTAR, p_comment: txt }).catch(() => null); if (r && r.ok && r.data === true) loadRev(); else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; } return; }
  if (t.dataset.vox) { playVox(+t.dataset.vox, t); return; }
  if (t.dataset.rvo) { const r = await rpc('admin_review_from_order', { p_pin: PIN, p_order_id: +t.dataset.rvo, p_status: t.dataset.rvst }).catch(() => null); if (r && r.ok) loadRev(); return; }
  if (t.dataset.rvid) { const r = await rpc('admin_review_status', { p_pin: PIN, p_id: +t.dataset.rvid, p_status: t.dataset.rvst }).catch(() => null); if (r && r.ok) loadRev(); return; }
  if (t.dataset.rvdel) { if (!confirm('تمسح الرأي ده؟')) return; const r = await rpc('admin_review_del', { p_pin: PIN, p_id: +t.dataset.rvdel }).catch(() => null); if (r && r.ok) loadRev(); }
});

const rvCompress = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let q = 0.75, d = c.toDataURL('image/jpeg', q); while (d.length > 800000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); } ok(d); }; im.onerror = () => no(); im.src = u; });
document.addEventListener('change', async e => {
  if (!e.target || e.target.id !== 'rv-file') return; const fs = [...e.target.files], m = $('#rv-fmsg'); if (!fs.length) return; let n = 0;
  for (const f of fs) { m.className = 'msg'; m.textContent = 'بيرفع ' + (n + 1) + ' من ' + fs.length + '...'; try { const d = await rvCompress(f); const r = await rpc('admin_rimg_add', { p_pin: PIN, p_data: d }); if (r && r.ok && r.data === true) n++; } catch (x) {} }
  loadRev(); setTimeout(() => { const m2 = $('#rv-fmsg'); if (m2) { m2.className = n ? 'msg ok' : 'msg err'; m2.textContent = n ? 'اترفع ' + n + ' صورة' : 'فشل الرفع — جرّب تاني'; } }, 600);
});
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('button'); if (!t) return;
  if (t.dataset.riid) { const r = await rpc('admin_rimg_status', { p_pin: PIN, p_id: +t.dataset.riid, p_status: t.dataset.rist }).catch(() => null); if (r && r.ok) loadRev(); return; }
  if (t.dataset.ridel) { if (!confirm('تمسح الصورة دي؟')) return; const r = await rpc('admin_rimg_del', { p_pin: PIN, p_id: +t.dataset.ridel }).catch(() => null); if (r && r.ok) loadRev(); }
});

async function loadUsage() {
  const box = $('#usagebox'); if (!box) return;
  const r = await rpc('admin_app_stats', { p_pin: PIN }).catch(() => null);
  if (!(r && r.ok && r.data && typeof r.data === 'object')) { box.innerHTML = ''; return; }
  const s = r.data; const since = s.since ? new Date(s.since).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) : 'دلوقتي';
  box.innerHTML = `<div class="ubox"><h3>📱 استخدام تطبيق العملاء</h3><div class="ugrid"><div><b>${+s.total || 0}</b><span>متصفحات فتحت التطبيق (الإجمالي)</span></div><div><b>${+s.today || 0}</b><span>فتحوه النهارده</span></div><div><b>${+s.week || 0}</b><span>فتحوه آخر ٧ أيام</span></div><div><b>${+s.ordered || 0}</b><span>عملاء عملوا أوردر</span></div><div><b>${+s.once || 0}</b><span>فتحوه مرة واحدة بس</span></div><div><b>${+s.repeat || 0}</b><span>رجعوا ٣ مرات أو أكتر</span></div></div><p>الرقم ده عدد <b>متصفحات</b> مش عدد أشخاص: نفس العميل ممكن يتعد أكتر من مرة لو فتح من واتساب ومن كروم ومن التطبيق، أو مسح بيانات المتصفح. العدّ بدأ ${since}.</p><p>«فتحوه مرة واحدة بس» غالبًا زيارات عابرة (متصفح واتساب أو لينك اتفتح بالغلط)، و«رجعوا ٣ مرات أو أكتر» دول اللي بيرجعوا فعلاً.</p></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#bnav [data-sec=more], [data-go=more]'); if (b) setTimeout(loadUsage, 50); });

/* ===== الزيارات ===== */
let VDAYS = 0;
async function loadVisits(days) {
  if (days !== undefined) VDAYS = +days || 0;
  const box = $('#visitsbox'); if (!box) return;
  document.querySelectorAll('#sec-visits [data-vdays]').forEach(b => b.classList.toggle('on', String(VDAYS) === b.dataset.vdays));
  if (!box.querySelector('.pcard')) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_visits', { p_pin: PIN, p_days: VDAYS || null }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  const list = r.data;
  if (!list.length) { box.innerHTML = '<div class="hint2">مفيش زيارات في الفترة دي.</div>'; return; }
  const srcName = { whatsapp: 'واتساب', chrome: 'كروم', app: 'التطبيق', safari: 'سفاري', social: 'فيسبوك/انستجرام', unknown: 'غير معروف' };
  const dt = s => new Date(s).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const withPhone = list.filter(v => v.phone).length;
  box.innerHTML = `<div class="hint2">${list.length} زيارة · ${withPhone} منهم صاحب الزيارة عمل أوردر · الأحدث الأول</div>` + list.map(v => `<div class="pcard">
    <div class="mh"><b>زيارة ${esc(String(v.did || '').slice(0, 6))}</b><span class="mrem">اتفتح ${+v.opens || 1} مرة</span></div>
    <div class="msub">أول مرة: ${esc(dt(v.first_seen))} · آخر مرة: ${esc(dt(v.last_seen))}</div>
    <div class="msub">المصدر: ${esc(srcName[v.src] || 'غير معروف')}${v.phone ? ' · 📞 ' + esc(v.phone) + ' (عمل أوردر)' : ''}</div>
  </div>`).join('');
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#sec-visits [data-vdays]'); if (b) loadVisits(b.dataset.vdays === 'all' ? 0 : +b.dataset.vdays); });

/* ===== سحب للتحديث ===== */
(function () {
  const ind = document.createElement('div'); ind.id = 'ptr'; ind.innerHTML = '<i></i><span>اسحب للتحديث</span>'; document.body.appendChild(ind);
  const sp = ind.querySelector('span'); let y0 = 0, dy = 0, on = false, busy = false; const TH = 80;
  const set = (d, txt) => { ind.style.transform = 'translate(-50%,' + (d - 70) + 'px)'; ind.style.opacity = Math.min(1, d / 40); ind.querySelector('i').style.transform = 'rotate(' + (d * 4) + 'deg)'; if (txt) sp.textContent = txt; };
  addEventListener('touchstart', e => { if (busy || e.touches.length !== 1 || ($('#panel') && $('#panel').hidden) || document.querySelector('#pedit:not([hidden])')) { on = false; return; } if ((window.scrollY || document.documentElement.scrollTop || 0) > 0 || document.querySelector('[style*="z-index:99999"]') || (e.target && e.target.closest && (e.target.closest('.cth') || e.target.closest('#chat') || e.target.closest('#asheet')))) { on = false; return; } y0 = e.touches[0].clientY; dy = 0; on = true; }, { passive: true });
  addEventListener('touchmove', e => { if (!on || busy) return; const d = e.touches[0].clientY - y0; if (d <= 0) { dy = 0; set(0); return; } if ((window.scrollY || 0) > 0) { on = false; set(0); return; } dy = Math.min(d * 0.5, 110); if (e.cancelable) e.preventDefault(); ind.classList.remove('go'); set(dy, dy >= TH ? 'سيب للتحديث' : 'اسحب للتحديث'); }, { passive: false });
  const end = async () => {
    if (!on || busy) return; on = false;
    if (dy < TH) { ind.style.transition = 'transform .25s,opacity .25s'; set(0); setTimeout(() => { ind.style.transition = ''; }, 300); return; }
    busy = true; ind.style.transition = 'transform .2s'; set(TH - 20, 'بيتحدّث...'); ind.classList.add('go');
    const t0 = Date.now();
    try { const jobs = [adminRefresh()]; await Promise.race([Promise.all(jobs.map(p => Promise.resolve(p).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
    const left = 800 - (Date.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left));
    sp.textContent = 'تم التحديث ✓'; ind.classList.remove('go'); await new Promise(r => setTimeout(r, 450));
    ind.style.transition = 'transform .3s,opacity .3s'; set(0); setTimeout(() => { ind.style.transition = ''; busy = false; }, 350);
  };
  addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', end, { passive: true });
})();


let USERS = [];
function renderUsers() {
  const box = $('#usersbox'); const q = (($('#usq') || {}).value || '').trim().toLowerCase();
  const fd = s => { const d = new Date(s); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); };
  const wa = p => 'https://wa.me/20' + String(p).replace(/^0/, '');
  const L = USERS.filter(x => !q || String(x.name).toLowerCase().includes(q) || String(x.phone).includes(q));
  const today = new Date().toDateString(), nToday = USERS.filter(x => new Date(x.created_at).toDateString() === today).length;
  const nM = USERS.filter(x => x.gender === 'ذكر').length, nF = USERS.filter(x => x.gender === 'أنثى').length;
  const head = `<div class="usum"><div><b>${USERS.length}</b><span>مسجّل</span></div><div><b>${nToday}</b><span>النهاردة</span></div><div><b>${nM}</b><span>ذكر</span></div><div><b>${nF}</b><span>أنثى</span></div></div><input id="usq" class="usq" type="search" placeholder="🔍 دوّر بالاسم أو الرقم" value="${esc(q)}">`;
  const card = x => { const av = x.photo && /^data:image\//.test(x.photo) ? `<img class="uav" src="${esc(x.photo)}" alt="">` : `<div class="uav ph">${esc((String(x.name).trim()[0] || '👤'))}</div>`;
    const chips = [x.gender ? (x.gender === 'ذكر' ? '👨 ' : '👩 ') + esc(x.gender) : ''].filter(Boolean).map(c => `<span class="uch">${c}</span>`).join('');
    return `<div class="ucard">${av}<div class="ubody"><div class="unm">${esc(x.name)}</div><div class="uph" dir="ltr">${esc(x.phone)}</div><div class="uchs">${chips}</div><div class="umeta">سجّل ${esc(fd(x.created_at))}${x.orders ? ` · <b>${+x.orders}</b> طلب` : ' · لسه ما طلبش'}</div></div><div class="uact"><a class="uwa" href="${wa(x.phone)}" target="_blank" rel="noopener">واتساب</a><a class="ucall" href="tel:${esc(x.phone)}">📞 اتصال</a>${x.open ? `<span class="uopen">🔓 مفتوح لجهاز جديد</span>` : `<button type="button" class="ubind" data-ub="${esc(x.phone)}">🔓 فك ربط الجهاز</button>`}</div></div>`; };
  const keep = document.activeElement && document.activeElement.id === 'usq';
  box.innerHTML = head + (L.length ? L.map(card).join('') : `<div class="hint2" style="padding:18px 4px;text-align:center">${USERS.length ? 'مفيش نتيجة.' : 'لسه محدش سجّل.'}</div>`);
  if (keep) { const e = $('#usq'); e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'usq') renderUsers(); });
async function loadUsers() {
  const box = $('#usersbox'); if (!box.innerHTML.trim()) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_list_users', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="msg err">مشكلة في التحميل — جرّب تاني</div>'; return; }
  USERS = r.data; renderUsers();
}


/* ===== المحادثات ===== */
let CHP = null, CHT = null;
const chT = s => { const d = new Date(s); const n = new Date(); return (d.toDateString() === n.toDateString() ? '' : d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' ') + d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); };
let LASTUN = null, LASTOID = null, AC = null;
function beep() {
  try { const a = new Audio('order.mp3'); a.volume = 1; a.play().catch(() => {}); } catch (e) {}
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    if (!AC) AC = new C(); if (AC.state === 'suspended') AC.resume();
    const t0 = AC.currentTime; [0, 0.3, 0.6].forEach((o, i) => {
      const os = AC.createOscillator(), g = AC.createGain();
      os.type = 'square'; os.frequency.value = 900 + i * 240;
      g.gain.setValueAtTime(0.0001, t0 + o); g.gain.exponentialRampToValueAtTime(0.28, t0 + o + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o + 0.24);
      os.connect(g); g.connect(AC.destination); os.start(t0 + o); os.stop(t0 + o + 0.26);
    });
  } catch (e) {}
}
function hideAlarm() {
  const d = document.getElementById('alarmbar');
  if (d) d.style.display = 'none';
  clearTimeout(alarm.t); clearInterval(alarm.f);
  document.title = 'إدارة المتجر';
}
function alarm(title, body, open) {
  try { beep(); } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate([500, 180, 500, 180, 800]); } catch (e) {}
  let d = document.getElementById('alarmbar');
  if (!d) {
    d = document.createElement('div'); d.id = 'alarmbar'; document.body.appendChild(d);
    d.addEventListener('click', () => {
      const o = d.dataset.open || 'orders';
      hideAlarm();
      showSec(o);
      if (o === 'chats') { CHP = null; loadChats(); } else if (o === 'orders') loadOrders(); else if (o === 'promises') { promLoad(true); }
    });
  }
  d.dataset.open = open || 'orders';
  d.innerHTML = '<b>' + esc(title) + '</b><span>' + esc(body) + '</span>';
  d.style.display = 'flex';
  clearTimeout(alarm.t); alarm.t = setTimeout(hideAlarm, 8000);
  let f = 0; clearInterval(alarm.f); alarm.f = setInterval(() => { document.title = (f++ % 2 ? '' : '🔔 ') + 'إدارة المتجر'; if (f > 10) { clearInterval(alarm.f); document.title = 'إدارة المتجر'; } }, 900);
}
async function chatBadge() { if (!PIN && !TOKEN) return; const r = await rpc('admin_chat_unread', { p_pin: PIN }).catch(() => null); const n = r && r.ok && typeof r.data === 'number' ? r.data : 0; [['#nbchat'], ['#chbadge'], ['#csbadge']].forEach(([s]) => { const e = $(s); if (e) { e.textContent = n; e.hidden = !n; } }); const bell = $('#csbell'); if (bell) bell.classList.toggle('on', n > 0); if (LASTUN !== null && n > LASTUN) alarm('رسالة جديدة من عميل 💬', n + (n === 1 ? ' رسالة مش مقروءة' : ' رسايل مش مقروءة'), 'chats'); LASTUN = n; }
async function orderWatch() {
  if (!PIN) return;
  const r = await rpc('admin_list_orders', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data) || !r.data.length) return;
  const mx = r.data.reduce((m, o) => Math.max(m, +o.id || 0), 0);
  const top = r.data.filter(o => +o.id === mx)[0];
  if (LASTOID !== null && mx > LASTOID && top) alarm('طلب جديد #' + ((top && top.order_no) || mx) + ' 🛒', (top.customer_name || '') + ' - ' + (top.total || 0) + ' ج.م', 'orders');
  LASTOID = mx;
}
setInterval(() => { if (!document.hidden && PIN) orderWatch(); }, 20000);
setTimeout(() => { if (PIN) orderWatch(); }, 6000);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#csbell'); if (b) { hideAlarm(); CHP = null; showSec('chats'); loadChats(); } });
async function loadChats() {
  const box = $('#chatbox'); if (CHP) { openChatThread(CHP.phone, CHP.name, true); return; }
  if (!box.innerHTML.trim()) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_chat_list', { p_pin: PIN }).catch(() => null);
  if (CHP) return;
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="msg err">مشكلة في التحميل، جرّب تاني</div>'; return; }
  box.innerHTML = r.data.length ? `<div class="walist">` + r.data.map(x => {
    const nm = String(x.name || x.phone || '?').trim();
    const ini = esc(nm.charAt(0) || '?');
    let h = 0; for (let i = 0; i < String(x.phone || '').length; i++) h = (h * 31 + String(x.phone).charCodeAt(i)) % 360;
    const prev = x.ls === 'a' ? '<b class="wtk">✓ </b>' : '';
    return `<button type="button" class="cli wa ${x.unread ? 'un' : ''}" data-chat="${esc(x.phone)}" data-nm="${esc(x.name)}"><div class="wa-av" style="background:hsl(${h},34%,40%)">${ini}</div><div class="cn"><b>${esc(nm)}</b><small>${prev}${/^v:\d+$/.test(x.last) ? '🎤 رسالة صوتية' : esc(x.last)}</small></div><div class="wa-meta"><em>${esc(chT(x.at))}</em>${x.unread ? `<span class="wa-ub">${+x.unread}</span>` : ''}</div></button>`;
  }).join('') + `</div>` : '<div class="hint2" style="padding:18px 4px;text-align:center">لسه مفيش رسايل من العملاء.</div>';
  chatBadge();
}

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

async function openChatThread(phone, name, quiet) {
  CHP = { phone, name }; const box = $('#chatbox');
  try { hideAlarm(); } catch (e) {}
  if (!quiet || !box.querySelector('.cth')) {
    const nm0 = String(name || phone || '?').trim(); const ini0 = esc(nm0.charAt(0) || '?');
    let h0 = 0; for (let i = 0; i < String(phone || '').length; i++) h0 = (h0 * 31 + String(phone).charCodeAt(i)) % 360;
    box.innerHTML = `<div class="cth wa wa-full"><div class="chd wa-hd"><button type="button" id="chback" class="wa-back">‹</button><div class="wa-av" style="background:hsl(${h0},34%,40%)">${ini0}</div><div class="wa-hn"><b>${esc(nm0)}</b><small>${esc(phone)}</small></div><a class="wa-wa" href="https://wa.me/20${String(phone).replace(/^0/, '')}" target="_blank" rel="noopener" aria-label="واتساب">واتساب</a></div><div class="cl wa-body"></div><div class="cf wa-cf"><div class="wa-in"><button type="button" id="chcam" class="wa-pk" aria-label="الكاميرا"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 8.6A2.6 2.6 0 0 1 5.6 6h1.5l1.1-1.5a2 2 0 0 1 1.6-.8h4.4a2 2 0 0 1 1.6.8L16.9 6h1.5A2.6 2.6 0 0 1 21 8.6v7.8A2.6 2.6 0 0 1 18.4 19H5.6A2.6 2.6 0 0 1 3 16.4z"/><circle cx="12" cy="12.4" r="3.3"/></svg></button><button type="button" id="chimg" class="wa-pk" aria-label="المعرض"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.5 11.6 12.3 19.8a5.4 5.4 0 0 1-7.6-7.6l8.6-8.6a3.6 3.6 0 0 1 5.1 5.1l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/></svg></button><textarea id="cht" rows="1" placeholder="مراسلة" maxlength="1000"></textarea></div><button type="button" id="chmic" class="wa-mic" aria-label="تسجيل صوتي" data-mode="m"><svg class="ic-mic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3.2a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z"/><path d="M5.2 11.2a6.8 6.8 0 0 0 13.6 0"/><path d="M12 18v3"/><path d="M8.6 21h6.8"/></svg><svg class="ic-send" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4 20.9 12a.65.65 0 0 0 0-1.1L3.4 2.6a.6.6 0 0 0-.83.72L5.1 9.5 14.6 12 5.1 14.5l-2.53 6.18a.6.6 0 0 0 .83.72z"/></svg></button><button type="button" id="chsend" class="wa-send" aria-label="إرسال" style="display:none"><svg class="ic-send" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4 20.9 12a.65.65 0 0 0 0-1.1L3.4 2.6a.6.6 0 0 0-.83.72L5.1 9.5 14.6 12 5.1 14.5l-2.53 6.18a.6.6 0 0 0 .83.72z"/></svg></button></div><div class="cr" hidden><button type="button" id="chrc">🗑</button><span id="chrt">0:00</span><em>● بيسجّل...</em><button type="button" id="chrs">إرسال ➤</button></div></div>`;
  }
  const r = await rpc('admin_chat_get', { p_pin: PIN, p_phone: phone }).catch(() => null); if (!r || !r.ok || !Array.isArray(r.data) || !CHP) return;
  const cl = box.querySelector('.cl'); if (!cl) return; const key = r.data.map(x => x.id).join(','); if (cl.dataset.k === key) return; cl.dataset.k = key; const end = cl.scrollHeight - cl.scrollTop - cl.clientHeight < 80 || !cl.dataset.f; const prevTop = cl.scrollTop;
  cl.innerHTML = r.data.map(x => `<div class="cm ${x.s}">${x.a ? '<b style="display:block;font-size:10.5px;color:#8aa4bd;font-weight:700;margin-bottom:2px">🤖 رد البوت</b>' : ''}${VREC.btn(x) || IMGF(x) || `<span>${esc(x.b)}</span>`}<i>${esc(chT(x.t))}${x.s === 'a' ? '<b class="tk">✓✓</b>' : ''}</i></div>`).join(''); if (end) { cl.scrollTop = cl.scrollHeight; cl.dataset.f = '1'; } else { cl.scrollTop = prevTop; } chatBadge();
}
document.addEventListener('click', async e => {
  const c = e.target.closest && e.target.closest('[data-chat]'); if (c) { openChatThread(c.dataset.chat, c.dataset.nm); return; }
  if (e.target.closest && e.target.closest('#chback')) { CHP = null; loadChats(); return; }
  if (e.target.closest && e.target.closest('#chsend') && CHP) { const t = $('#cht'), v = t.value.trim(); if (!v) return; const b = $('#chsend'); b.disabled = true; const r = await rpc('admin_chat_send', { p_pin: PIN, p_phone: CHP.phone, p_body: v }).catch(() => null); b.disabled = false; if (r && r.ok) { t.value = ''; $('#chatbox .cl').dataset.k = ''; openChatThread(CHP.phone, CHP.name, true); } else alert('الرد ماتبعتش، جرّب تاني'); }
});
setInterval(() => { if (document.hidden || !PIN) return; chatBadge(); const on = $('#sec-chats') && $('#sec-chats').classList.contains('on'); if (on) loadChats(); }, 8000);
setTimeout(chatBadge, 2500);

document.addEventListener('click', async e => { const b = e.target && e.target.closest && e.target.closest('[data-ub]'); if (!b) return; if (!confirm('تفك ربط الجهاز لرقم ' + b.dataset.ub + '؟ العميل هيقدر يدخل من موبايل جديد برقمه (مرة واحدة).')) return; const r = await rpc('admin_unbind_device', { p_pin: PIN, p_phone: b.dataset.ub }).catch(() => null); if (r && r.ok) { alert('تم فك الربط ✓'); loadUsers(); } else alert('حصلت مشكلة، جرّب تاني'); });
document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a) return; const h = a.getAttribute('href') || ''; if (/^(https?:\/\/(wa\.me|api\.whatsapp\.com)|whatsapp:|tel:|mailto:)/i.test(h)) { e.preventDefault(); location.href = h; } }, true);

let ADMREC = null;
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const vb = t.closest('.vp'); if (vb) { VREC.play(vb, id => rpc('admin_chat_audio_get', { p_pin: PIN, p_id: +id }).then(r => r && r.ok ? r.data : null)); return; }
  const f = $('#chatbox .cf'), rr = $('#chatbox .cr'); if (!f || !rr) return;
  if (t.closest('#chmic') && CHP) { const ph = CHP.phone; try { ADMREC = await VREC.start(s => { $('#chrt').textContent = VREC.fmt(s); }, async v => { const r = await rpc('admin_chat_send_voice', { p_pin: PIN, p_phone: ph, p_data: v.data, p_mime: v.mime, p_dur: v.dur }).catch(() => null); const f2 = $('#chatbox .cf'), r2 = $('#chatbox .cr'); if (f2) f2.hidden = false; if (r2) r2.hidden = true; if (r && r.ok) { const cl = $('#chatbox .cl'); if (cl) cl.dataset.k = ''; if (CHP) openChatThread(CHP.phone, CHP.name, true); } else alert('الصوت ماتبعتش، جرّب تاني'); }); $('#chrt').textContent = '0:00'; f.hidden = true; rr.hidden = false; } catch (er) { alert('التسجيل محتاج إذن المايك من المتصفح (كروم). لو رفضت قبل كده فعّله من إعدادات الموقع.'); } return; }
  if (t.closest('#chrc')) { if (ADMREC) ADMREC.cancel(); ADMREC = null; f.hidden = false; rr.hidden = true; return; }
  if (t.closest('#chrs')) { if (ADMREC) { ADMREC.stop(); ADMREC = null; } }
});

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

(function(){ try{ if(typeof showSec==='function'){ var _s=showSec; window.showSec=function(x){ var a=document.getElementById('asheet'); if(a) a.hidden=true; var b=document.getElementById('imgbusy'); if(b) b.remove(); return _s(x); }; } }catch(e){} })();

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

/* bgm (admin) */
let BG=null;
function bgmMuted(){try{return localStorage.getItem('mute_admin')==='1';}catch(e){return false;}}
function startBgm(){try{if(!BG){BG=new Audio('bgm.mp3');BG.loop=true;BG.volume=0.35;}if(bgmMuted()){BG.pause();return;}BG.play().catch(()=>{});}catch(e){}}
function bgmSync(){if(!BG)return;if(bgmMuted())BG.pause();else BG.play().catch(()=>{});}
(function(){const f=()=>{startBgm();['pointerdown','touchstart','keydown'].forEach(t=>removeEventListener(t,f,true));};['pointerdown','touchstart','keydown'].forEach(t=>addEventListener(t,f,true));})();
document.addEventListener('visibilitychange',()=>{if(!BG)return;if(document.hidden)BG.pause();else bgmSync();});
(function(){const b=document.getElementById('bgmbtn');if(!b)return;const paint=()=>{const m=bgmMuted();b.classList.toggle('off',m);b.setAttribute('aria-pressed',m?'true':'false');};b.addEventListener('click',()=>{const m=!bgmMuted();try{localStorage.setItem('mute_admin',m?'1':'0');}catch(e){}paint();bgmSync();});paint();})();
window.__bgmState=()=>({paused:BG?BG.paused:null,volume:BG?BG.volume:null,loop:BG?BG.loop:null,t:BG?Math.round(BG.currentTime*10)/10:null,ready:BG?BG.readyState:null});

/* ===== عجلة الحظ ===== */
let WC = null, WROW = -1, LC = null;
let WOPEN = (function(){ try { return localStorage.getItem('admwheel') || 'run'; } catch (e) { return 'run'; } })();
const WDAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const wesc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
(function () {
  if (document.getElementById('wslice-css')) return;
  const st = document.createElement('style');
  st.id = 'wslice-css';
  st.textContent = '.wwheel2 svg{pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent}'
    + '.wwheel2 svg .wslice{pointer-events:all;cursor:pointer}'
    + '.wwheel2 svg .wslice:active{opacity:.8}'
    + '.wwheel2 svg text{pointer-events:none}'
    + '.wwheel2{width:280px;height:280px}'
    + '.whint{font-size:12px;color:#1a7f37;margin:-2px 0 10px;font-weight:800}'
    + '.wtot{font-size:13px;font-weight:900;margin:10px 2px 0;text-align:center}'
    + '.wok{width:100%;margin-top:10px}';
  document.head.appendChild(st);
})();
function wGuess(label) {
  let s = String(label == null ? '' : label).trim();
  s = s.replace(/[\u0660-\u0669]/g, function (d) { return String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)); })
       .replace(/[\u06F0-\u06F9]/g, function (d) { return String('\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9'.indexOf(d)); });
  if (!s) return { kind: 'gift', value: 0, txt: 'هدية' };
  if (/حظ\s*أوفر|حظ\s*اوفر|معلش|مفيش|لا\s*شيء/.test(s)) return { kind: 'none', value: 0, txt: 'مفيش جايزة' };
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(?:%|\u066A|\u2105|بالمية|بالمائه|في\s*المية|فى\s*المية)/);
  if (m) return { kind: 'pct', value: parseFloat(String(m[1]).replace(',', '.')), txt: 'خصم ' + m[1] + '%' };
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(?:جنيه|ج\.م|جم|ج)(?![\u0621-\u064A])/);
  if (m) return { kind: 'fixed', value: parseFloat(String(m[1]).replace(',', '.')), txt: 'خصم ' + m[1] + ' جنيه' };
  return { kind: 'gift', value: 0, txt: 'هدية: ' + String(label).trim() };
}
function wProbOf(w) { w = +w || 0; return w >= 4 ? 4 : w >= 2 ? 2 : 1; }
function wFit(label) {
  const s0 = String(label == null ? '' : label).trim();
  if (!s0) return { lines: ['—'], fs: 10.5 };
  const cap = 13;
  let lines;
  if (s0.length <= 9) {
    lines = [s0];
  } else {
    const ws = s0.split(/\s+/);
    let best = null, bestMax = 1e9;
    for (let k = 1; k < ws.length; k++) {
      const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' ');
      if (a.length > cap || b.length > cap) continue;
      const mx = Math.max(a.length, b.length);
      if (mx < bestMax) { bestMax = mx; best = [a, b]; }
    }
    lines = best || [s0];
  }
  const out = lines.map(function (l) { return l.length > cap ? l.slice(0, cap - 1).trim() + '…' : l; });
  const maxLen = Math.max.apply(null, out.map(function (l) { return l.length; }));
  const fs = maxLen <= 6 ? 10.5 : maxLen <= 8 ? 9.2 : maxLen <= 10 ? 8.2 : maxLen <= 12 ? 7.4 : 6.9;
  return { lines: out, fs: fs };
}
function wSpans(x, y, fit) {
  const y0 = y - (fit.lines.length > 1 ? fit.fs * 0.62 : 0);
  return fit.lines.map(function (ln, k) {
    return '<tspan x="' + x + '" y="' + (y0 + k * (fit.fs + 1.6)).toFixed(1) + '">' + wesc(ln) + '</tspan>';
  }).join('');
}
const wShort = p => p.kind === 'pct' ? (+p.value || 0) + '%' : p.kind === 'fixed' ? (+p.value || 0) + ' ج' : p.kind === 'gift' ? '🎁' : 'معلش';
const wKindName = k => k === 'pct' ? 'نسبة' : k === 'fixed' ? 'مبلغ' : k === 'gift' ? 'هدية' : 'معلش';
function wFlash(el, ok) {
  if (!el) return;
  el.textContent = ok ? '✓ اتحفظ' : 'مش اتحفظ';
  el.style.color = ok ? '#1a7f37' : '#b3261e';
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.textContent = ''; }, 1500);
}
async function loadWheel() {
  const box = $('#wheelbox'); if (!box) return;
  if (!PIN) { box.innerHTML = '<div class="hint2">ادخل الرقم السري الأول.</div>'; return; }
  box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  let r = null;
  try { r = await rpc('admin_wheel_get', { p_pin: PIN }); } catch (e) { r = null; }
  if (!r || !r.ok || !r.data || !r.data.cfg) {
    box.innerHTML = '<div class="hint2">مش قادر أجيب بيانات العجلة.<br><button class="abtn" id="w-retry" type="button">جرّب تاني</button></div>';
    return;
  }
  WC = r.data; WROW = -1; renderWheel();
  try { const l = await rpc('admin_loyalty_get', { p_pin: PIN }); if (l.ok && l.data) { LC = l.data; renderWheel(); } } catch (e) {}
}
function wSec(key, title, summary, body) {
  const open = WOPEN === key;
  return '<div class="wsec' + (open ? ' open' : '') + '" data-sec="' + key + '">'
    + '<button class="wsh" type="button" data-wt="' + key + '"><b>' + title + '</b><small>' + wesc(summary) + '</small><i>‹</i></button>'
    + '<div class="wsb"' + (open ? '' : ' hidden') + '>' + body + '</div></div>';
}
function wPrizeRow(p, i, totalW) {
  const open = WROW === i;
  const w = +p.weight || 0;
  const sub = w > 0 ? ('نسبة ' + w + '%') : 'مفيش جايزة';
  return '<div class="wrow2' + (open ? ' open' : '') + '" data-row="' + i + '">'
    + '<button class="wrhead" type="button" data-rowbtn="' + i + '"><em>' + (i + 1) + '</em><span class="wrinfo"><b>' + wesc(p.label) + '</b><small>' + sub + '</small></span><i class="chev">‹</i></button>'
    + '<div class="wredit"' + (open ? '' : ' hidden') + '>'
    + '<div class="wlbl">اسم الجايزة</div><input class="win" data-f="label" data-i="' + i + '" type="text" value="' + wesc(p.label || '') + '">'
    + '<div class="whint" id="wh-' + i + '">' + wesc(wGuess(p.label).txt) + '</div>'
    + '<div class="wlbl">النسبة %</div><input class="win" data-f="w" data-i="' + i + '" type="number" inputmode="numeric" min="0" max="100" step="1" value="' + w + '">'
    + '<button type="button" class="abtn wok" data-ok="' + i + '">تم</button>'
    + '<div class="wflash" id="ws-msg-' + i + '"></div></div></div>';
}
function wTotals() {
  const box = $('#wheelbox');
  const ps = (WC && WC.prizes) || [];
  let sum = 0, n = 0;
  ps.forEach(function (p, i) {
    const row = box ? box.querySelector('[data-row="' + i + '"]') : null;
    const v = row ? row.querySelector('input[data-f="w"]') : null;
    const w = v ? Math.max(0, Math.round(+v.value || 0)) : Math.max(0, Math.round(+p.weight || 0));
    if (w > 0) { sum += w; n++; }
  });
  return { sum: sum, n: n };
}
function wTotalLine() {
  const t = wTotals();
  const diff = 100 - t.sum;
  let txt, col;
  if (diff === 0) { txt = 'المجموع 100% — تمام'; col = '#1a7f37'; }
  else if (diff > 0) { txt = 'المجموع ' + t.sum + '% — فاضل ' + diff + '%'; col = '#9b2c20'; }
  else { txt = 'المجموع ' + t.sum + '% — زيادة ' + (-diff) + '%'; col = '#9b2c20'; }
  return '<div class="wtot" id="wtot" style="color:' + col + '">' + txt + '</div>';
}
async function wSaveRow(i) {
  const box = $('#wheelbox'); if (!box || !WC) return;
  const row = box.querySelector('[data-row="' + i + '"]');
  const p = (WC.prizes || [])[i]; if (!row || !p) return;
  const inp = row.querySelector('input[data-f="label"]');
  const win = row.querySelector('input[data-f="w"]');
  const label = inp ? inp.value : p.label;
  const w = win ? Math.min(100, Math.max(0, Math.round(+win.value || 0))) : Math.max(0, Math.round(+p.weight || 0));
  const g = w > 0 ? wGuess(label) : { kind: 'none', value: 0 };
  const r = await rpc('admin_wheel_prize_save', { p_pin: PIN, p_id: p.id, p_label: label, p_kind: g.kind, p_value: g.value, p_weight: w, p_active: p.active, p_sort: p.sort });
  if (r.ok && r.data) {
    WC = r.data;
    const np = WC.prizes[i];
    const nm = row.querySelector('.wrinfo b'); if (nm && np) nm.textContent = np.label;
    const sm = row.querySelector('.wrinfo small');
    if (sm && np) { const w2 = +np.weight || 0; sm.textContent = w2 > 0 ? ('نسبة ' + w2 + '%') : 'مفيش جايزة'; }
    const h = document.getElementById('wh-' + i); if (h && np) h.textContent = w2hint(np);
    const tx = document.getElementById('wtx-' + i);
    if (tx && np) {
      const f2 = wFit(np.label);
      const sp0 = tx.querySelector('tspan');
      const x0 = sp0 ? sp0.getAttribute('x') : '100';
      tx.setAttribute('font-size', f2.fs);
      tx.innerHTML = wSpans(x0, +tx.getAttribute('data-y'), f2);
    }
    const tl = document.getElementById('wtot');
    if (tl) tl.outerHTML = wTotalLine();
    wFlash(document.getElementById('ws-msg-' + i), true);
  } else wFlash(document.getElementById('ws-msg-' + i), false);
}
function w2hint(np) { return (+np.weight || 0) > 0 ? wGuess(np.label).txt : 'مفيش جايزة — النسبة صفر'; }
function renderWheel() {
  const box = $('#wheelbox'); if (!box || !WC) return;
  const c = WC.cfg || {}, st = WC.stats || {}, ps = WC.prizes || [];
  const days = (c.days || []).map(Number);
  const totalW = ps.filter(p => p.active).reduce((s, p) => s + (+p.weight || 0), 0);

  const runBody = '<div class="wrow"><span>العجلة شغالة للعملاء</span><label class="wsw"><input type="checkbox" id="w-on"' + (c.enabled ? ' checked' : '') + '><i></i></label></div><div class="wflash" id="w-run-msg"></div>';
  const daysBody = '<div class="wdays">' + WDAYS.map((d, i) => '<button type="button" class="wday' + (days.includes(i) ? ' on' : '') + '" data-wd="' + i + '">' + d + '</button>').join('') + '</div><div class="wflash" id="w-days-msg"></div>';
  const condBody = '<div class="wlbl">أقصى عدد لفات لكل عميل</div><input class="win" type="number" inputmode="numeric" id="w-max" min="1" max="10" value="' + (c.max_spins || 1) + '"><div class="wflash" id="w-max-msg"></div>'
    + '<div class="wlbl">أقل قيمة طلب يتأهل للعجلة (ج.م)</div><input class="win" type="number" inputmode="numeric" id="w-min" min="0" value="' + (+c.min_order || 0) + '"><div class="wflash" id="w-min-msg"></div>'
    + '<div class="wlbl">عنوان العجلة</div><input class="win" type="text" id="w-title" value="' + wesc(c.title || '') + '"><div class="wflash" id="w-title-msg"></div>'
    + '<div class="wlbl">الجملة اللي تحتها</div><input class="win" type="text" id="w-sub" value="' + wesc(c.sub || '') + '"><div class="wflash" id="w-sub-msg"></div>';

  const seg = ps.length ? 360 / ps.length : 45;
  const cols = ['#0e2b4d', '#f5c945', '#123a63', '#e8b93b', '#0a2038', '#f7d774', '#153a63', '#d8a219'];
  const pt = (a, r) => { const rad = (a - 90) * Math.PI / 180; return [100 + r * Math.cos(rad), 100 + r * Math.sin(rad)]; };
  const wedges = ps.map((p, i) => {
    const a0 = i * seg, a1 = (i + 1) * seg;
    const p0 = pt(a0, 100), p1 = pt(a1, 100);
    const d = 'M100,100 L' + p0[0].toFixed(2) + ',' + p0[1].toFixed(2) + ' A100,100 0 ' + (seg > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ',' + p1[1].toFixed(2) + ' Z';
    const lp = pt(a0 + seg / 2, 70);
    const fit = wFit(p.label);
    const slSel = (WROW === i) ? ' stroke="#f5c945" stroke-width="3"' : '';
    return '<path class="wslice" data-slice="' + i + '" d="' + d + '" fill="' + cols[i % cols.length] + '"' + slSel + '></path>'
      + '<text pointer-events="none" id="wtx-' + i + '" data-y="' + lp[1].toFixed(1) + '" text-anchor="middle" dominant-baseline="central" font-size="' + fit.fs + '" font-weight="900" fill="' + (i % 2 ? '#0b2a4a' : '#f7e7a8') + '">' + wSpans(lp[0].toFixed(1), lp[1], fit) + '</text>';
  }).join('');
  const prizesBody = '<div class="hint2" style="margin:0 0 8px">دوس على أي خانة في العجلة يفتح لك كتابتها على طول. أو من الصفوف تحت.</div>'
    + '<div class="wwheel2"><svg class="wsvg" viewBox="0 0 200 200" width="100%" height="100%">' + wedges
    + '<circle pointer-events="none" cx="100" cy="100" r="18" fill="#f5c945" stroke="#0b2a4a" stroke-width="3"></circle>'
    + '<text x="100" y="100" text-anchor="middle" dominant-baseline="central" font-size="15">🎡</text></svg></div>'
    + '<div id="wlist">' + ps.map((p, i) => wPrizeRow(p, i, totalW)).join('') + '</div>'
    + wTotalLine();

  const numsBody = '<div class="wstat"><div><b>' + (st.spins || 0) + '</b>لفة</div><div><b>' + (st.winners || 0) + '</b>كسبوا</div><div><b>' + (st.used || 0) + '</b>استخدموا</div></div>'
    + '<div class="hint2" style="margin:14px 0 6px">تصفير بيمسح كل اللفات والجوائز اللي اتكسبت ولسه ما استخدمتش، ومش بيلمس الهدايا ولا الإعدادات ولا الطلبات.</div>'
    + '<button class="abtn danger" id="w-reset" type="button">تصفير اللفات والجوائز</button><div class="wflash" id="w-rmsg"></div>';

  const loyBody = '<div class="wrow"><span>كارت القبطان شغال للعملاء</span><label class="wsw"><input type="checkbox" id="loy-on"' + ((LC && LC.enabled) ? ' checked' : '') + '><i></i></label></div><div class="wflash" id="loy-on-msg"></div><div class="wlbl">اسم الكارت</div><input class="win" type="text" id="loy-title" value="' + wesc((LC && LC.title) || 'كارت القبطان') + '">'
    + '<div class="wlbl">اسم الهدية (بعد 10 طلبات)</div><input class="win" type="text" id="loy-reward" value="' + wesc((LC && LC.reward) || '') + '"><div class="wflash" id="loy-msg"></div>';
  box.innerHTML = wSec('run', 'التشغيل', c.enabled ? 'شغالة للعملاء' : 'مقفولة', runBody)
    + wSec('days', 'الأيام', days.length + ' أيام من 7', daysBody)
    + wSec('cond', 'شروط اللف', 'لفة لكل عميل · أقل طلب ' + (+c.min_order || 0) + ' ج', condBody)
    + wSec('prizes', 'الهدايا', ps.length + ' خانات', prizesBody)
    + wSec('loyalty', 'كارت القبطان', (LC && LC.cards ? LC.cards + ' هدية اتسلمت' : '10 طلبات = هدية'), loyBody)
    + wSec('nums', 'الأرقام', (st.spins || 0) + ' لفة · ' + (st.winners || 0) + ' كسبوا', numsBody);
}
function wOpenRow(i, kb, keep) {
  const box = $('#wheelbox'); if (!box) return;
  const y = window.scrollY;
  WROW = (keep || WROW !== i) ? i : -1;
  const ps = WC.prizes || [];
  const totalW = ps.filter(p => p.active).reduce((s, p) => s + (+p.weight || 0), 0);
  const list = document.getElementById('wlist');
  if (list) list.innerHTML = ps.map((p, k) => wPrizeRow(p, k, totalW)).join('');
  box.querySelectorAll('[data-slice]').forEach(function (p) {
    const on = (+p.dataset.slice === WROW);
    p.setAttribute('stroke', on ? '#f5c945' : 'none');
    p.setAttribute('stroke-width', on ? '3' : '0');
  });
  window.scrollTo(0, y);
  if (kb && WROW === i) wKb(i);
}
function wKb(i) {
  const box = $('#wheelbox'); if (!box) return;
  const inp = box.querySelector('[data-row="' + i + '"] input[data-f="label"]');
  if (!inp) return;
  try { inp.focus({ preventScroll: true }); } catch (x) { try { inp.focus(); } catch (y) {} }
  try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {}
  setTimeout(function () {
    try { inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {}
  }, 70);
}
document.addEventListener('click', async e => {
  const box = $('#wheelbox'); if (!box || !box.contains(e.target)) return;
  const t = e.target.closest('[data-wt]');
  if (t) {
    WOPEN = (WOPEN === t.dataset.wt) ? '' : t.dataset.wt;
    try { localStorage.setItem('admwheel', WOPEN); } catch (x) {}
    const y = window.scrollY; renderWheel(); window.scrollTo(0, y);
    return;
  }
  const sl = e.target.closest ? e.target.closest('[data-slice]') : null;
  if (sl) { wOpenRow(+sl.dataset.slice, true, true); return; }
  const rb2 = e.target.closest('[data-rowbtn]');
  if (rb2) { wOpenRow(+rb2.dataset.rowbtn, true); return; }
  const d = e.target.closest('[data-wd]');
  if (d) {
    d.classList.toggle('on');
    const days = Array.prototype.slice.call(box.querySelectorAll('.wday.on')).map(b => +b.dataset.wd);
    const r = await rpc('admin_wheel_save', { p_pin: PIN, p_enabled: null, p_days: days, p_max: null, p_title: null, p_sub: null, p_min: null });
    if (r.ok && r.data) { WC = r.data; wFlash(document.getElementById('w-days-msg'), true); const s2 = box.querySelector('[data-sec=days] .wsh small'); if (s2) s2.textContent = days.length + ' أيام من 7'; }
    else wFlash(document.getElementById('w-days-msg'), false);
    return;
  }
  const okb = e.target.closest('[data-ok]');
  if (okb) { const oi = +okb.dataset.ok; await wSaveRow(oi); wOpenRow(oi); return; }
  const rt = e.target.closest('#w-retry');
  if (rt) { loadWheel(); return; }
  const rb = e.target.closest('#w-reset');
  if (rb) {
    if (!rb.dataset.armed) {
      rb.dataset.armed = '1'; rb.textContent = 'متأكد؟ اضغط تاني للمسح'; rb.classList.add('armed');
      const stt = (WC && WC.stats) ? WC.stats : {};
      const nSpin = +stt.spins || 0, nPrz = +stt.unused_prizes || 0;
      const m0 = document.getElementById('w-rmsg');
      if (m0) { m0.style.color = '#9b2c20'; m0.textContent = (nSpin + nPrz) ? ('هتمسح ' + nSpin + ' لفة و' + nPrz + ' جائزة لسه ما استخدمتش. اضغط تاني خلال 5 ثواني للتأكيد.') : 'مفيش حاجة تتمسح دلوقتي — العجلة مفيهاش لفات ولا جوائز مستنية.'; }
      if (!(nSpin + nPrz)) { delete rb.dataset.armed; rb.textContent = 'تصفير اللفات والجوائز'; rb.classList.remove('armed'); return; }
      setTimeout(() => { if (!rb.isConnected) return; delete rb.dataset.armed; rb.textContent = 'تصفير اللفات والجوائز'; rb.classList.remove('armed'); const m1 = document.getElementById('w-rmsg'); if (m1) m1.textContent = ''; }, 5000);
      return;
    }
    delete rb.dataset.armed; rb.disabled = true; rb.textContent = 'بيمسح...';
    const r = await rpc('admin_wheel_reset', { p_pin: PIN });
    if (r.ok && r.data) { WC = r.data; WROW = -1; renderWheel(); const m = document.getElementById('w-rmsg'); if (m) { m.style.color = '#1a7f37'; m.textContent = 'اتمسح ' + (r.data.cleared || 0) + ' لفة ✓'; } }
    else { rb.disabled = false; rb.textContent = 'تصفير اللفات والجوائز'; wFlash(document.getElementById('w-rmsg'), false); }
    return;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.f === 'label') {
    const i = +t.dataset.i;
    const h = document.getElementById('wh-' + i);
    if (h) h.textContent = wGuess(t.value).txt;
    return;
  }
  if (t.dataset.f === 'w') {
    const tl = document.getElementById('wtot');
    if (tl) tl.outerHTML = wTotalLine();
  }
});
document.addEventListener('change', async e => {
  const box = $('#wheelbox'); if (!box || !box.contains(e.target)) return;
  const f = e.target.dataset ? e.target.dataset.f : null;
  if (f === 'label') { await wSaveRow(+e.target.dataset.i); return; }
  const id = e.target.id;
  if (id === 'w-on') {
    const r = await rpc('admin_wheel_save', { p_pin: PIN, p_enabled: e.target.checked, p_days: null, p_max: null, p_title: null, p_sub: null, p_min: null });
    if (r.ok && r.data) { WC = r.data; wFlash(document.getElementById('w-run-msg'), true); const s2 = box.querySelector('[data-sec=run] .wsh small'); if (s2) s2.textContent = e.target.checked ? 'شغالة للعملاء' : 'مقفولة'; }
    else { e.target.checked = !e.target.checked; wFlash(document.getElementById('w-run-msg'), false); }
    return;
  }
  if (id === 'loy-on') {
    const r = await rpc('admin_loyalty_save', { p_pin: PIN, p_reward: null, p_enabled: e.target.checked, p_title: null });
    if (r.ok && r.data) { LC = r.data; wFlash(document.getElementById('loy-on-msg'), true); const sm = box.querySelector('[data-sec=loyalty] .wsh small'); if (sm) sm.textContent = (LC.cards || 0) + ' هدية اتسلمت'; }
    else { e.target.checked = !e.target.checked; wFlash(document.getElementById('loy-on-msg'), false); }
    return;
  }
  if (id === 'loy-reward' || id === 'loy-title') {
    const tr = document.getElementById('loy-title'), rr = document.getElementById('loy-reward');
    const r = await rpc('admin_loyalty_save', { p_pin: PIN, p_reward: (rr ? rr.value : (LC && LC.reward) || ''), p_enabled: null, p_title: (tr ? tr.value : (LC && LC.title) || '') });
    if (r.ok && r.data) { LC = r.data; wFlash(document.getElementById('loy-msg'), true); const sm = box.querySelector('[data-sec=loyalty] .wsh small'); if (sm) sm.textContent = (LC.cards || 0) + ' هدية اتسلمت'; }
    else wFlash(document.getElementById('loy-msg'), false);
    return;
  }
  const map = { 'w-max': ['p_max', 'w-max-msg'], 'w-min': ['p_min', 'w-min-msg'], 'w-title': ['p_title', 'w-title-msg'], 'w-sub': ['p_sub', 'w-sub-msg'] };
  const m = map[id]; if (!m) return;
  const body = { p_pin: PIN, p_enabled: null, p_days: null, p_max: null, p_title: null, p_sub: null, p_min: null };
  body[m[0]] = (id === 'w-title' || id === 'w-sub') ? e.target.value : (+e.target.value || 0);
  const r = await rpc('admin_wheel_save', body);
  if (r.ok && r.data) { WC = r.data; wFlash(document.getElementById(m[1]), true); const s2 = box.querySelector('[data-sec=cond] .wsh small'); if (s2) s2.textContent = 'لفة لكل عميل · أقل طلب ' + (+WC.cfg.min_order || 0) + ' ج'; }
  else wFlash(document.getElementById(m[1]), false);
});

/* ===== تجميع المنتجات + ترتيب بالسحب ===== */
const CAT_ORDER = ['منظفات', 'عطور', 'شخصية'];
const catOf = p => { const s = String(p.cat == null ? '' : p.cat).replace(/\s+/g, ' ').trim(); return s === 'عطور' ? 'عطور' : s === 'شخصية' ? 'شخصية' : 'منظفات'; };
const catLabel = c => c === 'عطور' ? '🪔 معطر وبخور' : c === 'شخصية' ? '🧼 العناية الشخصية' : '🧴 منظفات';
function grouped(list) {
  const map = {};
  (list || []).forEach(p => { const c = catOf(p); (map[c] = map[c] || []).push(p); });
  const keys = CAT_ORDER.concat(Object.keys(map).filter(k => CAT_ORDER.indexOf(k) < 0));
  return keys.map(k => ({ cat: k, label: catLabel(k), items: map[k] || [] }));
}
let DRG = null;
function ordRenumber(grp) {
  Array.prototype.slice.call(grp.querySelectorAll('.pli')).forEach((r, i) => { const n = r.querySelector('.no'); if (n) n.textContent = i + 1; });
}
function ordCommit() {
  const grps = Array.prototype.slice.call(document.querySelectorAll('#list .ordgrp'));
  const ids = [];
  grps.forEach(g => Array.prototype.slice.call(g.querySelectorAll('.pli')).forEach(r => ids.push(+r.dataset.rid)));
  const map = {}; rows.forEach(p => { map[p.id] = p; });
  const out = ids.map(id => map[id]).filter(Boolean);
  rows.forEach(p => { if (ids.indexOf(p.id) < 0) out.push(p); });
  rows = out;
  rows.forEach((p, k) => { p.sort = (k + 1) * 10; });
  const m = $('#ordmsg'); if (m) { m.textContent = 'بيتحفظ...'; m.style.color = '#6b7a8c'; }
  saveOrder();
}
document.addEventListener('pointerdown', e => {
  if (!ORD) return;
  const h = e.target.closest && e.target.closest('#list .rdrag');
  if (!h) return;
  const row = h.closest('.pli'); if (!row) return;
  e.preventDefault();
  DRG = { row: row, y0: e.clientY, pid: e.pointerId, on: false, t: setTimeout(() => {
    if (!DRG) return;
    DRG.on = true;
    row.classList.add('drag');
    try { h.setPointerCapture(DRG.pid); } catch (x) {}
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) {} }
  }, 200) };
}, { passive: false });
document.addEventListener('pointermove', e => {
  if (!DRG) return;
  if (!DRG.on) { if (Math.abs(e.clientY - DRG.y0) > 12) { clearTimeout(DRG.t); DRG = null; } return; }
  e.preventDefault();
  const row = DRG.row;
  const over = document.elementFromPoint(e.clientX, e.clientY);
  const overGrp = over && over.closest ? over.closest('.ordgrp') : null;
  if (overGrp && overGrp !== row.parentElement) { overGrp.appendChild(row); }
  const grp = row.parentElement; if (!grp) return;
  const before = row.getBoundingClientRect();
  const sibs = Array.prototype.slice.call(grp.querySelectorAll('.pli')).filter(x => x !== row);
  let target = null;
  for (let i = 0; i < sibs.length; i++) { const r = sibs[i].getBoundingClientRect(); if (e.clientY >= r.top && e.clientY <= r.bottom) { target = sibs[i]; break; } }
  if (target) {
    const r = target.getBoundingClientRect();
    if (e.clientY > r.top + r.height / 2) { if (target.nextSibling !== row) grp.insertBefore(row, target.nextSibling); }
    else if (target.previousSibling !== row) { grp.insertBefore(row, target); }
    const after = row.getBoundingClientRect();
    DRG.y0 += (after.top - before.top);
    ordRenumber(grp);
  }
  row.style.transform = 'translateY(' + (e.clientY - DRG.y0) + 'px)';
}, { passive: false });
function ordEnd() {
  if (!DRG) return;
  clearTimeout(DRG.t);
  const d = DRG; DRG = null;
  if (!d.on) return;
  d.row.classList.remove('drag');
  d.row.style.transform = '';
  const grp = d.row.parentElement;
  ordRenumber(grp);
  const pid = +d.row.dataset.rid;
  const p = rows.find(x => x.id === pid);
  const targetCat = grp ? grp.getAttribute('data-cat') : null;
  if (p && targetCat && catOf(p) !== targetCat) {
    p.cat = targetCat;
    rpc('admin_set_cat', { p_pin: PIN, p_id: pid, p_cat: targetCat }).then(r => {
      const m = $('#ordmsg');
      if (m) { m.textContent = (r && r.ok) ? '✓ اتنقل للقسم ' + catLabel(targetCat) : 'فشل النقل — جرّب تاني'; m.style.color = (r && r.ok) ? '#1a7f37' : '#b3261e'; }
      if (!(r && r.ok)) load();
    }).catch(() => {});
  }
  ordCommit();
}
document.addEventListener('change', async e => {
  const sel = e.target && e.target.closest ? e.target.closest('.mcat') : null;
  if (!sel) return;
  const pid = +sel.getAttribute('data-mcat');
  const cat = sel.value;
  const p = rows.find(x => x.id === pid); if (!p) return;
  const m = $('#ordmsg'); if (m) { m.textContent = 'بنقل...'; m.style.color = '#6b7a8c'; }
  const r = await rpc('admin_set_cat', { p_pin: PIN, p_id: pid, p_cat: cat }).catch(() => null);
  if (r && r.ok) {
    p.cat = cat;
    if (m) { m.textContent = '✓ ' + p.name + ' اتنقل لـ ' + catLabel(cat); m.style.color = '#1a7f37'; }
    renderOrd();
  } else {
    if (m) { m.textContent = 'فشل النقل — جرّب تاني'; m.style.color = '#b3261e'; }
    sel.value = catOf(p);
  }
});
document.addEventListener('pointerup', ordEnd);
document.addEventListener('pointercancel', ordEnd);


/* ===== نقاط ===== */
async function loadPointsAdmin() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=key,value&key=in.(points_on,points_per_egp,points_to_egp)', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
    const d = await r.json(); const g = {};
    (d || []).forEach(x => { g[x.key] = x.value; });
    if ($('#pts_on')) $('#pts_on').checked = (g.points_on || 'on') === 'on';
    if ($('#pts_per')) $('#pts_per').value = g.points_per_egp || 10;
    if ($('#pts_to')) $('#pts_to').value = g.points_to_egp || 10;
  } catch (e) {}
}
if ($('#savepts')) $('#savepts').onclick = async () => {
  const m = $('#ptsmsg');
  const per = parseFloat($('#pts_per').value), to = parseFloat($('#pts_to').value);
  if (!(per >= 1) || !(to >= 1)) { m.className = 'msg err'; m.textContent = 'اكتب أرقام أكبر من صفر'; return; }
  const r = await rpc('admin_points_save', { p_pin: PIN, p_on: $('#pts_on').checked, p_per: per, p_to: to }).catch(() => null);
  if (r && r.ok && r.data === true) { m.className = 'msg ok'; m.textContent = 'اتحفظ ✓'; }
  else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — اتأكد من الرقم السري'; }
};
loadPointsAdmin();

/* ===== إعادة الشراء ===== */
async function loadReorderAdmin() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=key,value&key=in.(reorder_on,reorder_days)', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
    const d = await r.json(); const g = {};
    (d || []).forEach(x => { g[x.key] = x.value; });
    if ($('#re_on')) $('#re_on').checked = (g.reorder_on || 'on') === 'on';
    if ($('#re_days')) $('#re_days').value = g.reorder_days || 21;
  } catch (e) {}
}
if ($('#savereo')) $('#savereo').onclick = async () => {
  const m = $('#remsg'); const dv = parseInt($('#re_days').value, 10);
  if (!(dv >= 1 && dv <= 365)) { m.className = 'msg err'; m.textContent = 'اكتب عدد أيام بين ١ و٣٦٥'; return; }
  const r1 = await rpc('admin_set_setting', { p_pin: PIN, p_key: 'reorder_on', p_value: $('#re_on').checked ? 'on' : 'off' }).catch(() => null);
  const r2 = await rpc('admin_set_setting', { p_pin: PIN, p_key: 'reorder_days', p_value: String(dv) }).catch(() => null);
  if (r1 && r1.ok && r1.data === true && r2 && r2.ok && r2.data === true) { m.className = 'msg ok'; m.textContent = 'اتحفظ ✓'; }
  else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — اتأكد من الرقم السري'; }
};
loadReorderAdmin();

/* ===== المساعد الذكي (بوت خدمة العملاء) ===== */
async function loadAutoReplyAdmin() {
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/app_settings?select=key,value&key=in.(autoreply_on,autoreply_delay)', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
    const d = await r.json(); const g = {};
    (d || []).forEach(x => { g[x.key] = x.value; });
    if ($('#ar_on')) $('#ar_on').checked = (g.autoreply_on || 'on') === 'on';
    if ($('#ar_delay')) $('#ar_delay').value = g.autoreply_delay || 20;
  } catch (e) {}
  botStatus();
}
async function botStatus() {
  const el = $('#ar_status'); if (!el) return;
  const r = await rpc('admin_bot_status', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !r.data) { el.textContent = ''; return; }
  const d = r.data;
  el.textContent = (d.on ? '🟢 البوت شغال' : '🔴 البوت واقف') + ' · رد النهاردة: ' + d.replies_today + ' · استخدم ' + d.quota_used + ' من ' + d.quota_cap + ' سؤال للذكاء الاصطناعي النهاردة · ' + d.chats_total + ' محادثة';
}
if ($('#savear')) $('#savear').onclick = async () => {
  const m = $('#armsg');
  const dl = parseInt(($('#ar_delay') || {}).value, 10);
  if (!(dl >= 10 && dl <= 300)) { m.className = 'msg err'; m.textContent = 'اكتب وقت انتظار بين ١٠ و٣٠٠ ثانية'; return; }
  const r = await rpc('admin_set_setting', { p_pin: PIN, p_key: 'autoreply_on', p_value: $('#ar_on').checked ? 'on' : 'off' }).catch(() => null);
  const r2 = await rpc('admin_set_setting', { p_pin: PIN, p_key: 'autoreply_delay', p_value: String(dl) }).catch(() => null);
  if (r && r.ok && r.data === true && r2 && r2.ok && r2.data === true) { m.className = 'msg ok'; m.textContent = 'اتحفظ ✓'; botStatus(); }
  else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — اتأكد من الرقم السري'; }
};
loadAutoReplyAdmin();

if ($('#aitest2')) $('#aitest2').onclick = async () => {
  const m = $('#aimsg'); const q = ($('#aiq').value || '').trim();
  if (!q) { m.className = 'msg err'; m.textContent = 'اكتب سؤال الأول'; return; }
  m.className = 'msg'; m.textContent = 'البوت بيفكر...';
  try {
    const r = await fetch(SUPA_URL + '/functions/v1/cs-bot', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'test', q: q, phone: '' }) });
    const d = await r.json();
    if (d && d.ok && d.answer) { m.className = 'msg ok'; m.textContent = 'رد البوت: ' + d.answer; }
    else if (d && d.error === 'no_key') { m.className = 'msg err'; m.textContent = 'مفيش مفتاح محفوظ على السيرفر'; }
    else { m.className = 'msg err'; m.textContent = 'البوت مش قادر يرد دلوقتي — جرّب تاني'; }
  } catch (e) { m.className = 'msg err'; m.textContent = 'مفيش اتصال — جرّب تاني'; }
};

if ($('#aitest')) $('#aitest').onclick = async () => {
  const m = $('#aimsg2'); m.className = 'msg'; m.textContent = 'بختبر...';
  try {
    const r = await fetch(SUPA_URL + '/functions/v1/ai-ask', { method: 'POST', headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true }) });
    const d = await r.json();
    if (d && d.ok) { m.className = 'msg ok'; m.textContent = 'شغال ✓ (' + (d.model || '') + ')'; }
    else if (d && d.error === 'no_key') { m.className = 'msg err'; m.textContent = 'مفيش مفتاح محفوظ على السيرفر'; }
    else { m.className = 'msg err'; m.textContent = 'المفتاح مش شغال — اتأكد منه أو غيّره'; }
  } catch (e) { m.className = 'msg err'; m.textContent = 'مفيش اتصال — جرّب تاني'; }
};

/* ===== إشعار جماعي ===== */
async function bcFillProducts() {
  const sel = $('#bc_prod'); if (!sel || sel.dataset.f) return;
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/products?select=id,name,price,opts&order=sort', { headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON } });
    const list = (await r.json()) || [];
    sel.innerHTML = list.filter(p => +p.price > 0 || (p.opts && p.opts.sizes && p.opts.sizes.length)).map(p => '<option value="' + p.id + '">' + esc(p.name) + '</option>').join('');
    sel.dataset.f = '1';
  } catch (e) {}
}
if ($('#bc_target')) $('#bc_target').onchange = () => { const t = $('#bc_target').value; bcFillProducts(); $('#bc_prod').hidden = t !== 'product'; };
async function bcLog() {
  const el = $('#bc_hist'); if (!el) return;
  const r = await rpc('admin_broadcast_log', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data) || !r.data.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<b style="display:block;margin:10px 0 4px">آخر الإشعارات</b>' + r.data.map(x => {
    const when = new Date(x.at).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const st = x.dry ? 'تجربة (متبعتش)' : (x.test ? 'تجريبي' : 'اتوصل لـ ' + (x.sent || 0) + ' من ' + (x.total || 0));
    return '<div style="padding:6px 0;border-bottom:1px solid #eee"><b>' + esc(x.title) + '</b> — ' + st + '<br><small style="color:#889">' + when + ' · ' + esc(String(x.body || '').slice(0, 60)) + '</small></div>';
  }).join('');
}
bcLog();
async function bcSend(isTest) {
  const m = $('#bcmsg');
  const title = ($('#bc_title').value || '').trim();
  const body = ($('#bc_body').value || '').trim();
  if (title.length < 2) { m.className = 'msg err'; m.textContent = 'اكتب عنوان للإشعار'; return; }
  if (body.length < 2) { m.className = 'msg err'; m.textContent = 'اكتب نص الإشعار'; return; }
  const tgt = $('#bc_target').value;
  let url = '';
  if (tgt === 'offers') url = 'https://qobtan.github.io/?offers=1';
  else if (tgt === 'product') { await bcFillProducts(); const id = $('#bc_prod').value; if (!id) { m.className = 'msg err'; m.textContent = 'اختار المنتج'; return; } url = 'https://qobtan.github.io/?p=' + id; }
  if (!isTest) {
    if (!confirm('هيتبعت إشعار لكل العملاء اللي عندهم التطبيق:\n\n' + title + '\n' + body + '\n\nنكمل؟')) return;
  }
  m.className = 'msg'; m.textContent = isTest ? 'بيبعت النسخة التجريبية...' : 'بيبعت لكل العملاء...';
  const r = await rpc('admin_broadcast_send', { p_pin: PIN, p_title: title, p_body: body, p_url: url || null, p_dry: false, p_test: !!isTest }).catch(() => null);
  if (!r || !r.ok || !r.data || !r.data.ok) { m.className = 'msg err'; m.textContent = 'مابعتناش — اتأكد من الرقم السري'; return; }
  const n = r.data.devices || 0;
  m.className = 'msg ok'; m.textContent = isTest ? ('اتبعته ليك على ' + n + ' جهاز. استنى الإشعار على موبايلك.') : ('بيتبعت لـ ' + n + ' جهاز...');
  let tries = 0;
  const poll = setInterval(async () => {
    tries++;
    await bcLog();
    const lg = await rpc('admin_broadcast_log', { p_pin: PIN }).catch(() => null);
    const top = lg && lg.ok && lg.data && lg.data[0];
    if (top && !top.dry) { m.className = 'msg ok'; m.textContent = 'اتوصل لـ ' + (top.sent || 0) + ' من ' + (top.total || 0) + ' جهاز' + (top.invalid ? ' · ' + top.invalid + ' جهاز قديم اتشال' : '') + (top.errors ? ' · ' + top.errors + ' فشلوا' : ''); }
    if (tries >= 6) clearInterval(poll);
  }, 3000);
}
if ($('#bc_test')) $('#bc_test').onclick = () => bcSend(true);
if ($('#bc_send')) $('#bc_send').onclick = () => bcSend(false);

/* ===== تقرير آخر الشهر ===== */
function renderMonthReport() {
  const box = $('#profit');
  const t = cairoDay(new Date());
  const mStart = t.slice(0, 8) + '01';
  const pmEnd = addDays(mStart, -1), pmStart = pmEnd.slice(0, 8) + '01';
  const done = sumRange(mStart, t, ['delivered']);
  const pend = sumRange(mStart, t, ['new', 'confirmed', 'shipping']);
  const canc = sumRange(mStart, t, ['canceled']);
  const exp = expSum(mStart, t);
  const net = done.profit - exp;
  const prev = sumRange(pmStart, pmEnd, ['delivered']);
  const prevNet = prev.profit - expSum(pmStart, pmEnd);
  const avg = done.n ? done.sales / done.n : 0;
  const top = Object.entries(done.prod).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const mName = new Date(mStart + 'T12:00:00Z').toLocaleDateString('ar-EG', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const diff = net - prevNet;
  const cmp = (prev.n || done.n) ? ((diff >= 0 ? '▲ أعلى من الشهر اللي فات بـ ' : '▼ أقل من الشهر اللي فات بـ ') + egp(Math.abs(diff))) : '';
  const chips = [['today', 'النهاردة'], ['yday', 'إمبارح'], ['week', 'آخر ٧ أيام'], ['month', 'الشهر ده'], ['mreport', '📊 تقرير الشهر']].map(f => '<button type="button" class="ochip ' + (f[0] === 'mreport' ? 'on' : '') + '" data-pf="' + f[0] + '">' + f[1] + '</button>').join('');
  const share = 'تقرير ' + mName + '\nأوردرات مسلّمة: ' + done.n + '\nالإيراد: ' + egp(done.sales) + '\nالتكلفة: ' + egp(done.cost) + '\nمصروفات: ' + egp(exp) + '\nصافي الربح: ' + egp(net) + (cmp ? '\n' + cmp : '') + (top.length ? '\nأكثر المنتجات: ' + top.map(x => x[0] + ' (' + x[1] + ')').join('، ') : '');
  box.innerHTML = '<div class="pchips">' + chips + '</div>' +
  '<div class="pv ' + (net > 0 ? 'good' : 'bad') + '"><div class="vt">صافي ربح ' + mName + '</div><div class="vp">' + egp(net) + '</div><div class="vs">' + done.n + ' أوردر اتسلّم · متوسط الأوردر ' + egp(avg) + '</div>' + (cmp ? '<div class="vs" style="margin-top:6px">' + cmp + '</div>' : '') + '</div>' +
  '<div class="pgrid">' +
    '<div class="pst"><span>إيراد الشهر</span><b>' + egp(done.sales) + '</b></div>' +
    '<div class="pst"><span>تكلفة المنتجات</span><b>' + egp(done.cost) + '</b></div>' +
    '<div class="pst"><span>مصروفات</span><b>' + egp(exp) + '</b></div>' +
    '<div class="pst"><span>أوردرات لسه مفتوحة</span><b>' + pend.n + '</b></div>' +
    '<div class="pst"><span>أوردرات ملغية</span><b>' + canc.n + '</b></div>' +
    '<div class="pst"><span>قطع اتباعت</span><b>' + done.qty + '</b></div>' +
  '</div>' +
  (top.length ? '<div style="margin:14px 0 6px;font-weight:800;color:#0b2a4a">أكثر ٣ منتجات</div><div class="pgrid">' + top.map((x, i) => '<div class="pst"><span>' + (i + 1) + '. ' + x[0] + '</span><b>' + x[1] + ' قطعة</b></div>').join('') + '</div>' : '') +
  '<a class="wa" style="display:block;text-align:center;text-decoration:none;margin-top:12px" href="https://wa.me/?text=' + encodeURIComponent(share) + '" target="_blank" rel="noopener">📤 شارك التقرير على واتساب</a>';
}

/* ===== حاسبة سعر المنتج ===== */
function calcHtml() {
  const st = 'width:100%;padding:9px;border:1.5px solid #dfe6ee;border-radius:10px;font:inherit;font-size:15px;margin-top:6px';
  return '<div style="margin:18px 0 8px;font-weight:800;color:#0b2a4a">🧮 حاسبة سعر المنتج</div>' +
    '<div class="pgrid" style="gap:8px">' +
    '<div class="pst"><span>سعر الشراء للقطعة</span><input class="calc-in" id="calc-cost" type="number" inputmode="decimal" min="0" placeholder="0" style="' + st + '"></div>' +
    '<div class="pst"><span>نسبة الربح المطلوبة %</span><input class="calc-in" id="calc-pct" type="number" inputmode="decimal" min="0" value="30" style="' + st + '"></div>' +
    '<div class="pst"><span>مصاريف زيادة للقطعة</span><input class="calc-in" id="calc-extra" type="number" inputmode="decimal" min="0" value="0" style="' + st + '"></div>' +
    '</div>' +
    '<div class="pv good" id="calc-out"><div class="vt">سعر البيع المقترح</div><div class="vp">—</div><div class="vs">اكتب سعر الشراء فوق</div></div>';
}
function calcRun() {
  const g = id => { const el = document.getElementById(id); return el ? (+el.value || 0) : 0; };
  const c = g('calc-cost'), p = g('calc-pct'), x = g('calc-extra');
  const out = document.getElementById('calc-out'); if (!out) return;
  const vp = out.querySelector('.vp'), vs = out.querySelector('.vs');
  if (!c) { vp.textContent = '—'; vs.textContent = 'اكتب سعر الشراء فوق'; return; }
  const raw = (c + x) * (1 + p / 100);
  const price = Math.ceil(raw / 5) * 5;
  vp.textContent = egp(price);
  vs.textContent = 'ربحك للقطعة ' + egp(price - c - x);
}
document.addEventListener('input', e => { if (e.target && e.target.classList && e.target.classList.contains('calc-in')) calcRun(); });

/* ===== ملخص اليوم بالصوت ===== */
function daySummaryText() {
  const t = cairoDay(new Date());
  const d = sumRange(t, t, ['delivered']);
  const p = sumRange(t, t, ['new', 'confirmed', 'shipping']);
  const c = sumRange(t, t, ['canceled']);
  const exp = expSum(t, t);
  const net = d.profit - exp;
  const top = Object.entries(d.prod).sort((a, b) => b[1] - a[1])[0];
  let s = 'ملخص النهاردة. ';
  s += (p.n + ' أوردر لسه شغال، و' + d.n + ' أوردر اتسلّم. ');
  s += ('الإيراد ' + Math.round(d.sales) + ' جنيه، وصافي المكسب ' + Math.round(net) + ' جنيه.');
  if (top) s += (' أكثر حاجة اتباعت ' + top[0] + '.');
  if (c.n) s += (' وفيه ' + c.n + ' أوردر ملغي.');
  return s;
}
function speakDaySummary() {
  const txt = daySummaryText();
  const box = document.getElementById('sumtxt');
  if (box) box.textContent = txt;
  const btn = document.getElementById('sum-speak');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ بجهّز الصوت...'; }
  const done = () => { if (btn) { btn.disabled = false; btn.textContent = '🔊 اسمع ملخص النهاردة'; } };
  const play = b => {
    try {
      const u = URL.createObjectURL(b);
      const a = new Audio(u);
      a.onended = () => { try { URL.revokeObjectURL(u); } catch (e) {} };
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => fallbackSpeak(txt));
    } catch (e) { fallbackSpeak(txt); }
  };
  try {
    fetch(SUPA_URL + '/functions/v1/push', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPA_ANON, Authorization: 'Bearer ' + SUPA_ANON }, body: JSON.stringify({ tts: true, text: txt }) })
      .then(r => { if (!r.ok) throw new Error('x'); return r.blob(); })
      .then(b => { play(b); done(); })
      .catch(() => { fallbackSpeak(txt); done(); });
  } catch (e) { fallbackSpeak(txt); done(); }
}
function fallbackSpeak(txt) {
  try {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt); u.lang = 'ar-EG'; u.rate = 0.95;
    const ar = (speechSynthesis.getVoices() || []).filter(v => /^ar/i.test(v.lang))[0];
    if (ar) u.voice = ar;
    speechSynthesis.speak(u);
  } catch (e) {}
}
function daySummaryHtml() {
  return '<div style="margin:18px 0 8px;font-weight:800;color:#0b2a4a">🔊 ملخص اليوم بالصوت</div>' +
    '<button type="button" id="sum-speak" style="width:100%;padding:12px;border-radius:12px;border:0;background:linear-gradient(135deg,#0f3a6b,#0b2a4a);color:#f6d77b;font:inherit;font-weight:800;font-size:15px;cursor:pointer">🔊 اسمع ملخص النهاردة</button>' +
    '<div id="sumtxt" style="margin-top:10px;font-size:14px;line-height:1.8;color:#14202e"></div>';
}
document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('#sum-speak'); if (b) { speakDaySummary(); } });

/* ===== 🤝 وعود العملاء — «وعدت عميل بكذا» ===== */
var PROM_KEY = '#وعود';
var PROM = { list: [], noteId: null, ready: false, editing: null };
function promId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function promParseBody(s) { try { const j = JSON.parse(String(s || '{}')); return (j && Array.isArray(j.p)) ? j.p : []; } catch (e) { return []; } }
async function promLoad(force) {
  if (PROM.ready && !force) return PROM.list;
  const r = await rpc('admin_get_notes', { p_pin: PIN }).catch(() => null);
  const list = (r && r.ok && Array.isArray(r.data)) ? r.data : [];
  const n = list.find(x => String(x.title || '').trim() === PROM_KEY);
  PROM.noteId = n ? n.id : null;
  PROM.list = n ? promParseBody(n.body).filter(p => p && p.text) : [];
  PROM.ready = true;
  promPaint();
  return PROM.list;
}
async function promSave() {
  const r = await rpc('admin_save_note', { p_pin: PIN, p_id: PROM.noteId || null, p_title: PROM_KEY, p_body: JSON.stringify({ v: 1, p: PROM.list }) }).catch(() => null);
  if (r && r.ok && r.data) { PROM.noteId = r.data; return true; }
  return false;
}
function promOpen() { return (PROM.list || []).filter(p => !p.done); }
function promDue() { return promOpen().filter(p => String(p.due || '') && String(p.due) <= todayK()).sort((a, b) => String(a.due).localeCompare(String(b.due))); }
function promDateTxt(d) {
  if (!d) return 'من غير ميعاد';
  const t = todayK();
  if (d === t) return 'النهاردة';
  if (d === addDays(t, 1)) return 'بكرة';
  try {
    const f = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00'));
    return String(d) < t ? 'فات ميعاده · ' + f : f;
  } catch (e) { return String(d); }
}
function promMineHtml(phone, name) {
  const mine = promOpen().filter(p => (phone && String(p.phone || '') === String(phone)) || (!phone && name && String(p.name || '') === String(name)));
  if (!mine.length) return '';
  return `<div class="pcard"><b style="font-size:14px;color:#0b2a4a">وعود مفتوحة لنفس العميل</b>${mine.map(p => `<div class="crow"><div class="cn">${esc(p.text)}<small>${esc(promDateTxt(p.due))}</small></div><button type="button" class="mbtn" data-promdone="${esc(p.id)}">✓ تم</button></div>`).join('')}</div>`;
}
function promPaint() {
  const due = promDue(), open = promOpen();
  const bd = $('#prbadge'); if (bd) { bd.textContent = due.length || ''; bd.hidden = !due.length; }
  const td = $('#td_promises');
  if (td) td.innerHTML = due.length ? `<div class="pwarn" style="background:#fff8e3;border-color:#f5c945;color:#5b4300">
      <b>🤝 عندك ${due.length} ${due.length === 1 ? 'وعد مستحق' : 'وعود مستحقة'}</b>
      <div class="hint2" style="color:#6b5518;margin:4px 0 6px">وعدت بيهم عملاء — علّم على اللي خلص.</div>
      ${due.slice(0, 3).map(p => `<button class="pli" type="button" data-go="promises"><span class="pn">${esc(p.name || 'عميل')}<small>${esc(String(p.text).slice(0, 70))} · ${esc(promDateTxt(p.due))}</small></span><i>‹</i></button>`).join('')}
      <button class="abtn sec" type="button" data-go="promises" style="margin-top:8px">شوف كل الوعود</button></div>` : '';
  const box = $('#prombox');
  if (!box) return;
  const soon = open.filter(p => String(p.due || '') > todayK()).sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')));
  const later = open.filter(p => !String(p.due || ''));
  const done = (PROM.list || []).filter(p => p.done).sort((a, b) => (+b.doneAt || 0) - (+a.doneAt || 0)).slice(0, 12);
  const row = (p, isDue) => `<div class="pcard" style="padding:12px !important;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:15px;color:#0b2a4a">${esc(p.name || 'عميل')}</b>
      <span class="bd" style="background:${isDue ? '#f5c945' : '#e8edf4'}">${esc(promDateTxt(p.due))}</span></div>
      <div style="font-size:14px;line-height:1.7;color:#14202e;margin:6px 0 8px">${esc(p.text)}</div>
      <div class="oc-ct"><button class="ob" type="button" data-promdone="${esc(p.id)}" style="flex:1.2;background:#e6f7ec;color:#137a3f;border:1px solid #a9dcbd">✓ خلص</button>${p.phone ? `<a class="ob call" style="flex:1" href="tel:${esc(p.phone)}">📞 اتصال</a>` : ''}<button class="ob" type="button" data-promdel="${esc(p.id)}" style="flex:.6;background:#fbe3e3;color:#b3261e;border:1px solid #f3b9b4">✕</button></div></div>`;
  const doneRow = p => `<div class="crow"><div class="cn">${esc(p.name || 'عميل')} · <span style="font-weight:400;color:#667">${esc(String(p.text).slice(0, 80))}</span><small>خلص يوم ${esc(p.doneDay ? promDateTxt(p.doneDay) : '—')}</small></div><button type="button" class="mdel" data-promdel="${esc(p.id)}">✕</button></div>`;
  box.innerHTML = `<div class="pgrid"><div class="pst"><span>مستحقة النهاردة</span><b>${due.length}</b></div><div class="pst"><span>وعود مفتوحة</span><b>${open.length}</b></div></div>
    <button class="abtn" type="button" data-promnew style="margin-bottom:12px">+ وعد جديد</button>
    <div style="font-size:15px;font-weight:800;color:#0b2a4a;margin:4px 2px 8px">مستحقة دلوقتي</div>
    ${due.length ? due.map(p => row(p, 1)).join('') : '<div class="pempty">مفيش وعود مستحقة النهاردة ✅</div>'}
    ${soon.length ? `<div style="font-size:15px;font-weight:800;color:#0b2a4a;margin:14px 2px 8px">بعد كده</div>` + soon.map(p => row(p, 0)).join('') : ''}
    ${later.length ? `<div style="font-size:15px;font-weight:800;color:#0b2a4a;margin:14px 2px 8px">من غير ميعاد</div>` + later.map(p => row(p, 0)).join('') : ''}
    ${done.length ? `<details class="pcard" style="margin-top:12px"><summary style="cursor:pointer;font-weight:700;color:#0b2a4a">خلصت (${done.length})</summary>${done.map(doneRow).join('')}</details>` : ''}`;
}
function promOpenSheet(opts) {
  const o0 = opts || {};
  PROM.editing = { name: o0.name || '', phone: o0.phone || '' };
  let o = $('#promedit');
  if (!o) { o = document.createElement('div'); o.id = 'promedit'; document.body.appendChild(o); }
  o.innerHTML = `<div class="phead"><button type="button" id="pr-close">‹ رجوع</button></div>
  <div class="pcard">
    <b style="font-size:16px;color:#0b2a4a">🤝 وعدت عميل بكذا</b>
    <div class="hint2" style="margin:4px 0 2px">اكتب الوعد والميعاد، وهيظهرلك في «وعود العملاء» لحد ما تعلّم عليه إنه خلص.</div>
    <label class="lbl">اسم العميل</label><input type="text" id="pr-name" value="${esc(o0.name || '')}" placeholder="مثال: أحمد مجدي">
    <label class="lbl">وعدته بإيه؟</label><textarea id="pr-text" rows="3" placeholder="مثال: أرد عليك بكرة بالسعر الجديد"></textarea>
    <label class="lbl">الميعاد</label><input type="date" id="pr-due" value="${todayK()}">
    <button class="abtn" type="button" id="pr-save">حفظ الوعد</button>
    <div class="msg" id="pr-msg"></div>
  </div>
  <div id="pr-mine">${promMineHtml(o0.phone, o0.name)}</div>`;
  o.hidden = false; o.scrollTop = 0; document.body.style.overflow = 'hidden';
  setTimeout(() => { const t = $('#pr-text'); if (t) t.focus(); }, 150);
}
function promCloseSheet() { const o = $('#promedit'); if (o) { o.hidden = true; document.body.style.overflow = ''; } promPaint(); }
function promMineRepaint() { const m = $('#pr-mine'); if (m && PROM.editing) m.innerHTML = promMineHtml(PROM.editing.phone, PROM.editing.name); }
function promRemind() {
  const due = promDue();
  if (!due.length) return;
  const day = todayK();
  let seen = null; try { seen = JSON.parse(localStorage.getItem('prom_seen') || 'null'); } catch (e) {}
  if (!seen || seen.day !== day || !Array.isArray(seen.ids)) seen = { day: day, ids: [] };
  const fresh = due.filter(p => seen.ids.indexOf(p.id) < 0);
  if (!fresh.length) return;
  alarm('🤝 عندك ' + due.length + (due.length === 1 ? ' وعد مستحق' : ' وعود مستحقة'), (fresh[0].name || 'عميل') + ': ' + String(fresh[0].text).slice(0, 60), 'promises');
  seen.ids = due.map(p => p.id);
  try { localStorage.setItem('prom_seen', JSON.stringify(seen)); } catch (e) {}
}
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const ob = t.closest('[data-prom-order]');
  if (ob) { const o = (ORDS || []).find(x => +x.id === +ob.dataset.promOrder); await promLoad(); promOpenSheet({ name: o ? o.customer_name : '', phone: o ? o.phone : '' }); return; }
  const cb = t.closest('[data-prom-cust]');
  if (cb) { await promLoad(); promOpenSheet({ name: cb.dataset.nm || '', phone: cb.dataset.promCust }); return; }
  if (t.closest('[data-promnew]')) { await promLoad(); promOpenSheet({}); return; }
  if (t.id === 'pr-close') { promCloseSheet(); return; }
  if (t.id === 'pr-save') {
    const m = $('#pr-msg'), name = $('#pr-name').value.trim(), text = $('#pr-text').value.trim(), due = $('#pr-due').value || todayK();
    if (!text) { m.className = 'msg err'; m.textContent = 'اكتب وعدت بإيه'; return; }
    if (!name) { m.className = 'msg err'; m.textContent = 'اكتب اسم العميل'; return; }
    m.className = 'msg'; m.textContent = 'بيحفظ...';
    PROM.list.push({ id: promId(), name: name, phone: (PROM.editing && PROM.editing.phone) || '', text: text, due: due, done: 0, made: Date.now() });
    const ok = await promSave();
    if (ok) { m.className = 'msg ok'; m.textContent = '✅ الوعد اتحفظ'; $('#pr-text').value = ''; promMineRepaint(); setTimeout(promCloseSheet, 650); }
    else { PROM.list.pop(); m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; }
    return;
  }
  const dn = t.closest('[data-promdone]');
  if (dn) {
    const p = PROM.list.find(x => String(x.id) === String(dn.dataset.promdone)); if (!p) return;
    p.done = 1; p.doneAt = Date.now(); p.doneDay = todayK();
    const ok = await promSave();
    if (ok) { toast('✓ اتعلّم إنه خلص'); promPaint(); promMineRepaint(); }
    else { p.done = 0; p.doneAt = 0; toast('✗ مااتحفظش، جرّب تاني', true); }
    return;
  }
  const dl = t.closest('[data-promdel]');
  if (dl) {
    const p = PROM.list.find(x => String(x.id) === String(dl.dataset.promdel)); if (!p) return;
    if (!confirm('تمسح الوعد ده؟')) return;
    const i = PROM.list.indexOf(p); PROM.list.splice(i, 1);
    const ok = await promSave();
    if (ok) { promPaint(); promMineRepaint(); } else { PROM.list.splice(i, 0, p); toast('✗ مااتمسحش، جرّب تاني', true); }
    return;
  }
});
setInterval(() => { if (!document.hidden && PIN) promLoad(true).then(promRemind); }, 300000);

/* ===== 🧴 منتجات راكدة: بقالها شهر مش بتتطلب ===== */
var DEAD = { orders: null, days: 30 };
async function deadOrders() {
  if (DEAD.orders) return DEAD.orders;
  const r = await rpc('admin_list_orders', { p_pin: PIN }).catch(() => null);
  DEAD.orders = (r && r.ok && Array.isArray(r.data)) ? r.data : (ORDS || []);
  return DEAD.orders;
}
function deadList() {
  const os = (DEAD.orders || (typeof TD !== 'undefined' && TD.orders) || ORDS || []).filter(o => o && o.status !== 'canceled');
  const last = {};
  os.forEach(o => { const d = cairoDay(o.created_at); (o.items || []).forEach(i => { if (!i || i.id == null) return; const k = String(i.id); if (!last[k] || d > last[k]) last[k] = d; }); });
  const t0 = Date.parse(todayK() + 'T12:00:00Z');
  return (rows || []).map(p => {
    const d = last[String(p.id)];
    if (!d) return { p: p, never: 1, days: 0 };
    return { p: p, never: 0, days: Math.max(0, Math.round((t0 - Date.parse(d + 'T12:00:00Z')) / 864e5)) };
  });
}
function deadPaint() {
  const box = $('#deadwarn'), tline = $('#td_dead');
  const all = deadList();
  const stale = all.filter(x => !x.never && x.days >= DEAD.days).sort((a, b) => b.days - a.days);
  const never = all.filter(x => x.never);
  if (box) box.innerHTML = (stale.length || never.length) ? `<div class="pwarn" style="background:#fff5e3;border-color:#f0c37a;color:#6b4a10">
      <b>🧴 ${stale.length ? stale.length + ' منتج بقالهم شهر مش بيتطلبوا' : 'منتجات لسه مطلتش ولا مرة'}</b>
      <div class="hint2" style="color:#6b4a10;margin:4px 0 6px">مش باينين قدام العميل. جرّب بوست أو عرض أو نزّل سعرهم شوية.</div>
      ${stale.slice(0, 10).map(x => `<button class="pli" type="button" data-open="${x.p.id}"><span class="pn">${esc(x.p.name)}<small>آخر طلب من ${x.days} يوم · ${+x.p.price || 0} ج.م</small></span><i>‹</i></button>`).join('')}
      ${never.length ? `<div style="margin:8px 0 4px;font-weight:700">لسه مطلش ولا مرة (${never.length})</div><div class="hint2" style="color:#6b4a10">${never.slice(0, 8).map(x => esc(x.p.name)).join('، ')}${never.length > 8 ? ' وكمان' : ''}</div>` : ''}
      <button class="abtn sec" type="button" data-go="occ" style="margin-top:8px">🎉 اعمل بوست لمنتج منهم</button>
    </div>` : '';
  if (tline) tline.innerHTML = stale.length ? `<div class="deadline">🧴 ${stale.length} ${stale.length === 1 ? 'منتج بقاله' : 'منتجات بقالهم'} شهر مش بيتطلبوا — <button type="button" id="td_dead_go" style="background:none;border:0;color:#8a5a0a;font:inherit;font-weight:800;text-decoration:underline;cursor:pointer;padding:0">شوفهم</button></div>` : '';
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#td_dead_go'); if (!t) return;
  showSec('products'); loadStock();
});

/* ===== 📍 أكتر من طلب لنفس العنوان في نفس اليوم ===== */
function sameDayCard(arr) {
  const t = todayK(); const g = {};
  (arr || []).filter(o => o && o.status !== 'canceled' && cairoDay(o.created_at) === t).forEach(o => {
    const k = String(o.address || '').toLowerCase().replace(/[\s,،.·_\-]/g, '');
    if (!k || k.length < 6) return;
    (g[k] = g[k] || []).push(o);
  });
  const dup = Object.keys(g).map(k => g[k]).filter(x => x.length > 1);
  if (!dup.length) return '';
  return `<div class="pwarn" style="background:#eef3fa;border-color:#c9d6e8;color:#0b2a4a">
    <b>📍 ${dup.length} ${dup.length === 1 ? 'عنوان' : 'عناوين'} فيها أكتر من طلب النهاردة</b>
    <div class="hint2" style="color:#3d5063;margin:4px 0 6px">اجمعهم في توصيلة واحدة ووفّر مشوار.</div>
    ${dup.map(list => `<button class="pli" type="button" data-sameday="${list[0].id}"><span class="pn">${esc(list[0].address)}<small>${list.map(o => '#' + esc(o.order_no || o.id) + ' ' + esc(o.customer_name)).join(' · ')}</small></span><i>‹</i></button>`).join('')}
  </div>`;
}
document.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('[data-sameday]'); if (!s) return;
  const go = () => { const el = document.querySelector('.oc[data-oid="' + s.dataset.sameday + '"]'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.style.outline = '3px solid #f5c945'; setTimeout(() => { el.style.outline = ''; }, 2600); } };
  if (!document.querySelector('.oc[data-oid="' + s.dataset.sameday + '"]')) { OFIL = 'all'; if (ORDS && ORDS.length) renderOrders(); setTimeout(go, 80); } else go();
});

/* ===== 🎉 كابشنات جاهزة للمناسبات ===== */
var OCC = { sel: 'ramadan', q: '', prod: null };
var OCCASIONS = [['ramadan', '🌙 رمضان'], ['eid', '🎉 العيد'], ['adha', '🐑 عيد الأضحى'], ['friday', '🕌 الجمعة'], ['mother', '💐 عيد الأم'], ['mawlid', '🕯️ المولد'], ['sham', '🌿 شم النسيم'], ['newyear', '🎊 سنة جديدة'], ['plain', '✨ من غير مناسبة']];
function occHead(k) {
  return {
    ramadan: '🌙 رمضان كريم من منظفات القبطان!\nجهّز بيتك للشهر الكريم — نضافة تفضل معاك لآخر الشهر.',
    eid: '🎉 عيد سعيد من منظفات القبطان!\nخلّي بيتك نضيف وريحته حلوة قبل ما تستقبل الضيوف.',
    adha: '🐑 عيد أضحى مبارك!\nجهّز بيتك للعيد بأحسن منظفات.',
    friday: '🕌 جمعة مباركة!\nنضّف بيتك النهاردة وارتاح بكرة.',
    mother: '💐 كل سنة وست الحبايب طيبة!\nهدية بسيطة تخلي بيتها نضيف وريحته حلوة.',
    mawlid: '🕯️ المولد النبوي مبارك!\nجهّز بيتك للمناسبة مع منظفات القبطان.',
    sham: '🌿 شم النسيم!\nنضّف بيتك واستعد للخروجة.',
    newyear: '🎊 سنة جديدة سعيدة!\nابدأها ببيت نضيف.',
    plain: '✨ منظفات القبطان — نضافة .. ثقة .. جودة'
  }[k] || '';
}
function occText(k, p) {
  const nm = p.name || 'المنتج', pr = +p.price || 0, old = +p.old_price || 0;
  const price = (p.offer && old) ? '🔥 عرض: كان ' + old + ' ج.م — دلوقتي ' + pr + ' ج.م' : '💰 السعر: ' + pr + ' ج.م';
  const L = [occHead(k), '', '🧴 ' + nm];
  const d = String(p.detail || '').trim(); if (d) L.push(d.slice(0, 140));
  L.push(price);
  L.push('');
  L.push('🚚 توصيل لباب البيت في الفيوم — اطلبه من تطبيق منظفات القبطان');
  L.push('🔗 https://qobtan.github.io');
  L.push('');
  L.push('#منظفات_القبطان #الفيوم #تنظيف #منظفات');
  return L.join('\n');
}
function occPaint() {
  const box = $('#occbox'); if (!box) return;
  const q = (OCC.q || '').trim().toLowerCase();
  const list = (rows || []).filter(p => !q || String(p.name || '').toLowerCase().includes(q));
  box.innerHTML = `<div class="ochips">${OCCASIONS.map(o => `<button type="button" class="ochip ${OCC.sel === o[0] ? 'on' : ''}" data-occ="${o[0]}">${o[1]}</button>`).join('')}</div>
  <div class="hint2" style="margin:0 2px 8px">اختار المناسبة، وبعدين اختار المنتج — هيطلعلك كابشن جاهز تنسخه وتنشره مع صورة المنتج.</div>
  <div class="ptools"><input type="search" id="occsearch" placeholder="🔍 دوّر على منتج" value="${esc(OCC.q || '')}"></div>
  <div class="plist">${list.length ? list.map(p => `<button class="pli" type="button" data-occp="${p.id}"><span class="pn">${esc(p.name)}<small>${+p.price || 0} ج.م</small></span><i>‹</i></button>`).join('') : '<div class="pempty">مفيش منتج بالاسم ده</div>'}</div>`;
}
function occOpen(id) {
  const p = (rows || []).find(x => +x.id === +id); if (!p) return;
  OCC.prod = p;
  let o = $('#occedit');
  if (!o) { o = document.createElement('div'); o.id = 'occedit'; document.body.appendChild(o); }
  o.innerHTML = `<div class="phead"><button type="button" id="oc-close">‹ رجوع</button></div>
  <div class="pcard">
    <b style="font-size:16px;color:#0b2a4a">${esc(p.name)}</b>
    <div class="hint2" style="margin:4px 0 8px">الكابشن جاهز — عدّله زي ما تحب، وبعدين انسخه وانشر.</div>
    <textarea id="oc-txt" rows="11" style="width:100%;box-sizing:border-box;border:1px solid #d8dee7;border-radius:10px;padding:10px;font-size:14px;line-height:1.8;font-family:inherit">${esc(occText(OCC.sel, p))}</textarea>
    <button class="abtn" type="button" id="oc-copy">📋 انسخ الكابشن</button>
    <button class="abtn sec" type="button" id="oc-img" style="margin-top:8px">🖼 صورة المنتج + الكابشن</button>
    <div class="msg" id="oc-msg"></div>
  </div>`;
  o.hidden = false; o.scrollTop = 0; document.body.style.overflow = 'hidden';
}
function occClose() { const o = $('#occedit'); if (o) { o.hidden = true; document.body.style.overflow = ''; } }
document.addEventListener('input', e => { if (e.target.id === 'occsearch') { OCC.q = e.target.value; occPaint(); const i = $('#occsearch'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } });
document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const ch = t.closest('[data-occ]');
  if (ch) { OCC.sel = ch.dataset.occ; occPaint(); return; }
  const op = t.closest('[data-occp]');
  if (op) { occOpen(op.dataset.occp); return; }
  if (t.id === 'oc-close') { occClose(); return; }
  if (t.id === 'oc-copy') {
    const ok = await copyTxt($('#oc-txt').value);
    const m = $('#oc-msg'); m.className = 'msg ' + (ok ? 'ok' : 'err'); m.textContent = ok ? '✅ الكابشن اتنسخ — الصقه في البوست' : 'مش قادر أنسخ — حدد الكلام وانسخه بإيدك';
    if (ok) toast('الكابشن اتنسخ ✓');
    return;
  }
  if (t.id === 'oc-img') {
    const p = OCC.prod; if (!p) return;
    const m = $('#oc-msg'); m.className = 'msg'; m.textContent = 'بيجهّز الصورة...';
    t.disabled = true;
    try {
      const src = (await fullImg(p.id).catch(() => '')) || p.img || '';
      const pts = String(p.intro || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2);
      const cv = await drawPostImg({ name: p.name, price: +p.price || 0, old: +p.old_price || 0, detail: p.detail || '', pts: pts, img: src, offer: !!p.offer, logo: 'logo.jpg' });
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      if (!blob) throw new Error('no blob');
      postModal(URL.createObjectURL(blob), p.name, blob, $('#oc-txt').value);
      m.className = 'msg ok'; m.textContent = '✅ الصورة جاهزة';
    } catch (err) { m.className = 'msg err'; m.textContent = 'مش قادر أجهّز الصورة — جرّب تاني'; }
    t.disabled = false;
    return;
  }
});

/* ===== ديون القبطان ===== */
let DEBTS = [], DEBTDIR = 'out', DEBTSHOWN = {};
const DIRTXT = { out: 'عليّا', in: 'ليّ' };
const dnum = n => Math.round((+n || 0) * 100) / 100;
const dfmt = n => dnum(n).toLocaleString('en-US');
const dtxt = s => { try { const d = new Date(String(s) + 'T00:00:00'); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); } catch (e) { return String(s || ''); } };
const dage = s => { try { return Math.floor((Date.now() - new Date(String(s) + 'T00:00:00').getTime()) / 86400000); } catch (e) { return 0; } };

async function loadDebts() {
  const box = document.getElementById('debtbox'); if (!box) return;
  if (!DEBTS.length) box.innerHTML = '<div class="hint2">بيحمّل...</div>';
  const r = await rpc('admin_debts_list', { p_pin: PIN }).catch(() => null);
  if (!r || !r.ok || !Array.isArray(r.data)) { box.innerHTML = '<div class="hint2" style="color:#8a1c14">مش قادر أجيب الديون دلوقتي — جرّب تاني</div>'; return; }
  DEBTS = r.data.map(d => Object.assign({}, d, { amt: dnum(d.amount), paid: dnum(d.paid), rem: dnum(d.remaining) }));
  renderDebts();
}

function debtDue(d) { if (d.rem <= 0) return false; const last = d.last_pay || d.day; return dage(last) >= 30; }

function renderDebts() {
  const box = document.getElementById('debtbox'); if (!box) return;
  const open = DEBTS.filter(d => d.rem > 0);
  const outTot = open.filter(d => d.direction === 'out').reduce((s, d) => s + d.rem, 0);
  const inTot = open.filter(d => d.direction === 'in').reduce((s, d) => s + d.rem, 0);
  const net = inTot - outTot;
  const late = open.filter(debtDue).length;
  let h = '<div class="pgrid">'
    + '<div class="pst"><span>عليّا</span><b style="color:#b3261e">' + dfmt(outTot) + '</b></div>'
    + '<div class="pst"><span>ليّ</span><b style="color:#137a3f">' + dfmt(inTot) + '</b></div>'
    + '<div class="pst"><span>الصافي</span><b>' + (net >= 0 ? '+' : '−') + dfmt(Math.abs(net)) + '</b></div>'
    + '</div>'
    + (late ? '<div class="deadline" style="margin:0 0 10px">⏰ فيه ' + late + ' دين عدّى شهر من غير دفعة</div>' : '')
    + '<div class="pcard"><b style="font-size:14px">+ دين جديد</b>'
    + '<div class="ochips" style="margin-top:8px">'
    + '<button type="button" class="ochip ' + (DEBTDIR === 'out' ? 'on' : '') + '" data-dd="out">عليّا 💸</button>'
    + '<button type="button" class="ochip ' + (DEBTDIR === 'in' ? 'on' : '') + '" data-dd="in">ليّ 💰</button></div>'
    + '<input type="text" id="d-person" placeholder="اسم الشخص" autocomplete="off">'
    + '<input type="number" inputmode="decimal" min="0" id="d-amt" placeholder="المبلغ (ج.م)">'
    + '<details style="margin-top:6px"><summary class="hint2" style="cursor:pointer">تفاصيل اختيارية (تاريخ / ملاحظة)</summary>'
    + '<input type="date" id="d-day" value="' + todayK() + '"><input type="text" id="d-note" placeholder="ملاحظة"></details>'
    + '<button class="abtn" type="button" id="d-save">حفظ الدين</button><div class="msg" id="d-msg"></div></div>'
    + '<div class="pcard"><div class="ohd"><b style="font-size:14px">الديون</b><button class="filebtn" type="button" id="d-share">📤 مشاركة على واتساب</button></div>';
  if (!DEBTS.length) h += '<div class="pempty">لسه مفيش ديون مسجلة.</div>';
  else h += DEBTS.map(d => {
    const done = d.rem <= 0;
    const pays = Array.isArray(d.payments) ? d.payments : [];
    return '<div class="ord ' + (done ? '' : (debtDue(d) ? 'new' : '')) + '" data-did="' + d.id + '">'
      + '<div class="ohd"><b>' + esc(d.person) + '</b><span class="bd ' + (done ? 's-delivered' : 's-new') + '">' + (done ? 'متسدد ✅' : DIRTXT[d.direction] || 'عليّا') + '</span></div>'
      + '<div class="ocu"><b style="font-size:17px">' + dfmt(d.rem) + '</b> متبقي من ' + dfmt(d.amt) + (d.paid > 0 ? ' · اتدفع ' + dfmt(d.paid) : '')
      + (d.note ? '<br><span class="hint2">' + esc(d.note) + '</span>' : '')
      + '<br><span class="hint2">' + dtxt(d.day) + (d.last_pay ? ' · آخر دفعة ' + dtxt(d.last_pay) : '') + (debtDue(d) ? ' · ⏰ عدّى شهر' : '') + '</span></div>'
      + (done ? '' : '<div style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="number" inputmode="decimal" min="0" data-dpayfor="' + d.id + '" placeholder="دفعت كام؟" style="flex:1;margin:0;min-width:0"><button class="abtn" type="button" data-dpay="' + d.id + '" style="margin:0;width:auto;padding:10px 16px">سددت</button></div>')
      + (pays.length ? '<details' + (DEBTSHOWN[d.id] ? ' open' : '') + ' data-ddet="' + d.id + '"><summary class="hint2" style="cursor:pointer">الدفعات (' + pays.length + ')</summary>'
        + pays.map(p => '<div class="hint2" style="display:flex;justify-content:space-between;padding:4px 0"><span>' + dfmt(p.amount) + ' ج.م</span><span>' + dtxt(p.day) + '</span></div>').join('') + '</details>' : '')
      + '<div class="oact"><button class="ob" type="button" data-ddel="' + d.id + '" style="background:#fbe3e3;color:#b3261e">حذف الدين</button></div>'
      + '</div>';
  }).join('');
  h += '</div>';
  box.innerHTML = h;
}

function debtShare() {
  const open = DEBTS.filter(d => d.rem > 0);
  if (!open.length) { alert('مفيش ديون مفتوحة.'); return; }
  const out = open.filter(d => d.direction === 'out'), inn = open.filter(d => d.direction === 'in');
  let t = '🧾 ديون القبطان\n';
  if (out.length) { t += '\nعليّا:\n' + out.map(d => '• ' + d.person + ' — ' + dfmt(d.rem) + ' ج.م').join('\n') + '\n'; }
  if (inn.length) { t += '\nليّ:\n' + inn.map(d => '• ' + d.person + ' — ' + dfmt(d.rem) + ' ج.م').join('\n') + '\n'; }
  const o = out.reduce((s, d) => s + d.rem, 0), i = inn.reduce((s, d) => s + d.rem, 0);
  t += '\nعليّا: ' + dfmt(o) + ' · ليّ: ' + dfmt(i) + ' · الصافي: ' + (i - o >= 0 ? '+' : '−') + dfmt(Math.abs(i - o));
  window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank');
}

document.addEventListener('click', async e => {
  const t = e.target; if (!t.closest) return;
  const dd = t.closest('[data-dd]');
  if (dd) { DEBTDIR = dd.dataset.dd; document.querySelectorAll('[data-dd]').forEach(b => b.classList.toggle('on', b.dataset.dd === DEBTDIR)); return; }
  if (t.id === 'd-share') { debtShare(); return; }
  if (t.id === 'd-save') {
    const m = document.getElementById('d-msg');
    const nm = (document.getElementById('d-person').value || '').trim();
    const am = +document.getElementById('d-amt').value;
    if (nm.length < 2) { m.className = 'msg err'; m.textContent = 'اكتب اسم الشخص'; return; }
    if (!(am > 0)) { m.className = 'msg err'; m.textContent = 'اكتب المبلغ'; return; }
    m.className = 'msg'; m.textContent = '...';
    const r = await rpc('admin_debt_add', { p_pin: PIN, p_person: nm, p_amount: am, p_direction: DEBTDIR, p_note: (document.getElementById('d-note').value || '').trim(), p_day: document.getElementById('d-day').value || todayK() }).catch(() => null);
    if (r && r.ok) { document.getElementById('d-person').value = ''; document.getElementById('d-amt').value = ''; document.getElementById('d-note').value = ''; await loadDebts(); }
    else { m.className = 'msg err'; m.textContent = 'فشل الحفظ — جرّب تاني'; }
    return;
  }
  const pay = t.closest('[data-dpay]');
  if (pay) {
    const id = +pay.dataset.dpay;
    const inp = document.querySelector('[data-dpayfor="' + id + '"]');
    const v = +((inp || {}).value || 0);
    const d = DEBTS.find(x => +x.id === id);
    if (!(v > 0)) { alert('اكتب المبلغ اللي دفعته'); return; }
    if (d && v > d.rem) { if (!confirm('المبلغ أكبر من المتبقي (' + dfmt(d.rem) + '). أسجله زي ما هو؟')) return; }
    pay.disabled = true;
    const r = await rpc('admin_debt_pay', { p_pin: PIN, p_id: id, p_amount: v, p_day: todayK() }).catch(() => null);
    pay.disabled = false;
    if (r && r.ok) await loadDebts(); else alert('فشل تسجيل الدفعة — جرّب تاني');
    return;
  }
  const del = t.closest('[data-ddel]');
  if (del) {
    if (!confirm('تمسح الدين ده وكل دفعاته؟')) return;
    const r = await rpc('admin_debt_del', { p_pin: PIN, p_id: +del.dataset.ddel }).catch(() => null);
    if (r && r.ok) loadDebts(); else alert('مش قادر أمسح — جرّب تاني');
  }
});
document.addEventListener('toggle', e => {
  const t = e.target;
  if (t && t.dataset && t.dataset.ddet) DEBTSHOWN[t.dataset.ddet] = t.open;
}, true);
