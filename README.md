# SU-NÖBET

Su Tüketimi Kaçak Bildirim Sistemi. Yazılım Geliştirme Gereksinimleri ve Proje Yönetimi dersinin final projesi (P14).

Akıllı su sayaçlarını her saat okur, normal olmayan bir kullanım görünce uyarı verir. Yönetici işi bir teknisyene verir, teknisyen ne yaptığını yazar, onarım bitince uyarı kapatılır.

Mert Şahin, Beykent Üniversitesi Yazılım Mühendisliği

Üç parçası var:

- **Agent** (`python/agent.py`): Sayacın yanındaki küçük bilgisayarda çalışır. Sayacı okur, beş kurala bakar, ölçümü sunucuya, uyarıyı e-postayla, acil olanı SMS ile de gönderir. Sayacın içine bir şey kurulmaz.
- **Web uygulaması**: Kayıt olma, uyarılar, müdahale kaydı, sayaçlar, sayaç başına alarm ayarı, kişiler ve rapor.
- **Belgeler** (`belgeler` klasörü): Kullanım kılavuzu ve runbook.

## Web uygulaması

Adresi: https://su-nobet.web.app

Kurulum gerekmez, `index.html` dosyası tarayıcıda da açılır. Kayıt olunabilir ya da hazır hesaplardan biriyle girilebilir. Hepsinin şifresi `beykent123.` (sondaki nokta da şifreye dahil).

| Kullanıcı adı | Rol | Tesis |
|---|---|---|
| mert | Yönetici | Kampüs |
| serkan | Teknisyen | Kampüs |
| ines | Yönetici | Otel |
| levent | Su idaresi | Kampüs ve otel |

Tesisler ve olaylar uydurmadır, yönetici hesabında kendi adım var. Yazılanlar kullanılan tarayıcıda saklanır, Yardım sayfasından hepsi silinebilir. Sağ alttaki "1 saat ilerlet" düğmesi yeni uyarıların nasıl geldiğini gösterir. Bu kutu Hesabım sayfasından kapatılıp açılabilir.

Yayına alma: `firebase deploy --only hosting --project su-nobet`

## Python kısmı

Python 3 yeterli. Windows'ta `python3` yerine `python` yazılır. Kablodan okuma için `pip install pyserial` gerekir.

```
cd python
python3 testler.py                     rapordaki TV-01, 02, 03, 04, 10, 11 ve 14-20 testleri
python3 karsilastirma.py               10 senaryoda basit günlük yöntemle karşılaştırma
```

Agent'ı bilgisayarda denemek için dört ayrı pencere açılır:

```
python3 deneme_sunucusu.py             Firebase yerine çalışan küçük sunucu
python3 sahte_posta.py                 gelen e-postayı ekrana yazan posta sunucusu
python3 sahte_sms.py                   gelen SMS'i ekrana yazan SMS servisi
python3 agent.py --kur K7Q2-M9XD       bir kez, eşleşmek için
python3 agent.py --hizli               örnek dosyadaki 28 günü beklemeden oynatır
```

E-posta ayarı için `eposta_ayar.ornek.json` dosyası `eposta_ayar.json` adıyla kopyalanır. Denemede `"sunucu": "localhost"` ve `"port": 2525`, gerçek gönderimde Gmail'in uygulama şifresi yazılır. SMS için de `sms_ayar.ornek.json` dosyası `sms_ayar.json` adıyla kopyalanır. SMS göndermek ücretli bir servis istediği için bu kısım yalnızca `sahte_sms.py` ile denendi. Bu iki dosya depoya konmaz.

### Hazır veriler

- [UNICON](https://www.kaggle.com/datasets/cdaclab/unicon), La Trobe Üniversitesi (CC BY-NC-SA 4.0). Lisansı nedeniyle buraya konmadı. `python3 hazir_veri.py water_consumption.csv`
- [Building Data Genome Project 2](https://github.com/buds-lab/building-data-genome-project-2) (CC BY-SA 4.0). `python3 hazir_veri2.py water.csv 2016`. `hazir_ornek.csv` içindeki iki sayaç buradan alındı.

## Henüz yapılmayanlar

- Firestore ve Firebase Authentication bağlantısı yok. Web uygulaması ve agent ayrı ayrı çalışıyor.
- Gerçek sayaçla deneme yapılmadı. Agent hazır ölçüm dosyasıyla, sayaç gibi cevap veren bir programla ve internetteki örnek sayaç mesajlarıyla denendi.
- Kablosuz M-Bus okuma yok, yalnızca mesajı çözme kısmı var.
- Web uygulamasından gerçek e-posta ve SMS gitmiyor, gidecek olan mesaj ekranda gösteriliyor. Dosya yükleme sayfası da gösterim için.

## İleride eklenecekler

- Mobil uygulama (Android ve iOS): teknisyen uyarıyı telefonuna gelen bildirimden açacak, yaptığı işin fotoğrafını ekleyebilecek
- LoRaWAN'lı sayaçların okunması
- Büyük kaçakta vananın uzaktan kapatılması
- Gerçek bir tesiste deneme

## Dosyalar

- `veri.js`: örnek tesisler, kişiler, sayaç modelleri ve uyarılar
- `olcumler.js`: örnek ölçümler, `python/web_verisi.py` hazırlar
- `kurallar.js`: `python/kurallar.py` ile aynı kurallar, alarm sayfasındaki önizleme için
- `python/alarm_ayari.py`: her sayaca göre sınır seçme
- `python/mesaj_oku.py`: M-Bus mesajını çözme

## Lisans

Kod MIT, örnek veri CC BY 4.0, `hazir_ornek.csv` ve ondan üretilen iki sayaç CC BY-SA 4.0. Simgeler [Phosphor Icons](https://phosphoricons.com) (MIT). Örnek sayaç mesajları [wmbusmeters](https://github.com/wmbusmeters/wmbusmeters) ve [libmbus](https://github.com/rscada/libmbus) projelerinden.
