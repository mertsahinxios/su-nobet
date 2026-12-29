"""Deneme için SMS servisi. Gelen mesajı kimseye iletmez, yalnızca ekrana yazar.

    python3 sahte_sms.py     sms_ayar.json içine "adres": "http://localhost:2526" yazılır
"""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class SahteSms:
    def __init__(self, port=0, yaz=False):
        self.gelenler = []
        gelenler = self.gelenler

        class Istek(BaseHTTPRequestHandler):
            def do_POST(self):
                sms = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                gelenler.append(sms)
                if yaz:
                    print(f"\nKime: {', '.join(sms['numaralar'])}\n{sms['mesaj']}", flush=True)
                self.send_response(200)
                self.end_headers()

            def log_message(self, *_):
                pass

        self.sunucu = ThreadingHTTPServer(("localhost", port), Istek)
        self.adres = f"http://localhost:{self.sunucu.server_port}"

    def baslat(self):
        threading.Thread(target=self.sunucu.serve_forever, daemon=True).start()
        return self

    def kapat(self):
        self.sunucu.shutdown()
        self.sunucu.server_close()


if __name__ == "__main__":
    s = SahteSms(2526, yaz=True)
    print("Deneme SMS servisi 2526 portunda çalışıyor.")
    s.sunucu.serve_forever()
