import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, Modal, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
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

const IconPicker = React.memo(function IconPicker({ icon, onPick }) {
  const { C, ACCENT, ed } = useTheme();
  const r = useResponsive();
  const [ci, setCi] = useState(0);
  const set = ICON_SETS[ci];
  const cols = Math.max(4, Math.floor((r.width - 32 - r.insets.left - r.insets.right) / 68));
  const keyExtractor = useCallback((item, i) => `${item}-${i}`, []);
  const renderIconCell = useCallback(
    ({ item: n }) => (
      <Pressable
        onPress={() => onPick(n)}
        style={{
          flex: 1,
          maxWidth: 74,
          height: 60,
          margin: 4,
          borderRadius: 12,
          backgroundColor: C.key,
          borderWidth: icon === n ? 1.5 : 1,
          borderColor: icon === n ? ACCENT : C.hairline,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Ionicons name={n} size={25} color={icon === n ? ACCENT : C.text} />
      </Pressable>
    ),
    [C, ACCENT, icon, onPick]
  );

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ed.catRow}>
        {ICON_SETS.map((c, i) => (
          <Pressable key={c.title} onPress={() => setCi(i)} style={[ed.cat, ci === i && ed.catActive]}>
            <Text style={[ed.catText, { marginLeft: 0 }, ci === i && { color: C.onAccent }]}>{c.title}</Text>
          </Pressable>
        ))}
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
  const { C, ACCENT, RED, s, ed } = theme;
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

  const availW = Math.max(240, r.width - 32 - r.insets.left - r.insets.right);
  const cols = Math.max(2, Math.floor(availW / 116));
  const cellW = Math.floor((availW - cols * 8) / cols);

  const keyExtractor = useCallback((item) => item.id, []);
  const renderTile = useCallback(
    ({ item: it }) => {
      const idx = entries.findIndex((x) => entryKeyOf(x) === it.id);
      const on = idx >= 0;
      const launcher = isLauncherEntry(it);
      const macroItem = isMacroEntry(it);
      const custom = launcher || macroItem;
      const color = macroItem ? (it.color || ACCENT) : launcher ? ACCENT : tintOf(it, RED, C.text);
      const handleTilePress = () => {
        if (launcher) openEditLauncher(it);
        else if (macroItem) openEditMacroEntry(it);
        else toggle(it.id);
      };
      return (
        <Pressable
          onPress={handleTilePress}
          style={[ed.tile, { width: cellW }, on && ed.tileOn]}
        >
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
          <Text style={ed.tileLabel} numberOfLines={1}>
            {it.label}
          </Text>
          {on && (
            <View style={ed.badge}>
              <Text style={ed.badgeText}>{idx + 1}</Text>
            </View>
          )}
          {cat === 'sel' && (
            <View style={ed.arrows}>
              <Pressable style={ed.arrow} onPress={() => move(it.id, -1)} hitSlop={4}>
                <Ionicons name="chevron-back" size={16} color={C.text} />
              </Pressable>
              {custom && (
                <Pressable style={ed.arrow} onPress={handleTilePress} hitSlop={4}>
                  <Ionicons name="create-outline" size={14} color={ACCENT} />
                </Pressable>
              )}
              <Pressable style={ed.arrow} onPress={() => move(it.id, 1)} hitSlop={4}>
                <Ionicons name="chevron-forward" size={16} color={C.text} />
              </Pressable>
            </View>
          )}
        </Pressable>
      );
    },
    [entries, ACCENT, tintOf, RED, C, openEditLauncher, openEditMacroEntry, toggle, ed, cellW, renderIcon, cat, move]
  );

  const actionsBar = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: stackedHead ? 8 : 0 }}>
      {!isNew && (
        <Pressable style={[ed.hBtn, ed.hBtnDanger, stackedHead && { marginLeft: 0 }]} onPress={confirmDelete}>
          <Ionicons name="trash-outline" size={16} color={RED} />
        </Pressable>
      )}
      <Pressable style={[ed.hBtn, stackedHead && isNew && { marginLeft: 0 }]} onPress={onClose}>
        <Text style={ed.hText}>İptal</Text>
      </Pressable>
      <Pressable style={[ed.hBtn, ed.hBtnPrimary]} onPress={() => onSave(title.trim() || 'Yeni Sekme', entries, icon)}>
        <Text style={[ed.hText, { color: C.onAccent }]}>Kaydet</Text>
      </Pressable>
    </View>
  );

  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={() => {
        if (launcherDraft) setLauncherDraft(null);
        else if (macroDraft) setMacroDraft(null);
        else onClose();
      }}
    >
      <SafeAreaView style={ed.screen} edges={['top', 'bottom', 'left', 'right']}>
        {macroDraft ? (
          <View style={{ flex: 1 }}>
            <View style={stackedHead ? { flexDirection: 'column', marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.hairline } : [ed.head, { minHeight: 52, marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.hairline }]}>
              <Text style={[ed.hText, { fontSize: 16, fontWeight: '700', color: C.title, flex: stackedHead ? 0 : 1 }]}>
                Makro Çalıştır
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: stackedHead ? 8 : 0 }}>
                {macroDraft.id && (
                  <Pressable style={[ed.hBtn, ed.hBtnDanger, stackedHead && { marginLeft: 0 }]} onPress={removeMacroEntry}>
                    <Ionicons name="trash-outline" size={16} color={RED} />
                  </Pressable>
                )}
                <Pressable
                  style={[ed.hBtn, stackedHead && !macroDraft.id && { marginLeft: 0 }]}
                  onPress={() => {
                    setMacroIconPicking(false);
                    setMacroDraft(null);
                  }}
                >
                  <Text style={ed.hText}>Vazgeç</Text>
                </Pressable>
                <Pressable style={[ed.hBtn, ed.hBtnPrimary]} onPress={saveMacroEntry}>
                  <Text style={[ed.hText, { color: C.onAccent }]}>{macroDraft.id ? 'Güncelle' : 'Ekle'}</Text>
                </Pressable>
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
                <Pressable
                  onPress={() => setMacroIconPicking(false)}
                  style={[ed.hBtn, ed.hBtnPrimary, { alignSelf: 'flex-end', marginTop: 12, marginLeft: 0 }]}
                >
                  <Text style={[ed.hText, { color: C.onAccent }]}>Tamam</Text>
                </Pressable>
              </ScrollView>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: C.artist, marginBottom: 8 }}>MAKRO SEÇİN</Text>
                {liveMacros.length === 0 ? (
                  <View
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: C.hairline,
                      backgroundColor: C.card,
                      marginBottom: 14,
                      alignItems: 'center',
                    }}
                  >
                    <Ionicons name="git-network-outline" size={26} color={ACCENT} />
                    <Text style={{ color: C.title, fontSize: 14, fontWeight: '700', marginTop: 8 }}>
                      Henüz kayıtlı makro bulunmuyor
                    </Text>
                    <Text style={{ color: C.sub, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
                      Önce Makro Stüdyosundan yeni bir Blueprint akış makrosu oluşturup kaydedin.
                    </Text>
                    {onOpenMacroStudio && (
                      <Pressable
                        onPress={onOpenMacroStudio}
                        style={[ed.hBtn, ed.hBtnPrimary, { marginTop: 12, marginLeft: 0 }]}
                      >
                        <Text style={[ed.hText, { color: C.onAccent }]}>Makro Stüdyosunu Aç</Text>
                      </Pressable>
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
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 14,
                            height: 40,
                            borderRadius: 12,
                            marginRight: 8,
                            marginBottom: 8,
                            backgroundColor: active ? col : C.key,
                            borderWidth: active ? 1.5 : 1,
                            borderColor: active ? col : C.hairline,
                          }}
                        >
                          <Ionicons name={m.icon || 'git-network-outline'} size={17} color={active ? '#ffffff' : col} />
                          <Text
                            style={{
                              color: active ? '#ffffff' : C.title,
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

                <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: C.artist, marginBottom: 8 }}>ETİKET VE SİMGE</Text>
                <View style={[ed.inputWrap, { flex: 0, marginRight: 0, marginBottom: 10 }]}>
                  <Pressable
                    onPress={() => setMacroIconPicking(true)}
                    hitSlop={8}
                    style={{ flexDirection: 'row', alignItems: 'center' }}
                  >
                    <Ionicons name={macroDraft.icon || 'git-network-outline'} size={22} color={macroDraft.color || ACCENT} />
                    <Ionicons name="chevron-down" size={12} color={C.sub} style={{ marginLeft: 3 }} />
                  </Pressable>
                  <TextInput
                    style={ed.input}
                    value={macroDraft.label}
                    onChangeText={(v) => setMacroDraft((d) => ({ ...d, label: v }))}
                    placeholder="Buton etiketi (örn. Oyun Modu)"
                    placeholderTextColor={C.dim}
                    maxLength={40}
                  />
                </View>
              </ScrollView>
            )}
          </View>
        ) : launcherDraft ? (
          <View style={{ flex: 1 }}>
            <View style={stackedHead ? { flexDirection: 'column', marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.hairline } : [ed.head, { minHeight: 52, marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.hairline }]}>
              <Text style={[ed.hText, { fontSize: 16, fontWeight: '700', color: C.title, flex: stackedHead ? 0 : 1 }]}>
                Dosya / Klasör / URL Aç
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: stackedHead ? 8 : 0 }}>
                {launcherDraft.id && (
                  <Pressable style={[ed.hBtn, ed.hBtnDanger, stackedHead && { marginLeft: 0 }]} onPress={removeLauncher}>
                    <Ionicons name="trash-outline" size={16} color={RED} />
                  </Pressable>
                )}
                <Pressable
                  style={[ed.hBtn, stackedHead && !launcherDraft.id && { marginLeft: 0 }]}
                  onPress={() => {
                    setLauncherIconPicking(false);
                    setLauncherDraft(null);
                  }}
                >
                  <Text style={ed.hText}>Vazgeç</Text>
                </Pressable>
                <Pressable style={[ed.hBtn, ed.hBtnPrimary]} onPress={saveLauncher}>
                  <Text style={[ed.hText, { color: C.onAccent }]}>{launcherDraft.id ? 'Güncelle' : 'Ekle'}</Text>
                </Pressable>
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
                <Pressable
                  onPress={() => setLauncherIconPicking(false)}
                  style={[ed.hBtn, ed.hBtnPrimary, { alignSelf: 'flex-end', marginTop: 12, marginLeft: 0 }]}
                >
                  <Text style={[ed.hText, { color: C.onAccent }]}>Tamam</Text>
                </Pressable>
              </ScrollView>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: C.artist, marginBottom: 8 }}>ETİKET VE SİMGE</Text>
                <View style={[ed.inputWrap, { flex: 0, marginRight: 0, marginBottom: 14 }]}>
                  <Pressable
                    onPress={() => setLauncherIconPicking(true)}
                    hitSlop={8}
                    style={{ flexDirection: 'row', alignItems: 'center' }}
                  >
                    <Ionicons name={launcherDraft.icon || 'open-outline'} size={22} color={ACCENT} />
                    <Ionicons name="chevron-down" size={12} color={C.sub} style={{ marginLeft: 3 }} />
                  </Pressable>
                  <TextInput
                    style={ed.input}
                    value={launcherDraft.label}
                    onChangeText={(v) => setLauncherDraft((d) => ({ ...d, label: v }))}
                    placeholder="Örn. ChatGPT veya Projeler"
                    placeholderTextColor={C.dim}
                    maxLength={40}
                  />
                </View>

                <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: C.artist, marginBottom: 8 }}>HEDEF (DOSYA / KLASÖR / URL)</Text>
                <View style={[ed.inputWrap, { flex: 0, marginRight: 0 }]}>
                  <Ionicons name="link-outline" size={20} color={C.sub} />
                  <TextInput
                    style={ed.input}
                    value={launcherDraft.target}
                    onChangeText={(v) => setLauncherDraft((d) => ({ ...d, target: v }))}
                    placeholder="https://chatgpt.com veya C:\Klasör"
                    placeholderTextColor={C.dim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={500}
                  />
                </View>
                <Text style={{ fontSize: 11.5, color: C.dim, marginTop: 6 }}>
                  Web adresleri (http://, https://) veya bilgisayardaki dosya/klasör yolları desteklenir.
                </Text>
              </ScrollView>
            )}
          </View>
        ) : (
          <>
            <View style={stackedHead ? { flexDirection: 'column' } : ed.head}>
              <View style={[ed.inputWrap, stackedHead && { flex: 0, marginRight: 0 }]}>
                <Pressable onPress={() => setPicking((p) => !p)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name={icon} size={22} color={ACCENT} />
                  <Ionicons name={picking ? 'chevron-up' : 'chevron-down'} size={12} color={C.sub} style={{ marginLeft: 3 }} />
                </Pressable>
                <TextInput
                  style={ed.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Sekme adı"
                  placeholderTextColor={C.dim}
                  maxLength={20}
                />
              </View>
              {actionsBar}
            </View>

            {picking ? (
              <IconPicker
                icon={icon}
                onPick={(n) => {
                  setIcon(n);
                  setPicking(false);
                }}
              />
            ) : (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ed.catRow}>
                  <Pressable onPress={() => setCat('sel')} style={[ed.cat, cat === 'sel' && ed.catActive]}>
                    <Ionicons name="checkmark-circle-outline" size={15} color={cat === 'sel' ? C.onAccent : C.sub} />
                    <Text style={[ed.catText, cat === 'sel' && { color: C.onAccent }]}>Seçilenler ({entries.length})</Text>
                  </Pressable>
                  <Pressable onPress={openNewLauncher} style={[ed.cat, { borderColor: ACCENT }]}>
                    <Ionicons name="open-outline" size={15} color={ACCENT} />
                    <Text style={[ed.catText, { color: ACCENT }]}>Dosya / Klasör / URL Aç</Text>
                  </Pressable>
                  <Pressable onPress={openNewMacroEntry} style={[ed.cat, { borderColor: ACCENT }]}>
                    <Ionicons name="git-network-outline" size={15} color={ACCENT} />
                    <Text style={[ed.catText, { color: ACCENT }]}>Makro Çalıştır</Text>
                  </Pressable>
                  {cats.map((c) => (
                    <Pressable key={c.key} onPress={() => setCat(c.key)} style={[ed.cat, cat === c.key && ed.catActive]}>
                      <Ionicons name={c.icon} size={15} color={cat === c.key ? C.onAccent : C.sub} />
                      <Text style={[ed.catText, cat === c.key && { color: C.onAccent }]}>{c.title}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <FlatList
                  key={`cmd-${cols}`}
                  data={list}
                  numColumns={cols}
                  keyExtractor={keyExtractor}
                  renderItem={renderTile}
                  ListEmptyComponent={
                    <Text style={s.emptyText}>Henüz eleman seçmediniz. Bir kategoriye geçip dokunarak ekleyin.</Text>
                  }
                  contentContainerStyle={{ paddingBottom: 14 }}
                  showsVerticalScrollIndicator={false}
                  removeClippedSubviews={Platform.OS === 'android'}
                />
              </>
            )}
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
});

export default TabEditor;
