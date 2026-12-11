// Çevrimdışı: sepet çekmecesinden açılan seçim penceresinde (hediye seçimi, renk listesi) Escape yalnız pencereyi kapatmalı, çekmece açık kalmalı. Mağazaya istek atmaz.
// Çalıştır: node test/kampanya/escape-cekmece.mjs
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const kesit = (f) => { const s = fs.readFileSync(f, 'utf8'); const i = s.indexOf('function odakTuzagi'); let d = 0, j = s.indexOf('{', i); for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; } return s.slice(i, j + 1); };
const b = await chromium.launch();
let hepsi = true;
for (const [ad, f] of [['yeni', new URL('../../assets/kisisel-hediye.js', import.meta.url).pathname]]) {
  const p = await b.newPage();
  await p.setContent(`<button id="dis">dış</button><cart-drawer class="active"><div id="CartDrawer"><button id="baska">Farklı bir sweatshirt seç</button></div></cart-drawer>
  <script>
    // Temanın cart-drawer.js'indeki gibi: keyup Escape → close
    customElements.define('cart-drawer', class extends HTMLElement { constructor(){ super(); this.addEventListener('keyup', e => e.code === 'Escape' && this.classList.remove('active')); } });
    ${kesit(f)}
    var pencere = document.createElement('div'); pencere.hidden = true; pencere.innerHTML = '<button id="ic">Mavi</button><button id="ic2">Bej</button>'; document.body.appendChild(pencere);
    function kapat(){ pencere.hidden = true; document.getElementById('baska').focus(); }
    odakTuzagi(pencere, kapat);
    document.getElementById('baska').addEventListener('click', function(){ pencere.hidden = false; document.getElementById('ic').focus(); });
  </script>`);
  // 1) Pencereyi aç, Escape: pencere kapanmalı, çekmece açık kalmalı, odak düğmeye dönmeli
  await p.click('#baska'); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  const r1 = await p.evaluate(() => ({ pencereKapali: document.querySelector('div[hidden]') !== null, cekmeceAcik: document.querySelector('cart-drawer').classList.contains('active'), odak: document.activeElement.id }));
  // 2) Pencere kapalıyken ikinci Escape: çekmece kapanmalı (temanın normal davranışı bozulmamalı)
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  const r2 = await p.evaluate(() => ({ cekmeceAcik: document.querySelector('cart-drawer').classList.contains('active') }));
  // 3) Tab tuzağı hâlâ çalışıyor mu (yeni sürümde keydown dalı değişti)
  await p.evaluate(() => document.querySelector('cart-drawer').classList.add('active'));
  await p.click('#baska'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
  const r3 = await p.evaluate(() => document.activeElement.id);
  const ok = r1.pencereKapali && r1.cekmeceAcik && r1.odak === 'baska' && !r2.cekmeceAcik && r3 === 'ic';
  if (ad === 'yeni') hepsi = ok;
  console.log(`${ad}: 1. Escape → pencere kapandı=${r1.pencereKapali}, çekmece açık=${r1.cekmeceAcik}, odak=${r1.odak} | 2. Escape → çekmece açık=${r2.cekmeceAcik} | Tab tuzağı odak=${r3} → ${ok ? 'GEÇTİ' : 'KALDI'}`);
  await p.close();
}
await b.close();
process.exit(hepsi ? 0 : 1);
