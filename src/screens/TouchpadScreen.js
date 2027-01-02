import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Pressable } from '../components/Press';
import { LiquidGlass } from '../components/LiquidGlass';
import { useTheme, surface } from '../themes/theme';
import { useResponsive, clamp, shouldUpdateLayoutSize, isStaleOrientationLayout } from '../utils/responsive';
import { buildApiUrl, fetchJson, withTokenQuery } from '../utils/api';

const SCROLL_TAP_THRESHOLD = 8;
const SCROLL_STRIP_GAIN = 0.38;
const TWO_FINGER_SCROLL_GAIN = 0.34;
const PAD_TAP_DIST = 10;
const PAD_TAP_MS = 280;
const PAD_MOVE_DEADZONE = 1.8;
const RAF_IDLE_STOP_MS = 120;
const VELOCITY_EMA_ALPHA = 0.35;
const PONG_TIMEOUT_MS = 3500;
const HTTP_STREAM_TIMEOUT_MS = 1200;
const HTTP_DISCRETE_TIMEOUT_MS = 1400;
const PING_INTERVAL_MS = 15000;
const RECONNECT_STEPS = [400, 1000, 2000];
const GRIP_RIBS = [0, 1, 2, 3, 4];
const BTN_CODE = { left: 'L', right: 'R', middle: 'M' };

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

function buildMouseWsUrl(serverUrl) {
  const apiUrl = buildApiUrl('/ws/mouse') || '';
  const qIdx = apiUrl.indexOf('?');
  const query = qIdx >= 0 ? apiUrl.slice(qIdx) : '';
  const fallbackBase = (qIdx >= 0 ? apiUrl.slice(0, qIdx) : apiUrl).replace(/\/ws\/mouse\/?$/i, '');
  const rawBase = String(serverUrl || '').trim() || fallbackBase;
  if (!rawBase) return '';

  let base = rawBase.replace(/\/+$/, '').replace(/\/ws\/mouse$/i, '');
  if (/^https:\/\//i.test(base)) {
    base = base.replace(/^https:\/\//i, 'wss://');
  } else if (/^http:\/\//i.test(base)) {
    base = base.replace(/^http:\/\//i, 'ws://');
  } else if (!/^wss?:\/\//i.test(base)) {
    base = `ws://${base}`;
  }
  base = base.replace(/\/+$/, '');
  return withTokenQuery(`${base}/ws/mouse${query}`);
}

function computeAccelGain(speedPxPerMs) {
  const s = Math.max(0, speedPxPerMs);
  return 1.5 + 2.1 * (1 - Math.exp(-s * 0.85));
}

function evtTimestamp(evt, fallback) {
  const ts = evt && evt.nativeEvent ? Number(evt.nativeEvent.timestamp) : NaN;
  return Number.isFinite(ts) && ts > 0 ? ts : fallback;
}

function formatWsCommand(payload) {
  if (!payload) return '';
  if (payload.action === 'move') return `M ${payload.dx} ${payload.dy}`;
  if (payload.action === 'scroll') return `W ${payload.delta}`;
  const code = BTN_CODE[payload.button] || 'L';
  if (payload.action === 'click') return `C ${code}`;
  if (payload.action === 'down') return `D ${code}`;
  if (payload.action === 'up') return `U ${code}`;
  return '';
}

const TouchpadScreen = React.memo(function TouchpadScreen({
  isActive = true,
  serverUrl,
  connected = false,
  haptics = true,
  portrait = true,
  chromeVisible = true,
  onToggleChrome,
}) {
  const theme = useTheme();
  const { C, ACCENT, RED, shape, classicUi, isLight } = theme;
  const r = useResponsive();
  const isPortrait = r.isPortrait;
  const isLandscape = r.isLandscape;
  const orientation = r.orientation;
  const edgeInsets = r.edgeInsets;
  const hasBitmapTexture = Boolean(shape && (shape.pixel || shape.skin));
  const glassOn = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const isDark = !isLight;
  const showSheen = glassOn;

  const [wsState, setWsState] = useState('idle');
  const [surfaceSize, setSurfaceSize] = useState({ w: 0, h: 0 });

  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;
  const hapticsRef = useRef(haptics);
  hapticsRef.current = haptics;
  const isLandscapeRef = useRef(isLandscape);
  isLandscapeRef.current = isLandscape;
  const prevOrientationRef = useRef(orientation);

  const wsRef = useRef(null);
  const pingTimerRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const pongTimerRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const connectSocketRef = useRef(null);
  const rafRef = useRef(null);
  const lastQueueRef = useRef(0);
  const pendingMoveRef = useRef({ dx: 0, dy: 0 });
  const pendingScrollRef = useRef(0);
  const httpMoveInFlightRef = useRef(false);
  const httpScrollInFlightRef = useRef(false);
  const httpDiscreteQueueRef = useRef(Promise.resolve());
  const heldButtonsRef = useRef({ left: false, right: false });
  const lastScrollHapticRef = useRef(0);

  const leftScale = useRef(new Animated.Value(1)).current;
  const leftGlow = useRef(new Animated.Value(0)).current;
  const rightScale = useRef(new Animated.Value(1)).current;
  const rightGlow = useRef(new Animated.Value(0)).current;
  const scrollScale = useRef(new Animated.Value(1)).current;
  const scrollGlow = useRef(new Animated.Value(0)).current;
  const padGlow = useRef(new Animated.Value(0)).current;

  const triggerHaptic = useCallback((kind) => {
    if (!hapticsRef.current) return;
    if (Platform.OS === 'ios') {
      if (kind === 'tick') {
        Haptics.selectionAsync().catch(() => {});
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      return;
    }
    if (Platform.OS === 'android') {
      Vibration.vibrate(kind === 'tick' ? 4 : 8);
    }
  }, []);

  const animateSpring = useCallback((anim, toValue) => {
    Animated.spring(anim, {
      toValue,
      stiffness: 360,
      damping: 24,
      mass: 0.65,
      useNativeDriver: true,
    }).start();
  }, []);

  const animateOpacity = useCallback((anim, toValue, duration = 120, delay = 0) => {
    anim.stopAnimation();
    Animated.timing(anim, {
      toValue,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  const clearFlushTimer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const flushHttpMove = useCallback(() => {
    if (httpMoveInFlightRef.current) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) return;
    const pm = pendingMoveRef.current;
    const dx = Math.trunc(pm.dx);
    const dy = Math.trunc(pm.dy);
    if (dx === 0 && dy === 0) return;
    pm.dx -= dx;
    pm.dy -= dy;
    httpMoveInFlightRef.current = true;
    fetchJson('/api/mouse', {
      method: 'POST',
      body: { action: 'move', dx, dy },
      timeout: HTTP_STREAM_TIMEOUT_MS,
    })
      .catch(() => {})
      .finally(() => {
        httpMoveInFlightRef.current = false;
        if (!isActiveRef.current) return;
        const activeWs = wsRef.current;
        if (activeWs && activeWs.readyState === WebSocket.OPEN) return;
        const rem = pendingMoveRef.current;
        if (Math.trunc(rem.dx) !== 0 || Math.trunc(rem.dy) !== 0) {
          flushHttpMove();
        }
      });
  }, []);

  const flushHttpScroll = useCallback(() => {
    if (httpScrollInFlightRef.current) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) return;
    const delta = Math.trunc(pendingScrollRef.current);
    if (delta === 0) return;
    pendingScrollRef.current -= delta;
    httpScrollInFlightRef.current = true;
    fetchJson('/api/mouse', {
      method: 'POST',
      body: { action: 'scroll', delta },
      timeout: HTTP_STREAM_TIMEOUT_MS,
    })
      .catch(() => {})
      .finally(() => {
        httpScrollInFlightRef.current = false;
        if (!isActiveRef.current) return;
        const activeWs = wsRef.current;
        if (activeWs && activeWs.readyState === WebSocket.OPEN) return;
        if (Math.trunc(pendingScrollRef.current) !== 0) {
          flushHttpScroll();
        }
      });
  }, []);

  const flushPendingNow = useCallback(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      let sent = false;
      const pm = pendingMoveRef.current;
      const dx = Math.trunc(pm.dx);
      const dy = Math.trunc(pm.dy);
      if (dx !== 0 || dy !== 0) {
        pm.dx -= dx;
        pm.dy -= dy;
        try {
          ws.send(`M ${dx} ${dy}`);
          sent = true;
        } catch (_e) {}
      }
      const delta = Math.trunc(pendingScrollRef.current);
      if (delta !== 0) {
        pendingScrollRef.current -= delta;
        try {
          ws.send(`W ${delta}`);
          sent = true;
        } catch (_e) {}
      }
      return;
    }
    flushHttpMove();
    flushHttpScroll();
  }, [flushHttpMove, flushHttpScroll]);

  const scheduleStreamFlush = useCallback(() => {
    lastQueueRef.current = Date.now();
    if (rafRef.current !== null) return;
    const tick = () => {
      rafRef.current = null;
      flushPendingNow();
      const pm = pendingMoveRef.current;
      const hasPending =
        Math.trunc(pm.dx) !== 0 ||
        Math.trunc(pm.dy) !== 0 ||
        Math.trunc(pendingScrollRef.current) !== 0;
      if (hasPending || Date.now() - lastQueueRef.current < RAF_IDLE_STOP_MS) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [flushPendingNow]);

  const queueMove = useCallback(
    (dx, dy) => {
      pendingMoveRef.current.dx += dx;
      pendingMoveRef.current.dy += dy;
      scheduleStreamFlush();
    },
    [scheduleStreamFlush]
  );

  const queueScroll = useCallback(
    (delta) => {
      pendingScrollRef.current += delta;
      scheduleStreamFlush();
    },
    [scheduleStreamFlush]
  );

  const sendDiscrete = useCallback(
    (payload) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        flushPendingNow();
        const cmd = formatWsCommand(payload);
        if (cmd) {
          try {
            ws.send(cmd);
            return;
          } catch (_e) {}
        }
      }
      const next = httpDiscreteQueueRef.current
        .catch(() => {})
        .then(() =>
          fetchJson('/api/mouse', {
            method: 'POST',
            body: payload,
            timeout: HTTP_DISCRETE_TIMEOUT_MS,
          })
        )
        .catch(() => {});
      httpDiscreteQueueRef.current = next;
    },
    [flushPendingNow]
  );

  const releaseAllButtons = useCallback(() => {
    if (heldButtonsRef.current.left) {
      heldButtonsRef.current.left = false;
      animateSpring(leftScale, 1);
      animateOpacity(leftGlow, 0, 100);
      sendDiscrete({ action: 'up', button: 'left' });
    }
    if (heldButtonsRef.current.right) {
      heldButtonsRef.current.right = false;
      animateSpring(rightScale, 1);
      animateOpacity(rightGlow, 0, 100);
      sendDiscrete({ action: 'up', button: 'right' });
    }
  }, [animateSpring, animateOpacity, leftScale, leftGlow, rightScale, rightGlow, sendDiscrete]);

  const clearSocketTimers = useCallback(() => {
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
    if (pongTimerRef.current) {
      clearTimeout(pongTimerRef.current);
      pongTimerRef.current = null;
    }
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const closeSocketClean = useCallback(() => {
    clearSocketTimers();
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close(1000, 'paused');
        }
      } catch (_e) {}
    }
  }, [clearSocketTimers]);

  const scheduleReconnect = useCallback(() => {
    if (!isActiveRef.current || reconnectTimerRef.current) return;
    const idx = Math.min(reconnectAttemptRef.current, RECONNECT_STEPS.length - 1);
    const delay = RECONNECT_STEPS[idx];
    reconnectAttemptRef.current += 1;
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      if (isActiveRef.current && connectSocketRef.current) connectSocketRef.current();
    }, delay);
  }, []);

  const handleSocketLost = useCallback(
    (ws) => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      if (pongTimerRef.current) {
        clearTimeout(pongTimerRef.current);
        pongTimerRef.current = null;
      }
      try {
        ws.close();
      } catch (_e) {}
      setWsState('closed');
      scheduleReconnect();
    },
    [scheduleReconnect]
  );

  const connectSocket = useCallback(() => {
    if (!isActiveRef.current) return;
    closeSocketClean();
    const url = buildMouseWsUrl(serverUrl);
    if (!url) {
      setWsState('closed');
      return;
    }
    setWsState('connecting');
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (_e) {
      setWsState('closed');
      scheduleReconnect();
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws || !isActiveRef.current) {
        try {
          ws.close(1000, 'stale');
        } catch (_e) {}
        return;
      }
      reconnectAttemptRef.current = 0;
      setWsState('open');
      if (pingTimerRef.current) clearInterval(pingTimerRef.current);
      pingTimerRef.current = setInterval(() => {
        if (wsRef.current === ws && ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ type: 'ping' }));
          } catch (_e) {}
          if (!pongTimerRef.current) {
            pongTimerRef.current = setTimeout(() => {
              pongTimerRef.current = null;
              handleSocketLost(ws);
            }, PONG_TIMEOUT_MS);
          }
        }
      }, PING_INTERVAL_MS);
    };

    ws.onmessage = (e) => {
      if (wsRef.current !== ws) return;
      const data = e && e.data;
      let isPong = false;
      if (typeof data === 'string') {
        const trimmed = data.trim();
        if (trimmed.toUpperCase() === 'PONG') {
          isPong = true;
        } else if (trimmed.charAt(0) === '{') {
          try {
            const msg = JSON.parse(trimmed);
            isPong = Boolean(msg) && msg.type === 'pong';
          } catch (_err) {}
        }
      }
      if (isPong && pongTimerRef.current) {
        clearTimeout(pongTimerRef.current);
        pongTimerRef.current = null;
      }
    };

    ws.onerror = () => {};

    ws.onclose = () => {
      handleSocketLost(ws);
    };
  }, [serverUrl, closeSocketClean, scheduleReconnect, handleSocketLost]);

  connectSocketRef.current = connectSocket;

  useEffect(() => {
    if (!isActive) {
      releaseAllButtons();
      clearFlushTimer();
      pendingMoveRef.current = { dx: 0, dy: 0 };
      pendingScrollRef.current = 0;
      closeSocketClean();
      setWsState('idle');
      return undefined;
    }
    reconnectAttemptRef.current = 0;
    connectSocket();
    return () => {
      releaseAllButtons();
      clearFlushTimer();
      pendingMoveRef.current = { dx: 0, dy: 0 };
      pendingScrollRef.current = 0;
      closeSocketClean();
    };
  }, [isActive, serverUrl, connectSocket, closeSocketClean, clearFlushTimer, releaseAllButtons]);

  const handleLeftIn = useCallback(() => {
    heldButtonsRef.current.left = true;
    animateSpring(leftScale, 0.96);
    animateOpacity(leftGlow, 1, 70);
    triggerHaptic('click');
    sendDiscrete({ action: 'down', button: 'left' });
  }, [animateSpring, animateOpacity, leftScale, leftGlow, triggerHaptic, sendDiscrete]);

  const handleLeftOut = useCallback(() => {
    animateSpring(leftScale, 1);
    animateOpacity(leftGlow, 0, 130);
    if (!heldButtonsRef.current.left) return;
    heldButtonsRef.current.left = false;
    sendDiscrete({ action: 'up', button: 'left' });
  }, [animateSpring, animateOpacity, leftScale, leftGlow, sendDiscrete]);

  const handleRightIn = useCallback(() => {
    heldButtonsRef.current.right = true;
    animateSpring(rightScale, 0.96);
    animateOpacity(rightGlow, 1, 70);
    triggerHaptic('click');
    sendDiscrete({ action: 'down', button: 'right' });
  }, [animateSpring, animateOpacity, rightScale, rightGlow, triggerHaptic, sendDiscrete]);

  const handleRightOut = useCallback(() => {
    animateSpring(rightScale, 1);
    animateOpacity(rightGlow, 0, 130);
    if (!heldButtonsRef.current.right) return;
    heldButtonsRef.current.right = false;
    sendDiscrete({ action: 'up', button: 'right' });
  }, [animateSpring, animateOpacity, rightScale, rightGlow, sendDiscrete]);

  const scrollStateRef = useRef({
    scrolling: false,
    lastDy: 0,
    hapticAcc: 0,
    cancelled: false,
  });

  const scrollCallbacksRef = useRef({});
  scrollCallbacksRef.current = {
    queueScroll,
    flushPendingNow,
    sendDiscrete,
    triggerHaptic,
    animateSpring,
    animateOpacity,
  };

  const scrollResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        scrollStateRef.current = { scrolling: false, lastDy: 0, hapticAcc: 0, cancelled: false };
        scrollCallbacksRef.current.animateSpring(scrollScale, 0.97);
        scrollCallbacksRef.current.animateOpacity(scrollGlow, 1, 80);
      },
      onPanResponderMove: (_, gs) => {
        const st = scrollStateRef.current;
        if (st.cancelled) return;
        if (!st.scrolling && Math.abs(gs.dy) >= SCROLL_TAP_THRESHOLD) {
          st.scrolling = true;
          st.lastDy = gs.dy;
          st.hapticAcc = 0;
          return;
        }
        if (!st.scrolling) return;
        const stepDy = gs.dy - st.lastDy;
        st.lastDy = gs.dy;
        if (Math.abs(stepDy) < 0.2) return;
        scrollCallbacksRef.current.queueScroll(-stepDy * SCROLL_STRIP_GAIN);
        st.hapticAcc += Math.abs(stepDy);
        const now = Date.now();
        if (st.hapticAcc >= 28 && now - lastScrollHapticRef.current >= 75) {
          st.hapticAcc = 0;
          lastScrollHapticRef.current = now;
          scrollCallbacksRef.current.triggerHaptic('tick');
        }
      },
      onPanResponderRelease: (_, gs) => {
        const st = scrollStateRef.current;
        scrollCallbacksRef.current.animateSpring(scrollScale, 1);
        if (st.cancelled) {
          st.cancelled = false;
          st.scrolling = false;
          scrollCallbacksRef.current.animateOpacity(scrollGlow, 0, 100);
          return;
        }
        if (!st.scrolling && Math.abs(gs.dy) < SCROLL_TAP_THRESHOLD) {
          scrollCallbacksRef.current.triggerHaptic('click');
          scrollCallbacksRef.current.sendDiscrete({ action: 'click', button: 'middle' });
          scrollCallbacksRef.current.animateOpacity(scrollGlow, 0, 150, 120);
        } else {
          scrollCallbacksRef.current.flushPendingNow();
          scrollCallbacksRef.current.animateOpacity(scrollGlow, 0, 130);
        }
        st.scrolling = false;
      },
      onPanResponderTerminate: () => {
        scrollStateRef.current.cancelled = false;
        scrollStateRef.current.scrolling = false;
        scrollCallbacksRef.current.flushPendingNow();
        scrollCallbacksRef.current.animateSpring(scrollScale, 1);
        scrollCallbacksRef.current.animateOpacity(scrollGlow, 0, 130);
      },
    })
  ).current;

  const padStateRef = useRef({
    startTime: 0,
    maxTouches: 0,
    prevTouchCount: 0,
    moved: false,
    travel: 0,
    lastGsDx: 0,
    lastGsDy: 0,
    lastTwoY: 0,
    lastMoveTime: 0,
    velEma: 0,
    twoFingerActive: false,
    scrollHapticAcc: 0,
    cancelled: false,
  });

  const padCallbacksRef = useRef({});
  padCallbacksRef.current = {
    queueMove,
    queueScroll,
    flushPendingNow,
    sendDiscrete,
    triggerHaptic,
    animateOpacity,
  };

  const handlePadTouchStart = useCallback((evt) => {
    if (padStateRef.current.cancelled) return;
    const touches = (evt.nativeEvent && evt.nativeEvent.touches) || [];
    const count = touches.length;
    if (count > padStateRef.current.maxTouches) {
      padStateRef.current.maxTouches = count;
    }
    if (count >= 2 && !padStateRef.current.twoFingerActive) {
      padStateRef.current.twoFingerActive = true;
      padStateRef.current.prevTouchCount = count;
      padStateRef.current.lastTwoY = (touches[0].pageY + touches[1].pageY) / 2;
      if (!padStateRef.current.moved) {
        pendingMoveRef.current.dx = 0;
        pendingMoveRef.current.dy = 0;
      }
    }
  }, []);

  const padResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (evt, gs) => {
        const touches = (evt.nativeEvent && evt.nativeEvent.touches) || [];
        const count = Math.max(touches.length, gs.numberActiveTouches || 1);
        const now = Date.now();
        const twoY =
          touches.length >= 2
            ? (touches[0].pageY + touches[1].pageY) / 2
            : touches.length >= 1
              ? touches[0].pageY
              : gs.y0;
        padStateRef.current = {
          startTime: now,
          maxTouches: count,
          prevTouchCount: count,
          moved: false,
          travel: 0,
          lastGsDx: 0,
          lastGsDy: 0,
          lastTwoY: twoY,
          lastMoveTime: evtTimestamp(evt, now),
          velEma: 0,
          twoFingerActive: count >= 2,
          scrollHapticAcc: 0,
          cancelled: false,
        };
        padCallbacksRef.current.animateOpacity(padGlow, 1, 90);
      },
      onPanResponderMove: (evt, gs) => {
        const st = padStateRef.current;
        if (st.cancelled) return;
        const touches = (evt.nativeEvent && evt.nativeEvent.touches) || [];
        const count = Math.max(touches.length, gs.numberActiveTouches || 1);
        const now = Date.now();
        const ts = evtTimestamp(evt, now);
        if (count > st.maxTouches) st.maxTouches = count;

        if (count >= 2) {
          const avgY =
            touches.length >= 2
              ? (touches[0].pageY + touches[1].pageY) / 2
              : gs.moveY;
          if (!st.twoFingerActive || st.prevTouchCount < 2) {
            st.twoFingerActive = true;
            st.prevTouchCount = count;
            st.lastTwoY = avgY;
            st.lastMoveTime = ts;
            if (!st.moved) {
              pendingMoveRef.current.dx = 0;
              pendingMoveRef.current.dy = 0;
            }
            return;
          }
          const stepY = avgY - st.lastTwoY;
          st.lastTwoY = avgY;
          st.lastMoveTime = ts;
          st.travel += Math.abs(stepY);
          if (st.travel >= SCROLL_TAP_THRESHOLD) {
            st.moved = true;
            if (Math.abs(stepY) >= 0.2) {
              padCallbacksRef.current.queueScroll(-stepY * TWO_FINGER_SCROLL_GAIN);
              st.scrollHapticAcc += Math.abs(stepY);
              if (st.scrollHapticAcc >= 32 && now - lastScrollHapticRef.current >= 80) {
                st.scrollHapticAcc = 0;
                lastScrollHapticRef.current = now;
                padCallbacksRef.current.triggerHaptic('tick');
              }
            }
          }
          return;
        }

        if (st.twoFingerActive) {
          st.prevTouchCount = 1;
          return;
        }

        if (st.prevTouchCount !== 1) {
          st.prevTouchCount = 1;
          st.lastGsDx = gs.dx;
          st.lastGsDy = gs.dy;
          st.lastMoveTime = ts;
          st.velEma = 0;
          return;
        }

        const rawDx = gs.dx - st.lastGsDx;
        const rawDy = gs.dy - st.lastGsDy;
        st.lastGsDx = gs.dx;
        st.lastGsDy = gs.dy;
        const rawDt = ts - st.lastMoveTime;
        const dt = Math.max(4, Math.min(50, Number.isFinite(rawDt) && rawDt > 0 ? rawDt : 16));
        st.lastMoveTime = ts;

        const stepDist = Math.hypot(rawDx, rawDy);
        if (stepDist < 0.05) return;
        st.travel += stepDist;

        if (!st.moved) {
          if (st.travel < PAD_MOVE_DEADZONE) return;
          st.moved = true;
        }

        const vel = stepDist / dt;
        st.velEma = st.velEma > 0 ? st.velEma + VELOCITY_EMA_ALPHA * (vel - st.velEma) : vel;
        const gain = computeAccelGain(st.velEma);
        padCallbacksRef.current.queueMove(rawDx * gain, rawDy * gain);
      },
      onPanResponderRelease: () => {
        const st = padStateRef.current;
        if (st.cancelled) {
          st.cancelled = false;
          st.twoFingerActive = false;
          padCallbacksRef.current.animateOpacity(padGlow, 0, 100);
          return;
        }
        const elapsed = Date.now() - st.startTime;
        if (!st.moved && st.travel < PAD_TAP_DIST && elapsed <= PAD_TAP_MS) {
          if (st.maxTouches >= 2) {
            padCallbacksRef.current.triggerHaptic('click');
            padCallbacksRef.current.sendDiscrete({ action: 'click', button: 'right' });
          } else {
            padCallbacksRef.current.triggerHaptic('click');
            padCallbacksRef.current.sendDiscrete({ action: 'click', button: 'left' });
          }
        } else {
          padCallbacksRef.current.flushPendingNow();
        }
        st.twoFingerActive = false;
        padCallbacksRef.current.animateOpacity(padGlow, 0, 150);
      },
      onPanResponderTerminate: () => {
        padStateRef.current.cancelled = false;
        padStateRef.current.twoFingerActive = false;
        padCallbacksRef.current.flushPendingNow();
        padCallbacksRef.current.animateOpacity(padGlow, 0, 150);
      },
    })
  ).current;

  const cancelActiveGestures = useCallback(() => {
    releaseAllButtons();
    clearFlushTimer();
    pendingMoveRef.current = { dx: 0, dy: 0 };
    pendingScrollRef.current = 0;
    scrollStateRef.current = { scrolling: false, lastDy: 0, hapticAcc: 0, cancelled: true };
    padStateRef.current = {
      startTime: 0,
      maxTouches: 0,
      prevTouchCount: 0,
      moved: false,
      travel: 0,
      lastGsDx: 0,
      lastGsDy: 0,
      lastTwoY: 0,
      lastMoveTime: 0,
      velEma: 0,
      twoFingerActive: false,
      scrollHapticAcc: 0,
      cancelled: true,
    };
    animateSpring(scrollScale, 1);
    animateOpacity(scrollGlow, 0, 100);
    animateOpacity(padGlow, 0, 100);
  }, [releaseAllButtons, clearFlushTimer, animateSpring, animateOpacity, scrollScale, scrollGlow, padGlow]);

  useEffect(() => {
    if (prevOrientationRef.current === orientation) return;
    prevOrientationRef.current = orientation;
    cancelActiveGestures();
  }, [orientation, cancelActiveGestures]);

  const handleRootLayout = useCallback((e) => {
    const layout = e && e.nativeEvent ? e.nativeEvent.layout : null;
    if (!layout) return;
    const nw = Number.isFinite(layout.width) ? Math.round(layout.width) : 0;
    const nh = Number.isFinite(layout.height) ? Math.round(layout.height) : 0;
    if (nw <= 0 || nh <= 0) return;
    if (isStaleOrientationLayout(nw, nh, isLandscapeRef.current)) return;
    const next = { w: nw, h: nh };
    setSurfaceSize((prev) => (shouldUpdateLayoutSize(prev, next, 1) ? next : prev));
  }, []);

  const isShortLand = r.isShortLandscape;
  const usableW = Math.max(240, Math.round(r.width - edgeInsets.left - edgeInsets.right));
  const usableH = Math.max(200, Math.round(r.height - edgeInsets.top - edgeInsets.bottom));
  const hasValidSurface =
    surfaceSize.w > 0 &&
    surfaceSize.h > 0 &&
    !isStaleOrientationLayout(surfaceSize.w, surfaceSize.h, isLandscape);
  const layoutW = hasValidSurface ? Math.min(surfaceSize.w, usableW) : usableW;
  const layoutH = hasValidSurface ? Math.min(surfaceSize.h, usableH) : usableH;

  const padH = r.isCompact ? 12 : 16;
  const controlGap = isShortLand ? 8 : 10;
  const controlRowH = isPortrait
    ? clamp(Math.round(layoutH * 0.12), 74, 104)
    : clamp(Math.round(layoutH * 0.21), 58, 84);
  const scrollStripW = isPortrait
    ? clamp(Math.round(layoutW * 0.165), 54, 72)
    : clamp(Math.round(layoutW * 0.1), 54, 74);
  const btnRadius = classicUi ? 18 : Math.min(shape.tile || 16, 20);
  const stripRadius = classicUi ? 16 : Math.min(shape.tile || 14, 18);
  const padRadius = classicUi ? 22 : Math.min(shape.card || 20, 24);

  const statusMeta = useMemo(() => {
    if (wsState === 'open') {
      return {
        color: C.green,
        glow: 'rgba(48,209,88,0.28)',
        a11y: 'Fare bağlantısı: WebSocket aktif',
      };
    }
    if (connected) {
      return {
        color: '#F59E0B',
        glow: 'rgba(245,158,11,0.26)',
        a11y: 'Yavaş Mod (HTTP)',
      };
    }
    return {
      color: withAlpha(RED, 0.86),
      glow: 'rgba(255,69,58,0.22)',
      a11y: 'Fare bağlantısı: Çevrimdışı',
    };
  }, [wsState, connected, C.green, RED]);

  const glassBtnTint = isDark ? 'rgba(14,18,28,0.28)' : 'rgba(255,255,255,0.34)';
  const glassScrollTint = isDark ? 'rgba(12,16,24,0.32)' : 'rgba(255,255,255,0.38)';
  const glassPadTint = isDark ? 'rgba(12,16,24,0.24)' : 'rgba(255,255,255,0.30)';

  const renderClickButton = (side) => {
    const isLeft = side === 'left';
    const scaleVal = isLeft ? leftScale : rightScale;
    const glowVal = isLeft ? leftGlow : rightGlow;
    const a11yLabel = isLeft ? 'Sol tık' : 'Sağ tık';
    const onIn = isLeft ? handleLeftIn : handleRightIn;
    const onOut = isLeft ? handleLeftOut : handleRightOut;

    const activeOverlay = glassOn ? (
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: glowVal,
            borderRadius: btnRadius,
            borderWidth: 1.5,
            borderColor: withAlpha(ACCENT, isDark ? 0.78 : 0.62),
            overflow: 'hidden',
          },
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(ACCENT, isDark ? 0.28 : 0.18), withAlpha(ACCENT, 0.05)]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    ) : (
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: glowVal,
            borderRadius: btnRadius,
            backgroundColor: C.accentSoft,
            borderWidth: 1.5,
            borderColor: ACCENT,
          },
        ]}
      />
    );

    return (
      <Animated.View style={[ts.clickBtnWrap, { transform: [{ scale: scaleVal }] }]}>
        <Pressable
          onPressIn={onIn}
          onPressOut={onOut}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={ts.fullFlex}
        >
          {glassOn ? (
            <LiquidGlass
              radius={btnRadius}
              variant="card"
              isDark={isDark}
              isInteractive
              rim={showSheen}
              tintColor={glassBtnTint}
              style={[ts.fullFlex, isLight ? ts.lightCardShadow : ts.darkGlassShadow]}
            >
              {activeOverlay}
            </LiquidGlass>
          ) : (
            <View
              style={[
                ts.fullFlex,
                surface(theme, btnRadius),
                {
                  backgroundColor: C.card,
                  borderColor: C.hairline,
                  borderWidth: 1,
                  overflow: 'hidden',
                },
              ]}
            >
              {activeOverlay}
            </View>
          )}
        </Pressable>
      </Animated.View>
    );
  };

  const ribIdleColor = glassOn
    ? isDark
      ? 'rgba(255,255,255,0.22)'
      : 'rgba(15,23,42,0.16)'
    : C.dim;
  const ribActiveColor = withAlpha(ACCENT, isDark ? 0.9 : 0.82);

  const scrollStripInner = (
    <View style={ts.scrollInner}>
      {glassOn ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: scrollGlow,
              borderRadius: stripRadius,
              borderWidth: 1.5,
              borderColor: withAlpha(ACCENT, isDark ? 0.78 : 0.62),
              overflow: 'hidden',
            },
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              withAlpha(ACCENT, isDark ? 0.24 : 0.14),
              withAlpha(ACCENT, isDark ? 0.08 : 0.04),
              withAlpha(ACCENT, isDark ? 0.24 : 0.14),
            ]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: scrollGlow,
              borderRadius: stripRadius,
              backgroundColor: C.accentSoft,
              borderWidth: 1.5,
              borderColor: ACCENT,
            },
          ]}
        />
      )}

      <View style={ts.ribStack}>
        <View style={[ts.ribGroup, isShortLand && ts.ribGroupShort]}>
          {GRIP_RIBS.map((idx) => {
            const isMid = idx === 2;
            return (
              <View
                key={idx}
                style={[
                  ts.ribLine,
                  {
                    width: isMid ? 22 : idx === 1 || idx === 3 ? 18 : 14,
                    backgroundColor: ribIdleColor,
                  },
                ]}
              />
            );
          })}
        </View>
        <Animated.View
          pointerEvents="none"
          style={[ts.ribGroupOverlay, isShortLand && ts.ribGroupShort, { opacity: scrollGlow }]}
        >
          {GRIP_RIBS.map((idx) => {
            const isMid = idx === 2;
            return (
              <View
                key={idx}
                style={[
                  ts.ribLine,
                  {
                    width: isMid ? 22 : idx === 1 || idx === 3 ? 18 : 14,
                    backgroundColor: isMid ? ribActiveColor : withAlpha(ACCENT, isDark ? 0.56 : 0.48),
                  },
                ]}
              />
            );
          })}
        </Animated.View>
      </View>
    </View>
  );

  const padInner = (
    <View style={ts.padInner}>
      {glassOn ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: padGlow,
              borderRadius: padRadius,
              borderWidth: 1.5,
              borderColor: withAlpha(ACCENT, isDark ? 0.54 : 0.42),
              overflow: 'hidden',
            },
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              withAlpha(ACCENT, isDark ? 0.12 : 0.07),
              'rgba(255,255,255,0)',
              withAlpha(ACCENT, isDark ? 0.08 : 0.05),
            ]}
            locations={[0, 0.5, 1]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: padGlow,
              borderRadius: padRadius,
              borderWidth: 1.5,
              borderColor: withAlpha(ACCENT, 0.48),
            },
          ]}
        />
      )}
    </View>
  );

  const grabberColor = chromeVisible
    ? glassOn
      ? isDark
        ? 'rgba(255,255,255,0.30)'
        : 'rgba(15,23,42,0.22)'
      : C.dim
    : withAlpha(ACCENT, isDark ? 0.85 : 0.78);

  return (
    <View
      onLayout={handleRootLayout}
      style={[
        ts.root,
        {
          paddingHorizontal: padH,
          paddingTop: isShortLand ? 4 : 6,
          paddingBottom: isShortLand ? 8 : 12,
        },
      ]}
    >
      {typeof onToggleChrome === 'function' ? (
        <Pressable
          onPress={onToggleChrome}
          accessibilityRole="button"
          accessibilityLabel="Gezinme çubuğunu göster veya gizle"
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <View style={[ts.topStrip, isShortLand && ts.topStripShort]}>
        {typeof onToggleChrome === 'function' ? (
          <Pressable
            onPress={onToggleChrome}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Gezinme çubuğunu göster veya gizle"
            style={ts.grabberTouch}
          >
            <View style={[ts.grabberBar, { backgroundColor: grabberColor }]} />
          </Pressable>
        ) : null}

        <View
          accessible
          accessibilityLabel={statusMeta.a11y}
          style={[ts.statusDotHalo, { backgroundColor: statusMeta.glow }]}
        >
          <View
            style={[
              ts.statusDot,
              {
                backgroundColor: statusMeta.color,
                shadowColor: statusMeta.color,
              },
            ]}
          />
        </View>
      </View>

      <View
        style={[
          ts.controlRow,
          {
            height: controlRowH,
            gap: controlGap,
            marginBottom: controlGap,
          },
        ]}
      >
        {renderClickButton('left')}

        <Animated.View
          {...scrollResponder.panHandlers}
          accessibilityRole="adjustable"
          accessibilityLabel="Kaydırma şeridi ve orta tık"
          style={[
            ts.scrollWrap,
            {
              width: scrollStripW,
              transform: [{ scale: scrollScale }],
            },
          ]}
        >
          {glassOn ? (
            <LiquidGlass
              radius={stripRadius}
              variant="card"
              isDark={isDark}
              isInteractive
              rim={showSheen}
              tintColor={glassScrollTint}
              style={[ts.fullFlex, isLight ? ts.lightCardShadow : ts.darkGlassShadow]}
            >
              {scrollStripInner}
            </LiquidGlass>
          ) : (
            <View
              style={[
                ts.fullFlex,
                surface(theme, stripRadius),
                {
                  backgroundColor: C.key,
                  borderColor: C.hairline,
                  borderWidth: 1,
                  overflow: 'hidden',
                },
              ]}
            >
              {scrollStripInner}
            </View>
          )}
        </Animated.View>

        {renderClickButton('right')}
      </View>

      <View
        {...padResponder.panHandlers}
        onTouchStart={handlePadTouchStart}
        accessibilityLabel="Dokunmatik fare yüzeyi"
        style={ts.padWrap}
      >
        {glassOn ? (
          <LiquidGlass
            radius={padRadius}
            variant="card"
            isDark={isDark}
            isInteractive
            rim={showSheen}
            intensity={isDark ? 34 : 42}
            tintColor={glassPadTint}
            style={[ts.fullFlex, isLight ? ts.lightPadShadow : ts.darkPadShadow]}
          >
            {padInner}
          </LiquidGlass>
        ) : (
          <View
            style={[
              ts.fullFlex,
              surface(theme, padRadius),
              {
                backgroundColor: C.card,
                borderColor: C.hairline,
                borderWidth: 1,
                overflow: 'hidden',
              },
            ]}
          >
            {padInner}
          </View>
        )}
      </View>
    </View>
  );
});

export default TouchpadScreen;

const ts = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  fullFlex: {
    flex: 1,
  },
  topStrip: {
    height: 22,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  topStripShort: {
    height: 18,
    marginBottom: 6,
  },
  grabberTouch: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grabberBar: {
    width: 38,
    height: 4,
    borderRadius: 999,
  },
  statusDotHalo: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    shadowOpacity: 0.85,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  clickBtnWrap: {
    flex: 1,
  },
  scrollWrap: {
    alignSelf: 'stretch',
  },
  scrollInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ribStack: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ribGroup: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  ribGroupOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  ribGroupShort: {
    gap: 3.5,
  },
  ribLine: {
    height: 2,
    borderRadius: 999,
  },
  padWrap: {
    flex: 1,
  },
  padInner: {
    flex: 1,
    position: 'relative',
  },
  lightCardShadow: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  darkGlassShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.36,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  lightPadShadow: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  darkPadShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.44,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 7,
  },
});
