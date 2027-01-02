import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { GlassCardSheen, getLiquidGlassBorder } from './LiquidGlass';
import { IconImagePicker } from './IconImagePicker';
import { useTheme } from '../themes/theme';
import {
  useResponsive,
  shouldUpdateLayoutSize,
  isStaleOrientationLayout,
} from '../utils/responsive';
import {
  FALLBACK_MACRO_ACTIONS,
  getMacroCatalog,
  getMacroCursor,
  getMacroStatus,
  runMacro,
  stopMacro,
} from '../utils/api';

const NODE_W = 204;
const HEADER_H = 30;
const SUB_H = 26;
const PIN_ROW_H = 28;
const PIN_BASE_Y = HEADER_H + SUB_H + PIN_ROW_H / 2;

const MACRO_ICONS = [
  'git-network-outline',
  'flash-outline',
  'game-controller-outline',
  'rocket-outline',
  'repeat-outline',
  'keypad-outline',
  'radio-button-on-outline',
  'terminal-outline',
  'musical-notes-outline',
  'desktop-outline',
  'sparkles-outline',
  'flame-outline',
  'construct-outline',
  'play-circle-outline',
  'layers-outline',
  'cube-outline',
];

const MACRO_COLORS = [
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f97316',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#eab308',
];

const MOUSE_BTN_LABELS = {
  left: 'Sol Tık',
  right: 'Sağ Tık',
  middle: 'Orta Tık',
  all: 'Tümü',
};

const MEDIA_ACTION_OPTIONS = [
  { id: 'play_pause', label: 'Oynat / Duraklat' },
  { id: 'next', label: 'Sonraki Parça' },
  { id: 'prev', label: 'Önceki Parça' },
  { id: 'media_stop', label: 'Medyayı Durdur' },
];

const SYSTEM_CMD_OPTIONS = [
  { id: 'show_desktop', label: 'Masaüstünü Göster' },
  { id: 'lock', label: 'PC Kilitle' },
  { id: 'tool_shot', label: 'Ekran Alıntısı (Win+Shift+S)' },
  { id: 'shot_save', label: 'Tam Ekran Kaydet' },
  { id: 'app_taskmgr', label: 'Görev Yöneticisi' },
  { id: 'alt_tab', label: 'Pencere Değiştir (Alt+Tab)' },
  { id: 'monitor_off', label: 'Ekranı Kapat' },
  { id: 'sleep', label: 'Uyku Moduna Al' },
  { id: 'keep_awake', label: 'Uyanık Tut Aç/Kapat' },
  { id: 'app_explorer', label: 'Dosya Gezgini Aç' },
  { id: 'app_terminal', label: 'Terminal Aç' },
];

const KEY_PRESETS = [
  'Ctrl+C',
  'Ctrl+V',
  'Ctrl+S',
  'Ctrl+Shift+S',
  'Alt+Tab',
  'Win+D',
  'Alt+F4',
  'Enter',
  'Space',
  'Esc',
  'Tab',
  'F5',
  'F11',
];

const HOLD_KEY_PRESETS = ['Shift', 'Ctrl', 'Alt', 'W', 'A', 'S', 'D', 'Space', 'Enter', 'F5'];

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.0;

const CONDITION_OPTIONS = [
  { id: 'active_window', label: 'Aktif Pencere Başlığı' },
  { id: 'process_running', label: 'Çalışan Süreç' },
  { id: 'pixel_color', label: 'Piksel Rengi' },
  { id: 'clipboard_contains', label: 'Pano İçeriği' },
  { id: 'var_compare', label: 'Değişken Karşılaştır' },
  { id: 'time_range', label: 'Saat Aralığı' },
  { id: 'keyPressed', label: 'Tuş Basılı mı?' },
];

const KEY_CONDITION_MODES = [
  { id: 'hold', label: 'Basılı Tut (Hold)' },
  { id: 'toggle', label: 'Aç / Kapa (Toggle)' },
];

const KEY_CONDITION_GROUPS = [
  {
    group: 'Özel & Düzenleyici',
    items: [
      { key: 'Space', vk: 0x20, label: 'Space (Boşluk)' },
      { key: 'Enter', vk: 0x0D, label: 'Enter' },
      { key: 'Esc', vk: 0x1B, label: 'Esc' },
      { key: 'Tab', vk: 0x09, label: 'Tab' },
      { key: 'Shift', vk: 0x10, label: 'Shift' },
      { key: 'LShift', vk: 0xA0, label: 'Sol Shift' },
      { key: 'RShift', vk: 0xA1, label: 'Sağ Shift' },
      { key: 'Ctrl', vk: 0x11, label: 'Ctrl' },
      { key: 'LCtrl', vk: 0xA2, label: 'Sol Ctrl' },
      { key: 'RCtrl', vk: 0xA3, label: 'Sağ Ctrl' },
      { key: 'Alt', vk: 0x12, label: 'Alt' },
      { key: 'LAlt', vk: 0xA4, label: 'Sol Alt' },
      { key: 'RAlt', vk: 0xA5, label: 'Sağ Alt' },
      { key: 'Win', vk: 0x5B, label: 'Windows (Win)' },
      { key: 'CapsLock', vk: 0x14, label: 'Caps Lock' },
      { key: 'NumLock', vk: 0x90, label: 'Num Lock' },
      { key: 'ScrollLock', vk: 0x91, label: 'Scroll Lock' },
      { key: 'Backspace', vk: 0x08, label: 'Backspace' },
      { key: 'Del', vk: 0x2E, label: 'Delete' },
      { key: 'Insert', vk: 0x2D, label: 'Insert' },
    ],
  },
  {
    group: 'Yön & Gezinme',
    items: [
      { key: 'Up', vk: 0x26, label: 'Yukarı Ok (Up)' },
      { key: 'Down', vk: 0x28, label: 'Aşağı Ok (Down)' },
      { key: 'Left', vk: 0x25, label: 'Sol Ok (Left)' },
      { key: 'Right', vk: 0x27, label: 'Sağ Ok (Right)' },
      { key: 'Home', vk: 0x24, label: 'Home' },
      { key: 'End', vk: 0x23, label: 'End' },
      { key: 'PageUp', vk: 0x21, label: 'Page Up' },
      { key: 'PageDown', vk: 0x22, label: 'Page Down' },
    ],
  },
  {
    group: 'Fonksiyon (F1–F24)',
    items: Array.from({ length: 24 }, (_, idx) => ({
      key: `F${idx + 1}`,
      vk: 0x70 + idx,
      label: `F${idx + 1}`,
    })),
  },
  {
    group: 'Harfler (A–Z)',
    items: Array.from({ length: 26 }, (_, idx) => {
      const ch = String.fromCharCode(65 + idx);
      return { key: ch, vk: 65 + idx, label: ch };
    }),
  },
  {
    group: 'Rakamlar (0–9)',
    items: Array.from({ length: 10 }, (_, idx) => ({
      key: String(idx),
      vk: 0x30 + idx,
      label: String(idx),
    })),
  },
  {
    group: 'Numpad',
    items: [
      ...Array.from({ length: 10 }, (_, idx) => ({
        key: `Numpad${idx}`,
        vk: 0x60 + idx,
        label: `Numpad ${idx}`,
      })),
      { key: 'NumpadAdd', vk: 0x6B, label: 'Numpad +' },
      { key: 'NumpadSubtract', vk: 0x6D, label: 'Numpad -' },
      { key: 'NumpadMultiply', vk: 0x6A, label: 'Numpad *' },
      { key: 'NumpadDivide', vk: 0x6F, label: 'Numpad /' },
      { key: 'NumpadDecimal', vk: 0x6E, label: 'Numpad .' },
    ],
  },
  {
    group: 'Fare Tuşları',
    items: [
      { key: 'MouseLeft', vk: 0x01, label: 'Fare Sol Tuş' },
      { key: 'MouseRight', vk: 0x02, label: 'Fare Sağ Tuş' },
      { key: 'MouseMiddle', vk: 0x04, label: 'Fare Orta Tuş' },
      { key: 'MouseX1', vk: 0x05, label: 'Fare Yan Tuş 1 (X1)' },
      { key: 'MouseX2', vk: 0x06, label: 'Fare Yan Tuş 2 (X2)' },
    ],
  },
];

const FLAT_KEY_OPTIONS = [];
KEY_CONDITION_GROUPS.forEach((grp) => {
  grp.items.forEach((it) => FLAT_KEY_OPTIONS.push(it));
});

function formatVkHex(vk) {
  const n = Number(vk);
  if (!Number.isFinite(n) || n <= 0 || n > 254) return '';
  return `0x${n.toString(16).toUpperCase().padStart(2, '0')}`;
}

function findKeyOption(rawKey, rawVk) {
  const keyStr = String(rawKey || '').trim();
  if (keyStr) {
    const lower = keyStr.toLowerCase();
    const byKey = FLAT_KEY_OPTIONS.find((x) => x.key.toLowerCase() === lower);
    if (byKey) return byKey;
    if (/^0x[0-9a-f]+$/i.test(keyStr)) {
      const parsedHex = parseInt(keyStr, 16);
      const byHex = FLAT_KEY_OPTIONS.find((x) => x.vk === parsedHex);
      if (byHex) return byHex;
    }
  }
  const vkNum = Number(rawVk);
  if (Number.isFinite(vkNum) && vkNum > 0 && vkNum <= 254 && !keyStr) {
    const byVk = FLAT_KEY_OPTIONS.find((x) => x.vk === vkNum);
    if (byVk) return byVk;
  }
  return null;
}

function resolveTypedKeySpec(rawInput) {
  const text = String(rawInput || '').trim();
  if (!text) return { key: '', keyCode: 0 };
  const lower = text.toLowerCase();
  if (lower === 'altgr' || lower === 'altgraph') {
    return { key: 'RAlt', keyCode: 0xA5 };
  }
  const matched = findKeyOption(text, 0);
  if (matched) return { key: matched.key, keyCode: matched.vk };
  if (/^0x[0-9a-f]{1,2}$/i.test(text) || /^\d{2,3}$/.test(text)) {
    const vk = /^0x/i.test(text) ? parseInt(text, 16) : parseInt(text, 10);
    if (vk > 0 && vk <= 254) {
      const byVk = FLAT_KEY_OPTIONS.find((x) => x.vk === vk);
      return { key: byVk ? byVk.key : formatVkHex(vk), keyCode: vk };
    }
  }
  if (text.length === 1) {
    const up = text.toUpperCase().charCodeAt(0);
    if ((up >= 65 && up <= 90) || (up >= 48 && up <= 57)) {
      return { key: text.toUpperCase(), keyCode: up };
    }
  }
  return { key: text, keyCode: 0 };
}

const VAR_OP_OPTIONS = [
  { id: 'set', label: 'Ata (=)' },
  { id: 'add', label: 'Artır (+)' },
  { id: 'sub', label: 'Azalt (-)' },
  { id: 'toggle', label: 'Tersle (Aç/Kapat)' },
  { id: 'cursor', label: 'Fare Konumu (X,Y)' },
];

const COMPARE_OP_OPTIONS = ['==', '!=', '>', '<', '>=', '<='];

const AUDIO_ACTION_OPTIONS = [
  { id: 'mute_toggle', label: 'Sesi Kapat / Aç' },
  { id: 'mute_on', label: 'Sessize Al' },
  { id: 'mute_off', label: 'Sesi Aç' },
  { id: 'mic_mute_toggle', label: 'Mikrofon Kapat / Aç' },
  { id: 'vol_up', label: 'Sesi Artır' },
  { id: 'vol_down', label: 'Sesi Azalt' },
];

const POWER_ACTION_OPTIONS = [
  { id: 'lock', label: 'Kilitle' },
  { id: 'sleep', label: 'Uyku Modu' },
  { id: 'monitor_off', label: 'Ekranı Kapat' },
  { id: 'keep_awake', label: 'Uyanık Tut Aç/Kapat' },
  { id: 'restart', label: 'Yeniden Başlat' },
  { id: 'shutdown', label: 'Kapat' },
];

const WINDOW_CONTROL_OPTIONS = [
  { id: 'minimize', label: 'Küçült' },
  { id: 'maximize', label: 'Büyüt' },
  { id: 'restore', label: 'Geri Yükle' },
  { id: 'minimize_all', label: 'Tümünü Küçült' },
  { id: 'close', label: 'Kapat' },
  { id: 'topmost', label: 'Üstte Tut' },
];

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const NODE_CATEGORIES = [
  { key: 'flow', title: 'Akış & Mantık', icon: 'git-branch-outline', color: '#7c3aed' },
  { key: 'controls', title: 'Kontroller', icon: 'options-outline', color: '#ea580c' },
  { key: 'mouse', title: 'Fare', icon: 'radio-button-on-outline', color: '#0891b2' },
  { key: 'keyboard', title: 'Klavye & Pano', icon: 'keypad-outline', color: '#2563eb' },
  { key: 'window_net', title: 'Pencere, Uygulama & Ağ', icon: 'globe-outline', color: '#059669' },
];

const NODE_DEFS = {
  start: {
    type: 'start',
    category: 'flow',
    title: 'Başlat',
    icon: 'play',
    color: '#dc2626',
    hasIn: false,
    outs: [{ id: 'out', label: 'Başla' }],
    defaultParams: {},
  },
  branch: {
    type: 'branch',
    category: 'flow',
    title: 'Eğer (If–Else)',
    icon: 'git-compare-outline',
    color: '#7c3aed',
    hasIn: true,
    outs: [
      { id: 'true', label: 'Doğru', color: '#16a34a' },
      { id: 'false', label: 'Yanlış', color: '#dc2626' },
    ],
    defaultParams: {
      conditionType: 'active_window',
      value: '',
      x: 960,
      y: 540,
      colorHex: '#000000',
      tolerance: 18,
      varName: 'sayac',
      op: '==',
      startTime: '09:00',
      endTime: '18:00',
      key: 'Space',
      keyCode: 0x20,
      mode: 'hold',
    },
  },
  wait_until: {
    type: 'wait_until',
    category: 'flow',
    title: 'Koşula Kadar Bekle',
    icon: 'hourglass-outline',
    color: '#7c3aed',
    hasIn: true,
    outs: [
      { id: 'matched', label: 'Eşleşti', color: '#16a34a' },
      { id: 'timeout', label: 'Zaman Aşımı', color: '#dc2626' },
    ],
    defaultParams: {
      conditionType: 'active_window',
      value: '',
      x: 960,
      y: 540,
      colorHex: '#000000',
      tolerance: 18,
      varName: 'sayac',
      op: '==',
      startTime: '09:00',
      endTime: '18:00',
      key: 'Space',
      keyCode: 0x20,
      mode: 'hold',
      timeoutMs: 10000,
      intervalMs: 250,
    },
  },
  set_var: {
    type: 'set_var',
    category: 'flow',
    title: 'Değişken Ayarla',
    icon: 'code-working-outline',
    color: '#7c3aed',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { name: 'sayac', op: 'set', value: '1' },
  },
  delay: {
    type: 'delay',
    category: 'flow',
    title: 'Bekle',
    icon: 'time-outline',
    color: '#64748b',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { random: false, ms: 500, minMs: 250, maxMs: 750 },
  },
  loop: {
    type: 'loop',
    category: 'flow',
    title: 'Döngü / Tekrarla',
    icon: 'repeat-outline',
    color: '#64748b',
    hasIn: true,
    outs: [
      { id: 'body', label: 'Döngü' },
      { id: 'done', label: 'Bitti' },
    ],
    defaultParams: { count: 5, infinite: false },
  },
  sequence: {
    type: 'sequence',
    category: 'flow',
    title: 'Sıralayıcı',
    icon: 'git-branch-outline',
    color: '#64748b',
    hasIn: true,
    outs: [
      { id: 'then0', label: '0' },
      { id: 'then1', label: '1' },
      { id: 'then2', label: '2' },
    ],
    defaultParams: {},
  },
  random_branch: {
    type: 'random_branch',
    category: 'flow',
    title: 'Rastgele Dal',
    icon: 'shuffle-outline',
    color: '#7c3aed',
    hasIn: true,
    outs: [
      { id: 'out0', label: 'Dal 0' },
      { id: 'out1', label: 'Dal 1' },
      { id: 'out2', label: 'Dal 2' },
    ],
    defaultParams: {},
  },
  run_submacro: {
    type: 'run_submacro',
    category: 'flow',
    title: 'Alt Makro Çalıştır',
    icon: 'layers-outline',
    color: '#64748b',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { macroId: '', macroName: '' },
  },
  stop: {
    type: 'stop',
    category: 'flow',
    title: 'Durdur',
    icon: 'stop-circle-outline',
    color: '#64748b',
    hasIn: true,
    outs: [],
    defaultParams: {},
  },
  control_action: {
    type: 'control_action',
    category: 'controls',
    title: 'Kontrol Eylemi',
    icon: 'grid-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { action: 'play_pause', label: 'Oynat / Duraklat' },
  },
  audio_action: {
    type: 'audio_action',
    category: 'controls',
    title: 'Ses Eylemi',
    icon: 'mic-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { action: 'mute_toggle' },
  },
  media_action: {
    type: 'media_action',
    category: 'controls',
    title: 'Medya Kontrolü',
    icon: 'musical-notes-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { action: 'play_pause' },
  },
  volume_set: {
    type: 'volume_set',
    category: 'controls',
    title: 'Ses Ayarla',
    icon: 'volume-high-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { mode: 'set', value: 70 },
  },
  brightness_set: {
    type: 'brightness_set',
    category: 'controls',
    title: 'Parlaklık Ayarla',
    icon: 'sunny-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { value: 80 },
  },
  power_action: {
    type: 'power_action',
    category: 'controls',
    title: 'Güç İşlemi',
    icon: 'power-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { action: 'lock' },
  },
  system_action: {
    type: 'system_action',
    category: 'controls',
    title: 'Sistem Komutu',
    icon: 'desktop-outline',
    color: '#ea580c',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { command: 'show_desktop' },
  },
  mouse_move: {
    type: 'mouse_move',
    category: 'mouse',
    title: 'Fareyi Taşı',
    icon: 'move-outline',
    color: '#0891b2',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { mode: 'abs', x: 960, y: 540, dx: 50, dy: 0, varName: '', durationMs: 0 },
  },
  mouse_click: {
    type: 'mouse_click',
    category: 'mouse',
    title: 'Fare Tıkla',
    icon: 'radio-button-on-outline',
    color: '#0891b2',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { button: 'left', clickType: 'single', useCoords: false, x: 960, y: 540 },
  },
  mouse_hold: {
    type: 'mouse_hold',
    category: 'mouse',
    title: 'Fare Basılı Tut',
    icon: 'hand-left-outline',
    color: '#0891b2',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { button: 'left', durationMs: 0 },
  },
  mouse_release: {
    type: 'mouse_release',
    category: 'mouse',
    title: 'Fareyi Bırak',
    icon: 'hand-right-outline',
    color: '#0891b2',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { button: 'all' },
  },
  mouse_drag: {
    type: 'mouse_drag',
    category: 'mouse',
    title: 'Fare Sürükle',
    icon: 'resize-outline',
    color: '#0891b2',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { button: 'left', x1: 400, y1: 400, x2: 900, y2: 400, durationMs: 350 },
  },
  mouse_scroll: {
    type: 'mouse_scroll',
    category: 'mouse',
    title: 'Tekerlek Kaydır',
    icon: 'swap-vertical-outline',
    color: '#0891b2',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { direction: 'down', amount: 3 },
  },
  key_press: {
    type: 'key_press',
    category: 'keyboard',
    title: 'Tuş / Kısayol',
    icon: 'keypad-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { keys: 'Ctrl+C' },
  },
  key_hold: {
    type: 'key_hold',
    category: 'keyboard',
    title: 'Tuş Basılı Tut',
    icon: 'arrow-down-circle-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { key: 'Shift', durationMs: 0 },
  },
  key_release: {
    type: 'key_release',
    category: 'keyboard',
    title: 'Tuş Bırak',
    icon: 'arrow-up-circle-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { key: 'all' },
  },
  type_text: {
    type: 'type_text',
    category: 'keyboard',
    title: 'Metin Yaz',
    icon: 'text-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { text: 'Merhaba Dünya!', intervalMs: 10 },
  },
  paste_text: {
    type: 'paste_text',
    category: 'keyboard',
    title: 'Metni Yapıştır',
    icon: 'return-down-forward-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { text: '' },
  },
  clipboard_set: {
    type: 'clipboard_set',
    category: 'keyboard',
    title: 'Panoya Yaz',
    icon: 'clipboard-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { text: '' },
  },
  clear_clipboard: {
    type: 'clear_clipboard',
    category: 'keyboard',
    title: 'Panoyu Temizle',
    icon: 'trash-outline',
    color: '#2563eb',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: {},
  },
  open_target: {
    type: 'open_target',
    category: 'window_net',
    title: 'Uygulama / URL Aç',
    icon: 'open-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { target: 'https://google.com' },
  },
  focus_window: {
    type: 'focus_window',
    category: 'window_net',
    title: 'Pencereye Odaklan',
    icon: 'browsers-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { title: '' },
  },
  window_control: {
    type: 'window_control',
    category: 'window_net',
    title: 'Pencere Kontrolü',
    icon: 'resize-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { action: 'maximize', title: '' },
  },
  close_process: {
    type: 'close_process',
    category: 'window_net',
    title: 'Süreci Kapat',
    icon: 'close-circle-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { processName: '' },
  },
  screenshot_save: {
    type: 'screenshot_save',
    category: 'window_net',
    title: 'Ekran Görüntüsü Kaydet',
    icon: 'camera-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { path: '' },
  },
  play_beep: {
    type: 'play_beep',
    category: 'window_net',
    title: 'Sesli Uyarı (Beep)',
    icon: 'notifications-circle-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { frequency: 880, durationMs: 200 },
  },
  pc_notification: {
    type: 'pc_notification',
    category: 'window_net',
    title: 'PC Bildirimi',
    icon: 'notifications-outline',
    color: '#059669',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { title: 'SirinduzDeck', message: 'Makro tamamlandı' },
  },
  http_request: {
    type: 'http_request',
    category: 'window_net',
    title: 'HTTP İsteği',
    icon: 'cloud-outline',
    color: '#0d9488',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { method: 'GET', url: 'https://', body: '' },
  },
  run_cmd: {
    type: 'run_cmd',
    category: 'window_net',
    title: 'Komut Çalıştır (CMD)',
    icon: 'terminal-outline',
    color: '#0d9488',
    hasIn: true,
    outs: [{ id: 'out', label: '' }],
    defaultParams: { command: '', wait: true },
  },
};

const PALETTE_PRESETS = [
  {
    presetId: 'set_var_cursor',
    type: 'set_var',
    category: 'mouse',
    title: 'Fare Konumunu Değişkene Kaydet',
    icon: 'locate-outline',
    color: '#0891b2',
    defaultParams: { name: 'konum', op: 'cursor', format: 'x,y' },
    presetParams: { name: 'konum', op: 'cursor', format: 'x,y' },
  },
];

function uid(prefix = 'n') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getConditionSubtitle(p) {
  const ct = p.conditionType || p.condition || 'active_window';
  if (ct === 'active_window') return p.value ? `Pencere: ${p.value}` : 'Aktif Pencere';
  if (ct === 'process_running') return p.value ? `Süreç: ${p.value}` : 'Çalışan Süreç';
  if (ct === 'pixel_color') return `${p.x ?? 0},${p.y ?? 0} • ${p.colorHex || '#000000'}`;
  if (ct === 'clipboard_contains') return p.value ? `Pano: "${String(p.value).slice(0, 14)}"` : 'Pano İçeriği';
  if (ct === 'var_compare') return `${p.varName || p.key || 'sayac'} ${p.op || p.operator || '=='} ${p.value ?? ''}`;
  if (ct === 'time_range') return `${p.startTime || '09:00'} – ${p.endTime || '18:00'}`;
  if (ct === 'keyPressed' || ct === 'key_pressed') {
    const k = p.key || (p.keyCode ? formatVkHex(p.keyCode) : 'Space');
    const m = p.mode === 'toggle' ? 'Aç/Kapa' : 'Basılı Tut';
    return `Tuş: ${k} (${m})`;
  }
  return ct;
}

function getNodeSubtitle(node) {
  const p = (node && node.params) || {};
  switch (node.type) {
    case 'start':
      return 'Akış Başlangıcı';
    case 'branch':
      return getConditionSubtitle(p);
    case 'wait_until':
      return `${getConditionSubtitle(p)} (${p.timeoutMs ?? 10000}ms)`;
    case 'set_var': {
      const curOp = p.op || p.mode || 'set';
      const varName = p.name || p.key || 'sayac';
      if (curOp === 'cursor') {
        return `${varName} = Fare (${p.format === 'x, y' ? 'X, Y' : 'X,Y'})`;
      }
      const opSym = curOp === 'add' ? '+=' : curOp === 'sub' ? '-=' : curOp === 'toggle' ? '⇄' : '=';
      return `${varName} ${opSym}${curOp === 'toggle' ? '' : ` ${p.value ?? ''}`}`;
    }
    case 'delay':
      return p.random ? `${p.minMs ?? 200}–${p.maxMs ?? 600} ms (Rastgele)` : `${p.ms ?? 500} ms bekle`;
    case 'loop':
      return p.infinite ? '∞ Sonsuz' : `${p.count ?? 5} kez tekrarla`;
    case 'sequence':
      return 'Sıralı 3 dal (0 → 1 → 2)';
    case 'random_branch':
      return 'Rastgele 3 dal (0 / 1 / 2)';
    case 'run_submacro':
      return p.macroName || (p.macroId ? `Alt makro: ${p.macroId}` : 'Makro seçilmedi');
    case 'stop':
      return 'Makroyu bitir';
    case 'control_action':
      return p.label || p.action || 'Eylem seçilmedi';
    case 'audio_action': {
      const a = AUDIO_ACTION_OPTIONS.find((x) => x.id === (p.action || p.mode));
      return a ? a.label : p.action || p.mode || 'Ses eylemi';
    }
    case 'power_action': {
      const pw = POWER_ACTION_OPTIONS.find((x) => x.id === (p.action || p.mode));
      return pw ? pw.label : p.action || p.mode || 'Güç işlemi';
    }
    case 'mouse_move': {
      const durTxt = p.durationMs > 0 ? ` • ${p.durationMs}ms` : '';
      if (p.mode === 'var') {
        const vn = String(p.varName || '').trim() || 'değişken';
        const ox = Number(p.dx) || 0;
        const oy = Number(p.dy) || 0;
        const offTxt = ox || oy ? ` (${ox >= 0 ? '+' : ''}${ox}, ${oy >= 0 ? '+' : ''}${oy})` : '';
        return `𝑥 ${vn}${offTxt}${durTxt}`;
      }
      return p.mode === 'rel'
        ? `Δ ${p.dx ?? 0}, ${p.dy ?? 0}${durTxt}`
        : `${p.x ?? 0}, ${p.y ?? 0}${durTxt}`;
    }
    case 'mouse_click': {
      const b = MOUSE_BTN_LABELS[p.button] || 'Sol Tık';
      const c = p.clickType === 'double' ? 'Çift' : 'Tek';
      return p.useCoords ? `${b} (${c}) • ${p.x ?? 0}, ${p.y ?? 0}` : `${b} • ${c}`;
    }
    case 'mouse_hold':
      return `${MOUSE_BTN_LABELS[p.button] || 'Sol Tık'}${p.durationMs > 0 ? ` • ${p.durationMs} ms` : ' • Süresiz'}`;
    case 'mouse_release':
      return `${MOUSE_BTN_LABELS[p.button] || 'Tümü'} bırak`;
    case 'mouse_drag':
      return `${p.x1 ?? 0},${p.y1 ?? 0} → ${p.x2 ?? 0},${p.y2 ?? 0} (${p.durationMs ?? 300}ms)`;
    case 'mouse_scroll':
      return `${p.direction === 'down' ? 'Aşağı ↓' : 'Yukarı ↑'} • ${p.amount ?? 3} adım`;
    case 'key_press':
      return p.keys || 'Enter';
    case 'key_hold':
      return `${p.key || 'Shift'}${p.durationMs > 0 ? ` • ${p.durationMs} ms` : ' • Süresiz'}`;
    case 'key_release':
      return p.key === 'all' || !p.key ? 'Tüm Tuşlar' : p.key;
    case 'type_text': {
      const t = String(p.text || '');
      return t ? `"${t.slice(0, 22)}${t.length > 22 ? '…' : ''}"` : 'Metin girilmedi';
    }
    case 'paste_text': {
      const t = String(p.text || '');
      return t ? `Yapıştır: "${t.slice(0, 16)}${t.length > 16 ? '…' : ''}"` : 'Panoyu yapıştır';
    }
    case 'open_target':
      return p.target || 'Hedef seçilmedi';
    case 'focus_window':
      return p.title || p.query || 'Başlık girilmedi';
    case 'window_control': {
      const wc = WINDOW_CONTROL_OPTIONS.find((x) => x.id === (p.action || p.mode));
      return `${wc ? wc.label : p.action || p.mode || 'Kontrol'}${p.title ? ` • ${p.title}` : ''}`;
    }
    case 'close_process':
      return p.processName || 'Süreç adı girilmedi';
    case 'screenshot_save':
      return p.path || 'Varsayılan klasör';
    case 'play_beep':
      return `${p.frequency ?? 880} Hz • ${p.durationMs ?? 200} ms`;
    case 'pc_notification':
      return p.title || p.message || 'Bildirim';
    case 'http_request':
      return `${p.method || 'GET'} ${p.url || ''}`.trim();
    case 'run_cmd':
      return p.command ? String(p.command).slice(0, 26) : 'Komut girilmedi';
    case 'volume_set':
      return p.mode === 'mute' ? 'Sessize Al / Aç' : `Ses %${p.value ?? 50}`;
    case 'brightness_set':
      return `Parlaklık %${p.value ?? 80}`;
    case 'media_action': {
      const m = MEDIA_ACTION_OPTIONS.find((x) => x.id === p.action);
      return m ? m.label : 'Oynat / Duraklat';
    }
    case 'clipboard_set': {
      const t = String(p.text || '');
      return t ? `"${t.slice(0, 20)}${t.length > 20 ? '…' : ''}"` : 'Boş metin';
    }
    case 'clear_clipboard':
      return 'PC panosunu sıfırla';
    case 'system_action': {
      const found = SYSTEM_CMD_OPTIONS.find((x) => x.id === p.command);
      return found ? found.label : p.command || 'Komut';
    }
    default:
      return node.type;
  }
}

export const STARTER_TEMPLATES = [
  {
    key: 'tpl_game_mode',
    cat: 'Oyun',
    grp: 'Oyun',
    name: 'Oyun Modu',
    desc: 'Sıralayıcı ile masaüstünü temizler, sesi %80 yapar, parlaklığı artırır ve Xbox Game Bar (Win+G) açar.',
    icon: 'game-controller-outline',
    color: '#10b981',
    build: () => {
      const nStart = uid('n');
      const nSeq = uid('n');
      const nDesk = uid('n');
      const nVol = uid('n');
      const nBright = uid('n');
      const nDelay = uid('n');
      const nGameBar = uid('n');
      return {
        id: uid('macro'),
        name: 'Oyun Modu',
        icon: 'game-controller-outline',
        color: '#10b981',
        nodes: [
          { id: nStart, type: 'start', x: 40, y: 140, params: {} },
          { id: nSeq, type: 'sequence', x: 280, y: 120, params: {} },
          { id: nDesk, type: 'system_action', x: 540, y: 30, params: { command: 'show_desktop' } },
          { id: nVol, type: 'volume_set', x: 790, y: 30, params: { mode: 'set', value: 80 } },
          { id: nBright, type: 'brightness_set', x: 540, y: 150, params: { value: 95 } },
          { id: nDelay, type: 'delay', x: 540, y: 270, params: { random: false, ms: 300, minMs: 200, maxMs: 500 } },
          { id: nGameBar, type: 'key_press', x: 790, y: 270, params: { keys: 'Win+G' } },
        ],
        edges: [
          { id: uid('e'), fromNode: nStart, fromPin: 'out', toNode: nSeq, toPin: 'in' },
          { id: uid('e'), fromNode: nSeq, fromPin: 'then0', toNode: nDesk, toPin: 'in' },
          { id: uid('e'), fromNode: nDesk, fromPin: 'out', toNode: nVol, toPin: 'in' },
          { id: uid('e'), fromNode: nSeq, fromPin: 'then1', toNode: nBright, toPin: 'in' },
          { id: uid('e'), fromNode: nSeq, fromPin: 'then2', toNode: nDelay, toPin: 'in' },
          { id: uid('e'), fromNode: nDelay, fromPin: 'out', toNode: nGameBar, toPin: 'in' },
        ],
      };
    },
  },
  {
    key: 'tpl_auto_clicker',
    cat: 'Otomasyon',
    grp: 'Üretkenlik',
    name: 'Otomatik Tıklama Döngüsü',
    desc: 'Mevcut fare konumuna 10 kez sol tıklar, her tıklama arasında 250 ms bekler ve akışı sonlandırır.',
    icon: 'repeat-outline',
    color: '#06b6d4',
    build: () => {
      const nStart = uid('n');
      const nLoop = uid('n');
      const nClick = uid('n');
      const nDelay = uid('n');
      const nStop = uid('n');
      return {
        id: uid('macro'),
        name: 'Otomatik Tıklama Döngüsü',
        icon: 'repeat-outline',
        color: '#06b6d4',
        nodes: [
          { id: nStart, type: 'start', x: 40, y: 130, params: {} },
          { id: nLoop, type: 'loop', x: 280, y: 120, params: { count: 10 } },
          { id: nClick, type: 'mouse_click', x: 540, y: 60, params: { button: 'left', clickType: 'single', useCoords: false, x: 960, y: 540 } },
          { id: nDelay, type: 'delay', x: 790, y: 60, params: { random: false, ms: 250, minMs: 180, maxMs: 320 } },
          { id: nStop, type: 'stop', x: 540, y: 210, params: {} },
        ],
        edges: [
          { id: uid('e'), fromNode: nStart, fromPin: 'out', toNode: nLoop, toPin: 'in' },
          { id: uid('e'), fromNode: nLoop, fromPin: 'body', toNode: nClick, toPin: 'in' },
          { id: uid('e'), fromNode: nClick, fromPin: 'out', toNode: nDelay, toPin: 'in' },
          { id: uid('e'), fromNode: nLoop, fromPin: 'done', toNode: nStop, toPin: 'in' },
        ],
      };
    },
  },
  ...[
    {
      key: 'tpl_afk_guard',
      cat: 'Oyun & Çalışma • Toggle',
      grp: 'Oyun',
      name: 'AFK Önleyici (∞)',
      desc: 'Fareyi 8 piksel kıpırdatıp geri alarak boşta kalma ve uyku modunu önler.',
      icon: 'walk-outline',
      color: '#22c55e',
      infinite: true,
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 290, 120, { count: 5, infinite: true }],
        ['m1', 'mouse_move', 540, 40, { mode: 'rel', dx: 8, dy: 0, durationMs: 0 }],
        ['d1', 'delay', 790, 40, { random: false, ms: 300, minMs: 200, maxMs: 500 }],
        ['m2', 'mouse_move', 1040, 40, { mode: 'rel', dx: -8, dy: 0, durationMs: 0 }],
        ['d2', 'delay', 1290, 40, { random: false, ms: 30000, minMs: 20000, maxMs: 40000 }],
      ],
      edges: [
        ['s', 'out', 'l'],
        ['l', 'body', 'm1'],
        ['m1', 'out', 'd1'],
        ['d1', 'out', 'm2'],
        ['m2', 'out', 'd2'],
      ],
    },
    {
      key: 'tpl_panic_hide',
      cat: 'Gizlilik',
      grp: 'Gizlilik & Sistem',
      name: 'Acil Gizle (Patron Tuşu)',
      desc: 'Medyayı durdurur, sesi sıfırlar ve tüm pencereleri küçültür.',
      icon: 'eye-off-outline',
      color: '#ef4444',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 290, 130, {}],
        ['a', 'media_action', 540, 20, { action: 'media_stop' }],
        ['b', 'volume_set', 540, 150, { mode: 'set', value: 0 }],
        ['c', 'window_control', 540, 280, { mode: 'minimize_all', action: 'minimize_all', title: '' }],
      ],
      edges: [
        ['s', 'out', 'q'],
        ['q', 'then0', 'a'],
        ['q', 'then1', 'b'],
        ['q', 'then2', 'c'],
      ],
    },
    {
      key: 'tpl_safe_lock',
      cat: 'Sistem',
      grp: 'Gizlilik & Sistem',
      name: 'Güvenli PC Kilitle',
      desc: 'Medyayı durdurur, panoyu temizler ve Windows oturumunu kilitler.',
      icon: 'lock-closed-outline',
      color: '#8b5cf6',
      nodes: [
        ['s', 'start', 40, 100, {}],
        ['a', 'media_action', 290, 90, { action: 'media_stop' }],
        ['b', 'clear_clipboard', 540, 90, {}],
        ['c', 'delay', 790, 90, { random: false, ms: 300, minMs: 200, maxMs: 500 }],
        ['d', 'power_action', 1040, 90, { mode: 'lock', action: 'lock' }],
      ],
      edges: [
        ['s', 'out', 'a'],
        ['a', 'out', 'b'],
        ['b', 'out', 'c'],
        ['c', 'out', 'd'],
      ],
    },
    {
      key: 'tpl_smart_spotify',
      cat: 'Medya & Mantık',
      grp: 'Medya',
      name: 'Akıllı Spotify Kontrolü',
      desc: 'Spotify açıksa öne getirip oynat/duraklat yapar, kapalıysa başlatır.',
      icon: 'musical-notes-outline',
      color: '#1db954',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['b', 'branch', 290, 120, { conditionType: 'process_running', value: 'Spotify' }],
        ['f', 'focus_window', 560, 20, { query: 'Spotify', title: 'Spotify' }],
        ['m', 'media_action', 810, 20, { action: 'play_pause' }],
        ['o', 'open_target', 560, 200, { target: 'spotify:' }],
        ['n', 'pc_notification', 810, 200, { title: 'SirinduzDeck', message: 'Spotify başlatılıyor...' }],
      ],
      edges: [
        ['s', 'out', 'b'],
        ['b', 'true', 'f'],
        ['f', 'out', 'm'],
        ['b', 'false', 'o'],
        ['o', 'out', 'n'],
      ],
    },
    {
      key: 'tpl_screenshot_notify',
      cat: 'Üretkenlik',
      grp: 'Üretkenlik',
      name: 'Ekran Görüntüsü & Bildirim',
      desc: 'Ekran görüntüsü alır, uyarı sesi çalar ve kayıt bildirimi gösterir.',
      icon: 'camera-outline',
      color: '#06b6d4',
      nodes: [
        ['s', 'start', 40, 100, {}],
        ['a', 'screenshot_save', 290, 90, {}],
        ['b', 'play_beep', 540, 90, { frequency: 880, durationMs: 200 }],
        ['c', 'pc_notification', 790, 90, { title: 'SirinduzDeck', message: 'Ekran görüntüsü Pictures\\SirinduzDeck klasörüne kaydedildi' }],
      ],
      edges: [
        ['s', 'out', 'a'],
        ['a', 'out', 'b'],
        ['b', 'out', 'c'],
      ],
    },
    {
      key: 'tpl_night_mode',
      cat: 'Medya',
      grp: 'Medya',
      name: 'Gece / Film Modu',
      desc: 'Parlaklığı %20, sesi %30 yapar ve bildirim gösterir.',
      icon: 'moon-outline',
      color: '#6366f1',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 290, 130, {}],
        ['a', 'brightness_set', 540, 20, { value: 20 }],
        ['b', 'volume_set', 540, 150, { mode: 'set', value: 30 }],
        ['c', 'pc_notification', 540, 280, { title: 'SirinduzDeck', message: 'Gece Modu Aktif' }],
      ],
      edges: [
        ['s', 'out', 'q'],
        ['q', 'then0', 'a'],
        ['q', 'then1', 'b'],
        ['q', 'then2', 'c'],
      ],
    },
    {
      key: 'tpl_focus_meeting',
      cat: 'Üretkenlik',
      grp: 'Üretkenlik',
      name: 'Toplantı & Odak Modu',
      desc: 'Mikrofonu değiştirir, sesi %35 yapar, panoyu temizler ve bildirir.',
      icon: 'mic-off-outline',
      color: '#f97316',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 290, 130, {}],
        ['a', 'audio_action', 540, 20, { mode: 'mic_mute_toggle', action: 'mic_mute_toggle' }],
        ['b', 'clear_clipboard', 790, 20, {}],
        ['c', 'volume_set', 540, 160, { mode: 'set', value: 35 }],
        ['d', 'pc_notification', 540, 290, { title: 'SirinduzDeck', message: 'Odak Modu Hazır' }],
      ],
      edges: [
        ['s', 'out', 'q'],
        ['q', 'then0', 'a'],
        ['a', 'out', 'b'],
        ['q', 'then1', 'c'],
        ['q', 'then2', 'd'],
      ],
    },
    {
      key: 'tpl_auto_scroll',
      cat: 'Okuma • Toggle',
      grp: 'Tarayıcı & Okuma',
      name: 'Otomatik Sayfa Kaydırıcı (∞)',
      desc: 'Sayfayı 1,5 saniyede bir aşağı kaydırarak eller serbest okuma sağlar.',
      icon: 'swap-vertical-outline',
      color: '#14b8a6',
      infinite: true,
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 290, 120, { count: 5, infinite: true }],
        ['a', 'mouse_scroll', 540, 40, { direction: 'down', amount: 3 }],
        ['d', 'delay', 790, 40, { random: false, ms: 1500, minMs: 1000, maxMs: 2000 }],
      ],
      edges: [
        ['s', 'out', 'l'],
        ['l', 'body', 'a'],
        ['a', 'out', 'd'],
      ],
    },
    {
      key: 'tpl_auto_refresh',
      cat: 'Tarayıcı • Toggle',
      grp: 'Tarayıcı & Okuma',
      name: 'Otomatik Sayfa Yenile (F5 ∞)',
      desc: 'Canlı sayfaları ve panoları 10 saniyede bir F5 ile yeniler.',
      icon: 'refresh-outline',
      color: '#eab308',
      infinite: true,
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 290, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 540, 40, { keys: 'F5' }],
        ['d', 'delay', 790, 40, { random: false, ms: 10000, minMs: 8000, maxMs: 12000 }],
      ],
      edges: [
        ['s', 'out', 'l'],
        ['l', 'body', 'a'],
        ['a', 'out', 'd'],
      ],
    },
    {
      key: 'tpl_search_selection',
      cat: 'Tarayıcı & Klavye',
      grp: 'Tarayıcı & Okuma',
      name: 'Seçili Metni Yeni Sekmede Ara',
      desc: 'Seçili metni kopyalar, yeni sekme açar, yapıştırır ve arar.',
      icon: 'search-outline',
      color: '#3b82f6',
      nodes: [
        ['s', 'start', 40, 100, {}],
        ['a', 'key_press', 290, 90, { keys: 'Ctrl+C' }],
        ['b', 'delay', 540, 90, { random: false, ms: 150, minMs: 100, maxMs: 200 }],
        ['c', 'key_press', 790, 90, { keys: 'Ctrl+T' }],
        ['d', 'delay', 1040, 90, { random: false, ms: 250, minMs: 150, maxMs: 350 }],
        ['e', 'key_press', 1290, 90, { keys: 'Ctrl+V' }],
        ['f', 'delay', 1540, 90, { random: false, ms: 120, minMs: 80, maxMs: 160 }],
        ['g', 'key_press', 1790, 90, { keys: 'Enter' }],
      ],
      edges: [
        ['s', 'out', 'a'],
        ['a', 'out', 'b'],
        ['b', 'out', 'c'],
        ['c', 'out', 'd'],
        ['d', 'out', 'e'],
        ['e', 'out', 'f'],
        ['f', 'out', 'g'],
      ],
    },
    ...[
      ['tpl_fast_rclick', 'Oyun • Toggle', 'Oyun', 'Hızlı Sağ Tık (∞)', 'Yerleştirme ve hızlı eşya kullanımı için sürekli sağ tıklar.', 'radio-button-on-outline', '#f43f5e', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'mouse_click', 540, 40, { button: 'right', clickType: 'single', useCoords: false }], ['d', 'delay', 790, 40, { random: false, ms: 120, minMs: 80, maxMs: 160 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_hold_left', 'Oyun • Toggle', 'Oyun', 'Sol Tık Basılı Tut — Kazma / Toplama (∞)', 'Sol fare tuşunu kapatana kadar basılı tutar, durunca bırakır.', 'hand-left-outline', '#f59e0b', [['s', 'start', 40, 130, {}], ['h', 'mouse_hold', 290, 120, { button: 'left', durationMs: 0 }], ['l', 'loop', 540, 120, { count: 5, infinite: true }], ['d', 'delay', 790, 40, { random: false, ms: 500, minMs: 300, maxMs: 700 }]], [['s', 'out', 'h'], ['h', 'out', 'l'], ['l', 'body', 'd']]],
      ['tpl_walk_w', 'Oyun • Toggle', 'Oyun', 'Otomatik İleri Yürü — W Basılı Tut (∞)', 'W tuşunu kapatana kadar basılı tutarak otomatik ileri yürür.', 'walk-outline', '#84cc16', [['s', 'start', 40, 130, {}], ['h', 'key_hold', 290, 120, { key: 'W', durationMs: 0 }], ['l', 'loop', 540, 120, { count: 5, infinite: true }], ['d', 'delay', 790, 40, { random: false, ms: 500, minMs: 300, maxMs: 700 }]], [['s', 'out', 'h'], ['h', 'out', 'l'], ['l', 'body', 'd']]],
      ['tpl_auto_jump', 'Oyun • Toggle', 'Oyun', 'Otomatik Zıplama — Space (∞)', 'Oyunlarda 0,8 saniyede bir Space tuşuyla zıplar.', 'arrow-up-circle-outline', '#a855f7', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'key_press', 540, 40, { keys: 'Space' }], ['d', 'delay', 790, 40, { random: false, ms: 800, minMs: 600, maxMs: 1000 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_spam_e', 'Oyun • Toggle', 'Oyun', 'Hızlı Etkileşim — E Tuşu (∞)', 'Etkileşim, toplama ve loot için E tuşuna sürekli basar.', 'hand-right-outline', '#0ea5e9', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'key_press', 540, 40, { keys: 'E' }], ['d', 'delay', 790, 40, { random: false, ms: 150, minMs: 100, maxMs: 200 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_auto_save', 'Üretkenlik • Toggle', 'Üretkenlik', 'Otomatik Kayıt — Ctrl+S (∞)', 'Açık çalışmayı 45 saniyede bir Ctrl+S ile kaydeder.', 'save-outline', '#2dd4bf', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'key_press', 540, 40, { keys: 'Ctrl+S' }], ['d', 'delay', 790, 40, { random: false, ms: 45000, minMs: 40000, maxMs: 50000 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_tab_cycle', 'Tarayıcı • Toggle', 'Tarayıcı & Okuma', 'Otomatik Sekme Döngüsü — Ctrl+Tab (∞)', 'Açık sekmeleri 8 saniyede bir gezerek panoları izler.', 'albums-outline', '#fb923c', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'key_press', 540, 40, { keys: 'Ctrl+Tab' }], ['d', 'delay', 790, 40, { random: false, ms: 8000, minMs: 6000, maxMs: 10000 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_slide_next', 'Sunum • Toggle', 'Üretkenlik', 'Otomatik Slayt / Galeri İlerletici (∞)', 'Sunum veya galeriyi 5 saniyede bir sağ ok ile ilerletir.', 'images-outline', '#e879f9', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'key_press', 540, 40, { keys: 'Right' }], ['d', 'delay', 790, 40, { random: false, ms: 5000, minMs: 4000, maxMs: 6000 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_timelapse', 'Üretkenlik • Toggle', 'Üretkenlik', 'Otomatik Timelapse Ekran Görüntüsü (∞)', '30 saniyede bir Pictures\\SirinduzDeck klasörüne ekran görüntüsü kaydeder.', 'camera-outline', '#38bdf8', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['a', 'screenshot_save', 540, 40, {}], ['d', 'delay', 790, 40, { random: false, ms: 30000, minMs: 25000, maxMs: 35000 }]], [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']]],
      ['tpl_clip_shield', 'Gizlilik • Toggle', 'Gizlilik & Sistem', 'Pano Gizlilik Kalkanı (∞)', 'Aktifken PC panosunu 45 saniyede bir temizler.', 'shield-checkmark-outline', '#ef4444', [['s', 'start', 40, 130, {}], ['l', 'loop', 290, 120, { count: 5, infinite: true }], ['d', 'delay', 540, 40, { random: false, ms: 45000, minMs: 40000, maxMs: 50000 }], ['c', 'clear_clipboard', 790, 40, {}]], [['s', 'out', 'l'], ['l', 'body', 'd'], ['d', 'out', 'c']]],
    ].map(([key, cat, grp, name, desc, icon, color, nodes, edges]) => ({ key, cat, grp, name, desc, icon, color, infinite: true, nodes, edges })),
  ].map((spec) => ({
    key: spec.key,
    cat: spec.cat,
    infinite: Boolean(spec.infinite),
    grp: spec.grp,
    name: spec.name,
    desc: spec.desc,
    icon: spec.icon,
    color: spec.color,
    build: () => {
      const ids = {};
      spec.nodes.forEach((n) => {
        ids[n[0]] = uid('n');
      });
      return {
        id: uid('macro'),
        name: spec.name,
        icon: spec.icon,
        color: spec.color,
        repeatInfinite: false,
        repeatDelayMs: 100,
        nodes: spec.nodes.map((n) => ({ id: ids[n[0]], type: n[1], x: n[2], y: n[3], params: { ...n[4] } })),
        edges: spec.edges.map((e) => ({ id: uid('e'), fromNode: ids[e[0]], fromPin: e[1], toNode: ids[e[2]], toPin: 'in' })),
      };
    },
  })),
];

const TEMPLATE_GROUPS = ['Tümü', 'Toggle (∞)', 'Oyun', 'Gizlilik & Sistem', 'Medya', 'Üretkenlik', 'Tarayıcı & Okuma'];

function createBlankMacro() {
  return {
    id: uid('macro'),
    name: 'Yeni Makro',
    icon: 'git-network-outline',
    customIcon: '',
    color: '#3b82f6',
    repeatInfinite: false,
    repeatDelayMs: 100,
    nodes: [{ id: uid('n'), type: 'start', x: 60, y: 130, params: {} }],
    edges: [],
  };
}

function cloneMacroWithFreshIds(macro, copyName = false) {
  const idMap = {};
  const nodes = (macro.nodes || []).map((n) => {
    const nid = uid('n');
    idMap[n.id] = nid;
    return {
      id: nid,
      type: n.type,
      x: Number(n.x) || 0,
      y: Number(n.y) || 0,
      params: { ...(n.params || {}) },
    };
  });
  const edges = (macro.edges || [])
    .map((e) => {
      const fromNode = idMap[e.fromNode];
      const toNode = idMap[e.toNode];
      if (!fromNode || !toNode) return null;
      return {
        id: uid('e'),
        fromNode,
        fromPin: e.fromPin || 'out',
        toNode,
        toPin: e.toPin || 'in',
      };
    })
    .filter(Boolean);
  return {
    id: uid('macro'),
    name: copyName ? `${macro.name} (Kopya)` : macro.name,
    icon: macro.icon || 'git-network-outline',
    customIcon: macro.customIcon || '',
    color: macro.color || '#3b82f6',
    repeatInfinite: Boolean(macro.repeatInfinite),
    repeatDelayMs: Number.isFinite(Number(macro.repeatDelayMs)) ? Math.max(15, Math.round(Number(macro.repeatDelayMs))) : 100,
    nodes,
    edges,
  };
}

function getPinWorldPos(node, pinType, pinId) {
  const def = NODE_DEFS[node.type] || NODE_DEFS.delay;
  if (pinType === 'in') {
    return { x: node.x, y: node.y + PIN_BASE_Y };
  }
  const idx = Math.max(0, (def.outs || []).findIndex((o) => o.id === pinId));
  return {
    x: node.x + NODE_W,
    y: node.y + PIN_BASE_Y + idx * PIN_ROW_H,
  };
}

function buildOrthogonalSegments(x1, y1, x2, y2) {
  const segs = [];
  const pushH = (ax, bx, y) => {
    const left = Math.min(ax, bx);
    const w = Math.abs(bx - ax);
    if (w >= 1) segs.push({ dir: 'h', x: left, y, len: w });
  };
  const pushV = (x, ay, by) => {
    const top = Math.min(ay, by);
    const h = Math.abs(by - ay);
    if (h >= 1) segs.push({ dir: 'v', x, y: top, len: h });
  };

  if (x2 >= x1 + 22) {
    const midX = Math.round((x1 + x2) / 2);
    pushH(x1, midX, y1);
    pushV(midX, y1, y2);
    pushH(midX, x2, y2);
    return { segs, midX, midY: Math.round((y1 + y2) / 2) };
  }

  const outX = x1 + 24;
  const inX = x2 - 24;
  const midY = Math.abs(y2 - y1) > 90 ? Math.round((y1 + y2) / 2) : Math.min(y1, y2) - 62;
  pushH(x1, outX, y1);
  pushV(outX, y1, midY);
  pushH(outX, inX, midY);
  pushV(inX, midY, y2);
  pushH(inX, x2, y2);
  return { segs, midX: Math.round((outX + inX) / 2), midY };
}

function autoArrangeGraph(nodes, edges) {
  const start = nodes.find((n) => n.type === 'start') || nodes[0];
  if (!start) return nodes;
  const depthMap = new Map();
  const orderInCol = new Map();
  const queue = [{ id: start.id, col: 0 }];
  depthMap.set(start.id, 0);

  while (queue.length > 0) {
    const cur = queue.shift();
    const outEdges = edges.filter((e) => e.fromNode === cur.id);
    outEdges.forEach((e) => {
      if (!depthMap.has(e.toNode)) {
        const nextCol = cur.col + 1;
        depthMap.set(e.toNode, nextCol);
        queue.push({ id: e.toNode, col: nextCol });
      }
    });
  }

  const cols = new Map();
  nodes.forEach((n) => {
    if (depthMap.has(n.id)) {
      const c = depthMap.get(n.id);
      if (!cols.has(c)) cols.set(c, []);
      cols.get(c).push(n.id);
    }
  });

  cols.forEach((ids) => {
    ids.forEach((id, rowIdx) => orderInCol.set(id, rowIdx));
  });

  let maxBottom = 60;
  const positioned = nodes.map((n) => {
    if (!depthMap.has(n.id)) return n;
    const col = depthMap.get(n.id);
    const row = orderInCol.get(n.id) || 0;
    const x = 48 + col * 252;
    const y = 72 + row * 144;
    if (y + 150 > maxBottom) maxBottom = y + 150;
    return { ...n, x, y };
  });

  let orphanIdx = 0;
  return positioned.map((n) => {
    if (depthMap.has(n.id)) return n;
    const x = 48 + (orphanIdx % 4) * 252;
    const y = maxBottom + 36 + Math.floor(orphanIdx / 4) * 144;
    orphanIdx += 1;
    return { ...n, x, y };
  });
}

const BlueprintNodeCard = React.memo(function BlueprintNodeCard({
  node,
  zoom,
  panX,
  panY,
  orientation,
  isRunningNode,
  connectFrom,
  connectedOutPins,
  hasIncoming,
  onDragMove,
  onTapOutPin,
  onTapInPin,
  onOpenInspector,
}) {
  const def = NODE_DEFS[node.type] || NODE_DEFS.delay;
  const outs = def.outs || [];
  const rowsCount = Math.max(1, outs.length);
  const z = zoom;

  const cbRef = useRef({});
  cbRef.current = { node, zoom, orientation, onDragMove };
  const dragOrigin = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const dragOrientationRef = useRef(orientation);

  useEffect(() => {
    draggingRef.current = false;
  }, [orientation]);

  const headerPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        draggingRef.current = true;
        dragOrientationRef.current = cbRef.current.orientation;
        dragOrigin.current = { x: cbRef.current.node.x, y: cbRef.current.node.y };
      },
      onPanResponderMove: (_, g) => {
        if (!draggingRef.current || dragOrientationRef.current !== cbRef.current.orientation) return;
        const curZoom = cbRef.current.zoom || 1;
        const nx = Math.round((dragOrigin.current.x + g.dx / curZoom) / 4) * 4;
        const ny = Math.round((dragOrigin.current.y + g.dy / curZoom) / 4) * 4;
        cbRef.current.onDragMove(cbRef.current.node.id, nx, ny);
      },
      onPanResponderRelease: () => {
        draggingRef.current = false;
      },
      onPanResponderTerminate: () => {
        draggingRef.current = false;
      },
    })
  ).current;

  const left = panX + node.x * z;
  const top = panY + node.y * z;
  const totalH = HEADER_H + SUB_H + rowsCount * PIN_ROW_H + 6;
  const width = NODE_W;
  const headerH = HEADER_H;
  const subH = SUB_H;
  const rowH = PIN_ROW_H;
  const subtitle = getNodeSubtitle(node);
  const isTargetable = Boolean(connectFrom && connectFrom.nodeId !== node.id && def.hasIn);

  return (
    <View
      style={{
        position: 'absolute',
        left,
        top,
        width: NODE_W * z,
        height: totalH * z,
      }}
    >
      <View
        style={[
          st.nodeCard,
          {
            left: 0,
            top: 0,
            width,
            height: totalH,
            borderRadius: 11,
            borderWidth: isRunningNode ? 2.5 : isTargetable ? 2 : 1.2,
            borderColor: isRunningNode
              ? '#22c55e'
              : isTargetable
                ? '#38bdf8'
                : 'rgba(148,163,184,0.32)',
            transform: [
              { translateX: -(NODE_W * (1 - z)) / 2 },
              { translateY: -(totalH * (1 - z)) / 2 },
              { scale: z },
            ],
          },
        ]}
      >
        <View
          {...headerPan.panHandlers}
          style={[
            st.nodeHeader,
            {
              height: headerH,
              backgroundColor: def.color,
              paddingHorizontal: 9,
              borderTopLeftRadius: 9.5,
              borderTopRightRadius: 9.5,
            },
          ]}
        >
          <Ionicons name={def.icon} size={14} color="#ffffff" />
          <Text
            style={[
              st.nodeTitle,
              {
                fontSize: 12.2,
                marginLeft: 6,
              },
            ]}
            numberOfLines={1}
          >
            {def.title}
          </Text>
          <Pressable
            onPress={() => onOpenInspector(node.id)}
            hitSlop={8}
            style={{ padding: 2 }}
          >
            <Ionicons name="options-outline" size={14} color="rgba(255,255,255,0.92)" />
          </Pressable>
        </View>

        <Pressable
          onPress={() => (isTargetable ? onTapInPin(node.id) : onOpenInspector(node.id))}
          style={[
            st.nodeSubBar,
            {
              height: subH,
              paddingHorizontal: 9,
            },
          ]}
        >
          <Text
            style={[st.nodeSubText, { fontSize: 10.8 }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </Pressable>

        <View style={{ paddingBottom: 6 }}>
        {Array.from({ length: rowsCount }).map((_, idx) => {
          const outPin = outs[idx] || null;
          const showIn = idx === 0 && def.hasIn;
          const isOutConnecting = Boolean(
            outPin && connectFrom && connectFrom.nodeId === node.id && connectFrom.pinId === outPin.id
          );
          const isOutConnected = Boolean(outPin && connectedOutPins.has(`${node.id}::${outPin.id}`));

          return (
            <View
              key={idx}
              style={{
                height: rowH,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                overflow: 'hidden',
              }}
            >
              {showIn ? (
                <Pressable
                  onPress={() => onTapInPin(node.id)}
                  hitSlop={12}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    flexShrink: 1,
                    height: rowH,
                    paddingLeft: 6,
                    paddingRight: 8,
                  }}
                >
                  <View
                    style={[
                      st.pinBadge,
                      {
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        backgroundColor: isTargetable
                          ? '#0ea5e9'
                          : hasIncoming
                            ? 'rgba(56,189,248,0.24)'
                            : 'rgba(255,255,255,0.08)',
                        borderColor: isTargetable
                          ? '#7dd3fc'
                          : hasIncoming
                            ? '#38bdf8'
                            : 'rgba(148,163,184,0.45)',
                      },
                    ]}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '800' }}>
                      ▶
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: isTargetable ? '#7dd3fc' : '#94a3b8',
                      fontSize: 10.5,
                      fontWeight: '600',
                      marginLeft: 5,
                      flexShrink: 1,
                    }}
                  >
                    Giriş
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  style={{ flex: 1, height: rowH }}
                  onPress={() => onOpenInspector(node.id)}
                />
              )}

              <Pressable
                style={{ flex: 1, minWidth: 4, height: rowH }}
                onPress={() => (isTargetable ? onTapInPin(node.id) : onOpenInspector(node.id))}
              />

              {outPin ? (
                <Pressable
                  onPress={() => onTapOutPin(node.id, outPin.id)}
                  hitSlop={12}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    flexShrink: 1,
                    height: rowH,
                    paddingRight: 6,
                    paddingLeft: 8,
                  }}
                >
                  {outPin.label ? (
                    <Text
                      numberOfLines={1}
                      style={{
                        color: isOutConnecting ? '#fde047' : outPin.color || '#cbd5e1',
                        fontSize: 10.5,
                        fontWeight: '700',
                        marginRight: 5,
                        flexShrink: 1,
                      }}
                    >
                      {outPin.label}
                    </Text>
                  ) : null}
                  <View
                    style={[
                      st.pinBadge,
                      {
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        backgroundColor: isOutConnecting
                          ? '#eab308'
                          : isOutConnected
                            ? outPin.color || def.color
                            : outPin.color
                              ? `${outPin.color}33`
                              : 'rgba(255,255,255,0.08)',
                        borderColor: isOutConnecting
                          ? '#fef08a'
                          : isOutConnected
                            ? '#ffffff'
                            : outPin.color || 'rgba(148,163,184,0.45)',
                      },
                    ]}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '800' }}>
                      ▶
                    </Text>
                  </View>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      </View>
    </View>
  );
});

const MacroBlueprintModal = React.memo(function MacroBlueprintModal({
  visible,
  onClose,
  macros,
  onSaveMacros,
  showToast,
}) {
  const { C, ACCENT, RED, isLight } = useTheme();
  const glassOn = Boolean(C.isLiquidGlass);
  const isDark = !isLight;
  const r = useResponsive();
  const blurTint =
    Platform.OS === 'ios'
      ? isDark
        ? 'systemChromeMaterialDark'
        : 'systemChromeMaterialLight'
      : isDark
        ? 'dark'
        : 'light';
  const glassTitle = glassOn ? (isDark ? '#f8fafc' : '#0f172a') : C.title;
  const glassSub = glassOn ? (isDark ? 'rgba(203,213,225,0.78)' : 'rgba(71,85,105,0.80)') : C.sub;
  const glassText = glassOn ? (isDark ? '#e2e8f0' : '#1e293b') : C.text;
  const glassBorderCol = glassOn ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)') : C.hairline;
  const glassInputBg = glassOn ? (isDark ? 'rgba(6,10,18,0.46)' : 'rgba(255,255,255,0.72)') : C.key;
  const glassSurfaceBg = glassOn ? (isDark ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.62)') : C.card || C.key;
  const glassBtnBg = glassOn ? (isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.68)') : C.subtle;
  const glassAccentRim = glassOn
    ? {
        borderRadius: 999,
        borderWidth: 1.5,
        borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
        borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
        borderRightColor: ACCENT,
        borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
        shadowColor: ACCENT,
        shadowOpacity: isDark ? 0.56 : 0.34,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 7,
        overflow: 'hidden',
      }
    : null;
  const glassAccentGloss = glassOn ? (
    <>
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
        style={{ position: 'absolute', top: 0, left: 12, right: 12, height: 1.5 }}
      />
    </>
  ) : null;
  const glassInputGlints = glassOn ? (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']
            : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']
        }
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1 }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
            : ['rgba(15,23,42,0)', 'rgba(15,23,42,0.10)', 'rgba(15,23,42,0)']
        }
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ position: 'absolute', bottom: 0, left: 14, right: 14, height: 1 }}
      />
    </>
  ) : null;
  const glassSheetBackdrop = glassOn ? (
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
          { backgroundColor: isDark ? 'rgba(4,7,14,0.72)' : 'rgba(15,23,42,0.36)' },
        ]}
      />
    </>
  ) : null;
  const glassSheetLayers = glassOn ? (
    <>
      <BlurView
        intensity={isDark ? 80 : 85}
        tint={blurTint}
        style={[StyleSheet.absoluteFill, { borderRadius: 24 }]}
        pointerEvents="none"
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: 24,
            backgroundColor: isDark ? 'rgba(14,18,28,0.86)' : 'rgba(248,250,255,0.90)',
          },
        ]}
      />
      <GlassCardSheen radius={24} isDark={isDark} />
    </>
  ) : null;

  const [viewMode, setViewMode] = useState('library');
  const [tplOpen, setTplOpen] = useState(false);
  const [tplGroup, setTplGroup] = useState('Tümü');
  const [draft, setDraft] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [canvasSize, setCanvasSize] = useState({ w: 360, h: 480 });
  const [connectFrom, setConnectFrom] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerCat, setDrawerCat] = useState('flow');
  const [drawerSearch, setDrawerSearch] = useState('');
  const [catalogActions, setCatalogActions] = useState(FALLBACK_MACRO_ACTIONS);
  const [controlSearch, setControlSearch] = useState('');
  const [controlGroup, setControlGroup] = useState('all');
  const [inspectorNodeId, setInspectorNodeId] = useState(null);
  const [keyGroupIdx, setKeyGroupIdx] = useState(0);
  const [metaSheetOpen, setMetaSheetOpen] = useState(false);
  const [capturingField, setCapturingField] = useState(null);
  const [capturedNote, setCapturedNote] = useState('');
  const [runState, setRunState] = useState({ running: false, activeMacroId: null, currentNodeId: null });

  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  const panRef = useRef({ x: 24, y: 24 });
  panRef.current = pan;
  const canvasSizeRef = useRef({ w: 360, h: 480 });
  canvasSizeRef.current = canvasSize;
  const hasMeasuredCanvasRef = useRef(false);
  const orientationRef = useRef(r.orientation);
  orientationRef.current = r.orientation;
  const bgGestureActiveRef = useRef(false);
  const bgGestureOrientationRef = useRef(r.orientation);
  const canvasRef = useRef(null);
  const canvasOriginRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0, touchX: 0, touchY: 0 });
  const pinchRef = useRef({
    active: false,
    startDist: 0,
    startZoom: 1,
    worldX: 0,
    worldY: 0,
  });

  const measureCanvasOrigin = useCallback(() => {
    if (canvasRef.current && typeof canvasRef.current.measureInWindow === 'function') {
      canvasRef.current.measureInWindow((x, y) => {
        if (Number.isFinite(x) && Number.isFinite(y)) {
          canvasOriginRef.current = { x, y };
        }
      });
    }
  }, []);

  useEffect(() => {
    bgGestureActiveRef.current = false;
    pinchRef.current.active = false;
    panStartRef.current = {
      x: panRef.current.x,
      y: panRef.current.y,
      touchX: 0,
      touchY: 0,
    };
    const rafId = requestAnimationFrame(() => {
      measureCanvasOrigin();
    });
    return () => cancelAnimationFrame(rafId);
  }, [r.orientation, r.width, r.height, measureCanvasOrigin]);

  const handleCanvasLayout = useCallback(
    (e) => {
      const { width, height } = e.nativeEvent.layout;
      const nextW = Math.round(width);
      const nextH = Math.round(height);
      if (isStaleOrientationLayout(nextW, nextH, r.isLandscape)) return;
      const prev = canvasSizeRef.current;
      if (shouldUpdateLayoutSize(prev, { w: nextW, h: nextH }, 1)) {
        if (hasMeasuredCanvasRef.current) {
          const dx = Math.round((nextW - prev.w) / 2);
          const dy = Math.round((nextH - prev.h) / 2);
          if (dx !== 0 || dy !== 0) {
            const nextPan = {
              x: panRef.current.x + dx,
              y: panRef.current.y + dy,
            };
            panRef.current = nextPan;
            setPan(nextPan);
          }
        } else {
          hasMeasuredCanvasRef.current = true;
        }
        const nextSize = { w: nextW, h: nextH };
        canvasSizeRef.current = nextSize;
        setCanvasSize(nextSize);
      }
      measureCanvasOrigin();
    },
    [r.isLandscape, measureCanvasOrigin]
  );

  const beginPinch = (t1, t2) => {
    const ox = canvasOriginRef.current.x;
    const oy = canvasOriginRef.current.y;
    const dist = Math.max(12, Math.hypot(t2.pageX - t1.pageX, t2.pageY - t1.pageY));
    const midX = (t1.pageX + t2.pageX) / 2 - ox;
    const midY = (t1.pageY + t2.pageY) / 2 - oy;
    const curZoom = zoomRef.current || 1;
    pinchRef.current = {
      active: true,
      startDist: dist,
      startZoom: curZoom,
      worldX: (midX - panRef.current.x) / curZoom,
      worldY: (midY - panRef.current.y) / curZoom,
    };
  };

  const bgPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (e, g) =>
        (e.nativeEvent.touches && e.nativeEvent.touches.length >= 2) ||
        Math.abs(g.dx) > 3 ||
        Math.abs(g.dy) > 3,
      onMoveShouldSetPanResponderCapture: (e) =>
        Boolean(e.nativeEvent.touches && e.nativeEvent.touches.length >= 2),
      onPanResponderTerminationRequest: (e) =>
        !(e.nativeEvent.touches && e.nativeEvent.touches.length >= 2),
      onPanResponderGrant: (e) => {
        measureCanvasOrigin();
        bgGestureActiveRef.current = true;
        bgGestureOrientationRef.current = orientationRef.current;
        const touches = e.nativeEvent.touches || [];
        if (touches.length >= 2) {
          beginPinch(touches[0], touches[1]);
        } else {
          pinchRef.current.active = false;
          const t = touches[0];
          panStartRef.current = {
            x: panRef.current.x,
            y: panRef.current.y,
            touchX: t ? t.pageX : 0,
            touchY: t ? t.pageY : 0,
          };
        }
      },
      onPanResponderMove: (e, g) => {
        if (!bgGestureActiveRef.current || bgGestureOrientationRef.current !== orientationRef.current) {
          return;
        }
        const touches = e.nativeEvent.touches || [];
        if (touches.length >= 2) {
          const [t1, t2] = touches;
          if (!pinchRef.current.active) {
            beginPinch(t1, t2);
            return;
          }
          const ox = canvasOriginRef.current.x;
          const oy = canvasOriginRef.current.y;
          const curDist = Math.max(12, Math.hypot(t2.pageX - t1.pageX, t2.pageY - t1.pageY));
          const rawZoom = pinchRef.current.startZoom * (curDist / pinchRef.current.startDist);
          const nextZoom = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, rawZoom)) * 1000) / 1000;
          const midX = (t1.pageX + t2.pageX) / 2 - ox;
          const midY = (t1.pageY + t2.pageY) / 2 - oy;
          const nextPanX = Math.round(midX - pinchRef.current.worldX * nextZoom);
          const nextPanY = Math.round(midY - pinchRef.current.worldY * nextZoom);
          zoomRef.current = nextZoom;
          panRef.current = { x: nextPanX, y: nextPanY };
          setZoom(nextZoom);
          setPan({ x: nextPanX, y: nextPanY });
          return;
        }
        if (touches.length === 1) {
          const t = touches[0];
          if (pinchRef.current.active) {
            pinchRef.current.active = false;
            panStartRef.current = {
              x: panRef.current.x,
              y: panRef.current.y,
              touchX: t.pageX,
              touchY: t.pageY,
            };
            return;
          }
          const dx = panStartRef.current.touchX ? t.pageX - panStartRef.current.touchX : g.dx;
          const dy = panStartRef.current.touchY ? t.pageY - panStartRef.current.touchY : g.dy;
          const nextPan = {
            x: Math.round(panStartRef.current.x + dx),
            y: Math.round(panStartRef.current.y + dy),
          };
          panRef.current = nextPan;
          setPan(nextPan);
        }
      },
      onPanResponderRelease: () => {
        bgGestureActiveRef.current = false;
        pinchRef.current.active = false;
      },
      onPanResponderTerminate: () => {
        bgGestureActiveRef.current = false;
        pinchRef.current.active = false;
      },
    })
  ).current;

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    let timer = null;

    getMacroCatalog(4000).then((res) => {
      if (!alive) return;
      if (res && Array.isArray(res.actions) && res.actions.length > 0) {
        setCatalogActions(res.actions);
      }
    });

    const pollStatus = async () => {
      const s = await getMacroStatus(2000);
      if (!alive) return;
      if (s && s.ok) {
        setRunState({
          running: Boolean(s.running),
          activeMacroId: s.activeMacroId || null,
          currentNodeId: s.currentNodeId || null,
        });
      }
      timer = setTimeout(pollStatus, s && s.running ? 260 : 1200);
    };
    pollStatus();

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [visible]);

  const notify = useCallback(
    (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    },
    [showToast]
  );

  const openMacroInEditor = useCallback((macroObj) => {
    const cloned = {
      ...macroObj,
      id: macroObj.id,
      name: macroObj.name || 'Makro',
      icon: macroObj.icon || 'git-network-outline',
      customIcon: macroObj.customIcon || '',
      color: macroObj.color || '#3b82f6',
      repeatInfinite: Boolean(macroObj.repeatInfinite),
      repeatDelayMs: Number.isFinite(Number(macroObj.repeatDelayMs)) ? Math.max(15, Math.round(Number(macroObj.repeatDelayMs))) : 100,
      nodes: (macroObj.nodes || []).map((n) => ({
        ...n,
        params: { ...(n.params || {}) },
      })),
      edges: (macroObj.edges || []).map((e) => ({ ...e })),
    };
    if (!cloned.nodes.some((n) => n.type === 'start')) {
      cloned.nodes.unshift({ id: uid('n'), type: 'start', x: 40, y: 120, params: {} });
    }
    setDraft(cloned);
    hasMeasuredCanvasRef.current = false;
    setZoom(1);
    zoomRef.current = 1;
    setPan({ x: 24, y: 24 });
    panRef.current = { x: 24, y: 24 };
    setConnectFrom(null);
    setDrawerOpen(false);
    setDrawerSearch('');
    setInspectorNodeId(null);
    setMetaSheetOpen(false);
    setViewMode('editor');
  }, []);

  const handleCreateNew = useCallback(() => {
    openMacroInEditor(createBlankMacro());
  }, [openMacroInEditor]);

  const handleUseTemplate = useCallback(
    (tpl) => {
      const fresh = cloneMacroWithFreshIds(tpl.build());
      onSaveMacros([...(Array.isArray(macros) ? macros : []), fresh]);
      openMacroInEditor(fresh);
      notify(`"${fresh.name}" şablonu eklendi`);
    },
    [macros, onSaveMacros, notify, openMacroInEditor]
  );

  const handleRunSaved = useCallback(
    async (macro) => {
      const res = await runMacro({ macroId: macro.id });
      if (res && res.ok) {
        setRunState((prev) => ({ ...prev, running: true, activeMacroId: macro.id }));
        notify(`${macro.name} çalışıyor`);
      } else {
        const localMacro = (macros || []).find((m) => m.id === macro.id);
        if (localMacro) {
          const fallback = await runMacro({ graph: localMacro });
          if (fallback && fallback.ok) {
            setRunState((prev) => ({ ...prev, running: true, activeMacroId: macro.id }));
            notify(`${macro.name} çalışıyor`);
            return;
          }
        }
        Alert.alert('Çalıştırılamadı', (res && res.message) || 'PC sunucusuna bağlanılamadı.');
      }
    },
    [macros, notify]
  );

  const handleDuplicateSaved = useCallback(
    (macro) => {
      const dup = cloneMacroWithFreshIds(macro, true);
      const next = [...(macros || []), dup];
      onSaveMacros(next);
      notify('Makro kopyalandı');
    },
    [macros, onSaveMacros, notify]
  );

  const handleDeleteSaved = useCallback(
    (macro) => {
      Alert.alert('Makroyu Sil', `"${macro.name}" kalıcı olarak silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            const next = (macros || []).filter((m) => m.id !== macro.id);
            onSaveMacros(next);
            notify('Makro silindi');
          },
        },
      ]);
    },
    [macros, onSaveMacros, notify]
  );

  const handleEmergencyStop = useCallback(async () => {
    const res = await stopMacro();
    setRunState({ running: false, activeMacroId: null, currentNodeId: null });
    if (res && res.ok) notify('Makro acil durduruldu');
    else notify('Durdurma komutu gönderildi');
  }, [notify]);

  const handleTestDraft = useCallback(async () => {
    if (!draft) return;
    const res = await runMacro({ graph: draft });
    if (res && res.ok) {
      setRunState((prev) => ({ ...prev, running: true, activeMacroId: draft.id }));
      notify('Test akışı başlatıldı');
    } else {
      Alert.alert('Test Başlatılamadı', (res && res.message) || 'PC sunucusuna bağlanılamadı.');
    }
  }, [draft, notify]);

  const handleSaveDraft = useCallback(() => {
    if (!draft) return;
    const cleanName = (draft.name || '').trim() || 'Yeni Makro';
    const updated = { ...draft, name: cleanName };
    const list = Array.isArray(macros) ? [...macros] : [];
    const idx = list.findIndex((m) => m.id === updated.id);
    if (idx >= 0) list[idx] = updated;
    else list.push(updated);
    onSaveMacros(list);
    setDraft(updated);
    notify(`"${cleanName}" kaydedildi`);
  }, [draft, macros, onSaveMacros, notify]);

  const handleNodeDragMove = useCallback((nodeId, nx, ny) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, x: nx, y: ny } : n)),
      };
    });
  }, []);

  const handleTapOutPin = useCallback((nodeId, pinId) => {
    setConnectFrom((prev) => {
      if (prev && prev.nodeId === nodeId && prev.pinId === pinId) {
        return null;
      }
      return { nodeId, pinId };
    });
  }, []);

  const handleDisconnectOutPin = useCallback(() => {
    if (!connectFrom) return;
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        edges: prev.edges.filter(
          (e) => !(e.fromNode === connectFrom.nodeId && (e.fromPin || 'out') === connectFrom.pinId)
        ),
      };
    });
    setConnectFrom(null);
  }, [connectFrom]);

  const handleRemoveEdge = useCallback((edgeId) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
      };
    });
  }, []);

  const handleTapInPin = useCallback(
    (targetNodeId) => {
      if (!connectFrom) {
        setDraft((prev) => {
          if (!prev) return prev;
          const incoming = prev.edges.filter((e) => e.toNode === targetNodeId);
          if (!incoming.length) return prev;
          return {
            ...prev,
            edges: prev.edges.filter((e) => e.toNode !== targetNodeId),
          };
        });
        return;
      }
      if (connectFrom.nodeId === targetNodeId) {
        setConnectFrom(null);
        return;
      }
      setDraft((prev) => {
        if (!prev) return prev;
        const filtered = prev.edges.filter(
          (e) => !(e.fromNode === connectFrom.nodeId && (e.fromPin || 'out') === connectFrom.pinId)
        );
        return {
          ...prev,
          edges: [
            ...filtered,
            {
              id: uid('e'),
              fromNode: connectFrom.nodeId,
              fromPin: connectFrom.pinId,
              toNode: targetNodeId,
              toPin: 'in',
            },
          ],
        };
      });
      setConnectFrom(null);
    },
    [connectFrom]
  );

  const handleAddNode = useCallback(
    (type, presetParams = null) => {
      const def = NODE_DEFS[type];
      if (!def) return;
      const centerWorldX = Math.round((canvasSize.w / 2 - pan.x) / zoom - NODE_W / 2);
      const centerWorldY = Math.round((canvasSize.h / 2 - pan.y) / zoom - 50);
      const newId = uid('n');
      const initialParams = { ...(def.defaultParams || {}), ...(presetParams || {}) };
      setDraft((prev) => {
        if (!prev) return prev;
        const offset = (prev.nodes.length % 5) * 22;
        const nextNode = {
          id: newId,
          type,
          x: centerWorldX + offset,
          y: centerWorldY + offset,
          params: initialParams,
        };
        const nextEdges = [...prev.edges];
        if (connectFrom && def.hasIn && connectFrom.nodeId !== newId) {
          const cleaned = nextEdges.filter(
            (e) => !(e.fromNode === connectFrom.nodeId && (e.fromPin || 'out') === connectFrom.pinId)
          );
          cleaned.push({
            id: uid('e'),
            fromNode: connectFrom.nodeId,
            fromPin: connectFrom.pinId,
            toNode: newId,
            toPin: 'in',
          });
          return { ...prev, nodes: [...prev.nodes, nextNode], edges: cleaned };
        }
        return { ...prev, nodes: [...prev.nodes, nextNode] };
      });
      setConnectFrom(null);
      setDrawerOpen(false);
      if (Object.keys(initialParams).length > 0) {
        setCapturedNote('');
        setInspectorNodeId(newId);
      }
    },
    [canvasSize, pan, zoom, connectFrom]
  );

  const handleAutoArrange = useCallback(() => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        nodes: autoArrangeGraph(prev.nodes, prev.edges),
      };
    });
    setZoom(1);
    zoomRef.current = 1;
    setPan({ x: 20, y: 20 });
    panRef.current = { x: 20, y: 20 };
  }, []);

  const changeZoom = useCallback((delta, reset = false) => {
    if (reset) {
      zoomRef.current = 1;
      panRef.current = { x: 24, y: 24 };
      setZoom(1);
      setPan({ x: 24, y: 24 });
      return;
    }
    const prevZoom = zoomRef.current || 1;
    const nextZoom = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prevZoom + delta)) * 100) / 100;
    const cx = canvasSizeRef.current.w / 2;
    const cy = canvasSizeRef.current.h / 2;
    const worldX = (cx - panRef.current.x) / prevZoom;
    const worldY = (cy - panRef.current.y) / prevZoom;
    const nextPan = {
      x: Math.round(cx - worldX * nextZoom),
      y: Math.round(cy - worldY * nextZoom),
    };
    zoomRef.current = nextZoom;
    panRef.current = nextPan;
    setZoom(nextZoom);
    setPan(nextPan);
  }, []);

  const inspectorNode = useMemo(() => {
    if (!draft || !inspectorNodeId) return null;
    return draft.nodes.find((n) => n.id === inspectorNodeId) || null;
  }, [draft, inspectorNodeId]);

  const updateNodeParams = useCallback(
    (patch) => {
      if (!inspectorNodeId) return;
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === inspectorNodeId ? { ...n, params: { ...(n.params || {}), ...patch } } : n
          ),
        };
      });
    },
    [inspectorNodeId]
  );

  const duplicateInspectorNode = useCallback(() => {
    if (!inspectorNode || inspectorNode.type === 'start') return;
    const copyId = uid('n');
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        nodes: [
          ...prev.nodes,
          {
            id: copyId,
            type: inspectorNode.type,
            x: inspectorNode.x + 36,
            y: inspectorNode.y + 36,
            params: { ...(inspectorNode.params || {}) },
          },
        ],
      };
    });
    setInspectorNodeId(copyId);
  }, [inspectorNode]);

  const deleteInspectorNode = useCallback(() => {
    if (!inspectorNode || inspectorNode.type === 'start') return;
    const targetId = inspectorNode.id;
    setInspectorNodeId(null);
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== targetId),
        edges: prev.edges.filter((e) => e.fromNode !== targetId && e.toNode !== targetId),
      };
    });
  }, [inspectorNode]);

  const handleCaptureCursor = useCallback(
    async (fieldMode = 'xy') => {
      setCapturingField(fieldMode);
      const res = await getMacroCursor();
      setCapturingField(null);
      if (res && res.ok) {
        if (fieldMode === 'x1y1') {
          updateNodeParams({ x1: res.x, y1: res.y });
        } else if (fieldMode === 'x2y2') {
          updateNodeParams({ x2: res.x, y2: res.y });
        } else if (fieldMode === 'pixel') {
          const hex = res.colorHex || '#000000';
          updateNodeParams({ x: res.x, y: res.y, colorHex: hex });
          setCapturedNote(`Yakalandı: ${res.x}, ${res.y} • ${hex}`);
          return;
        } else {
          updateNodeParams({ x: res.x, y: res.y, useCoords: true });
        }
        setCapturedNote(`Yakalandı: ${res.x}, ${res.y} (Ekran: ${res.screenWidth}×${res.screenHeight})`);
      } else {
        Alert.alert('Konum Alınamadı', (res && res.message) || 'PC sunucusuna bağlı olduğunuzdan emin olun.');
      }
    },
    [updateNodeParams]
  );

  const { nodeMap, connectedOutPins, incomingSet, wireItems } = useMemo(() => {
    const nMap = new Map();
    const outSet = new Set();
    const inSet = new Set();
    const wires = [];
    if (!draft) return { nodeMap: nMap, connectedOutPins: outSet, incomingSet: inSet, wireItems: wires };

    draft.nodes.forEach((n) => nMap.set(n.id, n));
    draft.edges.forEach((e) => {
      const src = nMap.get(e.fromNode);
      const dst = nMap.get(e.toNode);
      if (!src || !dst) return;
      const pinId = e.fromPin || 'out';
      outSet.add(`${e.fromNode}::${pinId}`);
      inSet.add(e.toNode);
      const p1 = getPinWorldPos(src, 'out', pinId);
      const p2 = getPinWorldPos(dst, 'in', 'in');
      const srcDef = NODE_DEFS[src.type] || NODE_DEFS.delay;
      const srcOut = (srcDef.outs || []).find((o) => o.id === pinId);
      const built = buildOrthogonalSegments(p1.x, p1.y, p2.x, p2.y);
      wires.push({
        id: e.id,
        color: (srcOut && srcOut.color) || srcDef.color || '#38bdf8',
        segs: built.segs,
        midX: built.midX,
        midY: built.midY,
        endX: p2.x,
        endY: p2.y,
      });
    });
    return { nodeMap: nMap, connectedOutPins: outSet, incomingSet: inSet, wireItems: wires };
  }, [draft]);

  const connectFromHasWire = useMemo(() => {
    if (!connectFrom) return false;
    return connectedOutPins.has(`${connectFrom.nodeId}::${connectFrom.pinId}`);
  }, [connectFrom, connectedOutPins]);

  const gridLines = useMemo(() => {
    const step = Math.max(36, Math.round(72 * zoom));
    const vLines = [];
    const hLines = [];
    const startX = ((pan.x % step) + step) % step;
    const startY = ((pan.y % step) + step) % step;
    for (let x = startX; x < canvasSize.w; x += step) vLines.push(x);
    for (let y = startY; y < canvasSize.h; y += step) hLines.push(y);
    return { vLines, hLines };
  }, [pan.x, pan.y, zoom, canvasSize.w, canvasSize.h]);

  if (!visible) return null;

  const renderInspectorFields = () => {
    if (!inspectorNode) return null;
    const p = inspectorNode.params || {};
    const type = inspectorNode.type;

    const numField = (label, val, onChange, placeholder = '0') => (
      <View style={{ flex: 1, marginRight: 8, marginBottom: 8 }}>
        <Text style={[st.fieldLabel, { color: C.sub }]}>{label}</Text>
        <TextInput
          style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
          value={String(val ?? '')}
          onChangeText={(txt) => {
            const clean = txt.replace(/[^0-9-]/g, '');
            onChange(clean === '' || clean === '-' ? clean : Number(clean));
          }}
          keyboardType="numbers-and-punctuation"
          placeholder={placeholder}
          placeholderTextColor={C.dim}
        />
      </View>
    );

    const optChip = (label, active, onPress, key) => (
      <Pressable
        key={key || label}
        onPress={onPress}
        style={[
          st.optChip,
          {
            backgroundColor: active ? ACCENT : glassBtnBg,
            borderColor: active ? ACCENT : glassBorderCol,
          },
          glassOn && { borderRadius: 999, overflow: 'hidden' },
          glassOn && !active && getLiquidGlassBorder(isDark),
          glassOn &&
            active && {
              borderWidth: 1.5,
              borderTopColor: isDark ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
              borderLeftColor: isDark ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.68)',
              borderRightColor: ACCENT,
              borderBottomColor: isDark ? 'rgba(255,255,255,0.42)' : ACCENT,
            },
        ]}
      >
        {glassOn && active ? (
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255,255,255,0.40)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
            locations={[0, 0.5, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Text style={{ color: active ? (glassOn ? '#ffffff' : C.onAccent) : glassText, fontSize: 12.5, fontWeight: '700' }}>
          {label}
        </Text>
      </Pressable>
    );

    const captureBtn = (label, mode) => (
      <Pressable
        onPress={() => handleCaptureCursor(mode)}
        style={[st.captureBtn, { backgroundColor: '#0891b2' }]}
      >
        <Ionicons name="locate-outline" size={18} color="#ffffff" />
        <Text style={st.captureBtnText}>
          {capturingField === mode ? 'PC Konumu Okunuyor…' : label}
        </Text>
      </Pressable>
    );

    const renderConditionFields = () => {
      const rawCt = p.conditionType || p.condition || 'active_window';
      const ct = rawCt === 'key_pressed' ? 'keyPressed' : rawCt;
      const rawVkNum = Number(p.keyCode);
      const validSavedVk = Number.isFinite(rawVkNum) && rawVkNum > 0 && rawVkNum <= 254 ? Math.round(rawVkNum) : 0;
      const matchedKeyOpt = findKeyOption(p.key, validSavedVk);
      const curCondKey =
        p.key !== undefined && String(p.key).trim() !== ''
          ? String(p.key)
          : matchedKeyOpt
            ? matchedKeyOpt.key
            : validSavedVk > 0
              ? formatVkHex(validSavedVk)
              : p.key !== undefined
                ? String(p.key)
                : 'Space';
      const curCondVk = validSavedVk > 0 ? validSavedVk : matchedKeyOpt ? matchedKeyOpt.vk : 0;
      const curCondMode = p.mode === 'toggle' ? 'toggle' : 'hold';
      const activeKeyGroup = KEY_CONDITION_GROUPS[keyGroupIdx] || KEY_CONDITION_GROUPS[0];
      const vkPillText =
        curCondVk > 0
          ? `VK ${formatVkHex(curCondVk)} (${curCondVk})`
          : curCondKey.length > 1 && curCondKey.includes('+')
            ? 'Kombo'
            : 'VK —';

      return (
        <>
          <Text style={[st.fieldLabel, { color: C.sub }]}>KOŞUL TÜRÜ</Text>
          <View style={st.chipRow}>
            {CONDITION_OPTIONS.map((c) =>
              optChip(
                c.label,
                ct === c.id,
                () => {
                  if (c.id === 'keyPressed') {
                    const patch = {
                      conditionType: 'keyPressed',
                      mode: curCondMode,
                    };
                    if (!p.key && validSavedVk > 0) {
                      patch.key = matchedKeyOpt ? matchedKeyOpt.key : formatVkHex(validSavedVk);
                      patch.keyCode = matchedKeyOpt ? matchedKeyOpt.vk : validSavedVk;
                    } else if (p.key === undefined && validSavedVk === 0) {
                      patch.key = 'Space';
                      patch.keyCode = 0x20;
                    }
                    if (p.condition !== undefined) patch.condition = 'keyPressed';
                    updateNodeParams(patch);
                  } else {
                    const patch = { conditionType: c.id };
                    if (p.condition !== undefined) patch.condition = c.id;
                    updateNodeParams(patch);
                  }
                },
                `cond_${c.id}`
              )
            )}
          </View>
          {ct === 'active_window' && (
            <>
              <Text style={[st.fieldLabel, { color: C.sub }]}>PENCERE BAŞLIĞI İÇERMELİ</Text>
              <TextInput
                style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                value={String(p.value ?? '')}
                onChangeText={(v) => updateNodeParams({ value: v })}
                placeholder="Örn: Chrome, Discord, Valorant"
                placeholderTextColor={C.dim}
              />
            </>
          )}
          {ct === 'process_running' && (
            <>
              <Text style={[st.fieldLabel, { color: C.sub }]}>ÇALIŞAN SÜREÇ ADI (.EXE)</Text>
              <TextInput
                style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                value={String(p.value ?? '')}
                onChangeText={(v) => updateNodeParams({ value: v })}
                placeholder="Örn: chrome.exe, spotify.exe"
                placeholderTextColor={C.dim}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          )}
          {ct === 'pixel_color' && (
            <>
              {captureBtn('PC Konum & Rengi Yakala', 'pixel')}
              {capturedNote ? <Text style={[st.capturedNote, { color: ACCENT }]}>{capturedNote}</Text> : null}
              <View style={[st.colorRow, { backgroundColor: C.subtle, borderColor: C.hairline }]}>
                <View
                  style={[
                    st.colorSwatch,
                    {
                      backgroundColor: /^#[0-9a-fA-F]{6}$/.test(String(p.colorHex || ''))
                        ? p.colorHex
                        : '#000000',
                      borderColor: C.hairline,
                    },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[st.fieldLabel, { color: C.sub, marginBottom: 4 }]}>HEX RENK</Text>
                  <TextInput
                    style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                    value={String(p.colorHex ?? '#000000')}
                    onChangeText={(v) => updateNodeParams({ colorHex: v })}
                    placeholder="#RRGGBB"
                    placeholderTextColor={C.dim}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={7}
                  />
                </View>
              </View>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                {numField('X KOORDİNATI', p.x ?? 960, (v) => updateNodeParams({ x: v }))}
                {numField('Y KOORDİNATI', p.y ?? 540, (v) => updateNodeParams({ y: v }))}
                {numField('RGB TOLERANS', p.tolerance ?? 18, (v) => updateNodeParams({ tolerance: v }))}
              </View>
            </>
          )}
          {ct === 'clipboard_contains' && (
            <>
              <Text style={[st.fieldLabel, { color: C.sub }]}>PANODA ARANACAK METİN</Text>
              <TextInput
                style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                value={String(p.value ?? '')}
                onChangeText={(v) => updateNodeParams({ value: v })}
                placeholder="Aranan metin…"
                placeholderTextColor={C.dim}
              />
            </>
          )}
          {ct === 'var_compare' && (
            <>
              <Text style={[st.fieldLabel, { color: C.sub }]}>DEĞİŞKEN ADI</Text>
              <TextInput
                style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 8 }]}
                value={String(p.varName ?? p.key ?? '')}
                onChangeText={(v) => updateNodeParams({ varName: v, ...(p.key !== undefined ? { key: v } : {}) })}
                placeholder="sayac"
                placeholderTextColor={C.dim}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={[st.fieldLabel, { color: C.sub }]}>OPERATÖR</Text>
              <View style={st.chipRow}>
                {COMPARE_OP_OPTIONS.map((op) =>
                  optChip(
                    op,
                    (p.op || p.operator || '==') === op,
                    () => updateNodeParams({ op, ...(p.operator !== undefined ? { operator: op } : {}) }),
                    `cmp_${op}`
                  )
                )}
              </View>
              <Text style={[st.fieldLabel, { color: C.sub }]}>KARŞILAŞTIRILAN DEĞER</Text>
              <TextInput
                style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                value={String(p.value ?? '')}
                onChangeText={(v) => updateNodeParams({ value: v })}
                placeholder="Örn: 5 veya true"
                placeholderTextColor={C.dim}
              />
            </>
          )}
          {ct === 'time_range' && (
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[st.fieldLabel, { color: C.sub }]}>BAŞLANGIÇ (SS:DD)</Text>
                <TextInput
                  style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                  value={String(p.startTime ?? '09:00')}
                  onChangeText={(v) => updateNodeParams({ startTime: v })}
                  placeholder="09:00"
                  placeholderTextColor={C.dim}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[st.fieldLabel, { color: C.sub }]}>BİTİŞ (SS:DD)</Text>
                <TextInput
                  style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                  value={String(p.endTime ?? '18:00')}
                  onChangeText={(v) => updateNodeParams({ endTime: v })}
                  placeholder="18:00"
                  placeholderTextColor={C.dim}
                />
              </View>
            </View>
          )}
          {ct === 'keyPressed' && (
            <>
              <Text style={[st.fieldLabel, { color: C.sub }]}>KONTROL MODU</Text>
              <View style={st.chipRow}>
                {KEY_CONDITION_MODES.map((km) =>
                  optChip(km.label, curCondMode === km.id, () => updateNodeParams({ mode: km.id }), `kmode_${km.id}`)
                )}
              </View>

              <Text style={[st.fieldLabel, { color: C.sub }]}>TUŞ ADI VEYA VK KODU</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <TextInput
                  style={[st.input, { flex: 1, color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                  value={curCondKey}
                  onChangeText={(v) => {
                    const trimmed = v.trim();
                    const resolved = resolveTypedKeySpec(trimmed);
                    const isCombo = trimmed.length > 1 && trimmed.includes('+');
                    const nextVk = !trimmed || isCombo ? 0 : resolved.keyCode;
                    updateNodeParams({ key: trimmed, keyCode: nextVk });
                  }}
                  placeholder="Örn: Space, E, F6, Shift, 0x75"
                  placeholderTextColor={C.dim}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={[st.keyCodePill, { backgroundColor: C.subtle, borderColor: C.hairline }]}>
                  <Text style={{ color: C.sub, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>
                    {vkPillText}
                  </Text>
                </View>
              </View>

              <Text style={[st.fieldLabel, { color: C.sub }]}>TUŞ LİSTESİNDEN SEÇ</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {KEY_CONDITION_GROUPS.map((grp, gIdx) =>
                  optChip(grp.group, keyGroupIdx === gIdx, () => setKeyGroupIdx(gIdx), `kgrp_${gIdx}`)
                )}
              </ScrollView>
              <View style={st.chipRow}>
                {activeKeyGroup.items.map((it) =>
                  optChip(
                    it.label,
                    Boolean(matchedKeyOpt && matchedKeyOpt.key === it.key),
                    () => updateNodeParams({ key: it.key, keyCode: it.vk }),
                    `kopt_${it.key}`
                  )
                )}
              </View>
              <Text style={{ color: C.dim, fontSize: 11.5, lineHeight: 16 }}>
                {curCondMode === 'toggle'
                  ? 'Aç / Kapa (Toggle): Gerçek Windows tuş durumunu izler; tuşa her basışta Doğru / Yanlış durumu terslenir.'
                  : 'Basılı Tut (Hold): Tuş Windows üzerinde o an fiziksel olarak basılıysa Doğru, değilse Yanlış dalı çalışır.'}
              </Text>
            </>
          )}
        </>
      );
    };

    switch (type) {
      case 'start':
        return (
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 19 }}>
            Bu düğüm makronun başlangıç noktasıdır. Sağdaki çıkış pinini (▶) diğer düğümlere bağlayarak akışı oluşturun.
          </Text>
        );

      case 'branch':
        return (
          <>
            {renderConditionFields()}
            <Text style={{ color: C.dim, fontSize: 11.5, marginTop: 8 }}>
              Koşul sağlanırsa yeşil Doğru dalına, sağlanmazsa kırmızı Yanlış dalına geçilir.
            </Text>
          </>
        );

      case 'wait_until':
        return (
          <>
            {renderConditionFields()}
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              {numField('ZAMAN AŞIMI (MS)', p.timeoutMs ?? 10000, (v) => updateNodeParams({ timeoutMs: v }))}
              {numField('KONTROL ARALIĞI (MS)', p.intervalMs ?? 250, (v) => updateNodeParams({ intervalMs: v }))}
            </View>
          </>
        );

      case 'set_var': {
        const curOp = p.op || p.mode || 'set';
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>DEĞİŞKEN ADI</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 10 }]}
              value={String(p.name ?? p.key ?? '')}
              onChangeText={(v) => updateNodeParams({ name: v, ...(p.key !== undefined ? { key: v } : {}) })}
              placeholder="sayac"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={[st.fieldLabel, { color: C.sub }]}>İŞLEM</Text>
            <View style={st.chipRow}>
              {VAR_OP_OPTIONS.map((vo) =>
                optChip(
                  vo.label,
                  curOp === vo.id,
                  () => updateNodeParams({ op: vo.id, ...(p.mode !== undefined ? { mode: vo.id } : {}) }),
                  `vop_${vo.id}`
                )
              )}
            </View>
            {curOp === 'cursor' ? (
              <>
                <Text style={[st.fieldLabel, { color: C.sub }]}>FORMAT</Text>
                <View style={st.chipRow}>
                  {optChip('x,y', p.format !== 'x, y', () => updateNodeParams({ format: 'x,y' }), 'fmt_xy')}
                  {optChip('x, y', p.format === 'x, y', () => updateNodeParams({ format: 'x, y' }), 'fmt_x_y')}
                </View>
                <Text style={{ color: C.dim, fontSize: 11.5, lineHeight: 16 }}>
                  Anlık fare koordinatlarını değişkene yazar; ayrıca &quot;&lt;ad&gt;_x&quot; ve &quot;&lt;ad&gt;_y&quot; değişkenlerine X ve Y değerlerini ayrı ayrı kaydeder.
                </Text>
              </>
            ) : curOp !== 'toggle' ? (
              <>
                <Text style={[st.fieldLabel, { color: C.sub }]}>DEĞER</Text>
                <TextInput
                  style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                  value={String(p.value ?? '')}
                  onChangeText={(v) => updateNodeParams({ value: v })}
                  placeholder="Örn: 1, 0, merhaba"
                  placeholderTextColor={C.dim}
                />
              </>
            ) : null}
          </>
        );
      }

      case 'random_branch':
        return (
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 19 }}>
            Bağlı olan çıkışlardan (Dal 0, Dal 1, Dal 2) birini her çalıştırmada rastgele seçer ve yürütür.
          </Text>
        );

      case 'run_submacro': {
        const candidates = (macros || []).filter((m) => !draft || m.id !== draft.id);
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>ÇALIŞTIRILACAK ALT MAKRO</Text>
            {candidates.length === 0 ? (
              <Text style={{ color: C.dim, fontSize: 12.5 }}>
                Başka kayıtlı makro bulunamadı. Önce başka bir makro oluşturup kaydedin.
              </Text>
            ) : (
              candidates.map((m) => {
                const selected = p.macroId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => updateNodeParams({ macroId: m.id, macroName: m.name })}
                    style={[
                      st.pickRow,
                      {
                        backgroundColor: selected ? ACCENT + '22' : C.subtle,
                        borderColor: selected ? ACCENT : C.hairline,
                      },
                    ]}
                  >
                    <View
                      style={[
                        st.pickIcon,
                        {
                          backgroundColor: (m.color || ACCENT) + '22',
                          borderColor: m.color || ACCENT,
                        },
                      ]}
                    >
                      {m.customIcon ? (
                        <Image source={{ uri: m.customIcon }} style={st.pickImg} resizeMode="cover" />
                      ) : (
                        <Ionicons name={m.icon || 'git-network-outline'} size={16} color={m.color || ACCENT} />
                      )}
                    </View>
                    <Text style={{ color: C.title, fontSize: 13.5, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                      {m.name}
                    </Text>
                    {selected && <Ionicons name="checkmark-circle" size={18} color={ACCENT} />}
                  </Pressable>
                );
              })
            )}
          </>
        );
      }

      case 'control_action': {
        const groups = ['all', ...Array.from(new Set(catalogActions.map((a) => a.group || 'Genel')))];
        const q = controlSearch.trim().toLocaleLowerCase('tr');
        const filteredActions = catalogActions.filter((a) => {
          if (controlGroup !== 'all' && (a.group || 'Genel') !== controlGroup) return false;
          if (!q) return true;
          return (
            a.label.toLocaleLowerCase('tr').includes(q) ||
            a.id.toLocaleLowerCase('tr').includes(q) ||
            (a.group || '').toLocaleLowerCase('tr').includes(q)
          );
        });
        return (
          <>
            <View style={[st.searchBox, { backgroundColor: C.key, borderColor: C.hairline }]}>
              <Ionicons name="search-outline" size={16} color={C.sub} />
              <TextInput
                style={[st.searchInput, { color: C.title }]}
                value={controlSearch}
                onChangeText={setControlSearch}
                placeholder="Kontrol eylemi ara…"
                placeholderTextColor={C.dim}
              />
              {controlSearch ? (
                <Pressable onPress={() => setControlSearch('')}>
                  <Ionicons name="close-circle" size={16} color={C.sub} />
                </Pressable>
              ) : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {groups.map((grp) =>
                optChip(grp === 'all' ? 'Tümü' : grp, controlGroup === grp, () => setControlGroup(grp), `grp_${grp}`)
              )}
            </ScrollView>
            <View style={st.chipRow}>
              {filteredActions.map((act) =>
                optChip(
                  act.label,
                  p.action === act.id,
                  () => updateNodeParams({ action: act.id, label: act.label }),
                  `ca_${act.id}`
                )
              )}
            </View>
            {filteredActions.length === 0 && (
              <Text style={{ color: C.dim, fontSize: 12.5 }}>Eşleşen kontrol eylemi bulunamadı.</Text>
            )}
          </>
        );
      }

      case 'audio_action':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>SES EYLEMİ</Text>
            <View style={st.chipRow}>
              {AUDIO_ACTION_OPTIONS.map((a) =>
                optChip(
                  a.label,
                  (p.action || p.mode || 'mute_toggle') === a.id,
                  () => updateNodeParams({ action: a.id, mode: a.id }),
                  `aa_${a.id}`
                )
              )}
            </View>
          </>
        );

      case 'power_action':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>GÜÇ İŞLEMİ</Text>
            <View style={st.chipRow}>
              {POWER_ACTION_OPTIONS.map((pw) =>
                optChip(
                  pw.label,
                  (p.action || p.mode || 'lock') === pw.id,
                  () => updateNodeParams({ action: pw.id, mode: pw.id }),
                  `pw_${pw.id}`
                )
              )}
            </View>
          </>
        );

      case 'paste_text':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>YAPIŞTIRILACAK METİN</Text>
            <TextInput
              style={[
                st.input,
                {
                  color: C.title,
                  borderColor: C.hairline,
                  backgroundColor: C.key,
                  height: 82,
                  textAlignVertical: 'top',
                  paddingTop: 10,
                },
              ]}
              multiline
              value={String(p.text ?? '')}
              onChangeText={(v) => updateNodeParams({ text: v })}
              placeholder="Panoya yazıp Ctrl+V ile yapıştırılır…"
              placeholderTextColor={C.dim}
            />
          </>
        );

      case 'clear_clipboard':
        return (
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 19 }}>
            PC panosundaki mevcut metin veya dosya içeriğini tamamen temizler.
          </Text>
        );

      case 'focus_window':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>ODAKLANILACAK PENCERE BAŞLIĞI</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
              value={String(p.title ?? p.query ?? '')}
              onChangeText={(v) => updateNodeParams({ title: v, query: v })}
              placeholder="Örn: Visual Studio Code, Chrome"
              placeholderTextColor={C.dim}
            />
          </>
        );

      case 'window_control':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>PENCERE İŞLEMİ</Text>
            <View style={st.chipRow}>
              {WINDOW_CONTROL_OPTIONS.map((wc) =>
                optChip(
                  wc.label,
                  (p.action || p.mode || 'maximize') === wc.id,
                  () => updateNodeParams({ action: wc.id, mode: wc.id }),
                  `wc_${wc.id}`
                )
              )}
            </View>
            <Text style={[st.fieldLabel, { color: C.sub }]}>PENCERE BAŞLIĞI (BOŞ = AKTİF PENCERE)</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
              value={String(p.title ?? '')}
              onChangeText={(v) => updateNodeParams({ title: v })}
              placeholder="Opsiyonel başlık filtresi"
              placeholderTextColor={C.dim}
            />
          </>
        );

      case 'close_process':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>KAPATILACAK SÜREÇ ADI (.EXE)</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
              value={String(p.processName ?? '')}
              onChangeText={(v) => updateNodeParams({ processName: v })}
              placeholder="Örn: notepad.exe"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        );

      case 'screenshot_save':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>KAYIT YOLU (BOŞ = VARSAYILAN)</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
              value={String(p.path ?? '')}
              onChangeText={(v) => updateNodeParams({ path: v })}
              placeholder="Örn: C:\Users\...\Pictures\ekran.png"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        );

      case 'play_beep':
        return (
          <View style={{ flexDirection: 'row' }}>
            {numField('FREKANS (HZ)', p.frequency ?? 880, (v) => updateNodeParams({ frequency: v }))}
            {numField('SÜRE (MS)', p.durationMs ?? 200, (v) => updateNodeParams({ durationMs: v }))}
          </View>
        );

      case 'pc_notification':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>BİLDİRİM BAŞLIĞI</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 8 }]}
              value={String(p.title ?? '')}
              onChangeText={(v) => updateNodeParams({ title: v })}
              placeholder="SirinduzDeck"
              placeholderTextColor={C.dim}
            />
            <Text style={[st.fieldLabel, { color: C.sub }]}>MESAJ</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
              value={String(p.message ?? '')}
              onChangeText={(v) => updateNodeParams({ message: v })}
              placeholder="Bildirim metni…"
              placeholderTextColor={C.dim}
            />
          </>
        );

      case 'http_request':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>HTTP YÖNTEMİ</Text>
            <View style={st.chipRow}>
              {HTTP_METHODS.map((mtd) =>
                optChip(mtd, (p.method || 'GET') === mtd, () => updateNodeParams({ method: mtd }), `hm_${mtd}`)
              )}
            </View>
            <Text style={[st.fieldLabel, { color: C.sub }]}>ADRES (URL)</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 8 }]}
              value={String(p.url ?? '')}
              onChangeText={(v) => updateNodeParams({ url: v })}
              placeholder="https://ornek.com/api"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {(p.method === 'POST' || p.method === 'PUT' || p.method === 'PATCH') && (
              <>
                <Text style={[st.fieldLabel, { color: C.sub }]}>GÖVDE (JSON / METİN)</Text>
                <TextInput
                  style={[
                    st.input,
                    {
                      color: C.title,
                      borderColor: C.hairline,
                      backgroundColor: C.key,
                      height: 76,
                      textAlignVertical: 'top',
                      paddingTop: 10,
                    },
                  ]}
                  multiline
                  value={String(p.body ?? '')}
                  onChangeText={(v) => updateNodeParams({ body: v })}
                  placeholder='{"durum":"ok"}'
                  placeholderTextColor={C.dim}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </>
            )}
          </>
        );

      case 'run_cmd':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>CMD / POWERSHELL KOMUTU</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 10 }]}
              value={String(p.command ?? '')}
              onChangeText={(v) => updateNodeParams({ command: v })}
              placeholder="Örn: echo Merhaba"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={[st.fieldLabel, { color: C.sub }]}>ÇALIŞMA ŞEKLİ</Text>
            <View style={st.chipRow}>
              {optChip('Bitmesini Bekle', p.wait !== false, () => updateNodeParams({ wait: true }))}
              {optChip('Arka Planda Başlat', p.wait === false, () => updateNodeParams({ wait: false }))}
            </View>
          </>
        );

      case 'stop':
        return (
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 19 }}>
            Akış bu düğüme ulaştığında makro güvenli şekilde sonlandırılır ve basılı tutulan tüm tuşlar bırakılır.
          </Text>
        );

      case 'sequence':
        return (
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 19 }}>
            Unreal Engine Sıralayıcı düğümü gibi önce 0 numaralı dalı sonuna kadar çalıştırır, ardından sırasıyla 1 ve 2 numaralı dalları yürütür.
          </Text>
        );

      case 'delay':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>BEKLEME TÜRÜ</Text>
            <View style={st.chipRow}>
              {optChip('Sabit Süre', !p.random, () => updateNodeParams({ random: false }))}
              {optChip('Rastgele Aralık', Boolean(p.random), () => updateNodeParams({ random: true }))}
            </View>
            {p.random ? (
              <View style={{ flexDirection: 'row' }}>
                {numField('EN AZ (MS)', p.minMs ?? 250, (v) => updateNodeParams({ minMs: v }))}
                {numField('EN ÇOK (MS)', p.maxMs ?? 750, (v) => updateNodeParams({ maxMs: v }))}
              </View>
            ) : (
              <>
                {numField('SÜRE (MİLİSANİYE)', p.ms ?? 500, (v) => updateNodeParams({ ms: v }))}
                <View style={st.chipRow}>
                  {[50, 100, 250, 500, 1000, 2500].map((ms) =>
                    optChip(`${ms} ms`, Number(p.ms) === ms, () => updateNodeParams({ ms }), `d_${ms}`)
                  )}
                </View>
              </>
            )}
          </>
        );

      case 'loop':
        return (
          <>
            <View
              style={[
                st.switchRow,
                { backgroundColor: C.subtle, borderColor: p.infinite ? ACCENT : C.hairline },
              ]}
            >
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={{ color: C.title, fontSize: 13.5, fontWeight: '800' }}>
                  Sonsuz Döngü (∞)
                </Text>
                <Text style={{ color: C.sub, fontSize: 11.5, marginTop: 2 }}>
                  Durdurulana kadar sürekli tekrarlar
                </Text>
              </View>
              <Switch
                value={Boolean(p.infinite)}
                onValueChange={(val) => updateNodeParams({ infinite: val })}
                trackColor={{ false: C.line, true: ACCENT }}
                thumbColor="#ffffff"
              />
            </View>
            {!p.infinite && (
              <>
                {numField('TEKRAR SAYISI', p.count ?? 5, (v) => updateNodeParams({ count: v }))}
                <View style={st.chipRow}>
                  {[2, 3, 5, 10, 25, 50, 100].map((cnt) =>
                    optChip(`${cnt}×`, Number(p.count) === cnt, () => updateNodeParams({ count: cnt }), `l_${cnt}`)
                  )}
                </View>
              </>
            )}
            <Text style={{ color: C.dim, fontSize: 11.5, marginTop: 4 }}>
              {p.infinite
                ? '“Döngü” çıkışı siz durdurana kadar kesintisiz çalışır.'
                : '“Döngü” çıkışı her tekrarda çalışır; tüm tekrarlar bitince “Bitti” çıkışına geçilir.'}
            </Text>
          </>
        );

      case 'mouse_move': {
        const moveMode = p.mode === 'rel' ? 'rel' : p.mode === 'var' ? 'var' : 'abs';
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>HAREKET MODU</Text>
            <View style={st.chipRow}>
              {optChip('Ekran (X, Y)', moveMode === 'abs', () => updateNodeParams({ mode: 'abs' }), 'mm_abs')}
              {optChip('Göreli (ΔX, ΔY)', moveMode === 'rel', () => updateNodeParams({ mode: 'rel' }), 'mm_rel')}
              {optChip('Değişken (X,Y)', moveMode === 'var', () => updateNodeParams({ mode: 'var' }), 'mm_var')}
            </View>
            {moveMode === 'var' ? (
              <>
                <Text style={[st.fieldLabel, { color: C.sub }]}>DEĞİŞKEN ADI</Text>
                <TextInput
                  style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 8 }]}
                  value={String(p.varName ?? '')}
                  onChangeText={(v) => updateNodeParams({ varName: v })}
                  placeholder="Örn: konum"
                  placeholderTextColor={C.dim}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={{ flexDirection: 'row' }}>
                  {numField('OFSET X (PX)', p.dx ?? 0, (v) => updateNodeParams({ dx: v }))}
                  {numField('OFSET Y (PX)', p.dy ?? 0, (v) => updateNodeParams({ dy: v }))}
                </View>
                <Text style={{ color: C.dim, fontSize: 11.5, lineHeight: 16, marginBottom: 8 }}>
                  Değişken Ayarla (Fare Konumu) ile kaydedilen &lt;ad&gt;_x / &lt;ad&gt;_y veya &quot;x,y&quot; değerini okur. Değişken yoksa Ekran (X, Y) değerleri kullanılır.
                </Text>
              </>
            ) : moveMode === 'rel' ? (
              <View style={{ flexDirection: 'row' }}>
                {numField('YATAY ΔX (PİKSEL)', p.dx ?? 50, (v) => updateNodeParams({ dx: v }))}
                {numField('DİKEY ΔY (PİKSEL)', p.dy ?? 0, (v) => updateNodeParams({ dy: v }))}
              </View>
            ) : (
              <>
                {captureBtn('PC Fare Konumunu Yakala', 'xy')}
                {capturedNote ? <Text style={[st.capturedNote, { color: ACCENT }]}>{capturedNote}</Text> : null}
                <View style={{ flexDirection: 'row', marginTop: 6 }}>
                  {numField('HEDEF X', p.x ?? 960, (v) => updateNodeParams({ x: v }))}
                  {numField('HEDEF Y', p.y ?? 540, (v) => updateNodeParams({ y: v }))}
                </View>
              </>
            )}
            {numField('YUMUŞAK GEÇİŞ SÜRESİ (MS, 0 = ANINDA)', p.durationMs ?? 0, (v) => updateNodeParams({ durationMs: v }))}
          </>
        );
      }

      case 'mouse_click':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>FARE TUŞU</Text>
            <View style={st.chipRow}>
              {optChip('Sol', p.button !== 'right' && p.button !== 'middle', () => updateNodeParams({ button: 'left' }))}
              {optChip('Sağ', p.button === 'right', () => updateNodeParams({ button: 'right' }))}
              {optChip('Orta', p.button === 'middle', () => updateNodeParams({ button: 'middle' }))}
            </View>
            <Text style={[st.fieldLabel, { color: C.sub }]}>TIKLAMA TİPİ</Text>
            <View style={st.chipRow}>
              {optChip('Tek Tıklama', p.clickType !== 'double', () => updateNodeParams({ clickType: 'single' }))}
              {optChip('Çift Tıklama', p.clickType === 'double', () => updateNodeParams({ clickType: 'double' }))}
            </View>
            <Text style={[st.fieldLabel, { color: C.sub }]}>HEDEF KONUM</Text>
            <View style={st.chipRow}>
              {optChip('Mevcut Fare Konumu', !p.useCoords, () => updateNodeParams({ useCoords: false }))}
              {optChip('Belirli X, Y Konumu', Boolean(p.useCoords), () => updateNodeParams({ useCoords: true }))}
            </View>
            {p.useCoords && (
              <>
                {captureBtn('PC Fare Konumunu Yakala', 'xy')}
                {capturedNote ? <Text style={[st.capturedNote, { color: ACCENT }]}>{capturedNote}</Text> : null}
                <View style={{ flexDirection: 'row', marginTop: 6 }}>
                  {numField('X KOORDİNATI', p.x ?? 960, (v) => updateNodeParams({ x: v }))}
                  {numField('Y KOORDİNATI', p.y ?? 540, (v) => updateNodeParams({ y: v }))}
                </View>
              </>
            )}
          </>
        );

      case 'mouse_hold':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>BASILI TUTULACAK TUŞ</Text>
            <View style={st.chipRow}>
              {optChip('Sol', p.button !== 'right' && p.button !== 'middle', () => updateNodeParams({ button: 'left' }))}
              {optChip('Sağ', p.button === 'right', () => updateNodeParams({ button: 'right' }))}
              {optChip('Orta', p.button === 'middle', () => updateNodeParams({ button: 'middle' }))}
            </View>
            {numField('OTOMATİK BIRAKMA SÜRESİ (MS, 0 = SÜRESİZ)', p.durationMs ?? 0, (v) => updateNodeParams({ durationMs: v }))}
          </>
        );

      case 'mouse_release':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>BIRAKILACAK FARE TUŞU</Text>
            <View style={st.chipRow}>
              {optChip('Tümü', !p.button || p.button === 'all', () => updateNodeParams({ button: 'all' }))}
              {optChip('Sol', p.button === 'left', () => updateNodeParams({ button: 'left' }))}
              {optChip('Sağ', p.button === 'right', () => updateNodeParams({ button: 'right' }))}
              {optChip('Orta', p.button === 'middle', () => updateNodeParams({ button: 'middle' }))}
            </View>
          </>
        );

      case 'mouse_drag':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>SÜRÜKLEME TUŞU</Text>
            <View style={st.chipRow}>
              {optChip('Sol Tuş', p.button !== 'right', () => updateNodeParams({ button: 'left' }))}
              {optChip('Sağ Tuş', p.button === 'right', () => updateNodeParams({ button: 'right' }))}
            </View>
            {captureBtn('PC Fare Konumunu Yakala (Başlangıç X1, Y1)', 'x1y1')}
            <View style={{ flexDirection: 'row', marginTop: 6 }}>
              {numField('BAŞLANGIÇ X1', p.x1 ?? 400, (v) => updateNodeParams({ x1: v }))}
              {numField('BAŞLANGIÇ Y1', p.y1 ?? 400, (v) => updateNodeParams({ y1: v }))}
            </View>
            {captureBtn('PC Fare Konumunu Yakala (Bitiş X2, Y2)', 'x2y2')}
            {capturedNote ? <Text style={[st.capturedNote, { color: ACCENT }]}>{capturedNote}</Text> : null}
            <View style={{ flexDirection: 'row', marginTop: 6 }}>
              {numField('BİTİŞ X2', p.x2 ?? 900, (v) => updateNodeParams({ x2: v }))}
              {numField('BİTİŞ Y2', p.y2 ?? 400, (v) => updateNodeParams({ y2: v }))}
            </View>
            {numField('SÜRÜKLEME SÜRESİ (MS)', p.durationMs ?? 350, (v) => updateNodeParams({ durationMs: v }))}
          </>
        );

      case 'mouse_scroll':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>KAYDIRMA YÖNÜ</Text>
            <View style={st.chipRow}>
              {optChip('Yukarı ↑', p.direction !== 'down', () => updateNodeParams({ direction: 'up' }))}
              {optChip('Aşağı ↓', p.direction === 'down', () => updateNodeParams({ direction: 'down' }))}
            </View>
            {numField('ADIM MİKTARI', p.amount ?? 3, (v) => updateNodeParams({ amount: v }))}
          </>
        );

      case 'key_press':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>TUŞ VEYA KOMBİNASYON</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 10 }]}
              value={String(p.keys ?? '')}
              onChangeText={(v) => updateNodeParams({ keys: v })}
              placeholder="Örn: Ctrl+Shift+S, Alt+Tab, F5, Enter"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={[st.fieldLabel, { color: C.sub }]}>HAZIR KISAYOLLAR</Text>
            <View style={st.chipRow}>
              {KEY_PRESETS.map((k) => optChip(k, p.keys === k, () => updateNodeParams({ keys: k }), `kp_${k}`))}
            </View>
          </>
        );

      case 'key_hold':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>BASILI TUTULACAK TUŞ</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 10 }]}
              value={String(p.key ?? '')}
              onChangeText={(v) => updateNodeParams({ key: v })}
              placeholder="Örn: Shift, Ctrl, W, Space"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={st.chipRow}>
              {HOLD_KEY_PRESETS.map((k) => optChip(k, p.key === k, () => updateNodeParams({ key: k }), `kh_${k}`))}
            </View>
            {numField('OTOMATİK BIRAKMA SÜRESİ (MS, 0 = SÜRESİZ)', p.durationMs ?? 0, (v) => updateNodeParams({ durationMs: v }))}
          </>
        );

      case 'key_release':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>BIRAKILACAK TUŞ (TÜMÜ İÇİN "all")</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key, marginBottom: 10 }]}
              value={String(p.key ?? '')}
              onChangeText={(v) => updateNodeParams({ key: v })}
              placeholder="all veya Shift, W, Ctrl"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={st.chipRow}>
              {optChip('Tüm Tuşlar', !p.key || p.key === 'all', () => updateNodeParams({ key: 'all' }))}
              {HOLD_KEY_PRESETS.slice(0, 6).map((k) =>
                optChip(k, p.key === k, () => updateNodeParams({ key: k }), `kr_${k}`)
              )}
            </View>
          </>
        );

      case 'type_text':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>YAZILACAK METİN (TÜRKÇE KARAKTER DESTEKLİ)</Text>
            <TextInput
              style={[
                st.input,
                {
                  color: C.title,
                  borderColor: C.hairline,
                  backgroundColor: C.key,
                  height: 86,
                  textAlignVertical: 'top',
                  paddingTop: 10,
                  marginBottom: 10,
                },
              ]}
              multiline
              value={String(p.text ?? '')}
              onChangeText={(v) => updateNodeParams({ text: v })}
              placeholder="Panoyu bozmadan doğrudan klavyeden yazılır (ğüşıİöç)…"
              placeholderTextColor={C.dim}
            />
            {numField('HARF ARASI GECİKME (MS, 0 = ANINDA)', p.intervalMs ?? 10, (v) => updateNodeParams({ intervalMs: v }))}
          </>
        );

      case 'open_target':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>DOSYA / KLASÖR YOLU VEYA WEB ADRESİ</Text>
            <TextInput
              style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
              value={String(p.target ?? '')}
              onChangeText={(v) => updateNodeParams({ target: v })}
              placeholder="https://youtube.com veya C:\Projeler"
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        );

      case 'volume_set':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>SES İŞLEMİ</Text>
            <View style={st.chipRow}>
              {optChip('Seviye Ayarla', p.mode !== 'mute', () => updateNodeParams({ mode: 'set' }))}
              {optChip('Sessize Al / Aç', p.mode === 'mute', () => updateNodeParams({ mode: 'mute' }))}
            </View>
            {p.mode !== 'mute' && (
              <>
                {numField('SES SEVİYESİ (0 - 100)', p.value ?? 70, (v) => updateNodeParams({ value: v }))}
                <View style={st.chipRow}>
                  {[0, 25, 50, 75, 100].map((v) =>
                    optChip(`%${v}`, Number(p.value) === v, () => updateNodeParams({ value: v }), `vol_${v}`)
                  )}
                </View>
              </>
            )}
          </>
        );

      case 'brightness_set':
        return (
          <>
            {numField('EKRAN PARLAKLIĞI (0 - 100)', p.value ?? 80, (v) => updateNodeParams({ value: v }))}
            <View style={st.chipRow}>
              {[0, 25, 50, 75, 100].map((v) =>
                optChip(`%${v}`, Number(p.value) === v, () => updateNodeParams({ value: v }), `br_${v}`)
              )}
            </View>
          </>
        );

      case 'media_action':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>MEDYA KOMUTU</Text>
            <View style={st.chipRow}>
              {MEDIA_ACTION_OPTIONS.map((m) =>
                optChip(m.label, p.action === m.id, () => updateNodeParams({ action: m.id }), m.id)
              )}
            </View>
          </>
        );

      case 'clipboard_set':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>PC PANOSUNA KOPYALANACAK METİN</Text>
            <TextInput
              style={[
                st.input,
                {
                  color: C.title,
                  borderColor: C.hairline,
                  backgroundColor: C.key,
                  height: 82,
                  textAlignVertical: 'top',
                  paddingTop: 10,
                },
              ]}
              multiline
              value={String(p.text ?? '')}
              onChangeText={(v) => updateNodeParams({ text: v })}
              placeholder="Panoya yazılacak metin…"
              placeholderTextColor={C.dim}
            />
          </>
        );

      case 'system_action':
        return (
          <>
            <Text style={[st.fieldLabel, { color: C.sub }]}>SİSTEM KOMUTU SEÇİN</Text>
            <View style={st.chipRow}>
              {SYSTEM_CMD_OPTIONS.map((cmd) =>
                optChip(cmd.label, p.command === cmd.id, () => updateNodeParams({ command: cmd.id }), cmd.id)
              )}
            </View>
          </>
        );

      default:
        return null;
    }
  };

  const renderLibraryView = () => {
    const list = Array.isArray(macros) ? macros : [];
    const safeInnerW = Math.max(280, r.width - r.edgeInsets.left - r.edgeInsets.right);
    const compact = safeInnerW < 520;

    return (
      <View style={{ flex: 1 }}>
        <View
          style={[
            st.topBar,
            {
              borderBottomColor: glassBorderCol,
              backgroundColor: glassOn
                ? isDark
                  ? 'rgba(14,18,28,0.84)'
                  : 'rgba(248,250,255,0.88)'
                : C.rail || C.card || C.bg,
              overflow: 'hidden',
            },
          ]}
        >
          {glassOn ? (
            <>
              <BlurView intensity={isDark ? 68 : 76} tint={blurTint} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <GlassCardSheen radius={0} isDark={isDark} />
            </>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View
              style={[
                st.brandBadge,
                { backgroundColor: ACCENT + '22' },
                glassOn && getLiquidGlassBorder(isDark),
              ]}
            >
              <Ionicons name="git-network-outline" size={20} color={ACCENT} />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: glassTitle, fontSize: compact ? 15.5 : 17.5, fontWeight: '800' }} numberOfLines={1}>
                Çoklu Tuş & Akış Makroları
              </Text>
              <Text style={{ color: glassSub, fontSize: 11.5 }} numberOfLines={1}>
                Unreal Blueprint Görsel Düğüm Stüdyosu
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {runState.running && (
              <Pressable
                onPress={handleEmergencyStop}
                style={[st.toolBtn, { backgroundColor: 'rgba(255,69,58,0.16)', borderColor: 'rgba(255,69,58,0.38)', marginRight: 6 }, glassOn && { borderRadius: 999 }]}
              >
                <Ionicons name="hand-left" size={14} color={RED} />
                <Text style={[st.toolBtnText, { color: RED }]}>Acil Durdur</Text>
              </Pressable>
            )}
            <Pressable
              onPress={handleCreateNew}
              style={[
                st.toolBtn,
                { backgroundColor: ACCENT, borderColor: ACCENT, marginRight: 6 },
                glassAccentRim,
              ]}
            >
              {glassAccentGloss}
              <Ionicons name="add" size={17} color={glassOn ? '#ffffff' : C.onAccent} />
              <Text style={[st.toolBtnText, { color: glassOn ? '#ffffff' : C.onAccent }]}>Yeni Makro</Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              style={[
                st.iconBtn,
                { backgroundColor: glassBtnBg, borderColor: glassBorderCol },
                glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 17, overflow: 'hidden' }],
              ]}
            >
              <Ionicons name="close" size={19} color={glassTitle} />
            </Pressable>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
          <Text style={[st.sectionHeader, { color: glassSub }]}>
            KAYITLI MAKROLAR ({list.length})
          </Text>

          {list.length === 0 ? (
            <View
              style={[
                st.emptyCard,
                { backgroundColor: glassSurfaceBg, borderColor: glassBorderCol, overflow: 'hidden' },
                glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 20 }],
              ]}
            >
              {glassOn ? <GlassCardSheen radius={20} isDark={isDark} /> : null}
              <Ionicons name="git-network-outline" size={34} color={ACCENT} />
              <Text style={{ color: glassTitle, fontSize: 15, fontWeight: '700', marginTop: 8 }}>
                Henüz kayıtlı bir makronuz yok
              </Text>
              <Text style={{ color: glassSub, fontSize: 12.5, textAlign: 'center', marginTop: 4, maxWidth: 340 }}>
                “+ Yeni Makro” butonuna dokunarak sıfırdan bir Blueprint akışı tasarlayın veya aşağıdaki hazır şablonlardan birini açın.
              </Text>
            </View>
          ) : (
            list.map((m) => {
              const isActive = runState.running && runState.activeMacroId === m.id;
              const nCount = Array.isArray(m.nodes) ? m.nodes.length : 0;
              const eCount = Array.isArray(m.edges) ? m.edges.length : 0;
              const hasInfinite =
                Boolean(m.repeatInfinite) ||
                (Array.isArray(m.nodes) && m.nodes.some((n) => n.type === 'loop' && Boolean(n.params && n.params.infinite)));
              const badgeColor = m.color || ACCENT;

              return (
                <View
                  key={m.id}
                  style={[
                    st.macroRow,
                    {
                      backgroundColor: glassSurfaceBg,
                      borderColor: isActive ? '#22c55e' : glassBorderCol,
                      flexDirection: compact ? 'column' : 'row',
                      alignItems: compact ? 'stretch' : 'center',
                      overflow: 'hidden',
                    },
                    glassOn && [
                      { borderRadius: 18 },
                      !isActive && getLiquidGlassBorder(isDark),
                    ],
                  ]}
                >
                  {glassOn ? <GlassCardSheen radius={18} isDark={isDark} /> : null}
                  <Pressable
                    onPress={() => openMacroInEditor(m)}
                    style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                  >
                    <View style={[st.macroIconBox, { backgroundColor: badgeColor + '22', borderColor: badgeColor, overflow: 'hidden' }]}>
                      {m.customIcon ? (
                        <Image source={{ uri: m.customIcon }} style={st.macroCustomImg} resizeMode="cover" />
                      ) : (
                        <Ionicons name={m.icon || 'git-network-outline'} size={22} color={badgeColor} />
                      )}
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={{ color: glassTitle, fontSize: 15.5, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>
                          {m.name}
                        </Text>
                        {hasInfinite && (
                          <View style={[st.infinitePill, { backgroundColor: ACCENT + '24', borderColor: ACCENT }]}>
                            <Text style={[st.infinitePillText, { color: ACCENT }]}>∞</Text>
                          </View>
                        )}
                        {isActive && (
                          <View style={st.runningPill}>
                            <Text style={st.runningPillText}>ÇALIŞIYOR</Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ color: C.sub, fontSize: 12, marginTop: 2 }}>
                        {nCount} düğüm • {eCount} bağlantı
                      </Text>
                    </View>
                  </Pressable>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      marginTop: compact ? 10 : 0,
                    }}
                  >
                    <Pressable
                      onPress={() => (isActive ? handleEmergencyStop() : handleRunSaved(m))}
                      style={[
                        st.rowBtn,
                        {
                          backgroundColor: isActive ? RED : '#16a34a',
                          borderColor: isActive ? RED : '#16a34a',
                        },
                      ]}
                    >
                      <Ionicons name={isActive ? 'stop' : 'play'} size={14} color="#ffffff" />
                      <Text style={[st.rowBtnText, { color: '#ffffff' }]}>
                        {isActive ? 'Durdur' : 'Çalıştır'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => openMacroInEditor(m)}
                      style={[st.rowBtn, { backgroundColor: C.subtle, borderColor: C.hairline }]}
                    >
                      <Ionicons name="create-outline" size={15} color={C.title} />
                      <Text style={[st.rowBtnText, { color: C.title }]}>Düzenle</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleDuplicateSaved(m)}
                      style={[st.rowIconBtn, { backgroundColor: C.subtle, borderColor: C.hairline }]}
                    >
                      <Ionicons name="copy-outline" size={16} color={C.text} />
                    </Pressable>

                    <Pressable
                      onPress={() => handleDeleteSaved(m)}
                      style={[st.rowIconBtn, { backgroundColor: 'rgba(255,69,58,0.14)', borderColor: 'rgba(255,69,58,0.32)' }]}
                    >
                      <Ionicons name="trash-outline" size={16} color={RED} />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          <Pressable
            onPress={() => setTplOpen((v) => !v)}
            style={[
              st.macroRow,
              {
                backgroundColor: glassSurfaceBg,
                borderColor: tplOpen ? ACCENT : glassBorderCol,
                marginTop: 18,
                flexDirection: 'row',
                alignItems: 'center',
                overflow: 'hidden',
              },
              glassOn && [{ borderRadius: 18 }, !tplOpen && getLiquidGlassBorder(isDark)],
            ]}
          >
            {glassOn ? <GlassCardSheen radius={18} isDark={isDark} /> : null}
            <View style={[st.macroIconBox, { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}>
              <Ionicons name="sparkles-outline" size={22} color={ACCENT} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: glassTitle, fontSize: 15, fontWeight: '800' }}>
                Hazır Şablonlar ({STARTER_TEMPLATES.length})
              </Text>
              <Text style={{ color: glassSub, fontSize: 12, marginTop: 2 }}>
                Tek dokunuşla kaydedip düzenleyiciyi aç
              </Text>
            </View>
            <Ionicons name={tplOpen ? 'chevron-up' : 'chevron-down'} size={20} color={glassTitle} />
          </Pressable>

          {tplOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
              contentContainerStyle={{ paddingRight: 8 }}
            >
              {TEMPLATE_GROUPS.map((g) => {
                const on = tplGroup === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => setTplGroup(g)}
                    style={[
                      {
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        borderWidth: 1,
                        marginRight: 8,
                        backgroundColor: on ? ACCENT : glassBtnBg,
                        borderColor: on ? ACCENT : glassBorderCol,
                        overflow: 'hidden',
                      },
                      glassOn && !on && getLiquidGlassBorder(isDark),
                      glassOn && on && glassAccentRim,
                    ]}
                  >
                    {glassOn && on ? glassAccentGloss : null}
                    <Text style={{ color: on ? (glassOn ? '#ffffff' : C.onAccent) : glassTitle, fontSize: 12, fontWeight: '700' }}>{g}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {tplOpen && STARTER_TEMPLATES.filter((tpl) => tplGroup === 'Tümü' || (tplGroup === 'Toggle (∞)' ? tpl.infinite : tpl.grp === tplGroup)).map((tpl) => (
            <View
              key={tpl.key}
              style={[
                st.macroRow,
                {
                  backgroundColor: glassSurfaceBg,
                  borderColor: glassBorderCol,
                  flexDirection: compact ? 'column' : 'row',
                  alignItems: compact ? 'stretch' : 'center',
                  overflow: 'hidden',
                },
                glassOn && [{ borderRadius: 18 }, getLiquidGlassBorder(isDark)],
              ]}
            >
              {glassOn ? <GlassCardSheen radius={18} isDark={isDark} /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={[st.macroIconBox, { backgroundColor: tpl.color + '22', borderColor: tpl.color }]}>
                  <Ionicons name={tpl.icon} size={22} color={tpl.color} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Text style={{ color: glassTitle, fontSize: 15, fontWeight: '800', marginRight: 8 }}>{tpl.name}</Text>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 999,
                        borderWidth: 1,
                        backgroundColor: tpl.color + '22',
                        borderColor: tpl.color,
                      }}
                    >
                      <Text style={{ color: tpl.color, fontSize: 10.5, fontWeight: '800' }}>{tpl.cat}</Text>
                    </View>
                    {tpl.infinite && (
                      <View
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: 999,
                          borderWidth: 1,
                          marginLeft: 6,
                          backgroundColor: glassBtnBg,
                          borderColor: glassBorderCol,
                        }}
                      >
                        <Text style={{ color: glassSub, fontSize: 10, fontWeight: '700' }}>∞ Toggle</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ color: glassSub, fontSize: 12, marginTop: 2 }}>{tpl.desc}</Text>
                </View>
              </View>
              <Pressable
                onPress={() => handleUseTemplate(tpl)}
                style={[
                  st.rowBtn,
                  {
                    backgroundColor: tpl.color,
                    borderColor: tpl.color,
                    alignSelf: compact ? 'flex-end' : 'center',
                    marginTop: compact ? 10 : 0,
                    marginLeft: compact ? 0 : 10,
                    overflow: 'hidden',
                  },
                  glassOn && {
                    borderRadius: 999,
                    borderWidth: 1.25,
                    borderTopColor: 'rgba(255,255,255,0.72)',
                    borderLeftColor: 'rgba(255,255,255,0.44)',
                    shadowColor: tpl.color,
                    shadowOpacity: isDark ? 0.5 : 0.3,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 5,
                  },
                ]}
              >
                {glassOn ? glassAccentGloss : null}
                <Ionicons name="sparkles-outline" size={14} color="#ffffff" />
                <Text style={[st.rowBtnText, { color: '#ffffff' }]}>Şablonu Aç</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderEditorView = () => {
    if (!draft) return null;
    const z = zoom;
    const lineThick = Math.max(2, Math.round(3 * z));
    const safeInnerW = Math.max(280, r.width - r.edgeInsets.left - r.edgeInsets.right);
    const safeInnerH = Math.max(240, r.height - r.edgeInsets.top - r.edgeInsets.bottom);
    const compactToolbar = safeInnerW < 560;
    const sheetPadH = r.isLandscape ? 16 : 10;
    const sheetPadV = r.isShortLandscape ? 6 : 10;
    const sheetMaxW = r.isLandscape
      ? Math.min(safeInnerW - sheetPadH * 2, 660)
      : Math.min(safeInnerW - sheetPadH * 2, 520);
    const sheetMaxH = Math.max(
      220,
      Math.round(safeInnerH * (r.isShortLandscape ? 0.92 : r.isLandscape ? 0.88 : 0.84))
    );
    const sheetHeadH = r.isShortLandscape ? 46 : 52;
    const dq = drawerSearch.trim().toLocaleLowerCase('tr');
    const drawerNodes = [...Object.values(NODE_DEFS), ...PALETTE_PRESETS].filter((d) => {
      if (d.type === 'start') return false;
      if (dq) {
        return (
          d.title.toLocaleLowerCase('tr').includes(dq) ||
          d.type.toLocaleLowerCase('tr').includes(dq) ||
          getNodeSubtitle({ type: d.type, params: d.defaultParams }).toLocaleLowerCase('tr').includes(dq)
        );
      }
      return d.category === drawerCat;
    });

    return (
      <View style={{ flex: 1 }}>
        <View
          style={[
            st.editorHeader,
            {
              borderBottomColor: glassBorderCol,
              backgroundColor: glassOn
                ? isDark
                  ? 'rgba(14,18,28,0.84)'
                  : 'rgba(248,250,255,0.88)'
                : C.rail || C.card || C.bg,
              flexDirection: compactToolbar ? 'column' : 'row',
              alignItems: compactToolbar ? 'stretch' : 'center',
              overflow: 'hidden',
            },
          ]}
        >
          {glassOn ? (
            <>
              <BlurView intensity={isDark ? 68 : 76} tint={blurTint} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <GlassCardSheen radius={0} isDark={isDark} />
            </>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: compactToolbar ? 0 : 1 }}>
            <Pressable
              onPress={() => {
                setConnectFrom(null);
                setViewMode('library');
              }}
              accessibilityRole="button"
              accessibilityLabel="Geri"
              style={[
                st.iconBtn,
                { backgroundColor: glassBtnBg, borderColor: glassBorderCol, marginRight: 8 },
                glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 17, overflow: 'hidden' }],
              ]}
            >
              <Ionicons name="arrow-back" size={18} color={glassTitle} />
            </Pressable>

            <Pressable
              onPress={() => setMetaSheetOpen(true)}
              style={[
                st.metaBtn,
                {
                  backgroundColor: (draft.color || ACCENT) + '22',
                  borderColor: draft.color || ACCENT,
                  overflow: 'hidden',
                },
              ]}
            >
              {draft.customIcon ? (
                <Image source={{ uri: draft.customIcon }} style={st.metaCustomImg} resizeMode="cover" />
              ) : (
                <Ionicons name={draft.icon || 'git-network-outline'} size={18} color={draft.color || ACCENT} />
              )}
            </Pressable>

            <View style={{ flex: 1, overflow: 'hidden', borderRadius: glassOn ? 14 : 12 }}>
              {glassOn ? glassInputGlints : null}
              <TextInput
                style={[
                  st.nameInput,
                  {
                    flex: 0,
                    width: '100%',
                    color: glassTitle,
                    borderColor: glassBorderCol,
                    backgroundColor: glassInputBg,
                    borderRadius: glassOn ? 14 : 12,
                  },
                  glassOn && getLiquidGlassBorder(isDark),
                ]}
                value={draft.name}
                onChangeText={(v) => setDraft((p) => (p ? { ...p, name: v } : p))}
                placeholder="Makro adı"
                placeholderTextColor={glassSub}
                maxLength={45}
              />
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              marginTop: compactToolbar ? 8 : 0,
            }}
          >
            <Pressable
              onPress={handleTestDraft}
              style={[
                st.toolBtn,
                { backgroundColor: '#16a34a', borderColor: '#16a34a', overflow: 'hidden' },
                glassOn && {
                  borderRadius: 999,
                  borderWidth: 1.25,
                  borderTopColor: 'rgba(255,255,255,0.72)',
                  borderLeftColor: 'rgba(255,255,255,0.42)',
                },
              ]}
            >
              {glassOn ? glassAccentGloss : null}
              <Ionicons name="play" size={14} color="#ffffff" />
              <Text style={[st.toolBtnText, { color: '#ffffff' }]}>Test Et</Text>
            </Pressable>

            <Pressable
              onPress={handleEmergencyStop}
              style={[
                st.toolBtn,
                { backgroundColor: 'rgba(255,69,58,0.16)', borderColor: 'rgba(255,69,58,0.38)', marginLeft: 6 },
                glassOn && { borderRadius: 999 },
              ]}
            >
              <Ionicons name="hand-left" size={14} color={RED} />
              <Text style={[st.toolBtnText, { color: RED }]}>Acil Durdur</Text>
            </Pressable>

            <Pressable
              onPress={handleSaveDraft}
              style={[
                st.toolBtn,
                { backgroundColor: ACCENT, borderColor: ACCENT, marginLeft: 6 },
                glassAccentRim,
              ]}
            >
              {glassAccentGloss}
              <Ionicons name="save-outline" size={15} color={glassOn ? '#ffffff' : C.onAccent} />
              <Text style={[st.toolBtnText, { color: glassOn ? '#ffffff' : C.onAccent }]}>Kaydet</Text>
            </Pressable>
          </View>
        </View>

        <View
          ref={canvasRef}
          style={st.canvasViewport}
          onLayout={handleCanvasLayout}
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {gridLines.vLines.map((x, idx) => (
              <View
                key={`gv_${idx}`}
                style={{
                  position: 'absolute',
                  left: x,
                  top: 0,
                  bottom: 0,
                  width: 1,
                  backgroundColor: 'rgba(148,163,184,0.08)',
                }}
              />
            ))}
            {gridLines.hLines.map((y, idx) => (
              <View
                key={`gh_${idx}`}
                style={{
                  position: 'absolute',
                  top: y,
                  left: 0,
                  right: 0,
                  height: 1,
                  backgroundColor: 'rgba(148,163,184,0.08)',
                }}
              />
            ))}
          </View>

          <View {...bgPan.panHandlers} style={StyleSheet.absoluteFill} />

          <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            {wireItems.map((w) => (
              <React.Fragment key={w.id}>
                {w.segs.map((seg, sIdx) => {
                  const sx = pan.x + seg.x * z;
                  const sy = pan.y + seg.y * z;
                  const slen = seg.len * z;
                  return (
                    <View
                      key={`${w.id}_${sIdx}`}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: seg.dir === 'h' ? sx : sx - lineThick / 2,
                        top: seg.dir === 'v' ? sy : sy - lineThick / 2,
                        width: seg.dir === 'h' ? slen + lineThick / 2 : lineThick,
                        height: seg.dir === 'v' ? slen + lineThick / 2 : lineThick,
                        borderRadius: lineThick / 2,
                        backgroundColor: w.color,
                        opacity: 0.9,
                      }}
                    />
                  );
                })}
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: pan.x + w.endX * z - Math.max(6, Math.round(8 * z)),
                    top: pan.y + w.endY * z - Math.max(5, Math.round(6 * z)),
                  }}
                >
                  <Text style={{ color: w.color, fontSize: Math.max(9, Math.round(11 * z)), fontWeight: '900' }}>
                    ▶
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleRemoveEdge(w.id)}
                  hitSlop={8}
                  style={{
                    position: 'absolute',
                    left: pan.x + w.midX * z - 9,
                    top: pan.y + w.midY * z - 9,
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: '#1e293b',
                    borderWidth: 1.5,
                    borderColor: w.color,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="close" size={11} color="#e2e8f0" />
                </Pressable>
              </React.Fragment>
            ))}

            {draft.nodes.map((node) => (
              <BlueprintNodeCard
                key={node.id}
                node={node}
                zoom={z}
                panX={pan.x}
                panY={pan.y}
                orientation={r.orientation}
                isRunningNode={Boolean(runState.running && runState.currentNodeId === node.id)}
                connectFrom={connectFrom}
                connectedOutPins={connectedOutPins}
                hasIncoming={incomingSet.has(node.id)}
                onDragMove={handleNodeDragMove}
                onTapOutPin={handleTapOutPin}
                onTapInPin={handleTapInPin}
                onOpenInspector={(id) => {
                  setCapturedNote('');
                  setInspectorNodeId(id);
                }}
              />
            ))}
          </View>

          {connectFrom && (
            <View style={st.connectBanner}>
              <Ionicons name="git-commit-outline" size={18} color="#fde047" />
              <Text style={st.connectBannerText} numberOfLines={2}>
                Bağlamak istediğin düğümün sol girişine dokun
              </Text>
              {connectFromHasWire && (
                <Pressable onPress={handleDisconnectOutPin} style={st.bannerCutBtn}>
                  <Text style={st.bannerBtnText}>Bağlantıyı Kes</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setConnectFrom(null)} style={st.bannerCancelBtn}>
                <Text style={st.bannerBtnText}>İptal</Text>
              </Pressable>
            </View>
          )}

          <View style={st.canvasBottomBar} pointerEvents="box-none">
            <View style={st.zoomGroup}>
              <Pressable onPress={() => changeZoom(-0.15)} style={st.canvasCtrlBtn}>
                <Ionicons name="remove" size={17} color="#f8fafc" />
              </Pressable>
              <Pressable onPress={() => changeZoom(0, true)} style={[st.canvasCtrlBtn, { paddingHorizontal: 9 }]}>
                <Text style={{ color: '#e2e8f0', fontSize: 11.5, fontWeight: '800' }}>
                  {Math.round(zoom * 100)}% • Sıfırla
                </Text>
              </Pressable>
              <Pressable onPress={() => changeZoom(0.15)} style={st.canvasCtrlBtn}>
                <Ionicons name="add" size={17} color="#f8fafc" />
              </Pressable>
              <Pressable onPress={handleAutoArrange} style={[st.canvasCtrlBtn, { paddingHorizontal: 10, marginLeft: 4 }]}>
                <Ionicons name="grid-outline" size={14} color="#38bdf8" />
                <Text style={{ color: '#e2e8f0', fontSize: 11.5, fontWeight: '700', marginLeft: 5 }}>
                  Otomatik Hizala
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => setDrawerOpen(true)}
              style={[
                st.addNodeFab,
                { backgroundColor: ACCENT },
                glassAccentRim,
              ]}
            >
              {glassAccentGloss}
              <Ionicons name="add-circle" size={19} color={glassOn ? '#ffffff' : C.onAccent} />
              <Text style={{ color: glassOn ? '#ffffff' : C.onAccent, fontSize: 13.5, fontWeight: '800', marginLeft: 6 }}>
                + Düğüm Ekle
              </Text>
            </Pressable>
          </View>
        </View>

        {drawerOpen && (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[
              st.sheetOverlay,
              {
                paddingHorizontal: sheetPadH,
                paddingVertical: sheetPadV,
              },
              glassOn && { backgroundColor: 'transparent' },
            ]}
          >
            {glassSheetBackdrop}
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setDrawerOpen(false)} />
            <View
              style={[
                st.sheetCard,
                {
                  maxWidth: sheetMaxW,
                  maxHeight: sheetMaxH,
                  backgroundColor: glassOn ? 'transparent' : C.card,
                  borderColor: glassOn ? undefined : C.hairline,
                  borderRadius: glassOn ? 24 : 20,
                },
                glassOn && [
                  getLiquidGlassBorder(isDark),
                  {
                    shadowColor: '#000000',
                    shadowOpacity: isDark ? 0.68 : 0.28,
                    shadowRadius: 32,
                    shadowOffset: { width: 0, height: 18 },
                    elevation: 20,
                  },
                ],
              ]}
            >
              {glassSheetLayers}
              <View style={[st.sheetHead, { height: sheetHeadH, borderBottomColor: glassBorderCol }]}>
                <Text style={{ color: glassTitle, fontSize: 16, fontWeight: '700', flex: 1 }}>
                  Tuvale Düğüm Ekle
                </Text>
                <Pressable
                  onPress={() => setDrawerOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={[
                    st.iconBtn,
                    { backgroundColor: glassBtnBg, borderColor: glassBorderCol },
                    glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 17, overflow: 'hidden' }],
                  ]}
                >
                  <Ionicons name="close" size={18} color={glassTitle} />
                </Pressable>
              </View>

              <View
                style={[
                  st.searchBox,
                  { backgroundColor: glassInputBg, borderColor: glassBorderCol, marginTop: 10, overflow: 'hidden' },
                  glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 14 }],
                ]}
              >
                {glassInputGlints}
                <Ionicons name="search-outline" size={16} color={glassSub} />
                <TextInput
                  style={[st.searchInput, { color: glassTitle }]}
                  value={drawerSearch}
                  onChangeText={setDrawerSearch}
                  placeholder="Düğüm ara..."
                  placeholderTextColor={glassSub}
                />
                {drawerSearch ? (
                  <Pressable onPress={() => setDrawerSearch('')}>
                    <Ionicons name="close-circle" size={16} color={glassSub} />
                  </Pressable>
                ) : null}
              </View>

              {!dq && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingVertical: 10 }}>
                  {NODE_CATEGORIES.map((cat) => {
                    const active = drawerCat === cat.key;
                    return (
                      <Pressable
                        key={cat.key}
                        onPress={() => setDrawerCat(cat.key)}
                        style={[
                          st.catTab,
                          {
                            backgroundColor: active ? cat.color : glassBtnBg,
                            borderColor: active ? cat.color : glassBorderCol,
                            overflow: 'hidden',
                          },
                          glassOn && !active && getLiquidGlassBorder(isDark),
                          glassOn &&
                            active && {
                              borderTopColor: 'rgba(255,255,255,0.72)',
                              borderLeftColor: 'rgba(255,255,255,0.44)',
                            },
                        ]}
                      >
                        {glassOn && active ? glassAccentGloss : null}
                        <Ionicons name={cat.icon} size={15} color={active ? '#ffffff' : glassSub} />
                        <Text style={{ color: active ? '#ffffff' : glassText, fontSize: 12.5, fontWeight: '700', marginLeft: 6 }}>
                          {cat.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}

              <ScrollView style={st.sheetScroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12, paddingTop: dq ? 10 : 0 }}>
                {drawerNodes.length === 0 ? (
                  <Text style={{ color: glassSub, fontSize: 13, textAlign: 'center', paddingVertical: 20 }}>
                    Aramanızla eşleşen düğüm bulunamadı.
                  </Text>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    {drawerNodes.map((d) => (
                      <Pressable
                        key={d.presetId || d.type}
                        onPress={() => handleAddNode(d.type, d.presetParams || null)}
                        style={[
                          st.drawerNodeItem,
                          {
                            backgroundColor: glassSurfaceBg,
                            borderColor: glassBorderCol,
                            width: sheetMaxW > 500 ? '48.8%' : '100%',
                            overflow: 'hidden',
                          },
                          glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 16 }],
                        ]}
                      >
                        {glassOn ? <GlassCardSheen radius={16} isDark={isDark} /> : null}
                        <View style={[st.drawerNodeBadge, { backgroundColor: d.color }]}>
                          <Ionicons name={d.icon} size={18} color="#ffffff" />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={{ color: glassTitle, fontSize: 14, fontWeight: '800' }}>{d.title}</Text>
                          <Text style={{ color: glassSub, fontSize: 11.5, marginTop: 1 }} numberOfLines={1}>
                            {getNodeSubtitle({ type: d.type, params: d.defaultParams })}
                          </Text>
                        </View>
                        <Ionicons name="add-circle-outline" size={21} color={ACCENT} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        )}

        {inspectorNode && (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[
              st.sheetOverlay,
              {
                paddingHorizontal: sheetPadH,
                paddingVertical: sheetPadV,
              },
              glassOn && { backgroundColor: 'transparent' },
            ]}
          >
            {glassSheetBackdrop}
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setInspectorNodeId(null)} />
            <View
              style={[
                st.sheetCard,
                {
                  maxWidth: sheetMaxW,
                  maxHeight: sheetMaxH,
                  backgroundColor: glassOn ? 'transparent' : C.card,
                  borderColor: glassOn ? undefined : C.hairline,
                  borderRadius: glassOn ? 24 : 20,
                },
                glassOn && [
                  getLiquidGlassBorder(isDark),
                  {
                    shadowColor: '#000000',
                    shadowOpacity: isDark ? 0.68 : 0.28,
                    shadowRadius: 32,
                    shadowOffset: { width: 0, height: 18 },
                    elevation: 20,
                  },
                ],
              ]}
            >
              {glassSheetLayers}
              <View style={[st.sheetHead, { height: sheetHeadH, borderBottomColor: glassBorderCol }]}>
                <View
                  style={[
                    st.drawerNodeBadge,
                    { backgroundColor: (NODE_DEFS[inspectorNode.type] || NODE_DEFS.delay).color, marginRight: 10 },
                  ]}
                >
                  <Ionicons
                    name={(NODE_DEFS[inspectorNode.type] || NODE_DEFS.delay).icon}
                    size={17}
                    color="#ffffff"
                  />
                </View>
                <Text style={{ color: glassTitle, fontSize: 16, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                  {(NODE_DEFS[inspectorNode.type] || NODE_DEFS.delay).title} Ayarları
                </Text>
                <Pressable
                  onPress={() => setInspectorNodeId(null)}
                  style={[st.toolBtn, { backgroundColor: ACCENT, borderColor: ACCENT }, glassAccentRim]}
                >
                  {glassAccentGloss}
                  <Text style={[st.toolBtnText, { color: glassOn ? '#ffffff' : C.onAccent, marginLeft: 0 }]}>Tamam</Text>
                </Pressable>
              </View>

              <ScrollView style={st.sheetScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 12 }}>
                {renderInspectorFields()}

                {inspectorNode.type !== 'start' && (
                  <View style={[st.inspectorFooter, { borderTopColor: glassBorderCol }]}>
                    <Pressable
                      onPress={duplicateInspectorNode}
                      style={[
                        st.rowBtn,
                        { backgroundColor: glassBtnBg, borderColor: glassBorderCol },
                        glassOn && [getLiquidGlassBorder(isDark), { borderRadius: 999 }],
                      ]}
                    >
                      <Ionicons name="copy-outline" size={15} color={glassTitle} />
                      <Text style={[st.rowBtnText, { color: glassTitle }]}>Düğümü Kopyala</Text>
                    </Pressable>
                    <Pressable
                      onPress={deleteInspectorNode}
                      style={[
                        st.rowBtn,
                        { backgroundColor: 'rgba(255,69,58,0.16)', borderColor: 'rgba(255,69,58,0.38)' },
                        glassOn && { borderRadius: 999 },
                      ]}
                    >
                      <Ionicons name="trash-outline" size={15} color={RED} />
                      <Text style={[st.rowBtnText, { color: RED }]}>Düğümü Sil</Text>
                    </Pressable>
                  </View>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        )}

        {metaSheetOpen && (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[
              st.sheetOverlay,
              {
                paddingHorizontal: sheetPadH,
                paddingVertical: sheetPadV,
              },
              glassOn && { backgroundColor: 'transparent' },
            ]}
          >
            {glassSheetBackdrop}
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setMetaSheetOpen(false)} />
            <View
              style={[
                st.sheetCard,
                {
                  maxWidth: sheetMaxW,
                  maxHeight: sheetMaxH,
                  backgroundColor: glassOn ? 'transparent' : C.card,
                  borderColor: glassOn ? undefined : C.hairline,
                  borderRadius: glassOn ? 24 : 20,
                },
                glassOn && [
                  getLiquidGlassBorder(isDark),
                  {
                    shadowColor: '#000000',
                    shadowOpacity: isDark ? 0.68 : 0.28,
                    shadowRadius: 32,
                    shadowOffset: { width: 0, height: 18 },
                    elevation: 20,
                  },
                ],
              ]}
            >
              {glassSheetLayers}
              <View style={[st.sheetHead, { height: sheetHeadH, borderBottomColor: glassBorderCol }]}>
                <Text style={{ color: glassTitle, fontSize: 16, fontWeight: '700', flex: 1 }}>
                  Makro Özellikleri
                </Text>
                <Pressable
                  onPress={() => setMetaSheetOpen(false)}
                  style={[st.toolBtn, { backgroundColor: ACCENT, borderColor: ACCENT }, glassAccentRim]}
                >
                  {glassAccentGloss}
                  <Text style={[st.toolBtnText, { color: glassOn ? '#ffffff' : C.onAccent, marginLeft: 0 }]}>Tamam</Text>
                </Pressable>
              </View>
              <ScrollView style={st.sheetScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 12 }}>
                <Text style={[st.fieldLabel, { color: C.sub }]}>TEKRAR AYARLARI</Text>
                <View
                  style={[
                    st.switchRow,
                    { backgroundColor: C.subtle, borderColor: draft.repeatInfinite ? ACCENT : C.hairline },
                  ]}
                >
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={{ color: C.title, fontSize: 13.5, fontWeight: '800' }}>
                      Sürekli Tekrarla (Sonsuz ∞)
                    </Text>
                    <Text style={{ color: C.sub, fontSize: 11.5, marginTop: 2 }}>
                      Akış bittiğinde başa sarıp durdurulana kadar devam eder
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(draft.repeatInfinite)}
                    onValueChange={(val) =>
                      setDraft((p) => (p ? { ...p, repeatInfinite: val } : p))
                    }
                    trackColor={{ false: C.line, true: ACCENT }}
                    thumbColor="#ffffff"
                  />
                </View>
                {Boolean(draft.repeatInfinite) && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={[st.fieldLabel, { color: C.sub }]}>TEKRAR ARALIĞI (MS)</Text>
                    <TextInput
                      style={[st.input, { color: C.title, borderColor: C.hairline, backgroundColor: C.key }]}
                      value={String(draft.repeatDelayMs ?? 100)}
                      onChangeText={(txt) => {
                        const clean = txt.replace(/[^0-9]/g, '');
                        setDraft((p) =>
                          p ? { ...p, repeatDelayMs: clean === '' ? '' : Number(clean) } : p
                        );
                      }}
                      onBlur={() =>
                        setDraft((p) =>
                          p
                            ? {
                                ...p,
                                repeatDelayMs: Math.max(
                                  15,
                                  Math.min(60000, Number(p.repeatDelayMs) || 100)
                                ),
                              }
                            : p
                        )
                      }
                      keyboardType="number-pad"
                      placeholder="100"
                      placeholderTextColor={C.dim}
                    />
                  </View>
                )}
                <Text style={[st.fieldLabel, { color: C.sub }]}>RENK</Text>
                <View style={st.chipRow}>
                  {MACRO_COLORS.map((col) => (
                    <Pressable
                      key={col}
                      onPress={() => setDraft((p) => (p ? { ...p, color: col } : p))}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: col,
                        marginRight: 10,
                        marginBottom: 10,
                        borderWidth: draft.color === col ? 3 : 1,
                        borderColor: draft.color === col ? C.title : 'rgba(255,255,255,0.3)',
                      }}
                    />
                  ))}
                </View>
                <Text style={[st.fieldLabel, { color: C.sub, marginTop: 6 }]}>SİMGE VEYA GALERİ RESMİ</Text>
                <IconImagePicker
                  icon={draft.icon}
                  customIcon={draft.customIcon || ''}
                  onChangeIcon={(ic) =>
                    setDraft((p) => (p ? { ...p, icon: ic || 'git-network-outline' } : p))
                  }
                  onChangeCustomIcon={(uri) =>
                    setDraft((p) => (p ? { ...p, customIcon: uri || '' } : p))
                  }
                  defaultLabel="Varsayılan"
                />
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={() => {
        if (inspectorNodeId) setInspectorNodeId(null);
        else if (drawerOpen) setDrawerOpen(false);
        else if (metaSheetOpen) setMetaSheetOpen(false);
        else if (viewMode === 'editor') setViewMode('library');
        else onClose();
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          paddingTop: r.edgeInsets.top,
          paddingBottom: r.edgeInsets.bottom,
          paddingLeft: r.edgeInsets.left,
          paddingRight: r.edgeInsets.right,
        }}
      >
        {viewMode === 'editor' ? renderEditorView() : renderLibraryView()}
      </View>
    </Modal>
  );
});

const st = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  editorHeader: {
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    justifyContent: 'space-between',
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  toolBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    marginLeft: 5,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  nameInput: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
    paddingVertical: 0,
  },
  sectionHeader: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroRow: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
    justifyContent: 'space-between',
  },
  macroIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runningPill: {
    backgroundColor: 'rgba(34,197,94,0.2)',
    borderWidth: 1,
    borderColor: '#22c55e',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 8,
  },
  runningPillText: {
    color: '#22c55e',
    fontSize: 9.5,
    fontWeight: '900',
  },
  infinitePill: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 7,
  },
  infinitePillText: {
    fontSize: 12,
    fontWeight: '900',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  rowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginLeft: 6,
  },
  rowBtnText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 5,
  },
  rowIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  canvasViewport: {
    flex: 1,
    backgroundColor: '#0B101A',
    overflow: 'hidden',
  },
  nodeCard: {
    position: 'absolute',
    backgroundColor: '#171f2e',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.42,
    shadowRadius: 10,
    elevation: 7,
  },
  nodeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nodeTitle: {
    flex: 1,
    color: '#ffffff',
    fontWeight: '800',
  },
  nodeSubBar: {
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.72)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148,163,184,0.2)',
  },
  nodeSubText: {
    color: '#cbd5e1',
    fontWeight: '600',
  },
  pinBadge: {
    borderWidth: 1.3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectBanner: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.94)',
    borderWidth: 1.5,
    borderColor: '#eab308',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  connectBannerText: {
    flex: 1,
    color: '#fef08a',
    fontSize: 12.5,
    fontWeight: '700',
    marginLeft: 8,
  },
  bannerCutBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 6,
  },
  bannerCancelBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 6,
  },
  bannerBtnText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
  canvasBottomBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.92)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.22)',
    padding: 3,
    marginBottom: 4,
  },
  canvasCtrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 32,
    minWidth: 32,
    borderRadius: 10,
    paddingHorizontal: 6,
  },
  addNodeFab: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    marginBottom: 4,
    elevation: 5,
  },
  sheetOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.56)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: 10,
  },
  sheetCard: {
    width: '100%',
    maxHeight: '84%',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 0,
    paddingBottom: 8,
    overflow: 'hidden',
  },
  sheetScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderBottomWidth: 1,
  },
  catTab: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  drawerNodeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  drawerNodeBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  input: {
    height: 42,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    paddingVertical: 0,
  },
  keyCodePill: {
    height: 42,
    minWidth: 88,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  optChip: {
    height: 35,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
    marginBottom: 7,
  },
  captureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 6,
  },
  captureBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
    marginLeft: 8,
  },
  capturedNote: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  inspectorFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 12,
    marginTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  macroCustomImg: {
    width: '100%',
    height: '100%',
  },
  metaCustomImg: {
    width: '100%',
    height: '100%',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    marginLeft: 8,
    paddingVertical: 0,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  colorSwatch: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    marginRight: 12,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  pickIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 10,
  },
  pickImg: {
    width: '100%',
    height: '100%',
  },
});

export default MacroBlueprintModal;
