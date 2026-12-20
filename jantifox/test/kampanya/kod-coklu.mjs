// Çevrimdışı test: birden çok vurgulu influencer kodu ("HANDE300, AYSECAN300"). Mağazaya istek gitmez; sahte sayfa ve
// sahte cart.js. Beklenen: sepetteki kodun adıyla şerit ve kart yazısı; listede olmayan kodla (FIRSTORDER) şerit yok;
// sepetteki kod değişince şerit ve kart yeni kodu yazar; kapatılan şerit aynı kodla geri gelmez, başka kodla gelir.
//   node test/kampanya/kod-coklu.mjs [kisisel-kod.js]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const kodYolu = process.argv[2] || new URL('../../assets/kisisel-kod.js', import.meta.url).pathname;

const sepet = (kod) => ({ item_count: 1, items: [{ key: 'a:1', product_id: 111, variant_id: 11, quantity: 1, properties: {}, line_level_discount_allocations: [], final_line_price: 145000 }], discount_codes: kod ? [{ code: kod, applicable: true }] : [], cart_level_discount_applications: [], total_price: 145000, items_subtotal_price: 175000 });
const HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<script type="application/json" id="kp-kod-ayar">${JSON.stringify({ kutu: true, vurgu: 'HANDE300, AYSECAN300', tutar: '300 TL', kartlar: ['mavi-sweatshirt'], menu: [] })}</script>
<cart-drawer class="drawer"><div id="CartDrawer"><div class="drawer__inner"><cart-drawer-items><div class="cart-item">Mavi</div></cart-drawer-items><div class="drawer__footer"><div class="cart-drawer__footer">Toplam</div></div></div></div></cart-drawer>
<main id="MainContent"><div class="card-wrapper"><a class="product-link" href="/products/mavi-sweatshirt">Mavi</a><div class="card-information"><div class="price">1.750 TL</div></div></div></main>
<script src="/kod.js"></script></body></html>`;

const t = await chromium.launch();
const sonuclar = [];
const yaz = (ad, ok, ayrinti) => { sonuclar.push(ok); console.log(`${ok ? 'GEÇTİ' : 'KALDI'} ${ad}${ayrinti ? ' — ' + ayrinti : ''}`); };

async function sayfa(kod) {
  const ctx = await t.newContext();
  const p = await ctx.newPage();
  const durum = { kod };
  await p.route('https://ornek.test/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: HTML });
    if (u.pathname === '/cart.js') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(sepet(durum.kod)) });
    if (u.pathname === '/kod.js') return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(kodYolu, 'utf8') });
    return r.fulfill({ status: 404, body: '' });
  });
  await p.goto('https://ornek.test/');
  await p.waitForTimeout(1200);
  return { p, ctx, durum };
}
const oku = (p) => p.evaluate(() => ({
  serit: (document.querySelector('[data-kp-kod-serit] strong') || {}).textContent || null,
  kart: (document.querySelector('[data-kp-kod-kart]') || {}).textContent || null,
  kartSayisi: document.querySelectorAll('[data-kp-kod-kart]').length,
}));
// Sepet değişti: temanın yaptığı gibi çekmece yeniden çizilir
const sepetDegisti = (p) => p.evaluate(() => { const i = document.querySelector('cart-drawer-items'); i.replaceWith(i.cloneNode(true)); });

{
  const { p, ctx } = await sayfa('AYSECAN300');
  const d = await oku(p);
  yaz('AYSECAN300: şerit', d.serit === 'AYSECAN300 kodu eklendi.', d.serit);
  yaz('AYSECAN300: kart', d.kart === 'AYSECAN300 ile −300 TL', d.kart);
  await ctx.close();
}
{
  const { p, ctx } = await sayfa('hande300');
  const d = await oku(p);
  yaz('hande300 (küçük harf): şerit büyük harfle', d.serit === 'HANDE300 kodu eklendi.', d.serit);
  yaz('hande300: kart', d.kart === 'HANDE300 ile −300 TL', d.kart);
  await ctx.close();
}
{
  const { p, ctx } = await sayfa('FIRSTORDER');
  const d = await oku(p);
  yaz('FIRSTORDER (listede yok): şerit ve kart yok', d.serit === null && d.kart === null, JSON.stringify(d));
  await ctx.close();
}
{
  const { p, ctx, durum } = await sayfa('HANDE300');
  durum.kod = 'AYSECAN300';
  await sepetDegisti(p);
  await p.waitForTimeout(1200);
  const d = await oku(p);
  yaz('Kod değişince şerit ve kart yeni kodu yazar', d.serit === 'AYSECAN300 kodu eklendi.' && d.kart === 'AYSECAN300 ile −300 TL' && d.kartSayisi === 1, JSON.stringify(d));
  // Şeridi kapat: aynı kodla geri gelmez
  await p.evaluate(() => document.querySelector('[data-kp-kod-serit-kapat]').click());
  await p.waitForTimeout(300);
  await sepetDegisti(p);
  await p.waitForTimeout(1200);
  const k = await oku(p);
  yaz('Kapatılan şerit aynı kodla gelmez', k.serit === null && k.kart === 'AYSECAN300 ile −300 TL', JSON.stringify(k));
  // Başka vurgulu koda geçince gelir
  durum.kod = 'HANDE300';
  await sepetDegisti(p);
  await p.waitForTimeout(1200);
  const h = await oku(p);
  yaz('Başka vurgulu kodla şerit yeniden gelir', h.serit === 'HANDE300 kodu eklendi.', h.serit);
  // Kod kalkınca ikisi de gider
  durum.kod = null;
  await sepetDegisti(p);
  await p.waitForTimeout(1200);
  const y = await oku(p);
  yaz('Kod kalkınca şerit ve kart gider', y.serit === null && y.kart === null, JSON.stringify(y));
  await ctx.close();
}
await t.close();
const ok = sonuclar.every(Boolean);
console.log(`${sonuclar.filter(Boolean).length}/${sonuclar.length} ${ok ? 'GEÇTİ' : 'KALDI'}`);
process.exit(ok ? 0 : 1);
