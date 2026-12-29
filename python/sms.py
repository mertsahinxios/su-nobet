"""Acil uyarıları SMS ile gönderir.

SMS göndermek için ücretli bir servis gerekiyor. Servisin adresi ve anahtarı sms_ayar.json dosyasında yazar, bu dosya
GitHub'a konmaz, sms_ayar.ornek.json kopyalanıp doldurulur. Alan adları servise göre değişebilir, gerçek bir servis
seçilince gonder() ona göre düzenlenecek. Şimdilik sahte_sms.py ile denendi.
"""
import json
import urllib.request
from pathlib import Path

from eposta import NE_OLDU

AYAR_DOSYASI = Path("sms_ayar.json")
HARFLER = str.maketrans("çğıöşüÇĞİÖŞÜ’", "cgiosuCGIOSU'")


def uyari_yazisi(sayac, uyari, hatirlatma=False):
    """Türkçe harf olmayınca bir SMS'e 160 karakter sığıyor, yazı buna göre kısa tutulur."""
    yazi = (f"SU-NÖBET {'hatırlatma' if hatirlatma else 'acil'}. {sayac.get('ad', sayac['kod'])}: {NE_OLDU[uyari['kural']]}. "
            f"Yer: {sayac.get('yer') or 'yazılmamış'}. su-nobet.web.app")
    return yazi.translate(HARFLER)[:160]


def ayar_oku():
    return json.loads(AYAR_DOSYASI.read_text(encoding="utf-8")) if AYAR_DOSYASI.exists() else None


def gonder(ayar, numaralar, metin):
    """Servis kabul etmezse ya da ulaşılamazsa hata verir, urllib'in hataları da OSError türündendir."""
    veri = {"baslik": ayar["baslik"], "numaralar": numaralar, "mesaj": metin}
    paket = urllib.request.Request(ayar["adres"], json.dumps(veri).encode(),
                                   {"Content-Type": "application/json", "Authorization": "Bearer " + ayar["anahtar"]})
    urllib.request.urlopen(paket, timeout=20).close()
