import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Dimensions,
  Easing,
  FlatList,
  Image,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
  useColorScheme,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons, MaterialCommunityIcons, Feather, FontAwesome5 } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient as SvgRadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import { Pressable } from './src/components/Press';
import {
  GlassCardSheen,
  getLiquidGlassBorder,
  LiquidGlass,
  LiquidGlassOverlay,
  LiquidGlassCircleOverlay,
} from './src/components/LiquidGlass';
import { useGlassPress, GlassPressLight } from './src/components/useGlassPress';
import YoutubeLiveArtSlot from './src/components/YoutubeLiveArtSlot';
import { VolumeSlider, MediaProgress, CompactSeekBar, SpotifyVerticalVolume, MarqueeText, LyricsBox, SpotifyListModal } from './src/components/MediaControls';

import TabEditor from './src/components/TabEditor';
import { setWidgetEditorBatteryLive } from './src/components/WidgetEditor';
import TimerView from './src/components/TimerView';
import OnboardingModal, { getOnboardingCompleted } from './src/components/OnboardingModal';
import ClipboardModal from './src/components/ClipboardModal';
import MacroBlueprintModal from './src/components/MacroBlueprintModal';
import {
  ClassicHeader,
  ClassicBottomBar,
  ClassicSidebar,
  ClassicCategoryStrip,
} from './src/components/ClassicChrome';
import DeckSlotModal from './src/components/DeckSlotModal';
import { setSoundEnabled } from './src/utils/clickSound';
import { getServerUrl, subscribeServerUrl, normalizeServerUrl } from './src/utils/serverUrl';
import {
  fetchJson,
  sendCommand,
  runMacro,
  stopMacro,
  getCachedMacroStatus,
  setCachedMacros,
  ensureDeviceId,
  registerDevice,
  getDeviceProfile,
  saveDeviceProfile,
  subscribeRemoteProfileVersion,
  getCachedBattery,
  getBattery,
  refreshBattery,
  connectBatteryWs,
  subscribeLocalPhoneBattery,
} from './src/utils/api';
import {
  useResponsive,
  clamp,
  UiScaleProvider,
  scaleFonts,
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
  shouldUpdateLayoutSpan,
} from './src/utils/responsive';
import { ThemeContext, buildTheme, useTheme, surface, corners, fontOf, GLASS } from './src/themes/theme';
import { PixelBackground, PixelTexture } from './src/themes/PixelBackground';
import { SpiderBackground, SpiderTexture, SpiderOverlay } from './src/themes/SpiderBackground';
import { SkinBackground, SkinTexture, isKit, skinPress, kitTile } from './src/themes/SkinKit';
import { DEFAULT_SETTINGS, mergeSettings, PERF_WIDGETS, getThemeAccentOverride } from './src/data/settings';
import { pushHistory } from './src/data/metrics';
import Home, { DeckWidgetSlot } from './src/screens/Home';
import DeckScreen from './src/screens/DeckScreen';
import TouchpadScreen from './src/screens/TouchpadScreen';
import SettingsPage from './src/screens/SettingsPage';

if (typeof ErrorUtils !== 'undefined' && ErrorUtils.setGlobalHandler) {
  const prevHandler = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    if (isFatal) {
      if (prevHandler) prevHandler(error, isFatal);
      return;
    }
    if (__DEV__) {
      const msg = String((error && error.message) || '');
      if (msg.includes('immutable') || msg.includes('frozen') || msg.includes('actualDuration') || msg.includes('lanes')) {
        return;
      }
    }
    if (prevHandler) prevHandler(error, isFatal);
  });
}

const SETTINGS_CACHE_KEY = 'sirinduzdeck:settings_cache_v1';
const MACROS_CACHE_KEY = 'sirinduzdeck:macros_cache_v1';
const TABS_CACHE_KEY = 'sirinduzdeck:tabs_cache_v1';
const PROFILE_META_CACHE_KEY = 'sirinduzdeck:device_profile_meta_v1';
const DEVICE_NAME_CACHE_KEY = 'sirinduz_device_name';
const HEARTBEAT_INTERVAL_MS = 25000;

function getDefaultDeviceName() {
  if (Platform.OS === 'ios') return Platform.isPad ? 'iPad' : 'iPhone';
  if (Platform.OS === 'android') {
    const model = Platform.constants && Platform.constants.Model ? String(Platform.constants.Model).trim() : '';
    if (model && !/^sdk_/i.test(model)) return model;
    return 'Android';
  }
  return 'Web';
}

function getDeviceScreenDimensions() {
  const win = Dimensions.get('window');
  const scr = Dimensions.get('screen');
  const width = Math.round((win && win.width) || (scr && scr.width) || 360);
  const height = Math.round((win && win.height) || (scr && scr.height) || 640);
  const scale = Number((win && win.scale) || (scr && scr.scale) || 1);
  return { width, height, scale };
}

function buildDeviceProfilePayload(curSettings, curTabs, curMacros) {
  const s = curSettings || DEFAULT_SETTINGS;
  const layoutRest = { ...s };
  delete layoutRest.theme;
  delete layoutRest.customAccent;
  delete layoutRest.themeAccents;
  delete layoutRest.customBase;
  delete layoutRest.liquidGlass;
  const activeTheme = s.theme || 'system';
  const themeAccents =
    s.themeAccents && typeof s.themeAccents === 'object' && !Array.isArray(s.themeAccents)
      ? s.themeAccents
      : {};
  return {
    layout: {
      ...layoutRest,
      customTabs: Array.isArray(curTabs) ? curTabs : [],
    },
    macros: Array.isArray(curMacros) ? curMacros : [],
    theme: {
      id: activeTheme,
      customAccent: getThemeAccentOverride(s, activeTheme),
      themeAccents,
      customBase: s.customBase || null,
      liquidGlass: Boolean(s.liquidGlass),
    },
  };
}

const THEME_SETTING_KEYS = ['theme', 'customAccent', 'themeAccents', 'customBase', 'liquidGlass'];
const ALL_PROFILE_SECTIONS = ['layout', 'theme', 'macros'];

function normalizeDirtySections(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = typeof list[i] === 'string' ? list[i].trim() : '';
    if (item && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function detectChangedSettingsSections(prevSettings, nextSettings) {
  const prev = prevSettings || DEFAULT_SETTINGS;
  const next = nextSettings || DEFAULT_SETTINGS;
  const sections = [];
  const themeChanged = THEME_SETTING_KEYS.some((key) => JSON.stringify(prev[key]) !== JSON.stringify(next[key]));
  if (themeChanged) sections.push('theme');
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  let layoutChanged = false;
  keys.forEach((key) => {
    if (layoutChanged || THEME_SETTING_KEYS.includes(key)) return;
    if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) {
      layoutChanged = true;
    }
  });
  if (layoutChanged) sections.push('layout');
  return sections.length > 0 ? sections : ['layout', 'theme'];
}

function buildPartialDeviceProfilePayload(curSettings, curTabs, curMacros, sections) {
  const full = buildDeviceProfilePayload(curSettings, curTabs, curMacros);
  const cleanSections = normalizeDirtySections(sections);
  if (cleanSections.length === 0) return full;
  const partial = {};
  cleanSections.forEach((sec) => {
    if (Object.prototype.hasOwnProperty.call(full, sec)) {
      partial[sec] = full[sec];
    }
  });
  return Object.keys(partial).length > 0 ? partial : full;
}

function mergeRemoteUntouchedProfile(remoteProfile, localSettings, localTabs, localMacros, dirtySections) {
  const dirtySet = new Set(normalizeDirtySections(dirtySections));
  const remoteExtracted = extractDeviceProfileState(remoteProfile, localSettings, localTabs, localMacros);
  const nextMacros = dirtySet.has('macros') ? localMacros : remoteExtracted.nextMacros;
  const nextTabs = dirtySet.has('layout') ? localTabs : remoteExtracted.nextTabs;
  let nextSettings;
  if (dirtySet.has('layout') && dirtySet.has('theme')) {
    nextSettings = localSettings;
  } else if (!dirtySet.has('layout') && !dirtySet.has('theme')) {
    nextSettings = remoteExtracted.nextSettings;
  } else if (dirtySet.has('theme')) {
    const combined = { ...remoteExtracted.nextSettings };
    THEME_SETTING_KEYS.forEach((key) => {
      combined[key] = localSettings[key];
    });
    nextSettings = mergeSettings(combined);
  } else {
    const combined = { ...localSettings };
    THEME_SETTING_KEYS.forEach((key) => {
      combined[key] = remoteExtracted.nextSettings[key];
    });
    nextSettings = mergeSettings(combined);
  }
  return { nextSettings, nextTabs, nextMacros };
}

function extractDeviceProfileState(profile, fallbackSettings, fallbackTabs, fallbackMacros) {
  const raw = profile && typeof profile === 'object' ? profile : {};
  const rawLayout = raw.layout && typeof raw.layout === 'object' && !Array.isArray(raw.layout) ? raw.layout : null;
  const rawTheme = raw.theme;

  let nextSettingsInput = { ...(fallbackSettings || DEFAULT_SETTINGS) };
  if (rawLayout) {
    const nestedSettings =
      rawLayout.settings && typeof rawLayout.settings === 'object' && !Array.isArray(rawLayout.settings)
        ? rawLayout.settings
        : null;
    const directLayout = { ...rawLayout };
    delete directLayout.customTabs;
    delete directLayout.tabs;
    delete directLayout.settings;
    nextSettingsInput = {
      ...nextSettingsInput,
      ...(nestedSettings || {}),
      ...directLayout,
    };
  }

  if (typeof rawTheme === 'string' && rawTheme.trim()) {
    nextSettingsInput.theme = rawTheme.trim();
  } else if (rawTheme && typeof rawTheme === 'object' && !Array.isArray(rawTheme)) {
    if (typeof rawTheme.id === 'string' && rawTheme.id.trim()) {
      nextSettingsInput.theme = rawTheme.id.trim();
    } else if (typeof rawTheme.theme === 'string' && rawTheme.theme.trim()) {
      nextSettingsInput.theme = rawTheme.theme.trim();
    }
    if ('themeAccents' in rawTheme && rawTheme.themeAccents && typeof rawTheme.themeAccents === 'object' && !Array.isArray(rawTheme.themeAccents)) {
      nextSettingsInput.themeAccents = rawTheme.themeAccents;
    } else if ('customAccent' in rawTheme) {
      delete nextSettingsInput.themeAccents;
      nextSettingsInput.customAccent = rawTheme.customAccent;
    }
    if ('customAccent' in rawTheme) nextSettingsInput.customAccent = rawTheme.customAccent;
    if ('customBase' in rawTheme) nextSettingsInput.customBase = rawTheme.customBase;
    if ('liquidGlass' in rawTheme) nextSettingsInput.liquidGlass = Boolean(rawTheme.liquidGlass);
  }

  const nextSettings = mergeSettings(nextSettingsInput);
  const nextTabs =
    rawLayout && Array.isArray(rawLayout.customTabs)
      ? rawLayout.customTabs
      : rawLayout && Array.isArray(rawLayout.tabs)
        ? rawLayout.tabs
        : Array.isArray(fallbackTabs)
          ? fallbackTabs
          : [];
  const nextMacros = Array.isArray(raw.macros)
    ? raw.macros
    : Array.isArray(fallbackMacros)
      ? fallbackMacros
      : [];

  return { nextSettings, nextTabs, nextMacros };
}
const RAIL_W = 90;
const ARC_STEP = 60;
const ARC_GAP = 64;
const GRID_PAD = 12;
const THUMB = 20;
const TOUCH_H = 44;
const LYRICS_H = 112;
const LAZY_PROFILES = ['focus', 'launcher', 'corner_arc', 'bottom_sheet', 'header_bar', 'carousel_strip', 'control_center', 'corner_stack', 'free_bubble'];
const POP_PROFILES = ['launcher', 'corner_arc', 'bottom_sheet', 'header_bar', 'carousel_strip', 'control_center', 'corner_stack', 'free_bubble'];
const MC_PLAY = require('./img/mc_play.png');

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

const AmbientGlassBackdrop = React.memo(function AmbientGlassBackdrop({ bg, accent, isLight }) {
  const r = useResponsive();
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);

  if (isLight) {
    const topGlow = withAlpha(accent, 0.16);
    const midTint = withAlpha(accent, 0.05);
    const baseMid = withAlpha(bg, 0);
    const cornerGlow = 'rgba(148,163,184,0.18)';
    const edgeGlow = withAlpha(accent, 0.1);
    const bandGlow = withAlpha(accent, 0.09);
    const coolGlow = 'rgba(99,102,241,0.07)';

    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LinearGradient
          pointerEvents="none"
          colors={[topGlow, midTint, baseMid, cornerGlow]}
          locations={[0, 0.3, 0.62, 1]}
          start={{ x: 0.05, y: 0 }}
          end={{ x: 0.95, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[baseMid, baseMid, edgeGlow]}
          locations={[0, 0.56, 1]}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.85 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[baseMid, bandGlow, baseMid]}
          locations={[0.18, 0.5, 0.82]}
          start={{ x: 0, y: 0.35 }}
          end={{ x: 1, y: 0.65 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[baseMid, baseMid, coolGlow]}
          locations={[0, 0.5, 1]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  const isLandscape = r.isLandscape;
  const spotR = Math.round(w * 0.70);
  const blueCx = Math.round(w * 0.86);
  const blueCy = Math.round(h * 0.14);
  const violetCx = Math.round(w * (isLandscape ? 0.28 : 0.14));
  const violetCy = Math.round(h * (isLandscape ? 0.74 : 0.84));
  const blueGradId = `amb_b_${uid}`;
  const violetGradId = `amb_v_${uid}`;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#0d111d' }]}>
      <Svg pointerEvents="none" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgRadialGradient id={blueGradId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor="#286EAA" stopOpacity={0.30} />
            <Stop offset="32%" stopColor="#286EAA" stopOpacity={0.18} />
            <Stop offset="65%" stopColor="#286EAA" stopOpacity={0.06} />
            <Stop offset="100%" stopColor="#286EAA" stopOpacity={0} />
          </SvgRadialGradient>
          <SvgRadialGradient id={violetGradId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor="#5A46AA" stopOpacity={0.26} />
            <Stop offset="32%" stopColor="#5A46AA" stopOpacity={0.15} />
            <Stop offset="65%" stopColor="#5A46AA" stopOpacity={0.05} />
            <Stop offset="100%" stopColor="#5A46AA" stopOpacity={0} />
          </SvgRadialGradient>
        </Defs>
        <Circle cx={blueCx} cy={blueCy} r={spotR} fill={`url(#${blueGradId})`} />
        <Circle cx={violetCx} cy={violetCy} r={spotR} fill={`url(#${violetGradId})`} />
      </Svg>
    </View>
  );
});

function parseRgbColor(color) {
  const s = String(color || '').trim();
  const hex = /^#?([0-9a-f]{6})/i.exec(s);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  if (rgb) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  }
  return null;
}

function mixRgbColor(a, b, t) {
  return [
    Math.max(0, Math.min(255, Math.round(a[0] + (b[0] - a[0]) * t))),
    Math.max(0, Math.min(255, Math.round(a[1] + (b[1] - a[1]) * t))),
    Math.max(0, Math.min(255, Math.round(a[2] + (b[2] - a[2]) * t))),
  ];
}

function rgbToHex(rgb) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(rgb[0])}${h(rgb[1])}${h(rgb[2])}`;
}

function rgbLuma(rgb) {
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

function ensureMinLuma(rgb, minLuma, liftTarget) {
  const cur = rgbLuma(rgb);
  if (cur >= minLuma) return rgb;
  const targetLuma = rgbLuma(liftTarget);
  const denom = Math.max(0.05, targetLuma - cur);
  const t = Math.min(0.82, Math.max(0, (minLuma - cur) / denom));
  return mixRgbColor(rgb, liftTarget, t);
}

function resolveAmbientBaseGlow({ themeId, settingsThemeId, bgColor, accentColor, isLight }) {
  const accentRgb = parseRgbColor(accentColor) || (isLight ? [37, 99, 235] : [59, 130, 246]);
  const bgRgb = parseRgbColor(bgColor) || (isLight ? [243, 245, 248] : [9, 11, 16]);

  if (isLight) {
    const mistCore = mixRgbColor(accentRgb, [255, 255, 255], 0.28);
    const mistMid = mixRgbColor(accentRgb, [148, 163, 184], 0.44);
    return {
      core: rgbToHex(mistCore),
      mid: rgbToHex(mistMid),
      outer: '#CBD5E1',
      peakOpacity: 0.12,
      lowerPeakOpacity: 0.08,
    };
  }

  const isMonochromeDark =
    settingsThemeId === 'dark' ||
    themeId === 'minimal' ||
    themeId === 'relief' ||
    themeId === 'brutal';

  if (isMonochromeDark) {
    return {
      core: '#6B7C94',
      mid: '#4B5A70',
      outer: '#2D3847',
      peakOpacity: 0.28,
      lowerPeakOpacity: 0.11,
    };
  }

  const isMidnightDefault =
    settingsThemeId === 'system' ||
    themeId === 'glass' ||
    themeId === 'cockpit' ||
    themeId === 'blueprint' ||
    themeId === 'schematic';

  if (isMidnightDefault) {
    return {
      core: '#324C78',
      mid: '#233759',
      outer: '#162338',
      peakOpacity: 0.32,
      lowerPeakOpacity: 0.13,
    };
  }

  const liftedAccent = ensureMinLuma(accentRgb, 0.34, [168, 184, 212]);
  const mutedCore = mixRgbColor(liftedAccent, [88, 108, 138], 0.28);
  const mutedMid = mixRgbColor(mutedCore, bgRgb, 0.36);
  const mutedOuter = mixRgbColor(mutedMid, bgRgb, 0.48);

  return {
    core: rgbToHex(mutedCore),
    mid: rgbToHex(mutedMid),
    outer: rgbToHex(mutedOuter),
    peakOpacity: 0.30,
    lowerPeakOpacity: 0.12,
  };
}

const SPOTLIGHT_SCALE = 2.5;
const EDGE_FEATHER_RATIO = 0.22;

const AlbumArtSpotlight = React.memo(function AlbumArtSpotlight({
  uri,
  size,
  centerX,
  centerY,
  bgColor,
  accentColor,
  isLight,
  themeId,
  settingsThemeId,
  portrait,
  screenWidth,
  screenHeight,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const spotlightSize = Math.max(240, Math.round(size * SPOTLIGHT_SCALE));
  const featherPx = Math.ceil(spotlightSize * EDGE_FEATHER_RATIO);
  const targetOpacity = isLight ? 0.30 : 0.64;
  const cleanUri = uri ? String(uri) : null;

  const [slotAUri, setSlotAUri] = useState(null);
  const [slotBUri, setSlotBUri] = useState(null);
  const [topSlot, setTopSlot] = useState('A');

  const opacityA = useRef(new Animated.Value(0)).current;
  const opacityB = useRef(new Animated.Value(0)).current;
  const layerOpacity = useRef(new Animated.Value(0)).current;

  const activeSlotRef = useRef('A');
  const slotUriRef = useRef({ A: null, B: null });
  const pendingRef = useRef(null);
  const targetRef = useRef(null);
  const revealedRef = useRef(false);
  const targetOpacityRef = useRef(targetOpacity);
  const layerAnimRef = useRef(null);
  const crossAnimRef = useRef(null);
  const loadTimerRef = useRef(null);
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

  const clearLoadTimer = useCallback(() => {
    if (loadTimerRef.current) {
      clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
  }, []);

  const clearGrace = useCallback(() => {
    if (graceTimerRef.current) {
      clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearLoadTimer();
    clearGrace();
    stopLayerAnim();
    stopCrossAnim();
  }, [clearLoadTimer, clearGrace, stopLayerAnim, stopCrossAnim]);

  const startTransition = useCallback(
    (incomingSlot, loadedUri) => {
      const pending = pendingRef.current;
      if (!pending || pending.slot !== incomingSlot || pending.uri !== loadedUri || pending.started) return;
      if (targetRef.current !== loadedUri) return;

      clearLoadTimer();
      pending.started = true;

      const outgoingSlot = incomingSlot === 'A' ? 'B' : 'A';
      const inOpacity = incomingSlot === 'A' ? opacityA : opacityB;
      const outOpacity = outgoingSlot === 'A' ? opacityA : opacityB;

      if (!revealedRef.current) {
        pendingRef.current = null;
        revealedRef.current = true;
        activeSlotRef.current = incomingSlot;
        inOpacity.setValue(1);
        outOpacity.setValue(0);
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
        return;
      }

      stopCrossAnim();
      const anim = Animated.parallel([
        Animated.timing(inOpacity, {
          toValue: 1,
          duration: 450,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(outOpacity, {
          toValue: 0,
          duration: 450,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      crossAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (crossAnimRef.current === anim) crossAnimRef.current = null;
        if (!finished || targetRef.current !== loadedUri) return;
        pendingRef.current = null;
        activeSlotRef.current = incomingSlot;
      });
    },
    [clearLoadTimer, stopLayerAnim, stopCrossAnim, opacityA, opacityB, layerOpacity]
  );

  useEffect(() => {
    if (cleanUri) {
      clearGrace();
      const curSlot = activeSlotRef.current;
      const curUri = slotUriRef.current[curSlot];

      if (!slotUriRef.current.A && !slotUriRef.current.B) {
        clearLoadTimer();
        stopLayerAnim();
        stopCrossAnim();
        targetRef.current = cleanUri;
        activeSlotRef.current = 'A';
        slotUriRef.current.A = cleanUri;
        pendingRef.current = { slot: 'A', uri: cleanUri, started: false };
        revealedRef.current = false;
        opacityA.setValue(1);
        opacityB.setValue(0);
        layerOpacity.setValue(0);
        setTopSlot('A');
        setSlotAUri(cleanUri);
        loadTimerRef.current = setTimeout(() => {
          loadTimerRef.current = null;
          startTransition('A', cleanUri);
        }, 1800);
        return;
      }

      if (cleanUri === curUri) {
        clearLoadTimer();
        pendingRef.current = null;
        targetRef.current = cleanUri;
        stopCrossAnim();
        const curOpacity = curSlot === 'A' ? opacityA : opacityB;
        const otherOpacity = curSlot === 'A' ? opacityB : opacityA;
        if (revealedRef.current) {
          const anim = Animated.parallel([
            Animated.timing(curOpacity, {
              toValue: 1,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(otherOpacity, {
              toValue: 0,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]);
          crossAnimRef.current = anim;
          anim.start(({ finished }) => {
            if (crossAnimRef.current === anim) crossAnimRef.current = null;
          });
          stopLayerAnim();
          const lAnim = Animated.timing(layerOpacity, {
            toValue: targetOpacityRef.current,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          });
          layerAnimRef.current = lAnim;
          lAnim.start(({ finished }) => {
            if (finished && layerAnimRef.current === lAnim) layerAnimRef.current = null;
          });
        }
        return;
      }

      clearLoadTimer();
      stopCrossAnim();
      targetRef.current = cleanUri;

      const incomingSlot = curSlot === 'A' ? 'B' : 'A';
      const curOpacity = curSlot === 'A' ? opacityA : opacityB;
      const inOpacity = incomingSlot === 'A' ? opacityA : opacityB;
      const alreadyLoaded = slotUriRef.current[incomingSlot] === cleanUri;

      if (revealedRef.current) {
        curOpacity.setValue(1);
      }
      inOpacity.setValue(0);
      slotUriRef.current[incomingSlot] = cleanUri;
      pendingRef.current = { slot: incomingSlot, uri: cleanUri, started: false };
      setTopSlot(incomingSlot);
      if (incomingSlot === 'A') {
        setSlotAUri(cleanUri);
      } else {
        setSlotBUri(cleanUri);
      }

      if (alreadyLoaded) {
        startTransition(incomingSlot, cleanUri);
      } else {
        loadTimerRef.current = setTimeout(() => {
          loadTimerRef.current = null;
          startTransition(incomingSlot, cleanUri);
        }, 1800);
      }
      return;
    }

    clearLoadTimer();
    stopCrossAnim();
    targetRef.current = null;
    pendingRef.current = null;
    if (!slotUriRef.current.A && !slotUriRef.current.B) return;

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
          revealedRef.current = false;
          slotUriRef.current = { A: null, B: null };
          activeSlotRef.current = 'A';
          opacityA.setValue(0);
          opacityB.setValue(0);
          setSlotAUri(null);
          setSlotBUri(null);
        }
      });
    }, 900);
  }, [cleanUri, clearLoadTimer, clearGrace, stopLayerAnim, stopCrossAnim, opacityA, opacityB, layerOpacity, startTransition]);

  useEffect(() => {
    if ((slotUriRef.current.A || slotUriRef.current.B) && targetRef.current && revealedRef.current) {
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

  const handleSlotALoad = useCallback(() => {
    const uriA = slotUriRef.current.A;
    if (uriA) startTransition('A', uriA);
  }, [startTransition]);

  const handleSlotBLoad = useCallback(() => {
    const uriB = slotUriRef.current.B;
    if (uriB) startTransition('B', uriB);
  }, [startTransition]);

  const vignetteColor = bgColor || (isLight ? '#F3F5F8' : '#090B0F');
  const ambientGlow = useMemo(
    () =>
      resolveAmbientBaseGlow({
        themeId,
        settingsThemeId,
        bgColor: vignetteColor,
        accentColor,
        isLight,
      }),
    [themeId, settingsThemeId, vignetteColor, accentColor, isLight]
  );
  const baseMistGradId = `spbase_${uid}`;
  const lowerMistGradId = `splow_${uid}`;
  const vignetteGradId = `spvig_${uid}`;
  const topGradId = `sptop_${uid}`;
  const bottomGradId = `spbot_${uid}`;
  const leftGradId = `spleft_${uid}`;
  const rightGradId = `spright_${uid}`;
  const blurVal = Platform.OS === 'ios' ? 85 : 70;
  const hasArt = Boolean(slotAUri || slotBUri);
  const positioned = Number.isFinite(centerX) && Number.isFinite(centerY);
  const peak = ambientGlow.peakOpacity;
  const lowerPeak = ambientGlow.lowerPeakOpacity;
  const showLowerMist = Boolean(positioned && portrait && screenWidth > 0 && screenHeight > 0);
  const lowerMistW = showLowerMist ? Math.round(screenWidth * 1.12) : 0;
  const lowerMistH = showLowerMist ? Math.round(Math.min(screenHeight * 0.34, 300)) : 0;

  const spotlightNode = (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        ...(positioned
          ? {
              left: centerX - spotlightSize / 2,
              top: centerY - spotlightSize / 2,
            }
          : null),
        width: spotlightSize,
        height: spotlightSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { opacity: layerOpacity, overflow: 'hidden' },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, zIndex: topSlot === 'A' ? 2 : 1 },
          ]}
        >
          {slotAUri ? (
            <Image
              source={{ uri: slotAUri }}
              fadeDuration={0}
              onLoad={handleSlotALoad}
              blurRadius={blurVal}
              resizeMode="cover"
              style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.1 }] }]}
            />
          ) : null}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityB, zIndex: topSlot === 'B' ? 2 : 1 },
          ]}
        >
          {slotBUri ? (
            <Image
              source={{ uri: slotBUri }}
              fadeDuration={0}
              onLoad={handleSlotBLoad}
              blurRadius={blurVal}
              resizeMode="cover"
              style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.1 }] }]}
            />
          ) : null}
        </Animated.View>
      </Animated.View>

      {hasArt ? (
        <Svg
          pointerEvents="none"
          width={spotlightSize}
          height={spotlightSize}
          viewBox={`0 0 ${spotlightSize} ${spotlightSize}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <SvgLinearGradient id={topGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={vignetteColor} stopOpacity={1} />
              <Stop offset="28%" stopColor={vignetteColor} stopOpacity={0.68} />
              <Stop offset="62%" stopColor={vignetteColor} stopOpacity={0.22} />
              <Stop offset="100%" stopColor={vignetteColor} stopOpacity={0} />
            </SvgLinearGradient>
            <SvgLinearGradient id={bottomGradId} x1="0%" y1="100%" x2="0%" y2="0%">
              <Stop offset="0%" stopColor={vignetteColor} stopOpacity={1} />
              <Stop offset="28%" stopColor={vignetteColor} stopOpacity={0.68} />
              <Stop offset="62%" stopColor={vignetteColor} stopOpacity={0.22} />
              <Stop offset="100%" stopColor={vignetteColor} stopOpacity={0} />
            </SvgLinearGradient>
            <SvgLinearGradient id={leftGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={vignetteColor} stopOpacity={1} />
              <Stop offset="28%" stopColor={vignetteColor} stopOpacity={0.68} />
              <Stop offset="62%" stopColor={vignetteColor} stopOpacity={0.22} />
              <Stop offset="100%" stopColor={vignetteColor} stopOpacity={0} />
            </SvgLinearGradient>
            <SvgLinearGradient id={rightGradId} x1="100%" y1="0%" x2="0%" y2="0%">
              <Stop offset="0%" stopColor={vignetteColor} stopOpacity={1} />
              <Stop offset="28%" stopColor={vignetteColor} stopOpacity={0.68} />
              <Stop offset="62%" stopColor={vignetteColor} stopOpacity={0.22} />
              <Stop offset="100%" stopColor={vignetteColor} stopOpacity={0} />
            </SvgLinearGradient>
            <SvgRadialGradient id={vignetteGradId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor={vignetteColor} stopOpacity={0} />
              <Stop offset="30%" stopColor={vignetteColor} stopOpacity={0} />
              <Stop offset="48%" stopColor={vignetteColor} stopOpacity={0.16} />
              <Stop offset="66%" stopColor={vignetteColor} stopOpacity={0.48} />
              <Stop offset="82%" stopColor={vignetteColor} stopOpacity={0.80} />
              <Stop offset="93%" stopColor={vignetteColor} stopOpacity={0.96} />
              <Stop offset="100%" stopColor={vignetteColor} stopOpacity={1} />
            </SvgRadialGradient>
          </Defs>
          <Rect x={0} y={0} width={spotlightSize} height={featherPx} fill={`url(#${topGradId})`} />
          <Rect x={0} y={spotlightSize - featherPx} width={spotlightSize} height={featherPx} fill={`url(#${bottomGradId})`} />
          <Rect x={0} y={0} width={featherPx} height={spotlightSize} fill={`url(#${leftGradId})`} />
          <Rect x={spotlightSize - featherPx} y={0} width={featherPx} height={spotlightSize} fill={`url(#${rightGradId})`} />
          <Rect x={0} y={0} width={spotlightSize} height={spotlightSize} fill={`url(#${vignetteGradId})`} />
        </Svg>
      ) : null}

      <Svg
        pointerEvents="none"
        width={spotlightSize}
        height={spotlightSize}
        viewBox={`0 0 ${spotlightSize} ${spotlightSize}`}
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <SvgRadialGradient id={baseMistGradId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor={ambientGlow.core} stopOpacity={peak} />
            <Stop offset="18%" stopColor={ambientGlow.core} stopOpacity={Number((peak * 0.86).toFixed(4))} />
            <Stop offset="36%" stopColor={ambientGlow.mid} stopOpacity={Number((peak * 0.58).toFixed(4))} />
            <Stop offset="54%" stopColor={ambientGlow.mid} stopOpacity={Number((peak * 0.30).toFixed(4))} />
            <Stop offset="72%" stopColor={ambientGlow.outer} stopOpacity={Number((peak * 0.11).toFixed(4))} />
            <Stop offset="88%" stopColor={ambientGlow.outer} stopOpacity={Number((peak * 0.025).toFixed(4))} />
            <Stop offset="100%" stopColor={ambientGlow.outer} stopOpacity={0} />
          </SvgRadialGradient>
        </Defs>
        <Rect x={0} y={0} width={spotlightSize} height={spotlightSize} fill={`url(#${baseMistGradId})`} />
      </Svg>
    </View>
  );

  if (!showLowerMist) {
    return spotlightNode;
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {spotlightNode}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (screenWidth - lowerMistW) / 2,
          bottom: -Math.round(lowerMistH * 0.16),
          width: lowerMistW,
          height: lowerMistH,
        }}
      >
        <Svg
          pointerEvents="none"
          width={lowerMistW}
          height={lowerMistH}
          viewBox={`0 0 ${lowerMistW} ${lowerMistH}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <SvgRadialGradient id={lowerMistGradId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor={ambientGlow.core} stopOpacity={lowerPeak} />
              <Stop offset="18%" stopColor={ambientGlow.core} stopOpacity={Number((lowerPeak * 0.86).toFixed(4))} />
              <Stop offset="36%" stopColor={ambientGlow.mid} stopOpacity={Number((lowerPeak * 0.58).toFixed(4))} />
              <Stop offset="54%" stopColor={ambientGlow.mid} stopOpacity={Number((lowerPeak * 0.30).toFixed(4))} />
              <Stop offset="72%" stopColor={ambientGlow.outer} stopOpacity={Number((lowerPeak * 0.11).toFixed(4))} />
              <Stop offset="88%" stopColor={ambientGlow.outer} stopOpacity={Number((lowerPeak * 0.025).toFixed(4))} />
              <Stop offset="100%" stopColor={ambientGlow.outer} stopOpacity={0} />
            </SvgRadialGradient>
          </Defs>
          <Rect x={0} y={0} width={lowerMistW} height={lowerMistH} fill={`url(#${lowerMistGradId})`} />
        </Svg>
      </View>
    </View>
  );
});

const CrossfadeArtGlow = React.memo(function CrossfadeArtGlow({
  uri,
  isLight,
  gradientColors,
  start = { x: 0, y: 0.5 },
  end = { x: 1, y: 0.5 },
}) {
  const targetOpacity = isLight ? 0.22 : 0.34;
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
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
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
          colors={gradientColors}
          start={start}
          end={end}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
});

function placeholderIcon(media, big) {
  const src = media.source || '';
  if (src === 'Google Chrome') return 'logo-chrome';
  if (src === 'Microsoft Edge') return 'logo-edge';
  if (src === 'Firefox') return 'logo-firefox';
  if (media.kind === 'video') return 'film-outline';
  return big ? 'musical-notes' : 'musical-note';
}

function arcLayout(groups, o = {}) {
  const start = ((o.startDeg || 0) * Math.PI) / 180;
  const maxX = o.maxX || 9999;
  const maxY = o.maxY || 9999;
  const out = [];
  let r = o.firstR || 92;
  const bounds = (radius) => {
    const lo = Math.max(start, radius > maxX ? Math.acos(Math.min(1, maxX / radius)) : 0);
    const hi = radius > maxY ? Math.asin(Math.min(1, maxY / radius)) : Math.PI / 2;
    return [lo, Math.max(hi, lo + 0.05)];
  };
  const capOf = (radius) => {
    const [lo, hi] = bounds(radius);
    return Math.max(1, Math.floor((radius * (hi - lo)) / ARC_STEP) + 1);
  };
  const place = (part, radius) => {
    const [lo, hi] = bounds(radius);
    part.forEach((p, i) => {
      const th = lo + (part.length === 1 ? (hi - lo) / 2 : (i * (hi - lo)) / (part.length - 1));
      out.push({ p, r: radius, ox: -radius * Math.cos(th), oy: -radius * Math.sin(th) });
    });
  };
  groups.forEach((g) => {
    const list = g.items;
    if (!list.length) return;
    if (g.single) {
      let guard = 0;
      while (capOf(r) < list.length && guard < 200) {
        r += 4;
        guard += 1;
      }
      place(list, r);
      r += ARC_GAP;
      return;
    }
    let k = 0;
    while (k < list.length) {
      const cap = capOf(r);
      place(list.slice(k, k + cap), r);
      k += cap;
      r += ARC_GAP;
    }
  });
  return out;
}

const spotifyPlaylistId = (uri) => {
  const parts = String(uri || '').split(':');
  const playlistIndex = parts.lastIndexOf('playlist');
  return playlistIndex >= 0 ? parts[playlistIndex + 1] || null : null;
};

const B = (id, label, icon, o = {}) => ({ id, label, icon, ...o });
const tintOf = (it, RED, fallback) => (it.danger || it.color === '@red' ? RED : it.color || fallback);

const PAGES = [
  { key: 'media', title: 'Oynatıcı', icon: 'musical-notes' },
  { key: 'deck', title: 'Deck', icon: 'grid-outline' },
  { key: 'search', title: 'Ara', icon: 'search' },
  {
    key: 'mediaplus',
    title: 'Medya',
    icon: 'play-circle-outline',
    items: [
      B('media_stop', 'Durdur', 'stop-circle-outline'),
      B('vol_down5', 'Ses −5', 'remove-circle-outline', { repeat: true }),
      B('vol_up5', 'Ses +5', 'add-circle-outline', { repeat: true }),
      B('tool_mute', 'Sessiz', 'volume-mute-outline'),
      B('yt_play', 'YT Oynat', 'logo-youtube', { color: '#ff3b30' }),
      B('yt_seek_back', '−10 sn', 'play-back'),
      B('yt_seek_fwd', '+10 sn', 'play-forward'),
      B('yt_subs', 'Altyazı', 'chatbox-ellipses-outline'),
      B('yt_fullscreen', 'Tam Ekran', 'expand-outline'),
    ],
  },
  { key: 'time', title: 'Zaman', icon: 'timer-outline' },
  {
    key: 'system',
    title: 'Sistem',
    icon: 'power-outline',
    items: [
      B('lock', 'Kilitle', 'lock-closed-outline'),
      B('sleep', 'Uyku', 'moon-outline'),
      B('monitor_off', 'Ekranı Kapat', 'desktop-outline'),
      B('keep_awake', 'Uyanık Tut', 'cafe-outline'),
      B('bright_down', 'Parlaklık −', 'sunny-outline', { repeat: true }),
      B('bright_up', 'Parlaklık +', 'sunny', { repeat: true }),
      B('shutdown_30', '30 dk Sonra Kapat', 'timer-outline', { confirm: true, danger: true }),
      B('restart', 'Yeniden Başlat', 'refresh-outline', { confirm: true, danger: true }),
      B('shutdown', 'Kapat', 'power', { confirm: true, danger: true }),
    ],
  },
  {
    key: 'windows',
    title: 'Windows',
    icon: 'logo-windows',
    items: [
      B('start_menu', 'Başlat', 'logo-windows'),
      B('show_desktop', 'Masaüstü', 'desktop-outline'),
      B('task_view', 'Görev Görünümü', 'albums-outline'),
      B('win_search', 'Ara', 'search-outline'),
      B('action_center', 'Hızlı Ayarlar', 'options-outline'),
      B('win_settings', 'Ayarlar', 'settings-outline'),
      B('run_dialog', 'Çalıştır', 'terminal-outline'),
      B('clipboard_hist', 'Pano Geçmişi', 'clipboard-outline'),
      B('clipboard_sync', 'Pano Senkron', 'clipboard-outline'),
      B('macro_studio', 'Makrolar', 'git-network-outline'),
      B('emoji', 'Emoji', 'happy-outline'),
      B('tool_shot', 'Ekran Al', 'camera-outline'),
      B('screen_record', 'Ekran Kaydı', 'videocam-outline', { color: '@red' }),
    ],
  },
  {
    key: 'window',
    title: 'Pencere',
    icon: 'albums-outline',
    items: [
      B('win_left', 'Sola Yasla', 'arrow-back'),
      B('win_right', 'Sağa Yasla', 'arrow-forward'),
      B('win_up', 'Büyüt', 'chevron-up'),
      B('win_down', 'Küçült', 'chevron-down'),
      B('alt_tab', 'Alt+Tab', 'swap-horizontal-outline'),
      B('new_desktop', 'Yeni Masaüstü', 'add-circle-outline'),
      B('desktop_left', 'Masaüstü ◀', 'chevron-back-circle-outline'),
      B('desktop_right', 'Masaüstü ▶', 'chevron-forward-circle-outline'),
      B('fullscreen', 'Tam Ekran', 'expand-outline'),
      B('close_window', 'Pencereyi Kapat', 'close-circle-outline', { confirm: true, danger: true }),
    ],
  },
  {
    key: 'edit',
    title: 'Düzenle',
    icon: 'create-outline',
    items: [
      B('copy', 'Kopyala', 'copy-outline'),
      B('paste', 'Yapıştır', 'clipboard-outline'),
      B('cut', 'Kes', 'cut-outline'),
      B('undo', 'Geri Al', 'arrow-undo-outline'),
      B('redo', 'Yinele', 'arrow-redo-outline'),
      B('select_all', 'Tümünü Seç', 'scan-outline'),
      B('save', 'Kaydet', 'save-outline'),
      B('find', 'Bul', 'search-outline'),
    ],
  },
  {
    key: 'keys',
    title: 'Tuşlar',
    icon: 'keypad-outline',
    items: [
      B('key_enter', 'Enter', 'return-down-back-outline'),
      B('esc', 'Esc', 'close-outline'),
      B('key_backspace', 'Backspace', 'backspace-outline', { repeat: true }),
      B('key_delete', 'Delete', 'trash-outline', { repeat: true }),
      B('key_tab', 'Tab', 'arrow-forward-circle-outline'),
      B('key_space', 'Boşluk', 'ellipsis-horizontal', { repeat: true }),
      B('key_up', 'Yukarı', 'arrow-up', { repeat: true }),
      B('key_down', 'Aşağı', 'arrow-down', { repeat: true }),
      B('key_left', 'Sol', 'arrow-back', { repeat: true }),
      B('key_right', 'Sağ', 'arrow-forward', { repeat: true }),
      B('key_home', 'Home', 'arrow-up-circle-outline'),
      B('key_end', 'End', 'arrow-down-circle-outline'),
    ],
  },
  {
    key: 'browser',
    title: 'Tarayıcı',
    icon: 'globe-outline',
    items: [
      B('tab_new', 'Yeni Sekme', 'add'),
      B('tab_close', 'Sekmeyi Kapat', 'close'),
      B('tab_reopen', 'Geri Aç', 'arrow-undo-circle-outline'),
      B('tab_prev', 'Önceki Sekme', 'chevron-back'),
      B('tab_next', 'Sonraki Sekme', 'chevron-forward'),
      B('nav_back', 'Geri', 'arrow-back'),
      B('nav_forward', 'İleri', 'arrow-forward'),
      B('reload', 'Yenile', 'reload'),
      B('address_bar', 'Adres Çubuğu', 'link-outline'),
      B('incognito', 'Gizli Sekme', 'eye-off-outline'),
      B('zoom_in', 'Yakınlaştır', 'add-circle-outline', { repeat: true }),
      B('zoom_out', 'Uzaklaştır', 'remove-circle-outline', { repeat: true }),
    ],
  },
  {
    key: 'apps',
    title: 'Uygulamalar',
    icon: 'apps',
    items: [
      B('app_spotify', 'Spotify', 'spotify', { lib: 'm', color: '#1db954' }),
      B('app_chrome', 'Chrome', 'logo-chrome', { color: '#4285f4' }),
      B('app_code', 'VS Code', 'code', { lib: 'f', color: '#007acc' }),
      B('app_discord', 'Discord', 'discord', { lib: 'fa', color: '#5865f2' }),
      B('app_whatsapp', 'WhatsApp', 'logo-whatsapp', { color: '#25d366' }),
      B('app_steam', 'Steam', 'logo-steam'),
      B('app_explorer', 'Dosyalar', 'folder-outline', { color: '#ffd60a' }),
      B('app_notepad', 'Not Defteri', 'document-text-outline'),
      B('tool_calc', 'Hesap Mak.', 'calculator-outline'),
      B('app_terminal', 'Terminal', 'console', { lib: 'm' }),
      B('app_taskmgr', 'Görev Yön.', 'speedometer-outline'),
      B('web_youtube', 'YouTube', 'logo-youtube', { color: '#ff3b30' }),
      B('web_github', 'GitHub', 'logo-github'),
      B('web_claude', 'Claude', 'sparkles-outline', { color: '#d97757' }),
    ],
  },
  {
    key: 'folders',
    title: 'Klasörler',
    icon: 'folder-open-outline',
    items: [
      B('folder_downloads', 'İndirilenler', 'download-outline'),
      B('folder_documents', 'Belgeler', 'document-text-outline'),
      B('folder_desktop', 'Masaüstü', 'desktop-outline'),
      B('folder_pictures', 'Resimler', 'image-outline'),
      B('folder_music', 'Müzik', 'musical-notes-outline'),
      B('folder_videos', 'Videolar', 'film-outline'),
      B('folder_thispc', 'Bu Bilgisayar', 'laptop-outline'),
      B('empty_recycle', 'Kutuyu Boşalt', 'trash-outline', { confirm: true, danger: true }),
    ],
  },
  {
    key: 'settings',
    title: 'Win Ayarları',
    icon: 'settings-outline',
    items: [
      B('set_display', 'Ekran', 'tv-outline'),
      B('set_sound', 'Ses', 'volume-high-outline'),
      B('set_bluetooth', 'Bluetooth', 'bluetooth-outline'),
      B('set_wifi', 'Wi-Fi', 'wifi-outline'),
      B('set_airplane', 'Uçak Modu', 'airplane-outline'),
      B('set_power', 'Güç ve Uyku', 'flash-outline'),
      B('set_apps', 'Uygulamalar', 'apps-outline'),
      B('set_update', 'Güncelleme', 'cloud-download-outline'),
    ],
  },
  {
    key: 'info',
    title: 'Bilgi',
    icon: 'information-circle-outline',
    items: [
      B('info_ip_local', 'Yerel IP', 'wifi-outline'),
      B('info_ip_public', 'Genel IP', 'globe-outline'),
      B('copy_ip', 'IP Kopyala', 'copy-outline'),
      B('info_wifi', 'Wi-Fi Adı', 'wifi'),
      B('info_ping', 'Ping', 'pulse-outline'),
      B('info_battery', 'Pil', 'battery-half-outline'),
      B('info_ram', 'RAM', 'hardware-chip-outline'),
      B('info_cpu', 'İşlemci', 'speedometer-outline'),
      B('info_disk', 'Disk', 'server-outline'),
    ],
  },
  {
    key: 'present',
    title: 'Sunum',
    icon: 'easel-outline',
    items: [
      B('ppt_start', 'Başlat', 'play-circle-outline'),
      B('ppt_prev', 'Önceki', 'chevron-back'),
      B('ppt_next', 'Sonraki', 'chevron-forward'),
      B('ppt_black', 'Siyah Ekran', 'moon'),
      B('ppt_end', 'Bitir', 'stop-circle-outline'),
    ],
  },
  {
    key: 'mouse',
    title: 'Fare',
    icon: 'hand-left-outline',
    items: [
      B('mouse_up', 'Yukarı', 'caret-up-circle-outline', { repeat: true }),
      B('mouse_down', 'Aşağı', 'caret-down-circle-outline', { repeat: true }),
      B('mouse_left', 'Sola', 'caret-back-circle-outline', { repeat: true }),
      B('mouse_right', 'Sağa', 'caret-forward-circle-outline', { repeat: true }),
      B('click_left', 'Sol Tık', 'radio-button-on-outline'),
      B('click_right', 'Sağ Tık', 'ellipse-outline'),
      B('click_double', 'Çift Tık', 'radio-button-on'),
      B('scroll_up', 'Kaydır ↑', 'chevron-up', { repeat: true }),
      B('scroll_down', 'Kaydır ↓', 'chevron-down', { repeat: true }),
    ],
  },
  {
    key: 'code',
    title: 'VS Code',
    icon: 'code-slash-outline',
    items: [
      B('code_palette', 'Komut Paleti', 'terminal-outline'),
      B('code_quickopen', 'Dosya Aç', 'document-outline'),
      B('code_panel', 'Alt Panel', 'browsers-outline'),
      B('code_find_all', 'Her Yerde Ara', 'search-outline'),
      B('code_format', 'Biçimlendir', 'color-wand-outline'),
      B('code_comment', 'Yorum Satırı', 'chatbubble-outline'),
      B('code_uncomment', 'Yorumu Kaldır', 'chatbubble-ellipses-outline'),
      B('code_run', 'Çalıştır', 'play'),
      B('code_stop', 'Durdur', 'stop'),
      B('code_save_all', 'Hepsini Kaydet', 'save-outline'),
    ],
  },
];

const ALL_ITEMS = {};
PAGES.forEach((p) => (p.items || []).forEach((it) => { if (!ALL_ITEMS[it.id]) ALL_ITEMS[it.id] = it; }));
const CATS = PAGES.filter((p) => p.items);

const Icon = React.memo(function Icon({ item, size = 24, color = '#fff' }) {
  if (item && item.customIcon) {
    return (
      <Image
        source={{ uri: item.customIcon }}
        style={{ width: size, height: size, borderRadius: Math.max(4, Math.round(size * 0.24)) }}
        resizeMode="cover"
      />
    );
  }
  if (item.lib === 'm') return <MaterialCommunityIcons name={item.icon} size={size} color={color} />;
  if (item.lib === 'f') return <Feather name={item.icon} size={size} color={color} />;
  if (item.lib === 'fa') return <FontAwesome5 name={item.icon} size={size} color={color} brand />;
  return <Ionicons name={item.icon} size={size} color={color} />;
});

const renderCatalogIcon = (item, size, color) => <Icon item={item} size={size} color={color} />;

function usePress(item, onAction, bounce = 0, downScale = 0.94, glassOpts = null) {
  const { C, shape, hapticsEnabled } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin === 'spider' || isKit(shape.skin)));
  const useGlass = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const scale = useRef(new Animated.Value(1)).current;
  const timerRef = useRef(null);

  const glass = useGlassPress({
    enabled: useGlass,
    scaleX: glassOpts && typeof glassOpts.scaleX === 'number' ? glassOpts.scaleX : downScale,
    scaleY: glassOpts && typeof glassOpts.scaleY === 'number' ? glassOpts.scaleY : downScale,
    peakLight: glassOpts && typeof glassOpts.peakLight === 'number' ? glassOpts.peakLight : 0.75,
    haptic: glassOpts ? glassOpts.haptic || null : null,
    hapticsEnabled: hapticsEnabled !== false,
    hapticOnPressOnly: Boolean(glassOpts && glassOpts.hapticOnPressOnly),
  });

  const stopRepeat = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => stopRepeat, [stopRepeat]);

  const spring = useCallback(
    (to) => Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 50, bounciness: bounce }).start(),
    [scale, bounce]
  );

  const startRepeat = useCallback(() => {
    sendCommand(item.id);
    stopRepeat();
    timerRef.current = setInterval(() => sendCommand(item.id), 120);
  }, [item.id, stopRepeat]);

  const glassHasHaptic = Boolean(useGlass && glassOpts && glassOpts.haptic && hapticsEnabled !== false);

  const handlers = useMemo(
    () => ({
      onPressIn: (evt) => {
        if (useGlass) {
          glass.pressIn(evt);
        } else {
          spring(downScale);
        }
      },
      onPressOut: () => {
        stopRepeat();
        if (useGlass) {
          glass.pressOut();
        } else {
          spring(1);
        }
      },
      onPress: () => {
        if (useGlass) glass.triggerPressHaptic();
        if (item.run) {
          item.run();
        } else {
          onAction(item, glassHasHaptic ? { skipVibrate: true } : undefined);
        }
      },
      onLongPress: item.repeat ? startRepeat : undefined,
      delayLongPress: 280,
    }),
    [useGlass, glass, spring, downScale, stopRepeat, item, onAction, glassHasHaptic, startRepeat]
  );

  return { scale, handlers, glass, useGlass };
}

const TILE_GLASS_OPTS = {
  scaleX: 0.96,
  scaleY: 0.94,
  peakLight: 0.7,
  haptic: 'light',
  hapticOnPressOnly: true,
};

const Tile = React.memo(function Tile({ item, onAction, width }) {
  const { C, RED, s, shape, classicUi, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const { scale, handlers, glass, useGlass } = usePress(
    item,
    onAction,
    shape.skin === 'spider' ? 12 : 0,
    classicUi ? 0.96 : 0.94,
    TILE_GLASS_OPTS
  );
  const tint = tintOf(item, RED, classicUi ? C.title : C.text);
  const hasTint = Boolean(item.danger || item.color);
  const kitStyle = isKit(shape.skin) ? kitTile(shape.skin) : null;
  const pressAnim = useGlass
    ? glass.animatedStyle
    : shape.pixel
      ? { transform: [{ translateY: scale.interpolate({ inputRange: [0.94, 1], outputRange: [3, 0], extrapolate: 'clamp' }) }] }
      : shape.skin === 'spider'
        ? { transform: [{ translateY: scale.interpolate({ inputRange: [0.94, 1], outputRange: [3, 0] }) }, { scale: scale.interpolate({ inputRange: [0.94, 1], outputRange: [0.88, 1] }) }] }
        : isKit(shape.skin)
          ? skinPress(shape.skin, scale)
          : { transform: [{ scale }] };

  const hasBitmapTexture = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
  const useDarkGlassCardFill = Boolean(glassOn && !hasBitmapTexture && !isLight && !item.accent && !item.danger);
  const glassTileBorder =
    glassOn && !hasBitmapTexture && !item.accent && !item.danger
      ? {
          backgroundColor: isLight ? 'rgba(255,255,255,0.34)' : GLASS.card.tintColor,
          borderWidth: 0,
          ...(isLight
            ? {
                shadowColor: '#0F172A',
                shadowOpacity: 0.08,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 6 },
                elevation: 5,
              }
            : GLASS.card.shadow),
        }
      : null;

  return (
    <Animated.View
      style={[
        s.tile,
        { width },
        glassTileBorder,
        pressAnim,
        item.accent && (kitStyle ? kitStyle.accent : s.tileAccent),
        item.danger && (kitStyle ? kitStyle.danger : s.tileDanger),
      ]}
    >
      {useDarkGlassCardFill ? (
        <LinearGradient
          pointerEvents="none"
          colors={GLASS.card.fillColors}
          locations={GLASS.card.fillLocations}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {glassOn && !hasBitmapTexture ? (
        <LiquidGlassOverlay radius={shape.tile} isDark={!isLight} variant="card" />
      ) : null}
      {useGlass ? (
        <GlassPressLight
          {...glass.lightProps}
          radius={shape.tile}
          diameter={Math.max(140, Math.round(width * 1.4))}
          isDark={!isLight}
        />
      ) : null}
      {shape.skin === 'spider' ? <SpiderTexture kind={item.danger ? 'danger' : item.accent ? 'accent' : 'tile'} seed={item.id} w={width} h={100} /> : null}
      {isKit(shape.skin) ? <SkinTexture kind={item.danger ? 'danger' : item.accent ? 'accent' : 'tile'} w={width} h={100} press={scale} /> : null}
      {shape.pixel ? <PixelTexture kind={item.danger ? 'redstone' : item.accent ? 'grass' : 'stone'} seed={item.id} w={width} h={100} /> : null}
      <Pressable style={s.tileFill} {...handlers}>
        <View
          style={[
            s.tileIcon,
            shape.iconFill && !classicUi && {
              backgroundColor: item.accent
                ? 'rgba(255,255,255,0.22)'
                : hasTint
                  ? tint + '20'
                  : C.subtle,
            },
          ]}
        >
          <Icon item={item} size={shape.tileLayout === 'row' ? 23 : 26} color={item.accent ? C.onAccent : tint} />
        </View>
        <Text style={[s.tileLabel, item.accent && { color: C.onAccent }]} numberOfLines={2}>
          {item.label}
        </Text>
        {item.repeat && !item.accent ? <View style={s.repeatDot} /> : null}
      </Pressable>
    </Animated.View>
  );
});

const ROUND_BTN_PRESETS = {
  play: { scaleX: 0.92, scaleY: 0.9, peakLight: 1.0, haptic: 'medium' },
  skip: { scaleX: 0.9, scaleY: 0.88, peakLight: 0.85, haptic: 'light' },
  mini: { scaleX: 0.88, scaleY: 0.86, peakLight: 0.8, haptic: 'light' },
};

const RoundBtn = React.memo(function RoundBtn({
  item,
  onAction,
  size = 48,
  primary = false,
  borderless = false,
  glassCircle = false,
  pressPreset,
  iconSize,
  style,
}) {
  const { C, ACCENT, RED, s, shape, classicUi, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const hasBitmapTexture = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
  const useGlassCircle = glassOn && !hasBitmapTexture && glassCircle;
  const effectiveBorderless = useGlassCircle ? false : borderless;
  const resolvedPreset =
    pressPreset && ROUND_BTN_PRESETS[pressPreset]
      ? ROUND_BTN_PRESETS[pressPreset]
      : primary
        ? ROUND_BTN_PRESETS.play
        : ROUND_BTN_PRESETS.skip;
  const { scale, handlers, glass, useGlass } = usePress(
    item,
    onAction,
    0,
    effectiveBorderless ? 0.9 : classicUi ? 0.95 : 0.94,
    resolvedPreset
  );
  const tint = tintOf(item, RED, classicUi ? C.title : C.text);
  const img = primary && shape.pixel && !effectiveBorderless;

  if (useGlassCircle) {
    const glassBlurTint =
      Platform.OS === 'ios'
        ? isLight
          ? 'systemUltraThinMaterialLight'
          : 'systemUltraThinMaterialDark'
        : isLight
          ? 'light'
          : 'dark';
    const glassTintFill = isLight
      ? primary
        ? 'rgba(255,255,255,0.24)'
        : 'rgba(255,255,255,0.18)'
      : primary
        ? 'rgba(210,226,248,0.15)'
        : 'rgba(205,222,245,0.12)';
    const glassIconColor = isLight ? '#0F172A' : '#FFFFFF';

    return (
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            marginHorizontal: 5,
            ...(isLight
              ? {
                  shadowColor: '#0F172A',
                  shadowOpacity: 0.14,
                  shadowRadius: 14,
                  shadowOffset: { width: 0, height: 6 },
                  elevation: 6,
                }
              : GLASS.control.shadow),
          },
          glass.animatedStyle,
          style,
        ]}
      >
        <View
          style={{
            flex: 1,
            borderRadius: size / 2,
            overflow: 'hidden',
            backgroundColor: 'transparent',
          }}
        >
          <BlurView
            intensity={isLight ? (primary ? 34 : 28) : primary ? 28 : GLASS.control.blur}
            tint={glassBlurTint}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: glassTintFill }]}
          />
          <LiquidGlassCircleOverlay size={size} isDark={!isLight} primary={primary} />
          <GlassPressLight
            {...glass.lightProps}
            radius={size / 2}
            diameter={Math.max(72, Math.round(size * 2.2))}
            isDark={!isLight}
          />
          <Pressable style={s.fill} {...handlers} hitSlop={6}>
            <Icon item={item} size={iconSize || Math.round(size * 0.45)} color={glassIconColor} />
          </Pressable>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        !effectiveBorderless && s.round,
        { width: size, height: size, borderRadius: size * shape.btn },
        useGlass ? glass.animatedStyle : { transform: [{ scale }] },
        primary && !effectiveBorderless && s.roundPrimary,
        effectiveBorderless && { backgroundColor: 'transparent', borderWidth: 0, marginHorizontal: 5 },
        img && { backgroundColor: 'transparent', borderWidth: 0, overflow: 'hidden' },
        style,
      ]}
    >
      {useGlass && !effectiveBorderless ? (
        <GlassPressLight
          {...glass.lightProps}
          radius={size * shape.btn}
          diameter={Math.max(72, Math.round(size * 2.2))}
          isDark={!isLight}
        />
      ) : null}
      {!effectiveBorderless && isKit(shape.skin) ? <SkinTexture kind="button" w={size} h={size} press={scale} /> : null}
      <Pressable style={s.fill} {...handlers} hitSlop={6}>
        {img ? (
          <>
            <Image source={MC_PLAY} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: size, height: size }]} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} pointerEvents="none" />
          </>
        ) : null}
        <Icon
          item={item}
          size={iconSize || Math.round(size * (effectiveBorderless ? 0.62 : 0.45))}
          color={img ? '#ffffff' : effectiveBorderless ? tint : primary ? C.onAccent : tint}
        />
      </Pressable>
    </Animated.View>
  );
});

const TransportAuxBtn = React.memo(function TransportAuxBtn({
  icon,
  active,
  badge,
  disabled,
  size = 40,
  iconSize = 18,
  glassOn = false,
  accessibilityLabel,
  onPress,
  style,
}) {
  const { C, ACCENT, s, isLight, hapticsEnabled } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const glass = useGlassPress({
    enabled: Boolean(glassOn && !disabled),
    scaleX: 0.86,
    scaleY: 0.86,
    peakLight: 0.8,
    haptic: 'selection',
    hapticsEnabled: hapticsEnabled !== false,
  });

  const animateTo = useCallback(
    (to) => {
      Animated.spring(scale, {
        toValue: to,
        useNativeDriver: true,
        speed: 52,
        bounciness: 0,
      }).start();
    },
    [scale]
  );

  const inactiveColor = glassOn
    ? isLight
      ? 'rgba(15,23,42,0.58)'
      : 'rgba(255,255,255,0.74)'
    : C.sub;
  const iconColor = active ? ACCENT : inactiveColor;
  const blurTint =
    Platform.OS === 'ios'
      ? isLight
        ? 'systemUltraThinMaterialLight'
        : 'systemUltraThinMaterialDark'
      : isLight
        ? 'light'
        : 'dark';
  const glassFill = isLight
    ? active
      ? 'rgba(255,255,255,0.30)'
      : 'rgba(255,255,255,0.16)'
    : active
      ? 'rgba(215,230,252,0.16)'
      : 'rgba(205,222,245,0.11)';

  const iconNode = (
    <View style={{ alignItems: 'center', justifyContent: 'center', opacity: glassOn && disabled ? 0.36 : 1 }}>
      <Ionicons name={icon} size={iconSize} color={iconColor} />
      {badge ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -5,
            right: -7,
            minWidth: 14,
            height: 14,
            borderRadius: 7,
            paddingHorizontal: 2.5,
            backgroundColor: ACCENT,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: glassOn ? (isLight ? 'rgba(255,255,255,0.85)' : 'rgba(10,14,22,0.88)') : C.bg,
          }}
        >
          <Text
            style={{
              color: C.onAccent,
              fontSize: 9,
              fontWeight: '800',
              lineHeight: 10,
              textAlign: 'center',
            }}
          >
            {badge}
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: !glassOn && disabled ? 0.36 : 1,
        },
        glassOn ? glass.animatedStyle : { transform: [{ scale }] },
        style,
      ]}
    >
      {glassOn ? (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            shadowColor: isLight ? '#0F172A' : '#000000',
            shadowOpacity: isLight ? 0.10 : 0.34,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 4,
          }}
        >
          <View
            style={{
              flex: 1,
              borderRadius: size / 2,
              overflow: 'hidden',
              backgroundColor: 'transparent',
            }}
          >
            <BlurView
              intensity={isLight ? 26 : 22}
              tint={blurTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: glassFill }]}
            />
            <LiquidGlassCircleOverlay size={size} isDark={!isLight} primary={false} />
            <GlassPressLight
              {...glass.lightProps}
              radius={size / 2}
              diameter={Math.max(64, Math.round(size * 2.2))}
              isDark={!isLight}
            />
            <Pressable
              style={s.fill}
              disabled={disabled}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={accessibilityLabel}
              onPressIn={glass.pressIn}
              onPressOut={glass.pressOut}
              onPress={onPress}
            >
              {iconNode}
            </Pressable>
          </View>
        </View>
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: active ? C.accentSoft : 'transparent',
            borderWidth: active ? 1 : 0,
            borderColor: active ? withAlpha(ACCENT, 0.34) : 'transparent',
            overflow: 'hidden',
          }}
        >
          <Pressable
            style={s.fill}
            disabled={disabled}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPressIn={() => animateTo(0.9)}
            onPressOut={() => animateTo(1)}
            onPress={onPress}
          >
            {iconNode}
          </Pressable>
        </View>
      )}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -8,
          width: 4.5,
          height: 4.5,
          borderRadius: 2.25,
          backgroundColor: ACCENT,
          opacity: active ? 1 : 0,
        }}
      />
    </Animated.View>
  );
});

const GlassPillBtn = React.memo(function GlassPillBtn({
  onPress,
  isLight,
  active = false,
  accentColor,
  height = 32,
  paddingHorizontal = 12,
  style,
  hitSlop,
  accessibilityLabel,
  children,
}) {
  const { hapticsEnabled } = useTheme();
  const glass = useGlassPress({
    enabled: true,
    scaleX: 0.96,
    scaleY: 0.93,
    peakLight: 0.7,
    haptic: 'selection',
    hapticsEnabled: hapticsEnabled !== false,
  });

  const shadowStyle = isLight
    ? {
        shadowColor: '#0F172A',
        shadowOpacity: 0.1,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
      }
    : GLASS.control.shadow;

  return (
    <Animated.View style={[glass.animatedStyle, style]}>
      <LiquidGlass
        radius={999}
        variant="pill"
        isDark={!isLight}
        intensity={isLight ? 34 : GLASS.control.blur}
        tintColor={isLight && !active ? 'rgba(255,255,255,0.28)' : undefined}
        active={active}
        accentColor={active ? accentColor : undefined}
        style={[{ height }, shadowStyle]}
        contentStyle={{ flexDirection: 'row', alignItems: 'center' }}
      >
        <GlassPressLight
          {...glass.lightProps}
          radius={999}
          diameter={140}
          isDark={!isLight}
        />
        <Pressable
          onPressIn={glass.pressIn}
          onPressOut={glass.pressOut}
          onPress={onPress}
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={{ flexDirection: 'row', alignItems: 'center', height, paddingHorizontal }}
        >
          {children}
        </Pressable>
      </LiquidGlass>
    </Animated.View>
  );
});

const resolveItems = (p, ids) =>
  Array.isArray(ids) ? ids.map((id) => p.items.find((i) => i.id === id) || ALL_ITEMS[id]).filter(Boolean) : p.items;

const Reorderable = React.memo(function Reorderable({ keys, onReorder, onDragChange, renderItem, style, itemStyle }) {
  const rects = useRef({});
  const dragRef = useRef(null);
  const orderRef = useRef(keys);
  const cb = useRef({});
  cb.current = { keys, onReorder, onDragChange };
  const [local, setLocal] = useState(null);
  const [dragKey, setDragKey] = useState(null);
  const tr = useRef(new Animated.ValueXY()).current;

  const end = useCallback(() => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragKey(null);
    setLocal(null);
    tr.setValue({ x: 0, y: 0 });
    const { keys: k, onReorder: fn, onDragChange: dc } = cb.current;
    if (dc) dc(false);
    const next = orderRef.current;
    if (next.length === k.length && next.some((x, i) => x !== k[i])) fn(next);
  }, [tr]);
  const endRef = useRef(end);
  endRef.current = end;

  const begin = useCallback(
    (key) => {
      const r = rects.current[key];
      if (!r || dragRef.current) return;
      orderRef.current = cb.current.keys;
      dragRef.current = { key, cx: r.x + r.width / 2, cy: r.y + r.height / 2, lock: 0 };
      tr.setValue({ x: 0, y: 0 });
      setLocal(cb.current.keys);
      setDragKey(key);
      if (cb.current.onDragChange) cb.current.onDragChange(true);
      Haptics.selectionAsync().catch(() => {});
    },
    [tr]
  );

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponderCapture: () => !!dragRef.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const d = dragRef.current;
        if (!d) return;
        const px = d.cx + g.dx;
        const py = d.cy + g.dy;
        const cur = rects.current[d.key];
        if (cur) tr.setValue({ x: px - (cur.x + cur.width / 2), y: py - (cur.y + cur.height / 2) });
        if (Date.now() < d.lock) return;
        const list = orderRef.current;
        const hit = list.find((k) => {
          const r = rects.current[k];
          return k !== d.key && r && px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;
        });
        if (hit) {
          const next = list.filter((k) => k !== d.key);
          const to = next.indexOf(hit) + (list.indexOf(hit) > list.indexOf(d.key) ? 1 : 0);
          next.splice(to, 0, d.key);
          orderRef.current = next;
          d.lock = Date.now() + 150;
          setLocal(next);
        }
      },
      onPanResponderRelease: () => endRef.current(),
      onPanResponderTerminate: () => endRef.current(),
    })
  ).current;

  const list = local || keys;
  return (
    <View style={style} onTouchEnd={end} onTouchCancel={end} {...pan.panHandlers}>
      {list.map((k) => {
        const dragging = k === dragKey;
        return (
          <Animated.View
            key={k}
            onLayout={(e) => {
              rects.current[k] = e.nativeEvent.layout;
            }}
            style={[
              itemStyle,
              dragging && {
                zIndex: 20,
                elevation: 10,
                opacity: 0.92,
                transform: [...tr.getTranslateTransform(), { scale: 1.05 }],
              },
            ]}
          >
            {renderItem(k, () => begin(k), dragging)}
          </Animated.View>
        );
      })}
    </View>
  );
});

const EditTile = React.memo(function EditTile({ item, width, begin, onRemove }) {
  const { RED } = useTheme();
  const noop = useRef(() => {}).current;
  const dummy = useMemo(() => ({ ...item, run: noop, repeat: false, confirm: false }), [item, noop]);
  return (
    <View>
      <View pointerEvents="none">
        <Tile item={dummy} onAction={noop} width={width} />
      </View>
      <Pressable style={StyleSheet.absoluteFill} onLongPress={begin} delayLongPress={160} />
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: RED,
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 5,
        }}
      >
        <Ionicons name="close" size={16} color="#fff" />
      </Pressable>
    </View>
  );
});

const Grid = React.memo(function Grid({
  items, onAction, tileW, cols, footer, emptyText, onReorder, onRemove, onReset, resettable, sectionTitle,
}) {
  const { s, C, ACCENT, classicUi, isLight, shape } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const [edit, setEdit] = useState(false);
  const [lock, setLock] = useState(false);
  const editable = Boolean(onReorder && onRemove);
  const list = useMemo(() => items.filter((it, i, a) => a.findIndex((x) => x.id === it.id) === i), [items]);
  const data = useMemo(() => (footer ? [...list, footer] : list), [list, footer]);

  const keyExtractor = useCallback((it) => it.id, []);
  const renderGridItem = useCallback(
    ({ item }) => <Tile item={item} onAction={item.id === '__edit' ? item.run : onAction} width={tileW} />,
    [onAction, tileW]
  );

  const chip = {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 11,
    borderRadius: classicUi ? 9 : 16,
    marginLeft: 6,
    backgroundColor: classicUi ? C.card : C.subtle,
    borderWidth: classicUi ? 1 : 0,
    borderColor: C.hairline,
  };

  return (
    <View style={{ flex: 1 }}>
      {editable && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 12,
            paddingTop: classicUi ? 8 : 2,
            paddingBottom: classicUi ? 6 : 4,
          }}
        >
          {edit ? (
            <Text style={{ color: C.sub, fontSize: 12, flex: 1 }} numberOfLines={1}>
              Basılı tutup sürükle · ✕ ile kaldır
            </Text>
          ) : classicUi ? (
            <Text style={{ color: C.artist, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, flex: 1 }} numberOfLines={1}>
              {(sectionTitle || 'KOMUTLAR').toLocaleUpperCase('tr')} · {list.length} ÖĞE
            </Text>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {edit && resettable && onReset ? (
              glassOn ? (
                <GlassPillBtn onPress={onReset} isLight={isLight} style={{ marginLeft: 6 }}>
                  <Ionicons name="refresh-outline" size={14} color={isLight ? '#0F172A' : '#FFFFFF'} />
                  <Text style={{ color: isLight ? '#0F172A' : '#FFFFFF', fontSize: 12, fontWeight: '700', marginLeft: 5 }}>Varsayılan</Text>
                </GlassPillBtn>
              ) : (
                <Pressable onPress={onReset} style={chip}>
                  <Ionicons name="refresh-outline" size={14} color={C.sub} />
                  <Text style={{ color: C.text, fontSize: 12, fontWeight: '700', marginLeft: 5 }}>Varsayılan</Text>
                </Pressable>
              )
            ) : null}
            {glassOn ? (
              <GlassPillBtn
                onPress={() => setEdit((e) => !e)}
                isLight={isLight}
                active={edit}
                accentColor={ACCENT}
                style={{ marginLeft: 6 }}
              >
                <Ionicons name={edit ? 'checkmark' : 'create-outline'} size={14} color={isLight ? '#0F172A' : '#FFFFFF'} />
                <Text style={{ color: isLight ? '#0F172A' : '#FFFFFF', fontSize: 12, fontWeight: '700', marginLeft: 5 }}>
                  {edit ? 'Bitti' : 'Düzenle'}
                </Text>
              </GlassPillBtn>
            ) : (
              <Pressable onPress={() => setEdit((e) => !e)} style={[chip, edit && { backgroundColor: ACCENT, borderColor: ACCENT }]}>
                <Ionicons name={edit ? 'checkmark' : 'create-outline'} size={14} color={edit ? C.onAccent : C.sub} />
                <Text style={{ color: edit ? C.onAccent : C.text, fontSize: 12, fontWeight: '700', marginLeft: 5 }}>
                  {edit ? 'Bitti' : 'Düzenle'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
      {edit ? (
        <ScrollView scrollEnabled={!lock} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Reorderable
            style={s.grid}
            keys={list.map((it) => it.id)}
            onReorder={onReorder}
            onDragChange={setLock}
            renderItem={(id, begin) => {
              const it = list.find((x) => x.id === id);
              return it ? <EditTile item={it} width={tileW} begin={begin} onRemove={() => onRemove(id)} /> : null;
            }}
          />
          {list.length === 0 ? <Text style={s.emptyText}>Hiç tuş kalmadı. “Varsayılan” ile geri getirebilirsiniz.</Text> : null}
        </ScrollView>
      ) : (
        <FlatList
          key={`grid-${cols}`}
          data={data}
          numColumns={cols}
          keyExtractor={keyExtractor}
          renderItem={renderGridItem}
          contentContainerStyle={s.gridFlat}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews={Platform.OS === 'android'}
          initialNumToRender={12}
          windowSize={7}
          ListEmptyComponent={emptyText ? <Text style={s.emptyText}>{emptyText}</Text> : null}
        />
      )}
    </View>
  );
});

const ClassicHomePane = React.memo(
  function ClassicHomePane({
    paneWidth,
    isActive,
    masked,
    paddingLeft,
    paddingBottom,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    stats,
    perf,
    perfMissing,
    hist,
    battery,
    localBattery,
    batteryRefreshing,
    onRefreshBattery,
    update,
    serverUrl,
    recents,
    media,
    hasTrack,
    togglePlay,
    onCmd,
    timer,
    connected,
    settings,
    onOrderChange,
    chromeAnim,
    chromeHidden,
    editBarOffset,
    onEditModeChange,
    onWidgetDragChange,
    onScrollReveal,
  }) {
    return (
      <View
        pointerEvents={isActive && !masked ? 'auto' : 'none'}
        style={{ width: paneWidth, height: '100%', overflow: 'hidden', opacity: masked ? 0 : 1, paddingLeft, paddingBottom }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <Home
          stats={stats}
          perf={perf}
          perfMissing={perfMissing}
          hist={hist}
          battery={battery}
          localBattery={localBattery}
          batteryRefreshing={batteryRefreshing}
          onRefreshBattery={onRefreshBattery}
          update={update}
          serverUrl={serverUrl}
          catalog={CATS}
          itemMap={ALL_ITEMS}
          renderIcon={renderCatalogIcon}
          recents={recents}
          media={media}
          hasTrack={hasTrack}
          togglePlay={togglePlay}
          onCmd={onCmd}
          timer={timer}
          connected={connected}
          settings={settings}
          onOrderChange={onOrderChange}
          chromeAnim={chromeAnim}
          chromeHidden={chromeHidden}
          editBarOffset={editBarOffset}
          onEditModeChange={onEditModeChange}
          onWidgetDragChange={onWidgetDragChange}
          onScrollReveal={onScrollReveal}
        />
      </View>
    );
  },
  (prev, next) => {
    if (
      prev.paneWidth !== next.paneWidth ||
      prev.isActive !== next.isActive ||
      prev.masked !== next.masked ||
      prev.paddingLeft !== next.paddingLeft ||
      prev.paddingBottom !== next.paddingBottom ||
      prev.theme !== next.theme ||
      prev.settings !== next.settings ||
      prev.connected !== next.connected ||
      prev.serverUrl !== next.serverUrl ||
      prev.chromeAnim !== next.chromeAnim ||
      prev.chromeHidden !== next.chromeHidden ||
      prev.editBarOffset !== next.editBarOffset ||
      prev.update !== next.update ||
      prev.onOrderChange !== next.onOrderChange ||
      prev.onEditModeChange !== next.onEditModeChange ||
      prev.onWidgetDragChange !== next.onWidgetDragChange ||
      prev.onScrollReveal !== next.onScrollReveal ||
      prev.onTouchStart !== next.onTouchStart ||
      prev.onTouchMove !== next.onTouchMove ||
      prev.onTouchEnd !== next.onTouchEnd
    ) {
      return false;
    }
    if (!prev.isActive && !next.isActive) return true;
    return (
      prev.stats === next.stats &&
      prev.perf === next.perf &&
      prev.perfMissing === next.perfMissing &&
      prev.hist === next.hist &&
      prev.battery === next.battery &&
      prev.localBattery === next.localBattery &&
      prev.batteryRefreshing === next.batteryRefreshing &&
      prev.onRefreshBattery === next.onRefreshBattery &&
      prev.recents === next.recents &&
      prev.media === next.media &&
      prev.hasTrack === next.hasTrack &&
      prev.timer === next.timer &&
      prev.togglePlay === next.togglePlay &&
      prev.onCmd === next.onCmd
    );
  }
);

const ClassicMediaPane = React.memo(
  function ClassicMediaPane({
    paneWidth,
    isActive,
    masked,
    paddingTop,
    paddingLeft,
    theme,
    settingsThemeId,
    r,
    portrait,
    hVol,
    mediaStageW,
    safeNpH,
    artSize,
    artSizeNoLyrics,
    lyricsSlotH,
    lyricsSlotGap,
    lyricsLayoutAnim,
    landPadV,
    media,
    ytVideoId,
    ytFullscreen,
    onToggleYtFullscreen,
    onMediaLayout,
    onAction,
    togglePlay,
    seekTo,
    shuffleState,
    repeatState,
    spotifyPlaybackControlsAvailable,
    onToggleShuffle,
    onCycleRepeat,
    serverUrl,
    lyrics,
    lyricKey,
    showInlineLyrics,
    lyrAnim,
    openLyricsFullscreen,
    listOpen,
    onCloseList,
    refreshSpotifyList,
    listLoading,
    selectedPlaylist,
    listData,
    playSpotifyTrack,
    inlineSpotlight = true,
    onSpotlightCenterChange,
  }) {
    const { C, ACCENT, s, shape, isLight } = theme;
    const rawArtId = useId();
    const artUid = useMemo(() => rawArtId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawArtId]);
    const isYtActive = Boolean(ytVideoId);
    const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
    const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
    const spotLayoutRef = useRef({ body: null, col: null, art: null });
    const reportSpotlightCenter = useCallback(() => {
      if (!onSpotlightCenterChange) return;
      const { body: bl, col: cl, art: al } = spotLayoutRef.current;
      if (!bl || !cl || !al) return;
      const safeL = r.edgeInsets ? r.edgeInsets.left : 0;
      const safeT = r.edgeInsets ? r.edgeInsets.top : 0;
      const cx = safeL + bl.x + cl.x + al.x + al.width / 2;
      const cy = safeT + bl.y + cl.y + al.y + al.height / 2;
      onSpotlightCenterChange(cx, cy);
    }, [onSpotlightCenterChange, r.edgeInsets]);
    const handleBodyLayout = useCallback(
      (e) => {
        if (onMediaLayout) onMediaLayout(e);
        const lay = e && e.nativeEvent ? e.nativeEvent.layout : null;
        if (lay) {
          spotLayoutRef.current.body = { x: lay.x, y: lay.y };
          reportSpotlightCenter();
        }
      },
      [onMediaLayout, reportSpotlightCenter]
    );
    const handleColLayout = useCallback(
      (e) => {
        const lay = e && e.nativeEvent ? e.nativeEvent.layout : null;
        if (lay) {
          spotLayoutRef.current.col = { x: lay.x, y: lay.y };
          reportSpotlightCenter();
        }
      },
      [reportSpotlightCenter]
    );
    const handleArtLayout = useCallback(
      (e) => {
        const lay = e && e.nativeEvent ? e.nativeEvent.layout : null;
        if (lay) {
          spotLayoutRef.current.art = { x: lay.x, y: lay.y, width: lay.width, height: lay.height };
          reportSpotlightCenter();
        }
      },
      [reportSpotlightCenter]
    );
    useEffect(() => {
      reportSpotlightCenter();
    }, [reportSpotlightCenter, hVol, portrait, paddingTop, paddingLeft]);
    const glassRim = glassOn ? getLiquidGlassBorder(!isLight) : null;
    const glassTitleStyle = glassOn
      ? {
          color: isLight ? '#0F172A' : '#FFFFFF',
          textShadowColor: isLight ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.42)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 4,
        }
      : null;
    const glassArtistStyle = glassOn
      ? {
          color: isLight ? 'rgba(15,23,42,0.74)' : 'rgba(255,255,255,0.84)',
          textShadowColor: isLight ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.35)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 3,
        }
      : null;

    const repeatActive = repeatState === 'track' || repeatState === 'context';
    const repeatBadge = repeatState === 'track' ? '1' : null;
    const repeatA11y =
      repeatState === 'track'
        ? 'Tekrar: Şarkı'
        : repeatState === 'context'
          ? 'Tekrar: Liste'
          : 'Tekrar: Kapalı';
    const shuffleA11y = shuffleState ? 'Karıştır: Açık' : 'Karıştır: Kapalı';
    const controlsDisabled = !spotifyPlaybackControlsAvailable;

    let body;
    if (isYtActive) {
      const maxYtH = clamp(safeNpH - (hVol ? 235 : 150), 96, hVol ? 210 : 190);
      const maxYtWByH = Math.round(maxYtH * (16 / 9));
      const baseYtW = clamp(Math.min(mediaStageW - 36, maxYtWByH), 170, 440);
      const baseYtH = Math.round(baseYtW * (9 / 16));
      const ytW = ytFullscreen ? Math.max(200, mediaStageW - 24) : baseYtW;
      const ytH = ytFullscreen ? Math.max(130, safeNpH - 20) : baseYtH;

      body = (
        <View
          style={{
            flex: 1,
            paddingHorizontal: r.isShortLandscape ? 16 : 22,
            paddingTop: 6,
            paddingBottom: portrait ? 96 : 16,
            alignItems: 'center',
            justifyContent: ytFullscreen ? 'center' : 'space-between',
          }}
          onLayout={onMediaLayout}
        >
          <View
            style={{
              width: ytW,
              height: ytH,
              borderRadius: 20,
              backgroundColor: C.card,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 14 },
              shadowOpacity: isLight ? 0.16 : 0.48,
              shadowRadius: 24,
              elevation: 14,
            }}
          >
            <View style={[{ width: ytW, height: ytH, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: C.hairline }, glassRim]}>
              <YoutubeLiveArtSlot
                mediaInfo={media}
                width={ytW}
                height={ytH}
                fullscreen={ytFullscreen}
                onToggleFullscreen={onToggleYtFullscreen}
                style={{ width: ytW, height: ytH }}
              />
            </View>
          </View>
          {!ytFullscreen && (
            <View style={{ width: '100%', maxWidth: 460, alignItems: 'center' }}>
              <Text style={[s.trackTitle, { fontSize: r.fs(22, 19, 24), fontWeight: '700', letterSpacing: -0.4, textAlign: 'center', marginBottom: 3 }, glassTitleStyle]} numberOfLines={1}>
                {media.title}
              </Text>
              <Text style={[s.trackArtist, { fontSize: r.fs(14.5, 13.5, 15.5), textAlign: 'center' }, glassArtistStyle]} numberOfLines={1}>
                {media.artist}
              </Text>
              <View style={{ width: '100%', marginTop: 12 }}>
                <MediaProgress
                  position={media.position}
                  duration={media.duration}
                  isPlaying={media.isPlaying}
                  trackKey={`${media.title}|${media.artist}`}
                  fetchedAt={media.fetchedAt}
                  onSeek={seekTo}
                />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 10 }}>
                <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={52} iconSize={glassOn ? 24 : 30} borderless glassCircle />
                <RoundBtn
                  item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                  onAction={onAction}
                  size={66}
                  iconSize={glassOn ? 32 : 42}
                  primary
                  borderless
                  glassCircle
                  style={{ marginHorizontal: 24 }}
                />
                <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={52} iconSize={glassOn ? 24 : 30} borderless glassCircle />
              </View>
              <View style={{ width: '100%', marginTop: 4 }}>
                <VolumeSlider horizontal serverUrl={serverUrl} />
              </View>
            </View>
          )}
        </View>
      );
    } else {
      const landSplit = !hVol;
      const expandedArt = hVol ? Math.max(artSize, artSizeNoLyrics || artSize) : artSize;
      const spotlightBaseSize = Math.max(artSize, expandedArt);
      const animatedArtSize =
        hVol && expandedArt !== artSize && lyricsLayoutAnim
          ? lyricsLayoutAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [expandedArt, artSize],
            })
          : artSize;
      const animatedSlotGap = lyricsLayoutAnim
        ? lyricsLayoutAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, lyricsSlotGap],
          })
        : lyricsSlotGap;
      const animatedSlotH = lyricsLayoutAnim
        ? lyricsLayoutAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, lyricsSlotH],
          })
        : lyricsSlotH;

      const glowOuter = Math.round(spotlightBaseSize * 1.48);
      const glowMid = Math.round(spotlightBaseSize * 1.18);
      const glowAlt = Math.round(spotlightBaseSize * 1.12);

      const artworkStage = (
        <View
          onLayout={handleArtLayout}
          style={{ alignItems: 'center', justifyContent: 'center', overflow: 'visible' }}
        >
          {glassOn && inlineSpotlight ? (
            <AlbumArtSpotlight
              uri={media.artwork}
              size={spotlightBaseSize}
              bgColor={C.bg}
              accentColor={ACCENT}
              isLight={isLight}
              themeId={theme.id}
              settingsThemeId={settingsThemeId}
            />
          ) : !glassOn ? (
            <>
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: glowOuter,
                  height: glowOuter,
                  borderRadius: 999,
                  backgroundColor: ACCENT,
                  opacity: isLight ? 0.06 : 0.08,
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: glowMid,
                  height: glowMid,
                  borderRadius: 999,
                  backgroundColor: ACCENT,
                  opacity: isLight ? 0.07 : 0.11,
                  transform: [{ translateX: -14 }, { translateY: -10 }],
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: glowAlt,
                  height: glowAlt,
                  borderRadius: 999,
                  backgroundColor: isLight ? C.sub : '#60A5FA',
                  opacity: isLight ? 0.05 : 0.07,
                  transform: [{ translateX: 16 }, { translateY: 14 }],
                }}
              />
            </>
          ) : null}
          {glassOn ? (
            <Animated.View
              style={{
                width: animatedArtSize,
                height: animatedArtSize,
                borderRadius: 24,
                backgroundColor: isLight ? 'rgba(255,255,255,0.32)' : 'rgba(18,24,36,0.48)',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 14 },
                shadowOpacity: isLight ? 0.18 : 0.50,
                shadowRadius: 26,
                elevation: 16,
              }}
            >
              <LinearGradient
                colors={
                  isLight
                    ? ['rgba(255,255,255,0.94)', 'rgba(255,255,255,0.54)', 'rgba(15,23,42,0.12)', 'rgba(255,255,255,0.66)']
                    : ['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0.42)']
                }
                locations={[0, 0.30, 0.66, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  flex: 1,
                  borderRadius: 24,
                  padding: 4,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    flex: 1,
                    borderRadius: 20,
                    overflow: 'hidden',
                    backgroundColor: C.key,
                  }}
                >
                  {media.artwork ? (
                    <Image source={{ uri: media.artwork }} style={{ width: '100%', height: '100%', backgroundColor: C.key }} resizeMode="cover" />
                  ) : (
                    <View style={{ flex: 1, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center' }}>
                      <Ionicons name={placeholderIcon(media, true)} size={Math.round(artSize * 0.42)} color={ACCENT} />
                    </View>
                  )}
                  <LinearGradient
                    pointerEvents="none"
                    colors={
                      isLight
                        ? ['rgba(255,255,255,0.24)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']
                        : ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0)']
                    }
                    locations={[0, 0.38, 1]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0.85, y: 0.85 }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: '18%',
                    }}
                  />
                </View>
                <Svg
                  pointerEvents="none"
                  width={64}
                  height={64}
                  viewBox="0 0 64 64"
                  style={{ position: 'absolute', top: 0, left: 0 }}
                >
                  <Defs>
                    <SvgLinearGradient id={`artsp_${artUid}`} x1="0%" y1="100%" x2="100%" y2="0%">
                      <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
                      <Stop offset="26%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.56 : 0.46} />
                      <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.96 : 0.86} />
                      <Stop offset="74%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.56 : 0.46} />
                      <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                    </SvgLinearGradient>
                  </Defs>
                  <Path
                    d="M 2 32 L 2 24 A 22 22 0 0 1 24 2 L 32 2"
                    fill="none"
                    stroke={`url(#artsp_${artUid})`}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                  />
                </Svg>
              </LinearGradient>
            </Animated.View>
          ) : (
            <Animated.View
              style={{
                width: animatedArtSize,
                height: animatedArtSize,
                borderRadius: 24,
                backgroundColor: C.card,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 18 },
                shadowOpacity: isLight ? 0.18 : 0.55,
                shadowRadius: 28,
                elevation: 16,
              }}
            >
              <View
                style={{
                  flex: 1,
                  borderRadius: 24,
                  overflow: 'hidden',
                  backgroundColor: C.key,
                  borderWidth: 1,
                  borderColor: C.hairline,
                }}
              >
                {media.artwork ? (
                  <Image source={{ uri: media.artwork }} style={{ width: '100%', height: '100%', backgroundColor: C.key }} resizeMode="cover" />
                ) : (
                  <View style={{ flex: 1, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center' }}>
                    <Ionicons name={placeholderIcon(media, true)} size={Math.round(artSize * 0.42)} color={ACCENT} />
                  </View>
                )}
              </View>
            </Animated.View>
          )}
        </View>
      );

      const inlineLyrics = (
        <>
          <Animated.View style={{ height: animatedSlotGap }} />
          <Animated.View style={{ height: animatedSlotH, overflow: 'hidden', width: '100%', justifyContent: 'center' }}>
            <Animated.View style={{ flex: 1, width: '100%', justifyContent: 'center', opacity: lyrAnim }} pointerEvents={showInlineLyrics ? 'auto' : 'none'}>
              {showInlineLyrics ? (
                <LyricsBox
                  lyrics={lyrics}
                  position={media.position}
                  fetchedAt={media.fetchedAt}
                  isPlaying={media.isPlaying}
                  trackKey={lyricKey}
                  onPress={openLyricsFullscreen}
                />
              ) : null}
            </Animated.View>
          </Animated.View>
        </>
      );

      const auxBtnSize = landSplit ? (r.isShortLandscape ? 36 : 38) : 40;
      const auxIconSize = landSplit ? (r.isShortLandscape ? 17 : 18) : 19;
      const prevNextSize = landSplit ? 48 : 50;
      const playSize = landSplit ? 62 : 66;
      const auxGap = landSplit ? 8 : 10;
      const playGap = landSplit ? 18 : 18;

      body = (
        <View
          style={{
            flex: 1,
            paddingHorizontal: landSplit ? (r.isShortLandscape ? 18 : 26) : 22,
            paddingTop: landSplit ? landPadV : portrait ? 20 : 10,
            paddingBottom: portrait ? 96 : Math.max(14, landPadV),
            flexDirection: landSplit ? 'row' : 'column',
            alignItems: 'center',
            justifyContent: landSplit ? 'center' : 'space-between',
          }}
          onLayout={handleBodyLayout}
        >
          {landSplit ? (
            <>
              <View
                onLayout={handleColLayout}
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: Math.max(180, artSize + 16),
                  alignSelf: 'stretch',
                  overflow: 'visible',
                }}
              >
                {artworkStage}
                {inlineLyrics}
              </View>

              <View style={{ flex: 1, marginLeft: 28, justifyContent: 'center', alignSelf: 'stretch', maxWidth: 520 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <MarqueeText
                      text={media.title}
                      style={[s.trackTitle, { fontSize: r.fs(23, 20, 24), fontWeight: '700', letterSpacing: -0.4, marginBottom: 3 }, glassTitleStyle]}
                      speed={38}
                      gap={40}
                      align="left"
                    />
                    <MarqueeText
                      text={media.artist}
                      style={[s.trackArtist, { fontSize: r.fs(14.5, 13.5, 15.5) }, glassArtistStyle]}
                      speed={34}
                      gap={36}
                      align="left"
                    />
                  </View>
                </View>

                <View style={{ marginTop: r.isShortLandscape ? 10 : 16, marginBottom: r.isShortLandscape ? 4 : 8 }}>
                  <MediaProgress
                    position={media.position}
                    duration={media.duration}
                    isPlaying={media.isPlaying}
                    trackKey={`${media.title}|${media.artist}`}
                    fetchedAt={media.fetchedAt}
                    onSeek={seekTo}
                  />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: r.isShortLandscape ? 6 : 12 }}>
                  <TransportAuxBtn
                    icon="shuffle"
                    active={Boolean(shuffleState)}
                    disabled={controlsDisabled}
                    size={auxBtnSize}
                    iconSize={auxIconSize}
                    glassOn={glassOn}
                    accessibilityLabel={shuffleA11y}
                    onPress={onToggleShuffle}
                    style={{ marginRight: auxGap }}
                  />
                  <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={prevNextSize} iconSize={glassOn ? 23 : 29} borderless glassCircle />
                  <RoundBtn
                    item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                    onAction={onAction}
                    size={playSize}
                    iconSize={glassOn ? 30 : 40}
                    primary
                    borderless
                    glassCircle
                    style={{ marginHorizontal: playGap }}
                  />
                  <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={prevNextSize} iconSize={glassOn ? 23 : 29} borderless glassCircle />
                  <TransportAuxBtn
                    icon="repeat"
                    active={repeatActive}
                    badge={repeatBadge}
                    disabled={controlsDisabled}
                    size={auxBtnSize}
                    iconSize={auxIconSize}
                    glassOn={glassOn}
                    accessibilityLabel={repeatA11y}
                    onPress={onCycleRepeat}
                    style={{ marginLeft: auxGap }}
                  />
                </View>

                <View style={{ marginTop: r.isShortLandscape ? 6 : 10 }}>
                  <VolumeSlider horizontal serverUrl={serverUrl} />
                </View>
              </View>
            </>
          ) : (
            <>
              <View
                onLayout={handleColLayout}
                style={{ flex: 1, width: '100%', maxWidth: 460, alignItems: 'center', justifyContent: 'center', paddingTop: portrait ? 8 : 0, paddingBottom: 4, overflow: 'visible' }}
              >
                {artworkStage}

                <View style={{ width: '100%', alignItems: 'center', marginTop: 18 }}>
                  <MarqueeText
                    text={media.title}
                    style={[s.trackTitle, { fontSize: r.fs(23, 21, 24), fontWeight: '700', letterSpacing: -0.4, marginBottom: 4 }, glassTitleStyle]}
                    speed={38}
                    gap={40}
                    align="center"
                  />
                  <MarqueeText
                    text={media.artist}
                    style={[s.trackArtist, { fontSize: r.fs(14.5, 14, 15.5) }, glassArtistStyle]}
                    speed={34}
                    gap={36}
                    align="center"
                  />
                </View>

                {inlineLyrics}
              </View>

              <View style={{ width: '100%', maxWidth: 460 }}>
                <View style={{ marginTop: 6, marginBottom: 4 }}>
                  <MediaProgress
                    position={media.position}
                    duration={media.duration}
                    isPlaying={media.isPlaying}
                    trackKey={`${media.title}|${media.artist}`}
                    fetchedAt={media.fetchedAt}
                    onSeek={seekTo}
                  />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 12 }}>
                  <TransportAuxBtn
                    icon="shuffle"
                    active={Boolean(shuffleState)}
                    disabled={controlsDisabled}
                    size={auxBtnSize}
                    iconSize={auxIconSize}
                    glassOn={glassOn}
                    accessibilityLabel={shuffleA11y}
                    onPress={onToggleShuffle}
                    style={{ marginRight: auxGap }}
                  />
                  <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={prevNextSize} iconSize={glassOn ? 23 : 30} borderless glassCircle />
                  <RoundBtn
                    item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                    onAction={onAction}
                    size={playSize}
                    iconSize={glassOn ? 31 : 42}
                    primary
                    borderless
                    glassCircle
                    style={{ marginHorizontal: playGap }}
                  />
                  <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={prevNextSize} iconSize={glassOn ? 23 : 30} borderless glassCircle />
                  <TransportAuxBtn
                    icon="repeat"
                    active={repeatActive}
                    badge={repeatBadge}
                    disabled={controlsDisabled}
                    size={auxBtnSize}
                    iconSize={auxIconSize}
                    glassOn={glassOn}
                    accessibilityLabel={repeatA11y}
                    onPress={onCycleRepeat}
                    style={{ marginLeft: auxGap }}
                  />
                </View>

                <View style={{ marginTop: 6 }}>
                  <VolumeSlider horizontal serverUrl={serverUrl} />
                </View>
              </View>
            </>
          )}

          <SpotifyListModal
            visible={listOpen}
            onClose={onCloseList}
            onRefresh={refreshSpotifyList}
            loading={listLoading}
            selectedPlaylist={selectedPlaylist}
            listData={listData}
            onPlayTrack={playSpotifyTrack}
          />
        </View>
      );
    }

    return (
      <View
        pointerEvents={isActive && !masked ? 'auto' : 'none'}
        style={{ width: paneWidth, height: '100%', opacity: masked ? 0 : 1, paddingTop, paddingLeft }}
      >
        {body}
      </View>
    );
  },
  (prev, next) => {
    if (
      prev.paneWidth !== next.paneWidth ||
      prev.isActive !== next.isActive ||
      prev.masked !== next.masked ||
      prev.paddingTop !== next.paddingTop ||
      prev.paddingLeft !== next.paddingLeft ||
      prev.theme !== next.theme ||
      prev.settingsThemeId !== next.settingsThemeId ||
      prev.portrait !== next.portrait ||
      prev.hVol !== next.hVol ||
      prev.mediaStageW !== next.mediaStageW ||
      prev.safeNpH !== next.safeNpH ||
      prev.artSize !== next.artSize ||
      prev.artSizeNoLyrics !== next.artSizeNoLyrics ||
      prev.lyricsSlotH !== next.lyricsSlotH ||
      prev.lyricsSlotGap !== next.lyricsSlotGap ||
      prev.lyricsLayoutAnim !== next.lyricsLayoutAnim ||
      prev.landPadV !== next.landPadV ||
      prev.ytVideoId !== next.ytVideoId ||
      prev.ytFullscreen !== next.ytFullscreen ||
      prev.listOpen !== next.listOpen ||
      prev.listLoading !== next.listLoading ||
      prev.selectedPlaylist !== next.selectedPlaylist ||
      prev.listData !== next.listData ||
      prev.serverUrl !== next.serverUrl ||
      prev.inlineSpotlight !== next.inlineSpotlight ||
      prev.onSpotlightCenterChange !== next.onSpotlightCenterChange ||
      prev.r.isShortLandscape !== next.r.isShortLandscape ||
      prev.r.fs !== next.r.fs ||
      (prev.r.edgeInsets ? prev.r.edgeInsets.left : 0) !== (next.r.edgeInsets ? next.r.edgeInsets.left : 0) ||
      (prev.r.edgeInsets ? prev.r.edgeInsets.top : 0) !== (next.r.edgeInsets ? next.r.edgeInsets.top : 0)
    ) {
      return false;
    }
    if (!prev.isActive && !next.isActive) return true;
    return (
      prev.media === next.media &&
      prev.lyrics === next.lyrics &&
      prev.lyricKey === next.lyricKey &&
      prev.showInlineLyrics === next.showInlineLyrics &&
      prev.shuffleState === next.shuffleState &&
      prev.repeatState === next.repeatState &&
      prev.spotifyPlaybackControlsAvailable === next.spotifyPlaybackControlsAvailable &&
      prev.onToggleShuffle === next.onToggleShuffle &&
      prev.onCycleRepeat === next.onCycleRepeat &&
      prev.onAction === next.onAction &&
      prev.togglePlay === next.togglePlay &&
      prev.seekTo === next.seekTo &&
      prev.openLyricsFullscreen === next.openLyricsFullscreen &&
      prev.refreshSpotifyList === next.refreshSpotifyList &&
      prev.playSpotifyTrack === next.playSpotifyTrack
    );
  }
);

const ClassicDeckPane = React.memo(
  function ClassicDeckPane({
    paneWidth,
    isActive,
    masked,
    paddingLeft,
    paddingBottom,
    pages,
    activePageId,
    onSelectPage,
    onChangePages,
    onExecuteSlot,
    onOpenSlotPicker,
    portrait,
    editing,
    onToggleEditing,
    chromeVisible,
    onToggleChrome,
    onModalOpenChange,
    renderWidgetSlot,
  }) {
    return (
      <View
        pointerEvents={isActive && !masked ? 'auto' : 'none'}
        style={{ width: paneWidth, height: '100%', overflow: 'hidden', opacity: masked ? 0 : 1, paddingLeft, paddingBottom }}
      >
        <DeckScreen
          pages={pages}
          activePageId={activePageId}
          onSelectPage={onSelectPage}
          onChangePages={onChangePages}
          onExecuteSlot={onExecuteSlot}
          onOpenSlotPicker={onOpenSlotPicker}
          portrait={portrait}
          editing={editing}
          onToggleEditing={onToggleEditing}
          chromeVisible={chromeVisible}
          onToggleChrome={onToggleChrome}
          onModalOpenChange={onModalOpenChange}
          renderWidgetSlot={renderWidgetSlot}
        />
      </View>
    );
  },
  (prev, next) => {
    if (
      prev.paneWidth !== next.paneWidth ||
      prev.isActive !== next.isActive ||
      prev.masked !== next.masked ||
      prev.paddingLeft !== next.paddingLeft ||
      prev.paddingBottom !== next.paddingBottom ||
      prev.theme !== next.theme ||
      prev.pages !== next.pages ||
      prev.activePageId !== next.activePageId ||
      prev.portrait !== next.portrait ||
      prev.editing !== next.editing ||
      prev.chromeVisible !== next.chromeVisible ||
      prev.hasWidgetSlots !== next.hasWidgetSlots ||
      prev.onSelectPage !== next.onSelectPage ||
      prev.onChangePages !== next.onChangePages ||
      prev.onExecuteSlot !== next.onExecuteSlot ||
      prev.onOpenSlotPicker !== next.onOpenSlotPicker ||
      prev.onToggleEditing !== next.onToggleEditing ||
      prev.onToggleChrome !== next.onToggleChrome ||
      prev.onModalOpenChange !== next.onModalOpenChange
    ) {
      return false;
    }
    if (!prev.isActive && !next.isActive) return true;
    if (!prev.hasWidgetSlots && !next.hasWidgetSlots) return true;
    return prev.renderWidgetSlot === next.renderWidgetSlot;
  }
);

const ClassicMousePane = React.memo(
  function ClassicMousePane({
    paneWidth,
    isActive,
    masked,
    paddingLeft,
    paddingBottom,
    serverUrl,
    connected,
    haptics,
    portrait,
    chromeVisible,
    onToggleChrome,
  }) {
    return (
      <View
        pointerEvents={isActive && !masked ? 'auto' : 'none'}
        style={{ width: paneWidth, height: '100%', overflow: 'hidden', opacity: masked ? 0 : 1, paddingLeft, paddingBottom }}
      >
        <TouchpadScreen
          isActive={isActive}
          serverUrl={serverUrl}
          connected={connected}
          haptics={haptics}
          portrait={portrait}
          chromeVisible={chromeVisible}
          onToggleChrome={onToggleChrome}
        />
      </View>
    );
  },
  (prev, next) =>
    prev.paneWidth === next.paneWidth &&
    prev.isActive === next.isActive &&
    prev.masked === next.masked &&
    prev.paddingLeft === next.paddingLeft &&
    prev.paddingBottom === next.paddingBottom &&
    prev.theme === next.theme &&
    prev.serverUrl === next.serverUrl &&
    prev.connected === next.connected &&
    prev.haptics === next.haptics &&
    prev.portrait === next.portrait &&
    prev.chromeVisible === next.chromeVisible &&
    prev.onToggleChrome === next.onToggleChrome
);

const ClassicPrefsPane = React.memo(
  function ClassicPrefsPane({
    paneWidth,
    isActive,
    masked,
    paddingTop,
    paddingLeft,
    paddingBottom,
    settings,
    update,
    connected,
    stats,
    serverUrl,
    onResetAll,
    showToast,
    onOpenOnboarding,
    macrosCount,
    onOpenMacroStudio,
    onStopMacro,
  }) {
    return (
      <View
        pointerEvents={isActive && !masked ? 'auto' : 'none'}
        style={{ width: paneWidth, height: '100%', overflow: 'hidden', opacity: masked ? 0 : 1, paddingTop, paddingLeft, paddingBottom }}
      >
        <SettingsPage
          settings={settings}
          update={update}
          connected={connected}
          stats={stats}
          serverUrl={serverUrl}
          onResetAll={onResetAll}
          showToast={showToast}
          onOpenOnboarding={onOpenOnboarding}
          macrosCount={macrosCount}
          onOpenMacroStudio={onOpenMacroStudio}
          onStopMacro={onStopMacro}
        />
      </View>
    );
  },
  (prev, next) => {
    if (
      prev.paneWidth !== next.paneWidth ||
      prev.isActive !== next.isActive ||
      prev.masked !== next.masked ||
      prev.paddingTop !== next.paddingTop ||
      prev.paddingLeft !== next.paddingLeft ||
      prev.paddingBottom !== next.paddingBottom ||
      prev.theme !== next.theme ||
      prev.settings !== next.settings ||
      prev.connected !== next.connected ||
      prev.serverUrl !== next.serverUrl ||
      prev.macrosCount !== next.macrosCount ||
      prev.update !== next.update ||
      prev.onResetAll !== next.onResetAll ||
      prev.showToast !== next.showToast ||
      prev.onOpenOnboarding !== next.onOpenOnboarding ||
      prev.onOpenMacroStudio !== next.onOpenMacroStudio ||
      prev.onStopMacro !== next.onStopMacro
    ) {
      return false;
    }
    if (!prev.isActive && !next.isActive) return true;
    return prev.stats === next.stats;
  }
);

function ClassicTrack({ trackWidth, translateX, children }) {
  return (
    <Animated.View
      style={{
        flexDirection: 'row',
        width: trackWidth * 5,
        height: '100%',
        transform: [{ translateX }],
      }}
    >
      {children}
    </Animated.View>
  );
}

function AppInner({
  settings,
  updateSettings,
  resetSettings,
  settingsLoaded,
  serverUrl,
  onOpenOnboarding,
  connected,
  onConnectedChange,
  macros,
  onSaveMacros,
  customTabs,
  tabsLoaded,
  onSaveTabs,
}) {
  const theme = useTheme();
  const { C, ACCENT, RED, s, shape, railActive, classicUi, isLight } = theme;
  const r = useResponsive();
  const rawFsArtId = useId();
  const fsArtUid = useMemo(() => rawFsArtId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawFsArtId]);
  const [pageKey, setPageKey] = useState('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [clipboardOpen, setClipboardOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);
  const [deckEditing, setDeckEditing] = useState(false);
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [deckSlotPicker, setDeckSlotPicker] = useState(null);
  const macrosRef = useRef(macros);

  useEffect(() => {
    macrosRef.current = macros;
  }, [macros]);

  const portrait = r.isPortrait;
  const isLandscapeRef = useRef(r.isLandscape);
  isLandscapeRef.current = r.isLandscape;
  const rootSafeEdges = r.edgeInsets;
  const expectedSafeW = Math.max(0, Math.round(r.width - rootSafeEdges.left - rootSafeEdges.right));
  const expectedSafeH = Math.max(0, Math.round(r.height - rootSafeEdges.top - rootSafeEdges.bottom));
  const expectedSafeHRef = useRef(expectedSafeH);
  expectedSafeHRef.current = expectedSafeH;
  const rootSafePad = useMemo(
    () => ({
      paddingTop: rootSafeEdges.top,
      paddingBottom: rootSafeEdges.bottom,
      paddingLeft: rootSafeEdges.left,
      paddingRight: rootSafeEdges.right,
    }),
    [rootSafeEdges.top, rootSafeEdges.bottom, rootSafeEdges.left, rootSafeEdges.right]
  );
  const narrow = r.width < 500;
  const navigated = useRef(false);
  const [dimmed, setDimmed] = useState(false);
  const dimTimerRef = useRef(null);
  const [hist, setHist] = useState({});
  const [perfState, setPerfState] = useState({ data: null, missing: false });
  const hapticsRef = useRef(true);
  hapticsRef.current = settings.ui.haptics;

  useEffect(() => {
    setSoundEnabled(settings.ui.sounds !== false);
  }, [settings.ui.sounds]);

  const [stats, setStats] = useState(null);
  const [battery, setBattery] = useState(() => getCachedBattery());
  const [localBattery, setLocalBattery] = useState({ supported: false, level: null, charging: false });
  const [batteryRefreshing, setBatteryRefreshing] = useState(false);
  const batteryWsRef = useRef(null);
  const batteryRefreshInFlightRef = useRef(false);
  const batteryRefreshTimerRef = useRef(null);
  const batteryMountedRef = useRef(true);
  const [toast, setToast] = useState(null);
  const [contentW, setContentW] = useState(0);
  const [contentH, setContentH] = useState(0);
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState([]);
  const toastTimer = useRef(null);
  const playHoldUntil = useRef(0);
  const shuffleHoldUntil = useRef(0);
  const repeatHoldUntil = useRef(0);
  const spotifyVolHoldUntil = useRef(0);
  const failCountRef = useRef(0);
  const spotifyPlaybackContext = useRef(null);
  const [media, setMedia] = useState({
    title: 'Medya Bekleniyor...',
    artist: 'PC Bağlantısı',
    artwork: null,
    position: 0,
    duration: 0,
    isPlaying: false,
    shuffleState: false,
    repeatState: 'off',
    spotifyPlaybackControlsAvailable: false,
    spotifyVolume: null,
    fetchedAt: Date.now(),
  });
  const mediaRef = useRef(media);
  mediaRef.current = media;
  const [timer, setTimer] = useState({ mode: 'stopwatch', target: 0, base: 0, startedAt: null });

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const handleSaveMacros = useCallback(
    async (nextMacros) => {
      const ok = await onSaveMacros(nextMacros);
      if (!ok) {
        showToast('Makrolar önbelleğe kaydedildi (PC bağlantısı bekleniyor)');
      }
    },
    [onSaveMacros, showToast]
  );
  const [editor, setEditor] = useState(null);
  const [railDrag, setRailDrag] = useState(false);
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(toastTimer.current);
      clearTimeout(undoTimer.current);
      clearTimeout(dimTimerRef.current);
    },
    []
  );

  const resetDimTimer = useCallback(() => {
    clearTimeout(dimTimerRef.current);
    setDimmed(false);
    const mins = settings.dim && settings.dim.after ? settings.dim.after : 0;
    if (pageKey === 'home' && mins > 0) {
      dimTimerRef.current = setTimeout(() => setDimmed(true), mins * 60000);
    }
  }, [pageKey, settings.dim]);

  useEffect(() => {
    resetDimTimer();
    return () => clearTimeout(dimTimerRef.current);
  }, [resetDimTimer]);

  const saveTabs = useCallback(
    (tabs) => {
      onSaveTabs(tabs).then((ok) => {
        if (!ok) showToast('Sekmeler önbelleğe kaydedildi (PC bağlantısı bekleniyor)');
      });
    },
    [onSaveTabs, showToast]
  );

  const navCleanupRef = useRef(null);
  const clearClassicRotationMaskRef = useRef(null);
  const pageKeyRef = useRef(pageKey);
  pageKeyRef.current = pageKey;
  const pageDirRef = useRef(1);

  const getClassicTabOrder = useCallback((key) => {
    if (key === 'home') return 0;
    if (key === 'media') return 1;
    if (key === 'mouse') return 3;
    if (key === 'prefs') return 4;
    return 2;
  }, []);

  const goPage = useCallback((key) => {
    const prevOrder = getClassicTabOrder(pageKeyRef.current);
    const nextOrder = getClassicTabOrder(key);
    if (nextOrder !== prevOrder) {
      pageDirRef.current = nextOrder > prevOrder ? 1 : -1;
    }
    navigated.current = true;
    if (clearClassicRotationMaskRef.current) {
      clearClassicRotationMaskRef.current();
    }
    if (navCleanupRef.current) {
      navCleanupRef.current(key);
    }
    setPageKey(key);
  }, [getClassicTabOrder]);

  const openNewTab = useCallback(() => {
    if (!tabsLoaded) {
      showToast('Sunucuya bağlanınca sekme oluşturabilirsiniz');
      return;
    }
    setEditor({ id: null, title: '', items: [] });
  }, [tabsLoaded, showToast]);

  const openEditTab = useCallback((tab) => setEditor({ id: tab.id, title: tab.title, items: tab.items, icon: tab.icon }), []);

  const onSaveTab = useCallback(
    (title, items, icon) => {
      if (editor && editor.id) {
        saveTabs(customTabs.map((t) => (t.id === editor.id ? { ...t, title, items, icon } : t)));
      } else {
        const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        saveTabs([...customTabs, { id, title, items, icon }]);
        goPage(id);
      }
      setEditor(null);
    },
    [editor, customTabs, saveTabs, goPage]
  );

  const onDeleteTab = useCallback(() => {
    if (!editor) return;
    saveTabs(customTabs.filter((t) => t.id !== editor.id));
    setPageKey('home');
    setEditor(null);
  }, [editor, customTabs, saveTabs]);

  const orientPref = (settings.ui && settings.ui.orientation) || 'auto';
  useEffect(() => {
    if (orientPref === 'landscape') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    else if (orientPref === 'portrait') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    else ScreenOrientation.unlockAsync().catch(() => {});
  }, [orientPref]);

  useEffect(() => {
    let alive = true;
    let tMedia;
    let activeCtrl = null;
    failCountRef.current = 0;

    const pollMedia = async () => {
      if (!alive) return;
      activeCtrl = new AbortController();
      try {
        const { ok, data, midpointAt } = await fetchJson('/media-info', { timeout: 1800, signal: activeCtrl.signal });
        if (!alive) return;
        if (ok && data) {
          failCountRef.current = 0;
          onConnectedChange(true);
          setMedia((prev) => {
            const now = Date.now();
            const nextPlaying = now < playHoldUntil.current ? prev.isPlaying : Boolean(data.isPlaying);
            const nextShuffle =
              now < shuffleHoldUntil.current
                ? Boolean(prev.shuffleState)
                : typeof data.shuffleState === 'boolean'
                  ? data.shuffleState
                  : Boolean(prev.shuffleState);
            const rawRepeat = data.repeatState;
            const validRepeat = rawRepeat === 'off' || rawRepeat === 'track' || rawRepeat === 'context';
            const nextRepeat =
              now < repeatHoldUntil.current
                ? prev.repeatState || 'off'
                : validRepeat
                  ? rawRepeat
                  : prev.repeatState || 'off';
            const nextSpotifyControls = Boolean(data.spotifyPlaybackControlsAvailable);
            const incomingSpotifyVol =
              typeof data.spotifyVolume === 'number' && Number.isFinite(data.spotifyVolume)
                ? Math.max(0, Math.min(100, Math.round(data.spotifyVolume)))
                : null;
            const nextSpotifyVol =
              now < spotifyVolHoldUntil.current
                ? prev.spotifyVolume ?? null
                : incomingSpotifyVol !== null
                  ? incomingSpotifyVol
                  : prev.spotifyVolume ?? null;
            const prevYt = prev.youtube || null;
            const nextYt = data.youtube || null;
            const prevYtId = prevYt && prevYt.videoId ? String(prevYt.videoId) : prev.ytVideoId || '';
            const nextYtId = nextYt && nextYt.videoId ? String(nextYt.videoId) : data.ytVideoId || '';
            const prevYtPlaying = Boolean(prevYt && prevYt.playing);
            const nextYtPlaying = Boolean(nextYt && nextYt.playing);
            const prevYtTime = prevYt && prevYt.time != null ? Number(prevYt.time) : null;
            const nextYtTime = nextYt && nextYt.time != null ? Number(nextYt.time) : null;
            const unchanged =
              Boolean(prev.isPlaying) === nextPlaying &&
              (prev.title ?? '') === (data.title ?? '') &&
              (prev.artist ?? '') === (data.artist ?? '') &&
              (prev.source ?? '') === (data.source ?? '') &&
              (prev.app ?? '') === (data.app ?? '') &&
              (prev.position ?? 0) === (data.position ?? 0) &&
              (prev.time ?? null) === (data.time ?? null) &&
              (prev.duration ?? 0) === (data.duration ?? 0) &&
              (prev.artwork ?? null) === (data.artwork ?? null) &&
              (prev.artUrl ?? null) === (data.artUrl ?? null) &&
              (prev.artVer ?? null) === (data.artVer ?? null) &&
              prevYtId === nextYtId &&
              prevYtPlaying === nextYtPlaying &&
              prevYtTime === nextYtTime &&
              Boolean(prev.shuffleState) === nextShuffle &&
              (prev.repeatState || 'off') === nextRepeat &&
              Boolean(prev.spotifyPlaybackControlsAvailable) === nextSpotifyControls &&
              (prev.spotifyVolume ?? null) === nextSpotifyVol &&
              Boolean(prev.has) === Boolean(data.has) &&
              Boolean(prev.active) === Boolean(data.active) &&
              Boolean(prev.hasMedia) === Boolean(data.hasMedia);
            if (unchanged) {
              return prev;
            }
            return {
              ...data,
              isPlaying: nextPlaying,
              shuffleState: nextShuffle,
              repeatState: nextRepeat,
              spotifyPlaybackControlsAvailable: nextSpotifyControls,
              spotifyVolume: nextSpotifyVol,
              fetchedAt: Number.isFinite(midpointAt) ? midpointAt : now,
            };
          });
        } else {
          failCountRef.current = Math.min(5, failCountRef.current + 1);
          if (failCountRef.current >= 3) {
            onConnectedChange(false);
          }
        }
      } catch (_e) {
        if (alive) {
          failCountRef.current = Math.min(5, failCountRef.current + 1);
          if (failCountRef.current >= 3) {
            onConnectedChange(false);
          }
        }
      } finally {
        activeCtrl = null;
      }
      if (alive) {
        const delay = failCountRef.current >= 3 ? 2500 : 1000;
        tMedia = setTimeout(pollMedia, delay);
      }
    };
    pollMedia();

    return () => {
      alive = false;
      clearTimeout(tMedia);
      if (activeCtrl) activeCtrl.abort();
    };
  }, [serverUrl, onConnectedChange]);

  const needPerfRef = useRef(false);
  const activeDeckPageForPerf = useMemo(() => {
    const pages = settings.deckPages || DEFAULT_SETTINGS.deckPages;
    return pages.find((p) => p.id === settings.activeDeckPageId) || pages[0] || null;
  }, [settings.deckPages, settings.activeDeckPageId]);
  const deckNeedsPerf = Boolean(
    (pageKey === 'deck' || pageKey === 'controls_hub') &&
      activeDeckPageForPerf &&
      activeDeckPageForPerf.slots &&
      Object.values(activeDeckPageForPerf.slots).some(
        (sl) => sl && sl.kind === 'widget' && PERF_WIDGETS.includes(sl.widgetType)
      )
  );
  const needPerf =
    (pageKey === 'home' && PERF_WIDGETS.some((id) => !settings.widgets.hidden.includes(id))) || deckNeedsPerf;
  needPerfRef.current = needPerf;

  useEffect(() => {
    let alive = true;
    let t;
    let activeCtrl = null;
    let lastStats = null;

    const getSafe = async (path, signal) => {
      try {
        const { ok, status, data } = await fetchJson(path, { timeout: 2500, signal });
        if (!ok) return { httpStatus: status };
        return { data };
      } catch (e) {
        return {};
      }
    };

    const poll = async () => {
      if (!alive) return;
      activeCtrl = new AbortController();
      const wantPerf = needPerfRef.current;
      const [st, pf] = await Promise.all([
        getSafe('/stats', activeCtrl.signal),
        wantPerf ? getSafe('/perf', activeCtrl.signal) : Promise.resolve(null),
      ]);
      activeCtrl = null;
      if (!alive) return;
      if (st.data) {
        lastStats = st.data;
        setStats(st.data);
      }
      if (pf) setPerfState((p) => ({ data: pf.data || (pf.httpStatus ? null : p.data), missing: pf.httpStatus === 404 }));
      if (st.data || (pf && pf.data)) {
        setHist((h) => pushHistory(h, pf && pf.data, lastStats));
      }
      t = setTimeout(poll, settings.statsMs);
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(t);
      if (activeCtrl) activeCtrl.abort();
    };
  }, [settings.statsMs, serverUrl]);

  useEffect(() => {
    batteryMountedRef.current = true;
    return () => {
      batteryMountedRef.current = false;
      if (batteryRefreshTimerRef.current) {
        clearTimeout(batteryRefreshTimerRef.current);
        batteryRefreshTimerRef.current = null;
      }
    };
  }, []);

  const batteryRefreshSec =
    settings.batteryHub && typeof settings.batteryHub.refreshIntervalSec === 'number'
      ? settings.batteryHub.refreshIntervalSec
      : 20;
  const batteryIntervalMs = Math.max(5, Math.min(600, Math.round(batteryRefreshSec))) * 1000;
  const batteryIntervalMsRef = useRef(batteryIntervalMs);
  batteryIntervalMsRef.current = batteryIntervalMs;
  const pendingBatteryIdsRef = useRef(new Set());

  useEffect(() => {
    setWidgetEditorBatteryLive(battery, localBattery);
  }, [battery, localBattery]);

  useEffect(() => {
    return subscribeLocalPhoneBattery(setLocalBattery);
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    const bh = (settings && settings.batteryHub) || {};
    const existing =
      bh.devicePrefs && typeof bh.devicePrefs === 'object' && !Array.isArray(bh.devicePrefs)
        ? bh.devicePrefs
        : {};
    const pending = pendingBatteryIdsRef.current;
    Object.keys(existing).forEach((id) => pending.delete(id));

    const genericCats = new Set(['', 'peripheral', 'other', 'bluetooth']);
    const catsCompatible = (a, b) => {
      const ca = String(a || '').trim().toLowerCase();
      const cb = String(b || '').trim().toLowerCase();
      if (ca === cb) return true;
      if (ca.startsWith('pc') && cb.startsWith('pc')) return true;
      return genericCats.has(ca) || genericCats.has(cb);
    };

    const liveList = [];
    const pcKnown = Boolean(battery && (battery.ok || (battery.pc && battery.pc.status !== 'unavailable')));
    if (pcKnown) {
      liveList.push({
        id: 'pc',
        lastName: 'PC',
        category: battery.pc && battery.pc.hasBattery ? 'pc_laptop' : 'pc_desktop',
        transport: 'pc',
      });
    }

    if (localBattery && localBattery.supported) {
      liveList.push({
        id: 'phone',
        lastName: localBattery.name || (Platform.OS === 'ios' ? 'iPhone' : 'Telefon'),
        category: 'phone',
        transport: 'local',
      });
    }

    const rawDevices = battery && Array.isArray(battery.devices) ? battery.devices : [];
    const liveSeen = new Set(liveList.map((x) => x.id));
    for (let i = 0; i < rawDevices.length; i += 1) {
      const d = rawDevices[i];
      if (!d || typeof d !== 'object') continue;
      const devId = typeof d.id === 'string' && d.id.trim() ? d.id.trim().slice(0, 128) : '';
      if (!devId || liveSeen.has(devId)) continue;
      liveSeen.add(devId);
      liveList.push({
        id: devId,
        lastName: typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 80) : 'Bağlı Cihaz',
        category: typeof d.category === 'string' && d.category.trim() ? d.category.trim().toLowerCase() : 'peripheral',
        transport: typeof d.transport === 'string' && d.transport.trim() ? d.transport.trim().toLowerCase() : 'other',
      });
    }

    const toSet = {};
    const toDelete = new Set();
    let hasChanges = false;

    for (let i = 0; i < liveList.length; i += 1) {
      const live = liveList[i];
      const normName = live.lastName.trim().toLowerCase();
      const dupIds = [];
      if (normName) {
        Object.entries(existing).forEach(([otherId, otherPref]) => {
          if (otherId === live.id || liveSeen.has(otherId) || toDelete.has(otherId)) return;
          if ((live.id === 'pc' && otherId === 'phone') || (live.id === 'phone' && otherId === 'pc')) return;
          const otherName =
            otherPref && typeof otherPref.lastName === 'string' ? otherPref.lastName.trim().toLowerCase() : '';
          if (!otherName || otherName !== normName) return;
          const otherCat = otherPref && typeof otherPref.category === 'string' ? otherPref.category : '';
          if (!catsCompatible(live.category, otherCat)) return;
          dupIds.push(otherId);
        });
      }

      if (dupIds.length > 0) {
        const cur = existing[live.id] && typeof existing[live.id] === 'object' ? existing[live.id] : null;
        let hidden = Boolean(cur && cur.hidden);
        let alias = cur && typeof cur.alias === 'string' ? cur.alias : '';
        let lowThreshold =
          cur && typeof cur.lowThreshold === 'number' && Number.isFinite(cur.lowThreshold)
            ? cur.lowThreshold
            : 20;
        dupIds.forEach((otherId) => {
          const op = existing[otherId] && typeof existing[otherId] === 'object' ? existing[otherId] : {};
          if (op.hidden === true) hidden = true;
          if (!alias && typeof op.alias === 'string' && op.alias.trim()) alias = op.alias;
          if (
            lowThreshold === 20 &&
            typeof op.lowThreshold === 'number' &&
            Number.isFinite(op.lowThreshold) &&
            op.lowThreshold !== 20
          ) {
            lowThreshold = op.lowThreshold;
          }
          toDelete.add(otherId);
        });
        toSet[live.id] = {
          hidden,
          alias,
          lastName: live.lastName,
          category: live.category,
          transport: live.transport,
          lowThreshold,
        };
        hasChanges = true;
        continue;
      }

      if (
        !Object.prototype.hasOwnProperty.call(existing, live.id) &&
        !Object.prototype.hasOwnProperty.call(toSet, live.id) &&
        !pending.has(live.id)
      ) {
        toSet[live.id] = {
          hidden: false,
          alias: '',
          lastName: live.lastName,
          category: live.category,
          transport: live.transport,
          lowThreshold: 20,
        };
        hasChanges = true;
      }
    }

    if (!hasChanges) return;
    Object.keys(toSet).forEach((id) => pending.add(id));

    updateSettings((prev) => {
      const prevBh = (prev && prev.batteryHub) || {};
      const prevPrefs =
        prevBh.devicePrefs && typeof prevBh.devicePrefs === 'object' && !Array.isArray(prevBh.devicePrefs)
          ? prevBh.devicePrefs
          : {};
      let changed = false;
      const nextPrefs = { ...prevPrefs };
      toDelete.forEach((staleId) => {
        if (Object.prototype.hasOwnProperty.call(nextPrefs, staleId)) {
          delete nextPrefs[staleId];
          changed = true;
        }
      });
      Object.entries(toSet).forEach(([id, entry]) => {
        const had = Object.prototype.hasOwnProperty.call(prevPrefs, id);
        if (!had || toDelete.size > 0) {
          nextPrefs[id] = entry;
          changed = true;
        }
      });
      if (!changed) return prev;
      return {
        ...prev,
        batteryHub: {
          ...prevBh,
          devicePrefs: nextPrefs,
        },
      };
    });
  }, [settingsLoaded, battery, localBattery, settings.batteryHub, updateSettings]);

  useEffect(() => {
    const ws = batteryWsRef.current;
    if (ws && typeof ws.setIntervalMs === 'function') {
      ws.setIntervalMs(batteryIntervalMs);
    }
  }, [batteryIntervalMs]);

  useEffect(() => {
    if (!connected || !serverUrl) return undefined;
    let alive = true;
    const ctrl = new AbortController();

    getBattery({ signal: ctrl.signal }).then((snap) => {
      if (alive && snap) setBattery(snap);
    });

    const ws = connectBatteryWs({
      serverUrl,
      intervalMs: batteryIntervalMsRef.current,
      onUpdate: (snap) => {
        if (!alive) return;
        setBattery(snap);
        if (batteryRefreshInFlightRef.current) {
          batteryRefreshInFlightRef.current = false;
          if (batteryRefreshTimerRef.current) {
            clearTimeout(batteryRefreshTimerRef.current);
            batteryRefreshTimerRef.current = null;
          }
          setBatteryRefreshing(false);
        }
      },
    });
    batteryWsRef.current = ws;

    return () => {
      alive = false;
      ctrl.abort();
      if (batteryWsRef.current === ws) {
        batteryWsRef.current = null;
      }
      ws.close();
      if (batteryRefreshTimerRef.current) {
        clearTimeout(batteryRefreshTimerRef.current);
        batteryRefreshTimerRef.current = null;
      }
      if (batteryRefreshInFlightRef.current) {
        batteryRefreshInFlightRef.current = false;
        setBatteryRefreshing(false);
      }
    };
  }, [connected, serverUrl]);

  const onRefreshBattery = useCallback(async () => {
    if (batteryRefreshInFlightRef.current) return;
    batteryRefreshInFlightRef.current = true;
    setBatteryRefreshing(true);
    const ws = batteryWsRef.current;
    if (ws && ws.getState() === 'open' && ws.sendRefresh()) {
      if (batteryRefreshTimerRef.current) {
        clearTimeout(batteryRefreshTimerRef.current);
      }
      batteryRefreshTimerRef.current = setTimeout(async () => {
        batteryRefreshTimerRef.current = null;
        if (!batteryRefreshInFlightRef.current) return;
        try {
          const snap = await refreshBattery();
          if (snap && batteryMountedRef.current) setBattery(snap);
        } finally {
          batteryRefreshInFlightRef.current = false;
          if (batteryMountedRef.current) setBatteryRefreshing(false);
        }
      }, 3000);
      return;
    }
    try {
      const snap = await refreshBattery();
      if (snap && batteryMountedRef.current) setBattery(snap);
    } finally {
      batteryRefreshInFlightRef.current = false;
      if (batteryMountedRef.current) setBatteryRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (settingsLoaded && !navigated.current && settings.startPage && settings.startPage !== 'home') {
      setPageKey(settings.startPage);
    }
  }, [settingsLoaded, settings.startPage]);

  const onAction = useCallback(
    (item, opts) => {
      const go = async () => {
        if (Platform.OS === 'android' && hapticsRef.current && !(opts && opts.skipVibrate)) Vibration.vibrate(8);
        if (item.id === 'clipboard_sync') {
          setClipboardOpen(true);
          return;
        }
        if (item.id === 'macro_studio') {
          setMacroOpen(true);
          return;
        }
        if (item.action === 'run_macro' || item.id === 'run_macro') {
          const macroStatus = getCachedMacroStatus();
          if (macroStatus && macroStatus.running && macroStatus.activeMacroId === item.macroId) {
            const stopRes = await stopMacro();
            if (!stopRes || !stopRes.ok) {
              showToast((stopRes && stopRes.message) || 'Makro durdurulamadı');
            }
            return;
          }
          const found = macrosRef.current.find((m) => m.id === item.macroId);
          let res = await runMacro({ macroId: item.macroId });
          if ((!res || !res.ok) && found) {
            res = await runMacro({ graph: found });
          }
          if (!res || !res.ok) {
            showToast((res && res.message) || 'Makro çalıştırılamadı');
          }
          return;
        }
        if (item.action === 'open_target' || item.id === 'open_target') {
          const res = await sendCommand('open_target', { target: item.target });
          if (res.status === 'unknown') showToast('Bu komut sunucuda yok — sunucuyu güncelleyin');
          else if (res.message) showToast(res.message);
          return;
        }
        setRecents((rList) => [item.id, ...rList.filter((x) => x !== item.id)].slice(0, 12));
        const curMedia = mediaRef.current;
        const activeMediaSource = String((curMedia && (curMedia.source || curMedia.app)) || '').toLowerCase();
        const isActiveSpotify =
          Boolean(curMedia) &&
          curMedia.title !== 'Medya Bekleniyor...' &&
          curMedia.title !== 'Medya Çalmıyor' &&
          activeMediaSource === 'spotify' &&
          !(curMedia.youtube && curMedia.youtube.videoId);
        if ((item.id === 'next' || item.id === 'prev') && isActiveSpotify && spotifyPlaybackContext.current) {
          try {
            const { data } = await fetchJson('/spotify/skip', {
              method: 'POST',
              body: { direction: item.id === 'next' ? 'next' : 'previous' },
              timeout: 4000,
            });
            if (!data || data.status !== 'success') showToast(data?.error || data?.message || 'Şarkı değiştirilemedi');
          } catch (e) {
            showToast('Bağlantı yok');
          }
          return;
        }
        const res = await sendCommand(item.id);
        if (res.status === 'unknown') showToast('Bu komut sunucuda yok — sunucuyu güncelleyin');
        else if (res.message) showToast(res.message);
      };
      if (item.confirm) {
        Alert.alert(item.label, 'Bu işlemi onaylıyor musunuz?', [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Evet', style: 'destructive', onPress: go },
        ]);
      } else {
        go();
      }
    },
    [showToast]
  );

  const togglePlay = useCallback(() => {
    sendCommand('play_pause');
    playHoldUntil.current = Date.now() + 1500;
    setMedia((m) => ({ ...m, isPlaying: !m.isPlaying, fetchedAt: Date.now() }));
  }, []);

  const seekTo = useCallback((t) => {
    fetchJson(`/seek?pos=${t.toFixed(1)}`, { timeout: 2500 }).catch(() => {});
  }, []);

  const handleSpotifyVolumeChange = useCallback((vol) => {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(vol) || 0)));
    spotifyVolHoldUntil.current = Date.now() + 1200;
    setMedia((m) => (m.spotifyVolume === clamped ? m : { ...m, spotifyVolume: clamped }));
  }, []);

  const toggleSpotifyShuffle = useCallback(async () => {
    const cur = mediaRef.current;
    if (!cur || !cur.spotifyPlaybackControlsAvailable) return;
    const auxGlassHaptic = Boolean(C.isLiquidGlass && !(shape && (shape.pixel || shape.skin)));
    if (hapticsRef.current && !auxGlassHaptic) {
      Haptics.selectionAsync().catch(() => {});
      if (Platform.OS === 'android') Vibration.vibrate(8);
    }
    const prevShuffle = Boolean(cur.shuffleState);
    const nextShuffle = !prevShuffle;
    shuffleHoldUntil.current = Date.now() + 1500;
    setMedia((m) => ({ ...m, shuffleState: nextShuffle }));
    try {
      const { ok, data } = await fetchJson('/spotify/shuffle', {
        method: 'POST',
        body: { state: nextShuffle },
        timeout: 4000,
      });
      if (!ok || !data || data.ok === false) {
        shuffleHoldUntil.current = 0;
        setMedia((m) => ({ ...m, shuffleState: prevShuffle }));
        showToast(data?.error || data?.message || 'Karıştırma değiştirilemedi');
        return;
      }
      if (typeof data.shuffleState === 'boolean') {
        setMedia((m) => ({ ...m, shuffleState: data.shuffleState }));
      }
    } catch (_e) {
      shuffleHoldUntil.current = 0;
      setMedia((m) => ({ ...m, shuffleState: prevShuffle }));
      showToast('Bağlantı yok');
    }
  }, [showToast, C.isLiquidGlass, shape]);

  const cycleSpotifyRepeat = useCallback(async () => {
    const cur = mediaRef.current;
    if (!cur || !cur.spotifyPlaybackControlsAvailable) return;
    const auxGlassHaptic = Boolean(C.isLiquidGlass && !(shape && (shape.pixel || shape.skin)));
    if (hapticsRef.current && !auxGlassHaptic) {
      Haptics.selectionAsync().catch(() => {});
      if (Platform.OS === 'android') Vibration.vibrate(8);
    }
    const prevRepeat = cur.repeatState === 'track' || cur.repeatState === 'context' ? cur.repeatState : 'off';
    const nextRepeat = prevRepeat === 'off' ? 'track' : prevRepeat === 'track' ? 'context' : 'off';
    repeatHoldUntil.current = Date.now() + 1500;
    setMedia((m) => ({ ...m, repeatState: nextRepeat }));
    try {
      const { ok, data } = await fetchJson('/spotify/repeat', {
        method: 'POST',
        body: { state: nextRepeat },
        timeout: 4000,
      });
      if (!ok || !data || data.ok === false) {
        repeatHoldUntil.current = 0;
        setMedia((m) => ({ ...m, repeatState: prevRepeat }));
        showToast(data?.error || data?.message || 'Tekrar modu değiştirilemedi');
        return;
      }
      if (data.repeatState === 'off' || data.repeatState === 'track' || data.repeatState === 'context') {
        setMedia((m) => ({ ...m, repeatState: data.repeatState }));
      }
    } catch (_e) {
      repeatHoldUntil.current = 0;
      setMedia((m) => ({ ...m, repeatState: prevRepeat }));
      showToast('Bağlantı yok');
    }
  }, [showToast, C.isLiquidGlass, shape]);

  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [listData, setListData] = useState({ contextName: '', contextUri: null, currentUri: null, tracks: [], error: '' });
  const [listOpen, setListOpen] = useState(false);
  const [listLoading, setListLoading] = useState(false);

  const fetchSpotifyList = useCallback(async () => {
    setListLoading(true);
    try {
      const { data: d } = await fetchJson('/spotify/playlist', { timeout: 7000 });
      if (d && d.status === 'ok') {
        const contextUri = d.contextUri || null;
        setListData({
          contextName: d.contextName || 'Liste',
          contextUri,
          currentUri: d.currentUri || null,
          tracks: !spotifyPlaylistId(contextUri) && Array.isArray(d.tracks)
            ? d.tracks.map((track, index) => ({
                ...track,
                contextUri,
                contextPosition: Number.isInteger(track.contextPosition) ? track.contextPosition : index,
              }))
            : [],
          error: '',
        });
        return d;
      }
      setListData((prev) => ({ ...prev, error: (d && d.message) || 'Liste alınamadı' }));
      return null;
    } catch (e) {
      setListData((prev) => ({ ...prev, error: 'Bağlantı yok' }));
      return null;
    } finally {
      setListLoading(false);
    }
  }, []);

  const fetchSpotifyPlaylistTracks = useCallback(async (playlist) => {
    if (!playlist || !playlist.id) return;
    setListLoading(true);
    try {
      const { data: d } = await fetchJson(`/spotify/playlist/${encodeURIComponent(playlist.id)}/tracks`, { timeout: 9000 });
      if (d && d.forbidden) {
        setListData((prev) => ({
          ...prev,
          contextName: d.contextName || playlist.name || prev.contextName,
          contextUri: d.contextUri || playlist.uri || prev.contextUri,
          currentUri: d.currentUri || null,
          tracks: [],
          error: d.message || 'Spotify bu listenin öğelerini API üzerinden göstermiyor.',
        }));
      } else if (d && d.status === 'ok') {
        setListData((prev) => {
          const contextUri = d.contextUri || playlist.uri || prev.contextUri;
          const tracks = Array.isArray(d.tracks)
            ? d.tracks.map((track, index) => ({
                ...track,
                contextUri,
                contextPosition: Number.isInteger(track.contextPosition) ? track.contextPosition : index,
              }))
            : prev.tracks;
          return {
            ...prev,
            contextName: d.contextName || playlist.name || prev.contextName,
            contextUri,
            currentUri: d.currentUri || null,
            tracks,
            error: '',
          };
        });
      } else {
        setListData((prev) => ({ ...prev, error: (d && d.message) || 'Liste alınamadı' }));
      }
    } catch (e) {
      setListData((prev) => ({ ...prev, error: 'Bağlantı yok' }));
    } finally {
      setListLoading(false);
    }
  }, []);

  const refreshSpotifyList = useCallback(async () => {
    const activeList = await fetchSpotifyList();
    if (!activeList) return;
    const id = spotifyPlaylistId(activeList && activeList.contextUri);
    if (!id) {
      setSelectedPlaylist(null);
      return;
    }
    const playlist = {
      id,
      uri: activeList.contextUri,
      name: activeList.contextName || 'Liste',
    };
    setSelectedPlaylist(playlist);
    await fetchSpotifyPlaylistTracks(playlist);
  }, [fetchSpotifyList, fetchSpotifyPlaylistTracks]);

  const openSpotifyList = useCallback(() => {
    setListOpen(true);
    refreshSpotifyList();
  }, [refreshSpotifyList]);

  const playSpotifyTrack = useCallback(
    async (track, trackIndex = 0) => {
      if (!track || !track.uri) return;
      try {
        const listUris = Array.isArray(listData && listData.tracks)
          ? listData.tracks.map((x) => x && x.uri).filter(Boolean)
          : [];
        const contextUri =
          track.contextUri || (selectedPlaylist && selectedPlaylist.uri) || (listData && listData.contextUri) || null;
        const offsetIndex = Number.isInteger(track.contextPosition) ? track.contextPosition : trackIndex;
        const { data: d } = await fetchJson('/spotify/play', {
          method: 'POST',
          body: { uri: track.uri, contextUri, uris: listUris, offsetIndex },
          timeout: 6000,
        });
        if (d && d.status === 'success') {
          spotifyPlaybackContext.current = contextUri || (listUris.length > 1 ? 'queue' : null);
          const playlistId = spotifyPlaylistId(contextUri);
          if (playlistId) {
            setSelectedPlaylist((current) =>
              current && current.uri === contextUri
                ? current
                : { id: playlistId, uri: contextUri, name: listData.contextName || 'Liste' }
            );
          }
          playHoldUntil.current = Date.now() + 1500;
          setListData((prev) => ({
            ...prev,
            currentUri: track.uri,
            contextUri: prev.contextUri || contextUri,
          }));
          setMedia((m) => ({
            ...m,
            title: track.title || m.title,
            artist: track.artist || m.artist,
            artwork: track.artwork || m.artwork,
            source: 'Spotify',
            position: 0,
            duration: track.duration || m.duration,
            isPlaying: true,
            fetchedAt: Date.now(),
          }));
        } else {
          showToast((d && d.message) || 'Şarkı başlatılamadı');
        }
      } catch (e) {
        showToast('Bağlantı yok');
      }
    },
    [listData, selectedPlaylist, showToast]
  );

  const hasTrack = media.title !== 'Medya Bekleniyor...' && media.title !== 'Medya Çalmıyor';
  const isSpotifyPlaying = hasTrack && String(media.source || '').toLowerCase() === 'spotify';

  const [lyrics, setLyrics] = useState(null);
  const [npSizes, setNpSizes] = useState({ p: 0, l: 0 });
  const npKeyRef = useRef('p');
  npKeyRef.current = portrait ? 'p' : 'l';
  const npH = npSizes[npKeyRef.current];
  const setNpH = useCallback((value) => {
    const key = npKeyRef.current;
    setNpSizes((prev) => {
      const next = typeof value === 'function' ? value(prev[key]) : value;
      return next === prev[key] ? prev : { ...prev, [key]: next };
    });
  }, []);
  const [ytFullscreen, setYtFullscreen] = useState(false);

  const spotifyPlaybackContextValue = useMemo(
    () =>
      (selectedPlaylist && selectedPlaylist.uri) ||
      (listData && listData.contextUri) ||
      (listData && listData.tracks.length ? 'queue' : null),
    [selectedPlaylist, listData]
  );

  useEffect(() => {
    spotifyPlaybackContext.current = spotifyPlaybackContextValue;
  }, [spotifyPlaybackContextValue]);

  const ytVideoId = media.youtube && media.youtube.videoId ? media.youtube.videoId : null;
  useEffect(() => {
    if (ytVideoId) setListOpen((prev) => (prev ? false : prev));
  }, [ytVideoId]);
  useEffect(() => {
    if (!ytVideoId) setYtFullscreen((prev) => (prev ? false : prev));
  }, [ytVideoId]);

  const lyrAnim = useRef(new Animated.Value(0)).current;
  const lyricKey = hasTrack ? `${media.title}|${media.artist}|${Math.round((media.duration || 0) / 5)}` : '';

  useEffect(() => {
    if (pageKey !== 'media' || !lyricKey) return undefined;
    if (lyrics && lyrics.key === lyricKey && (lyrics.status === 'ok' || lyrics.status === 'none')) return undefined;
    let alive = true;
    let retry;
    let ctrl = null;
    if (lyrics && lyrics.key === lyricKey && lyrics.status !== 'loading') {
      setLyrics({ key: lyricKey, status: 'loading', lines: [], wordSynced: false, provider: null });
    }

    const load = async (n) => {
      ctrl = new AbortController();
      try {
        const { ok, data: d } = await fetchJson(
          `/lyrics?title=${encodeURIComponent(media.title)}&artist=${encodeURIComponent(media.artist)}&duration=${Math.round(media.duration || 0)}`,
          { timeout: 8000, signal: ctrl.signal }
        );
        if (!alive) return;
        if ((!ok || !d || d.status === 'error') && n < 2) {
          retry = setTimeout(() => load(n + 1), 3000);
          return;
        }
        setLyrics({
          key: lyricKey,
          status: d ? d.status : 'error',
          lines: (d && d.lines) || [],
          wordSynced: Boolean(d && d.wordSynced),
          provider: (d && d.provider) || null,
        });
      } catch (e) {
        if (alive && (!e || e.name !== 'AbortError')) {
          setLyrics({ key: lyricKey, status: 'error', lines: [], wordSynced: false, provider: null });
        }
      }
    };
    load(0);
    return () => {
      alive = false;
      clearTimeout(retry);
      if (ctrl) ctrl.abort();
    };
  }, [lyricKey, pageKey, serverUrl]);

  const [lyricsFullscreenVisible, setLyricsFullscreenVisible] = useState(false);
  const [lyricsFullscreenOpenSeq, setLyricsFullscreenOpenSeq] = useState(0);
  const lyricsFullscreenOpenSeqRef = useRef(0);
  const lyricsFullscreenStartedSeqRef = useRef(-1);
  const lyricsFullscreenActive = useRef(false);
  const lyricsFullscreenAnim = useRef(new Animated.Value(0)).current;
  const lyricsFullscreenAnimation = useRef(null);
  const lyricsFullscreenTimer = useRef(null);

  const hasLyrics = Boolean(hasTrack && lyrics && lyrics.key === lyricKey && lyrics.status === 'ok' && lyrics.lines.length);
  const showInlineLyrics = Boolean(hasLyrics && !lyricsFullscreenVisible);
  useEffect(() => {
    Animated.timing(lyrAnim, {
      toValue: showInlineLyrics ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [showInlineLyrics, lyrAnim]);

  const [fsArtCentered, setFsArtCentered] = useState(false);
  const fsArtCenteredRef = useRef(false);
  const fsArtAnim = useRef(new Animated.Value(0)).current;
  const fsSlotAnim = useRef(new Animated.Value(0)).current;
  const fsLyricsAnim = useRef(new Animated.Value(1)).current;
  const fsLyricsCombinedOpacity = useMemo(
    () => Animated.multiply(lyricsFullscreenAnim, fsLyricsAnim),
    [lyricsFullscreenAnim, fsLyricsAnim]
  );
  const fsMatteScale = useMemo(
    () => lyricsFullscreenAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }),
    [lyricsFullscreenAnim]
  );
  const fsDockTranslateY = useMemo(
    () => lyricsFullscreenAnim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }),
    [lyricsFullscreenAnim]
  );
  const fsArtAnimation = useRef(null);
  const fsArtLoadingTimer = useRef(null);
  const [fsOverlaySize, setFsOverlaySize] = useState({ width: 0, height: 0 });

  const startLyricsFullscreenOpenAnim = useCallback((seqArg) => {
    if (!lyricsFullscreenActive.current) return;
    const seq = typeof seqArg === 'number' ? seqArg : lyricsFullscreenOpenSeqRef.current;
    if (seq <= 0 || lyricsFullscreenStartedSeqRef.current === seq) return;
    lyricsFullscreenStartedSeqRef.current = seq;
    if (lyricsFullscreenAnimation.current) {
      lyricsFullscreenAnimation.current.stop();
      lyricsFullscreenAnimation.current = null;
    }
    const anim = Animated.timing(lyricsFullscreenAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    lyricsFullscreenAnimation.current = anim;
    anim.start(({ finished }) => {
      if (lyricsFullscreenAnimation.current === anim) {
        lyricsFullscreenAnimation.current = null;
      }
      if (finished && lyricsFullscreenActive.current) {
        lyricsFullscreenAnim.setValue(1);
      }
    });
  }, [lyricsFullscreenAnim]);

  const openLyricsFullscreen = useCallback(() => {
    if (!hasLyrics || pageKey !== 'media') return;
    clearTimeout(lyricsFullscreenTimer.current);
    lyricsFullscreenTimer.current = null;
    clearTimeout(fsArtLoadingTimer.current);
    fsArtLoadingTimer.current = null;
    if (lyricsFullscreenAnimation.current) {
      lyricsFullscreenAnimation.current.stop();
      lyricsFullscreenAnimation.current = null;
    }
    if (fsArtAnimation.current) {
      fsArtAnimation.current.stop();
      fsArtAnimation.current = null;
    }
    fsArtCenteredRef.current = false;
    setFsArtCentered(false);
    fsArtAnim.setValue(0);
    fsSlotAnim.setValue(0);
    fsLyricsAnim.setValue(1);
    lyricsFullscreenActive.current = true;
    lyricsFullscreenAnim.setValue(0);
    const nextSeq = lyricsFullscreenOpenSeqRef.current + 1;
    lyricsFullscreenOpenSeqRef.current = nextSeq;
    setLyricsFullscreenVisible(true);
    setLyricsFullscreenOpenSeq(nextSeq);
  }, [hasLyrics, pageKey, lyricsFullscreenAnim, fsArtAnim, fsSlotAnim, fsLyricsAnim]);

  useEffect(() => {
    if (!lyricsFullscreenVisible || !lyricsFullscreenActive.current) return undefined;
    const seq = lyricsFullscreenOpenSeq;
    const rafId = requestAnimationFrame(() => {
      startLyricsFullscreenOpenAnim(seq);
    });
    return () => cancelAnimationFrame(rafId);
  }, [lyricsFullscreenVisible, lyricsFullscreenOpenSeq, startLyricsFullscreenOpenAnim]);

  const closeLyricsFullscreen = useCallback(() => {
    if (!lyricsFullscreenActive.current) return;
    lyricsFullscreenActive.current = false;
    clearTimeout(lyricsFullscreenTimer.current);
    lyricsFullscreenTimer.current = null;
    clearTimeout(fsArtLoadingTimer.current);
    fsArtLoadingTimer.current = null;
    if (lyricsFullscreenAnimation.current) lyricsFullscreenAnimation.current.stop();
    lyricsFullscreenAnimation.current = Animated.timing(lyricsFullscreenAnim, {
      toValue: 0,
      duration: 220,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    lyricsFullscreenAnimation.current.start();
    lyricsFullscreenTimer.current = setTimeout(() => {
      lyricsFullscreenTimer.current = null;
      if (!lyricsFullscreenActive.current) setLyricsFullscreenVisible(false);
    }, 220);
  }, [lyricsFullscreenAnim]);

  const isLyricsLoading = Boolean(hasTrack && (!lyrics || lyrics.key !== lyricKey || lyrics.status === 'loading'));
  const confirmedNoLyrics = Boolean(
    !hasTrack || (lyrics && lyrics.key === lyricKey && lyrics.status !== 'loading' && !hasLyrics)
  );

  const [lyricsLayoutActive, setLyricsLayoutActive] = useState(false);
  const lyricsLayoutActiveRef = useRef(false);
  const lyricsLayoutAnim = useRef(new Animated.Value(0)).current;
  const lyricsLayoutAnimRef = useRef(null);
  const lyricsGraceTimerRef = useRef(null);

  const clearLyricsGrace = useCallback(() => {
    if (lyricsGraceTimerRef.current) {
      clearTimeout(lyricsGraceTimerRef.current);
      lyricsGraceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearLyricsGrace();

    if (hasLyrics) {
      if (!lyricsLayoutActiveRef.current) {
        lyricsLayoutActiveRef.current = true;
        setLyricsLayoutActive(true);
      }
      return undefined;
    }

    if (!lyricsLayoutActiveRef.current) {
      return undefined;
    }

    if (confirmedNoLyrics) {
      lyricsLayoutActiveRef.current = false;
      setLyricsLayoutActive(false);
      return undefined;
    }

    if (isLyricsLoading) {
      lyricsGraceTimerRef.current = setTimeout(() => {
        lyricsGraceTimerRef.current = null;
        if (lyricsLayoutActiveRef.current) {
          lyricsLayoutActiveRef.current = false;
          setLyricsLayoutActive(false);
        }
      }, 1500);
    }

    return clearLyricsGrace;
  }, [lyricKey, hasLyrics, confirmedNoLyrics, isLyricsLoading, clearLyricsGrace]);

  useEffect(() => {
    if (lyricsLayoutAnimRef.current) {
      lyricsLayoutAnimRef.current.stop();
      lyricsLayoutAnimRef.current = null;
    }
    const anim = Animated.timing(lyricsLayoutAnim, {
      toValue: lyricsLayoutActive ? 1 : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    lyricsLayoutAnimRef.current = anim;
    anim.start(({ finished }) => {
      if (finished && lyricsLayoutAnimRef.current === anim) {
        lyricsLayoutAnimRef.current = null;
      }
    });
    return () => {
      anim.stop();
    };
  }, [lyricsLayoutActive, lyricsLayoutAnim]);

  useEffect(
    () => () => {
      clearLyricsGrace();
      if (lyricsLayoutAnimRef.current) lyricsLayoutAnimRef.current.stop();
    },
    [clearLyricsGrace]
  );

  useEffect(() => {
    clearTimeout(fsArtLoadingTimer.current);
    fsArtLoadingTimer.current = null;

    if (!lyricsFullscreenVisible) {
      if (fsArtCenteredRef.current) {
        fsArtCenteredRef.current = false;
        setFsArtCentered(false);
      }
      fsArtAnim.setValue(0);
      fsSlotAnim.setValue(0);
      fsLyricsAnim.setValue(1);
      return undefined;
    }

    if (!lyricsFullscreenActive.current) return undefined;

    if (hasLyrics) {
      if (fsArtCenteredRef.current) {
        fsArtCenteredRef.current = false;
        setFsArtCentered(false);
      }
      return undefined;
    }

    if (confirmedNoLyrics) {
      if (!fsArtCenteredRef.current) {
        fsArtCenteredRef.current = true;
        setFsArtCentered(true);
      }
      return undefined;
    }

    if (isLyricsLoading && !fsArtCenteredRef.current) {
      fsArtLoadingTimer.current = setTimeout(() => {
        fsArtLoadingTimer.current = null;
        if (lyricsFullscreenActive.current && !fsArtCenteredRef.current) {
          fsArtCenteredRef.current = true;
          setFsArtCentered(true);
        }
      }, 420);
    }

    return () => {
      clearTimeout(fsArtLoadingTimer.current);
      fsArtLoadingTimer.current = null;
    };
  }, [lyricsFullscreenVisible, hasLyrics, confirmedNoLyrics, isLyricsLoading, fsArtAnim, fsSlotAnim, fsLyricsAnim]);

  useEffect(() => {
    if (!lyricsFullscreenVisible) return undefined;
    if (fsArtAnimation.current) fsArtAnimation.current.stop();
    const toCenter = fsArtCentered ? 1 : 0;
    const curve = Easing.bezier(0.22, 1, 0.36, 1);
    const anim = Animated.parallel([
      Animated.timing(fsArtAnim, {
        toValue: toCenter,
        duration: 460,
        easing: curve,
        useNativeDriver: true,
      }),
      Animated.timing(fsSlotAnim, {
        toValue: toCenter,
        duration: 460,
        easing: curve,
        useNativeDriver: false,
      }),
    ]);
    fsArtAnimation.current = anim;
    anim.start();
    return () => anim.stop();
  }, [fsArtCentered, lyricsFullscreenVisible, fsArtAnim, fsSlotAnim]);

  useEffect(() => {
    if (!lyricsFullscreenVisible) return undefined;
    const showLyricsStage = hasLyrics && !fsArtCentered;
    const anim = Animated.timing(fsLyricsAnim, {
      toValue: showLyricsStage ? 1 : 0,
      duration: showLyricsStage ? 320 : 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [hasLyrics, fsArtCentered, lyricsFullscreenVisible, fsLyricsAnim]);

  useEffect(() => {
    if (!lyricsFullscreenVisible || Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (lyricsFullscreenActive.current) {
        closeLyricsFullscreen();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [lyricsFullscreenVisible, closeLyricsFullscreen]);

  useEffect(() => {
    if (pageKey !== 'media') closeLyricsFullscreen();
  }, [pageKey, closeLyricsFullscreen]);

  useEffect(
    () => () => {
      clearTimeout(lyricsFullscreenTimer.current);
      clearTimeout(fsArtLoadingTimer.current);
      if (lyricsFullscreenAnimation.current) lyricsFullscreenAnimation.current.stop();
      if (fsArtAnimation.current) fsArtAnimation.current.stop();
    },
    []
  );

  const isHome = pageKey === 'home';
  const isDeck = pageKey === 'deck' || pageKey === 'controls_hub';
  const isMouse = pageKey === 'mouse';
  const isStandByPage = isHome || isDeck || isMouse;
  const autoHideEnabled = settings.autoHideHomeChrome !== false;
  const [homeEditing, setHomeEditing] = useState(false);
  const [homeDragging, setHomeDragging] = useState(false);
  const homeDraggingRef = useRef(false);
  const homeTouchRef = useRef({ x: 0, y: 0, active: false, revealed: false });

  const handleHomeEditModeChange = useCallback((v) => setHomeEditing(Boolean(v)), []);
  const handleHomeDragChange = useCallback((v) => {
    const next = Boolean(v);
    homeDraggingRef.current = next;
    setHomeDragging(next);
  }, []);

  const homeChromePaused =
    !autoHideEnabled ||
    !isStandByPage ||
    homeEditing ||
    homeDragging ||
    deckEditing ||
    deckModalOpen ||
    menuOpen ||
    clipboardOpen ||
    macroOpen ||
    Boolean(editor) ||
    Boolean(deckSlotPicker) ||
    listOpen ||
    lyricsFullscreenVisible ||
    railDrag ||
    dimmed;

  const chromeAnim = useRef(new Animated.Value(1)).current;
  const chromeAnimRunRef = useRef(null);
  const [homeChromeHidden, setHomeChromeHidden] = useState(false);
  const homeChromeHiddenRef = useRef(false);
  const chromeTimerRef = useRef(null);
  const prevPortraitRef = useRef(portrait);
  const canAutoHideChromeRef = useRef(false);
  canAutoHideChromeRef.current = isStandByPage && autoHideEnabled && !homeChromePaused;

  const clearChromeTimer = useCallback(() => {
    if (chromeTimerRef.current) {
      clearTimeout(chromeTimerRef.current);
      chromeTimerRef.current = null;
    }
  }, []);

  const stopChromeAnim = useCallback(() => {
    if (chromeAnimRunRef.current) {
      chromeAnimRunRef.current.stop();
      chromeAnimRunRef.current = null;
    }
    chromeAnim.stopAnimation();
  }, [chromeAnim]);

  const forceChromeVisibleNow = useCallback(() => {
    clearChromeTimer();
    stopChromeAnim();
    if (homeChromeHiddenRef.current) {
      homeChromeHiddenRef.current = false;
      setHomeChromeHidden(false);
    }
    chromeAnim.setValue(1);
  }, [clearChromeTimer, stopChromeAnim, chromeAnim]);

  const animateHomeChrome = useCallback(
    (toVisible) => {
      stopChromeAnim();
      const nextHidden = !toVisible;
      if (homeChromeHiddenRef.current !== nextHidden) {
        homeChromeHiddenRef.current = nextHidden;
        setHomeChromeHidden(nextHidden);
      }
      const anim = Animated.timing(chromeAnim, {
        toValue: toVisible ? 1 : 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      chromeAnimRunRef.current = anim;
      anim.start(({ finished }) => {
        if (finished && chromeAnimRunRef.current === anim) {
          chromeAnimRunRef.current = null;
        }
      });
    },
    [chromeAnim, stopChromeAnim]
  );

  const scheduleHideHomeChrome = useCallback(
    (delayMs) => {
      clearChromeTimer();
      chromeTimerRef.current = setTimeout(() => {
        chromeTimerRef.current = null;
        if (!canAutoHideChromeRef.current) return;
        animateHomeChrome(false);
      }, delayMs);
    },
    [clearChromeTimer, animateHomeChrome]
  );

  const revealHomeChrome = useCallback(() => {
    if (!isStandByPage || !autoHideEnabled) return;
    if (homeChromeHiddenRef.current) {
      animateHomeChrome(true);
    }
    if (homeChromePaused) {
      clearChromeTimer();
      return;
    }
    scheduleHideHomeChrome(3000);
  }, [isStandByPage, autoHideEnabled, homeChromePaused, animateHomeChrome, clearChromeTimer, scheduleHideHomeChrome]);

  const toggleDeckChrome = useCallback(() => {
    if ((!isDeck && !isMouse) || !autoHideEnabled) return;
    if (homeChromeHiddenRef.current) {
      animateHomeChrome(true);
      if (homeChromePaused) {
        clearChromeTimer();
      } else {
        scheduleHideHomeChrome(3000);
      }
    } else {
      clearChromeTimer();
      animateHomeChrome(false);
    }
  }, [isDeck, isMouse, autoHideEnabled, homeChromePaused, animateHomeChrome, clearChromeTimer, scheduleHideHomeChrome]);

  const keepHomeChromeAlive = useCallback(() => {
    if (!isStandByPage || !autoHideEnabled || homeChromeHiddenRef.current) return;
    if (homeChromePaused) {
      clearChromeTimer();
      return;
    }
    scheduleHideHomeChrome(3000);
  }, [isStandByPage, autoHideEnabled, homeChromePaused, clearChromeTimer, scheduleHideHomeChrome]);

  const onHomeTouchStart = useCallback((e) => {
    const t = e.nativeEvent;
    homeTouchRef.current = {
      x: t.pageX,
      y: t.pageY,
      active: true,
      revealed: false,
    };
  }, []);

  const onHomeTouchMove = useCallback(
    (e) => {
      const cur = homeTouchRef.current;
      if (!cur.active || cur.revealed || homeDraggingRef.current) return;
      const t = e.nativeEvent;
      const dx = t.pageX - cur.x;
      const dy = t.pageY - cur.y;
      if (Math.hypot(dx, dy) >= 22) {
        cur.revealed = true;
        revealHomeChrome();
      }
    },
    [revealHomeChrome]
  );

  const onHomeTouchEnd = useCallback(() => {
    homeTouchRef.current.active = false;
  }, []);

  useLayoutEffect(() => {
    const portraitChanged = prevPortraitRef.current !== portrait;
    prevPortraitRef.current = portrait;
    clearChromeTimer();
    if (!isStandByPage || !autoHideEnabled || homeChromePaused) {
      if (portraitChanged || !isStandByPage) {
        forceChromeVisibleNow();
      } else {
        animateHomeChrome(true);
      }
      return clearChromeTimer;
    }
    if (portraitChanged) {
      forceChromeVisibleNow();
      scheduleHideHomeChrome(3000);
      return clearChromeTimer;
    }
    scheduleHideHomeChrome(1000);
    return clearChromeTimer;
  }, [
    pageKey,
    portrait,
    isStandByPage,
    autoHideEnabled,
    homeChromePaused,
    forceChromeVisibleNow,
    animateHomeChrome,
    clearChromeTimer,
    scheduleHideHomeChrome,
  ]);

  useEffect(
    () => () => {
      clearChromeTimer();
      stopChromeAnim();
    },
    [clearChromeTimer, stopChromeAnim]
  );

  navCleanupRef.current = (nextKey) => {
    closeLyricsFullscreen();
    setListOpen((prev) => (prev ? false : prev));
    setYtFullscreen((prev) => (prev ? false : prev));
    setClipboardOpen((prev) => (prev ? false : prev));
    setMacroOpen((prev) => (prev ? false : prev));
    setDeckSlotPicker((prev) => (prev ? null : prev));
    setEditor((prev) => (prev ? null : prev));
    setMenuOpen((prev) => (prev ? false : prev));

    if (nextKey !== 'deck' && nextKey !== 'controls_hub') {
      setDeckEditing((prev) => (prev ? false : prev));
      setDeckModalOpen((prev) => (prev ? false : prev));
    }
    if (nextKey !== 'home') {
      setHomeEditing((prev) => (prev ? false : prev));
      if (homeDraggingRef.current) {
        homeDraggingRef.current = false;
        setHomeDragging(false);
      }
    }
    if (nextKey !== 'home' && nextKey !== 'deck' && nextKey !== 'controls_hub' && nextKey !== 'mouse') {
      forceChromeVisibleNow();
    } else if (nextKey !== pageKeyRef.current) {
      forceChromeVisibleNow();
    }
    if (dimmed) {
      clearTimeout(dimTimerRef.current);
      setDimmed(false);
    }
  };

  const overlayHomeChrome = isStandByPage && autoHideEnabled;
  const chromePE = overlayHomeChrome && homeChromeHidden ? 'none' : 'auto';
  const chromeOpacity = chromeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const chromeScale = chromeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1],
    extrapolate: 'clamp',
  });
  const hasRootBitmap = Boolean(shape && (shape.pixel || shape.skin));
  const rootGlassOn = Boolean(C.isLiquidGlass && !hasRootBitmap);
  const chromeTopOffset = -(96 + rootSafeEdges.top);
  const chromeBottomOffset = 170 + rootSafeEdges.bottom;
  const chromeLeftOffset = -((settings.ui.railLabels !== false ? 202 : 76) + 40 + rootSafeEdges.left);
  const chromeRightOffset = 160 + rootSafeEdges.right;
  const chromeTopStyle = rootGlassOn
    ? {
        transform: [{ translateY: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [chromeTopOffset, 0] }) }],
      }
    : {
        opacity: chromeOpacity,
        transform: [{ translateY: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] }) }],
      };
  const chromeBottomStyle = rootGlassOn
    ? {
        transform: [{ translateY: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [chromeBottomOffset, 0] }) }],
      }
    : {
        opacity: chromeOpacity,
        transform: [{ translateY: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }],
      };
  const chromeLeftStyle = rootGlassOn
    ? {
        transform: [{ translateX: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [chromeLeftOffset, 0] }) }],
      }
    : {
        opacity: chromeOpacity,
        transform: [{ translateX: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [-120, 0] }) }],
      };
  const chromeRightStyle = rootGlassOn
    ? {
        transform: [{ translateX: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [chromeRightOffset, 0] }) }],
      }
    : {
        opacity: chromeOpacity,
        transform: [{ translateX: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) }],
      };
  const chromeVisible = !overlayHomeChrome || !homeChromeHidden;
  const chromeFloatStyle = {
    opacity: chromeOpacity,
    transform: [{ scale: chromeScale }],
  };

  useEffect(() => {
    if (timer.mode === 'stopwatch' || timer.startedAt === null) return undefined;
    const elapsed = timer.base + Math.max(0, (Date.now() - timer.startedAt) / 1000);
    const remainMs = Math.max(0, (timer.target - elapsed) * 1000);
    const id = setTimeout(() => {
      if (hapticsRef.current) Vibration.vibrate([0, 450, 220, 450]);
      setTimer((t) => ({ ...t, base: t.target, startedAt: null }));
      showToast('Süre doldu');
    }, remainMs);
    return () => clearTimeout(id);
  }, [timer.mode, timer.target, timer.base, timer.startedAt, showToast]);

  const setMode = useCallback((mode, minutes) => setTimer({ mode, target: minutes * 60, base: 0, startedAt: null }), []);
  const toggleTimer = useCallback(
    () =>
      setTimer((t) => {
        if (t.startedAt) return { ...t, base: t.base + (Date.now() - t.startedAt) / 1000, startedAt: null };
        const done = t.mode !== 'stopwatch' && t.base >= t.target;
        return { ...t, base: done ? 0 : t.base, startedAt: Date.now() };
      }),
    []
  );
  const resetTimer = useCallback(() => setTimer((t) => ({ ...t, base: 0, startedAt: null })), []);

  const timerInfo = useMemo(
    () => ({
      mode: timer.mode,
      target: timer.target,
      base: timer.base,
      startedAt: timer.startedAt,
      running: timer.startedAt !== null,
      label: timer.mode === 'stopwatch' ? 'Kronometre' : `${Math.round(timer.target / 60)} dk geri sayım`,
      toggle: toggleTimer,
      reset: resetTimer,
    }),
    [timer, toggleTimer, resetTimer]
  );

  const baseRest = useMemo(
    () => [
      ...PAGES.map((p) => (p.items ? { ...p, items: resolveItems(p, settings.pageItems && settings.pageItems[p.key]) } : p)),
      ...customTabs.map((t) => ({
        key: t.id,
        title: t.title || 'Sekme',
        icon: t.icon || 'star-outline',
        custom: true,
        tab: t,
        items: (t.items || [])
          .map((entry) => {
            if (entry && typeof entry === 'object' && entry.action === 'open_target') return entry;
            if (entry && typeof entry === 'object' && entry.action === 'run_macro') {
              const found = macros.find((m) => m.id === entry.macroId);
              return {
                ...entry,
                label: entry.label || (found && found.name) || 'Makro',
                icon: entry.icon || (found && found.icon) || 'git-network-outline',
                color: entry.color || (found && found.color) || undefined,
              };
            }
            return ALL_ITEMS[entry];
          })
          .filter(Boolean),
      })),
      { key: 'prefs', title: 'Ayarlar', icon: 'settings-outline' },
    ],
    [customTabs, settings.pageItems, macros]
  );

  const allPages = useMemo(() => [{ key: 'home', title: 'Ana Sayfa', icon: 'home' }, ...baseRest], [baseRest]);
  const page = allPages.find((p) => p.key === pageKey) || allPages[0];
  const railPages = useMemo(() => {
    const left = {};
    baseRest.forEach((p) => { left[p.key] = p; });
    const out = [];
    (settings.railOrder || []).forEach((k) => {
      if (left[k]) {
        out.push(left[k]);
        delete left[k];
      }
    });
    baseRest.forEach((p) => {
      if (left[p.key]) out.push(p);
    });
    const hid = settings.railHidden || [];
    return out.filter((p) => p.custom || p.key === 'prefs' || !hid.includes(p.key));
  }, [baseRest, settings.railOrder, settings.railHidden]);

  const controlCategories = useMemo(
    () => railPages.filter((p) => !['media', 'search', 'prefs'].includes(p.key)),
    [railPages]
  );

  useEffect(() => {
    if (pageKey === 'controls_hub') {
      setPageKey(classicUi ? 'deck' : 'home');
      return;
    }
    if (pageKey === 'deck' || pageKey === 'mouse') return;
    if (pageKey !== 'home' && !railPages.some((p) => p.key === pageKey)) setPageKey('home');
  }, [railPages, pageKey, classicUi]);

  useEffect(() => {
    setMenuOpen(false);
  }, [settings.ui.layoutProfile]);

  const menuAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = settings.ui.layoutProfile || 'classic';
    menuAnim.setValue(0);
    if (LAZY_PROFILES.includes(l) && !menuOpen) return;
    Animated.spring(menuAnim, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }).start();
  }, [menuOpen, settings.ui.layoutProfile, menuAnim]);

  const [scrubIdx, setScrubIdx] = useState(null);
  const scrubY = useRef(new Animated.Value(0)).current;
  const scrubBadge = useRef(new Animated.Value(0)).current;
  const scrubRef = useRef({ h: 1, items: [], go: null, idx: null, y0: 0 });
  const scrubUpdate = (y) => {
    const sr = scrubRef.current;
    const n = sr.items.length || 1;
    const yy = Math.min(Math.max(y, 0), Math.max(1, sr.h - 1));
    const idx = Math.min(n - 1, Math.floor((yy / Math.max(1, sr.h)) * n));
    scrubY.setValue(yy - 22);
    if (idx !== sr.idx) {
      sr.idx = idx;
      setScrubIdx(idx);
      if (Platform.OS === 'android' && hapticsRef.current) Vibration.vibrate(5);
      scrubBadge.setValue(0.82);
      Animated.spring(scrubBadge, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }).start();
    }
  };
  const scrubPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        scrubRef.current.y0 = e.nativeEvent.locationY;
        scrubUpdate(scrubRef.current.y0);
      },
      onPanResponderMove: (_, g) => scrubUpdate(scrubRef.current.y0 + g.dy),
      onPanResponderRelease: () => {
        const sr = scrubRef.current;
        const target = sr.items[sr.idx];
        sr.idx = null;
        setScrubIdx(null);
        if (target && sr.go) sr.go(target.key);
      },
      onPanResponderTerminate: () => {
        scrubRef.current.idx = null;
        setScrubIdx(null);
      },
    })
  ).current;

  const [arcCorner, setArcCorner] = useState(() => (settings.ui && settings.ui.arcCorner) || 'br');
  const [arcHover, setArcHover] = useState(null);
  const arcXY = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const arcRef = useRef({});
  const arcDrag = useRef({ sx: 0, sy: 0, tx: 0, ty: 0, hold: false, moved: false, timer: null });
  const arcPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const d = arcDrag.current;
        const ar = arcRef.current;
        clearTimeout(d.timer);
        d.sx = ar.x;
        d.sy = ar.y;
        d.tx = ar.x;
        d.ty = ar.y;
        d.hold = false;
        d.moved = false;
        d.timer = setTimeout(() => {
          if (!d.moved) {
            d.hold = true;
            ar.open();
          }
        }, 280);
      },
      onPanResponderMove: (e, g) => {
        const d = arcDrag.current;
        const ar = arcRef.current;
        if (d.hold) {
          ar.pickAt(e.nativeEvent.locationX + d.sx, e.nativeEvent.locationY + d.sy);
          return;
        }
        if (!d.moved && Math.abs(g.dx) + Math.abs(g.dy) > 8) {
          d.moved = true;
          clearTimeout(d.timer);
          ar.close();
        }
        if (!d.moved) return;
        d.tx = Math.min(Math.max(d.sx + g.dx, 8), ar.W - 8 - 56);
        d.ty = Math.min(Math.max(d.sy + g.dy, 8), ar.H - 8 - 56);
        arcXY.setValue({ x: d.tx, y: d.ty });
      },
      onPanResponderRelease: (e) => {
        const d = arcDrag.current;
        const ar = arcRef.current;
        clearTimeout(d.timer);
        if (d.hold) {
          ar.commitPick(e.nativeEvent.locationX + d.sx, e.nativeEvent.locationY + d.sy);
        } else if (d.moved) {
          ar.snapCorner(d.tx + 28, d.ty + 28);
          ar.close();
        } else {
          ar.toggle();
        }
        d.hold = false;
        d.moved = false;
      },
      onPanResponderTerminate: () => {
        const d = arcDrag.current;
        clearTimeout(d.timer);
        d.hold = false;
        d.moved = false;
        arcRef.current.clearPick();
      },
    })
  ).current;

  useEffect(() => () => clearTimeout(arcDrag.current.timer), []);

  const stackRef = useRef(null);

  const setUi = useCallback((sub) => updateSettings((p) => ({ ...p, ui: { ...p.ui, ...sub } })), [updateSettings]);
  const onRailReorder = useCallback((keys) => updateSettings((p) => ({ ...p, railOrder: keys })), [updateSettings]);

  const applyPageItems = useCallback(
    (pg, ids) => {
      if (pg.custom) {
        saveTabs(
          customTabs.map((t) => {
            if (t.id !== pg.key) return t;
            const prevItems = Array.isArray(t.items) ? t.items : [];
            const nextItems = ids.map(
              (id) =>
                prevItems.find((entry) => (entry && typeof entry === 'object' ? entry.id === id : entry === id)) || id
            );
            return { ...t, items: nextItems };
          })
        );
      } else {
        updateSettings((p) => ({ ...p, pageItems: { ...p.pageItems, [pg.key]: ids } }));
      }
    },
    [customTabs, saveTabs, updateSettings]
  );

  const removeItem = useCallback(
    (pg, id) => {
      const ids = pg.items.map((i) => i.id);
      const index = ids.indexOf(id);
      if (index < 0) return;
      applyPageItems(pg, ids.filter((x) => x !== id));
      setUndo({ pageKey: pg.key, id, index, label: pg.items[index].label });
      clearTimeout(undoTimer.current);
      undoTimer.current = setTimeout(() => setUndo(null), 5000);
    },
    [applyPageItems]
  );

  const undoRemove = useCallback(() => {
    if (!undo) return;
    const pg = allPages.find((p) => p.key === undo.pageKey);
    clearTimeout(undoTimer.current);
    setUndo(null);
    if (!pg) return;
    const ids = pg.items.map((i) => i.id);
    if (!ids.includes(undo.id)) ids.splice(Math.min(undo.index, ids.length), 0, undo.id);
    applyPageItems(pg, ids);
  }, [undo, allPages, applyPageItems]);

  const gridEdit = useCallback(
    (pg) => ({
      onReorder: (ids) => applyPageItems(pg, ids),
      onRemove: (id) => removeItem(pg, id),
      onReset: pg.custom
        ? undefined
        : () =>
            updateSettings((p) => {
              const pi = { ...p.pageItems };
              delete pi[pg.key];
              return { ...p, pageItems: pi };
            }),
      resettable: !pg.custom && Boolean(settings.pageItems && Array.isArray(settings.pageItems[pg.key])),
    }),
    [applyPageItems, removeItem, updateSettings, settings.pageItems]
  );

  const onCmd = useCallback((id, label, extra) => onAction({ id, label, ...extra }), [onAction]);
  const onOrderChange = useCallback(
    (visibleOrder) =>
      updateSettings((p) => {
        const set = new Set(visibleOrder);
        let k = 0;
        const order = p.widgets.order.map((id) => (set.has(id) ? visibleOrder[k++] : id));
        return { ...p, widgets: { ...p.widgets, order } };
      }),
    [updateSettings]
  );

  const widgetsHidden = settings.widgets.hidden;
  const lp = settings.ui.layoutProfile || 'klasik';
  const overlayMenu = lp === 'focus';
  const popMenu = POP_PROFILES.includes(lp);
  const barMenu = lp === 'touchbar' || lp === 'top_bar';
  const dualMenu = lp === 'dual_rail';
  const scrubMenu = lp === 'edge_scrub';
  const railMode = !classicUi && !popMenu && !barMenu && !dualMenu && !scrubMenu;
  const leftSide = lp === 'left_rail';
  const anyOverlay = overlayMenu || popMenu;
  const railLabels = Boolean(settings.ui.railLabels) && !narrow;
  const railOpen = overlayMenu ? menuOpen : settings.ui.railOpen !== false;
  const closeRail = () => (overlayMenu ? setMenuOpen(false) : setUi({ railOpen: false }));
  const navTo = useCallback(
    (key) => {
      goPage(key);
      if (anyOverlay) setMenuOpen(false);
    },
    [goPage, anyOverlay]
  );
  const newTabNav = useCallback(() => {
    openNewTab();
    if (anyOverlay) setMenuOpen(false);
  }, [openNewTab, anyOverlay]);

  const deckPages = settings.deckPages || DEFAULT_SETTINGS.deckPages;
  const activeDeckPageId = settings.activeDeckPageId || (deckPages[0] && deckPages[0].id) || 'deck_general';

  const handleSelectDeckPage = useCallback(
    (deckPageId) => {
      if (!deckPageId) return;
      updateSettings((p) => (p.activeDeckPageId === deckPageId ? p : { ...p, activeDeckPageId: deckPageId }));
      goPage('deck');
    },
    [updateSettings, goPage]
  );

  const handleChangeDeckPages = useCallback(
    (nextPages) => {
      if (!Array.isArray(nextPages) || nextPages.length === 0) return;
      updateSettings((p) => {
        const activeValid = nextPages.some((pg) => pg.id === p.activeDeckPageId);
        return {
          ...p,
          deckPages: nextPages,
          activeDeckPageId: activeValid ? p.activeDeckPageId : nextPages[0].id,
        };
      });
    },
    [updateSettings]
  );

  const handleOpenDeckSlotPicker = useCallback((pageId, slotIndex, existingSlot) => {
    setDeckSlotPicker({ pageId, slotIndex, existingSlot: existingSlot || null });
  }, []);

  const handleSaveDeckSlot = useCallback(
    (slotObj) => {
      if (!deckSlotPicker || !slotObj) {
        setDeckSlotPicker(null);
        return;
      }
      const { pageId, slotIndex } = deckSlotPicker;
      updateSettings((p) => {
        const curPages = Array.isArray(p.deckPages) ? p.deckPages : DEFAULT_SETTINGS.deckPages;
        const nextPages = curPages.map((pg) =>
          pg.id === pageId
            ? { ...pg, slots: { ...(pg.slots || {}), [String(slotIndex)]: slotObj } }
            : pg
        );
        return { ...p, deckPages: nextPages };
      });
      setDeckSlotPicker(null);
    },
    [deckSlotPicker, updateSettings]
  );

  const handleRemoveDeckSlot = useCallback(() => {
    if (!deckSlotPicker) return;
    const { pageId, slotIndex } = deckSlotPicker;
    updateSettings((p) => {
      const curPages = Array.isArray(p.deckPages) ? p.deckPages : DEFAULT_SETTINGS.deckPages;
      const nextPages = curPages.map((pg) => {
        if (pg.id !== pageId) return pg;
        const nextSlots = { ...(pg.slots || {}) };
        delete nextSlots[String(slotIndex)];
        return { ...pg, slots: nextSlots };
      });
      return { ...p, deckPages: nextPages };
    });
    setDeckSlotPicker(null);
  }, [deckSlotPicker, updateSettings]);

  const handleExecuteDeckSlot = useCallback(
    (slot) => {
      if (!slot) return;
      if (slot.kind === 'page') {
        const exists = deckPages.some((pg) => pg.id === slot.refId);
        if (exists) {
          handleSelectDeckPage(slot.refId);
        } else {
          showToast('Hedef Deck sayfası bulunamadı');
        }
        return;
      }
      if (slot.kind === 'timer') {
        goPage('time');
        return;
      }
      if (slot.kind === 'macro') {
        onAction({ id: 'run_macro', action: 'run_macro', macroId: slot.refId, label: slot.label || 'Makro' });
        return;
      }
      if (slot.kind === 'shortcut') {
        onAction({ id: 'open_target', action: 'open_target', target: slot.refId, label: slot.label || 'Kısayol' });
        return;
      }
      if (slot.refId === 'play_pause') {
        if (Platform.OS === 'android' && hapticsRef.current) Vibration.vibrate(8);
        togglePlay();
        return;
      }
      const found = ALL_ITEMS[slot.refId];
      if (found) {
        onAction({ ...found, label: slot.label || found.label });
      } else if (slot.refId) {
        onAction({ id: slot.refId, label: slot.label || slot.refId });
      }
    },
    [deckPages, handleSelectDeckPage, showToast, goPage, onAction, togglePlay]
  );

  const deckSlotCats = useMemo(() => {
    const transport = [
      B('prev', 'Önceki', 'play-skip-back-outline'),
      B('play_pause', 'Oynat / Duraklat', 'play-outline'),
      B('next', 'Sonraki', 'play-skip-forward-outline'),
    ];
    return CATS.map((c) =>
      c.key === 'mediaplus' ? { ...c, items: [...transport, ...(c.items || [])] } : c
    );
  }, []);

  const deckShortcuts = useMemo(() => {
    const seen = new Set();
    const list = [];
    const pushShortcut = (entry) => {
      if (!entry || !entry.target) return;
      const target = String(entry.target).trim();
      if (!target || seen.has(target)) return;
      seen.add(target);
      list.push({
        label: entry.label || 'Kısayol',
        target,
        icon: entry.icon || 'open-outline',
        color: entry.color || null,
      });
    };
    if (settings.shortcut && settings.shortcut.type === 'open_target') {
      pushShortcut(settings.shortcut);
    }
    Object.values(settings.shortcutsMap || {}).forEach((sc) => {
      if (sc && sc.type === 'open_target') pushShortcut(sc);
    });
    customTabs.forEach((t) => {
      (t.items || []).forEach((entry) => {
        if (entry && typeof entry === 'object' && entry.action === 'open_target') {
          pushShortcut(entry);
        }
      });
    });
    return list;
  }, [settings.shortcut, settings.shortcutsMap, customTabs]);

  const handleClassicBottomSelect = useCallback(
    (tabKey) => {
      if (tabKey === 'deck' || tabKey === 'controls') {
        goPage('deck');
      } else {
        goPage(tabKey);
      }
    },
    [goPage]
  );

  const handleClassicBack = useCallback(() => goPage('deck'), [goPage]);
  const handleClassicSearch = useCallback(() => {
    goPage(pageKeyRef.current === 'search' ? 'deck' : 'search');
  }, [goPage]);
  const handleToggleClassicRailLabels = useCallback(() => {
    updateSettings((p) => ({ ...p, ui: { ...p.ui, railLabels: p.ui.railLabels === false } }));
  }, [updateSettings]);

  const railExtra =
    lp === 'focus'
      ? { position: 'absolute', right: 0, top: 8, bottom: 8, height: undefined, borderRadius: 22, borderWidth: 1, borderColor: C.line, zIndex: 60, elevation: 60 }
      : lp === 'left_rail'
        ? { borderLeftWidth: 0, borderRightWidth: Math.max(1, shape.bw), borderRightColor: C.line }
        : null;
  const barItemW = railLabels ? 78 : 58;
  const itemH = railLabels ? 66 : 54;
  const railW = railLabels ? RAIL_W : narrow ? 62 : 70;
  const navPages = useMemo(
    () => [{ key: 'home', title: 'Ana Sayfa', icon: pageKey === 'home' ? 'home' : 'home-outline' }, ...railPages],
    [pageKey, railPages]
  );
  const popList = useMemo(() => [...navPages, { key: '__new', title: 'Yeni', icon: 'add-circle-outline' }], [navPages]);
  const popGo = useCallback((k) => (k === '__new' ? newTabNav() : navTo(k)), [newTabNav, navTo]);
  const curPage = navPages.find((x) => x.key === pageKey) || navPages[0];
  const barStyle =
    lp === 'top_bar'
      ? { width: '100%', borderLeftWidth: 0, borderBottomWidth: Math.max(1, shape.bw), borderBottomColor: C.line }
      : { width: '100%', borderLeftWidth: 0, borderTopWidth: Math.max(1, shape.bw), borderTopColor: C.line };
  const barItemSt =
    lp === 'top_bar'
      ? { marginBottom: 0, marginRight: 6, height: 40, width: undefined, paddingHorizontal: 14, flexDirection: 'row', borderRadius: 20 }
      : { marginBottom: 0, marginRight: 6, height: itemH, width: barItemW };

  const fade = menuAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const fx = (ty, sc) => ({
    opacity: fade,
    transform: [
      { translateY: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [ty, 0] }) },
      { scale: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [sc, 1] }) },
    ],
  });
  const slideX = (from) => ({ opacity: fade, transform: [{ translateX: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  const slideY = (from) => ({ opacity: fade, transform: [{ translateY: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });

  const popCell = (p, w, h) => {
    const active = p.key === pageKey;
    return (
      <Pressable
        key={p.key}
        onPress={() => popGo(p.key)}
        style={{
          width: w,
          height: h,
          margin: 4,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: active ? ACCENT : C.card,
          borderWidth: 1,
          borderColor: active ? ACCENT : C.line,
        }}
      >
        <Ionicons name={p.icon} size={24} color={active ? C.onAccent : C.sub} />
        <Text style={{ color: active ? C.onAccent : C.text, fontSize: 11, fontWeight: '600', marginTop: 4, paddingHorizontal: 4 }} numberOfLines={1}>
          {p.title}
        </Text>
      </Pressable>
    );
  };

  const trigBase = {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 30,
  };
  const dualHalf = Math.ceil(popList.length / 2);
  const railFg = (active) => (!active ? C.sub : shape.indicator === 'fill' ? C.onAccent : ACCENT);
  const showIndicator = shape.indicator === 'side' || shape.indicator === 'bottom';
  const showMini = pageKey !== 'media' && hasTrack && !(pageKey === 'home' && !widgetsHidden.includes('media'));

  const renderDual = (list, side) => {
    const dualContent = (
      <Animated.View
        style={[
          s.rail,
          { width: 62, borderLeftWidth: 0, borderRightWidth: 0 },
          side === 'right' && { position: 'absolute', right: 0, top: 8, bottom: 8, height: undefined, zIndex: 30 },
          overlayHomeChrome && side === 'left' && { height: '100%' },
          slideX(side === 'right' ? 70 : -70),
        ]}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 6 }}>
          {list.map((p) => {
            const active = p.key === pageKey;
            return (
              <Pressable key={p.key} onPress={() => popGo(p.key)} style={[s.railItem, active && s.railItemActive, { marginBottom: 6, height: 52 }]}>
                <Ionicons name={p.icon} size={24} color={railFg(active)} />
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    );
    if (!overlayHomeChrome) return dualContent;
    return (
      <Animated.View
        pointerEvents={chromePE}
        onTouchStart={keepHomeChromeAlive}
        style={[
          { position: 'absolute', top: 0, bottom: 0, width: 62, zIndex: 45 },
          side === 'left' ? { left: 0 } : { right: 0 },
          side === 'left' ? chromeLeftStyle : chromeRightStyle,
        ]}
      >
        {dualContent}
      </Animated.View>
    );
  };

  const railBtn = { width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center', backgroundColor: C.subtle };

  const viewportMatchesOrient =
    contentW > 0 && contentH > 0 && !isStaleOrientationLayout(contentW, contentH, r.isLandscape);
  const MW =
    (classicUi
      ? viewportMatchesOrient && Math.abs(contentW - expectedSafeW) <= 4
        ? contentW
        : expectedSafeW
      : contentW || expectedSafeW) || r.width;
  const MH =
    (classicUi
      ? viewportMatchesOrient && Math.abs(contentH - expectedSafeH) <= 4
        ? contentH
        : expectedSafeH
      : contentH || expectedSafeH) || r.height;
  const TRIG = 56;
  const BUBBLE_SZ = 48;
  const miniShift = lp === 'corner_arc' && arcCorner.endsWith('b') && showMini ? 75 : 0;
  const cornersMap = {
    tl: [16 + TRIG / 2, 16 + TRIG / 2],
    tr: [MW - 16 - TRIG / 2, 16 + TRIG / 2],
    bl: [16 + TRIG / 2, MH - 16 - TRIG / 2 - miniShift],
    br: [MW - 16 - TRIG / 2, MH - 16 - TRIG / 2 - miniShift],
  };
  const [trigCx, trigCy] = cornersMap[arcCorner] || cornersMap.br;
  const sx = arcCorner.endsWith('l') ? 1 : -1;
  const sy = arcCorner.startsWith('t') ? 1 : -1;
  const rawArcItems = lp === 'corner_arc' ? arcLayout([{ items: popList }], { maxX: Math.max(80, MW - 120), maxY: Math.max(80, MH - 120) }) : [];
  const arcItems = rawArcItems.map((it) => {
    const dx = Math.abs(it.ox) * sx;
    const dy = Math.abs(it.oy) * sy;
    return { ...it, ox: dx, oy: dy, cx: trigCx + dx, cy: trigCy + dy };
  });
  const arcItemsRef = useRef(arcItems);
  arcItemsRef.current = arcItems;

  useEffect(() => {
    if (lp !== 'corner_arc') return;
    Animated.spring(arcXY, { toValue: { x: trigCx - TRIG / 2, y: trigCy - TRIG / 2 }, friction: 7, tension: 90, useNativeDriver: true }).start();
  }, [lp, trigCx, trigCy, arcXY]);

  const pickArcAt = (px, py) => {
    let best = null;
    let bestD = 80;
    for (const it of arcItemsRef.current) {
      const d = Math.hypot(px - it.cx, py - it.cy);
      if (d < bestD) {
        bestD = d;
        best = it.p.key;
      }
    }
    setArcHover((prev) => (prev === best ? prev : best));
    return best;
  };

  arcRef.current = {
    x: trigCx - TRIG / 2,
    y: trigCy - TRIG / 2,
    W: MW,
    H: MH,
    isOpen: menuOpen,
    open: () => setMenuOpen(true),
    close: () => {
      setArcHover(null);
      setMenuOpen(false);
    },
    toggle: () => {
      setArcHover(null);
      setMenuOpen((o) => !o);
    },
    pickAt: pickArcAt,
    commitPick: (px, py) => {
      const key = pickArcAt(px, py);
      setArcHover(null);
      setMenuOpen(false);
      if (key) popGo(key);
    },
    clearPick: () => setArcHover(null),
    snapCorner: (cx, cy) => {
      const next = `${cy < MH / 2 ? 't' : 'b'}${cx < MW / 2 ? 'l' : 'r'}`;
      setArcCorner(next);
      setUi({ arcCorner: next });
      const [ncx, ncy] = cornersMap[next];
      arcXY.setValue({ x: ncx - TRIG / 2, y: ncy - TRIG / 2 });
    },
  };

  scrubRef.current.items = popList;
  scrubRef.current.go = popGo;

  const bubblePos = settings.ui.bubble || { x: 0.9, y: 0.66 };
  const fbX = clamp(Math.round(bubblePos.x * MW), 34, Math.max(34, MW - 34));
  const fbY = clamp(Math.round(bubblePos.y * MH), 34, Math.max(34, MH - 34));
  const fbXY = useRef(new Animated.ValueXY({ x: fbX - TRIG / 2, y: fbY - TRIG / 2 })).current;
  const fbDrag = useRef({ sx: 0, sy: 0, tx: 0, ty: 0, moved: false });
  const fbMeta = useRef({ x: fbX - TRIG / 2, y: fbY - TRIG / 2, MW, MH, setUi, toggle: () => setMenuOpen((o) => !o), close: () => setMenuOpen(false) });
  fbMeta.current = { x: fbX - TRIG / 2, y: fbY - TRIG / 2, MW, MH, setUi, toggle: () => setMenuOpen((o) => !o), close: () => setMenuOpen(false) };

  useEffect(() => {
    if (lp !== 'free_bubble') return;
    fbXY.setValue({ x: fbX - TRIG / 2, y: fbY - TRIG / 2 });
  }, [lp, fbX, fbY, fbXY]);

  const fbPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const m = fbMeta.current;
        fbDrag.current = { sx: m.x, sy: m.y, tx: m.x, ty: m.y, moved: false };
      },
      onPanResponderMove: (_, g) => {
        const d = fbDrag.current;
        const m = fbMeta.current;
        if (!d.moved && Math.abs(g.dx) + Math.abs(g.dy) > 7) {
          d.moved = true;
          m.close();
        }
        if (!d.moved) return;
        d.tx = clamp(d.sx + g.dx, 8, Math.max(8, m.MW - 8 - TRIG));
        d.ty = clamp(d.sy + g.dy, 8, Math.max(8, m.MH - 8 - TRIG));
        fbXY.setValue({ x: d.tx, y: d.ty });
      },
      onPanResponderRelease: () => {
        const d = fbDrag.current;
        const m = fbMeta.current;
        if (d.moved) {
          const nx = clamp((d.tx + TRIG / 2) / Math.max(1, m.MW), 0.05, 0.95);
          const ny = clamp((d.ty + TRIG / 2) / Math.max(1, m.MH), 0.08, 0.92);
          m.setUi({ bubble: { x: nx, y: ny } });
        } else {
          m.toggle();
        }
        d.moved = false;
      },
      onPanResponderTerminate: () => {
        fbDrag.current.moved = false;
      },
    })
  ).current;

  const fbCols = MW < 380 ? 2 : 3;
  const fbCellW = MW < 380 ? 86 : 80;
  const fbPw = Math.min(MW - 24, fbCols * (fbCellW + 8) + 16);
  const fbPh = Math.min(Math.ceil(popList.length / fbCols) * 74 + 18, Math.max(180, MH - 28));
  const fbRight = fbX > MW / 2;
  const fbDown = fbY <= MH / 2;
  const fbHoriz = (fbRight ? fbX - 36 : MW - fbX - 36) >= fbPw + 8;
  const fbLeft = fbHoriz
    ? (fbRight ? fbX - 36 - fbPw : fbX + 36)
    : clamp(fbX - fbPw / 2, 10, Math.max(10, MW - fbPw - 10));
  const fbTop = fbHoriz
    ? clamp(fbDown ? fbY - 26 : fbY + 26 - fbPh, 10, Math.max(10, MH - fbPh - 10))
    : fbDown
      ? (fbY + 36 + fbPh <= MH - 10 ? fbY + 36 : Math.max(10, fbY - 36 - fbPh))
      : (fbY - 36 - fbPh >= 10 ? fbY - 36 - fbPh : Math.min(Math.max(10, MH - fbPh - 10), fbY + 36));

  const bubble = (it, idx) => {
    const q = it.p;
    const active = q.key === pageKey;
    const hovered = q.key === arcHover;
    const a0 = Math.min(0.45, idx * 0.022);
    const prog = menuAnim.interpolate({ inputRange: [a0, Math.min(1, a0 + 0.45)], outputRange: [0, 1], extrapolate: 'clamp' });
    return (
      <Animated.View
        key={q.key}
        style={{
          position: 'absolute',
          zIndex: hovered ? 64 : 60,
          width: BUBBLE_SZ,
          height: BUBBLE_SZ,
          left: trigCx + it.ox - BUBBLE_SZ / 2,
          top: trigCy + it.oy - BUBBLE_SZ / 2,
          opacity: prog.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [
            { translateX: prog.interpolate({ inputRange: [0, 1], outputRange: [-it.ox, 0] }) },
            { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [-it.oy, 0] }) },
            { scale: prog.interpolate({ inputRange: [0, 1], outputRange: [0.35, hovered ? 1.22 : 1] }) },
          ],
        }}
      >
        <Pressable
          onPress={() => popGo(q.key)}
          accessibilityLabel={q.title}
          style={{
            width: BUBBLE_SZ,
            height: BUBBLE_SZ,
            borderRadius: BUBBLE_SZ / 2,
            backgroundColor: hovered || active ? ACCENT : C.card,
            borderWidth: 1,
            borderColor: hovered || active ? ACCENT : C.line,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Ionicons name={q.icon} size={22} color={hovered || active ? C.onAccent : C.sub} />
        </Pressable>
      </Animated.View>
    );
  };

  const trigIcon = (
    <Animated.View pointerEvents="none" style={{ transform: [{ rotate: menuAnim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) }] }}>
      <Ionicons name={menuOpen ? 'close' : lp === 'corner_stack' ? 'layers' : lp === 'free_bubble' ? 'menu' : 'radio-button-on'} size={24} color={ACCENT} />
    </Animated.View>
  );
  const cornerTrigStyle = [trigBase, { left: trigCx - TRIG / 2, top: trigCy - TRIG / 2, width: TRIG, height: TRIG, borderRadius: TRIG / 2, zIndex: 62 }];

  const classicRailFlowW = classicUi && !portrait ? (settings.ui.railLabels !== false ? 202 : 76) + 16 : 0;
  const classicHeaderSpacerH = r.isShortLandscape ? 44 : 50;
  const classicMediaHeaderSpacerH = r.isShortLandscape ? 42 : 46;
  const stageBaseW = classicUi
    ? viewportMatchesOrient && Math.abs(contentW - expectedSafeW) <= 4
      ? contentW
      : expectedSafeW
    : viewportMatchesOrient
      ? contentW
      : expectedSafeW;
  const effectiveContentW = Math.max(0, stageBaseW - classicRailFlowW);
  const mediaStageW = effectiveContentW > 0 ? effectiveContentW : Math.max(240, expectedSafeW - classicRailFlowW);

  const avail = Math.max(effectiveContentW > 0 ? effectiveContentW : contentW, 240) - GRID_PAD * 2;
  const rowTiles = shape.tileLayout === 'row';
  const minTile = ({ compact: 112, normal: 128, large: 150 }[settings.ui.tileSize] || 128) + (rowTiles ? 36 : 0);
  const cols = Math.max(narrow ? 2 : 3, Math.floor(avail / minTile));
  const tileW = Math.floor((avail - cols * shape.gap) / cols);

  const compactMedia = mediaStageW > 0 && mediaStageW < 580;
  const hVol = portrait || compactMedia;
  const npFits = npH > 0 && npH <= expectedSafeH + 2 && (r.isLandscape || npH >= expectedSafeH * 0.55);
  const safeNpH = npFits ? npH : Math.max(240, expectedSafeH - (classicUi ? classicMediaHeaderSpacerH : 60));
  const uiScale = settings.ui.scale || 1;
  const landPadV = r.isShortLandscape ? 6 : 10;
  const landLyricsH = Math.round(clamp((r.isShortLandscape ? 88 : 96) * uiScale, 76, Math.max(88, Math.round(safeNpH * 0.34))));
  const portLyricsH = Math.round(clamp(LYRICS_H * uiScale, 84, Math.max(96, Math.round(safeNpH * 0.22))));
  const landGap = r.isShortLandscape ? 10 : 14;
  const portGap = 8;
  const landInnerH = Math.max(200, safeNpH - landPadV - Math.max(14, landPadV));
  const lyricsSlotH = hVol ? portLyricsH : landLyricsH;
  const lyricsSlotGap = hVol ? portGap : landGap;
  const portMediaOverhead = classicUi && portrait ? 416 : 310;
  const artSize = hVol
    ? clamp(Math.min(mediaStageW - 56, safeNpH - portMediaOverhead - lyricsSlotH - lyricsSlotGap), 88, 260)
    : clamp(Math.min(landInnerH - lyricsSlotH - lyricsSlotGap - 4, mediaStageW * 0.34), 108, 250);
  const artSizeNoLyrics = hVol
    ? Math.max(
        artSize,
        Math.min(
          Math.round(artSize * 1.18),
          clamp(Math.min(mediaStageW - 44, safeNpH - portMediaOverhead + 16), 88, 280)
        )
      )
    : artSize;

  const mediaPrimaryBtn = hVol ? 68 : r.isShortLandscape ? 62 : 76;
  const mediaSideBtn = hVol ? 52 : r.isShortLandscape ? 48 : 58;
  const miniCompact = MW < 370;

  const isControlSubPage = classicUi && !['home', 'media', 'mouse', 'prefs', 'search', 'deck', 'controls_hub'].includes(pageKey);
  const classicHeaderInfo = useMemo(() => {
    if (pageKey === 'deck' || pageKey === 'controls_hub') return { title: 'Deck', icon: 'grid-outline', showBack: false };
    if (pageKey === 'mouse') return { title: 'Fare', icon: 'mouse-outline', showBack: false };
    if (pageKey === 'search') return { title: 'Komut Ara', icon: 'search-outline', showBack: portrait };
    const found = allPages.find((p) => p.key === pageKey);
    return {
      title: (found && found.title) || 'Ana Sayfa',
      icon: (found && found.icon) || 'home-outline',
      showBack: portrait && isControlSubPage,
    };
  }, [pageKey, portrait, isControlSubPage, allPages]);

  const isClassicCoreTab =
    pageKey === 'home' ||
    pageKey === 'media' ||
    pageKey === 'deck' ||
    pageKey === 'controls_hub' ||
    pageKey === 'mouse' ||
    pageKey === 'prefs';

  const activeClassicTabIndex =
    pageKey === 'home'
      ? 0
      : pageKey === 'media'
        ? 1
        : pageKey === 'mouse'
          ? 3
          : pageKey === 'prefs'
            ? 4
            : 2;
  const activeClassicTabIndexRef = useRef(activeClassicTabIndex);
  activeClassicTabIndexRef.current = activeClassicTabIndex;

  const classicTrackW = stageBaseW > 0 ? stageBaseW : Math.max(1, expectedSafeW);
  const classicPaneW = classicTrackW;
  const isClassicRotating = false;

  const pageTranslateX = useRef(new Animated.Value(0)).current;
  const pageSlideAnimRef = useRef(null);
  const prevClassicTabIndexRef = useRef(null);
  const prevTrackWRef = useRef(0);

  const classicSpotlightStyle = useMemo(
    () => ({
      transform: [{ translateX: Animated.add(pageTranslateX, classicTrackW) }],
    }),
    [pageTranslateX, classicTrackW]
  );

  const stopPageSlideAnim = useCallback(() => {
    if (pageSlideAnimRef.current) {
      pageSlideAnimRef.current.stop();
      pageSlideAnimRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      stopPageSlideAnim();
      pageTranslateX.stopAnimation();
    },
    [stopPageSlideAnim, pageTranslateX]
  );

  const handleClassicViewportLayout = useCallback(
    (e) => {
      const layout = e.nativeEvent ? e.nativeEvent.layout : null;
      if (!layout) return;
      const nw = Number.isFinite(layout.width) ? Math.round(layout.width) : 0;
      const nh = Number.isFinite(layout.height) ? Math.round(layout.height) : 0;
      if (nw <= 0 || nh <= 0) return;
      if (isStaleOrientationLayout(nw, nh, isLandscapeRef.current)) return;
      if (prevTrackWRef.current > 0 && shouldUpdateLayoutSpan(prevTrackWRef.current, nw, 1)) {
        stopPageSlideAnim();
        prevTrackWRef.current = nw;
        pageTranslateX.setValue(-activeClassicTabIndexRef.current * nw);
      }
      setContentW((prev) => (shouldUpdateLayoutSpan(prev, nw, 1) ? nw : prev));
      setContentH((prev) => (shouldUpdateLayoutSpan(prev, nh, 1) ? nh : prev));
    },
    [stopPageSlideAnim, pageTranslateX]
  );

  useLayoutEffect(() => {
    if (!classicUi) {
      stopPageSlideAnim();
      prevClassicTabIndexRef.current = activeClassicTabIndex;
      prevTrackWRef.current = classicTrackW;
      pageTranslateX.setValue(0);
      return undefined;
    }

    if (!Number.isFinite(classicTrackW) || classicTrackW <= 0) {
      return undefined;
    }

    const targetX = -activeClassicTabIndex * classicTrackW;
    const prevIdx = prevClassicTabIndexRef.current;
    const isFirst = typeof prevIdx !== 'number' || prevIdx < 0;
    const widthChanged =
      !Number.isFinite(prevTrackWRef.current) ||
      prevTrackWRef.current <= 0 ||
      Math.abs(prevTrackWRef.current - classicTrackW) > 0.5;

    prevClassicTabIndexRef.current = activeClassicTabIndex;
    prevTrackWRef.current = classicTrackW;

    if (isFirst || widthChanged) {
      stopPageSlideAnim();
      pageTranslateX.setValue(targetX);
      return undefined;
    }

    if (prevIdx !== activeClassicTabIndex) {
      pageDirRef.current = activeClassicTabIndex > prevIdx ? 1 : -1;
      stopPageSlideAnim();
      const anim = Animated.spring(pageTranslateX, {
        toValue: targetX,
        stiffness: 320,
        damping: 32,
        mass: 0.85,
        useNativeDriver: true,
      });
      pageSlideAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (pageSlideAnimRef.current === anim) {
          pageSlideAnimRef.current = null;
        }
        if (finished && activeClassicTabIndexRef.current === activeClassicTabIndex) {
          pageTranslateX.setValue(targetX);
        }
      });
    }

    return undefined;
  }, [activeClassicTabIndex, classicTrackW, classicUi, pageTranslateX, stopPageSlideAnim]);

  const handleToggleDeckEditing = useCallback(() => setDeckEditing((v) => !v), []);
  const handleOpenMacroStudio = useCallback(() => setMacroOpen(true), []);
  const handleStopMacro = useCallback(async () => {
    await stopMacro();
    showToast('Makro durduruldu');
  }, [showToast]);
  const handleCloseSpotifyList = useCallback(() => setListOpen(false), []);
  const handleToggleYtFullscreen = useCallback(() => setYtFullscreen((v) => !v), []);
  const [spotlightCenter, setSpotlightCenter] = useState(null);
  const handleSpotlightCenterChange = useCallback((cx, cy) => {
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
    const rx = Math.round(cx);
    const ry = Math.round(cy);
    const orientation = isLandscapeRef.current ? 'landscape' : 'portrait';
    setSpotlightCenter((prev) =>
      prev && prev.x === rx && prev.y === ry && prev.orientation === orientation ? prev : { x: rx, y: ry, orientation }
    );
  }, []);
  const handleMediaLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nh = Number.isFinite(layout.height) ? Math.round(layout.height) : 0;
    const nw = Number.isFinite(layout.width) ? Math.round(layout.width) : 0;
    if (nh <= 0 || nw <= 0) return;
    const maxSafeH = expectedSafeHRef.current;
    if (nh > maxSafeH + 2) return;
    if (!isLandscapeRef.current && nh < maxSafeH * 0.55) return;
    setNpH((prev) => (shouldUpdateLayoutSpan(prev, nh, 1) ? nh : prev));
  }, [setNpH]);

  const deckHasWidgetSlots = useMemo(
    () =>
      deckPages.some(
        (pg) => pg && pg.slots && Object.values(pg.slots).some((sl) => sl && sl.kind === 'widget')
      ),
    [deckPages]
  );

  const homeEditBarOffset = useMemo(() => {
    let right = 12;
    let bottom = 12;
    if (overlayHomeChrome) {
      if (!classicUi && railMode && railOpen && !leftSide) right = railW + 12;
      else if (!classicUi && dualMenu) right = 74;
      else if (!classicUi && scrubMenu) right = 42;
      else if (!classicUi && ((lp === 'corner_arc' && arcCorner === 'br') || lp === 'corner_stack')) right = 16 + TRIG + 10;

      if (classicUi && portrait) bottom += 84;
      else if (!classicUi && lp === 'touchbar') bottom += itemH + 14;
      if (showMini) bottom += classicUi ? 68 : miniCompact ? 68 : 74;
    } else {
      if (!classicUi && scrubMenu) right = 42;
      else if (!classicUi && ((lp === 'corner_arc' && arcCorner === 'br') || lp === 'corner_stack')) right = 16 + TRIG + 10;
    }
    return { right, bottom };
  }, [
    overlayHomeChrome,
    classicUi,
    railMode,
    railOpen,
    leftSide,
    railW,
    dualMenu,
    scrubMenu,
    lp,
    arcCorner,
    TRIG,
    portrait,
    itemH,
    showMini,
    miniCompact,
  ]);

  const renderDeckWidgetSlot = useCallback(
    (slot, opts) => (
      <DeckWidgetSlot
        slot={slot}
        cellSize={opts ? opts.cellSize : 96}
        editing={Boolean(opts && opts.editing)}
        stats={stats}
        perf={perfState.data}
        perfMissing={perfState.missing}
        hist={hist}
        media={media}
        hasTrack={hasTrack}
        togglePlay={togglePlay}
        onCmd={onCmd}
        timer={timerInfo}
        connected={connected}
        settings={settings}
        serverUrl={serverUrl}
        itemMap={ALL_ITEMS}
        renderIcon={renderCatalogIcon}
        recents={recents}
      />
    ),
    [
      stats,
      perfState.data,
      perfState.missing,
      hist,
      media,
      hasTrack,
      togglePlay,
      onCmd,
      timerInfo,
      connected,
      settings,
      serverUrl,
      recents,
    ]
  );

  const renderDeckTab = () => (
    <View style={{ flex: 1, paddingBottom: classicUi && portrait && (!autoHideEnabled || deckEditing) ? (showMini ? 156 : 84) : classicUi && !portrait && showMini ? 78 : 0 }}>
      <DeckScreen
        pages={deckPages}
        activePageId={activeDeckPageId}
        onSelectPage={handleSelectDeckPage}
        onChangePages={handleChangeDeckPages}
        onExecuteSlot={handleExecuteDeckSlot}
        onOpenSlotPicker={handleOpenDeckSlotPicker}
        portrait={portrait}
        editing={deckEditing}
        onToggleEditing={handleToggleDeckEditing}
        chromeVisible={chromeVisible}
        onToggleChrome={toggleDeckChrome}
        onModalOpenChange={setDeckModalOpen}
        renderWidgetSlot={renderDeckWidgetSlot}
      />
    </View>
  );

  const renderHomeTab = () => (
    <View
      style={{ flex: 1, paddingBottom: classicUi && portrait && !autoHideEnabled ? 84 : 0 }}
      onTouchStart={onHomeTouchStart}
      onTouchMove={onHomeTouchMove}
      onTouchEnd={onHomeTouchEnd}
      onTouchCancel={onHomeTouchEnd}
    >
      <Home
        stats={stats}
        perf={perfState.data}
        perfMissing={perfState.missing}
        hist={hist}
        battery={battery}
        localBattery={localBattery}
        batteryRefreshing={batteryRefreshing}
        onRefreshBattery={onRefreshBattery}
        update={updateSettings}
        serverUrl={serverUrl}
        catalog={CATS}
        itemMap={ALL_ITEMS}
        renderIcon={renderCatalogIcon}
        recents={recents}
        media={media}
        hasTrack={hasTrack}
        togglePlay={togglePlay}
        onCmd={onCmd}
        timer={timerInfo}
        connected={connected}
        settings={settings}
        onOrderChange={onOrderChange}
        chromeAnim={autoHideEnabled ? chromeAnim : null}
        chromeHidden={autoHideEnabled && homeChromeHidden}
        editBarOffset={homeEditBarOffset}
        onEditModeChange={handleHomeEditModeChange}
        onWidgetDragChange={handleHomeDragChange}
        onScrollReveal={revealHomeChrome}
      />
    </View>
  );

  const renderPrefsTab = () => (
    <View style={{ flex: 1, paddingBottom: classicUi && portrait ? (showMini ? 156 : 84) : 0 }}>
      <SettingsPage
        settings={settings}
        update={updateSettings}
        connected={connected}
        stats={stats}
        serverUrl={serverUrl}
        onResetAll={resetSettings}
        showToast={showToast}
        onOpenOnboarding={onOpenOnboarding}
        macrosCount={macros.length}
        onOpenMacroStudio={handleOpenMacroStudio}
        onStopMacro={handleStopMacro}
      />
    </View>
  );

  const renderMouseTab = () => (
    <View style={{ flex: 1 }}>
      <TouchpadScreen
        isActive={pageKey === 'mouse'}
        serverUrl={serverUrl}
        connected={connected}
        haptics={settings.ui.haptics !== false}
        portrait={portrait}
        chromeVisible={chromeVisible}
        onToggleChrome={toggleDeckChrome}
      />
    </View>
  );

  const renderContent = () => {
    if (pageKey === 'deck' || pageKey === 'controls_hub') {
      return renderDeckTab();
    }

    if (pageKey === 'mouse') {
      return renderMouseTab();
    }

    if (pageKey === 'home') {
      return renderHomeTab();
    }

    if (pageKey === 'prefs') {
      return renderPrefsTab();
    }

    if (pageKey === 'media') {
      if (classicUi) return null;

      const isYtActive = Boolean(ytVideoId);
      if (isYtActive) {
        const availH = safeNpH;
        const maxYtH = clamp(availH - (hVol ? 220 : 145), 96, hVol ? 220 : 195);
        const maxYtWByH = Math.round(maxYtH * (16 / 9));
        const rightAreaW = Math.max(190, contentW - (hVol ? 32 : 104));
        const baseYtW = clamp(Math.min(rightAreaW - 20, maxYtWByH), 164, 420);
        const baseYtH = Math.round(baseYtW * (9 / 16));
        const fsW = Math.max(200, contentW - 24);
        const fsH = Math.max(130, availH - 20);
        const ytW = ytFullscreen ? fsW : baseYtW;
        const ytH = ytFullscreen ? fsH : baseYtH;

        return (
          <View style={s.mediaPage}>
            <View
              style={[
                s.nowPlaying,
                {
                  flexDirection: hVol ? 'column' : 'row',
                  alignItems: 'center',
                  justifyContent: ytFullscreen ? 'center' : 'space-between',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                },
              ]}
              onLayout={handleMediaLayout}
            >
              {!ytFullscreen && !hVol && (
                <View style={{ justifyContent: 'center', alignSelf: 'stretch' }}>
                  <VolumeSlider serverUrl={serverUrl} />
                </View>
              )}

              {ytFullscreen ? (
                <View style={[s.artworkContainer, { width: ytW, height: ytH }]}>
                  <YoutubeLiveArtSlot
                    mediaInfo={media}
                    width={ytW}
                    height={ytH}
                    fullscreen={ytFullscreen}
                    onToggleFullscreen={() => setYtFullscreen((v) => !v)}
                    style={{ width: ytW, height: ytH }}
                  />
                </View>
              ) : (
                <View style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-evenly' }}>
                  <View style={[s.artworkContainer, { width: ytW, height: ytH }]}>
                    <YoutubeLiveArtSlot
                      mediaInfo={media}
                      width={ytW}
                      height={ytH}
                      fullscreen={ytFullscreen}
                      onToggleFullscreen={() => setYtFullscreen((v) => !v)}
                      style={{ width: ytW, height: ytH }}
                    />
                  </View>

                  <View style={{ width: '100%', maxWidth: 480, alignItems: 'center' }}>
                    <Text style={[s.trackTitle, { textAlign: 'center', fontSize: r.fs(18, 15, 22), marginBottom: 1 }]} numberOfLines={1}>
                      {media.title}
                    </Text>
                    <Text style={[s.trackArtist, { textAlign: 'center', fontSize: r.fs(13, 12, 15) }]} numberOfLines={1}>
                      {media.artist}
                    </Text>
                    <View style={{ width: '100%', marginTop: 2 }}>
                      <MediaProgress
                        position={media.position}
                        duration={media.duration}
                        isPlaying={media.isPlaying}
                        trackKey={`${media.title}|${media.artist}`}
                        fetchedAt={media.fetchedAt}
                        onSeek={seekTo}
                      />
                    </View>
                    <View style={[s.npControls, { justifyContent: 'center', marginTop: 2, marginBottom: 0 }]}>
                      <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={42} style={s.npBtn} />
                      <RoundBtn
                        item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                        onAction={onAction}
                        size={56}
                        primary
                        style={[s.npBtnPrimary, { marginHorizontal: 18 }]}
                      />
                      <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={42} style={s.npBtn} />
                    </View>
                  </View>
                </View>
              )}

              {!ytFullscreen && hVol && (
                <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
                  <VolumeSlider horizontal serverUrl={serverUrl} />
                </View>
              )}
            </View>
          </View>
        );
      }

      return (
        <View style={s.mediaPage}>
          {isKit(shape.skin) ? <SkinTexture kind="card" w={MW} h={MH} /> : null}
          <View
            style={[s.nowPlaying, hVol && s.nowPlayingCol, !hVol && { paddingVertical: landPadV, paddingHorizontal: r.isShortLandscape ? 14 : 20 }]}
            onLayout={handleMediaLayout}
          >
            {hVol && <View style={{ flex: 0.4 }} />}
            <View style={hVol ? { alignItems: 'center', width: '100%' } : { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
              {!hVol && <VolumeSlider serverUrl={serverUrl} />}

              <View style={[s.artCol, { width: hVol ? Math.min(contentW - 28, Math.max(artSize, 240)) : Math.max(200, artSize) }, !hVol && { alignSelf: 'stretch', justifyContent: 'center' }]}>
                <View style={[s.artworkContainer, { width: artSize, height: artSize }]}>
                  {media.artwork ? (
                    <Image source={{ uri: media.artwork }} style={[s.artwork, { width: artSize, height: artSize }]} />
                  ) : (
                    <View style={[s.artwork, s.artworkEmpty, { width: artSize, height: artSize }]}>
                      <Ionicons name={placeholderIcon(media, true)} size={Math.round(artSize * 0.45)} color={ACCENT} />
                    </View>
                  )}
                </View>
                <View style={{ height: lyricsSlotGap }} />
                <View style={{ height: lyricsSlotH, overflow: 'hidden', width: '100%', justifyContent: 'center' }}>
                  <Animated.View style={{ flex: 1, width: '100%', justifyContent: 'center', opacity: lyrAnim }} pointerEvents={showInlineLyrics ? 'auto' : 'none'}>
                    {showInlineLyrics ? (
                      <LyricsBox
                        lyrics={lyrics}
                        position={media.position}
                        fetchedAt={media.fetchedAt}
                        isPlaying={media.isPlaying}
                        trackKey={lyricKey}
                        onPress={openLyricsFullscreen}
                      />
                    ) : null}
                  </Animated.View>
                </View>
              </View>
            </View>

            <View style={[s.npInfo, hVol ? s.npInfoCol : { marginLeft: r.width < 720 ? 18 : 34 }, hVol && { marginTop: 12 }]}>
              <MarqueeText
                text={media.title}
                style={[s.trackTitle, { fontSize: r.fs(hVol ? 23 : r.isShortLandscape ? 24 : 30, 18, 34) }]}
                speed={38}
                gap={42}
                align={hVol ? 'center' : 'left'}
              />
              <MarqueeText
                text={media.artist}
                style={[s.trackArtist, { fontSize: r.fs(hVol ? 15.5 : r.isShortLandscape ? 16 : 20, 13.5, 22) }]}
                speed={34}
                gap={36}
                align={hVol ? 'center' : 'left'}
              />
              <View style={{ marginTop: r.isShortLandscape ? 10 : 18, marginBottom: r.isShortLandscape ? 6 : 10 }}>
                <MediaProgress
                  position={media.position}
                  duration={media.duration}
                  isPlaying={media.isPlaying}
                  trackKey={`${media.title}|${media.artist}`}
                  fetchedAt={media.fetchedAt}
                  onSeek={seekTo}
                />
              </View>
              <View style={[s.npControls, { marginTop: 4, marginBottom: hVol ? 6 : r.isShortLandscape ? 4 : 16 }]}>
                <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={mediaSideBtn} style={s.npBtn} />
                <RoundBtn
                  item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                  onAction={onAction}
                  size={mediaPrimaryBtn}
                  primary
                  style={[s.npBtnPrimary, { marginHorizontal: r.isCompact ? 14 : 20 }]}
                />
                <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={mediaSideBtn} style={s.npBtn} />
                {isSpotifyPlaying && (
                  C.isLiquidGlass && !(shape && (shape.pixel || shape.skin)) ? (
                    <GlassPillBtn
                      onPress={openSpotifyList}
                      isLight={isLight}
                      height={38}
                      paddingHorizontal={14}
                      hitSlop={8}
                      accessibilityLabel="Çalma listesi"
                      style={{ marginLeft: 10 }}
                    >
                      <Ionicons name="list" size={16} color={isLight ? '#0F172A' : '#FFFFFF'} />
                      <Text style={{ color: isLight ? '#0F172A' : '#FFFFFF', fontSize: 13, fontWeight: '700', marginLeft: 6 }}>
                        Liste
                      </Text>
                    </GlassPillBtn>
                  ) : (
                    <RoundBtn
                      item={{ id: 'spotify_list', label: 'Liste', icon: 'list', run: openSpotifyList }}
                      onAction={onAction}
                      size={46}
                      style={[s.npBtn, { marginLeft: 6 }]}
                    />
                  )
                )}
              </View>
            </View>
            {hVol && (
              <>
                <View style={{ flex: 0.6 }} />
                <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
                  <VolumeSlider horizontal serverUrl={serverUrl} />
                </View>
              </>
            )}
          </View>
          <SpotifyListModal
            visible={listOpen}
            onClose={() => setListOpen(false)}
            onRefresh={refreshSpotifyList}
            loading={listLoading}
            selectedPlaylist={selectedPlaylist}
            listData={listData}
            onPlayTrack={playSpotifyTrack}
          />
        </View>
      );
    }

    if (pageKey === 'time') {
      return (
        <View style={{ flex: 1, paddingBottom: classicUi && portrait ? (showMini ? 156 : 84) : 0 }}>
          <TimerView
            timer={timer}
            setMode={setMode}
            toggleTimer={toggleTimer}
            resetTimer={resetTimer}
            onAction={onAction}
            RoundBtn={RoundBtn}
          />
        </View>
      );
    }

    if (pageKey === 'search') {
      const glassOn = Boolean(C.isLiquidGlass);
      const q = query.trim().toLocaleLowerCase('tr');
      const results = q
        ? Object.values(ALL_ITEMS).filter((it) => it.label.toLocaleLowerCase('tr').includes(q))
        : recents.map((id) => ALL_ITEMS[id]).filter(Boolean);
      return (
        <View style={{ flex: 1 }}>
          <View
            style={[
              s.searchBox,
              classicUi && { marginTop: 10 },
              glassOn && {
                overflow: 'hidden',
                backgroundColor: isLight ? 'rgba(255,255,255,0.72)' : 'rgba(6,10,18,0.46)',
                ...getLiquidGlassBorder(!isLight),
                shadowColor: isLight ? '#0F172A' : '#000000',
                shadowOpacity: isLight ? 0.08 : 0.34,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 5 },
                elevation: 5,
              },
            ]}
          >
            {glassOn ? (
              <>
                <LinearGradient
                  pointerEvents="none"
                  colors={
                    isLight
                      ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']
                      : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
                  }
                  locations={[0, 0.5, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={{ position: 'absolute', top: 0, left: 16, right: 16, height: 1 }}
                />
                <LinearGradient
                  pointerEvents="none"
                  colors={
                    isLight
                      ? ['rgba(15,23,42,0)', 'rgba(15,23,42,0.10)', 'rgba(15,23,42,0)']
                      : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
                  }
                  locations={[0, 0.5, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={{ position: 'absolute', bottom: 0, left: 16, right: 16, height: 1 }}
                />
              </>
            ) : null}
            <Ionicons name="search" size={16} color={C.sub} />
            <TextInput
              style={s.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Komut ara…  (örn. ses, kilit, sekme)"
              placeholderTextColor={C.dim}
              autoCorrect={false}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={C.sub} />
              </Pressable>
            )}
          </View>
          {!q && recents.length > 0 && <Text style={s.sectionLabel}>Son kullanılanlar</Text>}
          <Grid
            items={results}
            onAction={onAction}
            tileW={tileW}
            cols={cols}
            emptyText={q ? 'Sonuç yok.' : 'Henüz komut kullanmadınız. Yukarıdan arayın ya da bir kategori seçin.'}
          />
        </View>
      );
    }

    if (page.custom) {
      const editItem = {
        id: '__edit',
        label: 'Düzenle',
        icon: 'create-outline',
        color: C.sub,
        run: () => openEditTab(page.tab),
      };
      return (
        <Grid
          key={pageKey}
          items={page.items}
          onAction={onAction}
          tileW={tileW}
          cols={cols}
          footer={editItem}
          sectionTitle={page.title}
          emptyText="Boş sekme — eleman eklemek için Düzenle’ye dokunun."
          {...gridEdit(page)}
        />
      );
    }

    return <Grid key={pageKey} items={page.items} onAction={onAction} tileW={tileW} cols={cols} sectionTitle={page.title} {...gridEdit(page)} />;
  };

  const fsHasBitmap = Boolean(shape && (shape.pixel || shape.skin));
  const fsGlassOn = Boolean(C.isLiquidGlass && !fsHasBitmap);
  const fsOverlayMatchesWindow =
    fsOverlaySize.width > 0 &&
    fsOverlaySize.height > 0 &&
    !isStaleOrientationLayout(fsOverlaySize.width, fsOverlaySize.height, r.isLandscape);
  const fsW = fsOverlayMatchesWindow ? fsOverlaySize.width : r.width;
  const fsH = fsOverlayMatchesWindow ? fsOverlaySize.height : r.height;
  const fsLandscapeDock = r.isLandscape;
  const fsCompactRail = fsH < 390;
  const fsRailRight = Math.max(12, rootSafeEdges.right + 10);
  const fsRailTopSafe = Math.max(12, rootSafeEdges.top + 8);
  const fsRailBottomSafe = Math.max(12, rootSafeEdges.bottom + 8);
  const fsRailW = fsCompactRail ? 76 : 82;
  const fsRailH = Math.min(392, Math.max(256, fsH - fsRailTopSafe - fsRailBottomSafe));
  const fsRailTop = Math.round((fsH - fsRailH) / 2);
  const fsRailPadH = 8;
  const fsRailPadV = 10;
  const fsPortraitBar = fsW < 680;
  const fsCompactPortrait = fsPortraitBar && fsW < 380;
  const fsCompactLandscape = !fsPortraitBar && fsW < 760;
  const fsBarH = fsPortraitBar ? 152 : 68;
  const fsBottomSafe = fsPortraitBar ? Math.max(rootSafeEdges.bottom, 8) + 2 : Math.max(rootSafeEdges.bottom, 4) + 2;
  const fsBarLeft = fsPortraitBar ? Math.max(12, rootSafeEdges.left + 10) : Math.max(16, rootSafeEdges.left + 12);
  const fsBarRight = fsPortraitBar ? Math.max(12, rootSafeEdges.right + 10) : Math.max(16, rootSafeEdges.right + 12);
  const fsBarPadSide = Math.max(fsBarLeft, fsBarRight);
  const fsBarWidth = fsPortraitBar
    ? Math.max(240, fsW - fsBarLeft - fsBarRight)
    : Math.min(640, Math.max(300, fsW - fsBarPadSide * 2));
  const fsBarActualLeft = fsPortraitBar ? fsBarLeft : Math.round((fsW - fsBarWidth) / 2);
  const fsBarPadH = fsPortraitBar ? 14 : 12;
  const fsBarPadTop = fsPortraitBar ? 10 : 6;
  const fsBarPadBottom = fsPortraitBar ? 10 : 6;
  const fsSmallArtSize = fsLandscapeDock ? (fsCompactRail ? 40 : 44) : fsPortraitBar ? 48 : 36;
  const fsSmallArtInnerSize = fsGlassOn ? fsSmallArtSize - 4 : fsSmallArtSize;
  const fsBarTop = Math.max(0, fsH - fsBottomSafe - fsBarH);
  const fsAuxSize = fsLandscapeDock
    ? fsCompactRail
      ? 26
      : 28
    : fsPortraitBar
      ? fsCompactPortrait
        ? 34
        : 36
      : fsCompactLandscape
        ? 28
        : 30;
  const fsAuxIconSize = fsLandscapeDock ? (fsCompactRail ? 13 : 14) : fsPortraitBar ? 17 : 14;
  const fsSkipSize = fsLandscapeDock
    ? fsCompactRail
      ? 30
      : 32
    : fsPortraitBar
      ? fsCompactPortrait
        ? 40
        : 44
      : fsCompactLandscape
        ? 30
        : 32;
  const fsPlaySize = fsLandscapeDock
    ? fsCompactRail
      ? 40
      : 42
    : fsPortraitBar
      ? fsCompactPortrait
        ? 50
        : 54
      : fsCompactLandscape
        ? 38
        : 40;
  const fsAuxGap = fsLandscapeDock ? (fsCompactRail ? 5 : 6) : fsPortraitBar ? (fsCompactPortrait ? 4 : 8) : fsCompactLandscape ? 3 : 5;
  const fsSkipMargin = fsPortraitBar ? (fsCompactPortrait ? 3 : 5) : fsCompactLandscape ? 2 : 4;
  const fsPlayMargin = fsPortraitBar ? (fsCompactPortrait ? 6 : 10) : fsCompactLandscape ? 4 : 6;
  const fsSlotCenterX = fsLandscapeDock
    ? fsW - fsRailRight - fsRailW / 2
    : fsBarActualLeft + fsBarPadH + fsSmallArtSize / 2;
  const fsSlotCenterY = fsLandscapeDock
    ? fsRailTop + fsRailPadV + fsSmallArtSize / 2
    : fsPortraitBar
      ? fsBarTop + fsBarPadTop + fsSmallArtSize / 2
      : fsBarTop + fsBarPadTop + fsPlaySize / 2;
  const fsStageTop = Math.max(16, rootSafeEdges.top + 12);
  const fsStageBottom = fsLandscapeDock
    ? Math.max(fsStageTop + 72, fsH - fsRailBottomSafe)
    : Math.max(fsStageTop + 72, fsBarTop - 16);
  const fsStageLeft = Math.max(16, rootSafeEdges.left + 16);
  const fsStageRight = fsLandscapeDock ? fsRailRight + fsRailW + 14 : Math.max(16, rootSafeEdges.right + 16);
  const fsStageW = Math.max(80, fsW - fsStageLeft - fsStageRight);
  const fsStageH = Math.max(80, fsStageBottom - fsStageTop);
  const fsCenterX = fsStageLeft + fsStageW / 2;
  const fsCenterY = fsStageTop + fsStageH / 2;
  const fsMaxFitArt = Math.max(fsSmallArtSize, Math.min(fsStageW, fsStageH));
  const fsLargeArtSize = Math.round(
    clamp(Math.min(fsStageW * 0.76, fsStageH * 0.78), Math.min(116, fsMaxFitArt), Math.min(328, fsMaxFitArt))
  );
  const fsArtSmallScale = fsLargeArtSize > 0 ? fsSmallArtInnerSize / fsLargeArtSize : 1;
  const fsArtRadius = Math.round(clamp(fsLargeArtSize * 0.14, 20, 34));
  const fsSmallRimInnerR = Math.max(6, fsArtRadius * fsArtSmallScale);
  const fsSmallRimOuterR = fsSmallRimInnerR + 2;
  const fsArtTranslateX = fsArtAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [fsSlotCenterX - fsCenterX, 0],
  });
  const fsArtTranslateY = fsArtAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [fsSlotCenterY - fsCenterY, 0],
  });
  const fsArtScale = fsArtAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [fsArtSmallScale, 1],
  });
  const fsSlotSpacerWidth = fsSlotAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [fsSmallArtSize + (fsPortraitBar ? 10 : 8), 0],
  });
  const fsSlotSpacerHeight = fsSlotAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [fsSmallArtSize + 6, 0],
  });
  const fsSmallRimOpacity = fsArtAnim.interpolate({
    inputRange: [0, 0.25],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const fsLargeRimOpacity = fsArtAnim.interpolate({
    inputRange: [0.35, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const fsLyricsScale = fsLyricsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1],
  });
  const fsRepeatState = media.repeatState || 'off';
  const fsRepeatActive = fsRepeatState === 'track' || fsRepeatState === 'context';
  const fsRepeatBadge = fsRepeatState === 'track' ? '1' : null;
  const fsRepeatA11y =
    fsRepeatState === 'track'
      ? 'Tekrar: Şarkı'
      : fsRepeatState === 'context'
        ? 'Tekrar: Liste'
        : 'Tekrar: Kapalı';
  const fsShuffleA11y = media.shuffleState ? 'Karıştır: Açık' : 'Karıştır: Kapalı';
  const fsControlsDisabled = !media.spotifyPlaybackControlsAvailable;
  const fsGlassTitleStyle = fsGlassOn
    ? {
        color: C.title,
        textShadowColor: isLight ? 'rgba(255,255,255,0.48)' : 'rgba(0,0,0,0.42)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
      }
    : null;
  const fsGlassArtistStyle = fsGlassOn
    ? {
        color: C.sub,
        textShadowColor: isLight ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.34)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
      }
    : null;
  const fsCardRadius = fsLandscapeDock
    ? fsGlassOn
      ? 28
      : 20
    : fsGlassOn
      ? fsPortraitBar
        ? 24
        : 20
      : fsPortraitBar
        ? 18
        : 16;
  const fsArtRimSlot = (
    <Animated.View
      style={
        fsLandscapeDock
          ? {
              width: fsSmallArtSize,
              height: fsSlotSpacerHeight,
              alignItems: 'center',
              justifyContent: 'flex-start',
              overflow: 'hidden',
            }
          : { width: fsSlotSpacerWidth, height: fsSmallArtSize, justifyContent: 'center' }
      }
    >
      {fsGlassOn ? (
        <Animated.View
          pointerEvents="none"
          style={{
            width: fsSmallArtSize,
            height: fsSmallArtSize,
            borderRadius: fsSmallRimOuterR,
            opacity: fsSmallRimOpacity,
            shadowColor: '#000000',
            shadowOpacity: isLight ? 0.14 : 0.42,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
            elevation: 4,
          }}
        >
          <LinearGradient
            colors={
              isLight
                ? ['rgba(255,255,255,0.94)', 'rgba(255,255,255,0.52)', 'rgba(15,23,42,0.14)', 'rgba(255,255,255,0.68)']
                : ['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.42)']
            }
            locations={[0, 0.32, 0.68, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              flex: 1,
              borderRadius: fsSmallRimOuterR,
              padding: 2,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                flex: 1,
                borderRadius: fsSmallRimInnerR,
                backgroundColor: isLight ? 'rgba(255,255,255,0.22)' : 'rgba(13,17,29,0.55)',
              }}
            />
            <Svg
              pointerEvents="none"
              width={24}
              height={24}
              viewBox="0 0 24 24"
              style={{ position: 'absolute', top: 0, left: 0 }}
            >
              <Defs>
                <SvgLinearGradient id={`fsartsp_${fsArtUid}`} x1="0%" y1="100%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
                  <Stop offset="28%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.56 : 0.48} />
                  <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.96 : 0.88} />
                  <Stop offset="74%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.56 : 0.48} />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                </SvgLinearGradient>
              </Defs>
              <Path
                d={`M 1.4 ${Math.min(18, fsSmallRimOuterR + 4)} L 1.4 ${fsSmallRimOuterR} A ${Math.max(3, fsSmallRimOuterR - 1.4)} ${Math.max(3, fsSmallRimOuterR - 1.4)} 0 0 1 ${fsSmallRimOuterR} 1.4 L ${Math.min(18, fsSmallRimOuterR + 4)} 1.4`}
                fill="none"
                stroke={`url(#fsartsp_${fsArtUid})`}
                strokeWidth={1.3}
                strokeLinecap="round"
              />
            </Svg>
          </LinearGradient>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
  const fsTransportRow = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TransportAuxBtn
        icon="shuffle"
        active={Boolean(media.shuffleState)}
        disabled={fsControlsDisabled}
        size={fsAuxSize}
        iconSize={fsAuxIconSize}
        glassOn={fsGlassOn}
        accessibilityLabel={fsShuffleA11y}
        onPress={toggleSpotifyShuffle}
        style={{ marginRight: fsAuxGap }}
      />
      <RoundBtn
        item={B('prev', 'Önceki', 'play-skip-back')}
        onAction={onAction}
        size={fsSkipSize}
        iconSize={fsGlassOn ? Math.round(fsSkipSize * 0.46) : Math.round(fsSkipSize * 0.48)}
        glassCircle={fsGlassOn}
        pressPreset="skip"
        style={{ marginHorizontal: fsSkipMargin }}
      />
      <RoundBtn
        item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
        onAction={onAction}
        size={fsPlaySize}
        iconSize={fsGlassOn ? Math.round(fsPlaySize * 0.48) : Math.round(fsPlaySize * 0.48)}
        primary
        glassCircle={fsGlassOn}
        pressPreset="play"
        style={{ marginHorizontal: fsPlayMargin }}
      />
      <RoundBtn
        item={B('next', 'Sonraki', 'play-skip-forward')}
        onAction={onAction}
        size={fsSkipSize}
        iconSize={fsGlassOn ? Math.round(fsSkipSize * 0.46) : Math.round(fsSkipSize * 0.48)}
        glassCircle={fsGlassOn}
        pressPreset="skip"
        style={{ marginHorizontal: fsSkipMargin }}
      />
      <TransportAuxBtn
        icon="repeat"
        active={fsRepeatActive}
        badge={fsRepeatBadge}
        disabled={fsControlsDisabled}
        size={fsAuxSize}
        iconSize={fsAuxIconSize}
        glassOn={fsGlassOn}
        accessibilityLabel={fsRepeatA11y}
        onPress={cycleSpotifyRepeat}
        style={{ marginLeft: fsAuxGap }}
      />
    </View>
  );
  const fsGlowW = fsLandscapeDock ? fsRailW : fsBarWidth;
  const fsGlowH = fsLandscapeDock ? fsRailH : fsBarH;
  const fsDiagAmbientGlow = fsGlassOn ? (
    <LinearGradient
      pointerEvents="none"
      colors={
        isLight
          ? [withAlpha(ACCENT, 0.16), withAlpha(ACCENT, 0.06), 'rgba(255,255,255,0)']
          : [withAlpha(ACCENT, 0.24), withAlpha(ACCENT, 0.09), 'rgba(13,17,29,0)']
      }
      locations={[0, 0.52, 1]}
      start={{ x: 0.06, y: 0.08 }}
      end={{ x: 0.96, y: 0.96 }}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: fsGlowW,
        height: fsGlowH,
        borderRadius: fsCardRadius,
      }}
    />
  ) : null;
  const fsDividerColor = fsGlassOn
    ? isLight
      ? 'rgba(15,23,42,0.10)'
      : 'rgba(255,255,255,0.12)'
    : C.hairline;
  const fsCardInnerContent = fsLandscapeDock ? (
    <>
      {fsDiagAmbientGlow}
      {fsArtRimSlot}
      <View style={{ alignItems: 'center', justifyContent: 'center', width: '100%' }}>
        <RoundBtn
          item={B('prev', 'Önceki', 'play-skip-back')}
          onAction={onAction}
          size={fsSkipSize}
          iconSize={fsGlassOn ? Math.round(fsSkipSize * 0.46) : Math.round(fsSkipSize * 0.48)}
          glassCircle={fsGlassOn}
          pressPreset="skip"
          style={{ marginHorizontal: 0, marginBottom: 4 }}
        />
        <RoundBtn
          item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
          onAction={onAction}
          size={fsPlaySize}
          iconSize={fsGlassOn ? Math.round(fsPlaySize * 0.48) : Math.round(fsPlaySize * 0.48)}
          primary
          glassCircle={fsGlassOn}
          pressPreset="play"
          style={{ marginHorizontal: 0, marginVertical: 2 }}
        />
        <RoundBtn
          item={B('next', 'Sonraki', 'play-skip-forward')}
          onAction={onAction}
          size={fsSkipSize}
          iconSize={fsGlassOn ? Math.round(fsSkipSize * 0.46) : Math.round(fsSkipSize * 0.48)}
          glassCircle={fsGlassOn}
          pressPreset="skip"
          style={{ marginHorizontal: 0, marginTop: 4 }}
        />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 6,
            marginBottom: 4,
          }}
        >
          <TransportAuxBtn
            icon="shuffle"
            active={Boolean(media.shuffleState)}
            disabled={fsControlsDisabled}
            size={fsAuxSize}
            iconSize={fsAuxIconSize}
            glassOn={fsGlassOn}
            accessibilityLabel={fsShuffleA11y}
            onPress={toggleSpotifyShuffle}
            style={{ marginRight: fsAuxGap }}
          />
          <TransportAuxBtn
            icon="repeat"
            active={fsRepeatActive}
            badge={fsRepeatBadge}
            disabled={fsControlsDisabled}
            size={fsAuxSize}
            iconSize={fsAuxIconSize}
            glassOn={fsGlassOn}
            accessibilityLabel={fsRepeatA11y}
            onPress={cycleSpotifyRepeat}
          />
        </View>
      </View>
      <View
        pointerEvents="none"
        style={{
          height: 1,
          width: '72%',
          backgroundColor: fsDividerColor,
          marginVertical: 4,
        }}
      />
      <View
        style={{
          flex: 1,
          minHeight: 68,
          width: '100%',
          flexDirection: 'row',
          alignItems: 'stretch',
          justifyContent: 'space-evenly',
        }}
      >
        <CompactSeekBar
          vertical
          compact
          position={media.position}
          duration={media.duration}
          isPlaying={media.isPlaying}
          trackKey={`${media.title}|${media.artist}`}
          fetchedAt={media.fetchedAt}
          onSeek={seekTo}
          glassOn={fsGlassOn}
        />
        <SpotifyVerticalVolume
          compact
          volume={media.spotifyVolume}
          onVolumeChange={handleSpotifyVolumeChange}
          glassOn={fsGlassOn}
        />
      </View>
    </>
  ) : fsPortraitBar ? (
    <>
      {fsDiagAmbientGlow}
      <View
        style={{
          flex: 1,
          minWidth: 0,
          alignSelf: 'stretch',
          justifyContent: 'space-between',
          marginRight: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', height: fsSmallArtSize }}>
          {fsArtRimSlot}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={[{ color: C.title, fontSize: r.fs(16, 14.5, 18.5), fontWeight: '700' }, fsGlassTitleStyle]}
              numberOfLines={1}
            >
              {media.title}
            </Text>
            <Text
              style={[{ color: C.sub, fontSize: r.fs(12.5, 11.5, 14), marginTop: 1 }, fsGlassArtistStyle]}
              numberOfLines={1}
            >
              {media.artist}
            </Text>
          </View>
        </View>
        <View style={{ marginVertical: 2 }}>
          <CompactSeekBar
            position={media.position}
            duration={media.duration}
            isPlaying={media.isPlaying}
            trackKey={`${media.title}|${media.artist}`}
            fetchedAt={media.fetchedAt}
            onSeek={seekTo}
            glassOn={fsGlassOn}
          />
        </View>
        {fsTransportRow}
      </View>
      <View
        pointerEvents="none"
        style={{
          width: 1,
          alignSelf: 'stretch',
          marginVertical: 4,
          marginRight: 6,
          backgroundColor: fsDividerColor,
        }}
      />
      <SpotifyVerticalVolume
        volume={media.spotifyVolume}
        onVolumeChange={handleSpotifyVolumeChange}
        glassOn={fsGlassOn}
      />
    </>
  ) : (
    <>
      {fsDiagAmbientGlow}
      <View
        style={{
          flex: 1,
          minWidth: 0,
          alignSelf: 'stretch',
          justifyContent: 'space-between',
          marginRight: 8,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: fsPlaySize,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
            {fsArtRimSlot}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[{ color: C.title, fontSize: r.fs(13.5, 12.5, 15.5), fontWeight: '700' }, fsGlassTitleStyle]}
                numberOfLines={1}
              >
                {media.title}
              </Text>
              <Text
                style={[{ color: C.sub, fontSize: r.fs(11, 10.5, 12.5), marginTop: 0.5 }, fsGlassArtistStyle]}
                numberOfLines={1}
              >
                {media.artist}
              </Text>
            </View>
          </View>
          {fsTransportRow}
        </View>
        <CompactSeekBar
          compact
          position={media.position}
          duration={media.duration}
          isPlaying={media.isPlaying}
          trackKey={`${media.title}|${media.artist}`}
          fetchedAt={media.fetchedAt}
          onSeek={seekTo}
          glassOn={fsGlassOn}
        />
      </View>
      <View
        pointerEvents="none"
        style={{
          width: 1,
          alignSelf: 'stretch',
          marginVertical: 3,
          marginRight: 6,
          backgroundColor: fsDividerColor,
        }}
      />
      <SpotifyVerticalVolume
        compact
        volume={media.spotifyVolume}
        onVolumeChange={handleSpotifyVolumeChange}
        glassOn={fsGlassOn}
      />
    </>
  );
  const ccStacked = MW < 480;

  const sharedModalsAndOverlays = (
    <>
      <ClipboardModal
        visible={clipboardOpen}
        onClose={() => setClipboardOpen(false)}
        theme={{
          bg: C.bg,
          card: C.card || C.bg,
          cardAlt: C.key,
          border: C.line,
          text: C.title || C.text,
          muted: C.artist || C.dim,
          accent: ACCENT,
          accentText: '#ffffff',
          ok: C.green,
          danger: RED,
        }}
      />

      <MacroBlueprintModal
        visible={macroOpen}
        onClose={() => setMacroOpen(false)}
        macros={macros}
        onSaveMacros={handleSaveMacros}
        showToast={showToast}
      />

      <DeckSlotModal
        visible={Boolean(deckSlotPicker)}
        slotIndex={deckSlotPicker ? deckSlotPicker.slotIndex : null}
        existingSlot={deckSlotPicker ? deckSlotPicker.existingSlot : null}
        cats={deckSlotCats}
        macros={macros}
        shortcuts={deckShortcuts}
        deckPages={deckPages}
        activePageId={deckSlotPicker ? deckSlotPicker.pageId : activeDeckPageId}
        settings={settings}
        onSave={handleSaveDeckSlot}
        onRemove={handleRemoveDeckSlot}
        onClose={() => setDeckSlotPicker(null)}
      />

      {editor && (
        <TabEditor
          key={editor.id || 'new'}
          initial={editor}
          allItems={ALL_ITEMS}
          cats={CATS}
          macros={macros}
          onOpenMacroStudio={() => {
            setEditor(null);
            setMacroOpen(true);
          }}
          renderIcon={renderCatalogIcon}
          tintOf={tintOf}
          onSave={onSaveTab}
          onDelete={onDeleteTab}
          onClose={() => setEditor(null)}
        />
      )}

      {dimmed && (
        <Pressable
          onPress={resetDimTimer}
          style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${settings.dim.level})`, zIndex: 50 }]}
        />
      )}

      {toast ? (
        <View
          style={[
            s.toast,
            classicUi && { bottom: portrait ? 92 : 22 },
            C.isLiquidGlass && [
              {
                overflow: 'hidden',
                backgroundColor: isLight ? 'rgba(248,250,255,0.88)' : 'rgba(14,18,28,0.86)',
                shadowColor: '#000000',
                shadowOpacity: isLight ? 0.2 : 0.52,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 8 },
                elevation: 12,
              },
              getLiquidGlassBorder(!isLight),
            ],
          ]}
          pointerEvents="none"
        >
          {C.isLiquidGlass ? (
            <>
              <BlurView
                intensity={isLight ? 72 : 68}
                tint={Platform.OS === 'ios' ? (isLight ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark') : isLight ? 'light' : 'dark'}
                style={StyleSheet.absoluteFill}
              />
              <GlassCardSheen radius={classicUi ? 14 : Math.min(shape.tile, 18)} isDark={!isLight} />
            </>
          ) : null}
          <Text style={s.toastText}>{toast}</Text>
        </View>
      ) : null}
    </>
  );

  const lyricsFullscreenOverlay = lyricsFullscreenVisible ? (
    <Modal
      visible={lyricsFullscreenVisible}
      transparent
      animationType="none"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onShow={() => { startLyricsFullscreenOpenAnim(lyricsFullscreenOpenSeqRef.current); }}
      onRequestClose={closeLyricsFullscreen}
    >
      <View
        style={{ flex: 1, backgroundColor: 'transparent' }}
        onLayout={(e) => {
          const nw = Math.round(e.nativeEvent.layout.width);
          const nh = Math.round(e.nativeEvent.layout.height);
          if (nw <= 0 || nh <= 0) return;
          if (isStaleOrientationLayout(nw, nh, isLandscapeRef.current)) return;
          const rw = Math.round(r.width);
          const rh = Math.round(r.height);
          if (Math.abs(nw - rw) <= 2 && Math.abs(nh - rh) <= 2) {
            if (fsOverlaySize.width !== 0 || fsOverlaySize.height !== 0) {
              setFsOverlaySize((prev) => (prev.width === 0 && prev.height === 0 ? prev : { width: 0, height: 0 }));
            }
            return;
          }
          if (shouldUpdateLayoutSize({ w: fsOverlaySize.width, h: fsOverlaySize.height }, { w: nw, h: nh }, 2)) {
            setFsOverlaySize({ width: nw, height: nh });
          }
        }}
      >
        <Animated.View
          pointerEvents="auto"
          style={[
            StyleSheet.absoluteFill,
            {
              zIndex: 10000,
              elevation: 10000,
              overflow: 'hidden',
              backgroundColor: fsGlassOn ? 'transparent' : C.bg,
            },
            !fsGlassOn && {
              opacity: lyricsFullscreenAnim,
              transform: [{ scale: fsMatteScale }],
            },
          ]}
        >
      {fsGlassOn ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              overflow: 'hidden',
              backgroundColor: isLight ? C.bg : '#0d111d',
              opacity: lyricsFullscreenAnim,
            },
          ]}
        >
          {media.artwork ? (
            <Image
              source={{ uri: media.artwork }}
              blurRadius={Platform.OS === 'ios' ? 40 : 22}
              fadeDuration={0}
              resizeMode="cover"
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: isLight ? 0.24 : 0.34,
                  transform: [{ scale: 1.15 }],
                },
              ]}
            />
          ) : null}
          <LinearGradient
            pointerEvents="none"
            colors={
              isLight
                ? [
                    withAlpha(ACCENT, 0.14),
                    'rgba(243,245,248,0.42)',
                    'rgba(243,245,248,0.72)',
                  ]
                : [
                    withAlpha(ACCENT, 0.18),
                    'rgba(13,17,29,0.48)',
                    'rgba(13,17,29,0.82)',
                  ]
            }
            locations={[0, 0.48, 1]}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : (
        <>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {shape.pixel ? <PixelBackground /> : null}
            {shape.skin === 'spider' ? <SpiderBackground /> : null}
            {shape.skin === 'spider' ? <SpiderOverlay /> : null}
            {isKit(shape.skin) ? <SkinBackground /> : null}
          </View>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, opacity: 0.94 }]} pointerEvents="none" />
        </>
      )}
      <Pressable
        onPress={closeLyricsFullscreen}
        accessibilityRole="button"
        accessibilityLabel="Tam ekran şarkı sözlerini kapat"
        style={[StyleSheet.absoluteFill, { zIndex: 1 }]}
      />
      <Animated.View
        pointerEvents={hasLyrics && !fsArtCentered ? 'box-none' : 'none'}
        style={[
          StyleSheet.absoluteFill,
          {
            zIndex: 1,
            opacity: fsGlassOn ? fsLyricsCombinedOpacity : fsLyricsAnim,
            transform: [{ scale: fsLyricsScale }],
          },
        ]}
      >
        {hasLyrics ? (
          <LyricsBox
            key={lyricKey}
            lyrics={lyrics}
            position={media.position}
            fetchedAt={media.fetchedAt}
            isPlaying={media.isPlaying}
            trackKey={lyricKey}
            fullscreen
            rightPadding={fsLandscapeDock ? fsRailRight + fsRailW + 14 : 0}
            bottomPadding={fsLandscapeDock ? fsRailBottomSafe + 12 : fsBarH + fsBottomSafe + 14}
            isLandscape={r.isLandscape}
            onClose={closeLyricsFullscreen}
          />
        ) : null}
      </Animated.View>
      {fsGlassOn ? (
        <Animated.View
          pointerEvents="auto"
          onStartShouldSetResponder={() => true}
          style={[
            fsLandscapeDock
              ? {
                  position: 'absolute',
                  right: fsRailRight,
                  top: fsRailTop,
                  width: fsRailW,
                  height: fsRailH,
                }
              : {
                  position: 'absolute',
                  left: fsBarActualLeft,
                  width: fsBarWidth,
                  bottom: fsBottomSafe,
                  height: fsBarH,
                },
            {
              zIndex: 2,
              transform: [
                fsLandscapeDock
                  ? {
                      translateX: lyricsFullscreenAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [fsRailW + fsRailRight + 24, 0],
                      }),
                    }
                  : {
                      translateY: lyricsFullscreenAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [fsBarH + fsBottomSafe + 24, 0],
                      }),
                    },
              ],
            },
          ]}
        >
          <LiquidGlass
            radius={fsCardRadius}
            variant="capsule"
            isDark={!isLight}
            intensity={isLight ? 38 : GLASS.dock.blur}
            tintColor={isLight ? 'rgba(255,255,255,0.34)' : undefined}
            style={[
              { flex: 1 },
              isLight
                ? {
                    shadowColor: '#0F172A',
                    shadowOpacity: 0.14,
                    shadowRadius: 20,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 10,
                  }
                : GLASS.dock.shadow,
            ]}
            contentStyle={
              fsLandscapeDock
                ? {
                    paddingHorizontal: fsRailPadH,
                    paddingVertical: fsRailPadV,
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }
                : {
                    paddingHorizontal: fsBarPadH,
                    paddingTop: fsBarPadTop,
                    paddingBottom: fsBarPadBottom,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }
            }
          >
            {fsCardInnerContent}
          </LiquidGlass>
        </Animated.View>
      ) : (
        <View
          pointerEvents="auto"
          onStartShouldSetResponder={() => true}
          style={[
            fsLandscapeDock
              ? {
                  position: 'absolute',
                  right: fsRailRight,
                  top: fsRailTop,
                  width: fsRailW,
                  height: fsRailH,
                  paddingHorizontal: fsRailPadH,
                  paddingVertical: fsRailPadV,
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }
              : {
                  position: 'absolute',
                  left: fsBarActualLeft,
                  width: fsBarWidth,
                  bottom: fsBottomSafe,
                  height: fsBarH,
                  paddingHorizontal: fsBarPadH,
                  paddingTop: fsBarPadTop,
                  paddingBottom: fsBarPadBottom,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                },
            {
              borderRadius: fsCardRadius,
              borderWidth: 1,
              borderColor: C.hairline,
              backgroundColor: C.card,
              zIndex: 2,
              elevation: 2,
            },
          ]}
        >
          {fsCardInnerContent}
        </View>
      )}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: fsCenterX - fsLargeArtSize / 2,
          top: fsCenterY - fsLargeArtSize / 2,
          width: fsLargeArtSize,
          height: fsLargeArtSize,
          borderRadius: fsArtRadius,
          zIndex: 3,
          elevation: 6,
          opacity: fsGlassOn ? lyricsFullscreenAnim : 1,
          shadowColor: '#000',
          shadowOpacity: fsGlassOn ? 0.36 : 0.28,
          shadowRadius: fsGlassOn ? 20 : 16,
          shadowOffset: { width: 0, height: 8 },
          transform: fsGlassOn
            ? [
                { translateX: fsArtTranslateX },
                { translateY: fsArtTranslateY },
                { translateY: fsDockTranslateY },
                { scale: fsArtScale },
              ]
            : [
                { translateX: fsArtTranslateX },
                { translateY: fsArtTranslateY },
                { scale: fsArtScale },
              ],
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: fsArtRadius,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: C.key,
            borderWidth: fsGlassOn ? 0 : 1,
            borderColor: classicUi ? C.hairline : C.line,
          }}
        >
          {media.artwork ? (
            <Image source={{ uri: media.artwork }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <Ionicons name={placeholderIcon(media, false)} size={Math.round(fsLargeArtSize * 0.4)} color={ACCENT} />
          )}
          {fsGlassOn ? (
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: fsArtRadius,
                  borderWidth: 3,
                  borderColor: isLight ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.34)',
                  opacity: fsLargeRimOpacity,
                },
              ]}
            />
          ) : null}
        </View>
      </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  ) : null;

  const undoBanner = undo ? (
    <View
      style={[
        {
          position: 'absolute',
          top: 8,
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: 16,
          paddingRight: 6,
          height: 44,
          borderRadius: classicUi ? 14 : 20,
          backgroundColor: C.card,
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
          zIndex: 40,
          maxWidth: '88%',
        },
        C.isLiquidGlass && [
          {
            borderRadius: 999,
            overflow: 'hidden',
            backgroundColor: isLight ? 'rgba(248,250,255,0.88)' : 'rgba(14,18,28,0.86)',
            shadowColor: '#000000',
            shadowOpacity: isLight ? 0.22 : 0.56,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 8 },
            elevation: 12,
          },
          getLiquidGlassBorder(!isLight),
        ],
      ]}
    >
      {C.isLiquidGlass ? (
        <>
          <BlurView
            intensity={isLight ? 72 : 68}
            tint={Platform.OS === 'ios' ? (isLight ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark') : isLight ? 'light' : 'dark'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <GlassCardSheen radius={999} isDark={!isLight} />
        </>
      ) : null}
      <Text style={{ color: C.isLiquidGlass ? (isLight ? '#0f172a' : '#f8fafc') : C.title, fontSize: 13, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
        “{undo.label}” kaldırıldı
      </Text>
      <Pressable
        onPress={undoRemove}
        hitSlop={8}
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            marginLeft: 12,
            height: 32,
            paddingHorizontal: 12,
            borderRadius: C.isLiquidGlass ? 999 : classicUi ? 10 : 16,
            backgroundColor: ACCENT,
            overflow: 'hidden',
          },
          C.isLiquidGlass && {
            borderWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.85)',
            borderLeftColor: 'rgba(255,255,255,0.52)',
            borderRightColor: ACCENT,
            borderBottomColor: 'rgba(255,255,255,0.36)',
          },
        ]}
      >
        {C.isLiquidGlass ? (
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
            locations={[0, 0.48, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Ionicons name="arrow-undo" size={14} color={C.isLiquidGlass ? '#ffffff' : C.onAccent} />
        <Text style={{ color: C.isLiquidGlass ? '#ffffff' : C.onAccent, fontSize: 12.5, fontWeight: '700', marginLeft: 5 }}>Geri al</Text>
      </Pressable>
    </View>
  ) : null;

  if (classicUi) {
    const miniHasBitmap = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
    const miniGlass = Boolean(C.isLiquidGlass && !miniHasBitmap);
    const miniBlurTint =
      Platform.OS === 'ios'
        ? isLight
          ? 'systemUltraThinMaterialLight'
          : 'systemUltraThinMaterialDark'
        : isLight
          ? 'light'
          : 'dark';
    const miniArtFrame = miniGlass
      ? {
          width: 44,
          height: 44,
          borderRadius: 12,
          overflow: 'hidden',
          borderWidth: 1,
          borderTopColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.40)',
          borderLeftColor: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.26)',
          borderRightColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)',
          borderBottomColor: isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.20)',
        }
      : null;
    const miniContent = (
      <>
        <Pressable style={s.miniInfo} onPress={() => goPage('media')}>
          {miniGlass ? (
            <View style={miniArtFrame}>
              {media.artwork ? (
                <Image source={{ uri: media.artwork }} style={{ width: '100%', height: '100%', backgroundColor: C.key }} />
              ) : (
                <View style={{ flex: 1, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name={placeholderIcon(media, false)} size={22} color={ACCENT} />
                </View>
              )}
            </View>
          ) : media.artwork ? (
            <Image source={{ uri: media.artwork }} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.key }} />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.key, borderWidth: 1, borderColor: C.hairline, justifyContent: 'center', alignItems: 'center' }}>
              <Ionicons name={placeholderIcon(media, false)} size={22} color={ACCENT} />
            </View>
          )}
          <View style={{ flex: 1, marginLeft: 10, marginRight: 6 }}>
            <Text
              style={[
                { color: miniGlass ? (isLight ? '#0F172A' : '#FFFFFF') : C.title, fontSize: 14, fontWeight: '700' },
                miniGlass && !isLight && { textShadowColor: 'rgba(0,0,0,0.40)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
              ]}
              numberOfLines={1}
            >
              {media.title}
            </Text>
            <Text
              style={[
                { color: miniGlass ? (isLight ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.80)') : C.sub, fontSize: 12, marginTop: 1 },
                miniGlass && !isLight && { textShadowColor: 'rgba(0,0,0,0.34)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
              ]}
              numberOfLines={1}
            >
              {media.artist}
            </Text>
          </View>
        </Pressable>
        <RoundBtn item={B('prev', 'Önceki', 'play-skip-back')} onAction={onAction} size={36} glassCircle pressPreset="mini" style={{ marginHorizontal: 3 }} />
        <RoundBtn
          item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
          onAction={onAction}
          size={42}
          primary
          glassCircle
          pressPreset="mini"
          style={{ marginHorizontal: 4 }}
        />
        <RoundBtn item={B('next', 'Sonraki', 'play-skip-forward')} onAction={onAction} size={36} glassCircle pressPreset="mini" style={{ marginHorizontal: 3 }} />
      </>
    );
    const miniStrip = showMini ? (
      miniGlass ? (
        <View
          style={[
            {
              height: 62,
              marginHorizontal: 14,
              marginBottom: 8,
              borderRadius: 20,
            },
            isLight
              ? {
                  shadowColor: '#0F172A',
                  shadowOpacity: 0.12,
                  shadowRadius: 18,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 8,
                }
              : GLASS.card.shadow,
          ]}
        >
          <View
            style={{
              flex: 1,
              borderRadius: 20,
              overflow: 'hidden',
              paddingHorizontal: 10,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'transparent',
            }}
          >
            <BlurView
              intensity={isLight ? 38 : GLASS.card.blur}
              tint={miniBlurTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            {isLight ? (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: 'rgba(255,255,255,0.28)' },
                ]}
              />
            ) : (
              <LinearGradient
                pointerEvents="none"
                colors={GLASS.card.fillColors}
                locations={GLASS.card.fillLocations}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <LiquidGlassOverlay radius={20} isDark={!isLight} variant="capsule" />
            {miniContent}
          </View>
        </View>
      ) : (
        <View
          style={{
            height: 62,
            marginHorizontal: 14,
            marginBottom: 8,
            paddingHorizontal: 10,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: C.card,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: C.hairline,
          }}
        >
          {miniContent}
        </View>
      )
    ) : null;

    const hasClassicBitmap = Boolean(shape && (shape.pixel || shape.skin));
    const classicSpotlightActive = Boolean(C.isLiquidGlass && !hasClassicBitmap && !ytVideoId);
    const classicSpotlightBaseSize = Math.max(artSize, hVol ? Math.max(artSize, artSizeNoLyrics || artSize) : artSize);
    const fallbackSpotX = hVol
      ? r.width / 2
      : rootSafeEdges.left + classicRailFlowW + (r.isShortLandscape ? 18 : 26) + Math.max(180, artSize + 16) / 2;
    const fallbackSpotY = hVol
      ? rootSafeEdges.top + classicMediaHeaderSpacerH + 20 + Math.round(Math.max(160, safeNpH - 190) * 0.36)
      : rootSafeEdges.top + classicMediaHeaderSpacerH + safeNpH / 2;
    const validSpotlight = spotlightCenter && spotlightCenter.orientation === r.orientation ? spotlightCenter : null;
    const spotCenterX = validSpotlight ? validSpotlight.x : fallbackSpotX;
    const spotCenterY = validSpotlight ? validSpotlight.y : fallbackSpotY;

    return (
      <View style={{ flex: 1, backgroundColor: C.bg }} onTouchStart={resetDimTimer}>
        <StatusBar hidden />
        {classicSpotlightActive ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { overflow: 'hidden', opacity: isClassicCoreTab ? 1 : 0 }]}
          >
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, classicSpotlightStyle]}
            >
              <AlbumArtSpotlight
                uri={media.artwork}
                size={classicSpotlightBaseSize}
                centerX={spotCenterX}
                centerY={spotCenterY}
                bgColor={C.bg}
                accentColor={ACCENT}
                isLight={isLight}
                themeId={theme.id}
                settingsThemeId={settings.theme}
                portrait={portrait}
                screenWidth={r.width}
                screenHeight={r.height}
              />
            </Animated.View>
          </View>
        ) : null}
        {C.isLiquidGlass && !(pageKey === 'media' && !ytVideoId) ? (
          <AmbientGlassBackdrop bg={C.bg} accent={ACCENT} isLight={isLight} />
        ) : null}
        <View style={[{ flex: 1 }, rootSafePad]}>
          <View
            style={{
              flex: 1,
              flexDirection: portrait ? 'column' : 'row',
              backgroundColor: 'transparent',
            }}
          >

        {!portrait && (
          <Animated.View
            pointerEvents={overlayHomeChrome ? chromePE : 'auto'}
            onTouchStart={overlayHomeChrome ? keepHomeChromeAlive : undefined}
            style={[
              { position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: 48, flexDirection: 'row' },
              overlayHomeChrome ? chromeLeftStyle : null,
            ]}
          >
            <ClassicSidebar
              pageKey={pageKey}
              railPages={railPages}
              railLabels={settings.ui.railLabels !== false}
              onToggleLabels={handleToggleClassicRailLabels}
              onSelect={goPage}
              onNewTab={openNewTab}
              connected={connected}
              deckPages={deckPages}
              activeDeckPageId={activeDeckPageId}
              onSelectDeckPage={handleSelectDeckPage}
            />
          </Animated.View>
        )}

        <View style={{ flex: 1, flexDirection: 'column', minWidth: 0 }}>
          <Animated.View
            pointerEvents={overlayHomeChrome ? (homeChromeHidden ? 'none' : 'box-none') : 'box-none'}
            onTouchStart={overlayHomeChrome ? keepHomeChromeAlive : undefined}
            style={[
              { position: 'absolute', top: 0, left: classicRailFlowW, right: 0, zIndex: 45 },
              overlayHomeChrome ? chromeTopStyle : null,
            ]}
          >
            <ClassicHeader
              connected={connected}
              showBack={classicHeaderInfo.showBack}
              onBack={handleClassicBack}
              onSearch={pageKey === 'media' || isDeck || isMouse ? undefined : handleClassicSearch}
              searchActive={pageKey === 'search'}
              isHome={pageKey === 'home'}
              hideHomeDot={!portrait}
              isMedia={pageKey === 'media'}
              isDeck={isDeck}
              isMouse={isMouse}
              onOpenList={pageKey === 'media' && !ytVideoId ? openSpotifyList : undefined}
            />
          </Animated.View>

          <View
            style={{ flex: 1, overflow: 'hidden' }}
            onLayout={handleClassicViewportLayout}
          >
            <View
              pointerEvents={isClassicCoreTab ? 'auto' : 'none'}
              style={{ flex: 1, overflow: 'hidden', opacity: isClassicCoreTab ? 1 : 0 }}
            >
              {classicTrackW > 0 ? (
                <ClassicTrack trackWidth={classicTrackW} translateX={pageTranslateX}>
                  <ClassicHomePane
                    paneWidth={classicPaneW}
                    isActive={isClassicCoreTab && pageKey === 'home'}
                    masked={isClassicRotating && activeClassicTabIndex !== 0}
                    paddingLeft={!portrait && !autoHideEnabled ? classicRailFlowW : 0}
                    paddingBottom={portrait && !autoHideEnabled ? 84 : 0}
                    theme={theme}
                    onTouchStart={onHomeTouchStart}
                    onTouchMove={onHomeTouchMove}
                    onTouchEnd={onHomeTouchEnd}
                    stats={stats}
                    perf={perfState.data}
                    perfMissing={perfState.missing}
                    hist={hist}
                    battery={battery}
                    localBattery={localBattery}
                    batteryRefreshing={batteryRefreshing}
                    onRefreshBattery={onRefreshBattery}
                    update={updateSettings}
                    serverUrl={serverUrl}
                    recents={recents}
                    media={media}
                    hasTrack={hasTrack}
                    togglePlay={togglePlay}
                    onCmd={onCmd}
                    timer={timerInfo}
                    connected={connected}
                    settings={settings}
                    onOrderChange={onOrderChange}
                    chromeAnim={autoHideEnabled ? chromeAnim : null}
                    chromeHidden={autoHideEnabled && homeChromeHidden}
                    editBarOffset={homeEditBarOffset}
                    onEditModeChange={handleHomeEditModeChange}
                    onWidgetDragChange={handleHomeDragChange}
                    onScrollReveal={revealHomeChrome}
                  />
                  <ClassicMediaPane
                    paneWidth={classicPaneW}
                    isActive={isClassicCoreTab && pageKey === 'media'}
                    masked={isClassicRotating && activeClassicTabIndex !== 1}
                    paddingTop={classicMediaHeaderSpacerH}
                    paddingLeft={classicRailFlowW}
                    theme={theme}
                    settingsThemeId={settings.theme}
                    r={r}
                    portrait={portrait}
                    hVol={hVol}
                    mediaStageW={mediaStageW}
                    safeNpH={safeNpH}
                    artSize={artSize}
                    artSizeNoLyrics={artSizeNoLyrics}
                    lyricsSlotH={lyricsSlotH}
                    lyricsSlotGap={lyricsSlotGap}
                    lyricsLayoutAnim={lyricsLayoutAnim}
                    landPadV={landPadV}
                    media={media}
                    ytVideoId={ytVideoId}
                    ytFullscreen={ytFullscreen}
                    onToggleYtFullscreen={handleToggleYtFullscreen}
                    onMediaLayout={handleMediaLayout}
                    onAction={onAction}
                    togglePlay={togglePlay}
                    seekTo={seekTo}
                    shuffleState={Boolean(media.shuffleState)}
                    repeatState={media.repeatState || 'off'}
                    spotifyPlaybackControlsAvailable={Boolean(media.spotifyPlaybackControlsAvailable)}
                    onToggleShuffle={toggleSpotifyShuffle}
                    onCycleRepeat={cycleSpotifyRepeat}
                    serverUrl={serverUrl}
                    lyrics={lyrics}
                    lyricKey={lyricKey}
                    showInlineLyrics={showInlineLyrics}
                    lyrAnim={lyrAnim}
                    openLyricsFullscreen={openLyricsFullscreen}
                    listOpen={listOpen}
                    onCloseList={handleCloseSpotifyList}
                    refreshSpotifyList={refreshSpotifyList}
                    listLoading={listLoading}
                    selectedPlaylist={selectedPlaylist}
                    listData={listData}
                    playSpotifyTrack={playSpotifyTrack}
                    inlineSpotlight={false}
                    onSpotlightCenterChange={handleSpotlightCenterChange}
                  />
                  <ClassicDeckPane
                    paneWidth={classicPaneW}
                    isActive={isClassicCoreTab && isDeck}
                    masked={isClassicRotating && activeClassicTabIndex !== 2}
                    paddingLeft={!portrait && !autoHideEnabled ? classicRailFlowW : 0}
                    paddingBottom={portrait && (!autoHideEnabled || deckEditing) ? (showMini ? 156 : 84) : !portrait && showMini ? 78 : 0}
                    theme={theme}
                    pages={deckPages}
                    activePageId={activeDeckPageId}
                    onSelectPage={handleSelectDeckPage}
                    onChangePages={handleChangeDeckPages}
                    onExecuteSlot={handleExecuteDeckSlot}
                    onOpenSlotPicker={handleOpenDeckSlotPicker}
                    portrait={portrait}
                    editing={deckEditing}
                    onToggleEditing={handleToggleDeckEditing}
                    chromeVisible={chromeVisible}
                    onToggleChrome={toggleDeckChrome}
                    onModalOpenChange={setDeckModalOpen}
                    hasWidgetSlots={deckHasWidgetSlots}
                    renderWidgetSlot={renderDeckWidgetSlot}
                  />
                  <ClassicMousePane
                    paneWidth={classicPaneW}
                    isActive={isClassicCoreTab && isMouse}
                    masked={isClassicRotating && activeClassicTabIndex !== 3}
                    paddingLeft={!portrait && !autoHideEnabled ? classicRailFlowW : 0}
                    paddingBottom={portrait && !autoHideEnabled ? (showMini ? 156 : 84) : 0}
                    theme={theme}
                    serverUrl={serverUrl}
                    connected={connected}
                    haptics={settings.ui.haptics !== false}
                    portrait={portrait}
                    chromeVisible={chromeVisible}
                    onToggleChrome={toggleDeckChrome}
                  />
                  <ClassicPrefsPane
                    paneWidth={classicPaneW}
                    isActive={isClassicCoreTab && pageKey === 'prefs'}
                    masked={isClassicRotating && activeClassicTabIndex !== 4}
                    paddingTop={classicHeaderSpacerH}
                    paddingLeft={classicRailFlowW}
                    paddingBottom={portrait ? (showMini ? 156 : 84) : showMini ? 74 : 0}
                    theme={theme}
                    settings={settings}
                    update={updateSettings}
                    connected={connected}
                    stats={stats}
                    serverUrl={serverUrl}
                    onResetAll={resetSettings}
                    showToast={showToast}
                    onOpenOnboarding={onOpenOnboarding}
                    macrosCount={macros.length}
                    onOpenMacroStudio={handleOpenMacroStudio}
                    onStopMacro={handleStopMacro}
                  />
                </ClassicTrack>
              ) : null}
            </View>
            {!isClassicCoreTab ? (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    paddingTop: classicHeaderSpacerH,
                    paddingLeft: classicRailFlowW,
                    paddingBottom: !portrait && showMini ? 74 : 0,
                  },
                ]}
              >
                {portrait && isControlSubPage && pageKey !== 'time' && (
                  <ClassicCategoryStrip
                    categories={controlCategories}
                    activeKey={pageKey}
                    onSelect={goPage}
                    onNewTab={openNewTab}
                  />
                )}
                {renderContent()}
              </View>
            ) : null}
            {undoBanner}
            {miniStrip ? (
              <Animated.View
                pointerEvents={overlayHomeChrome ? chromePE : 'box-none'}
                onTouchStart={overlayHomeChrome ? keepHomeChromeAlive : undefined}
                style={[
                  { position: 'absolute', left: !portrait ? classicRailFlowW : 0, right: 0, bottom: portrait ? 82 : 0, zIndex: 42 },
                  overlayHomeChrome ? chromeBottomStyle : null,
                ]}
              >
                {miniStrip}
              </Animated.View>
            ) : null}
          </View>

          {portrait && (
            <Animated.View
              pointerEvents={overlayHomeChrome && homeChromeHidden ? 'none' : 'box-none'}
              onTouchStart={overlayHomeChrome ? keepHomeChromeAlive : undefined}
              style={[
                { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 45 },
                overlayHomeChrome ? chromeBottomStyle : null,
              ]}
            >
              <ClassicBottomBar
                activeKey={pageKey}
                onSelect={handleClassicBottomSelect}
                haptics={settings.ui.haptics !== false}
              />
            </Animated.View>
          )}
        </View>

          </View>
          {sharedModalsAndOverlays}
        </View>
        {lyricsFullscreenOverlay}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} onTouchStart={resetDimTimer}>
      <StatusBar hidden />
      {C.isLiquidGlass ? <AmbientGlassBackdrop bg={C.bg} accent={ACCENT} isLight={isLight} /> : null}
      {shape.pixel ? <PixelBackground /> : null}
      {shape.skin === 'spider' ? <SpiderBackground /> : null}
      {shape.skin === 'spider' ? <SpiderOverlay /> : null}
      {isKit(shape.skin) ? <SkinBackground /> : null}
      <View style={[{ flex: 1 }, rootSafePad]}>
        <View
          style={[
            s.container,
            {
              backgroundColor: 'transparent',
              flexDirection:
                lp === 'header_bar' || lp === 'top_bar'
                  ? 'column'
                  : lp === 'touchbar'
                    ? 'column-reverse'
                    : leftSide || dualMenu || popMenu || overlayMenu || scrubMenu
                      ? 'row'
                      : 'row-reverse',
            },
          ]}
        >

      {overlayMenu && menuOpen && (
        <Pressable onPress={() => setMenuOpen(false)} style={[StyleSheet.absoluteFill, { zIndex: 55, backgroundColor: 'rgba(0,0,0,0.35)' }]} />
      )}

      {lp === 'header_bar' && (
        <Animated.View
          pointerEvents={chromePE}
          onTouchStart={keepHomeChromeAlive}
          style={[
            s.rail,
            { width: '100%', height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderLeftWidth: 0, borderBottomWidth: Math.max(1, shape.bw), borderBottomColor: C.line },
            overlayHomeChrome && [{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 45 }, chromeTopStyle],
          ]}
        >
          <Pressable onPress={() => setMenuOpen((o) => !o)} style={{ flexDirection: 'row', alignItems: 'center', flex: 1, height: 44 }}>
            <Ionicons name={curPage.icon} size={22} color={ACCENT} />
            <Text style={{ color: C.title, fontSize: r.fs(16.5, 14.5, 19), fontWeight: '700', marginLeft: 10 }} numberOfLines={1}>{curPage.title}</Text>
            <Ionicons name={menuOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.sub} style={{ marginLeft: 6 }} />
          </Pressable>
        </Animated.View>
      )}

      {dualMenu && renderDual(popList.slice(0, dualHalf), 'left')}
      {dualMenu && renderDual(popList.slice(dualHalf), 'right')}

      {barMenu && (
        <Animated.View
          pointerEvents={chromePE}
          onTouchStart={keepHomeChromeAlive}
          style={[
            overlayHomeChrome
              ? [{ position: 'absolute', left: 0, right: 0, zIndex: 45 }, lp === 'top_bar' ? { top: 0 } : { bottom: 0 }, lp === 'top_bar' ? chromeTopStyle : chromeBottomStyle]
              : undefined,
          ]}
        >
          <Animated.View style={[s.rail, barStyle, slideY(lp === 'top_bar' ? -70 : 80)]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, paddingVertical: 5, alignItems: 'center' }}>
              {popList.map((p) => {
                const active = p.key === pageKey;
                return (
                  <Pressable key={p.key} onPress={() => (p.key === '__new' ? openNewTab() : goPage(p.key))} style={[s.railItem, active && s.railItemActive, barItemSt]}>
                    {active && lp === 'touchbar' && showIndicator && <View style={[s.railIndicator, { left: 14, right: 14, top: undefined, bottom: 0, width: undefined, height: 3 }]} />}
                    <Ionicons name={p.icon} size={24} color={railFg(active)} />
                    {(lp === 'top_bar' || railLabels) && (
                      <Text style={[s.railLabel, active && s.railLabelActive, lp === 'top_bar' && { marginTop: 0, marginLeft: 6 }]} numberOfLines={1}>
                        {p.title}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </Animated.View>
      )}

      {railMode && railOpen && (
        <Animated.View
          pointerEvents={chromePE}
          onTouchStart={keepHomeChromeAlive}
          style={
            overlayHomeChrome
              ? [
                  { position: 'absolute', top: lp === 'focus' ? 8 : 0, bottom: lp === 'focus' ? 8 : 0, zIndex: lp === 'focus' ? 60 : 45 },
                  leftSide ? { left: 0 } : { right: 0 },
                  leftSide ? chromeLeftStyle : chromeRightStyle,
                ]
              : undefined
          }
        >
          <Animated.View style={[s.rail, { width: railW }, overlayHomeChrome && { height: '100%' }, railExtra, overlayHomeChrome && lp === 'focus' && { position: 'relative', right: undefined, top: undefined, bottom: undefined, height: '100%' }, slideX(leftSide ? -70 : 80)]}>
            {shape.pixel ? <PixelTexture kind="wood" seed="rail" w={railW} h={380} /> : null}
            {shape.skin === 'spider' ? <SpiderTexture kind="rail" seed="rail" w={railW} h={380} /> : null}
            {isKit(shape.skin) ? <SkinTexture kind="rail" w={railW} h={380} /> : null}
            <View style={s.railTop}>
              <Pressable
                onPress={() => navTo('home')}
                style={[s.railItem, pageKey === 'home' && s.railItemActive, { marginBottom: 0, height: itemH }]}
              >
                {pageKey === 'home' && showIndicator && <View style={s.railIndicator} />}
                <Ionicons name={pageKey === 'home' ? 'home' : 'home-outline'} size={26} color={railFg(pageKey === 'home')} />
                {railLabels && (
                  <Text style={[s.railLabel, pageKey === 'home' && s.railLabelActive]} numberOfLines={1}>
                    Ana Sayfa
                  </Text>
                )}
              </Pressable>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Pressable onPress={() => setUi({ railLabels: !railLabels })} hitSlop={6} style={railBtn}>
                  <Ionicons name={railLabels ? 'grid-outline' : 'text-outline'} size={14} color={C.sub} />
                </Pressable>
                <Pressable onPress={closeRail} hitSlop={6} style={railBtn}>
                  <Ionicons name={leftSide ? 'chevron-back' : 'chevron-forward'} size={14} color={C.sub} />
                </Pressable>
              </View>
            </View>

            <ScrollView scrollEnabled={!railDrag} showsVerticalScrollIndicator={false} contentContainerStyle={s.railContent}>
              <Reorderable
                keys={railPages.map((p) => p.key)}
                onReorder={onRailReorder}
                onDragChange={setRailDrag}
                itemStyle={{ paddingBottom: 6 }}
                renderItem={(key, begin, dragging) => {
                  const p = railPages.find((x) => x.key === key);
                  if (!p) return null;
                  const active = p.key === pageKey;
                  return (
                    <Pressable
                      onPress={() => navTo(p.key)}
                      onLongPress={begin}
                      delayLongPress={350}
                      style={[
                        s.railItem,
                        active && s.railItemActive,
                        { marginBottom: 0, height: itemH },
                        dragging && { backgroundColor: railActive || C.key },
                      ]}
                    >
                      {active && showIndicator && <View style={s.railIndicator} />}
                      <Ionicons name={p.icon} size={25} color={railFg(active)} />
                      {railLabels && (
                        <Text style={[s.railLabel, active && s.railLabelActive]} numberOfLines={1}>
                          {p.title}
                        </Text>
                      )}
                    </Pressable>
                  );
                }}
              />
              <Pressable onPress={newTabNav} style={[s.railItem, { height: itemH }]}>
                <Ionicons name="add-circle-outline" size={25} color={C.sub} />
                {railLabels && <Text style={s.railLabel}>Yeni</Text>}
              </Pressable>
            </ScrollView>
          </Animated.View>
        </Animated.View>
      )}

      <View
        style={[s.main, dualMenu && !overlayHomeChrome && { paddingRight: 62 }]}
        onLayout={(e) => {
          const layout = e.nativeEvent ? e.nativeEvent.layout : null;
          if (!layout) return;
          const nw = Number.isFinite(layout.width) ? Math.round(layout.width) : 0;
          const nh = Number.isFinite(layout.height) ? Math.round(layout.height) : 0;
          if (nw <= 0 || nh <= 0) return;
          setContentW((prev) => (shouldUpdateLayoutSpan(prev, nw, 1) ? nw : prev));
          setContentH((prev) => (shouldUpdateLayoutSpan(prev, nh, 1) ? nh : prev));
        }}
      >
        <View style={[s.content, pageKey !== 'home' && s.contentPad]}>{renderContent()}</View>

        {railMode && !railOpen && (
          <Animated.View
            pointerEvents={chromePE}
            onTouchStart={keepHomeChromeAlive}
            style={[
              lp === 'focus'
                ? { position: 'absolute', right: 10, top: 10, width: 46, height: 46, borderRadius: 23, backgroundColor: C.rail, borderWidth: 1, borderColor: C.line, justifyContent: 'center', alignItems: 'center', zIndex: 30 }
                : {
                    position: 'absolute',
                    [leftSide ? 'left' : 'right']: 0,
                    top: '50%',
                    marginTop: -28,
                    width: 28,
                    height: 56,
                    [leftSide ? 'borderTopRightRadius' : 'borderTopLeftRadius']: 12,
                    [leftSide ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: 12,
                    backgroundColor: C.rail,
                    borderWidth: 1,
                    [leftSide ? 'borderLeftWidth' : 'borderRightWidth']: 0,
                    borderColor: C.line,
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: 30,
                  },
              overlayHomeChrome && (lp === 'focus' ? chromeFloatStyle : leftSide ? chromeLeftStyle : chromeRightStyle),
            ]}
          >
            <Pressable onPress={() => (overlayMenu ? setMenuOpen(true) : setUi({ railOpen: true }))} hitSlop={8} style={s.fill}>
              <Ionicons name={lp === 'focus' ? 'menu' : leftSide ? 'chevron-forward' : 'chevron-back'} size={lp === 'focus' ? 24 : 20} color={ACCENT} />
            </Pressable>
          </Animated.View>
        )}

        {popMenu && (
          <>
            {menuOpen && (
              <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 55, opacity: fade }]}>
                <Pressable onPress={() => setMenuOpen(false)} style={[StyleSheet.absoluteFill, { backgroundColor: lp === 'launcher' ? 'rgba(0,0,0,0.88)' : 'rgba(0,0,0,0.45)' }]} />
              </Animated.View>
            )}
            {!menuOpen && lp === 'launcher' && (
              <Animated.View pointerEvents={chromePE} style={[trigBase, { left: 10, top: 10 }, overlayHomeChrome && chromeFloatStyle]}>
                <Pressable onPress={() => setMenuOpen(true)} style={s.fill}><Ionicons name="apps" size={22} color={ACCENT} /></Pressable>
              </Animated.View>
            )}
            {!menuOpen && lp === 'carousel_strip' && (
              <Animated.View pointerEvents={chromePE} style={[trigBase, { right: 10, top: 10 }, overlayHomeChrome && chromeFloatStyle]}>
                <Pressable onPress={() => setMenuOpen(true)} style={s.fill}><Ionicons name="albums" size={22} color={ACCENT} /></Pressable>
              </Animated.View>
            )}
            {!menuOpen && lp === 'control_center' && (
              <Animated.View pointerEvents={chromePE} style={[trigBase, { left: 10, top: 10 }, overlayHomeChrome && chromeFloatStyle]}>
                <Pressable onPress={() => setMenuOpen(true)} style={s.fill}><Ionicons name="options" size={22} color={ACCENT} /></Pressable>
              </Animated.View>
            )}
            {!menuOpen && lp === 'bottom_sheet' && (
              <Animated.View
                pointerEvents={chromePE}
                style={[
                  { position: 'absolute', alignSelf: 'center', bottom: 0, width: 96, height: 28, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: C.card, borderWidth: 1, borderBottomWidth: 0, borderColor: C.line, justifyContent: 'center', alignItems: 'center', zIndex: 30 },
                  overlayHomeChrome && chromeBottomStyle,
                ]}
              >
                <Pressable onPress={() => setMenuOpen(true)} style={s.fill}>
                  <Ionicons name="chevron-up" size={20} color={ACCENT} />
                </Pressable>
              </Animated.View>
            )}
            {lp === 'corner_arc' && (
              <>
                {menuOpen && arcItems.map((it, i) => bubble(it, i))}
                <Animated.View
                  pointerEvents={chromePE}
                  onTouchStart={keepHomeChromeAlive}
                  {...arcPan.panHandlers}
                  style={[
                    trigBase,
                    {
                      left: 0,
                      top: 0,
                      width: TRIG,
                      height: TRIG,
                      borderRadius: TRIG / 2,
                      zIndex: 62,
                      elevation: 8,
                      opacity: overlayHomeChrome ? chromeOpacity : 1,
                      transform: overlayHomeChrome
                        ? [...arcXY.getTranslateTransform(), { scale: chromeScale }]
                        : arcXY.getTranslateTransform(),
                    },
                  ]}
                >
                  {trigIcon}
                </Animated.View>
              </>
            )}
            {lp === 'free_bubble' && (
              <>
                {menuOpen && (
                  <Animated.View
                    style={[
                      {
                        position: 'absolute',
                        left: fbLeft,
                        top: fbTop,
                        width: fbPw,
                        maxHeight: fbPh,
                        zIndex: 60,
                        backgroundColor: C.rail,
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: C.line,
                        padding: 8,
                      },
                      fx(12, 0.94),
                    ]}
                  >
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                      {popList.map((p) => popCell(p, fbCellW, 66))}
                    </ScrollView>
                  </Animated.View>
                )}
                <Animated.View
                  pointerEvents={chromePE}
                  onTouchStart={keepHomeChromeAlive}
                  {...fbPan.panHandlers}
                  style={[
                    trigBase,
                    {
                      left: 0,
                      top: 0,
                      width: TRIG,
                      height: TRIG,
                      borderRadius: TRIG / 2,
                      zIndex: 62,
                      elevation: 8,
                      opacity: overlayHomeChrome ? chromeOpacity : 1,
                      transform: overlayHomeChrome
                        ? [...fbXY.getTranslateTransform(), { scale: chromeScale }]
                        : fbXY.getTranslateTransform(),
                    },
                  ]}
                >
                  {trigIcon}
                </Animated.View>
              </>
            )}
            {lp === 'corner_stack' && (
              <>
                {menuOpen && (
                  <View pointerEvents="box-none" style={{ position: 'absolute', right: 16, bottom: 16 + TRIG + 10, top: 12, zIndex: 60, alignItems: 'flex-end' }}>
                    <ScrollView
                      ref={stackRef}
                      showsVerticalScrollIndicator={false}
                      onContentSizeChange={() => stackRef.current && stackRef.current.scrollToEnd({ animated: false })}
                      contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'flex-end', paddingBottom: 2 }}
                    >
                      {[...popList].reverse().map((q, ri) => {
                        const i = popList.length - 1 - ri;
                        const active = q.key === pageKey;
                        const a0 = Math.min(0.5, i * 0.03);
                        const prog = menuAnim.interpolate({ inputRange: [a0, a0 + 0.45], outputRange: [0, 1], extrapolateLeft: 'clamp' });
                        return (
                          <Animated.View
                            key={q.key}
                            style={{
                              marginBottom: 8,
                              marginRight: (i % 6) * 10,
                              opacity: prog.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
                              transform: [
                                { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [40 + i * 6, 0] }) },
                                { scale: prog.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
                              ],
                            }}
                          >
                            <Pressable onPress={() => popGo(q.key)} style={{ flexDirection: 'row', alignItems: 'center', maxWidth: MW - 80, minHeight: 46, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: active ? ACCENT : C.card, borderWidth: 1, borderColor: active ? ACCENT : C.line }}>
                              <Ionicons name={q.icon} size={22} color={active ? C.onAccent : C.sub} />
                              <Text style={{ flexShrink: 1, marginLeft: 10, fontSize: 14, fontWeight: '700', color: active ? C.onAccent : C.text }}>{q.title}</Text>
                            </Pressable>
                          </Animated.View>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
                <Animated.View pointerEvents={chromePE} style={[cornerTrigStyle, overlayHomeChrome && chromeFloatStyle]}>
                  <Pressable onPress={() => setMenuOpen((o) => !o)} style={s.fill}>
                    {trigIcon}
                  </Pressable>
                </Animated.View>
              </>
            )}

            {menuOpen && lp === 'launcher' && (
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, padding: 18, paddingTop: 58 }, fx(24, 0.94)]} pointerEvents="box-none">
                <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {popList.map((p) => popCell(p, portrait ? 96 : 100, 88))}
                </ScrollView>
              </Animated.View>
            )}
            {menuOpen && lp === 'bottom_sheet' && (
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '72%', zIndex: 60, backgroundColor: C.rail, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderBottomWidth: 0, borderColor: C.line, padding: 12 }, fx(320, 1)]}>
                <Pressable onPress={() => setMenuOpen(false)} style={{ alignItems: 'center', paddingBottom: 8 }}>
                  <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.sub, opacity: 0.6 }} />
                </Pressable>
                <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {popList.map((p) => popCell(p, 90, 72))}
                </ScrollView>
              </Animated.View>
            )}
            {menuOpen && lp === 'header_bar' && (
              <Animated.View style={[{ position: 'absolute', left: 8, top: 4, width: Math.min(260, MW - 16), maxHeight: '92%', zIndex: 60, backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 8 }, fx(-14, 0.96)]}>
                <ScrollView>
                  {popList.map((p) => {
                    const active = p.key === pageKey;
                    return (
                      <Pressable key={p.key} onPress={() => popGo(p.key)} style={{ flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: active ? ACCENT : 'transparent' }}>
                        <Ionicons name={p.icon} size={22} color={active ? C.onAccent : C.sub} />
                        <Text style={{ color: active ? C.onAccent : C.text, fontSize: 14, fontWeight: '600', marginLeft: 12 }} numberOfLines={1}>{p.title}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Animated.View>
            )}
            {menuOpen && lp === 'carousel_strip' && (
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, justifyContent: 'center' }, fx(28, 0.96)]} pointerEvents="box-none">
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, alignItems: 'center' }}>
                  {popList.map((p) => {
                    const active = p.key === pageKey;
                    const cw = portrait ? 104 : Math.min(126, Math.max(96, Math.floor((MW - 48) / 5.5)));
                    const ch = portrait ? 124 : Math.min(136, Math.max(104, MH - 120));
                    return (
                      <Pressable key={p.key} onPress={() => popGo(p.key)} style={{ width: cw, height: ch, marginRight: 10, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: active ? ACCENT : C.line, justifyContent: 'center', alignItems: 'center' }}>
                        <Ionicons name={p.icon} size={portrait ? 34 : 38} color={active ? ACCENT : C.sub} />
                        <Text style={{ color: C.title, fontSize: 12.5, fontWeight: '700', marginTop: 8, paddingHorizontal: 6 }} numberOfLines={1}>{p.title}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Animated.View>
            )}
            {menuOpen && lp === 'control_center' && (
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: 10,
                    top: 10,
                    right: ccStacked ? 10 : undefined,
                    maxWidth: MW - 20,
                    maxHeight: MH - 20,
                    zIndex: 60,
                    flexDirection: ccStacked ? 'column' : 'row',
                    backgroundColor: C.rail,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: C.line,
                    padding: 12,
                  },
                  fx(-24, 0.92),
                ]}
              >
                <ScrollView
                  style={ccStacked ? { maxHeight: Math.max(160, MH * 0.52) } : { width: Math.min(276, MW - 210) }}
                  contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: ccStacked ? 'center' : 'flex-start' }}
                >
                  {popList.map((p) => popCell(p, ccStacked ? 86 : 82, 66))}
                </ScrollView>
                <View
                  style={
                    ccStacked
                      ? { marginTop: 10, paddingTop: 10, alignItems: 'center', borderTopWidth: 1, borderTopColor: C.line }
                      : { width: 170, marginLeft: 8, padding: 8, justifyContent: 'center', alignItems: 'center', borderLeftWidth: 1, borderLeftColor: C.line }
                  }
                >
                  <Text style={{ color: C.title, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{media.title}</Text>
                  <Text style={{ color: C.artist, fontSize: 12, marginTop: 2, marginBottom: 10 }} numberOfLines={1}>{media.artist}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <RoundBtn item={B('prev', 'Önceki', 'play-skip-back')} onAction={onAction} size={38} />
                    <RoundBtn item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }} onAction={onAction} size={46} primary style={{ marginHorizontal: 6 }} />
                    <RoundBtn item={B('next', 'Sonraki', 'play-skip-forward')} onAction={onAction} size={38} />
                  </View>
                  <Pressable onPress={() => navTo('prefs')} style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
                    <Ionicons name="settings-outline" size={16} color={ACCENT} />
                    <Text style={{ color: C.text, fontSize: 13, fontWeight: '600', marginLeft: 6 }}>Ayarlar</Text>
                  </Pressable>
                </View>
              </Animated.View>
            )}
          </>
        )}

        {scrubMenu && (
          <>
            <Animated.View
              pointerEvents={chromePE}
              onTouchStart={keepHomeChromeAlive}
              {...scrubPan.panHandlers}
              onLayout={(e) => { scrubRef.current.h = e.nativeEvent.layout.height; }}
              style={[
                { position: 'absolute', right: 0, top: 24, bottom: showMini ? 90 : 24, width: 34, zIndex: 40, justifyContent: 'center' },
                overlayHomeChrome && chromeRightStyle,
              ]}
            >
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  right: 6,
                  top: 0,
                  bottom: 0,
                  width: scrubIdx !== null ? 14 : 10,
                  borderRadius: 7,
                  backgroundColor: C.rail,
                  borderWidth: 1,
                  borderColor: scrubIdx !== null ? ACCENT : C.line,
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 6,
                }}
              >
                {popList.map((q, i) => {
                  const isCur = q.key === pageKey;
                  const isHover = i === scrubIdx;
                  return (
                    <View
                      key={q.key}
                      style={{
                        width: isHover ? 8 : isCur ? 6 : 4,
                        height: isHover ? 8 : isCur ? 6 : 4,
                        borderRadius: 4,
                        backgroundColor: isHover || isCur ? ACCENT : C.sub,
                        opacity: isHover || isCur ? 1 : 0.65,
                      }}
                    />
                  );
                })}
              </View>
            </Animated.View>
            {scrubIdx !== null && popList[scrubIdx] ? (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  right: 46,
                  top: 0,
                  flexDirection: 'row',
                  alignItems: 'center',
                  height: 44,
                  paddingHorizontal: 14,
                  borderRadius: 22,
                  backgroundColor: C.rail,
                  borderWidth: 1.5,
                  borderColor: ACCENT,
                  zIndex: 45,
                  opacity: scrubBadge,
                  transform: [{ translateY: scrubY }, { scale: scrubBadge }],
                }}
              >
                <Ionicons name={popList[scrubIdx].icon} size={20} color={ACCENT} />
                <Text style={{ color: C.title, fontSize: 14, fontWeight: '700', marginLeft: 9 }} numberOfLines={1}>
                  {popList[scrubIdx].title}
                </Text>
              </Animated.View>
            ) : null}
          </>
        )}

        {undoBanner}

        {showMini && (
          <Animated.View
            pointerEvents={chromePE}
            onTouchStart={keepHomeChromeAlive}
            style={[
              s.mini,
              miniCompact && { height: 62, paddingHorizontal: 8 },
              C.isLiquidGlass && !(shape.pixel || shape.skin === 'spider' || isKit(shape.skin)) && [
                {
                  overflow: 'hidden',
                  backgroundColor: 'transparent',
                  borderWidth: 1,
                  borderTopColor: isLight ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.35)',
                  borderLeftColor: isLight ? 'rgba(255,255,255,0.74)' : 'rgba(255,255,255,0.22)',
                  borderRightColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)',
                  borderBottomColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.12)',
                },
                !isLight && GLASS.card.shadow,
              ],
              overlayHomeChrome && [{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 42 }, chromeBottomStyle],
            ]}
          >
            {C.isLiquidGlass && !(shape.pixel || shape.skin === 'spider' || isKit(shape.skin)) ? (
              <>
                <BlurView
                  intensity={isLight ? 48 : GLASS.card.blur}
                  tint={
                    Platform.OS === 'ios'
                      ? isLight
                        ? 'systemUltraThinMaterialLight'
                        : 'systemUltraThinMaterialDark'
                      : isLight
                        ? 'light'
                        : 'dark'
                  }
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                {isLight ? (
                  <>
                    <View
                      pointerEvents="none"
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: 'rgba(255,255,255,0.28)' },
                      ]}
                    />
                    <View
                      pointerEvents="none"
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: 'rgba(255,255,255,0.14)' },
                      ]}
                    />
                  </>
                ) : (
                  <LinearGradient
                    pointerEvents="none"
                    colors={GLASS.card.fillColors}
                    locations={GLASS.card.fillLocations}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <GlassCardSheen radius={Math.min(shape.card, 20)} isDark={!isLight} crisp />
              </>
            ) : null}
            <Pressable style={s.miniInfo} onPress={() => goPage('media')}>
              {media.artwork ? (
                <Image
                  source={{ uri: media.artwork }}
                  style={[
                    s.miniArt,
                    C.isLiquidGlass && {
                      borderWidth: 1,
                      borderTopColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.40)',
                      borderLeftColor: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.26)',
                      borderRightColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)',
                      borderBottomColor: isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.20)',
                    },
                  ]}
                />
              ) : (
                <View style={[s.miniArt, s.artworkEmpty]}>
                  <Ionicons name={placeholderIcon(media, false)} size={22} color={ACCENT} />
                </View>
              )}
              <View style={{ flex: 1, marginLeft: 10, marginRight: 6 }}>
                <Text
                  style={[
                    s.miniTitle,
                    miniCompact && { fontSize: 14 },
                    C.isLiquidGlass && {
                      color: isLight ? '#0F172A' : '#FFFFFF',
                      textShadowColor: isLight ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.40)',
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 3,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {media.title}
                </Text>
                <Text
                  style={[
                    s.miniArtist,
                    miniCompact && { fontSize: 12 },
                    C.isLiquidGlass && {
                      color: isLight ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.80)',
                      textShadowColor: isLight ? 'rgba(255,255,255,0.40)' : 'rgba(0,0,0,0.34)',
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 3,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {media.artist}
                </Text>
              </View>
            </Pressable>
            <RoundBtn item={B('prev', 'Önceki', 'play-skip-back')} onAction={onAction} size={36} glassCircle pressPreset="mini" style={{ marginHorizontal: 3 }} />
            <RoundBtn
              item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
              onAction={onAction}
              size={42}
              primary
              glassCircle
              pressPreset="mini"
              style={{ marginHorizontal: 4 }}
            />
            <RoundBtn item={B('next', 'Sonraki', 'play-skip-forward')} onAction={onAction} size={36} glassCircle pressPreset="mini" style={{ marginHorizontal: 3 }} />
          </Animated.View>
        )}

        <Animated.View
          pointerEvents="none"
          style={[s.dot, { backgroundColor: connected ? C.green : RED }, overlayHomeChrome && { opacity: chromeVisible ? chromeOpacity : 0 }]}
          accessibilityLabel={connected ? 'PC bağlı' : 'Bağlantı yok'}
        />
      </View>

      </View>

      {sharedModalsAndOverlays}
      </View>
      {lyricsFullscreenOverlay}
    </View>
  );
}

function makeStyles(base, tileH) {
  const { C, ACCENT, railActive, tileOn, shape, classicUi } = base;
  const font = fontOf(shape);
  const caps = shape.caps ? { textTransform: 'uppercase', letterSpacing: 0.4 } : null;
  const rowTiles = shape.tileLayout === 'row';
  const box = (r, o) => surface(base, r, o);
  const round = (r) => corners(shape, r);
  const railLook =
    shape.rail === 'float'
      ? { backgroundColor: C.rail, margin: 8, ...box(Math.min(shape.card, 30)) }
      : shape.rail === 'clear'
        ? { backgroundColor: 'transparent', borderLeftWidth: 1, borderLeftColor: C.line, borderStyle: 'solid' }
        : { backgroundColor: C.rail, borderLeftWidth: Math.max(1, shape.bw), borderLeftColor: C.line };

  const s = StyleSheet.create({
    container: { flex: 1, flexDirection: 'row-reverse', backgroundColor: C.bg },
    fill: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },

    rail: { width: RAIL_W, overflow: 'hidden', ...railLook },
    railContent: { paddingVertical: 12, paddingHorizontal: 10 },
    railItem: {
      height: 66,
      marginBottom: 6,
      ...round(Math.min(shape.tile, classicUi ? 10 : 22)),
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    railItemActive: { backgroundColor: shape.indicator === 'fill' ? ACCENT : railActive },
    railTop: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.line },
    railIndicator:
      shape.indicator === 'bottom'
        ? { position: 'absolute', left: 18, right: 18, bottom: 0, height: 3, borderRadius: 2, backgroundColor: ACCENT }
        : { position: 'absolute', right: 0, top: 16, bottom: 16, width: 3.5, borderRadius: 2, backgroundColor: ACCENT },
    railLabel: { color: C.sub, fontSize: shape.font ? 10 : 11.5, fontWeight: '600', marginTop: 4, paddingHorizontal: 4, ...font, ...caps },
    railLabelActive: { color: shape.indicator === 'fill' ? C.onAccent : classicUi || base.isLight ? ACCENT : '#fff' },

    main: { flex: 1 },
    dot: { position: 'absolute', top: 5, left: 5, width: 8, height: 8, borderRadius: 4, zIndex: 40, elevation: 40 },
    content: { flex: 1 },
    contentPad: { paddingTop: 8 },

    grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: GRID_PAD - shape.gap / 2, paddingBottom: classicUi ? 104 : 14 },
    gridFlat: { paddingHorizontal: GRID_PAD - shape.gap / 2, paddingBottom: classicUi ? 104 : 14 },
    tile: {
      height: rowTiles ? Math.round(tileH * 0.7) : classicUi ? Math.max(108, tileH + 4) : tileH,
      margin: shape.gap / 2,
      backgroundColor: classicUi ? C.card : C.key,
      ...box(shape.tile),
      overflow: 'hidden',
    },
    tileFill: {
      flex: 1,
      width: '100%',
      flexDirection: rowTiles ? 'row' : 'column',
      justifyContent: rowTiles ? 'flex-start' : classicUi ? 'space-between' : 'center',
      alignItems: rowTiles ? 'center' : classicUi ? 'flex-start' : 'center',
      paddingHorizontal: rowTiles ? 10 : classicUi ? 14 : 6,
      paddingVertical: classicUi && !rowTiles ? 14 : 0,
    },
    tileAccent: shape.pixel
      ? { backgroundColor: 'rgba(63,122,31,0.88)' }
      : shape.skin === 'spider'
        ? { backgroundColor: 'rgba(240,28,44,0.96)' }
        : { backgroundColor: ACCENT, borderColor: ACCENT },
    tileDanger: shape.pixel
      ? { backgroundColor: 'rgba(138,28,20,0.88)' }
      : shape.skin === 'spider'
        ? { backgroundColor: 'rgba(10,3,8,0.94)' }
        : { backgroundColor: 'rgba(255,69,58,0.12)', borderColor: 'rgba(255,69,58,0.38)' },
    tileIcon: {
      width: rowTiles ? 40 : classicUi ? 30 : tileH < 100 ? 42 : 48,
      height: rowTiles ? 40 : classicUi ? 30 : tileH < 100 ? 42 : 48,
      borderRadius: (rowTiles ? 40 : classicUi ? 30 : tileH < 100 ? 42 : 48) * shape.icon,
      justifyContent: 'center',
      alignItems: classicUi && !rowTiles ? 'flex-start' : 'center',
    },
    tileLabel: {
      color: classicUi ? C.title : C.text,
      fontSize: shape.font || shape.caps ? 11 : classicUi ? 13 : 12.5,
      fontWeight: classicUi ? '700' : '600',
      letterSpacing: classicUi ? -0.2 : 0,
      marginTop: rowTiles || classicUi ? 0 : 7,
      marginLeft: rowTiles ? 8 : 0,
      paddingHorizontal: classicUi ? 0 : 4,
      textAlign: rowTiles || classicUi ? 'left' : 'center',
      flexShrink: 1,
      ...font,
      ...caps,
    },
    repeatDot: {
      position: 'absolute',
      top: classicUi ? 14 : 8,
      right: classicUi ? 14 : 8,
      width: classicUi ? 6 : 5,
      height: classicUi ? 6 : 5,
      borderRadius: 999,
      backgroundColor: C.dim,
    },
    emptyText: { color: C.dim, fontSize: 13.5, padding: 18, textAlign: 'center', ...font },

    round: {
      backgroundColor: classicUi ? C.subtle : C.keyHi,
      borderWidth: classicUi ? 1 : Math.min(shape.bw, 2),
      borderColor: classicUi ? C.hairline : C.line,
      overflow: 'hidden',
      marginHorizontal: 5,
    },
    roundPrimary: { backgroundColor: ACCENT, borderColor: ACCENT },

    nowPlaying: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingVertical: 16,
    },
    mediaPage: {
      flex: 1,
      position: 'relative',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginHorizontal: 12,
      marginVertical: 10,
      backgroundColor: C.card,
      overflow: 'hidden',
      ...box(classicUi ? shape.card : Math.min(shape.card, 24)),
    },
    artCol: { width: 240, alignItems: 'center', justifyContent: 'center' },
    lyricsBox: { height: '100%', width: '100%', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
    lyricSide: { color: C.sub, fontSize: 11, opacity: 0.55, textAlign: 'center', width: '100%', ...font },
    lyricCur: { color: C.text, fontSize: 18, fontWeight: '800', textAlign: 'center', marginVertical: 4, width: '100%', ...font },
    lyricCurClassic: { color: C.title, fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center', marginBottom: 4, width: '100%', ...font },
    lyricNextClassic: { color: C.sub, fontSize: 13.5, lineHeight: 19, opacity: 0.62, textAlign: 'center', marginTop: 2, width: '100%', ...font },
    lyricNextDimClassic: { color: C.sub, fontSize: 13.5, lineHeight: 19, opacity: 0.42, textAlign: 'center', marginTop: 2, width: '100%', ...font },
    artworkContainer: classicUi
      ? {}
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.3,
          shadowRadius: 16,
          elevation: 8,
        },
    artwork: {
      width: 260,
      height: 260,
      ...round(classicUi ? 18 : Math.min(shape.card, 28)),
      backgroundColor: C.key,
      borderWidth: classicUi ? 1 : 0,
      borderColor: C.hairline,
    },
    artworkEmpty: { justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.line },
    npInfo: { flex: 1, marginLeft: 32, justifyContent: 'center' },
    npInfoCol: { flex: 0, marginLeft: 0, marginTop: 14, alignSelf: 'stretch' },
    nowPlayingCol: { flexDirection: 'column', justifyContent: 'center', paddingHorizontal: 14 },
    trackTitle: { color: C.title, fontSize: shape.font ? 26 : 30, fontWeight: '800', letterSpacing: -0.2, marginBottom: 4, ...font },
    trackArtist: { color: C.sub, fontSize: shape.font ? 16 : 19, fontWeight: '500', opacity: 0.9, ...font },
    progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
    progressTouch: { flex: 1, height: TOUCH_H, justifyContent: 'center', marginHorizontal: 8 },
    progressBg: { height: 5, borderRadius: shape.card === 0 ? 0 : 999, backgroundColor: C.track, overflow: 'hidden' },
    progressFill: { height: '100%', backgroundColor: ACCENT, borderRadius: shape.card === 0 ? 0 : 999 },
    thumb: {
      position: 'absolute',
      left: 0,
      top: (TOUCH_H - THUMB) / 2,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB * shape.btn,
      backgroundColor: '#fff',
      borderWidth: 1.5,
      borderColor: ACCENT,
    },
    timeSmall: { color: C.sub, fontSize: 12, minWidth: 36, textAlign: 'center', fontVariant: ['tabular-nums'] },
    progressColClassic: { width: '100%' },
    progressTouchClassic: { width: '100%', height: 38, justifyContent: 'center' },
    progressBgClassic: { height: 11, borderRadius: 999, backgroundColor: C.track, overflow: 'hidden' },
    progressFillClassic: { height: '100%', backgroundColor: C.title, borderRadius: 999 },
    thumbClassic: {
      position: 'absolute',
      left: 0,
      top: 12,
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: C.title,
    },
    progressTimeRowClassic: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: -4 },
    timeClassic: { color: C.sub, fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
    npControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 8, marginBottom: 16 },
    npBtn: { backgroundColor: 'transparent', borderWidth: 0 },
    npBtnPrimary: classicUi
      ? { backgroundColor: ACCENT, borderColor: ACCENT, marginHorizontal: 20 }
      : {
          backgroundColor: ACCENT,
          borderColor: ACCENT,
          marginHorizontal: 20,
          shadowColor: ACCENT,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.45,
          shadowRadius: 10,
          elevation: 6,
        },

    volCol: {
      alignItems: 'center',
      alignSelf: 'stretch',
      paddingVertical: 10,
      paddingHorizontal: 8,
      backgroundColor: C.card,
      ...box(classicUi ? 20 : Math.min(shape.card, 20)),
      marginRight: 16,
      justifyContent: 'space-between',
    },
    volRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      paddingVertical: classicUi ? 10 : 5,
      paddingHorizontal: classicUi ? 16 : 12,
      backgroundColor: C.card,
      ...box(classicUi ? 20 : Math.min(shape.card, 20)),
    },
    volTrackTouchHor: { flex: 1, height: 38, justifyContent: 'center' },
    volTrackBgHor: {
      height: classicUi ? 13 : 5,
      borderRadius: shape.card === 0 ? 0 : 999,
      backgroundColor: C.track,
      overflow: 'hidden',
    },
    volTrackFillHor: {
      height: '100%',
      backgroundColor: classicUi ? C.title : ACCENT,
      borderRadius: shape.card === 0 ? 0 : 999,
    },
    volThumbHor: {
      position: 'absolute',
      left: 0,
      top: 9,
      width: 20,
      height: 20,
      borderRadius: 20 * shape.btn,
      backgroundColor: '#fff',
      borderWidth: 1.5,
      borderColor: classicUi ? C.hairline : C.line,
    },
    volTrackTouchVert: {
      flex: 1,
      width: 36,
      minHeight: 110,
      alignItems: 'center',
      justifyContent: 'flex-start',
      position: 'relative',
    },
    volTrackBgVert: {
      width: classicUi ? 12 : 5,
      height: '100%',
      borderRadius: shape.card === 0 ? 0 : 999,
      backgroundColor: C.track,
      overflow: 'hidden',
      justifyContent: 'flex-end',
      position: 'absolute',
      left: (36 - (classicUi ? 12 : 5)) / 2,
      top: 0,
      bottom: 0,
    },
    volTrackFillVert: {
      width: '100%',
      backgroundColor: classicUi ? C.title : ACCENT,
      borderRadius: shape.card === 0 ? 0 : 999,
      position: 'absolute',
      bottom: 0,
    },
    volThumbVert: {
      position: 'absolute',
      width: 20,
      height: 20,
      borderRadius: 20 * shape.btn,
      backgroundColor: '#fff',
      borderWidth: 1.5,
      borderColor: classicUi ? C.hairline : C.line,
      left: (36 - 20) / 2,
      top: 0,
    },

    mini: {
      height: 62,
      marginHorizontal: GRID_PAD,
      marginBottom: 8,
      paddingHorizontal: 10,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.card,
      ...box(classicUi ? 16 : Math.min(shape.card, 18)),
    },
    miniInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
    miniArt: { width: 44, height: 44, ...round(classicUi ? 10 : Math.min(shape.tile, 12)), backgroundColor: C.key },
    miniTitle: { color: C.title, fontSize: shape.font ? 14 : 15, fontWeight: '700', ...font },
    miniArtist: { color: C.sub, fontSize: shape.font ? 11.5 : 12.5, marginTop: 1, ...font },

    timer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: GRID_PAD,
      marginTop: classicUi ? 12 : 0,
      marginBottom: 12,
      padding: 18,
      backgroundColor: C.card,
      ...box(classicUi ? shape.card : Math.min(shape.card, 22)),
    },
    timerLeft: { flex: 1 },
    timerText: { color: C.title, fontSize: 56, fontWeight: '300', fontVariant: ['tabular-nums'], ...font },
    timerSub: { color: C.sub, fontSize: 13, marginTop: 2, ...font },
    timerBtns: { alignItems: 'center', marginLeft: 14 },
    modeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 36,
      paddingHorizontal: 14,
      marginRight: 8,
      ...round(shape.card === 0 ? 0 : 999),
      backgroundColor: C.subtle,
      borderWidth: 1,
      borderColor: classicUi ? C.hairline : C.line,
    },
    modeChipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
    modeChipText: { color: C.sub, fontSize: 13, fontWeight: '600', marginLeft: 6, ...font },

    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      height: classicUi ? 46 : 44,
      marginHorizontal: GRID_PAD,
      marginBottom: classicUi ? 10 : 8,
      paddingHorizontal: classicUi ? 16 : 14,
      backgroundColor: classicUi ? C.card : C.key,
      ...box(classicUi ? 999 : Math.min(shape.tile, 16)),
    },
    searchInput: { flex: 1, color: C.text, fontSize: 15, marginLeft: 10, paddingVertical: 0, ...font },
    sectionLabel: {
      color: C.artist,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      marginHorizontal: GRID_PAD + 4,
      marginTop: 4,
      marginBottom: 4,
    },

    toast: {
      position: 'absolute',
      bottom: 84,
      alignSelf: 'center',
      backgroundColor: C.card,
      paddingHorizontal: 18,
      paddingVertical: 10,
      ...round(classicUi ? 14 : Math.min(shape.tile, 18)),
      borderWidth: 1,
      borderColor: classicUi ? C.hairline : C.line,
      maxWidth: '82%',
    },
    toastText: { color: C.title, fontSize: 13, fontWeight: '600', textAlign: 'center', ...font },
  });

  const ed = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
    head: { flexDirection: 'row', alignItems: 'center' },
    inputWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      height: 42,
      ...round(classicUi ? 12 : Math.min(shape.tile, 14)),
      backgroundColor: C.key,
      borderWidth: 1,
      borderColor: classicUi ? C.hairline : C.line,
      paddingHorizontal: 12,
      marginRight: 8,
    },
    input: { flex: 1, color: C.text, fontSize: 14.5, marginLeft: 8, paddingVertical: 0 },
    hBtn: {
      height: 40,
      paddingHorizontal: 14,
      ...round(classicUi ? 12 : Math.min(shape.tile, 14)),
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 6,
      backgroundColor: C.subtle,
      borderWidth: 1,
      borderColor: classicUi ? C.hairline : C.line,
    },
    hBtnPrimary: { backgroundColor: ACCENT, borderColor: ACCENT },
    hBtnDanger: { backgroundColor: 'rgba(255,69,58,0.14)', borderColor: 'rgba(255,69,58,0.32)' },
    hText: { color: C.text, fontSize: 13.5, fontWeight: '700' },
    catRow: { paddingVertical: 10, alignItems: 'center' },
    cat: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 36,
      paddingHorizontal: 14,
      marginRight: 8,
      ...round(shape.card === 0 ? 0 : 999),
      backgroundColor: classicUi ? C.card : C.subtle,
      borderWidth: 1,
      borderColor: classicUi ? C.hairline : C.line,
    },
    catActive: { backgroundColor: ACCENT, borderColor: ACCENT },
    catText: { color: C.sub, fontSize: 13, fontWeight: '600', marginLeft: 6 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 10 },
    tile: {
      height: 86,
      margin: 4,
      ...round(classicUi ? 14 : Math.min(shape.tile, 16)),
      backgroundColor: classicUi ? C.card : C.key,
      borderWidth: 1,
      borderColor: classicUi ? C.hairline : C.line,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 6,
    },
    tileOn: { borderWidth: 1.5, borderColor: ACCENT, backgroundColor: tileOn },
    tileLabel: { color: classicUi ? C.title : C.text, fontSize: 12.5, fontWeight: '600', marginTop: 6 },
    badge: {
      position: 'absolute',
      top: 4,
      right: 4,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: ACCENT,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    badgeText: { color: C.onAccent, fontSize: 10, fontWeight: '800' },
    arrows: { position: 'absolute', bottom: 2, left: 2, right: 2, flexDirection: 'row', justifyContent: 'space-between' },
    arrow: { width: 28, height: 22, justifyContent: 'center', alignItems: 'center' },
  });

  return { s, ed };
}

export default function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [customTabs, setCustomTabs] = useState([]);
  const [tabsLoaded, setTabsLoaded] = useState(false);
  const [macros, setMacros] = useState([]);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [localHydrated, setLocalHydrated] = useState(false);
  const [connected, setConnected] = useState(false);
  const [serverUrl, setServerUrlState] = useState(() => getServerUrl());
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const settingsRef = useRef(DEFAULT_SETTINGS);
  const customTabsRef = useRef([]);
  const macrosRef = useRef([]);
  const customDeviceNameRef = useRef('');
  const serverAssignedNameRef = useRef('');
  const activeServerKeyRef = useRef(normalizeServerUrl(getServerUrl()));
  const syncMetaByServerRef = useRef({});
  const lastSyncedServerUpdatedAtRef = useRef(0);
  const localDirtyRef = useRef(false);
  const dirtySectionsRef = useRef([]);
  const userEditedBeforeHydrateRef = useRef(false);
  const pushSeqRef = useRef(0);
  const pushInFlightRef = useRef(false);
  const pushQueuedRef = useRef(false);
  const pushTimerRef = useRef(null);
  const pullInFlightRef = useRef(false);
  const initialSyncReadyRef = useRef(false);

  const readServerSyncMeta = useCallback((serverKeyArg) => {
    const key = normalizeServerUrl(serverKeyArg || activeServerKeyRef.current);
    const entry = syncMetaByServerRef.current[key];
    if (!entry || typeof entry !== 'object') {
      return { lastSyncedServerUpdatedAt: 0, dirty: false, dirtySections: [] };
    }
    const dirty = Boolean(entry.dirty);
    return {
      lastSyncedServerUpdatedAt: Number(entry.lastSyncedServerUpdatedAt) || 0,
      dirty,
      dirtySections: dirty ? normalizeDirtySections(entry.dirtySections) : [],
    };
  }, []);

  const syncActiveServerRefs = useCallback(
    (serverKeyArg) => {
      const meta = readServerSyncMeta(serverKeyArg);
      lastSyncedServerUpdatedAtRef.current = meta.lastSyncedServerUpdatedAt;
      localDirtyRef.current = meta.dirty;
      dirtySectionsRef.current = meta.dirtySections;
    },
    [readServerSyncMeta]
  );

  const persistServerSyncMeta = useCallback((serverKeyArg, nextEntry) => {
    const key = normalizeServerUrl(serverKeyArg || activeServerKeyRef.current);
    const dirty = Boolean(nextEntry && nextEntry.dirty);
    const clean = {
      lastSyncedServerUpdatedAt: Number(nextEntry && nextEntry.lastSyncedServerUpdatedAt) || 0,
      dirty,
      dirtySections: dirty ? normalizeDirtySections(nextEntry && nextEntry.dirtySections) : [],
    };
    syncMetaByServerRef.current = {
      ...syncMetaByServerRef.current,
      [key]: clean,
    };
    if (key === activeServerKeyRef.current) {
      lastSyncedServerUpdatedAtRef.current = clean.lastSyncedServerUpdatedAt;
      localDirtyRef.current = clean.dirty;
      dirtySectionsRef.current = clean.dirtySections;
    }
    AsyncStorage.setItem(
      PROFILE_META_CACHE_KEY,
      JSON.stringify({ byServer: syncMetaByServerRef.current })
    ).catch(() => {});
  }, []);

  const markLocalDirty = useCallback(
    (sections) => {
      const key = activeServerKeyRef.current;
      const cur = readServerSyncMeta(key);
      const added = normalizeDirtySections(sections);
      const nextSections = normalizeDirtySections([
        ...cur.dirtySections,
        ...(added.length > 0 ? added : ALL_PROFILE_SECTIONS),
      ]);
      persistServerSyncMeta(key, {
        lastSyncedServerUpdatedAt: cur.lastSyncedServerUpdatedAt,
        dirty: true,
        dirtySections: nextSections,
      });
    },
    [readServerSyncMeta, persistServerSyncMeta]
  );

  useEffect(
    () =>
      subscribeServerUrl((nextUrl) => {
        const nextKey = normalizeServerUrl(nextUrl);
        setServerUrlState((prev) => {
          if (prev !== nextUrl) {
            activeServerKeyRef.current = nextKey;
            syncActiveServerRefs(nextKey);
            initialSyncReadyRef.current = false;
            serverAssignedNameRef.current = '';
            setConnected(false);
          }
          return nextUrl;
        });
      }),
    [syncActiveServerRefs]
  );

  const applyRemoteProfile = useCallback(
    (profilePayload, remoteUpdatedAt, targetServerKey) => {
      const { nextSettings, nextTabs, nextMacros } = extractDeviceProfileState(
        profilePayload,
        settingsRef.current,
        customTabsRef.current,
        macrosRef.current
      );
      settingsRef.current = nextSettings;
      customTabsRef.current = nextTabs;
      macrosRef.current = nextMacros;
      setSettings(nextSettings);
      setCustomTabs(nextTabs);
      setTabsLoaded(true);
      setMacros(nextMacros);
      setCachedMacros(nextMacros);
      setSettingsLoaded(true);

      const ver = Number(remoteUpdatedAt) || 0;
      const serverKey = normalizeServerUrl(targetServerKey || activeServerKeyRef.current);
      persistServerSyncMeta(serverKey, {
        lastSyncedServerUpdatedAt: ver,
        dirty: false,
        dirtySections: [],
      });

      AsyncStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(nextSettings)).catch(() => {});
      AsyncStorage.setItem(TABS_CACHE_KEY, JSON.stringify(nextTabs)).catch(() => {});
      AsyncStorage.setItem(MACROS_CACHE_KEY, JSON.stringify(nextMacros)).catch(() => {});
    },
    [persistServerSyncMeta]
  );

  const pushProfileNow = useCallback(
    async (source = 'mobile') => {
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      if (pushInFlightRef.current) {
        pushQueuedRef.current = true;
        return false;
      }
      pushInFlightRef.current = true;
      const seqAtStart = pushSeqRef.current;
      const targetServerKey = activeServerKeyRef.current;
      try {
        const deviceId = await ensureDeviceId();
        const meta = readServerSyncMeta(targetServerKey);
        const baseUpdatedAt = meta.lastSyncedServerUpdatedAt;
        const sectionsToPush = baseUpdatedAt > 0 && meta.dirtySections.length > 0 ? meta.dirtySections : [];
        const payload =
          sectionsToPush.length > 0
            ? buildPartialDeviceProfilePayload(
                settingsRef.current,
                customTabsRef.current,
                macrosRef.current,
                sectionsToPush
              )
            : buildDeviceProfilePayload(
                settingsRef.current,
                customTabsRef.current,
                macrosRef.current
              );
        const res = await saveDeviceProfile(payload, source, deviceId, { baseUpdatedAt });
        if (res && res.ok) {
          const savedVer = Number(res.updatedAt) || baseUpdatedAt;
          if (seqAtStart === pushSeqRef.current && activeServerKeyRef.current === targetServerKey) {
            persistServerSyncMeta(targetServerKey, {
              lastSyncedServerUpdatedAt: savedVer,
              dirty: false,
              dirtySections: [],
            });
          } else {
            const latestMeta = readServerSyncMeta(targetServerKey);
            persistServerSyncMeta(targetServerKey, {
              lastSyncedServerUpdatedAt: savedVer,
              dirty: latestMeta.dirty,
              dirtySections: latestMeta.dirtySections,
            });
            if (activeServerKeyRef.current === targetServerKey) {
              pushQueuedRef.current = true;
            }
          }
          return true;
        }
        if (res && res.status === 409) {
          const remoteVer = Number(res.updatedAt) || 0;
          const latestMeta = readServerSyncMeta(targetServerKey);
          const localDirtySections =
            latestMeta.dirtySections.length > 0 ? latestMeta.dirtySections : ALL_PROFILE_SECTIONS;

          if (res.profile && typeof res.profile === 'object' && activeServerKeyRef.current === targetServerKey) {
            const merged = mergeRemoteUntouchedProfile(
              res.profile,
              settingsRef.current,
              customTabsRef.current,
              macrosRef.current,
              localDirtySections
            );
            settingsRef.current = merged.nextSettings;
            customTabsRef.current = merged.nextTabs;
            macrosRef.current = merged.nextMacros;
            setSettings(merged.nextSettings);
            setCustomTabs(merged.nextTabs);
            setTabsLoaded(true);
            setMacros(merged.nextMacros);
            setCachedMacros(merged.nextMacros);
            setSettingsLoaded(true);
            AsyncStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(merged.nextSettings)).catch(() => {});
            AsyncStorage.setItem(TABS_CACHE_KEY, JSON.stringify(merged.nextTabs)).catch(() => {});
            AsyncStorage.setItem(MACROS_CACHE_KEY, JSON.stringify(merged.nextMacros)).catch(() => {});
          }

          if (remoteVer > 0 && activeServerKeyRef.current === targetServerKey) {
            const retryPayload = buildPartialDeviceProfilePayload(
              settingsRef.current,
              customTabsRef.current,
              macrosRef.current,
              localDirtySections
            );
            const retryRes = await saveDeviceProfile(retryPayload, source, deviceId, {
              baseUpdatedAt: remoteVer,
            });
            if (retryRes && retryRes.ok) {
              const finalVer = Number(retryRes.updatedAt) || remoteVer;
              if (seqAtStart === pushSeqRef.current && activeServerKeyRef.current === targetServerKey) {
                persistServerSyncMeta(targetServerKey, {
                  lastSyncedServerUpdatedAt: finalVer,
                  dirty: false,
                  dirtySections: [],
                });
              } else {
                const postMeta = readServerSyncMeta(targetServerKey);
                persistServerSyncMeta(targetServerKey, {
                  lastSyncedServerUpdatedAt: finalVer,
                  dirty: true,
                  dirtySections: postMeta.dirtySections,
                });
                if (activeServerKeyRef.current === targetServerKey) {
                  pushQueuedRef.current = true;
                }
              }
              return true;
            }
            const fallbackVer = Number(retryRes && retryRes.updatedAt) || remoteVer;
            persistServerSyncMeta(targetServerKey, {
              lastSyncedServerUpdatedAt: fallbackVer > 0 ? fallbackVer : latestMeta.lastSyncedServerUpdatedAt,
              dirty: true,
              dirtySections: localDirtySections,
            });
            return false;
          }

          if (remoteVer > 0) {
            persistServerSyncMeta(targetServerKey, {
              lastSyncedServerUpdatedAt: remoteVer,
              dirty: true,
              dirtySections: localDirtySections,
            });
          }
          return false;
        }
        return false;
      } finally {
        pushInFlightRef.current = false;
        if (pushQueuedRef.current) {
          pushQueuedRef.current = false;
          pushProfileNow('mobile').catch(() => {});
        }
      }
    },
    [readServerSyncMeta, persistServerSyncMeta]
  );

  const scheduleProfilePush = useCallback(
    (delayMs = 400, sections = ALL_PROFILE_SECTIONS) => {
      userEditedBeforeHydrateRef.current = true;
      pushSeqRef.current += 1;
      markLocalDirty(sections);
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
      }
      pushTimerRef.current = setTimeout(() => {
        pushTimerRef.current = null;
        pushProfileNow('mobile').catch(() => {});
      }, delayMs);
    },
    [markLocalDirty, pushProfileNow]
  );

  const pullLatestProfile = useCallback(async () => {
    if (pullInFlightRef.current || localDirtyRef.current || pushInFlightRef.current || pushTimerRef.current) {
      return;
    }
    pullInFlightRef.current = true;
    const targetServerKey = activeServerKeyRef.current;
    try {
      const deviceId = await ensureDeviceId();
      const remote = await getDeviceProfile(deviceId);
      if (
        remote &&
        remote.ok &&
        remote.updatedAt > 0 &&
        remote.profile &&
        activeServerKeyRef.current === targetServerKey &&
        !localDirtyRef.current &&
        !pushInFlightRef.current &&
        !pushTimerRef.current &&
        remote.updatedAt !== lastSyncedServerUpdatedAtRef.current
      ) {
        applyRemoteProfile(remote.profile, remote.updatedAt, targetServerKey);
      }
    } finally {
      pullInFlightRef.current = false;
    }
  }, [applyRemoteProfile]);

  useEffect(() => {
    return subscribeRemoteProfileVersion((remoteVer) => {
      if (!initialSyncReadyRef.current) return;
      if (localDirtyRef.current || pushInFlightRef.current || pushTimerRef.current) return;
      if (remoteVer > 0 && remoteVer !== lastSyncedServerUpdatedAtRef.current) {
        pullLatestProfile().catch(() => {});
      }
    });
  }, [pullLatestProfile]);

  useEffect(() => {
    let alive = true;
    (async () => {
      await ensureDeviceId();
      try {
        const [rawSettings, rawMacros, rawTabs, rawMeta, rawName] = await Promise.all([
          AsyncStorage.getItem(SETTINGS_CACHE_KEY),
          AsyncStorage.getItem(MACROS_CACHE_KEY),
          AsyncStorage.getItem(TABS_CACHE_KEY),
          AsyncStorage.getItem(PROFILE_META_CACHE_KEY),
          AsyncStorage.getItem(DEVICE_NAME_CACHE_KEY),
        ]);
        if (!alive) return;

        if (typeof rawName === 'string' && rawName.trim()) {
          customDeviceNameRef.current = rawName.trim();
        }

        if (rawMeta) {
          try {
            const parsedMeta = JSON.parse(rawMeta);
            if (parsedMeta && typeof parsedMeta === 'object') {
              const nextMap = {};
              if (parsedMeta.byServer && typeof parsedMeta.byServer === 'object' && !Array.isArray(parsedMeta.byServer)) {
                Object.keys(parsedMeta.byServer).forEach((rawKey) => {
                  const val = parsedMeta.byServer[rawKey];
                  if (!val || typeof val !== 'object') return;
                  const normKey = normalizeServerUrl(rawKey);
                  const dirty = Boolean(val.dirty);
                  nextMap[normKey] = {
                    lastSyncedServerUpdatedAt: Number(val.lastSyncedServerUpdatedAt) || 0,
                    dirty,
                    dirtySections: dirty ? normalizeDirtySections(val.dirtySections) : [],
                  };
                });
              } else if (parsedMeta.dirty) {
                const curKey = activeServerKeyRef.current;
                nextMap[curKey] = {
                  lastSyncedServerUpdatedAt: 0,
                  dirty: true,
                  dirtySections: ALL_PROFILE_SECTIONS,
                };
              }
              if (userEditedBeforeHydrateRef.current) {
                const curKey = activeServerKeyRef.current;
                const liveEntry = syncMetaByServerRef.current[curKey];
                const storedEntry = nextMap[curKey];
                if (liveEntry) {
                  nextMap[curKey] = {
                    lastSyncedServerUpdatedAt:
                      liveEntry.lastSyncedServerUpdatedAt || (storedEntry && storedEntry.lastSyncedServerUpdatedAt) || 0,
                    dirty: true,
                    dirtySections: normalizeDirtySections([
                      ...(storedEntry && storedEntry.dirty ? storedEntry.dirtySections : []),
                      ...liveEntry.dirtySections,
                    ]),
                  };
                }
              }
              syncMetaByServerRef.current = nextMap;
              syncActiveServerRefs(activeServerKeyRef.current);
            }
          } catch (_e) {}
        }

        if (!userEditedBeforeHydrateRef.current) {
          if (rawSettings) {
            try {
              const merged = mergeSettings(JSON.parse(rawSettings));
              settingsRef.current = merged;
              setSettings(merged);
            } catch (_e) {}
          }
          if (rawMacros) {
            try {
              const parsedMacros = JSON.parse(rawMacros);
              if (Array.isArray(parsedMacros)) {
                macrosRef.current = parsedMacros;
                setMacros(parsedMacros);
                setCachedMacros(parsedMacros);
              }
            } catch (_e) {}
          }
          if (rawTabs) {
            try {
              const parsedTabs = JSON.parse(rawTabs);
              if (Array.isArray(parsedTabs)) {
                customTabsRef.current = parsedTabs;
                setCustomTabs(parsedTabs);
              }
            } catch (_e) {}
          }
        }
      } catch (_e) {}

      if (!alive) return;
      setTabsLoaded(true);
      setSettingsLoaded(true);
      setLocalHydrated(true);

      const done = await getOnboardingCompleted();
      if (alive && !done) setOnboardingOpen(true);
    })();
    return () => {
      alive = false;
    };
  }, [syncActiveServerRefs]);

  useEffect(() => {
    if (!connected || !localHydrated) {
      initialSyncReadyRef.current = false;
      return undefined;
    }

    let alive = true;
    let retryTimer = null;
    let heartbeatTimer = null;

    const getRegistrationName = () =>
      customDeviceNameRef.current || serverAssignedNameRef.current || getDefaultDeviceName();

    const runInitialRegistrationAndSync = async () => {
      const deviceId = await ensureDeviceId();
      if (!alive) return;

      const reg = await registerDevice({
        deviceId,
        name: getRegistrationName(),
        platform: Platform.OS,
        screen: getDeviceScreenDimensions(),
      });
      if (!alive) return;
      if (!reg || !reg.ok) {
        retryTimer = setTimeout(runInitialRegistrationAndSync, 4000);
        return;
      }
      if (reg.device && typeof reg.device.name === 'string' && reg.device.name.trim() && !customDeviceNameRef.current) {
        serverAssignedNameRef.current = reg.device.name.trim();
      }

      const remote = await getDeviceProfile(deviceId);
      if (!alive) return;
      if (!remote || !remote.ok) {
        retryTimer = setTimeout(runInitialRegistrationAndSync, 4000);
        return;
      }

      const serverVer = Number(remote.updatedAt) || 0;
      const hasServerProfile = serverVer > 0 && Boolean(remote.profile);
      const currentServerKey = activeServerKeyRef.current;
      const meta = readServerSyncMeta(currentServerKey);

      if (!hasServerProfile) {
        await pushProfileNow('mobile');
      } else if (!meta.dirty) {
        if (serverVer !== meta.lastSyncedServerUpdatedAt) {
          applyRemoteProfile(remote.profile, serverVer, currentServerKey);
        }
      } else {
        await pushProfileNow('mobile');
      }

      if (!alive) return;
      initialSyncReadyRef.current = true;

      heartbeatTimer = setInterval(async () => {
        if (!alive) return;
        const hb = await registerDevice({
          deviceId,
          name: getRegistrationName(),
          platform: Platform.OS,
          screen: getDeviceScreenDimensions(),
        });
        if (!alive || !hb || !hb.ok) return;
        if (hb.device && typeof hb.device.name === 'string' && hb.device.name.trim() && !customDeviceNameRef.current) {
          serverAssignedNameRef.current = hb.device.name.trim();
        }
        if (localDirtyRef.current && !pushInFlightRef.current && !pushTimerRef.current) {
          pushProfileNow('mobile').catch(() => {});
          return;
        }
        const remoteVer = Number(hb.device && hb.device.updatedAt) || 0;
        if (
          remoteVer > 0 &&
          remoteVer !== lastSyncedServerUpdatedAtRef.current &&
          !localDirtyRef.current &&
          !pushInFlightRef.current &&
          !pushTimerRef.current
        ) {
          pullLatestProfile().catch(() => {});
        }
      }, HEARTBEAT_INTERVAL_MS);
    };

    runInitialRegistrationAndSync();

    return () => {
      alive = false;
      initialSyncReadyRef.current = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
    };
  }, [connected, localHydrated, serverUrl, readServerSyncMeta, applyRemoteProfile, pushProfileNow, pullLatestProfile]);

  useEffect(
    () => () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    },
    []
  );

  const updateSettings = useCallback(
    (fn) => {
      const prev = settingsRef.current;
      const next = mergeSettings(fn(prev));
      const changedSections = detectChangedSettingsSections(prev, next);
      settingsRef.current = next;
      setSettings(next);
      AsyncStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(next)).catch(() => {});
      scheduleProfilePush(450, changedSections);
    },
    [scheduleProfilePush]
  );

  const handleSaveTabs = useCallback(
    async (nextTabs) => {
      const cleanTabs = Array.isArray(nextTabs) ? nextTabs : [];
      userEditedBeforeHydrateRef.current = true;
      customTabsRef.current = cleanTabs;
      setCustomTabs(cleanTabs);
      setTabsLoaded(true);
      AsyncStorage.setItem(TABS_CACHE_KEY, JSON.stringify(cleanTabs)).catch(() => {});
      pushSeqRef.current += 1;
      markLocalDirty(['layout']);
      return pushProfileNow('mobile');
    },
    [markLocalDirty, pushProfileNow]
  );

  const handleSaveMacros = useCallback(
    async (nextMacros) => {
      const cleanList = Array.isArray(nextMacros) ? nextMacros : [];
      userEditedBeforeHydrateRef.current = true;
      macrosRef.current = cleanList;
      setMacros(cleanList);
      setCachedMacros(cleanList);
      AsyncStorage.setItem(MACROS_CACHE_KEY, JSON.stringify(cleanList)).catch(() => {});
      pushSeqRef.current += 1;
      markLocalDirty(['macros']);
      return pushProfileNow('mobile');
    },
    [markLocalDirty, pushProfileNow]
  );

  const resetSettings = useCallback(() => updateSettings(() => DEFAULT_SETTINGS), [updateSettings]);
  const openOnboarding = useCallback(() => setOnboardingOpen(true), []);
  const closeOnboarding = useCallback(() => setOnboardingOpen(false), []);

  const scheme = useColorScheme();
  const isClassicUi = Boolean(settings.ui && settings.ui.layoutProfile === 'klasik');
  const activeThemeAccent = getThemeAccentOverride(settings, settings.theme);
  const base = useMemo(
    () => buildTheme(settings.theme, activeThemeAccent, scheme, isClassicUi, settings.customBase, Boolean(settings.liquidGlass)),
    [settings.theme, activeThemeAccent, scheme, isClassicUi, settings.customBase, settings.liquidGlass]
  );
  const tileH = { compact: 90, normal: 106, large: 124 }[settings.ui.tileSize] || 106;
  const uiScale = settings.ui.scale || 1;
  const theme = useMemo(() => {
    const m = makeStyles(base, tileH);
    return { ...base, s: scaleFonts(m.s, uiScale), ed: scaleFonts(m.ed, uiScale), hapticsEnabled: settings.ui.haptics !== false };
  }, [base, tileH, uiScale, settings.ui.haptics]);

  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaProvider>
        <UiScaleProvider value={uiScale}>
          <AppInner
            settings={settings}
            updateSettings={updateSettings}
            resetSettings={resetSettings}
            settingsLoaded={settingsLoaded}
            serverUrl={serverUrl}
            onOpenOnboarding={openOnboarding}
            connected={connected}
            onConnectedChange={setConnected}
            macros={macros}
            onSaveMacros={handleSaveMacros}
            customTabs={customTabs}
            tabsLoaded={tabsLoaded}
            onSaveTabs={handleSaveTabs}
          />
          <OnboardingModal visible={onboardingOpen} onComplete={closeOnboarding} />
        </UiScaleProvider>
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}
