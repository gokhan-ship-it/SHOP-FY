/*
 * "2 sweatshirt al, patch seti hediye" kampanyası (snippets/kisisel-hediye.liquid).
 * - Sepet çekmecesinde ve sepet sayfasında uyarı:
 *     1 sweatshirt varken  → "1 sweatshirt daha ekle, bir patch seti hediye!" + [Aynısından 1 tane daha]
 *                            [Farklı bir sweatshirt seç]. "Aynısından": sepetteki sweatshirt'ün (tasarımlıysa bütün
 *                            grubun) adedi 1 artar. "Farklı": sweatshirt listesi; seçilen ürünün sayfası tasarım aracı
 *                            açık gelir (?kisisellestir=1).
 *     2 sweatshirt varken  → "2 sweatshirt aldın: bir patch seti hediye!" + [Hediyeni seç]
 *     hediye uygulanınca   → "Hediye patch setin sepette ✓"
 * - Hediye seçim penceresi: hazır patch setleri ya da "Kendi 4'lü Patch Setin" (4 patch'i müşteri seçer; seçilenler
 *   sipariş satırına "Patch 1..4" olarak yazılır, atölye oradan görür). Kendi setinde üç tür: Desenler (tek varyantlı
 *   patch'ler), Harfler (Cool Alfabe, Piramit Alfabe varyantları) ve Rakamlar (Janti Rakam varyantları). Harf ve rakam
 *   aynısından birden çok kez seçilebilir (isim, numara); seçilenler alttaki 4 kutucukta sırasıyla durur, kutucuğa
 *   dokununca çıkar.
 * - Hediyeyi Shopify'daki otomatik indirim verir; uygulanıp uygulanmadığı sepetteki indirim satırından okunur
 *   (indirimin adı tema ayarında). Sepette hazır set varken hediye uygulanmıyorsa (indirim kapalı) uyarı gösterilmez.
 * - Tasarım aracı kampanya satırını window.KisiselHediye.editorSatiri() ile alır.
 */
(function () {
  'use strict';
  if (window.KisiselHediye) return;
  var ayarEl = document.getElementById('kp-hediye-ayar');
  if (!ayarEl) return;
  var A;
  try { A = JSON.parse(ayarEl.textContent); } catch (e) { return; }
  var ADET = Math.max(1, parseInt(A.adet, 10) || 2);
  // Tema ayarı boşsa varsayılan metinler
  A.metin = A.metin || {};
  if (!A.metin.az) A.metin.az = '{kalan} sweatshirt daha ekle, bir patch seti hediye!';
  if (!A.metin.hazir) A.metin.hazir = '{adet} sweatshirt aldın: bir patch seti hediye!';
  if (!A.metin.tamam) A.metin.tamam = 'Hediye patch setin sepette ✓';
  var KAMPANYA = ADET + ' sweatshirt alana hediye';

  var sweatshirt = {};
  (A.sweatshirtler || []).forEach(function (id) { sweatshirt[String(id)] = true; });
  var setUrun = {};
  (A.setler || []).forEach(function (id) { setUrun[String(id)] = true; });
  if (A.kendiSet) setUrun[String(A.kendiSet.urun)] = true;

  var durum = { yuklendi: false, sweatshirt: 0, setVar: false, uygulandi: false };
  var sonSepet = null;
  var dinleyiciler = [];

  function kacis(m) {
    return String(m == null ? '' : m).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function para(kurus) {
    var tl = Math.round(Number(kurus) || 0) / 100;
    return tl.toLocaleString('tr-TR', { minimumFractionDigits: tl % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
  }
  function metin(sablon, n) {
    return String(sablon || '').replace(/\{adet\}/g, ADET).replace(/\{kalan\}/g, Math.max(0, ADET - n));
  }
  function sepetSayfasi() {
    return /\/cart\/?$/.test(window.location.pathname);
  }

  /* ---------------- Sepet durumu ---------------- */

  function hesapla(sepet) {
    sonSepet = sepet;
    var n = 0;
    var setVar = false;
    var uygulandi = false;
    var hedef = String(A.indirim || '').trim().toLowerCase();
    (sepet.items || []).forEach(function (k) {
      if (sweatshirt[String(k.product_id)]) n += k.quantity;
      if (setUrun[String(k.product_id)]) setVar = true;
      (k.line_level_discount_allocations || []).forEach(function (a) {
        var ad = a.discount_application && String(a.discount_application.title || '').trim().toLowerCase();
        if (ad && ad === hedef && Number(a.amount) > 0) uygulandi = true;
      });
    });
    durum = { yuklendi: true, sweatshirt: n, setVar: setVar, uygulandi: uygulandi };
    ciz();
    dinleyiciler.forEach(function (f) { try { f(durum); } catch (e) { /* yoksay */ } });
  }

  var bekleyen = null;
  var istekte = false;
  var tekrar = false;
  var sonOkuma = 0;
  var GOZCU_ARALIK = 2000;
  function sepetOku() {
    if (istekte) {
      tekrar = true;
      return;
    }
    istekte = true;
    sonOkuma = Date.now();
    fetch('/cart.js', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(hesapla)
      .catch(function () { /* sepet okunamadı: uyarı yok */ })
      .then(function () {
        istekte = false;
        if (tekrar) {
          tekrar = false;
          sepetOku();
        }
      });
  }
  // Sepet olayı (tema güncelledi, ürün eklendi): kısa gecikmeyle okunur
  function yakinda() {
    clearTimeout(bekleyen);
    bekleyen = setTimeout(function () {
      bekleyen = null;
      sepetOku();
    }, 250);
  }
  // Çekmece / sepet sayfası yeniden çizildi: uyarı hemen eldeki durumla yerine konur, sepet en fazla 2 saniyede bir okunur
  var yerlesBekleyen = false;
  function gozcuTetik() {
    if (!yerlesBekleyen) {
      yerlesBekleyen = true;
      setTimeout(function () {
        yerlesBekleyen = false;
        if (durum.yuklendi) ciz();
      }, 0);
    }
    if (bekleyen) return;
    bekleyen = setTimeout(function () {
      bekleyen = null;
      sepetOku();
    }, Math.max(250, GOZCU_ARALIK - (Date.now() - sonOkuma)));
  }

  /* ---------------- Sepetteki uyarı ---------------- */

  function seritHtml() {
    var n = durum.sweatshirt;
    if (!durum.yuklendi || !n) return '';
    if (durum.uygulandi) {
      return '<span class="kp-hediye-serit__ikon" aria-hidden="true">🎁</span><span class="kp-hediye-serit__metin">' + kacis(A.metin.tamam) + '</span>';
    }
    if (n >= ADET) {
      // Sepette set var ama hediye uygulanmamış: indirim kapalı ya da başka bir sorun; yanıltıcı uyarı gösterilmez
      if (durum.setVar) return '';
      return '<span class="kp-hediye-serit__ikon" aria-hidden="true">🎁</span><span class="kp-hediye-serit__metin">' + kacis(metin(A.metin.hazir, n)) + '</span>' +
        '<button type="button" class="kp-hediye-serit__buton" data-kp-hediye-sec>Hediyeni seç</button>';
    }
    var ayni = aynisiSatiri() ? '<button type="button" class="kp-hediye-serit__ikincil" data-kp-hediye-ayni>Aynısından 1 tane daha</button>' : '';
    var baska = A.sweatshirtKoleksiyon ? '<button type="button" class="kp-hediye-serit__buton" data-kp-hediye-baska>Farklı bir sweatshirt seç</button>' : '';
    var link = !baska && A.sweatshirtUrl ? ' <a href="' + kacis(A.sweatshirtUrl) + '">Sweatshirt\'lere bak</a>' : '';
    return '<span class="kp-hediye-serit__ikon" aria-hidden="true">🎁</span><span class="kp-hediye-serit__metin">' + kacis(metin(A.metin.az, n)) + link + '</span>' +
      (ayni || baska ? '<div class="kp-hediye-serit__dugmeler">' + ayni + baska + '</div>' : '');
  }

  function yerler() {
    var y = [];
    var cekmece = document.querySelector('cart-drawer');
    var ci = cekmece && cekmece.querySelector('cart-drawer-items');
    if (ci && !cekmece.classList.contains('is-empty')) y.push(ci);
    var sayfa = document.querySelector('cart-items');
    if (sayfa && sayfa.offsetParent !== null) y.push(sayfa);
    return y;
  }

  function ciz() {
    var html = seritHtml();
    var mevcut = Array.prototype.slice.call(document.querySelectorAll('[data-kp-hediye-serit]'));
    var hedefler = html ? yerler() : [];
    mevcut.forEach(function (s) {
      var dogru = hedefler.some(function (h) { return s.nextElementSibling === h; });
      if (!dogru) s.remove();
    });
    hedefler.forEach(function (h) {
      var s = h.previousElementSibling;
      if (!s || !s.hasAttribute('data-kp-hediye-serit')) {
        s = document.createElement('div');
        s.setAttribute('data-kp-hediye-serit', '');
        s.setAttribute('role', 'status');
        h.parentNode.insertBefore(s, h);
      }
      s.className = 'kp-hediye-serit' + (durum.uygulandi ? ' kp-hediye-serit--tamam' : '') + (html.indexOf('kp-hediye-serit__dugmeler') !== -1 ? ' kp-hediye-serit--dugmeli' : '');
      // Son yazılan metinle karşılaştırılır: tarayıcının innerHTML'i (boş öznitelik) kaynak metinden farklı döner
      if (s.kpHtml !== html) {
        s.innerHTML = html;
        s.kpHtml = html;
      }
    });
  }

  /* ---------------- Hediye seçim penceresi ---------------- */

  var veri = null;
  function urunleriGetir(handle) {
    if (!handle) return Promise.resolve([]);
    return fetch('/collections/' + encodeURIComponent(handle) + '/products.json?limit=250', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) { return j.products || []; });
  }
  function kucukGorsel(src, en) {
    if (!src) return '';
    return src + (src.indexOf('?') === -1 ? '?' : '&') + 'width=' + en;
  }
  function patchAdi(baslik) {
    return String(baslik || '').replace(/\s*patch\s*$/i, '').replace(/\s+/g, ' ').trim();
  }
  function varyantGorseli(p, v) {
    if (v.featured_image && v.featured_image.src) return v.featured_image.src;
    var g = (p.images || []).filter(function (x) { return (x.variant_ids || []).indexOf(v.id) !== -1; })[0] || (p.images || [])[0];
    return g ? g.src : '';
  }
  // Çok varyantlı hediye patch'i: seçenek adı ya da etiketinden harf / rakam (Cool Alfabe, Piramit Alfabe, Janti Rakam).
  // Başka türlü çok varyantlı ürün listeye girmez.
  function patchTuru(p) {
    var se = ((p.options || [])[0] || {});
    var ad = typeof se === 'string' ? se : String(se.name || '');
    var etiket = (p.tags || []).join(' ');
    if (/rakam/i.test(ad) || /rakam/i.test(etiket)) return 'rakam';
    if (/harf|alfabe/i.test(ad) || /alfabe/i.test(etiket)) return 'harf';
    return '';
  }
  var katalog = {};
  function veriGetir() {
    if (veri) return veri;
    veri = Promise.all([urunleriGetir(A.setKoleksiyon), urunleriGetir(A.patchKoleksiyon)]).then(function (s) {
      var setler = s[0].filter(function (p) {
        return p.variants && p.variants[0] && p.variants[0].available && !(A.kendiSet && String(p.id) === String(A.kendiSet.urun));
      }).map(function (p) {
        var v = p.variants[0];
        return { varyant: v.id, ad: p.title.replace(/\s+/g, ' ').trim(), fiyat: Math.round(Number(v.price) * 100), gorsel: p.images && p.images[0] ? p.images[0].src : '' };
      });
      // Desenler: tek varyantlı patch'ler (bir kez seçilir). Harf / rakam: her varyant ayrı kutu, aynısı birden çok kez seçilebilir
      var patchler = [];
      var harfler = [];
      var rakamlar = [];
      s[1].forEach(function (p) {
        if ((p.tags || []).indexOf(A.patchEtiket) === -1 || !p.variants || !p.variants.length) return;
        if (p.variants.length === 1) {
          if (!p.variants[0].available) return;
          var d = { varyant: String(p.variants[0].id), ad: patchAdi(p.title), gorsel: p.images && p.images[0] ? p.images[0].src : '', tekrar: false };
          katalog[d.varyant] = d;
          patchler.push(d);
          return;
        }
        var tur = patchTuru(p);
        if (!tur) return;
        var urunAd = patchAdi(p.title);
        var kalemler = p.variants.filter(function (v) { return v.available; }).map(function (v) {
          var vt = String(v.title || '').replace(/\s+/g, ' ').trim();
          var m = vt.match(/^(.*\S)\s+(\S)$/); // "Mavi A" → renk "Mavi", harf "A"
          var k = { varyant: String(v.id), ad: urunAd + ' – ' + vt, isaret: m ? m[2] : vt, renk: m ? m[1] : '', gorsel: varyantGorseli(p, v), tekrar: true };
          katalog[k.varyant] = k;
          return k;
        });
        if (!kalemler.length) return;
        (tur === 'harf' ? harfler : rakamlar).push({ baslik: urunAd, renkli: kalemler.some(function (k) { return !!k.renk; }), kalemler: kalemler });
      });
      // Düz A–Z alfabe önce, renkli alfabe sonra
      harfler.sort(function (a, b) { return (a.renkli ? 1 : 0) - (b.renkli ? 1 : 0); });
      return { setler: setler, patchler: patchler, harfler: harfler, rakamlar: rakamlar };
    }).catch(function (e) {
      veri = null;
      throw e;
    });
    return veri;
  }

  var pencere = null;
  var secili = []; // varyant kimlikleri, seçim sırasıyla (harf / rakam tekrar edebilir)
  var sekme = 'set';
  var tur = 'desen';
  var oncekiOdak = null;

  function pencereKur() {
    if (pencere) return pencere;
    pencere = document.createElement('div');
    pencere.className = 'kp-hediye-secim';
    pencere.hidden = true;
    pencere.innerHTML =
      '<div class="kp-hediye-secim__karartma" data-kp-hediye-kapat></div>' +
      '<div class="kp-hediye-secim__kutu" role="dialog" aria-modal="true" aria-labelledby="kp-hediye-baslik" tabindex="-1">' +
      '<div class="kp-hediye-secim__ust"><div><h2 class="kp-hediye-secim__baslik" id="kp-hediye-baslik">Hediye patch setini seç</h2>' +
      '<p class="kp-hediye-secim__alt">Hazır bir set ya da kendi seçeceğin 4 patch (desen, harf, rakam), ' + ADET + ' sweatshirt\'le hediye.</p></div>' +
      '<button type="button" class="kp-hediye-secim__kapat" aria-label="Kapat" data-kp-hediye-kapat>×</button></div>' +
      '<div class="kp-hediye-secim__sekmeler" role="tablist">' +
      '<button type="button" class="kp-hediye-secim__sekme" role="tab" data-kp-hediye-sekme="set">Hazır setler</button>' +
      '<button type="button" class="kp-hediye-secim__sekme" role="tab" data-kp-hediye-sekme="kendi"' + (A.kendiSet ? '' : ' hidden') + '>4 patch\'ini seç</button></div>' +
      '<p class="kp-hediye-secim__hata" role="alert" data-kp-hediye-hata></p>' +
      '<div class="kp-hediye-secim__icerik" data-kp-hediye-icerik></div>' +
      '<div class="kp-hediye-secim__alt-cubuk" data-kp-hediye-cubuk hidden>' +
      '<ol class="kp-hediye-tepsi" aria-label="Setindeki patch\'ler" data-kp-hediye-tepsi></ol>' +
      '<span class="kp-hediye-secim__sayac" aria-live="polite" data-kp-hediye-sayac></span>' +
      '<button type="button" class="kp-hediye-secim__ekle" data-kp-hediye-ekle disabled>Setimi sepete ekle</button></div>' +
      '</div>';
    document.body.appendChild(pencere);
    pencere.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-kp-hediye-kapat]')) return pencereKapat();
      var sk = t.closest('[data-kp-hediye-sekme]');
      if (sk) return sekmeSec(sk.getAttribute('data-kp-hediye-sekme'));
      var kart = t.closest('[data-kp-hediye-set]');
      if (kart) return setEkle(kart);
      var pk = t.closest('[data-kp-hediye-patch]');
      if (pk) return patchSec(pk);
      var tr = t.closest('[data-kp-hediye-tur]');
      if (tr) return turSec(tr.getAttribute('data-kp-hediye-tur'), true);
      var cik = t.closest('[data-kp-hediye-cikar]');
      if (cik) return patchCikar(parseInt(cik.getAttribute('data-kp-hediye-cikar'), 10));
      if (t.closest('[data-kp-hediye-ekle]')) return kendiSetEkle();
    });
    odakTuzagi(pencere, pencereKapat);
    return pencere;
  }

  function hata(m) {
    var h = pencere && pencere.querySelector('[data-kp-hediye-hata]');
    if (h) h.textContent = m || '';
  }

  function pencereAc() {
    pencereKur();
    oncekiOdak = document.activeElement;
    secili = [];
    tur = 'desen';
    hata('');
    pencere.hidden = false;
    document.documentElement.classList.add('kp-hediye-acik');
    sekmeSec('set');
    var kutu = pencere.querySelector('.kp-hediye-secim__kutu');
    try { kutu.focus({ preventScroll: true }); } catch (e) { kutu.focus(); }
  }
  function pencereKapat() {
    if (!pencere || pencere.hidden) return;
    pencere.hidden = true;
    document.documentElement.classList.remove('kp-hediye-acik');
    if (oncekiOdak && document.contains(oncekiOdak)) {
      try { oncekiOdak.focus({ preventScroll: true }); } catch (e) { /* yoksay */ }
    }
  }

  function sekmeSec(ad) {
    sekme = ad === 'kendi' && A.kendiSet ? 'kendi' : 'set';
    pencere.querySelectorAll('[data-kp-hediye-sekme]').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-kp-hediye-sekme') === sekme ? 'true' : 'false');
    });
    pencere.querySelector('[data-kp-hediye-cubuk]').hidden = sekme !== 'kendi';
    var icerik = pencere.querySelector('[data-kp-hediye-icerik]');
    icerik.innerHTML = '<p class="kp-hediye-secim__durum">Yükleniyor…</p>';
    veriGetir().then(function (v) {
      if (sekme === 'set') {
        icerik.innerHTML = v.setler.length
          ? '<ul class="kp-hediye-secim__izgara">' + v.setler.map(function (s) {
            return '<li><button type="button" class="kp-hediye-kart" data-kp-hediye-set="' + s.varyant + '">' +
              (s.gorsel ? '<img src="' + kacis(kucukGorsel(s.gorsel, 300)) + '" alt="" loading="lazy" width="300" height="300">' : '') +
              '<span class="kp-hediye-kart__ad">' + kacis(s.ad) + '</span>' +
              '<span class="kp-hediye-kart__fiyat"><s>' + para(s.fiyat) + '</s><b>Hediye</b></span></button></li>';
          }).join('') + '</ul>'
          : '<p class="kp-hediye-secim__durum">Şu an stokta hazır set yok.</p>';
      } else {
        icerik.innerHTML = kendiHtml(v);
        turSec(tur, false);
        sayacCiz();
      }
    }).catch(function () {
      icerik.innerHTML = '<p class="kp-hediye-secim__durum">Liste yüklenemedi. Sayfayı yenileyip tekrar dener misin?</p>';
    });
  }

  /* "4 patch'ini seç": Desenler | Harfler | Rakamlar; seçilenler alttaki 4 kutucukta, seçim sırasıyla */

  var TURLER = [
    { ad: 'desen', etiket: 'Desenler', ipucu: '' },
    { ad: 'harf', etiket: 'Harfler', ipucu: 'İsmini ya da baş harflerini oluştur: aynı harfi birden çok kez seçebilirsin. Sıra, alttaki kutucuklardaki gibi olur; çıkarmak için kutucuğa dokun.' },
    { ad: 'rakam', etiket: 'Rakamlar', ipucu: 'Forma numarası, doğum yılı…: aynı rakamı birden çok kez seçebilirsin. Çıkarmak için alttaki kutucuğa dokun.' }
  ];

  function kartHtml(k, harf) {
    var gorsel = k.gorsel ? '<img src="' + kacis(kucukGorsel(k.gorsel, harf ? 160 : 300)) + '" alt="" loading="lazy" width="' + (harf ? 160 : 300) + '" height="' + (harf ? 160 : 300) + '">' : '';
    return '<li><button type="button" class="kp-hediye-kart' + (harf ? ' kp-hediye-kart--harf' : '') + '" aria-pressed="false" data-kp-hediye-patch="' + kacis(k.varyant) + '" data-ad="' + kacis(k.ad) + '"' +
      (k.tekrar ? ' data-kp-tekrar aria-label="' + kacis(k.ad) + '"' : '') + '>' +
      '<span class="kp-hediye-kart__sira" aria-hidden="true"></span>' + gorsel +
      (harf
        ? '<span class="kp-hediye-kart__harf" aria-hidden="true">' + kacis(k.isaret) + (k.renk ? '<small>' + kacis(k.renk) + '</small>' : '') + '</span>'
        : '<span class="kp-hediye-kart__ad">' + kacis(k.ad) + '</span>') +
      '</button></li>';
  }

  function kendiHtml(v) {
    var listeler = { desen: v.patchler, harf: v.harfler, rakam: v.rakamlar };
    var olanlar = TURLER.filter(function (t) { return listeler[t.ad] && listeler[t.ad].length; });
    if (!olanlar.some(function (t) { return t.ad === tur; })) tur = olanlar.length ? olanlar[0].ad : 'desen';
    var dugmeler = olanlar.length > 1
      ? '<div class="kp-hediye-turler" role="group" aria-label="Patch türü">' + olanlar.map(function (t) {
        return '<button type="button" class="kp-hediye-tur" aria-pressed="false" data-kp-hediye-tur="' + t.ad + '">' + t.etiket + '</button>';
      }).join('') + '</div>'
      : '';
    var paneller = olanlar.map(function (t) {
      var ic = t.ad === 'desen'
        ? '<ul class="kp-hediye-secim__izgara">' + v.patchler.map(function (k) { return kartHtml(k, false); }).join('') + '</ul>'
        : (t.ipucu ? '<p class="kp-hediye-ipucu">' + kacis(t.ipucu) + '</p>' : '') + listeler[t.ad].map(function (g) {
          return '<h3 class="kp-hediye-grup">' + kacis(g.baslik) + (g.renkli ? '<span>renkli</span>' : '') + '</h3>' +
            '<ul class="kp-hediye-secim__izgara kp-hediye-secim__izgara--harf">' + g.kalemler.map(function (k) { return kartHtml(k, true); }).join('') + '</ul>';
        }).join('');
      return '<div class="kp-hediye-panel" data-kp-hediye-panel="' + t.ad + '" hidden>' + ic + '</div>';
    }).join('');
    return paneller ? dugmeler + paneller : '<p class="kp-hediye-secim__durum">Şu an stokta patch yok.</p>';
  }

  function turSec(ad, kaydir) {
    if (!pencere) return;
    var panel = pencere.querySelector('[data-kp-hediye-panel="' + ad + '"]');
    if (!panel) return;
    tur = ad;
    pencere.querySelectorAll('[data-kp-hediye-tur]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-kp-hediye-tur') === ad ? 'true' : 'false');
    });
    pencere.querySelectorAll('[data-kp-hediye-panel]').forEach(function (p) { p.hidden = p !== panel; });
    if (kaydir) pencere.querySelector('[data-kp-hediye-icerik]').scrollTop = 0;
  }

  function tepsiCiz() {
    var t = pencere.querySelector('[data-kp-hediye-tepsi]');
    var html = '';
    for (var i = 0; i < 4; i++) {
      var id = secili[i];
      var k = id ? katalog[id] || { ad: id, gorsel: '' } : null;
      html += k
        ? '<li><button type="button" class="kp-hediye-tepsi__goz" data-kp-hediye-cikar="' + i + '" aria-label="' + (i + 1) + '. patch: ' + kacis(k.ad) + ' (çıkar)">' +
          (k.gorsel ? '<img src="' + kacis(kucukGorsel(k.gorsel, 120)) + '" alt="" width="120" height="120">' : '<span>' + kacis(k.isaret || String(k.ad).charAt(0)) + '</span>') +
          '<span class="kp-hediye-tepsi__x" aria-hidden="true">×</span></button></li>'
        : '<li><span class="kp-hediye-tepsi__goz kp-hediye-tepsi__goz--bos" aria-hidden="true">' + (i + 1) + '</span></li>';
    }
    t.innerHTML = html;
  }

  function sayacCiz() {
    var n = secili.length;
    pencere.querySelector('[data-kp-hediye-sayac]').textContent = n + ' / 4 patch seçildi';
    pencere.querySelector('[data-kp-hediye-ekle]').disabled = n !== 4;
    pencere.querySelectorAll('[data-kp-hediye-patch]').forEach(function (b) {
      var id = b.getAttribute('data-kp-hediye-patch');
      var sira = [];
      secili.forEach(function (x, i) { if (x === id) sira.push(i + 1); });
      b.setAttribute('aria-pressed', sira.length ? 'true' : 'false');
      b.querySelector('.kp-hediye-kart__sira').textContent = sira.length > 1 ? '×' + sira.length : sira.length ? sira[0] : '';
    });
    tepsiCiz();
  }

  function patchSec(b) {
    var id = b.getAttribute('data-kp-hediye-patch');
    var i = secili.indexOf(id);
    // Desen ikinci dokunuşta çıkar; harf / rakam her dokunuşta bir tane daha eklenir (çıkarmak alttaki kutucuktan)
    if (i !== -1 && !b.hasAttribute('data-kp-tekrar')) secili.splice(i, 1);
    else if (secili.length < 4) secili.push(id);
    else return hata('En fazla 4 patch seçebilirsin; değiştirmek için alttaki kutucuklardan birini kaldır.');
    hata('');
    sayacCiz();
  }

  function patchCikar(i) {
    if (!(i >= 0 && i < secili.length)) return;
    secili.splice(i, 1);
    hata('');
    sayacCiz();
    // Klavyeyle çıkarınca odak kaybolmasın: aynı sıradaki (ya da son) kutucuğa, hiç kalmadıysa pencereye
    var hedef = pencere.querySelector('[data-kp-hediye-cikar="' + Math.min(i, secili.length - 1) + '"]') || pencere.querySelector('.kp-hediye-secim__kutu');
    try { hedef.focus({ preventScroll: true }); } catch (e) { /* yoksay */ }
  }

  var ekleniyor = false;
  function sepeteEkle(kalem) {
    if (ekleniyor) return Promise.resolve();
    ekleniyor = true;
    hata('');
    pencere.classList.add('kp-hediye-secim--mesgul');
    return fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ items: [kalem] })
    })
      .then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(j && (j.description || j.message) || 'Sepete eklenemedi.');
          return j;
        });
      })
      .then(function () {
        pencereKapat();
        sepetYenile();
      })
      .catch(function (e) {
        hata(e && e.message ? e.message : 'Sepete eklenemedi, tekrar dener misin?');
      })
      .then(function () {
        ekleniyor = false;
        pencere.classList.remove('kp-hediye-secim--mesgul');
      });
  }

  function setEkle(kart) {
    return sepeteEkle({ id: Number(kart.getAttribute('data-kp-hediye-set')), quantity: 1, properties: { Kampanya: KAMPANYA } });
  }

  function kendiSetEkle() {
    if (!A.kendiSet || secili.length !== 4) return;
    var ozellik = {};
    var adlar = [];
    secili.forEach(function (id, i) {
      var k = katalog[id];
      var b = k ? null : pencere.querySelector('[data-kp-hediye-patch="' + id + '"]');
      var ad = k ? k.ad : b ? b.getAttribute('data-ad') : id;
      adlar.push(ad);
      ozellik['Patch ' + (i + 1)] = ad;
    });
    ozellik.Kampanya = KAMPANYA;
    ozellik._patch_varyantlari = secili.join(',');
    return sepeteEkle({ id: Number(A.kendiSet.varyant), quantity: 1, properties: ozellik });
  }

  // Sepet sayfasında sayfa yenilenir; çekmecede temanın kendi güncellemesi (cartUpdate) ve sepet simgesi
  function sepetYenile() {
    if (sepetSayfasi()) {
      window.location.reload();
      return;
    }
    try {
      if (typeof publish === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') publish(PUB_SUB_EVENTS.cartUpdate, { source: 'kisisel-hediye' });
    } catch (e) { /* yoksay */ }
    fetch(window.location.pathname + '?sections=cart-icon-bubble')
      .then(function (r) { return r.json(); })
      .then(function (b) {
        var el = document.getElementById('cart-icon-bubble');
        if (el && b['cart-icon-bubble']) {
          var dom = new DOMParser().parseFromString(b['cart-icon-bubble'], 'text/html').querySelector('.shopify-section');
          if (dom) el.innerHTML = dom.innerHTML;
        }
      })
      .catch(function () {});
    var cekmece = document.querySelector('cart-drawer');
    if (cekmece && !cekmece.classList.contains('active') && typeof cekmece.open === 'function') {
      try { cekmece.open(); } catch (e) { /* yoksay */ }
    }
    yakinda();
  }

  /* ---------------- Aynısından 1 tane daha ---------------- */

  // Sepetteki son sweatshirt satırı (kombin satırı hariç: kombinin adedi kilitli)
  function aynisiSatiri() {
    var k = null;
    ((sonSepet && sonSepet.items) || []).forEach(function (x) {
      if (sweatshirt[String(x.product_id)] && !(x.properties || {})._kombin) k = x;
    });
    var o = (k && k.properties) || {};
    if (k && o._tasarim_id && o._tasarim_rol !== 'baz') return null;
    return k;
  }

  // Tasarımlı sweatshirt'te grubun bütün satırları aynı oranda artar (kisisel-sepet.js adetDegistir ile aynı kural)
  var aynisiCalisiyor = false;
  function aynisindanEkle(dugme) {
    var k = aynisiSatiri();
    if (!k || aynisiCalisiyor) return;
    aynisiCalisiyor = true;
    if (dugme) dugme.disabled = true;
    var o = k.properties || {};
    var yeni = k.quantity + 1;
    var guncelle = {};
    guncelle[k.key] = yeni;
    if (o._tasarim_id) {
      sonSepet.items.forEach(function (p) {
        var po = p.properties || {};
        if (p.key === k.key || po._tasarim_id !== o._tasarim_id) return;
        var birim = parseInt(po._adet_birim, 10) || Math.round(p.quantity / Math.max(1, k.quantity)) || 1;
        guncelle[p.key] = birim * yeni;
      });
    }
    fetch('/cart/update.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ updates: guncelle })
    })
      .then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok || j.status) throw new Error(j && (j.description || j.message) || 'Sepet güncellenemedi.');
          return j;
        });
      })
      .then(function () {
        try { document.dispatchEvent(new CustomEvent('kisisel:sepet-degisti')); } catch (e) { /* eski tarayıcı */ }
        sepetYenile();
      })
      .catch(function (e) {
        var serit = dugme && dugme.closest('[data-kp-hediye-serit]');
        if (serit && !serit.querySelector('.kp-hediye-serit__hata')) {
          var h = document.createElement('p');
          h.className = 'kp-hediye-serit__hata';
          h.setAttribute('role', 'alert');
          h.textContent = e && e.message ? e.message : 'Sepet güncellenemedi, tekrar dener misin?';
          serit.appendChild(h);
        }
        if (dugme) dugme.disabled = false;
      })
      .then(function () { aynisiCalisiyor = false; });
  }

  /* ---------------- Farklı bir sweatshirt seç ---------------- */

  var swPencere = null;
  var swOncekiOdak = null;
  var swVeri = null;

  function odakTuzagi(kok, kapat) {
    // Escape tuş bırakılınca kapatır: keydown'da kapatınca odak çekmecedeki düğmeye dönüyor, tuşun bırakılması
    // (keyup) çekmecenin içinde oluyor ve tema çekmeceyi de kapatıyordu.
    kok.addEventListener('keyup', function (e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      kapat();
    });
    kok.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        return;
      }
      if (e.key !== 'Tab') return;
      var odak = Array.prototype.filter.call(kok.querySelectorAll('button:not([disabled]):not([hidden]), a[href]'), function (x) { return x.offsetParent !== null; });
      if (!odak.length) return;
      var ilk = odak[0];
      var son = odak[odak.length - 1];
      if (e.shiftKey && (document.activeElement === ilk || !kok.contains(document.activeElement))) {
        e.preventDefault();
        son.focus();
      } else if (!e.shiftKey && document.activeElement === son) {
        e.preventDefault();
        ilk.focus();
      }
    });
  }

  function swPencereKur() {
    if (swPencere) return swPencere;
    swPencere = document.createElement('div');
    swPencere.className = 'kp-hediye-secim kp-sw-secim';
    swPencere.hidden = true;
    swPencere.innerHTML =
      '<div class="kp-hediye-secim__karartma" data-kp-sw-kapat></div>' +
      '<div class="kp-hediye-secim__kutu" role="dialog" aria-modal="true" aria-labelledby="kp-sw-baslik" tabindex="-1">' +
      '<div class="kp-hediye-secim__ust"><div><h2 class="kp-hediye-secim__baslik" id="kp-sw-baslik" data-kp-sw-baslik></h2>' +
      '<p class="kp-hediye-secim__alt">Hangi rengi seçersen seç, ' + ADET + ' sweatshirt\'e bir patch seti hediye.</p></div>' +
      '<button type="button" class="kp-hediye-secim__kapat" aria-label="Kapat" data-kp-sw-kapat>×</button></div>' +
      '<div class="kp-hediye-secim__icerik" data-kp-sw-icerik></div>' +
      '<p class="kp-sw-not">Seçtiğin rengin sayfası tasarım aracı açık gelir. Bedenini orada seçersin; sepetindeki tasarım olduğu gibi kalır.</p>' +
      '</div>';
    document.body.appendChild(swPencere);
    swPencere.addEventListener('click', function (e) {
      if (e.target.closest('[data-kp-sw-kapat]')) swPencereKapat();
    });
    odakTuzagi(swPencere, swPencereKapat);
    return swPencere;
  }

  function swVeriGetir() {
    if (swVeri) return swVeri;
    swVeri = urunleriGetir(A.sweatshirtKoleksiyon).then(function (urunler) {
      return urunler.filter(function (p) {
        return sweatshirt[String(p.id)] && (p.variants || []).some(function (v) { return v.available; });
      }).map(function (p) {
        var v = (p.variants || []).filter(function (x) { return x.available; })[0];
        return {
          id: String(p.id),
          ad: p.title.replace(/\s+/g, ' ').trim(),
          url: '/products/' + p.handle + '?kisisellestir=1',
          fiyat: Math.round(Number(v.price) * 100),
          eski: v.compare_at_price ? Math.round(Number(v.compare_at_price) * 100) : 0,
          gorsel: p.images && p.images[0] ? p.images[0].src : ''
        };
      });
    }).catch(function (e) {
      swVeri = null;
      throw e;
    });
    return swVeri;
  }

  function swPencereAc() {
    swPencereKur();
    swOncekiOdak = document.activeElement;
    swPencere.querySelector('[data-kp-sw-baslik]').textContent = (durum.sweatshirt + 1) + '. sweatshirt\'ünü seç';
    var icerik = swPencere.querySelector('[data-kp-sw-icerik]');
    icerik.innerHTML = '<p class="kp-hediye-secim__durum">Yükleniyor…</p>';
    swPencere.hidden = false;
    document.documentElement.classList.add('kp-hediye-acik');
    var kutu = swPencere.querySelector('.kp-hediye-secim__kutu');
    try { kutu.focus({ preventScroll: true }); } catch (e) { kutu.focus(); }
    var sepettekiler = {};
    ((sonSepet && sonSepet.items) || []).forEach(function (x) { sepettekiler[String(x.product_id)] = true; });
    swVeriGetir().then(function (liste) {
      icerik.innerHTML = liste.length
        ? '<ul class="kp-sw-liste">' + liste.map(function (u) {
          return '<li><a class="kp-sw-satir" href="' + kacis(u.url) + '">' +
            (u.gorsel ? '<img src="' + kacis(kucukGorsel(u.gorsel, 160)) + '" alt="" loading="lazy" width="56" height="56">' : '') +
            '<span class="kp-sw-satir__metin"><span class="kp-sw-satir__ad">' + kacis(u.ad) +
            (sepettekiler[u.id] ? '<span class="kp-sw-satir__etiket">Sepetinde var</span>' : '') + '</span>' +
            '<span class="kp-sw-satir__fiyat">' + (u.eski > u.fiyat ? '<s>' + para(u.eski) + '</s>' : '') + para(u.fiyat) + '</span></span>' +
            '<span class="kp-sw-satir__git" aria-hidden="true">Tasarla ›</span></a></li>';
        }).join('') + '</ul>'
        : '<p class="kp-hediye-secim__durum">Şu an stokta sweatshirt yok.</p>';
    }).catch(function () {
      icerik.innerHTML = '<p class="kp-hediye-secim__durum">Liste yüklenemedi. <a href="' + kacis(A.sweatshirtUrl || '/collections/' + A.sweatshirtKoleksiyon) + '">Sweatshirt\'lere bak</a></p>';
    });
  }
  function swPencereKapat() {
    if (!swPencere || swPencere.hidden) return;
    swPencere.hidden = true;
    document.documentElement.classList.remove('kp-hediye-acik');
    if (swOncekiOdak && document.contains(swOncekiOdak)) {
      try { swOncekiOdak.focus({ preventScroll: true }); } catch (e) { /* yoksay */ }
    }
  }

  /* ---------------- İzleme ---------------- */

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-kp-hediye-sec]')) {
      e.preventDefault();
      pencereAc();
      return;
    }
    var ayni = e.target.closest('[data-kp-hediye-ayni]');
    if (ayni) {
      e.preventDefault();
      aynisindanEkle(ayni);
      return;
    }
    if (e.target.closest('[data-kp-hediye-baska]')) {
      e.preventDefault();
      swPencereAc();
    }
  });

  // Bizim ve indirim kodu kutusunun (kisisel-kod) düğümleri: bunlar değişince sepet yeniden okunmaz. İki betik birbirinin
  // yazdığını "sepet değişti" sanırsa sonsuz cart.js döngüsü kurulur
  var BIZIM = '[data-kp-hediye-serit], [data-kp-kod], [data-kp-kod-serit], [data-kp-kod-kart]';
  function kendiDugumu(n) {
    return n.nodeType !== 1 || !n.closest || !!n.closest(BIZIM);
  }
  function gozle() {
    var gozcu = new MutationObserver(function (kayitlar) {
      var ilgili = kayitlar.some(function (k) {
        if (kendiDugumu(k.target)) return false;
        var dugumler = Array.prototype.slice.call(k.addedNodes).concat(Array.prototype.slice.call(k.removedNodes));
        return dugumler.some(function (n) { return !kendiDugumu(n); });
      });
      if (ilgili) gozcuTetik();
    });
    [document.querySelector('cart-drawer'), document.querySelector('cart-items')].filter(Boolean).forEach(function (h) {
      gozcu.observe(h, { childList: true, subtree: true });
    });
    try {
      if (typeof subscribe === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') subscribe(PUB_SUB_EVENTS.cartUpdate, function () { yakinda(); });
    } catch (e) { /* yoksay */ }
    document.addEventListener('kisisel:sepet-degisti', yakinda);
    sepetOku();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gozle);
  else gozle();

  /* ---------------- Tasarım aracı ---------------- */

  window.KisiselHediye = {
    durum: function () { return durum; },
    dinle: function (f) { dinleyiciler.push(f); },
    sweatshirtMi: function (urunId) { return !!sweatshirt[String(urunId)]; },
    secimAc: pencereAc,
    // Kampanya satırı: tasarlanan sweatshirt sepete eklenince kampanya koşulu sağlanıyor mu
    editorSatiri: function () {
      if (!durum.yuklendi) return '';
      if (durum.uygulandi) {
        return '<li class="kp-hediye-satir"><span class="kp-kampanya-satir"><span>✓ ' + kacis(A.metin.tamam) + '</span></span></li>';
      }
      var n = durum.sweatshirt + 1;
      var yazi = n >= ADET
        ? '🎁 Bu sweatshirt ile ' + ADET + ' sweatshirt oluyor: bir patch seti hediye! Sepette seçebilirsin.'
        : '🎁 ' + ADET + ' sweatshirt al, bir patch seti hediye' + (durum.sweatshirt ? ' (sepetinde ' + durum.sweatshirt + ' sweatshirt var)' : '') + '.';
      return '<li class="kp-hediye-satir"><span class="kp-kampanya-satir"><span>' + kacis(yazi) + '</span></span></li>';
    }
  };
})();
