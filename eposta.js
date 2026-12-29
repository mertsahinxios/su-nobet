// Uyarı e-postaları. Gerçek sistemde e-postayı agent gönderir (python/eposta.py).
// Gösterimde e-posta gitmez, kime ne zaman gideceği hesaplanır ve içeriği gösterilir.

const epostaAlir = (k) => Boolean(k && k.eposta && !k.kapali && !k.epostaKapali);

// Yöneticiye her uyarıda, sorumlu teknisyene sayacın ayarına göre yazılır. Hatırlatma yalnızca yöneticiye gider.
function epostaAlacaklar(s, hatirlatma) {
  const liste = calisanlar(s.tesis).filter((k) => k.rol === "yonetici");
  if (!hatirlatma && haberAyari(s).sorumlu) liste.push(kisiBul(s.sorumlu));
  return [...new Set(liste)].filter(epostaAlir).map((k) => k.id);
}

// Gece 22.00 ile 07.00 arasında yalnızca acil olanlar gider, diğerleri sabahı bekler
function haberSaati(saat, acil, tesis) {
  const h = saat % 24;
  if (acil || !TESISLER[tesis].geceSessiz || (h >= 7 && h < 22)) return saat;
  return saat - h + 7 + (h >= 22 ? 24 : 0);
}

// Uyarının e-postasını, kimse bakmadıysa hatırlatmasını ekler
function postayaKoy(u) {
  const s = sayacBul(u.sayac), t = TESISLER[s.tesis], acil = (u.hiz || 0) >= t.acil;
  u.postalar = u.postalar || [];
  if (!t.eposta || u.bildiren) return;
  if (!u.postalar.length) {
    const kime = epostaAlacaklar(s);
    if (!kime.length) return;
    u.postalar.push({ kime, saat: haberSaati(saateCevir(u.kayitlar[0][3]), acil, s.tesis) });
  }
  const bakildi = u.kayitlar.find((k) => k[0] === 1);
  const hatirlatma = haberSaati(u.postalar[0].saat + t.hatirlat, acil, s.tesis);
  const kimseBakmadi = !bakildi || bakildi[3] > zamanaCevir(hatirlatma);
  if (u.postalar.length === 1 && hatirlatma <= suAn && kimseBakmadi && epostaAlacaklar(s, true).length) {
    u.postalar.push({ kime: epostaAlacaklar(s, true), saat: hatirlatma, hatirlatma: true });
  }
}

const kisiAdlari = (kime) => kime.map((id) => temiz(kisiBul(id).ad)).join(", ");

// Uyarı sayfasında, ilk adımın altında görünen satır
function postaSatiri(u) {
  if (!(u.postalar || []).length || ben.rol === "izleyen") return "";
  const [ilk, ikinci] = u.postalar;
  const ne = ilk.saat > suAn ? `E-posta ${saatDe(ilk.saat)} gidecek` : `E-posta: ${kisiAdlari(ilk.kime)}`;
  return `<div class="kucuk gri">${ne}${ikinci ? `. Hatırlatma ${saatYaz(ikinci.saat)}` : ""}. <a href="#eposta/${u.id}">Gör ›</a></div>`;
}

function epostaEkrani(id) {
  const u = benimUyarilarim().find((x) => x.id === id);
  if (!u || !(u.postalar || []).length) return uyarilarEkrani();
  const s = sayacBul(u.sayac);
  return `
    <div class="ortala">
      ${geri("uyari/" + id, temiz(s.ad))}
      ${simge("zarf", 60)}
      ${baslik("E-posta", "Gösterimde gerçekten gitmez, böyle görünür.")}
    </div>
    <div class="ilk-kart">${u.postalar.map((p) => postaKarti(u, s, p)).join("")}</div>`;
}

function postaKarti(u, s, p) {
  const acil = (u.hiz || 0) >= TESISLER[s.tesis].acil;
  const konu = `${p.hatirlatma ? "Hatırlatma, " : acil ? "Acil, " : ""}${s.ad}: ${u.ne}`;
  return `
    <article class="kart eposta">
      <dl>
        <div><dt>Kime</dt><dd>${p.kime.map((k) => temiz(`${kisiBul(k).ad}, ${kisiBul(k).eposta}`)).join("<br>")}</dd></div>
        <div><dt>Konu</dt><dd class="kalin">${temiz(konu)}</dd></div>
        <div><dt>Saat</dt><dd>${tarihYaz(zamanaCevir(p.saat))}</dd></div>
      </dl>
      <p>Merhaba,<br>${p.hatirlatma ? `${temiz(s.ad)} sayacındaki uyarıya henüz kimse bakmadı.` : `${temiz(s.ad)} sayacından uyarı geldi.`}</p>
      <p>Neden: ${temiz(u.neden)}<br>Başlangıç: ${tarihYaz(u.basladi)}<br>Yer: ${temiz(s.yer || "yazılmamış")}<br>Tesis: ${temiz(TESISLER[s.tesis].ad)}</p>
      <a class="dugme" href="#uyari/${u.id}">Uyarıyı aç</a>
    </article>`;
}
