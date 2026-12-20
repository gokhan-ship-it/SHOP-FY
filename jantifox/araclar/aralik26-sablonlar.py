# Aralık 2026: ana sayfaya yeni bannerlar, İletişim ve Satış Noktalarımız'da yeni adres.
# Kullanım: python3 -I jantifox/araclar/aralik26-sablonlar.py  (depo kökünden)
# Şablonları yerinde düzenler; Shopify'ın JSON biçimini (2 boşluk girinti, üstteki yorum) korur.
# Tekrar çalıştırmak güvenlidir: yeni bloklar zaten varsa yeniden eklenmez.
import json
from urllib.parse import quote_plus

KOK = 'jantifox/templates/'


def oku(ad):
    c = open(KOK + ad, encoding='utf-8').read()
    i = c.index('{', c.index('*/')) if c.lstrip().startswith('/*') else c.index('{')
    return c[:i], json.loads(c[i:])


def yaz(ad, bas, j):
    open(KOK + ad, 'w', encoding='utf-8').write(bas + json.dumps(j, indent=2, ensure_ascii=False) + '\n')


def harita(sorgu):
    return 'https://www.google.com/maps/search/?api=1&query=' + quote_plus(sorgu)


YENI_ADRES_SATIR = 'Ortaköy Mah. Ambarlıdere Yolu Sk. Lotus World No:6 İç Kapı No:5'
YENI_ADRES_IL = '34347 Beşiktaş / İstanbul'

# ---------------------------------------------------------------- ana sayfa
bas, j = oku('index.json')
ss = j['sections']['slideshow_qjcEJr']
bloklar = ss['blocks']

# Slideshow en fazla 10 blok alır (kapalılar dahil). Halloween'den kalan, kapalı iki video slaytı çıkar.
for eski in ('slide_JWjKi4', 'slide_n9La9k'):
    if eski in bloklar:
        assert bloklar[eski].get('disabled') is True, eski + ' kapalı değil, silinmemeli'
        del bloklar[eski]
        ss['block_order'].remove(eski)

ortak = {
    'content_width': 500,
    'content_position': 'middle-center',
    'mobile_content_position': 'middle-center',
    'content_space': 'gap-y-4',
    'subheading': '',
    'heading': '',
    'heading_size': 'hxl',
    'content': '',
    'description_size': 'medium',
    'color_text': '#000000',
    'overlay_color': '#ffffff',
    'overlay_opacity': 0,
    'overlay_gradient': 'linear-gradient(180deg, rgba(0, 0, 0, 0) 100%, rgba(0, 0, 0, 0.3) 100%)',
    'button_text_1': '',
    'button_link_1': '',
    'button_type_1': 'primary',
    'button_text_2': '',
    'button_link_2': '',
    'button_type_2': 'primary',
}

# Aynı içerikte iki "Yaratıcılığın Durakları" bannerı vardı; fotoğrafları yanlarda olan 1. kaldı, 2. çıkarıldı.
# (2. görseller Shopify Files'ta duruyor, temada kullanılmıyor.)
if 'slide_SnAr02' in bloklar:
    del bloklar['slide_SnAr02']
    ss['block_order'].remove('slide_SnAr02')

yeni = {
    'slide_GiftYb': {
        # Hediye Rehberi: çantalar → tişörtler → çok amaçlı mini çantalar → diğerleri; patch yok (manuel koleksiyon).
        'slide_link': 'shopify://collections/hediye-rehberi',
        'video_background': True,
        'video_hosted': 'shopify://files/videos/jantifox-gift-guide-yilbasi26.mp4',
        'video_mobile': 'shopify://files/videos/jantifox-gift-guide-yilbasi26-mobil.mp4',
    },
    'slide_SnAr01': {
        'image': 'shopify://shop_images/jantifox-satis-noktalari-aralik26-1.jpg',
        'mobile_image': 'shopify://shop_images/jantifox-satis-noktalari-aralik26-1-mobil.jpg',
        'slide_link': 'shopify://pages/satis-noktalarimiz',
        'video_background': False,
    },
}
for bid, ayar in yeni.items():
    bloklar[bid] = {'type': 'slide', 'settings': {**ayar, **ortak}}
ss['block_order'] = list(yeni) + [b for b in ss['block_order'] if b not in yeni]
assert len(bloklar) <= 10 and set(bloklar) == set(ss['block_order'])
yaz('index.json', bas, j)

# ---------------------------------------------------------------- satış noktaları
bas, j = oku('page.satis-noktarimiz.json')
sn = j['sections']['satis_noktalari']
b = sn['blocks']

studio = b['location_jf_studio']['settings']
studio['district'] = 'Beşiktaş'
studio['address'] = YENI_ADRES_SATIR + '\n' + YENI_ADRES_IL
studio['map_url'] = harita('Lotus World, Ambarlıdere Yolu Sk. No:6, Ortaköy, Beşiktaş, İstanbul')
# Eski görsel, eski adresin (Sarıyer, İğde Sk.) harita ekran görüntüsüydü; yenisi gelene kadar kaldırıldı.
studio.pop('image', None)

b['group_vakkorama'] = {
    'type': 'group',
    'settings': {
        'label': 'Vakkorama',
        'title': 'Vakkorama Mağazaları',
        'description': '<p>JantiFox ürünlerini Vakkorama mağazalarında da bulabilirsiniz.</p>',
    },
}
vakkorama = [
    ('location_vk_akmerkez', 'İstanbul', 'Beşiktaş', 'Akmerkez',
     'Kültür Mah. Nispetiye Cad. Akmerkez No:56\n34340 Beşiktaş / İstanbul', 'Vakkorama Akmerkez İstanbul'),
    ('location_vk_zorlu', 'İstanbul', 'Beşiktaş', 'Zorlu Center',
     'Levazım Mah. Koru Sok. Zorlu Center No:2\n34340 Beşiktaş / İstanbul', 'Vakkorama Zorlu Center İstanbul'),
    ('location_vk_galataport', 'İstanbul', 'Beyoğlu', 'Galataport',
     'Kılıçali Paşa Mah. Meclis-i Mebusan Cad. Galataport\n34433 Beyoğlu / İstanbul', 'Vakkorama Galataport İstanbul'),
    ('location_vk_armada', 'Ankara', 'Yenimahalle', 'Armada AVM',
     'Beştepe Mah. Dumlupınar Blv. Armada AVM No:6\n06560 Yenimahalle / Ankara', 'Vakkorama Armada Ankara'),
    ('location_vk_01burda', 'Adana', 'Seyhan', '01 Burda AVM',
     'Ahmet Remzi Yüreğir Mah. Turhan Cemal Beriker Blv. No:162\n01130 Seyhan / Adana', 'Vakkorama 01 Burda Adana'),
]
for bid, sehir, ilce, ad, adres, arama in vakkorama:
    b[bid] = {
        'type': 'location',
        'settings': {
            'city': sehir,
            'district': ilce,
            'name': ad,
            'label': 'Vakkorama',
            'address': adres,
            'phone': '',
            'map_url': harita(arama),
            'featured': False,
        },
    }
for bid in ['group_vakkorama'] + [v[0] for v in vakkorama]:
    if bid not in sn['block_order']:
        sn['block_order'].append(bid)
assert set(b) == set(sn['block_order'])
yaz('page.satis-noktarimiz.json', bas, j)

# ---------------------------------------------------------------- iletişim
bas, j = oku('page.contact.json')
blk = j['sections']['image_with_text_HMjC49']['blocks']
adres_html = ('Ortaköy Mah. Ambarlıdere Yolu Sk. <br/>Lotus World No:6 İç Kapı No:5 <br/>'
              'Beşiktaş / İstanbul <br/>Posta Kodu: 34347')
blk['text_VjicCF']['settings']['text'] = (
    '<h5><strong>JantiFox Studio/Mağaza</strong></h5><p><strong>Adres</strong><br/>' + adres_html + '</p>')
blk['text_6eDW6h']['settings']['text'] = (
    '<h5><strong>Sene 88 Tekstil Hazır Giyim <br/>Ticaret Anonim Şirketi</strong></h5>'
    '<p><strong>Adres<br/></strong>' + adres_html + '</p>'
    '<p><strong>Telefon<br/></strong>0850 305 23 50</p>'
    '<p><strong>Vergi Dairesi<br/></strong>Beşiktaş</p>'
    '<p><strong>Vergi Kimlik No<br/></strong>7611167769</p>')
# 20.12.2026: İletişim'de yalnız şirket bilgisi kalsın (Ayşegül Hanım'ın isteği). Studio/Mağaza bloğu ve onu
# şirket bloğundan ayıran çizgi kapalı; silinmedi, editörde açılarak geri getirilebilir
for k in ('text_VjicCF', 'separator_qKrhne'):
    blk[k] = {'type': blk[k]['type'], 'disabled': True,
              **{a: v for a, v in blk[k].items() if a not in ('type', 'disabled')}}
yaz('page.contact.json', bas, j)
print('tamam')
