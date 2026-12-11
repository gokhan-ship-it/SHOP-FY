// "2 sweatshirt alana patch seti hediye" (kisisel-hediye): taslak temanın önizlemesinde sepet uyarısı, hediye seçim
// penceresi ve tasarım aracındaki kampanya satırı. Sepete ekleme gerçek sepetle yapılır, ödemeye gidilmez, sipariş yok.
// Meta / GA4 / GTM / Shopify analitik istekleri kesilir; ekran görüntüsü alınmaz.
//   NODE_PATH=$(npm root -g) node test/kampanya/hediye-onizleme.mjs [tema_id]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const TEMA = process.argv[2] || '209473274142';
const SITE = 'https://jantifox.com';
const ENGEL = /(facebook\.(net|com)|fbcdn|google-analytics|googletagmanager|analytics\.google|doubleclick|clarity\.ms|hotjar|tiktok|pinterest|snapchat|enhencer|monorail|\/api\/collect|web-pixels|\/wpm@|trekkie)/i;
const V = { bejS: 49661755851038, maviS: 49661735993630 };
const sonuclar = [];
const yaz = (ad, ok, ayrinti) => { sonuclar.push([ad, ok]); console.log(`${ok ? 'GEÇTİ' : 'KALDI'} ${ad}${ayrinti ? '\n      ' + ayrinti : ''}`); };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const t = await chromium.launch();
const ctx = await t.newContext({ ...devices['iPhone 13'], locale: 'tr-TR' });
await ctx.route(ENGEL, (r) => r.abort());
await ctx.addInitScript(() => { try { sessionStorage.setItem('firstOrderPopupShown_v2', 'true'); } catch (e) {} });
const p = await ctx.newPage();
const hatalar = [];
p.on('pageerror', (e) => hatalar.push(e.message));

const sepet = () => p.evaluate(() => fetch('/cart.js').then((r) => r.json()));
const ekle = (items) => p.evaluate((items) => fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items }) }).then((r) => r.json()), items);
const temizle = () => p.evaluate(() => fetch('/cart/clear.js', { method: 'POST' }));
// Önizleme çubuğu (Shopify'ın üst katmanı) yalnızca önizlemede var ve alttaki düğmelerin üstüne biniyor: gizlenir
const onizlemeCubuguGizle = () => p.evaluate(() => { const w = document.getElementById('PBarNextFrameWrapper'); if (w) { try { w.hidePopover(); } catch (e) {} w.style.display = 'none'; } });
const cekmeceAc = async () => {
  await onizlemeCubuguGizle();
  await p.evaluate(() => { const c = document.querySelector('cart-drawer'); if (c && c.open) c.open(); });
  await bekle(1500);
};
const serit = () => p.evaluate(() => { const s = document.querySelector('cart-drawer [data-kp-hediye-serit]') || document.querySelector('[data-kp-hediye-serit]'); return s ? { metin: s.textContent.trim(), buton: !!s.querySelector('[data-kp-hediye-sec]'), tamam: s.classList.contains('kp-hediye-serit--tamam') } : null; });
const ozet = (c) => c.items.map((i) => ({ ad: i.product_title, adet: i.quantity, toplam: i.final_line_price / 100, ozellik: i.properties, indirim: (i.line_level_discount_allocations || []).map((a) => a.discount_application.title + ' −' + a.amount / 100) }));

await p.goto(`${SITE}/?preview_theme_id=${TEMA}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await temizle();
await p.goto(`${SITE}/collections/kendin-tasarla?preview_theme_id=${TEMA}`, { waitUntil: 'load', timeout: 60000 });
const ayar = await p.evaluate(() => { const el = document.getElementById('kp-hediye-ayar'); return { tema: Shopify.theme.id, ayar: el ? JSON.parse(el.textContent) : null }; });
yaz('taslak tema açıldı, hediye ayarı sayfada', ayar.tema == TEMA && !!ayar.ayar && ayar.ayar.sweatshirtler.length >= 5 && ayar.ayar.setler.length >= 25 && !!ayar.ayar.kendiSet,
  JSON.stringify({ tema: ayar.tema, sweatshirt: ayar.ayar && ayar.ayar.sweatshirtler.length, set: ayar.ayar && ayar.ayar.setler.length, kendiSet: ayar.ayar && ayar.ayar.kendiSet && ayar.ayar.kendiSet.varyant, indirim: ayar.ayar && ayar.ayar.indirim }));

// 1 sweatshirt
await ekle([{ id: V.bejS, quantity: 1 }]);
await p.reload({ waitUntil: 'load' });
await cekmeceAc();
let s = await serit();
yaz('1 sweatshirt: "1 sweatshirt daha ekle" uyarısı (buton yok)', !!s && /1 sweatshirt daha ekle/.test(s.metin) && !s.buton, JSON.stringify(s));

// 2 sweatshirt
await ekle([{ id: V.maviS, quantity: 1 }]);
await p.reload({ waitUntil: 'load' });
await cekmeceAc();
s = await serit();
yaz('2 sweatshirt: "2 sweatshirt aldın" + Hediyeni seç', !!s && /2 sweatshirt aldın/.test(s.metin) && s.buton, JSON.stringify(s));

// Seçim penceresi: hazır set
await p.click('cart-drawer [data-kp-hediye-sec]');
await p.waitForSelector('.kp-hediye-secim:not([hidden]) [data-kp-hediye-set]', { timeout: 15000 });
const setSayisi = await p.locator('[data-kp-hediye-set]').count();
const pencere = await p.evaluate(() => ({ rol: document.querySelector('.kp-hediye-secim__kutu').getAttribute('role'), modal: document.querySelector('.kp-hediye-secim__kutu').getAttribute('aria-modal'), kilit: document.documentElement.classList.contains('kp-hediye-acik'), baslik: document.getElementById('kp-hediye-baslik').textContent }));
yaz('pencere açıldı: hazır setler listesi', setSayisi >= 20 && pencere.rol === 'dialog' && pencere.modal === 'true' && pencere.kilit, JSON.stringify({ setSayisi, ...pencere }));
const setAdi = await p.locator('[data-kp-hediye-set]').first().locator('.kp-hediye-kart__ad').textContent();
await p.locator('[data-kp-hediye-set]').first().click();
await bekle(3500);
let c = await sepet();
let setSatiri = c.items.find((i) => i.properties && i.properties.Kampanya);
const pencereKapandi = await p.evaluate(() => document.querySelector('.kp-hediye-secim').hidden && !document.documentElement.classList.contains('kp-hediye-acik'));
yaz('hazır set sepete eklendi ve hediye uygulandı (0 TL)', !!setSatiri && setSatiri.final_line_price === 0 && pencereKapandi, JSON.stringify({ set: setAdi, satir: setSatiri && ozet({ items: [setSatiri] })[0] }));
await bekle(1500);
s = await serit();
yaz('uyarı: "Hediye patch setin sepette ✓"', !!s && s.tamam && /sepette/.test(s.metin), JSON.stringify(s));

// Kendi 4'lü set: hazır seti çıkar, 4 patch seç
await p.evaluate(async (k) => { await fetch('/cart/change.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: k, quantity: 0 }) }); }, setSatiri.key);
await p.reload({ waitUntil: 'load' });
await cekmeceAc();
await p.click('cart-drawer [data-kp-hediye-sec]');
await p.waitForSelector('.kp-hediye-secim:not([hidden])', { timeout: 15000 });
await p.click('[data-kp-hediye-sekme="kendi"]');
await p.waitForSelector('[data-kp-hediye-patch]', { timeout: 15000 });
const patchSayisi = await p.locator('[data-kp-hediye-patch]').count();
const kartlar = p.locator('[data-kp-hediye-patch]');
for (let i = 0; i < 5; i++) await kartlar.nth(i).click();
const secim = await p.evaluate(() => ({ sayac: document.querySelector('[data-kp-hediye-sayac]').textContent, hata: document.querySelector('[data-kp-hediye-hata]').textContent, ekle: !document.querySelector('[data-kp-hediye-ekle]').disabled, secili: document.querySelectorAll('[data-kp-hediye-patch][aria-pressed="true"]').length }));
yaz('4 patch seçimi: en fazla 4, sayaç ve buton', patchSayisi >= 40 && secim.secili === 4 && /4 \/ 4/.test(secim.sayac) && secim.ekle && /En fazla 4/.test(secim.hata), JSON.stringify({ patchSayisi, ...secim }));
await onizlemeCubuguGizle();
await p.click('[data-kp-hediye-ekle]');
await bekle(3500);
c = await sepet();
const kendi = c.items.find((i) => i.properties && i.properties['Patch 1']);
yaz('Kendi 4\'lü Patch Setin sepette, Patch 1..4 yazılı, hediye uygulandı', !!kendi && kendi.final_line_price === 0 && ['Patch 1', 'Patch 2', 'Patch 3', 'Patch 4'].every((k) => kendi.properties[k]) && (kendi.properties._patch_varyantlari || '').split(',').length === 4,
  JSON.stringify(kendi && ozet({ items: [kendi] })[0]));

// Sepet sayfası
await p.goto(`${SITE}/cart?preview_theme_id=${TEMA}`, { waitUntil: 'load', timeout: 60000 });
await bekle(2000);
s = await serit();
yaz('sepet sayfasında uyarı', !!s && s.tamam, JSON.stringify(s));

// Tasarım aracı: sepette 1 sweatshirt varken sweatshirt tasarımı
await temizle();
await ekle([{ id: V.bejS, quantity: 1 }]);
await p.goto(`${SITE}/products/mavi-sweatshirt?kisisellestir=1&preview_theme_id=${TEMA}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForFunction(() => document.documentElement.classList.contains('kp-kilit'), null, { timeout: 30000 }).catch(() => {});
await bekle(6000);
const editorSatiri = await p.evaluate(() => [...document.querySelectorAll('.kp-hediye-satir')].map((x) => x.textContent.trim()));
yaz('tasarım aracı: kampanya listesinde hediye satırı', editorSatiri.some((x) => /Bu sweatshirt ile 2 sweatshirt oluyor/.test(x)), JSON.stringify(editorSatiri));

await temizle();
console.log('      sayfa hataları:', JSON.stringify(hatalar.slice(0, 5)));
await t.close();
const kalan = sonuclar.filter((x) => !x[1]);
console.log(`\n${sonuclar.length - kalan.length}/${sonuclar.length} geçti${kalan.length ? ' · kalan: ' + kalan.map((x) => x[0]).join(' | ') : ''}`);
