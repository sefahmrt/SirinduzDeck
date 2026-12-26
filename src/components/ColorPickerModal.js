import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { useTheme, isHex } from '../themes/theme';
import { useResponsive } from '../utils/responsive';

const SAVED_KEY = 'sirinduzdeck:custom_colors_v1';
const THUMB = 26;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function hslToHex(h, s, l) {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}

export function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})/i.exec(hex || '');
  if (!m) return { h: 210, s: 100, l: 52 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

const HslSlider = React.memo(function HslSlider({ label, value, max, stops, onChange, border, textColor }) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const maxRef = useRef(max);
  maxRef.current = max;
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  const startX = useRef(0);

  const emit = (x) => {
    const w = widthRef.current;
    if (!w) return;
    cbRef.current(Math.round(clamp(x / w, 0, 1) * maxRef.current));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        emit(startX.current);
      },
      onPanResponderMove: (_, g) => emit(startX.current + g.dx),
    })
  ).current;

  const left = width > 0 ? clamp(value / max, 0, 1) * (width - THUMB) : 0;

  return (
    <View style={styles.sliderBlock}>
      <View style={styles.sliderHead}>
        <Text style={[styles.sliderLabel, { color: textColor }]}>{label}</Text>
        <Text style={[styles.sliderValue, { color: textColor }]}>{value}</Text>
      </View>
      <View
        style={styles.sliderTouch}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          widthRef.current = w;
          setWidth(w);
        }}
        {...pan.panHandlers}
      >
        <View style={[styles.sliderTrack, { borderColor: border }]} pointerEvents="none">
          {stops.map((c, i) => (
            <View key={i} style={{ flex: 1, backgroundColor: c }} />
          ))}
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left, borderColor: '#ffffff', backgroundColor: stops[Math.round((stops.length - 1) * clamp(value / max, 0, 1))] }]} />
      </View>
    </View>
  );
});

const hueStops = Array.from({ length: 37 }, (_, i) => hslToHex(i * 10, 100, 50));

const ColorPickerModal = React.memo(function ColorPickerModal({ visible, initial, onApply, onClose }) {
  const { C, ACCENT, classicUi } = useTheme();
  const r = useResponsive();
  const [hsl, setHsl] = useState(() => hexToHsl(initial));
  const [hexText, setHexText] = useState(initial || '');
  const [saved, setSaved] = useState([]);

  useEffect(() => {
    if (!visible) return undefined;
    const start = isHex(initial) ? initial : '#0a84ff';
    setHsl(hexToHsl(start));
    setHexText(start);
    let alive = true;
    AsyncStorage.getItem(SAVED_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const list = JSON.parse(raw);
        if (Array.isArray(list)) setSaved(list.filter(isHex).slice(0, 8));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible, initial]);

  const hex = useMemo(() => hslToHex(hsl.h, hsl.s, hsl.l), [hsl]);

  const setChannel = useCallback((key, v) => {
    setHsl((p) => {
      const next = { ...p, [key]: v };
      setHexText(hslToHex(next.h, next.s, next.l));
      return next;
    });
  }, []);

  const onH = useCallback((v) => setChannel('h', v), [setChannel]);
  const onS = useCallback((v) => setChannel('s', v), [setChannel]);
  const onL = useCallback((v) => setChannel('l', clamp(v, 8, 92)), [setChannel]);

  const sStops = useMemo(() => [hslToHex(hsl.h, 0, hsl.l), hslToHex(hsl.h, 50, hsl.l), hslToHex(hsl.h, 100, hsl.l)], [hsl.h, hsl.l]);
  const lStops = useMemo(() => [hslToHex(hsl.h, hsl.s, 8), hslToHex(hsl.h, hsl.s, 30), hslToHex(hsl.h, hsl.s, 50), hslToHex(hsl.h, hsl.s, 70), hslToHex(hsl.h, hsl.s, 92)], [hsl.h, hsl.s]);

  const onHexInput = useCallback((v) => {
    setHexText(v);
    const full = v.startsWith('#') ? v : `#${v}`;
    if (isHex(full)) setHsl(hexToHsl(full));
  }, []);

  const pickSaved = useCallback((c) => {
    setHsl(hexToHsl(c));
    setHexText(c);
  }, []);

  const apply = useCallback(() => {
    const next = [hex, ...saved.filter((c) => c !== hex)].slice(0, 8);
    setSaved(next);
    AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next)).catch(() => {});
    onApply(hex);
  }, [hex, saved, onApply]);

  if (!visible) return null;

  const border = classicUi ? C.hairline : C.line;
  const radius = classicUi ? 20 : 18;
  const padH = Math.max(14, r.insets.left + 12, r.insets.right + 12);
  const padV = Math.max(14, r.insets.top + 8, r.insets.bottom + 8);
  const wide = r.isLandscape && r.width >= 620;
  const maxW = wide ? Math.min(r.width - padH * 2, 680) : Math.min(r.width - padH * 2, 420);

  const preview = (
    <View style={wide ? { flex: 1, marginRight: 16 } : null}>
      <View style={[styles.preview, { backgroundColor: hex, borderColor: border, height: wide ? 120 : 72 }]}>
        <Text style={[styles.previewText, { color: hsl.l > 58 ? '#101014' : '#ffffff' }]}>{hex.toUpperCase()}</Text>
      </View>
      <TextInput
        style={[styles.input, { color: C.title, borderColor: border, backgroundColor: C.key }]}
        value={hexText}
        onChangeText={onHexInput}
        placeholder="#rrggbb"
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={7}
      />
      {saved.length > 0 ? (
        <View style={styles.savedRow}>
          {saved.map((c) => (
            <Pressable key={c} onPress={() => pickSaved(c)} style={[styles.savedDot, { backgroundColor: c, borderColor: c === hex ? C.title : border }]} />
          ))}
        </View>
      ) : null}
    </View>
  );

  const sliders = (
    <View style={wide ? { flex: 1.2 } : null}>
      <HslSlider label="Ton" value={hsl.h} max={360} stops={hueStops} onChange={onH} border={border} textColor={C.sub} />
      <HslSlider label="Doygunluk" value={hsl.s} max={100} stops={sStops} onChange={onS} border={border} textColor={C.sub} />
      <HslSlider label="Parlaklık" value={hsl.l} max={100} stops={lStops} onChange={onL} border={border} textColor={C.sub} />
    </View>
  );

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View style={[styles.dim, { paddingHorizontal: padH, paddingVertical: padV }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.card, { maxWidth: maxW, maxHeight: r.height - padV * 2, borderRadius: radius, borderColor: border, backgroundColor: C.card }]}>
          <View style={[styles.header, { borderBottomColor: border }]}>
            <Text style={[styles.title, { color: C.title, fontSize: r.fs(16, 15, 19) }]}>Özel Renk</Text>
            <Pressable onPress={onClose} hitSlop={8} style={[styles.closeBtn, { backgroundColor: C.subtle, borderColor: border }]}>
              <Ionicons name="close" size={18} color={C.sub} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={wide ? { flexDirection: 'row' } : null}>
              {preview}
              {sliders}
            </View>
          </ScrollView>
          <View style={[styles.actions, { borderTopColor: border }]}>
            <Pressable onPress={onClose} style={[styles.btn, { borderColor: border, backgroundColor: C.subtle }]}>
              <Text style={[styles.btnText, { color: C.text }]}>Vazgeç</Text>
            </Pressable>
            <Pressable onPress={apply} style={[styles.btn, { borderColor: ACCENT, backgroundColor: ACCENT, marginLeft: 8 }]}>
              <Text style={[styles.btnText, { color: C.accentFg || C.onAccent }]}>Uygula</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.56)', justifyContent: 'center', alignItems: 'center' },
  card: { width: '100%', borderWidth: 1, overflow: 'hidden' },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1 },
  title: { fontWeight: '700' },
  closeBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16 },
  preview: { borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  previewText: { fontSize: 15, fontWeight: '700', letterSpacing: 1, fontVariant: ['tabular-nums'] },
  input: { height: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 0, marginBottom: 10 },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  savedDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, marginRight: 8, marginBottom: 8 },
  sliderBlock: { marginBottom: 12 },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  sliderLabel: { fontSize: 12, fontWeight: '700' },
  sliderValue: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sliderTouch: { height: 36, justifyContent: 'center' },
  sliderTrack: { height: 16, borderRadius: 8, borderWidth: 1, overflow: 'hidden', flexDirection: 'row' },
  thumb: { position: 'absolute', top: 5, width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1 },
  btn: { minWidth: 92, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontSize: 13.5, fontWeight: '700' },
});

export default ColorPickerModal;
