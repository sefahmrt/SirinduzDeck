import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme } from '../themes/theme';
import {
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
  shouldUpdateLayoutSpan,
  useResponsive,
} from '../utils/responsive';
import { setServerUrl, setServerToken } from '../utils/serverUrl';
import QrScannerModal from './QrScannerModal';

export const ONBOARDING_STORAGE_KEY = 'sirinduzdeck:onboarding_completed_v1';

export async function getOnboardingCompleted() {
  try {
    const val = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
    return val === '1';
  } catch (e) {
    return false;
  }
}

export async function setOnboardingCompleted() {
  try {
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch (e) {}
}

const SLIDES = [
  {
    key: 'welcome',
    icon: 'grid-outline',
    badge: 'Sirinduz Deck',
    title: 'Hoş Geldiniz',
    body: 'Telefonunuzu bilgisayarınız için hızlı ve pratik bir kontrol paneline dönüştürün.',
  },
  {
    key: 'connect',
    icon: 'wifi-outline',
    badge: 'Hızlı Eşleştirme',
    title: 'Bilgisayara Bağlanma',
    body: 'Bilgisayardaki sunucuyu başlatın ve aynı ağa bağlanın. Studio > Sunucu QR ekranını açıp aşağıdan okutun. Bu kod Expo QR kodundan farklıdır. İsterseniz Ayarlar üzerinden IP ve tokenı elle de girebilirsiniz.',
    action: 'qr',
  },
  {
    key: 'widgets',
    icon: 'speedometer-outline',
    badge: 'Canlı Panel',
    title: 'Ana Ekran ve Widget’lar',
    body: 'Saat, hava durumu ve anlık PC performans bilgilerini görüntüleyin, düzeni dilediğiniz gibi özelleştirin.',
  },
  {
    key: 'media',
    icon: 'musical-notes-outline',
    badge: 'Tek Dokunuş',
    title: 'Medya ve Kısayol Kontrolleri',
    body: 'Ses seviyesini, medya oynatmayı, çalma listelerini ve PC kısayollarını tek dokunuşla yönetin.',
  },
  {
    key: 'themes',
    icon: 'color-palette-outline',
    badge: 'Kişiselleştirme',
    title: 'Arayüz Profilleri ve Temalar',
    body: 'Ayarlar bölümünden Klasik arayüz profili ile renk temaları arasında dilediğiniz zaman geçiş yapın.',
  },
];

const SlideItem = React.memo(function SlideItem({ item, index, total, pageW, palette, r, glassOn, isDark, blurTint, paired, onScan }) {
  const isLand = r.isLandscape;
  const cardMaxW = isLand ? Math.min(pageW - 48, 720) : Math.min(pageW - 36, 440);
  const iconBoxSize = isLand ? (r.isShortLandscape ? 68 : 96) : r.isCompact ? 88 : 104;
  const iconSize = Math.round(iconBoxSize * 0.46);
  const titleSize = r.fs(isLand ? (r.isShortLandscape ? 19.5 : 22) : 24, 18, 28);
  const bodySize = r.fs(isLand ? (r.isShortLandscape ? 13.5 : 14.5) : 15.5, 13, 17);
  const cardRadius = glassOn ? 24 : 20;

  const cardInner = (
    <>
      <View
        style={[
          styles.iconWell,
          {
            width: iconBoxSize,
            height: iconBoxSize,
            borderRadius: glassOn ? 22 : 16,
            backgroundColor: glassOn
              ? isDark
                ? 'rgba(255,255,255,0.09)'
                : 'rgba(255,255,255,0.72)'
              : palette.accentSoft,
            borderColor: glassOn ? undefined : palette.accentLine,
            marginBottom: isLand ? 0 : 22,
            marginRight: isLand ? 24 : 0,
            overflow: 'hidden',
          },
          glassOn && getLiquidGlassBorder(isDark),
        ]}
      >
        {glassOn ? (
          <LinearGradient
            pointerEvents="none"
            colors={
              isDark
                ? ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']
                : ['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
            }
            locations={[0, 0.5, 1]}
            start={{ x: 0.25, y: 0 }}
            end={{ x: 0.75, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Ionicons name={item.icon} size={iconSize} color={palette.accent} />
      </View>

      <View style={{ flex: isLand ? 1 : 0, alignItems: isLand ? 'flex-start' : 'center', width: isLand ? undefined : '100%' }}>
        <View
          style={[
            styles.stepPill,
            {
              backgroundColor: glassOn
                ? isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(255,255,255,0.68)'
                : palette.pillBg,
              borderColor: glassOn ? undefined : palette.line,
              overflow: 'hidden',
            },
            glassOn && getLiquidGlassBorder(isDark),
          ]}
        >
          <Text style={[styles.stepText, { color: palette.sub, fontSize: r.fs(11.5, 10.5, 13) }]}>
            {index + 1} / {total} · {item.badge}
          </Text>
        </View>

        <Text
          style={[
            styles.title,
            {
              color: palette.title,
              fontSize: titleSize,
              lineHeight: Math.round(titleSize * 1.28),
              textAlign: isLand ? 'left' : 'center',
              marginTop: isLand ? 10 : 12,
            },
          ]}
        >
          {item.title}
        </Text>

        <Text
          style={[
            styles.body,
            {
              color: palette.sub,
              fontSize: bodySize,
              lineHeight: Math.round(bodySize * 1.48),
              textAlign: isLand ? 'left' : 'center',
              marginTop: isLand ? 8 : 10,
            },
          ]}
        >
          {item.body}
        </Text>

        {item.action === 'qr' ? (
          <View style={{ marginTop: 14, alignItems: isLand ? 'flex-start' : 'center' }}>
            {paired ? (
              <View
                style={[
                  styles.qrBtn,
                  {
                    backgroundColor: glassOn ? (isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.72)') : palette.accentSoft,
                    borderColor: glassOn ? undefined : palette.accentLine,
                    borderWidth: glassOn ? 0 : 1,
                  },
                  glassOn && getLiquidGlassBorder(isDark),
                ]}
              >
                <Ionicons name="checkmark-circle" size={18} color={palette.accent} style={{ marginRight: 7 }} />
                <Text style={[styles.qrBtnText, { color: palette.title, fontSize: r.fs(14, 13, 15.5) }]}>
                  Bağlantı bilgileri kaydedildi
                </Text>
              </View>
            ) : (
              <Pressable
                onPress={onScan}
                accessibilityRole="button"
                accessibilityLabel="Sunucu QR Okut"
                style={({ pressed }) => [
                  styles.qrBtn,
                  { backgroundColor: palette.accent, opacity: pressed ? 0.86 : 1 },
                  glassOn && getLiquidGlassBorder(isDark, palette.accent),
                ]}
              >
                {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
                <Ionicons name="qr-code-outline" size={18} color={palette.onAccent} style={{ marginRight: 7 }} />
                <Text style={[styles.qrBtnText, { color: palette.onAccent, fontSize: r.fs(14, 13, 15.5) }]}>
                  Sunucu QR Okut
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </View>
    </>
  );

  return (
    <ScrollView
      style={{ width: pageW }}
      contentContainerStyle={[
        styles.slideWrap,
        {
          paddingHorizontal: isLand ? 24 : 18,
          paddingVertical: r.isShortLandscape ? 6 : 12,
        },
      ]}
      showsVerticalScrollIndicator={false}
      bounces={false}
      nestedScrollEnabled
    >
      <View
        style={[
          { width: cardMaxW, borderRadius: cardRadius },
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
            {
              width: '100%',
              borderRadius: cardRadius,
              backgroundColor: glassOn ? 'transparent' : palette.card,
              borderColor: glassOn ? undefined : palette.line,
              flexDirection: isLand ? 'row' : 'column',
              alignItems: 'center',
              paddingHorizontal: isLand ? (r.isShortLandscape ? 18 : 24) : 22,
              paddingVertical: isLand ? (r.isShortLandscape ? 14 : 24) : 28,
              overflow: 'hidden',
            },
            glassOn && getLiquidGlassBorder(isDark),
          ]}
        >
          {glassOn ? (
            <>
              <BlurView
                intensity={isDark ? 80 : 85}
                tint={blurTint}
                style={[StyleSheet.absoluteFill, { borderRadius: cardRadius }]}
                pointerEvents="none"
              />
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: cardRadius,
                    backgroundColor: isDark ? 'rgba(14,18,28,0.86)' : 'rgba(248,250,255,0.90)',
                  },
                ]}
              />
              <GlassCardSheen radius={cardRadius} isDark={isDark} />
            </>
          ) : null}
          {cardInner}
        </View>
      </View>
    </ScrollView>
  );
});

const OnboardingModal = React.memo(function OnboardingModal({ visible, onComplete }) {
  const { C, ACCENT, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const r = useResponsive();
  const listRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [qrOpen, setQrOpen] = useState(false);
  const [paired, setPaired] = useState(false);
  const [viewport, setViewport] = useState(null);
  const [carouselW, setCarouselW] = useState(0);
  const carouselOrientationRef = useRef(r.orientation);
  const suppressMomentumRef = useRef(false);
  const indexRef = useRef(0);
  indexRef.current = index;

  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';

  const palette = useMemo(
    () => ({
      bg: C.bg,
      card: C.card,
      title: glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title,
      sub: glassOn ? (isDark ? 'rgba(203,213,225,0.82)' : 'rgba(51,65,85,0.82)') : C.sub,
      line: glassOn ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)') : C.hairline,
      accent: ACCENT,
      accentSoft: C.accentSoft,
      accentLine: C.hairline,
      pillBg: C.subtle,
      dotOff: glassOn ? (isDark ? 'rgba(255,255,255,0.26)' : 'rgba(15,23,42,0.20)') : C.track || C.hairline,
      onAccent: glassOn ? '#ffffff' : C.onAccent,
    }),
    [C, ACCENT, glassOn, isDark]
  );

  const insets = r.edgeInsets;
  const hasFreshViewport =
    Boolean(viewport) && !isStaleOrientationLayout(viewport.w, viewport.h, r.isLandscape);
  const viewW = hasFreshViewport ? viewport.w : r.width;
  const expectedPageW = Math.max(1, Math.round(viewW - insets.left - insets.right));
  const hasFreshCarouselW =
    carouselW > 0 &&
    carouselOrientationRef.current === r.orientation &&
    Math.abs(carouselW - expectedPageW) <= 48;
  const pageW = hasFreshCarouselW ? carouselW : expectedPageW;

  const handleRootLayout = useCallback(
    (e) => {
      const { width: lw, height: lh } = e.nativeEvent.layout;
      if (isStaleOrientationLayout(lw, lh, r.isLandscape)) return;
      const next = { w: Math.round(lw), h: Math.round(lh) };
      setViewport((prev) => (shouldUpdateLayoutSize(prev, next) ? next : prev));
    },
    [r.isLandscape]
  );

  const handleCarouselLayout = useCallback(
    (e) => {
      const nextW = Math.round(e.nativeEvent.layout.width);
      if (Math.abs(nextW - expectedPageW) > 64) return;
      carouselOrientationRef.current = r.orientation;
      setCarouselW((prev) => (shouldUpdateLayoutSpan(prev, nextW, 1, 100) ? nextW : prev));
    },
    [expectedPageW, r.orientation]
  );

  useEffect(() => {
    if (visible) {
      setIndex(0);
      indexRef.current = 0;
      suppressMomentumRef.current = true;
      const raf = requestAnimationFrame(() => {
        if (listRef.current) {
          listRef.current.scrollToOffset({ offset: 0, animated: false });
        }
        suppressMomentumRef.current = false;
      });
      return () => cancelAnimationFrame(raf);
    }
    return undefined;
  }, [visible]);

  useEffect(() => {
    if (!visible || !listRef.current) return undefined;
    suppressMomentumRef.current = true;
    let raf2 = null;
    const raf1 = requestAnimationFrame(() => {
      if (listRef.current) {
        listRef.current.scrollToOffset({ offset: indexRef.current * pageW, animated: false });
      }
      raf2 = requestAnimationFrame(() => {
        suppressMomentumRef.current = false;
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
      suppressMomentumRef.current = false;
    };
  }, [pageW, r.orientation, visible]);

  const finish = useCallback(() => {
    setOnboardingCompleted();
    if (onComplete) onComplete();
  }, [onComplete]);

  const goTo = useCallback(
    (nextIdx) => {
      const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIdx));
      setIndex(clamped);
      indexRef.current = clamped;
      if (listRef.current) {
        listRef.current.scrollToOffset({ offset: clamped * pageW, animated: true });
      }
    },
    [pageW]
  );

  const handleNext = useCallback(() => {
    if (indexRef.current >= SLIDES.length - 1) {
      finish();
    } else {
      goTo(indexRef.current + 1);
    }
  }, [finish, goTo]);

  const onMomentumEnd = useCallback(
    (e) => {
      if (suppressMomentumRef.current) return;
      const x = e.nativeEvent.contentOffset.x;
      const next = Math.max(0, Math.min(SLIDES.length - 1, Math.round(x / pageW)));
      setIndex(next);
      indexRef.current = next;
    },
    [pageW]
  );

  const openQr = useCallback(() => setQrOpen(true), []);
  const closeQr = useCallback(() => setQrOpen(false), []);

  const handleQrScanned = useCallback(async ({ url, token }) => {
    await setServerUrl(url);
    await setServerToken(token);
    setPaired(true);
    setQrOpen(false);
  }, []);

  const keyExtractor = useCallback((item) => item.key, []);

  const getItemLayout = useCallback(
    (_, idx) => ({
      length: pageW,
      offset: pageW * idx,
      index: idx,
    }),
    [pageW]
  );

  const renderItem = useCallback(
    ({ item, index: idx }) => (
      <SlideItem
        item={item}
        index={idx}
        total={SLIDES.length}
        pageW={pageW}
        palette={palette}
        r={r}
        glassOn={glassOn}
        isDark={isDark}
        blurTint={blurTint}
        paired={paired}
        onScan={openQr}
      />
    ),
    [pageW, palette, r, glassOn, isDark, blurTint, paired, openQr]
  );

  if (!visible) return null;

  const isLast = index === SLIDES.length - 1;
  const padTop = Math.max(insets.top, 12);
  const padBottom = Math.max(insets.bottom, 14);
  const padLeft = insets.left;
  const padRight = insets.right;

  return (
    <Modal
      visible={visible}
      transparent={glassOn}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={finish}
    >
      <View
        onLayout={handleRootLayout}
        style={[
          styles.root,
          {
            backgroundColor: glassOn ? 'transparent' : palette.bg,
            paddingTop: padTop,
            paddingBottom: padBottom,
            paddingLeft: padLeft,
            paddingRight: padRight,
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
                { backgroundColor: isDark ? 'rgba(4,7,14,0.72)' : 'rgba(15,23,42,0.36)' },
              ]}
            />
          </>
        ) : null}

        <View style={[styles.header, { paddingHorizontal: r.isLandscape ? 24 : 20, minHeight: r.isShortLandscape ? 42 : 50 }]}>
          <View style={styles.brandRow}>
            <View
              style={[
                styles.brandMark,
                {
                  backgroundColor: glassOn
                    ? isDark
                      ? 'rgba(255,255,255,0.10)'
                      : 'rgba(255,255,255,0.70)'
                    : palette.accentSoft,
                  borderColor: glassOn ? undefined : palette.accentLine,
                  overflow: 'hidden',
                },
                glassOn && getLiquidGlassBorder(isDark),
              ]}
            >
              <Ionicons name="apps-outline" size={16} color={palette.accent} />
            </View>
            <Text style={[styles.brandText, { color: palette.title, fontSize: r.fs(14.5, 13, 16) }]}>
              Sirinduz Deck
            </Text>
          </View>

          <Pressable
            onPress={finish}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Tanıtımı atla"
            style={({ pressed }) => [
              styles.skipBtn,
              glassOn && [
                styles.skipBtnGlass,
                getLiquidGlassBorder(isDark),
                { backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.68)' },
              ],
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            {glassOn ? <GlassCardSheen radius={999} isDark={isDark} /> : null}
            <Text style={[styles.skipText, { color: palette.title, fontSize: r.fs(13.5, 12.5, 15) }]}>Atla</Text>
          </Pressable>
        </View>

        <View style={styles.carouselBox} onLayout={handleCarouselLayout}>
          <FlatList
            key={r.orientation}
            ref={listRef}
            data={SLIDES}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            getItemLayout={getItemLayout}
            initialScrollIndex={index}
            onMomentumScrollEnd={onMomentumEnd}
            removeClippedSubviews={Platform.OS === 'android'}
            initialNumToRender={2}
            windowSize={3}
          />
        </View>

        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: r.isLandscape ? 28 : 22,
              paddingTop: r.isShortLandscape ? 8 : 14,
              paddingBottom: r.isShortLandscape ? 6 : 10,
            },
          ]}
        >
          <View style={styles.dotsRow}>
            {SLIDES.map((slide, idx) => {
              const active = idx === index;
              return (
                <Pressable
                  key={slide.key}
                  onPress={() => goTo(idx)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`${idx + 1}. adım: ${slide.title}`}
                  style={[
                    styles.dot,
                    {
                      width: active ? 24 : 8,
                      backgroundColor: active ? palette.accent : palette.dotOff,
                    },
                    glassOn &&
                      active && {
                        shadowColor: palette.accent,
                        shadowOpacity: isDark ? 0.75 : 0.45,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 0 },
                        elevation: 4,
                      },
                  ]}
                />
              );
            })}
          </View>

          <Pressable
            onPress={handleNext}
            accessibilityRole="button"
            accessibilityLabel={isLast ? 'Başla' : 'İleri'}
            style={({ pressed }) => [
              glassOn && {
                borderRadius: 999,
                shadowColor: palette.accent,
                shadowOpacity: isDark ? 0.62 : 0.36,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 4 },
                elevation: 8,
              },
              { opacity: pressed ? 0.86 : 1 },
            ]}
          >
            <View
              style={[
                styles.nextBtn,
                {
                  backgroundColor: palette.accent,
                  minWidth: r.isCompact ? 112 : 128,
                  height: r.isShortLandscape ? 40 : 44,
                },
                glassOn && {
                  borderRadius: 999,
                  borderWidth: 1.5,
                  borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
                  borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
                  borderRightColor: palette.accent,
                  borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : palette.accent,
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
                    style={styles.nextTopGlint}
                  />
                </>
              ) : null}
              <Text style={[styles.nextText, { color: palette.onAccent, fontSize: r.fs(14.5, 13.5, 16) }]}>
                {isLast ? 'Başla' : 'İleri'}
              </Text>
              <Ionicons
                name={isLast ? 'checkmark' : 'arrow-forward'}
                size={17}
                color={palette.onAccent}
                style={{ marginLeft: 6 }}
              />
            </View>
          </Pressable>
        </View>
      </View>
      <QrScannerModal visible={qrOpen} onClose={closeQr} onScanned={handleQrScanned} />
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  brandText: {
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  skipBtn: {
    minHeight: 40,
    minWidth: 54,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  skipBtnGlass: {
    minHeight: 36,
    minWidth: 62,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    overflow: 'hidden',
  },
  skipText: {
    fontWeight: '600',
  },
  carouselBox: {
    flex: 1,
    justifyContent: 'center',
  },
  slideWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
  },
  iconWell: {
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  stepText: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  title: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  body: {
    fontWeight: '400',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  nextTopGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1.5,
  },
  nextText: {
    fontWeight: '700',
  },
  qrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 999,
    overflow: 'hidden',
  },
  qrBtnText: {
    fontWeight: '700',
  },
});

export default OnboardingModal;
