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
import { useTheme } from '../themes/theme';
import { fetchJson } from '../utils/api';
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
  const { C, s, shape, classicUi, isLight } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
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
        }
        const size = spanRef.current || 180;
        const hz = horizRef.current;
        const curPos = gestureRef.current.startPos + (hz ? dx : dy);
        const t = Math.max(0, Math.min(1, hz ? curPos / size : 1 - curPos / size));
        p.setValue(t);
        const v = Math.round(t * 100);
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

  const thumbSize = glassOn ? 22 : THUMB;
  const fillSize = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(1, span)] }), [p, span]);
  const thumbY = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [Math.max(0, span - thumbSize), 0] }),
    [p, span, thumbSize]
  );
  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, span - thumbSize)] }),
    [p, span, thumbSize]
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
        shadowColor: isLight ? '#0F172A' : '#000000',
        shadowOpacity: isLight ? 0.10 : 0.44,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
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
              intensity={isLight ? 36 : 28}
              tint={blurTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: isLight ? 'rgba(255,255,255,0.22)' : 'rgba(205,222,245,0.11)' },
              ]}
            />
            {!isLight ? (
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(255,255,255,0.14)', 'rgba(215,230,250,0.04)', 'rgba(255,255,255,0.06)']}
                locations={[0, 0.42, 1]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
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
            <Animated.View style={[s.volTrackFillHor, glassFillGlow, { width: fillSize, overflow: 'hidden' }]}>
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
                { transform: [{ translateX: thumbX }] },
              ]}
              pointerEvents="none"
            >
              {glassOn ? <LiquidGlassDroplet size={thumbSize} isDark={!isLight} /> : null}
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
            intensity={isLight ? 36 : 28}
            tint={blurTint}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: isLight ? 'rgba(255,255,255,0.18)' : 'rgba(205,222,245,0.11)' },
            ]}
          />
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
          <Animated.View style={[s.volTrackFillVert, glassFillGlow, { height: fillSize, overflow: 'hidden' }]}>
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
              { transform: [{ translateY: thumbY }] },
            ]}
            pointerEvents="none"
          >
            {glassOn ? <LiquidGlassDroplet size={thumbSize} isDark={!isLight} /> : null}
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
  const { C, s, shape, classicUi, isLight } = useTheme();
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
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
        p.setValue(t / clock.current.dur);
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
              { opacity: glassOn ? 1 : thumb, transform: [{ translateX: thumbX }, { scale: thumbScale }] },
            ]}
          >
            {glassOn ? <LiquidGlassDroplet size={thumbSize} isDark={!isLight} /> : null}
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
            { opacity: glassOn ? 1 : thumb, transform: [{ translateX: thumbX }, { scale: thumbScale }] },
          ]}
        >
          {glassOn ? <LiquidGlassDroplet size={thumbSize} isDark={!isLight} /> : null}
        </Animated.View>
      </View>
      <Text style={[s.timeSmall, glassTimeStyle]}>{fmtTime(duration || 0)}</Text>
    </View>
  );
});

export { MarqueeText } from './MarqueeText';

export const LyricsBox = React.memo(function LyricsBox({
  lyrics, position = 0, fetchedAt = 0, isPlaying = false, trackKey, fullscreen = false, bottomPadding = 110, isLandscape = false, onClose, onPress,
}) {
  const { C, ACCENT, s, classicUi } = useTheme();
  const r = useResponsive();
  const [, setLocalTick] = useState(0);
  const [showLyricsSync, setShowLyricsSync] = useState(false);
  const clockKey = trackKey || (lyrics && lyrics.key);
  const incomingPos = (position || 0) + (isPlaying && fetchedAt ? Math.max(0, (Date.now() - fetchedAt) / 1000) : 0);
  const positionClock = useRef({ pos: incomingPos, inputPos: position, fetchedAt, at: Date.now(), key: clockKey, isPlaying });
  const lyricsScrollRef = useRef(null);
  const lyricsLineOffsets = useRef([]);
  const lyricsViewportHeight = useRef(0);
  const pendingLyricsScroll = useRef(null);
  const userLyricsScroll = useRef(false);
  const lyricsTouchStart = useRef(null);
  const lyricsTouchMoved = useRef(false);

  const clockNow = Date.now();
  const clock = positionClock.current;
  if (clock.key !== clockKey || clock.isPlaying !== isPlaying) {
    positionClock.current = { pos: incomingPos, inputPos: position, fetchedAt, at: clockNow, key: clockKey, isPlaying };
  } else if (clock.inputPos !== position || clock.fetchedAt !== fetchedAt) {
    const expectedPos = clock.pos + (clock.isPlaying ? (clockNow - clock.at) / 1000 : 0);
    const difference = incomingPos - expectedPos;
    const correctedPos = !isPlaying || Math.abs(difference) > 2.5 ? incomingPos : expectedPos + difference * 0.25;
    positionClock.current = { pos: correctedPos, inputPos: position, fetchedAt, at: clockNow, key: clockKey, isPlaying };
  }

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => setLocalTick((tick) => tick + 1), 150);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const displayPos = isPlaying
    ? positionClock.current.pos + Math.max(0, clockNow - positionClock.current.at) / 1000
    : positionClock.current.pos;

  const lines = lyrics && lyrics.status === 'ok' && Array.isArray(lyrics.lines) ? lyrics.lines : [];
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t <= displayPos + 0.25) idx = i;
    else break;
  }

  const show = (i) => (i >= 0 && i < lines.length ? lines[i].text || '♪' : ' ');
  const lineAnim = useRef(new Animated.Value(1)).current;
  const wordAnim = useRef(new Animated.Value(1)).current;
  const lineStart = idx >= 0 ? lines[idx].t : lines.length ? lines[0].t : 0;
  const lineEnd = idx >= 0 && lines[idx + 1] ? lines[idx + 1].t : lineStart + 4;
  const lineDuration = Math.max(0.5, lineEnd - lineStart);
  const lineProgress = idx >= 0 ? Math.max(0, Math.min(0.999, (displayPos - lineStart) / lineDuration)) : 0;
  const currentText = idx >= 0 ? show(idx) : fullscreen && lines.length ? show(0) : '♪';
  const currentWords = currentText.match(/\s+|[^\s]+/g) || ['♪'];
  const wordCount = currentWords.filter((word) => !/^\s+$/.test(word)).length;
  const activeWordIndex = wordCount ? Math.min(wordCount - 1, Math.floor(lineProgress * wordCount)) : -1;

  useEffect(() => {
    lineAnim.setValue(0);
    const animation = Animated.timing(lineAnim, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [idx, lyrics && lyrics.key, lineAnim]);

  const wordTransitionDuration = Math.max(75, Math.min(170, (lineDuration / Math.max(1, wordCount)) * 650));
  useEffect(() => {
    wordAnim.setValue(0);
    const animation = Animated.timing(wordAnim, {
      toValue: 1,
      duration: wordTransitionDuration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [idx, activeWordIndex, lineDuration, lyrics && lyrics.key, wordAnim, wordTransitionDuration]);

  const wordOpacity = useMemo(() => wordAnim.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }), [wordAnim]);
  const lineOpacity = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }), [lineAnim]);
  const lineTranslateY = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }), [lineAnim]);
  const lineTransitionStyle = useMemo(
    () => ({ opacity: lineOpacity, transform: [{ translateY: lineTranslateY }] }),
    [lineOpacity, lineTranslateY]
  );

  const renderCurrentWords = () => {
    let wordIndex = 0;
    return currentWords.map((word, i) => {
      if (/^\s+$/.test(word)) return word;
      const currentIndex = wordIndex;
      wordIndex += 1;
      const active = currentIndex === activeWordIndex;
      const passed = currentIndex < activeWordIndex;
      return (
        <Animated.Text
          key={`word-${i}`}
          style={
            classicUi && !fullscreen
              ? {
                  color: C.title,
                  opacity: active ? wordOpacity : passed ? 0.94 : 0.78,
                  fontWeight: active ? '700' : '600',
                }
              : {
                  color: active ? ACCENT : passed ? C.text : C.sub,
                  opacity: active ? wordOpacity : passed ? 0.84 : 0.58,
                  fontWeight: active ? '900' : undefined,
                }
          }
        >
          {word}
        </Animated.Text>
      );
    });
  };

  const scrollToLyricsLine = useCallback(
    (lineIndex, animated = true) => {
      const targetIndex = Math.max(0, Math.min(lines.length - 1, lineIndex));
      const lineY = lyricsLineOffsets.current[targetIndex];
      if (!Number.isFinite(lineY)) {
        pendingLyricsScroll.current = targetIndex;
        return;
      }
      pendingLyricsScroll.current = null;
      const targetY = Math.max(0, lineY - Math.max(0, (lyricsViewportHeight.current - 60) / 2));
      if (lyricsScrollRef.current) lyricsScrollRef.current.scrollTo({ y: targetY, animated });
    },
    [lines.length]
  );

  const syncLyricsToPlayback = useCallback(() => {
    userLyricsScroll.current = false;
    setShowLyricsSync(false);
    requestAnimationFrame(() => scrollToLyricsLine(Math.max(0, idx)));
  }, [idx, scrollToLyricsLine]);

  useEffect(() => {
    if (!fullscreen || userLyricsScroll.current || idx < 0) return;
    requestAnimationFrame(() => scrollToLyricsLine(idx));
  }, [fullscreen, idx, scrollToLyricsLine]);

  if (!lines.length) return null;

  if (fullscreen) {
    const activeFont = r.fs(isLandscape ? 27 : 23, 20, 32);
    const sideFont = r.fs(isLandscape ? 21 : 18.5, 16, 25);
    const padH = isLandscape ? Math.max(40, r.insets.left + 24, r.insets.right + 24) : Math.max(18, r.insets.left + 12, r.insets.right + 12);

    return (
      <View
        style={{
          flex: 1,
          width: '100%',
          paddingLeft: padH,
          paddingRight: padH,
          paddingTop: Math.max(12, r.insets.top + 6),
          paddingBottom: bottomPadding,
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
          contentContainerStyle={{ paddingTop: 14, paddingBottom: 28 }}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onLayout={(event) => {
            lyricsViewportHeight.current = event.nativeEvent.layout.height;
            if (pendingLyricsScroll.current !== null) {
              const targetIndex = pendingLyricsScroll.current;
              requestAnimationFrame(() => scrollToLyricsLine(targetIndex, false));
            }
          }}
          onScrollBeginDrag={() => {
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
              lyricsTouchMoved.current = true;
              userLyricsScroll.current = true;
              setShowLyricsSync(true);
            }
          }}
          onTouchEnd={() => {
            if (!lyricsTouchMoved.current && onClose) onClose();
            lyricsTouchStart.current = null;
          }}
        >
          {lines.map((line, lineIdx) => {
            const active = lineIdx === idx;
            const passed = lineIdx < idx;
            return (
              <Animated.Text
                key={`${line.t}-${lineIdx}`}
                onLayout={(event) => {
                  lyricsLineOffsets.current[lineIdx] = event.nativeEvent.layout.y;
                  if (lineIdx === pendingLyricsScroll.current || (active && !userLyricsScroll.current)) {
                    requestAnimationFrame(() => scrollToLyricsLine(lineIdx, false));
                  }
                }}
                style={[
                  active ? s.lyricCur : s.lyricSide,
                  active
                    ? [
                        {
                          fontSize: activeFont,
                          lineHeight: Math.round(activeFont * 1.42),
                          opacity: 1,
                          fontWeight: '900',
                          marginVertical: 9,
                          textAlign: 'left',
                          width: '100%',
                        },
                        lineTransitionStyle,
                      ]
                    : {
                        fontSize: sideFont,
                        lineHeight: Math.round(sideFont * 1.42),
                        opacity: passed ? 0.8 : 0.38,
                        fontWeight: '500',
                        marginVertical: 8,
                        textAlign: 'left',
                        width: '100%',
                      },
                ]}
              >
                {active ? renderCurrentWords() : line.text || '♪'}
              </Animated.Text>
            );
          })}
        </ScrollView>
        {showLyricsSync && (
          <Pressable
            onPress={syncLyricsToPlayback}
            accessibilityRole="button"
            accessibilityLabel="Çalan şarkı sözüne eşitle"
            style={{
              position: 'absolute',
              top: Math.max(12, r.insets.top + 8),
              right: Math.max(14, r.insets.right + 12),
              zIndex: 2,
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
        )}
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
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={onPress ? 'Şarkı sözlerini tam ekran aç' : undefined}
        style={s.lyricsBox}
      >
        <Animated.Text style={[s.lyricCurClassic, lineTransitionStyle]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
          {currentText === '♪' ? (
            '♪'
          ) : (
            <>
              <Text style={{ color: C.title, opacity: 0.9 }}>{'♪ '}</Text>
              {renderCurrentWords()}
            </>
          )}
        </Animated.Text>
        {next1.trim() ? (
          <Text style={s.lyricNextClassic} numberOfLines={1}>
            {next1}
          </Text>
        ) : null}
        {next2.trim() ? (
          <Text style={s.lyricNextDimClassic} numberOfLines={1}>
            {next2}
          </Text>
        ) : null}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? 'Şarkı sözlerini tam ekran aç' : undefined}
      style={s.lyricsBox}
    >
      <Text style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx - 1)}</Text>
      <Animated.Text style={[s.lyricCur, lineTransitionStyle]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.65}>
        {renderCurrentWords()}
      </Animated.Text>
      <Text style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx + 1)}</Text>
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
        <Pressable onPress={onClose} style={StyleSheet.absoluteFillObject} />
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
