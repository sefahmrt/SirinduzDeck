import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  StatusBar,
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
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons, MaterialCommunityIcons, Feather, FontAwesome5 } from '@expo/vector-icons';

// Kapak yokken gösterilecek simge: tarayıcıysa tarayıcı logosu, video ise film, aksi halde müzik
function placeholderIcon(media, big) {
  const src = media.source || '';
  if (src === 'Google Chrome') return 'logo-chrome';
  if (src === 'Microsoft Edge') return 'logo-edge';
  if (src === 'Firefox') return 'logo-firefox';
  if (media.kind === 'video') return 'film-outline';
  return big ? 'musical-notes' : 'musical-note';
}
import { ThemeContext, buildTheme, useTheme, surface, corners, fontOf } from './theme';
import { DEFAULT_SETTINGS, mergeSettings, PERF_WIDGETS } from './settings';
import { pushHistory } from './metrics';
import Home from './Home';
import SettingsPage from './SettingsPage';

const SERVER = process.env.EXPO_PUBLIC_SERVER_URL || 'http://172.20.10.3:3000';
const TOKEN = '';
const SCROLL_UP = 1;

const NEUTRAL_ICON_BG = 'rgba(255,255,255,0.07)';
const RAIL_W = 90;
const GRID_PAD = 12;
const THUMB = 20;
const TOUCH_H = 44;
const LYRICS_H = 120; // kapak resminin altındaki söz alanı

const pad = (n) => String(n).padStart(2, '0');
const fmt = (s) => {
  if (!s || s < 0 || !isFinite(s)) return '0:00';
  return `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
};
const fmtHMS = (s) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(t % 60)}` : `${pad(m)}:${pad(t % 60)}`;
};

const api = (path) =>
  `${SERVER}${path}${TOKEN ? (path.includes('?') ? '&' : '?') + 't=' + encodeURIComponent(TOKEN) : ''}`;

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

function usePress(item, onAction) {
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
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 50, bounciness: 0 }).start();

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
  const { scale, handlers } = usePress(item, onAction);
  const tint = tintOf(item, RED, C.text);
  const hasTint = item.danger || item.color;
  return (
    <Animated.View
      style={[
        s.tile,
        { width, transform: [{ scale }] },
        item.accent && s.tileAccent,
        item.danger && s.tileDanger,
      ]}
    >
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

function RoundBtn({ item, onAction, size = 48, primary = false, style }) {
  const { C, RED, s, shape } = useTheme();
  const { scale, handlers } = usePress(item, onAction);
  const tint = tintOf(item, RED, C.text);
  return (
    <Animated.View
      style={[
        s.round,
        { width: size, height: size, borderRadius: size * shape.btn, transform: [{ scale }] },
        primary && s.roundPrimary,
        style,
      ]}
    >
      <Pressable style={s.fill} {...handlers} hitSlop={6}>
        <Icon item={item} size={Math.round(size * 0.45)} color={primary ? C.onAccent : tint} />
      </Pressable>
    </Animated.View>
  );
}

function Grid({ items, onAction, tileW, footer, emptyText }) {
  const { s } = useTheme();
  return (
    <ScrollView
      contentContainerStyle={s.grid}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {items.map((it) => (
        <Tile key={it.id} item={it} onAction={onAction} width={tileW} />
      ))}
      {footer ? <Tile item={footer} onAction={() => { }} width={tileW} /> : null}
      {items.length === 0 && emptyText ? <Text style={s.emptyText}>{emptyText}</Text> : null}
    </ScrollView>
  );
}

const VolumeSlider = React.memo(function VolumeSlider() {
  const { C, ACCENT, s } = useTheme();
  const [height, setHeight] = useState(180);
  const [vol, setVol] = useState(50);
  const p = useRef(new Animated.Value(0.5)).current;
  const heightRef = useRef(180);
  heightRef.current = height;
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

  // PC'den ses seviyesini çeken döngü (Sürüklerken ASLA araya girmez)
  useEffect(() => {
    let alive = true;
    let t;
    const poll = async () => {
      try {
        // Eğer kullanıcı şu an parmağıyla sürüklüyorsa veya son gönderimden hemen sonraki koruma süresindeysek polling'i atla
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
    holdUntil.current = Date.now() + 1000; // Bıraktıktan hemen sonra 1 saniye PC'den veri çekmeyi ertele
    if (lastV.current >= 0) send(lastV.current);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        dragging.current = true; // Sürükleme başladı, PC'den veri çekimi kilitlendi
        const startY = evt.nativeEvent.locationY;
        const h = heightRef.current || 180;
        const t = Math.max(0, Math.min(1, 1 - startY / h));
        p.setValue(t);
        const v = Math.round(t * 100);
        setVol(v);
        sendVol(v);
        pan.startY = startY;
      },
      onPanResponderMove: (evt, g) => {
        dragging.current = true; // Sürükleme devam ediyor
        const h = heightRef.current || 180;
        const currentY = pan.startY + g.dy;
        const t = Math.max(0, Math.min(1, 1 - currentY / h));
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
      supportedOrientations={['landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <View style={ed.screen}>
        <View style={ed.head}>
          <View style={ed.inputWrap}>
            <Ionicons name="star-outline" size={16} color={C.sub} />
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
          <Pressable style={[ed.hBtn, ed.hBtnPrimary]} onPress={() => onSave(title.trim() || 'Yeni Sekme', ids)}>
            <Text style={[ed.hText, { color: C.onAccent }]}>Kaydet</Text>
          </Pressable>
        </View>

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
      </View>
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

// Çalan şarkının sözleri: önceki / şimdiki / sonraki satır (kapak resminin altında).
// Uzun satırlar kesilmez: gerekirse yazı küçülerek tamamı sığdırılır.
const LyricsBox = React.memo(function LyricsBox({ lyrics, pos }) {
  const { s } = useTheme();
  if (!lyrics || lyrics.status !== 'ok' || !lyrics.lines.length) return null;
  const lines = lyrics.lines;
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t <= pos + 0.25) idx = i;
    else break;
  }
  const show = (i) => (i >= 0 && i < lines.length ? lines[i].text || '♪' : ' ');
  return (
    <View style={s.lyricsBox}>
      <Text style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx - 1)}</Text>
      <Text style={s.lyricCur} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6}>{idx < 0 ? '♪' : show(idx)}</Text>
      <Text style={s.lyricSide} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{show(idx + 1)}</Text>
    </View>
  );
});

function AppInner({ settings, updateSettings, resetSettings, settingsLoaded }) {
  const { C, ACCENT, RED, s, shape } = useTheme();
  const [pageKey, setPageKey] = useState('home');
  const navigated = useRef(false);
  const lastTouch = useRef(Date.now());
  const [hist, setHist] = useState({});
  const [perfState, setPerfState] = useState({ data: null, missing: false });
  const hapticsRef = useRef(true);
  hapticsRef.current = settings.ui.haptics;
  const [now, setNow] = useState(Date.now());
  const [connected, setConnected] = useState(false);
  const [stats, setStats] = useState(null);
  const [toast, setToast] = useState(null);
  const [contentW, setContentW] = useState(0);
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState([]);
  const toastTimer = useRef(null);
  const playHoldUntil = useRef(0);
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
  }, []);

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
  const openEditTab = (tab) => setEditor({ id: tab.id, title: tab.title, items: tab.items });

  const onSaveTab = (title, items) => {
    if (editor.id) {
      saveTabs(customTabs.map((t) => (t.id === editor.id ? { ...t, title, items } : t)));
    } else {
      const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      saveTabs([...customTabs, { id, title, items }]);
      goPage(id);
    }
    setEditor(null);
  };
  const onDeleteTab = () => {
    saveTabs(customTabs.filter((t) => t.id !== editor.id));
    setPageKey('home');
    setEditor(null);
  };

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => { });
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
  }, []);

  // Ayrıntılı performans verisi yalnızca ana ekranda onu kullanan bir widget varken istenir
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

  const hasTrack = media.title !== 'Medya Bekleniyor...' && media.title !== 'Medya Çalmıyor';

  const [lyrics, setLyrics] = useState(null);
  const [npH, setNpH] = useState(0);
  const lyrAnim = useRef(new Animated.Value(0)).current;
  const lyricKey = hasTrack ? `${media.title}|${media.artist}|${Math.round((media.duration || 0) / 5)}` : '';
  useEffect(() => {
    if (pageKey !== 'media' || !lyricKey) return;
    if (lyrics && lyrics.key === lyricKey && (lyrics.status === 'ok' || lyrics.status === 'none')) return; // zaten arandı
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

  const allPages = useMemo(
    () => [
      { key: 'home', title: 'Ana Sayfa', icon: 'home' },
      { key: 'prefs', title: 'Ayarlar', icon: 'settings' },
      ...PAGES,
      ...customTabs.map((t) => ({
        key: t.id,
        title: t.title || 'Sekme',
        icon: 'star-outline',
        custom: true,
        tab: t,
        items: t.items.map((id) => ALL_ITEMS[id]).filter(Boolean),
      })),
    ],
    [customTabs]
  );
  const page = allPages.find((p) => p.key === pageKey) || allPages[0];
  const railPages = allPages.filter((p) => p.key !== 'home' && p.key !== 'prefs');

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
  const railFg = (active) => (!active ? C.sub : shape.indicator === 'fill' ? C.onAccent : ACCENT);
  const showIndicator = shape.indicator === 'side' || shape.indicator === 'bottom';
  const showMini = pageKey !== 'media' && hasTrack && !(pageKey === 'home' && !widgetsHidden.includes('media'));
  const idleMs = now - lastTouch.current;
  const dimmed = pageKey === 'home' && settings.dim.after > 0 && idleMs > settings.dim.after * 60000;

  const avail = Math.max(contentW, 560) - GRID_PAD * 2;
  const rowTiles = shape.tileLayout === 'row';
  const minTile = ({ compact: 116, normal: 132, large: 156 }[settings.ui.tileSize] || 132) + (rowTiles ? 36 : 0);
  const cols = Math.max(3, Math.floor(avail / minTile));
  const tileW = Math.floor((avail - cols * shape.gap) / cols);

  const artFull = Math.max(120, Math.min(280, (npH || 330) - 40));
  const artSmall = Math.max(100, Math.min(artFull, (npH || 330) - 40 - LYRICS_H - 10));
  const artSize = lyrAnim.interpolate({ inputRange: [0, 1], outputRange: [artFull, artSmall] });
  const lyricsH = lyrAnim.interpolate({ inputRange: [0, 1], outputRange: [0, LYRICS_H + 10] });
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
          serverUrl={SERVER}
          apiUrl={api}
          onResetAll={resetSettings}
          showToast={showToast}
        />
      );
    }

    if (pageKey === 'media') {
      return (
        <View style={s.mediaPage}>
          <View style={s.nowPlaying} onLayout={(e) => setNpH(e.nativeEvent.layout.height)}>
            {/* Dikey ses kaydırıcısı sayfanın en soluna alındı */}
            <VolumeSlider />

            <View style={s.artCol}>
              <Animated.View style={[s.artworkContainer, { width: artSize, height: artSize }]}>
                {media.artwork ? (
                  <Animated.Image source={{ uri: media.artwork }} style={[s.artwork, { width: artSize, height: artSize }]} />
                ) : (
                  <Animated.View style={[s.artwork, s.artworkEmpty, { width: artSize, height: artSize }]}>
                    <Ionicons name={placeholderIcon(media, true)} size={110} color={ACCENT} />
                  </Animated.View>
                )}
              </Animated.View>
              <Animated.View style={{ height: lyricsH, opacity: lyrAnim, overflow: 'hidden', width: '100%' }}>
                {hasLyrics ? <LyricsBox lyrics={lyrics} pos={lyricPos} /> : null}
              </Animated.View>
            </View>

            <View style={s.npInfo}>
              <Text style={s.trackTitle} numberOfLines={1}>
                {media.title}
              </Text>
              <Text style={s.trackArtist} numberOfLines={1}>
                {media.artist}
              </Text>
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
              <View style={s.npControls}>
                <RoundBtn item={B('prev', 'Önceki', 'play-back')} onAction={onAction} size={64} style={s.npBtn} />
                <RoundBtn
                  item={{ ...B('play_pause', 'Oynat', media.isPlaying ? 'pause' : 'play'), run: togglePlay }}
                  onAction={onAction}
                  size={84}
                  primary
                  style={s.npBtnPrimary}
                />
                <RoundBtn item={B('next', 'Sonraki', 'play-forward')} onAction={onAction} size={64} style={s.npBtn} />
              </View>
            </View>
          </View>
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
        />
      );
    }

    return <Grid key={pageKey} items={page.items} onAction={onAction} tileW={tileW} />;
  };

  return (
    <>
      <SafeAreaView style={s.container} edges={['top', 'bottom', 'left']} onTouchStart={() => { lastTouch.current = Date.now(); }}>
        <StatusBar hidden />

        <View style={s.rail}>
          <View style={s.railTop}>
            <Pressable
              onPress={() => goPage('home')}
              style={[s.railItem, pageKey === 'home' && s.railItemActive, { marginBottom: 0 }]}
            >
              {pageKey === 'home' && showIndicator && <View style={s.railIndicator} />}
              <Ionicons name={pageKey === 'home' ? 'home' : 'home-outline'} size={27} color={railFg(pageKey === 'home')} />
              {settings.ui.railLabels && (
                <Text style={[s.railLabel, pageKey === 'home' && s.railLabelActive]} numberOfLines={1}>
                  Ana Sayfa
                </Text>
              )}
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.railContent}>
            {railPages.map((p) => {
              const active = p.key === pageKey;
              return (
                <Pressable
                  key={p.key}
                  onPress={() => goPage(p.key)}
                  onLongPress={p.custom ? () => openEditTab(p.tab) : undefined}
                  style={[s.railItem, active && s.railItemActive]}
                >
                  {active && showIndicator && <View style={s.railIndicator} />}
                  <Ionicons name={p.icon} size={26} color={railFg(active)} />
                  {settings.ui.railLabels && (
                    <Text style={[s.railLabel, active && s.railLabelActive]} numberOfLines={1}>
                      {p.title}
                    </Text>
                  )}
                </Pressable>
              );
            })}
            <Pressable onPress={openNewTab} style={s.railItem}>
              <Ionicons name="add-circle-outline" size={26} color={C.sub} />
              {settings.ui.railLabels && <Text style={s.railLabel}>Yeni</Text>}
            </Pressable>
          </ScrollView>

          <View style={s.railBottom}>
            <Pressable
              onPress={() => goPage('prefs')}
              style={[s.railItem, pageKey === 'prefs' && s.railItemActive, { marginBottom: 0 }]}
            >
              {pageKey === 'prefs' && showIndicator && <View style={s.railIndicator} />}
              <Ionicons name={pageKey === 'prefs' ? 'settings' : 'settings-outline'} size={26} color={railFg(pageKey === 'prefs')} />
              {settings.ui.railLabels && (
                <Text style={[s.railLabel, pageKey === 'prefs' && s.railLabelActive]} numberOfLines={1}>
                  Ayarlar
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        <View style={s.main} onLayout={(e) => setContentW(e.nativeEvent.layout.width)}>
          <View style={[s.content, pageKey !== 'home' && s.contentPad]}>{renderContent()}</View>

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

          {/* Bağlantı durumu: yeşil = PC çalışıyor, kırmızı = bağlantı yok */}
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
  // Menü görünümü: düz çubuk, yüzen panel ya da şeffaf
  const railLook =
    shape.rail === 'float'
      ? { backgroundColor: C.rail, margin: 8, ...box(Math.min(shape.card, 30)) }
      : shape.rail === 'clear'
        ? { backgroundColor: 'transparent', borderLeftWidth: 1, borderLeftColor: C.line, borderStyle: 'solid' }
        : { backgroundColor: C.rail, borderLeftWidth: Math.max(1, shape.bw), borderLeftColor: C.line };
  const s = StyleSheet.create({
    container: { flex: 1, flexDirection: 'row-reverse', backgroundColor: C.bg,},
    fill: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center'},

    rail: { width: RAIL_W, overflow: 'hidden', ...railLook },
    railContent: { paddingVertical: 8, paddingHorizontal: 10 },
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
    tileAccent: { backgroundColor: ACCENT, borderColor: ACCENT },
    tileDanger: { backgroundColor: 'rgba(255,69,58,0.10)', borderColor: 'rgba(255,69,58,0.55)' },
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

    /* -- Yenilenmiş Şimdi Çalıyor Düzeni -- */
    nowPlaying: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 20,
    },
    mediaPage: { 
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginHorizontal: 10,
      marginVertical: 10,
      backgroundColor: C.card, // Tema uyumlu renk
      ...box(Math.min(shape.card, 30)),
    },
    artCol: { width: 250, alignItems: 'center', justifyContent: 'center' },
    lyricsBox: { height: LYRICS_H, width: '100%', justifyContent: 'center', alignItems: 'center', marginTop: 10, paddingHorizontal: 4 },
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

    /* -- Yeni Ses Sürgüsü -- */
    /* -- Dikey Ses Sürgüsü Stilleri -- */
    volCol: {
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 10,
      backgroundColor: C.card,
      ...box(Math.min(shape.card, 20)),
      marginRight: 20,
      justifyContent: 'center',
    },
    volTrackTouchVert: { 
      width: 36, 
      height: 180, 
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

  const base = useMemo(() => buildTheme(settings.theme, settings.customAccent), [settings.theme, settings.customAccent]);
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