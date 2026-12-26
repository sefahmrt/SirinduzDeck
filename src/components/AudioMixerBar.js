import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MarqueeText } from './MarqueeText';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme, surface } from '../themes/theme';
import { getAudioMixer, setAppAudio } from '../utils/api';
import { useResponsive, clamp } from '../utils/responsive';

const POLL_MS = 2000;
const COOLDOWN_MS = 700;
const TRACK_TOUCH_W = 36;
const TRACK_VERT_BAR = 5;
const THUMB = 20;

const APP_ICON_LIST = [
  { key: 'spotify', lib: 'mci', name: 'spotify', color: '#1DB954' },
  { key: 'discord', lib: 'ion', name: 'logo-discord', color: '#5865F2' },
  { key: 'chrome', lib: 'mci', name: 'google-chrome', color: '#4285F4' },
  { key: 'msedge', lib: 'mci', name: 'microsoft-edge', color: '#0078D7' },
  { key: 'firefox', lib: 'mci', name: 'firefox', color: '#FF7139' },
  { key: 'brave', lib: 'mci', name: 'shield-check', color: '#FB542B' },
  { key: 'opera', lib: 'mci', name: 'opera', color: '#FF1B2D' },
  { key: 'steam', lib: 'mci', name: 'steam', color: '#66C0F4' },
  { key: 'vlc', lib: 'mci', name: 'vlc', color: '#FF8800' },
  { key: 'obs64', lib: 'mci', name: 'broadcast', color: '#9B8AFB' },
  { key: 'obs', lib: 'mci', name: 'broadcast', color: '#9B8AFB' },
  { key: 'valorant', lib: 'mci', name: 'crosshairs-gps', color: '#FF4655' },
  { key: 'cs2', lib: 'mci', name: 'target', color: '#DE9B35' },
  { key: 'minecraft', lib: 'mci', name: 'minecraft', color: '#7EC850' },
  { key: 'javaw', lib: 'mci', name: 'language-java', color: '#ED8B00' },
  { key: 'roblox', lib: 'mci', name: 'gamepad-variant', color: '#E2231A' },
  { key: 'code', lib: 'mci', name: 'microsoft-visual-studio-code', color: '#007ACC' },
  { key: 'whatsapp', lib: 'mci', name: 'whatsapp', color: '#25D366' },
  { key: 'telegram', lib: 'mci', name: 'send', color: '#26A5E4' },
  { key: 'teams', lib: 'mci', name: 'microsoft-teams', color: '#6264A7' },
  { key: 'zoom', lib: 'ion', name: 'videocam', color: '#2D8CFF' },
  { key: 'unity', lib: 'mci', name: 'unity', color: '#A3B3C2' },
  { key: 'blender', lib: 'mci', name: 'blender-software', color: '#EA7600' },
  { key: 'youtube', lib: 'mci', name: 'youtube', color: '#FF0000' },
];

const FALLBACK_ICON = { lib: 'ion', name: 'volume-medium-outline', color: '#8E8E93' };

function resolveAppIcon(processName, name, isLight, textColor) {
  const combined = `${processName || ''} ${name || ''}`.toLowerCase().replace(/\.exe/g, '');
  if (!combined.trim()) return null;
  if (combined.includes('system') || combined.includes('sistem') || combined.includes('audiodg')) {
    return { lib: 'ion', name: 'headset', color: isLight ? textColor : '#FFFFFF' };
  }
  for (let i = 0; i < APP_ICON_LIST.length; i += 1) {
    if (combined.includes(APP_ICON_LIST[i].key)) return APP_ICON_LIST[i];
  }
  return null;
}

function AppGlyph({ iconInfo, appIcon, size, color, muted }) {
  if (iconInfo) {
    const IconComp = iconInfo.lib === 'mci' ? MaterialCommunityIcons : Ionicons;
    return (
      <IconComp
        name={iconInfo.name}
        size={size}
        color={color}
        style={muted ? styles.mutedGlyph : null}
      />
    );
  }
  if (appIcon) {
    return (
      <Image
        source={{ uri: appIcon }}
        style={[{ width: size, height: size, borderRadius: 6 }, muted ? styles.mutedGlyph : null]}
        resizeMode="contain"
      />
    );
  }
  const FallbackComp = FALLBACK_ICON.lib === 'mci' ? MaterialCommunityIcons : Ionicons;
  return (
    <FallbackComp
      name={FALLBACK_ICON.name}
      size={size}
      color={color}
      style={muted ? styles.mutedGlyph : null}
    />
  );
}

const VerticalAppCapsule = React.memo(function VerticalAppCapsule({
  app,
  capsuleW,
  faderH,
  capsuleStyle,
  C,
  ACCENT,
  shape,
  classicUi,
  isLight,
  onMuteToggle,
  onVolumeChange,
  onDragStateChange,
}) {
  const gestureRef = useRef({
    active: false,
    moved: false,
    startLocY: 0,
    startPageY: 0,
    startPageX: 0,
    lastVol: app.volume,
  });

  const glassOn = Boolean(C.isLiquidGlass);
  const thumbSize = glassOn ? 22 : THUMB;
  const iconInfo = resolveAppIcon(app.processName, app.name, isLight, C.text);
  const clampedVol = Math.max(0, Math.min(100, Number(app.volume) || 0));
  const thumbTravel = Math.max(0, faderH - thumbSize);
  const fillH = (clampedVol / 100) * faderH;
  const thumbTop = thumbTravel - (clampedVol / 100) * thumbTravel;
  const borderCol = classicUi ? C.hairline : C.line;
  const label = app.name || app.processName;

  const calcVol = (locY) => {
    const t = Math.max(0, Math.min(1, 1 - locY / Math.max(1, faderH)));
    return Math.round(t * 100);
  };

  const glassFillColors = isLight
    ? ['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.98)']
    : ['rgba(255,255,255,0.50)', 'rgba(255,255,255,0.82)', 'rgba(255,255,255,0.96)'];
  const dropletSheenColors = isLight
    ? ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.84)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0)'];

  return (
    <View
      style={[styles.vertCapsule, capsuleStyle, { width: capsuleW }]}
      onStartShouldSetResponder={() => true}
    >
      {glassOn ? <GlassCardSheen radius={classicUi ? 20 : Math.min(shape.card, 20)} isDark={!isLight} /> : null}
      <Ionicons
        name="volume-high"
        size={18}
        color={app.muted ? C.dim : C.sub}
        style={styles.vertIconTop}
      />

      <View
        style={[styles.vertTrackTouch, { height: faderH }, app.muted ? styles.mutedTrack : null]}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={(evt) => {
          const ne = evt?.nativeEvent;
          if (!ne) return false;
          const dy = Math.abs((ne.pageY ?? 0) - gestureRef.current.startPageY);
          const dx = Math.abs((ne.pageX ?? 0) - gestureRef.current.startPageX);
          return dy > dx && dy > 4;
        }}
        onResponderTerminationRequest={() => !gestureRef.current.active}
        onResponderGrant={(evt) => {
          const ne = evt?.nativeEvent;
          const locY =
            typeof ne?.locationY === 'number' && Number.isFinite(ne.locationY)
              ? ne.locationY
              : (1 - clampedVol / 100) * faderH;
          gestureRef.current = {
            active: false,
            moved: false,
            startLocY: locY,
            startPageY: ne?.pageY ?? 0,
            startPageX: ne?.pageX ?? 0,
            lastVol: clampedVol,
          };
        }}
        onResponderMove={(evt) => {
          const ne = evt?.nativeEvent;
          const pageY = ne?.pageY ?? gestureRef.current.startPageY;
          const pageX = ne?.pageX ?? gestureRef.current.startPageX;
          const dy = pageY - gestureRef.current.startPageY;
          const dx = pageX - gestureRef.current.startPageX;
          if (Math.hypot(dx, dy) > 4) gestureRef.current.moved = true;
          if (!gestureRef.current.active) {
            if (Math.abs(dy) <= Math.abs(dx) || Math.abs(dy) <= 4) return;
            gestureRef.current.active = true;
            onDragStateChange(app, true);
          }
          const nextVol = calcVol(gestureRef.current.startLocY + dy);
          if (nextVol !== gestureRef.current.lastVol) {
            gestureRef.current.lastVol = nextVol;
            onVolumeChange(app, nextVol);
          }
        }}
        onResponderRelease={() => {
          if (gestureRef.current.active) {
            gestureRef.current.active = false;
            onVolumeChange(app, gestureRef.current.lastVol);
            onDragStateChange(app, false);
          } else if (!gestureRef.current.moved) {
            const nextVol = calcVol(gestureRef.current.startLocY);
            gestureRef.current.lastVol = nextVol;
            onVolumeChange(app, nextVol);
          }
        }}
        onResponderTerminate={() => {
          if (gestureRef.current.active) {
            gestureRef.current.active = false;
            onDragStateChange(app, false);
          }
        }}
      >
        <View
          pointerEvents="none"
          style={[
            styles.vertTrackBg,
            classicUi ? styles.vertTrackBgClassic : null,
            { backgroundColor: C.track },
            glassOn
              ? {
                  borderWidth: 1,
                  borderColor: isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.22)',
                }
              : null,
          ]}
        >
          <View
            style={[
              styles.vertTrackFill,
              {
                height: fillH,
                overflow: 'hidden',
                backgroundColor: app.muted ? C.dim : glassOn ? 'transparent' : classicUi ? C.title : ACCENT,
              },
            ]}
          >
            {glassOn && !app.muted ? (
              <LinearGradient
                pointerEvents="none"
                colors={glassFillColors}
                locations={isLight ? [0, 1] : [0, 0.55, 1]}
                start={{ x: 0.5, y: 1 }}
                end={{ x: 0.5, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        </View>
        {!classicUi || glassOn ? (
          <View
            pointerEvents="none"
            style={[
              styles.vertThumb,
              {
                top: thumbTop,
                borderRadius: glassOn ? thumbSize / 2 : THUMB * shape.btn,
                borderColor: borderCol,
              },
              glassOn
                ? {
                    width: thumbSize,
                    height: thumbSize,
                    left: (TRACK_TOUCH_W - thumbSize) / 2,
                    backgroundColor: 'transparent',
                    borderWidth: 0,
                    shadowColor: isLight ? '#0F172A' : '#000000',
                    shadowOpacity: isLight ? 0.24 : 0.62,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 6,
                  }
                : null,
            ]}
          >
            {glassOn ? (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: thumbSize / 2,
                    overflow: 'hidden',
                    backgroundColor: isLight ? 'rgba(255,255,255,0.86)' : 'rgba(186,204,228,0.44)',
                    borderWidth: 1.5,
                    borderTopColor: 'rgba(255,255,255,0.98)',
                    borderLeftColor: 'rgba(255,255,255,0.76)',
                    borderRightColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.28)',
                    borderBottomColor: isLight ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.44)',
                  },
                ]}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={dropletSheenColors}
                  locations={[0, 0.45, 1]}
                  start={{ x: 0.15, y: 0.05 }}
                  end={{ x: 0.85, y: 0.95 }}
                  style={StyleSheet.absoluteFill}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <Ionicons
        name={app.muted ? 'volume-mute' : 'volume-low'}
        size={18}
        color={app.muted ? C.dim : C.sub}
        style={styles.vertIconBottom}
      />

      <Pressable
        onPress={() => onMuteToggle(app)}
        hitSlop={4}
        style={styles.vertAppMeta}
        accessibilityRole="button"
        accessibilityLabel={`${label} sesini kapat veya aç`}
      >
        <AppGlyph
          iconInfo={iconInfo}
          appIcon={app.icon}
          size={24}
          color={app.muted ? C.dim : iconInfo ? iconInfo.color : FALLBACK_ICON.color}
          muted={app.muted}
        />
        <View style={styles.vertAppNameWrap}>
          <MarqueeText
            text={label}
            style={[styles.vertAppName, { color: app.muted ? C.dim : C.sub }]}
            speed={28}
            gap={18}
            align="center"
          />
        </View>
      </Pressable>
    </View>
  );
});

const HorizontalAppCapsule = React.memo(function HorizontalAppCapsule({
  app,
  capsuleStyle,
  C,
  ACCENT,
  shape,
  classicUi,
  isLight,
  onMuteToggle,
  onVolumeChange,
  onDragStateChange,
}) {
  const [trackW, setTrackW] = useState(140);
  const gestureRef = useRef({
    active: false,
    moved: false,
    startLocX: 0,
    startPageX: 0,
    startPageY: 0,
    lastVol: app.volume,
  });

  const glassOn = Boolean(C.isLiquidGlass);
  const thumbSize = glassOn ? 22 : THUMB;
  const iconInfo = resolveAppIcon(app.processName, app.name, isLight, C.text);
  const clampedVol = Math.max(0, Math.min(100, Number(app.volume) || 0));
  const fillW = (clampedVol / 100) * trackW;
  const thumbLeft = (clampedVol / 100) * Math.max(0, trackW - thumbSize);
  const borderCol = classicUi ? C.hairline : C.line;
  const label = app.name || app.processName;

  const calcVol = (locX) => {
    const t = Math.max(0, Math.min(1, locX / Math.max(1, trackW)));
    return Math.round(t * 100);
  };

  const glassFillColors = isLight
    ? ['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.98)']
    : ['rgba(255,255,255,0.50)', 'rgba(255,255,255,0.82)', 'rgba(255,255,255,0.96)'];
  const dropletSheenColors = isLight
    ? ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.84)', 'rgba(255,255,255,0.20)', 'rgba(255,255,255,0)'];

  return (
    <View
      style={[styles.horCapsule, classicUi ? styles.horCapsuleClassic : null, capsuleStyle]}
      onStartShouldSetResponder={() => true}
    >
      {glassOn ? <GlassCardSheen radius={classicUi ? 20 : Math.min(shape.card, 20)} isDark={!isLight} /> : null}
      <Pressable
        onPress={() => onMuteToggle(app)}
        hitSlop={4}
        style={styles.horLeftGroup}
        accessibilityRole="button"
        accessibilityLabel={`${label} sesini kapat veya aç`}
      >
        <AppGlyph
          iconInfo={iconInfo}
          appIcon={app.icon}
          size={24}
          color={app.muted ? C.dim : iconInfo ? iconInfo.color : FALLBACK_ICON.color}
          muted={app.muted}
        />
        <View style={styles.horNameCol}>
          <View style={styles.horAppNameWrap}>
            <MarqueeText
              text={label}
              style={[styles.horAppName, { color: app.muted ? C.dim : C.sub }]}
              speed={28}
              gap={18}
              align="center"
            />
          </View>
          <Ionicons
            name={app.muted ? 'volume-mute' : 'volume-low'}
            size={18}
            color={app.muted ? C.dim : C.sub}
          />
        </View>
      </Pressable>

      <View
        style={[styles.horTrackTouch, app.muted ? styles.mutedTrack : null]}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && w !== trackW) setTrackW(w);
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={(evt) => {
          const ne = evt?.nativeEvent;
          if (!ne) return false;
          const dx = Math.abs((ne.pageX ?? 0) - gestureRef.current.startPageX);
          const dy = Math.abs((ne.pageY ?? 0) - gestureRef.current.startPageY);
          return dx > dy && dx > 4;
        }}
        onResponderTerminationRequest={() => !gestureRef.current.active}
        onResponderGrant={(evt) => {
          const ne = evt?.nativeEvent;
          const locX =
            typeof ne?.locationX === 'number' && Number.isFinite(ne.locationX)
              ? ne.locationX
              : (clampedVol / 100) * trackW;
          gestureRef.current = {
            active: false,
            moved: false,
            startLocX: locX,
            startPageX: ne?.pageX ?? 0,
            startPageY: ne?.pageY ?? 0,
            lastVol: clampedVol,
          };
        }}
        onResponderMove={(evt) => {
          const ne = evt?.nativeEvent;
          const pageX = ne?.pageX ?? gestureRef.current.startPageX;
          const pageY = ne?.pageY ?? gestureRef.current.startPageY;
          const dx = pageX - gestureRef.current.startPageX;
          const dy = pageY - gestureRef.current.startPageY;
          if (Math.hypot(dx, dy) > 4) gestureRef.current.moved = true;
          if (!gestureRef.current.active) {
            if (Math.abs(dx) <= Math.abs(dy) || Math.abs(dx) <= 4) return;
            gestureRef.current.active = true;
            onDragStateChange(app, true);
          }
          const nextVol = calcVol(gestureRef.current.startLocX + dx);
          if (nextVol !== gestureRef.current.lastVol) {
            gestureRef.current.lastVol = nextVol;
            onVolumeChange(app, nextVol);
          }
        }}
        onResponderRelease={() => {
          if (gestureRef.current.active) {
            gestureRef.current.active = false;
            onVolumeChange(app, gestureRef.current.lastVol);
            onDragStateChange(app, false);
          } else if (!gestureRef.current.moved) {
            const nextVol = calcVol(gestureRef.current.startLocX);
            gestureRef.current.lastVol = nextVol;
            onVolumeChange(app, nextVol);
          }
        }}
        onResponderTerminate={() => {
          if (gestureRef.current.active) {
            gestureRef.current.active = false;
            onDragStateChange(app, false);
          }
        }}
      >
        <View
          pointerEvents="none"
          style={[
            styles.horTrackBg,
            classicUi ? styles.horTrackBgClassic : null,
            { backgroundColor: C.track },
            glassOn
              ? {
                  borderWidth: 1,
                  borderColor: isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.22)',
                }
              : null,
          ]}
        >
          <View
            style={[
              styles.horTrackFill,
              {
                width: fillW,
                overflow: 'hidden',
                backgroundColor: app.muted ? C.dim : glassOn ? 'transparent' : classicUi ? C.title : ACCENT,
              },
            ]}
          >
            {glassOn && !app.muted ? (
              <LinearGradient
                pointerEvents="none"
                colors={glassFillColors}
                locations={isLight ? [0, 1] : [0, 0.55, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        </View>
        {!classicUi || glassOn ? (
          <View
            pointerEvents="none"
            style={[
              styles.horThumb,
              {
                left: thumbLeft,
                borderRadius: glassOn ? thumbSize / 2 : THUMB * shape.btn,
                borderColor: borderCol,
              },
              glassOn
                ? {
                    width: thumbSize,
                    height: thumbSize,
                    top: 6,
                    backgroundColor: 'transparent',
                    borderWidth: 0,
                    shadowColor: isLight ? '#0F172A' : '#000000',
                    shadowOpacity: isLight ? 0.24 : 0.62,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 6,
                  }
                : null,
            ]}
          >
            {glassOn ? (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: thumbSize / 2,
                    overflow: 'hidden',
                    backgroundColor: isLight ? 'rgba(255,255,255,0.86)' : 'rgba(186,204,228,0.44)',
                    borderWidth: 1.5,
                    borderTopColor: 'rgba(255,255,255,0.98)',
                    borderLeftColor: 'rgba(255,255,255,0.76)',
                    borderRightColor: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.28)',
                    borderBottomColor: isLight ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.44)',
                  },
                ]}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={dropletSheenColors}
                  locations={[0, 0.45, 1]}
                  start={{ x: 0.15, y: 0.05 }}
                  end={{ x: 0.85, y: 0.95 }}
                  style={StyleSheet.absoluteFill}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <Ionicons
        name="volume-high"
        size={20}
        color={app.muted ? C.dim : C.sub}
        style={styles.horIconRight}
      />
    </View>
  );
});

export default function AudioMixerBar({
  visible,
  onClose,
  anchorRect,
  direction = 'right',
  trackSpan,
}) {
  const theme = useTheme();
  const { C, ACCENT, shape, classicUi, isLight } = theme;
  const { width: screenW, height: screenH, insets } = useResponsive();

  const [openAnim] = useState(() => new Animated.Value(0));
  const [rendered, setRendered] = useState(Boolean(visible));
  const [overlayH, setOverlayH] = useState(screenH);
  const [apps, setApps] = useState([]);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [error, setError] = useState(null);

  const dragChannelRef = useRef(null);
  const cooldownRef = useRef({});

  if (visible && !rendered) {
    setRendered(true);
  }

  const applyMixerResult = useCallback((res) => {
    setLoadedOnce(true);
    if (res.ok) {
      setError(null);
      const now = Date.now();
      setApps((prev) =>
        res.apps.map((a) => {
          const ch = a.id || a.processName;
          if (
            dragChannelRef.current === ch ||
            (cooldownRef.current[ch] && now < cooldownRef.current[ch])
          ) {
            const old = prev.find((p) => (p.id || p.processName) === ch);
            if (old) return { ...a, volume: old.volume, muted: old.muted };
          }
          return a;
        })
      );
    } else {
      setError(res.message || 'Bağlantı yok');
    }
  }, []);

  useEffect(() => {
    if (visible) {
      let alive = true;
      openAnim.setValue(0);
      const anim = Animated.timing(openAnim, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      anim.start();

      const poll = async () => {
        const res = await getAudioMixer();
        if (!alive) return;
        applyMixerResult(res);
      };
      poll();
      const id = setInterval(poll, POLL_MS);

      return () => {
        alive = false;
        anim.stop();
        clearInterval(id);
      };
    }

    if (!rendered) return undefined;

    let alive = true;
    const anim = Animated.timing(openAnim, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start(() => {
      if (alive) setRendered(false);
    });
    return () => {
      alive = false;
      anim.stop();
    };
  }, [visible, rendered, openAnim, applyMixerResult]);

  const handleAppMute = useCallback((app) => {
    const ch = app.id || app.processName;
    const nextMuted = !app.muted;
    cooldownRef.current[ch] = Date.now() + COOLDOWN_MS;
    setApps((prev) =>
      prev.map((a) => ((a.id || a.processName) === ch ? { ...a, muted: nextMuted } : a))
    );
    setAppAudio({
      id: app.id,
      processName: app.processName,
      volume: app.volume,
      muted: nextMuted,
    });
  }, []);

  const handleAppVolumeChange = useCallback((app, nextVol) => {
    const ch = app.id || app.processName;
    const shouldMute = nextVol <= 0;
    const shouldUnmute = nextVol > 0 && app.muted;
    cooldownRef.current[ch] = Date.now() + COOLDOWN_MS;
    setApps((prev) =>
      prev.map((a) =>
        (a.id || a.processName) === ch
          ? { ...a, volume: nextVol, muted: shouldMute ? true : false }
          : a
      )
    );
    setAppAudio({
      id: app.id,
      processName: app.processName,
      volume: nextVol,
      ...(shouldMute ? { muted: true } : shouldUnmute ? { muted: false } : null),
    });
  }, []);

  const handleAppDragState = useCallback((app, isDragging) => {
    const ch = app.id || app.processName;
    if (isDragging) {
      dragChannelRef.current = ch;
    } else if (dragChannelRef.current === ch) {
      dragChannelRef.current = null;
      cooldownRef.current[ch] = Date.now() + COOLDOWN_MS;
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setError(null);
    const res = await getAudioMixer();
    applyMixerResult(res);
  }, [applyMixerResult]);

  const glassOn = Boolean(C.isLiquidGlass);
  const capsuleStyle = useMemo(
    () => ({
      backgroundColor: C.card,
      ...surface(theme, classicUi ? 20 : Math.min(shape.card, 20)),
      ...(classicUi ? { borderWidth: 1, borderColor: C.hairline } : null),
      ...(glassOn
        ? {
            overflow: 'hidden',
            ...getLiquidGlassBorder(!isLight),
            shadowColor: isLight ? '#0F172A' : '#000000',
            shadowOpacity: isLight ? 0.12 : 0.46,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 7 },
            elevation: 7,
          }
        : null),
    }),
    [theme, classicUi, glassOn, isLight, C.card, C.hairline, shape.card]
  );

  const slideOffset = useMemo(
    () =>
      openAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [direction === 'right' ? -14 : 14, 0],
      }),
    [openAnim, direction]
  );

  if (!rendered) return null;

  const padLeft = Math.max(8, insets.left + 6);
  const padRight = Math.max(8, insets.right + 6);
  const padTop = Math.max(8, insets.top + 6);
  const padBottom = Math.max(8, insets.bottom + 6);

  const hasAnchor =
    Boolean(anchorRect) &&
    Number.isFinite(anchorRect.x) &&
    Number.isFinite(anchorRect.y);

  const statusText = !loadedOnce && apps.length === 0
    ? 'Yükleniyor...'
    : error && apps.length === 0
      ? error
      : apps.length === 0
        ? 'Aktif uygulama yok'
        : null;

  if (direction === 'right') {
    const capsuleW = Math.round(clamp(hasAnchor && anchorRect.width ? anchorRect.width : 52, 48, 60));
    const preferredLeft = hasAnchor ? anchorRect.x + (anchorRect.width || capsuleW) + 8 : padLeft;
    const fitsRight = preferredLeft + capsuleW <= screenW - padRight;
    const left = Math.round(
      fitsRight
        ? preferredLeft
        : Math.max(padLeft, (hasAnchor ? anchorRect.x : screenW - padRight) - capsuleW - 8)
    );
    const rawTop = hasAnchor ? anchorRect.y : padTop;
    const clampedTop = Math.max(padTop, rawTop);
    const vertChromeH = 120;
    const baseFaderH =
      typeof trackSpan === 'number' && trackSpan > 0
        ? Math.round(trackSpan)
        : Math.max(80, Math.round((hasAnchor && anchorRect.height ? anchorRect.height : 180) - 72));
    const maxFaderH = Math.max(64, overlayH - padBottom - clampedTop - vertChromeH);
    const faderH = Math.min(baseFaderH, maxFaderH);
    const top = Math.round(clamp(rawTop, padTop, Math.max(padTop, overlayH - padBottom - (faderH + vertChromeH))));

    return (
      <Modal
        transparent
        visible={rendered}
        animationType="none"
        statusBarTranslucent
        supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
        onRequestClose={onClose}
      >
        <View
          pointerEvents="box-none"
          style={styles.overlayRoot}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h > 0 && h !== overlayH) setOverlayH(h);
          }}
        >
          <Pressable
            style={[StyleSheet.absoluteFill, styles.backdrop]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Ses mikserini kapat"
          />

          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.floatingGroup,
              {
                left,
                top,
                opacity: openAnim,
                transform: [{ translateX: slideOffset }],
              },
            ]}
          >
            {statusText ? (
              <Pressable
                onPress={error ? handleRetry : undefined}
                style={[styles.statusCapsule, capsuleStyle]}
                accessibilityRole={error ? 'button' : 'text'}
                accessibilityLabel={statusText}
              >
                <Ionicons
                  name={error ? 'refresh' : loadedOnce ? 'volume-mute-outline' : 'musical-notes-outline'}
                  size={16}
                  color={error ? ACCENT : C.sub}
                  style={styles.statusIcon}
                />
                <Text style={[styles.statusText, { color: C.sub }]} numberOfLines={1}>
                  {statusText}
                </Text>
              </Pressable>
            ) : (
              <View pointerEvents="box-none" style={styles.vertList}>
                {apps.map((app) => (
                  <VerticalAppCapsule
                    key={app.id || app.processName}
                    app={app}
                    capsuleW={capsuleW}
                    faderH={faderH}
                    capsuleStyle={capsuleStyle}
                    C={C}
                    ACCENT={ACCENT}
                    shape={shape}
                    classicUi={classicUi}
                    isLight={isLight}
                    onMuteToggle={handleAppMute}
                    onVolumeChange={handleAppVolumeChange}
                    onDragStateChange={handleAppDragState}
                  />
                ))}
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>
    );
  }

  const availW = Math.max(200, screenW - padLeft - padRight);
  const capsuleW = Math.round(
    clamp(hasAnchor && anchorRect.width ? anchorRect.width : availW, 200, availW)
  );
  const left = Math.round(
    clamp(
      hasAnchor ? anchorRect.x : (screenW - capsuleW) / 2,
      padLeft,
      Math.max(padLeft, screenW - padRight - capsuleW)
    )
  );
  const anchorY = hasAnchor ? anchorRect.y : overlayH - padBottom - 44;
  const bottom = Math.round(Math.max(padBottom, overlayH - (anchorY - 8)));

  return (
    <Modal
      transparent
      visible={rendered}
      animationType="none"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View
        pointerEvents="box-none"
        style={styles.overlayRoot}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && h !== overlayH) setOverlayH(h);
        }}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Ses mikserini kapat"
        />

        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.floatingGroup,
            {
              left,
              bottom,
              width: capsuleW,
              opacity: openAnim,
              transform: [{ translateY: slideOffset }],
            },
          ]}
        >
          {statusText ? (
            <Pressable
              onPress={error ? handleRetry : undefined}
              style={[styles.statusCapsule, styles.statusCapsuleHor, capsuleStyle]}
              accessibilityRole={error ? 'button' : 'text'}
              accessibilityLabel={statusText}
            >
              <Ionicons
                name={error ? 'refresh' : loadedOnce ? 'volume-mute-outline' : 'musical-notes-outline'}
                size={16}
                color={error ? ACCENT : C.sub}
                style={styles.statusIcon}
              />
              <Text style={[styles.statusText, { color: C.sub }]} numberOfLines={1}>
                {statusText}
              </Text>
            </Pressable>
          ) : (
            <View pointerEvents="box-none" style={styles.horList}>
              {apps.map((app) => (
                <HorizontalAppCapsule
                  key={app.id || app.processName}
                  app={app}
                  capsuleStyle={capsuleStyle}
                  C={C}
                  ACCENT={ACCENT}
                  shape={shape}
                  classicUi={classicUi}
                  isLight={isLight}
                  onMuteToggle={handleAppMute}
                  onVolumeChange={handleAppVolumeChange}
                  onDragStateChange={handleAppDragState}
                />
              ))}
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: 'transparent',
  },
  floatingGroup: {
    position: 'absolute',
  },
  vertList: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  vertCapsule: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 4,
  },
  vertIconTop: {
    marginBottom: 6,
  },
  vertIconBottom: {
    marginTop: 6,
  },
  vertTrackTouch: {
    width: TRACK_TOUCH_W,
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
  },
  vertTrackBg: {
    width: TRACK_VERT_BAR,
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    position: 'absolute',
    left: (TRACK_TOUCH_W - TRACK_VERT_BAR) / 2,
    top: 0,
    bottom: 0,
  },
  vertTrackBgClassic: {
    width: 11,
    left: (TRACK_TOUCH_W - 11) / 2,
  },
  vertTrackFill: {
    width: '100%',
    borderRadius: 999,
    position: 'absolute',
    bottom: 0,
  },
  vertThumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    backgroundColor: '#fff',
    borderWidth: 1,
    left: (TRACK_TOUCH_W - THUMB) / 2,
  },
  vertAppMeta: {
    alignItems: 'center',
    marginTop: 8,
    width: '100%',
  },
  vertAppNameWrap: {
    width: '100%',
    overflow: 'hidden',
    marginTop: 3,
  },
  vertAppName: {
    fontSize: 9.5,
    fontWeight: '600',
  },
  horList: {
    flexDirection: 'column',
    gap: 8,
    width: '100%',
  },
  horCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 12,
    width: '100%',
  },
  horCapsuleClassic: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  horLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  horNameCol: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    width: 54,
    maxWidth: 54,
    overflow: 'hidden',
  },
  horAppNameWrap: {
    width: '100%',
    overflow: 'hidden',
    marginBottom: 1,
  },
  horAppName: {
    fontSize: 9.5,
    fontWeight: '600',
  },
  horTrackTouch: {
    flex: 1,
    height: 34,
    justifyContent: 'center',
    position: 'relative',
  },
  horTrackBg: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  horTrackBgClassic: {
    height: 11,
  },
  horTrackFill: {
    height: '100%',
    borderRadius: 999,
  },
  horThumb: {
    position: 'absolute',
    top: 7,
    width: THUMB,
    height: THUMB,
    backgroundColor: '#fff',
    borderWidth: 1,
  },
  horIconRight: {
    marginLeft: 10,
  },
  mutedGlyph: {
    opacity: 0.4,
  },
  mutedTrack: {
    opacity: 0.45,
  },
  statusCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  statusCapsuleHor: {
    width: '100%',
  },
  statusIcon: {
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
