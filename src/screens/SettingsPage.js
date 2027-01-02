import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { Pressable } from '../components/Press';
import { LiquidGlassOverlay } from '../components/LiquidGlass';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { THEMES, THEME_IDS, buildTheme, getThemeDefaultAccent, isHex, useTheme } from '../themes/theme';
import ColorPickerModal from '../components/ColorPickerModal';
import QrScannerModal from '../components/QrScannerModal';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { SkinTexture, isKit } from '../themes/SkinKit';
import { WIDGETS, resetLayout, PROFILES, PROFILE_MAP, RAIL_PAGES, applyProfile, LAYOUT_PROFILES, getThemeAccentOverride } from '../data/settings';
import { setServerUrl, getServerToken, setServerToken } from '../utils/serverUrl';
import { fetchJson } from '../utils/api';
import { useResponsive, shouldUpdateLayoutSpan, isStaleOrientationLayout } from '../utils/responsive';

const SCtx = React.createContext(null);

const QUICK_ACCENT_COLORS = ['#8fd3ff', '#c4a3ff', '#ff8f8f', '#8fffb8'];
const QUICK_BASE_COLORS = ['#000000', '#16181d', '#0b162c', '#f4f5f8'];
const RAINBOW_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#007aff', '#af52de'];

function parseRgb(color) {
  const s = String(color || '').trim();
  const hex = /^#?([0-9a-f]{6})/i.exec(s);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return [99, 102, 241];
}

function withAlpha(color, alpha) {
  const [r, g, b] = parseRgb(color);
  return `rgba(${r},${g},${b},${alpha})`;
}

function mixWhite(color, ratio) {
  const [r, g, b] = parseRgb(color);
  const ch = (v) => Math.min(255, Math.round(v + (255 - v) * ratio));
  return `rgb(${ch(r)},${ch(g)},${ch(b)})`;
}

const UI_SCALES = [
  { v: 0.85, label: 'Çok Küçük' },
  { v: 0.92, label: 'Küçük' },
  { v: 1, label: 'Normal' },
  { v: 1.08, label: 'Büyük' },
  { v: 1.15, label: 'Çok Büyük' },
];

const SHOW_PROFILE_SETTINGS = false;

const TABS = [
  { k: 'layout', t: 'Düzen & Profil', icon: 'albums-outline' },
  { k: 'theme', t: 'Tema & Görünüm', icon: 'color-palette-outline' },
  { k: 'home', t: 'Ana Ekran & Widget’lar', icon: 'home-outline' },
  { k: 'menu', t: 'Menü & Sekmeler', icon: 'menu-outline' },
  { k: 'system', t: 'Sunucu & Sistem', icon: 'server-outline' },
];

const VISIBLE_TABS = SHOW_PROFILE_SETTINGS ? TABS : TABS.filter((x) => x.k !== 'layout');

function normalizeIpInput(raw) {
  let v = String(raw || '').trim();
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = `http://${v}`;
  v = v.replace(/\/+$/, '');
  const hostPart = v.replace(/^https?:\/\//i, '');
  if (!/:\d+$/.test(hostPart)) v = `${v}:3000`;
  return v;
}

const PREVIEWS = {
  klasik: [
    { left: 2, right: 2, top: 2, height: 5 },
    { left: 4, right: 4, top: 10, height: 11, borderRadius: 2, opacity: 0.45 },
    { left: 2, right: 2, bottom: 2, height: 5 },
  ],
  right: [{ right: 2, top: 2, bottom: 2, width: 7 }],
  left: [{ left: 2, top: 2, bottom: 2, width: 7 }],
  bottom: [{ left: 2, right: 2, bottom: 2, height: 6 }],
  top: [{ left: 2, right: 2, top: 2, height: 6 }],
  dual: [{ left: 2, top: 2, bottom: 2, width: 5 }, { right: 2, top: 2, bottom: 2, width: 5 }],
  grid: [
    { left: 8, top: 6, width: 8, height: 8 }, { left: 18, top: 6, width: 8, height: 8 }, { left: 28, top: 6, width: 8, height: 8 },
    { left: 8, top: 17, width: 8, height: 8 }, { left: 18, top: 17, width: 8, height: 8 }, { left: 28, top: 17, width: 8, height: 8 },
  ],
  arc: [
    { right: 3, bottom: 3, width: 8, height: 8, borderRadius: 4 }, { right: 15, bottom: 4, width: 5, height: 5, borderRadius: 3 },
    { right: 12, bottom: 12, width: 5, height: 5, borderRadius: 3 }, { right: 4, bottom: 15, width: 5, height: 5, borderRadius: 3 },
  ],
  sheet: [{ left: 4, right: 4, bottom: 0, height: 11, borderTopLeftRadius: 5, borderTopRightRadius: 5 }],
  header: [{ left: 2, right: 2, top: 2, height: 5 }, { left: 4, top: 9, width: 14, height: 8 }],
  strip: [{ left: 5, top: 10, width: 10, height: 13 }, { left: 17, top: 7, width: 10, height: 18 }, { left: 29, top: 10, width: 10, height: 13 }],
  panel: [{ left: 3, top: 3, width: 24, height: 17, borderRadius: 4 }],
  fab: [{ right: 3, top: 3, width: 7, height: 7, borderRadius: 4 }],
  scrub: [{ right: 2, top: 4, bottom: 4, width: 2, borderRadius: 1 }, { right: 7, top: 12, width: 12, height: 6, borderRadius: 3 }],
  cstack: [
    { right: 3, bottom: 3, width: 7, height: 7, borderRadius: 4 }, { right: 3, bottom: 12, width: 16, height: 5, borderRadius: 3 },
    { right: 7, bottom: 19, width: 14, height: 5, borderRadius: 3 }, { right: 11, bottom: 26, width: 12, height: 4, borderRadius: 2 },
  ],
  bubble: [{ left: 8, top: 6, width: 9, height: 9, borderRadius: 5 }, { left: 20, top: 10, width: 16, height: 14, borderRadius: 3 }],
};

const LayoutPreview = React.memo(function LayoutPreview({ pv, on, large = false }) {
  const { C, ACCENT } = useTheme();
  const fg = on ? ACCENT : C.sub;
  const frame = (
    <View
      style={{
        width: 46,
        height: 32,
        marginLeft: large ? 0 : 8,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: on ? ACCENT : C.hairline,
        backgroundColor: large ? C.bg : C.subtle,
        overflow: 'hidden',
        transform: large ? [{ scale: 1.75 }] : undefined,
      }}
    >
      {pv !== 'klasik' ? (
        <View style={{ position: 'absolute', left: 12, right: 12, top: 12, bottom: 12, borderRadius: 3, backgroundColor: C.subtleStrong }} />
      ) : null}
      {(PREVIEWS[pv] || PREVIEWS.right).map((r, i) => (
        <View key={i} style={[{ position: 'absolute', borderRadius: 2, backgroundColor: fg, opacity: 0.92 }, r]} />
      ))}
    </View>
  );
  if (!large) return frame;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      {frame}
    </View>
  );
});

const Card = React.memo(function Card({ icon, title, children }) {
  const { st, ACCENT, px, sp, kit, classicUi, glassOn, isLight } = React.useContext(SCtx);
  if (classicUi) {
    return (
      <View style={st.groupWrap}>
        <View style={st.groupHeader}>
          <Text style={st.groupHeaderText}>{title}</Text>
        </View>
        <View style={st.card}>
          {glassOn ? <LiquidGlassOverlay radius={20} isDark={!isLight} variant="card" /> : null}
          {children}
        </View>
      </View>
    );
  }
  return (
    <View style={[st.card, (px || sp || kit || glassOn) && { overflow: 'hidden' }]}>
      {glassOn && !px && !sp && !kit ? <LiquidGlassOverlay radius={18} isDark={!isLight} variant="card" /> : null}
      {sp ? <SpiderTexture kind="card" seed={title} w={360} h={260} /> : null}
      {kit ? <SkinTexture kind="card" w={360} h={260} /> : null}
      {px ? <PixelTexture kind="dirt" seed={title} count={70} /> : null}
      <View style={st.cardTitle}>
        <Ionicons name={icon} size={15} color={ACCENT} />
        <Text style={st.cardTitleText}>{title}</Text>
      </View>
      {children}
    </View>
  );
});

function Row({ label, sub, first, stack, dotColor, children }) {
  const { st, narrow, classicUi, glassOn } = React.useContext(SCtx);
  const dotGlowStyle = glassOn && dotColor
    ? {
        shadowColor: dotColor,
        shadowOpacity: 0.85,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 0 },
        elevation: 3,
      }
    : null;
  const vertical = !!stack && narrow;
  if (vertical) {
    return (
      <View style={[st.rowCol, first && st.rowFirst]}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: children ? 10 : 0 }}>
          {classicUi && dotColor ? <View style={[st.rowDot, dotGlowStyle, { backgroundColor: dotColor, marginTop: 6 }]} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={st.label}>{label}</Text>
            {sub ? <Text style={st.sub}>{sub}</Text> : null}
          </View>
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={[st.row, first && st.rowFirst]}>
      {classicUi && dotColor ? <View style={[st.rowDot, dotGlowStyle, { backgroundColor: dotColor }]} /> : null}
      <View style={{ flex: 1, flexShrink: 1, paddingRight: children ? 12 : 0 }}>
        <Text style={st.label}>{label}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Seg({ options, value, onChange, alignStart = false }) {
  const { st, C, classicUi } = React.useContext(SCtx);
  if (classicUi) {
    return (
      <View style={[st.segGroup, alignStart && { alignSelf: 'flex-start' }]}>
        {options.map((o) => {
          const on = o.v === value;
          return (
            <Pressable key={String(o.v)} onPress={() => onChange(o.v)} style={[st.segGroupItem, on && st.segGroupItemOn]}>
              <Text style={[st.segText, on && { color: C.onAccent }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={[st.seg, alignStart && { justifyContent: 'flex-start' }]}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable key={String(o.v)} onPress={() => onChange(o.v)} style={[st.segItem, alignStart && { marginLeft: 0, marginRight: 6 }, on && st.segItemOn]}>
            <Text style={[st.segText, on && { color: C.onAccent }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function GlassToggle({ value, onChange, accent, isLight }) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      anim.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      friction: 7,
      tension: 190,
      useNativeDriver: true,
    }).start();
  }, [value, anim]);

  const thumbX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 22],
  });
  const thumbScaleX = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.12, 1],
  });
  const onGlowOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Pressable
      onPress={() => onChange(!value)}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: Boolean(value) }}
      style={[
        gt.wrap,
        value
          ? {
              shadowColor: accent,
              shadowOpacity: isLight ? 0.38 : 0.72,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 0 },
              elevation: 6,
            }
          : {
              shadowColor: isLight ? '#0F172A' : '#000000',
              shadowOpacity: isLight ? 0.08 : 0.28,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            },
      ]}
    >
      <View
        style={[
          gt.track,
          {
            backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.10)',
            borderColor: value
              ? mixWhite(accent, 0.52)
              : isLight
                ? 'rgba(15,23,42,0.18)'
                : 'rgba(255,255,255,0.22)',
          },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: onGlowOpacity,
              backgroundColor: withAlpha(accent, isLight ? 0.84 : 0.76),
              borderRadius: 999,
            },
          ]}
        >
          <LinearGradient
            colors={[
              mixWhite(accent, 0.30),
              withAlpha(accent, 0.10),
              withAlpha(accent, 0.40),
            ]}
            locations={[0, 0.52, 1]}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <LinearGradient
          pointerEvents="none"
          colors={
            isLight
              ? ['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']
              : ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)']
          }
          locations={[0, 0.45, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={gt.trackSheen}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            gt.thumb,
            {
              transform: [{ translateX: thumbX }, { scaleX: thumbScaleX }],
            },
          ]}
        >
          <LinearGradient
            colors={['#FFFFFF', '#F1F5F9', '#CBD5E1']}
            locations={[0, 0.55, 1]}
            start={{ x: 0.3, y: 0 }}
            end={{ x: 0.7, y: 1 }}
            style={gt.thumbFill}
          />
          <View style={gt.thumbHighlight} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

const gt = StyleSheet.create({
  wrap: {
    width: 52,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
  },
  track: {
    width: 52,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.15,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  trackSheen: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 15,
  },
  thumb: {
    position: 'absolute',
    left: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 0.75,
    borderColor: 'rgba(255,255,255,0.92)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.32,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  thumbFill: {
    ...StyleSheet.absoluteFill,
  },
  thumbHighlight: {
    position: 'absolute',
    top: 3,
    left: 4,
    width: 9,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.92)',
    transform: [{ rotate: '-26deg' }],
  },
});

function Toggle({ value, onChange }) {
  const { ACCENT, C, glassOn, isLight } = React.useContext(SCtx);
  if (glassOn) {
    return <GlassToggle value={Boolean(value)} onChange={onChange} accent={ACCENT} isLight={isLight} />;
  }
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: C.track, true: ACCENT }}
      thumbColor="#ffffff"
      ios_backgroundColor={C.track}
    />
  );
}

const ThemeTile = React.memo(function ThemeTile({ id, on, isLast, scheme, st, onSelect, themeAccent, customBase, liquidGlass, classicUi, glassOn, isLight, onAccentColor, ACCENT }) {
  const preview = useMemo(
    () =>
      id === 'custom'
        ? buildTheme('custom', themeAccent, scheme, false, customBase, liquidGlass)
        : id === 'system' || liquidGlass || themeAccent
          ? buildTheme(id, themeAccent, scheme, false, null, liquidGlass)
          : THEMES[id],
    [id, themeAccent, scheme, customBase, liquidGlass]
  );
  const label = THEMES[id].name;

  if (classicUi) {
    return (
      <Pressable
        onPress={() => onSelect(id)}
        style={[st.visualCardOuter, isLast && st.visualCardLast, on && st.visualCardOuterOn]}
      >
        <View style={[st.visualCardInner, on && st.visualCardInnerOn]}>
          {glassOn ? (
            <LiquidGlassOverlay
              radius={20}
              isDark={!isLight}
              variant="card"
              accentColor={on ? ACCENT : undefined}
              active={on}
            />
          ) : null}
          <View style={st.visualPreviewStage}>
            <View
              style={[
                st.miniDeckFrame,
                { backgroundColor: preview.C.bg, borderColor: preview.C.line },
              ]}
            >
              <View style={{ flex: 1, justifyContent: 'space-between', marginRight: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={[st.miniKey, { backgroundColor: preview.C.key, borderColor: preview.C.line }]} />
                  <View style={[st.miniKey, { backgroundColor: preview.C.key, borderColor: preview.C.line }]} />
                  <View style={[st.miniKeyWide, { backgroundColor: preview.C.card, borderColor: preview.ACCENT }]} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={[st.miniKey, { backgroundColor: preview.C.key, borderColor: preview.C.line }]} />
                  <View style={[st.miniKey, { backgroundColor: preview.C.key, borderColor: preview.C.line }]} />
                  <View style={[st.miniKey, { backgroundColor: preview.C.key, borderColor: preview.C.line }]} />
                  <View style={[st.miniKey, { backgroundColor: preview.C.key, borderColor: preview.C.line }]} />
                </View>
                <View style={[st.miniBar, { backgroundColor: preview.C.card, borderColor: preview.ACCENT }]} />
              </View>
              <View style={{ width: 20, flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={[st.miniFader, { backgroundColor: preview.C.card, borderColor: preview.C.line }]}>
                  <View style={{ position: 'absolute', left: 1, right: 1, bottom: 2, height: 12, borderRadius: 2, backgroundColor: preview.ACCENT, opacity: 0.75 }} />
                </View>
                <View style={[st.miniFader, { backgroundColor: preview.C.rail, borderColor: preview.C.line }]} />
              </View>
            </View>
            {on ? (
              <View style={[st.checkBadge, { backgroundColor: ACCENT }]}>
                {glassOn ? (
                  <LinearGradient
                    pointerEvents="none"
                    colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                    locations={[0, 0.5, 1]}
                    start={{ x: 0.3, y: 0 }}
                    end={{ x: 0.7, y: 1 }}
                    style={st.checkBadgeSheen}
                  />
                ) : null}
                <Ionicons name="checkmark" size={14} color={onAccentColor} />
              </View>
            ) : null}
          </View>
          <View style={st.visualCardFooter}>
            <Text style={st.visualCardTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
              {label}
            </Text>
            {on ? (
              <View style={st.selectedPill}>
                <Text style={st.selectedPillText}>Seçili</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => onSelect(id)}
      style={[st.themeTile, { backgroundColor: preview.C.bg, borderColor: on ? preview.ACCENT : preview.C.line }, on && st.themeTileOn]}
    >
      <View style={{ flexDirection: 'row', flex: 1 }}>
        <View style={{ flex: 1, padding: 6 }}>
          <View style={{ height: 15, borderRadius: 4, backgroundColor: preview.C.key, marginBottom: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: preview.C.line }} />
          <View style={{ height: 15, borderRadius: 4, backgroundColor: preview.C.card, borderWidth: StyleSheet.hairlineWidth, borderColor: preview.C.line }} />
        </View>
        <View style={{ width: 18, backgroundColor: preview.C.rail, alignItems: 'center', paddingTop: 8, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: preview.C.line }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: preview.ACCENT }} />
        </View>
      </View>
      <Text style={[st.themeName, { color: preview.C.title, marginBottom: 5 }]} numberOfLines={1}>
        {label}
      </Text>
      {on && (
        <View style={{ position: 'absolute', top: 4, left: 4 }}>
          <Ionicons name="checkmark-circle" size={16} color={preview.ACCENT} />
        </View>
      )}
    </Pressable>
  );
});

const SettingsPage = React.memo(function SettingsPage({
  settings, update, connected, stats, serverUrl, onResetAll, showToast, onOpenOnboarding,
  macrosCount = 0, onOpenMacroStudio, onStopMacro,
}) {
  const { C, ACCENT, RED, shape, classicUi, isLight } = useTheme();
  const scheme = useColorScheme();
  const r = useResponsive();
  const edgeInsets = r.edgeInsets;
  const isLandscapeRef = useRef(r.isLandscape);
  isLandscapeRef.current = r.isLandscape;
  const usableH = Math.max(200, Math.round(r.height - edgeInsets.top - edgeInsets.bottom));
  const usableHRef = useRef(usableH);
  usableHRef.current = usableH;
  const sidebarW = classicUi && r.isLandscape
    ? (settings.ui && settings.ui.railLabels !== false ? 202 : 76) + 16
    : !classicUi && r.isLandscape && settings.ui && settings.ui.railOpen !== false
      ? 90
      : 0;
  const estimatedPaneW = Math.max(240, Math.round(r.width - edgeInsets.left - edgeInsets.right - sidebarW));
  const [containerW, setContainerW] = useState(0);
  const containerOrientRef = useRef(r.orientation);
  const [tabBarW, setTabBarW] = useState(0);
  const tabBarRef = useRef(null);
  const tabLayoutsRef = useRef({});

  const handleContainerLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nw = Number.isFinite(layout.width) ? Math.round(layout.width) : 0;
    const nh = Number.isFinite(layout.height) ? Math.round(layout.height) : 0;
    if (nw <= 0 || nh <= 0) return;
    if (isStaleOrientationLayout(nw, nh, isLandscapeRef.current)) return;
    containerOrientRef.current = isLandscapeRef.current ? 'landscape' : 'portrait';
    setContainerW((prev) => (shouldUpdateLayoutSpan(prev, nw, 1) ? nw : prev));
  }, []);

  const handleTabBarLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nw = Number.isFinite(layout.width) ? Math.round(layout.width) : 0;
    if (nw <= 0) return;
    if (isStaleOrientationLayout(nw, usableHRef.current, isLandscapeRef.current)) return;
    setTabBarW((prev) => (shouldUpdateLayoutSpan(prev, nw, 1) ? nw : prev));
  }, []);

  const paneW = containerW > 0 && containerOrientRef.current === r.orientation ? containerW : estimatedPaneW;
  const slim = paneW < 680;
  const narrow = paneW < 520;
  const px = !!(shape && shape.pixel);
  const sp = !!(shape && shape.skin === 'spider');
  const kit = !!(shape && isKit(shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !px && !sp && !kit);
  const R = (n) => (px ? 0 : n);
  const F = px ? { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' } : null;

  const [ipInput, setIpInput] = useState(serverUrl || '');
  const [tokenInput, setTokenInput] = useState(() => getServerToken() || '');
  const [qrOpen, setQrOpen] = useState(false);
  const [cityQ, setCityQ] = useState('');
  const [cityRes, setCityRes] = useState([]);
  const [searching, setSearching] = useState(false);
  const [ping, setPing] = useState(null);
  const [tab, setTab] = useState(VISIBLE_TABS[0].k);
  const activeTab = VISIBLE_TABS.some((x) => x.k === tab) ? tab : VISIBLE_TABS[0].k;
  const [pickerTarget, setPickerTarget] = useState(null);
  const searchCtrlRef = useRef(null);
  const pingCtrlRef = useRef(null);

  useEffect(() => {
    setIpInput(serverUrl || '');
  }, [serverUrl]);

  useEffect(() => {
    if (settings.theme !== 'custom' && pickerTarget === 'base') {
      setPickerTarget(null);
    }
  }, [settings.theme, pickerTarget]);

  useEffect(
    () => () => {
      if (searchCtrlRef.current) searchCtrlRef.current.abort();
      if (pingCtrlRef.current) pingCtrlRef.current.abort();
    },
    []
  );

  const safeBottom = edgeInsets && edgeInsets.bottom ? edgeInsets.bottom : 0;
  const portraitBottomPad = classicUi
    ? r.isPortrait
      ? 32
      : 24
    : Math.max(32, safeBottom + 16);

  useEffect(() => {
    if (!tabBarRef.current || tabBarW <= 0) return;
    const item = tabLayoutsRef.current[activeTab];
    if (!item) return;
    const targetX = Math.max(0, Math.round(item.x + item.w / 2 - tabBarW / 2));
    tabBarRef.current.scrollTo({ x: targetX, animated: false });
  }, [tabBarW, activeTab]);

  const st = useMemo(
    () =>
      StyleSheet.create({
        scroll: {
          paddingHorizontal: classicUi ? 16 : r.isCompact ? 10 : 12,
          paddingTop: classicUi ? 8 : r.isCompact ? 10 : 12,
          paddingBottom: portraitBottomPad,
        },
        groupWrap: { marginBottom: 22 },
        groupHeader: {
          flexDirection: 'row',
          alignItems: 'center',
          marginLeft: 4,
          marginBottom: 10,
        },
        groupHeaderText: {
          color: C.sub,
          fontSize: r.fs(11, 10.5, 12.5),
          fontWeight: '700',
          letterSpacing: 1,
          textTransform: 'uppercase',
        },
        card: {
          backgroundColor: glassOn
            ? (isLight ? 'rgba(255,255,255,0.30)' : 'rgba(14,18,28,0.30)')
            : C.card,
          borderRadius: classicUi ? 20 : R(18),
          borderWidth: glassOn ? 0 : 1,
          borderColor: classicUi ? C.hairline : C.line,
          paddingHorizontal: classicUi ? 16 : r.isCompact ? 13 : 16,
          paddingTop: classicUi ? 2 : 12,
          paddingBottom: classicUi ? 2 : 6,
          marginBottom: classicUi ? 0 : 12,
          overflow: classicUi || glassOn ? 'hidden' : undefined,
          ...(glassOn
            ? {
                shadowColor: isLight ? '#0F172A' : '#000000',
                shadowOpacity: isLight ? 0.08 : 0.36,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 6 },
                elevation: 5,
              }
            : null),
          ...(classicUi && isLight && !glassOn
            ? {
                shadowColor: '#0F172A',
                shadowOpacity: 0.04,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 2 },
                elevation: 1,
              }
            : null),
          ...(px ? { borderWidth: 3, borderTopWidth: 7, borderTopColor: '#5aa02c', borderLeftColor: '#8a5a33', borderRightColor: '#3a2412', borderBottomColor: '#24150a' } : null),
          ...(sp ? { borderWidth: 2, borderColor: '#02040c', borderTopWidth: 4, borderTopColor: '#e8222f', borderBottomWidth: 3, borderBottomColor: '#1d46c8' } : null),
        },
        cardTitle: {
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 4,
        },
        cardTitleText: { ...F, color: ACCENT, fontSize: r.fs(11.5, 10.5, 13), fontWeight: '800', letterSpacing: 0.9, marginLeft: 8 },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: classicUi ? 54 : undefined,
          paddingVertical: classicUi ? 13 : 10,
          borderTopWidth: classicUi ? 1 : StyleSheet.hairlineWidth,
          borderTopColor: classicUi ? C.hairline : C.line,
        },
        rowFirst: { borderTopWidth: 0 },
        rowCol: {
          minHeight: classicUi ? 54 : undefined,
          paddingVertical: classicUi ? 13 : 10,
          borderTopWidth: classicUi ? 1 : StyleSheet.hairlineWidth,
          borderTopColor: classicUi ? C.hairline : C.line,
        },
        rowDot: {
          width: 9,
          height: 9,
          borderRadius: 4.5,
          marginRight: 12,
        },
        label: {
          ...F,
          color: classicUi ? C.title : C.text,
          fontSize: classicUi ? r.fs(14.5, 13.5, 16) : r.fs(14, 13, 15.5),
          fontWeight: classicUi ? '700' : '600',
        },
        sub: {
          ...F,
          color: C.artist,
          fontSize: r.fs(12, 11, 13.5),
          lineHeight: Math.round(r.fs(12, 11, 13.5) * 1.4),
          marginTop: 2,
        },
        seg: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1 },
        segItem: {
          paddingHorizontal: 13,
          minHeight: 36,
          justifyContent: 'center',
          borderRadius: R(12),
          marginLeft: 6,
          marginVertical: 2,
          backgroundColor: C.subtle,
        },
        segItemOn: { backgroundColor: ACCENT },
        segGroup: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          backgroundColor: C.subtle,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: C.hairline,
          padding: 3,
        },
        segGroupItem: {
          paddingHorizontal: 13,
          minHeight: 34,
          justifyContent: 'center',
          borderRadius: 11,
          margin: 1,
        },
        segGroupItemOn: {
          backgroundColor: ACCENT,
        },
        segText: { ...F, color: C.sub, fontSize: r.fs(12.5, 11.5, 14), fontWeight: '700' },
        themeGrid: { paddingTop: 10, paddingBottom: 10, paddingRight: 8 },
        themeTile: {
          width: 96,
          height: 66,
          borderRadius: R(12),
          marginRight: 8,
          borderWidth: 1.5,
          overflow: 'hidden',
        },
        themeTileOn: { borderWidth: 2, borderColor: ACCENT },
        themeName: { fontSize: 11, fontWeight: '700', marginTop: 3, marginLeft: 7 },
        carouselScroll: {
          marginHorizontal: -16,
          marginBottom: 8,
        },
        carouselContent: {
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: 18,
          alignItems: 'stretch',
        },
        visualCardOuter: {
          width: 176,
          borderRadius: 20,
          marginRight: 12,
          ...(glassOn
            ? {
                shadowColor: isLight ? '#0F172A' : '#000000',
                shadowOpacity: isLight ? 0.08 : 0.42,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 6 },
                elevation: 5,
              }
            : isLight
              ? {
                  shadowColor: '#0F172A',
                  shadowOpacity: 0.04,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 1,
                }
              : null),
        },
        visualCardLast: {
          marginRight: 0,
        },
        visualCardOuterOn: glassOn
          ? {
              shadowColor: ACCENT,
              shadowOpacity: isLight ? 0.44 : 0.88,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 0 },
              elevation: 12,
            }
          : {
              shadowColor: ACCENT,
              shadowOpacity: isLight ? 0.14 : 0.24,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 3 },
              elevation: 3,
            },
        visualCardInner: {
          flex: 1,
          borderRadius: 20,
          backgroundColor: glassOn ? (isLight ? 'rgba(255,255,255,0.30)' : 'rgba(14,18,28,0.32)') : C.card,
          borderWidth: glassOn ? 0 : 1,
          borderColor: C.hairline,
          overflow: 'hidden',
        },
        visualCardInnerOn: glassOn
          ? {
              borderWidth: 1.5,
              borderColor: mixWhite(ACCENT, 0.48),
              backgroundColor: withAlpha(ACCENT, isLight ? 0.16 : 0.22),
            }
          : {
              borderWidth: 2,
              borderColor: ACCENT,
            },
        selectedTopRim: {
          position: 'absolute',
          top: 0,
          left: 14,
          right: 14,
          height: 1.75,
          zIndex: 2,
        },
        visualPreviewStage: {
          height: 104,
          padding: 12,
          backgroundColor: glassOn ? 'transparent' : C.subtle,
          justifyContent: 'center',
        },
        visualPreviewStageCompact: {
          height: 92,
          padding: 12,
          backgroundColor: glassOn ? 'transparent' : C.subtle,
          justifyContent: 'center',
          alignItems: 'center',
        },
        miniDeckFrame: {
          flex: 1,
          borderRadius: 12,
          borderWidth: 1,
          padding: 8,
          flexDirection: 'row',
          overflow: 'hidden',
        },
        miniKey: {
          width: 14,
          height: 14,
          borderRadius: 4,
          borderWidth: StyleSheet.hairlineWidth,
        },
        miniKeyWide: {
          width: 32,
          height: 14,
          borderRadius: 4,
          borderWidth: 1,
        },
        miniBar: {
          height: 14,
          borderRadius: 5,
          borderWidth: 1,
        },
        miniFader: {
          width: 8,
          flex: 1,
          borderRadius: 4,
          borderWidth: StyleSheet.hairlineWidth,
          overflow: 'hidden',
        },
        checkBadge: {
          position: 'absolute',
          top: 8,
          right: 8,
          width: 24,
          height: 24,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          ...(glassOn
            ? {
                borderWidth: 1.25,
                borderColor: mixWhite(ACCENT, 0.62),
                shadowColor: ACCENT,
                shadowOpacity: 0.85,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 0 },
                elevation: 6,
              }
            : null),
        },
        checkBadgeSheen: {
          ...StyleSheet.absoluteFill,
          borderRadius: 12,
        },
        visualCardFooter: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 12,
          paddingVertical: 11,
          backgroundColor: glassOn ? 'transparent' : C.card,
          borderTopWidth: 1,
          borderTopColor: C.hairline,
        },
        visualCardFooterCol: {
          flex: 1,
          paddingHorizontal: 12,
          paddingVertical: 11,
          backgroundColor: glassOn ? 'transparent' : C.card,
          borderTopWidth: 1,
          borderTopColor: C.hairline,
        },
        visualCardFooterTop: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        },
        visualCardTitle: {
          color: C.title,
          fontSize: r.fs(13.5, 12, 14.5),
          fontWeight: '700',
          flex: 1,
          flexShrink: 1,
          marginRight: 6,
        },
        visualCardDesc: {
          color: C.artist,
          fontSize: r.fs(11.5, 10.5, 12.5),
          lineHeight: 15,
          marginTop: 4,
        },
        selectedPill: {
          flexShrink: 0,
          paddingHorizontal: 9,
          paddingVertical: 3,
          borderRadius: 999,
          backgroundColor: glassOn ? withAlpha(ACCENT, isLight ? 0.20 : 0.34) : C.subtleStrong,
          borderWidth: 1,
          borderColor: glassOn ? mixWhite(ACCENT, 0.60) : C.hairline,
          ...(glassOn
            ? {
                shadowColor: ACCENT,
                shadowOpacity: isLight ? 0.34 : 0.78,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 0 },
                elevation: 6,
              }
            : null),
        },
        selectedPillText: {
          color: glassOn ? (isLight ? ACCENT : '#FFFFFF') : C.sub,
          fontSize: 10.5,
          fontWeight: '700',
        },
        profileVisualBox: {
          width: 48,
          height: 48,
          borderRadius: 15,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: C.card,
          borderWidth: 1,
          borderColor: C.hairline,
        },
        colorOrbsWrap: {
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 0,
        },
        colorOrbRing: {
          width: 30,
          height: 30,
          borderRadius: 15,
          marginLeft: 4,
          borderWidth: 2,
          borderColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        },
        colorOrbCore: {
          width: 22,
          height: 22,
          borderRadius: 11,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.28)',
        },
        orbSpecularDot: {
          position: 'absolute',
          top: 2.5,
          left: 3.5,
          width: 7.5,
          height: 4,
          borderRadius: 3,
          backgroundColor: 'rgba(255,255,255,0.78)',
          transform: [{ rotate: '-28deg' }],
        },
        accentSectionHeader: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 10,
        },
        accentStatusPill: {
          flexShrink: 0,
          paddingHorizontal: 9,
          paddingVertical: 3,
          borderRadius: 999,
          backgroundColor: glassOn ? withAlpha(ACCENT, isLight ? 0.16 : 0.24) : C.subtleStrong,
          borderWidth: 1,
          borderColor: glassOn ? withAlpha(ACCENT, isLight ? 0.42 : 0.56) : C.hairline,
        },
        accentStatusText: {
          ...F,
          color: glassOn ? (isLight ? ACCENT : '#FFFFFF') : C.sub,
          fontSize: 10.5,
          fontWeight: '700',
        },
        accentControlsWrap: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
        },
        accentActionChip: {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 34,
          paddingLeft: 7,
          paddingRight: 11,
          borderRadius: classicUi || glassOn ? 999 : R(10),
          marginRight: 8,
          marginBottom: 6,
          backgroundColor: glassOn
            ? (isLight ? 'rgba(255,255,255,0.32)' : 'rgba(14,18,28,0.34)')
            : C.subtle,
          borderWidth: glassOn ? 0 : 1,
          borderColor: classicUi ? C.hairline : C.line,
          overflow: glassOn ? 'hidden' : 'visible',
        },
        accentActionChipOn: {
          borderColor: ACCENT,
          borderWidth: glassOn ? 0 : 1.5,
          backgroundColor: glassOn ? withAlpha(ACCENT, isLight ? 0.16 : 0.24) : C.accentSoft,
          ...(glassOn
            ? {
                shadowColor: ACCENT,
                shadowOpacity: isLight ? 0.26 : 0.55,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 0 },
                elevation: 4,
              }
            : null),
        },
        accentChipSwatch: {
          width: 18,
          height: 18,
          borderRadius: 9,
          marginRight: 7,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.28)',
        },
        accentChipLabel: {
          ...F,
          color: classicUi ? C.title : C.text,
          fontSize: r.fs(12, 11, 13.5),
          fontWeight: '700',
        },
        accentPresetOrb: {
          width: 32,
          height: 32,
          borderRadius: 16,
          marginRight: 6,
          marginBottom: 6,
          borderWidth: 1.75,
          borderColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        },
        input: {
          flex: 1,
          height: classicUi ? 44 : 42,
          borderRadius: classicUi ? 14 : R(12),
          backgroundColor: classicUi ? C.subtle : C.key,
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
          color: classicUi ? C.title : C.text,
          paddingHorizontal: classicUi ? 14 : 12,
          fontSize: r.fs(14, 13, 15.5),
        },
        btn: {
          minHeight: classicUi ? 42 : 40,
          paddingHorizontal: classicUi ? 16 : 15,
          borderRadius: classicUi ? 14 : R(12),
          justifyContent: 'center',
          alignItems: 'center',
          marginLeft: 8,
          backgroundColor: C.subtle,
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
        },
        btnPrimary: { backgroundColor: ACCENT, borderColor: ACCENT },
        btnDanger: { backgroundColor: 'rgba(255,69,58,0.14)', borderColor: 'rgba(255,69,58,0.32)' },
        btnText: { ...F, color: classicUi ? C.title : C.text, fontSize: r.fs(13.5, 12.5, 15), fontWeight: '700' },
        cityRow: { paddingVertical: 12, borderTopWidth: classicUi ? 1 : StyleSheet.hairlineWidth, borderTopColor: classicUi ? C.hairline : C.line },
        dot: { width: 9, height: 9, borderRadius: R(5), marginRight: 8 },
        chipWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 6, paddingBottom: 12 },
        chip: {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 36,
          paddingHorizontal: 13,
          borderRadius: classicUi ? 999 : R(10),
          marginRight: 8,
          marginBottom: 8,
          backgroundColor: C.subtle,
          borderWidth: classicUi ? 1 : 0,
          borderColor: C.hairline,
        },
        chipOn: { backgroundColor: ACCENT, borderColor: ACCENT },
        profWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 10, paddingBottom: 8 },
        profTile: {
          width: slim ? '100%' : '48.5%',
          minHeight: 72,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderRadius: R(11),
          borderWidth: 1,
          borderColor: C.line,
          backgroundColor: C.subtle,
          marginRight: slim ? 0 : '1.5%',
          marginBottom: 10,
        },
        profTileOn: { borderColor: ACCENT, borderWidth: 1.5, backgroundColor: C.subtleStrong },
        profIcon: { width: 38, height: 38, borderRadius: R(10), justifyContent: 'center', alignItems: 'center', backgroundColor: C.key, marginRight: 10 },
        profTitle: { ...F, color: C.title, fontSize: r.fs(14, 13, 15.5), lineHeight: 18, fontWeight: '700', flexShrink: 1 },
        profDesc: { ...F, color: C.artist, fontSize: r.fs(11.5, 10.5, 13), lineHeight: 15, marginTop: 2, flexShrink: 1 },
        profSel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginTop: 3 },
        tabBar: {
          flexGrow: 0,
          borderBottomWidth: classicUi || glassOn ? 0 : 1,
          borderBottomColor: C.line,
          backgroundColor: classicUi || glassOn ? 'transparent' : C.rail,
        },
        tabBarIn: {
          paddingHorizontal: classicUi ? 16 : 12,
          paddingTop: classicUi ? 12 : 8,
          paddingBottom: classicUi ? 14 : 8,
          alignItems: 'center',
        },
        tabBtn: {
          flexDirection: 'row',
          alignItems: 'center',
          height: classicUi ? 38 : 36,
          paddingHorizontal: classicUi ? 16 : 14,
          borderRadius: classicUi || glassOn ? 999 : R(10),
          marginRight: 8,
          backgroundColor: glassOn
            ? (isLight ? 'rgba(255,255,255,0.30)' : 'rgba(14,18,28,0.32)')
            : classicUi
              ? C.card
              : C.subtle,
          borderWidth: glassOn ? 0 : classicUi ? 1 : 0,
          borderColor: C.hairline,
          overflow: glassOn ? 'hidden' : 'visible',
          ...(glassOn
            ? {
                shadowColor: isLight ? '#0F172A' : '#000000',
                shadowOpacity: isLight ? 0.06 : 0.34,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 4 },
                elevation: 4,
              }
            : null),
        },
        tabBtnOn: {
          backgroundColor: glassOn ? withAlpha(ACCENT, isLight ? 0.84 : 0.78) : ACCENT,
          borderColor: glassOn ? mixWhite(ACCENT, 0.56) : ACCENT,
          ...(glassOn ? { borderWidth: 1 } : null),
          ...(classicUi || glassOn
            ? {
                shadowColor: ACCENT,
                shadowOpacity: isLight ? 0.42 : 0.78,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 2 },
                elevation: 10,
              }
            : null),
        },
        tabText: { ...F, color: C.sub, fontSize: r.fs(13, 12, 14), fontWeight: '700', marginLeft: 7 },
        chipText: { ...F, color: classicUi ? C.title : C.text, fontSize: r.fs(12.5, 11.5, 14), fontWeight: '600', marginLeft: 6 },
      }),
    [C, ACCENT, px, sp, classicUi, glassOn, isLight, slim, r, portraitBottomPad]
  );

  const set = useCallback((k, v) => update((p) => ({ ...p, [k]: v })), [update]);
  const setIn = useCallback((k, sub) => update((p) => ({ ...p, [k]: { ...p[k], ...sub } })), [update]);

  const saveServerIp = useCallback(async () => {
    const normalized = normalizeIpInput(ipInput);
    if (!normalized) {
      showToast('Geçerli bir IP veya adres girin');
      return;
    }
    setIpInput(normalized);
    await setServerUrl(normalized);
    showToast(`Sunucu adresi: ${normalized}`);
  }, [ipInput, showToast]);

  const handleQrScanned = useCallback(
    async ({ url, token }) => {
      const savedUrl = await setServerUrl(url);
      await setServerToken(token);
      setIpInput(savedUrl);
      setTokenInput(getServerToken() || '');
      setQrOpen(false);
      showToast('Sunucu ve token QR ile kaydedildi.');
    },
    [showToast]
  );

  const saveServerTokenValue = useCallback(async () => {
    const saved = await setServerToken(tokenInput);
    setTokenInput(getServerToken() || '');
    showToast(saved ? 'Sunucu tokenı kaydedildi' : 'Sunucu tokenı temizlendi');
  }, [tokenInput, showToast]);

  const searchCity = useCallback(async () => {
    const q = cityQ.trim();
    if (!q) return;
    if (searchCtrlRef.current) searchCtrlRef.current.abort();
    const ctrl = new AbortController();
    searchCtrlRef.current = ctrl;
    const to = setTimeout(() => ctrl.abort(), 7000);
    setSearching(true);
    try {
      const resp = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=tr&format=json`,
        { signal: ctrl.signal }
      );
      const j = await resp.json();
      if (searchCtrlRef.current !== ctrl) return;
      setCityRes(j.results || []);
      if (!j.results || j.results.length === 0) showToast('Şehir bulunamadı');
    } catch (e) {
      if (e && e.name !== 'AbortError') showToast('Arama başarısız: internet bağlantınızı kontrol edin');
    } finally {
      clearTimeout(to);
      if (searchCtrlRef.current === ctrl) {
        searchCtrlRef.current = null;
        setSearching(false);
      }
    }
  }, [cityQ, showToast]);

  const pickCity = useCallback(
    (c) => {
      setIn('weather', { city: c.name, lat: c.latitude, lon: c.longitude });
      setCityRes([]);
      setCityQ('');
      showToast(`Konum: ${c.name}`);
    },
    [setIn, showToast]
  );

  const testConn = useCallback(async () => {
    if (pingCtrlRef.current) pingCtrlRef.current.abort();
    const ctrl = new AbortController();
    pingCtrlRef.current = ctrl;
    setPing('…');
    const t0 = Date.now();
    try {
      const { ok } = await fetchJson('/stats', { timeout: 3500, signal: ctrl.signal });
      if (pingCtrlRef.current === ctrl) setPing(ok ? `${Date.now() - t0} ms` : 'Ulaşılamıyor');
    } catch (e) {
      if (pingCtrlRef.current === ctrl && (!e || e.name !== 'AbortError')) setPing('Ulaşılamıyor');
    } finally {
      if (pingCtrlRef.current === ctrl) pingCtrlRef.current = null;
    }
  }, []);

  const confirmReset = useCallback(
    () =>
      Alert.alert('Ayarları sıfırla', 'Tema, widget düzeni ve tüm tercihler varsayılana dönsün mü? (Özel sekmeleriniz silinmez.)', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sıfırla', style: 'destructive', onPress: onResetAll },
      ]),
    [onResetAll]
  );

  const hiddenSet = settings.widgets.hidden;
  const toggleWidget = useCallback(
    (id, on) => setIn('widgets', { hidden: on ? hiddenSet.filter((x) => x !== id) : [...hiddenSet, id] }),
    [hiddenSet, setIn]
  );

  const onAccentColor = classicUi ? C.onAccent : C.onAccent;
  const activeThemeId = settings.theme || 'system';
  const themeDefaultAccent = getThemeDefaultAccent(activeThemeId, scheme);
  const activeAccentOverride = getThemeAccentOverride(settings, activeThemeId);
  const resolvedActiveAccent = activeAccentOverride || themeDefaultAccent;
  const isUsingThemeDefault = !activeAccentOverride;

  const setThemeAccent = useCallback(
    (hex) => {
      const clean = isHex(hex) ? hex.toLowerCase() : null;
      update((p) => {
        const id = p.theme || 'system';
        const nextMap = { ...(p.themeAccents || {}) };
        if (clean) nextMap[id] = clean;
        else delete nextMap[id];
        return { ...p, themeAccents: nextMap, customAccent: clean };
      });
    },
    [update]
  );

  const resetThemeAccent = useCallback(() => setThemeAccent(null), [setThemeAccent]);

  const onSelectTheme = useCallback((id) => set('theme', id), [set]);
  const themeKeyExtractor = useCallback((id) => id, []);
  const renderThemeItem = useCallback(
    ({ item: id }) => (
      <ThemeTile
        id={id}
        on={settings.theme === id}
        scheme={scheme}
        st={st}
        onSelect={onSelectTheme}
        themeAccent={getThemeAccentOverride(settings, id)}
        customBase={id === 'custom' ? settings.customBase : null}
        liquidGlass={Boolean(settings.liquidGlass)}
        classicUi={classicUi}
        glassOn={glassOn}
        isLight={isLight}
        onAccentColor={onAccentColor}
        ACCENT={ACCENT}
      />
    ),
    [settings, scheme, st, onSelectTheme, classicUi, glassOn, isLight, onAccentColor, ACCENT]
  );

  const ctxVal = useMemo(() => ({ st, ACCENT, C, px, sp, kit, classicUi, glassOn, isLight, narrow }), [st, ACCENT, C, px, sp, kit, classicUi, glassOn, isLight, narrow]);

  const activeLayoutProfile = LAYOUT_PROFILES.find((x) => x.id === (settings.ui.layoutProfile || 'klasik')) || LAYOUT_PROFILES[0];

  const renderCompactColorRow = ({
    firstInCard,
    dotColor,
    title,
    sub,
    presets,
    value,
    onSelectColor,
    onOpenPicker,
  }) => {
    const normVal = value ? String(value).toLowerCase() : null;
    const isCustomActive = Boolean(normVal) && !presets.some((c) => c.toLowerCase() === normVal);
    const dotGlowStyle = glassOn
      ? {
          shadowColor: dotColor,
          shadowOpacity: 0.85,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 0 },
          elevation: 3,
        }
      : null;

    return (
      <Pressable onPress={onOpenPicker} style={[st.row, firstInCard && st.rowFirst]}>
        {classicUi ? <View style={[st.rowDot, dotGlowStyle, { backgroundColor: dotColor }]} /> : null}
        <View style={{ flex: 1, flexShrink: 1, paddingRight: 10 }}>
          <Text style={st.label} numberOfLines={1}>{title}</Text>
          <Text style={st.sub} numberOfLines={2}>{sub}</Text>
        </View>
        <View style={st.colorOrbsWrap}>
          {presets.map((c) => {
            const active = normVal === c.toLowerCase();
            return (
              <Pressable
                key={c}
                onPress={() => onSelectColor(c)}
                hitSlop={4}
                style={[
                  st.colorOrbRing,
                  active && {
                    borderColor: glassOn ? mixWhite(c, 0.52) : ACCENT,
                    ...(glassOn
                      ? {
                          shadowColor: c,
                          shadowOpacity: 0.9,
                          shadowRadius: 8,
                          shadowOffset: { width: 0, height: 0 },
                          elevation: 5,
                        }
                      : null),
                  },
                ]}
              >
                <View style={[st.colorOrbCore, { backgroundColor: c }]}>
                  {glassOn ? (
                    <>
                      <LinearGradient
                        pointerEvents="none"
                        colors={['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.22)']}
                        locations={[0, 0.48, 1]}
                        start={{ x: 0.25, y: 0 }}
                        end={{ x: 0.75, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <View pointerEvents="none" style={st.orbSpecularDot} />
                    </>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          <Pressable
            onPress={onOpenPicker}
            hitSlop={4}
            style={[
              st.colorOrbRing,
              isCustomActive && {
                borderColor: glassOn ? mixWhite(normVal, 0.52) : ACCENT,
                ...(glassOn
                  ? {
                      shadowColor: normVal,
                      shadowOpacity: 0.9,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 5,
                    }
                  : null),
              },
            ]}
          >
            <View style={st.colorOrbCore}>
              <LinearGradient
                colors={RAINBOW_COLORS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {glassOn ? (
                <>
                  <LinearGradient
                    pointerEvents="none"
                    colors={['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.18)']}
                    locations={[0, 0.48, 1]}
                    start={{ x: 0.25, y: 0 }}
                    end={{ x: 0.75, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View pointerEvents="none" style={st.orbSpecularDot} />
                </>
              ) : null}
            </View>
          </Pressable>
          <Ionicons name="chevron-forward" size={16} color={C.sub} style={{ marginLeft: 4 }} />
        </View>
      </Pressable>
    );
  };

  const renderBaseColorSection = (firstInCard = false) =>
    renderCompactColorRow({
      firstInCard,
      dotColor: settings.customBase || '#a855f7',
      title: 'Tema Rengi',
      sub: 'Özel temanın ana arka plan rengi',
      presets: QUICK_BASE_COLORS,
      value: settings.customBase,
      onSelectColor: (c) => set('customBase', c),
      onOpenPicker: () => setPickerTarget('base'),
    });

  const renderAccentSection = (firstInCard = false) => {
    const isCustomHexActive =
      !isUsingThemeDefault && !QUICK_ACCENT_COLORS.some((c) => c.toLowerCase() === activeAccentOverride);
    const dotGlowStyle = glassOn
      ? {
          shadowColor: resolvedActiveAccent,
          shadowOpacity: 0.85,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 0 },
          elevation: 3,
        }
      : null;

    return (
      <View style={[st.rowCol, firstInCard && st.rowFirst]}>
        <View style={st.accentSectionHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 10 }}>
            {classicUi ? <View style={[st.rowDot, dotGlowStyle, { backgroundColor: resolvedActiveAccent }]} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={st.label} numberOfLines={1}>Vurgu Rengi</Text>
              <Text style={st.sub} numberOfLines={2}>
                {isUsingThemeDefault
                  ? `Tema Varsayılanı · ${themeDefaultAccent.toUpperCase()}`
                  : `Özel vurgu · ${activeAccentOverride.toUpperCase()}`}
              </Text>
            </View>
          </View>
          <View style={st.accentStatusPill}>
            <Text style={st.accentStatusText}>{isUsingThemeDefault ? 'Tema Varsayılanı' : 'Özel'}</Text>
          </View>
        </View>

        <View style={st.accentControlsWrap}>
          <Pressable
            onPress={resetThemeAccent}
            style={[st.accentActionChip, isUsingThemeDefault && st.accentActionChipOn]}
          >
            {glassOn ? (
              <LiquidGlassOverlay
                radius={999}
                isDark={!isLight}
                variant="pill"
                accentColor={isUsingThemeDefault ? ACCENT : undefined}
                active={isUsingThemeDefault}
              />
            ) : null}
            <View style={[st.accentChipSwatch, { backgroundColor: themeDefaultAccent }]}>
              {glassOn ? (
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(255,255,255,0.70)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
                  locations={[0, 0.45, 1]}
                  start={{ x: 0.25, y: 0 }}
                  end={{ x: 0.75, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
            </View>
            <Text style={[st.accentChipLabel, isUsingThemeDefault && { color: ACCENT }]}>Tema Varsayılanı</Text>
            {isUsingThemeDefault ? (
              <Ionicons name="checkmark" size={14} color={ACCENT} style={{ marginLeft: 5 }} />
            ) : null}
          </Pressable>

          {QUICK_ACCENT_COLORS.map((c) => {
            const active = !isUsingThemeDefault && activeAccentOverride === c.toLowerCase();
            return (
              <Pressable
                key={c}
                onPress={() => setThemeAccent(c)}
                hitSlop={4}
                style={[
                  st.accentPresetOrb,
                  active && {
                    borderColor: glassOn ? mixWhite(c, 0.52) : ACCENT,
                    ...(glassOn
                      ? {
                          shadowColor: c,
                          shadowOpacity: 0.9,
                          shadowRadius: 8,
                          shadowOffset: { width: 0, height: 0 },
                          elevation: 5,
                        }
                      : null),
                  },
                ]}
              >
                <View style={[st.colorOrbCore, { backgroundColor: c }]}>
                  {glassOn ? (
                    <>
                      <LinearGradient
                        pointerEvents="none"
                        colors={['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.22)']}
                        locations={[0, 0.48, 1]}
                        start={{ x: 0.25, y: 0 }}
                        end={{ x: 0.75, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <View pointerEvents="none" style={st.orbSpecularDot} />
                    </>
                  ) : null}
                </View>
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => setPickerTarget('accent')}
            style={[st.accentActionChip, isCustomHexActive && st.accentActionChipOn]}
          >
            {glassOn ? (
              <LiquidGlassOverlay
                radius={999}
                isDark={!isLight}
                variant="pill"
                accentColor={isCustomHexActive ? ACCENT : undefined}
                active={isCustomHexActive}
              />
            ) : null}
            <View style={st.accentChipSwatch}>
              <LinearGradient
                colors={RAINBOW_COLORS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {glassOn ? (
                <>
                  <LinearGradient
                    pointerEvents="none"
                    colors={['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.18)']}
                    locations={[0, 0.48, 1]}
                    start={{ x: 0.25, y: 0 }}
                    end={{ x: 0.75, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View pointerEvents="none" style={st.orbSpecularDot} />
                </>
              ) : null}
            </View>
            <Text style={[st.accentChipLabel, isCustomHexActive && { color: ACCENT }]}>Özel Renk</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SCtx.Provider value={ctxVal}>
      <View style={{ flex: 1 }} onLayout={handleContainerLayout}>
        <ScrollView
          ref={tabBarRef}
          onLayout={handleTabBarLayout}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={st.tabBar}
          contentContainerStyle={[st.tabBarIn, tabBarW > 0 && { minWidth: tabBarW }]}
          keyboardShouldPersistTaps="handled"
        >
          {VISIBLE_TABS.map((x) => {
            const on = activeTab === x.k;
            return (
              <Pressable
                key={x.k}
                onPress={() => setTab(x.k)}
                onLayout={(e) => {
                  const lay = e && e.nativeEvent ? e.nativeEvent.layout : null;
                  if (!lay) return;
                  const nx = Number.isFinite(lay.x) ? Math.round(lay.x) : 0;
                  const nw = Number.isFinite(lay.width) ? Math.round(lay.width) : 0;
                  if (nw <= 0) return;
                  const prev = tabLayoutsRef.current[x.k];
                  if (!prev || shouldUpdateLayoutSpan(prev.x, nx, 1, 0) || shouldUpdateLayoutSpan(prev.w, nw, 1)) {
                    tabLayoutsRef.current[x.k] = { x: nx, w: nw };
                  }
                }}
                style={[st.tabBtn, on && st.tabBtnOn]}
              >
                {glassOn ? (
                  <LiquidGlassOverlay
                    radius={999}
                    isDark={!isLight}
                    variant="pill"
                    accentColor={on ? ACCENT : undefined}
                    active={on}
                  />
                ) : null}
                <Ionicons name={x.icon} size={15} color={on ? onAccentColor : C.sub} />
                <Text style={[st.tabText, on && { color: onAccentColor }]}>{x.t}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView key={activeTab} contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {SHOW_PROFILE_SETTINGS && activeTab === 'layout' && classicUi && (
            <>
              <View style={st.groupWrap}>
                <View style={st.groupHeader}>
                  <Text style={st.groupHeaderText}>ARAYÜZ PROFİLİ</Text>
                </View>
                <View style={[st.card, { marginBottom: 12 }]}>
                  {glassOn ? <LiquidGlassOverlay radius={20} isDark={!isLight} variant="card" /> : null}
                  <Row
                    first
                    dotColor={ACCENT}
                    label={`Seçili: ${activeLayoutProfile.title}`}
                    sub="Menünün, navigasyonun ve bileşenlerin yapısal yerleşimini değiştirir. Tüm renk temalarıyla tam uyumludur."
                  />
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={st.carouselScroll}
                  contentContainerStyle={st.carouselContent}
                >
                  {LAYOUT_PROFILES.map((lp, idx) => {
                    const on = (settings.ui.layoutProfile || 'klasik') === lp.id;
                    const isLast = idx === LAYOUT_PROFILES.length - 1;
                    return (
                      <Pressable
                        key={lp.id}
                        style={[st.visualCardOuter, isLast && st.visualCardLast, on && st.visualCardOuterOn]}
                        onPress={() => {
                          setIn('ui', { layoutProfile: lp.id });
                          showToast(`Arayüz: ${lp.title}`);
                        }}
                      >
                        <View style={[st.visualCardInner, on && st.visualCardInnerOn]}>
                          {glassOn ? (
                            <LiquidGlassOverlay
                              radius={20}
                              isDark={!isLight}
                              variant="card"
                              accentColor={on ? ACCENT : undefined}
                              active={on}
                            />
                          ) : null}
                          <View style={st.visualPreviewStageCompact}>
                            <LayoutPreview pv={lp.pv} on={on} large />
                            {on ? (
                              <View style={[st.checkBadge, { backgroundColor: ACCENT }]}>
                                {glassOn ? (
                                  <LinearGradient
                                    pointerEvents="none"
                                    colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                                    locations={[0, 0.5, 1]}
                                    start={{ x: 0.3, y: 0 }}
                                    end={{ x: 0.7, y: 1 }}
                                    style={st.checkBadgeSheen}
                                  />
                                ) : null}
                                <Ionicons name="checkmark" size={14} color={onAccentColor} />
                              </View>
                            ) : null}
                          </View>
                          <View style={st.visualCardFooterCol}>
                            <View style={st.visualCardFooterTop}>
                              <Text style={st.visualCardTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                                {lp.title}
                              </Text>
                              {on ? (
                                <View style={st.selectedPill}>
                                  <Text style={st.selectedPillText}>Seçili</Text>
                                </View>
                              ) : null}
                            </View>
                            <Text style={st.visualCardDesc} numberOfLines={2}>{lp.desc}</Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View style={st.card}>
                  {glassOn ? <LiquidGlassOverlay radius={20} isDark={!isLight} variant="card" /> : null}
                  <Row
                    first
                    dotColor="#a855f7"
                    label="Ana Sayfada Panelleri Otomatik Gizle"
                    sub="Ana sayfadayken 1 sn sonra üst/alt/yan menüleri gizler; ekranı kaydırınca geri gelir"
                  >
                    <Toggle
                      value={settings.autoHideHomeChrome !== false}
                      onChange={(v) => set('autoHideHomeChrome', v)}
                    />
                  </Row>
                  <Row
                    dotColor="#f59e0b"
                    label="Widget'ları Otomatik Düzenle"
                    sub="Kapalıyken widget'ları ekranda istediğin konuma serbestçe yerleştirebilirsin"
                  >
                    <Toggle
                      value={settings.autoArrangeWidgets !== false}
                      onChange={(v) => set('autoArrangeWidgets', v)}
                    />
                  </Row>
                </View>
              </View>

              <View style={st.groupWrap}>
                <View style={st.groupHeader}>
                  <Text style={st.groupHeaderText}>DÜZEN PROFİLLERİ</Text>
                </View>
                <View style={[st.card, { marginBottom: 12 }]}>
                  {glassOn ? <LiquidGlassOverlay radius={20} isDark={!isLight} variant="card" /> : null}
                  <Row
                    first
                    dotColor="#22c55e"
                    label={settings.profile ? `Seçili: ${PROFILE_MAP[settings.profile].title}` : 'Seçili profil yok'}
                    sub="Dokununca ana sayfa widget düzeni ve menü hemen o profile geçer. Özel sekmeleriniz korunur."
                  />
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={st.carouselScroll}
                  contentContainerStyle={st.carouselContent}
                >
                  {PROFILES.map((pr, idx) => {
                    const on = settings.profile === pr.id;
                    const isLast = idx === PROFILES.length - 1;
                    return (
                      <Pressable
                        key={pr.id}
                        style={[st.visualCardOuter, isLast && st.visualCardLast, on && st.visualCardOuterOn]}
                        onPress={() => {
                          update((p) => applyProfile(p, pr.id));
                          showToast(`Profil: ${pr.title}`);
                        }}
                      >
                        <View style={[st.visualCardInner, on && st.visualCardInnerOn]}>
                          {glassOn ? (
                            <LiquidGlassOverlay
                              radius={20}
                              isDark={!isLight}
                              variant="card"
                              accentColor={on ? ACCENT : undefined}
                              active={on}
                            />
                          ) : null}
                          <View style={st.visualPreviewStageCompact}>
                            <View style={[st.profileVisualBox, on && { backgroundColor: C.accentSoft, borderColor: ACCENT }]}>
                              <Ionicons name={pr.icon} size={23} color={on ? ACCENT : C.sub} />
                            </View>
                            {on ? (
                              <View style={[st.checkBadge, { backgroundColor: ACCENT }]}>
                                {glassOn ? (
                                  <LinearGradient
                                    pointerEvents="none"
                                    colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                                    locations={[0, 0.5, 1]}
                                    start={{ x: 0.3, y: 0 }}
                                    end={{ x: 0.7, y: 1 }}
                                    style={st.checkBadgeSheen}
                                  />
                                ) : null}
                                <Ionicons name="checkmark" size={14} color={onAccentColor} />
                              </View>
                            ) : null}
                          </View>
                          <View style={st.visualCardFooterCol}>
                            <View style={st.visualCardFooterTop}>
                              <Text style={st.visualCardTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                                {pr.title}
                              </Text>
                              {on ? (
                                <View style={st.selectedPill}>
                                  <Text style={st.selectedPillText}>Seçili</Text>
                                </View>
                              ) : null}
                            </View>
                            <Text style={st.visualCardDesc} numberOfLines={2}>{pr.desc}</Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </>
          )}

          {SHOW_PROFILE_SETTINGS && activeTab === 'layout' && !classicUi && (
            <>
              <Card icon="phone-landscape-outline" title="ARAYÜZ PROFİLİ">
                <Row
                  first
                  label={`Seçili: ${activeLayoutProfile.title}`}
                  sub="Menünün, navigasyonun ve bileşenlerin yapısal yerleşimini değiştirir. Tüm renk temalarıyla tam uyumludur."
                />
                <View style={st.profWrap}>
                  {LAYOUT_PROFILES.map((lp) => {
                    const on = (settings.ui.layoutProfile || 'klasik') === lp.id;
                    return (
                      <Pressable
                        key={lp.id}
                        style={[st.profTile, on && st.profTileOn]}
                        onPress={() => {
                          setIn('ui', { layoutProfile: lp.id });
                          showToast(`Arayüz: ${lp.title}`);
                        }}
                      >
                        <View style={[st.profIcon, on && { backgroundColor: ACCENT, borderColor: ACCENT }]}>
                          <Ionicons name={on ? 'checkmark' : lp.icon} size={19} color={on ? onAccentColor : C.sub} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[st.profTitle, on && { color: ACCENT }]} numberOfLines={2}>{lp.title}</Text>
                          <Text style={st.profDesc} numberOfLines={3}>{lp.desc}</Text>
                          {on ? <Text style={[st.profSel, { color: ACCENT }]}>SEÇİLİ</Text> : null}
                        </View>
                        <LayoutPreview pv={lp.pv} on={on} />
                      </Pressable>
                    );
                  })}
                </View>
                <Row
                  label="Ana Sayfada Panelleri Otomatik Gizle"
                  sub="Ana sayfadayken 1 sn sonra üst/alt/yan menüleri gizler; ekranı kaydırınca geri gelir"
                >
                  <Toggle
                    value={settings.autoHideHomeChrome !== false}
                    onChange={(v) => set('autoHideHomeChrome', v)}
                  />
                </Row>
                <Row
                  label="Widget'ları Otomatik Düzenle"
                  sub="Kapalıyken widget'ları ekranda istediğin konuma serbestçe yerleştirebilirsin"
                >
                  <Toggle
                    value={settings.autoArrangeWidgets !== false}
                    onChange={(v) => set('autoArrangeWidgets', v)}
                  />
                </Row>
              </Card>

              <Card icon="albums-outline" title="DÜZEN PROFİLLERİ">
                <Row
                  first
                  label={settings.profile ? `Seçili: ${PROFILE_MAP[settings.profile].title}` : 'Seçili profil yok'}
                  sub="Dokununca ana sayfa widget düzeni ve menü hemen o profile geçer. Özel sekmeleriniz korunur."
                />
                <View style={st.profWrap}>
                  {PROFILES.map((pr) => {
                    const on = settings.profile === pr.id;
                    return (
                      <Pressable
                        key={pr.id}
                        style={[st.profTile, on && st.profTileOn]}
                        onPress={() => {
                          update((p) => applyProfile(p, pr.id));
                          showToast(`Profil: ${pr.title}`);
                        }}
                      >
                        <View style={[st.profIcon, on && { backgroundColor: ACCENT, borderColor: ACCENT }]}>
                          <Ionicons name={on ? 'checkmark' : pr.icon} size={19} color={on ? onAccentColor : C.sub} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[st.profTitle, on && { color: ACCENT }]} numberOfLines={2}>{pr.title}</Text>
                          <Text style={st.profDesc} numberOfLines={2}>{pr.desc}</Text>
                          {on ? <Text style={[st.profSel, { color: ACCENT }]}>SEÇİLİ</Text> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
            </>
          )}

          {activeTab === 'menu' && (
            <Card icon="menu-outline" title="MENÜ SEKMELERİ">
              <View style={[st.rowCol, { borderTopWidth: 0 }]}>
                <Text style={st.label}>Menü sekmeleri</Text>
                <Text style={st.sub}>Dokunarak gösterin veya gizleyin. Sırayı menüde basılı tutup sürükleyerek değiştirebilirsiniz.</Text>
              </View>
              <View style={st.chipWrap}>
                {RAIL_PAGES.map((pg) => {
                  const on = !(settings.railHidden || []).includes(pg.key);
                  return (
                    <Pressable
                      key={pg.key}
                      onPress={() =>
                        update((p) => {
                          const h = p.railHidden || [];
                          return { ...p, railHidden: on ? [...h, pg.key] : h.filter((x) => x !== pg.key) };
                        })
                      }
                      style={[st.chip, on && st.chipOn]}
                    >
                      <Ionicons name={pg.icon} size={15} color={on ? onAccentColor : C.sub} />
                      <Text style={[st.chipText, on && { color: onAccentColor }]} numberOfLines={1}>{pg.title}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          )}

          {activeTab === 'theme' && classicUi && (
            <>
              <View style={st.groupWrap}>
                <View style={st.groupHeader}>
                  <Text style={st.groupHeaderText}>TEMA</Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={st.carouselScroll}
                  contentContainerStyle={st.carouselContent}
                >
                  {THEME_IDS.map((id, idx) => (
                    <ThemeTile
                      key={id}
                      id={id}
                      on={settings.theme === id}
                      isLast={idx === THEME_IDS.length - 1}
                      scheme={scheme}
                      st={st}
                      onSelect={onSelectTheme}
                      themeAccent={getThemeAccentOverride(settings, id)}
                      customBase={id === 'custom' ? settings.customBase : null}
                      liquidGlass={Boolean(settings.liquidGlass)}
                      classicUi={classicUi}
                      glassOn={glassOn}
                      isLight={isLight}
                      onAccentColor={onAccentColor}
                      ACCENT={ACCENT}
                    />
                  ))}
                </ScrollView>
              </View>

              <View style={st.groupWrap}>
                <View style={st.card}>
                  {glassOn ? <LiquidGlassOverlay radius={20} isDark={!isLight} variant="card" /> : null}
                  <Row
                    first
                    dotColor="#38bdf8"
                    label="Liquid Glass"
                    sub="Mevcut temanın üzerine cam efekti uygula"
                  >
                    <Toggle
                      value={Boolean(settings.liquidGlass)}
                      onChange={(v) => set('liquidGlass', v)}
                    />
                  </Row>
                  {settings.theme === 'custom' ? renderBaseColorSection(false) : null}
                  {renderAccentSection(false)}
                </View>
              </View>
            </>
          )}

          {activeTab === 'theme' && !classicUi && (
            <Card icon="color-palette-outline" title="TEMA">
              <FlatList
                data={THEME_IDS}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={themeKeyExtractor}
                renderItem={renderThemeItem}
                contentContainerStyle={st.themeGrid}
                initialNumToRender={8}
                windowSize={5}
              />
              <Row
                label="Liquid Glass"
                sub="Mevcut temanın üzerine cam efekti uygula"
              >
                <Toggle
                  value={Boolean(settings.liquidGlass)}
                  onChange={(v) => set('liquidGlass', v)}
                />
              </Row>
              {settings.theme === 'custom' ? renderBaseColorSection(false) : null}
              {renderAccentSection(false)}
            </Card>
          )}

          {activeTab === 'home' && (
            <Card icon="home-outline" title="ANA EKRAN">
              <Row first stack dotColor={ACCENT} label="Saat stili">
                <Seg
                  alignStart={narrow}
                  value={settings.clock.style}
                  onChange={(v) => setIn('clock', { style: v })}
                  options={[
                    { v: 'digital', label: 'Dijital' },
                    { v: 'stacked', label: 'Yığın' },
                    { v: 'analog', label: 'Analog' },
                  ]}
                />
              </Row>
              <Row dotColor="#a855f7" label="24 saat biçimi">
                <Toggle value={settings.clock.h24} onChange={(v) => setIn('clock', { h24: v })} />
              </Row>
              <Row dotColor="#38bdf8" label="Saniyeyi göster">
                <Toggle value={settings.clock.seconds} onChange={(v) => setIn('clock', { seconds: v })} />
              </Row>
              <Row dotColor="#f59e0b" label="Düzeni kilitle" sub="Açıkken widget’lar sürüklenemez">
                <Toggle value={settings.widgets.locked} onChange={(v) => setIn('widgets', { locked: v })} />
              </Row>
              <Row stack dotColor="#22c55e" label="Otomatik karartma" sub="Ana ekranda dokunulmazsa ekran kararır, dokununca açılır">
                <Seg
                  alignStart={narrow}
                  value={settings.dim.after}
                  onChange={(v) => setIn('dim', { after: v })}
                  options={[
                    { v: 0, label: 'Kapalı' },
                    { v: 1, label: '1 dk' },
                    { v: 5, label: '5 dk' },
                    { v: 15, label: '15 dk' },
                    { v: 30, label: '30 dk' },
                  ]}
                />
              </Row>
              {settings.dim.after > 0 && (
                <Row stack dotColor="#f97316" label="Karartma düzeyi">
                  <Seg
                    alignStart={narrow}
                    value={settings.dim.level}
                    onChange={(v) => setIn('dim', { level: v })}
                    options={[
                      { v: 0.4, label: 'Hafif' },
                      { v: 0.6, label: 'Orta' },
                      { v: 0.8, label: 'Yoğun' },
                    ]}
                  />
                </Row>
              )}

              <View style={st.rowCol}>
                <Text style={st.label}>Widget’lar</Text>
                <Text style={st.sub}>Dokunarak açıp kapatın ({WIDGETS.length - hiddenSet.length}/{WIDGETS.length} açık). Sırayı ana ekranda sürükleyerek değiştirebilirsiniz.</Text>
              </View>
              <View style={st.chipWrap}>
                {WIDGETS.map((w) => {
                  const on = !hiddenSet.includes(w.id);
                  return (
                    <Pressable key={w.id} onPress={() => toggleWidget(w.id, !on)} style={[st.chip, on && st.chipOn]}>
                      <Ionicons name={w.icon} size={15} color={on ? onAccentColor : C.sub} />
                      <Text style={[st.chipText, on && { color: onAccentColor }]} numberOfLines={1}>
                        {w.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={[st.row, { justifyContent: 'flex-end' }]}>
                <Pressable
                  style={st.btn}
                  onPress={() => {
                    update(resetLayout);
                    showToast('Widget düzeni sıfırlandı');
                  }}
                >
                  <Text style={st.btnText}>Düzeni sıfırla</Text>
                </Pressable>
              </View>
            </Card>
          )}

          {activeTab === 'home' && (
            <Card icon="partly-sunny-outline" title="HAVA DURUMU">
              <Row first dotColor="#38bdf8" label="Konum" sub="Telefonun interneti kullanılır (Open-Meteo)">
                <Text style={[st.label, { color: ACCENT }]}>{settings.weather.city}</Text>
              </Row>
              <View style={st.rowCol}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    style={st.input}
                    value={cityQ}
                    onChangeText={setCityQ}
                    placeholder="Şehir ara…"
                    placeholderTextColor={C.dim}
                    returnKeyType="search"
                    onSubmitEditing={searchCity}
                    autoCorrect={false}
                  />
                  <Pressable style={[st.btn, st.btnPrimary]} onPress={searchCity}>
                    <Text style={[st.btnText, { color: onAccentColor }]}>{searching ? '…' : 'Ara'}</Text>
                  </Pressable>
                </View>
                {cityRes.map((c) => (
                  <Pressable key={c.id} style={st.cityRow} onPress={() => pickCity(c)}>
                    <Text style={st.label}>{c.name}</Text>
                    <Text style={st.sub}>
                      {[c.admin1, c.country].filter(Boolean).join(', ')}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Row dotColor="#f59e0b" label="Sıcaklık birimi">
                <Seg
                  value={settings.weather.unit}
                  onChange={(v) => setIn('weather', { unit: v })}
                  options={[
                    { v: 'C', label: '°C' },
                    { v: 'F', label: '°F' },
                  ]}
                />
              </Row>
            </Card>
          )}

          {activeTab === 'menu' && (
            <Card icon="options-outline" title="ARAYÜZ">
              <Row first stack dotColor={ACCENT} label="Açılış sayfası">
                <Seg
                  alignStart={narrow}
                  value={settings.startPage}
                  onChange={(v) => set('startPage', v)}
                  options={[
                    { v: 'home', label: 'Ana Sayfa' },
                    { v: 'media', label: 'Çalıyor' },
                    { v: 'search', label: 'Ara' },
                    { v: 'time', label: 'Zaman' },
                  ]}
                />
              </Row>
              <Row stack dotColor="#38bdf8" label="Ekran yönü" sub="Otomatik: telefonu hangi yöne çevirirseniz uygulama ona uyar">
                <Seg
                  alignStart={narrow}
                  value={settings.ui.orientation || 'auto'}
                  onChange={(v) => setIn('ui', { orientation: v })}
                  options={[
                    { v: 'auto', label: 'Otomatik' },
                    { v: 'landscape', label: 'Yatay' },
                    { v: 'portrait', label: 'Dik' },
                  ]}
                />
              </Row>
              <Row stack dotColor="#a855f7" label="Arayüz Ölçek Boyutu" sub="Yazı, simge ve boşlukları tüm uygulamada orantılı büyütür veya küçültür">
                <Seg
                  alignStart={narrow}
                  value={UI_SCALES.some((x) => x.v === settings.ui.scale) ? settings.ui.scale : 1}
                  onChange={(v) => setIn('ui', { scale: v })}
                  options={UI_SCALES}
                />
              </Row>
              <Row stack dotColor="#f59e0b" label="Buton boyutu">
                <Seg
                  alignStart={narrow}
                  value={settings.ui.tileSize}
                  onChange={(v) => setIn('ui', { tileSize: v })}
                  options={[
                    { v: 'compact', label: 'Küçük' },
                    { v: 'normal', label: 'Normal' },
                    { v: 'large', label: 'Büyük' },
                  ]}
                />
              </Row>
              <Row stack dotColor="#22c55e" label="Menü görünümü" sub="Tüm arayüz profillerinde yalnızca simge ya da simge + isim">
                <Seg
                  alignStart={narrow}
                  value={!!settings.ui.railLabels}
                  onChange={(v) => setIn('ui', { railLabels: v })}
                  options={[
                    { v: false, label: 'Simge' },
                    { v: true, label: 'Simge + isim' },
                  ]}
                />
              </Row>
              <Row dotColor="#ec4899" label="Menüyü göster" sub="Sabit menülü arayüz profillerinde geçerlidir">
                <Toggle value={settings.ui.railOpen !== false} onChange={(v) => setIn('ui', { railOpen: v })} />
              </Row>
              <Row label="Menü ve tuş düzenleri" sub="Menüleri basılı tutup sürükleyin; tuşlar için “Düzenle”ye dokunun">
                <Pressable
                  style={st.btn}
                  onPress={() => {
                    update((p) => ({ ...p, railOrder: [], pageItems: {} }));
                    showToast('Menü sırası ve tuşlar sıfırlandı');
                  }}
                >
                  <Text style={st.btnText}>Sıfırla</Text>
                </Pressable>
              </Row>
            </Card>
          )}

          {activeTab === 'system' && (
            <Card icon="hardware-chip-outline" title="SİSTEM">
              <Row first dotColor="#38bdf8" label="Üstte CPU / RAM bilgisi">
                <Toggle value={settings.ui.headerStats} onChange={(v) => setIn('ui', { headerStats: v })} />
              </Row>
              <Row dotColor="#a855f7" label="Tuş sesi" sub="Buton basış sesleri (tema sesleri dahil)">
                <Toggle value={settings.ui.sounds !== false} onChange={(v) => setIn('ui', { sounds: v })} />
              </Row>
              <Row dotColor="#22c55e" label="Titreşim" sub="Buton ve sürükleme geri bildirimi">
                <Toggle value={settings.ui.haptics} onChange={(v) => setIn('ui', { haptics: v })} />
              </Row>
              <Row stack dotColor="#f59e0b" label="Sistem verisi yenileme">
                <Seg
                  alignStart={narrow}
                  value={settings.statsMs}
                  onChange={(v) => set('statsMs', v)}
                  options={[
                    { v: 2000, label: '2 sn' },
                    { v: 3000, label: '3 sn' },
                    { v: 5000, label: '5 sn' },
                    { v: 10000, label: '10 sn' },
                  ]}
                />
              </Row>
            </Card>
          )}

          {activeTab === 'system' && (
            <Card icon="wifi-outline" title="BAĞLANTI">
              <Row first label="Durum">
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[st.dot, { backgroundColor: connected ? C.green : RED }]} />
                  <Text style={st.label}>{connected ? 'Bağlı' : 'Bağlantı yok'}</Text>
                </View>
              </Row>
              <View style={st.rowCol}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={[st.label, { flex: 1 }]}>Sunucu IP / Adresi</Text>
                  <Pressable style={[st.btn, { flexDirection: 'row', alignItems: 'center' }]} onPress={() => setQrOpen(true)}>
                    <Ionicons name="qr-code-outline" size={16} color={ACCENT} style={{ marginRight: 6 }} />
                    <Text style={st.btnText}>QR ile Bağlan</Text>
                  </Pressable>
                </View>
                <Text style={st.sub}>Aktif: {serverUrl}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
                  <TextInput
                    style={st.input}
                    value={ipInput}
                    onChangeText={setIpInput}
                    placeholder="172.20.10.3:3000"
                    placeholderTextColor={C.dim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    returnKeyType="done"
                    onSubmitEditing={saveServerIp}
                  />
                  <Pressable style={[st.btn, st.btnPrimary]} onPress={saveServerIp}>
                    <Text style={[st.btnText, { color: onAccentColor }]}>Kaydet</Text>
                  </Pressable>
                </View>
              </View>
              <View style={st.rowCol}>
                <Text style={st.label}>Sunucu Tokenı</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
                  <TextInput
                    style={st.input}
                    value={tokenInput}
                    onChangeText={setTokenInput}
                    placeholder="Sunucu tokenını girin"
                    placeholderTextColor={C.dim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    returnKeyType="done"
                    onSubmitEditing={saveServerTokenValue}
                  />
                  <Pressable style={[st.btn, st.btnPrimary]} onPress={saveServerTokenValue}>
                    <Text style={[st.btnText, { color: onAccentColor }]}>Kaydet</Text>
                  </Pressable>
                </View>
              </View>
              {stats && stats.host ? (
                <Row label="Bilgisayar">
                  <Text style={st.sub}>
                    {stats.host} · {stats.cores} çekirdek
                  </Text>
                </Row>
              ) : null}
              <Row label="Gecikme testi">
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {ping ? <Text style={[st.sub, { marginTop: 0, color: C.title }]}>{ping}</Text> : null}
                  <Pressable style={st.btn} onPress={testConn}>
                    <Text style={st.btnText}>Test et</Text>
                  </Pressable>
                </View>
              </Row>
            </Card>
          )}

          {activeTab === 'system' && onOpenOnboarding && (
            <Card icon="book-outline" title="KULLANIM REHBERİ">
              <Row
                first
                stack
                dotColor="#38bdf8"
                label="İlk kurulum ve ipuçları"
                sub="Bağlantı, widget özelleştirme ve medya kontrolleri rehberini istediğiniz zaman yeniden açabilirsiniz."
              >
                <Pressable
                  style={[st.btn, st.btnPrimary, narrow && { marginLeft: 0, alignSelf: 'flex-start' }]}
                  onPress={onOpenOnboarding}
                >
                  <Text style={[st.btnText, { color: onAccentColor }]}>Kullanım Rehberini Tekrar Göster</Text>
                </Pressable>
              </Row>
            </Card>
          )}

          {activeTab === 'system' && onOpenMacroStudio && (
            <Card icon="git-network-outline" title="MAKROLAR (BLUEPRINT)">
              <Row
                first
                stack
                dotColor="#a855f7"
                label="Kayıtlı Makrolar"
                sub={`${macrosCount} makro hazır. Çoklu tuş ve akış makrolarını buradan düzenleyin veya durdurun.`}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                  <Pressable
                    style={[st.btn, st.btnPrimary, { marginLeft: 0, marginRight: 8, marginTop: narrow ? 4 : 0 }]}
                    onPress={onOpenMacroStudio}
                  >
                    <Text style={[st.btnText, { color: onAccentColor }]}>Makro Editörünü Aç</Text>
                  </Pressable>
                  {onStopMacro && (
                    <Pressable
                      style={[st.btn, st.btnDanger, { marginLeft: 0, marginTop: narrow ? 4 : 0 }]}
                      onPress={onStopMacro}
                    >
                      <Text style={[st.btnText, { color: RED }]}>Aktif Makroyu Durdur</Text>
                    </Pressable>
                  )}
                </View>
              </Row>
            </Card>
          )}

          {activeTab === 'system' && (
            <Card icon="refresh-outline" title="SIFIRLA">
              <Row first label="Tüm ayarları varsayılana döndür" sub="Tema, widget düzeni ve tercihler. Özel sekmeleriniz korunur.">
                <Pressable style={[st.btn, st.btnDanger]} onPress={confirmReset}>
                  <Text style={[st.btnText, { color: RED }]}>Sıfırla</Text>
                </Pressable>
              </Row>
            </Card>
          )}
        </ScrollView>
        <QrScannerModal visible={qrOpen} onClose={() => setQrOpen(false)} onScanned={handleQrScanned} />
        <ColorPickerModal
          visible={pickerTarget !== null}
          initial={
            pickerTarget === 'base'
              ? settings.customBase || (isHex(C.bg) ? C.bg : '#16181d')
              : resolvedActiveAccent
          }
          defaultColor={pickerTarget === 'accent' ? themeDefaultAccent : null}
          defaultLabel={pickerTarget === 'accent' ? 'Tema Varsayılanı' : null}
          isUsingDefault={pickerTarget === 'accent' ? isUsingThemeDefault : false}
          onResetDefault={
            pickerTarget === 'accent'
              ? () => {
                  resetThemeAccent();
                  setPickerTarget(null);
                }
              : undefined
          }
          onClose={() => setPickerTarget(null)}
          onApply={(c) => {
            if (pickerTarget === 'base') {
              set('customBase', c);
            } else {
              setThemeAccent(c);
            }
            setPickerTarget(null);
          }}
        />
      </View>
    </SCtx.Provider>
  );
});

export default SettingsPage;
