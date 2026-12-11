// Çevrimdışı: kişiselleştirme metinleri ürünün adına göre mi ("Sadece sweatshirt'ü al", "Şapkayı silersen…")?
// Eskiden her üründe "çanta" yazıyordu. Kişiselleştirmesi açık ürünlerin gerçek adlarıyla denenir; mağazaya istek atmaz.
// Çalıştır: node test/kampanya/urun-sozleri.mjs
import fs from 'fs';
const kok = new URL('../../', import.meta.url).pathname;
const kesit = (dosya, bas, son) => { const s = fs.readFileSync(kok + dosya, 'utf8'); const i = s.indexOf(bas); const j = s.indexOf(son, i); if (i < 0 || j < 0) throw new Error(dosya + ': kesit bulunamadı'); return s.slice(i, j + son.length); };
const editor = new Function(kesit('assets/kisisel-editor.js', 'var URUN_SOZLERI', "tek patch takılır.';\n  }") + '; return { urunSozu, tekPatchNotu };')();
const sepet = new Function(kesit('assets/kisisel-sepet.js', 'var SILME_ADLARI', "Devam edilsin mi?';\n  }") + '; return { silmeSorusu };')();

// [başlık, "Sadece … al", silme sorusunun başı, "… yer yok"]
const durumlar = [
  ['Mavi Sweatshirt', "sweatshirt'ü", "Sweatshirt'ü", "sweatshirt'te"],
  ['İndigo Sweatshirt', "sweatshirt'ü", "Sweatshirt'ü", "sweatshirt'te"],
  ['Pudra Pembe Tshirt', "Tshirt'ü", "Tshirt'ü", "Tshirt'te"],
  ['Janti Şapka Siyah', 'şapkayı', 'Şapkayı', 'şapkada'],
  ['Janti Peluş Kulaklık Beyaz', 'kulaklığı', 'Kulaklığı', 'kulaklıkta'],
  ['Kalem Kutusu Kırmızı - LE KOKO COLLECTIF-', 'kalem kutusunu', 'Kalem kutusunu', 'kalem kutusunda'],
  ['Yapıştırılabilir Kalem Kutusu Turuncu - LE KOKO COLLECTIF-', 'kalem kutusunu', 'Kalem kutusunu', 'kalem kutusunda'],
  ['Yapıştırılabilir Zarf Kalemlik Sarı/Kırmızı -LE KOKO COLLECTIF-', 'kalemliği', 'Kalemliği', 'kalemlikte'],
  ['Kanvas Lacivert Tote Çanta', 'çantayı', 'Çantayı', 'çantada'],
  ['The Racer Sırt Çantası -LE KOKO COLLECTIF-', 'çantayı', 'Çantayı', 'çantada'],
  ['Yapıştırılabilir Mini Yuvarlak Çanta Sarı -LE KOKO COLLECTIF-', 'çantayı', 'Çantayı', 'çantada'],
  ['Bilinmeyen Ürün', 'ürünü', 'Ürünü', 'üründe'],
  ['', 'ürünü', 'Ürünü', 'üründe']
];
let kalan = 0;
for (const [baslik, i, sil, de] of durumlar) {
  const s = editor.urunSozu({ urun: { baslik } });
  const soru = sepet.silmeSorusu({ product_title: baslik });
  const ok = s.i === i && s.de === de && soru.startsWith(sil + ' silersen');
  if (!ok) kalan++;
  console.log(`${ok ? 'GEÇTİ' : 'KALDI'}  ${baslik || '(boş)'} → "Sadece ${s.i} al" · "${s.de} yer yok" · "${soru.split(' silersen')[0]} silersen…" · ${editor.tekPatchNotu({ urun: { baslik } })}`);
}
const m = editor.urunSozu(null);
if (m.i !== 'ürünü') { kalan++; console.log('KALDI  model yokken'); }
console.log(kalan ? `\n${kalan} kaldı` : `\n${durumlar.length}/${durumlar.length} geçti`);
process.exit(kalan ? 1 : 0);
