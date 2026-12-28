import React, { useCallback, useId, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  RadialGradient as SvgRadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useTheme } from '../themes/theme';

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
    tlRim: 0.50,
    midRim: 0.085,
    brRim: 0.30,
    topDepth: 10,
    bottomDepth: 8,
    sideDepth: 7,
    topOp: 0.125,
    bottomOp: 0.08,
    sideOp: 0.055,
    tlCornerOp: 0.08,
    brCornerOp: 0.058,
    tlGlint: 0.64,
    brGlint: 0.42,
    sideGlint: true,
  },
  capsule: {
    rimWidth: 1.1,
    tlRim: 0.54,
    midRim: 0.10,
    brRim: 0.33,
    topDepth: 10,
    bottomDepth: 8,
    sideDepth: 7,
    topOp: 0.13,
    bottomOp: 0.085,
    sideOp: 0.058,
    tlCornerOp: 0.085,
    brCornerOp: 0.062,
    tlGlint: 0.68,
    brGlint: 0.45,
    sideGlint: false,
  },
  lens: {
    rimWidth: 1.05,
    tlRim: 0.52,
    midRim: 0.09,
    brRim: 0.30,
    topDepth: 9,
    bottomDepth: 7,
    sideDepth: 7,
    topOp: 0.12,
    bottomOp: 0.075,
    sideOp: 0.052,
    tlCornerOp: 0.078,
    brCornerOp: 0.056,
    tlGlint: 0.58,
    brGlint: 0.38,
    sideGlint: false,
  },
  pill: {
    rimWidth: 1.0,
    tlRim: 0.48,
    midRim: 0.085,
    brRim: 0.29,
    topDepth: 8,
    bottomDepth: 7,
    sideDepth: 7,
    topOp: 0.115,
    bottomOp: 0.072,
    sideOp: 0.05,
    tlCornerOp: 0.072,
    brCornerOp: 0.052,
    tlGlint: 0.58,
    brGlint: 0.38,
    sideGlint: false,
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

  const handleLayout = useCallback((e) => {
    const { width, height } = e.nativeEvent.layout;
    const w = Math.round(width);
    const h = Math.round(height);
    setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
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

    const cornerSpan = Math.min(r, w * 0.26);
    const tlCx = Math.min(w * 0.28, Math.max(cornerSpan * 0.92, 18));
    const tlCy = rimW * 0.85;
    const tlRx = Math.min(w * 0.16, Math.max(12, cornerSpan * 0.95));
    const tlRy = variant === 'capsule' ? 1.35 : 1.2;

    const brCx = w - Math.min(w * 0.26, Math.max(cornerSpan * 0.92, 18));
    const brCy = h - rimW * 0.85;
    const brRx = Math.min(w * 0.14, Math.max(10, cornerSpan * 0.82));
    const brRy = variant === 'capsule' ? 1.2 : 1.05;

    const showSideGlint = spec.sideGlint && h >= 56;
    const straightH = Math.max(10, h - Math.min(r, h * 0.28) * 2);
    const leftCy = Math.min(h * 0.30, Math.max(Math.min(r, h * 0.28) + straightH * 0.14, h * 0.20));
    const leftRy = Math.min(h * 0.16, Math.max(8, straightH * 0.20));

    const accentHex = accentRgb ? rgbToHex(accentRgb) : null;
    const accentLightHex = accentRgb
      ? rgbToHex(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.56))
      : null;
    const washTintHex = accentRgb ? accentLightHex : '#D2E6FF';

    const clipId = `clp_${uid}`;
    const rimGradId = `rim_${uid}`;
    const surfaceSheenId = `shn_${uid}`;
    const topWashId = `twsh_${uid}`;
    const bottomWashId = `bwsh_${uid}`;
    const leftWashId = `lwsh_${uid}`;
    const rightWashId = `rwsh_${uid}`;
    const tlCornerId = `ctl_${uid}`;
    const brCornerId = `cbr_${uid}`;
    const tlGlintId = `gtl_${uid}`;
    const brGlintId = `gbr_${uid}`;
    const leftGlintId = `glf_${uid}`;
    const causticId = `cst_${uid}`;
    const accentGlowId = `agl_${uid}`;

    const tlRimOp = isDark ? spec.tlRim : Math.min(0.68, spec.tlRim * 1.12);
    const midRimOp = isDark ? spec.midRim : 0.12;
    const brRimOp = isDark ? spec.brRim : Math.min(0.46, spec.brRim * 1.15);

    const topOp = isDark ? spec.topOp : spec.topOp * 0.88;
    const bottomOp = isDark ? spec.bottomOp : spec.bottomOp * 0.84;
    const sideOp = isDark ? spec.sideOp : spec.sideOp * 0.84;
    const tlCornerOp = isDark ? spec.tlCornerOp : spec.tlCornerOp * 0.84;
    const brCornerOp = isDark ? spec.brCornerOp : spec.brCornerOp * 0.84;

    const tlGlintOp = isDark ? spec.tlGlint : Math.min(0.72, spec.tlGlint * 1.04);
    const brGlintOp = isDark ? spec.brGlint : Math.min(0.52, spec.brGlint * 1.04);

    const rimStops = accentRgb
      ? [
          { offset: '0%', stopColor: '#FFFFFF', stopOpacity: isDark ? 0.56 : 0.64 },
          { offset: '18%', stopColor: accentLightHex, stopOpacity: isDark ? 0.30 : 0.34 },
          { offset: '50%', stopColor: accentHex, stopOpacity: isDark ? 0.12 : 0.16 },
          { offset: '82%', stopColor: accentLightHex, stopOpacity: isDark ? 0.26 : 0.30 },
          { offset: '100%', stopColor: accentLightHex, stopOpacity: isDark ? 0.42 : 0.46 },
        ]
      : [
          { offset: '0%', stopColor: '#FFFFFF', stopOpacity: tlRimOp },
          { offset: '14%', stopColor: '#FFFFFF', stopOpacity: isDark ? 0.18 : 0.24 },
          { offset: '38%', stopColor: '#FFFFFF', stopOpacity: midRimOp },
          { offset: '64%', stopColor: '#FFFFFF', stopOpacity: midRimOp },
          { offset: '86%', stopColor: '#FFFFFF', stopOpacity: isDark ? 0.16 : 0.22 },
          { offset: '100%', stopColor: '#FFFFFF', stopOpacity: brRimOp },
        ];

    return (
      <Svg
        pointerEvents="none"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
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

          <SvgRadialGradient id={tlGlintId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop
              offset="0%"
              stopColor="#FFFFFF"
              stopOpacity={isAccentActive ? Math.min(0.68, tlGlintOp * 1.1) : tlGlintOp}
            />
            <Stop
              offset="35%"
              stopColor="#FFFFFF"
              stopOpacity={isAccentActive ? Math.min(0.22, tlGlintOp * 0.30) : tlGlintOp * 0.28}
            />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgRadialGradient>

          <SvgRadialGradient id={brGlintId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop
              offset="0%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={isAccentActive ? Math.min(0.46, brGlintOp * 1.1) : brGlintOp}
            />
            <Stop
              offset="38%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={isAccentActive ? Math.min(0.15, brGlintOp * 0.28) : brGlintOp * 0.26}
            />
            <Stop
              offset="100%"
              stopColor={accentRgb ? accentLightHex : '#FFFFFF'}
              stopOpacity={0}
            />
          </SvgRadialGradient>

          {showSideGlint ? (
            <SvgRadialGradient id={leftGlintId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.38 : 0.46} />
              <Stop offset="40%" stopColor="#FFFFFF" stopOpacity={isDark ? 0.12 : 0.16} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
            </SvgRadialGradient>
          ) : null}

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

        <Ellipse cx={tlCx} cy={tlCy} rx={tlRx} ry={tlRy} fill={`url(#${tlGlintId})`} />
        <Ellipse cx={brCx} cy={brCy} rx={brRx} ry={brRy} fill={`url(#${brGlintId})`} />

        {showSideGlint ? (
          <Ellipse cx={rimW * 0.85} cy={leftCy} rx={1.1} ry={leftRy} fill={`url(#${leftGlintId})`} />
        ) : null}
      </Svg>
    );
  }, [w, h, radius, isDark, variant, spec, uid, isAccentActive, accentRgb]);

  return (
    <View
      pointerEvents="none"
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
  accentColor,
  active,
  style,
}) {
  const radius = size / 2;
  const blurTint = getBlurTint(isDark);
  const isAccentActive = active === true || (active === undefined && Boolean(accentColor));
  const accentRgb = useMemo(
    () => (isAccentActive ? parseColorToRgb(accentColor) || DEFAULT_ACCENT_RGB : null),
    [isAccentActive, accentColor]
  );

  const coreFill = accentRgb
    ? rgbaStr(accentRgb, isDark ? 0.26 : 0.20)
    : isDark
      ? 'rgba(14,18,28,0.16)'
      : 'rgba(255,255,255,0.20)';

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
        <BlurView
          intensity={isDark ? 18 : 24}
          tint={blurTint}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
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

  const blurTint = getBlurTint(isDark);
  const resolvedIntensity =
    typeof intensity === 'number' ? intensity : isDark ? 36 : 38;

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

  const coreFill = useMemo(() => {
    if (tintColor) return tintColor;
    if (accentRgb) {
      return rgbaStr(accentRgb, isDark ? 0.24 : 0.20);
    }
    return isDark ? 'rgba(18,26,40,0.40)' : 'rgba(255,255,255,0.34)';
  }, [tintColor, accentRgb, isDark]);

  const resolvedHighlightTint =
    highlightTint !== undefined
      ? highlightTint
      : isDark && !accentRgb
        ? 'rgba(145,175,210,0.12)'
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
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: coreFill, borderRadius: radius }]}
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
