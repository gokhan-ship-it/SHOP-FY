// HANDE300 linki + "2 Sweatshirt Al, 4'lü Patch Seti Hediye" (kisisel-kod + kisisel-hediye): taslak temanın önizlemesinde
// duyuru çubuğu, kart etiketi, "HANDE300 ile −300 TL" kart satırı, yeşil şerit, sepetteki indirim kodu kutusu,
// "Aynısından 1 tane daha" / "Farklı bir sweatshirt seç" düğmeleri ve tasarım aracındaki "HANDE300 kodu eklendi" satırı.
// Sepet gerçek sepetle doldurulur; ödemeye gidilmez, sipariş yok. Meta / GA4 / GTM / Shopify analitik istekleri
// kesilir; ekran görüntüsü alınmaz. Sonda sepet ve kodlar temizlenir.
//   NODE_PATH=$(npm root -g) node test/kampanya/kod-onizleme.mjs [tema_id]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const TEMA = process.argv[2] || '209473274142';
const SITE = 'https://jantifox.com';
const KOLEKSIYON = 'tum-urunler-sweatshirt-haric-copy';
const ENGEL = /(facebook\.(net|com)|fbcdn|google-analytics|googletagmanager|analytics\.google|doubleclick|clarity\.ms|hotjar|tiktok|pinterest|snapchat|enhencer|monorail|\/api\/collect|web-pixels|\/wpm@|trekkie)/i;
const V = { maviS: 49661735993630 };
const sonuclar = [];
const yaz = (ad, ok, ayrinti) => { sonuclar.push([ad, ok]); console.log(`${ok ? 'GEÇTİ' : 'KALDI'} ${ad}${ayrinti ? '\n      ' + ayrinti : ''}`); };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const onizleme = (yol) => `${SITE}${yol}${yol.includes('?') ? '&' : '?'}preview_theme_id=${TEMA}`;

const t = await chromium.launch();
const ctx = await t.newContext({ ...devices['iPhone 13'], locale: 'tr-TR' });
await ctx.route(ENGEL, (r) => r.abort());
await ctx.addInitScript(() => { try { sessionStorage.setItem('firstOrderPopupShown_v2', 'true'); } catch (e) {} });
const p = await ctx.newPage();
const hatalar = [];
p.on('pageerror', (e) => hatalar.push(e.message));
let cartIstek = 0;
p.on('request', (r) => { if (/\/cart\.js(\?|$)/.test(new URL(r.url()).pathname + new URL(r.url()).search)) cartIstek++; });

const sepet = () => p.evaluate(() => fetch('/cart.js').then((r) => r.json()));
const kodlar = async () => ((await sepet()).discount_codes || []).map((c) => `${c.code}:${c.applicable ? 'uygun' : 'değil'}`);
const ekle = (items) => p.evaluate((items) => fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items }) }).then((r) => r.json()), items);
const kodYaz = async (kod) => {
  for (let i = 0; i < 3; i++) {
    const r = await p.evaluate((kod) => fetch('/cart/update.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ discount: kod }) }).then(async (r) => ({ durum: r.status, metin: await r.text() })), kod);
    try { return JSON.parse(r.metin); } catch (e) { console.log(`      cart/update.js ${r.durum}: ${r.metin.slice(0, 120).replace(/\s+/g, ' ')}`); }
    await bekle(5000 * (i + 1));
  }
  throw new Error('cart/update.js JSON dönmedi');
};
const temizle = async () => { await p.evaluate(() => fetch('/cart/clear.js', { method: 'POST' })); await kodYaz(''); };
// Önizleme çubuğu ve çerez izni bandı alttaki düğmelerin üstüne biniyor: gizlenir (izin verilmez, yalnızca görünmez)
const onizlemeCubuguGizle = () => p.evaluate(() => {
  const w = document.getElementById('PBarNextFrameWrapper');
  if (w) { try { w.hidePopover(); } catch (e) {} w.style.display = 'none'; }
  const c = document.getElementById('shopify-pc__banner');
  if (c) c.style.display = 'none';
});
const cekmeceAc = async () => {
  await onizlemeCubuguGizle();
  await p.evaluate(() => { const c = document.querySelector('cart-drawer'); if (c && c.open) c.open(); });
  await bekle(1500);
};
// Kutunun durumu: nerede duruyor, rozetler, mesaj
const kutu = (kapsam) => p.evaluate((kapsam) => {
  const k = document.querySelector(kapsam + ' [data-kp-kod]');
  if (!k) return null;
  const sonraki = k.nextElementSibling;
  return {
    sonraki: sonraki ? sonraki.className : null,
    rozetler: [...k.querySelectorAll('[data-kp-kod-liste] li')].map((li) => ({ metin: li.querySelector('span').textContent.trim(), bekliyor: li.classList.contains('kp-kod__kod--bekliyor') })),
    mesaj: k.querySelector('[data-kp-kod-mesaj]').textContent.trim(),
    hataMesaji: k.querySelector('[data-kp-kod-mesaj]').classList.contains('kp-kod__mesaj--hata'),
    yer: k.querySelector('[data-kp-kod-girdi]').getAttribute('placeholder')
  };
}, kapsam);
const kutuBekle = (kapsam, kosul, sure = 15000) => p.waitForFunction(([kapsam, kosul]) => {
  const k = document.querySelector(kapsam + ' [data-kp-kod]');
  if (!k) return false;
  const metin = k.textContent;
  return new RegExp(kosul).test(metin) && !k.querySelector('button[disabled]');
}, [kapsam, kosul], { timeout: sure });
const hediyeSerit = () => p.evaluate(() => {
  const s = document.querySelector('cart-drawer [data-kp-hediye-serit]') || document.querySelector('[data-kp-hediye-serit]');
  return s ? { metin: s.textContent.replace(/\s+/g, ' ').trim(), ayni: !!s.querySelector('[data-kp-hediye-ayni]'), baska: !!s.querySelector('[data-kp-hediye-baska]'), sec: !!s.querySelector('[data-kp-hediye-sec]') } : null;
});

// 0) Temiz başlangıç
await p.goto(onizleme('/'), { waitUntil: 'domcontentloaded', timeout: 60000 });
await temizle();

// 1) Kısa link: /hande → HANDE300 sepete yazılır, Sweatshirt'ler açılır
const yanit = await p.goto(`${SITE}/hande`, { waitUntil: 'domcontentloaded', timeout: 60000 });
const varis = new URL(p.url());
const k1 = await kodlar();
yaz('/hande → Sweatshirt koleksiyonu açıldı, HANDE300 sepette', yanit.ok() && varis.pathname === `/collections/${KOLEKSIYON}` && k1.some((x) => /^HANDE300:/i.test(x)), JSON.stringify({ url: p.url(), kodlar: k1 }));

// Önizlemede (taslak tema) koleksiyon sayfası
await p.goto(onizleme(`/collections/${KOLEKSIYON}`), { waitUntil: 'load', timeout: 60000 });
await p.waitForSelector('[data-kp-kod-kart]', { timeout: 15000 }).catch(() => {});
const vitrin = await p.evaluate(() => {
  const ayar = document.getElementById('kp-kod-ayar');
  const duyuru = [...document.querySelectorAll('.announcement-bar, .announcement-bar__message, [class*="announcement"]')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const kartlar = [...document.querySelectorAll('.card-wrapper')].map((k) => {
    const a = k.querySelector('a.product-link');
    const rozet = k.querySelector('.card__badge');
    const hap = k.querySelector('.kp-kk-rozet');
    const ra = rozet && rozet.getBoundingClientRect(), ha = hap && hap.getBoundingClientRect();
    return {
      ustUste: !!(ra && ha && ra.width && !(ha.right <= ra.left || ra.right <= ha.left || ha.bottom <= ra.top || ra.bottom <= ha.top)),
      urun: a ? a.getAttribute('href').split('/products/')[1].split('?')[0] : null,
      etiket: rozet ? getComputedStyle(rozet, '::before').content : null,
      etiketRenk: rozet ? getComputedStyle(rozet, '::before').backgroundColor : null,
      kod: (k.querySelector('[data-kp-kod-kart]') || {}).textContent || null
    };
  });
  const s = document.querySelector('[data-kp-kod-serit]');
  return {
    tema: Shopify.theme.id,
    ayar: ayar ? JSON.parse(ayar.textContent) : null,
    duyuru: duyuru.find((x) => /2 Sweatshirt Al/.test(x)) || duyuru[0] || null,
    duyuruLink: (() => { const a = [...document.querySelectorAll('a')].find((x) => /2 Sweatshirt Al/.test(x.textContent)); return a ? a.getAttribute('href') : null; })(),
    kartlar,
    // Koleksiyon sayfasında: başlık → ürün butonları → şerit (sayfanın en üstünde değil)
    menu: (() => { const m = document.querySelector('[data-kp-kod-menu]'); return m ? { butonlar: [...m.children].map((x) => x.textContent + (x.getAttribute('aria-current') ? '*' : '')), ikonlu: [...m.children].every((x) => { const i = x.querySelector('svg'); return !!i && i.getBoundingClientRect().width >= 20; }), baslikAltinda: m.previousElementSibling && m.previousElementSibling.matches('.collection-hero__title') } : null; })(),
    // Kampanya şablonu (collection.kampanya): filtre, sıralama ve "Sadece kişiselleştirilebilenler" yok
    filtresiz: !document.getElementById('main-collection-filters') && !document.getElementById('SortBy') && ![...document.querySelectorAll('[data-kp-kk-filtre]')].some((e) => e.offsetParent),
    serit: s ? { metin: s.textContent.replace(/\s+/g, ' ').trim(), menuAltinda: !!(s.previousElementSibling && s.previousElementSibling.matches('[data-kp-kod-menu]')) } : null
  };
});
yaz('taslak tema açıldı, kod ayarı sayfada', vitrin.tema == TEMA && !!vitrin.ayar && vitrin.ayar.vurgu === 'HANDE300' && vitrin.ayar.kartlar.length >= 5, JSON.stringify({ tema: vitrin.tema, ayar: vitrin.ayar }));
yaz('duyuru çubuğu: "2 Sweatshirt Al, 4\'lü Patch Seti Hediye!" → Sweatshirt\'ler', /2 Sweatshirt Al, 4'lü Patch Seti Hediye!/.test(vitrin.duyuru || '') && (vitrin.duyuruLink || '').includes(KOLEKSIYON), JSON.stringify({ duyuru: vitrin.duyuru, link: vitrin.duyuruLink }));
const swKartlar = vitrin.kartlar.filter((k) => /-sweatshirt$/.test(k.urun || ''));
const etiketli = swKartlar.filter((k) => k.etiket === '"2 al, set hediye"' && k.etiketRenk === 'rgb(179, 20, 27)');
yaz('sweatshirt kartlarında kırmızı "2 al, set hediye" etiketi', swKartlar.length >= 5 && etiketli.length === swKartlar.length, JSON.stringify(vitrin.kartlar.map((k) => [k.urun, k.etiket, k.etiketRenk])));
const kodlu = vitrin.kartlar.filter((k) => k.kod);
yaz('linkle gelene kartlarda "HANDE300 ile −300 TL"', kodlu.length === swKartlar.length && kodlu.every((k) => k.kod.trim() === 'HANDE300 ile −300 TL'), JSON.stringify(kodlu.map((k) => [k.urun, k.kod])));
yaz('başlığın altında ikonlu ürün butonları: Sweatshirt seçili, sonra Çanta, T-shirt…', !!vitrin.menu && vitrin.menu.baslikAltinda && vitrin.menu.ikonlu && vitrin.menu.butonlar[0] === 'Sweatshirt*' && vitrin.menu.butonlar[1] === 'Çanta' && vitrin.menu.butonlar.includes('T-shirt') && !vitrin.menu.butonlar.includes('Kıyafet'), JSON.stringify(vitrin.menu));
yaz('Sweatshirts sayfasında filtre ve sıralama yok', vitrin.filtresiz, String(vitrin.filtresiz));
yaz('yeşil şerit: "HANDE300 kodu eklendi." butonların altında', !!vitrin.serit && /HANDE300 kodu eklendi\.\s*Siparişinden 300 TL düşülecek\./.test(vitrin.serit.metin) && vitrin.serit.menuAltinda, JSON.stringify(vitrin.serit));
yaz('kırmızı etiket "Kişiselleştir" etiketiyle üst üste binmiyor', swKartlar.every((k) => !k.ustUste), JSON.stringify(swKartlar.map((k) => [k.urun, k.ustUste])));

await onizlemeCubuguGizle();
await p.click('[data-kp-kod-serit-kapat]');
const kapandi = await p.evaluate(() => { const s = document.querySelector('[data-kp-kod-serit]'); return !s || s.hidden || s.offsetParent === null; });
await p.reload({ waitUntil: 'load' });
// Kart satırları sepet okunduktan sonra çizilir; önce onları bekle (yoksa şerit de henüz çizilmemiş olur, "kapalı" yanlış geçer)
await p.waitForSelector('[data-kp-kod-kart]', { timeout: 15000 }).catch(() => {});
await bekle(500);
const kapaliKaldi = await p.evaluate(() => { const s = document.querySelector('[data-kp-kod-serit]'); return !s || s.hidden || s.offsetParent === null; });
const kartKaldi = await p.locator('[data-kp-kod-kart]').count();
yaz('şerit × ile kapanıyor, yenilemede kapalı kalıyor (kart satırları duruyor)', kapandi && kapaliKaldi && kartKaldi >= 5, JSON.stringify({ kapandi, kapaliKaldi, kartKaldi }));

// 2) 1 sweatshirt: hediye uyarısında iki düğme, çekmecede kod kutusu
await ekle([{ id: V.maviS, quantity: 1 }]);
await p.reload({ waitUntil: 'load' });
await cekmeceAc();
await kutuBekle('cart-drawer', 'HANDE300 kodu eklendi').catch(() => {});
// Boşta sayfa sepeti tekrar tekrar okumamalı: kod kutusu ile hediye uyarısı birbirini tetiklerse sonsuz cart.js döngüsü
// kurulur (Shopify 429 döner). 6 sn boşta: cart.js isteği ve kutu / uyarı yeniden yazımı sayılır
await bekle(2500);
const istekBasi = cartIstek;
const yazim = await p.evaluate(() => new Promise((ok) => {
  let n = 0;
  const g = new MutationObserver((m) => m.forEach((x) => { if (x.target.closest && x.target.closest('[data-kp-kod], [data-kp-hediye-serit]')) n++; x.addedNodes.forEach((d) => { if (d.nodeType === 1 && d.matches('[data-kp-kod], [data-kp-hediye-serit]')) n++; }); }));
  g.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => { g.disconnect(); ok(n); }, 6000);
}));
const bostaIstek = cartIstek - istekBasi;
yaz('boşta döngü yok: 6 sn içinde cart.js isteği ve yeniden yazım yok', bostaIstek === 0 && yazim === 0, JSON.stringify({ cartJs: bostaIstek, yazim }));
let s = await hediyeSerit();
yaz('1 sweatshirt: "Aynısından 1 tane daha" + "Farklı bir sweatshirt seç"', !!s && /1 sweatshirt daha ekle/.test(s.metin) && s.ayni && s.baska && !s.sec, JSON.stringify(s));
let kd = await kutu('cart-drawer');
yaz('çekmece: kod kutusu toplamların üstünde, "✓ HANDE300 kodu eklendi"', !!kd && /cart-drawer__footer/.test(kd.sonraki || '') && kd.rozetler.length === 1 && /HANDE300 kodu eklendi/.test(kd.rozetler[0].metin) && !kd.rozetler[0].bekliyor && kd.yer === 'İndirim kodunu yaz', JSON.stringify(kd));
const tutar1 = await sepet();
yaz('sepet: 1.750 − 300 = 1.450 TL', tutar1.total_price === 145000, JSON.stringify({ ara: tutar1.items_subtotal_price / 100, toplam: tutar1.total_price / 100 }));

// 3) Farklı bir sweatshirt seç: renk listesi
await onizlemeCubuguGizle();
await p.click('cart-drawer [data-kp-hediye-baska]');
await p.waitForSelector('.kp-sw-secim:not([hidden]) .kp-sw-satir', { timeout: 15000 }).catch(() => {});
const liste = await p.evaluate(() => ({
  baslik: (document.getElementById('kp-sw-baslik') || {}).textContent,
  rol: (document.querySelector('.kp-sw-secim .kp-hediye-secim__kutu') || { getAttribute: () => null }).getAttribute('role'),
  satirlar: [...document.querySelectorAll('.kp-sw-secim .kp-sw-satir')].map((a) => ({ ad: a.querySelector('.kp-sw-satir__ad').textContent.trim(), href: a.getAttribute('href'), fiyat: a.querySelector('.kp-sw-satir__fiyat').textContent.trim() }))
}));
yaz('renk listesi: "2. sweatshirt\'ünü seç", 5 renk, tasarım aracına gidiyor, Mavi "Sepetinde var"',
  liste.baslik === "2. sweatshirt'ünü seç" && liste.rol === 'dialog' && liste.satirlar.length >= 5 && liste.satirlar.every((x) => /^\/products\/[a-z-]+-sweatshirt\?kisisellestir=1$/.test(x.href)) && liste.satirlar.some((x) => /Mavi/i.test(x.ad) && /Sepetinde var/.test(x.ad)),
  JSON.stringify(liste));
await p.keyboard.press('Escape');
await bekle(300);
const listeKapandi = await p.evaluate(() => document.querySelector('.kp-sw-secim').hidden && !document.documentElement.classList.contains('kp-hediye-acik'));
yaz('renk listesi Escape ile kapanıyor', listeKapandi);

// 4) Aynısından 1 tane daha
await onizlemeCubuguGizle();
await p.click('cart-drawer [data-kp-hediye-ayni]');
await p.waitForFunction(() => { const s = document.querySelector('cart-drawer [data-kp-hediye-serit]'); return s && /2 sweatshirt aldın/.test(s.textContent); }, null, { timeout: 15000 }).catch(() => {});
const c2 = await sepet();
s = await hediyeSerit();
const mavi = c2.items.filter((i) => i.variant_id === V.maviS).reduce((a, i) => a + i.quantity, 0);
yaz('"Aynısından 1 tane daha": 2 Mavi, uyarı "2 sweatshirt aldın" + Hediyeni seç', mavi === 2 && !!s && /2 sweatshirt aldın/.test(s.metin) && s.sec, JSON.stringify({ mavi, serit: s, toplam: c2.total_price / 100 }));

// 5) Kod kutusu: kaldır, küçük harfle geri ekle, yanlış kod
await kutuBekle('cart-drawer', 'HANDE300 kodu eklendi').catch(() => {});
await onizlemeCubuguGizle();
await p.click('cart-drawer [data-kp-kod-kaldir="HANDE300"]');
await kutuBekle('cart-drawer', 'HANDE300 kodu kaldırıldı').catch(() => {});
kd = await kutu('cart-drawer');
let k5 = await kodlar();
yaz('Kaldır: HANDE300 sepetten çıktı, "kaldırıldı" mesajı', k5.length === 0 && !!kd && kd.rozetler.length === 0 && /HANDE300 kodu kaldırıldı/.test(kd.mesaj), JSON.stringify({ kodlar: k5, kutu: kd }));

await p.fill('cart-drawer [data-kp-kod-girdi]', 'hande300');
await p.click('cart-drawer [data-kp-kod-uygula]');
await kutuBekle('cart-drawer', 'HANDE300 kodu eklendi\\.').catch(() => {});
kd = await kutu('cart-drawer');
k5 = await kodlar();
yaz('küçük harfle "hande300" → "HANDE300 kodu eklendi."', k5.length === 1 && /:uygun$/.test(k5[0]) && !!kd && /HANDE300 kodu eklendi\./.test(kd.mesaj) && !kd.hataMesaji && kd.rozetler.length === 1 && !kd.rozetler[0].bekliyor, JSON.stringify({ kodlar: k5, kutu: kd }));

await p.fill('cart-drawer [data-kp-kod-girdi]', 'YANLISKOD');
await p.press('cart-drawer [data-kp-kod-girdi]', 'Enter');
await kutuBekle('cart-drawer', 'YANLISKOD sepetine şu an uygulanmıyor\\.').catch(() => {});
kd = await kutu('cart-drawer');
k5 = await kodlar();
const c5 = await sepet();
yaz('yanlış kod: gri rozet + uyarı, HANDE300 yine uygulanıyor', !!kd && kd.hataMesaji && kd.rozetler.length === 2 && kd.rozetler.some((r) => r.bekliyor && /YANLISKOD/.test(r.metin)) && kd.rozetler.some((r) => !r.bekliyor && /HANDE300 kodu eklendi/.test(r.metin)) && k5.some((x) => /^HANDE300:uygun$/i.test(x)) && c5.total_price === c5.items_subtotal_price - 30000,
  JSON.stringify({ kodlar: k5, kutu: kd, ara: c5.items_subtotal_price / 100, toplam: c5.total_price / 100 }));
await onizlemeCubuguGizle();
await p.click('cart-drawer [data-kp-kod-kaldir="YANLISKOD"]');
await kutuBekle('cart-drawer', 'YANLISKOD kodu kaldırıldı').catch(() => {});
k5 = await kodlar();
yaz('yanlış kod kaldırıldı, HANDE300 kaldı', k5.length === 1 && /^HANDE300:uygun$/i.test(k5[0]), JSON.stringify(k5));

// 6) Sepet sayfası
await p.goto(onizleme('/cart'), { waitUntil: 'load', timeout: 60000 });
await kutuBekle('#main-cart-footer', 'HANDE300 kodu eklendi').catch(() => {});
const ks = await kutu('#main-cart-footer');
const seritSepette = await p.evaluate(() => !!document.querySelector('[data-kp-kod-serit]:not([hidden])'));
yaz('sepet sayfası: kod kutusu tutarların üstünde, yeşil şerit yok', !!ks && /js-contents/.test(ks.sonraki || '') && ks.rozetler.length === 1 && /HANDE300 kodu eklendi/.test(ks.rozetler[0].metin) && !seritSepette, JSON.stringify({ kutu: ks, seritSepette }));

// 7) Tasarım aracı: HANDE300 sepetteyken boş sepetle Bej sweatshirt tasarımı
await temizle();
await kodYaz('HANDE300');
await p.goto(onizleme('/products/bej-sweatshirt?kisisellestir=1'), { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForFunction(() => document.documentElement.classList.contains('kp-kilit'), null, { timeout: 30000 }).catch(() => {});
await p.waitForFunction(() => { const l = document.querySelector('[data-kp-kpanel-liste]'); return l && /HANDE300 kodu eklendi/.test(l.textContent); }, null, { timeout: 30000 }).catch(() => {});
await p.waitForFunction(() => { const k = document.querySelector('[data-kp-alt-kod]'); return k && !k.hidden; }, null, { timeout: 15000 }).catch(() => {});
const editor = await p.evaluate(() => ({
  toplam: (document.querySelector('[data-kp-toplam]') || {}).textContent || null,
  altKod: (() => { const k = document.querySelector('[data-kp-alt-kod]'); return k && !k.hidden ? k.textContent : null; })(),
  liste: [...document.querySelectorAll('[data-kp-kpanel-liste] li')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
  ust: (document.querySelector('[data-kp-serit-sol]') || {}).textContent || null
}));
yaz('tasarım aracı: fiyat 1.450 TL, altında "✓ HANDE300 kodu eklendi"; listede −300 TL', /1\.450 TL/.test(editor.toplam || '') && editor.altKod === '✓ HANDE300 kodu eklendi' && editor.liste.some((x) => /HANDE300 kodu eklendi\s*−\s*300/.test(x)), JSON.stringify(editor));

// Temizlik
await p.goto(onizleme('/'), { waitUntil: 'domcontentloaded', timeout: 60000 });
await temizle();
const son = await sepet();
yaz('temizlik: sepet ve kodlar boş', son.item_count === 0 && (son.discount_codes || []).length === 0, JSON.stringify({ adet: son.item_count, kodlar: son.discount_codes }));
console.log('      sayfa hataları:', JSON.stringify(hatalar.slice(0, 8)));
await t.close();
const kalan = sonuclar.filter((x) => !x[1]);
console.log(`\n${sonuclar.length - kalan.length}/${sonuclar.length} geçti${kalan.length ? ' · kalan: ' + kalan.map((x) => x[0]).join(' | ') : ''}`);
process.exit(kalan.length ? 1 : 0);
