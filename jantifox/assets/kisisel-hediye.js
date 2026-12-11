/*
 * "2 sweatshirt alana patch seti hediye" kampanyası (snippets/kisisel-hediye.liquid).
 * - Sepet çekmecesinde ve sepet sayfasında uyarı:
 *     1 sweatshirt varken  → "1 sweatshirt daha ekle, bir patch seti hediye!"
 *     2 sweatshirt varken  → "2 sweatshirt aldın: bir patch seti hediye!" + [Hediyeni seç]
 *     hediye uygulanınca   → "Hediye patch setin sepette ✓"
 * - Hediye seçim penceresi: hazır patch setleri ya da "Kendi 4'lü Patch Setin" (4 patch'i müşteri seçer; seçilenler
 *   sipariş satırına "Patch 1..4" olarak yazılır, atölye oradan görür).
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
  function sepetOku() {
    if (istekte) {
      tekrar = true;
      return;
    }
    istekte = true;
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
  function yakinda() {
    clearTimeout(bekleyen);
    bekleyen = setTimeout(sepetOku, 250);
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
    var link = A.sweatshirtUrl ? ' <a href="' + kacis(A.sweatshirtUrl) + '">Sweatshirt\'lere bak</a>' : '';
    return '<span class="kp-hediye-serit__ikon" aria-hidden="true">🎁</span><span class="kp-hediye-serit__metin">' + kacis(metin(A.metin.az, n)) + link + '</span>';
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
      s.className = 'kp-hediye-serit' + (durum.uygulandi ? ' kp-hediye-serit--tamam' : '');
      if (s.innerHTML !== html) s.innerHTML = html;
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
  function veriGetir() {
    if (veri) return veri;
    veri = Promise.all([urunleriGetir(A.setKoleksiyon), urunleriGetir(A.patchKoleksiyon)]).then(function (s) {
      var setler = s[0].filter(function (p) {
        return p.variants && p.variants[0] && p.variants[0].available && !(A.kendiSet && String(p.id) === String(A.kendiSet.urun));
      }).map(function (p) {
        var v = p.variants[0];
        return { varyant: v.id, ad: p.title.replace(/\s+/g, ' ').trim(), fiyat: Math.round(Number(v.price) * 100), gorsel: p.images && p.images[0] ? p.images[0].src : '' };
      });
      var patchler = s[1].filter(function (p) {
        return (p.tags || []).indexOf(A.patchEtiket) !== -1 && p.variants && p.variants.length === 1 && p.variants[0].available;
      }).map(function (p) {
        var v = p.variants[0];
        return { varyant: v.id, ad: p.title.replace(/\s*patch\s*$/i, '').replace(/\s+/g, ' ').trim(), gorsel: p.images && p.images[0] ? p.images[0].src : '' };
      });
      return { setler: setler, patchler: patchler };
    }).catch(function (e) {
      veri = null;
      throw e;
    });
    return veri;
  }

  var pencere = null;
  var secili = [];
  var sekme = 'set';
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
      '<p class="kp-hediye-secim__alt">Hazır bir set ya da kendi seçeceğin 4 patch, ' + ADET + ' sweatshirt\'le hediye.</p></div>' +
      '<button type="button" class="kp-hediye-secim__kapat" aria-label="Kapat" data-kp-hediye-kapat>×</button></div>' +
      '<div class="kp-hediye-secim__sekmeler" role="tablist">' +
      '<button type="button" class="kp-hediye-secim__sekme" role="tab" data-kp-hediye-sekme="set">Hazır setler</button>' +
      '<button type="button" class="kp-hediye-secim__sekme" role="tab" data-kp-hediye-sekme="kendi"' + (A.kendiSet ? '' : ' hidden') + '>4 patch\'ini seç</button></div>' +
      '<p class="kp-hediye-secim__hata" role="alert" data-kp-hediye-hata></p>' +
      '<div class="kp-hediye-secim__icerik" data-kp-hediye-icerik></div>' +
      '<div class="kp-hediye-secim__alt-cubuk" data-kp-hediye-cubuk hidden><span class="kp-hediye-secim__sayac" data-kp-hediye-sayac></span>' +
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
      if (t.closest('[data-kp-hediye-ekle]')) return kendiSetEkle();
    });
    pencere.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        return pencereKapat();
      }
      if (e.key !== 'Tab') return;
      var odak = Array.prototype.filter.call(pencere.querySelectorAll('button:not([disabled]):not([hidden]), a[href]'), function (x) { return x.offsetParent !== null; });
      if (!odak.length) return;
      var ilk = odak[0];
      var son = odak[odak.length - 1];
      if (e.shiftKey && (document.activeElement === ilk || !pencere.contains(document.activeElement))) {
        e.preventDefault();
        son.focus();
      } else if (!e.shiftKey && document.activeElement === son) {
        e.preventDefault();
        ilk.focus();
      }
    });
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
        icerik.innerHTML = '<ul class="kp-hediye-secim__izgara">' + v.patchler.map(function (p) {
          var i = secili.indexOf(String(p.varyant));
          return '<li><button type="button" class="kp-hediye-kart" aria-pressed="' + (i !== -1) + '" data-kp-hediye-patch="' + p.varyant + '" data-ad="' + kacis(p.ad) + '">' +
            '<span class="kp-hediye-kart__sira" aria-hidden="true">' + (i !== -1 ? i + 1 : '') + '</span>' +
            (p.gorsel ? '<img src="' + kacis(kucukGorsel(p.gorsel, 300)) + '" alt="" loading="lazy" width="300" height="300">' : '') +
            '<span class="kp-hediye-kart__ad">' + kacis(p.ad) + '</span></button></li>';
        }).join('') + '</ul>';
        sayacCiz();
      }
    }).catch(function () {
      icerik.innerHTML = '<p class="kp-hediye-secim__durum">Liste yüklenemedi. Sayfayı yenileyip tekrar dener misin?</p>';
    });
  }

  function sayacCiz() {
    var n = secili.length;
    pencere.querySelector('[data-kp-hediye-sayac]').textContent = n + ' / 4 patch seçildi';
    pencere.querySelector('[data-kp-hediye-ekle]').disabled = n !== 4;
    pencere.querySelectorAll('[data-kp-hediye-patch]').forEach(function (b) {
      var i = secili.indexOf(b.getAttribute('data-kp-hediye-patch'));
      b.setAttribute('aria-pressed', i !== -1 ? 'true' : 'false');
      b.querySelector('.kp-hediye-kart__sira').textContent = i !== -1 ? i + 1 : '';
    });
  }

  function patchSec(b) {
    var id = b.getAttribute('data-kp-hediye-patch');
    var i = secili.indexOf(id);
    if (i !== -1) secili.splice(i, 1);
    else if (secili.length < 4) secili.push(id);
    else return hata('En fazla 4 patch seçebilirsin; değiştirmek için birini kaldır.');
    hata('');
    sayacCiz();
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
      var b = pencere.querySelector('[data-kp-hediye-patch="' + id + '"]');
      var ad = b ? b.getAttribute('data-ad') : id;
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

  /* ---------------- İzleme ---------------- */

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-kp-hediye-sec]')) {
      e.preventDefault();
      pencereAc();
    }
  });

  function kendiDugumu(n) {
    return n.nodeType !== 1 || (n.hasAttribute && n.hasAttribute('data-kp-hediye-serit')) || (n.closest && n.closest('[data-kp-hediye-serit]'));
  }
  function gozle() {
    var gozcu = new MutationObserver(function (kayitlar) {
      var ilgili = kayitlar.some(function (k) {
        if (kendiDugumu(k.target)) return false;
        var dugumler = Array.prototype.slice.call(k.addedNodes).concat(Array.prototype.slice.call(k.removedNodes));
        return dugumler.some(function (n) { return !kendiDugumu(n); });
      });
      if (ilgili) yakinda();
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
        : '🎁 ' + ADET + ' sweatshirt alana bir patch seti hediye' + (durum.sweatshirt ? ' (sepetinde ' + durum.sweatshirt + ' sweatshirt var)' : '') + '.';
      return '<li class="kp-hediye-satir"><span class="kp-kampanya-satir"><span>' + kacis(yazi) + '</span></span></li>';
    }
  };
})();
