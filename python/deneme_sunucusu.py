"""Firebase yerine bilgisayarda çalışan küçük deneme sunucusu. Agent'ı denemek için yazıldı.

    python3 deneme_sunucusu.py                  uyarı e-postaları uydurma adreslere yazılır
    python3 deneme_sunucusu.py ben@ornek.com    uyarı e-postaları bu adrese yazılır
"""
import json
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

YERLER = {"Kütüphane": "Bodrum, tesisat odası", "Mühendislik binası": "Bodrum, asansörün arkası", "Spor salonu": "Zemin kat, duşların yanı",
          "Bahçe sulama": "Ana kapının solundaki vana kutusu", "Yemekhane": "Mutfak girişi", "Rektörlük": "Zemin kat, temizlik odası"}
YONETICI, TEKNISYEN = "mert@kampus.example", "serkan@kampus.example"
YONETICI_TEL, TEKNISYEN_TEL = "0500 000 10 01", "0500 000 10 02"
ORNEK_SAYACLAR = [{"kod": f"KMP-{i:02d}", "ad": ad, "yer": yer, "tip": "kampus", "baglanti": "dosya", "dosya": "ornek_veri.csv",
                   "haber": [YONETICI, TEKNISYEN], "telefon": [YONETICI_TEL, TEKNISYEN_TEL]} for i, (ad, yer) in enumerate(YERLER.items(), 1)]
BILDIRIM = {"eposta": True, "sms": True, "acil": 500, "gece_sessiz": True, "hatirlat": 2}


class DenemeSunucusu:
    def __init__(self, sayaclar=ORNEK_SAYACLAR, port=0):
        self.kodlar = {"K7Q2-M9XD": "KMP-A1"}        # kurulum kodu: agent adı
        self.anahtarlar = {}                          # anahtar: agent adı
        self.ayar = {"ayar_no": 1, "tesis": "Pilot Kampüs İstanbul", "sayaclar": sayaclar, "tatiller": [],
                     "bildirim": dict(BILDIRIM), "yoneticiler": [YONETICI], "yonetici_telefonlari": [YONETICI_TEL]}
        self.olcumler, self.uyarilar, self.tekrar = {}, [], 0
        self.acik = {}                                # sayaçların kapanmamış uyarısı
        sunucu = self

        class Istek(BaseHTTPRequestHandler):
            def do_POST(self):
                veri = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                anahtar = self.headers.get("Authorization", "").removeprefix("Bearer ")
                kod, cevap = sunucu.cevapla(self.path, veri, anahtar)
                self.send_response(kod)
                self.end_headers()
                self.wfile.write(json.dumps(cevap).encode())

            def log_message(self, *_):
                pass

        self.http = ThreadingHTTPServer(("localhost", port), Istek)
        self.adres = f"http://localhost:{self.http.server_port}"

    def cevapla(self, yol, veri, anahtar):
        if yol == "/kurulum":
            agent = self.kodlar.pop(veri["kod"], None)      # kod bir kez kullanılır
            if not agent:
                return 403, {"hata": "Kod yanlış ya da daha önce kullanılmış"}
            anahtar = f"anahtar-{len(self.anahtarlar) + 1}"
            self.anahtarlar[anahtar] = agent
            return 200, {"agent": agent, "anahtar": anahtar, **self.ayar}
        if self.anahtarlar.get(anahtar) != veri.get("agent"):
            return 401, {"hata": "Agent tanınmadı"}
        if yol == "/ayarlar":
            return 200, self.ayar
        for sayac, saat, endeks, litre in veri["olcumler"]:
            self.tekrar += (sayac, saat) in self.olcumler
            self.olcumler[sayac, saat] = (endeks, litre)    # aynı ölçüm iki kez gelirse üstüne yazılır
        for sayac, kural, _, gelis, _, acil in veri["uyarilar"]:
            if sayac not in self.acik or (acil and not self.acik[sayac]["acil"]):
                self.acik[sayac] = {"kural": kural, "gelis": gelis, "acil": acil, "bakildi": False}
        self.uyarilar += veri["uyarilar"]
        return 200, {"alinan": len(veri["olcumler"]), "ayar_no": self.ayar["ayar_no"], "acik": self.acik}

    def baslat(self):
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        return self

    def kapat(self):
        self.http.shutdown()
        self.http.server_close()


if __name__ == "__main__":
    s = DenemeSunucusu(port=8000)
    if len(sys.argv) > 1:
        s.ayar["yoneticiler"] = sys.argv[1:2]
        for sayac in s.ayar["sayaclar"]:
            sayac["haber"] = sys.argv[1:2]
    print(f"Deneme sunucusu {s.adres} adresinde çalışıyor. Kurulum kodu: K7Q2-M9XD")
    s.http.serve_forever()
