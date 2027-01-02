import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient as SvgRadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { GLASS, useTheme } from '../themes/theme';
import { shouldUpdateLayoutSize } from '../utils/responsive';

let NativeGlassView = null;
let checkLiquidGlassAvailable = null;

try {
  const mod = require('expo-glass-effect');
  NativeGlassView = mod && mod.GlassView ? mod.GlassView : null;
  checkLiquidGlassAvailable =
    mod && typeof mod.isLiquidGlassAvailable === 'function' ? mod.isLiquidGlassAvailable : null;
} catch {
  NativeGlassView = null;
  checkLiquidGlassAvailable = null;
}

const DEFAULT_ACCENT_RGB = { r: 79, g: 140, b: 255 };

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseColorToRgb(color) {
  if (!color || typeof color !== 'string') return null;
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
      return { r, g, b };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
      return { r, g, b };
    }
    return null;
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return {
      r: clampByte(Number(rgbMatch[1])),
      g: clampByte(Number(rgbMatch[2])),
      b: clampByte(Number(rgbMatch[3])),
    };
  }
  return null;
}

function rgbToHex(rgb) {
  const toHex = (v) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

function rgbaStr(rgb, alpha) {
  return `rgba(${clampByte(rgb.r)},${clampByte(rgb.g)},${clampByte(rgb.b)},${alpha})`;
}

function mixRgb(a, b, t) {
  return {
    r: clampByte(a.r + (b.r - a.r) * t),
    g: clampByte(a.g + (b.g - a.g) * t),
    b: clampByte(a.b + (b.b - a.b) * t),
  };
}

function getBlurTint(isDark) {
  if (Platform.OS === 'ios') {
    return isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight';
  }
  return isDark ? 'dark' : 'light';
}

export function canUseNativeLiquidGlass() {
  if (Platform.OS !== 'ios' || !NativeGlassView) return false;
  try {
    return Boolean(checkLiquidGlassAvailable && checkLiquidGlassAvailable());
  } catch {
    return false;
  }
}

export function getLiquidGlassBorder(isDark = true, accentTint) {
  if (isDark) {
    return {
      borderWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.34)',
      borderLeftColor: 'rgba(255,255,255,0.18)',
      borderBottomColor: accentTint || 'rgba(255,255,255,0.18)',
      borderRightColor: accentTint || 'rgba(255,255,255,0.11)',
    };
  }
  return {
    borderWidth: 1.15,
    borderTopColor: 'rgba(255,255,255,0.94)',
    borderLeftColor: 'rgba(255,255,255,0.78)',
    borderBottomColor: accentTint || 'rgba(15,23,42,0.16)',
    borderRightColor: accentTint || 'rgba(15,23,42,0.12)',
  };
}

export function getDiagonalFresnelRimColors(isDark = true, emphasized = false, accentColor) {
  const accentRgb = parseColorToRgb(accentColor);
  if (accentRgb) {
    const softAccent = mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.45);
    return [
      'rgba(255,255,255,0.92)',
      rgbaStr(softAccent, 0.46),
      rgbaStr(accentRgb, 0.22),
      rgbaStr(softAccent, 0.44),
      rgbaStr(softAccent, 0.80),
    ];
  }
  if (isDark) {
    if (emphasized) {
      return [
        'rgba(255,255,255,0.92)',
        'rgba(255,255,255,0.24)',
        'rgba(255,255,255,0.12)',
        'rgba(255,255,255,0.24)',
        'rgba(255,255,255,0.72)',
      ];
    }
    return [
      'rgba(255,255,255,0.84)',
      'rgba(255,255,255,0.18)',
      'rgba(255,255,255,0.10)',
      'rgba(255,255,255,0.18)',
      'rgba(255,255,255,0.62)',
    ];
  }
  if (emphasized) {
    return [
      'rgba(255,255,255,0.94)',
      'rgba(255,255,255,0.44)',
      'rgba(15,23,42,0.15)',
      'rgba(255,255,255,0.44)',
      'rgba(255,255,255,0.82)',
    ];
  }
  return [
    'rgba(255,255,255,0.88)',
    'rgba(255,255,255,0.36)',
    'rgba(15,23,42,0.13)',
    'rgba(255,255,255,0.36)',
    'rgba(255,255,255,0.74)',
  ];
}

const VARIANT_SPEC = {
  card: {
    rimWidth: 1.05,
    tlRim: 0.62,
    midRim: 0.17,
    brRim: 0.44,
    topDepth: 10,
    bottomDepth: 8,
    sideDepth: 7,
    topOp: 0.125,
    bottomOp: 0.08,
    sideOp: 0.055,
    tlCornerOp: 0.08,
    brCornerOp: 0.058,
    tlGlint: 0.74,
    brGlint: 0.44,
  },
  capsule: {
    rimWidth: 1.1,
    tlRim: 0.66,
    midRim: 0.20,
    brRim: 0.48,
    topDepth: 10,
    bottomDepth: 8,
    sideDepth: 7,
    topOp: 0.13,
    bottomOp: 0.085,
    sideOp: 0.058,
    tlCornerOp: 0.085,
    brCornerOp: 0.062,
    tlGlint: 0.76,
    brGlint: 0.46,
  },
  lens: {
    rimWidth: 1.05,
    tlRim: 0.64,
    midRim: 0.18,
    brRim: 0.44,
    topDepth: 9,
    bottomDepth: 7,
    sideDepth: 7,
    topOp: 0.12,
    bottomOp: 0.075,
    sideOp: 0.052,
    tlCornerOp: 0.078,
    brCornerOp: 0.056,
    tlGlint: 0.70,
    brGlint: 0.42,
  },
  pill: {
    rimWidth: 1.0,
    tlRim: 0.60,
    midRim: 0.17,
    brRim: 0.42,
    topDepth: 8,
    bottomDepth: 7,
    sideDepth: 7,
    topOp: 0.115,
    bottomOp: 0.072,
    sideOp: 0.05,
    tlCornerOp: 0.072,
    brCornerOp: 0.052,
    tlGlint: 0.70,
    brGlint: 0.42,
  },
};

export const LiquidGlassOverlay = React.memo(function LiquidGlassOverlay({
  radius = 24,
  isDark = true,
  variant = 'capsule',
  accentColor,
  active,
  style,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const sizeRef = useRef({ w: 0, h: 0 });
  const pendingSizeRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(
    () => () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      pendingSizeRef.current = null;
    },
    []
  );

  const handleLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const { width, height } = layout;
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    const w = Math.round(width);
    const h = Math.round(height);
    if (w < 4 || h < 4) return;
    const next = { w, h };
    if (sizeRef.current.w < 4 || sizeRef.current.h < 4) {
      sizeRef.current = next;
      pendingSizeRef.current = null;
      setSize(next);
      return;
    }
    const baseline = pendingSizeRef.current || sizeRef.current;
    if (!shouldUpdateLayoutSize(baseline, next, 2)) return;
    pendingSizeRef.current = next;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const committed = pendingSizeRef.current;
      pendingSizeRef.current = null;
      if (!committed || !shouldUpdateLayoutSize(sizeRef.current, committed, 2)) return;
      sizeRef.current = committed;
      setSize(committed);
    });
  }, []);

  const isAccentActive = active === true || (active === undefined && Boolean(accentColor));
  const accentRgb = useMemo(
    () => (isAccentActive ? parseColorToRgb(accentColor) || DEFAULT_ACCENT_RGB : null),
    [isAccentActive, accentColor]
  );

  const spec = VARIANT_SPEC[variant] || VARIANT_SPEC.capsule;
  const { w, h } = size;

  const svgContent = useMemo(() => {
    if (w < 4 || h < 4) return null;

    const r = Math.min(radius, w / 2, h / 2);
    const rimW = isAccentActive ? Math.max(spec.rimWidth, 1.08) : spec.rimWidth;
    const rimHalf = rimW / 2;
    const rimWRect = Math.max(0, w - rimW);
    const rimHRect = Math.max(0, h - rimW);
    const rimR = Math.max(0, r - rimHalf);

    const topDepth = Math.min(spec.topDepth, Math.max(6, h * 0.28));
    const bottomDepth = Math.min(spec.bottomDepth, Math.max(5, h * 0.24));
    const sideDepth = Math.min(spec.sideDepth, Math.max(5, w * 0.16));

    const tlCornerRx = Math.min(w * 0.28, Math.max(r * 1.15, 20));
    const tlCornerRy = Math.min(h * 0.34, Math.max(r * 1.1, 18));
    const brCornerRx = Math.min(w * 0.26, Math.max(r * 1.1, 18));
    const brCornerRy = Math.min(h * 0.32, Math.max(r * 1.05, 16));

    const bevelOffset = 2.5;
    const bevelRectW = Math.max(0, w - bevelOffset * 2);
    const bevelRectH = Math.max(0, h - bevelOffset * 2);
    const bevelR = Math.max(0, r - bevelOffset);
    const showInnerBevel = bevelRectW > 4 && bevelRectH > 4;

    const arcInset = 2.75;
    const ar = Math.max(2, r - arcInset);
    const tailX = Math.min(8, Math.max(0, (w - 2 * r) * 0.12));
    const tailY = Math.min(8, Math.max(0, (h - 2 * r) * 0.12));
    const showCornerArcs = w > arcInset * 2 + 4 && h > arcInset * 2 + 4 && ar >= 2;
    const tlPathD = `M ${arcInset} ${r + tailY} L ${arcInset} ${r} A ${ar} ${ar} 0 0 1 ${r} ${arcInset} L ${r + tailX} ${arcInset}`;
    const brPathD = `M ${w - arcInset} ${h - r - tailY} L ${w - arcInset} ${h - r} A ${ar} ${ar} 0 0 1 ${w - r} ${h - arcInset} L ${w - r - tailX} ${h - arcInset}`;

    const accentHex = accentRgb ? rgbToHex(accentRgb) : null;
    const accentLightHex = accentRgb
      ? rgbToHex(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.56))
      : null;
    const washTintHex = accentRgb ? accentLightHex : '#D2E6FF';

    const clipId = `clp_${uid}`;
    const rimGradId = `rim_${uid}`;
    const innerBevelId = `ibv_${uid}`;
    const surfaceSheenId = `shn_${uid}`;
    const topWashId = `twsh_${uid}`;
    const bottomWashId = `bwsh_${uid}`;
    const leftWashId = `lwsh_${uid}`;
    const rightWashId = `rwsh_${uid}`;
    const tlCornerId = `ctl_${uid}`;
    const brCornerId = `cbr_${uid}`;
    const tlGlintId = `gtl_${uid}`;
    const brGlintId = `gbr_${uid}`;
    const causticId = `cst_${uid}`;
    const accentGlowId = `agl_${uid}`;

    const tlRimOp = isDark ? spec.tlRim : Math.min(0.76, spec.tlRim * 1.1);
    const midRimOp = isDark ? spec.midRim : Math.min(0.24, spec.midRim * 1.15);
    const brRimOp = isDark ? spec.brRim : Math.min(0.56, spec.brRim * 1.12);

    const topOp = isDark ? spec.topOp : spec.topOp * 0.88;
    const bottomOp = isDark ? spec.bottomOp : spec.bottomOp * 0.84;
    const sideOp = isDark ? spec.sideOp : spec.sideOp * 0.84;
    const tlCornerOp = isDark ? spec.tlCornerOp : spec.tlCornerOp * 0.84;
    const brCornerOp = isDark ? spec.brCornerOp : spec.brCornerOp * 0.84;

    const tlGlintOp = isDark ? spec.tlGlint : Math.min(0.80, spec.tlGlint * 1.04);
    const brGlintOp = isDark ? spec.brGlint : Math.min(0.54, spec.brGlint * 1.04);
    const tlArcPeak = isAccentActive ? Math.min(0.82, tlGlintOp * 1.08) : tlGlintOp;
    const brArcPeak = isAccentActive ? Math.min(0.54, brGlintOp * 1.1) : brGlintOp;

    const rimStops = accentRgb
      ? [
          { offset: '0%', stopColor: '#FFFFFF', stopOpacity: isDark ? 0.64 : 0.72 },
          { offset: '18%', stopColor: accentLightHex, stopOpacity: isDark ? 0.34 : 0.38 },
          { offset: '50%', stopColor: accentHex, stopOpacity: isDark ? 0.18 : 0.22 },
          { offset: '82%', stopColor: accentLightHex, stopOpacity: isDark ? 0.30 : 0.34 },
          { offset: '100%', stopColor: accentLightHex, stopOpacity: isDark ? 0.48 : 0.54 },
        ]
      : [
          { offset: '0%', stopColor: '#FFFFFF', stopOpacity: tlRimOp },
          { offset: '14%', stopColor: '#FFFFFF', stopOpacity: Math.max(midRimOp + 0.08, isDark ? 0.28 : 0.34) },
          { offset: '38%', stopColor: '#FFFFFF', stopOpacity: midRimOp },
          { offset: '64%', stopColor: '#FFFFFF', stopOpacity: midRimOp },
          { offset: '86%', stopColor: '#FFFFFF', stopOpacity: Math.max(midRimOp + 0.05, isDark ? 0.24 : 0.30) },
          { offset: '100%', stopColor: '#FFFFFF', stopOpacity: brRimOp },
        ];

    return (
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <ClipPath id={clipId}>
            <Rect x={0} y={0} width={w} height={h} rx={r} ry={r} />
          </ClipPath>

          <SvgLinearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {rimStops.map((s) => (
              <Stop
                key={s.offset}
                offset={s.offset}
                stopColor={s.stopColor}
                stopOpacity={s.stopOpacity}
              />
            ))}
          </SvgLinearGradient>

          <SvgLinearGradient id={surfaceSheenId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#D2E6FF" stopOpacity={isDark ? 0.06 : 0.08} />
            <Stop offset="48%" stopColor="#D2E6FF" stopOpacity={isDark ? 0.018 : 0.024} />
            <Stop offset="100%" stopColor="#D2E6FF" stopOpacity={0} />
          </SvgLinearGradient>

          <SvgLinearGradient id={topWashId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={topOp} />
            <Stop offset="40%" stopColor={washTintHex} stopOpacity={Math.min(0.025, topOp * 0.21)} />
            <Stop offset="100%" stopColor={washTintHex} stopOpacity={0} />
          </SvgLinearGradient>

          <SvgLinearGradient id={bottomWashId} x1="0%" y1="100%" x2="0%" y2="0%">
            <Stop
              offset="0%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={bottomOp}
            />
            <Stop offset="40%" stopColor={washTintHex} stopOpacity={Math.min(0.022, bottomOp * 0.24)} />
            <Stop offset="100%" stopColor={washTintHex} stopOpacity={0} />
          </SvgLinearGradient>

          <SvgLinearGradient id={leftWashId} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={sideOp} />
            <Stop offset="40%" stopColor={washTintHex} stopOpacity={sideOp * 0.24} />
            <Stop offset="100%" stopColor={washTintHex} stopOpacity={0} />
          </SvgLinearGradient>

          <SvgLinearGradient id={rightWashId} x1="100%" y1="0%" x2="0%" y2="0%">
            <Stop
              offset="0%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={sideOp * 0.85}
            />
            <Stop offset="40%" stopColor={washTintHex} stopOpacity={sideOp * 0.20} />
            <Stop offset="100%" stopColor={washTintHex} stopOpacity={0} />
          </SvgLinearGradient>

          <SvgRadialGradient id={tlCornerId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={tlCornerOp} />
            <Stop offset="42%" stopColor={washTintHex} stopOpacity={tlCornerOp * 0.26} />
            <Stop offset="100%" stopColor={washTintHex} stopOpacity={0} />
          </SvgRadialGradient>

          <SvgRadialGradient id={brCornerId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop
              offset="0%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={brCornerOp}
            />
            <Stop offset="42%" stopColor={washTintHex} stopOpacity={brCornerOp * 0.24} />
            <Stop offset="100%" stopColor={washTintHex} stopOpacity={0} />
          </SvgRadialGradient>

          <SvgLinearGradient id={innerBevelId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.09 : 0.12} />
            <Stop offset="28%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.025 : 0.035} />
            <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="74%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={isDark ? 0.018 : 0.025} />
            <Stop offset="100%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={isDark ? 0.06 : 0.08} />
          </SvgLinearGradient>

          <SvgLinearGradient id={tlGlintId} x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="24%" stopColor="#FFFFFF" stopOpacity={tlArcPeak * 0.48} />
            <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={tlArcPeak} />
            <Stop offset="76%" stopColor="#FFFFFF" stopOpacity={tlArcPeak * 0.48} />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgLinearGradient>

          <SvgLinearGradient id={brGlintId} x1="100%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={0} />
            <Stop offset="24%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={brArcPeak * 0.48} />
            <Stop offset="50%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={brArcPeak} />
            <Stop offset="76%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={brArcPeak * 0.48} />
            <Stop offset="100%" stopColor={accentRgb ? accentLightHex : '#FFFFFF'} stopOpacity={0} />
          </SvgLinearGradient>

          {accentRgb ? (
            <SvgRadialGradient id={causticId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor={accentLightHex} stopOpacity={isDark ? 0.20 : 0.16} />
              <Stop offset="48%" stopColor={accentHex} stopOpacity={isDark ? 0.07 : 0.06} />
              <Stop offset="100%" stopColor={accentHex} stopOpacity={0} />
            </SvgRadialGradient>
          ) : null}

          {accentRgb ? (
            <SvgLinearGradient id={accentGlowId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.08 : 0.14} />
              <Stop offset="45%" stopColor={accentHex} stopOpacity={0} />
              <Stop offset="100%" stopColor={accentLightHex} stopOpacity={isDark ? 0.10 : 0.10} />
            </SvgLinearGradient>
          ) : null}
        </Defs>

        <G clipPath={`url(#${clipId})`}>
          <Rect x={0} y={0} width={w} height={h} fill={`url(#${surfaceSheenId})`} />

          {accentRgb ? (
            <Rect
              x={0}
              y={0}
              width={w}
              height={h}
              fill={`url(#${accentGlowId})`}
            />
          ) : null}

          {accentRgb ? (
            <Ellipse
              cx={w * 0.52}
              cy={h * 0.94}
              rx={Math.max(14, w * 0.36)}
              ry={Math.max(6, h * 0.26)}
              fill={`url(#${causticId})`}
            />
          ) : null}

          <Rect x={0} y={0} width={w} height={topDepth} fill={`url(#${topWashId})`} />
          <Rect x={0} y={h - bottomDepth} width={w} height={bottomDepth} fill={`url(#${bottomWashId})`} />
          <Rect x={0} y={0} width={sideDepth} height={h} fill={`url(#${leftWashId})`} />
          <Rect x={w - sideDepth} y={0} width={sideDepth} height={h} fill={`url(#${rightWashId})`} />

          <Ellipse cx={0} cy={0} rx={tlCornerRx} ry={tlCornerRy} fill={`url(#${tlCornerId})`} />
          <Ellipse cx={w} cy={h} rx={brCornerRx} ry={brCornerRy} fill={`url(#${brCornerId})`} />
        </G>

        {!isDark ? (
          <Rect
            x={0.5}
            y={0.5}
            width={Math.max(0, w - 1)}
            height={Math.max(0, h - 1)}
            rx={Math.max(0, r - 0.5)}
            ry={Math.max(0, r - 0.5)}
            fill="none"
            stroke={accentRgb ? accentHex : '#0F172A'}
            strokeOpacity={accentRgb ? 0.22 : 0.12}
            strokeWidth={1}
          />
        ) : null}

        {showInnerBevel ? (
          <Rect
            x={bevelOffset}
            y={bevelOffset}
            width={bevelRectW}
            height={bevelRectH}
            rx={bevelR}
            ry={bevelR}
            fill="none"
            stroke={`url(#${innerBevelId})`}
            strokeWidth={2}
          />
        ) : null}

        <Rect
          x={rimHalf}
          y={rimHalf}
          width={rimWRect}
          height={rimHRect}
          rx={rimR}
          ry={rimR}
          fill="none"
          stroke={`url(#${rimGradId})`}
          strokeWidth={rimW}
        />

        {showCornerArcs ? (
          <Path
            d={tlPathD}
            fill="none"
            stroke={`url(#${tlGlintId})`}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ) : null}
        {showCornerArcs ? (
          <Path
            d={brPathD}
            fill="none"
            stroke={`url(#${brGlintId})`}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
    );
  }, [w, h, radius, isDark, variant, spec, uid, isAccentActive, accentRgb]);

  return (
    <View
      pointerEvents="none"
      collapsable={false}
      onLayout={handleLayout}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, style]}
    >
      {svgContent}
    </View>
  );
});

export const CrispGlassEdges = React.memo(function CrispGlassEdges({
  radius = 20,
  isDark = true,
  accentColor,
  active,
  style,
}) {
  return (
    <LiquidGlassOverlay
      radius={radius}
      isDark={isDark}
      variant="card"
      accentColor={accentColor}
      active={active}
      style={style}
    />
  );
});

export const GlassCardSheen = React.memo(function GlassCardSheen({
  radius = 20,
  isDark = true,
  style,
  crisp = false,
  accentColor,
  active,
  variant = 'card',
}) {
  return (
    <LiquidGlassOverlay
      radius={radius}
      isDark={isDark}
      variant={crisp ? 'card' : variant}
      accentColor={accentColor}
      active={active}
      style={style}
    />
  );
});

export const LiquidGlassCircleOverlay = React.memo(function LiquidGlassCircleOverlay({
  size = 52,
  isDark = true,
  primary = false,
  droplet = false,
  accentColor,
  active,
  style,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);

  const isAccentActive = active === true || (active === undefined && Boolean(accentColor));
  const accentRgb = useMemo(
    () => (isAccentActive ? parseColorToRgb(accentColor) || DEFAULT_ACCENT_RGB : null),
    [isAccentActive, accentColor]
  );

  const radius = size / 2;
  const cx = radius;
  const cy = radius;
  const rimW = droplet ? 1.05 : primary ? 1.25 : 1.2;
  const rimR = Math.max(1, radius - rimW / 2);

  const bevelW = droplet ? Math.max(2.6, size * 0.14) : 0;
  const bevelR = droplet ? Math.max(1, radius - rimW - bevelW / 2) : 0;
  const showBevel = droplet && bevelR > 1.5;

  const lipW = droplet ? Math.max(1.4, bevelW * 0.44) : 0;
  const lipR = droplet ? Math.max(1, radius - rimW - lipW / 2) : 0;
  const showLip = showBevel && lipR > 1.5;

  const tlCx = size * (droplet ? 0.31 : 0.28);
  const tlCy = size * (droplet ? 0.24 : 0.15);
  const tlRx = size * (droplet ? 0.24 : 0.27);
  const tlRy = Math.max(1.4, size * (droplet ? 0.115 : 0.074));

  const brCx = size * (droplet ? 0.70 : 0.72);
  const brCy = size * (droplet ? 0.76 : 0.85);
  const brRx = size * (droplet ? 0.21 : 0.25);
  const brRy = Math.max(1.2, size * (droplet ? 0.10 : 0.068));

  const accentHex = accentRgb ? rgbToHex(accentRgb) : null;
  const accentLightHex = accentRgb
    ? rgbToHex(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.56))
    : null;
  const ringTintHex = accentRgb ? accentLightHex : '#EAF2FF';
  const ringEdgeHex = accentRgb ? accentLightHex : '#FFFFFF';

  const rimGradId = `crim_${uid}`;
  const innerRingId = `crng_${uid}`;
  const bevelGradId = `cbev_${uid}`;
  const lipGradId = `clip_${uid}`;
  const tlGlintId = `cgtl_${uid}`;
  const brGlintId = `cgbr_${uid}`;
  const causticId = `ccst_${uid}`;
  const lensBounceId = `clbn_${uid}`;
  const lensTopId = `cltp_${uid}`;

  const rimStops = accentRgb
    ? [
        { offset: '0%', stopColor: '#FFFFFF', stopOpacity: 0.82 },
        { offset: '22%', stopColor: accentLightHex, stopOpacity: 0.52 },
        { offset: '50%', stopColor: accentHex, stopOpacity: 0.20 },
        { offset: '80%', stopColor: accentLightHex, stopOpacity: 0.46 },
        { offset: '100%', stopColor: accentLightHex, stopOpacity: 0.72 },
      ]
    : [
        {
          offset: '0%',
          stopColor: '#FFFFFF',
          stopOpacity: isDark ? (droplet ? 0.80 : primary ? 0.90 : 0.84) : 0.80,
        },
        { offset: '20%', stopColor: '#FFFFFF', stopOpacity: isDark ? (droplet ? 0.28 : 0.34) : 0.36 },
        { offset: '50%', stopColor: '#FFFFFF', stopOpacity: isDark ? (droplet ? 0.11 : 0.16) : 0.15 },
        { offset: '82%', stopColor: '#FFFFFF', stopOpacity: isDark ? (droplet ? 0.26 : 0.32) : 0.34 },
        {
          offset: '100%',
          stopColor: '#FFFFFF',
          stopOpacity: isDark ? (droplet ? 0.64 : primary ? 0.74 : 0.66) : 0.68,
        },
      ];

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius, overflow: 'hidden' },
        style,
      ]}
    >
      <Svg pointerEvents="none" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <SvgLinearGradient id={rimGradId} x1="8%" y1="6%" x2="92%" y2="94%">
            {rimStops.map((s) => (
              <Stop
                key={s.offset}
                offset={s.offset}
                stopColor={s.stopColor}
                stopOpacity={s.stopOpacity}
              />
            ))}
          </SvgLinearGradient>

          {droplet ? (
            <SvgLinearGradient id={bevelGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop
                offset="0%"
                stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
                stopOpacity={isDark ? 0.26 : 0.36}
              />
              <Stop offset="22%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.065 : 0.12} />
              <Stop offset="40%" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="60%" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="78%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.055 : 0.09} />
              <Stop
                offset="100%"
                stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
                stopOpacity={isDark ? 0.22 : 0.28}
              />
            </SvgLinearGradient>
          ) : (
            <SvgRadialGradient id={innerRingId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor={ringTintHex} stopOpacity={0} />
              <Stop offset="68%" stopColor={ringTintHex} stopOpacity={0} />
              <Stop
                offset="82%"
                stopColor={ringTintHex}
                stopOpacity={isDark ? (primary ? 0.058 : 0.05) : 0.042}
              />
              <Stop
                offset="93%"
                stopColor={ringEdgeHex}
                stopOpacity={isDark ? (primary ? 0.155 : 0.14) : 0.12}
              />
              <Stop
                offset="100%"
                stopColor={ringEdgeHex}
                stopOpacity={isDark ? (primary ? 0.26 : 0.24) : 0.20}
              />
            </SvgRadialGradient>
          )}

          {droplet ? (
            <SvgLinearGradient id={lipGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop
                offset="0%"
                stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
                stopOpacity={isDark ? 0.15 : 0.26}
              />
              <Stop offset="28%" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="72%" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop
                offset="100%"
                stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
                stopOpacity={isDark ? 0.12 : 0.20}
              />
            </SvgLinearGradient>
          ) : null}

          <SvgRadialGradient id={tlGlintId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={droplet ? 0.94 : 0.92} />
            <Stop offset="42%" stopColor="#FFFFFF" stopOpacity={droplet ? 0.44 : 0.42} />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgRadialGradient>

          <SvgRadialGradient id={brGlintId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop
              offset="0%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={droplet ? 0.74 : 0.80}
            />
            <Stop
              offset="45%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={droplet ? 0.28 : 0.34}
            />
            <Stop
              offset="100%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={0}
            />
          </SvgRadialGradient>

          {accentRgb ? (
            <SvgRadialGradient id={causticId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor={accentLightHex} stopOpacity={0.44} />
              <Stop offset="55%" stopColor={accentHex} stopOpacity={0.16} />
              <Stop offset="100%" stopColor={accentHex} stopOpacity={0} />
            </SvgRadialGradient>
          ) : (
            <SvgRadialGradient id={lensBounceId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop
                offset="0%"
                stopColor="#FFFFFF"
                stopOpacity={isDark ? (droplet ? 0.26 : primary ? 0.30 : 0.25) : 0.30}
              />
              <Stop
                offset="52%"
                stopColor="#FFFFFF"
                stopOpacity={isDark ? (droplet ? 0.10 : primary ? 0.12 : 0.10) : 0.12}
              />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
            </SvgRadialGradient>
          )}

          {!accentRgb ? (
            <SvgRadialGradient id={lensTopId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop
                offset="0%"
                stopColor="#FFFFFF"
                stopOpacity={isDark ? (droplet ? 0.20 : primary ? 0.22 : 0.18) : 0.24}
              />
              <Stop offset="58%" stopColor="#FFFFFF" stopOpacity={isDark ? (droplet ? 0.05 : 0.08) : 0.09} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
            </SvgRadialGradient>
          ) : null}
        </Defs>

        {accentRgb ? (
          <Ellipse
            cx={cx}
            cy={size * 0.84}
            rx={size * 0.36}
            ry={size * 0.24}
            fill={`url(#${causticId})`}
          />
        ) : (
          <Ellipse
            cx={size * 0.65}
            cy={size * 0.77}
            rx={size * 0.29}
            ry={size * 0.17}
            rotation={-28}
            originX={size * 0.65}
            originY={size * 0.77}
            fill={`url(#${lensBounceId})`}
          />
        )}

        {!accentRgb ? (
          <Ellipse
            cx={size * 0.34}
            cy={size * 0.21}
            rx={size * 0.26}
            ry={size * 0.14}
            rotation={-32}
            originX={size * 0.34}
            originY={size * 0.21}
            fill={`url(#${lensTopId})`}
          />
        ) : null}

        {!droplet ? (
          <Circle cx={cx} cy={cy} r={radius} fill={`url(#${innerRingId})`} />
        ) : null}

        {showBevel ? (
          <Circle
            cx={cx}
            cy={cy}
            r={bevelR}
            fill="none"
            stroke={`url(#${bevelGradId})`}
            strokeWidth={bevelW}
          />
        ) : null}

        {showLip ? (
          <Circle
            cx={cx}
            cy={cy}
            r={lipR}
            fill="none"
            stroke={`url(#${lipGradId})`}
            strokeWidth={lipW}
          />
        ) : null}

        {!isDark ? (
          <Circle
            cx={cx}
            cy={cy}
            r={Math.max(1, radius - 0.5)}
            fill="none"
            stroke={accentRgb ? accentHex : '#0F172A'}
            strokeOpacity={accentRgb ? 0.26 : 0.15}
            strokeWidth={1}
          />
        ) : null}

        <Circle
          cx={cx}
          cy={cy}
          r={rimR}
          fill="none"
          stroke={`url(#${rimGradId})`}
          strokeWidth={rimW}
        />

        <Ellipse
          cx={tlCx}
          cy={tlCy}
          rx={tlRx}
          ry={tlRy}
          rotation={-36}
          originX={tlCx}
          originY={tlCy}
          fill={`url(#${tlGlintId})`}
        />
        <Ellipse
          cx={brCx}
          cy={brCy}
          rx={brRx}
          ry={brRy}
          rotation={-36}
          originX={brCx}
          originY={brCy}
          fill={`url(#${brGlintId})`}
        />
      </Svg>
    </View>
  );
});

export const LiquidGlassDroplet = React.memo(function LiquidGlassDroplet({
  size = 22,
  isDark = true,
  vertical = false,
  accentColor,
  active,
  style,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const radius = size / 2;
  const isAccentActive = active === true || (active === undefined && Boolean(accentColor));
  const accentRgb = useMemo(
    () => (isAccentActive ? parseColorToRgb(accentColor) || DEFAULT_ACCENT_RGB : null),
    [isAccentActive, accentColor]
  );

  const coreFill = accentRgb
    ? rgbaStr(accentRgb, isDark ? 0.16 : 0.14)
    : 'rgba(255,255,255,0.06)';

  const clipId = `drclp_${uid}`;
  const magGradId = `drmag_${uid}`;
  const magThick = Math.round(size * 0.73);
  const magOffset = (size - magThick) / 2;
  const rimR = Math.max(1, radius - 0.75);

  return (
    <View
      pointerEvents="none"
      style={[
        ls.dropletShadow,
        {
          width: size,
          height: size,
          borderRadius: radius,
          shadowColor: accentRgb ? rgbToHex(accentRgb) : '#000000',
          shadowOpacity: isDark ? 0.38 : 0.18,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: coreFill,
        }}
      >
        <Svg
          pointerEvents="none"
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <ClipPath id={clipId}>
              <Circle cx={radius} cy={radius} r={Math.max(1, radius - 0.8)} />
            </ClipPath>
            <SvgLinearGradient
              id={magGradId}
              x1={vertical ? '50%' : '0%'}
              y1={vertical ? '100%' : '50%'}
              x2={vertical ? '50%' : '100%'}
              y2={vertical ? '0%' : '50%'}
            >
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.42 : 0.52} />
              <Stop offset="62%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.70 : 0.78} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.88 : 0.92} />
            </SvgLinearGradient>
          </Defs>
          <G clipPath={`url(#${clipId})`}>
            {vertical ? (
              <Rect
                x={magOffset}
                y={size * 0.46}
                width={magThick}
                height={size * 0.54 + magThick / 2}
                rx={magThick / 2}
                ry={magThick / 2}
                fill={`url(#${magGradId})`}
              />
            ) : (
              <Rect
                x={-magThick / 2}
                y={magOffset}
                width={size * 0.54 + magThick / 2}
                height={magThick}
                rx={magThick / 2}
                ry={magThick / 2}
                fill={`url(#${magGradId})`}
              />
            )}
            {vertical ? (
              <Rect
                x={magOffset + 1.2}
                y={size * 0.50}
                width={1.4}
                height={size * 0.46}
                rx={0.7}
                fill="#FFFFFF"
                fillOpacity={isDark ? 0.42 : 0.56}
              />
            ) : (
              <Rect
                x={1}
                y={magOffset + 1.2}
                width={size * 0.48}
                height={1.4}
                rx={0.7}
                fill="#FFFFFF"
                fillOpacity={isDark ? 0.42 : 0.56}
              />
            )}
          </G>
          <Circle
            cx={radius - 0.5}
            cy={radius - 0.5}
            r={rimR}
            fill="none"
            stroke="#67E8F9"
            strokeOpacity={0.12}
            strokeWidth={1.1}
          />
          <Circle
            cx={radius + 0.5}
            cy={radius + 0.5}
            r={rimR}
            fill="none"
            stroke="#F472B6"
            strokeOpacity={0.12}
            strokeWidth={1.1}
          />
        </Svg>
        <LiquidGlassCircleOverlay
          size={size}
          isDark={isDark}
          droplet
          accentColor={accentColor}
          active={active}
        />
      </View>
    </View>
  );
});

export const LiquidGlass = React.memo(function LiquidGlass({
  children,
  style,
  contentStyle,
  radius = 24,
  isInteractive = false,
  glassEffectStyle = 'regular',
  isDark: isDarkProp,
  rim = true,
  intensity,
  tintColor,
  highlightTint,
  translucent = true,
  variant = 'card',
  accentColor,
  active,
}) {
  const { isLight, ACCENT } = useTheme();
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : !isLight;
  const nativeGlass = canUseNativeLiquidGlass();

  const isAccentActive = active === true || (active === undefined && Boolean(accentColor));
  const effectiveAccentColor = isAccentActive ? accentColor || ACCENT : undefined;
  const accentRgb = useMemo(
    () => (isAccentActive ? parseColorToRgb(effectiveAccentColor) || DEFAULT_ACCENT_RGB : null),
    [isAccentActive, effectiveAccentColor]
  );

  const glassPreset =
    variant === 'capsule'
      ? GLASS.dock
      : variant === 'pill' || variant === 'lens'
        ? GLASS.control
        : GLASS.card;
  const blurTint = getBlurTint(isDark);
  const resolvedIntensity =
    typeof intensity === 'number' ? intensity : isDark ? glassPreset.blur : 38;

  const accentOuterShadow = useMemo(() => {
    if (!accentRgb) return null;
    return {
      shadowColor: rgbToHex(accentRgb),
      shadowOpacity: isDark ? 0.34 : 0.22,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    };
  }, [accentRgb, isDark]);

  const useDarkPresetGradient = isDark && !tintColor && !accentRgb;

  const coreFill = useMemo(() => {
    if (tintColor) return tintColor;
    if (accentRgb) {
      return rgbaStr(accentRgb, isDark ? 0.24 : 0.20);
    }
    return isDark ? glassPreset.tintColor : 'rgba(255,255,255,0.34)';
  }, [tintColor, accentRgb, isDark, glassPreset]);

  const resolvedHighlightTint =
    highlightTint !== undefined
      ? highlightTint
      : null;

  if (translucent) {
    return (
      <View style={[{ borderRadius: radius }, accentOuterShadow, style]}>
        <View style={[ls.inner, { borderRadius: radius }, contentStyle]}>
          <BlurView
            pointerEvents="none"
            intensity={resolvedIntensity}
            tint={blurTint}
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          />
          {useDarkPresetGradient ? (
            <LinearGradient
              pointerEvents="none"
              colors={glassPreset.fillColors}
              locations={glassPreset.fillLocations}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
            />
          ) : (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: coreFill, borderRadius: radius }]}
            />
          )}
          {resolvedHighlightTint ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: resolvedHighlightTint, borderRadius: radius }]}
            />
          ) : null}
          {children}
          {rim ? (
            <LiquidGlassOverlay
              radius={radius}
              isDark={isDark}
              variant={variant}
              accentColor={effectiveAccentColor}
              active={isAccentActive}
            />
          ) : null}
        </View>
      </View>
    );
  }

  if (nativeGlass) {
    const adaptiveTint =
      tintColor ||
      (accentRgb
        ? rgbaStr(accentRgb, isDark ? 0.24 : 0.20)
        : isDark
          ? 'rgba(46,62,84,0.34)'
          : 'rgba(255,255,255,0.26)');
    return (
      <View style={[{ borderRadius: radius }, accentOuterShadow, style]}>
        <NativeGlassView
          glassEffectStyle={glassEffectStyle}
          isInteractive={isInteractive}
          tintColor={adaptiveTint}
          colorScheme={isDark ? 'dark' : 'light'}
          style={[ls.inner, { borderRadius: radius }, contentStyle]}
        >
          {children}
          {rim ? (
            <LiquidGlassOverlay
              radius={radius}
              isDark={isDark}
              variant={variant}
              accentColor={effectiveAccentColor}
              active={isAccentActive}
            />
          ) : null}
        </NativeGlassView>
      </View>
    );
  }

  const fallbackFill =
    tintColor ||
    (accentRgb
      ? rgbaStr(accentRgb, isDark ? 0.28 : 0.24)
      : isDark
        ? 'rgba(18,26,40,0.42)'
        : 'rgba(255,255,255,0.46)');

  return (
    <View style={[{ borderRadius: radius }, accentOuterShadow, style]}>
      <View style={[ls.inner, { borderRadius: radius }, contentStyle]}>
        <BlurView
          pointerEvents="none"
          intensity={typeof intensity === 'number' ? intensity : isDark ? 40 : 44}
          tint={blurTint}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fallbackFill, borderRadius: radius }]}
        />
        {resolvedHighlightTint ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: resolvedHighlightTint, borderRadius: radius }]}
          />
        ) : null}
        {children}
        {rim ? (
          <LiquidGlassOverlay
            radius={radius}
            isDark={isDark}
            variant={variant}
            accentColor={effectiveAccentColor}
            active={isAccentActive}
          />
        ) : null}
      </View>
    </View>
  );
});

const ls = StyleSheet.create({
  inner: {
    flex: 1,
    overflow: 'hidden',
  },
  dropletShadow: {
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
