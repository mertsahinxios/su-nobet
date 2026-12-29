// Üst menü, bildirimler, uyarı listesi, uyarı ayrıntısı ve müdahale kaydı

// ---------- Üst menü ve bildirimler ----------

function bildirimler() {
  return benimUyarilarim().map((u) => {
    let metin = cumle(u.ne), zaman = u.kayitlar[0][3], yeni = u.durum === 0;
    if (ben.rol === "teknisyen" && u.atanan === ben.id) {
      metin = "Bu iş sana verildi.";
      zaman = u.verildi || (u.kayitlar.find((k) => k[0] === 1) || u.kayitlar[0])[3];
      yeni = Boolean(u.verildi);
    } else if (ben.rol === "yonetici" && u.onarildi && u.durum === 2) {
      metin = "Onarım bitti, uyarıyı kapatabilirsin.";
      zaman = u.onarildi;
      yeni = true;
    }
    return { u, metin, zaman, yeni: yeni && !(u.okuyan || []).includes(ben.id) };
  }).sort((a, b) => b.zaman.localeCompare(a.zaman));
}

function okundu(u) {
  u.okuyan = [...(u.okuyan || []).filter((k) => k !== ben.id), ben.id];
}

function hepsiOkundu() {
  benimUyarilarim().forEach(okundu);
  ciz();
}

function ustMenu(ekran) {
  const acik = UST_EKRAN[ekran] || ekran;
  const menu = Object.keys(MENU).filter((e) => IZIN[ben.rol].includes(e)).map((e) => {
    const ad = e === "uyarilar" && ben.rol === "teknisyen" ? "İşlerim" : MENU[e];
    return `<a href="#${e}" ${e === acik ? 'aria-current="page"' : ""}>${ad}</a>`;
  }).join("");
  const liste = bildirimler();
  const yeni = liste.filter((b) => b.yeni).length;
  return `
    <header>
      <div class="ust">
        <a class="marka" href="#uyarilar">${simge("damla", 22)}SU-NÖBET</a>
        <nav aria-label="Ana menü">${menu}</nav>
        <div class="menu-sag">
          <a class="menu-simge" href="#yardim" aria-label="Yardım">${simge("soru", 25, "#6a6a70")}</a>
          <details>
            <summary aria-label="Bildirimler${yeni ? `, ${yeni} yeni` : ""}">${simge("zil", 25, "#6a6a70")}${yeni ? `<span class="sayi-rozet">${yeni}</span>` : ""}</summary>
            <div class="acilan liste">
              <div class="liste-ust"><h3>Bildirimler</h3>${yeni ? `<button class="link kucuk" onclick="hepsiOkundu()">Hepsini okundu say</button>` : ""}</div>
              ${liste.slice(0, 5).map((b) => `
                <a class="bildirim ${b.yeni ? "yeni" : ""}" href="#uyari/${b.u.id}">
                  <span><span class="ad">${temiz(sayacAdi(sayacBul(b.u.sayac)))}</span><span>${temiz(b.metin)}</span><span class="gri">${tarihYaz(b.zaman)}</span></span>
                </a>`).join("") || `<p class="bildirim gri">Bildirim yok.</p>`}
            </div>
          </details>
          <details>
            <summary aria-label="Hesap: ${temiz(ben.ad)}">${avatar(ben, "ufak")}${simge("asagi", 14, "#6a6a70")}</summary>
            <div class="acilan hesap">
              <div class="kalin">${temiz(ben.ad)}</div>
              <p class="kucuk gri">${ROL[ben.rol]}<br>${ben.tesisler.map((t) => temiz(TESISLER[t].ad)).join(", ")}</p>
              <a class="link" href="#hesabim">Hesabım</a>
              <a class="link" href="#yardim">Yardım</a>
              ${BELGELER.map((b) => `<a class="link" href="belgeler/${b.dosya}" target="_blank">${b.ad}<span class="kucuk gri">PDF</span></a>`).join("")}
              <button class="link" onclick="cikisYap()">Çıkış yap</button>
            </div>
          </details>
        </div>
      </div>
    </header>`;
}


// ---------- Uyarı listesi ----------

function uyariSatiri(u, ust, alt) {
  const s = sayacBul(u.sayac);
  return `
    <div class="satir">
      ${simge(s.simge, 30, "#6a6a70")}
      <span class="orta"><span class="kalin">${temiz(ust)}</span><span class="kucuk gri">${temiz(alt)}</span></span>
      <span class="durum-${u.durum}">${u.durum === 3 ? tarihYaz(u.bitis) : DURUM[u.durum]}</span>
      <a class="ok tamami" href="#uyari/${u.id}" aria-label="${temiz(ust)}, göster">›</a>
    </div>`;
}

const durumYazisi = (u) => (acilMi(u) ? `Acil, ${DURUM[u.durum].toLocaleLowerCase("tr")}` : DURUM[u.durum]);

function uyariKarti(u) {
  const s = sayacBul(u.sayac);
  const son7 = gunler(s.id, 7);
  return `
    <article class="kart uyari-karti">
      ${simge(s.simge, 46)}
      <div class="durum kucuk durum-${acilMi(u) ? 0 : u.durum}">${durumYazisi(u)}</div>
      <h2>${temiz(sayacAdi(s))}</h2>
      <p class="gri">${temiz(u.ne)}</p>
      <a class="link tamami" href="#uyari/${u.id}" aria-label="${temiz(sayacAdi(s))}, incele">İncele ›</a>
      <div class="cubuklar" aria-hidden="true">${son7.map((g) => `<span class="cubuk">${renkler(g, enYuksek(son7), 96)}</span>`).join("")}</div>
    </article>`;
}

function uyarilarEkrani() {
  const teknisyen = ben.rol === "teknisyen";
  const acik = benimUyarilarim().filter((u) => u.durum < 3).sort((a, b) => acilMi(b) - acilMi(a) || a.durum - b.durum);
  const kapanan = benimUyarilarim().filter((u) => u.durum === 3);
  let alt = teknisyen ? "Açık işin yok." : "Açık uyarı yok.";
  if (acik.length) alt = `${acik.length} açık ${teknisyen ? "işin" : "uyarı"} var.`;
  if (!benimSayaclarim().length) alt = "Sayaç eklenince uyarılar burada görünecek.";
  return `
    <div class="ortala">${baslik(teknisyen ? "İşlerim" : "Uyarılar", alt)}
      ${!benimSayaclarim().length && ben.rol === "yonetici" ? `<a class="dugme alt-kart" href="#basla">İlk adımlar</a>` : ""}</div>
    ${acik.length ? `<div class="kartlar">${acik.map(uyariKarti).join("")}</div>` : ""}
    ${kapanan.length ? `
      <section aria-label="Kapananlar">
        <h2>${teknisyen ? "Biten işler" : "Kapananlar"}</h2>
        <div class="kart liste-karti">${kapanan.map((u) => uyariSatiri(u, sayacAdi(sayacBul(u.sayac)), u.ne)).join("")}</div>
      </section>` : ""}
    ${ben.rol === "izleyen" || !benimSayaclarim().length ? "" : `<p class="bilgi-yazisi">Kaçağı kendin mi gördün? <a class="link" href="#bildir">Bildir ›</a></p>`}`;
}


// ---------- Uyarı ayrıntısı ----------

const gunNo = (z) => Number(z.slice(8, 10));

// Uyarı açıkken boşa akan su. bas ve son verilirse yalnızca o günler sayılır.
function uyarininSuyu(u, bas = 1, son = 28) {
  if (u.bildiren || u.eksik) return 0;
  return bosaAkan(u.sayac, Math.max(bas, gunNo(u.basladi)), Math.min(son, u.durum === 3 ? gunNo(u.bitis) : 28));
}

function uyariEkrani(id) {
  const u = benimUyarilarim().find((x) => x.id === id);
  if (!u) return uyarilarEkrani();
  okundu(u);
  const s = sayacBul(u.sayac);
  const son14 = gunler(s.id, 14);
  const bosa = uyarininSuyu(u);
  const bilgi = [];
  if (bosa) bilgi.push([litre(bosa), "boşa akan su"], [litre(u.hiz), "saatte fazladan akan"]);
  if (u.eksik) bilgi.push(u.eksik);
  if (u.sure) bilgi.push([u.sure + " saat", "içinde fark edildi"]);
  const yonetici = calisanlar(s.tesis).find((k) => k.rol === "yonetici");
  return `
    <div class="ortala">
      ${geri("uyarilar", ben.rol === "teknisyen" ? "İşlerim" : "Uyarılar")}
      ${simge(s.simge, 60)}
      <div class="durum durum-${acilMi(u) ? 0 : u.durum}">${durumYazisi(u)}</div>
      ${baslik(sayacAdi(s), cumle(u.ne))}
    </div>
    <div class="kart bosluklu ilk-kart">
      <div class="grafik-ust"><h3>Son 14 gün</h3>${renkAciklamasi(son14)}</div>
      ${grafik(son14.map((g) => ({ ...g, kirmizi: true, yazi: g.bosa ? sayiYaz(g.bosa) : "", alt: `<b>${g.gun}</b>${g.ad}` })),
        `Son 14 günde her gün akan su. ${u.ne}.`)}
    </div>
    ${bilgi.length ? `<div class="kart sayilar alt-kart">${sayilar(bilgi)}</div>` : ""}
    <div class="kart bosluklu alt-kart ortala">
      <div class="kalin">Neden uyarı geldi?</div>
      <p>${temiz(u.neden)}</p>
      <p class="gri">Başlangıç: ${tarihYaz(u.basladi, "long")}</p>
      <p class="gri">Yer: ${temiz(s.yer || "Yazılmamış")}</p>
      ${ben.rol === "izleyen" || s.kaldirildi ? "" : `<div class="dugmeler orta"><a class="link" href="#sayac/${s.id}">Sayacı gör ›</a><a class="link" href="#alarm/${s.id}">Alarm ayarı ›</a></div>`}
    </div>
    ${ben.rol === "izleyen" && yonetici ? `
      <div class="kart bosluklu alt-kart ortala">
        <div class="kalin">Tesisin yöneticisi</div>
        <p>${temiz(yonetici.ad)}, ${temiz(yonetici.tel)}</p>
      </div>` : ""}
    <section class="dar" id="mudahale" tabindex="-1" aria-label="Müdahale">
      <h2>Müdahale</h2>
      <ol class="kart adimlar">${DURUM.map((ad, i) => adim(u, ad, i)).join("")}</ol>
    </section>`;
}

// Müdahalenin bir adımı: yazılan notlar ve sıradaki işin formu
function adim(u, ad, i) {
  const yonetici = ben.rol === "yonetici", teknisyen = ben.rol === "teknisyen";
  let form = "";
  if (i === u.durum && i > 0 && i < 3 && yonetici) {
    form = devret
      ? kimeVerilsin(u, "Kime verilsin?", "İşi ver")
      : `<button class="link kucuk" onclick="devret = true; ciz('mudahale')">Başkasına ver</button>`;
  } else if (i === 2 && u.durum === 2 && teknisyen && !u.onarildi) {
    form = notFormu("yapilan", "Ne yapıldı?", "Onarım bitti", `onarimBitti('${u.id}')`);
  } else if (i === u.durum + 1 && !devret) {
    if (i === 1 && yonetici) form = kimeVerilsin(u, "Kim bakacak?", "İncelemeye al");
    if (i === 1 && teknisyen) form = `<div class="adim-formu"><div><button class="dugme" onclick="benBakiyorum('${u.id}')">Ben bakıyorum</button></div></div>`;
    if (i === 2 && (yonetici || teknisyen)) form = notFormu("bulgu", "Ne bulundu?", "Onarıma geçir", `onarimaGecir('${u.id}')`);
    if (i === 3 && yonetici) form = kapatmaFormu(u);
  }
  const sinif = i <= u.durum ? "bitti" : form ? "sirada" : "";
  return `
    <li class="${sinif}">
      <span class="isaret">${simge("tik", 14, "#ffffff")}</span>
      <div class="icerik">
        <div class="ad">${ad}</div>
        ${u.kayitlar.filter((k) => k[0] === i).map(([, metin, kim, zaman]) => `
          <div>${temiz(metin)}</div>
          <div class="kucuk gri">${kim ? temiz(kim) + ", " : ""}${tarihYaz(zaman)}</div>`).join("")}
        ${i === 0 ? postaSatiri(u) : ""}
        ${form}
      </div>
    </li>`;
}

function kimeVerilsin(u, soruYazisi, dugmeYazisi) {
  const s = sayacBul(u.sayac);
  const kisiler = calisanlar(s.tesis).filter((k) => !devret || k.id !== u.atanan).sort((a, b) => a.rol.localeCompare(b.rol));
  const secilen = kisiler.find((k) => k.id === s.sorumlu) || kisiler[0];
  return `
    <div class="adim-formu">
      <div class="secenekler" role="radiogroup" aria-label="${soruYazisi}">
        <span class="etiket">${soruYazisi}</span>
        <div class="cerceve">${kisiler.map((k) => `
          <label>${avatar(k, "ufak")}
            <span>${temiz(k.ad)}${k === ben ? " (sen)" : ""}<span class="kucuk gri">${ROL[k.rol]}, ${acikIsYazisi(k.id).toLocaleLowerCase("tr")}</span></span>
            <input type="radio" name="kim" value="${k.id}" ${k === secilen ? "checked" : ""}>
          </label>`).join("")}
        </div>
      </div>
      <div class="dugmeler">
        <button class="dugme" onclick="isVer('${u.id}')">${dugmeYazisi}</button>
        ${devret ? `<button class="link" onclick="devret = false; ciz('mudahale')">Vazgeç</button>` : ""}
      </div>
    </div>`;
}

const notAlani = (id, ad) => `<div><label class="etiket" for="${id}">${ad}</label><input class="giris-kutusu" id="${id}" autocomplete="off"></div>`;

const notFormu = (id, ad, dugme, is) => `
  <div class="adim-formu">
    ${notAlani(id, ad)}
    <div class="mesaj" id="mesaj" role="alert"></div>
    <div><button class="dugme" onclick="${is}">${dugme}</button></div>
  </div>`;

const kapatmaFormu = (u) => `
  <div class="adim-formu">
    <div><label class="etiket" for="sonuc">Sonuç</label>
      <select class="giris-kutusu" id="sonuc">
        <option value="">Seç</option><option>Kaçak onarıldı</option><option>Yanlış alarm</option><option>Planlı kullanım</option><option>Sayaç arızası</option>
      </select></div>
    ${notAlani("kapanis", "Not")}
    <div class="mesaj" id="mesaj" role="alert"></div>
    <div><button class="dugme" onclick="uyariyiKapat('${u.id}')">Uyarıyı kapat</button></div>
  </div>`;

// Her müdahale kaydında kim, ne zaman, ne yazdı tutulur
function kayitEkle(u, adimNo, metin) {
  const zaman = simdi();
  u.kayitlar.push([adimNo, metin, ben.ad, zaman]);
  u.okuyan = [ben.id];
  return zaman;
}

function isVer(id) {
  const u = uyariBul(id);
  const kisi = kisiBul(secili("kim"));
  if (u.durum === 0) {
    u.durum = 1;
    u.verildi = kayitEkle(u, 1, `${kisi.ad} bakıyor.`);
  } else {
    u.verildi = kayitEkle(u, u.durum, `Yeni sorumlu: ${kisi.ad}.`);
  }
  u.atanan = kisi.id;
  devret = false;
  ciz("mudahale");
}

// Sorumlu teknisyen yöneticiyi beklemeden işi üstüne alabilir
function benBakiyorum(id) {
  const u = uyariBul(id);
  u.durum = 1;
  u.atanan = ben.id;
  kayitEkle(u, 1, `${ben.ad} bakıyor.`);
  ciz("mudahale");
}

function onarimaGecir(id) {
  const u = uyariBul(id);
  if (deger("bulgu").length < 3) return hata("Kısa bir not yaz.");
  kayitEkle(u, 2, cumle(deger("bulgu")));
  u.durum = 2;
  ciz("mudahale");
}

function onarimBitti(id) {
  const u = uyariBul(id);
  if (deger("yapilan").length < 3) return hata("Kısa bir not yaz.");
  u.onarildi = kayitEkle(u, 2, "Onarım bitti. " + cumle(deger("yapilan")));
  ciz("mudahale");
}

function uyariyiKapat(id) {
  const u = uyariBul(id);
  if (!deger("sonuc")) return hata("Önce sonucu seç.");
  if (deger("kapanis").length < 3) return hata("Kısa bir not yaz.");
  kayitEkle(u, 3, `${deger("sonuc")}. ${cumle(deger("kapanis"))}`);
  u.durum = 3;
  u.bitis = "2026-12-28";
  if (!u.bildiren) kacagiDurdur(u.sayac);
  ciz("mudahale");
}

// Uyarı kapanınca örnek veride de fazladan akan su kesilir
function kacagiDurdur(sayac) {
  const o = OLCUMLER[sayac];
  if (o.bosa[27]) o.bosa[27] = o.bosa[27].map((x, saat) => (27 * 24 + saat < suAn ? x : 0));
}


// ---------- Elle kaçak bildirme ----------

function bildirEkrani() {
  if (bitti) return sonucKarti("Bildirildi", ben.rol === "yonetici" ? "Uyarılar sayfasına eklendi." : "Yöneticine haber verildi.", "uyarilar");
  return `
    <form class="kart form-karti" onsubmit="bildir(event)">
      ${simge("megafon", 64)}
      <h1>Kaçak bildir</h1>
      <p>Sayaç uyarı vermeden önce sen gördüysen buraya yaz.</p>
      <div class="haplar" role="radiogroup" aria-label="Nerede gördün?">
        <span class="etiket">Nerede gördün?</span>
        <div>${benimSayaclarim().map((s, i) => `<label><input type="radio" name="yer" value="${s.id}" ${i === 0 ? "checked" : ""}><span>${temiz(s.ad)}</span></label>`).join("")}</div>
      </div>
      <div class="alanlar">${alan("gordu", "Ne gördün?", "", 'placeholder="Lavabonun altından su damlıyor"')}</div>
      <div class="mesaj" id="mesaj" role="alert"></div>
      <button class="dugme genis">Bildir</button>
      <a class="link" href="#uyarilar">Vazgeç</a>
    </form>`;
}

function bildir(olay) {
  olay.preventDefault();
  if (deger("gordu").length < 3) return hata("Ne gördüğünü kısaca yaz.");
  const zaman = simdi();
  UYARILAR.unshift({
    id: "elle" + UYARILAR.length,
    sayac: secili("yer"),
    ne: deger("gordu").replace(/\.$/, ""),
    neden: `${ben.ad} gördü ve bildirdi.`,
    basladi: zaman, durum: 0, bildiren: ben.id, okuyan: [ben.id],
    kayitlar: [[0, "Elle bildirildi.", ben.ad, zaman]],
  });
  bitti = true;
  ciz();
}
