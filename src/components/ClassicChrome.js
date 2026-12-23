import React, { useCallback, useMemo } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { useTheme } from '../themes/theme';
import { useResponsive } from '../utils/responsive';

const PRIMARY_KEYS = ['home', 'media', 'time', 'prefs'];

const BOTTOM_TABS = [
  { key: 'home', label: 'Ana Ekran', icon: 'home-outline', iconOn: 'home' },
  { key: 'media', label: 'Çalıyor', icon: 'musical-notes-outline', iconOn: 'musical-notes' },
  { key: 'controls', label: 'Kontroller', icon: 'grid-outline', iconOn: 'grid' },
  { key: 'time', label: 'Zaman', icon: 'timer-outline', iconOn: 'timer' },
  { key: 'prefs', label: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
];

export const ClassicHeader = React.memo(function ClassicHeader({
  title, connected, showBack, onBack, onSearch, searchActive,
}) {
  const { C, ACCENT, RED } = useTheme();
  const r = useResponsive();
  const compact = r.isShortLandscape || r.isCompact;
  const barH = r.isLandscape ? 46 : 54;

  return (
    <View
      style={[
        cs.header,
        {
          height: barH,
          backgroundColor: C.rail,
          borderBottomColor: C.hairline,
          paddingHorizontal: compact ? 14 : 18,
        },
      ]}
    >
      <View style={cs.headerLeft}>
        {showBack ? (
          <Pressable
            onPress={onBack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Kategorilere dön"
            style={cs.backBtn}
          >
            <Ionicons name="chevron-back" size={24} color={ACCENT} />
          </Pressable>
        ) : null}
        <Text style={[cs.headerTitle, { color: C.title, fontSize: r.fs(19, 16, 22) }]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={cs.headerRight}>
        <View style={cs.statusInline}>
          <View style={[cs.statusDot, { backgroundColor: connected ? C.green : RED }]} />
          <Text style={[cs.statusText, { color: C.sub }]} numberOfLines={1}>
            {connected ? 'Bağlı' : 'Çevrimdışı'}
          </Text>
        </View>

        <Pressable
          onPress={onSearch}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Komut ara"
          style={cs.plainIconBtn}
        >
          <Ionicons name="search-outline" size={22} color={searchActive ? ACCENT : C.text} />
        </Pressable>
      </View>
    </View>
  );
});

export const ClassicBottomBar = React.memo(function ClassicBottomBar({ activeKey, onSelect }) {
  const { C, ACCENT } = useTheme();
  const r = useResponsive();
  const isControlRoute = !PRIMARY_KEYS.includes(activeKey);

  return (
    <View style={[cs.bottomBar, { backgroundColor: C.rail, borderTopColor: C.hairline }]}>
      {BOTTOM_TABS.map((t) => {
        const active = t.key === 'controls' ? isControlRoute : activeKey === t.key;
        return (
          <Pressable
            key={t.key}
            onPress={() => onSelect(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={cs.bottomTab}
          >
            <Ionicons name={active ? t.iconOn : t.icon} size={r.ic(24)} color={active ? ACCENT : C.sub} />
            <Text
              style={[
                cs.bottomLabel,
                {
                  color: active ? ACCENT : C.sub,
                  fontSize: r.fs(10.5, 9.5, 12),
                  fontWeight: active ? '700' : '500',
                },
              ]}
              numberOfLines={1}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

export const ClassicSidebar = React.memo(function ClassicSidebar({
  pageKey, railPages, railLabels, onToggleLabels, onSelect, onNewTab,
}) {
  const { C, ACCENT } = useTheme();
  const r = useResponsive();
  const sideW = railLabels ? (r.width >= 780 ? 204 : 176) : 64;

  const { core, controls, custom } = useMemo(() => {
    const coreKeys = ['home', 'media', 'search', 'time', 'prefs'];
    const map = {};
    railPages.forEach((p) => {
      map[p.key] = p;
    });
    const coreList = [
      { key: 'home', title: 'Ana Ekran', icon: 'home-outline', iconOn: 'home' },
      ...(map.media ? [{ ...map.media, iconOn: 'musical-notes' }] : []),
      ...(map.search ? [{ ...map.search, iconOn: 'search' }] : []),
      ...(map.time ? [{ ...map.time, iconOn: 'timer' }] : []),
      { key: 'prefs', title: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
    ];
    const ctrlList = railPages.filter((p) => !p.custom && !coreKeys.includes(p.key));
    const customList = railPages.filter((p) => p.custom);
    return { core: coreList, controls: ctrlList, custom: customList };
  }, [railPages]);

  const renderRow = (item) => {
    const active = pageKey === item.key;
    return (
      <Pressable
        key={item.key}
        onPress={() => onSelect(item.key)}
        style={[
          cs.sideRow,
          !railLabels && { justifyContent: 'center', paddingHorizontal: 0 },
          active && { backgroundColor: C.accentSoft },
        ]}
      >
        <Ionicons
          name={active && item.iconOn ? item.iconOn : item.icon}
          size={20}
          color={active ? ACCENT : C.sub}
        />
        {railLabels ? (
          <Text
            style={[
              cs.sideRowText,
              {
                color: active ? C.title : C.text,
                fontWeight: active ? '700' : '500',
              },
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={[cs.sidebar, { width: sideW, backgroundColor: C.rail, borderRightColor: C.hairline }]}>
      <View style={[cs.sideHead, { borderBottomColor: C.hairline, justifyContent: railLabels ? 'space-between' : 'center' }]}>
        {railLabels ? (
          <Text style={[cs.sideBrand, { color: C.title }]} numberOfLines={1}>
            Sirinduz Deck
          </Text>
        ) : null}
        <Pressable
          onPress={onToggleLabels}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Kenar çubuğunu daralt veya genişlet"
          style={[cs.sideToggleBtn, { backgroundColor: C.subtle, borderColor: C.hairline }]}
        >
          <Ionicons name={railLabels ? 'chevron-back' : 'chevron-forward'} size={15} color={C.sub} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={cs.sideScroll}>
        {railLabels ? <Text style={[cs.sideSection, { color: C.artist }]}>GENEL</Text> : null}
        {core.map(renderRow)}

        {controls.length > 0 ? (
          <>
            {railLabels ? <Text style={[cs.sideSection, { color: C.artist, marginTop: 12 }]}>KONTROLLER</Text> : <View style={[cs.sideDivider, { backgroundColor: C.hairline }]} />}
            {controls.map(renderRow)}
          </>
        ) : null}

        {railLabels ? <Text style={[cs.sideSection, { color: C.artist, marginTop: 12 }]}>ÖZEL SEKMELER</Text> : <View style={[cs.sideDivider, { backgroundColor: C.hairline }]} />}
        {custom.map(renderRow)}
        <Pressable
          onPress={onNewTab}
          style={[
            cs.sideRow,
            !railLabels && { justifyContent: 'center', paddingHorizontal: 0 },
          ]}
        >
          <Ionicons name="add-circle-outline" size={20} color={ACCENT} />
          {railLabels ? (
            <Text style={[cs.sideRowText, { color: ACCENT, fontWeight: '600' }]} numberOfLines={1}>
              Yeni Sekme
            </Text>
          ) : null}
        </Pressable>
      </ScrollView>
    </View>
  );
});

export const ClassicCategoryStrip = React.memo(function ClassicCategoryStrip({
  categories, activeKey, onSelect, onNewTab,
}) {
  const { C, ACCENT } = useTheme();
  const items = useMemo(
    () => [
      { key: 'controls_hub', title: 'Tümü', icon: 'apps-outline' },
      ...categories,
      { key: '__new', title: 'Yeni', icon: 'add-circle-outline' },
    ],
    [categories]
  );

  const keyExtractor = useCallback((item) => item.key, []);
  const renderItem = useCallback(
    ({ item }) => {
      const active = item.key === activeKey;
      const isNew = item.key === '__new';
      return (
        <Pressable
          onPress={() => (isNew ? onNewTab() : onSelect(item.key))}
          style={[
            cs.catPill,
            {
              backgroundColor: active ? ACCENT : C.card,
              borderColor: active ? ACCENT : C.hairline,
            },
          ]}
        >
          <Ionicons
            name={item.icon}
            size={15}
            color={active ? C.accentFg : isNew ? ACCENT : C.sub}
          />
          <Text
            style={[
              cs.catPillText,
              {
                color: active ? C.accentFg : isNew ? ACCENT : C.text,
              },
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
        </Pressable>
      );
    },
    [activeKey, ACCENT, C, onNewTab, onSelect]
  );

  return (
    <View style={[cs.catStripWrap, { borderBottomColor: C.hairline, backgroundColor: C.bg }]}>
      <FlatList
        data={items}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={cs.catStripContent}
        initialNumToRender={8}
        windowSize={5}
      />
    </View>
  );
});

export const ClassicControlsHub = React.memo(function ClassicControlsHub({
  categories, onSelect, onSearch, onNewTab,
}) {
  const { C, ACCENT } = useTheme();
  const r = useResponsive();
  const builtIn = useMemo(() => categories.filter((c) => !c.custom), [categories]);
  const custom = useMemo(() => categories.filter((c) => c.custom), [categories]);
  const cols = r.width >= 640 ? 3 : 2;
  const gap = 10;
  const pad = 14;
  const cardBasis = cols === 3 ? '31.5%' : '48.2%';

  const renderCard = (cat) => (
    <Pressable
      key={cat.key}
      onPress={() => onSelect(cat.key)}
      style={({ pressed }) => [
        cs.hubCard,
        {
          width: cardBasis,
          backgroundColor: C.card,
          borderColor: C.hairline,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <View style={[cs.hubIconBox, { backgroundColor: C.accentSoft }]}>
        <Ionicons name={cat.icon} size={21} color={ACCENT} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[cs.hubCardTitle, { color: C.title, fontSize: r.fs(14, 13, 15.5) }]} numberOfLines={1}>
          {cat.title}
        </Text>
        <Text style={[cs.hubCardSub, { color: C.artist, fontSize: r.fs(11.5, 10.5, 13) }]} numberOfLines={1}>
          {(cat.items || []).length} komut
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={C.dim} />
    </Pressable>
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: pad, paddingBottom: 28 }}
    >
      <Pressable
        onPress={onSearch}
        style={[
          cs.hubSearch,
          { backgroundColor: C.card, borderColor: C.hairline },
        ]}
      >
        <Ionicons name="search-outline" size={18} color={C.sub} />
        <Text style={[cs.hubSearchText, { color: C.dim, fontSize: r.fs(14.5, 13.5, 16) }]} numberOfLines={1}>
          Tüm komutlarda ara…
        </Text>
      </Pressable>

      <View style={cs.hubSecRow}>
        <Text style={[cs.hubSecTitle, { color: C.artist }]}>ÖZEL SEKMELER</Text>
        <Pressable onPress={onNewTab} hitSlop={8} style={cs.hubAddBtn}>
          <Ionicons name="add" size={16} color={ACCENT} />
          <Text style={[cs.hubAddText, { color: ACCENT }]}>Yeni Sekme</Text>
        </Pressable>
      </View>

      {custom.length > 0 ? (
        <View style={[cs.hubGrid, { gap }]}>
          {custom.map(renderCard)}
        </View>
      ) : (
        <Pressable
          onPress={onNewTab}
          style={[cs.hubEmptyRow, { backgroundColor: C.card, borderColor: C.hairline }]}
        >
          <View style={[cs.hubIconBox, { backgroundColor: C.accentSoft }]}>
            <Ionicons name="add-outline" size={22} color={ACCENT} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[cs.hubCardTitle, { color: C.title }]}>Özel sekme oluştur</Text>
            <Text style={[cs.hubCardSub, { color: C.artist }]}>Sık kullandığınız kısayolları tek yerde toplayın</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={C.dim} />
        </Pressable>
      )}

      <Text style={[cs.hubSecTitle, { color: C.artist, marginTop: 18, marginBottom: 8 }]}>
        KONTROL KATEGORİLERİ
      </Text>
      <View style={[cs.hubGrid, { gap }]}>
        {builtIn.map(renderCard)}
      </View>
    </ScrollView>
  );
});

const cs = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    marginRight: 10,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    marginRight: 8,
    marginLeft: -4,
  },
  statusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 14,
  },
  plainIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 4,
    paddingBottom: Platform.OS === 'ios' ? 4 : 6,
    paddingHorizontal: 4,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    position: 'relative',
  },
  bottomLabel: {
    marginTop: 2,
  },
  sidebar: {
    borderRightWidth: 1,
  },
  sideHead: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  sideBrand: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    flex: 1,
    marginRight: 8,
  },
  sideToggleBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideScroll: {
    paddingHorizontal: 8,
    paddingVertical: 10,
    paddingBottom: 24,
  },
  sideSection: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 10,
    marginBottom: 4,
  },
  sideDivider: {
    height: 1,
    marginVertical: 8,
    marginHorizontal: 6,
  },
  sideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 3,
    borderWidth: 1,
    borderColor: 'transparent',
    position: 'relative',
    overflow: 'hidden',
  },
  sideRowText: {
    fontSize: 13,
    marginLeft: 10,
    flex: 1,
  },
  catStripWrap: {
    borderBottomWidth: 1,
  },
  catStripContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 7,
  },
  catPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    marginLeft: 6,
  },
  hubSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  hubSearchText: {
    marginLeft: 10,
    flex: 1,
  },
  hubSecRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  hubSecTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 2,
  },
  hubAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  hubAddText: {
    fontSize: 12.5,
    fontWeight: '700',
    marginLeft: 3,
  },
  hubGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  hubCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 2,
  },
  hubEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  hubIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  hubCardTitle: {
    fontWeight: '600',
  },
  hubCardSub: {
    marginTop: 2,
  },
});
