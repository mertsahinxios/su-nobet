"""SU-NÖBET agent'ı: sayaçları saat başı okur, kurallara bakar, ölçümleri sunucuya, uyarıları e-posta ve SMS ile gönderir.

Sayacın içine kurulmaz. Sayacın yanındaki küçük bir bilgisayarda (örneğin Raspberry Pi) çalışır,
sayaca M-Bus kablosuyla bağlanır. Sayacın kendi yazılımına dokunmaz, yalnızca endeksi sorar.

    python3 agent.py --kur K7Q2-M9XD     web uygulamasındaki kurulum koduyla eşleşir
    python3 agent.py --oku               bütün sayaçları bir kez okuyup ekrana yazar
    python3 agent.py --durum             bekleyen ölçüm var mı, en son ne zaman gönderildi
    python3 agent.py --eposta ADRES      bu adrese bir deneme e-postası gönderir
    python3 agent.py --sms NUMARA        bu numaraya bir deneme SMS'i gönderir
    python3 agent.py                     çalışmaya başlar, her saat başı okur
    python3 agent.py --hizli             deneme için: hazır dosyadaki bütün saatleri beklemeden oynatır
"""
import argparse
import csv
import json
import smtplib
import sqlite3
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path

import eposta
import sms
from kurallar import SINIRLAR, Gecmis, uyarilari_bul
from mesaj_oku import mesaj_oku

SURUM = "1.0"
SAAT = timedelta(hours=1)
SAKLANAN_GUN = 60          # gönderilen ölçümler bu kadar gün sonra silinir, kurallar en çok bu kadar geriye bakar


# ---------- Sayaçtan endeks alma ----------

def kablodan_oku(sayac, zaman):
    """Kablolu M-Bus: sayaca "ölçümünü gönder" isteği yollar, gelen mesajı çözer."""
    import serial            # pip install pyserial
    adres = sayac["adres"]
    with serial.Serial(sayac["port"], 2400, parity=sayac.get("parite", "E"), timeout=2) as hat:
        hat.write(bytes([0x10, 0x5B, adres, (0x5B + adres) & 0xFF, 0x16]))
        bas = hat.read(4)
        if len(bas) < 4:
            raise OSError("sayaç cevap vermedi")
        cevap = bas + hat.read(bas[1] + 2)
    return mesaj_oku(cevap)["endeks"]


DOSYALAR = {}


def dosya_ac(yol):
    """Ölçüm dosyasındaki litreleri sayacın göstereceği endekse çevirir."""
    if yol not in DOSYALAR:
        DOSYALAR[yol], toplam = {}, {}
        with open(yol, encoding="utf-8") as f:
            for satir in csv.DictReader(f, delimiter=";"):
                kod, bas = satir["sayac_kodu"], datetime.fromisoformat(satir["zaman"])
                if kod not in toplam:
                    toplam[kod], DOSYALAR[yol][kod] = 0, {bas: 0}
                toplam[kod] += float(satir["litre"]) / 1000
                DOSYALAR[yol][kod][bas + SAAT] = toplam[kod]
    return DOSYALAR[yol]


def dosyadan_oku(sayac, zaman):
    """Deneme için: hazır ölçüm dosyasını gerçek bir sayaçmış gibi okur."""
    endeks = dosya_ac(sayac["dosya"])[sayac["kod"]].get(zaman)
    if endeks is None:
        raise OSError("sayaç cevap vermedi")
    return endeks


OKUYUCULAR = {"mbus": kablodan_oku, "dosya": dosyadan_oku}


# ---------- Agent ----------

class Agent:
    def __init__(self, klasor="."):
        self.ayar_dosyasi = Path(klasor) / "agent_ayar.json"
        self.ayar = json.loads(self.ayar_dosyasi.read_text(encoding="utf-8")) if self.ayar_dosyasi.exists() else {}
        self.db = sqlite3.connect(Path(klasor) / "agent.db")
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS olcum (sayac TEXT, saat TEXT, endeks REAL, litre REAL, gonderildi INTEGER DEFAULT 0,
                                              PRIMARY KEY (sayac, saat));
            CREATE TABLE IF NOT EXISTS uyari (sayac TEXT, kural TEXT, baslangic TEXT, gelis TEXT, neden TEXT,
                                              gonderildi INTEGER DEFAULT 0, acil INTEGER, posta TEXT, hatirlatildi INTEGER DEFAULT 0,
                                              PRIMARY KEY (sayac, kural, gelis));
            CREATE TABLE IF NOT EXISTS posta (no INTEGER PRIMARY KEY, tur TEXT, kime TEXT, konu TEXT, metin TEXT, zamani TEXT);
            CREATE TABLE IF NOT EXISTS bilgi (ad TEXT PRIMARY KEY, deger TEXT);""")
        self.gecmisler = {}
        self.acik = {}                 # sayaçların kapanmamış uyarısı, her gönderimde sunucudan yenilenir

    def ayar_yaz(self):
        self.ayar_dosyasi.write_text(json.dumps(self.ayar, ensure_ascii=False, indent=2), encoding="utf-8")

    # --- sunucuyla konuşma ---

    def istek(self, yol, veri):
        """Sunucuya JSON yollar. İnternet yoksa ya da sunucu kapalıysa None döner."""
        baslik = {"Content-Type": "application/json", "Authorization": "Bearer " + self.ayar.get("anahtar", "")}
        paket = urllib.request.Request(self.ayar["sunucu"] + yol, json.dumps(veri).encode(), baslik)
        try:
            with urllib.request.urlopen(paket, timeout=10) as cevap:
                return json.load(cevap)
        except urllib.error.HTTPError as h:
            print("Sunucu kabul etmedi:", json.load(h)["hata"])
        except OSError:
            pass
        return None

    def kur(self, kod, sunucu):
        """Kurulum kodu bir kez kullanılır, karşılığında agent'ın kendi anahtarı gelir."""
        self.ayar = {"sunucu": sunucu}
        cevap = self.istek("/kurulum", {"kod": kod, "surum": SURUM})
        if not cevap:
            return False
        self.ayar.update(cevap)
        self.ayar_yaz()
        return True

    def gonder(self):
        """Bekleyen ölçüm ve uyarıları yollar. Gitmeyenler sırada bekler, bir sonraki turda yeniden denenir."""
        while True:
            olcumler = self.db.execute("SELECT sayac, saat, endeks, litre FROM olcum WHERE gonderildi = 0 ORDER BY saat LIMIT 500").fetchall()
            uyarilar = self.db.execute("SELECT sayac, kural, baslangic, gelis, neden, acil FROM uyari WHERE gonderildi = 0 ORDER BY gelis").fetchall()
            cevap = self.istek("/veri", {"agent": self.ayar["agent"], "olcumler": olcumler, "uyarilar": uyarilar})
            if cevap is None:
                return False
            self.db.executemany("UPDATE olcum SET gonderildi = 1 WHERE sayac = ? AND saat = ?", [o[:2] for o in olcumler])
            self.db.executemany("UPDATE uyari SET gonderildi = 1 WHERE sayac = ? AND kural = ? AND gelis = ?", [(u[0], u[1], u[3]) for u in uyarilar])
            self.db.execute("REPLACE INTO bilgi VALUES ('son_gonderim', ?)", [datetime.now().isoformat(timespec="minutes")])
            self.db.commit()
            self.acik = cevap["acik"]
            if cevap["ayar_no"] != self.ayar.get("ayar_no"):      # web'de bir şey değişmiş, yenisini al
                yeni = self.istek("/ayarlar", {"agent": self.ayar["agent"]})
                if yeni:
                    self.ayar.update(yeni)
                    self.ayar_yaz()
            if len(olcumler) < 500:
                return True

    # --- ölçüm ve kurallar ---

    def olcum_yaz(self, kod, zaman, endeks):
        """Saatlik su, iki endeksin farkıdır. Arada okunamayan saat varsa fark saatlere bölünmez, litre boş kalır."""
        onceki = self.db.execute("SELECT saat, endeks FROM olcum WHERE sayac = ? ORDER BY saat DESC LIMIT 1", [kod]).fetchone()
        saat, litre = zaman - SAAT, None           # 09.00'daki okuma 08.00-09.00 arasında akan suyu verir
        if onceki and datetime.fromisoformat(onceki[0]) == saat - SAAT:
            litre = round((endeks - onceki[1]) * 1000, 1)
            if litre < 0:                          # sayaç değişmiş ya da sıfırlanmış
                litre = None
        self.db.execute("INSERT OR IGNORE INTO olcum (sayac, saat, endeks, litre) VALUES (?, ?, ?, ?)", [kod, saat.isoformat(), endeks, litre])

    def kurallara_bak(self, sayac, zaman):
        """Eldeki ölçümlerle kuralları çalıştırır, bu saatte yeni gelen uyarıları kaydeder."""
        kod, bas = sayac["kod"], zaman - timedelta(days=SAKLANAN_GUN)
        if kod not in self.gecmisler:
            self.gecmisler[kod] = Gecmis({}, [datetime.fromisoformat(g).date() for g in self.ayar.get("tatiller", [])])
        gecmis = self.gecmisler[kod]
        for saat, litre in self.db.execute("SELECT saat, litre FROM olcum WHERE sayac = ? AND saat >= ? AND litre IS NOT NULL",
                                           [kod, (max(gecmis.olcum) if gecmis.olcum else bas).isoformat()]):
            gecmis.olcum[datetime.fromisoformat(saat)] = litre
        pencere = {t: su for t, su in gecmis.olcum.items() if t >= bas}
        if not pencere:
            return []
        sinir = {**SINIRLAR[sayac.get("tip", "kampus")], **sayac.get("sinir", {})}
        sustur = sayac.get("sustur") or ""         # bakım için susturulduysa bu saate kadar uyarı verilmez
        if zaman.isoformat() < sustur:
            return []
        hepsi = uyarilari_bul(pencere, sinir, gecmis=gecmis, son=zaman - SAAT)
        # susturma bittiğinde hâlâ süren bir kaçak varsa o da haber verilir
        yeni = [u for u in hepsi if u["gelis"] == zaman or (zaman.isoformat() == sustur and u["bitis"] is None)]
        for u in yeni:
            kayit = self.db.execute("INSERT OR IGNORE INTO uyari (sayac, kural, baslangic, gelis, neden) VALUES (?, ?, ?, ?, ?)",
                                    [kod, u["kural"], u["baslangic"].isoformat(), u["gelis"].isoformat(), u["neden"]])
            if kayit.rowcount:                     # agent yeniden başlayınca aynı uyarı ikinci kez postalanmasın
                self.postaya_koy(sayac, u, zaman, gecmis)
        return yeni

    # --- e-posta ve SMS ---

    def postaya_koy(self, sayac, u, zaman, gecmis):
        """Yeni uyarının e-postasını, acilse SMS'ini de sıraya koyar. Aynı sayaçta açık uyarı varsa yalnızca acil olan yenisi postalanır."""
        bildirim = self.ayar.get("bildirim", {})
        saatler = [t for t in gecmis.olcum if u["baslangic"] <= t < u["gelis"]]
        fazla = sum(gecmis.olcum[t] - (gecmis.normal(t) or 0) for t in saatler) / max(1, len(saatler))
        acil = fazla >= bildirim.get("acil", 500)
        acik = self.acik.get(sayac["kod"])
        if acik and (acik["acil"] or not acil):
            return
        posta = self.haber_saati(zaman, acil)
        self.acik[sayac["kod"]] = {"kural": u["kural"], "gelis": u["gelis"].isoformat(), "acil": acil, "bakildi": False}
        self.db.execute("UPDATE uyari SET acil = ?, posta = ? WHERE sayac = ? AND kural = ? AND gelis = ?",
                        [acil, posta.isoformat(), sayac["kod"], u["kural"], u["gelis"].isoformat()])
        if bildirim.get("eposta") and sayac.get("haber"):
            self.posta_ekle("eposta", sayac["haber"], *eposta.uyari_yazisi(self.ayar["tesis"], sayac, u, acil), posta)
        if acil and bildirim.get("sms") and sayac.get("telefon"):
            self.posta_ekle("sms", sayac["telefon"], "", sms.uyari_yazisi(sayac, u), posta)

    def haber_saati(self, zaman, acil):
        """Gece 22.00 ile 07.00 arasında yalnızca acil olanlar gider, diğerleri sabahı bekler."""
        if acil or not self.ayar.get("bildirim", {}).get("gece_sessiz") or 7 <= zaman.hour < 22:
            return zaman
        return zaman.replace(hour=7) + timedelta(days=zaman.hour >= 22)

    def posta_ekle(self, tur, kime, konu, metin, zamani):
        self.db.execute("INSERT INTO posta (tur, kime, konu, metin, zamani) VALUES (?, ?, ?, ?, ?)", [tur, json.dumps(kime), konu, metin, zamani.isoformat()])

    def hatirlat(self, zaman):
        """İlk haberden sonra belirlenen süre boyunca kimse bakmadıysa yöneticiye bir kez daha yazar."""
        bildirim = self.ayar.get("bildirim", {})
        if not (bildirim.get("eposta") or bildirim.get("sms")):
            return
        son = (zaman - timedelta(hours=bildirim["hatirlat"])).isoformat()
        for sayac in self.ayar["sayaclar"]:
            acik = self.acik.get(sayac["kod"])
            if not acik or acik["bakildi"]:
                continue
            anahtar = [sayac["kod"], acik["kural"], acik["gelis"]]
            u = self.db.execute("SELECT baslangic, neden, acil FROM uyari WHERE sayac = ? AND kural = ? AND gelis = ? AND posta <= ? AND hatirlatildi = 0",
                                [*anahtar, son]).fetchone()
            if u:
                uyari = {"kural": acik["kural"], "baslangic": datetime.fromisoformat(u[0]), "neden": u[1]}
                posta = self.haber_saati(zaman, u[2])
                if bildirim.get("eposta"):
                    self.posta_ekle("eposta", self.ayar["yoneticiler"], *eposta.uyari_yazisi(self.ayar["tesis"], sayac, uyari, hatirlatma=True), posta)
                if u[2] and bildirim.get("sms") and self.ayar.get("yonetici_telefonlari"):
                    self.posta_ekle("sms", self.ayar["yonetici_telefonlari"], "", sms.uyari_yazisi(sayac, uyari, hatirlatma=True), posta)
                self.db.execute("UPDATE uyari SET hatirlatildi = 1 WHERE sayac = ? AND kural = ? AND gelis = ?", anahtar)

    def posta_yolla(self, zaman):
        """Sıradaki e-postaları ve SMS'leri gönderir. Gidemeyen sırada bekler, bir günden eski kalan artık gönderilmez."""
        self.db.execute("DELETE FROM posta WHERE zamani < ?", [(zaman - timedelta(days=1)).isoformat()])
        self.sirayi_gonder("eposta", "E-posta", eposta.ayar_oku, zaman)
        self.sirayi_gonder("sms", "SMS", sms.ayar_oku, zaman)
        self.db.commit()

    def sirayi_gonder(self, tur, ad, ayar_oku, zaman):
        bekleyen = self.db.execute("SELECT no, kime, konu, metin FROM posta WHERE tur = ? AND zamani <= ? ORDER BY no", [tur, zaman.isoformat()]).fetchall()
        ayar = ayar_oku() if bekleyen else None
        if bekleyen and not ayar:
            print(f"{ad} gönderilemedi: {tur}_ayar.json dosyası yok.")
        for no, kime, konu, metin in bekleyen if ayar else []:
            try:
                if tur == "sms":
                    sms.gonder(ayar, json.loads(kime), metin)
                else:
                    eposta.gonder(ayar, json.loads(kime), konu, metin)
                print(f"{zaman:%d.%m %H.%M}  {ad} gitti: {konu or metin}")
            except smtplib.SMTPRecipientsRefused:
                print("E-posta adresi kabul edilmedi:", ", ".join(json.loads(kime)))
            except OSError as h:
                print(f"{ad} gönderilemedi, bir sonraki saat yeniden denenecek:", h)
                break
            self.db.execute("DELETE FROM posta WHERE no = ?", [no])

    def tur(self, zaman):
        """Bir saat başında yapılan bütün iş."""
        for sayac in self.ayar["sayaclar"]:
            try:
                self.olcum_yaz(sayac["kod"], zaman, OKUYUCULAR[sayac["baglanti"]](sayac, zaman))
            except (OSError, ValueError) as h:
                print(f"{zaman:%d.%m %H.%M}  {sayac['kod']} okunamadı: {h}")
            for u in self.kurallara_bak(sayac, zaman):
                print(f"{zaman:%d.%m %H.%M}  {sayac['kod']}  UYARI  {u['kural']}: {u['neden']}")
        self.db.commit()
        gitti = self.gonder()
        self.hatirlat(zaman)
        self.posta_yolla(zaman)
        return gitti

    def temizle(self):
        sinir = (datetime.now() - timedelta(days=SAKLANAN_GUN)).isoformat()
        self.db.execute("DELETE FROM olcum WHERE gonderildi = 1 AND saat < ?", [sinir])
        self.db.commit()

    def durum(self):
        bekleyen = self.db.execute("SELECT COUNT(*) FROM olcum WHERE gonderildi = 0").fetchone()[0]
        son = self.db.execute("SELECT deger FROM bilgi WHERE ad = 'son_gonderim'").fetchone()
        print(f"Agent {self.ayar.get('agent', 'kurulmamış')}, sürüm {SURUM}")
        print(f"Bekleyen ölçüm: {bekleyen}, bekleyen e-posta ve SMS: {self.db.execute('SELECT COUNT(*) FROM posta').fetchone()[0]}")
        print(f"Son gönderim: {datetime.fromisoformat(son[0]):%d.%m %H.%M}" if son else "Son gönderim: hiç")
        for sayac in self.ayar.get("sayaclar", []):
            o = self.db.execute("SELECT saat, endeks FROM olcum WHERE sayac = ? ORDER BY saat DESC LIMIT 1", [sayac["kod"]]).fetchone()
            print(f"  {sayac['kod']}: " + (f"son okuma {datetime.fromisoformat(o[0]) + SAAT:%d.%m %H.%M}, endeks {o[1]:.3f} m3" if o else "henüz okunmadı"))


def main():
    p = argparse.ArgumentParser(description="SU-NÖBET agent'ı")
    p.add_argument("--kur", metavar="KOD", help="web uygulamasındaki kurulum kodu")
    p.add_argument("--sunucu", default="http://localhost:8000", help="sunucunun adresi")
    p.add_argument("--oku", action="store_true", help="sayaçları bir kez okur, kaydetmez")
    p.add_argument("--durum", action="store_true", help="agent'ın durumunu yazar")
    p.add_argument("--eposta", metavar="ADRES", help="bu adrese deneme e-postası gönderir")
    p.add_argument("--sms", metavar="NUMARA", help="bu numaraya deneme SMS'i gönderir")
    p.add_argument("--hizli", action="store_true", help="hazır dosyadaki saatleri beklemeden oynatır")
    s = p.parse_args()
    agent = Agent()

    if s.kur:
        print("Kurulum tamam." if agent.kur(s.kur, s.sunucu) else "Kurulum olmadı. Kodu ve internet bağlantısını kontrol et.")
    elif s.eposta:
        try:
            eposta.gonder(eposta.ayar_oku() or {}, [s.eposta], "SU-NÖBET deneme e-postası", "Bu e-posta geldiyse uyarılar da gelir.\n")
            print("Deneme e-postası gönderildi:", s.eposta)
        except KeyError:
            print("Önce eposta_ayar.json dosyasını hazırla.")
        except OSError as h:
            print("E-posta gönderilemedi:", h)
    elif s.sms:
        try:
            sms.gonder(sms.ayar_oku() or {}, [s.sms], "SU-NOBET deneme mesaji. Bu mesaj geldiyse acil uyarilar da gelir.")
            print("Deneme SMS'i gönderildi:", s.sms)
        except KeyError:
            print("Önce sms_ayar.json dosyasını hazırla.")
        except OSError as h:
            print("SMS gönderilemedi:", h)
    elif s.durum:
        agent.durum()
    elif not agent.ayar:
        print("Agent henüz kurulmamış. Önce: python3 agent.py --kur KOD")
    elif s.oku:
        for sayac in agent.ayar["sayaclar"]:
            try:
                print(f"{sayac['kod']}: endeks {OKUYUCULAR[sayac['baglanti']](sayac, datetime.now().replace(minute=0, second=0, microsecond=0)):.3f} m3")
            except (OSError, ValueError) as h:
                print(f"{sayac['kod']}: okunamadı, {h}")
    elif s.hizli:
        sayac = agent.ayar["sayaclar"][0]
        zaman = min(dosya_ac(sayac["dosya"])[sayac["kod"]])
        while zaman <= max(dosya_ac(sayac["dosya"])[sayac["kod"]]):
            agent.tur(zaman)
            zaman += SAAT
        agent.durum()
    else:
        print(f"Agent {agent.ayar['agent']} çalışıyor, {len(agent.ayar['sayaclar'])} sayaç okunacak.")
        while True:
            zaman = datetime.now().replace(minute=0, second=0, microsecond=0) + SAAT
            time.sleep((zaman - datetime.now()).total_seconds() + 5)
            agent.tur(zaman)
            agent.temizle()


if __name__ == "__main__":
    main()
