/* =========================================================
   Oyun Dünyası – Yönetim paneli çekirdeği (ekran 245–310)
   Yönetici oturumu ve rol/yetki matrisi, genel kayıt yöneticisi
   (liste, arama, filtre, ayrıntı, form, işlem), gerekçe zorunluluğu,
   iki adımlı doğrulama, çift onay ve değiştirilemez denetim izi.
   Kaynak tanımları admin-data.js dosyasındadır (bu dosyadan sonra yüklenir).
   NOT: Statik önyüz. Gerçek sistemde bu kurallar sunucuda uygulanır;
   burada aynı kurallar tarayıcıda (localStorage 'yonetim') taklit edilir.
   Bağımlılık: app.js, account.js, world.js, quests.js, leaders.js, social.js
   ========================================================= */
const YN_KEY = 'yonetim';
const ynQ = k => new URLSearchParams(location.search).get(k);
const ynRng = s => lRng('yn' + s);
const ynPick = (r, A) => A[Math.floor(r() * A.length)];
const ynTL = n => (Math.round(n * 100) / 100).toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ₺';
const ynAgo = t => ago(t);

/* ---- Yetkiler ve roller ---- */
const YN_PERMS = {
  uye: '👥 Üye yönetimi', pii: '🔓 Kişisel veriyi açık görme', oyun: '🎮 Oyun ve katalog', oyunlas: '⭐ Oyunlaştırma kuralları', dunya: '🗺️ Oyun dünyası',
  ekonomi: '🪙 Sanal ekonomi ve mağaza', finans: '💰 Finans ve ödemeler', rekabet: '🏆 Turnuva ve ligler', moder: '🧑‍⚖️ Moderasyon', guvenlik: '🛡️ Hile ve güvenlik',
  ortak: '🤝 Geliştirici, reklamveren, sponsor', iletisim: '📣 Bildirim ve içerik', rapor: '📊 Raporlar', sistem: '🖥️ Sistem ve altyapı', yetki: '🔑 Yönetici ve yetki'
};
const YN_ROLES0 = {
  super: {ic: '🛡️', name: 'Süper yönetici', perms: Object.keys(YN_PERMS)},
  icerik: {ic: '📝', name: 'İçerik yöneticisi', perms: ['oyun', 'oyunlas', 'dunya', 'iletisim', 'rapor']},
  mod: {ic: '🧑‍⚖️', name: 'Moderatör', perms: ['uye', 'moder', 'guvenlik', 'rekabet']},
  finans: {ic: '💰', name: 'Finans uzmanı', perms: ['finans', 'ekonomi', 'ortak', 'rapor']},
  destek: {ic: '🛟', name: 'Destek uzmanı', perms: ['uye', 'iletisim']},
  ops: {ic: '🖥️', name: 'Operasyon', perms: ['sistem', 'rapor', 'guvenlik']}
};
const YN_ADMINS0 = [
  {id: 'Y-01', name: 'Deniz Kaya', role: 'super', tfa: true, last: -0.1},
  {id: 'Y-02', name: 'Ece Tan', role: 'finans', tfa: true, last: -0.4},
  {id: 'Y-03', name: 'Mert Yılmaz', role: 'mod', tfa: true, last: -0.2},
  {id: 'Y-04', name: 'Zeynep Arslan', role: 'icerik', tfa: true, last: -1.5},
  {id: 'Y-05', name: 'Can Bulut', role: 'destek', tfa: false, last: -3},
  {id: 'Y-06', name: 'Burak Şen', role: 'ops', tfa: true, last: -0.05},
  {id: 'Y-07', name: 'Selin Öz', role: 'super', tfa: true, last: -6}
];
const YN_REASON_MIN = 10;

/* ---- Durum ---- */
function ynDefault() {
  const R = {};
  Object.entries(YR).forEach(([k, d]) => { R[k] = d.seed ? d.seed() : []; });
  return {v: 1, rev: 1, me: 'Y-01', admins: YN_ADMINS0.map(a => Object.assign({}, a, {last: NOW + a.last * DAY})), roles: JSON.parse(JSON.stringify(YN_ROLES0)),
    R, audit: [], pend: [], seq: 100, tfa: null, cfg: {}};
}
function ynLoad() {
  const s = store.get(YN_KEY, null); if (!s || s.v !== 1) return ynDefault();
  const d = ynDefault(); Object.keys(d.R).forEach(k => { if (!s.R[k]) s.R[k] = d.R[k]; });
  return Object.assign(d, s);
}
const YR = {};          // kaynak tanımları: admin-data.js doldurur
let YN = null;          // admin-data.js sonunda ynLoad() ile yüklenir
function ynTx(fn, okMsg) {
  const cur = store.get(YN_KEY, null);
  if (cur && cur.rev !== YN.rev) { YN = ynLoad(); toast('⚠️ Yönetim verileri başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); ynRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(YN));
  let r;
  try { r = fn(s); } catch (e) { if (e.message) toast('✖ ' + e.message); ynRefresh(); return false; }
  s.rev++; store.set(YN_KEY, s); YN = s; if (okMsg) toast(okMsg); ynRefresh(); return r === undefined ? true : r;
}
const ynMe = (s = YN) => s.admins.find(a => a.id === s.me) || s.admins[0];
const ynRole = (s = YN, a = ynMe(s)) => s.roles[a.role] || {ic: '❔', name: a.role, perms: []};
const ynCan = (p, s = YN) => !p || ynRole(s).perms.includes(p);
const ynNeed = (s, p) => { if (!ynCan(p, s)) throw new Error(`Bu işlem için “${YN_PERMS[p] || p}” yetkisi gerekli. Rolün: ${ynRole(s).name}`); };
function ynLog(s, act, res, id, reason, extra) {
  const a = ynMe(s); s.seq++;
  s.audit.unshift(Object.assign({n: s.seq, at: Date.now(), who: a.id, wn: a.name, role: a.role, act, res, id: id || '', reason: reason || ''}, extra || {}));
  if (s.audit.length > 600) s.audit.length = 600;
}
const ynNid = (s, p) => { s.seq++; return p + '-' + (1000 + s.seq); };

/* ---- İki adımlı doğrulama (taklit) ---- */
function ynTfaSend() {
  return ynTx(s => { const c = String(Math.floor(100000 + Math.random() * 900000)); s.tfa = {c, at: Date.now()}; return c; }, '');
}
function ynTfaOk(s, code) {
  if (!ynMe(s).tfa) throw new Error('Bu işlem için hesabında iki adımlı doğrulama açık olmalı');
  if (!s.tfa || Date.now() - s.tfa.at > 5 * 60e3) throw new Error('Doğrulama kodu iste (kod 5 dakika geçerlidir)');
  if (String(code || '').trim() !== s.tfa.c) throw new Error('Doğrulama kodu hatalı');
  s.tfa = null;
}

/* ---- Genel kayıt işlemleri ---- */
const ynRes = (s, k) => s.R[k] || (s.R[k] = []);
const ynRow = (s, k, id) => ynRes(s, k).find(r => r.id === id);
const ynFields = d => d.fields || [];
function ynCheckField(f, v) {
  const empty = v === '' || v == null || (Array.isArray(v) && !v.length);
  if (empty) { if (f.req) throw new Error(`“${f.l}” zorunlu`); return; }
  if (f.t === 'num') { const n = Number(v); if (!isFinite(n)) throw new Error(`“${f.l}” sayı olmalı`); if (f.min != null && n < f.min) throw new Error(`“${f.l}” en az ${f.min} olmalı`); if (f.max != null && n > f.max) throw new Error(`“${f.l}” en fazla ${f.max} olmalı`); }
  else if (typeof v === 'string') { if (f.min != null && v.trim().length < f.min) throw new Error(`“${f.l}” en az ${f.min} karakter olmalı`); if (f.max != null && v.length > f.max) throw new Error(`“${f.l}” en fazla ${f.max} karakter olmalı`); }
  if (f.re && !new RegExp(f.re).test(String(v))) throw new Error(`“${f.l}” biçimi geçersiz${f.reMsg ? ': ' + f.reMsg : ''}`);
  if (f.t === 'sel' && f.o && !ynOpts(f).some(o => o[0] === String(v))) throw new Error(`“${f.l}” için geçerli bir seçenek seç`);
}
const ynOpts = f => (typeof f.o === 'function' ? f.o() : f.o).map(o => Array.isArray(o) ? [String(o[0]), o[1]] : [String(o), o]);
function ynSave(k, inp, id) {
  const d = YR[k];
  return ynTx(s => {
    ynNeed(s, d.perm); const old = id ? ynRow(s, k, id) : null; if (id && !old) throw new Error('Kayıt bulunamadı');
    if (old && d.locked && d.locked(old)) throw new Error(d.locked(old));
    const row = old ? JSON.parse(JSON.stringify(old)) : Object.assign({}, d.blank ? d.blank() : {});
    ynFields(d).forEach(f => { if (f.ro && old) return; if (!(f.k in inp)) return; let v = inp[f.k]; if (f.t === 'num' && v !== '' && v != null) v = Number(v); if (typeof v === 'string') v = v.trim(); ynCheckField(f, v); row[f.k] = v; });
    ynFields(d).forEach(f => { if (!old && f.req && (row[f.k] === undefined || row[f.k] === '')) throw new Error(`“${f.l}” zorunlu`); });
    const txt = ynFields(d).filter(f => ['text', 'area'].includes(f.t) && !f.code).map(f => row[f.k]).join(' ');
    const bad = (() => { try { modCheck(txt); return ''; } catch (e) { return e.message; } })(); if (bad && d.mod !== false) throw new Error('İçerik denetimi: ' + bad);
    if (d.validate) d.validate(row, s, old);
    const diff = old ? ynFields(d).filter(f => JSON.stringify(old[f.k]) !== JSON.stringify(row[f.k])).map(f => [f.l, f.pii ? '•••' : String(old[f.k] ?? ''), f.pii ? '•••' : String(row[f.k] ?? '')]) : null;
    if (old && !diff.length) throw new Error('Değişiklik yok');
    if (d.onSave) d.onSave(row, s, old);
    if (!old) { row.id = row.id || ynNid(s, d.pre || 'K'); row.at = row.at || Date.now(); if (d.stDef && !row.st) row.st = d.stDef; ynRes(s, k).unshift(row); ynLog(s, 'Oluşturuldu', k, row.id, '', {}); }
    else { Object.assign(old, row); ynLog(s, 'Düzenlendi', k, id, '', {diff}); }
    return row.id;
  }, id ? '💾 Değişiklik kaydedildi ve denetim izine yazıldı' : '➕ Kayıt oluşturuldu');
}
// İşlem: yetki → durum → gerekçe → 2FA → (çift onay | uygula)
function ynAct(k, id, ak, inp) {
  const d = YR[k], A = d.acts[ak];
  return ynTx(s => {
    const row = ynRow(s, k, id); if (!row) throw new Error('Kayıt bulunamadı');
    ynNeed(s, A.perm || d.perm);
    if (A.from && !A.from.includes(row.st)) throw new Error(`Bu işlem “${(d.st[row.st] || [row.st])[0]}” durumundaki kayda uygulanamaz`);
    const reason = String(inp.reason || '').trim();
    if (A.reason && reason.length < YN_REASON_MIN) throw new Error(`Gerekçe yaz (en az ${YN_REASON_MIN} karakter)`);
    (A.inp || []).forEach(f => { let v = inp[f.k]; if (f.t === 'num' && v !== '' && v != null) v = Number(v); ynCheckField(f, v); inp[f.k] = v; });
    if (A.chk) { const m = A.chk(row, s, inp); if (m) throw new Error(m); }
    if (A.tfa) ynTfaOk(s, inp.code);
    if (A.dual) {
      if (s.pend.some(p => p.res === k && p.rid === id && p.act === ak && p.st === 'bekliyor')) throw new Error('Bu işlem için zaten onay bekleyen bir talep var');
      const pid = ynNid(s, 'ONY'); s.pend.unshift({id: pid, res: k, rid: id, act: ak, inp: Object.assign({}, inp, {code: ''}), reason, by: s.me, byn: ynMe(s).name, at: Date.now(), st: 'bekliyor'});
      ynLog(s, 'Çift onaya gönderildi: ' + A.l, k, id, reason, {pid}); return 'dual';
    }
    const before = row.st; A.run(row, s, inp); if (A.to) row.st = A.to;
    ynLog(s, A.l, k, id, reason, {from: before, to: row.st});
    return 'ok';
  }, '');
}
function ynApprove(pid, yes, note) {
  return ynTx(s => {
    const p = s.pend.find(x => x.id === pid); if (!p || p.st !== 'bekliyor') throw new Error('Onay bekleyen talep bulunamadı');
    const d = YR[p.res], A = d.acts[p.act]; ynNeed(s, A.perm || d.perm);
    if (p.by === s.me) throw new Error('Çift onay: talebi açan yönetici kendi talebini onaylayamaz. Başka bir yetkili yöneticiye geç');
    if (!yes && String(note || '').trim().length < YN_REASON_MIN) throw new Error(`Ret gerekçesi yaz (en az ${YN_REASON_MIN} karakter)`);
    p.st = yes ? 'onay' : 'red'; p.dec = {by: s.me, byn: ynMe(s).name, at: Date.now(), note: String(note || '').trim()};
    if (yes) { const row = ynRow(s, p.res, p.rid); if (!row) throw new Error('Kayıt artık yok');
      if (A.from && !A.from.includes(row.st)) throw new Error('Kaydın durumu talepten sonra değişti; talep uygulanamaz');
      if (A.chk) { const m = A.chk(row, s, p.inp); if (m) throw new Error(m); }
      const before = row.st; A.run(row, s, p.inp); if (A.to) row.st = A.to; ynLog(s, A.l + ' (çift onaylı)', p.res, p.rid, p.reason, {from: before, to: row.st, pid, opener: p.byn}); }
    else ynLog(s, 'Çift onay reddedildi: ' + A.l, p.res, p.rid, p.dec.note, {pid});
  }, yes ? '✅ Talep onaylandı ve uygulandı' : '✖ Talep reddedildi');
}
const YN_PST = {bekliyor: ['⏳ İkinci onay bekliyor', 'wait'], onay: ['✅ Onaylandı', 'done'], red: ['✖ Reddedildi', 'down']};

/* ---- Görünüm yardımcıları ---- */
const ynPill = (m, k) => m && m[k] ? `<span class="status ${m[k][1]}">${m[k][0]}</span>` : esc(k || '');
const ynMask = (v, keep = 2) => { v = String(v || ''); if (v.includes('@')) { const [a, b] = v.split('@'); return a.slice(0, keep) + '•••@' + b; } return v.length <= keep * 2 ? '•••' : v.slice(0, keep) + '•'.repeat(Math.min(6, v.length - keep * 2)) + v.slice(-keep); };
function ynArm(b) {
  if (b.dataset.arm) return true;
  b.dataset.arm = '1'; b.dataset.t = b.textContent; b.textContent = '⚠️ Emin misin? Tekrar tıkla';
  setTimeout(() => { if (b.isConnected && b.dataset.arm) { delete b.dataset.arm; b.textContent = b.dataset.t; } }, 3500);
  return false;
}
function ynInput(f, v, pre = 'f_') {
  const id = pre + f.k, val = v == null ? '' : v, ro = f.lock ? ' disabled' : '';
  if (f.t === 'sel') return `<select class="select" id="${id}"${ro}>${f.req ? '' : '<option value="">—</option>'}${ynOpts(f).map(o => `<option value="${esc(o[0])}"${String(val) === o[0] ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  if (f.t === 'area') return `<textarea class="textarea${f.code ? ' notranslate' : ''}" id="${id}" rows="${f.rows || 3}" maxlength="${f.max || 2000}"${ro}${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}>${esc(val)}</textarea>`;
  if (f.t === 'bool') return `<label class="check" style="display:flex;gap:8px;font-weight:700"><input type="checkbox" id="${id}"${val ? ' checked' : ''}${ro}> ${esc(f.cb || 'Evet')}</label>`;
  const type = {num: 'number', date: 'date', color: 'color', dt: 'datetime-local'}[f.t] || 'text';
  return `<input class="input" id="${id}" type="${type}" value="${esc(val)}"${f.t === 'num' && f.min != null ? ` min="${f.min}"` : ''}${f.t === 'num' && f.max != null ? ` max="${f.max}"` : ''}${f.t === 'num' && f.step ? ` step="${f.step}"` : ''}${f.max && f.t !== 'num' ? ` maxlength="${f.max}"` : ''}${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}${ro}>`;
}
function ynRead(fields, pre = 'f_') {
  const o = {}; fields.forEach(f => { const el = document.getElementById(pre + f.k); if (!el) return; o[f.k] = f.t === 'bool' ? el.checked : el.value; }); return o;
}
const ynFieldHTML = (f, v, pre) => `<div class="field"><label for="${(pre || 'f_') + f.k}">${esc(f.l)}${f.req ? ' *' : ''}</label>${ynInput(f, v, pre)}${f.help ? `<small class="muted">${esc(f.help)}</small>` : ''}</div>`;
const ynTfaHTML = () => `<div class="field"><label for="a_code">📱 İki adımlı doğrulama kodu</label><div style="display:flex;gap:6px"><input class="input" id="a_code" inputmode="numeric" maxlength="6" placeholder="6 haneli kod"><button type="button" class="btn btn-ghost btn-sm" data-tfa="1">Kod gönder</button></div></div>`;
function ynVal(d, f, r) { const v = r[f.k]; if (v == null || v === '') return '—'; if (f.pii) return ynMask(v); if (f.t === 'sel') { const o = ynOpts(f).find(x => x[0] === String(v)); return esc(o ? o[1] : v); } if (f.t === 'bool') return v ? '✔' : '—'; if (f.t === 'date') return fmtD(v); return esc(String(v)); }

/* ---- Genel kayıt sayfası ---- */
const YUI = {};
function ynPage(k, elId, o = {}) {
  const d = YR[k], el = document.getElementById(elId); if (!el || !d) return;
  const U = YUI[k] = YUI[k] || {q: '', f: o.f || 'hepsi', sel: o.sel || ynQ('id') || '', form: null, act: '', x: {}};
  if (!ynCan(d.perm)) { el.innerHTML = `<section class="panel"><div class="empty-state"><span class="e">🔒</span>Bu modül için “${YN_PERMS[d.perm]}” yetkisi gerekli. Rolün: <b>${ynRole().name}</b>. Üst menüden yetkili bir yöneticiye geçebilirsin.</div></section>`; return; }
  const rows = ynRes(YN, k), stK = d.st ? Object.keys(d.st) : [];
  const flt = [['hepsi', 'Tümü']].concat((d.fl || stK).map(s => [s, d.st[s] ? d.st[s][0] : s]));
  const q = U.q.toLowerCase(), extra = d.xf || [];
  const L = rows.filter(r => (U.f === 'hepsi' || r.st === U.f) && (!q || (r.id + ' ' + (d.search ? d.search(r) : JSON.stringify(r))).toLowerCase().includes(q)) && extra.every(x => !U.x[x[0]] || String(r[x[0]]) === U.x[x[0]]));
  const pend = YN.pend.filter(p => p.res === k && p.st === 'bekliyor');
  const sel = rows.find(r => r.id === U.sel), canNew = d.create !== false && ynFields(d).length;
  const lim = o.lim || 40;
  el.innerHTML = `
    ${pend.length ? `<section class="panel"><div class="panel-head"><h2>⏳ Çift Onay Bekleyenler</h2></div>${ynPendHTML(pend)}</section>` : ''}
    <section class="panel glow"><div class="panel-head" style="flex-wrap:wrap;gap:8px"><h2>${d.ic} ${d.name} <small class="muted">(${L.length})</small></h2>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input class="input" id="yq_${k}" placeholder="Ara…" value="${esc(U.q)}" style="width:200px" aria-label="Ara">${extra.map(x => `<select class="select" data-xf="${x[0]}" style="width:auto" aria-label="${esc(x[1])}"><option value="">${esc(x[1])}: tümü</option>${x[2]().map(v => `<option value="${esc(Array.isArray(v) ? v[0] : v)}"${String(U.x[x[0]] || '') === String(Array.isArray(v) ? v[0] : v) ? ' selected' : ''}>${esc(Array.isArray(v) ? v[1] : v)}</option>`).join('')}</select>`).join('')}
      ${canNew ? `<button type="button" class="btn btn-primary btn-sm" data-new="1">➕ ${d.newL || 'Yeni ' + (d.one || 'kayıt')}</button>` : ''}${o.csv ? `<button type="button" class="btn btn-ghost btn-sm" data-csv="1">⬇️ CSV</button>` : ''}</div></div>
      ${d.st ? `<div class="seg" style="margin-bottom:10px;flex-wrap:wrap">${flt.map(([v, n]) => `<button type="button" data-f="${v}" class="${v === U.f ? 'on' : ''}">${n}${v !== 'hepsi' ? ` · ${rows.filter(r => r.st === v).length}` : ''}</button>`).join('')}</div>` : ''}
      ${U.form ? ynFormHTML(k, U.form) : ''}
      <div class="tbl-wrap">${L.length ? `<table class="table"><thead><tr><th>Kimlik</th>${d.cols.map(c => `<th>${c[0]}</th>`).join('')}${d.st ? '<th>Durum</th>' : ''}</tr></thead><tbody>${L.slice(0, lim).map(r => `<tr data-row="${r.id}" style="cursor:pointer${r.id === U.sel ? ';background:rgba(34,227,255,.08)' : ''}"><td><small class="muted" style="white-space:nowrap">${r.id}</small></td>${d.cols.map(c => `<td>${c[1](r)}</td>`).join('')}${d.st ? `<td>${ynPill(d.st, r.st)}</td>` : ''}</tr>`).join('')}</tbody></table>${L.length > lim ? `<p class="muted" style="font-weight:700">İlk ${lim} kayıt gösteriliyor. Aramayı daralt.</p>` : ''}` : '<div class="empty-state"><span class="e">🔎</span>Bu filtrede kayıt yok.</div>'}</div>
    </section>
    ${sel ? ynDetailHTML(k, sel) : ''}`;
  const bind = (sel2, ev, fn) => el.querySelectorAll(sel2).forEach(x => x[ev] = fn);
  const qi = document.getElementById('yq_' + k); qi.oninput = () => { U.q = qi.value; clearTimeout(U.t); U.t = setTimeout(() => { draw(); const n = document.getElementById('yq_' + k); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  el.onclick = e => {
    const b = a => e.target.closest('[data-' + a + ']');
    if (b('f')) { U.f = b('f').dataset.f; draw(); return; }
    if (b('new')) { U.form = {}; U.act = ''; draw(); return; }
    if (b('edit')) { U.form = Object.assign({}, sel); draw(); return; }
    if (b('fcancel')) { U.form = null; draw(); return; }
    if (b('fsave')) { const v = ynRead(ynFields(d).filter(f => !(f.ro && U.form.id))); const id = ynSave(k, v, U.form.id); if (id) { U.form = null; U.sel = id; draw(); } return; }
    if (b('row')) { const id = b('row').dataset.row; U.sel = U.sel === id ? '' : id; U.act = ''; draw(); const dt = U.sel && el.querySelector('.yn-det'); if (dt) dt.scrollIntoView({behavior: 'smooth', block: 'start'}); return; }
    if (b('act')) { U.act = U.act === b('act').dataset.act ? '' : b('act').dataset.act; draw(); return; }
    if (b('tfa')) { const c = ynTfaSend(); if (c) toast('📱 Doğrulama uygulamandaki kod: ' + c); return; }
    if (b('ago')) { const A = d.acts[U.act], inp = Object.assign(ynRead(A.inp || [], 'a_'), {reason: (document.getElementById('a_reason') || {}).value, code: (document.getElementById('a_code') || {}).value});
      const r = ynAct(k, sel.id, U.act, inp); if (r === 'dual') toast('⏳ Talep çift onaya gönderildi. İşlemi başka bir yetkili yönetici onaylayınca uygulanır'); else if (r) toast('✅ ' + A.l + ' uygulandı'); if (r) { U.act = ''; draw(); } return; }
    if (b('pok') || b('pno')) { const x = b('pok') || b('pno'); if (b('pno') && !ynArm(x)) return; ynApprove(x.dataset.pok || x.dataset.pno, !!b('pok'), (document.getElementById('pn_' + (x.dataset.pok || x.dataset.pno)) || {}).value); return; }
    if (b('pii')) { ynTx(s => { ynNeed(s, 'pii'); ynLog(s, 'Kişisel veri görüntülendi', k, sel.id, 'Kayıt incelemesi'); }, ''); U.pii = sel.id; draw(); return; }
    if (b('csv')) { ynCSV(k, L); return; }
    if (o.click) o.click(e, sel, U);
  };
  el.querySelectorAll('[data-xf]').forEach(s2 => s2.onchange = () => { U.x[s2.dataset.xf] = s2.value; draw(); });
  if (o.after) o.after(el, sel, U);
}
function ynFormHTML(k, row) {
  const d = YR[k], F = ynFields(d).filter(f => !(f.ro && row.id) && !f.hide);
  return `<div class="panel" style="background:rgba(255,255,255,.03);margin-bottom:12px"><div class="panel-head"><h3>${row.id ? '✏️ ' + row.id + ' düzenle' : '➕ ' + (d.newL || 'Yeni ' + (d.one || 'kayıt'))}</h3></div>
    <div class="grid cols-2">${F.map(f => `<div${f.t === 'area' || f.wide ? ' style="grid-column:1/-1"' : ''}>${ynFieldHTML(f, row[f.k] != null ? row[f.k] : f.def)}</div>`).join('')}</div>
    ${d.formNote ? `<p class="muted" style="font-weight:700">${d.formNote}</p>` : ''}
    <div style="display:flex;gap:6px;margin-top:8px"><button type="button" class="btn btn-primary btn-sm" data-fsave="1">💾 Kaydet</button><button type="button" class="btn btn-ghost btn-sm" data-fcancel="1">Vazgeç</button></div></div>`;
}
function ynDetailHTML(k, r) {
  const d = YR[k], U = YUI[k], acts = Object.entries(d.acts || {}).filter(([ak, A]) => (!A.from || A.from.includes(r.st)) && (!A.show || A.show(r))), A = d.acts && d.acts[U.act];
  const showPii = U.pii === r.id && ynCan('pii');
  const H = YN.audit.filter(a => a.res === k && a.id === r.id).slice(0, 12).concat((r.hist || []).map(h => ({at: h.at, act: h.act, wn: h.by || 'Sistem', reason: h.note || ''}))).sort((a, b) => b.at - a.at);
  return `<section class="panel yn-det"><div class="panel-head"><h2>${d.ic} ${esc(d.title ? d.title(r) : r.id)}</h2><div style="display:flex;gap:6px;flex-wrap:wrap">${d.edit !== false && ynFields(d).length && !(d.locked && d.locked(r)) ? '<button type="button" class="btn btn-ghost btn-sm" data-edit="1">✏️ Düzenle</button>' : ''}${ynFields(d).some(f => f.pii) && ynCan('pii') && !showPii ? '<button type="button" class="btn btn-ghost btn-sm" data-pii="1">🔓 Kişisel veriyi göster</button>' : ''}</div></div>
    <div class="grid" style="grid-template-columns:1.3fr 1fr;gap:14px;align-items:start"><div>
      <div class="kv-list"><div><span>Durum</span><b>${d.st ? ynPill(d.st, r.st) : '—'}</b></div>${ynFields(d).filter(f => !f.hide).map(f => `<div><span>${esc(f.l)}</span><b style="text-align:right;white-space:pre-wrap">${f.pii && showPii ? esc(String(r[f.k] || '—')) : ynVal(d, f, r)}</b></div>`).join('')}${r.at ? `<div><span>Oluşturma</span><b>${fmtDT(r.at)}</b></div>` : ''}</div>
      ${d.detail ? `<div style="margin-top:10px">${d.detail(r)}</div>` : ''}
      ${acts.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${acts.map(([ak, X]) => `<button type="button" class="btn ${X.red ? 'btn-red' : ak === U.act ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="${ak}">${X.ic || ''} ${X.l}${X.dual ? ' · çift onay' : ''}${X.tfa ? ' · 2FA' : ''}</button>`).join('')}</div>` : ''}
      ${A && acts.some(x => x[0] === U.act) ? `<div class="panel" style="background:rgba(255,255,255,.03);margin-top:10px"><h3>${A.ic || ''} ${A.l}</h3>${A.note ? `<p class="muted" style="font-weight:700">${A.note}</p>` : ''}
        ${(A.inp || []).map(f => ynFieldHTML(f, f.def, 'a_')).join('')}
        ${A.reason ? `<div class="field"><label for="a_reason">Gerekçe *</label><textarea class="textarea" id="a_reason" rows="2" maxlength="500" placeholder="Karar gerekçesi denetim izine yazılır (en az ${YN_REASON_MIN} karakter)"></textarea></div>` : ''}
        ${A.tfa ? ynTfaHTML() : ''}
        <button type="button" class="btn ${A.red ? 'btn-red' : 'btn-primary'} btn-sm" data-ago="1">${A.dual ? '📤 Çift onaya gönder' : '✔ Uygula'}</button></div>` : ''}
    </div><div><h3>🕘 Denetim izi</h3><div class="timeline">${H.length ? H.map(h => `<div class="tl-item"><b>${esc(h.act)}</b><small>${fmtDT(h.at)} · ${esc(h.wn)}${h.reason ? ' · ' + esc(h.reason) : ''}</small></div>`).join('') : '<p class="muted" style="font-weight:700">Bu kayıtta henüz işlem yok.</p>'}</div></div></div></section>`;
}
function ynPendHTML(P) {
  return P.map(p => { const d = YR[p.res], A = d && d.acts[p.act];
    return `<div class="list-row" style="flex-wrap:wrap"><div class="grow" style="min-width:240px"><h4>${A ? A.ic || '' : ''} ${A ? A.l : p.act} · ${esc(p.rid)} ${ynPill(YN_PST, p.st)}</h4><p>${d ? d.name : p.res} · açan: ${esc(p.byn)} · ${fmtDT(p.at)}</p><p class="muted">${esc(p.reason)}</p>${p.dec ? `<small class="muted">Karar: ${esc(p.dec.byn)} · ${fmtDT(p.dec.at)}${p.dec.note ? ' · ' + esc(p.dec.note) : ''}</small>` : ''}</div>
      ${p.st === 'bekliyor' ? `<div style="display:flex;flex-direction:column;gap:4px;min-width:220px"><input class="input" id="pn_${p.id}" placeholder="Not (ret için zorunlu)" aria-label="Not"><div style="display:flex;gap:4px"><button type="button" class="btn btn-primary btn-sm" data-pok="${p.id}">✅ Onayla</button><button type="button" class="btn btn-ghost btn-sm" data-pno="${p.id}">✖ Reddet</button></div></div>` : ''}</div>`; }).join('');
}
function ynCSV(k, L) {
  const d = YR[k], F = ynFields(d).filter(f => !f.hide), q = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
  const rows = [['id', 'durum'].concat(F.map(f => f.k)).join(',')].concat(L.map(r => [r.id, r.st || ''].concat(F.map(f => f.pii ? ynMask(r[f.k]) : r[f.k])).map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], {type: 'text/csv;charset=utf-8'})); a.download = k + '-' + dKey(NOW) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  ynTx(s => ynLog(s, 'Dışa aktarıldı (' + L.length + ' kayıt)', k, '', ''), '⬇️ ' + L.length + ' kayıt dışa aktarıldı');
}
// Grafikte döngü ve erişilemeyen düğüm kontrolü (kategori, görev zinciri, harita)
function ynGraph(nodes, edges, roots) {
  const adj = {}; nodes.forEach(n => adj[n] = []); edges.forEach(([a, b]) => { if (adj[a]) adj[a].push(b); });
  const col = {}, cyc = [];
  const dfs = (n, path) => { col[n] = 1; (adj[n] || []).forEach(m => { if (col[m] === 1) cyc.push(path.concat(m).join(' → ')); else if (!col[m]) dfs(m, path.concat(m)); }); col[n] = 2; };
  nodes.forEach(n => { if (!col[n]) dfs(n, [n]); });
  const seen = new Set(), st = roots.slice(); while (st.length) { const n = st.pop(); if (seen.has(n)) continue; seen.add(n); (adj[n] || []).forEach(m => st.push(m)); }
  return {cycles: cyc, unreachable: nodes.filter(n => !seen.has(n))};
}

/* ---- Alt menü ---- */
const YNAV = [
  ['Genel', '🧭', [['yonetim-paneli.html', 'Ana Sayfa', 'ana'], ['uye-yonetimi.html', 'Üyeler', 'uye'], ['uye-detay.html', 'Üye Detayı', 'uyedetay'], ['yetki-yonetimi.html', 'Yöneticiler ve Yetkiler', 'yetki']]],
  ['Oyunlar', '🎮', [['oyun-yonetimi.html', 'Oyunlar', 'oyun'], ['oyun-ekle-duzenle.html', 'Ekle / Düzenle', 'oyunekle'], ['oyun-onay-merkezi.html', 'Onay Merkezi', 'onay'], ['surum-yonetimi.html', 'Sürümler', 'surum'], ['kategori-yonetimi.html', 'Kategoriler', 'kategori'], ['etiket-yonetimi.html', 'Etiketler', 'etiket']]],
  ['Oyunlaştırma', '⭐', [['xp-kural-yonetimi.html', 'XP Kuralları', 'xp'], ['seviye-yonetimi.html', 'Seviyeler', 'seviye'], ['lig-yonetimi.html', 'Ligler', 'lig'], ['sezon-yonetimi.html', 'Sezonlar', 'sezon'], ['gorev-yonetimi.html', 'Görevler', 'gorev'], ['gorev-zinciri-yonetimi.html', 'Görev Zincirleri', 'zincir'], ['rozet-yonetimi.html', 'Rozetler', 'rozet'], ['basari-yonetimi.html', 'Başarılar', 'basari'], ['kupa-yonetimi.html', 'Kupalar', 'kupa'], ['pasaport-yonetimi.html', 'Pasaport', 'pasaport'], ['koleksiyon-yonetimi.html', 'Koleksiyonlar', 'koleksiyon']]],
  ['Dünya', '🗺️', [['harita-yonetimi.html', 'Dünya Haritası', 'harita'], ['bolge-yonetimi.html', 'Bölgeler', 'bolge'], ['bina-yonetimi.html', 'Binalar', 'bina']]],
  ['Ekonomi', '🪙', [['ekonomi-yonetimi.html', 'Sanal Ekonomi', 'ekonomi'], ['islem-kayitlari.html', 'İşlem Kayıtları', 'islem'], ['urun-yonetimi.html', 'Mağaza Ürünleri', 'urun'], ['premium-yonetimi.html', 'Premium', 'premium'], ['odeme-yonetimi.html', 'Ödemeler', 'odeme']]],
  ['Rekabet', '🏆', [['turnuva-yonetimi.html', 'Turnuvalar', 'turnuva'], ['olimpiyat-yonetimi.html', 'Olimpiyat', 'olimpiyat'], ['sehir-ligi-yonetimi.html', 'Şehirler Ligi', 'sehir'], ['liderlik-yonetimi.html', 'Liderlik Tabloları', 'liderlik'], ['klan-yonetimi.html', 'Takım ve Klanlar', 'klan']]],
  ['Güvenlik', '🛡️', [['sohbet-moderasyonu.html', 'Sohbet', 'sohbet'], ['yorum-yonetimi.html', 'Yorumlar', 'yorum'], ['sikayet-yonetimi.html', 'Şikayetler', 'sikayet'], ['hile-tespit.html', 'Hile Tespit', 'hile'], ['bot-tespit.html', 'Bot Tespit', 'bot'], ['supheli-hesaplar.html', 'Şüpheli Hesaplar', 'supheli'], ['yasakli-hesaplar.html', 'Yasaklı Hesaplar', 'yasak']]],
  ['İş Ortakları', '🤝', [['gelistirici-yonetimi.html', 'Geliştiriciler', 'gelistirici'], ['gelistirici-gelir-yonetimi.html', 'Geliştirici Geliri', 'ggelir'], ['reklamveren-yonetimi.html', 'Reklamverenler', 'reklamveren'], ['kampanya-yonetimi.html', 'Reklam Kampanyaları', 'kampanya'], ['sponsor-yonetimi.html', 'Sponsorlar', 'sponsor']]],
  ['İçerik', '📣', [['bildirim-yonetimi.html', 'Bildirimler', 'bildirim'], ['eposta-sablonlari.html', 'E-posta Şablonları', 'eposta'], ['destek-yonetimi.html', 'Destek Talepleri', 'destek'], ['blog-yonetimi.html', 'Blog', 'blog'], ['duyuru-yonetimi.html', 'Duyurular', 'duyuru'], ['anasayfa-yonetimi.html', 'Banner ve Ana Sayfa', 'banner'], ['seo-yonetimi.html', 'SEO', 'seo'], ['dil-yonetimi.html', 'Diller', 'dil']]],
  ['Raporlar', '📊', [['davranis-raporlari.html', 'Kullanıcı Davranışı', 'davranis'], ['oyun-performans-raporlari.html', 'Oyun Performansı', 'operf'], ['gelir-gider-raporlari.html', 'Gelir ve Gider', 'gelir'], ['trafik-analizleri.html', 'Trafik', 'trafik']]],
  ['Sistem', '🖥️', [['sunucu-performansi.html', 'Sunucu', 'sunucu'], ['api-yonetimi.html', 'API', 'api'], ['sistem-loglari.html', 'Sistem Logları', 'log'], ['guvenlik-kayitlari.html', 'Güvenlik Kayıtları', 'guvenlik'], ['yedekleme-yonetimi.html', 'Yedekleme', 'yedek'], ['zamanlanmis-gorevler.html', 'Zamanlanmış Görevler', 'cron'], ['sistem-ayarlari.html', 'Sistem Ayarları', 'ayar'], ['bakim-modu.html', 'Bakım Modu', 'bakim']]]
];
function ynRefresh() {
  const el = document.getElementById('yNav');
  if (el) {
    const cur = document.body.dataset.ym, grp = YNAV.find(g => g[2].some(x => x[2] === cur)) || YNAV[0], me = ynMe(), R = ynRole(), pend = YN.pend.filter(p => p.st === 'bekliyor').length;
    el.innerHTML = `<div class="acct-top" style="flex-wrap:wrap">${YNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres" style="align-items:center"><span>${R.ic} <b>${esc(me.name)}</b> · ${R.name}</span><span>${me.tfa ? '🔐 2FA açık' : '⚠️ 2FA kapalı'}</span><span>⏳ <b>${pend}</b> çift onay bekliyor</span>
        <label style="display:flex;gap:6px;align-items:center;font-weight:700">Oturum: <select class="select" id="ynMe" style="width:auto;padding:4px 8px" aria-label="Yönetici oturumu">${YN.admins.filter(a => a.st !== 'pasif').map(a => `<option value="${a.id}"${a.id === me.id ? ' selected' : ''}>${esc(a.name)} · ${(YN.roles[a.role] || {name: a.role}).name}</option>`).join('')}</select></label></div>`;
    document.getElementById('ynMe').onchange = e => ynTx(s => { s.me = e.target.value; s.tfa = null; ynLog(s, 'Yönetici oturumu açıldı', 'oturum', s.me, ''); }, '🔁 Yönetici oturumu değişti');
    if (!document.querySelector('.yn-note')) el.insertAdjacentHTML('afterend', `<div class="note yn-note">🧪 <b>Demo yönetim paneli.</b> Veriler örnektir ve yalnız bu tarayıcıda saklanır. Çift onay ve rol kısıtlarını denemek için üstteki “Oturum” listesinden başka bir yöneticiye geçebilirsin.</div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = ynRefresh;
addEventListener('storage', e => { if (e.key === YN_KEY) { YN = ynLoad(); ynRefresh(); } });
