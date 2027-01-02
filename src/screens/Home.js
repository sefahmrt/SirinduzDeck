import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Pressable } from '../components/Press';
import { LiquidGlassOverlay } from '../components/LiquidGlass';
import { useGlassPress, GlassPressLight } from '../components/useGlassPress';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, surface, fontOf, GLASS } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { SkinTexture, isKit } from '../themes/SkinKit';
import {
  packHalfLayout,
  resolveFreeLayout,
  findNearestFreeSlot,
  sizeOf,
  isShortcutWidget,
  widgetDef,
} from '../data/settings';
import {
  useResponsive,
  useUiScale,
  scaleFonts,
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
} from '../utils/responsive';
import ClockWidget from '../components/clocks';
import * as Wg from '../components/widgets';
import { WidgetOptions, AddWidget } from '../components/WidgetEditor';
import * as Haptics from 'expo-haptics';

const wxCache = {};
const GRID_GAP = 12;
const GRID_PAD = 14;
const WEATHER_WIDGET_IDS = ['weather', 'forecast', 'hourly', 'sun', 'wxdetail'];
const noop = () => {};

const slotsOverlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

function parseHexColor(color) {
  const raw = String(color || '').trim();
  const m6 = /^#([0-9a-f]{6})$/i.exec(raw);
  if (m6) {
    const n = parseInt(m6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m3 = /^#([0-9a-f]{3})$/i.exec(raw);
  if (m3) {
    const s = m3[1];
    return [parseInt(s[0] + s[0], 16), parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16)];
  }
  return null;
}

function relativeLuminance(r, g, b) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToHex(h, s, l) {
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r;
  let g;
  let b;
  if (s === 0) {
    r = l;
    g = l;
    b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function ensureReadableAccent(accent, isLightSurface) {
  if (!isLightSurface) return accent;
  const rgb = parseHexColor(accent);
  if (!rgb) return accent;
  if (relativeLuminance(rgb[0], rgb[1], rgb[2]) <= 0.22) return accent;
  const [h, s, l0] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  let l = l0;
  const richS = Math.min(1, s * 1.05);
  let out = accent;
  while (l > 0.14) {
    l -= 0.03;
    out = hslToHex(h, richS, l);
    const c = parseHexColor(out);
    if (c && relativeLuminance(c[0], c[1], c[2]) <= 0.20) break;
  }
  return out;
}

export function useWeather(cfg, enabled = true) {
  const [state, setState] = useState({ data: null, error: false, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled || !cfg) return undefined;
    let alive = true;
    let activeCtrl = null;
    let inFlight = false;
    const key = `${cfg.lat},${cfg.lon},${cfg.unit}`;

    const run = async (force) => {
      if (inFlight) return;
      const c = wxCache[key];
      if (!force && c && Date.now() - c.at < 10 * 60 * 1000) {
        if (alive) setState({ data: c.data, error: false, loading: false });
        return;
      }
      inFlight = true;
      const ctrl = new AbortController();
      activeCtrl = ctrl;
      const to = setTimeout(() => ctrl.abort(), 8000);
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}` +
          `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,is_day` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max` +
          `&hourly=temperature_2m,weather_code,is_day&forecast_hours=24` +
          `&timezone=auto&forecast_days=6` +
          (cfg.unit === 'F' ? '&temperature_unit=fahrenheit' : '');
        const r = await fetch(url, { signal: ctrl.signal });
        const j = await r.json();
        const cur = j.current;
        const data = {
          temp: Math.round(cur.temperature_2m),
          feels: Math.round(cur.apparent_temperature),
          hum: Math.round(cur.relative_humidity_2m),
          wind: Math.round(cur.wind_speed_10m),
          code: cur.weather_code,
          day: cur.is_day === 1,
          hi: Math.round(j.daily.temperature_2m_max[0]),
          lo: Math.round(j.daily.temperature_2m_min[0]),
          windDir: cur.wind_direction_10m ?? null,
          pressure: cur.surface_pressure != null ? Math.round(cur.surface_pressure) : null,
          uv: j.daily.uv_index_max && j.daily.uv_index_max[0] != null ? Math.round(j.daily.uv_index_max[0]) : null,
          sunrise: j.daily.sunrise && j.daily.sunrise[0],
          sunset: j.daily.sunset && j.daily.sunset[0],
          offset: j.utc_offset_seconds || 0,
          daily: (j.daily.time || []).map((date, i) => ({
            date,
            code: j.daily.weather_code[i],
            hi: Math.round(j.daily.temperature_2m_max[i]),
            lo: Math.round(j.daily.temperature_2m_min[i]),
            rain: j.daily.precipitation_probability_max?.[i] ?? 0,
          })),
          hourly: ((j.hourly && j.hourly.time) || []).map((time, i) => ({
            time,
            temp: Math.round(j.hourly.temperature_2m[i]),
            code: j.hourly.weather_code[i],
            day: j.hourly.is_day?.[i] !== 0,
          })),
        };
        wxCache[key] = { at: Date.now(), data };
        if (alive) setState({ data, error: false, loading: false });
      } catch (e) {
        if (alive) setState((p) => ({ data: p.data, error: true, loading: false }));
      } finally {
        clearTimeout(to);
        if (activeCtrl === ctrl) activeCtrl = null;
        inFlight = false;
      }
    };

    setState((p) => ({ ...p, loading: !p.data }));
    run(tick > 0);
    const id = setInterval(() => run(true), 15 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(id);
      if (activeCtrl) activeCtrl.abort();
    };
  }, [enabled, cfg && cfg.lat, cfg && cfg.lon, cfg && cfg.unit, tick]);

  const retry = useCallback(() => setTick((t) => t + 1), []);
  return useMemo(
    () => (enabled ? { ...state, retry } : { data: null, error: false, loading: false, retry: noop }),
    [enabled, state, retry]
  );
}

export function buildWidgetStyles(appTheme, uiScale) {
  const { C, shape, classicUi, isLight } = appTheme;
  const hasBitmapTexture = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
  const f = fontOf(shape);
  const text = (o) => ({ ...o, ...f });
  return StyleSheet.create(scaleFonts({
    card: {
      backgroundColor: C.card,
      ...surface(appTheme, classicUi ? 20 : shape.card),
      ...(C.isLiquidGlass && !hasBitmapTexture
        ? isLight
          ? {
              backgroundColor: 'rgba(255,255,255,0.28)',
              borderWidth: 0,
              shadowColor: '#0F172A',
              shadowOpacity: 0.08,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 6 },
              elevation: 0,
            }
          : {
              backgroundColor: GLASS.card.tintColor,
              borderWidth: 0,
              ...GLASS.card.shadow,
              elevation: 0,
            }
        : classicUi
          ? { borderWidth: 1, borderColor: C.hairline }
          : null),
      padding: classicUi ? 16 : 12,
      overflow: 'hidden',
    },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    rowC: { flexDirection: 'row', alignItems: 'center' },
    bigNum: text({ color: C.title, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6, includeFontPadding: false }),
    num: text({ color: C.title, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.3, includeFontPadding: false }),
    kicker: text({ color: C.artist, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9 }),
    subText: text({ color: C.sub, fontSize: 12.5, fontWeight: '500', fontVariant: ['tabular-nums'] }),
    tinyText: text({ color: C.artist, fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'] }),
    tinyLabel: text({ color: C.artist, fontSize: 10, fontWeight: '600', marginTop: 4, textAlign: 'center' }),
    tinyLabel2: text({ color: C.artist, fontSize: 10, fontWeight: '600', letterSpacing: 0.3 }),
    clockSub: text({ color: C.sub, fontSize: 13, fontWeight: '600', letterSpacing: 1.5, marginTop: 6 }),
    trackTitle: text({ color: C.title, fontSize: 18, fontWeight: '700', letterSpacing: -0.35 }),
    barHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    barLabel: text({ color: C.sub, fontSize: 12, fontWeight: '600', flexShrink: 1, marginRight: 6 }),
    barText: text({ color: C.title, fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] }),
    barBadge: {
      backgroundColor: C.subtle || C.keyHi,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    barTrack: {
      height: classicUi ? 8 : Math.min(shape.track, 8),
      borderRadius: shape.card === 0 ? 0 : 999,
      backgroundColor: C.track,
      overflow: 'hidden',
    },
    calHead: text({ flex: 1, textAlign: 'center', color: C.artist, fontSize: 10, fontWeight: '700' }),
    calNum: text({ color: C.text, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false }),
    hint: text({ color: C.dim, fontSize: 11.5, fontWeight: '500', textAlign: 'center' }),
  }, uiScale));
}

export function renderLiveWidget(id, r, ctx) {
  const {
    st,
    C,
    ACCENT,
    RED,
    shape,
    isLight,
    themeBits,
    settings,
    wx,
    stats,
    perf,
    perfMissing,
    hist,
    battery,
    localBattery,
    batteryRefreshing,
    onRefreshBattery,
    media,
    hasTrack,
    togglePlay,
    onCmd,
    timer,
    connected,
    serverUrl,
    itemMap,
    renderIcon,
    recents,
    shortcutCfgOverride,
    cardHandlesGlassPress,
    hapticsEnabled,
  } = ctx;

  const base = {
    st,
    C,
    ACCENT,
    RED,
    shape,
    isLight,
    theme: themeBits,
    w: r.w,
    h: r.h,
    cardWidth: r.w,
    cardHeight: r.h,
    wUnits: r.wUnits,
    hUnits: r.hUnits,
    cardHandlesGlassPress: Boolean(cardHandlesGlassPress),
    hapticsEnabled: hapticsEnabled !== false,
  };
  if (isShortcutWidget(id)) {
    const cfg =
      shortcutCfgOverride ||
      (id === 'shortcut' ? settings.shortcut : ((settings.shortcutsMap && settings.shortcutsMap[id]) || settings.shortcut));
    return <Wg.ShortcutWidget {...base} cfg={cfg} onCmd={onCmd} itemMap={itemMap} renderIcon={renderIcon} />;
  }
  switch (id) {
    case 'clock':
      return <ClockWidget {...base} cfg={settings.clock} />;
    case 'date':
      return <Wg.DateWidget {...base} />;
    case 'calendar':
      return <Wg.CalendarWidget {...base} />;
    case 'timer':
      return <Wg.TimerWidget {...base} timer={timer} />;
    case 'world':
      return <Wg.WorldWidget {...base} ids={settings.world} />;
    case 'progress':
      return <Wg.ProgressWidget {...base} />;
    case 'countdown':
      return <Wg.CountdownWidget {...base} cfg={settings.countdown} />;
    case 'moon':
      return <Wg.MoonWidget {...base} />;
    case 'greeting':
      return <Wg.GreetingWidget {...base} stats={stats} connected={connected} />;
    case 'weather':
      return <Wg.WeatherWidget {...base} wx={wx} cfg={settings.weather} />;
    case 'forecast':
      return <Wg.ForecastWidget {...base} wx={wx} />;
    case 'hourly':
      return <Wg.HourlyWidget {...base} wx={wx} cfg={settings.weather} />;
    case 'sun':
      return <Wg.SunWidget {...base} wx={wx} />;
    case 'wxdetail':
      return <Wg.WxDetailWidget {...base} wx={wx} />;
    case 'perf':
      return <Wg.PerfWidget {...base} stats={stats} perf={perf} perfMissing={perfMissing} hist={hist} cfg={settings.perf} />;
    case 'cpu':
    case 'ram':
    case 'gpu':
      return <Wg.FocusWidget {...base} kind={id} stats={stats} perf={perf} perfMissing={perfMissing} hist={hist} />;
    case 'network':
      return <Wg.NetworkWidget {...base} stats={stats} perf={perf} perfMissing={perfMissing} hist={hist} />;
    case 'storage':
      return <Wg.StorageWidget {...base} stats={stats} perf={perf} />;
    case 'battery':
      return <Wg.BatteryWidget {...base} stats={stats} />;
    case 'batteryHub':
    case 'battery_hub':
      return (
        <Wg.BatteryHub
          {...base}
          battery={battery}
          localBattery={localBattery}
          batteryRefreshing={batteryRefreshing}
          onRefreshBattery={onRefreshBattery}
          cfg={settings.batteryHub}
          stats={stats}
        />
      );
    case 'procs':
      return <Wg.ProcessWidget {...base} perf={perf} perfMissing={perfMissing} />;
    case 'system':
      return <Wg.SystemWidget {...base} stats={stats} perf={perf} connected={connected} />;
    case 'media':
      return <Wg.MediaWidget {...base} media={media} hasTrack={hasTrack} togglePlay={togglePlay} onCmd={onCmd} />;
    case 'volume':
      return <Wg.VolumeWidget {...base} serverUrl={serverUrl} onCmd={onCmd} />;
    case 'clipboard':
      return <Wg.ClipboardWidget {...base} onCmd={onCmd} itemMap={itemMap} renderIcon={renderIcon} />;
    case 'quick':
    case 'power':
    case 'apps':
    case 'shortcuts':
    case 'recents':
    case 'youtube':
      return <Wg.CommandWidget {...base} kind={id} onCmd={onCmd} itemMap={itemMap} renderIcon={renderIcon} favorites={settings.favorites} recents={recents} />;
    default:
      return null;
  }
}

export const DeckWidgetSlot = React.memo(function DeckWidgetSlot({
  slot,
  cellSize,
  stats,
  perf,
  perfMissing,
  hist,
  battery,
  localBattery,
  batteryRefreshing,
  onRefreshBattery,
  media,
  hasTrack,
  togglePlay,
  onCmd,
  timer,
  connected,
  settings,
  serverUrl,
  itemMap,
  renderIcon,
  recents,
}) {
  const appTheme = useTheme();
  const uiScale = useUiScale();
  const { C, RED, shape, isLight } = appTheme;
  const isLightSurface = Boolean(isLight || (C && C.isLight));
  const hasBitmapTexture = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
  const rawAccent = (slot && slot.color) || appTheme.ACCENT;
  const effectiveAccent = useMemo(
    () => (C.isLiquidGlass && !hasBitmapTexture ? ensureReadableAccent(rawAccent, isLightSurface) : rawAccent),
    [rawAccent, C.isLiquidGlass, hasBitmapTexture, isLightSurface]
  );
  const widgetType = slot && slot.widgetType ? slot.widgetType : null;
  const cfg = slot && slot.widgetConfig && typeof slot.widgetConfig === 'object' ? slot.widgetConfig : {};

  const effectiveSettings = useMemo(() => {
    const base = settings || {};
    return {
      ...base,
      clock: {
        ...(base.clock || {}),
        ...(typeof cfg.style === 'string' && cfg.style ? { style: cfg.style } : {}),
        ...(typeof cfg.h24 === 'boolean' ? { h24: cfg.h24 } : {}),
        ...(typeof cfg.seconds === 'boolean' ? { seconds: cfg.seconds } : {}),
      },
      weather: {
        ...(base.weather || {}),
        ...(cfg.unit === 'C' || cfg.unit === 'F' ? { unit: cfg.unit } : {}),
        ...(typeof cfg.city === 'string' && cfg.city ? { city: cfg.city } : {}),
      },
      perf: {
        ...(base.perf || {}),
        ...(Array.isArray(cfg.metrics) ? { metrics: cfg.metrics } : {}),
        ...(typeof cfg.chart === 'string' && cfg.chart ? { chart: cfg.chart } : {}),
      },
      world: Array.isArray(cfg.ids) && cfg.ids.length > 0 ? cfg.ids : base.world || [],
      countdown: {
        ...(base.countdown || {}),
        ...(typeof cfg.label === 'string' ? { label: cfg.label } : {}),
        ...(typeof cfg.date === 'string' ? { date: cfg.date } : {}),
      },
      shortcut: {
        ...(base.shortcut || {}),
        ...cfg,
        ...(slot && slot.label ? { label: slot.label } : {}),
      },
    };
  }, [settings, cfg, slot]);

  const needsWeather = Boolean(widgetType && WEATHER_WIDGET_IDS.includes(widgetType));
  const wx = useWeather(effectiveSettings.weather, needsWeather);

  const safeCell = Math.max(48, Math.round(cellSize || 96));
  const innerPad = safeCell < 96 ? 4 : safeCell < 120 ? 6 : safeCell < 150 ? 8 : 10;
  const cellScale = Math.max(0.76, Math.min(1, safeCell / 128)) * uiScale;

  const st = useMemo(() => buildWidgetStyles(appTheme, cellScale), [appTheme, cellScale]);
  const hapticsEnabled = settings && settings.ui ? settings.ui.haptics !== false : true;
  const themeBits = useMemo(
    () => ({ C, ACCENT: effectiveAccent, shape, isLight, hapticsEnabled }),
    [C, effectiveAccent, shape, isLight, hapticsEnabled]
  );

  if (!widgetType || !widgetDef(widgetType)) return null;

  const unitSpan = safeCell < 105 ? 0.5 : 1;
  const content = renderLiveWidget(
    widgetType,
    { w: safeCell, h: safeCell, wUnits: unitSpan, hUnits: unitSpan },
    {
      st,
      C,
      ACCENT: effectiveAccent,
      RED,
      shape,
      isLight,
      themeBits,
      settings: effectiveSettings,
      wx,
      stats,
      perf,
      perfMissing,
      hist,
      battery,
      localBattery,
      batteryRefreshing,
      onRefreshBattery,
      media,
      hasTrack,
      togglePlay,
      onCmd,
      timer,
      connected,
      serverUrl,
      itemMap,
      renderIcon,
      recents,
      shortcutCfgOverride: widgetType === 'shortcut' ? effectiveSettings.shortcut : undefined,
      cardHandlesGlassPress: false,
      hapticsEnabled,
    }
  );

  return (
    <View style={{ flex: 1, padding: innerPad, overflow: 'hidden' }}>
      {content}
    </View>
  );
});

const DashWidget = React.memo(function DashWidget({
  id, rect, orientation, dragging, locked, haptics, scrollGet, registerUpdate,
  onDragStart, onDragMove, onDragEnd, cardStyle, editing, tappable, overlay, children,
}) {
  const { C, shape: pxShape, classicUi: isClassic, isLight } = useTheme();
  const isLiquidGlass = Boolean(C.isLiquidGlass);
  const hasBitmapTexture = Boolean(pxShape.pixel || pxShape.skin === 'spider' || isKit(pxShape.skin));
  const showGlassSheen = Boolean(isLiquidGlass && !hasBitmapTexture);
  const tapGlassEnabled = Boolean(showGlassSheen && tappable && !editing);
  const glassRadius = pxShape.pixel ? 0 : isClassic ? 20 : pxShape.card;
  const glassPress = useGlassPress({
    enabled: tapGlassEnabled,
    scaleX: 0.97,
    scaleY: 0.96,
    peakLight: 0.55,
    haptic: 'soft',
    hapticsEnabled: Boolean(haptics),
    hapticOnPressOnly: true,
  });
  const tapStateRef = useRef({ active: false, startX: 0, startY: 0, moved: false });
  const resetTapPress = useCallback(() => {
    tapStateRef.current.active = false;
    tapStateRef.current.moved = true;
    glassPress.pressOut();
    glassPress.sx.stopAnimation();
    glassPress.sy.stopAnimation();
    glassPress.light.stopAnimation();
    glassPress.sx.setValue(1);
    glassPress.sy.setValue(1);
    glassPress.light.setValue(0);
  }, [glassPress]);
  const pos = useRef(new Animated.ValueXY({ x: rect.x, y: rect.y })).current;
  const scale = useRef(new Animated.Value(1)).current;
  const liftAnim = useRef(new Animated.Value(0)).current;
  const velX = useRef(new Animated.Value(0)).current;
  const velY = useRef(new Animated.Value(0)).current;
  const stretchX = useRef(new Animated.Value(0)).current;
  const stretchY = useRef(new Animated.Value(0)).current;
  const st = useRef({
    active: false,
    timer: null,
    idleTimer: null,
    startX: 0,
    startY: 0,
    scroll0: 0,
    lastDx: 0,
    lastDy: 0,
    lastT: 0,
    smVx: 0,
    smVy: 0,
    smSx: 0,
    smSy: 0,
    g: { dx: 0, dy: 0, moveY: 0 },
  });
  const rectRef = useRef(rect);
  rectRef.current = rect;
  const prevOrientRef = useRef(orientation);
  const cb = useRef({});
  cb.current = { onDragStart, onDragMove, onDragEnd, locked, haptics, scrollGet, registerUpdate, editing, isLiquidGlass, resetTapPress };

  useEffect(() => {
    if (!tapGlassEnabled) resetTapPress();
  }, [tapGlassEnabled, resetTapPress]);

  const handleTapStart = useCallback(
    (e) => {
      if (!tapGlassEnabled || st.current.active) return;
      const ne = e && e.nativeEvent ? e.nativeEvent : null;
      tapStateRef.current = {
        active: true,
        startX: ne && typeof ne.pageX === 'number' ? ne.pageX : 0,
        startY: ne && typeof ne.pageY === 'number' ? ne.pageY : 0,
        moved: false,
      };
      glassPress.pressIn(e);
    },
    [tapGlassEnabled, glassPress]
  );

  const handleTapMove = useCallback(
    (e) => {
      const ts = tapStateRef.current;
      if (!ts.active || ts.moved) return;
      const ne = e && e.nativeEvent ? e.nativeEvent : null;
      if (!ne) return;
      if (Math.abs((ne.pageX || 0) - ts.startX) > 10 || Math.abs((ne.pageY || 0) - ts.startY) > 10) {
        ts.moved = true;
        ts.active = false;
        glassPress.pressOut();
      }
    },
    [glassPress]
  );

  const handleTapEnd = useCallback(() => {
    const ts = tapStateRef.current;
    if (!ts.active) return;
    const wasCleanTap = !ts.moved && !st.current.active;
    ts.active = false;
    glassPress.pressOut();
    if (wasCleanTap) glassPress.triggerPressHaptic();
  }, [glassPress]);

  const handleTapCancel = useCallback(() => {
    const ts = tapStateRef.current;
    if (!ts.active) return;
    ts.active = false;
    ts.moved = true;
    glassPress.pressOut();
  }, [glassPress]);

  const fluid = useMemo(() => ({
    liftScale: liftAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] }),
    scaleX: stretchX.interpolate({ inputRange: [-0.08, 0, 0.08], outputRange: [0.92, 1, 1.08], extrapolate: 'clamp' }),
    scaleY: stretchY.interpolate({ inputRange: [-0.08, 0, 0.08], outputRange: [0.92, 1, 1.08], extrapolate: 'clamp' }),
    rotate: velX.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-5.5deg', '0deg', '5.5deg'], extrapolate: 'clamp' }),
    sheenX: velX.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12], extrapolate: 'clamp' }),
    sheenY: velY.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12], extrapolate: 'clamp' }),
    sheenOpacity: liftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    rimOpacity: liftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.85], extrapolate: 'clamp' }),
  }), [liftAnim, velX, velY, stretchX, stretchY]);

  useEffect(() => {
    const orientChanged = prevOrientRef.current !== orientation;
    prevOrientRef.current = orientation;
    if (!st.current.active) {
      if (orientChanged) {
        pos.stopAnimation();
        pos.setValue({ x: rect.x, y: rect.y });
      } else {
        Animated.spring(pos, {
          toValue: { x: rect.x, y: rect.y },
          useNativeDriver: true,
          friction: 9,
          tension: 70,
        }).start();
      }
    }
  }, [rect.x, rect.y, orientation, pos]);

  useEffect(() => () => {
    clearTimeout(st.current.timer);
    clearTimeout(st.current.idleTimer);
  }, []);

  const update = () => {
    const t = st.current;
    if (!t.active) return;
    const ds = cb.current.scrollGet() - t.scroll0;
    const x = t.startX + t.g.dx;
    const y = t.startY + t.g.dy + ds;
    pos.setValue({ x, y });
    cb.current.onDragMove(id, x + rectRef.current.w / 2, y + rectRef.current.h / 2, t.g.moveY);
  };

  const finish = () => {
    const t = st.current;
    clearTimeout(t.timer);
    clearTimeout(t.idleTimer);
    if (!t.active) return;
    t.active = false;
    t.smVx = 0;
    t.smVy = 0;
    t.smSx = 0;
    t.smSy = 0;
    cb.current.registerUpdate(null);
    const target = cb.current.onDragEnd(id) || rectRef.current;
    if (cb.current.isLiquidGlass) {
      Animated.parallel([
        Animated.spring(liftAnim, { toValue: 0, useNativeDriver: true, tension: 165, friction: 8 }),
        Animated.spring(velX, { toValue: 0, useNativeDriver: true, tension: 165, friction: 8 }),
        Animated.spring(velY, { toValue: 0, useNativeDriver: true, tension: 165, friction: 8 }),
        Animated.spring(stretchX, { toValue: 0, useNativeDriver: true, tension: 165, friction: 8 }),
        Animated.spring(stretchY, { toValue: 0, useNativeDriver: true, tension: 165, friction: 8 }),
      ]).start();
    } else {
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 7 }).start();
    }
    Animated.spring(pos, {
      toValue: { x: target.x, y: target.y },
      useNativeDriver: true,
      friction: 9,
      tension: 70,
    }).start();
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !cb.current.locked,
      onMoveShouldSetPanResponder: () => st.current.active,
      onMoveShouldSetPanResponderCapture: () => st.current.active,
      onPanResponderTerminationRequest: () => !st.current.active,
      onPanResponderGrant: () => {
        const t = st.current;
        clearTimeout(t.timer);
        t.timer = setTimeout(() => {
          cb.current.resetTapPress();
          t.active = true;
          t.startX = rectRef.current.x;
          t.startY = rectRef.current.y;
          t.scroll0 = cb.current.scrollGet();
          t.lastDx = 0;
          t.lastDy = 0;
          t.lastT = Date.now();
          t.smVx = 0;
          t.smVy = 0;
          t.smSx = 0;
          t.smSy = 0;
          t.g = { dx: 0, dy: 0, moveY: 0 };
          clearTimeout(t.idleTimer);
          pos.stopAnimation();
          if (cb.current.haptics) Haptics.selectionAsync().catch(() => {});
          if (cb.current.isLiquidGlass) {
            velX.setValue(0);
            velY.setValue(0);
            stretchX.setValue(0);
            stretchY.setValue(0);
            Animated.spring(liftAnim, { toValue: 1, useNativeDriver: true, tension: 210, friction: 14 }).start();
          } else {
            Animated.spring(scale, { toValue: 1.04, useNativeDriver: true, friction: 6 }).start();
          }
          cb.current.registerUpdate(update);
          cb.current.onDragStart(id);
        }, cb.current.editing ? 130 : 340);
      },
      onPanResponderMove: (e, g) => {
        const t = st.current;
        if (!t.active) {
          if (Math.abs(g.dx) > 14 || Math.abs(g.dy) > 14) clearTimeout(t.timer);
          return;
        }
        t.g = { dx: g.dx, dy: g.dy, moveY: g.moveY };
        if (cb.current.isLiquidGlass) {
          const now = Date.now();
          const dt = Math.max(8, Math.min(64, now - (t.lastT || now)));
          const instVx = (g.dx - t.lastDx) / dt;
          const instVy = (g.dy - t.lastDy) / dt;
          t.lastDx = g.dx;
          t.lastDy = g.dy;
          t.lastT = now;
          const rawVx = instVx * 0.55 + (g.vx || 0) * 0.45;
          const rawVy = instVy * 0.55 + (g.vy || 0) * 0.45;
          const nx = Math.max(-1, Math.min(1, rawVx / 1.45));
          const ny = Math.max(-1, Math.min(1, rawVy / 1.45));
          t.smVx += (nx - t.smVx) * 0.28;
          t.smVy += (ny - t.smVy) * 0.28;
          const ax = Math.abs(t.smVx);
          const ay = Math.abs(t.smVy);
          const targetSx = Math.max(-0.055, Math.min(0.08, ax * 0.08 - ay * 0.055));
          const targetSy = Math.max(-0.055, Math.min(0.08, ay * 0.08 - ax * 0.055));
          t.smSx += (targetSx - t.smSx) * 0.34;
          t.smSy += (targetSy - t.smSy) * 0.34;
          velX.setValue(t.smVx);
          velY.setValue(t.smVy);
          stretchX.setValue(t.smSx);
          stretchY.setValue(t.smSy);
          clearTimeout(t.idleTimer);
          t.idleTimer = setTimeout(() => {
            if (!st.current.active || !cb.current.isLiquidGlass) return;
            st.current.smVx = 0;
            st.current.smVy = 0;
            st.current.smSx = 0;
            st.current.smSy = 0;
            Animated.parallel([
              Animated.spring(velX, { toValue: 0, useNativeDriver: true, tension: 150, friction: 8.5 }),
              Animated.spring(velY, { toValue: 0, useNativeDriver: true, tension: 150, friction: 8.5 }),
              Animated.spring(stretchX, { toValue: 0, useNativeDriver: true, tension: 150, friction: 8.5 }),
              Animated.spring(stretchY, { toValue: 0, useNativeDriver: true, tension: 150, friction: 8.5 }),
            ]).start();
          }, 65);
        }
        update();
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    })
  ).current;

  const innerPad = StyleSheet.flatten(cardStyle).padding || 0;
  const innerTransform = isLiquidGlass
    ? [
        { scale: fluid.liftScale },
        { scaleX: fluid.scaleX },
        { scaleY: fluid.scaleY },
        { rotate: fluid.rotate },
      ]
    : [{ scale }];

  const sheenColors = isLight
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.48)', 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)'];

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: rect.w,
          height: rect.h,
          zIndex: dragging ? (isLiquidGlass ? 30 : 20) : 2,
          transform: [{ translateX: pos.x }, { translateY: pos.y }],
        },
        dragging && isLiquidGlass && {
          shadowColor: isLight ? '#0F172A' : '#000000',
          shadowOpacity: isLight ? 0.22 : 0.58,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 14 },
        },
      ]}
    >
      <Animated.View
        style={[
          {
            flex: 1,
            opacity: dragging && !isLiquidGlass ? 0.94 : 1,
            transform: innerTransform,
          },
          dragging && { elevation: isLiquidGlass ? 20 : 16 },
        ]}
      >
        <Animated.View
          style={[
            cardStyle,
            {
              flex: 1,
              padding: 0,
            },
            tapGlassEnabled && glassPress.animatedStyle,
          ]}
        >
          {pxShape.skin === 'spider' ? <SpiderTexture kind="card" seed={id} w={rect.w} h={rect.h} /> : null}
          {isKit(pxShape.skin) ? <SkinTexture kind="card" w={rect.w} h={rect.h} /> : null}
          {pxShape.pixel ? <PixelTexture kind="dirt" seed={id} w={rect.w} h={rect.h} /> : null}
          {showGlassSheen ? (
            <>
              <BlurView
                pointerEvents="none"
                intensity={isLight ? 36 : GLASS.card.blur}
                tint={Platform.OS === 'ios' ? (isLight ? 'systemUltraThinMaterialLight' : 'systemUltraThinMaterialDark') : isLight ? 'light' : 'dark'}
                style={[StyleSheet.absoluteFill, { borderRadius: glassRadius, overflow: 'hidden' }]}
              />
              {isLight ? (
                <View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { borderRadius: glassRadius, backgroundColor: 'rgba(255,255,255,0.12)' }]}
                />
              ) : (
                <LinearGradient
                  pointerEvents="none"
                  colors={GLASS.card.fillColors}
                  locations={GLASS.card.fillLocations}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: glassRadius }]}
                />
              )}
              <LiquidGlassOverlay radius={glassRadius} isDark={!isLight} variant="card" />
            </>
          ) : null}
          <View
            {...pan.panHandlers}
            onTouchStart={handleTapStart}
            onTouchMove={handleTapMove}
            onTouchEnd={handleTapEnd}
            onTouchCancel={handleTapCancel}
            pointerEvents={editing ? 'box-only' : 'auto'}
            style={{ flex: 1, padding: innerPad }}
          >
            {children}
          </View>
          {tapGlassEnabled ? (
            <GlassPressLight
              {...glassPress.lightProps}
              radius={glassRadius}
              diameter={Math.round(Math.max(120, Math.min(220, Math.max(rect.w, rect.h) * 0.72)))}
              isDark={!isLight}
            />
          ) : null}
          {showGlassSheen && dragging ? (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: glassRadius, overflow: 'hidden' }]}>
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: -16,
                  bottom: -16,
                  left: -16,
                  right: -16,
                  opacity: fluid.sheenOpacity,
                  transform: [{ translateX: fluid.sheenX }, { translateY: fluid.sheenY }],
                }}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={sheenColors}
                  locations={[0.08, 0.42, 0.64, 0.92]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: glassRadius,
                    borderWidth: 1.5,
                    borderColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.6)',
                    opacity: fluid.rimOpacity,
                  },
                ]}
              />
            </View>
          ) : null}
          {overlay}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
});

const Home = React.memo(function Home({
  stats, perf, perfMissing, hist, battery, localBattery, batteryRefreshing, onRefreshBattery, media, hasTrack, togglePlay, onCmd, timer, connected, settings, onOrderChange,
  update, serverUrl, catalog, itemMap, renderIcon, recents,
  chromeAnim, chromeHidden, editBarOffset, onEditModeChange, onWidgetDragChange, onScrollReveal,
}) {
  const appTheme = useTheme();
  const { C, ACCENT, RED, shape, classicUi, isLight } = appTheme;
  const hasBitmapTexture = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
  const PAD = GRID_PAD;
  const GAP = GRID_GAP;
  const [editing, setEditing] = useState(false);
  const [optionsId, setOptionsId] = useState(null);
  const [adding, setAdding] = useState(false);
  const r = useResponsive();
  const isLandscapeRef = useRef(r.isLandscape);
  isLandscapeRef.current = r.isLandscape;
  const isTabletRef = useRef(r.isTablet);
  isTabletRef.current = r.isTablet;
  const lastSizeByOrientRef = useRef({ portrait: null, landscape: null });
  const [size, setSize] = useState({ w: 0, h: 0, orientation: null });
  const [ghost, setGhost] = useState(null);
  const ghostRef = useRef(null);
  const wx = useWeather(settings.weather);
  const uiScale = r.uiScale;

  useEffect(() => {
    if (onEditModeChange) onEditModeChange(editing);
  }, [editing, onEditModeChange]);

  useEffect(
    () => () => {
      if (onEditModeChange) onEditModeChange(false);
      if (onWidgetDragChange) onWidgetDragChange(false);
    },
    [onEditModeChange, onWidgetDragChange]
  );

  const st = useMemo(() => buildWidgetStyles(appTheme, uiScale), [appTheme, uiScale]);

  const { order, hidden, locked } = settings.widgets;
  const autoArrange = settings.autoArrangeWidgets !== false;
  const visible = useMemo(() => order.filter((id) => !hidden.includes(id) && widgetDef(id)), [order, hidden]);
  const [local, setLocal] = useState(visible);
  const [dragId, setDragId] = useState(null);
  const dragRef = useRef(null);
  useEffect(() => {
    if (!dragRef.current) setLocal(visible);
  }, [visible]);

  const isLand = r.isLandscape;
  const hasFreshSize =
    size.orientation === r.orientation &&
    size.w > 0 &&
    size.h > 0 &&
    (r.isTablet || !isStaleOrientationLayout(size.w, size.h, isLand));
  const cachedSize = lastSizeByOrientRef.current[r.orientation];
  const fallbackW = Math.max(0, Math.round(r.width - r.edgeInsets.left - r.edgeInsets.right));
  const fallbackH = Math.max(0, Math.round(r.height - r.edgeInsets.top - r.edgeInsets.bottom));
  const containerWidth = hasFreshSize ? size.w : cachedSize && cachedSize.w > 0 ? cachedSize.w : fallbackW;
  const containerHeight = hasFreshSize ? size.h : cachedSize && cachedSize.h > 0 ? cachedSize.h : fallbackH;
  const orientKey = isLand ? 'posLandscape' : 'posPortrait';
  const topPad = isLand ? PAD : PAD + 22;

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

  const usableWidth = Math.max(120, containerWidth - PAD * 2);
  const usableHeight = Math.max(120, containerHeight - topPad - PAD);
  const halfCellW = (usableWidth - (totalHalfCols - 1) * GAP) / totalHalfCols;
  const fitHalfH = usableHeight > 140 ? (usableHeight - 3 * GAP) / 4 : halfCellW;
  const halfCellH = isLand ? Math.min(halfCellW, Math.max(halfCellW * 0.78, fitHalfH)) : halfCellW;

  const slotToRect = useCallback(
    (gx, gy, gw, gh) => ({
      x: PAD + gx * (halfCellW + GAP),
      y: topPad + gy * (halfCellH + GAP),
      w: gw * halfCellW + (gw - 1) * GAP,
      h: gh * halfCellH + (gh - 1) * GAP,
      gx,
      gy,
      gw,
      gh,
      wUnits: gw / 2,
      hUnits: gh / 2,
    }),
    [PAD, topPad, GAP, halfCellW, halfCellH]
  );

  const savedPositions = settings.widgetPositions || (settings.widgets && settings.widgets.positions) || {};

  const { slots, rects, maxHalfRows } = useMemo(() => {
    const items = local.map((id) => {
      const sz = sizeOf(id, settings.widgetSizes);
      const gw = Math.min(totalHalfCols, Math.max(1, Math.round(sz.w * 2)));
      const gh = Math.max(1, Math.round(sz.h * 2));
      return { id, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
    });
    const packed = autoArrange
      ? packHalfLayout(items, totalHalfCols)
      : resolveFreeLayout(items, savedPositions, orientKey, totalHalfCols);
    const r = {};
    Object.keys(packed.slots).forEach((id) => {
      const s = packed.slots[id];
      r[id] = slotToRect(s.gx, s.gy, s.gw, s.gh);
    });
    return { slots: packed.slots, rects: r, maxHalfRows: packed.maxHalfRows };
  }, [local, settings.widgetSizes, totalHalfCols, autoArrange, savedPositions, orientKey, slotToRect]);

  const effectiveHalfRows = useMemo(() => {
    let rows = maxHalfRows;
    if (!autoArrange && ghost) rows = Math.max(rows, ghost.gy + ghost.gh + 4);
    else if (!autoArrange && editing) rows = Math.max(rows, maxHalfRows + 4);
    return rows;
  }, [maxHalfRows, autoArrange, ghost, editing]);

  const miniVisible = isLand && hasTrack && !hidden.includes('media');
  const miniBottomPad = miniVisible ? 82 : 0;
  const gridPixelH =
    effectiveHalfRows > 0
      ? topPad + PAD + effectiveHalfRows * halfCellH + Math.max(0, effectiveHalfRows - 1) * GAP
      : topPad + PAD;
  const extraBottom = editing ? 56 + miniBottomPad : gridPixelH + miniBottomPad > containerHeight + 2 ? 12 + miniBottomPad : miniBottomPad;
  const totalH = Math.max(containerHeight, Math.ceil(gridPixelH + extraBottom));

  const rectsRef = useRef(rects);
  rectsRef.current = rects;
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const localRef = useRef(local);
  localRef.current = local;
  const gridMetaRef = useRef({ PAD, topPad, GAP, halfCellW, halfCellH, totalHalfCols, autoArrange, orientKey });
  gridMetaRef.current = { PAD, topPad, GAP, halfCellW, halfCellH, totalHalfCols, autoArrange, orientKey };

  const scrollRef = useRef(null);
  const viewRef = useRef(null);
  const scrollY = useRef(0);
  const viewTop = useRef(0);
  const metrics = useRef({ H: 0, totalH: 0 });
  metrics.current = { H: containerHeight, totalH };
  const dragUpdate = useRef(null);
  const lastSwap = useRef(0);
  const auto = useRef({ dir: 0, timer: null });
  const scrollEndTimer = useRef(null);

  const setAuto = useCallback((dir) => {
    const a = auto.current;
    if (a.dir === dir) return;
    a.dir = dir;
    clearInterval(a.timer);
    a.timer = null;
    if (dir !== 0) {
      a.timer = setInterval(() => {
        const max = Math.max(0, metrics.current.totalH - metrics.current.H);
        const y = Math.max(0, Math.min(max, scrollY.current + dir * 14));
        if (scrollRef.current) scrollRef.current.scrollTo({ y, animated: false });
      }, 16);
    }
  }, []);

  useEffect(
    () => () => {
      clearInterval(auto.current.timer);
      clearTimeout(scrollEndTimer.current);
    },
    []
  );

  const snapshotCurrentPositions = useCallback((baseMap, key, currentSlots, excludeId) => {
    const next = { ...(baseMap || {}) };
    Object.keys(currentSlots).forEach((wid) => {
      if (wid === excludeId) return;
      const sl = currentSlots[wid];
      if (!sl) return;
      next[wid] = { ...(next[wid] || {}), [key]: { gx: sl.gx, gy: sl.gy } };
    });
    return next;
  }, []);

  const onDragStart = useCallback(
    (id) => {
      dragRef.current = id;
      setDragId(id);
      if (onWidgetDragChange) onWidgetDragChange(true);
      const curSlot = slotsRef.current[id];
      if (curSlot) {
        const initialGhost = { gx: curSlot.gx, gy: curSlot.gy, gw: curSlot.gw, gh: curSlot.gh, swapId: null, swapTo: null };
        ghostRef.current = initialGhost;
        setGhost(initialGhost);
      }
      if (viewRef.current && viewRef.current.measureInWindow) {
        viewRef.current.measureInWindow((x, y) => {
          viewTop.current = y;
        });
      }
    },
    [onWidgetDragChange]
  );

  const onDragMove = useCallback(
    (id, cx, cy, moveY) => {
      const top = viewTop.current;
      const h = metrics.current.H;
      if (moveY && moveY < top + 56) setAuto(-1);
      else if (moveY && moveY > top + h - 56) setAuto(1);
      else setAuto(0);

      const meta = gridMetaRef.current;
      if (meta.autoArrange) {
        if (Date.now() - lastSwap.current < 200) return;
        const list = localRef.current;
        const hit = list.find((o) => {
          if (o === id) return false;
          const r = rectsRef.current[o];
          return r && cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
        });
        if (!hit) return;
        lastSwap.current = Date.now();
        setLocal((prev) => {
          const a = [...prev];
          const from = a.indexOf(id);
          const to = a.indexOf(hit);
          if (from < 0 || to < 0) return prev;
          a.splice(from, 1);
          a.splice(to, 0, id);
          return a;
        });
        return;
      }

      const curSlot = slotsRef.current[id];
      const curRect = rectsRef.current[id];
      if (!curSlot || !curRect) return;

      const stepX = meta.halfCellW + meta.GAP;
      const stepY = meta.halfCellH + meta.GAP;
      const tlX = cx - curRect.w / 2;
      const tlY = cy - curRect.h / 2;
      const rawGx = Math.round((tlX - meta.PAD) / stepX);
      const rawGy = Math.round((tlY - meta.topPad) / stepY);
      const clampedGx = Math.max(0, Math.min(meta.totalHalfCols - curSlot.gw, rawGx));
      const clampedGy = Math.max(0, rawGy);

      const list = localRef.current;
      const otherSlots = [];
      let hoveredId = null;
      for (let i = 0; i < list.length; i++) {
        const oid = list[i];
        if (oid === id) continue;
        const os = slotsRef.current[oid];
        const or = rectsRef.current[oid];
        if (os) otherSlots.push({ ...os, id: oid });
        if (!hoveredId && or && cx >= or.x && cx <= or.x + or.w && cy >= or.y && cy <= or.y + or.h) {
          hoveredId = oid;
        }
      }

      let nextGhost = null;

      if (hoveredId && slotsRef.current[hoveredId]) {
        const hs = slotsRef.current[hoveredId];
        if (slotsOverlap(clampedGx, clampedGy, curSlot.gw, curSlot.gh, hs.gx, hs.gy, hs.gw, hs.gh)) {
          const idSwapGx = Math.max(0, Math.min(meta.totalHalfCols - curSlot.gw, hs.gx));
          const idSwapGy = hs.gy;
          const otherSwapGx = Math.max(0, Math.min(meta.totalHalfCols - hs.gw, curSlot.gx));
          const otherSwapGy = curSlot.gy;

          const selfCollide = slotsOverlap(
            idSwapGx,
            idSwapGy,
            curSlot.gw,
            curSlot.gh,
            otherSwapGx,
            otherSwapGy,
            hs.gw,
            hs.gh
          );
          if (!selfCollide) {
            let thirdCollide = false;
            for (let i = 0; i < otherSlots.length; i++) {
              const s = otherSlots[i];
              if (s.id === hoveredId) continue;
              if (
                slotsOverlap(idSwapGx, idSwapGy, curSlot.gw, curSlot.gh, s.gx, s.gy, s.gw, s.gh) ||
                slotsOverlap(otherSwapGx, otherSwapGy, hs.gw, hs.gh, s.gx, s.gy, s.gw, s.gh)
              ) {
                thirdCollide = true;
                break;
              }
            }
            if (!thirdCollide) {
              nextGhost = {
                gx: idSwapGx,
                gy: idSwapGy,
                gw: curSlot.gw,
                gh: curSlot.gh,
                swapId: hoveredId,
                swapTo: { gx: otherSwapGx, gy: otherSwapGy },
              };
            }
          }
        }
      }

      if (!nextGhost) {
        const chosen = findNearestFreeSlot(
          otherSlots,
          clampedGx,
          clampedGy,
          curSlot.gw,
          curSlot.gh,
          meta.totalHalfCols
        );
        nextGhost = {
          gx: chosen.gx,
          gy: chosen.gy,
          gw: curSlot.gw,
          gh: curSlot.gh,
          swapId: null,
          swapTo: null,
        };
      }

      const prev = ghostRef.current;
      ghostRef.current = nextGhost;
      if (!prev || prev.gx !== nextGhost.gx || prev.gy !== nextGhost.gy || prev.swapId !== nextGhost.swapId) {
        setGhost(nextGhost);
      }
    },
    [setAuto]
  );

  const onDragEnd = useCallback(
    (id) => {
      setAuto(0);
      const meta = gridMetaRef.current;
      const g = ghostRef.current;
      const curSlots = slotsRef.current;
      let targetRect = rectsRef.current[id];

      if (!meta.autoArrange && g) {
        targetRect = {
          x: meta.PAD + g.gx * (meta.halfCellW + meta.GAP),
          y: meta.topPad + g.gy * (meta.halfCellH + meta.GAP),
          w: g.gw * meta.halfCellW + (g.gw - 1) * meta.GAP,
          h: g.gh * meta.halfCellH + (g.gh - 1) * meta.GAP,
        };
        update((p) => {
          const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
          const nextPos = snapshotCurrentPositions(basePos, meta.orientKey, curSlots, null);
          nextPos[id] = { ...(nextPos[id] || {}), [meta.orientKey]: { gx: g.gx, gy: g.gy } };
          if (g.swapId && g.swapTo) {
            nextPos[g.swapId] = {
              ...(nextPos[g.swapId] || {}),
              [meta.orientKey]: { gx: g.swapTo.gx, gy: g.swapTo.gy },
            };
          }
          return {
            ...p,
            widgetPositions: nextPos,
            widgets: { ...p.widgets, positions: nextPos },
          };
        });
      } else {
        onOrderChange(localRef.current);
      }

      dragRef.current = null;
      ghostRef.current = null;
      setDragId(null);
      setGhost(null);
      if (onWidgetDragChange) onWidgetDragChange(false);
      return targetRect;
    },
    [onOrderChange, setAuto, update, snapshotCurrentPositions, onWidgetDragChange]
  );

  const registerUpdate = useCallback((fn) => {
    dragUpdate.current = fn;
  }, []);
  const scrollGet = useCallback(() => scrollY.current, []);

  const maxFullCols = totalHalfCols / 2;

  const cycleSize = useCallback(
    (id) => {
      const def = widgetDef(id);
      const fits = def.sizes.filter((s) => Number(s.split('x')[0]) <= maxFullCols);
      if (!fits.length) return;
      const cur = sizeOf(id, settings.widgetSizes);
      const next = fits[(fits.indexOf(`${cur.w}x${cur.h}`) + 1) % fits.length];
      const curSlots = slotsRef.current;
      const meta = gridMetaRef.current;
      update((p) => {
        const nextState = { ...p, widgetSizes: { ...p.widgetSizes, [id]: next } };
        if (!meta.autoArrange) {
          const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
          const nextPos = snapshotCurrentPositions(basePos, meta.orientKey, curSlots, null);
          nextState.widgetPositions = nextPos;
          nextState.widgets = { ...p.widgets, positions: nextPos };
        }
        return nextState;
      });
    },
    [maxFullCols, settings.widgetSizes, update, snapshotCurrentPositions]
  );

  const hideWidget = useCallback(
    (id) => {
      const curSlots = slotsRef.current;
      const meta = gridMetaRef.current;
      setLocal((prev) => prev.filter((x) => x !== id));
      setOptionsId((cur) => (cur === id ? null : cur));
      update((p) => {
        const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
        const nextPos = !meta.autoArrange
          ? snapshotCurrentPositions(basePos, meta.orientKey, curSlots, id)
          : { ...basePos };
        if (isShortcutWidget(id) && id !== 'shortcut') {
          const nextMap = { ...(p.shortcutsMap || {}) };
          delete nextMap[id];
          delete nextPos[id];
          const nextSizes = { ...(p.widgetSizes || {}) };
          delete nextSizes[id];
          return {
            ...p,
            shortcutsMap: nextMap,
            widgetSizes: nextSizes,
            widgetPositions: nextPos,
            widgets: {
              ...p.widgets,
              order: p.widgets.order.filter((x) => x !== id),
              positions: nextPos,
            },
          };
        }
        return {
          ...p,
          widgetPositions: nextPos,
          widgets: {
            ...p.widgets,
            hidden: [...p.widgets.hidden.filter((x) => x !== id), id],
            positions: nextPos,
          },
        };
      });
    },
    [update, snapshotCurrentPositions]
  );

  const addWidget = useCallback(
    (id) => {
      const curSlots = slotsRef.current;
      const meta = gridMetaRef.current;
      update((p) => {
        const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
        const nextPos = !meta.autoArrange
          ? snapshotCurrentPositions(basePos, meta.orientKey, curSlots, null)
          : { ...basePos };
        if (id === 'shortcut' && !p.widgets.hidden.includes('shortcut')) {
          const newId = `shortcut_${Date.now().toString(36)}`;
          return {
            ...p,
            shortcutsMap: {
              ...(p.shortcutsMap || {}),
              [newId]: { type: 'cmd', target: '', cmd: null, label: '', icon: '' },
            },
            widgetPositions: nextPos,
            widgets: {
              ...p.widgets,
              order: [...p.widgets.order, newId],
              positions: nextPos,
            },
          };
        }
        return {
          ...p,
          widgetPositions: nextPos,
          widgets: {
            ...p.widgets,
            order: [...p.widgets.order.filter((x) => x !== id), id],
            hidden: p.widgets.hidden.filter((x) => x !== id),
            positions: nextPos,
          },
        };
      });
      setAdding(false);
      setEditing(true);
      clearTimeout(scrollEndTimer.current);
      scrollEndTimer.current = setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollToEnd({ animated: true });
      }, 250);
    },
    [update, snapshotCurrentPositions]
  );

  const editOverlay = (id) => {
    const curSize = sizeOf(id, settings.widgetSizes);
    const tiny = curSize.w <= 0.5 && curSize.h <= 0.5;
    const btnSz = tiny ? 24 : 29;
    const round = { borderRadius: classicUi ? btnSz / 2 : btnSz * Math.max(0.15, shape.btn) };
    const cardRadius = shape.pixel ? 0 : classicUi ? 20 : shape.card;
    return (
      <View
        style={[
          eo.layer,
          {
            borderRadius: cardRadius,
            borderWidth: 1,
            borderColor: ACCENT,
          },
        ]}
        pointerEvents="box-none"
      >
        {!tiny && (
          <Text style={[eo.name, fontOf(shape)]} numberOfLines={1} pointerEvents="none">
            {widgetDef(id).title}
          </Text>
        )}
        <Pressable
          style={[eo.btn, eo.tl, round, { width: btnSz, height: btnSz, top: tiny ? 4 : 8, left: tiny ? 4 : 8, backgroundColor: RED }]}
          onPress={() => hideWidget(id)}
          hitSlop={8}
        >
          <Ionicons name="close" size={tiny ? 14 : 16} color="#fff" />
        </Pressable>
        <Pressable
          style={[eo.btn, eo.tr, round, { width: btnSz, height: btnSz, top: tiny ? 4 : 8, right: tiny ? 4 : 8, backgroundColor: ACCENT }]}
          onPress={() => setOptionsId(id)}
          hitSlop={8}
        >
          <Ionicons name="options" size={tiny ? 13 : 15} color={C.onAccent} />
        </Pressable>
        <Pressable
          style={[
            eo.size,
            {
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.28)',
              borderRadius: 999,
              height: tiny ? 22 : 28,
              paddingHorizontal: tiny ? 7 : 11,
              marginTop: tiny ? 24 : 0,
            },
          ]}
          onPress={() => cycleSize(id)}
          hitSlop={8}
        >
          {!tiny && <Ionicons name="resize" size={12.5} color="#fff" style={{ marginRight: 5 }} />}
          <Text style={[eo.sizeText, { color: '#fff', fontSize: tiny ? 10 : 12, fontVariant: ['tabular-nums'] }]}>
            {curSize.w}×{curSize.h}
          </Text>
        </Pressable>
      </View>
    );
  };

  const isLightSurface = Boolean(isLight || (C && C.isLight));
  const widgetAccent = useMemo(
    () => (C.isLiquidGlass && !hasBitmapTexture ? ensureReadableAccent(ACCENT, isLightSurface) : ACCENT),
    [ACCENT, C.isLiquidGlass, hasBitmapTexture, isLightSurface]
  );
  const hapticsEnabled = settings && settings.ui ? settings.ui.haptics !== false : true;
  const themeBits = useMemo(
    () => ({ C, ACCENT: widgetAccent, shape, isLight, hapticsEnabled }),
    [C, widgetAccent, shape, isLight, hapticsEnabled]
  );

  const isTappableCardWidget = (id) => Boolean(isShortcutWidget(id) || id === 'clipboard' || id === 'weather');

  const renderWidget = (id, r) =>
    renderLiveWidget(id, r, {
      st,
      C,
      ACCENT: widgetAccent,
      RED,
      shape,
      isLight,
      themeBits,
      settings,
      wx,
      stats,
      perf,
      perfMissing,
      hist,
      battery,
      localBattery,
      batteryRefreshing,
      onRefreshBattery,
      media,
      hasTrack,
      togglePlay,
      onCmd,
      timer,
      connected,
      serverUrl,
      itemMap,
      renderIcon,
      recents,
      cardHandlesGlassPress: Boolean(C.isLiquidGlass && !hasBitmapTexture && !editing && isTappableCardWidget(id)),
      hapticsEnabled,
    });

  const renderToolBtn = (label, icon, onPress, primary) => {
    const toolGlass = Boolean(C.isLiquidGlass && !primary && !hasBitmapTexture);
    const primaryGlass = Boolean(C.isLiquidGlass && primary && !hasBitmapTexture);
    return (
    <Pressable
      onPress={onPress}
      style={[
        eo.tool,
        {
          borderRadius: 999,
          backgroundColor: primary ? ACCENT : C.card,
          borderColor: primary ? ACCENT : classicUi ? C.hairline : C.line,
          height: 38,
          paddingHorizontal: 14,
        },
        toolGlass && {
          overflow: 'hidden',
          borderWidth: 0,
          backgroundColor: isLight ? 'rgba(255,255,255,0.28)' : GLASS.control.tintColor,
        },
        primaryGlass && {
          overflow: 'hidden',
          borderWidth: 0,
        },
      ]}
    >
      {toolGlass ? (
        <>
          <BlurView
            pointerEvents="none"
            intensity={isLight ? 40 : 30}
            tint={Platform.OS === 'ios' ? (isLight ? 'systemUltraThinMaterialLight' : 'systemUltraThinMaterialDark') : isLight ? 'light' : 'dark'}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: isLight ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.04)' }]}
          />
          <LiquidGlassOverlay radius={999} isDark={!isLight} variant="pill" />
        </>
      ) : primaryGlass ? (
        <LiquidGlassOverlay radius={999} isDark={!isLight} variant="pill" accentColor={ACCENT} active />
      ) : null}
      {icon ? <Ionicons name={icon} size={15} color={primary ? C.onAccent : C.text} style={{ marginRight: 6 }} /> : null}
      <Text style={[eo.toolText, fontOf(shape), { color: primary ? C.onAccent : C.text, fontSize: 12.5 }]}>
        {label}
      </Text>
    </Pressable>
    );
  };

  const onLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nw = Math.round(layout.width);
    const nh = Math.round(layout.height);
    if (nw <= 0 || nh <= 0) return;
    if (!isTabletRef.current && isStaleOrientationLayout(nw, nh, isLandscapeRef.current)) return;
    const orient = isLandscapeRef.current ? 'landscape' : 'portrait';
    const next = { w: nw, h: nh };
    const prevCached = lastSizeByOrientRef.current[orient];
    if (shouldUpdateLayoutSize(prevCached, next, 1)) {
      lastSizeByOrientRef.current[orient] = next;
    }
    setSize((prev) =>
      prev.orientation === orient && !shouldUpdateLayoutSize(prev, next, 1)
        ? prev
        : { w: nw, h: nh, orientation: orient }
    );
  }, []);

  const ghostFrame = useMemo(() => {
    if (!dragId) return null;
    if (!autoArrange && ghost) return slotToRect(ghost.gx, ghost.gy, ghost.gw, ghost.gh);
    if (autoArrange && rects[dragId]) return rects[dragId];
    return null;
  }, [dragId, autoArrange, ghost, rects, slotToRect]);

  const barHidden = !editing && Boolean(chromeHidden);
  const barRight = editBarOffset && typeof editBarOffset.right === 'number' ? editBarOffset.right : 12;
  const barBottom = editBarOffset && typeof editBarOffset.bottom === 'number' ? editBarOffset.bottom : 12;
  const barGlassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const editBarAnimStyle =
    !editing && chromeAnim
      ? barGlassOn
        ? {
            transform: [
              {
                translateY: chromeAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [barBottom + 64 + r.edgeInsets.bottom, 0],
                  extrapolate: 'clamp',
                }),
              },
              { scale: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1], extrapolate: 'clamp' }) },
            ],
          }
        : {
            opacity: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [
              { translateY: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 0], extrapolate: 'clamp' }) },
              { scale: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1], extrapolate: 'clamp' }) },
            ],
          }
      : null;

  return (
    <View ref={viewRef} style={{ flex: 1 }} onLayout={onLayout}>
      {containerWidth > 0 && (
        <ScrollView
          ref={scrollRef}
          scrollEnabled={dragId === null}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => {
            if (!dragRef.current && onScrollReveal) onScrollReveal();
          }}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
            if (dragUpdate.current) dragUpdate.current();
          }}
          contentContainerStyle={{ height: totalH, paddingBottom: miniBottomPad }}
        >
          {ghostFrame && (
            C.isLiquidGlass ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: ghostFrame.x,
                  top: ghostFrame.y,
                  width: ghostFrame.w,
                  height: ghostFrame.h,
                  borderRadius: shape.pixel ? 0 : classicUi ? 20 : shape.card,
                  borderWidth: 1.5,
                  borderColor: `${ACCENT}B8`,
                  backgroundColor: isLight ? 'rgba(255,255,255,0.34)' : 'rgba(18,24,36,0.32)',
                  shadowColor: ACCENT,
                  shadowOpacity: isLight ? 0.24 : 0.44,
                  shadowRadius: 14,
                  shadowOffset: { width: 0, height: 0 },
                  elevation: 4,
                  zIndex: 1,
                }}
              >
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      borderRadius: Math.max(0, (shape.pixel ? 0 : classicUi ? 20 : shape.card) - 1.5),
                      overflow: 'hidden',
                    },
                  ]}
                >
                  <LinearGradient
                    pointerEvents="none"
                    colors={
                      isLight
                        ? [`${ACCENT}26`, 'rgba(255,255,255,0.28)', `${ACCENT}14`]
                        : [`${ACCENT}30`, 'rgba(255,255,255,0.06)', `${ACCENT}18`]
                    }
                    locations={[0, 0.5, 1]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                </View>
              </View>
            ) : (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: ghostFrame.x,
                  top: ghostFrame.y,
                  width: ghostFrame.w,
                  height: ghostFrame.h,
                  borderRadius: shape.pixel ? 0 : classicUi ? 20 : shape.card,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: ACCENT,
                  backgroundColor: C.accentSoft || `${ACCENT}24`,
                  zIndex: 1,
                }}
              />
            )
          )}

          {local.map((id) => {
            const rect = rects[id];
            if (!rect) return null;
            return (
              <DashWidget
                key={id}
                id={id}
                rect={rect}
                orientation={r.orientation}
                dragging={dragId === id}
                locked={locked}
                haptics={settings.ui.haptics}
                scrollGet={scrollGet}
                registerUpdate={registerUpdate}
                onDragStart={onDragStart}
                onDragMove={onDragMove}
                onDragEnd={onDragEnd}
                cardStyle={st.card}
                editing={editing}
                tappable={isTappableCardWidget(id)}
                overlay={editing ? editOverlay(id) : null}
              >
                {renderWidget(id, rect)}
              </DashWidget>
            );
          })}

          {local.length === 0 && !editing && (
            <View style={{ flex: 1, height: containerHeight, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }} pointerEvents="none">
              <Text style={st.hint}>Henüz widget yok — eklemek için Düzenle’ye dokunun</Text>
            </View>
          )}

          {editing && (
            <Text style={[st.hint, { position: 'absolute', left: 12, right: 12, top: Math.max(PAD, gridPixelH + 8) }]} pointerEvents="none">
              {locked
                ? 'Düzen kilitli — Ayarlar’dan açabilirsiniz'
                : autoArrange
                  ? '× kaldır · ayar simgesi seçenekler · alttaki düğme boyut'
                  : 'Serbest yerleşim: istediğin konuma sürükle · × kaldır · boyut değiştir'}
            </Text>
          )}
        </ScrollView>
      )}

      <Animated.View
        pointerEvents={barHidden ? 'none' : 'box-none'}
        style={[eo.bar, { right: barRight, bottom: barBottom }, editBarAnimStyle]}
      >
        <View pointerEvents={barHidden ? 'none' : 'auto'} style={eo.barRow}>
          {editing ? (
            <>
              {renderToolBtn('+ Ekle', null, () => setAdding(true), false)}
              {renderToolBtn('Bitti', 'checkmark', () => setEditing(false), true)}
            </>
          ) : (
            renderToolBtn('Düzenle', 'create-outline', () => setEditing(true), false)
          )}
        </View>
      </Animated.View>

      {optionsId && (
        <WidgetOptions
          id={optionsId}
          settings={settings}
          update={update}
          catalog={catalog}
          renderIcon={renderIcon}
          onClose={() => setOptionsId(null)}
        />
      )}
      {adding && <AddWidget hidden={settings.widgets.hidden} onAdd={addWidget} onClose={() => setAdding(false)} />}
    </View>
  );
});

export default Home;

const eo = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(9,11,15,0.58)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  name: { color: '#fff', fontSize: 11.5, fontWeight: '600', letterSpacing: 0.1, paddingHorizontal: 40, marginBottom: 8 },
  btn: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  tl: { left: 8 },
  tr: { right: 8 },
  size: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  sizeText: { fontWeight: '700' },
  bar: { position: 'absolute', zIndex: 35, elevation: 12 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  toolText: { fontWeight: '600', letterSpacing: -0.1 },
});
