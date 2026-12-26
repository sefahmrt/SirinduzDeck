import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../themes/theme';

let NativeGlassView = null;
let checkLiquidGlassAvailable = null;

try {
  const mod = require('expo-glass-effect');
  NativeGlassView = mod && mod.GlassView ? mod.GlassView : null;
  checkLiquidGlassAvailable =
    mod && typeof mod.isLiquidGlassAvailable === 'function' ? mod.isLiquidGlassAvailable : null;
} catch {
  NativeGlassView = null;
  checkLiquidGlassAvailable = null;
}

export function canUseNativeLiquidGlass() {
  if (Platform.OS !== 'ios' || !NativeGlassView) return false;
  try {
    return Boolean(checkLiquidGlassAvailable && checkLiquidGlassAvailable());
  } catch {
    return false;
  }
}

export const GlassCardSheen = React.memo(function GlassCardSheen({ radius = 20, isDark = true, style }) {
  const topLeftColors = isDark
    ? ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.82)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)'];

  const bottomRightColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0.09)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.36)'];

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, style]}>
      <LinearGradient
        pointerEvents="none"
        colors={topLeftColors}
        locations={[0, 0.28, 0.62]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.75, y: 0.75 }}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={bottomRightColors}
        locations={[0.48, 0.78, 1]}
        start={{ x: 0.25, y: 0.25 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
    </View>
  );
});

export const LiquidGlass = React.memo(function LiquidGlass({
  children,
  style,
  contentStyle,
  radius = 24,
  isInteractive = false,
  glassEffectStyle = 'regular',
  isDark: isDarkProp,
  rim = true,
  intensity,
  tintColor,
}) {
  const { isLight } = useTheme();
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : !isLight;
  const nativeGlass = canUseNativeLiquidGlass();

  const rimColors = isDark
    ? ['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.08)']
    : ['rgba(255,255,255,0.78)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.3)'];

  const nativeRimColors = isDark
    ? ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.06)']
    : ['rgba(255,255,255,0.48)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.2)'];

  const borderColors = isDark
    ? {
        borderTopColor: 'rgba(255,255,255,0.3)',
        borderLeftColor: 'rgba(255,255,255,0.2)',
        borderRightColor: 'rgba(255,255,255,0.12)',
        borderBottomColor: 'rgba(255,255,255,0.16)',
      }
    : {
        borderTopColor: 'rgba(255,255,255,0.95)',
        borderLeftColor: 'rgba(255,255,255,0.8)',
        borderRightColor: 'rgba(15,23,42,0.09)',
        borderBottomColor: 'rgba(15,23,42,0.14)',
      };

  if (nativeGlass) {
    const adaptiveTint = tintColor || (isDark ? 'rgba(22,26,36,0.22)' : 'rgba(255,255,255,0.28)');
    return (
      <View style={[{ borderRadius: radius }, style]}>
        <NativeGlassView
          glassEffectStyle={glassEffectStyle}
          isInteractive={isInteractive}
          tintColor={adaptiveTint}
          colorScheme={isDark ? 'dark' : 'light'}
          style={[ls.inner, { borderRadius: radius }, contentStyle]}
        >
          {rim ? (
            <LinearGradient
              pointerEvents="none"
              colors={nativeRimColors}
              locations={[0, 0.48, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
            />
          ) : null}
          {children}
        </NativeGlassView>
      </View>
    );
  }

  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';

  const fallbackFill = tintColor || (isDark ? 'rgba(18,22,30,0.56)' : 'rgba(255,255,255,0.68)');

  return (
    <View style={[{ borderRadius: radius }, style]}>
      <View style={[ls.inner, ls.fallbackBorder, borderColors, { borderRadius: radius }, contentStyle]}>
        <BlurView
          intensity={typeof intensity === 'number' ? intensity : isDark ? 55 : 65}
          tint={blurTint}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fallbackFill, borderRadius: radius }]}
        />
        {rim ? (
          <LinearGradient
            pointerEvents="none"
            colors={rimColors}
            locations={[0, 0.28, 0.68, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          />
        ) : null}
        {children}
      </View>
    </View>
  );
});

const ls = StyleSheet.create({
  inner: {
    flex: 1,
    overflow: 'hidden',
  },
  fallbackBorder: {
    borderWidth: 1,
  },
});
