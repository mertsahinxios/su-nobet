// Alarm ayarları: tesisin genel sınırları ve her sayacın kendi ayarı

const KURALLAR = [
  { id: "ani", ad: "Ani artış", yazi: "Bir saatte normalden bu kadar fazla su akarsa", birim: "litre", adim: 10 },
  { id: "gece", ad: "Gece sızıntısı", yazi: "Saat 00.00 ile 06.00 arasında bundan fazla su akarsa", birim: "litre", adim: 10 },
  { id: "kesintisiz", ad: "Kesintisiz akış", yazi: "Su bu süre boyunca hiç kesilmezse", birim: "saat", adim: 1 },
  { id: "durma", ad: "Sayaç durması", yazi: "Su kullanılan saatlerde sayaç bu süre hiç dönmezse", birim: "saat", adim: 1 },
  { id: "kesinti", ad: "Veri kesintisi", yazi: "Bu süre ölçüm gelmezse", birim: "saat", adim: 1 },
];
const KAPALIYKEN = { ani: 120, gece: 40, kesintisiz: 24, durma: 6, kesinti: 3 };     // kural yeniden açılınca yazılacak değer

const DUZEYLER = [
  { id: "tesis", ad: "Tesisin ayarı", alt: "Bütün sayaçlarda aynı sınırlar" },
  { id: "hassas", ad: "Hassas", alt: "Küçük kaçakları da haber verir, boşuna uyarı artar" },
  { id: "dengeli", ad: "Dengeli", alt: "Sınırlar bu sayacın geçmişine göre seçilir" },
  { id: "az", ad: "Az uyarı", alt: "Yalnızca belirgin kaçaklar, küçükler kaçabilir" },
];
const DUZEY_ADI = { ...Object.fromEntries(DUZEYLER.map((d) => [d.id, d.ad])), elle: "Elle ayarlandı" };

let alarmFormu = null;     // ekranda değiştirilen ama henüz kaydedilmeyen ayar
let denemeSonucu = "";

const uyariSayisiYazisi = (sayi) => (sayi ? `ayda ${sayi} uyarı` : "uyarı yok");


// ---------- Kural satırları ----------

// Kural listesi: aç kapa düğmesi, açıklama ve sınır kutusu. Düğmeye basılınca is(), sayı yazılınca isYazildi() çalışır.
const kuralListesi = (sinir, kilitli, is) => `
  <div class="kart liste-karti">${KURALLAR.map((k) => {
    const acik = sinir[k.id] > 0;
    return `
      <div class="ayar">
        ${anahtar("acik-" + k.id, acik, k.ad, `onchange="${is}('${k.id}')" ${kilitli ? "disabled" : ""}`)}
        <label for="${k.id}"><span class="kalin">${k.ad}</span><span class="kucuk gri">${acik ? k.yazi : "Kapalı"}</span></label>
        ${acik ? `<span class="sayi"><input class="giris-kutusu" id="${k.id}" value="${sinir[k.id]}" inputmode="numeric" autocomplete="off" ${kilitli ? "disabled" : `oninput="${is}Yazildi()" onchange="${is}Yazildi(true)"`}><span class="birim">${k.birim}</span></span>` : ""}
      </div>`;
  }).join("")}
  </div>`;

// Ekrandaki sınırları okur. Yanlış yazılan varsa uyarı yazısını döndürür.
function kurallariOku(eski) {
  const sinir = {};
  for (const k of KURALLAR) {
    if (!kutu("acik-" + k.id).checked) sinir[k.id] = 0;
    else if (!kutu(k.id)) sinir[k.id] = KAPALIYKEN[k.id];
    else {
      const yazi = deger(k.id).replace(/\./g, "");
      if (!/^\d+$/.test(yazi) || Number(yazi) < 1) return { hata: `${k.ad} için 1 ya da daha büyük bir sayı yaz.`, sinir: { ...eski } };
      sinir[k.id] = Number(yazi);
    }
  }
  return { sinir };
}


// ---------- Sayaç sayfasındaki özet ----------

function alarmOzeti(s) {
  const sinir = gecerliSinir(s), kendi = alarmDuzeyi(s) !== "tesis";
  const yazilar = KURALLAR.map((k) => `<span class="${sinir[k.id] ? "" : "kapali"}">${k.ad} ${sinir[k.id] ? `${sayiYaz(sinir[k.id])} ${k.birim}` : "kapalı"}</span>`);
  return `
    <section class="dar">
      <h2>Alarm ayarı</h2>
      <div class="kart bosluklu ortala">
        <div class="kalin">${DUZEY_ADI[alarmDuzeyi(s)]}</div>
        <p class="gri">${kendi ? "Bu sayacın kendi sınırları var." : "Tesisin genel sınırları kullanılıyor."}${susturuldu(s) ? ` Alarm ${saatE(s.alarm.sustur)} kadar susturuldu.` : ""}</p>
        <div class="etiketler">${yazilar.join("")}</div>
        <a class="link" href="#alarm/${s.id}">${ben.rol === "yonetici" ? "Değiştir" : "Göster"} ›</a>
      </div>
    </section>`;
}


// ---------- Sayacın alarm sayfası ----------

function alarmEkrani(id) {
  const s = benimSayaclarim().find((x) => x.id === id);
  if (!s) return sayaclarEkrani();
  if (!alarmFormu || alarmFormu.sayac !== id) {
    alarmFormu = { sayac: id, duzey: alarmDuzeyi(s), sinir: gecerliSinir(s), haber: haberAyari(s) };
    alarmFormu.sayilar = Object.fromEntries(DUZEYLER.map((d) => [d.id, gelecekUyarilar(s, duzeySiniri(s, d.id)).length]));
  }
  const f = alarmFormu, kilitli = ben.rol !== "yonetici";
  const sorumlu = kisiBul(s.sorumlu), t = TESISLER[s.tesis];
  const nasil = (t.eposta ? "uygulamadan ve e-postayla" : "uygulamadan") + (t.sms ? ", acilse SMS ile de" : "");
  return `
    <div class="ortala">
      ${geri("sayac/" + id, temiz(s.ad))}
      ${simge("zil", 60)}
      ${baslik("Alarm ayarı", kilitli ? "Sınırları yönetici değiştirir. Bakım sırasında susturabilirsin." : `${s.ad} hangi durumda haber versin?`)}
    </div>
    <section class="dar" style="margin-top: 36px" id="duzeyler">${duzeyListesi(s)}</section>
    <div class="dar kart bosluklu alt-kart" id="onizleme">${onizleme(s)}</div>
    <section class="dar">
      <h2>Sınırlar</h2>
      ${kuralListesi(f.sinir, kilitli, "alarmDegisti")}
      <p class="bilgi-yazisi" id="mesaj" role="alert"></p>
    </section>
    <section class="dar">
      <h2>Dene</h2>
      <div class="kart bosluklu ortala">
        <div class="deneme-satiri"><label for="deneme-litre">Saatte</label><input class="giris-kutusu" id="deneme-litre" value="${f.deneme || 60}" inputmode="numeric" autocomplete="off"><span>litre kaçak olsa ne zaman haber gelir?</span></div>
        <button class="dugme alt-kart" onclick="kacakDene('${id}')">Dene</button>
        <p class="alt-kart" id="deneme-sonuc" role="status">${denemeSonucu}</p>
      </div>
    </section>
    <section class="dar">
      <h2>Haber verme</h2>
      <div class="kart liste-karti">
        <div class="ayar">${anahtar("haber-sorumlu", f.haber.sorumlu, "Sorumluya haber ver", `${kilitli ? "disabled" : ""} onchange="alarmFormu.haber.sorumlu = this.checked"`)}
          <label for="haber-sorumlu"><span class="kalin">Sorumlu teknisyen</span><span class="kucuk gri">${sorumlu ? `${temiz(sorumlu.ad)}, ${nasil}` : "Bu sayacın sorumlusu yok"}</span></label></div>
        <div class="ayar">${anahtar("haber-yonetici", true, "Yöneticiye haber ver", "disabled")}
          <label for="haber-yonetici"><span class="kalin">Yönetici</span><span class="kucuk gri">Her uyarıda, ${nasil}</span></label></div>
        <div class="ayar">
          <label><span class="kalin">Sustur</span><span class="kucuk gri">${susturuldu(s) ? `${saatE(s.alarm.sustur)} kadar uyarı gelmeyecek` : "Bakım ya da havuz doldurma gibi planlı işlerde"}</span></label>
          <span class="dugmeler">${susturuldu(s)
            ? `<button class="link" onclick="sustur('${id}', 0)">Yeniden aç</button>`
            : `<button class="link" onclick="sustur('${id}', 2)">2 saat</button><button class="link" onclick="sustur('${id}', 8)">8 saat</button>`}</span>
        </div>
      </div>
    </section>
    ${kilitli ? "" : `<div class="ortala ilk-kart"><button class="dugme" onclick="alarmKaydet('${id}')">Kaydet</button><p class="alt-kart" id="kayit-sonucu" role="status"></p></div>`}`;
}

// Hazır ayarlar ve her birinin bu ay kaç uyarı vereceği
function duzeyListesi(s) {
  const f = alarmFormu, liste = DUZEYLER.map((d) => ({ ...d, sag: uyariSayisiYazisi(f.sayilar[d.id]) }));
  if (f.duzey === "elle") liste.push({ id: "elle", ad: "Elle ayarlandı", alt: "Sınırları sen yazdın", sag: uyariSayisiYazisi(gelecekUyarilar(s, f.sinir).length) });
  return secimListesi("duzey", liste, f.duzey, "Ne kadar hassas olsun?", ben.rol === "yonetici" ? `onchange="duzeySec(this.value)"` : "disabled");
}

// Seçilen sınırlarla bu ay hangi günlerde uyarı gelirdi? Üstünde kırmızı nokta olan günler
function onizleme(s) {
  const gelen = gelecekUyarilar(s, alarmFormu.sinir), ay = gunler(s.id, 28);
  const uyariGunleri = gelen.map((u) => Math.floor(u.gelis / 24) + 1);
  const yazi = gelen.length
    ? `Bu ayarla bu ay ${gelen.length} uyarı gelirdi. İlki ${tarihYaz(zamanaCevir(gelen[0].gelis))}, ${KURAL_ADI[gelen[0].kural].toLocaleLowerCase("tr")}.`
    : "Bu ayarla bu ay hiç uyarı gelmezdi.";
  return `
    <div class="ay-grafigi" aria-hidden="true">${ay.map((g) => `
      <span class="cubuk">${uyariGunleri.includes(g.gun) ? `<span class="uyari-noktasi"></span>` : ""}${renkler(g, enYuksek(ay), 84)}</span>`).join("")}
    </div>
    <div class="ay-uclari kucuk gri" aria-hidden="true"><span>1 Aralık</span><span>Bugün</span></div>
    <p class="ortala alt-kart" role="status">${yazi}</p>`;
}

function duzeySec(duzey) {
  const s = sayacBul(alarmFormu.sayac);
  alarmFormu.duzey = duzey;
  if (duzey !== "elle") alarmFormu.sinir = duzeySiniri(s, duzey);
  denemeSonucu = "";
  ciz();
}

// Sınırlardan biri değiştirilince ayar "Elle ayarlandı" olur
function alarmDegisti(kural) {
  const { sinir, hata: yanlis } = kurallariOku(alarmFormu.sinir);
  if (!yanlis) Object.assign(alarmFormu, { sinir, duzey: "elle" });
  denemeSonucu = "";
  ciz("acik-" + kural);
}

// Sayı yazılırken sayfa baştan çizilmez, yalnızca sonuç yenilenir
function alarmDegistiYazildi(bittiMi) {
  const s = sayacBul(alarmFormu.sayac), { sinir, hata: yanlis } = kurallariOku(alarmFormu.sinir);
  if (yanlis) return bittiMi && hata(yanlis);
  mesaj("");
  if (JSON.stringify(sinir) === JSON.stringify(alarmFormu.sinir)) return;
  Object.assign(alarmFormu, { sinir, duzey: "elle" });
  denemeSonucu = "";
  kutu("deneme-sonuc").textContent = "";
  kutu("duzeyler").innerHTML = duzeyListesi(s);
  kutu("onizleme").innerHTML = onizleme(s);
}

function alarmKaydet(id) {
  const s = sayacBul(id), { sinir, hata: yanlis } = kurallariOku(alarmFormu.sinir);
  if (yanlis) return hata(yanlis, "kayit-sonucu");
  const f = alarmFormu;
  s.alarm = { ...(s.alarm || {}), duzey: f.duzey, sinir: f.duzey === "tesis" ? undefined : sinir, haber: { ...f.haber } };
  kaydet();
  mesaj(f.duzey === "tesis" ? "Kaydedildi. Bu sayaç tesisin ayarını kullanıyor." : "Kaydedildi. Agent yeni sınırları bir sonraki okumada alacak.", "kayit-sonucu");
}

function sustur(id, saat) {
  const s = sayacBul(id);
  s.alarm = { duzey: "tesis", ...(s.alarm || {}), sustur: saat ? suAn + saat : 0 };
  ciz();
}

// Kaçak olmayan bir haftaya örnek kaçak ekler ve kuralları çalıştırır
function kacakDene(id) {
  const s = sayacBul(id), t = TESISLER[s.tesis], su = Number(deger("deneme-litre"));
  if (!su || su < 1) {
    denemeSonucu = `<span class="hatali">Saatte kaç litre, yaz.</span>`;
    return ciz("deneme-litre");
  }
  alarmFormu.deneme = su;
  const bas = 14 * 24 + 2, son = 20 * 24, olcum = olcumDizisi(id, Math.min(son, suAn));
  if (olcum.filter((x) => x != null).length < 14 * 24) {
    denemeSonucu = "Denemek için en az iki haftalık ölçüm gerekiyor.";
    return ciz("deneme-litre");
  }
  const tum = { ...TIP_SINIRI[t.tip], ...alarmFormu.sinir };
  const once = uyarilariBul(olcum, tum, new Gecmis(olcum, t.tatiller)).map((u) => u.kural + u.baslangic);
  const kacakli = olcum.map((x, i) => (i >= bas && x != null ? x + su : x));
  const gelen = uyarilariBul(kacakli, tum, new Gecmis(kacakli, t.tatiller)).find((u) => u.gelis > bas && !once.includes(u.kural + u.baslangic));
  denemeSonucu = gelen
    ? `<b>${gelen.gelis - bas} saat sonra</b> haber gelirdi. Kural: ${KURAL_ADI[gelen.kural].toLocaleLowerCase("tr")}.`
    : "Bu kaçak beş günde bulunamazdı. Daha hassas bir ayar seçebilirsin.";
  ciz("deneme-litre");
}


// ---------- Ayarlar ----------

const AYAR_SAYFALARI = [["ayarlar", "Alarmlar"], ["ayarlar/bildirim", "Bildirimler"], ["ayarlar/tesis", "Tesis"]];

function ayarlarEkrani(bolum) {
  const secilen = bolum ? "ayarlar/" + bolum : "ayarlar";
  const icerik = { bildirim: bildirimAyari, tesis: tesisAyari }[bolum] || genelAlarmAyari;
  return `
    <div class="ortala">
      <h1>Ayarlar</h1>
      <div class="alt-kart">${sekmeler(secilen, AYAR_SAYFALARI, "Ayar sayfaları")}</div>
    </div>
    ${icerik()}`;
}

const kaydetSatiri = (is) => `<div class="ortala alt-kart"><button class="dugme" onclick="${is}">Kaydet</button><p class="alt-kart" id="mesaj" role="status"></p></div>`;

let genelForm = null;

function genelAlarmAyari() {
  const tesis = ben.tesisler[0], kendi = benimSayaclarim().filter((s) => alarmDuzeyi(s) !== "tesis");
  genelForm = genelForm || tesisSiniri(tesis);
  return `
    <section class="dar" style="margin-top: 32px">
      <p class="bilgi-yazisi" style="margin: 0 0 18px">Bu sınırlar kendi ayarı olmayan bütün sayaçlarda geçerli.</p>
      ${kuralListesi(genelForm, false, "genelDegisti")}
      <div class="ortala"><button class="link" onclick="genelForm = sadeceSinirlar(TIP_SINIRI[tesisim().tip]); ciz()">Tesis tipinin başlangıç değerlerine dön</button></div>
      ${kaydetSatiri("genelKaydet()")}
    </section>
    <section class="dar">
      <h2>Kendi ayarı olan sayaçlar</h2>
      ${kendi.length ? `<div class="kart liste-karti">${kendi.map((s) => `
        <div class="satir">${simge(s.simge, 30)}<span class="orta"><span class="kalin">${temiz(s.ad)}</span></span><span class="gri">${DUZEY_ADI[alarmDuzeyi(s)]}</span>
          <a class="ok tamami" href="#alarm/${s.id}" aria-label="${temiz(s.ad)}, alarm ayarı">›</a></div>`).join("")}</div>`
        : `<p class="bilgi-yazisi">Yok. Bir sayacın sayfasındaki Alarm ayarı kısmından ona özel sınır verebilirsin.</p>`}
    </section>`;
}

function genelDegisti(kural) {
  genelForm = kurallariOku(genelForm).sinir;
  ciz("acik-" + kural);
}

function genelDegistiYazildi(bittiMi) {
  const { sinir, hata: yanlis } = kurallariOku(genelForm);
  if (yanlis) return bittiMi && hata(yanlis);
  genelForm = sinir;
  mesaj("");
}

function genelKaydet() {
  const { sinir, hata: yanlis } = kurallariOku(genelForm);
  if (yanlis) return hata(yanlis);
  tesisim().sinir = sinir;
  kaydet();
  mesaj("Kaydedildi. Agent’lar yeni sınırları bir sonraki okumada alacak.");
}

function bildirimAyari() {
  const t = tesisim(), ornek = benimUyarilarim().find((u) => (u.postalar || []).some((p) => p.sms.length));
  const satir = (id, ad, yazi, sag) => `<div class="ayar"><label for="${id}"><span class="kalin">${ad}</span><span class="kucuk gri">${yazi}</span></label>${sag}</div>`;
  const sayiKutusu = (id, x, birim) => `<span class="sayi"><input class="giris-kutusu" id="${id}" value="${x}" inputmode="numeric" autocomplete="off"><span class="birim">${birim}</span></span>`;
  return `
    <section class="dar" style="margin-top: 32px">
      <div class="kart liste-karti">
        ${satir("acil", "Acil sayılan kaçak", "Saatte bundan fazla su boşa akıyorsa uyarı en üste çıkar", sayiKutusu("acil", t.acil, "litre"))}
        ${satir("hatirlat", "Hatırlatma", "Bu süre kimse bakmazsa yöneticiye yeniden haber verilir", sayiKutusu("hatirlat", t.hatirlat, "saat"))}
        ${satir("eposta", "E-posta", "Uyarı yöneticiye ve sayacın sorumlusuna e-postayla da gelir", anahtar("eposta", t.eposta, "E-posta"))}
        ${satir("sms", "SMS", "Acil uyarı, telefonu yazılı kişilere SMS ile de gider", anahtar("sms", t.sms, "SMS"))}
        ${satir("gece-sessiz", "Gece yalnızca acil olanlar", "22.00 ile 07.00 arasında diğer uyarılar sabaha kalır", anahtar("gece-sessiz", t.geceSessiz, "Gece yalnızca acil olanlar"))}
      </div>
      ${kaydetSatiri("bildirimKaydet()")}
      <p class="bilgi-yazisi">E-postayı ve SMS’i agent gönderir, gösterimde gerçekten gitmez. ${ornek ? `<a href="#eposta/${ornek.id}">Örneğine bak ›</a>` : ""}</p>
    </section>`;
}

function bildirimKaydet() {
  const acil = Number(deger("acil")), hatirlat = Number(deger("hatirlat"));
  if (!(acil >= 1) || !Number.isInteger(acil)) return hata("Acil sayılan kaçak için bir sayı yaz.");
  if (!(hatirlat >= 1) || !Number.isInteger(hatirlat)) return hata("Hatırlatma için bir sayı yaz.");
  Object.assign(tesisim(), { acil, hatirlat, eposta: kutu("eposta").checked, sms: kutu("sms").checked, geceSessiz: kutu("gece-sessiz").checked });
  kaydet();
  mesaj("Kaydedildi.");
}

function tesisAyari() {
  const t = tesisim();
  return `
    <section class="dar" style="margin-top: 32px">
      <div class="kart liste-karti">
        <div class="ayar"><label for="tesis-ad" class="kalin">Adı</label><input class="giris-kutusu" id="tesis-ad" value="${temiz(t.ad)}" autocomplete="off"></div>
        <div class="ayar"><label for="tesis-sehir" class="kalin">Şehir</label><input class="giris-kutusu" id="tesis-sehir" value="${temiz(t.sehir)}" autocomplete="off"></div>
        <div class="ayar">
          <label for="tesis-tip"><span class="kalin">Tipi</span><span class="kucuk gri">Başlangıç sınırları tipe göre gelir</span></label>
          <select class="giris-kutusu" id="tesis-tip">
            ${Object.keys(TIPLER).map((x) => `<option value="${x}" ${x === t.tip ? "selected" : ""}>${TIPLER[x]}</option>`).join("")}
          </select>
        </div>
      </div>
      ${kaydetSatiri("tesisKaydet()")}
    </section>
    <section class="dar">
      <h2>Tatil günleri</h2>
      <div class="kart bosluklu">
        <p class="gri">Tatilde bina boş olur. Bu günler hafta sonu gibi değerlendirilir, böylece kaçak daha çabuk fark edilir.</p>
        ${t.tatiller.length ? `<div class="etiketler sol">${t.tatiller.map((g) => `<span>${g} Aralık <button class="link kucuk" onclick="tatilSil(${g})" aria-label="${g} Aralık tatilini sil">Sil</button></span>`).join("")}</div>` : ""}
        <div class="deneme-satiri alt-kart"><label for="tatil">Gün ekle</label><input class="giris-kutusu genis-kutu" type="date" id="tatil" min="2026-12-01" max="2026-12-31"><button class="dugme" onclick="tatilEkle()">Ekle</button></div>
        <div class="mesaj" id="tatil-mesaj" role="alert"></div>
      </div>
    </section>`;
}

function tesisKaydet() {
  if (!deger("tesis-ad")) return hata("Tesisin adını yaz.");
  const t = tesisim(), tipDegisti = t.tip !== deger("tesis-tip");
  Object.assign(t, { ad: deger("tesis-ad"), sehir: deger("tesis-sehir"), tip: deger("tesis-tip") });
  if (tipDegisti) {
    delete t.sinir;
    genelForm = null;
  }
  kaydet();
  mesaj(tipDegisti ? "Kaydedildi. Genel alarm sınırları yeni tipin başlangıç değerlerine döndü." : "Kaydedildi.");
}

function tatilEkle() {
  const gun = Number(deger("tatil").slice(8));
  if (!gun) return hata("Önce günü seç.", "tatil-mesaj");
  const t = tesisim();
  if (!t.tatiller.includes(gun)) t.tatiller = [...t.tatiller, gun].sort((a, b) => a - b);
  ciz("tatil");
}

function tatilSil(gun) {
  tesisim().tatiller = tesisim().tatiller.filter((g) => g !== gun);
  ciz("tatil");
}
