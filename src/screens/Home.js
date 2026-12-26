import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Pressable } from '../components/Press';
import { GlassCardSheen } from '../components/LiquidGlass';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, surface, fontOf } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { SkinTexture, isKit } from '../themes/SkinKit';
import {
  packHalfLayout,
  resolveFreeLayout,
  findNearestFreeSlot,
  sizeOf,
  isShortcutWidget,
  widgetDef,
} from '../data/settings';
import { useUiScale, scaleFonts } from '../utils/responsive';
import ClockWidget from '../components/clocks';
import * as Wg from '../components/widgets';
import { WidgetOptions, AddWidget } from '../components/WidgetEditor';
import * as Haptics from 'expo-haptics';

const wxCache = {};
const GRID_GAP = 12;
const GRID_PAD = 14;

const slotsOverlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

function useWeather(cfg) {
  const [state, setState] = useState({ data: null, error: false, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    let activeCtrl = null;
    let inFlight = false;
    const key = `${cfg.lat},${cfg.lon},${cfg.unit}`;

    const run = async (force) => {
      if (inFlight) return;
      const c = wxCache[key];
      if (!force && c && Date.now() - c.at < 10 * 60 * 1000) {
        if (alive) setState({ data: c.data, error: false, loading: false });
        return;
      }
      inFlight = true;
      const ctrl = new AbortController();
      activeCtrl = ctrl;
      const to = setTimeout(() => ctrl.abort(), 8000);
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}` +
          `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,is_day` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max` +
          `&hourly=temperature_2m,weather_code,is_day&forecast_hours=24` +
          `&timezone=auto&forecast_days=6` +
          (cfg.unit === 'F' ? '&temperature_unit=fahrenheit' : '');
        const r = await fetch(url, { signal: ctrl.signal });
        const j = await r.json();
        const cur = j.current;
        const data = {
          temp: Math.round(cur.temperature_2m),
          feels: Math.round(cur.apparent_temperature),
          hum: Math.round(cur.relative_humidity_2m),
          wind: Math.round(cur.wind_speed_10m),
          code: cur.weather_code,
          day: cur.is_day === 1,
          hi: Math.round(j.daily.temperature_2m_max[0]),
          lo: Math.round(j.daily.temperature_2m_min[0]),
          windDir: cur.wind_direction_10m ?? null,
          pressure: cur.surface_pressure != null ? Math.round(cur.surface_pressure) : null,
          uv: j.daily.uv_index_max && j.daily.uv_index_max[0] != null ? Math.round(j.daily.uv_index_max[0]) : null,
          sunrise: j.daily.sunrise && j.daily.sunrise[0],
          sunset: j.daily.sunset && j.daily.sunset[0],
          offset: j.utc_offset_seconds || 0,
          daily: (j.daily.time || []).map((date, i) => ({
            date,
            code: j.daily.weather_code[i],
            hi: Math.round(j.daily.temperature_2m_max[i]),
            lo: Math.round(j.daily.temperature_2m_min[i]),
            rain: j.daily.precipitation_probability_max?.[i] ?? 0,
          })),
          hourly: ((j.hourly && j.hourly.time) || []).map((time, i) => ({
            time,
            temp: Math.round(j.hourly.temperature_2m[i]),
            code: j.hourly.weather_code[i],
            day: j.hourly.is_day?.[i] !== 0,
          })),
        };
        wxCache[key] = { at: Date.now(), data };
        if (alive) setState({ data, error: false, loading: false });
      } catch (e) {
        if (alive) setState((p) => ({ data: p.data, error: true, loading: false }));
      } finally {
        clearTimeout(to);
        if (activeCtrl === ctrl) activeCtrl = null;
        inFlight = false;
      }
    };

    setState((p) => ({ ...p, loading: !p.data }));
    run(tick > 0);
    const id = setInterval(() => run(true), 15 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(id);
      if (activeCtrl) activeCtrl.abort();
    };
  }, [cfg.lat, cfg.lon, cfg.unit, tick]);

  const retry = useCallback(() => setTick((t) => t + 1), []);
  return useMemo(() => ({ ...state, retry }), [state, retry]);
}

const DashWidget = React.memo(function DashWidget({
  id, rect, dragging, locked, haptics, scrollGet, registerUpdate,
  onDragStart, onDragMove, onDragEnd, cardStyle, editing, overlay, children,
}) {
  const { C, shape: pxShape, classicUi: isClassic, isLight } = useTheme();
  const hasBitmapTexture = Boolean(pxShape.pixel || pxShape.skin === 'spider' || isKit(pxShape.skin));
  const showGlassSheen = Boolean(C.isLiquidGlass && !hasBitmapTexture);
  const glassRadius = pxShape.pixel ? 0 : isClassic ? 20 : pxShape.card;
  const pos = useRef(new Animated.ValueXY({ x: rect.x, y: rect.y })).current;
  const scale = useRef(new Animated.Value(1)).current;
  const st = useRef({ active: false, timer: null, startX: 0, startY: 0, scroll0: 0, g: { dx: 0, dy: 0, moveY: 0 } });
  const rectRef = useRef(rect);
  rectRef.current = rect;
  const cb = useRef({});
  cb.current = { onDragStart, onDragMove, onDragEnd, locked, haptics, scrollGet, registerUpdate, editing };

  useEffect(() => {
    if (!st.current.active) {
      Animated.spring(pos, {
        toValue: { x: rect.x, y: rect.y },
        useNativeDriver: true,
        friction: 9,
        tension: 70,
      }).start();
    }
  }, [rect.x, rect.y, pos]);

  useEffect(() => () => clearTimeout(st.current.timer), []);

  const update = () => {
    const t = st.current;
    if (!t.active) return;
    const ds = cb.current.scrollGet() - t.scroll0;
    const x = t.startX + t.g.dx;
    const y = t.startY + t.g.dy + ds;
    pos.setValue({ x, y });
    cb.current.onDragMove(id, x + rectRef.current.w / 2, y + rectRef.current.h / 2, t.g.moveY);
  };

  const finish = () => {
    const t = st.current;
    clearTimeout(t.timer);
    if (!t.active) return;
    t.active = false;
    cb.current.registerUpdate(null);
    const target = cb.current.onDragEnd(id) || rectRef.current;
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 7 }).start();
    Animated.spring(pos, {
      toValue: { x: target.x, y: target.y },
      useNativeDriver: true,
      friction: 9,
      tension: 70,
    }).start();
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !cb.current.locked,
      onMoveShouldSetPanResponder: () => st.current.active,
      onMoveShouldSetPanResponderCapture: () => st.current.active,
      onPanResponderTerminationRequest: () => !st.current.active,
      onPanResponderGrant: () => {
        const t = st.current;
        clearTimeout(t.timer);
        t.timer = setTimeout(() => {
          t.active = true;
          t.startX = rectRef.current.x;
          t.startY = rectRef.current.y;
          t.scroll0 = cb.current.scrollGet();
          t.g = { dx: 0, dy: 0, moveY: 0 };
          pos.stopAnimation();
          if (cb.current.haptics) Haptics.selectionAsync().catch(() => {});
          Animated.spring(scale, { toValue: 1.04, useNativeDriver: true, friction: 6 }).start();
          cb.current.registerUpdate(update);
          cb.current.onDragStart(id);
        }, cb.current.editing ? 130 : 340);
      },
      onPanResponderMove: (e, g) => {
        const t = st.current;
        if (!t.active) {
          if (Math.abs(g.dx) > 14 || Math.abs(g.dy) > 14) clearTimeout(t.timer);
          return;
        }
        t.g = { dx: g.dx, dy: g.dy, moveY: g.moveY };
        update();
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    })
  ).current;

  const innerPad = StyleSheet.flatten(cardStyle).padding || 0;

  return (
    <Animated.View
      style={[
        cardStyle,
        {
          padding: 0,
          position: 'absolute',
          left: 0,
          top: 0,
          width: rect.w,
          height: rect.h,
          zIndex: dragging ? 20 : 2,
          opacity: dragging ? 0.94 : 1,
          transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }],
        },
        dragging && { elevation: 16 },
      ]}
    >
      {pxShape.skin === 'spider' ? <SpiderTexture kind="card" seed={id} w={rect.w} h={rect.h} /> : null}
      {isKit(pxShape.skin) ? <SkinTexture kind="card" w={rect.w} h={rect.h} /> : null}
      {pxShape.pixel ? <PixelTexture kind="dirt" seed={id} w={rect.w} h={rect.h} /> : null}
      {showGlassSheen ? <GlassCardSheen radius={glassRadius} isDark={!isLight} /> : null}
      <View {...pan.panHandlers} pointerEvents={editing ? 'box-only' : 'auto'} style={{ flex: 1, padding: innerPad }}>
        {children}
      </View>
      {overlay}
    </Animated.View>
  );
});

const Home = React.memo(function Home({
  stats, perf, perfMissing, hist, media, hasTrack, togglePlay, onCmd, timer, connected, settings, onOrderChange,
  update, serverUrl, catalog, itemMap, renderIcon, recents,
  chromeAnim, chromeHidden, editBarOffset, onEditModeChange, onWidgetDragChange, onScrollReveal,
}) {
  const appTheme = useTheme();
  const { C, ACCENT, RED, shape, classicUi, isLight } = appTheme;
  const hasBitmapTexture = Boolean(shape.pixel || shape.skin === 'spider' || isKit(shape.skin));
  const PAD = GRID_PAD;
  const GAP = GRID_GAP;
  const [editing, setEditing] = useState(false);
  const [optionsId, setOptionsId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ghost, setGhost] = useState(null);
  const ghostRef = useRef(null);
  const wx = useWeather(settings.weather);
  const uiScale = useUiScale();

  useEffect(() => {
    if (onEditModeChange) onEditModeChange(editing);
  }, [editing, onEditModeChange]);

  useEffect(
    () => () => {
      if (onEditModeChange) onEditModeChange(false);
      if (onWidgetDragChange) onWidgetDragChange(false);
    },
    [onEditModeChange, onWidgetDragChange]
  );

  const st = useMemo(() => {
    const f = fontOf(shape);
    const text = (o) => ({ ...o, ...f });
    return StyleSheet.create(scaleFonts({
      card: {
        backgroundColor: C.card,
        ...surface(appTheme, classicUi ? 20 : shape.card),
        ...(C.isLiquidGlass && !hasBitmapTexture
          ? {
              borderWidth: 1,
              borderTopColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.28)',
              borderLeftColor: isLight ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.18)',
              borderRightColor: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.14)',
              borderBottomColor: isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.2)',
            }
          : classicUi
            ? { borderWidth: 1, borderColor: C.hairline }
            : null),
        padding: classicUi ? 16 : 12,
        overflow: 'hidden',
      },
      center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
      rowC: { flexDirection: 'row', alignItems: 'center' },
      bigNum: text({ color: C.title, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6, includeFontPadding: false }),
      num: text({ color: C.title, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.3, includeFontPadding: false }),
      kicker: text({ color: C.artist, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9 }),
      subText: text({ color: C.sub, fontSize: 12.5, fontWeight: '500', fontVariant: ['tabular-nums'] }),
      tinyText: text({ color: C.artist, fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'] }),
      tinyLabel: text({ color: C.artist, fontSize: 10, fontWeight: '600', marginTop: 4, textAlign: 'center' }),
      tinyLabel2: text({ color: C.artist, fontSize: 10, fontWeight: '600', letterSpacing: 0.3 }),
      clockSub: text({ color: C.sub, fontSize: 13, fontWeight: '600', letterSpacing: 1.5, marginTop: 6 }),
      trackTitle: text({ color: C.title, fontSize: 18, fontWeight: '700', letterSpacing: -0.35 }),
      barHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
      barLabel: text({ color: C.sub, fontSize: 12, fontWeight: '600', flexShrink: 1, marginRight: 6 }),
      barText: text({ color: C.title, fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] }),
      barBadge: {
        backgroundColor: C.subtle || C.keyHi,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 2,
      },
      barTrack: {
        height: classicUi ? 8 : Math.min(shape.track, 8),
        borderRadius: shape.card === 0 ? 0 : 999,
        backgroundColor: C.track,
        overflow: 'hidden',
      },
      calHead: text({ flex: 1, textAlign: 'center', color: C.artist, fontSize: 10, fontWeight: '700' }),
      calNum: text({ color: C.text, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false }),
      hint: text({ color: C.dim, fontSize: 11.5, fontWeight: '500', textAlign: 'center' }),
    }, uiScale));
  }, [appTheme, C, shape, classicUi, isLight, hasBitmapTexture, uiScale]);

  const { order, hidden, locked } = settings.widgets;
  const autoArrange = settings.autoArrangeWidgets !== false;
  const visible = useMemo(() => order.filter((id) => !hidden.includes(id) && widgetDef(id)), [order, hidden]);
  const [local, setLocal] = useState(visible);
  const [dragId, setDragId] = useState(null);
  const dragRef = useRef(null);
  useEffect(() => {
    if (!dragRef.current) setLocal(visible);
  }, [visible]);

  const containerWidth = size.w;
  const containerHeight = size.h;
  const isLand = containerWidth > containerHeight;
  const orientKey = isLand ? 'posLandscape' : 'posPortrait';

  const totalHalfCols = isLand
    ? containerWidth >= 1180
      ? 12
      : containerWidth >= 900
        ? 10
        : containerWidth >= 560
          ? 8
          : 6
    : containerWidth >= 760
      ? 8
      : containerWidth >= 520
        ? 6
        : 4;

  const usableWidth = Math.max(120, containerWidth - PAD * 2);
  const usableHeight = Math.max(120, containerHeight - PAD * 2);
  const halfCellW = (usableWidth - (totalHalfCols - 1) * GAP) / totalHalfCols;
  const fitHalfH = usableHeight > 140 ? (usableHeight - 3 * GAP) / 4 : halfCellW;
  const halfCellH = isLand ? Math.min(halfCellW, Math.max(halfCellW * 0.78, fitHalfH)) : halfCellW;

  const slotToRect = useCallback(
    (gx, gy, gw, gh) => ({
      x: PAD + gx * (halfCellW + GAP),
      y: PAD + gy * (halfCellH + GAP),
      w: gw * halfCellW + (gw - 1) * GAP,
      h: gh * halfCellH + (gh - 1) * GAP,
      gx,
      gy,
      gw,
      gh,
      wUnits: gw / 2,
      hUnits: gh / 2,
    }),
    [PAD, GAP, halfCellW, halfCellH]
  );

  const savedPositions = settings.widgetPositions || (settings.widgets && settings.widgets.positions) || {};

  const { slots, rects, maxHalfRows } = useMemo(() => {
    const items = local.map((id) => {
      const sz = sizeOf(id, settings.widgetSizes);
      const gw = Math.min(totalHalfCols, Math.max(1, Math.round(sz.w * 2)));
      const gh = Math.max(1, Math.round(sz.h * 2));
      return { id, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
    });
    const packed = autoArrange
      ? packHalfLayout(items, totalHalfCols)
      : resolveFreeLayout(items, savedPositions, orientKey, totalHalfCols);
    const r = {};
    Object.keys(packed.slots).forEach((id) => {
      const s = packed.slots[id];
      r[id] = slotToRect(s.gx, s.gy, s.gw, s.gh);
    });
    return { slots: packed.slots, rects: r, maxHalfRows: packed.maxHalfRows };
  }, [local, settings.widgetSizes, totalHalfCols, autoArrange, savedPositions, orientKey, slotToRect]);

  const effectiveHalfRows = useMemo(() => {
    let rows = maxHalfRows;
    if (!autoArrange && ghost) rows = Math.max(rows, ghost.gy + ghost.gh + 4);
    else if (!autoArrange && editing) rows = Math.max(rows, maxHalfRows + 4);
    return rows;
  }, [maxHalfRows, autoArrange, ghost, editing]);

  const gridPixelH =
    effectiveHalfRows > 0
      ? PAD * 2 + effectiveHalfRows * halfCellH + Math.max(0, effectiveHalfRows - 1) * GAP
      : PAD * 2;
  const extraBottom = editing ? 56 : gridPixelH > containerHeight + 2 ? 12 : 0;
  const totalH = Math.max(containerHeight, Math.ceil(gridPixelH + extraBottom));

  const rectsRef = useRef(rects);
  rectsRef.current = rects;
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const localRef = useRef(local);
  localRef.current = local;
  const gridMetaRef = useRef({ PAD, GAP, halfCellW, halfCellH, totalHalfCols, autoArrange, orientKey });
  gridMetaRef.current = { PAD, GAP, halfCellW, halfCellH, totalHalfCols, autoArrange, orientKey };

  const scrollRef = useRef(null);
  const viewRef = useRef(null);
  const scrollY = useRef(0);
  const viewTop = useRef(0);
  const metrics = useRef({ H: 0, totalH: 0 });
  metrics.current = { H: containerHeight, totalH };
  const dragUpdate = useRef(null);
  const lastSwap = useRef(0);
  const auto = useRef({ dir: 0, timer: null });
  const scrollEndTimer = useRef(null);

  const setAuto = useCallback((dir) => {
    const a = auto.current;
    if (a.dir === dir) return;
    a.dir = dir;
    clearInterval(a.timer);
    a.timer = null;
    if (dir !== 0) {
      a.timer = setInterval(() => {
        const max = Math.max(0, metrics.current.totalH - metrics.current.H);
        const y = Math.max(0, Math.min(max, scrollY.current + dir * 14));
        if (scrollRef.current) scrollRef.current.scrollTo({ y, animated: false });
      }, 16);
    }
  }, []);

  useEffect(
    () => () => {
      clearInterval(auto.current.timer);
      clearTimeout(scrollEndTimer.current);
    },
    []
  );

  const snapshotCurrentPositions = useCallback((baseMap, key, currentSlots, excludeId) => {
    const next = { ...(baseMap || {}) };
    Object.keys(currentSlots).forEach((wid) => {
      if (wid === excludeId) return;
      const sl = currentSlots[wid];
      if (!sl) return;
      next[wid] = { ...(next[wid] || {}), [key]: { gx: sl.gx, gy: sl.gy } };
    });
    return next;
  }, []);

  const onDragStart = useCallback(
    (id) => {
      dragRef.current = id;
      setDragId(id);
      if (onWidgetDragChange) onWidgetDragChange(true);
      const curSlot = slotsRef.current[id];
      if (curSlot) {
        const initialGhost = { gx: curSlot.gx, gy: curSlot.gy, gw: curSlot.gw, gh: curSlot.gh, swapId: null, swapTo: null };
        ghostRef.current = initialGhost;
        setGhost(initialGhost);
      }
      if (viewRef.current && viewRef.current.measureInWindow) {
        viewRef.current.measureInWindow((x, y) => {
          viewTop.current = y;
        });
      }
    },
    [onWidgetDragChange]
  );

  const onDragMove = useCallback(
    (id, cx, cy, moveY) => {
      const top = viewTop.current;
      const h = metrics.current.H;
      if (moveY && moveY < top + 56) setAuto(-1);
      else if (moveY && moveY > top + h - 56) setAuto(1);
      else setAuto(0);

      const meta = gridMetaRef.current;
      if (meta.autoArrange) {
        if (Date.now() - lastSwap.current < 200) return;
        const list = localRef.current;
        const hit = list.find((o) => {
          if (o === id) return false;
          const r = rectsRef.current[o];
          return r && cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
        });
        if (!hit) return;
        lastSwap.current = Date.now();
        setLocal((prev) => {
          const a = [...prev];
          const from = a.indexOf(id);
          const to = a.indexOf(hit);
          if (from < 0 || to < 0) return prev;
          a.splice(from, 1);
          a.splice(to, 0, id);
          return a;
        });
        return;
      }

      const curSlot = slotsRef.current[id];
      const curRect = rectsRef.current[id];
      if (!curSlot || !curRect) return;

      const stepX = meta.halfCellW + meta.GAP;
      const stepY = meta.halfCellH + meta.GAP;
      const tlX = cx - curRect.w / 2;
      const tlY = cy - curRect.h / 2;
      const rawGx = Math.round((tlX - meta.PAD) / stepX);
      const rawGy = Math.round((tlY - meta.PAD) / stepY);
      const clampedGx = Math.max(0, Math.min(meta.totalHalfCols - curSlot.gw, rawGx));
      const clampedGy = Math.max(0, rawGy);

      const list = localRef.current;
      const otherSlots = [];
      let hoveredId = null;
      for (let i = 0; i < list.length; i++) {
        const oid = list[i];
        if (oid === id) continue;
        const os = slotsRef.current[oid];
        const or = rectsRef.current[oid];
        if (os) otherSlots.push({ ...os, id: oid });
        if (!hoveredId && or && cx >= or.x && cx <= or.x + or.w && cy >= or.y && cy <= or.y + or.h) {
          hoveredId = oid;
        }
      }

      let nextGhost = null;

      if (hoveredId && slotsRef.current[hoveredId]) {
        const hs = slotsRef.current[hoveredId];
        if (slotsOverlap(clampedGx, clampedGy, curSlot.gw, curSlot.gh, hs.gx, hs.gy, hs.gw, hs.gh)) {
          const idSwapGx = Math.max(0, Math.min(meta.totalHalfCols - curSlot.gw, hs.gx));
          const idSwapGy = hs.gy;
          const otherSwapGx = Math.max(0, Math.min(meta.totalHalfCols - hs.gw, curSlot.gx));
          const otherSwapGy = curSlot.gy;

          const selfCollide = slotsOverlap(
            idSwapGx,
            idSwapGy,
            curSlot.gw,
            curSlot.gh,
            otherSwapGx,
            otherSwapGy,
            hs.gw,
            hs.gh
          );
          if (!selfCollide) {
            let thirdCollide = false;
            for (let i = 0; i < otherSlots.length; i++) {
              const s = otherSlots[i];
              if (s.id === hoveredId) continue;
              if (
                slotsOverlap(idSwapGx, idSwapGy, curSlot.gw, curSlot.gh, s.gx, s.gy, s.gw, s.gh) ||
                slotsOverlap(otherSwapGx, otherSwapGy, hs.gw, hs.gh, s.gx, s.gy, s.gw, s.gh)
              ) {
                thirdCollide = true;
                break;
              }
            }
            if (!thirdCollide) {
              nextGhost = {
                gx: idSwapGx,
                gy: idSwapGy,
                gw: curSlot.gw,
                gh: curSlot.gh,
                swapId: hoveredId,
                swapTo: { gx: otherSwapGx, gy: otherSwapGy },
              };
            }
          }
        }
      }

      if (!nextGhost) {
        const chosen = findNearestFreeSlot(
          otherSlots,
          clampedGx,
          clampedGy,
          curSlot.gw,
          curSlot.gh,
          meta.totalHalfCols
        );
        nextGhost = {
          gx: chosen.gx,
          gy: chosen.gy,
          gw: curSlot.gw,
          gh: curSlot.gh,
          swapId: null,
          swapTo: null,
        };
      }

      const prev = ghostRef.current;
      ghostRef.current = nextGhost;
      if (!prev || prev.gx !== nextGhost.gx || prev.gy !== nextGhost.gy || prev.swapId !== nextGhost.swapId) {
        setGhost(nextGhost);
      }
    },
    [setAuto]
  );

  const onDragEnd = useCallback(
    (id) => {
      setAuto(0);
      const meta = gridMetaRef.current;
      const g = ghostRef.current;
      const curSlots = slotsRef.current;
      let targetRect = rectsRef.current[id];

      if (!meta.autoArrange && g) {
        targetRect = {
          x: meta.PAD + g.gx * (meta.halfCellW + meta.GAP),
          y: meta.PAD + g.gy * (meta.halfCellH + meta.GAP),
          w: g.gw * meta.halfCellW + (g.gw - 1) * meta.GAP,
          h: g.gh * meta.halfCellH + (g.gh - 1) * meta.GAP,
        };
        update((p) => {
          const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
          const nextPos = snapshotCurrentPositions(basePos, meta.orientKey, curSlots, null);
          nextPos[id] = { ...(nextPos[id] || {}), [meta.orientKey]: { gx: g.gx, gy: g.gy } };
          if (g.swapId && g.swapTo) {
            nextPos[g.swapId] = {
              ...(nextPos[g.swapId] || {}),
              [meta.orientKey]: { gx: g.swapTo.gx, gy: g.swapTo.gy },
            };
          }
          return {
            ...p,
            widgetPositions: nextPos,
            widgets: { ...p.widgets, positions: nextPos },
          };
        });
      } else {
        onOrderChange(localRef.current);
      }

      dragRef.current = null;
      ghostRef.current = null;
      setDragId(null);
      setGhost(null);
      if (onWidgetDragChange) onWidgetDragChange(false);
      return targetRect;
    },
    [onOrderChange, setAuto, update, snapshotCurrentPositions, onWidgetDragChange]
  );

  const registerUpdate = useCallback((fn) => {
    dragUpdate.current = fn;
  }, []);
  const scrollGet = useCallback(() => scrollY.current, []);

  const maxFullCols = totalHalfCols / 2;

  const cycleSize = useCallback(
    (id) => {
      const def = widgetDef(id);
      const fits = def.sizes.filter((s) => Number(s.split('x')[0]) <= maxFullCols);
      if (!fits.length) return;
      const cur = sizeOf(id, settings.widgetSizes);
      const next = fits[(fits.indexOf(`${cur.w}x${cur.h}`) + 1) % fits.length];
      const curSlots = slotsRef.current;
      const meta = gridMetaRef.current;
      update((p) => {
        const nextState = { ...p, widgetSizes: { ...p.widgetSizes, [id]: next } };
        if (!meta.autoArrange) {
          const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
          const nextPos = snapshotCurrentPositions(basePos, meta.orientKey, curSlots, null);
          nextState.widgetPositions = nextPos;
          nextState.widgets = { ...p.widgets, positions: nextPos };
        }
        return nextState;
      });
    },
    [maxFullCols, settings.widgetSizes, update, snapshotCurrentPositions]
  );

  const hideWidget = useCallback(
    (id) => {
      const curSlots = slotsRef.current;
      const meta = gridMetaRef.current;
      setLocal((prev) => prev.filter((x) => x !== id));
      setOptionsId((cur) => (cur === id ? null : cur));
      update((p) => {
        const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
        const nextPos = !meta.autoArrange
          ? snapshotCurrentPositions(basePos, meta.orientKey, curSlots, id)
          : { ...basePos };
        if (isShortcutWidget(id) && id !== 'shortcut') {
          const nextMap = { ...(p.shortcutsMap || {}) };
          delete nextMap[id];
          delete nextPos[id];
          const nextSizes = { ...(p.widgetSizes || {}) };
          delete nextSizes[id];
          return {
            ...p,
            shortcutsMap: nextMap,
            widgetSizes: nextSizes,
            widgetPositions: nextPos,
            widgets: {
              ...p.widgets,
              order: p.widgets.order.filter((x) => x !== id),
              positions: nextPos,
            },
          };
        }
        return {
          ...p,
          widgetPositions: nextPos,
          widgets: {
            ...p.widgets,
            hidden: [...p.widgets.hidden.filter((x) => x !== id), id],
            positions: nextPos,
          },
        };
      });
    },
    [update, snapshotCurrentPositions]
  );

  const addWidget = useCallback(
    (id) => {
      const curSlots = slotsRef.current;
      const meta = gridMetaRef.current;
      update((p) => {
        const basePos = p.widgetPositions || (p.widgets && p.widgets.positions) || {};
        const nextPos = !meta.autoArrange
          ? snapshotCurrentPositions(basePos, meta.orientKey, curSlots, null)
          : { ...basePos };
        if (id === 'shortcut' && !p.widgets.hidden.includes('shortcut')) {
          const newId = `shortcut_${Date.now().toString(36)}`;
          return {
            ...p,
            shortcutsMap: {
              ...(p.shortcutsMap || {}),
              [newId]: { type: 'cmd', target: '', cmd: null, label: '', icon: '' },
            },
            widgetPositions: nextPos,
            widgets: {
              ...p.widgets,
              order: [...p.widgets.order, newId],
              positions: nextPos,
            },
          };
        }
        return {
          ...p,
          widgetPositions: nextPos,
          widgets: {
            ...p.widgets,
            order: [...p.widgets.order.filter((x) => x !== id), id],
            hidden: p.widgets.hidden.filter((x) => x !== id),
            positions: nextPos,
          },
        };
      });
      setAdding(false);
      setEditing(true);
      clearTimeout(scrollEndTimer.current);
      scrollEndTimer.current = setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollToEnd({ animated: true });
      }, 250);
    },
    [update, snapshotCurrentPositions]
  );

  const editOverlay = (id) => {
    const curSize = sizeOf(id, settings.widgetSizes);
    const tiny = curSize.w <= 0.5 && curSize.h <= 0.5;
    const btnSz = tiny ? 24 : 29;
    const round = { borderRadius: classicUi ? btnSz / 2 : btnSz * Math.max(0.15, shape.btn) };
    const cardRadius = shape.pixel ? 0 : classicUi ? 20 : shape.card;
    return (
      <View
        style={[
          eo.layer,
          {
            borderRadius: cardRadius,
            borderWidth: 1,
            borderColor: ACCENT,
          },
        ]}
        pointerEvents="box-none"
      >
        {!tiny && (
          <Text style={[eo.name, fontOf(shape)]} numberOfLines={1} pointerEvents="none">
            {widgetDef(id).title}
          </Text>
        )}
        <Pressable
          style={[eo.btn, eo.tl, round, { width: btnSz, height: btnSz, top: tiny ? 4 : 8, left: tiny ? 4 : 8, backgroundColor: RED }]}
          onPress={() => hideWidget(id)}
          hitSlop={8}
        >
          <Ionicons name="close" size={tiny ? 14 : 16} color="#fff" />
        </Pressable>
        <Pressable
          style={[eo.btn, eo.tr, round, { width: btnSz, height: btnSz, top: tiny ? 4 : 8, right: tiny ? 4 : 8, backgroundColor: ACCENT }]}
          onPress={() => setOptionsId(id)}
          hitSlop={8}
        >
          <Ionicons name="options" size={tiny ? 13 : 15} color={C.onAccent} />
        </Pressable>
        <Pressable
          style={[
            eo.size,
            {
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.28)',
              borderRadius: 999,
              height: tiny ? 22 : 28,
              paddingHorizontal: tiny ? 7 : 11,
              marginTop: tiny ? 24 : 0,
            },
          ]}
          onPress={() => cycleSize(id)}
          hitSlop={8}
        >
          {!tiny && <Ionicons name="resize" size={12.5} color="#fff" style={{ marginRight: 5 }} />}
          <Text style={[eo.sizeText, { color: '#fff', fontSize: tiny ? 10 : 12, fontVariant: ['tabular-nums'] }]}>
            {curSize.w}×{curSize.h}
          </Text>
        </Pressable>
      </View>
    );
  };

  const themeBits = useMemo(() => ({ C, ACCENT, shape }), [C, ACCENT, shape]);

  const renderWidget = (id, r) => {
    const base = {
      st,
      C,
      ACCENT,
      RED,
      shape,
      theme: themeBits,
      w: r.w,
      h: r.h,
      cardWidth: r.w,
      cardHeight: r.h,
      wUnits: r.wUnits,
      hUnits: r.hUnits,
    };
    if (isShortcutWidget(id)) {
      const cfg = id === 'shortcut' ? settings.shortcut : ((settings.shortcutsMap && settings.shortcutsMap[id]) || settings.shortcut);
      return <Wg.ShortcutWidget {...base} cfg={cfg} onCmd={onCmd} itemMap={itemMap} renderIcon={renderIcon} />;
    }
    switch (id) {
      case 'clock':
        return <ClockWidget {...base} cfg={settings.clock} />;
      case 'date':
        return <Wg.DateWidget {...base} />;
      case 'calendar':
        return <Wg.CalendarWidget {...base} />;
      case 'timer':
        return <Wg.TimerWidget {...base} timer={timer} />;
      case 'world':
        return <Wg.WorldWidget {...base} ids={settings.world} />;
      case 'progress':
        return <Wg.ProgressWidget {...base} />;
      case 'countdown':
        return <Wg.CountdownWidget {...base} cfg={settings.countdown} />;
      case 'moon':
        return <Wg.MoonWidget {...base} />;
      case 'greeting':
        return <Wg.GreetingWidget {...base} stats={stats} connected={connected} />;
      case 'weather':
        return <Wg.WeatherWidget {...base} wx={wx} cfg={settings.weather} />;
      case 'forecast':
        return <Wg.ForecastWidget {...base} wx={wx} />;
      case 'hourly':
        return <Wg.HourlyWidget {...base} wx={wx} cfg={settings.weather} />;
      case 'sun':
        return <Wg.SunWidget {...base} wx={wx} />;
      case 'wxdetail':
        return <Wg.WxDetailWidget {...base} wx={wx} />;
      case 'perf':
        return <Wg.PerfWidget {...base} stats={stats} perf={perf} perfMissing={perfMissing} hist={hist} cfg={settings.perf} />;
      case 'cpu':
      case 'ram':
      case 'gpu':
        return <Wg.FocusWidget {...base} kind={id} stats={stats} perf={perf} perfMissing={perfMissing} hist={hist} />;
      case 'network':
        return <Wg.NetworkWidget {...base} stats={stats} perf={perf} perfMissing={perfMissing} hist={hist} />;
      case 'storage':
        return <Wg.StorageWidget {...base} stats={stats} perf={perf} />;
      case 'battery':
        return <Wg.BatteryWidget {...base} stats={stats} />;
      case 'procs':
        return <Wg.ProcessWidget {...base} perf={perf} perfMissing={perfMissing} />;
      case 'system':
        return <Wg.SystemWidget {...base} stats={stats} perf={perf} connected={connected} />;
      case 'media':
        return <Wg.MediaWidget {...base} media={media} hasTrack={hasTrack} togglePlay={togglePlay} onCmd={onCmd} />;
      case 'volume':
        return <Wg.VolumeWidget {...base} serverUrl={serverUrl} onCmd={onCmd} />;
      case 'shortcut':
        return <Wg.ShortcutWidget {...base} cfg={settings.shortcut} onCmd={onCmd} itemMap={itemMap} renderIcon={renderIcon} />;
      case 'clipboard': {
        const tiny = r.wUnits <= 0.5 && r.hUnits <= 0.5;
        const wide = r.wUnits >= 2;
        return (
          <Pressable
            onPress={() => onCmd('clipboard_sync', 'Pano Senkron')}
            style={{
              flex: 1,
              flexDirection: wide ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: tiny ? 0 : wide ? 10 : 6,
              padding: tiny ? 4 : 10,
            }}
          >
            <View
              style={{
                width: tiny ? 28 : 40,
                height: tiny ? 28 : 40,
                borderRadius: tiny ? 9 : 12,
                backgroundColor: C.accentSoft || `${ACCENT}22`,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {renderIcon(itemMap.clipboard_sync || { id: 'clipboard_sync', icon: 'clipboard-outline' }, tiny ? 16 : 20, ACCENT)}
            </View>
            {!tiny && (
              <View style={{ alignItems: wide ? 'flex-start' : 'center' }}>
                <Text style={{ color: C.title, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                  Pano Senkron
                </Text>
              </View>
            )}
          </Pressable>
        );
      }
      case 'quick':
      case 'power':
      case 'apps':
      case 'shortcuts':
      case 'recents':
      case 'youtube':
        return <Wg.CommandWidget {...base} kind={id} onCmd={onCmd} itemMap={itemMap} renderIcon={renderIcon} favorites={settings.favorites} recents={recents} />;
      default:
        return null;
    }
  };

  const renderToolBtn = (label, icon, onPress, primary) => (
    <Pressable
      onPress={onPress}
      style={[
        eo.tool,
        {
          borderRadius: 999,
          backgroundColor: primary ? ACCENT : C.card,
          borderColor: primary ? ACCENT : classicUi ? C.hairline : C.line,
          height: 38,
          paddingHorizontal: 14,
        },
      ]}
    >
      {icon ? <Ionicons name={icon} size={15} color={primary ? C.onAccent : C.text} style={{ marginRight: 6 }} /> : null}
      <Text style={[eo.toolText, fontOf(shape), { color: primary ? C.onAccent : C.text, fontSize: 12.5 }]}>
        {label}
      </Text>
    </Pressable>
  );

  const onLayout = useCallback((e) => {
    const nw = Math.round(e.nativeEvent.layout.width);
    const nh = Math.round(e.nativeEvent.layout.height);
    setSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
  }, []);

  const ghostFrame = useMemo(() => {
    if (!dragId) return null;
    if (!autoArrange && ghost) return slotToRect(ghost.gx, ghost.gy, ghost.gw, ghost.gh);
    if (autoArrange && rects[dragId]) return rects[dragId];
    return null;
  }, [dragId, autoArrange, ghost, rects, slotToRect]);

  const barHidden = !editing && Boolean(chromeHidden);
  const barRight = editBarOffset && typeof editBarOffset.right === 'number' ? editBarOffset.right : 12;
  const barBottom = editBarOffset && typeof editBarOffset.bottom === 'number' ? editBarOffset.bottom : 12;
  const editBarAnimStyle =
    !editing && chromeAnim
      ? {
          opacity: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [
            { translateY: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 0], extrapolate: 'clamp' }) },
            { scale: chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1], extrapolate: 'clamp' }) },
          ],
        }
      : null;

  return (
    <View ref={viewRef} style={{ flex: 1 }} onLayout={onLayout}>
      {containerWidth > 0 && (
        <ScrollView
          ref={scrollRef}
          scrollEnabled={dragId === null}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => {
            if (!dragRef.current && onScrollReveal) onScrollReveal();
          }}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
            if (dragUpdate.current) dragUpdate.current();
          }}
          contentContainerStyle={{ height: totalH }}
        >
          {ghostFrame && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: ghostFrame.x,
                top: ghostFrame.y,
                width: ghostFrame.w,
                height: ghostFrame.h,
                borderRadius: shape.pixel ? 0 : classicUi ? 20 : shape.card,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: ACCENT,
                backgroundColor: C.accentSoft || `${ACCENT}24`,
                zIndex: 1,
              }}
            />
          )}

          {local.map((id) => {
            const r = rects[id];
            if (!r) return null;
            return (
              <DashWidget
                key={id}
                id={id}
                rect={r}
                dragging={dragId === id}
                locked={locked}
                haptics={settings.ui.haptics}
                scrollGet={scrollGet}
                registerUpdate={registerUpdate}
                onDragStart={onDragStart}
                onDragMove={onDragMove}
                onDragEnd={onDragEnd}
                cardStyle={st.card}
                editing={editing}
                overlay={editing ? editOverlay(id) : null}
              >
                {renderWidget(id, r)}
              </DashWidget>
            );
          })}

          {local.length === 0 && !editing && (
            <View style={{ flex: 1, height: containerHeight, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }} pointerEvents="none">
              <Text style={st.hint}>Henüz widget yok — eklemek için Düzenle’ye dokunun</Text>
            </View>
          )}

          {editing && (
            <Text style={[st.hint, { position: 'absolute', left: 12, right: 12, top: Math.max(PAD, gridPixelH + 8) }]} pointerEvents="none">
              {locked
                ? 'Düzen kilitli — Ayarlar’dan açabilirsiniz'
                : autoArrange
                  ? '× kaldır · ayar simgesi seçenekler · alttaki düğme boyut'
                  : 'Serbest yerleşim: istediğin konuma sürükle · × kaldır · boyut değiştir'}
            </Text>
          )}
        </ScrollView>
      )}

      <Animated.View
        pointerEvents={barHidden ? 'none' : 'box-none'}
        style={[eo.bar, { right: barRight, bottom: barBottom }, editBarAnimStyle]}
      >
        <View pointerEvents={barHidden ? 'none' : 'auto'} style={eo.barRow}>
          {editing ? (
            <>
              {renderToolBtn('+ Ekle', null, () => setAdding(true), false)}
              {renderToolBtn('Bitti', 'checkmark', () => setEditing(false), true)}
            </>
          ) : (
            renderToolBtn('Düzenle', 'create-outline', () => setEditing(true), false)
          )}
        </View>
      </Animated.View>

      {optionsId && (
        <WidgetOptions
          id={optionsId}
          settings={settings}
          update={update}
          catalog={catalog}
          renderIcon={renderIcon}
          onClose={() => setOptionsId(null)}
        />
      )}
      {adding && <AddWidget hidden={settings.widgets.hidden} onAdd={addWidget} onClose={() => setAdding(false)} />}
    </View>
  );
});

export default Home;

const eo = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(9,11,15,0.58)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  name: { color: '#fff', fontSize: 11.5, fontWeight: '600', letterSpacing: 0.1, paddingHorizontal: 40, marginBottom: 8 },
  btn: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  tl: { left: 8 },
  tr: { right: 8 },
  size: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  sizeText: { fontWeight: '700' },
  bar: { position: 'absolute', zIndex: 35, elevation: 12 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  toolText: { fontWeight: '600', letterSpacing: -0.1 },
});
