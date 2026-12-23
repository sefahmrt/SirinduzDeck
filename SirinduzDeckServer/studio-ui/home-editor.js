(function () {
  const webview = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const SNAP = 0.5;
  const COLORS = ['#1D70F5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4'];

  const WIDGET_TYPES = [
    { id: 'shortcut', label: 'Kısayol / Program', icon: '⚡', w: 1, h: 1, isShortcut: true },
    { id: 'clock', label: 'Saat', icon: '🕒', w: 2, h: 2 },
    { id: 'media', label: 'Medya', icon: '🎵', w: 2, h: 1 },
    { id: 'date', label: 'Tarih', icon: '📅', w: 1, h: 1 },
    { id: 'weather', label: 'Hava Durumu', icon: '⛅', w: 1, h: 1 },
    { id: 'perf', label: 'Performans', icon: '📊', w: 2, h: 1 },
    { id: 'quick', label: 'Hızlı İşlemler', icon: '⚙️', w: 2, h: 1 },
    { id: 'timer', label: 'Zamanlayıcı', icon: '⏱️', w: 1, h: 1 },
    { id: 'system', label: 'Sistem', icon: '🖥️', w: 1, h: 1 },
    { id: 'calendar', label: 'Takvim', icon: '🗓️', w: 2, h: 2 },
    { id: 'world', label: 'Dünya Saati', icon: '🌍', w: 2, h: 1 },
    { id: 'progress', label: 'İlerleme', icon: '⏳', w: 2, h: 1 },
    { id: 'countdown', label: 'Geri Sayım', icon: '⏳', w: 1, h: 1 },
    { id: 'moon', label: 'Ay Evresi', icon: '🌙', w: 1, h: 1 },
    { id: 'greeting', label: 'Karşılama', icon: '👋', w: 2, h: 1 },
    { id: 'forecast', label: 'Günlük Tahmin', icon: '🌦️', w: 2, h: 1 },
    { id: 'hourly', label: 'Saatlik Tahmin', icon: '🌡️', w: 2, h: 1 },
    { id: 'sun', label: 'Güneş', icon: '☀️', w: 1, h: 1 },
    { id: 'wxdetail', label: 'Hava Detayı', icon: '💨', w: 2, h: 1 },
    { id: 'cpu', label: 'CPU', icon: '🧠', w: 1, h: 1 },
    { id: 'ram', label: 'RAM', icon: '💾', w: 1, h: 1 },
    { id: 'gpu', label: 'GPU', icon: '🎮', w: 1, h: 1 },
    { id: 'network', label: 'Ağ', icon: '🌐', w: 2, h: 1 },
    { id: 'storage', label: 'Depolama', icon: '💿', w: 1, h: 1 },
    { id: 'battery', label: 'Pil', icon: '🔋', w: 1, h: 1 },
    { id: 'procs', label: 'İşlemler', icon: '📋', w: 2, h: 2 },
    { id: 'volume', label: 'Ses', icon: '🔊', w: 2, h: 1 },
    { id: 'power', label: 'Güç', icon: '⏻', w: 1, h: 1 },
    { id: 'apps', label: 'Uygulamalar', icon: '📱', w: 2, h: 2 },
    { id: 'shortcuts', label: 'Kısayollar', icon: '🧩', w: 2, h: 1 },
    { id: 'youtube', label: 'YouTube', icon: '▶️', w: 2, h: 1 },
    { id: 'clipboard', label: 'Pano', icon: '📋', w: 1, h: 1 },
    { id: 'recents', label: 'Son Kullanılanlar', icon: '🕘', w: 2, h: 1 }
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
    selectedId: null,
    dirty: false,
    pendingSaveId: null,
    pendingPicks: {},
    drag: null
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

  function normalizeSize(w, h, maxCols) {
    const nw = Number(w);
    const nh = Number(h);
    if (nw <= 0.75 && nh <= 0.75) return { w: 0.5, h: 0.5 };
    return {
      w: clamp(Math.round(Number.isFinite(nw) ? nw : 1), 1, maxCols),
      h: clamp(Math.round(Number.isFinite(nh) ? nh : 1), 1, 4)
    };
  }

  function parseSizeStr(str, maxCols) {
    if (typeof str !== 'string') return null;
    const m = str.match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/);
    if (!m) return null;
    return normalizeSize(Number(m[1]), Number(m[2]), maxCols);
  }

  function getValidSizes(maxCols) {
    const list = ['0.5x0.5'];
    for (let h = 1; h <= 4; h++) {
      for (let w = 1; w <= maxCols; w++) {
        list.push(w + 'x' + h);
      }
    }
    return list;
  }

  function setDirty(flag) {
    state.dirty = Boolean(flag);
    el.dirtyPill.classList.toggle('show', state.dirty);
    el.btnSave.disabled = !state.profile || !state.device;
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
    return id === 'shortcut' || id.startsWith('shortcut_');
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
    const def = TYPE_MAP[id] || (isShortcutId(id) ? TYPE_MAP.shortcut : { w: 1, h: 1 });
    const parsed = l && parseSizeStr(l.widgetSizes && l.widgetSizes[id], cols);
    if (parsed) return parsed;
    return normalizeSize(def.w, def.h, cols);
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
    const norm = normalizeSize(rect.w, rect.h, cols);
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
    const def = TYPE_MAP[id] || { label: id, icon: '🧩' };
    return {
      label: meta.label || def.label,
      icon: def.icon,
      customIcon: '',
      color: meta.color || '#1D70F5',
      typeLabel: def.label
    };
  }

  function computeCellPx(displayRows) {
    const { cols } = getGridMetrics();
    const wrapW = Math.max(240, el.canvasWrap.clientWidth - 28);
    const wrapH = Math.max(200, el.canvasWrap.clientHeight - 28);
    const byW = (wrapW * 0.90) / cols;
    const byH = (wrapH * 0.90) / displayRows;
    return clamp(Math.floor(Math.min(byW, byH)), 44, 240);
  }

  function renderTopbar() {
    if (!state.device) {
      el.deviceDot.className = 'dot';
      el.deviceName.textContent = 'Bağlı Cihaz Yok';
      el.deviceMeta.textContent = '';
    } else {
      el.deviceDot.className = 'dot' + (state.device.online ? ' online' : '');
      el.deviceName.textContent = state.device.name || state.device.deviceId || 'Mobil Cihaz';
      const scr = state.device.screen;
      const { cols } = getGridMetrics();
      el.deviceMeta.textContent = [state.device.platform, scr ? scr.width + 'x' + scr.height : '', cols + ' sütun'].filter(Boolean).join(' • ');
    }
    const enabled = Boolean(state.device && state.profile && !state.error);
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
  }

  function renderCanvas() {
    el.canvasWrap.innerHTML = '';
    if (!state.device || state.error || !state.profile) {
      const box = document.createElement('div');
      box.className = 'empty-state';
      const h = document.createElement('h3');
      h.textContent = state.error ? 'Profil Yüklenemedi' : 'Aktif Cihaz Bulunamadı';
      const p = document.createElement('p');
      p.textContent = state.error || 'Telefon SirinduzDeck sunucusuna bağlandığında ana ekran düzeni burada görünecektir.';
      const btn = document.createElement('button');
      btn.className = 'btn btn-primary';
      btn.textContent = 'Yenile';
      btn.onclick = () => postToHost({ type: 'reloadProfile' });
      box.append(h, p, btn);
      el.canvasWrap.appendChild(box);
      return;
    }

    const { cols, baseRows } = getGridMetrics();
    const { slots, maxHalfRows } = resolveActiveLayout();
    const displayRows = Math.max(baseRows, Math.ceil(maxHalfRows / 2));
    const cellPx = computeCellPx(displayRows);
    state.cellPx = cellPx;
    const gap = Math.max(3, Math.round(cellPx * 0.045));

    const board = document.createElement('div');
    board.className = 'grid-board';
    board.style.setProperty('--cell', cellPx + 'px');
    board.style.width = cols * cellPx + 'px';
    board.style.height = displayRows * cellPx + 'px';
    board.onclick = (e) => {
      if (e.target === board || e.target.classList.contains('grid-lines')) {
        state.selectedId = null;
        renderCanvas();
        renderInspector();
      }
    };

    const lines = document.createElement('div');
    lines.className = 'grid-lines';
    lines.style.backgroundSize = `${cellPx}px ${cellPx}px, ${cellPx}px ${cellPx}px, ${cellPx * 0.5}px ${cellPx * 0.5}px, ${cellPx * 0.5}px ${cellPx * 0.5}px`;
    board.appendChild(lines);

    const ids = getActiveIds();
    ids.forEach((id) => {
      const r = slots[id] || getWidgetRect(id);
      const meta = getWidgetMeta(id);
      const isMini = r.w <= 0.5 && r.h <= 0.5;
      const card = document.createElement('div');
      card.className = 'widget-card' + (isMini ? ' mini' : '') + (state.selectedId === id ? ' selected' : '');
      card.dataset.id = id;
      card.style.left = r.x * cellPx + gap + 'px';
      card.style.top = r.y * cellPx + gap + 'px';
      card.style.width = r.w * cellPx - gap * 2 + 'px';
      card.style.height = r.h * cellPx - gap * 2 + 'px';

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
      foot.innerHTML = `<span>${meta.typeLabel}</span><span>${r.w}×${r.h}</span>`;

      const handle = document.createElement('div');
      handle.className = 'resize-handle';
      handle.onmousedown = (e) => startDrag(e, id, 'resize');

      card.onmousedown = (e) => {
        if (e.target === handle) return;
        startDrag(e, id, 'move');
      };

      card.append(accent, head, foot, handle);
      board.appendChild(card);
    });

    el.canvasWrap.appendChild(board);
  }

  function startDrag(e, id, mode) {
    e.stopPropagation();
    state.selectedId = id;
    const { slots } = resolveActiveLayout();
    if (!isAutoArrange()) snapshotOrientationPositions(slots);
    const rect = slots[id] || getWidgetRect(id);
    state.drag = { id, mode, startX: e.clientX, startY: e.clientY, orig: { ...rect }, lastSwap: 0 };
    renderCanvas();
    renderInspector();
  }

  window.addEventListener('mousemove', (e) => {
    if (!state.drag) return;
    const cell = state.cellPx || 88;
    const { cols } = getGridMetrics();
    const dx = (e.clientX - state.drag.startX) / cell;
    const dy = (e.clientY - state.drag.startY) / cell;
    const o = state.drag.orig;
    if (state.drag.mode === 'move' && isAutoArrange()) {
      const now = Date.now();
      if (now - state.drag.lastSwap < 180) return;
      const board = el.canvasWrap.querySelector('.grid-board');
      if (!board) return;
      const br = board.getBoundingClientRect();
      const bx = (e.clientX - br.left) / cell;
      const by = (e.clientY - br.top) / cell;
      const { slots } = resolveActiveLayout();
      const hitId = Object.keys(slots).find((oid) => {
        if (oid === state.drag.id) return false;
        const s = slots[oid];
        return bx >= s.x && bx <= s.x + s.w && by >= s.y && by <= s.y + s.h;
      });
      if (!hitId || !reorderActiveItem(state.drag.id, hitId)) return;
      state.drag.lastSwap = now;
    } else if (state.drag.mode === 'move') {
      setWidgetRect(state.drag.id, { x: o.x + dx, y: o.y + dy, w: o.w, h: o.h });
    } else {
      const l = ensureLayout();
      const nextSize = normalizeSize(o.w + dx, o.h + dy, cols);
      if (isAutoArrange()) {
        l.widgetSizes[state.drag.id] = nextSize.w + 'x' + nextSize.h;
      } else {
        setWidgetRect(state.drag.id, { x: o.x, y: o.y, w: nextSize.w, h: nextSize.h });
      }
    }
    setDirty(true);
    renderCanvas();
    renderInspector();
  });

  window.addEventListener('mouseup', () => {
    state.drag = null;
  });

  function renderInspector() {
    el.inspector.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'insp-title';
    title.textContent = 'Özellikler';
    el.inspector.appendChild(title);

    if (!state.profile || !state.device || !state.selectedId) {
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
      renderCanvas();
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

    const sizeSel = document.createElement('select');
    sizeSel.className = 'select';
    const validSizes = getValidSizes(cols);
    const curSizeKey = rect.w + 'x' + rect.h;
    if (!validSizes.includes(curSizeKey)) validSizes.unshift(curSizeKey);
    validSizes.forEach((sz) => {
      const opt = document.createElement('option');
      opt.value = sz;
      opt.textContent = sz.replace('x', '×') + (sz === '0.5x0.5' ? ' (Mini)' : '');
      sizeSel.appendChild(opt);
    });
    sizeSel.value = curSizeKey;
    sizeSel.onchange = () => {
      const parsed = parseSizeStr(sizeSel.value, cols);
      if (!parsed) return;
      if (isAutoArrange()) {
        l.widgetSizes[id] = parsed.w + 'x' + parsed.h;
      } else {
        const cur = getWidgetRect(id);
        setWidgetRect(id, { x: cur.x, y: cur.y, w: parsed.w, h: parsed.h });
      }
      setDirty(true);
      renderCanvas();
      renderInspector();
    };
    addField('Boyut (W×H)', sizeSel);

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
      renderCanvas();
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
      const sz = normalizeSize(wt.w, wt.h, cols);
      const alreadyActive = !wt.isShortcut && activeSet.has(wt.id);
      const btn = document.createElement('button');
      btn.className = 'type-item';
      btn.innerHTML = `<span>${wt.icon} ${wt.label}</span><span class="meta-tag">${alreadyActive ? 'Eklendi' : sz.w + '×' + sz.h}</span>`;
      btn.onclick = () => {
        if (alreadyActive) {
          state.selectedId = wt.id;
          el.addModal.classList.remove('open');
          renderCanvas();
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
    if (!state.profile || !state.device) return;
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
    renderCanvas();
    renderInspector();
  };
  el.btnReload.onclick = () => postToHost({ type: 'reloadProfile' });
  el.btnSave.onclick = saveProfile;

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (state.device && state.profile && !state.error) renderCanvas();
    });
    ro.observe(el.canvasWrap);
  } else {
    window.addEventListener('resize', () => {
      if (state.device && state.profile && !state.error) renderCanvas();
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
