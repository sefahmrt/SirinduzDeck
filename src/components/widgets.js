import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { Pressable } from './Press';
import {
  LiquidGlass,
  LiquidGlassOverlay,
  LiquidGlassCircleOverlay,
  LiquidGlassDroplet,
  getLiquidGlassBorder,
} from './LiquidGlass';
import { useGlassPress, GlassPressLight } from './useGlassPress';
import { GLASS } from '../themes/theme';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { WORLD_CITIES } from '../data/settings';
import { METRIC_MAP, readMetric, fmtUptime } from '../data/metrics';
import { useClock } from '../utils/clock';
import {
  fetchJson,
  getBattery,
  getCachedBattery,
  getCachedMacros,
  getCachedMacroStatus,
  subscribeBattery,
  subscribeLocalPhoneBattery,
  subscribeMacros,
  subscribeMacroStatus,
  toggleMacro,
} from '../utils/api';

const pad2 = (n) => String(n).padStart(2, '0');
const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const fmtHMS = (s) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}:${pad2(m)}:${pad2(t % 60)}` : `${pad2(m)}:${pad2(t % 60)}`;
};

export const WX_CODES = (code, day = true) => {
  if (code === 0) return { icon: day ? 'sunny' : 'moon', text: 'Açık' };
  if (code === 1 || code === 2) return { icon: day ? 'partly-sunny' : 'cloudy-night', text: 'Parçalı bulutlu' };
  if (code === 3) return { icon: 'cloudy', text: 'Kapalı' };
  if (code === 45 || code === 48) return { icon: 'cloudy', text: 'Sisli' };
  if (code >= 51 && code <= 57) return { icon: 'rainy', text: 'Çisenti' };
  if (code >= 61 && code <= 67) return { icon: 'rainy', text: 'Yağmurlu' };
  if (code >= 71 && code <= 77) return { icon: 'snow', text: 'Karlı' };
  if (code >= 80 && code <= 82) return { icon: 'rainy', text: 'Sağanak' };
  if (code >= 85 && code <= 86) return { icon: 'snow', text: 'Kar sağanağı' };
  if (code >= 95) return { icon: 'thunderstorm', text: 'Gök gürültülü' };
  return { icon: 'cloudy', text: 'Bulutlu' };
};

const dims = (w, h) => ({ iw: Math.max(40, w - 26), ih: Math.max(40, h - 26), narrow: w < 230, tall: h > 250 });

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function withAlpha(color, alpha) {
  const s = String(color || '').trim();
  const hex = /^#?([0-9a-f]{6})/i.exec(s);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  if (rgb) {
    return `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${alpha})`;
  }
  return `rgba(56,189,248,${alpha})`;
}

const isDarkTheme = (C, isLight) => {
  if (typeof isLight === 'boolean') return !isLight;
  const bg = String((C && C.bg) || '').trim();
  const hex = /^#?([0-9a-f]{6})/i.exec(bg);
  if (hex) {
    const n = parseInt(hex[1], 16);
    const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum <= 0.55;
  }
  return true;
};

export function mixGlassIconColor(color, amount = 0.25) {
  const s = String(color || '').trim();
  let r;
  let g;
  let b;
  const hex6 = /^#?([0-9a-f]{6})$/i.exec(s);
  const hex3 = !hex6 ? /^#?([0-9a-f]{3})$/i.exec(s) : null;
  const rgb = !hex6 && !hex3 ? /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s) : null;
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    r = (n >> 16) & 255;
    g = (n >> 8) & 255;
    b = n & 255;
  } else if (hex3) {
    const h = hex3[1];
    r = parseInt(h[0] + h[0], 16);
    g = parseInt(h[1] + h[1], 16);
    b = parseInt(h[2] + h[2], 16);
  } else if (rgb) {
    r = Number(rgb[1]);
    g = Number(rgb[2]);
    b = Number(rgb[3]);
  } else {
    return color;
  }
  const mix = (v) => Math.max(0, Math.min(255, Math.round(v + (255 - v) * amount)));
  const hx = (v) => mix(v).toString(16).padStart(2, '0');
  return `#${hx(r)}${hx(g)}${hx(b)}`;
}

export function GlassIconWell({ size, radius, color, fallbackBg, isLiquidGlass, style, children }) {
  const glassWell = Boolean(isLiquidGlass);
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: glassWell ? 'transparent' : fallbackBg,
          overflow: 'hidden',
        },
        glassWell && {
          shadowColor: color,
          shadowOpacity: 0.38,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
          elevation: 5,
        },
        style,
      ]}
    >
      {glassWell ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={[withAlpha(color, 0.26), withAlpha(color, 0.12), withAlpha(color, 0.18)]}
            locations={[0, 0.52, 1]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          />
          <LiquidGlassOverlay radius={radius} isDark variant="pill" accentColor={color} active />
        </>
      ) : null}
      {children}
    </View>
  );
}

const glassPillStyle = (C, isLight, accentTint) => {
  if (!C || !C.isLiquidGlass) return null;
  const dark = isDarkTheme(C, isLight);
  return {
    backgroundColor: accentTint
      ? withAlpha(accentTint, dark ? 0.18 : 0.12)
      : dark
        ? GLASS.control.tintColor
        : 'rgba(255,255,255,0.62)',
    ...getLiquidGlassBorder(dark, accentTint ? withAlpha(accentTint, dark ? 0.38 : 0.22) : undefined),
  };
};

const lay = (w, h) => {
  const u = Math.min(w, h);
  let tier = 'standard';
  if (w < 105 && h < 105) tier = 'micro';
  else if (h < 105) tier = 'stripH';
  else if (w < 105) tier = 'stripV';
  else if (w >= 210 && h >= 210) tier = 'large';
  else if (w >= h * 1.45) tier = 'wide';
  else if (h >= w * 1.45) tier = 'tall';
  const pad = tier === 'micro' ? 7 : tier === 'standard' ? 10 : 12;
  return { tier, u, w, h, pad, radius: clamp(u * 0.14, 8, 22), compact: tier === 'micro' || tier === 'stripH' || tier === 'stripV' };
};

function Compact({ L, icon, title, value, unit, sub, mini, miniIcon, right, pct, color, warn, onPress, st, C, ACCENT, RED, children }) {
  const col = warn ? RED || '#ef4444' : color || ACCENT;
  const vcol = warn ? RED || '#ef4444' : C.title;
  const val = unit ? `${value} ${unit}` : `${value}`;
  let body;
  if (L.tier === 'micro') {
    body = (
      <View style={{ flex: 1, padding: 6, alignItems: 'center', justifyContent: 'center' }}>
        {miniIcon && icon ? <Ionicons name={icon} size={Math.round(L.u * 0.28)} color={col} style={{ marginBottom: 2 }} /> : null}
        <Text
          style={[st.bigNum, { fontSize: clamp(L.u * (miniIcon ? 0.26 : 0.34), 12, 34), color: vcol, textAlign: 'center', alignSelf: 'stretch' }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
        >
          {val}
        </Text>
        {mini ? (
          <Text style={[st.tinyText, { marginTop: 1, textAlign: 'center', alignSelf: 'stretch', color: C.sub }]} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.6}>
            {mini}
          </Text>
        ) : null}
      </View>
    );
  } else if (L.tier === 'stripH') {
    body = (
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }}>
        {icon ? <Ionicons name={icon} size={clamp(L.h * 0.38, 16, 28)} color={col} /> : null}
        <View style={{ flex: 1, minWidth: 0, marginLeft: icon ? 10 : 0, justifyContent: 'center' }}>
          {title && L.h >= 56 ? (
            <Text style={[st.kicker, { color: C.artist, marginBottom: 1 }]} numberOfLines={1} ellipsizeMode="tail">{title}</Text>
          ) : null}
          <Text style={[st.bigNum, { fontSize: clamp(L.h * 0.38, 14, 28), color: vcol }]} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.55}>
            {val}
          </Text>
        </View>
        {right || sub ? (
          <Text style={[st.tinyText, { marginLeft: 8, maxWidth: '38%', flexShrink: 0, textAlign: 'right' }]} numberOfLines={1} ellipsizeMode="tail">{right || sub}</Text>
        ) : null}
      </View>
    );
  } else {
    body = (
      <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'space-between' }}>
        {icon ? <Ionicons name={icon} size={clamp(L.w * 0.32, 16, 26)} color={col} /> : null}
        <Text style={[st.bigNum, { fontSize: clamp(L.w * 0.3, 13, 26), color: vcol, alignSelf: 'stretch', textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
          {val}
        </Text>
        {sub || mini ? (
          <Text style={[st.tinyText, { alignSelf: 'stretch', textAlign: 'center' }]} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.6}>{sub || mini}</Text>
        ) : null}
        {pct != null ? (
          <View style={{ width: 7, flex: 1, minHeight: 8, maxHeight: Math.max(12, L.h * 0.32), marginTop: 6, borderRadius: 999, backgroundColor: C.track, justifyContent: 'flex-end', overflow: 'hidden' }}>
            {C.isLiquidGlass ? (
              <LinearGradient
                colors={[withAlpha(col, 0.98), col, withAlpha(col, 0.65)]}
                locations={[0, 0.45, 1]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={{
                  height: `${clamp(pct, 4, 100)}%`,
                  borderRadius: 999,
                  shadowColor: col,
                  shadowOpacity: 0.72,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 0 },
                  elevation: 3,
                }}
              />
            ) : (
              <View style={{ height: `${clamp(pct, 4, 100)}%`, borderRadius: 999, backgroundColor: col }} />
            )}
          </View>
        ) : null}
        {children}
      </View>
    );
  }
  const root = { width: '100%', height: '100%', overflow: 'hidden' };
  return onPress ? (
    <Pressable style={root} onPress={onPress}>{body}</Pressable>
  ) : (
    <View style={root}>{body}</View>
  );
}

function Title({ text, st, color, right }) {
  return (
    <View style={[st.rowC, { marginBottom: 8 }]}>
      <Text style={[st.kicker, { color, flex: 1, minWidth: 0 }]} numberOfLines={1}>{text}</Text>
      {right ? <Text style={[st.tinyText, { marginLeft: 8, flexShrink: 0 }]} numberOfLines={1}>{right}</Text> : null}
    </View>
  );
}

function Empty({ icon, text, st, C, onPress }) {
  return (
    <Pressable style={[st.center, { paddingHorizontal: 10 }]} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={24} color={C.sub} style={{ opacity: 0.78 }} />
      <Text style={[st.tinyText, { marginTop: 8, textAlign: 'center', lineHeight: 16 }]}>{text}</Text>
    </Pressable>
  );
}

function Bar({ label, text, pct, warn, st, C, ACCENT, RED, isLight }) {
  const fillCol = warn ? RED : ACCENT;
  const glassOn = Boolean(C && C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  const wPct = `${Math.max(4, Math.min(100, pct))}%`;
  return (
    <View style={{ marginTop: 8 }}>
      <View style={st.barHead}>
        <Text style={st.barLabel} numberOfLines={1}>{label}</Text>
        <View
          style={[
            st.barBadge,
            warn && { backgroundColor: 'rgba(239,68,68,0.16)' },
            glassOn && glassPillStyle(C, isLight, warn ? RED : undefined),
          ]}
        >
          <Text style={[st.barText, { color: fillCol }]} numberOfLines={1}>{text}</Text>
        </View>
      </View>
      <View
        style={[
          st.barTrack,
          glassOn && {
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: dark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)',
            overflow: 'hidden',
          },
        ]}
      >
        {glassOn ? (
          <View
            style={{
              width: wPct,
              height: '100%',
              borderRadius: 999,
              overflow: 'hidden',
              shadowColor: fillCol,
              shadowOpacity: 0.78,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 0 },
              elevation: 4,
            }}
          >
            <LinearGradient
              colors={[withAlpha(fillCol, 0.78), fillCol, withAlpha(fillCol, 0.96)]}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '48%' }}
            />
          </View>
        ) : (
          <View style={{ width: wPct, height: '100%', borderRadius: 999, backgroundColor: fillCol }} />
        )}
      </View>
    </View>
  );
}

function Spark({ data, max, height, ACCENT, RED, warnAt, isLiquidGlass }) {
  const top = max || Math.max(1, ...data);
  const glassOn = Boolean(isLiquidGlass);
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
      {data.map((v, i) => {
        const col = warnAt && v >= warnAt ? RED : ACCENT;
        const barH = `${Math.max(4, Math.min(100, (100 * v) / top))}%`;
        const op = 0.35 + 0.65 * (i / Math.max(1, data.length - 1));
        if (glassOn) {
          return (
            <View
              key={i}
              style={{
                flex: 1,
                marginHorizontal: 1,
                height: barH,
                borderRadius: 3,
                overflow: 'hidden',
                opacity: op,
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.78)', col, withAlpha(col, 0.72)]}
                locations={[0, 0.38, 1]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </View>
          );
        }
        return (
          <View
            key={i}
            style={{
              flex: 1,
              marginHorizontal: 1,
              height: barH,
              borderRadius: 2.5,
              backgroundColor: col,
              opacity: op,
            }}
          />
        );
      })}
    </View>
  );
}

function RoundIcon({ icon, node, size = 44, primary, ghost, onPress, color, st, C, ACCENT, shape, isLight, label, glassTile, hapticsEnabled = true }) {
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C && C.isLiquidGlass && !hasBitmapTexture);
  const dark = isDarkTheme(C, isLight);
  const rad = glassTile ? Math.min(14, Math.round(size * 0.34)) : size * shape.btn;
  const glassPress = useGlassPress({
    enabled: glassOn,
    scaleX: 0.97,
    scaleY: 0.96,
    peakLight: 0.55,
    haptic: 'soft',
    hapticsEnabled,
    hapticOnPressOnly: true,
  });

  const handleGlassPress = useCallback(() => {
    glassPress.triggerPressHaptic();
    if (onPress) onPress();
  }, [glassPress, onPress]);

  if (glassOn) {
    const useCircle = !glassTile && shape.btn >= 0.45;
    const r = useCircle ? size / 2 : rad;
    const accentTint = primary ? ACCENT : null;
    const iconCol = primary ? (dark ? '#FFFFFF' : C.title) : color || C.title;

    return (
      <View style={{ alignItems: 'center', width: label ? '100%' : undefined }}>
        <Animated.View
          style={[
            {
              width: size,
              height: size,
              borderRadius: r,
              ...(accentTint
                ? {
                    shadowColor: accentTint,
                    shadowOpacity: dark ? 0.46 : 0.24,
                    shadowRadius: 12,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 6,
                  }
                : dark
                  ? GLASS.control.shadow
                  : {
                      shadowColor: '#0F172A',
                      shadowOpacity: 0.14,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 4 },
                      elevation: 4,
                    }),
            },
            glassPress.animatedStyle,
          ]}
        >
          <Pressable
            onPress={handleGlassPress}
            {...glassPress.handlers}
            hitSlop={6}
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: r,
                overflow: 'hidden',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: accentTint
                  ? withAlpha(accentTint, dark ? 0.28 : 0.20)
                  : dark
                    ? GLASS.control.tintColor
                    : 'rgba(255,255,255,0.52)',
              },
            ]}
          >
            {!accentTint && dark ? (
              <LinearGradient
                pointerEvents="none"
                colors={GLASS.control.fillColors}
                locations={GLASS.control.fillLocations}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius: r }]}
              />
            ) : null}
            {useCircle ? (
              <LiquidGlassCircleOverlay
                size={size}
                isDark={dark}
                primary={primary}
                accentColor={accentTint || undefined}
                active={Boolean(accentTint)}
              />
            ) : (
              <LiquidGlassOverlay
                radius={r}
                isDark={dark}
                variant="pill"
                accentColor={accentTint || undefined}
                active={Boolean(accentTint)}
              />
            )}
            {node || <Ionicons name={icon} size={Math.round(size * 0.46)} color={iconCol} />}
            <GlassPressLight
              {...glassPress.lightProps}
              radius={r}
              diameter={Math.round(Math.max(72, size * 1.6))}
              isDark={dark}
            />
          </Pressable>
        </Animated.View>
        {label ? (
          <Text
            style={[st.tinyLabel, { marginTop: 3, width: '100%', paddingHorizontal: 2 }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
          >
            {label}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ alignItems: 'center', width: label ? '100%' : undefined }}>
      <Pressable
        onPress={onPress}
        hitSlop={8}
        style={({ pressed }) => ({
          width: size,
          height: size,
          borderRadius: size * shape.btn,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: primary ? ACCENT : ghost ? 'transparent' : C.keyHi,
          borderWidth: primary || ghost ? 0 : Math.min(shape.bw, 1),
          borderColor: primary || ghost ? 'transparent' : C.hairline || C.line,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        {node || <Ionicons name={icon} size={Math.round(size * (ghost ? 0.56 : 0.46))} color={primary ? C.onAccent : color || C.text} />}
      </Pressable>
      {label ? (
        <Text
          style={[st.tinyLabel, { marginTop: 3, width: '100%', paddingHorizontal: 2 }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.78}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

function computeGridSpec(wUnits, hUnits, iw, ih, count) {
  const wu = typeof wUnits === 'number' && wUnits > 0 ? wUnits : Math.max(1, Math.round(iw / 150));
  const hu = typeof hUnits === 'number' && hUnits > 0 ? hUnits : Math.max(1, Math.round(ih / 150));
  let cols = 2;
  let rows = 2;

  if (wu <= 1.25 && hu <= 1.25) {
    if (count <= 1) {
      cols = 1;
      rows = 1;
    } else if (count === 2) {
      cols = 2;
      rows = 1;
    } else {
      cols = 2;
      rows = 2;
    }
  } else if (wu > 1.25 && wu <= 2.5 && hu <= 1.25) {
    if (count <= 4) {
      cols = Math.max(2, count);
      rows = 1;
    } else if (count <= 6) {
      cols = 3;
      rows = 2;
    } else {
      cols = 4;
      rows = 2;
    }
  } else if (wu <= 1.25 && hu > 1.25) {
    cols = 2;
    rows = count <= 4 ? 2 : count <= 6 ? 3 : 4;
  } else if (wu > 2.5 && hu <= 1.25) {
    if (count <= 6) {
      cols = Math.max(3, count);
      rows = 1;
    } else {
      cols = 4;
      rows = 2;
    }
  } else {
    if (count <= 4) {
      cols = 2;
      rows = 2;
    } else if (count <= 6) {
      cols = 3;
      rows = 2;
    } else if (count <= 9) {
      cols = 3;
      rows = 3;
    } else {
      cols = wu >= 2.5 || iw >= 320 ? 4 : 3;
      rows = 3;
    }
  }

  return { cols, rows };
}

function ButtonGrid({ items, iw, ih, wUnits, hUnits, st, theme, onPress }) {
  const { cols, rows } = computeGridSpec(wUnits, hUnits, iw, ih, items.length);
  const shown = items.slice(0, cols * rows);
  const usedRows = Math.max(1, Math.ceil(shown.length / cols));
  const colGap = cols >= 4 ? 4 : 6;
  const rowGap = usedRows >= 3 ? 4 : 6;
  const safeW = Math.max(40, iw - 8);
  const safeH = Math.max(40, ih - 6);
  const cellW = (safeW - colGap * (cols - 1)) / cols;
  const cellH = (safeH - rowGap * (usedRows - 1)) / usedRows;
  const labelReserve = 17;
  const size = clamp(Math.floor(Math.min(cellW - 4, cellH - labelReserve, 46)), 24, 46);

  const rowChunks = [];
  for (let i = 0; i < shown.length; i += cols) {
    rowChunks.push(shown.slice(i, i + cols));
  }

  return (
    <View style={{ flex: 1, justifyContent: 'space-between', gap: rowGap }}>
      {rowChunks.map((rowItems, ri) => (
        <View key={ri} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: colGap }}>
          {rowItems.map((it) => (
            <View key={it.id} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' }}>
              <RoundIcon
                icon={it.icon}
                node={it.node ? it.node(Math.round(size * 0.46)) : null}
                label={it.label}
                size={size}
                color={it.color}
                onPress={() => onPress(it)}
                st={st}
                {...theme}
              />
            </View>
          ))}
          {rowItems.length < cols
            ? Array.from({ length: cols - rowItems.length }).map((_, pi) => (
                <View key={`pad-${pi}`} style={{ flex: 1 }} />
              ))
            : null}
        </View>
      ))}
    </View>
  );
}

export const DateWidget = React.memo(function DateWidget({ w, h, st, C, ACCENT, RED }) {
  const now = useClock('minute');
  const d = new Date(now);
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon="calendar-outline"
        title={DAYS[d.getDay()].toLocaleUpperCase('tr')}
        value={L.tier === 'stripH' ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : d.getDate()}
        mini={MONTHS[d.getMonth()].slice(0, 3)}
        sub={DAYS_SHORT[d.getDay()]}
        right={String(d.getFullYear())}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  if (L.tier === 'wide') {
    return (
      <View style={{ width: '100%', height: '100%', overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[st.bigNum, { fontSize: clamp(h * 0.62, 30, 110), color: C.title, width: '38%', textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{d.getDate()}</Text>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text style={[st.kicker, { color: ACCENT }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{DAYS[d.getDay()].toLocaleUpperCase('tr')}</Text>
          <Text style={[st.bigNum, { fontSize: clamp(h * 0.24, 16, 34), color: C.title }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{MONTHS[d.getMonth()]}</Text>
          <Text style={st.subText} numberOfLines={1}>{d.getFullYear()}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={[st.kicker, { color: ACCENT, textAlign: 'center' }]} numberOfLines={1}>{DAYS[d.getDay()].toLocaleUpperCase('tr')}</Text>
      <Text style={[st.bigNum, { fontSize: Math.max(18, Math.min(h * 0.42, 88)), color: C.title, textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit>{d.getDate()}</Text>
      <Text style={[st.subText, { textAlign: 'center' }]} numberOfLines={1}>{MONTHS[d.getMonth()]} {d.getFullYear()}</Text>
    </View>
  );
});

export const CalendarWidget = React.memo(function CalendarWidget({ w, h, st, C, ACCENT, isLight }) {
  const now = useClock('minute');
  const d = new Date(now);
  const y = d.getFullYear();
  const m = d.getMonth();
  const today = d.getDate();
  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  const total = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let i = 1; i <= total; i++) cells.push(i);
  while (cells.length % 7 !== 0) cells.push(null);
  let rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon="calendar"
        title={`${MONTHS[m].toLocaleUpperCase('tr')} ${y}`}
        value={L.tier === 'stripH' ? `${today} ${MONTHS[m]}` : today}
        mini={MONTHS[m].slice(0, 3)}
        sub={DAYS_SHORT[d.getDay()]}
        right={DAYS[d.getDay()]}
        {...{ st, C, ACCENT }}
      />
    );
  }
  const { iw, ih } = dims(w, h);
  const fit = Math.max(1, Math.floor((ih - 32) / 17));
  if (rows.length > fit) {
    const cur = rows.findIndex((r) => r.includes(today));
    const start = Math.max(0, Math.min(cur, rows.length - fit));
    rows = rows.slice(start, start + fit);
  }
  const day = Math.max(14, Math.min(34, iw / 7 - 2, (ih - 32) / rows.length - 1));
  const fs = Math.max(8.5, Math.min(15, day * 0.5));
  const heads = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.kicker, { color: ACCENT, marginBottom: 3 }]} numberOfLines={1}>{MONTHS[m].toLocaleUpperCase('tr')} {y}</Text>
      <View style={{ flexDirection: 'row' }}>
        {heads.map((x, i) => (
          <Text key={x} style={[st.calHead, i >= 5 && { color: ACCENT }]}>{x}</Text>
        ))}
      </View>
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {rows.map((r, ri) => (
          <View key={ri} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {r.map((c, ci) => (
              <View key={ci} style={{ flex: 1, alignItems: 'center' }}>
                {c ? (
                  c === today && glassOn ? (
                    <GlassIconWell size={day} radius={day / 2} color={ACCENT} fallbackBg={ACCENT} isLiquidGlass>
                      <Text style={[st.calNum, { fontSize: fs, color: dark ? '#FFFFFF' : C.title, fontWeight: '800' }]}>{c}</Text>
                    </GlassIconWell>
                  ) : (
                    <View style={[{ width: day, height: day, borderRadius: day / 2, justifyContent: 'center', alignItems: 'center' }, c === today && { backgroundColor: ACCENT }]}>
                      <Text style={[st.calNum, { fontSize: fs }, ci >= 5 && { color: C.sub }, c === today && { color: C.onAccent, fontWeight: '800' }]}>{c}</Text>
                    </View>
                  )
                ) : null}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
});

export const TimerWidget = React.memo(function TimerWidget({ w, h, timer, st, C, ACCENT, shape, isLight, hapticsEnabled = true }) {
  const now = useClock('fast', timer.running);
  const elapsed = timer.base + (timer.startedAt ? Math.max(0, (now - timer.startedAt) / 1000) : 0);
  const shown = timer.mode === 'stopwatch' ? elapsed : Math.max(0, timer.target - elapsed);
  const finished = timer.mode !== 'stopwatch' && timer.running && shown <= 0;
  const btn = Math.max(22, Math.min(40, Math.floor(h * 0.28)));
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon={timer.running ? 'pause' : 'timer-outline'}
        title={timer.label.toLocaleUpperCase('tr')}
        value={fmtHMS(shown)}
        sub={timer.running ? 'Çalışıyor' : 'Durdu'}
        right={timer.running ? 'Çalışıyor' : 'Durdu'}
        color={finished ? ACCENT : undefined}
        onPress={timer.toggle}
        {...{ st, C, ACCENT }}
      />
    );
  }
  if (L.tier === 'wide') {
    return (
      <View style={{ width: '100%', height: '100%', overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text style={[st.kicker, { color: C.sub }]} numberOfLines={1}>{timer.label.toLocaleUpperCase('tr')}</Text>
          <Text style={[st.bigNum, { fontSize: clamp(h * 0.42, 24, 80), color: finished ? ACCENT : C.title }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{fmtHMS(shown)}</Text>
        </View>
        <View style={st.rowC}>
          <RoundIcon icon={timer.running ? 'pause' : 'play'} size={btn + 6} primary onPress={timer.toggle} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
          <View style={{ width: 10 }} />
          <RoundIcon icon="refresh" size={btn + 6} onPress={timer.reset} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Text style={[st.kicker, { color: C.sub }]} numberOfLines={1}>{timer.label.toLocaleUpperCase('tr')}</Text>
      <Text
        style={[st.bigNum, { fontSize: Math.max(18, Math.min(h * 0.28, w * 0.2, 74)), color: finished ? ACCENT : C.title }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {fmtHMS(shown)}
      </Text>
      <View style={st.rowC}>
        <RoundIcon icon={timer.running ? 'pause' : 'play'} size={btn} primary onPress={timer.toggle} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
        <View style={{ width: 8 }} />
        <RoundIcon icon="refresh" size={btn} onPress={timer.reset} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
      </View>
    </View>
  );
});

function isDst(rule, now, offset) {
  const y = new Date(now).getUTCFullYear();
  const lastSunday = (mo) => {
    const last = new Date(Date.UTC(y, mo + 1, 0));
    return last.getUTCDate() - last.getUTCDay();
  };
  const nthSunday = (mo, n) => 1 + ((7 - new Date(Date.UTC(y, mo, 1)).getUTCDay()) % 7) + (n - 1) * 7;
  if (rule === 'eu') return now >= Date.UTC(y, 2, lastSunday(2), 1) && now < Date.UTC(y, 9, lastSunday(9), 1);
  if (rule === 'us') {
    return now >= Date.UTC(y, 2, nthSunday(2, 2), 2 - offset) && now < Date.UTC(y, 10, nthSunday(10, 1), 1 - offset);
  }
  return false;
}

export function cityTime(city, now) {
  const off = city.offset + (city.dst && isDst(city.dst, now, city.offset) ? 1 : 0);
  return new Date(now + off * 3600000);
}

export const WorldWidget = React.memo(function WorldWidget({ w, h, ids, st, C, ACCENT }) {
  const now = useClock('minute');
  const { iw, ih, narrow } = dims(w, h);
  const cols = narrow ? 1 : iw > 520 ? 4 : 2;
  const rows = Math.max(1, Math.floor((ih - 16) / (narrow ? 30 : 44)));
  const list = ids.map((id) => WORLD_CITIES.find((c) => c.id === id)).filter(Boolean).slice(0, cols * rows);
  if (!list.length) return <Empty icon="earth-outline" text="Düzenle > şehir seç" st={st} C={C} />;
  const today = new Date(now).getDate();
  const L = lay(w, h);
  if (L.compact) {
    const c0 = list[0];
    const t0 = cityTime(c0, now);
    return (
      <Compact
        L={L}
        icon="earth-outline"
        title={c0.title}
        value={`${pad2(t0.getUTCHours())}:${pad2(t0.getUTCMinutes())}`}
        mini={c0.title}
        sub={c0.title}
        right={list[1] ? `${list[1].title} ${pad2(cityTime(list[1], now).getUTCHours())}:${pad2(cityTime(list[1], now).getUTCMinutes())}` : null}
        {...{ st, C, ACCENT }}
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Title text="DÜNYA SAATLERİ" st={st} color={C.sub} />
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around' }}>
        {list.map((c) => {
          const t = cityTime(c, now);
          const other = t.getUTCDate() !== today;
          return (
            <View key={c.id} style={{ width: `${100 / cols}%`, flexDirection: narrow ? 'row' : 'column', justifyContent: 'space-between', alignItems: narrow ? 'center' : 'flex-start' }}>
              <Text style={st.tinyText} numberOfLines={1}>{c.title}{other ? ' *' : ''}</Text>
              <Text style={[st.bigNum, { fontSize: narrow ? 15 : Math.min(28, iw / cols / 3.4), color: c.id === 'ist' ? ACCENT : C.title }]}>
                {pad2(t.getUTCHours())}:{pad2(t.getUTCMinutes())}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});

export const ProgressWidget = React.memo(function ProgressWidget({ w, h, st, C, ACCENT, RED, isLight }) {
  const now = useClock('minute');
  const d = new Date(now);
  const y = d.getFullYear();
  const dayP = (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
  const weekP = (((d.getDay() + 6) % 7) + dayP) / 7;
  const monthP = (d.getDate() - 1 + dayP) / new Date(y, d.getMonth() + 1, 0).getDate();
  const yearP = (now - new Date(y, 0, 1).getTime()) / (new Date(y + 1, 0, 1).getTime() - new Date(y, 0, 1).getTime());
  const all = [['Gün', dayP], ['Hafta', weekP], ['Ay', monthP], ['Yıl', yearP]];
  const L = lay(w, h);
  if (L.compact) {
    const lead = all[0];
    return (
      <Compact
        L={L}
        icon="hourglass-outline"
        title="GÜN İLERLEMESİ"
        value={`%${Math.floor(lead[1] * 100)}`}
        mini="Gün"
        sub={`Hafta %${Math.floor(all[1][1] * 100)}`}
        right={`Ay %${Math.floor(all[2][1] * 100)}`}
        pct={lead[1] * 100}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  const { ih, narrow } = dims(w, h);
  if (!narrow && h < 260) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around', justifyContent: 'space-between' }}>
        {all.map(([label, p]) => (
          <View key={label} style={{ width: '47%' }}>
            <Bar label={label} text={`%${Math.floor(p * 100)}`} pct={p * 100} {...{ st, C, ACCENT, RED, isLight }} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-around' }}>
      {all.slice(0, Math.max(1, Math.floor(ih / 28))).map(([label, p]) => (
        <Bar key={label} label={label} text={`%${Math.floor(p * 100)}`} pct={p * 100} {...{ st, C, ACCENT, RED, isLight }} />
      ))}
    </View>
  );
});

export const CountdownWidget = React.memo(function CountdownWidget({ w, h, cfg, st, C, ACCENT }) {
  const now = useClock('minute');
  const d = new Date(now);
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cfg.date || '');
  const target = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d.getFullYear() + 1, 0, 1);
  const label = cfg.label || (m ? 'Geri sayım' : 'Yılbaşı');
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((target - midnight) / 86400000);
  const left = Math.max(0, (target - now) / 1000);
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon="flag-outline"
        title={label.toLocaleUpperCase('tr')}
        value={days === 0 ? 'Bugün' : Math.abs(days)}
        mini={days > 0 ? 'gün kaldı' : days < 0 ? 'gün geçti' : label}
        sub={days > 0 ? 'gün kaldı' : days < 0 ? 'gün geçti' : ''}
        right={`${target.getDate()} ${MONTHS[target.getMonth()]}`}
        {...{ st, C, ACCENT }}
      />
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Text style={[st.kicker, { color: ACCENT }]} numberOfLines={1}>{label.toLocaleUpperCase('tr')}</Text>
      <View>
        <Text style={[st.bigNum, { fontSize: Math.max(16, Math.min(h * 0.31, 78)), color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
          {days === 0 ? 'Bugün' : Math.abs(days)}
        </Text>
        <Text style={st.subText}>{days > 0 ? 'gün kaldı' : days < 0 ? 'gün geçti' : 'Bugün'}</Text>
      </View>
      <Text style={st.tinyText} numberOfLines={1}>
        {target.getDate()} {MONTHS[target.getMonth()]} {target.getFullYear()}
        {w > 240 && days > 0 ? `  ·  ${Math.floor((left % 86400) / 3600)}sa ${Math.floor((left % 3600) / 60)}dk` : ''}
      </Text>
    </View>
  );
});

const MOON_NAMES = ['Yeni Ay', 'Büyüyen Hilal', 'İlk Dördün', 'Büyüyen Şişkin Ay', 'Dolunay', 'Küçülen Şişkin Ay', 'Son Dördün', 'Küçülen Hilal'];
export function moonPhase(now) {
  const synodic = 29.530588853;
  let age = ((now - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % synodic;
  if (age < 0) age += synodic;
  const phase = age / synodic;
  return {
    phase,
    light: Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100),
    name: MOON_NAMES[Math.floor(phase * 8 + 0.5) % 8],
    toFull: Math.round(((0.5 - phase + 1) % 1) * synodic),
  };
}

function MoonDisc({ size, phase, lit, dark }) {
  const n = 24;
  const r = size / 2;
  const row = size / n;
  const k = Math.cos(2 * Math.PI * phase);
  return (
    <View style={{ width: size, height: size }}>
      {Array.from({ length: n }).map((_, i) => {
        const y = (i + 0.5) * row - r;
        const half = Math.sqrt(Math.max(0, r * r - y * y));
        const from = phase < 0.5 ? k * half : -half;
        const to = phase < 0.5 ? half : -k * half;
        return (
          <View key={i} style={{ position: 'absolute', top: i * row, left: r - half, width: half * 2, height: row + 0.5, backgroundColor: dark }}>
            <View style={{ position: 'absolute', left: half + from, width: Math.max(0, to - from), top: 0, bottom: 0, backgroundColor: lit }} />
          </View>
        );
      })}
    </View>
  );
}

export const MoonWidget = React.memo(function MoonWidget({ w, h, st, C, isLight }) {
  const now = useClock('minute');
  const mp = moonPhase(now);
  const { iw, ih, narrow } = dims(w, h);
  const size = Math.max(38, Math.min(narrow ? ih - 36 : ih, narrow ? iw : iw * 0.42, 180));
  const L = lay(w, h);
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  const orb = (d) =>
    glassOn ? (
      <View
        style={{
          width: d,
          height: d,
          borderRadius: d / 2,
          overflow: 'hidden',
          ...getLiquidGlassBorder(dark),
          shadowColor: dark ? '#FFFFFF' : '#0F172A',
          shadowOpacity: dark ? 0.16 : 0.12,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
          elevation: 4,
        }}
      >
        <MoonDisc size={d} phase={mp.phase} lit={C.title} dark={C.subtleStrong} />
        <LiquidGlassCircleOverlay size={d} isDark={dark} />
      </View>
    ) : (
      <MoonDisc size={d} phase={mp.phase} lit={C.title} dark={C.subtleStrong} />
    );
  if (L.compact) {
    const disc = Math.max(20, Math.min(L.tier === 'stripV' ? w - 16 : h - 16, 72));
    return (
      <View style={{ width: '100%', height: '100%', overflow: 'hidden', flexDirection: L.tier === 'stripH' ? 'row' : 'column', alignItems: 'center', justifyContent: L.tier === 'micro' ? 'center' : 'space-around', padding: L.tier === 'micro' ? 7 : 8 }}>
        {orb(L.tier === 'micro' ? L.u - 14 : disc)}
        {L.tier === 'micro' ? null : (
          <View style={{ flex: L.tier === 'stripH' ? 1 : 0, marginLeft: L.tier === 'stripH' ? 12 : 0, alignSelf: 'stretch', alignItems: L.tier === 'stripH' ? 'flex-start' : 'center' }}>
            {L.tier === 'stripH' ? <Text style={st.subText} numberOfLines={1} ellipsizeMode="tail">{mp.name}</Text> : null}
            <Text style={st.tinyText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>%{mp.light}{L.tier === 'stripH' ? ' aydınlık' : ''}</Text>
          </View>
        )}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, flexDirection: narrow ? 'column' : 'row', alignItems: 'center', justifyContent: 'center' }}>
      {orb(size)}
      <View style={{ marginLeft: narrow ? 0 : 14, marginTop: narrow ? 6 : 0, flexShrink: 1, alignItems: narrow ? 'center' : 'flex-start' }}>
        <Text style={st.subText} numberOfLines={1} adjustsFontSizeToFit>{mp.name}</Text>
        <Text style={st.tinyText} numberOfLines={1}>%{mp.light} aydınlık</Text>
        {!narrow && <Text style={st.tinyText}>Dolunaya {mp.toFull} gün</Text>}
      </View>
    </View>
  );
});

export const GreetingWidget = React.memo(function GreetingWidget({ w, h, stats, connected, st, C, ACCENT, RED, isLight }) {
  const now = useClock('minute');
  const d = new Date(now);
  const hr = d.getHours();
  const [text, icon] =
    hr < 6 ? ['İyi geceler', 'moon'] : hr < 12 ? ['Günaydın', 'sunny'] : hr < 18 ? ['İyi günler', 'partly-sunny'] : hr < 22 ? ['İyi akşamlar', 'cloudy-night'] : ['İyi geceler', 'moon'];
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon={icon}
        title={`${d.getDate()} ${MONTHS[d.getMonth()]}`}
        value={L.tier === 'micro' ? `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` : text}
        miniIcon
        sub={DAYS[d.getDay()]}
        right={DAYS[d.getDay()]}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  const wellIconColor = dark ? mixGlassIconColor(ACCENT, 0.25) : ACCENT;
  const iconSz = Math.round(Math.min(40, h * 0.26));
  const wellSz = clamp(Math.round(iconSz * 1.25), 34, 48);
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <View style={st.rowC}>
        {glassOn ? (
          <GlassIconWell size={wellSz} radius={Math.round(wellSz * 0.3)} color={ACCENT} fallbackBg={`${ACCENT}24`} isLiquidGlass>
            <Ionicons name={icon} size={Math.round(wellSz * 0.54)} color={wellIconColor} />
          </GlassIconWell>
        ) : (
          <Ionicons name={icon} size={iconSz} color={ACCENT} />
        )}
        <Text style={[st.bigNum, { fontSize: Math.max(18, Math.min(38, h * 0.21, w * 0.095)), color: C.title, marginLeft: 10, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
      </View>
      <Text style={[st.subText, { marginTop: 6 }]} numberOfLines={2}>
        {d.getDate()} {MONTHS[d.getMonth()]} {DAYS[d.getDay()]}
        {connected ? (stats && stats.uptime != null ? ` · PC ${fmtUptime(stats.uptime)} süredir açık` : ' · PC bağlı') : ' · PC bağlı değil'}
      </Text>
    </View>
  );
});

function WxEmpty({ wx, st, C }) {
  return (
    <Empty
      icon={wx.error ? 'cloud-offline-outline' : 'cloud-outline'}
      text={wx.loading ? 'Yükleniyor…' : 'Hava durumu alınamadı\nYenilemek için dokun'}
      onPress={wx.retry}
      st={st}
      C={C}
    />
  );
}

export const WeatherWidget = React.memo(function WeatherWidget({ w, h, wx, cfg, st, C, ACCENT, RED, isLight }) {
  const { data, error, retry } = wx;
  if (!data) return <WxEmpty wx={wx} st={st} C={C} />;
  const info = WX_CODES(data.code, data.day);
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon={info.icon}
        title={cfg.city}
        value={`${data.temp}°`}
        miniIcon
        sub={info.text}
        right={`${info.text} · Y ${data.hi}° D ${data.lo}°`}
        onPress={retry}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  const wellIconColor = dark ? mixGlassIconColor(ACCENT, 0.25) : ACCENT;
  const wxWell = (sz) =>
    glassOn ? (
      <GlassIconWell size={sz} radius={Math.round(sz * 0.3)} color={ACCENT} fallbackBg={`${ACCENT}24`} isLiquidGlass>
        <Ionicons name={info.icon} size={Math.round(sz * 0.56)} color={wellIconColor} />
      </GlassIconWell>
    ) : (
      <Ionicons name={info.icon} size={sz} color={ACCENT} />
    );
  if (L.tier === 'wide') {
    const iconSz = Math.round(clamp(h * 0.38, 28, 56));
    return (
      <Pressable style={{ width: '100%', height: '100%', overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }} onPress={retry}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={st.rowC}>
            <Ionicons name="location-sharp" size={12} color={ACCENT} />
            <Text style={[st.kicker, { color: C.sub, marginLeft: 3, flex: 1 }]} numberOfLines={1}>{cfg.city}</Text>
          </View>
          <View style={[st.rowC, { marginTop: 4 }]}>
            {wxWell(iconSz)}
            <Text style={[st.bigNum, { fontSize: clamp(h * 0.46, 26, 76), marginLeft: 10, color: C.title, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{data.temp}°</Text>
          </View>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', paddingLeft: 10 }}>
          <Text style={st.subText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{info.text}</Text>
          <Text style={st.tinyText} numberOfLines={1}>Hissedilen {data.feels}°</Text>
          <Text style={st.tinyText} numberOfLines={1}>Nem %{data.hum} · {data.wind} km/sa</Text>
          <Text style={[st.tinyText, error && { opacity: 0.5 }]} numberOfLines={1}>Y {data.hi}° · D {data.lo}°</Text>
        </View>
      </Pressable>
    );
  }
  const stdIconSz = Math.round(Math.max(26, Math.min(56, h * 0.28, w * 0.24)));
  return (
    <Pressable style={{ flex: 1, justifyContent: 'space-between' }} onPress={retry}>
      <View style={st.rowC}>
        <Ionicons name="location-sharp" size={13} color={ACCENT} />
        <Text style={[st.kicker, { color: C.sub, marginLeft: 4, flex: 1 }]} numberOfLines={1}>{cfg.city}</Text>
      </View>
      <View style={st.rowC}>
        {wxWell(stdIconSz)}
        <Text style={[st.bigNum, { fontSize: Math.max(20, Math.min(68, h * 0.3, w * 0.24)), marginLeft: 10, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>{data.temp}°</Text>
      </View>
      <View>
        <Text style={st.subText} numberOfLines={1}>{info.text}{w > 240 ? ` · Hissedilen ${data.feels}°` : ''}</Text>
        <Text style={[st.tinyText, error && { opacity: 0.5 }]} numberOfLines={1}>
          Y {data.hi}° · D {data.lo}°{w > 240 ? `  ·  %${data.hum} nem  ·  ${data.wind} km/sa` : ''}
        </Text>
      </View>
    </Pressable>
  );
});

export const ForecastWidget = React.memo(function ForecastWidget({ w, h, wx, st, C, ACCENT, isLight }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const days = wx.data.daily || [];
  const { iw, ih } = dims(w, h);
  const list = days.slice(0, Math.max(3, Math.min(6, Math.floor(iw / 46))));
  const tall = h > 250;
  const L = lay(w, h);
  if (L.compact && list[0]) {
    const x0 = list[0];
    return (
      <Compact
        L={L}
        icon={WX_CODES(x0.code).icon}
        title="GÜNLÜK TAHMİN"
        value={`${x0.hi}°`}
        miniIcon
        sub={`D ${x0.lo}°`}
        right={list.slice(1, 4).map((x) => `${x.hi}°`).join(' · ')}
        {...{ st, C, ACCENT }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  return (
    <View style={{ flex: 1 }}>
      <Title text="GÜNLÜK TAHMİN" st={st} color={C.sub} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
        {list.map((x, i) => (
          <View
            key={x.date}
            style={[
              { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 12 },
              i === 0 && glassOn && glassPillStyle(C, isLight, ACCENT),
            ]}
          >
            <Text style={[st.tinyText, i === 0 && { color: ACCENT, fontWeight: '700' }]}>{i === 0 ? 'Bugün' : DAYS_SHORT[new Date(`${x.date}T12:00:00`).getDay()]}</Text>
            <Ionicons name={WX_CODES(x.code).icon} size={tall ? 32 : Math.min(24, ih * 0.22)} color={ACCENT} style={{ marginVertical: tall ? 10 : 4 }} />
            <Text style={[st.barText, { fontSize: tall ? 17 : 13 }]}>{x.hi}°</Text>
            <Text style={st.tinyText}>{x.lo}°</Text>
            {tall && <Text style={[st.tinyText, { marginTop: 8 }]}>%{x.rain}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
});

export const HourlyWidget = React.memo(function HourlyWidget({ w, h, wx, cfg, st, C, ACCENT }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const { iw, ih } = dims(w, h);
  const list = (wx.data.hourly || []).slice(0, Math.max(4, Math.min(16, Math.floor(iw / 36))));
  if (!list.length) return <Empty icon="stats-chart-outline" text="Saatlik veri yok" st={st} C={C} />;
  const min = Math.min(...list.map((x) => x.temp));
  const max = Math.max(...list.map((x) => x.temp));
  const chart = Math.max(14, ih - 86);
  const L = lay(w, h);
  if (L.compact) {
    const x0 = list[0];
    return (
      <Compact
        L={L}
        icon={WX_CODES(x0.code, x0.day).icon}
        title="SAATLİK"
        value={`${x0.temp}°`}
        miniIcon
        sub={`${x0.time.slice(11, 16)}`}
        right={list.slice(1, 4).map((x) => `${x.temp}°`).join(' · ')}
        {...{ st, C, ACCENT }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  return (
    <View style={{ flex: 1 }}>
      <Title text="SAATLİK TAHMİN" st={st} color={C.sub} right={cfg.city} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end' }}>
        {list.map((x) => {
          const barH = 8 + ((x.temp - min) / Math.max(1, max - min)) * (chart - 8);
          return (
            <View key={x.time} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={st.barText}>{x.temp}°</Text>
              {glassOn ? (
                <LinearGradient
                  colors={['rgba(255,255,255,0.78)', ACCENT, withAlpha(ACCENT, 0.72)]}
                  locations={[0, 0.4, 1]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={{
                    width: 8,
                    borderRadius: 4,
                    marginVertical: 3,
                    height: barH,
                    shadowColor: ACCENT,
                    shadowOpacity: 0.55,
                    shadowRadius: 5,
                    shadowOffset: { width: 0, height: 0 },
                  }}
                />
              ) : (
                <View style={{ width: 8, borderRadius: 4, marginVertical: 3, height: barH, backgroundColor: ACCENT }} />
              )}
              <Ionicons name={WX_CODES(x.code, x.day).icon} size={14} color={C.sub} />
              <Text style={st.tinyLabel}>{x.time.slice(11, 13)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});

export const SunWidget = React.memo(function SunWidget({ w, h, wx, st, C, ACCENT }) {
  const now = useClock('minute');
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const { sunrise, sunset, offset } = wx.data;
  if (!sunrise || !sunset) return <Empty icon="sunny-outline" text="Güneş verisi yok" st={st} C={C} />;
  const toMs = (s) => Date.parse(`${s}:00Z`) - offset * 1000;
  const a = toMs(sunrise);
  const b = toMs(sunset);
  const p = Math.max(0, Math.min(1, (now - a) / Math.max(1, b - a)));
  const len = Math.max(0, (b - a) / 60000);
  const { iw, ih, narrow } = dims(w, h);
  const arcH = Math.max(0, ih - 58);
  const arcW = Math.max(20, iw - 20);
  const L = lay(w, h);
  if (L.compact) {
    const up = now < a;
    return (
      <Compact
        L={L}
        icon={up ? 'sunny-outline' : 'moon-outline'}
        title={up ? 'GÜN DOĞUMU' : 'GÜN BATIMI'}
        value={(up ? sunrise : sunset).slice(11, 16)}
        miniIcon
        sub={up ? 'Doğuş' : 'Batış'}
        right={`${Math.floor(len / 60)}sa ${Math.round(len % 60)}dk gündüz`}
        pct={p * 100}
        {...{ st, C, ACCENT }}
      />
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Title text="GÜNEŞ" st={st} color={C.sub} right={narrow ? null : `${Math.floor(len / 60)}sa ${Math.round(len % 60)}dk gündüz`} />
      <View style={{ height: arcH, marginHorizontal: 10 }}>
        {arcH > 24 &&
          Array.from({ length: 21 }).map((_, i) => {
            const q = i / 20;
            return (
              <View key={i} style={{ position: 'absolute', left: q * arcW - 2, top: arcH - 6 - Math.sin(Math.PI * q) * (arcH - 16), width: 4, height: 4, borderRadius: 2, backgroundColor: q <= p ? ACCENT : C.sub, opacity: q <= p ? 1 : 0.3 }} />
            );
          })}
        {arcH > 24 && now >= a && now <= b && (
          <Ionicons name="sunny" size={18} color={ACCENT} style={{ position: 'absolute', left: p * arcW - 9, top: arcH - 13 - Math.sin(Math.PI * p) * (arcH - 16) }} />
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[['Doğuş', sunrise], ['Batış', sunset]].map(([label, v]) => (
          <View key={label}>
            <Text style={st.tinyText}>{label}</Text>
            <Text style={[st.bigNum, { fontSize: narrow ? 16 : 22, color: C.title }]}>{v.slice(11, 16)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});

export const WxDetailWidget = React.memo(function WxDetailWidget({ w, h, wx, st, C, ACCENT, isLight }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const d = wx.data;
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const all = [
    ['thermometer-outline', 'Hissedilen', `${d.feels}°`],
    ['water-outline', 'Nem', `%${d.hum}`],
    ['navigate-outline', 'Rüzgâr', `${d.wind} km/sa${d.windDir != null ? ` ${dirs[Math.round(d.windDir / 45) % 8]}` : ''}`],
    ['umbrella-outline', 'Yağış olasılığı', d.daily && d.daily[0] ? `%${d.daily[0].rain}` : '—'],
    ['sunny-outline', 'UV (en yüksek)', d.uv != null ? String(d.uv) : '—'],
    ['speedometer-outline', 'Basınç', d.pressure != null ? `${d.pressure} hPa` : '—'],
  ];
  const { ih, narrow } = dims(w, h);
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon="thermometer-outline"
        title="HAVA DETAYI"
        value={`${d.feels}°`}
        mini={`Nem %${d.hum}`}
        sub={`%${d.hum} nem`}
        right={`%${d.hum} nem · ${d.wind} km/sa`}
        {...{ st, C, ACCENT }}
      />
    );
  }
  const cols = narrow ? 1 : 2;
  const list = all.slice(0, cols * Math.max(2, Math.floor(ih / (narrow ? 24 : 36))));
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  const wellIconColor = dark ? mixGlassIconColor(ACCENT, 0.25) : ACCENT;
  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around' }}>
      {list.map(([icon, label, value]) => (
        <View key={label} style={[st.rowC, { width: `${100 / cols}%` }]}>
          {glassOn ? (
            <GlassIconWell size={24} radius={8} color={ACCENT} fallbackBg={`${ACCENT}20`} isLiquidGlass style={{ marginRight: 7 }}>
              <Ionicons name={icon} size={13} color={wellIconColor} />
            </GlassIconWell>
          ) : (
            <Ionicons name={icon} size={16} color={ACCENT} style={{ marginRight: 6 }} />
          )}
          <View style={{ flex: 1 }}>
            {!narrow && <Text style={st.tinyText} numberOfLines={1}>{label}</Text>}
            <Text style={st.barText} numberOfLines={1}>{value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
});

function PcWait({ st, C }) {
  return <Empty icon="speedometer-outline" text="PC verisi bekleniyor…" st={st} C={C} />;
}

function perfNote(items, perf, perfMissing) {
  const lost = items.some((x) => x.raw === null);
  if (!lost) return null;
  if (perfMissing) return 'perf.js sunucuya eklenmemiş';
  if (perf && !perf.lhm && items.some((x) => x.raw === null && METRIC_MAP[x.id] && METRIC_MAP[x.id].sensor)) return 'Sensörler için LibreHardwareMonitor’u açın';
  return null;
}

export const PerfWidget = React.memo(function PerfWidget({ w, h, stats, perf, perfMissing, hist, cfg, st, C, ACCENT, RED, isLight }) {
  if (!stats && !perf) return <PcWait st={st} C={C} />;
  const { iw, ih } = dims(w, h);
  const items = cfg.metrics.map((id) => readMetric(id, perf, stats));
  const note = perfNote(items, perf, perfMissing);
  const L = lay(w, h);
  if (L.compact && items.length) {
    const m0 = items[0];
    const m1 = items[1];
    return (
      <Compact
        L={L}
        icon="speedometer-outline"
        title={m0.label}
        value={m0.value}
        unit={L.tier === 'micro' ? m0.unit : m0.unit}
        mini={m1 ? `${m1.label} ${m1.value}${m1.unit}` : m0.label}
        sub={m1 ? `${m1.label} ${m1.value}${m1.unit}` : ''}
        right={m1 ? `${m1.label} ${m1.value}${m1.unit}` : ''}
        pct={m0.bar}
        warn={m0.warn}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }

  const chartOn = cfg.chart !== 'none' && h > 250;
  const chartH = chartOn ? Math.round(Math.min(104, ih * 0.27)) : 0;
  const listH = Math.max(36, ih - 16 - (chartOn ? chartH + 18 : 0) - (note ? 15 : 0));

  const cols = Math.max(1, Math.floor(iw / 100));
  const maxRows = Math.max(1, Math.floor(listH / 34));
  const shown = items.slice(0, cols * maxRows);
  const useCols = Math.max(1, Math.min(cols, shown.length));
  const rows = Math.max(1, Math.ceil(shown.length / useCols));
  const rowH = listH / rows;
  const big = Math.max(14, Math.min(32, rowH * 0.44, (iw / useCols) * 0.2));

  let chart = null;
  if (chartOn) {
    const cores = perf && perf.cpu && perf.cpu.cores;
    if (cfg.chart === 'cores' && cores) {
      chart = { title: `ÇEKİRDEKLER (${cores.length})`, data: cores, max: 100 };
    } else if (METRIC_MAP[cfg.chart] && (hist[cfg.chart] || []).length) {
      chart = { title: METRIC_MAP[cfg.chart].label.toLocaleUpperCase('tr'), data: hist[cfg.chart], max: METRIC_MAP[cfg.chart].max };
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Title text="PC PERFORMANSI" st={st} color={C.sub} right={items.length > shown.length ? `+${items.length - shown.length} · büyüt` : null} />
      {items.length === 0 ? (
        <Empty icon="options-outline" text="Düzenle > gösterilecek değerleri seç" st={st} C={C} />
      ) : (
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', overflow: 'hidden' }}>
          {shown.map((m) => (
            <View key={m.id} style={{ width: `${100 / useCols}%`, height: rowH, paddingRight: useCols > 1 ? 10 : 0, justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: m.bar !== null && rowH >= 46 ? 5 : 2 }}>
                <Text style={[st.barLabel, { flex: 1, marginRight: 6 }]} numberOfLines={1}>{m.label}</Text>
                <View style={[st.barBadge, m.warn && { backgroundColor: 'rgba(239,68,68,0.16)' }, C.isLiquidGlass && glassPillStyle(C, isLight, m.warn ? RED : undefined)]}>
                  <Text style={[st.barText, { color: m.warn ? RED : ACCENT, fontSize: Math.max(10.5, Math.min(12.5, big * 0.52)) }]} numberOfLines={1}>
                    {m.value}{m.unit ? `${m.unit}` : ''}
                  </Text>
                </View>
              </View>
              {m.bar !== null && rowH >= 42 && (
                <View style={[st.barTrack, C.isLiquidGlass && { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)', overflow: 'hidden' }]}>
                  {C.isLiquidGlass ? (
                    <View
                      style={{
                        width: `${Math.max(4, Math.min(100, m.bar))}%`,
                        height: '100%',
                        borderRadius: 999,
                        overflow: 'hidden',
                        shadowColor: m.warn ? RED : ACCENT,
                        shadowOpacity: 0.78,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 0 },
                        elevation: 4,
                      }}
                    >
                      <LinearGradient
                        colors={[withAlpha(m.warn ? RED : ACCENT, 0.78), m.warn ? RED : ACCENT, withAlpha(m.warn ? RED : ACCENT, 0.96)]}
                        locations={[0, 0.55, 1]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <LinearGradient
                        pointerEvents="none"
                        colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0)']}
                        start={{ x: 0.5, y: 0 }}
                        end={{ x: 0.5, y: 1 }}
                        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '48%' }}
                      />
                    </View>
                  ) : (
                    <View style={{ width: `${Math.max(4, Math.min(100, m.bar))}%`, height: '100%', borderRadius: 999, backgroundColor: m.warn ? RED : ACCENT }} />
                  )}
                </View>
              )}
            </View>
          ))}
        </View>
      )}
      {chart && (
        <View>
          <Text style={st.tinyLabel2}>{chart.title}</Text>
          <Spark data={chart.data} max={chart.max} height={chartH} ACCENT={ACCENT} RED={RED} isLiquidGlass={C.isLiquidGlass} />
        </View>
      )}
      {note ? <Text style={[st.tinyLabel, { color: C.artist }]} numberOfLines={1}>{note}</Text> : null}
    </View>
  );
});

const FOCUS = {
  cpu: { title: 'İŞLEMCİ', main: 'cpu', side: ['cpuTemp', 'cpuClock', 'cpuPower', 'cpuVolt'] },
  ram: { title: 'BELLEK', main: 'ram', side: ['ramUsed', 'ramFree', 'commit'] },
  gpu: { title: 'EKRAN KARTI', main: 'gpu', side: ['gpuTemp', 'vram', 'gpuPower', 'gpuClock'] },
};

export const FocusWidget = React.memo(function FocusWidget({ kind, w, h, stats, perf, perfMissing, hist, st, C, ACCENT, RED }) {
  if (!stats && !perf) return <PcWait st={st} C={C} />;
  const f = FOCUS[kind];
  const main = readMetric(f.main, perf, stats);
  const side = f.side.map((id) => readMetric(id, perf, stats));
  const { ih, narrow, tall } = dims(w, h);
  const note = perfNote([main, side[0]], perf, perfMissing);
  const data = hist[f.main] || [];
  const temp = side[0];
  const L = lay(w, h);
  if (L.compact) {
    const t0 = temp.raw === null ? '' : `${temp.value}${temp.unit}`;
    return (
      <Compact
        L={L}
        icon={kind === 'ram' ? 'albums-outline' : kind === 'gpu' ? 'game-controller-outline' : 'hardware-chip-outline'}
        title={f.title}
        value={main.value}
        unit={main.unit}
        mini={t0 || f.title}
        sub={t0}
        right={t0}
        pct={main.bar != null ? main.bar : null}
        warn={main.warn}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Title text={f.title} st={st} color={C.sub} />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <Text style={[st.bigNum, { fontSize: Math.max(20, Math.min(tall ? 68 : 38, h * 0.25)), color: main.warn ? RED : C.title }]} numberOfLines={1} adjustsFontSizeToFit>
            {main.value}
            <Text style={{ fontSize: 14, color: C.sub }}>{main.unit}</Text>
          </Text>
          <Spark data={data} max={100} height={Math.max(14, ih * (tall ? 0.4 : 0.24))} ACCENT={ACCENT} RED={RED} isLiquidGlass={C.isLiquidGlass} />
          <Text style={[st.subText, temp.warn && { color: RED }]} numberOfLines={1}>
            {temp.raw === null ? (note || (kind === 'ram' ? 'Kullanılan RAM: —' : 'Sıcaklık: —')) : `${temp.value} ${temp.unit}`}
          </Text>
        </View>
        {!narrow && (
          <View style={{ flex: 0.85, marginLeft: 12, justifyContent: 'space-around' }}>
            {side.slice(1).map((m) => (
              <View key={m.id}>
                <Text style={st.tinyLabel2} numberOfLines={1}>{m.label}</Text>
                <Text style={[st.barText, { fontSize: tall ? 18 : 13.5 }]} numberOfLines={1}>{m.value} {m.unit}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
});

export const NetworkWidget = React.memo(function NetworkWidget({ w, h, perf, perfMissing, stats, hist, st, C, ACCENT, RED }) {
  const down = readMetric('netDown', perf, stats);
  const up = readMetric('netUp', perf, stats);
  const ping = readMetric('ping', perf, stats);
  if (perfMissing) return <Empty icon="swap-vertical-outline" text="perf.js sunucuya eklenmemiş" st={st} C={C} />;
  if (!perf) return <PcWait st={st} C={C} />;
  const { ih, narrow } = dims(w, h);
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon="arrow-down"
        title="AĞ"
        value={down.value}
        unit={down.unit}
        mini={`↑ ${up.value} ${up.unit}`}
        sub={`↑ ${up.value} ${up.unit}`}
        right={`↑ ${up.value} ${up.unit}`}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  const block = (m, icon, key) => (
    <View style={{ flex: 1, justifyContent: 'center', paddingRight: narrow ? 0 : 8 }}>
      <View style={st.rowC}>
        <Ionicons name={icon} size={14} color={ACCENT} />
        <Text style={[st.tinyText, { marginLeft: 4 }]}>{m.label}</Text>
      </View>
      <Text style={[st.bigNum, { fontSize: narrow ? 17 : 23, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
        {m.value} <Text style={{ fontSize: 11, color: C.sub }}>{m.unit}</Text>
      </Text>
      {(!narrow || h > 250) && <Spark data={hist[key] || []} height={Math.max(12, ih * 0.22)} ACCENT={ACCENT} RED={RED} isLiquidGlass={C.isLiquidGlass} />}
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Title text="AĞ" st={st} color={C.sub} right={ping.raw === null ? null : `Ping ${ping.value} ms`} />
      <View style={{ flex: 1, flexDirection: narrow ? 'column' : 'row' }}>
        {block(down, 'arrow-down', 'netDown')}
        {block(up, 'arrow-up', 'netUp')}
      </View>
    </View>
  );
});

export const StorageWidget = React.memo(function StorageWidget({ w, h, perf, stats, st, C, ACCENT, RED, isLight }) {
  let drives = (perf && perf.disk && perf.disk.drives) || [];
  if (!drives.length && stats && stats.disk) drives = [{ name: 'Disk', ...stats.disk }];
  if (!drives.length) return <PcWait st={st} C={C} />;
  const { ih } = dims(w, h);
  const fit = Math.max(1, Math.floor((ih - 18) / 30));
  const read = readMetric('diskRead', perf, stats);
  const write = readMetric('diskWrite', perf, stats);
  const L = lay(w, h);
  if (L.compact) {
    const d0 = drives[0];
    return (
      <Compact
        L={L}
        icon="server-outline"
        title={d0.name}
        value={`%${d0.percent}`}
        mini={d0.name}
        sub={`${d0.used}/${d0.total} GB`}
        right={`${d0.used}/${d0.total} GB`}
        pct={d0.percent}
        warn={d0.percent > 92}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Title text="DİSKLER" st={st} color={C.sub} right={drives.length > fit ? `+${drives.length - fit}` : null} />
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {drives.slice(0, fit).map((d) => (
          <Bar key={d.name} label={d.name} text={`${d.used}/${d.total} GB`} pct={d.percent} warn={d.percent > 92} {...{ st, C, ACCENT, RED, isLight }} />
        ))}
      </View>
      {h > 250 && read.raw !== null && (
        <Text style={st.tinyText} numberOfLines={1}>Okuma {read.value} {read.unit} · Yazma {write.value} {write.unit}</Text>
      )}
    </View>
  );
});

export const BatteryWidget = React.memo(function BatteryWidget({ w, h, stats, st, C, ACCENT, RED, isLight }) {
  if (!stats) return <PcWait st={st} C={C} />;
  if (!stats.battery) return <Empty icon="battery-dead-outline" text="Bu PC’de pil yok" st={st} C={C} />;
  const { percent, charging } = stats.battery;
  const low = percent <= 15 && !charging;
  const bw = Math.max(48, Math.min(w - 50, 180));
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon={charging ? 'battery-charging' : low ? 'battery-dead' : 'battery-half'}
        title="PİL"
        value={`%${percent}`}
        miniIcon
        sub={charging ? 'Şarj' : 'Pilde'}
        right={charging ? 'Şarj oluyor' : 'Pilde'}
        pct={percent}
        warn={low}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);
  const fillCol = low ? RED : ACCENT;
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Title text="PİL" st={st} color={C.sub} />
      <View style={st.rowC}>
        <View
          style={[
            { width: bw, height: 32, borderWidth: 2, borderColor: C.sub, borderRadius: 10, padding: 3, overflow: 'hidden' },
            glassOn && {
              ...getLiquidGlassBorder(dark),
              backgroundColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.52)',
            },
          ]}
        >
          {glassOn ? (
            <View
              style={{
                width: `${Math.max(4, Math.min(100, percent))}%`,
                height: '100%',
                borderRadius: 6,
                overflow: 'hidden',
                shadowColor: fillCol,
                shadowOpacity: 0.68,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 0 },
              }}
            >
              <LinearGradient
                colors={[withAlpha(fillCol, 0.78), fillCol, withAlpha(fillCol, 0.96)]}
                locations={[0, 0.55, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '48%' }}
              />
            </View>
          ) : (
            <View style={{ width: `${Math.max(4, Math.min(100, percent))}%`, height: '100%', borderRadius: 6, backgroundColor: fillCol }} />
          )}
        </View>
        <View style={{ width: 4, height: 12, backgroundColor: glassOn ? (dark ? 'rgba(255,255,255,0.42)' : 'rgba(15,23,42,0.28)') : C.sub, borderRadius: 2, marginLeft: 3 }} />
      </View>
      <Text style={[st.bigNum, { fontSize: Math.max(18, Math.min(30, h * 0.19)), color: low ? RED : C.title }]} numberOfLines={1} adjustsFontSizeToFit>
        %{percent} <Text style={{ fontSize: 12.5, color: C.sub }}>{charging ? 'Şarj oluyor' : 'Pilde'}</Text>
      </Text>
    </View>
  );
});

export const ProcessWidget = React.memo(function ProcessWidget({ w, h, perf, perfMissing, st, C, ACCENT, RED, isLight }) {
  if (perfMissing) return <Empty icon="list-outline" text="perf.js sunucuya eklenmemiş" st={st} C={C} />;
  const top = (perf && perf.top) || [];
  if (!top.length) return <PcWait st={st} C={C} />;
  const { ih } = dims(w, h);
  const L = lay(w, h);
  if (L.compact) {
    const p0 = top[0];
    return (
      <Compact
        L={L}
        icon="list-outline"
        title={p0.name}
        value={`%${Math.round(p0.cpu)}`}
        mini={p0.name}
        sub={p0.name}
        right={p0.mem >= 1024 ? `${(p0.mem / 1024).toFixed(1)} GB` : `${p0.mem} MB`}
        {...{ st, C, ACCENT, RED }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  return (
    <View style={{ flex: 1 }}>
      <Title text="EN ÇOK KULLANANLAR" st={st} color={C.sub} right="CPU · RAM" />
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {top.slice(0, Math.max(2, Math.floor((ih - 18) / 22))).map((p) => (
          <View key={p.name} style={st.rowC}>
            <Text style={[st.barText, { flex: 1 }]} numberOfLines={1}>{p.name}</Text>
            {glassOn ? (
              <View style={[st.barBadge, glassPillStyle(C, isLight), { minWidth: 42, alignItems: 'center' }]}>
                <Text style={[st.barText, { color: ACCENT, fontSize: 11 }]}>%{Math.round(p.cpu)}</Text>
              </View>
            ) : (
              <Text style={[st.barText, { width: 46, textAlign: 'right', color: ACCENT }]}>%{Math.round(p.cpu)}</Text>
            )}
            <Text style={[st.tinyText, { width: 64, textAlign: 'right' }]}>{p.mem >= 1024 ? `${(p.mem / 1024).toFixed(1)} GB` : `${p.mem} MB`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});

export const SystemWidget = React.memo(function SystemWidget({ w, h, stats, perf, connected, st, C, RED, isLight }) {
  const up = stats && stats.uptime != null ? stats.uptime : null;
  const L = lay(w, h);
  if (L.compact) {
    return (
      <Compact
        L={L}
        icon={connected ? 'desktop-outline' : 'cloud-offline-outline'}
        title={connected ? 'PC BAĞLI' : 'BAĞLANTI YOK'}
        value={up == null ? '—' : fmtUptime(up)}
        miniIcon
        sub={connected ? 'Bağlı' : 'Yok'}
        right={stats && stats.host ? stats.host : connected ? 'Bağlı' : 'Bağlantı yok'}
        color={connected ? C.green : RED}
        {...{ st, C, ACCENT: C.green, RED }}
      />
    );
  }
  const glassOn = Boolean(C.isLiquidGlass);
  const statusCol = connected ? C.green : RED;
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <View
        style={[
          st.rowC,
          glassOn && {
            alignSelf: 'flex-start',
            borderRadius: 999,
            paddingHorizontal: 9,
            paddingVertical: 4,
            ...glassPillStyle(C, isLight, statusCol),
          },
        ]}
      >
        <View
          style={[
            { width: 9, height: 9, borderRadius: 5, marginRight: 7, backgroundColor: statusCol },
            glassOn && {
              shadowColor: statusCol,
              shadowOpacity: 0.9,
              shadowRadius: 5,
              shadowOffset: { width: 0, height: 0 },
              elevation: 3,
            },
          ]}
        />
        <Text style={[st.kicker, { color: connected ? C.title : RED }]} numberOfLines={1}>{connected ? 'PC BAĞLI' : 'BAĞLANTI YOK'}</Text>
      </View>
      <View>
        <Text style={st.tinyText}>Açık kalma</Text>
        <Text style={[st.bigNum, { fontSize: Math.max(18, Math.min(40, h * 0.18, w * 0.15)), color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
          {up == null ? '—' : fmtUptime(up)}
        </Text>
      </View>
      {h > 250 && perf && perf.cpu ? <Text style={st.subText} numberOfLines={2}>{perf.cpu.name}{perf.gpu && perf.gpu.name ? `\n${perf.gpu.name}` : ''}</Text> : null}
      <Text style={st.tinyText} numberOfLines={1}>
        {stats && stats.host ? stats.host : '—'}
        {stats && stats.cores ? ` · ${stats.cores} çekirdek` : ''}
      </Text>
    </View>
  );
});

const CrossfadeArtGlow = React.memo(function CrossfadeArtGlow({ uri, dark }) {
  const targetOpacity = dark ? 0.34 : 0.22;
  const cleanUri = uri ? String(uri) : null;
  const [baseUri, setBaseUri] = useState(null);
  const [nextUri, setNextUri] = useState(null);
  const layerOpacity = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const baseUriRef = useRef(null);
  const targetRef = useRef(null);
  const revealedRef = useRef(false);
  const targetOpacityRef = useRef(targetOpacity);
  const layerAnimRef = useRef(null);
  const crossAnimRef = useRef(null);
  const graceTimerRef = useRef(null);

  targetOpacityRef.current = targetOpacity;

  const stopLayerAnim = useCallback(() => {
    if (layerAnimRef.current) {
      layerAnimRef.current.stop();
      layerAnimRef.current = null;
    }
  }, []);

  const stopCrossAnim = useCallback(() => {
    if (crossAnimRef.current) {
      crossAnimRef.current.stop();
      crossAnimRef.current = null;
    }
  }, []);

  const clearGrace = useCallback(() => {
    if (graceTimerRef.current) {
      clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearGrace();
    stopLayerAnim();
    stopCrossAnim();
  }, [clearGrace, stopLayerAnim, stopCrossAnim]);

  useEffect(() => {
    if (cleanUri) {
      clearGrace();
      if (!baseUriRef.current) {
        targetRef.current = cleanUri;
        baseUriRef.current = cleanUri;
        revealedRef.current = false;
        stopLayerAnim();
        stopCrossAnim();
        layerOpacity.setValue(0);
        fadeAnim.setValue(0);
        setBaseUri(cleanUri);
        setNextUri(null);
        return;
      }
      if (cleanUri === baseUriRef.current) {
        targetRef.current = cleanUri;
        stopCrossAnim();
        fadeAnim.setValue(0);
        setNextUri(null);
        if (revealedRef.current) {
          stopLayerAnim();
          const anim = Animated.timing(layerOpacity, {
            toValue: targetOpacityRef.current,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          });
          layerAnimRef.current = anim;
          anim.start(({ finished }) => {
            if (finished && layerAnimRef.current === anim) layerAnimRef.current = null;
          });
        }
        return;
      }
      targetRef.current = cleanUri;
      stopCrossAnim();
      fadeAnim.setValue(0);
      setNextUri(cleanUri);
      return;
    }

    targetRef.current = null;
    stopCrossAnim();
    fadeAnim.setValue(0);
    setNextUri(null);
    if (!baseUriRef.current) return;
    clearGrace();
    graceTimerRef.current = setTimeout(() => {
      graceTimerRef.current = null;
      if (targetRef.current) return;
      stopLayerAnim();
      const anim = Animated.timing(layerOpacity, {
        toValue: 0,
        duration: 420,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      });
      layerAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (layerAnimRef.current === anim) layerAnimRef.current = null;
        if (finished && !targetRef.current) {
          baseUriRef.current = null;
          revealedRef.current = false;
          setBaseUri(null);
          setNextUri(null);
        }
      });
    }, 900);
  }, [cleanUri, clearGrace, stopLayerAnim, stopCrossAnim, layerOpacity, fadeAnim]);

  useEffect(() => {
    if (baseUriRef.current && targetRef.current && revealedRef.current) {
      stopLayerAnim();
      const anim = Animated.timing(layerOpacity, {
        toValue: targetOpacity,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      layerAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (finished && layerAnimRef.current === anim) layerAnimRef.current = null;
      });
    }
  }, [targetOpacity, stopLayerAnim, layerOpacity]);

  const handleBaseLoad = useCallback(
    (loadedUri) => {
      if (loadedUri !== baseUriRef.current || revealedRef.current || targetRef.current !== loadedUri) return;
      revealedRef.current = true;
      stopLayerAnim();
      const anim = Animated.timing(layerOpacity, {
        toValue: targetOpacityRef.current,
        duration: 450,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      });
      layerAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (finished && layerAnimRef.current === anim) layerAnimRef.current = null;
      });
    },
    [stopLayerAnim, layerOpacity]
  );

  const handleNextLoad = useCallback(
    (loadedUri) => {
      if (loadedUri !== targetRef.current) return;
      stopCrossAnim();
      const anim = Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      });
      crossAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (crossAnimRef.current === anim) crossAnimRef.current = null;
        if (!finished || loadedUri !== targetRef.current) return;
        baseUriRef.current = loadedUri;
        revealedRef.current = true;
        setBaseUri(loadedUri);
        setNextUri(null);
        fadeAnim.setValue(0);
        stopLayerAnim();
        layerOpacity.setValue(targetOpacityRef.current);
      });
    },
    [stopCrossAnim, stopLayerAnim, fadeAnim, layerOpacity]
  );

  const overlayOpacity = useMemo(
    () =>
      layerOpacity.interpolate({
        inputRange: [0, Math.max(0.01, targetOpacity)],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [layerOpacity, targetOpacity]
  );

  if (!baseUri && !nextUri) return null;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -20, left: -20, right: -20, bottom: -20 }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: layerOpacity }]}>
        {baseUri ? (
          <Image
            key={`base-${baseUri}`}
            source={{ uri: baseUri }}
            fadeDuration={0}
            onLoad={() => handleBaseLoad(baseUri)}
            blurRadius={Platform.OS === 'ios' ? 50 : 25}
            resizeMode="cover"
            style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.25 }] }]}
          />
        ) : null}
        {nextUri ? (
          <Animated.Image
            key={`next-${nextUri}`}
            source={{ uri: nextUri }}
            fadeDuration={0}
            onLoad={() => handleNextLoad(nextUri)}
            blurRadius={Platform.OS === 'ios' ? 50 : 25}
            resizeMode="cover"
            style={[StyleSheet.absoluteFill, { opacity: fadeAnim, transform: [{ scale: 1.25 }] }]}
          />
        ) : null}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: overlayOpacity }]}>
        <LinearGradient
          pointerEvents="none"
          colors={
            dark
              ? ['rgba(10,14,22,0.34)', 'rgba(10,14,22,0.50)', 'rgba(10,14,22,0.72)']
              : ['rgba(255,255,255,0.44)', 'rgba(255,255,255,0.58)', 'rgba(255,255,255,0.74)']
          }
          locations={[0, 0.5, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
});

export const MediaWidget = React.memo(function MediaWidget({ w, h, media, hasTrack, togglePlay, onCmd, st, C, ACCENT, shape, isLight, hapticsEnabled = true }) {
  const { iw, ih, narrow, tall } = dims(w, h);
  const column = narrow || (tall && w < 420);
  const art = column ? Math.max(0, Math.min(iw, ih - (tall ? 124 : 80))) : Math.min(ih, iw * 0.34, 88);
  const radius = Math.min(shape.card === 0 ? 0 : 12, Math.max(8, shape.card));
  const btn = w < 120 ? 26 : narrow ? 32 : 38;
  const pct = media && media.duration > 0 && media.position != null ? clamp((media.position / media.duration) * 100, 0, 100) : 0;
  const L = lay(w, h);
  const glassOn = Boolean(C.isLiquidGlass);
  const dark = isDarkTheme(C, isLight);

  const ambientBg = glassOn ? <CrossfadeArtGlow uri={media.artwork} dark={dark} /> : null;

  const artBox = (size) => {
    const inner = media.artwork ? (
      <Image source={{ uri: media.artwork }} style={{ width: size, height: size, borderRadius: radius, backgroundColor: C.key }} />
    ) : (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center' }}>
        <Ionicons name="musical-notes" size={Math.round(size * 0.42)} color={C.dim} />
      </View>
    );
    if (!glassOn) return inner;
    const glintInset = Math.max(4, Math.round(size * 0.16));
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: 1.25,
          borderTopColor: dark ? 'rgba(255,255,255,0.54)' : 'rgba(255,255,255,0.98)',
          borderLeftColor: dark ? 'rgba(255,255,255,0.36)' : 'rgba(255,255,255,0.86)',
          borderRightColor: dark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.14)',
          borderBottomColor: dark ? 'rgba(255,255,255,0.32)' : 'rgba(15,23,42,0.20)',
          shadowColor: '#000000',
          shadowOpacity: dark ? 0.45 : 0.14,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 5,
        }}
      >
        {inner}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: Math.max(0, radius - 1),
              borderWidth: 1,
              borderColor: dark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.52)',
            },
          ]}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0)', dark ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.96)', 'rgba(255,255,255,0)']}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: 'absolute', top: 0, left: glintInset, right: glintInset, height: 1.25 }}
        />
      </View>
    );
  };

  const progressBar = (marginTop = 10) => {
    const fillW = `${pct > 0 ? Math.max(3, pct) : 0}%`;
    if (glassOn) {
      const fillColors = dark
        ? ['rgba(255,255,255,0.50)', 'rgba(255,255,255,0.82)', 'rgba(255,255,255,0.96)']
        : ['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.98)'];
      return (
        <View style={{ width: '100%', height: 16, justifyContent: 'center', marginTop, overflow: 'visible' }}>
          <View
            style={{
              height: 6,
              borderRadius: 999,
              backgroundColor: dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)',
              borderWidth: 1,
              borderColor: dark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.14)',
              overflow: 'hidden',
              width: '100%',
            }}
          >
            {pct > 0 ? (
              <View
                style={{
                  width: fillW,
                  height: '100%',
                  borderRadius: 999,
                  overflow: 'hidden',
                  shadowColor: '#FFFFFF',
                  shadowOpacity: dark ? 0.65 : 0.35,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 0 },
                }}
              >
                <LinearGradient
                  colors={fillColors}
                  locations={dark ? [0, 0.55, 1] : [0, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </View>
            ) : null}
          </View>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: `${clamp(pct, 0, 100)}%`,
              marginLeft: -8,
              width: 16,
              height: 16,
            }}
          >
            <LiquidGlassDroplet size={16} isDark={dark} />
          </View>
        </View>
      );
    }
    return (
      <View style={{ height: 6, borderRadius: 999, backgroundColor: C.track, overflow: 'hidden', width: '100%', marginTop }}>
        {pct > 0 ? <View style={{ width: `${Math.max(3, pct)}%`, height: '100%', borderRadius: 999, backgroundColor: ACCENT }} /> : null}
      </View>
    );
  };

  if (L.compact) {
    const root = { width: '100%', height: '100%' };
    if (L.tier === 'micro') {
      const size = Math.max(24, L.u - 10);
      return (
        <View style={{ flex: 1 }}>
          {ambientBg}
          <Pressable style={[root, { alignItems: 'center', justifyContent: 'center' }]} onPress={togglePlay}>
            {media.artwork ? artBox(size) : <Ionicons name={media.isPlaying ? 'pause-circle' : 'play-circle'} size={Math.round(L.u * 0.62)} color={ACCENT} />}
            {media.artwork ? (
              glassOn ? (
                <View style={{ position: 'absolute', right: 4, bottom: 4 }}>
                  <GlassIconWell size={22} radius={11} color={ACCENT} fallbackBg={ACCENT} isLiquidGlass>
                    <Ionicons name={media.isPlaying ? 'pause' : 'play'} size={11} color={dark ? '#FFFFFF' : C.title} />
                  </GlassIconWell>
                </View>
              ) : (
                <View style={{ position: 'absolute', right: 6, bottom: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={media.isPlaying ? 'pause' : 'play'} size={11} color={C.onAccent} />
                </View>
              )
            ) : null}
          </Pressable>
        </View>
      );
    }
    if (L.tier === 'stripH') {
      const size = Math.max(28, h - 16);
      const pb = Math.max(26, Math.min(38, h - 20));
      return (
        <View style={{ flex: 1 }}>
          {ambientBg}
          <View style={[root, { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }]}>
            {artBox(size)}
            <View style={{ flex: 1, minWidth: 0, marginLeft: 12, marginRight: 8 }}>
              <Text style={[st.trackTitle, { color: C.title, fontSize: 14 }]} numberOfLines={1} ellipsizeMode="tail">{hasTrack ? media.title : 'Çalan bir şey yok'}</Text>
              {h >= 56 ? <Text style={[st.tinyText, { marginTop: 1 }]} numberOfLines={1} ellipsizeMode="tail">{hasTrack ? media.artist : 'PC’de medya başlatın'}</Text> : null}
            </View>
            <RoundIcon icon={media.isPlaying ? 'pause' : 'play'} size={pb} primary onPress={togglePlay} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
          </View>
        </View>
      );
    }
    const size = Math.max(28, Math.min(w - 16, h - 80));
    return (
      <View style={{ flex: 1 }}>
        {ambientBg}
        <View style={[root, { alignItems: 'center', justifyContent: 'space-around', paddingVertical: 8, paddingHorizontal: 6 }]}>
          {artBox(size)}
          <Text style={[st.tinyText, { alignSelf: 'stretch', textAlign: 'center' }]} numberOfLines={1} ellipsizeMode="tail">{hasTrack ? media.title : '—'}</Text>
          <RoundIcon icon={media.isPlaying ? 'pause' : 'play'} size={34} primary onPress={togglePlay} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
        </View>
      </View>
    );
  }
  const controls = (
    <View style={[st.rowC, { justifyContent: 'center', gap: column ? 8 : 12 }]}>
      <RoundIcon icon="play-skip-back" size={btn} ghost={!glassOn} color={C.title} onPress={() => onCmd('prev', 'Önceki')} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
      <RoundIcon icon={media.isPlaying ? 'pause' : 'play'} size={btn + 8} primary onPress={togglePlay} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
      <RoundIcon icon="play-skip-forward" size={btn} ghost={!glassOn} color={C.title} onPress={() => onCmd('next', 'Sonraki')} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
    </View>
  );
  if (column) {
    return (
      <View style={{ flex: 1 }}>
        {ambientBg}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between' }}>
          {art >= 28 && artBox(art)}
          <View style={{ width: '100%', minWidth: 0, marginTop: 6 }}>
            <Text style={[st.trackTitle, { color: C.title, fontSize: 14, textAlign: 'center' }]} numberOfLines={1}>
              {hasTrack ? media.title : 'Çalan bir şey yok'}
            </Text>
            {tall && (
              <Text style={[st.subText, { marginTop: 2, textAlign: 'center' }]} numberOfLines={1}>{hasTrack ? media.artist : 'PC’de bir medya başlatın'}</Text>
            )}
            {tall && progressBar(8)}
          </View>
          <View style={{ marginTop: 6 }}>{controls}</View>
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      {ambientBg}
      <View style={{ flex: 1, justifyContent: 'space-between' }}>
        <View style={st.rowC}>
          {art >= 28 && artBox(art)}
          <View style={{ flex: 1, minWidth: 0, marginLeft: art >= 28 ? 14 : 0 }}>
            <Text style={[st.trackTitle, { color: C.title, fontSize: 18 }]} numberOfLines={1}>
              {hasTrack ? media.title : 'Çalan bir şey yok'}
            </Text>
            <Text style={[st.subText, { marginTop: 3 }]} numberOfLines={1}>{hasTrack ? media.artist : 'PC’de bir medya başlatın'}</Text>
          </View>
        </View>
        {progressBar(12)}
        <View style={[st.rowC, { marginTop: 10, justifyContent: 'space-between' }]}>
          <Text style={[st.tinyText, { color: C.artist }]} numberOfLines={1}>{hasTrack ? (media.isPlaying ? 'Şimdi Çalıyor' : 'Duraklatıldı') : 'Hazır'}</Text>
          {controls}
          <View style={{ width: 64 }} />
        </View>
      </View>
    </View>
  );
});

const QUICK = [
  { id: 'tool_mute', icon: 'volume-mute-outline', label: 'Sessiz' },
  { id: 'vol_down5', icon: 'volume-low-outline', label: 'Ses −' },
  { id: 'vol_up5', icon: 'volume-high-outline', label: 'Ses +' },
  { id: 'lock', icon: 'lock-closed-outline', label: 'Kilitle' },
  { id: 'tool_shot', icon: 'camera-outline', label: 'Ekran' },
  { id: 'sleep', icon: 'moon-outline', label: 'Uyku' },
  { id: 'show_desktop', icon: 'desktop-outline', label: 'Masaüstü' },
  { id: 'monitor_off', icon: 'tv-outline', label: 'Monitör' },
  { id: 'alt_tab', icon: 'swap-horizontal-outline', label: 'Alt+Tab' },
  { id: 'task_view', icon: 'albums-outline', label: 'Görevler' },
  { id: 'bright_down', icon: 'sunny-outline', label: 'Parlaklık −' },
  { id: 'bright_up', icon: 'sunny', label: 'Parlaklık +' },
];

const POWER = [
  { id: 'lock', icon: 'lock-closed-outline', label: 'Kilitle' },
  { id: 'sleep', icon: 'moon-outline', label: 'Uyku', confirm: true },
  { id: 'monitor_off', icon: 'desktop-outline', label: 'Ekran' },
  { id: 'shutdown', icon: 'power', label: 'Kapat', confirm: true, danger: true },
  { id: 'restart', icon: 'refresh-outline', label: 'Yeniden', confirm: true, danger: true },
  { id: 'shutdown_30', icon: 'timer-outline', label: '30 dk', confirm: true, danger: true },
];

const YOUTUBE = [
  { id: 'yt_play', icon: 'play', label: 'Oynat' },
  { id: 'yt_seek_back', icon: 'play-back', label: '−10 sn' },
  { id: 'yt_seek_fwd', icon: 'play-forward', label: '+10 sn' },
  { id: 'yt_fullscreen', icon: 'expand-outline', label: 'Tam ekran' },
  { id: 'yt_subs', icon: 'chatbox-ellipses-outline', label: 'Altyazı' },
  { id: 'tool_mute', icon: 'volume-mute-outline', label: 'Sessiz' },
];

const fromCatalog = (ids, itemMap, renderIcon, C, RED) =>
  ids
    .map((id) => itemMap[id])
    .filter(Boolean)
    .map((it) => {
      const color = it.danger || it.color === '@red' ? RED : it.color || C.text;
      return { ...it, color, node: (size) => renderIcon(it, size, color) };
    });

export const CommandWidget = React.memo(function CommandWidget({ kind, w, h, wUnits, hUnits, onCmd, itemMap, renderIcon, favorites, recents, st, theme, C, RED }) {
  const { iw, ih } = dims(w, h);
  let title = null;
  let items = [];
  if (kind === 'quick') {
    title = 'HIZLI KONTROL';
    items = QUICK;
  } else if (kind === 'power') {
    items = POWER.map((x) => (x.danger ? { ...x, color: RED } : x));
  } else if (kind === 'youtube') {
    title = 'YOUTUBE';
    items = YOUTUBE;
  } else if (kind === 'apps') {
    items = fromCatalog(Object.keys(itemMap).filter((id) => /^(app_|web_)/.test(id)), itemMap, renderIcon, C, RED);
  } else if (kind === 'shortcuts') {
    title = 'FAVORİLER';
    items = fromCatalog(favorites, itemMap, renderIcon, C, RED);
  } else if (kind === 'recents') {
    title = 'SON KULLANILANLAR';
    items = fromCatalog(recents, itemMap, renderIcon, C, RED);
  }

  const showTitle = title && h > 145;
  const L = lay(w, h);
  if (L.compact && items.length) {
    const size = L.tier === 'micro' ? clamp(L.u - 14, 24, 48) : L.tier === 'stripH' ? clamp(h - 18, 24, 44) : clamp(w - 18, 24, 44);
    const count = L.tier === 'micro' ? 1 : L.tier === 'stripH' ? Math.max(1, Math.floor((w - 12) / (size + 8))) : Math.max(1, Math.floor((h - 12) / (size + 8)));
    return (
      <View style={{ width: '100%', height: '100%', overflow: 'hidden', flexDirection: L.tier === 'stripH' ? 'row' : 'column', alignItems: 'center', justifyContent: 'space-around', padding: 6 }}>
        {items.slice(0, count).map((it) => (
          <RoundIcon
            key={it.id}
            icon={it.icon}
            node={it.node ? it.node(Math.round(size * 0.46)) : null}
            size={size}
            color={it.color}
            onPress={() => onCmd(it.id, it.label, { confirm: it.confirm, danger: it.danger })}
            st={st}
            {...theme}
          />
        ))}
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      {showTitle && <Text style={[st.kicker, { color: C.sub, marginBottom: 4 }]} numberOfLines={1}>{title}</Text>}
      {items.length === 0 ? (
        <Empty
          icon={kind === 'recents' ? 'refresh-circle-outline' : 'star-outline'}
          text={kind === 'recents' ? 'Henüz komut kullanmadınız' : 'Düzenle > komut seç'}
          st={st}
          C={C}
        />
      ) : (
        <ButtonGrid
          items={items}
          iw={iw}
          ih={ih - (showTitle ? 20 : 0)}
          wUnits={wUnits}
          hUnits={hUnits}
          st={st}
          theme={theme}
          onPress={(it) => onCmd(it.id, it.label, { confirm: it.confirm, danger: it.danger })}
        />
      )}
    </View>
  );
});

export const VolumeWidget = React.memo(function VolumeWidget({ w, h, serverUrl, onCmd, st, C, ACCENT, shape, isLight, hapticsEnabled = true }) {
  const [vol, setVol] = useState(null);
  const hold = useRef(0);
  const sendTimer = useRef(null);

  useEffect(() => {
    let alive = true;
    let timer;
    let ctrl = null;
    let failCount = 0;

    const poll = async () => {
      if (!alive) return;
      if (Date.now() > hold.current) {
        ctrl = new AbortController();
        try {
          const { ok, data } = await fetchJson('/volume', { timeout: 1800, signal: ctrl.signal });
          if (alive && ok && data && typeof data.volume === 'number' && Date.now() > hold.current) {
            failCount = 0;
            setVol(data.volume);
          } else {
            failCount = Math.min(5, failCount + 1);
          }
        } catch (e) {
          failCount = Math.min(5, failCount + 1);
        } finally {
          ctrl = null;
        }
      }
      if (alive) {
        const delay = failCount >= 2 ? 3500 : 1600;
        timer = setTimeout(poll, delay);
      }
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(sendTimer.current);
      if (ctrl) ctrl.abort();
    };
  }, [serverUrl]);

  const set = useCallback((v) => {
    const next = Math.max(0, Math.min(100, Math.round(v)));
    hold.current = Date.now() + 1500;
    setVol(next);
    clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => {
      fetchJson(`/control?action=vol_set&val=${next}`, { timeout: 2000 }).catch(() => {});
    }, 60);
  }, []);

  const step = useCallback(
    (d) => (vol === null ? onCmd(d > 0 ? 'vol_up5' : 'vol_down5', 'Ses') : set(vol + d)),
    [vol, onCmd, set]
  );

  const { narrow, tall } = dims(w, h);
  const btn = w < 120 ? 24 : narrow ? 32 : 40;
  const barCount = w < 120 ? 6 : narrow ? 10 : 18;
  const L = lay(w, h);
  if (L.tier === 'micro') {
    return (
      <Compact L={L} icon="volume-high-outline" value={vol === null ? '—' : vol} miniIcon onPress={() => onCmd('tool_mute', 'Sessiz')} {...{ st, C, ACCENT }} />
    );
  }
  if (L.tier === 'stripH') {
    const b = Math.max(26, Math.min(38, h - 20));
    return (
      <View style={{ width: '100%', height: '100%', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 }}>
        <RoundIcon icon="remove" size={b} onPress={() => step(-5)} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
        <Text style={[st.bigNum, { fontSize: clamp(h * 0.4, 16, 30), color: C.title, flex: 1, marginHorizontal: 8, textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{vol === null ? '—' : vol}</Text>
        <RoundIcon icon="add" size={b} primary onPress={() => step(5)} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
      </View>
    );
  }
  if (L.tier === 'stripV') {
    const b = Math.max(26, Math.min(36, w - 20));
    return (
      <View style={{ width: '100%', height: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 8, paddingHorizontal: 4 }}>
        <RoundIcon icon="add" size={b} primary onPress={() => step(5)} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
        <Text style={[st.bigNum, { fontSize: clamp(w * 0.3, 14, 26), color: C.title, alignSelf: 'stretch', textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{vol === null ? '—' : vol}</Text>
        <RoundIcon icon="remove" size={b} onPress={() => step(-5)} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Title text="SES" st={st} color={C.artist} />
      <View style={[st.rowC, { justifyContent: 'space-between' }]}>
        <RoundIcon icon="remove" size={btn} onPress={() => step(-5)} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
        <Text style={[st.bigNum, { fontSize: Math.max(16, Math.min(tall ? 56 : 34, w * 0.2)), color: C.title, marginHorizontal: 6 }]} numberOfLines={1} adjustsFontSizeToFit>{vol === null ? '—' : vol}</Text>
        <RoundIcon icon="add" size={btn} primary onPress={() => step(5)} {...{ st, C, ACCENT, shape, isLight, hapticsEnabled }} />
      </View>
      <View style={{ flexDirection: 'row', height: tall ? 46 : 12, alignItems: 'center' }}>
        {Array.from({ length: barCount }).map((_, i) => {
          const v = ((i + 1) * 100) / barCount;
          const active = vol !== null && v <= vol;
          const barH = tall ? `${35 + (65 * (i + 1)) / barCount}%` : 8;
          return (
            <Pressable key={i} style={{ flex: 1, height: '100%', justifyContent: 'center', paddingHorizontal: 1.5 }} onPress={() => set(v)}>
              {C.isLiquidGlass && active ? (
                <LinearGradient
                  colors={['rgba(255,255,255,0.75)', ACCENT, withAlpha(ACCENT, 0.78)]}
                  locations={[0, 0.45, 1]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={{
                    height: barH,
                    borderRadius: 999,
                    shadowColor: ACCENT,
                    shadowOpacity: 0.55,
                    shadowRadius: 5,
                    shadowOffset: { width: 0, height: 0 },
                  }}
                />
              ) : (
                <View
                  style={{
                    height: barH,
                    borderRadius: 999,
                    backgroundColor: active ? ACCENT : C.track,
                    borderWidth: C.isLiquidGlass ? StyleSheet.hairlineWidth : 0,
                    borderColor: C.isLiquidGlass ? 'rgba(255,255,255,0.16)' : 'transparent',
                  }}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});


export const ShortcutWidget = React.memo(function ShortcutWidget({
  w,
  h,
  cfg,
  onCmd,
  itemMap,
  renderIcon,
  st,
  C,
  ACCENT,
  RED,
  shape,
  isLight,
  cardHandlesGlassPress = false,
  hapticsEnabled = true,
}) {
  const [macros, setMacros] = useState(() => getCachedMacros());
  const [macroStatus, setMacroStatus] = useState(() => getCachedMacroStatus());

  useEffect(() => subscribeMacros(setMacros), []);
  useEffect(() => subscribeMacroStatus(setMacroStatus), []);

  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C && C.isLiquidGlass && !hasBitmapTexture);
  const dark = isDarkTheme(C, isLight);
  const localGlassPress = Boolean(glassOn && !cardHandlesGlassPress);
  const glassPress = useGlassPress({
    enabled: localGlassPress,
    scaleX: 0.97,
    scaleY: 0.96,
    peakLight: 0.55,
    haptic: 'soft',
    hapticsEnabled,
    hapticOnPressOnly: true,
  });

  const isLauncher = cfg && cfg.type === 'open_target';
  const isMacro = cfg && cfg.type === 'macro';
  const target = isLauncher ? (cfg.target || '').trim() : '';
  const macroId = isMacro ? (cfg.macroId || '').trim() : '';
  const macroObj = isMacro && macroId ? macros.find((m) => m.id === macroId) : null;
  const isInfiniteMacro = Boolean(
    macroObj &&
      (macroObj.repeatInfinite ||
        (Array.isArray(macroObj.nodes) && macroObj.nodes.some((n) => n.type === 'loop' && Boolean(n.params && n.params.infinite))))
  );
  const toggleMode = isMacro && isInfiniteMacro && Boolean(cfg && cfg.toggleMode);
  const continuousRepeat = toggleMode && Boolean(cfg && cfg.continuousRepeat);
  const isRunningActive = toggleMode && Boolean(macroId) && Boolean(macroStatus.running && macroStatus.activeMacroId === macroId);
  const item = !isLauncher && !isMacro && cfg && cfg.cmd ? itemMap[cfg.cmd] : null;

  if (isLauncher && !target) {
    return <Empty icon="open-outline" text="Düzenle > hedef gir" st={st} C={C} />;
  }
  if (isMacro && !macroId) {
    return <Empty icon="git-network-outline" text="Düzenle > makro seç" st={st} C={C} />;
  }
  if (!isLauncher && !isMacro && !item) {
    return <Empty icon="rocket-outline" text="Düzenle > komut seç" st={st} C={C} />;
  }

  const activeColor = '#22c55e';
  const color = isRunningActive
    ? activeColor
    : isMacro
      ? (macroObj && macroObj.color) || ACCENT
      : !isLauncher && item.danger
        ? RED
        : ACCENT;
  const wellIconColor = glassOn && dark ? mixGlassIconColor(color, 0.25) : color;
  const stopIconColor = glassOn && dark ? mixGlassIconColor('#ef4444', 0.25) : '#ef4444';
  const label = isLauncher
    ? (cfg.label || '').trim() || target
    : isMacro
      ? (cfg.label || '').trim() || (macroObj && macroObj.name) || 'Makro'
      : (cfg.label || '').trim() || item.label;
  const L = lay(w, h);
  const t = L.tier;
  const micro = t === 'micro';
  const rowTier = t === 'stripH';
  const effectiveCustomIcon = (cfg && cfg.customIcon) || (isMacro && macroObj && macroObj.customIcon) || '';
  let box;
  if (micro) box = Math.min(L.u - 12, 46);
  else if (t === 'stripH') box = Math.min(h - 16, 46);
  else if (t === 'stripV') box = Math.min(w - 14, 46);
  else if (t === 'wide') box = Math.min(h - 36, 56);
  else if (t === 'tall') box = 54;
  else if (t === 'large') box = 64;
  else box = 50;
  box = Math.max(26, Math.round(box));
  const boxRadius = shape.card === 0 ? 0 : Math.min(16, Math.round(box * 0.3));
  const iconSize = Math.round(box * 0.5);
  const dot = micro ? 8 : 7;
  const showText = !micro;
  const labelSize = t === 'large' ? 19 : t === 'wide' ? 16 : t === 'tall' ? 15.5 : t === 'stripV' ? 11.5 : t === 'stripH' ? 14 : 15;
  const tintBg = isRunningActive ? 'rgba(239,68,68,0.20)' : `${color}24`;
  const statusText = isRunningActive ? (w >= 160 && t !== 'stripV' ? 'Açık • Durdur' : 'Açık') : toggleMode ? 'Kapalı' : '';
  const subLabel = statusText || (isMacro ? 'Makro' : '');
  const showSub = Boolean(subLabel) && !micro && t !== 'stripV' && (t !== 'stripH' || h >= 58);
  const statusNode = showSub ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: rowTier ? 'flex-start' : 'center', marginTop: 3, maxWidth: '100%' }}>
      <Ionicons
        name={isRunningActive ? 'radio-button-on' : isMacro ? 'flash' : 'ellipse-outline'}
        size={11}
        color={isRunningActive ? activeColor : C.dim}
      />
      <Text
        style={[
          st.tinyText,
          {
            color: isRunningActive ? activeColor : C.artist,
            fontSize: 11.5,
            fontWeight: isRunningActive ? '700' : '500',
            marginLeft: 4,
            textAlign: rowTier ? 'left' : 'center',
          },
        ]}
        numberOfLines={1}
      >
        {subLabel}
      </Text>
    </View>
  ) : null;
  const cornerDot = isRunningActive && !showSub ? (
    <View
      style={{
        position: 'absolute',
        top: micro ? 4 : 5,
        right: micro ? 4 : 5,
        width: dot,
        height: dot,
        borderRadius: dot / 2,
        backgroundColor: activeColor,
        shadowColor: activeColor,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.95,
        shadowRadius: 4,
        elevation: 3,
      }}
    />
  ) : null;
  const iconBox = (
    <GlassIconWell
      size={box}
      radius={boxRadius}
      color={color}
      fallbackBg={tintBg}
      isLiquidGlass={glassOn}
    >
      {isRunningActive ? (
        <Ionicons name="stop" size={iconSize} color={stopIconColor} />
      ) : effectiveCustomIcon ? (
        <Image source={{ uri: effectiveCustomIcon }} style={{ width: box, height: box, borderRadius: boxRadius }} resizeMode="cover" />
      ) : isLauncher ? (
        <Ionicons name={cfg.icon || 'open-outline'} size={iconSize} color={wellIconColor} />
      ) : isMacro ? (
        <Ionicons name={cfg.icon || (macroObj && macroObj.icon) || 'git-network-outline'} size={iconSize} color={wellIconColor} />
      ) : cfg.icon ? (
        <Ionicons name={cfg.icon} size={iconSize} color={wellIconColor} />
      ) : (
        renderIcon(item, iconSize, wellIconColor)
      )}
    </GlassIconWell>
  );
  const labelNode = showText ? (
    <Text
      style={[
        st.subText,
        {
          fontSize: labelSize,
          color: isRunningActive ? activeColor : C.title,
          textAlign: rowTier ? 'left' : 'center',
          fontWeight: '700',
          letterSpacing: -0.2,
          marginTop: rowTier ? 0 : t === 'stripV' ? 6 : 10,
          alignSelf: 'stretch',
        },
      ]}
      numberOfLines={t === 'large' || t === 'tall' ? 2 : 1}
      ellipsizeMode="tail"
      adjustsFontSizeToFit
      minimumFontScale={0.75}
    >
      {label}
    </Text>
  ) : null;
  const handleShortcutPress = () => {
    if (localGlassPress) glassPress.triggerPressHaptic();
    if (isLauncher) {
      onCmd('open_target', label, { action: 'open_target', target });
    } else if (isMacro && toggleMode) {
      toggleMacro(macroId, { forceRepeat: continuousRepeat, repeatLoopContinuous: continuousRepeat });
    } else if (isMacro) {
      onCmd('run_macro', label, { action: 'run_macro', macroId });
    } else {
      onCmd(item.id, label, { confirm: item.confirm, danger: item.danger });
    }
  };
  const baseBodyStyle = [
    {
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      flexDirection: rowTier ? 'row' : 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: micro ? 4 : t === 'stripV' ? 4 : 0,
    },
    isRunningActive && {
      backgroundColor: 'rgba(239,68,68,0.08)',
      borderRadius: Math.min(shape.card || 14, 16),
      borderWidth: 1,
      borderColor: 'rgba(239,68,68,0.45)',
      padding: micro ? 4 : 8,
    },
  ];
  const innerNodes = (
    <>
      {iconBox}
      {rowTier ? (
        <View style={{ flex: 1, minWidth: 0, marginLeft: 12, justifyContent: 'center', alignItems: 'flex-start' }}>
          {labelNode}
          {statusNode}
        </View>
      ) : t === 'stripV' || micro ? (
        <>{labelNode}</>
      ) : (
        <View style={{ width: '100%', minWidth: 0, alignItems: 'center' }}>
          {labelNode}
          {statusNode}
        </View>
      )}
      {cornerDot}
    </>
  );
  if (glassOn) {
    if (cardHandlesGlassPress) {
      return (
        <Pressable style={baseBodyStyle} onPress={handleShortcutPress}>
          {innerNodes}
        </Pressable>
      );
    }
    const glassRadius = Math.min(shape.card || 14, 16);
    return (
      <Animated.View style={[{ width: '100%', height: '100%', borderRadius: glassRadius, overflow: 'hidden' }, glassPress.animatedStyle]}>
        <Pressable style={baseBodyStyle} {...glassPress.handlers} onPress={handleShortcutPress}>
          {innerNodes}
        </Pressable>
        <GlassPressLight
          {...glassPress.lightProps}
          radius={glassRadius}
          diameter={Math.round(Math.max(100, Math.min(200, Math.max(w, h) * 0.75)))}
          isDark={dark}
        />
      </Animated.View>
    );
  }
  return (
    <Pressable
      style={({ pressed }) => [
        ...baseBodyStyle,
        {
          opacity: pressed ? 0.7 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
      onPress={handleShortcutPress}
    >
      {innerNodes}
    </Pressable>
  );
});

export const ClipboardWidget = React.memo(function ClipboardWidget({
  w,
  h,
  wUnits,
  hUnits,
  onCmd,
  itemMap,
  renderIcon,
  st,
  C,
  ACCENT,
  shape,
  isLight,
  cardHandlesGlassPress = false,
  hapticsEnabled = true,
}) {
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C && C.isLiquidGlass && !hasBitmapTexture);
  const dark = isDarkTheme(C, isLight);
  const localGlassPress = Boolean(glassOn && !cardHandlesGlassPress);
  const glassPress = useGlassPress({
    enabled: localGlassPress,
    scaleX: 0.97,
    scaleY: 0.96,
    peakLight: 0.55,
    haptic: 'soft',
    hapticsEnabled,
    hapticOnPressOnly: true,
  });

  const tiny = (typeof wUnits === 'number' && typeof hUnits === 'number' && wUnits <= 0.5 && hUnits <= 0.5) || (w < 105 && h < 105);
  const L = lay(w, h);
  const rowTier = L.tier === 'stripH';
  const box = tiny ? 28 : L.tier === 'large' ? 58 : L.tier === 'wide' ? 52 : 48;
  const boxRadius = shape.card === 0 ? 0 : Math.min(15, Math.round(box * 0.3));
  const iconSize = Math.round(box * 0.5);
  const clipItem = (itemMap && itemMap.clipboard_sync) || { id: 'clipboard_sync', icon: 'clipboard-outline' };
  const wellIconColor = glassOn && dark ? mixGlassIconColor(ACCENT, 0.25) : ACCENT;

  const handleClipPress = () => {
    if (localGlassPress) glassPress.triggerPressHaptic();
    onCmd('clipboard_sync', 'Pano Senkron');
  };

  const bodyStyle = {
    flex: 1,
    flexDirection: rowTier ? 'row' : 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tiny ? 0 : rowTier ? 12 : 9,
    padding: tiny ? 4 : 6,
  };

  const innerNodes = (
    <>
      <GlassIconWell
        size={box}
        radius={boxRadius}
        color={ACCENT}
        fallbackBg={C.accentSoft || `${ACCENT}22`}
        isLiquidGlass={glassOn}
      >
        {renderIcon(clipItem, iconSize, wellIconColor)}
      </GlassIconWell>
      {!tiny && (
        <Text
          style={[
            st.subText,
            {
              color: C.title,
              fontSize: L.tier === 'large' ? 16 : 13.5,
              fontWeight: '700',
              textAlign: rowTier ? 'left' : 'center',
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          Pano Senkron
        </Text>
      )}
    </>
  );

  if (glassOn) {
    if (cardHandlesGlassPress) {
      return (
        <Pressable onPress={handleClipPress} style={bodyStyle}>
          {innerNodes}
        </Pressable>
      );
    }
    const glassRadius = Math.min(shape.card || 14, 16);
    return (
      <Animated.View style={[{ flex: 1, borderRadius: glassRadius, overflow: 'hidden' }, glassPress.animatedStyle]}>
        <Pressable onPress={handleClipPress} {...glassPress.handlers} style={bodyStyle}>
          {innerNodes}
        </Pressable>
        <GlassPressLight
          {...glassPress.lightProps}
          radius={glassRadius}
          diameter={Math.round(Math.max(100, Math.min(200, Math.max(w, h) * 0.75)))}
          isDark={dark}
        />
      </Animated.View>
    );
  }

  return (
    <Pressable
      onPress={handleClipPress}
      style={({ pressed }) => ({
        ...bodyStyle,
        opacity: pressed ? 0.72 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      {innerNodes}
    </Pressable>
  );
});

const AMBER_WARN = '#F59E0B';

function fmtBatteryRemaining(remainingMinutes, remainingSeconds) {
  let mins = null;
  if (typeof remainingMinutes === 'number' && Number.isFinite(remainingMinutes) && remainingMinutes > 0) {
    mins = Math.round(remainingMinutes);
  } else if (typeof remainingSeconds === 'number' && Number.isFinite(remainingSeconds) && remainingSeconds > 0) {
    mins = Math.round(remainingSeconds / 60);
  }
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return m > 0 ? `${h} sa ${m} dk` : `${h} sa`;
  return `${m} dk`;
}

function resolveLowThreshold(pref) {
  if (!pref || typeof pref !== 'object') return 20;
  const hasVal = pref.lowThreshold !== null && pref.lowThreshold !== undefined && pref.lowThreshold !== '';
  const n = hasVal ? Number(pref.lowThreshold) : NaN;
  return Number.isFinite(n) ? clamp(Math.round(n), 1, 99) : 20;
}

function resolveBatteryAccent(level, status, C, ACCENT, RED, lowThreshold = 20) {
  const green = (C && C.green) || '#30D158';
  const red = RED || '#FF453A';
  const hasLevel = typeof level === 'number' && Number.isFinite(level);
  if (status === 'no_battery' || status === 'unavailable' || !hasLevel) {
    if (status === 'ac') return ACCENT;
    if (status === 'charging' || status === 'full') return green;
    return (C && C.sub) || '#9BA3B4';
  }
  if (level < lowThreshold) return red;
  if (status === 'charging' || status === 'full') return green;
  if (status === 'ac') return ACCENT;
  if (level <= Math.min(99, lowThreshold + 15)) return AMBER_WARN;
  return green;
}

function describePcBattery(pc, showRemainingTime, C, ACCENT, RED, lowThreshold = 20) {
  const safePc = pc && typeof pc === 'object' ? pc : null;
  const status = safePc && typeof safePc.status === 'string' ? safePc.status : 'unavailable';
  const level =
    safePc && typeof safePc.level === 'number' && Number.isFinite(safePc.level)
      ? clamp(Math.round(safePc.level), 0, 100)
      : null;
  const hasBattery = Boolean(safePc && safePc.hasBattery);
  const isLow = level !== null && level < lowThreshold;
  const color = resolveBatteryAccent(level, status, C, ACCENT, RED, lowThreshold);
  const rem = showRemainingTime && safePc ? fmtBatteryRemaining(safePc.remainingMinutes, safePc.remainingSeconds) : null;

  if (status === 'charging') {
    return {
      status,
      level,
      isLow,
      valueText: level !== null ? `${level}%` : '—',
      shortValue: level !== null ? `${level}%` : '—',
      subText: '',
      shortSub: '',
      charging: true,
      passive: level === null,
      color,
      iconKind: hasBattery ? 'pc_laptop' : 'pc_desktop',
      batterySaver: Boolean(safePc && safePc.batterySaver),
    };
  }
  if (status === 'full') {
    return {
      status,
      level,
      isLow,
      valueText: level !== null ? `${level}%` : 'Dolu',
      shortValue: level !== null ? `${level}%` : 'Dolu',
      subText: 'Tam dolu',
      shortSub: 'Dolu',
      charging: false,
      passive: level === null,
      color,
      iconKind: 'pc_laptop',
      batterySaver: Boolean(safePc && safePc.batterySaver),
    };
  }
  if (status === 'ac') {
    return {
      status,
      level,
      isLow,
      valueText: level !== null ? `${level}%` : 'Prizde',
      shortValue: level !== null ? `${level}%` : 'Prizde',
      subText: 'Prizde',
      shortSub: 'Prizde',
      charging: false,
      passive: level === null,
      color,
      iconKind: hasBattery ? 'pc_laptop' : 'pc_desktop',
      batterySaver: Boolean(safePc && safePc.batterySaver),
    };
  }
  if (status === 'discharging') {
    return {
      status,
      level,
      isLow,
      valueText: level !== null ? `${level}%` : '—',
      shortValue: level !== null ? `${level}%` : '—',
      subText: rem ? rem : safePc && safePc.batterySaver ? 'Tasarruf' : 'Pilde',
      shortSub: rem || 'Pilde',
      charging: false,
      passive: level === null,
      color,
      iconKind: 'pc_laptop',
      batterySaver: Boolean(safePc && safePc.batterySaver),
    };
  }
  if (status === 'no_battery') {
    const isAc = Boolean(safePc && safePc.acConnected === true);
    return {
      status: isAc ? 'ac' : 'no_battery',
      level: null,
      isLow: false,
      valueText: isAc ? 'Prizde' : 'Pil yok',
      shortValue: isAc ? 'Prizde' : 'Pil yok',
      subText: isAc ? 'Prizde' : 'Pil yok',
      shortSub: isAc ? 'Prizde' : 'Pil yok',
      charging: false,
      passive: true,
      color,
      iconKind: 'pc_desktop',
      batterySaver: false,
    };
  }
  return {
    status: 'unavailable',
    level: null,
    isLow: false,
    valueText: '—',
    shortValue: '—',
    subText: 'Veri yok',
    shortSub: '—',
    charging: false,
    passive: true,
    color: (C && C.dim) || '#535B6E',
    iconKind: 'pc_desktop',
    batterySaver: false,
  };
}

export const BatteryDeviceGlyph = React.memo(function BatteryDeviceGlyph({ category, transport, size = 16, color }) {
  if (category === 'mouse') {
    return <MaterialCommunityIcons name="mouse" size={size} color={color} />;
  }
  if (category === 'keyboard') {
    return <MaterialCommunityIcons name="keyboard-outline" size={size} color={color} />;
  }
  if (category === 'usb') {
    return <MaterialCommunityIcons name="usb" size={size} color={color} />;
  }
  if (category === 'dongle') {
    return <MaterialCommunityIcons name="usb-flash-drive-outline" size={size} color={color} />;
  }
  let name = null;
  if (category === 'pc_laptop') name = 'laptop-outline';
  else if (category === 'pc_desktop' || category === 'pc') name = 'desktop-outline';
  else if (category === 'phone') name = 'phone-portrait-outline';
  else if (category === 'audio') name = 'headset-outline';
  else if (category === 'controller') name = 'game-controller-outline';
  else if (category === 'bluetooth') name = 'bluetooth-outline';

  if (name) {
    return <Ionicons name={name} size={size} color={color} />;
  }
  if (transport === 'usb') {
    return <MaterialCommunityIcons name="usb" size={size} color={color} />;
  }
  if (transport === 'dongle') {
    return <MaterialCommunityIcons name="usb-flash-drive-outline" size={size} color={color} />;
  }
  if (transport === 'bluetooth') {
    return <Ionicons name="bluetooth-outline" size={size} color={color} />;
  }
  return <Ionicons name="hardware-chip-outline" size={size} color={color} />;
});

const BatteryRing = React.memo(function BatteryRing({
  size = 44,
  strokeWidth = 3.5,
  level = null,
  color,
  trackColor,
  charging = false,
  passive = false,
  children,
}) {
  const r = Math.max(4, (size - strokeWidth) / 2);
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const hasPct = typeof level === 'number' && Number.isFinite(level) && !passive;
  const clamped = hasPct ? clamp(level, 0, 100) : 0;
  const dashOffset = circ * (1 - clamped / 100);
  const badgeSize = Math.max(11, Math.round(size * 0.34));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          strokeDasharray={passive ? '3,3' : undefined}
          fill="none"
        />
        {hasPct && clamped > 0 ? (
          <Circle
            cx={cx}
            cy={cy}
            r={r}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={dashOffset}
            rotation={-90}
            originX={cx}
            originY={cy}
            fill="none"
          />
        ) : null}
      </Svg>
      {children}
      {charging ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: badgeSize,
            height: badgeSize,
            borderRadius: 999,
            backgroundColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="flash" size={Math.max(7, Math.round(badgeSize * 0.62))} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
});

const BatteryIconBadge = React.memo(function BatteryIconBadge({
  size = 28,
  category,
  transport,
  color,
  charging = false,
  passive = false,
  dark = true,
  C,
}) {
  const glyphColor = passive ? (C && C.sub) || '#9BA3B4' : color;
  const bg = passive
    ? dark
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(15,23,42,0.07)'
    : withAlpha(color, dark ? 0.16 : 0.12);
  const badgeSize = Math.max(11, Math.round(size * 0.38));

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.34),
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <BatteryDeviceGlyph category={category} transport={transport} size={Math.max(12, Math.round(size * 0.56))} color={glyphColor} />
      {charging ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: badgeSize,
            height: badgeSize,
            borderRadius: 999,
            backgroundColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="flash" size={Math.max(7, Math.round(badgeSize * 0.64))} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
});

const BatteryFillBar = React.memo(function BatteryFillBar({
  level = null,
  status = 'unavailable',
  color,
  trackColor,
  passive = false,
  height = 6,
  style,
}) {
  const hasPct = typeof level === 'number' && Number.isFinite(level) && !passive;
  const pct = hasPct ? clamp(level, 0, 100) : status === 'ac' || status === 'full' ? 100 : 0;
  const fillColor = hasPct ? color : withAlpha(color, 0.55);

  return (
    <View
      style={[
        {
          height,
          borderRadius: 999,
          backgroundColor: trackColor,
          overflow: 'hidden',
          width: '100%',
        },
        style,
      ]}
    >
      {pct > 0 ? (
        <View
          style={{
            height: '100%',
            width: `${pct}%`,
            borderRadius: 999,
            backgroundColor: fillColor,
          }}
        />
      ) : null}
    </View>
  );
});

const BatteryBentoTile = React.memo(function BatteryBentoTile({
  glassOn,
  dark,
  C,
  radius = 14,
  fill = false,
  accentTint = null,
  style,
  contentStyle,
  children,
}) {
  if (glassOn) {
    const baseBg = dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.50)';
    const borderAccent = accentTint ? withAlpha(accentTint, dark ? 0.28 : 0.22) : undefined;
    return (
      <View
        style={[
          {
            borderRadius: radius,
            backgroundColor: baseBg,
            overflow: 'hidden',
          },
          getLiquidGlassBorder(dark, borderAccent),
          fill && { flex: 1 },
          style,
          contentStyle,
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={
            accentTint
              ? [
                  withAlpha(accentTint, dark ? 0.14 : 0.10),
                  withAlpha(accentTint, dark ? 0.05 : 0.04),
                ]
              : dark
                ? ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0.015)']
                : ['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.28)']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
        {children}
      </View>
    );
  }
  return (
    <View
      style={[
        {
          borderRadius: radius,
          backgroundColor: C.subtle || C.key,
          borderWidth: 1,
          borderColor: accentTint ? withAlpha(accentTint, dark ? 0.30 : 0.24) : (C.hairline || C.line),
          overflow: 'hidden',
        },
        fill && { flex: 1 },
        style,
        contentStyle,
      ]}
    >
      {accentTint ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              backgroundColor: withAlpha(accentTint, dark ? 0.08 : 0.06),
            },
          ]}
        />
      ) : null}
      {children}
    </View>
  );
});

export const BatteryHub = React.memo(function BatteryHub({
  w,
  h,
  battery,
  localBattery,
  cfg,
  stats,
  preview = false,
  st,
  C,
  ACCENT,
  RED,
  shape,
  isLight,
}) {
  const [selfBattery, setSelfBattery] = useState(() => getCachedBattery());
  const [selfLocal, setSelfLocal] = useState({ supported: false, level: null, charging: false });

  const isControlledBattery = battery !== undefined;
  const isControlledLocal = localBattery !== undefined;

  useEffect(() => {
    if (isControlledBattery) return undefined;
    const unsub = subscribeBattery(setSelfBattery);
    if (!preview && !getCachedBattery()) {
      getBattery().then((snap) => {
        if (snap) setSelfBattery(snap);
      });
    }
    return unsub;
  }, [isControlledBattery, preview]);

  useEffect(() => {
    if (isControlledLocal) return undefined;
    return subscribeLocalPhoneBattery(setSelfLocal);
  }, [isControlledLocal]);

  const effectiveBattery = useMemo(() => {
    if (isControlledBattery && battery && typeof battery === 'object') return battery;
    if (selfBattery && typeof selfBattery === 'object') return selfBattery;
    if (stats && stats.battery && typeof stats.battery.percent === 'number') {
      const pct = clamp(Math.round(stats.battery.percent), 0, 100);
      const chg = Boolean(stats.battery.charging);
      return {
        ok: true,
        updatedAt: null,
        lastKnownAt: null,
        stale: false,
        pc: {
          hasBattery: true,
          level: pct,
          charging: chg,
          acConnected: chg ? true : null,
          powerSource: chg ? 'ac' : 'battery',
          status: chg ? 'charging' : 'discharging',
          remainingSeconds: null,
          remainingMinutes: null,
          batterySaver: false,
        },
        devices: [],
      };
    }
    return {
      ok: false,
      updatedAt: null,
      lastKnownAt: null,
      stale: false,
      pc: {
        hasBattery: false,
        level: null,
        charging: false,
        acConnected: null,
        powerSource: 'unknown',
        status: 'unavailable',
        remainingSeconds: null,
        remainingMinutes: null,
        batterySaver: false,
      },
      devices: [],
    };
  }, [isControlledBattery, battery, selfBattery, stats]);

  const effectiveLocal = isControlledLocal ? localBattery : selfLocal;

  const opts = cfg && typeof cfg === 'object' ? cfg : {};
  const showPhone = opts.showPhone !== false;
  const showUnavailable = opts.showUnavailable !== false;
  const showRemainingTime = opts.showRemainingTime !== false;
  const displayMode = ['both', 'percent', 'bar'].includes(opts.displayMode) ? opts.displayMode : 'both';
  const barStyle = ['line', 'ring'].includes(opts.barStyle) ? opts.barStyle : 'line';
  const isBarLine = displayMode === 'bar' && barStyle === 'line';
  const isBarRing = displayMode === 'bar' && barStyle === 'ring';
  const maxDevices =
    typeof opts.maxDevices === 'number' && Number.isFinite(opts.maxDevices)
      ? clamp(Math.round(opts.maxDevices), 1, 12)
      : 4;
  const devicePrefs = opts.devicePrefs && typeof opts.devicePrefs === 'object' ? opts.devicePrefs : {};

  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C && C.isLiquidGlass && !hasBitmapTexture);
  const dark = isDarkTheme(C, isLight);
  const trackColor = glassOn
    ? dark
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(15,23,42,0.12)'
    : C.track || 'rgba(255,255,255,0.12)';
  const tileRadius = shape && shape.card === 0 ? 0 : 14;

  const { visibleDevices, hasAnyDevice } = useMemo(() => {
    const getPref = (id) => (devicePrefs[id] && typeof devicePrefs[id] === 'object' ? devicePrefs[id] : null);
    const isHidden = (id) => Boolean(getPref(id) && getPref(id).hidden === true);
    const resolveName = (id, fallback) => {
      const pref = getPref(id);
      const alias = pref && typeof pref.alias === 'string' ? pref.alias.trim() : '';
      return alias || fallback;
    };

    const list = [];
    let anyDevice = false;

    const pcThreshold = resolveLowThreshold(getPref('pc'));
    const pcInfo = describePcBattery(effectiveBattery.pc, showRemainingTime, C, ACCENT, RED, pcThreshold);
    anyDevice = true;
    if (!isHidden('pc')) {
      list.push({
        id: 'pc',
        name: resolveName('pc', 'PC'),
        category: pcInfo.iconKind,
        transport: 'pc',
        status: pcInfo.status,
        level: pcInfo.level,
        isLow: pcInfo.isLow,
        charging: pcInfo.charging,
        passive: pcInfo.passive,
        valueText: pcInfo.valueText,
        shortValue: pcInfo.shortValue,
        subText: pcInfo.subText,
        shortSub: pcInfo.shortSub,
        color: pcInfo.color,
        batterySaver: pcInfo.batterySaver,
      });
    }

    if (showPhone && effectiveLocal && effectiveLocal.supported) {
      anyDevice = true;
      if (!isHidden('phone')) {
        const lvl =
          typeof effectiveLocal.level === 'number' && Number.isFinite(effectiveLocal.level)
            ? clamp(Math.round(effectiveLocal.level), 0, 100)
            : null;
        const stKey = effectiveLocal.charging
          ? 'charging'
          : effectiveLocal.status === 'full'
            ? 'full'
            : lvl !== null
              ? 'discharging'
              : 'unavailable';
        const phoneThreshold = resolveLowThreshold(getPref('phone'));
        const isLow = lvl !== null && lvl < phoneThreshold;
        const rawPhoneName = effectiveLocal.name || (Platform.OS === 'ios' ? 'iPhone' : 'Telefon');
        list.push({
          id: 'phone',
          name: resolveName('phone', rawPhoneName),
          category: 'phone',
          transport: 'local',
          status: stKey,
          level: lvl,
          isLow,
          charging: Boolean(effectiveLocal.charging),
          passive: lvl === null,
          valueText: lvl !== null ? `${lvl}%` : '—',
          shortValue: lvl !== null ? `${lvl}%` : '—',
          subText: effectiveLocal.charging ? '' : stKey === 'full' ? 'Dolu' : lvl !== null ? 'Pilde' : 'Veri yok',
          shortSub: effectiveLocal.charging ? '' : stKey === 'full' ? 'Dolu' : lvl !== null ? 'Pilde' : '',
          color: resolveBatteryAccent(lvl, stKey, C, ACCENT, RED, phoneThreshold),
          batterySaver: false,
        });
      }
    }

    const rawList = Array.isArray(effectiveBattery.devices) ? effectiveBattery.devices : [];
    const peripherals = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const d = rawList[i];
      if (!d || typeof d !== 'object') continue;
      const devId = typeof d.id === 'string' && d.id.trim() ? d.id.trim() : `dev_${i}`;
      const lvl =
        typeof d.level === 'number' && Number.isFinite(d.level) && d.status !== 'unavailable'
          ? clamp(Math.round(d.level), 0, 100)
          : null;
      if (lvl === null && !showUnavailable) continue;
      anyDevice = true;
      if (isHidden(devId)) continue;
      const isCharging = d.charging === true;
      const stKey = isCharging ? 'charging' : lvl !== null ? 'discharging' : 'unavailable';
      const transport = typeof d.transport === 'string' ? d.transport.toLowerCase() : 'other';
      const devThreshold = resolveLowThreshold(getPref(devId));
      const isLow = lvl !== null && lvl < devThreshold;
      peripherals.push({
        id: devId,
        name: resolveName(devId, d.name || 'Bağlı Cihaz'),
        category: d.category || 'peripheral',
        transport,
        status: stKey,
        level: lvl,
        isLow,
        charging: isCharging,
        passive: lvl === null && !isCharging,
        valueText: lvl !== null ? `${lvl}%` : '—',
        shortValue: lvl !== null ? `${lvl}%` : '—',
        subText: isCharging ? '' : lvl !== null ? '' : 'Veri yok',
        shortSub: '',
        color: resolveBatteryAccent(lvl, stKey, C, ACCENT, RED, devThreshold),
        batterySaver: false,
      });
    }

    return {
      visibleDevices: [...list, ...peripherals.slice(0, maxDevices)],
      hasAnyDevice: anyDevice,
    };
  }, [effectiveBattery.pc, effectiveBattery.devices, effectiveLocal, showPhone, showUnavailable, showRemainingTime, maxDevices, devicePrefs, C, ACCENT, RED]);

  const L = lay(w, h);
  const { iw, ih } = dims(w, h);

  const rootStyle = { width: '100%', height: '100%', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' };

  if (visibleDevices.length === 0) {
    return (
      <View
        style={[
          L.tier !== 'micro' ? rootStyle : { flex: 1, overflow: 'hidden' },
          { alignItems: 'center', justifyContent: 'center', gap: 5, padding: 6 },
        ]}
      >
        <Ionicons name="battery-dead-outline" size={L.tier === 'micro' ? 18 : 22} color={C.dim} />
        {L.tier !== 'micro' ? (
          <Text style={[st.tinyText, { fontSize: 11, color: C.artist, textAlign: 'center' }]} numberOfLines={2}>
            {hasAnyDevice ? 'Tüm cihazlar gizli' : 'Pil verisi yok'}
          </Text>
        ) : null}
      </View>
    );
  }

  const primary = visibleDevices[0];
  const secondary = visibleDevices.slice(1);

  const renderDeviceRow = (dev, optsRow = {}) => {
    const { compact = false, fillRow = false, featured = false, showSub = false } = optsRow;
    const padH = compact ? 8 : 10;
    const padV = compact ? 5 : 7;
    const radius = shape && shape.card === 0 ? 0 : compact ? 10 : 12;
    const tileTint = !dev.passive ? dev.color : null;
    const hasShortSub = Boolean(showSub && dev.shortSub && dev.shortSub !== '—');

    if (isBarLine) {
      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={radius}
          fill={fillRow}
          accentTint={tileTint}
          style={fillRow ? { flex: 1, minHeight: 0 } : { flexShrink: 0 }}
          contentStyle={{
            justifyContent: 'center',
            paddingHorizontal: padH,
            paddingVertical: padV,
            gap: compact ? 4 : 5,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <BatteryDeviceGlyph
              category={dev.category}
              transport={dev.transport}
              size={compact ? 12 : 14}
              color={dev.passive ? C.sub : dev.color}
            />
            <Text
              style={[
                st.barLabel,
                {
                  flex: 1,
                  minWidth: 0,
                  marginRight: 0,
                  fontSize: compact ? 11 : 12,
                  color: featured ? C.title : C.text,
                },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {dev.name}
            </Text>
            {dev.charging ? (
              <Ionicons name="flash" size={11} color={dev.color} style={{ flexShrink: 0 }} />
            ) : hasShortSub ? (
              <Text style={[st.tinyText, { fontSize: 9.5, color: C.artist, flexShrink: 0 }]} numberOfLines={1}>
                {dev.shortSub}
              </Text>
            ) : null}
          </View>
          <BatteryFillBar
            level={dev.level}
            status={dev.status}
            color={dev.color}
            trackColor={trackColor}
            passive={dev.passive}
            height={compact ? 5 : 6}
          />
        </BatteryBentoTile>
      );
    }

    if (isBarRing) {
      const ringSize = compact ? 24 : 28;
      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={radius}
          fill={fillRow}
          accentTint={tileTint}
          style={fillRow ? { flex: 1, minHeight: 0 } : { flexShrink: 0 }}
          contentStyle={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: padH,
            paddingVertical: padV,
            gap: 8,
          }}
        >
          <BatteryRing
            size={ringSize}
            strokeWidth={compact ? 2.6 : 3}
            level={dev.level}
            color={dev.color}
            trackColor={trackColor}
            charging={dev.charging}
            passive={dev.passive}
          >
            <BatteryDeviceGlyph
              category={dev.category}
              transport={dev.transport}
              size={compact ? 11 : 13}
              color={dev.passive ? C.sub : dev.color}
            />
          </BatteryRing>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={[
                st.barLabel,
                {
                  marginRight: 0,
                  fontSize: compact ? 11.5 : 12.5,
                  color: featured ? C.title : C.text,
                },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {dev.name}
            </Text>
            {hasShortSub ? (
              <Text style={[st.tinyText, { fontSize: 10, color: C.artist }]} numberOfLines={1}>
                {dev.shortSub}
              </Text>
            ) : null}
          </View>
        </BatteryBentoTile>
      );
    }

    if (displayMode === 'percent') {
      const iconSize = compact ? 22 : 26;
      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={radius}
          fill={fillRow}
          accentTint={tileTint}
          style={fillRow ? { flex: 1, minHeight: 0 } : { flexShrink: 0 }}
          contentStyle={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: padH,
            paddingVertical: padV,
            gap: 8,
          }}
        >
          <BatteryIconBadge
            size={iconSize}
            category={dev.category}
            transport={dev.transport}
            color={dev.color}
            charging={dev.charging}
            passive={dev.passive}
            dark={dark}
            C={C}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={[
                st.barLabel,
                {
                  marginRight: 0,
                  fontSize: compact ? 11.5 : 12.5,
                  color: featured ? C.title : C.text,
                },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {dev.name}
            </Text>
            {hasShortSub ? (
              <Text style={[st.tinyText, { fontSize: 10, color: C.artist }]} numberOfLines={1}>
                {dev.shortSub}
              </Text>
            ) : null}
          </View>
          <Text
            style={[
              st.num,
              {
                fontSize: compact ? 12.5 : 14,
                color: dev.passive ? C.artist : dev.color,
                flexShrink: 0,
              },
            ]}
            numberOfLines={1}
          >
            {dev.valueText}
          </Text>
        </BatteryBentoTile>
      );
    }

    const ringSize = compact ? 24 : 28;
    return (
      <BatteryBentoTile
        key={dev.id}
        glassOn={glassOn}
        dark={dark}
        C={C}
        radius={radius}
        fill={fillRow}
        accentTint={tileTint}
        style={fillRow ? { flex: 1, minHeight: 0 } : { flexShrink: 0 }}
        contentStyle={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: padH,
          paddingVertical: padV,
          gap: 8,
        }}
      >
        <BatteryRing
          size={ringSize}
          strokeWidth={compact ? 2.4 : 2.7}
          level={dev.level}
          color={dev.color}
          trackColor={trackColor}
          charging={dev.charging}
          passive={dev.passive}
        >
          <BatteryDeviceGlyph
            category={dev.category}
            transport={dev.transport}
            size={compact ? 11 : 13}
            color={dev.passive ? C.sub : dev.color}
          />
        </BatteryRing>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={[
              st.barLabel,
              {
                marginRight: 0,
                fontSize: compact ? 11.5 : 12.5,
                color: featured ? C.title : C.text,
              },
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {dev.name}
          </Text>
          {hasShortSub ? (
            <Text style={[st.tinyText, { fontSize: 10, color: C.artist }]} numberOfLines={1}>
              {dev.shortSub}
            </Text>
          ) : null}
        </View>
        <Text
          style={[
            st.num,
            {
              fontSize: compact ? 11.5 : 12.5,
              color: dev.passive ? C.artist : dev.color,
              flexShrink: 0,
            },
          ]}
          numberOfLines={1}
        >
          {dev.valueText}
        </Text>
      </BatteryBentoTile>
    );
  };

  const renderHeroCard = (dev, optsCard = {}) => {
    const { stacked = false, fillCard = false, cardH = 90 } = optsCard;
    const tileTint = !dev.passive ? dev.color : null;
    const hasSub = Boolean(dev.subText);
    const valColor = dev.passive ? C.sub : dev.isLow ? dev.color : C.title;

    if (isBarLine) {
      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={tileRadius}
          fill={fillCard}
          accentTint={tileTint}
          style={{ flex: 1, minWidth: 0, minHeight: 0 }}
          contentStyle={{
            justifyContent: 'center',
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 7,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <BatteryIconBadge
              size={stacked ? 28 : 32}
              category={dev.category}
              transport={dev.transport}
              color={dev.color}
              charging={dev.charging}
              passive={dev.passive}
              dark={dark}
              C={C}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[st.barLabel, { fontSize: 12.5, color: C.title, marginRight: 0 }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {dev.name}
              </Text>
              {hasSub ? (
                <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub }]} numberOfLines={1}>
                  {dev.subText}
                </Text>
              ) : null}
            </View>
          </View>
          <BatteryFillBar
            level={dev.level}
            status={dev.status}
            color={dev.color}
            trackColor={trackColor}
            passive={dev.passive}
            height={7}
          />
        </BatteryBentoTile>
      );
    }

    if (isBarRing) {
      const ringSize = clamp(Math.round(cardH * (stacked ? 0.44 : 0.52)), 34, 52);
      if (stacked) {
        return (
          <BatteryBentoTile
            key={dev.id}
            glassOn={glassOn}
            dark={dark}
            C={C}
            radius={tileRadius}
            fill={fillCard}
            accentTint={tileTint}
            style={{ flex: 1, minWidth: 0, minHeight: 0 }}
            contentStyle={{
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 11,
              paddingVertical: 9,
              gap: 6,
            }}
          >
            <BatteryRing
              size={ringSize}
              strokeWidth={3.6}
              level={dev.level}
              color={dev.color}
              trackColor={trackColor}
              charging={dev.charging}
              passive={dev.passive}
            >
              <BatteryDeviceGlyph
                category={dev.category}
                transport={dev.transport}
                size={Math.round(ringSize * 0.44)}
                color={dev.passive ? C.sub : dev.color}
              />
            </BatteryRing>
            <View style={{ alignItems: 'center', width: '100%', minWidth: 0 }}>
              <Text
                style={[st.barLabel, { fontSize: 12.5, color: C.title, marginRight: 0, textAlign: 'center' }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {dev.name}
              </Text>
              {hasSub ? (
                <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub, textAlign: 'center' }]} numberOfLines={1}>
                  {dev.subText}
                </Text>
              ) : null}
            </View>
          </BatteryBentoTile>
        );
      }

      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={tileRadius}
          fill={fillCard}
          accentTint={tileTint}
          style={{ flex: 1, minWidth: 0, minHeight: 0 }}
          contentStyle={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 11,
          }}
        >
          <BatteryRing
            size={ringSize}
            strokeWidth={3.8}
            level={dev.level}
            color={dev.color}
            trackColor={trackColor}
            charging={dev.charging}
            passive={dev.passive}
          >
            <BatteryDeviceGlyph
              category={dev.category}
              transport={dev.transport}
              size={Math.round(ringSize * 0.44)}
              color={dev.passive ? C.sub : dev.color}
            />
          </BatteryRing>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={[st.barLabel, { fontSize: 13, color: C.title, marginRight: 0 }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {dev.name}
            </Text>
            {hasSub ? (
              <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub, marginTop: 2 }]} numberOfLines={1}>
                {dev.subText}
              </Text>
            ) : null}
          </View>
        </BatteryBentoTile>
      );
    }

    if (displayMode === 'percent') {
      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={tileRadius}
          fill={fillCard}
          accentTint={tileTint}
          style={{ flex: 1, minWidth: 0, minHeight: 0 }}
          contentStyle={{
            justifyContent: 'center',
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: stacked ? 5 : 4,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <BatteryIconBadge
              size={stacked ? 28 : 32}
              category={dev.category}
              transport={dev.transport}
              color={dev.color}
              charging={dev.charging}
              passive={dev.passive}
              dark={dark}
              C={C}
            />
            <Text
              style={[
                st.bigNum,
                {
                  fontSize: clamp(cardH * 0.28, 18, 28),
                  color: valColor,
                  flexShrink: 1,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {dev.valueText}
            </Text>
          </View>
          <View style={{ minWidth: 0 }}>
            <Text
              style={[st.barLabel, { fontSize: 12.5, color: C.title, marginRight: 0 }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {dev.name}
            </Text>
            {hasSub ? (
              <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub }]} numberOfLines={1}>
                {dev.subText}
              </Text>
            ) : null}
          </View>
        </BatteryBentoTile>
      );
    }

    const ringSize = clamp(Math.round(cardH * (stacked ? 0.36 : 0.48)), 32, 46);

    if (stacked) {
      return (
        <BatteryBentoTile
          key={dev.id}
          glassOn={glassOn}
          dark={dark}
          C={C}
          radius={tileRadius}
          fill={fillCard}
          accentTint={tileTint}
          style={{ flex: 1, minWidth: 0, minHeight: 0 }}
          contentStyle={{
            justifyContent: 'center',
            paddingHorizontal: 11,
            paddingVertical: 9,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <BatteryRing
              size={ringSize}
              strokeWidth={3.2}
              level={dev.level}
              color={dev.color}
              trackColor={trackColor}
              charging={dev.charging}
              passive={dev.passive}
            >
              <BatteryDeviceGlyph
                category={dev.category}
                transport={dev.transport}
                size={Math.round(ringSize * 0.44)}
                color={dev.passive ? C.sub : dev.color}
              />
            </BatteryRing>
            <Text
              style={[
                st.bigNum,
                {
                  fontSize: clamp(cardH * 0.24, 17, 25),
                  color: valColor,
                  flexShrink: 1,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {dev.valueText}
            </Text>
          </View>
          <View style={{ minWidth: 0 }}>
            <Text
              style={[st.barLabel, { fontSize: 12.5, color: C.title, marginRight: 0 }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {dev.name}
            </Text>
            {hasSub ? (
              <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub }]} numberOfLines={1}>
                {dev.subText}
              </Text>
            ) : null}
          </View>
        </BatteryBentoTile>
      );
    }

    return (
      <BatteryBentoTile
        key={dev.id}
        glassOn={glassOn}
        dark={dark}
        C={C}
        radius={tileRadius}
        fill={fillCard}
        accentTint={tileTint}
        style={{ flex: 1, minWidth: 0 }}
        contentStyle={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          paddingVertical: 10,
          gap: 11,
        }}
      >
        <BatteryRing
          size={ringSize}
          strokeWidth={3.6}
          level={dev.level}
          color={dev.color}
          trackColor={trackColor}
          charging={dev.charging}
          passive={dev.passive}
        >
          <BatteryDeviceGlyph
            category={dev.category}
            transport={dev.transport}
            size={Math.round(ringSize * 0.44)}
            color={dev.passive ? C.sub : dev.color}
          />
        </BatteryRing>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={[st.barLabel, { fontSize: 12, color: C.sub, marginRight: 0 }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {dev.name}
          </Text>
          <Text
            style={[
              st.bigNum,
              {
                fontSize: clamp(cardH * 0.26, 18, 28),
                color: valColor,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {dev.valueText}
          </Text>
          {hasSub ? (
            <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub }]} numberOfLines={1}>
              {dev.subText}
            </Text>
          ) : null}
        </View>
      </BatteryBentoTile>
    );
  };

  if (L.tier === 'micro') {
    const innerU = Math.min(iw, ih);
    const primaryValColor = primary.passive ? C.sub : primary.isLow ? primary.color : C.title;

    if (isBarLine) {
      const iconSize = clamp(Math.round(innerU * 0.44), 18, 28);
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 2, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <BatteryDeviceGlyph
              category={primary.category}
              transport={primary.transport}
              size={iconSize}
              color={primary.passive ? C.sub : primary.color}
            />
            {primary.charging ? <Ionicons name="flash" size={12} color={primary.color} /> : null}
          </View>
          <BatteryFillBar
            level={primary.level}
            status={primary.status}
            color={primary.color}
            trackColor={trackColor}
            passive={primary.passive}
            height={6}
            style={{ width: '90%' }}
          />
        </View>
      );
    }

    if (isBarRing) {
      const ringSize = clamp(Math.round(innerU * 0.78), 30, 52);
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <BatteryRing
            size={ringSize}
            strokeWidth={3.4}
            level={primary.level}
            color={primary.color}
            trackColor={trackColor}
            charging={primary.charging}
            passive={primary.passive}
          >
            <BatteryDeviceGlyph
              category={primary.category}
              transport={primary.transport}
              size={Math.max(13, Math.round(ringSize * 0.46))}
              color={primary.passive ? C.sub : primary.color}
            />
          </BatteryRing>
        </View>
      );
    }

    if (displayMode === 'percent') {
      const badgeSz = clamp(Math.round(innerU * 0.48), 22, 34);
      const numFs = clamp(Math.round(ih * 0.27), 12, 18);
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, overflow: 'hidden' }}>
          <BatteryIconBadge
            size={badgeSz}
            category={primary.category}
            transport={primary.transport}
            color={primary.color}
            charging={primary.charging}
            passive={primary.passive}
            dark={dark}
            C={C}
          />
          <Text
            style={[
              st.bigNum,
              {
                fontSize: numFs,
                lineHeight: numFs + 2,
                color: primaryValColor,
                textAlign: 'center',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {primary.shortValue}
          </Text>
        </View>
      );
    }

    const ringSize = clamp(Math.round(innerU * 0.54), 26, 40);
    const numFs = clamp(Math.round(ih * 0.24), 11, 16);
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, overflow: 'hidden' }}>
        <BatteryRing
          size={ringSize}
          strokeWidth={3}
          level={primary.level}
          color={primary.color}
          trackColor={trackColor}
          charging={primary.charging}
          passive={primary.passive}
        >
          <BatteryDeviceGlyph
            category={primary.category}
            transport={primary.transport}
            size={Math.max(12, Math.round(ringSize * 0.46))}
            color={primary.passive ? C.sub : primary.color}
          />
        </BatteryRing>
        <Text
          style={[
            st.bigNum,
            {
              fontSize: numFs,
              lineHeight: numFs + 2,
              color: primaryValColor,
              textAlign: 'center',
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
        >
          {primary.shortValue}
        </Text>
      </View>
    );
  }

  if (L.tier === 'stripH') {
    const stripRadius = shape && shape.card === 0 ? 0 : 10;
    if (isBarLine) {
      const maxCols = clamp(Math.floor(iw / 74), 1, 4);
      const shown = visibleDevices.slice(0, maxCols);
      const extraCount = Math.max(0, visibleDevices.length - shown.length);
      return (
        <View style={[rootStyle, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
          {shown.map((dev) => (
            <BatteryBentoTile
              key={dev.id}
              glassOn={glassOn}
              dark={dark}
              C={C}
              radius={stripRadius}
              fill
              accentTint={!dev.passive ? dev.color : null}
              style={{ flex: 1, minWidth: 0, minHeight: 0, height: '100%' }}
              contentStyle={{ justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 5, gap: 5 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 }}>
                <BatteryDeviceGlyph
                  category={dev.category}
                  transport={dev.transport}
                  size={13}
                  color={dev.passive ? C.sub : dev.color}
                />
                <Text style={[st.barLabel, { flex: 1, fontSize: 11, color: C.title, marginRight: 0 }]} numberOfLines={1}>
                  {dev.name}
                </Text>
                {dev.charging ? <Ionicons name="flash" size={10} color={dev.color} /> : null}
              </View>
              <BatteryFillBar
                level={dev.level}
                status={dev.status}
                color={dev.color}
                trackColor={trackColor}
                passive={dev.passive}
                height={5}
              />
            </BatteryBentoTile>
          ))}
          {extraCount > 0 ? (
            <Text style={[st.tinyText, { fontSize: 10, color: C.artist, flexShrink: 0 }]} numberOfLines={1}>
              +{extraCount}
            </Text>
          ) : null}
        </View>
      );
    }

    if (isBarRing) {
      const maxCols = clamp(Math.floor(iw / 68), 1, 4);
      const shown = visibleDevices.slice(0, maxCols);
      const extraCount = Math.max(0, visibleDevices.length - shown.length);
      const ringSz = clamp(Math.round(ih * 0.56), 24, 34);
      const showLabel = iw / Math.max(1, shown.length) >= 88;
      return (
        <View style={[rootStyle, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
          {shown.map((dev) => (
            <BatteryBentoTile
              key={dev.id}
              glassOn={glassOn}
              dark={dark}
              C={C}
              radius={stripRadius}
              fill
              accentTint={!dev.passive ? dev.color : null}
              style={{ flex: 1, minWidth: 0, minHeight: 0, height: '100%' }}
              contentStyle={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: showLabel ? 'flex-start' : 'center',
                paddingHorizontal: 8,
                paddingVertical: 5,
                gap: 6,
              }}
            >
              <BatteryRing
                size={ringSz}
                strokeWidth={2.8}
                level={dev.level}
                color={dev.color}
                trackColor={trackColor}
                charging={dev.charging}
                passive={dev.passive}
              >
                <BatteryDeviceGlyph
                  category={dev.category}
                  transport={dev.transport}
                  size={Math.max(11, Math.round(ringSz * 0.44))}
                  color={dev.passive ? C.sub : dev.color}
                />
              </BatteryRing>
              {showLabel ? (
                <Text
                  style={[st.barLabel, { flex: 1, fontSize: 11, color: C.title, marginRight: 0 }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {dev.name}
                </Text>
              ) : null}
            </BatteryBentoTile>
          ))}
          {extraCount > 0 ? (
            <Text style={[st.tinyText, { fontSize: 10, color: C.artist, flexShrink: 0 }]} numberOfLines={1}>
              +{extraCount}
            </Text>
          ) : null}
        </View>
      );
    }

    const ringSize = clamp(Math.round(ih * 0.68), 26, 38);
    const maxPills = iw >= 170 ? Math.max(1, Math.floor((iw - 115) / 68)) : 0;
    const shownPills = secondary.slice(0, maxPills);
    const extraCount = Math.max(0, secondary.length - shownPills.length);
    const primaryValColor = primary.passive ? C.sub : primary.isLow ? primary.color : C.title;

    return (
      <View style={[rootStyle, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0 }}>
          {displayMode === 'both' ? (
            <BatteryRing
              size={ringSize}
              strokeWidth={3}
              level={primary.level}
              color={primary.color}
              trackColor={trackColor}
              charging={primary.charging}
              passive={primary.passive}
            >
              <BatteryDeviceGlyph
                category={primary.category}
                transport={primary.transport}
                size={Math.round(ringSize * 0.44)}
                color={primary.passive ? C.sub : primary.color}
              />
            </BatteryRing>
          ) : (
            <BatteryIconBadge
              size={clamp(Math.round(ih * 0.60), 24, 34)}
              category={primary.category}
              transport={primary.transport}
              color={primary.color}
              charging={primary.charging}
              passive={primary.passive}
              dark={dark}
              C={C}
            />
          )}
          <View style={{ minWidth: 0, flexShrink: 1 }}>
            <Text
              style={[st.bigNum, { fontSize: clamp(ih * 0.34, 14, 21), color: primaryValColor }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {primary.valueText}
            </Text>
            <Text style={[st.tinyText, { fontSize: 10, color: C.sub }]} numberOfLines={1}>
              {primary.name}
            </Text>
          </View>
        </View>
        {shownPills.length > 0 ? (
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, minWidth: 0, overflow: 'hidden' }}>
            {shownPills.map((dev) => (
              <BatteryBentoTile
                key={dev.id}
                glassOn={glassOn}
                dark={dark}
                C={C}
                radius={stripRadius}
                accentTint={!dev.passive ? dev.color : null}
                contentStyle={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 5 }}
              >
                <BatteryDeviceGlyph
                  category={dev.category}
                  transport={dev.transport}
                  size={13}
                  color={dev.passive ? C.sub : dev.color}
                />
                {dev.charging ? <Ionicons name="flash" size={10} color={dev.color} /> : null}
                <Text
                  style={[st.barText, { fontSize: 11.5, color: dev.passive ? C.sub : dev.isLow ? dev.color : C.title }]}
                  numberOfLines={1}
                >
                  {dev.shortValue}
                </Text>
              </BatteryBentoTile>
            ))}
            {extraCount > 0 ? (
              <Text style={[st.tinyText, { fontSize: 10, color: C.artist, flexShrink: 0 }]} numberOfLines={1}>
                +{extraCount}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
      </View>
    );
  }

  if (L.tier === 'stripV') {
    const ringSize = clamp(Math.round(iw * 0.56), 28, 40);
    const chipRadius = shape && shape.card === 0 ? 0 : 9;
    const maxChips = Math.max(0, Math.floor((ih - 78) / 30));
    const shownChips = secondary.slice(0, maxChips);
    const extraCount = Math.max(0, secondary.length - shownChips.length);
    const primaryValColor = primary.passive ? C.sub : primary.isLow ? primary.color : C.title;

    return (
      <View style={[rootStyle, { alignItems: 'center', justifyContent: 'space-between', gap: 6 }]}>
        <View style={{ alignItems: 'center', width: '100%' }}>
          {displayMode === 'both' || isBarRing ? (
            <BatteryRing
              size={ringSize}
              strokeWidth={3}
              level={primary.level}
              color={primary.color}
              trackColor={trackColor}
              charging={primary.charging}
              passive={primary.passive}
            >
              <BatteryDeviceGlyph
                category={primary.category}
                transport={primary.transport}
                size={Math.round(ringSize * 0.44)}
                color={primary.passive ? C.sub : primary.color}
              />
            </BatteryRing>
          ) : (
            <BatteryIconBadge
              size={clamp(Math.round(iw * 0.48), 24, 34)}
              category={primary.category}
              transport={primary.transport}
              color={primary.color}
              charging={primary.charging}
              passive={primary.passive}
              dark={dark}
              C={C}
            />
          )}
          {isBarLine ? (
            <BatteryFillBar
              level={primary.level}
              status={primary.status}
              color={primary.color}
              trackColor={trackColor}
              passive={primary.passive}
              height={6}
              style={{ marginTop: 6 }}
            />
          ) : isBarRing ? null : (
            <Text
              style={[
                st.bigNum,
                { fontSize: clamp(iw * 0.24, 13, 19), color: primaryValColor, marginTop: 4 },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
            >
              {primary.shortValue}
            </Text>
          )}
          <Text style={[st.tinyText, { fontSize: 9.5, color: C.sub, marginTop: isBarRing ? 4 : 1 }]} numberOfLines={1}>
            {primary.name}
          </Text>
        </View>
        {shownChips.length > 0 ? (
          <View style={{ width: '100%', gap: 6 }}>
            {shownChips.map((dev) => (
              <BatteryBentoTile
                key={dev.id}
                glassOn={glassOn}
                dark={dark}
                C={C}
                radius={chipRadius}
                accentTint={!dev.passive ? dev.color : null}
                contentStyle={
                  isBarLine
                    ? { paddingVertical: 5, paddingHorizontal: 6, gap: 4 }
                    : isBarRing
                      ? { alignItems: 'center', justifyContent: 'center', paddingVertical: 4, paddingHorizontal: 4 }
                      : { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 5 }
                }
              >
                {isBarLine ? (
                  <>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                      <BatteryDeviceGlyph
                        category={dev.category}
                        transport={dev.transport}
                        size={11}
                        color={dev.passive ? C.sub : dev.color}
                      />
                      {dev.charging ? <Ionicons name="flash" size={9} color={dev.color} /> : null}
                    </View>
                    <BatteryFillBar
                      level={dev.level}
                      status={dev.status}
                      color={dev.color}
                      trackColor={trackColor}
                      passive={dev.passive}
                      height={4}
                    />
                  </>
                ) : isBarRing ? (
                  <BatteryRing
                    size={22}
                    strokeWidth={2.4}
                    level={dev.level}
                    color={dev.color}
                    trackColor={trackColor}
                    charging={dev.charging}
                    passive={dev.passive}
                  >
                    <BatteryDeviceGlyph
                      category={dev.category}
                      transport={dev.transport}
                      size={10}
                      color={dev.passive ? C.sub : dev.color}
                    />
                  </BatteryRing>
                ) : (
                  <>
                    <BatteryDeviceGlyph
                      category={dev.category}
                      transport={dev.transport}
                      size={12}
                      color={dev.passive ? C.sub : dev.color}
                    />
                    {dev.charging ? <Ionicons name="flash" size={9} color={dev.color} /> : null}
                    <Text
                      style={[st.barText, { fontSize: 10.5, color: dev.passive ? C.sub : dev.isLow ? dev.color : C.title }]}
                      numberOfLines={1}
                    >
                      {dev.shortValue}
                    </Text>
                  </>
                )}
              </BatteryBentoTile>
            ))}
            {extraCount > 0 ? (
              <Text style={[st.tinyText, { fontSize: 9.5, color: C.artist, textAlign: 'center' }]} numberOfLines={1}>
                +{extraCount}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  if (L.tier === 'standard') {
    if (visibleDevices.length === 1) {
      const dev = primary;
      const ringSize = clamp(Math.round(Math.min(iw, ih) * (isBarRing ? 0.44 : 0.36)), 34, 52);
      const valColor = dev.passive ? C.sub : dev.isLow ? dev.color : C.title;
      const stdCaption = dev.shortSub && dev.shortSub !== '—' ? `${dev.name} · ${dev.shortSub}` : dev.name;
      return (
        <View style={rootStyle}>
          <BatteryBentoTile
            glassOn={glassOn}
            dark={dark}
            C={C}
            radius={tileRadius}
            fill
            accentTint={!dev.passive ? dev.color : null}
            style={{ width: '100%', height: '100%', flex: 1, minWidth: 0, minHeight: 0 }}
            contentStyle={{ alignItems: 'center', justifyContent: 'center', padding: 10, gap: 5 }}
          >
            {displayMode === 'both' || isBarRing ? (
              <BatteryRing
                size={ringSize}
                strokeWidth={3.6}
                level={dev.level}
                color={dev.color}
                trackColor={trackColor}
                charging={dev.charging}
                passive={dev.passive}
              >
                <BatteryDeviceGlyph
                  category={dev.category}
                  transport={dev.transport}
                  size={Math.round(ringSize * 0.44)}
                  color={dev.passive ? C.sub : dev.color}
                />
              </BatteryRing>
            ) : (
              <BatteryIconBadge
                size={clamp(Math.round(Math.min(iw, ih) * 0.28), 28, 38)}
                category={dev.category}
                transport={dev.transport}
                color={dev.color}
                charging={dev.charging}
                passive={dev.passive}
                dark={dark}
                C={C}
              />
            )}
            {isBarLine ? (
              <>
                <Text
                  style={[st.barLabel, { fontSize: 12.5, color: C.title, marginRight: 0, textAlign: 'center' }]}
                  numberOfLines={1}
                >
                  {dev.name}
                </Text>
                <BatteryFillBar
                  level={dev.level}
                  status={dev.status}
                  color={dev.color}
                  trackColor={trackColor}
                  passive={dev.passive}
                  height={7}
                  style={{ width: '92%', marginTop: 2 }}
                />
                {dev.subText ? (
                  <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub, textAlign: 'center' }]} numberOfLines={1}>
                    {dev.subText}
                  </Text>
                ) : null}
              </>
            ) : isBarRing ? (
              <>
                <Text
                  style={[st.barLabel, { fontSize: 12.5, color: C.title, marginRight: 0, textAlign: 'center', marginTop: 2 }]}
                  numberOfLines={1}
                >
                  {dev.name}
                </Text>
                {dev.subText ? (
                  <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub, textAlign: 'center' }]} numberOfLines={1}>
                    {dev.subText}
                  </Text>
                ) : null}
              </>
            ) : (
              <>
                <Text
                  style={[
                    st.bigNum,
                    {
                      fontSize: clamp(ih * (displayMode === 'percent' ? 0.24 : 0.20), 17, 28),
                      lineHeight: clamp(ih * (displayMode === 'percent' ? 0.27 : 0.23), 20, 32),
                      color: valColor,
                    },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {dev.valueText}
                </Text>
                <Text style={[st.tinyText, { fontSize: 10.5, color: C.sub, textAlign: 'center' }]} numberOfLines={1}>
                  {stdCaption}
                </Text>
              </>
            )}
          </BatteryBentoTile>
        </View>
      );
    }

    const maxRows = visibleDevices.length === 2 ? 2 : ih >= 126 ? 3 : 2;
    const shown = visibleDevices.slice(0, maxRows);
    const overflowCount = Math.max(0, visibleDevices.length - shown.length);

    return (
      <View style={[rootStyle, { gap: shown.length >= 3 ? 6 : 7 }]}>
        {shown.map((dev, idx) =>
          renderDeviceRow(dev, {
            compact: shown.length >= 3,
            fillRow: true,
            featured: idx === 0,
            showSub: shown.length === 2 && ih >= 120,
          })
        )}
        {overflowCount > 0 ? (
          <Text style={[st.tinyText, { fontSize: 9.5, lineHeight: 12, textAlign: 'right', color: C.artist }]} numberOfLines={1}>
            +{overflowCount} cihaz daha
          </Text>
        ) : null}
      </View>
    );
  }

  if (L.tier === 'wide') {
    if (visibleDevices.length === 1) {
      return (
        <View style={rootStyle}>
          {renderHeroCard(primary, { stacked: false, fillCard: true, cardH: ih, featured: true })}
        </View>
      );
    }

    if (visibleDevices.length === 2) {
      const stackedDual = iw < 320;
      return (
        <View style={[rootStyle, { flexDirection: 'row', gap: 8 }]}>
          {visibleDevices.map((dev) =>
            renderHeroCard(dev, { stacked: stackedDual, fillCard: true, cardH: ih, featured: true })
          )}
        </View>
      );
    }

    const useTwoColRight = iw >= 430 && secondary.length >= 3;
    const maxList = useTwoColRight ? 4 : ih >= 132 ? 3 : 2;
    const shownRight = secondary.slice(0, maxList);
    const overflowCount = Math.max(0, secondary.length - shownRight.length);
    const rightPairs = [];
    if (useTwoColRight) {
      for (let i = 0; i < shownRight.length; i += 2) {
        rightPairs.push(shownRight.slice(i, i + 2));
      }
    }

    return (
      <View style={[rootStyle, { flexDirection: 'row', gap: 8 }]}>
        <View style={{ flex: 0.78, minWidth: 106, minHeight: 0, overflow: 'hidden' }}>
          {renderHeroCard(primary, { stacked: true, fillCard: true, cardH: ih, featured: true })}
        </View>
        <View style={{ flex: 1.22, minWidth: 0, minHeight: 0, gap: shownRight.length >= 3 ? 5 : 6, overflow: 'hidden' }}>
          {useTwoColRight
            ? rightPairs.map((pair, idx) => (
                <View key={idx} style={{ flex: 1, flexDirection: 'row', gap: 6, minHeight: 0 }}>
                  {pair.map((dev) => (
                    <View key={dev.id} style={{ flex: 1, minWidth: 0 }}>
                      {renderDeviceRow(dev, { compact: true, fillRow: true })}
                    </View>
                  ))}
                  {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
                </View>
              ))
            : shownRight.map((dev) =>
                renderDeviceRow(dev, {
                  compact: shownRight.length >= 3,
                  fillRow: true,
                  showSub: shownRight.length <= 2 && ih >= 120,
                })
              )}
          {overflowCount > 0 ? (
            <Text style={[st.tinyText, { fontSize: 9.5, lineHeight: 12, textAlign: 'right', color: C.artist }]} numberOfLines={1}>
              +{overflowCount} cihaz daha
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  if (L.tier === 'tall') {
    const heroH = clamp(Math.round(ih * 0.34), 86, 118);
    const maxList = Math.max(2, Math.floor((ih - heroH - 12) / 46));
    const shownList = secondary.slice(0, maxList);
    const overflowCount = Math.max(0, secondary.length - shownList.length);

    return (
      <View style={[rootStyle, { gap: 8 }]}>
        <View style={{ height: secondary.length === 0 ? undefined : heroH, flex: secondary.length === 0 ? 1 : 0, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          {renderHeroCard(primary, { stacked: iw < 165, fillCard: true, cardH: heroH, featured: true })}
        </View>
        {shownList.length > 0 ? (
          <View style={{ flex: 1, gap: 6, minHeight: 0 }}>
            {shownList.map((dev) =>
              renderDeviceRow(dev, {
                compact: shownList.length >= 4,
                fillRow: shownList.length <= 3,
                showSub: shownList.length <= 3,
              })
            )}
            {overflowCount > 0 ? (
              <Text style={[st.tinyText, { fontSize: 10, textAlign: 'right', color: C.artist }]} numberOfLines={1}>
                +{overflowCount} cihaz daha
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  if (visibleDevices.length === 1) {
    return (
      <View style={rootStyle}>
        {renderHeroCard(primary, { stacked: false, fillCard: true, cardH: ih * 0.65, featured: true })}
      </View>
    );
  }

  if (visibleDevices.length === 2) {
    const sideBySide = iw >= 240;
    const eachW = sideBySide ? (iw - 8) / 2 : iw;
    return (
      <View style={[rootStyle, { flexDirection: sideBySide ? 'row' : 'column', gap: 8 }]}>
        {visibleDevices.map((dev) =>
          renderHeroCard(dev, {
            stacked: eachW < 180,
            fillCard: true,
            cardH: sideBySide ? ih * 0.65 : ih / 2,
            featured: true,
          })
        )}
      </View>
    );
  }

  const topTwo = iw >= 230 ? visibleDevices.slice(0, 2) : visibleDevices.slice(0, 1);
  const restDevices = visibleDevices.slice(topTwo.length);
  const topCardW = topTwo.length === 2 ? (iw - 8) / 2 : iw;
  const topRowH = clamp(Math.round(ih * 0.42), 92, 124);
  const cols = iw >= 290 ? 2 : 1;
  const availGridH = Math.max(48, ih - topRowH - 10);
  const maxGridRows = Math.max(1, Math.floor(availGridH / 48));
  const shownGrid = restDevices.slice(0, cols * maxGridRows);
  const gridOverflow = Math.max(0, restDevices.length - shownGrid.length);
  const gridChunks = [];
  for (let i = 0; i < shownGrid.length; i += cols) {
    gridChunks.push(shownGrid.slice(i, i + cols));
  }

  return (
    <View style={[rootStyle, { gap: 8 }]}>
      <View style={{ height: topRowH, flexDirection: 'row', gap: 8, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
        {topTwo.map((dev) =>
          renderHeroCard(dev, {
            stacked: topCardW < 178,
            fillCard: true,
            cardH: topRowH,
            featured: true,
          })
        )}
      </View>
      <View style={{ flex: 1, gap: 6, minHeight: 0 }}>
        {gridChunks.map((rowItems, ri) => (
          <View key={ri} style={{ flex: gridChunks.length <= 2 ? 1 : 0, flexDirection: 'row', gap: 7, minHeight: 0 }}>
            {rowItems.map((dev) => (
              <View key={dev.id} style={{ flex: 1, minWidth: 0 }}>
                {renderDeviceRow(dev, {
                  compact: gridChunks.length >= 3,
                  fillRow: gridChunks.length <= 2,
                  showSub: gridChunks.length <= 2 && cols === 1,
                })}
              </View>
            ))}
            {rowItems.length < cols ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
        {gridOverflow > 0 ? (
          <Text style={[st.tinyText, { fontSize: 10, textAlign: 'right', color: C.artist }]} numberOfLines={1}>
            +{gridOverflow} cihaz daha
          </Text>
        ) : null}
      </View>
    </View>
  );
});

export const BatteryHubWidget = BatteryHub;
