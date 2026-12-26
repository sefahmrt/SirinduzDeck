import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from './Press';
import { LiquidGlass, GlassCardSheen } from './LiquidGlass';
import { useTheme } from '../themes/theme';
import { useResponsive } from '../utils/responsive';

const PRIMARY_KEYS = ['home', 'media', 'prefs'];

const BOTTOM_TABS = [
  { key: 'home', label: 'Ana Ekran', icon: 'home-outline', iconOn: 'home' },
  { key: 'media', label: 'Çalıyor', icon: 'musical-notes-outline', iconOn: 'musical-notes' },
  { key: 'controls', label: 'Kontroller', icon: 'grid-outline', iconOn: 'grid' },
  { key: 'prefs', label: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
];

export const ClassicHeader = React.memo(function ClassicHeader({
  title, connected, showBack, onBack, onSearch, searchActive,
}) {
  const { C, ACCENT, RED, isLight } = useTheme();
  const r = useResponsive();
  const compact = r.isShortLandscape || r.isCompact;
  const glassOn = Boolean(C.isLiquidGlass);
  const dotColor = connected ? C.green : RED;
  const dotGlow = connected ? 'rgba(48,209,88,0.28)' : 'rgba(255,69,58,0.28)';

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
      style={[
        cs.header,
        {
          paddingHorizontal: compact ? 14 : 18,
          paddingTop: r.isShortLandscape ? 6 : 10,
          paddingBottom: r.isShortLandscape ? 6 : 8,
        },
      ]}
    >
      <View style={cs.headerLeft}>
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
        <View style={cs.headerTitles}>
          <Text style={[cs.headerKicker, { color: C.sub }]} numberOfLines={1}>
            SirinduzDeck
          </Text>
          <Text
            style={[
              cs.headerTitle,
              {
                color: C.title,
                fontSize: r.isShortLandscape ? 22 : r.fs(27, 24, 28),
              },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      </View>

      <View style={cs.headerRight}>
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
    const idx = BOTTOM_TABS.findIndex((t) => (t.key === 'controls' ? isControlRoute : activeKey === t.key));
    return idx >= 0 ? idx : 0;
  }, [activeKey, isControlRoute]);

  const [trackW, setTrackW] = useState(0);
  const [jumpDist, setJumpDist] = useState(1);
  const slotW = trackW > 0 ? trackW / BOTTOM_TABS.length : 0;
  const indicatorX = useRef(new Animated.Value(0)).current;
  const stretchAnim = useRef(new Animated.Value(0)).current;
  const slideAnimRef = useRef(null);
  const stretchAnimRef = useRef(null);
  const measuredRef = useRef(false);
  const prevIndexRef = useRef(activeIndex);
  const iconScales = useRef(BOTTOM_TABS.map(() => new Animated.Value(1))).current;

  useEffect(() => {
    return () => {
      if (slideAnimRef.current) slideAnimRef.current.stop();
      if (stretchAnimRef.current) stretchAnimRef.current.stop();
    };
  }, []);

  useEffect(() => {
    if (slotW <= 0) return;
    const targetX = activeIndex * slotW;
    if (!measuredRef.current) {
      measuredRef.current = true;
      prevIndexRef.current = activeIndex;
      indicatorX.setValue(targetX);
      stretchAnim.setValue(0);
      return;
    }
    const prevIdx = prevIndexRef.current;
    if (prevIdx !== activeIndex) {
      prevIndexRef.current = activeIndex;
      const dist = Math.min(3, Math.abs(activeIndex - prevIdx));
      setJumpDist(dist);

      if (slideAnimRef.current) {
        slideAnimRef.current.stop();
      }
      const slideAnim = Animated.spring(indicatorX, {
        toValue: targetX,
        stiffness: 240,
        damping: 20,
        mass: 0.8,
        useNativeDriver: true,
      });
      slideAnimRef.current = slideAnim;
      slideAnim.start();

      if (stretchAnimRef.current) {
        stretchAnimRef.current.stop();
      }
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
      stretchSeq.start();

      const pulse = iconScales[activeIndex];
      if (pulse) {
        pulse.setValue(0.9);
        Animated.spring(pulse, {
          toValue: 1,
          stiffness: 320,
          damping: 18,
          mass: 0.7,
          useNativeDriver: true,
        }).start();
      }
    } else {
      indicatorX.setValue(targetX);
    }
  }, [activeIndex, slotW, indicatorX, stretchAnim, iconScales]);

  const onTrackLayout = useCallback((e) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      setTrackW((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
    }
  }, []);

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
    outputRange: [0.76, 1],
    extrapolate: 'clamp',
  });

  const glassOn = Boolean(C.isLiquidGlass);
  const pillColors = isLight
    ? ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0.06)']
    : ['rgba(255,255,255,0.32)', 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0.02)'];

  const pillSurfaceStyle = glassOn
    ? {
        backgroundColor: isLight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.14)',
        borderTopColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.42)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.84)' : 'rgba(255,255,255,0.26)',
        borderRightColor: isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.14)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.2)',
      }
    : {
        backgroundColor: C.accentSoft,
        borderColor: C.hairline,
      };

  const trackContent = (
    <View style={cs.bottomTrack} onLayout={onTrackLayout}>
      {slotW > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            cs.bottomActivePill,
            pillSurfaceStyle,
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
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: sheenOpacity }]}>
              <LinearGradient
                pointerEvents="none"
                colors={pillColors}
                locations={[0, 0.45, 1]}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.9, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          ) : null}
        </Animated.View>
      ) : null}

      {BOTTOM_TABS.map((t, idx) => {
        const active = idx === activeIndex;
        const activeColor = glassOn ? (isLight ? ACCENT : C.title) : ACCENT;
        return (
          <Pressable
            key={t.key}
            onPress={() => onSelect(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={cs.bottomTab}
          >
            <Animated.View style={{ transform: [{ scale: iconScales[idx] }] }}>
              <Ionicons name={active ? t.iconOn : t.icon} size={r.ic(20)} color={active ? activeColor : C.sub} />
            </Animated.View>
            <Text
              style={[
                cs.bottomLabel,
                {
                  color: active ? activeColor : C.sub,
                  fontSize: r.fs(10.5, 9.5, 11.5),
                  fontWeight: active ? '600' : '500',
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
    <LiquidGlass
      radius={999}
      isInteractive
      isDark={!isLight}
      style={[
        cs.bottomBar,
        isLight ? cs.lightDockShadow : cs.darkDockShadow,
      ]}
      contentStyle={cs.bottomBarInner}
    >
      {trackContent}
    </LiquidGlass>
  );
});

export const ClassicSidebar = React.memo(function ClassicSidebar({
  pageKey, railPages, railLabels, onToggleLabels, onSelect, onNewTab, connected,
}) {
  const { C, ACCENT, RED, isLight } = useTheme();
  const sideW = railLabels ? 202 : 76;
  const isConnected = connected !== false;
  const dotColor = isConnected ? C.green : RED;
  const dotGlow = isConnected ? 'rgba(48,209,88,0.24)' : 'rgba(255,69,58,0.24)';

  const itemRectsRef = useRef({});
  const pillY = useRef(new Animated.Value(0)).current;
  const stretchAnim = useRef(new Animated.Value(0)).current;
  const slideAnimRef = useRef(null);
  const stretchAnimRef = useRef(null);
  const pillMeasuredRef = useRef(false);
  const prevLabelsRef = useRef(railLabels);
  const prevPageKeyRef = useRef(pageKey);
  const pageKeyRef = useRef(pageKey);
  const railLabelsRef = useRef(railLabels);
  pageKeyRef.current = pageKey;
  railLabelsRef.current = railLabels;

  const [pillH, setPillH] = useState(0);
  const [pillReady, setPillReady] = useState(false);
  const [layoutTick, setLayoutTick] = useState(0);

  const { core, controls, custom } = useMemo(() => {
    const coreKeys = ['home', 'media', 'search', 'prefs'];
    const map = {};
    railPages.forEach((p) => {
      map[p.key] = p;
    });
    const coreList = [
      { key: 'home', title: 'Ana Ekran', icon: 'home-outline', iconOn: 'home' },
      ...(map.media ? [{ ...map.media, iconOn: 'musical-notes' }] : []),
      ...(map.search ? [{ ...map.search, iconOn: 'search' }] : []),
      { key: 'prefs', title: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
    ];
    const ctrlList = railPages.filter((p) => !p.custom && !coreKeys.includes(p.key));
    const customList = railPages.filter((p) => p.custom);
    return { core: coreList, controls: ctrlList, custom: customList };
  }, [railPages]);

  useEffect(() => {
    return () => {
      if (slideAnimRef.current) slideAnimRef.current.stop();
      if (stretchAnimRef.current) stretchAnimRef.current.stop();
    };
  }, []);

  useEffect(() => {
    const labelsChanged = prevLabelsRef.current !== railLabels;
    const rect = itemRectsRef.current[pageKey];

    if (!rect || rect.height <= 0 || rect.labels !== railLabels) {
      if (labelsChanged) {
        prevLabelsRef.current = railLabels;
        pillMeasuredRef.current = false;
      }
      setPillReady(false);
      return;
    }

    if (labelsChanged) {
      prevLabelsRef.current = railLabels;
      pillMeasuredRef.current = false;
    }

    setPillH((prev) => (Math.abs(prev - rect.height) > 0.5 ? rect.height : prev));
    setPillReady(true);

    const pageChanged = prevPageKeyRef.current !== pageKey;
    prevPageKeyRef.current = pageKey;

    if (!pillMeasuredRef.current) {
      pillMeasuredRef.current = true;
      if (slideAnimRef.current) slideAnimRef.current.stop();
      if (stretchAnimRef.current) stretchAnimRef.current.stop();
      pillY.setValue(rect.y);
      stretchAnim.setValue(0);
      return;
    }

    if (slideAnimRef.current) {
      slideAnimRef.current.stop();
    }
    const slideAnim = Animated.spring(pillY, {
      toValue: rect.y,
      stiffness: 250,
      damping: 22,
      mass: 0.8,
      useNativeDriver: true,
    });
    slideAnimRef.current = slideAnim;
    slideAnim.start();

    if (pageChanged) {
      if (stretchAnimRef.current) {
        stretchAnimRef.current.stop();
      }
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
      stretchSeq.start();
    }
  }, [pageKey, railLabels, layoutTick, pillY, stretchAnim]);

  const handleItemLayout = useCallback((key, e) => {
    const { y, height } = e.nativeEvent.layout;
    const curLabels = railLabelsRef.current;
    const prev = itemRectsRef.current[key];
    if (
      !prev ||
      prev.labels !== curLabels ||
      Math.abs(prev.y - y) > 0.5 ||
      Math.abs(prev.height - height) > 0.5
    ) {
      itemRectsRef.current[key] = { y, height, labels: curLabels };
      if (key === pageKeyRef.current) {
        setLayoutTick((t) => t + 1);
      }
    }
  }, []);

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
    ? ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0.06)']
    : ['rgba(255,255,255,0.32)', 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0.02)'];

  const sidePillSurface = glassOn
    ? {
        backgroundColor: isLight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.14)',
        borderTopColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.42)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.84)' : 'rgba(255,255,255,0.26)',
        borderRightColor: isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.14)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.2)',
      }
    : {
        backgroundColor: C.accentSoft,
        borderColor: C.hairline,
      };

  const renderRow = (item) => {
    const active = pageKey === item.key;
    const activeColor = glassOn ? (isLight ? ACCENT : C.title) : ACCENT;
    const fallbackStyle = active && (!pillReady || pillH <= 0) ? sidePillSurface : null;

    return (
      <View
        key={item.key}
        onLayout={(e) => handleItemLayout(item.key, e)}
        style={railLabels ? cs.sideRowWrap : cs.sideRowCompactWrap}
      >
        <Pressable
          onPress={() => onSelect(item.key)}
          style={[railLabels ? cs.sideRow : cs.sideRowCompact, fallbackStyle]}
        >
          <Ionicons
            name={active && item.iconOn ? item.iconOn : item.icon}
            size={railLabels ? 19 : 20}
            color={active ? activeColor : C.sub}
          />
          {railLabels ? (
            <Text
              style={[
                cs.sideRowText,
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
            !railLabels && { marginTop: 8 },
            { backgroundColor: C.subtle, borderColor: C.hairline },
          ]}
        >
          <Ionicons name={railLabels ? 'chevron-back' : 'chevron-forward'} size={14} color={C.sub} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={cs.sideScroll}>
        <View style={cs.sideTrack}>
          {pillReady && pillH > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                cs.sideActivePill,
                sidePillSurface,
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
              {glassOn ? (
                <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: sheenOpacity }]}>
                  <LinearGradient
                    pointerEvents="none"
                    colors={sidePillColors}
                    locations={[0, 0.45, 1]}
                    start={{ x: 0.1, y: 0 }}
                    end={{ x: 0.9, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              ) : null}
            </Animated.View>
          ) : null}

          {railLabels ? <Text style={[cs.sideSection, { color: C.artist }]}>GENEL</Text> : null}
          {core.map(renderRow)}

          {controls.length > 0 ? (
            <>
              {railLabels ? (
                <Text style={[cs.sideSection, { color: C.artist, marginTop: 12 }]}>KONTROLLER</Text>
              ) : (
                <View style={[cs.sideDivider, { backgroundColor: C.hairline }]} />
              )}
              {controls.map(renderRow)}
            </>
          ) : null}

          {railLabels ? (
            <Text style={[cs.sideSection, { color: C.artist, marginTop: 12 }]}>ÖZEL SEKMELER</Text>
          ) : (
            <View style={[cs.sideDivider, { backgroundColor: C.hairline }]} />
          )}
          {custom.map(renderRow)}
          <View style={railLabels ? cs.sideRowWrap : cs.sideRowCompactWrap}>
            <Pressable
              onPress={onNewTab}
              style={railLabels ? cs.sideRow : cs.sideRowCompact}
            >
              <Ionicons name="add-circle-outline" size={20} color={ACCENT} />
              {railLabels ? (
                <Text style={[cs.sideRowText, { color: ACCENT, fontWeight: '600' }]} numberOfLines={1}>
                  Yeni Sekme
                </Text>
              ) : (
                <Text style={[cs.sideRowCompactLabel, { color: ACCENT, fontWeight: '600' }]} numberOfLines={1}>
                  Yeni
                </Text>
              )}
            </Pressable>
          </View>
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
      style={[
        cs.sidebar,
        isLight ? cs.lightDockShadow : cs.darkDockShadow,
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

  const inactiveGlassBorder = glassOn
    ? {
        borderTopColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.34)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.22)',
        borderRightColor: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.12)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.15)' : 'rgba(255,255,255,0.18)',
      }
    : null;

  const activeGlassBorder = glassOn
    ? {
        borderTopColor: isLight ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.55)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.35)',
        borderRightColor: ACCENT,
        borderBottomColor: ACCENT,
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
              backgroundColor: active ? ACCENT : C.card,
              borderColor: active ? ACCENT : C.hairline,
            },
            glassOn ? (active ? activeGlassBorder : inactiveGlassBorder) : null,
          ]}
        >
          {glassOn ? <GlassCardSheen radius={999} isDark={!isLight} /> : null}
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
  const hubGlassBorder = glassOn
    ? {
        borderTopColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.34)',
        borderLeftColor: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.22)',
        borderRightColor: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.12)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.15)' : 'rgba(255,255,255,0.2)',
      }
    : null;

  const renderCard = (cat) => (
    <Pressable
      key={cat.key}
      onPress={() => onSelect(cat.key)}
      style={({ pressed }) => [
        cs.hubCard,
        isLight ? cs.lightCardShadow : glassOn ? cs.darkGlassCardShadow : null,
        {
          width: cardW,
          backgroundColor: C.card,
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
          numberOfLines={2}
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
          { backgroundColor: C.card, borderColor: C.hairline },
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
            { backgroundColor: C.card, borderColor: C.hairline },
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
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    marginRight: 10,
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
  },
  headerKicker: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.1,
    marginBottom: 1,
  },
  headerTitle: {
    fontWeight: '700',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginHorizontal: 14,
    marginBottom: 10,
    height: 64,
    borderRadius: 999,
  },
  bottomBarMatte: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bottomBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  bottomTrack: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  bottomActivePill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    zIndex: 0,
  },
  bottomTab: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    zIndex: 1,
  },
  bottomLabel: {
    marginTop: 2,
  },
  sidebar: {
    margin: 10,
    borderRadius: 28,
    alignSelf: 'stretch',
  },
  sidebarMatte: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  sidebarInner: {
    flex: 1,
  },
  sideTrack: {
    position: 'relative',
  },
  sideActivePill: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 0,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    zIndex: 0,
  },
  sideRowWrap: {
    marginHorizontal: 6,
    marginBottom: 4,
    zIndex: 1,
  },
  sideRowCompactWrap: {
    marginHorizontal: 6,
    marginBottom: 6,
    zIndex: 1,
  },
  sideHead: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideHeadCompact: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingTop: 14,
    paddingBottom: 8,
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
    paddingTop: 4,
    paddingBottom: 18,
  },
  sideSection: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 16,
    marginBottom: 6,
  },
  sideDivider: {
    height: 1,
    marginVertical: 8,
    marginHorizontal: 16,
  },
  sideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sideRowCompact: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sideRowText: {
    fontSize: 13.5,
    marginLeft: 10,
    flex: 1,
  },
  sideRowCompactLabel: {
    fontSize: 9.5,
    marginTop: 4,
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
    shadowOpacity: 0.42,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  activeChipGlowLight: {
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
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
