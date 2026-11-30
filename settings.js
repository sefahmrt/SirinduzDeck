import { THEMES } from './theme';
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

export const DEFAULT_SETTINGS = {
  theme: 'magenta',
  customAccent: null, // '#rrggbb' ya da null (temanın kendi vurgusu)
  startPage: 'home',
  clock: { style: 'digital', h24: true, seconds: false },
  weather: { city: 'İzmir', lat: 38.4237, lon: 27.1428, unit: 'C' },
  widgets: { order: WIDGETS.map((w) => w.id), hidden: WIDGETS.filter((w) => w.extra).map((w) => w.id), locked: false },
  widgetSizes: {}, // { widgetId: '2x2' }
  perf: { metrics: DEFAULT_METRICS, chart: 'cpu' }, // chart: metrik id | 'cores' | 'none'
  world: ['ist', 'lon', 'nyc', 'tyo'],
  countdown: { label: '', date: '' }, // boşsa yılbaşı
  favorites: ['copy', 'paste', 'show_desktop', 'tool_shot', 'app_chrome', 'app_spotify', 'lock', 'alt_tab'],
  dim: { after: 0, level: 0.6 }, // after: dakika (0 = kapalı)
  ui: { tileSize: 'normal', railLabels: true, headerStats: true, haptics: true },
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
    ui: { ...d.ui, ...obj(s.ui) },
    statsMs: [2000, 3000, 5000, 10000].includes(s.statsMs) ? s.statsMs : d.statsMs,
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