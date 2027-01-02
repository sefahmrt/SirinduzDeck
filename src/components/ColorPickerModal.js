import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme, isHex } from '../themes/theme';
import {
  clamp,
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
  shouldUpdateLayoutSpan,
  useResponsive,
} from '../utils/responsive';

const SAVED_KEY = 'sirinduzdeck:custom_colors_v1';
const THUMB = 26;

function parseRgb(hex) {
  const m = /^#?([0-9a-f]{6})/i.exec(String(hex || ''));
  if (!m) return [10, 132, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixWhite(hex, ratio) {
  const [r, g, b] = parseRgb(hex);
  const ch = (v) => Math.min(255, Math.round(v + (255 - v) * ratio));
  return `rgb(${ch(r)},${ch(g)},${ch(b)})`;
}

function withAlpha(hex, alpha) {
  const [r, g, b] = parseRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function hslToHex(h, s, l) {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}

export function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})/i.exec(hex || '');
  if (!m) return { h: 210, s: 100, l: 52 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

const HslSlider = React.memo(function HslSlider({
  label,
  value,
  max,
  stops,
  thumbColor,
  onChange,
  border,
  textColor,
  valueColor,
  glassOn,
  isDark,
  compact,
}) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const maxRef = useRef(max);
  maxRef.current = max;
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  const startX = useRef(0);

  const handleTrackLayout = useCallback((e) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (!shouldUpdateLayoutSpan(widthRef.current, w, 1, THUMB + 4)) return;
    widthRef.current = w;
    setWidth(w);
  }, []);

  const emit = (x) => {
    const w = widthRef.current;
    if (!w) return;
    cbRef.current(Math.round(clamp(x / w, 0, 1) * maxRef.current));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        emit(startX.current);
      },
      onPanResponderMove: (_, g) => emit(startX.current + g.dx),
    })
  ).current;

  const left = width > 0 ? clamp(value / max, 0, 1) * (width - THUMB) : 0;

  const trackRim = glassOn
    ? {
        borderWidth: 1,
        borderTopColor: isDark ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.94)',
        borderLeftColor: isDark ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.78)',
        borderRightColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)',
        borderBottomColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)',
      }
    : { borderColor: border };

  const dropletSheenColors = isDark
    ? ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0)'];

  return (
    <View style={[styles.sliderBlock, compact && { marginBottom: 8 }]}>
      <View style={styles.sliderHead}>
        <Text style={[styles.sliderLabel, { color: textColor }]}>{label}</Text>
        <Text style={[styles.sliderValue, { color: valueColor || textColor }]}>{value}</Text>
      </View>
      <View
        style={styles.sliderTouch}
        onLayout={handleTrackLayout}
        {...pan.panHandlers}
      >
        <View style={[styles.sliderTrack, glassOn && styles.sliderTrackGlass, trackRim]} pointerEvents="none">
          <LinearGradient
            colors={stops}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          {glassOn ? (
            <LinearGradient
              colors={['rgba(255,255,255,0.34)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0)']}
              locations={[0, 0.45, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.trackGloss}
            />
          ) : null}
        </View>
        {glassOn ? (
          <View pointerEvents="none" style={[styles.glassThumbOuter, { left }]}>
            <View
              style={[
                styles.glassThumbInner,
                {
                  backgroundColor: isDark ? 'rgba(220,232,248,0.28)' : 'rgba(255,255,255,0.68)',
                  borderTopColor: 'rgba(255,255,255,0.98)',
                  borderLeftColor: 'rgba(255,255,255,0.82)',
                  borderRightColor: isDark ? 'rgba(255,255,255,0.32)' : 'rgba(15,23,42,0.18)',
                  borderBottomColor: isDark ? 'rgba(255,255,255,0.48)' : 'rgba(15,23,42,0.24)',
                },
              ]}
            >
              <View style={[styles.glassThumbCore, { backgroundColor: thumbColor }]} />
              <LinearGradient
                pointerEvents="none"
                colors={dropletSheenColors}
                locations={[0, 0.45, 1]}
                start={{ x: 0.15, y: 0.05 }}
                end={{ x: 0.85, y: 0.95 }}
                style={StyleSheet.absoluteFill}
              />
            </View>
          </View>
        ) : (
          <View pointerEvents="none" style={[styles.thumb, { left, borderColor: '#ffffff', backgroundColor: thumbColor }]} />
        )}
      </View>
    </View>
  );
});

const hueStops = [0, 60, 120, 180, 240, 300, 360].map((h) => hslToHex(h, 100, 50));

const ColorPickerModal = React.memo(function ColorPickerModal({
  visible,
  initial,
  onApply,
  onClose,
  defaultColor,
  defaultLabel,
  isUsingDefault = false,
  onResetDefault,
}) {
  const { C, ACCENT, classicUi, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const r = useResponsive();
  const resolvedInitial = isHex(initial)
    ? initial.toLowerCase()
    : isHex(defaultColor)
      ? defaultColor.toLowerCase()
      : '#0a84ff';
  const [hsl, setHsl] = useState(() => hexToHsl(resolvedInitial));
  const [hexText, setHexText] = useState(resolvedInitial);
  const [saved, setSaved] = useState([]);
  const [viewport, setViewport] = useState(null);

  const handleDimLayout = useCallback(
    (e) => {
      const { width: lw, height: lh } = e.nativeEvent.layout;
      if (isStaleOrientationLayout(lw, lh, r.isLandscape)) return;
      const next = { w: Math.round(lw), h: Math.round(lh) };
      setViewport((prev) => (shouldUpdateLayoutSize(prev, next) ? next : prev));
    },
    [r.isLandscape]
  );

  useEffect(() => {
    if (!visible) return undefined;
    const start = isHex(initial)
      ? initial.toLowerCase()
      : isHex(defaultColor)
        ? defaultColor.toLowerCase()
        : '#0a84ff';
    setHsl(hexToHsl(start));
    setHexText(start);
    let alive = true;
    AsyncStorage.getItem(SAVED_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const list = JSON.parse(raw);
        if (Array.isArray(list)) setSaved(list.filter(isHex).slice(0, 8));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible, initial, defaultColor]);

  const hex = useMemo(() => hslToHex(hsl.h, hsl.s, hsl.l), [hsl]);

  const setChannel = useCallback((key, v) => {
    setHsl((p) => {
      const next = { ...p, [key]: v };
      setHexText(hslToHex(next.h, next.s, next.l));
      return next;
    });
  }, []);

  const onH = useCallback((v) => setChannel('h', v), [setChannel]);
  const onS = useCallback((v) => setChannel('s', v), [setChannel]);
  const onL = useCallback((v) => setChannel('l', clamp(v, 8, 92)), [setChannel]);

  const sStops = useMemo(() => [hslToHex(hsl.h, 0, hsl.l), hslToHex(hsl.h, 50, hsl.l), hslToHex(hsl.h, 100, hsl.l)], [hsl.h, hsl.l]);
  const lStops = useMemo(
    () => [hslToHex(hsl.h, hsl.s, 8), hslToHex(hsl.h, hsl.s, 30), hslToHex(hsl.h, hsl.s, 50), hslToHex(hsl.h, hsl.s, 70), hslToHex(hsl.h, hsl.s, 92)],
    [hsl.h, hsl.s]
  );
  const hueThumbColor = useMemo(() => hslToHex(hsl.h, 100, 50), [hsl.h]);
  const satThumbColor = useMemo(() => hslToHex(hsl.h, hsl.s, hsl.l), [hsl.h, hsl.s, hsl.l]);

  const onHexInput = useCallback((v) => {
    setHexText(v);
    const full = v.startsWith('#') ? v : `#${v}`;
    if (isHex(full)) setHsl(hexToHsl(full));
  }, []);

  const pickSaved = useCallback((c) => {
    setHsl(hexToHsl(c));
    setHexText(c);
  }, []);

  const apply = useCallback(() => {
    const next = [hex, ...saved.filter((c) => c !== hex)].slice(0, 8);
    setSaved(next);
    AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next)).catch(() => {});
    onApply(hex);
  }, [hex, saved, onApply]);

  if (!visible) return null;

  const insets = r.edgeInsets;
  const hasFreshViewport =
    Boolean(viewport) && !isStaleOrientationLayout(viewport.w, viewport.h, r.isLandscape);
  const viewW = hasFreshViewport ? viewport.w : r.width;
  const viewH = hasFreshViewport ? viewport.h : r.height;
  const border = glassOn ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)') : classicUi ? C.hairline : C.line;
  const radius = glassOn ? 24 : classicUi ? 20 : 18;
  const padLeft = Math.max(14, insets.left + 12);
  const padRight = Math.max(14, insets.right + 12);
  const padTop = Math.max(12, insets.top + 8);
  const padBottom = Math.max(12, insets.bottom + 8);
  const availW = Math.max(260, viewW - padLeft - padRight);
  const availH = Math.max(220, viewH - padTop - padBottom);
  const wide = r.isLandscape && availW >= 540;
  const maxW = wide ? Math.min(availW, 680) : Math.min(availW, 420);
  const compactShort = r.isShortLandscape;
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';

  const previewTextColor = hsl.l > 58 ? '#101014' : '#ffffff';
  const labelColor = glassOn ? (isDark ? 'rgba(226,232,240,0.88)' : 'rgba(30,41,59,0.84)') : C.sub;
  const valueColor = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.sub;
  const onAccentColor = C.accentFg || C.onAccent || '#ffffff';
  const cleanDefaultColor = isHex(defaultColor) ? defaultColor.toLowerCase() : null;
  const defaultMatchesCurrent = Boolean(cleanDefaultColor && isUsingDefault && hex.toLowerCase() === cleanDefaultColor);

  const preview = (
    <View style={wide ? { flex: 1, marginRight: 16 } : null}>
      <View
        style={[
          styles.previewOuter,
          glassOn && {
            borderRadius: 16,
            shadowColor: hex,
            shadowOpacity: isDark ? 0.52 : 0.34,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          },
        ]}
      >
        <View
          style={[
            styles.preview,
            {
              backgroundColor: hex,
              height: wide ? (compactShort ? 72 : 112) : 76,
              borderRadius: glassOn ? 16 : 14,
              borderColor: glassOn ? undefined : border,
            },
            glassOn && {
              borderWidth: 1.5,
              borderTopColor: mixWhite(hex, 0.72),
              borderLeftColor: mixWhite(hex, 0.44),
              borderRightColor: withAlpha(hex, 0.72),
              borderBottomColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.18)',
            },
          ]}
        >
          {glassOn ? (
            <>
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(255,255,255,0.34)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                locations={[0, 0.44, 1]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={styles.previewGloss}
              />
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.72)', 'rgba(255,255,255,0)']}
                locations={[0, 0.5, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.previewTopGlint}
              />
            </>
          ) : null}
          <Text
            style={[
              styles.previewText,
              { color: previewTextColor },
              glassOn && {
                textShadowColor: hsl.l > 58 ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.36)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 3,
              },
            ]}
          >
            {hex.toUpperCase()}
          </Text>
        </View>
      </View>

      {glassOn ? (
        <View
          style={[
            styles.inputGlassWrap,
            getLiquidGlassBorder(isDark),
            {
              backgroundColor: isDark ? 'rgba(6,10,18,0.46)' : 'rgba(255,255,255,0.72)',
            },
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={
              isDark
                ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
                : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']
            }
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.inputTopGlint}
          />
          <LinearGradient
            pointerEvents="none"
            colors={
              isDark
                ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
                : ['rgba(15,23,42,0)', 'rgba(15,23,42,0.10)', 'rgba(15,23,42,0)']
            }
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.inputBottomGlint}
          />
          <TextInput
            style={[styles.inputGlassText, { color: isDark ? '#f8fafc' : '#0f172a' }]}
            value={hexText}
            onChangeText={onHexInput}
            placeholder="#rrggbb"
            placeholderTextColor={isDark ? 'rgba(148,163,184,0.68)' : 'rgba(71,85,105,0.58)'}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={7}
          />
        </View>
      ) : (
        <TextInput
          style={[styles.input, { color: C.title, borderColor: border, backgroundColor: C.key }]}
          value={hexText}
          onChangeText={onHexInput}
          placeholder="#rrggbb"
          placeholderTextColor={C.dim}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={7}
        />
      )}

      {cleanDefaultColor && onResetDefault ? (
        <Pressable
          onPress={onResetDefault}
          accessibilityRole="button"
          accessibilityLabel={`${defaultLabel || 'Tema Varsayılanı'} sıfırla`}
          style={[
            styles.defaultRow,
            glassOn
              ? [
                  styles.defaultRowGlass,
                  getLiquidGlassBorder(isDark),
                  {
                    backgroundColor: defaultMatchesCurrent
                      ? withAlpha(cleanDefaultColor, isDark ? 0.22 : 0.14)
                      : isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(255,255,255,0.66)',
                  },
                ]
              : {
                  backgroundColor: defaultMatchesCurrent ? C.accentSoft : C.subtle,
                  borderColor: defaultMatchesCurrent ? ACCENT : border,
                },
          ]}
        >
          {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
          <View style={styles.defaultRowLeft}>
            <View
              style={[
                styles.defaultSwatch,
                {
                  backgroundColor: cleanDefaultColor,
                  borderColor: isDark ? 'rgba(255,255,255,0.34)' : 'rgba(15,23,42,0.18)',
                },
              ]}
            >
              {glassOn ? (
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)']}
                  locations={[0, 0.45, 1]}
                  start={{ x: 0.25, y: 0 }}
                  end={{ x: 0.75, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.defaultTitle,
                  { color: glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title },
                ]}
                numberOfLines={1}
              >
                {defaultLabel || 'Tema Varsayılanı'}
              </Text>
              <Text style={[styles.defaultHex, { color: labelColor }]} numberOfLines={1}>
                {cleanDefaultColor.toUpperCase()}
              </Text>
            </View>
          </View>
          <View style={styles.defaultActionWrap}>
            {defaultMatchesCurrent ? (
              <>
                <Ionicons name="checkmark-circle" size={15} color={ACCENT} />
                <Text style={[styles.defaultActionText, { color: ACCENT, marginLeft: 4 }]}>Aktif</Text>
              </>
            ) : (
              <>
                <Ionicons name="refresh" size={14} color={ACCENT} />
                <Text style={[styles.defaultActionText, { color: ACCENT, marginLeft: 4 }]}>Sıfırla</Text>
              </>
            )}
          </View>
        </Pressable>
      ) : null}

      {saved.length > 0 ? (
        <View style={styles.savedRow}>
          {saved.map((c) => {
            const active = c.toLowerCase() === hex.toLowerCase();
            if (glassOn) {
              return (
                <Pressable
                  key={c}
                  onPress={() => pickSaved(c)}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={`Kayıtlı renk ${c.toUpperCase()}`}
                  style={[
                    styles.savedRingGlass,
                    active && {
                      borderColor: mixWhite(c, 0.56),
                      shadowColor: c,
                      shadowOpacity: 0.9,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 5,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.savedOrbCore,
                      {
                        backgroundColor: c,
                        borderColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.16)',
                      },
                    ]}
                  >
                    <LinearGradient
                      pointerEvents="none"
                      colors={['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)']}
                      locations={[0, 0.45, 1]}
                      start={{ x: 0.25, y: 0 }}
                      end={{ x: 0.75, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </View>
                </Pressable>
              );
            }
            return (
              <Pressable
                key={c}
                onPress={() => pickSaved(c)}
                accessibilityRole="button"
                accessibilityLabel={`Kayıtlı renk ${c.toUpperCase()}`}
                style={[styles.savedDot, { backgroundColor: c, borderColor: active ? C.title : border }]}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );

  const sliders = (
    <View style={wide ? { flex: 1.2 } : styles.slidersCol}>
      <HslSlider
        label="Ton"
        value={hsl.h}
        max={360}
        stops={hueStops}
        thumbColor={hueThumbColor}
        onChange={onH}
        border={border}
        textColor={labelColor}
        valueColor={valueColor}
        glassOn={glassOn}
        isDark={isDark}
        compact={compactShort}
      />
      <HslSlider
        label="Doygunluk"
        value={hsl.s}
        max={100}
        stops={sStops}
        thumbColor={satThumbColor}
        onChange={onS}
        border={border}
        textColor={labelColor}
        valueColor={valueColor}
        glassOn={glassOn}
        isDark={isDark}
        compact={compactShort}
      />
      <HslSlider
        label="Parlaklık"
        value={hsl.l}
        max={100}
        stops={lStops}
        thumbColor={satThumbColor}
        onChange={onL}
        border={border}
        textColor={labelColor}
        valueColor={valueColor}
        glassOn={glassOn}
        isDark={isDark}
        compact={compactShort}
      />
    </View>
  );

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View
        onLayout={handleDimLayout}
        style={[
          styles.dim,
          {
            paddingLeft: padLeft,
            paddingRight: padRight,
            paddingTop: padTop,
            paddingBottom: padBottom,
            backgroundColor: glassOn ? 'transparent' : 'rgba(0,0,0,0.62)',
          },
        ]}
      >
        {glassOn ? (
          <>
            <BlurView
              intensity={isDark ? 34 : 42}
              tint={blurTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: isDark ? 'rgba(4,7,14,0.72)' : 'rgba(15,23,42,0.36)',
                },
              ]}
            />
          </>
        ) : null}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kapat"
        />
        <View
          style={[
            styles.cardShadow,
            { maxWidth: maxW, maxHeight: availH, borderRadius: radius },
            glassOn && {
              shadowColor: '#000000',
              shadowOpacity: isDark ? 0.68 : 0.28,
              shadowRadius: 32,
              shadowOffset: { width: 0, height: 18 },
              elevation: 20,
            },
          ]}
        >
          <View
            style={[
              styles.card,
              {
                maxHeight: availH,
                borderRadius: radius,
                borderColor: glassOn ? undefined : border,
                backgroundColor: glassOn ? 'transparent' : C.card,
              },
              glassOn && getLiquidGlassBorder(isDark),
            ]}
          >
            {glassOn ? (
              <>
                <BlurView
                  intensity={isDark ? 80 : 85}
                  tint={blurTint}
                  style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
                  pointerEvents="none"
                />
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      borderRadius: radius,
                      backgroundColor: isDark ? 'rgba(14,18,28,0.84)' : 'rgba(248,250,255,0.88)',
                    },
                  ]}
                />
                <GlassCardSheen radius={radius} isDark={isDark} />
              </>
            ) : null}

            <View style={[styles.header, { height: compactShort ? 46 : 54, borderBottomColor: border }]}>
              <Text
                style={[
                  styles.title,
                  {
                    color: glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title,
                    fontSize: r.fs(16.5, 15, 19),
                  },
                ]}
              >
                Özel Renk
              </Text>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[
                  styles.closeBtn,
                  glassOn
                    ? [
                        styles.closeBtnGlass,
                        getLiquidGlassBorder(isDark),
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.68)',
                        },
                      ]
                    : { backgroundColor: C.subtle, borderColor: border },
                ]}
              >
                {glassOn ? (
                  <LinearGradient
                    pointerEvents="none"
                    colors={
                      isDark
                        ? ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']
                        : ['rgba(255,255,255,0.90)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
                    }
                    locations={[0, 0.5, 1]}
                    start={{ x: 0.3, y: 0 }}
                    end={{ x: 0.7, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <Ionicons
                  name="close"
                  size={18}
                  color={glassOn ? (isDark ? '#e2e8f0' : '#334155') : C.sub}
                />
              </Pressable>
            </View>

            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={[styles.body, compactShort && { padding: 12 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={wide ? { flexDirection: 'row' } : null}>
                {preview}
                {sliders}
              </View>
            </ScrollView>

            <View
              style={[
                styles.actions,
                {
                  borderTopColor: border,
                  paddingVertical: compactShort ? 9 : 13,
                },
              ]}
            >
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Vazgeç"
                style={[
                  styles.btn,
                  glassOn
                    ? [
                        styles.btnGlass,
                        getLiquidGlassBorder(isDark),
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.66)',
                        },
                      ]
                    : { borderColor: border, backgroundColor: C.subtle },
                ]}
              >
                {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
                <Text
                  style={[
                    styles.btnText,
                    { color: glassOn ? (isDark ? '#f1f5f9' : '#0f172a') : C.text },
                  ]}
                >
                  Vazgeç
                </Text>
              </Pressable>

              <Pressable
                onPress={apply}
                accessibilityRole="button"
                accessibilityLabel="Uygula"
                style={[
                  styles.applyOuter,
                  glassOn && {
                    borderRadius: 999,
                    shadowColor: ACCENT,
                    shadowOpacity: isDark ? 0.62 : 0.36,
                    shadowRadius: 14,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 8,
                  },
                ]}
              >
                <View
                  style={[
                    styles.btn,
                    {
                      borderColor: ACCENT,
                      backgroundColor: ACCENT,
                    },
                    glassOn && {
                      borderRadius: 999,
                      borderWidth: 1.5,
                      borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                      borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                      borderRightColor: ACCENT,
                      borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
                      overflow: 'hidden',
                    },
                  ]}
                >
                  {glassOn ? (
                    <>
                      <LinearGradient
                        pointerEvents="none"
                        colors={['rgba(255,255,255,0.46)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
                        locations={[0, 0.48, 1]}
                        start={{ x: 0.5, y: 0 }}
                        end={{ x: 0.5, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <LinearGradient
                        pointerEvents="none"
                        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0)']}
                        locations={[0, 0.5, 1]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={styles.applyTopGlint}
                      />
                    </>
                  ) : null}
                  <Text style={[styles.btnText, { color: onAccentColor }]}>Uygula</Text>
                </View>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  dim: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  cardShadow: { width: '100%' },
  card: { width: '100%', borderWidth: 1, overflow: 'hidden' },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
  },
  title: { fontWeight: '700', letterSpacing: 0.1 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnGlass: {
    borderRadius: 17,
    overflow: 'hidden',
  },
  bodyScroll: { flexShrink: 1 },
  body: { padding: 18 },
  previewOuter: { marginBottom: 12 },
  preview: {
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '58%',
  },
  previewTopGlint: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
  },
  previewText: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    fontVariant: ['tabular-nums'],
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 0,
    marginBottom: 12,
    fontSize: 14.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  inputGlassWrap: {
    height: 44,
    borderRadius: 14,
    marginBottom: 12,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  inputTopGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1,
  },
  inputBottomGlint: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 1,
  },
  inputGlassText: {
    height: 44,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 14.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  defaultRowGlass: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  defaultRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  defaultSwatch: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    marginRight: 10,
    overflow: 'hidden',
  },
  defaultTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  defaultHex: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  defaultActionWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  defaultActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  savedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 8,
  },
  savedDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    marginRight: 8,
    marginBottom: 8,
  },
  savedRingGlass: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1.75,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedOrbCore: {
    width: 22,
    height: 22,
    borderRadius: 11,
    overflow: 'hidden',
    borderWidth: 1,
  },
  slidersCol: { marginTop: 4 },
  sliderBlock: { marginBottom: 14 },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  sliderLabel: { fontSize: 12.5, fontWeight: '700', letterSpacing: 0.2 },
  sliderValue: { fontSize: 12.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sliderTouch: { height: 36, justifyContent: 'center' },
  sliderTrack: { height: 16, borderRadius: 999, borderWidth: 1, overflow: 'hidden' },
  sliderTrackGlass: { height: 18 },
  trackGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '52%',
  },
  thumb: {
    position: 'absolute',
    top: 5,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 3,
  },
  glassThumbOuter: {
    position: 'absolute',
    top: 5,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    shadowColor: '#000000',
    shadowOpacity: 0.56,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 7,
  },
  glassThumbInner: {
    flex: 1,
    borderRadius: THUMB / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glassThumbCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderTopWidth: 1,
  },
  btn: {
    minWidth: 96,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  btnGlass: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  applyOuter: { marginLeft: 10 },
  applyTopGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1.5,
  },
  btnText: { fontSize: 13.5, fontWeight: '700' },
});

export default ColorPickerModal;
