import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, {
  Defs,
  Ellipse,
  RadialGradient as SvgRadialGradient,
  Stop,
} from 'react-native-svg';
import { Pressable } from './Press';
import {
  LiquidGlassOverlay,
  LiquidGlassCircleOverlay,
  LiquidGlassDroplet,
} from './LiquidGlass';
import { useGlassPress, GlassPressLight } from './useGlassPress';
import { GLASS, useTheme } from '../themes/theme';
import { fetchJson, getSpotifyVolume, setSpotifyVolume } from '../utils/api';
import { useResponsive } from '../utils/responsive';
import AudioMixerBar from './AudioMixerBar';

const THUMB = 20;

const SliderBloomHalo = React.memo(function SliderBloomHalo({ vertical = false, isLight = false }) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const w = vertical ? 36 : 68;
  const h = vertical ? 68 : 38;
  const outerId = `sbo_${uid}`;
  const coreId = `sbc_${uid}`;

  return (
    <Svg pointerEvents="none" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <Defs>
        <SvgRadialGradient id={outerId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.36 : 0.56} />
          <Stop offset="32%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.18 : 0.28} />
          <Stop offset="66%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.06 : 0.10} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </SvgRadialGradient>
        <SvgRadialGradient id={coreId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.46 : 0.72} />
          <Stop offset="52%" stopColor="#FFFFFF" stopOpacity={isLight ? 0.16 : 0.26} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </SvgRadialGradient>
      </Defs>
      <Ellipse
        cx={w / 2}
        cy={h / 2}
        rx={vertical ? w * 0.48 : w * 0.50}
        ry={vertical ? h * 0.50 : h * 0.48}
        fill={`url(#${outerId})`}
      />
      <Ellipse
        cx={w / 2}
        cy={h / 2}
        rx={vertical ? w * 0.24 : w * 0.36}
        ry={vertical ? h * 0.36 : h * 0.24}
        fill={`url(#${coreId})`}
      />
    </Svg>
  );
});

const pad = (n) => String(n).padStart(2, '0');
export const fmtTime = (s) => {
  if (!s || s < 0 || !isFinite(s)) return '0:00';
  return `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
};

const VOL_PAN_MAP = new WeakMap();

function createVolumePanResponder() {
  const key = {};
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (evt, gs) => {
      const h = VOL_PAN_MAP.get(key);
      if (h) h.onPanResponderGrant(evt, gs);
    },
    onPanResponderMove: (evt, gs) => {
      const h = VOL_PAN_MAP.get(key);
      if (h) h.onPanResponderMove(evt, gs);
    },
    onPanResponderRelease: (evt, gs) => {
      const h = VOL_PAN_MAP.get(key);
      if (h) h.onPanResponderRelease(evt, gs);
    },
    onPanResponderTerminate: (evt, gs) => {
      const h = VOL_PAN_MAP.get(key);
      if (h) h.onPanResponderTerminate(evt, gs);
    },
  });
  return { key, panHandlers: responder.panHandlers };
}

export const VolumeSlider = React.memo(function VolumeSlider({ horizontal = false, serverUrl }) {
  const { C, s, shape, classicUi, isLight, hapticsEnabled } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const hapticsOn = hapticsEnabled !== false;
  const glassOnRef = useRef(glassOn);
  glassOnRef.current = glassOn;
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const boundRef = useRef(null);
  const dropletPress = useGlassPress({
    enabled: glassOn,
    scaleX: 1.28,
    scaleY: 1.22,
    peakLight: 1.0,
    haptic: 'light',
    hapticsEnabled: hapticsOn,
  });
  const dropletPressRef = useRef(dropletPress);
  dropletPressRef.current = dropletPress;
  const [span, setSpan] = useState(180);
  const [p] = useState(() => new Animated.Value(0.5));
  const [pan] = useState(createVolumePanResponder);
  const spanRef = useRef(180);
  const horizRef = useRef(Boolean(horizontal));
  const lastSent = useRef(0);
  const lastV = useRef(-1);
  const dragging = useRef(false);
  const holdUntil = useRef(0);
  const debounceRef = useRef(null);
  const containerRef = useRef(null);
  const gestureRef = useRef({ startPos: 0, didDrag: false });
  const outerTouchRef = useRef({ x: 0, y: 0, moved: false });
  const [mixerVisible, setMixerVisible] = useState(false);
  const [mixerDirection, setMixerDirection] = useState('right');
  const [mixerAnchor, setMixerAnchor] = useState(null);

  useEffect(() => {
    spanRef.current = span;
  }, [span]);

  useEffect(() => {
    horizRef.current = Boolean(horizontal);
  }, [horizontal]);

  const dispatchVol = useCallback((v) => {
    lastSent.current = Date.now();
    holdUntil.current = Date.now() + 1500;
    fetchJson(`/control?action=vol_set&val=${v}`, { timeout: 2000 }).catch(() => {});
  }, []);

  const scheduleVol = useCallback(
    (v) => {
      lastV.current = v;
      const now = Date.now();
      if (now - lastSent.current >= 90) {
        clearTimeout(debounceRef.current);
        dispatchVol(v);
      } else {
        clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
          if (lastV.current >= 0) dispatchVol(lastV.current);
        }, 90);
      }
    },
    [dispatchVol]
  );

  useEffect(() => {
    let alive = true;
    let timer;
    let ctrl = null;
    let failCount = 0;

    const poll = async () => {
      if (!alive) return;
      if (!dragging.current && Date.now() > holdUntil.current) {
        ctrl = new AbortController();
        try {
          const { ok, data } = await fetchJson('/volume', { timeout: 1500, signal: ctrl.signal });
          if (alive && ok && data && typeof data.volume === 'number' && !dragging.current && Date.now() > holdUntil.current) {
            failCount = 0;
            lastV.current = data.volume;
            p.setValue(data.volume / 100);
          } else {
            failCount = Math.min(5, failCount + 1);
          }
        } catch {
          failCount = Math.min(5, failCount + 1);
        } finally {
          ctrl = null;
        }
      }
      if (alive) {
        const delay = failCount >= 2 ? 2500 : 750;
        timer = setTimeout(poll, delay);
      }
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(debounceRef.current);
      if (ctrl) ctrl.abort();
    };
  }, [serverUrl, p]);

  const openMixer = useCallback(() => {
    const dir = horizRef.current ? 'up' : 'right';
    const node = containerRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x, y, width, height) => {
        if (Number.isFinite(x) && Number.isFinite(y) && (width > 0 || height > 0)) {
          setMixerAnchor({ x, y, width, height });
        } else {
          setMixerAnchor(null);
        }
        setMixerDirection(dir);
        setMixerVisible(true);
      });
    } else {
      setMixerAnchor(null);
      setMixerDirection(dir);
      setMixerVisible(true);
    }
  }, []);

  const closeMixer = useCallback(() => {
    setMixerVisible(false);
  }, []);

  const finishDrag = useCallback(() => {
    dragging.current = false;
    boundRef.current = null;
    if (glassOnRef.current) dropletPressRef.current.pressOut();
    holdUntil.current = Date.now() + 1000;
    clearTimeout(debounceRef.current);
    if (lastV.current >= 0) dispatchVol(lastV.current);
  }, [dispatchVol]);

  useEffect(() => {
    VOL_PAN_MAP.set(pan.key, {
      onPanResponderGrant: (evt, _gs) => {
        const ne = evt?.nativeEvent;
        const hz = horizRef.current;
        const rawLoc = hz ? ne?.locationX : ne?.locationY;
        const size = spanRef.current || 180;
        const fallbackLoc =
          lastV.current >= 0
            ? hz
              ? (lastV.current / 100) * size
              : (1 - lastV.current / 100) * size
            : size * 0.5;
        gestureRef.current = {
          startPos: typeof rawLoc === 'number' && Number.isFinite(rawLoc) ? rawLoc : fallbackLoc,
          didDrag: false,
        };
        dragging.current = false;
      },
      onPanResponderMove: (_evt, gs) => {
        const dx = gs?.dx ?? 0;
        const dy = gs?.dy ?? 0;
        if (!gestureRef.current.didDrag) {
          if (Math.hypot(dx, dy) <= 8) return;
          gestureRef.current.didDrag = true;
          dragging.current = true;
          boundRef.current = null;
          if (glassOnRef.current) {
            dropletPressRef.current.pressIn({ nativeEvent: { locationX: 11, locationY: 11 } });
          }
        }
        const size = spanRef.current || 180;
        const hz = horizRef.current;
        const curPos = gestureRef.current.startPos + (hz ? dx : dy);
        const t = Math.max(0, Math.min(1, hz ? curPos / size : 1 - curPos / size));
        p.setValue(t);
        const v = Math.round(t * 100);
        const edge = v <= 0 ? 'min' : v >= 100 ? 'max' : null;
        if (edge && boundRef.current !== edge) {
          boundRef.current = edge;
          if (glassOnRef.current && hapticsOnRef.current) {
            try {
              Haptics.selectionAsync().catch(() => {});
            } catch {}
          }
        } else if (!edge && boundRef.current !== null) {
          boundRef.current = null;
        }
        if (v !== lastV.current) scheduleVol(v);
      },
      onPanResponderRelease: (_evt, _gs) => {
        if (!gestureRef.current.didDrag) {
          dragging.current = false;
          openMixer();
        } else {
          gestureRef.current.didDrag = false;
          finishDrag();
        }
      },
      onPanResponderTerminate: (_evt, _gs) => {
        if (gestureRef.current.didDrag) {
          gestureRef.current.didDrag = false;
          finishDrag();
        } else {
          dragging.current = false;
        }
      },
    });
    return () => {
      VOL_PAN_MAP.delete(pan.key);
    };
  }, [pan.key, p, scheduleVol, openMixer, finishDrag]);

  const handleOuterGrant = useCallback((evt) => {
    const ne = evt?.nativeEvent;
    outerTouchRef.current = {
      x: ne?.pageX ?? 0,
      y: ne?.pageY ?? 0,
      moved: false,
    };
  }, []);

  const handleOuterMove = useCallback((evt) => {
    const ne = evt?.nativeEvent;
    const dx = (ne?.pageX ?? 0) - outerTouchRef.current.x;
    const dy = (ne?.pageY ?? 0) - outerTouchRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      outerTouchRef.current.moved = true;
    }
  }, []);

  const handleOuterRelease = useCallback(() => {
    if (!outerTouchRef.current.moved) {
      openMixer();
    }
  }, [openMixer]);

  const safeSpan = Math.max(1, span);
  const thumbSize = glassOn ? 22 : THUMB;
  const fillX = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [-safeSpan, 0] }), [p, safeSpan]);
  const fillY = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [safeSpan, 0] }), [p, safeSpan]);
  const thumbY = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [Math.max(0, safeSpan - thumbSize), 0] }),
    [p, safeSpan, thumbSize]
  );
  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, safeSpan - thumbSize)] }),
    [p, safeSpan, thumbSize]
  );
  const bloomOpacity = useMemo(
    () => p.interpolate({ inputRange: [0, 0.04, 1], outputRange: [0.22, 1, 1], extrapolate: 'clamp' }),
    [p]
  );

  const blurTint =
    Platform.OS === 'ios'
      ? isLight
        ? 'systemUltraThinMaterialLight'
        : 'systemUltraThinMaterialDark'
      : isLight
        ? 'light'
        : 'dark';

  const capsuleRadius = classicUi ? 20 : Math.min(shape.card, 20);

  const glassCapsuleShadow = glassOn
    ? {
        borderRadius: capsuleRadius,
        ...(isLight
          ? {
              shadowColor: '#0F172A',
              shadowOpacity: 0.10,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }
          : GLASS.control.shadow),
      }
    : null;

  const glassTrackBorder = glassOn
    ? {
        backgroundColor: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.22)',
        borderTopColor: isLight ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.28)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.16)',
      }
    : null;

  const glassFillColors = isLight
    ? ['rgba(255,255,255,0.74)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,1)']
    : ['rgba(255,255,255,0.48)', 'rgba(255,255,255,0.74)', 'rgba(255,255,255,0.94)', 'rgba(255,255,255,1)'];

  const glassFillGlow = glassOn
    ? {
        backgroundColor: 'transparent',
        shadowColor: '#FFFFFF',
        shadowOpacity: isLight ? 0.40 : 0.78,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 0 },
      }
    : null;

  const glassDropletOuter = glassOn
    ? {
        width: thumbSize,
        height: thumbSize,
        borderRadius: thumbSize / 2,
        backgroundColor: 'transparent',
        borderWidth: 0,
        zIndex: 4,
        shadowColor: isLight ? '#0F172A' : '#000000',
        shadowOpacity: isLight ? 0.20 : 0.48,
        shadowRadius: 7,
        shadowOffset: { width: 0, height: 2 },
        elevation: 6,
      }
    : null;

  const volIconColor = glassOn
    ? isLight
      ? 'rgba(15,23,42,0.76)'
      : 'rgba(255,255,255,0.82)'
    : C.sub;

  if (horizontal) {
    const horContent = (
      <>
        {glassOn ? (
          <>
            <BlurView
              intensity={isLight ? 36 : GLASS.control.blur}
              tint={blurTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            {isLight ? (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.22)' }]}
              />
            ) : (
              <LinearGradient
                pointerEvents="none"
                colors={GLASS.control.fillColors}
                locations={GLASS.control.fillLocations}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <LiquidGlassOverlay radius={capsuleRadius} isDark={!isLight} variant="capsule" />
          </>
        ) : null}
        <Ionicons name="volume-low" size={20} color={volIconColor} style={{ marginRight: classicUi ? 12 : 10 }} />
        <View
          style={[s.volTrackTouchHor, glassOn && { overflow: 'visible' }]}
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && w !== spanRef.current) setSpan(w);
          }}
          {...pan.panHandlers}
        >
          <View style={[s.volTrackBgHor, glassTrackBorder]} pointerEvents="none">
            <Animated.View style={[s.volTrackFillHor, glassFillGlow, { width: '100%', overflow: 'hidden', transform: [{ translateX: fillX }] }]}>
              {glassOn ? (
                <>
                  <LinearGradient
                    pointerEvents="none"
                    colors={glassFillColors}
                    locations={isLight ? [0, 0.6, 1] : [0, 0.48, 0.84, 1]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 1,
                      left: 2,
                      right: 2,
                      height: 2,
                      borderRadius: 2,
                      backgroundColor: 'rgba(255,255,255,0.52)',
                    }}
                  />
                </>
              ) : null}
            </Animated.View>
          </View>
          {glassOn ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: -30,
                top: 0,
                width: 68,
                height: 38,
                opacity: bloomOpacity,
                transform: [{ translateX: thumbX }],
              }}
            >
              <SliderBloomHalo isLight={isLight} />
            </Animated.View>
          ) : null}
          {!classicUi || glassOn ? (
            <Animated.View
              style={[
                s.volThumbHor,
                glassDropletOuter,
                glassOn && { top: 8 },
                {
                  transform: glassOn
                    ? [{ translateX: thumbX }, { scaleX: dropletPress.sx }, { scaleY: dropletPress.sy }]
                    : [{ translateX: thumbX }],
                },
              ]}
              pointerEvents="none"
            >
              {glassOn ? (
                <>
                  <LiquidGlassDroplet size={thumbSize} isDark={!isLight} />
                  <GlassPressLight
                    light={dropletPress.light}
                    lightX={dropletPress.lightX}
                    lightY={dropletPress.lightY}
                    peakLight={1.0}
                    radius={thumbSize / 2}
                    diameter={thumbSize * 2}
                    isDark={!isLight}
                  />
                </>
              ) : null}
            </Animated.View>
          ) : null}
        </View>
        <Ionicons name="volume-high" size={classicUi ? 22 : 20} color={volIconColor} style={{ marginLeft: classicUi ? 12 : 10 }} />
        {classicUi ? (
          <Ionicons
            name={mixerVisible ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={volIconColor}
            style={{ marginLeft: 10 }}
          />
        ) : null}
      </>
    );

    return (
      <>
        {glassOn ? (
          <View
            style={[{ alignSelf: 'stretch' }, glassCapsuleShadow]}
            ref={containerRef}
            collapsable={false}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => false}
            onResponderGrant={handleOuterGrant}
            onResponderMove={handleOuterMove}
            onResponderRelease={handleOuterRelease}
          >
            <View
              style={[
                s.volRow,
                {
                  borderRadius: capsuleRadius,
                  backgroundColor: 'transparent',
                  borderWidth: 0,
                  overflow: 'hidden',
                },
              ]}
            >
              {horContent}
            </View>
          </View>
        ) : (
          <View
            style={s.volRow}
            ref={containerRef}
            collapsable={false}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => false}
            onResponderGrant={handleOuterGrant}
            onResponderMove={handleOuterMove}
            onResponderRelease={handleOuterRelease}
          >
            {horContent}
          </View>
        )}
        <AudioMixerBar
          visible={mixerVisible}
          onClose={closeMixer}
          anchorRect={mixerAnchor}
          direction={mixerDirection}
          trackSpan={span}
        />
      </>
    );
  }

  const vertContent = (
    <>
      {glassOn ? (
        <>
          <BlurView
            intensity={isLight ? 36 : GLASS.control.blur}
            tint={blurTint}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          {isLight ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.18)' }]}
            />
          ) : (
            <LinearGradient
              pointerEvents="none"
              colors={GLASS.control.fillColors}
              locations={GLASS.control.fillLocations}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          )}
          <LiquidGlassOverlay radius={capsuleRadius} isDark={!isLight} variant="capsule" />
        </>
      ) : null}
      <Ionicons name="volume-high" size={18} color={volIconColor} style={{ marginBottom: 4 }} />
      <View
        style={[s.volTrackTouchVert, glassOn && { overflow: 'visible' }]}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && h !== spanRef.current) setSpan(h);
        }}
        {...pan.panHandlers}
      >
        <View style={[s.volTrackBgVert, glassTrackBorder]} pointerEvents="none">
          <Animated.View style={[s.volTrackFillVert, glassFillGlow, { height: '100%', overflow: 'hidden', transform: [{ translateY: fillY }] }]}>
            {glassOn ? (
              <>
                <LinearGradient
                  pointerEvents="none"
                  colors={glassFillColors}
                  locations={isLight ? [0, 0.6, 1] : [0, 0.48, 0.84, 1]}
                  start={{ x: 0.5, y: 1 }}
                  end={{ x: 0.5, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 1,
                    top: 2,
                    bottom: 2,
                    width: 2,
                    borderRadius: 2,
                    backgroundColor: 'rgba(255,255,255,0.52)',
                  }}
                />
              </>
            ) : null}
          </Animated.View>
        </View>
        {glassOn ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: -16,
              width: 36,
              height: 68,
              opacity: bloomOpacity,
              transform: [{ translateY: thumbY }],
            }}
          >
            <SliderBloomHalo vertical isLight={isLight} />
          </Animated.View>
        ) : null}
        {!classicUi || glassOn ? (
          <Animated.View
            style={[
              s.volThumbVert,
              glassDropletOuter,
              glassOn && { left: 7 },
              {
                transform: glassOn
                  ? [{ translateY: thumbY }, { scaleX: dropletPress.sx }, { scaleY: dropletPress.sy }]
                  : [{ translateY: thumbY }],
              },
            ]}
            pointerEvents="none"
          >
            {glassOn ? (
              <>
                <LiquidGlassDroplet size={thumbSize} isDark={!isLight} vertical />
                <GlassPressLight
                  light={dropletPress.light}
                  lightX={dropletPress.lightX}
                  lightY={dropletPress.lightY}
                  peakLight={1.0}
                  radius={thumbSize / 2}
                  diameter={thumbSize * 2}
                  isDark={!isLight}
                />
              </>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
      <Ionicons name="volume-low" size={18} color={volIconColor} style={{ marginTop: 4 }} />
    </>
  );

  return (
    <>
      {glassOn ? (
        <View
          style={[{ alignSelf: 'stretch', marginRight: 16 }, glassCapsuleShadow]}
          ref={containerRef}
          collapsable={false}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => false}
          onResponderGrant={handleOuterGrant}
          onResponderMove={handleOuterMove}
          onResponderRelease={handleOuterRelease}
        >
          <View
            style={[
              s.volCol,
              {
                flex: 1,
                marginRight: 0,
                borderRadius: capsuleRadius,
                backgroundColor: 'transparent',
                borderWidth: 0,
                overflow: 'hidden',
              },
            ]}
          >
            {vertContent}
          </View>
        </View>
      ) : (
        <View
          style={s.volCol}
          ref={containerRef}
          collapsable={false}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => false}
          onResponderGrant={handleOuterGrant}
          onResponderMove={handleOuterMove}
          onResponderRelease={handleOuterRelease}
        >
          {vertContent}
        </View>
      )}
      <AudioMixerBar
        visible={mixerVisible}
        onClose={closeMixer}
        anchorRect={mixerAnchor}
        direction={mixerDirection}
        trackSpan={span}
      />
    </>
  );
});

export const MediaProgress = React.memo(function MediaProgress({ position, duration, isPlaying, trackKey, fetchedAt, onSeek }) {
  const { C, s, shape, classicUi, isLight, hapticsEnabled } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const hapticsOn = hapticsEnabled !== false;
  const glassOnRef = useRef(glassOn);
  glassOnRef.current = glassOn;
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const boundRef = useRef(null);
  const dropletPress = useGlassPress({
    enabled: glassOn,
    scaleX: 1.28,
    scaleY: 1.22,
    peakLight: 1.0,
    haptic: 'light',
    hapticsEnabled: hapticsOn,
  });
  const dropletPressRef = useRef(dropletPress);
  dropletPressRef.current = dropletPress;
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(0);
  const p = useRef(new Animated.Value(0)).current;
  const thumb = useRef(new Animated.Value(0)).current;
  const clock = useRef({ pos: 0, at: Date.now(), playing: false, dur: 0, key: '' });
  const drag = useRef({ active: false, startX: 0, t: 0, hold: 0, trackKey: '' });
  const widthRef = useRef(0);
  widthRef.current = width;
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;
  const currentTrackRef = useRef({ trackKey: '', position: 0, duration: 0, isPlaying: false, fetchedAt: Date.now() });
  currentTrackRef.current = {
    trackKey: trackKey ? String(trackKey) : String(duration || 0),
    position: position || 0,
    duration: duration || 0,
    isPlaying: Boolean(isPlaying),
    fetchedAt: fetchedAt || Date.now(),
  };

  const nowPos = () => {
    const c = clock.current;
    return Math.max(0, Math.min(c.dur, c.pos + (c.playing ? (Date.now() - c.at) / 1000 : 0)));
  };

  const run = useCallback(() => {
    const c = clock.current;
    p.stopAnimation();
    const cur = c.dur > 0 ? nowPos() / c.dur : 0;
    p.setValue(cur);
    if (c.playing && c.dur > 0 && cur < 1) {
      Animated.timing(p, {
        toValue: 1,
        duration: Math.max(50, (c.dur - nowPos()) * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    }
  }, [p]);

  useEffect(() => {
    const c = clock.current;
    if (drag.current.active) return;
    const incoming = position || 0;
    const trackChanged = c.key !== trackKey;
    const expected = nowPos();
    const diff = incoming - expected;

    if (!trackChanged && Date.now() < drag.current.hold) {
      if (c.playing !== isPlaying) {
        c.pos = expected;
        c.at = Date.now();
        c.playing = isPlaying;
        run();
      }
      return;
    }

    const changed = trackChanged || c.dur !== duration || c.playing !== isPlaying;
    if (changed || Math.abs(diff) > 1.2) {
      const pausing = c.playing && !isPlaying && !trackChanged && Math.abs(diff) <= 1.5;
      c.pos = pausing ? expected : incoming;
      c.at = pausing ? Date.now() : fetchedAt || Date.now();
      c.dur = duration || 0;
      c.playing = isPlaying;
      c.key = trackKey;
      run();
      setShown(Math.floor(nowPos()));
    } else if (Math.abs(diff) > 0.3) {
      c.pos = expected + diff * 0.5;
      c.at = Date.now();
      run();
    }
  }, [fetchedAt, position, duration, isPlaying, trackKey, run]);

  useEffect(() => {
    if (!isPlaying) return () => p.stopAnimation();
    const id = setInterval(() => {
      if (drag.current.active) return;
      const sec = Math.floor(nowPos());
      setShown((v) => (v === sec ? v : sec));
    }, 350);
    return () => {
      clearInterval(id);
      p.stopAnimation();
    };
  }, [isPlaying, p]);

  const posFromX = (x) => {
    const d = clock.current.dur;
    const w = widthRef.current;
    if (!d || !w) return null;
    return Math.max(0, Math.min(d, (x / w) * d));
  };

  const showThumb = (v) =>
    Animated.timing(thumb, { toValue: v, duration: 120, useNativeDriver: true }).start();

  const finish = (seek) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    boundRef.current = null;
    if (glassOnRef.current) dropletPressRef.current.pressOut();
    showThumb(0);
    const cur = currentTrackRef.current;
    if (cur.trackKey !== d.trackKey) {
      const c = clock.current;
      c.pos = cur.position;
      c.at = cur.fetchedAt;
      c.dur = cur.duration;
      c.playing = cur.isPlaying;
      c.key = cur.trackKey;
      d.hold = 0;
      run();
      setShown(Math.floor(nowPos()));
      return;
    }
    const c = clock.current;
    c.pos = d.t;
    c.at = Date.now();
    d.hold = Date.now() + 2500;
    run();
    if (seek) onSeekRef.current(d.t);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const d = drag.current;
        d.startX = evt.nativeEvent.locationX;
        const t = posFromX(d.startX);
        if (t == null) return;
        d.active = true;
        d.t = t;
        d.trackKey = currentTrackRef.current.trackKey;
        boundRef.current = null;
        if (glassOnRef.current) {
          dropletPressRef.current.pressIn({ nativeEvent: { locationX: 11, locationY: 11 } });
        }
        p.stopAnimation();
        p.setValue(t / clock.current.dur);
        setShown(Math.floor(t));
        showThumb(1);
      },
      onPanResponderMove: (_, g) => {
        const d = drag.current;
        if (!d.active) return;
        const t = posFromX(d.startX + g.dx);
        if (t == null) return;
        d.t = t;
        const ratio = clock.current.dur > 0 ? t / clock.current.dur : 0;
        const edge = ratio <= 0.001 ? 'min' : ratio >= 0.999 ? 'max' : null;
        if (edge && boundRef.current !== edge) {
          boundRef.current = edge;
          if (glassOnRef.current && hapticsOnRef.current) {
            try {
              Haptics.selectionAsync().catch(() => {});
            } catch {}
          }
        } else if (!edge && boundRef.current !== null) {
          boundRef.current = null;
        }
        p.setValue(ratio);
        setShown(Math.floor(t));
      },
      onPanResponderRelease: () => finish(true),
      onPanResponderTerminate: () => finish(true),
    })
  ).current;

  const safeW = Math.max(1, width);
  const thumbSize = glassOn ? 22 : classicUi ? 14 : THUMB;
  const fillX = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [-safeW, 0] }), [p, safeW]);
  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [-thumbSize / 2, safeW - thumbSize / 2] }),
    [p, safeW, thumbSize]
  );
  const thumbScale = useMemo(
    () => thumb.interpolate({ inputRange: [0, 1], outputRange: [glassOn ? 0.96 : 0.4, glassOn ? 1.12 : 1] }),
    [thumb, glassOn]
  );
  const bloomOpacity = useMemo(
    () => p.interpolate({ inputRange: [0, 0.04, 1], outputRange: [0.22, 1, 1], extrapolate: 'clamp' }),
    [p]
  );

  const glassTrackBorder = glassOn
    ? {
        backgroundColor: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.22)',
        borderTopColor: isLight ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.28)',
        borderBottomColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.16)',
      }
    : null;

  const glassFillColors = isLight
    ? ['rgba(255,255,255,0.74)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,1)']
    : ['rgba(255,255,255,0.48)', 'rgba(255,255,255,0.74)', 'rgba(255,255,255,0.94)', 'rgba(255,255,255,1)'];

  const glassFillGlow = glassOn
    ? {
        backgroundColor: 'transparent',
        shadowColor: '#FFFFFF',
        shadowOpacity: isLight ? 0.40 : 0.78,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 0 },
      }
    : null;

  const glassDropletOuter = glassOn
    ? {
        width: thumbSize,
        height: thumbSize,
        borderRadius: thumbSize / 2,
        top: classicUi ? 8 : 11,
        backgroundColor: 'transparent',
        borderWidth: 0,
        shadowColor: isLight ? '#0F172A' : '#000000',
        shadowOpacity: isLight ? 0.20 : 0.48,
        shadowRadius: 7,
        shadowOffset: { width: 0, height: 2 },
        elevation: 6,
      }
    : null;

  const glassTimeStyle = glassOn
    ? {
        color: isLight ? 'rgba(15,23,42,0.74)' : 'rgba(255,255,255,0.84)',
        textShadowColor: isLight ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.35)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
      }
    : null;

  if (classicUi) {
    return (
      <View style={[s.progressColClassic, glassOn && { overflow: 'visible' }]}>
        <View
          style={[s.progressTouchClassic, glassOn && { overflow: 'visible' }]}
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && w !== widthRef.current) setWidth(w);
          }}
          {...pan.panHandlers}
        >
          <View style={[s.progressBgClassic, glassTrackBorder]} pointerEvents="none">
            <Animated.View style={[s.progressFillClassic, glassFillGlow, { width: '100%', overflow: 'hidden', transform: [{ translateX: fillX }] }]}>
              {glassOn ? (
                <>
                  <LinearGradient
                    pointerEvents="none"
                    colors={glassFillColors}
                    locations={isLight ? [0, 0.6, 1] : [0, 0.48, 0.84, 1]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 1,
                      left: 2,
                      right: 2,
                      height: 2,
                      borderRadius: 2,
                      backgroundColor: 'rgba(255,255,255,0.52)',
                    }}
                  />
                </>
              ) : null}
            </Animated.View>
          </View>
          {glassOn ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: -30,
                top: 0,
                width: 68,
                height: 38,
                opacity: bloomOpacity,
                transform: [{ translateX: thumbX }],
              }}
            >
              <SliderBloomHalo isLight={isLight} />
            </Animated.View>
          ) : null}
          <Animated.View
            pointerEvents="none"
            style={[
              s.thumbClassic,
              glassDropletOuter,
              {
                opacity: glassOn ? 1 : thumb,
                transform: glassOn
                  ? [{ translateX: thumbX }, { scaleX: dropletPress.sx }, { scaleY: dropletPress.sy }]
                  : [{ translateX: thumbX }, { scale: thumbScale }],
              },
            ]}
          >
            {glassOn ? (
              <>
                <LiquidGlassDroplet size={thumbSize} isDark={!isLight} />
                <GlassPressLight
                  light={dropletPress.light}
                  lightX={dropletPress.lightX}
                  lightY={dropletPress.lightY}
                  peakLight={1.0}
                  radius={thumbSize / 2}
                  diameter={thumbSize * 2}
                  isDark={!isLight}
                />
              </>
            ) : null}
          </Animated.View>
        </View>
        <View style={s.progressTimeRowClassic}>
          <Text style={[s.timeClassic, glassTimeStyle]}>{fmtTime(shown)}</Text>
          <Text style={[s.timeClassic, glassTimeStyle]}>{fmtTime(duration || 0)}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.progressRow, glassOn && { overflow: 'visible' }]}>
      <Text style={[s.timeSmall, glassTimeStyle]}>{fmtTime(shown)}</Text>
      <View
        style={[s.progressTouch, glassOn && { overflow: 'visible' }]}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && w !== widthRef.current) setWidth(w);
        }}
        {...pan.panHandlers}
      >
        <View style={[s.progressBg, glassTrackBorder]} pointerEvents="none">
          <Animated.View style={[s.progressFill, glassFillGlow, { width: '100%', overflow: 'hidden', transform: [{ translateX: fillX }] }]}>
            {glassOn ? (
              <>
                <LinearGradient
                  pointerEvents="none"
                  colors={glassFillColors}
                  locations={isLight ? [0, 0.6, 1] : [0, 0.48, 0.84, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: 0.5,
                    left: 2,
                    right: 2,
                    height: 1.5,
                    borderRadius: 2,
                    backgroundColor: 'rgba(255,255,255,0.52)',
                  }}
                />
              </>
            ) : null}
          </Animated.View>
        </View>
        {glassOn ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -30,
              top: 3,
              width: 68,
              height: 38,
              opacity: bloomOpacity,
              transform: [{ translateX: thumbX }],
            }}
          >
            <SliderBloomHalo isLight={isLight} />
          </Animated.View>
        ) : null}
        <Animated.View
          pointerEvents="none"
          style={[
            s.thumb,
            glassDropletOuter,
            {
              opacity: glassOn ? 1 : thumb,
              transform: glassOn
                ? [{ translateX: thumbX }, { scaleX: dropletPress.sx }, { scaleY: dropletPress.sy }]
                : [{ translateX: thumbX }, { scale: thumbScale }],
            },
          ]}
        >
          {glassOn ? (
            <>
              <LiquidGlassDroplet size={thumbSize} isDark={!isLight} />
              <GlassPressLight
                light={dropletPress.light}
                lightX={dropletPress.lightX}
                lightY={dropletPress.lightY}
                peakLight={1.0}
                radius={thumbSize / 2}
                diameter={thumbSize * 2}
                isDark={!isLight}
              />
            </>
          ) : null}
        </Animated.View>
      </View>
      <Text style={[s.timeSmall, glassTimeStyle]}>{fmtTime(duration || 0)}</Text>
    </View>
  );
});

export { MarqueeText } from './MarqueeText';

export const CompactSeekBar = React.memo(function CompactSeekBar({
  position,
  duration,
  isPlaying,
  trackKey,
  fetchedAt,
  onSeek,
  compact = false,
  glassOn = false,
  showTimes = true,
}) {
  const { C, ACCENT, isLight, hapticsEnabled } = useTheme();
  const hapticsOn = hapticsEnabled !== false;
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const boundRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(0);
  const p = useRef(new Animated.Value(0)).current;
  const scrubbing = useRef(new Animated.Value(0)).current;
  const clock = useRef({ pos: 0, at: Date.now(), playing: false, dur: 0, key: '' });
  const drag = useRef({ active: false, startX: 0, t: 0, hold: 0, trackKey: '' });
  const widthRef = useRef(0);
  widthRef.current = width;
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;
  const currentTrackRef = useRef({ trackKey: '', position: 0, duration: 0, isPlaying: false, fetchedAt: Date.now() });
  currentTrackRef.current = {
    trackKey: trackKey ? String(trackKey) : String(duration || 0),
    position: position || 0,
    duration: duration || 0,
    isPlaying: Boolean(isPlaying),
    fetchedAt: fetchedAt || Date.now(),
  };

  const nowPos = () => {
    const c = clock.current;
    return Math.max(0, Math.min(c.dur, c.pos + (c.playing ? (Date.now() - c.at) / 1000 : 0)));
  };

  const run = useCallback(() => {
    const c = clock.current;
    p.stopAnimation();
    const cur = c.dur > 0 ? nowPos() / c.dur : 0;
    p.setValue(cur);
    if (c.playing && c.dur > 0 && cur < 1) {
      Animated.timing(p, {
        toValue: 1,
        duration: Math.max(50, (c.dur - nowPos()) * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    }
  }, [p]);

  useEffect(() => {
    const c = clock.current;
    if (drag.current.active) return;
    const incoming = position || 0;
    const trackChanged = c.key !== trackKey;
    const expected = nowPos();
    const diff = incoming - expected;

    if (!trackChanged && Date.now() < drag.current.hold) {
      if (c.playing !== isPlaying) {
        c.pos = expected;
        c.at = Date.now();
        c.playing = isPlaying;
        run();
      }
      return;
    }

    const changed = trackChanged || c.dur !== duration || c.playing !== isPlaying;
    if (changed || Math.abs(diff) > 1.2) {
      const pausing = c.playing && !isPlaying && !trackChanged && Math.abs(diff) <= 1.5;
      c.pos = pausing ? expected : incoming;
      c.at = pausing ? Date.now() : fetchedAt || Date.now();
      c.dur = duration || 0;
      c.playing = isPlaying;
      c.key = trackKey;
      run();
      setShown(Math.floor(nowPos()));
    } else if (Math.abs(diff) > 0.3) {
      c.pos = expected + diff * 0.5;
      c.at = Date.now();
      run();
    }
  }, [fetchedAt, position, duration, isPlaying, trackKey, run]);

  useEffect(() => {
    if (!isPlaying) return () => p.stopAnimation();
    const id = setInterval(() => {
      if (drag.current.active) return;
      const sec = Math.floor(nowPos());
      setShown((v) => (v === sec ? v : sec));
    }, 350);
    return () => {
      clearInterval(id);
      p.stopAnimation();
    };
  }, [isPlaying, p]);

  const posFromX = (x) => {
    const d = clock.current.dur;
    const w = widthRef.current;
    if (!d || !w) return null;
    return Math.max(0, Math.min(d, (x / w) * d));
  };

  const setScrubAnim = (toVal) => {
    Animated.timing(scrubbing, {
      toValue: toVal,
      duration: 130,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const finish = (seek) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    boundRef.current = null;
    setScrubAnim(0);
    const cur = currentTrackRef.current;
    if (cur.trackKey !== d.trackKey) {
      const c = clock.current;
      c.pos = cur.position;
      c.at = cur.fetchedAt;
      c.dur = cur.duration;
      c.playing = cur.isPlaying;
      c.key = cur.trackKey;
      d.hold = 0;
      run();
      setShown(Math.floor(nowPos()));
      return;
    }
    const c = clock.current;
    c.pos = d.t;
    c.at = Date.now();
    d.hold = Date.now() + 2500;
    run();
    if (seek && onSeekRef.current) onSeekRef.current(d.t);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (evt) => {
        const d = drag.current;
        d.startX = evt.nativeEvent.locationX;
        const t = posFromX(d.startX);
        if (t == null) return;
        d.active = true;
        d.t = t;
        d.trackKey = currentTrackRef.current.trackKey;
        boundRef.current = null;
        p.stopAnimation();
        p.setValue(t / clock.current.dur);
        setShown(Math.floor(t));
        setScrubAnim(1);
        if (hapticsOnRef.current) {
          try {
            Haptics.selectionAsync().catch(() => {});
          } catch {}
        }
      },
      onPanResponderMove: (_evt, g) => {
        const d = drag.current;
        if (!d.active) return;
        const t = posFromX(d.startX + g.dx);
        if (t == null) return;
        d.t = t;
        const ratio = clock.current.dur > 0 ? t / clock.current.dur : 0;
        const edge = ratio <= 0.001 ? 'min' : ratio >= 0.999 ? 'max' : null;
        if (edge && boundRef.current !== edge) {
          boundRef.current = edge;
          if (hapticsOnRef.current) {
            try {
              Haptics.selectionAsync().catch(() => {});
            } catch {}
          }
        } else if (!edge && boundRef.current !== null) {
          boundRef.current = null;
        }
        p.setValue(ratio);
        setShown(Math.floor(t));
      },
      onPanResponderRelease: () => finish(true),
      onPanResponderTerminate: () => finish(true),
    })
  ).current;

  const safeW = Math.max(1, width);
  const trackH = compact ? 3 : 3.5;
  const thumbD = compact ? 7 : 8;
  const touchH = compact ? 16 : 20;
  const fillX = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [-safeW, 0] }), [p, safeW]);
  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [-thumbD / 2, safeW - thumbD / 2] }),
    [p, safeW, thumbD]
  );
  const thumbScale = useMemo(
    () => scrubbing.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] }),
    [scrubbing]
  );

  const trackBg = glassOn
    ? isLight
      ? 'rgba(15,23,42,0.14)'
      : 'rgba(255,255,255,0.18)'
    : C.track;
  const timeColor = glassOn
    ? isLight
      ? 'rgba(15,23,42,0.68)'
      : 'rgba(255,255,255,0.72)'
    : C.sub;
  const timeFontSize = compact ? 9.5 : 10.5;
  const thumbBg = glassOn ? (isLight ? ACCENT : '#FFFFFF') : ACCENT;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        height: touchH,
      }}
    >
      {showTimes ? (
        <Text
          style={{
            color: timeColor,
            fontSize: timeFontSize,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            minWidth: compact ? 28 : 32,
            marginRight: 6,
          }}
        >
          {fmtTime(shown)}
        </Text>
      ) : null}
      <View
        style={{
          flex: 1,
          height: touchH,
          justifyContent: 'center',
          overflow: 'visible',
        }}
        hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && w !== widthRef.current) setWidth(w);
        }}
        {...pan.panHandlers}
      >
        <View
          pointerEvents="none"
          style={{
            width: '100%',
            height: trackH,
            borderRadius: 999,
            backgroundColor: trackBg,
            overflow: 'hidden',
          }}
        >
          <Animated.View
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 999,
              overflow: 'hidden',
              backgroundColor: glassOn ? 'transparent' : ACCENT,
              transform: [{ translateX: fillX }],
            }}
          >
            {glassOn ? (
              <LinearGradient
                pointerEvents="none"
                colors={
                  isLight
                    ? [toRgba(ACCENT, 0.72), ACCENT]
                    : [toRgba(ACCENT, 0.78), mixWithWhite(ACCENT, 0.42), '#FFFFFF']
                }
                locations={isLight ? [0, 1] : [0, 0.72, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </Animated.View>
        </View>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: (touchH - thumbD) / 2,
            width: thumbD,
            height: thumbD,
            borderRadius: thumbD / 2,
            backgroundColor: thumbBg,
            shadowColor: glassOn ? '#FFFFFF' : '#000000',
            shadowOpacity: glassOn ? (isLight ? 0.25 : 0.75) : 0.25,
            shadowRadius: glassOn ? 5 : 3,
            shadowOffset: { width: 0, height: 0 },
            elevation: 3,
            transform: [{ translateX: thumbX }, { scale: thumbScale }],
          }}
        />
      </View>
      {showTimes ? (
        <Text
          style={{
            color: timeColor,
            fontSize: timeFontSize,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            minWidth: compact ? 28 : 32,
            textAlign: 'right',
            marginLeft: 6,
          }}
        >
          {fmtTime(duration || 0)}
        </Text>
      ) : null}
    </View>
  );
});

export const SpotifyVerticalVolume = React.memo(function SpotifyVerticalVolume({
  volume,
  onVolumeChange,
  compact = false,
  glassOn = false,
}) {
  const { C, ACCENT, isLight, hapticsEnabled } = useTheme();
  const hapticsOn = hapticsEnabled !== false;
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const onVolumeChangeRef = useRef(onVolumeChange);
  onVolumeChangeRef.current = onVolumeChange;

  const initialVol = typeof volume === 'number' && Number.isFinite(volume) ? Math.max(0, Math.min(100, Math.round(volume))) : 65;
  const [trackH, setTrackH] = useState(compact ? 36 : 84);
  const [draggingUi, setDraggingUi] = useState(false);
  const [displayVol, setDisplayVol] = useState(initialVol);
  const p = useRef(new Animated.Value(initialVol / 100)).current;
  const trackHRef = useRef(compact ? 36 : 84);
  trackHRef.current = trackH;
  const draggingRef = useRef(false);
  const holdUntilRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const lastVRef = useRef(initialVol);
  const throttleTimerRef = useRef(null);
  const boundRef = useRef(null);
  const gestureRef = useRef({ startY: 0 });

  useEffect(() => {
    if (typeof volume === 'number' && Number.isFinite(volume) && !draggingRef.current && Date.now() > holdUntilRef.current) {
      const clamped = Math.max(0, Math.min(100, Math.round(volume)));
      lastVRef.current = clamped;
      setDisplayVol(clamped);
      p.setValue(clamped / 100);
    }
  }, [volume, p]);

  useEffect(() => {
    let alive = true;
    if (typeof volume !== 'number' || !Number.isFinite(volume)) {
      getSpotifyVolume(3000).then((res) => {
        if (!alive || draggingRef.current || Date.now() <= holdUntilRef.current) return;
        if (res && res.ok && typeof res.volume === 'number') {
          lastVRef.current = res.volume;
          setDisplayVol(res.volume);
          p.setValue(res.volume / 100);
          if (onVolumeChangeRef.current) onVolumeChangeRef.current(res.volume);
        }
      });
    }
    return () => {
      alive = false;
      clearTimeout(throttleTimerRef.current);
    };
  }, [p]);

  const dispatchVol = useCallback((v) => {
    lastSentAtRef.current = Date.now();
    holdUntilRef.current = Date.now() + 1200;
    setSpotifyVolume(v).catch(() => {});
  }, []);

  const scheduleVol = useCallback(
    (v) => {
      lastVRef.current = v;
      const now = Date.now();
      if (now - lastSentAtRef.current >= 120) {
        clearTimeout(throttleTimerRef.current);
        dispatchVol(v);
      } else {
        clearTimeout(throttleTimerRef.current);
        throttleTimerRef.current = setTimeout(() => {
          dispatchVol(lastVRef.current);
        }, 120);
      }
    },
    [dispatchVol]
  );

  const applyY = useCallback(
    (rawY) => {
      const h = Math.max(1, trackHRef.current);
      const t = Math.max(0, Math.min(1, 1 - rawY / h));
      p.setValue(t);
      const v = Math.round(t * 100);
      const edge = v <= 0 ? 'min' : v >= 100 ? 'max' : null;
      if (edge && boundRef.current !== edge) {
        boundRef.current = edge;
        if (hapticsOnRef.current) {
          try {
            Haptics.selectionAsync().catch(() => {});
          } catch {}
        }
      } else if (!edge && boundRef.current !== null) {
        boundRef.current = null;
      }
      if (v !== lastVRef.current) {
        setDisplayVol(v);
        scheduleVol(v);
      }
    },
    [p, scheduleVol]
  );

  const finishDrag = useCallback(() => {
    draggingRef.current = false;
    boundRef.current = null;
    setDraggingUi(false);
    holdUntilRef.current = Date.now() + 1200;
    clearTimeout(throttleTimerRef.current);
    const settled = lastVRef.current;
    dispatchVol(settled);
    if (onVolumeChangeRef.current) onVolumeChangeRef.current(settled);
  }, [dispatchVol]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (evt) => {
        const locY = evt?.nativeEvent?.locationY;
        const h = Math.max(1, trackHRef.current);
        const startY =
          typeof locY === 'number' && Number.isFinite(locY)
            ? locY
            : (1 - lastVRef.current / 100) * h;
        gestureRef.current.startY = startY;
        draggingRef.current = true;
        boundRef.current = null;
        setDraggingUi(true);
        applyY(startY);
      },
      onPanResponderMove: (_evt, gs) => {
        if (!draggingRef.current) return;
        applyY(gestureRef.current.startY + (gs?.dy ?? 0));
      },
      onPanResponderRelease: () => finishDrag(),
      onPanResponderTerminate: () => finishDrag(),
    })
  ).current;

  const safeH = Math.max(1, trackH);
  const fillY = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [safeH, 0] }), [p, safeH]);
  const trackBg = glassOn
    ? isLight
      ? 'rgba(15,23,42,0.12)'
      : 'rgba(255,255,255,0.16)'
    : C.track;
  const trackBorder = glassOn
    ? {
        borderWidth: 0.75,
        borderColor: isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.22)',
      }
    : null;
  const iconName = displayVol <= 0 ? 'volume-mute' : displayVol < 45 ? 'volume-low' : 'volume-high';
  const iconColor = draggingUi
    ? '#1DB954'
    : glassOn
      ? isLight
        ? 'rgba(15,23,42,0.72)'
        : 'rgba(255,255,255,0.78)'
      : C.sub;
  const colW = compact ? 28 : 30;
  const trackW = draggingUi ? 7 : 6;

  return (
    <View
      style={{
        width: colW,
        alignSelf: 'stretch',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: compact ? 1 : 2,
      }}
    >
      <View
        style={{
          flex: 1,
          width: colW,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 8 && h !== trackHRef.current) setTrackH(h);
        }}
        {...pan.panHandlers}
      >
        <View
          pointerEvents="none"
          style={[
            {
              width: trackW,
              height: '100%',
              borderRadius: 999,
              backgroundColor: trackBg,
              overflow: 'hidden',
            },
            trackBorder,
          ]}
        >
          <Animated.View
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 999,
              overflow: 'hidden',
              backgroundColor: glassOn ? 'transparent' : '#1DB954',
              transform: [{ translateY: fillY }],
            }}
          >
            {glassOn ? (
              <LinearGradient
                pointerEvents="none"
                colors={
                  isLight
                    ? ['#1DB954', toRgba(ACCENT, 0.88)]
                    : ['#1DB954', '#34D399', '#A7F3D0']
                }
                locations={isLight ? [0, 1] : [0, 0.72, 1]}
                start={{ x: 0.5, y: 1 }}
                end={{ x: 0.5, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </Animated.View>
        </View>
      </View>
      <View
        pointerEvents="none"
        style={{
          height: compact ? 13 : 16,
          marginTop: compact ? 2 : 4,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {draggingUi ? (
          <Text
            style={{
              color: '#1DB954',
              fontSize: compact ? 8.5 : 9.5,
              fontWeight: '700',
              fontVariant: ['tabular-nums'],
            }}
            numberOfLines={1}
          >
            {displayVol}
          </Text>
        ) : (
          <Ionicons name={iconName} size={compact ? 11 : 13} color={iconColor} />
        )}
      </View>
    </View>
  );
});

const toRgba = (color, alpha = 1) => {
  const a = Math.max(0, Math.min(1, alpha));
  const raw = String(color || '').trim();
  const hexMatch = /^#([0-9a-f]{3,8})$/i.exec(raw);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3 || h.length === 4) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      const baseA = h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1;
      return `rgba(${r},${g},${b},${Number((baseA * a).toFixed(3))})`;
    }
    if (h.length === 6 || h.length === 8) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      const baseA = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return `rgba(${r},${g},${b},${Number((baseA * a).toFixed(3))})`;
    }
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(raw);
  if (rgbMatch) {
    const baseA = rgbMatch[4] !== undefined ? parseFloat(rgbMatch[4]) : 1;
    return `rgba(${rgbMatch[1]},${rgbMatch[2]},${rgbMatch[3]},${Number((baseA * a).toFixed(3))})`;
  }
  return raw || `rgba(255,255,255,${a})`;
};

const mixWithWhite = (color, ratio = 0.35) => {
  const t = Math.max(0, Math.min(1, ratio));
  const raw = String(color || '').trim();
  let r;
  let g;
  let b;
  const hexMatch = /^#([0-9a-f]{3,8})$/i.exec(raw);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3 || h.length === 4) {
      r = parseInt(h[0] + h[0], 16);
      g = parseInt(h[1] + h[1], 16);
      b = parseInt(h[2] + h[2], 16);
    } else if (h.length === 6 || h.length === 8) {
      r = parseInt(h.slice(0, 2), 16);
      g = parseInt(h.slice(2, 4), 16);
      b = parseInt(h.slice(4, 6), 16);
    }
  } else {
    const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(raw);
    if (rgbMatch) {
      r = parseInt(rgbMatch[1], 10);
      g = parseInt(rgbMatch[2], 10);
      b = parseInt(rgbMatch[3], 10);
    }
  }
  if (r === undefined || g === undefined || b === undefined) {
    return toRgba(color, 1);
  }
  const mr = Math.round(r + (255 - r) * t);
  const mg = Math.round(g + (255 - g) * t);
  const mb = Math.round(b + (255 - b) * t);
  return `rgb(${mr},${mg},${mb})`;
};

const KARAOKE_BLEED_X = 26;
const KARAOKE_BLEED_Y = 22;
const SWELL_MIN_WORD_MS = 650;
const SWELL_DWELL_MS = 420;
const SWELL_SYNTH_MIN_WORD_MS = 800;
const SWELL_SYNTH_DWELL_MS = 520;
const SWELL_MIN_RISE_MS = 550;
const SWELL_MAX_RISE_MS = 1600;
const SWELL_FADE_OUT_MS = 320;
const ZERO_SHADOW_OFFSET = { width: 0, height: 0 };
const EMPTY_LINE_TIMINGS = {
  words: [],
  hasWordTimestamps: false,
  spanStartMs: 0,
  spanEndMs: 0,
  totalSpanMs: 80,
};

const computeFullscreenWordTimings = (line, lineStartSec, lineEndSec) => {
  const lineStartMs = Math.max(0, (Number.isFinite(lineStartSec) ? lineStartSec : 0) * 1000);
  const rawLineEndMs = (Number.isFinite(lineEndSec) ? lineEndSec : (lineStartSec || 0) + 4) * 1000;
  const lineEndMs = Math.max(lineStartMs + 500, rawLineEndMs);

  const rawWords = line && Array.isArray(line.words) ? line.words : null;
  if (rawWords && rawWords.length > 0) {
    const parsed = [];
    for (let i = 0; i < rawWords.length; i++) {
      const entry = rawWords[i];
      if (!entry) continue;
      const text = String(entry.text ?? entry.word ?? '').trim();
      if (!text) continue;
      let startMs = null;
      if (typeof entry.startMs === 'number' && Number.isFinite(entry.startMs)) {
        startMs = entry.startMs;
      } else if (typeof entry.t === 'number' && Number.isFinite(entry.t)) {
        startMs = entry.t * 1000;
      } else if (typeof entry.start === 'number' && Number.isFinite(entry.start)) {
        startMs = entry.start > lineStartSec * 100 && lineStartSec > 0 ? entry.start : entry.start * 1000;
      }
      let endMs = null;
      if (typeof entry.endMs === 'number' && Number.isFinite(entry.endMs)) {
        endMs = entry.endMs;
      } else if (typeof entry.end === 'number' && Number.isFinite(entry.end)) {
        endMs = entry.end > lineStartSec * 100 && lineStartSec > 0 ? entry.end : entry.end * 1000;
      }
      if (startMs !== null) {
        parsed.push({ text, startMs, endMs });
      }
    }
    if (parsed.length > 0) {
      const result = [];
      for (let i = 0; i < parsed.length; i++) {
        const cur = parsed[i];
        const next = parsed[i + 1];
        const rawStartMs = Math.max(0, cur.startMs);
        const startMs = i === 0 ? rawStartMs : Math.max(result[i - 1].endMs, rawStartMs);
        let endMs;
        if (Number.isFinite(cur.endMs)) {
          endMs = Math.max(startMs + 40, cur.endMs);
          if (next && Number.isFinite(next.startMs) && next.startMs > startMs) {
            endMs = Math.min(endMs, next.startMs);
          }
        } else if (next && Number.isFinite(next.startMs) && next.startMs > startMs) {
          endMs = next.startMs;
        } else {
          endMs = Math.max(startMs + 80, lineEndMs);
        }
        const durationMs = Math.max(16, endMs - startMs);
        result.push({ text: cur.text, startMs, endMs: startMs + durationMs, durationMs, segStart: 0, segEnd: 1 });
      }
      const spanStartMs = result[0].startMs;
      const explicitLineEndMs = line && typeof line.endMs === 'number' && Number.isFinite(line.endMs) ? line.endMs : 0;
      const spanEndMs = Math.max(explicitLineEndMs, result[result.length - 1].endMs);
      const totalSpanMs = Math.max(80, spanEndMs - spanStartMs);
      for (let i = 0; i < result.length; i++) {
        result[i].segStart = Math.max(0, Math.min(1, (result[i].startMs - spanStartMs) / totalSpanMs));
        result[i].segEnd = Math.max(result[i].segStart, Math.min(1, (result[i].endMs - spanStartMs) / totalSpanMs));
      }
      return {
        words: result,
        hasWordTimestamps: true,
        spanStartMs,
        spanEndMs,
        totalSpanMs,
      };
    }
  }

  const rawText = (line && typeof line.text === 'string' ? line.text : '').trim() || '♪';
  const tokens = rawText.split(/\s+/).filter(Boolean);
  const safeTokens = tokens.length ? tokens : ['♪'];
  const nextLineStartMs = lineEndMs;

  let totalSyllables = 0;
  const weights = [];
  const rawGaps = [];
  for (let i = 0; i < safeTokens.length; i++) {
    const token = safeTokens[i];
    const cleanWord = token.replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜâîûÂÎÛ]/g, '');
    const vowelMatches = cleanWord.match(/[aeıioöuüAEIİOÖUÜyY]+/g);
    const syllables = Math.max(1, vowelMatches ? vowelMatches.length : 1);
    totalSyllables += syllables;
    let weight = syllables * 1.0 + Math.min(12, cleanWord.length) * 0.12;
    if (cleanWord.length > 0 && cleanWord.length <= 2) {
      weight *= 0.85;
    }
    if (i === safeTokens.length - 1) {
      weight *= 1.25;
    }
    weights.push(weight);
    if (i < safeTokens.length - 1) {
      const hasPunct = /(?:[,;:—–\-?!.]|\.\.\.)["'”’)\]]*$/.test(token);
      rawGaps.push(hasPunct ? 190 : 32);
    } else {
      rawGaps.push(0);
    }
  }

  const explicitEndMs =
    line && typeof line.endMs === 'number' && Number.isFinite(line.endMs) && line.endMs > lineStartMs
      ? line.endMs
      : null;
  let vocalEndMs;
  if (explicitEndMs !== null) {
    vocalEndMs = Math.max(lineStartMs + 500, Math.min(nextLineStartMs, explicitEndMs));
  } else {
    const minSpanMs = Math.min(nextLineStartMs - lineStartMs, Math.max(900, safeTokens.length * 140));
    const cappedEndMs = Math.min(nextLineStartMs - 100, lineStartMs + Math.max(1500, totalSyllables * 340));
    vocalEndMs = Math.max(lineStartMs + minSpanMs, cappedEndMs);
  }

  const totalSpanMs = Math.max(safeTokens.length * 65, vocalEndMs - lineStartMs);
  const rawTotalPauseMs = rawGaps.reduce((acc, g) => acc + g, 0);
  const maxPauseBudget = Math.max(0, Math.min(totalSpanMs * 0.24, totalSpanMs - safeTokens.length * 65));
  const pauseScale = rawTotalPauseMs > 0 ? Math.min(1, maxPauseBudget / rawTotalPauseMs) : 1;
  const gaps = rawGaps.map((g) => g * pauseScale);
  const totalPauseMs = gaps.reduce((acc, g) => acc + g, 0);
  const activeVocalMs = Math.max(safeTokens.length * 65, totalSpanMs - totalPauseMs);

  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  const result = [];
  let cursorMs = lineStartMs;
  let remainingWeight = totalWeight;
  let remainingActiveMs = activeVocalMs;

  for (let i = 0; i < safeTokens.length; i++) {
    const leftCount = safeTokens.length - i;
    const startMs = cursorMs;
    let durationMs;
    if (i === safeTokens.length - 1) {
      durationMs = Math.max(65, remainingActiveMs);
    } else {
      const minReserveForRest = (leftCount - 1) * 65;
      const proportional = (weights[i] / remainingWeight) * remainingActiveMs;
      const maxAllowed = Math.max(65, remainingActiveMs - minReserveForRest);
      durationMs = Math.max(65, Math.min(maxAllowed, proportional));
    }
    const endMs = startMs + durationMs;
    result.push({ text: safeTokens[i], startMs, endMs, durationMs, segStart: 0, segEnd: 1 });
    cursorMs = endMs + gaps[i];
    remainingWeight = Math.max(0.1, remainingWeight - weights[i]);
    remainingActiveMs = Math.max(0, remainingActiveMs - durationMs);
  }
  const spanStartMs = lineStartMs;
  const spanEndMs = result[result.length - 1].endMs;
  const finalTotalSpanMs = Math.max(80, spanEndMs - spanStartMs);
  for (let i = 0; i < result.length; i++) {
    result[i].segStart = i === 0 ? 0 : Math.max(0, Math.min(1, (result[i].startMs - spanStartMs) / finalTotalSpanMs));
    result[i].segEnd = i === result.length - 1 ? 1 : Math.max(result[i].segStart, Math.min(1, (result[i].endMs - spanStartMs) / finalTotalSpanMs));
  }
  return {
    words: result,
    hasWordTimestamps: false,
    spanStartMs,
    spanEndMs,
    totalSpanMs: finalTotalSpanMs,
  };
};

const KaraokeSweepWord = React.memo(function KaraokeSweepWord({
  word,
  segStart,
  segEnd,
  lineProgress,
  swellAnim,
  isLast,
  wordGap,
  fontSize,
  lineHeight,
  baseColor,
  sweptColor,
  sweptShadowColor,
  sweptShadowRadius,
  swellColor,
  swellAuraColor,
  swellAuraShadowColor,
  swellAuraShadowRadius,
  swellCoreShadowColor,
  swellCoreShadowRadius,
}) {
  const [wordW, setWordW] = useState(0);
  const wordWRef = useRef(0);
  const negOne = useRef(new Animated.Value(-1)).current;

  const handleLayout = useCallback((e) => {
    const measured = Math.ceil(e.nativeEvent.layout.width);
    if (measured > 0 && Math.abs(measured - wordWRef.current) > 0.5) {
      wordWRef.current = measured;
      setWordW(measured);
    }
  }, []);

  const safeSegStart = Math.max(0, Math.min(0.9998, segStart));
  const safeSegEnd = Math.max(safeSegStart + 0.0002, Math.min(1, segEnd));
  const clipRange = wordW + KARAOKE_BLEED_X;
  const clipBoxW = wordW + KARAOKE_BLEED_X * 2;

  const clipX = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [safeSegStart, safeSegEnd],
        outputRange: [-clipRange, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, safeSegStart, safeSegEnd, clipRange]
  );

  const innerX = useMemo(() => Animated.multiply(clipX, negOne), [clipX, negOne]);

  const revealEnd = Math.min(safeSegEnd, safeSegStart + 0.002);
  const revealOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [safeSegStart, revealEnd],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [lineProgress, safeSegStart, revealEnd]
  );

  const wordScale = useMemo(
    () =>
      swellAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.07],
        extrapolate: 'clamp',
      }),
    [swellAnim]
  );

  const sharedTypography = useMemo(
    () => ({
      fontSize,
      lineHeight,
      fontWeight: '900',
    }),
    [fontSize, lineHeight]
  );

  const glowTextPad = useMemo(
    () => ({
      paddingHorizontal: KARAOKE_BLEED_X,
      paddingVertical: KARAOKE_BLEED_Y,
    }),
    []
  );

  return (
    <View style={{ position: 'relative', marginRight: isLast ? 0 : wordGap, overflow: 'visible' }}>
      <Animated.View style={{ overflow: 'visible', transform: [{ scale: wordScale }] }}>
        <Text
          numberOfLines={1}
          onLayout={handleLayout}
          style={[
            sharedTypography,
            {
              color: baseColor,
              textShadowColor: 'transparent',
              textShadowOffset: ZERO_SHADOW_OFFSET,
              textShadowRadius: 0,
            },
          ]}
        >
          {word}
        </Text>
        {wordW > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -KARAOKE_BLEED_X,
              top: -KARAOKE_BLEED_Y,
              bottom: -KARAOKE_BLEED_Y,
              width: clipBoxW,
              overflow: 'hidden',
              opacity: revealOpacity,
              transform: [{ translateX: clipX }],
            }}
          >
            <Animated.View
              style={{
                width: clipBoxW,
                overflow: 'visible',
                transform: [{ translateX: innerX }],
              }}
            >
              <Text
                numberOfLines={1}
                style={[
                  sharedTypography,
                  glowTextPad,
                  {
                    color: sweptColor,
                    textShadowColor: sweptShadowColor,
                    textShadowOffset: ZERO_SHADOW_OFFSET,
                    textShadowRadius: sweptShadowRadius,
                  },
                ]}
              >
                {word}
              </Text>
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    overflow: 'visible',
                    opacity: swellAnim,
                  },
                ]}
              >
                {swellAuraShadowRadius > 0 ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      sharedTypography,
                      glowTextPad,
                      {
                        color: swellAuraColor,
                        textShadowColor: swellAuraShadowColor,
                        textShadowOffset: ZERO_SHADOW_OFFSET,
                        textShadowRadius: swellAuraShadowRadius,
                      },
                    ]}
                  >
                    {word}
                  </Text>
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    swellAuraShadowRadius > 0 ? StyleSheet.absoluteFill : null,
                    sharedTypography,
                    glowTextPad,
                    {
                      color: swellColor,
                      textShadowColor: swellCoreShadowColor,
                      textShadowOffset: ZERO_SHADOW_OFFSET,
                      textShadowRadius: swellCoreShadowRadius,
                    },
                  ]}
                >
                  {word}
                </Text>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
});

const countWordSyllables = (text) => {
  const cleanWord = String(text || '').replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜâîûÂÎÛ]/g, '');
  const vowelMatches = cleanWord.match(/[aeıioöuüAEIİOÖUÜyY]+/g);
  return Math.max(1, vowelMatches ? vowelMatches.length : 1);
};

const FullscreenKaraokeLine = React.memo(function FullscreenKaraokeLine({
  timings,
  lineIdentity,
  isPlaying,
  syncPosition,
  syncFetchedAt,
  getNowPosMs,
  fontSize,
  lineHeight,
  glassOn,
  isLight,
  accentColor,
  titleColor,
  subColor,
}) {
  const lineProgress = useRef(new Animated.Value(0)).current;
  const activeLineAnimRef = useRef(null);
  const animRef = useRef({
    running: false,
    identity: '',
    baseP: 0,
    startedAt: 0,
    durationMs: 0,
  });
  const swellAnims = useMemo(
    () => timings.words.map(() => new Animated.Value(0)),
    [lineIdentity, timings.words]
  );
  const swellTrackRef = useRef([]);
  const swellTimersRef = useRef([]);
  const swellRunningRef = useRef([]);

  const clearSwellTimers = useCallback(() => {
    const timers = swellTimersRef.current;
    for (let i = 0; i < timers.length; i++) {
      clearTimeout(timers[i]);
    }
    swellTimersRef.current = [];
  }, []);

  const stopAllSwellAnims = useCallback(() => {
    const running = swellRunningRef.current;
    for (let i = 0; i < running.length; i++) {
      if (running[i]) running[i].stop();
    }
    swellRunningRef.current = [];
  }, []);

  const getWordSwellVal = useCallback((idx, now) => {
    const t = swellTrackRef.current[idx];
    if (!t) return 0;
    if (t.mode === 'rising') {
      const u = Math.max(0, Math.min(1, (now - t.startedAt) / Math.max(1, t.durationMs)));
      const eased = Easing.inOut(Easing.sin)(u);
      return t.val + (1 - t.val) * eased;
    }
    if (t.mode === 'fading') {
      const u = Math.max(0, Math.min(1, (now - t.startedAt) / Math.max(1, t.durationMs)));
      const eased = Easing.out(Easing.quad)(u);
      return t.val * (1 - eased);
    }
    return t.val || 0;
  }, []);

  const getCurrentLineP = useCallback((now) => {
    const cur = animRef.current;
    if (!cur.running) return cur.baseP;
    const elapsed = now - cur.startedAt;
    if (elapsed <= 0) return cur.baseP;
    const frac = cur.durationMs > 0 ? Math.min(1, elapsed / cur.durationMs) : 1;
    return Math.max(0, Math.min(1, cur.baseP + (1 - cur.baseP) * frac));
  }, []);

  const getCurrentLineMs = useCallback(
    (now) => {
      const cur = animRef.current;
      if (cur.running && now < cur.startedAt) {
        return timings.spanStartMs + (now - cur.startedAt);
      }
      const curP = getCurrentLineP(now);
      return timings.spanStartMs + curP * timings.totalSpanMs;
    },
    [getCurrentLineP, timings.spanStartMs, timings.totalSpanMs]
  );

  useEffect(() => {
    const words = timings.words;
    if (!words.length) return undefined;

    const now = Date.now();
    const livePosMs = typeof getNowPosMs === 'function' ? getNowPosMs() : (syncPosition || 0) * 1000;
    const expectedP = Math.max(0, Math.min(1, (livePosMs - timings.spanStartMs) / timings.totalSpanMs));
    const expectedMs = Math.min(timings.spanEndMs, livePosMs);
    const cur = animRef.current;
    const sameLine = cur.identity === lineIdentity;

    if (!sameLine) {
      swellTrackRef.current = words.map(() => ({ mode: 'idle', val: 0, startedAt: now, durationMs: 0 }));
    }

    const startSwellRise = (wordIdx, fromVal, durMs) => {
      const animVal = swellAnims[wordIdx];
      if (!animVal) return;
      if (swellRunningRef.current[wordIdx]) {
        swellRunningRef.current[wordIdx].stop();
      }
      animVal.stopAnimation();
      animVal.setValue(fromVal);
      swellTrackRef.current[wordIdx] = {
        mode: 'rising',
        val: fromVal,
        startedAt: Date.now(),
        durationMs: durMs,
      };
      const anim = Animated.timing(animVal, {
        toValue: 1,
        duration: Math.max(16, Math.round(durMs)),
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
      swellRunningRef.current[wordIdx] = anim;
      anim.start(({ finished }) => {
        if (finished && swellRunningRef.current[wordIdx] === anim) {
          swellRunningRef.current[wordIdx] = null;
          swellTrackRef.current[wordIdx] = { mode: 'idle', val: 1, startedAt: Date.now(), durationMs: 0 };
        }
      });
    };

    const startSwellFade = (wordIdx, durMs) => {
      const animVal = swellAnims[wordIdx];
      if (!animVal) return;
      const curNow = Date.now();
      const fromVal = getWordSwellVal(wordIdx, curNow);
      if (swellRunningRef.current[wordIdx]) {
        swellRunningRef.current[wordIdx].stop();
      }
      animVal.stopAnimation();
      if (fromVal <= 0.005) {
        animVal.setValue(0);
        swellTrackRef.current[wordIdx] = { mode: 'idle', val: 0, startedAt: curNow, durationMs: 0 };
        swellRunningRef.current[wordIdx] = null;
        return;
      }
      animVal.setValue(fromVal);
      swellTrackRef.current[wordIdx] = {
        mode: 'fading',
        val: fromVal,
        startedAt: curNow,
        durationMs: durMs,
      };
      const anim = Animated.timing(animVal, {
        toValue: 0,
        duration: Math.max(40, Math.round(durMs)),
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      });
      swellRunningRef.current[wordIdx] = anim;
      anim.start(({ finished }) => {
        if (finished && swellRunningRef.current[wordIdx] === anim) {
          swellRunningRef.current[wordIdx] = null;
          swellTrackRef.current[wordIdx] = { mode: 'idle', val: 0, startedAt: Date.now(), durationMs: 0 };
        }
      });
    };

    if (!isPlaying) {
      let frozenP = expectedP;
      let keepSwell = false;
      if (sameLine) {
        const curP = getCurrentLineP(now);
        const curMs = getCurrentLineMs(now);
        if (cur.running || Math.abs(expectedMs - curMs) <= 120) {
          frozenP = curP;
          keepSwell = true;
        }
      }
      if (activeLineAnimRef.current) {
        activeLineAnimRef.current.stop();
        activeLineAnimRef.current = null;
      }
      lineProgress.stopAnimation();
      lineProgress.setValue(frozenP);
      animRef.current = {
        running: false,
        identity: lineIdentity,
        baseP: frozenP,
        startedAt: now,
        durationMs: 0,
      };
      clearSwellTimers();
      stopAllSwellAnims();
      for (let i = 0; i < words.length; i++) {
        const animVal = swellAnims[i];
        if (!animVal) continue;
        const frozenVal = keepSwell ? getWordSwellVal(i, now) : 0;
        animVal.stopAnimation();
        animVal.setValue(frozenVal);
        swellTrackRef.current[i] = { mode: 'idle', val: frozenVal, startedAt: now, durationMs: 0 };
      }
      return undefined;
    }

    if (sameLine && cur.running) {
      const curMs = getCurrentLineMs(now);
      if (Math.abs(expectedMs - curMs) <= 120) {
        return undefined;
      }
    }

    if (sameLine && !cur.running && cur.baseP >= 0.999 && expectedP >= 0.999) {
      return undefined;
    }

    const preDelayMs = livePosMs < timings.spanStartMs ? Math.max(0, Math.round(timings.spanStartMs - livePosMs)) : 0;
    let p0 = preDelayMs > 0 ? 0 : expectedP;
    let isResume = false;
    if (sameLine && !cur.running && preDelayMs === 0) {
      const curMs = timings.spanStartMs + cur.baseP * timings.totalSpanMs;
      if (Math.abs(expectedMs - curMs) <= 120) {
        p0 = cur.baseP;
        isResume = true;
      }
    }

    if (activeLineAnimRef.current) {
      activeLineAnimRef.current.stop();
      activeLineAnimRef.current = null;
    }
    lineProgress.stopAnimation();
    lineProgress.setValue(p0);

    clearSwellTimers();
    stopAllSwellAnims();

    const curRelMs = p0 * timings.totalSpanMs;
    const wordSyllables = words.map((w) => countWordSyllables(w.text));
    const wordMsPerSyl = words.map((w, idx) => w.durationMs / wordSyllables[idx]);
    const sortedMsPerSyl = wordMsPerSyl.slice().sort((a, b) => a - b);
    const midIdx = Math.floor(sortedMsPerSyl.length / 2);
    const rawMedian =
      sortedMsPerSyl.length % 2 === 1
        ? sortedMsPerSyl[midIdx]
        : (sortedMsPerSyl[midIdx - 1] + sortedMsPerSyl[midIdx]) / 2;
    const lineMedianMsPerSyl = Math.max(180, Math.min(440, rawMedian));

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const animVal = swellAnims[i];
      if (!animVal) continue;
      const wordDurMs = w.durationMs;
      const syllables = wordSyllables[i];
      const msPerSyllable = wordMsPerSyl[i];
      const isLastWord = i === words.length - 1;
      const isElongated = timings.hasWordTimestamps
        ? wordDurMs >= (syllables <= 1 ? 850 : 1050) &&
          msPerSyllable >= 520 &&
          (words.length < 3 ||
            msPerSyllable >= lineMedianMsPerSyl * 1.45 ||
            (msPerSyllable >= 700 && wordDurMs >= 1150))
        : isLastWord && wordDurMs >= 1250 && msPerSyllable >= 580;
      const dwellMs = Math.max(520, Math.min(wordDurMs * 0.50, syllables * 250 + 250));
      if (!isElongated || wordDurMs - dwellMs < 260) {
        animVal.stopAnimation();
        animVal.setValue(0);
        swellTrackRef.current[i] = { mode: 'idle', val: 0, startedAt: now, durationMs: 0 };
        continue;
      }
      const wordStartRel = w.startMs - timings.spanStartMs;
      const wordEndRel = w.endMs - timings.spanStartMs;
      const swellStartRel = wordStartRel + dwellMs;
      const holdRemMs = Math.max(0, wordEndRel - swellStartRel);
      const riseMs = Math.max(SWELL_MIN_RISE_MS, Math.min(SWELL_MAX_RISE_MS, holdRemMs));

      if (preDelayMs > 0 || curRelMs < swellStartRel) {
        animVal.stopAnimation();
        animVal.setValue(0);
        swellTrackRef.current[i] = { mode: 'idle', val: 0, startedAt: now, durationMs: 0 };
        const delayRise = Math.max(0, Math.round(preDelayMs + swellStartRel - curRelMs));
        const delayEnd = Math.max(0, Math.round(preDelayMs + wordEndRel - curRelMs));
        const tRise = setTimeout(() => {
          startSwellRise(i, 0, riseMs);
        }, delayRise);
        const tEnd = setTimeout(() => {
          startSwellFade(i, SWELL_FADE_OUT_MS);
        }, delayEnd);
        swellTimersRef.current.push(tRise, tEnd);
      } else if (curRelMs < wordEndRel) {
        const v0 = isResume
          ? getWordSwellVal(i, now)
          : Easing.inOut(Easing.sin)(Math.max(0, Math.min(1, (curRelMs - swellStartRel) / riseMs)));
        const remRise = Math.max(16, Math.round((1 - v0) * riseMs));
        startSwellRise(i, v0, remRise);
        const delayEnd = Math.max(0, Math.round(wordEndRel - curRelMs));
        const tEnd = setTimeout(() => {
          startSwellFade(i, SWELL_FADE_OUT_MS);
        }, delayEnd);
        swellTimersRef.current.push(tEnd);
      } else if (isResume) {
        const v0 = getWordSwellVal(i, now);
        if (v0 > 0.01) {
          startSwellFade(i, Math.max(40, Math.round(v0 * SWELL_FADE_OUT_MS)));
        } else {
          animVal.stopAnimation();
          animVal.setValue(0);
          swellTrackRef.current[i] = { mode: 'idle', val: 0, startedAt: now, durationMs: 0 };
        }
      } else {
        animVal.stopAnimation();
        animVal.setValue(0);
        swellTrackRef.current[i] = { mode: 'idle', val: 0, startedAt: now, durationMs: 0 };
      }
    }

    if (p0 >= 0.999) {
      animRef.current = {
        running: false,
        identity: lineIdentity,
        baseP: 1,
        startedAt: now,
        durationMs: 0,
      };
      return undefined;
    }

    const remMs = Math.max(16, Math.round((1 - p0) * timings.totalSpanMs));
    const composite = Animated.timing(lineProgress, {
      toValue: 1,
      duration: remMs,
      delay: preDelayMs,
      easing: Easing.linear,
      useNativeDriver: true,
    });

    animRef.current = {
      running: true,
      identity: lineIdentity,
      baseP: p0,
      startedAt: now + preDelayMs,
      durationMs: remMs,
    };
    activeLineAnimRef.current = composite;
    composite.start(({ finished }) => {
      if (finished && animRef.current.identity === lineIdentity && activeLineAnimRef.current === composite) {
        activeLineAnimRef.current = null;
        animRef.current = {
          running: false,
          identity: lineIdentity,
          baseP: 1,
          startedAt: Date.now(),
          durationMs: 0,
        };
      }
    });
    return undefined;
  }, [
    timings,
    lineIdentity,
    isPlaying,
    syncPosition,
    syncFetchedAt,
    getNowPosMs,
    lineProgress,
    swellAnims,
    clearSwellTimers,
    stopAllSwellAnims,
    getWordSwellVal,
    getCurrentLineP,
    getCurrentLineMs,
  ]);

  useEffect(
    () => () => {
      if (activeLineAnimRef.current) {
        activeLineAnimRef.current.stop();
        activeLineAnimRef.current = null;
      }
      lineProgress.stopAnimation();
      clearSwellTimers();
      stopAllSwellAnims();
    },
    [lineProgress, clearSwellTimers, stopAllSwellAnims]
  );

  const wordGap = Math.max(5, Math.round(fontSize * 0.28));
  const baseColor = glassOn
    ? toRgba(isLight ? '#0F172A' : '#FFFFFF', isLight ? 0.42 : 0.44)
    : toRgba(subColor, 0.56);
  const sweptColor = glassOn
    ? toRgba(accentColor, 1)
    : toRgba(accentColor, 0.9);
  const sweptShadowColor = glassOn
    ? toRgba(accentColor, isLight ? 0.36 : 0.44)
    : 'transparent';
  const sweptShadowRadius = glassOn ? 5 : 0;
  const swellColor = glassOn
    ? isLight
      ? toRgba(accentColor, 1)
      : mixWithWhite(accentColor, 0.12)
    : isLight
      ? toRgba(accentColor, 1)
      : mixWithWhite(accentColor, 0.14);
  const swellAuraColor = toRgba(accentColor, 1);
  const swellAuraShadowColor = glassOn
    ? toRgba(accentColor, isLight ? 0.85 : 1)
    : 'transparent';
  const swellAuraShadowRadius = glassOn ? 16 : 0;
  const swellCoreShadowColor = glassOn
    ? toRgba(accentColor, isLight ? 0.92 : 1)
    : 'transparent';
  const swellCoreShadowRadius = glassOn ? 7 : 0;

  return timings.words.map((item, i) => (
    <KaraokeSweepWord
      key={`${lineIdentity}-word-${i}`}
      word={item.text}
      segStart={item.segStart}
      segEnd={item.segEnd}
      lineProgress={lineProgress}
      swellAnim={swellAnims[i]}
      isLast={i === timings.words.length - 1}
      wordGap={wordGap}
      fontSize={fontSize}
      lineHeight={lineHeight}
      baseColor={baseColor}
      sweptColor={sweptColor}
      sweptShadowColor={sweptShadowColor}
      sweptShadowRadius={sweptShadowRadius}
      swellColor={swellColor}
      swellAuraColor={swellAuraColor}
      swellAuraShadowColor={swellAuraShadowColor}
      swellAuraShadowRadius={swellAuraShadowRadius}
      swellCoreShadowColor={swellCoreShadowColor}
      swellCoreShadowRadius={swellCoreShadowRadius}
    />
  ));
});

export const LyricsBox = React.memo(function LyricsBox({
  lyrics, position = 0, fetchedAt = 0, isPlaying = false, trackKey, fullscreen = false, bottomPadding = 110, isLandscape = false, onClose, onPress,
}) {
  const { C, ACCENT, s, shape, classicUi, isLight } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const r = useResponsive();
  const [, setLocalTick] = useState(0);
  const [showLyricsSync, setShowLyricsSync] = useState(false);
  const clockKey = trackKey || (lyrics && lyrics.key);
  const incomingPos = (position || 0) + (isPlaying && fetchedAt ? Math.max(0, (Date.now() - fetchedAt) / 1000) : 0);
  const positionClock = useRef({ pos: incomingPos, inputPos: position, fetchedAt, at: Date.now(), key: clockKey, isPlaying });
  const lyricsScrollRef = useRef(null);
  const lyricsLineOffsets = useRef([]);
  const lyricsViewportHeight = useRef(0);
  const lyricsContentHeightRef = useRef(0);
  const currentScrollYRef = useRef(0);
  const hasInitialScrolledRef = useRef(false);
  const scrollRafRef = useRef(null);
  const pendingLyricsScroll = useRef(null);
  const userLyricsScroll = useRef(false);
  const lyricsTouchStart = useRef(null);
  const lyricsTouchMoved = useRef(false);

  const cancelSmoothLyricsScroll = useCallback(() => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  }, []);

  useEffect(() => () => cancelSmoothLyricsScroll(), [cancelSmoothLyricsScroll]);

  useEffect(() => {
    cancelSmoothLyricsScroll();
    lyricsLineOffsets.current = [];
    hasInitialScrolledRef.current = false;
    pendingLyricsScroll.current = null;
    currentScrollYRef.current = 0;
    lyricsContentHeightRef.current = 0;
  }, [clockKey, cancelSmoothLyricsScroll]);

  useEffect(() => {
    cancelSmoothLyricsScroll();
    hasInitialScrolledRef.current = false;
    if (!fullscreen) {
      userLyricsScroll.current = false;
      setShowLyricsSync(false);
      pendingLyricsScroll.current = null;
    }
  }, [fullscreen, cancelSmoothLyricsScroll]);

  useEffect(
    () => () => {
      lyricsTouchStart.current = null;
      lyricsTouchMoved.current = false;
      cancelSmoothLyricsScroll();
    },
    [cancelSmoothLyricsScroll]
  );

  const clockNow = Date.now();
  const clock = positionClock.current;
  if (clock.key !== clockKey) {
    positionClock.current = { pos: incomingPos, inputPos: position, fetchedAt, at: clockNow, key: clockKey, isPlaying };
  } else if (clock.isPlaying !== isPlaying) {
    const expectedPos = clock.pos + (clock.isPlaying ? (clockNow - clock.at) / 1000 : 0);
    const diff = incomingPos - expectedPos;
    const keepExpected = (!isPlaying && Math.abs(diff) <= 0.6) || (diff < 0 && -diff <= 0.35);
    positionClock.current = {
      pos: keepExpected ? expectedPos : incomingPos,
      inputPos: position,
      fetchedAt,
      at: clockNow,
      key: clockKey,
      isPlaying,
    };
  } else if (clock.inputPos !== position || clock.fetchedAt !== fetchedAt) {
    const expectedPos = clock.pos + (clock.isPlaying ? (clockNow - clock.at) / 1000 : 0);
    const difference = incomingPos - expectedPos;
    let correctedPos;
    if (!isPlaying) {
      correctedPos = difference < 0 && -difference <= 0.35 ? expectedPos : incomingPos;
    } else if (difference < 0 && -difference <= 0.35) {
      correctedPos = expectedPos;
    } else if (difference < -0.6 || difference > 2.5) {
      correctedPos = incomingPos;
    } else if (difference > 0.12) {
      correctedPos = expectedPos + difference * 0.55;
    } else {
      correctedPos = expectedPos + difference * 0.25;
    }
    positionClock.current = { pos: correctedPos, inputPos: position, fetchedAt, at: clockNow, key: clockKey, isPlaying };
  }

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => setLocalTick((tick) => tick + 1), fullscreen ? 80 : 150);
    return () => clearInterval(timer);
  }, [isPlaying, fullscreen]);

  const getNowPosMs = useCallback(() => {
    const c = positionClock.current;
    const sec = c.isPlaying ? c.pos + Math.max(0, Date.now() - c.at) / 1000 : c.pos;
    return sec * 1000;
  }, []);

  const displayPos = isPlaying
    ? positionClock.current.pos + Math.max(0, clockNow - positionClock.current.at) / 1000
    : positionClock.current.pos;

  const lines = lyrics && lyrics.status === 'ok' && Array.isArray(lyrics.lines) ? lyrics.lines : [];
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t <= displayPos + 0.05) idx = i;
    else break;
  }

  const show = (i) => (i >= 0 && i < lines.length ? lines[i].text || '♪' : ' ');
  const lineAnim = useRef(new Animated.Value(1)).current;
  const compactRollY = useRef(new Animated.Value(0)).current;
  const prevIdxRef = useRef(idx);
  const prevTrackKeyRef = useRef(clockKey);
  const lineStart = idx >= 0 ? lines[idx].t : lines.length ? lines[0].t : 0;
  const lineEnd = idx >= 0 && lines[idx + 1] ? lines[idx + 1].t : lineStart + 4;
  const currentText = idx >= 0 ? show(idx) : fullscreen && lines.length ? show(0) : '♪';

  const activeLineObj = idx >= 0 && idx < lines.length ? lines[idx] : null;
  const fullscreenLineTimings = useMemo(
    () => (fullscreen && activeLineObj ? computeFullscreenWordTimings(activeLineObj, lineStart, lineEnd) : EMPTY_LINE_TIMINGS),
    [fullscreen, activeLineObj, lineStart, lineEnd]
  );

  useEffect(() => {
    const sameTrack = prevTrackKeyRef.current === clockKey;
    const prevIdx = prevIdxRef.current;
    const isBackward = sameTrack && prevIdx >= 0 && idx >= 0 && idx < prevIdx;
    prevIdxRef.current = idx;
    prevTrackKeyRef.current = clockKey;

    lineAnim.setValue(0);
    if (fullscreen) {
      const animation = Animated.timing(lineAnim, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      animation.start();
      return () => animation.stop();
    }

    compactRollY.setValue(isBackward ? -12 : 16);
    const animation = Animated.parallel([
      Animated.timing(lineAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(compactRollY, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [idx, clockKey, lyrics && lyrics.key, fullscreen, lineAnim, compactRollY]);

  const fsLineOpacity = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] }), [lineAnim]);
  const fsLineScale = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }), [lineAnim]);
  const lineTransitionStyle = useMemo(
    () => ({ opacity: fsLineOpacity, transform: [{ scale: fsLineScale }] }),
    [fsLineOpacity, fsLineScale]
  );

  const compactActiveOpacity = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1] }), [lineAnim]);
  const compactActiveStyle = useMemo(() => ({ opacity: compactActiveOpacity }), [compactActiveOpacity]);
  const compactBoxAlign = useMemo(() => {
    const flat = StyleSheet.flatten(s.lyricsBox);
    return flat && flat.alignItems ? flat.alignItems : 'center';
  }, [s.lyricsBox]);
  const compactStackStyle = useMemo(
    () => ({ width: '100%', alignItems: compactBoxAlign, transform: [{ translateY: compactRollY }] }),
    [compactBoxAlign, compactRollY]
  );

  const renderFullscreenActiveLine = (activeFont, activeLineHeight) => (
    <FullscreenKaraokeLine
      timings={fullscreenLineTimings}
      lineIdentity={`${clockKey || ''}-${idx}`}
      isPlaying={isPlaying}
      syncPosition={position}
      syncFetchedAt={fetchedAt}
      getNowPosMs={getNowPosMs}
      fontSize={activeFont}
      lineHeight={activeLineHeight}
      glassOn={glassOn}
      isLight={isLight}
      accentColor={ACCENT}
      titleColor={C.title}
      subColor={C.sub}
    />
  );

  const fsTopPad = Math.max(12, r.insets.top + 6);

  const clampScrollY = useCallback((rawY) => {
    const floored = Math.max(0, rawY);
    if (lyricsContentHeightRef.current > 0 && lyricsViewportHeight.current > 0) {
      const maxScrollY = Math.max(0, lyricsContentHeightRef.current - lyricsViewportHeight.current);
      return Math.min(maxScrollY, floored);
    }
    return floored;
  }, []);

  const startSmoothLyricsScroll = useCallback(
    (rawTargetY, durationMs = 480) => {
      cancelSmoothLyricsScroll();
      const targetY = clampScrollY(rawTargetY);
      const startY = currentScrollYRef.current;
      const deltaY = targetY - startY;
      if (Math.abs(deltaY) < 0.5) {
        currentScrollYRef.current = targetY;
        if (lyricsScrollRef.current) {
          lyricsScrollRef.current.scrollTo({ y: targetY, animated: false });
        }
        return;
      }
      const dur = Math.max(120, durationMs);
      const startedAt = Date.now();
      const step = () => {
        const elapsed = Date.now() - startedAt;
        const t = Math.max(0, Math.min(1, elapsed / dur));
        const eased = 1 - Math.pow(1 - t, 3.2);
        const nextY = startY + deltaY * eased;
        currentScrollYRef.current = nextY;
        if (lyricsScrollRef.current) {
          lyricsScrollRef.current.scrollTo({ y: nextY, animated: false });
        }
        if (t < 1) {
          scrollRafRef.current = requestAnimationFrame(step);
        } else {
          scrollRafRef.current = null;
        }
      };
      scrollRafRef.current = requestAnimationFrame(step);
    },
    [cancelSmoothLyricsScroll, clampScrollY]
  );

  const scrollToLyricsLine = useCallback(
    (lineIndex, animated = true, durationOverride) => {
      const targetIndex = Math.max(0, Math.min(lines.length - 1, lineIndex));
      const lineY = lyricsLineOffsets.current[targetIndex];
      if (!Number.isFinite(lineY)) {
        pendingLyricsScroll.current = targetIndex;
        return;
      }
      pendingLyricsScroll.current = null;
      const rawTargetY = glassOn
        ? lineY - (fsTopPad + Math.max(0, (Math.max(120, lyricsViewportHeight.current - fsTopPad - bottomPadding) - 60) / 2))
        : lineY - Math.max(0, (lyricsViewportHeight.current - 60) / 2);
      const targetY = clampScrollY(rawTargetY);
      if (!animated) {
        cancelSmoothLyricsScroll();
        currentScrollYRef.current = targetY;
        if (lyricsScrollRef.current) lyricsScrollRef.current.scrollTo({ y: targetY, animated: false });
        hasInitialScrolledRef.current = true;
        return;
      }
      const distance = Math.abs(targetY - currentScrollYRef.current);
      const dur = typeof durationOverride === 'number' ? durationOverride : distance > 180 ? 560 : 480;
      hasInitialScrolledRef.current = true;
      startSmoothLyricsScroll(targetY, dur);
    },
    [lines.length, glassOn, fsTopPad, bottomPadding, clampScrollY, cancelSmoothLyricsScroll, startSmoothLyricsScroll]
  );

  const syncLyricsToPlayback = useCallback(() => {
    userLyricsScroll.current = false;
    setShowLyricsSync(false);
    requestAnimationFrame(() => scrollToLyricsLine(Math.max(0, idx), true, 560));
  }, [idx, scrollToLyricsLine]);

  useEffect(() => {
    if (!fullscreen || userLyricsScroll.current || idx < 0) return;
    const shouldAnimate = hasInitialScrolledRef.current;
    requestAnimationFrame(() => scrollToLyricsLine(idx, shouldAnimate));
  }, [fullscreen, idx, scrollToLyricsLine]);

  if (!lines.length) return null;

  if (fullscreen) {
    const activeFont = r.fs(isLandscape ? 27 : 23, 20, 32);
    const sideFont = r.fs(isLandscape ? 21 : 18.5, 16, 25);
    const padH = isLandscape ? Math.max(40, r.insets.left + 24, r.insets.right + 24) : Math.max(18, r.insets.left + 12, r.insets.right + 12);
    const fadeTopColors = isLight
      ? ['rgba(243,245,248,0.96)', 'rgba(243,245,248,0.68)', 'rgba(243,245,248,0.22)', 'rgba(243,245,248,0)']
      : ['rgba(13,17,29,0.96)', 'rgba(13,17,29,0.68)', 'rgba(13,17,29,0.22)', 'rgba(13,17,29,0)'];
    const fadeBottomColors = isLight
      ? ['rgba(243,245,248,0)', 'rgba(243,245,248,0.28)', 'rgba(243,245,248,0.76)', 'rgba(243,245,248,0.96)']
      : ['rgba(13,17,29,0)', 'rgba(13,17,29,0.28)', 'rgba(13,17,29,0.76)', 'rgba(13,17,29,0.96)'];

    return (
      <View
        style={{
          flex: 1,
          width: '100%',
          paddingLeft: glassOn ? 0 : padH,
          paddingRight: glassOn ? 0 : padH,
          paddingTop: glassOn ? 0 : fsTopPad,
          paddingBottom: glassOn ? 0 : bottomPadding,
          overflow: glassOn ? 'visible' : undefined,
        }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tam ekran şarkı sözlerini kapat"
          style={StyleSheet.absoluteFill}
        />
        <ScrollView
          ref={lyricsScrollRef}
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={{
            paddingHorizontal: glassOn ? padH : 0,
            paddingTop: glassOn ? fsTopPad + 22 : 14,
            paddingBottom: glassOn ? bottomPadding + 34 : 28,
          }}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(event) => {
            if (scrollRafRef.current === null) {
              currentScrollYRef.current = event.nativeEvent.contentOffset.y;
            }
          }}
          onContentSizeChange={(_w, h) => {
            if (Number.isFinite(h) && h > 0) {
              lyricsContentHeightRef.current = h;
            }
          }}
          onLayout={(event) => {
            lyricsViewportHeight.current = event.nativeEvent.layout.height;
            if (pendingLyricsScroll.current !== null) {
              const targetIndex = pendingLyricsScroll.current;
              const shouldAnimate = hasInitialScrolledRef.current;
              requestAnimationFrame(() => scrollToLyricsLine(targetIndex, shouldAnimate));
            }
          }}
          onScrollBeginDrag={() => {
            cancelSmoothLyricsScroll();
            userLyricsScroll.current = true;
            setShowLyricsSync(true);
            lyricsTouchMoved.current = true;
          }}
          onTouchStart={(event) => {
            const { pageX, pageY } = event.nativeEvent;
            lyricsTouchStart.current = { pageX, pageY };
            lyricsTouchMoved.current = false;
          }}
          onTouchMove={(event) => {
            if (!lyricsTouchStart.current) return;
            const { pageX, pageY } = event.nativeEvent;
            if (Math.abs(pageX - lyricsTouchStart.current.pageX) > 10 || Math.abs(pageY - lyricsTouchStart.current.pageY) > 10) {
              cancelSmoothLyricsScroll();
              lyricsTouchMoved.current = true;
              userLyricsScroll.current = true;
              setShowLyricsSync(true);
            }
          }}
          onTouchEnd={() => {
            if (lyricsTouchStart.current && !lyricsTouchMoved.current && onClose) onClose();
            lyricsTouchStart.current = null;
          }}
          onTouchCancel={() => {
            lyricsTouchStart.current = null;
            lyricsTouchMoved.current = false;
          }}
        >
          {lines.map((line, lineIdx) => {
            const active = lineIdx === idx;
            const passed = lineIdx < idx;
            if (active) {
              const activeLineHeight = Math.round(activeFont * 1.42);
              return (
                <Animated.View
                  key={`${line.t}-${lineIdx}`}
                  onLayout={(event) => {
                    lyricsLineOffsets.current[lineIdx] = event.nativeEvent.layout.y;
                    if (lineIdx === pendingLyricsScroll.current || !userLyricsScroll.current) {
                      const shouldAnimate = hasInitialScrolledRef.current;
                      requestAnimationFrame(() => scrollToLyricsLine(lineIdx, shouldAnimate));
                    }
                  }}
                  style={[
                    {
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      alignItems: 'flex-start',
                      overflow: 'visible',
                      marginVertical: 9,
                      width: '100%',
                    },
                    glassOn && {
                      width: undefined,
                      alignSelf: 'stretch',
                      overflow: 'visible',
                      paddingHorizontal: 20,
                      marginHorizontal: -20,
                      paddingVertical: 10,
                      marginVertical: -1,
                    },
                    lineTransitionStyle,
                  ]}
                >
                  {renderFullscreenActiveLine(activeFont, activeLineHeight)}
                </Animated.View>
              );
            }
            return (
              <Text
                key={`${line.t}-${lineIdx}`}
                onLayout={(event) => {
                  lyricsLineOffsets.current[lineIdx] = event.nativeEvent.layout.y;
                  if (lineIdx === pendingLyricsScroll.current) {
                    const shouldAnimate = hasInitialScrolledRef.current;
                    requestAnimationFrame(() => scrollToLyricsLine(lineIdx, shouldAnimate));
                  }
                }}
                style={[
                  s.lyricSide,
                  {
                    fontSize: sideFont,
                    lineHeight: Math.round(sideFont * 1.42),
                    opacity: glassOn ? (passed ? 0.78 : 0.36) : passed ? 0.8 : 0.38,
                    fontWeight: '500',
                    marginVertical: 8,
                    textAlign: 'left',
                    width: '100%',
                  },
                  glassOn && {
                    width: undefined,
                    alignSelf: 'stretch',
                    overflow: 'visible',
                    paddingHorizontal: 12,
                    marginHorizontal: -12,
                    paddingVertical: 10,
                    marginVertical: -2,
                    color: isLight ? '#0F172A' : '#FFFFFF',
                    textShadowColor: isLight ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.32)',
                    textShadowOffset: { width: 0, height: 0 },
                    textShadowRadius: 4,
                  },
                ]}
              >
                {line.text || '♪'}
              </Text>
            );
          })}
        </ScrollView>
        {glassOn ? (
          <>
            <LinearGradient
              pointerEvents="none"
              colors={fadeTopColors}
              locations={[0, 0.38, 0.74, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: fsTopPad + 56,
                zIndex: 1,
              }}
            />
            <LinearGradient
              pointerEvents="none"
              colors={fadeBottomColors}
              locations={[0, 0.28, 0.62, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: bottomPadding + 48,
                zIndex: 1,
              }}
            />
          </>
        ) : null}
        {showLyricsSync &&
          (glassOn ? (
            <View
              style={[
                {
                  position: 'absolute',
                  top: Math.max(12, r.insets.top + 8),
                  right: Math.max(14, r.insets.right + 12),
                  zIndex: 3,
                  borderRadius: 999,
                  backgroundColor: isLight ? 'rgba(255,255,255,0.72)' : 'rgba(20,26,42,0.72)',
                },
                isLight
                  ? {
                      shadowColor: '#0F172A',
                      shadowOpacity: 0.12,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: 4 },
                      elevation: 5,
                    }
                  : GLASS.control.shadow,
              ]}
            >
              <View style={{ borderRadius: 999, overflow: 'hidden' }}>
                <LiquidGlassOverlay radius={999} isDark={!isLight} variant="pill" />
                <Pressable
                  onPress={syncLyricsToPlayback}
                  accessibilityRole="button"
                  accessibilityLabel="Çalan şarkı sözüne eşitle"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                >
                  <Ionicons name="sync-outline" size={17} color={ACCENT} />
                  <Text style={{ color: isLight ? '#0F172A' : '#FFFFFF', fontSize: 13, fontWeight: '700', marginLeft: 6 }}>
                    Eşitle
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={syncLyricsToPlayback}
              accessibilityRole="button"
              accessibilityLabel="Çalan şarkı sözüne eşitle"
              style={{
                position: 'absolute',
                top: Math.max(12, r.insets.top + 8),
                right: Math.max(14, r.insets.right + 12),
                zIndex: 3,
                elevation: 2,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: C.hairline,
                backgroundColor: C.card,
              }}
            >
              <Ionicons name="sync-outline" size={17} color={ACCENT} />
              <Text style={{ color: C.text, fontSize: 13, fontWeight: '700', marginLeft: 6 }}>Eşitle</Text>
            </Pressable>
          ))}
      </View>
    );
  }

  if (classicUi) {
    const next1 = show(idx >= 0 ? idx + 1 : 0);
    const next2 = show(idx >= 0 ? idx + 2 : 1);
    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        collapsable={false}
        hitSlop={6}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={onPress ? 'Şarkı sözlerini tam ekran aç' : undefined}
        style={({ pressed }) => [s.lyricsBox, { flex: 1, width: '100%', height: '100%', opacity: pressed && onPress ? 0.72 : 1 }]}
      >
        <View
          pointerEvents="none"
          style={{
            flex: 1,
            width: '100%',
            height: '100%',
            justifyContent: 'center',
            alignItems: compactBoxAlign,
            overflow: 'hidden',
          }}
        >
          <Animated.View pointerEvents="none" style={compactStackStyle}>
            <Animated.Text
              pointerEvents="none"
              style={[s.lyricCurClassic, { color: C.title, fontWeight: '700' }, compactActiveStyle]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {currentText === '♪' ? '♪' : `♪ ${currentText}`}
            </Animated.Text>
            {next1.trim() ? (
              <Text pointerEvents="none" style={s.lyricNextClassic} numberOfLines={1}>
                {next1}
              </Text>
            ) : null}
            {next2.trim() ? (
              <Text pointerEvents="none" style={s.lyricNextDimClassic} numberOfLines={1}>
                {next2}
              </Text>
            ) : null}
          </Animated.View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      collapsable={false}
      hitSlop={6}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? 'Şarkı sözlerini tam ekran aç' : undefined}
      style={({ pressed }) => [s.lyricsBox, { flex: 1, width: '100%', height: '100%', opacity: pressed && onPress ? 0.72 : 1 }]}
    >
      <View
        pointerEvents="none"
        style={{
          flex: 1,
          width: '100%',
          height: '100%',
          justifyContent: 'center',
          alignItems: compactBoxAlign,
          overflow: 'hidden',
        }}
      >
        <Animated.View pointerEvents="none" style={compactStackStyle}>
          <Text pointerEvents="none" style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx - 1)}</Text>
          <Animated.Text
            pointerEvents="none"
            style={[s.lyricCur, { color: C.title || C.text }, compactActiveStyle]}
            numberOfLines={3}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {currentText}
          </Animated.Text>
          <Text pointerEvents="none" style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx + 1)}</Text>
        </Animated.View>
      </View>
    </Pressable>
  );
});

const SpotifyTrackRow = React.memo(function SpotifyTrackRow({ item, index, isCur, isLast, classicUi, C, ACCENT, glassOn, isDark, onPress }) {
  const rowTitle = glassOn ? (isCur ? ACCENT : isDark ? '#f8fafc' : '#0f172a') : isCur ? ACCENT : C.title;
  const rowSub = glassOn ? (isDark ? 'rgba(203,213,225,0.74)' : 'rgba(71,85,105,0.78)') : C.sub;
  return (
    <Pressable
      onPress={() => onPress(item, index)}
      style={
        glassOn
          ? [
              {
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingVertical: 10,
                marginBottom: 6,
                borderRadius: 14,
                overflow: 'hidden',
                backgroundColor: isCur
                  ? isDark
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(255,255,255,0.88)'
                  : isDark
                    ? 'rgba(255,255,255,0.05)'
                    : 'rgba(255,255,255,0.58)',
              },
              isCur
                ? {
                    shadowColor: ACCENT,
                    shadowOpacity: isDark ? 0.34 : 0.18,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: 4,
                  }
                : null,
            ]
          : classicUi
            ? {
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 14,
                paddingVertical: 11,
                backgroundColor: isCur ? C.accentSoft : 'transparent',
                borderBottomWidth: isLast ? 0 : 1,
                borderBottomColor: C.hairline,
              }
            : {
                flexDirection: 'row',
                alignItems: 'center',
                padding: 10,
                marginBottom: 6,
                borderRadius: 12,
                backgroundColor: isCur ? C.subtleStrong : C.key,
                borderWidth: isCur ? 1.5 : 1,
                borderColor: isCur ? ACCENT : C.line,
              }
      }
    >
      {glassOn ? (
        <LiquidGlassOverlay
          radius={14}
          isDark={isDark}
          variant="card"
          accentColor={isCur ? ACCENT : undefined}
          active={isCur}
        />
      ) : null}
      {item.artwork ? (
        <Image source={{ uri: item.artwork }} style={{ width: 42, height: 42, borderRadius: 9, backgroundColor: C.card }} />
      ) : (
        <View style={{ width: 42, height: 42, borderRadius: 9, backgroundColor: classicUi ? C.subtle : C.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: glassOn ? (isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)') : classicUi ? C.hairline : C.line }}>
          <Ionicons name="musical-note" size={18} color={isCur ? ACCENT : rowSub} />
        </View>
      )}
      <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
        <Text style={{ color: rowTitle, fontSize: 13.5, fontWeight: '700' }} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={{ color: rowSub, fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>
          {item.artist}
        </Text>
      </View>
      <Text style={{ color: rowSub, fontSize: 11.5, marginRight: 8, fontVariant: ['tabular-nums'] }}>
        {fmtTime(item.duration || 0)}
      </Text>
      <Ionicons name={isCur ? 'volume-high' : 'play'} size={17} color={isCur ? ACCENT : rowSub} />
    </Pressable>
  );
});

export const SpotifyListModal = React.memo(function SpotifyListModal({
  visible, onClose, onRefresh, loading, selectedPlaylist, listData, onPlayTrack,
}) {
  const { C, ACCENT, shape, classicUi, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const r = useResponsive();
  const trackCount = listData.tracks ? listData.tracks.length : 0;
  const keyExtractor = useCallback((item, i) => `${item.uri}_${i}`, []);
  const renderItem = useCallback(
    ({ item, index }) => (
      <SpotifyTrackRow
        item={item}
        index={index}
        isCur={Boolean(listData.currentUri && item.uri === listData.currentUri)}
        isLast={index === trackCount - 1}
        classicUi={classicUi}
        C={C}
        ACCENT={ACCENT}
        glassOn={glassOn}
        isDark={isDark}
        onPress={onPlayTrack}
      />
    ),
    [listData.currentUri, trackCount, classicUi, C, ACCENT, glassOn, isDark, onPlayTrack]
  );

  if (!visible) return null;

  const padH = Math.max(12, r.insets.left + 10, r.insets.right + 10);
  const padV = Math.max(12, r.insets.top + 8, r.insets.bottom + 8);
  const cardRadius = glassOn ? 24 : classicUi ? 20 : Math.min(shape.card, 24);
  const borderCol = glassOn ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)') : classicUi ? C.hairline : C.line;
  const titleColor = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title;
  const iconColor = glassOn ? (isDark ? '#e2e8f0' : '#334155') : C.sub;
  const subColor = glassOn ? (isDark ? 'rgba(203,213,225,0.78)' : 'rgba(71,85,105,0.80)') : C.sub;
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';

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
        style={{
          flex: 1,
          backgroundColor: glassOn ? 'transparent' : 'rgba(0,0,0,0.56)',
          paddingHorizontal: padH,
          paddingVertical: padV,
          justifyContent: 'center',
          alignItems: 'center',
        }}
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
        <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
        <View
          style={[
            {
              flex: 1,
              width: '100%',
              maxWidth: 680,
              borderRadius: cardRadius,
              zIndex: 1,
            },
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
              {
                flex: 1,
                backgroundColor: glassOn ? 'transparent' : C.card,
                borderRadius: cardRadius,
                borderWidth: glassOn ? 0 : 1,
                borderColor: glassOn ? undefined : borderCol,
                overflow: 'hidden',
              },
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
                      backgroundColor: isDark ? 'rgba(14,18,28,0.82)' : 'rgba(248,250,255,0.88)',
                    },
                  ]}
                />
                <LiquidGlassOverlay radius={cardRadius} isDark={isDark} variant="card" />
              </>
            ) : null}

            <View
              style={{
                height: 54,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 16,
                backgroundColor: glassOn ? 'transparent' : C.card,
                borderBottomWidth: 1,
                borderBottomColor: borderCol,
              }}
            >
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
                <Ionicons name="musical-notes" size={18} color={ACCENT} />
                <Text style={{ color: titleColor, fontSize: r.fs(16, 14, 17), fontWeight: '700', marginLeft: 8 }} numberOfLines={1}>
                  {(selectedPlaylist && selectedPlaylist.name) || listData.contextName || 'Liste'}
                </Text>
              </View>
              <Pressable
                onPress={onRefresh}
                hitSlop={8}
                style={[
                  {
                    width: 34,
                    height: 34,
                    borderRadius: glassOn ? 17 : 10,
                    backgroundColor: glassOn
                      ? isDark
                        ? 'rgba(255,255,255,0.10)'
                        : 'rgba(255,255,255,0.68)'
                      : C.subtle,
                    borderWidth: glassOn ? 0 : 1,
                    borderColor: glassOn ? undefined : C.hairline,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 8,
                    overflow: 'hidden',
                  },
                ]}
              >
                {glassOn ? <LiquidGlassCircleOverlay size={34} isDark={isDark} /> : null}
                <Ionicons name="refresh" size={16} color={iconColor} />
              </Pressable>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                style={[
                  {
                    width: 34,
                    height: 34,
                    borderRadius: glassOn ? 17 : 10,
                    backgroundColor: glassOn
                      ? isDark
                        ? 'rgba(255,255,255,0.10)'
                        : 'rgba(255,255,255,0.68)'
                      : C.subtle,
                    borderWidth: glassOn ? 0 : 1,
                    borderColor: glassOn ? undefined : C.hairline,
                    justifyContent: 'center',
                    alignItems: 'center',
                    overflow: 'hidden',
                  },
                ]}
              >
                {glassOn ? <LiquidGlassCircleOverlay size={34} isDark={isDark} /> : null}
                <Ionicons name="close" size={18} color={iconColor} />
              </Pressable>
            </View>

            {loading ? (
              <Text style={{ color: subColor, fontSize: 13.5, padding: 24, textAlign: 'center' }}>Yükleniyor…</Text>
            ) : listData.error ? (
              <Text style={{ color: subColor, fontSize: 13.5, padding: 24, textAlign: 'center' }}>{listData.error}</Text>
            ) : !listData.tracks.length ? (
              <Text style={{ color: subColor, fontSize: 13.5, padding: 24, textAlign: 'center' }}>
                Liste boş veya aktif parça bulunamadı.
              </Text>
            ) : (
              <FlatList
                data={listData.tracks}
                keyExtractor={keyExtractor}
                renderItem={renderItem}
                contentContainerStyle={{ padding: glassOn ? 10 : classicUi ? 0 : 10 }}
                showsVerticalScrollIndicator={false}
                removeClippedSubviews={Platform.OS === 'android'}
                initialNumToRender={12}
                windowSize={7}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
});
