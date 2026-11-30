import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ACCENT_PRESETS, THEMES, THEME_IDS, isHex, useTheme } from './theme';
import { DEFAULT_SETTINGS, WIDGETS } from './settings';

const SCtx = React.createContext(null);

function Card({ icon, title, children }) {
  const { st, ACCENT } = React.useContext(SCtx);
  return (
    <View style={st.card}>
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
  const { C, ACCENT, RED } = useTheme();
  const [hex, setHex] = useState(settings.customAccent || '');
  const [cityQ, setCityQ] = useState('');
  const [cityRes, setCityRes] = useState([]);
  const [searching, setSearching] = useState(false);
  const [ping, setPing] = useState(null);

  const st = useMemo(
    () =>
      StyleSheet.create({
        scroll: { padding: 12, paddingBottom: 30 },
        card: {
          backgroundColor: C.card,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: C.line,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 6,
          marginBottom: 12,
        },
        cardTitle: {
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 4,
        },
        cardTitleText: { color: ACCENT, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginLeft: 8 },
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
        label: { color: C.text, fontSize: 15, fontWeight: '600' },
        sub: { color: C.artist, fontSize: 12, marginTop: 2 },
        seg: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1 },
        segItem: {
          paddingHorizontal: 14,
          height: 34,
          justifyContent: 'center',
          borderRadius: 17,
          marginLeft: 6,
          marginVertical: 2,
          backgroundColor: 'rgba(255,255,255,0.07)',
        },
        segItemOn: { backgroundColor: ACCENT },
        segText: { color: C.sub, fontSize: 13, fontWeight: '700' },
        themeGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
        themeTile: {
          width: 118,
          height: 84,
          borderRadius: 16,
          marginRight: 10,
          marginBottom: 10,
          borderWidth: 2,
          borderColor: 'transparent',
          overflow: 'hidden',
        },
        themeTileOn: { borderColor: ACCENT },
        themeName: { fontSize: 12, fontWeight: '700', marginTop: 8, marginLeft: 8 },
        swatchRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 8 },
        swatch: {
          width: 34,
          height: 34,
          borderRadius: 17,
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
          borderRadius: 12,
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
          borderRadius: 12,
          justifyContent: 'center',
          alignItems: 'center',
          marginLeft: 8,
          backgroundColor: C.keyHi,
        },
        btnPrimary: { backgroundColor: ACCENT },
        btnDanger: { backgroundColor: 'rgba(255,69,58,0.2)' },
        btnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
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
          borderRadius: 17,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(255,255,255,0.07)',
          marginRight: 12,
        },
        cityRow: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
        dot: { width: 9, height: 9, borderRadius: 5, marginRight: 8 },
      }),
    [C, ACCENT]
  );

  /* ---- yardımcılar ---- */
  const set = (k, v) => update((p) => ({ ...p, [k]: v }));
  const setIn = (k, sub) => update((p) => ({ ...p, [k]: { ...p[k], ...sub } }));

  /* ---- hava durumu: şehir arama ---- */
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

  /* ---- vurgu rengi ---- */
  const applyHex = (v) => {
    setHex(v);
    const full = v.startsWith('#') ? v : '#' + v;
    if (isHex(full)) set('customAccent', full.toLowerCase());
  };
  const clearAccent = () => {
    setHex('');
    set('customAccent', null);
  };

  /* ---- bağlantı testi ---- */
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
    <SCtx.Provider value={{ st, ACCENT }}>
    <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {/* ---------------- GÖRÜNÜM ---------------- */}
      <Card icon="color-palette-outline" title="TEMA">
        <View style={st.themeGrid}>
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
                  <View style={{ flex: 1, padding: 8 }}>
                    <View style={{ height: 22, borderRadius: 7, backgroundColor: t.C.key, marginBottom: 5 }} />
                    <View style={{ height: 22, borderRadius: 7, backgroundColor: t.C.card, borderWidth: 1, borderColor: t.C.line }} />
                  </View>
                  <View style={{ width: 24, backgroundColor: t.C.rail, alignItems: 'center', paddingTop: 10 }}>
                    <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: t.ACCENT }} />
                  </View>
                </View>
                <Text style={[st.themeName, { color: t.C.title, marginBottom: 7 }]} numberOfLines={1}>
                  {t.name}
                </Text>
                {on && (
                  <View style={{ position: 'absolute', top: 6, left: 6 }}>
                    <Ionicons name="checkmark-circle" size={18} color={t.ACCENT} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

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

      {/* ---------------- ANA EKRAN ---------------- */}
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
          <Text style={st.sub}>Gösterilecek widget’ları seç. Sırayı ana ekranda basılı tutup sürükleyerek değiştirebilirsin.</Text>
        </View>
        {WIDGETS.map((w) => (
          <View key={w.id} style={st.wRow}>
            <View style={st.wIcon}>
              <Ionicons name={w.icon} size={18} color={C.sub} />
            </View>
            <Text style={[st.label, { flex: 1 }]}>{w.title}</Text>
            <Toggle value={!hiddenSet.includes(w.id)} onChange={(v) => toggleWidget(w.id, v)} />
          </View>
        ))}
        <View style={[st.row, { justifyContent: 'flex-end' }]}>
          <Pressable
            style={st.btn}
            onPress={() => {
              setIn('widgets', { order: DEFAULT_SETTINGS.widgets.order, hidden: [] });
              showToast('Widget düzeni sıfırlandı');
            }}
          >
            <Text style={st.btnText}>Düzeni sıfırla</Text>
          </Pressable>
        </View>
      </Card>

      {/* ---------------- HAVA DURUMU ---------------- */}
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

      {/* ---------------- ARAYÜZ ---------------- */}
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
        <Row label="Kenar çubuğu etiketleri">
          <Toggle value={settings.ui.railLabels} onChange={(v) => setIn('ui', { railLabels: v })} />
        </Row>
        <Row label="Üstte CPU / RAM bilgisi">
          <Toggle value={settings.ui.headerStats} onChange={(v) => setIn('ui', { headerStats: v })} />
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

      {/* ---------------- BAĞLANTI ---------------- */}
      <Card icon="wifi-outline" title="BAĞLANTI">
        <Row first label="Durum">
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={[st.dot, { backgroundColor: connected ? C.green : RED }]} />
            <Text style={st.label}>{connected ? 'Bağlı' : 'Bağlantı yok'}</Text>
          </View>
        </Row>
        <Row label="Sunucu" sub="Değiştirmek için App.js içindeki SERVER sabitini düzenle">
          <Text style={[st.sub, { marginTop: 0 }]}>{serverUrl}</Text>
        </Row>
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

      {/* ---------------- SIFIRLA ---------------- */}
      <Card icon="refresh-outline" title="SIFIRLA">
        <Row first label="Tüm ayarları varsayılana döndür" sub="Tema, widget düzeni ve tercihler. Özel sekmeler korunur.">
          <Pressable style={[st.btn, st.btnDanger]} onPress={confirmReset}>
            <Text style={[st.btnText, { color: RED }]}>Sıfırla</Text>
          </Pressable>
        </Row>
      </Card>
    </ScrollView>
    </SCtx.Provider>
  );
}
