import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme } from '../themes/theme';
import {
  clamp,
  isStaleOrientationLayout,
  shouldUpdateLayoutSize,
  useResponsive,
} from '../utils/responsive';
import { parseServerPairingQr } from '../utils/serverUrl';

const RETRY_MS = 1500;

const QrScannerModal = React.memo(function QrScannerModal({ visible, onClose, onScanned }) {
  const { C, ACCENT } = useTheme();
  const r = useResponsive();
  const glassOn = Boolean(C.isLiquidGlass);
  const [permission, requestPermission] = useCameraPermissions();
  const [warning, setWarning] = useState('');
  const [viewport, setViewport] = useState(null);
  const lockRef = useRef(false);
  const timerRef = useRef(null);

  const blurTint = Platform.OS === 'ios' ? 'systemChromeMaterialDark' : 'dark';

  useEffect(() => {
    if (visible) {
      lockRef.current = false;
      setWarning('');
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [visible]);

  const handleRootLayout = useCallback(
    (e) => {
      const { width: lw, height: lh } = e.nativeEvent.layout;
      if (isStaleOrientationLayout(lw, lh, r.isLandscape)) return;
      const next = { w: Math.round(lw), h: Math.round(lh) };
      setViewport((prev) => (shouldUpdateLayoutSize(prev, next) ? next : prev));
    },
    [r.isLandscape]
  );

  const handleScan = useCallback(
    (event) => {
      if (lockRef.current) return;
      lockRef.current = true;
      const result = parseServerPairingQr(event && event.data);
      if (result.ok) {
        if (onScanned) onScanned({ url: result.url, token: result.token });
        return;
      }
      setWarning(result.error);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        lockRef.current = false;
        setWarning('');
      }, RETRY_MS);
    },
    [onScanned]
  );

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  const granted = Boolean(permission && permission.granted);
  const loading = !permission;
  const canAsk = Boolean(permission && !permission.granted && permission.canAskAgain);
  const cornerColor = warning ? '#FF453A' : ACCENT;

  const insets = r.edgeInsets;
  const hasFreshViewport =
    Boolean(viewport) && !isStaleOrientationLayout(viewport.w, viewport.h, r.isLandscape);
  const viewW = hasFreshViewport ? viewport.w : r.width;
  const viewH = hasFreshViewport ? viewport.h : r.height;
  const safeTop = Math.max(insets.top, 12);
  const safeBottom = Math.max(insets.bottom, 12);
  const safeLeft = insets.left + 16;
  const safeRight = insets.right + 16;
  const availW = Math.max(160, viewW - safeLeft - safeRight);
  const availH = Math.max(160, viewH - safeTop - safeBottom);
  const sideBySide = r.isLandscape && availW >= 460;
  const frameSize = sideBySide
    ? Math.round(clamp(Math.min(availH - 28, availW * 0.44), 156, 240))
    : Math.round(clamp(Math.min(availW - 36, availH - 140), 172, 240));
  const cornerSize = Math.round(clamp(frameSize * 0.14, 24, 34));
  const cardMaxW = r.isLandscape ? Math.min(availW, 440) : Math.min(availW, 380);

  const closeBtn = (
    <Pressable
      onPress={onClose}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Kapat"
      style={({ pressed }) => [
        styles.closeBtn,
        {
          top: safeTop + 4,
          right: safeRight,
          opacity: pressed ? 0.7 : 1,
          backgroundColor: glassOn ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.12)',
        },
        glassOn && getLiquidGlassBorder(true),
      ]}
    >
      {glassOn ? <GlassCardSheen radius={22} isDark /> : null}
      <Ionicons name="close" size={22} color="#ffffff" />
    </Pressable>
  );

  const stateCard = (icon, title, text, action) => (
    <View
      style={[
        styles.centerWrap,
        {
          paddingTop: safeTop + (r.isShortLandscape ? 32 : 52),
          paddingBottom: safeBottom + 16,
          paddingLeft: Math.max(safeLeft, 24),
          paddingRight: Math.max(safeRight, 24),
        },
      ]}
    >
      <View
        style={[
          styles.stateCard,
          {
            maxWidth: cardMaxW,
            paddingVertical: r.isShortLandscape ? 18 : 26,
            backgroundColor: glassOn ? 'rgba(14,18,28,0.72)' : C.card,
            borderColor: glassOn ? undefined : C.hairline,
            borderRadius: glassOn ? 24 : 16,
          },
          glassOn && getLiquidGlassBorder(true),
        ]}
      >
        {glassOn ? (
          <>
            <BlurView intensity={70} tint={blurTint} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <GlassCardSheen radius={24} isDark />
          </>
        ) : null}
        <Ionicons name={icon} size={r.isShortLandscape ? 28 : 34} color={ACCENT} />
        <Text style={[styles.stateTitle, { color: glassOn ? '#f8fafc' : C.title, fontSize: r.fs(18, 16, 20) }]}>
          {title}
        </Text>
        {text ? (
          <Text style={[styles.stateText, { color: glassOn ? 'rgba(203,213,225,0.85)' : C.sub, fontSize: r.fs(14, 13, 15.5) }]}>
            {text}
          </Text>
        ) : null}
        {action}
      </View>
    </View>
  );

  const actionBtn = (label, onPress) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionBtn,
        { backgroundColor: ACCENT, opacity: pressed ? 0.85 : 1 },
        glassOn && getLiquidGlassBorder(true, ACCENT),
      ]}
    >
      <Text style={[styles.actionText, { color: glassOn ? '#ffffff' : C.onAccent }]}>{label}</Text>
    </Pressable>
  );

  let body;
  if (loading) {
    body = stateCard('camera-outline', 'Kamera hazırlanıyor', '', <ActivityIndicator color={ACCENT} style={{ marginTop: 14 }} />);
  } else if (granted) {
    body = (
      <>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={handleScan}
        />
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.overlay,
            {
              flexDirection: sideBySide ? 'row' : 'column',
              paddingTop: safeTop + 12,
              paddingBottom: safeBottom + 12,
              paddingLeft: safeLeft + 8,
              paddingRight: safeRight + 8,
            },
          ]}
        >
          <View style={{ width: frameSize, height: frameSize }}>
            <View style={[styles.corner, styles.cTL, { width: cornerSize, height: cornerSize, borderColor: cornerColor }]} />
            <View style={[styles.corner, styles.cTR, { width: cornerSize, height: cornerSize, borderColor: cornerColor }]} />
            <View style={[styles.corner, styles.cBL, { width: cornerSize, height: cornerSize, borderColor: cornerColor }]} />
            <View style={[styles.corner, styles.cBR, { width: cornerSize, height: cornerSize, borderColor: cornerColor }]} />
          </View>
          <View
            style={[
              styles.metaWrap,
              sideBySide
                ? {
                    marginLeft: 24,
                    marginTop: 0,
                    alignItems: 'flex-start',
                    maxWidth: Math.max(180, availW - frameSize - 48),
                  }
                : {
                    marginTop: r.isShortLandscape ? 14 : 24,
                    alignItems: 'center',
                    maxWidth: availW,
                  },
            ]}
          >
            <View style={styles.hintPill}>
              <Text style={[styles.hintText, { fontSize: r.fs(14, 12.5, 15.5) }]}>
                Studio'daki Sunucu QR kodunu okutun
              </Text>
            </View>
            {warning ? (
              <View style={[styles.warnPill, glassOn && getLiquidGlassBorder(true)]}>
                <Ionicons name="alert-circle" size={16} color="#FF453A" style={{ marginRight: 6 }} />
                <Text style={styles.warnText}>{warning}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </>
    );
  } else if (canAsk) {
    body = stateCard(
      'camera-outline',
      'Kamera izni gerekli',
      'Sunucu QR kodunu okutabilmek için kameraya erişim izni verin.',
      actionBtn('İzin Ver', requestPermission)
    );
  } else {
    body = stateCard(
      'videocam-off-outline',
      'Kamera izni reddedildi',
      'Ayarlar > SirinduzDeck bölümünden kamera iznini açın, ardından tekrar deneyin.',
      actionBtn('Ayarları Aç', openSettings)
    );
  }

  return (
    <Modal
      visible={Boolean(visible)}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
    >
      <View style={styles.root} onLayout={handleRootLayout}>
        {body}
        {closeBtn}
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#05070b' },
  closeBtn: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  overlay: { alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', borderWidth: 4 },
  cTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 14 },
  cTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 14 },
  cBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 14 },
  cBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 14 },
  metaWrap: { flexShrink: 1 },
  hintPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  hintText: { color: '#ffffff', fontWeight: '600' },
  warnPill: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.78)',
    overflow: 'hidden',
  },
  warnText: { color: '#ffffff', fontSize: 13, fontWeight: '600', flexShrink: 1 },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stateCard: {
    width: '100%',
    borderWidth: 1,
    alignItems: 'center',
    paddingHorizontal: 22,
    overflow: 'hidden',
  },
  stateTitle: { fontWeight: '700', letterSpacing: -0.2, marginTop: 12, textAlign: 'center' },
  stateText: { lineHeight: 20, marginTop: 8, textAlign: 'center' },
  actionBtn: {
    minHeight: 44,
    minWidth: 140,
    marginTop: 18,
    paddingHorizontal: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  actionText: { fontSize: 14.5, fontWeight: '700' },
});

export default QrScannerModal;
