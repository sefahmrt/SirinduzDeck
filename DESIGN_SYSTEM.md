# SirinduzDeck Mobile — Design System & Redesign Spec

Bu belge SirinduzDeck mobil uygulamasının (Expo ~58 / React Native 0.88) tek görsel referans kaynağıdır. Tüm UI yenileme görevleri bu belgedeki kurallara göre, mevcut iş mantığı ve sunucu sözleşmeleri korunarak uygulanır.

---

## 1. Teknik Kısıtlar ve Değiştirilmeyecek Sözleşmeler

### Kullanılacak Kütüphaneler (Ek Paket Kurma)
- Yalnızca `package.json` içinde halihazırda kurulu olan paketler kullanılır:
  - Çekirdek & Navigasyon/Yerleşim: `react-native` (`View`, `Text`, `Animated`, `PanResponder`, `Modal`, `FlatList`, `ScrollView`, `StyleSheet`), `react-native-safe-area-context`, `@expo/vector-icons` (`Ionicons`, `MaterialCommunityIcons`, `Feather`, `FontAwesome5`), `react-native-webview`.
  - UI & Efekt / Liquid Glass: `expo-glass-effect`, `expo-blur`, `expo-linear-gradient`.
- Kullanıcı açıkça istemedikçe **ek paket kurulmaz** (`react-native-reanimated`, `react-native-svg` vb. eklenmez).
- Tüm tıklanabilir öğelerde (modal kapatma, sekme, aksiyon butonları dahil) `src/components/Press.js` içindeki özel `Pressable` kullanılır; ham `TouchableOpacity` kullanılmaz (tema tıklama seslerinin korunması için).

### Dokunulmayacak İş Mantığı ve Dosyalar
- `src/utils/api.js`, `src/utils/serverUrl.js`, `src/utils/clock.js`, `src/utils/clickSound.js`, `src/data/metrics.js`, `src/data/settings.js` veri sözleşmeleri değiştirilmez.
- `App.js` içindeki cihaz kaydı, heartbeat, profil senkronizasyonu (`buildDeviceProfilePayload`, `extractDeviceProfileState`), polling döngüleri, Spotify oynatma bağlamı, `autoHideHomeChrome` dokunma/animasyon akışı ve `Reorderable` / `PanResponder` mantığı korunur.
- `Home.js` 0.5 birimlik ızgara yerleşimi (`packHalfLayout`, `resolveFreeLayout`, `autoArrangeWidgets`, sürükle-bırak ve yer değiştirme) korunur.
- `src/utils/responsive.js` (`useResponsive`, `fs`, `sp`, `ic`, `scaleFonts`, `UiScaleProvider`) ve `SafeAreaView` kuralları korunur.
- Tüm üretilen/düzenlenen kodlar **tamamen yorum satırsız (comment-free)** olmalıdır.

---

## 2. Görsel Kimlik ve Tasarım İlkeleri

Hedef estetik: **Sakin, modern, ferah ve masa başında tek bakışta okunabilir kontrol yüzeyi.**

1. **Derinlik yerine ton katmanı:** Ağır siyah gölgeler ve kalın çerçeveler yerine 3 net yüzey basamağı (`bg` → `rail` / `card` → `key` / `subtle`) ve çok ince (`1px` / `hairline`) ayırıcılar kullanılır.
2. **Nefes alan oranlar:** Sıkışık kutular yerine tutarlı 4px tabanlı boşluk ritmi, daha yumuşak köşe yuvarlaklıkları ve net tipografi hiyerarşisi uygulanır.
3. **Renk disiplini:** `ACCENT` yalnızca aktif durum, birincil aksiyon, kaydırıcı dolumu ve canlı vurgu için kullanılır. Aynı ekranda birden fazla yarışan renkli kutu oluşturulmaz.
4. **Tema ve profil uyumu:** Tüm yeni stiller `useTheme()` token'larından (`C`, `ACCENT`, `RED`, `shape`, `classicUi`, `isLight`) okunur. Özel skin'ler (`PixelBackground`, `SpiderBackground`, `SkinKit`) ve `customBase` / `customAccent` türetme motoru bozulmadan çalışmaya devam eder.

---

## 2.5. Liquid Glass Katmanı (`C.isLiquidGlass`)

Liquid Glass, herhangi bir temanın üzerine isteğe bağlı olarak açılıp kapatılabilen bir yüzey katmanıdır (`settings.liquidGlass` → `C.isLiquidGlass`).

- **Merkezi Bileşen (`src/components/LiquidGlass.js`):**
  - Destekleyen iOS cihazlarda `expo-glass-effect` (`GlassView`, `canUseNativeLiquidGlass()`), diğer platformlarda `expo-blur` (`BlurView`) + `expo-linear-gradient` katmanlı cam fallback'i kullanır.
  - **`getLiquidGlassBorder(isDark, accentTint)`:** Üst/sol parlak speküler kenar ve alt/sağ yumuşak kenar çizgisi üreten `1.25px` eğimli (beveled) cam çerçevesi.
  - **`GlassCardSheen`:** Kart ve yüzeylerin üst-sol / alt-sağ diyagonal ışık parlaması ve yatay üst/alt glint çizgileri.
  - **`GlassIconWell`:** Makro, pano ve kısayol ikonları için cam çerçeveli derinlikli ikon yuvası.
- **Koyu / Açık Tema Adaptasyonu:** `isDark = !isLight` değeriyle otomatik uyarlanır. Koyu temada ince beyaz ışık kırılması ve koyu yarı saydam dolgu (`rgba(14,20,32,0.44)` fallback / `0.20` native tint); açık temada yüksek parlaklıklı beyaz kenar yansıması ve ferah buzlu dolgu (`rgba(255,255,255,0.58)` fallback / `0.24` native tint) kullanılır.
- **Katı Mat İzolasyon:** Tüm blur katmanları, speküler kenarlıklar, `<GlassCardSheen>`, `getLiquidGlassBorder`, `GlassIconWell` ve ambiyans arka planları **kesinlikle `C.isLiquidGlass === true`** koşuluna bağlanır. Kapalıyken mat temalar tamamen temiz kalır; hiçbir artık cam parlaması veya blur sızmaz.
- **Bitmap Tema İstisnası:** Dokulu/piksel tabanlı temalarda (ör. Minecraft) cam parlama katmanı (`GlassCardSheen`) atlanır.

---

## 3. Renk Sistemi ve Varsayılan Palet İyileştirmesi (`src/themes/theme.js`)

Mevcut `C` token anahtarları (`bg`, `rail`, `card`, `key`, `keyHi`, `line`, `hairline`, `text`, `sub`, `artist`, `title`, `dim`, `green`, `onAccent`, `subtle`, `subtleStrong`, `track`, `accentFg`, `accentSoft`) korunur; kırıcı isim değişikliği yapılmaz. Opsiyonel yardımcı token olarak `C.cardElevated` ve `C.dangerSoft` eklenebilir.

### Varsayılan Koyu Tema (`THEMES.dark`)
| Token | Değer | Rol |
|---|---|---|
| `C.bg` | `#090B0F` | Ana zemin (derin grafit, saf siyah yerine göz yormayan ton) |
| `C.rail` | `#101319` | Üst başlık, alt çubuk, kenar menü, sekme şeridi |
| `C.card` | `#151922` | Widget kartları, ayar grupları, medya kartı, modal yüzeyi |
| `C.key` | `#1D222E` | Kısayol karoları, input alanları, ikincil yüzeyler |
| `C.line` / `C.hairline` | `rgba(255,255,255,0.08)` | İnce yüzey kenarlığı ve liste ayırıcı |
| `C.subtle` | `rgba(255,255,255,0.055)` | Pasif chip, ikincil buton, segment rayı |
| `C.subtleStrong` | `rgba(255,255,255,0.11)` | Hover/basılı ve vurgulu ikincil yüzey |
| `C.track` | `rgba(255,255,255,0.12)` | Slider, progress ve switch arka izi |
| `C.title` | `#F5F7FB` | Birincil başlıklar, saat, büyük metrikler |
| `C.text` | `#E4E8F0` | Standart etiketler ve gövde metni |
| `C.sub` | `#9BA3B4` | İkincil metinler, pasif ikonlar |
| `C.artist` | `#747D91` | Bölüm başlıkları, sanatçı alt metinleri |
| `C.dim` | `#535B6E` | Yer tutucular ve en düşük vurgulu öğeler |
| `ACCENT` | `#3B82F6` (veya `#4F8CFF`) | Birincil vurgu (tema/özel renkle değişir) |
| `C.green` | `#30D158` | Bağlı durum ve aktif toggle |
| `RED` | `#FF453A` | Tehlikeli işlem, acil durdur, bağlantı yok |

### Varsayılan Açık Tema (`THEMES.light` ve `system` gündüz)
| Token | Değer | Rol |
|---|---|---|
| `C.bg` | `#F3F5F8` | Yumuşak soğuk gri zemin |
| `C.rail` | `#FFFFFF` | Başlık, alt bar, kenar menü |
| `C.card` | `#FFFFFF` | Kartlar ve widget yüzeyleri |
| `C.key` | `#EBEEF4` | Kısayol karoları ve input alanları |
| `C.line` / `C.hairline` | `rgba(15,23,42,0.085)` | İnce ayırıcı |
| `C.subtle` | `rgba(15,23,42,0.045)` | Pasif chip ve segment rayı |
| `C.title` | `#0F172A` | Ana başlıklar |
| `C.text` | `#1E293B` | Standart metin |
| `C.sub` | `#64748B` | İkincil metin ve pasif ikon |
| `C.artist` | `#7B879B` | Bölüm başlıkları |
| `C.dim` | `#94A3B8` | Yer tutucular |
| `ACCENT` | `#2563EB` | Birincil vurgu |
| `C.green` | `#16A34A` | Bağlı durum |
| `RED` | `#DC2626` | Hata / tehlike |

### `CLASSIC_UI_SHAPE` (Varsayılan `klasik` Profil Geometrisi)
- `card: 16` (eskisi `12`)
- `tile: 14` (eskisi `11`)
- `btn: 0.5` (tam yuvarlak aksiyon butonları)
- `icon: 0.3` (yumuşak squircle ikon kapları)
- `gap: 10`, `bw: 1`, `track: 5`, `fx: 'classic'`
- Açık temada kartlarda çok hafif derinlik (`shadowColor: '#0F172A'`, `shadowOpacity: 0.04`, `shadowRadius: 8`, `shadowOffset: { width: 0, height: 2 }`, `elevation: 1`); koyu temada gölgesiz net `1px` `C.hairline`.

---

## 4. Boşluk, Ölçek ve Tipografi Sistemi

### Boşluk Ölçeği (4px Tabanlı)
- `xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 20`, `xxl: 24`.
- Ekran kenar boşluğu: `14px` (kompakt) / `16px` (standart).
- Kart içi dolgu: `14px–16px`.
- Minimum tıklama hedefi: `44×44` (küçük ikon butonlarında `hitSlop={8}` zorunlu).

### Tipografi Hiyerarşisi (`r.fs(...)` ve `scaleFonts` ile Uyumlu)
Sayısal değerler (saat, zamanlayıcı, CPU/RAM/GPU, ses yüzdesi, süre) için `fontVariant: ['tabular-nums']` zorunludur.

| Rol | Baz Boyut | Ağırlık | Tracking / Detay |
|---|---|---|---|
| `display` | `36–56` | `700` / `300` (Timer) | `tabular-nums`, `-0.8` |
| `screenTitle` | `18–20` | `700` | `-0.3`, tek satır |
| `trackTitle` | `20–24` | `700` | `-0.3`, `MarqueeText` |
| `sectionKicker` | `11` | `700` | `letterSpacing: 0.7`, `C.artist`, UPPERCASE |
| `cardTitle` | `14` | `600` | `-0.1`, `C.title` |
| `tileLabel` | `12.5` | `600` | Maks 2 satır, ortalı |
| `body` | `14` | `500` / `400` | Satır aralığı `1.4×` |
| `caption` | `11.5` | `500` | `C.sub` veya `C.artist` |

---

## 5. Ortak Bileşen ve Ekran Kuralları

### A. Navigasyon ve Chrome (`src/components/ClassicChrome.js` & `App.js`)
- **`ClassicHeader` (Minimal Başlık Kuralı):**
  - Ana ekranda (`isHome`) yalnızca sade bağlantı durum noktası (`homeDotHalo` + renkli nokta) gösterilir.
  - Medya ekranında (`isMedia`) yalnızca çalma listesi açıksa yüzen `Liste` kapsülü (cam açıksa `LiquidGlass`, matsa `C.card` + `C.hairline`) yer alır; aksi halde minimal boşluk bırakılır.
  - Diğer sekmelerde solda gerektiğinde yuvarlak geri butonu, sağda bağlantı kapsülü (`Bağlı / Çevrimdışı`) ve opsiyonel yuvarlak arama butonu bulunur.
- **`ClassicBottomBar` (Yüzen Kapsül Dock):**
  - Ekran altında yüzen tam yuvarlak (`borderRadius: 999`) kapsül dock. `C.isLiquidGlass` açıkken `LiquidGlass`, kapalıyken mat `C.rail` + `C.hairline` yüzeyi kullanır.
  - Aktif sekme göstergesi, sekmeler arası geçişte **su damlası (water-droplet)** etkisiyle uzayıp (`scaleX` / `scaleY`) yaylanarak (`useNativeDriver: true`) kayan kapsüldür.
  - `ClassicBottomBar` 4 sekmenin tamamında JSX ağacında **birebir aynı konumda** bağlı kalmalıdır; aktif indeks kontrolünde `!idx` gibi falsy-`0` kontrolleri kullanılmaz.
- **`ClassicSidebar` (Yatay Kayan Kapsül):**
  - Genişlik açıkken `202px`, kapalıyken `76px`.
  - Aktif satır göstergesi `measure/onLayout` konumlarına göre dikeyde yaylanıp esneyerek (`pillY`, `scaleY` / `scaleX`, `useNativeDriver: true`) süzülen tek bir cam veya `C.accentSoft` kapsüldür.
- **Mini Oynatıcı (`miniStrip` / `s.mini`):** Yükseklik `62px`, köşe `16px` (`C.isLiquidGlass` açıkken cam çerçeve ve blur). Sol tarafta `44×44` (`radius: 10`) albüm kapağı, ortada şarkı/sanatçı, sağda `36px` geri/ileri ve `42px` `ACCENT` oynat/duraklat butonu.
- **Diğer 15 Yerleşim Profili (`App.js`):** Mevcut işlevler korunur; tüm yüzen tetikleyiciler (`trigBase`), açılır paneller (`bottom_sheet`, `control_center`, `header_bar`, `free_bubble`, `launcher`, `carousel_strip`) ve `popCell` öğeleri tek bir yüzey stiline (`C.card`, `1px C.line`, `radius: 16–20`, dengeli `10px–12px` iç boşluk) çekilir.

### B. Ana Ekran ve Widget Izgarası (`src/screens/Home.js`, `widgets.js`, `clocks.js`, `WidgetEditor.js`)
- **Izgara ritmi:** `GRID_PAD = 12`, `GRID_GAP = 10` (daha ferah yerleşim).
- **Widget kartı:** `classicUi` modunda `borderRadius: 16`, `padding: 14`, `backgroundColor: C.card`, `borderWidth: 1`, `borderColor: C.hairline` (`C.isLiquidGlass` açıkken `GlassCardSheen` ve `getLiquidGlassBorder` katmanı; bitmap temalarda sheen atlanır).
- **Responsive Span-Aware Çoklu Kontrol Izgarası (`computeGridSpec`):** Çok öğeli widget'lar kartın gerçek genişlik ve yüksekliğine göre sütun/satır sayısını ve boşlukları `computeGridSpec` ile hesaplar; hiçbir boyutta metin/ikon kırpılması veya taşma (zero clipping) oluşmaz.
- **Makro ve Pano Kartları (`ShortcutWidget`, `ClipboardWidget`):** İkonlar kart içinde ortalanmış `GlassIconWell` (`C.isLiquidGlass === true` iken cam çerçeveli) yuvasında sunulur; net etiket hiyerarşisi korunur.
- **Bilgi hiyerarşisi:** Widget içi başlıklar (`Title`) sade `10.5px` `C.artist`; ana veri (`bigNum`) yüksek kontrastlı `C.title`; yardımcı metin `C.sub`. `lay(w, h)` ile belirlenen 7 boyut kademesi (`micro`, `stripH`, `stripV`, `standard`, `wide`, `tall`, `large`) korunur.
- **Düzenleme modu (`editing`):**
  - Kart üzerindeki karartma daha zarif (`rgba(9,11,15,0.58)`), kart kenarlığında aktif vurgu.
  - Köşe butonları (`×` sil ve ayarlar) `28px–30px` dairesel, ortadaki boyut kapsülü kompakt yarı saydam pill (`height: 28`).
  - Sağ alttaki `Düzenle` / `+ Ekle · Bitti` araç çubuğu yüzen tek bir kapsül bar gibi hizalanır (`height: 38`, `borderRadius: 999`).
  - `ghostFrame` bırakma önizlemesi `1.5px dashed ACCENT` + `C.accentSoft` dolgu.

### C. Kısayol Karoları ve Komut Izgarası (`App.js` `Tile` & `Grid`, `ClassicControlsHub`)
- **Tile:** Köşe `14px`, dolgu `C.card` (`classicUi`) / `C.key`, `1px` `C.hairline`.
- İkon kabı `42×42` (`radius: 12`), zemin yumuşak `C.accentSoft` veya kendi renginin `%14` şeffaf tonu.
- Etiket `12.5px` `600`, maksimum 2 satır. Tekrarlanabilir (`repeat`) karolarda sağ üstte `5px` sakin nokta.
- Basılma tepkisi: `scale: 0.96` (`classicUi`), akıcı yay animasyonu.
- **ClassicControlsHub:** Üstte tam genişlik yumuşak arama çubuğu (`height: 44`, `radius: 12`), altında 2 veya 3 sütunlu temiz kategori kartları (`radius: 14`, `padding: 14`, `38×38` ikon kabı).

### D. Medya Ekranı, Şarkı Sözleri ve Ses Mikseri (`App.js`, `MediaControls.js`, `AudioMixerBar.js`, `YoutubeLiveArtSlot.js`)
- **Ambiyans Arka Plan (`AlbumArtGlassBackdrop`):** Albüm kapağından türetilen çift katmanlı crossfade (`useNativeDriver: true`) arka plan geçişi; parça değişimlerinde **sıfır siyah parlama (zero black flash)** sağlar ve `C.isLiquidGlass === true` koşuluna bağlıdır.
- **Now Playing (`renderClassicMedia` & standart):**
  - Albüm kapağının boyutu ve dikey konumu **sabit/kilitlidir**. Şarkı sözü alanı sabit yükseklikli ayrılmış yuvada (reserved lyrics slot) render edilir; sözler açılıp kapandığında veya söz yokken kapak yukarı/aşağı kaymaz.
  - Kapak çerçevesi `C.isLiquidGlass` açıkken ince eğimli (beveled) cam kenarlığa sahiptir (`radius: 18`, `1:1` oran).
  - Oynatma kontrolleri (`MediaControls.js`): `C.isLiquidGlass` ile derinlikli **3D küre** buton görünümü (`48px` yan, `64px` birincil `ACCENT`).
  - Yatayda 2 sütunlu dengeli bölünme: solda albüm kapağı + sabit söz alanı (standart profilde dikey `VolumeSlider`), sağda bilgi + progress + kontroller + ses çubuğu.
  - YouTube canlı önizleme (`YoutubeLiveArtSlot`) `16:9` oranı ve tam ekran butonu korunur; konteyner köşesi `14px`.
- **Slider ve Progress (`MediaProgress`, `VolumeSlider`):**
  - İz kalınlığı `5px` (`borderRadius: 999`), arka plan `C.track`, dolum `ACCENT` (cam modda parlak/ışıltılı iz).
  - Dokunma alanı dikey/yatayda minimum `36px–44px`. Cam modda başlık (thumb) **kristal damla** görünümünde, mat modda ince kenarlıklı `18px–20px` beyaz dairedir.
- **Tam Ekran Şarkı Sözleri (`LyricsBox` & overlay):**
  - Aktif satır yüksek kontrastlı, aktif kelime `ACCENT`, geçmiş satırlar `%80`, gelecek satırlar `%38` opaklık.
  - Alt kontrol çubuğu yüzen tek kart (`radius: 18`, `C.card`, `1px C.hairline`).
  - Tek dokunuşla aç/kapa korunur; albüm kapağı konumu sabit kalır.
- **Ses Mikseri (`AudioMixerBar.js`):**
  - Master ses çubuğuna dokununca açılan dikey/yatay uygulama kapsülleri `C.card`, `1px C.hairline`, `radius: 16`.
  - Her kapsülde `24×24` uygulama ikonu (`.exe` veya vektör), tek satır kayan `MarqueeText` ad, ince `5px` ses izi.
  - Sessiz veya `0` durumunda ikon ve iz `C.dim` / `%45` opaklığa iner; artırılınca otomatik unmute ile `ACCENT` rengine döner.

### E. Zamanlayıcı (`src/components/TimerView.js`)
- Tek ferah merkez kart (`radius: 18`, `C.card`, `1px C.hairline`).
- Büyük `tabular-nums` sayaç (`56–64px`, ağırlık `300`), altında yatay kaydırılabilir pill mod seçiciler (`radius: 999`, `height: 36`), yanında/altında birincil `ACCENT` başlat/duraklat ve ikincil sıfırla butonları.

### F. Ayarlar (`src/screens/SettingsPage.js`)
- Üstte temiz yatay sekme barı (`5` sekme: `Düzen & Profil`, `Tema & Görünüm`, `Ana Ekran & Widget’lar`, `Menü & Sekmeler`, `Sunucu & Sistem`). Aktif sekme `ACCENT` pill veya `accentSoft` + `ACCENT` metin.
- İçerik gruplanmış inset kartlar (`radius: 16`, `C.card`, `1px C.hairline`), üstte `11px` `C.artist` bölüm başlığı.
- Satırlar arası `1px` `C.hairline`, satır dikey dolgusu `12px`, minimum yükseklik `48px`.
- Segmented kontroller (`Seg`): tek parça `C.subtle` ray (`radius: 10`, `padding: 3`), seçili öğe `ACCENT` (`radius: 8`).
- Profil ve Arayüz Profili kartları (`profTile`): `radius: 14`, seçiliyken `1.5px ACCENT` kenarlık + `C.accentSoft` dolgu, gereksiz metin kalabalığı azaltılır.

### G. Tüm Modal ve Alt Çekmeceler (Tek Birleşik Dil)
Kapsam: `WidgetEditor.js`, `TabEditor.js`, `ClipboardModal.js`, `ColorPickerModal.js`, `SpotifyListModal`, `OnboardingModal.js`, `MacroBlueprintModal.js` (kütüphane & çekmeceler).

- **Arka karartma:** `rgba(0,0,0,0.56)`.
- **Modal kartı:** `backgroundColor: C.card` (tam ekran modal'larda `C.bg`), `borderRadius: 20`, `borderWidth: 1`, `borderColor: C.hairline`.
- **Başlık satırı:** Yükseklik `52px`, solda ikon + `16px 700` başlık, sağda tek tip `34×34` (`radius: 10`, `C.subtle`) kapatma veya `ACCENT` onay butonu, altta `1px C.hairline`.
- **Input alanları:** Yükseklik `42px`, `borderRadius: 12`, `backgroundColor: C.key`, `borderWidth: 1`, `borderColor: C.hairline`, yatay dolgu `12px`.
- **Butonlar:** Birincil (`ACCENT` dolgu, `C.onAccent` metin), ikincil (`C.subtle` dolgu, `1px C.hairline`), tehlikeli (`rgba(255,69,58,0.14)` dolgu, `RED` metin). Yükseklik `40px`, `borderRadius: 12`.
- **`OnboardingModal.js`:** Sabit yerel `palette` kaldırılıp `useTheme()` ile bağlanır; kart köşesi `20px`, adım rozeti pill, alt noktalar ve `İleri / Başla` butonu tasarım sistemiyle birleştirilir.
- **`ClipboardModal.js`:** Doğrudan `useTheme()` ve `Press.js` `Pressable` kullanacak şekilde sadeleştirilir; dosya satırları ve görsel önizleme kutusu `radius: 12` ve `C.hairline` ile standartlaşır.
- **`MacroBlueprintModal.js`:** Blueprint tuvalinin koyu teknik ızgara estetiği (`#0B101A` tuval, renk kodlu düğüm başlıkları, pinler) korunur; üst çubuk, kütüphane kartları, şablon listesi, düğüm ekleme çekmecesi ve özellik inspector'ı ortak modal/kart token'larına uyarlanır.

---

## 6. Antigravity Uygulama Kuralları (Kota Koruma)
- Her görevde yalnızca ilgili 1–3 dosya `@dosya` ile bağlama eklenir; tüm repo taranmaz.
- Her faz sonunda sohbet kapatılıp yeni sohbet açılır.
- Görsel değişikliklerde `npm install`, `expo start` veya gereksiz terminal komutları çalıştırılmaz.
- Mevcut `theme.js` token sözleşmesi ve `api.js` çağrıları kırılmaz.
