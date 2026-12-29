"""Deneme için posta sunucusu. Gelen e-postayı kimseye iletmez, yalnızca ekrana yazar.

    python3 sahte_posta.py     eposta_ayar.json içine "sunucu": "localhost", "port": 2525 yazılır
"""
import socketserver
import threading
from email import message_from_bytes, policy


class SahtePosta:
    def __init__(self, port=0, yaz=False):
        self.gelenler = []
        posta_kutusu = self

        class Baglanti(socketserver.StreamRequestHandler):
            def handle(self):
                cevap = lambda yazi: self.wfile.write(yazi.encode() + b"\r\n")
                kime = []
                cevap("220 deneme sunucusu")
                while satir := self.rfile.readline().decode().strip():
                    komut = satir.upper()
                    if komut.startswith("RCPT TO:"):
                        kime.append(satir[8:].strip(" <>"))
                    if komut == "DATA":
                        cevap("354 yaz")
                        icerik = b""
                        while (parca := self.rfile.readline()) != b".\r\n":
                            icerik += parca[1:] if parca.startswith(b"..") else parca
                        posta = message_from_bytes(icerik, policy=policy.default)
                        posta_kutusu.gelenler.append({"kime": kime, "konu": posta["Subject"], "metin": posta.get_content()})
                        if yaz:
                            print(f"\nKime: {', '.join(kime)}\nKonu: {posta['Subject']}\n\n{posta.get_content()}", flush=True)
                    cevap("221 kapandı" if komut == "QUIT" else "250 tamam")

        socketserver.ThreadingTCPServer.allow_reuse_address = True
        self.sunucu = socketserver.ThreadingTCPServer(("localhost", port), Baglanti)
        self.port = self.sunucu.server_address[1]

    def baslat(self):
        threading.Thread(target=self.sunucu.serve_forever, daemon=True).start()
        return self

    def kapat(self):
        self.sunucu.shutdown()
        self.sunucu.server_close()


if __name__ == "__main__":
    s = SahtePosta(2525, yaz=True)
    print("Deneme posta sunucusu 2525 portunda çalışıyor.")
    s.sunucu.serve_forever()
