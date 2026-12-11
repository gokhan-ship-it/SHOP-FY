// HANDE300 (2026-12-11'den beri sipariş indirimi: 300 TL, en az 1.750 TL) + "Patch Free for 2 Sweatshirts" (2 sweatshirt → 1 patch seti %100) birlikte mi
// uygulanıyor: gerçek mağazada Shopify'ın sepet hesabı (Storefront API cartCreate; geçici sepet, ödemeye gidilmez,
// sipariş yok, sitenin sepet çerezine dokunulmaz). Otomatik indirimler (patch adet indirimleri, Ekstra %10) de hesaba girer.
// Çalıştırma: NODE_PATH=$(npm root -g) node test/kampanya/hande300-hediye-sepetleri.mjs [çıktı.json]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const V = {
  bejS: 49661755851038, maviS: 49661735993630, indigoS: 50171329544478,
  footballSet: 59857935335710, heartsSet: 59857973641502,
  tote: 51795696943390,
  kendiSet: 61403466826014,
  futbol: 49646794735902, harfA: 49646792868126, harfD: 49646792966430, harfH: 49646793097502
};
const satir = (v, q = 1) => ({ merchandiseId: 'gid://shopify/ProductVariant/' + v, quantity: q });
const SEPETLER = {
  'a) 2 sweatshirt + set + HANDE300': { lines: [satir(V.bejS), satir(V.maviS), satir(V.footballSet)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300'] },
  'b) 2 sweatshirt + set (kodsuz)': { lines: [satir(V.bejS), satir(V.maviS), satir(V.footballSet)], kodlar: [], ister: ['hediye'] },
  'c) İndigo + Bej + set + HANDE300': { lines: [satir(V.indigoS), satir(V.bejS), satir(V.footballSet)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300'] },
  'd) 1 sweatshirt + set + HANDE300 (hediye yok)': { lines: [satir(V.bejS), satir(V.footballSet)], kodlar: ['HANDE300'], ister: ['HANDE300'], istemez: ['hediye'] },
  'e) 2 sweatshirt + set + 3 tekli patch + HANDE300': { lines: [satir(V.bejS), satir(V.maviS), satir(V.footballSet), satir(V.harfA), satir(V.harfD), satir(V.harfH)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300', "3'lü"] },
  'f) 2 sweatshirt + tote + set + HANDE300 (5.000 TL üstü)': { lines: [satir(V.bejS), satir(V.maviS), satir(V.tote), satir(V.footballSet)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300', 'Ekstra'] },
  'g) 2 sweatshirt + 2 set + HANDE300 (yalnız 1 set hediye)': { lines: [satir(V.bejS), satir(V.maviS), satir(V.footballSet), satir(V.heartsSet)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300'] },
  'h) yalnız tote + HANDE300': { lines: [satir(V.tote)], kodlar: ['HANDE300'], ister: ['HANDE300'] },
  'i) yalnız patchler + HANDE300 (patch hariç → uygulanmamalı)': { lines: [satir(V.futbol), satir(V.harfA)], kodlar: ['HANDE300'], istemez: ['HANDE300'] },
  'k) 3 sweatshirt + set + HANDE300 (3. sweatshirt kilitli değil)': { lines: [satir(V.bejS), satir(V.maviS), satir(V.indigoS), satir(V.footballSet)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300'] },
  'l) yalnız 1 sweatshirt + HANDE300 (tam 1.750 TL)': { lines: [satir(V.bejS)], kodlar: ['HANDE300'], ister: ['HANDE300'] },
  'm) 4 tekli patch + HANDE300 (bilgi: alt tutar sınırı)': { lines: [satir(V.futbol), satir(V.harfA), satir(V.harfD), satir(V.harfH)], kodlar: ['HANDE300'] },
  'n) 5 tekli patch + HANDE300 (bilgi: alt tutar sınırı)': { lines: [satir(V.futbol, 2), satir(V.harfA), satir(V.harfD), satir(V.harfH)], kodlar: ['HANDE300'] },
  'o) 2 sweatshirt + Kendi 4\'lü Patch Setin + HANDE300': { lines: [{ ...satir(V.kendiSet), attributes: [{ key: 'Patch 1', value: 'Futbol Topu' }, { key: 'Patch 2', value: 'Snowy Dog' }, { key: 'Patch 3', value: 'Kırmızı Kalp' }, { key: 'Patch 4', value: 'Yıldız' }] }, satir(V.bejS), satir(V.maviS)], kodlar: ['HANDE300'], ister: ['hediye', 'HANDE300'] },
  'p) 2 sweatshirt + hazır set + Kendi set (yalnız 1 hediye)': { lines: [satir(V.bejS), satir(V.maviS), satir(V.footballSet), satir(V.kendiSet)], kodlar: [], ister: ['hediye'] },
  'j) 2 sweatshirt + set + HANDE300 + FIRSTORDER': { lines: [satir(V.bejS), satir(V.maviS), satir(V.footballSet)], kodlar: ['HANDE300', 'FIRSTORDER'], ister: ['hediye', 'HANDE300'] }
};
const SORGU = `mutation S($lines: [CartLineInput!]!, $codes: [String!]) { cartCreate(input: { lines: $lines, discountCodes: $codes }) { cart { cost { subtotalAmount { amount } totalAmount { amount } } discountCodes { code applicable } discountAllocations { discountedAmount { amount } ... on CartCodeDiscountAllocation { code } ... on CartAutomaticDiscountAllocation { title } } lines(first: 30) { nodes { quantity merchandise { ... on ProductVariant { price { amount } product { title } } } cost { totalAmount { amount } } discountAllocations { discountedAmount { amount } ... on CartCodeDiscountAllocation { code } ... on CartAutomaticDiscountAllocation { title } } } } } userErrors { message } } }`;
const t = await chromium.launch();
const s = await (await t.newContext()).newPage();
await s.route(/facebook\.(com|net)|google-analytics|googletagmanager|monorail|produce_batch|web-pixels|clarity|tiktok|enhencer/, (r) => r.fulfill({ status: 204, body: '' }));
await s.goto('https://jantifox.com/pages/sikca-sorulan-sorular', { waitUntil: 'domcontentloaded' });
const hesapla = (lines, codes) => s.evaluate(async ({ q, lines, codes }) => {
  const r = await fetch('/api/2025-07/graphql.json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, variables: { lines, codes } }) });
  const j = await r.json();
  const c = j.data && j.data.cartCreate && j.data.cartCreate.cart;
  if (!c) return { hata: JSON.stringify(j).slice(0, 300) };
  const ad = (a) => a.code || a.title || 'indirim';
  return {
    ara: Number(c.cost.subtotalAmount.amount), toplam: Number(c.cost.totalAmount.amount),
    kodlar: c.discountCodes.map((d) => d.code + (d.applicable ? '' : ' (uygulanmadı)')),
    indirimler: [...c.lines.nodes.flatMap((l) => l.discountAllocations), ...c.discountAllocations].reduce((m, a) => { m[ad(a)] = (m[ad(a)] || 0) + Number(a.discountedAmount.amount); return m; }, {}),
    satirlar: c.lines.nodes.map((l) => l.merchandise.product.title + ' ×' + l.quantity + ': ' + Number(l.merchandise.price.amount) + ' → ' + Number(l.cost.totalAmount.amount))
  };
}, { q: SORGU, lines, codes });
const ESLE = { hediye: /Patch Free for 2 Sweatshirts|2 Sweatshirt Al, 4'lü Patch Seti Hediye/, HANDE300: /^HANDE300$/, "3'lü": /3'lü/, Ekstra: /Ekstra %10/ };
const sonuc = { zaman: new Date().toISOString(), sepetler: {} };
let gecen = 0;
for (const [ad, x] of Object.entries(SEPETLER)) {
  const r = await hesapla(x.lines, x.kodlar);
  const var_ = (k) => Object.keys(r.indirimler || {}).some((n) => ESLE[k].test(n.trim()) && r.indirimler[n] > 0);
  const ok = !r.hata && (x.ister || []).every(var_) && !(x.istemez || []).some(var_);
  if (ok) gecen++;
  sonuc.sepetler[ad] = { ...r, beklenen_indirimler: x.ister || [], olmamali: x.istemez || [], uyuyor: ok };
  console.log((ok ? 'GEÇTİ ' : 'KALDI ') + ad + ' | ara ' + r.ara + ' → toplam ' + r.toplam + ' | ' + JSON.stringify(r.indirimler) + ' | kodlar ' + JSON.stringify(r.kodlar));
}
console.log(`\n${gecen}/${Object.keys(SEPETLER).length} geçti`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(sonuc, null, 1));
await t.close();
