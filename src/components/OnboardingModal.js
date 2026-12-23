import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { useResponsive } from '../utils/responsive';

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
    body: 'Bilgisayardaki sunucuyu başlatın, aynı ağa bağlanın ve ayarlar üzerinden PC IP adresini girerek saniyeler içinde eşleştirin.',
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

const SlideItem = React.memo(function SlideItem({ item, index, total, pageW, palette, r }) {
  const isLand = r.isLandscape;
  const cardMaxW = isLand ? Math.min(pageW - 48, 720) : Math.min(pageW - 36, 440);
  const iconBoxSize = isLand ? (r.isShortLandscape ? 78 : 96) : r.isCompact ? 88 : 104;
  const iconSize = Math.round(iconBoxSize * 0.46);
  const titleSize = r.fs(isLand ? 22 : 24, 19, 28);
  const bodySize = r.fs(isLand ? 14.5 : 15.5, 13.5, 17);

  return (
    <View style={[styles.slideWrap, { width: pageW, paddingHorizontal: isLand ? 24 : 18 }]}>
      <View
        style={[
          styles.card,
          {
            width: cardMaxW,
            backgroundColor: palette.card,
            borderColor: palette.line,
            flexDirection: isLand ? 'row' : 'column',
            alignItems: 'center',
            paddingHorizontal: isLand ? 24 : 22,
            paddingVertical: isLand ? (r.isShortLandscape ? 18 : 24) : 28,
          },
        ]}
      >
        <View
          style={[
            styles.iconWell,
            {
              width: iconBoxSize,
              height: iconBoxSize,
              borderRadius: 14,
              backgroundColor: palette.accentSoft,
              borderColor: palette.accentLine,
              marginBottom: isLand ? 0 : 22,
              marginRight: isLand ? 24 : 0,
            },
          ]}
        >
          <Ionicons name={item.icon} size={iconSize} color={palette.accent} />
        </View>

        <View style={{ flex: isLand ? 1 : 0, alignItems: isLand ? 'flex-start' : 'center', width: isLand ? undefined : '100%' }}>
          <View style={[styles.stepPill, { backgroundColor: palette.pillBg, borderColor: palette.line }]}>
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
        </View>
      </View>
    </View>
  );
});

const OnboardingModal = React.memo(function OnboardingModal({ visible, onComplete }) {
  const scheme = useColorScheme();
  const r = useResponsive();
  const listRef = useRef(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  indexRef.current = index;

  const isDark = scheme === 'dark';
  const palette = useMemo(
    () =>
      isDark
        ? {
            bg: '#111317',
            card: '#1c1f26',
            title: '#ffffff',
            sub: '#94a3b8',
            line: 'rgba(255,255,255,0.09)',
            accent: '#0a84ff',
            accentSoft: 'rgba(10,132,255,0.12)',
            accentLine: 'rgba(10,132,255,0.28)',
            pillBg: 'rgba(255,255,255,0.05)',
            dotOff: 'rgba(255,255,255,0.22)',
            onAccent: '#ffffff',
          }
        : {
            bg: '#f2f4f7',
            card: '#ffffff',
            title: '#0f172a',
            sub: '#475569',
            line: 'rgba(15,23,42,0.11)',
            accent: '#2563eb',
            accentSoft: 'rgba(37,99,235,0.09)',
            accentLine: 'rgba(37,99,235,0.24)',
            pillBg: 'rgba(15,23,42,0.04)',
            dotOff: 'rgba(15,23,42,0.20)',
            onAccent: '#ffffff',
          },
    [isDark]
  );

  const pageW = Math.max(1, r.width - r.insets.left - r.insets.right);

  useEffect(() => {
    if (visible) {
      setIndex(0);
      indexRef.current = 0;
      requestAnimationFrame(() => {
        if (listRef.current) {
          listRef.current.scrollToOffset({ offset: 0, animated: false });
        }
      });
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !listRef.current) return;
    requestAnimationFrame(() => {
      if (listRef.current) {
        listRef.current.scrollToOffset({ offset: indexRef.current * pageW, animated: false });
      }
    });
  }, [pageW, visible]);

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
      const x = e.nativeEvent.contentOffset.x;
      const next = Math.max(0, Math.min(SLIDES.length - 1, Math.round(x / pageW)));
      setIndex(next);
      indexRef.current = next;
    },
    [pageW]
  );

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
      <SlideItem item={item} index={idx} total={SLIDES.length} pageW={pageW} palette={palette} r={r} />
    ),
    [pageW, palette, r]
  );

  if (!visible) return null;

  const isLast = index === SLIDES.length - 1;
  const padTop = Math.max(r.insets.top, 12);
  const padBottom = Math.max(r.insets.bottom, 14);
  const padLeft = r.insets.left;
  const padRight = r.insets.right;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={finish}
    >
      <View
        style={[
          styles.root,
          {
            backgroundColor: palette.bg,
            paddingTop: padTop,
            paddingBottom: padBottom,
            paddingLeft: padLeft,
            paddingRight: padRight,
          },
        ]}
      >
        <View style={[styles.header, { paddingHorizontal: r.isLandscape ? 24 : 20, minHeight: r.isShortLandscape ? 42 : 50 }]}>
          <View style={styles.brandRow}>
            <View style={[styles.brandMark, { backgroundColor: palette.accentSoft, borderColor: palette.accentLine }]}>
              <Ionicons name="apps-outline" size={16} color={palette.accent} />
            </View>
            <Text style={[styles.brandText, { color: palette.title, fontSize: r.fs(14.5, 13, 16) }]}>
              Sirinduz Deck
            </Text>
          </View>

          <Pressable
            onPress={finish}
            hitSlop={10}
            style={({ pressed }) => [styles.skipBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.skipText, { color: palette.sub, fontSize: r.fs(14, 13, 15.5) }]}>Atla</Text>
          </Pressable>
        </View>

        <View style={styles.carouselBox}>
          <FlatList
            ref={listRef}
            data={SLIDES}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            getItemLayout={getItemLayout}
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
                  ]}
                />
              );
            })}
          </View>

          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [
              styles.nextBtn,
              {
                backgroundColor: palette.accent,
                opacity: pressed ? 0.85 : 1,
                minWidth: r.isCompact ? 112 : 128,
                height: r.isShortLandscape ? 42 : 46,
              },
            ]}
          >
            <Text style={[styles.nextText, { color: palette.onAccent, fontSize: r.fs(14.5, 13.5, 16) }]}>
              {isLast ? 'Başla' : 'İleri'}
            </Text>
            <Ionicons
              name={isLast ? 'checkmark' : 'arrow-forward'}
              size={17}
              color={palette.onAccent}
              style={{ marginLeft: 6 }}
            />
          </Pressable>
        </View>
      </View>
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
  skipText: {
    fontWeight: '600',
  },
  carouselBox: {
    flex: 1,
    justifyContent: 'center',
  },
  slideWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    borderRadius: 14,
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
  nextText: {
    fontWeight: '700',
  },
});

export default OnboardingModal;
