import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme } from '../themes/theme';
import { useResponsive } from '../utils/responsive';
import { getCachedMacros, subscribeMacros } from '../utils/api';
import IconImagePicker from './IconImagePicker';

const ICON_SETS = [
  { title: 'Genel', icons: ['star-outline', 'heart-outline', 'home-outline', 'flag-outline', 'bookmark-outline', 'bulb-outline', 'rocket-outline', 'flame-outline', 'flash-outline', 'diamond-outline', 'trophy-outline', 'gift-outline', 'key-outline', 'lock-closed-outline', 'notifications-outline', 'pin-outline', 'location-outline', 'time-outline', 'calendar-outline', 'search-outline', 'settings-outline', 'options-outline', 'sparkles-outline', 'color-palette-outline', 'ribbon-outline', 'planet-outline', 'infinite-outline', 'eye-outline'] },
  { title: 'Medya', icons: ['musical-notes-outline', 'musical-note-outline', 'headset-outline', 'mic-outline', 'videocam-outline', 'film-outline', 'camera-outline', 'image-outline', 'images-outline', 'play-circle-outline', 'radio-outline', 'tv-outline', 'volume-high-outline', 'disc-outline', 'albums-outline', 'aperture-outline', 'easel-outline', 'logo-youtube', 'logo-twitch', 'logo-vimeo'] },
  { title: 'Oyun', icons: ['game-controller-outline', 'dice-outline', 'extension-puzzle-outline', 'shield-outline', 'skull-outline', 'trophy-outline', 'rocket-outline', 'flash-outline', 'logo-steam', 'logo-playstation', 'logo-xbox', 'logo-discord', 'logo-twitch', 'sparkles-outline', 'flame-outline', 'diamond-outline'] },
  { title: 'İş & Ofis', icons: ['briefcase-outline', 'document-text-outline', 'folder-outline', 'folder-open-outline', 'clipboard-outline', 'calculator-outline', 'mail-outline', 'print-outline', 'attach-outline', 'create-outline', 'newspaper-outline', 'book-outline', 'library-outline', 'school-outline', 'pencil-outline', 'copy-outline', 'save-outline', 'archive-outline', 'layers-outline', 'stats-chart-outline', 'bar-chart-outline', 'pie-chart-outline', 'trending-up-outline', 'analytics-outline'] },
  { title: 'Teknoloji', icons: ['desktop-outline', 'laptop-outline', 'phone-portrait-outline', 'tablet-portrait-outline', 'hardware-chip-outline', 'terminal-outline', 'code-slash-outline', 'bug-outline', 'wifi-outline', 'bluetooth-outline', 'battery-full-outline', 'power-outline', 'globe-outline', 'link-outline', 'qr-code-outline', 'finger-print-outline', 'shield-checkmark-outline', 'speedometer-outline', 'cube-outline', 'server-outline', 'cloud-outline', 'cloud-upload-outline', 'cloud-download-outline', 'git-branch-outline', 'git-merge-outline', 'git-pull-request-outline', 'git-commit-outline', 'sync-outline', 'construct-outline', 'build-outline', 'hammer-outline', 'flask-outline', 'magnet-outline'] },
  { title: 'Uygulama', icons: ['logo-chrome', 'logo-firefox', 'logo-edge', 'logo-windows', 'logo-apple', 'logo-android', 'logo-google', 'logo-github', 'logo-whatsapp', 'logo-instagram', 'logo-facebook', 'logo-twitter', 'logo-linkedin', 'logo-reddit', 'logo-slack', 'logo-skype', 'logo-tiktok', 'logo-pinterest', 'logo-snapchat', 'logo-amazon', 'logo-dropbox', 'logo-paypal', 'logo-bitcoin', 'logo-wordpress', 'logo-python', 'logo-javascript', 'logo-react', 'logo-nodejs', 'logo-html5', 'logo-css3', 'logo-docker', 'logo-vue', 'logo-angular', 'logo-npm'] },
  { title: 'İletişim', icons: ['chatbubble-outline', 'chatbubbles-outline', 'call-outline', 'send-outline', 'megaphone-outline', 'people-outline', 'person-outline', 'person-circle-outline', 'share-social-outline', 'at-outline', 'happy-outline', 'thumbs-up-outline', 'thumbs-down-outline', 'hand-left-outline', 'hand-right-outline'] },
  { title: 'Ulaşım & Doğa', icons: ['airplane-outline', 'car-outline', 'bicycle-outline', 'bus-outline', 'boat-outline', 'train-outline', 'walk-outline', 'navigate-outline', 'compass-outline', 'map-outline', 'earth-outline', 'sunny-outline', 'moon-outline', 'rainy-outline', 'snow-outline', 'thunderstorm-outline', 'umbrella-outline', 'water-outline', 'leaf-outline', 'flower-outline', 'paw-outline', 'fish-outline', 'rose-outline', 'flame-outline'] },
  { title: 'Yemek', icons: ['restaurant-outline', 'cafe-outline', 'pizza-outline', 'fast-food-outline', 'beer-outline', 'wine-outline', 'ice-cream-outline', 'nutrition-outline', 'fish-outline', 'leaf-outline', 'flame-outline', 'water-outline'] },
  { title: 'Spor & Sağlık', icons: ['fitness-outline', 'barbell-outline', 'football-outline', 'basketball-outline', 'tennisball-outline', 'baseball-outline', 'american-football-outline', 'golf-outline', 'bicycle-outline', 'walk-outline', 'stopwatch-outline', 'timer-outline', 'medal-outline', 'medkit-outline', 'medical-outline', 'pulse-outline', 'bandage-outline', 'body-outline', 'heart-outline', 'happy-outline'] },
  { title: 'Alışveriş', icons: ['cart-outline', 'bag-outline', 'basket-outline', 'card-outline', 'cash-outline', 'wallet-outline', 'pricetag-outline', 'receipt-outline', 'storefront-outline', 'shirt-outline', 'glasses-outline', 'watch-outline', 'gift-outline', 'diamond-outline'] },
  { title: 'Semboller', icons: ['add-circle-outline', 'checkmark-circle-outline', 'close-circle-outline', 'alert-circle-outline', 'help-circle-outline', 'information-circle-outline', 'remove-circle-outline', 'ellipse-outline', 'square-outline', 'triangle-outline', 'shapes-outline', 'apps-outline', 'grid-outline', 'list-outline', 'menu-outline', 'hourglass-outline', 'refresh-outline', 'swap-horizontal-outline', 'arrow-up-circle-outline', 'arrow-down-circle-outline'] },
];

const IconPicker = React.memo(function IconPicker({ icon, onPick, containerW }) {
  const { C, ACCENT, ed, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const r = useResponsive();
  const [ci, setCi] = useState(0);
  const set = ICON_SETS[ci];
  const baseW = containerW > 0 ? containerW - 36 : r.width - 32 - r.insets.left - r.insets.right;
  const cols = Math.max(4, Math.floor(baseW / 68));
  const keyExtractor = useCallback((item, i) => `${item}-${i}`, []);
  const renderIconCell = useCallback(
    ({ item: n }) => {
      const active = icon === n;
      return (
        <Pressable
          onPress={() => onPick(n)}
          style={[
            {
              flex: 1,
              maxWidth: 74,
              height: 60,
              margin: 4,
              borderRadius: glassOn ? 14 : 12,
              backgroundColor: glassOn
                ? active
                  ? ACCENT
                  : isDark
                    ? 'rgba(255,255,255,0.065)'
                    : 'rgba(255,255,255,0.68)'
                : C.key,
              borderWidth: active ? 1.5 : 1,
              borderColor: active ? ACCENT : C.hairline,
              justifyContent: 'center',
              alignItems: 'center',
              overflow: 'hidden',
            },
            glassOn && !active && getLiquidGlassBorder(isDark),
            glassOn &&
              active && {
                borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
                shadowColor: ACCENT,
                shadowOpacity: isDark ? 0.52 : 0.3,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 3 },
                elevation: 5,
              },
          ]}
        >
          {glassOn && active ? (
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
              locations={[0, 0.48, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : glassOn ? (
            <GlassCardSheen radius={14} isDark={isDark} />
          ) : null}
          <Ionicons name={n} size={25} color={active ? (glassOn ? '#ffffff' : ACCENT) : glassOn ? (isDark ? '#e2e8f0' : '#1e293b') : C.text} />
        </Pressable>
      );
    },
    [C, ACCENT, icon, onPick, glassOn, isDark]
  );

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ed.catRow}>
        {ICON_SETS.map((c, i) => {
          const active = ci === i;
          return (
            <Pressable
              key={c.title}
              onPress={() => setCi(i)}
              style={[
                ed.cat,
                active && ed.catActive,
                glassOn && { overflow: 'hidden', borderRadius: 999 },
                glassOn && !active && [getLiquidGlassBorder(isDark), { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.66)' }],
                glassOn &&
                  active && {
                    borderWidth: 1.5,
                    borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                    borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                    borderRightColor: ACCENT,
                    borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
                    shadowColor: ACCENT,
                    shadowOpacity: isDark ? 0.5 : 0.28,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: 4,
                  },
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
              <Text
                style={[
                  ed.catText,
                  { marginLeft: 0 },
                  active
                    ? { color: glassOn ? '#ffffff' : C.onAccent }
                    : glassOn
                      ? { color: isDark ? '#e2e8f0' : '#334155' }
                      : null,
                ]}
              >
                {c.title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <FlatList
        key={`icons-${cols}`}
        data={set.icons}
        numColumns={cols}
        keyExtractor={keyExtractor}
        renderItem={renderIconCell}
        contentContainerStyle={{ paddingBottom: 14 }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === 'android'}
      />
    </>
  );
});

const isLauncherEntry = (entry) => Boolean(entry && typeof entry === 'object' && entry.action === 'open_target');
const isMacroEntry = (entry) => Boolean(entry && typeof entry === 'object' && entry.action === 'run_macro');
const isCustomEntry = (entry) => isLauncherEntry(entry) || isMacroEntry(entry);
const entryKeyOf = (entry) => (isCustomEntry(entry) ? entry.id : entry);

const GlassPrimaryBtn = React.memo(function GlassPrimaryBtn({ onPress, accent, onAccent, isDark, glassOn, style, children }) {
  if (!glassOn) {
    return (
      <Pressable onPress={onPress} style={[{ height: 40, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginLeft: 6, backgroundColor: accent, borderWidth: 1, borderColor: accent }, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={[
        {
          marginLeft: 6,
          borderRadius: 999,
          shadowColor: accent,
          shadowOpacity: isDark ? 0.62 : 0.36,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        },
        style,
      ]}
    >
      <View
        style={{
          height: 40,
          paddingHorizontal: 16,
          borderRadius: 999,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: accent,
          borderWidth: 1.5,
          borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
          borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
          borderRightColor: accent,
          borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : accent,
          overflow: 'hidden',
        }}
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
          style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1.5 }}
        />
        {children}
      </View>
    </Pressable>
  );
});

const TabEditor = React.memo(function TabEditor({
  initial,
  allItems,
  cats,
  macros: macrosProp,
  onOpenMacroStudio,
  renderIcon,
  tintOf,
  onSave,
  onDelete,
  onClose,
}) {
  const theme = useTheme();
  const { C, ACCENT, RED, s, ed, isLight } = theme;
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const r = useResponsive();
  const [liveMacros, setLiveMacros] = useState(() =>
    Array.isArray(macrosProp) ? macrosProp : getCachedMacros()
  );

  useEffect(() => {
    if (Array.isArray(macrosProp)) {
      setLiveMacros(macrosProp);
      return undefined;
    }
    setLiveMacros(getCachedMacros());
    return subscribeMacros(setLiveMacros);
  }, [macrosProp]);

  const [title, setTitle] = useState(initial.title);
  const [entries, setEntries] = useState(() =>
    (initial.items || []).filter((entry) =>
      isLauncherEntry(entry)
        ? Boolean(entry.target)
        : isMacroEntry(entry)
          ? Boolean(entry.macroId)
          : Boolean(allItems[entry])
    )
  );
  const [cat, setCat] = useState(initial.items && initial.items.length ? 'sel' : cats[0].key);
  const [icon, setIcon] = useState(initial.icon || 'star-outline');
  const [picking, setPicking] = useState(false);
  const [launcherDraft, setLauncherDraft] = useState(null);
  const [launcherIconPicking, setLauncherIconPicking] = useState(false);
  const [macroDraft, setMacroDraft] = useState(null);
  const [macroIconPicking, setMacroIconPicking] = useState(false);
  const isNew = !initial.id;
  const stackedHead = r.width < 520;

  const toggle = useCallback(
    (id) =>
      setEntries((a) =>
        a.some((x) => entryKeyOf(x) === id) ? a.filter((x) => entryKeyOf(x) !== id) : [...a, id]
      ),
    []
  );
  const move = useCallback(
    (id, d) =>
      setEntries((a) => {
        const i = a.findIndex((x) => entryKeyOf(x) === id);
        const j = i + d;
        if (i < 0 || j < 0 || j >= a.length) return a;
        const b = [...a];
        [b[i], b[j]] = [b[j], b[i]];
        return b;
      }),
    []
  );

  const openNewLauncher = useCallback(() => {
    setLauncherIconPicking(false);
    setLauncherDraft({
      id: null,
      label: '',
      target: '',
      icon: 'open-outline',
      customIcon: '',
    });
  }, []);

  const openEditLauncher = useCallback((entry) => {
    setLauncherIconPicking(false);
    setLauncherDraft({
      id: entry.id,
      label: entry.label || '',
      target: entry.target || '',
      icon: entry.icon || 'open-outline',
      customIcon: entry.customIcon || '',
    });
  }, []);

  const saveLauncher = useCallback(() => {
    if (!launcherDraft) return;
    const target = launcherDraft.target.trim();
    if (!target) {
      Alert.alert('Eksik bilgi', 'Lütfen bir dosya, klasör yolu veya URL girin.');
      return;
    }
    const label = launcherDraft.label.trim() || 'Kısayol';
    const nextIcon = launcherDraft.icon || 'open-outline';
    const customIcon = launcherDraft.customIcon || '';
    if (launcherDraft.id) {
      setEntries((a) =>
        a.map((x) =>
          isLauncherEntry(x) && x.id === launcherDraft.id
            ? { ...x, label, target, icon: nextIcon, customIcon }
            : x
        )
      );
    } else {
      const id = 'ot_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      setEntries((a) => [...a, { id, action: 'open_target', label, target, icon: nextIcon, customIcon }]);
      setCat('sel');
    }
    setLauncherIconPicking(false);
    setLauncherDraft(null);
  }, [launcherDraft]);

  const removeLauncher = useCallback(() => {
    if (!launcherDraft || !launcherDraft.id) return;
    setEntries((a) => a.filter((x) => entryKeyOf(x) !== launcherDraft.id));
    setLauncherIconPicking(false);
    setLauncherDraft(null);
  }, [launcherDraft]);

  const openNewMacroEntry = useCallback(() => {
    setMacroIconPicking(false);
    const first = liveMacros[0] || null;
    setMacroDraft({
      id: null,
      macroId: first ? first.id : '',
      label: first ? first.name : '',
      icon: (first && first.icon) || 'git-network-outline',
      customIcon: (first && first.customIcon) || '',
      color: (first && first.color) || '',
    });
  }, [liveMacros]);

  const openEditMacroEntry = useCallback((entry) => {
    setMacroIconPicking(false);
    setMacroDraft({
      id: entry.id,
      macroId: entry.macroId || '',
      label: entry.label || '',
      icon: entry.icon || 'git-network-outline',
      customIcon: entry.customIcon || '',
      color: entry.color || '',
    });
  }, []);

  const pickMacroForDraft = useCallback((m) => {
    setMacroDraft((prev) =>
      prev
        ? {
            ...prev,
            macroId: m.id,
            label: m.name || 'Makro',
            icon: m.icon || 'git-network-outline',
            customIcon: m.customIcon || '',
            color: m.color || '',
          }
        : prev
    );
  }, []);

  const saveMacroEntry = useCallback(() => {
    if (!macroDraft) return;
    if (!macroDraft.macroId) {
      Alert.alert('Makro seçilmedi', 'Lütfen listeden çalıştırılacak bir makro seçin.');
      return;
    }
    const chosen = liveMacros.find((m) => m.id === macroDraft.macroId);
    const label = (macroDraft.label || '').trim() || (chosen && chosen.name) || 'Makro';
    const nextIcon = macroDraft.icon || (chosen && chosen.icon) || 'git-network-outline';
    const customIcon = macroDraft.customIcon || '';
    const color = macroDraft.color || (chosen && chosen.color) || '';
    if (macroDraft.id) {
      setEntries((a) =>
        a.map((x) =>
          isMacroEntry(x) && x.id === macroDraft.id
            ? { ...x, macroId: macroDraft.macroId, label, icon: nextIcon, customIcon, ...(color ? { color } : {}) }
            : x
        )
      );
    } else {
      const id = 'mc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      setEntries((a) => [
        ...a,
        { id, action: 'run_macro', macroId: macroDraft.macroId, label, icon: nextIcon, customIcon, ...(color ? { color } : {}) },
      ]);
      setCat('sel');
    }
    setMacroIconPicking(false);
    setMacroDraft(null);
  }, [macroDraft, liveMacros]);

  const removeMacroEntry = useCallback(() => {
    if (!macroDraft || !macroDraft.id) return;
    setEntries((a) => a.filter((x) => entryKeyOf(x) !== macroDraft.id));
    setMacroIconPicking(false);
    setMacroDraft(null);
  }, [macroDraft]);

  const list = useMemo(
    () =>
      cat === 'sel'
        ? entries
            .map((entry) => (isCustomEntry(entry) ? entry : allItems[entry]))
            .filter(Boolean)
        : (cats.find((c) => c.key === cat) || cats[0]).items,
    [cat, entries, allItems, cats]
  );

  const confirmDelete = useCallback(
    () =>
      Alert.alert('Sekmeyi sil', `"${title || 'Sekme'}" silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: onDelete },
      ]),
    [title, onDelete]
  );

  const padH = Math.max(12, r.insets.left + 10, r.insets.right + 10);
  const padV = Math.max(12, r.insets.top + 8, r.insets.bottom + 8);
  const cardMaxW = glassOn ? Math.min(r.width - padH * 2, 760) : r.width;
  const availW = glassOn
    ? Math.max(240, cardMaxW - 36)
    : Math.max(240, r.width - 32 - r.insets.left - r.insets.right);
  const cols = Math.max(2, Math.floor(availW / 116));
  const cellW = Math.floor((availW - cols * 8) / cols);
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';
  const radius = glassOn ? 24 : 0;
  const borderCol = glassOn ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)') : C.hairline;
  const titleColor = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title;
  const subColor = glassOn ? (isDark ? 'rgba(203,213,225,0.74)' : 'rgba(71,85,105,0.78)') : C.sub;
  const textColor = glassOn ? (isDark ? '#e2e8f0' : '#1e293b') : C.text;
  const inputBg = glassOn ? (isDark ? 'rgba(6,10,18,0.46)' : 'rgba(255,255,255,0.72)') : C.key;
  const secondaryBtnStyle = glassOn
    ? [
        ed.hBtn,
        getLiquidGlassBorder(isDark),
        {
          borderRadius: 999,
          overflow: 'hidden',
          backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.68)',
        },
      ]
    : ed.hBtn;
  const dangerBtnStyle = glassOn
    ? [
        ed.hBtn,
        {
          borderRadius: 999,
          overflow: 'hidden',
          backgroundColor: 'rgba(255,69,58,0.16)',
          borderWidth: 1.25,
          borderTopColor: 'rgba(255,140,132,0.52)',
          borderLeftColor: 'rgba(255,120,112,0.36)',
          borderRightColor: 'rgba(255,69,58,0.28)',
          borderBottomColor: 'rgba(255,69,58,0.34)',
        },
      ]
    : [ed.hBtn, ed.hBtnDanger];
  const inputGlintTop = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)'];
  const inputGlintBottom = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
    : ['rgba(15,23,42,0)', 'rgba(15,23,42,0.10)', 'rgba(15,23,42,0)'];
  const catIdleGlass = glassOn
    ? [
        getLiquidGlassBorder(isDark),
        {
          borderRadius: 999,
          overflow: 'hidden',
          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.68)',
        },
      ]
    : null;
  const catAccentGlass = glassOn
    ? {
        borderRadius: 999,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
        borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
        borderRightColor: ACCENT,
        borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
        shadowColor: ACCENT,
        shadowOpacity: isDark ? 0.54 : 0.30,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 6,
      }
    : null;

  const keyExtractor = useCallback((item) => item.id, []);
  const renderTile = useCallback(
    ({ item: it }) => {
      const idx = entries.findIndex((x) => entryKeyOf(x) === it.id);
      const on = idx >= 0;
      const launcher = isLauncherEntry(it);
      const macroItem = isMacroEntry(it);
      const custom = launcher || macroItem;
      const color = macroItem ? (it.color || ACCENT) : launcher ? ACCENT : tintOf(it, RED, glassOn ? textColor : C.text);
      const handleTilePress = () => {
        if (launcher) openEditLauncher(it);
        else if (macroItem) openEditMacroEntry(it);
        else toggle(it.id);
      };
      return (
        <Pressable
          onPress={handleTilePress}
          style={[
            ed.tile,
            { width: cellW },
            on && ed.tileOn,
            glassOn && {
              borderRadius: 16,
              overflow: 'hidden',
              backgroundColor: on
                ? isDark
                  ? 'rgba(255,255,255,0.12)'
                  : 'rgba(255,255,255,0.86)'
                : isDark
                  ? 'rgba(255,255,255,0.055)'
                  : 'rgba(255,255,255,0.62)',
            },
            glassOn && !on && getLiquidGlassBorder(isDark),
            glassOn &&
              on && {
                borderWidth: 1.5,
                borderColor: ACCENT,
                shadowColor: ACCENT,
                shadowOpacity: isDark ? 0.32 : 0.18,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 2 },
                elevation: 4,
              },
          ]}
        >
          {glassOn ? <GlassCardSheen radius={16} isDark={isDark} /> : null}
          {custom ? (
            it.customIcon ? (
              <Image
                source={{ uri: it.customIcon }}
                style={{ width: 24, height: 24, borderRadius: 8 }}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name={it.icon || (macroItem ? 'git-network-outline' : 'open-outline')} size={22} color={color} />
            )
          ) : (
            renderIcon(it, 22, color)
          )}
          <Text style={[ed.tileLabel, glassOn && { color: titleColor }]} numberOfLines={1}>
            {it.label}
          </Text>
          {on && (
            <View style={ed.badge}>
              <Text style={[ed.badgeText, glassOn && { color: '#ffffff' }]}>{idx + 1}</Text>
            </View>
          )}
          {cat === 'sel' && (
            <View style={ed.arrows}>
              <Pressable style={ed.arrow} onPress={() => move(it.id, -1)} hitSlop={4}>
                <Ionicons name="chevron-back" size={16} color={textColor} />
              </Pressable>
              {custom && (
                <Pressable style={ed.arrow} onPress={handleTilePress} hitSlop={4}>
                  <Ionicons name="create-outline" size={14} color={ACCENT} />
                </Pressable>
              )}
              <Pressable style={ed.arrow} onPress={() => move(it.id, 1)} hitSlop={4}>
                <Ionicons name="chevron-forward" size={16} color={textColor} />
              </Pressable>
            </View>
          )}
        </Pressable>
      );
    },
    [entries, ACCENT, tintOf, RED, C, openEditLauncher, openEditMacroEntry, toggle, ed, cellW, renderIcon, cat, move, glassOn, isDark, textColor, titleColor]
  );

  const actionsBar = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: stackedHead ? 8 : 0 }}>
      {!isNew && (
        <Pressable style={[dangerBtnStyle, stackedHead && { marginLeft: 0 }]} onPress={confirmDelete}>
          {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
          <Ionicons name="trash-outline" size={16} color={RED} />
        </Pressable>
      )}
      <Pressable style={[secondaryBtnStyle, stackedHead && isNew && { marginLeft: 0 }]} onPress={onClose}>
        {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
        <Text style={[ed.hText, glassOn && { color: textColor }]}>İptal</Text>
      </Pressable>
      <GlassPrimaryBtn
        onPress={() => onSave(title.trim() || 'Yeni Sekme', entries, icon)}
        accent={ACCENT}
        onAccent={C.onAccent}
        isDark={isDark}
        glassOn={glassOn}
      >
        <Text style={[ed.hText, { color: glassOn ? '#ffffff' : C.onAccent }]}>Kaydet</Text>
      </GlassPrimaryBtn>
    </View>
  );

  const innerContent = macroDraft ? (
    <View style={{ flex: 1 }}>
      <View style={stackedHead ? { flexDirection: 'column', marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: borderCol } : [ed.head, { minHeight: 52, marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: borderCol }]}>
        <Text style={[ed.hText, { fontSize: 16, fontWeight: '700', color: titleColor, flex: stackedHead ? 0 : 1 }]}>
          Makro Çalıştır
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: stackedHead ? 8 : 0 }}>
          {macroDraft.id && (
            <Pressable style={[dangerBtnStyle, stackedHead && { marginLeft: 0 }]} onPress={removeMacroEntry}>
              {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
              <Ionicons name="trash-outline" size={16} color={RED} />
            </Pressable>
          )}
          <Pressable
            style={[secondaryBtnStyle, stackedHead && !macroDraft.id && { marginLeft: 0 }]}
            onPress={() => {
              setMacroIconPicking(false);
              setMacroDraft(null);
            }}
          >
            {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
            <Text style={[ed.hText, glassOn && { color: textColor }]}>Vazgeç</Text>
          </Pressable>
          <GlassPrimaryBtn onPress={saveMacroEntry} accent={ACCENT} onAccent={C.onAccent} isDark={isDark} glassOn={glassOn}>
            <Text style={[ed.hText, { color: glassOn ? '#ffffff' : C.onAccent }]}>{macroDraft.id ? 'Güncelle' : 'Ekle'}</Text>
          </GlassPrimaryBtn>
        </View>
      </View>

      {macroIconPicking ? (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <IconImagePicker
            icon={macroDraft.icon || ''}
            customIcon={macroDraft.customIcon || ''}
            onChangeIcon={(n) => {
              setMacroDraft((d) => ({ ...d, icon: n || 'git-network-outline' }));
            }}
            onChangeCustomIcon={(uri) => {
              setMacroDraft((d) => ({ ...d, customIcon: uri }));
            }}
            theme={theme}
            defaultLabel="Makronun simgesi"
          />
          <GlassPrimaryBtn
            onPress={() => setMacroIconPicking(false)}
            accent={ACCENT}
            onAccent={C.onAccent}
            isDark={isDark}
            glassOn={glassOn}
            style={{ alignSelf: 'flex-end', marginTop: 12, marginLeft: 0 }}
          >
            <Text style={[ed.hText, { color: glassOn ? '#ffffff' : C.onAccent }]}>Tamam</Text>
          </GlassPrimaryBtn>
        </ScrollView>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: subColor, marginBottom: 8 }}>MAKRO SEÇİN</Text>
          {liveMacros.length === 0 ? (
            <View
              style={[
                {
                  padding: 16,
                  borderRadius: glassOn ? 18 : 16,
                  borderWidth: 1,
                  borderColor: borderCol,
                  backgroundColor: glassOn ? (isDark ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.62)') : C.card,
                  marginBottom: 14,
                  alignItems: 'center',
                  overflow: 'hidden',
                },
                glassOn && getLiquidGlassBorder(isDark),
              ]}
            >
              {glassOn ? <GlassCardSheen radius={18} isDark={isDark} /> : null}
              <Ionicons name="git-network-outline" size={26} color={ACCENT} />
              <Text style={{ color: titleColor, fontSize: 14, fontWeight: '700', marginTop: 8 }}>
                Henüz kayıtlı makro bulunmuyor
              </Text>
              <Text style={{ color: subColor, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
                Önce Makro Stüdyosundan yeni bir Blueprint akış makrosu oluşturup kaydedin.
              </Text>
              {onOpenMacroStudio && (
                <GlassPrimaryBtn
                  onPress={onOpenMacroStudio}
                  accent={ACCENT}
                  onAccent={C.onAccent}
                  isDark={isDark}
                  glassOn={glassOn}
                  style={{ marginTop: 12, marginLeft: 0 }}
                >
                  <Text style={[ed.hText, { color: glassOn ? '#ffffff' : C.onAccent }]}>Makro Stüdyosunu Aç</Text>
                </GlassPrimaryBtn>
              )}
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
              {liveMacros.map((m) => {
                const active = macroDraft.macroId === m.id;
                const col = m.color || ACCENT;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => pickMacroForDraft(m)}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingHorizontal: 14,
                        height: 40,
                        borderRadius: glassOn ? 999 : 12,
                        marginRight: 8,
                        marginBottom: 8,
                        backgroundColor: active ? col : glassOn ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.68)') : C.key,
                        borderWidth: active ? 1.5 : 1,
                        borderColor: active ? col : C.hairline,
                        overflow: 'hidden',
                      },
                      glassOn && !active && getLiquidGlassBorder(isDark),
                      glassOn &&
                        active && {
                          borderTopColor: 'rgba(255,255,255,0.85)',
                          borderLeftColor: 'rgba(255,255,255,0.52)',
                          shadowColor: col,
                          shadowOpacity: isDark ? 0.52 : 0.28,
                          shadowRadius: 10,
                          shadowOffset: { width: 0, height: 3 },
                          elevation: 5,
                        },
                    ]}
                  >
                    {glassOn && active ? (
                      <LinearGradient
                        pointerEvents="none"
                        colors={['rgba(255,255,255,0.38)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                        locations={[0, 0.48, 1]}
                        start={{ x: 0.5, y: 0 }}
                        end={{ x: 0.5, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                    ) : null}
                    <Ionicons name={m.icon || 'git-network-outline'} size={17} color={active ? '#ffffff' : col} />
                    <Text
                      style={{
                        color: active ? '#ffffff' : titleColor,
                        fontSize: 13,
                        fontWeight: '700',
                        marginLeft: 7,
                      }}
                    >
                      {m.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: subColor, marginBottom: 8 }}>ETİKET VE SİMGE</Text>
          <View
            style={[
              ed.inputWrap,
              { flex: 0, marginRight: 0, marginBottom: 10, backgroundColor: inputBg, overflow: 'hidden' },
              glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 14, height: 44 }],
            ]}
          >
            {glassOn ? (
              <>
                <LinearGradient pointerEvents="none" colors={inputGlintTop} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1 }} />
                <LinearGradient pointerEvents="none" colors={inputGlintBottom} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', bottom: 0, left: 14, right: 14, height: 1 }} />
              </>
            ) : null}
            <Pressable
              onPress={() => setMacroIconPicking(true)}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <Ionicons name={macroDraft.icon || 'git-network-outline'} size={22} color={macroDraft.color || ACCENT} />
              <Ionicons name="chevron-down" size={12} color={subColor} style={{ marginLeft: 3 }} />
            </Pressable>
            <TextInput
              style={[ed.input, glassOn && { color: titleColor }]}
              value={macroDraft.label}
              onChangeText={(v) => setMacroDraft((d) => ({ ...d, label: v }))}
              placeholder="Buton etiketi (örn. Oyun Modu)"
              placeholderTextColor={subColor}
              maxLength={40}
            />
          </View>
        </ScrollView>
      )}
    </View>
  ) : launcherDraft ? (
    <View style={{ flex: 1 }}>
      <View style={stackedHead ? { flexDirection: 'column', marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: borderCol } : [ed.head, { minHeight: 52, marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: borderCol }]}>
        <Text style={[ed.hText, { fontSize: 16, fontWeight: '700', color: titleColor, flex: stackedHead ? 0 : 1 }]}>
          Dosya / Klasör / URL Aç
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: stackedHead ? 8 : 0 }}>
          {launcherDraft.id && (
            <Pressable style={[dangerBtnStyle, stackedHead && { marginLeft: 0 }]} onPress={removeLauncher}>
              {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
              <Ionicons name="trash-outline" size={16} color={RED} />
            </Pressable>
          )}
          <Pressable
            style={[secondaryBtnStyle, stackedHead && !launcherDraft.id && { marginLeft: 0 }]}
            onPress={() => {
              setLauncherIconPicking(false);
              setLauncherDraft(null);
            }}
          >
            {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
            <Text style={[ed.hText, glassOn && { color: textColor }]}>Vazgeç</Text>
          </Pressable>
          <GlassPrimaryBtn onPress={saveLauncher} accent={ACCENT} onAccent={C.onAccent} isDark={isDark} glassOn={glassOn}>
            <Text style={[ed.hText, { color: glassOn ? '#ffffff' : C.onAccent }]}>{launcherDraft.id ? 'Güncelle' : 'Ekle'}</Text>
          </GlassPrimaryBtn>
        </View>
      </View>

      {launcherIconPicking ? (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <IconImagePicker
            icon={launcherDraft.icon || ''}
            customIcon={launcherDraft.customIcon || ''}
            onChangeIcon={(n) => {
              setLauncherDraft((d) => ({ ...d, icon: n || 'open-outline' }));
            }}
            onChangeCustomIcon={(uri) => {
              setLauncherDraft((d) => ({ ...d, customIcon: uri }));
            }}
            theme={theme}
            defaultLabel="Varsayılan simge"
          />
          <GlassPrimaryBtn
            onPress={() => setLauncherIconPicking(false)}
            accent={ACCENT}
            onAccent={C.onAccent}
            isDark={isDark}
            glassOn={glassOn}
            style={{ alignSelf: 'flex-end', marginTop: 12, marginLeft: 0 }}
          >
            <Text style={[ed.hText, { color: glassOn ? '#ffffff' : C.onAccent }]}>Tamam</Text>
          </GlassPrimaryBtn>
        </ScrollView>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: subColor, marginBottom: 8 }}>ETİKET VE SİMGE</Text>
          <View
            style={[
              ed.inputWrap,
              { flex: 0, marginRight: 0, marginBottom: 14, backgroundColor: inputBg, overflow: 'hidden' },
              glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 14, height: 44 }],
            ]}
          >
            {glassOn ? (
              <>
                <LinearGradient pointerEvents="none" colors={inputGlintTop} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1 }} />
                <LinearGradient pointerEvents="none" colors={inputGlintBottom} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', bottom: 0, left: 14, right: 14, height: 1 }} />
              </>
            ) : null}
            <Pressable
              onPress={() => setLauncherIconPicking(true)}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <Ionicons name={launcherDraft.icon || 'open-outline'} size={22} color={ACCENT} />
              <Ionicons name="chevron-down" size={12} color={subColor} style={{ marginLeft: 3 }} />
            </Pressable>
            <TextInput
              style={[ed.input, glassOn && { color: titleColor }]}
              value={launcherDraft.label}
              onChangeText={(v) => setLauncherDraft((d) => ({ ...d, label: v }))}
              placeholder="Örn. ChatGPT veya Projeler"
              placeholderTextColor={subColor}
              maxLength={40}
            />
          </View>

          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: subColor, marginBottom: 8 }}>HEDEF (DOSYA / KLASÖR / URL)</Text>
          <View
            style={[
              ed.inputWrap,
              { flex: 0, marginRight: 0, backgroundColor: inputBg, overflow: 'hidden' },
              glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 14, height: 44 }],
            ]}
          >
            {glassOn ? (
              <>
                <LinearGradient pointerEvents="none" colors={inputGlintTop} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1 }} />
                <LinearGradient pointerEvents="none" colors={inputGlintBottom} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', bottom: 0, left: 14, right: 14, height: 1 }} />
              </>
            ) : null}
            <Ionicons name="link-outline" size={20} color={subColor} />
            <TextInput
              style={[ed.input, glassOn && { color: titleColor }]}
              value={launcherDraft.target}
              onChangeText={(v) => setLauncherDraft((d) => ({ ...d, target: v }))}
              placeholder="https://chatgpt.com veya C:\Klasör"
              placeholderTextColor={subColor}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={500}
            />
          </View>
          <Text style={{ fontSize: 11.5, color: subColor, marginTop: 6 }}>
            Web adresleri (http://, https://) veya bilgisayardaki dosya/klasör yolları desteklenir.
          </Text>
        </ScrollView>
      )}
    </View>
  ) : (
    <>
      <View style={stackedHead ? { flexDirection: 'column' } : ed.head}>
        <View
          style={[
            ed.inputWrap,
            stackedHead && { flex: 0, marginRight: 0 },
            glassOn && [
              getLiquidGlassBorder(isDark),
              { borderRadius: 14, height: 44, backgroundColor: inputBg, overflow: 'hidden' },
            ],
          ]}
        >
          {glassOn ? (
            <>
              <LinearGradient pointerEvents="none" colors={inputGlintTop} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1 }} />
              <LinearGradient pointerEvents="none" colors={inputGlintBottom} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', bottom: 0, left: 14, right: 14, height: 1 }} />
            </>
          ) : null}
          <Pressable onPress={() => setPicking((p) => !p)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name={icon} size={22} color={ACCENT} />
            <Ionicons name={picking ? 'chevron-up' : 'chevron-down'} size={12} color={subColor} style={{ marginLeft: 3 }} />
          </Pressable>
          <TextInput
            style={[ed.input, glassOn && { color: titleColor }]}
            value={title}
            onChangeText={setTitle}
            placeholder="Sekme adı"
            placeholderTextColor={subColor}
            maxLength={20}
          />
        </View>
        {actionsBar}
      </View>

      {picking ? (
        <IconPicker
          icon={icon}
          containerW={glassOn ? cardMaxW : 0}
          onPick={(n) => {
            setIcon(n);
            setPicking(false);
          }}
        />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ed.catRow}>
            <Pressable
              onPress={() => setCat('sel')}
              style={[ed.cat, cat === 'sel' && ed.catActive, cat === 'sel' ? catAccentGlass : catIdleGlass]}
            >
              {glassOn && cat === 'sel' ? (
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(255,255,255,0.40)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                  locations={[0, 0.5, 1]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Ionicons name="checkmark-circle-outline" size={15} color={cat === 'sel' ? (glassOn ? '#ffffff' : C.onAccent) : subColor} />
              <Text style={[ed.catText, cat === 'sel' ? { color: glassOn ? '#ffffff' : C.onAccent } : glassOn ? { color: textColor } : null]}>
                Seçilenler ({entries.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={openNewLauncher}
              style={[ed.cat, { borderColor: ACCENT }, glassOn && { borderRadius: 999, overflow: 'hidden', backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.68)' }]}
            >
              <Ionicons name="open-outline" size={15} color={ACCENT} />
              <Text style={[ed.catText, { color: ACCENT }]}>Dosya / Klasör / URL Aç</Text>
            </Pressable>
            <Pressable
              onPress={openNewMacroEntry}
              style={[ed.cat, { borderColor: ACCENT }, glassOn && { borderRadius: 999, overflow: 'hidden', backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.68)' }]}
            >
              <Ionicons name="git-network-outline" size={15} color={ACCENT} />
              <Text style={[ed.catText, { color: ACCENT }]}>Makro Çalıştır</Text>
            </Pressable>
            {cats.map((c) => {
              const active = cat === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setCat(c.key)}
                  style={[ed.cat, active && ed.catActive, active ? catAccentGlass : catIdleGlass]}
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
                  <Ionicons name={c.icon} size={15} color={active ? (glassOn ? '#ffffff' : C.onAccent) : subColor} />
                  <Text style={[ed.catText, active ? { color: glassOn ? '#ffffff' : C.onAccent } : glassOn ? { color: textColor } : null]}>
                    {c.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <FlatList
            key={`cmd-${cols}`}
            data={list}
            numColumns={cols}
            keyExtractor={keyExtractor}
            renderItem={renderTile}
            ListEmptyComponent={
              <Text style={[s.emptyText, glassOn && { color: subColor }]}>
                Henüz eleman seçmediniz. Bir kategoriye geçip dokunarak ekleyin.
              </Text>
            }
            contentContainerStyle={{ paddingBottom: 14 }}
            showsVerticalScrollIndicator={false}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        </>
      )}
    </>
  );

  return (
    <Modal
      visible
      transparent={glassOn}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={() => {
        if (launcherDraft) setLauncherDraft(null);
        else if (macroDraft) setMacroDraft(null);
        else onClose();
      }}
    >
      {glassOn ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: padH, paddingVertical: padV }}>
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
              { backgroundColor: isDark ? 'rgba(4,7,14,0.72)' : 'rgba(15,23,42,0.36)' },
            ]}
          />
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            style={{
              width: '100%',
              maxWidth: cardMaxW,
              height: r.height - padV * 2,
              maxHeight: r.height - padV * 2,
              borderRadius: radius,
              shadowColor: '#000000',
              shadowOpacity: isDark ? 0.68 : 0.28,
              shadowRadius: 32,
              shadowOffset: { width: 0, height: 18 },
              elevation: 20,
            }}
          >
            <View
              style={[
                {
                  flex: 1,
                  borderRadius: radius,
                  overflow: 'hidden',
                  paddingHorizontal: 14,
                  paddingTop: 14,
                  paddingBottom: 6,
                },
                getLiquidGlassBorder(isDark),
              ]}
            >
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
              <GlassCardSheen radius={radius} isDark={isDark} />
              {innerContent}
            </View>
          </View>
        </View>
      ) : (
        <SafeAreaView style={ed.screen} edges={['top', 'bottom', 'left', 'right']}>
          {innerContent}
        </SafeAreaView>
      )}
    </Modal>
  );
});

export default TabEditor;
