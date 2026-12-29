"""Kuralları internetten alınan hazır bir veri setinde dener.

Veri seti: UNICON, La Trobe Üniversitesi'nin su sayaçları (Avustralya).
kaggle.com/datasets/cdaclab/unicon adresinden water_consumption.csv indirilir, lisansı nedeniyle buraya konmadı.

Çalıştırmak için: python3 hazir_veri.py water_consumption.csv     (yaklaşık bir dakika sürer)
"""
import csv
import sys
from datetime import datetime, timedelta

from kurallar import SINIRLAR, gunluk_yontem, uyarilari_bul

SAAT = timedelta(hours=1)
SINIR = SINIRLAR["kampus"]
BAS, SON = datetime(2022, 1, 1), datetime(2022, 3, 22, 17)     # ölçüm yapılan dönem

# Eklenen kaçaklar: saatte kaç litre, kaç saat. Her biri beş farklı zamanda denenir.
KACAKLAR = [(25, 120), (50, 120), (100, 120), (200, 120), (900, 10)]
ZAMANLAR = [datetime(2022, 1, 11, 14), datetime(2022, 1, 25, 3), datetime(2022, 2, 9, 10),
            datetime(2022, 2, 23, 14), datetime(2022, 3, 9, 3)]


def tarih(yazi):
    """Dosyada günü 12'ye kadar olan tarihlerde ay ile gün yer değiştirmiş."""
    t = datetime.fromisoformat(yazi)
    return t.replace(month=t.day, day=t.month) if t.day <= 12 else t


def oku(dosya):
    """Sayaçların 15 dakikalık endeksinden saatlik litreyi hesaplar."""
    satirlar = {}
    for s in csv.DictReader(dosya):
        if s["consumption"]:
            satirlar.setdefault(int(s["meter_id"]), []).append((tarih(s["timestamp"]), float(s["consumption"])))
    sayaclar = {}
    for no in sorted(satirlar):
        endeks = {}
        for t, m3 in sorted(satirlar[no]):
            endeks[t.replace(minute=0, second=0)] = m3
        sayaclar[no] = {t: round((endeks[t] - endeks[t - SAAT]) * 1000, 1)
                        for t in sorted(endeks) if t - SAAT in endeks and endeks[t] >= endeks[t - SAAT]}
    return sayaclar


def uyarilar(olcum):
    return {(u["kural"], u["baslangic"]): u["gelis"] for u in uyarilari_bul(olcum, SINIR)}


def gunluk(olcum, bas, son):
    """Basit yöntemin verilen dönemde uyarı verdiği günler."""
    gunler = gunluk_yontem(olcum, son_gunler=True)
    return {g for g in gunler if bas <= datetime(g.year, g.month, g.day) + timedelta(days=1) <= son}


def main(yol):
    with open(yol, encoding="utf-8") as f:
        sayaclar = oku(f)
    print(f"{len(sayaclar)} sayaç, {sum(len(o) for o in sayaclar.values())} saatlik ölçüm")

    # Günde bir iki kez güncellenen sayaçlar saatlik karara uygun değil
    sayaclar = {no: o for no, o in sayaclar.items() if sum(su > 0 for su in o.values()) >= 0.05 * len(o)}
    print(f"Denemede kullanılan sayaç: {len(sayaclar)}")

    ay = (SON - BAS).days / 30
    once = {no: uyarilar(o) for no, o in sayaclar.items()}
    bizim = sum(BAS <= gelis < SON and kural != "Veri kesintisi" for u in once.values() for (kural, _), gelis in u.items())
    basit = sum(len(gunluk(o, BAS, SON)) for o in sayaclar.values())
    print(f"Sayaç başına ayda uyarı: SU-NÖBET {bizim / len(sayaclar) / ay:.2f}, günlük yöntem {basit / len(sayaclar) / ay:.2f}")

    deneme = bulunan = gunluk_bulunan = 0
    for litre, sure in KACAKLAR:
        for no, olcum in sayaclar.items():
            for bas in ZAMANLAR:
                bitis = bas + timedelta(hours=sure + 24)
                kacakli = {t: su + litre if bas <= t < bas + timedelta(hours=sure) else su for t, su in olcum.items()}
                yeni = [gelis for u, gelis in uyarilar(kacakli).items() if u not in once[no]
                        and u[0] in ("Gece sızıntısı", "Kesintisiz akış", "Ani artış") and bas < gelis <= bitis]
                deneme += 1
                bulunan += bool(yeni)
                gunluk_bulunan += bool(gunluk(kacakli, bas, bitis) - gunluk(olcum, bas, bitis))
    print(f"Eklenen {deneme} kaçaktan SU-NÖBET {bulunan}, günlük yöntem {gunluk_bulunan} tanesini buldu")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Kullanım: python3 hazir_veri.py water_consumption.csv")
    main(sys.argv[1])
