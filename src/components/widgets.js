import React, { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Pressable } from './Press';
import { Ionicons } from '@expo/vector-icons';
import { WORLD_CITIES } from '../data/settings';
import { METRIC_MAP, readMetric, fmtSpeed, fmtUptime } from '../data/metrics';

const pad2 = (n) => String(n).padStart(2, '0');
const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const fmtHMS = (s) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}:${pad2(m)}:${pad2(t % 60)}` : `${pad2(m)}:${pad2(t % 60)}`;
};

export const WX_CODES = (code, day = true) => {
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

/* Bir widget'ın iç ölçüsü ve boyut sınıfı */
const dims = (w, h) => ({ iw: w - 30, ih: h - 30, narrow: w < 240, tall: h > 260 });

/* ------------------------------------------------------------------ */
/*  Ortak parçalar                                                     */
/* ------------------------------------------------------------------ */
function Title({ text, st, color, right }) {
  return (
    <View style={st.rowC}>
      <Text style={[st.kicker, { color, flex: 1 }]} numberOfLines={1}>{text}</Text>
      {right ? <Text style={st.tinyText} numberOfLines={1}>{right}</Text> : null}
    </View>
  );
}

function Empty({ icon, text, st, C, onPress }) {
  return (
    <Pressable style={st.center} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={26} color={C.sub} />
      <Text style={[st.tinyText, { marginTop: 6, textAlign: 'center' }]}>{text}</Text>
    </Pressable>
  );
}

function Bar({ label, text, pct, warn, st, ACCENT, RED }) {
  return (
    <View style={{ marginTop: 6 }}>
      <View style={st.barHead}>
        <Text style={st.barLabel} numberOfLines={1}>{label}</Text>
        <Text style={st.barText} numberOfLines={1}>{text}</Text>
      </View>
      <View style={st.barTrack}>
        <View style={{ width: `${Math.max(2, Math.min(100, pct))}%`, height: '100%', backgroundColor: warn ? RED : ACCENT }} />
      </View>
    </View>
  );
}

function Spark({ data, max, height, st, ACCENT, RED, warnAt }) {
  const top = max || Math.max(1, ...data);
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
      {data.map((v, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            marginHorizontal: 0.8,
            height: `${Math.max(4, Math.min(100, (100 * v) / top))}%`,
            borderRadius: 2,
            backgroundColor: warnAt && v >= warnAt ? RED : ACCENT,
            opacity: 0.35 + 0.65 * (i / Math.max(1, data.length - 1)),
          }}
        />
      ))}
    </View>
  );
}

function RoundIcon({ icon, node, size = 44, primary, onPress, color, st, C, ACCENT, shape, label }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable
        onPress={onPress}
        hitSlop={4}
        style={({ pressed }) => ({
          width: size,
          height: size,
          borderRadius: size * shape.btn,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: primary ? ACCENT : C.keyHi,
          borderWidth: Math.min(shape.bw, 2),
          borderColor: primary ? ACCENT : C.line,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        {node || <Ionicons name={icon} size={Math.round(size * 0.46)} color={primary ? C.onAccent : color || C.text} />}
      </Pressable>
      {label ? <Text style={[st.tinyLabel, { maxWidth: size + 18 }]} numberOfLines={1}>{label}</Text> : null}
    </View>
  );
}

/* Alana kaç buton sığıyorsa o kadarını ızgara halinde gösterir */
function ButtonGrid({ items, iw, ih, st, theme, onPress }) {
  const cols = Math.max(2, Math.floor(iw / 74));
  const rows = Math.max(1, Math.floor(ih / 60));
  const shown = items.slice(0, cols * rows);
  // butonları satırlara dengeli dağıt
  const useCols = Math.max(1, Math.ceil(shown.length / Math.max(1, Math.ceil(shown.length / cols))));
  const cw = Math.floor(iw / useCols);
  const usedRows = Math.max(1, Math.ceil(shown.length / useCols));
  const size = Math.max(30, Math.min(52, cw - 14, ih / usedRows - 20));
  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around', alignItems: 'center' }}>
      {shown.map((it) => (
        <View key={it.id} style={{ width: cw, alignItems: 'center' }}>
          <RoundIcon
            icon={it.icon}
            node={it.node ? it.node(Math.round(size * 0.46)) : null}
            label={it.label}
            size={size}
            color={it.color}
            onPress={() => onPress(it)}
            st={st}
            {...theme}
          />
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Zaman widget'ları                                                  */
/* ------------------------------------------------------------------ */
export function DateWidget({ w, h, now, st, C, ACCENT }) {
  const d = new Date(now);
  return (
    <View style={{ flex: 1, justifyContent: 'space-between', alignItems: 'center' }}>
  <Text style={[st.kicker, { color: ACCENT, textAlign: 'center' }]} numberOfLines={1}>{DAYS[d.getDay()].toLocaleUpperCase('tr')}</Text>
  <Text style={[st.bigNum, { fontSize: Math.max(30, Math.min(h * 0.45, 96)), color: C.title, textAlign: 'center' }]} numberOfLines={1}>{d.getDate()}</Text>
  <Text style={[st.subText, { textAlign: 'center' }]} numberOfLines={1}>{MONTHS[d.getMonth()]} {d.getFullYear()}</Text>
</View>
  );
}

export function CalendarWidget({ w, h, now, st, C, ACCENT }) {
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
  let rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const { iw, ih } = dims(w, h);
  // kısa kartta yalnızca bu hafta ve sonrası gösterilir
  const fit = Math.max(1, Math.floor((ih - 32) / 17));
  if (rows.length > fit) {
    const cur = rows.findIndex((r) => r.includes(today));
    const start = Math.max(0, Math.min(cur, rows.length - fit));
    rows = rows.slice(start, start + fit);
  }
  const day = Math.max(14, Math.min(34, iw / 7 - 2, (ih - 32) / rows.length - 1));
  const fs = Math.max(8.5, Math.min(15, day * 0.5));
  const heads = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.kicker, { color: ACCENT, marginBottom: 3 }]} numberOfLines={1}>{MONTHS[m].toLocaleUpperCase('tr')} {y}</Text>
      <View style={{ flexDirection: 'row' }}>
        {heads.map((x, i) => (
          <Text key={x} style={[st.calHead, i >= 5 && { color: ACCENT }]}>{x}</Text>
        ))}
      </View>
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {rows.map((r, ri) => (
          <View key={ri} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {r.map((c, ci) => (
              <View key={ci} style={{ flex: 1, alignItems: 'center' }}>
                {c ? (
                  <View style={[{ width: day, height: day, borderRadius: day / 2, justifyContent: 'center', alignItems: 'center' }, c === today && { backgroundColor: ACCENT }]}>
                    <Text style={[st.calNum, { fontSize: fs }, ci >= 5 && { color: C.sub }, c === today && { color: C.onAccent, fontWeight: '800' }]}>{c}</Text>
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

export function TimerWidget({ w, h, timer, st, C, ACCENT, shape }) {
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Text style={[st.kicker, { color: C.sub }]} numberOfLines={1}>{timer.label.toLocaleUpperCase('tr')}</Text>
      <Text
        style={[st.bigNum, { fontSize: Math.min(h * 0.3, w * 0.2, 80), color: timer.finished ? ACCENT : C.title }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {fmtHMS(timer.shown)}
      </Text>
      <View style={st.rowC}>
        <RoundIcon icon={timer.running ? 'pause' : 'play'} size={40} primary onPress={timer.toggle} {...{ st, C, ACCENT, shape }} />
        <View style={{ width: 8 }} />
        <RoundIcon icon="refresh" size={40} onPress={timer.reset} {...{ st, C, ACCENT, shape }} />
      </View>
    </View>
  );
}

/* Yaz saati: AB = Mart/Ekim son pazarı, ABD = Mart 2. pazarı / Kasım 1. pazarı */
function isDst(rule, now, offset) {
  const y = new Date(now).getUTCFullYear();
  const lastSunday = (mo) => {
    const last = new Date(Date.UTC(y, mo + 1, 0));
    return last.getUTCDate() - last.getUTCDay();
  };
  const nthSunday = (mo, n) => 1 + ((7 - new Date(Date.UTC(y, mo, 1)).getUTCDay()) % 7) + (n - 1) * 7;
  if (rule === 'eu') return now >= Date.UTC(y, 2, lastSunday(2), 1) && now < Date.UTC(y, 9, lastSunday(9), 1);
  if (rule === 'us') {
    return now >= Date.UTC(y, 2, nthSunday(2, 2), 2 - offset) && now < Date.UTC(y, 10, nthSunday(10, 1), 1 - offset);
  }
  return false;
}
export function cityTime(city, now) {
  const off = city.offset + (city.dst && isDst(city.dst, now, city.offset) ? 1 : 0);
  return new Date(now + off * 3600000); // getUTC* ile okunur
}

export function WorldWidget({ w, h, now, ids, st, C, ACCENT }) {
  const { iw, ih, narrow } = dims(w, h);
  const cols = narrow ? 1 : iw > 520 ? 4 : 2;
  const rows = Math.max(1, Math.floor((ih - 16) / (narrow ? 34 : 48)));
  const list = ids.map((id) => WORLD_CITIES.find((c) => c.id === id)).filter(Boolean).slice(0, cols * rows);
  if (!list.length) return <Empty icon="earth-outline" text="Düzenle > şehir seç" st={st} C={C} />;
  const today = new Date(now).getDate();
  return (
    <View style={{ flex: 1 }}>
      <Title text="DÜNYA SAATLERİ" st={st} color={C.sub} />
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around' }}>
        {list.map((c) => {
          const t = cityTime(c, now);
          const other = t.getUTCDate() !== today;
          return (
            <View key={c.id} style={{ width: `${100 / cols}%`, flexDirection: narrow ? 'row' : 'column', justifyContent: 'space-between' }}>
              <Text style={st.tinyText} numberOfLines={1}>{c.title}{other ? ' *' : ''}</Text>
              <Text style={[st.bigNum, { fontSize: narrow ? 15 : Math.min(30, iw / cols / 3.4), color: c.id === 'ist' ? ACCENT : C.title }]}>
                {pad2(t.getUTCHours())}:{pad2(t.getUTCMinutes())}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function ProgressWidget({ w, h, now, st, C, ACCENT, RED }) {
  const d = new Date(now);
  const y = d.getFullYear();
  const dayP = (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
  const weekP = (((d.getDay() + 6) % 7) + dayP) / 7;
  const monthP = (d.getDate() - 1 + dayP) / new Date(y, d.getMonth() + 1, 0).getDate();
  const yearP = (now - new Date(y, 0, 1).getTime()) / (new Date(y + 1, 0, 1).getTime() - new Date(y, 0, 1).getTime());
  const all = [['Gün', dayP], ['Hafta', weekP], ['Ay', monthP], ['Yıl', yearP]];
  const { ih, narrow } = dims(w, h);
  if (!narrow && h < 260) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around', justifyContent: 'space-between' }}>
        {all.map(([label, p]) => (
          <View key={label} style={{ width: '47%' }}>
            <Bar label={label} text={`%${Math.floor(p * 100)}`} pct={p * 100} {...{ st, ACCENT, RED }} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, justifyContent: 'space-around' }}>
      {all.slice(0, Math.max(1, Math.floor(ih / 30))).map(([label, p]) => (
        <Bar key={label} label={label} text={`%${Math.floor(p * 100)}`} pct={p * 100} {...{ st, ACCENT, RED }} />
      ))}
    </View>
  );
}

export function CountdownWidget({ w, h, now, cfg, st, C, ACCENT }) {
  const d = new Date(now);
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cfg.date || '');
  const target = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d.getFullYear() + 1, 0, 1);
  const label = cfg.label || (m ? 'Geri sayım' : 'Yılbaşı');
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((target - midnight) / 86400000);
  const left = Math.max(0, (target - now) / 1000);
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Text style={[st.kicker, { color: ACCENT }]} numberOfLines={1}>{label.toLocaleUpperCase('tr')}</Text>
      <View>
        <Text style={[st.bigNum, { fontSize: Math.min(h * 0.33, 84), color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
          {days === 0 ? 'Bugün' : Math.abs(days)}
        </Text>
        <Text style={st.subText}>{days > 0 ? 'gün kaldı' : days < 0 ? 'gün geçti' : '🎉'}</Text>
      </View>
      <Text style={st.tinyText} numberOfLines={1}>
        {target.getDate()} {MONTHS[target.getMonth()]} {target.getFullYear()}
        {w > 240 && days > 0 ? `  ·  ${Math.floor((left % 86400) / 3600)}sa ${Math.floor((left % 3600) / 60)}dk` : ''}
      </Text>
    </View>
  );
}

/* Yaklaşık ay evresi (bilinen bir yeni aydan itibaren geçen süre) */
const MOON_NAMES = ['Yeni Ay', 'Büyüyen Hilal', 'İlk Dördün', 'Büyüyen Şişkin Ay', 'Dolunay', 'Küçülen Şişkin Ay', 'Son Dördün', 'Küçülen Hilal'];
export function moonPhase(now) {
  const synodic = 29.530588853;
  let age = ((now - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % synodic;
  if (age < 0) age += synodic;
  const phase = age / synodic;
  return {
    phase,
    light: Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100),
    name: MOON_NAMES[Math.floor(phase * 8 + 0.5) % 8],
    toFull: Math.round((((0.5 - phase + 1) % 1) * synodic)),
  };
}

function MoonDisc({ size, phase, lit, dark }) {
  // satır satır çizilir: her satırda aydınlık bölümün başlangıç ve bitişi hesaplanır
  const n = 28;
  const r = size / 2;
  const row = size / n;
  const k = Math.cos(2 * Math.PI * phase);
  return (
    <View style={{ width: size, height: size }}>
      {Array.from({ length: n }).map((_, i) => {
        const y = (i + 0.5) * row - r;
        const half = Math.sqrt(Math.max(0, r * r - y * y));
        const from = phase < 0.5 ? k * half : -half;
        const to = phase < 0.5 ? half : -k * half;
        return (
          <View key={i} style={{ position: 'absolute', top: i * row, left: r - half, width: half * 2, height: row + 0.5, backgroundColor: dark }}>
            <View style={{ position: 'absolute', left: half + from, width: Math.max(0, to - from), top: 0, bottom: 0, backgroundColor: lit }} />
          </View>
        );
      })}
    </View>
  );
}

export function MoonWidget({ w, h, now, st, C }) {
  const mp = moonPhase(now);
  const { iw, ih, narrow } = dims(w, h);
  const size = Math.max(40, Math.min(narrow ? ih - 34 : ih, narrow ? iw : iw * 0.42, 190));
  return (
    <View style={{ flex: 1, flexDirection: narrow ? 'column' : 'row', alignItems: 'center', justifyContent: 'center' }}>
      <MoonDisc size={size} phase={mp.phase} lit={C.title} dark="rgba(255,255,255,0.10)" />
      <View style={{ marginLeft: narrow ? 0 : 16, marginTop: narrow ? 6 : 0, flexShrink: 1, alignItems: narrow ? 'center' : 'flex-start' }}>
        <Text style={st.subText} numberOfLines={1} adjustsFontSizeToFit>{mp.name}</Text>
        <Text style={st.tinyText} numberOfLines={1}>%{mp.light} aydınlık</Text>
        {!narrow && <Text style={st.tinyText}>Dolunaya {mp.toFull} gün</Text>}
      </View>
    </View>
  );
}

export function GreetingWidget({ w, h, now, stats, connected, st, C, ACCENT }) {
  const d = new Date(now);
  const hr = d.getHours();
  const [text, icon] =
    hr < 6 ? ['İyi geceler', 'moon'] : hr < 12 ? ['Günaydın', 'sunny'] : hr < 18 ? ['İyi günler', 'partly-sunny'] : hr < 22 ? ['İyi akşamlar', 'cloudy-night'] : ['İyi geceler', 'moon'];
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <View style={st.rowC}>
        <Ionicons name={icon} size={Math.min(44, h * 0.28)} color={ACCENT} />
        <Text style={[st.bigNum, { fontSize: Math.min(40, h * 0.22, w * 0.1), color: C.title, marginLeft: 10, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
      </View>
      <Text style={[st.subText, { marginTop: 8 }]} numberOfLines={2}>
        {d.getDate()} {MONTHS[d.getMonth()]} {DAYS[d.getDay()]}
        {connected ? (stats && stats.uptime != null ? ` · PC ${fmtUptime(stats.uptime)} süredir açık` : ' · PC bağlı') : ' · PC bağlı değil'}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Hava widget'ları                                                   */
/* ------------------------------------------------------------------ */
function WxEmpty({ wx, st, C }) {
  return (
    <Empty
      icon={wx.error ? 'cloud-offline-outline' : 'cloud-outline'}
      text={wx.loading ? 'Yükleniyor…' : 'Hava durumu alınamadı\nYenilemek için dokun'}
      onPress={wx.retry}
      st={st}
      C={C}
    />
  );
}

export function WeatherWidget({ w, h, wx, cfg, st, C, ACCENT }) {
  const { data, error, retry } = wx;
  if (!data) return <WxEmpty wx={wx} st={st} C={C} />;
  const info = WX_CODES(data.code, data.day);
  return (
    <Pressable style={{ flex: 1, justifyContent: 'space-between' }} onPress={retry}>
      <View style={st.rowC}>
        <Ionicons name="location-sharp" size={12} color={ACCENT} />
        <Text style={[st.kicker, { color: C.sub, marginLeft: 3, flex: 1 }]} numberOfLines={1}>{cfg.city}</Text>
      </View>
      <View style={st.rowC}>
        <Ionicons name={info.icon} size={Math.min(72, h * 0.28, w * 0.24)} color={ACCENT} />
        <Text style={[st.bigNum, { fontSize: Math.min(76, h * 0.32, w * 0.24), marginLeft: 8, color: C.title }]} numberOfLines={1}>{data.temp}°</Text>
      </View>
      <View>
        <Text style={st.subText} numberOfLines={1}>{info.text}{w > 240 ? ` · Hissedilen ${data.feels}°` : ''}</Text>
        <Text style={[st.tinyText, error && { opacity: 0.5 }]} numberOfLines={1}>
          Y {data.hi}° · D {data.lo}°{w > 240 ? `  ·  %${data.hum} nem  ·  ${data.wind} km/sa` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

export function ForecastWidget({ w, h, wx, st, C, ACCENT }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const days = wx.data.daily || [];
  const { iw, ih } = dims(w, h);
  const list = days.slice(0, Math.max(3, Math.min(6, Math.floor(iw / 48))));
  const tall = h > 260;
  return (
    <View style={{ flex: 1 }}>
      <Title text="GÜNLÜK TAHMİN" st={st} color={C.sub} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
        {list.map((x, i) => (
          <View key={x.date} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[st.tinyText, i === 0 && { color: ACCENT }]}>{i === 0 ? 'Bugün' : DAYS_SHORT[new Date(`${x.date}T12:00:00`).getDay()]}</Text>
            <Ionicons name={WX_CODES(x.code).icon} size={tall ? 34 : Math.min(24, ih * 0.22)} color={ACCENT} style={{ marginVertical: tall ? 12 : 4 }} />
            <Text style={[st.barText, { fontSize: tall ? 18 : 13 }]}>{x.hi}°</Text>
            <Text style={st.tinyText}>{x.lo}°</Text>
            {tall && <Text style={[st.tinyText, { marginTop: 10 }]}>☂ %{x.rain}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
}

export function HourlyWidget({ w, h, wx, cfg, st, C, ACCENT }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const { iw, ih } = dims(w, h);
  const list = (wx.data.hourly || []).slice(0, Math.max(4, Math.min(16, Math.floor(iw / 36))));
  if (!list.length) return <Empty icon="stats-chart-outline" text="Saatlik veri yok" st={st} C={C} />;
  const min = Math.min(...list.map((x) => x.temp));
  const max = Math.max(...list.map((x) => x.temp));
  const chart = Math.max(14, ih - 86);
  return (
    <View style={{ flex: 1 }}>
      <Title text="SAATLİK TAHMİN" st={st} color={C.sub} right={cfg.city} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end' }}>
        {list.map((x) => (
          <View key={x.time} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={st.barText}>{x.temp}°</Text>
            <View style={{ width: 8, borderRadius: 4, marginVertical: 3, height: 8 + ((x.temp - min) / Math.max(1, max - min)) * (chart - 8), backgroundColor: ACCENT }} />
            <Ionicons name={WX_CODES(x.code, x.day).icon} size={14} color={C.sub} />
            <Text style={st.tinyLabel}>{x.time.slice(11, 13)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function SunWidget({ w, h, now, wx, st, C, ACCENT }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const { sunrise, sunset, offset } = wx.data;
  if (!sunrise || !sunset) return <Empty icon="sunny-outline" text="Güneş verisi yok" st={st} C={C} />;
  const toMs = (s) => Date.parse(`${s}:00Z`) - offset * 1000;
  const a = toMs(sunrise);
  const b = toMs(sunset);
  const p = Math.max(0, Math.min(1, (now - a) / (b - a)));
  const len = Math.max(0, (b - a) / 60000);
  const { iw, ih, narrow } = dims(w, h);
  const arcH = Math.max(0, ih - 58);
  const arcW = iw - 20;
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Title text="GÜNEŞ" st={st} color={C.sub} right={narrow ? null : `${Math.floor(len / 60)}sa ${Math.round(len % 60)}dk gündüz`} />
      <View style={{ height: arcH, marginHorizontal: 10 }}>
        {arcH > 24 &&
          Array.from({ length: 21 }).map((_, i) => {
            const q = i / 20;
            return (
              <View key={i} style={{ position: 'absolute', left: q * arcW - 2, top: arcH - 6 - Math.sin(Math.PI * q) * (arcH - 16), width: 4, height: 4, borderRadius: 2, backgroundColor: q <= p ? ACCENT : C.sub, opacity: q <= p ? 1 : 0.3 }} />
            );
          })}
        {arcH > 24 && now >= a && now <= b && (
          <Ionicons name="sunny" size={18} color={ACCENT} style={{ position: 'absolute', left: p * arcW - 9, top: arcH - 13 - Math.sin(Math.PI * p) * (arcH - 16) }} />
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[['Doğuş', sunrise], ['Batış', sunset]].map(([label, v]) => (
          <View key={label}>
            <Text style={st.tinyText}>{label}</Text>
            <Text style={[st.bigNum, { fontSize: narrow ? 17 : 24, color: C.title }]}>{v.slice(11, 16)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function WxDetailWidget({ w, h, wx, st, C, ACCENT }) {
  if (!wx.data) return <WxEmpty wx={wx} st={st} C={C} />;
  const d = wx.data;
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const all = [
    ['thermometer-outline', 'Hissedilen', `${d.feels}°`],
    ['water-outline', 'Nem', `%${d.hum}`],
    ['navigate-outline', 'Rüzgâr', `${d.wind} km/sa${d.windDir != null ? ` ${dirs[Math.round(d.windDir / 45) % 8]}` : ''}`],
    ['umbrella-outline', 'Yağış olasılığı', d.daily && d.daily[0] ? `%${d.daily[0].rain}` : '—'],
    ['sunny-outline', 'UV (en yüksek)', d.uv != null ? String(d.uv) : '—'],
    ['speedometer-outline', 'Basınç', d.pressure != null ? `${d.pressure} hPa` : '—'],
  ];
  const { ih, narrow } = dims(w, h);
  const cols = narrow ? 1 : 2;
  const list = all.slice(0, cols * Math.max(2, Math.floor(ih / (narrow ? 24 : 38))));
  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-around' }}>
      {list.map(([icon, label, value]) => (
        <View key={label} style={[st.rowC, { width: `${100 / cols}%` }]}>
          <Ionicons name={icon} size={17} color={ACCENT} style={{ marginRight: 6 }} />
          <View style={{ flex: 1 }}>
            {!narrow && <Text style={st.tinyText} numberOfLines={1}>{label}</Text>}
            <Text style={st.barText} numberOfLines={1}>{value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  PC widget'ları                                                     */
/* ------------------------------------------------------------------ */
function PcWait({ st, C }) {
  return <Empty icon="speedometer-outline" text="PC verisi bekleniyor…" st={st} C={C} />;
}

/* /perf yoksa veya sensör okunamıyorsa nedenini söyler */
function perfNote(items, perf, perfMissing) {
  const lost = items.some((x) => x.raw === null);
  if (!lost) return null;
  if (perfMissing) return 'perf.js sunucuya eklenmemiş';
  if (perf && !perf.lhm && items.some((x) => x.raw === null && METRIC_MAP[x.id].sensor)) return 'Sensörler için LibreHardwareMonitor’u aç';
  return null;
}

export function PerfWidget({ w, h, stats, perf, perfMissing, hist, cfg, st, theme, C, ACCENT, RED }) {
  if (!stats && !perf) return <PcWait st={st} C={C} />;
  const { iw, ih } = dims(w, h);
  const items = cfg.metrics.map((id) => readMetric(id, perf, stats));
  const note = perfNote(items, perf, perfMissing);

  const chartOn = cfg.chart !== 'none' && h > 260;
  const chartH = chartOn ? Math.round(Math.min(110, ih * 0.28)) : 0;
  const listH = ih - 16 - (chartOn ? chartH + 18 : 0) - (note ? 15 : 0);

  const cols = Math.max(1, Math.floor(iw / 108));
  const maxRows = Math.max(1, Math.floor(listH / 34));
  const shown = items.slice(0, cols * maxRows);
  const useCols = Math.max(1, Math.min(cols, shown.length));
  const rows = Math.max(1, Math.ceil(shown.length / useCols));
  const rowH = listH / rows;
  const big = Math.max(14, Math.min(34, rowH * 0.46, (iw / useCols) * 0.2));

  let chart = null;
  if (chartOn) {
    const cores = perf && perf.cpu && perf.cpu.cores;
    if (cfg.chart === 'cores' && cores) {
      chart = { title: `ÇEKİRDEKLER (${cores.length})`, data: cores, max: 100, solid: true };
    } else if (METRIC_MAP[cfg.chart] && (hist[cfg.chart] || []).length) {
      chart = { title: METRIC_MAP[cfg.chart].label.toLocaleUpperCase('tr'), data: hist[cfg.chart], max: METRIC_MAP[cfg.chart].max };
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Title text="PC PERFORMANSI" st={st} color={C.sub} right={items.length > shown.length ? `+${items.length - shown.length} · büyüt` : null} />
      {items.length === 0 ? (
        <Empty icon="options-outline" text="Düzenle > gösterilecek değerleri seç" st={st} C={C} />
      ) : (
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', overflow: 'hidden' }}>
          {shown.map((m) => (
            <View key={m.id} style={{ width: `${100 / useCols}%`, height: rowH, paddingRight: 8, justifyContent: 'center' }}>
              <Text style={st.tinyLabel2} numberOfLines={1}>{m.label}</Text>
              <Text style={[st.bigNum, { fontSize: big, color: m.warn ? RED : C.title }]} numberOfLines={1} adjustsFontSizeToFit>
                {m.value}
                <Text style={{ fontSize: Math.max(9, big * 0.5), color: C.sub }}> {m.unit}</Text>
              </Text>
              {m.bar !== null && rowH >= 46 && (
                <View style={[st.barTrack, { marginTop: 2 }]}>
                  <View style={{ width: `${Math.max(2, Math.min(100, m.bar))}%`, height: '100%', backgroundColor: m.warn ? RED : ACCENT }} />
                </View>
              )}
            </View>
          ))}
        </View>
      )}
      {chart && (
        <View>
          <Text style={st.tinyLabel2}>{chart.title}</Text>
          <Spark data={chart.data} max={chart.max} height={chartH} st={st} ACCENT={ACCENT} RED={RED} />
        </View>
      )}
      {note ? <Text style={[st.tinyLabel, { color: C.artist }]} numberOfLines={1}>{note}</Text> : null}
    </View>
  );
}

/* CPU / RAM / GPU için tek odaklı kart */
const FOCUS = {
  cpu: { title: 'İŞLEMCİ', main: 'cpu', side: ['cpuTemp', 'cpuClock', 'cpuPower', 'cpuVolt'] },
  ram: { title: 'BELLEK', main: 'ram', side: ['ramUsed', 'ramFree', 'commit'] },
  gpu: { title: 'EKRAN KARTI', main: 'gpu', side: ['gpuTemp', 'vram', 'gpuPower', 'gpuClock'] },
};

export function FocusWidget({ kind, w, h, stats, perf, perfMissing, hist, st, C, ACCENT, RED }) {
  if (!stats && !perf) return <PcWait st={st} C={C} />;
  const f = FOCUS[kind];
  const main = readMetric(f.main, perf, stats);
  const side = f.side.map((id) => readMetric(id, perf, stats));
  const { ih, narrow, tall } = dims(w, h);
  const note = perfNote([main, side[0]], perf, perfMissing);
  const data = hist[f.main] || [];
  const temp = side[0];
  return (
    <View style={{ flex: 1 }}>
      <Title text={f.title} st={st} color={C.sub} />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <Text style={[st.bigNum, { fontSize: Math.min(tall ? 72 : 40, h * 0.26), color: main.warn ? RED : C.title }]} numberOfLines={1} adjustsFontSizeToFit>
            {main.value}
            <Text style={{ fontSize: 15, color: C.sub }}>{main.unit}</Text>
          </Text>
          <Spark data={data} max={100} height={Math.max(14, ih * (tall ? 0.42 : 0.24))} st={st} ACCENT={ACCENT} RED={RED} />
          <Text style={[st.subText, temp.warn && { color: RED }]} numberOfLines={1}>
            {temp.raw === null ? (note || (kind === 'ram' ? 'Kullanılan RAM: —' : 'Sıcaklık: —')) : `${temp.value} ${temp.unit}`}
          </Text>
        </View>
        {!narrow && (
          <View style={{ flex: 0.85, marginLeft: 12, justifyContent: 'space-around' }}>
            {side.slice(1).map((m) => (
              <View key={m.id}>
                <Text style={st.tinyLabel2} numberOfLines={1}>{m.label}</Text>
                <Text style={[st.barText, { fontSize: tall ? 20 : 14 }]} numberOfLines={1}>{m.value} {m.unit}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

export function NetworkWidget({ w, h, perf, perfMissing, stats, hist, st, C, ACCENT, RED }) {
  const down = readMetric('netDown', perf, stats);
  const up = readMetric('netUp', perf, stats);
  const ping = readMetric('ping', perf, stats);
  if (perfMissing) return <Empty icon="swap-vertical-outline" text="perf.js sunucuya eklenmemiş" st={st} C={C} />;
  if (!perf) return <PcWait st={st} C={C} />;
  const { ih, narrow } = dims(w, h);
  const block = (m, icon, key) => (
    <View style={{ flex: 1, justifyContent: 'center', paddingRight: narrow ? 0 : 8 }}>
      <View style={st.rowC}>
        <Ionicons name={icon} size={14} color={ACCENT} />
        <Text style={[st.tinyText, { marginLeft: 4 }]}>{m.label}</Text>
      </View>
      <Text style={[st.bigNum, { fontSize: narrow ? 18 : 24, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
        {m.value} <Text style={{ fontSize: 11, color: C.sub }}>{m.unit}</Text>
      </Text>
      {(!narrow || h > 260) && <Spark data={hist[key] || []} height={Math.max(12, ih * 0.24)} st={st} ACCENT={ACCENT} RED={RED} />}
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Title text="AĞ" st={st} color={C.sub} right={ping.raw === null ? null : `Ping ${ping.value} ms`} />
      <View style={{ flex: 1, flexDirection: narrow ? 'column' : 'row' }}>
        {block(down, 'arrow-down', 'netDown')}
        {block(up, 'arrow-up', 'netUp')}
      </View>
    </View>
  );
}

export function StorageWidget({ w, h, perf, stats, st, C, ACCENT, RED }) {
  let drives = (perf && perf.disk && perf.disk.drives) || [];
  if (!drives.length && stats && stats.disk) drives = [{ name: 'Disk', ...stats.disk }];
  if (!drives.length) return <PcWait st={st} C={C} />;
  const { ih } = dims(w, h);
  const fit = Math.max(1, Math.floor((ih - 18) / 30));
  const read = readMetric('diskRead', perf, stats);
  const write = readMetric('diskWrite', perf, stats);
  return (
    <View style={{ flex: 1 }}>
      <Title text="DİSKLER" st={st} color={C.sub} right={drives.length > fit ? `+${drives.length - fit}` : null} />
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {drives.slice(0, fit).map((d) => (
          <Bar key={d.name} label={d.name} text={`${d.used}/${d.total} GB`} pct={d.percent} warn={d.percent > 92} {...{ st, ACCENT, RED }} />
        ))}
      </View>
      {h > 260 && read.raw !== null && (
        <Text style={st.tinyText} numberOfLines={1}>Okuma {read.value} {read.unit} · Yazma {write.value} {write.unit}</Text>
      )}
    </View>
  );
}

export function BatteryWidget({ w, h, stats, st, C, ACCENT, RED }) {
  if (!stats) return <PcWait st={st} C={C} />;
  if (!stats.battery) return <Empty icon="battery-dead-outline" text="Bu PC’de pil yok" st={st} C={C} />;
  const { percent, charging } = stats.battery;
  const low = percent <= 15 && !charging;
  const bw = Math.min(w - 50, 190);
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Title text="PİL" st={st} color={C.sub} />
      <View style={st.rowC}>
        <View style={{ width: bw, height: 36, borderWidth: 2, borderColor: C.sub, borderRadius: 8, padding: 3 }}>
          <View style={{ width: `${Math.max(3, Math.min(100, percent))}%`, height: '100%', borderRadius: 4, backgroundColor: low ? RED : ACCENT }} />
        </View>
        <View style={{ width: 4, height: 14, backgroundColor: C.sub, borderRadius: 2, marginLeft: 2 }} />
      </View>
      <Text style={[st.bigNum, { fontSize: Math.min(32, h * 0.2), color: low ? RED : C.title }]} numberOfLines={1} adjustsFontSizeToFit>
        %{percent} <Text style={{ fontSize: 13, color: C.sub }}>{charging ? '⚡ Şarj oluyor' : 'Pilde'}</Text>
      </Text>
    </View>
  );
}

export function ProcessWidget({ w, h, perf, perfMissing, st, C, ACCENT }) {
  if (perfMissing) return <Empty icon="list-outline" text="perf.js sunucuya eklenmemiş" st={st} C={C} />;
  const top = (perf && perf.top) || [];
  if (!top.length) return <PcWait st={st} C={C} />;
  const { ih } = dims(w, h);
  return (
    <View style={{ flex: 1 }}>
      <Title text="EN ÇOK KULLANANLAR" st={st} color={C.sub} right="CPU · RAM" />
      <View style={{ flex: 1, justifyContent: 'space-around' }}>
        {top.slice(0, Math.max(2, Math.floor((ih - 18) / 22))).map((p) => (
          <View key={p.name} style={st.rowC}>
            <Text style={[st.barText, { flex: 1 }]} numberOfLines={1}>{p.name}</Text>
            <Text style={[st.barText, { width: 46, textAlign: 'right', color: ACCENT }]}>%{Math.round(p.cpu)}</Text>
            <Text style={[st.tinyText, { width: 66, textAlign: 'right' }]}>{p.mem >= 1024 ? `${(p.mem / 1024).toFixed(1)} GB` : `${p.mem} MB`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function SystemWidget({ w, h, stats, perf, connected, st, C, RED }) {
  const up = stats && stats.uptime != null ? stats.uptime : null;
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <View style={st.rowC}>
        <View style={{ width: 9, height: 9, borderRadius: 5, marginRight: 7, backgroundColor: connected ? C.green : RED }} />
        <Text style={[st.kicker, { color: connected ? C.title : RED }]} numberOfLines={1}>{connected ? 'PC BAĞLI' : 'BAĞLANTI YOK'}</Text>
      </View>
      <View>
        <Text style={st.tinyText}>Açık kalma</Text>
        <Text style={[st.bigNum, { fontSize: Math.min(44, h * 0.18, w * 0.15), color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
          {up == null ? '—' : fmtUptime(up)}
        </Text>
      </View>
      {h > 260 && perf && perf.cpu ? <Text style={st.subText} numberOfLines={2}>{perf.cpu.name}{perf.gpu && perf.gpu.name ? `\n${perf.gpu.name}` : ''}</Text> : null}
      <Text style={st.tinyText} numberOfLines={1}>
        {stats && stats.host ? stats.host : '—'}
        {stats && stats.cores ? ` · ${stats.cores} çekirdek` : ''}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Medya ve kontrol widget'ları                                       */
/* ------------------------------------------------------------------ */
export function MediaWidget({ w, h, media, hasTrack, togglePlay, onCmd, st, C, ACCENT, shape }) {
  const { iw, ih, narrow, tall } = dims(w, h);
  const column = narrow || (tall && w < 420);
  const art = column ? Math.max(0, Math.min(iw, ih - (tall ? 108 : 66))) : Math.min(ih, iw * 0.4);
  const radius = Math.min(shape.card, 18);
  const btn = narrow ? 32 : 40;
  const controls = (
    <View style={[st.rowC, { marginTop: column ? 4 : 8, justifyContent: column ? 'center' : 'flex-start' }]}>
      <RoundIcon icon="play-skip-back" size={btn} onPress={() => onCmd('prev', 'Önceki')} {...{ st, C, ACCENT, shape }} />
      <View style={{ width: 8 }} />
      <RoundIcon icon={media.isPlaying ? 'pause' : 'play'} size={btn + 6} primary onPress={togglePlay} {...{ st, C, ACCENT, shape }} />
      <View style={{ width: 8 }} />
      <RoundIcon icon="play-skip-forward" size={btn} onPress={() => onCmd('next', 'Sonraki')} {...{ st, C, ACCENT, shape }} />
    </View>
  );
  return (
    <View style={{ flex: 1, flexDirection: column ? 'column' : 'row', alignItems: 'center', justifyContent: 'center' }}>
      {art >= 28 &&
        (media.artwork ? (
          <Image source={{ uri: media.artwork }} style={{ width: art, height: art, borderRadius: radius, backgroundColor: '#1c1c1e' }} />
        ) : (
          <View style={{ width: art, height: art, borderRadius: radius, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center' }}>
            <Ionicons name="musical-notes" size={art * 0.42} color={C.dim} />
          </View>
        ))}
      <View style={column ? { width: '100%', marginTop: 4 } : { flex: 1, marginLeft: 14 }}>
        <Text style={[st.trackTitle, { color: C.title, fontSize: column ? 14 : 20, textAlign: column ? 'center' : 'left' }]} numberOfLines={1}>
          {hasTrack ? media.title : 'Çalan bir şey yok'}
        </Text>
        {(!narrow || tall) && (
          <Text style={[st.subText, column && { textAlign: 'center' }]} numberOfLines={1}>{hasTrack ? media.artist : 'PC’de bir medya başlat'}</Text>
        )}
        {controls}
      </View>
    </View>
  );
}

const QUICK = [
  { id: 'tool_mute', icon: 'volume-mute-outline', label: 'Sessiz' },
  { id: 'vol_down5', icon: 'volume-low-outline', label: 'Ses −' },
  { id: 'vol_up5', icon: 'volume-high-outline', label: 'Ses +' },
  { id: 'lock', icon: 'lock-closed-outline', label: 'Kilitle' },
  { id: 'tool_shot', icon: 'camera-outline', label: 'Ekran' },
  { id: 'sleep', icon: 'moon-outline', label: 'Uyku' },
  { id: 'show_desktop', icon: 'desktop-outline', label: 'Masaüstü' },
  { id: 'monitor_off', icon: 'tv-outline', label: 'Monitör' },
  { id: 'alt_tab', icon: 'swap-horizontal-outline', label: 'Alt+Tab' },
  { id: 'task_view', icon: 'albums-outline', label: 'Görevler' },
  { id: 'bright_down', icon: 'sunny-outline', label: 'Parlaklık −' },
  { id: 'bright_up', icon: 'sunny', label: 'Parlaklık +' },
];

const POWER = [
  { id: 'lock', icon: 'lock-closed-outline', label: 'Kilitle' },
  { id: 'sleep', icon: 'moon-outline', label: 'Uyku', confirm: true },
  { id: 'monitor_off', icon: 'desktop-outline', label: 'Ekran' },
  { id: 'shutdown', icon: 'power', label: 'Kapat', confirm: true, danger: true },
  { id: 'restart', icon: 'refresh-outline', label: 'Yeniden', confirm: true, danger: true },
  { id: 'shutdown_30', icon: 'timer-outline', label: '30 dk', confirm: true, danger: true },
];

const YOUTUBE = [
  { id: 'yt_play', icon: 'play', label: 'Oynat' },
  { id: 'yt_seek_back', icon: 'play-back', label: '−10 sn' },
  { id: 'yt_seek_fwd', icon: 'play-forward', label: '+10 sn' },
  { id: 'yt_fullscreen', icon: 'expand-outline', label: 'Tam ekran' },
  { id: 'yt_subs', icon: 'chatbox-ellipses-outline', label: 'Altyazı' },
  { id: 'tool_mute', icon: 'volume-mute-outline', label: 'Sessiz' },
];

/* Komut kataloğundaki bir öğeyi buton verisine çevirir */
const fromCatalog = (ids, itemMap, renderIcon, C, RED) =>
  ids
    .map((id) => itemMap[id])
    .filter(Boolean)
    .map((it) => {
      const color = it.danger || it.color === '@red' ? RED : it.color || C.text;
      return { ...it, color, node: (size) => renderIcon(it, size, color) };
    });

export function CommandWidget({ kind, w, h, onCmd, itemMap, renderIcon, favorites, recents, st, theme, C, RED }) {
  const { iw, ih } = dims(w, h);
  let title = null;
  let items = [];
  if (kind === 'quick') { title = 'HIZLI KONTROL'; items = QUICK; }
  if (kind === 'power') { items = POWER.map((x) => (x.danger ? { ...x, color: RED } : x)); }
  if (kind === 'youtube') { title = 'YOUTUBE'; items = YOUTUBE; }
  if (kind === 'apps') {
    items = fromCatalog(Object.keys(itemMap).filter((id) => /^(app_|web_)/.test(id)), itemMap, renderIcon, C, RED);
  }
  if (kind === 'shortcuts') { title = 'FAVORİLER'; items = fromCatalog(favorites, itemMap, renderIcon, C, RED); }
  if (kind === 'recents') { title = 'SON KULLANILANLAR'; items = fromCatalog(recents, itemMap, renderIcon, C, RED); }

  const showTitle = title && h > 150;
  return (
    <View style={{ flex: 1 }}>
      {showTitle && <Text style={[st.kicker, { color: C.sub }]} numberOfLines={1}>{title}</Text>}
      {items.length === 0 ? (
        <Empty
          icon={kind === 'recents' ? 'refresh-circle-outline' : 'star-outline'}
          text={kind === 'recents' ? 'Henüz komut kullanmadın' : 'Düzenle > komut seç'}
          st={st}
          C={C}
        />
      ) : (
        <ButtonGrid
          items={items}
          iw={iw}
          ih={ih - (showTitle ? 16 : 0)}
          st={st}
          theme={theme}
          onPress={(it) => onCmd(it.id, it.label, { confirm: it.confirm, danger: it.danger })}
        />
      )}
    </View>
  );
}

export function VolumeWidget({ w, h, apiUrl, onCmd, st, C, ACCENT, shape }) {
  const [vol, setVol] = useState(null);
  const hold = useRef(0);
  useEffect(() => {
    let alive = true;
    let t;
    const poll = async () => {
      try {
        if (Date.now() > hold.current) {
          const r = await fetch(apiUrl('/volume'));
          const d = await r.json();
          if (alive && typeof d.volume === 'number' && Date.now() > hold.current) setVol(d.volume);
        }
      } catch (e) { }
      if (alive) t = setTimeout(poll, 1500);
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [apiUrl]);

  const set = (v) => {
    const next = Math.max(0, Math.min(100, Math.round(v)));
    hold.current = Date.now() + 1500;
    setVol(next);
    fetch(apiUrl(`/control?action=vol_set&val=${next}`)).catch(() => { });
  };
  const step = (d) => (vol === null ? onCmd(d > 0 ? 'vol_up5' : 'vol_down5', 'Ses') : set(vol + d));
  const { narrow, tall } = dims(w, h);
  const btn = narrow ? 34 : 42;
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Title text="SES" st={st} color={C.sub} />
      <View style={[st.rowC, { justifyContent: 'space-between' }]}>
        <RoundIcon icon="remove" size={btn} onPress={() => step(-5)} {...{ st, C, ACCENT, shape }} />
        <Text style={[st.bigNum, { fontSize: Math.min(tall ? 64 : 34, w * 0.18), color: C.title }]}>{vol === null ? '—' : vol}</Text>
        <RoundIcon icon="add" size={btn} primary onPress={() => step(5)} {...{ st, C, ACCENT, shape }} />
      </View>
      <View style={{ flexDirection: 'row', height: tall ? 56 : 26, alignItems: 'flex-end' }}>
        {Array.from({ length: narrow ? 10 : 20 }).map((_, i, a) => {
          const v = ((i + 1) * 100) / a.length;
          return (
            <Pressable key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 1 }} onPress={() => set(v)}>
              <View style={{ height: `${35 + (65 * (i + 1)) / a.length}%`, borderRadius: 2, backgroundColor: vol !== null && v <= vol ? ACCENT : 'rgba(255,255,255,0.14)' }} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}