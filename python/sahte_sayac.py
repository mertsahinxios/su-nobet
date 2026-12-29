"""Kablolu M-Bus sayacı gibi cevap veren program (Linux ve macOS).

Elimizde gerçek bir akıllı sayaç olmadığı için agent'ın kablodan okuma kısmı bununla denendi.
"""
import os
import pty
import select
import threading


def mesaj_yap(seri_no, endeks, adres=1):
    """Sayacın göndereceği mesajı hazırlar. endeks m3 cinsindendir."""
    bcd = lambda sayi: bytes.fromhex(f"{sayi:08d}")[::-1]
    govde = bytes([0x08, adres, 0x72]) + bcd(seri_no) + bytes([0xAE, 0x4C, 1, 7, 0, 0, 0, 0])
    govde += bytes([0x0C, 0x13]) + bcd(round(endeks * 1000))
    return bytes([0x68, len(govde), len(govde), 0x68]) + govde + bytes([sum(govde) & 0xFF, 0x16])


class SahteSayac:
    def __init__(self, seri_no, adres=1):
        self.seri_no, self.adres, self.endeks, self.bozuk = seri_no, adres, 0, False
        self.uc, diger = pty.openpty()
        self.port, self.calisiyor = os.ttyname(diger), True
        threading.Thread(target=self.dinle, daemon=True).start()

    def dinle(self):
        istek = bytes([0x10, 0x5B, self.adres, (0x5B + self.adres) & 0xFF, 0x16])
        gelen = b""
        while self.calisiyor:
            if not select.select([self.uc], [], [], 0.2)[0]:
                continue
            gelen += os.read(self.uc, 64)
            if gelen.endswith(istek):
                gelen = b""
                if not self.bozuk:
                    os.write(self.uc, mesaj_yap(self.seri_no, self.endeks, self.adres))
