"""CSV dosyasından saatlik ölçüm okur, hatalı satırları nedeniyle birlikte ayırır."""
import csv
import io
from datetime import datetime


def dosya_oku(metin, sayaclar, kayitli=()):
    """sayaclar: tanımlı sayaç kodları, kayitli: daha önce alınmış (kod, zaman) çiftleri."""
    alinan, reddedilen = [], []
    gorulen = set(kayitli)
    for no, satir in enumerate(csv.DictReader(io.StringIO(metin), delimiter=";"), start=2):
        kod, neden, zaman, litre = satir["sayac_kodu"].strip(), "", None, None
        try:
            zaman = datetime.fromisoformat(satir["zaman"].strip())
        except ValueError:
            neden = "Tarih ya da saat okunamadı"
        try:
            litre = float(satir["litre"].replace(",", "."))
        except ValueError:
            neden = neden or "Tüketim sayı olmalı"
        if kod not in sayaclar:
            neden = "Böyle bir sayaç yok"
        elif not neden and zaman.minute:
            neden = "Ölçüm tam saatte olmalı"
        elif not neden and litre < 0:
            neden = "Tüketim eksi olamaz"
        elif not neden and (kod, zaman) in gorulen:
            neden = "Bu saat zaten yüklü"
        if neden:
            reddedilen.append((no, neden))
        else:
            gorulen.add((kod, zaman))
            alinan.append((kod, zaman, litre))
    return alinan, reddedilen
