import React, { useMemo } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRemoteImage } from './PixelBackground';
import { SPIDER_BG_URLS, SPIDER_BG_TIMEOUT } from './spidermanAssets';

/* ------------------------------------------------------------------ */
/*  Örümcek Adam teması: tüm çizimler View ile yapılır (ek paket yok)   */
/* ------------------------------------------------------------------ */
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
const hash = (str) => {
  const s = String(str);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/* İki nokta arasına çizgi (döndürülmüş View) */
function Seg({ x1, y1, x2, y2, t = 1, color, round }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.sqrt(dx * dx + dy * dy);
  if (L < 0.5) return null;
  return (
    <View
      style={{
        position: 'absolute',
        left: (x1 + x2) / 2 - L / 2,
        top: (y1 + y2) / 2 - t / 2,
        width: L,
        height: t,
        backgroundColor: color,
        borderRadius: round ? t / 2 : 0,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
    />
  );
}
const Dot = ({ x, y, d, color }) => (
  <View style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: color }} />
);

/* Köşeden açılan örümcek ağı: ışınlar + halkalar (detail: halkalar sarkar) */
export const WebCorner = React.memo(function WebCorner({ corner = 'tl', size = 120, color = 'rgba(255,255,255,0.3)', rays = 5, rings = 3, t = 1, sag = false }) {
  const segs = useMemo(() => {
    const sx = corner.includes('r') ? -1 : 1;
    const sy = corner.includes('b') ? -1 : 1;
    const ox = sx === 1 ? 0 : size;
    const oy = sy === 1 ? 0 : size;
    const P = (r, th) => [ox + sx * r * Math.cos(th), oy + sy * r * Math.sin(th)];
    const ths = Array.from({ length: rays }, (_, i) => ((Math.PI / 2) * i) / (rays - 1));
    const out = [];
    ths.forEach((th) => {
      const [x, y] = P(size, th);
      out.push([ox, oy, x, y]);
    });
    for (let k = 1; k <= rings; k++) {
      const r = (size * k) / rings;
      for (let i = 0; i < rays - 1; i++) {
        const [x1, y1] = P(r, ths[i]);
        const [x2, y2] = P(r, ths[i + 1]);
        if (sag) {
          const [mx, my] = P(r * 0.88, (ths[i] + ths[i + 1]) / 2);
          out.push([x1, y1, mx, my], [mx, my, x2, y2]);
        } else out.push([x1, y1, x2, y2]);
      }
    }
    return out;
  }, [corner, size, rays, rings, sag]);
  const pos = { [corner.includes('r') ? 'right' : 'left']: 0, [corner.includes('b') ? 'bottom' : 'top']: 0 };
  return (
    <View style={[{ position: 'absolute', width: size, height: size, overflow: 'hidden' }, pos]} pointerEvents="none">
      {segs.map((s, i) => (
        <Seg key={i} x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} t={t} color={color} />
      ))}
    </View>
  );
});

/* Kostüm örgüsü: çapraz çizgilerden oluşan elmas/petek ağı */
const Mesh = React.memo(function Mesh({ w, h, color }) {
  const lines = useMemo(() => {
    const gap = Math.max(13, Math.min(26, Math.sqrt(w * h) / 8));
    const D = Math.sqrt(w * w + h * h) + 6;
    const n = Math.ceil(D / 2 / gap);
    const out = [];
    [1, -1].forEach((sgn) => {
      const th = (sgn * 40 * Math.PI) / 180;
      for (let k = -n; k <= n; k++) {
        out.push({ cx: w / 2 - Math.sin(th) * k * gap, cy: h / 2 + Math.cos(th) * k * gap, th });
      }
    });
    return { out, D };
  }, [w, h]);
  return (
    <>
      {lines.out.map((l, i) => (
        <View
          key={i}
          style={{ position: 'absolute', left: l.cx - lines.D / 2, top: l.cy - 0.5, width: lines.D, height: 1, backgroundColor: color, transform: [{ rotate: `${l.th}rad` }] }}
        />
      ))}
    </>
  );
});

const TEX = {
  card: { mesh: 'rgba(0,0,0,0.30)', web: 'rgba(255,255,255,0.22)' },
  tile: { mesh: 'rgba(0,0,0,0.32)', web: 'rgba(255,255,255,0.24)' },
  accent: { mesh: 'rgba(255,255,255,0.30)', web: 'rgba(0,0,0,0.32)' }, // parlak ağ beyazı/kırmızı
  danger: { mesh: 'rgba(160,0,25,0.50)', web: 'rgba(210,0,35,0.40)' }, // simbiyot
  rail: { mesh: 'rgba(0,0,0,0.30)', web: 'rgba(255,255,255,0.16)' },
};
const CORNERS = ['tl', 'tr', 'bl', 'br'];

/* Kart / tuş / menü yüzeyi dokusu: örgü + bir köşede ağ */
export const SpiderTexture = React.memo(function SpiderTexture({ kind = 'card', seed = 'x', w = 240, h = 140 }) {
  const c = TEX[kind] || TEX.card;
  const corner = CORNERS[hash(seed) % 4];
  const size = Math.max(24, Math.min(64, Math.min(w, h) * 0.6));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Mesh w={w} h={h} color={c.mesh} />
      <WebCorner corner={corner} size={size} color={c.web} rays={5} rings={3} />
    </View>
  );
});

/* ---------------- Arka plan ---------------- */
const SKY = ['#060a1c', '#0a1230', '#0f1a44', '#16215a', '#2a2060', '#3d2766', '#52306b'];

/* Örümcek amblemi (gövde + 8 bacak) */
function Emblem({ cx, cy, s, color }) {
  const legs = [
    [[0.03, -0.07], [0.2, -0.2], [0.42, -0.1]],
    [[0.04, -0.02], [0.24, -0.06], [0.46, 0.04]],
    [[0.04, 0.05], [0.24, 0.08], [0.44, 0.24]],
    [[0.03, 0.11], [0.18, 0.2], [0.3, 0.42]],
  ];
  const t = s * 0.035;
  const els = [];
  [1, -1].forEach((sg) =>
    legs.forEach((leg, i) => {
      const p = leg.map(([x, y]) => [cx + sg * x * s, cy + y * s]);
      els.push(<Seg key={`a${sg}${i}`} x1={p[0][0]} y1={p[0][1]} x2={p[1][0]} y2={p[1][1]} t={t} color={color} round />);
      els.push(<Seg key={`b${sg}${i}`} x1={p[1][0]} y1={p[1][1]} x2={p[2][0]} y2={p[2][1]} t={t} color={color} round />);
    })
  );
  const ell = (key, w, h, y) => (
    <View key={key} style={{ position: 'absolute', left: cx - (w * s) / 2, top: cy + y * s - (h * s) / 2, width: w * s, height: h * s, borderRadius: (w * s) / 2, backgroundColor: color }} />
  );
  return (
    <View style={StyleSheet.absoluteFill} needsOffscreenAlphaCompositing renderToHardwareTextureAndroid pointerEvents="none">
      {els}
      {ell('head', 0.07, 0.07, -0.13)}
      {ell('thx', 0.1, 0.16, -0.02)}
      {ell('abd', 0.15, 0.26, 0.14)}
    </View>
  );
}

/* Çömelmiş Örümcek Adam silüeti (birim: 100x140'lık kutu) */
function Hero({ left, feetY, S }) {
  const u = S / 140;
  const top = feetY - 128 * u;
  const X = (x) => left + x * u;
  const Y = (y) => top + y * u;
  const body = '#02030a';
  const limb = (key, pts, t) => (
    <React.Fragment key={key}>
      {pts.slice(1).map((p, i) => (
        <Seg key={i} x1={X(pts[i][0])} y1={Y(pts[i][1])} x2={X(p[0])} y2={Y(p[1])} t={t * u} color={body} round />
      ))}
      {pts.map((p, i) => (
        <Dot key={`d${i}`} x={X(p[0])} y={Y(p[1])} d={t * u} color={body} />
      ))}
    </React.Fragment>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {limb('torso', [[50, 44], [44, 78]], 22)}
      {limb('armL', [[44, 46], [26, 62], [34, 88]], 8)}
      {limb('armR', [[56, 46], [76, 56], [90, 70]], 8)}
      {limb('legL', [[42, 78], [20, 98], [34, 128]], 11)}
      {limb('legR', [[46, 78], [72, 92], [60, 126]], 11)}
      <Dot x={X(50)} y={Y(20)} d={24 * u} color={body} />
      <Seg x1={X(41)} y1={Y(21)} x2={X(48)} y2={Y(16)} t={3 * u} color="rgba(235,240,255,0.92)" />
      <Seg x1={X(59)} y1={Y(21)} x2={X(52)} y2={Y(16)} t={3 * u} color="rgba(235,240,255,0.92)" />
      <Seg x1={X(90)} y1={Y(70)} x2={X(90) + 70 * u} y2={-10} t={1.2} color="rgba(255,255,255,0.35)" />
    </View>
  );
}

const Scene = React.memo(function Scene({ w, h }) {
  const d = useMemo(() => {
    const r = rng(77);
    const bld = [];
    let x = -10;
    while (x < w) {
      const bw = 30 + Math.floor(r() * 44);
      bld.push({ x, w: bw, h: h * (0.2 + r() * 0.26), front: r() < 0.5 });
      x += bw - 4 + Math.floor(r() * 8);
    }
    const wins = [];
    bld.forEach((b) => {
      const cols = Math.floor((b.w - 8) / 9);
      const rows = Math.floor((b.h - 12) / 12);
      for (let rr = 0; rr < rows; rr++)
        for (let c = 0; c < cols; c++)
          if (r() < (b.front ? 0.22 : 0.12)) wins.push({ x: b.x + 6 + c * 9, y: h - b.h + 8 + rr * 12, a: b.front ? 0.78 : 0.45 });
    });
    return { bld, wins };
  }, [w, h]);
  const band = h / SKY.length;
  const web = Math.min(w, h) * 0.95;
  const S = h * 0.3;
  const roofY = h * 0.52;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: SKY[0] }]} pointerEvents="none">
      {SKY.map((c, i) => (
        <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: i * band, height: band + 1, backgroundColor: c }} />
      ))}
      <View style={{ position: 'absolute', left: w * 0.22, top: h * 0.1, width: h * 0.12, height: h * 0.12, borderRadius: h * 0.06, backgroundColor: 'rgba(255,244,215,0.85)' }} />
      <WebCorner corner="tl" size={web} color="rgba(255,255,255,0.16)" rays={7} rings={7} sag />
      <WebCorner corner="tr" size={web * 0.8} color="rgba(255,255,255,0.14)" rays={7} rings={6} sag />
      <Emblem cx={w * 0.64} cy={h * 0.4} s={h * 0.62} color="#e11f2f" />
      {d.bld.filter((b) => !b.front).map((b, i) => (
        <View key={`b${i}`} style={{ position: 'absolute', left: b.x, top: h - b.h, width: b.w, height: b.h, backgroundColor: '#0e1636' }} />
      ))}
      {d.bld.filter((b) => b.front).map((b, i) => (
        <View key={`f${i}`} style={{ position: 'absolute', left: b.x, top: h - b.h * 0.9, width: b.w, height: b.h, backgroundColor: '#050816' }} />
      ))}
      {d.wins.map((q, i) => (
        <View key={`w${i}`} style={{ position: 'absolute', left: q.x, top: q.y, width: 4, height: 5, backgroundColor: `rgba(255,214,120,${q.a})` }} />
      ))}
      <View style={{ position: 'absolute', left: w * 0.03, top: roofY, width: 120, height: h - roofY, backgroundColor: '#050816' }} />
      <Hero left={w * 0.05} feetY={roofY} S={S} />
    </View>
  );
});

export function SpiderBackground() {
  const { width, height } = useWindowDimensions();
  const [uri, setUri] = useRemoteImage(SPIDER_BG_URLS, SPIDER_BG_TIMEOUT);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#060a1c' }]} pointerEvents="none">
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" onError={() => setUri(null)} style={StyleSheet.absoluteFill} />
      ) : (
        <Scene w={width} h={height} />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: uri ? 'rgba(4,6,16,0.40)' : 'rgba(4,6,16,0.22)' }]} />
    </View>
  );
}

/* Ekranın dört köşesinde (her şeyin üstünde) ince örümcek ağları */
export function SpiderOverlay() {
  const { width, height } = useWindowDimensions();
  const sz = Math.min(width, height) * 0.3;
  const col = 'rgba(255,255,255,0.22)';
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 5 }]} pointerEvents="none">
      <WebCorner corner="tl" size={sz} color={col} rays={6} rings={5} sag />
      <WebCorner corner="tr" size={sz} color={col} rays={6} rings={5} sag />
      <WebCorner corner="bl" size={sz * 0.8} color={col} rays={6} rings={4} sag />
      <WebCorner corner="br" size={sz * 0.8} color={col} rays={6} rings={4} sag />
    </View>
  );
}
