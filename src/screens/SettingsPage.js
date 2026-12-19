import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Pressable } from '../components/Press';
import { Ionicons } from '@expo/vector-icons';
import { ACCENT_PRESETS, THEMES, THEME_IDS, isHex, useTheme } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { WIDGETS, resetLayout, PROFILES, PROFILE_MAP, RAIL_PAGES, applyProfile, LAYOUT_PROFILES } from '../data/settings';
import { setServerUrl } from '../utils/serverUrl';

const SCtx = React.createContext(null);

const TABS = [
  { k: 'layout', t: 'Düzen & Profil', icon: 'albums-outline' },
  { k: 'theme', t: 'Tema & Görünüm', icon: 'color-palette-outline' },
  { k: 'home', t: 'Ana Ekran & Widget\u2019lar', icon: 'home-outline' },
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

function LayoutPreview({ pv, on }) {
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
        borderColor: on ? ACCENT : 'rgba(255,255,255,0.18)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        overflow: 'hidden',
      }}
    >
      <View style={{ position: 'absolute', left: 12, right: 12, top: 12, bottom: 12, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.10)' }} />
      {(PREVIEWS[pv] || PREVIEWS.right).map((r, i) => (
        <View key={i} style={[{ position: 'absolute', borderRadius: 2, backgroundColor: fg, opacity: 0.9 }, r]} />
      ))}
    </View>
  );
}

function Card({ icon, title, children }) {
  const { st, ACCENT, px, sp } = React.useContext(SCtx);
  return (
    <View style={[st.card, (px || sp) && { overflow: 'hidden' }]}>
      {sp ? <SpiderTexture kind="card" seed={title} w={360} h={260} /> : null}
      {px ? <PixelTexture kind="dirt" seed={title} count={90} /> : null}
      <View style={st.cardTitle}>
        <Ionicons name={icon} size={15} color={ACCENT} />
        <Text style={st.cardTitleText}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Row({ label, sub, first, children }) {
  const { st } = React.useContext(SCtx);
  return (
    <View style={[st.row, first && st.rowFirst]}>
      <View style={{ flexShrink: 1, paddingRight: 12 }}>
        <Text style={st.label}>{label}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Seg({ options, value, onChange }) {
  const { st } = React.useContext(SCtx);
  return (
    <View style={st.seg}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable key={String(o.v)} onPress={() => onChange(o.v)} style={[st.segItem, on && st.segItemOn]}>
            <Text style={[st.segText, on && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Toggle({ value, onChange }) {
  const { ACCENT } = React.useContext(SCtx);
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: 'rgba(255,255,255,0.18)', true: ACCENT }}
      thumbColor="#fff"
    />
  );
}

export default function SettingsPage({ settings, update, connected, stats, serverUrl, apiUrl, onResetAll, showToast }) {
  const { C, ACCENT, RED, shape } = useTheme();
  const { width: winW } = useWindowDimensions();
  const slim = winW < 900;
  const px = !!(shape && shape.pixel);
  const sp = !!(shape && shape.skin === 'spider');
  const R = (n) => (px ? 0 : n);
  const F = px ? { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' } : null;
  const [hex, setHex] = useState(settings.customAccent || '');
  const [ipInput, setIpInput] = useState(serverUrl || '');
  const [cityQ, setCityQ] = useState('');
  const [cityRes, setCityRes] = useState([]);
  const [searching, setSearching] = useState(false);
  const [ping, setPing] = useState(null);
  const [tab, setTab] = useState('layout');

  useEffect(() => {
    setIpInput(serverUrl || '');
  }, [serverUrl]);

  const st = useMemo(
    () =>
      StyleSheet.create({
        scroll: { padding: 12, paddingBottom: 30 },
        card: {
          backgroundColor: C.card,
          borderRadius: R(20),
          borderWidth: 1,
          borderColor: C.line,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 6,
          marginBottom: 12,
          ...(px ? { borderWidth: 3, borderTopWidth: 7, borderTopColor: '#5aa02c', borderLeftColor: '#8a5a33', borderRightColor: '#3a2412', borderBottomColor: '#24150a' } : null),
          ...(sp ? { borderWidth: 2, borderColor: '#02040c', borderTopWidth: 4, borderTopColor: '#e8222f', borderBottomWidth: 3, borderBottomColor: '#1d46c8' } : null),
        },
        cardTitle: {
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 4,
        },
        cardTitleText: { ...F, color: ACCENT, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginLeft: 8 },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 10,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: C.line,
        },
        rowFirst: { borderTopWidth: 0 },
        rowCol: {
          paddingVertical: 10,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: C.line,
        },
        label: { ...F, color: C.text, fontSize: 15, fontWeight: '600' },
        sub: { ...F, color: C.artist, fontSize: 12, marginTop: 2 },
        seg: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1 },
        segItem: {
          paddingHorizontal: 14,
          height: 34,
          justifyContent: 'center',
          borderRadius: R(17),
          marginLeft: 6,
          marginVertical: 2,
          backgroundColor: 'rgba(255,255,255,0.07)',
        },
        segItemOn: { backgroundColor: ACCENT },
        segText: { ...F, color: C.sub, fontSize: 13, fontWeight: '700' },
        themeGrid: { paddingTop: 8, paddingBottom: 6, paddingRight: 8 },
        themeTile: {
          width: 92,
          height: 62,
          borderRadius: R(14),
          marginRight: 8,
          marginBottom: 0,
          borderWidth: 2,
          borderColor: 'transparent',
          overflow: 'hidden',
        },
        themeTileOn: { borderColor: ACCENT },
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
        swatchOn: { borderColor: '#fff' },
        input: {
          flex: 1,
          height: 42,
          borderRadius: R(12),
          backgroundColor: C.key,
          borderWidth: 1,
          borderColor: C.line,
          color: C.text,
          paddingHorizontal: 12,
          fontSize: 14.5,
        },
        btn: {
          height: 42,
          paddingHorizontal: 16,
          borderRadius: R(12),
          justifyContent: 'center',
          alignItems: 'center',
          marginLeft: 8,
          backgroundColor: C.keyHi,
        },
        btnPrimary: { backgroundColor: ACCENT },
        btnDanger: { backgroundColor: 'rgba(255,69,58,0.2)' },
        btnText: { ...F, color: '#fff', fontSize: 14, fontWeight: '700' },
        wRow: {
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: 8,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: C.line,
        },
        wIcon: {
          width: 34,
          height: 34,
          borderRadius: R(17),
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(255,255,255,0.07)',
          marginRight: 12,
        },
        cityRow: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
        dot: { width: 9, height: 9, borderRadius: R(5), marginRight: 8 },
        chipWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 4, paddingBottom: 8 },
        chip: {
          flexDirection: 'row',
          alignItems: 'center',
          height: 34,
          paddingHorizontal: 11,
          borderRadius: R(17),
          marginRight: 6,
          marginBottom: 6,
          backgroundColor: 'rgba(255,255,255,0.07)',
        },
        chipOn: { backgroundColor: ACCENT },
        profWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 6, paddingBottom: 4 },
        profTile: {
          width: slim ? '100%' : '48.5%',
          minHeight: 72,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: R(16),
          borderWidth: 2,
          borderColor: 'transparent',
          backgroundColor: 'rgba(255,255,255,0.07)',
          marginRight: slim ? 0 : '1.5%',
          marginBottom: 8,
        },
        profTileOn: { borderColor: ACCENT, backgroundColor: 'rgba(255,255,255,0.14)' },
        profIcon: { width: 36, height: 36, borderRadius: R(18), justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', marginRight: 10 },
        profTitle: { ...F, color: C.text, fontSize: 14, lineHeight: 18, fontWeight: '800', flexShrink: 1 },
        profDesc: { ...F, color: C.artist, fontSize: 11.5, lineHeight: 15, marginTop: 2, flexShrink: 1 },
        profSel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6, marginTop: 3 },
        profBadge: { marginLeft: 6, paddingHorizontal: 7, height: 18, borderRadius: R(9), justifyContent: 'center', backgroundColor: ACCENT },
        profBadgeText: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.5 },
        tabBar: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.rail },
        tabBarIn: { paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center' },
        tabBtn: { flexDirection: 'row', alignItems: 'center', height: 36, paddingHorizontal: 14, borderRadius: R(18), marginRight: 8, backgroundColor: 'rgba(255,255,255,0.07)' },
        tabBtnOn: { backgroundColor: ACCENT },
        tabText: { ...F, color: C.sub, fontSize: 13, fontWeight: '700', marginLeft: 7 },
        chipText: { ...F, color: C.sub, fontSize: 12.5, fontWeight: '700', marginLeft: 6 },
      }),
    [C, ACCENT, px, sp]
  );

  const set = (k, v) => update((p) => ({ ...p, [k]: v }));
  const setIn = (k, sub) => update((p) => ({ ...p, [k]: { ...p[k], ...sub } }));

  const saveServerIp = async () => {
    const normalized = normalizeIpInput(ipInput);
    if (!normalized) {
      showToast('Geçerli bir IP veya adres gir');
      return;
    }
    setIpInput(normalized);
    await setServerUrl(normalized);
    showToast(`Sunucu adresi: ${normalized}`);
  };

  const searchCity = async () => {
    const q = cityQ.trim();
    if (!q) return;
    setSearching(true);
    try {
      const r = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=tr&format=json`
      );
      const j = await r.json();
      setCityRes(j.results || []);
      if (!j.results || j.results.length === 0) showToast('Şehir bulunamadı');
    } catch (e) {
      showToast('Arama başarısız: internet yok mu?');
    }
    setSearching(false);
  };

  const pickCity = (c) => {
    setIn('weather', { city: c.name, lat: c.latitude, lon: c.longitude });
    setCityRes([]);
    setCityQ('');
    showToast(`Konum: ${c.name}`);
  };

  const applyHex = (v) => {
    setHex(v);
    const full = v.startsWith('#') ? v : '#' + v;
    if (isHex(full)) set('customAccent', full.toLowerCase());
  };
  const clearAccent = () => {
    setHex('');
    set('customAccent', null);
  };

  const testConn = async () => {
    setPing('…');
    const t0 = Date.now();
    try {
      const r = await fetch(apiUrl('/stats'));
      await r.json();
      setPing(`${Date.now() - t0} ms`);
    } catch (e) {
      setPing('Ulaşılamıyor');
    }
  };

  const confirmReset = () =>
    Alert.alert('Ayarları sıfırla', 'Tema, widget düzeni ve tüm tercihler varsayılana dönsün mü? (Özel sekmelerin silinmez.)', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sıfırla', style: 'destructive', onPress: onResetAll },
    ]);

  const hiddenSet = settings.widgets.hidden;
  const toggleWidget = (id, on) =>
    setIn('widgets', { hidden: on ? hiddenSet.filter((x) => x !== id) : [...hiddenSet, id] });

  return (
    <SCtx.Provider value={{ st, ACCENT, px, sp }}>
    <View style={{ flex: 1 }}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.tabBar} contentContainerStyle={st.tabBarIn} keyboardShouldPersistTaps="handled">
      {TABS.map((x) => {
        const on = tab === x.k;
        return (
          <Pressable key={x.k} onPress={() => setTab(x.k)} style={[st.tabBtn, on && st.tabBtnOn]}>
            <Ionicons name={x.icon} size={16} color={on ? C.onAccent : C.sub} />
            <Text style={[st.tabText, on && { color: C.onAccent }]}>{x.t}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
    <ScrollView key={tab} contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
{tab === 'layout' && (
      <Card icon="phone-landscape-outline" title="ARAYÜZ PROFİLİ">
        <Row first label={`Seçili: ${(LAYOUT_PROFILES.find((x) => x.id === (settings.ui.layoutProfile || 'classic')) || LAYOUT_PROFILES[0]).title}`} sub="Menünün ve içeriğin ekrandaki yerleşimini değiştirir. Sayfalar, özel sekmeler ve ayarlar korunur." />
        <View style={st.profWrap}>
          {LAYOUT_PROFILES.map((lp) => {
            const on = (settings.ui.layoutProfile || 'classic') === lp.id;
            return (
              <Pressable
                key={lp.id}
                style={[st.profTile, on && st.profTileOn]}
                onPress={() => {
                  setIn('ui', { layoutProfile: lp.id });
                  showToast(`Arayüz: ${lp.title}`);
                }}
              >
                <View style={[st.profIcon, on && { backgroundColor: ACCENT }]}>
                  <Ionicons name={on ? 'checkmark' : lp.icon} size={19} color={on ? C.onAccent : C.sub} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[st.profTitle, on && { color: ACCENT }]} numberOfLines={2}>{lp.title}</Text>
                  <Text style={st.profDesc} numberOfLines={3}>{lp.desc}</Text>
                  {on ? <Text style={[st.profSel, { color: ACCENT }]}>● SEÇİLİ</Text> : null}
                </View>
                <LayoutPreview pv={lp.pv} on={on} />
              </Pressable>
            );
          })}
        </View>
      </Card>
)}

{tab === 'layout' && (
      <Card icon="albums-outline" title="DÜZEN PROFİLLERİ">
        <Row
          first
          label={settings.profile ? `Seçili: ${PROFILE_MAP[settings.profile].title}` : 'Seçili profil yok'}
          sub="Dokununca ana sayfa widget düzeni ve sağ menü hemen o profile geçer. Sonra elle değiştirebilirsin; başka profil seçince yeni düzene geçilir. Özel sekmelerin korunur."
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
                <View style={[st.profIcon, on && { backgroundColor: ACCENT }]}>
                  <Ionicons name={on ? 'checkmark' : pr.icon} size={19} color={on ? C.onAccent : C.sub} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[st.profTitle, on && { color: ACCENT }]} numberOfLines={2}>{pr.title}</Text>
                  <Text style={st.profDesc} numberOfLines={2}>{pr.desc}</Text>
                  {on ? <Text style={[st.profSel, { color: ACCENT }]}>● SEÇİLİ</Text> : null}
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
          <Text style={st.sub}>Dokunarak göster/gizle. Sırayı menüde basılı tutup sürükleyerek değiştirebilirsin.</Text>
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
                <Ionicons name={pg.icon} size={15} color={on ? C.onAccent : C.sub} />
                <Text style={[st.chipText, on && { color: C.onAccent }]} numberOfLines={1}>{pg.title}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
)}

{tab === 'theme' && (
      <Card icon="color-palette-outline" title="TEMA">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.themeGrid}>
          {THEME_IDS.map((id) => {
            const t = THEMES[id];
            const on = settings.theme === id;
            return (
              <Pressable
                key={id}
                onPress={() => set('theme', id)}
                style={[st.themeTile, { backgroundColor: t.C.bg }, on && st.themeTileOn]}
              >
                <View style={{ flexDirection: 'row', flex: 1 }}>
                  <View style={{ flex: 1, padding: 6 }}>
                    <View style={{ height: 15, borderRadius: 5, backgroundColor: t.C.key, marginBottom: 4 }} />
                    <View style={{ height: 15, borderRadius: 5, backgroundColor: t.C.card, borderWidth: 1, borderColor: t.C.line }} />
                  </View>
                  <View style={{ width: 18, backgroundColor: t.C.rail, alignItems: 'center', paddingTop: 8 }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.ACCENT }} />
                  </View>
                </View>
                <Text style={[st.themeName, { color: t.C.title, marginBottom: 5 }]} numberOfLines={1}>
                  {t.name}
                </Text>
                {on && (
                  <View style={{ position: 'absolute', top: 4, left: 4 }}>
                    <Ionicons name="checkmark-circle" size={16} color={t.ACCENT} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={st.rowCol}>
          <Text style={st.label}>Vurgu rengi</Text>
          <Text style={st.sub}>Seçili temanın vurgu rengini değiştirir. “Tema” seçersen temanın kendi rengine döner.</Text>
          <View style={st.swatchRow}>
            <Pressable
              onPress={clearAccent}
              style={[st.swatch, { backgroundColor: C.key, borderColor: settings.customAccent ? C.line : '#fff' }]}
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
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={st.input}
              value={hex}
              onChangeText={applyHex}
              placeholder="#rrggbb  (özel renk)"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={7}
            />
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                marginLeft: 8,
                backgroundColor: isHex(hex.startsWith('#') ? hex : '#' + hex) ? (hex.startsWith('#') ? hex : '#' + hex) : C.key,
                borderWidth: 1,
                borderColor: C.line,
              }}
            />
          </View>
          <View style={{ height: 10 }} />
        </View>
      </Card>
)}

{tab === 'home' && (
      <Card icon="home-outline" title="ANA EKRAN">
        <Row first label="Saat stili">
          <Seg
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
        <Row label="Otomatik karartma" sub="Ana ekranda dokunulmazsa ekran kararır, dokununca açılır">
          <Seg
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
          <Row label="Karartma düzeyi">
            <Seg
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
          <Text style={st.sub}>Dokunarak aç/kapat ({WIDGETS.length - hiddenSet.length}/{WIDGETS.length} açık). Sırayı ana ekranda basılı tutup sürükleyerek değiştirebilirsin.</Text>
        </View>
        <View style={st.chipWrap}>
          {WIDGETS.map((w) => {
            const on = !hiddenSet.includes(w.id);
            return (
              <Pressable key={w.id} onPress={() => toggleWidget(w.id, !on)} style={[st.chip, on && st.chipOn]}>
                <Ionicons name={w.icon} size={15} color={on ? C.onAccent : C.sub} />
                <Text style={[st.chipText, on && { color: C.onAccent }]} numberOfLines={1}>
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
              <Text style={st.btnText}>{searching ? '…' : 'Ara'}</Text>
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
        <Row first label="Açılış sayfası">
          <Seg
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
        <Row label="Ekran yönü" sub="Otomatik: telefonu hangi yöne çevirirsen uygulama ona uyar (çentik her iki yatay yönde de korunur)">
          <Seg
            value={settings.ui.orientation || 'auto'}
            onChange={(v) => setIn('ui', { orientation: v })}
            options={[
              { v: 'auto', label: 'Otomatik' },
              { v: 'landscape', label: 'Yatay' },
              { v: 'portrait', label: 'Dik' },
            ]}
          />
        </Row>
        <Row label="Buton boyutu">
          <Seg
            value={settings.ui.tileSize}
            onChange={(v) => setIn('ui', { tileSize: v })}
            options={[
              { v: 'compact', label: 'Küçük' },
              { v: 'normal', label: 'Normal' },
              { v: 'large', label: 'Büyük' },
            ]}
          />
        </Row>
        <Row label="Menü görünümü" sub="Tüm arayüz profillerinde yalnızca simge ya da simge + isim">
          <Seg
            value={!!settings.ui.railLabels}
            onChange={(v) => setIn('ui', { railLabels: v })}
            options={[
              { v: false, label: 'Simge' },
              { v: true, label: 'Simge + isim' },
            ]}
          />
        </Row>
        <Row label="Menüyü göster" sub="Sabit menülü arayüz profillerinde geçerlidir. Gizlersen kenardaki küçük tuşla tek dokunuşta geri açarsın">
          <Toggle value={settings.ui.railOpen !== false} onChange={(v) => setIn('ui', { railOpen: v })} />
        </Row>
        <Row label="Menü ve tuş düzenleri" sub="Menüleri basılı tutup sürükle; tuşlar için menüde “Düzenle”ye dokun">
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
        <Row label="Sistem verisi yenileme">
          <Seg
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
              <Text style={st.btnText}>Kaydet</Text>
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

{tab === 'system' && (
      <Card icon="refresh-outline" title="SIFIRLA">
        <Row first label="Tüm ayarları varsayılana döndür" sub="Tema, widget düzeni ve tercihler. Özel sekmeler korunur.">
          <Pressable style={[st.btn, st.btnDanger]} onPress={confirmReset}>
            <Text style={[st.btnText, { color: RED }]}>Sıfırla</Text>
          </Pressable>
        </Row>
      </Card>
)}
    </ScrollView>
    </View>
    </SCtx.Provider>
  );
}