"""Sentetik sayaç verisi ve 10 kaçak senaryosu.

Tek başına çalıştırılırsa 12 sayacın 28 günlük verisini ornek_veri.csv dosyasına yazar.
"""
import random
from datetime import datetime, timedelta

BASLANGIC = datetime(2026, 11, 30)   # Pazartesi
GUN_SAYISI = 28

# Bir günde saat saat normal kullanım (litre)
KAMPUS = [0, 0, 0, 0, 0, 5, 40, 160, 320, 380, 400, 420, 470, 440, 400, 380, 330, 240, 150, 90, 50, 25, 8, 2]
OTEL = [150, 120, 100, 95, 100, 170, 420, 760, 820, 640, 460, 380, 360, 340, 320, 340, 420, 560, 700, 740, 620, 460, 320, 210]

# kod: (tesis tipi, sayaç, ne oldu, kaçıncı gün, saat kaçta, kaç saat sürdü, uyarı vermesi beklenen kurallar)
SENARYOLAR = {
    "S01": ("kampus", "Kütüphane", "Rezervuar sızdırıyor", 21, 14, 154, ["Gece sızıntısı", "Kesintisiz akış"]),
    "S02": ("kampus", "Mühendislik binası", "Gece boru patladı", 22, 3, 10, ["Ani artış"]),
    "S03": ("kampus", "Spor salonu", "Hafta sonu duş açık kaldı", 26, 10, 38, ["Ani artış", "Kesintisiz akış"]),
    "S04": ("kampus", "Bahçe sulama", "Vana üç gece açık kaldı", 22, 22, 56, ["Ani artış", "Gece sızıntısı"]),
    "S05": ("kampus", "Yemekhane", "Sayaç iki gün dönmedi", 21, 8, 48, ["Sayaç durması"]),
    "S06": ("otel", "Kat 1-3", "Duvar içinde gizli sızıntı", 21, 11, 157, ["Gece sızıntısı"]),
    "S07": ("otel", "Kazan dairesi", "Boru patladı", 23, 1, 6, ["Ani artış"]),
    "S08": ("otel", "Çamaşırhane", "Dokuz saat veri gelmedi", 24, 9, 9, ["Veri kesintisi"]),
    "S09": ("otel", "Kat 4-6", "Yavaş büyüyen sızıntı", 21, 12, 156, ["Gece sızıntısı"]),
    "S10": ("otel", "Havuz", "Dolum vanası açık kaldı", 25, 12, 14, ["Ani artış"]),
}

# Kaçak başladıktan h saat sonra bir saatte fazladan akan su (litre)
FAZLA_SU = {
    "S01": lambda h: 25,
    "S02": lambda h: 900,
    "S03": lambda h: 180,
    "S04": lambda h: 300 if h % 24 < 8 else 0,   # yalnızca geceleri 8 saat
    "S06": lambda h: 60,
    "S07": lambda h: 1500,
    "S09": lambda h: min(150, h * 150 / 144),    # altı günde yavaş yavaş 150 litreye çıkıyor
    "S10": lambda h: 700,
}


def normal_kullanim(tip, r, gun_sayisi=GUN_SAYISI):
    """Kaçak olmayan saatlik veri. r: random.Random nesnesi."""
    olcum = {}
    for s in range(gun_sayisi * 24):
        t = BASLANGIC + timedelta(hours=s)
        hafta_sonu = t.weekday() >= 5
        if tip == "kampus":
            su = KAMPUS[t.hour] * (0.18 if hafta_sonu else 1) * r.gauss(1, 0.18)
            if su < 8:      # gece arada bir küçük kullanım olur
                su = r.uniform(4, 25) if r.random() < 0.18 else 0
        else:
            su = OTEL[t.hour] * (1.12 if hafta_sonu else 1) * r.gauss(1, 0.13)
        if r.random() < 0.004:      # temizlik, etkinlik gibi normal ama yüksek kullanım
            su = su * 1.6 + 60
        olcum[t] = max(0, round(su, 1))
    return olcum


def baslangic(kod):
    """Senaryodaki kaçağın başladığı saat."""
    return BASLANGIC + timedelta(days=SENARYOLAR[kod][3], hours=SENARYOLAR[kod][4])


def kacak_ekle(olcum, kod, sure):
    """Normal verinin üstüne senaryodaki kaçağı ekler."""
    olcum = dict(olcum)
    for h in range(sure):
        t = baslangic(kod) + timedelta(hours=h)
        if t not in olcum:
            break
        if kod == "S05":            # sayaç dönmüyor
            olcum[t] = 0
        elif kod == "S08":          # ölçüm gelmiyor
            del olcum[t]
        else:
            olcum[t] = round(olcum[t] + FAZLA_SU[kod](h), 1)
    return olcum


def senaryo_verisi(kod, tohum):
    olcum = normal_kullanim(SENARYOLAR[kod][0], random.Random(f"{tohum}-{kod}"))
    return kacak_ekle(olcum, kod, SENARYOLAR[kod][5])


def normal_veri(tip, tohum):
    return normal_kullanim(tip, random.Random(f"{tohum}-{tip}-normal"))


if __name__ == "__main__":
    veriler = {}
    for i, kod in enumerate(SENARYOLAR):      # S01-S05 kampüs, S06-S10 otel
        veriler[f"KMP-{i + 1:02d}" if i < 5 else f"OTL-{i - 4:02d}"] = senaryo_verisi(kod, 101)
    veriler["KMP-06"] = normal_veri("kampus", 101)      # kaçak olmayan iki sayaç
    veriler["OTL-06"] = normal_veri("otel", 101)
    with open("ornek_veri.csv", "w", encoding="utf-8") as f:
        f.write("sayac_kodu;zaman;litre\n")
        for sayac in sorted(veriler):
            for t, su in veriler[sayac].items():
                f.write(f"{sayac};{t:%Y-%m-%d %H:%M};{su:g}\n")
    print(f"ornek_veri.csv yazıldı, {len(veriler)} sayaç, {sum(len(v) for v in veriler.values())} ölçüm")
