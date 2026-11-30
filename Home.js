import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './theme';
import { WIDGET_MAP, packLayout } from './settings';

const PAD = 12;
const GAP = 10;
const pad2 = (n) => String(n).padStart(2, '0');

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const fmtHMS = (s) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}:${pad2(m)}:${pad2(t % 60)}` : `${pad2(m)}:${pad2(t % 60)}`;
};

/* ------------------------------------------------------------------ */
/*  Hava durumu (Open-Meteo, anahtar gerekmez) — telefondan çekilir     */
/* ------------------------------------------------------------------ */
const wxCache = {};

const WX_CODES = (code, day) => {
  if (code === 0) return { icon: day ? 'sunny' : 'moon', text: 'Açık' };
  if (code === 1 || code === 2) return { icon: day ? 'partly-sunny' : 'cloudy-night', text: 'Parçalı bulutlu' };
  if (code === 3) return { icon: 'cloudy', text: 'Kapalı' };
  if (code === 45 || code === 48) return { icon: 'cloudy', text: 'Sisli' };
  if (code >= 51 && code <= 57) return { icon: 'rainy', text: 'Çisenti' };
  if (code >= 61 && code <= 67) return { icon: 'rainy', text: 'Yağmurlu' };
  if (code >= 71 && code <= 77) return { icon: 'snow', text: 'Karlı' };
  if (code >= 80 && code <= 82) return { icon: 'rainy', text: 'Sağanak' };
  if (code === 85 || code === 86) return { icon: 'snow', text: 'Kar sağanağı' };
  if (code >= 95) return { icon: 'thunderstorm', text: 'Gök gürültülü' };
  return { icon: 'cloudy', text: 'Bulutlu' };
};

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
          `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
          `&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1` +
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
/*  Küçük yardımcı bileşenler                                           */
/* ------------------------------------------------------------------ */
function Bar({ label, text, pct, warn, st, C, ACCENT, RED }) {
  return (
    <View style={{ marginTop: 7 }}>
      <View style={st.barHead}>
        <Text style={st.barLabel}>{label}</Text>
        <Text style={st.barText}>{text}</Text>
      </View>
      <View style={st.barTrack}>
        <View
          style={{
            width: `${Math.max(2, Math.min(100, pct))}%`,
            height: '100%',
            borderRadius: 3,
            backgroundColor: warn ? RED : ACCENT,
          }}
        />
      </View>
    </View>
  );
}

function RoundIcon({ icon, size = 44, primary, onPress, color, st, C, ACCENT, label }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable
        onPress={onPress}
        hitSlop={4}
        style={({ pressed }) => [
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: primary ? ACCENT : C.keyHi,
            borderWidth: 1,
            borderColor: primary ? ACCENT : C.line,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Ionicons name={icon} size={Math.round(size * 0.46)} color={primary ? '#fff' : color || C.text} />
      </Pressable>
      {label ? <Text style={st.tinyLabel}>{label}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Widget içerikleri                                                   */
/* ------------------------------------------------------------------ */
function Hand({ cx, cy, len, width, deg, color, tail = 0 }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: len * 2,
        height: len * 2,
        left: cx - len,
        top: cy - len,
        transform: [{ rotate: `${deg}deg` }],
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: len - width / 2,
          top: 0,
          width,
          height: len + tail,
          borderRadius: width / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

function ClockWidget({ w, h, now, cfg, st, C, ACCENT }) {
  const d = new Date(now);
  let hh = d.getHours();
  const mm = d.getMinutes();
  const ss = d.getSeconds();
  const ampm = hh >= 12 ? 'ÖS' : 'ÖÖ';
  if (!cfg.h24) hh = hh % 12 || 12;
  const H = cfg.h24 ? pad2(hh) : String(hh);
  const iw = w - 28;
  const ih = h - 28;

  if (cfg.style === 'analog') {
    const D = Math.max(60, Math.min(iw, ih));
    const c = D / 2;
    const hourDeg = ((d.getHours() % 12) + mm / 60) * 30;
    const minDeg = (mm + ss / 60) * 6;
    return (
      <View style={st.center}>
        <View
          style={{
            width: D,
            height: D,
            borderRadius: D / 2,
            borderWidth: 2,
            borderColor: C.line,
            backgroundColor: C.key,
          }}
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <View
              key={i}
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: D,
                height: D,
                left: -2,
                top: -2,
                transform: [{ rotate: `${i * 30}deg` }],
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  left: D / 2 - (i % 3 === 0 ? 2 : 1),
                  top: 6,
                  width: i % 3 === 0 ? 4 : 2,
                  height: i % 3 === 0 ? 14 : 8,
                  borderRadius: 2,
                  backgroundColor: i % 3 === 0 ? ACCENT : C.sub,
                }}
              />
            </View>
          ))}
          <Hand cx={c - 2} cy={c - 2} len={D * 0.26} width={Math.max(5, D * 0.035)} deg={hourDeg} color={C.title} />
          <Hand cx={c - 2} cy={c - 2} len={D * 0.38} width={Math.max(3, D * 0.022)} deg={minDeg} color={C.title} />
          {cfg.seconds && (
            <Hand cx={c - 2} cy={c - 2} len={D * 0.42} width={2} deg={ss * 6} color={ACCENT} tail={D * 0.06} />
          )}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: c - 2 - 6,
              top: c - 2 - 6,
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: ACCENT,
            }}
          />
        </View>
      </View>
    );
  }

  if (cfg.style === 'stacked') {
    const fs = Math.max(24, Math.min(ih * 0.44, iw / 1.45));
    return (
      <View style={st.center}>
        <Text style={[st.bigNum, { fontSize: fs, lineHeight: fs * 0.98, color: C.title }]}>{H}</Text>
        <Text style={[st.bigNum, { fontSize: fs, lineHeight: fs * 0.98, color: ACCENT }]}>{pad2(mm)}</Text>
        {(cfg.seconds || !cfg.h24) && (
          <Text style={st.clockSub}>
            {cfg.seconds ? pad2(ss) : ''}
            {cfg.seconds && !cfg.h24 ? '  ' : ''}
            {!cfg.h24 ? ampm : ''}
          </Text>
        )}
      </View>
    );
  }

  const fs = Math.max(24, Math.min(ih * 0.42, iw / 2.9));
  return (
    <View style={st.center}>
      <Text style={[st.bigNum, { fontSize: fs, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
        {H}
        <Text style={{ color: ACCENT }}>:</Text>
        {pad2(mm)}
      </Text>
      {(cfg.seconds || !cfg.h24) && (
        <Text style={st.clockSub}>
          {cfg.seconds ? pad2(ss) : ''}
          {cfg.seconds && !cfg.h24 ? '  ' : ''}
          {!cfg.h24 ? ampm : ''}
        </Text>
      )}
    </View>
  );
}

function DateWidget({ w, h, now, st, C, ACCENT }) {
  const d = new Date(now);
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Text style={[st.kicker, { color: ACCENT }]} numberOfLines={1}>
        {DAYS[d.getDay()].toUpperCase()}
      </Text>
      <Text style={[st.bigNum, { fontSize: Math.max(30, Math.min(h * 0.5, 76)), color: C.title }]} numberOfLines={1}>
        {d.getDate()}
      </Text>
      <Text style={st.subText} numberOfLines={1}>
        {MONTHS[d.getMonth()]} {d.getFullYear()}
      </Text>
    </View>
  );
}

function WeatherWidget({ w, h, wx, cfg, st, C, ACCENT }) {
  const { data, error, loading, retry } = wx;
  const unit = cfg.unit === 'F' ? '°F' : '°C';
  if (!data) {
    return (
      <Pressable style={st.center} onPress={retry}>
        <Ionicons name={error ? 'cloud-offline-outline' : 'cloud-outline'} size={30} color={C.sub} />
        <Text style={[st.subText, { marginTop: 6, textAlign: 'center' }]}>
          {loading ? 'Yükleniyor…' : 'Hava durumu alınamadı\nYenilemek için dokun'}
        </Text>
      </Pressable>
    );
  }
  const info = WX_CODES(data.code, data.day);
  return (
    <Pressable style={{ flex: 1, justifyContent: 'space-between' }} onPress={retry}>
      <View style={st.rowC}>
        <Ionicons name="location-sharp" size={12} color={ACCENT} />
        <Text style={[st.kicker, { color: C.sub, marginLeft: 3, flex: 1 }]} numberOfLines={1}>
          {cfg.city}
        </Text>
      </View>
      <View style={st.rowC}>
        <Ionicons name={info.icon} size={Math.min(40, h * 0.3)} color={ACCENT} />
        <Text style={[st.bigNum, { fontSize: Math.min(46, h * 0.34), marginLeft: 8, color: C.title }]} numberOfLines={1}>
          {data.temp}°
        </Text>
      </View>
      <View>
        <Text style={st.subText} numberOfLines={1}>
          {info.text}
        </Text>
        <Text style={[st.tinyText, error && { opacity: 0.5 }]} numberOfLines={1}>
          Y {data.hi}° · D {data.lo}°{h > 150 ? `  ·  %${data.hum}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

function PerfWidget({ w, h, stats, hist, st, C, ACCENT, RED }) {
  if (!stats) {
    return (
      <View style={st.center}>
        <Ionicons name="speedometer-outline" size={28} color={C.sub} />
        <Text style={[st.subText, { marginTop: 6 }]}>PC verisi bekleniyor…</Text>
      </View>
    );
  }
  const ramPct = stats.ramTotal ? (100 * stats.ramUsed) / stats.ramTotal : 0;
  const chartH = Math.max(18, h - 28 - 64);
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text style={[st.kicker, { color: C.sub }]}>İŞLEMCİ</Text>
        <Text style={[st.bigNum, { fontSize: Math.min(42, h * 0.3), color: stats.cpu > 85 ? RED : C.title }]}>
          {stats.cpu}
          <Text style={{ fontSize: 16, color: C.sub }}>%</Text>
        </Text>
        <View style={{ height: chartH, flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
          {hist.map((v, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                marginHorizontal: 0.8,
                height: `${Math.max(4, v)}%`,
                borderRadius: 2,
                backgroundColor: v > 85 ? RED : ACCENT,
                opacity: 0.35 + 0.65 * (i / Math.max(1, hist.length - 1)),
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ flex: 1.05, justifyContent: 'center' }}>
        <Bar
          label="RAM"
          text={`${stats.ramUsed}/${stats.ramTotal} GB`}
          pct={ramPct}
          warn={ramPct > 90}
          {...{ st, C, ACCENT, RED }}
        />
        {stats.disk ? (
          <Bar
            label="Disk"
            text={`${stats.disk.used}/${stats.disk.total} GB`}
            pct={stats.disk.percent}
            warn={stats.disk.percent > 92}
            {...{ st, C, ACCENT, RED }}
          />
        ) : null}
        {stats.battery ? (
          <Bar
            label={stats.battery.charging ? 'Pil ⚡' : 'Pil'}
            text={`%${stats.battery.percent}`}
            pct={stats.battery.percent}
            warn={stats.battery.percent <= 15 && !stats.battery.charging}
            {...{ st, C, ACCENT, RED }}
          />
        ) : null}
      </View>
    </View>
  );
}

function MediaWidget({ w, h, media, hasTrack, togglePlay, onCmd, st, C, ACCENT }) {
  const art = Math.min(112, h - 28);
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
      {media.artwork ? (
        <Image source={{ uri: media.artwork }} style={{ width: art, height: art, borderRadius: 16, backgroundColor: '#1c1c1e' }} />
      ) : (
        <View
          style={{
            width: art,
            height: art,
            borderRadius: 16,
            backgroundColor: C.key,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Ionicons name="musical-notes" size={art * 0.42} color={C.dim} />
        </View>
      )}
      <View style={{ flex: 1, marginLeft: 14, justifyContent: 'center' }}>
        <Text style={[st.trackTitle, { color: C.title }]} numberOfLines={1}>
          {hasTrack ? media.title : 'Çalan bir şey yok'}
        </Text>
        <Text style={st.subText} numberOfLines={1}>
          {hasTrack ? media.artist : 'PC’de bir medya başlat'}
        </Text>
        <View style={[st.rowC, { marginTop: 8 }]}>
          <RoundIcon icon="play-skip-back" size={38} onPress={() => onCmd('prev', 'Önceki')} {...{ st, C, ACCENT }} />
          <View style={{ width: 8 }} />
          <RoundIcon
            icon={media.isPlaying ? 'pause' : 'play'}
            size={46}
            primary
            onPress={togglePlay}
            {...{ st, C, ACCENT }}
          />
          <View style={{ width: 8 }} />
          <RoundIcon icon="play-skip-forward" size={38} onPress={() => onCmd('next', 'Sonraki')} {...{ st, C, ACCENT }} />
        </View>
      </View>
    </View>
  );
}

const QUICK = [
  ['tool_mute', 'volume-mute-outline', 'Sessiz'],
  ['vol_down5', 'volume-low-outline', 'Ses −'],
  ['vol_up5', 'volume-high-outline', 'Ses +'],
  ['lock', 'lock-closed-outline', 'Kilitle'],
  ['tool_shot', 'camera-outline', 'Ekran'],
  ['sleep', 'moon-outline', 'Uyku'],
];

function QuickWidget({ w, h, onCmd, st, C, ACCENT }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.kicker, { color: C.sub }]}>HIZLI KONTROL</Text>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap' }}>
        {QUICK.map(([id, icon, label]) => (
          <RoundIcon key={id} icon={icon} label={label} size={44} onPress={() => onCmd(id, label)} {...{ st, C, ACCENT }} />
        ))}
      </View>
    </View>
  );
}

function TimerWidget({ w, h, timer, st, C, ACCENT }) {
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Text style={[st.kicker, { color: C.sub }]} numberOfLines={1}>
        {timer.label.toUpperCase()}
      </Text>
      <Text
        style={[st.bigNum, { fontSize: Math.min(36, w * 0.2), color: timer.finished ? ACCENT : C.title }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {fmtHMS(timer.shown)}
      </Text>
      <View style={st.rowC}>
        <RoundIcon icon={timer.running ? 'pause' : 'play'} size={40} primary onPress={timer.toggle} {...{ st, C, ACCENT }} />
        <View style={{ width: 8 }} />
        <RoundIcon icon="refresh" size={40} onPress={timer.reset} {...{ st, C, ACCENT }} />
      </View>
    </View>
  );
}

function SystemWidget({ w, h, stats, connected, st, C, ACCENT, RED }) {
  const up = stats && stats.uptime != null ? stats.uptime : null;
  const days = up != null ? Math.floor(up / 86400) : 0;
  const hrs = up != null ? Math.floor((up % 86400) / 3600) : 0;
  const mins = up != null ? Math.floor((up % 3600) / 60) : 0;
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <View style={st.rowC}>
        <View
          style={{
            width: 9,
            height: 9,
            borderRadius: 5,
            marginRight: 7,
            backgroundColor: connected ? C.green : RED,
          }}
        />
        <Text style={[st.kicker, { color: connected ? C.title : RED }]} numberOfLines={1}>
          {connected ? 'PC BAĞLI' : 'BAĞLANTI YOK'}
        </Text>
      </View>
      <View>
        <Text style={st.tinyText}>Açık kalma</Text>
        <Text style={[st.bigNum, { fontSize: 24, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
          {up == null ? '—' : days > 0 ? `${days}g ${hrs}sa` : `${hrs}sa ${mins}dk`}
        </Text>
      </View>
      <Text style={st.tinyText} numberOfLines={1}>
        {stats && stats.host ? stats.host : '—'}
        {stats && stats.cores ? ` · ${stats.cores} çekirdek` : ''}
      </Text>
    </View>
  );
}

function CalendarWidget({ w, h, now, st, C, ACCENT }) {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = d.getMonth();
  const today = d.getDate();
  const first = (new Date(y, m, 1).getDay() + 6) % 7; // Pazartesi = 0
  const total = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let i = 1; i <= total; i++) cells.push(i);
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const heads = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.kicker, { color: ACCENT, marginBottom: 6 }]}>
        {MONTHS[m].toUpperCase()} {y}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        {heads.map((x, i) => (
          <Text key={x} style={[st.calHead, i >= 5 && { color: ACCENT }]}>
            {x}
          </Text>
        ))}
      </View>
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {rows.map((r, ri) => (
          <View key={ri} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {r.map((c, ci) => (
              <View key={ci} style={{ flex: 1, alignItems: 'center' }}>
                {c ? (
                  <View
                    style={[
                      st.calDay,
                      c === today && { backgroundColor: ACCENT },
                    ]}
                  >
                    <Text style={[st.calNum, c === today && { color: '#fff', fontWeight: '800' }, ci >= 5 && c !== today && { color: C.sub }]}>
                      {c}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Sürüklenebilir widget kartı                                         */
/*  Basılı tut -> kalkar -> sürükle -> bırak                            */
/* ------------------------------------------------------------------ */
function DashWidget({
  id, rect, dragging, locked, haptics, scrollGet, registerUpdate,
  onDragStart, onDragMove, onDragEnd, cardStyle, children,
}) {
  const pos = useRef(new Animated.ValueXY({ x: rect.x, y: rect.y })).current;
  const scale = useRef(new Animated.Value(1)).current;
  const st = useRef({ active: false, timer: null, startX: 0, startY: 0, scroll0: 0, g: { dx: 0, dy: 0, moveY: 0 } });
  const rectRef = useRef(rect);
  rectRef.current = rect;
  const cb = useRef({});
  cb.current = { onDragStart, onDragMove, onDragEnd, locked, haptics, scrollGet, registerUpdate };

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
          if (cb.current.haptics) Vibration.vibrate(14);
          Animated.spring(scale, { toValue: 1.04, useNativeDriver: true, friction: 6 }).start();
          cb.current.registerUpdate(update);
          cb.current.onDragStart(id);
        }, 380);
      },
      onPanResponderMove: (e, g) => {
        const t = st.current;
        if (!t.active) {
          // basılı tutma süresi dolmadan parmak kaydıysa: sürükleme değil, kaydırma
          if (Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8) clearTimeout(t.timer);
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
          elevation: dragging ? 16 : 0,
          opacity: dragging ? 0.94 : 1,
          transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/*  Ana ekran                                                           */
/* ------------------------------------------------------------------ */
export default function Home({
  now, stats, cpuHist, media, hasTrack, togglePlay, onCmd, timer, connected, settings, onOrderChange,
}) {
  const { C, ACCENT, RED } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const wx = useWeather(settings.weather);

  const st = useMemo(
    () =>
      StyleSheet.create({
        card: {
          backgroundColor: C.card,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: C.line,
          padding: 14,
          overflow: 'hidden',
        },
        center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
        rowC: { flexDirection: 'row', alignItems: 'center' },
        bigNum: { fontWeight: '700', fontVariant: ['tabular-nums'], includeFontPadding: false },
        kicker: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1 },
        subText: { color: C.sub, fontSize: 13, fontWeight: '600' },
        tinyText: { color: C.artist, fontSize: 11.5, fontWeight: '600' },
        tinyLabel: { color: C.artist, fontSize: 10, fontWeight: '600', marginTop: 4 },
        clockSub: { color: C.sub, fontSize: 16, fontWeight: '700', letterSpacing: 2, marginTop: 4 },
        trackTitle: { fontSize: 20, fontWeight: '700' },
        barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
        barLabel: { color: C.sub, fontSize: 11.5, fontWeight: '700' },
        barText: { color: C.title, fontSize: 11.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
        barTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
        calHead: { flex: 1, textAlign: 'center', color: C.artist, fontSize: 10.5, fontWeight: '700', marginBottom: 2 },
        calDay: { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
        calNum: { color: C.text, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
        hint: { color: C.dim, fontSize: 11.5, textAlign: 'center', marginTop: 10 },
      }),
    [C]
  );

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
  const cols = W >= 640 ? 4 : W >= 420 ? 3 : 2;
  const cellW = Math.max(60, (W - PAD * 2 - GAP * (cols - 1)) / cols);
  const rowH = Math.max(124, Math.min(240, Math.floor((H - PAD * 2 - GAP) / 2)));

  const { rects, totalH } = useMemo(() => {
    const items = local.map((id) => ({ id, w: WIDGET_MAP[id].w, h: WIDGET_MAP[id].h }));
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
    return { rects: r, totalH: PAD * 2 + rows * rowH + Math.max(0, rows - 1) * GAP + 26 };
  }, [local, cols, cellW, rowH]);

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

  /* ---- widget içerikleri ---- */
  const common = { st, C, ACCENT, RED };
  const renderWidget = (id, r) => {
    switch (id) {
      case 'clock':
        return <ClockWidget w={r.w} h={r.h} now={now} cfg={settings.clock} {...common} />;
      case 'date':
        return <DateWidget w={r.w} h={r.h} now={now} {...common} />;
      case 'weather':
        return <WeatherWidget w={r.w} h={r.h} wx={wx} cfg={settings.weather} {...common} />;
      case 'perf':
        return <PerfWidget w={r.w} h={r.h} stats={stats} hist={cpuHist} {...common} />;
      case 'media':
        return (
          <MediaWidget w={r.w} h={r.h} media={media} hasTrack={hasTrack} togglePlay={togglePlay} onCmd={onCmd} {...common} />
        );
      case 'quick':
        return <QuickWidget w={r.w} h={r.h} onCmd={onCmd} {...common} />;
      case 'timer':
        return <TimerWidget w={r.w} h={r.h} timer={timer} {...common} />;
      case 'system':
        return <SystemWidget w={r.w} h={r.h} stats={stats} connected={connected} {...common} />;
      case 'calendar':
        return <CalendarWidget w={r.w} h={r.h} now={now} {...common} />;
      default:
        return null;
    }
  };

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
          contentContainerStyle={{ height: totalH }}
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
              >
                {renderWidget(id, r)}
              </DashWidget>
            );
          })}
          <Text style={[st.hint, { position: 'absolute', left: 0, right: 0, top: totalH - 22 }]}>
            {locked ? 'Düzen kilitli — Ayarlar’dan açabilirsin' : 'Widget’ı taşımak için basılı tutup sürükle'}
          </Text>
        </ScrollView>
      )}
    </View>
  );
}
