import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, surface, fontOf } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { SkinTexture, isKit } from '../themes/SkinKit';
import { WIDGET_MAP, CLOCK_STYLES, WORLD_CITIES, sizeOf, isShortcutWidget, widgetDef } from '../data/settings';
import { METRICS, METRIC_MAP } from '../data/metrics';
import { useResponsive, scaleFonts, shouldUpdateLayoutSize } from '../utils/responsive';
import {
  getCachedBattery,
  getCachedMacros,
  subscribeBattery,
  subscribeLocalPhoneBattery,
  subscribeMacros,
} from '../utils/api';
import { BatteryHub, BatteryDeviceGlyph } from './widgets';
import IconImagePicker from './IconImagePicker';

export const BATTERY_HUB_WIDGET_ID = 'batteryHub';

export const BATTERY_HUB_DEFAULT_CONFIG = {
  refreshIntervalSec: 20,
  displayMode: 'both',
  barStyle: 'line',
  showPhone: true,
  showUnavailable: true,
  showRemainingTime: true,
  maxDevices: 4,
  devicePrefs: {},
};

const BATTERY_REFRESH_PRESETS = [
  { sec: 10, label: '10 sn' },
  { sec: 30, label: '30 sn' },
  { sec: 60, label: '1 dk' },
  { sec: 120, label: '2 dk' },
  { sec: 300, label: '5 dk' },
];

const BATTERY_DISPLAY_MODES = [
  { id: 'both', label: 'Tam' },
  { id: 'percent', label: 'Sadece Yüzde' },
  { id: 'bar', label: 'Dolum Çubuğu' },
];

const BATTERY_BAR_STYLES = [
  { id: 'line', label: 'Düz Yatay Çizgi' },
  { id: 'ring', label: 'Dairesel Çember' },
];

function clampLowThreshold(val) {
  const hasVal = val !== null && val !== undefined && val !== '';
  const n = hasVal ? Number(val) : NaN;
  return Number.isFinite(n) ? Math.max(1, Math.min(99, Math.round(n))) : 20;
}

const BatteryThresholdControl = React.memo(function BatteryThresholdControl({
  value,
  deviceName,
  onChange,
  glassOn,
  isDark,
  C,
  textColor,
  subColor,
}) {
  const safeVal = clampLowThreshold(value);
  const [draft, setDraft] = useState(String(safeVal));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(safeVal));
  }, [safeVal, focused]);

  const step = (delta) => {
    const next = clampLowThreshold(safeVal + delta);
    setDraft(String(next));
    onChange(next);
  };

  const handleChangeText = (txt) => {
    const digits = txt.replace(/[^0-9]/g, '').slice(0, 2);
    setDraft(digits);
    if (digits.length > 0) {
      const parsed = Number(digits);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 99) {
        onChange(Math.round(parsed));
      }
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const next = clampLowThreshold(draft);
    setDraft(String(next));
    if (next !== safeVal) onChange(next);
  };

  const btnBg = glassOn
    ? isDark
      ? 'rgba(255,255,255,0.10)'
      : 'rgba(15,23,42,0.08)'
    : C.key;
  const inputBg = glassOn
    ? isDark
      ? 'rgba(6,10,18,0.44)'
      : 'rgba(255,255,255,0.74)'
    : C.key;
  const borderCol = glassOn
    ? isDark
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(15,23,42,0.10)'
    : C.hairline || C.line;

  return (
    <View style={es.deviceThresholdRow}>
      <Text style={[es.deviceThresholdLabel, { color: subColor }]} numberOfLines={1}>
        Kırmızı eşik
      </Text>
      <View style={es.thresholdStepper}>
        <Pressable
          onPress={() => step(-1)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${deviceName} kırmızı eşiği azalt`}
          style={[es.thresholdBtn, { backgroundColor: btnBg, borderColor: borderCol }]}
        >
          <Ionicons name="remove" size={14} color={textColor} />
        </Pressable>
        <View style={[es.thresholdInputWrap, { backgroundColor: inputBg, borderColor: borderCol }]}>
          <TextInput
            value={draft}
            onFocus={() => setFocused(true)}
            onBlur={handleBlur}
            onChangeText={handleChangeText}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            accessibilityLabel={`${deviceName} kırmızı eşik yüzdesi`}
            style={[es.thresholdInput, { color: textColor }]}
          />
          <Text style={[es.thresholdPct, { color: subColor }]}>%</Text>
        </View>
        <Pressable
          onPress={() => step(1)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${deviceName} kırmızı eşiği artır`}
          style={[es.thresholdBtn, { backgroundColor: btnBg, borderColor: borderCol }]}
        >
          <Ionicons name="add" size={14} color={textColor} />
        </Pressable>
      </View>
    </View>
  );
});

let editorBatteryState = { battery: null, localBattery: null, hasBridge: false };
const editorBatteryListeners = new Set();

export function setWidgetEditorBatteryLive(battery, localBattery) {
  if (
    editorBatteryState.hasBridge &&
    editorBatteryState.battery === battery &&
    editorBatteryState.localBattery === localBattery
  ) {
    return;
  }
  editorBatteryState = { battery, localBattery, hasBridge: true };
  editorBatteryListeners.forEach((fn) => {
    try {
      fn(editorBatteryState);
    } catch (_e) {}
  });
}

function useEditorLiveBattery(propBattery, propLocalBattery) {
  const [bridge, setBridge] = useState(() => editorBatteryState);
  const [fallbackBattery, setFallbackBattery] = useState(() => getCachedBattery());
  const [fallbackLocal, setFallbackLocal] = useState({ supported: false, level: null, charging: false });

  useEffect(() => {
    setBridge(editorBatteryState);
    const onChange = (next) => setBridge(next);
    editorBatteryListeners.add(onChange);
    return () => editorBatteryListeners.delete(onChange);
  }, []);

  useEffect(() => {
    if (propBattery !== undefined || bridge.hasBridge) return undefined;
    return subscribeBattery(setFallbackBattery);
  }, [propBattery, bridge.hasBridge]);

  useEffect(() => {
    if (propLocalBattery !== undefined || bridge.hasBridge) return undefined;
    return subscribeLocalPhoneBattery(setFallbackLocal);
  }, [propLocalBattery, bridge.hasBridge]);

  const resolvedBattery =
    propBattery !== undefined ? propBattery : bridge.hasBridge ? bridge.battery : fallbackBattery;
  const resolvedLocal =
    propLocalBattery !== undefined ? propLocalBattery : bridge.hasBridge ? bridge.localBattery : fallbackLocal;

  return { liveBattery: resolvedBattery, liveLocalBattery: resolvedLocal };
}

export const BATTERY_HUB_WIDGET_DEF = {
  id: BATTERY_HUB_WIDGET_ID,
  title: 'Pil Merkezi',
  description: 'PC, telefon ve bağlı Bluetooth cihazlarının pil durumunu tek Bento kartında izleyin.',
  icon: 'battery-charging-outline',
  w: 2,
  h: 1,
  defaultSize: '2x1',
  sizes: ['0.5x0.5', '1x1', '2x1', '1x2', '2x2', '3x2', '4x1', '4x2'],
  group: 'PC',
  extra: true,
  defaultConfig: BATTERY_HUB_DEFAULT_CONFIG,
};

export function isBatteryHubWidget(id) {
  return id === 'batteryHub' || id === 'battery_hub';
}

function resolveWidgetDef(id) {
  const fromMap = widgetDef(id);
  if (fromMap) {
    if (isBatteryHubWidget(id)) {
      return {
        ...BATTERY_HUB_WIDGET_DEF,
        ...fromMap,
        description: fromMap.description || BATTERY_HUB_WIDGET_DEF.description,
        defaultSize: fromMap.defaultSize || `${fromMap.w}x${fromMap.h}`,
        defaultConfig: fromMap.defaultConfig || BATTERY_HUB_DEFAULT_CONFIG,
      };
    }
    return fromMap;
  }
  if (isBatteryHubWidget(id)) return BATTERY_HUB_WIDGET_DEF;
  return null;
}

const HOME_GRID_GAP = 12;
const HOME_GRID_PAD = 14;

function computeHomeWidgetRect(sizeStr, r) {
  const parts = String(sizeStr || '2x1').split('x').map(Number);
  const sw = Number.isFinite(parts[0]) && parts[0] > 0 ? parts[0] : 2;
  const sh = Number.isFinite(parts[1]) && parts[1] > 0 ? parts[1] : 1;
  const isLand = Boolean(r && r.isLandscape);
  const insets = (r && r.edgeInsets) || { top: 0, bottom: 0, left: 0, right: 0 };
  const containerWidth = Math.max(0, Math.round(((r && r.width) || 390) - insets.left - insets.right));
  const containerHeight = Math.max(0, Math.round(((r && r.height) || 844) - insets.top - insets.bottom));
  const topPad = isLand ? HOME_GRID_PAD : HOME_GRID_PAD + 22;
  const totalHalfCols = isLand
    ? containerWidth >= 1180
      ? 12
      : containerWidth >= 900
        ? 10
        : containerWidth >= 560
          ? 8
          : 6
    : containerWidth >= 760
      ? 8
      : containerWidth >= 520
        ? 6
        : 4;
  const usableWidth = Math.max(120, containerWidth - HOME_GRID_PAD * 2);
  const usableHeight = Math.max(120, containerHeight - topPad - HOME_GRID_PAD);
  const halfCellW = (usableWidth - (totalHalfCols - 1) * HOME_GRID_GAP) / totalHalfCols;
  const fitHalfH = usableHeight > 140 ? (usableHeight - 3 * HOME_GRID_GAP) / 4 : halfCellW;
  const halfCellH = isLand ? Math.min(halfCellW, Math.max(halfCellW * 0.78, fitHalfH)) : halfCellW;
  const gw = Math.min(totalHalfCols, Math.max(1, Math.round(sw * 2)));
  const gh = Math.max(1, Math.round(sh * 2));
  return {
    trueW: gw * halfCellW + (gw - 1) * HOME_GRID_GAP,
    trueH: gh * halfCellH + (gh - 1) * HOME_GRID_GAP,
    wUnits: gw / 2,
    hUnits: gh / 2,
  };
}

function buildPreviewStyles(C, shape, uiScale) {
  const f = fontOf(shape);
  const text = (o) => ({ ...o, ...f });
  return StyleSheet.create(scaleFonts({
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    rowC: { flexDirection: 'row', alignItems: 'center' },
    bigNum: text({ color: C.title, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6, includeFontPadding: false }),
    num: text({ color: C.title, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.3, includeFontPadding: false }),
    kicker: text({ color: C.artist, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9 }),
    subText: text({ color: C.sub, fontSize: 12.5, fontWeight: '500', fontVariant: ['tabular-nums'] }),
    tinyText: text({ color: C.artist, fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'] }),
    tinyLabel: text({ color: C.artist, fontSize: 10, fontWeight: '600', marginTop: 4, textAlign: 'center' }),
    tinyLabel2: text({ color: C.artist, fontSize: 10, fontWeight: '600', letterSpacing: 0.3 }),
    barLabel: text({ color: C.sub, fontSize: 12, fontWeight: '600', flexShrink: 1, marginRight: 6 }),
    barText: text({ color: C.title, fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] }),
  }, uiScale));
}

const BatteryHubPreview = React.memo(function BatteryHubPreview({
  cfg,
  compact = false,
  size,
  battery,
  localBattery,
}) {
  const theme = useTheme();
  const r = useResponsive();
  const { C, ACCENT, RED, shape, classicUi, isLight } = theme;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin === 'spider' || isKit(shape.skin)));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const { liveBattery, liveLocalBattery } = useEditorLiveBattery(battery, localBattery);
  const [stageSize, setStageSize] = useState({ w: compact ? 260 : 320, h: 0 });

  const previewSt = useMemo(() => buildPreviewStyles(C, shape, r.uiScale), [C, shape, r.uiScale]);
  const radius = shape && shape.pixel ? 0 : classicUi ? 20 : shape.card;
  const cardPad = classicUi ? 16 : 12;

  const frameMetrics = useMemo(() => {
    const effectiveSize = size || '2x1';
    const { trueW, trueH, wUnits, hUnits } = computeHomeWidgetRect(effectiveSize, r);
    const availW = Math.max(120, stageSize.w);
    const maxH = compact
      ? r.isLandscape
        ? Math.max(116, Math.min(148, Math.round(r.height * 0.34)))
        : Math.max(124, Math.min(168, Math.round(r.height * 0.22)))
      : r.isLandscape
        ? Math.max(156, Math.min(220, Math.round(r.height * 0.40)))
        : Math.max(180, Math.min(264, Math.round(r.height * 0.34)));
    const scale = Math.min(1, availW / trueW, maxH / trueH);
    const scaledW = Math.max(1, Math.round(trueW * scale));
    const scaledH = Math.max(1, Math.round(trueH * scale));
    return {
      trueW,
      trueH,
      wUnits,
      hUnits,
      scale,
      scaledW,
      scaledH,
    };
  }, [compact, size, stageSize.w, r]);

  return (
    <View
      onLayout={(e) => {
        const nw = Math.round(e.nativeEvent.layout.width);
        const nh = Math.round(e.nativeEvent.layout.height);
        if (nw > 40) {
          setStageSize((prev) => (shouldUpdateLayoutSize(prev, { w: nw, h: nh }, 2) ? { w: nw, h: nh } : prev));
        }
      }}
      style={es.previewStage}
    >
      <View
        style={{
          width: frameMetrics.scaledW,
          height: frameMetrics.scaledH,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={[
            es.previewFrame,
            {
              width: frameMetrics.trueW,
              height: frameMetrics.trueH,
              ...surface(theme, radius),
              backgroundColor: glassOn
                ? isDark
                  ? 'rgba(13,17,29,0.72)'
                  : 'rgba(241,245,255,0.76)'
                : C.card,
              ...(glassOn
                ? { borderWidth: 0 }
                : classicUi
                  ? { borderWidth: 1, borderColor: C.hairline || C.line }
                  : null),
              transform: [{ scale: frameMetrics.scale }],
            },
          ]}
        >
          {glassOn && !shape.pixel ? <GlassCardSheen radius={radius} isDark={isDark} /> : null}
          <View style={{ width: '100%', height: '100%', flex: 1, padding: cardPad, overflow: 'hidden' }}>
            <BatteryHub
              w={frameMetrics.trueW}
              h={frameMetrics.trueH}
              cardWidth={frameMetrics.trueW}
              cardHeight={frameMetrics.trueH}
              wUnits={frameMetrics.wUnits}
              hUnits={frameMetrics.hUnits}
              battery={liveBattery || undefined}
              localBattery={liveLocalBattery}
              cfg={cfg}
              preview
              st={previewSt}
              C={C}
              ACCENT={ACCENT}
              RED={RED}
              shape={shape}
              isLight={isLight}
            />
          </View>
        </View>
      </View>
    </View>
  );
});

const Sheet = React.memo(function Sheet({ title, onClose, children }) {
  const theme = useTheme();
  const r = useResponsive();
  const { C, ACCENT, shape, classicUi, isLight } = theme;
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const showSheen = glassOn && !shape.pixel;
  const font = fontOf(shape);
  const padH = Math.max(14, r.insets.left + 12, r.insets.right + 12);
  const padV = Math.max(14, r.insets.top + 8, r.insets.bottom + 8);
  const maxW = r.isLandscape ? Math.min(r.width - padH * 2, 680) : Math.min(r.width - padH * 2, 520);
  const maxH = r.height - padV * 2;
  const radius = glassOn ? 24 : (classicUi ? 20 : Math.min(shape.card, 24));
  const border = glassOn
    ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)')
    : (classicUi ? C.hairline : C.line);
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';
  const titleColor = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title;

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
        style={[
          es.dim,
          {
            paddingHorizontal: padH,
            paddingVertical: padV,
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
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            es.sheetShadow,
            { maxWidth: maxW, maxHeight: maxH, borderRadius: radius },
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
              es.sheet,
              glassOn
                ? [
                    { borderRadius: radius, backgroundColor: 'transparent' },
                    getLiquidGlassBorder(isDark),
                  ]
                : [
                    surface(theme, radius),
                    {
                      backgroundColor: classicUi ? C.card : C.bg,
                      borderColor: border,
                      borderWidth: 1,
                    },
                  ],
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
                      backgroundColor: isDark ? 'rgba(14,18,28,0.86)' : 'rgba(248,250,255,0.90)',
                    },
                  ]}
                />
                {showSheen ? <GlassCardSheen radius={radius} isDark={isDark} /> : null}
              </>
            ) : null}
            {!glassOn && shape.skin === 'spider' ? <SpiderTexture kind="card" seed="sheet" w={640} h={400} /> : null}
            {!glassOn && isKit(shape.skin) ? <SkinTexture kind="sheet" w={640} h={400} /> : null}
            {!glassOn && shape.pixel ? <PixelTexture kind="wood" seed="sheet" w={640} h={400} /> : null}

            <View style={[es.head, { borderBottomColor: border }]}>
              <Text style={[es.title, font, { color: titleColor, fontSize: r.fs(16.5, 15, 19) }]} numberOfLines={1}>
                {title}
              </Text>
              {glassOn ? (
                <Pressable
                  onPress={onClose}
                  hitSlop={6}
                  style={[
                    es.doneGlassOuter,
                    {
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
                      es.doneGlass,
                      {
                        backgroundColor: ACCENT,
                        borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                        borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                        borderRightColor: ACCENT,
                        borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
                      },
                    ]}
                  >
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
                      style={es.accentTopGlint}
                    />
                    <Text style={[es.doneText, font, { color: '#ffffff' }]}>Tamam</Text>
                  </View>
                </Pressable>
              ) : (
                <Pressable
                  onPress={onClose}
                  hitSlop={6}
                  style={[es.done, { backgroundColor: ACCENT, borderRadius: classicUi ? 12 : Math.min(shape.tile, 14) }]}
                >
                  <Text style={[es.doneText, font, { color: C.onAccent }]}>Tamam</Text>
                </Pressable>
              )}
            </View>
            <ScrollView
              contentContainerStyle={{ paddingBottom: 18, paddingHorizontal: 16 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const Chip = React.memo(function Chip({ label, on, onPress, badge, icon }) {
  const { C, ACCENT, shape, classicUi, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;

  if (glassOn) {
    const color = on ? '#ffffff' : (isDark ? '#f1f5f9' : '#0f172a');
    if (on) {
      return (
        <Pressable
          onPress={onPress}
          style={[
            es.chipGlassOuter,
            {
              shadowColor: ACCENT,
              shadowOpacity: isDark ? 0.52 : 0.30,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 3 },
              elevation: 6,
            },
          ]}
        >
          <View
            style={[
              es.chipGlassActive,
              {
                backgroundColor: ACCENT,
                borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                borderRightColor: ACCENT,
                borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
              },
            ]}
          >
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0.44)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
              locations={[0, 0.48, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.84)', 'rgba(255,255,255,0)']}
              locations={[0, 0.5, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={es.chipTopGlint}
            />
            {icon ? <View style={{ marginRight: 6 }}>{icon(color)}</View> : null}
            <Text style={[es.chipText, fontOf(shape), { color }]}>{badge ? `${badge}. ` : ''}{label}</Text>
          </View>
        </Pressable>
      );
    }

    return (
      <Pressable
        onPress={onPress}
        style={[
          es.chip,
          es.chipGlassIdle,
          getLiquidGlassBorder(isDark),
          {
            backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.72)',
          },
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={
            isDark
              ? ['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0)']
              : ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0)']
          }
          locations={[0, 0.48, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          pointerEvents="none"
          colors={
            isDark
              ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.44)', 'rgba(255,255,255,0)']
              : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']
          }
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={es.chipTopGlint}
        />
        {icon ? <View style={{ marginRight: 6 }}>{icon(color)}</View> : null}
        <Text style={[es.chipText, fontOf(shape), { color }]}>{badge ? `${badge}. ` : ''}{label}</Text>
      </Pressable>
    );
  }

  const color = on ? C.onAccent : C.text;
  return (
    <Pressable
      onPress={onPress}
      style={[
        es.chip,
        {
          borderRadius: classicUi ? 999 : Math.min(shape.tile, 14),
          backgroundColor: on ? ACCENT : C.subtle,
          borderWidth: classicUi || shape.fx === 'classic' ? 1 : 0,
          borderColor: on ? ACCENT : (classicUi ? C.hairline : C.line),
        },
      ]}
    >
      {icon ? <View style={{ marginRight: 6 }}>{icon(color)}</View> : null}
      <Text style={[es.chipText, fontOf(shape), { color }]}>{badge ? `${badge}. ` : ''}{label}</Text>
    </Pressable>
  );
});

function GlassInput({ style, ...props }) {
  const { C, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;

  if (!glassOn) {
    return (
      <TextInput
        {...props}
        placeholderTextColor={C.dim}
        style={[es.input, { color: C.title, borderColor: C.line, backgroundColor: C.key }, style]}
      />
    );
  }

  return (
    <View
      style={[
        es.inputGlassWrap,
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
        style={es.inputTopGlint}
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
        style={es.inputBottomGlint}
      />
      <TextInput
        {...props}
        placeholderTextColor={isDark ? 'rgba(148,163,184,0.68)' : 'rgba(71,85,105,0.58)'}
        style={[es.inputGlassText, { color: isDark ? '#f8fafc' : '#0f172a' }, style]}
      />
    </View>
  );
}

function Section({ title, hint, children }) {
  const { C, ACCENT, shape, classicUi, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;

  if (glassOn) {
    return (
      <View style={{ marginTop: 14 }}>
        <Text style={[es.section, { color: isDark ? 'rgba(203,213,225,0.78)' : 'rgba(51,65,85,0.78)', marginLeft: 2 }]}>
          {title}
        </Text>
        {hint ? (
          <Text style={[es.hint, { color: isDark ? 'rgba(148,163,184,0.82)' : 'rgba(71,85,105,0.78)', marginLeft: 2 }]}>
            {hint}
          </Text>
        ) : null}
        <View
          style={[
            es.wrap,
            es.sectionGlassCard,
            getLiquidGlassBorder(isDark),
            {
              backgroundColor: isDark ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.62)',
            },
          ]}
        >
          {!shape.pixel ? <GlassCardSheen radius={16} isDark={isDark} /> : null}
          {children}
        </View>
      </View>
    );
  }

  if (classicUi) {
    return (
      <View style={{ marginTop: 14 }}>
        <Text style={[es.section, { color: C.artist, marginLeft: 2 }]}>{title}</Text>
        {hint ? <Text style={[es.hint, { color: C.artist, marginLeft: 2 }]}>{hint}</Text> : null}
        <View style={[es.wrap, { marginTop: 8, padding: 12, paddingBottom: 4, borderRadius: 16, borderWidth: 1, borderColor: C.hairline, backgroundColor: C.subtle }]}>
          {children}
        </View>
      </View>
    );
  }
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[es.section, fontOf(shape), { color: ACCENT }]}>{title}</Text>
      {hint ? <Text style={[es.hint, { color: C.artist }]}>{hint}</Text> : null}
      <View style={es.wrap}>{children}</View>
    </View>
  );
}

const toggleIn = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export const WidgetOptions = React.memo(function WidgetOptions({
  id,
  settings,
  update,
  catalog,
  renderIcon,
  onClose,
  battery,
  localBattery,
}) {
  const theme = useTheme();
  const { C, shape, isLight } = theme;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const { liveBattery, liveLocalBattery } = useEditorLiveBattery(battery, localBattery);
  const def = resolveWidgetDef(id);
  const cur = useMemo(() => {
    if (widgetDef(id)) return sizeOf(id, settings.widgetSizes);
    if (isBatteryHubWidget(id)) {
      const v = settings.widgetSizes && settings.widgetSizes[id];
      if (v && BATTERY_HUB_WIDGET_DEF.sizes.includes(v)) {
        const [w, h] = v.split('x').map(Number);
        return { w, h };
      }
      return { w: BATTERY_HUB_WIDGET_DEF.w, h: BATTERY_HUB_WIDGET_DEF.h };
    }
    return { w: 1, h: 1 };
  }, [id, settings.widgetSizes]);
  const set = (key, value) => update((p) => ({ ...p, [key]: typeof value === 'function' ? value(p[key]) : value }));
  const isBatteryHub = isBatteryHubWidget(id);
  const bhCfg = useMemo(() => {
    const raw = (settings && settings.batteryHub) || {};
    return {
      ...BATTERY_HUB_DEFAULT_CONFIG,
      ...raw,
      devicePrefs:
        raw && raw.devicePrefs && typeof raw.devicePrefs === 'object' && !Array.isArray(raw.devicePrefs)
          ? raw.devicePrefs
          : {},
    };
  }, [settings]);
  const setBh = (fn) =>
    set('batteryHub', (prev) => fn({ ...BATTERY_HUB_DEFAULT_CONFIG, ...(prev || {}) }));
  const updateBhDevicePref = (dev, patch) => {
    setBh((prev) => {
      const prevPrefs =
        prev && prev.devicePrefs && typeof prev.devicePrefs === 'object' && !Array.isArray(prev.devicePrefs)
          ? prev.devicePrefs
          : {};
      const curPref = prevPrefs[dev.id] && typeof prevPrefs[dev.id] === 'object' ? prevPrefs[dev.id] : {};
      return {
        ...prev,
        devicePrefs: {
          ...prevPrefs,
          [dev.id]: {
            hidden: typeof patch.hidden === 'boolean' ? patch.hidden : Boolean(curPref.hidden),
            alias: typeof patch.alias === 'string' ? patch.alias : typeof curPref.alias === 'string' ? curPref.alias : '',
            lastName: dev.originalName || curPref.lastName || '',
            category: dev.category || curPref.category || '',
            transport: dev.transport || curPref.transport || '',
            lowThreshold:
              patch.lowThreshold !== undefined
                ? clampLowThreshold(patch.lowThreshold)
                : clampLowThreshold(curPref.lowThreshold),
          },
        },
      };
    });
  };
  const [previewSize, setPreviewSize] = useState(() => `${cur.w}x${cur.h}`);

  useEffect(() => {
    setPreviewSize(`${cur.w}x${cur.h}`);
  }, [id, cur.w, cur.h]);

  const removeBhDevicePref = (devId) => {
    setBh((prev) => {
      const prevPrefs =
        prev && prev.devicePrefs && typeof prev.devicePrefs === 'object' && !Array.isArray(prev.devicePrefs)
          ? prev.devicePrefs
          : {};
      if (!Object.prototype.hasOwnProperty.call(prevPrefs, devId)) return prev;
      const nextPrefs = { ...prevPrefs };
      delete nextPrefs[devId];
      return {
        ...prev,
        devicePrefs: nextPrefs,
      };
    });
  };

  const mergedBatteryDevices = useMemo(() => {
    if (!isBatteryHub) return [];
    const prefs = bhCfg.devicePrefs || {};
    const list = [];
    const seen = new Set();
    const activeNames = new Set();

    const registerActiveName = (name, online) => {
      if (!online) return;
      const norm = String(name || '').trim().toLowerCase();
      if (norm) activeNames.add(norm);
    };

    const pcOnline = Boolean(liveBattery && (liveBattery.ok || (liveBattery.pc && liveBattery.pc.status !== 'unavailable')));
    const pcLevel =
      liveBattery && liveBattery.pc && typeof liveBattery.pc.level === 'number' && Number.isFinite(liveBattery.pc.level)
        ? Math.round(liveBattery.pc.level)
        : null;
    const pcCategory =
      liveBattery && liveBattery.pc && liveBattery.pc.hasBattery
        ? 'pc_laptop'
        : (prefs.pc && prefs.pc.category) || 'pc_desktop';
    const pcOriginalName = (prefs.pc && prefs.pc.lastName) || 'PC';
    list.push({
      id: 'pc',
      originalName: pcOriginalName,
      category: pcCategory,
      transport: 'pc',
      online: pcOnline,
      level: pcLevel,
    });
    seen.add('pc');
    registerActiveName(pcOriginalName, pcOnline);

    const phoneSupported = Boolean(liveLocalBattery && liveLocalBattery.supported);
    if (phoneSupported || Object.prototype.hasOwnProperty.call(prefs, 'phone')) {
      const phoneLevel =
        phoneSupported && typeof liveLocalBattery.level === 'number' && Number.isFinite(liveLocalBattery.level)
          ? Math.round(liveLocalBattery.level)
          : null;
      const phoneOriginalName =
        (phoneSupported && liveLocalBattery.name) ||
        (prefs.phone && prefs.phone.lastName) ||
        (Platform.OS === 'ios' ? 'iPhone' : 'Telefon');
      list.push({
        id: 'phone',
        originalName: phoneOriginalName,
        category: 'phone',
        transport: 'local',
        online: phoneSupported,
        level: phoneLevel,
      });
      seen.add('phone');
      registerActiveName(phoneOriginalName, phoneSupported);
    }

    const rawDevices = liveBattery && Array.isArray(liveBattery.devices) ? liveBattery.devices : [];
    for (let i = 0; i < rawDevices.length; i += 1) {
      const d = rawDevices[i];
      if (!d || typeof d !== 'object') continue;
      const devId = typeof d.id === 'string' && d.id.trim() ? d.id.trim() : '';
      if (!devId || seen.has(devId)) continue;
      seen.add(devId);
      const lvl =
        typeof d.level === 'number' && Number.isFinite(d.level) && d.status !== 'unavailable'
          ? Math.round(d.level)
          : null;
      const devName = d.name || (prefs[devId] && prefs[devId].lastName) || 'Bağlı Cihaz';
      const isOnline = d.connected !== false;
      list.push({
        id: devId,
        originalName: devName,
        category: d.category || (prefs[devId] && prefs[devId].category) || 'peripheral',
        transport: d.transport || (prefs[devId] && prefs[devId].transport) || 'other',
        online: isOnline,
        level: lvl,
      });
      registerActiveName(devName, isOnline);
    }

    Object.entries(prefs).forEach(([prefId, pref]) => {
      if (!prefId || seen.has(prefId)) return;
      seen.add(prefId);
      const item = pref && typeof pref === 'object' ? pref : {};
      const normName = String(item.lastName || '').trim().toLowerCase();
      if (normName && activeNames.has(normName)) return;
      list.push({
        id: prefId,
        originalName: item.lastName || prefId,
        category: item.category || (prefId === 'phone' ? 'phone' : prefId === 'pc' ? 'pc_desktop' : 'peripheral'),
        transport: item.transport || 'other',
        online: false,
        level: null,
      });
    });

    return list;
  }, [isBatteryHub, liveBattery, liveLocalBattery, bhCfg.devicePrefs]);
  const isSc = isShortcutWidget(id);
  const isCustomSc = isSc && id !== 'shortcut';
  const scCfg = isCustomSc
    ? ((settings.shortcutsMap && settings.shortcutsMap[id]) || { type: 'cmd', target: '', cmd: null, macroId: null, label: '', icon: '', customIcon: '', toggleMode: false, continuousRepeat: false })
    : settings.shortcut;
  const setSc = (fn) => {
    if (!isCustomSc) {
      set('shortcut', fn);
      return;
    }
    update((p) => {
      const prev = (p.shortcutsMap && p.shortcutsMap[id]) || { type: 'cmd', target: '', cmd: null, macroId: null, label: '', icon: '', customIcon: '', toggleMode: false, continuousRepeat: false };
      return { ...p, shortcutsMap: { ...(p.shortcutsMap || {}), [id]: fn(prev) } };
    });
  };
  const [date, setDate] = useState(settings.countdown.date);
  const [cat, setCat] = useState(catalog[0] ? catalog[0].key : '');
  const [macros, setMacros] = useState(() => getCachedMacros());

  useEffect(() => subscribeMacros(setMacros), []);

  const metrics = settings.perf.metrics;
  const moveMetric = (m, d) =>
    set('perf', (p) => {
      const a = [...p.metrics];
      const i = a.indexOf(m);
      const j = i + d;
      if (i < 0 || j < 0 || j >= a.length) return p;
      [a[i], a[j]] = [a[j], a[i]];
      return { ...p, metrics: a };
    });

  const groups = useMemo(
    () => METRICS.reduce((g, m) => ((g[m.group] = g[m.group] || []).push(m), g), {}),
    []
  );
  const items = (catalog.find((c) => c.key === cat) || { items: [] }).items;

  if (!def) return null;

  const glassTitleColor = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title;
  const glassSubColor = glassOn ? (isDark ? 'rgba(203,213,225,0.74)' : 'rgba(71,85,105,0.76)') : C.sub;
  const orderSheenColors = isDark
    ? ['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0)'];

  return (
    <Sheet title={def.title} onClose={onClose}>
      <Section title="BOYUT" hint="Genişlik × yükseklik (ızgara hücresi)">
        {def.sizes.map((s) => (
          <Chip key={s} label={s.replace('x', ' × ')} on={`${cur.w}x${cur.h}` === s} onPress={() => set('widgetSizes', (p) => ({ ...p, [id]: s }))} />
        ))}
      </Section>

      {id === 'clock' && (
        <>
          <Section title="SAAT ÇEŞİDİ">
            {CLOCK_STYLES.map((c) => (
              <Chip key={c.id} label={c.title} on={settings.clock.style === c.id} onPress={() => set('clock', (p) => ({ ...p, style: c.id }))} />
            ))}
          </Section>
          <Section title="SEÇENEKLER">
            <Chip label="24 saat" on={settings.clock.h24} onPress={() => set('clock', (p) => ({ ...p, h24: !p.h24 }))} />
            <Chip label="Saniye" on={settings.clock.seconds} onPress={() => set('clock', (p) => ({ ...p, seconds: !p.seconds }))} />
          </Section>
        </>
      )}

      {id === 'perf' && (
        <>
          {metrics.length > 0 && (
            <Section title={`SIRALAMA (${metrics.length})`} hint="Oklarla sırayı değiştirin. Sığmayanlar için widget’ı büyütün.">
              {metrics.map((m, i) => (
                <View
                  key={m}
                  style={[
                    es.orderRow,
                    glassOn
                      ? [
                          es.orderRowGlass,
                          getLiquidGlassBorder(isDark),
                          {
                            backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.72)',
                          },
                        ]
                      : { backgroundColor: C.subtle, borderColor: C.line },
                  ]}
                >
                  {glassOn ? (
                    <LinearGradient
                      pointerEvents="none"
                      colors={orderSheenColors}
                      locations={[0, 0.48, 1]}
                      start={{ x: 0.5, y: 0 }}
                      end={{ x: 0.5, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <Pressable onPress={() => moveMetric(m, -1)} style={es.arrow}>
                    <Ionicons name="chevron-back" size={16} color={glassSubColor} />
                  </Pressable>
                  <Text style={[es.chipText, { color: glassTitleColor }]}>{i + 1}. {METRIC_MAP[m].label}</Text>
                  <Pressable onPress={() => moveMetric(m, 1)} style={es.arrow}>
                    <Ionicons name="chevron-forward" size={16} color={glassSubColor} />
                  </Pressable>
                </View>
              ))}
            </Section>
          )}
          <Section title="HIZLI SEÇİM">
            <Chip label="Tümü" on={metrics.length === METRICS.length} onPress={() => set('perf', (p) => ({ ...p, metrics: METRICS.map((m) => m.id) }))} />
            <Chip label="Sıcaklıklar" onPress={() => set('perf', (p) => ({ ...p, metrics: METRICS.filter((m) => /Temp|gpuHot/.test(m.id)).map((m) => m.id) }))} />
            <Chip label="Temizle" onPress={() => set('perf', (p) => ({ ...p, metrics: [] }))} />
          </Section>
          {Object.entries(groups).map(([name, list]) => (
            <Section key={name} title={name.toLocaleUpperCase('tr')}>
              {list.map((m) => (
                <Chip key={m.id} label={m.label} on={metrics.includes(m.id)} onPress={() => set('perf', (p) => ({ ...p, metrics: toggleIn(p.metrics, m.id) }))} />
              ))}
            </Section>
          ))}
          <Section title="GRAFİK" hint="Grafik, yüksekliği 2 veya daha fazla olan boyutlarda görünür.">
            {[['none', 'Kapalı'], ['cores', 'Çekirdekler'], ...['cpu', 'cpuTemp', 'ram', 'gpu', 'gpuTemp', 'netDown', 'netUp', 'diskActive', 'ping'].map((m) => [m, METRIC_MAP[m].label])].map(([v, label]) => (
              <Chip key={v} label={label} on={settings.perf.chart === v} onPress={() => set('perf', (p) => ({ ...p, chart: v }))} />
            ))}
          </Section>
        </>
      )}

      {id === 'world' && (
        <Section title="ŞEHİRLER" hint="Seçim sırasına göre dizilir. * işareti farklı günü gösterir.">
          {WORLD_CITIES.map((c) => (
            <Chip key={c.id} label={c.title} badge={settings.world.indexOf(c.id) + 1 || null} on={settings.world.includes(c.id)} onPress={() => set('world', (p) => toggleIn(p, c.id))} />
          ))}
        </Section>
      )}

      {id === 'countdown' && (
        <Section title="HEDEF" hint="Tarihi YYYY-AA-GG biçiminde yazın (örn. 2027-06-15). Boş bırakırsanız yılbaşına sayar.">
          <GlassInput
            value={settings.countdown.label}
            onChangeText={(v) => set('countdown', (p) => ({ ...p, label: v }))}
            placeholder="Başlık (örn. Tatil)"
            maxLength={24}
          />
          <GlassInput
            value={date}
            onChangeText={(v) => {
              setDate(v);
              if (v === '' || /^\d{4}-\d{1,2}-\d{1,2}$/.test(v)) set('countdown', (p) => ({ ...p, date: v }));
            }}
            placeholder="YYYY-AA-GG"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
        </Section>
      )}

      {isSc && (
        <>
          <Section title="TÜR">
            <Chip
              label="Komut"
              on={scCfg.type !== 'open_target' && scCfg.type !== 'macro'}
              onPress={() => setSc((p) => ({ ...p, type: 'cmd' }))}
            />
            <Chip
              label="Dosya / Klasör / URL Aç"
              on={scCfg.type === 'open_target'}
              icon={(color) => <Ionicons name="open-outline" size={15} color={color} />}
              onPress={() => setSc((p) => ({ ...p, type: 'open_target' }))}
            />
            <Chip
              label="Makro"
              on={scCfg.type === 'macro'}
              icon={(color) => <Ionicons name="git-network-outline" size={15} color={color} />}
              onPress={() => setSc((p) => ({ ...p, type: 'macro' }))}
            />
          </Section>
          {scCfg.type === 'open_target' ? (
            <Section title="HEDEF" hint="Web adresi (http://, https://) veya dosya/klasör yolu.">
              <GlassInput
                value={scCfg.target || ''}
                onChangeText={(v) => setSc((p) => ({ ...p, target: v }))}
                placeholder="https://chatgpt.com veya C:\Klasör"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={500}
              />
            </Section>
          ) : scCfg.type === 'macro' ? (
            (() => {
              const selectedMacro = macros.find((m) => m.id === scCfg.macroId);
              const isInfiniteMacro = Boolean(
                selectedMacro &&
                  (selectedMacro.repeatInfinite ||
                    (Array.isArray(selectedMacro.nodes) &&
                      selectedMacro.nodes.some((n) => n.type === 'loop' && Boolean(n.params && n.params.infinite))))
              );
              return (
                <>
                  <Section title="MAKRO" hint="Widget’a dokununca seçtiğiniz Blueprint akış makrosu hemen çalışır.">
                    {macros.length === 0 ? (
                      <Text style={[es.hint, { color: glassSubColor, marginBottom: 8 }]}>
                        Henüz kayıtlı makro yok. Ana ekrandaki Makrolar butonundan yeni bir makro oluşturun.
                      </Text>
                    ) : (
                      macros.map((m) => {
                        const mInf = Boolean(
                          m.repeatInfinite ||
                            (Array.isArray(m.nodes) && m.nodes.some((n) => n.type === 'loop' && Boolean(n.params && n.params.infinite)))
                        );
                        return (
                          <Chip
                            key={m.id}
                            label={m.name}
                            on={scCfg.macroId === m.id}
                            icon={(color) => <Ionicons name={m.icon || 'git-network-outline'} size={15} color={color} />}
                            onPress={() =>
                              setSc((p) => ({
                                ...p,
                                macroId: m.id,
                                ...(mInf ? {} : { toggleMode: false, continuousRepeat: false }),
                              }))
                            }
                          />
                        );
                      })
                    )}
                  </Section>
                  {isInfiniteMacro && (
                    <Section title="ÇALIŞMA MODU">
                      <View
                        style={[
                          es.switchRow,
                          glassOn
                            ? [
                                es.switchRowGlass,
                                getLiquidGlassBorder(isDark, scCfg.toggleMode ? theme.ACCENT : undefined),
                                {
                                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                                },
                              ]
                            : { backgroundColor: C.subtle, borderColor: scCfg.toggleMode ? theme.ACCENT : C.line },
                        ]}
                      >
                        {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={[es.chipText, { color: glassTitleColor }]}>Aç / Kapat (Toggle) Modu</Text>
                          <Text style={[es.hint, { color: glassSubColor }]}>İlk dokunuşta başlatır, ikinci dokunuşta durdurur.</Text>
                        </View>
                        <Switch
                          value={Boolean(scCfg.toggleMode)}
                          onValueChange={(val) =>
                            setSc((p) => ({ ...p, toggleMode: val, ...(val ? {} : { continuousRepeat: false }) }))
                          }
                          trackColor={{
                            false: glassOn ? (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)') : C.line,
                            true: theme.ACCENT,
                          }}
                          thumbColor="#ffffff"
                        />
                      </View>
                      {Boolean(scCfg.toggleMode) && (
                        <View
                          style={[
                            es.switchRow,
                            glassOn
                              ? [
                                  es.switchRowGlass,
                                  getLiquidGlassBorder(isDark, scCfg.continuousRepeat ? theme.ACCENT : undefined),
                                  {
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                                  },
                                ]
                              : { backgroundColor: C.subtle, borderColor: scCfg.continuousRepeat ? theme.ACCENT : C.line },
                          ]}
                        >
                          {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
                          <View style={{ flex: 1, marginRight: 10 }}>
                            <Text style={[es.chipText, { color: glassTitleColor }]}>Kapatılana Kadar Tekrarla (∞)</Text>
                            <Text style={[es.hint, { color: glassSubColor }]}>Makroyu ve içindeki döngüyü durdurana kadar tekrarlar.</Text>
                          </View>
                          <Switch
                            value={Boolean(scCfg.continuousRepeat)}
                            onValueChange={(val) => setSc((p) => ({ ...p, continuousRepeat: val }))}
                            trackColor={{
                              false: glassOn ? (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)') : C.line,
                              true: theme.ACCENT,
                            }}
                            thumbColor="#ffffff"
                          />
                        </View>
                      )}
                    </Section>
                  )}
                </>
              );
            })()
          ) : (
            <>
              <Section title="KOMUT KATEGORİSİ">
                {catalog.map((c) => (
                  <Chip key={c.key} label={c.title} on={cat === c.key} onPress={() => setCat(c.key)} />
                ))}
              </Section>
              <Section title="KOMUT" hint="Widget’a dokununca seçtiğiniz komut hemen çalışır.">
                {items.map((it) => (
                  <Chip
                    key={it.id}
                    label={it.label}
                    on={scCfg.cmd === it.id}
                    icon={(color) => renderIcon(it, 15, color)}
                    onPress={() => setSc((p) => ({ ...p, cmd: it.id }))}
                  />
                ))}
              </Section>
            </>
          )}
          <Section
            title="ETİKET"
            hint={
              scCfg.type === 'open_target'
                ? 'Widget üzerinde görünecek ad.'
                : scCfg.type === 'macro'
                  ? 'Boş bırakırsanız makronun adı kullanılır.'
                  : 'Boş bırakırsanız komutun adı kullanılır.'
            }
          >
            <GlassInput
              value={scCfg.label}
              onChangeText={(v) => setSc((p) => ({ ...p, label: v }))}
              placeholder="Özel etiket"
              maxLength={18}
            />
          </Section>
          <Section title="SİMGE VE GÖRSEL">
            <IconImagePicker
              icon={scCfg.icon || ''}
              customIcon={scCfg.customIcon || ''}
              onChangeIcon={(nextIcon) => setSc((p) => ({ ...p, icon: nextIcon }))}
              onChangeCustomIcon={(nextCustom) => setSc((p) => ({ ...p, customIcon: nextCustom }))}
              theme={theme}
              defaultLabel={
                scCfg.type === 'open_target'
                  ? 'Varsayılan simge'
                  : scCfg.type === 'macro'
                    ? 'Makronun simgesi'
                    : 'Komutun simgesi'
              }
            />
          </Section>
        </>
      )}

      {id === 'shortcuts' && (
        <>
          <Section title={`KOMUT SEÇ (${settings.favorites.length} seçili)`}>
            {catalog.map((c) => (
              <Chip key={c.key} label={c.title} on={cat === c.key} onPress={() => setCat(c.key)} />
            ))}
          </Section>
          <Section title="KOMUTLAR" hint="Numara, widget’taki sırayı gösterir.">
            {items.map((it) => (
              <Chip
                key={it.id}
                label={it.label}
                badge={settings.favorites.indexOf(it.id) + 1 || null}
                on={settings.favorites.includes(it.id)}
                icon={(color) => renderIcon(it, 15, color)}
                onPress={() => set('favorites', (p) => toggleIn(p, it.id))}
              />
            ))}
          </Section>
        </>
      )}

      {isBatteryHub && (
        <>
          <Section title="ÖNİZLEME" hint="Boyut seçimi yalnızca önizlemeyi değiştirir, ana ekranı etkilemez.">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={es.previewSizeScroll}
              contentContainerStyle={es.previewSizeRow}
            >
              {def.sizes.map((s) => {
                const active = previewSize === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => setPreviewSize(s)}
                    accessibilityRole="button"
                    accessibilityLabel={`Önizleme boyutu: ${s.replace('x', ' × ')}`}
                    accessibilityState={{ selected: active }}
                    style={[
                      es.previewSizeChip,
                      active
                        ? {
                            backgroundColor: theme.ACCENT,
                            borderColor: theme.ACCENT,
                          }
                        : glassOn
                          ? {
                              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                              borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)',
                            }
                          : {
                              backgroundColor: C.subtle,
                              borderColor: C.hairline || C.line,
                            },
                    ]}
                  >
                    <Text
                      style={[
                        es.previewSizeChipText,
                        fontOf(shape),
                        {
                          color: active ? (glassOn ? '#ffffff' : C.onAccent) : glassTitleColor,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {s.replace('x', ' × ')}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <BatteryHubPreview cfg={bhCfg} size={previewSize} battery={liveBattery} localBattery={liveLocalBattery} />
          </Section>
          <Section title="YENİLEME SIKLIĞI" hint="Pil verilerinin otomatik güncellenme aralığı.">
            {BATTERY_REFRESH_PRESETS.map((preset) => (
              <Chip
                key={preset.sec}
                label={preset.label}
                on={bhCfg.refreshIntervalSec === preset.sec}
                onPress={() => setBh((p) => ({ ...p, refreshIntervalSec: preset.sec }))}
              />
            ))}
          </Section>
          <Section title="GÖRÜNÜM BİÇİMİ" hint="Kart üzerinde pil bilgisinin nasıl gösterileceğini seçin.">
            <View
              style={[
                es.segRail,
                glassOn
                  ? [
                      getLiquidGlassBorder(isDark),
                      {
                        backgroundColor: isDark ? 'rgba(6,10,18,0.44)' : 'rgba(15,23,42,0.06)',
                      },
                    ]
                  : {
                      backgroundColor: C.subtle,
                      borderWidth: 1,
                      borderColor: C.hairline || C.line,
                    },
              ]}
            >
              {BATTERY_DISPLAY_MODES.map((mode) => {
                const active = bhCfg.displayMode === mode.id;
                return (
                  <Pressable
                    key={mode.id}
                    onPress={() => setBh((p) => ({ ...p, displayMode: mode.id }))}
                    accessibilityRole="button"
                    accessibilityLabel={`Görünüm biçimi: ${mode.label}`}
                    accessibilityState={{ selected: active }}
                    style={[
                      es.segItem,
                      active && {
                        backgroundColor: theme.ACCENT,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        es.segText,
                        fontOf(shape),
                        {
                          color: active ? (glassOn ? '#ffffff' : C.onAccent) : glassTitleColor,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {mode.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Section>
          {bhCfg.displayMode === 'bar' ? (
            <Section title="DOLUM STİLİ" hint="Dolum çubuğu görünümünün stilini seçin.">
              <View
                style={[
                  es.segRail,
                  glassOn
                    ? [
                        getLiquidGlassBorder(isDark),
                        {
                          backgroundColor: isDark ? 'rgba(6,10,18,0.44)' : 'rgba(15,23,42,0.06)',
                        },
                      ]
                    : {
                        backgroundColor: C.subtle,
                        borderWidth: 1,
                        borderColor: C.hairline || C.line,
                      },
                ]}
              >
                {BATTERY_BAR_STYLES.map((styleOpt) => {
                  const active = (bhCfg.barStyle || 'line') === styleOpt.id;
                  return (
                    <Pressable
                      key={styleOpt.id}
                      onPress={() => setBh((p) => ({ ...p, barStyle: styleOpt.id }))}
                      accessibilityRole="button"
                      accessibilityLabel={`Dolum stili: ${styleOpt.label}`}
                      accessibilityState={{ selected: active }}
                      style={[
                        es.segItem,
                        active && {
                          backgroundColor: theme.ACCENT,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          es.segText,
                          fontOf(shape),
                          {
                            color: active ? (glassOn ? '#ffffff' : C.onAccent) : glassTitleColor,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {styleOpt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Section>
          ) : null}
          <Section
            title="CİHAZLAR (GİZLE / YENİDEN ADLANDIR)"
            hint="Gizlenen, yeniden adlandırılan veya kırmızı eşiği ayarlanan cihazlar bağlantı kopsa bile hatırlanır."
          >
            {mergedBatteryDevices.map((dev) => {
              const pref = (bhCfg.devicePrefs && bhCfg.devicePrefs[dev.id]) || {};
              const isVisible = pref.hidden !== true;
              const aliasVal = typeof pref.alias === 'string' ? pref.alias : '';
              const thresholdVal = clampLowThreshold(pref.lowThreshold);
              const statusSub = !dev.online
                ? 'Bağlı değil'
                : dev.level !== null
                  ? `Bağlı · ${dev.level}%`
                  : 'Bağlı';
              return (
                <View
                  key={dev.id}
                  style={[
                    es.deviceCard,
                    glassOn
                      ? [
                          es.switchRowGlass,
                          getLiquidGlassBorder(isDark),
                          {
                            backgroundColor: isDark ? 'rgba(255,255,255,0.075)' : 'rgba(255,255,255,0.72)',
                          },
                        ]
                      : {
                          backgroundColor: C.subtle,
                          borderColor: C.hairline || C.line,
                        },
                  ]}
                >
                  {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
                  <View style={es.deviceHead}>
                    <View
                      style={[
                        es.deviceIconBox,
                        {
                          backgroundColor: glassOn
                            ? isDark
                              ? 'rgba(255,255,255,0.09)'
                              : 'rgba(15,23,42,0.06)'
                            : C.key,
                        },
                      ]}
                    >
                      <BatteryDeviceGlyph
                        category={dev.category}
                        transport={dev.transport}
                        size={16}
                        color={dev.online ? (isVisible ? theme.ACCENT : glassSubColor) : C.dim}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                      <Text
                        style={[
                          es.chipText,
                          { color: dev.online ? glassTitleColor : glassSubColor },
                        ]}
                        numberOfLines={1}
                      >
                        {dev.originalName}
                      </Text>
                      <Text
                        style={[
                          es.hint,
                          {
                            color: dev.online ? glassSubColor : C.dim,
                            marginTop: 1,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {statusSub}
                      </Text>
                    </View>
                    {!dev.online ? (
                      <Pressable
                        onPress={() => removeBhDevicePref(dev.id)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Kayıtlı cihazı sil"
                        style={[
                          es.deviceRemoveBtn,
                          {
                            backgroundColor: glassOn
                              ? isDark
                                ? 'rgba(239,68,68,0.16)'
                                : 'rgba(239,68,68,0.10)'
                              : C.key,
                          },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={15} color={theme.RED || '#EF4444'} />
                      </Pressable>
                    ) : null}
                    <Switch
                      value={isVisible}
                      onValueChange={(val) => updateBhDevicePref(dev, { hidden: !val })}
                      accessibilityLabel={`${dev.originalName} görünürlüğü`}
                      trackColor={{
                        false: glassOn ? (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)') : C.line,
                        true: theme.ACCENT,
                      }}
                      thumbColor="#ffffff"
                    />
                  </View>
                  <View style={es.deviceAliasRow}>
                    <TextInput
                      value={aliasVal}
                      onChangeText={(txt) => updateBhDevicePref(dev, { alias: txt })}
                      placeholder={dev.originalName}
                      placeholderTextColor={
                        glassOn
                          ? isDark
                            ? 'rgba(148,163,184,0.62)'
                            : 'rgba(71,85,105,0.52)'
                          : C.dim
                      }
                      maxLength={40}
                      accessibilityLabel={`${dev.originalName} özel adı`}
                      style={[
                        es.deviceAliasInput,
                        glassOn
                          ? {
                              color: isDark ? '#f8fafc' : '#0f172a',
                              backgroundColor: isDark ? 'rgba(6,10,18,0.44)' : 'rgba(255,255,255,0.74)',
                              borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)',
                            }
                          : {
                              color: C.title,
                              backgroundColor: C.key,
                              borderColor: C.hairline || C.line,
                            },
                      ]}
                    />
                    {aliasVal.length > 0 ? (
                      <Pressable
                        onPress={() => updateBhDevicePref(dev, { alias: '' })}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`${dev.originalName} özel adını temizle`}
                        style={[
                          es.deviceClearBtn,
                          {
                            backgroundColor: glassOn
                              ? isDark
                                ? 'rgba(255,255,255,0.10)'
                                : 'rgba(15,23,42,0.08)'
                              : C.key,
                          },
                        ]}
                      >
                        <Ionicons name="close" size={14} color={glassSubColor} />
                      </Pressable>
                    ) : null}
                  </View>
                  <BatteryThresholdControl
                    value={thresholdVal}
                    deviceName={dev.originalName}
                    onChange={(nextThreshold) => updateBhDevicePref(dev, { lowThreshold: nextThreshold })}
                    glassOn={glassOn}
                    isDark={isDark}
                    C={C}
                    textColor={glassTitleColor}
                    subColor={glassSubColor}
                  />
                </View>
              );
            })}
          </Section>
          <Section title="GÖRÜNÜM SEÇENEKLERİ">
            <View
              style={[
                es.switchRow,
                glassOn
                  ? [
                      es.switchRowGlass,
                      getLiquidGlassBorder(isDark, bhCfg.showPhone ? theme.ACCENT : undefined),
                      {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                      },
                    ]
                  : { backgroundColor: C.subtle, borderColor: bhCfg.showPhone ? theme.ACCENT : C.line },
              ]}
            >
              {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={[es.chipText, { color: glassTitleColor }]}>Telefon Pilini Göster</Text>
                <Text style={[es.hint, { color: glassSubColor }]}>Desteklenen cihazlarda yerel telefon pilini ekler.</Text>
              </View>
              <Switch
                value={Boolean(bhCfg.showPhone)}
                onValueChange={(val) => setBh((p) => ({ ...p, showPhone: val }))}
                accessibilityLabel="Telefon pilini göster"
                trackColor={{
                  false: glassOn ? (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)') : C.line,
                  true: theme.ACCENT,
                }}
                thumbColor="#ffffff"
              />
            </View>
            <View
              style={[
                es.switchRow,
                glassOn
                  ? [
                      es.switchRowGlass,
                      getLiquidGlassBorder(isDark, bhCfg.showUnavailable ? theme.ACCENT : undefined),
                      {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                      },
                    ]
                  : { backgroundColor: C.subtle, borderColor: bhCfg.showUnavailable ? theme.ACCENT : C.line },
              ]}
            >
              {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={[es.chipText, { color: glassTitleColor }]}>Yüzdesiz Cihazları Göster</Text>
                <Text style={[es.hint, { color: glassSubColor }]}>Pil yüzdesi paylaşmayan bağlı Bluetooth cihazlarını gösterir.</Text>
              </View>
              <Switch
                value={Boolean(bhCfg.showUnavailable)}
                onValueChange={(val) => setBh((p) => ({ ...p, showUnavailable: val }))}
                accessibilityLabel="Yüzdesiz cihazları göster"
                trackColor={{
                  false: glassOn ? (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)') : C.line,
                  true: theme.ACCENT,
                }}
                thumbColor="#ffffff"
              />
            </View>
            <View
              style={[
                es.switchRow,
                glassOn
                  ? [
                      es.switchRowGlass,
                      getLiquidGlassBorder(isDark, bhCfg.showRemainingTime ? theme.ACCENT : undefined),
                      {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                      },
                    ]
                  : { backgroundColor: C.subtle, borderColor: bhCfg.showRemainingTime ? theme.ACCENT : C.line },
              ]}
            >
              {glassOn ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={[es.chipText, { color: glassTitleColor }]}>Kalan Süreyi Göster</Text>
                <Text style={[es.hint, { color: glassSubColor }]}>PC pildeyken tahmini kalan süreyi gösterir.</Text>
              </View>
              <Switch
                value={Boolean(bhCfg.showRemainingTime)}
                onValueChange={(val) => setBh((p) => ({ ...p, showRemainingTime: val }))}
                accessibilityLabel="Kalan süreyi göster"
                trackColor={{
                  false: glassOn ? (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)') : C.line,
                  true: theme.ACCENT,
                }}
                thumbColor="#ffffff"
              />
            </View>
          </Section>
          <Section title="MAKSİMUM ÇEVRE BİRİMİ" hint="Kartta listelenecek en fazla Bluetooth/çevre birimi sayısı.">
            {[2, 4, 6, 8].map((count) => (
              <Chip
                key={count}
                label={`${count} cihaz`}
                on={bhCfg.maxDevices === count}
                onPress={() => setBh((p) => ({ ...p, maxDevices: count }))}
              />
            ))}
          </Section>
        </>
      )}
    </Sheet>
  );
});

export const AddWidget = React.memo(function AddWidget({ hidden, onAdd, onClose }) {
  const { C, ACCENT, shape, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const list = useMemo(() => {
    const safeHidden = Array.isArray(hidden) ? hidden : [];
    const ids = safeHidden.includes('shortcut') ? [...safeHidden] : [...safeHidden, 'shortcut'];
    const mapHasBatteryHub = Boolean(WIDGET_MAP.batteryHub || WIDGET_MAP.battery_hub);
    if (!mapHasBatteryHub && !ids.includes(BATTERY_HUB_WIDGET_ID) && !ids.includes('battery_hub')) {
      ids.push(BATTERY_HUB_WIDGET_ID);
    }
    return ids.map((id) => resolveWidgetDef(id)).filter(Boolean);
  }, [hidden]);
  const batteryHubItem = useMemo(
    () => list.find((w) => isBatteryHubWidget(w.id)) || null,
    [list]
  );
  const groups = useMemo(
    () => list.reduce((g, w) => ((g[w.group] = g[w.group] || []).push(w), g), {}),
    [list]
  );

  return (
    <Sheet title="Widget ekle" onClose={onClose}>
      {list.length === 0 && (
        <Text
          style={[
            es.hint,
            {
              color: glassOn ? (isDark ? 'rgba(203,213,225,0.74)' : 'rgba(71,85,105,0.76)') : C.sub,
              marginTop: 16,
            },
          ]}
        >
          Tüm widget’lar zaten ana ekranda.
        </Text>
      )}
      {batteryHubItem ? (
        <Section title="ÖNE ÇIKAN · PİL MERKEZİ" hint={batteryHubItem.description || BATTERY_HUB_WIDGET_DEF.description}>
          <Pressable
            onPress={() => onAdd(batteryHubItem.id)}
            accessibilityRole="button"
            accessibilityLabel={`${batteryHubItem.title} widget’ını ekle`}
            style={es.featuredWrap}
          >
            <View style={es.featuredHead}>
              <View style={es.featuredTitleRow}>
                <Ionicons name={batteryHubItem.icon || 'battery-charging-outline'} size={16} color={ACCENT} />
                <Text
                  style={[
                    es.chipText,
                    fontOf(shape),
                    { color: glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title, marginLeft: 7 },
                  ]}
                  numberOfLines={1}
                >
                  {batteryHubItem.title}
                </Text>
              </View>
              <View
                style={[
                  es.sizeBadge,
                  {
                    backgroundColor: glassOn
                      ? isDark
                        ? 'rgba(255,255,255,0.10)'
                        : 'rgba(15,23,42,0.08)'
                      : C.subtle,
                  },
                ]}
              >
                <Text
                  style={[
                    es.sizeBadgeText,
                    { color: glassOn ? (isDark ? '#cbd5e1' : '#334155') : C.sub },
                  ]}
                >
                  {(batteryHubItem.defaultSize || `${batteryHubItem.w}x${batteryHubItem.h}`).replace('x', ' × ')}
                </Text>
              </View>
            </View>
            <BatteryHubPreview
              cfg={BATTERY_HUB_DEFAULT_CONFIG}
              size={batteryHubItem.defaultSize || `${batteryHubItem.w}x${batteryHubItem.h}`}
              compact
            />
          </Pressable>
        </Section>
      ) : null}
      {Object.entries(groups).map(([name, items]) => (
        <Section key={name} title={name.toLocaleUpperCase('tr')}>
          {items.map((w) => (
            <Chip key={w.id} label={w.title} icon={(color) => <Ionicons name={w.icon} size={16} color={color} />} onPress={() => onAdd(w.id)} />
          ))}
        </Section>
      ))}
    </Sheet>
  );
});

const es = StyleSheet.create({
  dim: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sheetShadow: { width: '100%' },
  sheet: { width: '100%', overflow: 'hidden' },
  head: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, borderBottomWidth: 1 },
  title: { flex: 1, fontWeight: '700', marginRight: 8, letterSpacing: 0.1 },
  done: { paddingHorizontal: 16, height: 34, justifyContent: 'center' },
  doneGlassOuter: { borderRadius: 999 },
  doneGlass: {
    paddingHorizontal: 18,
    height: 36,
    borderRadius: 999,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  accentTopGlint: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 1.5,
  },
  doneText: { fontSize: 13, fontWeight: '700' },
  section: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  sectionGlassCard: {
    marginTop: 8,
    padding: 12,
    paddingBottom: 4,
    borderRadius: 16,
    overflow: 'hidden',
  },
  hint: { fontSize: 11.5, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 38, paddingHorizontal: 13, marginRight: 8, marginBottom: 8 },
  chipGlassOuter: { borderRadius: 999, marginRight: 8, marginBottom: 8 },
  chipGlassActive: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  chipGlassIdle: {
    borderRadius: 999,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  chipTopGlint: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  orderRow: { flexDirection: 'row', alignItems: 'center', marginRight: 8, marginBottom: 8, borderRadius: 12, borderWidth: 1 },
  orderRowGlass: { borderRadius: 999, overflow: 'hidden' },
  arrow: { width: 34, height: 36, justifyContent: 'center', alignItems: 'center' },
  input: { flexGrow: 1, minWidth: 160, height: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, marginRight: 8, marginBottom: 8, paddingVertical: 0 },
  inputGlassWrap: {
    flexGrow: 1,
    minWidth: 160,
    height: 44,
    borderRadius: 14,
    marginRight: 8,
    marginBottom: 8,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  inputGlassText: {
    height: 44,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 13.5,
    fontWeight: '600',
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
  switchRow: { width: '100%', flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 },
  switchRowGlass: { borderRadius: 14, overflow: 'hidden' },
  segRail: { width: '100%', flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 3, marginBottom: 8, gap: 3 },
  segItem: { flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  deviceCard: { width: '100%', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, gap: 8 },
  deviceHead: { flexDirection: 'row', alignItems: 'center' },
  deviceIconBox: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 10, flexShrink: 0 },
  deviceAliasRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deviceAliasInput: { flex: 1, height: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 0, fontSize: 13, fontWeight: '600' },
  deviceClearBtn: { width: 30, height: 30, borderRadius: 999, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  deviceRemoveBtn: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginRight: 8, flexShrink: 0 },
  deviceThresholdRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  deviceThresholdLabel: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  thresholdStepper: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  thresholdBtn: { width: 30, height: 30, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  thresholdInputWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 30, minWidth: 54, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1, gap: 2 },
  thresholdInput: { minWidth: 22, paddingVertical: 0, paddingHorizontal: 0, fontSize: 12.5, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
  thresholdPct: { fontSize: 12, fontWeight: '700' },
  previewStage: { width: '100%', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  previewSizeScroll: { width: '100%', marginBottom: 8 },
  previewSizeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 },
  previewSizeChip: { minHeight: 30, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  previewSizeChipText: { fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  previewFrame: { overflow: 'hidden' },
  featuredWrap: { width: '100%', marginBottom: 4 },
  featuredHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  featuredTitleRow: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, marginRight: 8 },
  sizeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  sizeBadgeText: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
