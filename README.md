# SirinduzDeck

Telefonunuzu veya tabletinizi yerel ağ üzerinden çalışan bir **Windows PC kontrol paneli** ve **kablosuz makro pad** olarak kullanmanızı sağlayan açık kaynaklı, **ücretsiz Stream Deck alternatifi**. Medyayı yönetin, uygulama açın, makro çalıştırın, imleci kontrol edin ve sistem performansını canlı izleyin.

## Özellikler

- **Widget'lı ana ekran:** Saat, takvim, hava durumu, PC performansı, medya, zamanlayıcı, pano senkronu ve daha fazlasından oluşan 30'dan fazla widget. Sürükle bırak ile yerleştirilir ve boyutlandırılır.
- **Çok sayfalı Deck:** Özelleştirilebilir ızgara düzeninde, sayfalar arası geçiş yapılabilen kısayol ve makro panosu.
- **Kısayollar ve makrolar:** Hazır sistem komutları, uygulama ve adres açma, görsel makro editörü.
- **Kablosuz Fare (dokunmatik yüzey):** Telefon veya tablet ekranından imleç hareketini, tıklamaları ve kaydırmayı kablosuz olarak kontrol etme.
- **Medya kontrolü:** Çalan parça, kapak görseli, şarkı sözü, ses seviyesi, uygulama bazlı ses karıştırıcı, Spotify ve YouTube desteği.
- **PC izleme:** İşlemci, bellek, ekran kartı, ağ, disk ve pil bilgileri.
- **Temalar:** Minecraft, Neon Siber, Terminal, Game Boy, StandBy ve diğerleri, ayrıca özel tema ve isteğe bağlı Liquid Glass görünümü.
- **SirinduzDeck Studio:** Sunucuyu başlatan, ana ekranı ve makroları bilgisayardan düzenlemeyi sağlayan Windows uygulaması.

## Mimari

| Bileşen | Klasör | Teknoloji |
|---|---|---|
| Mobil uygulama | kök dizin (`App.js`, `src/`) | Expo SDK 58, React Native |
| PC sunucusu | `SirinduzDeckServer/` | Node.js, Express, robotjs, PowerShell |
| Masaüstü stüdyo | `SirinduzDeckStudio/` | C#, .NET 10, WinForms, WebView2 |
| Tarayıcı eklentisi | `SirinduzDeckServer/eklenti/` | Chrome Manifest V3 |

Mobil uygulama, sunucuya HTTP ve WebSocket üzerinden bağlanır (varsayılan port `3000`; `PORT` ortam değişkeniyle değiştirilebilir).

## Gereksinimler

- Windows 10 veya 11
- [Node.js](https://nodejs.org/) (Expo SDK 58 ile uyumlu güncel LTS sürümü)
- Aynı yerel ağa bağlı bir telefon veya tablet
- Studio için: [.NET 10 SDK](https://dotnet.microsoft.com/download) ve WebView2 Runtime
- `robotjs` kurulumu hata verirse: Visual Studio C++ Build Tools ve Python

## Kurulum

```bash
git clone https://github.com/sefahmrt/SirinduzDeck.git
cd SirinduzDeck
```

### 1. Sunucu

```bash
cd SirinduzDeckServer
npm install
node server.js
```

Windows Güvenlik Duvarı izin isterse yalnızca **özel ağlar** için izin verin.

- **Port:** Sunucu varsayılan olarak `3000` portunu kullanır; `PORT` ortam değişkeniyle değiştirilebilir.
- **Zorunlu token doğrulaması:** İlk çalıştırmada `server.js`, `SIRINDUZ_TOKEN` veya `TOKEN` ortam değişkenini okur; tanımlı değilse 32 baytlık bir token üretip `SirinduzDeckServer/sirinduzdeck-token.txt` dosyasına kaydeder ve konsola yazdırır.

### 2. Mobil uygulama

Proje kök dizininde:

```bash
npm install
npx expo start
```

Terminaldeki QR kodu telefonunuzla okutun. Ardından uygulamanın ayarlarından bilgisayarınızın yerel IP adresini (örneğin `192.168.1.25`) ve **Ayarlar > Sunucu Tokenı** alanına sunucu tokenını girin. IP adresini `ipconfig` komutuyla öğrenebilirsiniz.

Varsayılan adresi ve tokenı kök dizinde `.env.local` dosyası oluşturarak da tanımlayabilirsiniz (isteğe bağlı):

```
EXPO_PUBLIC_SERVER_URL=http://192.168.1.25:3000
EXPO_PUBLIC_SERVER_TOKEN=sunucu_tokeniniz
```

### 3. SirinduzDeck Studio (isteğe bağlı)

```bash
dotnet run --project SirinduzDeckStudio/SirinduzDeckStudio
```

Studio, proje klasörlerini otomatik bulmaya çalışır. Bulamazsa **Ayarlar** sekmesinden sunucu ve mobil proje klasörlerini seçin. Studio, yapılandırılan sunucu klasöründeki `sirinduzdeck-token.txt` dosyasından sunucu tokenını otomatik olarak okur.

## Android APK oluşturma

```bash
npx eas-cli@latest build --platform android --profile preview
```

Kendi derlemeniz için `app.json` içindeki `owner` ve `extra.eas.projectId` alanlarını kendi Expo hesabınıza göre değiştirin.

## İsteğe bağlı entegrasyonlar

**YouTube senkronu:** `chrome://extensions` sayfasında Geliştirici modunu açın, **Paketlenmemiş öğe yükle** ile `SirinduzDeckServer/eklenti` klasörünü seçin. Ardından araç çubuğundaki eklenti simgesine tıklayıp açılan pencereden **Sunucu Adresi** ve **Sunucu Tokenı** alanlarını doldurun.

**Spotify:** `SirinduzDeckServer/.env` dosyasında `SPOTIFY_CLIENT_SECRET` değerini tanımlayın (bu dosyayı asla depoya eklemeyin). Sunucu çalışırken bilgisayardaki tarayıcıda sunucu tokenı ile `http://127.0.0.1:3000/spotify/auth?token=SUNUCU_TOKENI` adresini açıp hesabınızı bağlayın.

**Donanım sensörleri:** Ek sensör verileri için [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) uygulamasının web sunucusunu `8085` portunda çalıştırın. Farklı bir adres için `LHM_URL` ortam değişkenini kullanın.

## Güvenlik uyarısı

Sunucudaki tüm HTTP ve WebSocket uç noktaları zorunlu **token doğrulaması** ile korunur ve CORS politikası yalnızca `localhost` ile tarayıcı eklentisi kökenlerine izin verir. Yine de sunucu komut çalıştırabildiği için güvenlik önlemlerine dikkat edin:

- Yalnızca güvendiğiniz yerel ağlarda kullanın; halka açık Wi-Fi'da çalıştırmayın.
- Sunucu portunu (varsayılan `3000`) internete yönlendirmeyin ve tokenınızı paylaşmayın.

## Geliştirme

```bash
npm run lint
```

Kod kuralları için [AGENTS.md](AGENTS.md), arayüz tasarım kuralları için [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) dosyalarına bakın.

## Lisans

Bu proje [LICENSE](LICENSE) dosyasında belirtilen MIT Lisansı ile lisanslanmıştır (`Copyright (c) 2026 Sefa Hamarat — Sirinduz Game Studio`).
