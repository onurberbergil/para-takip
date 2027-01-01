const M = require('./ek.js'), a = require('assert'), kop = x => JSON.parse(JSON.stringify(x));
const yeni = () => M.tamamla(M.bos());
{ // ekstre: kesim 15, son ödeme 25
  const v = yeni(), k = { id: 'k', ad: 'Bonus', tip: 'kart', baslangic: -10000, kesimGun: 15, sonGun: 25 }; v.hesaplar.push(k);
  const h = (id, tarih, tutar, taksit) => v.hareketler.push({ id, tur: 'gider', tarih, tutar, taksit, kategori: 'M', hesap: 'k' });
  h('1', '2026-12-15', 5000); h('2', '2026-12-16', 7000); h('3', '2026-12-01', 10000, 3);
  let e = M.ekstre(v, k, '2026-12-20');
  a.deepStrictEqual([e.kesim, e.vade, e.borc], ['2026-12-15', '2026-12-25', 10000 + 5000 + 3334]);
  a.deepStrictEqual(e.gelecek, [{ kesim: '2027-01-15', tutar: 7000 + 3333 }, { kesim: '2027-02-15', tutar: 3333 }]);
  a.strictEqual(e.borc + e.gelecek.reduce((t, x) => t + x.tutar, 0), -M.bakiye(v, 'k', '2026-12-20'));
  v.transferler.push({ id: 't', tarih: '2026-12-19', tutar: 20334, kaynak: 'ana', hedef: 'k' });   // ekstre + 2000 fazla
  e = M.ekstre(v, k, '2026-12-20'); a.deepStrictEqual([e.borc, e.gelecek[0].tutar], [0, 8333]);
  a.strictEqual(M.ekstre(v, k, '2027-01-15').borc, 8333);
  a.strictEqual(M.ekstre(v, { ...k, kesimGun: 28, sonGun: 7 }, '2026-12-29').vade, '2027-01-07');
  a.strictEqual(M.ekstre(v, { ...k, kesimGun: 31, sonGun: 0 }, '2027-03-02').kesim, '2027-02-28');
  a.strictEqual(M.ekstre(v, { ...k, kesimGun: 0 }, '2026-12-20'), null); a(M.dogrula(v));
}
{ // borç planı
  const b = [{ ad: 'A', kalan: 100000, faiz: 500, asgari: 10000 }, { ad: 'B', kalan: 50000, faiz: 100, asgari: 5000 }];
  const f = M.plan(b, 40000, 'faiz'), k = M.plan(b, 40000, 'kucuk');
  a(f.faiz < k.faiz); a.strictEqual(f.sira[0].ad, 'A'); a.strictEqual(k.sira[0].ad, 'B');
  a.strictEqual(M.plan(b, 14000, 'faiz').hata, 'asgari'); a.strictEqual(M.plan([{ ad: 'A', kalan: 100000, faiz: 500 }], 5000, 'faiz').hata, 'bitmiyor');
  a.deepStrictEqual(M.plan([{ ad: 'A', kalan: 30000 }], 10000, 'faiz'), { ay: 3, faiz: 0, sira: [{ ad: 'A', ay: 3 }] }); a.strictEqual(M.plan([], 1, 'faiz').ay, 0);
}
{ // altın ve döviz
  const kur = { USD: 50, EUR: 55, ons: 3110.34768 };
  a.strictEqual(M.varlikDeger({ birim: 'USD', miktar: 100500 }, kur), 502500); a.strictEqual(M.varlikDeger({ birim: 'GRAM', miktar: 2000 }, kur), 1000000);
  a.strictEqual(M.varlikDeger({ birim: 'CEYREK', miktar: 1000, fiyat: 900000 }, kur), 900000); a.strictEqual(M.varlikDeger({ birim: 'EUR', miktar: 1000 }, null), 0);
  a.strictEqual(M.miktarOku('2,5'), 2500); a.strictEqual(M.miktarOku('x'), null); a.strictEqual(M.miktarOku('0'), null);
}
{ // birleştirme: iki telefon ayrı ayrı değiştirir, sonunda ikisi aynı olur
  const kayit = (id, tutar, ek) => ({ id, tur: 'gider', tutar, tarih: '2026-12-20', kategori: 'M', not: '', hesap: 'ana', ...ek });
  const s0 = M.damgala((v => { v.hareketler.push(kayit('1', 100), kayit('2', 200), kayit('3', 300)); return v; })(yeni()), yeni(), 1000, 'Onur');
  const A = kop(s0), B = kop(s0), a0 = kop(A), b0 = kop(B);
  A.hareketler[0].tutar = 111; A.hareketler.push(kayit('4', 400)); A.hesaplar.push({ id: 'h', ad: 'H', tip: 'para', baslangic: 0 }); M.damgala(A, a0, 2000, 'Onur');
  B.hareketler[0].tutar = 122; B.hareketler.splice(1, 1); B.hareketler.push(kayit('5', 500)); B.butce = { M: 5 }; M.damgala(B, b0, 3000, 'Eş');
  const x = M.birlestir(M.ortakKisim(A), M.ortakKisim(B)), z = M.birlestir(M.ortakKisim(B), M.ortakKisim(A));
  a.strictEqual(JSON.stringify(x), JSON.stringify(z)); a.strictEqual(JSON.stringify(M.birlestir({ ...x, silinen: { z: 1, b: 2 } }, x)), JSON.stringify(M.birlestir(x, { ...x, silinen: { b: 2, z: 1 } }))); a.deepStrictEqual(x.hareketler.map(h => [h.id, h.tutar, h.kim]), [['1', 122, 'Onur'], ['3', 300, 'Onur'], ['4', 400, 'Onur'], ['5', 500, 'Eş']]);
  a.deepStrictEqual(x.butce, { M: 5 }); a.deepStrictEqual(M.birlestir(x, M.ortakKisim(A)), x); a(M.dogrula(x));
  // biri hesabı siler, öbürü o hesaba para aktarır
  const C = kop({ ...yeni(), ...x }), D = kop(C), c0 = kop(C), d0 = kop(D);
  C.hesaplar = C.hesaplar.filter(h => h.id !== 'h'); M.damgala(C, c0, 5000); D.transferler.push({ id: 't', tarih: '2026-12-21', tutar: 5, kaynak: 'ana', hedef: 'h' }); M.damgala(D, d0, 4500);
  const w = M.birlestir(M.ortakKisim(C), M.ortakKisim(D)); a(w.hesaplar.some(h => h.id === 'h')); a(M.dogrula(w)); a.deepStrictEqual(M.birlestir(M.ortakKisim(D), M.ortakKisim(C)), w);
  a.deepStrictEqual(M.birlestir(w, M.ortakKisim(C)), w);
  // silme, eski değişikliği yener; sonraki değişiklik silmeyi yener
  const e = M.birlestir({ ...M.ortakKisim(yeni()), silinen: { q: 10 } }, { ...M.ortakKisim(yeni()), hareketler: [kayit('q', 1, { g: 11 })] }); a.strictEqual(e.hareketler.length, 1);
}
{ // katılma: iki "ana" hesap karışmaz
  const es = yeni(); es.hesaplar[0].baslangic = 700; es.hareketler.push({ id: 'e', tur: 'gelir', tutar: 300, tarih: '2026-12-01', kategori: 'Maaş' }); es.transferler = [];
  const ben = yeni(); ben.hesaplar[0].baslangic = 1000; ben.butce = { M: 9 }; M.ilkDamga(ben, 5, 'Onur', true);
  M.anaAyir(es, 'es1', 'Eş'); M.ilkDamga(es, 9, 'Eş');
  const r = M.birlestir(M.ortakKisim(ben), M.ortakKisim(es)), v = M.tamamla(r);
  // katılanın boş 'ana' için bıraktığı silme izi ortak 'ana'yı silmemeli
  a.strictEqual(M.bakiye(v, 'ana', '2026-12-29'), 1000); a.strictEqual(M.bakiye(v, 'es1', '2026-12-29'), 1000); a.strictEqual(v.hesaplar[0].id, 'ana'); a.deepStrictEqual(v.butce, { M: 9 }); a.strictEqual(v.hareketler[0].kim, 'Eş');
}
{ // hatırlatma
  const v = yeni(); v.odemeler.push({ id: 'o', ad: 'Kira', tutar: 100, vade: '2026-12-30', gun: 30, tekrar: 'ay', kategori: 'Ev' }, { id: 'p', ad: 'Eski', tutar: 1, vade: '2026-12-01', tekrar: 'tek' });
  a.deepStrictEqual(M.hatirlat(v, '2026-12-29', 32).map(x => [x.gun, x.metin.slice(0, 11)]), [['2026-12-29', 'Yarın: Kira'], ['2026-12-30', 'Bugün: Kira'], ['2027-01-29', 'Yarın: Kira'], ['2027-01-30', 'Bugün: Kira']]);
}
{ // haftalık sınır: eski sürümle birleşince kaybolmaz, güncelleme boşuna damgalamaz
  const y = yeni(), e = kop(y); delete e.butceHafta;
  M.damgala(y, e, 1000, 'A'); a.strictEqual(y.ayarG.butceHafta, undefined);
  const s = kop(y); s.butceHafta = { M: 5 }; M.damgala(s, y, 2000, 'A'); a.strictEqual(s.ayarG.butceHafta, 2000);
  const p = M.ortakKisim(s), q = M.ortakKisim(e), r = M.birlestir(p, q); a.deepStrictEqual(r.butceHafta, { M: 5 }); a.strictEqual(JSON.stringify(r), JSON.stringify(M.birlestir(q, p)));
  const t = M.birlestir(q, q); a.deepStrictEqual(t.butceHafta, {}); a(M.dogrula(t));
  const k = kop(s); M.ilkDamga(k, 9000, 'Eş', false); a.strictEqual(k.ayarG.butceHafta, undefined); M.ilkDamga(k, 9000, 'Eş', true); a.strictEqual(k.ayarG.butceHafta, 9000);
}
console.log('Ek testler geçti');
