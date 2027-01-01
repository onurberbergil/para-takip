'use strict';
const ANAHTAR = 'paratakip';
const KAT = {
  gider: ['Market', 'Ev', 'Fatura', 'Ulaşım', 'Yeme içme', 'Sağlık', 'Giyim', 'Eğitim', 'Eğlence', 'Kredi / kart', 'Borç', 'Diğer'],
  gelir: ['Maaş', 'Ek iş', 'Kira geliri', 'Satış', 'Alacak', 'Diğer'],
};
const TEKRAR = { tek: 'Bir kez', hafta: 'Her hafta', ay: 'Her ay', yil: 'Her yıl' };
const SEKME = {
  ozet: ['Özet', '<path d="M4 20V11M12 20V4M20 20v-6"/>'],
  hareket: ['Hareketler', '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>'],
  odeme: ['Düzenli', '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>'],
  borc: ['Borçlar', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M17 7h5M19.5 4.5v5"/>'],
  hesap: ['Hesaplar', '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M7 15h4"/>'],
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const tarih = (t, uzun) => { const [y, a, g] = t.split('-').map(Number); return new Date(y, a - 1, g).toLocaleDateString('tr-TR', uzun ? { day: 'numeric', month: 'long', weekday: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }); };

let V = M.bos(), bozuk = false, sekme = 'ozet', yilMi = false, haftaMi = false, hafta = M.haftaBasi(M.bugun()), ay = M.bugun().slice(0, 7), ara = '';
function oku() {
  let ham = null;
  try {
    ham = localStorage.getItem(ANAHTAR);
    if (!ham) return M.tamamla(M.bos());
    const v = JSON.parse(ham);
    if (M.dogrula(v)) return M.tamamla(v);
  } catch (e) { /* aşağıda */ }
  bozuk = !!ham;            // okunamayan veri ezilmez, kullanıcıya söylenir
  return M.tamamla(M.bos());
}
V = oku();
function kaydet() {
  if (bozuk) { bildir('Kayıtlar okunamadı, yeni kayıt yapılmıyor'); V = M.tamamla(M.bos()); ciz(); return false; }
  if (Ben.kod) M.damgala(V, JSON.parse(localStorage.getItem(ANAHTAR)) || {}, Date.now(), Ben.ad);
  try { localStorage.setItem(ANAHTAR, JSON.stringify(V)); } catch (e) {
    V = oku(); ciz(); alert('Kaydedilemedi! Safari’de özel sekme açık olabilir ya da telefonda yer kalmamış.'); return false;
  }
  ciz(); esitleYakinda(); bildirimGuncelle(); return true;
}
let zaman;
function bildir(m) { const b = $('#bildirim'); b.textContent = m; b.classList.add('ac'); clearTimeout(zaman); zaman = setTimeout(() => b.classList.remove('ac'), 2600); }

/* ---------- Ekranlar ---------- */
function vadeYazi(t) {
  const n = M.gunFark(M.bugun(), t);
  if (n < 0) return `<span class="gec">${-n} gün gecikti</span>`;
  if (n === 0) return '<span class="yakin">Bugün</span>';
  if (n <= 3) return `<span class="yakin">${n === 1 ? 'Yarın' : n + ' gün kaldı'}</span>`;
  return tarih(t);
}
function odemeSatir(o) {
  const ek = o.bitti ? 'Tamamlandı' : vadeYazi(o.vade) + ' · ' + TEKRAR[o.tekrar] + (o.adet ? ` · ${o.adet} kaldı` : '');
  return `<div class="satir"><button class="orta" data-is="odemeDuzen" data-id="${esc(o.id)}" style="text-align:left;padding:0"><div class="ad">${esc(o.ad)}</div><div class="kucuk soluk">${ek}</div></button>
    <div class="sag"><div class="para">${o.tur === 'gelir' ? '+' : ''}${M.tl(o.tutar)}</div></div>${o.bitti ? '' : `<button class="mini" data-is="odemeOde" data-id="${esc(o.id)}">${o.tur === 'gelir' ? 'Geldi' : 'Öde'}</button>`}${kopyaDugme(o)}</div>`;
}
// Abone numarası ve IBAN: dokununca panoya kopyalanır
const kopyaDugme = o => o.abone ? `<button type="button" class="kopya" data-is="kopyala" data-id="${esc(o.id)}"><span class="orta"><span class="kucuk soluk">${/^TR\d/.test(o.abone) ? 'IBAN' : 'Abone no'}</span> <span class="no">${esc(o.abone)}</span></span><span class="yap">Kopyala</span></button>` : '';
function hareketSatir(h) {
  const g = h.tur === 'gelir';
  return `<button class="satir" data-is="hareketDuzen" data-id="${esc(h.id)}"><div class="orta"><div class="ad">${esc(h.not || h.kategori)}</div>
    <div class="kucuk soluk">${[h.not ? esc(h.kategori) : '', !h.sayma && cokHesap() ? esc(hesapAd(h.hesap)) : '', h.taksit ? h.taksit + ' taksit' : '', Ben.kod && h.kim ? esc(h.kim) : '', h.sayma ? 'toplama katılmaz' : ''].filter(Boolean).join(' · ')}</div></div><div class="para ${g ? 'gelir' : 'gider'}">${g ? '+' : '−'}${M.tl(h.tutar)}</div></button>`;
}
function transferSatir(a, id) {   // id verilirse o hesap açısından artı / eksi
  return `<button type="button" class="satir" data-is="transferDuzen" data-id="${esc(a.id)}"><div class="orta"><div class="ad">${esc(hesapAd(a.kaynak))} → ${esc(hesapAd(a.hedef))}</div><div class="kucuk soluk">Aktarma${a.not ? ' · ' + esc(a.not) : ''}${id ? ' · ' + tarih(a.tarih) : ''}</div></div><div class="para">${id ? (a.hedef === id ? '+' : '−') : ''}${M.tl(a.tutar)}</div></button>`;
}
// Önceki ayın özeti: içinde bulunulan ayda yalnız aynı güne kadar olan kısım
const oncekiAy = buAy => { const o = M.ayEkle(ay, -1); return M.aralikOzet(V, o + '-01', o + '-' + (buAy ? M.bugun().slice(8) : '31')); };
function gecenAy(gider, eski, buAy) {
  if (!eski || !gider) return '';
  const f = Math.round((gider - eski) / eski * 100), ne = buAy ? 'Geçen ayın aynı gününe göre' : 'Önceki aya göre';
  return f === 0 ? ne + ' aynı harcama' : `${ne} %${Math.abs(f)} ${f > 0 ? 'fazla' : 'az'} harcama`;
}
const hesapAd = id => id === 'varlik' ? 'Altın ve döviz' : M.hesapBul(V, id).ad;
const harcamaHesap = () => V.hesaplar.filter(h => h.tip !== 'birikim');
const cokHesap = () => harcamaHesap().length > 1;
const liste = (l, f, bos) => `<div class="kart">${l.length ? l.map(f).join('') : `<div class="bos">${bos}</div>`}</div>`;
const haftaAd = () => { const s = M.gunEkle(hafta, 6), f = (t, yil) => new Date(t + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', ...(yil ? { year: 'numeric' } : {}) }); return f(hafta, hafta.slice(0, 4) !== s.slice(0, 4)) + ' – ' + f(s, true); };
const aySec = () => { if (haftaMi && sekme === 'ozet') return `<div class="ay"><button data-is="ay" data-id="-7" aria-label="Önceki hafta">‹</button><strong>${haftaAd()}</strong><button data-is="ay" data-id="7" aria-label="Sonraki hafta">›</button></div>`; const [y, a] = ay.split('-').map(Number); if (yilMi && sekme === 'ozet') return `<div class="ay"><button data-is="ay" data-id="-12" aria-label="Önceki yıl">‹</button><strong>${y}</strong><button data-is="ay" data-id="12" aria-label="Sonraki yıl">›</button></div>`; return `<div class="ay"><button data-is="ay" data-id="-1" aria-label="Önceki ay">‹</button><strong>${new Date(y, a - 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</strong><button data-is="ay" data-id="1" aria-label="Sonraki ay">›</button></div>`; };
const acikOdeme = tur => V.odemeler.filter(o => !o.bitti && (!tur || (o.tur || 'gider') === tur)).sort((a, b) => a.vade < b.vade ? -1 : 1);

const donemSec = () => `<div class="ust"><div class="secim" role="group" aria-label="Dönem">${[['hafta', 'Hafta', haftaMi], ['ay', 'Ay', !haftaMi && !yilMi], ['yil', 'Yıl', yilMi]].map(([id, ad, s]) => `<button data-is="donem" data-id="${id}" ${s ? 'aria-pressed="true"' : ''}>${ad}</button>`).join('')}</div><button class="cark" data-is="sekme" data-id="ayar" aria-label="Ayarlar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg></button></div>`;
// Kategori kategori harcama: tutar, dönemin giderindeki payı, varsa sınırı ve önceki döneme göre farkı
function kategoriler(o, sinir, once, neye) {
  const eski = once && once.gider ? Object.fromEntries(once.kategoriler) : null;
  const fark = (k, t) => { if (!eski || !t) return ''; const e = eski[k] || 0, f = t - e; return `<div class="kucuk soluk">${!e ? 'Önceki dönemde harcama yoktu' : !f ? 'Değişmedi' : `<span class="${f > 0 ? 'gider' : 'gelir'}">${f > 0 ? '▲' : '▼'} ${M.tl(Math.abs(f))}</span> ${f > 0 ? 'fazla' : 'az'}`}</div>`; };
  // Sınır konan ama bu dönem harcanmayan kategoriler de görünür
  const kat = [...o.kategoriler, ...Object.keys(sinir || {}).filter(k => !o.kategoriler.some(x => x[0] === k)).map(k => [k, 0])], enCok = kat.length ? Math.max(1, kat[0][1]) : 1;
  const ad = haftaMi ? 'Haftalık' : yilMi ? 'Yıllık' : 'Aylık';
  return `<h2>${ad} harcama kategorileri</h2>` + (eski && o.gider ? `<p class="kucuk soluk aciklama">Ok işaretleri ${neye} göre farkı gösterir.</p>` : '') + liste(kat, ([k, t]) => { const s = sinir ? sinir[k] : 0; return `<button class="satir" data-is="katAc" data-id="${esc(k)}"><div class="orta"><div style="display:flex;justify-content:space-between;gap:10px"><span class="ad">${esc(k)}</span><span class="para">${t ? `<span class="kucuk soluk pay">%${Math.round(t / o.gider * 100) || '<1'}</span>` : ''}${M.tl(t)}</span></div>
      <div class="oran"><i ${s && t > s ? 'class="asti"' : ''} data-en="${Math.min(100, t / (s || enCok) * 100).toFixed(1)}"></i></div>
      ${s ? `<div class="kucuk ${t > s ? 'gec' : t >= s * .8 ? 'yakin' : 'soluk'}">${t > s ? `Sınırı ${M.tl(t - s)} aştı` : `${M.tl(s - t)} kaldı`} (sınır ${M.tl(s)})</div>` : ''}${fark(k, t)}</div></button>`; }, 'Bu dönemde harcama yok.') +
    (sinir ? `<button class="dugme ikinci" data-is="${haftaMi ? 'butceHafta' : 'butce'}">${ad} harcama sınırlarını ${Object.keys(sinir).length ? 'düzenle' : 'belirle'}</button>` : '');
}
// Bu haftaki sınırı aşan ya da sınıra yaklaşan kategoriler
function haftaUyari() {
  const b = M.haftaBasi(M.bugun()), t = Object.fromEntries(M.aralikOzet(V, b, M.gunEkle(b, 6)).kategoriler), l = Object.entries(V.butceHafta).filter(([k, s]) => (t[k] || 0) >= s * .8);
  return l.length ? `<button class="uyari" data-is="haftayaGit">${l.map(([k, s]) => `${esc(k)}: ${t[k] > s ? `haftalık sınırı ${M.tl(t[k] - s)} aştı` : t[k] === s ? 'haftalık sınır doldu' : `haftalık sınıra ${M.tl(s - t[k])} kaldı`}`).join('<br>')}</button>` : '';
}
function gunlukKart() {
  const g = M.gunluk(V, M.bugun());
  if (!g.gelirVar) return V.hareketler.length || V.odemeler.length ? '<button class="kart dolgu gunluk" data-is="sekme" data-id="odeme"><span class="soluk kucuk">Bugün ne kadar harcayabilirim?</span><br>Hesaplamak için maaşınızı ya da düzenli gelirinizi ekleyin.</button>' : '';
  const alt = g.toplam + g.bugunku <= 0 ? `Bu ay giderler geliri ${M.tl(-g.toplam)} aşıyor` : g.kalan < 0 ? `Bugünkü payı ${M.tl(-g.kalan)} aştınız${g.gun > 1 ? `, yarından itibaren günde ${M.tl(g.yarin)}` : ''}` : g.bugunku ? `Bugün ${M.tl(g.bugunku)} harcadınız` : `Ay sonuna ${g.gun} gün var`;
  return `<button class="kart dolgu gunluk" data-is="gunluk"><span class="soluk kucuk">Bugün harcayabileceğim</span><span class="kalan ${g.kalan <= 0 ? 'gider' : ''}">${M.tl(Math.max(0, g.kalan))}</span><span class="kucuk ${g.kalan < 0 || g.toplam + g.bugunku <= 0 ? 'gec' : 'soluk'}">${alt}</span><span class="kucuk bag">Nasıl hesaplandı?</span></button>`;
}
function gunlukAc() {
  const g = M.gunluk(V, M.bugun()), s = (ad, t) => `<div class="satir"><span class="orta">${ad}</span><span class="para">${t < 0 ? '' : '+'}${M.tl(t)}</span></div>`;
  P.innerHTML = `<form><div class="bas"><b>Bugün harcayabileceğim</b><button type="button" data-is="kapat">Kapat</button></div><div class="kart">${s('Bu ay gelen', g.gelir)}${g.gelirB ? s('Ay sonuna kadar beklenen gelir', g.gelirB) : ''}${g.gider ? s('Bu ay harcanan', -g.gider) : ''}${g.odeme ? s('Bekleyen düzenli ödemeler', -g.odeme) : ''}${g.borc ? s('Bu ay vadesi gelen borçlar', -g.borc) : ''}${g.birikim ? s(g.birikim > 0 ? 'Birikime ayrılan' : 'Birikimden çekilen', -g.birikim) : ''}
    <div class="satir"><b class="orta">Ay sonuna kadar kalan</b><span class="para ${g.toplam < 0 ? 'gider' : ''}">${M.tl(g.toplam)}</span></div></div>
    <p class="kucuk soluk">Bugünün harcaması (${M.tl(g.bugunku)}) geri eklenir ve bugün dahil ${g.gun} güne bölünür: günde ${M.tl(g.pay)}. Ödediğiniz faturalar ve borçlar günlük harcamadan sayılmaz. Kredi kartının önceki aylardan kalan borcu hesaba katılmaz.</p></form>`;
  pencereAc();
  P.scrollTop = 0;
}
function haftaEkrani() {
  const b = M.bugun(), son = M.gunEkle(hafta, 6), o = M.aralikOzet(V, hafta, son), bu = hafta === M.haftaBasi(b);
  // İçinde bulunulan haftada geçen haftanın yalnız aynı güne kadarki kısmıyla karşılaştırılır
  const once = M.aralikOzet(V, M.gunEkle(hafta, -7), M.gunEkle(bu ? b : son, -7)), e = once.gider, f = e && o.gider ? Math.round((o.gider - e) / e * 100) : null, ne = bu ? 'Geçen haftanın aynı gününe göre' : 'Önceki haftaya göre';
  return donemSec() + aySec() + `<div class="kart dolgu"><div class="soluk kucuk">${bu ? 'Bu hafta harcanan' : 'Haftanın gideri'}</div><div class="kalan" style="margin-bottom:0">${M.tl(o.gider)}</div>
    ${f === null ? '' : `<p class="kucuk soluk" style="margin:8px 0 0">${f ? `${ne} %${Math.abs(f)} ${f > 0 ? 'fazla' : 'az'} harcama` : ne + ' aynı harcama'}</p>`}
    ${o.gelir ? `<p class="kucuk soluk" style="margin:8px 0 0">Gelir ${M.tl(o.gelir)}</p>` : ''}</div>` + kategoriler(o, V.butceHafta, once, bu ? 'geçen haftanın aynı gününe' : 'önceki haftaya');
}

const EKRAN = {
  ozet() {
    if (haftaMi) return haftaEkrani();
    const donem = yilMi ? ay.slice(0, 4) : ay, o = M.ayOzet(V, donem), b = M.borcToplam(V), y = acikOdeme().filter(x => M.gunFark(M.bugun(), x.vade) <= 14);
    const say = V.hareketler.length + V.borclar.length + V.odemeler.length;
    const eski = say >= 5 && (!V.sonYedek || M.gunFark(V.sonYedek, M.bugun()) >= 30);
    const buAy = !yilMi && ay === M.bugun().slice(0, 7), son = M.aySonu(ay), bG = M.bekleyen(V, 'gelir', son), bO = M.bekleyen(V, 'gider', son), T = M.toplamlar(V, M.bugun());
    const once = yilMi ? null : oncekiAy(buAy), gecen = yilMi ? null : gecenAy(o.gider, once.gider, buAy), bitmis = yilMi ? M.yilAylari(V, donem).filter(x => x.gider).length : 0;
    const kisa = k => (k < 0 ? '−' : '') + Math.round(Math.abs(k) / 100).toLocaleString('tr-TR');
    const aylar = yilMi ? M.yilAylari(V, donem).filter(x => x.gelir || x.gider).reverse() : M.sonAylar(V, ay, 6).filter((x, i) => !i || x.gelir || x.gider);
    return donemSec() + aySec() + (eski ? `<button class="uyari" data-is="sekme" data-id="ayar">${V.sonYedek ? 'Son yedeğin üzerinden 30 gün geçti.' : 'Henüz yedek almadınız.'} Yedeklemek için dokunun.</button>` : '') + (buAy ? haftaUyari() + gunlukKart() : '') +
      `<div class="kart dolgu"><div class="soluk kucuk">${yilMi ? 'Yılın kalanı' : 'Ayın kalanı'}</div><div class="kalan ${o.kalan < 0 ? 'gider' : ''}">${M.tl(o.kalan)}</div>
      <div class="ikili"><div><div class="soluk kucuk">Gelir</div><div class="para gelir">${M.tl(o.gelir)}</div></div><div><div class="soluk kucuk">Gider</div><div class="para gider">${M.tl(o.gider)}</div></div></div>
      ${gecen ? `<p class="kucuk soluk" style="margin:12px 0 0">${gecen}</p>` : ''}${bitmis > 1 ? `<p class="kucuk soluk" style="margin:12px 0 0">Ayda ortalama gider ${M.tl(Math.round(o.gider / bitmis))}</p>` : ''}
      ${buAy && (bG || bO) ? `<div class="tahmin"><div><div>Ay sonu tahmini</div><div class="kucuk soluk">Beklenen gelir ${M.tl(bG)}, ödeme ${M.tl(bO)}</div></div><div class="para ${o.kalan + bG - bO < 0 ? 'gider' : ''}">${M.tl(o.kalan + bG - bO)}</div></div>` : ''}</div>
      ${kategoriler(o, yilMi ? null : V.butce, once, buAy ? 'geçen ayın aynı gününe' : 'önceki aya')}
      ${yilMi ? '' : `<h2>Param ve borçlarım</h2><div class="kart">${[['Elimdeki para', T.para, T.para < 0], T.kart < 0 && ['Kart borcum', -T.kart, true], T.birikim && ['Birikimim', T.birikim, false], V.varliklar.length && ['Altın ve döviz', varlikToplam(), false]].filter(Boolean).map(([a, t, k]) =>
        `<button class="satir" style="min-height:52px" data-is="sekme" data-id="hesap"><span class="orta">${a}</span><span class="para ${k ? 'gider' : ''}">${M.tl(t)}</span></button>`).join('')}</div>
      <div class="ikili" style="margin-top:12px"><button class="kart dolgu" style="text-align:left" data-is="sekme" data-id="borc"><div class="soluk kucuk">Borcum</div><div class="para gider">${M.tl(b.borc)}</div></button>
      <button class="kart dolgu" style="text-align:left" data-is="sekme" data-id="borc"><div class="soluk kucuk">Alacağım</div><div class="para gelir">${M.tl(b.alacak)}</div></button></div>
      <h2>Yaklaşanlar (14 gün)</h2>` + (yaklasanKart() ? `<div class="kart">${yaklasanKart()}${y.map(odemeSatir).join('')}</div>` : liste(y, odemeSatir, 'Yaklaşan ödeme yok.'))}` +
      (aylar.length > 1 ? `<h2>${yilMi ? 'Aylar' : 'Son aylar'} (₺)</h2><div class="kart"><table><thead><tr><th scope="col">Ay</th><th scope="col">Gelir</th><th scope="col">Gider</th><th scope="col">Kalan</th></tr></thead><tbody>` + aylar.map(x => { const [y, a] = x.ay.split('-').map(Number);
        return `<tr><td>${new Date(y, a - 1).toLocaleDateString('tr-TR', { month: 'short', year: '2-digit' })}</td><td class="gelir">${kisa(x.gelir)}</td><td class="gider">${kisa(x.gider)}</td><td class="${x.kalan < 0 ? 'gider' : ''}">${kisa(x.kalan)}</td></tr>`; }).join('') + '</tbody></table></div>' : '');
  },
  hareket() {
    return aySec() + `<input class="ara" type="search" id="ara" placeholder="Bütün kayıtlarda ara" aria-label="Bütün kayıtlarda ara" value="${esc(ara)}"><div id="liste">${hareketListe()}</div>`;
  },
  odeme() {
    const a = acikOdeme('gider'), g = acikOdeme('gelir'), t = M.bekleyen(V, 'gider', M.aySonu(M.bugun().slice(0, 7))), b = V.odemeler.filter(o => o.bitti);
    return `<h1>Düzenli ödeme ve gelir</h1><div class="kart dolgu" style="margin-bottom:12px"><div class="soluk kucuk">Bu ay sonuna kadar ödenecek</div><div class="kalan" style="margin:0">${M.tl(t)}</div></div>` +
      '<h2>Ödemeler</h2>' + liste(a, odemeSatir, 'Kira, fatura, taksit gibi ödemeleri + ile ekleyin.') +
      '<h2>Gelirler</h2>' + liste(g, odemeSatir, 'Maaş, kira geliri gibi düzenli gelirleri + ile ekleyin.') +
      (a.length || g.length ? '<button class="dugme ikinci" data-is="takvim">Hatırlatmaları iPhone takvimine ekle</button>' : '') +
      (b.length ? '<h2>Tamamlananlar</h2>' + liste(b, odemeSatir, '') : '');
  },
  borc() {
    const s = b => {
      const k = M.borcKalan(V, b);
      return `<button class="satir" data-is="borcAc" data-id="${esc(b.id)}"><div class="orta"><div class="ad">${esc(b.kisi)}</div><div class="kucuk soluk">${k ? (b.vade ? vadeYazi(b.vade) : esc(b.not || 'Vade yok')) : 'Kapandı'}</div>
      <div class="oran"><i data-en="${Math.min(100, M.borcOdenen(V, b.id) / b.tutar * 100).toFixed(1)}"></i></div></div><div class="sag"><div class="para">${M.tl(k)}</div><div class="kucuk soluk">/ ${M.tl(b.tutar)}</div></div></button>`;
    };
    const g = (t) => V.borclar.filter(b => b.tur === t).sort((x, y) => (M.borcKalan(V, y) > 0) - (M.borcKalan(V, x) > 0) || (x.vade || '9') .localeCompare(y.vade || '9'));
    const t = M.borcToplam(V);
    return `<h1>Borçlar</h1><h2>Borcum: ${M.tl(t.borc)}</h2>${liste(g('borc'), s, 'Kayıtlı borcunuz yok.')}${planBorclar().length ? '<button class="dugme ikinci" data-is="planAc">Borç kapatma planı</button>' : ''}<h2>Alacağım: ${M.tl(t.alacak)}</h2>${liste(g('alacak'), s, 'Kayıtlı alacağınız yok.')}`;
  },
  hesap() {
    const T = M.toplamlar(V, M.bugun()), g = tip => V.hesaplar.filter(h => h.tip === tip);
    const s = h => {
      const b = M.bakiye(V, h.id, M.bugun()), k = h.tip === 'kart' ? -b : b;
      let alt = '';
      if (h.hedef) {
        const kalan = h.hedef - b;
        alt = `<div class="kucuk soluk">${kalan <= 0 ? 'Hedefe ulaştınız' : `${M.tl(kalan)} kaldı` + (h.hedefGun ? ` · ayda ${M.tl(M.aylikGereken(kalan, M.bugun(), h.hedefGun))}` : '')}</div><div class="oran"><i data-en="${Math.max(0, Math.min(100, b / h.hedef * 100)).toFixed(1)}"></i></div>`;
      } else if (h.tip === 'kart') alt = `<div class="kucuk soluk">${b < 0 ? 'Borç' : b > 0 ? 'Fazla ödeme' : 'Borç yok'}</div>`;
      return `<button class="satir" data-is="hesapAc" data-id="${esc(h.id)}"><div class="orta"><div class="ad">${esc(h.ad)}</div>${alt}</div><div class="sag"><div class="para ${b < 0 ? 'gider' : ''}">${M.tl(h.tip === 'kart' ? Math.abs(k) : k)}</div>${h.hedef ? `<div class="kucuk soluk">/ ${M.tl(h.hedef)}</div>` : ''}</div></button>`;
    };
    return `<h1>Hesaplar</h1><div class="kart dolgu"><div class="soluk kucuk">Kart borcu düşünce elimde kalan</div><div class="kalan ${T.para + T.kart < 0 ? 'gider' : ''}" style="margin:0">${M.tl(T.para + T.kart)}</div></div>
      ${V.hesaplar.length > 1 ? '<button class="dugme ikinci" data-is="aktar">Hesaplar arası para aktar</button>' : ''}
      <h2>Nakit ve banka: ${M.tl(T.para)}</h2>${liste(g('para'), s, '')}<h2>Kredi kartları</h2>${liste(g('kart'), s, 'Kredi kartınızı + ile ekleyin. Kartla yaptığınız harcama gider sayılır, kart borcunu ödemek ikinci kez gider sayılmaz.')}
      <h2>Birikim hedefleri</h2>${liste(g('birikim'), s, 'Tatil, araba gibi hedefleri + ile ekleyin.')}` + varlikEkran();
  },
  ayar() {
    const kendi = ['gider', 'gelir'].flatMap(t => V.kategoriler[t].map((k, i) => [t, k, i]));
    return `<h1>Ayarlar</h1><div class="kart"><button class="satir" data-is="butce"><span class="orta">Aylık harcama sınırları</span><span class="soluk">${Object.keys(V.butce).length || 'Yok'}</span></button><button class="satir" data-is="butceHafta"><span class="orta">Haftalık harcama sınırları</span><span class="soluk">${Object.keys(V.butceHafta).length || 'Yok'}</span></button></div>
      <h2>Kendi kategorilerim</h2><div class="kart dolgu"><span class="soluk">Kayıt eklerken kategori listesinin sonundaki “Yeni kategori” ile eklenir.${kendi.length ? ' Silmek için dokunun.' : ''}</span>
      ${kendi.length ? '<div class="etiketler">' + kendi.map(([t, k, i]) => `<button data-is="katSil" data-id="${t}:${i}">${esc(k)} ×</button>`).join('') + '</div>' : ''}</div>${ekAyar()}<div class="kart dolgu">${Ben.kod ? 'Kayıtlarınız bu telefonda ve şifreli olarak ortak bütçe sunucusunda durur.' : 'Kayıtlarınız yalnızca bu telefonda durur. Uygulamayı silerseniz ya da telefon bozulursa kaybolur.'} Ayda bir yedek alıp iCloud Drive’a kaydedin.
      <p class="kucuk soluk" style="margin:10px 0 0">Son yedek: ${V.sonYedek ? tarih(V.sonYedek) : 'yok'} · ${V.hareketler.length} hareket, ${V.odemeler.length} ödeme, ${V.borclar.length} borç</p>
      <button class="dugme" data-is="yedekAl">Yedek al</button><button class="dugme ikinci" data-is="yedekYukle">Yedekten geri yükle</button><button class="dugme ikinci" data-is="excel">Excel dosyası (CSV) al</button></div>
      <input type="file" id="dosya" accept=".json,application/json" hidden>`;
  },
};
function hareketListe() {
  const q = ara.trim().toLocaleLowerCase('tr');
  const uy = (t, s) => q ? s.toLocaleLowerCase('tr').includes(q) : t.startsWith(ay);
  const l = [...V.hareketler.filter(h => uy(h.tarih, h.kategori + ' ' + (h.not || '') + ' ' + hesapAd(h.hesap))),
    ...V.transferler.filter(a => uy(a.tarih, 'aktarma ' + hesapAd(a.kaynak) + ' ' + hesapAd(a.hedef) + ' ' + (a.not || '')))];
  if (!l.length) return `<div class="kart"><div class="bos">${q ? 'Eşleşen kayıt yok.' : 'Bu ay kayıt yok. + ile gelir ya da gider ekleyin.'}</div></div>`;
  const gun = {};
  l.forEach(h => (gun[h.tarih] = gun[h.tarih] || []).push(h));
  return Object.keys(gun).sort().reverse().map(t => `<h2>${tarih(t, true)}${q ? ' ' + t.slice(0, 4) : ''}</h2>` + liste(gun[t].reverse(), h => h.kaynak ? transferSatir(h) : hareketSatir(h), '')).join('');
}
const oranlar = () => document.querySelectorAll('[data-en]').forEach(i => { i.style.width = i.dataset.en + '%'; });
function ciz() {
  $('#ekran').innerHTML = (bozuk ? '<button class="uyari" data-is="hamAl">Kayıtlar okunamadı. Eski veriler silinmedi. Ham dosyayı almak için dokunun, ya da yedekten geri yükleyin.</button>' : '') + EKRAN[sekme]();
  $('#sekmeler').innerHTML = Object.entries(SEKME).map(([k, [a, s]]) => `<button data-is="sekme" data-id="${k}" ${k === sekme ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>${a}</button>`).join('');
  $('#ekle').hidden = sekme === 'ayar';
  oranlar();
}

/* ---------- Formlar ---------- */
const P = $('#pencere');
// Odak başlıkta başlar: klavye kendiliğinden açılmaz, 'Vazgeç' çerçeveli görünmez
function pencereAc() { if (!P.open) P.showModal(); const b = P.querySelector('.bas b'); b.tabIndex = -1; b.focus(); }
const yaziTutar = k => k ? (k / 100).toFixed(2).replace('.', ',').replace(/,00$/, '') : '';
const A = {
  tutar: k => `<label>Tutar (₺)<input class="tutar" name="tutar" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${yaziTutar(k)}"></label>`,
  yazi: (ad, n, d, ph = '') => `<label>${ad}<input name="${n}" maxlength="80" autocomplete="off" placeholder="${ph}" value="${esc(d)}"></label>`,
  tarih: (ad, n, d) => `<label>${ad}<input type="date" name="${n}" value="${esc(d)}"></label>`,
  sec: (ad, n, l, d) => `<label>${ad}<select name="${n}">${l.map(([k, a]) => `<option value="${esc(k)}" ${k === d ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>`,
  tur: (l, d) => `<div class="secim" role="radiogroup" aria-label="Tür">${l.map(([k, a]) => `<label><input type="radio" name="tur" value="${k}" ${k === d ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div>`,
  onay: (ad, n, d) => `<label class="onay"><input type="checkbox" name="${n}" ${d ? 'checked' : ''}>${ad}</label>`,
};
// Tek hesap varken sorulmaz
const hesapSec = d => cokHesap() ? A.sec('Hesap', 'hesap', harcamaHesap().map(h => [h.id, h.ad]), M.hesapBul(V, d || V.sonHesap).id) : '';
function hesapYaz(h, d) { const s = d.get('hesap'); h.hesap = s || M.hesapBul(V, h.hesap).id; if (s) V.sonHesap = s; }
const TAKSIT = [['1', 'Peşin'], ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map(n => [String(n), n + ' taksit'])];
const katlar = tur => [...KAT[tur], ...V.kategoriler[tur]];
const katSec = (tur, d) => { const l = katlar(tur); if (d && !l.includes(d)) l.push(d); return A.sec('Kategori', 'kategori', [...l.map(x => [x, x]), ['__yeni', '+ Yeni kategori']], d || l[0]) + '<div id="yeniKat" hidden>' + A.yazi('Yeni kategori adı', 'yeniKat', '') + '</div>'; };
// En son çağrılır: kategori ancak öbür alanlar geçerliyse eklenir
function katAl(f, tur) {
  const k = f.get('kategori');
  if (k !== '__yeni') return k;
  const ad = zorunlu(f, 'yeniKat', 'Yeni kategorinin adını yazın.'), var_ = katlar(tur).find(x => x.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'));
  if (var_) return var_;
  V.kategoriler[tur].push(ad);
  return ad;
}
class Hata extends Error {}
const tutarAl = f => { const k = M.kurus(f.get('tutar')); if (!k) throw new Hata('Tutarı kontrol edin. Örnek: 1250 ya da 1.250,50'); return k; };
const zorunlu = (f, n, m) => { const s = String(f.get(n) || '').trim(); if (!s) throw new Hata(m); return s; };
function form(baslik, govde, kaydetF, silF, silYazi) {
  P.innerHTML = `<form novalidate><div class="bas"><b>${esc(baslik)}</b><button type="button" data-is="kapat">Vazgeç</button></div>${govde}<p class="hata" role="alert"></p><button class="dugme">Kaydet</button>${silF ? '<button type="button" class="dugme sil">Sil</button>' : ''}</form>`;
  const f = P.querySelector('form');
  f.onsubmit = e => {
    e.preventDefault();
    try { kaydetF(new FormData(f)); } catch (h) { if (!(h instanceof Hata)) throw h; f.querySelector('.hata').textContent = h.message; return; }
    P.close(); if (kaydet()) bildir('Kaydedildi');
  };
  f.onchange = e => {
    if (e.target.name === 'tur' && f.querySelector('#kat')) f.querySelector('#kat').innerHTML = katSec(e.target.value);
    if (e.target.name === 'kategori') { const y = f.querySelector('#yeniKat'); y.hidden = e.target.value !== '__yeni'; if (!y.hidden) y.querySelector('input').focus(); }
  };
  const s = f.querySelector('.sil');
  if (s) s.onclick = () => { if (confirm(silYazi)) { silF(); P.close(); if (kaydet()) bildir('Silindi'); } };
  pencereAc();
  P.scrollTop = 0;
  return f;
}
function hareketForm(h) {
  const y = !h; h = h || { tur: 'gider', tarih: ay === M.bugun().slice(0, 7) ? M.bugun() : ay + '-01' };
  const bagli = h.borcId || h.odemeId, hizli = y ? M.sik(V, M.bugun(), 5) : [];
  const f = form(y ? 'Yeni kayıt' : 'Kaydı düzenle', (hizli.length ? `<div class="etiketler hizli" role="group" aria-label="Sık girilenler">${hizli.map((x, i) => `<button type="button" data-hizli="${i}">${esc(x.not || x.kategori)}</button>`).join('')}</div>` : '') + (bagli ? `<p class="kucuk soluk">${h.borcId ? 'Borç ödemesi: tutarı değiştirirseniz borcun kalanı da değişir.' : 'Düzenli bölümünden kaydedildi.'}</p>` : A.tur([['gider', 'Gider'], ['gelir', 'Gelir']], h.tur)) +
    A.tutar(h.tutar) + `<div id="kat">${katSec(h.tur, h.kategori)}</div>` + (h.sayma ? '' : hesapSec(h.hesap)) + `<div id="taksit" hidden>${A.sec('Ödeme şekli', 'taksit', TAKSIT, String(h.taksit || 1))}</div>` + A.yazi('Not', 'not', h.not, 'İsteğe bağlı') + A.tarih('Tarih', 'tarih', h.tarih) + (y || bagli ? '' : '<button type="button" class="dugme ikinci" id="kopya">Bugüne kopyala</button>'),
  d => {
    const t = tutarAl(d), g = zorunlu(d, 'tarih', 'Tarih seçin.');
    if (h.borcId) { const b = V.borclar.find(x => x.id === h.borcId); if (b && t > M.borcKalan(V, b) + h.tutar) throw new Hata('Bu tutar borcun kalanından fazla.'); }
    const tur = bagli ? h.tur : d.get('tur');
    Object.assign(h, { tutar: t, tarih: g, tur, kategori: katAl(d, tur), not: d.get('not').trim() });
    if (!h.sayma) hesapYaz(h, d);
    const n = Number(d.get('taksit'));
    if (n > 1 && tur === 'gider' && !h.sayma && M.hesapBul(V, h.hesap).tip === 'kart') h.taksit = n; else delete h.taksit;
    if (y) { h.id = yeniId(); V.hareketler.push(h); }
    ay = g.slice(0, 7);
  }, y ? null : () => M.hareketSil(V, h.id), h.odemeId ? 'Bu kayıt silinsin mi? Yeniden bekleyenlere döner.' : 'Bu kayıt silinsin mi?');
  const taksitGoster = () => { const e = f.elements, k = e.hesap && M.hesapBul(V, e.hesap.value).tip === 'kart', g = bagli ? h.tur === 'gider' : e.tur.value === 'gider'; f.querySelector('#taksit').hidden = !(k && g); };
  f.addEventListener('change', taksitGoster); taksitGoster();
  const kop = f.querySelector('#kopya');
  if (kop) kop.onclick = () => { V.hareketler.push({ ...h, id: yeniId(), tarih: M.bugun() }); ay = M.bugun().slice(0, 7); P.close(); if (kaydet()) bildir('Bugüne kopyalandı'); };
  f.querySelectorAll('[data-hizli]').forEach(b => { b.onclick = () => {
    const x = hizli[b.dataset.hizli], e = f.elements;
    f.querySelector(`[name=tur][value=${x.tur}]`).checked = true;
    f.querySelector('#kat').innerHTML = katSec(x.tur, x.kategori);
    e.tutar.value = yaziTutar(x.tutar); e.not.value = x.not || '';
    if (e.hesap && x.hesap) e.hesap.value = M.hesapBul(V, x.hesap).id;
    taksitGoster(); e.tutar.focus(); e.tutar.select();
  }; });
  if (y && !hizli.length) f.elements.tutar.focus();
}
function odemeForm(o) {
  const y = !o; o = o || { tur: 'gider', vade: M.bugun(), tekrar: 'ay', kategori: 'Fatura' };
  const eskiTur = o.tur || 'gider';
  form(y ? 'Yeni düzenli kayıt' : 'Düzenle', (y ? A.tur([['gider', 'Ödeme'], ['gelir', 'Gelir']], eskiTur) : '') + A.yazi('Adı', 'ad', o.ad, 'Kira, elektrik, maaş…') + A.tutar(o.tutar) + (y || eskiTur === 'gider' || o.abone ? A.yazi('Abone no, tesisat no ya da IBAN (isteğe bağlı)', 'abone', o.abone, 'Ödeme yaparken kopyalarsınız') : '') + A.tarih(y ? 'İlk gün' : 'Sıradaki gün', 'vade', o.vade) +
    A.sec('Tekrar', 'tekrar', Object.entries(TEKRAR), o.tekrar) + `<label>Kaç kez kaldı (taksitse yazın, sürekliyse boş bırakın)<input name="adet" inputmode="numeric" value="${o.adet || ''}"></label>` + `<div id="kat">${katSec(eskiTur, o.kategori)}</div>`,
  d => {
    const ad = zorunlu(d, 'ad', 'Adını yazın.'), tutar = tutarAl(d), vade = zorunlu(d, 'vade', 'Günü seçin.'), s = d.get('adet').trim(), tekrar = d.get('tekrar');
    if (s && !/^[1-9]\d{0,2}$/.test(s)) throw new Hata('Kalan sayısı 1 ile 999 arasında olmalı.');
    const gun = !y && vade === o.vade && o.gun ? o.gun : Number(vade.slice(8));
    Object.assign(o, { ad, tutar, vade, gun, tekrar, adet: s && tekrar !== 'tek' ? Number(s) : null, tur: y ? d.get('tur') : eskiTur, kategori: katAl(d, y ? d.get('tur') : eskiTur), bitti: y || vade !== o.vade || s ? false : !!o.bitti });
    const no = M.numara(d.get('abone')); if (no) o.abone = no; else delete o.abone;
    if (y) { o.id = yeniId(); V.odemeler.push(o); }
  }, y ? null : () => { V.odemeler = V.odemeler.filter(x => x !== o); V.hareketler.forEach(h => { if (h.odemeId === o.id) { delete h.odemeId; delete h.vade; } }); }, 'Bu düzenli kayıt silinsin mi? Daha önce işlenenler hareketlerde kalır.');
}
function odeForm(o) {
  const g = o.tur === 'gelir';
  form(o.ad + (g ? ' geldi' : ' ödendi'), `<p class="kucuk soluk">Günü: ${tarih(o.vade)}. ${g ? 'Gelir' : 'Gider'} olarak yazılır.</p>` + (o.abone ? `<div class="kart" style="margin-bottom:12px">${kopyaDugme(o)}</div>` : '') + A.tutar(o.tutar) + hesapSec(o.hesap) + A.tarih(g ? 'Geldiği gün' : 'Ödediğiniz gün', 'tarih', M.bugun()),
    d => { const t = tutarAl(d), g = zorunlu(d, 'tarih', 'Tarih seçin.'); hesapYaz(o, d); M.ode(V, o, t, g, yeniId(), o.hesap); });
}
function borcForm(b) {
  const y = !b; b = b || { tur: 'borc' };
  form(y ? 'Yeni borç / alacak' : 'Düzenle', A.tur([['borc', 'Borcum var'], ['alacak', 'Alacağım var']], b.tur) + A.yazi('Kime / kimden', 'kisi', b.kisi, 'Kişi, banka…') + A.tutar(b.tutar) + A.tarih('Vade (isteğe bağlı)', 'vade', b.vade) + `<div class="ikili"><label>Aylık faiz %<input name="faiz" inputmode="decimal" autocomplete="off" placeholder="0" value="${b.faiz ? String(b.faiz / 100).replace('.', ',') : ''}"></label><label>Ayda en az ödeme (₺)<input name="asgari" inputmode="decimal" autocomplete="off" placeholder="0" value="${yaziTutar(b.asgari)}"></label></div>` + A.yazi('Not', 'not', b.not, 'İsteğe bağlı'),
    d => {
      const kisi = zorunlu(d, 'kisi', 'Kişi ya da kurum adını yazın.'), tutar = tutarAl(d), odenen = y ? 0 : M.borcOdenen(V, b.id), tur = d.get('tur');
      if (tutar < odenen) throw new Hata('Tutar, ödenen ' + M.tl(odenen) + ' tutarından az olamaz.');
      if (odenen && tur !== b.tur) throw new Hata('Ödemesi olan kaydın türü değiştirilemez.');
      const faiz = yuzde(d.get('faiz')), as = d.get('asgari').trim(), asgari = as ? M.kurus(as) : 0;
      if (asgari === null) throw new Hata('En az ödemeyi kontrol edin.');
      if (faiz) b.faiz = faiz; else delete b.faiz;
      if (asgari) b.asgari = asgari; else delete b.asgari;
      Object.assign(b, { kisi, tutar, tur, vade: d.get('vade') || '', not: d.get('not').trim() });
      if (y) { b.id = yeniId(); V.borclar.push(b); }
    }, y ? null : () => { V.borclar = V.borclar.filter(x => x !== b); V.hareketler.forEach(h => { if (h.borcId === b.id) delete h.borcId; }); }, 'Bu kayıt silinsin mi? Yapılan ödemeler hareketlerde kalır.');
}
function borcAc(b) {
  const l = V.hareketler.filter(h => h.borcId === b.id).sort((x, y) => x.tarih < y.tarih ? 1 : -1), k = M.borcKalan(V, b), borc = b.tur === 'borc';
  P.innerHTML = `<form><div class="bas"><b>${esc(b.kisi)}</b><button type="button" data-is="kapat">Kapat</button></div>
    <div class="kart dolgu"><div class="soluk kucuk">${borc ? 'Kalan borcum' : 'Kalan alacağım'}</div><div class="kalan">${M.tl(k)}</div><div class="kucuk soluk">Toplam ${M.tl(b.tutar)}${b.vade ? ' · Vade ' + tarih(b.vade) : ''}${b.not ? '<br>' + esc(b.not) : ''}</div></div>
    ${k ? `<button type="button" class="dugme" data-is="borcOde" data-id="${esc(b.id)}">${borc ? 'Ödeme yaptım' : 'Ödeme aldım'}</button>` : ''}<button type="button" class="dugme ikinci" data-is="borcDuzen" data-id="${esc(b.id)}">Düzenle ya da sil</button>
    <h2>Ödeme geçmişi</h2>${liste(l, h => `<button type="button" class="satir" data-is="hareketDuzen" data-id="${esc(h.id)}"><span class="orta">${tarih(h.tarih)}</span><span class="para">${M.tl(h.tutar)}</span></button>`, 'Henüz ödeme yok.')}</form>`;
  pencereAc();
  P.scrollTop = 0;
}
function borcOde(b) {
  const borc = b.tur === 'borc', k = M.borcKalan(V, b);
  form(borc ? 'Ödeme yaptım' : 'Ödeme aldım', `<p class="kucuk soluk">${esc(b.kisi)} · kalan ${M.tl(k)}</p>` + A.tutar(k) + hesapSec() + A.tarih('Tarih', 'tarih', M.bugun()) + A.onay(borc ? 'Hesabımdan düş ve gider say' : 'Hesabıma ekle ve gelir say', 'say', true),
    d => {
      const t = tutarAl(d), g = zorunlu(d, 'tarih', 'Tarih seçin.');
      if (t > k) throw new Hata('Tutar kalandan (' + M.tl(k) + ') fazla olamaz.');
      const h = { id: yeniId(), tur: borc ? 'gider' : 'gelir', tutar: t, tarih: g, kategori: borc ? 'Borç' : 'Alacak', not: b.kisi, borcId: b.id };
      if (!d.get('say')) h.sayma = true; else hesapYaz(h, d);
      V.hareketler.push(h);
    });
}

const sifirli = d => { const s = d.get('tutar').trim(); return !s || /^0+([.,]0*)?$/.test(s) ? 0 : tutarAl(d); };
function hesapForm(h) {
  const y = !h; h = h || { tip: 'para' };
  const b = y ? 0 : M.bakiye(V, h.id, M.bugun());
  const f = form(y ? 'Yeni hesap' : 'Hesabı düzenle', (y ? A.tur([['para', 'Nakit / banka'], ['kart', 'Kredi kartı'], ['birikim', 'Birikim']], 'para') : '') + A.yazi('Adı', 'ad', h.ad, 'Cüzdan, Ziraat, Bonus, Tatil…') +
    `<label><span id="tutarAd"></span><input class="tutar" name="tutar" inputmode="decimal" autocomplete="off" placeholder="0" value="${yaziTutar(Math.abs(b))}"></label>` + A.onay('', 'eksi', h.tip === 'kart' ? b > 0 : b < 0) +
    `<div id="hedef"><label>Hedef tutar (isteğe bağlı)<input name="hedef" inputmode="decimal" autocomplete="off" value="${yaziTutar(h.hedef)}"></label>${A.tarih('Hedef tarihi (isteğe bağlı)', 'hedefGun', h.hedefGun)}</div><div id="kartAyar"><div class="ikili"><label>Kesim günü (1–31)<input name="kesimGun" inputmode="numeric" autocomplete="off" value="${h.kesimGun || ''}"></label><label>Son ödeme günü<input name="sonGun" inputmode="numeric" autocomplete="off" value="${h.sonGun || ''}"></label></div><label>Aylık faiz % (borç planı için)<input name="faiz" inputmode="decimal" autocomplete="off" value="${h.faiz ? String(h.faiz / 100).replace('.', ',') : ''}"></label></div>`,
  d => {
    const ad = zorunlu(d, 'ad', 'Hesabın adını yazın.'), tip = y ? d.get('tur') : h.tip, t = sifirli(d), s = d.get('hedef').trim(), hedef = tip === 'birikim' && s ? M.kurus(s) : 0;
    if (hedef === null) throw new Hata('Hedef tutarı kontrol edin.');
    const gunAl = n => { const s = d.get(n).trim(); if (!s) return 0; if (!/^([1-9]|[12]\d|3[01])$/.test(s)) throw new Hata('Gün 1 ile 31 arasında olmalı.'); return Number(s); };
    const kartAyar = tip === 'kart' ? { kesimGun: gunAl('kesimGun'), sonGun: gunAl('sonGun'), faiz: yuzde(d.get('faiz')) } : {};
    if (kartAyar.sonGun && !kartAyar.kesimGun) throw new Hata('Kesim gününü de yazın.');
    for (const k in kartAyar) if (kartAyar[k]) h[k] = kartAyar[k]; else delete h[k];
    // Yazılan tutar bugünkü bakiyedir; aradaki fark başlangıca yansır, hareketler değişmez
    const simdi = tip === 'kart' ? (d.get('eksi') ? t : -t) : (d.get('eksi') ? -t : t);
    h.ad = ad; h.tip = tip; h.baslangic = (h.baslangic || 0) + simdi - b;
    if (hedef) h.hedef = hedef; else delete h.hedef;
    if (hedef && d.get('hedefGun')) h.hedefGun = d.get('hedefGun'); else delete h.hedefGun;
    if (y) { h.id = yeniId(); V.hesaplar.push(h); }
  }, y || M.hesapKullaniliyor(V, h.id) || (h.tip === 'para' && V.hesaplar.filter(x => x.tip === 'para').length < 2) ? null : () => { V.hesaplar = V.hesaplar.filter(x => x !== h); }, 'Bu hesap silinsin mi?');
  const goster = tip => {
    f.querySelector('#tutarAd').textContent = tip === 'kart' ? 'Şu anki kart borcu (₺)' : 'Şu anki tutar (₺)';
    f.querySelector('.onay').lastChild.textContent = tip === 'kart' ? 'Borç değil, kartta fazla param var' : 'Hesap ekside';
    f.querySelector('.onay').hidden = tip === 'birikim'; if (tip === 'birikim') f.elements.eksi.checked = false;
    f.querySelector('#hedef').hidden = tip !== 'birikim';
    f.querySelector('#kartAyar').hidden = tip !== 'kart';
  };
  goster(h.tip);
  f.addEventListener('change', e => { if (e.target.name === 'tur') goster(e.target.value); });
}
function hesapAc(h) {
  const b = M.bakiye(V, h.id, M.bugun()), ana = M.hesapBul(V, null).id, kay = h.id === ana ? '' : ana;
  const l = [...V.hareketler.filter(x => !x.sayma && M.hesapBul(V, x.hesap).id === h.id), ...V.transferler.filter(a => a.kaynak === h.id || a.hedef === h.id)].sort((x, y) => x.tarih < y.tarih ? 1 : -1).slice(0, 50);
  const dg = (yazi, id, ikinci) => `<button type="button" class="dugme ${ikinci ? 'ikinci' : ''}" data-is="aktar" data-id="${esc(id)}">${yazi}</button>`;
  P.innerHTML = `<form><div class="bas"><b>${esc(h.ad)}</b><button type="button" data-is="kapat">Kapat</button></div>
    <div class="kart dolgu"><div class="soluk kucuk">${h.tip === 'kart' ? (b > 0 ? 'Kartta fazla para' : 'Kart borcu') : 'Şu anki tutar'}</div><div class="kalan ${b < 0 ? 'gider' : ''}" style="margin:0">${M.tl(h.tip === 'kart' ? Math.abs(b) : b)}</div></div>
    ${h.tip === 'kart' && b < 0 ? dg('Kart borcunu öde', ana + '>' + h.id) : ''}${h.tip === 'birikim' ? dg('Para ekle', ana + '>' + h.id) + (b > 0 ? dg('Para çek', h.id + '>' + ana, true) : '') : ''}${h.tip === 'para' && V.hesaplar.length > 1 ? dg('Buradan para aktar', h.id + '>' + kay) : ''}
    <button type="button" class="dugme ikinci" data-is="hesapDuzen" data-id="${esc(h.id)}">Düzenle ya da tutarı düzelt</button>
    ${h.tip === 'kart' ? ekstreYaz(h) : ''}<h2>Son hareketler</h2>${liste(l, x => x.kaynak ? transferSatir(x, h.id) : `<button type="button" class="satir" data-is="hareketDuzen" data-id="${esc(x.id)}"><span class="orta"><span class="ad" style="display:block">${esc(x.not || x.kategori)}</span><span class="kucuk soluk">${tarih(x.tarih)}</span></span><span class="para ${x.tur}">${x.tur === 'gelir' ? '+' : '−'}${M.tl(x.tutar)}</span></button>`, 'Henüz hareket yok.')}</form>`;
  pencereAc();
  P.scrollTop = 0;
}
function transferForm(a, kaynak, hedef) {
  const y = !a, l = V.hesaplar.map(h => [h.id, h.ad]);
  if (a && (a.kaynak === 'varlik' || a.hedef === 'varlik')) l.push(['varlik', 'Altın ve döviz']);
  a = a || { tarih: M.bugun(), kaynak: kaynak || l[0][0] };
  if (y) { a.hedef = hedef || l.find(x => x[0] !== a.kaynak)[0]; const h = M.hesapBul(V, a.hedef); if (h.tip === 'kart') { const e = kartEkstre(h); a.tutar = (e && e.borc) || Math.max(0, -M.bakiye(V, h.id, M.bugun())); } }
  form(y ? 'Para aktar' : 'Aktarmayı düzenle', '<p class="kucuk soluk">Gelir ya da gider sayılmaz, para yalnız yer değiştirir.</p>' + A.tutar(a.tutar) + A.sec('Nereden', 'kaynak', l, a.kaynak) + A.sec('Nereye', 'hedef', l, a.hedef) + A.tarih('Tarih', 'tarih', a.tarih) + A.yazi('Not', 'not', a.not, 'İsteğe bağlı'),
  d => {
    const tutar = tutarAl(d), t = zorunlu(d, 'tarih', 'Tarih seçin.'), k = d.get('kaynak'), h = d.get('hedef');
    if (k === h) throw new Hata('İki farklı hesap seçin.');
    Object.assign(a, { tutar, tarih: t, kaynak: k, hedef: h, not: d.get('not').trim() });
    if (y) { a.id = yeniId(); V.transferler.push(a); }
  }, y ? null : () => { V.transferler = V.transferler.filter(x => x !== a); }, 'Bu aktarma silinsin mi?');
}
function katAc(k) {
  const donem = yilMi ? ay.slice(0, 4) : ay, l = V.hareketler.filter(h => !h.sayma && h.tur === 'gider' && h.kategori === k && (haftaMi ? h.tarih >= hafta && h.tarih <= M.gunEkle(hafta, 6) : h.tarih.startsWith(donem))).sort((x, y) => x.tarih < y.tarih ? 1 : -1);
  P.innerHTML = `<form><div class="bas"><b>${esc(k)}</b><button type="button" data-is="kapat">Kapat</button></div>${liste(l, h => `<button type="button" class="satir" data-is="hareketDuzen" data-id="${esc(h.id)}"><span class="orta"><span class="ad" style="display:block">${esc(h.not || h.kategori)}</span><span class="kucuk soluk">${tarih(h.tarih)}</span></span><span class="para">${M.tl(h.tutar)}</span></button>`, 'Bu dönemde harcama yok.')}</form>`;
  pencereAc();
  P.scrollTop = 0;
}
function butceForm(alan, ad) {
  const l = [...new Set([...katlar('gider'), ...Object.keys(V[alan])])];
  form(ad + ' harcama sınırları', '<p class="kucuk soluk">Sınır istemediğiniz kategoriyi boş bırakın. Yaklaşınca ve aşınca Özet’te görünür.</p>' +
    l.map((k, i) => `<label>${esc(k)}<input name="b${i}" inputmode="decimal" autocomplete="off" placeholder="Sınır yok" value="${yaziTutar(V[alan][k])}"></label>`).join(''),
  d => {
    const y = {};
    l.forEach((k, i) => { const s = d.get('b' + i).trim(); if (!s) return; const n = M.kurus(s); if (!n) throw new Hata(k + ' sınırını kontrol edin.'); y[k] = n; });
    V[alan] = y;
  });
}

/* ---------- Dosyalar ---------- */
async function dosyaVer(ad, tur, icerik) {
  const d = new File([icerik], ad, { type: tur });
  if (navigator.canShare && navigator.canShare({ files: [d] }) && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ files: [d] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'), u = URL.createObjectURL(d);
  a.href = u; a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  return true;
}
async function yedekYukle(dosya) {
  let v;
  try { v = JSON.parse(await dosya.text()); } catch (e) { /* aşağıda */ }
  if (!M.dogrula(v)) return alert('Bu dosya geçerli bir Para Takip yedeği değil. Kayıtlarınız değişmedi.');
  if (!confirm(`Yedekte ${v.hareketler.length} hareket, ${v.odemeler.length} ödeme, ${v.borclar.length} borç var. Şu anki kayıtların YERİNE geçecek${Ben.kod ? ', eşinizin telefonunda da' : ''}. Devam edilsin mi?`)) return;
  bozuk = false; V = M.tamamla(v); if (kaydet()) bildir('Yedek yüklendi');
}

/* ---------- Olaylar ---------- */
const bul = (l, id) => V[l].find(x => x.id === id);
const IS = {
  sekme: id => { sekme = id; ara = ''; ciz(); scrollTo(0, 0); },
  ay: id => { if (haftaMi && sekme === 'ozet') { hafta = M.gunEkle(hafta, Number(id)); return ciz(); } const [y, a] = ay.split('-').map(Number); ay = M.bugun(new Date(y, a - 1 + Number(id), 1)).slice(0, 7); ciz(); },
  kapat: () => P.close(),
  donem: id => { yilMi = id === 'yil'; haftaMi = id === 'hafta'; ciz(); },
  katAc: id => katAc(id),
  hesapAc: id => hesapAc(bul('hesaplar', id)),
  hesapDuzen: id => hesapForm(bul('hesaplar', id)),
  aktar: id => { const [k, h] = (id || '').split('>'); transferForm(null, k, h); },
  transferDuzen: id => transferForm(bul('transferler', id)),
  butce: () => butceForm('butce', 'Aylık'),
  butceHafta: () => butceForm('butceHafta', 'Haftalık'),
  haftayaGit: () => { haftaMi = true; yilMi = false; hafta = M.haftaBasi(M.bugun()); ciz(); scrollTo(0, 0); },
  gunluk: () => gunlukAc(),
  kopyala: async (id, d) => {
    const o = bul('odemeler', id);
    try { await navigator.clipboard.writeText(o.abone); } catch (e) { return prompt('Numarayı buradan kopyalayın:', o.abone); }
    const y = d.querySelector('.yap'); y.textContent = 'Kopyalandı'; setTimeout(() => { y.textContent = 'Kopyala'; }, 2000);
    bildir(o.ad + ' numarası kopyalandı');
  },
  katSil: id => { const [t, i] = id.split(':'); if (confirm(`“${V.kategoriler[t][i]}” listeden silinsin mi? Eski kayıtlar değişmez.`)) { V.kategoriler[t].splice(Number(i), 1); if (kaydet()) bildir('Silindi'); } },
  hareketDuzen: id => hareketForm(bul('hareketler', id)),
  odemeDuzen: id => odemeForm(bul('odemeler', id)),
  odemeOde: id => odeForm(bul('odemeler', id)),
  borcAc: id => borcAc(bul('borclar', id)),
  borcOde: id => borcOde(bul('borclar', id)),
  borcDuzen: id => borcForm(bul('borclar', id)),
  takvim: () => dosyaVer('odemeler.ics', 'text/calendar', M.ics(V)),
  excel: () => dosyaVer('para-takip-' + M.bugun() + '.csv', 'text/csv', M.csv(V)),
  hamAl: () => dosyaVer('para-takip-ham.json', 'application/json', localStorage.getItem(ANAHTAR) || ''),
  yedekYukle: () => $('#dosya').click(),
  yedekAl: async () => {
    const t = M.bugun();
    if (await dosyaVer('para-takip-yedek-' + t + '.json', 'application/json', JSON.stringify({ ...V, sonYedek: t }))) { V.sonYedek = t; if (kaydet()) bildir('Yedek hazır'); }
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-is]'); if (b) IS[b.dataset.is](b.dataset.id, b); });
document.addEventListener('input', e => { if (e.target.id === 'ara') { ara = e.target.value; $('#liste').innerHTML = hareketListe(); } });
document.addEventListener('change', e => { if (e.target.id === 'dosya' && e.target.files[0]) { yedekYukle(e.target.files[0]); e.target.value = ''; } });
$('#ekle').onclick = () => ({ odeme: odemeForm, borc: borcForm, hesap: hesapForm }[sekme] || hareketForm)();
P.addEventListener('click', e => { if (e.target === P) P.close(); });
// Başka sekmede değişirse ya da uygulama ertesi gün öne gelirse ekran tazelenir
addEventListener('storage', () => { V = oku(); if (!P.open) ciz(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !P.open) ciz(); });
