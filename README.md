# SirinduzDeck

Telefonunuzu veya tabletinizi Windows bilgisayarınız için bir kontrol paneline dönüştüren uygulama. Medyayı yönetin, uygulama açın, makro çalıştırın, sistem performansını izleyin; hepsi yerel ağ üzerinden.

## Özellikler

- **Widget'lı ana ekran:** Saat, takvim, hava durumu, PC performansı, medya, zamanlayıcı, pano senkronu ve daha fazlasından oluşan 30'dan fazla widget. Sürükle bırak ile yerleştirilir ve boyutlandırılır.
- **Kısayollar ve makrolar:** Hazır sistem komutları, uygulama ve adres açma, görsel makro editörü.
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

Mobil uygulama, sunucuya HTTP ile `3000` portundan bağlanır.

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

### 2. Mobil uygulama

Proje kök dizininde:

```bash
npm install
npx expo start
```

Terminaldeki QR kodu telefonunuzla okutun. Ardından uygulamanın ayarlarından bilgisayarınızın yerel IP adresini girin (örneğin `192.168.1.25`). IP adresini `ipconfig` komutuyla öğrenebilirsiniz.

Varsayılan adresi `EXPO_PUBLIC_SERVER_URL` ortam değişkeniyle de belirleyebilirsiniz. Kök dizinde `.env.local` dosyası oluşturun:

```
EXPO_PUBLIC_SERVER_URL=http://192.168.1.25:3000
```

### 3. SirinduzDeck Studio (isteğe bağlı)

```bash
dotnet run --project SirinduzDeckStudio/SirinduzDeckStudio
```

Studio, proje klasörlerini otomatik bulmaya çalışır. Bulamazsa **Ayarlar** sekmesinden sunucu ve mobil proje klasörlerini seçin.

> Sunucu şu an her zaman `3000` portunu kullanır. Studio'daki port ayarını değiştirmek sunucunun portunu değiştirmez.

## Android APK oluşturma

```bash
npx eas-cli@latest build --platform android --profile preview
```

Kendi derlemeniz için `app.json` içindeki `owner` ve `extra.eas.projectId` alanlarını kendi Expo hesabınıza göre değiştirin.

## İsteğe bağlı entegrasyonlar

**YouTube senkronu:** `chrome://extensions` sayfasında Geliştirici modunu açın, **Paketlenmemiş öğe yükle** ile `SirinduzDeckServer/eklenti` klasörünü seçin.

**Spotify:** Sunucu çalışırken bilgisayardaki tarayıcıda `http://127.0.0.1:3000/spotify/auth` adresini açıp hesabınızı bağlayın.

**Donanım sensörleri:** Ek sensör verileri için [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) uygulamasının web sunucusunu `8085` portunda çalıştırın. Farklı bir adres için `LHM_URL` ortam değişkenini kullanın.

## Güvenlik uyarısı

Sunucuda varsayılan olarak **kimlik doğrulama yoktur** ve tüm ağ arayüzlerini dinler. Aynı ağdaki herkes bilgisayarınıza komut gönderebilir (kapatma, uygulama açma, pano okuma gibi).

- Yalnızca güvendiğiniz ağlarda kullanın; halka açık Wi-Fi'da çalıştırmayın.
- `3000` portunu internete yönlendirmeyin.

## Geliştirme

```bash
npm run lint
```

Kod kuralları için [AGENTS.md](AGENTS.md), arayüz tasarım kuralları için [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) dosyalarına bakın.
