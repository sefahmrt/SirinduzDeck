import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import { Ionicons } from '@expo/vector-icons';
import { ACCENT_PRESETS, BASE_COLOR_PRESETS, THEMES, THEME_IDS, buildTheme, isHex, useTheme } from '../themes/theme';
import ColorPickerModal from '../components/ColorPickerModal';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { SkinTexture, isKit } from '../themes/SkinKit';
import { WIDGETS, resetLayout, PROFILES, PROFILE_MAP, RAIL_PAGES, applyProfile, LAYOUT_PROFILES } from '../data/settings';
import { setServerUrl } from '../utils/serverUrl';
import { fetchJson } from '../utils/api';
import { useResponsive } from '../utils/responsive';

const SCtx = React.createContext(null);

const UI_SCALES = [
  { v: 0.85, label: 'Çok Küçük' },
  { v: 0.92, label: 'Küçük' },
  { v: 1, label: 'Normal' },
  { v: 1.08, label: 'Büyük' },
  { v: 1.15, label: 'Çok Büyük' },
];

const TABS = [
  { k: 'layout', t: 'Düzen & Profil', icon: 'albums-outline' },
  { k: 'theme', t: 'Tema & Görünüm', icon: 'color-palette-outline' },
  { k: 'home', t: 'Ana Ekran & Widget’lar', icon: 'home-outline' },
  { k: 'menu', t: 'Menü & Sekmeler', icon: 'menu-outline' },
  { k: 'system', t: 'Sunucu & Sistem', icon: 'server-outline' },
];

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

const LayoutPreview = React.memo(function LayoutPreview({ pv, on }) {
  const { C, ACCENT } = useTheme();
  const fg = on ? ACCENT : C.sub;
  return (
    <View
      style={{
        width: 46,
        height: 32,
        marginLeft: 8,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: on ? ACCENT : C.hairline,
        backgroundColor: C.subtle,
        overflow: 'hidden',
      }}
    >
      {pv !== 'klasik' ? (
        <View style={{ position: 'absolute', left: 12, right: 12, top: 12, bottom: 12, borderRadius: 3, backgroundColor: C.subtleStrong }} />
      ) : null}
      {(PREVIEWS[pv] || PREVIEWS.right).map((r, i) => (
        <View key={i} style={[{ position: 'absolute', borderRadius: 2, backgroundColor: fg, opacity: 0.9 }, r]} />
      ))}
    </View>
  );
});

const Card = React.memo(function Card({ icon, title, children }) {
  const { st, ACCENT, px, sp, kit, classicUi, C } = React.useContext(SCtx);
  if (classicUi) {
    return (
      <View style={st.groupWrap}>
        <View style={st.groupHeader}>
          <Ionicons name={icon} size={13.5} color={C.artist} />
          <Text style={st.groupHeaderText}>{title}</Text>
        </View>
        <View style={st.card}>{children}</View>
      </View>
    );
  }
  return (
    <View style={[st.card, (px || sp || kit) && { overflow: 'hidden' }]}>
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

function Row({ label, sub, first, stack, children }) {
  const { st, narrow } = React.useContext(SCtx);
  const vertical = !!stack && narrow;
  if (vertical) {
    return (
      <View style={[st.rowCol, first && st.rowFirst]}>
        <View style={{ marginBottom: children ? 8 : 0 }}>
          <Text style={st.label}>{label}</Text>
          {sub ? <Text style={st.sub}>{sub}</Text> : null}
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={[st.row, first && st.rowFirst]}>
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
              <Text style={[st.segText, on && { color: C.accentFg }]}>{o.label}</Text>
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

function Toggle({ value, onChange }) {
  const { ACCENT, C } = React.useContext(SCtx);
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: C.track, true: ACCENT }}
      thumbColor="#fff"
    />
  );
}

const ThemeTile = React.memo(function ThemeTile({ id, on, scheme, st, onSelect, customBase }) {
  const preview = useMemo(
    () =>
      id === 'custom'
        ? buildTheme('custom', null, scheme, false, customBase)
        : id === 'system'
          ? buildTheme(id, null, scheme)
          : THEMES[id],
    [id, scheme, customBase]
  );
  const label = THEMES[id].name;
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
  const slim = r.width < 680;
  const narrow = r.width < 520;
  const px = !!(shape && shape.pixel);
  const sp = !!(shape && shape.skin === 'spider');
  const kit = !!(shape && isKit(shape.skin));
  const R = (n) => (px ? 0 : n);
  const F = px ? { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' } : null;

  const [hex, setHex] = useState(settings.customAccent || '');
  const [baseHex, setBaseHex] = useState(settings.customBase || '');
  const [ipInput, setIpInput] = useState(serverUrl || '');
  const [cityQ, setCityQ] = useState('');
  const [cityRes, setCityRes] = useState([]);
  const [searching, setSearching] = useState(false);
  const [ping, setPing] = useState(null);
  const [tab, setTab] = useState('layout');
  const [pickerTarget, setPickerTarget] = useState(null);
  const searchCtrlRef = useRef(null);
  const pingCtrlRef = useRef(null);

  useEffect(() => {
    setIpInput(serverUrl || '');
  }, [serverUrl]);

  useEffect(() => {
    setHex(settings.customAccent || '');
  }, [settings.customAccent]);

  useEffect(() => {
    setBaseHex(settings.customBase || '');
  }, [settings.customBase]);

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

  const st = useMemo(
    () =>
      StyleSheet.create({
        scroll: { padding: classicUi ? 16 : r.isCompact ? 10 : 12, paddingBottom: 32 },
        groupWrap: { marginBottom: 18 },
        groupHeader: {
          flexDirection: 'row',
          alignItems: 'center',
          marginLeft: 4,
          marginBottom: 8,
        },
        groupHeaderText: {
          color: C.artist,
          fontSize: r.fs(11, 10.5, 12.5),
          fontWeight: '700',
          letterSpacing: 0.7,
          textTransform: 'uppercase',
          marginLeft: 6,
        },
        card: {
          backgroundColor: C.card,
          borderRadius: classicUi ? 16 : R(18),
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
          paddingHorizontal: classicUi ? 16 : r.isCompact ? 13 : 16,
          paddingTop: classicUi ? 4 : 12,
          paddingBottom: classicUi ? 4 : 6,
          marginBottom: classicUi ? 0 : 12,
          ...(classicUi && isLight
            ? {
                shadowColor: '#0F172A',
                shadowOpacity: 0.04,
                shadowRadius: 8,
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
          minHeight: classicUi ? 48 : undefined,
          paddingVertical: classicUi ? 12 : 10,
          borderTopWidth: classicUi ? 1 : StyleSheet.hairlineWidth,
          borderTopColor: classicUi ? C.hairline : C.line,
        },
        rowFirst: { borderTopWidth: 0 },
        rowCol: {
          paddingVertical: classicUi ? 12 : 10,
          borderTopWidth: classicUi ? 1 : StyleSheet.hairlineWidth,
          borderTopColor: classicUi ? C.hairline : C.line,
        },
        label: { ...F, color: C.text, fontSize: r.fs(14, 13, 15.5), fontWeight: '600' },
        sub: { ...F, color: C.artist, fontSize: r.fs(12, 11, 13.5), lineHeight: Math.round(r.fs(12, 11, 13.5) * 1.38), marginTop: 2 },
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
          borderRadius: 10,
          borderWidth: 1,
          borderColor: C.hairline,
          padding: 3,
        },
        segGroupItem: {
          paddingHorizontal: 12,
          minHeight: 32,
          justifyContent: 'center',
          borderRadius: 8,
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
        swatchRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 8 },
        swatch: {
          width: 34,
          height: 34,
          borderRadius: R(17),
          marginRight: 10,
          marginBottom: 8,
          borderWidth: 2,
          borderColor: 'transparent',
          justifyContent: 'center',
          alignItems: 'center',
        },
        swatchOn: { borderColor: C.title },
        input: {
          flex: 1,
          height: 42,
          borderRadius: R(12),
          backgroundColor: C.key,
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
          color: C.text,
          paddingHorizontal: 12,
          fontSize: r.fs(14, 13, 15.5),
        },
        btn: {
          minHeight: 40,
          paddingHorizontal: 15,
          borderRadius: R(12),
          justifyContent: 'center',
          alignItems: 'center',
          marginLeft: 8,
          backgroundColor: C.subtle,
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
        },
        btnPrimary: { backgroundColor: ACCENT, borderColor: ACCENT },
        btnDanger: { backgroundColor: 'rgba(255,69,58,0.14)', borderColor: 'rgba(255,69,58,0.32)' },
        btnText: { ...F, color: C.text, fontSize: r.fs(13.5, 12.5, 15), fontWeight: '700' },
        cityRow: { paddingVertical: 12, borderTopWidth: classicUi ? 1 : StyleSheet.hairlineWidth, borderTopColor: classicUi ? C.hairline : C.line },
        dot: { width: 9, height: 9, borderRadius: R(5), marginRight: 8 },
        chipWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 4, paddingBottom: 10 },
        chip: {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 36,
          paddingHorizontal: 12,
          borderRadius: classicUi ? 999 : R(10),
          marginRight: 6,
          marginBottom: 6,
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
          borderRadius: classicUi ? 14 : R(11),
          borderWidth: 1,
          borderColor: classicUi ? C.hairline : C.line,
          backgroundColor: classicUi ? C.bg : C.subtle,
          marginRight: slim ? 0 : '1.5%',
          marginBottom: 10,
        },
        profTileOn: { borderColor: ACCENT, borderWidth: 1.5, backgroundColor: classicUi ? C.accentSoft : C.subtleStrong },
        profIcon: { width: 38, height: 38, borderRadius: classicUi ? 10 : R(10), justifyContent: 'center', alignItems: 'center', backgroundColor: classicUi ? C.card : C.key, marginRight: 10, borderWidth: classicUi ? 1 : 0, borderColor: C.hairline },
        profTitle: { ...F, color: C.title, fontSize: r.fs(14, 13, 15.5), lineHeight: 18, fontWeight: '700', flexShrink: 1 },
        profDesc: { ...F, color: C.artist, fontSize: r.fs(11.5, 10.5, 13), lineHeight: 15, marginTop: 2, flexShrink: 1 },
        profSel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginTop: 3 },
        tabBar: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: classicUi ? C.hairline : C.line, backgroundColor: C.rail },
        tabBarIn: { paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
        tabBtn: {
          flexDirection: 'row',
          alignItems: 'center',
          height: 36,
          paddingHorizontal: 14,
          borderRadius: classicUi ? 999 : R(10),
          marginRight: 8,
          backgroundColor: C.subtle,
          borderWidth: classicUi ? 1 : 0,
          borderColor: C.hairline,
        },
        tabBtnOn: { backgroundColor: ACCENT, borderColor: ACCENT },
        tabText: { ...F, color: C.sub, fontSize: r.fs(12.5, 11.5, 14), fontWeight: '700', marginLeft: 7 },
        chipText: { ...F, color: C.text, fontSize: r.fs(12.5, 11.5, 14), fontWeight: '600', marginLeft: 6 },
      }),
    [C, ACCENT, px, sp, classicUi, isLight, slim, r]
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

  const applyHex = useCallback(
    (v) => {
      setHex(v);
      const full = v.startsWith('#') ? v : '#' + v;
      if (isHex(full)) set('customAccent', full.toLowerCase());
    },
    [set]
  );

  const clearAccent = useCallback(() => {
    setHex('');
    set('customAccent', null);
  }, [set]);

  const applyBaseHex = useCallback(
    (v) => {
      setBaseHex(v);
      const full = v.startsWith('#') ? v : '#' + v;
      if (isHex(full)) set('customBase', full.toLowerCase());
    },
    [set]
  );

  const clearBase = useCallback(() => {
    setBaseHex('');
    set('customBase', null);
  }, [set]);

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
        customBase={id === 'custom' ? settings.customBase : null}
      />
    ),
    [settings.theme, settings.customBase, scheme, st, onSelectTheme]
  );

  const onAccentColor = classicUi ? C.accentFg : C.onAccent;
  const ctxVal = useMemo(() => ({ st, ACCENT, C, px, sp, kit, classicUi, narrow }), [st, ACCENT, C, px, sp, kit, classicUi, narrow]);

  return (
    <SCtx.Provider value={ctxVal}>
      <View style={{ flex: 1 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.tabBar} contentContainerStyle={st.tabBarIn} keyboardShouldPersistTaps="handled">
          {TABS.map((x) => {
            const on = tab === x.k;
            return (
              <Pressable key={x.k} onPress={() => setTab(x.k)} style={[st.tabBtn, on && st.tabBtnOn]}>
                <Ionicons name={x.icon} size={16} color={on ? onAccentColor : C.sub} />
                <Text style={[st.tabText, on && { color: onAccentColor }]}>{x.t}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView key={tab} contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {tab === 'layout' && (
            <Card icon="phone-landscape-outline" title="ARAYÜZ PROFİLİ">
              <Row
                first
                label={`Seçili: ${(LAYOUT_PROFILES.find((x) => x.id === (settings.ui.layoutProfile || 'klasik')) || LAYOUT_PROFILES[0]).title}`}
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
          )}

          {tab === 'layout' && (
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
          )}

          {tab === 'menu' && (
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

          {tab === 'theme' && (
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

              {settings.theme === 'custom' && (
                <View style={st.rowCol}>
                  <Text style={st.label}>Tema Rengi</Text>
                  <Text style={st.sub}>Arka plan, kart, kenarlık ve metin paletinin tamamını seçilen ana renge göre üretir.</Text>
                  <View style={[st.chipWrap, { marginTop: 6, paddingBottom: 4 }]}>
                    <Pressable
                      onPress={clearBase}
                      style={[st.chip, !settings.customBase && st.chipOn]}
                    >
                      <Ionicons name="refresh-outline" size={15} color={!settings.customBase ? onAccentColor : C.sub} />
                      <Text style={[st.chipText, !settings.customBase && { color: onAccentColor }]}>Varsayılan</Text>
                    </Pressable>
                    {BASE_COLOR_PRESETS.map((p) => {
                      const on = settings.customBase === p.hex;
                      return (
                        <Pressable
                          key={p.id}
                          onPress={() => {
                            setBaseHex(p.hex);
                            set('customBase', p.hex);
                          }}
                          style={[st.chip, on && st.chipOn]}
                        >
                          <View
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: R(8),
                              backgroundColor: p.hex,
                              borderWidth: 1,
                              borderColor: on ? onAccentColor : C.hairline,
                            }}
                          />
                          <Text style={[st.chipText, on && { color: onAccentColor }]}>{p.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                    <Pressable
                      style={[st.btn, { marginLeft: 0, flexDirection: 'row', alignItems: 'center' }]}
                      onPress={() => setPickerTarget('base')}
                    >
                      <Ionicons name="color-palette" size={16} color={C.text} style={{ marginRight: 6 }} />
                      <Text style={st.btnText}>Özel Renk</Text>
                    </Pressable>
                    {settings.customBase ? (
                      <Pressable
                        style={[st.btn, { flexDirection: 'row', alignItems: 'center' }]}
                        onPress={clearBase}
                      >
                        <Ionicons name="refresh-outline" size={16} color={C.text} style={{ marginRight: 6 }} />
                        <Text style={st.btnText}>Varsayılan</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TextInput
                      style={st.input}
                      value={baseHex}
                      onChangeText={applyBaseHex}
                      placeholder="#rrggbb  (özel tema rengi)"
                      placeholderTextColor={C.dim}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={7}
                    />
                    <View
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: R(12),
                        marginLeft: 8,
                        backgroundColor: isHex(baseHex.startsWith('#') ? baseHex : '#' + baseHex)
                          ? (baseHex.startsWith('#') ? baseHex : '#' + baseHex)
                          : C.bg,
                        borderWidth: 1,
                        borderColor: classicUi ? C.hairline : C.line,
                      }}
                    />
                  </View>
                  <View style={{ height: 4 }} />
                </View>
              )}

              <View style={st.rowCol}>
                <Text style={st.label}>Vurgu Rengi</Text>
                <Text style={st.sub}>Aktif sekmeleri, vurguları, kaydırıcıları ve ana düğmeleri değiştirir. İlk düğme temanın kendi vurgu rengine döndürür.</Text>
                <View style={st.swatchRow}>
                  <Pressable
                    onPress={clearAccent}
                    style={[st.swatch, { backgroundColor: C.key, borderColor: settings.customAccent ? C.hairline : C.title }]}
                  >
                    <Ionicons name="color-wand-outline" size={16} color={C.sub} />
                  </Pressable>
                  {ACCENT_PRESETS.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => {
                        setHex(c);
                        set('customAccent', c);
                      }}
                      style={[st.swatch, { backgroundColor: c }, settings.customAccent === c && st.swatchOn]}
                    />
                  ))}
                </View>
                <Pressable
                  style={[st.btn, { alignSelf: 'flex-start', marginLeft: 0, marginBottom: 10, flexDirection: 'row', alignItems: 'center' }]}
                  onPress={() => setPickerTarget('accent')}
                >
                  <Ionicons name="color-palette" size={16} color={C.text} style={{ marginRight: 6 }} />
                  <Text style={st.btnText}>Özel Renk</Text>
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    style={st.input}
                    value={hex}
                    onChangeText={applyHex}
                    placeholder="#rrggbb  (özel vurgu rengi)"
                    placeholderTextColor={C.dim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={7}
                  />
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: R(12),
                      marginLeft: 8,
                      backgroundColor: isHex(hex.startsWith('#') ? hex : '#' + hex) ? (hex.startsWith('#') ? hex : '#' + hex) : C.key,
                      borderWidth: 1,
                      borderColor: classicUi ? C.hairline : C.line,
                    }}
                  />
                </View>
                <View style={{ height: 6 }} />
              </View>
            </Card>
          )}

          {tab === 'home' && (
            <Card icon="home-outline" title="ANA EKRAN">
              <Row first stack label="Saat stili">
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
              <Row label="24 saat biçimi">
                <Toggle value={settings.clock.h24} onChange={(v) => setIn('clock', { h24: v })} />
              </Row>
              <Row label="Saniyeyi göster">
                <Toggle value={settings.clock.seconds} onChange={(v) => setIn('clock', { seconds: v })} />
              </Row>
              <Row label="Düzeni kilitle" sub="Açıkken widget’lar sürüklenemez">
                <Toggle value={settings.widgets.locked} onChange={(v) => setIn('widgets', { locked: v })} />
              </Row>
              <Row stack label="Otomatik karartma" sub="Ana ekranda dokunulmazsa ekran kararır, dokununca açılır">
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
                <Row stack label="Karartma düzeyi">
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

          {tab === 'home' && (
            <Card icon="partly-sunny-outline" title="HAVA DURUMU">
              <Row first label="Konum" sub="Telefonun interneti kullanılır (Open-Meteo)">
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
              <Row label="Sıcaklık birimi">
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

          {tab === 'menu' && (
            <Card icon="options-outline" title="ARAYÜZ">
              <Row first stack label="Açılış sayfası">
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
              <Row stack label="Ekran yönü" sub="Otomatik: telefonu hangi yöne çevirirseniz uygulama ona uyar">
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
              <Row stack label="Arayüz Ölçek Boyutu" sub="Yazı, simge ve boşlukları tüm uygulamada orantılı büyütür veya küçültür">
                <Seg
                  alignStart={narrow}
                  value={UI_SCALES.some((x) => x.v === settings.ui.scale) ? settings.ui.scale : 1}
                  onChange={(v) => setIn('ui', { scale: v })}
                  options={UI_SCALES}
                />
              </Row>
              <Row stack label="Buton boyutu">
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
              <Row stack label="Menü görünümü" sub="Tüm arayüz profillerinde yalnızca simge ya da simge + isim">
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
              <Row label="Menüyü göster" sub="Sabit menülü arayüz profillerinde geçerlidir">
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

          {tab === 'system' && (
            <Card icon="hardware-chip-outline" title="SİSTEM">
              <Row first label="Üstte CPU / RAM bilgisi">
                <Toggle value={settings.ui.headerStats} onChange={(v) => setIn('ui', { headerStats: v })} />
              </Row>
              <Row label="Tuş sesi" sub="Buton basış sesleri (tema sesleri dahil)">
                <Toggle value={settings.ui.sounds !== false} onChange={(v) => setIn('ui', { sounds: v })} />
              </Row>
              <Row label="Titreşim" sub="Buton ve sürükleme geri bildirimi">
                <Toggle value={settings.ui.haptics} onChange={(v) => setIn('ui', { haptics: v })} />
              </Row>
              <Row stack label="Sistem verisi yenileme">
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

          {tab === 'system' && (
            <Card icon="wifi-outline" title="BAĞLANTI">
              <Row first label="Durum">
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[st.dot, { backgroundColor: connected ? C.green : RED }]} />
                  <Text style={st.label}>{connected ? 'Bağlı' : 'Bağlantı yok'}</Text>
                </View>
              </Row>
              <View style={st.rowCol}>
                <Text style={st.label}>Sunucu IP / Adresi</Text>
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

          {tab === 'system' && onOpenOnboarding && (
            <Card icon="book-outline" title="KULLANIM REHBERİ">
              <Row
                first
                stack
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

          {tab === 'system' && onOpenMacroStudio && (
            <Card icon="git-network-outline" title="MAKROLAR (BLUEPRINT)">
              <Row
                first
                stack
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

          {tab === 'system' && (
            <Card icon="refresh-outline" title="SIFIRLA">
              <Row first label="Tüm ayarları varsayılana döndür" sub="Tema, widget düzeni ve tercihler. Özel sekmeleriniz korunur.">
                <Pressable style={[st.btn, st.btnDanger]} onPress={confirmReset}>
                  <Text style={[st.btnText, { color: RED }]}>Sıfırla</Text>
                </Pressable>
              </Row>
            </Card>
          )}
        </ScrollView>
        <ColorPickerModal
          visible={pickerTarget !== null}
          initial={
            pickerTarget === 'base'
              ? settings.customBase || (isHex(C.bg) ? C.bg : '#16181d')
              : settings.customAccent
          }
          onClose={() => setPickerTarget(null)}
          onApply={(c) => {
            if (pickerTarget === 'base') {
              setBaseHex(c);
              set('customBase', c);
            } else {
              setHex(c);
              set('customAccent', c);
            }
            setPickerTarget(null);
          }}
        />
      </View>
    </SCtx.Provider>
  );
});

export default SettingsPage;
