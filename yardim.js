// Yardım: kılavuz ve runbook PDF'leri, sık sorulanlar

const BELGELER = [
  { ad: "Kullanım kılavuzu", yazi: "Kayıt olma, sayaç ekleme, alarm ayarı, uyarı gelince yapılacaklar", dosya: "kullanim_kilavuzu.pdf", simge: "kitapcik" },
  { ad: "Runbook", yazi: "Bir şey bozulunca sırayla ne yapılacağı: agent, internet, sayaç, yanlış alarm", dosya: "runbook.pdf", simge: "canta" },
  { ad: "Proje raporu", yazi: "Projenin amacı, tasarımı, denemeleri ve planı", dosya: "proje_raporu.pdf", simge: "pdf" },
];

const SORULAR = [
  ["Uyarı geldi, ne yapmalıyım?", "Uyarıyı aç, nedenini ve yerini oku. Yöneticiysen birine ver, o sayacın sorumlusuysan “Ben bakıyorum” de. Ne bulduğunu yaz, onarım bitince yönetici uyarıyı kapatır."],
  ["Uyarı bana nasıl gelir?", "Uygulamada görünür, e-posta da gelir. Acil uyarılar telefonuna SMS olarak da gider. İstemediğini Hesabım sayfasından kapatabilirsin."],
  ["Çok fazla boşuna uyarı geliyor.", "Sayacın sayfasında Alarm ayarı kısmını aç ve “Dengeli” ya da “Az uyarı” seç. Sınırlar o sayacın geçmişine göre yeniden seçilir."],
  ["Yeni sayaç nasıl eklenir?", "Sayaçlar sayfasında Sayaç ekle’ye bas. Modeli seç, seri numarasını yaz, hangi agent’ın okuyacağını seç. Ekrandaki sayı sayacın ekranıyla aynıysa bitti."],
  ["Agent ne demek?", "Sayacın yanındaki küçük bilgisayarda çalışan program. Her saat başı sayacı okuyup buraya gönderir. Sayacın içine bir şey kurulmaz."],
  ["İnternet kesilirse ölçümler kaybolur mu?", "Hayır. Agent ölçümleri kendi içinde bekletir, internet gelince gönderir."],
  ["Saatlik ölçüm neden bir saat sonra geliyor?", "Sayaç toplam suyu gösterir. Bir saatte ne kadar aktığı, iki okumanın farkından bulunur."],
  ["Şifremi unuttum.", "Giriş sayfasındaki “Şifremi unuttum” bağlantısına bas. E-postan yoksa yöneticin sana yeni şifre verebilir."],
];

const ILERIDE = [
  ["Mobil uygulama", "Android ve iOS için. Teknisyen uyarıyı telefonuna gelen bildirimden açacak, yaptığı işin fotoğrafını ekleyebilecek."],
  ["LoRaWAN’lı sayaçlar", "Uzaktaki sayaçlar kablo çekmeden okunacak."],
  ["Vanayı uzaktan kapatma", "Boru patlayınca su uygulamadan kesilebilecek."],
];

function yardimEkrani() {
  return `
    <div class="ortala">${ben ? "" : geri("giris", "Giriş")}${simge("soru", 60)}${baslik("Yardım", "Belgeler ve sık sorulanlar")}</div>
    <div class="belgeler ilk-kart">${BELGELER.map((b) => `
      <a class="kart belge" href="belgeler/${b.dosya}" target="_blank">
        ${simge(b.simge, 40)}<span class="kalin">${b.ad}</span><span class="kucuk gri">${b.yazi}</span><span class="belge-ac">PDF’i aç ›</span>
      </a>`).join("")}
    </div>
    <section class="orta-boy">
      <h2>Sık sorulanlar</h2>
      <div class="kart liste-karti sorular">${SORULAR.map(([s, c]) => `<details><summary>${s}</summary><p>${c}</p></details>`).join("")}</div>
      <div class="dugmeler orta alt-kart"><a class="link" href="#modeller">Desteklenen sayaçlar ›</a><a class="link" href="#gizlilik">Gizlilik ›</a></div>
    </section>
    <section class="orta-boy">
      <h2>İleride eklenecekler</h2>
      <div class="kart liste-karti ileride">${ILERIDE.map(([ad, yazi]) => `<div class="ayar"><div><span class="kalin">${ad}</span><span class="kucuk gri">${yazi}</span></div></div>`).join("")}</div>
    </section>
    <section class="orta-boy">
      <div class="kart bosluklu ortala">
        <h3>Gösterim sürümü</h3>
        <p class="gri">Bu site örnek verilerle çalışıyor. Yazdıkların yalnızca bu tarayıcıda saklanır.</p>
        ${soru ? `<p>Açtığın hesaplar, sayaçlar ve notlar silinecek.</p><div class="dugmeler orta"><button class="dugme kirmizi" onclick="bastanBaslat()">Sil ve baştan başlat</button><button class="link" onclick="soru = false; ciz()">Vazgeç</button></div>`
          : `<button class="link" onclick="soru = true; ciz()">Gösterimi baştan başlat</button>`}
      </div>
    </section>`;
}
