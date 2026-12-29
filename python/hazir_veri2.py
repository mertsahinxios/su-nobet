"""Alarm ayarını internetten alınan ikinci hazır veri setinde dener.

Veri seti: Building Data Genome Project 2, github.com/buds-lab/building-data-genome-project-2 (CC BY-SA 4.0)
data/meters/raw/water.csv dosyası, litre cinsinden saatlik ölçüm, 2016 ve 2017.
Kampüs için Dublin'deki 16 bina, gece de su kullanılan yer için ABD'deki yurt binaları kullanıldı.

Ayar yöntemi 2017 verisine bakılarak seçildi, rapordaki sonuçlar 2016 verisine aittir.
Çalıştırmak için: python3 hazir_veri2.py water.csv 2016     (yaklaşık iki dakika sürer)
"""
import csv
import sys
from datetime import datetime, timedelta
from statistics import median

from alarm_ayari import donemdeki_uyarilar, sinir_oner
from kurallar import SINIRLAR, Gecmis, gunluk_yontem

SAAT, GUN = timedelta(hours=1), timedelta(days=1)
# Eklenen kaçaklar hazir_veri.py ile aynı: saatte kaç litre, kaç saat
KACAKLAR = [(25, 120), (50, 120), (100, 120), (200, 120), (900, 10)]
ZAMANLAR = [(4, 12, 14), (5, 25, 3), (7, 13, 10), (9, 21, 14), (11, 9, 3)]     # ay, gün, saat
KACAK_KURALLARI = ("Gece sızıntısı", "Kesintisiz akış", "Ani artış")


def oku(yol):
    with open(yol, encoding="utf-8") as f:
        satirlar = csv.reader(f)
        adlar = next(satirlar)
        sayaclar = {ad: {} for ad in adlar[1:] if ad.startswith("Wolf") or "_lodging_" in ad}
        yer = [(i, ad) for i, ad in enumerate(adlar) if ad in sayaclar]
        for satir in satirlar:
            t = datetime.fromisoformat(satir[0])
            for i, ad in yer:
                if satir[i]:
                    sayaclar[ad][t] = float(satir[i])
    return sayaclar


def olcum_adimi(olcum):
    """Sayacın ölçebildiği en küçük miktar. Eski sayaçlarda 379 litreye kadar çıkıyor."""
    degerler = sorted(set(olcum.values()))
    farklar = [b - a for a, b in zip(degerler, degerler[1:]) if b - a > 0.05]
    return min(farklar) if farklar else None


def dolu_mu(olcum, bas, son):
    """Bu dönemdeki saatlerin en az yüzde 90'ında ölçüm var mı?"""
    saat = int((son - bas) / SAAT)
    return sum(bas + i * SAAT in olcum for i in range(saat)) >= 0.9 * saat


def gunluk_uyarilar(olcum, bas, son):
    """Karşılaştırma için basit günlük yöntem. Gün bitince karar verdiği için uyarı gün sonunda gelir."""
    gunler = [datetime(g.year, g.month, g.day) + GUN for g in gunluk_yontem(olcum, son_gunler=True)]
    return {g for g in gunler if bas < g <= son}


def dene(olcum, tip, yil):
    """Her ayar için: uyarı sayısı, denenen ay, bulunan kaçak, bulunma süreleri."""
    gecmis = Gecmis(olcum)
    aylar = [datetime(yil, ay, 1) for ay in range(4, 13)] + [datetime(yil + 1, 1, 1)]
    aylar = [(a, b) for a, b in zip(aylar, aylar[1:]) if dolu_mu(olcum, a - 77 * GUN, b)]
    sonuc = {}
    for ayar in ("tip", "hassas", "dengeli", "az"):
        sinir = {a: SINIRLAR[tip] if ayar == "tip" else sinir_oner(olcum, tip, a, ayar, gecmis) for a, _ in aylar}
        uyari = sum(u["kural"] != "Veri kesintisi" for a, b in aylar for u in donemdeki_uyarilar(olcum, sinir[a], a, b, gecmis))
        deneme, bulunan, sureler = 0, 0, []
        for ay, gun, saat in ZAMANLAR:
            bas = datetime(yil, ay, gun, saat)
            if datetime(yil, ay, 1) not in sinir:
                continue
            s = sinir[datetime(yil, ay, 1)]
            yakin = {t: su for t, su in olcum.items() if bas - 45 * GUN <= t < bas + 150 * SAAT}
            once = {(u["kural"], u["baslangic"]) for u in donemdeki_uyarilar(yakin, s, bas, bas + 150 * SAAT)}
            for litre, sure in KACAKLAR:
                kacakli = {t: su + litre if bas <= t < bas + sure * SAAT else su for t, su in yakin.items()}
                yeni = [u["gelis"] for u in donemdeki_uyarilar(kacakli, s, bas + SAAT, bas + (sure + 25) * SAAT)
                        if u["kural"] in KACAK_KURALLARI and (u["kural"], u["baslangic"]) not in once]
                deneme += 1
                bulunan += bool(yeni)
                sureler += [(min(yeni) - bas) / SAAT] if yeni else []
        sonuc[ayar] = (uyari, len(aylar), bulunan, deneme, sureler)
    sonuc["günlük"] = gunluk_dene(olcum, aylar)
    return sonuc


def gunluk_dene(olcum, aylar):
    """Aynı kaçakları basit günlük yöntemle arar."""
    uyari, deneme, sureler = sum(len(gunluk_uyarilar(olcum, a, b)) for a, b in aylar), 0, []
    for ay, gun, saat in ZAMANLAR:
        bas = datetime(aylar[0][0].year, ay, gun, saat) if aylar else None
        if bas is None or bas.replace(day=1, hour=0) not in [a for a, _ in aylar]:
            continue
        yakin = {t: su for t, su in olcum.items() if bas - 45 * GUN <= t < bas + 150 * SAAT}
        for litre, sure in KACAKLAR:
            son = bas + (sure + 24) * SAAT
            kacakli = {t: su + litre if bas <= t < bas + sure * SAAT else su for t, su in yakin.items()}
            yeni = gunluk_uyarilar(kacakli, bas, son) - gunluk_uyarilar(yakin, bas, son)
            deneme += 1
            sureler += [(min(yeni) - bas) / SAAT] if yeni else []
    return uyari, len(aylar), len(sureler), deneme, sureler


def main(yol, yil):
    sayaclar = oku(yol)
    gruplar = {
        "Dublin kampüsü": ("kampus", [ad for ad in sayaclar if ad.startswith("Wolf")]),
        # Ölçüm adımı 100 litreden büyük olan sayaçlar küçük kaçağı zaten göremez
        "Yurt binaları": ("otel", [ad for ad in sayaclar if "_lodging_" in ad and (olcum_adimi(sayaclar[ad]) or 999) < 100]),
    }
    for grup, (tip, adlar) in gruplar.items():
        hepsi = [s for s in (dene(sayaclar[ad], tip, yil) for ad in adlar) if s["tip"][1]]
        print(f"\n{grup}, {yil}: {len(hepsi)} sayaç, {sum(s['tip'][1] for s in hepsi)} sayaç-ay")
        for ayar in ("tip", "hassas", "dengeli", "az", "günlük"):
            uyari, ay, bulunan, deneme = (sum(s[ayar][i] for s in hepsi) for i in range(4))
            sureler = [x for s in hepsi for x in s[ayar][4]]
            print(f"  {ayar:8} sayaç başına ayda {uyari / ay:.2f} uyarı, {deneme} kaçaktan {bulunan} bulundu, ortanca {median(sureler):.0f} saat")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Kullanım: python3 hazir_veri2.py water.csv 2016")
    main(sys.argv[1], int(sys.argv[2]))
