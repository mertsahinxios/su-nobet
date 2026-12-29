"""Uyarıları e-postayla gönderir.

Hangi hesaptan gönderileceği eposta_ayar.json dosyasında yazar. İçinde şifre olduğu için bu dosya GitHub'a konmaz,
eposta_ayar.ornek.json kopyalanıp doldurulur. Gmail'de hesabın kendi şifresi geçmez, "uygulama şifresi" almak gerekir.
"""
import json
import smtplib
from email.message import EmailMessage
from pathlib import Path

SITE = "https://su-nobet.web.app"
AYAR_DOSYASI = Path("eposta_ayar.json")
NE_OLDU = {
    "Ani artış": "Birden çok su akmaya başladı",
    "Gece sızıntısı": "Geceleri normalden çok su akıyor",
    "Kesintisiz akış": "Su hiç kesilmiyor",
    "Sayaç durması": "Sayaç dönmüyor",
    "Veri kesintisi": "Ölçüm gelmiyor",
}


def uyari_yazisi(tesis, sayac, uyari, acil=False, hatirlatma=False):
    """E-postanın konusu ve içi."""
    ad, ne = sayac.get("ad", sayac["kod"]), NE_OLDU[uyari["kural"]]
    konu = ("Hatırlatma, " if hatirlatma else "Acil, " if acil else "") + f"{ad}: {ne}"
    ilk = f"{ad} sayacındaki uyarıya henüz kimse bakmadı." if hatirlatma else f"{ad} sayacından uyarı geldi."
    metin = f"""Merhaba,

{ilk}

Ne oldu: {ne}
Neden: {uyari["neden"]}
Başlangıç: {uyari["baslangic"]:%d.%m.%Y %H.%M}
Yer: {sayac.get("yer") or "yazılmamış"}
Tesis: {tesis}

Uyarıyı açmak için: {SITE}/#uyarilar

Bu e-postayı SU-NÖBET gönderdi. Almak istemiyorsan Hesabım sayfasından kapatabilirsin.
"""
    return konu, metin


def ayar_oku():
    return json.loads(AYAR_DOSYASI.read_text(encoding="utf-8")) if AYAR_DOSYASI.exists() else None


def gonder(ayar, kime, konu, metin):
    """kime: e-posta adresleri listesi. Gönderemezse hata verir, smtplib'in hataları da OSError türündendir."""
    posta = EmailMessage()
    posta["From"] = f"SU-NÖBET <{ayar['kullanici']}>"
    posta["To"] = ", ".join(kime)
    posta["Subject"] = konu
    posta.set_content(metin)
    guvenli = ayar["port"] == 465
    with (smtplib.SMTP_SSL if guvenli else smtplib.SMTP)(ayar["sunucu"], ayar["port"], timeout=20) as sunucu:
        if ayar.get("sifre"):
            if not guvenli:
                sunucu.starttls()
            sunucu.login(ayar["kullanici"], ayar["sifre"])
        sunucu.send_message(posta)
