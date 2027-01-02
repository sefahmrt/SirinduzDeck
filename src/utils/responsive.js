import { createContext, useContext, useMemo, useRef } from 'react';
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

export function normalizeDimensions(width, height) {
  const safeW = Number.isFinite(width) && width > 0 ? width : 360;
  const safeH = Number.isFinite(height) && height > 0 ? height : 640;
  const isLandscape = safeW > safeH;
  const isPortrait = !isLandscape;
  const orientation = isLandscape ? 'landscape' : 'portrait';
  const shortSide = Math.min(safeW, safeH);
  const longSide = Math.max(safeW, safeH);
  return {
    width: safeW,
    height: safeH,
    isLandscape,
    isPortrait,
    orientation,
    shortSide,
    longSide,
  };
}

export function sanitizeInsets(insets) {
  if (!insets || typeof insets !== 'object') {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
  const top = Number.isFinite(insets.top) && insets.top > 0 ? insets.top : 0;
  const bottom = Number.isFinite(insets.bottom) && insets.bottom > 0 ? insets.bottom : 0;
  const left = Number.isFinite(insets.left) && insets.left > 0 ? insets.left : 0;
  const right = Number.isFinite(insets.right) && insets.right > 0 ? insets.right : 0;
  return { top, bottom, left, right };
}

export function hasNonZeroInsets(insets) {
  if (!insets) return false;
  return insets.top > 0 || insets.bottom > 0 || insets.left > 0 || insets.right > 0;
}

export function insetsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.top === b.top && a.bottom === b.bottom && a.left === b.left && a.right === b.right;
}

export function getEdgeInsets(insets, isLandscape, isPhone = true, platform = Platform.OS) {
  const clean = sanitizeInsets(insets);
  if (platform === 'ios' && isPhone) {
    return isLandscape
      ? {
          top: 0,
          bottom: Math.min(clean.bottom, 21),
          left: clean.left,
          right: clean.right,
        }
      : {
          top: clean.top,
          bottom: clean.bottom,
          left: 0,
          right: 0,
        };
  }
  return isLandscape
    ? {
        top: clean.top,
        bottom: clean.bottom,
        left: clean.left,
        right: clean.right,
      }
    : {
        top: clean.top,
        bottom: clean.bottom,
        left: isPhone ? 0 : clean.left,
        right: isPhone ? 0 : clean.right,
      };
}

export function shouldUpdateLayoutSize(prev, next, threshold = 1) {
  if (!next || !Number.isFinite(next.w) || !Number.isFinite(next.h)) return false;
  if (next.w <= 0 || next.h <= 0) return false;
  if (!prev || !Number.isFinite(prev.w) || !Number.isFinite(prev.h) || prev.w <= 0 || prev.h <= 0) {
    return true;
  }
  const delta = Math.max(0.5, threshold);
  return Math.abs(prev.w - next.w) >= delta || Math.abs(prev.h - next.h) >= delta;
}

export function shouldUpdateLayoutSpan(prev, next, threshold = 1, minSpan = 1) {
  if (!Number.isFinite(next) || next < minSpan) return false;
  if (!Number.isFinite(prev) || prev < minSpan) return true;
  const delta = Math.max(0.5, threshold);
  return Math.abs(prev - next) >= delta;
}

export function isStaleOrientationLayout(layoutW, layoutH, isLandscape, tolerance = 2) {
  if (!Number.isFinite(layoutW) || !Number.isFinite(layoutH) || layoutW <= 0 || layoutH <= 0) {
    return true;
  }
  const tol = Math.max(0, tolerance);
  if (isLandscape) {
    return layoutH > layoutW + tol;
  }
  return layoutW > layoutH + tol;
}

const insetsCache = {
  portrait: null,
  landscape: null,
};

export function resolveSafeInsets(rawInsets, width, height, platform = Platform.OS) {
  const dims = normalizeDimensions(width, height);
  const raw = sanitizeInsets(rawInsets);
  const isPhone = dims.shortSide < 600;
  const key = dims.orientation;
  const otherKey = dims.isLandscape ? 'portrait' : 'landscape';
  const cachedCurrent = insetsCache[key];
  const cachedOther = insetsCache[otherKey];
  const rawHasAny = hasNonZeroInsets(raw);

  const isIosPhoneStale =
    platform === 'ios' &&
    isPhone &&
    (dims.isPortrait ? raw.left > 0 || raw.right > 0 : raw.top > 0);

  const isAndroidPhoneStale =
    platform === 'android' &&
    isPhone &&
    (dims.isPortrait
      ? (raw.left > 0 || raw.right > 0) && raw.top === 0
      : raw.top > 0 &&
        raw.left === 0 &&
        raw.right === 0 &&
        Boolean(cachedCurrent && (cachedCurrent.left > 0 || cachedCurrent.right > 0)) &&
        Boolean(cachedOther && raw.top === cachedOther.top));

  const isTransientZero =
    !rawHasAny &&
    (hasNonZeroInsets(cachedCurrent) ||
      (platform === 'ios' && isPhone && hasNonZeroInsets(cachedOther)));

  if (!isIosPhoneStale && !isAndroidPhoneStale && !isTransientZero) {
    const normalized = getEdgeInsets(raw, dims.isLandscape, isPhone, platform);
    if (!insetsEqual(cachedCurrent, normalized)) {
      insetsCache[key] = normalized;
    }
    return insetsCache[key] || normalized;
  }

  if (cachedCurrent && (hasNonZeroInsets(cachedCurrent) || !isTransientZero)) {
    return cachedCurrent;
  }

  const source = rawHasAny ? raw : cachedOther || raw;
  const edge = Math.max(source.top, source.left, source.right);
  if (dims.isPortrait) {
    const portraitBottom =
      platform === 'ios' && isPhone && edge >= 44 && source.bottom > 0
        ? Math.max(source.bottom, 34)
        : source.bottom;
    return { top: edge, bottom: portraitBottom, left: 0, right: 0 };
  }
  return {
    top: platform === 'ios' && isPhone ? 0 : source.left > 0 || source.right > 0 ? source.top : 0,
    bottom: platform === 'ios' && isPhone ? Math.min(source.bottom, 21) : source.bottom,
    left: edge,
    right: edge,
  };
}

export function computeResponsive(width, height, insets, scale = 1) {
  const dims = normalizeDimensions(width, height);
  const { width: safeW, height: safeH, isLandscape, isPortrait, orientation, shortSide, longSide } = dims;
  const isCompact = safeW < 420;
  const isShortLandscape = isLandscape && safeH < 440;
  const isTablet = shortSide >= 600;
  const fontScale = clamp(shortSide / 390, 0.86, 1.15);
  const spaceScale = clamp(shortSide / 390, 0.85, 1.18);
  const cleanInsets = sanitizeInsets(insets);
  const edgeInsets = getEdgeInsets(cleanInsets, isLandscape, !isTablet);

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
    orientation,
    shortSide,
    longSide,
    isCompact,
    isShortLandscape,
    isTablet,
    fontScale,
    spaceScale,
    uiScale: scale,
    insets: cleanInsets,
    edgeInsets,
    fs,
    sp,
    ic,
  };
}

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const raw = useSafeAreaInsets();
  const scale = useUiScale();
  const lastValidDimsRef = useRef({ width: 360, height: 640 });
  const hasValidDims = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
  if (hasValidDims) {
    lastValidDimsRef.current = { width, height };
  }
  const effW = hasValidDims ? width : lastValidDimsRef.current.width;
  const effH = hasValidDims ? height : lastValidDimsRef.current.height;

  return useMemo(() => {
    const resolvedInsets = resolveSafeInsets(raw, effW, effH, Platform.OS);
    return computeResponsive(effW, effH, resolvedInsets, scale);
  }, [effW, effH, raw.top, raw.bottom, raw.left, raw.right, scale]);
}
