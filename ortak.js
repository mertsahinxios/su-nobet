// Bütün ekranların kullandığı ortak kısım: durum, kayıt, ölçüm hesapları, sayfa parçaları

const DURUM = ["Yeni", "İnceleniyor", "Onarımda", "Kapandı"];
const ROL = { yonetici: "Yönetici", teknisyen: "Teknisyen", izleyen: "Su idaresi" };
const GUN = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const BASLANGIC_SAATI = 27 * 24 + 8;     // 28 Aralık 08.00, saatler 1 Aralık 00.00'dan sayılır
const SON_SAAT = 27 * 24 + 23;           // örnek veri 23.00'te bitiyor

let suAn = BASLANGIC_SAATI;              // en son ölçümün saati
let dakika = 10;
let ben = null;                          // giriş yapan kişi
let duzenle = false;                     // bilgiler düzenleniyor mu
let soru = false;                        // silme ya da kapatma onayı soruluyor mu
let devret = false;                      // iş başka birine mi veriliyor
let bitti = false;                       // form gönderildi mi
let verilen = null;                      // yeni verilen kullanıcı adı ve şifre
let saatGizli = false;                   // örnek saat kutusu Hesabım sayfasından kapatıldı mı


// ---------- Tarayıcıya kaydetme ----------
// Ortak veritabanı (Firestore) bağlanana kadar yazılanlar kullanılan tarayıcıda saklanır.

const DEPO = "su-nobet-2";

function kaydet() {
  const yeniOlcumler = {};
  SAYACLAR.filter((s) => s.eklenen || s.yenidenBaglandi).forEach((s) => { yeniOlcumler[s.id] = OLCUMLER[s.id]; });
  const veri = { TESISLER, KISILER, AGENTLAR, SAYACLAR, UYARILAR, yeniOlcumler, suAn, dakika, saatGizli, ben: ben && ben.id };
  try { localStorage.setItem(DEPO, JSON.stringify(veri)); } catch (e) { /* tarayıcı izin vermiyorsa kaydedilmez */ }
}

function kayittanAl() {
  let veri = null;
  try { veri = JSON.parse(localStorage.getItem(DEPO)); } catch (e) { /* kayıt yok ya da okunamadı */ }
  if (!veri) return;
  Object.assign(TESISLER, veri.TESISLER);
  Object.assign(OLCUMLER, veri.yeniOlcumler);
  [[KISILER, veri.KISILER], [AGENTLAR, veri.AGENTLAR], [SAYACLAR, veri.SAYACLAR], [UYARILAR, veri.UYARILAR]]
    .forEach(([liste, kayitli]) => liste.splice(0, liste.length, ...kayitli));
  suAn = veri.suAn;
  dakika = veri.dakika;
  saatGizli = Boolean(veri.saatGizli);
  ben = kisiBul(veri.ben) || null;
}

function bastanBaslat() {
  try { localStorage.removeItem(DEPO); } catch (e) { /* silinecek kayıt yok */ }
  location.hash = "giris";
  location.reload();
}


// ---------- Küçük yardımcılar ----------

const kutu = (id) => document.getElementById(id);
const deger = (id) => kutu(id).value.trim();
const secili = (ad) => (document.querySelector(`input[name="${ad}"]:checked`) || {}).value;
const topla = (sayilar) => sayilar.reduce((a, b) => a + b, 0);
const sayiYaz = (x) => x.toLocaleString("tr-TR");
const litre = (x) => sayiYaz(x) + " L";
const onluk = (x) => Math.round(x / 10) * 10;
const cumle = (x) => (/[.!?]$/.test(x) ? x : x + ".");
const ikiHane = (x) => String(x).padStart(2, "0");
const ilkAd = (kisi) => kisi.ad.split(" ")[0];

// Formun altındaki yazı. hata() aynı yazıyı kırmızı gösterir.
function mesaj(yazi, id = "mesaj", kirmizi = false) {
  kutu(id).textContent = yazi;
  kutu(id).classList.toggle("hatali", kirmizi);
}
const hata = (yazi, id) => mesaj(yazi, id, true);

// Kullanıcının yazdığı metin sayfada kod gibi çalışmasın diye
const temiz = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Örnek veride bugün 28 Aralık
function simdi() {
  dakika = Math.min(59, dakika + 2);
  return `2026-12-28 ${ikiHane(suAn % 24)}:${ikiHane(dakika)}`;
}
const saatYaz = (saat) => ikiHane(saat % 24) + ".00";

// Saate gelen ek okunuşuna göre değişir: 09.00’a, 09.00’da ama 11.00’e, 11.00’de
const okunus = (saat) => ([10, 20].includes(saat % 24) ? saat % 24 : (saat % 24) % 10);
const saatE = (saat) => `${saatYaz(saat)}’${{ 0: "a", 2: "ye", 6: "ya", 7: "ye", 9: "a", 10: "a", 20: "ye" }[okunus(saat)] || "e"}`;
const saatDe = (saat) => `${saatYaz(saat)}’${{ 0: "da", 3: "te", 4: "te", 5: "te", 6: "da", 9: "da", 10: "da" }[okunus(saat)] || "de"}`;

// 625 -> "2026-12-27 01:00"
const saateCevir = (zaman) => (Number(zaman.slice(8, 10)) - 1) * 24 + Number(zaman.slice(11, 13));
const zamanaCevir = (saat) => `2026-12-${ikiHane(Math.floor(saat / 24) + 1)} ${ikiHane(saat % 24)}:00`;

// "2026-12-26 13:00" -> "26 Aralık, 13.00"
function tarihYaz(z, haftaGunu) {
  const gun = new Date(z.slice(0, 10) + "T00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: haftaGunu });
  return z.length > 10 ? `${gun}, ${z.slice(11).replace(":", ".")}` : gun;
}

function kodUret(on, uzunluk = 4) {
  const harfler = "ABCDEFGHJKLMNPRSTUVWXYZ23456789";
  let kod = "";
  for (let i = 0; i < uzunluk; i++) kod += harfler[Math.floor(Math.random() * harfler.length)];
  return on + kod;
}

const kisiBul = (id) => KISILER.find((k) => k.id === id);
const sayacBul = (id) => SAYACLAR.find((s) => s.id === id);
const uyariBul = (id) => UYARILAR.find((u) => u.id === id);
const agentBul = (id) => AGENTLAR.find((a) => a.id === id);
const modelBul = (id) => MODELLER.find((m) => m.id === id);
const tesisim = () => TESISLER[ben.tesisler[0]];

const benimSayaclarim = () => SAYACLAR.filter((s) => ben.tesisler.includes(s.tesis) && !s.kaldirildi);
const calisanlar = (tesis) => KISILER.filter((k) => k.rol !== "izleyen" && k.tesisler[0] === tesis && !k.kapali);
const acikIsSayisi = (id) => UYARILAR.filter((u) => u.atanan === id && u.durum < 3).length;
const acikIsYazisi = (id) => (acikIsSayisi(id) ? `${acikIsSayisi(id)} açık iş` : "Açık işi yok");

// Teknisyen kendi işlerini, bir de sorumlu olduğu sayaçlarda yeni gelen uyarıları görür
function benimUyarilarim() {
  return UYARILAR.filter((u) => {
    const s = sayacBul(u.sayac);
    if (!ben.tesisler.includes(s.tesis)) return false;
    return ben.rol !== "teknisyen" || u.atanan === ben.id || (u.durum === 0 && s.sorumlu === ben.id && haberAyari(s).sorumlu);
  });
}

// Su idaresi iki tesisi birden gördüğü için sayacın yanına tesisi de yazılır
const sayacAdi = (s) => (ben.rol === "izleyen" ? `${s.ad}, ${s.tesis === "otel" ? "otel" : "kampüs"}` : s.ad);

const agentBagli = (s) => (agentBul(s.agent) || {}).bagli;
const acilMi = (u) => u.durum < 3 && (u.hiz || 0) >= TESISLER[sayacBul(u.sayac).tesis].acil;


// ---------- Ölçümler ----------

// Bir saatin suyu. Henüz gelmemiş saatler boş sayılır.
function saatlikSu(sayac, gun, saat) {
  const o = OLCUMLER[sayac];
  if (gun * 24 + saat >= suAn) return { normal: 0, bosa: 0, eksik: 0 };
  return { normal: o.saat[gun][saat], bosa: (o.bosa[gun] || [])[saat] || 0, eksik: (o.eksik[gun] || [])[saat] || 0 };
}

const yokMu = (o, gun, saat) => o.yok.some(([g, h]) => g === gun && h === saat);

// Kuralların beklediği biçim: 1 Aralık'tan bu yana saatlik litreler, ölçüm yoksa null
function olcumDizisi(sayac, son = suAn) {
  const o = OLCUMLER[sayac], dizi = [];
  for (let i = 0; i < son; i++) {
    const gun = Math.floor(i / 24), saat = i % 24, su = saatlikSu(sayac, gun, saat);
    dizi.push(yokMu(o, gun, saat) ? null : su.normal + su.bosa);
  }
  return dizi;
}

// Son günlerin suyu, gun: ayın kaçı
function gunler(sayac, kac) {
  return OLCUMLER[sayac].saat.map((_, i) => {
    const saatler = Array.from({ length: 24 }, (_, h) => saatlikSu(sayac, i, h));
    return {
      gun: i + 1,
      ad: i === 27 ? "Bugün" : GUN[(i + 1) % 7],
      normal: topla(saatler.map((x) => x.normal)),
      bosa: topla(saatler.map((x) => x.bosa)),
      eksik: topla(saatler.map((x) => x.eksik)),
    };
  }).slice(-kac);
}

const kullanilan = (sayac, bas, son) => topla(gunler(sayac, 28).slice(bas - 1, son).map((g) => g.normal + g.bosa));
const bosaAkan = (sayac, bas = 1, son = 28) => onluk(topla(gunler(sayac, 28).slice(bas - 1, son).map((g) => g.bosa)));
const endeksYaz = (s) => (s.endeks + kullanilan(s.id, 1, 28) / 1000).toLocaleString("tr-TR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " m³";

function sonOlcum(s) {
  const o = OLCUMLER[s.id];
  for (let i = suAn - 1; i >= 0; i--) {
    if (!yokMu(o, Math.floor(i / 24), i % 24)) return "Son ölçüm " + saatYaz(i + 1);
  }
  return s.eklenen ? "İlk ölçüm " + saatDe(suAn + 1) : "Henüz ölçüm yok";
}


// ---------- Alarm ayarları ----------

const SINIR_ADLARI = ["ani", "gece", "kesintisiz", "durma", "kesinti"];
const sadeceSinirlar = (x) => Object.fromEntries(SINIR_ADLARI.map((ad) => [ad, x[ad]]));
const tesisSiniri = (tesis) => sadeceSinirlar(TESISLER[tesis].sinir || TIP_SINIRI[TESISLER[tesis].tip]);

// Öneri hesaplanırken kaçak olan günler sayılmasın diye, açık uyarı varsa onun başlangıcına kadar bakılır
function oneriSonu(s) {
  const acik = UYARILAR.filter((u) => u.sayac === s.id && !u.bildiren).map((u) => saateCevir(u.basladi));
  return Math.min(suAn, ...acik);
}

function duzeySiniri(s, duzey) {
  if (duzey === "tesis") return tesisSiniri(s.tesis);
  if (duzey === "elle") return s.alarm.sinir;
  const t = TESISLER[s.tesis];
  return { ...sadeceSinirlar(sinirOner(olcumDizisi(s.id), t.tip, oneriSonu(s), duzey, t.tatiller)), kesinti: tesisSiniri(s.tesis).kesinti };
}

const alarmDuzeyi = (s) => (s.alarm || {}).duzey || "tesis";
const gecerliSinir = (s) => (s.alarm && s.alarm.sinir) || duzeySiniri(s, alarmDuzeyi(s));
const haberAyari = (s) => ({ sorumlu: true, yonetici: true, ...(s.alarm || {}).haber });
const susturuldu = (s) => (s.alarm || {}).sustur > suAn;

// Bu sınırlarla bu ay kaç uyarı gelirdi?
function gelecekUyarilar(s, sinir) {
  const t = TESISLER[s.tesis], olcum = olcumDizisi(s.id);
  return birlestir(uyarilariBul(olcum, { ...TIP_SINIRI[t.tip], ...sinir }, new Gecmis(olcum, t.tatiller)));
}


// ---------- Sayfa parçaları ----------

const simge = (ad, boy, renk = "#0066d6") =>
  `<svg width="${boy}" height="${boy}" viewBox="0 0 256 256" aria-hidden="true"><path d="${SIMGELER[ad]}" fill="${renk}"/></svg>`;

const baslik = (ad, alt) => `<h1>${temiz(ad)}</h1><p class="alt">${temiz(alt)}</p>`;

const geri = (sayfa, ad) => `<a class="link geri" href="#${sayfa}">‹ ${ad}</a>`;

const alan = (id, ad, yazi = "", ek = "") =>
  `<div class="alan"><label for="${id}">${ad}</label><input id="${id}" value="${temiz(yazi)}" autocomplete="off" ${ek}></div>`;

// Şifre kutusu ve yanındaki Göster düğmesi
const sifreAlani = (id, ad, yazi = "") => `
  <div class="sifre-alani">
    ${alan(id, ad, yazi, 'type="password"')}
    <button type="button" class="link kucuk" onclick="sifreGoster('${id}', this)">Göster</button>
  </div>`;

function sifreGoster(id, dugme) {
  const gizli = kutu(id).type === "password";
  kutu(id).type = gizli ? "text" : "password";
  dugme.textContent = gizli ? "Gizle" : "Göster";
}

// Aç kapa düğmesi
const anahtar = (id, acik, etiket, ek = "") =>
  `<input type="checkbox" role="switch" class="anahtar" id="${id}" aria-label="${temiz(etiket)}" ${acik ? "checked" : ""} ${ek}>`;

// Yan yana iki üç seçenek. secenekler: [[id, ad]], her seçenek bir adrese gider
const sekmeler = (secilen, secenekler, etiket) => `
  <nav class="sekmeler" aria-label="${etiket}">
    ${secenekler.map(([id, ad]) => `<a href="#${id}" ${id === secilen ? 'aria-current="true"' : ""}>${ad}</a>`).join("")}
  </nav>`;

// Listeden tek seçim. secenekler: [{ id, ad, alt, sag }]
const secimListesi = (ad, secenekler, secilen, etiket, ek = "") => `
  <div class="secenekler" role="radiogroup" aria-label="${etiket}">
    <div class="cerceve">${secenekler.map((x) => `
      <label><input type="radio" name="${ad}" value="${x.id}" ${x.id === secilen ? "checked" : ""} ${ek}>
        <span>${temiz(x.ad)}${x.alt ? `<span class="kucuk gri">${temiz(x.alt)}</span>` : ""}</span>${x.sag ? `<span class="sag-yazi">${temiz(x.sag)}</span>` : ""}
      </label>`).join("")}
    </div>
  </div>`;

function avatar(kisi, boy = "") {
  const harfler = kisi.ad.split(" ").map((x) => x[0]).slice(0, 2).join("");
  return `<span class="avatar ${boy} ${kisi.kapali ? "kapali" : ""}" aria-hidden="true">${temiz(harfler)}</span>`;
}

const bilgiler = (liste) =>
  `<dl class="kart liste-karti bilgiler">${liste.map(([ad, yazi]) => `<div><dt>${ad}</dt><dd>${temiz(yazi)}</dd></div>`).join("")}</dl>`;

const sayilar = (liste) => liste.map(([sayi, ad]) => `<div><strong>${sayi}</strong><span class="gri">${ad}</span></div>`).join("");

const nokta = (bagli) => `<span class="nokta ${bagli ? "" : "kopuk"}"></span>`;

function onayKutusu(yazi, dugme, is) {
  return `
    <div class="kart form-karti alt-kart" role="alert">
      <p>${temiz(yazi)}</p>
      <div class="dugmeler orta">
        ${is ? `<button class="dugme kirmizi" onclick="${is}">${dugme}</button>` : ""}
        <button class="link" onclick="soru = false; ciz()">Vazgeç</button>
      </div>
    </div>`;
}

const sonucKarti = (ad, yazi, sayfa, dugme = "Bitti", ek = "") => `
  <div class="kart form-karti" role="status">
    ${simge("tamam", 72, "#2fa84f")}
    <h1>${temiz(ad)}</h1>
    <p>${temiz(yazi)}</p>
    ${ek}
    <a class="dugme genis" href="#${sayfa}">${dugme}</a>
  </div>`;

function kopyala(id, dugme) {
  if (!navigator.clipboard) {
    dugme.textContent = "Elle seçip kopyala";
    return;
  }
  navigator.clipboard.writeText(kutu(id).innerText).then(
    () => { dugme.textContent = "Kopyalandı"; },
    () => { dugme.textContent = "Elle seçip kopyala"; });
}

const komutKutusu = (id, komut) => `
  <div class="komut">
    <code id="${id}">${temiz(komut)}</code>
    <button type="button" class="link kucuk" onclick="kopyala('${id}', this)">Kopyala</button>
  </div>`;


// ---------- Grafik ----------

// Grafiğin orta çizgisi için yuvarlak bir sayı seçer
function ortaCizgi(enCok) {
  const adaylar = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000];
  return adaylar.find((x) => x * 2 >= enCok * 1.1) || enCok;
}

// Tek çubuk: altta normal akan, üstünde boşa akan ya da ölçülemeyen su
function renkler(x, enCok, boy) {
  return `<span class="renkler">${["eksik", "bosa", "normal"].map((tur) =>
    x[tur] ? `<span class="${tur}" style="height: ${Math.round((x[tur] / enCok) * boy)}px"></span>` : "").join("")}</span>`;
}

const enYuksek = (liste) => Math.max(1, ...liste.map((x) => x.normal + x.bosa + x.eksik));

// liste: [{ normal, bosa, eksik, yazi, alt, adres, etiket }]
function grafik(liste, aciklama, sinif = "") {
  const orta = ortaCizgi(enYuksek(liste));
  const cubuklar = liste.map((x) => {
    const ic = `<span class="yazi ${x.kirmizi ? "bosa" : ""}">${x.yazi}</span>${renkler(x, orta * 2, 200)}`;
    return x.adres ? `<a class="cubuk" href="#${x.adres}" aria-label="${x.etiket}">${ic}</a>` : `<span class="cubuk">${ic}</span>`;
  });
  const tiklanir = Boolean(liste[0].adres);
  return `
    <div class="grafik ${sinif}">
      <div class="cizim" ${tiklanir ? "" : `role="img" aria-label="${temiz(aciklama)}"`}>${cubuklar.join("")}</div>
      <div class="eksen" aria-hidden="true">
        <span style="top: -8px">${litre(orta * 2)}</span><span style="top: 92px">${litre(orta)}</span><span style="top: 192px">0</span>
      </div>
      <div class="adlar" aria-hidden="true">${liste.map((x) => `<span>${x.alt}</span>`).join("")}</div>
    </div>`;
}

function renkAciklamasi(liste) {
  let ek = "";
  if (liste.some((x) => x.bosa)) ek = `<span class="bosa">Boşa akan</span>`;
  else if (liste.some((x) => x.eksik)) ek = `<span class="eksik">Ölçülemeyen</span>`;
  return `<div class="aciklama">${ek ? `<span class="normal">Normal</span>${ek}` : ""}</div>`;
}
