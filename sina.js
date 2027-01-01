const M = require('./mantik.js'), a = require('assert');
for (const [s, k] of [['1.250,50', 125050], ['1250,5', 125050], ['1250.50', 125050], ['1.250', 125000], ['1.250.000', 125000000], ['12.5', 1250], ['0', null], ['abc', null], ['-5', null], ['1,234', null], [' 99 TL', 9900], ['', null], ['.', null]]) a.strictEqual(M.kurus(s), k, s);
a.strictEqual(M.sonraki('2027-01-31', 'ay', 31), '2027-02-28');
a.strictEqual(M.sonraki('2027-02-28', 'ay', 31), '2027-03-31');
a.strictEqual(M.sonraki('2026-12-15', 'ay', 15), '2027-01-15');
a.strictEqual(M.sonraki('2026-12-29', 'hafta'), '2027-01-05');
a.strictEqual(M.sonraki('2028-02-29', 'yil', 29), '2029-02-28');
a.strictEqual(M.gunFark('2026-12-29', '2027-01-01'), 3);
const v = M.bos();
v.hareketler.push({ id: 'g', tur: 'gelir', tutar: 500000, tarih: '2026-12-01', kategori: 'Maaş' });
const o = { id: 'o', ad: 'Kira', tutar: 100000, vade: '2026-12-31', gun: 31, tekrar: 'ay', kategori: 'Ev', adet: 2 };
v.odemeler.push(o);
M.ode(v, o, 100000, '2026-12-29', 'h1'); a.deepStrictEqual([o.vade, o.adet, !!o.bitti], ['2027-01-31', 1, false]);
M.ode(v, o, 110000, '2026-12-30', 'h2'); a.deepStrictEqual([o.vade, o.adet, o.bitti], ['2027-01-31', 0, true]);
M.hareketSil(v, 'h1'); a.strictEqual(o.bitti, true);            // eskisi silinince son ödeme bozulmaz
M.hareketSil(v, 'h2'); a.deepStrictEqual([o.vade, o.adet, o.bitti], ['2027-01-31', 1, false]);
v.borclar.push({ id: 'b', tur: 'borc', kisi: 'Ali', tutar: 30000, vade: '2027-01-05' });
v.hareketler.push({ id: 'p', tur: 'gider', tutar: 10000, tarih: '2026-12-10', kategori: 'Borç', borcId: 'b' });
v.hareketler.push({ id: 'p2', tur: 'gider', tutar: 5000, tarih: '2026-12-11', kategori: 'Borç', borcId: 'b', sayma: true });
a.deepStrictEqual(M.borcToplam(v), { borc: 15000, alacak: 0 });
const z = M.ayOzet(v, '2026-12'); a.deepStrictEqual([z.gelir, z.gider, z.kalan], [500000, 10000, 490000]);
a(M.dogrula(JSON.parse(JSON.stringify(v)))); a(!M.dogrula({ surum: 1 })); a(!M.dogrula(null));
a(M.ics(v).includes('BYMONTHDAY=28,29,30,31;BYSETPOS=-1;COUNT=1')); a(M.csv(v).includes('5000,00'));
const w = M.tamamla({ surum: 1, hareketler: [], borclar: [], odemeler: [], baslangic: -5000 }); a(M.dogrula(w)); a.deepStrictEqual(w.butce, {});
a.strictEqual(w.hesaplar[0].baslangic, -5000); a.strictEqual(M.tamamla(w).hesaplar[0].baslangic, -5000);
w.hareketler.push({ id: '1', tur: 'gelir', tutar: 20000, tarih: '2026-12-01' }, { id: '2', tur: 'gider', tutar: 3000, tarih: '2027-01-02' });
a.strictEqual(M.bakiye(w, 'ana', '2026-12-29'), 15000); a.strictEqual(M.bakiye(w, 'ana', '2027-01-02'), 12000);
{ // kart harcaması gider sayılır, kart ödemesi sayılmaz; birikim elden düşer
  const k = M.tamamla(JSON.parse(JSON.stringify(w))), g = '2026-12-20';
  k.hesaplar.push({ id: 'k', ad: 'Kart', tip: 'kart', baslangic: 0 }, { id: 'b', ad: 'Tatil', tip: 'birikim', baslangic: 0, hedef: 12000 });
  k.hareketler.push({ id: '3', tur: 'gider', tutar: 4000, tarih: g, kategori: 'Market', hesap: 'k' });
  k.transferler.push({ id: 't', tarih: g, tutar: 1500, kaynak: 'ana', hedef: 'k' }, { id: 't2', tarih: g, tutar: 2000, kaynak: 'ana', hedef: 'b' });
  a.deepStrictEqual(M.toplamlar(k, g), { para: 11500, kart: -2500, birikim: 2000 });
  a.strictEqual(M.ayOzet(k, '2026-12').gider, 4000); a(M.dogrula(k)); a(M.hesapKullaniliyor(k, 'b'));
  a(!M.dogrula({ ...k, transferler: [{ id: 't', tarih: g, tutar: 5, kaynak: 'ana', hedef: 'yok' }] }));
  a(M.csv(k).includes('"Kart";40,00'));
  k.hareketler.push({ id: '4', tur: 'gider', tutar: 4500, tarih: '2026-12-21', kategori: 'Market', hesap: 'k' });
  a.deepStrictEqual(M.sik(k, '2026-12-29', 5).map(h => h.id), ['4']); a.strictEqual(M.sik(k, '2027-06-01', 5).length, 0);
  a.strictEqual(M.yilAylari(k, 2026)[11].gider, 8500); a.strictEqual(M.ayOzet(k, '2026').gider, 8500);
}
a.strictEqual(M.aylikGereken(100000, '2026-12-29', '2027-03-01'), 33400); a.strictEqual(M.aylikGereken(5000, '2026-12-29', '2026-12-30'), 5000); a.strictEqual(M.aylikGereken(0, '2026-12-29', '2027-03-01'), 0);
w.odemeler.push({ id: 'x', tutar: 100, vade: '2026-12-10', gun: 10, tekrar: 'hafta' }, { id: 'y', tutar: 1000, vade: '2026-12-01', gun: 1, tekrar: 'hafta', adet: 2 },
  { id: 'z', tutar: 7, vade: '2026-11-30', tekrar: 'tek' }, { id: 'm', tur: 'gelir', tutar: 900, vade: '2026-12-31', gun: 31, tekrar: 'ay' }, { id: 's', tutar: 5, vade: '2027-01-01', gun: 1, tekrar: 'ay' });
a.strictEqual(M.bekleyen(w, 'gider', M.aySonu('2026-12')), 400 + 2000 + 7); a.strictEqual(M.bekleyen(w, 'gelir', '2026-12-31'), 900);
M.ode(w, w.odemeler[3], 900, '2026-12-31', 'mm'); a.strictEqual(w.hareketler.at(-1).tur, 'gelir'); a.strictEqual(w.odemeler[3].vade, '2027-01-31');
a.deepStrictEqual(M.sonAylar(w, '2027-01', 2).map(x => [x.ay, x.kalan]), [['2027-01', -3000], ['2026-12', 20900]]);
a(!M.dogrula({ ...w, butce: { A: 'x' } })); a(!M.dogrula({ ...w, kategoriler: { gider: [1], gelir: [] } }));
{ // Haftalık dağılım: pazartesi-pazar, yıl geçişi, toplama katılmayan kayıt sayılmaz
  a(M.haftaBasi('2027-01-01') === '2026-12-28' && M.haftaBasi('2027-01-03') === '2026-12-28' && M.haftaBasi('2027-01-04') === '2027-01-04' && M.gunEkle('2026-12-28', 6) === '2027-01-03');
  const w = M.bos(), e = (tarih, kategori, tutar, ek) => w.hareketler.push({ id: tarih + kategori, tur: 'gider', tarih, kategori, tutar, ...ek });
  e('2026-12-27', 'Market', 1); e('2026-12-28', 'Market', 100); e('2027-01-03', 'Market', 200); e('2027-01-02', 'Ev', 900); e('2027-01-04', 'Ev', 5); e('2026-12-30', 'Ev', 7, { sayma: true });
  const h = M.aralikOzet(w, '2026-12-28', '2027-01-03');
  a(h.gider === 1200 && JSON.stringify(h.kategoriler) === '[["Ev",900],["Market",300]]');
}
{ // Günlük harcanabilir para
  const v = M.tamamla(M.bos()), g = '2027-01-22', h = (id, tur, tutar, tarih, ek) => v.hareketler.push({ id, tur, tutar, tarih, kategori: 'M', ...ek });   // ay sonuna 10 gün
  a.strictEqual(M.gunluk(v, g).gelirVar, false);
  h('1', 'gelir', 3000000, '2027-01-15'); h('2', 'gider', 500000, '2027-01-16');
  v.odemeler.push({ id: 'o', ad: 'Elektrik', tutar: 300000, vade: '2027-01-25', gun: 25, tekrar: 'ay', kategori: 'Fatura' });
  v.borclar.push({ id: 'b', tur: 'borc', tutar: 200000, vade: '2027-01-30' }, { id: 'b2', tur: 'borc', tutar: 900000, vade: '2027-02-01' }, { id: 'b3', tur: 'alacak', tutar: 7, vade: '2027-01-30' });
  v.hesaplar.push({ id: 'bir', ad: 'Tatil', tip: 'birikim', baslangic: 0 }); v.transferler.push({ id: 't', tarih: '2027-01-17', tutar: 500000, kaynak: 'ana', hedef: 'bir' });
  let x = M.gunluk(v, g); a.deepStrictEqual([x.toplam, x.pay, x.kalan, x.gun], [1500000, 150000, 150000, 10]);
  h('3', 'gider', 40000, g); x = M.gunluk(v, g); a.deepStrictEqual([x.pay, x.bugunku, x.kalan], [150000, 40000, 110000]);
  M.ode(v, v.odemeler[0], 300000, g, 'f'); h('p', 'gider', 200000, g, { borcId: 'b' }); x = M.gunluk(v, g); a.deepStrictEqual([x.pay, x.kalan], [150000, 110000]);   // fatura ve borç ödemek payı değiştirmez
  h('4', 'gider', 200000, g); x = M.gunluk(v, g); a.deepStrictEqual([x.kalan, x.yarin], [-90000, 140000]);
  h('5', 'gider', 9000000, '2027-01-20'); x = M.gunluk(v, g); a(x.toplam < 0 && x.pay === 0);
  a.strictEqual(M.gunluk(v, '2027-01-31').gun, 1);
  a.deepStrictEqual([' 1234 567 890 ', 'tr12 0001 0002', 'AB 12-3', '', null].map(M.numara), ['1234567890', 'TR1200010002', 'AB 12-3', '', '']);
  v.odemeler[0].abone = '0123'; v.butceHafta = { M: 5 }; a(M.dogrula(v)); a(!M.dogrula({ ...v, butceHafta: { M: 'x' } })); v.odemeler[0].abone = 5; a(!M.dogrula(v));
}
console.log('Hepsi geçti');
