// Kaçak bulma kuralları. python/kurallar.py ve python/alarm_ayari.py ile aynı hesabı yapar.
// olcum: 1 Aralık 00.00'dan başlayan saatlik litreler, ölçüm gelmeyen saat null

const GECMIS_GUN = 21, EN_AZ_ORNEK = 3, BAKILAN_GUN = 56;

// Tesis tipine göre başlangıç sınırları. 0 yazılan kural kapalıdır.
const TIP_SINIRI = {
  kampus: { gece: 40, geceKat: 2, ani: 120, aniKat: 2.5, aniSaat: 3, kesintisiz: 24, durma: 6, kesinti: 3 },
  otel: { gece: 600, geceKat: 1.2, ani: 350, aniKat: 2, aniSaat: 2, kesintisiz: 0, durma: 4, kesinti: 3 },
  spor: { gece: 180, geceKat: 2, ani: 120, aniKat: 2.5, aniSaat: 3, kesintisiz: 0, durma: 6, kesinti: 3 },
};

const ADAYLAR = {
  gece: [40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 5000, 10000],
  ani: [60, 120, 200, 350, 500, 750, 1000, 1500, 2500, 5000, 10000],
  kesintisiz: [24, 36, 48, 72, 0],
  durma: [6, 9, 12, 24, 48, 0],
};
const KURAL_ADI = { gece: "Gece sızıntısı", ani: "Ani artış", kesintisiz: "Kesintisiz akış", durma: "Sayaç durması", kesinti: "Veri kesintisi" };
const IZIN_VERILEN = { dengeli: 1, az: 0 };      // son 8 haftada bir kural en çok kaç uyarı verebilir

function ortanca(sayilar) {
  const s = [...sayilar].sort((a, b) => a - b), orta = s.length >> 1;
  return s.length % 2 ? s[orta] : (s[orta - 1] + s[orta]) / 2;
}

// Bir sayacın normal kullanımını eski ölçümlerinden bulur
class Gecmis {
  constructor(olcum, tatiller = []) {
    this.olcum = olcum;
    this.tatiller = tatiller;                    // ayın kaçıncı günleri tatil
    this.normaller = [];
    this.enCoklar = [];
  }
  tatilMi(i) {
    const gun = Math.floor(i / 24);              // 1 Aralık 2026 Salı
    return (gun + 1) % 7 >= 5 || this.tatiller.includes(gun + 1);
  }
  ornekler(i, saatler) {
    const sonuc = [];
    for (let g = 1; g <= GECMIS_GUN; g++) {
      const gun = i - g * 24;
      if (gun < -1 || this.tatilMi(gun) !== this.tatilMi(i)) continue;
      saatler.forEach((s) => { if (this.olcum[gun + s] != null) sonuc.push(this.olcum[gun + s]); });
    }
    return sonuc;
  }
  normal(i) {
    if (!(i in this.normaller)) {
      const o = this.ornekler(i, [0]);
      this.normaller[i] = o.length >= EN_AZ_ORNEK ? ortanca(o) : null;
    }
    return this.normaller[i];
  }
  enCok(i) {
    if (!(i in this.enCoklar)) this.enCoklar[i] = Math.max(0, ...this.ornekler(i, [-1, 0, 1]));
    return this.enCoklar[i];
  }
}

// Ölçümleri saat saat gezer. Sonuç: [{ kural, baslangic, gelis, neden, bitis }], saatler 1 Aralık'tan sayılır.
// Hâlâ süren uyarının bitişi null kalır.
function uyarilariBul(olcum, sinir, gecmis = new Gecmis(olcum), son = olcum.length) {
  const uyarilar = [], suren = {}, geceler = {}, eskiSifirlar = [];
  const litre = (x) => Math.round(x).toLocaleString("tr-TR") + " L";
  let ani = [], akan = 0, duran = [], eksik = [], kotuGeceler = [], sifir = 0, i;

  const uyar = (kural, baslangic, neden) => {
    if (suren[kural]) return;
    suren[kural] = { kural, baslangic, gelis: i + 1, neden, bitis: null };
    uyarilar.push(suren[kural]);
  };
  const bittiyse = (kural) => {
    if (suren[kural]) suren[kural].bitis = i;
    delete suren[kural];
  };

  for (i = Math.max(0, olcum.findIndex((x) => x != null)); i < son; i++) {
    // 1) Veri kesintisi
    if (olcum[i] == null) {
      eksik.push(i);
      ani = []; akan = 0; duran = []; sifir = 0;
      if (sinir.kesinti && eksik.length >= sinir.kesinti) uyar("kesinti", eksik[0], `${eksik.length} saattir ölçüm gelmiyor.`);
      continue;
    }
    eksik = [];
    bittiyse("kesinti");
    const su = olcum[i], olagan = gecmis.normal(i);

    // 2) Ani artış
    if (sinir.ani && olagan != null && su > olagan * sinir.aniKat && su - olagan > sinir.ani && su > 1.2 * gecmis.enCok(i)) {
      ani.push(i);
      if (ani.length >= sinir.aniSaat) uyar("ani", ani[0], `Bir saatte ${litre(su)} aktı. Normalde o saatte ${litre(olagan)} akar.`);
    } else {
      ani = [];
      bittiyse("ani");
    }

    // 3) Sayaç durması
    if (su === 0) {
      sifir += 1;
      if (sinir.durma && olagan != null && olagan >= 60) {
        duran.push(i);
        const enUzun = Math.max(0, ...eskiSifirlar.filter(([bitis]) => i - bitis <= GECMIS_GUN * 24).map(([, n]) => n));
        if (duran.length >= sinir.durma && sifir > enUzun) uyar("durma", duran[0], `Su kullanılan saatlerde sayaç ${sifir} saat hiç dönmedi.`);
      }
    } else {
      if (sifir) eskiSifirlar.push([i, sifir]);
      sifir = 0; duran = [];
      bittiyse("durma");
    }

    // 4) Kesintisiz akış
    if (sinir.kesintisiz) {
      akan = su >= 8 ? akan + 1 : 0;
      if (akan >= sinir.kesintisiz) uyar("kesintisiz", i - akan + 1, `Su ${akan} saat hiç kesilmedi.`);
      if (!akan) bittiyse("kesintisiz");
    }

    // 5) Gece sızıntısı: 00.00-06.00 arası, iki gece üst üste
    if (i % 24 === 5 && sinir.gece && i >= 5) {
      const saatler = olcum.slice(i - 5, i + 1);
      if (saatler.every((x) => x != null)) {
        const gece = saatler.reduce((a, b) => a + b, 0), gun = Math.floor(i / 24);
        const onceki = Object.keys(geceler).filter((g) => gun - g <= GECMIS_GUN).map((g) => geceler[g]);
        const olaganGece = onceki.length >= EN_AZ_ORNEK ? ortanca(onceki) : null;
        if (olaganGece != null && gece > sinir.gece && gece > olaganGece * sinir.geceKat) {
          kotuGeceler.push(i - 5);
          if (kotuGeceler.length >= 2) uyar("gece", kotuGeceler[0], `Bir gecede ${litre(gece)} su aktı. Normalde bir gecede ${litre(olaganGece)} akar.`);
        } else {
          kotuGeceler = [];
          bittiyse("gece");
        }
        geceler[gun] = gece;
      }
    }
  }
  return uyarilar;
}

// Sayacın geçmişine bakıp sınır önerir: izin verilenden çok uyarı vermeyecek en düşük sınırlar
function sinirOner(olcum, tip, bugun, duzey, tatiller) {
  const gecmis = new Gecmis(olcum, tatiller), bas = Math.max(0, bugun - BAKILAN_GUN * 24);
  const sonuc = { ...TIP_SINIRI[tip] }, kapali = { gece: 0, ani: 0, kesintisiz: 0, durma: 0, kesinti: 0 };
  Object.keys(ADAYLAR).forEach((ad) => {
    if (!TIP_SINIRI[tip][ad]) return;
    for (const aday of ADAYLAR[ad]) {
      sonuc[ad] = aday;
      if (duzey === "hassas" || aday === 0) break;
      const tekKural = { ...TIP_SINIRI[tip], ...kapali, [ad]: aday };
      if (uyarilariBul(olcum, tekKural, gecmis, bugun).filter((u) => u.gelis > bas).length <= IZIN_VERILEN[duzey]) break;
    }
  });
  return sonuc;
}

// Aynı kaçak birkaç kuralı birden çalıştırabilir. Arası bir günden az olanlar tek uyarı sayılır.
function birlestir(uyarilar) {
  const sonuc = [];
  uyarilar.forEach((u) => {
    const onceki = sonuc[sonuc.length - 1];
    if (onceki && u.baslangic <= onceki.son + 24) onceki.son = u.gelis;
    else sonuc.push({ ...u, son: u.gelis });
  });
  return sonuc;
}
