import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { useTheme } from '../themes/theme';
import { getClipboard, getClipboardFileUrl, setClipboard } from '../utils/api';
import {
  useResponsive,
  shouldUpdateLayoutSize,
  isStaleOrientationLayout,
} from '../utils/responsive';

function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIconName(ext) {
  const e = String(ext || '').toLowerCase();
  if (['.pdf', '.doc', '.docx', '.txt', '.xls', '.xlsx', '.ppt', '.pptx', '.csv'].includes(e)) {
    return 'document-text-outline';
  }
  if (['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(e)) {
    return 'videocam-outline';
  }
  if (['.jpg', '.jpeg', '.png', '.webp', '.heic', '.gif'].includes(e)) {
    return 'image-outline';
  }
  if (['.zip', '.rar', '.7z', '.tar', '.gz'].includes(e)) {
    return 'archive-outline';
  }
  return 'document-outline';
}

function sanitizeFileName(name, fallbackId) {
  const cleaned = String(name || '')
    .replace(/[\\/:*?"<>|\x00-\x1F]/g, '_')
    .trim();
  return cleaned || `dosya_${fallbackId || Date.now()}`;
}

function PrimaryActionButton({
  onPress,
  disabled,
  glassOn,
  isDark,
  accent,
  accentText,
  outerStyle,
  style,
  children,
}) {
  if (!glassOn) {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={[styles.primaryBtn, outerStyle, style, { backgroundColor: accent, opacity: disabled ? 0.5 : 1 }]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        outerStyle,
        {
          borderRadius: 999,
          opacity: disabled ? 0.5 : 1,
          shadowColor: accent,
          shadowOpacity: isDark ? 0.62 : 0.36,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        },
      ]}
    >
      <View
        style={[
          styles.primaryBtn,
          styles.primaryBtnGlass,
          style,
          {
            backgroundColor: accent,
            borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
            borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
            borderRightColor: accent,
            borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : accent,
          },
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0.46)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
          locations={[0, 0.48, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0)']}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.primaryTopGlint}
        />
        {children}
      </View>
    </Pressable>
  );
}

export default function ClipboardModal({ visible, onClose, theme }) {
  const r = useResponsive();
  const [viewportSize, setViewportSize] = useState(null);
  const ctxTheme = useTheme();
  const [pcType, setPcType] = useState('text');
  const [pcText, setPcText] = useState('');
  const [pcImageBase64, setPcImageBase64] = useState(null);
  const [pcMime, setPcMime] = useState('image/jpeg');
  const [pcFiles, setPcFiles] = useState([]);
  const [skippedFolders, setSkippedFolders] = useState(0);
  const [fileBusyMap, setFileBusyMap] = useState({});
  const [inputText, setInputText] = useState('');
  const [loadingPc, setLoadingPc] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingGallery, setSavingGallery] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const ctxC = (ctxTheme && ctxTheme.C) || {};
  const c = theme || {};
  const glassOn = Boolean(ctxC.isLiquidGlass);
  const isDark = !(ctxTheme && ctxTheme.isLight);
  const bg = ctxC.card || c.card || c.surface || '#151922';
  const surface = ctxC.bg || c.cardAlt || c.surface2 || c.bg || '#090b0f';
  const inputBg = ctxC.key || bg;
  const subtleBg = ctxC.subtle || 'rgba(255,255,255,0.055)';
  const rawBorder = ctxC.hairline || c.border || 'rgba(255,255,255,0.08)';
  const border = glassOn ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)') : rawBorder;
  const text = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : (ctxC.title || ctxC.text || c.text || '#f5f7fb');
  const bodyText = glassOn ? (isDark ? '#e2e8f0' : '#1e293b') : (ctxC.text || c.text || '#e4e8f0');
  const muted = glassOn
    ? (isDark ? 'rgba(203,213,225,0.72)' : 'rgba(71,85,105,0.74)')
    : (ctxC.sub || c.muted || c.sub || '#9ba3b4');
  const accent = (ctxTheme && ctxTheme.ACCENT) || c.accent || '#3b82f6';
  const accentText = glassOn ? '#ffffff' : (ctxC.onAccent || c.accentText || '#ffffff');
  const okColor = ctxC.green || c.ok || c.green || '#30d158';
  const errColor = (ctxTheme && ctxTheme.RED) || c.danger || c.red || '#ff453a';
  const radius = glassOn ? 24 : 20;
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';

  const showFeedback = useCallback((msg, type = 'ok') => {
    setFeedback({ msg, type });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 2600);
    return () => clearTimeout(t);
  }, [feedback]);

  const fetchPcClipboard = useCallback(async () => {
    setLoadingPc(true);
    const res = await getClipboard();
    setLoadingPc(false);
    if (res.ok) {
      if (res.type === 'files') {
        setPcType('files');
        setPcFiles(Array.isArray(res.files) ? res.files : []);
        setSkippedFolders(Number(res.skippedFolders) || 0);
        setPcImageBase64(null);
        setPcText('');
      } else if (res.type === 'image' && res.imageBase64) {
        setPcType('image');
        setPcImageBase64(res.imageBase64);
        setPcMime(res.mime || 'image/jpeg');
        setPcText('');
        setPcFiles([]);
        setSkippedFolders(0);
      } else {
        setPcType('text');
        setPcText(res.text || '');
        setPcImageBase64(null);
        setPcFiles([]);
        setSkippedFolders(0);
      }
    } else {
      showFeedback(res.error || 'PC panosu okunamadı', 'err');
    }
  }, [showFeedback]);

  useEffect(() => {
    if (visible) {
      setFeedback(null);
      fetchPcClipboard();
    }
  }, [visible, fetchPcClipboard]);

  const handleSendPhoneClipboard = useCallback(async () => {
    setSending(true);
    try {
      const hasImage = await Clipboard.hasImageAsync();
      if (hasImage) {
        const img = await Clipboard.getImageAsync({ format: 'jpeg' });
        if (img && img.data) {
          const cleanB64 = img.data.replace(/^data:image\/[^;]+;base64,/i, '');
          const res = await setClipboard({ imageBase64: cleanB64 });
          if (res.ok) {
            setPcType('image');
            setPcImageBase64(cleanB64);
            setPcMime('image/jpeg');
            setPcText('');
            showFeedback('Resim PC panosuna gönderildi', 'ok');
          } else {
            showFeedback(res.error || 'PC panosuna gönderilemedi', 'err');
          }
          return;
        }
      }
      const phoneText = await Clipboard.getStringAsync();
      if (!phoneText) {
        showFeedback('Telefon panosu boş', 'err');
        return;
      }
      const res = await setClipboard({ text: phoneText });
      if (res.ok) {
        setPcType('text');
        setPcText(phoneText);
        setPcImageBase64(null);
        showFeedback('PC panosuna gönderildi', 'ok');
      } else {
        showFeedback(res.error || 'PC panosuna gönderilemedi', 'err');
      }
    } catch (e) {
      showFeedback('Telefon panosu okunamadı', 'err');
    } finally {
      setSending(false);
    }
  }, [showFeedback]);

  const handleSendCustomText = useCallback(async () => {
    if (!inputText.trim()) {
      showFeedback('Gönderilecek metin girin', 'err');
      return;
    }
    setSending(true);
    try {
      const res = await setClipboard({ text: inputText });
      if (res.ok) {
        setPcType('text');
        setPcText(inputText);
        setPcImageBase64(null);
        setInputText('');
        showFeedback('PC panosuna gönderildi', 'ok');
      } else {
        showFeedback(res.error || 'PC panosuna gönderilemedi', 'err');
      }
    } finally {
      setSending(false);
    }
  }, [inputText, showFeedback]);

  const hasPcContent = pcType === 'image' ? Boolean(pcImageBase64) : Boolean(pcText);

  const handleCopyToPhone = useCallback(async () => {
    if (pcType === 'image' && pcImageBase64) {
      try {
        const cleanB64 = pcImageBase64.replace(/^data:image\/[^;]+;base64,/i, '');
        await Clipboard.setImageAsync(cleanB64);
        showFeedback('Resim telefona kopyalandı', 'ok');
      } catch (e) {
        showFeedback('Resim telefona kopyalanamadı', 'err');
      }
      return;
    }
    if (!pcText) {
      showFeedback('Kopyalanacak PC içeriği yok', 'err');
      return;
    }
    try {
      await Clipboard.setStringAsync(pcText);
      showFeedback('Telefona kopyalandı', 'ok');
    } catch (e) {
      showFeedback('Telefona kopyalanamadı', 'err');
    }
  }, [pcType, pcImageBase64, pcText, showFeedback]);

  const handleSaveToGallery = useCallback(async () => {
    if (pcType !== 'image' || !pcImageBase64 || savingGallery) return;
    setSavingGallery(true);
    let tempFile = null;
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        showFeedback('Galeri izni gerekli', 'err');
        return;
      }
      const cleanB64 = pcImageBase64.replace(/^data:image\/[^;]+;base64,/i, '');
      tempFile = new File(Paths.cache, `pc_clipboard_${Date.now()}.jpg`);
      tempFile.write(cleanB64, { encoding: 'base64' });
      await MediaLibrary.saveToLibraryAsync(tempFile.uri);
      showFeedback('Görsel galeriye kaydedildi', 'ok');
    } catch (e) {
      showFeedback('Görsel galeriye kaydedilemedi', 'err');
    } finally {
      if (tempFile && tempFile.exists) {
        try {
          tempFile.delete();
        } catch {}
      }
      setSavingGallery(false);
    }
  }, [pcType, pcImageBase64, savingGallery, showFeedback]);

  const setFileBusy = useCallback((id, mode) => {
    setFileBusyMap((prev) => ({ ...prev, [id]: mode }));
  }, []);

  const downloadClipboardFile = useCallback(async (file) => {
    const safeName = sanitizeFileName(file.name, file.id);
    const targetFile = new File(Paths.cache, safeName);
    const url = getClipboardFileUrl(file.id);
    return await File.downloadFileAsync(url, targetFile, { idempotent: true });
  }, []);

  const handleShareFile = useCallback(async (file) => {
    if (!file || !file.id || fileBusyMap[file.id]) return;
    setFileBusy(file.id, 'share');
    let downloaded = null;
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        showFeedback('Paylaşım bu cihazda desteklenmiyor', 'err');
        return;
      }
      downloaded = await downloadClipboardFile(file);
      await Sharing.shareAsync(downloaded.uri);
      showFeedback('Paylaşım açıldı', 'ok');
    } catch (e) {
      showFeedback('Dosya indirilemedi veya paylaşılamadı', 'err');
    } finally {
      if (downloaded && downloaded.exists) {
        try {
          downloaded.delete();
        } catch {}
      }
      setFileBusy(file.id, null);
    }
  }, [fileBusyMap, setFileBusy, downloadClipboardFile, showFeedback]);

  const handleSaveFileToGallery = useCallback(async (file) => {
    if (!file || !file.id || fileBusyMap[file.id]) return;
    setFileBusy(file.id, 'gallery');
    let downloaded = null;
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        showFeedback('Galeri izni gerekli', 'err');
        return;
      }
      downloaded = await downloadClipboardFile(file);
      await MediaLibrary.saveToLibraryAsync(downloaded.uri);
      showFeedback('Galeriye kaydedildi', 'ok');
    } catch (e) {
      showFeedback('Galeriye kaydedilemedi', 'err');
    } finally {
      if (downloaded && downloaded.exists) {
        try {
          downloaded.delete();
        } catch {}
      }
      setFileBusy(file.id, null);
    }
  }, [fileBusyMap, setFileBusy, downloadClipboardFile, showFeedback]);

  const handleViewportLayout = useCallback(
    (e) => {
      const { width, height } = e.nativeEvent.layout;
      const nextW = Math.round(width);
      const nextH = Math.round(height);
      if (isStaleOrientationLayout(nextW, nextH, r.isLandscape)) return;
      setViewportSize((prev) =>
        shouldUpdateLayoutSize(prev, { w: nextW, h: nextH }, 1)
          ? { w: nextW, h: nextH }
          : prev
      );
    },
    [r.isLandscape]
  );

  const hasValidViewport =
    viewportSize && !isStaleOrientationLayout(viewportSize.w, viewportSize.h, r.isLandscape);
  const effW = hasValidViewport ? viewportSize.w : r.width;
  const effH = hasValidViewport ? viewportSize.h : r.height;
  const padLeft = Math.max(12, r.edgeInsets.left + 10);
  const padRight = Math.max(12, r.edgeInsets.right + 10);
  const padTop = Math.max(12, r.edgeInsets.top + 8);
  const padBottom = Math.max(12, r.edgeInsets.bottom + 8);
  const availW = Math.max(260, effW - padLeft - padRight);
  const availH = Math.max(220, effH - padTop - padBottom);
  const useTwoCol = r.isLandscape && availW >= 500;
  const modalMaxWidth = r.isLandscape ? Math.min(availW, 680) : Math.min(availW, 440);
  const modalMaxHeight = Math.min(availH, Math.round(effH * (r.isLandscape ? 0.92 : 0.88)));
  const previewHeight = r.isShortLandscape ? 88 : r.isLandscape ? 112 : 150;
  const pcBoxMaxHeight = r.isShortLandscape ? 130 : r.isLandscape ? 156 : 185;
  const fileListMaxHeight = r.isShortLandscape ? 116 : r.isLandscape ? 148 : 210;

  const sectionGlassStyle = glassOn
    ? [
        styles.sectionGlass,
        getLiquidGlassBorder(isDark),
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.62)',
        },
      ]
    : { backgroundColor: surface, borderColor: border };

  const secondaryGlassStyle = glassOn
    ? [
        styles.secondaryBtnGlass,
        getLiquidGlassBorder(isDark),
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.68)',
        },
      ]
    : { backgroundColor: subtleBg, borderColor: border };

  const secondarySheenColors = isDark
    ? ['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0)'];

  const inputTopGlintColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)'];

  const inputBottomGlintColors = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
    : ['rgba(15,23,42,0)', 'rgba(15,23,42,0.10)', 'rgba(15,23,42,0)'];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        onLayout={handleViewportLayout}
        style={[
          styles.backdrop,
          {
            paddingLeft: padLeft,
            paddingRight: padRight,
            paddingTop: padTop,
            paddingBottom: padBottom,
            backgroundColor: glassOn ? 'transparent' : 'rgba(0,0,0,0.62)',
          },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {glassOn ? (
          <>
            <BlurView
              intensity={isDark ? 34 : 42}
              tint={blurTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: isDark ? 'rgba(4,7,14,0.72)' : 'rgba(15,23,42,0.36)',
                },
              ]}
            />
          </>
        ) : null}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.cardShadow,
            {
              width: modalMaxWidth,
              maxHeight: modalMaxHeight,
              borderRadius: radius,
            },
            glassOn && {
              shadowColor: '#000000',
              shadowOpacity: isDark ? 0.68 : 0.28,
              shadowRadius: 32,
              shadowOffset: { width: 0, height: 18 },
              elevation: 20,
            },
          ]}
        >
          <View
            style={[
              styles.card,
              {
                borderRadius: radius,
                backgroundColor: glassOn ? 'transparent' : bg,
                borderColor: glassOn ? undefined : border,
              },
              glassOn && getLiquidGlassBorder(isDark),
            ]}
          >
            {glassOn ? (
              <>
                <BlurView
                  intensity={isDark ? 80 : 85}
                  tint={blurTint}
                  style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
                  pointerEvents="none"
                />
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      borderRadius: radius,
                      backgroundColor: isDark ? 'rgba(14,18,28,0.86)' : 'rgba(248,250,255,0.90)',
                    },
                  ]}
                />
                <GlassCardSheen radius={radius} isDark={isDark} />
              </>
            ) : null}

            <View
              style={[
                styles.header,
                {
                  borderBottomColor: border,
                  height: r.isShortLandscape ? 46 : 54,
                },
              ]}
            >
              <View style={styles.titleRow}>
                <Ionicons name="clipboard-outline" size={20} color={accent} />
                <Text style={[styles.title, { color: text }]} numberOfLines={1}>Pano Senkronizasyonu</Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[
                  styles.closeBtn,
                  glassOn
                    ? [
                        styles.closeBtnGlass,
                        getLiquidGlassBorder(isDark),
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.68)',
                        },
                      ]
                    : { backgroundColor: subtleBg, borderColor: border },
                ]}
                hitSlop={8}
              >
                {glassOn ? (
                  <LinearGradient
                    pointerEvents="none"
                    colors={
                      isDark
                        ? ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']
                        : ['rgba(255,255,255,0.90)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
                    }
                    locations={[0, 0.5, 1]}
                    start={{ x: 0.3, y: 0 }}
                    end={{ x: 0.7, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <Ionicons
                  name="close"
                  size={18}
                  color={glassOn ? (isDark ? '#e2e8f0' : '#334155') : muted}
                />
              </Pressable>
            </View>

            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={[
                styles.content,
                {
                  padding: r.isShortLandscape ? 12 : 16,
                  gap: r.isShortLandscape ? 10 : 12,
                },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {feedback ? (
                <View
                  style={[
                    styles.feedbackBox,
                    {
                      borderColor: feedback.type === 'ok' ? okColor : errColor,
                      backgroundColor:
                        feedback.type === 'ok' ? 'rgba(34,197,94,0.14)' : 'rgba(239,68,68,0.14)',
                    },
                  ]}
                >
                  <Ionicons
                    name={feedback.type === 'ok' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                    size={16}
                    color={feedback.type === 'ok' ? okColor : errColor}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: feedback.type === 'ok' ? okColor : errColor },
                    ]}
                  >
                    {feedback.msg}
                  </Text>
                </View>
              ) : null}

              <View style={useTwoCol ? styles.landscapeGrid : styles.portraitStack}>
                <View style={[styles.section, sectionGlassStyle]}>
                  {glassOn ? <GlassCardSheen radius={18} isDark={isDark} /> : null}
                  <Text style={[styles.sectionTitle, { color: text }]}>Telefondan PC'ye</Text>

                  <PrimaryActionButton
                    onPress={handleSendPhoneClipboard}
                    disabled={sending}
                    glassOn={glassOn}
                    isDark={isDark}
                    accent={accent}
                    accentText={accentText}
                  >
                    <Ionicons name="push-outline" size={17} color={accentText} />
                    <Text style={[styles.primaryBtnText, { color: accentText }]}>
                      Telefon Panosunu PC'ye Gönder
                    </Text>
                  </PrimaryActionButton>

                  {glassOn ? (
                    <View
                      style={[
                        styles.inputGlassWrap,
                        getLiquidGlassBorder(isDark),
                        {
                          backgroundColor: isDark ? 'rgba(6,10,18,0.46)' : 'rgba(255,255,255,0.72)',
                        },
                      ]}
                    >
                      <LinearGradient
                        pointerEvents="none"
                        colors={inputTopGlintColors}
                        locations={[0, 0.5, 1]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={styles.inputTopGlint}
                      />
                      <LinearGradient
                        pointerEvents="none"
                        colors={inputBottomGlintColors}
                        locations={[0, 0.5, 1]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={styles.inputBottomGlint}
                      />
                      <TextInput
                        value={inputText}
                        onChangeText={setInputText}
                        placeholder="Metin veya bağlantı yazın / yapıştırın..."
                        placeholderTextColor={muted}
                        multiline
                        numberOfLines={3}
                        textAlignVertical="top"
                        style={[styles.inputGlassText, { color: text }]}
                      />
                    </View>
                  ) : (
                    <TextInput
                      value={inputText}
                      onChangeText={setInputText}
                      placeholder="Metin veya bağlantı yazın / yapıştırın..."
                      placeholderTextColor={muted}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                      style={[
                        styles.input,
                        { color: text, borderColor: border, backgroundColor: inputBg },
                      ]}
                    />
                  )}

                  <Pressable
                    onPress={handleSendCustomText}
                    disabled={sending || !inputText.trim()}
                    style={[
                      styles.secondaryBtn,
                      secondaryGlassStyle,
                      { opacity: sending || !inputText.trim() ? 0.5 : 1 },
                    ]}
                  >
                    {glassOn ? (
                      <LinearGradient
                        pointerEvents="none"
                        colors={secondarySheenColors}
                        locations={[0, 0.48, 1]}
                        start={{ x: 0.5, y: 0 }}
                        end={{ x: 0.5, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                    ) : null}
                    <Ionicons
                      name="send-outline"
                      size={15}
                      color={glassOn ? (isDark ? '#f8fafc' : '#0f172a') : accent}
                    />
                    <Text
                      style={[
                        styles.secondaryBtnText,
                        { color: glassOn ? (isDark ? '#f8fafc' : '#0f172a') : accent },
                      ]}
                    >
                      Gönder
                    </Text>
                  </Pressable>
                </View>

                <View style={[styles.section, sectionGlassStyle]}>
                  {glassOn ? <GlassCardSheen radius={18} isDark={isDark} /> : null}
                  <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: text }]}>PC'den Telefona</Text>
                    <Pressable
                      onPress={fetchPcClipboard}
                      disabled={loadingPc}
                      style={[
                        styles.iconChip,
                        glassOn
                          ? [
                              styles.iconChipGlass,
                              getLiquidGlassBorder(isDark),
                              {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.68)',
                              },
                            ]
                          : { backgroundColor: subtleBg, borderColor: border },
                      ]}
                    >
                      {glassOn ? (
                        <LinearGradient
                          pointerEvents="none"
                          colors={secondarySheenColors}
                          locations={[0, 0.48, 1]}
                          start={{ x: 0.5, y: 0 }}
                          end={{ x: 0.5, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />
                      ) : null}
                      {loadingPc ? (
                        <ActivityIndicator size="small" color={accent} />
                      ) : (
                        <>
                          <Ionicons name="refresh-outline" size={14} color={bodyText} />
                          <Text style={[styles.iconChipText, { color: bodyText }]}>Yenile</Text>
                        </>
                      )}
                    </Pressable>
                  </View>

                  <View
                    style={[
                      styles.pcBox,
                      { maxHeight: pcBoxMaxHeight },
                      glassOn
                        ? [
                            styles.pcBoxGlass,
                            getLiquidGlassBorder(isDark),
                            {
                              backgroundColor: isDark ? 'rgba(6,10,18,0.44)' : 'rgba(255,255,255,0.68)',
                            },
                          ]
                        : { backgroundColor: inputBg, borderColor: border },
                    ]}
                  >
                    {glassOn ? (
                      <>
                        <LinearGradient
                          pointerEvents="none"
                          colors={inputTopGlintColors}
                          locations={[0, 0.5, 1]}
                          start={{ x: 0, y: 0.5 }}
                          end={{ x: 1, y: 0.5 }}
                          style={styles.inputTopGlint}
                        />
                        <LinearGradient
                          pointerEvents="none"
                          colors={inputBottomGlintColors}
                          locations={[0, 0.5, 1]}
                          start={{ x: 0, y: 0.5 }}
                          end={{ x: 1, y: 0.5 }}
                          style={styles.inputBottomGlint}
                        />
                      </>
                    ) : null}
                    {loadingPc ? (
                      <Text style={[styles.pcText, { color: muted }]}>PC panosu yükleniyor...</Text>
                    ) : pcType === 'files' ? (
                      pcFiles.length > 0 ? (
                        <View style={styles.fileListWrap}>
                          <ScrollView
                            style={[styles.fileListScroll, { maxHeight: fileListMaxHeight }]}
                            nestedScrollEnabled
                            showsVerticalScrollIndicator
                          >
                            {pcFiles.map((file, index) => {
                              const busyMode = fileBusyMap[file.id];
                              const isBusy = Boolean(busyMode);
                              return (
                                <View
                                  key={file.id}
                                  style={[
                                    styles.fileRow,
                                    index < pcFiles.length - 1 && {
                                      borderBottomWidth: 1,
                                      borderBottomColor: border,
                                    },
                                  ]}
                                >
                                  <View style={styles.fileInfoRow}>
                                    <Ionicons
                                      name={getFileIconName(file.ext)}
                                      size={18}
                                      color={accent}
                                    />
                                    <View style={styles.fileMeta}>
                                      <Text
                                        style={[styles.fileName, { color: text }]}
                                        numberOfLines={1}
                                      >
                                        {file.name}
                                      </Text>
                                      <Text style={[styles.fileSize, { color: muted }]}>
                                        {formatFileSize(file.size)}
                                      </Text>
                                    </View>
                                  </View>
                                  <View style={styles.fileActions}>
                                    <PrimaryActionButton
                                      onPress={() => handleShareFile(file)}
                                      disabled={isBusy}
                                      glassOn={glassOn}
                                      isDark={isDark}
                                      accent={accent}
                                      accentText={accentText}
                                      style={styles.fileBtn}
                                    >
                                      {busyMode === 'share' ? (
                                        <ActivityIndicator size="small" color={accentText} />
                                      ) : (
                                        <>
                                          <Ionicons name="share-outline" size={13} color={accentText} />
                                          <Text
                                            style={[styles.fileBtnText, { color: accentText }]}
                                            numberOfLines={1}
                                          >
                                            Kaydet / Paylaş
                                          </Text>
                                        </>
                                      )}
                                    </PrimaryActionButton>
                                    {file.isMedia ? (
                                      <Pressable
                                        onPress={() => handleSaveFileToGallery(file)}
                                        disabled={isBusy}
                                        style={[
                                          styles.fileBtn,
                                          glassOn
                                            ? [
                                                styles.fileBtnGlass,
                                                getLiquidGlassBorder(isDark),
                                                {
                                                  backgroundColor: isDark
                                                    ? 'rgba(255,255,255,0.09)'
                                                    : 'rgba(255,255,255,0.68)',
                                                  opacity: isBusy ? 0.6 : 1,
                                                },
                                              ]
                                            : {
                                                backgroundColor: subtleBg,
                                                borderWidth: 1,
                                                borderColor: border,
                                                opacity: isBusy ? 0.6 : 1,
                                              },
                                        ]}
                                      >
                                        {glassOn ? (
                                          <LinearGradient
                                            pointerEvents="none"
                                            colors={secondarySheenColors}
                                            locations={[0, 0.48, 1]}
                                            start={{ x: 0.5, y: 0 }}
                                            end={{ x: 0.5, y: 1 }}
                                            style={StyleSheet.absoluteFill}
                                          />
                                        ) : null}
                                        {busyMode === 'gallery' ? (
                                          <ActivityIndicator size="small" color={accent} />
                                        ) : (
                                          <>
                                            <Ionicons name="download-outline" size={13} color={bodyText} />
                                            <Text
                                              style={[styles.fileBtnText, { color: bodyText }]}
                                              numberOfLines={1}
                                            >
                                              Galeriye Kaydet
                                            </Text>
                                          </>
                                        )}
                                      </Pressable>
                                    ) : null}
                                  </View>
                                </View>
                              );
                            })}
                          </ScrollView>
                          {skippedFolders > 0 ? (
                            <Text style={[styles.skippedNote, { color: muted }]}>
                              Klasörler atlandı ({skippedFolders})
                            </Text>
                          ) : null}
                        </View>
                      ) : (
                        <Text style={[styles.pcText, { color: muted }]}>
                          {skippedFolders > 0
                            ? `Klasörler atlandı (${skippedFolders}), dosya bulunamadı`
                            : 'PC panosu boş'}
                        </Text>
                      )
                    ) : pcType === 'image' && pcImageBase64 ? (
                      <View
                        style={[
                          styles.pcImageWrap,
                          { height: previewHeight },
                          glassOn && [
                            styles.pcImageWrapGlass,
                            getLiquidGlassBorder(isDark),
                            {
                              backgroundColor: isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.05)',
                            },
                          ],
                        ]}
                      >
                        <Image
                          source={{ uri: `data:${pcMime || 'image/jpeg'};base64,${pcImageBase64}` }}
                          style={styles.pcImage}
                          resizeMode="contain"
                        />
                      </View>
                    ) : (
                      <ScrollView style={styles.pcScroll} nestedScrollEnabled>
                        <Text
                          selectable
                          style={[styles.pcText, { color: pcText ? text : muted }]}
                        >
                          {pcText || 'PC panosu boş'}
                        </Text>
                      </ScrollView>
                    )}
                  </View>

                  {pcType === 'files' ? null : pcType === 'image' && pcImageBase64 ? (
                    <View style={styles.btnRow}>
                      <PrimaryActionButton
                        onPress={handleCopyToPhone}
                        disabled={!hasPcContent || loadingPc || savingGallery}
                        glassOn={glassOn}
                        isDark={isDark}
                        accent={accent}
                        accentText={accentText}
                        outerStyle={styles.flexOuter}
                        style={styles.flexBtnInner}
                      >
                        <Ionicons name="copy-outline" size={16} color={accentText} />
                        <Text style={[styles.primaryBtnText, { color: accentText }]} numberOfLines={1}>
                          Telefona Kopyala
                        </Text>
                      </PrimaryActionButton>
                      <Pressable
                        onPress={handleSaveToGallery}
                        disabled={!hasPcContent || loadingPc || savingGallery}
                        style={[
                          styles.secondaryBtn,
                          styles.flexBtn,
                          secondaryGlassStyle,
                          { opacity: !hasPcContent || loadingPc || savingGallery ? 0.5 : 1 },
                        ]}
                      >
                        {glassOn ? (
                          <LinearGradient
                            pointerEvents="none"
                            colors={secondarySheenColors}
                            locations={[0, 0.48, 1]}
                            start={{ x: 0.5, y: 0 }}
                            end={{ x: 0.5, y: 1 }}
                            style={StyleSheet.absoluteFill}
                          />
                        ) : null}
                        {savingGallery ? (
                          <ActivityIndicator size="small" color={accent} />
                        ) : (
                          <>
                            <Ionicons name="download-outline" size={16} color={bodyText} />
                            <Text style={[styles.secondaryBtnText, { color: bodyText }]} numberOfLines={1}>
                              Galeriye Kaydet
                            </Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  ) : (
                    <PrimaryActionButton
                      onPress={handleCopyToPhone}
                      disabled={!hasPcContent || loadingPc}
                      glassOn={glassOn}
                      isDark={isDark}
                      accent={accent}
                      accentText={accentText}
                    >
                      <Ionicons name="copy-outline" size={16} color={accentText} />
                      <Text style={[styles.primaryBtnText, { color: accentText }]}>
                        Telefona Kopyala
                      </Text>
                    </PrimaryActionButton>
                  )}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardShadow: {
    width: '100%',
  },
  card: {
    width: '100%',
    maxHeight: '100%',
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bodyScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnGlass: {
    borderRadius: 17,
    overflow: 'hidden',
  },
  content: {
    padding: 16,
    gap: 12,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
  },
  portraitStack: {
    gap: 12,
  },
  landscapeGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  section: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    gap: 10,
  },
  sectionGlass: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  primaryBtnGlass: {
    borderRadius: 999,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  primaryTopGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1.5,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  secondaryBtnGlass: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  flexOuter: {
    flex: 1,
  },
  flexBtn: {
    flex: 1,
    paddingHorizontal: 8,
  },
  flexBtnInner: {
    paddingHorizontal: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    minHeight: 72,
  },
  inputGlassWrap: {
    borderRadius: 14,
    minHeight: 74,
    overflow: 'hidden',
  },
  inputGlassText: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    minHeight: 74,
  },
  inputTopGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1,
  },
  inputBottomGlint: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 1,
  },
  iconChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 32,
    minWidth: 68,
    justifyContent: 'center',
  },
  iconChipGlass: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  iconChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pcBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    minHeight: 84,
    maxHeight: 170,
    overflow: 'hidden',
  },
  pcBoxGlass: {
    borderRadius: 14,
  },
  pcScroll: {
    flexGrow: 0,
  },
  pcImageWrap: {
    width: '100%',
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pcImageWrapGlass: {
    borderRadius: 12,
    padding: 4,
  },
  pcImage: {
    width: '100%',
    height: '100%',
  },
  pcText: {
    fontSize: 13,
    lineHeight: 19,
  },
  fileListWrap: {
    gap: 6,
  },
  fileListScroll: {
    flexGrow: 0,
  },
  fileRow: {
    paddingVertical: 8,
    gap: 6,
  },
  fileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileMeta: {
    flex: 1,
    gap: 1,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '600',
  },
  fileSize: {
    fontSize: 11,
  },
  fileActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  fileBtn: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  fileBtnGlass: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  fileBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  skippedNote: {
    fontSize: 11,
    fontStyle: 'italic',
  },
});
