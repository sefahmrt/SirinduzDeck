import { THEMES } from '../themes/theme';
import { METRIC_IDS, DEFAULT_METRICS } from './metrics';

/*
 * Ana ekran widget'ları
 *  w/h   = varsayılan boyut (ızgarada kapladığı hücre sayısı)
 *  sizes = seçilebilen boyutlar ("genişlik x yükseklik")
 *  extra = yeni widget: varsayılan olarak gizli gelir, ana ekrandan eklenir
 */
const W = (id, title, icon, size, sizes, group, extra = true) => {
  const [w, h] = size.split('x').map(Number);
  return { id, title, icon, w, h, sizes: sizes.split(' '), group, extra };
};

export const WIDGETS = [
  /* ---- mevcut widget'lar ---- */
  W('clock', 'Saat', 'time-outline', '2x2', '1x1 2x1 2x2 3x2 4x2', 'Zaman', false),
  W('date', 'Tarih', 'calendar-outline', '1x1', '1x1 2x1 2x2', 'Zaman', false),
  W('weather', 'Hava Durumu', 'partly-sunny-outline', '1x1', '1x1 2x1 2x2', 'Hava', false),
  W('perf', 'PC Performansı', 'speedometer-outline', '2x1', '1x1 2x1 1x2 2x2 3x2 4x2 4x3', 'PC', false),
  W('media', 'Çalan Müzik', 'musical-notes-outline', '2x1', '1x1 2x1 2x2 3x2 4x1', 'Medya', false),
  W('quick', 'Hızlı Kontrol', 'flash-outline', '2x1', '1x1 2x1 2x2 4x1', 'Kontrol', false),
  W('timer', 'Zamanlayıcı', 'timer-outline', '1x1', '1x1 2x1 2x2', 'Zaman', false),
  W('system', 'Sistem', 'hardware-chip-outline', '1x1', '1x1 2x1 2x2', 'PC', false),
  W('calendar', 'Takvim', 'grid-outline', '2x2', '1x1 2x1 2x2 3x2', 'Zaman', false),
  /* ---- zaman ---- */
  W('world', 'Dünya Saatleri', 'earth-outline', '2x1', '1x1 2x1 2x2 4x1', 'Zaman'),
  W('progress', 'Zaman İlerlemesi', 'hourglass-outline', '2x1', '1x1 2x1 2x2', 'Zaman'),
  W('countdown', 'Geri Sayım', 'gift-outline', '1x1', '1x1 2x1 2x2', 'Zaman'),
  W('moon', 'Ay Evresi', 'moon-outline', '1x1', '1x1 2x1 2x2', 'Zaman'),
  W('greeting', 'Selamlama', 'hand-right-outline', '2x1', '2x1 2x2 4x1', 'Zaman'),
  /* ---- hava ---- */
  W('forecast', 'Günlük Tahmin', 'calendar-number-outline', '2x1', '2x1 2x2 3x2 4x1', 'Hava'),
  W('hourly', 'Saatlik Tahmin', 'stats-chart-outline', '2x1', '2x1 2x2 3x1 4x1', 'Hava'),
  W('sun', 'Gün Doğumu / Batımı', 'sunny-outline', '2x1', '1x1 2x1 2x2', 'Hava'),
  W('wxdetail', 'Hava Ayrıntıları', 'water-outline', '2x1', '1x1 2x1 2x2', 'Hava'),
  /* ---- PC ---- */
  W('cpu', 'İşlemci', 'speedometer-outline', '1x1', '1x1 2x1 2x2', 'PC'),
  W('ram', 'Bellek (RAM)', 'hardware-chip-outline', '1x1', '1x1 2x1 2x2', 'PC'),
  W('gpu', 'Ekran Kartı', 'cube-outline', '1x1', '1x1 2x1 2x2', 'PC'),
  W('network', 'Ağ Hızı', 'swap-vertical-outline', '2x1', '1x1 2x1 2x2', 'PC'),
  W('storage', 'Diskler', 'server-outline', '2x1', '1x1 2x1 2x2', 'PC'),
  W('battery', 'Pil', 'battery-half-outline', '1x1', '1x1 2x1', 'PC'),
  W('procs', 'En Çok Kullananlar', 'list-outline', '2x2', '2x1 2x2 3x2', 'PC'),
  /* ---- kontrol ---- */
  W('volume', 'Ses Kontrolü', 'volume-high-outline', '2x1', '1x1 2x1 2x2', 'Kontrol'),
  W('power', 'Güç', 'power-outline', '1x1', '1x1 2x1 2x2 4x1', 'Kontrol'),
  W('apps', 'Uygulama Başlat', 'apps-outline', '2x1', '1x1 2x1 2x2 4x1 4x2', 'Kontrol'),
  W('shortcuts', 'Favori Komutlar', 'star-outline', '2x1', '1x1 2x1 2x2 3x2 4x1 4x2', 'Kontrol'),
  W('recents', 'Son Kullanılanlar', 'refresh-circle-outline', '2x1', '1x1 2x1 2x2 4x1', 'Kontrol'),
  W('youtube', 'YouTube Kumandası', 'logo-youtube', '2x1', '1x1 2x1 2x2', 'Medya'),
];
export const WIDGET_MAP = WIDGETS.reduce((m, w) => ((m[w.id] = w), m), {});

/* PC'den ayrıntılı performans verisi (/perf) isteyen widget'lar */
export const PERF_WIDGETS = ['perf', 'cpu', 'ram', 'gpu', 'network', 'storage', 'battery', 'procs'];

export const CLOCK_STYLES = [
  { id: 'digital', title: 'Dijital' },
  { id: 'stacked', title: 'Üst üste' },
  { id: 'flip', title: 'Çevirmeli' },
  { id: 'segment', title: 'LCD' },
  { id: 'dots', title: 'Nokta matris' },
  { id: 'binary', title: 'İkili (binary)' },
  { id: 'words', title: 'Yazıyla' },
  { id: 'fuzzy', title: 'Sohbet dili' },
  { id: 'bars', title: 'Çubuklu' },
  { id: 'rings', title: 'Halkalı' },
  { id: 'analog', title: 'Analog' },
  { id: 'classic', title: 'Analog rakamlı' },
  { id: 'roman', title: 'Roma rakamlı' },
  { id: 'minimal', title: 'Sade analog' },
];

export const WORLD_CITIES = [
  { id: 'ist', title: 'İstanbul', offset: 3 },
  { id: 'lon', title: 'Londra', offset: 0, dst: 'eu' },
  { id: 'ber', title: 'Berlin', offset: 1, dst: 'eu' },
  { id: 'mos', title: 'Moskova', offset: 3 },
  { id: 'bak', title: 'Bakü', offset: 4 },
  { id: 'dxb', title: 'Dubai', offset: 4 },
  { id: 'del', title: 'Delhi', offset: 5.5 },
  { id: 'pek', title: 'Pekin', offset: 8 },
  { id: 'tyo', title: 'Tokyo', offset: 9 },
  { id: 'nyc', title: 'New York', offset: -5, dst: 'us' },
  { id: 'lax', title: 'Los Angeles', offset: -8, dst: 'us' },
];

/* Ana düzen: saat (2x2) solda; sağında tarih + hava (1x1), altında PC performansı (2x1); gerisi mevcut sırada */
const MAIN_ORDER = ['clock', 'date', 'weather', 'perf'];
const DEFAULT_ORDER = [...MAIN_ORDER, ...WIDGETS.map((w) => w.id).filter((id) => !MAIN_ORDER.includes(id))];

export const LAYOUT_PROFILES = [
  { id: 'classic', title: 'Klasik', icon: 'apps-outline', pv: 'right', desc: 'İçerik solda, sabit menü sağda' },
  { id: 'focus', title: 'Tek Tuş Odak', icon: 'scan-outline', pv: 'fab', desc: 'Tam genişlik içerik, tek tuşla açılan çekmece' },
  { id: 'touchbar', title: 'Alt Touch Bar', icon: 'remove-outline', pv: 'bottom', desc: 'Altta yatay kaydırılabilir menü şeridi' },
  { id: 'left_rail', title: 'Sol Menü', icon: 'chevron-back-circle-outline', pv: 'left', desc: 'Menü solda, içerik sağda geniş' },
  { id: 'top_bar', title: 'Üst Şerit', icon: 'reorder-two-outline', pv: 'top', desc: 'Üstte simge ve isim kapsülleri' },
  { id: 'dual_rail', title: 'Çift Yan Şerit', icon: 'swap-horizontal-outline', pv: 'dual', desc: 'Menü iki yana bölünür, içerik ortada' },
  { id: 'launcher', title: 'Izgara Başlatıcı', icon: 'grid-outline', pv: 'grid', desc: 'Köşe tuşuyla açılan tam ekran ızgara' },
  { id: 'corner_arc', title: 'Köşe Yay Menü', icon: 'radio-button-on-outline', pv: 'arc', desc: 'Sağ alt köşeden yelpaze gibi açılan menü' },
  { id: 'bottom_sheet', title: 'Alt Çekmece', icon: 'chevron-up-circle-outline', pv: 'sheet', desc: 'Alttaki tutamaçtan yukarı kayan sayfa' },
  { id: 'header_bar', title: 'Başlık Menüsü', icon: 'browsers-outline', pv: 'header', desc: 'Başlıkta sayfa adı ve açılır liste' },
  { id: 'carousel_strip', title: 'Kart Destesi', icon: 'albums-outline', pv: 'strip', desc: 'Ortada yatay kaydırılan büyük kartlar' },
  { id: 'control_center', title: 'Kontrol Merkezi', icon: 'options-outline', pv: 'panel', desc: 'Menü, medya ve ayarlar tek panelde' },
  { id: 'edge_scrub', title: 'Kenar Kaydırma', icon: 'resize-outline', pv: 'scrub', desc: 'Sağ kenar rayında kaydırarak sayfa değiştir' },
  { id: 'corner_stack', title: 'Köşe Kart Destesi', icon: 'layers-outline', pv: 'cstack', desc: 'Sağ alttan basamaklı, adı yazan kapsüller' },
  { id: 'free_bubble', title: 'Yüzen Balon', icon: 'ellipse-outline', pv: 'bubble', desc: 'İstediğin yere sürüklenen tek menü balonu' },
];
export const LAYOUT_IDS = LAYOUT_PROFILES.map((x) => x.id);

export const DEFAULT_SETTINGS = {
  theme: 'system',
  customAccent: null, // '#rrggbb' ya da null (temanın kendi vurgusu)
  startPage: 'home',
  clock: { style: 'stacked', h24: true, seconds: false },
  weather: { city: 'Bafra', lat: 41.5667, lon: 35.9, unit: 'C' }, // Bafra, Samsun
  widgets: { order: DEFAULT_ORDER, hidden: DEFAULT_ORDER.filter((id) => !MAIN_ORDER.includes(id)), locked: false },
  widgetSizes: {}, // { widgetId: '2x2' }
  perf: { metrics: DEFAULT_METRICS, chart: 'none' }, // chart: metrik id | 'cores' | 'none'
  world: ['ist', 'lon', 'nyc', 'tyo'],
  countdown: { label: '', date: '' }, // boşsa yılbaşı
  favorites: ['copy', 'paste', 'show_desktop', 'tool_shot', 'app_chrome', 'app_spotify', 'lock', 'alt_tab'],
  dim: { after: 0, level: 0.6 }, // after: dakika (0 = kapalı)
  ui: { orientation: 'auto', tileSize: 'normal', railLabels: true, railOpen: true, headerStats: true, haptics: true, sounds: true, layoutProfile: 'classic', bubble: { x: 0.93, y: 0.66 } },
  // railLabels: true = simge + isim, false = yalnızca simge · railOpen: sağ menü açık mı
  profile: null, // seçili düzen profili id'si (null = özel / profilsiz)
  railHidden: [], // sağ menüde gizlenen hazır sayfa anahtarları (özel sekmeler ve Ayarlar asla gizlenmez)
  railOrder: [], // sağ menüdeki sayfa anahtarlarının sırası (boşsa varsayılan)
  pageItems: {}, // { sayfaAnahtarı: [tuş id'leri] } — hazır menülerde kaldırılan/yeniden sıralanan tuşlar
  statsMs: 3000,
};

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const uniq = (list, known) =>
  (Array.isArray(list) ? list : []).filter((id, i, a) => known.includes(id) && a.indexOf(id) === i);

/* Sunucudan gelen (eksik/bozuk olabilen) ayarı varsayılanlarla birleştirir */
export function mergeSettings(saved) {
  const d = DEFAULT_SETTINGS;
  const s = obj(saved);
  const w = obj(s.widgets);
  const known = WIDGETS.map((x) => x.id);
  const order = uniq(w.order, known);
  const hidden = uniq(w.hidden, known);
  known.forEach((id) => {
    if (order.includes(id)) return;
    order.push(id);
    // daha önce hiç görülmemiş yeni widget'lar ekranı doldurmasın
    if (WIDGET_MAP[id].extra && !hidden.includes(id)) hidden.push(id);
  });

  const sizes = {};
  Object.entries(obj(s.widgetSizes)).forEach(([id, v]) => {
    if (WIDGET_MAP[id] && WIDGET_MAP[id].sizes.includes(v)) sizes[id] = v;
  });

  const perf = obj(s.perf);
  const clock = { ...d.clock, ...obj(s.clock) };
  if (!CLOCK_STYLES.some((c) => c.id === clock.style)) clock.style = d.clock.style;
  const cityIds = WORLD_CITIES.map((c) => c.id);

  return {
    ...d,
    ...s,
    theme: THEMES[s.theme] ? s.theme : d.theme,
    customAccent: /^#[0-9a-f]{6}$/i.test(s.customAccent || '') ? s.customAccent : null,
    clock,
    weather: { ...d.weather, ...obj(s.weather) },
    widgets: { order, hidden, locked: !!w.locked },
    widgetSizes: sizes,
    perf: {
      metrics: Array.isArray(perf.metrics) ? uniq(perf.metrics, METRIC_IDS) : d.perf.metrics,
      chart: [...METRIC_IDS, 'cores', 'none'].includes(perf.chart) ? perf.chart : d.perf.chart,
    },
    world: Array.isArray(s.world) ? uniq(s.world, cityIds) : d.world,
    countdown: { ...d.countdown, ...obj(s.countdown) },
    favorites: Array.isArray(s.favorites) ? s.favorites.filter((x) => typeof x === 'string') : d.favorites,
    dim: { ...d.dim, ...obj(s.dim) },
    ui: (() => {
      const u = { ...d.ui, ...obj(s.ui) };
      if (!LAYOUT_IDS.includes(u.layoutProfile)) u.layoutProfile = d.ui.layoutProfile;
      const bb = obj(u.bubble);
      const bx = Number(bb.x);
      const by = Number(bb.y);
      u.bubble = { x: bx >= 0 && bx <= 1 ? bx : d.ui.bubble.x, y: by >= 0 && by <= 1 ? by : d.ui.bubble.y };
      return u;
    })(),
    statsMs: [2000, 3000, 5000, 10000].includes(s.statsMs) ? s.statsMs : d.statsMs,
    profile: typeof s.profile === 'string' && PROFILE_MAP[s.profile] ? s.profile : null,
    railHidden: Array.isArray(s.railHidden) ? uniq(s.railHidden, RAIL_KEYS) : [],
    railOrder: Array.isArray(s.railOrder)
      ? s.railOrder.filter((x, i, a) => typeof x === 'string' && a.indexOf(x) === i)
      : [],
    pageItems: Object.fromEntries(
      Object.entries(obj(s.pageItems))
        .filter(([, v]) => Array.isArray(v))
        .map(([k, v]) => [k, v.filter((x) => typeof x === 'string')])
    ),
  };
}

/* "Düzeni sıfırla": yalnızca Saat, Tarih, Hava, PC Performansı açık kalır; diğer tüm widget'lar gizlenir (Widget ekle'den geri eklenir). Sıra, boyutlar ve ilgili varsayılanlar sıfırlanır; kilit durumu korunur */
export function resetLayout(p) {
  const d = DEFAULT_SETTINGS;
  return {
    ...p,
    widgets: { order: [...d.widgets.order], hidden: [...d.widgets.hidden], locked: !!(p.widgets && p.widgets.locked) },
    widgetSizes: {},
    clock: { ...p.clock, style: d.clock.style },
    weather: { ...p.weather, city: d.weather.city, lat: d.weather.lat, lon: d.weather.lon },
    perf: { metrics: [...d.perf.metrics], chart: d.perf.chart },
  };
}


/* ------------------------------------------------------------------ */
/*  Sağ menüdeki hazır sayfalar (App.js PAGES ile aynı anahtarlar)      */
/* ------------------------------------------------------------------ */
export const RAIL_PAGES = [
  { key: 'media', title: 'Çalıyor', icon: 'musical-notes' },
  { key: 'search', title: 'Ara', icon: 'search' },
  { key: 'mediaplus', title: 'Medya', icon: 'play-circle-outline' },
  { key: 'time', title: 'Zaman', icon: 'timer-outline' },
  { key: 'system', title: 'Sistem', icon: 'hardware-chip-outline' },
  { key: 'windows', title: 'Windows', icon: 'logo-windows' },
  { key: 'window', title: 'Pencere', icon: 'browsers-outline' },
  { key: 'edit', title: 'Düzenle', icon: 'create-outline' },
  { key: 'keys', title: 'Tuşlar', icon: 'keypad-outline' },
  { key: 'browser', title: 'Tarayıcı', icon: 'globe-outline' },
  { key: 'apps', title: 'Uygulamalar', icon: 'apps-outline' },
  { key: 'folders', title: 'Klasörler', icon: 'folder-outline' },
  { key: 'settings', title: 'Windows Ayarları', icon: 'cog-outline' },
  { key: 'info', title: 'Bilgi', icon: 'information-circle-outline' },
  { key: 'present', title: 'Sunum', icon: 'easel-outline' },
  { key: 'mouse', title: 'Fare', icon: 'locate-outline' },
  { key: 'code', title: 'VS Code', icon: 'code-slash-outline' },
];
export const RAIL_KEYS = RAIL_PAGES.map((p) => p.key);

/* ------------------------------------------------------------------ */
/*  Düzen profilleri                                                   */
/*  widgets = görünür widget'lar [id, boyut] — ızgaraya bu sırayla      */
/*            yerleşir (4 sütun); listede olmayan widget'lar gizlenir   */
/*  rail    = sağ menüde AÇIK kalan sayfalar (bu sırayla); gerisi gizli */
/* ------------------------------------------------------------------ */
export const PROFILES = [
  {
    id: 'game', title: 'Oyun', icon: 'game-controller-outline',
    desc: 'PC performansı, müzik ve hızlı kontrol',
    widgets: [['perf', '2x2'], ['clock', '2x2'], ['media', '2x1'], ['quick', '2x1']],
    rail: ['media', 'mediaplus', 'system', 'window', 'keys', 'apps', 'mouse'],
  },
  {
    id: 'code', title: 'Kodlama (VS Code)', icon: 'code-slash-outline',
    desc: 'VS Code, düzenleme ve sistem takibi',
    widgets: [['clock', '2x2'], ['date', '1x1'], ['perf', '2x1'], ['timer', '1x1'], ['quick', '2x1']],
    rail: ['code', 'edit', 'keys', 'window', 'browser', 'apps', 'info'],
  },
  {
    id: 'present', title: 'Sunum', icon: 'easel-outline',
    desc: 'Sade ekran, sunum kumandası',
    widgets: [['clock', '2x2'], ['timer', '2x2'], ['system', '2x1'], ['quick', '2x1']],
    rail: ['present', 'window', 'system', 'media', 'mediaplus'],
  },
  {
    id: 'media', title: 'Medya ve Müzik', icon: 'musical-notes-outline',
    desc: 'Müzik, ses ve hızlı kontrol',
    widgets: [['media', '3x2'], ['clock', '1x1'], ['weather', '1x1'], ['quick', '4x1']],
    rail: ['media', 'mediaplus', 'search', 'apps', 'system'],
  },
  {
    id: 'focus', title: 'Çalışma / Odak', icon: 'hourglass-outline',
    desc: 'Pomodoro ve dikkat dağıtmayan ekran',
    widgets: [['timer', '2x2'], ['clock', '2x1'], ['date', '1x1'], ['system', '1x1']],
    rail: ['time', 'edit', 'browser', 'apps', 'info'],
  },
  {
    id: 'power', title: 'Tam Kontrol', icon: 'rocket-outline',
    desc: 'Tüm widget\u2019lar ve tüm menüler açık',
    widgets: 'all',
    rail: RAIL_KEYS,
  },
  {
    id: 'minimal', title: 'Minimal / Sade', icon: 'remove-circle-outline',
    desc: 'Saat, tarih ve müzik',
    widgets: [['clock', '2x2'], ['media', '2x1'], ['date', '2x1']],
    rail: ['media', 'search', 'time', 'system'],
  },
  {
    id: 'remote', title: 'Uzak Masaüstü / Fare', icon: 'desktop-outline',
    desc: 'Fare, tuşlar ve pencere kontrolü',
    widgets: [['clock', '2x2'], ['perf', '2x2'], ['system', '2x1'], ['quick', '2x1']],
    rail: ['mouse', 'keys', 'window', 'windows', 'system', 'info'],
  },
  {
    id: 'browse', title: 'Tarayıcı ve Araştırma', icon: 'globe-outline',
    desc: 'Tarayıcı, arama ve takvim',
    widgets: [['calendar', '2x2'], ['clock', '2x1'], ['weather', '1x1'], ['media', '1x1']],
    rail: ['browser', 'edit', 'search', 'apps', 'folders'],
  },
  {
    id: 'study', title: 'Ders / Not Alma', icon: 'school-outline',
    desc: 'Takvim, zamanlayıcı ve not araçları',
    widgets: [['calendar', '2x2'], ['clock', '2x1'], ['date', '1x1'], ['timer', '1x1'], ['weather', '2x1']],
    rail: ['edit', 'browser', 'folders', 'time', 'apps'],
  },
];
export const PROFILE_MAP = PROFILES.reduce((m, x) => ((m[x.id] = x), m), {});

/* Profili uygular: widget düzeni/boyutları + sağ menü sırası/görünürlüğü.
   Özel sekmeler (customTabs) ayrı saklanır, buradan etkilenmez; sağ menüde görünür kalır.
   Kilit durumu, saat/hava/PC ayarları ve tuş düzenleri (pageItems) korunur. */
export function applyProfile(p, id) {
  const pr = PROFILE_MAP[id];
  if (!pr) return p;
  const all = WIDGETS.map((w) => w.id);
  const shown = pr.widgets === 'all'
    ? [...MAIN_ORDER, ...all.filter((x) => !MAIN_ORDER.includes(x))].map((x) => [x, null])
    : pr.widgets.filter(([x]) => WIDGET_MAP[x]);
  const ids = shown.map(([x]) => x);
  const sizes = {};
  shown.forEach(([x, sz]) => { if (sz && WIDGET_MAP[x].sizes.includes(sz)) sizes[x] = sz; });
  // önceki sıradaki özel sekme anahtarlarını koru (hazır olmayanlar)
  const custom = (p.railOrder || []).filter((k) => !RAIL_KEYS.includes(k) && k !== 'prefs');
  return {
    ...p,
    profile: id,
    widgets: { order: [...ids, ...all.filter((x) => !ids.includes(x))], hidden: all.filter((x) => !ids.includes(x)), locked: !!(p.widgets && p.widgets.locked) },
    widgetSizes: sizes,
    railOrder: [...pr.rail, ...custom],
    railHidden: RAIL_KEYS.filter((k) => !pr.rail.includes(k)),
  };
}

/* Widget'ın o anki boyutu */
export function sizeOf(id, sizes) {
  const def = WIDGET_MAP[id];
  const v = sizes && sizes[id];
  if (v && def.sizes.includes(v)) {
    const [w, h] = v.split('x').map(Number);
    return { w, h };
  }
  return { w: def.w, h: def.h };
}

/* Izgara yerleşimi: sırayla ilk uygun boşluğa yerleştirir */
export function packLayout(items, cols) {
  const occ = [];
  const ensure = (r) => { while (occ.length <= r) occ.push(new Array(cols).fill(false)); };
  const pos = {};
  let rows = 0;
  items.forEach((it) => {
    const w = Math.min(it.w, cols);
    let placed = false;
    for (let r = 0; !placed; r++) {
      ensure(r + it.h - 1);
      for (let c = 0; c + w <= cols && !placed; c++) {
        let ok = true;
        for (let dr = 0; dr < it.h && ok; dr++) {
          for (let dc = 0; dc < w; dc++) {
            if (occ[r + dr][c + dc]) { ok = false; break; }
          }
        }
        if (ok) {
          for (let dr = 0; dr < it.h; dr++) for (let dc = 0; dc < w; dc++) occ[r + dr][c + dc] = true;
          pos[it.id] = { col: c, row: r, w, h: it.h };
          rows = Math.max(rows, r + it.h);
          placed = true;
        }
      }
    }
  });
  return { pos, rows };
}