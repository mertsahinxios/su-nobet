"""Kaçak bulma kuralları.

Ölçümler {zaman: litre} şeklinde bir sözlüktür, her saat için bir değer vardır.
Kurallar yalnızca o saate kadar gelen ölçümlere bakar.
"""
from datetime import timedelta
from statistics import median

SAAT = timedelta(hours=1)
GUN = timedelta(days=1)
GECMIS_GUN = 21    # normal kullanımı bulmak için kaç gün geriye bakılıyor
EN_AZ_ORNEK = 3    # bu kadar örnek yoksa kural karar vermez

# Tesis tipine göre başlangıç sınırları. Yeni bir tesis tipi için buraya bir satır eklemek yeterli.
# Bir sınır 0 yapılırsa o kural kapanır.
SINIRLAR = {
    "kampus": {"gece": 40, "gece_kat": 2, "ani_kat": 2.5, "ani_fark": 120, "ani_saat": 3, "kesintisiz": 24, "durma": 6, "kesinti": 3},
    "otel": {"gece": 600, "gece_kat": 1.2, "ani_kat": 2, "ani_fark": 350, "ani_saat": 2, "kesintisiz": 0, "durma": 4, "kesinti": 3},
    "spor": {"gece": 180, "gece_kat": 2, "ani_kat": 2.5, "ani_fark": 120, "ani_saat": 3, "kesintisiz": 0, "durma": 6, "kesinti": 3},
}


class Gecmis:
    """Bir sayacın normal kullanımını eski ölçümlerinden bulur. Aynı hesap iki kez yapılmasın diye saklar."""

    def __init__(self, olcum, tatiller=()):
        self.olcum, self.tatiller = olcum, set(tatiller)
        self._normal, self._en_cok = {}, {}

    def tatil_mi(self, t):
        return t.weekday() >= 5 or t.date() in self.tatiller

    def ornekler(self, t, saatler=(0,)):
        """Son 21 günde, aynı gün türünde (iş günü ya da tatil) aynı saatte akan su."""
        sonuc = []
        for g in range(1, GECMIS_GUN + 1):
            gun = t - g * GUN
            if self.tatil_mi(gun) == self.tatil_mi(t):
                for s in saatler:
                    if gun + s * SAAT in self.olcum:
                        sonuc.append(self.olcum[gun + s * SAAT])
        return sonuc

    def normal(self, t):
        """Bu saatte normalde ne kadar su akar? Yeterli geçmiş yoksa None."""
        if t not in self._normal:
            g = self.ornekler(t)
            self._normal[t] = median(g) if len(g) >= EN_AZ_ORNEK else None
        return self._normal[t]

    def en_cok(self, t):
        """Bu saatte ve bir saat öncesiyle sonrasında daha önce en çok ne kadar aktı?"""
        if t not in self._en_cok:
            self._en_cok[t] = max(self.ornekler(t, (-1, 0, 1)), default=0)
        return self._en_cok[t]


def sayi(x):
    """1834.2 -> 1.834"""
    return f"{int(x + 0.5):,}".replace(",", ".")


def uyarilari_bul(olcum, sinir, tatiller=(), gecmis=None, son=None):
    """Ölçümleri saat saat gezer ve gelen uyarıları sırayla döndürür. Hâlâ süren uyarının bitişi None kalır.

    son: bakılacak son saat. Verilmezse son ölçümün saati alınır.
    """
    if not olcum:
        return []
    gecmis = gecmis or Gecmis(olcum, tatiller)
    uyarilar = []
    suren = {}                       # devam eden uyarılar, aynı kaçak için ikinci uyarı gelmesin diye
    ani, akan, duran, eksik = [], [], [], []
    geceler, kotu_geceler = {}, []
    sifir, eski_sifirlar = 0, []     # sayacın kaç saattir dönmediği ve daha önce ne kadar durduğu

    def uyar(kural, baslangic, neden):
        if kural not in suren:
            suren[kural] = {"kural": kural, "baslangic": baslangic, "gelis": t + SAAT, "neden": neden, "bitis": None}
            uyarilar.append(suren[kural])

    def bitti(kural):
        if kural in suren:
            suren.pop(kural)["bitis"] = t

    t, son = min(olcum), son or max(olcum)
    while t <= son:
        # 1) Veri kesintisi
        if t not in olcum:
            eksik.append(t)
            ani, akan, duran, sifir = [], [], [], 0
            if sinir["kesinti"] and len(eksik) >= sinir["kesinti"]:
                uyar("Veri kesintisi", eksik[0], f"{len(eksik)} saattir ölçüm gelmiyor.")
            t += SAAT
            continue
        eksik = []
        bitti("Veri kesintisi")
        su, olagan = olcum[t], gecmis.normal(t)

        # 2) Ani artış: normalin çok üstünde ve daha önce hiç görülmemiş kadar yüksek
        if (sinir["ani_fark"] and olagan is not None and su > olagan * sinir["ani_kat"]
                and su - olagan > sinir["ani_fark"] and su > 1.2 * gecmis.en_cok(t)):
            ani.append(t)
            if len(ani) >= sinir["ani_saat"]:
                uyar("Ani artış", ani[0], f"Bir saatte {sayi(su)} L aktı. Normalde o saatte {sayi(olagan)} L akar.")
        else:
            ani = []
            bitti("Ani artış")

        # 3) Sayaç durması: su kullanılan saatlerde sayaç hiç dönmüyor
        if su == 0:
            sifir += 1
            if sinir["durma"] and olagan is not None and olagan >= 60:
                duran.append(t)
                en_uzun = max((n for bitis, n in eski_sifirlar if t - bitis <= GECMIS_GUN * GUN), default=0)
                if len(duran) >= sinir["durma"] and sifir > en_uzun:
                    uyar("Sayaç durması", duran[0], f"Su kullanılan saatlerde sayaç {sifir} saat hiç dönmedi.")
        else:
            if sifir:
                eski_sifirlar.append((t, sifir))
            sifir, duran = 0, []
            bitti("Sayaç durması")

        # 4) Kesintisiz akış: gece de hiç kesilmiyor
        if sinir["kesintisiz"]:
            if su >= 8:
                akan.append(su)
                if len(akan) >= sinir["kesintisiz"]:
                    uyar("Kesintisiz akış", t - (len(akan) - 1) * SAAT, f"Su {len(akan)} saat hiç kesilmedi.")
            else:
                akan = []
                bitti("Kesintisiz akış")

        # 5) Gece sızıntısı: 00.00-06.00 arasında akan su iki gece üst üste fazla
        if t.hour == 5 and sinir["gece"]:
            saatler = [t - i * SAAT for i in range(6)]
            if all(x in olcum for x in saatler):
                gece, gun = sum(olcum[x] for x in saatler), t.date()
                onceki = [geceler[g] for g in geceler if (gun - g).days <= GECMIS_GUN]
                olagan_gece = median(onceki) if len(onceki) >= EN_AZ_ORNEK else None
                if olagan_gece is not None and gece > sinir["gece"] and gece > olagan_gece * sinir["gece_kat"]:
                    kotu_geceler.append(saatler[-1])
                    if len(kotu_geceler) >= 2:
                        uyar("Gece sızıntısı", kotu_geceler[0], f"Bir gecede {sayi(gece)} L su aktı. Normalde bir gecede {sayi(olagan_gece)} L akar.")
                else:
                    kotu_geceler = []
                    bitti("Gece sızıntısı")
                geceler[gun] = gece
        t += SAAT
    return uyarilar


def gunluk_yontem(olcum, son_gunler=False):
    """Karşılaştırma için basit yöntem: günün toplamı 14 günlük ortalamanın 1,5 katını geçerse uyarı.

    Ortalama için ilk 14 gün alınır. Aylarca süren veride son_gunler=True ile hep bir önceki 14 güne bakılır.
    """
    toplam = {}
    for t, su in olcum.items():
        toplam[t.date()] = toplam.get(t.date(), 0) + su
    gunler = sorted(toplam)
    sonuc = []
    for i in range(14, len(gunler)):
        onceki = gunler[i - 14:i] if son_gunler else gunler[:14]
        if toplam[gunler[i]] > 1.5 * sum(toplam[g] for g in onceki) / 14:
            sonuc.append(gunler[i])
    return sonuc
