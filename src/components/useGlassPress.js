import React, { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  RadialGradient as SvgRadialGradient,
  Stop,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';

const MIN_HOLD_MS = 70;

function fireHaptic(kind) {
  if (!kind) return;
  try {
    if (kind === 'selection') {
      Haptics.selectionAsync().catch(() => {});
      return;
    }
    const styles = Haptics.ImpactFeedbackStyle || {};
    if (kind === 'medium') {
      Haptics.impactAsync(styles.Medium).catch(() => {});
    } else if (kind === 'soft') {
      Haptics.impactAsync(styles.Soft || styles.Light).catch(() => {});
    } else if (kind === 'light') {
      Haptics.impactAsync(styles.Light).catch(() => {});
    }
  } catch {}
}

export function useGlassPress(options = {}) {
  const {
    enabled = true,
    scaleX = 0.94,
    scaleY = 0.92,
    peakLight = 0.85,
    haptic = null,
    hapticsEnabled = true,
    hapticOnPressOnly = false,
  } = options;

  const sx = useRef(new Animated.Value(1)).current;
  const sy = useRef(new Animated.Value(1)).current;
  const light = useRef(new Animated.Value(0)).current;
  const lightX = useRef(new Animated.Value(0)).current;
  const lightY = useRef(new Animated.Value(0)).current;

  const pressInTimeRef = useRef(0);
  const releaseTimerRef = useRef(null);
  const pressedRef = useRef(false);
  const hapticFiredRef = useRef(false);
  const optsRef = useRef({
    enabled,
    scaleX,
    scaleY,
    peakLight,
    haptic,
    hapticsEnabled,
    hapticOnPressOnly,
  });
  optsRef.current = {
    enabled,
    scaleX,
    scaleY,
    peakLight,
    haptic,
    hapticsEnabled,
    hapticOnPressOnly,
  };

  useEffect(
    () => () => {
      if (releaseTimerRef.current) {
        clearTimeout(releaseTimerRef.current);
        releaseTimerRef.current = null;
      }
    },
    []
  );

  const runRelease = useCallback(() => {
    Animated.parallel([
      Animated.spring(sx, {
        toValue: 1,
        stiffness: 420,
        damping: 17,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.spring(sy, {
        toValue: 1,
        stiffness: 340,
        damping: 15,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.timing(light, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [sx, sy, light]);

  const pressIn = useCallback(
    (evt) => {
      const cfg = optsRef.current;
      if (!cfg.enabled) return;
      if (releaseTimerRef.current) {
        clearTimeout(releaseTimerRef.current);
        releaseTimerRef.current = null;
      }
      pressInTimeRef.current = Date.now();
      pressedRef.current = true;

      const ne = evt && evt.nativeEvent ? evt.nativeEvent : null;
      if (ne && typeof ne.locationX === 'number' && Number.isFinite(ne.locationX)) {
        lightX.setValue(ne.locationX);
      }
      if (ne && typeof ne.locationY === 'number' && Number.isFinite(ne.locationY)) {
        lightY.setValue(ne.locationY);
      }

      if (!cfg.hapticOnPressOnly && cfg.hapticsEnabled && cfg.haptic && !hapticFiredRef.current) {
        hapticFiredRef.current = true;
        fireHaptic(cfg.haptic);
      }

      Animated.parallel([
        Animated.spring(sx, {
          toValue: cfg.scaleX,
          stiffness: 700,
          damping: 40,
          mass: 0.6,
          useNativeDriver: true,
        }),
        Animated.spring(sy, {
          toValue: cfg.scaleY,
          stiffness: 700,
          damping: 40,
          mass: 0.6,
          useNativeDriver: true,
        }),
        Animated.timing(light, {
          toValue: 1,
          duration: 90,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    },
    [sx, sy, light, lightX, lightY]
  );

  const pressOut = useCallback(() => {
    if (!pressedRef.current) return;
    pressedRef.current = false;
    hapticFiredRef.current = false;

    const elapsed = Date.now() - pressInTimeRef.current;
    const delay = Math.max(0, MIN_HOLD_MS - elapsed);
    if (delay > 0) {
      if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
      releaseTimerRef.current = setTimeout(() => {
        releaseTimerRef.current = null;
        runRelease();
      }, delay);
    } else {
      runRelease();
    }
  }, [runRelease]);

  const triggerPressHaptic = useCallback(() => {
    const cfg = optsRef.current;
    if (!cfg.enabled || !cfg.hapticOnPressOnly || !cfg.hapticsEnabled || !cfg.haptic) return;
    fireHaptic(cfg.haptic);
  }, []);

  const animatedStyle = useMemo(
    () => ({
      transform: [{ scaleX: sx }, { scaleY: sy }],
    }),
    [sx, sy]
  );

  const handlers = useMemo(
    () => ({
      onPressIn: pressIn,
      onPressOut: pressOut,
    }),
    [pressIn, pressOut]
  );

  const lightProps = useMemo(
    () => ({
      light,
      lightX,
      lightY,
      peakLight,
    }),
    [light, lightX, lightY, peakLight]
  );

  return {
    sx,
    sy,
    light,
    lightX,
    lightY,
    animatedStyle,
    handlers,
    lightProps,
    pressIn,
    pressOut,
    triggerPressHaptic,
  };
}

export const GlassPressLight = React.memo(function GlassPressLight({
  light,
  lightX,
  lightY,
  peakLight = 0.85,
  radius = 20,
  diameter = 140,
  isDark = true,
  style,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const gradId = `gpl_${uid}`;
  const half = diameter / 2;

  const spotOpacity = useMemo(
    () =>
      light.interpolate({
        inputRange: [0, 1],
        outputRange: [0, Math.max(0, Math.min(1, peakLight))],
        extrapolate: 'clamp',
      }),
    [light, peakLight]
  );

  const rimOpacity = useMemo(
    () =>
      light.interpolate({
        inputRange: [0, 1],
        outputRange: [0, Math.max(0, Math.min(1, peakLight * (isDark ? 0.52 : 0.65)))],
        extrapolate: 'clamp',
      }),
    [light, peakLight, isDark]
  );

  const radialSvg = useMemo(
    () => (
      <Svg pointerEvents="none" width={diameter} height={diameter} viewBox={`0 0 ${diameter} ${diameter}`}>
        <Defs>
          <SvgRadialGradient id={gradId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.45} />
            <Stop offset="48%" stopColor="#FFFFFF" stopOpacity={0.14} />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgRadialGradient>
        </Defs>
        <Circle cx={half} cy={half} r={half} fill={`url(#${gradId})`} />
      </Svg>
    ),
    [diameter, half, gradId]
  );

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius, overflow: 'hidden' },
        style,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            borderWidth: 1.25,
            borderColor: isDark ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.92)',
            opacity: rimOpacity,
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -half,
          top: -half,
          width: diameter,
          height: diameter,
          opacity: spotOpacity,
          transform: [{ translateX: lightX }, { translateY: lightY }],
        }}
      >
        {radialSvg}
      </Animated.View>
    </View>
  );
});
