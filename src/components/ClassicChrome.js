import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from './Press';
import { LiquidGlass, GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme } from '../themes/theme';
import { useResponsive } from '../utils/responsive';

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
  return `rgba(56,189,248,${alpha})`;
}

function ChromeTabIcon({ iconSet, name, size, color }) {
  if (iconSet === 'mci') {
    return <MaterialCommunityIcons name={name} size={size} color={color} />;
  }
  return <Ionicons name={name} size={size} color={color} />;
}

const PRIMARY_KEYS = ['home', 'media', 'mouse', 'prefs'];

const BOTTOM_TABS = [
  { key: 'home', label: 'Ana Sayfa', icon: 'home-outline', iconOn: 'home' },
  { key: 'media', label: 'Oynatıcı', icon: 'musical-notes-outline', iconOn: 'musical-notes' },
  { key: 'deck', label: 'Deck', icon: 'grid-outline', iconOn: 'grid' },
  { key: 'mouse', label: 'Fare', icon: 'mouse-outline', iconOn: 'mouse', iconSet: 'mci' },
  { key: 'prefs', label: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
];

export const ClassicHeader = React.memo(function ClassicHeader({
  connected, showBack, onBack, onSearch, searchActive, isHome, hideHomeDot, isMedia, isDeck, isMouse, onOpenList,
}) {
  const { C, ACCENT, RED, isLight } = useTheme();
  const r = useResponsive();
  const compact = r.isShortLandscape || r.isCompact;
  const glassOn = Boolean(C.isLiquidGlass);
  const dotColor = connected ? C.green : RED;
  const dotGlow = connected ? 'rgba(48,209,88,0.28)' : 'rgba(255,69,58,0.28)';

  if (isDeck || isMouse) return null;

  if (isHome) {
    if (hideHomeDot) return null;
    return (
      <View
        pointerEvents="none"
        style={[
          cs.headerHome,
          {
            paddingHorizontal: compact ? 14 : 18,
            paddingTop: r.isShortLandscape ? 8 : 12,
            paddingBottom: 4,
          },
        ]}
      >
        <View
          accessibilityLabel={connected ? 'Bağlı' : 'Çevrimdışı'}
          style={[cs.homeDotHalo, { backgroundColor: dotGlow }]}
        >
          <View
            style={[
              cs.homeDot,
              {
                backgroundColor: dotColor,
                shadowColor: dotColor,
              },
            ]}
          />
        </View>
      </View>
    );
  }

  if (isMedia) {
    return (
      <View
        pointerEvents={onOpenList ? 'box-none' : 'none'}
        style={[
          cs.headerMedia,
          {
            paddingHorizontal: compact ? 14 : 18,
            paddingTop: r.isShortLandscape ? 4 : 8,
            paddingBottom: 4,
          },
        ]}
      >
        {!onOpenList ? (
          <View style={cs.listPillSpacer} />
        ) : glassOn ? (
          <LiquidGlass
            radius={999}
            isInteractive
            isDark={!isLight}
            style={[cs.listPillGlass, isLight ? cs.lightPillShadow : cs.darkPillShadow]}
            contentStyle={cs.listPillGlassInner}
          >
            <Pressable
              onPress={onOpenList}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Çalma listesi"
              style={cs.listPillPress}
            >
              <Ionicons name="list" size={16} color={C.title} />
              <Text style={[cs.listPillText, { color: C.title }]} numberOfLines={1}>
                Liste
              </Text>
            </Pressable>
          </LiquidGlass>
        ) : (
          <Pressable
            onPress={onOpenList}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Çalma listesi"
            style={[
              cs.listPill,
              isLight ? cs.lightPillShadow : cs.darkPillShadow,
              {
                backgroundColor: C.card,
                borderColor: C.hairline,
              },
            ]}
          >
            <Ionicons name="list" size={16} color={C.title} />
            <Text style={[cs.listPillText, { color: C.title }]} numberOfLines={1}>
              Liste
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  const statusContent = (
    <>
      <View style={[cs.statusDotHalo, { backgroundColor: dotGlow }]}>
        <View
          style={[
            cs.statusDot,
            {
              backgroundColor: dotColor,
              shadowColor: dotColor,
            },
          ]}
        />
      </View>
      <Text style={[cs.statusText, { color: C.title }]} numberOfLines={1}>
        {connected ? 'Bağlı' : 'Çevrimdışı'}
      </Text>
    </>
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        cs.header,
        {
          paddingHorizontal: compact ? 14 : 18,
          paddingTop: r.isShortLandscape ? 4 : 8,
          paddingBottom: r.isShortLandscape ? 4 : 6,
        },
      ]}
    >
      <View pointerEvents="box-none" style={cs.headerLeft}>
        {showBack ? (
          glassOn ? (
            <LiquidGlass
              radius={999}
              isInteractive
              isDark={!isLight}
              style={[cs.backBtnGlass, isLight ? cs.lightPillShadow : cs.darkPillShadow]}
              contentStyle={cs.glassCenter}
            >
              <Pressable
                onPress={onBack}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Kategorilere dön"
                style={cs.glassFillCenter}
              >
                <Ionicons name="chevron-back" size={20} color={ACCENT} />
              </Pressable>
            </LiquidGlass>
          ) : (
            <Pressable
              onPress={onBack}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Kategorilere dön"
              style={[
                cs.backBtn,
                {
                  backgroundColor: C.card,
                  borderColor: C.hairline,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={ACCENT} />
            </Pressable>
          )
        ) : null}
      </View>

      <View pointerEvents="box-none" style={cs.headerRight}>
        {glassOn ? (
          <LiquidGlass
            radius={999}
            isDark={!isLight}
            style={[cs.statusPillGlass, isLight ? cs.lightPillShadow : cs.darkPillShadow]}
            contentStyle={cs.statusPillGlassInner}
          >
            {statusContent}
          </LiquidGlass>
        ) : (
          <View
            style={[
              cs.statusPill,
              isLight ? cs.lightPillShadow : cs.darkPillShadow,
              {
                backgroundColor: C.card,
                borderColor: C.hairline,
              },
            ]}
          >
            {statusContent}
          </View>
        )}

        {onSearch ? (
          glassOn ? (
            <LiquidGlass
              radius={999}
              isInteractive
              isDark={!isLight}
              tintColor={searchActive ? C.accentSoft : undefined}
              style={[
                cs.searchIconGlass,
                isLight ? cs.lightPillShadow : cs.darkPillShadow,
                searchActive && { borderColor: ACCENT },
              ]}
              contentStyle={cs.glassCenter}
            >
              <Pressable
                onPress={onSearch}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Komut ara"
                style={cs.glassFillCenter}
              >
                <Ionicons name="search-outline" size={18} color={searchActive ? ACCENT : C.text} />
              </Pressable>
            </LiquidGlass>
          ) : (
            <Pressable
              onPress={onSearch}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Komut ara"
              style={[
                cs.searchIconBtn,
                isLight ? cs.lightPillShadow : cs.darkPillShadow,
                {
                  backgroundColor: searchActive ? C.accentSoft : C.card,
                  borderColor: searchActive ? ACCENT : C.hairline,
                },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={searchActive ? ACCENT : C.text} />
            </Pressable>
          )
        ) : null}
      </View>
    </View>
  );
});

export const ClassicBottomBar = React.memo(function ClassicBottomBar({ activeKey, onSelect }) {
  const { C, ACCENT, isLight } = useTheme();
  const r = useResponsive();
  const isControlRoute = !PRIMARY_KEYS.includes(activeKey);
  const activeIndex = useMemo(() => {
    const idx = BOTTOM_TABS.findIndex((t) => (t.key === 'deck' ? isControlRoute : activeKey === t.key));
    return idx >= 0 ? idx : 0;
  }, [activeKey, isControlRoute]);

  const [trackW, setTrackW] = useState(0);
  const [jumpDist, setJumpDist] = useState(1);
  const slotW = Number.isFinite(trackW) && trackW > 0 ? trackW / BOTTOM_TABS.length : 0;
  const indicatorX = useRef(new Animated.Value(0)).current;
  const stretchAnim = useRef(new Animated.Value(0)).current;
  const slideAnimRef = useRef(null);
  const stretchAnimRef = useRef(null);
  const measuredRef = useRef(false);
  const prevIndexRef = useRef(null);
  const prevSlotWRef = useRef(0);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const iconScales = useRef(BOTTOM_TABS.map(() => new Animated.Value(1))).current;

  const stopPillAnims = useCallback(() => {
    if (slideAnimRef.current) {
      slideAnimRef.current.stop();
      slideAnimRef.current = null;
    }
    if (stretchAnimRef.current) {
      stretchAnimRef.current.stop();
      stretchAnimRef.current = null;
    }
    indicatorX.stopAnimation();
    stretchAnim.stopAnimation();
  }, [indicatorX, stretchAnim]);

  useEffect(() => stopPillAnims, [stopPillAnims]);

  useEffect(() => {
    if (!Number.isFinite(slotW) || slotW <= 0) return;
    const targetX = activeIndex * slotW;
    if (!Number.isFinite(targetX)) return;

    const prevIdx = prevIndexRef.current;
    const slotChanged = !Number.isFinite(prevSlotWRef.current) || prevSlotWRef.current <= 0 || Math.abs(prevSlotWRef.current - slotW) > 0.5;
    const isUnmeasured = !measuredRef.current || typeof prevIdx !== 'number' || prevIdx < 0;

    prevSlotWRef.current = slotW;
    prevIndexRef.current = activeIndex;

    if (isUnmeasured || slotChanged) {
      measuredRef.current = true;
      stopPillAnims();
      indicatorX.setValue(targetX);
      stretchAnim.setValue(0);
      return;
    }

    if (prevIdx !== activeIndex) {
      const dist = Math.min(3, Math.abs(activeIndex - prevIdx));
      setJumpDist((prev) => (prev === dist ? prev : dist));

      stopPillAnims();
      const slideAnim = Animated.spring(indicatorX, {
        toValue: targetX,
        stiffness: 240,
        damping: 20,
        mass: 0.8,
        useNativeDriver: true,
      });
      slideAnimRef.current = slideAnim;
      slideAnim.start(({ finished }) => {
        if (finished && slideAnimRef.current === slideAnim) {
          slideAnimRef.current = null;
        }
      });

      stretchAnim.setValue(0);
      const stretchSeq = Animated.sequence([
        Animated.timing(stretchAnim, {
          toValue: 1,
          duration: 95,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(stretchAnim, {
          toValue: 0,
          stiffness: 260,
          damping: 16,
          mass: 0.75,
          useNativeDriver: true,
        }),
      ]);
      stretchAnimRef.current = stretchSeq;
      stretchSeq.start(({ finished }) => {
        if (finished && stretchAnimRef.current === stretchSeq) {
          stretchAnimRef.current = null;
        }
      });

      const pulse = iconScales[activeIndex];
      if (pulse) {
        pulse.stopAnimation();
        pulse.setValue(0.9);
        Animated.spring(pulse, {
          toValue: 1,
          stiffness: 320,
          damping: 18,
          mass: 0.7,
          useNativeDriver: true,
        }).start();
      }
    }
  }, [activeIndex, slotW, indicatorX, stretchAnim, iconScales, stopPillAnims]);

  const onTrackLayout = useCallback(
    (e) => {
      const w = e.nativeEvent && e.nativeEvent.layout ? e.nativeEvent.layout.width : 0;
      if (!Number.isFinite(w) || w <= 0) return;
      const nextSlotW = w / BOTTOM_TABS.length;
      if (!Number.isFinite(nextSlotW) || nextSlotW <= 0) return;
      const widthChanged = !Number.isFinite(prevSlotWRef.current) || prevSlotWRef.current <= 0 || Math.abs(prevSlotWRef.current - nextSlotW) > 0.5;
      if (!measuredRef.current || widthChanged) {
        stopPillAnims();
        measuredRef.current = true;
        prevSlotWRef.current = nextSlotW;
        prevIndexRef.current = activeIndexRef.current;
        indicatorX.setValue(activeIndexRef.current * nextSlotW);
        stretchAnim.setValue(0);
      }
      setTrackW((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
    },
    [stopPillAnims, indicatorX, stretchAnim]
  );

  const maxScaleX = 1.14 + jumpDist * 0.06;
  const minScaleY = 0.92 - jumpDist * 0.025;
  const pillScaleX = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, maxScaleX],
    extrapolate: 'clamp',
  });
  const pillScaleY = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, minScaleY],
    extrapolate: 'clamp',
  });
  const sheenOpacity = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
    extrapolate: 'clamp',
  });

  const glassOn = Boolean(C.isLiquidGlass);
  const dockBezelColors = isLight
    ? ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.42)', 'rgba(15,23,42,0.08)', 'rgba(255,255,255,0.78)']
    : ['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.34)'];
  const dockInnerTopSheen = isLight
    ? ['rgba(255,255,255,0.46)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0)'];
  const dockInnerBottomSheen = isLight
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0.34)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.11)'];
  const pillRimColors = isLight
    ? ['rgba(255,255,255,1)', 'rgba(255,255,255,0.52)', 'rgba(15,23,42,0.08)', 'rgba(255,255,255,0.88)']
    : ['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.45)'];
  const pillBodyColors = isLight
    ? ['rgba(255,255,255,0.82)', 'rgba(255,255,255,0.48)', 'rgba(255,255,255,0.68)']
    : ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.10)'];
  const pillDomeTopColors = isLight
    ? ['rgba(255,255,255,0.64)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.24)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)'];
  const pillDomeBottomColors = isLight
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0.44)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.14)'];

  const pillSurfaceStyle = {
    backgroundColor: C.accentSoft,
    borderColor: C.hairline,
  };

  const pillGlowStyle = glassOn
    ? {
        shadowColor: isLight ? '#0F172A' : '#000000',
        shadowOpacity: isLight ? 0.12 : 0.34,
        shadowRadius: isLight ? 8 : 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5,
      }
    : null;

  const trackContent = (
    <View style={cs.bottomTrack} onLayout={onTrackLayout}>
      {slotW > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            cs.bottomActivePillOuter,
            pillGlowStyle,
            {
              width: slotW,
              transform: [
                { translateX: indicatorX },
                { scaleX: pillScaleX },
                { scaleY: pillScaleY },
              ],
            },
          ]}
        >
          {glassOn ? (
            <LinearGradient
              pointerEvents="none"
              colors={pillRimColors}
              locations={[0, 0.34, 0.68, 1]}
              start={{ x: 0.08, y: 0 }}
              end={{ x: 0.92, y: 1 }}
              style={cs.bottomActivePillBezel}
            >
              <View style={cs.bottomActivePillGlassBody}>
                <LinearGradient
                  pointerEvents="none"
                  colors={pillBodyColors}
                  locations={[0, 0.5, 1]}
                  start={{ x: 0.1, y: 0 }}
                  end={{ x: 0.9, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: withAlpha(ACCENT, isLight ? 0.06 : 0.07) },
                  ]}
                />
                <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: sheenOpacity }]}>
                  <LinearGradient
                    pointerEvents="none"
                    colors={pillDomeTopColors}
                    locations={[0, 0.24, 0.52]}
                    start={{ x: 0.04, y: 0 }}
                    end={{ x: 0.44, y: 0.56 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <LinearGradient
                    pointerEvents="none"
                    colors={pillDomeBottomColors}
                    locations={[0.52, 0.78, 1]}
                    start={{ x: 0.56, y: 0.46 }}
                    end={{ x: 0.96, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </View>
            </LinearGradient>
          ) : (
            <View style={[cs.bottomActivePillInner, pillSurfaceStyle]} />
          )}
        </Animated.View>
      ) : null}

      {BOTTOM_TABS.map((t, idx) => {
        const active = idx === activeIndex;
        const activeColor = glassOn ? (isLight ? '#0F172A' : '#FFFFFF') : ACCENT;
        const inactiveColor = glassOn
          ? isLight
            ? 'rgba(15,23,42,0.52)'
            : 'rgba(255,255,255,0.62)'
          : C.sub;
        const iconSize = glassOn ? r.ic(21) : r.ic(19.5);
        return (
          <Pressable
            key={t.key}
            onPress={() => onSelect(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={cs.bottomTab}
          >
            <Animated.View style={{ transform: [{ scale: iconScales[idx] }] }}>
              <ChromeTabIcon
                iconSet={t.iconSet}
                name={active ? t.iconOn : t.icon}
                size={iconSize}
                color={active ? activeColor : inactiveColor}
              />
            </Animated.View>
            <Text
              style={[
                cs.bottomLabel,
                {
                  color: active ? activeColor : inactiveColor,
                  fontSize: glassOn ? r.fs(10.5, 9.5, 11.5) : r.fs(10, 9, 11),
                  fontWeight: active ? '600' : glassOn ? '400' : '500',
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (!glassOn) {
    return (
      <View
        style={[
          cs.bottomBar,
          cs.bottomBarMatte,
          isLight ? cs.lightDockShadow : cs.darkDockShadow,
          {
            backgroundColor: C.rail,
            borderColor: C.hairline,
          },
        ]}
      >
        {trackContent}
      </View>
    );
  }

  return (
    <View
      style={[
        cs.bottomBarGlass,
        isLight ? cs.lightGlassDockShadow : cs.darkGlassDockShadow,
      ]}
    >
      <LinearGradient
        colors={dockBezelColors}
        locations={[0, 0.34, 0.68, 1]}
        start={{ x: 0.06, y: 0 }}
        end={{ x: 0.94, y: 1 }}
        style={cs.bottomBarGlassBezel}
      >
        <LiquidGlass
          radius={999}
          isInteractive
          isDark={!isLight}
          rim={false}
          intensity={isLight ? 68 : 58}
          tintColor={isLight ? 'rgba(255,255,255,0.42)' : 'rgba(18,24,38,0.24)'}
          style={cs.bottomBarGlassSurface}
          contentStyle={cs.bottomBarGlassInner}
        >
          <LinearGradient
            pointerEvents="none"
            colors={dockInnerTopSheen}
            locations={[0, 0.36, 0.72]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.55, y: 0.95 }}
            style={[StyleSheet.absoluteFill, cs.pillRadius]}
          />
          <LinearGradient
            pointerEvents="none"
            colors={dockInnerBottomSheen}
            locations={[0.35, 0.72, 1]}
            start={{ x: 0.45, y: 0.05 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, cs.pillRadius]}
          />
          {trackContent}
        </LiquidGlass>
      </LinearGradient>
    </View>
  );
});

export const ClassicSidebar = React.memo(function ClassicSidebar({
  pageKey,
  railPages,
  railLabels,
  onToggleLabels,
  onSelect,
  onNewTab,
  connected,
  deckPages = [],
  activeDeckPageId,
  onSelectDeckPage,
}) {
  const { C, ACCENT, RED, isLight } = useTheme();
  const r = useResponsive();
  const tightH = r.isShortLandscape || r.height <= 430;
  const sideW = railLabels ? 202 : 76;
  const isConnected = connected !== false;
  const dotColor = isConnected ? C.green : RED;
  const dotGlow = isConnected ? 'rgba(48,209,88,0.24)' : 'rgba(255,69,58,0.24)';

  const activeSideKey =
    (pageKey === 'deck' || pageKey === 'controls_hub') && activeDeckPageId
      ? `deck:${activeDeckPageId}`
      : pageKey;

  const { core, deckItems, custom } = useMemo(() => {
    const map = {};
    railPages.forEach((p) => {
      map[p.key] = p;
    });
    const coreList = [
      { key: 'home', title: 'Ana Sayfa', icon: 'home-outline', iconOn: 'home' },
      ...(map.media ? [{ ...map.media, title: 'Oynatıcı', iconOn: 'musical-notes' }] : []),
      ...(map.search ? [{ ...map.search, iconOn: 'search' }] : []),
      { key: 'mouse', title: 'Fare', icon: 'mouse-outline', iconOn: 'mouse', iconSet: 'mci' },
      { key: 'prefs', title: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
    ];
    const decks = (Array.isArray(deckPages) ? deckPages : []).map((dp) => ({
      key: `deck:${dp.id}`,
      deckPageId: dp.id,
      title: dp.name || 'Deck',
      icon: 'grid-outline',
      iconOn: 'grid',
    }));
    const customList = railPages.filter((p) => p.custom);
    return { core: coreList, deckItems: decks, custom: customList };
  }, [railPages, deckPages]);

  const layoutSig = `${railLabels ? 1 : 0}:${tightH ? 1 : 0}:${core.length}:${deckItems.length}:${custom.length}`;

  const itemRectsRef = useRef({});
  const pillY = useRef(new Animated.Value(0)).current;
  const stretchAnim = useRef(new Animated.Value(0)).current;
  const slideAnimRef = useRef(null);
  const stretchAnimRef = useRef(null);
  const pillMeasuredRef = useRef(false);
  const prevLayoutSigRef = useRef(layoutSig);
  const prevPageKeyRef = useRef(activeSideKey);
  const pageKeyRef = useRef(activeSideKey);
  const layoutSigRef = useRef(layoutSig);
  const sideScrollRef = useRef(null);
  const sideViewHRef = useRef(0);
  const sideOffsetRef = useRef(0);
  pageKeyRef.current = activeSideKey;
  layoutSigRef.current = layoutSig;

  const [pillH, setPillH] = useState(0);
  const [pillReady, setPillReady] = useState(false);
  const [layoutTick, setLayoutTick] = useState(0);

  const stopSidePillAnims = useCallback(() => {
    if (slideAnimRef.current) {
      slideAnimRef.current.stop();
      slideAnimRef.current = null;
    }
    if (stretchAnimRef.current) {
      stretchAnimRef.current.stop();
      stretchAnimRef.current = null;
    }
    pillY.stopAnimation();
    stretchAnim.stopAnimation();
  }, [pillY, stretchAnim]);

  useEffect(() => stopSidePillAnims, [stopSidePillAnims]);

  useEffect(() => {
    const sigChanged = prevLayoutSigRef.current !== layoutSig;
    const rect = itemRectsRef.current[activeSideKey];

    if (!rect || !Number.isFinite(rect.y) || !Number.isFinite(rect.height) || rect.height <= 0) {
      if (sigChanged) {
        prevLayoutSigRef.current = layoutSig;
        pillMeasuredRef.current = false;
        stopSidePillAnims();
        stretchAnim.setValue(0);
      }
      setPillReady(false);
      return;
    }

    if (sigChanged) {
      prevLayoutSigRef.current = layoutSig;
      pillMeasuredRef.current = false;
    }

    setPillH((prev) => (Math.abs(prev - rect.height) > 0.5 ? rect.height : prev));
    setPillReady(true);

    const pageChanged = prevPageKeyRef.current !== activeSideKey;
    prevPageKeyRef.current = activeSideKey;

    const viewH = sideViewHRef.current;
    const top = sideOffsetRef.current;
    if (viewH > 0 && sideScrollRef.current && (rect.y < top || rect.y + rect.height > top + viewH)) {
      const y = Math.max(0, rect.y < top ? rect.y : rect.y + rect.height - viewH + 4);
      sideOffsetRef.current = y;
      sideScrollRef.current.scrollTo({ y, animated: pageChanged });
    }

    if (!pillMeasuredRef.current || !pageChanged) {
      pillMeasuredRef.current = true;
      stopSidePillAnims();
      pillY.setValue(rect.y);
      stretchAnim.setValue(0);
      return;
    }

    stopSidePillAnims();
    const slideAnim = Animated.spring(pillY, {
      toValue: rect.y,
      stiffness: 250,
      damping: 22,
      mass: 0.8,
      useNativeDriver: true,
    });
    slideAnimRef.current = slideAnim;
    slideAnim.start(({ finished }) => {
      if (finished && slideAnimRef.current === slideAnim) {
        slideAnimRef.current = null;
      }
    });

    stretchAnim.setValue(0);
    const stretchSeq = Animated.sequence([
      Animated.timing(stretchAnim, {
        toValue: 1,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(stretchAnim, {
        toValue: 0,
        stiffness: 260,
        damping: 16,
        mass: 0.75,
        useNativeDriver: true,
      }),
    ]);
    stretchAnimRef.current = stretchSeq;
    stretchSeq.start(({ finished }) => {
      if (finished && stretchAnimRef.current === stretchSeq) {
        stretchAnimRef.current = null;
      }
    });
  }, [activeSideKey, layoutSig, layoutTick, pillY, stretchAnim, stopSidePillAnims]);

  const handleItemLayout = useCallback(
    (key, e) => {
      const layout = e.nativeEvent ? e.nativeEvent.layout : null;
      if (!layout) return;
      const { y, height } = layout;
      if (!Number.isFinite(y) || !Number.isFinite(height) || height <= 0) return;
      const curSig = layoutSigRef.current;
      const prev = itemRectsRef.current[key];
      if (
        !prev ||
        prev.sig !== curSig ||
        Math.abs(prev.y - y) > 0.5 ||
        Math.abs(prev.height - height) > 0.5
      ) {
        itemRectsRef.current[key] = { y, height, sig: curSig };
        if (key === pageKeyRef.current) {
          if (!pillMeasuredRef.current || prevLayoutSigRef.current !== curSig) {
            stopSidePillAnims();
            pillY.setValue(y);
            stretchAnim.setValue(0);
          }
          setLayoutTick((t) => t + 1);
        }
      }
    },
    [stopSidePillAnims, pillY, stretchAnim]
  );

  const pillScaleY = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
    extrapolate: 'clamp',
  });
  const pillScaleX = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.94],
    extrapolate: 'clamp',
  });
  const sheenOpacity = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.76, 1],
    extrapolate: 'clamp',
  });

  const glassOn = Boolean(C.isLiquidGlass);
  const sidePillColors = isLight
    ? ['rgba(255,255,255,0.94)', withAlpha(ACCENT, 0.14), 'rgba(255,255,255,0.68)']
    : ['rgba(255,255,255,0.28)', withAlpha(ACCENT, 0.18), 'rgba(255,255,255,0.16)'];
  const sideTopGlint = isLight
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,1)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.84)', 'rgba(255,255,255,0.32)', 'rgba(255,255,255,0)'];
  const sideBottomGlint = isLight
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.38)', 'rgba(255,255,255,0)'];

  const sidePillSurface = glassOn
    ? {
        backgroundColor: isLight ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.12)',
        borderWidth: 1.5,
        borderTopColor: isLight ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0.72)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.44)',
        borderRightColor: isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.22)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.34)',
      }
    : {
        backgroundColor: C.accentSoft,
        borderColor: C.hairline,
      };

  const sidePillGlow = glassOn
    ? {
        shadowColor: isLight ? ACCENT : '#FFFFFF',
        shadowOpacity: isLight ? 0.16 : 0.22,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      }
    : null;

  const renderRow = (item) => {
    const active = activeSideKey === item.key;
    const activeColor = glassOn ? (isLight ? ACCENT : C.title) : ACCENT;
    const fallbackStyle = active && (!pillReady || pillH <= 0) ? sidePillSurface : null;

    return (
      <View
        key={item.key}
        onLayout={(e) => handleItemLayout(item.key, e)}
        style={[
          railLabels ? cs.sideRowWrap : cs.sideRowCompactWrap,
          tightH && { marginBottom: railLabels ? 1.5 : 2 },
        ]}
      >
        <Pressable
          onPress={() => (item.deckPageId && onSelectDeckPage ? onSelectDeckPage(item.deckPageId) : onSelect(item.key))}
          style={[
            railLabels ? cs.sideRow : cs.sideRowCompact,
            tightH && (railLabels ? cs.sideRowTight : cs.sideRowCompactTight),
            fallbackStyle,
          ]}
        >
          <ChromeTabIcon
            iconSet={item.iconSet}
            name={active && item.iconOn ? item.iconOn : item.icon}
            size={tightH ? (railLabels ? 17 : 18) : railLabels ? 19 : 20}
            color={active ? activeColor : C.sub}
          />
          {railLabels ? (
            <Text
              style={[
                cs.sideRowText,
                tightH && { fontSize: 13 },
                {
                  color: active ? activeColor : C.text,
                  fontWeight: active ? '600' : '500',
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
          ) : (
            <Text
              style={[
                cs.sideRowCompactLabel,
                tightH && { fontSize: 9, marginTop: 1 },
                {
                  color: active ? activeColor : C.sub,
                  fontWeight: active ? '600' : '500',
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
          )}
        </Pressable>
      </View>
    );
  };

  const sidebarContent = (
    <>
      <View
        style={[
          cs.sideHead,
          !railLabels && cs.sideHeadCompact,
          tightH && { paddingTop: 7, paddingBottom: 4 },
        ]}
      >
        <View style={[cs.sideStatusWrap, railLabels && cs.sideStatusRow]}>
          <View style={[cs.sideDotHalo, { backgroundColor: dotGlow }]}>
            <View
              style={[
                cs.statusDot,
                {
                  backgroundColor: dotColor,
                  shadowColor: dotColor,
                },
              ]}
            />
          </View>
          {railLabels ? (
            <Text style={[cs.sideBrand, { color: C.title }]} numberOfLines={1}>
              SirinduzDeck
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={onToggleLabels}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Kenar çubuğunu daralt veya genişlet"
          style={[
            cs.sideToggleBtn,
            !railLabels && { marginTop: tightH ? 5 : 8 },
            { backgroundColor: C.subtle, borderColor: C.hairline },
          ]}
        >
          <Ionicons name={railLabels ? 'chevron-back' : 'chevron-forward'} size={14} color={C.sub} />
        </Pressable>
      </View>

      <ScrollView
        ref={sideScrollRef}
        onLayout={(e) => {
          sideViewHRef.current = e.nativeEvent.layout.height;
          setLayoutTick((t) => t + 1);
        }}
        onScroll={(e) => {
          sideOffsetRef.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        style={cs.sideScrollView}
        showsVerticalScrollIndicator={false}
        bounces
        overScrollMode="never"
        contentContainerStyle={[cs.sideScroll, tightH && { paddingBottom: 8 }]}
      >
        <View style={cs.sideTrack}>
          {pillReady && pillH > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                cs.sideActivePillOuter,
                sidePillGlow,
                {
                  height: pillH,
                  transform: [
                    { translateY: pillY },
                    { scaleX: pillScaleX },
                    { scaleY: pillScaleY },
                  ],
                },
              ]}
            >
              <View style={[cs.sideActivePillInner, sidePillSurface]}>
                {glassOn ? (
                  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: sheenOpacity }]}>
                    <LinearGradient
                      pointerEvents="none"
                      colors={sidePillColors}
                      locations={[0, 0.48, 1]}
                      start={{ x: 0.12, y: 0 }}
                      end={{ x: 0.88, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <LinearGradient
                      pointerEvents="none"
                      colors={sideTopGlint}
                      locations={isLight ? [0, 0.5, 1] : [0, 0.35, 0.68, 1]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={cs.sidePillTopGlint}
                    />
                    <LinearGradient
                      pointerEvents="none"
                      colors={sideBottomGlint}
                      locations={[0, 0.5, 1]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={cs.sidePillBottomGlint}
                    />
                  </Animated.View>
                ) : null}
              </View>
            </Animated.View>
          ) : null}

          {railLabels ? (
            <Text style={[cs.sideSection, { color: C.artist }, tightH && { marginBottom: 2 }]}>GENEL</Text>
          ) : null}
          {core.map(renderRow)}

          {deckItems.length > 0 ? (
            <>
              {railLabels ? (
                <Text
                  style={[
                    cs.sideSection,
                    { color: C.artist, marginTop: tightH ? 5 : 8 },
                    tightH && { marginBottom: 2 },
                  ]}
                >
                  DECK
                </Text>
              ) : (
                <View style={[cs.sideDivider, { backgroundColor: C.hairline }, tightH && { marginVertical: 3 }]} />
              )}
              {deckItems.map(renderRow)}
            </>
          ) : null}

          {custom.length > 0 ? (
            <>
              {railLabels ? (
                <Text
                  style={[
                    cs.sideSection,
                    { color: C.artist, marginTop: tightH ? 5 : 8 },
                    tightH && { marginBottom: 2 },
                  ]}
                >
                  ÖZEL SEKMELER
                </Text>
              ) : (
                <View style={[cs.sideDivider, { backgroundColor: C.hairline }, tightH && { marginVertical: 3 }]} />
              )}
              {custom.map(renderRow)}
            </>
          ) : null}
        </View>
      </ScrollView>
    </>
  );

  if (!glassOn) {
    return (
      <View
        style={[
          cs.sidebar,
          cs.sidebarMatte,
          tightH && cs.sidebarTight,
          isLight ? cs.lightDockShadow : cs.darkDockShadow,
          {
            width: sideW,
            backgroundColor: C.rail,
            borderColor: C.hairline,
          },
        ]}
      >
        {sidebarContent}
      </View>
    );
  }

  return (
    <LiquidGlass
      radius={28}
      isDark={!isLight}
      intensity={isLight ? 78 : 72}
      tintColor={isLight ? 'rgba(255,255,255,0.52)' : 'rgba(12,18,30,0.40)'}
      style={[
        cs.sidebar,
        tightH && cs.sidebarTight,
        isLight ? cs.lightGlassDockShadow : cs.darkGlassDockShadow,
        { width: sideW },
      ]}
      contentStyle={cs.sidebarInner}
    >
      {sidebarContent}
    </LiquidGlass>
  );
});

export const ClassicCategoryStrip = React.memo(function ClassicCategoryStrip({
  categories, activeKey, onSelect, onNewTab,
}) {
  const { C, ACCENT, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const items = useMemo(
    () => [
      { key: 'controls_hub', title: 'Tümü', icon: 'apps-outline' },
      ...categories,
      { key: '__new', title: 'Yeni', icon: 'add' },
    ],
    [categories]
  );

  const inactiveGlassBorder = glassOn ? getLiquidGlassBorder(!isLight) : null;

  const activeGlassBorder = glassOn
    ? {
        borderWidth: 1.5,
        borderTopColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.88)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.58)',
        borderRightColor: withAlpha(ACCENT, 0.85),
        borderBottomColor: isLight ? withAlpha(ACCENT, 0.72) : 'rgba(255,255,255,0.42)',
      }
    : null;

  const keyExtractor = useCallback((item) => item.key, []);
  const renderItem = useCallback(
    ({ item }) => {
      const active = item.key === activeKey;
      const isNew = item.key === '__new';
      return (
        <Pressable
          onPress={() => (isNew ? onNewTab() : onSelect(item.key))}
          accessibilityRole="button"
          accessibilityLabel={isNew ? 'Yeni sekme' : item.title}
          style={[
            isNew ? cs.catPillNew : cs.catPill,
            glassOn && cs.glassOverflow,
            active && [
              isLight ? cs.activeChipGlowLight : cs.activeChipGlowDark,
              { shadowColor: ACCENT },
            ],
            {
              backgroundColor: active
                ? ACCENT
                : glassOn
                  ? (isLight ? 'rgba(255,255,255,0.54)' : 'rgba(22,27,36,0.62)')
                  : C.card,
              borderColor: active ? ACCENT : C.hairline,
            },
            glassOn ? (active ? activeGlassBorder : inactiveGlassBorder) : null,
          ]}
        >
          {glassOn && active ? (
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
                style={{ position: 'absolute', top: 0, left: 10, right: 10, height: 1.5 }}
              />
            </>
          ) : glassOn ? (
            <GlassCardSheen radius={999} isDark={!isLight} />
          ) : null}
          {isNew ? (
            <Ionicons name="add" size={18} color={ACCENT} />
          ) : (
            <Text
              style={[
                cs.catPillText,
                {
                  color: active ? C.onAccent : C.sub,
                  fontWeight: active ? '700' : '600',
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
          )}
        </Pressable>
      );
    },
    [activeKey, ACCENT, C, glassOn, isLight, activeGlassBorder, inactiveGlassBorder, onNewTab, onSelect]
  );

  return (
    <View style={[cs.catStripWrap, { backgroundColor: glassOn ? 'transparent' : C.bg }]}>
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
  const { C, ACCENT, isLight } = useTheme();
  const r = useResponsive();
  const builtIn = useMemo(() => categories.filter((c) => !c.custom), [categories]);
  const custom = useMemo(() => categories.filter((c) => c.custom), [categories]);
  const cols = r.width >= 350 ? 3 : 2;
  const gap = 12;
  const pad = r.isCompact ? 14 : 16;
  const cardW = Math.floor((Math.max(r.width, 280) - pad * 2 - gap * (cols - 1)) / cols);

  const glassOn = Boolean(C.isLiquidGlass);
  const hubGlassBorder = glassOn ? getLiquidGlassBorder(!isLight) : null;

  const renderCard = (cat) => (
    <Pressable
      key={cat.key}
      onPress={() => onSelect(cat.key)}
      style={({ pressed }) => [
        cs.hubCard,
        isLight ? cs.lightCardShadow : glassOn ? cs.darkGlassCardShadow : null,
        {
          width: cardW,
          backgroundColor: glassOn ? (isLight ? 'rgba(255,255,255,0.58)' : 'rgba(18,22,30,0.68)') : C.card,
          borderColor: C.hairline,
          opacity: pressed ? 0.78 : 1,
        },
        hubGlassBorder,
      ]}
    >
      {glassOn ? <GlassCardSheen radius={20} isDark={!isLight} /> : null}
      <View style={cs.hubCardTop}>
        <Ionicons name={cat.icon} size={24} color={cat.custom ? ACCENT : C.title} />
      </View>
      <View style={cs.hubCardBody}>
        <Text
          style={[
            cs.hubCardTitle,
            { color: C.title, fontSize: r.fs(13.5, 12.5, 15) },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}
        >
          {cat.title}
        </Text>
        <Text
          style={[
            cs.hubCardSub,
            { color: C.artist, fontSize: r.fs(11, 10, 12) },
          ]}
          numberOfLines={1}
        >
          {cat.key === 'time' ? 'Sayaç' : `${(cat.items || []).length} komut`}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: pad, paddingBottom: r.isPortrait ? 104 : 28 }}
    >
      <Pressable
        onPress={onSearch}
        style={[
          cs.hubSearch,
          glassOn && cs.glassOverflow,
          glassOn ? (isLight ? cs.lightPillShadow : cs.darkPillShadow) : null,
          {
            backgroundColor: glassOn ? (isLight ? 'rgba(255,255,255,0.56)' : 'rgba(20,25,34,0.66)') : C.card,
            borderColor: C.hairline,
          },
          hubGlassBorder,
        ]}
      >
        {glassOn ? <GlassCardSheen radius={999} isDark={!isLight} /> : null}
        <Ionicons name="search-outline" size={18} color={C.sub} />
        <Text style={[cs.hubSearchText, { color: C.dim, fontSize: r.fs(14.5, 13.5, 15.5) }]} numberOfLines={1}>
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
          style={[
            cs.hubEmptyRow,
            glassOn && cs.glassOverflow,
            isLight ? cs.lightCardShadow : glassOn ? cs.darkGlassCardShadow : null,
            {
              backgroundColor: glassOn ? (isLight ? 'rgba(255,255,255,0.58)' : 'rgba(18,22,30,0.68)') : C.card,
              borderColor: C.hairline,
            },
            hubGlassBorder,
          ]}
        >
          {glassOn ? <GlassCardSheen radius={20} isDark={!isLight} /> : null}
          <View style={[cs.hubIconBox, { backgroundColor: C.accentSoft }]}>
            <Ionicons name="add-outline" size={21} color={ACCENT} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[cs.hubEmptyTitle, { color: C.title }]}>Özel sekme oluştur</Text>
            <Text style={[cs.hubCardSub, { color: C.artist }]}>Sık kullandığınız kısayolları tek yerde toplayın</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={C.dim} />
        </Pressable>
      )}

      <Text style={[cs.hubSecTitle, { color: C.artist, marginTop: 20, marginBottom: 10 }]}>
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
    backgroundColor: 'transparent',
  },
  headerHome: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    backgroundColor: 'transparent',
  },
  headerMedia: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  homeDotHalo: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOpacity: 0.85,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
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
  listPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  listPillGlass: {
    height: 34,
    borderRadius: 999,
  },
  listPillSpacer: {
    height: 34,
  },
  listPillGlassInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listPillPress: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 34,
    paddingHorizontal: 14,
  },
  listPillText: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  backBtnGlass: {
    width: 34,
    height: 34,
    borderRadius: 999,
    marginRight: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPillGlass: {
    height: 34,
    borderRadius: 999,
  },
  statusPillGlassInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  searchIconGlass: {
    width: 36,
    height: 36,
    borderRadius: 999,
    marginLeft: 8,
  },
  glassCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassFillCenter: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotHalo: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  sideDotHalo: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOpacity: 0.85,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bottomBar: {
    marginHorizontal: 12,
    marginBottom: 10,
    height: 64,
    borderRadius: 999,
  },
  bottomBarMatte: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 5,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bottomBarGlass: {
    marginHorizontal: 12,
    marginBottom: 10,
    height: 66,
    borderRadius: 999,
  },
  bottomBarGlassBezel: {
    flex: 1,
    borderRadius: 999,
    padding: 1.25,
  },
  bottomBarGlassSurface: {
    flex: 1,
  },
  bottomBarGlassInner: {
    borderWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  pillRadius: {
    borderRadius: 999,
  },
  bottomTrack: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  bottomActivePillOuter: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
    zIndex: 0,
  },
  bottomActivePillInner: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bottomActivePillBezel: {
    flex: 1,
    borderRadius: 999,
    padding: 1.5,
  },
  bottomActivePillGlassBody: {
    flex: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  bottomTab: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    zIndex: 1,
  },
  bottomLabel: {
    marginTop: 2,
  },
  sidebar: {
    margin: 8,
    borderRadius: 26,
    alignSelf: 'stretch',
  },
  sidebarTight: {
    marginVertical: 5,
  },
  sidebarMatte: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  sidebarInner: {
    flex: 1,
    overflow: 'hidden',
  },
  sideScrollView: {
    flex: 1,
  },
  sideTrack: {
    position: 'relative',
  },
  sideActivePillOuter: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 0,
    borderRadius: 16,
    zIndex: 0,
  },
  sideActivePillInner: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sidePillTopGlint: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1.5,
  },
  sidePillBottomGlint: {
    position: 'absolute',
    bottom: 0,
    left: 12,
    right: 12,
    height: 1,
  },
  sideRowWrap: {
    marginHorizontal: 6,
    marginBottom: 2,
    zIndex: 1,
  },
  sideRowCompactWrap: {
    marginHorizontal: 6,
    marginBottom: 3,
    zIndex: 1,
  },
  sideHead: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideHeadCompact: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 6,
  },
  sideStatusWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideStatusRow: {
    flexDirection: 'row',
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  sideBrand: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginLeft: 8,
    flex: 1,
  },
  sideToggleBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideScroll: {
    paddingTop: 2,
    paddingBottom: 10,
  },
  sideSection: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 16,
    marginBottom: 4,
  },
  sideDivider: {
    height: 1,
    marginVertical: 5,
    marginHorizontal: 16,
  },
  sideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sideRowTight: {
    minHeight: 32,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  sideRowCompact: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sideRowCompactTight: {
    paddingVertical: 4,
    paddingHorizontal: 3,
  },
  sideRowText: {
    fontSize: 13.5,
    marginLeft: 10,
    flex: 1,
  },
  sideRowCompactLabel: {
    fontSize: 9.5,
    marginTop: 2,
    textAlign: 'center',
  },
  catStripWrap: {
    paddingBottom: 4,
  },
  catStripContent: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  catPill: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  catPillNew: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 4,
  },
  activeChipGlowDark: {
    shadowOpacity: 0.62,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  activeChipGlowLight: {
    shadowOpacity: 0.36,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  catPillText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  hubSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 18,
  },
  hubSearchText: {
    marginLeft: 10,
    flex: 1,
  },
  hubSecRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  hubSecTitle: {
    fontSize: 11,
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
    justifyContent: 'flex-start',
  },
  hubCard: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    minHeight: 110,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hubCardTop: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hubCardBody: {
    width: '100%',
    marginTop: 14,
  },
  hubEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  hubEmptyTitle: {
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  glassOverflow: {
    overflow: 'hidden',
  },
  darkGlassCardShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.34,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  lightCardShadow: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  lightPillShadow: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  darkPillShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  lightDockShadow: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.09,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  darkDockShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.38,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  lightGlassDockShadow: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  darkGlassDockShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.56,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  hubIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  hubCardTitle: {
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  hubCardSub: {
    marginTop: 2,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
