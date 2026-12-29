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

  const bos = () => ({ surum: 1, hareketler: [], borclar: [], odemeler: [], sonYedek: '', baslangic: 0, butce: {}, kategoriler: { gider: [], gelir: [] } });
  // Eski yedekte olmayan alanları tamamlar
  const tamamla = v => { const b = bos(); return { ...b, ...v, kategoriler: { ...b.kategoriler, ...(v.kategoriler || {}) } }; };
  const topla = l => l.reduce((t, x) => t + x.tutar, 0);
  const sayilan = v => v.hareketler.filter(h => !h.sayma);

  // Eldeki para: başlangıç tutarı + bugüne kadarki bütün gelir − gider
  const eldeki = (v, gun) => sayilan(v).filter(h => h.tarih <= gun).reduce((t, h) => t + (h.tur === 'gelir' ? h.tutar : -h.tutar), v.baslangic || 0);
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
  function sonAylar(v, ay, n) {
    const [y, a] = ay.split('-').map(Number);
    return Array.from({ length: n }, (_, i) => { const m = bugun(new Date(y, a - 1 - i, 1)).slice(0, 7), o = ayOzet(v, m); return { ay: m, gelir: o.gelir, gider: o.gider, kalan: o.kalan }; });
  }

  function ayOzet(v, ay) {
    const l = sayilan(v).filter(h => h.tarih.startsWith(ay));
    const gelir = topla(l.filter(h => h.tur === 'gelir')), gider = topla(l.filter(h => h.tur === 'gider'));
    const k = {};
    l.filter(h => h.tur === 'gider').forEach(h => { k[h.kategori] = (k[h.kategori] || 0) + h.tutar; });
    return { gelir, gider, kalan: gelir - gider, kategoriler: Object.entries(k).sort((a, b) => b[1] - a[1]) };
  }
  const borcOdenen = (v, id) => topla(v.hareketler.filter(h => h.borcId === id));
  const borcKalan = (v, b) => Math.max(0, b.tutar - borcOdenen(v, b.id));
  function borcToplam(v) {
    const t = tur => v.borclar.filter(b => b.tur === tur).reduce((s, b) => s + borcKalan(v, b), 0);
    return { borc: t('borc'), alacak: t('alacak') };
  }

  // Fatura/taksit ödendi: gider hareketi yazar, vadeyi ilerletir
  function ode(v, o, tutar, tarih, id) {
    v.hareketler.push({ id, tur: o.tur || 'gider', tutar, tarih, kategori: o.kategori, not: o.ad, odemeId: o.id, vade: o.vade });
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
    if (v.kategoriler !== undefined && !['gider', 'gelir'].every(k => d((v.kategoriler || {})[k]) && v.kategoriler[k].every(x => typeof x === 'string'))) return false;
    return v.hareketler.every(h => h && h.id && n(h.tutar) && t(h.tarih) && ['gelir', 'gider'].includes(h.tur)) &&
      v.borclar.every(b => b && b.id && n(b.tutar) && ['borc', 'alacak'].includes(b.tur)) &&
      v.odemeler.every(o => o && o.id && n(o.tutar) && t(o.vade) && ['tek', 'hafta', 'ay', 'yil'].includes(o.tekrar));
  }

  function csv(v) {
    // Excel formül sanmasın diye = + - @ ile başlayan metnin önüne ' konur
    const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const l = [...v.hareketler].sort((a, b) => a.tarih < b.tarih ? -1 : 1);
    return '\ufeffTarih;Tür;Kategori;Not;Tutar\r\n' + l.map(h => [h.tarih, (h.tur === 'gelir' ? 'Gelir' : 'Gider') + (h.sayma ? ' (toplama katılmaz)' : ''),
      q(h.kategori), q(h.not), (h.tutar / 100).toFixed(2).replace('.', ',')].join(';')).join('\r\n');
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

  const M = { tamamla, eldeki, bekleyen, aySonu, sonAylar, kurus, tl, bugun, sonraki, gunFark, bos, ayOzet, borcOdenen, borcKalan, borcToplam, ode, hareketSil, dogrula, csv, ics };
  if (typeof module !== 'undefined') module.exports = M; else kok.M = M;
})(this);
