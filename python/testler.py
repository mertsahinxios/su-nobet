"""Rapordaki TV-01, 02, 03, 04, 10, 11 ve 14-20 testleri.

Çalıştırmak için: python3 testler.py     (yaklaşık bir dakika sürer, TV-17 için pip install pyserial)
"""
import json
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from statistics import median

import agent as agent_modulu
import eposta
import sms
from agent import Agent
from aktarim import dosya_oku
from deneme_sunucusu import ORNEK_SAYACLAR, TEKNISYEN, TEKNISYEN_TEL, YONETICI, YONETICI_TEL, DenemeSunucusu
from kurallar import SAAT, SINIRLAR, uyarilari_bul
from mesaj_oku import MesajHatasi, mesaj_oku
from ornek_veri import BASLANGIC, SENARYOLAR, baslangic, normal_veri, senaryo_verisi
from sahte_posta import SahtePosta
from sahte_sms import SahteSms


def bulunma_suresi(kod, tohum=101):
    """Senaryodaki kaçak kaç saatte bulundu? Bulunamadıysa None."""
    tip, _, _, _, _, sure, kurallar = SENARYOLAR[kod]
    bas = baslangic(kod)
    bitis = bas + timedelta(hours=sure + 24)
    for u in uyarilari_bul(senaryo_verisi(kod, tohum), SINIRLAR[tip]):
        if u["kural"] in kurallar and bas < u["gelis"] <= bitis:
            return (u["gelis"] - bas).total_seconds() / 3600
    return None


def ornek_sayaclar():
    """ornek_veri.csv içindeki 12 sayaç."""
    return [{"kod": f"{on}-{i:02d}", "tip": tip, "baglanti": "dosya", "dosya": "ornek_veri.csv"}
            for on, tip in (("KMP", "kampus"), ("OTL", "otel")) for i in range(1, 7)]


class KurallarVeDosya(unittest.TestCase):
    def test_TV01_gecerli_dosya(self):
        with open("ornek_olcum.csv", encoding="utf-8") as f:
            alinan, reddedilen = dosya_oku(f.read(), {"KMP-06"})
        self.assertEqual(len(alinan), 5)
        self.assertEqual(reddedilen, [])
        print("TV-01: 5 satır alındı")

    def test_TV02_hatali_satirlar(self):
        kayitli = {("KMP-06", datetime(2026, 12, 1, 10))}
        with open("hatali_olcum.csv", encoding="utf-8") as f:
            alinan, reddedilen = dosya_oku(f.read(), {"KMP-06"}, kayitli)
        self.assertEqual(len(alinan), 1)
        self.assertEqual(len(reddedilen), 6)
        print("TV-02: 1 satır alındı, 6 satır reddedildi")
        for satir, neden in reddedilen:
            print(f"   {satir}. satır: {neden}")

    def test_TV03_on_senaryo(self):
        bulunan = [kod for kod in SENARYOLAR if bulunma_suresi(kod) is not None]
        self.assertGreaterEqual(len(bulunan), 9)
        print(f"TV-03: 10 senaryodan {len(bulunan)} tanesi bulundu")

    def test_TV04_bulunma_suresi(self):
        sureler = [bulunma_suresi(kod) for kod in SENARYOLAR]
        self.assertLessEqual(median(sureler), 6)
        print(f"TV-04: ortanca {median(sureler):.0f} saat, en uzun {max(sureler):.0f} saat")

    def test_TV10_gereksiz_uyari(self):
        for tip in ("kampus", "otel"):
            toplam = sum(len(uyarilari_bul(normal_veri(tip, i), SINIRLAR[tip])) for i in range(101, 131))
            self.assertLessEqual(toplam / 30, 1)
            print(f"TV-10: {tip}, kaçak olmayan 30 sayaçta toplam {toplam} uyarı")

    def test_TV11_ucuncu_tesis_tipi(self):
        bas = datetime(2026, 12, 21, 12)
        olcum = {t: su + 80 if t >= bas else su for t, su in normal_veri("kampus", 7).items()}
        uyarilar = uyarilari_bul(olcum, SINIRLAR["spor"])
        self.assertEqual([u["kural"] for u in uyarilar], ["Gece sızıntısı"])
        print(f"TV-11: spor tesisinde uyarı geldi, {uyarilar[0]['gelis']:%d.%m.%Y %H.%M}")

    def test_TV19_tatil_gunu(self):
        """Çarşamba tatil. Bina boşken başlayan kaçak, tatil işaretliyse hafta sonuyla karşılaştırılır."""
        tatil = datetime(2026, 12, 23)
        for t, su in (olcum := normal_veri("kampus", 11)).items():
            if t.date() == tatil.date():
                olcum[t] = round(su * 0.18, 1)
        olcum = {t: su + 180 if t >= tatil.replace(hour=10) else su for t, su in olcum.items()}
        sure = [(min(u["gelis"] for u in uyarilari_bul(olcum, SINIRLAR["kampus"], tatiller) if u["gelis"] > tatil) - tatil.replace(hour=10)) / SAAT
                for tatiller in ((), (tatil.date(),))]
        self.assertLess(sure[1], sure[0])
        print(f"TV-19: tatil işaretlenmeden {sure[0]:.0f} saatte, işaretlenince {sure[1]:.0f} saatte bulundu")


class AgentTestleri(unittest.TestCase):
    def setUp(self):
        self.klasor = tempfile.TemporaryDirectory()
        agent_modulu.print = lambda *_: None          # testte her saat ekrana yazmasın

    def tearDown(self):
        del agent_modulu.print
        self.sunucu.kapat()
        self.agent.db.close()
        self.klasor.cleanup()

    def kur(self, sayaclar):
        self.sunucu = DenemeSunucusu(sayaclar).baslat()
        self.agent = Agent(self.klasor.name)
        self.assertTrue(self.agent.kur("K7Q2-M9XD", self.sunucu.adres))
        self.assertFalse(self.agent.kur("K7Q2-M9XD", self.sunucu.adres))      # aynı kod ikinci kez geçmez
        self.agent.db.close()
        self.agent = Agent(self.klasor.name)

    def calistir(self, bas, saat):
        for i in range(saat):
            self.agent.tur(bas + i * SAAT)

    def test_TV14_agent_28_gun(self):
        self.kur(ornek_sayaclar())
        self.calistir(BASLANGIC, 28 * 24 + 1)
        olcumler = {k: v for k, v in self.sunucu.olcumler.items() if v[1] is not None}
        dosyada = beklenen = 0
        for sayac in ornek_sayaclar():
            olcum = self.dosya(sayac["kod"])
            dosyada += len(olcum)
            beklenen_liste = {(u["kural"], u["gelis"].isoformat()) for u in uyarilari_bul(olcum, SINIRLAR[sayac["tip"]])}
            gelen = {(u[1], u[3]) for u in self.sunucu.uyarilar if u[0] == sayac["kod"]}
            self.assertEqual(gelen, beklenen_liste, sayac["kod"])
            beklenen += len(gelen)
        print(f"TV-14: dosyada {dosyada} ölçüm, sunucuda {len(olcumler)}. {beklenen} uyarının hepsi doğru saatte geldi")

    @staticmethod
    def dosya(kod):
        olcum = {}
        with open("ornek_veri.csv", encoding="utf-8") as f:
            next(f)
            for satir in f:
                k, zaman, litre = satir.split(";")
                if k == kod:
                    olcum[datetime.fromisoformat(zaman)] = float(litre)
        return olcum

    def test_TV15_internet_kesintisi(self):
        self.kur(ornek_sayaclar())
        self.calistir(BASLANGIC, 25)
        self.assertEqual(self.bekleyen(), 0)
        adres = self.agent.ayar["sunucu"]
        self.agent.ayar["sunucu"] = "http://localhost:9"          # internet gitti
        self.calistir(BASLANGIC + 25 * SAAT, 8)
        bekleyen = self.bekleyen()
        self.agent.ayar["sunucu"] = adres
        self.calistir(BASLANGIC + 33 * SAAT, 1)
        self.assertEqual((bekleyen, self.bekleyen()), (8 * 12, 0))
        self.assertEqual((len(self.sunucu.olcumler), self.sunucu.tekrar), (34 * 12, 0))
        print(f"TV-15: 8 saat internet yokken {bekleyen} ölçüm bekledi, sonra hepsi gitti. Kayıp ve tekrar yok")

    def bekleyen(self):
        return self.agent.db.execute("SELECT COUNT(*) FROM olcum WHERE gonderildi = 0").fetchone()[0]

    def test_TV17_kablolu_sayac(self):
        from sahte_sayac import SahteSayac
        sayac = SahteSayac(seri_no=20418837)
        self.kur([{"kod": "KMP-01", "tip": "kampus", "baglanti": "mbus", "port": sayac.port, "adres": 1, "parite": "N"}])
        endeks, bas = 4812.4, datetime(2026, 12, 1)
        akan = [12 * i for i in range(24)]            # her saat kaç litre aktığı
        for i in range(25):
            sayac.endeks = endeks + sum(akan[:i]) / 1000
            self.agent.tur(bas + i * SAAT)
        litreler = [litre for _, litre in sorted((s, v[1]) for (_, s), v in self.sunucu.olcumler.items() if v[1] is not None)]
        self.assertEqual(litreler, akan)
        sayac.bozuk = True                                        # kablo çıktı, sayaç artık cevap vermiyor
        self.calistir(bas + 25 * SAAT, 3)
        self.assertEqual([u[1] for u in self.sunucu.uyarilar], ["Veri kesintisi"])
        sayac.calisiyor = False
        print("TV-17: sahte sayaç kablodan 25 kez okundu, 24 saatin hepsi doğru. Kablo çıkınca 3 saat sonra uyarı geldi")

    def test_TV18_sayaca_ozel_alarm(self):
        sayaclar = [s for s in ornek_sayaclar() if s["kod"] in ("KMP-01", "KMP-02")]
        self.kur(sayaclar)
        gun = baslangic("S01").replace(hour=0) - timedelta(days=21)
        self.calistir(gun, 20 * 24)
        self.sunucu.ayar = {"ayar_no": 2, "tatiller": [],                    # web'de KMP-01'in iki kuralı kapatıldı
                            "sayaclar": [{**sayaclar[0], "sinir": {"gece": 0, "kesintisiz": 0}}, sayaclar[1]]}
        self.calistir(gun + timedelta(days=20), 8 * 24 + 1)
        gelen = {u[0] for u in self.sunucu.uyarilar}
        self.assertEqual(gelen, {"KMP-02"})
        print("TV-18: KMP-01'in alarmı kapatılınca uyarı gelmedi, KMP-02 eskisi gibi uyarı verdi")

    def test_TV18_susturma(self):
        """Yemekhanenin sayacı 21 Aralık 08.00'de duruyor, uyarı normalde 19.00'da gelir. Sayaç gece yarısına kadar susturuldu."""
        self.kur([{**ORNEK_SAYACLAR[4], "sustur": "2026-12-22T00:00:00"}])
        self.calistir(BASLANGIC, 22 * 24)
        self.assertEqual(self.sunucu.uyarilar, [])
        self.calistir(datetime(2026, 12, 22), 5)
        self.assertEqual([(u[1], u[3]) for u in self.sunucu.uyarilar], [("Sayaç durması", "2026-12-21T19:00:00")])
        print("TV-18: susturulan sayaç uyarı vermedi, süre bitince sorun sürdüğü için bir kez haber verdi")

    def test_TV20_eposta(self):
        """22 Aralık 06.00'da iki uyarı birden gelir: mühendislik binasındaki acil, kütüphanedeki değil."""
        posta = SahtePosta().baslat()
        ayar = {"sunucu": "localhost", "port": posta.port, "kullanici": "su-nobet@ornek.example", "sifre": ""}
        eski, eposta.ayar_oku = eposta.ayar_oku, lambda: ayar
        self.addCleanup(lambda: (setattr(eposta, "ayar_oku", eski), posta.kapat()))
        self.kur(ORNEK_SAYACLAR[:4])
        ikisi = [YONETICI, TEKNISYEN]

        def git(gun, saat):
            """O saate kadar ilerler, giden e-postaları verir."""
            posta.gelenler.clear()
            while self.zaman <= datetime(2026, 12, gun, saat):
                self.agent.tur(self.zaman)
                self.zaman += SAAT
            return [(p["konu"], p["kime"]) for p in posta.gelenler]

        self.zaman = BASLANGIC
        self.assertEqual(git(22, 5), [])
        self.assertEqual(git(22, 6), [("Acil, Mühendislik binası: Birden çok su akmaya başladı", ikisi)])
        self.assertIn("Bir saatte 900 L aktı", posta.gelenler[0]["metin"])
        self.sunucu.acik["KMP-02"]["bakildi"] = True                           # biri işi üstüne aldı, hatırlatma gerekmez
        self.assertEqual(git(22, 7), [("Kütüphane: Su hiç kesilmiyor", ikisi)])          # acil değil, sabahı bekledi
        self.assertEqual(git(22, 8), [])
        self.assertEqual(git(22, 9), [("Hatırlatma, Kütüphane: Su hiç kesilmiyor", [YONETICI])])

        bildirim = self.sunucu.ayar["bildirim"]
        self.sunucu.ayar = {**self.sunucu.ayar, "ayar_no": 2, "bildirim": {**bildirim, "eposta": False}}
        self.assertEqual(git(24, 12), [])                                      # bahçede uyarı var ama e-posta kapalı
        self.assertIn("KMP-04", self.sunucu.acik)
        self.sunucu.acik["KMP-04"]["bakildi"] = True
        self.sunucu.ayar = {**self.sunucu.ayar, "ayar_no": 3, "bildirim": bildirim}
        self.assertEqual(git(26, 12), [])                                      # kütüphanenin uyarısı açık, ikincisi postalanmaz

        dogru, ayar["port"] = ayar["port"], 9                                  # posta sunucusuna ulaşılamıyor
        self.assertEqual(git(26, 13), [])
        self.sunucu.acik["KMP-03"]["bakildi"] = True
        self.assertEqual(git(26, 15), [])
        ayar["port"] = dogru
        self.assertEqual(git(26, 16), [("Spor salonu: Birden çok su akmaya başladı", ikisi)])
        self.assertEqual(git(27, 23), [])
        print("TV-20: acil uyarı hemen, diğeri sabah 07.00'de gitti, hatırlatma 2 saat sonra geldi. Bağlantı yokken bekledi, bir kez gitti")

    def test_TV20_sms(self):
        """Aynı iki uyarı: SMS yalnızca acil olanda gider. Servis kapalıyken bekler, açılınca bir kez gider."""
        servis = SahteSms().baslat()
        ayar = {"adres": "http://localhost:9", "baslik": "SU-NOBET", "anahtar": ""}
        eski, sms.ayar_oku = sms.ayar_oku, lambda: ayar
        self.addCleanup(lambda: (setattr(sms, "ayar_oku", eski), servis.kapat()))
        self.kur(ORNEK_SAYACLAR[:4])
        self.calistir(BASLANGIC, 22 * 24 + 7)                                  # 22 Aralık 06.00, servise ulaşılamıyor
        self.assertEqual(servis.gelenler, [])
        ayar["adres"] = servis.adres
        self.calistir(datetime(2026, 12, 22, 7), 5)
        self.assertEqual([s["numaralar"] for s in servis.gelenler], [[YONETICI_TEL, TEKNISYEN_TEL], [YONETICI_TEL]])
        ilk, hatirlatma = (s["mesaj"] for s in servis.gelenler)
        self.assertEqual(ilk, "SU-NOBET acil. Muhendislik binasi: Birden cok su akmaya basladi. Yer: Bodrum, asansorun arkasi. su-nobet.web.app")
        self.assertTrue(hatirlatma.startswith("SU-NOBET hatirlatma. Muhendislik") and max(len(ilk), len(hatirlatma)) <= 160)
        print("TV-20: SMS yalnızca acil uyarıda gitti. Servis kapalıyken bekledi, açılınca bir kez gitti")


class SayacMesajlari(unittest.TestCase):
    def test_TV16_ornek_mesajlar(self):
        ornekler = json.loads(Path("ornek_mesajlar.json").read_text(encoding="utf-8"))
        for o in ornekler:
            self.assertEqual(mesaj_oku(o["mesaj"])["endeks"], o["endeks"], o["model"])
        janz = ornekler[3]["mesaj"]
        bozuklar = {"yarım mesaj": janz[:40], "bozulmuş bayt": ornekler[4]["mesaj"][:60] + "FF" + ornekler[4]["mesaj"][62:],
                    "şifreli mesaj": janz.replace("2F2F0413", "9A3C71E0")}
        for ad, mesaj in bozuklar.items():
            with self.assertRaises(MesajHatasi, msg=ad):
                mesaj_oku(mesaj)
        print(f"TV-16: {len(ornekler)} modelin örnek mesajı doğru okundu, {len(bozuklar)} bozuk mesaj reddedildi")


if __name__ == "__main__":
    unittest.main()
