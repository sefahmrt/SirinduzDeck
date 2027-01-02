import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, Feather, FontAwesome5 } from '@expo/vector-icons';
import { Pressable } from '../components/Press';
import { LiquidGlass, LiquidGlassOverlay, GlassCardSheen, getLiquidGlassBorder } from '../components/LiquidGlass';
import { useGlassPress, GlassPressLight } from '../components/useGlassPress';
import { GlassIconWell, mixGlassIconColor } from '../components/widgets';
import { useTheme, surface, fontOf, GLASS } from '../themes/theme';
import { DECK_GRID_PRESETS, WIDGET_MAP } from '../data/settings';
import {
  useResponsive,
  clamp,
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
} from '../utils/responsive';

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
  return `rgba(59,130,246,${alpha})`;
}

const DeckSlotIcon = React.memo(function DeckSlotIcon({ icon, iconSet, size, color }) {
  const name = icon || 'flash-outline';
  if (iconSet === 'mci') {
    return <MaterialCommunityIcons name={name} size={size} color={color} />;
  }
  if (iconSet === 'feather') {
    return <Feather name={name} size={size} color={color} />;
  }
  if (iconSet === 'fa5') {
    return <FontAwesome5 name={name} size={Math.round(size * 0.88)} color={color} />;
  }
  return <Ionicons name={name} size={size} color={color} />;
});

const SlotVisualContent = React.memo(function SlotVisualContent({
  slot,
  cellSize,
  tileRadius,
  theme,
  pressed,
  editing,
  isHovered,
  onRemove,
  renderWidgetSlot,
}) {
  const { C, ACCENT, RED, shape, classicUi, isLight } = theme;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const showSheen = glassOn;
  const font = fontOf(shape);
  const isWidget = slot.kind === 'widget';
  const widgetMeta = isWidget && slot.widgetType ? WIDGET_MAP[slot.widgetType] : null;
  const slotColor = slot.color || ACCENT;

  const iconWellSize = Math.round(clamp(cellSize * 0.42, 22, 84));
  const iconWellRadius = Math.round(iconWellSize * (classicUi ? 0.3 : shape.icon || 0.3));
  const iconSize = Math.round(clamp(cellSize * 0.23, 12, 46));
  const labelSize = Math.round(clamp(cellSize * 0.122, 9.5, 20) * 2) / 2;
  const padH = Math.max(3, Math.round(cellSize * 0.075));
  const padV = Math.max(3, Math.round(cellSize * 0.065));
  const bodyGap = Math.max(2, Math.round(cellSize * 0.06));
  const repeatDotSize = Math.round(clamp(cellSize * 0.065, 4.5, 10));
  const repeatInset = Math.round(clamp(cellSize * 0.075, 4, 14));
  const kindBadgeSize = Math.round(clamp(cellSize * 0.18, 14, 28));
  const kindBadgeIconSize = Math.round(clamp(kindBadgeSize * 0.56, 8, 16));
  const kindInset = Math.round(clamp(cellSize * 0.065, 4, 12));
  const removeBadgeSize = Math.round(clamp(cellSize * 0.22, 18, 32));
  const removeBadgeIconSize = Math.round(clamp(removeBadgeSize * 0.56, 10, 18));
  const removeInset = Math.round(clamp(cellSize * 0.055, 3, 10));
  const editHintSize = Math.round(clamp(cellSize * 0.18, 14, 26));
  const editHintIconSize = Math.round(clamp(editHintSize * 0.56, 8, 14));
  const displayLabel = isWidget ? slot.label || (widgetMeta ? widgetMeta.title : 'Widget') : slot.label;
  const displayIcon = isWidget ? slot.icon || (widgetMeta ? widgetMeta.icon : 'grid-outline') : slot.icon;
  const showLabel = cellSize >= 44 && Boolean(displayLabel);
  const isPageLink = slot.kind === 'page';

  const renderedWidget =
    isWidget && typeof renderWidgetSlot === 'function'
      ? renderWidgetSlot(slot, { cellSize, editing, isLiquidGlass: glassOn })
      : null;

  const matteBg = classicUi ? C.card : C.key;
  const glassTint = isDark
    ? pressed && editing
      ? withAlpha(slotColor, 0.24)
      : undefined
    : pressed
      ? withAlpha(slotColor, 0.22)
      : 'rgba(255,255,255,0.34)';

  const editOverlays = editing ? (
    <>
      <Pressable
        onPress={onRemove}
        hitSlop={6}
        style={[
          ds.removeBadge,
          {
            top: removeInset,
            right: removeInset,
            width: removeBadgeSize,
            height: removeBadgeSize,
            backgroundColor: glassOn
              ? isDark
                ? 'rgba(239,68,68,0.88)'
                : 'rgba(220,38,38,0.92)'
              : RED,
          },
        ]}
      >
        <Ionicons name="close" size={removeBadgeIconSize} color="#FFFFFF" />
      </Pressable>
      <View
        pointerEvents="none"
        style={[
          ds.editHintBadge,
          {
            bottom: removeInset,
            right: removeInset,
            width: editHintSize,
            height: editHintSize,
            backgroundColor: glassOn
              ? isDark
                ? 'rgba(255,255,255,0.16)'
                : 'rgba(15,23,42,0.10)'
              : C.subtleStrong,
          },
        ]}
      >
        <Ionicons name="create-outline" size={editHintIconSize} color={glassOn && isDark ? '#E2E8F0' : C.sub} />
      </View>
    </>
  ) : null;

  const innerContent =
    isWidget && renderedWidget ? (
      <>
        <View
          pointerEvents={editing ? 'none' : 'box-none'}
          style={[StyleSheet.absoluteFill, { borderRadius: tileRadius, overflow: 'hidden' }]}
        >
          {renderedWidget}
        </View>
        {editOverlays}
      </>
    ) : (
      <>
        {glassOn ? (
          <LinearGradient
            pointerEvents="none"
            colors={[withAlpha(slotColor, isDark ? 0.22 : 0.14), 'rgba(255,255,255,0)']}
            locations={[0, 0.72]}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: tileRadius }]}
          />
        ) : null}

        <View
          style={[
            ds.tileBody,
            {
              paddingHorizontal: padH,
              paddingVertical: padV,
              gap: bodyGap,
            },
          ]}
        >
          <GlassIconWell
            size={iconWellSize}
            radius={iconWellRadius}
            color={slotColor}
            fallbackBg={withAlpha(slotColor, isLight ? 0.13 : 0.17)}
            isLiquidGlass={glassOn}
          >
            <DeckSlotIcon
              icon={displayIcon}
              iconSet={slot.iconSet}
              size={iconSize}
              color={glassOn && isDark ? mixGlassIconColor(slotColor, 0.25) : slotColor}
            />
          </GlassIconWell>

          {showLabel ? (
            <Text
              style={[
                ds.tileLabel,
                font,
                {
                  fontSize: labelSize,
                  lineHeight: Math.round(labelSize * 1.2),
                  color: glassOn ? (isDark ? '#F1F5F9' : '#0F172A') : C.text,
                },
              ]}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {displayLabel}
            </Text>
          ) : null}
        </View>

        {!editing && !isWidget && slot.repeat ? (
          <View
            pointerEvents="none"
            style={[
              ds.repeatDot,
              {
                top: repeatInset,
                right: repeatInset,
                width: repeatDotSize,
                height: repeatDotSize,
                backgroundColor: slotColor,
                ...(glassOn
                  ? {
                      shadowColor: slotColor,
                      shadowOpacity: 0.85,
                      shadowRadius: 5,
                      shadowOffset: { width: 0, height: 0 },
                    }
                  : null),
              },
            ]}
          />
        ) : null}

        {!editing && isPageLink ? (
          <View
            pointerEvents="none"
            style={[
              ds.kindBadge,
              {
                top: kindInset,
                right: kindInset,
                width: kindBadgeSize,
                height: kindBadgeSize,
                backgroundColor: glassOn
                  ? withAlpha(slotColor, isDark ? 0.28 : 0.18)
                  : C.subtleStrong,
              },
            ]}
          >
            <Ionicons name="arrow-forward" size={kindBadgeIconSize} color={glassOn && isDark ? '#F8FAFC' : slotColor} />
          </View>
        ) : null}

        {editOverlays}
      </>
    );

  if (glassOn) {
    return (
      <LiquidGlass
        radius={tileRadius}
        variant="card"
        isDark={isDark}
        isInteractive={!editing && !isWidget}
        tintColor={glassTint}
        rim={showSheen}
        accentColor={isHovered ? ACCENT : undefined}
        active={isHovered}
        style={[
          StyleSheet.absoluteFill,
          isDark && !isHovered && GLASS.card.shadow,
          isHovered && {
            shadowColor: ACCENT,
            shadowOpacity: 0.55,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 0 },
            elevation: 8,
          },
        ]}
      >
        {innerContent}
      </LiquidGlass>
    );
  }

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        surface(theme, tileRadius),
        {
          backgroundColor: pressed && !isWidget ? C.subtleStrong : matteBg,
          borderColor: isHovered ? ACCENT : C.hairline,
          borderWidth: isHovered ? 1.75 : 1,
          overflow: 'hidden',
        },
      ]}
    >
      {innerContent}
    </View>
  );
});

const DeckNormalSlotTile = React.memo(function DeckNormalSlotTile({
  slot,
  cellSize,
  left,
  top,
  tileRadius,
  theme,
  hapticsEnabled = true,
  onExecuteSlot,
  renderWidgetSlot,
}) {
  const isWidget = slot.kind === 'widget';
  const hasBitmapTexture = Boolean(theme.shape && (theme.shape.pixel || theme.shape.skin));
  const glassOn = Boolean(theme.C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !theme.isLight;
  const glassPress = useGlassPress({
    enabled: glassOn && !isWidget,
    scaleX: 0.97,
    scaleY: 0.96,
    peakLight: 0.55,
    haptic: 'soft',
    hapticsEnabled,
    hapticOnPressOnly: true,
  });
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);
  const delayRef = useRef(null);
  const intervalRef = useRef(null);
  const didRepeatRef = useRef(false);

  const clearRepeatTimers = useCallback(() => {
    if (delayRef.current) {
      clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => () => clearRepeatTimers(), [clearRepeatTimers]);

  const handlePressIn = useCallback(
    (evt) => {
      didRepeatRef.current = false;
      if (glassOn) {
        glassPress.pressIn(evt);
      } else {
        setPressed(true);
        Animated.spring(scaleAnim, {
          toValue: 0.95,
          friction: 7,
          tension: 220,
          useNativeDriver: true,
        }).start();
      }

      if (slot.repeat && onExecuteSlot) {
        clearRepeatTimers();
        delayRef.current = setTimeout(() => {
          didRepeatRef.current = true;
          onExecuteSlot(slot);
          intervalRef.current = setInterval(() => {
            onExecuteSlot(slot);
          }, 125);
        }, 360);
      }
    },
    [clearRepeatTimers, glassOn, glassPress, onExecuteSlot, scaleAnim, slot]
  );

  const handlePressOut = useCallback(() => {
    clearRepeatTimers();
    if (glassOn) {
      glassPress.pressOut();
    } else {
      setPressed(false);
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 180,
        useNativeDriver: true,
      }).start();
    }
  }, [clearRepeatTimers, glassOn, glassPress, scaleAnim]);

  const handlePress = useCallback(() => {
    if (didRepeatRef.current) {
      didRepeatRef.current = false;
      return;
    }
    if (glassOn) {
      glassPress.triggerPressHaptic();
    }
    if (onExecuteSlot) onExecuteSlot(slot);
  }, [glassOn, glassPress, onExecuteSlot, slot]);

  if (isWidget) {
    return (
      <View
        onStartShouldSetResponder={() => true}
        style={[
          ds.slotFrame,
          {
            left,
            top,
            width: cellSize,
            height: cellSize,
          },
        ]}
      >
        <SlotVisualContent
          slot={slot}
          cellSize={cellSize}
          tileRadius={tileRadius}
          theme={theme}
          pressed={false}
          editing={false}
          isHovered={false}
          renderWidgetSlot={renderWidgetSlot}
        />
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        ds.slotFrame,
        {
          left,
          top,
          width: cellSize,
          height: cellSize,
        },
        glassOn ? glassPress.animatedStyle : { transform: [{ scale: scaleAnim }] },
      ]}
    >
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        style={StyleSheet.absoluteFill}
      >
        <SlotVisualContent
          slot={slot}
          cellSize={cellSize}
          tileRadius={tileRadius}
          theme={theme}
          pressed={glassOn ? false : pressed}
          editing={false}
          isHovered={false}
        />
        {glassOn ? (
          <GlassPressLight
            {...glassPress.lightProps}
            radius={tileRadius}
            diameter={Math.round(Math.max(100, Math.min(200, cellSize * 1.15)))}
            isDark={isDark}
          />
        ) : null}
      </Pressable>
    </Animated.View>
  );
});

const DeckEditSlotTile = React.memo(function DeckEditSlotTile({
  slotIndex,
  slot,
  cellSize,
  left,
  top,
  tileRadius,
  theme,
  isDragging,
  isHovered,
  onTapEdit,
  onRemoveSlot,
  onDragStart,
  onDragMove,
  onDragEnd,
  renderWidgetSlot,
}) {
  const hasBitmapTexture = Boolean(theme.shape && (theme.shape.pixel || theme.shape.skin));
  const glassOn = Boolean(theme.C.isLiquidGlass && !hasBitmapTexture);
  const dragX = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const liftScale = useRef(new Animated.Value(1)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const stretchY = useRef(new Animated.Value(1)).current;
  const tiltAnim = useRef(new Animated.Value(0)).current;
  const draggingRef = useRef(false);

  const latestRef = useRef({
    slotIndex,
    slot,
    glassOn,
    onDragStart,
    onDragMove,
    onDragEnd,
  });
  latestRef.current = { slotIndex, slot, glassOn, onDragStart, onDragMove, onDragEnd };

  const snapTransform = useCallback(() => {
    dragX.setValue(0);
    dragY.setValue(0);
    liftScale.setValue(1);
    stretchX.setValue(1);
    stretchY.setValue(1);
    tiltAnim.setValue(0);
  }, [dragX, dragY, liftScale, stretchX, stretchY, tiltAnim]);

  const resetTransform = useCallback(() => {
    const isGlass = latestRef.current.glassOn;
    const springCfg = isGlass
      ? { friction: 6, tension: 150, useNativeDriver: true }
      : { friction: 10, tension: 260, useNativeDriver: true };
    Animated.parallel([
      Animated.spring(dragX, { toValue: 0, ...springCfg }),
      Animated.spring(dragY, { toValue: 0, ...springCfg }),
      Animated.spring(liftScale, { toValue: 1, ...springCfg }),
      Animated.spring(stretchX, { toValue: 1, ...springCfg }),
      Animated.spring(stretchY, { toValue: 1, ...springCfg }),
      Animated.spring(tiltAnim, { toValue: 0, ...springCfg }),
    ]).start();
  }, [dragX, dragY, liftScale, stretchX, stretchY, tiltAnim]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 7 || Math.abs(gs.dy) > 7,
        onPanResponderGrant: () => {
          const cur = latestRef.current;
          draggingRef.current = true;
          cur.onDragStart(cur.slotIndex);
          if (cur.glassOn) {
            Animated.spring(liftScale, {
              toValue: 1.07,
              friction: 5,
              tension: 145,
              useNativeDriver: true,
            }).start();
          } else {
            Animated.timing(liftScale, {
              toValue: 1.04,
              duration: 110,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderMove: (_, gs) => {
          const cur = latestRef.current;
          dragX.setValue(gs.dx);
          dragY.setValue(gs.dy);
          if (cur.glassOn) {
            const avx = Math.abs(gs.vx);
            const avy = Math.abs(gs.vy);
            const sx = 1 + clamp((avx - avy) * 0.045, -0.055, 0.065);
            const sy = 1 + clamp((avy - avx) * 0.045, -0.055, 0.065);
            const tilt = clamp(gs.vx * 3.2, -5.5, 5.5);
            stretchX.setValue(sx);
            stretchY.setValue(sy);
            tiltAnim.setValue(tilt);
          }
          cur.onDragMove(cur.slotIndex, gs.dx, gs.dy);
        },
        onPanResponderRelease: (_, gs) => {
          const cur = latestRef.current;
          let committed = false;
          if (draggingRef.current) {
            draggingRef.current = false;
            committed = Boolean(cur.onDragEnd(cur.slotIndex, gs.dx, gs.dy));
          }
          if (committed) {
            snapTransform();
          } else {
            resetTransform();
          }
        },
        onPanResponderTerminate: () => {
          const cur = latestRef.current;
          if (draggingRef.current) {
            draggingRef.current = false;
            cur.onDragEnd(cur.slotIndex, 0, 0, true);
          }
          resetTransform();
        },
      }),
    [dragX, dragY, liftScale, resetTransform, snapTransform, stretchX, stretchY, tiltAnim]
  );

  const rotateStr = useMemo(
    () =>
      tiltAnim.interpolate({
        inputRange: [-6, 6],
        outputRange: ['-6deg', '6deg'],
      }),
    [tiltAnim]
  );

  const handleTap = useCallback(() => {
    if (draggingRef.current) return;
    onTapEdit(slotIndex, slot);
  }, [onTapEdit, slot, slotIndex]);

  const handleRemove = useCallback(() => {
    onRemoveSlot(slotIndex);
  }, [onRemoveSlot, slotIndex]);

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        ds.slotFrame,
        {
          left,
          top,
          width: cellSize,
          height: cellSize,
          zIndex: isDragging ? 60 : 2,
          elevation: isDragging ? 18 : 1,
          transform: [
            { translateX: dragX },
            { translateY: dragY },
            { scale: liftScale },
            ...(glassOn ? [{ scaleX: stretchX }, { scaleY: stretchY }, { rotate: rotateStr }] : []),
          ],
        },
      ]}
    >
      <Pressable onPress={handleTap} style={StyleSheet.absoluteFill}>
        <SlotVisualContent
          slot={slot}
          cellSize={cellSize}
          tileRadius={tileRadius}
          theme={theme}
          pressed={isDragging}
          editing
          isHovered={isHovered}
          onRemove={handleRemove}
          renderWidgetSlot={renderWidgetSlot}
        />
      </Pressable>
    </Animated.View>
  );
});

const DeckEmptySlot = React.memo(function DeckEmptySlot({
  slotIndex,
  cellSize,
  left,
  top,
  tileRadius,
  theme,
  hapticsEnabled = true,
  editing,
  isHovered,
  onPressEmpty,
}) {
  const { C, ACCENT, shape, isLight } = theme;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;

  const handlePress = useCallback(() => {
    if (onPressEmpty) onPressEmpty(slotIndex);
  }, [onPressEmpty, slotIndex]);

  if (!editing) {
    return (
      <View
        pointerEvents="none"
        style={[
          ds.slotFrame,
          {
            left,
            top,
            width: cellSize,
            height: cellSize,
            borderRadius: tileRadius,
            backgroundColor: glassOn
              ? isDark
                ? 'rgba(255,255,255,0.025)'
                : 'rgba(15,23,42,0.025)'
              : 'transparent',
            borderWidth: 1,
            borderColor: glassOn
              ? isDark
                ? 'rgba(255,255,255,0.07)'
                : 'rgba(15,23,42,0.07)'
              : C.hairline,
            opacity: glassOn ? 0.85 : 0.42,
          },
        ]}
      />
    );
  }

  const plusSize = Math.round(clamp(cellSize * 0.34, 20, 52));

  return (
    <Pressable
      onPress={handlePress}
      style={[
        ds.slotFrame,
        ds.emptyEditSlot,
        {
          left,
          top,
          width: cellSize,
          height: cellSize,
          borderRadius: tileRadius,
          backgroundColor: isHovered
            ? C.accentSoft
            : glassOn
              ? isDark
                ? 'rgba(255,255,255,0.05)'
                : 'rgba(255,255,255,0.34)'
              : C.subtle,
          borderWidth: isHovered ? 1.75 : 1.25,
          borderStyle: isHovered ? 'solid' : 'dashed',
          borderColor: isHovered
            ? ACCENT
            : glassOn
              ? isDark
                ? 'rgba(255,255,255,0.22)'
                : 'rgba(15,23,42,0.18)'
              : C.line,
        },
      ]}
    >
      <View
        style={[
          ds.emptyPlusWrap,
          {
            width: plusSize,
            height: plusSize,
            backgroundColor: isHovered
              ? withAlpha(ACCENT, 0.22)
              : glassOn
                ? isDark
                  ? 'rgba(255,255,255,0.09)'
                  : 'rgba(15,23,42,0.06)'
                : C.subtleStrong,
          },
        ]}
      >
        <Ionicons name="add" size={Math.round(plusSize * 0.58)} color={isHovered ? ACCENT : C.sub} />
      </View>
    </Pressable>
  );
});

const DeckPageSettingsModal = React.memo(function DeckPageSettingsModal({
  visible,
  mode,
  page,
  canDelete,
  onClose,
  onSave,
  onDelete,
}) {
  const theme = useTheme();
  const r = useResponsive();
  const { C, ACCENT, RED, shape, classicUi, isLight } = theme;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const showSheen = glassOn;
  const font = fontOf(shape);

  const [name, setName] = useState('');
  const [presetId, setPresetId] = useState('3x6');

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      setName('');
      setPresetId('3x6');
    } else if (page) {
      setName(page.name || '');
      setPresetId(`${page.cols}x${page.rows}`);
    }
  }, [visible, mode, page]);

  const selectedPreset = useMemo(
    () => DECK_GRID_PRESETS.find((p) => p.id === presetId) || DECK_GRID_PRESETS[1],
    [presetId]
  );

  const trimmedCount = useMemo(() => {
    if (mode !== 'edit' || !page || !page.slots) return 0;
    const nextMax = selectedPreset.cols * selectedPreset.rows;
    return Object.keys(page.slots).filter((k) => Number(k) >= nextMax).length;
  }, [mode, page, selectedPreset]);

  const handleConfirm = useCallback(() => {
    onSave({
      name: name.trim(),
      cols: selectedPreset.cols,
      rows: selectedPreset.rows,
    });
  }, [name, onSave, selectedPreset]);

  if (!visible) return null;

  const padH = Math.max(14, r.edgeInsets.left + 12, r.edgeInsets.right + 12);
  const padV = Math.max(14, r.edgeInsets.top + 8, r.edgeInsets.bottom + 8);
  const maxW = r.isLandscape ? Math.min(r.width - padH * 2, 540) : Math.min(r.width - padH * 2, 460);
  const maxH = r.height - padV * 2;
  const radius = glassOn ? 24 : classicUi ? 20 : Math.min(shape.card, 24);
  const border = glassOn
    ? isDark
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(15,23,42,0.10)'
    : classicUi
      ? C.hairline
      : C.line;
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';
  const titleColor = glassOn ? (isDark ? '#F8FAFC' : '#0F172A') : C.title;
  const subColor = glassOn ? (isDark ? '#CBD5E1' : '#475569') : C.sub;
  const modalTitle = mode === 'create' ? 'Yeni Sayfa Ekle' : 'Sayfa Ayarları';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View
        style={[
          ms.dim,
          {
            paddingHorizontal: padH,
            paddingVertical: padV,
            backgroundColor: glassOn ? 'transparent' : 'rgba(0,0,0,0.56)',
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
                {
                  backgroundColor: isDark ? 'rgba(4,7,14,0.72)' : 'rgba(15,23,42,0.36)',
                },
              ]}
            />
          </>
        ) : null}

        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            ms.sheetShadow,
            { maxWidth: maxW, maxHeight: maxH, borderRadius: radius },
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
              ms.sheet,
              glassOn
                ? [{ borderRadius: radius, backgroundColor: 'transparent' }, getLiquidGlassBorder(isDark)]
                : [
                    surface(theme, radius),
                    {
                      backgroundColor: C.card,
                      borderColor: border,
                      borderWidth: 1,
                    },
                  ],
            ]}
          >
            {glassOn ? (
              <>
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
                {showSheen ? <GlassCardSheen radius={radius} isDark={isDark} /> : null}
              </>
            ) : null}

            <View style={[ms.head, { borderBottomColor: border }]}>
              <View style={ms.headLeft}>
                <Ionicons
                  name={mode === 'create' ? 'add-circle-outline' : 'options-outline'}
                  size={19}
                  color={ACCENT}
                />
                <Text
                  style={[ms.title, font, { color: titleColor, fontSize: r.fs(16, 14.5, 18.5) }]}
                  numberOfLines={1}
                >
                  {modalTitle}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                style={[
                  ms.closeBtn,
                  {
                    backgroundColor: glassOn
                      ? isDark
                        ? 'rgba(255,255,255,0.10)'
                        : 'rgba(15,23,42,0.07)'
                      : C.subtle,
                  },
                ]}
              >
                <Ionicons name="close" size={18} color={titleColor} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={ms.body}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[ms.kicker, font, { color: subColor }]}>SAYFA ADI</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                maxLength={28}
                placeholder="Örn: Yayın, Oyun, Kurgu"
                placeholderTextColor={C.dim}
                style={[
                  ms.input,
                  font,
                  {
                    color: titleColor,
                    backgroundColor: glassOn
                      ? isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(15,23,42,0.05)'
                      : C.key,
                    borderColor: border,
                  },
                ]}
              />

              <Text style={[ms.kicker, font, { color: subColor, marginTop: 16 }]}>IZGARA BOYUTU (DİKEY)</Text>
              <View style={ms.presetRow}>
                {DECK_GRID_PRESETS.map((preset) => {
                  const active = preset.id === selectedPreset.id;
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => setPresetId(preset.id)}
                      style={[
                        ms.presetChip,
                        {
                          backgroundColor: active
                            ? C.accentSoft
                            : glassOn
                              ? isDark
                                ? 'rgba(255,255,255,0.07)'
                                : 'rgba(15,23,42,0.05)'
                              : C.subtle,
                          borderColor: active ? ACCENT : border,
                          borderWidth: active ? 1.5 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          ms.presetLabel,
                          font,
                          { color: active ? ACCENT : titleColor },
                        ]}
                      >
                        {preset.label}
                      </Text>
                      <Text style={[ms.presetSub, font, { color: subColor }]}>
                        {preset.name} · {preset.cols * preset.rows} hücre
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[ms.helper, font, { color: subColor }]}>
                Yatay ekranda sütun ve satır sayısı otomatik yer değiştirir ({selectedPreset.rows}×{selectedPreset.cols}).
              </Text>

              {trimmedCount > 0 ? (
                <View
                  style={[
                    ms.warnBox,
                    {
                      backgroundColor: 'rgba(255,69,58,0.12)',
                      borderColor: 'rgba(255,69,58,0.34)',
                    },
                  ]}
                >
                  <Ionicons name="warning-outline" size={16} color={RED} />
                  <Text style={[ms.warnText, font, { color: RED }]}>
                    Yeni ızgara boyutunun dışında kalan {trimmedCount} öğe kaldırılacak.
                  </Text>
                </View>
              ) : null}

              <View style={ms.actions}>
                {mode === 'edit' && canDelete ? (
                  <Pressable
                    onPress={onDelete}
                    style={[
                      ms.btn,
                      ms.dangerBtn,
                      { backgroundColor: 'rgba(255,69,58,0.14)' },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={16} color={RED} />
                    <Text style={[ms.btnText, font, { color: RED }]}>Sayfayı Sil</Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={handleConfirm}
                  style={[
                    ms.btn,
                    ms.primaryBtn,
                    { backgroundColor: ACCENT },
                  ]}
                >
                  <Ionicons name="checkmark" size={17} color={C.onAccent} />
                  <Text style={[ms.btnText, font, { color: C.onAccent }]}>
                    {mode === 'create' ? 'Oluştur' : 'Kaydet'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
});

function computePageGridMetrics(page, paneW, paneH, padH, isPortrait, isCompact, shape) {
  const visCols = page ? (isPortrait ? page.cols : page.rows) : 3;
  const visRows = page ? (isPortrait ? page.rows : page.cols) : 6;
  const totalSlots = visCols * visRows;
  const w = Math.max(0, paneW - padH * 2);
  const h = Math.max(0, paneH);
  if (w <= 0 || h <= 0) {
    return { visCols, visRows, totalSlots, gap: 8, cellSize: 0, offsetX: padH, offsetY: 0, tileRadius: 14 };
  }
  const gridDensity = Math.min(visCols, visRows);
  const baseGap = gridDensity <= 2 ? 12 : gridDensity === 3 ? 8 : 5;
  const gap = isCompact ? baseGap : baseGap + 1;
  const maxCellW = (w - gap * (visCols - 1)) / visCols;
  const maxCellH = (h - gap * (visRows - 1)) / visRows;
  const cellSize = Math.max(0, Math.floor(Math.min(maxCellW, maxCellH)));
  const gridW = cellSize * visCols + gap * (visCols - 1);
  const gridH = cellSize * visRows + gap * (visRows - 1);
  const offsetX = padH + Math.max(0, Math.floor((w - gridW) / 2));
  const offsetY = Math.max(0, Math.floor((h - gridH) / 2));
  const rawRadius = Math.round(clamp(cellSize * 0.22, 10, 36));
  const tileRadius = shape.pixel ? Math.min(shape.tile || 4, 8) : rawRadius;
  return { visCols, visRows, totalSlots, gap, cellSize, offsetX, offsetY, tileRadius };
}

const DeckPagePane = React.memo(function DeckPagePane({
  page,
  paneWidth,
  paneHeight,
  panePadH,
  isPortrait,
  isCompact,
  theme,
  hapticsEnabled = true,
  editing,
  masked,
  dragIndex,
  hoverIndex,
  onToggleChrome,
  onExecuteSlot,
  onOpenPickerEmpty,
  onOpenPickerFilled,
  onRemoveSlot,
  onDragStart,
  onDragMove,
  onDragEnd,
  renderWidgetSlot,
}) {
  const metrics = useMemo(
    () => computePageGridMetrics(page, paneWidth, paneHeight, panePadH, isPortrait, isCompact, theme.shape),
    [page, paneWidth, paneHeight, panePadH, isPortrait, isCompact, theme.shape]
  );

  const slotIndices = useMemo(
    () => Array.from({ length: metrics.totalSlots }, (_, i) => i),
    [metrics.totalSlots]
  );

  return (
    <View
      pointerEvents={masked ? 'none' : 'auto'}
      style={[ds.pagePane, { width: paneWidth, height: paneHeight, opacity: masked ? 0 : 1 }]}
    >
      {!editing && typeof onToggleChrome === 'function' ? (
        <Pressable style={StyleSheet.absoluteFill} onPress={onToggleChrome} />
      ) : null}

      {metrics.cellSize > 0
        ? slotIndices.map((slotIndex) => {
            const col = slotIndex % metrics.visCols;
            const row = Math.floor(slotIndex / metrics.visCols);
            const left = metrics.offsetX + col * (metrics.cellSize + metrics.gap);
            const top = metrics.offsetY + row * (metrics.cellSize + metrics.gap);
            const slot = page.slots ? page.slots[String(slotIndex)] : null;
            const isDragged = editing && dragIndex === slotIndex;
            const isHovered = editing && dragIndex !== null && hoverIndex === slotIndex && dragIndex !== slotIndex;

            if (!slot) {
              return (
                <DeckEmptySlot
                  key={`empty_${page.id}_${slotIndex}`}
                  slotIndex={slotIndex}
                  cellSize={metrics.cellSize}
                  left={left}
                  top={top}
                  tileRadius={metrics.tileRadius}
                  theme={theme}
                  hapticsEnabled={hapticsEnabled}
                  editing={editing}
                  isHovered={isHovered}
                  onPressEmpty={onOpenPickerEmpty}
                />
              );
            }

            if (editing) {
              return (
                <DeckEditSlotTile
                  key={`edit_${page.id}_${slotIndex}`}
                  slotIndex={slotIndex}
                  slot={slot}
                  cellSize={metrics.cellSize}
                  left={left}
                  top={top}
                  tileRadius={metrics.tileRadius}
                  theme={theme}
                  isDragging={isDragged}
                  isHovered={isHovered}
                  onTapEdit={onOpenPickerFilled}
                  onRemoveSlot={onRemoveSlot}
                  onDragStart={onDragStart}
                  onDragMove={onDragMove}
                  onDragEnd={onDragEnd}
                  renderWidgetSlot={renderWidgetSlot}
                />
              );
            }

            return (
              <DeckNormalSlotTile
                key={`tile_${page.id}_${slotIndex}`}
                slot={slot}
                cellSize={metrics.cellSize}
                left={left}
                top={top}
                tileRadius={metrics.tileRadius}
                theme={theme}
                hapticsEnabled={hapticsEnabled}
                onExecuteSlot={onExecuteSlot}
                renderWidgetSlot={renderWidgetSlot}
              />
            );
          })
        : null}
    </View>
  );
});

const DeckScreen = React.memo(function DeckScreen({
  pages = [],
  activePageId,
  onSelectPage,
  onChangePages,
  onExecuteSlot,
  onOpenSlotPicker,
  portrait,
  editing = false,
  onToggleEditing,
  chromeVisible = true,
  onToggleChrome,
  onModalOpenChange,
  renderWidgetSlot,
  hapticsEnabled = true,
}) {
  const theme = useTheme();
  const r = useResponsive();
  const { C, ACCENT, shape, isLight } = theme;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const font = fontOf(shape);

  const isPortrait = typeof portrait === 'boolean' ? portrait : r.isPortrait;
  const isLandscape = !isPortrait;
  const orientKey = isLandscape ? 'landscape' : 'portrait';
  const isLandscapeRef = useRef(isLandscape);
  isLandscapeRef.current = isLandscape;
  const isTabletRef = useRef(r.isTablet);
  isTabletRef.current = r.isTablet;
  const lastPagerByOrientRef = useRef({ portrait: null, landscape: null });
  const snapOnResizeRef = useRef(false);
  const prevChromeOrientRef = useRef(orientKey);
  const panePadH = r.isCompact ? 4 : 6;
  const safePages = Array.isArray(pages) ? pages : [];
  const activeIdx = useMemo(() => {
    if (safePages.length === 0) return -1;
    const found = safePages.findIndex((p) => p.id === activePageId);
    return found >= 0 ? found : 0;
  }, [safePages, activePageId]);

  const activePage = activeIdx >= 0 ? safePages[activeIdx] : null;
  const activePageIdResolved = activePage ? activePage.id : null;

  const [pagerSize, setPagerSize] = useState({ w: 0, h: 0, orientation: null });
  const hasFreshPager =
    pagerSize.orientation === orientKey &&
    pagerSize.w > 0 &&
    pagerSize.h > 0 &&
    (r.isTablet || !isStaleOrientationLayout(pagerSize.w, pagerSize.h, isLandscape));
  const cachedPager = lastPagerByOrientRef.current[orientKey];
  const fallbackTopChromeH = editing ? 82 : isPortrait ? 44 : 38;
  const fallbackPagerW = Math.max(0, Math.round(r.width - r.edgeInsets.left - r.edgeInsets.right));
  const fallbackPagerH = Math.max(
    0,
    Math.round(r.height - r.edgeInsets.top - r.edgeInsets.bottom - fallbackTopChromeH)
  );
  const pagerWidth = hasFreshPager ? pagerSize.w : cachedPager && cachedPager.w > 0 ? cachedPager.w : fallbackPagerW;
  const pagerHeight = hasFreshPager ? pagerSize.h : cachedPager && cachedPager.h > 0 ? cachedPager.h : fallbackPagerH;
  const gridPortrait = isPortrait;
  const [swiping, setSwiping] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const [hoverIndex, setHoverIndex] = useState(null);
  const [pageModal, setPageModal] = useState(null);

  const scrollRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const chromeAnim = useRef(new Animated.Value(chromeVisible ? 1 : 0)).current;
  const chromeAnimRunRef = useRef(null);
  const hoverIndexRef = useRef(null);
  hoverIndexRef.current = hoverIndex;

  const prevWidthRef = useRef(0);
  const prevCountRef = useRef(safePages.length);
  const prevIdxRef = useRef(activeIdx);
  const userDragRef = useRef(false);
  const glideRef = useRef(false);
  const settleTimerRef = useRef(null);

  const pagerWidthRef = useRef(pagerWidth);
  pagerWidthRef.current = pagerWidth;
  const safePagesRef = useRef(safePages);
  safePagesRef.current = safePages;
  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;
  const onSelectPageRef = useRef(onSelectPage);
  onSelectPageRef.current = onSelectPage;

  const initialOffset = useMemo(
    () => ({ x: Math.max(0, activeIdxRef.current) * pagerWidth, y: 0 }),
    [pagerWidth]
  );

  const scrollToOffset = useCallback((x, animated) => {
    const node = scrollRef.current;
    if (node && typeof node.scrollTo === 'function') {
      node.scrollTo({ x: Math.max(0, x), y: 0, animated });
    }
  }, []);

  const clearSettle = useCallback(() => clearTimeout(settleTimerRef.current), []);

  const settle = useCallback(
    (delay) => {
      clearSettle();
      settleTimerRef.current = setTimeout(() => setSwiping(false), delay);
    },
    [clearSettle]
  );

  useEffect(
    () => () => {
      clearSettle();
      if (chromeAnimRunRef.current) {
        chromeAnimRunRef.current.stop();
        chromeAnimRunRef.current = null;
      }
    },
    [clearSettle]
  );

  useEffect(() => {
    const orientChanged = prevChromeOrientRef.current !== orientKey;
    prevChromeOrientRef.current = orientKey;
    if (chromeAnimRunRef.current) {
      chromeAnimRunRef.current.stop();
      chromeAnimRunRef.current = null;
    }
    if (orientChanged) {
      chromeAnim.setValue(chromeVisible ? 1 : 0);
      return;
    }
    const anim = Animated.timing(chromeAnim, {
      toValue: chromeVisible ? 1 : 0,
      duration: 210,
      easing: chromeVisible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    chromeAnimRunRef.current = anim;
    anim.start(({ finished }) => {
      if (finished && chromeAnimRunRef.current === anim) {
        chromeAnimRunRef.current = null;
      }
    });
  }, [chromeVisible, chromeAnim, orientKey]);

  useEffect(() => {
    if (!editing) {
      setDragIndex(null);
      setHoverIndex(null);
    }
  }, [editing, activePageId]);

  useEffect(() => {
    if (onModalOpenChange) onModalOpenChange(Boolean(pageModal));
    return () => {
      if (onModalOpenChange) onModalOpenChange(false);
    };
  }, [pageModal, onModalOpenChange]);

  useLayoutEffect(() => {
    if (pagerWidth <= 0 || activeIdx < 0) return;
    const targetX = activeIdx * pagerWidth;
    const resized = prevWidthRef.current !== pagerWidth;
    const countChanged = prevCountRef.current !== safePages.length;
    const moved = prevIdxRef.current !== activeIdx;
    prevWidthRef.current = pagerWidth;
    prevCountRef.current = safePages.length;
    prevIdxRef.current = activeIdx;

    if (resized) {
      userDragRef.current = false;
      glideRef.current = false;
      snapOnResizeRef.current = true;
      clearSettle();
      setSwiping(false);
      scrollX.setValue(targetX);
      scrollToOffset(targetX, false);
    } else if (countChanged) {
      glideRef.current = true;
      setSwiping(true);
      settle(600);
    } else if (moved) {
      setSwiping(true);
      scrollToOffset(targetX, true);
      settle(600);
    }
  }, [pagerWidth, activeIdx, safePages.length, scrollX, scrollToOffset, clearSettle, settle]);

  const activeGridMetrics = useMemo(
    () => computePageGridMetrics(activePage, pagerWidth, pagerHeight, panePadH, gridPortrait, r.isCompact, shape),
    [activePage, pagerWidth, pagerHeight, panePadH, gridPortrait, r.isCompact, shape]
  );

  const finishScroll = useCallback(
    (e) => {
      const ev = e.nativeEvent;
      const pw = pagerWidthRef.current;
      const list = safePagesRef.current;
      const dragged = userDragRef.current;
      userDragRef.current = false;
      clearSettle();
      setSwiping(false);
      if (!dragged || pw <= 0 || list.length === 0) return;
      if (Math.abs(ev.layoutMeasurement.width - pw) > 1) return;
      const idx = clamp(Math.round(ev.contentOffset.x / pw), 0, list.length - 1);
      if (idx !== activeIdxRef.current && onSelectPageRef.current) {
        prevIdxRef.current = idx;
        onSelectPageRef.current(list[idx].id);
      }
    },
    [clearSettle]
  );

  const handleScroll = useCallback(
    (e) => {
      const { contentOffset, layoutMeasurement } = e.nativeEvent;
      if (Math.abs(layoutMeasurement.width - pagerWidthRef.current) > 1) return;
      scrollX.setValue(contentOffset.x);
    },
    [scrollX]
  );

  const handleTouchStart = useCallback(() => {
    clearSettle();
    setSwiping(true);
  }, [clearSettle]);

  const handleTouchEnd = useCallback(() => {
    if (!userDragRef.current) settle(250);
  }, [settle]);

  const handleScrollBeginDrag = useCallback(() => {
    clearSettle();
    userDragRef.current = true;
    glideRef.current = false;
    setSwiping(true);
  }, [clearSettle]);

  const handleScrollEndDrag = useCallback(
    (e) => {
      const nativeEvent = e.nativeEvent;
      const vx = nativeEvent.velocity ? nativeEvent.velocity.x : 0;
      clearSettle();
      if (Math.abs(vx) < 0.05) {
        settleTimerRef.current = setTimeout(() => finishScroll({ nativeEvent }), 60);
      }
    },
    [clearSettle, finishScroll]
  );

  const handleContentSizeChange = useCallback(() => {
    if (snapOnResizeRef.current) {
      snapOnResizeRef.current = false;
      scrollToOffset(activeIdxRef.current * pagerWidthRef.current, false);
      return;
    }
    if (!glideRef.current) return;
    glideRef.current = false;
    scrollToOffset(activeIdxRef.current * pagerWidthRef.current, true);
  }, [scrollToOffset]);

  const computeTargetSlot = useCallback(
    (sourceIdx, dx, dy) => {
      const { cellSize, gap, visCols, visRows, totalSlots } = activeGridMetrics;
      if (cellSize <= 0) return sourceIdx;
      const srcCol = sourceIdx % visCols;
      const srcRow = Math.floor(sourceIdx / visCols);
      const step = cellSize + gap;
      const centerX = srcCol * step + cellSize / 2 + dx;
      const centerY = srcRow * step + cellSize / 2 + dy;
      const targetCol = clamp(Math.floor(centerX / step), 0, visCols - 1);
      const targetRow = clamp(Math.floor(centerY / step), 0, visRows - 1);
      return clamp(targetRow * visCols + targetCol, 0, totalSlots - 1);
    },
    [activeGridMetrics]
  );

  const handleDragStart = useCallback((idx) => {
    setDragIndex(idx);
    setHoverIndex(idx);
  }, []);

  const handleDragMove = useCallback(
    (sourceIdx, dx, dy) => {
      const target = computeTargetSlot(sourceIdx, dx, dy);
      if (hoverIndexRef.current !== target) {
        setHoverIndex(target);
      }
    },
    [computeTargetSlot]
  );

  const handleDragEnd = useCallback(
    (sourceIdx, dx, dy, cancelled = false) => {
      const target = cancelled ? sourceIdx : computeTargetSlot(sourceIdx, dx, dy);
      setDragIndex(null);
      setHoverIndex(null);
      if (cancelled || target === sourceIdx || !activePage || !onChangePages) return false;
      const srcKey = String(sourceIdx);
      const dstKey = String(target);
      const prevSlots = activePage.slots || {};
      const srcItem = prevSlots[srcKey];
      if (!srcItem) return false;
      const nextSlots = { ...prevSlots };
      if (nextSlots[dstKey]) {
        const dstItem = nextSlots[dstKey];
        nextSlots[dstKey] = srcItem;
        nextSlots[srcKey] = dstItem;
      } else {
        nextSlots[dstKey] = srcItem;
        delete nextSlots[srcKey];
      }
      const nextPages = safePages.map((p) => (p.id === activePage.id ? { ...p, slots: nextSlots } : p));
      onChangePages(nextPages);
      return true;
    },
    [activePage, computeTargetSlot, onChangePages, safePages]
  );

  const handleRemoveSlot = useCallback(
    (slotIndex) => {
      if (!activePage || !onChangePages) return;
      const key = String(slotIndex);
      if (!activePage.slots || !activePage.slots[key]) return;
      const nextSlots = { ...activePage.slots };
      delete nextSlots[key];
      const nextPages = safePages.map((p) => (p.id === activePage.id ? { ...p, slots: nextSlots } : p));
      onChangePages(nextPages);
    },
    [activePage, onChangePages, safePages]
  );

  const handleOpenPickerEmpty = useCallback(
    (slotIndex) => {
      if (!activePage || !onOpenSlotPicker) return;
      onOpenSlotPicker(activePage.id, slotIndex);
    },
    [activePage, onOpenSlotPicker]
  );

  const handleOpenPickerFilled = useCallback(
    (slotIndex, existingSlot) => {
      if (!activePage || !onOpenSlotPicker) return;
      onOpenSlotPicker(activePage.id, slotIndex, existingSlot);
    },
    [activePage, onOpenSlotPicker]
  );

  const handleSavePageModal = useCallback(
    ({ name, cols, rows }) => {
      if (!onChangePages) {
        setPageModal(null);
        return;
      }
      if (pageModal === 'create') {
        const newId = `deck_${Date.now().toString(36)}`;
        const newPage = {
          id: newId,
          name: name || `Sayfa ${safePages.length + 1}`,
          cols,
          rows,
          slots: {},
        };
        onChangePages([...safePages, newPage]);
        if (onSelectPage) onSelectPage(newId);
      } else if (pageModal === 'edit' && activePage) {
        const maxSlots = cols * rows;
        const prunedSlots = {};
        Object.entries(activePage.slots || {}).forEach(([k, v]) => {
          const n = Number(k);
          if (Number.isInteger(n) && n >= 0 && n < maxSlots) {
            prunedSlots[k] = v;
          }
        });
        const nextPages = safePages.map((p) =>
          p.id === activePage.id
            ? {
                ...p,
                name: name || p.name,
                cols,
                rows,
                slots: prunedSlots,
              }
            : p
        );
        onChangePages(nextPages);
      }
      setPageModal(null);
    },
    [activePage, onChangePages, onSelectPage, pageModal, safePages]
  );

  const handleDeletePage = useCallback(() => {
    if (!activePage || safePages.length <= 1 || !onChangePages) {
      setPageModal(null);
      return;
    }
    const nextPages = safePages.filter((p) => p.id !== activePage.id);
    const nextIdx = Math.max(0, Math.min(activeIdx, nextPages.length - 1));
    onChangePages(nextPages);
    if (onSelectPage && nextPages[nextIdx]) {
      onSelectPage(nextPages[nextIdx].id);
    }
    setPageModal(null);
  }, [activeIdx, activePage, onChangePages, onSelectPage, safePages]);

  const handlePagerLayout = useCallback((e) => {
    const lay = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!lay) return;
    const nw = Math.round(lay.width);
    const nh = Math.round(lay.height);
    if (nw <= 0 || nh <= 0) return;
    if (!isTabletRef.current && isStaleOrientationLayout(nw, nh, isLandscapeRef.current)) return;
    const orient = isLandscapeRef.current ? 'landscape' : 'portrait';
    const next = { w: nw, h: nh };
    const prevCached = lastPagerByOrientRef.current[orient];
    if (shouldUpdateLayoutSize(prevCached, next, 1)) {
      lastPagerByOrientRef.current[orient] = next;
    }
    setPagerSize((prev) =>
      prev.orientation === orient && !shouldUpdateLayoutSize(prev, next, 1)
        ? prev
        : { w: nw, h: nh, orientation: orient }
    );
  }, []);

  const handleDotPress = useCallback(
    (page, idx) => {
      if (idx === activeIdx) return;
      if (onSelectPage) {
        onSelectPage(page.id);
      } else if (pagerWidth > 0) {
        scrollToOffset(idx * pagerWidth, true);
      }
    },
    [activeIdx, onSelectPage, pagerWidth, scrollToOffset]
  );

  const topPillBg = glassOn
    ? isDark
      ? GLASS.control.tintColor
      : 'rgba(255,255,255,0.34)'
    : C.subtle;
  const topPillBorder = glassOn ? { borderWidth: 0, overflow: 'hidden' } : { borderWidth: 1, borderColor: C.hairline };

  const chromeEditScale = useMemo(
    () =>
      chromeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.9, 1],
      }),
    [chromeAnim]
  );

  const renderPageDots = () => {
    const canInterpolate = safePages.length > 1 && Number.isFinite(pagerWidth) && pagerWidth > 0;
    return (
      <View style={ds.dotsRow}>
        {safePages.map((p, idx) => {
          const active = idx === activeIdx;
          const dotStyle = canInterpolate
            ? {
                width: scrollX.interpolate({
                  inputRange: [(idx - 1) * pagerWidth, idx * pagerWidth, (idx + 1) * pagerWidth],
                  outputRange: [6, 18, 6],
                  extrapolate: 'clamp',
                }),
                opacity: scrollX.interpolate({
                  inputRange: [(idx - 1) * pagerWidth, idx * pagerWidth, (idx + 1) * pagerWidth],
                  outputRange: [0.45, 1, 0.45],
                  extrapolate: 'clamp',
                }),
                backgroundColor: scrollX.interpolate({
                  inputRange: [(idx - 1) * pagerWidth, idx * pagerWidth, (idx + 1) * pagerWidth],
                  outputRange: [C.dim, ACCENT, C.dim],
                  extrapolate: 'clamp',
                }),
              }
            : {
                width: active ? 18 : 6,
                opacity: active ? 1 : 0.45,
                backgroundColor: active ? ACCENT : C.dim,
              };

          return (
            <Pressable
              key={p.id}
              onPress={() => handleDotPress(p, idx)}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              style={ds.dotTouch}
            >
              <Animated.View style={[ds.dot, dotStyle]} />
            </Pressable>
          );
        })}
      </View>
    );
  };

  return (
    <View style={ds.root}>
      {editing ? (
        <>
          <View style={[ds.topBarEdit, { paddingHorizontal: panePadH }]}>
            <Pressable
              onPress={() => setPageModal('edit')}
              style={[
                ds.pageTitleBtn,
                {
                  backgroundColor: topPillBg,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                  ...topPillBorder,
                },
              ]}
            >
              {glassOn && !shape.pixel ? <LiquidGlassOverlay radius={999} isDark={isDark} variant="pill" /> : null}
              <Text
                style={[
                  ds.pageName,
                  font,
                  {
                    color: C.title,
                    fontSize: r.fs(15, 13.5, 17),
                  },
                ]}
                numberOfLines={1}
              >
                {activePage ? activePage.name : 'Deck'}
              </Text>
              <Ionicons name="options-outline" size={14} color={ACCENT} style={{ marginLeft: 5 }} />
            </Pressable>

            <View style={ds.topRight}>
              <Pressable
                onPress={() => setPageModal('create')}
                hitSlop={6}
                style={[
                  ds.actionPill,
                  { backgroundColor: topPillBg },
                  topPillBorder,
                ]}
              >
                {glassOn && !shape.pixel ? <LiquidGlassOverlay radius={999} isDark={isDark} variant="pill" /> : null}
                <Ionicons name="add" size={15} color={C.text} />
                <Text style={[ds.actionPillText, font, { color: C.text }]}>Sayfa</Text>
              </Pressable>

              <Pressable
                onPress={onToggleEditing}
                hitSlop={6}
                style={[
                  ds.actionPill,
                  {
                    backgroundColor: ACCENT,
                    borderWidth: 0,
                    overflow: glassOn ? 'hidden' : 'visible',
                  },
                ]}
              >
                {glassOn && !shape.pixel ? (
                  <LiquidGlassOverlay radius={999} isDark={isDark} variant="pill" accentColor={ACCENT} active />
                ) : null}
                <Ionicons name="checkmark" size={14} color={C.onAccent} />
                <Text style={[ds.actionPillText, font, { color: C.onAccent }]}>Bitti</Text>
              </Pressable>
            </View>
          </View>

          {activePage ? (
            <View style={[ds.editMetaRow, { paddingHorizontal: panePadH }]}>
              <Pressable
                onPress={() => setPageModal('edit')}
                style={[ds.metaChip, { backgroundColor: topPillBg }, topPillBorder]}
              >
                {glassOn && !shape.pixel ? <LiquidGlassOverlay radius={999} isDark={isDark} variant="pill" /> : null}
                <Ionicons name="grid-outline" size={13} color={ACCENT} />
                <Text style={[ds.metaChipText, font, { color: C.text }]}>
                  Izgara {activePage.cols}×{activePage.rows}
                </Text>
              </Pressable>

              {safePages.length > 1 ? (
                renderPageDots()
              ) : (
                <Text style={[ds.editHintText, font, { color: C.sub }]} numberOfLines={1}>
                  Sürükleyerek taşı veya yer değiştir
                </Text>
              )}
            </View>
          ) : null}
        </>
      ) : (
        <View style={[ds.topBarMinimal, { paddingHorizontal: panePadH, minHeight: isPortrait ? 44 : 38 }]}>
          {typeof onToggleChrome === 'function' ? (
            <Pressable style={StyleSheet.absoluteFill} onPress={onToggleChrome} />
          ) : null}
          {safePages.length > 0 ? renderPageDots() : null}

          <Animated.View
            pointerEvents={chromeVisible ? 'auto' : 'none'}
            style={[
              ds.floatingEditWrap,
              {
                right: r.isCompact ? 6 : 8,
                opacity: chromeAnim,
                transform: [{ scale: chromeEditScale }],
              },
            ]}
          >
            <Pressable
              onPress={onToggleEditing}
              hitSlop={8}
              style={[
                ds.actionPill,
                { backgroundColor: topPillBg },
                topPillBorder,
              ]}
            >
              {glassOn && !shape.pixel ? <LiquidGlassOverlay radius={999} isDark={isDark} variant="pill" /> : null}
              <Ionicons name="create-outline" size={14} color={C.text} />
              <Text style={[ds.actionPillText, font, { color: C.text }]}>Düzenle</Text>
            </Pressable>
          </Animated.View>
        </View>
      )}

      <View onLayout={handlePagerLayout} style={ds.gridStage}>
        {pagerWidth > 0 && pagerHeight > 0 ? (
          <Animated.ScrollView
            key={`pager_${pagerWidth}`}
            ref={scrollRef}
            contentOffset={initialOffset}
            automaticallyAdjustContentInsets={false}
            contentInsetAdjustmentBehavior="never"
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            bounces
            directionalLockEnabled
            nestedScrollEnabled
            scrollEnabled={!editing}
            scrollEventThrottle={16}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            onScroll={handleScroll}
            onScrollBeginDrag={handleScrollBeginDrag}
            onScrollEndDrag={handleScrollEndDrag}
            onMomentumScrollBegin={clearSettle}
            onMomentumScrollEnd={finishScroll}
            onContentSizeChange={handleContentSizeChange}
            style={ds.pagerScroll}
          >
            {safePages.map((page, pageIdx) => {
              const isCurrent = pageIdx === activeIdx;
              const isMasked = !swiping && !isCurrent;
              return (
                <DeckPagePane
                  key={page.id}
                  page={page}
                  paneWidth={pagerWidth}
                  paneHeight={pagerHeight}
                  panePadH={panePadH}
                  isPortrait={gridPortrait}
                  isCompact={r.isCompact}
                  theme={theme}
                  hapticsEnabled={hapticsEnabled}
                  editing={editing}
                  masked={isMasked}
                  dragIndex={isCurrent ? dragIndex : null}
                  hoverIndex={isCurrent ? hoverIndex : null}
                  onToggleChrome={onToggleChrome}
                  onExecuteSlot={onExecuteSlot}
                  onOpenPickerEmpty={handleOpenPickerEmpty}
                  onOpenPickerFilled={handleOpenPickerFilled}
                  onRemoveSlot={handleRemoveSlot}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                  renderWidgetSlot={renderWidgetSlot}
                />
              );
            })}
          </Animated.ScrollView>
        ) : null}
      </View>

      <DeckPageSettingsModal
        visible={Boolean(pageModal)}
        mode={pageModal === 'create' ? 'create' : 'edit'}
        page={activePage}
        canDelete={safePages.length > 1}
        onClose={() => setPageModal(null)}
        onSave={handleSavePageModal}
        onDelete={handleDeletePage}
      />
    </View>
  );
});

export default DeckScreen;

const ds = StyleSheet.create({
  root: {
    flex: 1,
    paddingTop: 0,
    paddingBottom: 2,
    position: 'relative',
  },
  topBarMinimal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
    paddingBottom: 6,
    minHeight: 40,
    position: 'relative',
  },
  floatingEditWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 20,
    justifyContent: 'center',
  },
  topBarEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
    marginBottom: 6,
    gap: 8,
  },
  pageTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  pageName: {
    fontWeight: '700',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dotTouch: {
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  dot: {
    height: 6,
    borderRadius: 999,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 999,
    gap: 5,
  },
  actionPillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  editMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  editHintText: {
    flex: 1,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '500',
  },
  gridStage: {
    flex: 1,
    position: 'relative',
  },
  pagerScroll: {
    flex: 1,
  },
  pagePane: {
    position: 'relative',
  },
  slotFrame: {
    position: 'absolute',
  },
  tileBody: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  repeatDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 5.5,
    height: 5.5,
    borderRadius: 999,
  },
  kindBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  editHintBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyEditSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPlusWrap: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const ms = StyleSheet.create({
  dim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetShadow: {
    width: '100%',
  },
  sheet: {
    width: '100%',
    overflow: 'hidden',
  },
  head: {
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  input: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    minWidth: 74,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetLabel: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  presetSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  helper: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 10,
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  warnText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  btn: {
    height: 40,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dangerBtn: {
    marginRight: 'auto',
  },
  primaryBtn: {
    minWidth: 116,
  },
  btnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
