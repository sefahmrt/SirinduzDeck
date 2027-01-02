import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, Feather, FontAwesome5 } from '@expo/vector-icons';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { GlassIconWell } from './widgets';
import { useTheme, surface, fontOf } from '../themes/theme';
import { WIDGETS, WIDGET_MAP, CLOCK_STYLES, WORLD_CITIES } from '../data/settings';
import { METRICS, METRIC_MAP } from '../data/metrics';
import {
  useResponsive,
  shouldUpdateLayoutSize,
  isStaleOrientationLayout,
} from '../utils/responsive';

const SLOT_COLORS = [
  null,
  '#3B82F6',
  '#0EA5E9',
  '#6366F1',
  '#8B5CF6',
  '#A855F7',
  '#EC4899',
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#22C55E',
  '#10B981',
  '#14B8A6',
];

const PICKER_TABS = [
  { key: 'controls', label: 'Kontroller', icon: 'apps-outline' },
  { key: 'widgets', label: "Widget'lar", icon: 'grid-outline' },
];

const WIDGET_GROUP_COLORS = {
  Zaman: '#6366F1',
  Hava: '#0EA5E9',
  PC: '#10B981',
  Medya: '#EC4899',
  Kontrol: '#F59E0B',
};

const WIDGET_GROUPS = Array.from(new Set(WIDGETS.map((w) => w.group)));

const PERF_CHART_OPTIONS = [
  ['none', 'Kapalı'],
  ['cores', 'Çekirdekler'],
  ...['cpu', 'cpuTemp', 'ram', 'gpu', 'gpuTemp', 'netDown', 'netUp', 'diskActive', 'ping'].map((m) => [
    m,
    METRIC_MAP[m] ? METRIC_MAP[m].label : m,
  ]),
];

const METRIC_GROUPS = METRICS.reduce((acc, m) => {
  if (!acc[m.group]) acc[m.group] = [];
  acc[m.group].push(m);
  return acc;
}, {});

const toggleIn = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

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
  return `rgba(59,130,246,${alpha})`;
}

function libToIconSet(lib) {
  if (lib === 'm') return 'mci';
  if (lib === 'f') return 'feather';
  if (lib === 'fa') return 'fa5';
  return 'ion';
}

function normalizeColor(color, redFallback) {
  if (!color) return null;
  if (color === '@red') return redFallback || '#EF4444';
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  return null;
}

const SlotGlyph = React.memo(function SlotGlyph({ icon, iconSet, size = 18, color }) {
  const name = icon || 'flash-outline';
  if (iconSet === 'mci') {
    return <MaterialCommunityIcons name={name} size={size} color={color} />;
  }
  if (iconSet === 'feather') {
    return <Feather name={name} size={size} color={color} />;
  }
  if (iconSet === 'fa5') {
    return <FontAwesome5 name={name} size={Math.round(size * 0.88)} color={color} brand />;
  }
  return <Ionicons name={name} size={size} color={color} />;
});

const GlassInputShell = React.memo(function GlassInputShell({
  glassOn,
  isDark,
  border,
  C,
  style,
  children,
}) {
  if (!glassOn) {
    return (
      <View
        style={[
          styles.inputMatteWrap,
          {
            backgroundColor: C.key,
            borderColor: border,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }
  return (
    <View
      style={[
        styles.inputGlassWrap,
        getLiquidGlassBorder(isDark),
        {
          backgroundColor: isDark ? 'rgba(6,10,18,0.46)' : 'rgba(255,255,255,0.72)',
        },
        style,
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
        style={styles.inputTopGlint}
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
        style={styles.inputBottomGlint}
      />
      {children}
    </View>
  );
});

const OptionChip = React.memo(function OptionChip({
  label,
  active,
  badge,
  onPress,
  glassOn,
  isDark,
  ACCENT,
  C,
  border,
  textColor,
  onAccentColor,
  font,
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.optChip,
        active
          ? [
              { backgroundColor: ACCENT, borderColor: ACCENT },
              glassOn && {
                borderWidth: 1.25,
                borderTopColor: isDark ? 'rgba(255,255,255,0.84)' : 'rgba(255,255,255,0.95)',
                borderLeftColor: isDark ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.68)',
                borderRightColor: ACCENT,
                borderBottomColor: isDark ? 'rgba(255,255,255,0.36)' : ACCENT,
              },
            ]
          : glassOn
            ? [
                getLiquidGlassBorder(isDark),
                { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.68)' },
              ]
            : { backgroundColor: C.subtle, borderColor: border },
      ]}
    >
      <Text
        style={[
          styles.optChipText,
          font,
          { color: active ? onAccentColor : textColor },
        ]}
        numberOfLines={1}
      >
        {badge ? `${badge}. ` : ''}
        {label}
      </Text>
    </Pressable>
  );
});

function kindCaption(draft) {
  if (!draft) return 'Komut';
  if (draft.kind === 'widget') {
    const meta = draft.widgetType ? WIDGET_MAP[draft.widgetType] : null;
    return meta ? `Widget · ${meta.group}` : 'Widget';
  }
  if (draft.kind === 'macro') return 'Makro';
  if (draft.kind === 'shortcut') return 'Özel Kısayol';
  if (draft.kind === 'page') return 'Sayfaya Git';
  if (draft.kind === 'timer') return 'Zamanlayıcı';
  return 'Komut';
}

const DeckSlotModal = React.memo(function DeckSlotModal({
  visible,
  slotIndex,
  existingSlot,
  cats = [],
  macros = [],
  shortcuts = [],
  deckPages = [],
  activePageId,
  settings,
  onSave,
  onRemove,
  onClose,
}) {
  const theme = useTheme();
  const r = useResponsive();
  const { C, ACCENT, RED, shape, classicUi, isLight } = theme;
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const showSheen = glassOn && !shape.pixel;
  const font = fontOf(shape);

  const [mode, setMode] = useState('pick');
  const [tab, setTab] = useState('controls');
  const [catFilter, setCatFilter] = useState('all');
  const [widgetGroup, setWidgetGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null);
  const [newScLabel, setNewScLabel] = useState('');
  const [newScTarget, setNewScTarget] = useState('');
  const [scCmdCat, setScCmdCat] = useState('');
  const [countdownDateInput, setCountdownDateInput] = useState('');
  const [viewportSize, setViewportSize] = useState(null);

  const handleViewportLayout = useCallback(
    (e) => {
      const { width, height } = e.nativeEvent.layout;
      const nextW = Math.round(width);
      const nextH = Math.round(height);
      if (isStaleOrientationLayout(nextW, nextH, r.isLandscape)) return;
      setViewportSize((prev) =>
        shouldUpdateLayoutSize(prev, { w: nextW, h: nextH }, 1)
          ? { w: nextW, h: nextH }
          : prev
      );
    },
    [r.isLandscape]
  );

  useEffect(() => {
    if (!visible) return;
    setSearch('');
    setCatFilter('all');
    setWidgetGroup('all');
    setNewScLabel('');
    setNewScTarget('');
    setScCmdCat(cats[0] ? cats[0].key : '');
    if (existingSlot) {
      const nextDraft = {
        ...existingSlot,
        ...(existingSlot.kind === 'widget'
          ? { widgetConfig: { ...(existingSlot.widgetConfig || {}) } }
          : {}),
      };
      setDraft(nextDraft);
      setTab(existingSlot.kind === 'widget' ? 'widgets' : 'controls');
      setCountdownDateInput(
        existingSlot.kind === 'widget' && existingSlot.widgetConfig && typeof existingSlot.widgetConfig.date === 'string'
          ? existingSlot.widgetConfig.date
          : (settings && settings.countdown && settings.countdown.date) || ''
      );
      setMode('edit');
    } else {
      setDraft(null);
      setTab('controls');
      setCountdownDateInput((settings && settings.countdown && settings.countdown.date) || '');
      setMode('pick');
    }
  }, [visible, existingSlot, slotIndex, cats, settings]);

  const normalizedQuery = search.trim().toLocaleLowerCase('tr');

  const filteredCategories = useMemo(() => {
    const list = Array.isArray(cats) ? cats : [];
    if (catFilter === 'macros' || catFilter === 'special') return [];
    const scoped = catFilter === 'all' ? list : list.filter((c) => c.key === catFilter);
    if (!normalizedQuery) return scoped;
    return scoped
      .map((cat) => {
        const catMatch = String(cat.title || '').toLocaleLowerCase('tr').includes(normalizedQuery);
        const items = (cat.items || []).filter(
          (it) =>
            catMatch ||
            String(it.label || '').toLocaleLowerCase('tr').includes(normalizedQuery) ||
            String(it.id || '').toLocaleLowerCase('tr').includes(normalizedQuery)
        );
        return { ...cat, items };
      })
      .filter((cat) => cat.items.length > 0);
  }, [cats, catFilter, normalizedQuery]);

  const filteredMacros = useMemo(() => {
    const list = Array.isArray(macros) ? macros : [];
    if (!normalizedQuery) return list;
    return list.filter((m) => String(m.name || '').toLocaleLowerCase('tr').includes(normalizedQuery));
  }, [macros, normalizedQuery]);

  const filteredShortcuts = useMemo(() => {
    const list = Array.isArray(shortcuts) ? shortcuts : [];
    if (!normalizedQuery) return list;
    return list.filter(
      (sc) =>
        String(sc.label || '').toLocaleLowerCase('tr').includes(normalizedQuery) ||
        String(sc.target || '').toLocaleLowerCase('tr').includes(normalizedQuery)
    );
  }, [shortcuts, normalizedQuery]);

  const targetDeckPages = useMemo(() => {
    const list = Array.isArray(deckPages) ? deckPages : [];
    if (!normalizedQuery) return list;
    return list.filter(
      (p) =>
        String(p.name || '').toLocaleLowerCase('tr').includes(normalizedQuery) ||
        'sayfaya git'.includes(normalizedQuery)
    );
  }, [deckPages, normalizedQuery]);

  const timerMatchesQuery =
    !normalizedQuery ||
    'zamanlayıcıyı aç'.includes(normalizedQuery) ||
    'zamanlayıcı'.includes(normalizedQuery) ||
    'kronometre'.includes(normalizedQuery) ||
    'geri sayım'.includes(normalizedQuery);

  const groupedWidgets = useMemo(() => {
    const groups = widgetGroup === 'all' ? WIDGET_GROUPS : WIDGET_GROUPS.filter((g) => g === widgetGroup);
    return groups
      .map((group) => {
        const items = WIDGETS.filter((w) => {
          if (w.group !== group) return false;
          if (!normalizedQuery) return true;
          return (
            String(w.title || '').toLocaleLowerCase('tr').includes(normalizedQuery) ||
            String(w.id || '').toLocaleLowerCase('tr').includes(normalizedQuery) ||
            String(w.group || '').toLocaleLowerCase('tr').includes(normalizedQuery)
          );
        });
        return { group, items };
      })
      .filter((entry) => entry.items.length > 0);
  }, [widgetGroup, normalizedQuery]);

  const applyPickedSlot = useCallback(
    (nextSlot) => {
      if (existingSlot) {
        setDraft((prev) => ({
          ...nextSlot,
          color: nextSlot.color !== undefined ? nextSlot.color : (prev && prev.color) || null,
        }));
        if (nextSlot.kind === 'widget' && nextSlot.widgetType === 'countdown') {
          setCountdownDateInput((settings && settings.countdown && settings.countdown.date) || '');
        }
        setMode('edit');
        return;
      }
      if (onSave) onSave(nextSlot);
    },
    [existingSlot, onSave, settings]
  );

  const handlePickCommand = useCallback(
    (item) => {
      applyPickedSlot({
        kind: 'cmd',
        refId: item.id,
        label: item.label || item.id,
        icon: item.icon || 'flash-outline',
        iconSet: libToIconSet(item.lib),
        color: normalizeColor(item.danger ? '@red' : item.color, RED),
        repeat: Boolean(item.repeat),
      });
    },
    [RED, applyPickedSlot]
  );

  const handlePickMacro = useCallback(
    (m) => {
      applyPickedSlot({
        kind: 'macro',
        refId: m.id,
        label: m.name || 'Makro',
        icon: m.icon || 'git-network-outline',
        iconSet: 'ion',
        color: normalizeColor(m.color, RED) || '#8B5CF6',
        repeat: false,
      });
    },
    [RED, applyPickedSlot]
  );

  const handlePickShortcut = useCallback(
    (sc) => {
      applyPickedSlot({
        kind: 'shortcut',
        refId: sc.target,
        label: sc.label || 'Kısayol',
        icon: sc.icon || 'open-outline',
        iconSet: 'ion',
        color: normalizeColor(sc.color, RED) || '#0EA5E9',
        repeat: false,
      });
    },
    [RED, applyPickedSlot]
  );

  const handleCreateQuickShortcut = useCallback(() => {
    const target = newScTarget.trim();
    if (!target) return;
    const label = newScLabel.trim() || 'Kısayol';
    applyPickedSlot({
      kind: 'shortcut',
      refId: target,
      label,
      icon: /^https?:\/\//i.test(target) ? 'globe-outline' : 'open-outline',
      iconSet: 'ion',
      color: '#0EA5E9',
      repeat: false,
    });
  }, [newScLabel, newScTarget, applyPickedSlot]);

  const handlePickPageJump = useCallback(
    (pg) => {
      applyPickedSlot({
        kind: 'page',
        refId: pg.id,
        label: pg.name || 'Sayfa',
        icon: 'layers-outline',
        iconSet: 'ion',
        color: '#A855F7',
        repeat: false,
      });
    },
    [applyPickedSlot]
  );

  const handlePickTimer = useCallback(() => {
    applyPickedSlot({
      kind: 'timer',
      refId: 'timer',
      label: 'Zamanlayıcı',
      icon: 'timer-outline',
      iconSet: 'ion',
      color: '#EC4899',
      repeat: false,
    });
  }, [applyPickedSlot]);

  const handlePickWidget = useCallback(
    (w) => {
      applyPickedSlot({
        kind: 'widget',
        refId: w.id,
        widgetType: w.id,
        widgetConfig: {},
        label: w.title,
        icon: w.icon || 'grid-outline',
        iconSet: 'ion',
        color: null,
        repeat: false,
      });
    },
    [applyPickedSlot]
  );

  const updateWidgetConfig = useCallback((updater) => {
    setDraft((prev) => {
      if (!prev || prev.kind !== 'widget') return prev;
      const curCfg = prev.widgetConfig && typeof prev.widgetConfig === 'object' ? prev.widgetConfig : {};
      const nextCfg = typeof updater === 'function' ? updater(curCfg) : { ...curCfg, ...updater };
      return { ...prev, widgetConfig: nextCfg };
    });
  }, []);

  const handleSaveEdit = useCallback(() => {
    if (!draft || !onSave) return;
    const fallbackLabel =
      draft.kind === 'widget' && draft.widgetType && WIDGET_MAP[draft.widgetType]
        ? WIDGET_MAP[draft.widgetType].title
        : existingSlot?.label || 'Tuş';
    onSave({
      ...draft,
      label: (draft.label || '').trim() || fallbackLabel,
    });
  }, [draft, existingSlot, onSave]);

  if (!visible) return null;

  const border = glassOn
    ? isDark
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(15,23,42,0.10)'
    : classicUi
      ? C.hairline
      : C.line;
  const radius = glassOn ? 24 : classicUi ? 20 : Math.min(shape.card || 18, 22);
  const hasValidViewport =
    viewportSize && !isStaleOrientationLayout(viewportSize.w, viewportSize.h, r.isLandscape);
  const effW = hasValidViewport ? viewportSize.w : r.width;
  const effH = hasValidViewport ? viewportSize.h : r.height;
  const padLeft = Math.max(14, r.edgeInsets.left + 12);
  const padRight = Math.max(14, r.edgeInsets.right + 12);
  const padTop = Math.max(12, r.edgeInsets.top + 8);
  const padBottom = Math.max(12, r.edgeInsets.bottom + 8);
  const availW = Math.max(260, effW - padLeft - padRight);
  const availH = Math.max(220, effH - padTop - padBottom);
  const maxW = r.isLandscape ? Math.min(availW, 640) : Math.min(availW, 480);
  const maxH = availH;
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';

  const titleColor = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title;
  const textColor = glassOn ? (isDark ? '#f1f5f9' : '#0f172a') : C.text;
  const subColor = glassOn ? (isDark ? 'rgba(203,213,225,0.85)' : 'rgba(51,65,85,0.82)') : C.sub;
  const placeholderColor = glassOn
    ? isDark
      ? 'rgba(148,163,184,0.68)'
      : 'rgba(71,85,105,0.58)'
    : C.dim;
  const onAccentColor = C.accentFg || C.onAccent || '#ffffff';

  const rowBg = glassOn
    ? isDark
      ? 'rgba(255,255,255,0.065)'
      : 'rgba(255,255,255,0.68)'
    : C.key;

  const modalTitle =
    mode === 'edit'
      ? draft && draft.kind === 'widget'
        ? "Widget'ı Düzenle"
        : 'Tuşu Düzenle'
      : existingSlot
        ? 'Hücreyi Değiştir'
        : 'Hücreye Öğe Ata';

  const chipSharedProps = {
    glassOn,
    isDark,
    ACCENT,
    C,
    border,
    textColor,
    onAccentColor,
    font,
  };

  const renderActionRow = (key, icon, iconSet, color, label, sub, onPress, disabled = false) => {
    const tint = color || ACCENT;
    return (
      <Pressable
        key={key}
        onPress={onPress}
        disabled={disabled}
        style={[
          styles.actionRow,
          {
            backgroundColor: rowBg,
            borderColor: border,
            opacity: disabled ? 0.45 : 1,
          },
          glassOn && getLiquidGlassBorder(isDark),
        ]}
      >
        {showSheen ? <GlassCardSheen radius={14} isDark={isDark} /> : null}
        <GlassIconWell
          size={36}
          radius={11}
          color={tint}
          fallbackBg={withAlpha(tint, isLight ? 0.13 : 0.18)}
          isLiquidGlass={glassOn}
        >
          <SlotGlyph
            icon={icon}
            iconSet={iconSet}
            size={18}
            color={glassOn && isDark ? '#F8FAFC' : tint}
          />
        </GlassIconWell>
        <View style={styles.actionRowBody}>
          <Text style={[styles.actionRowTitle, font, { color: textColor }]} numberOfLines={1}>
            {label}
          </Text>
          {sub ? (
            <Text style={[styles.actionRowSub, font, { color: subColor }]} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </View>
        <Ionicons
          name={disabled ? 'checkmark-circle' : 'chevron-forward'}
          size={16}
          color={disabled ? ACCENT : subColor}
        />
      </Pressable>
    );
  };

  const renderWidgetOptions = () => {
    if (!draft || draft.kind !== 'widget') return null;
    const wType = draft.widgetType;
    const cfg = draft.widgetConfig && typeof draft.widgetConfig === 'object' ? draft.widgetConfig : {};

    if (wType === 'clock') {
      const styleVal = cfg.style || (settings && settings.clock && settings.clock.style) || 'stacked';
      const h24Val = typeof cfg.h24 === 'boolean' ? cfg.h24 : settings && settings.clock ? settings.clock.h24 : true;
      const secVal = typeof cfg.seconds === 'boolean' ? cfg.seconds : settings && settings.clock ? settings.clock.seconds : false;
      return (
        <>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 16 }]}>SAAT ÇEŞİDİ</Text>
          <View style={styles.optWrap}>
            {CLOCK_STYLES.map((c) => (
              <OptionChip
                key={c.id}
                label={c.title}
                active={styleVal === c.id}
                onPress={() => updateWidgetConfig({ style: c.id })}
                {...chipSharedProps}
              />
            ))}
          </View>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 14 }]}>SAAT SEÇENEKLERİ</Text>
          <View style={styles.optWrap}>
            <OptionChip
              label="24 saat"
              active={h24Val}
              onPress={() => updateWidgetConfig({ h24: !h24Val })}
              {...chipSharedProps}
            />
            <OptionChip
              label="Saniye"
              active={secVal}
              onPress={() => updateWidgetConfig({ seconds: !secVal })}
              {...chipSharedProps}
            />
          </View>
        </>
      );
    }

    if (wType === 'perf') {
      const metricsVal = Array.isArray(cfg.metrics)
        ? cfg.metrics
        : (settings && settings.perf && settings.perf.metrics) || [];
      const chartVal = cfg.chart || (settings && settings.perf && settings.perf.chart) || 'none';
      return (
        <>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 16 }]}>HIZLI SEÇİM</Text>
          <View style={styles.optWrap}>
            <OptionChip
              label="Tümü"
              active={metricsVal.length === METRICS.length}
              onPress={() => updateWidgetConfig({ metrics: METRICS.map((m) => m.id) })}
              {...chipSharedProps}
            />
            <OptionChip
              label="Sıcaklıklar"
              active={false}
              onPress={() =>
                updateWidgetConfig({ metrics: METRICS.filter((m) => /Temp|gpuHot/.test(m.id)).map((m) => m.id) })
              }
              {...chipSharedProps}
            />
            <OptionChip
              label="Temizle"
              active={false}
              onPress={() => updateWidgetConfig({ metrics: [] })}
              {...chipSharedProps}
            />
          </View>
          {Object.entries(METRIC_GROUPS).map(([grpName, list]) => (
            <View key={grpName} style={{ marginTop: 12 }}>
              <Text style={[styles.kicker, font, { color: subColor }]}>{grpName.toLocaleUpperCase('tr')}</Text>
              <View style={styles.optWrap}>
                {list.map((m) => (
                  <OptionChip
                    key={m.id}
                    label={m.label}
                    active={metricsVal.includes(m.id)}
                    onPress={() => updateWidgetConfig({ metrics: toggleIn(metricsVal, m.id) })}
                    {...chipSharedProps}
                  />
                ))}
              </View>
            </View>
          ))}
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 14 }]}>GRAFİK</Text>
          <View style={styles.optWrap}>
            {PERF_CHART_OPTIONS.map(([v, label]) => (
              <OptionChip
                key={v}
                label={label}
                active={chartVal === v}
                onPress={() => updateWidgetConfig({ chart: v })}
                {...chipSharedProps}
              />
            ))}
          </View>
        </>
      );
    }

    if (wType === 'world') {
      const idsVal = Array.isArray(cfg.ids)
        ? cfg.ids
        : (settings && Array.isArray(settings.world) && settings.world) || [];
      return (
        <>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 16 }]}>ŞEHİRLER</Text>
          <View style={styles.optWrap}>
            {WORLD_CITIES.map((c) => {
              const idx = idsVal.indexOf(c.id);
              return (
                <OptionChip
                  key={c.id}
                  label={c.title}
                  badge={idx >= 0 ? idx + 1 : null}
                  active={idx >= 0}
                  onPress={() => updateWidgetConfig({ ids: toggleIn(idsVal, c.id) })}
                  {...chipSharedProps}
                />
              );
            })}
          </View>
        </>
      );
    }

    if (wType === 'countdown') {
      const labelVal =
        typeof cfg.label === 'string' ? cfg.label : (settings && settings.countdown && settings.countdown.label) || '';
      return (
        <>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 16 }]}>HEDEF</Text>
          <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C} style={{ marginBottom: 8 }}>
            <TextInput
              value={labelVal}
              onChangeText={(v) => updateWidgetConfig({ label: v })}
              placeholder="Başlık (örn. Tatil)"
              placeholderTextColor={placeholderColor}
              maxLength={24}
              style={[styles.inputField, font, { color: titleColor }]}
            />
          </GlassInputShell>
          <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C}>
            <TextInput
              value={countdownDateInput}
              onChangeText={(v) => {
                setCountdownDateInput(v);
                if (v === '' || /^\d{4}-\d{1,2}-\d{1,2}$/.test(v)) {
                  updateWidgetConfig({ date: v });
                }
              }}
              placeholder="YYYY-AA-GG (boş = yılbaşı)"
              placeholderTextColor={placeholderColor}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              style={[styles.inputField, font, { color: titleColor }]}
            />
          </GlassInputShell>
        </>
      );
    }

    if (wType === 'weather' || wType === 'hourly') {
      const unitVal = cfg.unit || (settings && settings.weather && settings.weather.unit) || 'C';
      return (
        <>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 16 }]}>SICAKLIK BİRİMİ</Text>
          <View style={styles.optWrap}>
            <OptionChip
              label="°C (Santigrat)"
              active={unitVal === 'C'}
              onPress={() => updateWidgetConfig({ unit: 'C' })}
              {...chipSharedProps}
            />
            <OptionChip
              label="°F (Fahrenhayt)"
              active={unitVal === 'F'}
              onPress={() => updateWidgetConfig({ unit: 'F' })}
              {...chipSharedProps}
            />
          </View>
        </>
      );
    }

    if (wType === 'shortcut') {
      const baseSc = (settings && settings.shortcut) || { type: 'cmd', target: '', cmd: null, macroId: null };
      const scType = cfg.type || baseSc.type || 'cmd';
      const scTarget = typeof cfg.target === 'string' ? cfg.target : baseSc.target || '';
      const scCmd = cfg.cmd !== undefined ? cfg.cmd : baseSc.cmd;
      const scMacroId = cfg.macroId !== undefined ? cfg.macroId : baseSc.macroId;
      const activeCatKey = scCmdCat || (cats[0] ? cats[0].key : '');
      const catItems = (cats.find((c) => c.key === activeCatKey) || { items: [] }).items;
      return (
        <>
          <Text style={[styles.kicker, font, { color: subColor, marginTop: 16 }]}>KISAYOL TÜRÜ</Text>
          <View style={styles.optWrap}>
            <OptionChip
              label="Komut"
              active={scType !== 'open_target' && scType !== 'macro'}
              onPress={() => updateWidgetConfig({ type: 'cmd' })}
              {...chipSharedProps}
            />
            <OptionChip
              label="Dosya / Klasör / URL"
              active={scType === 'open_target'}
              onPress={() => updateWidgetConfig({ type: 'open_target' })}
              {...chipSharedProps}
            />
            <OptionChip
              label="Makro"
              active={scType === 'macro'}
              onPress={() => updateWidgetConfig({ type: 'macro' })}
              {...chipSharedProps}
            />
          </View>

          {scType === 'open_target' ? (
            <>
              <Text style={[styles.kicker, font, { color: subColor, marginTop: 12 }]}>HEDEF</Text>
              <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C}>
                <TextInput
                  value={scTarget}
                  onChangeText={(v) => updateWidgetConfig({ target: v })}
                  placeholder="https://… veya C:\Klasör"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={500}
                  style={[styles.inputField, font, { color: titleColor }]}
                />
              </GlassInputShell>
            </>
          ) : scType === 'macro' ? (
            <>
              <Text style={[styles.kicker, font, { color: subColor, marginTop: 12 }]}>MAKRO</Text>
              {macros.length > 0 ? (
                <View style={styles.optWrap}>
                  {macros.map((m) => (
                    <OptionChip
                      key={m.id}
                      label={m.name || 'Makro'}
                      active={scMacroId === m.id}
                      onPress={() => updateWidgetConfig({ macroId: m.id })}
                      {...chipSharedProps}
                    />
                  ))}
                </View>
              ) : (
                <Text style={[styles.emptyInline, font, { color: subColor }]}>
                  Henüz kayıtlı makro bulunmuyor.
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={[styles.kicker, font, { color: subColor, marginTop: 12 }]}>KOMUT KATEGORİSİ</Text>
              <View style={styles.optWrap}>
                {cats.map((c) => (
                  <OptionChip
                    key={c.key}
                    label={c.title}
                    active={activeCatKey === c.key}
                    onPress={() => setScCmdCat(c.key)}
                    {...chipSharedProps}
                  />
                ))}
              </View>
              <Text style={[styles.kicker, font, { color: subColor, marginTop: 12 }]}>KOMUT</Text>
              <View style={styles.optWrap}>
                {catItems.map((it) => (
                  <OptionChip
                    key={it.id}
                    label={it.label}
                    active={scCmd === it.id}
                    onPress={() => updateWidgetConfig({ cmd: it.id })}
                    {...chipSharedProps}
                  />
                ))}
              </View>
            </>
          )}
        </>
      );
    }

    return null;
  };

  const showMacrosSection = catFilter === 'macros' || (catFilter === 'all' && (filteredMacros.length > 0 || !normalizedQuery));
  const showShortcutsSection = catFilter === 'macros' || (catFilter === 'all' && filteredShortcuts.length > 0);
  const showNewShortcutSection = catFilter === 'macros' || (catFilter === 'all' && !normalizedQuery);
  const showSpecialSection = catFilter === 'special' || (catFilter === 'all' && (timerMatchesQuery || targetDeckPages.length > 0));

  const controlsHasAnyResult =
    filteredCategories.length > 0 ||
    (catFilter === 'all' && (filteredMacros.length > 0 || filteredShortcuts.length > 0 || timerMatchesQuery || targetDeckPages.length > 0 || !normalizedQuery)) ||
    catFilter === 'macros' ||
    (catFilter === 'special' && (timerMatchesQuery || targetDeckPages.length > 0));

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        onLayout={handleViewportLayout}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.dim,
          {
            paddingLeft: padLeft,
            paddingRight: padRight,
            paddingTop: padTop,
            paddingBottom: padBottom,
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
            styles.cardShadow,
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
              styles.card,
              glassOn
                ? [{ borderRadius: radius, backgroundColor: 'transparent' }, getLiquidGlassBorder(isDark)]
                : [
                    surface(theme, radius),
                    {
                      backgroundColor: C.card,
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
                      backgroundColor: isDark ? 'rgba(14,18,28,0.84)' : 'rgba(248,250,255,0.88)',
                    },
                  ]}
                />
                {showSheen ? <GlassCardSheen radius={radius} isDark={isDark} /> : null}
              </>
            ) : null}

            <View
              style={[
                styles.header,
                {
                  borderBottomColor: border,
                  height: r.isShortLandscape ? 46 : 54,
                },
              ]}
            >
              <View style={styles.headerLeft}>
                {mode === 'pick' && existingSlot ? (
                  <Pressable
                    onPress={() => setMode('edit')}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Geri"
                    style={[
                      styles.closeBtn,
                      { marginRight: 10 },
                      glassOn
                        ? [
                            styles.closeBtnGlass,
                            getLiquidGlassBorder(isDark),
                            {
                              backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.68)',
                            },
                          ]
                        : { backgroundColor: C.subtle, borderColor: border },
                    ]}
                  >
                    <Ionicons name="chevron-back" size={18} color={glassOn ? (isDark ? '#e2e8f0' : '#334155') : C.sub} />
                  </Pressable>
                ) : null}
                <Text
                  style={[
                    styles.title,
                    font,
                    {
                      color: titleColor,
                      fontSize: r.fs(16.5, 15, 19),
                    },
                  ]}
                  numberOfLines={1}
                >
                  {modalTitle}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[
                  styles.closeBtn,
                  glassOn
                    ? [
                        styles.closeBtnGlass,
                        getLiquidGlassBorder(isDark),
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.68)',
                        },
                      ]
                    : { backgroundColor: C.subtle, borderColor: border },
                ]}
              >
                {glassOn ? (
                  <LinearGradient
                    pointerEvents="none"
                    colors={
                      isDark
                        ? ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']
                        : ['rgba(255,255,255,0.90)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
                    }
                    locations={[0, 0.5, 1]}
                    start={{ x: 0.3, y: 0 }}
                    end={{ x: 0.7, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <Ionicons
                  name="close"
                  size={18}
                  color={glassOn ? (isDark ? '#e2e8f0' : '#334155') : C.sub}
                />
              </Pressable>
            </View>

            {mode === 'edit' && draft ? (
              <>
                <ScrollView
                  style={styles.listScroll}
                  contentContainerStyle={[
                    styles.body,
                    { padding: r.isShortLandscape ? 12 : 18 },
                  ]}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View
                    style={[
                      styles.previewCard,
                      {
                        backgroundColor: rowBg,
                        borderColor: border,
                      },
                      glassOn && getLiquidGlassBorder(isDark),
                    ]}
                  >
                    {showSheen ? <GlassCardSheen radius={16} isDark={isDark} /> : null}
                    <GlassIconWell
                      size={48}
                      radius={15}
                      color={draft.color || ACCENT}
                      fallbackBg={withAlpha(draft.color || ACCENT, isLight ? 0.14 : 0.18)}
                      isLiquidGlass={glassOn}
                    >
                      <SlotGlyph
                        icon={draft.icon || (draft.widgetType && WIDGET_MAP[draft.widgetType]?.icon) || 'grid-outline'}
                        iconSet={draft.iconSet}
                        size={24}
                        color={glassOn && isDark ? '#F8FAFC' : draft.color || ACCENT}
                      />
                    </GlassIconWell>
                    <View style={{ flex: 1, marginLeft: 14, minWidth: 0 }}>
                      <Text style={[styles.previewTitle, font, { color: titleColor }]} numberOfLines={1}>
                        {draft.label || (draft.widgetType && WIDGET_MAP[draft.widgetType]?.title) || 'Tuş'}
                      </Text>
                      <Text style={[styles.previewSub, font, { color: subColor }]} numberOfLines={1}>
                        {kindCaption(draft)}
                        {draft.repeat ? ' · Basılı tutma' : ''}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setMode('pick')}
                      style={[
                        styles.replaceBtn,
                        glassOn
                          ? [
                              styles.btnGlass,
                              getLiquidGlassBorder(isDark),
                              {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.72)',
                              },
                            ]
                          : { backgroundColor: C.subtle, borderColor: border },
                      ]}
                    >
                      {showSheen ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
                      <Ionicons name="swap-horizontal-outline" size={14} color={ACCENT} />
                      <Text style={[styles.replaceBtnText, font, { color: ACCENT }]}>Değiştir</Text>
                    </Pressable>
                  </View>

                  <Text style={[styles.kicker, font, { color: subColor }]}>GÖRÜNEN ETİKET</Text>
                  <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C}>
                    <TextInput
                      value={draft.label || ''}
                      onChangeText={(v) => setDraft((p) => (p ? { ...p, label: v } : p))}
                      placeholder={draft.kind === 'widget' ? 'Widget etiketi' : 'Tuş etiketi'}
                      placeholderTextColor={placeholderColor}
                      maxLength={32}
                      style={[styles.inputField, font, { color: titleColor }]}
                    />
                  </GlassInputShell>

                  <Text style={[styles.kicker, font, { color: subColor, marginTop: 14 }]}>VURGU RENGİ</Text>
                  <View style={styles.swatchGrid}>
                    {SLOT_COLORS.map((col, idx) => {
                      const active = (draft.color || null) === col;
                      const swatchColor = col || ACCENT;
                      return (
                        <Pressable
                          key={col || `default_${idx}`}
                          onPress={() => setDraft((p) => (p ? { ...p, color: col } : p))}
                          hitSlop={4}
                          style={[
                            styles.swatchRing,
                            active && {
                              borderColor: glassOn ? '#FFFFFF' : titleColor,
                              shadowColor: swatchColor,
                              shadowOpacity: glassOn ? 0.85 : 0.25,
                              shadowRadius: 8,
                              shadowOffset: { width: 0, height: 0 },
                              elevation: 4,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.swatchCore,
                              {
                                backgroundColor: swatchColor,
                                borderColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.16)',
                              },
                            ]}
                          >
                            {glassOn ? (
                              <LinearGradient
                                pointerEvents="none"
                                colors={['rgba(255,255,255,0.68)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
                                locations={[0, 0.45, 1]}
                                start={{ x: 0.25, y: 0 }}
                                end={{ x: 0.75, y: 1 }}
                                style={StyleSheet.absoluteFill}
                              />
                            ) : null}
                            {!col ? <Ionicons name="color-wand-outline" size={13} color="#FFFFFF" /> : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>

                  {renderWidgetOptions()}
                </ScrollView>

                <View
                  style={[
                    styles.actions,
                    {
                      borderTopColor: border,
                      paddingVertical: r.isShortLandscape ? 10 : 14,
                    },
                  ]}
                >
                  <Pressable
                    onPress={onRemove}
                    style={[
                      styles.btn,
                      glassOn
                        ? [
                            styles.btnGlass,
                            getLiquidGlassBorder(isDark, 'rgba(239,68,68,0.42)'),
                            { backgroundColor: 'rgba(239,68,68,0.18)' },
                          ]
                        : { borderColor: 'rgba(239,68,68,0.38)', backgroundColor: 'rgba(239,68,68,0.12)' },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={15} color={RED} style={{ marginRight: 5 }} />
                    <Text style={[styles.btnText, font, { color: RED }]}>Boşalt</Text>
                  </Pressable>

                  <View style={styles.actionsRight}>
                    <Pressable
                      onPress={onClose}
                      style={[
                        styles.btn,
                        glassOn
                          ? [
                              styles.btnGlass,
                              getLiquidGlassBorder(isDark),
                              {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.66)',
                              },
                            ]
                          : { borderColor: border, backgroundColor: C.subtle },
                      ]}
                    >
                      {showSheen ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
                      <Text style={[styles.btnText, font, { color: textColor }]}>Vazgeç</Text>
                    </Pressable>

                    <Pressable
                      onPress={handleSaveEdit}
                      style={[
                        styles.applyOuter,
                        glassOn && {
                          borderRadius: 999,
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
                          styles.btn,
                          {
                            borderColor: ACCENT,
                            backgroundColor: ACCENT,
                          },
                          glassOn && {
                            borderRadius: 999,
                            borderWidth: 1.5,
                            borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                            borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                            borderRightColor: ACCENT,
                            borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
                            overflow: 'hidden',
                          },
                        ]}
                      >
                        {glassOn ? (
                          <>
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
                              style={styles.applyTopGlint}
                            />
                          </>
                        ) : null}
                        <Text style={[styles.btnText, font, { color: onAccentColor }]}>Kaydet</Text>
                      </View>
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.pickerControls,
                    {
                      paddingTop: r.isShortLandscape ? 8 : 14,
                      paddingBottom: r.isShortLandscape ? 4 : 8,
                    },
                  ]}
                >
                  <View style={styles.tabRow}>
                    {PICKER_TABS.map((t) => {
                      const active = tab === t.key;
                      return (
                        <Pressable
                          key={t.key}
                          onPress={() => setTab(t.key)}
                          style={[
                            styles.tabPill,
                            glassOn && { borderRadius: 999, overflow: 'hidden' },
                            active
                              ? [
                                  { backgroundColor: ACCENT, borderColor: ACCENT },
                                  glassOn && {
                                    borderWidth: 1.5,
                                    borderTopColor: isDark ? 'rgba(255,255,255,0.86)' : 'rgba(255,255,255,0.95)',
                                    borderLeftColor: isDark ? 'rgba(255,255,255,0.54)' : 'rgba(255,255,255,0.68)',
                                    borderRightColor: ACCENT,
                                    borderBottomColor: isDark ? 'rgba(255,255,255,0.38)' : ACCENT,
                                  },
                                ]
                              : glassOn
                                ? [
                                    getLiquidGlassBorder(isDark),
                                    { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.62)' },
                                  ]
                                : { backgroundColor: C.subtle, borderColor: border },
                          ]}
                        >
                          {glassOn && active ? (
                            <LinearGradient
                              pointerEvents="none"
                              colors={['rgba(255,255,255,0.40)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                              locations={[0, 0.5, 1]}
                              start={{ x: 0.5, y: 0 }}
                              end={{ x: 0.5, y: 1 }}
                              style={StyleSheet.absoluteFill}
                            />
                          ) : null}
                          <Ionicons
                            name={t.icon}
                            size={15}
                            color={active ? onAccentColor : subColor}
                            style={{ marginRight: 6 }}
                          />
                          <Text
                            style={[
                              styles.tabPillText,
                              font,
                              { color: active ? onAccentColor : textColor },
                            ]}
                            numberOfLines={1}
                          >
                            {t.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C} style={styles.searchShell}>
                    <Ionicons name="search" size={16} color={subColor} style={{ marginRight: 8 }} />
                    <TextInput
                      value={search}
                      onChangeText={setSearch}
                      placeholder={
                        tab === 'widgets' ? 'Widget ara…' : 'Komut, makro, kısayol veya aksiyon ara…'
                      }
                      placeholderTextColor={placeholderColor}
                      autoCorrect={false}
                      style={[styles.inputField, font, { color: titleColor }]}
                    />
                    {search.length > 0 ? (
                      <Pressable onPress={() => setSearch('')} hitSlop={8}>
                        <Ionicons name="close-circle" size={17} color={subColor} />
                      </Pressable>
                    ) : null}
                  </GlassInputShell>

                  {tab === 'controls' ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.catFilterRow}
                    >
                      {[
                        { key: 'all', title: 'Tümü' },
                        { key: 'special', title: 'Özel' },
                        { key: 'macros', title: 'Makro & Kısayol' },
                        ...cats.map((c) => ({ key: c.key, title: c.title })),
                      ].map((chip) => {
                        const active = catFilter === chip.key;
                        return (
                          <Pressable
                            key={chip.key}
                            onPress={() => setCatFilter(chip.key)}
                            style={[
                              styles.catChip,
                              active
                                ? { backgroundColor: C.accentSoft, borderColor: ACCENT }
                                : { backgroundColor: rowBg, borderColor: border },
                            ]}
                          >
                            <Text
                              style={[
                                styles.catChipText,
                                font,
                                { color: active ? ACCENT : subColor },
                              ]}
                            >
                              {chip.title}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.catFilterRow}
                    >
                      {['all', ...WIDGET_GROUPS].map((grp) => {
                        const active = widgetGroup === grp;
                        return (
                          <Pressable
                            key={grp}
                            onPress={() => setWidgetGroup(grp)}
                            style={[
                              styles.catChip,
                              active
                                ? { backgroundColor: C.accentSoft, borderColor: ACCENT }
                                : { backgroundColor: rowBg, borderColor: border },
                            ]}
                          >
                            <Text
                              style={[
                                styles.catChipText,
                                font,
                                { color: active ? ACCENT : subColor },
                              ]}
                            >
                              {grp === 'all' ? 'Tümü' : grp}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>

                <ScrollView
                  style={styles.listScroll}
                  contentContainerStyle={styles.listBody}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {tab === 'controls' ? (
                    controlsHasAnyResult ? (
                      <>
                        {showSpecialSection ? (
                          <View style={styles.sectionBlock}>
                            <Text style={[styles.kicker, font, { color: subColor }]}>ÖZEL AKSİYONLAR</Text>
                            {timerMatchesQuery
                              ? renderActionRow(
                                  'special_timer',
                                  'timer-outline',
                                  'ion',
                                  '#EC4899',
                                  'Zamanlayıcıyı Aç',
                                  'Kronometre ve geri sayım görünümünü açar',
                                  handlePickTimer
                                )
                              : null}
                            {targetDeckPages.map((pg) => {
                              const isCurrent = pg.id === activePageId;
                              return renderActionRow(
                                `page_${pg.id}`,
                                'layers-outline',
                                'ion',
                                '#A855F7',
                                `Sayfaya Git: ${pg.name}`,
                                isCurrent ? 'Mevcut sayfa' : `${pg.cols}×${pg.rows} Deck sayfasına geç`,
                                () => handlePickPageJump(pg),
                                isCurrent
                              );
                            })}
                          </View>
                        ) : null}

                        {showMacrosSection ? (
                          <View style={styles.sectionBlock}>
                            <Text style={[styles.kicker, font, { color: subColor }]}>MAKROLAR</Text>
                            {filteredMacros.length > 0 ? (
                              filteredMacros.map((m) =>
                                renderActionRow(
                                  `macro_${m.id}`,
                                  m.icon || 'git-network-outline',
                                  'ion',
                                  normalizeColor(m.color, RED) || '#8B5CF6',
                                  m.name || 'Makro',
                                  'Makroyu çalıştır / durdur',
                                  () => handlePickMacro(m)
                                )
                              )
                            ) : (
                              <Text style={[styles.emptyInline, font, { color: subColor }]}>
                                {normalizedQuery ? 'Eşleşen makro yok.' : 'Henüz kayıtlı makro bulunmuyor.'}
                              </Text>
                            )}
                          </View>
                        ) : null}

                        {showShortcutsSection ? (
                          <View style={styles.sectionBlock}>
                            <Text style={[styles.kicker, font, { color: subColor }]}>KAYITLI KISAYOLLAR</Text>
                            {filteredShortcuts.length > 0 ? (
                              filteredShortcuts.map((sc, idx) =>
                                renderActionRow(
                                  `sc_${sc.target}_${idx}`,
                                  sc.icon || 'open-outline',
                                  'ion',
                                  normalizeColor(sc.color, RED) || '#0EA5E9',
                                  sc.label || 'Kısayol',
                                  sc.target,
                                  () => handlePickShortcut(sc)
                                )
                              )
                            ) : (
                              <Text style={[styles.emptyInline, font, { color: subColor }]}>
                                {normalizedQuery ? 'Eşleşen kısayol yok.' : 'Henüz kayıtlı özel kısayol yok.'}
                              </Text>
                            )}
                          </View>
                        ) : null}

                        {filteredCategories.map((cat) => (
                          <View key={cat.key} style={styles.sectionBlock}>
                            <Text style={[styles.kicker, font, { color: subColor }]}>
                              {String(cat.title || '').toLocaleUpperCase('tr')}
                            </Text>
                            {cat.items.map((item) =>
                              renderActionRow(
                                `${cat.key}_${item.id}`,
                                item.icon,
                                libToIconSet(item.lib),
                                normalizeColor(item.danger ? '@red' : item.color, RED),
                                item.label,
                                item.repeat ? 'Basılı tutarak tekrarla' : null,
                                () => handlePickCommand(item)
                              )
                            )}
                          </View>
                        ))}

                        {showNewShortcutSection ? (
                          <View style={styles.sectionBlock}>
                            <Text style={[styles.kicker, font, { color: subColor }]}>YENİ KISAYOL OLUŞTUR</Text>
                            <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C} style={{ marginBottom: 8 }}>
                              <TextInput
                                value={newScLabel}
                                onChangeText={setNewScLabel}
                                placeholder="Etiket (örn. YouTube, Proje Klasörü)"
                                placeholderTextColor={placeholderColor}
                                maxLength={32}
                                style={[styles.inputField, font, { color: titleColor }]}
                              />
                            </GlassInputShell>
                            <GlassInputShell glassOn={glassOn} isDark={isDark} border={border} C={C} style={{ marginBottom: 10 }}>
                              <TextInput
                                value={newScTarget}
                                onChangeText={setNewScTarget}
                                placeholder="URL, dosya veya klasör yolu"
                                placeholderTextColor={placeholderColor}
                                autoCapitalize="none"
                                autoCorrect={false}
                                style={[styles.inputField, font, { color: titleColor }]}
                              />
                            </GlassInputShell>
                            <Pressable
                              onPress={handleCreateQuickShortcut}
                              disabled={!newScTarget.trim()}
                              style={[
                                styles.applyOuter,
                                { opacity: newScTarget.trim() ? 1 : 0.45, alignSelf: 'flex-end' },
                                glassOn && {
                                  borderRadius: 999,
                                  shadowColor: ACCENT,
                                  shadowOpacity: isDark ? 0.55 : 0.32,
                                  shadowRadius: 12,
                                  shadowOffset: { width: 0, height: 4 },
                                  elevation: 6,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.btn,
                                  { borderColor: ACCENT, backgroundColor: ACCENT },
                                  glassOn && {
                                    borderRadius: 999,
                                    borderWidth: 1.5,
                                    borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                                    borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                                    borderRightColor: ACCENT,
                                    borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
                                    overflow: 'hidden',
                                  },
                                ]}
                              >
                                {glassOn ? (
                                  <LinearGradient
                                    pointerEvents="none"
                                    colors={['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                                    locations={[0, 0.48, 1]}
                                    start={{ x: 0.5, y: 0 }}
                                    end={{ x: 0.5, y: 1 }}
                                    style={StyleSheet.absoluteFill}
                                  />
                                ) : null}
                                <Text style={[styles.btnText, font, { color: onAccentColor }]}>Kısayolu Ata</Text>
                              </View>
                            </Pressable>
                          </View>
                        ) : null}
                      </>
                    ) : (
                      <Text style={[styles.emptyText, font, { color: subColor }]}>
                        Aramanızla eşleşen kontrol bulunamadı.
                      </Text>
                    )
                  ) : groupedWidgets.length > 0 ? (
                    groupedWidgets.map(({ group, items }) => (
                      <View key={group} style={styles.sectionBlock}>
                        <Text style={[styles.kicker, font, { color: subColor }]}>
                          {group.toLocaleUpperCase('tr')}
                        </Text>
                        {items.map((w) =>
                          renderActionRow(
                            `widget_${w.id}`,
                            w.icon || 'grid-outline',
                            'ion',
                            WIDGET_GROUP_COLORS[w.group] || ACCENT,
                            w.title,
                            `${w.group} · 1×1 canlı widget`,
                            () => handlePickWidget(w)
                          )
                        )}
                      </View>
                    ))
                  ) : (
                    <Text style={[styles.emptyText, font, { color: subColor }]}>
                      Aramanızla eşleşen widget bulunamadı.
                    </Text>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  dim: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardShadow: {
    width: '100%',
  },
  card: {
    width: '100%',
    maxHeight: '100%',
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    marginRight: 10,
  },
  title: {
    fontWeight: '700',
    letterSpacing: 0.1,
    flexShrink: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnGlass: {
    borderRadius: 17,
    overflow: 'hidden',
  },
  body: {
    padding: 18,
  },
  pickerControls: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  searchShell: {
    marginBottom: 10,
  },
  inputMatteWrap: {
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputGlassWrap: {
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  inputTopGlint: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
  },
  inputBottomGlint: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    height: 1,
  },
  inputField: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    paddingVertical: 0,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  tabPill: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  tabPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  catFilterRow: {
    paddingVertical: 2,
    gap: 6,
  },
  catChip: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  optWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  optChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  listScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listBody: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 18,
  },
  sectionBlock: {
    marginBottom: 14,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    overflow: 'hidden',
  },
  actionRowBody: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
    minWidth: 0,
  },
  actionRowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionRowSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
    paddingVertical: 28,
  },
  emptyInline: {
    fontSize: 12.5,
    paddingVertical: 6,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
  },
  previewTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 12,
    marginTop: 2,
  },
  replaceBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  replaceBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatchRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCore: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGlass: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  applyOuter: {
    borderRadius: 12,
  },
  applyTopGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1.5,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

export default DeckSlotModal;
