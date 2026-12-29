// Rapor: seçilen tarihlerdeki uyarılar ve kullanılan su

let aralik = "ay";         // raporun tarih aralığı
let raporBas = "2026-12-14", raporSon = "2026-12-20";

// Ekrandaki raporun satırları. CSV de bunlardan yazılır.
function raporVerisi() {
  let bas = 1, son = 28;
  if (aralik === "hafta") [bas, son] = [21, 27];
  if (aralik === "sec") [bas, son] = [gunNo(raporBas), gunNo(raporSon)];
  const satirlar = benimUyarilarim()
    .filter((u) => gunNo(u.basladi) <= son && (u.durum < 3 ? 28 : gunNo(u.bitis)) >= bas)
    .sort((a, b) => a.durum - b.durum || b.basladi.localeCompare(a.basladi))
    .map((u) => ({ u, s: sayacBul(u.sayac), bosa: uyarininSuyu(u, bas, son) }));
  const sayaclar = SAYACLAR.filter((s) => ben.tesisler.includes(s.tesis));
  return { bas, son, satirlar, sayaclar };
}

function raporEkrani() {
  const { bas, son, satirlar, sayaclar } = raporVerisi();
  const tarih = bas === son ? `${bas} Aralık` : `${bas}–${son} Aralık`;
  let ozet = `${tarih} arasında uyarı yoktu.`;
  if (satirlar.length) ozet = `${tarih} arasında ${satirlar.length} uyarı vardı, ${litre(topla(satirlar.map((x) => x.bosa)))} su boşa aktı.`;
  if (bas > son) ozet = "Bitiş tarihi başlangıçtan önce olamaz.";

  const secenek = (id, ad) => `<button aria-pressed="${aralik === id}" onclick="aralik = '${id}'; ciz()">${ad}</button>`;
  const tarihKutusu = (id, ad, gun) => `<div><label class="etiket" for="${id}">${ad}</label>
    <input class="giris-kutusu" type="date" id="${id}" min="2026-12-01" max="2026-12-28" value="${gun}" onchange="${id} = this.value || ${id}; ciz('${id}')"></div>`;
  return `
    <div class="ortala">
      ${baslik("Rapor", ozet)}
      <div class="dugmeler orta alt-kart">
        <div class="sekmeler" role="group" aria-label="Tarih aralığı">${secenek("hafta", "Geçen hafta")}${secenek("ay", "Bu ay")}${secenek("sec", "Tarih seç")}</div>
        ${satirlar.length ? `<button class="dugme" onclick="csvIndir()">CSV indir</button>` : ""}
      </div>
      ${aralik === "sec" ? `<div class="tarihler">${tarihKutusu("raporBas", "Başlangıç", raporBas)}${tarihKutusu("raporSon", "Bitiş", raporSon)}</div>` : ""}
    </div>
    ${satirlar.length ? `
      <section aria-label="Uyarılar" style="margin-top: 36px">
        <h2>Uyarılar</h2>
        <div class="kart tablo-karti">
          <table>
            <thead><tr><th scope="col">Sayaç</th><th scope="col">Ne oldu</th><th scope="col">Bulunma süresi</th><th scope="col">Boşa akan</th><th scope="col">Durum</th></tr></thead>
            <tbody>${satirlar.map(({ u, s, bosa }) => `
              <tr>
                <th scope="row">${temiz(sayacAdi(s))}</th>
                <td>${temiz(u.ne)}</td>
                <td>${u.sure ? u.sure + " saat" : "Elle bildirildi"}</td>
                <td>${u.eksik || u.bildiren ? "Ölçülemedi" : litre(bosa)}</td>
                <td class="durum-${u.durum}">${DURUM[u.durum]}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <p class="kucuk gri alt-kart ortala">Bulunma süresi, kaçağın başladığı saatten uyarının geldiği saate kadardır.</p>
      </section>` : ""}
    ${bas <= son && sayaclar.length ? `
      <section class="orta-boy">
        <h2>Kullanılan su</h2>
        <div class="kart tablo-karti">
          <table>
            <thead><tr><th scope="col">Sayaç</th><th scope="col" class="sag">Kullanılan</th><th scope="col" class="sag">Boşa akan</th></tr></thead>
            <tbody>${sayaclar.map((s) => `
              <tr>
                <th scope="row">${temiz(sayacAdi(s))}</th>
                <td class="sag">${litre(kullanilan(s.id, bas, son))}</td>
                <td class="sag">${bosaAkan(s.id, bas, son) ? litre(bosaAkan(s.id, bas, son)) : "Yok"}</td>
              </tr>`).join("")}
            </tbody>
            <tfoot><tr>
              <th scope="row">Toplam</th>
              <td class="sag">${litre(topla(sayaclar.map((s) => kullanilan(s.id, bas, son))))}</td>
              <td class="sag">${litre(topla(sayaclar.map((s) => bosaAkan(s.id, bas, son))))}</td>
            </tr></tfoot>
          </table>
        </div>
      </section>` : ""}`;
}

// Excel Türkçe karakterleri doğru açsın diye dosyanın başına BOM konur, sütunlar noktalı virgülle ayrılır
function csvIndir() {
  const { bas, son, satirlar } = raporVerisi();
  const kutucuk = (x) => `"${String(x).replace(/"/g, '""')}"`;
  const baslikSatiri = ["Sayaç", "Ne oldu", "Başlangıç", "Bulunma süresi (saat)", "Boşa akan (L)", "Durum"];
  const satirYaz = ({ u, s, bosa }) => [sayacAdi(s), u.ne, u.basladi, u.sure || "", u.eksik || u.bildiren ? "" : bosa, DURUM[u.durum]];
  const metin = "\ufeff" + [baslikSatiri, ...satirlar.map(satirYaz)].map((x) => x.map(kutucuk).join(";")).join("\r\n");
  const bag = document.createElement("a");
  bag.href = URL.createObjectURL(new Blob([metin], { type: "text/csv;charset=utf-8" }));
  bag.download = `su-nobet-rapor-${bas}-${son}-aralik.csv`;
  bag.click();
  URL.revokeObjectURL(bag.href);
}
