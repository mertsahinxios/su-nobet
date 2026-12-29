// Kişiler, davet kodu ve Hesabım

function kisilerEkrani() {
  const tesis = ben.tesisler[0], yonetici = ben.rol === "yonetici";
  let liste = calisanlar(tesis), alt = "Bu tesiste çalışanlar.";
  if (ben.rol === "izleyen") {
    liste = KISILER.filter((k) => k.rol === "yonetici" && !k.kapali && ben.tesisler.includes(k.tesisler[0]));
    alt = "Tesislerin sorumluları.";
  } else if (yonetici) {
    liste = KISILER.filter((k) => k.rol !== "izleyen" && k.tesisler[0] === tesis);
    alt = `Bu tesiste ${liste.length} kişi var.`;
  }
  const sagYazi = (k) => {
    if (!yonetici) return k.tel || "Telefon yazılmamış";
    if (k.kapali) return "Hesabı kapalı";
    if (k.ilkGiris && !k.son) return "Henüz girmedi";
    return k === ben ? "Sen" : acikIsYazisi(k.id);
  };
  return `
    <div class="ortala">${baslik("Kişiler", alt)}${yonetici ? `<a class="dugme alt-kart" href="#kisiekle">Kişi ekle</a>` : ""}</div>
    <div class="kart liste-karti orta-boy ilk-kart">${liste.map((k) => `
      <div class="satir">
        ${avatar(k)}
        <span class="orta"><span class="kalin">${temiz(k.ad)}</span>
          <span class="kucuk gri">${ben.rol === "izleyen" ? `${temiz(TESISLER[k.tesisler[0]].ad)} yöneticisi` : ROL[k.rol]}</span></span>
        <span class="gri">${temiz(sagYazi(k))}</span>
        ${yonetici ? `<a class="ok tamami" href="#${k === ben ? "hesabim" : "kisi/" + k.id}" aria-label="${temiz(k.ad)}, göster">›</a>` : ""}
      </div>`).join("")}
    </div>`;
}

function kisiEkrani(id) {
  const k = kisiBul(id);
  if (!k || k.tesisler[0] !== ben.tesisler[0]) return kisilerEkrani();
  const isler = UYARILAR.filter((u) => u.atanan === id).sort((a, b) => a.durum - b.durum || b.basladi.localeCompare(a.basladi));
  const sayaclar = SAYACLAR.filter((s) => s.sorumlu === id && !s.kaldirildi).map((s) => s.ad).join(", ");
  const acik = acikIsSayisi(id);
  let alt = acik ? `${acik} açık işi var.` : "Açık işi yok.";
  if (k.ilkGiris) alt = k.son ? "Yeni şifresiyle henüz girmedi." : "Henüz giriş yapmadı.";
  if (k.kapali) alt = "Hesabı kapalı.";
  return `
    <div class="ortala">
      ${geri("kisiler", "Kişiler")}
      ${avatar(k, "buyuk")}
      <div class="kalin gri">${ROL[k.rol]}</div>
      ${baslik(k.ad, alt)}
    </div>
    <section class="dar ilk-kart">
      ${duzenle ? kisiFormu(k) : bilgiler([
        ["Görev", ROL[k.rol]],
        ["E-posta", k.eposta || "Yazılmamış"],
        ["Telefon", k.tel || "Yazılmamış"],
        ["Kullanıcı adı", k.id],
        ["Baktığı sayaçlar", sayaclar || "Yok"],
        ["Son giriş", k.son || "Henüz girmedi"],
      ])}
      ${duzenle || k.kapali ? "" : `<div class="ortala"><button class="link" onclick="duzenle = true; ciz('kisi-tel')">Düzenle</button></div>`}
      ${verilen ? `
        <div class="kart bosluklu alt-kart ortala" role="status">
          <div class="kalin">Yeni şifresi hazır</div>
          <p class="gri" style="margin-bottom: 16px">Kendisine ver. İlk girişte değiştirecek.</p>
          ${verilenBilgi("Yeni şifre")}
        </div>` : ""}
    </section>
    ${isler.length
      ? `<section><h2>İşleri</h2><div class="kart liste-karti">${isler.map((u) => uyariSatiri(u, sayacBul(u.sayac).ad, u.ne)).join("")}</div></section>`
      : `<p class="bilgi-yazisi">Henüz bir iş verilmedi.</p>`}
    ${soru
      ? onayKutusu(acik ? "Önce açık işini başka birine ver." : `${k.ad} artık giriş yapamayacak. E-postası ve telefonu silinecek, eski kayıtları kalacak.`, "Hesabı kapat", acik ? "" : `hesapDurumu('${id}', true)`)
      : `<div class="dugmeler orta ilk-kart">${k.kapali
          ? `<button class="link" onclick="hesapDurumu('${id}', false)">Hesabı yeniden aç</button>`
          : `<button class="link" onclick="yeniSifreVer('${id}')">Yeni şifre ver</button>
             <button class="link kirmizi" onclick="soru = true; ciz()">Hesabı kapat</button>`}
        </div>`}`;
}

const gorevSecimi = (rol) => `
  <div class="tam alt-kart"><span class="etiket">Görevi</span>
    ${secimListesi("gorev", [
      { id: "teknisyen", ad: ROL.teknisyen, alt: "Kendisine verilen işi yapar, sayaç kurar." },
      { id: "yonetici", ad: ROL.yonetici, alt: "İş verir, uyarı kapatır, alarmları ayarlar, kişi ekler." },
    ], rol, "Görevi")}
  </div>`;

const telefonUygun = (tel) => !tel || tel.replace(/\D/g, "").length >= 10;

function kisiFormu(k) {
  return `
    <div class="kart bosluklu">
      <div class="alanlar">${alan("kisi-tel", "Telefon", k.tel)}</div>
      ${gorevSecimi(k.rol)}
      <div class="mesaj" id="mesaj" role="alert"></div>
      <div class="dugmeler">
        <button class="dugme" onclick="kisiKaydet('${k.id}')">Kaydet</button>
        <button class="link" onclick="duzenle = false; ciz()">Vazgeç</button>
      </div>
    </div>`;
}

function kisiKaydet(id) {
  if (!telefonUygun(deger("kisi-tel"))) return hata("Telefonu eksiksiz yaz.");
  const k = kisiBul(id);
  k.tel = deger("kisi-tel");
  k.rol = secili("gorev");
  duzenle = false;
  ciz();
}

function hesapDurumu(id, kapali) {
  const k = kisiBul(id);
  k.kapali = kapali;
  if (kapali) Object.assign(k, { eposta: "", tel: "" });      // gizlilik metninde yazdığı gibi
  soru = false;
  verilen = null;
  ciz();
}

function yeniSifreVer(id) {
  const k = kisiBul(id);
  k.sifre = kodUret(kodUret("") + "-");
  k.ilkGiris = true;
  verilen = k;
  ciz();
}

const verilenBilgi = (sifreAdi) => `
  <div class="komut">
    <div class="iki" id="verilen">
      <div><span class="kucuk gri">Kullanıcı adı</span><code>${verilen.id}</code></div>
      <div><span class="kucuk gri">${sifreAdi}</span><code>${verilen.sifre}</code></div>
    </div>
    <button class="link kucuk" onclick="kopyala('verilen', this)">Kopyala</button>
  </div>`;


// ---------- Kişi ekleme: davet kodu ya da hesabı elle açma ----------

function kisiEkleEkrani(yol) {
  if (verilen) return sonucKarti(`${verilen.ad} eklendi`, "Bu bilgileri kendisine ver. İlk girişte şifresini değiştirecek.", "kisiler", "Bitti", `${verilenBilgi("İlk şifre")}<div class="alt-kart"></div>`);
  const secenek = sekmeler(yol === "elle" ? "kisiekle/elle" : "kisiekle", [["kisiekle", "Davet kodu ver"], ["kisiekle/elle", "Hesabı ben açayım"]], "Nasıl eklensin?");
  if (yol !== "elle") {
    return `
      <div class="kart form-karti">
        ${simge("bilet", 60)}
        <h1>Kişi ekle</h1>
        ${secenek}
        <p class="form-notu">Bu kodu arkadaşına ver. Kayıt olurken “Davet kodum var” deyip yazınca teknisyen olarak ekibe katılır.</p>
        <div class="komut buyuk-kod"><code id="davet">${tesisim().davet}</code><button class="link kucuk" onclick="kopyala('davet', this)">Kopyala</button></div>
        <a class="dugme genis alt-kart" href="#kisiler">Tamam</a>
        <button class="link" onclick="tesisim().davet = kodUret('${tesisim().davet.slice(0, 4)}'); ciz()">Kodu değiştir</button>
        <p class="kucuk gri">Kod yanlış birine gittiyse değiştir, eskisi geçmez olur.</p>
      </div>`;
  }
  return `
    <form class="kart form-karti" onsubmit="kisiEkle(event)">
      ${simge("kisi", 60)}
      <h1>Kişi ekle</h1>
      ${secenek}
      <p class="form-notu">E-postası olmayan çalışanlar için. İlk şifreyi sen verirsin.</p>
      <div class="alanlar">
        ${alan("yeni-ad", "Ad soyad", "", `placeholder="Elif Kara" oninput="kutu('yeni-kul').value = kullaniciAdi(this.value)"`)}
        ${alan("yeni-kul", "Kullanıcı adı", "", 'placeholder="elif"')}
        ${alan("yeni-tel", "Telefon", "", 'placeholder="0500 000 10 04"')}
      </div>
      ${gorevSecimi("teknisyen")}
      <div class="mesaj" id="mesaj" role="alert"></div>
      <button class="dugme genis">Ekle</button>
      <a class="link" href="#kisiler">Vazgeç</a>
    </form>`;
}

function kisiEkle(olay) {
  olay.preventDefault();
  const id = deger("yeni-kul").toLowerCase();
  if (deger("yeni-ad").length < 3) return hata("Adını ve soyadını yaz.");
  if (!/^[a-z0-9.]{3,}$/.test(id)) return hata("Kullanıcı adı en az 3 karakter olmalı. Küçük harf, sayı ve nokta kullanılabilir.");
  if (kisiBul(id)) return hata(`${id} başka birinde var.`);
  if (!telefonUygun(deger("yeni-tel"))) return hata("Telefonu eksiksiz yaz.");
  verilen = { id, ad: deger("yeni-ad"), eposta: "", rol: secili("gorev"), tesisler: [ben.tesisler[0]], tel: deger("yeni-tel"), son: "", sifre: kodUret(kodUret("") + "-"), ilkGiris: true, yeni: true };
  KISILER.push(verilen);
  ciz();
}


// ---------- Hesabım ----------

function hesabimEkrani() {
  return `
    <div class="ortala">
      ${avatar(ben, "buyuk")}
      <div class="kalin gri">${ROL[ben.rol]}</div>
      ${baslik(ben.ad, ben.tesisler.map((t) => TESISLER[t].ad).join(", "))}
    </div>
    <div class="dar">
      <div class="kart bosluklu ilk-kart">
        <h3>Bilgilerin</h3>
        <div class="alanlar alt-kart">
          <div class="alan"><span class="etiket">Kullanıcı adı</span>${ben.id}</div>
          ${alan("ben-eposta", "E-posta", ben.eposta || "", 'type="email"')}
          ${alan("ben-tel", "Telefon", ben.tel)}
        </div>
        ${ben.rol === "izleyen" ? "" : `<div class="ayar">
          <label for="ben-haber"><span class="kalin">E-postayla haber</span><span class="kucuk gri">Yeni uyarılar e-postana da gelsin</span></label>
          ${anahtar("ben-haber", !ben.epostaKapali, "E-postayla haber")}
        </div>
        <div class="ayar">
          <label for="ben-sms"><span class="kalin">SMS ile haber</span><span class="kucuk gri">Acil uyarılar telefonuna da gelsin</span></label>
          ${anahtar("ben-sms", !ben.smsKapali, "SMS ile haber")}
        </div>`}
        <div class="dugmeler alt-kart"><button class="dugme" onclick="bilgimiKaydet()">Kaydet</button><span id="bilgi-sonuc" role="status"></span></div>
      </div>
      <div class="kart bosluklu alt-kart">
        <h3>Şifreni değiştir</h3>
        <div class="alanlar alt-kart">
          ${sifreAlani("eski", "Şimdiki şifre")}
          ${sifreAlani("yeni1", "Yeni şifre")}
          ${alan("yeni2", "Yeni şifre, bir daha", "", 'type="password"')}
        </div>
        <div class="dugmeler alt-kart"><button class="dugme" onclick="sifreDegistir()">Şifreyi değiştir</button><span id="sifre-sonuc" role="status"></span></div>
      </div>
      <div class="kart bosluklu alt-kart">
        <h3>Gösterim</h3>
        <div class="ayar">
          <label for="ornek-saat"><span class="kalin">Örnek saat</span><span class="kucuk gri">Sağ alttaki “1 saat ilerlet” kutusu görünsün</span></label>
          ${anahtar("ornek-saat", !saatGizli, "Örnek saat", 'onchange="saatiGoster(this.checked)"')}
        </div>
      </div>
    </div>`;
}

function bilgimiKaydet() {
  const eposta = deger("ben-eposta"), baskasi = epostayaGore(eposta);
  if (eposta && !epostaUygun(eposta)) return hata("E-posta adresini kontrol et.", "bilgi-sonuc");
  if (eposta && baskasi && baskasi !== ben) return hata("Bu e-posta başka bir hesapta var.", "bilgi-sonuc");
  if (!telefonUygun(deger("ben-tel"))) return hata("Telefonu eksiksiz yaz.", "bilgi-sonuc");
  Object.assign(ben, { eposta, tel: deger("ben-tel"), epostaKapali: Boolean(kutu("ben-haber") && !kutu("ben-haber").checked), smsKapali: Boolean(kutu("ben-sms") && !kutu("ben-sms").checked) });
  kaydet();
  mesaj("Kaydedildi.", "bilgi-sonuc");
}

function sifreDegistir() {
  if (kutu("eski").value !== ben.sifre) return hata("Şimdiki şifren yanlış.", "sifre-sonuc");
  if (sifreHatasi()) return hata(sifreHatasi(), "sifre-sonuc");
  ben.sifre = kutu("yeni1").value;
  ["eski", "yeni1", "yeni2"].forEach((id) => { kutu(id).value = ""; });
  kaydet();
  mesaj("Şifren değişti.", "sifre-sonuc");
}
