// Uyarı e-postaları ve SMS'ler. Gerçek sistemde ikisini de agent gönderir (python/eposta.py, python/sms.py).
// Gösterimde gerçekten gitmez, kime ne zaman gideceği hesaplanır ve içeriği gösterilir.

const epostaAlir = (k) => Boolean(k && k.eposta && !k.kapali && !k.epostaKapali);
const smsAlir = (k) => Boolean(k && k.tel && !k.kapali && !k.smsKapali);

// Yöneticiye her uyarıda, sorumlu teknisyene sayacın ayarına göre yazılır. Hatırlatma yalnızca yöneticiye gider.
function haberAlacaklar(s, hatirlatma, alir) {
  const liste = calisanlar(s.tesis).filter((k) => k.rol === "yonetici");
  if (!hatirlatma && haberAyari(s).sorumlu) liste.push(kisiBul(s.sorumlu));
  return [...new Set(liste)].filter(alir).map((k) => k.id);
}

// Gece 22.00 ile 07.00 arasında yalnızca acil olanlar gider, diğerleri sabahı bekler
function haberSaati(saat, acil, tesis) {
  const h = saat % 24;
  if (acil || !TESISLER[tesis].geceSessiz || (h >= 7 && h < 22)) return saat;
  return saat - h + 7 + (h >= 22 ? 24 : 0);
}

// Uyarının e-postasını ve SMS'ini, kimse bakmadıysa hatırlatmasını ekler. SMS yalnızca acil uyarıda gider.
function postayaKoy(u) {
  const s = sayacBul(u.sayac), t = TESISLER[s.tesis], acil = (u.hiz || 0) >= t.acil;
  u.postalar = u.postalar || [];
  if (u.bildiren) return;
  const alacaklar = (hatirlatma) => ({
    kime: t.eposta ? haberAlacaklar(s, hatirlatma, epostaAlir) : [],
    sms: t.sms && acil ? haberAlacaklar(s, hatirlatma, smsAlir) : [],
  });
  if (!u.postalar.length) {
    const ilk = alacaklar(false);
    if (!ilk.kime.length && !ilk.sms.length) return;
    u.postalar.push({ ...ilk, saat: haberSaati(saateCevir(u.kayitlar[0][3]), acil, s.tesis) });
  }
  const bakildi = u.kayitlar.find((k) => k[0] === 1);
  const hatirlatma = haberSaati(u.postalar[0].saat + t.hatirlat, acil, s.tesis);
  const kimseBakmadi = !bakildi || bakildi[3] > zamanaCevir(hatirlatma);
  const ikinci = alacaklar(true);
  if (u.postalar.length === 1 && hatirlatma <= suAn && kimseBakmadi && (ikinci.kime.length || ikinci.sms.length)) {
    u.postalar.push({ ...ikinci, saat: hatirlatma, hatirlatma: true });
  }
}

const kisiAdlari = (kime) => kime.map((id) => temiz(kisiBul(id).ad)).join(", ");

function kimeGitti(p) {
  if (p.kime.join() === p.sms.join()) return `E-posta ve SMS: ${kisiAdlari(p.kime)}`;
  return [p.kime.length ? `E-posta: ${kisiAdlari(p.kime)}` : "", p.sms.length ? `SMS: ${kisiAdlari(p.sms)}` : ""].filter(Boolean).join(". ");
}

// Uyarı sayfasında, ilk adımın altında görünen satır
function postaSatiri(u) {
  if (!(u.postalar || []).length || ben.rol === "izleyen") return "";
  const [ilk, ikinci] = u.postalar;
  const ne = ilk.saat > suAn ? `E-posta ${saatDe(ilk.saat)} gidecek` : kimeGitti(ilk);
  return `<div class="kucuk gri">${ne}${ikinci ? `. Hatırlatma ${saatYaz(ikinci.saat)}` : ""}. <a href="#eposta/${u.id}">Gör ›</a></div>`;
}

function epostaEkrani(id) {
  const u = benimUyarilarim().find((x) => x.id === id);
  if (!u || !(u.postalar || []).length) return uyarilarEkrani();
  const s = sayacBul(u.sayac), smsVar = u.postalar.some((p) => p.sms.length);
  return `
    <div class="ortala">
      ${geri("uyari/" + id, temiz(s.ad))}
      ${simge("zarf", 60)}
      ${baslik(smsVar ? "E-posta ve SMS" : "E-posta", "Gösterimde gerçekten gitmez, böyle görünür.")}
    </div>
    <div class="ilk-kart">${u.postalar.map((p) => (p.kime.length ? postaKarti(u, s, p) : "") + (p.sms.length ? smsKarti(u, s, p) : "")).join("")}</div>`;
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

// Türkçe harf olmayınca bir SMS'e 160 karakter sığıyor, bu yüzden harfler değiştirilip yazı kısa tutuluyor
const HARFLER = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", Ç: "C", Ğ: "G", İ: "I", Ö: "O", Ş: "S", Ü: "U", "’": "'" };

function smsYazisi(u, s, hatirlatma) {
  const yazi = `SU-NÖBET ${hatirlatma ? "hatırlatma" : "acil"}. ${s.ad}: ${u.ne}. Yer: ${s.yer || "yazılmamış"}. su-nobet.web.app`;
  return yazi.replace(/[çğıöşüÇĞİÖŞÜ’]/g, (harf) => HARFLER[harf]).slice(0, 160);
}

function smsKarti(u, s, p) {
  return `
    <article class="kart eposta sms">
      <dl>
        <div><dt>SMS</dt><dd>${p.sms.map((k) => temiz(`${kisiBul(k).ad}, ${kisiBul(k).tel}`)).join("<br>")}</dd></div>
        <div><dt>Saat</dt><dd>${tarihYaz(zamanaCevir(p.saat))}</dd></div>
      </dl>
      <p>${temiz(smsYazisi(u, s, p.hatirlatma))}</p>
    </article>`;
}
