import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from './theme';

/* ------------------------------------------------------------------ */
/*  Yeni temalar: Game Boy, StandBy, Mekanik Klavye, Teknik Çizim       */
/*  Tüm çizimler View ile üretilir; harici görsel/sunucu gerekmez.      */
/*  shape.skin: 'gameboy' | 'standby' | 'keycap' | 'schematic'          */
/* ------------------------------------------------------------------ */
export const KIT_SKINS = ['gameboy', 'standby', 'keycap', 'schematic'];
export const isKit = (skin) => KIT_SKINS.includes(skin);

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
const AF = StyleSheet.absoluteFill;

const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* scale (1 → 0.94) değerini bir aralığa çevirir */
const pv = (scale, out) => scale.interpolate({ inputRange: [0.94, 1], outputRange: out, extrapolate: 'clamp' });

/* ---------------- Tuş basış tepkisi (tema başına farklı) ---------------- */
export function skinPress(skin, scale) {
  switch (skin) {
    case 'gameboy': // plastik tuş: aşağı kayar, alt kenar (gölge) kapanır
      return { transform: [{ translateY: pv(scale, [3, 0]) }] };
    case 'keycap': // switch: tuş başlığı derine gömülür
      return { transform: [{ translateY: pv(scale, [5, 0]) }] };
    case 'standby': // OLED: hafif küçülür ve kararır
      return { opacity: pv(scale, [0.55, 1]), transform: [{ scale: pv(scale, [0.95, 1]) }] };
    case 'schematic': // çizim: 1 piksel kayar, çizgi solar
      return { opacity: pv(scale, [0.6, 1]), transform: [{ translateX: pv(scale, [1.5, 0]) }, { translateY: pv(scale, [1.5, 0]) }] };
    default:
      return null;
  }
}

/* Vurgulu / tehlikeli tuş zeminleri */
export function kitTile(skin, ACCENT) {
  switch (skin) {
    case 'gameboy': // A tuşu bordo, B tuşu mor
      return {
        accent: { backgroundColor: '#8b1e4a', borderColor: '#0f380f' },
        danger: { backgroundColor: 'rgba(91,42,134,0.30)', borderColor: '#5b2a86' },
      };
    case 'standby':
      return {
        accent: { backgroundColor: 'rgba(255,42,31,0.95)', borderColor: '#ff2a1f' },
        danger: { backgroundColor: 'rgba(255,42,31,0.10)', borderColor: 'rgba(255,42,31,0.7)' },
      };
    case 'keycap':
      return {
        accent: { backgroundColor: 'rgba(255,138,31,0.96)' },
        danger: { backgroundColor: 'rgba(138,26,26,0.95)' },
      };
    case 'schematic':
      return {
        accent: { backgroundColor: 'rgba(255,255,255,0.90)', borderColor: '#ffffff' },
        danger: { backgroundColor: 'rgba(255,120,90,0.14)', borderColor: 'rgba(255,177,153,0.9)' },
      };
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Yardımcı çizimler                                                   */
/* ------------------------------------------------------------------ */
const Line = ({ x, y, w, h, c, style }) => (
  <View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: w, height: h, backgroundColor: c }, style]} />
);

/* Artı (+) işareti */
const Plus = ({ x, y, s = 10, c = 'rgba(255,255,255,0.7)' }) => (
  <>
    <Line x={x - s / 2} y={y - 0.5} w={s} h={1} c={c} />
    <Line x={x - 0.5} y={y - s / 2} w={1} h={s} c={c} />
  </>
);

/* ------------------------------------------------------------------ */
/*  ARKA PLANLAR                                                        */
/* ------------------------------------------------------------------ */

/* Game Boy: 4 tonlu LCD, dot-matrix ızgara, piksel bulut + zemin blokları */
const GbBg = React.memo(function GbBg({ w, h }) {
  const d = useMemo(() => {
    const r = rng(1989);
    const B = 16;
    const cols = Math.ceil(w / B) + 1;
    const rows = Math.ceil(h / B);
    const blocks = [];
    // piksel bulutlar
    for (let k = 0; k < 4; k++) {
      const cx = Math.floor(r() * (cols - 5));
      const cy = 1 + Math.floor(r() * Math.max(2, rows * 0.28));
      const len = 3 + Math.floor(r() * 3);
      for (let i = 0; i < len; i++) blocks.push({ x: (cx + i) * B, y: cy * B, a: 0.2 });
      for (let i = 1; i < len - 1; i++) blocks.push({ x: (cx + i) * B, y: (cy - 1) * B, a: 0.2 });
    }
    // zemin: iki sıra tuğla
    const gy = rows - 2;
    const ground = [];
    for (let c = 0; c < cols; c++) {
      for (let q = 0; q < 2; q++) ground.push({ x: c * B, y: (gy + q) * B, dark: (c + q) % 2 === 0 });
    }
    // çalılık
    const bush = [];
    for (let c = 0; c < cols; c += 6 + Math.floor(r() * 4)) {
      bush.push({ x: c * B, y: (gy - 1) * B, w: 3 * B });
      bush.push({ x: (c + 1) * B, y: (gy - 2) * B, w: B });
    }
    // dot-matrix ızgara
    const step = 5;
    const vx = [];
    for (let x = step; x < w; x += step) vx.push(x);
    const hy = [];
    for (let y = step; y < h; y += step) hy.push(y);
    return { blocks, ground, bush, vx, hy };
  }, [w, h]);
  return (
    <View style={[AF, { backgroundColor: '#9bbc0f' }]} pointerEvents="none">
      {d.blocks.map((b, i) => (
        <View key={`c${i}`} style={{ position: 'absolute', left: b.x, top: b.y, width: 16, height: 16, backgroundColor: `rgba(48,98,48,${b.a})` }} />
      ))}
      {d.bush.map((b, i) => (
        <View key={`b${i}`} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: 16, backgroundColor: 'rgba(48,98,48,0.28)' }} />
      ))}
      {d.ground.map((b, i) => (
        <View
          key={`g${i}`}
          style={{ position: 'absolute', left: b.x, top: b.y, width: 16, height: 16, backgroundColor: b.dark ? 'rgba(15,56,15,0.34)' : 'rgba(48,98,48,0.34)', borderWidth: 1, borderColor: 'rgba(15,56,15,0.22)' }}
        />
      ))}
      {d.vx.map((x) => (
        <Line key={`v${x}`} x={x} y={0} w={1} h={h} c="rgba(15,56,15,0.07)" />
      ))}
      {d.hy.map((y) => (
        <Line key={`h${y}`} x={0} y={y} w={w} h={1} c="rgba(15,56,15,0.07)" />
      ))}
      {/* LCD kenar gölgesi */}
      <View style={[AF, { borderWidth: 6, borderColor: 'rgba(15,56,15,0.16)' }]} />
      <View style={[AF, { borderWidth: 2, borderColor: 'rgba(15,56,15,0.55)' }]} />
    </View>
  );
});

/* StandBy: saf OLED siyah + çok soluk dev kırmızı saat */
const StandbyBg = React.memo(function StandbyBg({ w, h }) {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setT(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  const hh = String(t.getHours()).padStart(2, '0');
  const mm = String(t.getMinutes()).padStart(2, '0');
  const size = Math.min(w * 0.34, h * 0.26);
  return (
    <View style={[AF, { backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }]} pointerEvents="none">
      <Text
        allowFontScaling={false}
        style={{
          color: 'rgba(255,40,30,0.11)',
          fontSize: size,
          lineHeight: size * 1.05,
          fontWeight: Platform.OS === 'ios' ? '200' : '100',
          fontFamily: Platform.select({ ios: 'HelveticaNeue-UltraLight', default: 'sans-serif-thin' }),
          fontVariant: ['tabular-nums'],
          letterSpacing: -2,
        }}
      >
        {hh}:{mm}
      </Text>
      <Line x={w * 0.12} y={h * 0.5 + size * 0.62} w={w * 0.76} h={1} c="rgba(255,40,30,0.10)" />
    </View>
  );
});

/* Mekanik klavye: switch plakası, vida delikleri, RGB alt ışık */
const KeycapBg = React.memo(function KeycapBg({ w, h }) {
  const d = useMemo(() => {
    const P = 60;
    const cols = Math.ceil(w / P) + 1;
    const rows = Math.ceil(h / P) + 1;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: c * P + 4, y: r * P + 4 });
    const n = 30;
    const glow = Array.from({ length: n }, (_, i) => ({ x: (i * w) / n, w: w / n + 1, hue: Math.round((i * 360) / n) }));
    return { cells, glow };
  }, [w, h]);
  const screw = (x, y, k) => (
    <View key={k} style={{ position: 'absolute', left: x - 6, top: y - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: '#1d2027', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: 7, height: 1.5, backgroundColor: 'rgba(0,0,0,0.7)', transform: [{ rotate: '35deg' }] }} />
    </View>
  );
  return (
    <View style={[AF, { backgroundColor: '#0e1014' }]} pointerEvents="none">
      {d.cells.map((c, i) => (
        <View key={i} style={{ position: 'absolute', left: c.x, top: c.y, width: 52, height: 52, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.30)', borderWidth: 1, borderTopColor: 'rgba(0,0,0,0.55)', borderLeftColor: 'rgba(0,0,0,0.55)', borderRightColor: 'rgba(255,255,255,0.05)', borderBottomColor: 'rgba(255,255,255,0.06)' }} />
      ))}
      {[screw(16, 16, 'a'), screw(w - 16, 16, 'b'), screw(16, h - 16, 'c'), screw(w - 16, h - 16, 'd')]}
      {d.glow.map((g, i) => (
        <React.Fragment key={i}>
          <View style={{ position: 'absolute', left: g.x, bottom: 0, width: g.w, height: 70, backgroundColor: `hsla(${g.hue},100%,55%,0.07)` }} />
          <View style={{ position: 'absolute', left: g.x, bottom: 0, width: g.w, height: 5, backgroundColor: `hsla(${g.hue},100%,60%,0.75)` }} />
        </React.Fragment>
      ))}
      <View style={[AF, { borderWidth: 3, borderColor: 'rgba(255,255,255,0.05)' }]} />
    </View>
  );
});

/* Teknik çizim: Prusya mavisi kareli kağıt, artı işaretleri, merkez çizgileri, antet */
const SchematicBg = React.memo(function SchematicBg({ w, h }) {
  const d = useMemo(() => {
    const S = 20;
    const vx = [];
    for (let x = 0; x <= w; x += S) vx.push(x);
    const hy = [];
    for (let y = 0; y <= h; y += S) hy.push(y);
    return { vx, hy };
  }, [w, h]);
  const R = Math.min(w, h) * 0.34;
  const cx = w * 0.5;
  const cy = h * 0.46;
  const wc = 'rgba(255,255,255,0.7)';
  return (
    <View style={[AF, { backgroundColor: '#003153' }]} pointerEvents="none">
      {d.vx.map((x, i) => (
        <Line key={`v${x}`} x={x} y={0} w={1} h={h} c={i % 5 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.055)'} />
      ))}
      {d.hy.map((y, i) => (
        <Line key={`h${y}`} x={0} y={y} w={w} h={1} c={i % 5 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.055)'} />
      ))}
      {/* merkez daire + eksen çizgileri */}
      <View style={{ position: 'absolute', left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: R, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.22)' }} />
      <View style={{ position: 'absolute', left: cx - R * 0.55, top: cy - R * 0.55, width: R * 1.1, height: R * 1.1, borderRadius: R * 0.55, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }} />
      <Line x={cx - R * 1.2} y={cy} w={R * 2.4} h={1} c="rgba(255,255,255,0.20)" />
      <Line x={cx} y={cy - R * 1.2} w={1} h={R * 2.4} c="rgba(255,255,255,0.20)" />
      {/* köşe artıları */}
      <Plus x={16} y={16} s={18} c={wc} />
      <Plus x={w - 16} y={16} s={18} c={wc} />
      <Plus x={16} y={h - 16} s={18} c={wc} />
      <Plus x={w - 16} y={h - 16} s={18} c={wc} />
      {/* ölçü çizgisi (üst) */}
      <Line x={34} y={16} w={w - 68} h={1} c="rgba(255,255,255,0.35)" />
      <Line x={34} y={11} w={1} h={11} c="rgba(255,255,255,0.5)" />
      <Line x={w - 35} y={11} w={1} h={11} c="rgba(255,255,255,0.5)" />
      {/* ölçü çizgisi (sol) */}
      <Line x={16} y={34} w={1} h={h - 68} c="rgba(255,255,255,0.35)" />
      <Line x={11} y={34} w={11} h={1} c="rgba(255,255,255,0.5)" />
      <Line x={11} y={h - 35} w={11} h={1} c="rgba(255,255,255,0.5)" />
      {/* antet */}
      <View style={{ position: 'absolute', right: 26, bottom: 26, width: 150, height: 38, borderWidth: 1, borderColor: wc, backgroundColor: 'rgba(0,49,83,0.55)', paddingHorizontal: 6, justifyContent: 'center' }}>
        <Text style={{ color: wc, fontFamily: MONO, fontSize: 8, letterSpacing: 1 }} numberOfLines={1}>TOUCHBAR · REV 01</Text>
        <Text style={{ color: 'rgba(255,255,255,0.5)', fontFamily: MONO, fontSize: 7, letterSpacing: 1 }} numberOfLines={1}>ÖLÇEK 1:1 · MM</Text>
      </View>
    </View>
  );
});

export function SkinBackground() {
  const { shape } = useTheme();
  const { width, height } = useWindowDimensions();
  switch (shape.skin) {
    case 'gameboy':
      return <GbBg w={width} h={height} />;
    case 'standby':
      return <StandbyBg w={width} h={height} />;
    case 'keycap':
      return <KeycapBg w={width} h={height} />;
    case 'schematic':
      return <SchematicBg w={width} h={height} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/*  YÜZEY DOKULARI (kart, tuş, menü, pencere, yuvarlak buton)           */
/* ------------------------------------------------------------------ */
const LipBar = ({ press, h = 5, c, from = 5 }) => (
  <Animated.View
    pointerEvents="none"
    style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, backgroundColor: c, transform: press ? [{ translateY: pv(press, [from, 0]) }] : [] }}
  />
);

/* ---- Game Boy ---- */
function GbTexture({ kind, press }) {
  if (kind === 'card' || kind === 'sheet') {
    return (
      <View style={AF} pointerEvents="none">
        <View style={[AF, { margin: 4, borderWidth: 1, borderColor: 'rgba(15,56,15,0.35)' }]} />
        <View style={{ position: 'absolute', right: 9, top: 8, width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(139,30,74,0.85)' }} />
      </View>
    );
  }
  if (kind === 'rail') {
    return (
      <View style={AF} pointerEvents="none">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ position: 'absolute', left: -6, right: -6, bottom: 18 + i * 11, height: 4, backgroundColor: 'rgba(15,56,15,0.45)', transform: [{ rotate: '-28deg' }] }} />
        ))}
      </View>
    );
  }
  // tile / accent / danger / button
  const accent = kind === 'accent' || kind === 'button';
  return (
    <View style={AF} pointerEvents="none">
      <Line x={0} y={0} w="100%" h={2} c={accent ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.45)'} />
      <View style={{ position: 'absolute', left: 6, top: 5, width: '42%', height: '22%', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.16)' }} />
      <LipBar press={press} h={5} c="rgba(15,56,15,0.55)" />
    </View>
  );
}

/* ---- StandBy ---- */
function StandbyTexture({ kind }) {
  if (kind === 'card' || kind === 'sheet') {
    // tek ince iç çizgi (üstte), başka süs yok
    return <Line x={22} y={0} w={40} h={1} c="rgba(255,60,45,0.55)" />;
  }
  return null;
}

/* ---- Mekanik klavye ---- */
function KeycapTexture({ kind, press }) {
  if (kind === 'card' || kind === 'sheet') {
    const sc = (style, k) => <View key={k} style={[{ position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }, style]} />;
    return (
      <View style={AF} pointerEvents="none">
        <Line x={0} y={0} w="100%" h={1} c="rgba(255,255,255,0.18)" />
        {[sc({ left: 6, top: 6 }, 'a'), sc({ right: 6, top: 6 }, 'b'), sc({ left: 6, bottom: 6 }, 'c'), sc({ right: 6, bottom: 6 }, 'd')]}
      </View>
    );
  }
  if (kind === 'rail') {
    const hues = Array.from({ length: 24 }, (_, i) => Math.round((i * 360) / 24));
    return (
      <View style={[AF, { flexDirection: 'column' }]} pointerEvents="none">
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, flexDirection: 'column' }}>
          {hues.map((hu) => (
            <View key={hu} style={{ flex: 1, backgroundColor: `hsla(${hu},100%,60%,0.7)` }} />
          ))}
        </View>
      </View>
    );
  }
  // tile / accent / danger / button: keycap
  const round = kind === 'button';
  return (
    <View style={AF} pointerEvents="none">
      {/* eğimli yan duvar (basınca gömülüp kaybolur) */}
      <LipBar press={press} h={7} c="rgba(0,0,0,0.40)" from={7} />
      {/* üst yüz */}
      <View
        style={{
          position: 'absolute', left: 5, right: 5, top: 4, bottom: round ? 8 : 10,
          borderRadius: round ? 99 : 6, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1.5,
          borderTopColor: 'rgba(255,255,255,0.24)', borderLeftColor: 'rgba(255,255,255,0.12)',
          borderRightColor: 'rgba(0,0,0,0.28)', borderBottomColor: 'rgba(0,0,0,0.36)',
        }}
      />
      {/* ortası hafif çukur */}
      <View
        style={{
          position: 'absolute', left: 11, right: 11, top: 9, bottom: round ? 14 : 16,
          borderRadius: round ? 99 : 8, borderWidth: 2,
          borderTopColor: 'rgba(0,0,0,0.30)', borderLeftColor: 'rgba(0,0,0,0.22)',
          borderBottomColor: 'rgba(255,255,255,0.15)', borderRightColor: 'rgba(255,255,255,0.10)',
        }}
      />
      <View style={{ position: 'absolute', left: '16%', top: 7, width: '26%', height: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.13)' }} />
    </View>
  );
}

/* ---- Teknik çizim ---- */
function SchematicTexture({ kind, w = 240, h = 140 }) {
  const dark = kind === 'accent';
  const c = dark ? 'rgba(0,49,83,0.6)' : 'rgba(255,255,255,0.6)';
  if (kind === 'rail') {
    const n = Math.max(8, Math.floor(h / 14));
    return (
      <View style={AF} pointerEvents="none">
        {Array.from({ length: n }, (_, i) => (
          <Line key={i} x={0} y={8 + i * 14} w={i % 5 === 0 ? 12 : 6} h={1} c="rgba(255,255,255,0.4)" />
        ))}
      </View>
    );
  }
  const big = kind === 'card' || kind === 'sheet';
  return (
    <View style={AF} pointerEvents="none">
      <View style={[AF, { margin: big ? 5 : 3, borderWidth: 1, borderStyle: big ? 'dashed' : 'solid', borderColor: dark ? 'rgba(0,49,83,0.35)' : 'rgba(255,255,255,0.22)' }]} />
      <Plus x={5} y={5} s={big ? 9 : 6} c={c} />
      <View style={{ position: 'absolute', right: 0, top: 0 }}>
        <Plus x={-5} y={5} s={big ? 9 : 6} c={c} />
      </View>
      <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
        <Plus x={5} y={-5} s={big ? 9 : 6} c={c} />
      </View>
      <View style={{ position: 'absolute', right: 0, bottom: 0 }}>
        <Plus x={-5} y={-5} s={big ? 9 : 6} c={c} />
      </View>
      {big ? (
        <>
          {/* alt ölçü çizgisi */}
          <Line x={w * 0.25} y={h - 12} w={w * 0.5} h={1} c="rgba(255,255,255,0.28)" />
          <Line x={w * 0.25} y={h - 16} w={1} h={9} c="rgba(255,255,255,0.4)" />
          <Line x={w * 0.75} y={h - 16} w={1} h={9} c="rgba(255,255,255,0.4)" />
        </>
      ) : null}
    </View>
  );
}

export const SkinTexture = React.memo(function SkinTexture({ kind = 'card', w = 240, h = 140, press }) {
  const { shape } = useTheme();
  switch (shape.skin) {
    case 'gameboy':
      return <GbTexture kind={kind} press={press} />;
    case 'standby':
      return <StandbyTexture kind={kind} />;
    case 'keycap':
      return <KeycapTexture kind={kind} press={press} />;
    case 'schematic':
      return <SchematicTexture kind={kind} w={w} h={h} />;
    default:
      return null;
  }
});
