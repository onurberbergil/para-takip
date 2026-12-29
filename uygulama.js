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
  ayar: ['Ayarlar', '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'],
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const tarih = (t, uzun) => { const [y, a, g] = t.split('-').map(Number); return new Date(y, a - 1, g).toLocaleDateString('tr-TR', uzun ? { day: 'numeric', month: 'long', weekday: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }); };

let V = M.bos(), bozuk = false, sekme = 'ozet', ay = M.bugun().slice(0, 7), ara = '';
function oku() {
  let ham = null;
  try {
    ham = localStorage.getItem(ANAHTAR);
    if (!ham) return M.bos();
    const v = JSON.parse(ham);
    if (M.dogrula(v)) return M.tamamla(v);
  } catch (e) { /* aşağıda */ }
  bozuk = !!ham;            // okunamayan veri ezilmez, kullanıcıya söylenir
  return M.bos();
}
V = oku();
function kaydet() {
  if (bozuk) { bildir('Kayıtlar okunamadı, yeni kayıt yapılmıyor'); V = M.bos(); ciz(); return false; }
  try { localStorage.setItem(ANAHTAR, JSON.stringify(V)); } catch (e) {
    V = oku(); ciz(); alert('Kaydedilemedi! Safari’de özel sekme açık olabilir ya da telefonda yer kalmamış.'); return false;
  }
  ciz(); return true;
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
    <div class="sag"><div class="para">${o.tur === 'gelir' ? '+' : ''}${M.tl(o.tutar)}</div></div>${o.bitti ? '' : `<button class="mini" data-is="odemeOde" data-id="${esc(o.id)}">${o.tur === 'gelir' ? 'Geldi' : 'Öde'}</button>`}</div>`;
}
function hareketSatir(h) {
  const g = h.tur === 'gelir';
  return `<button class="satir" data-is="hareketDuzen" data-id="${esc(h.id)}"><div class="orta"><div class="ad">${esc(h.not || h.kategori)}</div>
    <div class="kucuk soluk">${[h.not ? esc(h.kategori) : '', h.sayma ? 'toplama katılmaz' : ''].filter(Boolean).join(' · ')}</div></div><div class="para ${g ? 'gelir' : 'gider'}">${g ? '+' : '−'}${M.tl(h.tutar)}</div></button>`;
}
const liste = (l, f, bos) => `<div class="kart">${l.length ? l.map(f).join('') : `<div class="bos">${bos}</div>`}</div>`;
const aySec = () => { const [y, a] = ay.split('-').map(Number); return `<div class="ay"><button data-is="ay" data-id="-1" aria-label="Önceki ay">‹</button><strong>${new Date(y, a - 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</strong><button data-is="ay" data-id="1" aria-label="Sonraki ay">›</button></div>`; };
const acikOdeme = tur => V.odemeler.filter(o => !o.bitti && (!tur || (o.tur || 'gider') === tur)).sort((a, b) => a.vade < b.vade ? -1 : 1);

const EKRAN = {
  ozet() {
    const o = M.ayOzet(V, ay), b = M.borcToplam(V), y = acikOdeme().filter(x => M.gunFark(M.bugun(), x.vade) <= 14);
    const say = V.hareketler.length + V.borclar.length + V.odemeler.length;
    const eski = say >= 5 && (!V.sonYedek || M.gunFark(V.sonYedek, M.bugun()) >= 30);
    const buAy = ay === M.bugun().slice(0, 7), son = M.aySonu(ay), bG = M.bekleyen(V, 'gelir', son), bO = M.bekleyen(V, 'gider', son), el = M.eldeki(V, M.bugun());
    const kisa = k => (k < 0 ? '−' : '') + Math.round(Math.abs(k) / 100).toLocaleString('tr-TR');
    const aylar = M.sonAylar(V, ay, 6).filter((x, i) => !i || x.gelir || x.gider);
    // Sınır konan ama bu ay harcanmayan kategoriler de görünür
    const kat = [...o.kategoriler, ...Object.keys(V.butce).filter(k => !o.kategoriler.some(x => x[0] === k)).map(k => [k, 0])], enCok = kat.length ? Math.max(1, kat[0][1]) : 1;
    return aySec() + (eski ? `<button class="uyari" data-is="sekme" data-id="ayar">${V.sonYedek ? 'Son yedeğin üzerinden 30 gün geçti.' : 'Henüz yedek almadınız.'} Yedeklemek için dokunun.</button>` : '') +
      `<div class="kart dolgu"><div class="soluk kucuk">Bu ay kalan</div><div class="kalan ${o.kalan < 0 ? 'gider' : ''}">${M.tl(o.kalan)}</div>
      <div class="ikili"><div><div class="soluk kucuk">Gelir</div><div class="para gelir">${M.tl(o.gelir)}</div></div><div><div class="soluk kucuk">Gider</div><div class="para gider">${M.tl(o.gider)}</div></div></div>
      ${buAy && (bG || bO) ? `<div class="tahmin"><div><div>Ay sonu tahmini</div><div class="kucuk soluk">Beklenen gelir ${M.tl(bG)}, ödeme ${M.tl(bO)}</div></div><div class="para ${o.kalan + bG - bO < 0 ? 'gider' : ''}">${M.tl(o.kalan + bG - bO)}</div></div>` : ''}</div>
      <button class="kart dolgu" style="display:flex;justify-content:space-between;width:100%;margin-top:12px;gap:10px" data-is="baslangic"><span>Elimdeki para</span><span class="para ${el < 0 ? 'gider' : ''}">${M.tl(el)}</span></button>
      <div class="ikili" style="margin-top:12px"><button class="kart dolgu" style="text-align:left" data-is="sekme" data-id="borc"><div class="soluk kucuk">Borcum</div><div class="para gider">${M.tl(b.borc)}</div></button>
      <button class="kart dolgu" style="text-align:left" data-is="sekme" data-id="borc"><div class="soluk kucuk">Alacağım</div><div class="para gelir">${M.tl(b.alacak)}</div></button></div>
      <h2>Yaklaşanlar (14 gün)</h2>` + liste(y, odemeSatir, 'Yaklaşan ödeme yok.') +
      (kat.length ? `<h2>Giderler nereye gitti</h2><div class="kart">` + kat.map(([k, t]) => { const s = V.butce[k]; return `<div class="satir"><div class="orta"><div style="display:flex;justify-content:space-between;gap:10px"><span class="ad">${esc(k)}</span><span class="para">${M.tl(t)}</span></div>
      <div class="oran"><i ${s && t > s ? 'class="asti"' : ''} data-en="${Math.min(100, t / (s || enCok) * 100).toFixed(1)}"></i></div>
      ${s ? `<div class="kucuk ${t > s ? 'gec' : t >= s * .8 ? 'yakin' : 'soluk'}">${t > s ? `Sınırı ${M.tl(t - s)} aştı` : `${M.tl(s - t)} kaldı`} (sınır ${M.tl(s)})</div>` : ''}</div></div>`; }).join('') + '</div>' : '') +
      (aylar.length > 1 ? `<h2>Son aylar (₺)</h2><div class="kart"><table><thead><tr><th scope="col">Ay</th><th scope="col">Gelir</th><th scope="col">Gider</th><th scope="col">Kalan</th></tr></thead><tbody>` + aylar.map(x => { const [y, a] = x.ay.split('-').map(Number);
        return `<tr><td>${new Date(y, a - 1).toLocaleDateString('tr-TR', { month: 'short', year: '2-digit' })}</td><td class="gelir">${kisa(x.gelir)}</td><td class="gider">${kisa(x.gider)}</td><td class="${x.kalan < 0 ? 'gider' : ''}">${kisa(x.kalan)}</td></tr>`; }).join('') + '</tbody></table></div>' : '');
  },
  hareket() {
    return aySec() + `<input class="ara" type="search" id="ara" placeholder="Bu ayda ara" aria-label="Bu ayda ara" value="${esc(ara)}"><div id="liste">${hareketListe()}</div>`;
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
    return `<h1>Borçlar</h1><h2>Borcum: ${M.tl(t.borc)}</h2>${liste(g('borc'), s, 'Kayıtlı borcunuz yok.')}<h2>Alacağım: ${M.tl(t.alacak)}</h2>${liste(g('alacak'), s, 'Kayıtlı alacağınız yok.')}`;
  },
  ayar() {
    const kendi = ['gider', 'gelir'].flatMap(t => V.kategoriler[t].map((k, i) => [t, k, i]));
    return `<h1>Ayarlar</h1><div class="kart"><button class="satir" data-is="baslangic"><span class="orta">Başlangıç param</span><span class="para">${M.tl(V.baslangic)}</span></button>
      <button class="satir" data-is="butce"><span class="orta">Aylık harcama sınırları</span><span class="soluk">${Object.keys(V.butce).length || 'Yok'}</span></button></div>
      <h2>Kendi kategorilerim</h2><div class="kart dolgu"><span class="soluk">Kayıt eklerken kategori listesinin sonundaki “Yeni kategori” ile eklenir.${kendi.length ? ' Silmek için dokunun.' : ''}</span>
      ${kendi.length ? '<div class="etiketler">' + kendi.map(([t, k, i]) => `<button data-is="katSil" data-id="${t}:${i}">${esc(k)} ×</button>`).join('') + '</div>' : ''}</div><h2>Yedek</h2><div class="kart dolgu">Kayıtlarınız yalnızca bu telefonda durur, internete gönderilmez. Uygulamayı silerseniz ya da telefon bozulursa kaybolur. Ayda bir yedek alıp iCloud Drive’a kaydedin.
      <p class="kucuk soluk" style="margin:10px 0 0">Son yedek: ${V.sonYedek ? tarih(V.sonYedek) : 'yok'} · ${V.hareketler.length} hareket, ${V.odemeler.length} ödeme, ${V.borclar.length} borç</p>
      <button class="dugme" data-is="yedekAl">Yedek al</button><button class="dugme ikinci" data-is="yedekYukle">Yedekten geri yükle</button><button class="dugme ikinci" data-is="excel">Excel dosyası (CSV) al</button></div>
      <input type="file" id="dosya" accept=".json,application/json" hidden>`;
  },
};
function hareketListe() {
  const q = ara.trim().toLocaleLowerCase('tr');
  const l = V.hareketler.filter(h => h.tarih.startsWith(ay) && (!q || (h.kategori + ' ' + (h.not || '')).toLocaleLowerCase('tr').includes(q)));
  if (!l.length) return `<div class="kart"><div class="bos">${q ? 'Eşleşen kayıt yok.' : 'Bu ay kayıt yok. + ile gelir ya da gider ekleyin.'}</div></div>`;
  const gun = {};
  l.forEach(h => (gun[h.tarih] = gun[h.tarih] || []).push(h));
  return Object.keys(gun).sort().reverse().map(t => `<h2>${tarih(t, true)}</h2>` + liste(gun[t].reverse(), hareketSatir, '')).join('');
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
const yaziTutar = k => k ? (k / 100).toFixed(2).replace('.', ',').replace(/,00$/, '') : '';
const A = {
  tutar: k => `<label>Tutar (₺)<input class="tutar" name="tutar" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${yaziTutar(k)}"></label>`,
  yazi: (ad, n, d, ph = '') => `<label>${ad}<input name="${n}" maxlength="80" autocomplete="off" placeholder="${ph}" value="${esc(d)}"></label>`,
  tarih: (ad, n, d) => `<label>${ad}<input type="date" name="${n}" value="${esc(d)}"></label>`,
  sec: (ad, n, l, d) => `<label>${ad}<select name="${n}">${l.map(([k, a]) => `<option value="${esc(k)}" ${k === d ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>`,
  tur: (l, d) => `<div class="secim" role="radiogroup" aria-label="Tür">${l.map(([k, a]) => `<label><input type="radio" name="tur" value="${k}" ${k === d ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div>`,
  onay: (ad, n, d) => `<label class="onay"><input type="checkbox" name="${n}" ${d ? 'checked' : ''}>${ad}</label>`,
};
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
  if (!P.open) P.showModal();
  P.scrollTop = 0;
  return f;
}
function hareketForm(h) {
  const y = !h; h = h || { tur: 'gider', tarih: ay === M.bugun().slice(0, 7) ? M.bugun() : ay + '-01' };
  const bagli = h.borcId || h.odemeId;
  const f = form(y ? 'Yeni kayıt' : 'Kaydı düzenle', (bagli ? `<p class="kucuk soluk">${h.borcId ? 'Borç ödemesi: tutarı değiştirirseniz borcun kalanı da değişir.' : 'Düzenli bölümünden kaydedildi.'}</p>` : A.tur([['gider', 'Gider'], ['gelir', 'Gelir']], h.tur)) +
    A.tutar(h.tutar) + `<div id="kat">${katSec(h.tur, h.kategori)}</div>` + A.yazi('Not', 'not', h.not, 'İsteğe bağlı') + A.tarih('Tarih', 'tarih', h.tarih),
  d => {
    const t = tutarAl(d), g = zorunlu(d, 'tarih', 'Tarih seçin.');
    if (h.borcId) { const b = V.borclar.find(x => x.id === h.borcId); if (b && t > M.borcKalan(V, b) + h.tutar) throw new Hata('Bu tutar borcun kalanından fazla.'); }
    const tur = bagli ? h.tur : d.get('tur');
    Object.assign(h, { tutar: t, tarih: g, tur, kategori: katAl(d, tur), not: d.get('not').trim() });
    if (y) { h.id = yeniId(); V.hareketler.push(h); }
    ay = g.slice(0, 7);
  }, y ? null : () => M.hareketSil(V, h.id), h.odemeId ? 'Bu kayıt silinsin mi? Yeniden bekleyenlere döner.' : 'Bu kayıt silinsin mi?');
  if (y) f.elements.tutar.focus();
}
function odemeForm(o) {
  const y = !o; o = o || { tur: 'gider', vade: M.bugun(), tekrar: 'ay', kategori: 'Fatura' };
  const eskiTur = o.tur || 'gider';
  form(y ? 'Yeni düzenli kayıt' : 'Düzenle', (y ? A.tur([['gider', 'Ödeme'], ['gelir', 'Gelir']], eskiTur) : '') + A.yazi('Adı', 'ad', o.ad, 'Kira, elektrik, maaş…') + A.tutar(o.tutar) + A.tarih(y ? 'İlk gün' : 'Sıradaki gün', 'vade', o.vade) +
    A.sec('Tekrar', 'tekrar', Object.entries(TEKRAR), o.tekrar) + `<label>Kaç kez kaldı (taksitse yazın, sürekliyse boş bırakın)<input name="adet" inputmode="numeric" value="${o.adet || ''}"></label>` + `<div id="kat">${katSec(eskiTur, o.kategori)}</div>`,
  d => {
    const ad = zorunlu(d, 'ad', 'Adını yazın.'), tutar = tutarAl(d), vade = zorunlu(d, 'vade', 'Günü seçin.'), s = d.get('adet').trim(), tekrar = d.get('tekrar');
    if (s && !/^[1-9]\d{0,2}$/.test(s)) throw new Hata('Kalan sayısı 1 ile 999 arasında olmalı.');
    const gun = !y && vade === o.vade && o.gun ? o.gun : Number(vade.slice(8));
    Object.assign(o, { ad, tutar, vade, gun, tekrar, adet: s && tekrar !== 'tek' ? Number(s) : null, tur: y ? d.get('tur') : eskiTur, kategori: katAl(d, y ? d.get('tur') : eskiTur), bitti: y || vade !== o.vade || s ? false : !!o.bitti });
    if (y) { o.id = yeniId(); V.odemeler.push(o); }
  }, y ? null : () => { V.odemeler = V.odemeler.filter(x => x !== o); V.hareketler.forEach(h => { if (h.odemeId === o.id) { delete h.odemeId; delete h.vade; } }); }, 'Bu düzenli kayıt silinsin mi? Daha önce işlenenler hareketlerde kalır.');
}
function odeForm(o) {
  const g = o.tur === 'gelir';
  form(o.ad + (g ? ' geldi' : ' ödendi'), `<p class="kucuk soluk">Günü: ${tarih(o.vade)}. ${g ? 'Gelir' : 'Gider'} olarak yazılır.</p>` + A.tutar(o.tutar) + A.tarih(g ? 'Geldiği gün' : 'Ödediğiniz gün', 'tarih', M.bugun()),
    d => { const t = tutarAl(d), g = zorunlu(d, 'tarih', 'Tarih seçin.'); M.ode(V, o, t, g, yeniId()); });
}
function borcForm(b) {
  const y = !b; b = b || { tur: 'borc' };
  form(y ? 'Yeni borç / alacak' : 'Düzenle', A.tur([['borc', 'Borcum var'], ['alacak', 'Alacağım var']], b.tur) + A.yazi('Kime / kimden', 'kisi', b.kisi, 'Kişi, banka…') + A.tutar(b.tutar) + A.tarih('Vade (isteğe bağlı)', 'vade', b.vade) + A.yazi('Not', 'not', b.not, 'İsteğe bağlı'),
    d => {
      const kisi = zorunlu(d, 'kisi', 'Kişi ya da kurum adını yazın.'), tutar = tutarAl(d), odenen = y ? 0 : M.borcOdenen(V, b.id), tur = d.get('tur');
      if (tutar < odenen) throw new Hata('Tutar, ödenen ' + M.tl(odenen) + ' tutarından az olamaz.');
      if (odenen && tur !== b.tur) throw new Hata('Ödemesi olan kaydın türü değiştirilemez.');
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
  if (!P.open) P.showModal();
  P.scrollTop = 0;
}
function borcOde(b) {
  const borc = b.tur === 'borc', k = M.borcKalan(V, b);
  form(borc ? 'Ödeme yaptım' : 'Ödeme aldım', `<p class="kucuk soluk">${esc(b.kisi)} · kalan ${M.tl(k)}</p>` + A.tutar(k) + A.tarih('Tarih', 'tarih', M.bugun()) + A.onay((borc ? 'Gider' : 'Gelir') + ' toplamına da ekle', 'say', true),
    d => {
      const t = tutarAl(d), g = zorunlu(d, 'tarih', 'Tarih seçin.');
      if (t > k) throw new Hata('Tutar kalandan (' + M.tl(k) + ') fazla olamaz.');
      const h = { id: yeniId(), tur: borc ? 'gider' : 'gelir', tutar: t, tarih: g, kategori: borc ? 'Borç' : 'Alacak', not: b.kisi, borcId: b.id };
      if (!d.get('say')) h.sayma = true;
      V.hareketler.push(h);
    });
}

function baslangicForm() {
  form('Elimdeki para', `<p class="kucuk soluk">Uygulamaya başlarken nakit ve bankadaki toplam paranızı yazın. Sonraki gelir ve giderler buna eklenip çıkarılır.</p><label>Başlangıç parası (₺)<input class="tutar" name="tutar" inputmode="decimal" autocomplete="off" placeholder="0" value="${yaziTutar(Math.abs(V.baslangic))}"></label>` +
    A.onay('Eksideydim (kredili hesap)', 'eksi', V.baslangic < 0),
  d => { const s = d.get('tutar').trim(), k = !s || /^0+([.,]0*)?$/.test(s) ? 0 : tutarAl(d); V.baslangic = d.get('eksi') && k ? -k : k; });
}
function butceForm() {
  const l = [...new Set([...katlar('gider'), ...Object.keys(V.butce)])];
  form('Aylık harcama sınırları', '<p class="kucuk soluk">Sınır istemediğiniz kategoriyi boş bırakın. Yaklaşınca ve aşınca Özet’te görünür.</p>' +
    l.map((k, i) => `<label>${esc(k)}<input name="b${i}" inputmode="decimal" autocomplete="off" placeholder="Sınır yok" value="${yaziTutar(V.butce[k])}"></label>`).join(''),
  d => {
    const y = {};
    l.forEach((k, i) => { const s = d.get('b' + i).trim(); if (!s) return; const n = M.kurus(s); if (!n) throw new Hata(k + ' sınırını kontrol edin.'); y[k] = n; });
    V.butce = y;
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
  if (!confirm(`Yedekte ${v.hareketler.length} hareket, ${v.odemeler.length} ödeme, ${v.borclar.length} borç var. Şu anki kayıtların YERİNE geçecek. Devam edilsin mi?`)) return;
  bozuk = false; V = M.tamamla(v); if (kaydet()) bildir('Yedek yüklendi');
}

/* ---------- Olaylar ---------- */
const bul = (l, id) => V[l].find(x => x.id === id);
const IS = {
  sekme: id => { sekme = id; ara = ''; ciz(); scrollTo(0, 0); },
  ay: id => { const [y, a] = ay.split('-').map(Number); ay = M.bugun(new Date(y, a - 1 + Number(id), 1)).slice(0, 7); ciz(); },
  kapat: () => P.close(),
  baslangic: () => baslangicForm(),
  butce: () => butceForm(),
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
document.addEventListener('click', e => { const b = e.target.closest('[data-is]'); if (b) IS[b.dataset.is](b.dataset.id); });
document.addEventListener('input', e => { if (e.target.id === 'ara') { ara = e.target.value; $('#liste').innerHTML = hareketListe(); } });
document.addEventListener('change', e => { if (e.target.id === 'dosya' && e.target.files[0]) { yedekYukle(e.target.files[0]); e.target.value = ''; } });
$('#ekle').onclick = () => ({ odeme: odemeForm, borc: borcForm }[sekme] || hareketForm)();
P.addEventListener('click', e => { if (e.target === P) P.close(); });
// Başka sekmede değişirse ya da uygulama ertesi gün öne gelirse ekran tazelenir
addEventListener('storage', () => { V = oku(); if (!P.open) ciz(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !P.open) ciz(); });
ciz();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
