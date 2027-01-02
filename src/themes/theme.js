import React, { createContext, useContext } from 'react';
import { Platform } from 'react-native';

const hexToRgb = (hex) => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const parseColorRgb = (color) => {
  const hex = hexToRgb(color);
  if (hex) return hex;
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(String(color || '').trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

const mixRgb = (rgb, target, t) => [
  Math.max(0, Math.min(255, Math.round(rgb[0] + (target[0] - rgb[0]) * t))),
  Math.max(0, Math.min(255, Math.round(rgb[1] + (target[1] - rgb[1]) * t))),
  Math.max(0, Math.min(255, Math.round(rgb[2] + (target[2] - rgb[2]) * t))),
];

const rgbaOf = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

const luminance = (hex) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
};

const relLuminance = (hex) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const f = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
};

const readableOn = (hex) => (relLuminance(hex) > 0.30 ? '#101014' : '#ffffff');

const mixHex = (rgb, target, t) => {
  const ch = (i) => Math.max(0, Math.min(255, Math.round(rgb[i] + (target[i] - rgb[i]) * t)));
  const hx = (n) => n.toString(16).padStart(2, '0');
  return `#${hx(ch(0))}${hx(ch(1))}${hx(ch(2))}`;
};

function deriveBasePalette(baseHex) {
  const clean = baseHex.slice(0, 7).toLowerCase();
  const rgb = hexToRgb(clean) || [15, 17, 21];
  const lum = relLuminance(clean);
  const isLightBase = lum > 0.22;

  if (isLightBase) {
    const veryBright = lum > 0.94;
    const midLight = lum < 0.55;
    const ink = [15, 18, 24];
    const lineRgb = hexToRgb(mixHex(rgb, [15, 23, 42], 0.75)) || [15, 23, 42];
    return {
      isLightBase: true,
      lineRgb,
      red: '#dc2626',
      hardColor: mixHex(rgb, ink, 0.86),
      C: {
        bg: clean,
        rail: veryBright ? mixHex(rgb, [15, 23, 42], 0.035) : mixHex(rgb, [255, 255, 255], 0.72),
        card: veryBright ? mixHex(rgb, [15, 23, 42], 0.05) : mixHex(rgb, [255, 255, 255], 0.80),
        key: veryBright ? mixHex(rgb, [15, 23, 42], 0.095) : mixHex(rgb, [15, 23, 42], 0.075),
        line: `rgba(${lineRgb[0]},${lineRgb[1]},${lineRgb[2]},0.16)`,
        hairline: `rgba(${lineRgb[0]},${lineRgb[1]},${lineRgb[2]},0.13)`,
        title: mixHex(rgb, ink, 0.93),
        text: mixHex(rgb, [22, 26, 34], 0.89),
        sub: mixHex(rgb, [24, 28, 38], midLight ? 0.78 : 0.66),
        artist: mixHex(rgb, [24, 28, 38], midLight ? 0.65 : 0.50),
        dim: mixHex(rgb, [24, 28, 38], midLight ? 0.50 : 0.36),
        green: '#1f9d55',
      },
    };
  }

  const midDark = lum > 0.06;
  const lineRgb = hexToRgb(mixHex(rgb, [255, 255, 255], 0.72)) || [255, 255, 255];
  return {
    isLightBase: false,
    lineRgb,
    red: '#ff453a',
    hardColor: mixHex(rgb, [255, 255, 255], 0.75),
    C: {
      bg: clean,
      rail: midDark ? mixHex(rgb, [0, 0, 0], 0.22) : mixHex(rgb, [255, 255, 255], 0.055),
      card: midDark ? mixHex(rgb, [0, 0, 0], 0.16) : mixHex(rgb, [255, 255, 255], 0.085),
      key: midDark ? mixHex(rgb, [255, 255, 255], 0.09) : mixHex(rgb, [255, 255, 255], 0.145),
      line: `rgba(${lineRgb[0]},${lineRgb[1]},${lineRgb[2]},0.19)`,
      hairline: `rgba(${lineRgb[0]},${lineRgb[1]},${lineRgb[2]},0.14)`,
      title: '#ffffff',
      text: mixHex(rgb, [246, 248, 252], 0.92),
      sub: mixHex(rgb, [255, 255, 255], midDark ? 0.80 : 0.70),
      artist: mixHex(rgb, [255, 255, 255], midDark ? 0.66 : 0.54),
      dim: mixHex(rgb, [255, 255, 255], midDark ? 0.50 : 0.38),
      green: '#35d130',
    },
  };
}

const hasVisibleAlpha = (color) => {
  const m = /^rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\s*\)$/i.exec(String(color || '').trim());
  if (!m) return Boolean(color);
  return parseFloat(m[1]) > 0.02;
};

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
const THIN = Platform.select({ ios: 'HelveticaNeue-Light', default: 'sans-serif-light' });

const CLASSIC = {
  card: 26,
  tile: 16,
  btn: 0.5,
  icon: 0.5,
  iconFill: true,
  bw: 1,
  dash: false,
  gap: 10,
  corners: 'even',
  fx: 'none',
  hardColor: '#000000',
  font: undefined,
  caps: false,
  rail: 'bar',
  indicator: 'side',
  tileLayout: 'stack',
  track: 5,
  skin: null,
  pixel: false,
};
const shapeOf = (o = {}) => ({ ...CLASSIC, ...o });

const CLASSIC_UI_SHAPE = {
  card: 20,
  tile: 20,
  btn: 0.5,
  icon: 0.32,
  iconFill: true,
  bw: 1,
  dash: false,
  gap: 12,
  corners: 'even',
  fx: 'classic',
  hardColor: '#000000',
  font: undefined,
  caps: false,
  rail: 'bar',
  indicator: 'side',
  tileLayout: 'stack',
  track: 10,
  skin: null,
  pixel: false,
};

export const GLASS = {
  card: {
    blur: 28,
    fillAlpha: [0.10, 0.04, 0.06],
    fillColors: ['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.06)'],
    fillLocations: [0, 0.5, 1],
    tintColor: 'rgba(255,255,255,0.06)',
    shadow: {
      shadowColor: '#000000',
      shadowOpacity: 0.36,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },
  },
  control: {
    blur: 24,
    fillAlpha: [0.14, 0.07, 0.10],
    fillColors: ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.10)'],
    fillLocations: [0, 0.5, 1],
    tintColor: 'rgba(255,255,255,0.10)',
    shadow: {
      shadowColor: '#000000',
      shadowOpacity: 0.42,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
  },
  dock: {
    blur: 34,
    fillAlpha: [0.12, 0.06, 0.08],
    fillColors: ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.08)'],
    fillLocations: [0, 0.5, 1],
    tintColor: 'rgba(255,255,255,0.08)',
    shadow: {
      shadowColor: '#000000',
      shadowOpacity: 0.45,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    },
  },
};

export function corners(shape, r) {
  const small = Math.min(4, r);
  let v = [r, r, r, r];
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

export function surface(theme, radius, o = {}) {
  const shape = theme.shape || CLASSIC;
  const line = o.line || (theme.classicUi ? theme.C.hairline : theme.C.line);
  const base = {
    ...corners(shape, radius),
    borderWidth: shape.bw,
    borderColor: line,
    borderStyle: shape.dash ? 'dashed' : 'solid',
  };
  switch (shape.fx) {
    case 'classic':
      return {
        ...corners(shape, radius),
        borderWidth: 1,
        borderColor: line,
        borderStyle: 'solid',
        ...(theme.isLight && radius >= shape.card
          ? {
              shadowColor: '#0F172A',
              shadowOpacity: 0.04,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 1,
            }
          : null),
      };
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
      if (radius > 0) {
        return { ...base, borderStyle: 'solid', borderWidth: 3, borderTopColor: '#dcdcdc', borderLeftColor: '#bcbcbc', borderRightColor: '#2b2b2b', borderBottomColor: '#1a1a1a' };
      }
      return { ...base, borderStyle: 'solid', borderWidth: 3, borderTopWidth: 7, borderTopColor: '#5aa02c', borderLeftColor: '#8a5a33', borderRightColor: '#3a2412', borderBottomColor: '#24150a' };
    }
    case 'spider': {
      if (radius <= shape.tile) return { ...base, borderWidth: 2, borderColor: '#02040c', borderTopColor: 'rgba(255,255,255,0.40)' };
      return { ...base, borderWidth: 2, borderColor: '#02040c', borderTopWidth: 4, borderTopColor: '#e8222f', borderBottomWidth: 3, borderBottomColor: '#1d46c8' };
    }
    case 'gameboy': {
      if (radius <= shape.tile) return { ...base, borderWidth: 2, borderColor: '#0f380f', borderBottomWidth: 5, borderRightWidth: 3 };
      return { ...base, borderWidth: 3, borderColor: '#0f380f', borderBottomWidth: 5, borderRightWidth: 4 };
    }
    case 'keycap': {
      if (radius <= shape.tile) return { ...base, borderWidth: 2, borderColor: 'rgba(0,0,0,0.72)' };
      return { ...base, borderWidth: 2, borderColor: 'rgba(0,0,0,0.75)', borderTopColor: 'rgba(255,255,255,0.16)', borderLeftColor: 'rgba(255,255,255,0.08)', borderBottomWidth: 4 };
    }
    case 'schematic':
      return { ...base, borderWidth: radius <= shape.tile ? 1 : 1.5, borderColor: theme.hasCustomBase ? line : 'rgba(255,255,255,0.72)', borderStyle: 'solid' };
    case 'standby':
      return { ...base, borderWidth: 1, borderColor: theme.hasCustomBase ? line : 'rgba(255,40,30,0.22)' };
    case 'stripeTop':
      return { ...base, borderTopWidth: 4, borderTopColor: theme.ACCENT };
    case 'stripeLeft':
      return { ...base, borderLeftWidth: 5, borderLeftColor: theme.ACCENT };
    default:
      return base;
  }
}

export const fontOf = (shape) => (shape && shape.font ? { fontFamily: shape.font } : null);

const make = (id, name, o, shape) => {
  const defaultAccent = o.accent.toLowerCase();
  const [r, g, b] = hexToRgb(defaultAccent);
  return {
    id,
    name,
    defaultAccent,
    ACCENT: defaultAccent + (o.alpha || 'cd'),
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
      keyHi: defaultAccent + (o.hi || '7b'),
      line: `rgba(${o.line},${o.lineA ?? 0.25})`,
      ...(o.hairline ? { hairline: o.hairline } : null),
      text: o.text || '#f5f5f7',
      sub: o.sub,
      artist: o.artist,
      title: o.title,
      dim: o.dim || '#5c5c61',
      green: o.green || '#35d130',
      onAccent: o.onAccent || (shape ? readableOn(defaultAccent) : '#ffffff'),
    },
  };
};

export const THEMES = {
  system: {
    ...make(
      'system',
      'Standart',
      {
        bg: '#F3F5F8',
        rail: '#FFFFFF',
        card: '#FFFFFF',
        key: '#EBEEF4',
        accent: '#2563EB',
        alpha: 'ff',
        hi: '55',
        line: '15,23,42',
        lineA: 0.085,
        hairline: 'rgba(15,23,42,0.085)',
        text: '#1E293B',
        sub: '#64748B',
        artist: '#7B879B',
        title: '#0F172A',
        red: '#DC2626',
        dim: '#94A3B8',
        green: '#16A34A',
      },
      {}
    ),
    name: 'Standart (Otomatik)',
  },
  light: make(
    'light',
    'Beyaz',
    {
      bg: '#F3F5F8',
      rail: '#FFFFFF',
      card: '#FFFFFF',
      key: '#EBEEF4',
      accent: '#2563EB',
      alpha: 'ff',
      hi: '55',
      line: '15,23,42',
      lineA: 0.085,
      hairline: 'rgba(15,23,42,0.085)',
      text: '#1E293B',
      sub: '#64748B',
      artist: '#7B879B',
      title: '#0F172A',
      red: '#DC2626',
      dim: '#94A3B8',
      green: '#16A34A',
    },
    {}
  ),
  dark: make(
    'dark',
    'Beyaz (Karanlık)',
    {
      bg: '#090B10',
      rail: '#121620',
      card: '#141822',
      key: '#1A1F2C',
      accent: '#3B82F6',
      alpha: 'ff',
      hi: '66',
      line: '255,255,255',
      lineA: 0.1,
      hairline: 'rgba(255,255,255,0.08)',
      text: '#E4E8F0',
      sub: '#9BA3B4',
      artist: '#747D91',
      title: '#F5F7FB',
      red: '#FF453A',
      dim: '#535B6E',
      green: '#30D158',
    },
    {}
  ),
  custom: make(
    'custom',
    'Özel Tema',
    {
      bg: '#16181d',
      rail: '#1c1f26',
      card: '#21252d',
      key: '#2a2f3a',
      accent: '#3b82f6',
      alpha: 'ff',
      hi: '66',
      line: '255,255,255',
      lineA: 0.1,
      hairline: 'rgba(255,255,255,0.1)',
      text: '#e6e9ef',
      sub: '#a3abb8',
      artist: '#7c8594',
      title: '#ffffff',
      red: '#ff453a',
      dim: '#5d6573',
      green: '#35d130',
    },
    {}
  ),
  minecraft: make('minecraft', 'Minecraft', {
    bg: '#1b2a14', rail: 'rgba(74,51,32,0.90)', key: 'rgba(122,122,122,0.82)', card: 'rgba(52,34,20,0.68)', accent: '#7ec850', line: '0,0,0', lineA: 0.9,
    sub: '#e0dccb', artist: '#b3ad94', title: '#ffffff', red: '#e0392b', alpha: 'ff', hi: '99', dim: '#8a8a78',
  }, { card: 0, tile: 1, btn: 0, icon: 0, iconFill: false, bw: 3, gap: 8, fx: 'block', font: MONO, caps: true, rail: 'bar', indicator: 'fill', track: 8, pixel: true }),
  spider: make('spider', 'Örümcek Adam', {
    bg: '#060a1c', rail: 'rgba(12,26,76,0.92)', card: 'rgba(16,34,92,0.68)', key: 'rgba(184,20,34,0.82)', accent: '#ff3347', alpha: 'ff', hi: '88',
    line: '0,0,0', lineA: 0.85, sub: '#cbd6f7', artist: '#8fa1d6', title: '#ffffff', red: '#ff1a3c', dim: '#6b78a8',
  }, { card: 18, tile: 10, btn: 0.5, icon: 0.5, iconFill: true, corners: 'ticket', bw: 2, gap: 10, fx: 'spider', caps: true, rail: 'bar', indicator: 'fill', track: 7, skin: 'spider' }),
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

THEMES.paper = make('paper', 'Gazete', {
  bg: '#efe6d2', rail: '#f7f0df', card: '#f7f0df', key: '#e4d9bf', accent: '#8b1a1a', line: '42,33,24', lineA: 0.75,
  text: '#2a2118', sub: '#5b4d3a', artist: '#7d6c52', title: '#1a140d', red: '#b3261e', dim: '#9c8d73', alpha: 'ff', hi: '33', green: '#2f7d32',
}, { card: 2, tile: 2, btn: 0.12, icon: 0.12, iconFill: false, bw: 2, gap: 10, fx: 'hard', hardColor: '#2a2118', font: SERIF, caps: true, rail: 'bar', indicator: 'bottom', track: 3 });

THEMES.sticker = make('sticker', 'Çıkartma', {
  bg: '#fff3d6', rail: '#ffffff', card: '#ffffff', key: '#ffe3a8', accent: '#ff5d73', line: '31,31,31', lineA: 0.95,
  text: '#1f1f1f', sub: '#4a4a4a', artist: '#6b6b6b', title: '#111111', red: '#e5233f', dim: '#a89a7a', alpha: 'ff', hi: '40', green: '#1f9d55',
}, { card: 22, tile: 16, btn: 0.5, icon: 0.5, bw: 3, gap: 12, fx: 'hard', hardColor: '#1f1f1f', corners: 'tab', rail: 'bar', indicator: 'fill', track: 9 });

export const THEME_IDS = Object.keys(THEMES);

export const LEGACY_THEME_ACCENTS = {
  magenta: '#ff8fec',
  ocean: '#8fd3ff',
  emerald: '#8fffb8',
  sunset: '#ffb86b',
  amethyst: '#c4a3ff',
  crimson: '#ff8f8f',
  graphite: '#e5e5ea',
  gold: '#ffd666',
};

export const ACCENT_PRESETS = [
  '#ff8fec', '#8fd3ff', '#8fffb8', '#ffb86b', '#c4a3ff', '#ff8f8f',
  '#ffe066', '#5eead4', '#f9a8d4', '#e5e5ea',
];

export const BASE_COLOR_PRESETS = [
  { id: 'black', label: 'Saf Siyah', hex: '#000000' },
  { id: 'darkgray', label: 'Koyu Gri', hex: '#16181d' },
  { id: 'navy', label: 'Gece Mavisi', hex: '#0b162c' },
  { id: 'forest', label: 'Orman Yeşili', hex: '#0c1f17' },
  { id: 'burgundy', label: 'Bordo', hex: '#260b14' },
  { id: 'plum', label: 'Gece Moru', hex: '#191028' },
  { id: 'white', label: 'Açık Beyaz', hex: '#f4f5f8' },
  { id: 'cream', label: 'Sıcak Krem', hex: '#f3ead8' },
];

export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');

export function getThemeDefaultAccent(themeId, scheme) {
  const resolved =
    themeId === 'system'
      ? THEMES[scheme === 'dark' ? 'dark' : 'light']
      : THEMES[themeId] || THEMES.light;
  if (resolved && isHex(resolved.defaultAccent)) return resolved.defaultAccent.toLowerCase();
  const raw = resolved && typeof resolved.ACCENT === 'string' ? resolved.ACCENT.slice(0, 7) : '';
  return isHex(raw) ? raw.toLowerCase() : '#2563eb';
}

function enrichSurface(theme, classicUi = false, liquidGlass = false) {
  const isLight = relLuminance(theme.C.bg) > 0.22 || luminance(theme.C.bg) > 0.55;
  const isGlass = Boolean(liquidGlass);
  const accentFg = readableOn(theme.ACCENT);
  const accentRgb = hexToRgb(theme.ACCENT) || [10, 132, 255];
  const fallbackLine = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)';
  const hairline = theme.C.hairline || (
    hasVisibleAlpha(theme.C.line)
      ? (isLight ? 'rgba(15,23,42,0.12)' : theme.C.line)
      : fallbackLine
  );
  const tintRgb = theme.baseLineRgb || (isLight ? [15, 23, 42] : [255, 255, 255]);

  let surfaceOverrides = null;
  const hasBitmapTexture = Boolean(theme.shape && (theme.shape.pixel || theme.shape.skin));
  if (isGlass) {
    const bgRgb = parseColorRgb(theme.C.bg) || (isLight ? [243, 245, 248] : [12, 16, 24]);
    const cardBase = parseColorRgb(theme.C.card) || bgRgb;
    const railBase = parseColorRgb(theme.C.rail) || cardBase;
    const keyBase = parseColorRgb(theme.C.key) || cardBase;

    if (isLight) {
      surfaceOverrides = {
        card: rgbaOf(mixRgb(cardBase, [255, 255, 255], 0.35), 0.64),
        rail: rgbaOf(mixRgb(railBase, [255, 255, 255], 0.38), 0.7),
        key: rgbaOf(mixRgb(keyBase, [255, 255, 255], 0.22), 0.58),
        hairline: rgbaOf(tintRgb, 0.13),
        line: rgbaOf(tintRgb, 0.18),
      };
    } else if (hasBitmapTexture) {
      surfaceOverrides = {
        card: rgbaOf(mixRgb(cardBase, [255, 255, 255], 0.09), 0.56),
        rail: rgbaOf(mixRgb(railBase, [255, 255, 255], 0.08), 0.62),
        key: rgbaOf(mixRgb(keyBase, [255, 255, 255], 0.11), 0.52),
        hairline: rgbaOf(tintRgb, 0.16),
        line: rgbaOf(tintRgb, 0.22),
      };
    } else {
      const crystalSlate = [145, 175, 210];
      surfaceOverrides = {
        bg: theme.hasCustomBase ? theme.C.bg : '#0d111d',
        card: rgbaOf(mixRgb(cardBase, crystalSlate, 0.28), 0.44),
        rail: rgbaOf(mixRgb(railBase, crystalSlate, 0.26), 0.46),
        key: rgbaOf(mixRgb(keyBase, crystalSlate, 0.32), 0.42),
        hairline: rgbaOf(tintRgb, 0.13),
        line: rgbaOf(tintRgb, 0.17),
      };
    }
  }

  const baseEnriched = {
    ...theme,
    isLight,
    isLiquidGlass: isGlass,
    classicUi: false,
    soundShape: theme.shape,
    C: {
      ...theme.C,
      ...(surfaceOverrides || null),
      isLiquidGlass: isGlass,
      subtle: `rgba(${tintRgb[0]},${tintRgb[1]},${tintRgb[2]},${isLight ? 0.045 : 0.055})`,
      subtleStrong: `rgba(${tintRgb[0]},${tintRgb[1]},${tintRgb[2]},${isLight ? 0.095 : 0.11})`,
      track: `rgba(${tintRgb[0]},${tintRgb[1]},${tintRgb[2]},${isLight ? 0.11 : 0.12})`,
      hairline: surfaceOverrides ? surfaceOverrides.hairline : hairline,
      accentFg,
      accentSoft: `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${isLight ? 0.12 : 0.16})`,
    },
  };

  if (!classicUi) return baseEnriched;

  return {
    ...baseEnriched,
    classicUi: true,
    railActive: `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${isLight ? 0.12 : 0.16})`,
    tileOn: `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${isLight ? 0.14 : 0.18})`,
    shape: CLASSIC_UI_SHAPE,
    C: {
      ...baseEnriched.C,
      line: surfaceOverrides
        ? surfaceOverrides.line
        : theme.C.hairline
          ? baseEnriched.C.line
          : hairline,
      onAccent: accentFg,
    },
  };
}

export function buildTheme(id, customAccent, scheme, classicUi = false, customBase = null, liquidGlass = false) {
  const base = id === 'system' ? THEMES[scheme === 'dark' ? 'dark' : 'light'] : THEMES[id] || THEMES.light;
  let resolved = base;

  if (id === 'custom' && isHex(customBase)) {
    const derived = deriveBasePalette(customBase);
    resolved = {
      ...resolved,
      hasCustomBase: true,
      baseLineRgb: derived.lineRgb,
      RED: derived.red,
      shape: resolved.shape.fx === 'hard' ? { ...resolved.shape, hardColor: derived.hardColor } : resolved.shape,
      C: {
        ...resolved.C,
        ...derived.C,
        onAccent: readableOn(resolved.ACCENT),
      },
    };
  }

  if (isHex(customAccent)) {
    const cleanAccent = customAccent.toLowerCase();
    const [r, g, b] = hexToRgb(cleanAccent);
    resolved = {
      ...resolved,
      ACCENT: cleanAccent + (classicUi ? 'ff' : 'cd'),
      railActive: `rgba(${r},${g},${b},0.14)`,
      tileOn: `rgba(${r},${g},${b},0.16)`,
      C: {
        ...resolved.C,
        keyHi: cleanAccent + '7b',
        onAccent: readableOn(cleanAccent),
      },
    };
  }
  return enrichSurface(resolved, classicUi, liquidGlass);
}

export const ThemeContext = createContext(enrichSurface(THEMES.light, false, false));
export const useTheme = () => useContext(ThemeContext);
