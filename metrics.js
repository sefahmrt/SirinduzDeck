/* ------------------------------------------------------------------ */
/*  Performans değerleri                                               */
/*  p = /perf cevabı (server/perf.js), s = mevcut /stats cevabı         */
/* ------------------------------------------------------------------ */
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
const first = (...a) => {
  for (const v of a) if (num(v) !== null) return v;
  return null;
};
const g = (o, a, b) => (o && o[a] ? num(o[a][b]) : null);

const r0 = (v) => String(Math.round(v));
const r1 = (v) => (Math.round(v * 10) / 10).toString();

export const fmtSpeed = (b) => {
  if (b >= 1048576) return { v: r1(b / 1048576), u: 'MB/s' };
  if (b >= 1024) return { v: r0(b / 1024), u: 'KB/s' };
  return { v: r0(b), u: 'B/s' };
};
export const fmtUptime = (s) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}g ${h}sa` : `${h}sa ${m}dk`;
};

const pct = (get, warnAt) => ({ get, fmt: (v) => ({ v: r0(v), u: '%' }), bar: (v) => v, warn: (v) => v >= warnAt, max: 100 });
const temp = (get, warnAt) => ({ get, fmt: (v) => ({ v: r0(v), u: '°C' }), bar: (v) => v, warn: (v) => v >= warnAt, max: 100, sensor: true });
const unit = (get, u, f = r0, extra = {}) => ({ get, fmt: (v) => ({ v: f(v), u }), ...extra });
const speed = (get) => ({ get, fmt: fmtSpeed });

const M = (id, group, label, def) => ({ id, group, label, ...def });

export const METRICS = [
  M('cpu', 'İşlemci', 'CPU Kullanımı', pct((p, s) => first(g(p, 'cpu', 'load'), s && s.cpu), 85)),
  M('cpuTemp', 'İşlemci', 'CPU Sıcaklığı', temp((p) => g(p, 'cpu', 'temp'), 85)),
  M('cpuClock', 'İşlemci', 'CPU Hızı', unit((p) => g(p, 'cpu', 'clock'), 'GHz', (v) => (v / 1000).toFixed(2))),
  M('cpuPower', 'İşlemci', 'CPU Gücü', unit((p) => g(p, 'cpu', 'power'), 'W', r0, { sensor: true })),
  M('cpuVolt', 'İşlemci', 'CPU Voltajı', unit((p) => g(p, 'cpu', 'volt'), 'V', (v) => v.toFixed(3), { sensor: true })),

  M('ram', 'Bellek', 'RAM Kullanımı', pct((p, s) => first(g(p, 'ram', 'load'), s && s.ramTotal ? (100 * s.ramUsed) / s.ramTotal : null), 90)),
  M('ramUsed', 'Bellek', 'Kullanılan RAM', unit((p, s) => first(g(p, 'ram', 'used'), s && Number(s.ramUsed)), 'GB', r1)),
  M('ramFree', 'Bellek', 'Boş RAM', unit((p) => g(p, 'ram', 'free'), 'GB', r1)),
  M('ramTemp', 'Bellek', 'RAM Sıcaklığı', temp((p) => g(p, 'ram', 'temp'), 70)),
  M('commit', 'Bellek', 'Sanal Bellek', pct((p) => g(p, 'ram', 'commit'), 90)),

  M('gpu', 'Ekran Kartı', 'GPU Kullanımı', pct((p) => g(p, 'gpu', 'load'), 97)),
  M('gpuTemp', 'Ekran Kartı', 'GPU Sıcaklığı', temp((p) => g(p, 'gpu', 'temp'), 83)),
  M('gpuHot', 'Ekran Kartı', 'GPU En Sıcak Nokta', temp((p) => g(p, 'gpu', 'hotspot'), 95)),
  M('gpuClock', 'Ekran Kartı', 'GPU Hızı', unit((p) => g(p, 'gpu', 'clock'), 'MHz')),
  M('vram', 'Ekran Kartı', 'Ekran Belleği', unit((p) => g(p, 'gpu', 'memUsed'), 'GB', r1, {
    barFrom: (v, p) => (p && p.gpu && p.gpu.memTotal ? (100 * v) / p.gpu.memTotal : null),
  })),
  M('gpuPower', 'Ekran Kartı', 'GPU Gücü', unit((p) => g(p, 'gpu', 'power'), 'W')),
  M('gpuFan', 'Ekran Kartı', 'GPU Fanı', {
    get: (p) => g(p, 'gpu', 'fan'),
    fmt: (v, p) => ({ v: r0(v), u: (p && p.gpu && p.gpu.fanUnit) || 'RPM' }),
  }),

  M('diskActive', 'Disk', 'Disk Etkinliği', pct((p) => g(p, 'disk', 'active'), 95)),
  M('disk', 'Disk', 'Disk Doluluğu', pct((p, s) => first(p && p.disk && p.disk.drives && p.disk.drives[0] ? p.disk.drives[0].percent : null, s && s.disk ? s.disk.percent : null), 92)),
  M('diskRead', 'Disk', 'Disk Okuma', speed((p) => g(p, 'disk', 'read'))),
  M('diskWrite', 'Disk', 'Disk Yazma', speed((p) => g(p, 'disk', 'write'))),
  M('diskTemp', 'Disk', 'Disk Sıcaklığı', temp((p) => g(p, 'disk', 'temp'), 65)),

  M('netDown', 'Ağ', 'İndirme', speed((p) => g(p, 'net', 'down'))),
  M('netUp', 'Ağ', 'Yükleme', speed((p) => g(p, 'net', 'up'))),
  M('ping', 'Ağ', 'Ping', unit((p) => (p ? num(p.ping) : null), 'ms', r0, { warn: (v) => v > 150 })),

  M('boardTemp', 'Sistem', 'Anakart Sıcaklığı', temp((p) => g(p, 'board', 'temp'), 70)),
  M('fan', 'Sistem', 'Kasa / CPU Fanı', unit((p) => g(p, 'board', 'fan'), 'RPM', r0, { sensor: true })),
  M('battery', 'Sistem', 'Pil', {
    get: (p, s) => (s && s.battery ? num(s.battery.percent) : null),
    fmt: (v) => ({ v: r0(v), u: '%' }),
    bar: (v) => v,
    warn: (v) => v <= 15,
    max: 100,
  }),
  M('procs', 'Sistem', 'İşlem Sayısı', unit((p) => g(p, 'sys', 'procs'), '')),
  M('threads', 'Sistem', 'İş Parçacığı', unit((p) => g(p, 'sys', 'threads'), '')),
  M('uptime', 'Sistem', 'Açık Kalma', {
    get: (p, s) => first(g(p, 'sys', 'uptime'), s && s.uptime),
    fmt: (v) => ({ v: fmtUptime(v), u: '' }),
  }),
];

export const METRIC_MAP = METRICS.reduce((m, x) => ((m[x.id] = x), m), {});
export const METRIC_IDS = METRICS.map((x) => x.id);
export const DEFAULT_METRICS = ['cpu', 'cpuTemp', 'ram', 'ramTemp', 'gpu', 'gpuTemp'];

/* Bir metriği ekranda gösterilecek hale getirir */
export function readMetric(id, perf, stats) {
  const m = METRIC_MAP[id];
  const raw = m.get(perf, stats);
  if (raw === null || raw === undefined || !isFinite(raw)) {
    return { id, label: m.label, raw: null, value: '—', unit: '', bar: null, warn: false };
  }
  const f = m.fmt(raw, perf);
  const bar = m.bar ? m.bar(raw) : m.barFrom ? m.barFrom(raw, perf) : null;
  return { id, label: m.label, raw, value: f.v, unit: f.u, bar, warn: m.warn ? m.warn(raw) : false };
}

/* Grafik geçmişi: her ölçümde tüm sayısal metrikler eklenir */
export function pushHistory(hist, perf, stats, len = 32) {
  const next = {};
  METRICS.forEach((m) => {
    const v = m.get(perf, stats);
    const prev = hist[m.id] || [];
    next[m.id] = typeof v === 'number' && isFinite(v) ? [...prev.slice(-(len - 1)), v] : prev;
  });
  return next;
}
