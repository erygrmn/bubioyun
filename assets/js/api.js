/* ===== Sunucu bağlantısı (OD) =====
   Site sunucuyla (server/) açıldığında üyelik ve veri kaydı gerçek API üzerinden çalışır.
   Sunucu yoksa (dosyadan açma, GitHub Pages) her şey eskisi gibi tarayıcıda (demo) kalır.

   Veri eşitleme: Sayfalar verilerini eskisi gibi localStorage'a yazar. Giriş yapan üyede bu kayıtlar
   birkaç saniyede bir ve sayfadan çıkarken sunucuya gönderilir; girişte sunucudaki kopya geri yüklenir.
   Son eşitlenen hâlin özeti '__odBase' anahtarında durur; böylece yarım kalan değişiklikler sonraki
   açılışta gönderilir. Bu dosya app.js'ten ÖNCE yüklenmelidir. */
const OD = (() => {
  const BASE_KEY = '__odBase';
  const local = k => k === 'session' || k.startsWith('__od');      // cihaza özel, eşitlenmeyen anahtarlar
  const readSession = () => { try { return JSON.parse(localStorage.getItem('session') || sessionStorage.getItem('session') || 'null'); } catch { return null; } };
  const isMember = () => !!(readSession() || {}).srv;
  // API adresi bu dosyanın konumundan bulunur; site alt klasörde (ör. alanadi.com/10/) yayınlansa da çalışır
  const API = (() => { try { return new URL('../../', document.currentScript.src).pathname; } catch { return '/'; } })();
  const url = p => API + String(p).replace(/^\//, '');
  const root = () => (document.documentElement.lang === 'en' && /\/en\/[^/]*$/.test(location.pathname) ? '../' : '');

  async function call(path, body, method, keepalive) {
    try {
      const r = await fetch(url(path), {
        method: method || (body ? 'POST' : 'GET'), credentials: 'same-origin', cache: 'no-store', keepalive: !!keepalive,
        headers: body ? {'Content-Type': 'application/json'} : {}, body: body ? JSON.stringify(body) : undefined,
      });
      let data = null; try { data = await r.json(); } catch {}
      return {ok: r.ok, status: r.status, data: data || {}};
    } catch { return {ok: false, status: 0, data: {mesaj: 'Sunucuya ulaşılamadı. İnternet bağlantını ya da sunucunun açık olduğunu kontrol et.'}}; }
  }
  let avail = null;
  function available() {
    if (location.protocol === 'file:') return Promise.resolve(false);
    return avail || (avail = fetch(url('/api/durum'), {cache: 'no-store'})
      .then(r => r.ok && /json/.test(r.headers.get('content-type') || ''))
      .catch(() => false));
  }

  /* --- Eşitleme --- */
  const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + s.length; };
  const loadBase = () => { try { return JSON.parse(localStorage.getItem(BASE_KEY)) || null; } catch { return null; } };
  const saveBase = b => { try { localStorage.setItem(BASE_KEY, JSON.stringify(b)); } catch {} };
  function keys() { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!local(k)) out.push(k); } return out; }
  function clearLocal() { keys().forEach(k => localStorage.removeItem(k)); localStorage.removeItem(BASE_KEY); }
  function changes() {
    const base = loadBase() || {}, set = {}, del = [], next = {};
    for (const k of keys()) { const v = localStorage.getItem(k), h = hash(v); next[k] = h; if (base[k] !== h) set[k] = v; }
    for (const k in base) if (!(k in next)) del.push(k);
    return {set, del, next};
  }
  let busy = false;
  async function flush(keepalive) {
    if (!isMember() || busy) return true;
    const {set, del, next} = changes();
    if (!Object.keys(set).length && !del.length) return true;
    busy = true;
    const body = {set, del};
    const r = await call('/api/veri', body, 'PATCH', keepalive && JSON.stringify(body).length < 60000);
    busy = false;
    if (r.ok) { saveBase(next); return true; }
    if (r.status === 401) expired();
    return false;
  }
  // Sunucudaki kopyayı tarayıcıya yükle (giriş/kayıt sonrası)
  async function hydrate() {
    const r = await call('/api/veri');
    if (!r.ok) return false;
    clearLocal();
    const base = {};
    for (const [k, v] of Object.entries(r.data.veri || {})) { try { localStorage.setItem(k, v); base[k] = hash(v); } catch {} }
    saveBase(base);
    return true;
  }
  // Oturum açıldıktan sonra: verileri yükle, oturum bilgisini yaz
  async function begin(user, remember) {
    if (!(await hydrate())) return false;
    // Üyede oturum bilgisi her zaman localStorage'da (sekmeler arası ortak); "beni hatırla"yı sunucu çerezi uygular
    sessionStorage.removeItem('session');
    localStorage.setItem('session', JSON.stringify({name: user.name, at: Date.now(), srv: true, remember: !!remember}));
    return true;
  }
  function expired() {
    const remembered = (readSession() || {}).remember;
    clearLocal(); localStorage.removeItem('session'); sessionStorage.removeItem('session');
    // "Beni hatırla" seçilmemişse tarayıcı kapanınca oturum biter: sessizce misafir olarak devam et
    if (!remembered) return location.reload();
    const here = location.pathname.split('/').pop() || 'index.html';
    location.href = root() + 'giris.html?bitti=1&next=' + encodeURIComponent(here + location.search);
  }
  async function logout() {
    if (isMember()) { await flush(); await call('/api/cikis', {}); clearLocal(); }
    localStorage.removeItem('session'); sessionStorage.removeItem('session');
  }

  /* Sayfa açılışı: üye değilken önceki üyenin verileri kaldıysa (ör. "beni hatırla" seçilmeden tarayıcı
     kapandıysa) misafire gösterilmeden temizlenir. */
  if (!isMember() && loadBase()) clearLocal();
  if (isMember()) {
    available().then(ok => {
      if (!ok) return;
      call('/api/ben').then(r => { if (r.status === 401) expired(); else if (r.ok) flush(); });
      setInterval(() => flush(), 5000);
      addEventListener('pagehide', () => flush(true));
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
    });
  }

  return {call, available, hydrate, begin, flush, logout, isMember, clearLocal};
})();
