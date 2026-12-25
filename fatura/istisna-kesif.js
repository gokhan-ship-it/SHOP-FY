#!/usr/bin/env node
// 808 (KDV istisna / özel matrah) kodunun Paraşüt'te faturanın neresinde durduğunu bulur.
// SADECE OKUR (GET). Hiçbir şey oluşturmaz, değiştirmez, resmileştirmez.
// Token ekrana basılmaz, dosyaya yazılmaz. Müşteri bilgisi basılmaz.
//
// Kullanım (fatura klasöründe):
//   node istisna-kesif.js 2026-11-13
// Tarih: 808 seçerek RESMİLEŞTİRDİĞİNİZ faturaların düzenleme tarihi.

const { envOku, tokenAl, getir, hataBasVeCik, hata } = require('./ortak');

async function main() {
  const tarih = process.argv[2];
  if (!tarih || !/^\d{4}-\d{2}-\d{2}$/.test(tarih)) hata('Tarih yazın. Örnek: node istisna-kesif.js 2026-11-13');
  const env = envOku();
  console.log('Paraşüt\'e giriş yapılıyor...');
  const token = await tokenAl(env);
  const firma = env.PARASUT_COMPANY_ID;

  const v = await getir(token, `https://api.parasut.com/v4/${firma}/sales_invoices`
    + `?filter[issue_date]=${tarih}&include=details,active_e_document&page[size]=25`);
  const included = v.included || [];
  const bul = (tip, id) => included.find((k) => k.type === tip && k.id === id);

  const resmi = v.data.filter((f) => f.relationships && f.relationships.active_e_document && f.relationships.active_e_document.data);
  const taslak = v.data.filter((f) => !resmi.includes(f));
  console.log(`\n${tarih}: ${v.data.length} fatura (${resmi.length} resmileşmiş, ${taslak.length} taslak)\n`);

  const goster = (f, baslik) => {
    console.log(`=== ${baslik}: ${f.attributes.description || '(açıklama yok)'} ===`);
    const ozet = {};
    for (const [k, d] of Object.entries(f.attributes)) if (/vat|exempt|exemption|withholding|code|reason|istisna/i.test(k)) ozet[k] = d;
    console.log('Fatura alanları:', JSON.stringify(ozet, null, 2));
    for (const ref of (f.relationships.details && f.relationships.details.data) || []) {
      const kalem = bul(ref.type, ref.id);
      if (kalem) console.log('Kalem:', JSON.stringify(kalem.attributes, null, 2));
    }
    const eRef = f.relationships.active_e_document && f.relationships.active_e_document.data;
    if (eRef) console.log('e-Belge türü:', eRef.type);
    console.log('');
  };

  resmi.slice(0, 2).forEach((f) => goster(f, 'RESMİLEŞMİŞ'));
  taslak.slice(0, 1).forEach((f) => goster(f, 'TASLAK'));
  if (!resmi.length) console.log('Bu tarihte resmileşmiş fatura yok. 808 seçip resmileştirdiğiniz bir günün tarihini yazın.');
}

main().catch(hataBasVeCik);
