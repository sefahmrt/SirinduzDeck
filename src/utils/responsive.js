import { createContext, useContext, useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const UiScaleContext = createContext(1);
export const UiScaleProvider = UiScaleContext.Provider;
export const useUiScale = () => useContext(UiScaleContext);

export function scaleFonts(styles, k) {
  if (!k || k === 1) return styles;
  const out = {};
  Object.keys(styles).forEach((key) => {
    const v = styles[key];
    if (v && typeof v === 'object' && typeof v.fontSize === 'number') {
      const next = { ...v, fontSize: Math.round(v.fontSize * k * 2) / 2 };
      if (typeof v.lineHeight === 'number') next.lineHeight = Math.round(v.lineHeight * k);
      out[key] = next;
    } else {
      out[key] = v;
    }
  });
  return out;
}

export function computeResponsive(width, height, insets, scale = 1) {
  const safeW = Math.max(1, width || 360);
  const safeH = Math.max(1, height || 640);
  const isLandscape = safeW > safeH;
  const isPortrait = !isLandscape;
  const shortSide = Math.min(safeW, safeH);
  const longSide = Math.max(safeW, safeH);
  const isCompact = safeW < 420;
  const isShortLandscape = isLandscape && safeH < 440;
  const isTablet = shortSide >= 600;
  const fontScale = clamp(shortSide / 390, 0.86, 1.15);
  const spaceScale = clamp(shortSide / 390, 0.85, 1.18);

  const fs = (size, min, max) => {
    const lo = typeof min === 'number' ? min : Math.round(size * 0.84);
    const hi = typeof max === 'number' ? max : Math.round(size * 1.18);
    return Math.round(clamp(Math.round(size * fontScale * 2) / 2, lo, hi) * scale * 2) / 2;
  };

  const sp = (size) => Math.round(size * spaceScale * scale);
  const ic = (size) => Math.round(size * clamp(fontScale, 0.9, 1.12) * scale);

  return {
    width: safeW,
    height: safeH,
    isLandscape,
    isPortrait,
    shortSide,
    longSide,
    isCompact,
    isShortLandscape,
    isTablet,
    fontScale,
    spaceScale,
    uiScale: scale,
    insets: insets || { top: 0, bottom: 0, left: 0, right: 0 },
    fs,
    sp,
    ic,
  };
}

const insetsCache = {};

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const raw = useSafeAreaInsets();
  const scale = useUiScale();
  return useMemo(() => {
    const portrait = height >= width;
    const phone = Math.min(width, height) < 600;
    const stale = Platform.OS === 'ios' && phone && (portrait ? raw.left > 0 || raw.right > 0 : raw.top > 0);
    const key = portrait ? 'p' : 'l';
    if (!stale) insetsCache[key] = raw;
    const edge = Math.max(raw.top, raw.left, raw.right);
    const fallback = portrait
      ? { top: edge, bottom: raw.bottom, left: 0, right: 0 }
      : { top: 0, bottom: raw.bottom, left: edge, right: edge };
    return computeResponsive(width, height, stale ? insetsCache[key] || fallback : raw, scale);
  }, [width, height, raw.top, raw.bottom, raw.left, raw.right, scale]);
}
