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
import { useResponsive } from '../utils/responsive';
import { getCachedMacros, subscribeMacros } from '../utils/api';
import IconImagePicker from './IconImagePicker';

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

export const WidgetOptions = React.memo(function WidgetOptions({ id, settings, update, catalog, renderIcon, onClose }) {
  const theme = useTheme();
  const { C, isLight } = theme;
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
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
    </Sheet>
  );
});

export const AddWidget = React.memo(function AddWidget({ hidden, onAdd, onClose }) {
  const { C, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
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
});
