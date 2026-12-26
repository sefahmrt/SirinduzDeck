import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useClock } from '../utils/clock';

const pad2 = (n) => String(n).padStart(2, '0');

function readTime(now, cfg) {
  const d = new Date(now);
  const h = d.getHours();
  const m = d.getMinutes();
  const s = d.getSeconds();
  const hh = cfg.h24 ? h : h % 12 || 12;
  return {
    h,
    m,
    s,
    hh,
    H: cfg.h24 ? pad2(hh) : String(hh),
    M: pad2(m),
    S: pad2(s),
    ampm: h >= 12 ? 'ÖS' : 'ÖÖ',
  };
}

function Sub({ t, cfg, st }) {
  if (!cfg.seconds && cfg.h24) return null;
  return (
    <Text style={st.clockSub}>
      {cfg.seconds ? t.S : ''}
      {cfg.seconds && !cfg.h24 ? '  ' : ''}
      {!cfg.h24 ? t.ampm : ''}
    </Text>
  );
}

function Hand({ size, len, width, deg, color, tail = 0 }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: len * 2,
        height: len * 2,
        left: size / 2 - len,
        top: size / 2 - len,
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

const polar = (size, r, deg, bw, bh = bw) => {
  const a = (deg * Math.PI) / 180;
  return {
    position: 'absolute',
    left: size / 2 + r * Math.sin(a) - bw / 2,
    top: size / 2 - r * Math.cos(a) - bh / 2,
    width: bw,
    height: bh,
  };
};

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const TWELVE = Array.from({ length: 12 }, (_, i) => i);
const SIXTY = Array.from({ length: 60 }, (_, i) => i);

function Analog({ iw, ih, t, cfg, variant, st, C, ACCENT, isLight }) {
  const D = Math.max(54, Math.min(iw, ih));
  const hourDeg = ((t.h % 12) + t.m / 60) * 30;
  const minDeg = (t.m + t.s / 60) * 6;
  const minimal = variant === 'minimal';
  const numbered = variant === 'classic' || variant === 'roman';
  const fs = Math.max(8, D * (variant === 'roman' ? 0.075 : 0.095));
  const glassOn = Boolean(C && C.isLiquidGlass);
  const dark = typeof isLight === 'boolean' ? !isLight : true;
  return (
    <View style={st.center}>
      <View
        style={[
          { width: D, height: D, borderRadius: D / 2, backgroundColor: minimal ? 'transparent' : C.key, overflow: glassOn && !minimal ? 'hidden' : 'visible' },
          glassOn && !minimal && {
            backgroundColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.56)',
            ...getLiquidGlassBorder(dark),
          },
        ]}
      >
        {glassOn && !minimal ? <GlassCardSheen radius={D / 2} isDark={dark} /> : null}
        {!minimal && !glassOn && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: D, height: D, borderRadius: D / 2, borderWidth: 2, borderColor: C.line }} />
        )}
        {TWELVE.map((i) => {
          if (numbered) {
            return (
              <View key={i} style={[polar(D, D / 2 - fs * 1.15, i * 30, fs * 3, fs * 1.4), { alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={[st.num, { fontSize: fs, color: i % 3 === 0 ? ACCENT : C.sub }]}>
                  {variant === 'roman' ? ROMAN[i] : i || 12}
                </Text>
              </View>
            );
          }
          const big = i % 3 === 0;
          if (minimal) {
            const dot = big ? 6 : 3;
            return <View key={i} style={[polar(D, D / 2 - 7, i * 30, dot), { borderRadius: dot / 2, backgroundColor: big ? ACCENT : C.sub }]} />;
          }
          const len = big ? Math.max(6, D * 0.09) : Math.max(4, D * 0.05);
          return (
            <View
              key={i}
              style={[polar(D, D / 2 - 6 - len / 2, i * 30, big ? 4 : 2, len), { borderRadius: 2, backgroundColor: big ? ACCENT : C.sub, transform: [{ rotate: `${i * 30}deg` }] }]}
            />
          );
        })}
        <Hand size={D} len={D * (numbered ? 0.22 : 0.26)} width={Math.max(4, D * 0.035)} deg={hourDeg} color={C.title} />
        <Hand size={D} len={D * (numbered ? 0.31 : 0.38)} width={Math.max(2.5, D * 0.022)} deg={minDeg} color={minimal ? ACCENT : C.title} />
        {cfg.seconds && <Hand size={D} len={D * 0.4} width={1.5} deg={t.s * 6} color={ACCENT} tail={D * 0.06} />}
        <View style={[polar(D, 0, 0, 10), { borderRadius: 5, backgroundColor: ACCENT }]} />
      </View>
    </View>
  );
}

function Rings({ iw, ih, t, cfg, st, C, ACCENT }) {
  const D = Math.max(64, Math.min(iw, ih));
  const ring = (arr, value, r, dot, color, key) =>
    arr.map((i) => (
      <View
        key={`${key}${i}`}
        style={[polar(D, r, (i * 360) / arr.length, dot), { borderRadius: dot / 2, backgroundColor: i <= value ? color : C.sub, opacity: i <= value ? 1 : 0.18 }]}
      />
    ));
  const hr = t.h % 12;
  return (
    <View style={st.center}>
      <View style={{ width: D, height: D, justifyContent: 'center', alignItems: 'center' }}>
        {ring(SIXTY, t.m, D / 2 - 3, Math.max(2.5, D * 0.028), ACCENT, 'm')}
        {ring(TWELVE, hr === 0 ? 11 : hr - 1, D / 2 - Math.max(11, D * 0.09), Math.max(4, D * 0.05), C.title, 'h')}
        <Text style={[st.bigNum, { fontSize: Math.max(12, D * 0.19), color: C.title }]}>{t.H}:{t.M}</Text>
        {cfg.seconds ? <Text style={[st.num, { fontSize: Math.max(9, D * 0.09), color: ACCENT }]}>{t.S}</Text> : null}
      </View>
    </View>
  );
}

function Flip({ iw, ih, t, cfg, st, C, ACCENT, isLight }) {
  const parts = cfg.seconds ? [t.H.padStart(2, '0'), t.M, t.S] : [t.H.padStart(2, '0'), t.M];
  const gap = 6;
  const cw = Math.max(26, (iw - gap * (parts.length - 1)) / parts.length);
  const fs = Math.max(16, Math.min(cw * 0.64, ih * 0.5));
  const ch = Math.max(32, Math.min(ih - (cfg.h24 ? 0 : 20), fs * 1.48));
  const glassOn = Boolean(C && C.isLiquidGlass);
  const dark = typeof isLight === 'boolean' ? !isLight : true;
  return (
    <View style={st.center}>
      <View style={{ flexDirection: 'row' }}>
        {parts.map((p, i) => (
          <View
            key={i}
            style={[
              { width: cw, height: ch, marginLeft: i ? gap : 0, borderRadius: 10, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: C.line },
              glassOn && {
                backgroundColor: dark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.62)',
                ...getLiquidGlassBorder(dark),
              },
            ]}
          >
            {glassOn ? <GlassCardSheen radius={10} isDark={dark} /> : null}
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: ch / 2, backgroundColor: C.subtle }} />
            <Text style={[st.bigNum, { fontSize: fs, color: i === 2 ? ACCENT : C.title }]} numberOfLines={1} adjustsFontSizeToFit>{p}</Text>
            <View style={{ position: 'absolute', left: 0, right: 0, top: ch / 2 - 1, height: 1.5, backgroundColor: C.line }} />
          </View>
        ))}
      </View>
      {!cfg.h24 && <Text style={st.clockSub}>{t.ampm}</Text>}
    </View>
  );
}

const SEG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];

function Digit({ n, w, h, on }) {
  const k = Math.max(2, w * 0.17);
  const vh = (h - k) / 2;
  const rect = [
    { left: k / 2, top: 0, width: w - k, height: k },
    { left: w - k, top: k / 2, width: k, height: vh },
    { left: w - k, top: h / 2, width: k, height: vh },
    { left: k / 2, top: h - k, width: w - k, height: k },
    { left: 0, top: h / 2, width: k, height: vh },
    { left: 0, top: k / 2, width: k, height: vh },
    { left: k / 2, top: (h - k) / 2, width: w - k, height: k },
  ];
  return (
    <View style={{ width: w, height: h }}>
      {rect.map((r, i) => (
        <View key={i} style={[{ position: 'absolute', borderRadius: k / 2, backgroundColor: on, opacity: SEG[n][i] === '1' ? 1 : 0.09 }, r]} />
      ))}
    </View>
  );
}

function Segment({ iw, ih, t, cfg, st, ACCENT }) {
  const text = `${t.H.padStart(2, '0')}${t.M}${cfg.seconds ? t.S : ''}`;
  const pairs = text.length / 2;
  const units = text.length + (pairs - 1) * 0.55 + pairs * 0.22;
  const w = Math.max(10, Math.min(iw / units, (ih * 0.78) / 1.8));
  const h = w * 1.8;
  const colon = (key) => (
    <View key={key} style={{ width: w * 0.55, height: h, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1].map((i) => (
        <View key={i} style={{ width: w * 0.17, height: w * 0.17, marginVertical: h * 0.1, backgroundColor: ACCENT, opacity: t.s % 2 ? 0.35 : 1 }} />
      ))}
    </View>
  );
  const out = [];
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && i % 2 === 0) out.push(colon(`c${i}`));
    out.push(
      <View key={i} style={{ marginRight: i % 2 === 0 ? w * 0.22 : 0 }}>
        <Digit n={Number(text[i])} w={w} h={h} on={ACCENT} />
      </View>
    );
  }
  return (
    <View style={st.center}>
      <View style={{ flexDirection: 'row' }}>{out}</View>
      {!cfg.h24 && <Text style={st.clockSub}>{t.ampm}</Text>}
    </View>
  );
}

const FONT = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111',
];

function Dots({ iw, ih, t, cfg, st, C, ACCENT }) {
  const H = t.H.padStart(2, '0');
  const cell = Math.max(4, Math.min(iw / 18, ih / (cfg.h24 && !cfg.seconds ? 6 : 8)));
  const dot = cell * 0.78;
  const glyph = (ch, color, key) => (
    <View key={key} style={{ width: cell * 3, flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: cell * 0.45 }}>
      {FONT[Number(ch)].split('').map((b, i) => (
        <View key={i} style={{ width: cell, height: cell, justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: b === '1' ? color : C.sub, opacity: b === '1' ? 1 : 0.1 }} />
        </View>
      ))}
    </View>
  );
  return (
    <View style={st.center}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {glyph(H[0], C.title, 'a')}
        {glyph(H[1], C.title, 'b')}
        <View style={{ width: cell * 0.8, alignItems: 'center' }}>
          {[0, 1].map((i) => (
            <View key={i} style={{ width: dot, height: dot, borderRadius: dot / 2, marginVertical: cell * 0.5, backgroundColor: ACCENT }} />
          ))}
        </View>
        {glyph(t.M[0], ACCENT, 'c')}
        {glyph(t.M[1], ACCENT, 'd')}
      </View>
      <Sub t={t} cfg={cfg} st={st} />
    </View>
  );
}

function Binary({ iw, ih, t, cfg, st, C, ACCENT }) {
  const digits = `${t.H.padStart(2, '0')}${t.M}${cfg.seconds ? t.S : ''}`.split('').map(Number);
  const cell = Math.max(8, Math.min(iw / (digits.length + 1), Math.max(20, ih - 20) / 4));
  const dot = cell * 0.72;
  return (
    <View style={st.center}>
      <View style={{ flexDirection: 'row' }}>
        {digits.map((n, i) => (
          <View key={i} style={{ width: cell, alignItems: 'center', marginLeft: i && i % 2 === 0 ? cell * 0.3 : 0 }}>
            {[8, 4, 2, 1].map((bit) => (
              <View key={bit} style={{ height: cell, justifyContent: 'center' }}>
                <View style={{ width: dot, height: dot, borderRadius: dot / 3, backgroundColor: n & bit ? ACCENT : C.sub, opacity: n & bit ? 1 : 0.16 }} />
              </View>
            ))}
            <Text style={[st.num, { fontSize: Math.max(9, cell * 0.36), color: C.sub }]}>{n}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli'];
export const say = (n) => (n === 0 ? 'sıfır' : [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' '));
const upper = (s) => s.toLocaleUpperCase('tr');

function Words({ iw, ih, t, cfg, st, C, ACCENT }) {
  const lines = [say(cfg.h24 ? t.h : t.hh), t.m === 0 ? 'tam' : (t.m < 10 ? 'sıfır ' : '') + say(t.m)];
  const longest = Math.max(...lines.map((x) => x.length));
  const fs = Math.max(12, Math.min(ih * 0.25, (iw / Math.max(1, longest)) * 1.42));
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      {lines.map((x, i) => (
        <Text key={i} style={[st.bigNum, { fontSize: fs, color: i ? ACCENT : C.title }]} numberOfLines={1} adjustsFontSizeToFit>
          {upper(x)}
        </Text>
      ))}
      <Sub t={t} cfg={cfg} st={st} />
    </View>
  );
}

const ACC = ['', 'biri', 'ikiyi', 'üçü', 'dördü', 'beşi', 'altıyı', 'yediyi', 'sekizi', 'dokuzu', 'onu', 'on biri', 'on ikiyi'];
const DAT = ['', 'bire', 'ikiye', 'üçe', 'dörde', 'beşe', 'altıya', 'yediye', 'sekize', 'dokuza', 'ona', 'on bire', 'on ikiye'];

export function fuzzyTime(h, m) {
  let r = Math.round(m / 5) * 5;
  let hour = h;
  if (r === 60) {
    r = 0;
    hour += 1;
  }
  const cur = hour % 12 || 12;
  const next = (hour + 1) % 12 || 12;
  if (r === 0) return ['saat tam', say(cur)];
  if (r === 30) return ['saat', `${say(cur)} buçuk`];
  if (r < 30) return [ACC[cur], r === 15 ? 'çeyrek geçiyor' : `${say(r)} geçiyor`];
  return [DAT[next], r === 45 ? 'çeyrek var' : `${say(60 - r)} var`];
}

function Fuzzy({ iw, ih, t, st, C, ACCENT }) {
  const [a, b] = fuzzyTime(t.h, t.m);
  const fs = Math.max(12, Math.min(ih * 0.22, (iw / Math.max(1, a.length, b.length)) * 1.55));
  return (
    <View style={st.center}>
      <Text style={[st.bigNum, { fontSize: fs, color: C.title, textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit>{a}</Text>
      <Text style={[st.bigNum, { fontSize: fs, color: ACCENT, textAlign: 'center' }]} numberOfLines={1} adjustsFontSizeToFit>{b}</Text>
      <Text style={st.tinyText}>{t.H}:{t.M}</Text>
    </View>
  );
}

function Bars({ ih, t, cfg, st, C, ACCENT }) {
  const rows = [
    ['Saat', t.H, ((t.h % (cfg.h24 ? 24 : 12)) + t.m / 60) / (cfg.h24 ? 24 : 12)],
    ['Dakika', t.M, (t.m + t.s / 60) / 60],
  ];
  if (cfg.seconds) rows.push(['Saniye', t.S, t.s / 60]);
  const fs = Math.max(14, Math.min(32, (ih / rows.length) * 0.46));
  const glassOn = Boolean(C && C.isLiquidGlass);
  return (
    <View style={{ flex: 1, justifyContent: 'space-around' }}>
      {rows.map(([label, value, p], i) => (
        <View key={label}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text style={st.tinyText}>{label}{i === 0 && !cfg.h24 ? ` · ${t.ampm}` : ''}</Text>
            <Text style={[st.bigNum, { fontSize: fs, color: C.title }]}>{value}</Text>
          </View>
          <View style={[st.barTrack, glassOn && { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }]}>
            {glassOn ? (
              <View style={{ width: `${Math.max(2, p * 100)}%`, height: '100%', borderRadius: 999, overflow: 'hidden', opacity: 1 - i * 0.16 }}>
                <LinearGradient
                  colors={['rgba(255,255,255,0.72)', ACCENT, ACCENT]}
                  locations={[0, 0.35, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </View>
            ) : (
              <View style={{ width: `${Math.max(2, p * 100)}%`, height: '100%', backgroundColor: ACCENT, opacity: 1 - i * 0.22 }} />
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const ClockWidget = React.memo(function ClockWidget({ w, h, cfg, st, C, ACCENT, isLight }) {
  const mode = cfg.seconds || cfg.style === 'segment' ? 'second' : 'minute';
  const now = useClock(mode);
  const t = readTime(now, cfg);
  const iw = Math.max(40, w - 28);
  const ih = Math.max(40, h - 28);
  const props = { iw, ih, t, cfg, st, C, ACCENT, isLight };

  switch (cfg.style) {
    case 'analog':
    case 'classic':
    case 'roman':
    case 'minimal':
      return <Analog {...props} variant={cfg.style} />;
    case 'rings':
      return <Rings {...props} />;
    case 'flip':
      return <Flip {...props} />;
    case 'segment':
      return <Segment {...props} />;
    case 'dots':
      return <Dots {...props} />;
    case 'binary':
      return <Binary {...props} />;
    case 'words':
      return <Words {...props} />;
    case 'fuzzy':
      return <Fuzzy {...props} />;
    case 'bars':
      return <Bars {...props} />;
    case 'stacked': {
      const fs = Math.max(22, Math.min(ih * 0.43, iw / 1.48));
      return (
        <View style={st.center}>
          <Text style={[st.bigNum, { fontSize: fs, lineHeight: fs * 0.98, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>{t.H}</Text>
          <Text style={[st.bigNum, { fontSize: fs, lineHeight: fs * 0.98, color: ACCENT }]} numberOfLines={1} adjustsFontSizeToFit>{t.M}</Text>
          <Sub t={t} cfg={cfg} st={st} />
        </View>
      );
    }
    default: {
      const fs = Math.max(22, Math.min(ih * 0.45, iw / 2.85));
      return (
        <View style={st.center}>
          <Text style={[st.bigNum, { fontSize: fs, color: C.title }]} numberOfLines={1} adjustsFontSizeToFit>
            {t.H}
            <Text style={{ color: ACCENT }}>:</Text>
            {t.M}
          </Text>
          <Sub t={t} cfg={cfg} st={st} />
        </View>
      );
    }
  }
});

export default ClockWidget;
