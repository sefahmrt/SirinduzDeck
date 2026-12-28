(function () {
  const NODE_W = 218;
  const HEADER_H = 30;
  const SUB_H = 25;
  const PINS_PAD_TOP = 4;
  const PIN_ROW_H = 28;
  const PIN_BASE_Y = HEADER_H + SUB_H + PINS_PAD_TOP + PIN_ROW_H / 2;
  const PIN_EDGE_X = 16;
  const MIN_ZOOM = 0.35;
  const MAX_ZOOM = 2.0;

  const MACRO_COLORS = [
    '#3b82f6', '#06b6d4', '#10b981', '#f97316',
    '#ef4444', '#8b5cf6', '#ec4899', '#eab308',
  ];

  const MACRO_ICONS = [
    { id: 'git-network-outline', glyph: '⑂', label: 'Akış' },
    { id: 'flash-outline', glyph: '⚡', label: 'Hızlı' },
    { id: 'game-controller-outline', glyph: '🎮', label: 'Oyun' },
    { id: 'rocket-outline', glyph: '🚀', label: 'Roket' },
    { id: 'repeat-outline', glyph: '↻', label: 'Döngü' },
    { id: 'keypad-outline', glyph: '⌨', label: 'Klavye' },
    { id: 'radio-button-on-outline', glyph: '◎', label: 'Tık' },
    { id: 'terminal-outline', glyph: '>_', label: 'Terminal' },
    { id: 'musical-notes-outline', glyph: '♪', label: 'Medya' },
    { id: 'desktop-outline', glyph: '🖥', label: 'Sistem' },
    { id: 'sparkles-outline', glyph: '✦', label: 'Şablon' },
    { id: 'flame-outline', glyph: '🔥', label: 'Ateş' },
    { id: 'construct-outline', glyph: '⚙', label: 'Araç' },
    { id: 'play-circle-outline', glyph: '▶', label: 'Başlat' },
    { id: 'layers-outline', glyph: '⧉', label: 'Katman' },
    { id: 'shield-checkmark-outline', glyph: '🛡', label: 'Kalkan' },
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
    'Ctrl+C', 'Ctrl+V', 'Ctrl+S', 'Ctrl+Shift+S',
    'Alt+Tab', 'Win+D', 'Alt+F4', 'Enter',
    'Space', 'Esc', 'Tab', 'F5', 'F11',
  ];

  const HOLD_KEY_PRESETS = ['Shift', 'Ctrl', 'Alt', 'W', 'A', 'S', 'D', 'Space', 'Enter', 'F5'];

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
      group: 'Özel & Düzenleyici Tuşlar',
      items: [
        { key: 'Space', vk: 0x20, label: 'Space (Boşluk)' },
        { key: 'Enter', vk: 0x0D, label: 'Enter' },
        { key: 'Esc', vk: 0x1B, label: 'Esc' },
        { key: 'Tab', vk: 0x09, label: 'Tab' },
        { key: 'Shift', vk: 0x10, label: 'Shift (Sol / Sağ)' },
        { key: 'LShift', vk: 0xA0, label: 'Sol Shift (LShift)' },
        { key: 'RShift', vk: 0xA1, label: 'Sağ Shift (RShift)' },
        { key: 'Ctrl', vk: 0x11, label: 'Ctrl (Sol / Sağ)' },
        { key: 'LCtrl', vk: 0xA2, label: 'Sol Ctrl (LCtrl)' },
        { key: 'RCtrl', vk: 0xA3, label: 'Sağ Ctrl (RCtrl)' },
        { key: 'Alt', vk: 0x12, label: 'Alt (Sol / Sağ)' },
        { key: 'LAlt', vk: 0xA4, label: 'Sol Alt (LAlt)' },
        { key: 'RAlt', vk: 0xA5, label: 'Sağ Alt (RAlt)' },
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
      group: 'Fonksiyon Tuşları (F1–F24)',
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

  const FALLBACK_CATALOG = [
    { id: 'play_pause', label: 'Oynat / Duraklat', group: 'Medya' },
    { id: 'next', label: 'Sonraki Parça', group: 'Medya' },
    { id: 'prev', label: 'Önceki Parça', group: 'Medya' },
    { id: 'media_stop', label: 'Medyayı Durdur', group: 'Medya' },
    { id: 'tool_mute', label: 'Sesi Kapat / Aç', group: 'Ses' },
    { id: 'vol_up5', label: 'Sesi Artır', group: 'Ses' },
    { id: 'vol_down5', label: 'Sesi Azalt', group: 'Ses' },
    { id: 'show_desktop', label: 'Masaüstünü Göster', group: 'Windows' },
    { id: 'alt_tab', label: 'Pencere Değiştir', group: 'Windows' },
    { id: 'task_view', label: 'Görev Görünümü', group: 'Windows' },
    { id: 'tool_shot', label: 'Ekran Alıntısı', group: 'Araçlar' },
    { id: 'shot_save', label: 'Ekran Görüntüsü Kaydet', group: 'Araçlar' },
    { id: 'copy', label: 'Kopyala', group: 'Düzenle' },
    { id: 'paste', label: 'Yapıştır', group: 'Düzenle' },
    { id: 'lock', label: 'PC Kilitle', group: 'Güç' },
    { id: 'sleep', label: 'Uyku Modu', group: 'Güç' },
    { id: 'monitor_off', label: 'Ekranı Kapat', group: 'Güç' },
    { id: 'app_taskmgr', label: 'Görev Yöneticisi', group: 'Uygulamalar' },
    { id: 'app_explorer', label: 'Dosya Gezgini', group: 'Uygulamalar' },
    { id: 'app_terminal', label: 'Terminal', group: 'Uygulamalar' },
  ];

  const NODE_CATEGORIES = [
    { key: 'flow', title: 'Akış Kontrolü & Mantık', color: '#6b38b8' },
    { key: 'controls', title: 'Kontroller & Sistem', color: '#b85014' },
    { key: 'mouse', title: 'Fare Eylemleri', color: '#0e7490' },
    { key: 'keyboard', title: 'Klavye & Pano', color: '#1c5da8' },
    { key: 'window_net', title: 'Pencere, Uygulama & Ağ', color: '#1b7a4b' },
  ];

  const NODE_DEFS = {
    start: {
      type: 'start', category: 'flow', title: 'Event Başlat', glyph: '▶', color: '#a82424',
      hasIn: false, outs: [{ id: 'out', label: 'Exec' }], defaultParams: {},
    },
    branch: {
      type: 'branch', category: 'flow', title: 'Branch (Eğer / If–Else)', glyph: '⑂', color: '#6b38b8',
      hasIn: true,
      outs: [
        { id: 'true', label: 'Doğru', color: '#22c55e' },
        { id: 'false', label: 'Yanlış', color: '#ef4444' },
      ],
      defaultParams: {
        conditionType: 'active_window', value: '', x: 960, y: 540,
        colorHex: '#000000', tolerance: 18, varName: 'sayac', op: '==',
        startTime: '09:00', endTime: '18:00', key: 'Space', keyCode: 0x20, mode: 'hold',
      },
    },
    wait_until: {
      type: 'wait_until', category: 'flow', title: 'Koşula Kadar Bekle', glyph: '⏳', color: '#6b38b8',
      hasIn: true,
      outs: [
        { id: 'matched', label: 'Eşleşti', color: '#22c55e' },
        { id: 'timeout', label: 'Zaman Aşımı', color: '#ef4444' },
      ],
      defaultParams: {
        conditionType: 'active_window', value: '', x: 960, y: 540,
        colorHex: '#000000', tolerance: 18, varName: 'sayac', op: '==',
        startTime: '09:00', endTime: '18:00', key: 'Space', keyCode: 0x20, mode: 'hold',
        timeoutMs: 10000, intervalMs: 250,
      },
    },
    set_var: {
      type: 'set_var', category: 'flow', title: 'Değişken Ayarla', glyph: '𝑥', color: '#6b38b8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { name: 'sayac', op: 'set', value: '1' },
    },
    delay: {
      type: 'delay', category: 'flow', title: 'Delay (Bekle)', glyph: '⏱', color: '#4b5568',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { random: false, ms: 500, minMs: 250, maxMs: 750 },
    },
    loop: {
      type: 'loop', category: 'flow', title: 'ForLoop (Döngü)', glyph: '↻', color: '#4b5568',
      hasIn: true,
      outs: [
        { id: 'body', label: 'Loop Body' },
        { id: 'done', label: 'Completed' },
      ],
      defaultParams: { count: 5, infinite: false },
    },
    sequence: {
      type: 'sequence', category: 'flow', title: 'Sequence (Sıralayıcı)', glyph: '☰', color: '#4b5568',
      hasIn: true,
      outs: [
        { id: 'then0', label: 'Then 0' },
        { id: 'then1', label: 'Then 1' },
        { id: 'then2', label: 'Then 2' },
      ],
      defaultParams: {},
    },
    random_branch: {
      type: 'random_branch', category: 'flow', title: 'Rastgele Dal', glyph: '⇄', color: '#6b38b8',
      hasIn: true,
      outs: [
        { id: 'out0', label: 'Dal 0' },
        { id: 'out1', label: 'Dal 1' },
        { id: 'out2', label: 'Dal 2' },
      ],
      defaultParams: {},
    },
    run_submacro: {
      type: 'run_submacro', category: 'flow', title: 'Alt Makro Çalıştır', glyph: '⧉', color: '#4b5568',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { macroId: '', macroName: '' },
    },
    stop: {
      type: 'stop', category: 'flow', title: 'Durdur (Return)', glyph: '■', color: '#4b5568',
      hasIn: true, outs: [], defaultParams: {},
    },
    control_action: {
      type: 'control_action', category: 'controls', title: 'Kontrol Eylemi', glyph: '⊞', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { action: 'play_pause', label: 'Oynat / Duraklat' },
    },
    audio_action: {
      type: 'audio_action', category: 'controls', title: 'Ses Eylemi', glyph: '🎙', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { action: 'mute_toggle' },
    },
    media_action: {
      type: 'media_action', category: 'controls', title: 'Medya Kontrolü', glyph: '♪', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { action: 'play_pause' },
    },
    volume_set: {
      type: 'volume_set', category: 'controls', title: 'Ses Ayarla', glyph: '🔊', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { mode: 'set', value: 70 },
    },
    brightness_set: {
      type: 'brightness_set', category: 'controls', title: 'Parlaklık Ayarla', glyph: '☀', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { value: 80 },
    },
    power_action: {
      type: 'power_action', category: 'controls', title: 'Güç İşlemi', glyph: '⏻', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { action: 'lock' },
    },
    system_action: {
      type: 'system_action', category: 'controls', title: 'Sistem Komutu', glyph: '🖥', color: '#b85014',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { command: 'show_desktop' },
    },
    mouse_move: {
      type: 'mouse_move', category: 'mouse', title: 'Fareyi Taşı', glyph: '✥', color: '#0e7490',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { mode: 'abs', x: 960, y: 540, dx: 50, dy: 0, varName: '', durationMs: 0 },
    },
    mouse_click: {
      type: 'mouse_click', category: 'mouse', title: 'Fare Tıkla', glyph: '◎', color: '#0e7490',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { button: 'left', clickType: 'single', useCoords: false, x: 960, y: 540 },
    },
    mouse_hold: {
      type: 'mouse_hold', category: 'mouse', title: 'Fare Basılı Tut', glyph: '⇩', color: '#0e7490',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { button: 'left', durationMs: 0 },
    },
    mouse_release: {
      type: 'mouse_release', category: 'mouse', title: 'Fareyi Bırak', glyph: '⇧', color: '#0e7490',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { button: 'all' },
    },
    mouse_drag: {
      type: 'mouse_drag', category: 'mouse', title: 'Fare Sürükle', glyph: '⤢', color: '#0e7490',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { button: 'left', x1: 400, y1: 400, x2: 900, y2: 400, durationMs: 350 },
    },
    mouse_scroll: {
      type: 'mouse_scroll', category: 'mouse', title: 'Tekerlek Kaydır', glyph: '⇅', color: '#0e7490',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { direction: 'down', amount: 3 },
    },
    key_press: {
      type: 'key_press', category: 'keyboard', title: 'Tuş / Kısayol', glyph: '⌨', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { keys: 'Ctrl+C' },
    },
    key_hold: {
      type: 'key_hold', category: 'keyboard', title: 'Tuş Basılı Tut', glyph: '↓', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { key: 'Shift', durationMs: 0 },
    },
    key_release: {
      type: 'key_release', category: 'keyboard', title: 'Tuş Bırak', glyph: '↑', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { key: 'all' },
    },
    type_text: {
      type: 'type_text', category: 'keyboard', title: 'Metin Yaz', glyph: 'Aa', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { text: 'Merhaba Dünya!', intervalMs: 10 },
    },
    paste_text: {
      type: 'paste_text', category: 'keyboard', title: 'Metni Yapıştır', glyph: '⎘', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { text: '' },
    },
    clipboard_set: {
      type: 'clipboard_set', category: 'keyboard', title: 'Panoya Yaz', glyph: '📋', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { text: '' },
    },
    clear_clipboard: {
      type: 'clear_clipboard', category: 'keyboard', title: 'Panoyu Temizle', glyph: '⌫', color: '#1c5da8',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: {},
    },
    open_target: {
      type: 'open_target', category: 'window_net', title: 'Uygulama / URL Aç', glyph: '↗', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { target: 'https://google.com' },
    },
    focus_window: {
      type: 'focus_window', category: 'window_net', title: 'Pencereye Odaklan', glyph: '❏', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { title: '' },
    },
    window_control: {
      type: 'window_control', category: 'window_net', title: 'Pencere Kontrolü', glyph: '◰', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { action: 'maximize', title: '' },
    },
    close_process: {
      type: 'close_process', category: 'window_net', title: 'Süreci Kapat', glyph: '✕', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { processName: '' },
    },
    screenshot_save: {
      type: 'screenshot_save', category: 'window_net', title: 'Ekran Görüntüsü Kaydet', glyph: '📷', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { path: '' },
    },
    play_beep: {
      type: 'play_beep', category: 'window_net', title: 'Sesli Uyarı (Beep)', glyph: '🔔', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { frequency: 880, durationMs: 200 },
    },
    pc_notification: {
      type: 'pc_notification', category: 'window_net', title: 'PC Bildirimi', glyph: '💬', color: '#1b7a4b',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { title: 'SirinduzDeck', message: 'Makro tamamlandı' },
    },
    http_request: {
      type: 'http_request', category: 'window_net', title: 'HTTP İsteği', glyph: '🌐', color: '#0f766e',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { method: 'GET', url: 'https://', body: '' },
    },
    run_cmd: {
      type: 'run_cmd', category: 'window_net', title: 'Komut Çalıştır (CMD)', glyph: '>_', color: '#0f766e',
      hasIn: true, outs: [{ id: 'out', label: '' }],
      defaultParams: { command: '', wait: true },
    },
  };

  function uid(prefix) {
    return `${prefix || 'n'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function buildTemplateFromSpec(spec) {
    const ids = {};
    spec.nodes.forEach((n) => { ids[n[0]] = uid('n'); });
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
  }

  const TEMPLATE_GROUPS = ['Tümü', 'Toggle (∞)', 'Oyun', 'Gizlilik & Sistem', 'Medya', 'Üretkenlik', 'Tarayıcı & Okuma'];

  const STARTER_TEMPLATES = [
    {
      key: 'tpl_game_mode', cat: 'Oyun', grp: 'Oyun', name: 'Oyun Modu', infinite: false,
      desc: 'Masaüstünü temizler, sesi %80, parlaklığı %95 yapar ve Win+G açar.',
      icon: 'game-controller-outline', color: '#10b981',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 300, 120, {}],
        ['d', 'system_action', 580, 20, { command: 'show_desktop' }],
        ['v', 'volume_set', 850, 20, { mode: 'set', value: 80 }],
        ['b', 'brightness_set', 580, 150, { value: 95 }],
        ['w', 'delay', 580, 280, { random: false, ms: 300, minMs: 200, maxMs: 500 }],
        ['g', 'key_press', 850, 280, { keys: 'Win+G' }],
      ],
      edges: [
        ['s', 'out', 'q'], ['q', 'then0', 'd'], ['d', 'out', 'v'],
        ['q', 'then1', 'b'], ['q', 'then2', 'w'], ['w', 'out', 'g'],
      ],
    },
    {
      key: 'tpl_auto_clicker', cat: 'Otomasyon', grp: 'Üretkenlik', name: 'Otomatik Tıklama Döngüsü', infinite: false,
      desc: 'Mevcut fare konumuna 10 kez sol tıklar, 250 ms bekler ve durur.',
      icon: 'repeat-outline', color: '#06b6d4',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 10, infinite: false }],
        ['c', 'mouse_click', 580, 50, { button: 'left', clickType: 'single', useCoords: false, x: 960, y: 540 }],
        ['d', 'delay', 850, 50, { random: false, ms: 250, minMs: 180, maxMs: 320 }],
        ['x', 'stop', 580, 210, {}],
      ],
      edges: [
        ['s', 'out', 'l'], ['l', 'body', 'c'], ['c', 'out', 'd'], ['l', 'done', 'x'],
      ],
    },
    {
      key: 'tpl_afk_guard', cat: 'Oyun • Toggle', grp: 'Oyun', name: 'AFK Önleyici (∞)', infinite: true,
      desc: 'Fareyi 8 px oynatıp geri alarak boşta kalmayı önler.',
      icon: 'walk-outline', color: '#22c55e',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['m1', 'mouse_move', 580, 40, { mode: 'rel', dx: 8, dy: 0, durationMs: 0 }],
        ['d1', 'delay', 850, 40, { random: false, ms: 300, minMs: 200, maxMs: 500 }],
        ['m2', 'mouse_move', 1120, 40, { mode: 'rel', dx: -8, dy: 0, durationMs: 0 }],
        ['d2', 'delay', 1390, 40, { random: false, ms: 30000, minMs: 20000, maxMs: 40000 }],
      ],
      edges: [
        ['s', 'out', 'l'], ['l', 'body', 'm1'], ['m1', 'out', 'd1'], ['d1', 'out', 'm2'], ['m2', 'out', 'd2'],
      ],
    },
    {
      key: 'tpl_panic_hide', cat: 'Gizlilik', grp: 'Gizlilik & Sistem', name: 'Acil Gizle (Patron Tuşu)', infinite: false,
      desc: 'Medyayı durdurur, sesi sıfırlar ve tüm pencereleri küçültür.',
      icon: 'eye-off-outline', color: '#ef4444',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 300, 130, {}],
        ['a', 'media_action', 580, 20, { action: 'media_stop' }],
        ['b', 'volume_set', 580, 150, { mode: 'set', value: 0 }],
        ['c', 'window_control', 580, 280, { mode: 'minimize_all', action: 'minimize_all', title: '' }],
      ],
      edges: [['s', 'out', 'q'], ['q', 'then0', 'a'], ['q', 'then1', 'b'], ['q', 'then2', 'c']],
    },
    {
      key: 'tpl_safe_lock', cat: 'Sistem', grp: 'Gizlilik & Sistem', name: 'Güvenli PC Kilitle', infinite: false,
      desc: 'Medyayı durdurur, panoyu temizler ve oturumu kilitler.',
      icon: 'lock-closed-outline', color: '#8b5cf6',
      nodes: [
        ['s', 'start', 40, 100, {}],
        ['a', 'media_action', 300, 90, { action: 'media_stop' }],
        ['b', 'clear_clipboard', 580, 90, {}],
        ['c', 'delay', 850, 90, { random: false, ms: 300, minMs: 200, maxMs: 500 }],
        ['d', 'power_action', 1120, 90, { mode: 'lock', action: 'lock' }],
      ],
      edges: [['s', 'out', 'a'], ['a', 'out', 'b'], ['b', 'out', 'c'], ['c', 'out', 'd']],
    },
    {
      key: 'tpl_smart_spotify', cat: 'Medya & Mantık', grp: 'Medya', name: 'Akıllı Spotify Kontrolü', infinite: false,
      desc: 'Spotify açıksa öne getirip oynat/duraklat yapar, kapalıysa başlatır.',
      icon: 'musical-notes-outline', color: '#1db954',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['b', 'branch', 300, 120, { conditionType: 'process_running', value: 'Spotify' }],
        ['f', 'focus_window', 580, 20, { query: 'Spotify', title: 'Spotify' }],
        ['m', 'media_action', 850, 20, { action: 'play_pause' }],
        ['o', 'open_target', 580, 200, { target: 'spotify:' }],
        ['n', 'pc_notification', 850, 200, { title: 'SirinduzDeck', message: 'Spotify başlatılıyor...' }],
      ],
      edges: [['s', 'out', 'b'], ['b', 'true', 'f'], ['f', 'out', 'm'], ['b', 'false', 'o'], ['o', 'out', 'n']],
    },
    {
      key: 'tpl_screenshot_notify', cat: 'Üretkenlik', grp: 'Üretkenlik', name: 'Ekran Görüntüsü & Bildirim', infinite: false,
      desc: 'Ekran görüntüsü alır, uyarı sesi çalar ve bildirim gösterir.',
      icon: 'camera-outline', color: '#06b6d4',
      nodes: [
        ['s', 'start', 40, 100, {}],
        ['a', 'screenshot_save', 300, 90, {}],
        ['b', 'play_beep', 580, 90, { frequency: 880, durationMs: 200 }],
        ['c', 'pc_notification', 850, 90, { title: 'SirinduzDeck', message: 'Ekran görüntüsü Pictures\\SirinduzDeck klasörüne kaydedildi' }],
      ],
      edges: [['s', 'out', 'a'], ['a', 'out', 'b'], ['b', 'out', 'c']],
    },
    {
      key: 'tpl_night_mode', cat: 'Medya', grp: 'Medya', name: 'Gece / Film Modu', infinite: false,
      desc: 'Parlaklığı %20, sesi %30 yapar ve bildirim gösterir.',
      icon: 'moon-outline', color: '#6366f1',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 300, 130, {}],
        ['a', 'brightness_set', 580, 20, { value: 20 }],
        ['b', 'volume_set', 580, 150, { mode: 'set', value: 30 }],
        ['c', 'pc_notification', 580, 280, { title: 'SirinduzDeck', message: 'Gece Modu Aktif' }],
      ],
      edges: [['s', 'out', 'q'], ['q', 'then0', 'a'], ['q', 'then1', 'b'], ['q', 'then2', 'c']],
    },
    {
      key: 'tpl_focus_meeting', cat: 'Üretkenlik', grp: 'Üretkenlik', name: 'Toplantı & Odak Modu', infinite: false,
      desc: 'Mikrofonu kapatıp açar, sesi %35 yapar ve panoyu temizler.',
      icon: 'mic-off-outline', color: '#f97316',
      nodes: [
        ['s', 'start', 40, 140, {}],
        ['q', 'sequence', 300, 130, {}],
        ['a', 'audio_action', 580, 20, { mode: 'mic_mute_toggle', action: 'mic_mute_toggle' }],
        ['b', 'clear_clipboard', 850, 20, {}],
        ['c', 'volume_set', 580, 160, { mode: 'set', value: 35 }],
        ['d', 'pc_notification', 580, 290, { title: 'SirinduzDeck', message: 'Odak Modu Hazır' }],
      ],
      edges: [['s', 'out', 'q'], ['q', 'then0', 'a'], ['a', 'out', 'b'], ['q', 'then1', 'c'], ['q', 'then2', 'd']],
    },
    {
      key: 'tpl_auto_scroll', cat: 'Okuma • Toggle', grp: 'Tarayıcı & Okuma', name: 'Otomatik Sayfa Kaydırıcı (∞)', infinite: true,
      desc: 'Sayfayı 1,5 saniyede bir aşağı kaydırır.',
      icon: 'swap-vertical-outline', color: '#14b8a6',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'mouse_scroll', 580, 40, { direction: 'down', amount: 3 }],
        ['d', 'delay', 850, 40, { random: false, ms: 1500, minMs: 1000, maxMs: 2000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_auto_refresh', cat: 'Tarayıcı • Toggle', grp: 'Tarayıcı & Okuma', name: 'Otomatik Sayfa Yenile (F5 ∞)', infinite: true,
      desc: '10 saniyede bir F5 ile sayfayı yeniler.',
      icon: 'refresh-outline', color: '#eab308',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 580, 40, { keys: 'F5' }],
        ['d', 'delay', 850, 40, { random: false, ms: 10000, minMs: 8000, maxMs: 12000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_search_selection', cat: 'Tarayıcı', grp: 'Tarayıcı & Okuma', name: 'Seçili Metni Yeni Sekmede Ara', infinite: false,
      desc: 'Kopyalar, yeni sekme açar, yapıştırır ve arar.',
      icon: 'search-outline', color: '#3b82f6',
      nodes: [
        ['s', 'start', 40, 100, {}],
        ['a', 'key_press', 300, 90, { keys: 'Ctrl+C' }],
        ['b', 'delay', 560, 90, { random: false, ms: 150, minMs: 100, maxMs: 200 }],
        ['c', 'key_press', 820, 90, { keys: 'Ctrl+T' }],
        ['d', 'delay', 1080, 90, { random: false, ms: 250, minMs: 150, maxMs: 350 }],
        ['e', 'key_press', 1340, 90, { keys: 'Ctrl+V' }],
        ['f', 'delay', 1600, 90, { random: false, ms: 120, minMs: 80, maxMs: 160 }],
        ['g', 'key_press', 1860, 90, { keys: 'Enter' }],
      ],
      edges: [['s', 'out', 'a'], ['a', 'out', 'b'], ['b', 'out', 'c'], ['c', 'out', 'd'], ['d', 'out', 'e'], ['e', 'out', 'f'], ['f', 'out', 'g']],
    },
    {
      key: 'tpl_fast_rclick', cat: 'Oyun • Toggle', grp: 'Oyun', name: 'Hızlı Sağ Tık (∞)', infinite: true,
      desc: 'Sürekli sağ tık yapar (120 ms aralık).',
      icon: 'radio-button-on-outline', color: '#f43f5e',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'mouse_click', 580, 40, { button: 'right', clickType: 'single', useCoords: false }],
        ['d', 'delay', 850, 40, { random: false, ms: 120, minMs: 80, maxMs: 160 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_hold_left', cat: 'Oyun • Toggle', grp: 'Oyun', name: 'Sol Tık Basılı Tut — Kazma (∞)', infinite: true,
      desc: 'Sol fare tuşunu durdurulana kadar basılı tutar.',
      icon: 'hand-left-outline', color: '#f59e0b',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['h', 'mouse_hold', 300, 120, { button: 'left', durationMs: 0 }],
        ['l', 'loop', 580, 120, { count: 5, infinite: true }],
        ['d', 'delay', 850, 40, { random: false, ms: 500, minMs: 300, maxMs: 700 }],
      ],
      edges: [['s', 'out', 'h'], ['h', 'out', 'l'], ['l', 'body', 'd']],
    },
    {
      key: 'tpl_walk_w', cat: 'Oyun • Toggle', grp: 'Oyun', name: 'Otomatik İleri Yürü — W (∞)', infinite: true,
      desc: 'W tuşunu kapatana kadar basılı tutar.',
      icon: 'walk-outline', color: '#84cc16',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['h', 'key_hold', 300, 120, { key: 'W', durationMs: 0 }],
        ['l', 'loop', 580, 120, { count: 5, infinite: true }],
        ['d', 'delay', 850, 40, { random: false, ms: 500, minMs: 300, maxMs: 700 }],
      ],
      edges: [['s', 'out', 'h'], ['h', 'out', 'l'], ['l', 'body', 'd']],
    },
    {
      key: 'tpl_auto_jump', cat: 'Oyun • Toggle', grp: 'Oyun', name: 'Otomatik Zıplama — Space (∞)', infinite: true,
      desc: '0,8 saniyede bir Space tuşuna basar.',
      icon: 'arrow-up-circle-outline', color: '#a855f7',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 580, 40, { keys: 'Space' }],
        ['d', 'delay', 850, 40, { random: false, ms: 800, minMs: 600, maxMs: 1000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_spam_e', cat: 'Oyun • Toggle', grp: 'Oyun', name: 'Hızlı Etkileşim — E Tuşu (∞)', infinite: true,
      desc: 'Loot ve etkileşim için sürekli E tuşuna basar.',
      icon: 'hand-right-outline', color: '#0ea5e9',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 580, 40, { keys: 'E' }],
        ['d', 'delay', 850, 40, { random: false, ms: 150, minMs: 100, maxMs: 200 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_auto_save', cat: 'Üretkenlik • Toggle', grp: 'Üretkenlik', name: 'Otomatik Kayıt — Ctrl+S (∞)', infinite: true,
      desc: '45 saniyede bir Ctrl+S gönderir.',
      icon: 'save-outline', color: '#2dd4bf',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 580, 40, { keys: 'Ctrl+S' }],
        ['d', 'delay', 850, 40, { random: false, ms: 45000, minMs: 40000, maxMs: 50000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_tab_cycle', cat: 'Tarayıcı • Toggle', grp: 'Tarayıcı & Okuma', name: 'Sekme Döngüsü — Ctrl+Tab (∞)', infinite: true,
      desc: '8 saniyede bir sekmeler arası geçiş yapar.',
      icon: 'albums-outline', color: '#fb923c',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 580, 40, { keys: 'Ctrl+Tab' }],
        ['d', 'delay', 850, 40, { random: false, ms: 8000, minMs: 6000, maxMs: 10000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_slide_next', cat: 'Sunum • Toggle', grp: 'Üretkenlik', name: 'Otomatik Slayt İlerletici (∞)', infinite: true,
      desc: '5 saniyede bir sağ ok tuşu ile ilerletir.',
      icon: 'images-outline', color: '#e879f9',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'key_press', 580, 40, { keys: 'Right' }],
        ['d', 'delay', 850, 40, { random: false, ms: 5000, minMs: 4000, maxMs: 6000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_timelapse', cat: 'Üretkenlik • Toggle', grp: 'Üretkenlik', name: 'Timelapse Ekran Görüntüsü (∞)', infinite: true,
      desc: '30 saniyede bir ekran görüntüsü kaydeder.',
      icon: 'camera-outline', color: '#38bdf8',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['a', 'screenshot_save', 580, 40, {}],
        ['d', 'delay', 850, 40, { random: false, ms: 30000, minMs: 25000, maxMs: 35000 }],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'a'], ['a', 'out', 'd']],
    },
    {
      key: 'tpl_clip_shield', cat: 'Gizlilik • Toggle', grp: 'Gizlilik & Sistem', name: 'Pano Gizlilik Kalkanı (∞)', infinite: true,
      desc: '45 saniyede bir PC panosunu otomatik temizler.',
      icon: 'shield-checkmark-outline', color: '#ef4444',
      nodes: [
        ['s', 'start', 40, 130, {}],
        ['l', 'loop', 300, 120, { count: 5, infinite: true }],
        ['d', 'delay', 580, 40, { random: false, ms: 45000, minMs: 40000, maxMs: 50000 }],
        ['c', 'clear_clipboard', 850, 40, {}],
      ],
      edges: [['s', 'out', 'l'], ['l', 'body', 'd'], ['d', 'out', 'c']],
    },
  ];

  const state = {
    device: null,
    profile: null,
    baseUpdatedAt: 0,
    macros: [],
    activeMacroId: null,
    selectedNodeIds: new Set(),
    selectedEdgeId: null,
    dirty: false,
    panX: 60,
    panY: 70,
    zoom: 1,
    tplOpen: false,
    tplGroup: 'Tümü',
    catalogActions: FALLBACK_CATALOG.slice(),
    controlSearch: '',
    runState: { running: false, activeMacroId: null, currentNodeId: null },
    warningsByNode: new Map(),
    warningsList: [],
    undoStack: [],
    redoStack: [],
    recordingKeyField: null,
    capturedNote: '',
  };

  const pendingReqs = new Map();
  let reqSeq = 1;
  let toastTimer = null;
  let pollTimer = null;

  const dragState = {
    mode: null,
    startScreenX: 0,
    startScreenY: 0,
    panStartX: 0,
    panStartY: 0,
    moved: false,
    nodeOrigins: null,
    wireFrom: null,
    wireMouseX: 0,
    wireMouseY: 0,
    marqueeAdd: false,
    spaceDown: false,
  };

  const ctxState = {
    open: false,
    worldX: 0,
    worldY: 0,
    connect: null,
    focusIndex: 0,
    flatItems: [],
  };

  const dom = {
    deviceDot: document.getElementById('deviceDot'),
    deviceLabel: document.getElementById('deviceLabel'),
    activeMacroDot: document.getElementById('activeMacroDot'),
    macroNameInput: document.getElementById('macroNameInput'),
    btnCompile: document.getElementById('btnCompile'),
    compileText: document.getElementById('compileText'),
    btnRun: document.getElementById('btnRun'),
    btnStop: document.getElementById('btnStop'),
    btnAutoLayout: document.getElementById('btnAutoLayout'),
    btnFocus: document.getElementById('btnFocus'),
    btnReload: document.getElementById('btnReload'),
    btnSave: document.getElementById('btnSave'),
    btnNewMacro: document.getElementById('btnNewMacro'),
    macroList: document.getElementById('macroList'),
    btnTplToggle: document.getElementById('btnTplToggle'),
    tplToggleLabel: document.getElementById('tplToggleLabel'),
    tplChevron: document.getElementById('tplChevron'),
    tplBody: document.getElementById('tplBody'),
    tplGroups: document.getElementById('tplGroups'),
    tplList: document.getElementById('tplList'),
    graphWrap: document.getElementById('graphWrap'),
    graphGrid: document.getElementById('graphGrid'),
    world: document.getElementById('world'),
    wiresLayer: document.getElementById('wiresLayer'),
    draftWire: document.getElementById('draftWire'),
    nodesLayer: document.getElementById('nodesLayer'),
    marquee: document.getElementById('marquee'),
    btnZoomOut: document.getElementById('btnZoomOut'),
    btnZoomIn: document.getElementById('btnZoomIn'),
    zoomLabel: document.getElementById('zoomLabel'),
    btnAddNodeHud: document.getElementById('btnAddNodeHud'),
    detailsHeader: document.getElementById('detailsHeader'),
    detailsBody: document.getElementById('detailsBody'),
    emptyOverlay: document.getElementById('emptyOverlay'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDesc: document.getElementById('emptyDesc'),
    btnEmptyReload: document.getElementById('btnEmptyReload'),
    ctxMenu: document.getElementById('ctxMenu'),
    ctxConnectBadge: document.getElementById('ctxConnectBadge'),
    ctxSearch: document.getElementById('ctxSearch'),
    ctxList: document.getElementById('ctxList'),
    toast: document.getElementById('toast'),
  };

  function hasWebView() {
    return Boolean(window.chrome && window.chrome.webview && typeof window.chrome.webview.postMessage === 'function');
  }

  function postMessage(msg) {
    if (hasWebView()) {
      window.chrome.webview.postMessage(msg);
    }
  }

  function requestBridge(type, payload) {
    return new Promise((resolve) => {
      if (!hasWebView()) {
        resolve({ ok: false, canceled: true, error: 'WebView2 bağlı değil' });
        return;
      }
      const requestId = `req_${Date.now().toString(36)}_${reqSeq++}`;
      const timer = setTimeout(() => {
        if (pendingReqs.has(requestId)) {
          pendingReqs.delete(requestId);
          resolve({ ok: false, canceled: true, error: 'İstek zaman aşımına uğradı' });
        }
      }, 15000);
      pendingReqs.set(requestId, (data) => {
        clearTimeout(timer);
        resolve(data);
      });
      postMessage({ type, requestId, ...payload });
    });
  }

  async function apiRequest(method, path, body) {
    const res = await requestBridge('apiRequest', { method, path, body: body === undefined ? null : body });
    let json = null;
    if (res && typeof res.body === 'string' && res.body.trim()) {
      try { json = JSON.parse(res.body); } catch (e) {}
    }
    return { ok: Boolean(res && res.ok), statusCode: (res && res.statusCode) || 0, json, raw: (res && res.body) || '' };
  }

  function showToast(message, kind) {
    dom.toast.textContent = message;
    dom.toast.className = `toast show${kind ? ' ' + kind : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getActiveMacro() {
    return state.macros.find((m) => m.id === state.activeMacroId) || null;
  }

  function createBlankMacro() {
    return {
      id: uid('macro'),
      name: 'Yeni Makro',
      icon: 'git-network-outline',
      color: '#3b82f6',
      repeatInfinite: false,
      repeatDelayMs: 100,
      nodes: [{ id: uid('n'), type: 'start', x: 60, y: 140, params: {} }],
      edges: [],
    };
  }

  function normalizeMacro(raw) {
    const nodes = Array.isArray(raw && raw.nodes)
      ? raw.nodes.map((n) => ({
          id: String(n.id || uid('n')),
          type: NODE_DEFS[n.type] ? n.type : String(n.type || 'delay'),
          x: Number.isFinite(Number(n.x)) ? Math.round(Number(n.x)) : 60,
          y: Number.isFinite(Number(n.y)) ? Math.round(Number(n.y)) : 120,
          params: n.params && typeof n.params === 'object' ? { ...n.params } : {},
        }))
      : [];
    if (!nodes.some((n) => n.type === 'start')) {
      nodes.unshift({ id: uid('n'), type: 'start', x: 40, y: 130, params: {} });
    }
    const edges = Array.isArray(raw && raw.edges)
      ? raw.edges
          .filter((e) => e && e.fromNode && e.toNode && e.fromNode !== e.toNode)
          .map((e) => ({
            id: String(e.id || uid('e')),
            fromNode: String(e.fromNode),
            fromPin: String(e.fromPin || 'out'),
            toNode: String(e.toNode),
            toPin: String(e.toPin || 'in'),
          }))
      : [];
    const out = {
      id: String((raw && raw.id) || uid('macro')),
      name: String((raw && raw.name) || 'Yeni Makro').trim() || 'Yeni Makro',
      icon: String((raw && raw.icon) || 'git-network-outline'),
      color: String((raw && raw.color) || '#3b82f6'),
      repeatInfinite: Boolean(raw && raw.repeatInfinite),
      repeatDelayMs: Number.isFinite(Number(raw && raw.repeatDelayMs))
        ? Math.max(15, Math.min(60000, Math.round(Number(raw.repeatDelayMs))))
        : 100,
      nodes,
      edges,
    };
    if (raw && typeof raw.customIcon === 'string' && raw.customIcon.trim()) {
      out.customIcon = raw.customIcon.trim();
    }
    return out;
  }

  function cloneMacroFresh(macro, copySuffix) {
    const idMap = {};
    const nodes = (macro.nodes || []).map((n) => {
      const nid = uid('n');
      idMap[n.id] = nid;
      return { id: nid, type: n.type, x: Number(n.x) || 0, y: Number(n.y) || 0, params: { ...(n.params || {}) } };
    });
    const edges = (macro.edges || [])
      .map((e) => {
        if (!idMap[e.fromNode] || !idMap[e.toNode]) return null;
        return {
          id: uid('e'),
          fromNode: idMap[e.fromNode],
          fromPin: e.fromPin || 'out',
          toNode: idMap[e.toNode],
          toPin: e.toPin || 'in',
        };
      })
      .filter(Boolean);
    const copy = {
      id: uid('macro'),
      name: copySuffix ? `${macro.name} (Kopya)` : macro.name,
      icon: macro.icon || 'git-network-outline',
      color: macro.color || '#3b82f6',
      repeatInfinite: Boolean(macro.repeatInfinite),
      repeatDelayMs: Number(macro.repeatDelayMs) || 100,
      nodes,
      edges,
    };
    if (macro.customIcon) copy.customIcon = macro.customIcon;
    return copy;
  }

  function markDirty() {
    state.dirty = true;
    dom.btnSave.classList.add('dirty');
    runCompileCheck(false);
  }

  function clearDirty() {
    state.dirty = false;
    dom.btnSave.classList.remove('dirty');
  }

  function pushUndo() {
    const macro = getActiveMacro();
    if (!macro) return;
    state.undoStack.push(deepClone({ macroId: macro.id, nodes: macro.nodes, edges: macro.edges }));
    if (state.undoStack.length > 60) state.undoStack.shift();
    state.redoStack = [];
  }

  function applyUndoRedo(fromStack, toStack, label) {
    const macro = getActiveMacro();
    if (!macro) return;
    while (fromStack.length > 0) {
      const snap = fromStack.pop();
      if (snap.macroId !== macro.id) continue;
      toStack.push(deepClone({ macroId: macro.id, nodes: macro.nodes, edges: macro.edges }));
      macro.nodes = snap.nodes;
      macro.edges = snap.edges;
      state.selectedNodeIds.clear();
      state.selectedEdgeId = null;
      markDirty();
      renderGraph();
      renderMacroList();
      renderDetails();
      showToast(label);
      return;
    }
  }

  function getConditionSubtitle(p) {
    const ct = p.conditionType || 'active_window';
    if (ct === 'active_window') return p.value ? `Pencere: ${p.value}` : 'Aktif Pencere';
    if (ct === 'process_running') return p.value ? `Süreç: ${p.value}` : 'Çalışan Süreç';
    if (ct === 'pixel_color') return `${p.x ?? 0},${p.y ?? 0} • ${p.colorHex || '#000000'}`;
    if (ct === 'clipboard_contains') return p.value ? `Pano: "${String(p.value).slice(0, 14)}"` : 'Pano İçeriği';
    if (ct === 'var_compare') return `${p.varName || 'sayac'} ${p.op || '=='} ${p.value ?? ''}`;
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
      case 'start': return 'Akış Başlangıcı';
      case 'branch': return getConditionSubtitle(p);
      case 'wait_until': return `${getConditionSubtitle(p)} (${p.timeoutMs ?? 10000}ms)`;
      case 'set_var': {
        const curOp = p.op || p.mode || 'set';
        const varName = p.name || p.key || 'sayac';
        if (curOp === 'cursor') {
          return `${varName} = Fare (${p.format === 'x, y' ? 'X, Y' : 'X,Y'})`;
        }
        const sym = curOp === 'add' ? '+=' : curOp === 'sub' ? '-=' : curOp === 'toggle' ? '⇄' : '=';
        return `${varName} ${sym}${curOp === 'toggle' ? '' : ' ' + (p.value ?? '')}`;
      }
      case 'delay': return p.random ? `${p.minMs ?? 200}–${p.maxMs ?? 600} ms (Rastgele)` : `${p.ms ?? 500} ms bekle`;
      case 'loop': return p.infinite ? '∞ Sonsuz Döngü' : `${p.count ?? 5} kez tekrarla`;
      case 'sequence': return 'Sıralı 3 dal (0 → 1 → 2)';
      case 'random_branch': return 'Rastgele 3 dal (0 / 1 / 2)';
      case 'run_submacro': return p.macroName || (p.macroId ? `Alt makro: ${p.macroId}` : 'Makro seçilmedi');
      case 'stop': return 'Makroyu sonlandır';
      case 'control_action': return p.label || p.action || 'Eylem seçilmedi';
      case 'audio_action': {
        const a = AUDIO_ACTION_OPTIONS.find((x) => x.id === (p.action || p.mode));
        return a ? a.label : p.action || 'Ses eylemi';
      }
      case 'power_action': {
        const pw = POWER_ACTION_OPTIONS.find((x) => x.id === (p.action || p.mode));
        return pw ? pw.label : p.action || 'Güç işlemi';
      }
      case 'mouse_move': {
        const durTxt = p.durationMs > 0 ? ' • ' + p.durationMs + 'ms' : '';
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
        return `${MOUSE_BTN_LABELS[p.button] || 'Sol Tık'}${p.durationMs > 0 ? ' • ' + p.durationMs + ' ms' : ' • Süresiz'}`;
      case 'mouse_release': return `${MOUSE_BTN_LABELS[p.button] || 'Tümü'} bırak`;
      case 'mouse_drag': return `${p.x1 ?? 0},${p.y1 ?? 0} → ${p.x2 ?? 0},${p.y2 ?? 0}`;
      case 'mouse_scroll': return `${p.direction === 'down' ? 'Aşağı ↓' : 'Yukarı ↑'} • ${p.amount ?? 3} adım`;
      case 'key_press': return p.keys || 'Enter';
      case 'key_hold': return `${p.key || 'Shift'}${p.durationMs > 0 ? ' • ' + p.durationMs + ' ms' : ' • Süresiz'}`;
      case 'key_release': return !p.key || p.key === 'all' ? 'Tüm Tuşlar' : p.key;
      case 'type_text': {
        const t = String(p.text || '');
        return t ? `"${t.slice(0, 22)}${t.length > 22 ? '…' : ''}"` : 'Metin girilmedi';
      }
      case 'paste_text': {
        const t = String(p.text || '');
        return t ? `Yapıştır: "${t.slice(0, 16)}${t.length > 16 ? '…' : ''}"` : 'Panoyu yapıştır';
      }
      case 'open_target': return p.target || 'Hedef seçilmedi';
      case 'focus_window': return p.title || p.query || 'Başlık girilmedi';
      case 'window_control': {
        const wc = WINDOW_CONTROL_OPTIONS.find((x) => x.id === (p.action || p.mode));
        return `${wc ? wc.label : p.action || 'Kontrol'}${p.title ? ' • ' + p.title : ''}`;
      }
      case 'close_process': return p.processName || 'Süreç adı girilmedi';
      case 'screenshot_save': return p.path || 'Varsayılan klasör';
      case 'play_beep': return `${p.frequency ?? 880} Hz • ${p.durationMs ?? 200} ms`;
      case 'pc_notification': return p.title || p.message || 'Bildirim';
      case 'http_request': return `${p.method || 'GET'} ${p.url || ''}`.trim();
      case 'run_cmd': return p.command ? String(p.command).slice(0, 26) : 'Komut girilmedi';
      case 'volume_set': return p.mode === 'mute' ? 'Sessize Al / Aç' : `Ses %${p.value ?? 50}`;
      case 'brightness_set': return `Parlaklık %${p.value ?? 80}`;
      case 'media_action': {
        const m = MEDIA_ACTION_OPTIONS.find((x) => x.id === p.action);
        return m ? m.label : 'Oynat / Duraklat';
      }
      case 'clipboard_set': {
        const t = String(p.text || '');
        return t ? `"${t.slice(0, 20)}${t.length > 20 ? '…' : ''}"` : 'Boş metin';
      }
      case 'clear_clipboard': return 'PC panosunu sıfırla';
      case 'system_action': {
        const found = SYSTEM_CMD_OPTIONS.find((x) => x.id === p.command);
        return found ? found.label : p.command || 'Komut';
      }
      default: return node.type;
    }
  }

  function getPinPos(node, pinType, pinId) {
    const def = NODE_DEFS[node.type] || NODE_DEFS.delay;
    if (pinType === 'in') {
      return { x: node.x + PIN_EDGE_X, y: node.y + PIN_BASE_Y };
    }
    const idx = Math.max(0, (def.outs || []).findIndex((o) => o.id === pinId));
    return { x: node.x + NODE_W - PIN_EDGE_X, y: node.y + PIN_BASE_Y + idx * PIN_ROW_H };
  }

  function getNodeHeight(node) {
    const def = NODE_DEFS[node.type] || NODE_DEFS.delay;
    const rows = Math.max(1, (def.outs || []).length);
    return HEADER_H + SUB_H + PINS_PAD_TOP + rows * PIN_ROW_H + 6;
  }

  function bezierPath(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = Math.abs(y2 - y1);
    const tangent = dx >= 20 ? Math.max(60, Math.min(240, dx * 0.5)) : Math.max(95, Math.min(260, Math.abs(dx) * 0.45 + dy * 0.35 + 75));
    return `M ${x1} ${y1} C ${x1 + tangent} ${y1}, ${x2 - tangent} ${y2}, ${x2} ${y2}`;
  }

  function screenToWorld(clientX, clientY) {
    const rect = dom.graphWrap.getBoundingClientRect();
    return {
      x: (clientX - rect.left - state.panX) / state.zoom,
      y: (clientY - rect.top - state.panY) / state.zoom,
    };
  }

  function updateTransform() {
    dom.world.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    const minor = 20 * state.zoom;
    const major = 160 * state.zoom;
    dom.graphGrid.style.backgroundSize = `${major}px ${major}px, ${major}px ${major}px, ${minor}px ${minor}px, ${minor}px ${minor}px`;
    dom.graphGrid.style.backgroundPosition = `${state.panX}px ${state.panY}px`;
    dom.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function frameGraph(onlySelected) {
    const macro = getActiveMacro();
    if (!macro || !macro.nodes.length) return;
    const targets = onlySelected && state.selectedNodeIds.size > 0
      ? macro.nodes.filter((n) => state.selectedNodeIds.has(n.id))
      : macro.nodes;
    if (!targets.length) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    targets.forEach((n) => {
      const h = getNodeHeight(n);
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + NODE_W > maxX) maxX = n.x + NODE_W;
      if (n.y + h > maxY) maxY = n.y + h;
    });

    const rect = dom.graphWrap.getBoundingClientRect();
    const pad = 70;
    const bw = Math.max(120, maxX - minX);
    const bh = Math.max(100, maxY - minY);
    const zx = (rect.width - pad * 2) / bw;
    const zy = (rect.height - pad * 2) / bh;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(1.15, Math.min(zx, zy)));
    state.zoom = Math.round(nextZoom * 100) / 100;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    state.panX = Math.round(rect.width / 2 - cx * state.zoom);
    state.panY = Math.round(rect.height / 2 - cy * state.zoom);
    updateTransform();
  }

  function autoArrangeActiveGraph() {
    const macro = getActiveMacro();
    if (!macro || !macro.nodes.length) return;
    pushUndo();
    const start = macro.nodes.find((n) => n.type === 'start') || macro.nodes[0];
    const depthMap = new Map();
    const queue = [{ id: start.id, col: 0 }];
    depthMap.set(start.id, 0);

    while (queue.length > 0) {
      const cur = queue.shift();
      const outEdges = macro.edges.filter((e) => e.fromNode === cur.id);
      outEdges.forEach((e) => {
        if (!depthMap.has(e.toNode)) {
          depthMap.set(e.toNode, cur.col + 1);
          queue.push({ id: e.toNode, col: cur.col + 1 });
        }
      });
    }

    const cols = new Map();
    macro.nodes.forEach((n) => {
      if (depthMap.has(n.id)) {
        const c = depthMap.get(n.id);
        if (!cols.has(c)) cols.set(c, []);
        cols.get(c).push(n.id);
      }
    });

    const rowMap = new Map();
    cols.forEach((ids) => ids.forEach((id, idx) => rowMap.set(id, idx)));

    let maxBottom = 70;
    macro.nodes.forEach((n) => {
      if (!depthMap.has(n.id)) return;
      n.x = 52 + depthMap.get(n.id) * 284;
      n.y = 72 + (rowMap.get(n.id) || 0) * 156;
      maxBottom = Math.max(maxBottom, n.y + 160);
    });

    let orphanIdx = 0;
    macro.nodes.forEach((n) => {
      if (depthMap.has(n.id)) return;
      n.x = 52 + (orphanIdx % 4) * 284;
      n.y = maxBottom + 44 + Math.floor(orphanIdx / 4) * 156;
      orphanIdx++;
    });

    markDirty();
    renderGraph();
    frameGraph(false);
    showToast('Düğümler otomatik hizalandı');
  }

  function runCompileCheck(announce) {
    const macro = getActiveMacro();
    state.warningsByNode.clear();
    state.warningsList = [];
    if (!macro) {
      dom.btnCompile.className = 'btn btn-compile ok';
      dom.compileText.textContent = 'Doğrula';
      return true;
    }

    const addWarn = (nodeId, msg) => {
      state.warningsList.push(msg);
      if (nodeId) {
        if (!state.warningsByNode.has(nodeId)) state.warningsByNode.set(nodeId, []);
        state.warningsByNode.get(nodeId).push(msg);
      }
    };

    const start = macro.nodes.find((n) => n.type === 'start');
    if (!start) {
      addWarn(null, 'Başlat (Event) düğümü eksik.');
    } else {
      const reachable = new Set([start.id]);
      const q = [start.id];
      while (q.length) {
        const cur = q.shift();
        macro.edges.forEach((e) => {
          if (e.fromNode === cur && !reachable.has(e.toNode)) {
            reachable.add(e.toNode);
            q.push(e.toNode);
          }
        });
      }
      if (!macro.edges.some((e) => e.fromNode === start.id)) {
        addWarn(start.id, 'Başlat düğümü hiçbir eyleme bağlı değil.');
      }
      macro.nodes.forEach((n) => {
        if (n.id !== start.id && !reachable.has(n.id)) {
          addWarn(n.id, `"${(NODE_DEFS[n.type] || {}).title || n.type}" düğümü akışa bağlı değil.`);
        }
      });
    }

    macro.nodes.forEach((n) => {
      const p = n.params || {};
      if (n.type === 'open_target' && !String(p.target || '').trim()) {
        addWarn(n.id, 'Uygulama / URL Aç düğümünde hedef yolu boş.');
      } else if (n.type === 'run_submacro' && !String(p.macroId || '').trim()) {
        addWarn(n.id, 'Alt Makro düğümünde makro seçilmemiş.');
      } else if (n.type === 'run_cmd' && !String(p.command || '').trim()) {
        addWarn(n.id, 'CMD düğümünde komut girilmemiş.');
      } else if (n.type === 'http_request' && (!String(p.url || '').trim() || p.url === 'https://')) {
        addWarn(n.id, 'HTTP İsteği düğümünde geçerli URL yok.');
      } else if (n.type === 'close_process' && !String(p.processName || '').trim()) {
        addWarn(n.id, 'Süreci Kapat düğümünde süreç adı boş.');
      } else if ((n.type === 'branch' || n.type === 'wait_until') && (p.conditionType === 'keyPressed' || p.conditionType === 'key_pressed') && !String(p.key || '').trim() && !(Number(p.keyCode) > 0)) {
        addWarn(n.id, 'Tuş koşulunda kontrol edilecek tuş seçilmemiş.');
      }
    });

    const count = state.warningsList.length;
    if (count === 0) {
      dom.btnCompile.className = 'btn btn-compile ok';
      dom.compileText.textContent = 'Doğrulandı';
      if (announce) showToast('Blueprint hatasız doğrulandı', 'ok');
    } else {
      dom.btnCompile.className = 'btn btn-compile warn';
      dom.compileText.textContent = `Uyarı (${count})`;
      if (announce) showToast(`${count} uyarı: ${state.warningsList[0]}`, 'warn');
    }
    updateNodeClasses();
    return count === 0;
  }

  function iconGlyphOf(iconName) {
    const found = MACRO_ICONS.find((x) => x.id === iconName);
    return found ? found.glyph : '⑂';
  }

  function renderMacroList() {
    const active = getActiveMacro();
    if (active) {
      dom.macroNameInput.value = active.name;
      dom.macroNameInput.disabled = false;
      dom.activeMacroDot.style.background = active.color || '#3b82f6';
    } else {
      dom.macroNameInput.value = '';
      dom.macroNameInput.disabled = true;
    }

    dom.macroList.innerHTML = '';
    state.macros.forEach((m) => {
      const isAct = m.id === state.activeMacroId;
      const isRun = state.runState.running && state.runState.activeMacroId === m.id;
      const isInf = Boolean(m.repeatInfinite || (m.nodes || []).some((n) => n.type === 'loop' && n.params && n.params.infinite));
      const item = document.createElement('div');
      item.className = `macro-item${isAct ? ' active' : ''}${isRun ? ' running' : ''}`;
      item.innerHTML = `
        <div class="macro-badge" style="background:${escapeHtml(m.color || '#3b82f6')}28;border-color:${escapeHtml(m.color || '#3b82f6')}88;color:${escapeHtml(m.color || '#3b82f6')}">
          ${m.customIcon ? `<img src="${escapeHtml(m.customIcon)}" alt="">` : escapeHtml(iconGlyphOf(m.icon))}
        </div>
        <div class="macro-meta">
          <div class="macro-title-row">
            ${isRun ? '<span class="pill-run"></span>' : ''}
            <span class="macro-title">${escapeHtml(m.name)}</span>
            ${isInf ? '<span class="pill-inf">∞</span>' : ''}
          </div>
          <div class="macro-sub">${(m.nodes || []).length} düğüm · ${(m.edges || []).length} kablo</div>
        </div>
        <div class="macro-actions">
          <button class="icon-mini" data-act="dup" title="Kopyala">⧉</button>
          <button class="icon-mini danger" data-act="del" title="Sil">✕</button>
        </div>
      `;
      item.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-act]');
        if (actBtn) {
          e.stopPropagation();
          const act = actBtn.getAttribute('data-act');
          if (act === 'dup') {
            const copy = cloneMacroFresh(m, true);
            state.macros.push(copy);
            selectMacro(copy.id);
            markDirty();
            showToast(`"${copy.name}" oluşturuldu`);
          } else if (act === 'del') {
            if (state.macros.length <= 1) {
              const blank = createBlankMacro();
              state.macros = [blank];
              selectMacro(blank.id);
            } else {
              state.macros = state.macros.filter((x) => x.id !== m.id);
              if (state.activeMacroId === m.id) selectMacro(state.macros[0].id);
            }
            markDirty();
            renderMacroList();
            showToast(`"${m.name}" silindi`);
          }
          return;
        }
        selectMacro(m.id);
      });
      dom.macroList.appendChild(item);
    });
  }

  function renderTemplates() {
    dom.tplToggleLabel.textContent = `Hazır Şablonlar (${STARTER_TEMPLATES.length})`;
    dom.tplChevron.textContent = state.tplOpen ? '▴' : '▾';
    dom.tplBody.style.display = state.tplOpen ? 'block' : 'none';
    if (!state.tplOpen) return;

    dom.tplGroups.innerHTML = '';
    TEMPLATE_GROUPS.forEach((g) => {
      const btn = document.createElement('button');
      btn.className = `tpl-grp-btn${state.tplGroup === g ? ' active' : ''}`;
      btn.textContent = g;
      btn.addEventListener('click', () => {
        state.tplGroup = g;
        renderTemplates();
      });
      dom.tplGroups.appendChild(btn);
    });

    const filtered = STARTER_TEMPLATES.filter((t) =>
      state.tplGroup === 'Tümü' ? true : state.tplGroup === 'Toggle (∞)' ? t.infinite : t.grp === state.tplGroup
    );
    dom.tplList.innerHTML = '';
    filtered.forEach((tpl) => {
      const card = document.createElement('div');
      card.className = 'tpl-card';
      card.innerHTML = `
        <div class="tpl-card-head">
          <span class="tpl-dot" style="background:${escapeHtml(tpl.color)}"></span>
          <span class="tpl-name">${escapeHtml(tpl.name)}</span>
        </div>
        <div class="tpl-desc">${escapeHtml(tpl.desc)}</div>
      `;
      card.addEventListener('click', () => {
        const fresh = buildTemplateFromSpec(tpl);
        state.macros.push(fresh);
        selectMacro(fresh.id);
        markDirty();
        showToast(`"${fresh.name}" şablonu eklendi`, 'ok');
      });
      dom.tplList.appendChild(card);
    });
  }

  function selectMacro(id) {
    state.activeMacroId = id;
    state.selectedNodeIds.clear();
    state.selectedEdgeId = null;
    state.recordingKeyField = null;
    state.capturedNote = '';
    closeContextMenu();
    renderMacroList();
    renderGraph();
    renderDetails();
    runCompileCheck(false);
    setTimeout(() => frameGraph(false), 10);
  }

  function execPinSvg(connected, color) {
    const stroke = color || '#ffffff';
    const fill = connected ? stroke : 'rgba(255,255,255,0.06)';
    return `<svg class="ue-pin-svg" viewBox="0 0 16 15"><path d="M 1.5 2 L 9.5 2 L 14.5 7.5 L 9.5 13 L 1.5 13 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }

  function updateNodeClasses() {
    const active = getActiveMacro();
    if (!active) return;
    const isThisRunning = state.runState.running && state.runState.activeMacroId === active.id;
    dom.nodesLayer.querySelectorAll('.ue-node').forEach((el) => {
      const nid = el.getAttribute('data-node-id');
      el.classList.toggle('selected', state.selectedNodeIds.has(nid));
      el.classList.toggle('running', Boolean(isThisRunning && state.runState.currentNodeId === nid));
      el.classList.toggle('has-warn', state.warningsByNode.has(nid));
    });
  }

  function renderWires() {
    const macro = getActiveMacro();
    dom.wiresLayer.innerHTML = '';
    if (!macro) return;

    const nodeMap = new Map(macro.nodes.map((n) => [n.id, n]));
    const isRunningThis = state.runState.running && state.runState.activeMacroId === macro.id;

    macro.edges.forEach((edge) => {
      const src = nodeMap.get(edge.fromNode);
      const dst = nodeMap.get(edge.toNode);
      if (!src || !dst) return;
      const p1 = getPinPos(src, 'out', edge.fromPin || 'out');
      const p2 = getPinPos(dst, 'in', 'in');
      const d = bezierPath(p1.x, p1.y, p2.x, p2.y);

      const srcDef = NODE_DEFS[src.type] || NODE_DEFS.delay;
      const outPin = (srcDef.outs || []).find((o) => o.id === (edge.fromPin || 'out'));
      const stroke = (outPin && outPin.color) || '#f8fafc';

      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', `wire-group${state.selectedEdgeId === edge.id ? ' selected' : ''}`);
      g.setAttribute('data-edge-id', edge.id);

      const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hit.setAttribute('class', 'wire-hit');
      hit.setAttribute('d', d);

      const sh = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      sh.setAttribute('class', 'wire-shadow');
      sh.setAttribute('d', d);

      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('class', 'wire-path');
      p.setAttribute('d', d);
      p.setAttribute('stroke', stroke);

      g.appendChild(sh);
      g.appendChild(p);

      if (isRunningThis && (state.runState.currentNodeId === edge.fromNode || state.runState.currentNodeId === edge.toNode)) {
        const pulse = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        pulse.setAttribute('class', 'wire-pulse');
        pulse.setAttribute('d', d);
        g.appendChild(pulse);
      }

      g.appendChild(hit);

      hit.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (e.button === 2) {
          pushUndo();
          macro.edges = macro.edges.filter((x) => x.id !== edge.id);
          if (state.selectedEdgeId === edge.id) state.selectedEdgeId = null;
          markDirty();
          renderGraph();
          renderMacroList();
          showToast('Bağlantı kesildi');
          return;
        }
        state.selectedNodeIds.clear();
        state.selectedEdgeId = edge.id;
        updateNodeClasses();
        renderWires();
        renderDetails();
      });

      hit.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });

      dom.wiresLayer.appendChild(g);
    });
  }

  function renderGraph() {
    const macro = getActiveMacro();
    dom.nodesLayer.innerHTML = '';
    if (!macro) {
      dom.wiresLayer.innerHTML = '';
      return;
    }

    const connectedOut = new Set();
    const connectedIn = new Set();
    macro.edges.forEach((e) => {
      connectedOut.add(`${e.fromNode}::${e.fromPin || 'out'}`);
      connectedIn.add(e.toNode);
    });

    const isRunningThis = state.runState.running && state.runState.activeMacroId === macro.id;

    macro.nodes.forEach((node) => {
      const def = NODE_DEFS[node.type] || NODE_DEFS.delay;
      const outs = def.outs || [];
      const rows = Math.max(1, outs.length);

      const el = document.createElement('div');
      el.className = 'ue-node';
      if (state.selectedNodeIds.has(node.id)) el.classList.add('selected');
      if (isRunningThis && state.runState.currentNodeId === node.id) el.classList.add('running');
      if (state.warningsByNode.has(node.id)) el.classList.add('has-warn');
      el.setAttribute('data-node-id', node.id);
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;

      let pinsHtml = '';
      for (let i = 0; i < rows; i++) {
        const showIn = i === 0 && def.hasIn;
        const outPin = outs[i] || null;
        const inPart = showIn
          ? `<div class="ue-pin in" data-pin-type="in" data-node-id="${escapeHtml(node.id)}" data-pin-id="in" title="Giriş Pini (Alt+Tık: Bağlantıyı Kes)">
               ${execPinSvg(connectedIn.has(node.id), '#ffffff')}
               <span class="ue-pin-label">Exec</span>
             </div>`
          : '<div></div>';
        const outPart = outPin
          ? `<div class="ue-pin out" data-pin-type="out" data-node-id="${escapeHtml(node.id)}" data-pin-id="${escapeHtml(outPin.id)}" title="Çıkış Pini (Sürükle: Bağla · Alt+Tık: Kes)">
               ${outPin.label ? `<span class="ue-pin-label" style="${outPin.color ? 'color:' + outPin.color : ''}">${escapeHtml(outPin.label)}</span>` : ''}
               ${execPinSvg(connectedOut.has(`${node.id}::${outPin.id}`), outPin.color || '#ffffff')}
             </div>`
          : '';
        pinsHtml += `<div class="ue-pin-row">${inPart}${outPart}</div>`;
      }

      el.innerHTML = `
        <div class="ue-header" style="background:linear-gradient(180deg, ${escapeHtml(def.color)} 0%, ${escapeHtml(def.color)}cc 100%)">
          <span class="ue-header-icon">${escapeHtml(def.glyph || '●')}</span>
          <span class="ue-header-title">${escapeHtml(def.title)}</span>
        </div>
        <div class="ue-sub">${escapeHtml(getNodeSubtitle(node))}</div>
        <div class="ue-pins">${pinsHtml}</div>
      `;

      el.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const pinEl = e.target.closest('.ue-pin');
        if (pinEl) {
          e.stopPropagation();
          handlePinMouseDown(e, pinEl);
          return;
        }
        e.stopPropagation();
        closeContextMenu();
        state.selectedEdgeId = null;

        if (e.shiftKey) {
          if (state.selectedNodeIds.has(node.id)) state.selectedNodeIds.delete(node.id);
          else state.selectedNodeIds.add(node.id);
        } else if (!state.selectedNodeIds.has(node.id)) {
          state.selectedNodeIds.clear();
          state.selectedNodeIds.add(node.id);
        }

        state.recordingKeyField = null;
        state.capturedNote = '';
        updateNodeClasses();
        renderWires();
        renderDetails();

        const origins = new Map();
        macro.nodes.forEach((n) => {
          if (state.selectedNodeIds.has(n.id)) origins.set(n.id, { x: n.x, y: n.y });
        });
        dragState.mode = 'nodes';
        dragState.startScreenX = e.clientX;
        dragState.startScreenY = e.clientY;
        dragState.moved = false;
        dragState.nodeOrigins = origins;
      });

      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!state.selectedNodeIds.has(node.id)) {
          state.selectedNodeIds.clear();
          state.selectedNodeIds.add(node.id);
          state.selectedEdgeId = null;
          updateNodeClasses();
          renderDetails();
        }
      });

      dom.nodesLayer.appendChild(el);
    });

    renderWires();
    updateTransform();
  }

  function handlePinMouseDown(e, pinEl) {
    const macro = getActiveMacro();
    if (!macro) return;
    const pinType = pinEl.getAttribute('data-pin-type');
    const nodeId = pinEl.getAttribute('data-node-id');
    const pinId = pinEl.getAttribute('data-pin-id');

    if (e.altKey) {
      pushUndo();
      if (pinType === 'out') {
        macro.edges = macro.edges.filter((ed) => !(ed.fromNode === nodeId && (ed.fromPin || 'out') === pinId));
      } else {
        macro.edges = macro.edges.filter((ed) => ed.toNode !== nodeId);
      }
      markDirty();
      renderGraph();
      renderMacroList();
      showToast('Pin bağlantısı kesildi');
      return;
    }

    const node = macro.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const pos = getPinPos(node, pinType, pinId);
    dragState.mode = 'wire';
    dragState.wireFrom = { pinType, nodeId, pinId, x: pos.x, y: pos.y };
    const wPos = screenToWorld(e.clientX, e.clientY);
    dragState.wireMouseX = wPos.x;
    dragState.wireMouseY = wPos.y;
    updateDraftWire();
  }

  function updateDraftWire() {
    if (dragState.mode !== 'wire' || !dragState.wireFrom) {
      dom.draftWire.style.display = 'none';
      return;
    }
    const wf = dragState.wireFrom;
    const d = wf.pinType === 'out'
      ? bezierPath(wf.x, wf.y, dragState.wireMouseX, dragState.wireMouseY)
      : bezierPath(dragState.wireMouseX, dragState.wireMouseY, wf.x, wf.y);
    dom.draftWire.setAttribute('d', d);
    dom.draftWire.style.display = 'block';
  }

  function connectPins(fromNodeId, fromPinId, toNodeId) {
    const macro = getActiveMacro();
    if (!macro || fromNodeId === toNodeId) return false;
    const target = macro.nodes.find((n) => n.id === toNodeId);
    const targetDef = target && NODE_DEFS[target.type];
    if (!target || (targetDef && !targetDef.hasIn)) return false;

    pushUndo();
    macro.edges = macro.edges.filter((e) => !(e.fromNode === fromNodeId && (e.fromPin || 'out') === fromPinId));
    macro.edges.push({
      id: uid('e'),
      fromNode: fromNodeId,
      fromPin: fromPinId || 'out',
      toNode: toNodeId,
      toPin: 'in',
    });
    markDirty();
    renderGraph();
    renderMacroList();
    return true;
  }

  function spawnNodeAt(type, worldX, worldY, autoConnect) {
    const macro = getActiveMacro();
    const def = NODE_DEFS[type];
    if (!macro || !def) return;
    pushUndo();
    const newNode = {
      id: uid('n'),
      type,
      x: Math.round(worldX / 4) * 4,
      y: Math.round(worldY / 4) * 4,
      params: deepClone(def.defaultParams || {}),
    };
    macro.nodes.push(newNode);

    if (autoConnect) {
      if (autoConnect.pinType === 'out' && def.hasIn) {
        macro.edges = macro.edges.filter((e) => !(e.fromNode === autoConnect.nodeId && (e.fromPin || 'out') === autoConnect.pinId));
        macro.edges.push({
          id: uid('e'),
          fromNode: autoConnect.nodeId,
          fromPin: autoConnect.pinId || 'out',
          toNode: newNode.id,
          toPin: 'in',
        });
      } else if (autoConnect.pinType === 'in' && def.outs && def.outs.length > 0) {
        const primaryOut = def.outs[0].id;
        macro.edges.push({
          id: uid('e'),
          fromNode: newNode.id,
          fromPin: primaryOut,
          toNode: autoConnect.nodeId,
          toPin: 'in',
        });
      }
    }

    state.selectedNodeIds.clear();
    state.selectedNodeIds.add(newNode.id);
    state.selectedEdgeId = null;
    markDirty();
    renderGraph();
    renderMacroList();
    renderDetails();
  }

  function openContextMenu(clientX, clientY, connect) {
    const wPos = screenToWorld(clientX, clientY);
    ctxState.open = true;
    ctxState.worldX = wPos.x;
    ctxState.worldY = wPos.y;
    ctxState.connect = connect || null;
    ctxState.focusIndex = 0;

    dom.ctxConnectBadge.style.display = connect ? 'inline-block' : 'none';
    dom.ctxSearch.value = '';
    renderContextMenuList();

    dom.ctxMenu.style.display = 'flex';
    const mw = 300;
    const mh = 420;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX));
    const top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY));
    dom.ctxMenu.style.left = `${left}px`;
    dom.ctxMenu.style.top = `${top}px`;
    setTimeout(() => dom.ctxSearch.focus(), 10);
  }

  function closeContextMenu() {
    ctxState.open = false;
    ctxState.connect = null;
    dom.ctxMenu.style.display = 'none';
  }

  function renderContextMenuList() {
    const q = dom.ctxSearch.value.trim().toLocaleLowerCase('tr');
    const c = ctxState.connect;
    dom.ctxList.innerHTML = '';
    ctxState.flatItems = [];

    NODE_CATEGORIES.forEach((cat) => {
      const items = Object.values(NODE_DEFS).filter((d) => {
        if (d.type === 'start') return false;
        if (d.category !== cat.key) return false;
        if (c && c.pinType === 'out' && !d.hasIn) return false;
        if (c && c.pinType === 'in' && (!d.outs || d.outs.length === 0)) return false;
        if (!q) return true;
        return (
          d.title.toLocaleLowerCase('tr').includes(q) ||
          d.type.toLocaleLowerCase('tr').includes(q) ||
          cat.title.toLocaleLowerCase('tr').includes(q)
        );
      });
      if (!items.length) return;

      const catEl = document.createElement('div');
      catEl.className = 'ctx-cat';
      catEl.innerHTML = `<span class="ctx-cat-dot" style="background:${cat.color}"></span><span>${escapeHtml(cat.title)}</span>`;
      dom.ctxList.appendChild(catEl);

      items.forEach((d) => {
        const idx = ctxState.flatItems.length;
        ctxState.flatItems.push(d);
        const row = document.createElement('div');
        row.className = `ctx-item${idx === ctxState.focusIndex ? ' focused' : ''}`;
        row.innerHTML = `
          <span style="width:18px;text-align:center;color:${d.color}">${escapeHtml(d.glyph)}</span>
          <span>${escapeHtml(d.title)}</span>
          <span class="ctx-item-sub">${escapeHtml(d.type)}</span>
        `;
        row.addEventListener('click', () => {
          const offsetX = ctxState.connect && ctxState.connect.pinType === 'in' ? -NODE_W + 16 : -16;
          spawnNodeAt(d.type, ctxState.worldX + offsetX, ctxState.worldY - PIN_BASE_Y, ctxState.connect);
          closeContextMenu();
        });
        dom.ctxList.appendChild(row);
      });
    });

    if (ctxState.flatItems.length === 0) {
      dom.ctxList.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-dim);font-size:12px">Eşleşen düğüm bulunamadı.</div>';
    }
  }

  function deleteSelection() {
    const macro = getActiveMacro();
    if (!macro) return;
    if (state.selectedEdgeId) {
      pushUndo();
      macro.edges = macro.edges.filter((e) => e.id !== state.selectedEdgeId);
      state.selectedEdgeId = null;
      markDirty();
      renderGraph();
      renderMacroList();
      renderDetails();
      showToast('Bağlantı silindi');
      return;
    }
    const deletable = Array.from(state.selectedNodeIds).filter((id) => {
      const n = macro.nodes.find((x) => x.id === id);
      return n && n.type !== 'start';
    });
    if (!deletable.length) return;
    pushUndo();
    const delSet = new Set(deletable);
    macro.nodes = macro.nodes.filter((n) => !delSet.has(n.id));
    macro.edges = macro.edges.filter((e) => !delSet.has(e.fromNode) && !delSet.has(e.toNode));
    state.selectedNodeIds.clear();
    markDirty();
    renderGraph();
    renderMacroList();
    renderDetails();
    showToast(`${deletable.length} düğüm silindi`);
  }

  function duplicateSelection() {
    const macro = getActiveMacro();
    if (!macro) return;
    const targets = macro.nodes.filter((n) => state.selectedNodeIds.has(n.id) && n.type !== 'start');
    if (!targets.length) return;
    pushUndo();
    const idMap = {};
    const newIds = [];
    targets.forEach((n) => {
      const nid = uid('n');
      idMap[n.id] = nid;
      newIds.push(nid);
      macro.nodes.push({
        id: nid,
        type: n.type,
        x: n.x + 36,
        y: n.y + 36,
        params: deepClone(n.params || {}),
      });
    });
    macro.edges.slice().forEach((e) => {
      if (idMap[e.fromNode] && idMap[e.toNode]) {
        macro.edges.push({
          id: uid('e'),
          fromNode: idMap[e.fromNode],
          fromPin: e.fromPin,
          toNode: idMap[e.toNode],
          toPin: e.toPin,
        });
      }
    });
    state.selectedNodeIds = new Set(newIds);
    markDirty();
    renderGraph();
    renderMacroList();
    renderDetails();
    showToast(`${newIds.length} düğüm kopyalandı`);
  }

  function updateNodeParams(nodeId, patch, rerenderDetails) {
    const macro = getActiveMacro();
    if (!macro) return;
    const node = macro.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    node.params = { ...(node.params || {}), ...patch };
    const card = dom.nodesLayer.querySelector(`.ue-node[data-node-id="${CSS.escape(nodeId)}"] .ue-sub`);
    if (card) card.textContent = getNodeSubtitle(node);
    markDirty();
    renderMacroList();
    if (rerenderDetails) renderDetails();
  }

  async function captureCursorForNode(nodeId, mode) {
    const res = await apiRequest('GET', '/macro/cursor');
    if (!res.ok || !res.json || !res.json.ok) {
      showToast('PC fare konumu okunamadı. Sunucu açık mı?', 'err');
      return;
    }
    const { x, y, screenWidth, screenHeight } = res.json;
    if (mode === 'x1y1') {
      updateNodeParams(nodeId, { x1: x, y1: y }, true);
      state.capturedNote = `Başlangıç: ${x}, ${y}`;
    } else if (mode === 'x2y2') {
      updateNodeParams(nodeId, { x2: x, y2: y }, true);
      state.capturedNote = `Bitiş: ${x}, ${y}`;
    } else if (mode === 'pixel') {
      let hex = res.json.colorHex || '';
      if (!hex) {
        const pxRes = await apiRequest('GET', `/macro/pixel?x=${encodeURIComponent(x)}&y=${encodeURIComponent(y)}`);
        if (pxRes.ok && pxRes.json) hex = pxRes.json.colorHex || pxRes.json.hex || '#000000';
      }
      hex = hex || '#000000';
      updateNodeParams(nodeId, { x, y, colorHex: hex }, true);
      state.capturedNote = `Yakalandı: ${x}, ${y} • ${hex}`;
    } else {
      updateNodeParams(nodeId, { x, y, useCoords: true }, true);
      state.capturedNote = `Yakalandı: ${x}, ${y}${screenWidth ? ` (${screenWidth}×${screenHeight})` : ''}`;
    }
    renderDetails();
    showToast(state.capturedNote, 'ok');
  }

  async function captureActiveWindowForNode(nodeId, targetField) {
    const res = await apiRequest('GET', '/macro/active-window');
    if (!res.ok || !res.json) {
      showToast('Aktif pencere bilgisi alınamadı.', 'err');
      return;
    }
    const d = res.json;
    const title = d.title || d.windowTitle || '';
    const proc = d.processName || d.process || '';
    const val = targetField === 'processName' || targetField === 'process_value' ? (proc || title) : (title || proc);
    if (!val) {
      showToast('Pencere bilgisi boş döndü.', 'warn');
      return;
    }
    if (targetField === 'process_value') {
      updateNodeParams(nodeId, { value: val }, true);
    } else {
      updateNodeParams(nodeId, { [targetField]: val }, true);
    }
    state.capturedNote = `Yakalandı: ${val}`;
    renderDetails();
    showToast(state.capturedNote, 'ok');
  }

  async function pickNativeFileForNode(nodeId, fieldName, mode) {
    const res = await requestBridge('pickFile', { mode });
    if (!res || res.canceled || !res.path) return;
    updateNodeParams(nodeId, { [fieldName]: res.path }, true);
    showToast(`Seçildi: ${res.name || res.path}`, 'ok');
  }

  function formatCapturedKey(e) {
    const mods = [];
    if (e.ctrlKey) mods.push('Ctrl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Win');

    const rawKey = e.key;
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(rawKey)) {
      return mods.length === 1 ? mods[0] : '';
    }
    const map = {
      ' ': 'Space', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down',
      ArrowLeft: 'Left', ArrowRight: 'Right', Delete: 'Del', Backspace: 'Backspace',
      Enter: 'Enter', Tab: 'Tab',
    };
    const keyName = map[rawKey] || (rawKey.length === 1 ? rawKey.toUpperCase() : rawKey);
    return mods.length ? `${mods.join('+')}+${keyName}` : keyName;
  }

  function captureConditionKeyFromEvent(e) {
    const rawKey = e.key;
    const code = e.code || '';
    if (rawKey === 'AltGraph') return { key: 'RAlt', keyCode: 0xA5 };
    if (rawKey === 'Control') return { key: 'Ctrl', keyCode: 0x11 };
    if (rawKey === 'Shift') return { key: 'Shift', keyCode: 0x10 };
    if (rawKey === 'Alt') return { key: 'Alt', keyCode: 0x12 };
    if (rawKey === 'Meta') return { key: 'Win', keyCode: 0x5B };
    if (rawKey === 'CapsLock') return { key: 'CapsLock', keyCode: 0x14 };
    if (rawKey === 'NumLock') return { key: 'NumLock', keyCode: 0x90 };
    if (rawKey === 'ScrollLock') return { key: 'ScrollLock', keyCode: 0x91 };
    if (/^Numpad[0-9]$/.test(code)) {
      const digit = Number(code.slice(6));
      return { key: code, keyCode: 0x60 + digit };
    }
    const numpadOps = {
      NumpadAdd: { key: 'NumpadAdd', keyCode: 0x6B },
      NumpadSubtract: { key: 'NumpadSubtract', keyCode: 0x6D },
      NumpadMultiply: { key: 'NumpadMultiply', keyCode: 0x6A },
      NumpadDivide: { key: 'NumpadDivide', keyCode: 0x6F },
      NumpadDecimal: { key: 'NumpadDecimal', keyCode: 0x6E },
    };
    if (numpadOps[code]) return numpadOps[code];
    const map = {
      ' ': 'Space', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down',
      ArrowLeft: 'Left', ArrowRight: 'Right', Delete: 'Del', Backspace: 'Backspace',
      Enter: 'Enter', Tab: 'Tab', Insert: 'Insert', Home: 'Home', End: 'End',
      PageUp: 'PageUp', PageDown: 'PageDown',
    };
    const keyName = map[rawKey] || (rawKey && rawKey.length === 1 ? rawKey.toUpperCase() : String(rawKey || ''));
    if (!keyName) return null;
    const known = findKeyOption(keyName, 0);
    const rawVk = Number(e.keyCode || e.which || 0);
    const vk = known ? known.vk : (rawVk > 0 && rawVk <= 254 ? rawVk : 0);
    return { key: known ? known.key : keyName, keyCode: vk };
  }

  function renderDetails() {
    const macro = getActiveMacro();
    dom.detailsBody.innerHTML = '';
    if (!macro) {
      dom.detailsHeader.textContent = 'Ayrıntılar (Details)';
      dom.detailsBody.innerHTML = '<div class="details-note">Bir makro seçin veya yeni bir makro oluşturun.</div>';
      return;
    }

    const selIds = Array.from(state.selectedNodeIds);
    if (selIds.length > 1) {
      dom.detailsHeader.textContent = `Çoklu Seçim (${selIds.length} Düğüm)`;
      const wrap = document.createElement('div');
      wrap.className = 'details-group';
      wrap.innerHTML = `
        <div class="details-group-title">Toplu İşlemler</div>
        <div class="details-note" style="margin-bottom:10px">${selIds.length} düğüm seçili. Sürükleyerek hepsini birlikte taşıyabilirsiniz.</div>
        <div class="action-btn-grid">
          <button class="btn" id="batchAlignTop">Üstten Hizala</button>
          <button class="btn" id="batchAlignLeft">Soldan Hizala</button>
          <button class="btn" id="batchDup">Kopyala (Ctrl+D)</button>
          <button class="btn btn-danger" id="batchDel">Sil (Del)</button>
        </div>
      `;
      dom.detailsBody.appendChild(wrap);
      wrap.querySelector('#batchAlignTop').addEventListener('click', () => {
        pushUndo();
        const nodes = macro.nodes.filter((n) => state.selectedNodeIds.has(n.id));
        const minY = Math.min(...nodes.map((n) => n.y));
        nodes.forEach((n) => { n.y = minY; });
        markDirty();
        renderGraph();
      });
      wrap.querySelector('#batchAlignLeft').addEventListener('click', () => {
        pushUndo();
        const nodes = macro.nodes.filter((n) => state.selectedNodeIds.has(n.id));
        const minX = Math.min(...nodes.map((n) => n.x));
        nodes.forEach((n) => { n.x = minX; });
        markDirty();
        renderGraph();
      });
      wrap.querySelector('#batchDup').addEventListener('click', duplicateSelection);
      wrap.querySelector('#batchDel').addEventListener('click', deleteSelection);
      return;
    }

    if (selIds.length === 1) {
      const node = macro.nodes.find((n) => n.id === selIds[0]);
      if (node) {
        renderNodeInspector(node);
        return;
      }
    }

    renderMacroMetaInspector(macro);
  }

  function renderMacroMetaInspector(macro) {
    dom.detailsHeader.textContent = 'Makro Özellikleri';

    const g1 = document.createElement('div');
    g1.className = 'details-group';
    g1.innerHTML = `
      <div class="details-group-title">Genel</div>
      <div class="field">
        <label class="field-label">MAKRO ADI</label>
        <input id="metaName" class="input" type="text" maxlength="60" value="${escapeHtml(macro.name)}">
      </div>
      <div class="field">
        <label class="field-label">RENK</label>
        <div id="metaSwatches" class="swatch-grid"></div>
      </div>
      <div class="field">
        <label class="field-label">SİMGE</label>
        <div id="metaIcons" class="chip-wrap"></div>
      </div>
    `;
    dom.detailsBody.appendChild(g1);

    g1.querySelector('#metaName').addEventListener('input', (e) => {
      macro.name = e.target.value;
      dom.macroNameInput.value = macro.name;
      markDirty();
      renderMacroList();
    });

    const swWrap = g1.querySelector('#metaSwatches');
    MACRO_COLORS.forEach((col) => {
      const sw = document.createElement('button');
      sw.className = `swatch${macro.color === col ? ' active' : ''}`;
      sw.style.background = col;
      sw.addEventListener('click', () => {
        macro.color = col;
        markDirty();
        renderMacroList();
        renderDetails();
      });
      swWrap.appendChild(sw);
    });

    const icWrap = g1.querySelector('#metaIcons');
    MACRO_ICONS.forEach((ic) => {
      const ch = document.createElement('button');
      ch.className = `chip${macro.icon === ic.id ? ' active' : ''}`;
      ch.textContent = `${ic.glyph} ${ic.label}`;
      ch.addEventListener('click', () => {
        macro.icon = ic.id;
        markDirty();
        renderMacroList();
        renderDetails();
      });
      icWrap.appendChild(ch);
    });

    const g2 = document.createElement('div');
    g2.className = 'details-group';
    g2.innerHTML = `
      <div class="details-group-title">Tekrar & Çalışma Modu</div>
      <div class="switch-row" id="swRepeatWrap" style="cursor:pointer">
        <div>
          <div class="switch-row-title">Sürekli Tekrarla (Sonsuz ∞)</div>
          <div class="switch-row-sub">Akış bitince başa sarar, durdurulana kadar çalışır</div>
        </div>
        <div class="toggle${macro.repeatInfinite ? ' on' : ''}"></div>
      </div>
      ${macro.repeatInfinite ? `
      <div class="field" style="margin-top:9px">
        <label class="field-label">TEKRAR ARALIĞI (MS)</label>
        <input id="metaRepeatDelay" class="input" type="number" min="15" max="60000" value="${Number(macro.repeatDelayMs) || 100}">
      </div>` : ''}
    `;
    dom.detailsBody.appendChild(g2);

    g2.querySelector('#swRepeatWrap').addEventListener('click', () => {
      macro.repeatInfinite = !macro.repeatInfinite;
      markDirty();
      renderMacroList();
      renderDetails();
    });
    const rd = g2.querySelector('#metaRepeatDelay');
    if (rd) {
      rd.addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        if (Number.isFinite(v)) {
          macro.repeatDelayMs = Math.max(15, Math.min(60000, v));
          markDirty();
        }
      });
    }

    if (state.warningsList.length > 0) {
      const gw = document.createElement('div');
      gw.className = 'details-group';
      gw.style.borderColor = 'rgba(245, 158, 11, 0.55)';
      gw.innerHTML = `
        <div class="details-group-title" style="color:#fde047">Doğrulama Uyarıları (${state.warningsList.length})</div>
        <div class="details-note">${state.warningsList.map((w) => '• ' + escapeHtml(w)).join('<br>')}</div>
      `;
      dom.detailsBody.appendChild(gw);
    }
  }

  function appendField(parent, label, el) {
    const f = document.createElement('div');
    f.className = 'field';
    if (label) {
      const lb = document.createElement('label');
      lb.className = 'field-label';
      lb.textContent = label;
      f.appendChild(lb);
    }
    f.appendChild(el);
    parent.appendChild(f);
    return f;
  }

  function makeInput(val, type, onChange, placeholder) {
    const inp = document.createElement('input');
    inp.className = 'input';
    inp.type = type || 'text';
    inp.value = val == null ? '' : String(val);
    if (placeholder) inp.placeholder = placeholder;
    inp.addEventListener('input', (e) => {
      if (type === 'number') {
        const num = Number(e.target.value);
        onChange(Number.isFinite(num) ? num : 0);
      } else {
        onChange(e.target.value);
      }
    });
    return inp;
  }

  function makeTextarea(val, onChange, placeholder) {
    const ta = document.createElement('textarea');
    ta.className = 'textarea';
    ta.value = val == null ? '' : String(val);
    if (placeholder) ta.placeholder = placeholder;
    ta.addEventListener('input', (e) => onChange(e.target.value));
    return ta;
  }

  function makeChips(options, activeVal, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'chip-wrap';
    options.forEach((opt) => {
      const id = typeof opt === 'object' ? opt.id : opt;
      const label = typeof opt === 'object' ? opt.label : String(opt);
      const btn = document.createElement('button');
      btn.className = `chip${activeVal === id ? ' active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => onPick(id, opt));
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function makeToggleRow(title, sub, checked, onChange) {
    const row = document.createElement('div');
    row.className = 'switch-row';
    row.style.cursor = 'pointer';
    row.innerHTML = `
      <div>
        <div class="switch-row-title">${escapeHtml(title)}</div>
        ${sub ? `<div class="switch-row-sub">${escapeHtml(sub)}</div>` : ''}
      </div>
      <div class="toggle${checked ? ' on' : ''}"></div>
    `;
    row.addEventListener('click', () => onChange(!checked));
    return row;
  }

  function renderConditionControls(container, node) {
    const p = node.params || {};
    const rawCt = p.conditionType || 'active_window';
    const ct = rawCt === 'key_pressed' ? 'keyPressed' : rawCt;

    appendField(
      container,
      'KOŞUL TÜRÜ',
      makeChips(CONDITION_OPTIONS, ct, (val) => {
        if (val === 'keyPressed') {
          const rawVk = Number(p.keyCode);
          const existingVk = Number.isFinite(rawVk) && rawVk > 0 && rawVk <= 254 ? Math.round(rawVk) : 0;
          const fallbackOpt = findKeyOption(p.key, existingVk);
          const patch = {
            conditionType: 'keyPressed',
            mode: p.mode === 'toggle' ? 'toggle' : 'hold',
          };
          if (!p.key && existingVk > 0) {
            patch.key = fallbackOpt ? fallbackOpt.key : formatVkHex(existingVk);
            patch.keyCode = fallbackOpt ? fallbackOpt.vk : existingVk;
          } else if (p.key === undefined && existingVk === 0) {
            patch.key = 'Space';
            patch.keyCode = 0x20;
          }
          updateNodeParams(node.id, patch, true);
        } else {
          updateNodeParams(node.id, { conditionType: val }, true);
        }
      })
    );

    if (ct === 'active_window') {
      appendField(container, 'PENCERE BAŞLIĞI İÇERMELİ', makeInput(p.value || '', 'text', (v) => updateNodeParams(node.id, { value: v }, false), 'Örn: Chrome, Discord, Valorant'));
      const btn = document.createElement('button');
      btn.className = 'btn btn-cyan btn-full';
      btn.textContent = 'Aktif Pencere Başlığını Yakala';
      btn.addEventListener('click', () => captureActiveWindowForNode(node.id, 'value'));
      appendField(container, '', btn);
    } else if (ct === 'process_running') {
      appendField(container, 'ÇALIŞAN SÜREÇ ADI (.EXE)', makeInput(p.value || '', 'text', (v) => updateNodeParams(node.id, { value: v }, false), 'Örn: chrome.exe, Spotify'));
      const btn = document.createElement('button');
      btn.className = 'btn btn-cyan btn-full';
      btn.textContent = 'Aktif Süreci Yakala';
      btn.addEventListener('click', () => captureActiveWindowForNode(node.id, 'process_value'));
      appendField(container, '', btn);
    } else if (ct === 'pixel_color') {
      const btn = document.createElement('button');
      btn.className = 'btn btn-cyan btn-full';
      btn.textContent = 'PC Fare Konumu & Rengi Yakala';
      btn.addEventListener('click', () => captureCursorForNode(node.id, 'pixel'));
      appendField(container, '', btn);

      const row = document.createElement('div');
      row.className = 'field-row';
      const f1 = document.createElement('div');
      appendField(f1, 'X', makeInput(p.x ?? 960, 'number', (v) => updateNodeParams(node.id, { x: v }, false)));
      const f2 = document.createElement('div');
      appendField(f2, 'Y', makeInput(p.y ?? 540, 'number', (v) => updateNodeParams(node.id, { y: v }, false)));
      const f3 = document.createElement('div');
      appendField(f3, 'TOLERANS', makeInput(p.tolerance ?? 18, 'number', (v) => updateNodeParams(node.id, { tolerance: v }, false)));
      row.append(f1, f2, f3);
      container.appendChild(row);

      appendField(container, 'HEX RENK (#RRGGBB)', makeInput(p.colorHex || '#000000', 'text', (v) => updateNodeParams(node.id, { colorHex: v }, false), '#000000'));
    } else if (ct === 'clipboard_contains') {
      appendField(container, 'PANODA ARANACAK METİN', makeInput(p.value || '', 'text', (v) => updateNodeParams(node.id, { value: v }, false), 'Aranan metin...'));
    } else if (ct === 'var_compare') {
      appendField(container, 'DEĞİŞKEN ADI', makeInput(p.varName || 'sayac', 'text', (v) => updateNodeParams(node.id, { varName: v }, false)));
      appendField(container, 'OPERATÖR', makeChips(COMPARE_OP_OPTIONS, p.op || '==', (v) => updateNodeParams(node.id, { op: v }, true)));
      appendField(container, 'KARŞILAŞTIRILAN DEĞER', makeInput(p.value ?? '', 'text', (v) => updateNodeParams(node.id, { value: v }, false), 'Örn: 5 veya true'));
    } else if (ct === 'time_range') {
      const row = document.createElement('div');
      row.className = 'field-row';
      const f1 = document.createElement('div');
      appendField(f1, 'BAŞLANGIÇ (SS:DD)', makeInput(p.startTime || '09:00', 'text', (v) => updateNodeParams(node.id, { startTime: v }, false)));
      const f2 = document.createElement('div');
      appendField(f2, 'BİTİŞ (SS:DD)', makeInput(p.endTime || '18:00', 'text', (v) => updateNodeParams(node.id, { endTime: v }, false)));
      row.append(f1, f2);
      container.appendChild(row);
    } else if (ct === 'keyPressed') {
      const curMode = p.mode === 'toggle' ? 'toggle' : 'hold';
      const rawVkNum = Number(p.keyCode);
      const validSavedVk = Number.isFinite(rawVkNum) && rawVkNum > 0 && rawVkNum <= 254 ? Math.round(rawVkNum) : 0;
      const matchedOpt = findKeyOption(p.key, validSavedVk);
      const curKey = p.key !== undefined && String(p.key).trim() !== ''
        ? String(p.key)
        : (matchedOpt ? matchedOpt.key : (validSavedVk > 0 ? formatVkHex(validSavedVk) : (p.key !== undefined ? String(p.key) : 'Space')));
      const curVk = validSavedVk > 0 ? validSavedVk : (matchedOpt ? matchedOpt.vk : 0);

      appendField(
        container,
        'KONTROL MODU',
        makeChips(KEY_CONDITION_MODES, curMode, (v) => updateNodeParams(node.id, { mode: v }, true))
      );

      let customSnap = !matchedOpt && (curKey || curVk > 0)
        ? { key: curKey, keyCode: curVk }
        : null;

      const sel = document.createElement('select');
      sel.className = 'select';
      let customOptEl = null;
      const ensureCustomOption = (kVal, vkVal) => {
        const label = vkVal > 0
          ? `${kVal || formatVkHex(vkVal)} (${formatVkHex(vkVal)})`
          : `${kVal} (Özel)`;
        if (!customOptEl) {
          customOptEl = document.createElement('option');
          customOptEl.value = '__custom__';
          sel.insertBefore(customOptEl, sel.firstChild);
        }
        customOptEl.textContent = label;
      };
      if (customSnap) {
        ensureCustomOption(customSnap.key, customSnap.keyCode);
        customOptEl.selected = true;
      }
      KEY_CONDITION_GROUPS.forEach((g) => {
        const og = document.createElement('optgroup');
        og.label = g.group;
        g.items.forEach((it) => {
          const opt = document.createElement('option');
          opt.value = it.key;
          opt.textContent = `${it.label} — ${formatVkHex(it.vk)}`;
          if (matchedOpt && matchedOpt.key === it.key) {
            opt.selected = true;
          }
          og.appendChild(opt);
        });
        sel.appendChild(og);
      });
      sel.addEventListener('change', (e) => {
        if (e.target.value === '__custom__') {
          if (customSnap) {
            updateNodeParams(node.id, { key: customSnap.key, keyCode: customSnap.keyCode }, true);
          }
          return;
        }
        const picked = findKeyOption(e.target.value, 0);
        if (picked) {
          updateNodeParams(node.id, { key: picked.key, keyCode: picked.vk }, true);
        }
      });
      appendField(container, 'TUŞ LİSTESİNDEN SEÇ', sel);

      const codeRow = document.createElement('div');
      codeRow.className = 'field-row';
      const pill = document.createElement('div');
      pill.className = 'key-code-pill';
      const updatePillText = (vkVal, keyVal) => {
        if (vkVal > 0) {
          pill.textContent = `VK ${formatVkHex(vkVal)} (${vkVal})`;
        } else if (String(keyVal || '').length > 1 && String(keyVal || '').includes('+')) {
          pill.textContent = 'Kombo';
        } else {
          pill.textContent = 'VK —';
        }
      };
      updatePillText(curVk, curKey);

      let liveCustomVk = !matchedOpt && curVk > 0 ? curVk : 0;

      const keyInp = makeInput(curKey, 'text', (v) => {
        const trimmed = v.trim();
        const resolved = resolveTypedKeySpec(trimmed);
        const isCombo = trimmed.length > 1 && trimmed.includes('+');
        let nextVk = resolved.keyCode;

        if (!trimmed || isCombo) {
          nextVk = 0;
          if (!trimmed) liveCustomVk = 0;
        } else if (nextVk > 0) {
          const matchedPreset = findKeyOption(resolved.key, nextVk);
          liveCustomVk = matchedPreset ? 0 : nextVk;
        } else if (liveCustomVk > 0) {
          nextVk = liveCustomVk;
        }

        updatePillText(nextVk, trimmed);
        const foundOpt = findKeyOption(resolved.key || trimmed, nextVk);
        if (foundOpt) {
          sel.value = foundOpt.key;
        } else if (trimmed) {
          if (nextVk > 0 || isCombo || !customSnap || customSnap.keyCode === 0) {
            customSnap = { key: trimmed, keyCode: nextVk };
            ensureCustomOption(trimmed, nextVk);
          }
          if (customOptEl) {
            sel.value = '__custom__';
          }
        }
        updateNodeParams(node.id, { key: trimmed, keyCode: nextVk }, false);
      }, 'Örn: Space, F6, Shift, 0x75');
      codeRow.append(keyInp, pill);
      appendField(container, 'TUŞ ADI VEYA VK KODU', codeRow);

      const isRec = Boolean(state.recordingKeyField && state.recordingKeyField.nodeId === node.id && state.recordingKeyField.captureKeyCondition);
      const recBtn = document.createElement('button');
      recBtn.className = `btn btn-full btn-rec${isRec ? ' recording' : ''}`;
      recBtn.textContent = isRec ? 'Klavyede bir tuşa basın... (İptal: Tıkla)' : '⌨ Klavyeden Tuş Yakala';
      recBtn.addEventListener('click', () => {
        state.recordingKeyField = isRec ? null : { nodeId: node.id, fieldKey: 'key', captureKeyCondition: true };
        renderDetails();
      });
      appendField(container, '', recBtn);

      const note = document.createElement('div');
      note.className = 'details-note';
      note.textContent = curMode === 'toggle'
        ? 'Aç / Kapa (Toggle): Gerçek Windows tuş durumunu izler; tuşa her basışta Doğru / Yanlış durumu terslenir.'
        : 'Basılı Tut (Hold): Tuş Windows üzerinde o an fiziksel olarak basılıysa Doğru, değilse Yanlış dalı çalışır.';
      container.appendChild(note);
    }
  }

  function renderNodeInspector(node) {
    const def = NODE_DEFS[node.type] || NODE_DEFS.delay;
    const p = node.params || {};
    dom.detailsHeader.textContent = def.title;

    const grp = document.createElement('div');
    grp.className = 'details-group';
    grp.innerHTML = `<div class="details-group-title"><span style="color:${def.color}">${escapeHtml(def.glyph)} ${escapeHtml(def.title)}</span><span>${escapeHtml(node.type)}</span></div>`;
    dom.detailsBody.appendChild(grp);

    const addNote = (txt) => {
      const d = document.createElement('div');
      d.className = 'details-note';
      d.textContent = txt;
      grp.appendChild(d);
    };

    switch (node.type) {
      case 'start':
        addNote('Bu düğüm makronun giriş noktasıdır. Sağdaki Exec çıkış pinini başka bir düğüme sürükleyerek akışı başlatın.');
        break;
      case 'sequence':
        addNote('Önce Then 0 dalını sonuna kadar çalıştırır, ardından sırasıyla Then 1 ve Then 2 dallarını yürütür.');
        break;
      case 'random_branch':
        addNote('Bağlı çıkışlardan (Dal 0, Dal 1, Dal 2) her çalıştırmada birini rastgele seçer.');
        break;
      case 'stop':
        addNote('Akış bu düğüme ulaştığında makro güvenli şekilde sonlanır ve basılı tutulan tuşlar bırakılır.');
        break;
      case 'clear_clipboard':
        addNote('PC panosundaki mevcut metin, görsel veya dosya içeriğini tamamen temizler.');
        break;
      case 'branch':
        renderConditionControls(grp, node);
        break;
      case 'wait_until': {
        renderConditionControls(grp, node);
        const row = document.createElement('div');
        row.className = 'field-row';
        const f1 = document.createElement('div');
        appendField(f1, 'ZAMAN AŞIMI (MS)', makeInput(p.timeoutMs ?? 10000, 'number', (v) => updateNodeParams(node.id, { timeoutMs: v }, false)));
        const f2 = document.createElement('div');
        appendField(f2, 'ARALIK (MS)', makeInput(p.intervalMs ?? 250, 'number', (v) => updateNodeParams(node.id, { intervalMs: v }, false)));
        row.append(f1, f2);
        grp.appendChild(row);
        break;
      }
      case 'set_var': {
        const curOp = p.op || p.mode || 'set';
        appendField(grp, 'DEĞİŞKEN ADI', makeInput(p.name || p.key || 'sayac', 'text', (v) => updateNodeParams(node.id, { name: v }, false)));
        appendField(grp, 'İŞLEM', makeChips(VAR_OP_OPTIONS, curOp, (v) => updateNodeParams(node.id, { op: v }, true)));
        if (curOp === 'cursor') {
          appendField(grp, 'FORMAT', makeChips(
            [{ id: 'x,y', label: 'x,y' }, { id: 'x, y', label: 'x, y' }],
            p.format === 'x, y' ? 'x, y' : 'x,y',
            (v) => updateNodeParams(node.id, { format: v }, true)
          ));
          addNote('Anlık fare koordinatlarını değişkene yazar; ayrıca "<ad>_x" ve "<ad>_y" değişkenlerine X ve Y değerlerini ayrı ayrı kaydeder.');
        } else if (curOp !== 'toggle') {
          appendField(grp, 'DEĞER', makeInput(p.value ?? '1', 'text', (v) => updateNodeParams(node.id, { value: v }, false)));
        }
        break;
      }
      case 'delay':
        appendField(grp, 'BEKLEME TÜRÜ', makeChips(
          [{ id: false, label: 'Sabit Süre' }, { id: true, label: 'Rastgele Aralık' }],
          Boolean(p.random),
          (v) => updateNodeParams(node.id, { random: v }, true)
        ));
        if (p.random) {
          const row = document.createElement('div');
          row.className = 'field-row';
          const f1 = document.createElement('div');
          appendField(f1, 'EN AZ (MS)', makeInput(p.minMs ?? 250, 'number', (v) => updateNodeParams(node.id, { minMs: v }, false)));
          const f2 = document.createElement('div');
          appendField(f2, 'EN ÇOK (MS)', makeInput(p.maxMs ?? 750, 'number', (v) => updateNodeParams(node.id, { maxMs: v }, false)));
          row.append(f1, f2);
          grp.appendChild(row);
        } else {
          appendField(grp, 'SÜRE (MS)', makeInput(p.ms ?? 500, 'number', (v) => updateNodeParams(node.id, { ms: v }, false)));
          appendField(grp, 'HIZLI SEÇİM', makeChips(
            [50, 100, 250, 500, 1000, 2500].map((ms) => ({ id: ms, label: `${ms} ms` })),
            Number(p.ms),
            (v) => updateNodeParams(node.id, { ms: v }, true)
          ));
        }
        break;
      case 'loop':
        appendField(grp, '', makeToggleRow('Sonsuz Döngü (∞)', 'Durdurulana kadar sürekli tekrarlar', Boolean(p.infinite), (v) => updateNodeParams(node.id, { infinite: v }, true)));
        if (!p.infinite) {
          appendField(grp, 'TEKRAR SAYISI', makeInput(p.count ?? 5, 'number', (v) => updateNodeParams(node.id, { count: v }, false)));
          appendField(grp, 'HIZLI SEÇİM', makeChips(
            [2, 3, 5, 10, 25, 50, 100].map((c) => ({ id: c, label: `${c}×` })),
            Number(p.count),
            (v) => updateNodeParams(node.id, { count: v }, true)
          ));
        }
        break;
      case 'run_submacro': {
        const active = getActiveMacro();
        const others = state.macros.filter((m) => !active || m.id !== active.id);
        if (!others.length) {
          addNote('Başka kayıtlı makro yok. Önce sol panelden yeni bir makro oluşturun.');
        } else {
          appendField(grp, 'ALT MAKRO SEÇİN', makeChips(
            others.map((m) => ({ id: m.id, label: m.name })),
            p.macroId || '',
            (id, opt) => updateNodeParams(node.id, { macroId: id, macroName: opt.label }, true)
          ));
        }
        break;
      }
      case 'control_action': {
        const searchInp = makeInput(state.controlSearch, 'text', (v) => {
          state.controlSearch = v;
          renderDetails();
        }, 'Kontrol eylemi ara...');
        appendField(grp, 'EYLEM ARA', searchInp);
        const q = state.controlSearch.trim().toLocaleLowerCase('tr');
        const list = document.createElement('div');
        list.className = 'catalog-list';
        state.catalogActions
          .filter((a) => !q || a.label.toLocaleLowerCase('tr').includes(q) || a.id.toLocaleLowerCase('tr').includes(q) || (a.group || '').toLocaleLowerCase('tr').includes(q))
          .forEach((act) => {
            const row = document.createElement('div');
            row.className = `catalog-row${p.action === act.id ? ' active' : ''}`;
            row.innerHTML = `<span>${escapeHtml(act.label)}</span><span class="catalog-grp">${escapeHtml(act.group || '')}</span>`;
            row.addEventListener('click', () => updateNodeParams(node.id, { action: act.id, label: act.label }, true));
            list.appendChild(row);
          });
        grp.appendChild(list);
        break;
      }
      case 'audio_action':
        appendField(grp, 'SES EYLEMİ', makeChips(AUDIO_ACTION_OPTIONS, p.action || p.mode || 'mute_toggle', (v) => updateNodeParams(node.id, { action: v, mode: v }, true)));
        break;
      case 'media_action':
        appendField(grp, 'MEDYA KOMUTU', makeChips(MEDIA_ACTION_OPTIONS, p.action || 'play_pause', (v) => updateNodeParams(node.id, { action: v }, true)));
        break;
      case 'volume_set':
        appendField(grp, 'SES İŞLEMİ', makeChips(
          [{ id: 'set', label: 'Seviye Ayarla' }, { id: 'mute', label: 'Sessize Al / Aç' }],
          p.mode === 'mute' ? 'mute' : 'set',
          (v) => updateNodeParams(node.id, { mode: v }, true)
        ));
        if (p.mode !== 'mute') {
          appendField(grp, 'SES SEVİYESİ (0-100)', makeInput(p.value ?? 70, 'number', (v) => updateNodeParams(node.id, { value: Math.max(0, Math.min(100, v)) }, false)));
          appendField(grp, 'HIZLI SEÇİM', makeChips(
            [0, 25, 50, 75, 100].map((v) => ({ id: v, label: `%${v}` })),
            Number(p.value),
            (v) => updateNodeParams(node.id, { value: v }, true)
          ));
        }
        break;
      case 'brightness_set':
        appendField(grp, 'PARLAKLIK (0-100)', makeInput(p.value ?? 80, 'number', (v) => updateNodeParams(node.id, { value: Math.max(0, Math.min(100, v)) }, false)));
        appendField(grp, 'HIZLI SEÇİM', makeChips(
          [0, 25, 50, 75, 100].map((v) => ({ id: v, label: `%${v}` })),
          Number(p.value),
          (v) => updateNodeParams(node.id, { value: v }, true)
        ));
        break;
      case 'power_action':
        appendField(grp, 'GÜÇ İŞLEMİ', makeChips(POWER_ACTION_OPTIONS, p.action || p.mode || 'lock', (v) => updateNodeParams(node.id, { action: v, mode: v }, true)));
        break;
      case 'system_action':
        appendField(grp, 'SİSTEM KOMUTU', makeChips(SYSTEM_CMD_OPTIONS, p.command || 'show_desktop', (v) => updateNodeParams(node.id, { command: v }, true)));
        break;
      case 'mouse_move': {
        const moveMode = p.mode === 'rel' ? 'rel' : (p.mode === 'var' ? 'var' : 'abs');
        appendField(grp, 'HAREKET MODU', makeChips(
          [
            { id: 'abs', label: 'Ekran (X, Y)' },
            { id: 'rel', label: 'Göreli (ΔX, ΔY)' },
            { id: 'var', label: 'Değişken (X,Y)' },
          ],
          moveMode,
          (v) => updateNodeParams(node.id, { mode: v }, true)
        ));
        if (moveMode === 'var') {
          appendField(grp, 'DEĞİŞKEN ADI', makeInput(p.varName || '', 'text', (v) => updateNodeParams(node.id, { varName: v }, false), 'Örn: konum'));
          const row = document.createElement('div');
          row.className = 'field-row';
          const f1 = document.createElement('div');
          appendField(f1, 'OFSET X (PX)', makeInput(p.dx ?? 0, 'number', (v) => updateNodeParams(node.id, { dx: v }, false)));
          const f2 = document.createElement('div');
          appendField(f2, 'OFSET Y (PX)', makeInput(p.dy ?? 0, 'number', (v) => updateNodeParams(node.id, { dy: v }, false)));
          row.append(f1, f2);
          grp.appendChild(row);
          addNote('Değişken Ayarla (Fare Konumu) ile kaydedilen <ad>_x / <ad>_y veya "x,y" değerini okur. Değişken yoksa Ekran (X, Y) değerleri kullanılır.');
        } else if (moveMode === 'rel') {
          const row = document.createElement('div');
          row.className = 'field-row';
          const f1 = document.createElement('div');
          appendField(f1, 'ΔX (PX)', makeInput(p.dx ?? 50, 'number', (v) => updateNodeParams(node.id, { dx: v }, false)));
          const f2 = document.createElement('div');
          appendField(f2, 'ΔY (PX)', makeInput(p.dy ?? 0, 'number', (v) => updateNodeParams(node.id, { dy: v }, false)));
          row.append(f1, f2);
          grp.appendChild(row);
        } else {
          const cap = document.createElement('button');
          cap.className = 'btn btn-cyan btn-full';
          cap.textContent = 'PC Fare Konumunu Yakala';
          cap.addEventListener('click', () => captureCursorForNode(node.id, 'xy'));
          appendField(grp, '', cap);
          const row = document.createElement('div');
          row.className = 'field-row';
          const f1 = document.createElement('div');
          appendField(f1, 'HEDEF X', makeInput(p.x ?? 960, 'number', (v) => updateNodeParams(node.id, { x: v }, false)));
          const f2 = document.createElement('div');
          appendField(f2, 'HEDEF Y', makeInput(p.y ?? 540, 'number', (v) => updateNodeParams(node.id, { y: v }, false)));
          row.append(f1, f2);
          grp.appendChild(row);
        }
        appendField(grp, 'GEÇİŞ SÜRESİ (MS, 0 = ANINDA)', makeInput(p.durationMs ?? 0, 'number', (v) => updateNodeParams(node.id, { durationMs: v }, false)));
        break;
      }
      case 'mouse_click': {
        appendField(grp, 'FARE TUŞU', makeChips(
          [{ id: 'left', label: 'Sol' }, { id: 'right', label: 'Sağ' }, { id: 'middle', label: 'Orta' }],
          p.button || 'left',
          (v) => updateNodeParams(node.id, { button: v }, true)
        ));
        appendField(grp, 'TIKLAMA TİPİ', makeChips(
          [{ id: 'single', label: 'Tek' }, { id: 'double', label: 'Çift' }],
          p.clickType === 'double' ? 'double' : 'single',
          (v) => updateNodeParams(node.id, { clickType: v }, true)
        ));
        appendField(grp, '', makeToggleRow('Belirli X, Y Konumuna Tıkla', 'Kapalıysa mevcut fare konumuna tıklar', Boolean(p.useCoords), (v) => updateNodeParams(node.id, { useCoords: v }, true)));
        if (p.useCoords) {
          const cap = document.createElement('button');
          cap.className = 'btn btn-cyan btn-full';
          cap.textContent = 'PC Fare Konumunu Yakala';
          cap.addEventListener('click', () => captureCursorForNode(node.id, 'xy'));
          appendField(grp, '', cap);
          const row = document.createElement('div');
          row.className = 'field-row';
          const f1 = document.createElement('div');
          appendField(f1, 'X', makeInput(p.x ?? 960, 'number', (v) => updateNodeParams(node.id, { x: v }, false)));
          const f2 = document.createElement('div');
          appendField(f2, 'Y', makeInput(p.y ?? 540, 'number', (v) => updateNodeParams(node.id, { y: v }, false)));
          row.append(f1, f2);
          grp.appendChild(row);
        }
        break;
      }
      case 'mouse_hold':
        appendField(grp, 'FARE TUŞU', makeChips(
          [{ id: 'left', label: 'Sol' }, { id: 'right', label: 'Sağ' }, { id: 'middle', label: 'Orta' }],
          p.button || 'left',
          (v) => updateNodeParams(node.id, { button: v }, true)
        ));
        appendField(grp, 'SÜRE (MS, 0 = SÜRESİZ)', makeInput(p.durationMs ?? 0, 'number', (v) => updateNodeParams(node.id, { durationMs: v }, false)));
        break;
      case 'mouse_release':
        appendField(grp, 'BIRAKILACAK TUŞ', makeChips(
          [{ id: 'all', label: 'Tümü' }, { id: 'left', label: 'Sol' }, { id: 'right', label: 'Sağ' }, { id: 'middle', label: 'Orta' }],
          p.button || 'all',
          (v) => updateNodeParams(node.id, { button: v }, true)
        ));
        break;
      case 'mouse_drag': {
        appendField(grp, 'SÜRÜKLEME TUŞU', makeChips(
          [{ id: 'left', label: 'Sol Tuş' }, { id: 'right', label: 'Sağ Tuş' }],
          p.button === 'right' ? 'right' : 'left',
          (v) => updateNodeParams(node.id, { button: v }, true)
        ));
        const cap1 = document.createElement('button');
        cap1.className = 'btn btn-cyan btn-full';
        cap1.textContent = 'Başlangıç Konumunu Yakala (X1, Y1)';
        cap1.addEventListener('click', () => captureCursorForNode(node.id, 'x1y1'));
        appendField(grp, '', cap1);
        const r1 = document.createElement('div');
        r1.className = 'field-row';
        const f1 = document.createElement('div');
        appendField(f1, 'X1', makeInput(p.x1 ?? 400, 'number', (v) => updateNodeParams(node.id, { x1: v }, false)));
        const f2 = document.createElement('div');
        appendField(f2, 'Y1', makeInput(p.y1 ?? 400, 'number', (v) => updateNodeParams(node.id, { y1: v }, false)));
        r1.append(f1, f2);
        grp.appendChild(r1);

        const cap2 = document.createElement('button');
        cap2.className = 'btn btn-cyan btn-full';
        cap2.textContent = 'Bitiş Konumunu Yakala (X2, Y2)';
        cap2.addEventListener('click', () => captureCursorForNode(node.id, 'x2y2'));
        appendField(grp, '', cap2);
        const r2 = document.createElement('div');
        r2.className = 'field-row';
        const f3 = document.createElement('div');
        appendField(f3, 'X2', makeInput(p.x2 ?? 900, 'number', (v) => updateNodeParams(node.id, { x2: v }, false)));
        const f4 = document.createElement('div');
        appendField(f4, 'Y2', makeInput(p.y2 ?? 400, 'number', (v) => updateNodeParams(node.id, { y2: v }, false)));
        r2.append(f3, f4);
        grp.appendChild(r2);

        appendField(grp, 'SÜRE (MS)', makeInput(p.durationMs ?? 350, 'number', (v) => updateNodeParams(node.id, { durationMs: v }, false)));
        break;
      }
      case 'mouse_scroll':
        appendField(grp, 'YÖN', makeChips(
          [{ id: 'up', label: 'Yukarı ↑' }, { id: 'down', label: 'Aşağı ↓' }],
          p.direction === 'up' ? 'up' : 'down',
          (v) => updateNodeParams(node.id, { direction: v }, true)
        ));
        appendField(grp, 'ADIM MİKTARI', makeInput(p.amount ?? 3, 'number', (v) => updateNodeParams(node.id, { amount: v }, false)));
        break;
      case 'key_press':
      case 'key_hold':
      case 'key_release': {
        const fieldKey = node.type === 'key_press' ? 'keys' : 'key';
        const isRec = state.recordingKeyField && state.recordingKeyField.nodeId === node.id;
        appendField(grp, node.type === 'key_press' ? 'TUŞ / KOMBİNASYON' : 'TUŞ ADI', makeInput(p[fieldKey] || '', 'text', (v) => updateNodeParams(node.id, { [fieldKey]: v }, false), 'Örn: Ctrl+Shift+S'));
        const recBtn = document.createElement('button');
        recBtn.className = `btn btn-full btn-rec${isRec ? ' recording' : ''}`;
        recBtn.textContent = isRec ? 'Klavyede bir tuşa basın... (İptal: Tıkla)' : '⌨ Klavyeden Tuş Kaydet';
        recBtn.addEventListener('click', () => {
          state.recordingKeyField = isRec ? null : { nodeId: node.id, fieldKey };
          renderDetails();
        });
        appendField(grp, '', recBtn);
        const presets = node.type === 'key_press' ? KEY_PRESETS : node.type === 'key_release' ? ['all', ...HOLD_KEY_PRESETS.slice(0, 6)] : HOLD_KEY_PRESETS;
        appendField(grp, 'HAZIR TUŞLAR', makeChips(presets, p[fieldKey] || '', (v) => updateNodeParams(node.id, { [fieldKey]: v }, true)));
        if (node.type === 'key_hold') {
          appendField(grp, 'OTOMATİK BIRAKMA (MS, 0 = SÜRESİZ)', makeInput(p.durationMs ?? 0, 'number', (v) => updateNodeParams(node.id, { durationMs: v }, false)));
        }
        break;
      }
      case 'type_text':
        appendField(grp, 'YAZILACAK METİN', makeTextarea(p.text || '', (v) => updateNodeParams(node.id, { text: v }, false), 'Türkçe karakter destekli...'));
        appendField(grp, 'HARF ARASI GECİKME (MS)', makeInput(p.intervalMs ?? 10, 'number', (v) => updateNodeParams(node.id, { intervalMs: v }, false)));
        break;
      case 'paste_text':
        appendField(grp, 'YAPIŞTIRILACAK METİN', makeTextarea(p.text || '', (v) => updateNodeParams(node.id, { text: v }, false), 'Panoya yazıp Ctrl+V gönderir...'));
        break;
      case 'clipboard_set':
        appendField(grp, 'PANOYA YAZILACAK METİN', makeTextarea(p.text || '', (v) => updateNodeParams(node.id, { text: v }, false), 'PC panosuna kopyalanır...'));
        break;
      case 'open_target': {
        appendField(grp, 'UYGULAMA / DOSYA / KLASÖR / URL', makeInput(p.target || '', 'text', (v) => updateNodeParams(node.id, { target: v }, false), 'https://... veya C:\\Program...'));
        const row = document.createElement('div');
        row.className = 'action-btn-grid';
        [
          ['Program (.exe) Seç', 'exe'],
          ['Dosya Seç', 'file'],
          ['Klasör Seç', 'folder'],
        ].forEach(([lbl, mode]) => {
          const b = document.createElement('button');
          b.className = 'btn';
          b.style.flex = '1';
          b.textContent = lbl;
          b.addEventListener('click', () => pickNativeFileForNode(node.id, 'target', mode));
          row.appendChild(b);
        });
        appendField(grp, 'YEREL WINDOWS SEÇİCİ', row);
        break;
      }
      case 'focus_window': {
        appendField(grp, 'PENCERE BAŞLIĞI', makeInput(p.title || p.query || '', 'text', (v) => updateNodeParams(node.id, { title: v, query: v }, false), 'Örn: Visual Studio Code'));
        const b = document.createElement('button');
        b.className = 'btn btn-cyan btn-full';
        b.textContent = 'Aktif Pencereyi Yakala';
        b.addEventListener('click', () => captureActiveWindowForNode(node.id, 'title'));
        appendField(grp, '', b);
        break;
      }
      case 'window_control': {
        appendField(grp, 'PENCERE İŞLEMİ', makeChips(WINDOW_CONTROL_OPTIONS, p.action || p.mode || 'maximize', (v) => updateNodeParams(node.id, { action: v, mode: v }, true)));
        appendField(grp, 'PENCERE BAŞLIĞI (BOŞ = AKTİF)', makeInput(p.title || '', 'text', (v) => updateNodeParams(node.id, { title: v }, false), 'Opsiyonel başlık filtresi'));
        const b = document.createElement('button');
        b.className = 'btn btn-cyan btn-full';
        b.textContent = 'Aktif Pencereyi Yakala';
        b.addEventListener('click', () => captureActiveWindowForNode(node.id, 'title'));
        appendField(grp, '', b);
        break;
      }
      case 'close_process': {
        appendField(grp, 'SÜREÇ ADI (.EXE)', makeInput(p.processName || '', 'text', (v) => updateNodeParams(node.id, { processName: v }, false), 'Örn: notepad.exe'));
        const b = document.createElement('button');
        b.className = 'btn btn-cyan btn-full';
        b.textContent = 'Aktif Süreci Yakala';
        b.addEventListener('click', () => captureActiveWindowForNode(node.id, 'processName'));
        appendField(grp, '', b);
        break;
      }
      case 'screenshot_save': {
        appendField(grp, 'KAYIT YOLU (BOŞ = VARSAYILAN)', makeInput(p.path || '', 'text', (v) => updateNodeParams(node.id, { path: v }, false), 'Pictures\\SirinduzDeck'));
        const b = document.createElement('button');
        b.className = 'btn btn-full';
        b.textContent = 'Klasör Seç';
        b.addEventListener('click', () => pickNativeFileForNode(node.id, 'path', 'folder'));
        appendField(grp, '', b);
        break;
      }
      case 'play_beep': {
        const row = document.createElement('div');
        row.className = 'field-row';
        const f1 = document.createElement('div');
        appendField(f1, 'FREKANS (HZ)', makeInput(p.frequency ?? 880, 'number', (v) => updateNodeParams(node.id, { frequency: v }, false)));
        const f2 = document.createElement('div');
        appendField(f2, 'SÜRE (MS)', makeInput(p.durationMs ?? 200, 'number', (v) => updateNodeParams(node.id, { durationMs: v }, false)));
        row.append(f1, f2);
        grp.appendChild(row);
        break;
      }
      case 'pc_notification':
        appendField(grp, 'BAŞLIK', makeInput(p.title || 'SirinduzDeck', 'text', (v) => updateNodeParams(node.id, { title: v }, false)));
        appendField(grp, 'MESAJ', makeTextarea(p.message || '', (v) => updateNodeParams(node.id, { message: v }, false)));
        break;
      case 'http_request':
        appendField(grp, 'HTTP YÖNTEMİ', makeChips(HTTP_METHODS, p.method || 'GET', (v) => updateNodeParams(node.id, { method: v }, true)));
        appendField(grp, 'URL', makeInput(p.url || 'https://', 'text', (v) => updateNodeParams(node.id, { url: v }, false)));
        if (['POST', 'PUT', 'PATCH'].includes(p.method)) {
          appendField(grp, 'GÖVDE (JSON / METİN)', makeTextarea(p.body || '', (v) => updateNodeParams(node.id, { body: v }, false), '{"durum":"ok"}'));
        }
        break;
      case 'run_cmd':
        appendField(grp, 'CMD / POWERSHELL KOMUTU', makeInput(p.command || '', 'text', (v) => updateNodeParams(node.id, { command: v }, false), 'Örn: echo Merhaba'));
        appendField(grp, 'ÇALIŞMA ŞEKLİ', makeChips(
          [{ id: true, label: 'Bitmesini Bekle' }, { id: false, label: 'Arka Planda' }],
          p.wait !== false,
          (v) => updateNodeParams(node.id, { wait: v }, true)
        ));
        break;
      default:
        addNote(`Bilinmeyen düğüm türü: ${node.type}`);
    }

    if (state.capturedNote) {
      const note = document.createElement('div');
      note.className = 'captured-msg';
      note.textContent = state.capturedNote;
      grp.appendChild(note);
    }

    const warns = state.warningsByNode.get(node.id);
    if (warns && warns.length) {
      const wg = document.createElement('div');
      wg.className = 'details-group';
      wg.style.borderColor = 'rgba(245,158,11,0.55)';
      wg.innerHTML = `<div class="details-group-title" style="color:#fde047">Uyarı</div><div class="details-note">${warns.map(escapeHtml).join('<br>')}</div>`;
      dom.detailsBody.appendChild(wg);
    }

    if (node.type !== 'start') {
      const fg = document.createElement('div');
      fg.className = 'details-group';
      fg.innerHTML = `
        <div class="details-group-title">Düğüm İşlemleri</div>
        <div class="action-btn-grid">
          <button class="btn" id="btnDupNode" style="flex:1">Kopyala</button>
          <button class="btn btn-danger" id="btnDelNode" style="flex:1">Sil</button>
        </div>
      `;
      dom.detailsBody.appendChild(fg);
      fg.querySelector('#btnDupNode').addEventListener('click', duplicateSelection);
      fg.querySelector('#btnDelNode').addEventListener('click', deleteSelection);
    }
  }

  function applyServerProfile(profile, updatedAt) {
    state.profile = deepClone(profile || {});
    state.baseUpdatedAt = Number(updatedAt) || Number(profile && profile.updatedAt) || 0;
    const rawMacros = Array.isArray(state.profile.macros) ? state.profile.macros : [];
    state.macros = rawMacros.length ? rawMacros.map(normalizeMacro) : [createBlankMacro()];

    if (!state.activeMacroId || !state.macros.some((m) => m.id === state.activeMacroId)) {
      state.activeMacroId = state.macros[0].id;
    }
    state.selectedNodeIds.clear();
    state.selectedEdgeId = null;
    state.undoStack = [];
    state.redoStack = [];
    clearDirty();
    renderMacroList();
    renderTemplates();
    renderGraph();
    renderDetails();
    runCompileCheck(false);
  }

  async function saveToPhone() {
    if (!state.device || !state.profile) {
      showToast('Kaydedilecek aktif cihaz yok.', 'err');
      return;
    }
    const cleanMacros = state.macros.map((m) => normalizeMacro(m));
    const partialProfile = { macros: cleanMacros, baseUpdatedAt: state.baseUpdatedAt };
    dom.btnSave.disabled = true;
    try {
      if (hasWebView() && state.device.deviceId) {
        const res = await apiRequest(
          'PUT',
          `/api/devices/${encodeURIComponent(state.device.deviceId)}/profile`,
          { profile: { macros: cleanMacros }, source: 'studio', baseUpdatedAt: state.baseUpdatedAt }
        );
        if (res.ok && res.json && res.json.ok) {
          const nextUpdatedAt = Number(res.json.updatedAt) || Number(res.json.profile && res.json.profile.updatedAt) || state.baseUpdatedAt;
          state.baseUpdatedAt = nextUpdatedAt;
          state.profile = res.json.profile
            ? deepClone(res.json.profile)
            : { ...deepClone(state.profile), macros: cleanMacros, updatedAt: nextUpdatedAt };
          clearDirty();
          showToast('Makrolar telefona kaydedildi', 'ok');
          return;
        }
        if (res.statusCode === 409 || (res.json && res.json.error === 'conflict')) {
          showToast('Profil cihazda güncellendi, güncel sürüm yükleniyor', 'warn');
          if (res.json && res.json.profile) {
            applyServerProfile(res.json.profile, res.json.updatedAt);
          } else {
            postMessage({ type: 'reloadProfile' });
          }
          return;
        }
        showToast((res.json && (res.json.message || res.json.error)) || 'Kaydetme başarısız oldu', 'err');
        return;
      }
      const res = await requestBridge('saveProfile', { profile: partialProfile, baseUpdatedAt: state.baseUpdatedAt });
      if (res && res.ok) {
        const nextUpdatedAt = Number(res.updatedAt) || Number(res.profile && res.profile.updatedAt) || state.baseUpdatedAt;
        state.baseUpdatedAt = nextUpdatedAt;
        state.profile = res.profile
          ? deepClone(res.profile)
          : { ...deepClone(state.profile), macros: cleanMacros, updatedAt: nextUpdatedAt };
        clearDirty();
        showToast('Makrolar telefona kaydedildi', 'ok');
      } else if (
        res &&
        (res.statusCode === 409 ||
          res.status === 409 ||
          res.conflict === true ||
          res.error === 'conflict' ||
          (typeof res.error === 'string' && /\b409\b|conflict|çakışma/i.test(res.error)))
      ) {
        showToast('Profil cihazda güncellendi, güncel sürüm yükleniyor', 'warn');
        if (res.profile) {
          applyServerProfile(res.profile, res.updatedAt);
        } else {
          postMessage({ type: 'reloadProfile' });
        }
      } else {
        showToast((res && res.error) || 'Kaydetme başarısız oldu', 'err');
      }
    } finally {
      dom.btnSave.disabled = false;
    }
  }

  async function runActiveMacroTest() {
    const macro = getActiveMacro();
    if (!macro) return;
    runCompileCheck(false);
    const res = await apiRequest('POST', '/macro/run', { graph: normalizeMacro(macro) });
    if (res.ok && res.json && res.json.ok) {
      state.runState = { running: true, activeMacroId: macro.id, currentNodeId: null };
      updateRunVisuals();
      showToast(res.json.message || `"${macro.name}" çalışıyor`, 'ok');
      scheduleStatusPoll(200);
    } else {
      showToast((res.json && res.json.message) || 'Makro başlatılamadı. Sunucu açık mı?', 'err');
    }
  }

  async function stopRunningMacro() {
    const res = await apiRequest('POST', '/macro/stop', {});
    state.runState = { running: false, activeMacroId: null, currentNodeId: null };
    updateRunVisuals();
    showToast((res.json && res.json.message) || 'Makro durduruldu', 'warn');
  }

  function updateRunVisuals() {
    dom.btnStop.classList.toggle('pulsing', Boolean(state.runState.running));
    updateNodeClasses();
    renderWires();
    renderMacroList();
  }

  function scheduleStatusPoll(delayMs) {
    clearTimeout(pollTimer);
    if (!hasWebView() || !state.device) return;
    pollTimer = setTimeout(async () => {
      const res = await apiRequest('GET', '/macro/status');
      if (res.ok && res.json && res.json.ok) {
        const prev = state.runState;
        const next = {
          running: Boolean(res.json.running),
          activeMacroId: res.json.activeMacroId || null,
          currentNodeId: res.json.currentNodeId || null,
        };
        const changed = prev.running !== next.running || prev.activeMacroId !== next.activeMacroId || prev.currentNodeId !== next.currentNodeId;
        state.runState = next;
        if (changed) updateRunVisuals();
        scheduleStatusPoll(next.running ? 260 : 1800);
      } else {
        scheduleStatusPoll(2800);
      }
    }, delayMs);
  }

  async function fetchServerCatalog() {
    if (!hasWebView()) return;
    const res = await apiRequest('GET', '/macro/catalog');
    if (res.ok && res.json && Array.isArray(res.json.actions) && res.json.actions.length > 0) {
      state.catalogActions = res.json.actions;
    }
  }

  function loadContext(data) {
    state.device = data.device || null;
    if (state.device) {
      dom.deviceDot.classList.toggle('online', Boolean(state.device.online));
      dom.deviceLabel.textContent = state.device.name || state.device.deviceId || 'Cihaz';
    } else {
      dom.deviceDot.classList.remove('online');
      dom.deviceLabel.textContent = 'Cihaz Bekleniyor...';
    }

    if (!state.device || data.error || !data.profile) {
      dom.emptyTitle.textContent = state.device ? 'Profil Alınamadı' : 'Bağlı Cihaz Bulunamadı';
      dom.emptyDesc.textContent = data.error || 'Makro Stüdyosu için telefonun bağlı olması gerekir.';
      dom.emptyOverlay.style.display = 'flex';
      clearTimeout(pollTimer);
      return;
    }

    dom.emptyOverlay.style.display = 'none';
    applyServerProfile(data.profile, data.updatedAt);
    setTimeout(() => frameGraph(false), 20);
    fetchServerCatalog();
    scheduleStatusPoll(600);
  }

  dom.graphWrap.addEventListener('mousedown', (e) => {
    if (e.target.closest('.graph-hud')) return;
    closeContextMenu();
    state.recordingKeyField = null;

    if (e.button === 2 || e.button === 1 || (e.button === 0 && dragState.spaceDown)) {
      dragState.mode = e.button === 2 ? 'panRight' : 'pan';
      dragState.startScreenX = e.clientX;
      dragState.startScreenY = e.clientY;
      dragState.panStartX = state.panX;
      dragState.panStartY = state.panY;
      dragState.moved = false;
      dom.graphWrap.style.cursor = 'grabbing';
      return;
    }

    if (e.button === 0) {
      dragState.mode = 'marquee';
      dragState.startScreenX = e.clientX;
      dragState.startScreenY = e.clientY;
      dragState.moved = false;
      dragState.marqueeAdd = e.shiftKey;
      state.selectedEdgeId = null;
      if (!e.shiftKey) {
        state.selectedNodeIds.clear();
        updateNodeClasses();
        renderWires();
        renderDetails();
      }
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragState.mode) return;
    const dx = e.clientX - dragState.startScreenX;
    const dy = e.clientY - dragState.startScreenY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragState.moved = true;

    if (dragState.mode === 'pan' || dragState.mode === 'panRight') {
      state.panX = Math.round(dragState.panStartX + dx);
      state.panY = Math.round(dragState.panStartY + dy);
      updateTransform();
      return;
    }

    if (dragState.mode === 'nodes') {
      const macro = getActiveMacro();
      if (!macro || !dragState.nodeOrigins) return;
      if (!dragState.moved) return;
      const wdx = dx / state.zoom;
      const wdy = dy / state.zoom;
      dragState.nodeOrigins.forEach((orig, nid) => {
        const n = macro.nodes.find((x) => x.id === nid);
        if (!n) return;
        n.x = Math.round((orig.x + wdx) / 4) * 4;
        n.y = Math.round((orig.y + wdy) / 4) * 4;
        const el = dom.nodesLayer.querySelector(`.ue-node[data-node-id="${CSS.escape(nid)}"]`);
        if (el) {
          el.style.left = `${n.x}px`;
          el.style.top = `${n.y}px`;
        }
      });
      renderWires();
      return;
    }

    if (dragState.mode === 'wire') {
      const wPos = screenToWorld(e.clientX, e.clientY);
      dragState.wireMouseX = wPos.x;
      dragState.wireMouseY = wPos.y;
      updateDraftWire();
      return;
    }

    if (dragState.mode === 'marquee') {
      if (!dragState.moved) return;
      const rect = dom.graphWrap.getBoundingClientRect();
      const x1 = Math.min(dragState.startScreenX, e.clientX) - rect.left;
      const y1 = Math.min(dragState.startScreenY, e.clientY) - rect.top;
      const x2 = Math.max(dragState.startScreenX, e.clientX) - rect.left;
      const y2 = Math.max(dragState.startScreenY, e.clientY) - rect.top;
      dom.marquee.style.display = 'block';
      dom.marquee.style.left = `${x1}px`;
      dom.marquee.style.top = `${y1}px`;
      dom.marquee.style.width = `${x2 - x1}px`;
      dom.marquee.style.height = `${y2 - y1}px`;

      const macro = getActiveMacro();
      if (!macro) return;
      const wx1 = (x1 - state.panX) / state.zoom;
      const wy1 = (y1 - state.panY) / state.zoom;
      const wx2 = (x2 - state.panX) / state.zoom;
      const wy2 = (y2 - state.panY) / state.zoom;
      if (!dragState.marqueeAdd) state.selectedNodeIds.clear();
      macro.nodes.forEach((n) => {
        const nh = getNodeHeight(n);
        if (n.x < wx2 && n.x + NODE_W > wx1 && n.y < wy2 && n.y + nh > wy1) {
          state.selectedNodeIds.add(n.id);
        }
      });
      updateNodeClasses();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (!dragState.mode) return;
    const mode = dragState.mode;
    const moved = dragState.moved;
    const wf = dragState.wireFrom;
    dragState.mode = null;
    dragState.wireFrom = null;
    dragState.nodeOrigins = null;
    dom.graphWrap.style.cursor = 'default';
    dom.marquee.style.display = 'none';
    dom.draftWire.style.display = 'none';

    if (mode === 'panRight' && !moved) {
      openContextMenu(e.clientX, e.clientY, null);
      return;
    }

    if (mode === 'nodes' && moved) {
      pushUndo();
      markDirty();
      return;
    }

    if (mode === 'marquee') {
      renderDetails();
      return;
    }

    if (mode === 'wire' && wf) {
      const targetEl = document.elementFromPoint(e.clientX, e.clientY);
      const pinEl = targetEl && targetEl.closest ? targetEl.closest('.ue-pin') : null;
      if (pinEl) {
        const tType = pinEl.getAttribute('data-pin-type');
        const tNode = pinEl.getAttribute('data-node-id');
        const tPin = pinEl.getAttribute('data-pin-id');
        if (wf.pinType === 'out' && tType === 'in') {
          connectPins(wf.nodeId, wf.pinId, tNode);
          return;
        }
        if (wf.pinType === 'in' && tType === 'out') {
          connectPins(tNode, tPin, wf.nodeId);
          return;
        }
      }
      const nodeEl = targetEl && targetEl.closest ? targetEl.closest('.ue-node') : null;
      if (nodeEl && wf.pinType === 'out') {
        const tNode = nodeEl.getAttribute('data-node-id');
        if (tNode && tNode !== wf.nodeId) {
          connectPins(wf.nodeId, wf.pinId, tNode);
          return;
        }
      }
      if (moved) {
        openContextMenu(e.clientX, e.clientY, wf);
      }
    }
  });

  dom.graphWrap.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  dom.graphWrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = dom.graphWrap.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const prevZoom = state.zoom;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prevZoom * factor)) * 100) / 100;
    const wx = (mx - state.panX) / prevZoom;
    const wy = (my - state.panY) / prevZoom;
    state.zoom = nextZoom;
    state.panX = Math.round(mx - wx * nextZoom);
    state.panY = Math.round(my - wy * nextZoom);
    updateTransform();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (state.recordingKeyField) {
      e.preventDefault();
      e.stopPropagation();
      if (state.recordingKeyField.captureKeyCondition) {
        const hit = captureConditionKeyFromEvent(e);
        if (hit && hit.key) {
          const { nodeId } = state.recordingKeyField;
          state.recordingKeyField = null;
          updateNodeParams(nodeId, { key: hit.key, keyCode: hit.keyCode || 0 }, true);
          showToast(`Tuş yakalandı: ${hit.key}${hit.keyCode ? ' (' + formatVkHex(hit.keyCode) + ')' : ''}`, 'ok');
        }
        return;
      }
      const captured = formatCapturedKey(e);
      if (captured) {
        const { nodeId, fieldKey } = state.recordingKeyField;
        state.recordingKeyField = null;
        updateNodeParams(nodeId, { [fieldKey]: captured }, true);
        showToast(`Tuş kaydedildi: ${captured}`, 'ok');
      }
      return;
    }

    if (ctxState.open) {
      if (e.key === 'Escape') {
        closeContextMenu();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (ctxState.flatItems.length) {
          ctxState.focusIndex = (ctxState.focusIndex + 1) % ctxState.flatItems.length;
          renderContextMenuList();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (ctxState.flatItems.length) {
          ctxState.focusIndex = (ctxState.focusIndex - 1 + ctxState.flatItems.length) % ctxState.flatItems.length;
          renderContextMenuList();
        }
      } else if (e.key === 'Enter' && ctxState.flatItems.length) {
        e.preventDefault();
        const picked = ctxState.flatItems[ctxState.focusIndex] || ctxState.flatItems[0];
        if (picked) {
          const offsetX = ctxState.connect && ctxState.connect.pinType === 'in' ? -NODE_W + 16 : -16;
          spawnNodeAt(picked.type, ctxState.worldX + offsetX, ctxState.worldY - PIN_BASE_Y, ctxState.connect);
          closeContextMenu();
        }
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveToPhone();
      return;
    }

    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

    if (e.code === 'Space') {
      dragState.spaceDown = true;
      dom.graphWrap.style.cursor = 'grab';
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteSelection();
    } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      frameGraph(true);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      applyUndoRedo(state.undoStack, state.redoStack, 'Geri alındı');
    } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      applyUndoRedo(state.redoStack, state.undoStack, 'Yinelendi');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      duplicateSelection();
    } else if (e.key === 'Escape') {
      state.selectedNodeIds.clear();
      state.selectedEdgeId = null;
      updateNodeClasses();
      renderWires();
      renderDetails();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      dragState.spaceDown = false;
      if (!dragState.mode) dom.graphWrap.style.cursor = 'default';
    }
  });

  dom.ctxSearch.addEventListener('input', () => {
    ctxState.focusIndex = 0;
    renderContextMenuList();
  });

  window.addEventListener('mousedown', (e) => {
    if (ctxState.open && !e.target.closest('#ctxMenu')) {
      closeContextMenu();
    }
  });

  dom.macroNameInput.addEventListener('input', (e) => {
    const m = getActiveMacro();
    if (!m) return;
    m.name = e.target.value;
    markDirty();
    renderMacroList();
    if (state.selectedNodeIds.size === 0) {
      const inp = document.getElementById('metaName');
      if (inp && document.activeElement !== inp) inp.value = m.name;
    }
  });

  dom.btnNewMacro.addEventListener('click', () => {
    const blank = createBlankMacro();
    state.macros.push(blank);
    selectMacro(blank.id);
    markDirty();
    showToast('Yeni boş makro oluşturuldu');
  });

  dom.btnTplToggle.addEventListener('click', () => {
    state.tplOpen = !state.tplOpen;
    renderTemplates();
  });

  dom.btnCompile.addEventListener('click', () => runCompileCheck(true));
  dom.btnRun.addEventListener('click', runActiveMacroTest);
  dom.btnStop.addEventListener('click', stopRunningMacro);
  dom.btnAutoLayout.addEventListener('click', autoArrangeActiveGraph);
  dom.btnFocus.addEventListener('click', () => frameGraph(false));
  dom.btnReload.addEventListener('click', () => postMessage({ type: 'reloadProfile' }));
  dom.btnEmptyReload.addEventListener('click', () => postMessage({ type: 'reloadProfile' }));
  dom.btnSave.addEventListener('click', saveToPhone);

  dom.btnZoomOut.addEventListener('click', () => {
    state.zoom = Math.max(MIN_ZOOM, Math.round((state.zoom - 0.15) * 100) / 100);
    updateTransform();
  });
  dom.btnZoomIn.addEventListener('click', () => {
    state.zoom = Math.min(MAX_ZOOM, Math.round((state.zoom + 0.15) * 100) / 100);
    updateTransform();
  });
  dom.btnAddNodeHud.addEventListener('click', () => {
    const rect = dom.graphWrap.getBoundingClientRect();
    openContextMenu(rect.left + rect.width / 2 - 150, rect.top + 80, null);
  });

  if (hasWebView()) {
    window.chrome.webview.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.requestId && pendingReqs.has(data.requestId)) {
        const resolver = pendingReqs.get(data.requestId);
        pendingReqs.delete(data.requestId);
        resolver(data);
        return;
      }
      if (data.type === 'context') {
        loadContext(data);
      } else if (data.type === 'bridgeError') {
        showToast(data.message || 'Köprü hatası', 'err');
      }
    });
    postMessage({ type: 'ready' });
  } else {
    loadContext({
      device: { deviceId: 'preview', name: 'Önizleme', online: true },
      profile: { macros: [buildTemplateFromSpec(STARTER_TEMPLATES[0])] },
    });
  }
})();
