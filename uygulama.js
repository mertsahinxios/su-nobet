// SU-NÖBET web uygulaması: sayfaların açılması ve örnek saatin ilerletilmesi

const MENU = { uyarilar: "Uyarılar", sayaclar: "Sayaçlar", kisiler: "Kişiler", rapor: "Rapor", ayarlar: "Ayarlar" };

// Hangi rol hangi ekranı açabilir
const IZIN = {
  yonetici: ["uyarilar", "uyari", "eposta", "bildir", "sayaclar", "sayac", "alarm", "kur", "agentlar", "agent", "agentkur", "yukle", "kisiler", "kisi", "kisiekle", "rapor", "ayarlar", "hesabim", "basla"],
  teknisyen: ["uyarilar", "uyari", "eposta", "bildir", "sayaclar", "sayac", "alarm", "kur", "agentlar", "agent", "agentkur", "yukle", "kisiler", "hesabim", "hosgeldin"],
  izleyen: ["uyarilar", "uyari", "kisiler", "rapor", "hesabim"],
};
const HERKESE_ACIK = ["modeller", "yardim", "gizlilik"];
const GIRIS_ONCESI = { giris: girisEkrani, kayit: kayitEkrani, sifreunuttum: sifreUnuttumEkrani };

// Alt ekranlar menüde hangi başlığın altında
const UST_EKRAN = {
  uyari: "uyarilar", eposta: "uyarilar", bildir: "uyarilar", basla: "uyarilar", hosgeldin: "uyarilar",
  sayac: "sayaclar", alarm: "sayaclar", kur: "sayaclar", yukle: "sayaclar", agentlar: "sayaclar", agent: "sayaclar", agentkur: "sayaclar",
  kisi: "kisiler", kisiekle: "kisiler",
};

const EKRANLAR = {
  uyarilar: uyarilarEkrani, uyari: uyariEkrani, eposta: epostaEkrani, bildir: bildirEkrani, basla: baslaEkrani, hosgeldin: hosgeldinEkrani,
  sayaclar: sayaclarEkrani, sayac: sayacEkrani, alarm: alarmEkrani, kur: kurEkrani, yukle: yukleEkrani,
  agentlar: agentlarEkrani, agent: agentEkrani, agentkur: agentKurEkrani,
  kisiler: kisilerEkrani, kisi: kisiEkrani, kisiekle: kisiEkleEkrani,
  hesabim: hesabimEkrani, rapor: raporEkrani, ayarlar: ayarlarEkrani,
  modeller: modellerEkrani, yardim: yardimEkrani, gizlilik: gizlilikEkrani,
};

let acikSayfa = "";        // adres çubuğundaki sayfa, örnek: uyari/spor
let yeniGelenler = [];     // saat ilerletilince gelen uyarılar


// ---------- Örnek saat ----------
// Gerçek sistemde ölçümler her saat başı agent'tan gelir. Gösterimde beklememek için saat düğmeyle ilerletilir:
// her sayacın sıradaki ölçümü alınır ve kurallar o sayacın kendi alarm ayarıyla çalışır.

const UYARI_YAZISI = {
  ani: "Birden çok su akmaya başladı", gece: "Geceleri normalden çok su akıyor", kesintisiz: "Su hiç kesilmiyor",
  durma: "Sayaç dönmüyor", kesinti: "Ölçüm gelmiyor",
};

function saatIlerlet() {
  if (suAn >= SON_SAAT) return;
  suAn += 1;
  dakika = 5;
  alarmFormu = null;
  yeniGelenler = [];
  SAYACLAR.filter((s) => !s.kaldirildi).forEach((s) => {
    const t = TESISLER[s.tesis], olcum = olcumDizisi(s.id);
    const gelen = uyarilariBul(olcum, { ...TIP_SINIRI[t.tip], ...gecerliSinir(s) }, new Gecmis(olcum, t.tatiller))
      .filter((u) => u.gelis === suAn || ((s.alarm || {}).sustur === suAn && u.bitis === null));     // susturma bittiğinde hâlâ süren kaçak da haber verilir
    if (!gelen.length || susturuldu(s)) return;
    const k = gelen[0], gun = OLCUMLER[s.id].bosa[27] || [], acik = UYARILAR.find((u) => u.sayac === s.id && u.durum < 3);
    if (acik && (acilMi(acik) || (gun[(suAn - 1) % 24] || 0) < t.acil)) return;      // açık uyarı varken yalnızca acil olan yenisi açılır
    const u = {
      id: `${s.id}-${suAn}`, sayac: s.id, ne: UYARI_YAZISI[k.kural], neden: k.neden, basladi: zamanaCevir(k.baslangic),
      hiz: gun[(suAn - 1) % 24] || 0, sure: k.gelis - k.baslangic, durum: 0, okuyan: [],
      kayitlar: [[0, "Uyarı kendiliğinden açıldı.", "", zamanaCevir(suAn)]],
    };
    if (k.kural === "kesinti" || k.kural === "durma") u.eksik = [`${u.sure} saat`, k.kural === "kesinti" ? "ölçüm gelmedi" : "sayaç dönmedi"];
    UYARILAR.unshift(u);
    yeniGelenler.push(u);
  });
  UYARILAR.forEach(postayaKoy);
  ciz();
}

// Sağ alttaki kutu: örnek saat ve az önce gelen uyarılar
function saatKutusu() {
  if (!ben || ben.ilkGiris || saatGizli) return "";
  const sessiz = (u) => haberSaati(suAn, acilMi(u), sayacBul(u.sayac).tesis) > suAn;
  const benimki = yeniGelenler.filter((u) => !sessiz(u) && benimUyarilarim().includes(u));
  return `
    ${benimki.map((u) => `<a class="gelen-uyari" href="#uyari/${u.id}" role="status">${simge("zil", 26, "#d21f13")}<span><b>${temiz(sayacAdi(sayacBul(u.sayac)))}</b>${temiz(u.ne)}${(u.postalar || []).length && ben.rol !== "izleyen" ? `<span class="kucuk gri">${kimeGitti(u.postalar[0])}</span>` : ""}</span></a>`).join("")}
    <div class="saat-kutusu">
      <span>Örnek saat <b>${ikiHane(suAn % 24)}.${ikiHane(dakika)}</b></span>
      <button onclick="saatIlerlet()" ${suAn >= SON_SAAT ? "disabled" : ""}>${suAn >= SON_SAAT ? "Örnek veri bitti" : "1 saat ilerlet"}</button>
    </div>`;
}

// Hesabım sayfasındaki anahtar kutuyu açar ya da kapatır
function saatiGoster(acik) {
  saatGizli = !acik;
  yeniGelenler = [];
  kaydet();
  kutu("saat").innerHTML = saatKutusu();
}


// ---------- Sayfanın çizilmesi ----------

// Adres çubuğuna bakıp ekranı çizer. Örnek: #sayac/spor/26
// odak verilirse çizdikten sonra o kutuya geçer (klavyeyle kullananlar için).
function ciz(odak) {
  let [ekran, id, ek] = location.hash.slice(1).split("/");
  kaydet();
  if (ben && ben.ilkGiris) {
    kutu("uygulama").innerHTML = sifreEkrani();
  } else if (HERKESE_ACIK.includes(ekran) && !ben) {
    kutu("uygulama").innerHTML = `<header><div class="ust"><a class="marka" href="#giris">${simge("damla", 22)}SU-NÖBET</a><div class="menu-sag"><a class="link" href="#giris">Giriş yap</a></div></div></header>
      <main id="icerik" tabindex="-1">${EKRANLAR[ekran](id, ek)}</main>`;
  } else if (!ben) {
    kutu("uygulama").innerHTML = (GIRIS_ONCESI[ekran] || girisEkrani)();
  } else {
    if (!IZIN[ben.rol].includes(ekran) && !HERKESE_ACIK.includes(ekran)) ekran = "uyarilar";
    const icerik = EKRANLAR[ekran](id, ek);
    kutu("uygulama").innerHTML = `${ustMenu(ekran)}<main id="icerik" tabindex="-1">${icerik}</main>`;
  }
  kutu("saat").innerHTML = saatKutusu();
  if (odak && kutu(odak)) kutu(odak).focus({ preventScroll: true });
}

function git(sayfa) {
  if (location.hash === "#" + sayfa) sayfaDegisti();
  else location.hash = sayfa;        // hashchange olayı sayfaDegisti() fonksiyonunu çağırır
}

function sayfaDegisti() {
  const sayfa = location.hash.slice(1).split("/").slice(0, 2).join("/");
  if (sayfa === acikSayfa) return ciz();       // aynı sayacın başka günü, sayfa kaymasın
  const eskiEkran = acikSayfa.split("/")[0], ekran = sayfa.split("/")[0];
  acikSayfa = sayfa;
  duzenle = soru = devret = bitti = false;
  verilen = genelForm = alarmFormu = null;
  denemeSonucu = "";
  yeniGelenler = [];
  if (ekran !== "kur" && ekran !== "agentkur") kurulum = null;
  if (ekran !== "agentkur") agentKurulumu = null;
  if (ekran !== "kayit") kayit = null;
  if (ekran !== "sifreunuttum") sifirlama = null;
  if (eskiEkran === "agent") AGENTLAR.forEach((a) => { a.biriken = 0; });
  ciz(ben && !ben.ilkGiris ? "icerik" : "");
  if (!(ekran === eskiEkran && ekran === "ayarlar")) window.scrollTo(0, 0);
}

window.addEventListener("hashchange", sayfaDegisti);

// Açık menü, dışarı basılınca kapansın
document.addEventListener("click", (olay) => {
  document.querySelectorAll("header details[open]").forEach((d) => { if (!d.contains(olay.target)) d.open = false; });
});

// "Beni hatırla" seçilmediyse sayfa kapanınca oturum da kapanır
window.addEventListener("pagehide", () => {
  if (!oturumKalsin) { ben = null; kaydet(); }
});

kayittanAl();
UYARILAR.forEach(postayaKoy);
sayfaDegisti();
