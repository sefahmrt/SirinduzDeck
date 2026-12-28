(function () {
  const TABS = [
    { id: 'layout', label: 'Düzen & Profil' },
    { id: 'theme', label: 'Tema & Görünüm' },
    { id: 'home', label: 'Ana Ekran & Widget’lar' },
    { id: 'menu', label: 'Menü & Sekmeler' },
    { id: 'system', label: 'Sistem' }
  ];

  const LAYOUT_PROFILES = [
    { id: 'klasik', title: 'Klasik', desc: 'Üst başlık, alt sekme çubuğu ve sade sistem arayüzü' },
    { id: 'classic', title: 'Sağ Menü (Standart)', desc: 'İçerik solda, sabit menü sağda' },
    { id: 'focus', title: 'Tek Tuş Odak', desc: 'Tam genişlik içerik, tek tuşla açılan çekmece' },
    { id: 'touchbar', title: 'Alt Touch Bar', desc: 'Altta yatay kaydırılabilir menü şeridi' },
    { id: 'left_rail', title: 'Sol Menü', desc: 'Menü solda, içerik sağda geniş' },
    { id: 'top_bar', title: 'Üst Şerit', desc: 'Üstte simge ve isim kapsülleri' },
    { id: 'dual_rail', title: 'Çift Yan Şerit', desc: 'Menü iki yana bölünür, içerik ortada' },
    { id: 'launcher', title: 'Izgara Başlatıcı', desc: 'Köşe tuşuyla açılan tam ekran ızgara' },
    { id: 'corner_arc', title: 'Köşe Yay Menü', desc: 'Sağ alt köşeden yelpaze gibi açılan menü' },
    { id: 'bottom_sheet', title: 'Alt Çekmece', desc: 'Alttaki tutamaçtan yukarı kayan sayfa' },
    { id: 'header_bar', title: 'Başlık Menüsü', desc: 'Başlıkta sayfa adı ve açılır liste' },
    { id: 'carousel_strip', title: 'Kart Destesi', desc: 'Ortada yatay kaydırılan büyük kartlar' },
    { id: 'control_center', title: 'Kontrol Merkezi', desc: 'Menü, medya ve ayarlar tek panelde' },
    { id: 'edge_scrub', title: 'Kenar Kaydırma', desc: 'Sağ kenar rayında kaydırarak sayfa değiştir' },
    { id: 'corner_stack', title: 'Köşe Kart Destesi', desc: 'Sağ alttan basamaklı, adı yazan kapsüller' },
    { id: 'free_bubble', title: 'Yüzen Balon', desc: 'İstediğin yere sürüklenen tek menü balonu' }
  ];

  const WIDGETS = [
    { id: 'clock', title: 'Saat' },
    { id: 'date', title: 'Tarih' },
    { id: 'weather', title: 'Hava Durumu' },
    { id: 'perf', title: 'PC Performansı' },
    { id: 'media', title: 'Çalan Müzik' },
    { id: 'quick', title: 'Hızlı Kontrol' },
    { id: 'timer', title: 'Zamanlayıcı' },
    { id: 'system', title: 'Sistem' },
    { id: 'calendar', title: 'Takvim' },
    { id: 'world', title: 'Dünya Saatleri' },
    { id: 'progress', title: 'Zaman İlerlemesi' },
    { id: 'countdown', title: 'Geri Sayım' },
    { id: 'moon', title: 'Ay Evresi' },
    { id: 'greeting', title: 'Selamlama' },
    { id: 'forecast', title: 'Günlük Tahmin' },
    { id: 'hourly', title: 'Saatlik Tahmin' },
    { id: 'sun', title: 'Gün Doğumu / Batımı' },
    { id: 'wxdetail', title: 'Hava Ayrıntıları' },
    { id: 'cpu', title: 'İşlemci' },
    { id: 'ram', title: 'Bellek (RAM)' },
    { id: 'gpu', title: 'Ekran Kartı' },
    { id: 'network', title: 'Ağ Hızı' },
    { id: 'storage', title: 'Diskler' },
    { id: 'battery', title: 'Pil' },
    { id: 'procs', title: 'En Çok Kullananlar' },
    { id: 'volume', title: 'Ses Kontrolü' },
    { id: 'power', title: 'Güç' },
    { id: 'apps', title: 'Uygulama Başlat' },
    { id: 'shortcuts', title: 'Favori Komutlar' },
    { id: 'shortcut', title: 'Kısayol' },
    { id: 'clipboard', title: 'Pano Senkron' },
    { id: 'recents', title: 'Son Kullanılanlar' },
    { id: 'youtube', title: 'YouTube Kumandası' }
  ];

  const ALL_WIDGET_IDS = WIDGETS.map((w) => w.id);
  const MAIN_ORDER = ['clock', 'date', 'weather', 'perf'];
  const DEFAULT_WIDGET_ORDER = [...MAIN_ORDER, ...ALL_WIDGET_IDS.filter((id) => !MAIN_ORDER.includes(id))];

  const RAIL_PAGES = [
    { key: 'media', title: 'Çalıyor' },
    { key: 'search', title: 'Ara' },
    { key: 'mediaplus', title: 'Medya' },
    { key: 'time', title: 'Zaman' },
    { key: 'system', title: 'Sistem' },
    { key: 'windows', title: 'Windows' },
    { key: 'window', title: 'Pencere' },
    { key: 'edit', title: 'Düzenle' },
    { key: 'keys', title: 'Tuşlar' },
    { key: 'browser', title: 'Tarayıcı' },
    { key: 'apps', title: 'Uygulamalar' },
    { key: 'folders', title: 'Klasörler' },
    { key: 'settings', title: 'Windows Ayarları' },
    { key: 'info', title: 'Bilgi' },
    { key: 'present', title: 'Sunum' },
    { key: 'mouse', title: 'Fare' },
    { key: 'code', title: 'VS Code' }
  ];
  const RAIL_KEYS = RAIL_PAGES.map((p) => p.key);

  const PROFILES = [
    { id: 'game', title: 'Oyun', desc: 'PC performansı, müzik ve hızlı kontrol', widgets: [['perf', '2x2'], ['clock', '2x2'], ['media', '2x1'], ['quick', '2x1']], rail: ['media', 'mediaplus', 'system', 'window', 'keys', 'apps', 'mouse'] },
    { id: 'code', title: 'Kodlama (VS Code)', desc: 'VS Code, düzenleme ve sistem takibi', widgets: [['clock', '2x2'], ['date', '1x1'], ['perf', '2x1'], ['timer', '1x1'], ['quick', '2x1']], rail: ['code', 'edit', 'keys', 'window', 'browser', 'apps', 'info'] },
    { id: 'present', title: 'Sunum', desc: 'Sade ekran, sunum kumandası', widgets: [['clock', '2x2'], ['timer', '2x2'], ['system', '2x1'], ['quick', '2x1']], rail: ['present', 'window', 'system', 'media', 'mediaplus'] },
    { id: 'media', title: 'Medya ve Müzik', desc: 'Müzik, ses ve hızlı kontrol', widgets: [['media', '3x2'], ['clock', '1x1'], ['weather', '1x1'], ['quick', '4x1']], rail: ['media', 'mediaplus', 'search', 'apps', 'system'] },
    { id: 'focus', title: 'Çalışma / Odak', desc: 'Pomodoro ve dikkat dağıtmayan ekran', widgets: [['timer', '2x2'], ['clock', '2x1'], ['date', '1x1'], ['system', '1x1']], rail: ['time', 'edit', 'browser', 'apps', 'info'] },
    { id: 'power', title: 'Tam Kontrol', desc: 'Tüm widget’lar ve tüm menüler açık', widgets: 'all', rail: RAIL_KEYS },
    { id: 'minimal', title: 'Minimal / Sade', desc: 'Saat, tarih ve müzik', widgets: [['clock', '2x2'], ['media', '2x1'], ['date', '2x1']], rail: ['media', 'search', 'time', 'system'] },
    { id: 'remote', title: 'Uzak Masaüstü / Fare', desc: 'Fare, tuşlar ve pencere kontrolü', widgets: [['clock', '2x2'], ['perf', '2x2'], ['system', '2x1'], ['quick', '2x1']], rail: ['mouse', 'keys', 'window', 'windows', 'system', 'info'] },
    { id: 'browse', title: 'Tarayıcı ve Araştırma', desc: 'Tarayıcı, arama ve takvim', widgets: [['calendar', '2x2'], ['clock', '2x1'], ['weather', '1x1'], ['media', '1x1']], rail: ['browser', 'edit', 'search', 'apps', 'folders'] },
    { id: 'study', title: 'Ders / Not Alma', desc: 'Takvim, zamanlayıcı ve not araçları', widgets: [['calendar', '2x2'], ['clock', '2x1'], ['date', '1x1'], ['timer', '1x1'], ['weather', '2x1']], rail: ['edit', 'browser', 'folders', 'time', 'apps'] }
  ];

  const THEME_LIST = [
    { id: 'system', name: 'Standart (Otomatik)', bg: '#f2f2f7', fg: '#111114', accent: '#0a84ff' },
    { id: 'light', name: 'Beyaz', bg: '#f2f2f7', fg: '#111114', accent: '#0a84ff' },
    { id: 'dark', name: 'Beyaz (Karanlık)', bg: '#0b0b0d', fg: '#ffffff', accent: '#4da3ff' },
    { id: 'minecraft', name: 'Minecraft', bg: '#1b2a14', fg: '#ffffff', accent: '#7ec850' },
    { id: 'spider', name: 'Örümcek Adam', bg: '#060a1c', fg: '#ffffff', accent: '#ff3347' },
    { id: 'neon', name: 'Neon Siber', bg: '#04030c', fg: '#e8feff', accent: '#27f5ff' },
    { id: 'terminal', name: 'Terminal', bg: '#000000', fg: '#c9ffd4', accent: '#39ff6a' },
    { id: 'brutal', name: 'Brutalist', bg: '#1b1b1b', fg: '#ffffff', accent: '#ffe600' },
    { id: 'glass', name: 'Buzlu Cam', bg: '#0f1b33', fg: '#ffffff', accent: '#a8c8ff' },
    { id: 'bubble', name: 'Baloncuk', bg: '#1f1030', fg: '#fff0f8', accent: '#ff9ecb' },
    { id: 'minimal', name: 'Minimal', bg: '#000000', fg: '#ffffff', accent: '#ffffff' },
    { id: 'leaf', name: 'Orman Yaprağı', bg: '#0c150d', fg: '#f2fbe6', accent: '#b9e37a' },
    { id: 'retro', name: 'Retro Pikap', bg: '#2a1a10', fg: '#fbeccb', accent: '#f2a541' },
    { id: 'cockpit', name: 'Kokpit', bg: '#070b11', fg: '#eef5ff', accent: '#ff7a1a' },
    { id: 'relief', name: 'Kabartma', bg: '#23262d', fg: '#f4f7fc', accent: '#7cc4ff' },
    { id: 'aurora', name: 'Kutup Işığı', bg: '#06121a', fg: '#e8fffb', accent: '#5eead4' },
    { id: 'blueprint', name: 'Mimari Çizim', bg: '#0d3b73', fg: '#ffffff', accent: '#ffffff' },
    { id: 'ticket', name: 'Bilet', bg: '#141019', fg: '#fff1ed', accent: '#ff6f61' },
    { id: 'folder', name: 'Dosya Dolabı', bg: '#12140f', fg: '#fbf6e0', accent: '#d9c27a' },
    { id: 'gameboy', name: 'Game Boy', bg: '#9bbc0f', fg: '#0f380f', accent: '#8b1e4a' },
    { id: 'standby', name: 'StandBy', bg: '#000000', fg: '#ff3b30', accent: '#ff2a1f' },
    { id: 'keycap', name: 'Mekanik Klavye', bg: '#0e1014', fg: '#f2f4f8', accent: '#ff8a1f' },
    { id: 'schematic', name: 'Teknik Çizim', bg: '#003153', fg: '#ffffff', accent: '#ffffff' },
    { id: 'paper', name: 'Gazete', bg: '#efe6d2', fg: '#1a140d', accent: '#8b1a1a' },
    { id: 'sticker', name: 'Çıkartma', bg: '#fff3d6', fg: '#111111', accent: '#ff5d73' }
  ];

  const ACCENT_PRESETS = [
    '#ff8fec', '#8fd3ff', '#8fffb8', '#ffb86b', '#c4a3ff',
    '#ff8f8f', '#ffe066', '#5eead4', '#f9a8d4', '#e5e5ea'
  ];

  const BASE_COLOR_PRESETS = [
    { id: 'black', label: 'Saf Siyah', hex: '#000000' },
    { id: 'darkgray', label: 'Koyu Gri', hex: '#16181d' },
    { id: 'navy', label: 'Gece Mavisi', hex: '#0b162c' },
    { id: 'forest', label: 'Orman Yeşili', hex: '#0c1f17' },
    { id: 'burgundy', label: 'Bordo', hex: '#260b14' },
    { id: 'plum', label: 'Gece Moru', hex: '#191028' },
    { id: 'white', label: 'Açık Beyaz', hex: '#f4f5f8' },
    { id: 'cream', label: 'Sıcak Krem', hex: '#f3ead8' }
  ];

  const CLOCK_STYLES = [
    { id: 'digital', title: 'Dijital' },
    { id: 'stacked', title: 'Üst üste' },
    { id: 'flip', title: 'Çevirmeli' },
    { id: 'segment', title: 'LCD' },
    { id: 'dots', title: 'Nokta matris' },
    { id: 'binary', title: 'İkili (binary)' },
    { id: 'words', title: 'Yazıyla' },
    { id: 'fuzzy', title: 'Sohbet dili' },
    { id: 'bars', title: 'Çubuklu' },
    { id: 'rings', title: 'Halkalı' },
    { id: 'analog', title: 'Analog' },
    { id: 'classic', title: 'Analog rakamlı' },
    { id: 'roman', title: 'Roma rakamlı' },
    { id: 'minimal', title: 'Sade analog' }
  ];

  const DEFAULT_METRICS = ['cpu', 'ram', 'gpu', 'cpuTemp', 'gpuTemp', 'ramUsed'];

  const DEFAULT_SETTINGS = {
    theme: 'system',
    customAccent: null,
    customBase: null,
    startPage: 'home',
    autoHideHomeChrome: true,
    autoArrangeWidgets: true,
    clock: { style: 'stacked', h24: true, seconds: false },
    weather: { city: 'Bafra', lat: 41.5667, lon: 35.9, unit: 'C' },
    widgets: { order: DEFAULT_WIDGET_ORDER, hidden: DEFAULT_WIDGET_ORDER.filter((id) => !MAIN_ORDER.includes(id)), locked: false, positions: {} },
    widgetSizes: {},
    widgetPositions: {},
    perf: { metrics: DEFAULT_METRICS, chart: 'none' },
    dim: { after: 0, level: 0.6 },
    ui: { orientation: 'auto', scale: 1, tileSize: 'normal', railLabels: true, railOpen: true, headerStats: true, haptics: true, sounds: true, layoutProfile: 'klasik', bubble: { x: 0.93, y: 0.66 } },
    profile: null,
    railHidden: [],
    railOrder: [],
    pageItems: {},
    statsMs: 3000
  };

  let activeTab = 'layout';
  let deviceInfo = null;
  let rawProfile = null;
  let baseUpdatedAt = 0;
  let hasProfile = false;
  let lastError = '';
  let state = cloneSettings(DEFAULT_SETTINGS);
  let dirty = false;
  let cityResults = [];
  let cityQuery = '';
  let citySearching = false;
  let pendingSaveId = null;

  const $ = (id) => document.getElementById(id);
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');

  function cloneSettings(src) {
    return JSON.parse(JSON.stringify(src));
  }

  function postBridge(msg) {
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage(msg);
    }
  }

  function showToast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function isDeviceOnline() {
    return Boolean(deviceInfo && deviceInfo.online === true);
  }

  function isDeviceConnected() {
    return Boolean(isDeviceOnline() && hasProfile && !lastError);
  }

  function setDirty(flag) {
    dirty = Boolean(flag);
    $('dirtyPill').classList.toggle('show', dirty);
    $('btnSave').disabled = !isDeviceConnected() || !dirty;
  }

  function hydrateFromProfile(profile, serverUpdatedAt) {
    rawProfile = profile && typeof profile === 'object' ? JSON.parse(JSON.stringify(profile)) : {};
    baseUpdatedAt = Number(serverUpdatedAt) || Number(rawProfile.updatedAt) || 0;
    const layout = rawProfile.layout && typeof rawProfile.layout === 'object' ? rawProfile.layout : {};
    const themeObj = rawProfile.theme && typeof rawProfile.theme === 'object' ? rawProfile.theme : null;
    const themeId = typeof rawProfile.theme === 'string'
      ? rawProfile.theme
      : (themeObj && (themeObj.id || themeObj.theme)) || DEFAULT_SETTINGS.theme;

    const next = cloneSettings(DEFAULT_SETTINGS);
    Object.assign(next, layout);
    next.theme = themeId;
    next.customAccent = themeObj && 'customAccent' in themeObj ? themeObj.customAccent : (layout.customAccent ?? null);
    next.customBase = themeObj && 'customBase' in themeObj ? themeObj.customBase : (layout.customBase ?? null);
    next.clock = { ...DEFAULT_SETTINGS.clock, ...(layout.clock || {}) };
    next.weather = { ...DEFAULT_SETTINGS.weather, ...(layout.weather || {}) };
    next.widgets = {
      order: Array.isArray(layout.widgets && layout.widgets.order) ? layout.widgets.order : [...DEFAULT_WIDGET_ORDER],
      hidden: Array.isArray(layout.widgets && layout.widgets.hidden) ? layout.widgets.hidden : [...DEFAULT_SETTINGS.widgets.hidden],
      locked: Boolean(layout.widgets && layout.widgets.locked),
      positions: (layout.widgets && layout.widgets.positions) || {}
    };
    next.dim = { ...DEFAULT_SETTINGS.dim, ...(layout.dim || {}) };
    next.ui = { ...DEFAULT_SETTINGS.ui, ...(layout.ui || {}) };
    if (!next.ui.layoutProfile) next.ui.layoutProfile = 'klasik';
    next.railHidden = Array.isArray(layout.railHidden) ? layout.railHidden : [];
    next.railOrder = Array.isArray(layout.railOrder) ? layout.railOrder : [];
    next.pageItems = layout.pageItems && typeof layout.pageItems === 'object' ? layout.pageItems : {};
    next.statsMs = [2000, 3000, 5000, 10000].includes(layout.statsMs) ? layout.statsMs : DEFAULT_SETTINGS.statsMs;
    state = next;
    setDirty(false);
  }

  function buildProfilePayload() {
    const prevLayout = rawProfile && rawProfile.layout && typeof rawProfile.layout === 'object' ? rawProfile.layout : {};
    const nextLayout = {
      autoHideHomeChrome: state.autoHideHomeChrome,
      autoArrangeWidgets: state.autoArrangeWidgets,
      startPage: state.startPage,
      profile: state.profile,
      clock: state.clock,
      weather: state.weather,
      widgets: {
        ...state.widgets,
        positions: prevLayout.widgets && prevLayout.widgets.positions ? prevLayout.widgets.positions : state.widgets.positions
      },
      widgetSizes: state.widgetSizes,
      widgetPositions: state.widgetPositions !== undefined ? state.widgetPositions : (prevLayout.widgetPositions || {}),
      perf: state.perf || prevLayout.perf || DEFAULT_SETTINGS.perf,
      dim: state.dim,
      ui: state.ui,
      railHidden: state.railHidden,
      railOrder: state.railOrder,
      pageItems: state.pageItems,
      statsMs: state.statsMs
    };

    return {
      layout: nextLayout,
      theme: {
        id: state.theme || 'system',
        customAccent: state.customAccent || null,
        customBase: state.customBase || null
      },
      baseUpdatedAt
    };
  }

  function saveNow() {
    if (!isDeviceConnected() || !dirty) return;
    pendingSaveId = 'save_' + Date.now();
    $('btnSave').disabled = true;
    const payload = buildProfilePayload();
    postBridge({
      type: 'saveProfile',
      requestId: pendingSaveId,
      baseUpdatedAt,
      profile: payload
    });
  }

  function applyPresetProfile(id) {
    const pr = PROFILES.find((x) => x.id === id);
    if (!pr) return;
    const shown = pr.widgets === 'all'
      ? [...MAIN_ORDER, ...ALL_WIDGET_IDS.filter((x) => !MAIN_ORDER.includes(x))].map((x) => [x, null])
      : pr.widgets.filter(([x]) => ALL_WIDGET_IDS.includes(x));
    const ids = shown.map(([x]) => x);
    const sizes = {};
    shown.forEach(([x, sz]) => { if (sz) sizes[x] = sz; });
    const customRail = (state.railOrder || []).filter((k) => !RAIL_KEYS.includes(k) && k !== 'prefs');
    state.profile = id;
    state.widgets = {
      order: [...ids, ...ALL_WIDGET_IDS.filter((x) => !ids.includes(x))],
      hidden: ALL_WIDGET_IDS.filter((x) => !ids.includes(x)),
      locked: Boolean(state.widgets && state.widgets.locked),
      positions: {}
    };
    state.widgetSizes = sizes;
    state.widgetPositions = {};
    state.railOrder = [...pr.rail, ...customRail];
    state.railHidden = RAIL_KEYS.filter((k) => !pr.rail.includes(k));
    setDirty(true);
    render();
  }

  function updateHeader() {
    const online = isDeviceOnline();
    const connected = isDeviceConnected();
    $('deviceDot').classList.toggle('online', online);
    $('deviceLabel').textContent = online
      ? `${deviceInfo.name || 'Mobil Cihaz'} (${deviceInfo.platform || 'mobile'})`
      : 'Cihaz Bekleniyor...';

    const overlay = $('lockOverlay');
    const titleEl = $('lockTitle');
    const descEl = $('lockDesc');
    if (overlay) {
      if (connected) {
        overlay.classList.remove('show');
      } else {
        if (lastError) {
          if (titleEl) titleEl.textContent = 'Profil Yüklenemedi';
          if (descEl) descEl.textContent = lastError;
        } else {
          if (titleEl) titleEl.textContent = 'Bağlı Cihaz Bulunamadı';
          if (descEl) descEl.textContent = 'Cihaz Ayarları için telefonun bağlı olması gerekir.';
        }
        overlay.classList.add('show');
      }
    }

    $('btnSave').disabled = !connected || !dirty;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (k === 'className') node.className = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v !== undefined && v !== null) node.setAttribute(k, v);
      });
    }
    if (Array.isArray(children)) {
      children.forEach((c) => { if (c) node.appendChild(c); });
    }
    return node;
  }

  function makeSwitch(checked, onChange) {
    const input = el('input', { type: 'checkbox' });
    input.checked = Boolean(checked);
    input.addEventListener('change', () => onChange(input.checked));
    return el('label', { className: 'switch' }, [input, el('span', { className: 'slider' })]);
  }

  function makeRow(label, sub, control) {
    return el('div', { className: 'row' }, [
      el('div', null, [
        el('div', { className: 'label', textContent: label }),
        sub ? el('div', { className: 'sub', textContent: sub }) : null
      ]),
      control
    ]);
  }

  function makeSeg(options, value, onChange) {
    return el('div', { className: 'seg' }, options.map((o) =>
      el('button', {
        type: 'button',
        className: 'seg-btn' + (o.v === value ? ' active' : ''),
        textContent: o.label,
        onClick: () => { onChange(o.v); setDirty(true); render(); }
      })
    ));
  }

  function renderTabs() {
    const bar = $('tabBar');
    bar.innerHTML = '';
    TABS.forEach((t) => {
      bar.appendChild(el('button', {
        type: 'button',
        className: 'tab-btn' + (activeTab === t.id ? ' active' : ''),
        textContent: t.label,
        onClick: () => { activeTab = t.id; render(); }
      }));
    });
  }

  function renderLayoutTab(root) {
    const lpCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Arayüz Profili' }),
      el('div', { className: 'sub', textContent: 'Menü, navigasyon ve bileşenlerin yapısal yerleşimini değiştirir.' }),
      el('div', { className: 'grid-2' }, LAYOUT_PROFILES.map((lp) => {
        const active = (state.ui.layoutProfile || 'klasik') === lp.id;
        return el('button', {
          type: 'button',
          className: 'tile' + (active ? ' active' : ''),
          onClick: () => { state.ui.layoutProfile = lp.id; setDirty(true); render(); }
        }, [
          el('div', { className: 'tile-title', textContent: lp.title }),
          el('div', { className: 'tile-desc', textContent: lp.desc })
        ]);
      })),
      makeRow(
        'Ana Sayfada Panelleri Otomatik Gizle',
        'Ana sayfadayken 1 sn sonra üst/alt/yan menüleri gizler',
        makeSwitch(state.autoHideHomeChrome !== false, (v) => { state.autoHideHomeChrome = v; setDirty(true); })
      ),
      makeRow(
        'Widget\'ları Otomatik Düzenle',
        'Kapalıyken widget\'ları ekranda istediğin konuma yerleştirebilirsin',
        makeSwitch(state.autoArrangeWidgets !== false, (v) => { state.autoArrangeWidgets = v; setDirty(true); })
      )
    ]);

    const profCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Düzen Profilleri' }),
      el('div', { className: 'sub', textContent: 'Seçilince widget düzeni ve menü o profile geçer. Özel sekmeler korunur.' }),
      el('div', { className: 'grid-2' }, PROFILES.map((pr) => {
        const active = state.profile === pr.id;
        return el('button', {
          type: 'button',
          className: 'tile' + (active ? ' active' : ''),
          onClick: () => applyPresetProfile(pr.id)
        }, [
          el('div', { className: 'tile-title', textContent: pr.title }),
          el('div', { className: 'tile-desc', textContent: pr.desc })
        ]);
      }))
    ]);

    root.appendChild(lpCard);
    root.appendChild(profCard);
  }

  function renderThemeTab(root) {
    const themeCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Tema Seçimi' }),
      el('div', { className: 'theme-grid' }, THEME_LIST.map((t) => {
        const btn = el('button', {
          type: 'button',
          className: 'theme-card' + (state.theme === t.id ? ' active' : ''),
          onClick: () => { state.theme = t.id; setDirty(true); render(); }
        }, [
          el('span', { textContent: t.name }),
          el('span', { className: 'theme-accent', style: `background:${t.accent}` })
        ]);
        btn.style.background = t.bg;
        btn.style.color = t.fg;
        return btn;
      }))
    ]);

    const baseColorInput = el('input', { type: 'color', className: 'color-pick', value: isHex(state.customBase) ? state.customBase : '#16181d' });
    baseColorInput.addEventListener('input', () => {
      state.customBase = baseColorInput.value.toLowerCase();
      setDirty(true);
      render();
    });
    const baseHexInput = el('input', { type: 'text', className: 'txt', placeholder: '#rrggbb (özel tema rengi)', value: state.customBase || '' });
    baseHexInput.addEventListener('input', () => {
      const v = baseHexInput.value.trim();
      const full = v.startsWith('#') ? v : '#' + v;
      if (isHex(full)) {
        state.customBase = full.toLowerCase();
        setDirty(true);
        baseColorInput.value = state.customBase;
      }
    });

    const baseCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Tema Ana Rengi (customBase)' }),
      el('div', { className: 'chips' }, [
        el('button', {
          type: 'button',
          className: 'chip' + (!state.customBase ? ' active' : ''),
          textContent: 'Varsayılan',
          onClick: () => { state.customBase = null; setDirty(true); render(); }
        }),
        ...BASE_COLOR_PRESETS.map((p) => el('button', {
          type: 'button',
          className: 'chip' + (state.customBase === p.hex ? ' active' : ''),
          onClick: () => { state.customBase = p.hex; setDirty(true); render(); }
        }, [
          el('span', { className: 'swatch-dot', style: `background:${p.hex}` }),
          el('span', { textContent: p.label })
        ]))
      ]),
      el('div', { className: 'input-row' }, [
        baseColorInput,
        baseHexInput,
        el('button', { type: 'button', className: 'btn', textContent: 'Sıfırla', onClick: () => { state.customBase = null; setDirty(true); render(); } })
      ])
    ]);

    const accColorInput = el('input', { type: 'color', className: 'color-pick', value: isHex(state.customAccent) ? state.customAccent : '#1d70f5' });
    accColorInput.addEventListener('input', () => {
      state.customAccent = accColorInput.value.toLowerCase();
      setDirty(true);
      render();
    });
    const accHexInput = el('input', { type: 'text', className: 'txt', placeholder: '#rrggbb (özel vurgu rengi)', value: state.customAccent || '' });
    accHexInput.addEventListener('input', () => {
      const v = accHexInput.value.trim();
      const full = v.startsWith('#') ? v : '#' + v;
      if (isHex(full)) {
        state.customAccent = full.toLowerCase();
        setDirty(true);
        accColorInput.value = state.customAccent;
      }
    });

    const accCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Vurgu Rengi (customAccent)' }),
      el('div', { className: 'chips' }, [
        el('button', {
          type: 'button',
          className: 'chip' + (!state.customAccent ? ' active' : ''),
          textContent: 'Varsayılan',
          onClick: () => { state.customAccent = null; setDirty(true); render(); }
        }),
        ...ACCENT_PRESETS.map((hex) => el('button', {
          type: 'button',
          className: 'chip' + (state.customAccent === hex ? ' active' : ''),
          onClick: () => { state.customAccent = hex; setDirty(true); render(); }
        }, [
          el('span', { className: 'swatch-dot', style: `background:${hex}` }),
          el('span', { textContent: hex })
        ]))
      ]),
      el('div', { className: 'input-row' }, [
        accColorInput,
        accHexInput,
        el('button', { type: 'button', className: 'btn', textContent: 'Sıfırla', onClick: () => { state.customAccent = null; setDirty(true); render(); } })
      ])
    ]);

    root.appendChild(themeCard);
    root.appendChild(baseCard);
    root.appendChild(accCard);
  }

  async function searchCity() {
    const q = cityQuery.trim();
    if (!q) return;
    citySearching = true;
    render();
    try {
      const resp = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=tr&format=json`);
      const j = await resp.json();
      cityResults = Array.isArray(j.results) ? j.results : [];
      if (cityResults.length === 0) showToast('Şehir bulunamadı');
    } catch (_) {
      showToast('Şehir araması başarısız');
    } finally {
      citySearching = false;
      render();
    }
  }

  function renderHomeTab(root) {
    const hidden = state.widgets.hidden || [];
    const clockSelect = el('select', { className: 'txt' }, CLOCK_STYLES.map((c) => {
      const opt = el('option', { value: c.id, textContent: c.title });
      if (state.clock.style === c.id) opt.selected = true;
      return opt;
    }));
    clockSelect.addEventListener('change', () => {
      state.clock.style = clockSelect.value;
      setDirty(true);
    });

    const homeCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Ana Ekran & Saat' }),
      makeRow('Saat Stili', 'Ana ekrandaki saat widget görünümü', clockSelect),
      makeRow('24 Saat Biçimi', null, makeSwitch(state.clock.h24, (v) => { state.clock.h24 = v; setDirty(true); })),
      makeRow('Saniyeyi Göster', null, makeSwitch(state.clock.seconds, (v) => { state.clock.seconds = v; setDirty(true); })),
      makeRow('Düzeni Kilitle', 'Açıkken widget’lar sürüklenemez', makeSwitch(state.widgets.locked, (v) => { state.widgets.locked = v; setDirty(true); })),
      makeRow('Otomatik Karartma', 'Ana ekranda dokunulmazsa ekran kararır', makeSeg([
        { v: 0, label: 'Kapalı' },
        { v: 1, label: '1 dk' },
        { v: 5, label: '5 dk' },
        { v: 15, label: '15 dk' },
        { v: 30, label: '30 dk' }
      ], state.dim.after, (v) => { state.dim.after = v; })),
      state.dim.after > 0
        ? makeRow('Karartma Düzeyi', null, makeSeg([
            { v: 0.4, label: 'Hafif' },
            { v: 0.6, label: 'Orta' },
            { v: 0.8, label: 'Yoğun' }
          ], state.dim.level, (v) => { state.dim.level = v; }))
        : null,
      el('div', { className: 'row-col' }, [
        el('div', { className: 'label', textContent: `Widget’lar (${WIDGETS.length - hidden.length}/${WIDGETS.length} açık)` }),
        el('div', { className: 'chips' }, WIDGETS.map((w) => {
          const on = !hidden.includes(w.id);
          return el('button', {
            type: 'button',
            className: 'chip' + (on ? ' active' : ''),
            textContent: w.title,
            onClick: () => {
              state.widgets.hidden = on ? [...hidden, w.id] : hidden.filter((x) => x !== w.id);
              setDirty(true);
              render();
            }
          });
        })),
        el('div', { className: 'input-row' }, [
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Widget Düzenini Sıfırla',
            onClick: () => {
              state.widgets = {
                order: [...DEFAULT_WIDGET_ORDER],
                hidden: [...DEFAULT_SETTINGS.widgets.hidden],
                locked: Boolean(state.widgets.locked),
                positions: {}
              };
              state.widgetSizes = {};
              state.widgetPositions = {};
              state.clock.style = DEFAULT_SETTINGS.clock.style;
              state.weather = { ...state.weather, city: DEFAULT_SETTINGS.weather.city, lat: DEFAULT_SETTINGS.weather.lat, lon: DEFAULT_SETTINGS.weather.lon };
              state.perf = { ...DEFAULT_SETTINGS.perf };
              setDirty(true);
              render();
              showToast('Widget düzeni sıfırlandı');
            }
          })
        ])
      ])
    ]);

    const qInput = el('input', { type: 'text', className: 'txt', placeholder: 'Şehir ara… (Open-Meteo)', value: cityQuery });
    qInput.addEventListener('input', () => { cityQuery = qInput.value; });
    qInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchCity(); });

    const manCity = el('input', { type: 'text', className: 'txt', placeholder: 'Şehir adı', value: state.weather.city || '' });
    manCity.addEventListener('input', () => { state.weather.city = manCity.value; setDirty(true); });
    const manLat = el('input', { type: 'number', step: '0.0001', className: 'txt', placeholder: 'Enlem (lat)', value: state.weather.lat ?? '' });
    manLat.addEventListener('input', () => { const n = Number(manLat.value); if (Number.isFinite(n)) { state.weather.lat = n; setDirty(true); } });
    const manLon = el('input', { type: 'number', step: '0.0001', className: 'txt', placeholder: 'Boylam (lon)', value: state.weather.lon ?? '' });
    manLon.addEventListener('input', () => { const n = Number(manLon.value); if (Number.isFinite(n)) { state.weather.lon = n; setDirty(true); } });

    const wxCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Hava Durumu' }),
      makeRow('Mevcut Konum', `${state.weather.lat}, ${state.weather.lon}`, el('span', { className: 'label', style: 'color:#60A5FA', textContent: state.weather.city || 'Bafra' })),
      el('div', { className: 'row-col' }, [
        el('div', { className: 'label', textContent: 'Şehir Ara' }),
        el('div', { className: 'input-row' }, [
          qInput,
          el('button', { type: 'button', className: 'btn btn-primary', textContent: citySearching ? 'Aranıyor…' : 'Ara', onClick: searchCity })
        ]),
        cityResults.length > 0
          ? el('div', { className: 'city-res' }, cityResults.map((c) => el('button', {
              type: 'button',
              className: 'city-item',
              onClick: () => {
                state.weather.city = c.name;
                state.weather.lat = c.latitude;
                state.weather.lon = c.longitude;
                cityResults = [];
                cityQuery = '';
                setDirty(true);
                render();
              }
            }, [
              el('span', { textContent: c.name }),
              el('span', { className: 'sub', textContent: [c.admin1, c.country].filter(Boolean).join(', ') })
            ])))
          : null,
        el('div', { className: 'input-row' }, [manCity, manLat, manLon])
      ]),
      makeRow('Sıcaklık Birimi', null, makeSeg([
        { v: 'C', label: '°C' },
        { v: 'F', label: '°F' }
      ], state.weather.unit || 'C', (v) => { state.weather.unit = v; }))
    ]);

    root.appendChild(homeCard);
    root.appendChild(wxCard);
  }

  function renderMenuTab(root) {
    const railHidden = state.railHidden || [];
    const railCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Menü Sekmeleri' }),
      el('div', { className: 'sub', textContent: 'Menüde gösterilecek sekmeleri seçin.' }),
      el('div', { className: 'chips' }, RAIL_PAGES.map((pg) => {
        const on = !railHidden.includes(pg.key);
        return el('button', {
          type: 'button',
          className: 'chip' + (on ? ' active' : ''),
          textContent: pg.title,
          onClick: () => {
            state.railHidden = on ? [...railHidden, pg.key] : railHidden.filter((x) => x !== pg.key);
            setDirty(true);
            render();
          }
        });
      }))
    ]);

    const uiCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Arayüz & Sekmeler' }),
      makeRow('Açılış Sayfası', null, makeSeg([
        { v: 'home', label: 'Ana Sayfa' },
        { v: 'media', label: 'Çalıyor' },
        { v: 'search', label: 'Ara' },
        { v: 'time', label: 'Zaman' }
      ], state.startPage || 'home', (v) => { state.startPage = v; })),
      makeRow('Ekran Yönü', null, makeSeg([
        { v: 'auto', label: 'Otomatik' },
        { v: 'landscape', label: 'Yatay' },
        { v: 'portrait', label: 'Dik' }
      ], state.ui.orientation || 'auto', (v) => { state.ui.orientation = v; })),
      makeRow('Arayüz Ölçek Boyutu', null, makeSeg([
        { v: 0.85, label: 'Çok Küçük' },
        { v: 0.92, label: 'Küçük' },
        { v: 1, label: 'Normal' },
        { v: 1.08, label: 'Büyük' },
        { v: 1.15, label: 'Çok Büyük' }
      ], state.ui.scale || 1, (v) => { state.ui.scale = v; })),
      makeRow('Buton Boyutu', null, makeSeg([
        { v: 'compact', label: 'Küçük' },
        { v: 'normal', label: 'Normal' },
        { v: 'large', label: 'Büyük' }
      ], state.ui.tileSize || 'normal', (v) => { state.ui.tileSize = v; })),
      makeRow('Menü Görünümü', null, makeSeg([
        { v: false, label: 'Simge' },
        { v: true, label: 'Simge + İsim' }
      ], Boolean(state.ui.railLabels), (v) => { state.ui.railLabels = v; })),
      makeRow('Menüyü Göster', 'Sabit menülü arayüz profillerinde geçerlidir', makeSwitch(state.ui.railOpen !== false, (v) => { state.ui.railOpen = v; setDirty(true); })),
      makeRow('Menü ve Tuş Düzenleri', 'Özel sıralama ve sayfa tuş düzenlerini sıfırlar', el('button', {
        type: 'button',
        className: 'btn',
        textContent: 'Menü ve Tuş Düzenlerini Sıfırla',
        onClick: () => {
          state.railOrder = [];
          state.pageItems = {};
          setDirty(true);
          render();
          showToast('Menü ve tuş düzenleri sıfırlandı');
        }
      }))
    ]);

    root.appendChild(railCard);
    root.appendChild(uiCard);
  }

  function renderSystemTab(root) {
    const sysCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-title', textContent: 'Sistem' }),
      makeRow('Üstte CPU / RAM Bilgisi', null, makeSwitch(state.ui.headerStats !== false, (v) => { state.ui.headerStats = v; setDirty(true); })),
      makeRow('Tuş Sesi', 'Buton basış sesleri', makeSwitch(state.ui.sounds !== false, (v) => { state.ui.sounds = v; setDirty(true); })),
      makeRow('Titreşim', 'Buton ve sürükleme geri bildirimi', makeSwitch(state.ui.haptics !== false, (v) => { state.ui.haptics = v; setDirty(true); })),
      makeRow('Sistem Verisi Yenileme', null, makeSeg([
        { v: 2000, label: '2 sn' },
        { v: 3000, label: '3 sn' },
        { v: 5000, label: '5 sn' },
        { v: 10000, label: '10 sn' }
      ], state.statsMs || 3000, (v) => { state.statsMs = v; })),
      makeRow('Fabrika Ayarları', 'Tema, widget düzeni ve tercihler sıfırlanır. Makrolar ve özel sekmeler korunur.', el('button', {
        type: 'button',
        className: 'btn btn-danger',
        textContent: 'Tüm Ayarları Varsayılana Döndür',
        onClick: () => {
          state = cloneSettings(DEFAULT_SETTINGS);
          setDirty(true);
          render();
          showToast('Varsayılan ayarlar yüklendi (Kaydet\'e basın)');
        }
      }))
    ]);

    root.appendChild(sysCard);
  }

  function render() {
    updateHeader();
    renderTabs();
    const content = $('content');
    content.innerHTML = '';
    if (activeTab === 'layout') renderLayoutTab(content);
    else if (activeTab === 'theme') renderThemeTab(content);
    else if (activeTab === 'home') renderHomeTab(content);
    else if (activeTab === 'menu') renderMenuTab(content);
    else renderSystemTab(content);
  }

  $('btnReload').addEventListener('click', () => postBridge({ type: 'reloadProfile' }));
  $('btnOverlayReload').addEventListener('click', () => postBridge({ type: 'reloadProfile' }));
  $('btnSave').addEventListener('click', saveNow);

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveNow();
    }
  });

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener('message', (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'context') {
        deviceInfo = msg.device || null;
        lastError = msg.error || '';
        if (isDeviceOnline() && msg.profile && !lastError) {
          hasProfile = true;
          hydrateFromProfile(msg.profile, msg.updatedAt);
        } else {
          hasProfile = false;
          setDirty(false);
        }
        render();
        if (lastError) showToast(lastError);
      } else if (msg.type === 'saveResult') {
        if (msg.ok) {
          const nextUpdatedAt = Number(msg.updatedAt) || Number(msg.profile && msg.profile.updatedAt) || baseUpdatedAt;
          baseUpdatedAt = nextUpdatedAt;
          if (msg.profile && typeof msg.profile === 'object') {
            rawProfile = JSON.parse(JSON.stringify(msg.profile));
          } else {
            const sent = buildProfilePayload();
            const prevObj = rawProfile && typeof rawProfile === 'object' ? rawProfile : {};
            const prevLayout = prevObj.layout && typeof prevObj.layout === 'object' ? prevObj.layout : {};
            const prevTheme = prevObj.theme && typeof prevObj.theme === 'object' ? prevObj.theme : {};
            rawProfile = {
              ...prevObj,
              layout: { ...prevLayout, ...sent.layout },
              theme: { ...prevTheme, ...sent.theme },
              updatedAt: nextUpdatedAt
            };
          }
          setDirty(false);
          showToast('Ayarlar telefona kaydedildi');
        } else {
          const isConflict =
            msg.statusCode === 409 ||
            msg.status === 409 ||
            msg.conflict === true ||
            msg.error === 'conflict' ||
            (typeof msg.error === 'string' && /\b409\b|conflict|çakışma/i.test(msg.error));
          if (isConflict) {
            showToast('Profil cihazda güncellendi, güncel sürüm yükleniyor');
            if (msg.profile && typeof msg.profile === 'object') {
              hydrateFromProfile(msg.profile, msg.updatedAt);
              render();
            } else {
              postBridge({ type: 'reloadProfile' });
            }
          } else {
            $('btnSave').disabled = !isDeviceConnected() || !dirty;
            showToast(msg.error || 'Kaydetme hatası');
          }
        }
      } else if (msg.type === 'bridgeError') {
        showToast(msg.message || 'Köprü hatası');
      }
    });
  }

  render();
  postBridge({ type: 'ready' });
})();
