"""Web uygulamasının örnek ölçümlerini hazırlar ve ../olcumler.js dosyasına yazar.

12 sayacın verisi sentetiktir. KMP-07 ve OTL-07 hazır veri setinden alınmış gerçek ölçümlerdir (hazir_ornek.csv,
Building Data Genome Project 2, CC BY-SA 4.0), yalnızca tarihleri 2026 Aralık ayına kaydırıldı.
Uygulamada bugün 28 Aralık 2026 Pazartesi, saat 08.10. Günün kalan saatleri "1 saat ilerlet" düğmesiyle gelir.
"""
import csv
import json
import random
from datetime import datetime, timedelta

from ornek_veri import SENARYOLAR, kacak_ekle, normal_kullanim

AY_BASI = datetime(2026, 12, 1)
SIMDI = datetime(2026, 12, 28, 8)
SAYACLAR = {"kutup": "S01", "muh": "S02", "spor": "S03", "bahce": "S04", "yemek": "S05",
            "kat1": "S06", "kazan": "S07", "cam": "S08", "kat4": "S09", "havuz": "S10"}
SURENLER = ("S01", "S03", "S06", "S09")      # onarılmadığı için bugün de süren kaçaklar
# Saat ilerletilince ortaya çıkan iki yeni kaçak: hangi saatte başlıyor, saatte kaç litre
YENI_KACAK = {"yemek": (10, 900), "rest": (11, 800)}


def hazirla(normal, olcum):
    """saat: 28 günün saatlik normal suyu. bosa: kaçak, eksik: ölçülemeyen su, yok: ölçüm gelmeyen saatler."""
    sonuc = {"saat": [[0] * 24 for _ in range(28)], "bosa": {}, "eksik": {}, "yok": []}
    for t, olagan in normal.items():
        if t < AY_BASI:
            continue
        gun = (t - AY_BASI).days
        if t not in olcum:
            sonuc["yok"].append([gun, t.hour])
        sayac_calisti = t in olcum and not (olcum[t] == 0 and olagan > 0)
        bosa = max(0, round(olcum[t] - olagan)) if sayac_calisti else 0
        sonuc["saat"][gun][t.hour] = round(olcum.get(t, 0)) - bosa
        for ad, litre in (("bosa", bosa), ("eksik", 0 if sayac_calisti else round(olagan))):
            if litre:
                sonuc[ad].setdefault(gun, [0] * 24)[t.hour] = litre
    return sonuc


def hazir_ornek():
    sayaclar = {}
    with open("hazir_ornek.csv", encoding="utf-8") as f:
        for s in csv.DictReader(f, delimiter=";"):
            sayaclar.setdefault(s["sayac_kodu"], {})[datetime.fromisoformat(s["zaman"])] = float(s["litre"])
    return sayaclar


if __name__ == "__main__":
    hepsi = {}
    for sayac, kod in SAYACLAR.items():
        normal = normal_kullanim(SENARYOLAR[kod][0], random.Random(f"101-{kod}"), 29)
        hepsi[sayac] = hazirla(normal, kacak_ekle(normal, kod, 400 if kod in SURENLER else SENARYOLAR[kod][5]))
    for sayac, tip in (("rekt", "kampus"), ("rest", "otel")):      # kaçak olmayan iki sayaç
        normal = normal_kullanim(tip, random.Random(f"101-{tip}-normal"), 29)
        # rektörlükteki agent'ın bağlantısı bu sabah 06.00'dan sonra koptu
        hepsi[sayac] = hazirla(normal, {t: su for t, su in normal.items() if sayac != "rekt" or t < SIMDI - timedelta(hours=2)})
    for sayac, kod in (("merkez", "KMP-07"), ("ek", "OTL-07")):    # gerçek ölçümler
        olcum = hazir_ornek()[kod]
        hepsi[sayac] = hazirla(olcum, olcum)

    for sayac, (bas, litre) in YENI_KACAK.items():
        hepsi[sayac]["bosa"][27] = [litre if saat >= bas else 0 for saat in range(24)]

    with open("../olcumler.js", "w", encoding="utf-8") as f:
        f.write("// Bu dosyayı python/web_verisi.py hazırlar, elle değiştirilmez\n")
        f.write("// merkez ve ek sayaçları: Building Data Genome Project 2 (CC BY-SA 4.0)\n")
        f.write("const OLCUMLER = {\n")
        for sayac, veri in hepsi.items():
            f.write(f"  {sayac}: {json.dumps(veri, separators=(',', ':'))},\n")
        f.write("};\n")
    print("olcumler.js yazıldı")
