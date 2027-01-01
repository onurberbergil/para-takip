// Ek hesaplar: kart ekstresi, borç planı, altın/döviz, iki telefonun kayıtlarını birleştirme. M nesnesine eklenir.
(function (kok) {
  const M = typeof module !== 'undefined' ? require('./mantik.js') : kok.M;
  const iki = n => String(n).padStart(2, '0');
  const gunSay = ay => { const [y, a] = ay.split('-').map(Number); return new Date(y, a, 0).getDate(); };
  const ayEkle = (ay, n) => { const [y, a] = ay.split('-').map(Number), t = y * 12 + a - 1 + n; return Math.floor(t / 12) + '-' + iki(t % 12 + 1); };
  const ayinGunu = (ay, g) => ay + '-' + iki(Math.min(g, gunSay(ay)));

  /* ---- Kart ekstresi ----
     Harcama, tarihinden sonraki ilk kesimin ekstresine girer; taksitler izleyen ekstrelere bölünür.
     Ödemeler en eski ekstreden düşer. */
  function ekstre(v, h, gun) {
    if (!h.kesimGun) return null;
    const kesim = ay => ayinGunu(ay, h.kesimGun);
    const ilk = t => { const ay = t.slice(0, 7); return kesim(ay) >= t ? ay : ayEkle(ay, 1); };
    let son = gun.slice(0, 7); if (kesim(son) > gun) son = ayEkle(son, -1);
    const aylar = {}; let eski = Math.max(0, -h.baslangic), odenen = Math.max(0, h.baslangic);
    const yaz = (t, tutar, n) => {
      const pay = Math.floor(tutar / n);
      for (let i = 0; i < n; i++) { const a = ayEkle(ilk(t), i); aylar[a] = (aylar[a] || 0) + (i ? pay : tutar - pay * (n - 1)); }
    };
    for (const x of v.hareketler) if (!x.sayma && x.tarih <= gun && M.hesapBul(v, x.hesap).id === h.id) { if (x.tur === 'gider') yaz(x.tarih, x.tutar, x.taksit || 1); else odenen += x.tutar; }
    for (const a of v.transferler) if (a.tarih <= gun) { if (a.hedef === h.id) odenen += a.tutar; if (a.kaynak === h.id) yaz(a.tarih, a.tutar, 1); }
    for (const a in aylar) if (a <= son) eski += aylar[a];
    const borc = Math.max(0, eski - odenen); let artan = Math.max(0, odenen - eski);
    const gelecek = [];
    const enSon = Object.keys(aylar).sort().pop() || son;
    for (let a = ayEkle(son, 1); a <= enSon || gelecek.length < 1; a = ayEkle(a, 1)) {
      const t = aylar[a] || 0, d = Math.min(artan, t); artan -= d;
      gelecek.push({ kesim: kesim(a), tutar: t - d });
    }
    const sg = h.sonGun || 0;
    let vade;
    if (sg) vade = ayinGunu(sg > h.kesimGun ? son : ayEkle(son, 1), sg);
    else { const [y, a, g] = kesim(son).split('-').map(Number); vade = M.bugun(new Date(y, a - 1, g + 10)); }
    return { kesim: kesim(son), vade, borc, gelecek };
  }

  /* ---- Borç kapatma planı ---- faiz: aylık yüzde × 100 (3,75 → 375) */
  function plan(borclar, butce, yontem) {
    const l = borclar.filter(b => b.kalan > 0).map(b => ({ ...b, asgari: b.asgari || 0, faiz: b.faiz || 0, bitti: 0 }));
    if (!l.length) return { ay: 0, faiz: 0, sira: [] };
    const enAz = l.reduce((t, b) => t + Math.min(b.asgari, b.kalan), 0);
    if (butce < enAz) return { hata: 'asgari', enAz };
    let faiz = 0, ay = 0;
    while (l.some(b => b.kalan > 0)) {
      if (++ay > 600) return { hata: 'bitmiyor' };
      let para = butce;
      for (const b of l) if (b.kalan > 0) { const f = Math.round(b.kalan * b.faiz / 10000); b.kalan += f; faiz += f; }
      const ode = (b, t) => { t = Math.min(t, b.kalan, para); b.kalan -= t; para -= t; if (!b.kalan && !b.bitti) b.bitti = ay; };
      for (const b of l) if (b.kalan > 0) ode(b, b.asgari);
      const s = l.filter(b => b.kalan > 0).sort(yontem === 'kucuk' ? (a, b) => a.kalan - b.kalan : (a, b) => b.faiz - a.faiz || a.kalan - b.kalan);
      for (const b of s) ode(b, para);
    }
    return { ay, faiz, sira: l.sort((a, b) => a.bitti - b.bitti).map(b => ({ ad: b.ad, ay: b.bitti })) };
  }

  /* ---- Altın ve döviz ---- miktar binde bir; has = içindeki saf altın gramı */
  const BIRIM = {
    GRAM: { ad: 'Gram altın', has: 1 }, BILEZIK: { ad: '22 ayar (gram)', has: 0.9166 }, CEYREK: { ad: 'Çeyrek altın', has: 1.608 },
    YARIM: { ad: 'Yarım altın', has: 3.216 }, TAM: { ad: 'Tam altın', has: 6.431 }, USD: { ad: 'Dolar' }, EUR: { ad: 'Euro' },
  };
  // kur: { USD, EUR, ons } ; ons = dolar cinsinden ons altın
  function birimFiyat(birim, kur) {
    if (!kur || !kur.USD) return 0;
    if (birim === 'USD') return kur.USD;
    if (birim === 'EUR') return kur.EUR || 0;
    return (kur.ons || 0) / 31.1034768 * kur.USD * BIRIM[birim].has;
  }
  const varlikDeger = (x, kur) => Math.round(x.miktar / 1000 * (x.fiyat ? x.fiyat : birimFiyat(x.birim, kur) * 100));
  function miktarOku(s) {
    s = String(s).trim().replace(',', '.');
    if (!/^\d{1,9}(\.\d{1,3})?$/.test(s)) return null;
    return Math.round(parseFloat(s) * 1000) || null;
  }
  const miktarYaz = m => (m / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 3 });

  /* ---- İki telefonun kayıtlarını birleştirme ----
     Her kayıtta g (son değişiklik anı) var; yeni olan kazanır. Silinenler 'silinen' içinde iz bırakır. */
  const KOL = ['hareketler', 'borclar', 'odemeler', 'transferler', 'hesaplar', 'varliklar'];
  const AYAR = ['butce', 'butceHafta', 'kategoriler'];
  // Kaydetmeden önce: neyin değiştiğini önceki halle karşılaştırıp damgalar
  function damgala(v, eski, simdi, kim) {
    v.silinen = { ...(v.silinen || {}) }; v.ayarG = { ...(v.ayarG || {}) };
    for (const k of KOL) {
      const o = new Map((eski[k] || []).map(x => [x.id, x]));
      for (const x of v[k]) {
        const e = o.get(x.id); o.delete(x.id); delete v.silinen[x.id];
        if (!e && kim && !x.kim) x.kim = kim;
        if (!e || JSON.stringify(e) !== JSON.stringify(x)) x.g = Math.max(simdi, ((e && e.g) || 0) + 1);
      }
      for (const [id, x] of o) v.silinen[id] = Math.max(simdi, (x.g || 0) + 1);
    }
    for (const a of AYAR) if (JSON.stringify(eski[a] || M.bos()[a]) !== JSON.stringify(v[a])) v.ayarG[a] = simdi;
    for (const id in v.silinen) if (simdi - v.silinen[id] > 400 * 864e5) delete v.silinen[id];
    return v;
  }
  const ortakKisim = v => { const y = { surum: 1, silinen: v.silinen || {}, ayarG: v.ayarG || {} }; [...KOL, ...AYAR].forEach(k => { y[k] = v[k]; }); return y; };
  const once = (a, b) => (a.g || 0) - (b.g || 0) || (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
  function birlestir(a, b) {
    const y = { surum: 1, silinen: { ...(a.silinen || {}) }, ayarG: {} };
    for (const [id, g] of Object.entries(b.silinen || {})) y.silinen[id] = Math.max(g, y.silinen[id] || 0);
    const hepsi = {};
    for (const k of KOL) {
      const m = new Map();
      for (const x of [...(a[k] || []), ...(b[k] || [])]) { const e = m.get(x.id); if (!e || once(e, x) < 0) m.set(x.id, x); }
      hepsi[k] = m;
      y[k] = [...m.values()].filter(x => !(y.silinen[x.id] >= (x.g || 0)));
    }
    // Biri hesabı silerken öbürü o hesaba kayıt girdiyse hesap geri gelir
    const gerek = new Set([...y.transferler.flatMap(t => [t.kaynak, t.hedef]), ...y.hareketler.map(h => h.hesap)]);
    for (const [id, h] of hepsi.hesaplar) if (gerek.has(id) && !y.hesaplar.includes(h)) y.hesaplar.push(h);
    const var_ = new Set(['varlik', ...y.hesaplar.map(h => h.id)]);
    y.transferler = y.transferler.filter(t => var_.has(t.kaynak) && var_.has(t.hedef));
    // İki telefonda sıra aynı olsun: yoksa hesabı belirsiz kayıt farklı hesaba düşer
    for (const k of KOL) y[k].sort((p, q) => k === 'hesaplar' && (p.id === 'ana') !== (q.id === 'ana') ? (p.id === 'ana' ? -1 : 1) : p.id < q.id ? -1 : p.id > q.id ? 1 : 0);
    for (const x of y.hesaplar) delete y.silinen[x.id];
    // Anahtar sırası da aynı olmalı: yoksa telefonlar birbirine boşuna güncelleme gönderir
    y.silinen = Object.fromEntries(Object.entries(y.silinen).sort((p, q) => p[0] < q[0] ? -1 : 1));
    for (const s of AYAR) {
      const ga = (a.ayarG || {})[s] || 0, gb = (b.ayarG || {})[s] || 0;
      const x = ga > gb || (ga === gb && JSON.stringify(a[s]) >= JSON.stringify(b[s])) ? a : b;
      // Eski sürümdeki telefonda bulunmayan ayar kaybolmaz
      y[s] = x[s] || a[s] || b[s] || {}; y.ayarG[s] = Math.max(ga, gb);
    }
    return y;
  }
  // Ortak bütçeye katılırken: iki telefondaki "ana" hesap ayrı hesaplardır, bizimki yeni kimlik alır
  function anaAyir(v, yeni, ad) {
    v.hareketler.forEach(h => { if (!h.sayma) h.hesap = M.hesapBul(v, h.hesap).id; });
    const y = x => x === 'ana' ? yeni : x;
    v.hesaplar.forEach(h => { if (h.id === 'ana') { h.id = yeni; h.ad += ' (' + ad + ')'; } });
    v.hareketler.forEach(h => { if (h.hesap) h.hesap = y(h.hesap); });
    v.odemeler.forEach(o => { if (o.hesap) o.hesap = y(o.hesap); });
    v.transferler.forEach(t => { t.kaynak = y(t.kaynak); t.hedef = y(t.hedef); });
    return v;
  }
  // Ortak bütçeye ilk giriş: her kayıt yeni sayılır, silinmiş izi ve ayar üstünlüğü taşınmaz (kuran için ayar taşınır)
  function ilkDamga(v, simdi, kim, kuran) {
    v.hareketler.forEach(h => { if (!h.sayma) h.hesap = M.hesapBul(v, h.hesap).id; });
    v.silinen = {}; v.ayarG = {};
    M.KOL.forEach(k => v[k].forEach(x => { x.kim = kim; }));
    damgala(v, Object.fromEntries(AYAR.map(a => [a, v[a]])), simdi, kim);
    if (kuran) AYAR.forEach(a => { v.ayarG[a] = simdi; });
    return v;
  }

  /* ---- Bildirim takvimi ---- önümüzdeki 'n' gün için [{gun, metin}] */
  function hatirlat(v, gun, n) {
    const [y, a, g] = gun.split('-').map(Number), son = M.bugun(new Date(y, a - 1, g + n)), l = [];
    const ekle = (vade, metin) => {
      if (vade < gun || vade > son) return;
      const [p, q, r] = vade.split('-').map(Number), dun = M.bugun(new Date(p, q - 1, r - 1));
      if (dun >= gun) l.push({ gun: dun, metin: 'Yarın: ' + metin });
      l.push({ gun: vade, metin: 'Bugün: ' + metin });
    };
    v.odemeler.filter(o => !o.bitti).forEach(o => {
      let t = o.vade, k = o.tekrar === 'tek' ? 1 : (o.adet || 999);
      for (; t <= son && k > 0; k--) { ekle(t, o.ad + ' ' + M.tl(o.tutar) + (o.tur === 'gelir' ? ' gelecek' : ' ödenecek')); if (k > 1) t = M.sonraki(t, o.tekrar, o.gun); }
    });
    v.borclar.filter(b => b.vade && M.borcKalan(v, b)).forEach(b => ekle(b.vade, b.kisi + ' ' + M.tl(M.borcKalan(v, b)) + (b.tur === 'borc' ? ' ödenecek' : ' alınacak')));
    v.hesaplar.filter(h => h.tip === 'kart' && h.kesimGun).forEach(h => { const e = ekstre(v, h, gun); if (e.borc) ekle(e.vade, h.ad + ' kart ekstresi ' + M.tl(e.borc)); });
    return l.sort((p, q) => p.gun < q.gun ? -1 : p.gun > q.gun ? 1 : 0);
  }

  Object.assign(M, { ekstre, ayEkle, plan, BIRIM, birimFiyat, varlikDeger, miktarOku, miktarYaz, KOL, damgala, ortakKisim, birlestir, anaAyir, ilkDamga, hatirlat });
  if (typeof module !== 'undefined') module.exports = M;
})(this);
