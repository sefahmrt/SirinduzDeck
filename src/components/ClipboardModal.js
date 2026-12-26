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
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { Pressable } from './Press';
import { useTheme } from '../themes/theme';
import { getClipboard, getClipboardFileUrl, setClipboard } from '../utils/api';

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

export default function ClipboardModal({ visible, onClose, theme }) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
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
  const bg = ctxC.card || c.card || c.surface || '#151922';
  const surface = ctxC.bg || c.cardAlt || c.surface2 || c.bg || '#090b0f';
  const inputBg = ctxC.key || bg;
  const subtleBg = ctxC.subtle || 'rgba(255,255,255,0.055)';
  const border = ctxC.hairline || c.border || 'rgba(255,255,255,0.08)';
  const text = ctxC.title || ctxC.text || c.text || '#f5f7fb';
  const bodyText = ctxC.text || c.text || '#e4e8f0';
  const muted = ctxC.sub || c.muted || c.sub || '#9ba3b4';
  const accent = (ctxTheme && ctxTheme.ACCENT) || c.accent || '#3b82f6';
  const accentText = ctxC.onAccent || c.accentText || '#ffffff';
  const okColor = ctxC.green || c.ok || c.green || '#30d158';
  const errColor = (ctxTheme && ctxTheme.RED) || c.danger || c.red || '#ff453a';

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

  const modalMaxWidth = isLandscape ? Math.min(width - 48, 680) : Math.min(width - 28, 440);
  const modalMaxHeight = '88%';
  const previewHeight = isLandscape ? 105 : 150;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: bg,
              borderColor: border,
              width: modalMaxWidth,
              maxHeight: modalMaxHeight,
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: border }]}>
            <View style={styles.titleRow}>
              <Ionicons name="clipboard-outline" size={20} color={accent} />
              <Text style={[styles.title, { color: text }]}>Pano Senkronizasyonu</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: subtleBg, borderColor: border }]}
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={muted} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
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
                      feedback.type === 'ok' ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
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

            <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
              <View style={[styles.section, { backgroundColor: surface, borderColor: border }]}>
                <Text style={[styles.sectionTitle, { color: text }]}>Telefondan PC'ye</Text>

                <Pressable
                  onPress={handleSendPhoneClipboard}
                  disabled={sending}
                  style={[styles.primaryBtn, { backgroundColor: accent, opacity: sending ? 0.65 : 1 }]}
                >
                  <Ionicons name="push-outline" size={17} color={accentText} />
                  <Text style={[styles.primaryBtnText, { color: accentText }]}>
                    Telefon Panosunu PC'ye Gönder
                  </Text>
                </Pressable>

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

                <Pressable
                  onPress={handleSendCustomText}
                  disabled={sending || !inputText.trim()}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: subtleBg,
                      borderColor: border,
                      opacity: sending || !inputText.trim() ? 0.5 : 1,
                    },
                  ]}
                >
                  <Ionicons name="send-outline" size={15} color={accent} />
                  <Text style={[styles.secondaryBtnText, { color: accent }]}>Gönder</Text>
                </Pressable>
              </View>

              <View style={[styles.section, { backgroundColor: surface, borderColor: border }]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: text }]}>PC'den Telefona</Text>
                  <Pressable
                    onPress={fetchPcClipboard}
                    disabled={loadingPc}
                    style={[styles.iconChip, { backgroundColor: subtleBg, borderColor: border }]}
                  >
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

                <View style={[styles.pcBox, { backgroundColor: inputBg, borderColor: border }]}>
                  {loadingPc ? (
                    <Text style={[styles.pcText, { color: muted }]}>PC panosu yükleniyor...</Text>
                  ) : pcType === 'files' ? (
                    pcFiles.length > 0 ? (
                      <View style={styles.fileListWrap}>
                        <ScrollView
                          style={[styles.fileListScroll, { maxHeight: isLandscape ? 160 : 210 }]}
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
                                  <Pressable
                                    onPress={() => handleShareFile(file)}
                                    disabled={isBusy}
                                    style={[
                                      styles.fileBtn,
                                      {
                                        backgroundColor: accent,
                                        opacity: isBusy ? 0.6 : 1,
                                      },
                                    ]}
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
                                  </Pressable>
                                  {file.isMedia ? (
                                    <Pressable
                                      onPress={() => handleSaveFileToGallery(file)}
                                      disabled={isBusy}
                                      style={[
                                        styles.fileBtn,
                                        {
                                          backgroundColor: subtleBg,
                                          borderWidth: 1,
                                          borderColor: border,
                                          opacity: isBusy ? 0.6 : 1,
                                        },
                                      ]}
                                    >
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
                    <View style={[styles.pcImageWrap, { height: previewHeight }]}>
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
                    <Pressable
                      onPress={handleCopyToPhone}
                      disabled={!hasPcContent || loadingPc || savingGallery}
                      style={[
                        styles.primaryBtn,
                        styles.flexBtn,
                        {
                          backgroundColor: accent,
                          opacity: !hasPcContent || loadingPc || savingGallery ? 0.5 : 1,
                        },
                      ]}
                    >
                      <Ionicons name="copy-outline" size={16} color={accentText} />
                      <Text style={[styles.primaryBtnText, { color: accentText }]} numberOfLines={1}>
                        Telefona Kopyala
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleSaveToGallery}
                      disabled={!hasPcContent || loadingPc || savingGallery}
                      style={[
                        styles.secondaryBtn,
                        styles.flexBtn,
                        {
                          backgroundColor: subtleBg,
                          borderColor: border,
                          opacity: !hasPcContent || loadingPc || savingGallery ? 0.5 : 1,
                        },
                      ]}
                    >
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
                  <Pressable
                    onPress={handleCopyToPhone}
                    disabled={!hasPcContent || loadingPc}
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: accent,
                        opacity: !hasPcContent || loadingPc ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="copy-outline" size={16} color={accentText} />
                    <Text style={[styles.primaryBtnText, { color: accentText }]}>
                      Telefona Kopyala
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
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
  content: {
    padding: 14,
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
    padding: 12,
    gap: 10,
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
    paddingHorizontal: 12,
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
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  flexBtn: {
    flex: 1,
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
  fileBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  skippedNote: {
    fontSize: 11,
    fontStyle: 'italic',
  },
});
