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

export function getLiquidGlassBorder(isDark = true, accentTint) {
  if (isDark) {
    return {
      borderWidth: 1.25,
      borderTopColor: 'rgba(255,255,255,0.44)',
      borderLeftColor: 'rgba(255,255,255,0.28)',
      borderBottomColor: accentTint || 'rgba(255,255,255,0.22)',
      borderRightColor: accentTint || 'rgba(255,255,255,0.16)',
    };
  }
  return {
    borderWidth: 1.25,
    borderTopColor: 'rgba(255,255,255,0.98)',
    borderLeftColor: 'rgba(255,255,255,0.86)',
    borderBottomColor: accentTint || 'rgba(15,23,42,0.16)',
    borderRightColor: accentTint || 'rgba(15,23,42,0.11)',
  };
}

export const GlassCardSheen = React.memo(function GlassCardSheen({ radius = 20, isDark = true, style }) {
  const topLeftColors = isDark
    ? ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.32)', 'rgba(255,255,255,0)'];

  const bottomRightColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.12)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0.42)'];

  const topGlintColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.52)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)'];

  const bottomGlintColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.26)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0.62)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0)'];

  const glintInset = Math.min(36, Math.max(16, Math.round(radius * 0.9)));

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, style]}>
      <LinearGradient
        pointerEvents="none"
        colors={topLeftColors}
        locations={[0, 0.28, 0.62]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.72, y: 0.72 }}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={bottomRightColors}
        locations={[0.45, 0.76, 1]}
        start={{ x: 0.28, y: 0.28 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={topGlintColors}
        locations={[0, 0.22, 0.5, 0.78, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[ls.topGlint, { left: glintInset, right: glintInset }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={bottomGlintColors}
        locations={[0, 0.24, 0.5, 0.76, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[ls.bottomGlint, { left: glintInset, right: glintInset }]}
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
    ? ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.12)']
    : ['rgba(255,255,255,0.84)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.36)'];

  const nativeRimColors = isDark
    ? ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.09)']
    : ['rgba(255,255,255,0.56)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.26)'];

  const topGlintColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.52)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)'];

  const bottomGlintColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.26)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0.62)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0)'];

  const borderColors = getLiquidGlassBorder(isDark);
  const glintInset = Math.min(36, Math.max(16, Math.round(radius * 0.9)));

  if (nativeGlass) {
    const adaptiveTint = tintColor || (isDark ? 'rgba(14,20,32,0.20)' : 'rgba(255,255,255,0.24)');
    return (
      <View style={[{ borderRadius: radius }, style]}>
        <NativeGlassView
          glassEffectStyle={glassEffectStyle}
          isInteractive={isInteractive}
          tintColor={adaptiveTint}
          colorScheme={isDark ? 'dark' : 'light'}
          style={[ls.inner, borderColors, { borderRadius: radius }, contentStyle]}
        >
          {rim ? (
            <>
              <LinearGradient
                pointerEvents="none"
                colors={nativeRimColors}
                locations={[0, 0.48, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
              />
              <LinearGradient
                pointerEvents="none"
                colors={topGlintColors}
                locations={[0, 0.22, 0.5, 0.78, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={[ls.topGlint, { left: glintInset, right: glintInset }]}
              />
              <LinearGradient
                pointerEvents="none"
                colors={bottomGlintColors}
                locations={[0, 0.24, 0.5, 0.76, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={[ls.bottomGlint, { left: glintInset, right: glintInset }]}
              />
            </>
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

  const fallbackFill = tintColor || (isDark ? 'rgba(14,20,32,0.44)' : 'rgba(255,255,255,0.58)');

  return (
    <View style={[{ borderRadius: radius }, style]}>
      <View style={[ls.inner, borderColors, { borderRadius: radius }, contentStyle]}>
        <BlurView
          intensity={typeof intensity === 'number' ? intensity : isDark ? 68 : 76}
          tint={blurTint}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fallbackFill, borderRadius: radius }]}
        />
        {rim ? (
          <>
            <LinearGradient
              pointerEvents="none"
              colors={rimColors}
              locations={[0, 0.28, 0.68, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
            />
            <LinearGradient
              pointerEvents="none"
              colors={topGlintColors}
              locations={[0, 0.22, 0.5, 0.78, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[ls.topGlint, { left: glintInset, right: glintInset }]}
            />
            <LinearGradient
              pointerEvents="none"
              colors={bottomGlintColors}
              locations={[0, 0.24, 0.5, 0.76, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[ls.bottomGlint, { left: glintInset, right: glintInset }]}
            />
          </>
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
  topGlint: {
    position: 'absolute',
    top: 0,
    height: 1.5,
  },
  bottomGlint: {
    position: 'absolute',
    bottom: 0,
    height: 1,
  },
});
