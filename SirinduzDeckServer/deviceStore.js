const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'devices.json');
const ONLINE_WINDOW_MS = 15000;
const FLUSH_DELAY_MS = 4000;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function sanitizeDeviceId(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[^\w.:@-]/g, '_').slice(0, 120);
}

function sanitizeScreen(raw, fallback) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback || null;
  const width = Number(raw.width);
  const height = Number(raw.height);
  const scale = Number(raw.scale);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return fallback || null;
  }
  const out = {
    width: Math.round(width),
    height: Math.round(height),
  };
  if (Number.isFinite(scale) && scale > 0) {
    out.scale = Math.round(scale * 1000) / 1000;
  }
  return out;
}

function sanitizeTheme(raw, fallback) {
  if (raw === null) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim().slice(0, 60);
    return trimmed || fallback || null;
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  return fallback !== undefined ? fallback : null;
}

function createEmptyProfile() {
  return {
    layout: null,
    macros: [],
    theme: null,
    updatedAt: 0,
  };
}

function createDeviceStore(options = {}) {
  const sanitizeMacro = typeof options.sanitizeMacroGraph === 'function' ? options.sanitizeMacroGraph : (x) => x;
  let devicesById = {};
  const sessionLastSeenById = new Map();
  let flushTimer = null;
  let dirtyLastSeen = false;

  ensureDataDir();

  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      const rawMap =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? parsed.devices && typeof parsed.devices === 'object' && !Array.isArray(parsed.devices)
            ? parsed.devices
            : parsed
          : {};
      Object.entries(rawMap).forEach(([key, val]) => {
        if (!val || typeof val !== 'object' || Array.isArray(val)) return;
        const id = sanitizeDeviceId(val.deviceId || key);
        if (!id) return;
        let cleanProfile = null;
        if (val.profile && typeof val.profile === 'object' && !Array.isArray(val.profile)) {
          const pUpdatedAt = Number(val.profile.updatedAt) || 0;
          const pMacros = Array.isArray(val.profile.macros)
            ? val.profile.macros.slice(0, 120).map((m) => sanitizeMacro(m)).filter(Boolean)
            : [];
          cleanProfile = {
            layout:
              val.profile.layout && typeof val.profile.layout === 'object' && !Array.isArray(val.profile.layout)
                ? val.profile.layout
                : null,
            macros: pMacros,
            theme: sanitizeTheme(val.profile.theme, null),
            updatedAt: pUpdatedAt,
          };
        }
        devicesById[id] = {
          deviceId: id,
          name: typeof val.name === 'string' && val.name.trim() ? val.name.trim().slice(0, 80) : 'Mobil Cihaz',
          platform: typeof val.platform === 'string' && val.platform.trim() ? val.platform.trim().slice(0, 40) : 'unknown',
          screen: sanitizeScreen(val.screen, null),
          createdAt: Number(val.createdAt) || 0,
          lastSeen: Number(val.lastSeen) || 0,
          profileSource: typeof val.profileSource === 'string' ? val.profileSource.slice(0, 40) : '',
          profile: cleanProfile,
        };
      });
    }
  } catch (e) {
    devicesById = {};
  }

  function writeStoreSync() {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    dirtyLastSeen = false;
    ensureDataDir();
    const payload = JSON.stringify({ devices: devicesById }, null, 2);
    const tmpFile = DATA_FILE + '.tmp';
    try {
      fs.writeFileSync(tmpFile, payload, 'utf8');
      fs.renameSync(tmpFile, DATA_FILE);
    } catch (e) {
      try {
        fs.writeFileSync(DATA_FILE, payload, 'utf8');
      } catch (err) {}
    }
  }

  function scheduleFlush() {
    dirtyLastSeen = true;
    if (!fs.existsSync(DATA_FILE)) {
      writeStoreSync();
      return;
    }
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      if (dirtyLastSeen) {
        writeStoreSync();
      }
    }, FLUSH_DELAY_MS);
    if (flushTimer && typeof flushTimer.unref === 'function') {
      flushTimer.unref();
    }
  }

  function formatDeviceSummary(entry, now) {
    const lastSeen = Number(entry.lastSeen) || 0;
    const sessionSeen = sessionLastSeenById.get(entry.deviceId) || 0;
    const profileUpdatedAt = entry.profile && Number(entry.profile.updatedAt) ? Number(entry.profile.updatedAt) : 0;
    const age = now - sessionSeen;
    return {
      deviceId: entry.deviceId,
      name: entry.name || 'Mobil Cihaz',
      platform: entry.platform || 'unknown',
      screen: entry.screen || null,
      createdAt: Number(entry.createdAt) || 0,
      lastSeen,
      updatedAt: profileUpdatedAt,
      online: Boolean(sessionSeen > 0 && age >= 0 && age <= ONLINE_WINDOW_MS),
    };
  }

  function touchDevice(rawDeviceId) {
    const id = sanitizeDeviceId(rawDeviceId);
    if (!id) return null;
    const now = Date.now();
    sessionLastSeenById.set(id, now);
    let entry = devicesById[id];
    if (!entry) {
      entry = {
        deviceId: id,
        name: 'Mobil Cihaz',
        platform: 'unknown',
        screen: null,
        createdAt: now,
        lastSeen: now,
        profileSource: '',
        profile: null,
      };
      devicesById[id] = entry;
    } else {
      entry.lastSeen = now;
    }
    scheduleFlush();
    return {
      deviceId: id,
      lastSeen: now,
      profileUpdatedAt: (entry.profile && Number(entry.profile.updatedAt)) || 0,
    };
  }

  function registerDevice(payload = {}) {
    const id = sanitizeDeviceId(payload.deviceId);
    if (!id) return null;
    const now = Date.now();
    sessionLastSeenById.set(id, now);
    const prev = devicesById[id] || null;
    const cleanName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim().slice(0, 80)
        : (prev && prev.name) || 'Mobil Cihaz';
    const cleanPlatform =
      typeof payload.platform === 'string' && payload.platform.trim()
        ? payload.platform.trim().slice(0, 40)
        : (prev && prev.platform) || 'unknown';
    const cleanScreen = sanitizeScreen(payload.screen, prev ? prev.screen : null);
    const entry = {
      deviceId: id,
      name: cleanName,
      platform: cleanPlatform,
      screen: cleanScreen,
      createdAt: (prev && prev.createdAt) || now,
      lastSeen: now,
      profileSource: (prev && prev.profileSource) || '',
      profile: prev && prev.profile ? prev.profile : null,
    };
    devicesById[id] = entry;
    writeStoreSync();
    return formatDeviceSummary(entry, now);
  }

  function listDevices() {
    const now = Date.now();
    return Object.values(devicesById)
      .sort((a, b) => {
        const sa = sessionLastSeenById.get(a.deviceId) || 0;
        const sb = sessionLastSeenById.get(b.deviceId) || 0;
        if (sb !== sa) return sb - sa;
        return (Number(b.lastSeen) || 0) - (Number(a.lastSeen) || 0);
      })
      .map((entry) => formatDeviceSummary(entry, now));
  }

  function getProfile(rawDeviceId) {
    const id = sanitizeDeviceId(rawDeviceId);
    if (!id) {
      return {
        deviceId: '',
        updatedAt: 0,
        profile: createEmptyProfile(),
      };
    }
    const entry = devicesById[id];
    if (!entry || !entry.profile || !(Number(entry.profile.updatedAt) > 0)) {
      return {
        deviceId: id,
        updatedAt: 0,
        profile: createEmptyProfile(),
      };
    }
    const updatedAt = Number(entry.profile.updatedAt) || 0;
    return {
      deviceId: id,
      updatedAt,
      profile: {
        layout: entry.profile.layout ?? null,
        macros: Array.isArray(entry.profile.macros) ? entry.profile.macros : [],
        theme: entry.profile.theme ?? null,
        updatedAt,
      },
    };
  }

  function saveProfile(rawDeviceId, payload = {}) {
    const id = sanitizeDeviceId(rawDeviceId);
    if (!id) return null;
    const now = Date.now();
    let entry = devicesById[id];
    if (!entry) {
      entry = {
        deviceId: id,
        name: 'Mobil Cihaz',
        platform: 'unknown',
        screen: null,
        createdAt: now,
        lastSeen: 0,
        profileSource: '',
        profile: null,
      };
      devicesById[id] = entry;
    }
    const prevProfile = entry.profile && typeof entry.profile === 'object' ? entry.profile : null;
    const incoming =
      payload && payload.profile && typeof payload.profile === 'object' && !Array.isArray(payload.profile)
        ? payload.profile
        : payload && typeof payload === 'object' && !Array.isArray(payload)
          ? payload
          : {};

    const nextLayout =
      incoming.layout !== undefined
        ? incoming.layout && typeof incoming.layout === 'object' && !Array.isArray(incoming.layout)
          ? incoming.layout
          : null
        : prevProfile
          ? prevProfile.layout
          : null;

    const nextMacros =
      incoming.macros !== undefined
        ? Array.isArray(incoming.macros)
          ? incoming.macros.slice(0, 120).map((m) => sanitizeMacro(m)).filter(Boolean)
          : []
        : prevProfile && Array.isArray(prevProfile.macros)
          ? prevProfile.macros
          : [];

    const nextTheme =
      incoming.theme !== undefined
        ? sanitizeTheme(incoming.theme, null)
        : prevProfile
          ? prevProfile.theme
          : null;

    const cleanSource =
      typeof payload.source === 'string' && payload.source.trim()
        ? payload.source.trim().slice(0, 40)
        : 'unknown';

    const savedProfile = {
      layout: nextLayout,
      macros: nextMacros,
      theme: nextTheme,
      updatedAt: now,
    };

    entry.profile = savedProfile;
    entry.profileSource = cleanSource;
    writeStoreSync();

    return {
      ok: true,
      deviceId: id,
      updatedAt: now,
      source: cleanSource,
      profile: savedProfile,
    };
  }

  function findMacro(rawDeviceId, macroId) {
    if (!macroId) return null;
    const id = sanitizeDeviceId(rawDeviceId);
    if (id && devicesById[id] && devicesById[id].profile && Array.isArray(devicesById[id].profile.macros)) {
      const hit = devicesById[id].profile.macros.find((m) => m && m.id === macroId);
      if (hit) return hit;
    }
    const entries = Object.values(devicesById);
    for (let i = 0; i < entries.length; i++) {
      const list = entries[i].profile && entries[i].profile.macros;
      if (Array.isArray(list)) {
        const hit = list.find((m) => m && m.id === macroId);
        if (hit) return hit;
      }
    }
    return null;
  }

  function getAllMacros() {
    const map = new Map();
    Object.values(devicesById).forEach((entry) => {
      const list = entry.profile && entry.profile.macros;
      if (Array.isArray(list)) {
        list.forEach((m) => {
          if (m && m.id && !map.has(m.id)) map.set(m.id, m);
        });
      }
    });
    return Array.from(map.values());
  }

  function flushSync() {
    if (dirtyLastSeen) {
      writeStoreSync();
    }
  }

  return {
    touchDevice,
    registerDevice,
    listDevices,
    getProfile,
    saveProfile,
    findMacro,
    getAllMacros,
    flushSync,
  };
}

module.exports = { createDeviceStore };
