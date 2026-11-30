import { THEMES } from './theme';

/* Ana ekran widget'ları: w/h = ızgarada kapladığı hücre sayısı */
export const WIDGETS = [
  { id: 'clock', title: 'Saat', icon: 'time-outline', w: 2, h: 2 },
  { id: 'date', title: 'Tarih', icon: 'calendar-outline', w: 1, h: 1 },
  { id: 'weather', title: 'Hava Durumu', icon: 'partly-sunny-outline', w: 1, h: 1 },
  { id: 'perf', title: 'PC Performansı', icon: 'speedometer-outline', w: 2, h: 1 },
  { id: 'media', title: 'Çalan Müzik', icon: 'musical-notes-outline', w: 2, h: 1 },
  { id: 'quick', title: 'Hızlı Kontrol', icon: 'flash-outline', w: 2, h: 1 },
  { id: 'timer', title: 'Zamanlayıcı', icon: 'timer-outline', w: 1, h: 1 },
  { id: 'system', title: 'Sistem', icon: 'hardware-chip-outline', w: 1, h: 1 },
  { id: 'calendar', title: 'Takvim', icon: 'grid-outline', w: 2, h: 2 },
];
export const WIDGET_MAP = WIDGETS.reduce((m, w) => ((m[w.id] = w), m), {});

export const DEFAULT_SETTINGS = {
  theme: 'magenta',
  customAccent: null, // '#rrggbb' ya da null (temanın kendi vurgusu)
  startPage: 'home',
  clock: { style: 'digital', h24: true, seconds: false }, // digital | stacked | analog
  weather: { city: 'İzmir', lat: 38.4237, lon: 27.1428, unit: 'C' },
  widgets: { order: WIDGETS.map((w) => w.id), hidden: [], locked: false },
  dim: { after: 0, level: 0.6 }, // after: dakika (0 = kapalı)
  ui: { tileSize: 'normal', railLabels: true, headerStats: true, haptics: true },
  statsMs: 3000,
};

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/* Sunucudan gelen (eksik/bozuk olabilen) ayarı varsayılanlarla birleştirir */
export function mergeSettings(saved) {
  const d = DEFAULT_SETTINGS;
  const s = obj(saved);
  const w = obj(s.widgets);
  const known = WIDGETS.map((x) => x.id);
  const order = (Array.isArray(w.order) ? w.order : []).filter((id, i, a) => known.includes(id) && a.indexOf(id) === i);
  known.forEach((id) => { if (!order.includes(id)) order.push(id); });
  const hidden = (Array.isArray(w.hidden) ? w.hidden : []).filter((id) => known.includes(id));
  return {
    ...d,
    ...s,
    theme: THEMES[s.theme] ? s.theme : d.theme,
    customAccent: /^#[0-9a-f]{6}$/i.test(s.customAccent || '') ? s.customAccent : null,
    clock: { ...d.clock, ...obj(s.clock) },
    weather: { ...d.weather, ...obj(s.weather) },
    widgets: { order, hidden, locked: !!w.locked },
    dim: { ...d.dim, ...obj(s.dim) },
    ui: { ...d.ui, ...obj(s.ui) },
    statsMs: [2000, 3000, 5000, 10000].includes(s.statsMs) ? s.statsMs : d.statsMs,
  };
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
