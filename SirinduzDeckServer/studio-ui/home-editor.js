(function () {
  const webview = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const SNAP = 0.5;
  const COLORS = ['#1D70F5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4'];

  const WIDGET_TYPES = [
    { id: 'shortcut', label: 'Kısayol / Program', icon: '⚡', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'], isShortcut: true },
    { id: 'clock', label: 'Saat', icon: '🕒', w: 2, h: 2, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '3x2', '4x2'] },
    { id: 'media', label: 'Medya', icon: '🎵', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '3x2', '4x1'] },
    { id: 'date', label: 'Tarih', icon: '📅', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'weather', label: 'Hava Durumu', icon: '⛅', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'perf', label: 'Performans', icon: '📊', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '1x2', '2x2', '3x2', '4x2', '4x3'] },
    { id: 'quick', label: 'Hızlı İşlemler', icon: '⚙️', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '4x1'] },
    { id: 'timer', label: 'Zamanlayıcı', icon: '⏱️', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'system', label: 'Sistem', icon: '🖥️', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'calendar', label: 'Takvim', icon: '🗓️', w: 2, h: 2, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '3x2'] },
    { id: 'world', label: 'Dünya Saati', icon: '🌍', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '4x1'] },
    { id: 'progress', label: 'İlerleme', icon: '⏳', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'countdown', label: 'Geri Sayım', icon: '⏳', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'moon', label: 'Ay Evresi', icon: '🌙', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'greeting', label: 'Karşılama', icon: '👋', w: 2, h: 1, sizes: ['0.5x0.5', '2x1', '2x2', '4x1'] },
    { id: 'forecast', label: 'Günlük Tahmin', icon: '🌦️', w: 2, h: 1, sizes: ['0.5x0.5', '2x1', '2x2', '3x2', '4x1'] },
    { id: 'hourly', label: 'Saatlik Tahmin', icon: '🌡️', w: 2, h: 1, sizes: ['0.5x0.5', '2x1', '2x2', '3x1', '4x1'] },
    { id: 'sun', label: 'Güneş', icon: '☀️', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'wxdetail', label: 'Hava Detayı', icon: '💨', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'cpu', label: 'CPU', icon: '🧠', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'ram', label: 'RAM', icon: '💾', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'gpu', label: 'GPU', icon: '🎮', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'network', label: 'Ağ', icon: '🌐', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'storage', label: 'Depolama', icon: '💿', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'battery', label: 'Pil', icon: '🔋', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1'] },
    { id: 'batteryHub', label: 'Pil Merkezi', icon: '🔌', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '1x2', '2x2', '3x2', '4x1', '4x2'] },
    { id: 'procs', label: 'İşlemler', icon: '📋', w: 2, h: 2, sizes: ['0.5x0.5', '2x1', '2x2', '3x2'] },
    { id: 'volume', label: 'Ses', icon: '🔊', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'power', label: 'Güç', icon: '⏻', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '4x1'] },
    { id: 'apps', label: 'Uygulamalar', icon: '📱', w: 2, h: 2, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '4x1', '4x2'] },
    { id: 'shortcuts', label: 'Kısayollar', icon: '🧩', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '3x2', '4x1', '4x2'] },
    { id: 'youtube', label: 'YouTube', icon: '▶️', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'clipboard', label: 'Pano', icon: '📋', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] },
    { id: 'recents', label: 'Son Kullanılanlar', icon: '🕘', w: 2, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2', '4x1'] }
  ];

  const TYPE_MAP = {};
  WIDGET_TYPES.forEach((t) => { TYPE_MAP[t.id] = t; });

  const state = {
    device: null,
    profile: null,
    updatedAt: 0,
    error: '',
    activeTab: 'home',
    orientation: 'landscape',
    cellPx: 96,
    lockedCellPx: null,
    selectedId: null,
    dirty: false,
    pendingSaveId: null,
    pendingPicks: {},
    drag: null,
    dropTimer: null
  };

  const el = {
    deviceDot: document.getElementById('deviceDot'),
    deviceName: document.getElementById('deviceName'),
    deviceMeta: document.getElementById('deviceMeta'),
    tabSelect: document.getElementById('tabSelect'),
    orientToggle: document.getElementById('orientToggle'),
    dirtyPill: document.getElementById('dirtyPill'),
    btnAdd: document.getElementById('btnAdd'),
    btnAutoArrange: document.getElementById('btnAutoArrange'),
    btnReload: document.getElementById('btnReload'),
    btnSave: document.getElementById('btnSave'),
    canvasWrap: document.getElementById('canvasWrap'),
    inspector: document.getElementById('inspector'),
    addModal: document.getElementById('addModal'),
    addModalBody: document.getElementById('addModalBody'),
    btnCloseModal: document.getElementById('btnCloseModal'),
    lockOverlay: document.getElementById('lockOverlay'),
    lockTitle: document.getElementById('lockTitle'),
    lockDesc: document.getElementById('lockDesc'),
    btnLockReload: document.getElementById('btnLockReload'),
    toast: document.getElementById('toast')
  };

  let toastTimer = null;
  function showToast(msg, kind) {
    el.toast.textContent = msg;
    el.toast.className = 'toast show ' + (kind === 'err' ? 'err' : 'ok');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.className = 'toast'; }, 2600);
  }

  function postToHost(msg) {
    if (webview) webview.postMessage(msg);
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function snapHalf(val) {
    return Math.round(val / SNAP) * SNAP;
  }

  function calcGap(cellPx) {
    return Math.max(3, Math.round(cellPx * 0.045));
  }

  function isDeviceConnected() {
    return Boolean(state.device && state.device.online !== false && state.profile && !state.error);
  }

  function updateLockOverlay() {
    if (!el.lockOverlay) return;
    if (isDeviceConnected()) {
      el.lockOverlay.classList.remove('show');
      return;
    }
    if (state.error) {
      el.lockTitle.textContent = 'Profil Yüklenemedi';
      el.lockDesc.textContent = state.error;
    } else {
      el.lockTitle.textContent = 'Bağlı Cihaz Bulunamadı';
      el.lockDesc.textContent = 'Ana Ekran Düzenleyici için telefonun bağlı olması gerekir.';
    }
    el.lockOverlay.classList.add('show');
  }

  function getGridMetrics() {
    const scr = state.device && state.device.screen;
    const sw = scr && Number(scr.width) > 0 ? Number(scr.width) : 414;
    const sh = scr && Number(scr.height) > 0 ? Number(scr.height) : 896;
    const landW = Math.max(sw, sh);
    const portW = Math.min(sw, sh);
    const isLand = state.orientation === 'landscape';
    const halfCols = isLand
      ? (landW >= 1180 ? 12 : landW >= 900 ? 10 : landW >= 560 ? 8 : 6)
      : (portW >= 760 ? 8 : portW >= 520 ? 6 : 4);
    return {
      isLand,
      orientKey: isLand ? 'posLandscape' : 'posPortrait',
      halfCols,
      cols: halfCols / 2,
      baseRows: isLand ? 2 : 4
    };
  }

  function getWidgetDef(id) {
    if (isShortcutId(id)) return TYPE_MAP.shortcut;
    return TYPE_MAP[id] || { id, label: id, icon: '🧩', w: 1, h: 1, sizes: ['0.5x0.5', '1x1', '2x1', '2x2'] };
  }

  function parseRawSize(str) {
    if (typeof str !== 'string') return null;
    const m = str.match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/);
    if (!m) return null;
    return { w: Number(m[1]), h: Number(m[2]) };
  }

  function getAllowedSizesForWidget(id, maxCols) {
    const def = getWidgetDef(id);
    const list = Array.isArray(def.sizes) && def.sizes.length ? def.sizes : ['0.5x0.5', '1x1', '2x1', '2x2'];
    const filtered = list.filter((s) => {
      const p = parseRawSize(s);
      return p && p.w <= maxCols;
    });
    return filtered.length ? filtered : ['0.5x0.5', '1x1'];
  }

  function findClosestAllowedSize(id, targetW, targetH, maxCols) {
    const allowed = getAllowedSizesForWidget(id, maxCols);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < allowed.length; i++) {
      const p = parseRawSize(allowed[i]);
      if (!p) continue;
      const dw = p.w - targetW;
      const dh = p.h - targetH;
      const dist = dw * dw + dh * dh;
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    return best || { w: 1, h: 1 };
  }

  function normalizeSize(w, h, maxCols, id) {
    if (id) return findClosestAllowedSize(id, w, h, maxCols);
    const nw = Number(w);
    const nh = Number(h);
    if (nw <= 0.75 && nh <= 0.75) return { w: 0.5, h: 0.5 };
    return {
      w: clamp(Math.round(Number.isFinite(nw) ? nw : 1), 1, maxCols),
      h: clamp(Math.round(Number.isFinite(nh) ? nh : 1), 1, 4)
    };
  }

  function parseSizeStr(str, maxCols, id) {
    const raw = parseRawSize(str);
    if (!raw) return null;
    return normalizeSize(raw.w, raw.h, maxCols, id);
  }

  function setDirty(flag) {
    state.dirty = Boolean(flag);
    el.dirtyPill.classList.toggle('show', state.dirty);
    el.btnSave.disabled = !isDeviceConnected();
  }

  const DEFAULT_BATTERY_HUB = {
    refreshIntervalSec: 20,
    displayMode: 'both',
    showPhone: true,
    showUnavailable: true,
    showRemainingTime: true,
    maxDevices: 4,
    devicePrefs: {}
  };

  function ensureBatteryHub(l) {
    if (!l || typeof l !== 'object') return null;
    const prev = l.batteryHub && typeof l.batteryHub === 'object' && !Array.isArray(l.batteryHub)
      ? l.batteryHub
      : {};
    const preservedPrefs = prev.devicePrefs && typeof prev.devicePrefs === 'object' && !Array.isArray(prev.devicePrefs)
      ? prev.devicePrefs
      : {};
    const intervalRaw = Number(prev.refreshIntervalSec);
    const refreshIntervalSec = Number.isFinite(intervalRaw)
      ? clamp(Math.round(intervalRaw), 5, 600)
      : DEFAULT_BATTERY_HUB.refreshIntervalSec;
    const displayMode = ['both', 'percent', 'bar'].includes(prev.displayMode)
      ? prev.displayMode
      : DEFAULT_BATTERY_HUB.displayMode;
    const maxRaw = Number(prev.maxDevices);
    const maxDevices = Number.isFinite(maxRaw)
      ? clamp(Math.round(maxRaw), 1, 12)
      : DEFAULT_BATTERY_HUB.maxDevices;
    l.batteryHub = {
      ...prev,
      refreshIntervalSec,
      displayMode,
      showPhone: typeof prev.showPhone === 'boolean' ? prev.showPhone : DEFAULT_BATTERY_HUB.showPhone,
      showUnavailable: typeof prev.showUnavailable === 'boolean' ? prev.showUnavailable : DEFAULT_BATTERY_HUB.showUnavailable,
      showRemainingTime: typeof prev.showRemainingTime === 'boolean' ? prev.showRemainingTime : DEFAULT_BATTERY_HUB.showRemainingTime,
      maxDevices,
      devicePrefs: preservedPrefs
    };
    return l.batteryHub;
  }

  function ensureLayout() {
    if (!state.profile || typeof state.profile !== 'object') return null;
    if (!state.profile.layout || typeof state.profile.layout !== 'object') state.profile.layout = {};
    const l = state.profile.layout;
    if (!l.widgets || typeof l.widgets !== 'object') l.widgets = {};
    if (!Array.isArray(l.widgets.order)) l.widgets.order = ['clock', 'media', 'date'];
    if (!Array.isArray(l.widgets.hidden)) l.widgets.hidden = [];
    if (!l.widgets.positions || typeof l.widgets.positions !== 'object') l.widgets.positions = {};
    if (!l.widgetPositions || typeof l.widgetPositions !== 'object') l.widgetPositions = {};
    if (!l.widgetSizes || typeof l.widgetSizes !== 'object') l.widgetSizes = {};
    if (!l.shortcutsMap || typeof l.shortcutsMap !== 'object') l.shortcutsMap = {};
    if (!l.pageItems || typeof l.pageItems !== 'object') l.pageItems = {};
    if (!Array.isArray(l.customTabs)) l.customTabs = [];
    ensureBatteryHub(l);
    return l;
  }

  function getActiveIds() {
    const l = ensureLayout();
    if (!l) return [];
    if (state.activeTab === 'home') {
      const hidden = new Set(l.widgets.hidden);
      return l.widgets.order.filter((id) => !hidden.has(id));
    }
    const items = l.pageItems[state.activeTab];
    return Array.isArray(items) ? items : [];
  }

  function isShortcutId(id) {
    return id === 'shortcut' || (typeof id === 'string' && id.startsWith('shortcut_'));
  }

  function getShortcutData(id) {
    const l = ensureLayout();
    if (!l) return null;
    if (id === 'shortcut') {
      if (!l.shortcut || typeof l.shortcut !== 'object') {
        l.shortcut = { type: 'open_target', target: '', cmd: null, macroId: '', label: '', icon: '', customIcon: '' };
      }
      return l.shortcut;
    }
    if (id.startsWith('shortcut_')) {
      if (!l.shortcutsMap[id] || typeof l.shortcutsMap[id] !== 'object') {
        l.shortcutsMap[id] = { type: 'open_target', target: '', cmd: null, macroId: '', label: '', icon: '', customIcon: '' };
      }
      return l.shortcutsMap[id];
    }
    return null;
  }

  function getWidgetSize(id) {
    const l = ensureLayout();
    const { cols } = getGridMetrics();
    const def = getWidgetDef(id);
    const parsed = l && parseSizeStr(l.widgetSizes && l.widgetSizes[id], cols, id);
    if (parsed) return parsed;
    return normalizeSize(def.w, def.h, cols, id);
  }

  function applyWidgetSize(id, nextSize) {
    const l = ensureLayout();
    const { cols } = getGridMetrics();
    const norm = normalizeSize(nextSize.w, nextSize.h, cols, id);
    if (isAutoArrange()) {
      l.widgetSizes[id] = norm.w + 'x' + norm.h;
    } else {
      const cur = getWidgetRect(id);
      setWidgetRect(id, { x: cur.x, y: cur.y, w: norm.w, h: norm.h });
    }
    setDirty(true);
    renderCanvas();
    renderInspector();
  }

  function cycleWidgetSize(id) {
    const { cols } = getGridMetrics();
    const allowed = getAllowedSizesForWidget(id, cols);
    const cur = getWidgetSize(id);
    const curKey = cur.w + 'x' + cur.h;
    const idx = allowed.indexOf(curKey);
    const nextKey = allowed[(idx + 1) % allowed.length];
    const parsed = parseRawSize(nextKey);
    if (parsed) applyWidgetSize(id, parsed);
  }

  function slotsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function packHalfLayout(items, totalHalfCols) {
    const hCols = Math.max(2, totalHalfCols);
    const occ = [];
    const ensure = (r) => { while (occ.length <= r) occ.push(new Array(hCols).fill(false)); };
    const slots = {};
    let maxHalfRows = 0;
    items.forEach((it) => {
      const gw = Math.min(hCols, Math.max(1, it.gw));
      const gh = Math.max(1, it.gh);
      let placed = false;
      for (let gy = 0; !placed; gy++) {
        ensure(gy + gh - 1);
        for (let gx = 0; gx + gw <= hCols && !placed; gx++) {
          let ok = true;
          for (let dy = 0; dy < gh && ok; dy++) {
            for (let dx = 0; dx < gw; dx++) {
              if (occ[gy + dy][gx + dx]) { ok = false; break; }
            }
          }
          if (ok) {
            for (let dy = 0; dy < gh; dy++) {
              for (let dx = 0; dx < gw; dx++) occ[gy + dy][gx + dx] = true;
            }
            slots[it.id] = { gx, gy, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
            maxHalfRows = Math.max(maxHalfRows, gy + gh);
            placed = true;
          }
        }
      }
    });
    return { slots, maxHalfRows };
  }

  function findNearestFreeSlot(placedList, targetGx, targetGy, gw, gh, totalHalfCols) {
    const hCols = Math.max(2, totalHalfCols);
    const clampedGx = Math.max(0, Math.min(hCols - gw, targetGx));
    const clampedGy = Math.max(0, targetGy);
    const isFree = (gx, gy) => {
      for (let i = 0; i < placedList.length; i++) {
        const p = placedList[i];
        if (slotsOverlap(gx, gy, gw, gh, p.gx, p.gy, p.gw, p.gh)) return false;
      }
      return true;
    };
    if (isFree(clampedGx, clampedGy)) return { gx: clampedGx, gy: clampedGy };
    let maxBottom = clampedGy;
    for (let i = 0; i < placedList.length; i++) {
      maxBottom = Math.max(maxBottom, placedList[i].gy + placedList[i].gh);
    }
    const searchLimitY = maxBottom + gh + 4;
    let best = null;
    let bestDist = Infinity;
    for (let gy = 0; gy <= searchLimitY; gy++) {
      for (let gx = 0; gx + gw <= hCols; gx++) {
        if (!isFree(gx, gy)) continue;
        const dist = (gx - clampedGx) * (gx - clampedGx) + (gy - clampedGy) * (gy - clampedGy);
        if (dist < bestDist) { bestDist = dist; best = { gx, gy }; }
      }
    }
    return best || { gx: 0, gy: maxBottom };
  }

  function readSavedOrientPos(posMap, id, orientKey) {
    const entry = posMap && posMap[id];
    if (!entry || typeof entry !== 'object') return null;
    const ori = entry[orientKey];
    if (ori && Number.isFinite(Number(ori.gx)) && Number.isFinite(Number(ori.gy))) {
      return { gx: Math.max(0, Math.round(Number(ori.gx))), gy: Math.max(0, Math.round(Number(ori.gy))) };
    }
    if (orientKey === 'posLandscape' && Number.isFinite(Number(entry.x)) && Number.isFinite(Number(entry.y))) {
      return { gx: Math.max(0, Math.round(Number(entry.x) * 2)), gy: Math.max(0, Math.round(Number(entry.y) * 2)) };
    }
    return null;
  }

  function isAutoArrange() {
    const l = ensureLayout();
    return l ? l.autoArrangeWidgets !== false : true;
  }

  function reorderActiveItem(id, hitId) {
    const l = ensureLayout();
    if (!l || id === hitId) return false;
    const arr = state.activeTab === 'home' ? l.widgets.order : l.pageItems[state.activeTab];
    if (!Array.isArray(arr)) return false;
    const from = arr.indexOf(id);
    const to = arr.indexOf(hitId);
    if (from < 0 || to < 0 || from === to) return false;
    arr.splice(from, 1);
    arr.splice(to, 0, id);
    return true;
  }

  function resolveActiveLayout() {
    const l = ensureLayout();
    const { orientKey, halfCols } = getGridMetrics();
    const ids = getActiveIds();
    const items = ids.map((id) => {
      const sz = getWidgetSize(id);
      const gw = Math.min(halfCols, Math.max(1, Math.round(sz.w * 2)));
      const gh = Math.max(1, Math.round(sz.h * 2));
      return { id, gw, gh, wUnits: gw / 2, hUnits: gh / 2 };
    });
    const packed = packHalfLayout(items, halfCols);
    if (isAutoArrange()) {
      const slots = {};
      Object.keys(packed.slots).forEach((id) => {
        const s = packed.slots[id];
        slots[id] = { id, gx: s.gx, gy: s.gy, gw: s.gw, gh: s.gh, x: s.gx / 2, y: s.gy / 2, w: s.gw / 2, h: s.gh / 2 };
      });
      return { slots, maxHalfRows: packed.maxHalfRows };
    }
    const posMap = { ...(l ? l.widgets.positions : {}), ...(l ? l.widgetPositions : {}) };
    const slots = {};
    const placed = [];
    let maxHalfRows = 0;

    items.forEach((it) => {
      const saved = readSavedOrientPos(posMap, it.id, orientKey);
      if (!saved) return;
      const gw = Math.min(halfCols, Math.max(1, it.gw));
      const gh = Math.max(1, it.gh);
      const chosen = findNearestFreeSlot(placed, saved.gx, saved.gy, gw, gh, halfCols);
      const slot = { id: it.id, gx: chosen.gx, gy: chosen.gy, gw, gh, x: chosen.gx / 2, y: chosen.gy / 2, w: gw / 2, h: gh / 2 };
      slots[it.id] = slot;
      placed.push(slot);
      maxHalfRows = Math.max(maxHalfRows, chosen.gy + gh);
    });

    items.forEach((it) => {
      if (slots[it.id]) return;
      const gw = Math.min(halfCols, Math.max(1, it.gw));
      const gh = Math.max(1, it.gh);
      const fallback = packed.slots[it.id] || { gx: 0, gy: maxHalfRows };
      const chosen = findNearestFreeSlot(placed, fallback.gx, fallback.gy, gw, gh, halfCols);
      const slot = { id: it.id, gx: chosen.gx, gy: chosen.gy, gw, gh, x: chosen.gx / 2, y: chosen.gy / 2, w: gw / 2, h: gh / 2 };
      slots[it.id] = slot;
      placed.push(slot);
      maxHalfRows = Math.max(maxHalfRows, chosen.gy + gh);
    });

    return { slots, maxHalfRows };
  }

  function snapshotOrientationPositions(slots) {
    const l = ensureLayout();
    const { orientKey } = getGridMetrics();
    Object.keys(slots).forEach((wid) => {
      const sl = slots[wid];
      const prev = { ...(l.widgets.positions[wid] || {}), ...(l.widgetPositions[wid] || {}) };
      delete prev.x; delete prev.y; delete prev.w; delete prev.h;
      const nextEntry = { ...prev, [orientKey]: { gx: sl.gx, gy: sl.gy } };
      l.widgetPositions[wid] = { ...nextEntry };
      l.widgets.positions[wid] = { ...nextEntry };
    });
  }

  function getWidgetRect(id) {
    const { slots } = resolveActiveLayout();
    if (slots[id]) return slots[id];
    const sz = getWidgetSize(id);
    return { gx: 0, gy: 0, gw: Math.round(sz.w * 2), gh: Math.round(sz.h * 2), x: 0, y: 0, w: sz.w, h: sz.h };
  }

  function setWidgetRect(id, rect) {
    const l = ensureLayout();
    const { orientKey, halfCols, cols } = getGridMetrics();
    const norm = normalizeSize(rect.w, rect.h, cols, id);
    const gw = Math.round(norm.w * 2);
    const gh = Math.round(norm.h * 2);
    const gx = clamp(Math.round(snapHalf(rect.x) * 2), 0, Math.max(0, halfCols - gw));
    const gy = Math.max(0, Math.round(snapHalf(rect.y) * 2));
    l.widgetSizes[id] = norm.w + 'x' + norm.h;
    const prev = { ...(l.widgets.positions[id] || {}), ...(l.widgetPositions[id] || {}) };
    delete prev.x; delete prev.y; delete prev.w; delete prev.h;
    const nextEntry = { ...prev, [orientKey]: { gx, gy } };
    l.widgetPositions[id] = { ...nextEntry };
    l.widgets.positions[id] = { ...nextEntry };
  }

  function autoArrangeAll() {
    const l = ensureLayout();
    const { halfCols } = getGridMetrics();
    const ids = getActiveIds();
    const items = ids.map((id) => {
      const sz = getWidgetSize(id);
      return { id, gw: Math.min(halfCols, Math.max(1, Math.round(sz.w * 2))), gh: Math.max(1, Math.round(sz.h * 2)) };
    });
    const { slots } = packHalfLayout(items, halfCols);
    snapshotOrientationPositions(slots);
    ids.forEach((id) => {
      const sz = getWidgetSize(id);
      l.widgetSizes[id] = sz.w + 'x' + sz.h;
    });
  }

  function getWidgetMeta(id) {
    const l = ensureLayout();
    const meta = (l.widgetMeta && l.widgetMeta[id]) || {};
    if (isShortcutId(id)) {
      const sc = getShortcutData(id);
      return {
        label: (sc && sc.label) || meta.label || (id === 'shortcut' ? 'Kısayol' : 'Özel Kısayol'),
        icon: (sc && sc.icon) || '⚡',
        customIcon: (sc && sc.customIcon) || '',
        color: (sc && sc.color) || meta.color || '#1D70F5',
        typeLabel: sc ? (sc.type === 'macro' ? 'Makro' : sc.type === 'cmd' ? 'Komut' : 'Hedef Aç') : 'Kısayol'
      };
    }
    const def = getWidgetDef(id);
    return {
      label: meta.label || def.label,
      icon: def.icon,
      customIcon: '',
      color: meta.color || '#1D70F5',
      typeLabel: def.label
    };
  }

  function computeCellPx(displayRows) {
    if (state.lockedCellPx) return state.lockedCellPx;
    const { cols } = getGridMetrics();
    const wrapW = Math.max(240, el.canvasWrap.clientWidth - 28);
    const wrapH = Math.max(200, el.canvasWrap.clientHeight - 28);
    const byW = (wrapW * 0.90) / cols;
    const byH = (wrapH * 0.90) / displayRows;
    return clamp(Math.floor(Math.min(byW, byH)), 44, 240);
  }

  function getBoardEl() {
    return el.canvasWrap.querySelector('.grid-board');
  }

  function getCardEl(board, id) {
    if (!board) return null;
    const cards = board.querySelectorAll('.widget-card');
    for (let i = 0; i < cards.length; i++) {
      if (cards[i].dataset.id === id) return cards[i];
    }
    return null;
  }

  function syncSelectionClasses() {
    const board = getBoardEl();
    if (!board) return;
    board.querySelectorAll('.widget-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.id === state.selectedId);
    });
  }

  function updateDragGhost(board, x, y, w, h, cellPx, gap) {
    if (!board) return;
    let ghost = board.querySelector('.drag-ghost');
    if (!ghost) {
      ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      board.insertBefore(ghost, board.children[1] || null);
    }
    ghost.style.left = x * cellPx + gap + 'px';
    ghost.style.top = y * cellPx + gap + 'px';
    ghost.style.width = w * cellPx - gap * 2 + 'px';
    ghost.style.height = h * cellPx - gap * 2 + 'px';
  }

  function removeDragGhost(board) {
    if (!board) return;
    const ghost = board.querySelector('.drag-ghost');
    if (ghost) ghost.remove();
  }

  function applySlotsInPlace(board, slots, excludeId, cellPx, gap) {
    if (!board) return;
    Object.keys(slots).forEach((wid) => {
      if (wid === excludeId) return;
      const card = getCardEl(board, wid);
      const sl = slots[wid];
      if (!card || !sl) return;
      card.style.left = sl.x * cellPx + gap + 'px';
      card.style.top = sl.y * cellPx + gap + 'px';
      card.style.width = sl.w * cellPx - gap * 2 + 'px';
      card.style.height = sl.h * cellPx - gap * 2 + 'px';
    });
  }

  function computeFreeDragTarget(drag, cxUnits, cyUnits, tlXUnits, tlYUnits) {
    const { halfCols } = getGridMetrics();
    const o = drag.orig;
    const rawGx = Math.round(tlXUnits * 2);
    const rawGy = Math.round(tlYUnits * 2);
    const clampedGx = clamp(rawGx, 0, Math.max(0, halfCols - o.gw));
    const clampedGy = Math.max(0, rawGy);

    const otherSlots = [];
    let hoveredId = null;
    Object.keys(drag.baseSlots).forEach((oid) => {
      if (oid === drag.id) return;
      const os = drag.baseSlots[oid];
      otherSlots.push(os);
      if (!hoveredId && cxUnits >= os.x && cxUnits <= os.x + os.w && cyUnits >= os.y && cyUnits <= os.y + os.h) {
        hoveredId = oid;
      }
    });

    if (hoveredId && drag.baseSlots[hoveredId]) {
      const hs = drag.baseSlots[hoveredId];
      if (slotsOverlap(clampedGx, clampedGy, o.gw, o.gh, hs.gx, hs.gy, hs.gw, hs.gh)) {
        const idSwapGx = clamp(hs.gx, 0, Math.max(0, halfCols - o.gw));
        const idSwapGy = hs.gy;
        const otherSwapGx = clamp(o.gx, 0, Math.max(0, halfCols - hs.gw));
        const otherSwapGy = o.gy;

        if (!slotsOverlap(idSwapGx, idSwapGy, o.gw, o.gh, otherSwapGx, otherSwapGy, hs.gw, hs.gh)) {
          let collide = false;
          for (let i = 0; i < otherSlots.length; i++) {
            const s = otherSlots[i];
            if (s.id === hoveredId) continue;
            if (
              slotsOverlap(idSwapGx, idSwapGy, o.gw, o.gh, s.gx, s.gy, s.gw, s.gh) ||
              slotsOverlap(otherSwapGx, otherSwapGy, hs.gw, hs.gh, s.gx, s.gy, s.gw, s.gh)
            ) {
              collide = true;
              break;
            }
          }
          if (!collide) {
            return {
              gx: idSwapGx,
              gy: idSwapGy,
              gw: o.gw,
              gh: o.gh,
              swapId: hoveredId,
              swapTo: { gx: otherSwapGx, gy: otherSwapGy }
            };
          }
        }
      }
    }

    const chosen = findNearestFreeSlot(otherSlots, clampedGx, clampedGy, o.gw, o.gh, halfCols);
    return { gx: chosen.gx, gy: chosen.gy, gw: o.gw, gh: o.gh, swapId: null, swapTo: null };
  }

  function renderTopbar() {
    if (!state.device || state.device.online === false) {
      el.deviceDot.className = 'dot';
      el.deviceName.textContent = 'Cihaz Bekleniyor...';
      el.deviceMeta.textContent = '';
    } else {
      el.deviceDot.className = 'dot' + (state.device.online ? ' online' : '');
      el.deviceName.textContent = state.device.name || state.device.deviceId || 'Mobil Cihaz';
      const scr = state.device.screen;
      const { cols } = getGridMetrics();
      el.deviceMeta.textContent = [state.device.platform, scr ? scr.width + 'x' + scr.height : '', cols + ' sütun'].filter(Boolean).join(' • ');
    }
    const enabled = isDeviceConnected();
    if (id === 'batteryHub') {
      const bh = ensureBatteryHub(l);
      const sec = document.createElement('div');
      sec.className = 'insp-section';

      const sub = document.createElement('div');
      sub.className = 'insp-subtitle';
      sub.textContent = 'Pil Merkezi Ayarları';
      sec.appendChild(sub);

      const addBhField = (labelText, node) => {
        const wrap = document.createElement('div');
        wrap.className = 'field';
        const lbl = document.createElement('label');
        lbl.textContent = labelText;
        wrap.append(lbl, node);
        sec.appendChild(wrap);
      };

      const intervalIn = document.createElement('input');
      intervalIn.type = 'number';
      intervalIn.min = '5';
      intervalIn.max = '600';
      intervalIn.step = '5';
      intervalIn.className = 'input';
      intervalIn.value = String(bh.refreshIntervalSec);
      intervalIn.onchange = () => {
        const raw = Number(intervalIn.value);
        const next = Number.isFinite(raw) ? clamp(Math.round(raw), 5, 600) : DEFAULT_BATTERY_HUB.refreshIntervalSec;
        bh.refreshIntervalSec = next;
        intervalIn.value = String(next);
        setDirty(true);
      };
      addBhField('Yenileme Aralığı (sn)', intervalIn);

      const modeSel = document.createElement('select');
      modeSel.className = 'select';
      [
        ['both', 'Yüzde ve Çubuk'],
        ['percent', 'Sadece Yüzde'],
        ['bar', 'Sadece Çubuk']
      ].forEach(([val, txt]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        modeSel.appendChild(opt);
      });
      modeSel.value = bh.displayMode;
      modeSel.onchange = () => {
        bh.displayMode = ['both', 'percent', 'bar'].includes(modeSel.value) ? modeSel.value : 'both';
        setDirty(true);
        renderCanvas();
      };
      addBhField('Görünüm Modu', modeSel);

      const maxIn = document.createElement('input');
      maxIn.type = 'number';
      maxIn.min = '1';
      maxIn.max = '12';
      maxIn.step = '1';
      maxIn.className = 'input';
      maxIn.value = String(bh.maxDevices);
      maxIn.onchange = () => {
        const raw = Number(maxIn.value);
        const next = Number.isFinite(raw) ? clamp(Math.round(raw), 1, 12) : DEFAULT_BATTERY_HUB.maxDevices;
        bh.maxDevices = next;
        maxIn.value = String(next);
        setDirty(true);
        renderCanvas();
      };
      addBhField('Maks. Cihaz Sayısı', maxIn);

      [
        ['showPhone', 'Telefon Pilini Göster'],
        ['showUnavailable', 'Çevrimdışı Cihazları Göster'],
        ['showRemainingTime', 'Kalan Süreyi Göster']
      ].forEach(([key, txt]) => {
        const row = document.createElement('label');
        row.className = 'toggle-row';
        const span = document.createElement('span');
        span.textContent = txt;
        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = Boolean(bh[key]);
        chk.onchange = () => {
          bh[key] = chk.checked;
          setDirty(true);
          renderCanvas();
        };
        row.append(span, chk);
        sec.appendChild(row);
      });

      const prefsCount = Object.keys(bh.devicePrefs || {}).length;
      const note = document.createElement('div');
      note.className = 'insp-note';
      note.textContent = prefsCount > 0
        ? prefsCount + ' cihaz tercihi (takma ad/gizli) kayıtta korunuyor.'
        : 'Kayıtlı cihaz tercihleri (takma ad/gizli) kayıtta korunur.';
      sec.appendChild(note);

      el.inspector.appendChild(sec);
    }

    const auto = isAutoArrange();
    el.btnAdd.disabled = !enabled;
    el.btnAutoArrange.disabled = !enabled;
    el.btnAutoArrange.textContent = 'Otomatik Hizala: ' + (auto ? 'Açık' : 'Kapalı');
    el.btnAutoArrange.classList.toggle('btn-active', enabled && auto);
    el.btnSave.disabled = !enabled;

    el.orientToggle.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.orient === state.orientation);
    });

    const l = ensureLayout();
    el.tabSelect.innerHTML = '';
    const homeOpt = document.createElement('option');
    homeOpt.value = 'home';
    homeOpt.textContent = 'Ana Sayfa (home)';
    el.tabSelect.appendChild(homeOpt);
    if (l && Array.isArray(l.customTabs)) {
      l.customTabs.forEach((tab) => {
        const tid = typeof tab === 'string' ? tab : tab && (tab.id || tab.key || tab.name);
        if (!tid) return;
        const opt = document.createElement('option');
        opt.value = tid;
        opt.textContent = (typeof tab === 'object' && (tab.label || tab.title || tab.name)) || tid;
        el.tabSelect.appendChild(opt);
      });
    }
    el.tabSelect.value = state.activeTab;
    updateLockOverlay();
  }

  function renderResizeGhost(board, cellPx, gap) {
    const existing = board.querySelector('.resize-ghost');
    if (existing) existing.remove();
    if (!state.drag || state.drag.mode !== 'resize' || !state.drag.preview) return;
    const p = state.drag.preview;
    const ghost = document.createElement('div');
    ghost.className = 'resize-ghost';
    ghost.style.left = p.x * cellPx + gap + 'px';
    ghost.style.top = p.y * cellPx + gap + 'px';
    ghost.style.width = p.w * cellPx - gap * 2 + 'px';
    ghost.style.height = p.h * cellPx - gap * 2 + 'px';
    const badge = document.createElement('div');
    badge.className = 'resize-ghost-badge';
    badge.textContent = p.w + '×' + p.h;
    ghost.appendChild(badge);
    board.appendChild(ghost);
  }

  function getBatterySvg(pct, color, unavailable) {
    const stroke = unavailable ? 'rgba(155,163,180,0.55)' : color;
    const fillW = unavailable ? 0 : Math.max(1, Math.round((clamp(pct, 0, 100) / 100) * 12));
    return '<svg viewBox="0 0 24 24" fill="none" stroke="' + stroke + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
      + '<rect x="2" y="7" width="16" height="10" rx="2.5"></rect>'
      + '<line x1="21" y1="10" x2="21" y2="14"></line>'
      + (unavailable ? '' : '<rect x="4" y="9" width="' + fillW + '" height="6" rx="1" fill="' + stroke + '" stroke="none"></rect>')
      + '</svg>';
  }

  function buildBatteryHubPreview(rect, bh, accentColor) {
    const isMini = rect.w <= 0.5 && rect.h <= 0.5;
    if (isMini) {
      const wrap = document.createElement('div');
      wrap.className = 'bh-mini-wrap';
      const ico = document.createElement('div');
      ico.className = 'bh-ico';
      ico.innerHTML = getBatterySvg(82, '#30D158', false);
      wrap.appendChild(ico);
      if (bh.displayMode !== 'bar') {
        const pct = document.createElement('div');
        pct.className = 'bh-pct';
        pct.textContent = '82%';
        wrap.appendChild(pct);
      }
      return wrap;
    }

    const pool = [];
    if (bh.showPhone) pool.push({ name: 'Telefon', pct: 84, color: '#30D158', time: 'Şarj oluyor', off: false });
    pool.push({ name: 'Kulaklık', pct: 62, color: accentColor || '#3B82F6', time: '4s 20d', off: false });
    pool.push({ name: 'Fare', pct: 38, color: '#F59E0B', time: '1s 45d', off: false });
    if (bh.showUnavailable) pool.push({ name: 'Gamepad', pct: 0, color: '#747D91', time: 'Çevrimdışı', off: true });
    pool.push({ name: 'Klavye', pct: 91, color: '#30D158', time: '6s 10d', off: false });
    pool.push({ name: 'Saat', pct: 24, color: '#FF453A', time: '55d', off: false });

    const is1x1 = rect.w <= 1 && rect.h <= 1;
    const capacity = is1x1 ? 2 : (rect.w >= 4 ? (rect.h >= 2 ? 8 : 4) : (rect.w >= 3 ? 6 : (rect.h >= 2 ? 4 : 2)));
    const count = Math.max(1, Math.min(bh.maxDevices, capacity, pool.length));
    const items = pool.slice(0, count);

    let cols = 1;
    if (rect.w >= 4) cols = Math.min(4, count);
    else if (rect.w >= 3) cols = Math.min(3, count);
    else if (rect.w >= 2) cols = count <= 1 ? 1 : 2;
    const rows = Math.max(1, Math.ceil(count / cols));

    const grid = document.createElement('div');
    grid.className = 'bh-grid';
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    grid.style.gridTemplateRows = 'repeat(' + rows + ', minmax(0, 1fr))';

    const showBar = bh.displayMode === 'both' || bh.displayMode === 'bar';
    const showPct = bh.displayMode === 'both' || bh.displayMode === 'percent';
    const showTime = bh.showRemainingTime && !is1x1;

    items.forEach((dev) => {
      const tile = document.createElement('div');
      tile.className = 'bh-tile' + (dev.off ? ' is-off' : '');

      const top = document.createElement('div');
      top.className = 'bh-row';
      const left = document.createElement('div');
      left.className = 'bh-left';
      const ico = document.createElement('div');
      ico.className = 'bh-ico';
      ico.innerHTML = getBatterySvg(dev.pct, dev.color, dev.off);
      const name = document.createElement('div');
      name.className = 'bh-name';
      name.textContent = dev.name;
      left.append(ico, name);
      top.appendChild(left);

      if (showPct) {
        const pct = document.createElement('div');
        pct.className = 'bh-pct';
        pct.textContent = dev.off ? '—' : dev.pct + '%';
        top.appendChild(pct);
      }
      tile.appendChild(top);

      if (showBar) {
        const bar = document.createElement('div');
        bar.className = 'bh-bar';
        const fill = document.createElement('div');
        fill.className = 'bh-fill';
        fill.style.width = (dev.off ? 0 : dev.pct) + '%';
        fill.style.background = dev.color;
        bar.appendChild(fill);
        tile.appendChild(bar);
      }

      if (showTime) {
        const tm = document.createElement('div');
        tm.className = 'bh-time';
        tm.textContent = dev.time;
        tile.appendChild(tm);
      }

      grid.appendChild(tile);
    });

    return grid;
  }

  function renderCanvas() {
    el.canvasWrap.innerHTML = '';
    updateLockOverlay();
    if (!isDeviceConnected()) {
      return;
    }

    const { cols, baseRows } = getGridMetrics();
    const { slots, maxHalfRows } = resolveActiveLayout();
    let extraRows = 0;
    if (state.drag && state.drag.mode === 'resize' && state.drag.preview) {
      extraRows = Math.ceil(state.drag.preview.y + state.drag.preview.h);
    }
    const displayRows = Math.max(baseRows, Math.ceil(maxHalfRows / 2), extraRows);
    const cellPx = computeCellPx(displayRows);
    state.cellPx = cellPx;
    const gap = calcGap(cellPx);

    const board = document.createElement('div');
    board.className = 'grid-board';
    board.style.setProperty('--cell', cellPx + 'px');
    board.style.width = cols * cellPx + 'px';
    board.style.height = displayRows * cellPx + 'px';
    board.onclick = (e) => {
      if (state.drag) return;
      if (e.target === board || e.target.classList.contains('grid-lines')) {
        state.selectedId = null;
        syncSelectionClasses();
        renderInspector();
      }
    };

    const lines = document.createElement('div');
    lines.className = 'grid-lines';
    lines.style.backgroundSize = `${cellPx}px ${cellPx}px, ${cellPx}px ${cellPx}px, ${cellPx * 0.5}px ${cellPx * 0.5}px, ${cellPx * 0.5}px ${cellPx * 0.5}px`;
    board.appendChild(lines);

    const l = ensureLayout();
    const bh = l ? ensureBatteryHub(l) : DEFAULT_BATTERY_HUB;

    const ids = getActiveIds();
    ids.forEach((id) => {
      const r = slots[id] || getWidgetRect(id);
      const meta = getWidgetMeta(id);
      const isMini = r.w <= 0.5 && r.h <= 0.5;
      const isBh = id === 'batteryHub';
      const card = document.createElement('div');
      card.className = 'widget-card' + (isBh ? ' bh-card' : '') + (isMini ? ' mini' : '') + (state.selectedId === id ? ' selected' : '');
      card.dataset.id = id;
      card.style.left = r.x * cellPx + gap + 'px';
      card.style.top = r.y * cellPx + gap + 'px';
      card.style.width = r.w * cellPx - gap * 2 + 'px';
      card.style.height = r.h * cellPx - gap * 2 + 'px';

      const sizeBtn = document.createElement('button');
      sizeBtn.type = 'button';
      sizeBtn.className = 'size-pill-btn';
      sizeBtn.title = 'Boyutu değiştir (tıkla)';
      sizeBtn.textContent = r.w + '×' + r.h;
      sizeBtn.onmousedown = (e) => e.stopPropagation();
      sizeBtn.onclick = (e) => {
        e.stopPropagation();
        state.selectedId = id;
        cycleWidgetSize(id);
      };

      const handle = document.createElement('div');
      handle.className = 'resize-handle';
      handle.title = 'Sürükleyerek boyutlandır';
      handle.onmousedown = (e) => startDrag(e, id, 'resize');

      card.onmousedown = (e) => {
        if (e.target.closest('.resize-handle') || e.target.closest('.size-pill-btn')) return;
        startDrag(e, id, 'move');
      };

      if (isBh) {
        card.append(buildBatteryHubPreview(r, bh, meta.color), sizeBtn, handle);
      } else {
        const accent = document.createElement('div');
        accent.className = 'widget-accent';
        accent.style.background = meta.color;

        const head = document.createElement('div');
        head.className = 'widget-head';
        const iconBox = document.createElement('div');
        iconBox.className = 'widget-icon';
        if (meta.customIcon) {
          const img = document.createElement('img');
          img.src = meta.customIcon.startsWith('data:') ? meta.customIcon : 'data:image/png;base64,' + meta.customIcon;
          iconBox.appendChild(img);
        } else {
          iconBox.textContent = meta.icon;
        }
        const title = document.createElement('div');
        title.className = 'widget-title';
        title.textContent = meta.label;
        head.append(iconBox, title);

        const foot = document.createElement('div');
        foot.className = 'widget-foot';
        const typeSpan = document.createElement('span');
        typeSpan.textContent = meta.typeLabel;
        foot.append(typeSpan, sizeBtn);

        card.append(accent, head, foot, handle);
      }
      board.appendChild(card);
    });

    renderResizeGhost(board, cellPx, gap);
    el.canvasWrap.appendChild(board);
  }

  function startDrag(e, id, mode) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    if (state.dropTimer) {
      clearTimeout(state.dropTimer);
      state.dropTimer = null;
      renderCanvas();
    }

    state.selectedId = id;
    syncSelectionClasses();
    renderInspector();

    const board = getBoardEl();
    const cardEl = getCardEl(board, id);
    const { slots, maxHalfRows } = resolveActiveLayout();
    const rect = slots[id] || getWidgetRect(id);
    const cellPx = state.cellPx || 88;
    const gap = calcGap(cellPx);
    const origLeft = rect.x * cellPx + gap;
    const origTop = rect.y * cellPx + gap;
    const origW = rect.w * cellPx - gap * 2;
    const origH = rect.h * cellPx - gap * 2;

    const clonedBaseSlots = {};
    Object.keys(slots).forEach((k) => { clonedBaseSlots[k] = { ...slots[k] }; });

    state.lockedCellPx = cellPx;
    state.drag = {
      id,
      mode,
      active: mode === 'resize',
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      dxPx: 0,
      dyPx: 0,
      orig: { ...rect },
      origLeft,
      origTop,
      origW,
      origH,
      cellPx,
      gap,
      baseRowsCount: Math.max(getGridMetrics().baseRows, Math.ceil(maxHalfRows / 2)),
      baseSlots: clonedBaseSlots,
      cardEl,
      board,
      freeGhost: { gx: rect.gx, gy: rect.gy, gw: rect.gw, gh: rect.gh, swapId: null, swapTo: null },
      lastKey: rect.x + ',' + rect.y + ',' + rect.w + ',' + rect.h,
      preview: mode === 'resize' ? { x: rect.x, y: rect.y, w: rect.w, h: rect.h } : null,
      lastSwap: 0,
      lastSwapX: e.clientX,
      lastSwapY: e.clientY
    };

    if (mode === 'resize') {
      document.body.style.cursor = 'nwse-resize';
      renderResizeGhost(board, cellPx, gap);
    }
  }

  window.addEventListener('mousemove', (e) => {
    const d = state.drag;
    if (!d) return;

    const dxPx = e.clientX - d.startX;
    const dyPx = e.clientY - d.startY;
    const cell = d.cellPx || 88;
    const gap = d.gap;
    const { cols, baseRows } = getGridMetrics();

    if (d.mode === 'resize') {
      d.moved = true;
      const nextSize = findClosestAllowedSize(d.id, d.orig.w + dxPx / cell, d.orig.h + dyPx / cell, cols);
      const previewX = clamp(d.orig.x, 0, Math.max(0, cols - nextSize.w));
      const key = previewX + ',' + d.orig.y + ',' + nextSize.w + ',' + nextSize.h;
      if (key === d.lastKey) return;
      d.lastKey = key;
      d.preview = { x: previewX, y: d.orig.y, w: nextSize.w, h: nextSize.h };
      if (d.board) {
        const neededRows = Math.max(d.baseRowsCount, Math.ceil(d.orig.y + nextSize.h));
        d.board.style.height = neededRows * cell + 'px';
        renderResizeGhost(d.board, cell, gap);
      }
      return;
    }

    if (!d.active) {
      if (Math.hypot(dxPx, dyPx) < 4) return;
      d.active = true;
      d.moved = true;
      if (!isAutoArrange()) snapshotOrientationPositions(d.baseSlots);
      document.body.style.cursor = 'grabbing';
      if (d.board) d.board.classList.add('is-dragging');
      if (d.cardEl) {
        d.cardEl.classList.remove('dropping');
        d.cardEl.classList.add('dragging');
      }
      updateDragGhost(d.board, d.orig.x, d.orig.y, d.orig.w, d.orig.h, cell, gap);
    }

    d.dxPx = dxPx;
    d.dyPx = dyPx;

    if (d.cardEl) {
      d.cardEl.style.transform = `translate3d(${dxPx}px, ${dyPx}px, 0) scale(1.035)`;
    }

    const visualLeft = d.origLeft + dxPx;
    const visualTop = d.origTop + dyPx;
    const cxUnits = (visualLeft + d.origW / 2) / cell;
    const cyUnits = (visualTop + d.origH / 2) / cell;

    if (isAutoArrange()) {
      const now = Date.now();
      const movedSinceSwap = Math.hypot(e.clientX - d.lastSwapX, e.clientY - d.lastSwapY);
      if (now - d.lastSwap < 190 || (d.lastSwap > 0 && movedSinceSwap < 10)) return;
      const { slots } = resolveActiveLayout();
      const hitId = Object.keys(slots).find((oid) => {
        if (oid === d.id) return false;
        const s = slots[oid];
        return cxUnits >= s.x && cxUnits <= s.x + s.w && cyUnits >= s.y && cyUnits <= s.y + s.h;
      });
      if (!hitId || !reorderActiveItem(d.id, hitId)) return;
      d.lastSwap = now;
      d.lastSwapX = e.clientX;
      d.lastSwapY = e.clientY;
      setDirty(true);

      const nextLayout = resolveActiveLayout();
      applySlotsInPlace(d.board, nextLayout.slots, d.id, cell, gap);
      const mySlot = nextLayout.slots[d.id];
      if (mySlot) {
        updateDragGhost(d.board, mySlot.x, mySlot.y, mySlot.w, mySlot.h, cell, gap);
      }
      if (d.board) {
        const nextRows = Math.max(baseRows, Math.ceil(nextLayout.maxHalfRows / 2));
        d.board.style.height = nextRows * cell + 'px';
      }
      return;
    }

    const tlXUnits = (visualLeft - gap) / cell;
    const tlYUnits = (visualTop - gap) / cell;
    const nextGhost = computeFreeDragTarget(d, cxUnits, cyUnits, tlXUnits, tlYUnits);
    const key = nextGhost.gx + ',' + nextGhost.gy + ',' + (nextGhost.swapId || '');
    if (key === d.lastKey) return;
    d.lastKey = key;
    d.freeGhost = nextGhost;

    updateDragGhost(d.board, nextGhost.gx / 2, nextGhost.gy / 2, nextGhost.gw / 2, nextGhost.gh / 2, cell, gap);

    const previewSlots = {};
    Object.keys(d.baseSlots).forEach((oid) => {
      if (oid === d.id) return;
      const base = d.baseSlots[oid];
      if (nextGhost.swapId === oid && nextGhost.swapTo) {
        previewSlots[oid] = { ...base, gx: nextGhost.swapTo.gx, gy: nextGhost.swapTo.gy, x: nextGhost.swapTo.gx / 2, y: nextGhost.swapTo.gy / 2 };
      } else {
        previewSlots[oid] = base;
      }
    });
    applySlotsInPlace(d.board, previewSlots, d.id, cell, gap);

    if (d.board) {
      let maxH = baseRows * 2;
      Object.values(previewSlots).forEach((s) => { maxH = Math.max(maxH, s.gy + s.gh); });
      maxH = Math.max(maxH, nextGhost.gy + nextGhost.gh);
      d.board.style.height = Math.max(baseRows, Math.ceil(maxH / 2)) * cell + 'px';
    }
  });

  function finishDrag() {
    const d = state.drag;
    if (!d) return;
    state.drag = null;
    state.lockedCellPx = null;
    document.body.style.cursor = '';

    if (d.mode === 'resize') {
      if (d.preview && (d.preview.w !== d.orig.w || d.preview.h !== d.orig.h)) {
        applyWidgetSize(d.id, { w: d.preview.w, h: d.preview.h });
        return;
      }
      renderCanvas();
      renderInspector();
      return;
    }

    if (!d.active) {
      return;
    }

    const cell = d.cellPx;
    const gap = d.gap;
    let targetX = d.orig.x;
    let targetY = d.orig.y;

    if (isAutoArrange()) {
      const finalLayout = resolveActiveLayout();
      if (finalLayout.slots[d.id]) {
        targetX = finalLayout.slots[d.id].x;
        targetY = finalLayout.slots[d.id].y;
      }
    } else if (d.freeGhost) {
      const g = d.freeGhost;
      const changed = g.gx !== d.orig.gx || g.gy !== d.orig.gy || Boolean(g.swapId);
      if (changed) {
        const l = ensureLayout();
        const { orientKey } = getGridMetrics();
        snapshotOrientationPositions(d.baseSlots);
        const setOrientPos = (wid, gx, gy) => {
          const prev = { ...(l.widgets.positions[wid] || {}), ...(l.widgetPositions[wid] || {}) };
          delete prev.x; delete prev.y; delete prev.w; delete prev.h;
          const entry = { ...prev, [orientKey]: { gx, gy } };
          l.widgetPositions[wid] = { ...entry };
          l.widgets.positions[wid] = { ...entry };
        };
        setOrientPos(d.id, g.gx, g.gy);
        if (g.swapId && g.swapTo) {
          setOrientPos(g.swapId, g.swapTo.gx, g.swapTo.gy);
        }
        setDirty(true);
      }
      targetX = g.gx / 2;
      targetY = g.gy / 2;
    }

    removeDragGhost(d.board);

    const card = d.cardEl;
    if (card && card.isConnected) {
      const targetLeft = targetX * cell + gap;
      const targetTop = targetY * cell + gap;
      const curLeft = d.origLeft + d.dxPx;
      const curTop = d.origTop + d.dyPx;
      const remainX = curLeft - targetLeft;
      const remainY = curTop - targetTop;

      card.style.left = targetLeft + 'px';
      card.style.top = targetTop + 'px';
      card.style.transform = `translate3d(${remainX}px, ${remainY}px, 0) scale(1.035)`;
      void card.offsetWidth;

      card.classList.remove('dragging');
      card.classList.add('dropping');
      card.style.transform = 'translate3d(0px, 0px, 0) scale(1)';

      renderInspector();
      state.dropTimer = setTimeout(() => {
        state.dropTimer = null;
        if (d.board) d.board.classList.remove('is-dragging');
        if (card.isConnected) {
          card.classList.remove('dropping');
          card.style.transform = '';
        }
        if (!state.drag) renderCanvas();
      }, 260);
    } else {
      if (d.board) d.board.classList.remove('is-dragging');
      renderCanvas();
      renderInspector();
    }
  }

  window.addEventListener('mouseup', finishDrag);
  window.addEventListener('blur', finishDrag);

  function renderInspector() {
    el.inspector.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'insp-title';
    title.textContent = 'Özellikler';
    el.inspector.appendChild(title);

    if (!isDeviceConnected() || !state.selectedId) {
      const hint = document.createElement('div');
      hint.style.color = 'var(--muted)';
      hint.style.lineHeight = '1.5';
      hint.textContent = 'Düzenlemek için ızgaradan bir widget seçin veya "+ Widget Ekle" ile yeni ekleyin.';
      el.inspector.appendChild(hint);
      return;
    }

    const id = state.selectedId;
    const l = ensureLayout();
    const { cols, baseRows } = getGridMetrics();
    const rect = getWidgetRect(id);
    const meta = getWidgetMeta(id);
    const sc = isShortcutId(id) ? getShortcutData(id) : null;
    if (!l.widgetMeta || typeof l.widgetMeta !== 'object') l.widgetMeta = {};
    if (!l.widgetMeta[id]) l.widgetMeta[id] = {};

    const addField = (labelText, node) => {
      const wrap = document.createElement('div');
      wrap.className = 'field';
      const lbl = document.createElement('label');
      lbl.textContent = labelText;
      wrap.append(lbl, node);
      el.inspector.appendChild(wrap);
    };

    const lblInput = document.createElement('input');
    lblInput.className = 'input';
    lblInput.value = meta.label;
    lblInput.oninput = () => {
      if (sc) sc.label = lblInput.value;
      else l.widgetMeta[id].label = lblInput.value;
      setDirty(true);
      const card = getCardEl(getBoardEl(), id);
      if (card) {
        const t = card.querySelector('.widget-title');
        if (t) t.textContent = lblInput.value || getWidgetMeta(id).label;
      }
    };
    addField('Etiket', lblInput);

    if (sc) {
      const typeSel = document.createElement('select');
      typeSel.className = 'select';
      [
        ['open_target', 'Program / Dosya / URL Aç'],
        ['macro', 'Makro Çalıştır'],
        ['cmd', 'Sistem Komutu']
      ].forEach(([val, txt]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        typeSel.appendChild(opt);
      });
      typeSel.value = sc.type || 'open_target';
      typeSel.onchange = () => {
        sc.type = typeSel.value;
        setDirty(true);
        renderCanvas();
        renderInspector();
      };
      addField('Eylem Türü', typeSel);

      if (sc.type === 'macro') {
        const macroSel = document.createElement('select');
        macroSel.className = 'select';
        const macros = Array.isArray(state.profile.macros) ? state.profile.macros : [];
        if (macros.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.textContent = 'Kayıtlı makro yok';
          macroSel.appendChild(opt);
        } else {
          macros.forEach((m) => {
            const opt = document.createElement('option');
            opt.value = m.id;
            opt.textContent = m.name || m.id;
            macroSel.appendChild(opt);
          });
        }
        macroSel.value = sc.macroId || (macros[0] ? macros[0].id : '');
        macroSel.onchange = () => { sc.macroId = macroSel.value; setDirty(true); };
        addField('Makro', macroSel);
      } else if (sc.type === 'cmd') {
        const cmdIn = document.createElement('input');
        cmdIn.className = 'input';
        cmdIn.value = sc.cmd || '';
        cmdIn.placeholder = 'ör. show_desktop';
        cmdIn.oninput = () => { sc.cmd = cmdIn.value; setDirty(true); };
        addField('Komut', cmdIn);
      } else {
        const targetIn = document.createElement('input');
        targetIn.className = 'input';
        targetIn.value = sc.target || '';
        targetIn.placeholder = 'C:\\... veya https://...';
        targetIn.oninput = () => { sc.target = targetIn.value; setDirty(true); };
        addField('Hedef Yol / URL', targetIn);

        const pickRow = document.createElement('div');
        pickRow.className = 'pick-row';
        [
          ['exe', 'Program (.exe) Seç'],
          ['file', 'Dosya Seç'],
          ['folder', 'Klasör Seç']
        ].forEach(([mode, txt]) => {
          const b = document.createElement('button');
          b.className = 'btn';
          b.textContent = txt;
          b.onclick = () => {
            const requestId = uid('pick');
            state.pendingPicks[requestId] = id;
            postToHost({ type: 'pickFile', requestId, mode });
          };
          pickRow.appendChild(b);
        });
        el.inspector.appendChild(pickRow);

        const iconRow = document.createElement('div');
        iconRow.style.display = 'flex';
        iconRow.style.alignItems = 'center';
        iconRow.style.gap = '8px';
        const img = document.createElement('img');
        img.className = 'icon-preview' + (sc.customIcon ? ' show' : '');
        if (sc.customIcon) {
          img.src = sc.customIcon.startsWith('data:') ? sc.customIcon : 'data:image/png;base64,' + sc.customIcon;
        }
        const iconTxt = document.createElement('span');
        iconTxt.style.fontSize = '11px';
        iconTxt.style.color = 'var(--muted)';
        iconTxt.textContent = sc.customIcon ? 'Özel simge yüklendi' : 'Simge yok';
        iconRow.append(img, iconTxt);
        addField('Simge Önizleme', iconRow);
      }
    }

    if (id === 'batteryHub') {
      const bh = ensureBatteryHub(l);
      const sec = document.createElement('div');
      sec.className = 'insp-section';

      const sub = document.createElement('div');
      sub.className = 'insp-subtitle';
      sub.textContent = 'Pil Merkezi Ayarları';
      sec.appendChild(sub);

      const addBhField = (labelText, node) => {
        const wrap = document.createElement('div');
        wrap.className = 'field';
        const lbl = document.createElement('label');
        lbl.textContent = labelText;
        wrap.append(lbl, node);
        sec.appendChild(wrap);
      };

      const intervalIn = document.createElement('input');
      intervalIn.type = 'number';
      intervalIn.min = '5';
      intervalIn.max = '600';
      intervalIn.step = '5';
      intervalIn.className = 'input';
      intervalIn.value = String(bh.refreshIntervalSec);
      intervalIn.onchange = () => {
        const raw = Number(intervalIn.value);
        const next = Number.isFinite(raw) ? clamp(Math.round(raw), 5, 600) : DEFAULT_BATTERY_HUB.refreshIntervalSec;
        bh.refreshIntervalSec = next;
        intervalIn.value = String(next);
        setDirty(true);
      };
      addBhField('Yenileme Aralığı (sn)', intervalIn);

      const modeSel = document.createElement('select');
      modeSel.className = 'select';
      [
        ['both', 'Yüzde ve Çubuk'],
        ['percent', 'Sadece Yüzde'],
        ['bar', 'Sadece Çubuk']
      ].forEach(([val, txt]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        modeSel.appendChild(opt);
      });
      modeSel.value = bh.displayMode;
      modeSel.onchange = () => {
        bh.displayMode = ['both', 'percent', 'bar'].includes(modeSel.value) ? modeSel.value : 'both';
        setDirty(true);
        renderCanvas();
      };
      addBhField('Görünüm Modu', modeSel);

      const maxIn = document.createElement('input');
      maxIn.type = 'number';
      maxIn.min = '1';
      maxIn.max = '12';
      maxIn.step = '1';
      maxIn.className = 'input';
      maxIn.value = String(bh.maxDevices);
      maxIn.onchange = () => {
        const raw = Number(maxIn.value);
        const next = Number.isFinite(raw) ? clamp(Math.round(raw), 1, 12) : DEFAULT_BATTERY_HUB.maxDevices;
        bh.maxDevices = next;
        maxIn.value = String(next);
        setDirty(true);
        renderCanvas();
      };
      addBhField('Maks. Cihaz Sayısı', maxIn);

      [
        ['showPhone', 'Telefon Pilini Göster'],
        ['showUnavailable', 'Çevrimdışı Cihazları Göster'],
        ['showRemainingTime', 'Kalan Süreyi Göster']
      ].forEach(([key, txt]) => {
        const row = document.createElement('label');
        row.className = 'toggle-row';
        const span = document.createElement('span');
        span.textContent = txt;
        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = Boolean(bh[key]);
        chk.onchange = () => {
          bh[key] = chk.checked;
          setDirty(true);
          renderCanvas();
        };
        row.append(span, chk);
        sec.appendChild(row);
      });

      const prefsCount = Object.keys(bh.devicePrefs || {}).length;
      const note = document.createElement('div');
      note.className = 'insp-note';
      note.textContent = prefsCount > 0
        ? prefsCount + ' cihaz tercihi (takma ad/gizli) kayıtta korunuyor.'
        : 'Kayıtlı cihaz tercihleri (takma ad/gizli) kayıtta korunur.';
      sec.appendChild(note);

      el.inspector.appendChild(sec);
    }

    const auto = isAutoArrange();
    const posGrid = document.createElement('div');
    posGrid.className = 'grid-2';
    [['x', 'X (Konum)', 0, Math.max(0, cols - rect.w)], ['y', 'Y (Konum)', 0, Math.max(baseRows, rect.y + 4)]].forEach(([key, label, min, max]) => {
      const f = document.createElement('div');
      f.className = 'field';
      const lb = document.createElement('label');
      lb.textContent = label;
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.step = '0.5';
      inp.min = String(min);
      inp.max = String(max);
      inp.className = 'input';
      inp.value = String(rect[key]);
      inp.disabled = auto;
      inp.onchange = () => {
        if (isAutoArrange()) return;
        const next = { ...getWidgetRect(id) };
        next[key] = Number(inp.value);
        setWidgetRect(id, next);
        setDirty(true);
        renderCanvas();
        renderInspector();
      };
      f.append(lb, inp);
      posGrid.appendChild(f);
    });
    el.inspector.appendChild(posGrid);

    const chipsWrap = document.createElement('div');
    chipsWrap.className = 'size-chips';
    const allowedSizes = getAllowedSizesForWidget(id, cols);
    const curSizeKey = rect.w + 'x' + rect.h;
    allowedSizes.forEach((sz) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'size-chip' + (sz === curSizeKey ? ' active' : '');
      chip.textContent = sz === '0.5x0.5' ? '0.5×0.5 (Mini)' : sz.replace('x', '×');
      chip.onclick = () => {
        const parsed = parseRawSize(sz);
        if (parsed) applyWidgetSize(id, parsed);
      };
      chipsWrap.appendChild(chip);
    });
    addField('Boyut (W×H)', chipsWrap);

    const colorRow = document.createElement('div');
    colorRow.className = 'color-row';
    const cInput = document.createElement('input');
    cInput.type = 'color';
    cInput.className = 'color-input';
    cInput.value = meta.color;
    const applyColor = (val) => {
      if (sc) sc.color = val;
      else l.widgetMeta[id].color = val;
      setDirty(true);
      if (id === 'batteryHub') {
        renderCanvas();
        return;
      }
      const card = getCardEl(getBoardEl(), id);
      if (card) {
        const acc = card.querySelector('.widget-accent');
        if (acc) acc.style.background = val;
      }
    };
    cInput.oninput = () => applyColor(cInput.value);
    const swatches = document.createElement('div');
    swatches.className = 'swatches';
    COLORS.forEach((c) => {
      const sw = document.createElement('div');
      sw.className = 'swatch';
      sw.style.background = c;
      sw.onclick = () => { cInput.value = c; applyColor(c); };
      swatches.appendChild(sw);
    });
    colorRow.append(cInput, swatches);
    addField('Vurgu Rengi', colorRow);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'Widget\'ı Kaldır';
    delBtn.style.marginTop = '8px';
    delBtn.onclick = () => {
      if (state.activeTab === 'home') {
        if (isShortcutId(id) && id !== 'shortcut') {
          l.widgets.order = l.widgets.order.filter((x) => x !== id);
          delete l.shortcutsMap[id];
        } else {
          if (!l.widgets.hidden.includes(id)) l.widgets.hidden.push(id);
        }
      } else if (Array.isArray(l.pageItems[state.activeTab])) {
        l.pageItems[state.activeTab] = l.pageItems[state.activeTab].filter((x) => x !== id);
      }
      state.selectedId = null;
      setDirty(true);
      renderCanvas();
      renderInspector();
    };
    el.inspector.appendChild(delBtn);
  }

  function openAddModal() {
    el.addModalBody.innerHTML = '';
    const { cols, halfCols } = getGridMetrics();
    const activeSet = new Set(getActiveIds());
    WIDGET_TYPES.forEach((wt) => {
      const sz = normalizeSize(wt.w, wt.h, cols, wt.id);
      const alreadyActive = !wt.isShortcut && activeSet.has(wt.id);
      const btn = document.createElement('button');
      btn.className = 'type-item';
      btn.innerHTML = `<span>${wt.icon} ${wt.label}</span><span class="meta-tag">${alreadyActive ? 'Eklendi' : sz.w + '×' + sz.h}</span>`;
      btn.onclick = () => {
        if (alreadyActive) {
          state.selectedId = wt.id;
          el.addModal.classList.remove('open');
          syncSelectionClasses();
          renderInspector();
          return;
        }
        const l = ensureLayout();
        let newId = wt.id;
        if (wt.isShortcut) {
          newId = uid('shortcut');
          l.shortcutsMap[newId] = {
            type: 'open_target', target: '', cmd: null, macroId: '',
            label: 'Yeni Kısayol', icon: '', customIcon: '', color: '#1D70F5'
          };
          l.widgets.order.push(newId);
        } else {
          l.widgets.hidden = l.widgets.hidden.filter((x) => x !== newId);
          if (!l.widgets.order.includes(newId)) l.widgets.order.push(newId);
        }
        if (state.activeTab !== 'home') {
          if (!Array.isArray(l.pageItems[state.activeTab])) l.pageItems[state.activeTab] = [];
          if (!l.pageItems[state.activeTab].includes(newId)) l.pageItems[state.activeTab].push(newId);
        }
        l.widgetSizes[newId] = sz.w + 'x' + sz.h;
        if (!isAutoArrange()) {
          const { slots } = resolveActiveLayout();
          const placed = Object.values(slots);
          const free = findNearestFreeSlot(placed, 0, 0, Math.round(sz.w * 2), Math.round(sz.h * 2), halfCols);
          setWidgetRect(newId, { x: free.gx / 2, y: free.gy / 2, w: sz.w, h: sz.h });
        }
        state.selectedId = newId;
        el.addModal.classList.remove('open');
        setDirty(true);
        renderCanvas();
        renderInspector();
      };
      el.addModalBody.appendChild(btn);
    });
    el.addModal.classList.add('open');
  }

  function saveProfile() {
    if (!isDeviceConnected()) return;
    const l = ensureLayout();
    if (l) ensureBatteryHub(l);
    const { slots } = resolveActiveLayout();
    snapshotOrientationPositions(slots);
    const requestId = uid('save');
    state.pendingSaveId = requestId;
    postToHost({ type: 'saveProfile', requestId, profile: state.profile });
  }

  el.tabSelect.onchange = () => {
    state.activeTab = el.tabSelect.value;
    state.selectedId = null;
    renderCanvas();
    renderInspector();
  };

  el.orientToggle.onclick = (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    const next = btn.dataset.orient;
    if (!next || next === state.orientation) return;
    state.orientation = next;
    state.selectedId = null;
    renderTopbar();
    renderCanvas();
    renderInspector();
  };

  el.btnAdd.onclick = openAddModal;
  el.btnCloseModal.onclick = () => el.addModal.classList.remove('open');
  el.addModal.onclick = (e) => { if (e.target === el.addModal) el.addModal.classList.remove('open'); };
  el.btnAutoArrange.onclick = () => {
    const l = ensureLayout();
    if (!l) return;
    const next = !isAutoArrange();
    if (!next) {
      const { slots } = resolveActiveLayout();
      snapshotOrientationPositions(slots);
      l.autoArrangeWidgets = false;
    } else {
      l.autoArrangeWidgets = true;
      autoArrangeAll();
    }
    setDirty(true);
    renderTopbar();
    const board = getBoardEl();
    if (board) {
      const { slots, maxHalfRows } = resolveActiveLayout();
      const cell = state.cellPx || 88;
      const gap = calcGap(cell);
      applySlotsInPlace(board, slots, null, cell, gap);
      const { baseRows } = getGridMetrics();
      board.style.height = Math.max(baseRows, Math.ceil(maxHalfRows / 2)) * cell + 'px';
      renderInspector();
    } else {
      renderCanvas();
      renderInspector();
    }
  };
  el.btnReload.onclick = () => postToHost({ type: 'reloadProfile' });
  if (el.btnLockReload) {
    el.btnLockReload.onclick = () => postToHost({ type: 'reloadProfile' });
  }
  el.btnSave.onclick = saveProfile;

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (isDeviceConnected() && !state.drag && !state.dropTimer) renderCanvas();
    });
    ro.observe(el.canvasWrap);
  } else {
    window.addEventListener('resize', () => {
      if (isDeviceConnected() && !state.drag && !state.dropTimer) renderCanvas();
    });
  }

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveProfile();
    }
  });

  if (webview) {
    webview.addEventListener('message', (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'context') {
        state.device = msg.device || null;
        state.updatedAt = msg.updatedAt || 0;
        state.error = msg.error || '';
        state.profile = msg.profile ? JSON.parse(JSON.stringify(msg.profile)) : null;
        state.selectedId = null;
        setDirty(false);
        renderTopbar();
        renderCanvas();
        renderInspector();
      } else if (msg.type === 'pickedFile') {
        const targetId = state.pendingPicks[msg.requestId] || state.selectedId;
        delete state.pendingPicks[msg.requestId];
        if (msg.canceled || !msg.path || !targetId) return;
        const sc = getShortcutData(targetId);
        if (!sc) return;
        sc.type = 'open_target';
        sc.target = msg.path;
        if (!sc.label && msg.name) sc.label = msg.name;
        if (msg.iconBase64) sc.customIcon = msg.iconBase64;
        setDirty(true);
        renderCanvas();
        renderInspector();
      } else if (msg.type === 'saveResult') {
        if (msg.ok) {
          state.updatedAt = msg.updatedAt || Date.now();
          setDirty(false);
          showToast('Profil telefona kaydedildi.', 'ok');
        } else {
          showToast(msg.error || 'Kaydetme başarısız oldu.', 'err');
        }
      }
    });
  }

  renderTopbar();
  renderCanvas();
  renderInspector();
  postToHost({ type: 'ready' });
})();
