import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { MC_BG_URLS, MC_BG_TIMEOUT } from './minecraftAssets';

/* Minecraft arka planı: yerleşik piksel manzara (her zaman altta) +
   internetten gelen görsel (yüklenirse üstüne soluk biçimde biner) + okunabilirlik için koyu katman */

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
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i++) h = Math.imul(h ^ String(str).charCodeAt(i), 16777619);
  return h >>> 0;
};
const pickOf = (r, list) => list[Math.floor(r() * list.length)];

const GRASS = ['#5d9b34', '#559030', '#68a83c', '#4f8a2c'];
const DIRT = ['#7a5230', '#6f4a2b', '#85593a', '#694427'];
const STONE = ['#7d7d7d', '#737373', '#878787', '#6a6a6a'];
const ORES = ['#4de0e0', '#d63a2f', '#2b2b2b', '#e8c34a'];

/* Piksel manzara: tepeler, çimen/toprak/taş katmanları, madenler, ağaçlar, göl, güneş ve bulutlar */
const Scene = React.memo(function Scene({ w, h }) {
  const blocks = useMemo(() => {
    const B = 24;
    const cols = Math.ceil(w / B) + 1;
    const rows = Math.ceil(h / B) + 1;
    const r = rng(2026);
    const base = Math.floor(rows * 0.55);
    const hm = [];
    let cur = base;
    for (let c = 0; c < cols; c++) {
      const d = r();
      if (d < 0.25) cur -= 1;
      else if (d > 0.75) cur += 1;
      cur = Math.max(base - 3, Math.min(base + 2, cur));
      hm.push(cur);
    }
    const out = [];
    const add = (c, row, color) => out.push({ x: c * B, y: row * B, c: color });
    // bulutlar
    for (let k = 0; k < 5; k++) {
      const cx = Math.floor(r() * cols);
      const cy = 1 + Math.floor(r() * 3);
      const len = 3 + Math.floor(r() * 3);
      for (let i = 0; i < len; i++) add(cx + i, cy, 'rgba(255,255,255,0.9)');
      for (let i = 1; i < len - 1; i++) add(cx + i, cy - 1, 'rgba(255,255,255,0.9)');
    }
    // güneş
    const sc = Math.floor(cols * 0.82);
    for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) add(sc + dx, 1 + dy, '#fff4a8');
    // ağaçlar
    let lastTree = -9;
    for (let c = 2; c < cols - 2; c++) {
      if (c - lastTree < 5 || r() > 0.16 || hm[c] > base + 1) continue;
      lastTree = c;
      const th = 3 + Math.floor(r() * 2);
      const top = hm[c] - th;
      for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 0; dy++) if (!(Math.abs(dx) === 2 && dy === -1 && r() < 0.5)) add(c + dx, top + dy, pickOf(r, ['#2f7a22', '#3a8a2a', '#27681c']));
      for (let dx = -1; dx <= 1; dx++) add(c + dx, top - 1, pickOf(r, ['#2f7a22', '#3a8a2a']));
      add(c, top - 2, '#3a8a2a');
      for (let i = 0; i < th; i++) add(c, hm[c] - 1 - i, i % 2 ? '#5a3d22' : '#6b4a2a');
    }
    // zemin
    const lake = base + 1;
    for (let c = 0; c < cols; c++) {
      const top = hm[c];
      for (let row = lake; row < top; row++) add(c, row, 'rgba(59,111,216,0.92)'); // göl
      const wet = top > lake;
      for (let row = top; row < rows; row++) {
        const d = row - top;
        let color;
        if (d === 0) color = wet ? '#dcd08a' : pickOf(r, GRASS);
        else if (d < 4) color = pickOf(r, DIRT);
        else color = r() < 0.08 ? pickOf(r, ORES) : pickOf(r, STONE);
        add(c, row, color);
      }
      if (!wet && r() < 0.12) add(c, top - 1, r() < 0.5 ? '#d63a2f' : '#f2d13a'); // çiçek
    }
    return { list: out, B };
  }, [w, h]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#78b4ff' }]} pointerEvents="none">
      {blocks.list.map((b, i) => (
        <View key={i} style={{ position: 'absolute', left: b.x, top: b.y, width: blocks.B, height: blocks.B, backgroundColor: b.c, borderWidth: 1, borderColor: 'rgba(0,0,0,0.10)' }} />
      ))}
    </View>
  );
});

/* Adresleri sırayla dener; zaman aşımı / hata olursa sıradakine, hiçbiri olmazsa null */
export function useRemoteImage(urls, timeout) {
  const [uri, setUri] = useState(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const u of urls) {
        try {
          const ok = await Promise.race([
            Image.prefetch(u),
            new Promise((res) => setTimeout(() => res(false), timeout)),
          ]);
          if (!alive) return;
          if (ok) {
            setUri(u);
            return;
          }
        } catch (e) { /* sıradaki adres */ }
      }
    })();
    return () => { alive = false; };
  }, []);
  return [uri, setUri];
}

export function PixelBackground() {
  const { width, height } = useWindowDimensions();
  const [uri, setUri] = useRemoteImage(MC_BG_URLS, MC_BG_TIMEOUT);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#101810' }]} pointerEvents="none">
      {/* Görsel yüklendiyse yalnızca o gösterilir (piksel manzara ile karışmaz); yüklenemezse manzara görünür */}
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" onError={() => setUri(null)} style={StyleSheet.absoluteFill} />
      ) : (
        <Scene w={width} h={height} />
      )}
      {/* okunabilirlik: hafif karartma */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: uri ? 'rgba(8,12,8,0.40)' : 'rgba(12,16,10,0.30)' }]} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Piksel benek dokusu: taş (gri), toprak (kahve), çimen (yeşil),      */
/*  kızıltaş (bordo/kırmızı), ahşap (tahta çizgileri + benek)           */
/* ------------------------------------------------------------------ */
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const PAL = {
  stone: ['#9a9a9a', '#8b8b8b', '#8b8b8b', '#6e6e6e', '#b4b4b4', '#4f4f4f'],
  dirt: ['#3b2514', '#5a3b20', '#5a3b20', '#7c5230', '#7c5230', '#9a6b42', '#1f1208'], // koyu, orta, orta, açık, açık, çok açık, nadir koyu benek
  grass: ['#2f5e17', '#3f7a1f', '#4f9a2a', '#4f9a2a', '#68b83a', '#86d04e'],
  redstone: ['#4a0705', '#7a0f0a', '#a3160e', '#a3160e', '#c9261a', '#e8503a'],
  wood: ['#4a301a', '#6b4a2a', '#8a6238', '#8a6238', '#a47a48'],
};

function makeDots(kind, seed, count) {
  const r = rng(hash(kind + ':' + seed));
  const pal = PAL[kind] || PAL.stone;
  const dots = [];
  if (kind === 'wood') {
    // tahta çizgileri: 4 tahta, aralarında koyu çizgi + açık kenar, tahtalarda kısa birleşme çizgileri
    [25, 50, 75].forEach((y) => {
      dots.push({ x: 0, y, w: '100%', h: 2, c: 'rgba(36,20,8,0.60)' });
      dots.push({ x: 0, y: y + 2.2, w: '100%', h: 1, c: 'rgba(255,215,150,0.14)' });
    });
    for (let b = 0; b < 4; b++) {
      dots.push({ x: 8 + Math.floor(r() * 80), y: b * 25 + 2, w: 2, h: '20%', c: 'rgba(36,20,8,0.45)' });
    }
  }
  if (kind === 'dirt' || kind === 'grass') {
    // üst kenarda çimen şeridi ve toprağa sarkan çimen blokları
    if (kind === 'dirt') {
      for (let x = 0; x < 100; x += 5) {
        const len = r() < 0.4 ? 9 : 5;
        dots.push({ x, y: 0, w: '5%', h: len, c: rgba(pickOf(r, PAL.grass), 0.95) });
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const big = r() < 0.2;
    const rare = kind === 'dirt' && r() < 0.06;
    dots.push({
      x: Math.floor(r() * 94),
      y: Math.floor(r() * 90),
      w: big ? 7 : pickOf(r, [4, 5, 5, 6]),
      h: big ? 4 : pickOf(r, [4, 5, 5]),
      c: rgba(rare ? '#1f1208' : pickOf(r, pal), 0.35 + r() * 0.4),
    });
  }
  return dots;
}

export const PixelTexture = React.memo(function PixelTexture({ kind = 'stone', seed = 'x', w, h, count }) {
  const n = count || (w && h ? Math.round(Math.min(110, Math.max(24, (w * h) / 190))) : 50);
  const dots = useMemo(() => makeDots(kind, seed, n), [kind, seed, n]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {dots.map((d, i) => (
        <View key={i} style={{ position: 'absolute', left: `${d.x}%`, top: `${d.y}%`, width: d.w, height: d.h, backgroundColor: d.c }} />
      ))}
    </View>
  );
});
export const PixelSpeckle = ({ seed }) => <PixelTexture kind="stone" seed={seed} count={26} />;