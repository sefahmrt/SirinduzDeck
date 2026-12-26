import React, { useEffect, useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Pressable } from './Press';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, surface, fontOf } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { SkinTexture, isKit } from '../themes/SkinKit';
import { WIDGET_MAP, CLOCK_STYLES, WORLD_CITIES, sizeOf, isShortcutWidget, widgetDef } from '../data/settings';
import { METRICS, METRIC_MAP } from '../data/metrics';
import { useResponsive } from '../utils/responsive';
import { getCachedMacros, subscribeMacros } from '../utils/api';
import IconImagePicker from './IconImagePicker';

const Sheet = React.memo(function Sheet({ title, onClose, children }) {
  const theme = useTheme();
  const r = useResponsive();
  const { C, ACCENT, shape, classicUi } = theme;
  const font = fontOf(shape);
  const padH = Math.max(14, r.insets.left + 12, r.insets.right + 12);
  const padV = Math.max(14, r.insets.top + 8, r.insets.bottom + 8);
  const maxW = r.isLandscape ? Math.min(r.width - padH * 2, 680) : Math.min(r.width - padH * 2, 520);
  const maxH = r.height - padV * 2;
  const radius = classicUi ? 20 : Math.min(shape.card, 24);
  const border = classicUi ? C.hairline : C.line;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View style={[es.dim, { paddingHorizontal: padH, paddingVertical: padV }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[es.sheet, surface(theme, radius), { backgroundColor: classicUi ? C.card : C.bg, borderColor: border, borderWidth: 1, maxWidth: maxW, maxHeight: maxH }]}>
          {shape.skin === 'spider' ? <SpiderTexture kind="card" seed="sheet" w={640} h={400} /> : null}
          {isKit(shape.skin) ? <SkinTexture kind="sheet" w={640} h={400} /> : null}
          {shape.pixel ? <PixelTexture kind="wood" seed="sheet" w={640} h={400} /> : null}
          <View style={[es.head, { borderBottomColor: border }]}>
            <Text style={[es.title, font, { color: C.title, fontSize: r.fs(16, 15, 19) }]} numberOfLines={1}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={6} style={[es.done, { backgroundColor: ACCENT, borderRadius: classicUi ? 12 : Math.min(shape.tile, 14) }]}>
              <Text style={[es.doneText, font, { color: C.onAccent }]}>Tamam</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 16, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const Chip = React.memo(function Chip({ label, on, onPress, badge, icon }) {
  const { C, ACCENT, shape, classicUi } = useTheme();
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

function Section({ title, hint, children }) {
  const { C, ACCENT, shape, classicUi } = useTheme();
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

export const WidgetOptions = React.memo(function WidgetOptions({ id, settings, update, catalog, renderIcon, onClose }) {
  const theme = useTheme();
  const { C } = theme;
  const def = widgetDef(id);
  const cur = sizeOf(id, settings.widgetSizes);
  const set = (key, value) => update((p) => ({ ...p, [key]: typeof value === 'function' ? value(p[key]) : value }));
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
                <View key={m} style={[es.orderRow, { backgroundColor: C.subtle, borderColor: C.line }]}>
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
        <Section title="HEDEF" hint="Tarihi YYYY-AA-GG biçiminde yazın (örn. 2027-06-15). Boş bırakırsanız yılbaşına sayar.">
          <TextInput
            style={[es.input, { color: C.title, borderColor: C.line, backgroundColor: C.key }]}
            value={settings.countdown.label}
            onChangeText={(v) => set('countdown', (p) => ({ ...p, label: v }))}
            placeholder="Başlık (örn. Tatil)"
            placeholderTextColor={C.dim}
            maxLength={24}
          />
          <TextInput
            style={[es.input, { color: C.title, borderColor: C.line, backgroundColor: C.key }]}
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
              <TextInput
                style={[es.input, { color: C.title, borderColor: C.line, backgroundColor: C.key }]}
                value={scCfg.target || ''}
                onChangeText={(v) => setSc((p) => ({ ...p, target: v }))}
                placeholder="https://chatgpt.com veya C:\Klasör"
                placeholderTextColor={C.dim}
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
                      <Text style={[es.hint, { color: C.sub, marginBottom: 8 }]}>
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
                      <View style={[es.switchRow, { backgroundColor: C.subtle, borderColor: scCfg.toggleMode ? theme.ACCENT : C.line }]}>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={[es.chipText, { color: C.title }]}>Aç / Kapat (Toggle) Modu</Text>
                          <Text style={[es.hint, { color: C.sub }]}>İlk dokunuşta başlatır, ikinci dokunuşta durdurur.</Text>
                        </View>
                        <Switch
                          value={Boolean(scCfg.toggleMode)}
                          onValueChange={(val) =>
                            setSc((p) => ({ ...p, toggleMode: val, ...(val ? {} : { continuousRepeat: false }) }))
                          }
                          trackColor={{ false: C.line, true: theme.ACCENT }}
                          thumbColor="#ffffff"
                        />
                      </View>
                      {Boolean(scCfg.toggleMode) && (
                        <View style={[es.switchRow, { backgroundColor: C.subtle, borderColor: scCfg.continuousRepeat ? theme.ACCENT : C.line }]}>
                          <View style={{ flex: 1, marginRight: 10 }}>
                            <Text style={[es.chipText, { color: C.title }]}>Kapatılana Kadar Tekrarla (∞)</Text>
                            <Text style={[es.hint, { color: C.sub }]}>Makroyu ve içindeki döngüyü durdurana kadar tekrarlar.</Text>
                          </View>
                          <Switch
                            value={Boolean(scCfg.continuousRepeat)}
                            onValueChange={(val) => setSc((p) => ({ ...p, continuousRepeat: val }))}
                            trackColor={{ false: C.line, true: theme.ACCENT }}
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
            <TextInput
              style={[es.input, { color: C.title, borderColor: C.line, backgroundColor: C.key }]}
              value={scCfg.label}
              onChangeText={(v) => setSc((p) => ({ ...p, label: v }))}
              placeholder="Özel etiket"
              placeholderTextColor={C.dim}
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
    </Sheet>
  );
});

export const AddWidget = React.memo(function AddWidget({ hidden, onAdd, onClose }) {
  const { C } = useTheme();
  const list = useMemo(() => {
    const ids = hidden.includes('shortcut') ? [...hidden] : [...hidden, 'shortcut'];
    return ids.map((id) => WIDGET_MAP[id]).filter(Boolean);
  }, [hidden]);
  const groups = useMemo(
    () => list.reduce((g, w) => ((g[w.group] = g[w.group] || []).push(w), g), {}),
    [list]
  );

  return (
    <Sheet title="Widget ekle" onClose={onClose}>
      {list.length === 0 && <Text style={[es.hint, { color: C.sub, marginTop: 16 }]}>Tüm widget’lar zaten ana ekranda.</Text>}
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
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.56)', justifyContent: 'center', alignItems: 'center' },
  sheet: { width: '100%', overflow: 'hidden' },
  head: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1 },
  title: { flex: 1, fontWeight: '700', marginRight: 8 },
  done: { paddingHorizontal: 16, height: 34, justifyContent: 'center' },
  doneText: { fontSize: 13, fontWeight: '700' },
  section: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  hint: { fontSize: 11.5, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 38, paddingHorizontal: 13, marginRight: 8, marginBottom: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  orderRow: { flexDirection: 'row', alignItems: 'center', marginRight: 8, marginBottom: 8, borderRadius: 12, borderWidth: 1 },
  arrow: { width: 34, height: 36, justifyContent: 'center', alignItems: 'center' },
  input: { flexGrow: 1, minWidth: 160, height: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, marginRight: 8, marginBottom: 8, paddingVertical: 0 },
  switchRow: { width: '100%', flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 },
});
