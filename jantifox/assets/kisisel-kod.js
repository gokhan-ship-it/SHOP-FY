/*
 * İndirim kodu (snippets/kisisel-kod.liquid).
 * - Sepet çekmecesinde (toplamların üstü) ve sepet sayfasında "İndirim kodu" kutusu. Kod sepete /cart/update.js ile
 *   yazılır; Shopify ödemede de aynı kodu uygular. Sepetteki kodlar kutunun altında: uygulandıysa "✓ KOD kodu eklendi",
 *   uygulanmıyorsa (yanlış kod ya da alt tutar / ürün koşulu) "KOD: sepetine şu an uygulanmıyor"; ikisinde de Kaldır.
 * - Vurgulanan kodlardan biri (tema ayarı, virgülle birden çok: ör. influencer kodları "HANDE300, AYSECAN300") sepetteyse:
 *   o kodun adıyla yeşil şerit (oturumda kapatılabilir;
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
  // Birden çok influencer kodu virgülle (ya da boşlukla) ayrılır; şerit ve kartlar sepetteki kodun adını yazar
  var VURGULAR = String(A.vurgu || '').split(/[\s,;]+/).map(buyuk).filter(Boolean);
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
  // Sepetteki ilk vurgulu kod (büyük harfle) ya da ''
  function aktifVurgu() {
    var k = kodlar();
    for (var i = 0; i < k.length; i++) {
      if (VURGULAR.indexOf(buyuk(k[i].code)) !== -1) return buyuk(k[i].code);
    }
    return '';
  }
  function vurguVar() {
    return !!aktifVurgu();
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
      kapaliKod = aktifVurgu();
      try { sessionStorage.setItem(SERIT_ANAHTARI, kapaliKod); } catch (x) { /* depolama kapalı */ }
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

  // Kapatılan şeridin kodu: aynı kod sepetteyken şerit oturum boyunca gelmez, başka bir vurgulu koda geçilirse gelir
  var kapaliKod = '';
  try { kapaliKod = sessionStorage.getItem(SERIT_ANAHTARI) || ''; } catch (e) { /* depolama kapalı */ }

  // Koleksiyon sayfası: şerit ve butonlar başlığın altında (sayfanın en üstünde değil); başka sayfada şerit en üstte
  function koleksiyonBasligi() {
    return document.querySelector('.collection-hero .collection-hero__title');
  }

  // Ürün butonlarının ikonları: menü başlığındaki kelimeye göre seçilir (24x24, çizgi + pastel dolgu).
  // "Sweatshirt" içinde "tshirt" geçtiği için sweat önce denetlenir.
  var IKONLAR = [
    { re: /sweat/, renk: '#bcd7ff', govde: '<path d="M9 3.5c.5 1.2 1.6 2 3 2s2.5-.8 3-2l3.6 1.3a2 2 0 0 1 1.3 1.6L21.5 17l-2.6.6L18 11v9.5H6V11l-.9 6.6-2.6-.6L4.1 6.4a2 2 0 0 1 1.3-1.6L9 3.5Z"/>', cizgi: '<path d="M2.7 15.2l2.6.5M21.3 15.2l-2.6.5M6 18.3h12"/>' },
    { re: /t-?shirt|ti[sş][oö]rt/, renk: '#ffe27a', govde: '<path d="M9 3.5c.5 1.2 1.6 2 3 2s2.5-.8 3-2l4.2 1.6c.5.2.8.6.9 1.1l.9 3.6-3 1V20.5H6v-9.7l-3-1 .9-3.6c.1-.5.4-.9.9-1.1L9 3.5Z"/>', cizgi: '<path d="M6 10.8V8.6M18 10.8V8.6"/>' },
    { re: /[cç]anta/, renk: '#ffc4cf', govde: '<path d="M5.5 9.5A4.5 4.5 0 0 1 10 5h4a4.5 4.5 0 0 1 4.5 4.5V19a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2Z"/>', cizgi: '<path d="M9.5 5V4a2.5 2.5 0 0 1 5 0v1M8.5 21v-4a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v4M8.5 10.5h7"/>' },
    { re: /[sş]apka|bere/, renk: '#b9ebc8', govde: '<path d="M4.5 15.5a7.5 7.5 0 0 1 15 0Z"/><path d="M3 15.5h15c2 0 3.5.9 3.5 2s-1.5 2-3.5 2H4.5A1.5 1.5 0 0 1 3 18Z"/>', cizgi: '<path d="M12 8V7.2M12 8c-1.8 1.8-2.6 4.4-2.6 7.5M12 8c1.8 1.8 2.6 4.4 2.6 7.5"/>' },
    { re: /kulakl/, renk: '#dccbff', govde: '<path d="M8.4 5.4 7.9 2.6l2.6 2Z"/><path d="m15.6 5.4.5-2.8-2.6 2Z"/><path d="M3 15.5A2.5 2.5 0 0 1 5.5 13H7v8H5.5A2.5 2.5 0 0 1 3 18.5Z"/><path d="M21 15.5a2.5 2.5 0 0 0-2.5-2.5H17v8h1.5a2.5 2.5 0 0 0 2.5-2.5Z"/>', cizgi: '<path d="M4.5 13.6V12a7.5 7.5 0 0 1 15 0v1.6"/>' },
    { re: /patch|yama/, renk: '#ffd2a8', govde: '<circle cx="12" cy="12" r="9"/>', cizgi: '<circle cx="12" cy="12" r="6.6" stroke-dasharray="1.6 1.7"/><path fill="currentColor" stroke-width="1" d="M12 8.6l.82 2.27 2.41.08-1.9 1.48.67 2.32L12 13.4l-2 1.35.67-2.32-1.9-1.48 2.41-.08Z"/>' },
    { re: /aksesuar/, renk: '#fff0a8', govde: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>', cizgi: '<path d="M18.5 16.5v4M16.5 18.5h4"/>' },
    { re: /./, renk: '#ebe6dd', govde: '<path d="M3 5v6.2a2 2 0 0 0 .6 1.4l8 8a2 2 0 0 0 2.8 0l6.2-6.2a2 2 0 0 0 0-2.8l-8-8A2 2 0 0 0 11.2 3H5a2 2 0 0 0-2 2Z"/>', cizgi: '<circle cx="7.5" cy="7.5" r="1.2"/>' }
  ];

  function ikonSvg(ad) {
    var a = String(ad || '').toLocaleLowerCase('tr');
    var ik = IKONLAR.filter(function (i) { return i.re.test(a); })[0];
    return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">' +
      '<g fill="' + ik.renk + '">' + ik.govde + '</g>' + ik.cizgi + '</svg>';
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
      return '<a class="kp-kod-menu__dugme" href="' + kacis(l.url) + '"' + (l.aktif ? ' aria-current="page"' : '') + '>' +
        '<span class="kp-kod-menu__ikon" aria-hidden="true">' + ikonSvg(l.ad) + '</span>' +
        '<span class="kp-kod-menu__ad">' + kacis(l.ad) + '</span></a>';
    }).join('');
    baslik.insertAdjacentElement('afterend', n);
  }

  function seritCiz() {
    var kod = aktifVurgu();
    var goster = !!kod && kod !== kapaliKod && !sepetSayfasi();
    var mevcut = document.querySelector('[data-kp-kod-serit]');
    if (mevcut && (!goster || mevcut.getAttribute('data-kp-kod-serit') !== kod)) {
      mevcut.remove();
      mevcut = null;
    }
    if (!goster || mevcut) return;
    var baslik = koleksiyonBasligi();
    var ana = document.getElementById('MainContent') || document.querySelector('main');
    if (!baslik && !ana) return;
    var s = document.createElement('div');
    s.className = 'kp-kod-serit';
    s.setAttribute('data-kp-kod-serit', kod);
    s.setAttribute('role', 'status');
    s.innerHTML = ETIKET + '<p class="kp-kod-serit__metin"><strong>' + kacis(kod) + ' kodu eklendi.</strong><br>' +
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
    var kod = aktifVurgu();
    var aktif = !!kod;
    var metin = kod + (TUTAR ? ' ile −' + TUTAR : ' kodun geçerli');
    Array.prototype.forEach.call(document.querySelectorAll('.card-wrapper'), function (w) {
      var var_ = w.querySelector('[data-kp-kod-kart]');
      var a = w.querySelector('a.product-link[href]');
      var uygun = aktif && a && kartlar[urunHandle(a.getAttribute('href'))];
      if (!uygun) {
        if (var_) var_.remove();
        return;
      }
      if (var_ && var_.textContent === metin) return;
      if (var_) var_.remove();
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
    if (VURGULAR.length && Object.keys(kartlar).length && document.body) {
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
