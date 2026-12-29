// Sayaç listesi, sayaç ayrıntısı, sayaç ekleme, agent'lar ve desteklenen modeller

let kurulum = null;        // eklenen sayacın bilgileri
let agentKurulumu = null;  // kurulan agent'ın bilgileri

const baglantiYazisi = (s) => (agentBagli(s) ? "Bağlı" : "Bağlı değil");

function sayaclarEkrani() {
  const liste = benimSayaclarim();
  const bagli = liste.filter(agentBagli).length;
  let alt = `${liste.length} akıllı sayacın ${bagli} tanesi bağlı.`;
  if (bagli === liste.length) alt = `${liste.length} akıllı sayacın hepsi bağlı.`;
  if (!liste.length) alt = "Henüz sayaç yok.";
  return `
    <div class="ortala">${baslik("Sayaçlar", alt)}<a class="dugme alt-kart" href="#kur">Sayaç ekle</a></div>
    ${liste.length ? `
      <div class="kart liste-karti ilk-kart">${liste.map((s) => `
        <div class="satir">
          ${simge(s.simge, 30)}
          <span class="orta"><span class="kalin">${temiz(s.ad)}</span><span class="kucuk gri">${temiz(modelBul(s.model).ad)}</span></span>
          ${agentBagli(s) ? "" : `<a class="link" style="z-index: 1" href="#agent/${s.agent}" aria-label="${temiz(s.ad)}, yeniden bağla">Yeniden bağla ›</a>`}
          <span class="baglanti">${nokta(agentBagli(s))}${baglantiYazisi(s)}<span class="kucuk gri">${sonOlcum(s)}</span></span>
          <span class="bugun">${litre(kullanilan(s.id, 28, 28))}<span class="kucuk gri">bugün</span></span>
          <a class="ok tamami" href="#sayac/${s.id}" aria-label="${temiz(s.ad)}, ne kadar su kullandığını göster">›</a>
        </div>`).join("")}
      </div>` : ""}
    <div class="dugmeler orta alt-kart"><a class="link" href="#agentlar">Agent’lar ›</a><a class="link" href="#modeller">Desteklenen sayaçlar ›</a><a class="link" href="#yukle">Eski ölçümleri yükle ›</a></div>`;
}


// ---------- Sayaç ayrıntısı ----------

function sayacEkrani(id, gun) {
  const s = benimSayaclarim().find((x) => x.id === id);
  if (!s) return sayaclarEkrani();
  const sorumlu = kisiBul(s.sorumlu), agent = agentBul(s.agent);
  const uyarilar = benimUyarilarim().filter((u) => u.sayac === id);
  const acik = uyarilar.find((u) => u.durum < 3);
  const bosa = acik ? uyarininSuyu(acik) : 0;
  const yonetici = ben.rol === "yonetici";
  return `
    <div class="ortala">
      ${geri("sayaclar", "Sayaçlar")}
      ${simge(s.simge, 60)}
      <div class="alt-kart gri">${nokta(agentBagli(s))}${baglantiYazisi(s)}, ${sonOlcum(s).toLocaleLowerCase("tr")}</div>
      ${baslik(s.ad, s.yer ? cumle(s.yer) : "Yeri yazılmamış.")}
      ${agentBagli(s) ? "" : `<a class="dugme alt-kart" href="#agent/${s.agent}">Yeniden bağla</a>`}
    </div>
    <div class="kart ilk-kart ortala" style="padding-top: 24px">
      <h3>Kullanılan su</h3>
      <div class="sayilar" style="width: 100%">${sayilar([[litre(kullanilan(id, 28, 28)), "bugün"], [litre(kullanilan(id, 22, 28)), "son 7 gün"], [litre(kullanilan(id, 1, 28)), "bu ay"]])}</div>
      ${bosa ? `<p style="padding-bottom: 14px"><span class="durum-0">Bunun ${litre(bosa)} kadarı boşa aktı.</span> <a class="link" href="#uyari/${acik.id}">Uyarıyı gör ›</a></p>` : ""}
    </div>
    <div class="kart bosluklu alt-kart">${gun ? saatlikGrafik(id, Number(gun)) : gunlukGrafik(id)}</div>
    ${alarmOzeti(s)}
    <section class="dar">
      <h2>Bilgiler</h2>
      ${duzenle ? sayacFormu(s) : bilgiler([
        ["Model", modelBul(s.model).ad],
        ["Seri numarası", s.seri],
        ["Endeks", endeksYaz(s)],
        ["Nasıl okunuyor", BAGLANTILAR[s.yol]],
        ["Agent", `${agent.ad} (${agent.id})`],
        ["Kod", s.kod],
        ["Yer", s.yer || "Yazılmamış"],
        ["Sorumlu", sorumlu && !sorumlu.kapali ? sorumlu.ad : "Yok"],
        ...(s.gercek ? [["Ölçümler", "Hazır veri setinden, gerçek bir bina"]] : []),
      ])}
      ${yonetici && !duzenle ? `<div class="ortala"><button class="link" onclick="duzenle = true; ciz('sayac-ad')">Düzenle</button></div>` : ""}
    </section>
    ${uyarilar.length ? `
      <section>
        <h2>Uyarılar</h2>
        <div class="kart liste-karti">${uyarilar.map((u) => uyariSatiri(u, u.ne, tarihYaz(u.basladi, "long"))).join("")}</div>
      </section>` : yonetici ? `<p class="bilgi-yazisi">Bu sayaçta hiç uyarı yok.</p>` : ""}
    ${soru
      ? onayKutusu(acik ? "Önce bu sayacın açık uyarısını kapat." : `${s.ad} listeden çıkacak. Eski ölçümleri raporda kalır.`, "Kaldır", acik ? "" : `sayaciKaldir('${id}')`)
      : yonetici ? `<div class="dugmeler orta ilk-kart"><button class="link kirmizi" onclick="soru = true; ciz()">Sayacı kaldır</button></div>` : ""}`;
}

function gunlukGrafik(id) {
  const son14 = gunler(id, 14);
  const liste = son14.map((g) => ({
    ...g,
    yazi: g.normal + g.bosa ? sayiYaz(g.normal + g.bosa) : "",
    alt: `<b>${g.gun}</b>${g.ad}`,
    adres: `sayac/${id}/${g.gun}`,
    etiket: `${g.gun} Aralık, ${sayiYaz(g.normal + g.bosa)} litre. Saatlerini göster`,
  }));
  return `
    <div class="grafik-ust"><h3>Son 14 gün</h3>${renkAciklamasi(son14)}</div>
    ${grafik(liste, "")}
    <p class="kucuk gri alt-kart ortala">Bir güne bas, saat saat gör.</p>`;
}

function saatlikGrafik(id, gun) {
  const saatler = Array.from({ length: 24 }, (_, h) => {
    const x = saatlikSu(id, gun - 1, h);
    return { ...x, yazi: x.normal + x.bosa || "", alt: h % 6 === 0 ? ikiHane(h) : "" };
  });
  const toplam = litre(topla(saatler.map((x) => x.normal + x.bosa)));
  const ad = tarihYaz(`2026-12-${ikiHane(gun)}`, "long");
  return `
    <a class="link geri" href="#sayac/${id}">‹ Günler</a>
    <div class="grafik-ust"><h3>${ad}</h3><h3>${toplam}</h3></div>
    ${grafik(saatler, `${ad}, saat saat akan su. Toplam ${toplam}`, "saatlik")}
    <div class="grafik-ust alt-kart"><span class="kucuk gri">Her çubuk bir saat.</span>${renkAciklamasi(saatler)}</div>`;
}

function sayacFormu(s) {
  const haplar = (ad, yazi, liste, secilen) => `
      <div class="haplar alt-kart" role="radiogroup" aria-label="${yazi}">
        <span class="etiket">${yazi}</span>
        <div>${liste.map((x) => `<label><input type="radio" name="${ad}" value="${x.id}" ${x.id === secilen ? "checked" : ""}><span>${temiz(x.ad)}</span></label>`).join("")}</div>
      </div>`;
  return `
    <div class="kart bosluklu">
      <div class="alanlar">${alan("sayac-ad", "Sayaç adı", s.ad)}${alan("sayac-yer", "Yeri", s.yer)}${alan("sayac-seri", "Seri numarası", s.seri, 'inputmode="numeric"')}</div>
      <p class="kucuk gri form-notu">Sayaç değiştiyse yeni seri numarasını yaz. Eski ölçümler ve alarm ayarı kalır.</p>
      ${haplar("sorumlu", "Sorumlu", calisanlar(s.tesis), s.sorumlu)}
      ${haplar("sayac-agent", "Hangi agent okuyor?", AGENTLAR.filter((a) => a.tesis === s.tesis), s.agent)}
      <div class="mesaj" id="mesaj" role="alert"></div>
      <div class="dugmeler">
        <button class="dugme" onclick="sayacKaydet('${s.id}')">Kaydet</button>
        <button class="link" onclick="duzenle = false; ciz()">Vazgeç</button>
      </div>
    </div>`;
}

function seriHatasi(seri, kendisi) {
  if (!/^\d{8}$/.test(seri)) return "Seri numarası 8 rakam olmalı.";
  return SAYACLAR.some((s) => s.seri === seri && !s.kaldirildi && s !== kendisi) ? "Bu seri numaralı sayaç zaten ekli." : "";
}

function sayacKaydet(id) {
  const s = sayacBul(id), seri = deger("sayac-seri").replace(/\s/g, "");
  if (!deger("sayac-ad")) return hata("Sayacın adını yaz.");
  if (seriHatasi(seri, s)) return hata(seriHatasi(seri, s));
  if (seri !== s.seri) Object.assign(s, { seri, endeks: -kullanilan(id, 1, 28) / 1000 });     // yeni sayaç sıfırdan başlar
  Object.assign(s, { ad: deger("sayac-ad"), yer: deger("sayac-yer"), sorumlu: secili("sorumlu") || "", agent: secili("sayac-agent") });
  duzenle = false;
  ciz();
}

function sayaciKaldir(id) {
  sayacBul(id).kaldirildi = true;
  git("sayaclar");
}


// ---------- Sayaç ekleme ----------
// 1 model, 2 bilgiler, 3 agent, 4 okunan endeksi sayacın ekranıyla karşılaştırma

const kurBasligi = (ad, simgeAdi, baslikYazisi, yazi) => `
  ${simge(simgeAdi, 60)}
  <div class="kucuk gri alt-kart">${ad}</div>
  <h1>${baslikYazisi}</h1>
  <p>${yazi}</p>`;

function kurEkrani() {
  kurulum = kurulum || { adim: 1, model: "baylan-u", ad: "", kod: siradakiKod(), seri: "", yer: "" };
  const k = kurulum, m = modelBul(k.model);
  if (k.adim === 1) {
    return `
      <form class="kart form-karti" onsubmit="kurModel(event)">
        ${kurBasligi("Adım 1 / 4", "gosterge", "Sayacın hangisi?", "Modeli sayacın üstünde yazar.")}
        ${secimListesi("kur-model", MODELLER.map((x) => ({ id: x.id, ad: x.ad, alt: x.yol.filter((y) => y !== "lorawan").map((y) => BAGLANTILAR[y]).join(", ") })), k.model, "Sayaç modeli")}
        <p class="kucuk gri form-notu">Modelin listede yok mu? <a href="#modeller">Hangi sayaçlar olur, bak.</a></p>
        <button class="dugme genis">Devam et</button>
        <a class="link" href="#sayaclar">Vazgeç</a>
      </form>`;
  }
  if (k.adim === 2) {
    const yollar = m.yol.filter((y) => y !== "lorawan");
    return `
      <form class="kart form-karti" onsubmit="kurBilgi(event)">
        ${kurBasligi("Adım 2 / 4", "gosterge", "Sayacı tanıt", temiz(m.ad))}
        <div class="alanlar">
          ${alan("kur-ad", "Sayaç adı", k.ad, 'placeholder="Laboratuvar"')}
          ${alan("kur-seri", "Seri numarası", k.seri, 'inputmode="numeric" placeholder="Sayacın üstünde yazan 8 rakam"')}
          ${alan("kur-kod", "Kod", k.kod)}
          ${alan("kur-yer", "Yeri", k.yer, 'placeholder="Zemin kat, kapının yanı"')}
        </div>
        ${yollar.length > 1 ? `
          <div class="haplar alt-kart" role="radiogroup" aria-label="Nasıl okunacak?">
            <span class="etiket">Nasıl okunacak?</span>
            <div>${yollar.map((y, i) => `<label><input type="radio" name="kur-yol" value="${y}" ${(k.yol ? k.yol === y : i === 0) ? "checked" : ""}><span>${BAGLANTILAR[y]}</span></label>`).join("")}</div>
          </div>` : `<p class="kucuk gri form-notu">Bu model ${BAGLANTILAR[yollar[0]].toLocaleLowerCase("tr").replace("m-bus", "M-Bus")} ile okunur.</p>`}
        <div class="mesaj" id="mesaj" role="alert"></div>
        <button class="dugme genis">Devam et</button>
        <button type="button" class="link" onclick="kurulum.adim = 1; ciz()">Geri</button>
      </form>`;
  }
  if (k.adim === 3) {
    const agentlar = AGENTLAR.filter((a) => a.tesis === ben.tesisler[0]);
    return `
      <form class="kart form-karti" onsubmit="kurAgent(event)">
        ${kurBasligi("Adım 3 / 4", "kutu", "Hangi agent okuyacak?", "Agent, sayacın yanındaki küçük bilgisayarda çalışan programdır. Bir agent birkaç sayacı okuyabilir.")}
        ${secimListesi("kur-agent", [
          ...agentlar.map((a) => ({ id: a.id, ad: `${a.ad} (${a.id})`, alt: `${a.yer}, ${a.bagli ? "çalışıyor" : "bağlı değil"}` })),
          { id: "yeni", ad: "Yeni agent kuracağım", alt: "Yakında çalışan bir agent yoksa." },
        ], k.agent || (agentlar[0] || { id: "yeni" }).id, "Agent")}
        <div class="mesaj" id="mesaj" role="alert"></div>
        <button class="dugme genis">Sayacı okumayı dene</button>
        <button type="button" class="link" onclick="kurulum.adim = 2; ciz()">Geri</button>
      </form>`;
  }
  if (k.adim === 4) {
    return `
      <div class="kart form-karti" role="status">
        <span class="bekle"></span>
        <div class="kucuk gri alt-kart">Adım 4 / 4</div>
        <h1>Sayaç okunuyor</h1>
        <p>${temiz(agentBul(k.agent).ad)} agent’ı ${temiz(k.seri)} numaralı sayaca soruyor.</p>
        <button class="link" onclick="kurulum.adim = 3; ciz()">Vazgeç</button>
      </div>`;
  }
  if (k.adim === 5) {
    return `
      <div class="kart form-karti" role="status">
        ${kurBasligi("Adım 4 / 4", "gosterge", "Aynı sayı mı?", "Sayacın ekranına bak. Ekrandaki sayı bununla aynı olmalı.")}
        <div class="endeks">${k.endeks.toLocaleString("tr-TR", { minimumFractionDigits: 3 })} m³</div>
        <button class="dugme genis alt-kart" onclick="kurBitir()">Aynı, sayacı ekle</button>
        <button class="link" onclick="kurulum.adim = 7; ciz()">Farklı</button>
      </div>`;
  }
  if (k.adim === 7) {
    return `
      <div class="kart form-karti" role="alert">
        ${kurBasligi("Sayılar farklı", "gosterge", "Başka sayaç okunuyor olabilir", "Seri numarasını sayacın üstünden bir daha oku. Numara doğruysa kablonun doğru sayaca gittiğine bak.")}
        <button class="dugme genis" onclick="kurulum.adim = 2; ciz()">Seri numarasını düzelt</button>
      </div>`;
  }
  return sonucKarti("Sayaç eklendi", `İlk ölçüm ${saatDe(suAn + 1)} gelecek. Saatlik su, iki okumanın farkından bulunuyor.`, "sayaclar", "Bitti",
    `<a class="link" href="#alarm/${k.yeniId}" style="margin: 0 0 14px">Alarm sınırlarını ayarla ›</a>`);
}

function siradakiKod() {
  const kodlar = benimSayaclarim().map((s) => s.kod);
  const on = kodlar.length ? kodlar[0].slice(0, 4) : "SYC-";
  const numaralar = SAYACLAR.filter((s) => s.kod.startsWith(on)).map((s) => Number(s.kod.slice(4)) || 0);
  return on + ikiHane(Math.max(0, ...numaralar) + 1);
}

function kurModel(olay) {
  olay.preventDefault();
  Object.assign(kurulum, { model: secili("kur-model"), yol: null, adim: 2 });
  ciz();
}

function kurBilgi(olay) {
  olay.preventDefault();
  const k = kurulum;
  Object.assign(k, { ad: deger("kur-ad"), seri: deger("kur-seri").replace(/\s/g, ""), kod: deger("kur-kod").toUpperCase(), yer: deger("kur-yer") });
  k.yol = secili("kur-yol") || modelBul(k.model).yol[0];
  if (!k.ad || !k.kod) return hata("Sayacın adını ve kodunu yaz.");
  if (seriHatasi(k.seri)) return hata(seriHatasi(k.seri));
  if (SAYACLAR.some((s) => s.kod === k.kod)) return hata(`${k.kod} başka bir sayaçta kullanılıyor.`);
  k.adim = 3;
  ciz();
}

function kurAgent(olay) {
  olay.preventDefault();
  const k = kurulum, secilen = secili("kur-agent");
  if (secilen === "yeni") {
    k.agent = null;
    return git("agentkur");
  }
  if (!agentBul(secilen).bagli) return hata("Bu agent şu an bağlı değil. Önce onu çalıştır ya da başka bir agent seç.");
  k.agent = secilen;
  k.adim = 4;
  ciz();
  // Gösterimde gerçek sayaç yok, iki saniye beklenip okunmuş gibi gösteriliyor
  setTimeout(() => {
    if (kurulum !== k || k.adim !== 4) return;
    k.endeks = Number(k.seri.slice(-4)) + Number(k.seri.slice(0, 3)) / 1000;
    k.adim = 5;
    ciz();
  }, 2000);
}

function kurBitir() {
  const k = kurulum;
  k.yeniId = "yeni" + SAYACLAR.length;
  SAYACLAR.push({
    id: k.yeniId, tesis: ben.tesisler[0], agent: k.agent, model: k.model, yol: k.yol, seri: k.seri, endeks: k.endeks,
    ad: k.ad, kod: k.kod, yer: k.yer, sorumlu: ben.rol === "teknisyen" ? ben.id : "", simge: "sise", eklenen: true,
  });
  OLCUMLER[k.yeniId] = yeniOlcum(ben.tesisler[0]);
  k.adim = 6;
  ciz();
}

// Yeni sayacın eski ölçümü yoktur. Saat ilerletilince benzer bir binanın örnek ölçümleri gelir.
function yeniOlcum(tesis) {
  const ornek = OLCUMLER[TESISLER[tesis].tip === "otel" ? "ek" : "merkez"];
  const yok = [];
  for (let i = 0; i < suAn; i++) yok.push([Math.floor(i / 24), i % 24]);
  const saat = Array.from({ length: 28 }, () => Array(24).fill(0));
  saat[27] = ornek.saat[27].map((su, h) => (27 * 24 + h >= suAn ? su : 0));
  return { saat, bosa: {}, eksik: {}, yok };
}


// ---------- Agent'lar ----------

const agentSayaclari = (a) => benimSayaclarim().filter((s) => s.agent === a.id);

function agentlarEkrani() {
  const liste = AGENTLAR.filter((a) => a.tesis === ben.tesisler[0]);
  return `
    <div class="ortala">
      ${geri("sayaclar", "Sayaçlar")}
      ${baslik("Agent’lar", "Sayaçları okuyup ölçümleri gönderen programlar.")}
      <a class="dugme alt-kart" href="#agentkur">Agent kur</a>
    </div>
    ${liste.length ? `
      <div class="kart liste-karti orta-boy ilk-kart">${liste.map((a) => `
        <div class="satir">
          ${simge("kutu", 30)}
          <span class="orta"><span class="kalin">${temiz(a.ad)}</span><span class="kucuk gri">${temiz(a.yer)}, ${agentSayaclari(a).length} sayaç</span></span>
          <span class="baglanti">${nokta(a.bagli)}${a.bagli ? "Çalışıyor" : "Ses yok"}<span class="kucuk gri">Son gönderim ${saatYaz(a.bagli ? suAn : a.sonSaat)}</span></span>
          <a class="ok tamami" href="#agent/${a.id}" aria-label="${temiz(a.ad)}, göster">›</a>
        </div>`).join("")}
      </div>` : ""}
    <div class="kart bosluklu orta-boy alt-kart metin">
      <h3>Agent nedir?</h3>
      <p>Akıllı sayaçların yazılımı kapalı ve mühürlü olduğu için içlerine program kurulamıyor. Bu yüzden agent, sayacın yanına konan küçük bir bilgisayarda çalışıyor. Her saat başı sayaca endeksini soruyor, bir önceki saatle farkını alıp buraya gönderiyor.</p>
      <p>İnternet kesilirse ölçümleri kendi içinde bekletir, gelince hepsini yollar.</p>
    </div>`;
}

function agentEkrani(id) {
  const a = AGENTLAR.find((x) => x.id === id && x.tesis === ben.tesisler[0]);
  if (!a) return agentlarEkrani();
  const sayaclar = agentSayaclari(a), bekleyen = a.bagli ? 0 : (suAn - a.sonSaat) * sayaclar.length;
  return `
    <div class="ortala">
      ${geri("agentlar", "Agent’lar")}
      ${simge("kutu", 60)}
      <div class="alt-kart gri">${nokta(a.bagli)}${a.bagli ? `Çalışıyor, son gönderim ${saatYaz(suAn)}` : `${saatDe(a.sonSaat)}n beri ses yok`}</div>
      ${baslik(a.ad, cumle(a.yer))}
    </div>
    ${a.biriken ? `<div class="kart bosluklu dar ilk-kart ortala" role="status"><div class="kalin">Yeniden bağlandı</div><p>İnternet yokken agent’ta biriken ${a.biriken} ölçüm de geldi.</p></div>` : ""}
    ${a.bagli ? "" : `
      <section class="dar">
        <h2>Sırayla bak</h2>
        <div class="kart bosluklu"><ol class="yapilacak">
          <li>Kutunun ışığı yanıyor mu? Yanmıyorsa fişine bak.</li>
          <li>Kutunun olduğu yerde internet var mı? Yoksa modemi kapatıp aç.</li>
          <li>İkisi de tamamsa kutuda bu komutu çalıştır, ne yazdığına bak.</li>
        </ol></div>
        <div class="kart bosluklu alt-kart ortala">
          ${komutKutusu("durum-komutu", "python3 agent.py --durum")}
          ${agentKurulumu && agentKurulumu.deneniyor === a.id
            ? `<span class="bekle alt-kart"></span><p class="gri">Agent bekleniyor…</p>`
            : `<button class="dugme alt-kart" onclick="agentDene('${a.id}')">Bağlantıyı dene</button>`}
        </div>
        <p class="bilgi-yazisi">Yine olmadıysa <a class="link" href="belgeler/runbook.pdf" target="_blank">runbook’taki 3. bölüme bak ›</a></p>
      </section>`}
    <section class="dar">
      <h2>Bilgiler</h2>
      ${bilgiler([["Agent no", a.id], ["Sürüm", a.surum], ["Bekleyen ölçüm", bekleyen ? `${bekleyen}, internet gelince gönderilecek` : "Yok"], ["Okuma", "Her saat başı"]])}
    </section>
    ${sayaclar.length ? `
      <section class="orta-boy">
        <h2>Okuduğu sayaçlar</h2>
        <div class="kart liste-karti">${sayaclar.map((s) => `
          <div class="satir">${simge(s.simge, 30)}
            <span class="orta"><span class="kalin">${temiz(s.ad)}</span><span class="kucuk gri">${temiz(modelBul(s.model).ad)}, ${BAGLANTILAR[s.yol].toLocaleLowerCase("tr").replace("m-bus", "M-Bus")}</span></span>
            <a class="ok tamami" href="#sayac/${s.id}" aria-label="${temiz(s.ad)}, göster">›</a></div>`).join("")}
        </div>
      </section>` : `<p class="bilgi-yazisi">Henüz sayaç okumuyor. <a class="link" href="#kur">Sayaç ekle ›</a></p>`}`;
}

// Gösterimde iki saniye beklenir. Agent bağlanınca içinde biriken ölçümler de gelir.
function agentDene(id) {
  agentKurulumu = { deneniyor: id };
  const deneme = agentKurulumu;
  ciz();
  setTimeout(() => {
    if (agentKurulumu !== deneme) return;
    const a = agentBul(id);
    a.biriken = 0;
    SAYACLAR.filter((s) => s.agent === id).forEach((s) => {
      const o = OLCUMLER[s.id];
      a.biriken += o.yok.filter(([g, h]) => g * 24 + h < suAn).length;
      o.yok.forEach(([g, h]) => { o.saat[g][h] = (o.eksik[g] || [])[h] || 0; });
      o.yok = [];
      o.eksik = {};
      s.yenidenBaglandi = true;
    });
    a.bagli = true;
    agentKurulumu = null;
    ciz();
  }, 2000);
}

function agentKurEkrani() {
  agentKurulumu = agentKurulumu || { adim: 1, ad: "", yer: "", kod: kodUret("") + "-" + kodUret("") };
  const k = agentKurulumu;
  if (k.adim === 1) {
    return `
      <form class="kart form-karti" onsubmit="agentTanit(event)">
        ${kurBasligi("Adım 1 / 2", "kutu", "Agent kur", "Sayaçlara yakın, fişi ve interneti olan bir yer seç.")}
        <div class="gerekenler"><span class="etiket">Gerekenler</span>
          <ul><li>Raspberry Pi ya da benzeri küçük bir bilgisayar</li><li>Kablolu sayaç için USB M-Bus çevirici, kablosuz sayaç için USB radyo alıcı</li><li>İnternet ve priz</li></ul></div>
        <div class="alanlar">
          ${alan("agent-ad", "Adı", k.ad, 'placeholder="B blok"')}
          ${alan("agent-yer", "Yeri", k.yer, 'placeholder="Bodrum, teknik oda"')}
        </div>
        <div class="mesaj" id="mesaj" role="alert"></div>
        <button class="dugme genis">Devam et</button>
        <a class="link" href="#${kurulum ? "kur" : "agentlar"}">Vazgeç</a>
      </form>`;
  }
  if (k.adim === 2) {
    return `
      <div class="kart form-karti">
        ${kurBasligi("Adım 2 / 2", "terminal", "Komutu çalıştır", "Küçük bilgisayarda bu komutu yaz. Kod 15 dakika geçerli ve bir kez kullanılır.")}
        ${komutKutusu("kur-komutu", `python3 agent.py --kur ${k.kod}`)}
        <button class="dugme genis alt-kart" onclick="agentBekle()">Çalıştırdım</button>
        <button class="link" onclick="agentKurulumu.adim = 1; ciz()">Geri</button>
      </div>`;
  }
  if (k.adim === 3) {
    return `
      <div class="kart form-karti" role="status">
        <span class="bekle"></span>
        <h1>Agent bekleniyor</h1>
        <p>Komut çalışınca kendiliğinden bağlanır.</p>
        <button class="link" onclick="agentKurulumu.adim = 2; ciz()">Geri</button>
      </div>`;
  }
  return sonucKarti("Agent bağlandı", `${k.ad} artık sayaç okuyabilir.`, kurulum ? "kur" : "kur", kurulum ? "Sayaca devam et" : "Sayaç ekle", "");
}

function agentTanit(olay) {
  olay.preventDefault();
  Object.assign(agentKurulumu, { ad: deger("agent-ad"), yer: deger("agent-yer") });
  if (!agentKurulumu.ad || !agentKurulumu.yer) return hata("Adını ve yerini yaz.");
  agentKurulumu.adim = 2;
  ciz();
}

function agentBekle() {
  const k = agentKurulumu;
  k.adim = 3;
  ciz();
  setTimeout(() => {
    if (agentKurulumu !== k || k.adim !== 3) return;
    const kodlar = benimSayaclarim().map((s) => s.kod.slice(0, 3)), on = kodlar[0] || "TSS";
    const id = `${on}-A${AGENTLAR.filter((a) => a.id.startsWith(on)).length + 1}`;
    AGENTLAR.push({ id, tesis: ben.tesisler[0], ad: k.ad, yer: k.yer, surum: "1.0", bagli: true });
    if (kurulum) kurulum.agent = id;
    k.adim = 4;
    ciz();
  }, 2000);
}


// ---------- Desteklenen sayaçlar ----------

function modellerEkrani() {
  const deneme = { mesaj: "Örnek mesajı okundu", belge: "Belgesine göre uygun" };
  return `
    <div class="ortala">${ben ? geri("sayaclar", "Sayaçlar") : ""}${baslik("Desteklenen sayaçlar", "Akıllı ve M-Bus’lı su sayaçları okunabiliyor.")}</div>
    <div class="kart tablo-karti ilk-kart">
      <table>
        <thead><tr><th scope="col">Sayaç</th><th scope="col">Nasıl okunur</th><th scope="col">Denendi mi?</th><th scope="col">Üretici belgesi</th></tr></thead>
        <tbody>${MODELLER.map((m) => `
          <tr>
            <th scope="row">${m.ad}<span class="kucuk gri">${m.ulke}. ${m.not}</span></th>
            <td>${m.yol.filter((y) => y !== "lorawan").map((y) => `<span class="tek-satir">${BAGLANTILAR[y]}</span>`).join("<br>")}</td>
            <td>${deneme[m.deneme]}</td>
            <td><a href="${m.kaynak}" target="_blank" rel="noopener">Aç ›</a></td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
    <p class="bilgi-yazisi">Denemeler internetteki örnek sayaç mesajlarıyla yapıldı, gerçek cihazla henüz denenmedi.<br>Agent şimdilik kablolu sayaçları okuyor, kablosuz okuma sonraki sürümde eklenecek.</p>
    <section class="orta-boy">
      <h2>Sayacım uygun mu?</h2>
      <div class="kart bosluklu metin">
        <h3>Kablolu M-Bus</h3>
        <p>Sayaçtan iki telli bir kablo çıkar, agent bu kablodan sorar. En sağlam yol bu, çünkü duvar ve uzaklık radyodaki gibi sorun olmuyor.</p>
        <h3>Kablosuz M-Bus</h3>
        <p>Sayaç ölçümünü kısa aralıklarla radyoyla yayınlar, agent’taki USB alıcı dinler. Mesaj şifreliyse sayacı satan firmadan anahtarı istenir.</p>
        <h3>LoRaWAN</h3>
        <p>Pili uzun dayansın diye sayaç günde birkaç mesaj yolluyor. Uyarı saatlerce gecikeceği için bu sürümde yok.</p>
        <h3>Eski, akıllı olmayan sayaç</h3>
        <p>Bazılarına sonradan modül takılabiliyor. Örneğin Itron sayaçlara Cyble modülü takılınca M-Bus ile okunur.</p>
      </div>
    </section>`;
}


// ---------- Dosyadan yükleme (şimdilik gösterim için) ----------

const REDDEDILEN = [
  [34, "Tüketim eksi olamaz", "-5"],
  [97, "Böyle bir sayaç yok", "KMP-30"],
  [158, "Tarih ya da saat okunamadı", "25:00"],
  [221, "Tüketim sayı olmalı", "yok"],
  [305, "Ölçüm tam saatte olmalı", "12:30"],
  [438, "Bu saat zaten yüklü", "24.12 23:00"],
];

function yukleEkrani() {
  return `
    <div class="ortala">
      ${geri("sayaclar", "Sayaçlar")}
      ${baslik("Eski ölçümleri yükle", bitti ? "666 satır alındı, 6 satır alınmadı." : "Agent kurulmadan önceki ölçümler için.")}
    </div>
    ${bitti ? `
      <section class="orta-boy">
        <h2>Alınmayan satırlar</h2>
        <div class="kart tablo-karti">
          <table>
            <thead><tr><th scope="col">Satır</th><th scope="col">Neden</th><th scope="col">Dosyada yazan</th></tr></thead>
            <tbody>${REDDEDILEN.map(([satir, neden, yazan]) => `<tr><th scope="row">${satir}</th><td>${neden}</td><td>${yazan}</td></tr>`).join("")}</tbody>
          </table>
        </div>
      </section>` : `
      <div class="kart form-karti ilk-kart">
        ${simge("dosya", 72)}
        <h3 class="alt-kart">eski_olcumler.csv</h3>
        <p class="gri">Örnek dosya, 672 satır</p>
        <button class="dugme alt-kart" onclick="bitti = true; ciz()">Yükle</button>
      </div>`}`;
}
