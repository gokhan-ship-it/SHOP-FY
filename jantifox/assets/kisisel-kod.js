/*
 * İndirim kodu (snippets/kisisel-kod.liquid).
 * - Sepet çekmecesinde (toplamların üstü) ve sepet sayfasında "İndirim kodu" kutusu. Kod sepete /cart/update.js ile
 *   yazılır; Shopify ödemede de aynı kodu uygular. Sepetteki kodlar kutunun altında: uygulandıysa "✓ KOD kodu eklendi",
 *   uygulanmıyorsa (yanlış kod ya da alt tutar / ürün koşulu) "KOD: sepetine şu an uygulanmıyor"; ikisinde de Kaldır.
 * - Vurgulanan kod (tema ayarı, ör. influencer kodu HANDE300) sepetteyse: yeşil şerit (oturumda kapatılabilir;
 *   koleksiyon sayfasında başlığın altında, diğer sayfalarda en üstte), koleksiyon sayfalarında başlığın altında ana ürün
 *   butonları (tema ayarındaki menü) ve seçilen koleksiyonun ürün kartlarında "KOD ile −tutar". Influencer linki
 *   (jantifox.com/discount/KOD) kodu sepete sepet boşken bile yazar.
 * - Kod değişince 'kisisel:sepet-degisti' yayınlanır (tasarım aracı fiyatı sepetteki kodlarla yeniden hesaplar).
 */
(function () {
  'use strict';
  if (window.KisiselKod) return;
  var ayarEl = document.getElementById('kp-kod-ayar');
  if (!ayarEl) return;
  var A;
  try { A = JSON.parse(ayarEl.textContent); } catch (e) { return; }
  var VURGU = String(A.vurgu || '').trim();
  var TUTAR = String(A.tutar || '').trim();
  var kartlar = {};
  (A.kartlar || []).forEach(function (h) { kartlar[String(h)] = true; });
  // Koleksiyon sayfalarında başlığın altında ana ürün butonları (tema ayarındaki menü)
  var MENU = (A.menu || []).filter(function (l) { return l && l.ad && l.url; });
  var SERIT_ANAHTARI = 'kp-kod-serit-kapali';

  var sepet = null;
  var sonMesaj = null; // { metin, hata, zaman }
  var mesgul = false;
  var kutuNo = 0;

  var TIK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';
  var ETIKET = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/></svg>';

  function kacis(m) {
    return String(m == null ? '' : m).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Shopify kodlarda büyük / küçük harf ayırmaz
  function buyuk(k) {
    return String(k || '').trim().toUpperCase();
  }
  function sepetSayfasi() {
    return /\/cart\/?$/.test(window.location.pathname);
  }
  function kodlar() {
    return (sepet && sepet.discount_codes) || [];
  }
  function vurguVar() {
    return !!VURGU && kodlar().some(function (c) { return buyuk(c.code) === buyuk(VURGU); });
  }
  // Bizim ve hediye uyarısının (kisisel-hediye) düğümleri: bunlar değişince sepet yeniden okunmaz. İki betik birbirinin
  // yazdığını "sepet değişti" sanırsa sonsuz cart.js döngüsü kurulur
  var BIZIM = '[data-kp-kod], [data-kp-kod-serit], [data-kp-kod-kart], [data-kp-kod-menu], [data-kp-hediye-serit]';
  function kendiDugumu(n) {
    return n.nodeType !== 1 || !n.closest || !!n.closest(BIZIM);
  }

  /* ---------------- Sepet ---------------- */

  function sepetGetir() {
    return fetch('/cart.js', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        sepet = s;
        return s;
      });
  }
  var bekleyen = null;
  var istekte = false;
  var tekrar = false;
  var sonOkuma = 0;
  var GOZCU_ARALIK = 2000;
  function oku() {
    if (istekte) {
      tekrar = true;
      return;
    }
    istekte = true;
    sonOkuma = Date.now();
    sepetGetir()
      .then(ciz)
      .catch(function () { /* sepet okunamadı */ })
      .then(function () {
        istekte = false;
        if (tekrar) {
          tekrar = false;
          oku();
        }
      });
  }
  // Sepet olayı (tema güncelledi, kod yazıldı): kısa gecikmeyle okunur
  function yakinda() {
    clearTimeout(bekleyen);
    bekleyen = setTimeout(function () {
      bekleyen = null;
      oku();
    }, 250);
  }
  // Çekmece / sepet sayfası yeniden çizildi: kutu hemen eldeki sepetle yerine konur, sepet en fazla 2 saniyede bir okunur
  var yerlesBekleyen = false;
  function gozcuTetik() {
    if (!yerlesBekleyen) {
      yerlesBekleyen = true;
      setTimeout(function () {
        yerlesBekleyen = false;
        if (sepet) kutulariCiz();
      }, 0);
    }
    if (bekleyen) return;
    bekleyen = setTimeout(function () {
      bekleyen = null;
      oku();
    }, Math.max(250, GOZCU_ARALIK - (Date.now() - sonOkuma)));
  }

  // Kodlar sepete yazılır, sonra sepet yeniden okunur (update.js yanıtında indirim ayrıntısı yok)
  function kodlariYaz(liste) {
    return fetch('/cart/update.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ discount: liste.join(',') })
    })
      .then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok || j.status) throw new Error(j && (j.description || j.message) || 'Kod sepete yazılamadı.');
          return j;
        });
      })
      .then(sepetGetir);
  }

  function yenile() {
    try { document.dispatchEvent(new CustomEvent('kisisel:sepet-degisti')); } catch (e) { /* eski tarayıcı */ }
    if (sepetSayfasi()) {
      window.location.reload();
      return;
    }
    try {
      if (typeof publish === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') publish(PUB_SUB_EVENTS.cartUpdate, { source: 'kisisel-kod' });
    } catch (e) { /* yoksay */ }
    ciz();
  }

  /* ---------------- Kod kutusu ---------------- */

  // Çekmecede toplamların üstü, sepet sayfasında tutar kutusunun başı. Boş sepette yok.
  function kutuYerleri() {
    var y = [];
    if (!A.kutu || !sepet || !sepet.item_count) return y;
    var cekmece = document.querySelector('cart-drawer');
    var f = cekmece && !cekmece.classList.contains('is-empty') && cekmece.querySelector('.drawer__footer .cart-drawer__footer');
    if (f) y.push(f);
    var alt = document.getElementById('main-cart-footer');
    var js = alt && !alt.classList.contains('is-empty') && alt.querySelector('.cart__blocks .js-contents');
    if (js) y.push(js);
    return y;
  }

  function kutuKur() {
    kutuNo++;
    var id = 'kp-kod-girdi-' + kutuNo;
    var k = document.createElement('div');
    k.className = 'kp-kod';
    k.setAttribute('data-kp-kod', '');
    k.innerHTML =
      '<label class="kp-kod__etiket" for="' + id + '">İndirim kodu</label>' +
      '<div class="kp-kod__satir"><input class="kp-kod__girdi" id="' + id + '" type="text" data-kp-kod-girdi autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" placeholder="İndirim kodunu yaz" aria-describedby="' + id + '-mesaj">' +
      '<button type="button" class="kp-kod__uygula" data-kp-kod-uygula>Uygula</button></div>' +
      '<ul class="kp-kod__liste" data-kp-kod-liste></ul>' +
      '<p class="kp-kod__mesaj" id="' + id + '-mesaj" role="status" data-kp-kod-mesaj></p>';
    return k;
  }

  function listeHtml() {
    return kodlar().map(function (c) {
      var kod = buyuk(c.code);
      var yazi = c.applicable ? TIK + kacis(kod) + ' kodu eklendi' : kacis(kod) + ': sepetine şu an uygulanmıyor';
      return '<li class="kp-kod__kod' + (c.applicable ? '' : ' kp-kod__kod--bekliyor') + '"><span>' + yazi + '</span>' +
        '<button type="button" class="kp-kod__kaldir" data-kp-kod-kaldir="' + kacis(c.code) + '" aria-label="' + kacis(kod) + ' kodunu kaldır">Kaldır</button></li>';
    }).join('');
  }

  function kutulariCiz() {
    var hedefler = kutuYerleri();
    Array.prototype.forEach.call(document.querySelectorAll('[data-kp-kod]'), function (k) {
      if (!hedefler.some(function (h) { return k.nextElementSibling === h; })) k.remove();
    });
    if (sonMesaj && Date.now() - sonMesaj.zaman > 10000) sonMesaj = null;
    var liste = listeHtml();
    hedefler.forEach(function (h) {
      var k = h.previousElementSibling;
      if (!k || !k.hasAttribute('data-kp-kod')) {
        k = kutuKur();
        h.parentNode.insertBefore(k, h);
      }
      var ul = k.querySelector('[data-kp-kod-liste]');
      // Son yazılan metinle karşılaştırılır: tarayıcının innerHTML'i (svg, boş öznitelik) kaynak metinden farklı döner
      if (ul.kpHtml !== liste) {
        ul.innerHTML = liste;
        ul.kpHtml = liste;
      }
      ul.hidden = !liste;
      var m = k.querySelector('[data-kp-kod-mesaj]');
      var metin = sonMesaj ? sonMesaj.metin : '';
      if (m.textContent !== metin) m.textContent = metin;
      m.classList.toggle('kp-kod__mesaj--hata', !!(sonMesaj && sonMesaj.hata));
      Array.prototype.forEach.call(k.querySelectorAll('button'), function (b) { b.disabled = mesgul; });
    });
  }

  function mesajYaz(metin, hata) {
    sonMesaj = metin ? { metin: metin, hata: !!hata, zaman: Date.now() } : null;
    kutulariCiz();
  }

  function uygula(kutu) {
    if (mesgul) return;
    var girdi = kutu.querySelector('[data-kp-kod-girdi]');
    var kod = String(girdi.value || '').replace(/\s+/g, '');
    if (!kod) {
      mesajYaz('Kodu yazar mısın?', true);
      girdi.focus();
      return;
    }
    if (kodlar().some(function (c) { return buyuk(c.code) === buyuk(kod); })) {
      girdi.value = '';
      mesajYaz(buyuk(kod) + ' zaten sepetinde.', false);
      return;
    }
    mesgul = true;
    mesajYaz('', false);
    kodlariYaz(kodlar().map(function (c) { return c.code; }).concat([kod]))
      .then(function (s) {
        girdi.value = '';
        var c = (s.discount_codes || []).filter(function (x) { return buyuk(x.code) === buyuk(kod); })[0];
        mesgul = false;
        if (c && c.applicable) mesajYaz(buyuk(kod) + ' kodu eklendi.', false);
        else mesajYaz(buyuk(kod) + ' sepetine şu an uygulanmıyor. Kodu doğru yazdığından emin ol; bazı kodlar alt tutar ya da ürün koşuluyla çalışır.', true);
        yenile();
      })
      .catch(function () {
        mesgul = false;
        mesajYaz('Kod eklenemedi, tekrar dener misin?', true);
      });
  }

  function kaldir(kod) {
    if (mesgul) return;
    mesgul = true;
    mesajYaz('', false);
    kodlariYaz(kodlar().filter(function (c) { return buyuk(c.code) !== buyuk(kod); }).map(function (c) { return c.code; }))
      .then(function () {
        mesgul = false;
        mesajYaz(buyuk(kod) + ' kodu kaldırıldı.', false);
        yenile();
      })
      .catch(function () {
        mesgul = false;
        mesajYaz('Kod kaldırılamadı, tekrar dener misin?', true);
      });
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var u = e.target.closest('[data-kp-kod-uygula]');
    if (u) {
      e.preventDefault();
      uygula(u.closest('[data-kp-kod]'));
      return;
    }
    var k = e.target.closest('[data-kp-kod-kaldir]');
    if (k) {
      e.preventDefault();
      kaldir(k.getAttribute('data-kp-kod-kaldir'));
      return;
    }
    if (e.target.closest('[data-kp-kod-serit-kapat]')) {
      e.preventDefault();
      try { sessionStorage.setItem(SERIT_ANAHTARI, buyuk(VURGU)); } catch (x) { /* depolama kapalı */ }
      seritKapali = true;
      seritCiz();
    }
  });
  // Enter: kutu bir formun içinde kalsa bile sepet formunu göndermez
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('[data-kp-kod-girdi]')) return;
    e.preventDefault();
    uygula(e.target.closest('[data-kp-kod]'));
  });

  /* ---------------- Linkle gelen kod: şerit ve kartlar ---------------- */

  var seritKapali = false;
  try { seritKapali = sessionStorage.getItem(SERIT_ANAHTARI) === buyuk(VURGU); } catch (e) { /* depolama kapalı */ }

  // Koleksiyon sayfası: şerit ve butonlar başlığın altında (sayfanın en üstünde değil); başka sayfada şerit en üstte
  function koleksiyonBasligi() {
    return document.querySelector('.collection-hero .collection-hero__title');
  }

  function menuCiz() {
    var baslik = koleksiyonBasligi();
    var mevcut = document.querySelector('[data-kp-kod-menu]');
    if (!vurguVar() || !MENU.length || !baslik) {
      if (mevcut) mevcut.remove();
      return;
    }
    if (mevcut) return;
    var n = document.createElement('nav');
    n.className = 'kp-kod-menu';
    n.setAttribute('data-kp-kod-menu', '');
    n.setAttribute('aria-label', 'Ürünler');
    n.innerHTML = MENU.map(function (l) {
      return '<a class="kp-kod-menu__dugme" href="' + kacis(l.url) + '"' + (l.aktif ? ' aria-current="page"' : '') + '>' + kacis(l.ad) + '</a>';
    }).join('');
    baslik.insertAdjacentElement('afterend', n);
  }

  function seritCiz() {
    var goster = vurguVar() && !seritKapali && !sepetSayfasi();
    var mevcut = document.querySelector('[data-kp-kod-serit]');
    if (!goster) {
      if (mevcut) mevcut.remove();
      return;
    }
    if (mevcut) return;
    var baslik = koleksiyonBasligi();
    var ana = document.getElementById('MainContent') || document.querySelector('main');
    if (!baslik && !ana) return;
    var s = document.createElement('div');
    s.className = 'kp-kod-serit';
    s.setAttribute('data-kp-kod-serit', '');
    s.setAttribute('role', 'status');
    s.innerHTML = ETIKET + '<p class="kp-kod-serit__metin"><strong>' + kacis(buyuk(VURGU)) + ' kodu eklendi.</strong><br>' +
      (TUTAR ? 'Siparişinden ' + kacis(TUTAR) + ' düşülecek.' : 'İndirimin sepette düşülecek.') + '</p>' +
      '<button type="button" class="kp-kod-serit__kapat" data-kp-kod-serit-kapat aria-label="Kapat">×</button>';
    if (baslik) {
      s.classList.add('kp-kod-serit--koleksiyon');
      (document.querySelector('[data-kp-kod-menu]') || baslik).insertAdjacentElement('afterend', s);
    } else {
      ana.insertBefore(s, ana.firstChild);
    }
  }

  function urunHandle(href) {
    var m = String(href || '').match(/\/products\/([^/?#]+)/);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }

  function kartlariCiz() {
    var aktif = vurguVar();
    var metin = buyuk(VURGU) + (TUTAR ? ' ile −' + TUTAR : ' kodun geçerli');
    Array.prototype.forEach.call(document.querySelectorAll('.card-wrapper'), function (w) {
      var var_ = w.querySelector('[data-kp-kod-kart]');
      var a = w.querySelector('a.product-link[href]');
      var uygun = aktif && a && kartlar[urunHandle(a.getAttribute('href'))];
      if (!uygun) {
        if (var_) var_.remove();
        return;
      }
      if (var_) return;
      var fiyat = w.querySelector('.card-information .price') || w.querySelector('.price');
      if (!fiyat) return;
      var p = document.createElement('p');
      p.className = 'kp-kod-kart';
      p.setAttribute('data-kp-kod-kart', '');
      p.textContent = metin;
      fiyat.parentNode.insertBefore(p, fiyat.nextSibling);
    });
  }

  function ciz() {
    kutulariCiz();
    menuCiz();
    seritCiz();
    kartlariCiz();
  }

  /* ---------------- İzleme ---------------- */

  var kartBekleyen = null;
  function gozle() {
    // Sepet çekmecesi / sepet sayfası yeniden çizilince kutu yeniden yerleşir
    var sepetGozcu = new MutationObserver(function (kayitlar) {
      var ilgili = kayitlar.some(function (k) {
        if (kendiDugumu(k.target)) return false;
        var d = Array.prototype.slice.call(k.addedNodes).concat(Array.prototype.slice.call(k.removedNodes));
        return d.some(function (n) { return !kendiDugumu(n); });
      });
      if (ilgili) gozcuTetik();
    });
    [document.querySelector('cart-drawer'), document.getElementById('main-cart-footer'), document.querySelector('cart-items')].filter(Boolean).forEach(function (h) {
      sepetGozcu.observe(h, { childList: true, subtree: true });
    });
    // Sonradan gelen ürün kartları (filtre, sayfalama, öneriler): yalnızca kod etkinken
    if (VURGU && Object.keys(kartlar).length && document.body) {
      new MutationObserver(function (kayitlar) {
        if (!vurguVar() || kartBekleyen) return;
        var yeniKart = kayitlar.some(function (k) {
          return Array.prototype.some.call(k.addedNodes, function (n) {
            return n.nodeType === 1 && !kendiDugumu(n) && (n.matches('.card-wrapper') || !!n.querySelector('.card-wrapper'));
          });
        });
        if (yeniKart) {
          kartBekleyen = setTimeout(function () {
            kartBekleyen = null;
            kartlariCiz();
          }, 150);
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
    try {
      if (typeof subscribe === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') subscribe(PUB_SUB_EVENTS.cartUpdate, function () { yakinda(); });
    } catch (e) { /* yoksay */ }
    document.addEventListener('kisisel:sepet-degisti', yakinda);
    window.addEventListener('pageshow', function (e) { if (e.persisted) oku(); });
    oku();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gozle);
  else gozle();

  window.KisiselKod = {
    kodlar: function () { return kodlar().slice(); },
    yenile: yakinda
  };
})();
