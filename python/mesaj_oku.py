"""M-Bus sayaç mesajını çözer (EN 13757-3).

Sayaç kabloyla da okunsa radyoyla da okunsa mesajın içindeki ölçüm kısmı aynı biçimdedir.
Buradan yalnızca toplam endeks (m3), seri numarası ve pil durumu alınır.
Şifreli radyo mesajları çözülmez, onlar için üreticinin verdiği anahtar gerekir.
"""


class MesajHatasi(ValueError):
    pass


def uretici_kodu(iki_bayt):
    """Üç harfli üretici kodu, örneğin KAM ya da AXI."""
    sayi = int.from_bytes(iki_bayt, "little")
    return "".join(chr(((sayi >> kayma) & 31) + 64) for kayma in (10, 5, 0))


def ters_hex(baytlar):
    return baytlar[::-1].hex()


def mesaj_oku(mesaj):
    """mesaj: bytes ya da hex yazı. Sonuç: uretici, seri_no, endeks (m3), pil_zayif, ariza"""
    if isinstance(mesaj, str):
        mesaj = bytes.fromhex(mesaj.replace(" ", ""))
    if len(mesaj) < 12:
        raise MesajHatasi("Mesaj eksik")

    if mesaj[0] == 0x68:                                    # kablolu: 68 L L 68 ... toplam 16
        boy = mesaj[1]
        govde = mesaj[4:4 + boy]
        if mesaj[2] != boy or len(mesaj) < boy + 6 or mesaj[5 + boy] != 0x16:
            raise MesajHatasi("Mesaj eksik")
        if sum(govde) & 0xFF != mesaj[4 + boy]:
            raise MesajHatasi("Kontrol toplamı tutmuyor")
        ci, veri, sonuc = govde[2], govde[3:], {}
    else:                                                   # kablosuz: L C üretici seri_no sürüm tür
        if len(mesaj) != mesaj[0] + 1:
            raise MesajHatasi("Mesaj eksik")
        sonuc = {"uretici": uretici_kodu(mesaj[2:4]), "seri_no": ters_hex(mesaj[4:8])}
        ci, veri = mesaj[10], mesaj[11:]

    # Ölçümlerden önce gelen başlıklar atlanır
    durum = 0
    while True:
        if ci == 0x8C:
            ci, veri = veri[2], veri[3:]
        elif ci == 0x8D:
            ci, veri = veri[8], veri[9:]
        elif ci == 0x90:
            ci, veri = veri[1 + veri[0]], veri[2 + veri[0]:]
        elif ci == 0x72:                                    # uzun başlık, seri no burada da yazar
            sonuc.update(seri_no=ters_hex(veri[:4]), uretici=uretici_kodu(veri[4:6]))
            durum, sifre, veri = veri[9], veri[11] & 31, veri[12:]
            break
        elif ci == 0x7A:
            durum, sifre, veri = veri[1], veri[3] & 31, veri[4:]
            break
        elif ci == 0x78:
            sifre = 0
            break
        else:
            raise MesajHatasi(f"Bilinmeyen mesaj türü {ci:02X}")
    if sifre == 7:                                          # bu türde başlık bir bayt uzun
        veri = veri[1:]
    if sifre and veri[:2] != b"\x2f\x2f":
        raise MesajHatasi("Mesaj şifreli, sayacın anahtarı gerekiyor")

    sonuc.update(endeks=endeksi_bul(veri), pil_zayif=bool(durum & 0x04), ariza=bool(durum & 0x08))
    return sonuc


BOY = {0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 4, 6: 6, 7: 8, 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 14: 6}


def endeksi_bul(veri):
    """Ölçümleri sırayla gezer, şu anki toplam hacmi bulunca durur."""
    i = 0
    while i < len(veri):
        dif = veri[i]
        i += 1
        if dif == 0x2F:                                     # boşluk doldurma
            continue
        if dif in (0x0F, 0x1F):                             # buradan sonrası üreticiye özel
            break
        simdiki = dif & 0x70 == 0                           # eski ay ya da en yüksek değer değil
        ek = dif
        while ek & 0x80:
            ek, i = veri[i], i + 1
            simdiki = simdiki and ek & 0x7F == 0
        vif = veri[i]
        i += 1
        if vif & 0x7F == 0x7C:                              # birimi yazıyla verilmiş, yazı atlanır
            i += 1 + veri[i]
        ek, ekli = vif, False
        while ek & 0x80:
            ek, i, ekli = veri[i], i + 1, True
        tur = dif & 0x0F
        if tur == 13:                                       # uzunluğu ilk baytta yazan yazı
            boy, i = veri[i], i + 1
        else:
            boy = BOY[tur]
        deger = veri[i:i + boy]
        i += boy
        if simdiki and not ekli and 0x10 <= vif <= 0x17:    # hacim: 10^(n-6) m3
            sayi = int(ters_hex(deger)) if tur >= 9 else int.from_bytes(deger, "little")
            return round(sayi * 10 ** ((vif & 7) - 6), 6)
    raise MesajHatasi("Mesajda toplam hacim yok")
