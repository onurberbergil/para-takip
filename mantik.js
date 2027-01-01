// Hesaplar: arayüzden bağımsız, node ile de sınanır. Tutarlar kuruş (tam sayı), tarihler 'YYYY-AA-GG'.
(function (kok) {
  const iki = n => String(n).padStart(2, '0');
  const tarihYaz = (y, a, g) => y + '-' + iki(a) + '-' + iki(g);
  const bugun = (d = new Date()) => tarihYaz(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const ayGun = (y, a) => new Date(y, a, 0).getDate();

  // "1.250,50" "1250,5" "1250.50" "1.250" -> kuruş; geçersizse null
  function kurus(s) {
    s = String(s).replace(/[\s₺]|TL/gi, '');
    if (s.includes(',')) {
      if (!/^\d[\d.]*,\d{0,2}$|^,\d{1,2}$/.test(s)) return null;
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    if (!/^\d*(\.\d{0,2})?$/.test(s) || !/\d/.test(s)) return null;
    const k = Math.round(parseFloat(s) * 100);
    return k > 0 && k <= 1e13 ? k : null;
  }
  const bicim = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = k => (k < 0 ? '−' : '') + bicim.format(Math.abs(k) / 100) + ' ₺';

  // Ayın 31'i gibi günler kısa ayda son güne çekilir, sonraki ay yine 31 olur (gun = asıl gün)
  function sonraki(t, tekrar, gun) {
    let [y, a, g] = t.split('-').map(Number);
    if (tekrar === 'hafta') { const d = new Date(y, a - 1, g + 7); return bugun(d); }
    if (tekrar === 'ay') { a++; if (a > 12) { a = 1; y++; } }
    else if (tekrar === 'yil') y++;
    else return t;
    return tarihYaz(y, a, Math.min(gun || g, ayGun(y, a)));
  }
  const gunFark = (a, b) => {
    const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
    return Math.round((f(b) - f(a)) / 864e5);
  };

  const bos = () => ({ surum: 1, hareketler: [], borclar: [], odemeler: [], sonYedek: '', baslangic: 0, butce: {}, butceHafta: {}, kategoriler: { gider: [], gelir: [] }, hesaplar: [], transferler: [], varliklar: [], silinen: {}, ayarG: {} });
  // Eski yedekte olmayan alanları tamamlar
  function tamamla(v) {
    const b = bos(), y = { ...b, ...v, kategoriler: { ...b.kategoriler, ...(v.kategoriler || {}) } };
    // İlk sürümde tek "elimdeki para" vardı: o tutar ana hesabın başlangıcı olur
    if (!y.hesaplar.some(h => h.tip === 'para')) y.hesaplar = [{ id: 'ana', ad: 'Nakit ve banka', tip: 'para', baslangic: y.baslangic || 0 }, ...y.hesaplar];
    y.baslangic = 0;
    return y;
  }
  const topla = l => l.reduce((t, x) => t + x.tutar, 0);
  const sayilan = v => v.hareketler.filter(h => !h.sayma);

  // Hesabı yazılmamış ya da hesabı kalmamış kayıt ilk para hesabına sayılır
  const hesapBul = (v, id) => v.hesaplar.find(h => h.id === id) || v.hesaplar.find(h => h.tip === 'para');
  // Bir hesabın 'gun' sonundaki bakiyesi; kredi kartında borç eksi görünür
  function bakiye(v, id, gun) {
    let t = v.hesaplar.find(h => h.id === id).baslangic;
    for (const h of v.hareketler) if (!h.sayma && h.tarih <= gun && hesapBul(v, h.hesap).id === id) t += h.tur === 'gelir' ? h.tutar : -h.tutar;
    for (const a of v.transferler) if (a.tarih <= gun) { if (a.hedef === id) t += a.tutar; if (a.kaynak === id) t -= a.tutar; }
    return t;
  }
  function toplamlar(v, gun) {
    const t = { para: 0, kart: 0, birikim: 0 };
    v.hesaplar.forEach(h => { t[h.tip] += bakiye(v, h.id, gun); });
    return t;
  }
  const hesapKullaniliyor = (v, id) => v.hareketler.some(h => h.hesap === id) || v.transferler.some(a => a.kaynak === id || a.hedef === id);
  // Hedefe yetişmek için ayda ne ayırmalı
  function aylikGereken(kalan, bugunku, hedefGun) {
    if (kalan <= 0) return 0;
    const [y1, a1] = bugunku.split('-').map(Number), [y2, a2] = hedefGun.split('-').map(Number);
    return Math.ceil(kalan / Math.max(1, (y2 - y1) * 12 + a2 - a1) / 100) * 100;
  }
  // Son 90 günde en az iki kez girilen aynı kayıtlar (hızlı giriş)
  function sik(v, gun, n) {
    const m = new Map();
    v.hareketler.forEach(h => {
      if (h.borcId || h.odemeId || h.tarih > gun || gunFark(h.tarih, gun) > 90) return;
      const k = [h.tur, h.kategori, (h.not || '').toLocaleLowerCase('tr')].join('|'), x = m.get(k) || { say: 0, h };
      x.say++; if (h.tarih >= x.h.tarih) x.h = h; m.set(k, x);
    });
    return [...m.values()].filter(x => x.say > 1).sort((a, b) => b.say - a.say).slice(0, n).map(x => x.h);
  }
  // 'son' gününe kadar beklenen düzenli gelir ya da ödeme (gecikenler dahil, haftalık olanların her biri)
  function bekleyen(v, tur, son) {
    let t = 0;
    v.odemeler.filter(o => !o.bitti && (o.tur || 'gider') === tur).forEach(o => {
      let g = o.vade, n = o.tekrar === 'tek' ? 1 : (o.adet || Infinity);
      for (; g <= son && n > 0; n--) { t += o.tutar; if (n > 1) g = sonraki(g, o.tekrar, o.gun); }
    });
    return t;
  }
  const aySonu = ay => { const [y, a] = ay.split('-').map(Number); return ay + '-' + iki(ayGun(y, a)); };
  const yilAylari = (v, y) => Array.from({ length: 12 }, (_, i) => y + '-' + iki(i + 1)).map(m => { const o = ayOzet(v, m); return { ay: m, gelir: o.gelir, gider: o.gider, kalan: o.kalan }; });
  function sonAylar(v, ay, n) {
    const [y, a] = ay.split('-').map(Number);
    return Array.from({ length: n }, (_, i) => { const m = bugun(new Date(y, a - 1 - i, 1)).slice(0, 7), o = ayOzet(v, m); return { ay: m, gelir: o.gelir, gider: o.gider, kalan: o.kalan }; });
  }

  const gunEkle = (t, n) => { const [y, a, g] = t.split('-').map(Number); return bugun(new Date(y, a - 1, g + n)); };
  // Hafta pazartesi başlar
  const haftaBasi = t => { const [y, a, g] = t.split('-').map(Number); return gunEkle(t, -((new Date(y, a - 1, g).getDay() + 6) % 7)); };
  const ayOzet = (v, ay) => ozetle(sayilan(v).filter(h => h.tarih.startsWith(ay)));
  const aralikOzet = (v, bas, son) => ozetle(sayilan(v).filter(h => h.tarih >= bas && h.tarih <= son));
  function ozetle(l) {
    const gelir = topla(l.filter(h => h.tur === 'gelir')), gider = topla(l.filter(h => h.tur === 'gider'));
    const k = {};
    l.filter(h => h.tur === 'gider').forEach(h => { k[h.kategori] = (k[h.kategori] || 0) + h.tutar; });
    return { gelir, gider, kalan: gelir - gider, kategoriler: Object.entries(k).sort((a, b) => b[1] - a[1]) };
  }
  // Bugün harcanabilecek para: (ay sonu tahmini − vadesi gelen borç − birikime ayrılan) / kalan gün.
  // Fatura ve borç ödemesi günlük harcama sayılmaz; onlar zaten bekleyenlerden düşülür.
  function gunluk(v, gun) {
    const ay = gun.slice(0, 7), son = aySonu(ay), o = ayOzet(v, ay), gelirB = bekleyen(v, 'gelir', son), odeme = bekleyen(v, 'gider', son), n = gunFark(gun, son) + 1;
    const borc = v.borclar.filter(b => b.tur === 'borc' && b.vade && b.vade <= son).reduce((t, b) => t + borcKalan(v, b), 0);
    const bir = id => v.hesaplar.some(h => h.id === id && h.tip === 'birikim');
    const birikim = v.transferler.filter(a => a.tarih.startsWith(ay)).reduce((t, a) => t + (bir(a.hedef) ? a.tutar : 0) - (bir(a.kaynak) ? a.tutar : 0), 0);
    const bugunku = topla(sayilan(v).filter(h => h.tur === 'gider' && h.tarih === gun && !h.odemeId && !h.borcId));
    const toplam = o.kalan + gelirB - odeme - borc - birikim, lira = k => Math.max(0, Math.floor(k / 100) * 100), pay = lira((toplam + bugunku) / n);
    return { gelirVar: o.gelir + gelirB > 0, gelir: o.gelir, gelirB, gider: o.gider, odeme, borc, birikim, toplam, bugunku, pay, kalan: pay - bugunku, gun: n, yarin: n > 1 ? lira(toplam / (n - 1)) : 0 };
  }
  // Yalnız rakam ya da IBAN ise aradaki boşluklar atılır: banka uygulaması boşluklu numarayı kabul etmeyebilir
  const numara = s => { s = String(s || '').trim(); return /^(TR)?[\d\s]+$/i.test(s) ? s.replace(/\s/g, '').toUpperCase() : s; };
  const borcOdenen = (v, id) => topla(v.hareketler.filter(h => h.borcId === id));
  const borcKalan = (v, b) => Math.max(0, b.tutar - borcOdenen(v, b.id));
  function borcToplam(v) {
    const t = tur => v.borclar.filter(b => b.tur === tur).reduce((s, b) => s + borcKalan(v, b), 0);
    return { borc: t('borc'), alacak: t('alacak') };
  }

  // Fatura/taksit ödendi: gider hareketi yazar, vadeyi ilerletir
  function ode(v, o, tutar, tarih, id, hesap) {
    v.hareketler.push({ id, tur: o.tur || 'gider', tutar, tarih, kategori: o.kategori, not: o.ad, odemeId: o.id, vade: o.vade, ...(hesap ? { hesap } : {}) });
    if (o.adet) o.adet--;
    if (o.tekrar === 'tek' || o.adet === 0) o.bitti = true;
    else o.vade = sonraki(o.vade, o.tekrar, o.gun);
  }
  // Hareket silinince bağlı faturanın SON ödemesiyse vade geri gelir
  function hareketSil(v, id) {
    const h = v.hareketler.find(x => x.id === id);
    if (!h) return;
    v.hareketler = v.hareketler.filter(x => x.id !== id);
    const o = h.odemeId && v.odemeler.find(x => x.id === h.odemeId);
    if (!o || v.hareketler.some(x => x.odemeId === o.id && x.vade > h.vade)) return;
    o.vade = h.vade; o.bitti = false;
    if (o.adet !== null && o.adet !== undefined) o.adet++;
  }

  function dogrula(v) {
    const t = x => /^\d{4}-\d{2}-\d{2}$/.test(x), n = x => Number.isInteger(x) && x > 0, d = Array.isArray;
    if (!v || v.surum !== 1 || !d(v.hareketler) || !d(v.borclar) || !d(v.odemeler)) return false;
    if (v.baslangic !== undefined && !Number.isInteger(v.baslangic)) return false;
    if (v.butce !== undefined && !(v.butce && typeof v.butce === 'object' && Object.values(v.butce).every(n))) return false;
    if (v.butceHafta !== undefined && !(v.butceHafta && typeof v.butceHafta === 'object' && Object.values(v.butceHafta).every(n))) return false;
    if (v.kategoriler !== undefined && !['gider', 'gelir'].every(k => d((v.kategoriler || {})[k]) && v.kategoriler[k].every(x => typeof x === 'string'))) return false;
    if (v.hesaplar !== undefined && !(d(v.hesaplar) && v.hesaplar.every(h => h && typeof h.id === 'string' && h.id && Number.isInteger(h.baslangic) && ['para', 'kart', 'birikim'].includes(h.tip) && (!h.hedef || n(h.hedef)) && (!h.hedefGun || t(h.hedefGun))))) return false;
    if (v.transferler !== undefined && !(d(v.transferler) && v.transferler.every(a => a && a.id && n(a.tutar) && t(a.tarih) && a.kaynak !== a.hedef &&
      [a.kaynak, a.hedef].every(x => x === 'varlik' || (v.hesaplar || []).some(h => h.id === x))))) return false;
    if (v.varliklar !== undefined && !(d(v.varliklar) && v.varliklar.every(x => x && x.id && n(x.miktar) && ['GRAM', 'BILEZIK', 'CEYREK', 'YARIM', 'TAM', 'USD', 'EUR'].includes(x.birim)))) return false;
    return v.hareketler.every(h => h && h.id && n(h.tutar) && t(h.tarih) && ['gelir', 'gider'].includes(h.tur)) &&
      v.borclar.every(b => b && b.id && n(b.tutar) && ['borc', 'alacak'].includes(b.tur)) &&
      v.odemeler.every(o => o && o.id && n(o.tutar) && t(o.vade) && (o.abone === undefined || typeof o.abone === 'string') && ['tek', 'hafta', 'ay', 'yil'].includes(o.tekrar));
  }

  function csv(v) {
    // Excel formül sanmasın diye = + - @ ile başlayan metnin önüne ' konur
    const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const l = [...v.hareketler].sort((a, b) => a.tarih < b.tarih ? -1 : 1);
    return '\ufeffTarih;Tür;Kategori;Not;Hesap;Tutar\r\n' + l.map(h => [h.tarih, (h.tur === 'gelir' ? 'Gelir' : 'Gider') + (h.sayma ? ' (toplama katılmaz)' : ''),
      q(h.kategori), q(h.not), q((hesapBul(v, h.hesap) || {}).ad), (h.tutar / 100).toFixed(2).replace('.', ',')].join(';')).join('\r\n');
  }

  // iPhone Takvim'e hatırlatma: vadeden bir gün önce ve vade günü 09:00
  function ics(v) {
    const e = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');
    const sat = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ParaTakip//TR', 'CALSCALE:GREGORIAN'];
    const ekle = (id, ad, vade, kural) => {
      const g = vade.replace(/-/g, '');
      sat.push('BEGIN:VEVENT', 'UID:' + id + '@paratakip', 'DTSTAMP:' + bugun().replace(/-/g, '') + 'T000000Z', 'DTSTART:' + g + 'T090000',
        'DURATION:PT15M', 'SUMMARY:' + e(ad));
      if (kural) sat.push('RRULE:' + kural);
      for (const s of ['-P1D', 'PT0S']) sat.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(ad), 'TRIGGER:' + s, 'END:VALARM');
      sat.push('END:VEVENT');
    };
    v.odemeler.filter(o => !o.bitti).forEach(o => {
      let k = '';
      if (o.tekrar === 'hafta') k = 'FREQ=WEEKLY';
      if (o.tekrar === 'yil') k = 'FREQ=YEARLY';
      if (o.tekrar === 'ay') {     // 29-31: kısa ayda son gün
        k = 'FREQ=MONTHLY;BYMONTHDAY=' + (o.gun > 28 ? Array.from({ length: o.gun - 27 }, (_, i) => 28 + i).join(',') + ';BYSETPOS=-1' : o.gun);
      }
      if (k && o.adet) k += ';COUNT=' + o.adet;
      ekle(o.id, (o.tur === 'gelir' ? 'Gelir: ' : 'Ödeme: ') + o.ad + ' ' + tl(o.tutar), o.vade, k);
    });
    v.borclar.filter(b => b.vade && borcKalan(v, b) > 0).forEach(b =>
      ekle(b.id, (b.tur === 'borc' ? 'Borç: ' : 'Alacak: ') + b.kisi + ' ' + tl(borcKalan(v, b)), b.vade, ''));
    sat.push('END:VCALENDAR');
    return sat.join('\r\n') + '\r\n';
  }

  const M = { gunluk, numara, hesapBul, bakiye, toplamlar, hesapKullaniliyor, aylikGereken, sik, yilAylari, tamamla, bekleyen, aySonu, sonAylar, kurus, tl, bugun, sonraki, gunFark, bos, ayOzet, aralikOzet, haftaBasi, gunEkle, borcOdenen, borcKalan, borcToplam, ode, hareketSil, dogrula, csv, ics };
  if (typeof module !== 'undefined') module.exports = M; else kok.M = M;
})(this);
