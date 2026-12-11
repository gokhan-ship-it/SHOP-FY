// Çevrimdışı: hediye seçim penceresinde "4 patch'ini seç" → Desenler | Harfler | Rakamlar, aynı harfi tekrar seçme,
// alttaki 4 kutucuk (çıkarma), sepete eklenen özellikler ve dar ekran yerleşimi. Mağazaya istek atmaz: sayfa, ürün
// listeleri, sepet ve görseller sahte bir adresten (magaza.test) verilir; /cart/add.js isteği yakalanır, hiçbir yere gitmez.
// Çalıştır: node test/kampanya/hediye-harf.mjs
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const kok = new URL('../../', import.meta.url).pathname;
const js = fs.readFileSync(kok + 'assets/kisisel-hediye.js', 'utf8');
const liquid = fs.readFileSync(kok + 'snippets/kisisel-hediye.liquid', 'utf8');
const css = liquid.slice(liquid.indexOf('<style>') + 7, liquid.indexOf('</style>'));
if (/\{[{%]/.test(css)) throw new Error('İlk <style> bloğunda Liquid var; test onu işleyemez');

const SITE = 'https://magaza.test';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFklEQVR42mNk+M9Qz0AEYBxVSF+FAP0GD/0vXdZpAAAAAElFTkSuQmCC', 'base64');
const img = (ad) => ({ src: `${SITE}/img/${encodeURIComponent(ad)}.png?v=1`, variant_ids: [] });
let sira = 1000;
const urun = (title, tags, varyantlar, secenek = 'Title') => {
  const id = ++sira;
  const variants = varyantlar.map((v) => ({ id: ++sira, title: v.t, option1: v.t, available: v.a !== false, price: '150.00', featured_image: v.g === false ? null : { src: img(`${title}-${v.t}`).src } }));
  return { id, title, handle: title.toLowerCase().replace(/\W+/g, '-'), tags, options: [{ name: secenek, position: 1, values: varyantlar.map((v) => v.t) }], variants, images: [img(title)] };
};
const desenAdlari = ['Snowy Dog', 'Ski Bolt', 'Snow Smile', 'Manifest It:Pink', 'Good Luck', 'Donut Planet', 'Volleyball Love', 'Roller Skate', 'Eggcellent', 'Adventurer', 'Havalı Kedi Patch', 'Futbol Topu Patch', 'Kurbağa', 'Kapibara', 'Yıldız Patch', 'Octopus', 'Aksolotl', 'Kaykay', 'Meteor', 'Siyah Kalp Patch'];
const harfler = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const piramit = ['Mavi A', 'Pembe A', 'Turuncu A', 'Antrasit B', 'Beyaz C', 'Mavi D', 'Yeşil E', 'Turkuaz E', 'Turuncu E', 'Antrasit F', 'Sarı G', 'Mavi H', 'Yeşil I', 'Pembe I', 'Turuncu I', 'Sarı J', 'Beyaz K', 'Pembe L', 'Haki L', 'Kırmızı M', 'Saks M', 'Mavi N', 'Turuncu N', 'Mavi O', 'Antrasit P', 'Turkuaz P', 'Mavi Q', 'Kırmızı R', 'Saks R', 'Mavi S', 'Antrasit T', 'Kırmızı U', 'Yeşil V', 'Pembe V', 'Antrasit W', 'Sarı X', 'Mavi Y', 'Pembe Y', 'Antrasit Z'];
const patchUrunleri = [
  ...desenAdlari.slice(0, 10).map((t) => urun(t, ['giftpatch', 'patch'], [{ t: 'Default Title' }])),
  // Mağazadaki sıra: Piramit, Cool'dan önce gelir; pencerede düz A–Z (Cool) önce gösterilmeli
  urun('Piramit Alfabe Patch', ['giftpatch', 'janti alfabeler', 'patch'], piramit.map((t) => ({ t })), 'Harfler'),
  urun('Cool Alfabe Patch', ['cool alfabe', 'giftpatch', 'patch'], harfler.map((t) => ({ t, a: t !== 'Q' })), 'Harfler'),
  ...desenAdlari.slice(10).map((t) => urun(t, ['giftpatch', 'patch'], [{ t: 'Default Title' }])),
  urun('Janti Rakam Patch', ['giftpatch', 'janti rakamlar', 'patch'], '0123456789'.split('').map((t) => ({ t, g: t !== '5' })), 'Rakamlar'),
  urun('Renkli Kapüşon Patch', ['giftpatch', 'patch'], [{ t: 'Kırmızı' }, { t: 'Mavi' }], 'Renk'), // harf/rakam değil: listede olmamalı
  urun('Stokta Yok Patch', ['giftpatch', 'patch'], [{ t: 'Default Title', a: false }]),
  urun('Etiketsiz Patch', ['patch'], [{ t: 'Default Title' }])
];
const setUrunleri = ['Hearts Patch Seti', 'Cuties Patch Seti', 'Gamer Zone Patch Seti'].map((t) => urun(t, ['patch-set'], [{ t: 'Default Title' }]));
const KENDI = { urun: 16166267224350, varyant: 61403466826014, fiyat: 150000, gorsel: '' };
const ayar = { adet: 2, indirim: "2 Sweatshirt Al, 4'lü Patch Seti Hediye", sweatshirtler: [1, 2], sweatshirtUrl: '/collections/sw', sweatshirtKoleksiyon: 'sw', setler: setUrunleri.map((p) => p.id), setKoleksiyon: 'patch-setleri', patchKoleksiyon: 'janti-patchler', patchEtiket: 'giftpatch', kendiSet: KENDI, metin: {} };
const sepet = { items: [{ key: 'a:1', product_id: 1, variant_id: 11, quantity: 1, properties: {}, line_level_discount_allocations: [] }, { key: 'b:1', product_id: 2, variant_id: 21, quantity: 1, properties: {}, line_level_discount_allocations: [] }] };
const sayfa = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:Arial,sans-serif}</style>
<script type="application/json" id="kp-hediye-ayar">${JSON.stringify(ayar)}</script><style>${css}</style></head>
<body><cart-drawer class="active"><cart-drawer-items><p>Sepet</p></cart-drawer-items></cart-drawer><script src="/assets/kisisel-hediye.js" defer></script></body></html>`;

const disari = [];
let eklenen = null;
async function sahte(p) {
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== SITE) { disari.push(u.href); return r.abort(); }
    const yol = u.pathname;
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (yol === '/') return r.fulfill({ status: 200, contentType: 'text/html', body: sayfa });
    if (yol === '/assets/kisisel-hediye.js') return r.fulfill({ status: 200, contentType: 'application/javascript', body: js });
    if (yol === '/cart.js') return json(sepet);
    if (yol === '/collections/janti-patchler/products.json') return json({ products: patchUrunleri });
    if (yol === '/collections/patch-setleri/products.json') return json({ products: setUrunleri });
    if (yol === '/cart/add.js') { eklenen = JSON.parse(r.request().postData() || 'null'); return json({ items: [] }); }
    if (yol.startsWith('/img/')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    if (u.searchParams.get('sections')) return json({});
    return r.fulfill({ status: 404, body: '' });
  });
}

const sonuclar = [];
const yaz = (ad, ok, ek) => { sonuclar.push([ad, ok]); console.log(`${ok ? 'GEÇTİ' : 'KALDI'}  ${ad}${ek ? '  ' + ek : ''}`); };
const b = await chromium.launch();

async function ac(en, boy) {
  const p = await b.newPage({ viewport: { width: en, height: boy }, hasTouch: en < 750, isMobile: en < 750 });
  const hatalar = [];
  p.on('pageerror', (e) => hatalar.push(String(e)));
  await sahte(p);
  await p.goto(SITE + '/');
  await p.waitForSelector('[data-kp-hediye-sec]', { timeout: 5000 });
  await p.click('[data-kp-hediye-sec]');
  await p.waitForSelector('.kp-hediye-secim:not([hidden]) [data-kp-hediye-set]', { timeout: 5000 });
  await p.click('[data-kp-hediye-sekme="kendi"]');
  await p.waitForSelector('[data-kp-hediye-patch]', { timeout: 5000 });
  return { p, hatalar };
}
const durumu = (p) => p.evaluate(() => ({
  sayac: document.querySelector('[data-kp-hediye-sayac]').textContent,
  hata: document.querySelector('[data-kp-hediye-hata]').textContent,
  ekle: !document.querySelector('[data-kp-hediye-ekle]').disabled,
  tepsi: [...document.querySelectorAll('[data-kp-hediye-tepsi] > li')].map((li) => { const b = li.querySelector('[data-kp-hediye-cikar]'); return b ? b.getAttribute('aria-label').replace(/^\d+\. patch: | \(çıkar\)$/g, '') : '–'; }),
  rozet: Object.fromEntries([...document.querySelectorAll('[data-kp-hediye-patch][aria-pressed="true"]')].map((b) => [b.getAttribute('data-ad'), b.querySelector('.kp-hediye-kart__sira').textContent]))
}));
const harfKarti = (p, grup, isaret) => p.locator(`[data-kp-hediye-panel]:not([hidden]) .kp-hediye-kart--harf[data-ad="${grup} – ${isaret}"]`);

/* ---------- 390 × 844 (telefon) ---------- */
{
  const { p, hatalar } = await ac(390, 844);
  const ilk = await p.evaluate(() => ({
    turler: [...document.querySelectorAll('[data-kp-hediye-tur]')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
    gorunenPanel: [...document.querySelectorAll('[data-kp-hediye-panel]')].filter((x) => !x.hidden).map((x) => x.getAttribute('data-kp-hediye-panel')),
    desen: document.querySelectorAll('[data-kp-hediye-panel="desen"] [data-kp-hediye-patch]').length,
    tumAdlar: [...document.querySelectorAll('[data-kp-hediye-patch]')].map((b) => b.getAttribute('data-ad')),
    alt: document.querySelector('.kp-hediye-secim__alt').textContent
  }));
  const yabanci = ilk.tumAdlar.filter((a) => /Kapüşon|Stokta Yok|Etiketsiz/.test(a));
  yaz('sekme açılınca: Desenler | Harfler | Rakamlar, Desenler seçili ve yalnız o görünüyor', ilk.turler.join() === 'Desenler*,Harfler,Rakamlar' && ilk.gorunenPanel.join() === 'desen' && ilk.desen === 20, JSON.stringify({ turler: ilk.turler, panel: ilk.gorunenPanel, desen: ilk.desen }));
  yaz('listede olmaması gerekenler yok (renk varyantlı, stoksuz, etiketsiz)', yabanci.length === 0, JSON.stringify(yabanci));
  yaz('alt başlık harf ve rakamı anıyor', /harf/.test(ilk.alt) && /rakam/.test(ilk.alt), ilk.alt);
  let d = await durumu(p);
  yaz('başlangıç: 0 / 4, 4 boş kutucuk, buton kapalı', /^0 \/ 4/.test(d.sayac) && d.tepsi.join() === '–,–,–,–' && !d.ekle, JSON.stringify(d));

  // Eski testteki akış: ilk 5 desen → 4 seçili, 5.'de uyarı
  const kartlar = p.locator('[data-kp-hediye-patch]');
  for (let i = 0; i < 5; i++) await kartlar.nth(i).click();
  d = await durumu(p);
  yaz('desen: en fazla 4, sayaç 4 / 4, buton açık, uyarı', Object.keys(d.rozet).length === 4 && /4 \/ 4/.test(d.sayac) && d.ekle && /En fazla 4/.test(d.hata), JSON.stringify(d));
  await kartlar.nth(1).click();
  d = await durumu(p);
  yaz('desen ikinci dokunuşta çıkar, sıralar kayar', /^3 \/ 4/.test(d.sayac) && d.tepsi.join() === 'Snowy Dog,Snow Smile,Manifest It:Pink,–' && d.rozet['Snow Smile'] === '2' && !d.hata, JSON.stringify(d));
  // Kutucuklardan hepsini çıkar
  for (let i = 0; i < 3; i++) await p.click('[data-kp-hediye-cikar="0"]');
  d = await durumu(p);
  yaz('alttaki kutucuğa dokununca çıkar', /^0 \/ 4/.test(d.sayac) && d.tepsi.join() === '–,–,–,–' && !Object.keys(d.rozet).length, JSON.stringify(d));

  // Harfler
  await p.click('[data-kp-hediye-tur="harf"]');
  const harf = await p.evaluate(() => {
    const pn = document.querySelector('[data-kp-hediye-panel="harf"]');
    const izg = pn.querySelector('.kp-hediye-secim__izgara--harf');
    const kart = izg.querySelector('.kp-hediye-kart');
    return {
      gorunen: !pn.hidden && document.querySelector('[data-kp-hediye-panel="desen"]').hidden,
      gruplar: [...pn.querySelectorAll('.kp-hediye-grup')].map((h) => h.textContent),
      adet: [...pn.querySelectorAll('.kp-hediye-secim__izgara--harf')].map((u) => u.children.length),
      ipucu: (pn.querySelector('.kp-hediye-ipucu') || {}).textContent || '',
      sutun: getComputedStyle(izg).gridTemplateColumns.split(' ').length,
      kartEn: Math.round(kart.getBoundingClientRect().width),
      piramitEtiket: pn.querySelector('[data-ad="Piramit Alfabe – Kırmızı M"] .kp-hediye-kart__harf').textContent,
      piramitTasma: [...pn.querySelectorAll('.kp-hediye-kart--harf')].some((b) => b.scrollWidth > b.clientWidth + 1),
      etiket: kart.getAttribute('aria-label')
    };
  });
  yaz('Harfler: önce Cool Alfabe (A–Z, stoksuz Q yok), sonra Piramit Alfabe (renkli, 39)', harf.gorunen && harf.gruplar.join('|') === 'Cool Alfabe|Piramit Alfaberenkli' && harf.adet.join() === '25,39', JSON.stringify(harf));
  yaz('harf ızgarası telefonda en az 5 sütun, kutu ≥ 56 px, Piramit etiketi "M + Kırmızı", taşma yok', harf.sutun >= 5 && harf.kartEn >= 56 && harf.piramitEtiket === 'MKırmızı' && !harf.piramitTasma && harf.etiket === 'Cool Alfabe – A', JSON.stringify({ sutun: harf.sutun, kartEn: harf.kartEn, etiket: harf.piramitEtiket }));
  yaz('harf ipucu: aynı harfi tekrar seçebilme ve çıkarma anlatılıyor', /birden çok/.test(harf.ipucu) && /kutucu/.test(harf.ipucu), harf.ipucu);

  // ANNA
  for (const h of ['A', 'N', 'N', 'A']) await harfKarti(p, 'Cool Alfabe', h).click();
  d = await durumu(p);
  yaz('aynı harf iki kez: ANNA → 4 / 4, rozetler ×2, kutucuklar sırayla', /4 \/ 4/.test(d.sayac) && d.ekle && d.rozet['Cool Alfabe – A'] === '×2' && d.rozet['Cool Alfabe – N'] === '×2' && d.tepsi.join() === 'Cool Alfabe – A,Cool Alfabe – N,Cool Alfabe – N,Cool Alfabe – A', JSON.stringify(d));
  await harfKarti(p, 'Cool Alfabe', 'B').click();
  d = await durumu(p);
  yaz('5. harfte uyarı, seçim değişmez', /En fazla 4/.test(d.hata) && d.tepsi.length === 4 && !('Cool Alfabe – B' in d.rozet), d.hata);
  await p.click('[data-kp-hediye-cikar="1"]');
  d = await durumu(p);
  yaz('ortadaki kutucuk çıkınca: A N A, rozetler ×2 / 2', /^3 \/ 4/.test(d.sayac) && d.tepsi.join() === 'Cool Alfabe – A,Cool Alfabe – N,Cool Alfabe – A,–' && d.rozet['Cool Alfabe – A'] === '×2' && d.rozet['Cool Alfabe – N'] === '2' && !d.hata, JSON.stringify(d));

  // Yapışkan tür düğmeleri: içerik kayınca üstte kalmalı
  const yapiskan = await p.evaluate(() => {
    const ic = document.querySelector('[data-kp-hediye-icerik]');
    ic.scrollTop = 600;
    const r = document.querySelector('.kp-hediye-turler').getBoundingClientRect();
    const ir = ic.getBoundingClientRect();
    return { fark: Math.round(r.top - ir.top), kaydi: ic.scrollTop };
  });
  yaz('içerik kayınca Desenler/Harfler/Rakamlar üstte kalıyor', yapiskan.kaydi > 0 && Math.abs(yapiskan.fark) <= 1, JSON.stringify(yapiskan));

  // Rakamlar: türe geçince en üste kayar; görseli olmayan rakam (5) yine görünür (ürün görseli)
  await p.click('[data-kp-hediye-tur="rakam"]');
  const rakam = await p.evaluate(() => {
    const pn = document.querySelector('[data-kp-hediye-panel="rakam"]');
    return { gorunen: !pn.hidden, adet: pn.querySelectorAll('[data-kp-hediye-patch]').length, ust: document.querySelector('[data-kp-hediye-icerik]').scrollTop, besGorsel: !!pn.querySelector('[data-ad="Janti Rakam – 5"] img'), grup: pn.querySelector('.kp-hediye-grup').textContent };
  });
  yaz('Rakamlar: Janti Rakam 0–9, üste kaydı', rakam.gorunen && rakam.adet === 10 && rakam.ust === 0 && rakam.besGorsel && rakam.grup === 'Janti Rakam', JSON.stringify(rakam));
  await harfKarti(p, 'Janti Rakam', '7').click();
  d = await durumu(p);
  yaz('harf + rakam karışık: A N A 7', /4 \/ 4/.test(d.sayac) && d.tepsi.join() === 'Cool Alfabe – A,Cool Alfabe – N,Cool Alfabe – A,Janti Rakam – 7', JSON.stringify(d.tepsi));

  // Yerleşim: yatay taşma yok, alt çubuk 2 satır (kutucuklar + sayaç, altında tam genişlik buton)
  const yer = await p.evaluate(() => {
    const kutu = document.querySelector('.kp-hediye-secim__kutu');
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const t = r('[data-kp-hediye-tepsi]'), s = r('[data-kp-hediye-sayac]'), e = r('[data-kp-hediye-ekle]'), c = r('[data-kp-hediye-cubuk]'), ic = r('[data-kp-hediye-icerik]');
    const goz = r('.kp-hediye-tepsi__goz');
    return { tasma: kutu.scrollWidth > kutu.clientWidth || document.documentElement.scrollWidth > innerWidth, tepsiSayacAyniSatir: Math.abs(t.top - s.top) < 30, butonAltta: e.top >= t.bottom, butonEn: Math.round(e.width), cubukEn: Math.round(c.width), gozEn: Math.round(goz.width), butonBoy: Math.round(e.height), cubukBoy: Math.round(c.height), icerikBoy: Math.round(ic.height) };
  });
  yaz('390 px: taşma yok, kutucuk 44 px, buton tam genişlik ve ≥ 44 px', !yer.tasma && yer.tepsiSayacAyniSatir && yer.butonAltta && yer.butonEn >= yer.cubukEn - 34 && yer.gozEn === 44 && yer.butonBoy >= 44, JSON.stringify(yer));

  // Sekme değişince seçim ve tür korunur
  await p.click('[data-kp-hediye-sekme="set"]');
  const setteCubuk = await p.evaluate(() => document.querySelector('[data-kp-hediye-cubuk]').hidden);
  await p.click('[data-kp-hediye-sekme="kendi"]');
  await p.waitForSelector('[data-kp-hediye-panel="rakam"]:not([hidden])', { timeout: 3000 }).catch(() => {});
  d = await durumu(p);
  const tur = await p.evaluate(() => document.querySelector('[data-kp-hediye-tur][aria-pressed="true"]').textContent);
  yaz('Hazır setler sekmesine gidip dönünce seçim ve tür korunuyor', setteCubuk && /4 \/ 4/.test(d.sayac) && tur === 'Rakamlar', JSON.stringify({ setteCubuk, sayac: d.sayac, tur }));

  // Sepete ekle: istek yakalanır, mağazaya gitmez
  await p.click('[data-kp-hediye-ekle]');
  await p.waitForFunction(() => document.querySelector('.kp-hediye-secim').hidden, null, { timeout: 3000 }).catch(() => {});
  const k = eklenen && eklenen.items && eklenen.items[0];
  const o = (k && k.properties) || {};
  yaz('sepete eklenen: Kendi 4\'lü set, Patch 1..4 sırayla, aynı harf iki kez, varyantlar virgüllü',
    !!k && k.id === KENDI.varyant && k.quantity === 1 && [o['Patch 1'], o['Patch 2'], o['Patch 3'], o['Patch 4']].join('|') === 'Cool Alfabe – A|Cool Alfabe – N|Cool Alfabe – A|Janti Rakam – 7' &&
    o.Kampanya === '2 sweatshirt alana hediye' && o._patch_varyantlari.split(',').length === 4 && o._patch_varyantlari.split(',')[0] === o._patch_varyantlari.split(',')[2],
    JSON.stringify(k));

  // Yeniden açınca sıfırlanır ve Desenler'den başlar
  await p.click('[data-kp-hediye-sec]');
  await p.click('[data-kp-hediye-sekme="kendi"]');
  await p.waitForSelector('[data-kp-hediye-panel="desen"]:not([hidden])', { timeout: 3000 }).catch(() => {});
  d = await durumu(p);
  yaz('pencere yeniden açılınca seçim sıfır, Desenler', /^0 \/ 4/.test(d.sayac) && await p.evaluate(() => !document.querySelector('[data-kp-hediye-panel="desen"]').hidden), d.sayac);

  // Klavye: kutucukta Enter → çıkar, odak başka kutucuğa geçer; Escape → pencere kapanır
  await p.click('[data-kp-hediye-tur="harf"]');
  for (const h of ['E', 'C', 'E']) await harfKarti(p, 'Cool Alfabe', h).click();
  await p.focus('[data-kp-hediye-cikar="2"]');
  await p.keyboard.press('Enter');
  const odak = await p.evaluate(() => ({ cikar: document.activeElement.getAttribute('data-kp-hediye-cikar'), tepsi: [...document.querySelectorAll('[data-kp-hediye-cikar]')].length }));
  await p.keyboard.press('Enter');
  const odak2 = await p.evaluate(() => document.activeElement.getAttribute('data-kp-hediye-cikar'));
  yaz('klavyeyle çıkarınca odak kaybolmuyor', odak.cikar === '1' && odak.tepsi === 2 && odak2 === '0', JSON.stringify({ odak, odak2 }));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(100);
  yaz('Escape pencereyi kapatıyor', await p.evaluate(() => document.querySelector('.kp-hediye-secim').hidden));
  yaz('sayfa hatası yok (390)', hatalar.length === 0, JSON.stringify(hatalar));
  await p.close();
}

/* ---------- 360 × 640 (küçük telefon) ---------- */
{
  const { p, hatalar } = await ac(360, 640);
  await p.click('[data-kp-hediye-tur="harf"]');
  for (const h of ['A', 'B', 'C', 'D']) await harfKarti(p, 'Cool Alfabe', h).click();
  const yer = await p.evaluate(() => {
    const kutu = document.querySelector('.kp-hediye-secim__kutu');
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const izg = document.querySelector('[data-kp-hediye-panel="harf"] .kp-hediye-secim__izgara--harf');
    const turler = [...document.querySelectorAll('.kp-hediye-tur')].map((b) => b.scrollWidth <= b.clientWidth);
    return { tasma: kutu.scrollWidth > kutu.clientWidth || document.documentElement.scrollWidth > innerWidth, sutun: getComputedStyle(izg).gridTemplateColumns.split(' ').length, icerikBoy: Math.round(r('[data-kp-hediye-icerik]').height), cubukBoy: Math.round(r('[data-kp-hediye-cubuk]').height), tepsiSag: Math.round(r('[data-kp-hediye-tepsi]').right), sayacSag: Math.round(r('[data-kp-hediye-sayac]').right), turlerSigiyor: turler.every(Boolean), butonGorunur: r('[data-kp-hediye-ekle]').bottom <= innerHeight };
  });
  yaz('360 × 640: taşma yok, en az 5 sütun, içerik alanı ≥ 280 px, buton ekranda', !yer.tasma && yer.sutun >= 5 && yer.icerikBoy >= 280 && yer.turlerSigiyor && yer.butonGorunur && yer.sayacSag <= 360 - 16, JSON.stringify(yer));
  yaz('sayfa hatası yok (360)', hatalar.length === 0, JSON.stringify(hatalar));
  await p.close();
}

/* ---------- 1280 × 800 (masaüstü) ---------- */
{
  const { p, hatalar } = await ac(1280, 800);
  const yer = await p.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const t = r('[data-kp-hediye-tepsi]'), e = r('[data-kp-hediye-ekle]');
    return { tekSatir: Math.abs((t.top + t.bottom) / 2 - (e.top + e.bottom) / 2) < 4, butonEn: Math.round(e.width) };
  });
  yaz('masaüstü: kutucuklar, sayaç ve buton tek satırda', yer.tekSatir && yer.butonEn < 300, JSON.stringify(yer));
  yaz('sayfa hatası yok (masaüstü)', hatalar.length === 0, JSON.stringify(hatalar));
  await p.close();
}

await b.close();
yaz('mağazaya / dışarıya istek yok', disari.length === 0, JSON.stringify(disari.slice(0, 3)));
const kalan = sonuclar.filter((x) => !x[1]);
console.log(`\n${sonuclar.length - kalan.length}/${sonuclar.length} geçti${kalan.length ? ' · kalan: ' + kalan.map((x) => x[0]).join(' | ') : ''}`);
process.exit(kalan.length ? 1 : 0);
