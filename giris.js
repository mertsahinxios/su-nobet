// Giriş, kayıt olma, e-posta doğrulama ve şifre ekranları

let kayit = null;          // kayıt olurken yazılanlar
let sifirlama = null;      // şifresini unutan kişi

const epostaUygun = (x) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x);
const epostayaGore = (x) => KISILER.find((k) => (k.eposta || "").toLowerCase() === x.toLowerCase());

// Yeni şifre için kural. Boş yazı dönerse şifre uygundur.
function sifreKurali(sifre) {
  if (sifre.length < 8) return "Şifre en az 8 karakter olmalı.";
  if (!/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(sifre) || !/\d/.test(sifre)) return "Şifrede en az bir harf ve bir rakam olmalı.";
  return "";
}

const formSayfasi = (icerik, alt = "") => `<main class="giris-sayfasi">${icerik}${alt}</main>`;

const altBaglantilar = `
  <div class="alt-baglantilar"><a href="#modeller">Desteklenen sayaçlar</a><a href="#yardim">Yardım</a><a href="#gizlilik">Gizlilik</a></div>`;

// Gösterimde gerçek e-posta gitmez, gidecek olan e-posta ekranda gösterilir
const ornekEposta = (kime, konu, yazi, dugme, is) => `
  <section class="kart eposta" aria-label="Gelen e-posta">
    <div class="kucuk gri">Gösterim sürümünde e-posta gitmez. Gelecek e-posta şöyle:</div>
    <dl><div><dt>Kime</dt><dd>${temiz(kime)}</dd></div><div><dt>Konu</dt><dd>${temiz(konu)}</dd></div></dl>
    <p>${temiz(yazi)}</p>
    <button class="dugme" onclick="${is}">${dugme}</button>
  </section>`;


// ---------- Giriş ----------

function girisEkrani() {
  const denemeler = [["mert", "Yönetici"], ["serkan", "Teknisyen"], ["ines", "Otel"], ["levent", "Su idaresi"]];
  KISILER.filter((k) => k.yeni && k.sifre).forEach((k) => denemeler.push([k.id, ilkAd(k)]));
  return formSayfasi(`
    <form class="kart form-karti giris" onsubmit="girisYap(event)">
      ${simge("damla", 60)}
      <h1>SU-NÖBET</h1>
      <p>Su Tüketimi Kaçak Bildirim Sistemi</p>
      <div class="alanlar">
        ${alan("kullanici", "Kullanıcı adı ya da e-posta", "mert")}
        ${sifreAlani("sifre", "Şifre", "beykent123.")}
      </div>
      <div class="giris-alti">
        <label class="onay"><input type="checkbox" id="hatirla" checked>Beni hatırla</label>
        <a class="link" href="#sifreunuttum">Şifremi unuttum</a>
      </div>
      <div class="mesaj" id="mesaj" role="alert"></div>
      <button class="dugme genis">Giriş yap</button>
      <div class="kayit-satiri">Hesabın yok mu? <a class="link" href="#kayit">Kayıt ol</a></div>
    </form>`, `
    <div class="denemeler">Deneme hesapları:
      ${denemeler.map(([id, ad]) => `<button class="link" onclick="hesapDoldur('${id}')">${temiz(ad)}</button>`).join("")}
    </div>
    ${altBaglantilar}`);
}

function hesapDoldur(id) {
  kutu("kullanici").value = id;
  kutu("sifre").value = kisiBul(id).sifre;
  mesaj("");
}

function girisYap(olay) {
  olay.preventDefault();
  const ad = deger("kullanici").toLowerCase();
  const kisi = kisiBul(ad) || epostayaGore(ad);
  if (!ad || !deger("sifre")) return hata("Kullanıcı adını ve şifreni yaz.");
  if (!kisi || kisi.sifre !== deger("sifre")) return hata("Kullanıcı adı ya da şifre yanlış.");
  if (kisi.kapali) return hata("Bu hesap kapalı. Tesis yöneticine başvur.");
  oturumAc(kisi, kutu("hatirla").checked);
  git(kisi.ilkGiris ? "sifre" : "uyarilar");
}

let oturumKalsin = true;       // Beni hatırla seçilmediyse sayfa kapanınca çıkılır

function oturumAc(kisi, kalsin = true) {
  ben = kisi;
  oturumKalsin = kalsin;
  if (!kisi.ilkGiris) ben.son = tarihYaz(simdi()).replace("28 Aralık", "Bugün");
}

function cikisYap() {
  ben = null;
  git("giris");
}


// ---------- Kayıt olma ----------
// 1. adım hesap bilgileri, 2. adım yeni tesis ya da davet kodu, 3. adım e-posta doğrulama

function kayitEkrani() {
  kayit = kayit || { adim: 1, ad: "", eposta: "", yol: "yeni", tesis: "", tip: "kampus", sehir: "", davet: "" };
  if (kayit.adim === 1) {
    return formSayfasi(`
      <form class="kart form-karti" onsubmit="kayitHesap(event)">
        ${simge("kisi", 60)}
        <div class="kucuk gri alt-kart">Adım 1 / 3</div>
        <h1>Kayıt ol</h1>
        <p>Önce seni tanıyalım.</p>
        <div class="alanlar">
          ${alan("kayit-ad", "Ad soyad", kayit.ad, 'placeholder="Elif Kara" autocomplete="name"')}
          ${alan("kayit-eposta", "E-posta", kayit.eposta, 'type="email" placeholder="elif@okul.example"')}
          ${sifreAlani("kayit-sifre", "Şifre")}
        </div>
        <p class="kucuk gri form-notu">En az 8 karakter, içinde harf ve rakam olsun. Bu bir gösterim, başka yerde kullandığın şifreni yazma.</p>
        <label class="onay"><input type="checkbox" id="kayit-onay"><span><a href="#gizlilik" target="_blank">Gizlilik metnini</a> okudum</span></label>
        <div class="mesaj" id="mesaj" role="alert"></div>
        <button class="dugme genis">Devam et</button>
        <div class="kayit-satiri">Hesabın var mı? <a class="link" href="#giris">Giriş yap</a></div>
      </form>`);
  }
  if (kayit.adim === 2) {
    const yeni = kayit.yol === "yeni";
    return formSayfasi(`
      <form class="kart form-karti" onsubmit="kayitTesis(event)">
        ${simge(yeni ? "bina" : "bilet", 60)}
        <div class="kucuk gri alt-kart">Adım 2 / 3</div>
        <h1>Hangi tesis?</h1>
        <p>Tesisi ilk sen açıyorsan yöneticisi sen olursun.</p>
        ${secimListesi("kayit-yol", [
          { id: "yeni", ad: "Yeni tesis açacağım", alt: "Sayaçları ve kişileri sen eklersin." },
          { id: "davet", ad: "Davet kodum var", alt: "Yöneticinin verdiği kodla ekibe katılırsın." },
        ], kayit.yol, "Nasıl katılacaksın?", `onchange="kayitYolu(this.value)"`)}
        <div class="alanlar alt-kart">
          ${yeni ? `
            ${alan("kayit-tesis", "Tesisin adı", kayit.tesis, 'placeholder="Yeşilköy Lisesi"')}
            <div class="alan"><label for="kayit-tip">Tesis tipi</label>
              <select id="kayit-tip">${Object.keys(TIPLER).map((t) => `<option value="${t}" ${t === kayit.tip ? "selected" : ""}>${TIPLER[t]}</option>`).join("")}</select></div>
            ${alan("kayit-sehir", "Şehir ve ülke", kayit.sehir, 'placeholder="İzmir, Türkiye"')}` : alan("kayit-davet", "Davet kodu", kayit.davet, 'placeholder="ABC-1234"')}
        </div>
        <p class="kucuk gri form-notu">${yeni ? "Alarm sınırları önce tesis tipine göre gelir, sonra her sayaç için değiştirebilirsin." : `Denemek için örnek kampüsün kodu: ${TESISLER.kampus.davet}`}</p>
        <div class="mesaj" id="mesaj" role="alert"></div>
        <button class="dugme genis">Devam et</button>
        <button type="button" class="link" onclick="kayit.adim = 1; ciz()">Geri</button>
      </form>`);
  }
  return formSayfasi(`
    <div class="kart form-karti">
      ${simge("zarf", 60)}
      <div class="kucuk gri alt-kart">Adım 3 / 3</div>
      <h1>E-postanı doğrula</h1>
      <p>${temiz(kayit.eposta)} adresine bir bağlantı gönderdik. Bağlantıya basınca hesabın açılır.</p>
      <button type="button" class="link" onclick="kayit.adim = 1; ciz()">Adresi yanlış mı yazdın?</button>
    </div>
    ${ornekEposta(kayit.eposta, "SU-NÖBET hesabını doğrula", `Merhaba ${ilkAd(kayit)}, hesabını açmak için aşağıdaki düğmeye bas. Kaydı sen yapmadıysan bu e-postayı sil, hesap açılmaz.`, "E-postamı doğrula", "kayitBitir()")}`);
}

function kayitHesap(olay) {
  olay.preventDefault();
  const sifre = kutu("kayit-sifre").value;
  Object.assign(kayit, { ad: deger("kayit-ad"), eposta: deger("kayit-eposta") });
  if (kayit.ad.split(" ").filter(Boolean).length < 2) return hata("Adını ve soyadını yaz.");
  if (!epostaUygun(kayit.eposta)) return hata("E-posta adresini kontrol et.");
  if (epostayaGore(kayit.eposta)) return hata("Bu e-postayla açılmış bir hesap var. Giriş yapabilirsin.");
  if (sifreKurali(sifre)) return hata(sifreKurali(sifre));
  if (!kutu("kayit-onay").checked) return hata("Devam etmek için gizlilik metnini oku ve işaretle.");
  kayit.sifre = sifre;
  kayit.adim = 2;
  ciz();
}

function kayitYolu(yol) {
  kayit.yol = yol;
  ciz();
}

function kayitTesis(olay) {
  olay.preventDefault();
  if (kayit.yol === "yeni") {
    Object.assign(kayit, { tesis: deger("kayit-tesis"), tip: deger("kayit-tip"), sehir: deger("kayit-sehir") });
    if (kayit.tesis.length < 3) return hata("Tesisin adını yaz.");
    if (Object.values(TESISLER).some((t) => t.ad.toLocaleLowerCase("tr") === kayit.tesis.toLocaleLowerCase("tr"))) return hata("Bu adla açılmış bir tesis var. Yöneticisinden davet kodu iste.");
    if (kayit.sehir.length < 3) return hata("Şehri ve ülkeyi yaz.");
  } else {
    kayit.davet = deger("kayit-davet").toUpperCase();
    kayit.katilinan = Object.keys(TESISLER).find((t) => TESISLER[t].davet === kayit.davet);
    if (!kayit.katilinan) return hata("Böyle bir davet kodu yok. Kodu yöneticinle kontrol et.");
  }
  kayit.adim = 3;
  ciz();
}

// Doğrulama bağlantısına basılınca hesap açılır
function kayitBitir() {
  const { ad, eposta, sifre } = kayit;
  let tesis = kayit.katilinan, rol = "teknisyen";
  if (kayit.yol === "yeni") {
    tesis = "tesis" + (Object.keys(TESISLER).length + 1);
    rol = "yonetici";
    TESISLER[tesis] = { ad: kayit.tesis, tip: kayit.tip, sehir: kayit.sehir, davet: kodUret("TSS-"), acil: 500, hatirlat: 2, eposta: true, sms: true, geceSessiz: false, tatiller: [] };
  }
  const kisi = { id: bosKullaniciAdi(ad), ad, eposta, rol, tesisler: [tesis], tel: "", son: "", sifre, yeni: true };
  KISILER.push(kisi);
  const yeniTesis = kayit.yol === "yeni";
  kayit = null;
  oturumAc(kisi);
  git(yeniTesis ? "basla" : "hosgeldin");
}

// "Çiğdem Şen" -> "cigdem", bu ad kullanılıyorsa "cigdem.sen"
function kullaniciAdi(adSoyad) {
  const harf = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  const kelimeler = adSoyad.toLocaleLowerCase("tr").replace(/[çğıöşü]/g, (h) => harf[h]).replace(/[^a-z ]/g, "").split(" ").filter(Boolean);
  if (!kelimeler.length) return "";
  return kisiBul(kelimeler[0]) && kelimeler.length > 1 ? `${kelimeler[0]}.${kelimeler[kelimeler.length - 1]}` : kelimeler[0];
}

function bosKullaniciAdi(ad) {
  const temel = kullaniciAdi(ad) || "kisi";
  let id = temel, no = 2;
  while (kisiBul(id)) id = temel + no++;
  return id;
}


// ---------- Kayıttan sonraki ilk ekranlar ----------

function baslaEkrani() {
  const sayacVar = benimSayaclarim().length > 0;
  const adimlar = [
    ["gosterge", "İlk sayacını ekle", "Modelini seç, agent’ı kur, ilk ölçümü gör.", "kur", sayacVar],
    ["zil", "Alarm sınırlarına bak", "Tesis tipine göre hazır geldi, istersen değiştir.", "ayarlar", false],
    ["kisiler", "Ekip arkadaşını çağır", "Ona davet kodunu ver.", "kisiekle", calisanlar(ben.tesisler[0]).length > 1],
  ];
  return `
    <div class="ortala">
      ${simge("damla", 60)}
      ${baslik(`Hoş geldin ${ilkAd(ben)}`, `${tesisim().ad} açıldı. Yöneticisi sensin.`)}
    </div>
    <ol class="kart liste-karti orta-boy ilk-kart basla">${adimlar.map(([ad, yazi, alt, sayfa, tamam], i) => `
      <li class="satir">
        ${simge(tamam ? "tamam" : ad, 34, tamam ? "#2fa84f" : undefined)}
        <span class="orta"><span class="kalin">${i + 1}. ${yazi}</span><span class="kucuk gri">${alt}</span></span>
        <a class="ok tamami" href="#${sayfa}" aria-label="${yazi}">›</a>
      </li>`).join("")}
    </ol>
    ${sayacVar ? "" : `<p class="bilgi-yazisi">Elinde sayaç yok mu? <button class="link" onclick="ornekSayacEkle()">Örnek sayaçlarla dene ›</button></p>`}`;
}

function hosgeldinEkrani() {
  return `
    <div class="kart form-karti" role="status">
      ${simge("tamam", 72, "#2fa84f")}
      <h1>Hoş geldin ${temiz(ilkAd(ben))}</h1>
      <p>${temiz(tesisim().ad)} ekibine teknisyen olarak katıldın. Sana verilen işler İşlerim sayfasında görünür.</p>
      <a class="dugme genis" href="#uyarilar">Başla</a>
      <a class="link" href="#yardim">Nasıl kullanılır?</a>
    </div>`;
}

// Yeni açılan tesiste her şey boş olmasın diye üç örnek sayaç koyar
function ornekSayacEkle() {
  const tesis = ben.tesisler[0], otel = TESISLER[tesis].tip === "otel";
  const agent = `TSS-A${AGENTLAR.length + 1}`;
  AGENTLAR.push({ id: agent, tesis, ad: "Örnek agent", yer: "Yeri yazılmamış", surum: "1.0", bagli: true });
  (otel ? ["kat4", "rest", "ek"] : ["spor", "yemek", "merkez"]).forEach((id) => {
    const kaynak = sayacBul(id), yeniId = `${id}-${tesis}`;
    const { alarm, ...bilgi } = kaynak;
    SAYACLAR.push({ ...bilgi, id: yeniId, tesis, agent, kod: `ORN-${ikiHane(SAYACLAR.length)}`, sorumlu: ben.id, eklenen: true });
    OLCUMLER[yeniId] = JSON.parse(JSON.stringify(OLCUMLER[id]));
    const uyari = UYARILAR.find((u) => u.sayac === id && u.durum < 3 && !u.bildiren);
    if (uyari) {
      UYARILAR.push({ ...uyari, id: yeniId, sayac: yeniId, durum: 0, atanan: undefined, okuyan: [], postalar: [], kayitlar: [uyari.kayitlar[0]] });
    }
  });
  UYARILAR.forEach(postayaKoy);
  git("sayaclar");
}


// ---------- Şifre ----------

function sifreUnuttumEkrani() {
  if (sifirlama && sifirlama.dogrulandi) {
    return formSayfasi(`
      <form class="kart form-karti giris" onsubmit="sifreSifirla(event)">
        ${simge("kilit", 60)}
        <h1>Yeni şifre</h1>
        <p>${temiz(sifirlama.eposta)}</p>
        <div class="alanlar">${sifreAlani("yeni1", "Yeni şifre")}${alan("yeni2", "Yeni şifre, bir daha", "", 'type="password"')}</div>
        <div class="mesaj" id="mesaj" role="alert"></div>
        <button class="dugme genis">Kaydet ve gir</button>
      </form>`);
  }
  if (sifirlama) {
    const kisi = epostayaGore(sifirlama.eposta);
    return formSayfasi(`
      <div class="kart form-karti giris" role="status">
        ${simge("zarf", 60)}
        <h1>E-postana bak</h1>
        <p>${temiz(sifirlama.eposta)} kayıtlıysa şifre bağlantısı gönderdik.</p>
        <a class="link" href="#giris">Giriş sayfasına dön</a>
      </div>
      ${kisi ? ornekEposta(sifirlama.eposta, "Şifreni yenile", `Merhaba ${ilkAd(kisi)}, yeni şifre belirlemek için düğmeye bas. Bunu sen istemediysen bir şey yapmana gerek yok.`, "Yeni şifre belirle", "sifirlama.dogrulandi = true; ciz()") : ""}`);
  }
  return formSayfasi(`
    <form class="kart form-karti giris" onsubmit="sifreIste(event)">
      ${simge("kilit", 60)}
      <h1>Şifreni mi unuttun?</h1>
      <p>E-postanı yaz, yeni şifre belirlemen için bağlantı gönderelim.</p>
      <div class="alanlar">${alan("unutan", "E-posta", "", 'type="email" placeholder="mert@kampus.example"')}</div>
      <div class="mesaj" id="mesaj" role="alert"></div>
      <button class="dugme genis">Bağlantı gönder</button>
      <a class="link" href="#giris">Vazgeç</a>
    </form>`);
}

function sifreIste(olay) {
  olay.preventDefault();
  if (!epostaUygun(deger("unutan"))) return hata("E-posta adresini kontrol et.");
  sifirlama = { eposta: deger("unutan") };
  ciz();
}

function sifreHatasi() {
  if (sifreKurali(kutu("yeni1").value)) return sifreKurali(kutu("yeni1").value);
  return kutu("yeni1").value !== kutu("yeni2").value ? "İki şifre aynı değil." : "";
}

function sifreSifirla(olay) {
  olay.preventDefault();
  if (sifreHatasi()) return hata(sifreHatasi());
  const kisi = epostayaGore(sifirlama.eposta);
  kisi.sifre = kutu("yeni1").value;
  kisi.ilkGiris = false;
  oturumAc(kisi);
  git("uyarilar");
}

// Hesabını yöneticinin açtığı kişi ilk girişte kendi şifresini belirler
function sifreEkrani() {
  return formSayfasi(`
    <form class="kart form-karti giris" onsubmit="sifreBelirle(event)">
      ${simge("kilit", 60)}
      <h1>Kendi şifreni belirle</h1>
      <p>Hoş geldin ${temiz(ilkAd(ben))}. Sana verilen ilk şifre artık geçmeyecek.</p>
      <div class="alanlar">${sifreAlani("yeni1", "Yeni şifre")}${alan("yeni2", "Yeni şifre, bir daha", "", 'type="password"')}</div>
      <div class="mesaj" id="mesaj" role="alert"></div>
      <button class="dugme genis">Kaydet ve gir</button>
    </form>`);
}

function sifreBelirle(olay) {
  olay.preventDefault();
  if (sifreHatasi()) return hata(sifreHatasi());
  ben.sifre = kutu("yeni1").value;
  ben.ilkGiris = false;
  oturumAc(ben, oturumKalsin);
  git("uyarilar");
}


// ---------- Gizlilik ----------

function gizlilikEkrani() {
  const maddeler = [
    ["Ne tutuyoruz?", "Adını, e-postanı, kullanıcı adını ve istersen iş telefonunu. Telefonun acil uyarıları SMS ile göndermek için kullanılır. Sayaçlardan yalnızca bina bazında su miktarı gelir, kimin su kullandığı bilinmez."],
    ["Neden?", "Giriş yapabilmen, işin kime verildiğinin görünmesi ve uyarının sana ulaşması için. Başka bir amaçla kullanılmaz, reklam yoktur."],
    ["Kim görür?", "Tesisindeki yönetici ve teknisyenler adını ve iş telefonunu görür. Su idaresi yalnızca yöneticilerin adını ve telefonunu görür."],
    ["Ne zaman silinir?", "Hesabın kapatılınca e-postan ve telefonun silinir. Yaptığın işlerin kaydı, arıza geçmişi bozulmasın diye adınla kalır, istersen adın da silinir."],
    ["Haklarım neler?", "KVKK’ya göre bilgilerini görmek, düzeltmek ve sildirmek isteyebilirsin. Bunun için tesis yöneticine yazman yeterli."],
    ["Bu gösterim sürümünde", "Yazdıkların internete gönderilmez, yalnızca kullandığın tarayıcıda durur. Yardım sayfasındaki düğmeyle hepsini silebilirsin."],
  ];
  return `
    <div class="ortala">${simge("kalkan", 60)}${baslik("Gizlilik", "Hangi bilgini neden tuttuğumuz")}</div>
    <div class="kart bosluklu orta-boy ilk-kart metin">${maddeler.map(([ad, yazi]) => `<h3>${ad}</h3><p>${yazi}</p>`).join("")}</div>`;
}
