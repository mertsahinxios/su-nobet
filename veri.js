// Örnek tesisler, kişiler, sayaçlar ve uyarılar. Tesisler ve yönetici dışındaki kişiler uydurmadır, sayaç modelleri gerçektir.
// Uyarıların başlangıç saati, gelme süresi ve nedeni python/kurallar.py çıktısından alındı.

// sinir: tesisin genel alarm sınırları (yazılmadıysa tipin başlangıç sınırları), tatiller: Aralık'ın kaçı
const TESISLER = {
  kampus: { ad: "Pilot Kampüs İstanbul", tip: "kampus", sehir: "İstanbul, Türkiye", davet: "KMP-7F4Q", acil: 500, hatirlat: 2, eposta: true, sms: true, geceSessiz: true, tatiller: [] },
  otel: { ad: "Pilot Otel Porto", tip: "otel", sehir: "Porto, Portekiz", davet: "OTL-2RJ9", acil: 700, hatirlat: 2, eposta: true, sms: true, geceSessiz: false, tatiller: [1, 8, 25] },
};
const TIPLER = { kampus: "Okul ya da kampüs", otel: "Otel ya da yurt", spor: "Spor tesisi" };

const KISILER = [
  { id: "mert", ad: "Mert Şahin", eposta: "mert@kampus.example", rol: "yonetici", tesisler: ["kampus"], tel: "0500 000 10 01", son: "Bugün, 08.05", sifre: "beykent123." },
  { id: "serkan", ad: "Serkan Toprak", eposta: "serkan@kampus.example", rol: "teknisyen", tesisler: ["kampus"], tel: "0500 000 10 02", son: "Bugün, 07.50", sifre: "beykent123." },
  { id: "filiz", ad: "Filiz Günal", eposta: "filiz@kampus.example", rol: "teknisyen", tesisler: ["kampus"], tel: "0500 000 10 03", son: "25 Aralık, 16.40", sifre: "beykent123." },
  { id: "ines", ad: "Inês Moreira", eposta: "ines@otel.example", rol: "yonetici", tesisler: ["otel"], tel: "+351 900 000 001", son: "Bugün, 08.10", sifre: "beykent123." },
  { id: "paulo", ad: "Paulo Nunes", eposta: "paulo@otel.example", rol: "teknisyen", tesisler: ["otel"], tel: "+351 900 000 002", son: "26 Aralık, 02.00", sifre: "beykent123." },
  { id: "levent", ad: "Levent Arıkan", eposta: "levent@suidaresi.example", rol: "izleyen", tesisler: ["kampus", "otel"], tel: "0500 000 10 09", son: "25 Aralık, 10.15", sifre: "beykent123." },
];

// Desteklenen sayaçlar. Bilgiler üreticilerin belgelerinden alındı.
// deneme: "mesaj" örnek mesajı agent'a okutuldu, "belge" belgesine göre uygun
const BAGLANTILAR = { mbus: "Kablolu M-Bus", wmbus: "Kablosuz M-Bus", lorawan: "LoRaWAN" };
const MODELLER = [
  { id: "baylan-u", ad: "Baylan U serisi", ulke: "Türkiye", yol: ["mbus", "wmbus"], deneme: "belge", not: "Saatlik ölçümleri bir ay kendi içinde de saklar.", kaynak: "https://www.baylanwatermeters.com/admin/upload/big/U-tr.pdf" },
  { id: "flowiq", ad: "Kamstrup flowIQ 2200", ulke: "Danimarka", yol: ["mbus", "wmbus", "lorawan"], deneme: "mesaj", not: "Sızıntı, boru patlağı ve zayıf pil bilgisini de gönderir.", kaynak: "https://www.kamstrup.com/en-en/product-centre/flowiq-2200" },
  { id: "hydrus", ad: "Diehl HYDRUS 2.0", ulke: "Almanya", yol: ["mbus", "wmbus", "lorawan"], deneme: "mesaj", not: "Pili 16 yıla kadar dayanıyor.", kaynak: "https://www.diehl.com/cms/files/HYDRUS-2-391.0.pdf?download=1" },
  { id: "w1", ad: "Axioma Qalcosonic W1", ulke: "Litvanya", yol: ["wmbus", "lorawan"], deneme: "mesaj", not: "Kablosu yok, radyoyla okunur.", kaynak: "https://www.axiomametering.com/en/products/water-metering-devices/ultrasonic/qalcosonic-w1" },
  { id: "janz", ad: "Janz eRegister", ulke: "Portekiz", yol: ["wmbus", "lorawan"], deneme: "mesaj", not: "Kablosu yok, radyoyla okunur.", kaynak: "https://cgf.janz.pt/en/product/water-meter-with-electronic-register/" },
  { id: "cyble", ad: "Itron Cyble M-Bus modülü", ulke: "ABD", yol: ["mbus"], deneme: "mesaj", not: "Itron’un mekanik sayaçlarına sonradan takılır, sayaç sökülmez.", kaynak: "https://de.itron.com/o/commerce-media/accounts/-1/attachments/3810058" },
];

// Agent: sayacın yanındaki küçük bilgisayarda çalışan program. Bir agent birkaç sayacı okur.
// sonSaat: bağlantı kesilmeden önceki son gönderim, 1 Aralık'tan sayılan saat (654: 28 Aralık 06.00)
const AGENTLAR = [
  { id: "KMP-A1", tesis: "kampus", ad: "Merkez bina", yer: "Bodrum, teknik oda", surum: "1.0", bagli: true },
  { id: "KMP-A2", tesis: "kampus", ad: "Rektörlük", yer: "Zemin kat, elektrik panosunun yanı", surum: "1.0", bagli: false, sonSaat: 654 },
  { id: "OTL-A1", tesis: "otel", ad: "Otel", yer: "Bodrum, kazan dairesi", surum: "1.0", bagli: true },
];

// endeks: 1 Aralık sabahı sayacın gösterdiği m3. alarm: sayacın kendi alarm ayarı, yoksa tesisin ayarı geçerli
const SAYACLAR = [
  { id: "spor", tesis: "kampus", agent: "KMP-A1", model: "flowiq", yol: "wmbus", seri: "71204466", endeks: 2204.318, ad: "Spor salonu", kod: "KMP-03", yer: "Zemin kat, duşların yanı", sorumlu: "serkan", simge: "halter" },
  { id: "kutup", tesis: "kampus", agent: "KMP-A1", model: "baylan-u", yol: "mbus", seri: "20418837", endeks: 4812.406, ad: "Kütüphane", kod: "KMP-01", yer: "Bodrum, tesisat odası", sorumlu: "serkan", simge: "kitap" },
  { id: "bahce", tesis: "kampus", agent: "KMP-A1", model: "w1", yol: "wmbus", seri: "08361192", endeks: 963.057, ad: "Bahçe sulama", kod: "KMP-04", yer: "Ana kapının solundaki vana kutusu", sorumlu: "filiz", simge: "bitki" },
  { id: "muh", tesis: "kampus", agent: "KMP-A1", model: "baylan-u", yol: "mbus", seri: "20418851", endeks: 5127.940, ad: "Mühendislik binası", kod: "KMP-02", yer: "Bodrum, asansörün arkası", sorumlu: "serkan", simge: "plan" },
  { id: "yemek", tesis: "kampus", agent: "KMP-A1", model: "cyble", yol: "mbus", seri: "10020514", endeks: 7730.225, ad: "Yemekhane", kod: "KMP-05", yer: "Mutfak girişi", sorumlu: "filiz", simge: "catal" },
  { id: "rekt", tesis: "kampus", agent: "KMP-A2", model: "baylan-u", yol: "mbus", seri: "20418869", endeks: 3316.781, ad: "Rektörlük", kod: "KMP-06", yer: "Zemin kat, temizlik odası", sorumlu: "filiz", simge: "bina" },
  { id: "merkez", tesis: "kampus", agent: "KMP-A1", model: "baylan-u", yol: "mbus", seri: "20418874", endeks: 6041.113, ad: "Öğrenci merkezi", kod: "KMP-07", yer: "Kafeteryanın deposu", sorumlu: "filiz", simge: "magaza", gercek: true, alarm: { duzey: "az" } },
  { id: "kat4", tesis: "otel", agent: "OTL-A1", model: "janz", yol: "wmbus", seri: "30117724", endeks: 9412.660, ad: "Kat 4–6", kod: "OTL-04", yer: "4. kat, koridorun sonu", sorumlu: "paulo", simge: "yatak" },
  { id: "kat1", tesis: "otel", agent: "OTL-A1", model: "janz", yol: "wmbus", seri: "30117719", endeks: 9870.034, ad: "Kat 1–3", kod: "OTL-01", yer: "1. kat, koridorun sonu", sorumlu: "paulo", simge: "yatak" },
  { id: "havuz", tesis: "otel", agent: "OTL-A1", model: "hydrus", yol: "mbus", seri: "86715640", endeks: 4405.871, ad: "Havuz", kod: "OTL-05", yer: "Havuzun makine dairesi", sorumlu: "paulo", simge: "havuz" },
  { id: "cam", tesis: "otel", agent: "OTL-A1", model: "hydrus", yol: "mbus", seri: "86715638", endeks: 6120.492, ad: "Çamaşırhane", kod: "OTL-03", yer: "Bodrum, kapının arkası", sorumlu: "paulo", simge: "camasir" },
  { id: "kazan", tesis: "otel", agent: "OTL-A1", model: "hydrus", yol: "mbus", seri: "86715633", endeks: 8237.309, ad: "Kazan dairesi", kod: "OTL-02", yer: "Bodrum, kazanın yanı", sorumlu: "paulo", simge: "sicaklik" },
  { id: "rest", tesis: "otel", agent: "OTL-A1", model: "w1", yol: "wmbus", seri: "08361240", endeks: 5518.204, ad: "Restoran", kod: "OTL-06", yer: "Mutfak, lavabonun altı", sorumlu: "paulo", simge: "tencere" },
  { id: "ek", tesis: "otel", agent: "OTL-A1", model: "janz", yol: "wmbus", seri: "30117752", endeks: 1288.945, ad: "Ek bina", kod: "OTL-07", yer: "Ek bina girişi, sayaç dolabı", sorumlu: "paulo", simge: "ev", gercek: true, alarm: { duzey: "az" } },
];

// durum: 0 Yeni, 1 İnceleniyor, 2 Onarımda, 3 Kapandı. hiz: saatte boşa akan litre
// kayitlar: [adım, yazılan not, yazan kişi, zaman]
const UYARILAR = [
  {
    id: "spor", sayac: "spor", ne: "Cumartesiden beri su hiç kesilmedi", basladi: "2026-12-26 10:00", hiz: 180, sure: 3, durum: 0,
    neden: "Cumartesi öğlen bir saatte 248 L aktı. Normalde o saatte 87 L akar.",
    kayitlar: [[0, "Uyarı kendiliğinden açıldı.", "", "2026-12-26 13:00"]],
  },
  {
    id: "kutup", sayac: "kutup", ne: "Geceleri de su akıyor", basladi: "2026-12-21 14:00", hiz: 25, sure: 16, durum: 2, atanan: "serkan",
    neden: "Su 24 saat hiç kesilmedi. Normalde bu binada her gece kesilir.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-22 06:00"],
      [1, "Serkan Toprak bakıyor.", "Mert Şahin", "2026-12-22 08:45"],
      [2, "Tuvalette bir rezervuar kaçırıyor. Parça istendi.", "Serkan Toprak", "2026-12-22 10:40"],
    ],
  },
  {
    id: "bahce", sayac: "bahce", ne: "Sulama vanası üç gece açık kaldı", basladi: "2026-12-22 22:00", hiz: 300, sure: 3, durum: 3, atanan: "filiz", bitis: "2026-12-25",
    neden: "Gece yarısı bir saatte 300 L aktı. Normalde o saatte su akmaz.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-23 01:00"],
      [1, "Filiz Günal bakıyor.", "Mert Şahin", "2026-12-23 08:10"],
      [2, "Vana gece kapanmıyor, yenisi istendi.", "Filiz Günal", "2026-12-23 10:30"],
      [3, "Kaçak onarıldı. Vana değişti.", "Mert Şahin", "2026-12-25 11:00"],
    ],
  },
  {
    id: "muh", sayac: "muh", ne: "Gece boru patladı", basladi: "2026-12-22 03:00", hiz: 900, sure: 3, durum: 3, atanan: "serkan", bitis: "2026-12-23",
    neden: "Sabaha karşı bir saatte 900 L aktı. Normalde o saatte su akmaz.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-22 06:00"],
      [1, "Serkan Toprak bakıyor.", "Mert Şahin", "2026-12-22 08:35"],
      [2, "Bodrumda boru patlamış, suyu kapattım.", "Serkan Toprak", "2026-12-22 13:00"],
      [3, "Kaçak onarıldı. Boru yenilendi.", "Mert Şahin", "2026-12-23 15:00"],
    ],
  },
  {
    id: "yemek", sayac: "yemek", ne: "Sayaç iki gün hiç dönmedi", basladi: "2026-12-21 08:00", eksik: ["2 gün", "sayaç dönmedi"], sure: 11, durum: 3, atanan: "filiz", bitis: "2026-12-23",
    neden: "Su kullanılan saatlerde sayaç 11 saat hiç dönmedi.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-21 19:00"],
      [1, "Filiz Günal bakıyor.", "Mert Şahin", "2026-12-22 08:20"],
      [2, "Sayaç takılmış, yenisi istendi.", "Filiz Günal", "2026-12-22 10:30"],
      [3, "Sayaç arızası. Sayaç değişti.", "Mert Şahin", "2026-12-23 09:15"],
    ],
  },
  {
    id: "kat4", sayac: "kat4", ne: "Gece akışı her gün artıyor", basladi: "2026-12-21 12:00", hiz: 150, sure: 42, durum: 1, atanan: "paulo",
    neden: "Bir gecede 1.042 L su aktı. Normalde bir gecede 772 L akar.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-23 06:00"],
      [1, "Paulo Nunes bakıyor.", "Inês Moreira", "2026-12-23 08:10"],
    ],
  },
  {
    id: "kat1", sayac: "kat1", ne: "Geceleri normalden çok su akıyor", basladi: "2026-12-21 11:00", hiz: 60, sure: 43, durum: 2, atanan: "paulo",
    neden: "Bir gecede 1.241 L su aktı. Normalde bir gecede 740 L akar.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-23 06:00"],
      [1, "Paulo Nunes bakıyor.", "Inês Moreira", "2026-12-23 08:05"],
      [2, "Banyo duvarının içinde sızıntı var, usta çağrıldı.", "Paulo Nunes", "2026-12-25 14:20"],
    ],
  },
  {
    id: "havuz", sayac: "havuz", ne: "Dolum vanası açık kaldı", basladi: "2026-12-25 12:00", hiz: 700, sure: 2, durum: 3, atanan: "paulo", bitis: "2026-12-26",
    neden: "Öğleden sonra bir saatte 1.057 L aktı. Normalde o saatte 333 L akar.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-25 14:00"],
      [1, "Paulo Nunes bakıyor.", "Inês Moreira", "2026-12-25 18:30"],
      [2, "Vana sıkışmış, ancak gece kapatabildim.", "Paulo Nunes", "2026-12-26 02:00"],
      [3, "Kaçak onarıldı. Vana değişti.", "Inês Moreira", "2026-12-26 11:00"],
    ],
  },
  {
    id: "cam", sayac: "cam", ne: "Dokuz saat ölçüm gelmedi", basladi: "2026-12-24 09:00", eksik: ["9 saat", "ölçüm gelmedi"], sure: 3, durum: 3, atanan: "paulo", bitis: "2026-12-24",
    neden: "Agent üç saat boyunca sayaçtan cevap alamadı.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-24 12:00"],
      [1, "Paulo Nunes bakıyor.", "Inês Moreira", "2026-12-24 12:20"],
      [2, "Sayacın kablosu çıkmış, taktım.", "Paulo Nunes", "2026-12-24 18:00"],
      [3, "Sayaç arızası. Ölçümler yeniden geliyor.", "Inês Moreira", "2026-12-24 18:15"],
    ],
  },
  {
    id: "kazan", sayac: "kazan", ne: "Gece boru patladı", basladi: "2026-12-23 01:00", hiz: 1500, sure: 2, durum: 3, atanan: "paulo", bitis: "2026-12-24",
    neden: "Gece bir saatte 1.598 L aktı. Normalde o saatte 101 L akar.",
    kayitlar: [
      [0, "Uyarı kendiliğinden açıldı.", "", "2026-12-23 03:00"],
      [1, "Paulo Nunes bakıyor.", "Inês Moreira", "2026-12-23 06:40"],
      [2, "Boru patlamış, suyu kapattım.", "Paulo Nunes", "2026-12-23 07:00"],
      [3, "Kaçak onarıldı. Boru yenilendi.", "Inês Moreira", "2026-12-24 10:00"],
    ],
  },
];
