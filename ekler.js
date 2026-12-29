'use strict';
const SUNUCU = 'https://para-takip-ortak.onrender.com';
const sakla = (k, v) => v === null ? localStorage.removeItem('paratakip-' + k) : localStorage.setItem('paratakip-' + k, JSON.stringify(v));
const cek = k => { try { return JSON.parse(localStorage.getItem('paratakip-' + k)); } catch (e) { return null; } };
const b64 = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64u = b => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const utf = s => new TextEncoder().encode(s);
// Kaydederken beklemesi gereken formlar (internet, Face ID)
function bekleyenForm(f, is) {
  f.onsubmit = async e => {
    e.preventDefault();
    const d = f.querySelector('.dugme:not(.ikinci):not(.sil)'), h = f.querySelector('.hata'), yazi = d.textContent;
    if (d.disabled) return;
    d.disabled = true; d.textContent = 'Bekleyin…'; h.textContent = '';
    try { await is(new FormData(f)); } catch (x) { h.textContent = x instanceof Hata ? x.message : 'Olmadı: ' + (x.message || x); }
    d.disabled = false; d.textContent = yazi;
  };
}
const pencere = (baslik, govde) => { P.innerHTML = `<form><div class="bas"><b>${esc(baslik)}</b><button type="button" data-is="kapat">Kapat</button></div>${govde}</form>`; pencereAc(); P.scrollTop = 0; oranlar(); return P.querySelector('form'); };

/* ---------- Altın ve döviz ---------- */
let kur = cek('kur'), kurIs = null;
function kurAl(zorla) {
  if (kurIs || (!zorla && (!V.varliklar.length || (kur && Date.now() - kur.zaman < 36e5)))) return kurIs;
  const j = u => fetch(u, { signal: AbortSignal.timeout(12000), credentials: 'omit', referrerPolicy: 'no-referrer' }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
  kurIs = Promise.allSettled([j('https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,EUR'), j('https://api.gold-api.com/price/XAU')]).then(([d, a]) => {
    const y = { ...(kur || {}) }, u = d.value && d.value.rates;
    if (u && u.TRY > 0 && u.EUR > 0) { y.USD = u.TRY; y.EUR = u.TRY / u.EUR; }
    if (a.value && a.value.price > 0) y.ons = a.value.price;
    if (u || a.value) { y.zaman = Date.now(); kur = y; sakla('kur', y); }
    kurIs = null; if (!P.open) ciz();
  });
  return kurIs;
}
const varlikToplam = () => V.varliklar.reduce((t, x) => t + M.varlikDeger(x, kur), 0);
function varlikSatir(x) {
  const d = M.varlikDeger(x, kur), k = x.maliyet && d ? d - x.maliyet : null;
  return `<button class="satir" data-is="varlikDuzen" data-id="${esc(x.id)}"><div class="orta"><div class="ad">${esc(M.miktarYaz(x.miktar))} ${esc(M.BIRIM[x.birim].ad)}</div><div class="kucuk soluk">${x.not ? esc(x.not) + ' · ' : ''}${k === null ? (x.fiyat ? 'Kendi fiyatınız' : 'Güncel kur') : (k >= 0 ? 'Kazanç ' : 'Kayıp ') + M.tl(Math.abs(k))}</div></div><div class="para">${d ? M.tl(d) : '—'}</div></button>`;
}
function varlikEkran() {
  const z = kur && kur.zaman ? new Date(kur.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  return `<h2>Altın ve döviz${V.varliklar.length ? ': ' + M.tl(varlikToplam()) : ''}</h2>${liste(V.varliklar, varlikSatir, 'Altın, dolar ve euronuzun TL karşılığını burada görün.')}
    ${V.varliklar.length ? `<p class="kucuk soluk" style="margin:8px 4px 0">${z ? 'Kur: ' + z + '. ' : 'Kur henüz alınamadı. '}Altın dünya fiyatından hesaplanır, kuyumcu fiyatı farklı olabilir. <button class="bag" data-is="kurYenile">Yenile</button></p>` : ''}
    <button class="dugme ikinci" data-is="varlikEkle">Altın ya da döviz ekle</button>`;
}
function varlikForm(x) {
  const y = !x; x = x || { birim: 'GRAM' };
  const f = form(y ? 'Altın ya da döviz ekle' : 'Altın / döviz', A.sec('Türü', 'birim', Object.entries(M.BIRIM).map(([k, b]) => [k, b.ad]), x.birim) +
    `<label>Miktar<input class="tutar" name="miktar" inputmode="decimal" autocomplete="off" placeholder="0" value="${x.miktar ? String(x.miktar / 1000).replace('.', ',') : ''}"></label>` +
    `<label>Bir tanesinin fiyatı (₺) – boşsa güncel kur<input name="fiyat" inputmode="decimal" autocomplete="off" value="${yaziTutar(x.fiyat)}"></label><label>Alırken ödediğim toplam (isteğe bağlı)<input name="maliyet" inputmode="decimal" autocomplete="off" value="${yaziTutar(x.maliyet)}"></label>` +
    (y ? A.onay('Ödediğimi hesabımdan düş', 'dus', false) + hesapSec() : '') + A.yazi('Not', 'not', x.not, 'İsteğe bağlı') + (y ? '' : `<button type="button" class="dugme ikinci" data-is="varlikSat" data-id="${esc(x.id)}">Bozdur / sat</button>`),
  d => {
    const m = M.miktarOku(d.get('miktar')), tl = (n, ad) => { const s = d.get(n).trim(); if (!s) return 0; const k = M.kurus(s); if (!k) throw new Hata(ad + ' kontrol edin.'); return k; };
    if (!m) throw new Hata('Miktarı kontrol edin. Örnek: 2 ya da 2,5');
    const fiyat = tl('fiyat', 'Fiyatı'), maliyet = tl('maliyet', 'Ödediğiniz tutarı');
    if (y && d.get('dus') && !maliyet) throw new Hata('Hesaptan düşmek için ödediğiniz toplamı yazın.');
    Object.assign(x, { birim: d.get('birim'), miktar: m, not: d.get('not').trim() });
    if (fiyat) x.fiyat = fiyat; else delete x.fiyat;
    if (maliyet) x.maliyet = maliyet; else delete x.maliyet;
    if (y) {
      x.id = yeniId(); V.varliklar.push(x);
      if (d.get('dus')) V.transferler.push({ id: yeniId(), tarih: M.bugun(), tutar: maliyet, kaynak: M.hesapBul(V, d.get('hesap')).id, hedef: 'varlik', not: M.BIRIM[x.birim].ad });
    }
    setTimeout(kurAl);
  }, y ? null : () => { V.varliklar = V.varliklar.filter(z => z !== x); }, 'Bu kayıt silinsin mi? Para hesabınıza bir şey eklenmez.');
  return f;
}
function varlikSat(x) {
  const d = M.varlikDeger(x, kur);
  form(M.BIRIM[x.birim].ad + ' bozdur', `<label>Miktar (elinizde ${M.miktarYaz(x.miktar)})<input name="miktar" inputmode="decimal" value="${String(x.miktar / 1000).replace('.', ',')}"></label><label>Elime geçen (₺)<input class="tutar" name="tutar" inputmode="decimal" autocomplete="off" value="${yaziTutar(d)}"></label>` + hesapSec() + A.tarih('Tarih', 'tarih', M.bugun()),
  f => {
    const m = M.miktarOku(f.get('miktar')), t = tutarAl(f), g = zorunlu(f, 'tarih', 'Tarih seçin.');
    if (!m || m > x.miktar) throw new Hata('Miktar elinizdekinden fazla olamaz.');
    V.transferler.push({ id: yeniId(), tarih: g, tutar: t, kaynak: 'varlik', hedef: M.hesapBul(V, f.get('hesap')).id, not: M.miktarYaz(m) + ' ' + M.BIRIM[x.birim].ad });
    if (m === x.miktar) V.varliklar = V.varliklar.filter(z => z !== x);
    else { if (x.maliyet) x.maliyet = Math.max(1, Math.round(x.maliyet * (x.miktar - m) / x.miktar)); x.miktar -= m; }
  });
}

/* ---------- Kart ekstresi ---------- */
const kartEkstre = h => h.tip === 'kart' ? M.ekstre(V, h, M.bugun()) : null;
function ekstreYaz(h) {
  const e = kartEkstre(h);
  if (!e) return '<p class="kucuk soluk">Ekstre ve son ödeme gününü görmek için “Düzenle”den kesim gününü yazın.</p>';
  return `<h2>Ekstreler</h2><div class="kart"><div class="satir"><div class="orta"><div>Ödenecek ekstre</div><div class="kucuk soluk">Kesim ${tarih(e.kesim)}${e.borc ? ' · son ödeme ' + vadeYazi(e.vade) : ''}</div></div><div class="para ${e.borc ? 'gider' : ''}">${e.borc ? M.tl(e.borc) : 'Ödendi'}</div></div>` +
    e.gelecek.slice(0, 12).map((x, i) => `<div class="satir"><div class="orta"><div>${i ? 'Sonraki taksitler' : 'Dönem içi'}</div><div class="kucuk soluk">Kesim ${tarih(x.kesim)}</div></div><div class="para">${M.tl(x.tutar)}</div></div>`).join('') + '</div>';
}
// Özet'teki yaklaşanlar listesine kart ekstreleri de girer
const yaklasanKart = () => V.hesaplar.map(h => [h, kartEkstre(h)]).filter(([, e]) => e && e.borc && M.gunFark(M.bugun(), e.vade) <= 14).map(([h, e]) =>
  `<div class="satir"><button class="orta" data-is="hesapAc" data-id="${esc(h.id)}" style="text-align:left;padding:0"><div class="ad">${esc(h.ad)} ekstresi</div><div class="kucuk soluk">${vadeYazi(e.vade)}</div></button><div class="para">${M.tl(e.borc)}</div><button class="mini" data-is="aktar" data-id="${esc(M.hesapBul(V, null).id + '>' + h.id)}">Öde</button></div>`).join('');

/* ---------- Borç kapatma planı ---------- */
const yuzde = s => { s = String(s).trim().replace(',', '.'); if (!s) return 0; if (!/^\d{1,2}(\.\d{1,2})?$/.test(s)) throw new Hata('Faizi kontrol edin. Örnek: 3,75'); return Math.round(parseFloat(s) * 100); };
const planBorclar = () => [...V.borclar.filter(b => b.tur === 'borc').map(b => ({ ad: b.kisi, kalan: M.borcKalan(V, b), faiz: b.faiz, asgari: b.asgari })),
  ...V.hesaplar.filter(h => h.tip === 'kart').map(h => ({ ad: h.ad, kalan: Math.max(0, -M.bakiye(V, h.id, M.bugun())), faiz: h.faiz }))].filter(b => b.kalan > 0);
function planAc() {
  const l = planBorclar(), top = l.reduce((t, b) => t + b.kalan, 0), ay0 = M.bugun().slice(0, 7);
  const f = pencere('Borç kapatma planı', `<p class="kucuk soluk">Toplam ${M.tl(top)}, ${l.length} borç. Faizi ve en az ödemeyi borcun kendi ekranından girebilirsiniz.</p>
    <label>Borçlara ayda ayırabileceğim (₺)<input class="tutar" name="butce" inputmode="decimal" autocomplete="off" placeholder="0" value="${yaziTutar(V.planButce)}"></label><div id="plan"></div>`);
  const ayAd = n => { const [y, a] = M.ayEkle(ay0, n - 1).split('-').map(Number); return new Date(y, a - 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }); };
  const kart = (ad, p) => `<h2>${ad}</h2><div class="kart"><div class="satir"><div class="orta">Bitiş: ${ayAd(p.ay)}<div class="kucuk soluk">${p.ay} ay${p.faiz ? ' · toplam faiz ' + M.tl(p.faiz) : ''}</div></div></div>${p.sira.map((s, i) => `<div class="satir"><div class="orta ad">${i + 1}. ${esc(s.ad)}</div><span class="soluk kucuk">${ayAd(s.ay)}</span></div>`).join('')}</div>`;
  const hesapla = () => {
    const k = M.kurus(f.elements.butce.value), o = f.querySelector('#plan');
    if (!k) { o.innerHTML = '<p class="soluk">Tutarı yazınca plan çıkar.</p>'; return; }
    V.planButce = k;
    const a = M.plan(l, k, 'faiz'), b = M.plan(l, k, 'kucuk');
    if (a.hata) { o.innerHTML = `<p class="gec">${a.hata === 'asgari' ? `En az ödemeler ayda ${M.tl(a.enAz)} tutuyor. Bu tutar yetmiyor.` : 'Bu tutar faizi bile karşılamıyor, borç bitmiyor. Daha yüksek bir tutar deneyin.'}</p>`; return; }
    const fark = b.faiz - a.faiz;
    o.innerHTML = JSON.stringify(a) === JSON.stringify(b) ? kart('Önerilen sıra', a) : kart('Önce yüksek faizli (en ucuzu)', a) + kart('Önce küçük borç (çabuk eksilir)', b) + (fark > 0 ? `<p class="kucuk soluk">Yüksek faizden başlamak ${M.tl(fark)} daha az faiz ödetir.</p>` : '');
  };
  f.oninput = hesapla; f.onsubmit = e => e.preventDefault(); hesapla();
}

/* ---------- PDF rapor ---------- */
// Sayfalar tuvale çizilip PDF'e resim olarak konur: Türkçe harfler her telefonda doğru çıkar
function pdfYap(resimler, w, h) {
  const p = [], yer = []; let n = 0;
  const yaz = x => { const b = typeof x === 'string' ? Uint8Array.from(x, c => c.charCodeAt(0)) : x; p.push(b); n += b.length; };
  const nesne = (i, f) => { yer[i] = n; yaz(i + ' 0 obj\n'); f(); yaz('\nendobj\n'); };
  yaz('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  nesne(1, () => yaz('<</Type/Catalog/Pages 2 0 R>>'));
  nesne(2, () => yaz(`<</Type/Pages/Count ${resimler.length}/Kids[${resimler.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`));
  resimler.forEach((r, i) => {
    const k = 3 + i * 3, s = 'q 595 0 0 842 0 0 cm /R Do Q';
    nesne(k, () => yaz(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</R ${k + 2} 0 R>>>>/Contents ${k + 1} 0 R>>`));
    nesne(k + 1, () => yaz(`<</Length ${s.length}>>stream\n${s}\nendstream`));
    nesne(k + 2, () => { yaz(`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${r.length}>>stream\n`); yaz(r); yaz('\nendstream'); });
  });
  const x = n, t = resimler.length * 3 + 3;
  yaz(`xref\n0 ${t}\n0000000000 65535 f \n` + Array.from({ length: t - 1 }, (_, i) => String(yer[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${t}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(p, { type: 'application/pdf' });
}
function raporPdf() {
  const W = 1240, H = 1754, K = 90, donem = yilMi ? ay.slice(0, 4) : ay, o = M.ayOzet(V, donem), T = M.toplamlar(V, M.bugun()), b = M.borcToplam(V), sayfa = [];
  const ad = yilMi ? donem + ' yılı' : new Date(+ay.slice(0, 4), +ay.slice(5) - 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  let c, g, y;
  const YES = '#14664a', SIY = '#17201b', SOL = '#5f6b64', KIR = '#b3382c';
  const yeni = () => { c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); sayfa.push(c); y = K + 30; };
  const yz = (s, x, boy, renk = SIY, sag, kalin, en) => {
    g.font = `${kalin ? '700' : '400'} ${boy}px -apple-system,"Segoe UI",sans-serif`; g.fillStyle = renk; g.textAlign = sag ? 'right' : 'left'; s = String(s);
    if (en && g.measureText(s).width > en) { while (s && g.measureText(s + '…').width > en) s = s.slice(0, -1); s += '…'; }
    g.fillText(s, x, y);
  };
  const yer = n => { if (y + n > H - 100) yeni(); };
  const cizgi = () => { g.fillStyle = '#dfe4df'; g.fillRect(K, y + 14, W - 2 * K, 2); };
  const bas = s => { yer(130); y += 62; yz(s, K, 32, YES, false, true); cizgi(); y += 50; };
  const sat = (a, d, renk) => { yer(44); yz(a, K, 25, SIY, false, false, 700); yz(d, W - K, 25, renk || SIY, true, true); y += 42; };
  yeni(); yz('Para Takip raporu', K, 50, YES, false, true); y += 48; yz(`${ad} · hazırlanma ${tarih(M.bugun())}`, K, 26, SOL); y += 10;
  bas('Özet'); sat('Gelir', M.tl(o.gelir), YES); sat('Gider', M.tl(o.gider), KIR); sat('Kalan', M.tl(o.kalan), o.kalan < 0 ? KIR : SIY);
  bas('Bugünkü durum'); sat('Nakit ve banka', M.tl(T.para)); if (T.kart) sat('Kredi kartı', M.tl(T.kart), KIR); if (T.birikim) sat('Birikim', M.tl(T.birikim)); if (V.varliklar.length) sat('Altın ve döviz (yaklaşık)', M.tl(varlikToplam())); if (b.borc) sat('Borcum', M.tl(b.borc), KIR); if (b.alacak) sat('Alacağım', M.tl(b.alacak), YES);
  if (o.kategoriler.length) { bas('Giderlerin dağılımı'); o.kategoriler.forEach(([k, t]) => { sat(`${k}  (%${Math.round(t / o.gider * 100)})`, M.tl(t)); g.fillStyle = '#e4eae5'; g.fillRect(K, y - 30, W - 2 * K, 8); g.fillStyle = YES; g.fillRect(K, y - 30, (W - 2 * K) * t / o.kategoriler[0][1], 8); y += 14; }); }
  if (yilMi) { bas('Aylar'); M.yilAylari(V, donem).filter(x => x.gelir || x.gider).forEach(x => { yer(44); yz(new Date(+donem, +x.ay.slice(5) - 1).toLocaleDateString('tr-TR', { month: 'long' }), K, 25); yz(M.tl(x.gelir), 620, 25, YES, true); yz(M.tl(x.gider), 890, 25, KIR, true); yz(M.tl(x.kalan), W - K, 25, SIY, true, true); y += 42; }); }
  const l = V.hareketler.filter(h => !h.sayma && h.tarih.startsWith(donem)).sort((p, q) => p.tarih < q.tarih ? -1 : 1);
  if (l.length) { bas(`Hareketler (${l.length})`); l.forEach(h => { yer(40); yz(tarih(h.tarih), K, 22, SOL); yz(h.not || h.kategori, 270, 22, SIY, false, false, 380); yz(h.kategori, 680, 22, SOL, false, false, 220); yz((h.tur === 'gelir' ? '+' : '−') + M.tl(h.tutar), W - K, 22, h.tur === 'gelir' ? YES : KIR, true); y += 38; }); }
  sayfa.forEach((s, i) => { c = s; g = s.getContext('2d'); y = H - 50; yz(`${i + 1} / ${sayfa.length}`, W - K, 20, SOL, true); });
  return dosyaVer(`para-takip-${donem}.pdf`, 'application/pdf', pdfYap(sayfa.map(s => unb64(s.toDataURL('image/jpeg', .85).split(',')[1])), W, H));
}

/* ---------- Açılış şifresi ---------- */
const L = document.querySelector('#kilit');
let kilitli = false, arkaZaman = 0;
async function pinOzet(pin, tuz) {
  const k = await crypto.subtle.importKey('raw', utf(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(tuz), iterations: 300000 }, k, 256));
}
function kilitle() {
  const k = cek('kilit'); if (!k || kilitli) return;
  kilitli = true;
  L.innerHTML = `<form><img src="simge-192.png" width="84" height="84" alt=""><b>Para Takip</b><label>Şifre<input type="password" name="pin" inputmode="numeric" autocomplete="off" maxlength="8"></label><p class="hata" role="alert"></p><button class="dugme">Aç</button>${k.yuz ? '<button type="button" class="dugme ikinci" id="yuz">Face ID ile aç</button>' : ''}</form>`;
  if (!L.open) L.showModal();
  const f = L.querySelector('form'), h = f.querySelector('.hata');
  bekleyenForm(f, async d => {
    const s = cek('kilit'); if (s.bekle > Date.now()) throw new Hata(`Çok yanlış deneme. ${Math.ceil((s.bekle - Date.now()) / 1000)} saniye bekleyin.`);
    if (await pinOzet(String(d.get('pin')), s.tuz) === s.ozet) { sakla('kilit', { ...s, yanlis: 0, bekle: 0 }); return kilitAc(); }
    const n = (s.yanlis || 0) + 1; sakla('kilit', { ...s, yanlis: n, bekle: n >= 5 ? Date.now() + 30000 * (n - 4) : 0 });
    f.elements.pin.value = ''; throw new Hata('Şifre yanlış.');
  });
  const y = f.querySelector('#yuz');
  if (y) y.onclick = async () => { try { if (await yuzSor(k.yuz)) kilitAc(); } catch (e) { h.textContent = 'Face ID açılmadı, şifreyi yazın.'; } };
}
function kilitAc() { kilitli = false; L.close(); document.body.classList.remove('gizli'); L.innerHTML = ''; }
L.addEventListener('cancel', e => e.preventDefault());
L.addEventListener('close', () => { if (kilitli) L.showModal(); });
const rasgele = n => crypto.getRandomValues(new Uint8Array(n));
async function yuzSor(id) {
  const r = await navigator.credentials.get({ publicKey: { challenge: rasgele(32), allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  return !!r && (new Uint8Array(r.response.authenticatorData)[32] & 4) === 4;
}
async function yuzKur() {
  const r = await navigator.credentials.create({ publicKey: { challenge: rasgele(32), rp: { name: 'Para Takip' }, user: { id: rasgele(16), name: 'Para Takip', displayName: 'Para Takip' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
  sakla('kilit', { ...cek('kilit'), yuz: b64u(r.rawId) });
}
function kilitForm() {
  const k = cek('kilit'), pin = (ad, n) => `<label>${ad}<input type="password" name="${n}" inputmode="numeric" autocomplete="off" maxlength="8"></label>`;
  const f = pencere('Açılış şifresi', `<p class="kucuk soluk">4–8 rakam. Uygulama açılırken ve bir dakikadan uzun ayrılınca sorulur. <b>Unutursanız geri getirilemez</b>, önce yedek alın.</p>${k ? pin('Şimdiki şifre', 'eski') : ''}${pin(k ? 'Yeni şifre (kaldırmak için boş bırakın)' : 'Şifre', 'yeni')}${pin('Şifre tekrar', 'tekrar')}<p class="hata" role="alert"></p><button class="dugme">Kaydet</button>`);
  bekleyenForm(f, async d => {
    const y = d.get('yeni');
    if (k && await pinOzet(d.get('eski'), k.tuz) !== k.ozet) throw new Hata('Şimdiki şifre yanlış.');
    if (k && !y) { sakla('kilit', null); P.close(); ciz(); return bildir('Şifre kaldırıldı'); }
    if (!/^\d{4,8}$/.test(y)) throw new Hata('Şifre 4 ile 8 rakam arasında olmalı.');
    if (y !== d.get('tekrar')) throw new Hata('İki şifre aynı değil.');
    const tuz = b64(rasgele(16)); sakla('kilit', { ...(k && k.yuz ? { yuz: k.yuz } : {}), tuz, ozet: await pinOzet(y, tuz) });
    P.close(); ciz(); bildir('Şifre kuruldu');
  });
}

/* ---------- Ortak bütçe ---------- */
let Ben = cek('ben') || {}, esDurum = '', esSuruyor = false, esTekrar = false, esZaman;
const benYaz = y => { Ben = { ...Ben, ...y }; sakla('ben', Ben); };
async function anahtarlar(kod) {
  const k = await crypto.subtle.importKey('raw', unb64(kod), 'HKDF', false, ['deriveBits', 'deriveKey']), p = bilgi => ({ name: 'HKDF', hash: 'SHA-256', salt: utf('para-takip'), info: utf(bilgi) });
  return { oda: b64u(await crypto.subtle.deriveBits(p('oda'), k, 256)), an: await crypto.subtle.deriveKey(p('anahtar'), k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
const akis = async (b, d) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(d)).arrayBuffer());
async function sifrele(an, metin, sikistir) {
  const iv = rasgele(12), v = sikistir ? await akis(utf(metin), new CompressionStream('gzip')) : utf(metin), s = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, an, v)), y = new Uint8Array(12 + s.length);
  y.set(iv); y.set(s, 12); return b64(y);
}
async function coz(an, s) {
  const u = unb64(s), d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, an, u.subarray(12)));
  return new TextDecoder().decode(await akis(d, new DecompressionStream('gzip')));
}
async function sun(m, y, g) {
  let r;
  // Ücretsiz sunucu uyumuşsa uyanması bir dakika sürebilir
  try { r = await fetch(SUNUCU + y, { method: m, body: g ? JSON.stringify(g) : undefined, headers: g ? { 'content-type': 'application/json' } : {}, signal: AbortSignal.timeout(90000), credentials: 'omit' }); } catch (e) { throw new Hata('Sunucuya ulaşılamadı. İnterneti kontrol edip bir dakika sonra yeniden deneyin.'); }
  if (r.ok || r.status === 409) return { kod: r.status, ...(await r.json()) };
  if (r.status === 404) return { kod: 404 };
  throw new Hata('Sunucu yanıt vermedi (' + r.status + '). Biraz sonra yeniden deneyin.');
}
async function odaOku(a) {
  const r = await sun('GET', '/oda/' + a.oda); if (r.kod === 404) return null;
  const v = JSON.parse(await coz(a.an, r.veri)); if (!M.dogrula(v)) throw new Hata('Ortak kayıt okunamadı. İki telefonda da uygulamayı güncelleyin.');
  return { surum: r.surum, v };
}
async function esitle() {
  if (!Ben.kod || bozuk) return;
  if (esSuruyor) { esTekrar = true; return; }
  if (P.open) return;                                       // açık form eski kayda bağlı; kapanınca eşitlenir
  esSuruyor = true; esTekrar = false; const kod = Ben.kod;
  try {
    const a = await anahtarlar(kod);
    for (let i = 0; i < 6; i++) {
      const u = await odaOku(a);
      if (Ben.kod !== kod) return;
      if (!u) { benYaz({ kod: null }); esDurum = ''; ciz(); alert('Ortak bütçe silinmiş. Kayıtlarınız bu telefonda duruyor.'); return; }
      if (P.open) { esTekrar = false; return; }
      const y = M.birlestir(M.ortakKisim(V), u.v), once = JSON.stringify(M.ortakKisim(V));
      if (JSON.stringify(M.ortakKisim({ ...V, ...y })) !== once) {
        const yeni = M.tamamla({ ...V, ...y }); localStorage.setItem(ANAHTAR, JSON.stringify(yeni)); V = yeni; ciz(); bildirimGuncelle();
      }
      if (JSON.stringify(y) === JSON.stringify(M.birlestir(u.v, u.v))) { esDurum = 'tamam'; break; }
      const r = await sun('PUT', '/oda/' + a.oda, { eski: u.surum, veri: await sifrele(a.an, JSON.stringify(y), true) });
      if (r.kod === 200) { esDurum = 'tamam'; break; }
      await new Promise(z => setTimeout(z, 200 + Math.random() * 800));   // araya öbür telefon girdi
    }
    if (esDurum === 'tamam') benYaz({ son: Date.now() });
  } catch (e) { esDurum = e instanceof Hata ? e.message : 'Eşitlenemedi: ' + e.message; } finally {
    esSuruyor = false; if (sekme === 'ayar' && !P.open) ciz();
    if (esTekrar) esitleYakinda();
  }
}
function esitleYakinda() { if (!Ben.kod) return; clearTimeout(esZaman); esZaman = setTimeout(esitle, 1200); }
const adAl = d => zorunlu(d, 'ad', 'Adınızı yazın.');
function ortakKur() {
  const f = pencere('Ortak bütçe kur', `<p class="kucuk soluk">Bu telefondaki kayıtlar ortak bütçe olur. Size bir kod verilir, eşiniz bu kodla katılır. Kayıtlar telefonda şifrelenir, sunucu içini göremez.</p>${A.yazi('Adınız', 'ad', Ben.ad, 'Kayıtların yanında görünür')}<p class="hata" role="alert"></p><button class="dugme">Kur</button>`);
  bekleyenForm(f, async d => {
    const ad = adAl(d), kod = b64u(rasgele(32)), a = await anahtarlar(kod), y = M.ilkDamga(JSON.parse(JSON.stringify(V)), Date.now(), ad, true);
    const r = await sun('PUT', '/oda/' + a.oda, { eski: 0, veri: await sifrele(a.an, JSON.stringify(M.birlestir(M.ortakKisim(y), M.ortakKisim(y))), true) });
    if (r.kod !== 200) throw new Hata('Kurulamadı, yeniden deneyin.');
    V = y; localStorage.setItem(ANAHTAR, JSON.stringify(V)); benYaz({ ad, kod, son: Date.now() }); esDurum = 'tamam'; ciz(); kodGoster();
  });
}
function kodGoster() {
  pencere('Eşinizi davet edin', `<div class="kart dolgu"><div class="soluk kucuk">Ortak bütçe kodu</div><div class="kod">${esc(Ben.kod)}</div></div><button type="button" class="dugme" data-is="kodPaylas">Kodu gönder</button>
    <h2>Eşinizin telefonunda</h2><ol class="kart dolgu adim"><li>Adresi Safari’de açıp Ana Ekrana Ekle desin.</li><li>Simgeden açıp Özet’in sağ üstündeki Ayarlar’a girsin.</li><li>“Koda katıl”a basıp bu kodu yapıştırsın.</li></ol><p class="kucuk soluk">Bu kodu bilen bütün kayıtları görür ve değiştirir. Yalnız eşinize gönderin.</p>`);
}
function ortakKatil() {
  const dolu = V.hareketler.length + V.borclar.length + V.odemeler.length + V.transferler.length + V.varliklar.length > 0 || V.hesaplar.some(h => h.baslangic);
  const f = pencere('Ortak bütçeye katıl', A.yazi('Adınız', 'ad', Ben.ad, 'Kayıtların yanında görünür') + `<label>Kod<input name="kod" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Kodu yapıştırın"></label>` +
    (dolu ? A.sec('Bu telefondaki kayıtlar', 'ne', [['kat', 'Ortak bütçeye eklensin'], ['birak', 'Eklenmesin, yalnız ortak bütçe görünsün']], 'kat') : '') + '<p class="hata" role="alert"></p><button class="dugme">Katıl</button>');
  bekleyenForm(f, async d => {
    const ad = adAl(d), kod = (d.get('kod').match(/[A-Za-z0-9_-]{43}/) || [])[0];
    if (!kod) throw new Hata('Kod eksik ya da yanlış. Eşinizin gönderdiği kodun tamamını yapıştırın.');
    const u = await odaOku(await anahtarlar(kod)); if (!u) throw new Hata('Bu kodla ortak bütçe bulunamadı.');
    if (dolu) sakla('eski', V);
    let y = M.tamamla(u.v);
    if (dolu && d.get('ne') === 'kat') {
      const b = JSON.parse(JSON.stringify(V)); if (b.hesaplar.some(h => h.id === 'ana')) M.anaAyir(b, yeniId(), ad);
      y = M.tamamla(M.birlestir(u.v, M.ortakKisim(M.ilkDamga(b, Date.now(), ad, false))));
    }
    V = { ...M.tamamla(M.bos()), ...y, sonYedek: V.sonYedek }; localStorage.setItem(ANAHTAR, JSON.stringify(V)); benYaz({ ad, kod, son: Date.now() }); esDurum = 'tamam';
    P.close(); sekme = 'ozet'; ciz(); bildir('Ortak bütçeye katıldınız'); esitleYakinda();
  });
}

/* ---------- Bildirim ---------- */
const kayitliSw = () => navigator.serviceWorker.ready;
let bilZaman;
function anahtarDeposu(yaz) {
  return new Promise((tamam, hata) => {
    const i = indexedDB.open('paratakip', 1); i.onupgradeneeded = () => i.result.createObjectStore('s'); i.onerror = () => hata(i.error);
    i.onsuccess = () => { const t = i.result.transaction('s', yaz ? 'readwrite' : 'readonly'), s = t.objectStore('s'), r = yaz ? s.put(yaz, 'k') : s.get('k'); t.oncomplete = () => { i.result.close(); tamam(r.result); }; t.onerror = () => hata(t.error); };
  });
}
async function bildirimYolla(dene) {
  const s = await (await kayitliSw()).pushManager.getSubscription(), an = await anahtarDeposu();
  if (!s || !an) { sakla('bil', null); return false; }
  const b = M.bugun(), gecti = new Date().getHours() >= 9;     // bugünün bildirimi 09:00'da gitti, yeniden gitmesin
  const l = M.hatirlat(V, b, 60).filter(x => x.gun > b || !gecti).slice(0, 300), iz = JSON.stringify(l), e = cek('bil');
  if (!dene && e && e.iz === iz && Date.now() - e.zaman < 7 * 864e5) return true;
  const liste = await Promise.all(l.map(async x => ({ gun: x.gun, veri: await sifrele(an, x.metin) }))), j = s.toJSON();
  await sun('PUT', '/bildirim', { abone: { endpoint: j.endpoint, keys: j.keys }, liste, ...(dene ? { dene: await sifrele(an, 'Bildirimler açık. Ödeme günlerinde 09:00’da haber vereceğim.') } : {}) });
  sakla('bil', { iz, zaman: Date.now() }); return true;
}
function bildirimGuncelle() { if (!cek('bil')) return; clearTimeout(bilZaman); bilZaman = setTimeout(() => bildirimYolla().catch(() => {}), 4000); }
async function bildirimAc() {
  if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) return alert('Bildirim için uygulamayı Safari’den Ana Ekrana ekleyip simgesinden açın (iOS 16.4 ve sonrası).');
  if (await Notification.requestPermission() !== 'granted') return alert('Bildirim izni verilmedi. iPhone Ayarlar → Bildirimler → Para Takip’ten açabilirsiniz.');
  bildir('Bildirim kuruluyor, bir dakika sürebilir…');
  try {
    const an = (await anahtarDeposu()) || await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await anahtarDeposu(an);
    const { anahtar } = await sun('GET', '/anahtar'); if (!anahtar) throw new Hata('Bildirim sunucusu hazır değil.');
    const r = await kayitliSw(), e = await r.pushManager.getSubscription(); if (e) await e.unsubscribe();
    await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64(anahtar) });
    await bildirimYolla(true); ciz(); bildir('Bildirimler açıldı');
  } catch (e) { alert(e instanceof Hata ? e.message : 'Bildirim açılamadı: ' + e.message); }
}
async function bildirimKapat() {
  sakla('bil', null); ciz();
  try { const s = await (await kayitliSw()).pushManager.getSubscription(); if (s) { const u = s.endpoint; await s.unsubscribe(); await sun('DELETE', '/bildirim', { endpoint: u }); } } catch (e) { /* abonelik zaten kapandı */ }
}

/* ---------- Ayarlar ---------- */
function ekAyar() {
  const k = cek('kilit'), s = Ben.son ? new Date(Ben.son).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const sat = (is, a, d) => `<button class="satir" data-is="${is}"><span class="orta">${a}</span><span class="soluk">${d || ''}</span></button>`;
  return `<h2>Ortak bütçe</h2><div class="kart">${Ben.kod ? `<div class="satir"><div class="orta"><div>Açık (${esc(Ben.ad)})</div><div class="kucuk ${esDurum && esDurum !== 'tamam' ? 'gec' : 'soluk'}">${esDurum && esDurum !== 'tamam' ? esc(esDurum) : 'Son eşitleme ' + s}</div></div></div>` + sat('esitle', 'Şimdi eşitle') + sat('kodGoster', 'Eşimi davet et') + sat('ortakAyril', 'Ortak bütçeden ayrıl') + sat('ortakSil', '<span class="gider">Ortak bütçeyi sunucudan sil</span>')
      : sat('ortakKur', 'Eşimle ortak bütçe kur') + sat('ortakKatil', 'Koda katıl')}${cek('eski') ? sat('eskiAl', 'Katılmadan önceki kayıtlarımı indir') : ''}</div>
    <h2>Güvenlik ve bildirim</h2><div class="kart">${sat('kilitForm', 'Açılış şifresi', k ? 'Açık' : 'Kapalı')}${k ? sat('yuzDegis', 'Face ID ile açma', k.yuz ? 'Açık' : 'Kapalı') : ''}${sat('bildirimDegis', 'Ödeme bildirimleri', cek('bil') ? 'Açık' : 'Kapalı')}</div>
    <h2>Rapor</h2><div class="kart">${sat('raporPdf', yilMi ? ay.slice(0, 4) + ' yılı raporu (PDF)' : 'Ay raporu (PDF)', yilMi ? '' : new Date(+ay.slice(0, 4), +ay.slice(5) - 1).toLocaleDateString('tr-TR', { month: 'long' }))}</div><h2>Yedek</h2>`;
}
Object.assign(IS, {
  varlikEkle: () => varlikForm(), varlikDuzen: id => varlikForm(bul('varliklar', id)), varlikSat: id => varlikSat(bul('varliklar', id)), kurYenile: () => { bildir('Kur alınıyor…'); kurAl(true); },
  planAc, raporPdf, kilitForm, ortakKur, ortakKatil, kodGoster,
  yuzDegis: async () => { const k = cek('kilit'); if (k.yuz) { delete k.yuz; sakla('kilit', k); } else try { await yuzKur(); } catch (e) { alert('Face ID açılamadı. Şifreyle kullanmaya devam edebilirsiniz.'); } ciz(); },
  bildirimDegis: () => cek('bil') ? bildirimKapat() : bildirimAc(),
  kodPaylas: async () => {
    const m = `Para Takip ortak bütçe kodumuz:\n${Ben.kod}\n\nUygulama: https://onurberbergil.github.io/para-takip/`;
    if (navigator.share) try { return await navigator.share({ text: m }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(m); bildir('Kod kopyalandı'); } catch (e) { alert(m); }
  },
  esitle: () => { esDurum = ''; bildir('Eşitleniyor…'); esitle(); },
  ortakAyril: () => { if (confirm('Ortak bütçeden ayrılacaksınız. Kayıtlar bu telefonda kalır, sonraki değişiklikler eşinizle paylaşılmaz.')) { benYaz({ kod: null }); ciz(); } },
  ortakSil: async () => {
    if (!confirm('Ortak bütçe sunucudan silinecek ve iki telefonun bağlantısı kesilecek. İki telefondaki kayıtlar yerinde kalır. Silinsin mi?')) return;
    try { await sun('DELETE', '/oda/' + (await anahtarlar(Ben.kod)).oda); benYaz({ kod: null }); ciz(); bildir('Sunucudan silindi'); } catch (e) { alert(e.message); }
  },
  eskiAl: () => dosyaVer('para-takip-katilmadan-once.json', 'application/json', JSON.stringify(cek('eski'))),
});

/* ---------- Başlangıç ---------- */
P.addEventListener('close', () => { esitleYakinda(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { arkaZaman = Date.now(); if (cek('kilit')) document.body.classList.add('gizli'); return; }
  if (Date.now() - arkaZaman > 60000) kilitle();
  if (!kilitli) document.body.classList.remove('gizli');
  kurAl(); esitleYakinda();
});
addEventListener('online', esitleYakinda);
setInterval(() => { if (!document.hidden) esitle(); }, 60000);
kilitle();
ciz();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js');
kurAl(); esitle(); bildirimGuncelle();
