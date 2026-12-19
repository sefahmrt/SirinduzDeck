import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  StatusBar,
  useWindowDimensions,
  Image,
  Animated,
  Easing,
  ScrollView,
  Alert,
  Vibration,
  Platform,
  PanResponder,
  Modal,
  TextInput,
  useColorScheme,
} from 'react-native';
import { Pressable } from './src/components/Press';
import YoutubeLiveArtSlot from './src/components/YoutubeLiveArtSlot';
import { setSoundEnabled } from './src/utils/clickSound';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons, MaterialCommunityIcons, Feather, FontAwesome5 } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

function placeholderIcon(media, big) {
  const src = media.source || '';
  if (src === 'Google Chrome') return 'logo-chrome';
  if (src === 'Microsoft Edge') return 'logo-edge';
  if (src === 'Firefox') return 'logo-firefox';
  if (media.kind === 'video') return 'film-outline';
  return big ? 'musical-notes' : 'musical-note';
}
import { ThemeContext, buildTheme, useTheme, surface, corners, fontOf } from './src/themes/theme';
import { PixelBackground, PixelTexture } from './src/themes/PixelBackground';
import { SpiderBackground, SpiderTexture, SpiderOverlay } from './src/themes/SpiderBackground';
import { DEFAULT_SETTINGS, mergeSettings, PERF_WIDGETS } from './src/data/settings';
import { pushHistory } from './src/data/metrics';
import Home from './src/screens/Home';
import SettingsPage from './src/screens/SettingsPage';

if (typeof ErrorUtils !== 'undefined' && ErrorUtils.setGlobalHandler) {
  const prevHandler = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    const msg = String((error && error.message) || '');
    if (msg.includes('immutable') || msg.includes('frozen') || msg.includes('actualDuration') || msg.includes('lanes')) {
      return;
    }
    if (prevHandler) prevHandler(error, isFatal);
  });
}

import { getServerUrl, loadSavedServerUrl, subscribeServerUrl } from './src/utils/serverUrl';
const TOKEN = '';
const SCROLL_UP = 1;

const NEUTRAL_ICON_BG = 'rgba(255,255,255,0.07)';
const RAIL_W = 90;
const ARC_STEP = 60;
const ARC_GAP = 64;
const LAZY_PROFILES = ['focus', 'launcher', 'corner_arc', 'bottom_sheet', 'header_bar', 'carousel_strip', 'control_center', 'corner_stack', 'free_bubble'];
const POP_PROFILES = ['launcher', 'corner_arc', 'bottom_sheet', 'header_bar', 'carousel_strip', 'control_center', 'corner_stack', 'free_bubble'];

function arcLayout(groups, o = {}) {
  const start = ((o.startDeg || 0) * Math.PI) / 180;
  const maxX = o.maxX || 9999;
  const maxY = o.maxY || 9999;
  const out = [];
  let r = o.firstR || 92;
  const bounds = (radius) => {
    const lo = Math.max(start, radius > maxX ? Math.acos(Math.min(1, maxX / radius)) : 0);
    const hi = radius > maxY ? Math.asin(Math.min(1, maxY / radius)) : Math.PI / 2;
    return [lo, Math.max(hi, lo + 0.05)];
  };
  const capOf = (radius) => {
    const [lo, hi] = bounds(radius);
    return Math.max(1, Math.floor((radius * (hi - lo)) / ARC_STEP) + 1);
  };
  const place = (part, radius) => {
    const [lo, hi] = bounds(radius);
    part.forEach((p, i) => {
      const th = lo + (part.length === 1 ? (hi - lo) / 2 : (i * (hi - lo)) / (part.length - 1));
      out.push({ p, r: radius, ox: -radius * Math.cos(th), oy: -radius * Math.sin(th) });
    });
  };
  groups.forEach((g) => {
    const list = g.items;
    if (!list.length) return;
    if (g.single) {
      let guard = 0;
      while (capOf(r) < list.length && guard < 200) {
        r += 4;
        guard += 1;
      }
      place(list, r);
      r += ARC_GAP;
      return;
    }
    let k = 0;
    while (k < list.length) {
      const cap = capOf(r);
      place(list.slice(k, k + cap), r);
      k += cap;
      r += ARC_GAP;
    }
  });
  return out;
}
const GRID_PAD = 12;
const THUMB = 20;
const TOUCH_H = 44;
const LYRICS_H = 120;

const pad = (n) => String(n).padStart(2, '0');
const fmt = (s) => {
  if (!s || s < 0 || !isFinite(s)) return '0:00';
  return `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
};
const spotifyPlaylistId = (uri) => {
  const parts = String(uri || '').split(':');
  const playlistIndex = parts.lastIndexOf('playlist');
  return playlistIndex >= 0 ? parts[playlistIndex + 1] || null : null;
};
const fmtHMS = (s) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(t % 60)}` : `${pad(m)}:${pad(t % 60)}`;
};

const api = (path) => {
  const base = getServerUrl();
  return `${base}${path}${TOKEN ? (path.includes('?') ? '&' : '?') + 't=' + encodeURIComponent(TOKEN) : ''}`;
};

async function sendCommand(action) {
  try {
    const r = await fetch(api(`/control?action=${action}`));
    return await r.json();
  } catch (e) {
    return { status: 'error', message: 'Bağlantı yok' };
  }
}

const B = (id, label, icon, o = {}) => ({ id, label, icon, ...o });
const tintOf = (it, RED, fallback) => (it.danger || it.color === '@red' ? RED : it.color || fallback);

const PAGES = [
  { key: 'media', title: 'Çalıyor', icon: 'musical-notes' },
  { key: 'search', title: 'Ara', icon: 'search' },
  {
    key: 'mediaplus',
    title: 'Medya',
    icon: 'play-circle-outline',
    items: [
      B('media_stop', 'Durdur', 'stop-circle-outline'),
      B('vol_down5', 'Ses −5', 'remove-circle-outline', { repeat: true }),
      B('vol_up5', 'Ses +5', 'add-circle-outline', { repeat: true }),
      B('tool_mute', 'Sessiz', 'volume-mute-outline'),
      B('yt_play', 'YT Oynat', 'logo-youtube', { color: '#ff3b30' }),
      B('yt_seek_back', '−10 sn', 'play-back'),
      B('yt_seek_fwd', '+10 sn', 'play-forward'),
      B('yt_subs', 'Altyazı', 'chatbox-ellipses-outline'),
      B('yt_fullscreen', 'Tam Ekran', 'expand-outline'),
    ],
  },
  { key: 'time', title: 'Zaman', icon: 'timer-outline' },
  {
    key: 'system',
    title: 'Sistem',
    icon: 'power-outline',
    items: [
      B('lock', 'Kilitle', 'lock-closed-outline'),
      B('sleep', 'Uyku', 'moon-outline'),
      B('monitor_off', 'Ekranı Kapat', 'desktop-outline'),
      B('keep_awake', 'Uyanık Tut', 'cafe-outline'),
      B('bright_down', 'Parlaklık −', 'sunny-outline', { repeat: true }),
      B('bright_up', 'Parlaklık +', 'sunny', { repeat: true }),
      B('shutdown_30', '30 dk Sonra Kapat', 'timer-outline', { confirm: true, danger: true }),
      B('restart', 'Yeniden Başlat', 'refresh-outline', { confirm: true, danger: true }),
      B('shutdown', 'Kapat', 'power', { confirm: true, danger: true }),
    ],
  },
  {
    key: 'windows',
    title: 'Windows',
    icon: 'logo-windows',
    items: [
      B('start_menu', 'Başlat', 'logo-windows'),
      B('show_desktop', 'Masaüstü', 'desktop-outline'),
      B('task_view', 'Görev Görünümü', 'albums-outline'),
      B('win_search', 'Ara', 'search-outline'),
      B('action_center', 'Hızlı Ayarlar', 'options-outline'),
      B('win_settings', 'Ayarlar', 'settings-outline'),
      B('run_dialog', 'Çalıştır', 'terminal-outline'),
      B('clipboard_hist', 'Pano Geçmişi', 'clipboard-outline'),
      B('emoji', 'Emoji', 'happy-outline'),
      B('tool_shot', 'Ekran Al', 'camera-outline'),
      B('screen_record', 'Ekran Kaydı', 'videocam-outline', { color: '@red' }),
    ],
  },
  {
    key: 'window',
    title: 'Pencere',
    icon: 'albums-outline',
    items: [
      B('win_left', 'Sola Yasla', 'arrow-back'),
      B('win_right', 'Sağa Yasla', 'arrow-forward'),
      B('win_up', 'Büyüt', 'chevron-up'),
      B('win_down', 'Küçült', 'chevron-down'),
      B('alt_tab', 'Alt+Tab', 'swap-horizontal-outline'),
      B('new_desktop', 'Yeni Masaüstü', 'add-circle-outline'),
      B('desktop_left', 'Masaüstü ◀', 'chevron-back-circle-outline'),
      B('desktop_right', 'Masaüstü ▶', 'chevron-forward-circle-outline'),
      B('fullscreen', 'Tam Ekran', 'expand-outline'),
      B('close_window', 'Pencereyi Kapat', 'close-circle-outline', { confirm: true, danger: true }),
    ],
  },
  {
    key: 'edit',
    title: 'Düzenle',
    icon: 'create-outline',
    items: [
      B('copy', 'Kopyala', 'copy-outline'),
      B('paste', 'Yapıştır', 'clipboard-outline'),
      B('cut', 'Kes', 'cut-outline'),
      B('undo', 'Geri Al', 'arrow-undo-outline'),
      B('redo', 'Yinele', 'arrow-redo-outline'),
      B('select_all', 'Tümünü Seç', 'scan-outline'),
      B('save', 'Kaydet', 'save-outline'),
      B('find', 'Bul', 'search-outline'),
    ],
  },
  {
    key: 'keys',
    title: 'Tuşlar',
    icon: 'keypad-outline',
    items: [
      B('key_enter', 'Enter', 'return-down-back-outline'),
      B('esc', 'Esc', 'close-outline'),
      B('key_backspace', 'Backspace', 'backspace-outline', { repeat: true }),
      B('key_delete', 'Delete', 'trash-outline', { repeat: true }),
      B('key_tab', 'Tab', 'arrow-forward-circle-outline'),
      B('key_space', 'Boşluk', 'ellipsis-horizontal', { repeat: true }),
      B('key_up', 'Yukarı', 'arrow-up', { repeat: true }),
      B('key_down', 'Aşağı', 'arrow-down', { repeat: true }),
      B('key_left', 'Sol', 'arrow-back', { repeat: true }),
      B('key_right', 'Sağ', 'arrow-forward', { repeat: true }),
      B('key_home', 'Home', 'arrow-up-circle-outline'),
      B('key_end', 'End', 'arrow-down-circle-outline'),
    ],
  },
  {
    key: 'browser',
    title: 'Tarayıcı',
    icon: 'globe-outline',
    items: [
      B('tab_new', 'Yeni Sekme', 'add'),
      B('tab_close', 'Sekmeyi Kapat', 'close'),
      B('tab_reopen', 'Geri Aç', 'arrow-undo-circle-outline'),
      B('tab_prev', 'Önceki Sekme', 'chevron-back'),
      B('tab_next', 'Sonraki Sekme', 'chevron-forward'),
      B('nav_back', 'Geri', 'arrow-back'),
      B('nav_forward', 'İleri', 'arrow-forward'),
      B('reload', 'Yenile', 'reload'),
      B('address_bar', 'Adres Çubuğu', 'link-outline'),
      B('incognito', 'Gizli Sekme', 'eye-off-outline'),
      B('zoom_in', 'Yakınlaştır', 'add-circle-outline', { repeat: true }),
      B('zoom_out', 'Uzaklaştır', 'remove-circle-outline', { repeat: true }),
    ],
  },
  {
    key: 'apps',
    title: 'Uygulamalar',
    icon: 'apps',
    items: [
      B('app_spotify', 'Spotify', 'spotify', { lib: 'm', color: '#1db954' }),
      B('app_chrome', 'Chrome', 'logo-chrome', { color: '#4285f4' }),
      B('app_code', 'VS Code', 'code', { lib: 'f', color: '#007acc' }),
      B('app_discord', 'Discord', 'discord', { lib: 'fa', color: '#5865f2' }),
      B('app_whatsapp', 'WhatsApp', 'logo-whatsapp', { color: '#25d366' }),
      B('app_steam', 'Steam', 'logo-steam'),
      B('app_explorer', 'Dosyalar', 'folder-outline', { color: '#ffd60a' }),
      B('app_notepad', 'Not Defteri', 'document-text-outline'),
      B('tool_calc', 'Hesap Mak.', 'calculator-outline'),
      B('app_terminal', 'Terminal', 'console', { lib: 'm' }),
      B('app_taskmgr', 'Görev Yön.', 'speedometer-outline'),
      B('web_youtube', 'YouTube', 'logo-youtube', { color: '#ff3b30' }),
      B('web_github', 'GitHub', 'logo-github'),
      B('web_claude', 'Claude', 'sparkles-outline', { color: '#d97757' }),
    ],
  },
  {
    key: 'folders',
    title: 'Klasörler',
    icon: 'folder-open-outline',
    items: [
      B('folder_downloads', 'İndirilenler', 'download-outline'),
      B('folder_documents', 'Belgeler', 'document-text-outline'),
      B('folder_desktop', 'Masaüstü', 'desktop-outline'),
      B('folder_pictures', 'Resimler', 'image-outline'),
      B('folder_music', 'Müzik', 'musical-notes-outline'),
      B('folder_videos', 'Videolar', 'film-outline'),
      B('folder_thispc', 'Bu Bilgisayar', 'laptop-outline'),
      B('empty_recycle', 'Kutuyu Boşalt', 'trash-outline', { confirm: true, danger: true }),
    ],
  },
  {
    key: 'settings',
    title: 'Win Ayarları',
    icon: 'settings-outline',
    items: [
      B('set_display', 'Ekran', 'tv-outline'),
      B('set_sound', 'Ses', 'volume-high-outline'),
      B('set_bluetooth', 'Bluetooth', 'bluetooth-outline'),
      B('set_wifi', 'Wi-Fi', 'wifi-outline'),
      B('set_airplane', 'Uçak Modu', 'airplane-outline'),
      B('set_power', 'Güç ve Uyku', 'flash-outline'),
      B('set_apps', 'Uygulamalar', 'apps-outline'),
      B('set_update', 'Güncelleme', 'cloud-download-outline'),
    ],
  },
  {
    key: 'info',
    title: 'Bilgi',
    icon: 'information-circle-outline',
    items: [
      B('info_ip_local', 'Yerel IP', 'wifi-outline'),
      B('info_ip_public', 'Genel IP', 'globe-outline'),
      B('copy_ip', 'IP Kopyala', 'copy-outline'),
      B('info_wifi', 'Wi-Fi Adı', 'wifi'),
      B('info_ping', 'Ping', 'pulse-outline'),
      B('info_battery', 'Pil', 'battery-half-outline'),
      B('info_ram', 'RAM', 'hardware-chip-outline'),
      B('info_cpu', 'İşlemci', 'speedometer-outline'),
      B('info_disk', 'Disk', 'server-outline'),
    ],
  },
  {
    key: 'present',
    title: 'Sunum',
    icon: 'easel-outline',
    items: [
      B('ppt_start', 'Başlat', 'play-circle-outline'),
      B('ppt_prev', 'Önceki', 'chevron-back'),
      B('ppt_next', 'Sonraki', 'chevron-forward'),
      B('ppt_black', 'Siyah Ekran', 'moon'),
      B('ppt_end', 'Bitir', 'stop-circle-outline'),
    ],
  },
  {
    key: 'mouse',
    title: 'Fare',
    icon: 'hand-left-outline',
    items: [
      B('mouse_up', 'Yukarı', 'caret-up-circle-outline', { repeat: true }),
      B('mouse_down', 'Aşağı', 'caret-down-circle-outline', { repeat: true }),
      B('mouse_left', 'Sola', 'caret-back-circle-outline', { repeat: true }),
      B('mouse_right', 'Sağa', 'caret-forward-circle-outline', { repeat: true }),
      B('click_left', 'Sol Tık', 'radio-button-on-outline'),
      B('click_right', 'Sağ Tık', 'ellipse-outline'),
      B('click_double', 'Çift Tık', 'radio-button-on'),
      B('scroll_up', 'Kaydır ↑', 'chevron-up', { repeat: true }),
      B('scroll_down', 'Kaydır ↓', 'chevron-down', { repeat: true }),
    ],
  },
  {
    key: 'code',
    title: 'VS Code',
    icon: 'code-slash-outline',
    items: [
      B('code_palette', 'Komut Paleti', 'terminal-outline'),
      B('code_quickopen', 'Dosya Aç', 'document-outline'),
      B('code_panel', 'Alt Panel', 'browsers-outline'),
      B('code_find_all', 'Her Yerde Ara', 'search-outline'),
      B('code_format', 'Biçimlendir', 'color-wand-outline'),
      B('code_comment', 'Yorum Satırı', 'chatbubble-outline'),
      B('code_uncomment', 'Yorumu Kaldır', 'chatbubble-ellipses-outline'),
      B('code_run', 'Çalıştır', 'play'),
      B('code_stop', 'Durdur', 'stop'),
      B('code_save_all', 'Hepsini Kaydet', 'save-outline'),
    ],
  },
];

const ALL_ITEMS = {};
PAGES.forEach((p) => (p.items || []).forEach((it) => { if (!ALL_ITEMS[it.id]) ALL_ITEMS[it.id] = it; }));
const CATS = PAGES.filter((p) => p.items);
const renderCatalogIcon = (item, size, color) => <Icon item={item} size={size} color={color} />;

function Icon({ item, size = 24, color = '#fff' }) {
  if (item.lib === 'm') return <MaterialCommunityIcons name={item.icon} size={size} color={color} />;
  if (item.lib === 'f') return <Feather name={item.icon} size={size} color={color} />;
  if (item.lib === 'fa') return <FontAwesome5 name={item.icon} size={size} color={color} brand />;
  return <Ionicons name={item.icon} size={size} color={color} />;
}

function usePress(item, onAction, bounce = 0) {
  const scale = useRef(new Animated.Value(1)).current;
  const timerRef = useRef(null);

  const stopRepeat = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };
  useEffect(() => stopRepeat, []);

  const spring = (to) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 50, bounciness: bounce }).start();

  const startRepeat = () => {
    sendCommand(item.id);
    stopRepeat();
    timerRef.current = setInterval(() => sendCommand(item.id), 100);
  };

  return {
    scale,
    handlers: {
      onPressIn: () => spring(0.94),
      onPressOut: () => {
        stopRepeat();
        spring(1);
      },
      onPress: () => (item.run ? item.run() : onAction(item)),
      onLongPress: item.repeat ? startRepeat : undefined,
      delayLongPress: 280,
    },
  };
}

function Tile({ item, onAction, width }) {
  const { C, RED, s, shape } = useTheme();
  const { scale, handlers } = usePress(item, onAction, shape.skin === 'spider' ? 12 : 0);
  const tint = tintOf(item, RED, C.text);
  const hasTint = item.danger || item.color;
  return (
    <Animated.View
      style={[
        s.tile,
        { width },
        shape.pixel
          ? { transform: [{ translateY: scale.interpolate({ inputRange: [0.94, 1], outputRange: [3, 0], extrapolate: 'clamp' }) }] }
          : shape.skin === 'spider'
          ? { transform: [{ translateY: scale.interpolate({ inputRange: [0.94, 1], outputRange: [3, 0] }) }, { scale: scale.interpolate({ inputRange: [0.94, 1], outputRange: [0.88, 1] }) }] }
          : { transform: [{ scale }] },
        item.accent && s.tileAccent,
        item.danger && s.tileDanger,
      ]}
    >
      {shape.skin === 'spider' ? <SpiderTexture kind={item.danger ? 'danger' : item.accent ? 'accent' : 'tile'} seed={item.id} w={width} h={100} /> : null}
      {shape.pixel ? <PixelTexture kind={item.danger ? 'redstone' : item.accent ? 'grass' : 'stone'} seed={item.id} w={width} h={100} /> : null}
      <Pressable style={s.tileFill} {...handlers}>
        <View
          style={[
            s.tileIcon,
            shape.iconFill && { backgroundColor: item.accent ? 'rgba(255,255,255,0.22)' : hasTint ? tint + '22' : NEUTRAL_ICON_BG },
          ]}
        >
          <Icon item={item} size={shape.tileLayout === 'row' ? 24 : 28} color={item.accent ? C.onAccent : tint} />
        </View>
        <Text style={[s.tileLabel, item.accent && { color: C.onAccent }]} numberOfLines={2}>
          {item.label}
        </Text>
        {item.repeat && !item.accent ? <View style={s.repeatDot} /> : null}
      </Pressable>
    </Animated.View>
  );
}

const MC_PLAY = require('./img/mc_play.png');

function RoundBtn({ item, onAction, size = 48, primary = false, style }) {
  const { C, RED, s, shape } = useTheme();
  const { scale, handlers } = usePress(item, onAction);
  const tint = tintOf(item, RED, C.text);
  const img = primary && shape.pixel;
  return (
    <Animated.View
      style={[
        s.round,
        { width: size, height: size, borderRadius: size * shape.btn, transform: [{ scale }] },
        primary && s.roundPrimary,
        img && { backgroundColor: 'transparent', borderWidth: 0, overflow: 'hidden' },
        style,
      ]}
    >
      <Pressable style={s.fill} {...handlers} hitSlop={6}>
        {img ? (
          <>
            <Image source={MC_PLAY} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: size, height: size }]} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} pointerEvents="none" />
          </>
        ) : null}
        <Icon item={item} size={Math.round(size * 0.45)} color={img ? '#ffffff' : primary ? C.onAccent : tint} />
      </Pressable>
    </Animated.View>
  );
}

const resolveItems = (p, ids) =>
  Array.isArray(ids) ? ids.map((id) => p.items.find((i) => i.id === id) || ALL_ITEMS[id]).filter(Boolean) : p.items;

const ICON_SETS = [
  { title: 'Genel', icons: ['star-outline', 'heart-outline', 'home-outline', 'flag-outline', 'bookmark-outline', 'bulb-outline', 'rocket-outline', 'flame-outline', 'flash-outline', 'diamond-outline', 'trophy-outline', 'gift-outline', 'key-outline', 'lock-closed-outline', 'notifications-outline', 'pin-outline', 'location-outline', 'time-outline', 'calendar-outline', 'search-outline', 'settings-outline', 'options-outline', 'sparkles-outline', 'color-palette-outline', 'ribbon-outline', 'planet-outline', 'infinite-outline', 'eye-outline'] },
  { title: 'Medya', icons: ['musical-notes-outline', 'musical-note-outline', 'headset-outline', 'mic-outline', 'videocam-outline', 'film-outline', 'camera-outline', 'image-outline', 'images-outline', 'play-circle-outline', 'radio-outline', 'tv-outline', 'volume-high-outline', 'disc-outline', 'albums-outline', 'aperture-outline', 'easel-outline', 'logo-youtube', 'logo-twitch', 'logo-vimeo'] },
  { title: 'Oyun', icons: ['game-controller-outline', 'dice-outline', 'extension-puzzle-outline', 'shield-outline', 'skull-outline', 'trophy-outline', 'rocket-outline', 'flash-outline', 'logo-steam', 'logo-playstation', 'logo-xbox', 'logo-discord', 'logo-twitch', 'sparkles-outline', 'flame-outline', 'diamond-outline'] },
  { title: 'İş & Ofis', icons: ['briefcase-outline', 'document-text-outline', 'folder-outline', 'folder-open-outline', 'clipboard-outline', 'calculator-outline', 'mail-outline', 'print-outline', 'attach-outline', 'create-outline', 'newspaper-outline', 'book-outline', 'library-outline', 'school-outline', 'pencil-outline', 'copy-outline', 'save-outline', 'archive-outline', 'layers-outline', 'stats-chart-outline', 'bar-chart-outline', 'pie-chart-outline', 'trending-up-outline', 'analytics-outline'] },
  { title: 'Teknoloji', icons: ['desktop-outline', 'laptop-outline', 'phone-portrait-outline', 'tablet-portrait-outline', 'hardware-chip-outline', 'terminal-outline', 'code-slash-outline', 'bug-outline', 'wifi-outline', 'bluetooth-outline', 'battery-full-outline', 'power-outline', 'globe-outline', 'link-outline', 'qr-code-outline', 'finger-print-outline', 'shield-checkmark-outline', 'speedometer-outline', 'cube-outline', 'server-outline', 'cloud-outline', 'cloud-upload-outline', 'cloud-download-outline', 'git-branch-outline', 'git-merge-outline', 'git-pull-request-outline', 'git-commit-outline', 'sync-outline', 'construct-outline', 'build-outline', 'hammer-outline', 'flask-outline', 'magnet-outline'] },
  { title: 'Uygulama', icons: ['logo-chrome', 'logo-firefox', 'logo-edge', 'logo-windows', 'logo-apple', 'logo-android', 'logo-google', 'logo-github', 'logo-whatsapp', 'logo-instagram', 'logo-facebook', 'logo-twitter', 'logo-linkedin', 'logo-reddit', 'logo-slack', 'logo-skype', 'logo-tiktok', 'logo-pinterest', 'logo-snapchat', 'logo-amazon', 'logo-dropbox', 'logo-paypal', 'logo-bitcoin', 'logo-wordpress', 'logo-python', 'logo-javascript', 'logo-react', 'logo-nodejs', 'logo-html5', 'logo-css3', 'logo-docker', 'logo-vue', 'logo-angular', 'logo-npm'] },
  { title: 'İletişim', icons: ['chatbubble-outline', 'chatbubbles-outline', 'call-outline', 'send-outline', 'megaphone-outline', 'people-outline', 'person-outline', 'person-circle-outline', 'share-social-outline', 'at-outline', 'happy-outline', 'thumbs-up-outline', 'thumbs-down-outline', 'hand-left-outline', 'hand-right-outline'] },
  { title: 'Ulaşım & Doğa', icons: ['airplane-outline', 'car-outline', 'bicycle-outline', 'bus-outline', 'boat-outline', 'train-outline', 'walk-outline', 'navigate-outline', 'compass-outline', 'map-outline', 'earth-outline', 'sunny-outline', 'moon-outline', 'rainy-outline', 'snow-outline', 'thunderstorm-outline', 'umbrella-outline', 'water-outline', 'leaf-outline', 'flower-outline', 'paw-outline', 'fish-outline', 'rose-outline', 'flame-outline'] },
  { title: 'Yemek', icons: ['restaurant-outline', 'cafe-outline', 'pizza-outline', 'fast-food-outline', 'beer-outline', 'wine-outline', 'ice-cream-outline', 'nutrition-outline', 'fish-outline', 'leaf-outline', 'flame-outline', 'water-outline'] },
  { title: 'Spor & Sağlık', icons: ['fitness-outline', 'barbell-outline', 'football-outline', 'basketball-outline', 'tennisball-outline', 'baseball-outline', 'american-football-outline', 'golf-outline', 'bicycle-outline', 'walk-outline', 'stopwatch-outline', 'timer-outline', 'medal-outline', 'medkit-outline', 'medical-outline', 'pulse-outline', 'bandage-outline', 'body-outline', 'heart-outline', 'happy-outline'] },
  { title: 'Alışveriş', icons: ['cart-outline', 'bag-outline', 'basket-outline', 'card-outline', 'cash-outline', 'wallet-outline', 'pricetag-outline', 'receipt-outline', 'storefront-outline', 'shirt-outline', 'glasses-outline', 'watch-outline', 'gift-outline', 'diamond-outline'] },
  { title: 'Semboller', icons: ['add-circle-outline', 'checkmark-circle-outline', 'close-circle-outline', 'alert-circle-outline', 'help-circle-outline', 'information-circle-outline', 'remove-circle-outline', 'ellipse-outline', 'square-outline', 'triangle-outline', 'shapes-outline', 'apps-outline', 'grid-outline', 'list-outline', 'menu-outline', 'hourglass-outline', 'refresh-outline', 'swap-horizontal-outline', 'arrow-up-circle-outline', 'arrow-down-circle-outline'] },
];

function Reorderable({ keys, onReorder, onDragChange, renderItem, style, itemStyle }) {
  const rects = useRef({});
  const dragRef = useRef(null);
  const orderRef = useRef(keys);
  const cb = useRef({});
  cb.current = { keys, onReorder, onDragChange };
  const [local, setLocal] = useState(null);
  const [dragKey, setDragKey] = useState(null);
  const tr = useRef(new Animated.ValueXY()).current;

  const end = useCallback(() => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragKey(null);
    setLocal(null);
    tr.setValue({ x: 0, y: 0 });
    const { keys: k, onReorder: fn, onDragChange: dc } = cb.current;
    dc && dc(false);
    const next = orderRef.current;
    if (next.length === k.length && next.some((x, i) => x !== k[i])) fn(next);
  }, [tr]);
  const endRef = useRef(end);
  endRef.current = end;

  const begin = useCallback(
    (key) => {
      const r = rects.current[key];
      if (!r || dragRef.current) return;
      orderRef.current = cb.current.keys;
      dragRef.current = { key, cx: r.x + r.width / 2, cy: r.y + r.height / 2, lock: 0 };
      tr.setValue({ x: 0, y: 0 });
      setLocal(cb.current.keys);
      setDragKey(key);
      cb.current.onDragChange && cb.current.onDragChange(true);
      Haptics.selectionAsync().catch(() => {});
    },
    [tr]
  );

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponderCapture: () => !!dragRef.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const d = dragRef.current;
        if (!d) return;
        const px = d.cx + g.dx;
        const py = d.cy + g.dy;
        const cur = rects.current[d.key];
        if (cur) tr.setValue({ x: px - (cur.x + cur.width / 2), y: py - (cur.y + cur.height / 2) });
        if (Date.now() < d.lock) return;
        const list = orderRef.current;
        const hit = list.find((k) => {
          const r = rects.current[k];
          return k !== d.key && r && px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;
        });
        if (hit) {
          const next = list.filter((k) => k !== d.key);
          const to = next.indexOf(hit) + (list.indexOf(hit) > list.indexOf(d.key) ? 1 : 0);
          next.splice(to, 0, d.key);
          orderRef.current = next;
          d.lock = Date.now() + 150;
          setLocal(next);
        }
      },
      onPanResponderRelease: () => endRef.current(),
      onPanResponderTerminate: () => endRef.current(),
    })
  ).current;

  const list = local || keys;
  return (
    <View style={style} onTouchEnd={end} onTouchCancel={end} {...pan.panHandlers}>
      {list.map((k) => {
        const dragging = k === dragKey;
        return (
          <Animated.View
            key={k}
            onLayout={(e) => {
              rects.current[k] = e.nativeEvent.layout;
            }}
            style={[
              itemStyle,
              dragging && {
                zIndex: 20,
                elevation: 10,
                opacity: 0.92,
                transform: [...tr.getTranslateTransform(), { scale: 1.05 }],
              },
            ]}
          >
            {renderItem(k, () => begin(k), dragging)}
          </Animated.View>
        );
      })}
    </View>
  );
}

function EditTile({ item, width, begin, onRemove }) {
  const { RED } = useTheme();
  const noop = useRef(() => { }).current;
  const dummy = useMemo(() => ({ ...item, run: noop, repeat: false, confirm: false }), [item, noop]);
  return (
    <View>
      <View pointerEvents="none">
        <Tile item={dummy} onAction={noop} width={width} />
      </View>
      <Pressable style={StyleSheet.absoluteFill} onLongPress={begin} delayLongPress={160} />
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: RED,
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 5,
        }}
      >
        <Ionicons name="close" size={16} color="#fff" />
      </Pressable>
    </View>
  );
}

function Grid({ items, onAction, tileW, footer, emptyText, onReorder, onRemove, onReset, resettable }) {
  const { s, C, ACCENT } = useTheme();
  const [edit, setEdit] = useState(false);
  const [lock, setLock] = useState(false);
  const editable = !!(onReorder && onRemove);
  const list = items.filter((it, i, a) => a.findIndex((x) => x.id === it.id) === i);
  const chip = {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginLeft: 6,
    backgroundColor: 'rgba(255,255,255,0.07)',
  };
  return (
    <View style={{ flex: 1 }}>
      {editable && (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 12, paddingTop: 2, paddingBottom: 2 }}>
          {edit && <Text style={{ color: C.sub, fontSize: 12, flex: 1 }}>Basılı tutup sürükle · ✕ ile kaldır</Text>}
          {edit && resettable && onReset ? (
            <Pressable onPress={onReset} style={chip}>
              <Ionicons name="refresh-outline" size={15} color={C.sub} />
              <Text style={{ color: C.sub, fontSize: 12.5, fontWeight: '700', marginLeft: 5 }}>Varsayılan</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => setEdit((e) => !e)} style={[chip, edit && { backgroundColor: ACCENT }]}>
            <Ionicons name={edit ? 'checkmark' : 'create-outline'} size={15} color={edit ? C.onAccent : C.sub} />
            <Text style={{ color: edit ? C.onAccent : C.sub, fontSize: 12.5, fontWeight: '700', marginLeft: 5 }}>
              {edit ? 'Bitti' : 'Düzenle'}
            </Text>
          </Pressable>
        </View>
      )}
      <ScrollView
        contentContainerStyle={edit ? undefined : s.grid}
        scrollEnabled={!lock}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {edit ? (
          <>
            <Reorderable
              style={s.grid}
              keys={list.map((it) => it.id)}
              onReorder={onReorder}
              onDragChange={setLock}
              renderItem={(id, begin) => {
                const it = list.find((x) => x.id === id);
                return it ? <EditTile item={it} width={tileW} begin={begin} onRemove={() => onRemove(id)} /> : null;
              }}
            />
            {list.length === 0 ? <Text style={s.emptyText}>Hiç tuş kalmadı. “Varsayılan” ile geri getirebilirsin.</Text> : null}
          </>
        ) : (
          <>
            {list.map((it) => (
              <Tile key={it.id} item={it} onAction={onAction} width={tileW} />
            ))}
            {footer ? <Tile item={footer} onAction={() => { }} width={tileW} /> : null}
            {list.length === 0 && emptyText ? <Text style={s.emptyText}>{emptyText}</Text> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function IconPicker({ icon, onPick }) {
  const { C, ACCENT, ed } = useTheme();
  const [ci, setCi] = useState(0);
  const set = ICON_SETS[ci];
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ed.catRow}>
        {ICON_SETS.map((c, i) => (
          <Pressable key={c.title} onPress={() => setCi(i)} style={[ed.cat, ci === i && ed.catActive]}>
            <Text style={[ed.catText, { marginLeft: 0 }, ci === i && { color: C.onAccent }]}>{c.title}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={ed.grid}>
        {set.icons.map((n) => (
          <Pressable
            key={n}
            onPress={() => onPick(n)}
            style={{
              width: 62,
              height: 62,
              margin: 4,
              borderRadius: 16,
              backgroundColor: C.key,
              borderWidth: 1.5,
              borderColor: icon === n ? ACCENT : 'transparent',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Ionicons name={n} size={26} color={icon === n ? ACCENT : '#fff'} />
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const VolumeSlider = React.memo(function VolumeSlider({ horizontal = false }) {
  const { C, ACCENT, s } = useTheme();
  const [height, setHeight] = useState(180);
  const [vol, setVol] = useState(50);
  const p = useRef(new Animated.Value(0.5)).current;
  const heightRef = useRef(180);
  heightRef.current = height;
  const horizRef = useRef(false);
  horizRef.current = !!horizontal;
  const lastSent = useRef(0);
  const lastV = useRef(-1);
  const dragging = useRef(false);
  const holdUntil = useRef(0);

  const send = (v) => {
    fetch(api(`/control?action=vol_set&val=${v}`)).catch(() => { });
    lastSent.current = Date.now();
    holdUntil.current = Date.now() + 1500;
  };
  const sendVol = (v) => {
    lastV.current = v;
    if (Date.now() - lastSent.current > 80) send(v);
  };

  useEffect(() => {
    let alive = true;
    let t;
    const poll = async () => {
      try {
        if (!dragging.current && Date.now() > holdUntil.current) {
          const r = await fetch(api('/volume'));
          const d = await r.json();
          if (alive && typeof d.volume === 'number' && !dragging.current && Date.now() > holdUntil.current) {
            lastV.current = d.volume;
            setVol(d.volume);
            p.setValue(d.volume / 100);
          }
        }
      } catch (e) { }
      if (alive) t = setTimeout(poll, 400);
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, []);

  const finish = () => {
    dragging.current = false;
    holdUntil.current = Date.now() + 1000;
    if (lastV.current >= 0) send(lastV.current);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        dragging.current = true;
        const hz = horizRef.current;
        const startY = hz ? evt.nativeEvent.locationX : evt.nativeEvent.locationY;
        const h = heightRef.current || 180;
        const t = Math.max(0, Math.min(1, hz ? startY / h : 1 - startY / h));
        p.setValue(t);
        const v = Math.round(t * 100);
        setVol(v);
        sendVol(v);
        pan.startY = startY;
      },
      onPanResponderMove: (evt, g) => {
        dragging.current = true;
        const h = heightRef.current || 180;
        const hz = horizRef.current;
        const currentY = pan.startY + (hz ? g.dx : g.dy);
        const t = Math.max(0, Math.min(1, hz ? currentY / h : 1 - currentY / h));
        p.setValue(t);
        const v = Math.round(t * 100);
        if (v !== lastV.current) {
          setVol(v);
          sendVol(v);
        }
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    })
  ).current;

  const THUMB_SIZE = 20;
  const fillHeight = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [0, height] }), [p, height]);
  const thumbY = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [height - THUMB_SIZE, 0] }),
    [p, height]
  );

  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, height - THUMB_SIZE)] }),
    [p, height]
  );

  if (horizontal) {
    return (
      <View style={s.volRow}>
        <Ionicons name="volume-low" size={20} color={C.sub} style={{ marginRight: 10 }} />
        <View
          style={s.volTrackTouchHor}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0) setHeight(w);
          }}
          {...pan.panHandlers}
        >
          <View style={s.volTrackBgHor} pointerEvents="none">
            <Animated.View style={[s.volTrackFillHor, { width: fillHeight }]} />
          </View>
          <Animated.View style={[s.volThumbHor, { transform: [{ translateX: thumbX }] }]} pointerEvents="none" />
        </View>
        <Ionicons name="volume-high" size={20} color={C.sub} style={{ marginLeft: 10 }} />
      </View>
    );
  }

  return (
    <View style={s.volCol}>
      <Ionicons name="volume-high" size={20} color={C.sub} style={{ marginBottom: 8 }} />
      <View
        style={s.volTrackTouchVert}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0) setHeight(h);
        }}
        {...pan.panHandlers}
      >
        <View style={s.volTrackBgVert} pointerEvents="none">
          <Animated.View style={[s.volTrackFillVert, { height: fillHeight }]} />
        </View>
        <Animated.View style={[s.volThumbVert, { transform: [{ translateY: thumbY }] }]} pointerEvents="none" />
      </View>
      <Ionicons name="volume-low" size={20} color={C.sub} style={{ marginTop: 8 }} />
    </View>
  );
});

function TabEditor({ initial, onSave, onDelete, onClose }) {
  const { C, ACCENT, RED, s, ed } = useTheme();
  const [title, setTitle] = useState(initial.title);
  const [ids, setIds] = useState(initial.items.filter((id) => ALL_ITEMS[id]));
  const [cat, setCat] = useState(initial.items.length ? 'sel' : CATS[0].key);
  const [icon, setIcon] = useState(initial.icon || 'star-outline');
  const [picking, setPicking] = useState(false);
  const isNew = !initial.id;

  const toggle = (id) => setIds((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const move = (id, d) =>
    setIds((a) => {
      const i = a.indexOf(id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= a.length) return a;
      const b = [...a];
      [b[i], b[j]] = [b[j], b[i]];
      return b;
    });

  const list =
    cat === 'sel'
      ? ids.map((id) => ALL_ITEMS[id]).filter(Boolean)
      : (CATS.find((c) => c.key === cat) || CATS[0]).items;

  const confirmDelete = () =>
    Alert.alert('Sekmeyi sil', `"${title || 'Sekme'}" silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: onDelete },
    ]);

  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <SafeAreaView style={ed.screen} edges={['top', 'bottom', 'left', 'right']}>
        <View style={ed.head}>
          <View style={ed.inputWrap}>
            <Pressable onPress={() => setPicking((p) => !p)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name={icon} size={22} color={ACCENT} />
              <Ionicons name={picking ? 'chevron-up' : 'chevron-down'} size={12} color={C.sub} style={{ marginLeft: 3 }} />
            </Pressable>
            <TextInput
              style={ed.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Sekme adı"
              placeholderTextColor={C.dim}
              maxLength={20}
            />
          </View>
          {!isNew && (
            <Pressable style={[ed.hBtn, ed.hBtnDanger]} onPress={confirmDelete}>
              <Ionicons name="trash-outline" size={16} color={RED} />
            </Pressable>
          )}
          <Pressable style={ed.hBtn} onPress={onClose}>
            <Text style={ed.hText}>İptal</Text>
          </Pressable>
          <Pressable style={[ed.hBtn, ed.hBtnPrimary]} onPress={() => onSave(title.trim() || 'Yeni Sekme', ids, icon)}>
            <Text style={[ed.hText, { color: C.onAccent }]}>Kaydet</Text>
          </Pressable>
        </View>

        {picking ? (
          <IconPicker
            icon={icon}
            onPick={(n) => {
              setIcon(n);
              setPicking(false);
            }}
          />
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ed.catRow}>
              <Pressable onPress={() => setCat('sel')} style={[ed.cat, cat === 'sel' && ed.catActive]}>
                <Ionicons name="checkmark-circle-outline" size={15} color={cat === 'sel' ? C.onAccent : C.sub} />
                <Text style={[ed.catText, cat === 'sel' && { color: C.onAccent }]}>Seçilenler ({ids.length})</Text>
              </Pressable>
              {CATS.map((c) => (
                <Pressable key={c.key} onPress={() => setCat(c.key)} style={[ed.cat, cat === c.key && ed.catActive]}>
                  <Ionicons name={c.icon} size={15} color={cat === c.key ? C.onAccent : C.sub} />
                  <Text style={[ed.catText, cat === c.key && { color: C.onAccent }]}>{c.title}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <ScrollView contentContainerStyle={ed.grid}>
              {list.length === 0 && <Text style={s.emptyText}>Henüz eleman seçmedin. Bir kategoriye geçip dokunarak ekle.</Text>}
              {list.map((it) => {
                const idx = ids.indexOf(it.id);
                const on = idx >= 0;
                return (
                  <Pressable key={it.id} onPress={() => toggle(it.id)} style={[ed.tile, on && ed.tileOn]}>
                    <Icon item={it} size={22} color={tintOf(it, RED, '#fff')} />
                    <Text style={ed.tileLabel} numberOfLines={1}>
                      {it.label}
                    </Text>
                    {on && (
                      <View style={ed.badge}>
                        <Text style={ed.badgeText}>{idx + 1}</Text>
                      </View>
                    )}
                    {cat === 'sel' && (
                      <View style={ed.arrows}>
                        <Pressable style={ed.arrow} onPress={() => move(it.id, -1)} hitSlop={4}>
                          <Ionicons name="chevron-back" size={16} color="#fff" />
                        </Pressable>
                        <Pressable style={ed.arrow} onPress={() => move(it.id, 1)} hitSlop={4}>
                          <Ionicons name="chevron-forward" size={16} color="#fff" />
                        </Pressable>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const MediaProgress = React.memo(function MediaProgress({ position, duration, isPlaying, trackKey, fetchedAt, onSeek }) {
  const { s } = useTheme();
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(0);
  const p = useRef(new Animated.Value(0)).current;
  const thumb = useRef(new Animated.Value(0)).current;
  const clock = useRef({ pos: 0, at: Date.now(), playing: false, dur: 0, key: '' });
  const drag = useRef({ active: false, startX: 0, t: 0, hold: 0 });
  const widthRef = useRef(0);
  widthRef.current = width;
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;

  const nowPos = () => {
    const c = clock.current;
    return Math.max(0, Math.min(c.dur, c.pos + (c.playing ? (Date.now() - c.at) / 1000 : 0)));
  };

  const run = useCallback(() => {
    const c = clock.current;
    p.stopAnimation();
    const cur = c.dur > 0 ? nowPos() / c.dur : 0;
    p.setValue(cur);
    if (c.playing && c.dur > 0 && cur < 1) {
      Animated.timing(p, {
        toValue: 1,
        duration: Math.max(50, (c.dur - nowPos()) * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    }
  }, [p]);

  useEffect(() => {
    const c = clock.current;
    if (drag.current.active) return;
    const incoming = position || 0;
    const trackChanged = c.key !== trackKey;
    const expected = nowPos();
    const diff = incoming - expected;

    if (!trackChanged && Date.now() < drag.current.hold) {
      if (c.playing !== isPlaying) {
        c.pos = expected;
        c.at = Date.now();
        c.playing = isPlaying;
        run();
      }
      return;
    }

    const changed = trackChanged || c.dur !== duration || c.playing !== isPlaying;
    if (changed || Math.abs(diff) > 1.2) {
      const pausing = c.playing && !isPlaying && !trackChanged && Math.abs(diff) <= 1.5;
      c.pos = pausing ? expected : incoming;
      c.at = pausing ? Date.now() : fetchedAt || Date.now();
      c.dur = duration || 0;
      c.playing = isPlaying;
      c.key = trackKey;
      run();
      setShown(Math.floor(nowPos()));
    } else if (Math.abs(diff) > 0.3) {
      c.pos = expected + diff * 0.5;
      c.at = Date.now();
      run();
    }
  }, [fetchedAt, position, duration, isPlaying, trackKey, run]);

  useEffect(() => {
    const id = setInterval(() => {
      if (drag.current.active) return;
      const sec = Math.floor(nowPos());
      setShown((v) => (v === sec ? v : sec));
    }, 250);
    return () => {
      clearInterval(id);
      p.stopAnimation();
    };
  }, [p]);

  const posFromX = (x) => {
    const d = clock.current.dur;
    const w = widthRef.current;
    if (!d || !w) return null;
    return Math.max(0, Math.min(d, (x / w) * d));
  };

  const showThumb = (v) =>
    Animated.timing(thumb, { toValue: v, duration: 120, useNativeDriver: true }).start();

  const finish = (seek) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    showThumb(0);
    const c = clock.current;
    c.pos = d.t;
    c.at = Date.now();
    d.hold = Date.now() + 2500;
    run();
    if (seek) onSeekRef.current(d.t);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const d = drag.current;
        d.startX = evt.nativeEvent.locationX;
        const t = posFromX(d.startX);
        if (t == null) return;
        d.active = true;
        d.t = t;
        p.stopAnimation();
        p.setValue(t / clock.current.dur);
        setShown(Math.floor(t));
        showThumb(1);
      },
      onPanResponderMove: (evt, g) => {
        const d = drag.current;
        if (!d.active) return;
        const t = posFromX(d.startX + g.dx);
        if (t == null) return;
        d.t = t;
        p.setValue(t / clock.current.dur);
        setShown(Math.floor(t));
      },
      onPanResponderRelease: () => finish(true),
      onPanResponderTerminate: () => finish(true),
    })
  ).current;

  const fillX = useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }), [p, width]);
  const thumbX = useMemo(
    () => p.interpolate({ inputRange: [0, 1], outputRange: [-THUMB / 2, width - THUMB / 2] }),
    [p, width]
  );
  const thumbScale = thumb.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  return (
    <View style={s.progressRow}>
      <Text style={s.timeSmall}>{fmt(shown)}</Text>
      <View style={s.progressTouch} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        <View style={s.progressBg} pointerEvents="none">
          <Animated.View style={[s.progressFill, { width: '100%', transform: [{ translateX: fillX }] }]} />
        </View>
        <Animated.View
          pointerEvents="none"
          style={[s.thumb, { opacity: thumb, transform: [{ translateX: thumbX }, { scale: thumbScale }] }]}
        />
      </View>
      <Text style={s.timeSmall}>{fmt(duration || 0)}</Text>
    </View>
  );
});

const MarqueeText = React.memo(function MarqueeText({ text, style, speed = 42, gap = 36, pauseMs = 100, align = 'left' }) {
  const [boxW, setBoxW] = useState(0);
  const [textW, setTextW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const value = text || ' ';
  const shouldScroll = boxW > 0 && textW > boxW + 2;

  useEffect(() => {
    x.stopAnimation();
    x.setValue(0);
    if (!shouldScroll) return;
    let alive = true;
    let pauseTimer;
    const dist = textW + gap;
    const dur = Math.max(1000, (dist / speed) * 1000);

    const runCycle = () => {
      if (!alive) return;
      x.setValue(0);
      Animated.timing(x, {
        toValue: -dist,
        duration: dur,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!alive || !finished) return;
        x.setValue(0);
        pauseTimer = setTimeout(runCycle, pauseMs);
      });
    };

    runCycle();
    return () => {
      alive = false;
      clearTimeout(pauseTimer);
      x.stopAnimation();
    };
  }, [value, boxW, textW, shouldScroll, speed, gap, pauseMs, x]);

  return (
    <View
      style={{ width: '100%', overflow: 'hidden' }}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - boxW) > 1) setBoxW(w);
      }}
    >
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, width: 9999, opacity: 0, flexDirection: 'row' }}
      >
        <Text
          style={[style, { flexShrink: 0 }]}
          numberOfLines={1}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - textW) > 1) setTextW(w);
          }}
        >
          {value}
        </Text>
      </View>

      {shouldScroll ? (
        <Animated.View style={{ flexDirection: 'row', alignItems: 'center', width: textW * 2 + gap + 20, transform: [{ translateX: x }] }}>
          <Text style={[style, { flexShrink: 0 }]} numberOfLines={1}>
            {value}
          </Text>
          <Text style={[style, { flexShrink: 0, marginLeft: gap }]} numberOfLines={1}>
            {value}
          </Text>
        </Animated.View>
      ) : (
        <View style={{ alignItems: align === 'center' ? 'center' : 'flex-start' }}>
          <Text style={style} numberOfLines={1}>
            {value}
          </Text>
        </View>
      )}
    </View>
  );
});

const LyricsBox = React.memo(function LyricsBox({ lyrics, pos, isPlaying = false, trackKey, fullscreen = false, bottomPadding = 110, isLandscape = false, onClose }) {
  const { C, ACCENT, s } = useTheme();
  const [, setLocalTick] = useState(0);
  const [showLyricsSync, setShowLyricsSync] = useState(false);
  const clockKey = trackKey || (lyrics && lyrics.key);
  const positionClock = useRef({ pos, inputPos: pos, at: Date.now(), key: clockKey, isPlaying });
  const lyricsScrollRef = useRef(null);
  const lyricsLineOffsets = useRef([]);
  const lyricsViewportHeight = useRef(0);
  const pendingLyricsScroll = useRef(null);
  const userLyricsScroll = useRef(false);
  const lyricsTouchStart = useRef(null);
  const lyricsTouchMoved = useRef(false);
  const clockNow = Date.now();
  const clock = positionClock.current;
  if (clock.key !== clockKey || clock.isPlaying !== isPlaying) {
    positionClock.current = { pos, inputPos: pos, at: clockNow, key: clockKey, isPlaying };
  } else if (clock.inputPos !== pos) {
    const expectedPos = clock.pos + (clock.isPlaying ? (clockNow - clock.at) / 1000 : 0);
    const difference = pos - expectedPos;
    const correctedPos = !isPlaying || Math.abs(difference) > 2.5 ? pos : expectedPos + difference * 0.2;
    positionClock.current = { pos: correctedPos, inputPos: pos, at: clockNow, key: clockKey, isPlaying };
  }
  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => setLocalTick((tick) => tick + 1), 100);
    return () => clearInterval(timer);
  }, [isPlaying]);
  const displayPos = isPlaying
    ? positionClock.current.pos + Math.max(0, clockNow - positionClock.current.at) / 1000
    : positionClock.current.pos;
  const lines = lyrics && lyrics.status === 'ok' && Array.isArray(lyrics.lines) ? lyrics.lines : [];
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t <= displayPos + 0.25) idx = i;
    else break;
  }
  const show = (i) => (i >= 0 && i < lines.length ? lines[i].text || '♪' : ' ');
  const lineAnim = useRef(new Animated.Value(1)).current;
  const wordAnim = useRef(new Animated.Value(1)).current;
  const lineStart = idx >= 0 ? lines[idx].t : lines.length ? lines[0].t : 0;
  const lineEnd = idx >= 0 && lines[idx + 1] ? lines[idx + 1].t : lineStart + 4;
  const lineDuration = Math.max(0.5, lineEnd - lineStart);
  const lineProgress = idx >= 0 ? Math.max(0, Math.min(0.999, (displayPos - lineStart) / lineDuration)) : 0;
  const currentText = idx >= 0 ? show(idx) : fullscreen && lines.length ? show(0) : '♪';
  const currentWords = currentText.match(/\s+|[^\s]+/g) || ['♪'];
  const wordCount = currentWords.filter((word) => !/^\s+$/.test(word)).length;
  const activeWordIndex = wordCount ? Math.min(wordCount - 1, Math.floor(lineProgress * wordCount)) : -1;
  useEffect(() => {
    lineAnim.setValue(0);
    const animation = Animated.timing(lineAnim, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [idx, lyrics && lyrics.key, lineAnim]);
  const wordTransitionDuration = Math.max(75, Math.min(170, (lineDuration / Math.max(1, wordCount)) * 650));
  useEffect(() => {
    wordAnim.setValue(0);
    const animation = Animated.timing(wordAnim, {
      toValue: 1,
      duration: wordTransitionDuration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [idx, activeWordIndex, lineDuration, lyrics && lyrics.key, wordAnim, wordTransitionDuration]);
  const wordOpacity = useMemo(() => wordAnim.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }), [wordAnim]);
  const renderCurrentWords = () => {
    let wordIndex = 0;
    return currentWords.map((word, i) => {
      if (/^\s+$/.test(word)) return word;
      const currentIndex = wordIndex;
      wordIndex += 1;
      const active = currentIndex === activeWordIndex;
      const passed = currentIndex < activeWordIndex;
      return (
        <Animated.Text
          key={`word-${i}`}
          style={{
            color: active ? ACCENT : passed ? C.text : C.sub,
            opacity: active ? wordOpacity : passed ? 0.84 : 0.58,
            fontWeight: active ? '900' : undefined,
          }}
        >
          {word}
        </Animated.Text>
      );
    });
  };
  const lineOpacity = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }), [lineAnim]);
  const lineTranslateY = useMemo(() => lineAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }), [lineAnim]);
  const lineTransitionStyle = useMemo(
    () => ({ opacity: lineOpacity, transform: [{ translateY: lineTranslateY }] }),
    [lineOpacity, lineTranslateY]
  );
  const scrollToLyricsLine = useCallback((lineIndex, animated = true) => {
    const targetIndex = Math.max(0, Math.min(lines.length - 1, lineIndex));
    const lineY = lyricsLineOffsets.current[targetIndex];
    if (!Number.isFinite(lineY)) {
      pendingLyricsScroll.current = targetIndex;
      return;
    }
    pendingLyricsScroll.current = null;
    const targetY = Math.max(0, lineY - Math.max(0, (lyricsViewportHeight.current - 60) / 2));
    lyricsScrollRef.current?.scrollTo({ y: targetY, animated });
  }, [lines.length]);
  const syncLyricsToPlayback = useCallback(() => {
    userLyricsScroll.current = false;
    setShowLyricsSync(false);
    requestAnimationFrame(() => scrollToLyricsLine(Math.max(0, idx)));
  }, [idx, scrollToLyricsLine]);
  useEffect(() => {
    if (!fullscreen || userLyricsScroll.current || idx < 0) return;
    requestAnimationFrame(() => scrollToLyricsLine(idx));
  }, [fullscreen, idx, scrollToLyricsLine]);
  if (!lines.length) return null;
  if (fullscreen) {
    return (
      <View
        style={{
          flex: 1,
          width: '100%',
          paddingLeft: isLandscape ? 100 : 16,
          paddingTop: 10,
          paddingRight: isLandscape ? 50 : 16,
          paddingBottom: 100,
        }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tam ekran şarkı sözlerini kapat"
          style={StyleSheet.absoluteFill}
        />
        <ScrollView
          ref={lyricsScrollRef}
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}
          showsVerticalScrollIndicator
          scrollEventThrottle={16}
          onLayout={(event) => {
            lyricsViewportHeight.current = event.nativeEvent.layout.height;
            if (pendingLyricsScroll.current !== null) {
              const targetIndex = pendingLyricsScroll.current;
              requestAnimationFrame(() => scrollToLyricsLine(targetIndex, false));
            }
          }}
          onScrollBeginDrag={() => {
            userLyricsScroll.current = true;
            setShowLyricsSync(true);
            lyricsTouchMoved.current = true;
          }}
          onTouchStart={(event) => {
            const { pageX, pageY } = event.nativeEvent;
            lyricsTouchStart.current = { pageX, pageY };
            lyricsTouchMoved.current = false;
          }}
          onTouchMove={(event) => {
            if (!lyricsTouchStart.current) return;
            const { pageX, pageY } = event.nativeEvent;
            if (Math.abs(pageX - lyricsTouchStart.current.pageX) > 10 || Math.abs(pageY - lyricsTouchStart.current.pageY) > 10) {
              lyricsTouchMoved.current = true;
              userLyricsScroll.current = true;
              setShowLyricsSync(true);
            }
          }}
          onTouchEnd={() => {
            if (!lyricsTouchMoved.current && onClose) onClose();
            lyricsTouchStart.current = null;
          }}
        >
          {lines.map((line, lineIdx) => {
            const active = lineIdx === idx;
            const distance = Math.abs(lineIdx - idx);
            return (
              <Animated.Text
                key={`${line.t}-${lineIdx}`}
                onLayout={(event) => {
                  lyricsLineOffsets.current[lineIdx] = event.nativeEvent.layout.y;
                  if (lineIdx === pendingLyricsScroll.current || (active && !userLyricsScroll.current)) {
                    requestAnimationFrame(() => scrollToLyricsLine(lineIdx, false));
                  }
                }}
                style={[
                  active ? s.lyricCur : s.lyricSide,
                  active ? [
                    {
                      fontSize: isLandscape ? 30 : 25,
                      lineHeight: isLandscape ? 50 : 50,
                      opacity: 1,
                      fontWeight: '900',
                      marginVertical: 10,
                      textAlign: 'left',
                      width: '100%',
                    },
                    lineTransitionStyle,
                  ] : {
                    fontSize: isLandscape ? 25 : 22,
                    lineHeight: isLandscape ? 25 : 50,
                    opacity: distance === 1 ? 0.72 : 0.45,
                    fontWeight: '500',
                    marginVertical: 10,
                    textAlign: 'left',
                    width: '100%',
                  },
                ]}
              >
                {active ? renderCurrentWords() : line.text || '♪'}
              </Animated.Text>
            );
          })}
        </ScrollView>
        {showLyricsSync && (
          <Pressable
            onPress={syncLyricsToPlayback}
            accessibilityRole="button"
            accessibilityLabel="Çalan şarkı sözüne eşitle"
            style={{
              position: 'absolute',
              top: 10,
              right: 12,
              zIndex: 2,
              elevation: 2,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: C.line,
              backgroundColor: C.card,
            }}
          >
            <Ionicons name="sync-outline" size={18} color={ACCENT} />
            <Text style={{ color: C.text, fontSize: 13, fontWeight: '700', marginLeft: 6 }}>Eşitle</Text>
          </Pressable>
        )}
      </View>
    );
  }
  return (
    <View style={s.lyricsBox}>
      <Text style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx - 1)}</Text>
      <Animated.Text style={[s.lyricCur, lineTransitionStyle]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6}>
        {renderCurrentWords()}
      </Animated.Text>
      <Text style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx + 1)}</Text>
    </View>
  );
});

function AppInner({ settings, updateSettings, resetSettings, settingsLoaded }) {
  const { C, ACCENT, RED, s, shape, railActive } = useTheme();
  const [pageKey, setPageKey] = useState('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [serverUrl, setServerUrlState] = useState(() => getServerUrl());

  useEffect(() => {
    return subscribeServerUrl((nextUrl) => {
      setServerUrlState(nextUrl);
    });
  }, []);
  const { width: winW, height: winH } = useWindowDimensions();
  const portrait = winH > winW;
  const narrow = winW < 500;
  const navigated = useRef(false);
  const lastTouch = useRef(Date.now());
  const [hist, setHist] = useState({});
  const [perfState, setPerfState] = useState({ data: null, missing: false });
  const hapticsRef = useRef(true);
  hapticsRef.current = settings.ui.haptics;
  useEffect(() => {
    setSoundEnabled(settings.ui.sounds !== false);
  }, [settings.ui.sounds]);
  const [now, setNow] = useState(Date.now());
  const [connected, setConnected] = useState(false);
  const [stats, setStats] = useState(null);
  const [toast, setToast] = useState(null);
  const [contentW, setContentW] = useState(0);
  const [contentH, setContentH] = useState(0);
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState([]);
  const toastTimer = useRef(null);
  const playHoldUntil = useRef(0);
  const spotifyPlaybackContext = useRef(null);
  const [media, setMedia] = useState({
    title: 'Medya Bekleniyor...',
    artist: 'PC Bağlantısı',
    artwork: null,
    position: 0,
    duration: 0,
    isPlaying: false,
    fetchedAt: Date.now(),
  });
  const [timer, setTimer] = useState({ mode: 'stopwatch', target: 0, base: 0, startedAt: null });

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const [customTabs, setCustomTabs] = useState([]);
  const [tabsLoaded, setTabsLoaded] = useState(false);
  const [editor, setEditor] = useState(null);
  const [railDrag, setRailDrag] = useState(false);
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);

  useEffect(() => {
    return () => {
      clearTimeout(toastTimer.current);
      clearTimeout(undoTimer.current);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    let t;
    const load = async () => {
      try {
        const r = await fetch(api('/tabs'));
        const d = await r.json();
        if (!alive) return;
        if (Array.isArray(d.tabs)) {
          setCustomTabs(d.tabs);
          setTabsLoaded(true);
          return;
        }
      } catch (e) { }
      if (alive) t = setTimeout(load, 2000);
    };
    load();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [serverUrl]);

  const saveTabs = useCallback(
    (tabs) => {
      setCustomTabs(tabs);
      fetch(api('/tabs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tabs }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.status !== 'success') showToast('Sekmeler kaydedilemedi');
        })
        .catch(() => showToast('Sekmeler kaydedilemedi: bağlantı yok'));
    },
    [showToast]
  );

  const openNewTab = () => {
    if (!tabsLoaded) return showToast('Sunucuya bağlanınca sekme oluşturabilirsin');
    setEditor({ id: null, title: '', items: [] });
  };
  const openEditTab = (tab) => setEditor({ id: tab.id, title: tab.title, items: tab.items, icon: tab.icon });

  const onSaveTab = (title, items, icon) => {
    if (editor.id) {
      saveTabs(customTabs.map((t) => (t.id === editor.id ? { ...t, title, items, icon } : t)));
    } else {
      const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      saveTabs([...customTabs, { id, title, items, icon }]);
      goPage(id);
    }
    setEditor(null);
  };
  const onDeleteTab = () => {
    saveTabs(customTabs.filter((t) => t.id !== editor.id));
    setPageKey('home');
    setEditor(null);
  };

  const orientPref = (settings.ui && settings.ui.orientation) || 'auto';
  useEffect(() => {
    if (orientPref === 'landscape') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => { });
    else if (orientPref === 'portrait') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => { });
    else ScreenOrientation.unlockAsync().catch(() => { });
  }, [orientPref]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 500);

    let alive = true;
    let tMedia;

    const getJson = async (path, ms) => {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(api(path), { signal: ctrl.signal });
        return await r.json();
      } finally {
        clearTimeout(to);
      }
    };

    const pollMedia = async () => {
      try {
        const d = await getJson('/media-info', 1500);
        if (alive) {
          setMedia((prev) => ({
            ...d,
            isPlaying: Date.now() < playHoldUntil.current ? prev.isPlaying : d.isPlaying,
            fetchedAt: Date.now(),
          }));
          setConnected(true);
        }
      } catch (e) {
        if (alive) setConnected(false);
      }
      if (alive) tMedia = setTimeout(pollMedia, 1000);
    };
    pollMedia();

    return () => {
      alive = false;
      clearTimeout(tMedia);
      clearTimeout(toastTimer.current);
      clearInterval(tick);
    };
  }, [serverUrl]);

  const needPerfRef = useRef(false);
  const needPerf = pageKey === 'home' && PERF_WIDGETS.some((id) => !settings.widgets.hidden.includes(id));
  needPerfRef.current = needPerf;

  useEffect(() => {
    let alive = true;
    let t;
    let lastStats = null;
    const get = async (path) => {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 2500);
      try {
        const r = await fetch(api(path), { signal: ctrl.signal });
        if (!r.ok) return { httpStatus: r.status };
        return { data: await r.json() };
      } catch (e) {
        return {};
      } finally {
        clearTimeout(to);
      }
    };
    const poll = async () => {
      const wantPerf = needPerfRef.current;
      const [st, pf] = await Promise.all([get('/stats'), wantPerf ? get('/perf') : null]);
      if (!alive) return;
      if (st.data) {
        lastStats = st.data;
        setStats(st.data);
      }
      if (pf) setPerfState((p) => ({ data: pf.data || (pf.httpStatus ? null : p.data), missing: pf.httpStatus === 404 }));
      if (st.data || (pf && pf.data)) {
        setHist((h) => pushHistory(h, pf && pf.data, lastStats));
      }
      t = setTimeout(poll, settings.statsMs);
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [settings.statsMs, needPerf]);

  useEffect(() => {
    if (settingsLoaded && !navigated.current && settings.startPage && settings.startPage !== 'home') {
      setPageKey(settings.startPage);
    }
  }, [settingsLoaded]);

  const goPage = useCallback((key) => {
    navigated.current = true;
    setPageKey(key);
  }, []);

  const onAction = useCallback(
    (item) => {
      const go = async () => {
        if (Platform.OS === 'android' && hapticsRef.current) Vibration.vibrate(8);
        setRecents((r) => [item.id, ...r.filter((x) => x !== item.id)].slice(0, 12));
        if ((item.id === 'next' || item.id === 'prev') && spotifyPlaybackContext.current) {
          try {
            const r = await fetch(api('/spotify/skip'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ direction: item.id === 'next' ? 'next' : 'previous' }),
            });
            const d = await r.json();
            if (d.status !== 'success') showToast((d && d.message) || 'Şarkı değiştirilemedi');
          } catch (e) {
            showToast('Bağlantı yok');
          }
          return;
        }
        const res = await sendCommand(item.id);
        if (res.status === 'unknown') showToast('Bu komut sunucuda yok — server.js/actions.js güncel mi?');
        else if (res.message) showToast(res.message);
      };
      if (item.confirm) {
        Alert.alert(item.label, 'Bu işlemi onaylıyor musun?', [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Evet', style: 'destructive', onPress: go },
        ]);
      } else {
        go();
      }
    },
    [showToast]
  );

  const togglePlay = () => {
    sendCommand('play_pause');
    playHoldUntil.current = Date.now() + 1500;
    setMedia((m) => ({ ...m, isPlaying: !m.isPlaying, fetchedAt: Date.now() }));
  };

  const seekTo = useCallback((t) => {
    fetch(api(`/seek?pos=${t.toFixed(1)}`)).catch(() => { });
  }, []);

  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [listData, setListData] = useState({ contextName: '', contextUri: null, currentUri: null, tracks: [], error: '' });

  const fetchSpotifyList = useCallback(async () => {
    setListLoading(true);
    try {
      const r = await fetch(api('/spotify/playlist'));
      const d = await r.json();
      if (d && d.status === 'ok') {
        const contextUri = d.contextUri || null;
        setListData({
          contextName: d.contextName || 'Liste',
          contextUri,
          currentUri: d.currentUri || null,
          tracks: !spotifyPlaylistId(contextUri) && Array.isArray(d.tracks)
            ? d.tracks.map((track, index) => ({
                ...track,
                contextUri,
                contextPosition: Number.isInteger(track.contextPosition) ? track.contextPosition : index,
              }))
            : [],
          error: '',
        });
        return d;
      } else {
        setListData((prev) => ({ ...prev, error: (d && d.message) || 'Liste alınamadı' }));
        return null;
      }
    } catch (e) {
      setListData((prev) => ({ ...prev, error: 'Bağlantı yok' }));
      return null;
    } finally {
      setListLoading(false);
    }
  }, []);

  const fetchSpotifyPlaylistTracks = useCallback(async (playlist) => {
    if (!playlist || !playlist.id) return;
    setListLoading(true);
    try {
      const r = await fetch(api(`/spotify/playlist/${encodeURIComponent(playlist.id)}/tracks`));
      const d = await r.json();
      if (d && d.forbidden) {
        setListData((prev) => ({
          ...prev,
          contextName: d.contextName || playlist.name || prev.contextName,
          contextUri: d.contextUri || playlist.uri || prev.contextUri,
          currentUri: d.currentUri || null,
          tracks: [],
          error: 'Spotify bu listenin öğelerini API üzerinden göstermiyor. Yalnızca sahibi olduğunuz veya ortak olduğunuz listeler okunabilir.',
        }));
      } else if (d && d.status === 'ok') {
        setListData((prev) => {
          const contextUri = d.contextUri || playlist.uri || prev.contextUri;
          const tracks = Array.isArray(d.tracks)
            ? d.tracks.map((track, index) => ({
                ...track,
                contextUri,
                contextPosition: Number.isInteger(track.contextPosition) ? track.contextPosition : index,
              }))
            : prev.tracks;
          return {
            ...prev,
            contextName: d.contextName || playlist.name || prev.contextName,
            contextUri,
            currentUri: d.currentUri || null,
            tracks,
            error: '',
          };
        });
      } else {
        setListData((prev) => ({ ...prev, error: (d && d.message) || 'Liste alınamadı' }));
      }
    } catch (e) {
      setListData((prev) => ({ ...prev, error: 'Bağlantı yok' }));
    } finally {
      setListLoading(false);
    }
  }, []);

  const refreshSpotifyList = useCallback(async () => {
    const activeList = await fetchSpotifyList();
    if (!activeList) return;
    const id = spotifyPlaylistId(activeList && activeList.contextUri);
    if (!id) {
      setSelectedPlaylist(null);
      return;
    }
    const playlist = {
      id,
      uri: activeList.contextUri,
      name: activeList.contextName || 'Liste',
    };
    setSelectedPlaylist(playlist);
    await fetchSpotifyPlaylistTracks(playlist);
  }, [fetchSpotifyList, fetchSpotifyPlaylistTracks]);

  const openSpotifyList = useCallback(() => {
    setListOpen(true);
    refreshSpotifyList();
  }, [refreshSpotifyList]);

  const playSpotifyTrack = useCallback(
    async (track, trackIndex = 0) => {
      if (!track || !track.uri) return;
      try {
        const listUris = Array.isArray(listData && listData.tracks)
          ? listData.tracks.map((x) => x && x.uri).filter(Boolean)
          : [];
        const contextUri =
          track.contextUri || (selectedPlaylist && selectedPlaylist.uri) || (listData && listData.contextUri) || null;
        const offsetIndex = Number.isInteger(track.contextPosition) ? track.contextPosition : trackIndex;
        const r = await fetch(api('/spotify/play'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uri: track.uri,
            contextUri,
            uris: listUris,
            offsetIndex,
          }),
        });
        const d = await r.json();
        if (d && d.status === 'success') {
          spotifyPlaybackContext.current = contextUri || (listUris.length > 1 ? 'queue' : null);
          const playlistId = spotifyPlaylistId(contextUri);
          if (playlistId) {
            setSelectedPlaylist((current) =>
              current && current.uri === contextUri
                ? current
                : {
                    id: playlistId,
                    uri: contextUri,
                    name: listData.contextName || 'Liste',
                  }
            );
          }
          playHoldUntil.current = Date.now() + 1500;
          setListData((prev) => {
            const tracks = prev.tracks.length > 0 ? prev.tracks : listData.tracks;
            return {
              ...prev,
              currentUri: track.uri,
              contextUri: prev.contextUri || contextUri,
              tracks,
            };
          });
          setMedia((m) => ({
            ...m,
            title: track.title || m.title,
            artist: track.artist || m.artist,
            artwork: track.artwork || m.artwork,
            source: 'Spotify',
            position: 0,
            duration: track.duration || m.duration,
            isPlaying: true,
            fetchedAt: Date.now(),
          }));
        } else {
          showToast((d && d.message) || 'Şarkı başlatılamadı');
        }
      } catch (e) {
        showToast('Bağlantı yok');
      }
    },
    [listData, selectedPlaylist, showToast]
  );

  const hasTrack = media.title !== 'Medya Bekleniyor...' && media.title !== 'Medya Çalmıyor';
  const isSpotifyPlaying = hasTrack && media.isPlaying && String(media.source || '').toLowerCase() === 'spotify';

  const [lyrics, setLyrics] = useState(null);
  const [npH, setNpH] = useState(0);
  const [ytFullscreen, setYtFullscreen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  spotifyPlaybackContext.current =
    (selectedPlaylist && selectedPlaylist.uri) ||
    (listData && listData.contextUri) ||
    (listData && listData.tracks.length ? 'queue' : null);
  useEffect(() => {
    if (pageKey !== 'media' || (media.youtube && media.youtube.videoId)) {
      setListOpen(false);
    }
  }, [pageKey, media.youtube && media.youtube.videoId]);
  useEffect(() => {
    if (pageKey !== 'media' || !(media.youtube && media.youtube.videoId)) {
      setYtFullscreen(false);
    }
  }, [pageKey, media.youtube && media.youtube.videoId]);
  const lyrAnim = useRef(new Animated.Value(0)).current;
  const lyricKey = hasTrack ? `${media.title}|${media.artist}|${Math.round((media.duration || 0) / 5)}` : '';
  useEffect(() => {
    if (pageKey !== 'media' || !lyricKey) return;
    if (lyrics && lyrics.key === lyricKey && (lyrics.status === 'ok' || lyrics.status === 'none')) return;
    let alive = true;
    let retry;
    setLyrics({ key: lyricKey, status: 'loading', lines: [] });
    const load = async (n) => {
      try {
        const r = await fetch(
          api(`/lyrics?title=${encodeURIComponent(media.title)}&artist=${encodeURIComponent(media.artist)}&duration=${Math.round(media.duration || 0)}`)
        );
        const d = await r.json();
        if (!alive) return;
        if (d.status === 'error' && n < 2) {
          retry = setTimeout(() => load(n + 1), 3000);
          return;
        }
        setLyrics({ key: lyricKey, status: d.status, lines: d.lines || [] });
      } catch (e) {
        if (alive) setLyrics({ key: lyricKey, status: 'error', lines: [] });
      }
    };
    load(0);
    return () => {
      alive = false;
      clearTimeout(retry);
    };
  }, [lyricKey, pageKey]);
  const hasLyrics = !!(hasTrack && lyrics && lyrics.key === lyricKey && lyrics.status === 'ok' && lyrics.lines.length);
  useEffect(() => {
    Animated.timing(lyrAnim, {
      toValue: hasLyrics ? 1 : 0,
      duration: 800,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [hasLyrics]);
  const lyricPos = (media.position || 0) + (media.isPlaying ? (now - media.fetchedAt) / 1000 : 0);
  const [lyricsFullscreenVisible, setLyricsFullscreenVisible] = useState(false);
  const lyricsFullscreenActive = useRef(false);
  const lyricsFullscreenAnim = useRef(new Animated.Value(0)).current;
  const lyricsFullscreenAnimation = useRef(null);
  const lyricsFullscreenTimer = useRef(null);
  const openLyricsFullscreen = useCallback(() => {
    if (!hasLyrics || pageKey !== 'media') return;
    clearTimeout(lyricsFullscreenTimer.current);
    lyricsFullscreenTimer.current = null;
    if (lyricsFullscreenAnimation.current) lyricsFullscreenAnimation.current.stop();
    lyricsFullscreenActive.current = true;
    setLyricsFullscreenVisible(true);
    lyricsFullscreenAnim.setValue(0);
    lyricsFullscreenTimer.current = setTimeout(() => {
      lyricsFullscreenTimer.current = null;
      lyricsFullscreenAnimation.current = Animated.timing(lyricsFullscreenAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      lyricsFullscreenAnimation.current.start();
    }, 16);
  }, [hasLyrics, pageKey, lyricsFullscreenAnim]);
  const closeLyricsFullscreen = useCallback(() => {
    if (!lyricsFullscreenActive.current) return;
    lyricsFullscreenActive.current = false;
    clearTimeout(lyricsFullscreenTimer.current);
    lyricsFullscreenTimer.current = null;
    if (lyricsFullscreenAnimation.current) lyricsFullscreenAnimation.current.stop();
    lyricsFullscreenAnimation.current = Animated.timing(lyricsFullscreenAnim, {
      toValue: 0,
      duration: 260,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    lyricsFullscreenAnimation.current.start();
    lyricsFullscreenTimer.current = setTimeout(() => {
      lyricsFullscreenTimer.current = null;
      if (!lyricsFullscreenActive.current) setLyricsFullscreenVisible(false);
    }, 260);
  }, [lyricsFullscreenAnim]);
  useEffect(() => {
    if (pageKey !== 'media') closeLyricsFullscreen();
  }, [pageKey, closeLyricsFullscreen]);
  useEffect(
    () => () => {
      clearTimeout(lyricsFullscreenTimer.current);
      lyricsFullscreenTimer.current = null;
      if (lyricsFullscreenAnimation.current) lyricsFullscreenAnimation.current.stop();
    },
    []
  );

  const elapsedT = timer.base + (timer.startedAt ? (now - timer.startedAt) / 1000 : 0);
  const timerShown = timer.mode === 'stopwatch' ? elapsedT : Math.max(0, timer.target - elapsedT);
  const timerRunning = timer.startedAt !== null;
  const timerFinished = timer.mode !== 'stopwatch' && timerRunning && timerShown <= 0;

  useEffect(() => {
    if (timerFinished) {
      Vibration.vibrate([0, 500, 250, 500]);
      setTimer((t) => ({ ...t, base: t.target, startedAt: null }));
      showToast('Süre doldu ⏰');
    }
  }, [timerFinished, showToast]);

  const setMode = (mode, minutes) =>
    setTimer({ mode, target: minutes * 60, base: 0, startedAt: null });
  const toggleTimer = () =>
    setTimer((t) => {
      if (t.startedAt) return { ...t, base: t.base + (Date.now() - t.startedAt) / 1000, startedAt: null };
      const done = t.mode !== 'stopwatch' && t.base >= t.target;
      return { ...t, base: done ? 0 : t.base, startedAt: Date.now() };
    });
  const resetTimer = () => setTimer((t) => ({ ...t, base: 0, startedAt: null }));

  const TIMER_MODES = [
    { id: 'tm_sw', label: 'Kronometre', mode: 'stopwatch', min: 0, icon: 'stopwatch-outline' },
    { id: 'tm_5', label: '5 dk', mode: 'down', min: 5, icon: 'timer-outline' },
    { id: 'tm_10', label: '10 dk', mode: 'down', min: 10, icon: 'timer-outline' },
    { id: 'tm_25', label: 'Pomodoro', mode: 'down', min: 25, icon: 'nutrition-outline' },
    { id: 'tm_45', label: '45 dk', mode: 'down', min: 45, icon: 'timer-outline' },
  ];

  const baseRest = useMemo(
    () => [
      ...PAGES.map((p) => (p.items ? { ...p, items: resolveItems(p, settings.pageItems && settings.pageItems[p.key]) } : p)),
      ...customTabs.map((t) => ({
        key: t.id,
        title: t.title || 'Sekme',
        icon: t.icon || 'star-outline',
        custom: true,
        tab: t,
        items: t.items.map((id) => ALL_ITEMS[id]).filter(Boolean),
      })),
      { key: 'prefs', title: 'Ayarlar', icon: 'settings-outline' },
    ],
    [customTabs, settings.pageItems]
  );
  const allPages = useMemo(() => [{ key: 'home', title: 'Ana Sayfa', icon: 'home' }, ...baseRest], [baseRest]);
  const page = allPages.find((p) => p.key === pageKey) || allPages[0];
  const railPages = useMemo(() => {
    const left = {};
    baseRest.forEach((p) => (left[p.key] = p));
    const out = [];
    (settings.railOrder || []).forEach((k) => {
      if (left[k]) {
        out.push(left[k]);
        delete left[k];
      }
    });
    baseRest.forEach((p) => {
      if (left[p.key]) out.push(p);
    });
    const hid = settings.railHidden || [];
    return out.filter((p) => p.custom || p.key === 'prefs' || !hid.includes(p.key));
  }, [baseRest, settings.railOrder, settings.railHidden]);

  useEffect(() => {
    if (pageKey !== 'home' && !railPages.some((p) => p.key === pageKey)) setPageKey('home');
  }, [railPages, pageKey]);

  useEffect(() => {
    setMenuOpen(false);
  }, [settings.ui.layoutProfile]);

  const menuAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = settings.ui.layoutProfile || 'classic';
    menuAnim.setValue(0);
    if (LAZY_PROFILES.includes(l) && !menuOpen) return;
    Animated.spring(menuAnim, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }).start();
  }, [menuOpen, settings.ui.layoutProfile, menuAnim]);

  const [scrubIdx, setScrubIdx] = useState(null);
  const scrubY = useRef(new Animated.Value(0)).current;
  const scrubBadge = useRef(new Animated.Value(0)).current;
  const scrubRef = useRef({ h: 1, items: [], go: null, idx: null, y0: 0 });
  const scrubUpdate = (y) => {
    const r = scrubRef.current;
    const n = r.items.length || 1;
    const yy = Math.min(Math.max(y, 0), Math.max(1, r.h - 1));
    const idx = Math.min(n - 1, Math.floor((yy / Math.max(1, r.h)) * n));
    scrubY.setValue(yy - 22);
    if (idx !== r.idx) {
      r.idx = idx;
      setScrubIdx(idx);
      if (Platform.OS === 'android' && hapticsRef.current) Vibration.vibrate(5);
      scrubBadge.setValue(0.82);
      Animated.spring(scrubBadge, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }).start();
    }
  };
  const scrubPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        scrubRef.current.y0 = e.nativeEvent.locationY;
        scrubUpdate(scrubRef.current.y0);
      },
      onPanResponderMove: (e, g) => scrubUpdate(scrubRef.current.y0 + g.dy),
      onPanResponderRelease: () => {
        const r = scrubRef.current;
        const target = r.items[r.idx];
        r.idx = null;
        setScrubIdx(null);
        if (target && r.go) r.go(target.key);
      },
      onPanResponderTerminate: () => {
        scrubRef.current.idx = null;
        setScrubIdx(null);
      },
    })
  ).current;

  const [arcCorner, setArcCorner] = useState(() => (settings.ui && settings.ui.arcCorner) || 'br');
  const [arcHover, setArcHover] = useState(null);
  const arcXY = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const arcRef = useRef({});
  const arcDrag = useRef({ sx: 0, sy: 0, tx: 0, ty: 0, hold: false, moved: false, timer: null });
  const arcPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const d = arcDrag.current;
        const r = arcRef.current;
        clearTimeout(d.timer);
        d.sx = r.x;
        d.sy = r.y;
        d.tx = r.x;
        d.ty = r.y;
        d.hold = false;
        d.moved = false;
        d.timer = setTimeout(() => {
          if (!d.moved) {
            d.hold = true;
            r.open();
          }
        }, 280);
      },
      onPanResponderMove: (e, g) => {
        const d = arcDrag.current;
        const r = arcRef.current;
        if (d.hold) {
          r.pickAt(e.nativeEvent.locationX + d.sx, e.nativeEvent.locationY + d.sy);
          return;
        }
        if (!d.moved && Math.abs(g.dx) + Math.abs(g.dy) > 8) {
          d.moved = true;
          clearTimeout(d.timer);
          r.close();
        }
        if (!d.moved) return;
        d.tx = Math.min(Math.max(d.sx + g.dx, 8), r.W - 8 - 56);
        d.ty = Math.min(Math.max(d.sy + g.dy, 8), r.H - 8 - 56);
        arcXY.setValue({ x: d.tx, y: d.ty });
      },
      onPanResponderRelease: (e, g) => {
        const d = arcDrag.current;
        const r = arcRef.current;
        clearTimeout(d.timer);
        if (d.hold) {
          r.commitPick(e.nativeEvent.locationX + d.sx, e.nativeEvent.locationY + d.sy);
        } else if (d.moved) {
          r.snapCorner(d.tx + 28, d.ty + 28);
          r.close();
        } else {
          r.toggle();
        }
        d.hold = false;
        d.moved = false;
      },
      onPanResponderTerminate: () => {
        const d = arcDrag.current;
        clearTimeout(d.timer);
        d.hold = false;
        d.moved = false;
        arcRef.current.clearPick();
      },
    })
  ).current;
  const stackRef = useRef(null);

  const setUi = (sub) => updateSettings((p) => ({ ...p, ui: { ...p.ui, ...sub } }));
  const onRailReorder = (keys) => updateSettings((p) => ({ ...p, railOrder: keys }));

  const applyPageItems = (pg, ids) => {
    if (pg.custom) saveTabs(customTabs.map((t) => (t.id === pg.key ? { ...t, items: ids } : t)));
    else updateSettings((p) => ({ ...p, pageItems: { ...p.pageItems, [pg.key]: ids } }));
  };
  const removeItem = (pg, id) => {
    const ids = pg.items.map((i) => i.id);
    const index = ids.indexOf(id);
    if (index < 0) return;
    applyPageItems(pg, ids.filter((x) => x !== id));
    setUndo({ pageKey: pg.key, id, index, label: pg.items[index].label });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };
  const undoRemove = () => {
    if (!undo) return;
    const pg = allPages.find((p) => p.key === undo.pageKey);
    clearTimeout(undoTimer.current);
    setUndo(null);
    if (!pg) return;
    const ids = pg.items.map((i) => i.id);
    if (!ids.includes(undo.id)) ids.splice(Math.min(undo.index, ids.length), 0, undo.id);
    applyPageItems(pg, ids);
  };
  const gridEdit = (pg) => ({
    onReorder: (ids) => applyPageItems(pg, ids),
    onRemove: (id) => removeItem(pg, id),
    onReset: pg.custom
      ? undefined
      : () =>
        updateSettings((p) => {
          const pi = { ...p.pageItems };
          delete pi[pg.key];
          return { ...p, pageItems: pi };
        }),
    resettable: !pg.custom && !!(settings.pageItems && Array.isArray(settings.pageItems[pg.key])),
  });

  const onCmd = useCallback((id, label, extra) => onAction({ id, label, ...extra }), [onAction]);
  const onOrderChange = useCallback(
    (visibleOrder) =>
      updateSettings((p) => {
        const set = new Set(visibleOrder);
        let k = 0;
        const order = p.widgets.order.map((id) => (set.has(id) ? visibleOrder[k++] : id));
        return { ...p, widgets: { ...p.widgets, order } };
      }),
    [updateSettings]
  );
  const timerInfo = {
    shown: timerShown,
    running: timerRunning,
    finished: timerFinished,
    label: timer.mode === 'stopwatch' ? 'Kronometre' : `${Math.round(timer.target / 60)} dk geri sayım`,
    toggle: toggleTimer,
    reset: resetTimer,
  };
  const widgetsHidden = settings.widgets.hidden;
  const lp = settings.ui.layoutProfile || 'classic';
  const overlayMenu = lp === 'focus';
  const popMenu = POP_PROFILES.includes(lp);
  const barMenu = lp === 'touchbar' || lp === 'top_bar';
  const dualMenu = lp === 'dual_rail';
  const scrubMenu = lp === 'edge_scrub';
  const railMode = !popMenu && !barMenu && !dualMenu && !scrubMenu;
  const leftSide = lp === 'left_rail';
  const anyOverlay = overlayMenu || popMenu;
  const railLabels = !!settings.ui.railLabels && !narrow;
  const railOpen = overlayMenu ? menuOpen : settings.ui.railOpen !== false;
  const closeRail = () => (overlayMenu ? setMenuOpen(false) : setUi({ railOpen: false }));
  const navTo = (key) => {
    goPage(key);
    if (anyOverlay) setMenuOpen(false);
  };
  const newTabNav = () => {
    openNewTab();
    if (anyOverlay) setMenuOpen(false);
  };
  const railExtra =
    lp === 'focus'
      ? { position: 'absolute', right: 0, top: 8, bottom: 8, height: undefined, borderRadius: 22, borderWidth: 1, borderColor: C.line, zIndex: 60, elevation: 60 }
      : lp === 'left_rail'
        ? { borderLeftWidth: 0, borderRightWidth: Math.max(1, shape.bw), borderRightColor: C.line }
        : null;
  const barItemW = railLabels ? 78 : 58;
  const itemH = railLabels ? 66 : 54;
  const railW = railLabels ? RAIL_W : narrow ? 64 : 72;
  const navPages = [{ key: 'home', title: 'Ana Sayfa', icon: pageKey === 'home' ? 'home' : 'home-outline' }, ...railPages];
  const popList = [...navPages, { key: '__new', title: 'Yeni', icon: 'add-circle-outline' }];
  const popGo = (k) => (k === '__new' ? newTabNav() : navTo(k));
  const curPage = navPages.find((x) => x.key === pageKey) || navPages[0];
  const barStyle = lp === 'top_bar'
    ? { width: '100%', borderLeftWidth: 0, borderBottomWidth: Math.max(1, shape.bw), borderBottomColor: C.line }
    : { width: '100%', borderLeftWidth: 0, borderTopWidth: Math.max(1, shape.bw), borderTopColor: C.line };
  const barItemSt = lp === 'top_bar'
    ? { marginBottom: 0, marginRight: 6, height: 40, width: undefined, paddingHorizontal: 14, flexDirection: 'row', borderRadius: 20 }
    : { marginBottom: 0, marginRight: 6, height: itemH, width: barItemW };
  const fade = menuAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const fx = (ty, sc) => ({
    opacity: fade,
    transform: [
      { translateY: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [ty, 0] }) },
      { scale: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [sc, 1] }) },
    ],
  });
  const slideX = (from) => ({ opacity: fade, transform: [{ translateX: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  const slideY = (from) => ({ opacity: fade, transform: [{ translateY: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  const popCell = (p, w, h) => {
    const active = p.key === pageKey;
    return (
      <Pressable key={p.key} onPress={() => popGo(p.key)} style={{ width: w, height: h, margin: 4, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? ACCENT : C.key, borderWidth: 1, borderColor: C.line }}>
        <Ionicons name={p.icon} size={26} color={active ? C.onAccent : C.sub} />
        <Text style={{ color: active ? C.onAccent : C.sub, fontSize: 11, fontWeight: '600', marginTop: 4, paddingHorizontal: 3 }} numberOfLines={1}>{p.title}</Text>
      </Pressable>
    );
  };
  const trigBase = { position: 'absolute', width: 46, height: 46, borderRadius: 23, backgroundColor: C.rail, borderWidth: 1, borderColor: C.line, justifyContent: 'center', alignItems: 'center', zIndex: 30 };
  const dualHalf = Math.ceil(popList.length / 2);
  const renderDual = (list, side) => (
    <Animated.View style={[s.rail, { width: 64, borderLeftWidth: 0, borderRightWidth: 0 }, side === 'right' && { position: 'absolute', right: 0, top: 18, bottom: 8, height: undefined, zIndex: 30 }, slideX(side === 'right' ? 70 : -70)]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 6 }}>
        {list.map((p) => {
          const active = p.key === pageKey;
          return (
            <Pressable key={p.key} onPress={() => popGo(p.key)} style={[s.railItem, active && s.railItemActive, { marginBottom: 6, height: 54 }]}>
              <Ionicons name={p.icon} size={26} color={railFg(active)} />
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
  const railBtn = { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)' };
  const railFg = (active) => (!active ? C.sub : shape.indicator === 'fill' ? C.onAccent : ACCENT);
  const showIndicator = shape.indicator === 'side' || shape.indicator === 'bottom';
  const showMini = pageKey !== 'media' && hasTrack && !(pageKey === 'home' && !widgetsHidden.includes('media'));
  const idleMs = now - lastTouch.current;
  const dimmed = pageKey === 'home' && settings.dim.after > 0 && idleMs > settings.dim.after * 60000;

  const MW = contentW || winW;
  const MH = contentH || winH;
  const TRIG = 56;
  const BUBBLE_SZ = 48;
  const miniShift = lp === 'corner_arc' && arcCorner.endsWith('b') && showMini ? 75 : 0;
  const cornersMap = {
    tl: [16 + TRIG / 2, 16 + TRIG / 2],
    tr: [MW - 16 - TRIG / 2, 16 + TRIG / 2],
    bl: [16 + TRIG / 2, MH - 16 - TRIG / 2 - miniShift],
    br: [MW - 16 - TRIG / 2, MH - 16 - TRIG / 2 - miniShift],
  };
  const [trigCx, trigCy] = cornersMap[arcCorner] || cornersMap.br;
  const sx = arcCorner.endsWith('l') ? 1 : -1;
  const sy = arcCorner.startsWith('t') ? 1 : -1;
  const rawArcItems = lp === 'corner_arc' ? arcLayout([{ items: popList }], { maxX: Math.max(80, MW - 120), maxY: Math.max(80, MH - 120) }) : [];
  const arcItems = rawArcItems.map((it) => {
    const dx = Math.abs(it.ox) * sx;
    const dy = Math.abs(it.oy) * sy;
    return { ...it, ox: dx, oy: dy, cx: trigCx + dx, cy: trigCy + dy };
  });
  const arcItemsRef = useRef(arcItems);
  arcItemsRef.current = arcItems;
  useEffect(() => {
    if (lp !== 'corner_arc') return;
    Animated.spring(arcXY, { toValue: { x: trigCx - TRIG / 2, y: trigCy - TRIG / 2 }, friction: 7, tension: 90, useNativeDriver: true }).start();
  }, [lp, trigCx, trigCy, arcXY]);
  const pickArcAt = (px, py) => {
    let best = null;
    let bestD = 80;
    for (const it of arcItemsRef.current) {
      const d = Math.hypot(px - it.cx, py - it.cy);
      if (d < bestD) {
        bestD = d;
        best = it.p.key;
      }
    }
    setArcHover((prev) => (prev === best ? prev : best));
    return best;
  };
  arcRef.current = {
    x: trigCx - TRIG / 2,
    y: trigCy - TRIG / 2,
    W: MW,
    H: MH,
    isOpen: menuOpen,
    open: () => setMenuOpen(true),
    close: () => {
      setArcHover(null);
      setMenuOpen(false);
    },
    toggle: () => {
      setArcHover(null);
      setMenuOpen((o) => !o);
    },
    pickAt: pickArcAt,
    commitPick: (px, py) => {
      const key = pickArcAt(px, py);
      setArcHover(null);
      setMenuOpen(false);
      if (key) popGo(key);
    },
    clearPick: () => setArcHover(null),
    snapCorner: (cx, cy) => {
      const next = `${cy < MH / 2 ? 't' : 'b'}${cx < MW / 2 ? 'l' : 'r'}`;
      setArcCorner(next);
      setUi({ arcCorner: next });
      const [ncx, ncy] = cornersMap[next];
      arcXY.setValue({ x: ncx - TRIG / 2, y: ncy - TRIG / 2 });
    },
  };
  scrubRef.current.items = popList;
  scrubRef.current.go = popGo;
  const bubble = (it, idx) => {
    const q = it.p;
    const active = q.key === pageKey;
    const hovered = q.key === arcHover;
    const a0 = Math.min(0.45, idx * 0.022);
    const prog = menuAnim.interpolate({ inputRange: [a0, Math.min(1, a0 + 0.45)], outputRange: [0, 1], extrapolate: 'clamp' });
    return (
      <Animated.View
        key={q.key}
        style={{
          position: 'absolute',
          zIndex: hovered ? 64 : 60,
          width: BUBBLE_SZ,
          height: BUBBLE_SZ,
          left: trigCx + it.ox - BUBBLE_SZ / 2,
          top: trigCy + it.oy - BUBBLE_SZ / 2,
          opacity: prog.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [
            { translateX: prog.interpolate({ inputRange: [0, 1], outputRange: [-it.ox, 0] }) },
            { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [-it.oy, 0] }) },
            { scale: prog.interpolate({ inputRange: [0, 1], outputRange: [0.35, hovered ? 1.22 : 1] }) },
          ],
        }}
      >
        <Pressable
          onPress={() => popGo(q.key)}
          accessibilityLabel={q.title}
          style={{
            width: BUBBLE_SZ,
            height: BUBBLE_SZ,
            borderRadius: BUBBLE_SZ / 2,
            backgroundColor: hovered || active ? ACCENT : C.rail,
            borderWidth: 1.5,
            borderColor: hovered || active ? ACCENT : C.line,
            justifyContent: 'center',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 6,
            elevation: 6,
          }}
        >
          <Ionicons name={q.icon} size={22} color={hovered || active ? C.onAccent : C.sub} />
        </Pressable>
      </Animated.View>
    );
  };
  const trigIcon = (
    <Animated.View pointerEvents="none" style={{ transform: [{ rotate: menuAnim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) }] }}>
      <Ionicons name={menuOpen ? 'close' : lp === 'corner_stack' ? 'layers' : 'radio-button-on'} size={24} color={ACCENT} />
    </Animated.View>
  );
  const cornerTrigStyle = [trigBase, { left: trigCx - TRIG / 2, top: trigCy - TRIG / 2, width: TRIG, height: TRIG, borderRadius: TRIG / 2, zIndex: 62 }];
  const fbCols = 3;
  const fbPw = fbCols * 78 + 12;
  const fbPh = Math.min(Math.ceil(popList.length / fbCols) * 74 + 16, MH - 24);
  const fbX = Math.min(Math.max(MW - 34, 34), MW - 34);
  const fbY = Math.min(Math.max(MH * 0.66, 34), MH - 34);
  const fbRight = fbX > MW / 2;
  const fbDown = fbY <= MH / 2;
  const fbHoriz = (fbRight ? fbX - 34 : MW - fbX - 34) >= fbPw + 8;
  const fbLeft = fbHoriz ? (fbRight ? fbX - 34 - fbPw : fbX + 34) : Math.min(Math.max(fbX - fbPw / 2, 8), MW - fbPw - 8);
  const fbTop = fbHoriz
    ? Math.min(Math.max(fbDown ? fbY - 26 : fbY + 26 - fbPh, 8), MH - fbPh - 8)
    : fbDown
      ? (fbY + 34 + fbPh <= MH - 8 ? fbY + 34 : Math.max(8, fbY - 34 - fbPh))
      : (fbY - 34 - fbPh >= 8 ? fbY - 34 - fbPh : Math.min(MH - fbPh - 8, fbY + 34));
  const avail = Math.max(contentW, 240) - GRID_PAD * 2;
  const rowTiles = shape.tileLayout === 'row';
  const minTile = ({ compact: 116, normal: 132, large: 156 }[settings.ui.tileSize] || 132) + (rowTiles ? 36 : 0);
  const cols = Math.max(narrow ? 2 : 3, Math.floor(avail / minTile));
  const tileW = Math.floor((avail - cols * shape.gap) / cols);

  const compactMedia = contentW > 0 && contentW < 620;
  const hVol = portrait && compactMedia;
  const artFull = hVol
    ? Math.max(150, Math.min(340, contentW - 48, (npH || 600) - 400))
    : compactMedia ? Math.max(110, Math.min(240, contentW - 190)) : Math.max(120, Math.min(280, (npH || 330) - 40));
  const artSmall = compactMedia ? artFull : Math.max(100, Math.min(artFull, (npH || 330) - 40 - LYRICS_H - 10));
  const artSize = lyrAnim.interpolate({ inputRange: [0, 1], outputRange: [artFull, artSmall] });
  const lyricsH = lyrAnim.interpolate({ inputRange: [0, 1], outputRange: [0, LYRICS_H + 10] });
  const spotifyListOverlay = (
    <Modal
      visible={listOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={() => setListOpen(false)}
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', padding: 10 }}>
        <Pressable onPress={() => setListOpen(false)} style={StyleSheet.absoluteFillObject} />
        <View
          style={{
            flex: 1,
            backgroundColor: C.card,
            borderRadius: Math.min(shape.card, 30),
            overflow: 'hidden',
            zIndex: 1,
          }}
        >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                }}
              >
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
                  <Ionicons name="musical-notes" size={18} color={ACCENT} />
                  <Text style={{ color: C.title, fontSize: 15, fontWeight: '700', marginLeft: 8 }} numberOfLines={1}>
                    {(selectedPlaylist && selectedPlaylist.name) || listData.contextName || 'Liste'}
                  </Text>
                </View>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    refreshSpotifyList();
                  }}
                  hitSlop={8}
                  style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center', marginRight: 8 }}
                >
                  <Ionicons name="refresh" size={16} color={C.sub} />
                </Pressable>
                <Pressable
                  onPress={() => setListOpen(false)}
                  hitSlop={8}
                  style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.key, justifyContent: 'center', alignItems: 'center' }}
                >
                  <Ionicons name="close" size={18} color={C.sub} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={{ padding: 10 }}>
                {listLoading ? (
                  <Text style={{ color: C.sub, fontSize: 13, padding: 20, textAlign: 'center' }}>Yükleniyor...</Text>
                ) : listData.error ? (
                  <Text style={{ color: C.sub, fontSize: 13, padding: 20, textAlign: 'center' }}>{listData.error}</Text>
                ) : !listData.tracks.length ? (
                  <Text style={{ color: C.sub, fontSize: 13, padding: 20, textAlign: 'center' }}>
                    Liste boş veya aktif parça bulunamadı.
                  </Text>
                ) : (
                  listData.tracks.map((tr, i) => {
                    const isCur = listData.currentUri && tr.uri === listData.currentUri;
                    return (
                      <Pressable
                        key={`${tr.uri}_${i}`}
                        onPress={(e) => {
                          e.stopPropagation();
                          playSpotifyTrack(tr, i);
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          padding: 9,
                          marginBottom: 6,
                          borderRadius: 12,
                          backgroundColor: isCur ? 'rgba(255,255,255,0.12)' : C.key,
                          borderWidth: isCur ? 1.5 : 1,
                          borderColor: isCur ? ACCENT : C.line,
                        }}
                      >
                        {tr.artwork ? (
                          <Image source={{ uri: tr.artwork }} style={{ width: 40, height: 40, borderRadius: 7, backgroundColor: '#1c1c1e' }} />
                        ) : (
                          <View style={{ width: 40, height: 40, borderRadius: 7, backgroundColor: '#1c1c1e', justifyContent: 'center', alignItems: 'center' }}>
                            <Ionicons name="musical-note" size={18} color={isCur ? ACCENT : C.sub} />
                          </View>
                        )}
                        <View style={{ flex: 1, marginLeft: 10, marginRight: 8 }}>
                          <Text style={{ color: isCur ? ACCENT : C.title, fontSize: 13.5, fontWeight: '700' }} numberOfLines={1}>
                            {tr.title}
                          </Text>
                          <Text style={{ color: C.sub, fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>
                            {tr.artist}
                          </Text>
                        </View>
                        <Text style={{ color: C.sub, fontSize: 11.5, marginRight: 8, fontVariant: ['tabular-nums'] }}>
                          {fmt(tr.duration || 0)}
                        </Text>
                        <Ionicons name={isCur ? 'volume-high' : 'play'} size={17} color={isCur ? ACCENT : C.sub} />
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderContent = () => {
    if (pageKey === 'home') {
      return (
        <Home
          now={now}
          stats={stats}
          perf={perfState.data}
          perfMissing={perfState.missing}
          hist={hist}
          update={updateSettings}
          apiUrl={api}
          catalog={CATS}
          itemMap={ALL_ITEMS}
          renderIcon={renderCatalogIcon}
          recents={recents}
          media={media}
          hasTrack={hasTrack}
          togglePlay={togglePlay}
          onCmd={onCmd}
          timer={timerInfo}
          connected={connected}
          settings={settings}
          onOrderChange={onOrderChange}
        />
      );
    }

    if (pageKey === 'prefs') {
      return (
        <SettingsPage
          settings={settings}
          update={updateSettings}
          connected={connected}
          stats={stats}
          serverUrl={serverUrl}
          apiUrl={api}
          onResetAll={resetSettings}
          showToast={showToast}
        />
      );
    }

    if (pageKey === 'media') {
      const isYtActive = Boolean(media.youtube && media.youtube.videoId);
      if (isYtActive) {
        const availH = npH > 0 ? npH : winH - 36;
        const maxYtH = Math.max(95, Math.min(185, availH - 145));
        const maxYtWByH = Math.round(maxYtH * (16 / 9));
        const rightAreaW = Math.max(200, contentW - (hVol ? 32 : 110));
        const baseYtW = Math.max(170, Math.min(400, rightAreaW - 24, maxYtWByH));
        const baseYtH = Math.round(baseYtW * (9 / 16));

        const fsW = Math.max(220, contentW - 28);
        const fsH = Math.max(140, availH - 20);
        const ytW = ytFullscreen ? fsW : baseYtW;
        const ytH = ytFullscreen ? fsH : baseYtH;

        return (
          <View style={s.mediaPage}>
            <View
              style={[
                s.nowPlaying,
                {
                  flexDirection: hVol ? 'column' : 'row',
                  alignItems: 'center',
                  justifyContent: ytFullscreen ? 'center' : 'space-between',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                },
              ]}
              onLayout={(e) => setNpH(e.nativeEvent.layout.height)}
            >
              {!ytFullscreen && !hVol && (
                <View style={{ justifyContent: 'center', alignSelf: 'stretch' }}>
                  <VolumeSlider />
                </View>
              )}

              {ytFullscreen ? (
                <View style={[s.artworkContainer, { width: ytW, height: ytH }]}>
                  <YoutubeLiveArtSlot
                    mediaInfo={media}
                    width={ytW}
                    height={ytH}
                    fullscreen={ytFullscreen}
                    onToggleFullscreen={() => setYtFullscreen((v) => !v)}
                    style={{ width: ytW, height: ytH }}
                  />
                </View>
              ) : (
                <View
                  style={{
                    flex: 1,
                    alignSelf: 'stretch',
                    alignItems: 'center',
                    justifyContent: 'space-evenly',
                  }}
                >
                  <View style={[s.artworkContainer, { width: ytW, height: ytH }]}>
                    <YoutubeLiveArtSlot
                      mediaInfo={media}
                      width={ytW}
                      height={ytH}
                      fullscreen={ytFullscreen}
                      onToggleFullscreen={() => setYtFullscreen((v) => !v)}
                      style={{ width: ytW, height: ytH }}
                    />
                  </View>

                  <View style={{ width: '100%', maxWidth: 480, alignItems: 'center' }}>
                    <Text style={[s.trackTitle, { textAlign: 'center', fontSize: 19, marginBottom: 1 }]} numberOfLines={1}>
                      {media.title}
                    </Text>
                    <Text style={[s.trackArtist, { textAlign: 'center', fontSize: 13 }]} numberOfLines={1}>
                      {media.artist}
                    </Text>
                    <View style={{ width: '100%', marginTop: 2, marginBottom: 0 }}>
                      <MediaProgress
                        position={media.position}
                        duration={media.duration}
                        isPlaying={media.isPlaying}
                        trackKey={`${media.title}|${media.artist}`}
                        fetchedAt={media.fetchedAt}
                        onSeek={seekTo}
                      />
                    </View>
                    <View style={[s.npControls, { justifyContent: 'center', marginTop: 0, marginBottom: 0 }]}>
                      <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={42} style={s.npBtn} />
                      <RoundBtn
                        item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                        onAction={onAction}
                        size={56}
                        primary
                        style={[s.npBtnPrimary, { marginHorizontal: 18 }]}
                      />
                      <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={42} style={s.npBtn} />
                    </View>
                  </View>
                </View>
              )}

              {!ytFullscreen && hVol && (
                <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
                  <VolumeSlider horizontal />
                </View>
              )}
            </View>
          </View>
        );
      }

      return (
        <View style={s.mediaPage}>
          <View style={[s.nowPlaying, compactMedia && s.nowPlayingCol]} onLayout={(e) => setNpH(e.nativeEvent.layout.height)}>
            {hVol && <View style={{ flex: 1 }} />}
            <View style={hVol ? { alignItems: 'center' } : { flexDirection: 'row', alignItems: 'center' }}>
              {!hVol && <VolumeSlider />}

              <View style={[s.artCol, { width: compactMedia ? artFull : Math.max(250, artFull) }]}>
                <Animated.View style={[s.artworkContainer, { width: artSize, height: artSize }]}>
                  {media.artwork ? (
                    <Animated.Image source={{ uri: media.artwork }} style={[s.artwork, { width: artSize, height: artSize }]} />
                  ) : (
                    <Animated.View style={[s.artwork, s.artworkEmpty, { width: artSize, height: artSize }]}>
                      <Ionicons name={placeholderIcon(media, true)} size={hVol ? Math.round(artFull * 0.5) : 110} color={ACCENT} />
                    </Animated.View>
                  )}
                </Animated.View>
                <Animated.View style={{ height: lyricsH, overflow: 'hidden', width: '100%', justifyContent: 'center', position: 'relative' }}>
                  {hasLyrics && !lyricsFullscreenVisible ? (
                    <LyricsBox lyrics={lyrics} pos={lyricPos} isPlaying={media.isPlaying} trackKey={lyricKey} />
                  ) : null}
                  {hasLyrics && (
                    <Pressable
                      onPress={openLyricsFullscreen}
                      accessibilityRole="button"
                      accessibilityLabel="Şarkı sözlerini tam ekran aç"
                      hitSlop={6}
                      style={{
                        position: 'absolute',
                        right: 2,
                        bottom: 2,
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(0,0,0,0.28)',
                      }}
                    >
                      <Ionicons name="expand-outline" size={18} color={C.sub} />
                    </Pressable>
                  )}
                </Animated.View>
              </View>
            </View>

            <View style={[s.npInfo, compactMedia && s.npInfoCol, hVol && { marginTop: 16 }]}>
              <MarqueeText text={media.title} style={s.trackTitle} speed={38} gap={42} align={compactMedia ? 'center' : 'left'} />
              <MarqueeText text={media.artist} style={s.trackArtist} speed={34} gap={36} align={compactMedia ? 'center' : 'left'} />
              <View style={{ marginTop: 24, marginBottom: 12 }}>
                <MediaProgress
                  position={media.position}
                  duration={media.duration}
                  isPlaying={media.isPlaying}
                  trackKey={`${media.title}|${media.artist}`}
                  fetchedAt={media.fetchedAt}
                  onSeek={seekTo}
                />
              </View>
              <View style={[s.npControls, hVol && { marginBottom: 8 }]}>
                <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={64} style={s.npBtn} />
                <RoundBtn
                  item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                  onAction={onAction}
                  size={84}
                  primary
                  style={s.npBtnPrimary}
                />
                <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={64} style={s.npBtn} />
                {isSpotifyPlaying && (
                  <RoundBtn
                    item={{ id: 'spotify_list', label: 'Liste', icon: 'list', run: openSpotifyList }}
                    onAction={onAction}
                    size={52}
                    style={[s.npBtn, { marginLeft: 8 }]}
                  />
                )}
              </View>
            </View>
            {hVol && (
              <>
                <View style={{ flex: 1 }} />
                <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
                  <VolumeSlider horizontal />
                </View>
              </>
            )}
          </View>
          {spotifyListOverlay}
        </View>
      );
    }

    if (pageKey === 'time') {
      return (
        <View style={s.timer}>
          <View style={s.timerLeft}>
            <Text style={s.timerText}>{fmtHMS(timerShown)}</Text>
            <Text style={s.timerSub}>
              {timer.mode === 'stopwatch' ? 'Kronometre' : `${Math.round(timer.target / 60)} dk geri sayım`}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 14 }}>
              {TIMER_MODES.map((m) => {
                const active =
                  timer.mode === m.mode && (m.mode === 'stopwatch' || Math.round(timer.target / 60) === m.min);
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setMode(m.mode, m.min)}
                    style={[s.modeChip, active && s.modeChipActive]}
                  >
                    <Ionicons name={m.icon} size={17} color={active ? C.onAccent : C.sub} />
                    <Text style={[s.modeChipText, active && { color: C.onAccent }]}>{m.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          <View style={s.timerBtns}>
            <RoundBtn
              item={{ id: 'tm_toggle', label: '', icon: timerRunning ? 'pause' : 'play', run: toggleTimer }}
              onAction={onAction}
              size={92}
              primary
            />
            <RoundBtn
              item={{ id: 'tm_reset', label: '', icon: 'refresh', run: resetTimer }}
              onAction={onAction}
              size={64}
              style={{ marginTop: 12 }}
            />
          </View>
        </View>
      );
    }

    if (pageKey === 'search') {
      const q = query.trim().toLocaleLowerCase('tr');
      const results = q
        ? Object.values(ALL_ITEMS).filter((it) => it.label.toLocaleLowerCase('tr').includes(q))
        : recents.map((id) => ALL_ITEMS[id]).filter(Boolean);
      return (
        <View style={{ flex: 1 }}>
          <View style={s.searchBox}>
            <Ionicons name="search" size={16} color={C.sub} />
            <TextInput
              style={s.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Komut ara…  (örn. ses, kilit, sekme)"
              placeholderTextColor={C.dim}
              autoCorrect={false}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={C.sub} />
              </Pressable>
            )}
          </View>
          {!q && recents.length > 0 && <Text style={s.sectionLabel}>Son kullanılanlar</Text>}
          <Grid
            items={results}
            onAction={onAction}
            tileW={tileW}
            emptyText={q ? 'Sonuç yok.' : 'Henüz komut kullanmadın. Yukarıdan ara ya da bir kategori seç.'}
          />
        </View>
      );
    }

    if (page.custom) {
      const editItem = {
        id: '__edit',
        label: 'Düzenle',
        icon: 'create-outline',
        color: C.sub,
        run: () => openEditTab(page.tab),
      };
      return (
        <Grid
          key={pageKey}
          items={page.items}
          onAction={onAction}
          tileW={tileW}
          footer={editItem}
          emptyText="Boş sekme — eleman eklemek için Düzenle'ye dokun."
          {...gridEdit(page)}
        />
      );
    }

    return <Grid key={pageKey} items={page.items} onAction={onAction} tileW={tileW} {...gridEdit(page)} />;
  };

  return (
    <>
      <SafeAreaView style={[s.container, { flexDirection: lp === 'header_bar' || lp === 'top_bar' ? 'column' : lp === 'touchbar' ? 'column-reverse' : leftSide || dualMenu || popMenu || overlayMenu || scrubMenu ? 'row' : 'row-reverse' }]} edges={portrait || barMenu ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']} onTouchStart={() => { lastTouch.current = Date.now(); }}>
        <StatusBar hidden />
        {shape.pixel ? <PixelBackground /> : null}
        {shape.skin === 'spider' ? <SpiderBackground /> : null}
        {shape.skin === 'spider' ? <SpiderOverlay /> : null}

        {overlayMenu && menuOpen && (
          <Pressable onPress={() => setMenuOpen(false)} style={[StyleSheet.absoluteFill, { zIndex: 55, backgroundColor: 'rgba(0,0,0,0.35)' }]} />
        )}

        {lp === 'header_bar' && (
          <View style={[s.rail, { width: '100%', height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderLeftWidth: 0, borderBottomWidth: Math.max(1, shape.bw), borderBottomColor: C.line }]}>
            <Pressable onPress={() => setMenuOpen((o) => !o)} style={{ flexDirection: 'row', alignItems: 'center', flex: 1, height: 44 }}>
              <Ionicons name={curPage.icon} size={22} color={ACCENT} />
              <Text style={{ color: C.title, fontSize: 17, fontWeight: '700', marginLeft: 10 }} numberOfLines={1}>{curPage.title}</Text>
              <Ionicons name={menuOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.sub} style={{ marginLeft: 6 }} />
            </Pressable>
          </View>
        )}

        {dualMenu && renderDual(popList.slice(0, dualHalf), 'left')}
        {dualMenu && renderDual(popList.slice(dualHalf), 'right')}

        {barMenu && (
          <Animated.View style={[s.rail, barStyle, slideY(lp === 'top_bar' ? -70 : 80)]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' }}>
              {popList.map((p) => {
                const active = p.key === pageKey;
                return (
                  <Pressable key={p.key} onPress={() => (p.key === '__new' ? openNewTab() : goPage(p.key))} style={[s.railItem, active && s.railItemActive, barItemSt]}>
                    {active && lp === 'touchbar' && showIndicator && <View style={[s.railIndicator, { left: 14, right: 14, top: undefined, bottom: 0, width: undefined, height: 3 }]} />}
                    <Ionicons name={p.icon} size={26} color={railFg(active)} />
                    {(lp === 'top_bar' || railLabels) && (
                      <Text style={[s.railLabel, active && s.railLabelActive, lp === 'top_bar' && { marginTop: 0, marginLeft: 6 }]} numberOfLines={1}>
                        {p.title}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}

        {railMode && railOpen && (
          <Animated.View style={[s.rail, { width: railW }, railExtra, slideX(leftSide ? -70 : 80)]}>
            {shape.pixel ? <PixelTexture kind="wood" seed="rail" w={railW} h={380} /> : null}
            {shape.skin === 'spider' ? <SpiderTexture kind="rail" seed="rail" w={railW} h={380} /> : null}
            <View style={s.railTop}>
              <Pressable
                onPress={() => navTo('home')}
                style={[s.railItem, pageKey === 'home' && s.railItemActive, { marginBottom: 0, height: itemH }]}
              >
                {pageKey === 'home' && showIndicator && <View style={s.railIndicator} />}
                <Ionicons name={pageKey === 'home' ? 'home' : 'home-outline'} size={27} color={railFg(pageKey === 'home')} />
                {railLabels && (
                  <Text style={[s.railLabel, pageKey === 'home' && s.railLabelActive]} numberOfLines={1}>
                    Ana Sayfa
                  </Text>
                )}
              </Pressable>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Pressable onPress={() => setUi({ railLabels: !railLabels })} hitSlop={6} style={railBtn}>
                  <Ionicons name={railLabels ? 'grid-outline' : 'text-outline'} size={14} color={C.sub} />
                </Pressable>
                <Pressable onPress={closeRail} hitSlop={6} style={railBtn}>
                  <Ionicons name="chevron-forward" size={14} color={C.sub} />
                </Pressable>
              </View>
            </View>

            <ScrollView scrollEnabled={!railDrag} showsVerticalScrollIndicator={false} contentContainerStyle={s.railContent}>
              <Reorderable
                keys={railPages.map((p) => p.key)}
                onReorder={onRailReorder}
                onDragChange={setRailDrag}
                itemStyle={{ paddingBottom: 6 }}
                renderItem={(key, begin, dragging) => {
                  const p = railPages.find((x) => x.key === key);
                  if (!p) return null;
                  const active = p.key === pageKey;
                  return (
                    <Pressable
                      onPress={() => navTo(p.key)}
                      onLongPress={begin}
                      delayLongPress={350}
                      style={[
                        s.railItem,
                        active && s.railItemActive,
                        { marginBottom: 0, height: itemH },
                        dragging && { backgroundColor: railActive || C.key },
                      ]}
                    >
                      {active && showIndicator && <View style={s.railIndicator} />}
                      <Ionicons name={p.icon} size={26} color={railFg(active)} />
                      {railLabels && (
                        <Text style={[s.railLabel, active && s.railLabelActive]} numberOfLines={1}>
                          {p.title}
                        </Text>
                      )}
                    </Pressable>
                  );
                }}
              />
              <Pressable onPress={newTabNav} style={[s.railItem, { height: itemH }]}>
                <Ionicons name="add-circle-outline" size={26} color={C.sub} />
                {railLabels && <Text style={s.railLabel}>Yeni</Text>}
              </Pressable>
            </ScrollView>
          </Animated.View>
        )}

        <View style={[s.main, dualMenu && { paddingRight: 64 }]} onLayout={(e) => { setContentW(e.nativeEvent.layout.width); setContentH(e.nativeEvent.layout.height); }}>
          <View style={[s.content, pageKey !== 'home' && s.contentPad]}>{renderContent()}</View>

          {railMode && !railOpen && (
            <Pressable
              onPress={() => (overlayMenu ? setMenuOpen(true) : setUi({ railOpen: true }))}
              hitSlop={8}
              style={
                lp === 'focus'
                  ? { position: 'absolute', right: 10, top: 10, width: 46, height: 46, borderRadius: 23, backgroundColor: C.rail, borderWidth: 1, borderColor: C.line, justifyContent: 'center', alignItems: 'center', zIndex: 30 }
                  : {
                      position: 'absolute',
                      [leftSide ? 'left' : 'right']: 0,
                      top: '50%',
                      marginTop: -28,
                      width: 28,
                      height: 56,
                      [leftSide ? 'borderTopRightRadius' : 'borderTopLeftRadius']: 14,
                      [leftSide ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: 14,
                      backgroundColor: C.rail,
                      borderWidth: 1,
                      [leftSide ? 'borderLeftWidth' : 'borderRightWidth']: 0,
                      borderColor: C.line,
                      justifyContent: 'center',
                      alignItems: 'center',
                      zIndex: 30,
                    }
              }
            >
              <Ionicons name={lp === 'focus' ? 'menu' : leftSide ? 'chevron-forward' : 'chevron-back'} size={lp === 'focus' ? 24 : 20} color={ACCENT} />
            </Pressable>
          )}

          {popMenu && (
            <>
              {menuOpen && (
                <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 55, opacity: fade }]}>
                  <Pressable onPress={() => setMenuOpen(false)} style={[StyleSheet.absoluteFill, { backgroundColor: lp === 'launcher' ? 'rgba(0,0,0,0.88)' : 'rgba(0,0,0,0.45)' }]} />
                </Animated.View>
              )}
              {!menuOpen && lp === 'launcher' && <Pressable onPress={() => setMenuOpen(true)} style={[trigBase, { left: 10, top: 10 }]}><Ionicons name="apps" size={22} color={ACCENT} /></Pressable>}
              {!menuOpen && lp === 'carousel_strip' && <Pressable onPress={() => setMenuOpen(true)} style={[trigBase, { right: 10, top: 10 }]}><Ionicons name="albums" size={22} color={ACCENT} /></Pressable>}
              {!menuOpen && lp === 'control_center' && <Pressable onPress={() => setMenuOpen(true)} style={[trigBase, { left: 10, top: 10 }]}><Ionicons name="options" size={22} color={ACCENT} /></Pressable>}
              {!menuOpen && lp === 'bottom_sheet' && (
                <Pressable onPress={() => setMenuOpen(true)} style={{ position: 'absolute', alignSelf: 'center', bottom: 0, width: 96, height: 26, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: C.rail, borderWidth: 1, borderBottomWidth: 0, borderColor: C.line, justifyContent: 'center', alignItems: 'center', zIndex: 30 }}>
                  <Ionicons name="chevron-up" size={20} color={ACCENT} />
                </Pressable>
              )}
              {lp === 'corner_arc' && (
                <>
                  {menuOpen && arcItems.map((it, i) => bubble(it, i))}
                  <Animated.View
                    {...arcPan.panHandlers}
                    style={[trigBase, { left: 0, top: 0, width: TRIG, height: TRIG, borderRadius: TRIG / 2, zIndex: 62, elevation: 8, transform: arcXY.getTranslateTransform() }]}
                  >
                    {trigIcon}
                  </Animated.View>
                </>
              )}
              {lp === 'corner_stack' && (
                <>
                  {menuOpen && (
                    <View pointerEvents="box-none" style={{ position: 'absolute', right: 16, bottom: 16 + TRIG + 10, top: 12, zIndex: 60, alignItems: 'flex-end' }}>
                      <ScrollView
                        ref={stackRef}
                        showsVerticalScrollIndicator={false}
                        onContentSizeChange={() => stackRef.current && stackRef.current.scrollToEnd({ animated: false })}
                        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'flex-end', paddingBottom: 2 }}
                      >
                        {[...popList].reverse().map((q, ri) => {
                          const i = popList.length - 1 - ri;
                          const active = q.key === pageKey;
                          const a0 = Math.min(0.5, i * 0.03);
                          const prog = menuAnim.interpolate({ inputRange: [a0, a0 + 0.45], outputRange: [0, 1], extrapolateLeft: 'clamp' });
                          return (
                            <Animated.View
                              key={q.key}
                              style={{
                                marginBottom: 8,
                                marginRight: (i % 6) * 10,
                                opacity: prog.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
                                transform: [
                                  { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [40 + i * 6, 0] }) },
                                  { scale: prog.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
                                ],
                              }}
                            >
                              <Pressable onPress={() => popGo(q.key)} style={{ flexDirection: 'row', alignItems: 'center', maxWidth: MW - 80, minHeight: 46, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 23, backgroundColor: active ? ACCENT : C.rail, borderWidth: 1, borderColor: C.line }}>
                                <Ionicons name={q.icon} size={22} color={active ? C.onAccent : C.sub} />
                                <Text style={{ flexShrink: 1, marginLeft: 10, fontSize: 14, fontWeight: '700', color: active ? C.onAccent : C.text }}>{q.title}</Text>
                              </Pressable>
                            </Animated.View>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                  <Pressable onPress={() => setMenuOpen((o) => !o)} style={cornerTrigStyle}>
                    {trigIcon}
                  </Pressable>
                </>
              )}

              {menuOpen && lp === 'launcher' && (
                <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, padding: 20, paddingTop: 64 }, fx(24, 0.94)]} pointerEvents="box-none">
                  <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {popList.map((p) => popCell(p, 100, 92))}
                  </ScrollView>
                </Animated.View>
              )}
              {menuOpen && lp === 'bottom_sheet' && (
                <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '70%', zIndex: 60, backgroundColor: C.rail, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderBottomWidth: 0, borderColor: C.line, padding: 10 }, fx(320, 1)]}>
                  <Pressable onPress={() => setMenuOpen(false)} style={{ alignItems: 'center', paddingBottom: 6 }}>
                    <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.sub, opacity: 0.6 }} />
                  </Pressable>
                  <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {popList.map((p) => popCell(p, 92, 72))}
                  </ScrollView>
                </Animated.View>
              )}
              {menuOpen && lp === 'header_bar' && (
                <Animated.View style={[{ position: 'absolute', left: 8, top: 4, width: 250, maxHeight: '92%', zIndex: 60, backgroundColor: C.rail, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 6 }, fx(-14, 0.96)]}>
                  <ScrollView>
                    {popList.map((p) => {
                      const active = p.key === pageKey;
                      return (
                        <Pressable key={p.key} onPress={() => popGo(p.key)} style={{ flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: active ? ACCENT : 'transparent' }}>
                          <Ionicons name={p.icon} size={22} color={active ? C.onAccent : C.sub} />
                          <Text style={{ color: active ? C.onAccent : C.text, fontSize: 14, fontWeight: '600', marginLeft: 12 }} numberOfLines={1}>{p.title}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </Animated.View>
              )}
              {menuOpen && lp === 'carousel_strip' && (
                <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, justifyContent: 'center' }, fx(28, 0.96)]} pointerEvents="box-none">
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, alignItems: 'center' }}>
                    {popList.map((p) => {
                      const active = p.key === pageKey;
                      const cw = portrait ? 104 : Math.min(126, Math.max(96, Math.floor((MW - 48) / 5.5)));
                      const ch = portrait ? 124 : Math.min(136, Math.max(104, MH - 120));
                      return (
                        <Pressable key={p.key} onPress={() => popGo(p.key)} style={{ width: cw, height: ch, marginRight: 10, borderRadius: 20, backgroundColor: C.card, borderWidth: active ? 2 : 1, borderColor: active ? ACCENT : C.line, justifyContent: 'center', alignItems: 'center' }}>
                          <Ionicons name={p.icon} size={portrait ? 34 : 38} color={active ? ACCENT : C.sub} />
                          <Text style={{ color: C.title, fontSize: 12.5, fontWeight: '700', marginTop: 8, paddingHorizontal: 6 }} numberOfLines={1}>{p.title}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </Animated.View>
              )}
              {menuOpen && lp === 'control_center' && (
                <Animated.View style={[{ position: 'absolute', left: 10, top: 10, maxWidth: '95%', maxHeight: '95%', zIndex: 60, flexDirection: 'row', backgroundColor: C.rail, borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 10 }, fx(-30, 0.88)]}>
                  <ScrollView style={{ width: 276 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {popList.map((p) => popCell(p, 82, 66))}
                  </ScrollView>
                  <View style={{ width: 170, marginLeft: 8, padding: 8, justifyContent: 'center', alignItems: 'center', borderLeftWidth: 1, borderLeftColor: C.line }}>
                    <Text style={{ color: C.title, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{media.title}</Text>
                    <Text style={{ color: C.artist, fontSize: 12, marginTop: 2, marginBottom: 10 }} numberOfLines={1}>{media.artist}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <RoundBtn item={B('prev', 'Önceki', 'play-skip-back')} onAction={onAction} size={38} />
                      <RoundBtn item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }} onAction={onAction} size={46} primary style={{ marginHorizontal: 6 }} />
                      <RoundBtn item={B('next', 'Sonraki', 'play-skip-forward')} onAction={onAction} size={38} />
                    </View>
                    <Pressable onPress={() => navTo('prefs')} style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: C.key, borderWidth: 1, borderColor: C.line }}>
                      <Ionicons name="settings-outline" size={16} color={ACCENT} />
                      <Text style={{ color: C.text, fontSize: 13, fontWeight: '600', marginLeft: 6 }}>Ayarlar</Text>
                    </Pressable>
                  </View>
                </Animated.View>
              )}
            </>
          )}

          {scrubMenu && (
            <>
              <View
                {...scrubPan.panHandlers}
                onLayout={(e) => { scrubRef.current.h = e.nativeEvent.layout.height; }}
                style={{ position: 'absolute', right: 0, top: 24, bottom: showMini ? 90 : 24, width: 34, zIndex: 40, justifyContent: 'center' }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    right: 6,
                    top: 0,
                    bottom: 0,
                    width: scrubIdx !== null ? 14 : 10,
                    borderRadius: 7,
                    backgroundColor: C.rail,
                    borderWidth: 1,
                    borderColor: scrubIdx !== null ? ACCENT : C.line,
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 6,
                  }}
                >
                  {popList.map((q, i) => {
                    const isCur = q.key === pageKey;
                    const isHover = i === scrubIdx;
                    return (
                      <View
                        key={q.key}
                        style={{
                          width: isHover ? 8 : isCur ? 6 : 4,
                          height: isHover ? 8 : isCur ? 6 : 4,
                          borderRadius: 4,
                          backgroundColor: isHover || isCur ? ACCENT : C.sub,
                          opacity: isHover || isCur ? 1 : 0.65,
                        }}
                      />
                    );
                  })}
                </View>
              </View>
              {scrubIdx !== null && popList[scrubIdx] ? (
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    right: 46,
                    top: 0,
                    flexDirection: 'row',
                    alignItems: 'center',
                    height: 44,
                    paddingHorizontal: 14,
                    borderRadius: 22,
                    backgroundColor: C.rail,
                    borderWidth: 1.5,
                    borderColor: ACCENT,
                    zIndex: 45,
                    opacity: scrubBadge,
                    transform: [{ translateY: scrubY }, { scale: scrubBadge }],
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.35,
                    shadowRadius: 10,
                    elevation: 8,
                  }}
                >
                  <Ionicons name={popList[scrubIdx].icon} size={20} color={ACCENT} />
                  <Text style={{ color: C.title, fontSize: 14, fontWeight: '700', marginLeft: 9 }} numberOfLines={1}>
                    {popList[scrubIdx].title}
                  </Text>
                </Animated.View>
              ) : null}
            </>
          )}

          {undo && (
            <View
              style={{
                position: 'absolute',
                top: 8,
                alignSelf: 'center',
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 16,
                paddingRight: 6,
                height: 46,
                borderRadius: 23,
                backgroundColor: 'rgba(48,48,52,0.97)',
                borderWidth: 1,
                borderColor: C.line,
                zIndex: 40,
                maxWidth: '85%',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
                “{undo.label}” kaldırıldı
              </Text>
              <Pressable
                onPress={undoRemove}
                hitSlop={8}
                style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 12, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: ACCENT }}
              >
                <Ionicons name="arrow-undo" size={15} color={C.onAccent} />
                <Text style={{ color: C.onAccent, fontSize: 13, fontWeight: '700', marginLeft: 5 }}>Geri al</Text>
              </Pressable>
            </View>
          )}

          {showMini && (
            <View style={s.mini}>
              <Pressable style={s.miniInfo} onPress={() => goPage('media')}>
                {media.artwork ? (
                  <Image source={{ uri: media.artwork }} style={s.miniArt} />
                ) : (
                  <View style={[s.miniArt, s.artworkEmpty]}>
                    <Ionicons name={placeholderIcon(media, false)} size={40} color={ACCENT} />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={s.miniTitle} numberOfLines={1}>
                    {media.title}
                  </Text>
                  <Text style={s.miniArtist} numberOfLines={1}>
                    {media.artist}
                  </Text>
                </View>
              </Pressable>
              <RoundBtn item={B('prev', 'Önceki', 'play-skip-back')} onAction={onAction} size={46} />
              <RoundBtn
                item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                onAction={onAction}
                size={54}
                primary
                style={{ marginHorizontal: 6 }}
              />
              <RoundBtn item={B('next', 'Sonraki', 'play-skip-forward')} onAction={onAction} size={46} />
            </View>
          )}

          <View
            pointerEvents="none"
            style={[s.dot, { backgroundColor: connected ? C.green : RED }]}
            accessibilityLabel={connected ? 'PC bağlı' : 'Bağlantı yok'}
          />
        </View>

        {editor && (
          <TabEditor
            key={editor.id || 'new'}
            initial={editor}
            onSave={onSaveTab}
            onDelete={onDeleteTab}
            onClose={() => setEditor(null)}
          />
        )}

        {dimmed && (
          <Pressable
            onPress={() => { lastTouch.current = Date.now(); }}
            style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${settings.dim.level})`, zIndex: 50 }]}
          />
        )}

        {toast ? (
          <View style={s.toast} pointerEvents="none">
            <Text style={s.toastText}>{toast}</Text>
          </View>
        ) : null}

        {lyricsFullscreenVisible && (
          <Animated.View
            pointerEvents="auto"
            style={[
              StyleSheet.absoluteFill,
              {
                zIndex: 10000,
                elevation: 10000,
                backgroundColor: C.bg,
                opacity: lyricsFullscreenAnim,
                transform: [
                  {
                    scale: lyricsFullscreenAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.94, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {shape.pixel ? <PixelBackground /> : null}
              {shape.skin === 'spider' ? <SpiderBackground /> : null}
              {shape.skin === 'spider' ? <SpiderOverlay /> : null}
            </View>
            <View
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                borderRadius: 40,
                borderWidth: 1,
                borderColor: C.line,
                overflow: 'hidden',
              }}
            >
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, opacity: 0.9 }]} />
              <View style={StyleSheet.absoluteFill}>
                <LyricsBox
                  key={lyricKey}
                  lyrics={lyrics}
                  pos={lyricPos}
                  isPlaying={media.isPlaying}
                  trackKey={lyricKey}
                  fullscreen
                  bottomPadding={winW < 760 ? 205 : 130}
                  isLandscape={winW > winH}
                  onClose={closeLyricsFullscreen}
                />
              </View>
              <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>
                <View
                  pointerEvents="box-none"
                  style={{
                    position: 'absolute',
                    left: 12,
                    right: 12,
                    bottom: 12,
                    height: winW < 760 ? 170 : 96,
                    borderRadius: 26,
                    borderWidth: 1,
                    borderColor: C.line,
                    overflow: 'hidden',
                  }}
                >
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, opacity: 0.98 }]} />
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: 18,
                      right: winW < 760 ? 18 : undefined,
                      top: winW < 760 ? 8 : 13,
                      width: winW < 760 ? undefined : Math.min(220, Math.max(150, winW * 0.28)),
                      height: 70,
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                  >
                    {media.artwork ? (
                      <Image source={{ uri: media.artwork }} style={{ width: 70, height: 70, borderRadius: 10 }} />
                    ) : (
                      <View
                        style={{
                          width: 70,
                          height: 70,
                          borderRadius: 10,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: C.card,
                        }}
                      >
                        <Ionicons name={placeholderIcon(media, false)} size={24} color={ACCENT} />
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={{ color: C.title, fontSize: 20, fontWeight: '700' }} numberOfLines={1}>
                        {media.title}
                      </Text>
                      <Text style={{ color: C.sub, fontSize: 14, marginTop: 2 }} numberOfLines={1}>
                        {media.artist}
                      </Text>
                    </View>
                  </View>
                  <View
                    pointerEvents="box-none"
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: winW < 760 ? 8 : 0,
                      height: winW < 760 ? 74 : 96,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <RoundBtn item={B('prev', 'Önceki', 'play-skip-back')} onAction={onAction} size={50} style={{ marginHorizontal: 8 }} />
                    <RoundBtn
                      item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                      onAction={onAction}
                      size={70}
                      primary
                      style={{ marginHorizontal: 8 }}
                    />
                    <RoundBtn item={B('next', 'Sonraki', 'play-skip-forward')} onAction={onAction} size={50} style={{ marginHorizontal: 8 }} />
                  </View>
                </View>
              </View>
            </View>
          </Animated.View>
        )}

      </SafeAreaView>
    </>
  );
}

function makeStyles(base, tileH) {
  const { C, ACCENT, RED, railActive, tileOn, shape } = base;
  const font = fontOf(shape);
  const caps = shape.caps ? { textTransform: 'uppercase', letterSpacing: 0.4 } : null;
  const rowTiles = shape.tileLayout === 'row';
  const box = (r, o) => surface(base, r, o);
  const round = (r) => corners(shape, r);
  const railLook =
    shape.rail === 'float'
      ? { backgroundColor: C.rail, margin: 8, ...box(Math.min(shape.card, 30)) }
      : shape.rail === 'clear'
        ? { backgroundColor: 'transparent', borderLeftWidth: 1, borderLeftColor: C.line, borderStyle: 'solid' }
        : { backgroundColor: C.rail, borderLeftWidth: Math.max(1, shape.bw), borderLeftColor: C.line };
  const s = StyleSheet.create({
    container: { flex: 1, flexDirection: 'row-reverse', backgroundColor: C.bg },
    fill: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },

    rail: { width: RAIL_W, overflow: 'hidden', ...railLook },
    railContent: { paddingVertical: 15, paddingHorizontal: 10 },
    railItem: {
      height: 66,
      marginBottom: 6,
      ...round(Math.min(shape.tile, 22)),
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    railItemActive: { backgroundColor: shape.indicator === 'fill' ? ACCENT : railActive },
    railTop: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.line },
    railBottom: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, borderTopWidth: 1, borderTopColor: C.line },
    railIndicator:
      shape.indicator === 'bottom'
        ? { position: 'absolute', left: 18, right: 18, bottom: 0, height: 3, borderRadius: 2, backgroundColor: ACCENT }
        : { position: 'absolute', right: 0, top: 16, bottom: 16, width: 4, borderRadius: 2, backgroundColor: ACCENT },
    railLabel: { color: C.sub, fontSize: shape.font ? 10 : 11.5, fontWeight: '600', marginTop: 5, paddingHorizontal: 4, ...font, ...caps },
    railLabelActive: { color: shape.indicator === 'fill' ? C.onAccent : '#fff' },

    main: { flex: 1 },
    dot: { position: 'absolute', top: 4, left: 4, width: 8, height: 8, borderRadius: 4, zIndex: 40, elevation: 40 },
    content: { flex: 1 },
    contentPad: { paddingTop: 10 },

    grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: GRID_PAD - shape.gap / 2, paddingBottom: 12 },
    tile: {
      height: rowTiles ? Math.round(tileH * 0.7) : tileH,
      margin: shape.gap / 2,
      backgroundColor: C.key,
      ...box(shape.tile),
      overflow: 'hidden',
    },
    tileFill: {
      flex: 1,
      width: '100%',
      flexDirection: rowTiles ? 'row' : 'column',
      justifyContent: rowTiles ? 'flex-start' : 'center',
      alignItems: 'center',
      paddingHorizontal: rowTiles ? 10 : 0,
    },
    tileAccent: shape.pixel ? { backgroundColor: 'rgba(63,122,31,0.88)' } : shape.skin === 'spider' ? { backgroundColor: 'rgba(240,28,44,0.96)' } : { backgroundColor: ACCENT, borderColor: ACCENT },
    tileDanger: shape.pixel ? { backgroundColor: 'rgba(138,28,20,0.88)' } : shape.skin === 'spider' ? { backgroundColor: 'rgba(10,3,8,0.94)' } : { backgroundColor: 'rgba(255,69,58,0.10)', borderColor: 'rgba(255,69,58,0.55)' },
    tileIcon: {
      width: rowTiles ? 40 : tileH < 100 ? 44 : 50,
      height: rowTiles ? 40 : tileH < 100 ? 44 : 50,
      borderRadius: (rowTiles ? 40 : tileH < 100 ? 44 : 50) * shape.icon,
      justifyContent: 'center',
      alignItems: 'center',
    },
    tileLabel: {
      color: '#e5e5ea',
      fontSize: shape.font || shape.caps ? 11 : 12.5,
      fontWeight: '600',
      marginTop: rowTiles ? 0 : 8,
      paddingHorizontal: 6,
      textAlign: rowTiles ? 'left' : 'center',
      flexShrink: 1,
      ...font,
      ...caps,
    },
    repeatDot: { position: 'absolute', top: 8, right: 8, width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
    emptyText: { color: C.dim, fontSize: 13, padding: 16, ...font },

    round: {
      backgroundColor: C.keyHi,
      borderWidth: Math.min(shape.bw, 2),
      borderColor: C.line,
      overflow: 'hidden',
      marginHorizontal: 6,
    },
    roundPrimary: { backgroundColor: ACCENT, borderColor: ACCENT },

    nowPlaying: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 20,
    },
    mediaPage: {
      flex: 1,
      position: 'relative',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginHorizontal: 10,
      marginVertical: 10,
      backgroundColor: C.card,
      ...box(Math.min(shape.card, 30)),
    },
    artCol: { width: 250, alignItems: 'center', justifyContent: 'center' },
    lyricsBox: { height: LYRICS_H, width: '100%', justifyContent: 'center', alignItems: 'center', marginTop: 20, paddingHorizontal: 0 },
    lyricHint: { height: LYRICS_H, width: '100%', color: C.dim, fontSize: 13, textAlign: 'center', textAlignVertical: 'center', marginTop: 10, lineHeight: LYRICS_H },
    lyricSide: { color: C.sub, fontSize: 10, opacity: 0.5, textAlign: 'center', width: '100%', ...font },
    lyricCur: { color: C.text, fontSize: 20, fontWeight: '800', textAlign: 'center', marginVertical: 5, width: '100%', ...font },
    artworkContainer: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.35,
      shadowRadius: 20,
      elevation: 10,
    },
    artwork: { width: 280, height: 280, ...round(Math.min(shape.card, 40)), backgroundColor: '#1c1c1e' },
    artworkEmpty: { justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.line },
    npInfo: { flex: 1, marginLeft: 40, justifyContent: 'center' },
    npInfoCol: { flex: 0, marginLeft: 0, marginTop: 24, alignSelf: 'stretch' },
    nowPlayingCol: { flexDirection: 'column', justifyContent: 'center', paddingHorizontal: 12 },
    trackTitle: { color: C.title, fontSize: shape.font ? 28 : 34, fontWeight: '800', letterSpacing: 0.5, marginBottom: 6, ...font },
    trackArtist: { color: C.sub, fontSize: shape.font ? 18 : 22, fontWeight: '500', opacity: 0.9, ...font },
    progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
    progressTouch: { flex: 1, height: TOUCH_H, justifyContent: 'center', marginHorizontal: 8 },
    progressBg: { height: shape.track, borderRadius: shape.card === 0 ? 0 : shape.track / 2, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
    progressFill: { height: '100%', backgroundColor: ACCENT, borderRadius: 3 },
    thumb: {
      position: 'absolute',
      left: 0,
      top: (TOUCH_H - THUMB) / 2,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB * shape.btn,
      backgroundColor: '#fff',
      borderWidth: 2,
      borderColor: ACCENT,
    },
    timeSmall: { color: C.sub, fontSize: 12.5, minWidth: 34, textAlign: 'center', fontVariant: ['tabular-nums'] },
    npControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 10, marginBottom: 30 },
    npBtn: { backgroundColor: 'transparent', borderWidth: 0 },
    npBtnPrimary: {
      backgroundColor: ACCENT,
      borderColor: ACCENT,
      marginHorizontal: 24,
      shadowColor: ACCENT,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.5,
      shadowRadius: 10,
      elevation: 6,
    },

    volCol: {
      alignItems: 'center',
      alignSelf: 'stretch',
      paddingVertical: 14,
      paddingHorizontal: 10,
      backgroundColor: C.card,
      ...box(Math.min(shape.card, 20)),
      marginRight: 20,
      justifyContent: 'space-between',
    },
    volRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      paddingVertical: 8,
      paddingHorizontal: 14,
      backgroundColor: C.card,
      ...box(Math.min(shape.card, 20)),
    },
    volTrackTouchHor: { flex: 1, height: 36, justifyContent: 'center' },
    volTrackBgHor: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
    volTrackFillHor: { height: '100%', backgroundColor: ACCENT, borderRadius: 3 },
    volThumbHor: {
      position: 'absolute',
      left: 0,
      top: 8,
      width: 20,
      height: 20,
      borderRadius: 20 * shape.btn,
      backgroundColor: '#fff',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
      elevation: 3,
    },
    volTrackTouchVert: {
      flex: 1,
      width: 36,
      minHeight: 220,
      alignItems: 'center',
      justifyContent: 'flex-start',
      position: 'relative',
    },
    volTrackBgVert: {
      width: 6,
      height: '100%',
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.1)',
      overflow: 'hidden',
      justifyContent: 'flex-end',
      position: 'absolute',
      left: (36 - 6) / 2,
      top: 0,
      bottom: 0,
    },
    volTrackFillVert: {
      width: '100%',
      backgroundColor: ACCENT,
      borderRadius: 3,
      position: 'absolute',
      bottom: 0,
    },
    volThumbVert: {
      position: 'absolute',
      width: 20,
      height: 20,
      borderRadius: 20 * shape.btn,
      backgroundColor: '#fff',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
      elevation: 3,
      left: (36 - 20) / 2,
      top: 0,
    },

    mini: {
      height: 70,
      marginHorizontal: GRID_PAD,
      marginBottom: 5,
      paddingLeft: 12,
      paddingRight: 12,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.card,
      ...box(Math.min(shape.tile, 24)),
    },
    miniInfo: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    miniArt: { width: 56, height: 56, ...round(Math.min(shape.tile, 16)), backgroundColor: '#1c1c1e' },
    miniTitle: { color: C.text, fontSize: shape.font ? 17 : 20, fontWeight: '700', ...font },
    miniArtist: { color: C.sub, fontSize: shape.font ? 13 : 15, marginTop: 1, ...font },

    timer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: GRID_PAD,
      marginBottom: 12,
      padding: 18,
      backgroundColor: C.card,
      ...box(Math.min(shape.card, 28)),
    },
    timerLeft: { flex: 1 },
    timerText: { color: C.text, fontSize: 58, fontWeight: '200', fontVariant: ['tabular-nums'], ...font },
    timerSub: { color: C.sub, fontSize: 12, marginTop: 2, ...font },
    timerBtns: { alignItems: 'center', marginLeft: 12 },
    modeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
      paddingHorizontal: 18,
      marginRight: 10,
      ...round(Math.min(shape.tile, 22)),
      backgroundColor: 'rgba(255,255,255,0.07)',
    },
    modeChipActive: { backgroundColor: ACCENT },
    modeChipText: { color: C.sub, fontSize: 14, fontWeight: '600', marginLeft: 6, ...font },

    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 52,
      marginHorizontal: GRID_PAD,
      marginBottom: 6,
      paddingHorizontal: 14,
      backgroundColor: C.key,
      ...box(Math.min(shape.tile, 24)),
    },
    searchInput: { flex: 1, color: C.text, fontSize: 16, marginLeft: 10, paddingVertical: 0, ...font },
    sectionLabel: {
      color: C.sub,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      marginHorizontal: GRID_PAD + 4,
      marginTop: 6,
      marginBottom: 2,
    },

    toast: {
      position: 'absolute',
      bottom: 92,
      alignSelf: 'center',
      backgroundColor: 'rgba(48,48,52,0.97)',
      paddingHorizontal: 18,
      paddingVertical: 10,
      ...round(Math.min(shape.tile, 20)),
      borderWidth: 1,
      borderColor: C.line,
      maxWidth: '70%',
    },
    toastText: { color: '#fff', fontSize: 13, fontWeight: '500', textAlign: 'center', ...font },
  });

  const ed = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
    head: { flexDirection: 'row', alignItems: 'center' },
    inputWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      height: 48,
      ...round(Math.min(shape.tile, 18)),
      backgroundColor: C.key,
      paddingHorizontal: 12,
      marginRight: 8,
    },
    input: { flex: 1, color: '#fff', fontSize: 15, marginLeft: 8, paddingVertical: 0 },
    hBtn: {
      height: 48,
      paddingHorizontal: 20,
      ...round(Math.min(shape.tile, 18)),
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 6,
      backgroundColor: C.keyHi,
    },
    hBtnPrimary: { backgroundColor: ACCENT },
    hBtnDanger: { backgroundColor: 'rgba(255,69,58,0.2)' },
    hText: { color: '#fff', fontSize: 14.5, fontWeight: '700' },
    catRow: { paddingVertical: 10, alignItems: 'center' },
    cat: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 42,
      paddingHorizontal: 16,
      marginRight: 8,
      ...round(Math.min(shape.tile, 16)),
      backgroundColor: 'rgba(255,255,255,0.07)',
    },
    catActive: { backgroundColor: ACCENT },
    catText: { color: C.sub, fontSize: 13.5, fontWeight: '600', marginLeft: 6 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 10 },
    tile: {
      width: 116,
      height: 88,
      margin: 4,
      ...round(Math.min(shape.tile, 22)),
      backgroundColor: C.key,
      borderWidth: 1.5,
      borderColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    tileOn: { borderColor: ACCENT, backgroundColor: tileOn },
    tileLabel: { color: '#d1d1d6', fontSize: 12, marginTop: 5 },
    badge: {
      position: 'absolute',
      top: 4,
      right: 4,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: ACCENT,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    badgeText: { color: C.onAccent, fontSize: 10, fontWeight: '800' },
    arrows: { position: 'absolute', bottom: 2, left: 2, right: 2, flexDirection: 'row', justifyContent: 'space-between' },
    arrow: { width: 28, height: 22, justifyContent: 'center', alignItems: 'center' },
  });

  return { s, ed };
}

export default function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const loadedRef = useRef(false);
  const saveTimer = useRef(null);

  useEffect(() => {
    let alive = true;
    let t;
    const load = async () => {
      try {
        const r = await fetch(api('/settings'));
        const d = await r.json();
        if (!alive) return;
        if ('settings' in d) {
          const merged = mergeSettings(d.settings);
          settingsRef.current = merged;
          setSettings(merged);
          loadedRef.current = true;
          setSettingsLoaded(true);
          return;
        }
      } catch (e) { }
      if (alive) t = setTimeout(load, 2000);
    };
    load();
    return () => {
      alive = false;
      clearTimeout(t);
      clearTimeout(saveTimer.current);
    };
  }, []);

  const persist = useCallback((next) => {
    if (!loadedRef.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      fetch(api('/settings'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: next }),
      }).catch(() => { });
    }, 700);
  }, []);

  const updateSettings = useCallback(
    (fn) => {
      const next = mergeSettings(fn(settingsRef.current));
      settingsRef.current = next;
      setSettings(next);
      persist(next);
    },
    [persist]
  );

  const resetSettings = useCallback(() => updateSettings(() => DEFAULT_SETTINGS), [updateSettings]);

  const scheme = useColorScheme();
  const base = useMemo(() => buildTheme(settings.theme, settings.customAccent, scheme), [settings.theme, settings.customAccent, scheme]);
  const tileH = { compact: 92, normal: 108, large: 128 }[settings.ui.tileSize] || 108;
  const theme = useMemo(() => ({ ...base, ...makeStyles(base, tileH) }), [base, tileH]);

  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaProvider>
        <AppInner
          settings={settings}
          updateSettings={updateSettings}
          resetSettings={resetSettings}
          settingsLoaded={settingsLoaded}
        />
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}