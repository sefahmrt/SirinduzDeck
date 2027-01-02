import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Mask,
  Pattern,
  RadialGradient as SvgRadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Pressable } from './Press';
import {
  LiquidGlass,
  LiquidGlassOverlay,
  LiquidGlassCircleOverlay,
  LiquidGlassDroplet,
} from './LiquidGlass';
import { useGlassPress, GlassPressLight } from './useGlassPress';
import { GLASS, useTheme } from '../themes/theme';
import { fetchJson, getSpotifyVolume, setSpotifyVolume } from '../utils/api';
import {
  getEdgeInsets,
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
  shouldUpdateLayoutSpan,
  useResponsive,
} from '../utils/responsive';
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
  const r = useResponsive();
  const windowWRef = useRef(r.width);
  windowWRef.current = r.width;
  const windowHRef = useRef(r.height);
  windowHRef.current = r.height;
  const prevOrientationRef = useRef(r.orientation);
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

  useEffect(() => {
    if (prevOrientationRef.current === r.orientation) return;
    prevOrientationRef.current = r.orientation;
    if (dragging.current) {
      dragging.current = false;
      boundRef.current = null;
      gestureRef.current.didDrag = false;
      if (glassOnRef.current) dropletPressRef.current.pressOut();
    }
    setMixerVisible(false);
    setMixerAnchor(null);
  }, [r.orientation]);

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
            if (w <= windowWRef.current + 2 && shouldUpdateLayoutSpan(spanRef.current, w, 2, 24)) {
              spanRef.current = w;
              setSpan(w);
            }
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
          if (h <= windowHRef.current + 2 && shouldUpdateLayoutSpan(spanRef.current, h, 2, 24)) {
            spanRef.current = h;
            setSpan(h);
          }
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
  const r = useResponsive();
  const windowWRef = useRef(r.width);
  windowWRef.current = r.width;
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

  useEffect(() => {
    if (drag.current.active) {
      drag.current.active = false;
      boundRef.current = null;
      if (glassOnRef.current) dropletPressRef.current.pressOut();
      thumb.stopAnimation();
      thumb.setValue(0);
    }
  }, [r.orientation, thumb]);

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
            if (w <= windowWRef.current + 2 && shouldUpdateLayoutSpan(widthRef.current, w, 2, 20)) {
              widthRef.current = w;
              setWidth(w);
            }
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
          if (w <= windowWRef.current + 2 && shouldUpdateLayoutSpan(widthRef.current, w, 2, 20)) {
            widthRef.current = w;
            setWidth(w);
          }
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
  vertical = false,
}) {
  const { C, ACCENT, isLight, hapticsEnabled } = useTheme();
  const r = useResponsive();
  const windowWRef = useRef(r.width);
  windowWRef.current = r.width;
  const windowHRef = useRef(r.height);
  windowHRef.current = r.height;
  const hapticsOn = hapticsEnabled !== false;
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const verticalRef = useRef(Boolean(vertical));
  verticalRef.current = Boolean(vertical);
  const boundRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [trackH, setTrackH] = useState(compact ? 54 : 84);
  const [draggingUi, setDraggingUi] = useState(false);
  const [shown, setShown] = useState(0);
  const p = useRef(new Animated.Value(0)).current;
  const scrubbing = useRef(new Animated.Value(0)).current;
  const clock = useRef({ pos: 0, at: Date.now(), playing: false, dur: 0, key: '' });
  const drag = useRef({ active: false, startX: 0, startY: 0, t: 0, hold: 0, trackKey: '' });
  const widthRef = useRef(0);
  widthRef.current = width;
  const trackHRef = useRef(compact ? 54 : 84);
  trackHRef.current = trackH;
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

  useEffect(() => {
    drag.current.active = false;
    boundRef.current = null;
    setDraggingUi(false);
    scrubbing.stopAnimation();
    scrubbing.setValue(0);
  }, [vertical, r.orientation, scrubbing]);

  const posFromX = (x) => {
    const d = clock.current.dur;
    const w = widthRef.current;
    if (!d || !w) return null;
    return Math.max(0, Math.min(d, (x / w) * d));
  };

  const posFromY = (y) => {
    const d = clock.current.dur;
    const h = trackHRef.current;
    if (!d || !h) return null;
    return Math.max(0, Math.min(d, (1 - y / h) * d));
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
    setDraggingUi(false);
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
        let t;
        if (verticalRef.current) {
          const locY = evt?.nativeEvent?.locationY;
          const h = Math.max(1, trackHRef.current);
          const fallbackY = clock.current.dur > 0 ? (1 - nowPos() / clock.current.dur) * h : h;
          d.startY = typeof locY === 'number' && Number.isFinite(locY) ? locY : fallbackY;
          t = posFromY(d.startY);
        } else {
          d.startX = evt.nativeEvent.locationX;
          t = posFromX(d.startX);
        }
        if (t == null) return;
        d.active = true;
        d.t = t;
        d.trackKey = currentTrackRef.current.trackKey;
        boundRef.current = null;
        if (verticalRef.current) setDraggingUi(true);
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
        const t = verticalRef.current ? posFromY(d.startY + g.dy) : posFromX(d.startX + g.dx);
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
  const safeH = Math.max(1, trackH);
  const trackHBar = compact ? 3 : 3.5;
  const thumbD = compact ? 7 : 8;
  const touchH = compact ? 16 : 20;
  const fillX = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [-safeW, 0] }), [p, safeW]);
  const fillY = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [safeH, 0] }), [p, safeH]);
  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [-thumbD / 2, safeW - thumbD / 2] }),
    [p, safeW, thumbD]
  );
  const thumbScale = useMemo(
    () => scrubbing.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] }),
    [scrubbing]
  );

  if (vertical) {
    const colW = compact ? 28 : 30;
    const trackW = draggingUi ? 7 : 6;
    const vertTrackBg = glassOn
      ? isLight
        ? 'rgba(15,23,42,0.12)'
        : 'rgba(255,255,255,0.16)'
      : C.track;
    const vertTrackBorder = glassOn
      ? {
          borderWidth: 0.75,
          borderColor: isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.22)',
        }
      : null;
    const vertIconColor = draggingUi
      ? ACCENT
      : glassOn
        ? isLight
          ? 'rgba(15,23,42,0.72)'
          : 'rgba(255,255,255,0.78)'
        : C.sub;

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
            if (h <= windowHRef.current + 2 && shouldUpdateLayoutSpan(trackHRef.current, h, 2, 16)) {
              trackHRef.current = h;
              setTrackH(h);
            }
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
                backgroundColor: vertTrackBg,
                overflow: 'hidden',
              },
              vertTrackBorder,
            ]}
          >
            <Animated.View
              style={{
                width: '100%',
                height: '100%',
                borderRadius: 999,
                overflow: 'hidden',
                backgroundColor: glassOn ? 'transparent' : ACCENT,
                transform: [{ translateY: fillY }],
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
                color: ACCENT,
                fontSize: compact ? 8.5 : 9.5,
                fontWeight: '700',
                fontVariant: ['tabular-nums'],
              }}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {fmtTime(shown)}
            </Text>
          ) : (
            <Ionicons name="time-outline" size={compact ? 11 : 13} color={vertIconColor} />
          )}
        </View>
      </View>
    );
  }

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
          if (w <= windowWRef.current + 2 && shouldUpdateLayoutSpan(widthRef.current, w, 2, 20)) {
            widthRef.current = w;
            setWidth(w);
          }
        }}
        {...pan.panHandlers}
      >
        <View
          pointerEvents="none"
          style={{
            width: '100%',
            height: trackHBar,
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
  const r = useResponsive();
  const windowHRef = useRef(r.height);
  windowHRef.current = r.height;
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

  useEffect(() => {
    draggingRef.current = false;
    boundRef.current = null;
    setDraggingUi(false);
  }, [r.orientation]);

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
          if (h <= windowHRef.current + 2 && shouldUpdateLayoutSpan(trackHRef.current, h, 2, 16)) {
            trackHRef.current = h;
            setTrackH(h);
          }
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

const computeStoryWordMotion = (text, index, durationMs) => {
  const clean = String(text || '').replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜâîûÂÎÛ]/g, '');
  let hash = (index + 1) * 31;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 37 + clean.charCodeAt(i)) % 997;
  }
  const hasExclaim = /[!?]/.test(text);
  const isEmphasized = hasExclaim || clean.length >= 7 || durationMs >= 520;
  const dir = index % 2 === 0 ? -1 : 1;
  const mag = 0.9 + ((hash % 17) / 16) * (isEmphasized ? 1.6 : 1.1);
  const tilt = Number((dir * Math.min(2.5, mag)).toFixed(2));
  const counter = Number((-tilt * 0.25).toFixed(2));
  return {
    isEmphasized,
    tiltDeg: `${tilt}deg`,
    counterDeg: `${counter}deg`,
    liftY: isEmphasized ? 10 : 7,
    peakLiftY: isEmphasized ? -2.5 : -1.5,
    peakScale: isEmphasized ? 1.11 : 1.06,
    holdScale: isEmphasized ? 1.04 : 1.02,
    fontWeight: isEmphasized ? '900' : '800',
  };
};

const STORY_BLEED_X = 16;
const STORY_BLEED_Y = 12;

const StoryKineticWord = React.memo(function StoryKineticWord({
  word,
  index,
  durationMs,
  segStart,
  segEnd,
  lineProgress,
  isLast,
  wordGap,
  fontSize,
  lineHeight,
  settledColor,
  activeColor,
  activeShadowColor,
  glassOn,
  isLight,
}) {
  const motion = useMemo(
    () => computeStoryWordMotion(word, index, durationMs),
    [word, index, durationMs]
  );

  const s0 = Math.max(0, Math.min(0.994, segStart));
  const s1 = Math.max(s0 + 0.006, Math.min(1, segEnd));
  const span = s1 - s0;
  const k1 = s0 + span * 0.28;
  const k2 = s0 + span * 0.72;
  const upcomingOpacity = isLight ? 0.30 : 0.28;

  const translateY = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, k1, k2, s1],
        outputRange: [motion.liftY, motion.peakLiftY, -0.5, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, k1, k2, s1, motion.liftY, motion.peakLiftY]
  );

  const scale = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, k1, k2, s1],
        outputRange: [0.9, motion.peakScale, motion.holdScale, 1],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, k1, k2, s1, motion.peakScale, motion.holdScale]
  );

  const rotate = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, k1, k2, s1],
        outputRange: [motion.tiltDeg, motion.counterDeg, '0deg', '0deg'],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, k1, k2, s1, motion.tiltDeg, motion.counterDeg]
  );

  const baseOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, k1, k2, s1],
        outputRange: [upcomingOpacity, 1, 1, 0.94],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, k1, k2, s1, upcomingOpacity]
  );

  const accentOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, k1, k2, s1],
        outputRange: [0, 1, 1, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, k1, k2, s1]
  );

  const typography = useMemo(
    () => ({
      fontSize,
      lineHeight,
      fontWeight: motion.fontWeight,
    }),
    [fontSize, lineHeight, motion.fontWeight]
  );

  return (
    <Animated.View
      style={{
        position: 'relative',
        marginRight: isLast ? 0 : wordGap,
        overflow: 'visible',
        transform: [{ translateY }, { scale }, { rotate }],
      }}
    >
      <Animated.Text
        numberOfLines={1}
        style={[
          typography,
          {
            color: settledColor,
            opacity: baseOpacity,
          },
        ]}
      >
        {word}
      </Animated.Text>
      <Animated.Text
        pointerEvents="none"
        numberOfLines={1}
        style={[
          typography,
          {
            position: 'absolute',
            left: -STORY_BLEED_X,
            right: -(STORY_BLEED_X + 4),
            top: -STORY_BLEED_Y,
            bottom: -STORY_BLEED_Y,
            paddingLeft: STORY_BLEED_X,
            paddingRight: STORY_BLEED_X,
            paddingVertical: STORY_BLEED_Y,
            color: activeColor,
            opacity: accentOpacity,
            textShadowColor: activeShadowColor,
            textShadowOffset: ZERO_SHADOW_OFFSET,
            textShadowRadius: glassOn ? (motion.isEmphasized ? 10 : 6) : 0,
          },
        ]}
      >
        {word}
      </Animated.Text>
    </Animated.View>
  );
});

const FullscreenStoryLine = React.memo(function FullscreenStoryLine({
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
  textColor,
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

    if (!isPlaying) {
      let frozenP = expectedP;
      if (sameLine) {
        const curP = getCurrentLineP(now);
        const curMs = getCurrentLineMs(now);
        if (cur.running || Math.abs(expectedMs - curMs) <= 120) {
          frozenP = curP;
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
    if (sameLine && !cur.running && preDelayMs === 0) {
      const curMs = timings.spanStartMs + cur.baseP * timings.totalSpanMs;
      if (Math.abs(expectedMs - curMs) <= 120) {
        p0 = cur.baseP;
      }
    }

    if (activeLineAnimRef.current) {
      activeLineAnimRef.current.stop();
      activeLineAnimRef.current = null;
    }
    lineProgress.stopAnimation();
    lineProgress.setValue(p0);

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
    },
    [lineProgress]
  );

  const wordGap = Math.max(6, Math.round(fontSize * 0.3));
  const settledColor = glassOn
    ? isLight
      ? '#0F172A'
      : '#FFFFFF'
    : titleColor || textColor;
  const activeColor = glassOn
    ? isLight
      ? toRgba(accentColor, 1)
      : mixWithWhite(accentColor, 0.14)
    : toRgba(accentColor, 1);
  const activeShadowColor = glassOn
    ? toRgba(accentColor, isLight ? 0.38 : 0.62)
    : 'transparent';

  return timings.words.map((item, i) => (
    <StoryKineticWord
      key={`${lineIdentity}-story-${i}`}
      word={item.text}
      index={i}
      durationMs={item.durationMs}
      segStart={item.segStart}
      segEnd={item.segEnd}
      lineProgress={lineProgress}
      isLast={i === timings.words.length - 1}
      wordGap={wordGap}
      fontSize={fontSize}
      lineHeight={lineHeight}
      settledColor={settledColor}
      activeColor={activeColor}
      activeShadowColor={activeShadowColor}
      glassOn={glassOn}
      isLight={isLight}
    />
  ));
});

let persistedFullscreenLayout = 'list';
let persistedListAnimMode = 'karaoke';
let persistedPosterAnimMode = 'choreo';

const TURKISH_CHAR_RE = /[çğıöşüÇĞİÖŞÜ]/;
const TURKISH_UNIQUE_RE = /[ğĞıİşŞ]/;

const toLocaleAwareUpper = (text, contextText, songHasTurkish = false) => {
  const str = String(text || '');
  const ctx = contextText !== undefined ? String(contextText || '') : str;
  const useTr = TURKISH_CHAR_RE.test(ctx) || (songHasTurkish && !/[wqxWQX]/.test(ctx));
  return str.toLocaleUpperCase(useTr ? 'tr' : 'en-US');
};

const hashPosterSeed = (seed) => {
  const str = String(seed || '');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const estimatePosterWordEm = (upperText) => {
  let em = 0;
  for (let i = 0; i < upperText.length; i++) {
    const ch = upperText[i];
    if ('Iİ1l.,!:\';|’‘"'.indexOf(ch) !== -1) {
      em += 0.36;
    } else if ('MWÖÜĞŞÇGOQD@%'.indexOf(ch) !== -1) {
      em += 0.78;
    } else if (ch === ' ') {
      em += 0.28;
    } else {
      em += 0.66;
    }
  }
  return Math.max(0.6, em);
};

const POSTER_ROW_PATTERNS = {
  2: [[1, 1]],
  3: [
    [1, 2],
    [2, 1],
    [1, 1, 1],
  ],
  4: [
    [1, 2, 1],
    [2, 1, 1],
    [1, 3],
    [2, 2],
  ],
  5: [
    [2, 1, 2],
    [1, 2, 2],
    [2, 2, 1],
    [1, 3, 1],
  ],
  6: [
    [2, 1, 2, 1],
    [1, 2, 2, 1],
    [2, 3, 1],
    [1, 3, 2],
  ],
  7: [
    [2, 1, 2, 2],
    [1, 3, 2, 1],
    [2, 2, 1, 2],
    [2, 3, 1, 1],
  ],
  8: [
    [2, 2, 1, 2, 1],
    [2, 3, 2, 1],
    [1, 3, 2, 2],
    [2, 2, 3, 1],
  ],
  9: [
    [2, 2, 2, 1, 2],
    [2, 3, 1, 2, 1],
    [3, 2, 2, 2],
    [1, 3, 2, 3],
  ],
  10: [
    [2, 3, 2, 2, 1],
    [3, 2, 2, 1, 2],
    [2, 2, 3, 2, 1],
    [2, 3, 1, 3, 1],
  ],
};

const buildPosterRows = (words, innerW, innerH, seedKey, songHasTurkish = false) => {
  if (!words || !words.length || innerW <= 0 || innerH <= 0) return [];
  const lineText = words.map((w) => String(w.text || '')).join(' ');
  const items = words.map((w, idx) => {
    const upper = toLocaleAwareUpper(w.text, lineText, songHasTurkish);
    return {
      ...w,
      index: idx,
      upper,
      em: estimatePosterWordEm(upper),
    };
  });

  const n = items.length;
  const seed = hashPosterSeed(seedKey);
  const rawRows = [];

  if (n === 1) {
    rawRows.push(items);
  } else if (POSTER_ROW_PATTERNS[n]) {
    const variants = POSTER_ROW_PATTERNS[n];
    const pattern = variants[seed % variants.length];
    let cursor = 0;
    for (let r = 0; r < pattern.length && cursor < n; r++) {
      const targetCount = pattern[r];
      const slice = [];
      let rowEm = 0;
      for (let k = 0; k < targetCount && cursor < n; k++) {
        const nextWord = items[cursor];
        const nextEm = rowEm + (slice.length > 0 ? 0.28 : 0) + nextWord.em;
        if (slice.length > 0 && nextEm > 11.5 && rawRows.length < 4) {
          break;
        }
        slice.push(nextWord);
        rowEm = nextEm;
        cursor += 1;
      }
      if (slice.length) rawRows.push(slice);
    }
    while (cursor < n) {
      const slice = [];
      let rowEm = 0;
      while (cursor < n && slice.length < 3) {
        const nextWord = items[cursor];
        const nextEm = rowEm + (slice.length > 0 ? 0.28 : 0) + nextWord.em;
        if (slice.length > 0 && nextEm > 11.5) break;
        slice.push(nextWord);
        rowEm = nextEm;
        cursor += 1;
      }
      if (slice.length) rawRows.push(slice);
    }
  } else {
    const targetRows = Math.min(5, Math.max(4, Math.ceil(n / 3)));
    const totalEm = items.reduce((acc, it) => acc + it.em + 0.28, 0);
    const avgRowEm = totalEm / targetRows;
    let cursor = 0;
    for (let r = 0; r < targetRows && cursor < n; r++) {
      const rowsLeft = targetRows - r;
      const mult = r % 2 === 0 ? 1.08 : 0.88;
      const budget = avgRowEm * mult;
      const slice = [];
      let rowEm = 0;
      while (cursor < n) {
        const wordsLeft = n - cursor;
        if (r < targetRows - 1 && wordsLeft <= rowsLeft - 1 && slice.length > 0) break;
        const nextWord = items[cursor];
        const nextEm = rowEm + (slice.length > 0 ? 0.28 : 0) + nextWord.em;
        if (r < targetRows - 1 && slice.length > 0 && nextEm > budget) break;
        slice.push(nextWord);
        rowEm = nextEm;
        cursor += 1;
      }
      if (slice.length) rawRows.push(slice);
    }
  }

  const maxFont = Math.min(62, Math.max(28, Math.round(innerW * 0.24)));
  const rowGap = Math.max(2, Math.round(innerH * 0.015));

  const sized = rawRows.map((rowWords) => {
    let rowEm = 0;
    for (let i = 0; i < rowWords.length; i++) {
      rowEm += rowWords[i].em + (i > 0 ? 0.26 : 0);
    }
    const naturalFont = innerW / Math.max(1.85, rowEm * 1.08);
    const fontSize = Math.max(13, Math.min(maxFont, Math.floor(naturalFont)));
    const lineHeight = Math.round(fontSize * 1.02);
    return {
      words: rowWords,
      fontSize,
      lineHeight,
      wordGap: Math.max(4, Math.round(fontSize * 0.24)),
      letterSpacing: Number((-Math.min(1.6, fontSize * 0.032)).toFixed(2)),
    };
  });

  const totalH =
    sized.reduce((acc, row) => acc + row.lineHeight, 0) + Math.max(0, sized.length - 1) * rowGap;
  const maxAllowedH = innerH * 0.94;
  if (totalH > maxAllowedH && totalH > 0) {
    const scale = maxAllowedH / totalH;
    for (let i = 0; i < sized.length; i++) {
      const f = Math.max(12, Math.floor(sized[i].fontSize * scale));
      sized[i].fontSize = f;
      sized[i].lineHeight = Math.max(13, Math.round(f * 1.03));
      sized[i].wordGap = Math.max(3, Math.round(f * 0.24));
      sized[i].letterSpacing = Number((-Math.min(1.4, f * 0.03)).toFixed(2));
    }
  }

  return sized.map((row, idx) => ({
    ...row,
    marginBottom: idx === sized.length - 1 ? 0 : rowGap,
  }));
};

const resolvePosterWordRole = (animMode, rowWordCount, rowIndex, wordIndexInRow, globalIndex, word, durationMs) => {
  if (animMode === 'curtain') return 'curtain';
  if (animMode === 'slam') return 'slam';
  if (rowWordCount === 1 || /[!?]/.test(word) || (rowWordCount <= 2 && durationMs >= 750)) {
    return 'hero';
  }
  if (rowWordCount >= 2 && (rowIndex + globalIndex) % 3 === 1) {
    return 'snap';
  }
  return 'curtain';
};

const POSTER_BLEED_X = 14;
const POSTER_BLEED_Y = 12;

const PosterKineticWord = React.memo(function PosterKineticWord({
  word,
  index,
  rowIndex,
  wordIndexInRow,
  rowWordCount,
  durationMs,
  totalSpanMs,
  animMode,
  segStart,
  segEnd,
  lineProgress,
  isLast,
  wordGap,
  fontSize,
  lineHeight,
  letterSpacing,
  settledColor,
  activeColor,
  activeShadowColor,
  glassOn,
}) {
  const s0 = Math.max(0, Math.min(0.992, segStart));
  const s1 = Math.max(s0 + 0.008, Math.min(1, segEnd));
  const wordSpan = Math.max(0.004, s1 - s0);
  const safeTotalMs = Math.max(200, totalSpanMs || 1000);
  const attack = Math.min(wordSpan * 0.75, Math.max(0.004, 175 / safeTotalMs));

  const k0 = s0;
  const kOp = s0 + attack * 0.32;
  const kPeak = s0 + attack * 0.62;
  const kSettle = s0 + attack;
  const coolStep = Math.min(0.055, Math.max(0.002, 110 / safeTotalMs));

  let kEnd;
  let kCool;
  if (s1 <= 0.998) {
    kEnd = s1;
    kCool = Math.min(1, s1 + coolStep);
  } else {
    const tailGap = Math.max(0.0005, Math.min((s1 - kSettle) * 0.45, coolStep));
    kEnd = s1 - tailGap;
    kCool = s1;
  }

  const isHeld = (durationMs || 0) >= 850;
  const role = resolvePosterWordRole(animMode, rowWordCount, rowIndex, wordIndexInRow, index, word, durationMs || 0);
  const dir = (index + rowIndex) % 2 === 0 ? -1 : 1;

  const baseOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [k0, kOp, kEnd, kCool],
        outputRange: [0, 1, 1, 0.86],
        extrapolate: 'clamp',
      }),
    [lineProgress, k0, kOp, kEnd, kCool]
  );

  const accentOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [k0, kOp, kPeak, kEnd, kCool],
        outputRange: isHeld ? [0, 1, 1, 1, 0] : [0, 1, 0.96, 0.88, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, k0, kOp, kPeak, kEnd, kCool, isHeld]
  );

  const scale = useMemo(() => {
    const swellScale = isHeld ? 1.07 : 1;
    if (role === 'hero') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle, kEnd, kCool],
        outputRange: [1.38, 0.95, 1, swellScale, 1],
        extrapolate: 'clamp',
      });
    }
    if (role === 'slam') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle, kEnd, kCool],
        outputRange: [1.32, 0.96, 1, swellScale, 1],
        extrapolate: 'clamp',
      });
    }
    if (role === 'snap') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle, kEnd, kCool],
        outputRange: [0.8, 1.07, 1, swellScale, 1],
        extrapolate: 'clamp',
      });
    }
    return lineProgress.interpolate({
      inputRange: [k0, kPeak, kSettle, kEnd, kCool],
      outputRange: [0.94, 1.02, 1, swellScale, 1],
      extrapolate: 'clamp',
    });
  }, [lineProgress, role, isHeld, k0, kPeak, kSettle, kEnd, kCool]);

  const translateY = useMemo(() => {
    if (role === 'curtain') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [fontSize * 0.68, -fontSize * 0.04, 0],
        extrapolate: 'clamp',
      });
    }
    if (role === 'hero') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [14, -3, 0],
        extrapolate: 'clamp',
      });
    }
    if (role === 'slam') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [12, -2.5, 0],
        extrapolate: 'clamp',
      });
    }
    return lineProgress.interpolate({
      inputRange: [k0, kPeak, kSettle],
      outputRange: [4, -1, 0],
      extrapolate: 'clamp',
    });
  }, [lineProgress, role, fontSize, k0, kPeak, kSettle]);

  const translateX = useMemo(() => {
    if (role === 'snap') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [dir * 22, -dir * 2, 0],
        extrapolate: 'clamp',
      });
    }
    return 0;
  }, [lineProgress, role, dir, k0, kPeak, kSettle]);

  const rotate = useMemo(() => {
    if (role === 'hero') {
      const mag = 2.6 + ((index * 5 + rowIndex * 3) % 10) * 0.09;
      const startDeg = `${(dir * Math.min(3.5, mag)).toFixed(2)}deg`;
      const counterDeg = `${(-dir * 0.55).toFixed(2)}deg`;
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [startDeg, counterDeg, '0deg'],
        extrapolate: 'clamp',
      });
    }
    if (role === 'slam') {
      const slamDir = index % 2 === 0 ? -1 : 1;
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [`${(slamDir * 3).toFixed(2)}deg`, `${(-slamDir * 0.5).toFixed(2)}deg`, '0deg'],
        extrapolate: 'clamp',
      });
    }
    if (role === 'snap') {
      return lineProgress.interpolate({
        inputRange: [k0, kPeak, kSettle],
        outputRange: [`${(dir * 2.4).toFixed(2)}deg`, `${(-dir * 0.4).toFixed(2)}deg`, '0deg'],
        extrapolate: 'clamp',
      });
    }
    return '0deg';
  }, [lineProgress, role, index, rowIndex, dir, k0, kPeak, kSettle]);

  const transformStyle = useMemo(
    () => [{ translateX }, { translateY }, { scale }, { rotate }],
    [translateX, translateY, scale, rotate]
  );

  const typography = useMemo(
    () => ({
      fontSize,
      lineHeight,
      letterSpacing,
      fontWeight: '900',
    }),
    [fontSize, lineHeight, letterSpacing]
  );

  return (
    <View
      style={{
        marginRight: isLast ? 0 : wordGap,
        overflow: 'visible',
      }}
    >
      <Animated.View
        style={{
          position: 'relative',
          overflow: 'visible',
          transform: transformStyle,
        }}
      >
        <Animated.Text
          numberOfLines={1}
          style={[
            typography,
            {
              color: settledColor,
              opacity: baseOpacity,
            },
          ]}
        >
          {word}
        </Animated.Text>
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            typography,
            {
              position: 'absolute',
              left: -POSTER_BLEED_X,
              right: -(POSTER_BLEED_X + 4),
              top: -POSTER_BLEED_Y,
              bottom: -POSTER_BLEED_Y,
              paddingLeft: POSTER_BLEED_X,
              paddingRight: POSTER_BLEED_X,
              paddingVertical: POSTER_BLEED_Y,
              color: activeColor,
              opacity: accentOpacity,
              textShadowColor: activeShadowColor,
              textShadowOffset: ZERO_SHADOW_OFFSET,
              textShadowRadius: glassOn ? (isHeld ? 12 : 9) : 0,
            },
          ]}
        >
          {word}
        </Animated.Text>
      </Animated.View>
    </View>
  );
});

const FullscreenPosterCard = React.memo(function FullscreenPosterCard({
  timings,
  lineIdentity,
  animMode,
  isPlaying,
  syncPosition,
  syncFetchedAt,
  getNowPosMs,
  panelSize,
  panelPad,
  glassOn,
  isLight,
  accentColor,
  songHasTurkish = false,
}) {
  const lineProgress = useRef(new Animated.Value(0)).current;
  const stageAnim = useRef(new Animated.Value(0)).current;
  const activeLineAnimRef = useRef(null);
  const animRef = useRef({
    running: false,
    identity: '',
    baseP: 0,
    startedAt: 0,
    durationMs: 0,
  });

  useEffect(() => {
    stageAnim.setValue(0);
    const entry = Animated.timing(stageAnim, {
      toValue: 1,
      duration: 130,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    entry.start();
    return () => entry.stop();
  }, [lineIdentity, stageAnim]);

  const stageScale = useMemo(
    () =>
      stageAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.97, 1],
        extrapolate: 'clamp',
      }),
    [stageAnim]
  );

  const stageTranslateY = useMemo(
    () =>
      stageAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [6, 0],
        extrapolate: 'clamp',
      }),
    [stageAnim]
  );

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

    if (!isPlaying) {
      let frozenP = expectedP;
      if (sameLine) {
        const curP = getCurrentLineP(now);
        const curMs = getCurrentLineMs(now);
        if (cur.running || Math.abs(expectedMs - curMs) <= 120) {
          frozenP = curP;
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
    if (sameLine && !cur.running && preDelayMs === 0) {
      const curMs = timings.spanStartMs + cur.baseP * timings.totalSpanMs;
      if (Math.abs(expectedMs - curMs) <= 120) {
        p0 = cur.baseP;
      }
    }

    if (activeLineAnimRef.current) {
      activeLineAnimRef.current.stop();
      activeLineAnimRef.current = null;
    }
    lineProgress.stopAnimation();
    lineProgress.setValue(p0);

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
    },
    [lineProgress]
  );

  const innerSize = Math.max(80, panelSize - panelPad * 2);
  const rows = useMemo(
    () => buildPosterRows(timings.words, innerSize, innerSize, lineIdentity, songHasTurkish),
    [timings.words, innerSize, lineIdentity, songHasTurkish]
  );

  const settledColor = isLight ? '#0F172A' : '#FFFFFF';
  const activeColor = glassOn
    ? isLight
      ? toRgba(accentColor, 1)
      : mixWithWhite(accentColor, 0.16)
    : toRgba(accentColor, 1);
  const activeShadowColor = glassOn
    ? toRgba(accentColor, isLight ? 0.36 : 0.65)
    : 'transparent';

  return (
    <Animated.View
      style={{
        width: '100%',
        alignItems: 'flex-start',
        justifyContent: 'center',
        overflow: 'visible',
        transform: [{ translateY: stageTranslateY }, { scale: stageScale }],
      }}
    >
      {rows.map((row, rIdx) => (
        <View
          key={`${lineIdentity}-row-${rIdx}`}
          style={{
            flexDirection: 'row',
            flexWrap: 'nowrap',
            alignItems: 'baseline',
            marginBottom: row.marginBottom,
            overflow: 'visible',
          }}
        >
          {row.words.map((item, wIdx) => (
            <PosterKineticWord
              key={`${lineIdentity}-pw-${item.index}`}
              word={item.upper}
              index={item.index}
              rowIndex={rIdx}
              wordIndexInRow={wIdx}
              rowWordCount={row.words.length}
              durationMs={item.durationMs}
              totalSpanMs={timings.totalSpanMs}
              animMode={animMode}
              segStart={item.segStart}
              segEnd={item.segEnd}
              lineProgress={lineProgress}
              isLast={wIdx === row.words.length - 1}
              wordGap={row.wordGap}
              fontSize={row.fontSize}
              lineHeight={row.lineHeight}
              letterSpacing={row.letterSpacing}
              settledColor={settledColor}
              activeColor={activeColor}
              activeShadowColor={activeShadowColor}
              glassOn={glassOn}
            />
          ))}
        </View>
      ))}
    </Animated.View>
  );
});

const SpiderHalftoneOverlay = React.memo(function SpiderHalftoneOverlay({
  dotColor = '#000000',
  dotOpacity = 0.2,
  cellSize = 8,
  dotRadius = 1.45,
  vignette = false,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const handleLayout = useCallback((e) => {
    const nw = Math.round(e.nativeEvent.layout.width);
    const nh = Math.round(e.nativeEvent.layout.height);
    if (nw > 0 && nh > 0) {
      setDims((prev) => (shouldUpdateLayoutSize(prev, { w: nw, h: nh }, 2) ? { w: nw, h: nh } : prev));
    }
  }, []);

  const patId = `shp_${uid}`;
  const gradId = `shg_${uid}`;
  const maskId = `shm_${uid}`;
  const q1 = cellSize * 0.25;
  const q3 = cellSize * 0.75;

  if (!vignette) {
    return (
      <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id={patId} width={cellSize} height={cellSize} patternUnits="userSpaceOnUse">
            <Circle cx={q1} cy={q1} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
            <Circle cx={q3} cy={q3} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${patId})`} />
      </Svg>
    );
  }

  return (
    <View pointerEvents="none" collapsable={false} onLayout={handleLayout} style={StyleSheet.absoluteFill}>
      {dims.w > 0 && dims.h > 0 ? (
        <Svg
          pointerEvents="none"
          width={dims.w}
          height={dims.h}
          viewBox={`0 0 ${dims.w} ${dims.h}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <Pattern id={patId} width={cellSize} height={cellSize} patternUnits="userSpaceOnUse">
              <Circle cx={q1} cy={q1} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
              <Circle cx={q3} cy={q3} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
            </Pattern>
            <SvgRadialGradient id={gradId} cx="50%" cy="50%" rx="60%" ry="68%" fx="50%" fy="50%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.12} />
              <Stop offset="42%" stopColor="#FFFFFF" stopOpacity={0.22} />
              <Stop offset="72%" stopColor="#FFFFFF" stopOpacity={0.62} />
              <Stop offset="92%" stopColor="#FFFFFF" stopOpacity={0.92} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={1} />
            </SvgRadialGradient>
            <Mask
              id={maskId}
              x={0}
              y={0}
              width={dims.w}
              height={dims.h}
              maskUnits="userSpaceOnUse"
              maskContentUnits="userSpaceOnUse"
            >
              <Rect x={0} y={0} width={dims.w} height={dims.h} fill={`url(#${gradId})`} />
            </Mask>
          </Defs>
          <Rect x={0} y={0} width={dims.w} height={dims.h} fill={`url(#${patId})`} mask={`url(#${maskId})`} />
        </Svg>
      ) : null}
    </View>
  );
});

const SpiderHalftoneBackdrop = React.memo(function SpiderHalftoneBackdrop({
  dotColor = '#FFFFFF',
  dotOpacity = 0.14,
  cellSize = 14,
  dotRadius = 1.8,
  fallbackWidth = 0,
  fallbackHeight = 0,
  rightClearance = 0,
  orientation,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const safeRight = Math.max(0, Math.round(rightClearance || 0));
  const fbW = Math.max(0, Math.round(fallbackWidth));
  const fbH = Math.max(0, Math.round(fallbackHeight));
  const resolvedOrientation = orientation || (fbW > fbH ? 'landscape' : 'portrait');
  const expectedRef = useRef({
    orientation: resolvedOrientation,
    rightClearance: safeRight,
    fbW,
    fbH,
  });
  expectedRef.current = {
    orientation: resolvedOrientation,
    rightClearance: safeRight,
    fbW,
    fbH,
  };
  const [dims, setDims] = useState({ w: 0, h: 0, orientation: '', rightClearance: -1 });
  const handleLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nw = Math.round(layout.width);
    const nh = Math.round(layout.height);
    if (!Number.isFinite(nw) || !Number.isFinite(nh) || nw <= 0 || nh <= 0) return;
    const exp = expectedRef.current;
    if (exp.fbW > 0 && nw > exp.fbW + 4) return;
    if (exp.fbH > 0 && nh > exp.fbH + 4) return;
    if (
      exp.rightClearance === 0 &&
      isStaleOrientationLayout(nw, nh, exp.orientation === 'landscape', 4)
    ) {
      return;
    }
    setDims((prev) => {
      const sameContext =
        prev.orientation === exp.orientation && prev.rightClearance === exp.rightClearance;
      if (sameContext && !shouldUpdateLayoutSize(prev, { w: nw, h: nh }, 2)) {
        return prev;
      }
      return {
        w: nw,
        h: nh,
        orientation: exp.orientation,
        rightClearance: exp.rightClearance,
      };
    });
  }, []);

  const dimsFresh =
    dims.orientation === resolvedOrientation &&
    dims.rightClearance === safeRight &&
    dims.w > 0 &&
    dims.h > 0;
  const w = dimsFresh ? dims.w : fbW;
  const h = dimsFresh ? dims.h : fbH;
  const patId = `shbp_${uid}`;
  const gradId = `shbg_${uid}`;
  const maskId = `shbm_${uid}`;
  const fadeGradId = `shbfg_${uid}`;
  const fadeMaskId = `shbfm_${uid}`;
  const q1 = cellSize * 0.25;
  const q3 = cellSize * 0.75;
  const containerStyle =
    safeRight > 0
      ? { position: 'absolute', top: 0, left: 0, bottom: 0, right: safeRight, overflow: 'hidden' }
      : StyleSheet.absoluteFill;

  return (
    <View pointerEvents="none" collapsable={false} onLayout={handleLayout} style={containerStyle}>
      {w > 0 && h > 0 ? (
        safeRight > 0 ? (
          <Svg pointerEvents="none" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={StyleSheet.absoluteFill}>
            <Defs>
              <Pattern id={patId} width={cellSize} height={cellSize} patternUnits="userSpaceOnUse">
                <Circle cx={q1} cy={q1} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
                <Circle cx={q3} cy={q3} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
              </Pattern>
              <SvgRadialGradient id={gradId} cx="50%" cy="50%" rx="68%" ry="68%" fx="50%" fy="50%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
                <Stop offset="34%" stopColor="#FFFFFF" stopOpacity={0} />
                <Stop offset="54%" stopColor="#FFFFFF" stopOpacity={0.22} />
                <Stop offset="74%" stopColor="#FFFFFF" stopOpacity={0.62} />
                <Stop offset="90%" stopColor="#FFFFFF" stopOpacity={0.92} />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={1} />
              </SvgRadialGradient>
              <Mask
                id={maskId}
                x={0}
                y={0}
                width={w}
                height={h}
                maskUnits="userSpaceOnUse"
                maskContentUnits="userSpaceOnUse"
              >
                <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradId})`} />
              </Mask>
              <SvgLinearGradient id={fadeGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={1} />
                <Stop offset="76%" stopColor="#FFFFFF" stopOpacity={1} />
                <Stop offset="90%" stopColor="#FFFFFF" stopOpacity={0.35} />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
              </SvgLinearGradient>
              <Mask
                id={fadeMaskId}
                x={0}
                y={0}
                width={w}
                height={h}
                maskUnits="userSpaceOnUse"
                maskContentUnits="userSpaceOnUse"
              >
                <Rect x={0} y={0} width={w} height={h} fill={`url(#${fadeGradId})`} />
              </Mask>
            </Defs>
            <G mask={`url(#${fadeMaskId})`}>
              <Rect x={0} y={0} width={w} height={h} fill={`url(#${patId})`} mask={`url(#${maskId})`} />
            </G>
          </Svg>
        ) : (
          <Svg pointerEvents="none" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={StyleSheet.absoluteFill}>
            <Defs>
              <Pattern id={patId} width={cellSize} height={cellSize} patternUnits="userSpaceOnUse">
                <Circle cx={q1} cy={q1} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
                <Circle cx={q3} cy={q3} r={dotRadius} fill={dotColor} fillOpacity={dotOpacity} />
              </Pattern>
              <SvgRadialGradient id={gradId} cx="50%" cy="50%" rx="68%" ry="68%" fx="50%" fy="50%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
                <Stop offset="34%" stopColor="#FFFFFF" stopOpacity={0} />
                <Stop offset="54%" stopColor="#FFFFFF" stopOpacity={0.22} />
                <Stop offset="74%" stopColor="#FFFFFF" stopOpacity={0.62} />
                <Stop offset="90%" stopColor="#FFFFFF" stopOpacity={0.92} />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={1} />
              </SvgRadialGradient>
              <Mask
                id={maskId}
                x={0}
                y={0}
                width={w}
                height={h}
                maskUnits="userSpaceOnUse"
                maskContentUnits="userSpaceOnUse"
              >
                <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradId})`} />
              </Mask>
            </Defs>
            <Rect x={0} y={0} width={w} height={h} fill={`url(#${patId})`} mask={`url(#${maskId})`} />
          </Svg>
        )
      ) : null}
    </View>
  );
});

const SPIDER_GROUP_PATTERNS = {
  2: [[1, 1]],
  3: [
    [1, 2],
    [2, 1],
  ],
  4: [
    [1, 2, 1],
    [2, 2],
    [1, 3],
  ],
  5: [
    [1, 2, 2],
    [2, 1, 2],
    [2, 3],
  ],
  6: [
    [1, 2, 2, 1],
    [2, 2, 2],
    [2, 1, 3],
  ],
  7: [
    [1, 3, 2, 1],
    [2, 2, 2, 1],
    [2, 3, 2],
  ],
  8: [
    [1, 3, 2, 2],
    [2, 2, 2, 2],
    [2, 3, 1, 2],
  ],
  9: [
    [1, 3, 2, 3],
    [2, 3, 2, 2],
    [2, 2, 3, 2],
  ],
  10: [
    [2, 3, 2, 3],
    [1, 3, 3, 3],
    [2, 2, 3, 3],
  ],
};

const SPIDER_POS_BANDS = [0.1, 0.5, 0.86];

const buildSpiderComicLayout = (words, stageW, stageH, seedKey, isLandscape, songHasTurkish = false) => {
  if (!words || !words.length || stageW <= 0 || stageH <= 0) return [];
  const lineText = words.map((w) => String(w.text || '')).join(' ');
  const items = words.map((w, idx) => {
    const upper = toLocaleAwareUpper(w.text, lineText, songHasTurkish);
    return {
      ...w,
      index: idx,
      upper,
      em: estimatePosterWordEm(upper),
      hasBreakPunct: /(?:[,;:—–\-?!.]|\.\.\.)["'”’)\]]*$/.test(upper),
    };
  });

  const seed = hashPosterSeed(seedKey);
  const n = items.length;
  const rawGroups = [];

  if (n === 1) {
    rawGroups.push(items);
  } else {
    const hasPunct = items.some((it, i) => i < n - 1 && it.hasBreakPunct);
    if (hasPunct) {
      let current = [];
      let currentEm = 0;
      const maxPerBox = n > 12 ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const it = items[i];
        const nextEm = currentEm + (current.length > 0 ? 0.3 : 0) + it.em;
        if (current.length > 0 && (current.length >= maxPerBox || (nextEm > 10.5 && rawGroups.length < 4))) {
          rawGroups.push(current);
          current = [it];
          currentEm = it.em;
        } else {
          current.push(it);
          currentEm = nextEm;
        }
        if (it.hasBreakPunct && i < n - 1 && rawGroups.length < 4) {
          rawGroups.push(current);
          current = [];
          currentEm = 0;
        }
      }
      if (current.length) rawGroups.push(current);
    } else if (SPIDER_GROUP_PATTERNS[n]) {
      const variants = SPIDER_GROUP_PATTERNS[n];
      const pattern = variants[seed % variants.length];
      let cursor = 0;
      for (let g = 0; g < pattern.length && cursor < n; g++) {
        const target = pattern[g];
        const slice = [];
        let em = 0;
        for (let k = 0; k < target && cursor < n; k++) {
          const w = items[cursor];
          const nextEm = em + (slice.length > 0 ? 0.3 : 0) + w.em;
          if (slice.length > 0 && nextEm > 11 && rawGroups.length < 4) break;
          slice.push(w);
          em = nextEm;
          cursor += 1;
        }
        if (slice.length) rawGroups.push(slice);
      }
      while (cursor < n) {
        const slice = items.slice(cursor, cursor + 3);
        rawGroups.push(slice);
        cursor += slice.length;
      }
    } else {
      const targetBoxes = Math.min(5, Math.max(3, Math.ceil(n / 3)));
      let cursor = 0;
      for (let b = 0; b < targetBoxes && cursor < n; b++) {
        const boxesLeft = targetBoxes - b;
        const wordsLeft = n - cursor;
        const take = Math.max(1, Math.min(4, Math.ceil(wordsLeft / boxesLeft)));
        rawGroups.push(items.slice(cursor, cursor + take));
        cursor += take;
      }
    }
  }

  const usableW = Math.max(140, stageW - 16);
  const usableH = Math.max(110, stageH - 14);
  const boxCount = rawGroups.length;
  const whiteIndex = boxCount >= 2 ? 1 + ((seed >> 3) % (boxCount - 1)) : -1;
  const baseFontTarget = isLandscape
    ? Math.max(22, Math.min(31, Math.round(Math.min(usableW * 0.056, usableH * 0.125))))
    : Math.max(21, Math.min(29, Math.round(Math.min(usableW * 0.072, usableH * 0.068))));

  const boxes = rawGroups.map((grp, bIdx) => {
    const text = grp.map((w) => w.upper).join(' ');
    const em = estimatePosterWordEm(text);
    const isPunch = grp.length === 1 && (/[!?]/.test(text) || text.length <= 7);
    const isWhite = bIdx === whiteIndex;
    const rawFont = isPunch ? Math.min(isLandscape ? 36 : 34, baseFontTarget + 4) : baseFontTarget;
    const bSeed = hashPosterSeed(`${seedKey}-b-${bIdx}`);
    const tiltDir = (bIdx + (seed & 1)) % 2 === 0 ? -1 : 1;
    const tiltMag = 0.65 + ((bSeed % 12) / 11) * 1.1;
    const tiltDeg = Number((tiltDir * Math.min(1.8, tiltMag)).toFixed(2));
    return {
      index: bIdx,
      text,
      em,
      isPunch,
      isWhite,
      fontSize: rawFont,
      segStart: grp[0].segStart,
      segEnd: grp[grp.length - 1].segEnd,
      tiltDeg,
      bSeed,
    };
  });

  const estimateBoxDims = (box, fontSize) => {
    const padH = Math.max(11, Math.round(fontSize * 0.62));
    const padV = Math.max(7, Math.round(fontSize * 0.34));
    const textW = box.em * fontSize * 1.06;
    const w = Math.ceil(textW + padH * 2 + 12);
    const lineHeight = Math.round(fontSize * 1.12);
    const lines = w > usableW ? Math.ceil(textW / Math.max(80, usableW - padH * 2 - 12)) : 1;
    const clampedW = Math.min(usableW, w);
    const h = Math.ceil(lines * lineHeight + padV * 2 + 12);
    return { w: clampedW, h, padH, padV, lineHeight };
  };

  const baseGap = isLandscape ? Math.max(16, Math.min(24, Math.round(usableW * 0.03))) : 14;
  const rawRows = [];
  let bCursor = 0;
  while (bCursor < boxes.length) {
    const remaining = boxes.length - bCursor;
    const cur = boxes[bCursor];
    const next = boxes[bCursor + 1];
    const third = boxes[bCursor + 2];

    if (
      isLandscape &&
      third &&
      remaining !== 4 &&
      (remaining >= 5 || (remaining === 3 && usableH < 175))
    ) {
      const d1 = estimateBoxDims(cur, cur.fontSize);
      const d2 = estimateBoxDims(next, next.fontSize);
      const d3 = estimateBoxDims(third, third.fontSize);
      if (d1.w + d2.w + d3.w + baseGap * 2 <= usableW * 0.96) {
        rawRows.push([cur, next, third]);
        bCursor += 3;
        continue;
      }
    }

    const canTryPair =
      Boolean(next) &&
      (boxes.length >= 3 || (isLandscape && boxes.length === 2 && usableH < 170));
    const preferSingleFirst =
      !isLandscape && boxes.length === 3 && bCursor === 0 && seed % 2 === 1;
    const preferSingleFirstLand =
      isLandscape && boxes.length === 3 && bCursor === 0 && seed % 2 === 1 && usableH >= 175;
    if (canTryPair && !preferSingleFirst && !preferSingleFirstLand) {
      const d1 = estimateBoxDims(cur, cur.fontSize);
      const d2 = estimateBoxDims(next, next.fontSize);
      if (d1.w + d2.w + baseGap <= usableW * 0.96) {
        rawRows.push([cur, next]);
        bCursor += 2;
        continue;
      }
    }

    rawRows.push([cur]);
    bCursor += 1;
  }

  const rowGapBase = Math.max(10, Math.min(22, Math.round(usableH * 0.048)));

  const computeRowMetrics = (scaleFactor) =>
    rawRows.map((rowBoxes) => {
      const measured = rowBoxes.map((box) => {
        const minF = 20;
        const maxF = box.isPunch ? (isLandscape ? 36 : 34) : isLandscape ? 32 : 31;
        let f = Math.max(minF, Math.min(maxF, Math.round(box.fontSize * scaleFactor)));
        let dims = estimateBoxDims(box, f);
        if (rowBoxes.length === 1 && dims.w >= usableW) {
          const fitF = Math.floor((usableW - 36) / Math.max(1, box.em * 1.08));
          f = Math.max(minF, Math.min(f, fitF));
          dims = estimateBoxDims(box, f);
        }
        return { box, fontSize: f, ...dims };
      });
      if (measured.length >= 2) {
        const gapsTotal = baseGap * (measured.length - 1);
        const sumW = measured.reduce((acc, m) => acc + m.w, 0);
        if (sumW + gapsTotal > usableW) {
          const shrink = (usableW - gapsTotal) / Math.max(1, sumW);
          for (let i = 0; i < measured.length; i++) {
            const f = Math.max(20, Math.floor(measured[i].fontSize * shrink));
            measured[i] = { box: measured[i].box, fontSize: f, ...estimateBoxDims(measured[i].box, f) };
          }
        }
      }
      const rowH = Math.max(...measured.map((m) => m.h));
      return { items: measured, rowH };
    });

  let scaleFactor = 1;
  let metrics = computeRowMetrics(scaleFactor);
  let totalH =
    metrics.reduce((acc, r) => acc + r.rowH, 0) + Math.max(0, metrics.length - 1) * rowGapBase;

  if (totalH > usableH * 0.96 && totalH > 0) {
    scaleFactor = Math.max(0.65, (usableH * 0.94) / totalH);
    metrics = computeRowMetrics(scaleFactor);
    totalH =
      metrics.reduce((acc, r) => acc + r.rowH, 0) + Math.max(0, metrics.length - 1) * rowGapBase;
  }

  const finalRowGap =
    metrics.length > 1
      ? Math.max(8, Math.min(rowGapBase, Math.floor((usableH - metrics.reduce((a, r) => a + r.rowH, 0)) / (metrics.length - 1))))
      : 0;

  const bandOffset = seed % SPIDER_POS_BANDS.length;
  return metrics.map((row, rIdx) => {
    const count = row.items.length;
    if (count >= 2) {
      const sumW = row.items.reduce((acc, m) => acc + m.w, 0);
      const baseContentW = sumW + baseGap * (count - 1);
      const spareW = Math.max(0, usableW - baseContentW);
      const maxGap = isLandscape ? 42 : 24;
      const extraGap = Math.floor((spareW * 0.35) / (count - 1));
      const itemGap = Math.min(maxGap, baseGap + extraGap);
      const rowContentW = sumW + itemGap * (count - 1);
      const remW = Math.max(0, usableW - rowContentW);
      const jitter = (((row.items[0].box.bSeed >> 3) % 9) / 8 - 0.5) * 0.14;
      let anchorRatio = 0.5;
      if (metrics.length > 1) {
        const leanRight = (seed + rIdx) % 2 === 1;
        anchorRatio = (leanRight ? 0.74 : 0.24) + jitter;
      } else {
        anchorRatio = 0.5 + jitter * 0.4;
      }
      anchorRatio = Math.max(0.04, Math.min(0.96, anchorRatio));
      const rowOffsetLeft = Math.round(remW * anchorRatio);
      const staggerParity = (seed + rIdx) % 2;

      return {
        isMulti: true,
        rowOffsetLeft,
        itemGap,
        marginBottom: rIdx === metrics.length - 1 ? 0 : finalRowGap,
        items: row.items.map((m, i) => ({
          ...m.box,
          fontSize: m.fontSize,
          lineHeight: m.lineHeight,
          padH: m.padH,
          padV: m.padV,
          maxWidth: Math.max(96, Math.min(usableW - rowOffsetLeft, m.w + 12)),
          offsetTop: (i + staggerParity) % 2 === 1 ? (count === 3 && i === 1 ? 9 : 7) : 0,
        })),
      };
    }

    const m = row.items[0];
    const isCenteredSingle = metrics.length === 1;
    const spareW = Math.max(0, usableW - m.w);
    const jitter = (((m.box.bSeed >> 4) % 10) / 9 - 0.5) * 0.14;
    let posRatio = 0.5;
    if (metrics.length === 2) {
      const leanRight = (seed + rIdx) % 2 === 1;
      posRatio = (leanRight ? 0.76 : 0.22) + jitter;
    } else if (metrics.length >= 3) {
      const baseBand = SPIDER_POS_BANDS[(rIdx + bandOffset) % SPIDER_POS_BANDS.length];
      posRatio = baseBand + jitter;
    }
    posRatio = Math.max(0.03, Math.min(0.94, posRatio));
    const marginLeft = isCenteredSingle ? 0 : Math.round(spareW * posRatio);
    return {
      isMulti: false,
      isCentered: isCenteredSingle,
      marginLeft,
      marginBottom: rIdx === metrics.length - 1 ? 0 : finalRowGap,
      items: [
        {
          ...m.box,
          fontSize: m.fontSize,
          lineHeight: m.lineHeight,
          padH: m.padH,
          padV: m.padV,
          maxWidth: isCenteredSingle ? usableW : Math.max(120, usableW - marginLeft),
          offsetTop: 0,
        },
      ],
    };
  });
};

const SpiderComicBox = React.memo(function SpiderComicBox({
  boxIndex,
  text,
  segStart,
  segEnd,
  totalSpanMs,
  lineProgress,
  isWhite,
  fontSize,
  lineHeight,
  padH,
  padV,
  tiltDeg,
  maxWidth,
  offsetTop,
  marginLeft = 0,
}) {
  const s0 = Math.max(0, Math.min(0.94, segStart));
  const safeTotalMs = Math.max(200, totalSpanMs || 1000);
  const rawPop = Math.max(0.014, 140 / safeTotalMs);
  const popDur = Math.min(rawPop, Math.max(0.014, (1 - s0) * 0.85));
  const pOp = s0 + popDur * 0.42;
  const pPeak = s0 + popDur * 0.62;
  const pSettle = Math.min(0.996, s0 + popDur);

  const gSpan = Math.min(pSettle - s0, Math.max(0.01, 105 / safeTotalMs));
  const g1 = s0 + gSpan * 0.24;
  const g2 = s0 + gSpan * 0.56;
  const g3 = s0 + gSpan;
  const glitchDir = (boxIndex || 0) % 2 === 0 ? 1 : -1;

  const opacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, pOp, 1],
        outputRange: [0, 1, 1],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, pOp]
  );

  const scale = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, pPeak, pSettle],
        outputRange: [0.88, 1.02, 1],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, pPeak, pSettle]
  );

  const translateY = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, pSettle],
        outputRange: [6, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, pSettle]
  );

  const glitchX = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [glitchDir * 3.5, -glitchDir * 2.2, glitchDir * 0.9, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3, glitchDir]
  );

  const cyanOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [0, 0.34, 0.14, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3]
  );

  const cyanX = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [-glitchDir * 5, -glitchDir * 3.5, -glitchDir * 1, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3, glitchDir]
  );

  const cyanY = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [-1.5, -1, 0, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3]
  );

  const crimsonOpacity = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [0, 0.32, 0.12, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3]
  );

  const crimsonX = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [glitchDir * 5, glitchDir * 3.5, glitchDir * 1, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3, glitchDir]
  );

  const crimsonY = useMemo(
    () =>
      lineProgress.interpolate({
        inputRange: [s0, g1, g2, g3],
        outputRange: [1.5, 1, 0, 0],
        extrapolate: 'clamp',
      }),
    [lineProgress, s0, g1, g2, g3]
  );

  const [boxFrame, setBoxFrame] = useState(null);
  const handleBoxLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const { x, y, width, height } = layout;
    if (
      Number.isFinite(x) &&
      Number.isFinite(y) &&
      Number.isFinite(width) &&
      Number.isFinite(height) &&
      width > 0 &&
      height > 0
    ) {
      setBoxFrame((prev) =>
        prev &&
        Math.abs(prev.x - x) < 0.5 &&
        Math.abs(prev.y - y) < 0.5 &&
        Math.abs(prev.w - width) < 0.5 &&
        Math.abs(prev.h - height) < 0.5
          ? prev
          : { x, y, w: width, h: height }
      );
    }
  }, []);

  const frameOverlayStyle = boxFrame
    ? {
        position: 'absolute',
        left: boxFrame.x,
        top: boxFrame.y,
        width: boxFrame.w,
        height: boxFrame.h,
      }
    : StyleSheet.absoluteFill;

  const rotateStr = `${tiltDeg}deg`;

  return (
    <Animated.View
      style={{
        position: 'relative',
        alignSelf: 'flex-start',
        maxWidth,
        marginTop: offsetTop,
        marginLeft,
        opacity,
        transform: [{ translateX: glitchX }, { translateY }, { scale }, { rotate: rotateStr }],
      }}
    >
      <View
        pointerEvents="none"
        style={[
          frameOverlayStyle,
          {
            backgroundColor: '#000000',
            borderRadius: 3,
            transform: [{ translateX: -7 }, { translateY: 7 }],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          frameOverlayStyle,
          {
            borderRadius: 3,
            borderWidth: 2,
            borderColor: '#00E5FF',
            backgroundColor: 'rgba(0,229,255,0.22)',
            opacity: cyanOpacity,
            transform: [{ translateX: cyanX }, { translateY: cyanY }],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          frameOverlayStyle,
          {
            borderRadius: 3,
            borderWidth: 2,
            borderColor: '#FF1744',
            backgroundColor: 'rgba(255,23,68,0.22)',
            opacity: crimsonOpacity,
            transform: [{ translateX: crimsonX }, { translateY: crimsonY }],
          },
        ]}
      />
      <View
        onLayout={handleBoxLayout}
        style={{
          alignSelf: 'flex-start',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isWhite ? '#FFFFFF' : '#FFE600',
          borderWidth: 3,
          borderColor: '#000000',
          borderRadius: 3,
          paddingHorizontal: padH,
          paddingVertical: padV,
          overflow: 'hidden',
        }}
      >
        <SpiderHalftoneOverlay
          dotColor={isWhite ? '#000000' : '#E59A00'}
          dotOpacity={isWhite ? 0.08 : 0.28}
          cellSize={8}
          dotRadius={isWhite ? 1.25 : 1.4}
          vignette={!isWhite}
        />
        <Text
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.78}
          style={{
            fontSize,
            lineHeight,
            fontWeight: '900',
            fontStyle: 'italic',
            letterSpacing: -0.4,
            textAlign: 'center',
            color: '#000000',
            paddingHorizontal: 2,
          }}
        >
          {text}
        </Text>
      </View>
    </Animated.View>
  );
});

const FullscreenSpiderPoster = React.memo(function FullscreenSpiderPoster({
  timings,
  lineIdentity,
  isPlaying,
  syncPosition,
  syncFetchedAt,
  getNowPosMs,
  stageWidth,
  stageHeight,
  isLandscape,
  songHasTurkish = false,
}) {
  const lineProgress = useRef(new Animated.Value(0)).current;
  const stageGlitch = useRef(new Animated.Value(0)).current;
  const lastGlitchIdentityRef = useRef('');
  const activeLineAnimRef = useRef(null);
  const animRef = useRef({
    running: false,
    identity: '',
    baseP: 0,
    startedAt: 0,
    durationMs: 0,
  });

  useEffect(() => {
    if (!isPlaying) {
      stageGlitch.stopAnimation();
      stageGlitch.setValue(0);
      return undefined;
    }
    if (lastGlitchIdentityRef.current === lineIdentity) {
      return undefined;
    }
    lastGlitchIdentityRef.current = lineIdentity;
    stageGlitch.stopAnimation();
    stageGlitch.setValue(1);
    const kick = Animated.timing(stageGlitch, {
      toValue: 0,
      duration: 110,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    kick.start();
    return () => {
      kick.stop();
      stageGlitch.setValue(0);
    };
  }, [lineIdentity, isPlaying, stageGlitch]);

  const stageGlitchDir = useMemo(() => (hashPosterSeed(lineIdentity) % 2 === 0 ? 1 : -1), [lineIdentity]);
  const stageGlitchX = useMemo(
    () =>
      stageGlitch.interpolate({
        inputRange: [0, 0.35, 0.7, 1],
        outputRange: [0, -stageGlitchDir * 1.5, stageGlitchDir * 3, -stageGlitchDir * 2],
        extrapolate: 'clamp',
      }),
    [stageGlitch, stageGlitchDir]
  );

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

    if (!isPlaying) {
      let frozenP = expectedP;
      if (sameLine) {
        const curP = getCurrentLineP(now);
        const curMs = getCurrentLineMs(now);
        if (cur.running || Math.abs(expectedMs - curMs) <= 120) {
          frozenP = curP;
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
    if (sameLine && !cur.running && preDelayMs === 0) {
      const curMs = timings.spanStartMs + cur.baseP * timings.totalSpanMs;
      if (Math.abs(expectedMs - curMs) <= 120) {
        p0 = cur.baseP;
      }
    }

    if (activeLineAnimRef.current) {
      activeLineAnimRef.current.stop();
      activeLineAnimRef.current = null;
    }
    lineProgress.stopAnimation();
    lineProgress.setValue(p0);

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
      stageGlitch.stopAnimation();
    },
    [lineProgress, stageGlitch]
  );

  const rows = useMemo(
    () => buildSpiderComicLayout(timings.words, stageWidth, stageHeight, lineIdentity, isLandscape, songHasTurkish),
    [timings.words, stageWidth, stageHeight, lineIdentity, isLandscape, songHasTurkish]
  );

  return (
    <Animated.View
      style={{
        flex: 1,
        width: '100%',
        paddingLeft: 10,
        paddingRight: 6,
        paddingTop: 4,
        paddingBottom: 10,
        justifyContent: 'center',
        overflow: 'visible',
        transform: [{ translateX: stageGlitchX }],
      }}
    >
      {rows.map((row, rIdx) => {
        if (row.isMulti) {
          return (
            <View
              key={`${lineIdentity}-srow-${rIdx}`}
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                paddingLeft: row.rowOffsetLeft,
                marginBottom: row.marginBottom,
                overflow: 'visible',
              }}
            >
              {row.items.map((item, idxInRow) => (
                <SpiderComicBox
                  key={`${lineIdentity}-sb-${item.index}`}
                  boxIndex={item.index}
                  text={item.text}
                  segStart={item.segStart}
                  segEnd={item.segEnd}
                  totalSpanMs={timings.totalSpanMs}
                  lineProgress={lineProgress}
                  isWhite={item.isWhite}
                  fontSize={item.fontSize}
                  lineHeight={item.lineHeight}
                  padH={item.padH}
                  padV={item.padV}
                  tiltDeg={item.tiltDeg}
                  maxWidth={item.maxWidth}
                  offsetTop={item.offsetTop}
                  marginLeft={idxInRow === 0 ? 0 : row.itemGap}
                />
              ))}
            </View>
          );
        }
        const item = row.items[0];
        return (
          <View
            key={`${lineIdentity}-srow-${rIdx}`}
            style={{
              alignSelf: row.isCentered ? 'center' : 'flex-start',
              marginLeft: row.isCentered ? 3 : row.marginLeft,
              marginBottom: row.marginBottom,
              overflow: 'visible',
            }}
          >
            <SpiderComicBox
              key={`${lineIdentity}-sb-${item.index}`}
              boxIndex={item.index}
              text={item.text}
              segStart={item.segStart}
              segEnd={item.segEnd}
              totalSpanMs={timings.totalSpanMs}
              lineProgress={lineProgress}
              isWhite={item.isWhite}
              fontSize={item.fontSize}
              lineHeight={item.lineHeight}
              padH={item.padH}
              padV={item.padV}
              tiltDeg={item.tiltDeg}
              maxWidth={item.maxWidth}
              offsetTop={item.offsetTop}
            />
          </View>
        );
      })}
    </Animated.View>
  );
});

const resolveLineSeekTime = (lines, lineIdx) => {
  if (!Array.isArray(lines) || !lines.length || lineIdx < 0 || lineIdx >= lines.length) return null;
  const extractTime = (entry) => {
    if (!entry) return null;
    if (typeof entry.t === 'number' && Number.isFinite(entry.t) && entry.t >= 0) {
      return entry.t;
    }
    if (Array.isArray(entry.words) && entry.words.length > 0) {
      const first = entry.words[0];
      if (first) {
        if (typeof first.startMs === 'number' && Number.isFinite(first.startMs) && first.startMs >= 0) {
          return first.startMs / 1000;
        }
        if (typeof first.t === 'number' && Number.isFinite(first.t) && first.t >= 0) {
          return first.t;
        }
        if (typeof first.start === 'number' && Number.isFinite(first.start) && first.start >= 0) {
          return first.start;
        }
      }
    }
    return null;
  };
  const direct = extractTime(lines[lineIdx]);
  if (direct !== null) return direct;
  for (let offset = 1; offset < lines.length; offset++) {
    const prevT = lineIdx - offset >= 0 ? extractTime(lines[lineIdx - offset]) : null;
    if (prevT !== null) return prevT;
    const nextT = lineIdx + offset < lines.length ? extractTime(lines[lineIdx + offset]) : null;
    if (nextT !== null) return nextT;
  }
  return null;
};

const findActiveLineIdx = (lines, posSec) => {
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t <= posSec + 0.05) active = i;
    else break;
  }
  return active;
};

const FullscreenInactiveLyricLine = React.memo(function FullscreenInactiveLyricLine({
  line,
  lineIdx,
  passed,
  lineSeekable,
  sideFont,
  sideLineHeight,
  glassOn,
  isLight,
  linePressHighlight,
  lyricSideStyle,
  inactivePadH,
  onPressIn,
  onSeekLine,
  onLineLayout,
}) {
  const handlePress = useCallback(() => {
    onSeekLine(line, lineIdx);
  }, [onSeekLine, line, lineIdx]);

  const handleLayout = useCallback(
    (event) => {
      onLineLayout(lineIdx, event.nativeEvent.layout.y);
    },
    [onLineLayout, lineIdx]
  );

  const lineText = line.text || '♪';
  const lineA11yLabel = `Satıra atla: ${line.text || 'Müzik'}`;
  const baseOpacity = glassOn ? (passed ? 0.78 : 0.36) : passed ? 0.8 : 0.38;

  return (
    <Pressable
      disabled={!lineSeekable}
      onPressIn={onPressIn}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={lineA11yLabel}
      onLayout={handleLayout}
      style={({ pressed }) => [
        {
          alignSelf: 'stretch',
          overflow: 'visible',
          borderRadius: glassOn ? 12 : 10,
          backgroundColor: pressed && lineSeekable ? linePressHighlight : 'transparent',
          paddingHorizontal: inactivePadH,
          marginHorizontal: -inactivePadH,
          paddingVertical: glassOn ? 10 : 8,
          marginVertical: glassOn ? -2 : 0,
        },
      ]}
    >
      {({ pressed }) => (
        <Text
          style={[
            lyricSideStyle,
            {
              fontSize: sideFont,
              lineHeight: sideLineHeight,
              opacity: pressed && lineSeekable ? 0.94 : baseOpacity,
              fontWeight: '500',
              textAlign: 'left',
              width: '100%',
            },
            glassOn && {
              color: isLight ? '#0F172A' : '#FFFFFF',
            },
          ]}
        >
          {lineText}
        </Text>
      )}
    </Pressable>
  );
});

const FullscreenLyricsFades = React.memo(function FullscreenLyricsFades({
  isLight,
  fsTopPad,
  bottomFadeH,
}) {
  const fadeTopColors = useMemo(
    () =>
      isLight
        ? ['rgba(243,245,248,0.96)', 'rgba(243,245,248,0.68)', 'rgba(243,245,248,0.22)', 'rgba(243,245,248,0)']
        : ['rgba(13,17,29,0.96)', 'rgba(13,17,29,0.68)', 'rgba(13,17,29,0.22)', 'rgba(13,17,29,0)'],
    [isLight]
  );
  const fadeBottomColors = useMemo(
    () =>
      isLight
        ? ['rgba(243,245,248,0)', 'rgba(243,245,248,0.28)', 'rgba(243,245,248,0.76)', 'rgba(243,245,248,0.96)']
        : ['rgba(13,17,29,0)', 'rgba(13,17,29,0.28)', 'rgba(13,17,29,0.76)', 'rgba(13,17,29,0.96)'],
    [isLight]
  );

  return (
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
          height: bottomFadeH,
          zIndex: 1,
        }}
      />
    </>
  );
});

const FullscreenLyricsControls = React.memo(function FullscreenLyricsControls({
  topOffset,
  rightOffset,
  glassOn,
  isLight,
  accentColor,
  cardColor,
  hairlineColor,
  textColor,
  titleColor,
  showSyncBtn,
  showAnimStyleBtn,
  showCloseBtn,
  animIconName,
  animA11yLabel,
  isAnimAccentActive,
  layoutIconName,
  layoutA11yLabel,
  isLayoutAccentActive,
  onSync,
  onCycleAnimMode,
  onToggleLayout,
  onClose,
}) {
  const glassShadow = isLight
    ? {
        shadowColor: '#0F172A',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 5,
      }
    : GLASS.control.shadow;
  const glassPillBg = isLight ? 'rgba(255,255,255,0.72)' : 'rgba(20,26,42,0.72)';

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: topOffset,
        right: rightOffset,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 4,
      }}
    >
      {showSyncBtn &&
        (glassOn ? (
          <View
            style={[
              {
                borderRadius: 999,
                marginRight: 8,
                backgroundColor: glassPillBg,
              },
              glassShadow,
            ]}
          >
            <View style={{ borderRadius: 999, overflow: 'hidden' }}>
              <LiquidGlassOverlay radius={999} isDark={!isLight} variant="pill" />
              <Pressable
                onPress={onSync}
                accessibilityRole="button"
                accessibilityLabel="Çalan şarkı sözüne eşitle"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                }}
              >
                <Ionicons name="sync-outline" size={17} color={accentColor} />
                <Text style={{ color: isLight ? '#0F172A' : '#FFFFFF', fontSize: 13, fontWeight: '700', marginLeft: 6 }}>
                  Eşitle
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={onSync}
            accessibilityRole="button"
            accessibilityLabel="Çalan şarkı sözüne eşitle"
            style={{
              elevation: 2,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 10,
              marginRight: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: hairlineColor,
              backgroundColor: cardColor,
            }}
          >
            <Ionicons name="sync-outline" size={17} color={accentColor} />
            <Text style={{ color: textColor, fontSize: 13, fontWeight: '700', marginLeft: 6 }}>Eşitle</Text>
          </Pressable>
        ))}
      {showAnimStyleBtn ? (
        glassOn ? (
          <View
            style={[
              {
                width: 36,
                height: 36,
                borderRadius: 999,
                marginRight: 8,
                backgroundColor: glassPillBg,
              },
              glassShadow,
            ]}
          >
            <Pressable
              onPress={onCycleAnimMode}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel={animA11yLabel}
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LiquidGlassCircleOverlay
                size={36}
                isDark={!isLight}
                accentColor={isAnimAccentActive ? accentColor : undefined}
                active={isAnimAccentActive}
              />
              <Ionicons
                name={animIconName}
                size={17}
                color={isAnimAccentActive ? accentColor : isLight ? '#0F172A' : '#FFFFFF'}
              />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={onCycleAnimMode}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={animA11yLabel}
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              marginRight: 8,
              alignItems: 'center',
              justifyContent: 'center',
              elevation: 2,
              borderWidth: 1,
              borderColor: isAnimAccentActive ? accentColor : hairlineColor,
              backgroundColor: cardColor,
            }}
          >
            <Ionicons name={animIconName} size={17} color={accentColor} />
          </Pressable>
        )
      ) : null}
      {glassOn ? (
        <View
          style={[
            {
              width: 36,
              height: 36,
              borderRadius: 999,
              marginRight: showCloseBtn ? 8 : 0,
              backgroundColor: glassPillBg,
            },
            glassShadow,
          ]}
        >
          <Pressable
            onPress={onToggleLayout}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={layoutA11yLabel}
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <LiquidGlassCircleOverlay
              size={36}
              isDark={!isLight}
              accentColor={isLayoutAccentActive ? accentColor : undefined}
              active={isLayoutAccentActive}
            />
            <Ionicons
              name={layoutIconName}
              size={17}
              color={isLayoutAccentActive ? accentColor : isLight ? '#0F172A' : '#FFFFFF'}
            />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={onToggleLayout}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel={layoutA11yLabel}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            marginRight: showCloseBtn ? 8 : 0,
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 2,
            borderWidth: 1,
            borderColor: isLayoutAccentActive ? accentColor : hairlineColor,
            backgroundColor: cardColor,
          }}
        >
          <Ionicons name={layoutIconName} size={17} color={accentColor} />
        </Pressable>
      )}
      {showCloseBtn ? (
        glassOn ? (
          <View
            style={[
              {
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: glassPillBg,
              },
              glassShadow,
            ]}
          >
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Tam ekran şarkı sözlerini kapat"
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LiquidGlassCircleOverlay size={36} isDark={!isLight} />
              <Ionicons name="close" size={18} color={isLight ? '#0F172A' : '#FFFFFF'} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Tam ekran şarkı sözlerini kapat"
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              elevation: 2,
              borderWidth: 1,
              borderColor: hairlineColor,
              backgroundColor: cardColor,
            }}
          >
            <Ionicons name="close" size={18} color={titleColor || textColor} />
          </Pressable>
        )
      ) : null}
    </View>
  );
});

export const LyricsBox = React.memo(function LyricsBox({
  lyrics, position = 0, fetchedAt = 0, isPlaying = false, trackKey, fullscreen = false, bottomPadding = 110, rightPadding = 0, isLandscape = false, onClose, onPress, onSeekLine, onSeek,
}) {
  const { C, ACCENT, s, id: themeId, shape, soundShape, classicUi, isLight, hapticsEnabled } = useTheme();
  const hapticsOn = hapticsEnabled !== false;
  const isSpiderTheme = Boolean(
    shape?.skin === 'spider' ||
    soundShape?.skin === 'spider' ||
    shape?.fx === 'spider' ||
    soundShape?.fx === 'spider' ||
    (typeof themeId === 'string' && themeId.toLowerCase().includes('spider'))
  );
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const r = useResponsive();
  const [localTick, setLocalTick] = useState(0);
  const [showLyricsSync, setShowLyricsSync] = useState(false);
  const showLyricsSyncRef = useRef(false);
  const updateShowLyricsSync = useCallback((nextVal) => {
    if (showLyricsSyncRef.current !== nextVal) {
      showLyricsSyncRef.current = nextVal;
      setShowLyricsSync(nextVal);
    }
  }, []);
  const [spiderStageSize, setSpiderStageSize] = useState({ w: 0, h: 0, orientation: r.orientation });
  const orientationRef = useRef(r.orientation);
  orientationRef.current = r.orientation;
  const stageWRef = useRef(r.width);
  stageWRef.current = r.width;
  const stageHRef = useRef(r.height);
  stageHRef.current = r.height;
  const isTabletRef = useRef(r.isTablet);
  isTabletRef.current = r.isTablet;
  const prevOrientationRef = useRef(r.orientation);
  const lyricsOffsetsOrientationRef = useRef(r.orientation);
  const [fullscreenLayout, setFullscreenLayout] = useState(() => persistedFullscreenLayout);
  const [listAnimMode, setListAnimMode] = useState(() => persistedListAnimMode);
  const [posterAnimMode, setPosterAnimMode] = useState(() => persistedPosterAnimMode);
  const isPosterMode = fullscreenLayout === 'poster';
  const isSpiderPoster = isSpiderTheme && isPosterMode;
  const isStoryMode = listAnimMode === 'story';
  const handleSpiderStageLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nw = Math.round(layout.width);
    const nh = Math.round(layout.height);
    if (!Number.isFinite(nw) || !Number.isFinite(nh) || nw <= 40 || nh <= 40) return;
    if (nw > stageWRef.current + 2 || nh > stageHRef.current + 2) return;
    const curOrientation = orientationRef.current;
    if (!isTabletRef.current && isStaleOrientationLayout(nw, nh, curOrientation === 'landscape', 4)) {
      return;
    }
    setSpiderStageSize((prev) => {
      if (prev.orientation === curOrientation && !shouldUpdateLayoutSize(prev, { w: nw, h: nh }, 2)) {
        return prev;
      }
      return { w: nw, h: nh, orientation: curOrientation };
    });
  }, []);
  const toggleFullscreenLayout = useCallback(() => {
    setFullscreenLayout((prev) => {
      const next = prev === 'list' ? 'poster' : 'list';
      persistedFullscreenLayout = next;
      return next;
    });
  }, []);
  const cycleAnimMode = useCallback(() => {
    if (fullscreenLayout === 'poster') {
      setPosterAnimMode((prev) => {
        const next = prev === 'choreo' ? 'curtain' : prev === 'curtain' ? 'slam' : 'choreo';
        persistedPosterAnimMode = next;
        return next;
      });
    } else {
      setListAnimMode((prev) => {
        const next = prev === 'karaoke' ? 'story' : 'karaoke';
        persistedListAnimMode = next;
        return next;
      });
    }
  }, [fullscreenLayout]);
  const prevPosterModeRef = useRef(isPosterMode);
  const idxRef = useRef(-1);
  const clockKey = trackKey || (lyrics && lyrics.key);
  const incomingPos = (position || 0) + (isPlaying && fetchedAt ? Math.max(0, (Date.now() - fetchedAt) / 1000) : 0);
  const positionClock = useRef({ pos: incomingPos, inputPos: position, fetchedAt, at: Date.now(), key: clockKey, isPlaying });
  const lyricsScrollRef = useRef(null);
  const lyricsLineOffsets = useRef([]);
  const lyricsViewportHeight = useRef(0);
  const lyricsContentHeightRef = useRef(0);
  const currentScrollYRef = useRef(0);
  const lastScrollAtRef = useRef(0);
  const hasInitialScrolledRef = useRef(false);
  const scheduleScrollRafRef = useRef(null);
  const queuedScrollReqRef = useRef(null);
  const pendingLyricsScroll = useRef(null);
  const userLyricsScroll = useRef(false);
  const lyricsTouchStart = useRef(null);
  const lyricsTouchMoved = useRef(false);
  const seekHoldUntilRef = useRef(0);

  const cancelScheduledLyricsScroll = useCallback(() => {
    if (scheduleScrollRafRef.current !== null) {
      cancelAnimationFrame(scheduleScrollRafRef.current);
      scheduleScrollRafRef.current = null;
    }
    queuedScrollReqRef.current = null;
  }, []);

  useEffect(
    () => () => {
      cancelScheduledLyricsScroll();
    },
    [cancelScheduledLyricsScroll]
  );

  useEffect(() => {
    cancelScheduledLyricsScroll();
    lyricsLineOffsets.current = [];
    hasInitialScrolledRef.current = false;
    pendingLyricsScroll.current = null;
    currentScrollYRef.current = 0;
    lastScrollAtRef.current = 0;
    lyricsContentHeightRef.current = 0;
    seekHoldUntilRef.current = 0;
  }, [clockKey, cancelScheduledLyricsScroll]);

  useEffect(() => {
    cancelScheduledLyricsScroll();
    hasInitialScrolledRef.current = false;
    if (!fullscreen) {
      userLyricsScroll.current = false;
      updateShowLyricsSync(false);
      pendingLyricsScroll.current = null;
      seekHoldUntilRef.current = 0;
    }
  }, [fullscreen, cancelScheduledLyricsScroll, updateShowLyricsSync]);

  useEffect(
    () => () => {
      lyricsTouchStart.current = null;
      lyricsTouchMoved.current = false;
      cancelScheduledLyricsScroll();
    },
    [cancelScheduledLyricsScroll]
  );

  const clockNow = Date.now();
  const clock = positionClock.current;
  const seekHoldActive = clock.key === clockKey && clockNow < seekHoldUntilRef.current;
  if (clock.key !== clockKey) {
    seekHoldUntilRef.current = 0;
    positionClock.current = { pos: incomingPos, inputPos: position, fetchedAt, at: clockNow, key: clockKey, isPlaying };
  } else if (seekHoldActive) {
    const expectedPos = clock.pos + (clock.isPlaying ? (clockNow - clock.at) / 1000 : 0);
    if (clock.isPlaying !== isPlaying) {
      positionClock.current = {
        pos: expectedPos,
        inputPos: position,
        fetchedAt,
        at: clockNow,
        key: clockKey,
        isPlaying,
      };
    } else if (
      (clock.inputPos !== position || clock.fetchedAt !== fetchedAt) &&
      Math.abs(incomingPos - expectedPos) <= 1.2
    ) {
      seekHoldUntilRef.current = 0;
      positionClock.current = {
        pos: incomingPos,
        inputPos: position,
        fetchedAt,
        at: clockNow,
        key: clockKey,
        isPlaying,
      };
    }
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

  const getNowPosMs = useCallback(() => {
    const c = positionClock.current;
    const sec = c.isPlaying ? c.pos + Math.max(0, Date.now() - c.at) / 1000 : c.pos;
    return sec * 1000;
  }, []);

  const displayPos = isPlaying
    ? positionClock.current.pos + Math.max(0, clockNow - positionClock.current.at) / 1000
    : positionClock.current.pos;

  const lines = useMemo(
    () => (lyrics && lyrics.status === 'ok' && Array.isArray(lyrics.lines) ? lyrics.lines : []),
    [lyrics]
  );
  const lineSeekableFlags = useMemo(
    () => lines.map((_, i) => resolveLineSeekTime(lines, i) !== null),
    [lines]
  );
  const songHasTurkish = useMemo(() => {
    if (!lines.length) return false;
    for (let i = 0; i < lines.length; i++) {
      if (TURKISH_UNIQUE_RE.test(String((lines[i] && lines[i].text) || ''))) return true;
    }
    return false;
  }, [lines]);
  const idx = findActiveLineIdx(lines, displayPos);
  idxRef.current = idx;

  useEffect(() => {
    if (!isPlaying || !lines.length) return undefined;
    let alive = true;
    let timer = null;
    const scheduleNext = () => {
      if (!alive) return;
      const nowSec = getNowPosMs() / 1000;
      const cur = findActiveLineIdx(lines, nowSec);
      if (cur !== idxRef.current) {
        setLocalTick((tick) => tick + 1);
        return;
      }
      const nextLine = lines[cur + 1];
      if (!nextLine || typeof nextLine.t !== 'number' || !Number.isFinite(nextLine.t)) {
        return;
      }
      const waitMs = Math.max(16, Math.min(30000, Math.ceil((nextLine.t - 0.05 - nowSec) * 1000) + 8));
      timer = setTimeout(scheduleNext, waitMs);
    };
    scheduleNext();
    return () => {
      alive = false;
      if (timer !== null) clearTimeout(timer);
    };
  }, [isPlaying, lines, idx, position, fetchedAt, clockKey, localTick, getNowPosMs]);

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

  const renderFullscreenActiveLine = (activeFont, activeLineHeight) => {
    if (isStoryMode) {
      return (
        <FullscreenStoryLine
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
          textColor={C.text}
        />
      );
    }
    return (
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
  };

  useLayoutEffect(() => {
    if (prevOrientationRef.current === r.orientation) return;
    prevOrientationRef.current = r.orientation;
    lyricsOffsetsOrientationRef.current = r.orientation;
    cancelScheduledLyricsScroll();
    lyricsLineOffsets.current = [];
    lyricsViewportHeight.current = 0;
    lyricsContentHeightRef.current = 0;
    hasInitialScrolledRef.current = false;
    lastScrollAtRef.current = 0;
    if (fullscreen && !isPosterMode && !userLyricsScroll.current) {
      pendingLyricsScroll.current = idxRef.current >= 0 ? idxRef.current : 0;
    } else {
      pendingLyricsScroll.current = null;
    }
  }, [r.orientation, fullscreen, isPosterMode, cancelScheduledLyricsScroll]);

  const isLand = r.isLandscape;
  const stageW = r.width;
  const stageH = r.height;
  const edgeInsets = r.edgeInsets || getEdgeInsets(r.insets, isLand, !r.isTablet);
  const effTopInset = edgeInsets.top;
  const effLeftInset = edgeInsets.left;
  const effRightInset = edgeInsets.right;
  const effBottomInset = edgeInsets.bottom;
  const effRightPad = isLand ? Math.max(0, rightPadding || 0) : 0;
  const effBottomPad = Math.max(bottomPadding || 0, effBottomInset);
  const fsTopPad = Math.max(12, effTopInset + 6);

  const clampScrollY = useCallback((rawY) => {
    const floored = Math.max(0, rawY);
    if (lyricsContentHeightRef.current > 0 && lyricsViewportHeight.current > 0) {
      const maxScrollY = Math.max(0, lyricsContentHeightRef.current - lyricsViewportHeight.current);
      return Math.min(maxScrollY, floored);
    }
    return floored;
  }, []);

  const scrollToLyricsLine = useCallback(
    (lineIndex, animated = true) => {
      const targetIndex = Math.max(0, Math.min(lines.length - 1, lineIndex));
      const lineY = lyricsLineOffsets.current[targetIndex];
      if (!Number.isFinite(lineY) || lyricsViewportHeight.current <= 0) {
        pendingLyricsScroll.current = targetIndex;
        return;
      }
      pendingLyricsScroll.current = null;
      const rawTargetY = glassOn
        ? lineY - (fsTopPad + Math.max(0, (Math.max(120, lyricsViewportHeight.current - fsTopPad - effBottomPad) - 60) / 2))
        : lineY - Math.max(0, (lyricsViewportHeight.current - 60) / 2);
      const targetY = clampScrollY(rawTargetY);
      const shouldAnimate = Boolean(animated && hasInitialScrolledRef.current);
      if (hasInitialScrolledRef.current && Math.abs(targetY - currentScrollYRef.current) < 2) {
        return;
      }
      currentScrollYRef.current = targetY;
      lastScrollAtRef.current = Date.now();
      hasInitialScrolledRef.current = true;
      if (lyricsScrollRef.current) {
        lyricsScrollRef.current.scrollTo({ y: targetY, animated: shouldAnimate });
      }
    },
    [lines.length, glassOn, fsTopPad, effBottomPad, clampScrollY]
  );

  const scheduleLyricsScroll = useCallback(
    (lineIndex, animated) => {
      const prev = queuedScrollReqRef.current;
      const resolvedAnimated =
        typeof animated === 'boolean'
          ? prev && prev.lineIndex === lineIndex && prev.animated === true && animated === false
            ? true
            : animated
          : prev && prev.lineIndex === lineIndex && typeof prev.animated === 'boolean'
            ? prev.animated
            : undefined;
      queuedScrollReqRef.current = { lineIndex, animated: resolvedAnimated };
      if (scheduleScrollRafRef.current !== null) return;
      scheduleScrollRafRef.current = requestAnimationFrame(() => {
        scheduleScrollRafRef.current = null;
        const req = queuedScrollReqRef.current;
        queuedScrollReqRef.current = null;
        if (!req) return;
        const shouldAnimate =
          typeof req.animated === 'boolean' ? req.animated : hasInitialScrolledRef.current;
        scrollToLyricsLine(req.lineIndex, shouldAnimate);
      });
    },
    [scrollToLyricsLine]
  );

  const syncLyricsToPlayback = useCallback(() => {
    userLyricsScroll.current = false;
    updateShowLyricsSync(false);
    scheduleLyricsScroll(Math.max(0, idxRef.current), true);
  }, [scheduleLyricsScroll, updateShowLyricsSync]);

  const seekCtxRef = useRef({ lines, position, fetchedAt, isPlaying, clockKey, onSeekLine, onSeek, hapticsOn });
  seekCtxRef.current = { lines, position, fetchedAt, isPlaying, clockKey, onSeekLine, onSeek, hapticsOn };

  const handleSeekLine = useCallback(
    (line, lineIdx) => {
      if (lyricsTouchMoved.current) return;
      const ctx = seekCtxRef.current;
      const targetSec = resolveLineSeekTime(ctx.lines, lineIdx);
      if (targetSec === null) return;
      const now = Date.now();
      positionClock.current = {
        pos: targetSec,
        inputPos: ctx.position,
        fetchedAt: ctx.fetchedAt,
        at: now,
        key: ctx.clockKey,
        isPlaying: ctx.isPlaying,
      };
      seekHoldUntilRef.current = now + 2400;
      userLyricsScroll.current = false;
      updateShowLyricsSync(false);
      setLocalTick((tick) => tick + 1);
      scheduleLyricsScroll(lineIdx, true);
      if (ctx.hapticsOn) {
        try {
          Haptics.selectionAsync().catch(() => {});
        } catch {}
      }
      if (typeof ctx.onSeekLine === 'function') {
        ctx.onSeekLine(targetSec, line, lineIdx);
      } else if (typeof ctx.onSeek === 'function') {
        ctx.onSeek(targetSec);
      } else {
        fetchJson(`/seek?pos=${targetSec.toFixed(1)}`, { timeout: 2500 }).catch(() => {});
      }
    },
    [scheduleLyricsScroll, updateShowLyricsSync]
  );

  const handleLinePressIn = useCallback(() => {
    lyricsTouchMoved.current = false;
  }, []);

  const handleInactiveLineLayout = useCallback(
    (lineIdx, y) => {
      if (!Number.isFinite(y) || lyricsOffsetsOrientationRef.current !== orientationRef.current) return;
      lyricsLineOffsets.current[lineIdx] = y;
      if (
        lineIdx === pendingLyricsScroll.current &&
        !userLyricsScroll.current &&
        lyricsViewportHeight.current > 0
      ) {
        scheduleLyricsScroll(lineIdx, false);
      }
    },
    [scheduleLyricsScroll]
  );

  const handleActiveLineLayout = useCallback(
    (event) => {
      const lineIdx = idxRef.current;
      if (lineIdx < 0) return;
      const nextY = event.nativeEvent.layout.y;
      if (!Number.isFinite(nextY) || lyricsOffsetsOrientationRef.current !== orientationRef.current) return;
      const prevY = lyricsLineOffsets.current[lineIdx];
      lyricsLineOffsets.current[lineIdx] = nextY;
      if (userLyricsScroll.current || lyricsViewportHeight.current <= 0) return;
      if (queuedScrollReqRef.current && queuedScrollReqRef.current.lineIndex === lineIdx) return;
      const needsInitialSnap = !hasInitialScrolledRef.current;
      const wasPending = lineIdx === pendingLyricsScroll.current;
      const deltaY = Number.isFinite(prevY) ? Math.abs(nextY - prevY) : 0;
      const recentlyScrolled = Date.now() - lastScrollAtRef.current < 260;
      const movedMeaningfully =
        hasInitialScrolledRef.current && deltaY > (recentlyScrolled ? 18 : 6);
      if (needsInitialSnap || wasPending || movedMeaningfully) {
        scheduleLyricsScroll(lineIdx, false);
      }
    },
    [scheduleLyricsScroll]
  );

  useEffect(() => {
    const wasPoster = prevPosterModeRef.current;
    prevPosterModeRef.current = isPosterMode;
    if (!fullscreen) return;
    if (isPosterMode) {
      cancelScheduledLyricsScroll();
      userLyricsScroll.current = false;
      updateShowLyricsSync(false);
    } else if (wasPoster) {
      cancelScheduledLyricsScroll();
      lyricsLineOffsets.current = [];
      hasInitialScrolledRef.current = false;
      currentScrollYRef.current = 0;
      lastScrollAtRef.current = 0;
      lyricsContentHeightRef.current = 0;
      userLyricsScroll.current = false;
      updateShowLyricsSync(false);
      const targetIdx = idxRef.current >= 0 ? idxRef.current : 0;
      pendingLyricsScroll.current = targetIdx;
    }
  }, [fullscreen, isPosterMode, cancelScheduledLyricsScroll, updateShowLyricsSync]);

  useEffect(() => {
    if (!fullscreen || isPosterMode || userLyricsScroll.current || idx < 0) return;
    scheduleLyricsScroll(idx);
  }, [fullscreen, isPosterMode, idx, scheduleLyricsScroll]);

  if (!lines.length) return null;

  if (fullscreen) {
    const activeFont = r.fs(isLand ? 27 : 23, 20, 32);
    const sideFont = r.fs(isLand ? 21 : 18.5, 16, 25);
    const sideLineHeight = Math.round(sideFont * 1.42);
    const activeLineHeight = Math.round(activeFont * 1.42);
    const padH = isLand
      ? Math.max(40, effLeftInset + 24, effRightInset + 24)
      : Math.max(18, effLeftInset + 12, effRightInset + 12);
    const padL = effRightPad > 0 ? Math.max(36, effLeftInset + 24) : padH;
    const padR = effRightPad > 0 ? Math.max(effRightPad, effRightInset + 12) : padH;
    const bleedL = Math.min(padL, KARAOKE_BLEED_X);
    const bleedR = Math.min(padR, KARAOKE_BLEED_X);
    const inactivePadH = Math.min(padL, padR, glassOn ? 12 : 8);
    const linePressHighlight = glassOn
      ? isLight
        ? 'rgba(15,23,42,0.06)'
        : 'rgba(255,255,255,0.08)'
      : C.subtle;
    const bottomFadeH = effRightPad > 0 ? Math.min(54, effBottomPad + 24) : effBottomPad + 48;

    const posterPadLeft = Math.max(16, effLeftInset + 8);
    const posterPadRight =
      effRightPad > 0 ? Math.max(effRightPad, effRightInset + 8) : Math.max(16, effRightInset + 8);
    const posterPadTop = isLand ? 14 : Math.max(54, effTopInset + 46);
    const posterPadBottom = isLand ? Math.max(14, effBottomPad) : Math.max(16, effBottomPad + 8);
    const spiderPadLeft = isLand ? Math.max(16, effLeftInset + 10) : Math.max(14, effLeftInset + 10);
    const spiderPadRight =
      effRightPad > 0
        ? Math.max(effRightPad + 18, effRightInset + 18)
        : Math.max(isLand ? 16 : 14, effRightInset + 10);
    const spiderPadTop = Math.max(isLand ? 18 : 12, effTopInset + 8) + 48;
    const spiderPadBottom = isLand
      ? Math.max(20, effBottomPad + 10)
      : Math.max(24, effBottomPad + 16);
    const availW = Math.max(120, stageW - posterPadLeft - posterPadRight);
    const availH = Math.max(120, stageH - posterPadTop - posterPadBottom);
    const spiderAvailW = Math.max(140, stageW - spiderPadLeft - spiderPadRight);
    const spiderAvailH = Math.max(120, stageH - spiderPadTop - spiderPadBottom);
    const spiderStageMatches =
      spiderStageSize.orientation === r.orientation &&
      spiderStageSize.w > 40 &&
      spiderStageSize.h > 40;
    const effectiveSpiderW = spiderStageMatches ? spiderStageSize.w : spiderAvailW;
    const effectiveSpiderH = spiderStageMatches ? spiderStageSize.h : spiderAvailH;
    const maxPanel = 360;
    const panelSize = Math.round(Math.max(120, Math.min(availW, availH, maxPanel)));
    const panelPad = panelSize < 240 ? 18 : panelSize < 300 ? 20 : 24;
    const showAnimStyleBtn = !isSpiderPoster;
    const animIconName = isPosterMode
      ? posterAnimMode === 'curtain'
        ? 'layers-outline'
        : posterAnimMode === 'slam'
          ? 'flash-outline'
          : 'sparkles'
      : isStoryMode
        ? 'sparkles'
        : 'sparkles-outline';
    const animA11yLabel = isPosterMode
      ? posterAnimMode === 'choreo'
        ? 'Animasyon stilini değiştir: Perde'
        : posterAnimMode === 'curtain'
          ? 'Animasyon stilini değiştir: Vurgu'
          : 'Animasyon stilini değiştir: Koreografi'
      : isStoryMode
        ? 'Animasyon stilini değiştir: Karaoke'
        : 'Animasyon stilini değiştir: Story';
    const isAnimAccentActive = isPosterMode ? posterAnimMode !== 'choreo' : isStoryMode;
    const layoutIconName = isPosterMode ? 'list-outline' : 'albums-outline';
    const layoutA11yLabel = isPosterMode ? 'Görünümü değiştir: Liste' : 'Görünümü değiştir: Poster';
    const isLayoutAccentActive = isPosterMode;
    const showSyncBtn = !isPosterMode && showLyricsSync;
    const showCloseBtn = typeof onClose === 'function';

    const posterInnerContent =
      idx >= 0 && fullscreenLineTimings.words.length > 0 ? (
        <FullscreenPosterCard
          key={`${clockKey || ''}-${idx}`}
          timings={fullscreenLineTimings}
          lineIdentity={`${clockKey || ''}-${idx}`}
          animMode={posterAnimMode}
          isPlaying={isPlaying}
          syncPosition={position}
          syncFetchedAt={fetchedAt}
          getNowPosMs={getNowPosMs}
          panelSize={panelSize}
          panelPad={panelPad}
          glassOn={glassOn}
          isLight={isLight}
          accentColor={ACCENT}
          songHasTurkish={songHasTurkish}
        />
      ) : (
        <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center' }}>
          <Text
            style={{
              fontSize: 42,
              fontWeight: '900',
              color: isLight ? 'rgba(15,23,42,0.34)' : 'rgba(255,255,255,0.34)',
            }}
          >
            ♪
          </Text>
        </View>
      );

    return (
      <View
        collapsable={false}
        style={{
          flex: 1,
          width: '100%',
          paddingLeft: 0,
          paddingRight: 0,
          paddingTop: glassOn || isPosterMode ? 0 : fsTopPad,
          paddingBottom: glassOn || isPosterMode ? 0 : effBottomPad,
          overflow: glassOn ? 'visible' : undefined,
        }}
      >
        <View
          onStartShouldSetResponder={() => true}
          style={StyleSheet.absoluteFill}
        />
        {isSpiderPoster ? (
          <SpiderHalftoneBackdrop
            dotColor={isLight ? '#000000' : '#FFFFFF'}
            dotOpacity={isLight ? (glassOn ? 0.11 : 0.14) : glassOn ? 0.11 : 0.14}
            cellSize={14}
            dotRadius={1.8}
            fallbackWidth={Math.max(0, stageW - effRightPad)}
            fallbackHeight={stageH}
            rightClearance={effRightPad}
            orientation={r.orientation}
          />
        ) : null}
        {isPosterMode ? (
          isSpiderPoster ? (
            <View
              pointerEvents="none"
              style={{
                flex: 1,
                width: '100%',
                paddingLeft: spiderPadLeft,
                paddingRight: spiderPadRight,
                paddingTop: spiderPadTop,
                paddingBottom: spiderPadBottom,
              }}
            >
              <View
                pointerEvents="none"
                onLayout={handleSpiderStageLayout}
                style={{
                  flex: 1,
                  width: '100%',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'visible',
                }}
              >
                {idx >= 0 && fullscreenLineTimings.words.length > 0 ? (
                  <FullscreenSpiderPoster
                    key={`${clockKey || ''}-${idx}`}
                    timings={fullscreenLineTimings}
                    lineIdentity={`${clockKey || ''}-${idx}`}
                    isPlaying={isPlaying}
                    syncPosition={position}
                    syncFetchedAt={fetchedAt}
                    getNowPosMs={getNowPosMs}
                    stageWidth={effectiveSpiderW}
                    stageHeight={effectiveSpiderH}
                    isLandscape={isLand}
                    songHasTurkish={songHasTurkish}
                  />
                ) : (
                  <View
                    style={{
                      position: 'relative',
                      alignSelf: 'center',
                      transform: [{ rotate: '-1.4deg' }],
                    }}
                  >
                    <View
                      pointerEvents="none"
                      style={[
                        StyleSheet.absoluteFill,
                        {
                          backgroundColor: '#000000',
                          borderRadius: 3,
                          transform: [{ translateX: -6 }, { translateY: 6 }],
                        },
                      ]}
                    />
                    <View
                      style={{
                        minWidth: 74,
                        minHeight: 60,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: '#FFE600',
                        borderWidth: 3,
                        borderColor: '#000000',
                        borderRadius: 3,
                        paddingHorizontal: 22,
                        paddingVertical: 12,
                        overflow: 'hidden',
                      }}
                    >
                      <SpiderHalftoneOverlay
                        dotColor="#E59A00"
                        dotOpacity={0.28}
                        cellSize={8}
                        dotRadius={1.4}
                        vignette
                      />
                      <Text
                        style={{
                          fontSize: 30,
                          lineHeight: 34,
                          fontWeight: '900',
                          fontStyle: 'italic',
                          textAlign: 'center',
                          color: '#000000',
                          paddingRight: 2,
                        }}
                      >
                        ♪
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <View
              pointerEvents="none"
              style={{
                flex: 1,
                width: '100%',
                paddingLeft: posterPadLeft,
                paddingRight: posterPadRight,
                paddingTop: posterPadTop,
                paddingBottom: posterPadBottom,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {glassOn ? (
                <LiquidGlass
                  variant="card"
                  radius={28}
                  isDark={!isLight}
                  style={[
                    { width: panelSize, height: panelSize },
                    isLight
                      ? {
                          shadowColor: '#0F172A',
                          shadowOpacity: 0.14,
                          shadowRadius: 24,
                          shadowOffset: { width: 0, height: 10 },
                          elevation: 10,
                        }
                      : GLASS.card.shadow,
                  ]}
                  contentStyle={{
                    padding: panelPad,
                    justifyContent: 'center',
                    alignItems: 'flex-start',
                  }}
                >
                  {posterInnerContent}
                </LiquidGlass>
              ) : (
                <View
                  style={{
                    width: panelSize,
                    height: panelSize,
                    backgroundColor: C.card,
                    borderWidth: 1,
                    borderColor: C.hairline,
                    borderRadius: 24,
                    padding: panelPad,
                    justifyContent: 'center',
                    alignItems: 'flex-start',
                    overflow: 'hidden',
                  }}
                >
                  {posterInnerContent}
                </View>
              )}
            </View>
          )
        ) : (
          <ScrollView
            ref={lyricsScrollRef}
            scrollsToTop={false}
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={{
              paddingLeft: padL,
              paddingRight: padR,
              paddingTop: glassOn ? fsTopPad + 22 : 14,
              paddingBottom: glassOn ? effBottomPad + (effRightPad > 0 ? 22 : 34) : 28,
            }}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={64}
            onScroll={(event) => {
              currentScrollYRef.current = event.nativeEvent.contentOffset.y;
            }}
            onContentSizeChange={(_w, h) => {
              if (Number.isFinite(h) && h > 0) {
                lyricsContentHeightRef.current = h;
              }
            }}
            onLayout={(event) => {
              const nextH = event.nativeEvent.layout.height;
              if (!Number.isFinite(nextH) || nextH <= 0 || nextH > stageHRef.current + 2) return;
              const prevH = lyricsViewportHeight.current;
              const changed = shouldUpdateLayoutSpan(prevH, nextH, 2, 40);
              if (changed) {
                lyricsViewportHeight.current = nextH;
              }
              if (userLyricsScroll.current) return;
              if (lyricsOffsetsOrientationRef.current !== orientationRef.current) return;
              const targetIndex =
                pendingLyricsScroll.current !== null
                  ? pendingLyricsScroll.current
                  : (!hasInitialScrolledRef.current || changed) && idx >= 0
                    ? idx
                    : null;
              if (targetIndex !== null && Number.isFinite(lyricsLineOffsets.current[targetIndex])) {
                scheduleLyricsScroll(targetIndex, false);
              }
            }}
            onScrollBeginDrag={() => {
              cancelScheduledLyricsScroll();
              userLyricsScroll.current = true;
              updateShowLyricsSync(true);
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
                cancelScheduledLyricsScroll();
                lyricsTouchMoved.current = true;
                userLyricsScroll.current = true;
                updateShowLyricsSync(true);
              }
            }}
            onTouchEnd={() => {
              lyricsTouchStart.current = null;
            }}
            onTouchCancel={() => {
              lyricsTouchStart.current = null;
              lyricsTouchMoved.current = false;
            }}
          >
            {lines.map((line, lineIdx) => {
              const active = lineIdx === idx;
              const lineSeekable = Boolean(lineSeekableFlags[lineIdx]);

              if (active) {
                const lineA11yLabel = `Satıra atla: ${line.text || 'Müzik'}`;
                return (
                  <Pressable
                    key={`${line.t}-${lineIdx}`}
                    disabled={!lineSeekable}
                    onPressIn={handleLinePressIn}
                    onPress={() => handleSeekLine(line, lineIdx)}
                    accessibilityRole="button"
                    accessibilityLabel={lineA11yLabel}
                    onLayout={handleActiveLineLayout}
                    style={({ pressed }) => [
                      {
                        alignSelf: 'stretch',
                        overflow: 'visible',
                        borderRadius: glassOn ? 14 : 10,
                        backgroundColor: pressed && lineSeekable ? linePressHighlight : 'transparent',
                        paddingLeft: bleedL,
                        marginLeft: -bleedL,
                        paddingRight: bleedR,
                        marginRight: -bleedR,
                        paddingVertical: glassOn ? 10 : 8,
                        marginVertical: glassOn ? -1 : 1,
                      },
                    ]}
                  >
                    <Animated.View
                      style={[
                        {
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          alignItems: 'flex-start',
                          alignSelf: 'stretch',
                          overflow: 'visible',
                          paddingLeft: bleedL,
                          marginLeft: -bleedL,
                          paddingRight: bleedR,
                          marginRight: -bleedR,
                          paddingVertical: 14,
                          marginVertical: -14,
                        },
                        lineTransitionStyle,
                      ]}
                    >
                      {renderFullscreenActiveLine(activeFont, activeLineHeight)}
                    </Animated.View>
                  </Pressable>
                );
              }

              return (
                <FullscreenInactiveLyricLine
                  key={`${line.t}-${lineIdx}`}
                  line={line}
                  lineIdx={lineIdx}
                  passed={lineIdx < idx}
                  lineSeekable={lineSeekable}
                  sideFont={sideFont}
                  sideLineHeight={sideLineHeight}
                  glassOn={glassOn}
                  isLight={isLight}
                  linePressHighlight={linePressHighlight}
                  lyricSideStyle={s.lyricSide}
                  inactivePadH={inactivePadH}
                  onPressIn={handleLinePressIn}
                  onSeekLine={handleSeekLine}
                  onLineLayout={handleInactiveLineLayout}
                />
              );
            })}
          </ScrollView>
        )}
        {glassOn && !isPosterMode ? (
          <FullscreenLyricsFades
            isLight={isLight}
            fsTopPad={fsTopPad}
            bottomFadeH={bottomFadeH}
          />
        ) : null}
        <FullscreenLyricsControls
          topOffset={Math.max(isLand ? 18 : 12, effTopInset + 8)}
          rightOffset={
            effRightPad > 0
              ? Math.max(effRightPad, effRightInset + 12)
              : Math.max(14, effRightInset + 12)
          }
          glassOn={glassOn}
          isLight={isLight}
          accentColor={ACCENT}
          cardColor={C.card}
          hairlineColor={C.hairline}
          textColor={C.text}
          titleColor={C.title}
          showSyncBtn={showSyncBtn}
          showAnimStyleBtn={showAnimStyleBtn}
          showCloseBtn={showCloseBtn}
          animIconName={animIconName}
          animA11yLabel={animA11yLabel}
          isAnimAccentActive={isAnimAccentActive}
          layoutIconName={layoutIconName}
          layoutA11yLabel={layoutA11yLabel}
          isLayoutAccentActive={isLayoutAccentActive}
          onSync={syncLyricsToPlayback}
          onCycleAnimMode={cycleAnimMode}
          onToggleLayout={toggleFullscreenLayout}
          onClose={onClose}
        />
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
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const r = useResponsive();
  const edgeInsets = r.edgeInsets || getEdgeInsets(r.insets, r.isLandscape, !r.isTablet);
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

  const padH = Math.max(12, edgeInsets.left + 10, edgeInsets.right + 10);
  const padV = Math.max(12, edgeInsets.top + 8, edgeInsets.bottom + 8);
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
