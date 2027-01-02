import { THEMES, LEGACY_THEME_ACCENTS, getThemeDefaultAccent, isHex } from '../themes/theme';
import { METRIC_IDS, DEFAULT_METRICS } from './metrics';

const W = (id, title, icon, size, sizes, group, extra = true) => {
  const [w, h] = size.split('x').map(Number);
  const list = sizes.split(' ');
  if (!list.includes('0.5x0.5')) list.unshift('0.5x0.5');
  return { id, title, icon, w, h, sizes: list, group, extra };
};

export const WIDGETS = [
  W('clock', 'Saat', 'time-outline', '2x2', '1x1 2x1 2x2 3x2 4x2', 'Zaman', false),
  W('date', 'Tarih', 'calendar-outline', '1x1', '0.5x0.5 1x1 2x1 2x2', 'Zaman', false),
  W('weather', 'Hava Durumu', 'partly-sunny-outline', '1x1', '1x1 2x1 2x2', 'Hava', false),
  W('perf', 'PC Performansı', 'speedometer-outline', '2x1', '1x1 2x1 1x2 2x2 3x2 4x2 4x3', 'PC', false),
  W('media', 'Çalan Müzik', 'musical-notes-outline', '2x1', '1x1 2x1 2x2 3x2 4x1', 'Medya', false),
  W('quick', 'Hızlı Kontrol', 'flash-outline', '2x1', '1x1 2x1 2x2 4x1', 'Kontrol', false),
  W('timer', 'Zamanlayıcı', 'timer-outline', '1x1', '0.5x0.5 1x1 2x1 2x2', 'Zaman', false),
  W('system', 'Sistem', 'hardware-chip-outline', '1x1', '1x1 2x1 2x2', 'PC', false),
  W('calendar', 'Takvim', 'grid-outline', '2x2', '1x1 2x1 2x2 3x2', 'Zaman', false),
  W('world', 'Dünya Saatleri', 'earth-outline', '2x1', '1x1 2x1 2x2 4x1', 'Zaman'),
  W('progress', 'Zaman İlerlemesi', 'hourglass-outline', '2x1', '1x1 2x1 2x2', 'Zaman'),
  W('countdown', 'Geri Sayım', 'gift-outline', '1x1', '1x1 2x1 2x2', 'Zaman'),
  W('moon', 'Ay Evresi', 'moon-outline', '1x1', '1x1 2x1 2x2', 'Zaman'),
  W('greeting', 'Selamlama', 'hand-right-outline', '2x1', '2x1 2x2 4x1', 'Zaman'),
  W('forecast', 'Günlük Tahmin', 'calendar-number-outline', '2x1', '2x1 2x2 3x2 4x1', 'Hava'),
  W('hourly', 'Saatlik Tahmin', 'stats-chart-outline', '2x1', '2x1 2x2 3x1 4x1', 'Hava'),
  W('sun', 'Gün Doğumu / Batımı', 'sunny-outline', '2x1', '1x1 2x1 2x2', 'Hava'),
  W('wxdetail', 'Hava Ayrıntıları', 'water-outline', '2x1', '1x1 2x1 2x2', 'Hava'),
  W('cpu', 'İşlemci', 'speedometer-outline', '1x1', '1x1 2x1 2x2', 'PC'),
  W('ram', 'Bellek (RAM)', 'hardware-chip-outline', '1x1', '1x1 2x1 2x2', 'PC'),
  W('gpu', 'Ekran Kartı', 'cube-outline', '1x1', '1x1 2x1 2x2', 'PC'),
  W('network', 'Ağ Hızı', 'swap-vertical-outline', '2x1', '1x1 2x1 2x2', 'PC'),
  W('storage', 'Diskler', 'server-outline', '2x1', '1x1 2x1 2x2', 'PC'),
  W('battery', 'Pil', 'battery-half-outline', '1x1', '0.5x0.5 1x1 2x1', 'PC'),
  W('batteryHub', 'Pil Merkezi', 'battery-charging-outline', '2x1', '0.5x0.5 1x1 2x1 1x2 2x2 3x2 4x1 4x2', 'PC'),
  W('procs', 'En Çok Kullananlar', 'list-outline', '2x2', '2x1 2x2 3x2', 'PC'),
  W('volume', 'Ses Kontrolü', 'volume-high-outline', '2x1', '1x1 2x1 2x2', 'Kontrol'),
  W('power', 'Güç', 'power-outline', '1x1', '1x1 2x1 2x2 4x1', 'Kontrol'),
  W('apps', 'Uygulama Başlat', 'apps-outline', '2x1', '1x1 2x1 2x2 4x1 4x2', 'Kontrol'),
  W('shortcuts', 'Favori Komutlar', 'star-outline', '2x1', '1x1 2x1 2x2 3x2 4x1 4x2', 'Kontrol'),
  W('shortcut', 'Kısayol', 'rocket-outline', '1x1', '0.5x0.5 1x1 2x1 2x2', 'Kontrol'),
  W('clipboard', 'Pano Senkron', 'clipboard-outline', '1x1', '0.5x0.5 1x1 2x1 2x2', 'Kontrol'),
  W('recents', 'Son Kullanılanlar', 'refresh-circle-outline', '2x1', '1x1 2x1 2x2 4x1', 'Kontrol'),
  W('youtube', 'YouTube Kumandası', 'logo-youtube', '2x1', '1x1 2x1 2x2', 'Medya'),
];
export const WIDGET_MAP = WIDGETS.reduce((m, w) => ((m[w.id] = w), m), {});
export const isShortcutWidget = (id) => id === 'shortcut' || (typeof id === 'string' && id.startsWith('shortcut_'));
export const widgetDef = (id) => (isShortcutWidget(id) ? WIDGET_MAP.shortcut : WIDGET_MAP[id]);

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

const MAIN_ORDER = ['clock', 'date', 'weather', 'perf'];
const DEFAULT_ORDER = [...MAIN_ORDER, ...WIDGETS.map((w) => w.id).filter((id) => !MAIN_ORDER.includes(id))];

export const LAYOUT_PROFILES = [
  { id: 'klasik', title: 'Klasik', icon: 'tablet-portrait-outline', pv: 'klasik', desc: 'Üst başlık, alt sekme çubuğu (yatayda kenar menü) ve sade sistem arayüzü' },
  { id: 'classic', title: 'Sağ Menü (Standart)', icon: 'apps-outline', pv: 'right', desc: 'İçerik solda, sabit menü sağda' },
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

export const DECK_GRID_PRESETS = [
  { id: '2x4', cols: 2, rows: 4, label: '2×4', name: 'Büyük' },
  { id: '3x6', cols: 3, rows: 6, label: '3×6', name: 'Standart' },
  { id: '4x8', cols: 4, rows: 8, label: '4×8', name: 'Kompakt' },
];

export const DECK_SLOT_KINDS = ['cmd', 'macro', 'shortcut', 'page', 'timer', 'widget'];
const DECK_ICON_SETS = ['ion', 'mci', 'feather', 'fa5'];

export const DEFAULT_DECK_PAGES = [
  {
    id: 'deck_general',
    name: 'Genel',
    cols: 3,
    rows: 6,
    slots: {
      '0': { kind: 'cmd', refId: 'copy', label: 'Kopyala', icon: 'copy-outline', iconSet: 'ion', color: '#3B82F6', repeat: false },
      '1': { kind: 'cmd', refId: 'paste', label: 'Yapıştır', icon: 'clipboard-outline', iconSet: 'ion', color: '#6366F1', repeat: false },
      '2': { kind: 'cmd', refId: 'tool_shot', label: 'Ekran Görüntüsü', icon: 'camera-outline', iconSet: 'ion', color: '#10B981', repeat: false },
      '3': { kind: 'cmd', refId: 'alt_tab', label: 'Pencere Değiş', icon: 'albums-outline', iconSet: 'ion', color: '#0EA5E9', repeat: false },
      '4': { kind: 'cmd', refId: 'show_desktop', label: 'Masaüstü', icon: 'desktop-outline', iconSet: 'ion', color: '#8B5CF6', repeat: false },
      '5': { kind: 'cmd', refId: 'lock', label: 'Kilitle', icon: 'lock-closed-outline', iconSet: 'ion', color: '#F59E0B', repeat: false },
      '6': { kind: 'cmd', refId: 'app_chrome', label: 'Chrome', icon: 'globe-outline', iconSet: 'ion', color: '#38BDF8', repeat: false },
      '7': { kind: 'cmd', refId: 'app_spotify', label: 'Spotify', icon: 'musical-notes-outline', iconSet: 'ion', color: '#22C55E', repeat: false },
      '8': { kind: 'timer', refId: 'pomodoro', label: 'Zamanlayıcı', icon: 'timer-outline', iconSet: 'ion', color: '#EC4899', repeat: false },
      '12': { kind: 'page', refId: 'deck_media', label: 'Medya & Sistem', icon: 'layers-outline', iconSet: 'ion', color: '#A855F7', repeat: false },
    },
  },
  {
    id: 'deck_media',
    name: 'Medya & Sistem',
    cols: 3,
    rows: 6,
    slots: {
      '0': { kind: 'cmd', refId: 'prev', label: 'Önceki', icon: 'play-skip-back-outline', iconSet: 'ion', color: '#38BDF8', repeat: false },
      '1': { kind: 'cmd', refId: 'play_pause', label: 'Oynat / Duraklat', icon: 'play-outline', iconSet: 'ion', color: '#22C55E', repeat: false },
      '2': { kind: 'cmd', refId: 'next', label: 'Sonraki', icon: 'play-skip-forward-outline', iconSet: 'ion', color: '#38BDF8', repeat: false },
      '3': { kind: 'cmd', refId: 'vol_down5', label: 'Ses Kıs', icon: 'volume-low-outline', iconSet: 'ion', color: '#F59E0B', repeat: true },
      '4': { kind: 'cmd', refId: 'tool_mute', label: 'Sessize Al', icon: 'volume-mute-outline', iconSet: 'ion', color: '#EF4444', repeat: false },
      '5': { kind: 'cmd', refId: 'vol_up5', label: 'Ses Aç', icon: 'volume-high-outline', iconSet: 'ion', color: '#F59E0B', repeat: true },
      '6': { kind: 'cmd', refId: 'monitor_off', label: 'Ekranı Kapat', icon: 'desktop-outline', iconSet: 'ion', color: '#EC4899', repeat: false },
      '7': { kind: 'cmd', refId: 'app_taskmgr', label: 'Görev Yön.', icon: 'speedometer-outline', iconSet: 'ion', color: '#6366F1', repeat: false },
      '8': { kind: 'cmd', refId: 'sleep', label: 'Uyku', icon: 'moon-outline', iconSet: 'ion', color: '#8B5CF6', repeat: false },
      '9': { kind: 'page', refId: 'deck_general', label: 'Genel Sayfa', icon: 'grid-outline', iconSet: 'ion', color: '#3B82F6', repeat: false },
    },
  },
];

const cloneDefaultDeckPages = () =>
  DEFAULT_DECK_PAGES.map((page) => ({
    ...page,
    slots: Object.fromEntries(Object.entries(page.slots).map(([k, v]) => [k, { ...v }])),
  }));

const sanitizeWidgetConfig = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  Object.entries(raw).forEach(([k, v]) => {
    if (typeof k !== 'string' || !k || k.length > 64) return;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
      out[k] = v;
    } else if (Array.isArray(v)) {
      out[k] = v.filter(
        (item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
      );
    } else if (v && typeof v === 'object') {
      const nested = {};
      Object.entries(v).forEach(([nk, nv]) => {
        if (
          typeof nk === 'string' &&
          nk &&
          nk.length <= 64 &&
          (typeof nv === 'string' || typeof nv === 'number' || typeof nv === 'boolean' || nv === null)
        ) {
          nested[nk] = nv;
        }
      });
      out[k] = nested;
    }
  });
  return out;
};

const sanitizeDeckSlot = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const kind = DECK_SLOT_KINDS.includes(raw.kind) ? raw.kind : 'cmd';
  const refId = typeof raw.refId === 'string' ? raw.refId.slice(0, 500) : '';
  const label = typeof raw.label === 'string' ? raw.label.slice(0, 32) : '';
  const icon = typeof raw.icon === 'string' ? raw.icon.slice(0, 80) : '';
  const iconSet = DECK_ICON_SETS.includes(raw.iconSet) ? raw.iconSet : 'ion';
  const color = typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : null;
  if (kind === 'widget') {
    const rawWidgetType = typeof raw.widgetType === 'string' ? raw.widgetType : refId;
    const widgetType = rawWidgetType && WIDGET_MAP[rawWidgetType] ? rawWidgetType : null;
    if (!widgetType) return null;
    return {
      kind: 'widget',
      refId: refId || widgetType,
      widgetType,
      widgetConfig: sanitizeWidgetConfig(raw.widgetConfig),
      label,
      icon,
      iconSet,
      color,
      repeat: false,
    };
  }
  if (!refId && !label) return null;
  return {
    kind,
    refId,
    label,
    icon,
    iconSet,
    color,
    repeat: Boolean(raw.repeat),
  };
};

const resolveDeckPreset = (colsNum, rowsNum) => {
  const exact = DECK_GRID_PRESETS.find((p) => p.cols === colsNum && p.rows === rowsNum);
  if (exact) return exact;
  if (colsNum === 3 && (rowsNum === 4 || rowsNum === 5)) return DECK_GRID_PRESETS[1];
  if (colsNum === 4 && rowsNum === 6) return DECK_GRID_PRESETS[2];
  return DECK_GRID_PRESETS[1];
};

const sanitizeDeckPages = (rawPages) => {
  if (!Array.isArray(rawPages) || rawPages.length === 0) return cloneDefaultDeckPages();
  const seenIds = new Set();
  const out = [];
  rawPages.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const rawId = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 48) : `deck_page_${idx + 1}`;
    if (seenIds.has(rawId)) return;
    seenIds.add(rawId);
    const colsNum = Number(raw.cols);
    const rowsNum = Number(raw.rows);
    const preset = resolveDeckPreset(colsNum, rowsNum);
    const maxSlots = preset.cols * preset.rows;
    const rawSlots = raw.slots && typeof raw.slots === 'object' && !Array.isArray(raw.slots) ? raw.slots : {};
    const slots = {};
    Object.entries(rawSlots).forEach(([k, v]) => {
      if (!/^\d+$/.test(k)) return;
      const slotIdx = Number(k);
      if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= maxSlots) return;
      const cleaned = sanitizeDeckSlot(v);
      if (cleaned) slots[String(slotIdx)] = cleaned;
    });
    const rawName = typeof raw.name === 'string' ? raw.name.trim().slice(0, 28) : '';
    out.push({
      id: rawId,
      name: rawName || `Sayfa ${out.length + 1}`,
      cols: preset.cols,
      rows: preset.rows,
      slots,
    });
  });
  return out.length > 0 ? out : cloneDefaultDeckPages();
};

export const DEFAULT_SETTINGS = {
  theme: 'system',
  customAccent: null,
  themeAccents: {},
  customBase: null,
  liquidGlass: true,
  startPage: 'home',
  autoHideHomeChrome: true,
  autoArrangeWidgets: true,
  clock: { style: 'stacked', h24: true, seconds: false },
  weather: { city: 'Bafra', lat: 41.5667, lon: 35.9, unit: 'C' },
  widgets: { order: DEFAULT_ORDER, hidden: DEFAULT_ORDER.filter((id) => !MAIN_ORDER.includes(id)), locked: false, positions: {} },
  widgetSizes: {},
  widgetPositions: {},
  perf: { metrics: DEFAULT_METRICS, chart: 'none' },
  batteryHub: {
    refreshIntervalSec: 20,
    displayMode: 'both',
    barStyle: 'line',
    showPhone: true,
    showUnavailable: true,
    showRemainingTime: true,
    maxDevices: 4,
    devicePrefs: {},
  },
  world: ['ist', 'lon', 'nyc', 'tyo'],
  countdown: { label: '', date: '' },
  favorites: ['copy', 'paste', 'show_desktop', 'tool_shot', 'app_chrome', 'app_spotify', 'lock', 'alt_tab'],
  dim: { after: 0, level: 0.6 },
  shortcut: { type: 'cmd', target: '', cmd: null, macroId: null, label: '', icon: '', customIcon: '', toggleMode: false, continuousRepeat: false },
  shortcutsMap: {},
  ui: { orientation: 'auto', scale: 1, tileSize: 'normal', railLabels: true, railOpen: true, headerStats: true, haptics: true, sounds: false, layoutProfile: 'klasik', bubble: { x: 0.93, y: 0.66 } },
  profile: null,
  railHidden: [],
  railOrder: [],
  pageItems: {},
  deckPages: cloneDefaultDeckPages(),
  activeDeckPageId: 'deck_general',
  statsMs: 3000,
};

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const uniq = (list, known) =>
  (Array.isArray(list) ? list : []).filter((id, i, a) => known.includes(id) && a.indexOf(id) === i);

const cleanGridPos = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const gx = Number(raw.gx);
  const gy = Number(raw.gy);
  if (!Number.isFinite(gx) || !Number.isFinite(gy) || gx < 0 || gy < 0) return null;
  return { gx: Math.round(gx), gy: Math.round(gy) };
};

const sanitizeThemeAccents = (raw) => {
  const out = {};
  Object.entries(obj(raw)).forEach(([id, v]) => {
    if (!THEMES[id]) return;
    if (isHex(v)) out[id] = v.toLowerCase();
  });
  return out;
};

const GLORIOUS_WIRED_PID_MAP = {
  '2011': '2022',
  '2012': '2023',
  '2013': '2024',
  '2014': '2025',
  '2015': '2026',
  '2016': '2027',
  '2017': '2036',
  '2018': '2037',
};

const canonicalizeBatteryDeviceId = (rawId) => {
  const id = String(rawId || '').trim().slice(0, 128);
  const m = /^hid:258a:([0-9a-f]{4})(?::(.+))?$/i.exec(id);
  if (m) {
    const pid = m[1].toLowerCase();
    const mapped = GLORIOUS_WIRED_PID_MAP[pid];
    if (mapped) {
      return m[2] ? `hid:258a:${mapped}:${m[2].toLowerCase()}` : `hid:258a:${mapped}`;
    }
  }
  return id;
};

const batteryDeviceIdPriority = (id) => {
  if (id === 'pc' || id === 'phone' || id.startsWith('hid:') || id.startsWith('bt:') || id.startsWith('xinput:')) return 3;
  if (id.startsWith('cid:')) return 2;
  if (id.startsWith('pnp:')) return 1;
  return 0;
};

const areBatteryCategoriesCompatible = (a, b) => {
  const ca = String(a || '').trim().toLowerCase();
  const cb = String(b || '').trim().toLowerCase();
  if (ca === cb) return true;
  if (ca.startsWith('pc') && cb.startsWith('pc')) return true;
  const generic = new Set(['', 'peripheral', 'other', 'bluetooth']);
  return generic.has(ca) || generic.has(cb);
};

const mergeBatteryPrefEntries = (primary, secondary) => {
  const specificCat = (c) => Boolean(c && c !== 'peripheral' && c !== 'other');
  const specificTr = (t) => Boolean(t && t !== 'other');
  return {
    hidden: Boolean(primary.hidden || secondary.hidden),
    alias: primary.alias || secondary.alias || '',
    lastName: primary.lastName || secondary.lastName || '',
    category: specificCat(primary.category)
      ? primary.category
      : specificCat(secondary.category)
        ? secondary.category
        : primary.category || secondary.category || '',
    transport: specificTr(primary.transport)
      ? primary.transport
      : specificTr(secondary.transport)
        ? secondary.transport
        : primary.transport || secondary.transport || '',
    lowThreshold: primary.lowThreshold !== 20 ? primary.lowThreshold : secondary.lowThreshold,
  };
};

const sanitizeBatteryDevicePrefs = (raw) => {
  const entries = [];
  Object.entries(obj(raw)).forEach(([rawId, entry]) => {
    if (typeof rawId !== 'string') return;
    const id = canonicalizeBatteryDeviceId(rawId);
    if (!id) return;
    const item = obj(entry);
    const hasThreshold = item.lowThreshold !== null && item.lowThreshold !== undefined && item.lowThreshold !== '';
    const rawThreshold = hasThreshold ? Number(item.lowThreshold) : NaN;
    const lowThreshold = Number.isFinite(rawThreshold)
      ? Math.max(1, Math.min(99, Math.round(rawThreshold)))
      : 20;
    const clean = {
      hidden: Boolean(item.hidden),
      alias: typeof item.alias === 'string' ? item.alias.slice(0, 40) : '',
      lastName: typeof item.lastName === 'string' ? item.lastName.trim().slice(0, 80) : '',
      category: typeof item.category === 'string' ? item.category.trim().toLowerCase().slice(0, 32) : '',
      transport: typeof item.transport === 'string' ? item.transport.trim().toLowerCase().slice(0, 32) : '',
      lowThreshold,
    };
    const existingSameIdIdx = entries.findIndex((e) => e.id === id);
    if (existingSameIdIdx >= 0) {
      entries[existingSameIdIdx].data = mergeBatteryPrefEntries(entries[existingSameIdIdx].data, clean);
      return;
    }
    const normName = clean.lastName.toLowerCase();
    if (normName) {
      const dupIdx = entries.findIndex((e) => {
        if ((e.id === 'pc' && id === 'phone') || (e.id === 'phone' && id === 'pc')) return false;
        const otherName = e.data.lastName.toLowerCase();
        return otherName === normName && areBatteryCategoriesCompatible(e.data.category, clean.category);
      });
      if (dupIdx >= 0) {
        const curPrio = batteryDeviceIdPriority(entries[dupIdx].id);
        const newPrio = batteryDeviceIdPriority(id);
        if (newPrio > curPrio) {
          entries[dupIdx] = { id, data: mergeBatteryPrefEntries(clean, entries[dupIdx].data) };
        } else {
          entries[dupIdx].data = mergeBatteryPrefEntries(entries[dupIdx].data, clean);
        }
        return;
      }
    }
    entries.push({ id, data: clean });
  });
  const out = {};
  entries.forEach(({ id, data }) => {
    out[id] = data;
  });
  return out;
};

export function getThemeAccentOverride(settings, themeId) {
  const id = themeId || (settings && settings.theme) || 'system';
  const map = settings && settings.themeAccents && typeof settings.themeAccents === 'object' ? settings.themeAccents : null;
  if (map && isHex(map[id])) return map[id].toLowerCase();
  return null;
}

export function resolveThemeAccent(settings, themeId, scheme) {
  const id = themeId || (settings && settings.theme) || 'system';
  return getThemeAccentOverride(settings, id) || getThemeDefaultAccent(id, scheme);
}

export function mergeSettings(saved) {
  const d = DEFAULT_SETTINGS;
  const s = obj(saved);
  const w = obj(s.widgets);
  const known = WIDGETS.map((x) => x.id);
  const rawOrder = Array.isArray(w.order) ? w.order : [];
  const order = rawOrder.filter((id, i, a) => (known.includes(id) || isShortcutWidget(id)) && a.indexOf(id) === i);
  const hidden = uniq(w.hidden, known);
  known.forEach((id) => {
    if (order.includes(id)) return;
    order.push(id);
    if (WIDGET_MAP[id].extra && !hidden.includes(id)) hidden.push(id);
  });

  const sizes = {};
  Object.entries(obj(s.widgetSizes)).forEach(([id, v]) => {
    const def = widgetDef(id);
    if (def && def.sizes.includes(v)) sizes[id] = v;
  });

  const rawPosSource = { ...obj(w.positions), ...obj(s.widgetPositions) };
  const positions = {};
  Object.entries(rawPosSource).forEach(([id, raw]) => {
    if (!known.includes(id) && !isShortcutWidget(id)) return;
    const item = obj(raw);
    const posPortrait = cleanGridPos(item.posPortrait);
    const posLandscape = cleanGridPos(item.posLandscape);
    if (posPortrait || posLandscape) {
      positions[id] = {
        ...(posPortrait ? { posPortrait } : {}),
        ...(posLandscape ? { posLandscape } : {}),
      };
    }
  });

  const perf = obj(s.perf);
  const bh = obj(s.batteryHub);
  const bhIntervalRaw = Number(bh.refreshIntervalSec);
  const bhInterval = Number.isFinite(bhIntervalRaw)
    ? Math.max(5, Math.min(600, Math.round(bhIntervalRaw)))
    : d.batteryHub.refreshIntervalSec;
  const bhDisplayMode = ['both', 'percent', 'bar'].includes(bh.displayMode)
    ? bh.displayMode
    : d.batteryHub.displayMode;
  const bhBarStyle = ['line', 'ring'].includes(bh.barStyle)
    ? bh.barStyle
    : d.batteryHub.barStyle;
  const bhMaxRaw = Number(bh.maxDevices);
  const bhMax = Number.isFinite(bhMaxRaw) ? Math.max(1, Math.min(12, Math.round(bhMaxRaw))) : d.batteryHub.maxDevices;
  const bhDevicePrefs = sanitizeBatteryDevicePrefs(bh.devicePrefs);
  const clock = { ...d.clock, ...obj(s.clock) };
  if (!CLOCK_STYLES.some((c) => c.id === clock.style)) clock.style = d.clock.style;
  const cityIds = WORLD_CITIES.map((c) => c.id);
  const legacyAccent = LEGACY_THEME_ACCENTS[s.theme];
  const resolvedTheme = legacyAccent ? 'dark' : THEMES[s.theme] ? s.theme : d.theme;
  const hasThemeAccentsMap = Boolean(s.themeAccents && typeof s.themeAccents === 'object' && !Array.isArray(s.themeAccents));
  const themeAccents = hasThemeAccentsMap ? sanitizeThemeAccents(s.themeAccents) : {};
  if (!hasThemeAccentsMap) {
    const legacyCustom = isHex(s.customAccent) ? s.customAccent.toLowerCase() : legacyAccent || null;
    const defaultLight = getThemeDefaultAccent(resolvedTheme, 'light');
    const defaultDark = getThemeDefaultAccent(resolvedTheme, 'dark');
    if (legacyCustom && legacyCustom !== defaultLight && legacyCustom !== defaultDark) {
      themeAccents[resolvedTheme] = legacyCustom;
    }
  }
  const activeCustomAccent = themeAccents[resolvedTheme] || null;
  const sc = obj(s.shortcut);
  const deckPages = sanitizeDeckPages(s.deckPages);
  const activeDeckPageId =
    typeof s.activeDeckPageId === 'string' && deckPages.some((p) => p.id === s.activeDeckPageId)
      ? s.activeDeckPageId
      : deckPages[0].id;

  return {
    ...d,
    ...s,
    autoHideHomeChrome: typeof s.autoHideHomeChrome === 'boolean' ? s.autoHideHomeChrome : d.autoHideHomeChrome,
    autoArrangeWidgets: typeof s.autoArrangeWidgets === 'boolean' ? s.autoArrangeWidgets : d.autoArrangeWidgets,
    theme: resolvedTheme,
    customAccent: activeCustomAccent,
    themeAccents,
    customBase: isHex(s.customBase) ? s.customBase.toLowerCase() : null,
    liquidGlass: typeof s.liquidGlass === 'boolean' ? s.liquidGlass : d.liquidGlass,
    shortcut: {
      type: sc.type === 'open_target' ? 'open_target' : sc.type === 'macro' ? 'macro' : 'cmd',
      target: typeof sc.target === 'string' ? sc.target.slice(0, 500) : '',
      cmd: typeof sc.cmd === 'string' && sc.cmd ? sc.cmd : null,
      macroId: typeof sc.macroId === 'string' && sc.macroId ? sc.macroId : null,
      label: typeof sc.label === 'string' ? sc.label.slice(0, 18) : '',
      icon: typeof sc.icon === 'string' ? sc.icon : '',
      customIcon: typeof sc.customIcon === 'string' ? sc.customIcon : '',
      toggleMode: Boolean(sc.toggleMode),
      continuousRepeat: Boolean(sc.continuousRepeat),
    },
    shortcutsMap: (() => {
      const out = {};
      Object.entries(obj(s.shortcutsMap)).forEach(([id, raw]) => {
        if (!isShortcutWidget(id) || id === 'shortcut') return;
        const item = obj(raw);
        out[id] = {
          type: item.type === 'open_target' ? 'open_target' : item.type === 'macro' ? 'macro' : 'cmd',
          target: typeof item.target === 'string' ? item.target.slice(0, 500) : '',
          cmd: typeof item.cmd === 'string' && item.cmd ? item.cmd : null,
          macroId: typeof item.macroId === 'string' && item.macroId ? item.macroId : null,
          label: typeof item.label === 'string' ? item.label.slice(0, 18) : '',
          icon: typeof item.icon === 'string' ? item.icon : '',
          customIcon: typeof item.customIcon === 'string' ? item.customIcon : '',
          toggleMode: Boolean(item.toggleMode),
          continuousRepeat: Boolean(item.continuousRepeat),
        };
      });
      return out;
    })(),
    clock,
    weather: { ...d.weather, ...obj(s.weather) },
    widgets: { order, hidden, locked: !!w.locked, positions },
    widgetSizes: sizes,
    widgetPositions: positions,
    perf: {
      metrics: Array.isArray(perf.metrics) ? uniq(perf.metrics, METRIC_IDS) : d.perf.metrics,
      chart: [...METRIC_IDS, 'cores', 'none'].includes(perf.chart) ? perf.chart : d.perf.chart,
    },
    batteryHub: {
      refreshIntervalSec: bhInterval,
      displayMode: bhDisplayMode,
      barStyle: bhBarStyle,
      showPhone: typeof bh.showPhone === 'boolean' ? bh.showPhone : d.batteryHub.showPhone,
      showUnavailable: typeof bh.showUnavailable === 'boolean' ? bh.showUnavailable : d.batteryHub.showUnavailable,
      showRemainingTime: typeof bh.showRemainingTime === 'boolean' ? bh.showRemainingTime : d.batteryHub.showRemainingTime,
      maxDevices: bhMax,
      devicePrefs: bhDevicePrefs,
    },
    world: Array.isArray(s.world) ? uniq(s.world, cityIds) : d.world,
    countdown: { ...d.countdown, ...obj(s.countdown) },
    favorites: Array.isArray(s.favorites) ? s.favorites.filter((x) => typeof x === 'string') : d.favorites,
    dim: { ...d.dim, ...obj(s.dim) },
    ui: (() => {
      const u = { ...d.ui, ...obj(s.ui) };
      if (!LAYOUT_IDS.includes(u.layoutProfile)) u.layoutProfile = d.ui.layoutProfile;
      u.sounds = typeof u.sounds === 'boolean' ? u.sounds : d.ui.sounds;
      const scl = Number(u.scale);
      u.scale = scl >= 0.8 && scl <= 1.2 ? scl : 1;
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
    deckPages,
    activeDeckPageId,
  };
}

export function resetLayout(p) {
  const d = DEFAULT_SETTINGS;
  return {
    ...p,
    widgets: { order: [...d.widgets.order], hidden: [...d.widgets.hidden], locked: !!(p.widgets && p.widgets.locked), positions: {} },
    widgetSizes: {},
    widgetPositions: {},
    clock: { ...p.clock, style: d.clock.style },
    weather: { ...p.weather, city: d.weather.city, lat: d.weather.lat, lon: d.weather.lon },
    perf: { metrics: [...d.perf.metrics], chart: d.perf.chart },
  };
}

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
    desc: 'Tüm widget’lar ve tüm menüler açık',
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
  const custom = (p.railOrder || []).filter((k) => !RAIL_KEYS.includes(k) && k !== 'prefs');
  return {
    ...p,
    profile: id,
    widgets: { order: [...ids, ...all.filter((x) => !ids.includes(x))], hidden: all.filter((x) => !ids.includes(x)), locked: !!(p.widgets && p.widgets.locked), positions: {} },
    widgetSizes: sizes,
    widgetPositions: {},
    railOrder: [...pr.rail, ...custom],
    railHidden: RAIL_KEYS.filter((k) => !pr.rail.includes(k)),
  };
}

export function sizeOf(id, sizes) {
  const def = widgetDef(id);
  const v = sizes && sizes[id];
  if (v && def.sizes.includes(v)) {
    const [w, h] = v.split('x').map(Number);
    return { w, h };
  }
  return { w: def.w, h: def.h };
}

export function packHalfLayout(items, totalHalfCols) {
  const hCols = Math.max(2, totalHalfCols);
  const occ = [];
  const ensure = (r) => {
    while (occ.length <= r) occ.push(new Array(hCols).fill(false));
  };
  const slots = {};
  let maxHalfRows = 0;
  items.forEach((it) => {
    const gw = Math.min(hCols, Math.max(1, it.gw));
    const gh = Math.max(1, it.gh);
    let placed = false;
    for (let gy = 0; !placed; gy++) {
      ensure(gy + gh - 1);
      for (let gx = 0; gx + gw <= hCols && !placed; gx++) {
        let ok = true;
        for (let dy = 0; dy < gh && ok; dy++) {
          for (let dx = 0; dx < gw; dx++) {
            if (occ[gy + dy][gx + dx]) {
              ok = false;
              break;
            }
          }
        }
        if (ok) {
          for (let dy = 0; dy < gh; dy++) {
            for (let dx = 0; dx < gw; dx++) {
              occ[gy + dy][gx + dx] = true;
            }
          }
          slots[it.id] = { gx, gy, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
          maxHalfRows = Math.max(maxHalfRows, gy + gh);
          placed = true;
        }
      }
    }
  });
  return { slots, maxHalfRows };
}

const slotsOverlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

export function findNearestFreeSlot(placedList, targetGx, targetGy, gw, gh, totalHalfCols) {
  const hCols = Math.max(2, totalHalfCols);
  const clampedGx = Math.max(0, Math.min(hCols - gw, targetGx));
  const clampedGy = Math.max(0, targetGy);
  const isFree = (gx, gy) => {
    for (let i = 0; i < placedList.length; i++) {
      const p = placedList[i];
      if (slotsOverlap(gx, gy, gw, gh, p.gx, p.gy, p.gw, p.gh)) return false;
    }
    return true;
  };
  if (isFree(clampedGx, clampedGy)) return { gx: clampedGx, gy: clampedGy };

  let maxBottom = clampedGy;
  for (let i = 0; i < placedList.length; i++) {
    maxBottom = Math.max(maxBottom, placedList[i].gy + placedList[i].gh);
  }
  const searchLimitY = maxBottom + gh + 4;
  let best = null;
  let bestDist = Infinity;
  for (let gy = 0; gy <= searchLimitY; gy++) {
    for (let gx = 0; gx + gw <= hCols; gx++) {
      if (!isFree(gx, gy)) continue;
      const dist = (gx - clampedGx) * (gx - clampedGx) + (gy - clampedGy) * (gy - clampedGy);
      if (dist < bestDist) {
        bestDist = dist;
        best = { gx, gy };
      }
    }
  }
  return best || { gx: 0, gy: maxBottom };
}

export function resolveFreeLayout(items, savedPositions, orientKey, totalHalfCols) {
  const hCols = Math.max(2, totalHalfCols);
  const { slots: packedSlots } = packHalfLayout(items, hCols);
  const posMap = obj(savedPositions);
  const slots = {};
  const placed = [];
  let maxHalfRows = 0;

  items.forEach((it) => {
    const entry = posMap[it.id];
    const saved = entry && entry[orientKey];
    if (!saved) return;
    const gw = Math.min(hCols, Math.max(1, it.gw));
    const gh = Math.max(1, it.gh);
    const chosen = findNearestFreeSlot(placed, saved.gx, saved.gy, gw, gh, hCols);
    const slot = { id: it.id, gx: chosen.gx, gy: chosen.gy, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
    slots[it.id] = slot;
    placed.push(slot);
    maxHalfRows = Math.max(maxHalfRows, chosen.gy + gh);
  });

  items.forEach((it) => {
    if (slots[it.id]) return;
    const gw = Math.min(hCols, Math.max(1, it.gw));
    const gh = Math.max(1, it.gh);
    const fallback = packedSlots[it.id] || { gx: 0, gy: maxHalfRows };
    const chosen = findNearestFreeSlot(placed, fallback.gx, fallback.gy, gw, gh, hCols);
    const slot = { id: it.id, gx: chosen.gx, gy: chosen.gy, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
    slots[it.id] = slot;
    placed.push(slot);
    maxHalfRows = Math.max(maxHalfRows, chosen.gy + gh);
  });

  return { slots, maxHalfRows };
}

export function packLayout(items, cols) {
  const hCols = cols * 2;
  const occ = [];
  const ensure = (r) => { while (occ.length <= r) occ.push(new Array(hCols).fill(false)); };
  const pos = {};
  let rows = 0;
  items.forEach((it) => {
    const w = Math.min(it.w, cols);
    const hw = Math.max(1, Math.round(w * 2));
    const hh = Math.max(1, Math.round(it.h * 2));
    let placed = false;
    for (let r = 0; !placed; r++) {
      ensure(r + hh - 1);
      for (let c = 0; c + hw <= hCols && !placed; c++) {
        let ok = true;
        for (let dr = 0; dr < hh && ok; dr++) {
          for (let dc = 0; dc < hw; dc++) {
            if (occ[r + dr][c + dc]) { ok = false; break; }
          }
        }
        if (ok) {
          for (let dr = 0; dr < hh; dr++) for (let dc = 0; dc < hw; dc++) occ[r + dr][c + dc] = true;
          pos[it.id] = { col: c / 2, row: r / 2, w, h: it.h };
          rows = Math.max(rows, (r + hh) / 2);
          placed = true;
        }
      }
    }
  });
  return { pos, rows };
}
