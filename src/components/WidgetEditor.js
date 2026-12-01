import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Pressable } from './Press';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, surface, fontOf } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { WIDGET_MAP, CLOCK_STYLES, WORLD_CITIES, sizeOf } from '../data/settings';
import { METRICS, METRIC_MAP } from '../data/metrics';

/* Ana ekran düzenleme pencereleri: widget ayarları ve widget ekleme */

function Sheet({ title, onClose, children }) {
  const theme = useTheme();
  const { C, ACCENT, shape } = theme;
  const font = fontOf(shape);
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View style={es.dim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[es.sheet, surface(theme, Math.min(shape.card, 26)), { backgroundColor: C.bg }]}>
          {shape.skin === 'spider' ? <SpiderTexture kind="card" seed="sheet" w={640} h={400} /> : null}
          {shape.pixel ? <PixelTexture kind="wood" seed="sheet" w={640} h={400} /> : null}
          <View style={es.head}>
            <Text style={[es.title, font, { color: C.title }]} numberOfLines={1}>{title}</Text>
            <Pressable onPress={onClose} style={[es.done, { backgroundColor: ACCENT, borderRadius: Math.min(shape.tile, 18) }]}>
              <Text style={[es.doneText, font, { color: C.onAccent }]}>Tamam</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 14 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Chip({ label, on, onPress, badge, icon }) {
  const { C, ACCENT, shape } = useTheme();
  const color = on ? C.onAccent : C.sub;
  return (
    <Pressable onPress={onPress} style={[es.chip, { borderRadius: Math.min(shape.tile, 19), backgroundColor: on ? ACCENT : 'rgba(255,255,255,0.08)' }]}>
      {icon ? <View style={{ marginRight: 6 }}>{icon(color)}</View> : null}
      <Text style={[es.chipText, fontOf(shape), { color }]}>{badge ? `${badge}. ` : ''}{label}</Text>
    </Pressable>
  );
}

function Section({ title, hint, children }) {
  const { C, ACCENT, shape } = useTheme();
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[es.section, fontOf(shape), { color: ACCENT }]}>{title}</Text>
      {hint ? <Text style={[es.hint, { color: C.artist }]}>{hint}</Text> : null}
      <View style={es.wrap}>{children}</View>
    </View>
  );
}

const toggleIn = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function WidgetOptions({ id, settings, update, catalog, renderIcon, onClose }) {
  const { C } = useTheme();
  const def = WIDGET_MAP[id];
  const cur = sizeOf(id, settings.widgetSizes);
  const set = (key, value) => update((p) => ({ ...p, [key]: typeof value === 'function' ? value(p[key]) : value }));
  const [date, setDate] = useState(settings.countdown.date);
  const [cat, setCat] = useState(catalog[0] ? catalog[0].key : '');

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
  const groups = METRICS.reduce((g, m) => ((g[m.group] = g[m.group] || []).push(m), g), {});
  const items = (catalog.find((c) => c.key === cat) || { items: [] }).items;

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
            <Section title={`SIRALAMA (${metrics.length})`} hint="Oklarla sırayı değiştir. Sığmayanlar için widget'ı büyüt.">
              {metrics.map((m, i) => (
                <View key={m} style={es.orderRow}>
                  <Pressable onPress={() => moveMetric(m, -1)} style={es.arrow}><Ionicons name="chevron-back" size={16} color={C.sub} /></Pressable>
                  <Text style={[es.chipText, { color: C.title }]}>{i + 1}. {METRIC_MAP[m].label}</Text>
                  <Pressable onPress={() => moveMetric(m, 1)} style={es.arrow}><Ionicons name="chevron-forward" size={16} color={C.sub} /></Pressable>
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
        <Section title="HEDEF" hint="Tarihi YYYY-AA-GG biçiminde yaz (örn. 2027-06-15). Boş bırakırsan yılbaşına sayar.">
          <TextInput
            style={[es.input, { color: C.title, borderColor: C.line }]}
            value={settings.countdown.label}
            onChangeText={(v) => set('countdown', (p) => ({ ...p, label: v }))}
            placeholder="Başlık (örn. Tatil)"
            placeholderTextColor={C.dim}
            maxLength={24}
          />
          <TextInput
            style={[es.input, { color: C.title, borderColor: C.line }]}
            value={date}
            onChangeText={(v) => {
              setDate(v);
              if (v === '' || /^\d{4}-\d{1,2}-\d{1,2}$/.test(v)) set('countdown', (p) => ({ ...p, date: v }));
            }}
            placeholder="YYYY-AA-GG"
            placeholderTextColor={C.dim}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
        </Section>
      )}

      {id === 'shortcuts' && (
        <>
          <Section title={`KOMUT SEÇ (${settings.favorites.length} seçili)`}>
            {catalog.map((c) => (
              <Chip key={c.key} label={c.title} on={cat === c.key} onPress={() => setCat(c.key)} />
            ))}
          </Section>
          <Section title="KOMUTLAR" hint="Numara, widget'taki sırayı gösterir.">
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
    </Sheet>
  );
}

export function AddWidget({ hidden, onAdd, onClose }) {
  const list = hidden.map((id) => WIDGET_MAP[id]).filter(Boolean);
  const groups = list.reduce((g, w) => ((g[w.group] = g[w.group] || []).push(w), g), {});
  const { C } = useTheme();
  return (
    <Sheet title="Widget ekle" onClose={onClose}>
      {list.length === 0 && <Text style={[es.hint, { color: C.sub, marginTop: 16 }]}>Tüm widget'lar zaten ana ekranda.</Text>}
      {Object.entries(groups).map(([name, items]) => (
        <Section key={name} title={name.toLocaleUpperCase('tr')}>
          {items.map((w) => (
            <Chip key={w.id} label={w.title} icon={(color) => <Ionicons name={w.icon} size={16} color={color} />} onPress={() => onAdd(w.id)} />
          ))}
        </Section>
      ))}
    </Sheet>
  );
}

const es = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 640, maxHeight: '96%', paddingHorizontal: 16, paddingTop: 12, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '800' },
  done: { paddingHorizontal: 20, height: 38, justifyContent: 'center' },
  doneText: { fontSize: 14, fontWeight: '800' },
  section: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1 },
  hint: { fontSize: 11.5, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 14, marginRight: 8, marginBottom: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  orderRow: { flexDirection: 'row', alignItems: 'center', marginRight: 8, marginBottom: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)' },
  arrow: { width: 32, height: 36, justifyContent: 'center', alignItems: 'center' },
  input: { minWidth: 200, height: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginRight: 8, marginBottom: 8, paddingVertical: 0 },
});