import React, { createContext, useContext } from 'react';
import { Platform } from 'react-native';

/* ------------------------------------------------------------------ */
/*  Temalar                                                            */
/*  Her tema = renkler + "shape" (şekil, kenarlık, yazı tipi, menü...)  */
/*  'magenta' = senin düzenlediğin orijinal renkler, birebir korundu.   */
/* ------------------------------------------------------------------ */
const hexToRgb = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/* Parlak vurgu üstünde koyu, koyu vurgu üstünde beyaz yazı */
const readableOn = (hex) => {
  const [r, g, b] = hexToRgb(hex) || [0, 0, 0];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#101014' : '#ffffff';
};

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
const THIN = Platform.select({ ios: 'HelveticaNeue-Light', default: 'sans-serif-light' });

/* ------------------------------------------------------------------ */
/*  Şekil ayarları                                                     */
/* ------------------------------------------------------------------ */
const CLASSIC = {
  card: 26, // widget / panel köşesi
  tile: 16, // komut tuşu köşesi
  btn: 0.5, // yuvarlak buton: 0.5 = daire, 0 = kare
  icon: 0.5, // tuş içindeki simge zemini
  iconFill: true, // simge arkasında zemin olsun mu
  bw: 1, // kenarlık kalınlığı
  dash: false, // kesik çizgili kenarlık
  gap: 10, // widget ve tuş aralığı
  corners: 'even', // even | leaf | notch | tab | ticket
  fx: 'none', // none | glow | soft | hard | bevel | stripeTop | stripeLeft
  hardColor: '#000000',
  font: undefined,
  caps: false, // menü ve tuş yazıları BÜYÜK
  rail: 'bar', // bar | float | clear
  indicator: 'side', // side | bottom | fill | none
  tileLayout: 'stack', // stack (simge üstte) | row (simge solda)
  track: 5, // ilerleme çubuğu kalınlığı
  skin: null, // 'spider' = Örümcek Adam | 'gameboy' | 'standby' | 'keycap' | 'schematic' (SkinKit.js)
  pixel: false, // true = piksel/blok teması (arka plan manzarası, tuş dokusu, çöken tuş animasyonu)
};
const shapeOf = (o = {}) => ({ ...CLASSIC, ...o });

/* Köşe yarıçaplarını üretir */
export function corners(shape, r) {
  const small = Math.min(4, r);
  let v = [r, r, r, r]; // sol üst, sağ üst, sağ alt, sol alt
  if (shape.corners === 'leaf') v = [r * 1.35, small, r * 1.35, small];
  else if (shape.corners === 'notch') v = [r, 0, r, r];
  else if (shape.corners === 'tab') v = [r, r, small, small];
  else if (shape.corners === 'ticket') v = [small, r, small, r];
  return {
    borderTopLeftRadius: v[0],
    borderTopRightRadius: v[1],
    borderBottomRightRadius: v[2],
    borderBottomLeftRadius: v[3],
  };
}

/* Temaya göre bir yüzeyin (kart, tuş, panel) köşe + kenarlık + efekt stili */
export function surface(theme, radius, o = {}) {
  const shape = theme.shape || CLASSIC;
  const line = o.line || theme.C.line;
  const base = {
    ...corners(shape, radius),
    borderWidth: shape.bw,
    borderColor: line,
    borderStyle: shape.dash ? 'dashed' : 'solid',
  };
  switch (shape.fx) {
    case 'glow':
      return { ...base, borderColor: theme.ACCENT, shadowColor: theme.ACCENT, shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 0 }, elevation: 5 };
    case 'soft':
      return { ...base, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 };
    case 'hard':
      return { ...base, borderRightWidth: shape.bw + 4, borderBottomWidth: shape.bw + 4, borderRightColor: shape.hardColor, borderBottomColor: shape.hardColor };
    case 'bevel':
      return {
        ...base,
        borderTopColor: 'rgba(255,255,255,0.20)',
        borderLeftColor: 'rgba(255,255,255,0.12)',
        borderRightColor: 'rgba(0,0,0,0.40)',
        borderBottomColor: 'rgba(0,0,0,0.55)',
      };
    case 'block': {
      // Minecraft: radius 0 = kart (çimen bloğu: üstte çimen, yanlarda toprak); radius > 0 = tuş (taş slot)
      if (radius > 0) {
        return { ...base, borderStyle: 'solid', borderWidth: 3, borderTopColor: '#dcdcdc', borderLeftColor: '#bcbcbc', borderRightColor: '#2b2b2b', borderBottomColor: '#1a1a1a' };
      }
      return { ...base, borderStyle: 'solid', borderWidth: 3, borderTopWidth: 7, borderTopColor: '#5aa02c', borderLeftColor: '#8a5a33', borderRightColor: '#3a2412', borderBottomColor: '#24150a' };
    }
    case 'spider': {
      // radius <= tile köşesi: tuş (siyah ağ çizgili); daha büyük: kart (üstte kırmızı, altta mavi kostüm şeridi)
      if (radius <= shape.tile) return { ...base, borderWidth: 2, borderColor: '#02040c', borderTopColor: 'rgba(255,255,255,0.40)' };
      return { ...base, borderWidth: 2, borderColor: '#02040c', borderTopWidth: 4, borderTopColor: '#e8222f', borderBottomWidth: 3, borderBottomColor: '#1d46c8' };
    }
    case 'gameboy': {
      // plastik tuş: kalın alt/sağ kenar (gölge); kart: koyu LCD çerçevesi
      if (radius <= shape.tile) return { ...base, borderWidth: 2, borderColor: '#0f380f', borderBottomWidth: 5, borderRightWidth: 3 };
      return { ...base, borderWidth: 3, borderColor: '#0f380f', borderBottomWidth: 5, borderRightWidth: 4 };
    }
    case 'keycap': {
      if (radius <= shape.tile) return { ...base, borderWidth: 2, borderColor: 'rgba(0,0,0,0.72)' };
      return { ...base, borderWidth: 2, borderColor: 'rgba(0,0,0,0.75)', borderTopColor: 'rgba(255,255,255,0.16)', borderLeftColor: 'rgba(255,255,255,0.08)', borderBottomWidth: 4 };
    }
    case 'schematic':
      return { ...base, borderWidth: radius <= shape.tile ? 1 : 1.5, borderColor: 'rgba(255,255,255,0.72)', borderStyle: 'solid' };
    case 'standby':
      return { ...base, borderWidth: 1, borderColor: 'rgba(255,40,30,0.22)' };
    case 'stripeTop':
      return { ...base, borderTopWidth: 4, borderTopColor: theme.ACCENT };
    case 'stripeLeft':
      return { ...base, borderLeftWidth: 5, borderLeftColor: theme.ACCENT };
    default:
      return base;
  }
}

/* Yazı tipi (tema özel bir font kullanmıyorsa boş) */
export const fontOf = (shape) => (shape && shape.font ? { fontFamily: shape.font } : null);

/* Tek bir vurgu renginden (#rrggbb) tam tema üretir */
const make = (id, name, o, shape) => {
  const [r, g, b] = hexToRgb(o.accent);
  return {
    id,
    name,
    ACCENT: o.accent + (o.alpha || 'cd'),
    RED: o.red,
    railActive: `rgba(${r},${g},${b},0.14)`,
    tileOn: `rgba(${r},${g},${b},0.16)`,
    shape: shapeOf(shape),
    autoOn: !!shape,
    C: {
      bg: o.bg,
      rail: o.rail,
      card: o.card || o.rail,
      key: o.key,
      keyHi: o.accent + (o.hi || '7b'),
      line: `rgba(${o.line},${o.lineA ?? 0.25})`,
      text: o.text || '#f5f5f7',
      sub: o.sub,
      artist: o.artist,
      title: o.title,
      dim: o.dim || '#5c5c61',
      green: o.green || '#35d130',
      onAccent: o.onAccent || (shape ? readableOn(o.accent) : '#ffffff'),
    },
  };
};

export const THEMES = {
  /* ---- Varsayılan: Beyaz (açık) ve yanında Karanlık hali ---- */
  system: { ...make('system', 'Sistem', {
    bg: '#f2f2f7', rail: '#ffffff', card: '#ffffff', key: '#e9e9ef', accent: '#0a84ff', alpha: 'ff', hi: '55',
    line: '0,0,0', lineA: 0.12, text: '#1c1c1e', sub: '#55555c', artist: '#8a8a92', title: '#111114',
    red: '#ff3b30', dim: '#a0a0a8', green: '#28a745',
  }, {}), name: 'Sistem' }, // gerçek renkler buildTheme'de cihaz temasına göre seçilir
  light: make('light', 'Beyaz', {
    bg: '#f2f2f7', rail: '#ffffff', card: '#ffffff', key: '#e9e9ef', accent: '#0a84ff', alpha: 'ff', hi: '55',
    line: '0,0,0', lineA: 0.12, text: '#1c1c1e', sub: '#55555c', artist: '#8a8a92', title: '#111114',
    red: '#ff3b30', dim: '#a0a0a8', green: '#28a745',
  }, {}),
  dark: make('dark', 'Beyaz (Karanlık)', {
    bg: '#0b0b0d', rail: '#17171a', card: '#1c1c20', key: '#2a2a2f', accent: '#4da3ff', alpha: 'ff', hi: '66',
    line: '255,255,255', lineA: 0.12, text: '#f5f5f7', sub: '#b5b5bd', artist: '#8e8e96', title: '#ffffff',
    red: '#ff453a', dim: '#6a6a72',
  }, {}),

  /* ---- SENİN TEMAN: değerler App.js'teki orijinalle aynı ---- */
  magenta: {
    id: 'magenta',
    name: 'Orkide',
    ACCENT: '#ff8feccd',
    RED: '#ff0080',
    railActive: 'rgba(10,132,255,0.14)',
    tileOn: 'rgba(10,132,255,0.16)',
    shape: shapeOf(),
    C: {
      bg: '#160016',
      rail: '#2c002c',
      card: '#2c002c',
      key: '#400634',
      keyHi: '#ff8fec7b',
      line: 'rgba(255, 3, 247, 0.25)',
      text: '#f5f5f7',
      sub: '#d0b3d0',
      artist: '#a28fa2',
      title: '#ffe9fe',
      dim: '#5c5c61',
      green: '#35d130',
      onAccent: '#ffffff',
    },
  },
  ocean: make('ocean', 'Okyanus', {
    bg: '#001018', rail: '#00223a', key: '#06344f', accent: '#8fd3ff', line: '3,160,255',
    sub: '#b3cde0', artist: '#8fa5b8', title: '#e9f6ff', red: '#ff4d6d',
  }),
  emerald: make('emerald', 'Zümrüt', {
    bg: '#001409', rail: '#002c14', key: '#064024', accent: '#8fffb8', line: '3,255,120',
    sub: '#b3d0bf', artist: '#8fa296', title: '#e9fff2', red: '#ff5a5f',
  }),
  sunset: make('sunset', 'Gün Batımı', {
    bg: '#1a0b00', rail: '#331800', key: '#47240a', accent: '#ffb86b', line: '255,140,3',
    sub: '#d6bfa6', artist: '#a8947e', title: '#fff0de', red: '#ff3b30',
  }),
  amethyst: make('amethyst', 'Ametist', {
    bg: '#0d001e', rail: '#1d0040', key: '#2b0b5a', accent: '#c4a3ff', line: '150,60,255',
    sub: '#c4b3de', artist: '#9a8fb3', title: '#f1e9ff', red: '#ff4f8b',
  }),
  crimson: make('crimson', 'Kızıl', {
    bg: '#180000', rail: '#2e0505', key: '#430b0b', accent: '#ff8f8f', line: '255,30,30',
    sub: '#d6b3b3', artist: '#a28f8f', title: '#ffe9e9', red: '#ff453a',
  }),
  graphite: make('graphite', 'Grafit', {
    bg: '#0b0b0d', rail: '#1a1a1e', key: '#2a2a30', accent: '#e5e5ea', line: '255,255,255', lineA: 0.14,
    sub: '#b5b5bd', artist: '#8e8e96', title: '#ffffff', red: '#ff453a',
  }),
  gold: make('gold', 'Altın (AMOLED)', {
    bg: '#000000', rail: '#0e0b02', key: '#1c1706', accent: '#ffd666', line: '255,200,40', lineA: 0.22,
    sub: '#d4c7a3', artist: '#a09572', title: '#fff6dc', red: '#ff453a',
  }),

  /* ================= Oyun teması: Minecraft ================= */
  minecraft: make('minecraft', 'Minecraft', {
    bg: '#1b2a14', rail: 'rgba(74,51,32,0.90)', key: 'rgba(122,122,122,0.82)', card: 'rgba(52,34,20,0.68)', accent: '#7ec850', line: '0,0,0', lineA: 0.9,
    sub: '#e0dccb', artist: '#b3ad94', title: '#ffffff', red: '#e0392b', alpha: 'ff', hi: '99', dim: '#8a8a78',
  }, { card: 0, tile: 1, btn: 0, icon: 0, iconFill: false, bw: 3, gap: 8, fx: 'block', font: MONO, caps: true, rail: 'bar', indicator: 'fill', track: 8, pixel: true }),

  /* ================= Oyun teması: Örümcek Adam ================= */
  spider: make('spider', 'Örümcek Adam', {
    bg: '#060a1c', rail: 'rgba(12,26,76,0.92)', card: 'rgba(16,34,92,0.68)', key: 'rgba(184,20,34,0.82)', accent: '#ff3347', alpha: 'ff', hi: '88',
    line: '0,0,0', lineA: 0.85, sub: '#cbd6f7', artist: '#8fa1d6', title: '#ffffff', red: '#ff1a3c', dim: '#6b78a8',
  }, { card: 18, tile: 10, btn: 0.5, icon: 0.5, iconFill: true, corners: 'ticket', bw: 2, gap: 10, fx: 'spider', caps: true, rail: 'bar', indicator: 'fill', track: 7, skin: 'spider' }),

  /* ================= Görünümü de değişen temalar ================= */
  neon: make('neon', 'Neon Siber', {
    bg: '#04030c', rail: '#0a0820', key: '#120e30', accent: '#27f5ff', line: '39,245,255', lineA: 0.5,
    sub: '#a9c9ea', artist: '#7f8fc0', title: '#e8feff', red: '#ff2e88',
  }, { card: 18, tile: 12, btn: 0.18, icon: 0.18, corners: 'notch', fx: 'glow', indicator: 'bottom', caps: true, track: 4 }),

  terminal: make('terminal', 'Terminal', {
    bg: '#000000', rail: '#000000', card: '#020a03', key: '#041206', accent: '#39ff6a', line: '57,255,106', lineA: 0.55,
    sub: '#7ed992', artist: '#55a067', title: '#c9ffd4', red: '#ff5555', hi: '33', dim: '#2f6b3d',
  }, { card: 0, tile: 0, btn: 0, icon: 0, iconFill: false, dash: true, gap: 8, font: MONO, caps: true, indicator: 'fill', track: 8 }),

  brutal: make('brutal', 'Brutalist', {
    bg: '#1b1b1b', rail: '#111111', key: '#303030', card: '#262626', accent: '#ffe600', line: '255,255,255', lineA: 0.9,
    sub: '#d9d9d9', artist: '#a8a8a8', title: '#ffffff', red: '#ff4b3e', alpha: 'ff', hi: '44',
  }, { card: 4, tile: 3, btn: 0.08, icon: 0.08, bw: 2, gap: 12, fx: 'hard', hardColor: '#ffe600', caps: true, indicator: 'fill', track: 10 }),

  glass: make('glass', 'Buzlu Cam', {
    bg: '#0f1b33', rail: 'rgba(255,255,255,0.07)', card: 'rgba(255,255,255,0.09)', key: 'rgba(255,255,255,0.11)',
    accent: '#a8c8ff', line: '255,255,255', lineA: 0.22,
    sub: '#c3d0ea', artist: '#93a3c4', title: '#ffffff', red: '#ff6b7d', hi: '38',
  }, { card: 30, tile: 22, gap: 12, rail: 'float', indicator: 'none', track: 6 }),

  bubble: make('bubble', 'Baloncuk', {
    bg: '#1f1030', rail: '#33194d', key: '#4a2670', card: '#3b1d59', accent: '#ff9ecb', line: '0,0,0', lineA: 0,
    sub: '#e2c6f2', artist: '#b497c9', title: '#fff0f8', red: '#ff5c8a',
  }, { card: 44, tile: 34, btn: 0.5, bw: 0, gap: 14, fx: 'soft', rail: 'float', indicator: 'fill', track: 12 }),

  minimal: make('minimal', 'Minimal', {
    bg: '#000000', rail: '#000000', card: '#000000', key: '#0d0d0f', accent: '#ffffff', line: '255,255,255', lineA: 0.1,
    sub: '#9a9aa2', artist: '#6c6c74', title: '#ffffff', red: '#ff453a', alpha: 'ff', hi: '1f',
  }, { card: 10, tile: 8, iconFill: false, gap: 6, rail: 'clear', indicator: 'bottom', tileLayout: 'row', track: 2 }),

  leaf: make('leaf', 'Orman Yaprağı', {
    bg: '#0c150d', rail: '#16261a', key: '#223a27', card: '#1a2d1e', accent: '#b9e37a', line: '185,227,122', lineA: 0.28,
    sub: '#c3d5b4', artist: '#90a584', title: '#f2fbe6', red: '#ff7a59',
  }, { card: 30, tile: 22, btn: 0.35, icon: 0.35, corners: 'leaf', font: SERIF, gap: 11, indicator: 'side' }),

  retro: make('retro', 'Retro Pikap', {
    bg: '#2a1a10', rail: '#3b2617', key: '#52351f', card: '#442c1a', accent: '#f2a541', line: '246,226,184', lineA: 0.45,
    sub: '#e6cfa4', artist: '#b79c76', title: '#fbeccb', red: '#e4572e', alpha: 'ff', hi: '55',
  }, { card: 12, tile: 10, btn: 0.5, bw: 3, font: SERIF, fx: 'bevel', indicator: 'bottom', track: 7 }),

  cockpit: make('cockpit', 'Kokpit', {
    bg: '#070b11', rail: '#0e1621', key: '#172433', card: '#101b28', accent: '#ff7a1a', line: '120,160,200', lineA: 0.28,
    sub: '#a9bbd0', artist: '#74879d', title: '#eef5ff', red: '#ff3b30', alpha: 'ff', hi: '40',
  }, { card: 6, tile: 5, btn: 0.2, icon: 0.2, fx: 'stripeTop', font: MONO, caps: true, gap: 8, tileLayout: 'row', indicator: 'side' }),

  relief: make('relief', 'Kabartma', {
    bg: '#23262d', rail: '#2a2e36', key: '#30343d', card: '#2d313a', accent: '#7cc4ff', line: '255,255,255', lineA: 0.06,
    sub: '#b4bccb', artist: '#848d9e', title: '#f4f7fc', red: '#ff6b6b', hi: '30',
  }, { card: 28, tile: 22, bw: 2, gap: 14, fx: 'bevel', rail: 'float', indicator: 'bottom', track: 8 }),

  aurora: make('aurora', 'Kutup Işığı', {
    bg: '#06121a', rail: '#0b1f29', key: '#123240', card: '#0e2632', accent: '#5eead4', line: '94,234,212', lineA: 0.18,
    sub: '#b2d8d8', artist: '#7ea6aa', title: '#e8fffb', red: '#fb7185',
  }, { card: 20, tile: 14, btn: 0.32, icon: 0.32, fx: 'stripeLeft', tileLayout: 'row', rail: 'float', indicator: 'fill' }),

  blueprint: make('blueprint', 'Mimari Çizim', {
    bg: '#0d3b73', rail: '#0a3262', key: '#124682', card: '#0f4180', accent: '#ffffff', line: '255,255,255', lineA: 0.65,
    sub: '#cfe2ff', artist: '#9dbbe6', title: '#ffffff', red: '#ffb4a2', hi: '26', dim: '#7295c4',
  }, { card: 3, tile: 3, btn: 0.5, dash: true, iconFill: false, font: MONO, rail: 'clear', indicator: 'bottom', track: 3 }),

  ticket: make('ticket', 'Bilet', {
    bg: '#141019', rail: '#211a2b', key: '#31273f', card: '#281f34', accent: '#ff6f61', line: '255,200,190', lineA: 0.24,
    sub: '#dccbd6', artist: '#a8949f', title: '#fff1ed', red: '#ff4d4d', alpha: 'ff', hi: '45',
  }, { card: 30, tile: 22, btn: 0.28, icon: 0.28, corners: 'ticket', gap: 10, indicator: 'bottom' }),

  folder: make('folder', 'Dosya Dolabı', {
    bg: '#12140f', rail: '#1f221a', key: '#33382a', card: '#282c21', accent: '#d9c27a', line: '217,194,122', lineA: 0.3,
    sub: '#d1ccb4', artist: '#9d9880', title: '#fbf6e0', red: '#e86a4a', hi: '44',
  }, { card: 24, tile: 18, btn: 0.22, icon: 0.22, corners: 'tab', fx: 'stripeTop', gap: 9 }),

  /* ================= Konsept / donanım temaları (SkinKit.js) ================= */
  gameboy: make('gameboy', 'Game Boy', {
    bg: '#9bbc0f', rail: 'rgba(139,172,15,0.94)', card: 'rgba(48,98,48,0.26)', key: 'rgba(139,172,15,0.88)',
    accent: '#8b1e4a', alpha: 'ff', hi: '99', line: '15,56,15', lineA: 0.95,
    sub: '#1f4d1f', artist: '#306230', title: '#0f380f', text: '#0f380f', red: '#5b2a86', dim: '#4f7a2a', onAccent: '#e6f0c0',
  }, { card: 10, tile: 6, btn: 0.5, icon: 0.5, iconFill: false, bw: 2, gap: 9, fx: 'gameboy', font: MONO, caps: true, rail: 'bar', indicator: 'fill', track: 7, skin: 'gameboy' }),

  standby: make('standby', 'StandBy', {
    bg: '#000000', rail: '#000000', card: 'rgba(255,40,30,0.035)', key: 'rgba(255,40,30,0.07)',
    accent: '#ff2a1f', alpha: 'ff', hi: '22', line: '255,40,30', lineA: 0.22,
    sub: '#c4281f', artist: '#8a1c16', title: '#ff3b30', text: '#ff3b30', red: '#ff3b30', dim: '#5a120e', green: '#ff3b30', onAccent: '#000000',
  }, { card: 24, tile: 20, btn: 0.5, icon: 0.5, iconFill: false, bw: 1, gap: 12, fx: 'standby', font: THIN, caps: false, rail: 'clear', indicator: 'none', track: 3, skin: 'standby' }),

  keycap: make('keycap', 'Mekanik Klavye', {
    bg: '#0e1014', rail: 'rgba(22,24,30,0.95)', card: 'rgba(30,33,41,0.62)', key: 'rgba(47,51,60,0.93)',
    accent: '#ff8a1f', alpha: 'ff', hi: '66', line: '0,0,0', lineA: 0.75,
    sub: '#c3c8d4', artist: '#8a90a0', title: '#f2f4f8', red: '#ff5252', dim: '#5d6370',
  }, { card: 12, tile: 9, btn: 0.3, icon: 0.3, iconFill: false, bw: 2, gap: 10, fx: 'keycap', caps: true, rail: 'bar', indicator: 'bottom', track: 6, skin: 'keycap' }),

  schematic: make('schematic', 'Teknik Çizim', {
    bg: '#003153', rail: 'rgba(0,49,83,0.55)', card: 'rgba(0,49,83,0.50)', key: 'rgba(255,255,255,0.05)',
    accent: '#ffffff', alpha: 'ff', hi: '30', line: '255,255,255', lineA: 0.7,
    sub: '#cfe3f5', artist: '#8fb0cf', title: '#ffffff', red: '#ffb199', dim: '#5f87aa',
  }, { card: 0, tile: 0, btn: 0, icon: 0, iconFill: false, bw: 1, gap: 10, fx: 'schematic', font: MONO, caps: true, rail: 'clear', indicator: 'bottom', track: 3, skin: 'schematic' }),
};

export const THEME_IDS = Object.keys(THEMES);

/* Hazır vurgu renkleri (Ayarlar > Vurgu rengi) */
export const ACCENT_PRESETS = [
  '#ff8fec', '#8fd3ff', '#8fffb8', '#ffb86b', '#c4a3ff', '#ff8f8f',
  '#ffe066', '#5eead4', '#f9a8d4', '#e5e5ea',
];

export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');

/* Seçilen temayı + (varsa) özel vurgu rengini birleştirir */
export function buildTheme(id, customAccent, scheme) {
  const base = id === 'system' ? THEMES[scheme === 'dark' ? 'dark' : 'light'] : THEMES[id] || THEMES.light;
  if (!isHex(customAccent)) return base;
  const [r, g, b] = hexToRgb(customAccent);
  return {
    ...base,
    ACCENT: customAccent + 'cd',
    railActive: `rgba(${r},${g},${b},0.14)`,
    tileOn: `rgba(${r},${g},${b},0.16)`,
    C: {
      ...base.C,
      keyHi: customAccent + '7b',
      onAccent: base.autoOn ? readableOn(customAccent) : '#ffffff',
    },
  };
}

export const ThemeContext = createContext(THEMES.light);
export const useTheme = () => useContext(ThemeContext);