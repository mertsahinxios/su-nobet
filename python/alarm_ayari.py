"""Her sayaç için alarm sınırı önerir.

Aynı sınır her sayaca uymuyor: bir binada gece hiç su akmazken başka bir binada
klima ya da tuvalet yüzünden sürekli akabiliyor. Bu yüzden sınırlar sayacın son
8 haftasına bakılarak seçiliyor.
"""
from datetime import timedelta

from kurallar import GECMIS_GUN, SINIRLAR, Gecmis, uyarilari_bul

BAKILAN_GUN = 56
# Düşükten yükseğe denenecek sınırlar. 0 kuralı kapatır.
ADAYLAR = {
    "gece": [40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 5000, 10000],
    "ani_fark": [60, 120, 200, 350, 500, 750, 1000, 1500, 2500, 5000, 10000],
    "kesintisiz": [24, 36, 48, 72, 0],
    "durma": [6, 9, 12, 24, 48, 0],
}
KURAL_ADI = {"gece": "Gece sızıntısı", "ani_fark": "Ani artış", "kesintisiz": "Kesintisiz akış", "durma": "Sayaç durması"}
# Son 8 haftada bir kuralın en çok kaç kez uyarı vermesine izin var? None: hep en düşük sınır
DUZEYLER = {"hassas": None, "dengeli": 1, "az": 0}


def donemdeki_uyarilar(olcum, sinir, bas, son, gecmis=None):
    """bas ile son arasında gelen uyarılar. Kurallar geçmişe baktığı için hesap üç hafta önceden başlar."""
    pencere = {t: su for t, su in olcum.items() if bas - timedelta(days=GECMIS_GUN + 1) <= t < son}
    return [u for u in uyarilari_bul(pencere, sinir, gecmis=gecmis or Gecmis(olcum)) if bas <= u["gelis"] < son]


def sinir_oner(olcum, tip, bugun, duzey="dengeli", gecmis=None):
    """Son 8 haftada izin verilenden çok uyarı vermeyecek en düşük sınırları bulur."""
    gecmis = gecmis or Gecmis(olcum)
    izin, bas = DUZEYLER[duzey], bugun - timedelta(days=BAKILAN_GUN)
    sonuc = dict(SINIRLAR[tip])
    kapali = {ad: 0 for ad in ("gece", "ani_fark", "kesintisiz", "durma", "kesinti")}
    for ad, adaylar in ADAYLAR.items():
        if not SINIRLAR[tip][ad]:
            continue                      # tesis tipinde kapalı olan kural kapalı kalır
        for aday in adaylar:
            sonuc[ad] = aday
            if izin is None or aday == 0:
                break
            tek_kural = {**SINIRLAR[tip], **kapali, ad: aday}
            if len(donemdeki_uyarilar(olcum, tek_kural, bas, bugun, gecmis)) <= izin:
                break
    return sonuc
