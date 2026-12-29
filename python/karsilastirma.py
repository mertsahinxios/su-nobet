"""Kuralları basit günlük yöntemle karşılaştırır. Rapordaki Şekil 3 ve altındaki sayılar buradan alındı.

Çalıştırmak için: python3 karsilastirma.py
"""
from datetime import datetime, time, timedelta
from statistics import median

from kurallar import SINIRLAR, gunluk_yontem, uyarilari_bul
from ornek_veri import SENARYOLAR, baslangic, normal_veri, senaryo_verisi
from testler import bulunma_suresi

TOHUMLAR = range(101, 131)     # 30 farklı rastgele veri


def gunluk_sure(kod, tohum):
    """Basit günlük yöntem kaçağı kaç saatte buldu? Gün bitince karar verdiği için gün sonu alınır."""
    bas = baslangic(kod)
    bitis = bas + timedelta(hours=SENARYOLAR[kod][5] + 24)
    for gun in gunluk_yontem(senaryo_verisi(kod, tohum)):
        if bas.date() <= gun <= bitis.date():
            return (datetime.combine(gun, time()) + timedelta(days=1) - bas).total_seconds() / 3600
    return None


def senaryolar():
    print("Senaryo  SU-NÖBET  Günlük yöntem  (saat)")
    bizim = {kod: bulunma_suresi(kod) for kod in SENARYOLAR}
    gunluk = {kod: gunluk_sure(kod, 101) for kod in SENARYOLAR}
    for kod in SENARYOLAR:
        yazi = "bulamadı" if gunluk[kod] is None else f"{gunluk[kod]:.0f}"
        print(f"{kod:7}  {bizim[kod]:8.0f}  {yazi:>13}")
    bulunan = [s for s in gunluk.values() if s is not None]
    print(f"Ortanca  {median(bizim.values()):8.0f}  {median(bulunan):13.0f}")


def otuz_tekrar():
    bizim = sum(bulunma_suresi(kod, i) is not None for i in TOHUMLAR for kod in SENARYOLAR)
    gunluk = sum(gunluk_sure(kod, i) is not None for i in TOHUMLAR for kod in SENARYOLAR)
    print(f"\n30 tekrar: SU-NÖBET 300 denemede {bizim}, günlük yöntem {gunluk} kaçak buldu")


def kucuk_sizintilar():
    print("\nKüçük sızıntılar (30 sayaçta)")
    bas = datetime(2026, 12, 21, 12)
    for tip, litre in (("kampus", 10), ("kampus", 5), ("otel", 40), ("otel", 20)):
        bulunan = 0
        for i in TOHUMLAR:
            olcum = normal_veri(tip, i)
            for t in olcum:
                if t >= bas:
                    olcum[t] += litre
            uyarilar = uyarilari_bul(olcum, SINIRLAR[tip])
            bulunan += any(u["kural"] in ("Gece sızıntısı", "Kesintisiz akış") and u["gelis"] > bas for u in uyarilar)
        print(f"{tip}, saatte {litre} litre: {bulunan}")


if __name__ == "__main__":
    senaryolar()
    otuz_tekrar()
    kucuk_sizintilar()
