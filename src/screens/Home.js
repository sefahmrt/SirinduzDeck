import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { Pressable } from '../components/Press';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, surface, fontOf } from '../themes/theme';
import { PixelTexture } from '../themes/PixelBackground';
import { SpiderTexture } from '../themes/SpiderBackground';
import { WIDGET_MAP, packLayout, sizeOf } from '../data/settings';
import ClockWidget from '../components/clocks';
import * as Wg from '../components/widgets';
import { WidgetOptions, AddWidget } from '../components/WidgetEditor';
import * as Haptics from 'expo-haptics';

const PAD = 12;

/* ------------------------------------------------------------------ */
/*  Hava durumu (Open-Meteo, anahtar gerekmez) — telefondan çekilir     */
/* ------------------------------------------------------------------ */
const wxCache = {};

function useWeather(cfg) {
  const [state, setState] = useState({ data: null, error: false, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    const key = `${cfg.lat},${cfg.lon},${cfg.unit}`;
    const run = async (force) => {
      const c = wxCache[key];
      if (!force && c && Date.now() - c.at < 10 * 60 * 1000) {
        setState({ data: c.data, error: false, loading: false });
        return;
      }
      const ctrl = new AbortController();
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
      }
    };
    setState((p) => ({ ...p, loading: !p.data }));
    run(tick > 0);
    const id = setInterval(() => run(true), 15 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [cfg.lat, cfg.lon, cfg.unit, tick]);

  return { ...state, retry: () => setTick((t) => t + 1) };
}

/* ------------------------------------------------------------------ */
/*  Sürüklenebilir widget kartı                                         */
/*  Basılı tut -> kalkar -> sürükle -> bırak                            */
/* ------------------------------------------------------------------ */
function DashWidget({
  id, rect, dragging, locked, haptics, scrollGet, registerUpdate,
  onDragStart, onDragMove, onDragEnd, cardStyle, editing, overlay, children,
}) {
  const { shape: pxShape } = useTheme();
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
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 7 }).start();
    Animated.spring(pos, {
      toValue: { x: rectRef.current.x, y: rectRef.current.y },
      useNativeDriver: true,
      friction: 9,
      tension: 70,
    }).start();
    cb.current.onDragEnd(id);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !cb.current.locked,
      onMoveShouldSetPanResponder: () => st.current.active,
      onStartShouldSetPanResponderCapture: () => !cb.current.locked,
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
        }, cb.current.editing ? 160 : 340);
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

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        cardStyle,
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: rect.w,
          height: rect.h,
          zIndex: dragging ? 20 : 1,
          opacity: dragging ? 0.94 : 1,
          transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }],
        },
        dragging && { elevation: 16 }, // temanın kendi gölgesini yalnızca sürüklerken ezer
      ]}
    >
      {pxShape.skin === 'spider' ? <SpiderTexture kind="card" seed={id} w={rect.w} h={rect.h} /> : null}
      {pxShape.pixel ? <PixelTexture kind="dirt" seed={id} w={rect.w} h={rect.h} /> : null}
      {children}
      {overlay}
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/*  Ana ekran                                                           */
/* ------------------------------------------------------------------ */
export default function Home({
  now, stats, perf, perfMissing, hist, media, hasTrack, togglePlay, onCmd, timer, connected, settings, onOrderChange,
  update, apiUrl, catalog, itemMap, renderIcon, recents,
}) {
  const appTheme = useTheme();
  const { C, ACCENT, RED, shape } = appTheme;
  const GAP = shape.gap;
  const [editing, setEditing] = useState(false);
  const [optionsId, setOptionsId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const wx = useWeather(settings.weather);

  const st = useMemo(() => {
    const f = fontOf(shape);
    const text = (o) => ({ ...o, ...f });
    return StyleSheet.create({
      card: {
        backgroundColor: C.card,
        ...surface(appTheme, shape.card),
        padding: 13,
        overflow: 'hidden',
      },
      center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
      rowC: { flexDirection: 'row', alignItems: 'center' },
      bigNum: text({ fontWeight: '700', fontVariant: ['tabular-nums'], includeFontPadding: false }),
      num: text({ fontWeight: '700', includeFontPadding: false }),
      kicker: text({ fontSize: 11.5, fontWeight: '800', letterSpacing: 1 }),
      subText: text({ color: C.sub, fontSize: 13, fontWeight: '600' }),
      tinyText: text({ color: C.artist, fontSize: 11.5, fontWeight: '600' }),
      tinyLabel: text({ color: C.artist, fontSize: 10, fontWeight: '600', marginTop: 3, textAlign: 'center' }),
      tinyLabel2: text({ color: C.artist, fontSize: 10, fontWeight: '600' }),
      clockSub: text({ color: C.sub, fontSize: 16, fontWeight: '700', letterSpacing: 2, marginTop: 4 }),
      trackTitle: text({ fontSize: 20, fontWeight: '700' }),
      barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
      barLabel: text({ color: C.sub, fontSize: 11.5, fontWeight: '700', flexShrink: 1, marginRight: 6 }),
      barText: text({ color: C.title, fontSize: 11.5, fontWeight: '600', fontVariant: ['tabular-nums'] }),
      barTrack: {
        height: Math.min(shape.track, 8),
        borderRadius: shape.card === 0 ? 0 : 4,
        backgroundColor: 'rgba(255,255,255,0.12)',
        overflow: 'hidden',
      },
      calHead: text({ flex: 1, textAlign: 'center', color: C.artist, fontSize: 10, fontWeight: '700' }),
      calNum: text({ color: C.text, fontWeight: '600', includeFontPadding: false }),
      hint: text({ color: C.dim, fontSize: 11.5, textAlign: 'center' }),
    });
  }, [appTheme, C, shape]);

  /* ---- görünür widget'lar ve yerel sıra (sürüklerken anlık değişir) ---- */
  const { order, hidden, locked } = settings.widgets;
  const visible = useMemo(() => order.filter((id) => !hidden.includes(id) && WIDGET_MAP[id]), [order, hidden]);
  const [local, setLocal] = useState(visible);
  const [dragId, setDragId] = useState(null);
  const dragRef = useRef(null);
  useEffect(() => {
    if (!dragRef.current) setLocal(visible);
  }, [visible]);

  /* ---- ızgara ölçüleri ---- */
  const W = size.w;
  const H = size.h;
  const cols = W >= 600 ? 4 : W >= 420 ? 3 : 2;
  const cellW = Math.max(60, (W - PAD * 2 - GAP * (cols - 1)) / cols);
  const rowH = cellW; // kare hücre: 1x1 ve 2x2 tam kare; 2x1, 3x2 gibi boyutlar hücre oranını korur

  const { rects, totalH } = useMemo(() => {
    const items = local.map((id) => ({ id, ...sizeOf(id, settings.widgetSizes) }));
    const { pos, rows } = packLayout(items, cols);
    const r = {};
    Object.keys(pos).forEach((id) => {
      const p = pos[id];
      r[id] = {
        x: PAD + p.col * (cellW + GAP),
        y: PAD + p.row * (rowH + GAP),
        w: p.w * cellW + (p.w - 1) * GAP,
        h: p.h * rowH + (p.h - 1) * GAP,
      };
    });
    return { rects: r, totalH: PAD * 2 + rows * rowH + Math.max(0, rows - 1) * GAP + 30 };
  }, [local, cols, cellW, rowH, GAP, settings.widgetSizes]);

  const rectsRef = useRef(rects);
  rectsRef.current = rects;
  const localRef = useRef(local);
  localRef.current = local;

  /* ---- kaydırma + sürüklerken kenarda otomatik kaydırma ---- */
  const scrollRef = useRef(null);
  const viewRef = useRef(null);
  const scrollY = useRef(0);
  const viewTop = useRef(0);
  const metrics = useRef({ H: 0, totalH: 0 });
  metrics.current = { H, totalH };
  const dragUpdate = useRef(null);
  const lastSwap = useRef(0);
  const auto = useRef({ dir: 0, timer: null });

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
  useEffect(() => () => clearInterval(auto.current.timer), []);

  const onDragStart = useCallback((id) => {
    dragRef.current = id;
    setDragId(id);
    if (viewRef.current && viewRef.current.measureInWindow) {
      viewRef.current.measureInWindow((x, y) => {
        viewTop.current = y;
      });
    }
  }, []);

  const onDragMove = useCallback(
    (id, cx, cy, moveY) => {
      // kenara yaklaşınca kaydır
      const top = viewTop.current;
      const h = metrics.current.H;
      if (moveY && moveY < top + 56) setAuto(-1);
      else if (moveY && moveY > top + h - 56) setAuto(1);
      else setAuto(0);

      if (Date.now() - lastSwap.current < 220) return;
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
    },
    [setAuto]
  );

  const onDragEnd = useCallback(() => {
    setAuto(0);
    dragRef.current = null;
    setDragId(null);
    onOrderChange(localRef.current);
  }, [onOrderChange, setAuto]);

  const registerUpdate = useCallback((fn) => {
    dragUpdate.current = fn;
  }, []);
  const scrollGet = useCallback(() => scrollY.current, []);

  /* ---- düzenleme işlemleri ---- */
  // Ekrana sığan (sütun sayısını aşmayan) boyutlar arasında sırayla gezinir
  const cycleSize = (id) => {
    const def = WIDGET_MAP[id];
    const fits = def.sizes.filter((s) => Number(s.split('x')[0]) <= cols);
    const cur = sizeOf(id, settings.widgetSizes);
    const next = fits[(fits.indexOf(`${cur.w}x${cur.h}`) + 1) % fits.length];
    update((p) => ({ ...p, widgetSizes: { ...p.widgetSizes, [id]: next } }));
  };
  const hideWidget = (id) =>
    update((p) => ({ ...p, widgets: { ...p.widgets, hidden: [...p.widgets.hidden, id] } }));
  const addWidget = (id) => {
    update((p) => ({
      ...p,
      widgets: {
        ...p.widgets,
        order: [...p.widgets.order.filter((x) => x !== id), id], // yeni widget en sona
        hidden: p.widgets.hidden.filter((x) => x !== id),
      },
    }));
    setAdding(false);
    setEditing(true);
    setTimeout(() => scrollRef.current && scrollRef.current.scrollToEnd({ animated: true }), 250);
  };

  const editOverlay = (id) => {
    const size = sizeOf(id, settings.widgetSizes);
    const round = { borderRadius: 17 * Math.max(0.15, shape.btn * 2) };
    return (
      <View style={eo.layer}>
        <Text style={[eo.name, fontOf(shape)]} numberOfLines={1}>{WIDGET_MAP[id].title}</Text>
        <Pressable style={[eo.btn, eo.tl, round, { backgroundColor: RED }]} onPress={() => hideWidget(id)} hitSlop={6}>
          <Ionicons name="close" size={19} color="#fff" />
        </Pressable>
        <Pressable style={[eo.btn, eo.tr, round, { backgroundColor: ACCENT }]} onPress={() => setOptionsId(id)} hitSlop={6}>
          <Ionicons name="options" size={18} color={C.onAccent} />
        </Pressable>
        <Pressable style={[eo.size, { backgroundColor: ACCENT, borderRadius: Math.min(shape.tile, 16) }]} onPress={() => cycleSize(id)} hitSlop={8}>
          <Ionicons name="resize" size={15} color={C.onAccent} />
          <Text style={[eo.sizeText, { color: C.onAccent }]}>{size.w} × {size.h}</Text>
        </Pressable>
      </View>
    );
  };

  /* ---- widget içerikleri ---- */
  const themeBits = { C, ACCENT, shape };
  const common = { st, C, ACCENT, RED, shape, theme: themeBits, now, stats, perf, perfMissing, connected };
  const renderWidget = (id, r) => {
    const p = { ...common, w: r.w, h: r.h };
    const commands = { ...p, onCmd, itemMap, renderIcon, favorites: settings.favorites, recents };
    switch (id) {
      case 'clock': return <ClockWidget {...p} cfg={settings.clock} />;
      case 'date': return <Wg.DateWidget {...p} />;
      case 'calendar': return <Wg.CalendarWidget {...p} />;
      case 'timer': return <Wg.TimerWidget {...p} timer={timer} />;
      case 'world': return <Wg.WorldWidget {...p} ids={settings.world} />;
      case 'progress': return <Wg.ProgressWidget {...p} />;
      case 'countdown': return <Wg.CountdownWidget {...p} cfg={settings.countdown} />;
      case 'moon': return <Wg.MoonWidget {...p} />;
      case 'greeting': return <Wg.GreetingWidget {...p} />;
      case 'weather': return <Wg.WeatherWidget {...p} wx={wx} cfg={settings.weather} />;
      case 'forecast': return <Wg.ForecastWidget {...p} wx={wx} />;
      case 'hourly': return <Wg.HourlyWidget {...p} wx={wx} cfg={settings.weather} />;
      case 'sun': return <Wg.SunWidget {...p} wx={wx} />;
      case 'wxdetail': return <Wg.WxDetailWidget {...p} wx={wx} />;
      case 'perf': return <Wg.PerfWidget {...p} hist={hist} cfg={settings.perf} />;
      case 'cpu':
      case 'ram':
      case 'gpu': return <Wg.FocusWidget {...p} kind={id} hist={hist} />;
      case 'network': return <Wg.NetworkWidget {...p} hist={hist} />;
      case 'storage': return <Wg.StorageWidget {...p} />;
      case 'battery': return <Wg.BatteryWidget {...p} />;
      case 'procs': return <Wg.ProcessWidget {...p} />;
      case 'system': return <Wg.SystemWidget {...p} />;
      case 'media': return <Wg.MediaWidget {...p} media={media} hasTrack={hasTrack} togglePlay={togglePlay} onCmd={onCmd} />;
      case 'volume': return <Wg.VolumeWidget {...p} apiUrl={apiUrl} onCmd={onCmd} />;
      case 'quick':
      case 'power':
      case 'apps':
      case 'shortcuts':
      case 'recents':
      case 'youtube': return <Wg.CommandWidget {...commands} kind={id} />;
      default: return null;
    }
  };

  const toolbar = (label, icon, onPress, primary) => (
    <Pressable
      onPress={onPress}
      style={[eo.tool, { borderRadius: 21 * Math.max(0.15, shape.btn * 2), backgroundColor: primary ? ACCENT : C.bg, borderColor: primary ? ACCENT : C.line }]}
    >
      <Ionicons name={icon} size={18} color={primary ? C.onAccent : C.sub} />
      {label ? <Text style={[eo.toolText, fontOf(shape), { color: primary ? C.onAccent : C.sub }]}>{label}</Text> : null}
    </Pressable>
  );

  return (
    <View
      ref={viewRef}
      style={{ flex: 1 }}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {W > 0 && (
        <ScrollView
          ref={scrollRef}
          scrollEnabled={dragId === null}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
            if (dragUpdate.current) dragUpdate.current();
          }}
          contentContainerStyle={{ height: totalH + 20 }}
        >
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
          <Text style={[st.hint, { position: 'absolute', left: 0, right: 0, top: totalH - 22 }]}>
            {locked
              ? 'Düzen kilitli — Ayarlar’dan açabilirsin'
              : editing
                ? '× kaldır · ayar simgesi seçenekler · alttaki düğme boyut'
                : 'Widget’ı taşımak için basılı tutup sürükle'}
          </Text>
        </ScrollView>
      )}

      <View style={eo.bar} pointerEvents="box-none">
        {(editing || local.length === 0) && toolbar('Widget ekle', 'add', () => setAdding(true))}
        {toolbar(editing ? 'Bitti' : null, editing ? 'checkmark' : 'create-outline', () => setEditing((v) => !v), editing)}
      </View>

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
}

const eo = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.66)', justifyContent: 'center', alignItems: 'center' },
  name: { color: '#fff', fontSize: 13, fontWeight: '700', paddingHorizontal: 44, marginBottom: 10 },
  btn: { position: 'absolute', top: 8, width: 34, height: 34, justifyContent: 'center', alignItems: 'center' },
  tl: { left: 8 },
  tr: { right: 8 },
  size: { flexDirection: 'row', alignItems: 'center', height: 34, paddingHorizontal: 14 },
  sizeText: { fontSize: 13, fontWeight: '800', marginLeft: 6 },
  bar: { position: 'absolute', right: 10, bottom: 8, flexDirection: 'row' },
  tool: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 42, height: 42, paddingHorizontal: 12, borderWidth: 1, marginLeft: 8 },
  toolText: { fontSize: 13, fontWeight: '700', marginLeft: 5 },
});