# SEN421 – Ayni uygulama, uc servis modeli

Ayni kucuk Node.js uygulamasini uc ortamda yayinlayip karsilastiriyoruz:

| Ortam | Model | Kim yonetiyor? |
|---|---|---|
| Hostinger VPS | IaaS | Isletim sistemi, Node, surec yoneticisi, nginx, SSL: **ben** |
| Hostinger Node.js hosting | PaaS'a yakin | Sunucu: Hostinger, uygulama: ben |
| Vercel | FaaS (serverless) | Neredeyse her sey Vercel, ben sadece kodu veriyorum |

## Dosyalar

```
app.js                  Uygulamanin kendisi (/, /islem, /health, /crash)
server.js               VPS ve hosting icin giris dosyasi (port dinler)
api/index.js            Vercel icin giris dosyasi (ayni uygulama, fonksiyon olarak)
vercel.json             Tum istekleri Vercel fonksiyonuna yonlendirir
deploy/ecosystem.config.js   VPS: pm2 ayari (cokunce otomatik yeniden baslatma)
deploy/nginx-sen421.conf     VPS: nginx ayari (alt alan adi -> 3001 portu)
bench/measure.mjs       Yuk testi: 3 ortam x 2 uc nokta x 3 tekrar
bench/crashtest.mjs     Cokme testi: uygulama kac saniyede geri geliyor?
bench/coldstart.mjs     Soguk baslangic testi: bekledikten sonraki ilk istek ne kadar yavas?
bench/analyze.py        Ortalama, standart sapma ve rapor grafikleri
results/deployment_log.csv   Kurulum adimlarini ve surelerini ELLE yazdigin dosya
```

Uc noktalar:
- `GET /`: en hafif istek
- `GET /islem`: 20.000'e kadar asal sayilari sayar (islemci yuku)
- `GET /health`: saglik kontrolu, surecin baslama zamanini doner
- `POST /crash?token=...`: sureci kapatir (sadece gizli token ile)

## 0. Baslamadan once

- Canli sitelerine dokunmuyoruz. Her ortam icin **ayri bir test alt alan adi** kullan: `test-vps.alanadin.com`, `test-hosting.alanadin.com`.
- Uzun, rastgele bir `CRASH_TOKEN` belirle. Bunu hicbir dosyaya, rapora ya da slayta yazma.
- **Her kurulumda kronometre tut.** Her adimi `results/deployment_log.csv` dosyasina yaz: adim, aciklama, dakika, bu adimi ben mi yaptim (`managed_by_me`). Kurulum suresi ve adim sayisi raporun ana sonuclarindan biri.
- Her ortamda ekran goruntusu al: panel, terminal, tarayicida calisan sayfa.

## 1. GitHub'a yukle

```bash
git init && git add . && git commit -m "SEN421 test app"
# GitHub'da bos bir repo ac, sonra:
git remote add origin https://github.com/KULLANICI/sen421-service-models.git
git push -u origin main
```

`.env` ve `bench/targets.json` dosyalari `.gitignore` icinde, yuklenmez.

## 2. VPS (IaaS): her seyi sen kuruyorsun

1. hPanel'de DNS ayarlarina git. `test-vps` icin VPS'in IP adresine giden bir **A kaydi** ekle.
2. Sunucuya baglan ve kontrol et:
   ```bash
   ssh root@VPS_IP
   node -v                    # Node 18+ yoksa kur
   ss -ltnp | grep 3001       # 3001 portu bos olmali (cikti gelmemeli)
   nginx -v                   # nginx kullaniyor musun? (Apache vb. ise bana yaz)
   ```
3. Uygulamayi kur ve baslat:
   ```bash
   cd /opt && git clone https://github.com/KULLANICI/sen421-service-models.git sen421
   cd sen421 && npm ci --omit=dev
   npm i -g pm2
   CRASH_TOKEN='GIZLI_TOKEN' pm2 start deploy/ecosystem.config.js --update-env
   pm2 save
   curl localhost:3001/      # {"message":"merhaba","platform":"vps",...} gelmeli
   ```
4. nginx'i ayarla. Once dosyadaki alan adini kendi alt alan adinla degistir:
   ```bash
   cp deploy/nginx-sen421.conf /etc/nginx/sites-available/sen421
   ln -s /etc/nginx/sites-available/sen421 /etc/nginx/sites-enabled/
   nginx -t && systemctl reload nginx
   certbot --nginx -d test-vps.alanadin.com      # HTTPS sertifikasi
   ```
5. Tarayicida `https://test-vps.alanadin.com/` adresini ac ve kontrol et.

## 3. Hostinger Node.js hosting (PaaS'a yakin)

Menu adlari paketine gore biraz farkli olabilir.

1. hPanel'de Node.js web uygulamasi ekle. GitHub reposunu bagla ya da projeyi zip olarak yukle (`node_modules` olmadan).
2. Alan adi olarak `test-hosting.alanadin.com` sec.
3. Giris dosyasi `server.js`, baslatma komutu `npm start`.
4. Ortam degiskenleri: `PLATFORM=hosting` ve `CRASH_TOKEN=GIZLI_TOKEN`. `PORT` degiskenini Hostinger kendisi veriyorsa ellemeyin.
5. Paneldeki Node surumunu ve veri merkezi konumunu not et (rapordaki ortam tablosu icin).
6. Tarayicida `/` adresini ac: `"platform":"hosting"` gormelisin.

## 4. Vercel (FaaS)

1. vercel.com'a GitHub hesabinla gir, **Add New > Project** ile repoyu sec.
2. Environment Variables: `PLATFORM=vercel` ve `CRASH_TOKEN=GIZLI_TOKEN`.
3. Deploy et. Verilen `https://...vercel.app/` adresini ac: `"platform":"vercel"` gormelisin.
4. Proje ayarlarinda fonksiyonun calistigi **bolgeyi** (region) bul ve not et. Mumkunse Turkiye'ye yakin bir bolge sec (ornegin Frankfurt). Hangi bolgeyi kullandigini raporda belirtmen gerekiyor, cunku uzaklik hiz sonuclarini etkiler.

## 5. Olcumler (kendi bilgisayarinda)

```bash
npm install
cp bench/targets.example.json bench/targets.json   # uc adresi yaz
```

Asagidaki sirayla calistir. Testler calisirken internet baglantini baska isle yorma.

| Sira | Komut | Sure | Ne olcuyor |
|---|---|---|---|
| 1 | `npm run measure` | ~20 dk | Hiz ve kapasite (3 ortam x 2 uc nokta x 3 tekrar) |
| 2 | `CRASH_TOKEN='GIZLI_TOKEN' npm run crashtest` | ~5-10 dk | Cokunce kac saniyede geri geliyor? |
| 3 | `npm run coldstart` | ~45 dk | 15 dk bekledikten sonraki ilk istek ne kadar yavas? |
| 4 | `python bench/analyze.py` | 1 dk | Ozet tablolar + grafikler (`results/`) |

Windows PowerShell'de 2. komut: `$env:CRASH_TOKEN='GIZLI_TOKEN'; npm run crashtest`

Notlar:
- Yuk hafif tutuldu (10 baglanti, 30 saniye). Canli sitelerini ve paylasimli hosting'i yormamak icin bunu artirma.
- Cokme testinde bir ortam 120 saniye icinde geri gelmezse `recovered=no` yazilir. Bu da bir bulgu: o ortamda otomatik yeniden baslatma yok demektir. Uygulamayi panelden elle yeniden baslat, sonra devam et.
- Soguk baslangic testi 45 dakika surer. Bu surede raporu yazmaya baslayabilirsin, ama bu ortamlara baska test gonderme.

## 6. Bitince temizlik (yonerge zorunlu kiliyor)

Olcumleri ve ekran goruntulerini aldiktan sonra:

```bash
# VPS
pm2 delete sen421 && pm2 save
rm /etc/nginx/sites-enabled/sen421 /etc/nginx/sites-available/sen421 && systemctl reload nginx
rm -rf /opt/sen421
```

- Hostinger hosting'deki test uygulamasini ve test alt alan adini sil.
- Vercel projesini sil (Settings > Delete Project).
- DNS'teki test kayitlarini sil.
