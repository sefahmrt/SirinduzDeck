import React, { createContext, useContext } from 'react';

/* ------------------------------------------------------------------ */
/*  Temalar                                                            */
/*  'magenta' = senin düzenlediğin orijinal renkler, birebir korundu.   */
/* ------------------------------------------------------------------ */
const hexToRgb = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/* Tek bir vurgu renginden (#rrggbb) tam tema üretir */
const make = (id, name, o) => {
  const [r, g, b] = hexToRgb(o.accent);
  return {
    id,
    name,
    ACCENT: o.accent + 'cd',
    RED: o.red,
    railActive: `rgba(${r},${g},${b},0.14)`,
    tileOn: `rgba(${r},${g},${b},0.16)`,
    C: {
      bg: o.bg,
      rail: o.rail,
      card: o.rail,
      key: o.key,
      keyHi: o.accent + '7b',
      line: `rgba(${o.line},${o.lineA || 0.25})`,
      text: '#f5f5f7',
      sub: o.sub,
      artist: o.artist,
      title: o.title,
      dim: '#5c5c61',
      green: '#35d130',
    },
  };
};

export const THEMES = {
  /* ---- SENİN TEMAN: değerler App.js'teki orijinalle aynı ---- */
  magenta: {
    id: 'magenta',
    name: 'Orkide',
    ACCENT: '#ff8feccd',
    RED: '#ff0080',
    railActive: 'rgba(10,132,255,0.14)',
    tileOn: 'rgba(10,132,255,0.16)',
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
};

export const THEME_IDS = Object.keys(THEMES);

/* Hazır vurgu renkleri (Ayarlar > Vurgu rengi) */
export const ACCENT_PRESETS = [
  '#ff8fec', '#8fd3ff', '#8fffb8', '#ffb86b', '#c4a3ff', '#ff8f8f',
  '#ffe066', '#5eead4', '#f9a8d4', '#e5e5ea',
];

export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');

/* Seçilen temayı + (varsa) özel vurgu rengini birleştirir */
export function buildTheme(id, customAccent) {
  const base = THEMES[id] || THEMES.magenta;
  if (!isHex(customAccent)) return base;
  const [r, g, b] = hexToRgb(customAccent);
  return {
    ...base,
    ACCENT: customAccent + 'cd',
    railActive: `rgba(${r},${g},${b},0.14)`,
    tileOn: `rgba(${r},${g},${b},0.16)`,
    C: { ...base.C, keyHi: customAccent + '7b' },
  };
}

export const ThemeContext = createContext(THEMES.magenta);
export const useTheme = () => useContext(ThemeContext);
