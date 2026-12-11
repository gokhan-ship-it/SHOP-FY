// Çevrimdışı döngü testi: sahte çekmece + sahte cart.js ile kod kutusu (kisisel-kod) ve hediye uyarısı (kisisel-hediye)
// boşta sepeti tekrar tekrar okuyor mu. Mağazaya istek gitmez. Eski sürümde (a1cee4a) iki betik birbirinin yazdığını
// sepet değişikliği sanıyordu: boşta saniyede ~4 cart.js. Beklenen: boşta 0, çekmece yeniden çizilince en fazla 2.
//   NODE_PATH=$(npm root -g) node test/kampanya/kod-dongu.mjs [kisisel-kod.js] [kisisel-hediye.js]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const kodYolu = process.argv[2] || new URL('../../assets/kisisel-kod.js', import.meta.url).pathname;
const hediyeYolu = process.argv[3] || new URL('../../assets/kisisel-hediye.js', import.meta.url).pathname;
const SEPET = { item_count: 1, items: [{ key: 'a:1', product_id: 111, variant_id: 11, quantity: 1, properties: {}, line_level_discount_allocations: [], final_line_price: 145000 }], discount_codes: [{ code: 'HANDE300', applicable: true }], cart_level_discount_applications: [], total_price: 145000, items_subtotal_price: 175000 };
const HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<script type="application/json" id="kp-hediye-ayar">${JSON.stringify({ adet: 2, indirim: "2 Sweatshirt Al, 4'lü Patch Seti Hediye", sweatshirtler: [111], sweatshirtUrl: '/collections/sw', sweatshirtKoleksiyon: 'sw', setler: [222], setKoleksiyon: 'set', patchKoleksiyon: 'p', kendiSet: null, metin: {} })}</script>
<script type="application/json" id="kp-kod-ayar">${JSON.stringify({ kutu: true, vurgu: 'HANDE300', tutar: '300 TL', kartlar: ['mavi-sweatshirt'] })}</script>
<cart-drawer class="drawer"><div id="CartDrawer"><div class="drawer__inner"><cart-drawer-items><div class="cart-item">Mavi</div></cart-drawer-items><div class="drawer__footer"><div class="cart-drawer__footer">Toplam</div></div></div></div></cart-drawer>
<main id="MainContent"><div class="card-wrapper"><a class="product-link" href="/products/mavi-sweatshirt">Mavi</a><div class="card-information"><div class="price">1.750 TL</div></div></div></main>
<script src="/hediye.js"></script><script src="/kod.js"></script></body></html>`;
const t = await chromium.launch();
const p = await t.newPage();
let n = 0;
await p.route('https://ornek.test/**', (r) => {
  const u = new URL(r.request().url());
  if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: HTML });
  if (u.pathname === '/cart.js') { n++; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(SEPET) }); }
  if (u.pathname === '/kod.js') return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(kodYolu, 'utf8') });
  if (u.pathname === '/hediye.js') return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(hediyeYolu, 'utf8') });
  return r.fulfill({ status: 404, body: '' });
});
await p.goto('https://ornek.test/');
await p.waitForTimeout(2000);
const durum = await p.evaluate(() => ({ kutu: !!document.querySelector('[data-kp-kod] [data-kp-kod-kaldir]'), uyari: (document.querySelector('[data-kp-hediye-serit]') || {}).textContent || null, serit: !!document.querySelector('[data-kp-kod-serit]'), kart: (document.querySelector('[data-kp-kod-kart]') || {}).textContent || null }));
const bas = n;
await p.waitForTimeout(6000);
const bosta = n - bas;
console.log(JSON.stringify({ ilk2sn: bas, bosta6sn: bosta, ...durum }));
// Çekmece yeniden çizilince (tema onCartUpdate gibi) kutu ve uyarı geri gelmeli, okuma sınırlı kalmalı
const once = n;
await p.evaluate(() => { const f = document.querySelector('.cart-drawer__footer'); const y = f.cloneNode(true); f.replaceWith(y); const i = document.querySelector('cart-drawer-items'); i.replaceWith(i.cloneNode(true)); });
await p.waitForTimeout(300);
const geri = await p.evaluate(() => ({ kutuYerinde: !!document.querySelector('[data-kp-kod] + .cart-drawer__footer'), uyariYerinde: !!document.querySelector('[data-kp-hediye-serit] + cart-drawer-items') }));
await p.waitForTimeout(4000);
const sonraki = n - once;
console.log(JSON.stringify({ yenidenCizim: geri, sonrakiOkuma: sonraki }));
await t.close();
const ok = durum.kutu && /1 sweatshirt daha ekle/.test(durum.uyari || '') && durum.serit && bosta === 0 && geri.kutuYerinde && geri.uyariYerinde && sonraki <= 2;
console.log(ok ? 'GEÇTİ döngü yok' : 'KALDI döngü / yerleşim');
process.exit(ok ? 0 : 1);
