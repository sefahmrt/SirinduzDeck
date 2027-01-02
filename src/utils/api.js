import AsyncStorage from '@react-native-async-storage/async-storage';
import { getServerUrl, getServerToken, setServerToken, withTokenQuery } from './serverUrl';

export { getServerToken, setServerToken, withTokenQuery };
export const TOKEN_ERROR_MESSAGE = 'Sunucu tokenı geçersiz veya eksik.';
export const DEVICE_ID_STORAGE_KEY = 'sirinduz_device_id';

let cachedDeviceId = '';
let deviceIdLoadPromise = null;
const remoteProfileVersionListeners = new Set();

function generateDeviceId() {
  const ts = Date.now().toString(36);
  const r1 = Math.random().toString(36).slice(2, 10);
  const r2 = Math.random().toString(36).slice(2, 8);
  return `dev_${ts}_${r1}${r2}`;
}

export function getCachedDeviceId() {
  return cachedDeviceId;
}

export async function ensureDeviceId() {
  if (cachedDeviceId) return cachedDeviceId;
  if (deviceIdLoadPromise) return deviceIdLoadPromise;
  deviceIdLoadPromise = (async () => {
    try {
      const saved = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (typeof saved === 'string' && saved.trim()) {
        cachedDeviceId = saved.trim();
        return cachedDeviceId;
      }
    } catch (_e) {}
    const nextId = generateDeviceId();
    cachedDeviceId = nextId;
    try {
      await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, nextId);
    } catch (_e) {}
    return cachedDeviceId;
  })().finally(() => {
    deviceIdLoadPromise = null;
  });
  return deviceIdLoadPromise;
}

export function subscribeRemoteProfileVersion(listener) {
  remoteProfileVersionListeners.add(listener);
  return () => remoteProfileVersionListeners.delete(listener);
}

function emitRemoteProfileVersion(version) {
  if (!Number.isFinite(version) || version <= 0) return;
  remoteProfileVersionListeners.forEach((fn) => {
    try {
      fn(version);
    } catch (_e) {}
  });
}

ensureDeviceId();

export function buildApiUrl(path) {
  return `${getServerUrl()}${path}`;
}

export async function fetchJson(path, options = {}) {
  const { timeout = 3000, method = 'GET', body, signal } = options;
  const ctrl = new AbortController();
  let timedOut = false;

  const onParentAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) {
      const err = new Error('İstek iptal edildi');
      err.name = 'AbortError';
      throw err;
    }
    signal.addEventListener('abort', onParentAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeout);

  try {
    const deviceId = cachedDeviceId || (await ensureDeviceId());
    const headers = { ...(options.headers || {}) };
    if (deviceId) {
      headers['x-device-id'] = deviceId;
    }
    const serverToken = getServerToken();
    if (serverToken) {
      headers['X-Sirinduz-Token'] = serverToken;
    }
    const fetchOpts = { method, signal: ctrl.signal };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    if (Object.keys(headers).length > 0) {
      fetchOpts.headers = headers;
    }
    const reqStart = Date.now();
    const res = await fetch(buildApiUrl(path), fetchOpts);
    const verHeader = res.headers && typeof res.headers.get === 'function' ? res.headers.get('x-profile-updated-at') : null;
    if (verHeader) {
      const verNum = Number(verHeader);
      if (Number.isFinite(verNum) && verNum > 0) {
        emitRemoteProfileVersion(verNum);
      }
    }
    const data = await res.json().catch(() => null);
    const reqEnd = Date.now();
    const rttMs = Math.max(0, reqEnd - reqStart);
    const midpointAt = Math.round((reqStart + reqEnd) / 2);
    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        data: {
          ...(data && typeof data === 'object' ? data : {}),
          ok: false,
          status: 'error',
          message: TOKEN_ERROR_MESSAGE,
          error: TOKEN_ERROR_MESSAGE,
        },
        rttMs,
        midpointAt,
      };
    }
    return { ok: res.ok, status: res.status, data, rttMs, midpointAt };
  } catch (e) {
    if (timedOut) {
      const err = new Error('Bağlantı zaman aşımına uğradı');
      err.name = 'TimeoutError';
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onParentAbort);
  }
}

export async function openTarget(target, timeout = 5000) {
  try {
    const { data } = await fetchJson('/open-target', {
      method: 'POST',
      body: { target },
      timeout,
    });
    return data || { ok: false, status: 'error', message: 'Sunucu yanıtı geçersiz' };
  } catch (e) {
    return { ok: false, status: 'error', message: 'Bağlantı yok' };
  }
}

let cachedMacros = [];
const macroListeners = new Set();

export function getCachedMacros() {
  return cachedMacros;
}

export function setCachedMacros(next) {
  cachedMacros = Array.isArray(next) ? next : [];
  macroListeners.forEach((fn) => {
    try {
      fn(cachedMacros);
    } catch (e) {}
  });
}

export function subscribeMacros(listener) {
  macroListeners.add(listener);
  return () => macroListeners.delete(listener);
}

export async function getMacros(timeout = 4000) {
  try {
    const { ok, data } = await fetchJson('/macros', { timeout });
    if (ok && data && data.ok && Array.isArray(data.macros)) {
      setCachedMacros(data.macros);
      return { ok: true, macros: data.macros };
    }
    return { ok: false, macros: cachedMacros, message: (data && data.message) || 'Makrolar alınamadı' };
  } catch (e) {
    return { ok: false, macros: cachedMacros, message: 'Bağlantı yok' };
  }
}

export async function saveMacros(macros, timeout = 5000) {
  const cleanList = Array.isArray(macros) ? macros : [];
  setCachedMacros(cleanList);
  try {
    const { ok, data } = await fetchJson('/macros', {
      method: 'POST',
      body: { macros: cleanList },
      timeout,
    });
    if (ok && data && data.ok) {
      if (Array.isArray(data.macros)) setCachedMacros(data.macros);
      return { ok: true, macros: Array.isArray(data.macros) ? data.macros : cleanList };
    }
    return { ok: false, message: (data && data.message) || 'Makrolar kaydedilemedi' };
  } catch (e) {
    return { ok: false, message: 'Bağlantı yok' };
  }
}

let cachedMacroStatus = { ok: true, running: false, activeMacroId: null, currentNodeId: null };
const macroStatusListeners = new Set();
let macroStatusTimer = null;

function stopMacroStatusPolling() {
  if (macroStatusTimer) {
    clearInterval(macroStatusTimer);
    macroStatusTimer = null;
  }
}

function updateCachedMacroStatus(next) {
  const running = Boolean(next && next.running);
  cachedMacroStatus = {
    ok: next && typeof next.ok === 'boolean' ? next.ok : true,
    running,
    activeMacroId: running && next && next.activeMacroId ? next.activeMacroId : null,
    currentNodeId: running && next && next.currentNodeId ? next.currentNodeId : null,
  };
  macroStatusListeners.forEach((fn) => {
    try {
      fn(cachedMacroStatus);
    } catch (e) {}
  });
  if (running) {
    if (!macroStatusTimer) {
      macroStatusTimer = setInterval(() => {
        getMacroStatus(2500);
      }, 1500);
    }
  } else {
    stopMacroStatusPolling();
  }
}

export function getCachedMacroStatus() {
  return cachedMacroStatus;
}

export function subscribeMacroStatus(listener) {
  macroStatusListeners.add(listener);
  return () => {
    macroStatusListeners.delete(listener);
  };
}

export async function runMacro(payload, timeout = 5000) {
  try {
    const { ok, data } = await fetchJson('/macro/run', {
      method: 'POST',
      body: payload || {},
      timeout,
    });
    if (ok && data && data.ok) {
      const targetId =
        data.activeMacroId ||
        (payload && payload.macroId) ||
        (payload && payload.graph && payload.graph.id) ||
        null;
      updateCachedMacroStatus({
        ok: true,
        running: true,
        activeMacroId: targetId,
        currentNodeId: data.currentNodeId || null,
      });
      return data;
    }
    return (data && typeof data === 'object')
      ? { ok: false, status: 'error', message: data.message || 'Makro çalıştırılamadı' }
      : { ok: false, status: 'error', message: 'Makro çalıştırılamadı' };
  } catch (e) {
    return { ok: false, status: 'error', message: 'Bağlantı yok' };
  }
}

export async function toggleMacro(macroId, options = {}, timeout = 5000) {
  try {
    const { ok, data } = await fetchJson('/macro/toggle', {
      method: 'POST',
      body: {
        macroId,
        forceRepeat: Boolean(options && options.forceRepeat),
        repeatLoopContinuous: Boolean(options && options.repeatLoopContinuous),
      },
      timeout,
    });
    if (ok && data && data.ok) {
      updateCachedMacroStatus({
        ok: true,
        running: Boolean(data.running),
        activeMacroId: data.running ? (data.activeMacroId || macroId) : null,
        currentNodeId: null,
      });
      return data;
    }
    return (data && typeof data === 'object')
      ? { ok: false, status: 'error', message: data.message || 'Makro geçişi yapılamadı' }
      : { ok: false, status: 'error', message: 'Makro geçişi yapılamadı' };
  } catch (e) {
    return { ok: false, status: 'error', message: 'Bağlantı yok' };
  }
}

export async function stopMacro(timeout = 3500) {
  try {
    const { ok, data } = await fetchJson('/macro/stop', {
      method: 'POST',
      body: {},
      timeout,
    });
    if (ok && data && data.ok) {
      updateCachedMacroStatus({ ok: true, running: false, activeMacroId: null, currentNodeId: null });
      return data;
    }
    return { ok: false, status: 'error', message: (data && data.message) || 'Makro durdurulamadı' };
  } catch (e) {
    return { ok: false, status: 'error', message: 'Bağlantı yok' };
  }
}

export async function getMacroStatus(timeout = 2500) {
  try {
    const { ok, data } = await fetchJson('/macro/status', { timeout });
    if (ok && data && data.ok) {
      updateCachedMacroStatus(data);
      return data;
    }
    updateCachedMacroStatus({ ok: false, running: false, activeMacroId: null, currentNodeId: null });
    return { ok: false, running: false, activeMacroId: null, currentNodeId: null };
  } catch (e) {
    updateCachedMacroStatus({ ok: false, running: false, activeMacroId: null, currentNodeId: null });
    return { ok: false, running: false, activeMacroId: null, currentNodeId: null };
  }
}

export async function getMacroCursor(timeout = 4000) {
  try {
    const { ok, data } = await fetchJson('/macro/cursor', { timeout });
    if (ok && data && data.ok) return data;
    return { ok: false, message: (data && data.message) || 'Fare konumu alınamadı' };
  } catch (e) {
    return { ok: false, message: 'Bağlantı yok' };
  }
}

export const FALLBACK_MACRO_ACTIONS = [
  { id: 'play_pause', label: 'Oynat / Duraklat', group: 'Medya' },
  { id: 'next', label: 'Sonraki Parça', group: 'Medya' },
  { id: 'prev', label: 'Önceki Parça', group: 'Medya' },
  { id: 'media_stop', label: 'Medyayı Durdur', group: 'Medya' },
  { id: 'vol_up', label: 'Sesi Artır', group: 'Ses' },
  { id: 'vol_down', label: 'Sesi Azalt', group: 'Ses' },
  { id: 'tool_mute', label: 'Sessize Al / Aç', group: 'Ses' },
  { id: 'mic_mute', label: 'Mikrofonu Kapat / Aç', group: 'Ses' },
  { id: 'monitor_off', label: 'Ekranı Kapat', group: 'Ekran' },
  { id: 'show_desktop', label: 'Masaüstünü Göster', group: 'Pencere' },
  { id: 'alt_tab', label: 'Pencere Değiştir (Alt+Tab)', group: 'Pencere' },
  { id: 'close_window', label: 'Aktif Pencereyi Kapat', group: 'Pencere' },
  { id: 'win_down', label: 'Aktif Pencereyi Küçült', group: 'Pencere' },
  { id: 'win_up', label: 'Aktif Pencereyi Büyüt', group: 'Pencere' },
  { id: 'tool_shot', label: 'Ekran Alıntısı (Win+Shift+S)', group: 'Araçlar' },
  { id: 'shot_save', label: 'Tam Ekran Kaydet', group: 'Araçlar' },
  { id: 'copy', label: 'Kopyala (Ctrl+C)', group: 'Araçlar' },
  { id: 'paste', label: 'Yapıştır (Ctrl+V)', group: 'Araçlar' },
  { id: 'undo', label: 'Geri Al (Ctrl+Z)', group: 'Araçlar' },
  { id: 'redo', label: 'Yinele (Ctrl+Y)', group: 'Araçlar' },
  { id: 'app_taskmgr', label: 'Görev Yöneticisi', group: 'Uygulamalar' },
  { id: 'app_explorer', label: 'Dosya Gezgini', group: 'Uygulamalar' },
  { id: 'app_terminal', label: 'Terminal', group: 'Uygulamalar' },
  { id: 'win_settings', label: 'Windows Ayarları', group: 'Uygulamalar' },
  { id: 'lock', label: 'Bilgisayarı Kilitle', group: 'Güç & Sistem' },
  { id: 'sleep', label: 'Uyku Modu', group: 'Güç & Sistem' },
  { id: 'keep_awake', label: 'Uyanık Tut Aç/Kapat', group: 'Güç & Sistem' },
  { id: 'restart', label: 'Yeniden Başlat', group: 'Güç & Sistem' },
  { id: 'shutdown', label: 'Bilgisayarı Kapat', group: 'Güç & Sistem' },
];

export async function getMacroCatalog(timeout = 4000) {
  try {
    const { ok, data } = await fetchJson('/macro/catalog', { timeout });
    if (ok && data) {
      const rawList = Array.isArray(data.actions)
        ? data.actions
        : Array.isArray(data.controlActions)
          ? data.controlActions
          : Array.isArray(data.catalog && data.catalog.controlActions)
            ? data.catalog.controlActions
            : Array.isArray(data.catalog && data.catalog.actions)
              ? data.catalog.actions
              : [];
      const actions = rawList
        .map((item) => {
          if (typeof item === 'string') {
            return { id: item, label: item, group: 'Genel' };
          }
          if (item && typeof item === 'object' && item.id) {
            return {
              id: String(item.id),
              label: String(item.label || item.name || item.title || item.id),
              group: String(item.group || item.category || 'Genel'),
            };
          }
          return null;
        })
        .filter(Boolean);
      if (actions.length > 0) {
        return { ok: true, actions, fallback: false };
      }
    }
    return { ok: false, actions: FALLBACK_MACRO_ACTIONS, fallback: true };
  } catch (e) {
    return { ok: false, actions: FALLBACK_MACRO_ACTIONS, fallback: true };
  }
}

export async function sendCommand(action, timeoutOrOpts = 3500) {
  if (action === 'open_target' && timeoutOrOpts && typeof timeoutOrOpts === 'object') {
    return openTarget(timeoutOrOpts.target, timeoutOrOpts.timeout || 5000);
  }
  if (action === 'run_macro' && timeoutOrOpts && typeof timeoutOrOpts === 'object') {
    return runMacro({ macroId: timeoutOrOpts.macroId }, timeoutOrOpts.timeout || 5000);
  }
  const timeout = typeof timeoutOrOpts === 'number' ? timeoutOrOpts : (timeoutOrOpts && timeoutOrOpts.timeout) || 3500;
  try {
    const { data } = await fetchJson(`/control?action=${encodeURIComponent(action)}`, { timeout });
    return data || { status: 'error', message: 'Sunucu yanıtı geçersiz' };
  } catch (e) {
    return { status: 'error', message: 'Bağlantı yok' };
  }
}

export function getClipboardFileUrl(id) {
  return withTokenQuery(buildApiUrl(`/clipboard/file/${encodeURIComponent(String(id || ''))}`));
}

export async function getClipboard(timeout = 12000) {
  try {
    const { ok, data } = await fetchJson('/clipboard', { timeout });
    if (ok && data && data.ok) {
      if (data.type === 'files') {
        return {
          ok: true,
          type: 'files',
          files: Array.isArray(data.files) ? data.files : [],
          skippedFolders: Number(data.skippedFolders) || 0,
          text: '',
          imageBase64: null,
          mime: null,
        };
      }
      return {
        ok: true,
        type: data.type === 'image' && data.imageBase64 ? 'image' : 'text',
        text: typeof data.text === 'string' ? data.text : '',
        imageBase64: data.imageBase64 || null,
        mime: data.mime || null,
        files: [],
        skippedFolders: 0,
      };
    }
    return { ok: false, error: (data && data.error) || 'PC panosu okunamadı' };
  } catch (e) {
    return { ok: false, error: 'Bağlantı yok' };
  }
}

export async function setClipboard(payload, timeout = 15000) {
  try {
    const body =
      payload && typeof payload === 'object' && typeof payload.imageBase64 === 'string'
        ? { imageBase64: payload.imageBase64 }
        : { text: String(typeof payload === 'object' && payload !== null ? (payload.text ?? '') : (payload ?? '')) };
    const { ok, data } = await fetchJson('/clipboard', {
      method: 'POST',
      body,
      timeout,
    });
    if (ok && data && data.ok) {
      return { ok: true };
    }
    return { ok: false, error: (data && data.error) || 'PC panosuna yazılamadı' };
  } catch (e) {
    return { ok: false, error: 'Bağlantı yok' };
  }
}

const _coalesce = {};

function _coalescedPost(channel, path, body, timeout) {
  if (!_coalesce[channel]) {
    _coalesce[channel] = { pending: null, inflight: false };
  }
  const slot = _coalesce[channel];
  slot.pending = { ...slot.pending, ...body };
  if (slot.inflight) return Promise.resolve({ ok: true, coalesced: true });

  slot.inflight = true;
  const flush = () => {
    const payload = slot.pending;
    slot.pending = null;
    if (!payload) {
      slot.inflight = false;
      return Promise.resolve({ ok: true });
    }
    return fetchJson(path, { method: 'POST', body: payload, timeout })
      .then(({ ok, data }) => {
        slot.inflight = false;
        if (slot.pending) return flush();
        return ok && data && data.ok ? data : { ok: false, message: (data && data.message) || 'Ses ayarı güncellenemedi' };
      })
      .catch(() => {
        slot.inflight = false;
        if (slot.pending) return flush();
        return { ok: false, message: 'Bağlantı yok' };
      });
  };
  return flush();
}

export async function getAudioMixer(timeout = 4000) {
  try {
    const { ok, data } = await fetchJson('/audio/mixer', { timeout });
    if (ok && data && data.ok) {
      return {
        ok: true,
        master: {
          volume: Number(data.master && data.master.volume) || 0,
          muted: Boolean(data.master && data.master.muted),
        },
        apps: Array.isArray(data.apps)
          ? data.apps.map((a) => ({
              id: String(a.id || ''),
              name: String(a.name || a.processName || ''),
              processName: String(a.processName || a.id || ''),
              volume: Number(a.volume) || 0,
              muted: Boolean(a.muted),
              active: Boolean(a.active),
              icon: typeof a.icon === 'string' && a.icon ? a.icon : null,
            }))
          : [],
      };
    }
    return { ok: false, message: (data && data.message) || 'Ses mikseri verileri alınamadı' };
  } catch (e) {
    return { ok: false, message: 'Bağlantı yok' };
  }
}

export function setMasterAudio(options = {}) {
  const body = {};
  if (options.volume !== undefined && options.volume !== null) body.volume = Math.max(0, Math.min(100, Math.round(options.volume)));
  if (typeof options.muted === 'boolean') body.muted = options.muted;
  if (body.volume === undefined && body.muted === undefined) return Promise.resolve({ ok: false, message: 'Geçersiz parametre' });
  return _coalescedPost('master', '/audio/mixer/master', body, 3000);
}

export function setAppAudio(options = {}) {
  const body = {};
  if (options.id) body.id = String(options.id);
  if (options.processName) body.processName = String(options.processName);
  if (options.volume !== undefined && options.volume !== null) body.volume = Math.max(0, Math.min(100, Math.round(options.volume)));
  if (typeof options.muted === 'boolean') body.muted = options.muted;
  if (body.volume === undefined && body.muted === undefined) return Promise.resolve({ ok: false, message: 'Geçersiz parametre' });
  const channel = options.id || options.processName || 'app';
  return _coalescedPost(channel, '/audio/mixer/app', body, 3000);
}

export async function getSpotifyVolume(timeout = 3000) {
  try {
    const { ok, data } = await fetchJson('/spotify/volume', { timeout });
    if (ok && data && data.ok && typeof data.volume === 'number' && Number.isFinite(data.volume)) {
      return {
        ok: true,
        volume: Math.max(0, Math.min(100, Math.round(data.volume))),
        source: data.source || 'spotify',
      };
    }
    return { ok: false, volume: null, source: null };
  } catch (_e) {
    return { ok: false, volume: null, source: null };
  }
}

export function setSpotifyVolume(volume, timeout = 3000) {
  const num = Number(volume);
  if (!Number.isFinite(num)) return Promise.resolve({ ok: false, message: 'Geçersiz ses değeri' });
  const clamped = Math.max(0, Math.min(100, Math.round(num)));
  return _coalescedPost('spotify_volume', '/spotify/volume', { volume: clamped }, timeout);
}

export async function registerDevice(info = {}, timeout = 4000) {
  const deviceId = info.deviceId || cachedDeviceId || (await ensureDeviceId());
  try {
    const { ok, data } = await fetchJson('/api/devices/register', {
      method: 'POST',
      body: {
        deviceId,
        name: info.name,
        platform: info.platform,
        screen: info.screen,
      },
      timeout,
    });
    if (ok && data && data.ok && data.device) {
      return { ok: true, device: data.device };
    }
    return { ok: false, message: (data && data.message) || 'Cihaz kaydedilemedi' };
  } catch (_e) {
    return { ok: false, message: 'Bağlantı yok' };
  }
}

export async function getDevices(timeout = 3500) {
  try {
    const { ok, data } = await fetchJson('/api/devices', { timeout });
    if (ok && data && Array.isArray(data.devices)) {
      return { ok: true, devices: data.devices };
    }
    return { ok: false, devices: [] };
  } catch (_e) {
    return { ok: false, devices: [] };
  }
}

export async function getDeviceProfile(deviceIdArg, timeout = 4500) {
  const deviceId = deviceIdArg || cachedDeviceId || (await ensureDeviceId());
  try {
    const { ok, data } = await fetchJson(`/api/devices/${encodeURIComponent(deviceId)}/profile`, { timeout });
    if (ok && data && typeof data === 'object') {
      return {
        ok: true,
        deviceId: data.deviceId || deviceId,
        updatedAt: Number(data.updatedAt) || 0,
        profile: data.profile || null,
      };
    }
    return { ok: false, deviceId, updatedAt: 0, profile: null };
  } catch (_e) {
    return { ok: false, deviceId, updatedAt: 0, profile: null };
  }
}

export async function saveDeviceProfile(profile, source = 'mobile', deviceIdArg, optionsOrTimeout = 6000) {
  const deviceId = deviceIdArg || cachedDeviceId || (await ensureDeviceId());
  const opts =
    optionsOrTimeout && typeof optionsOrTimeout === 'object'
      ? optionsOrTimeout
      : { timeout: typeof optionsOrTimeout === 'number' ? optionsOrTimeout : 6000 };
  const timeout = typeof opts.timeout === 'number' ? opts.timeout : 6000;
  const body = { profile, source };
  if (opts.baseUpdatedAt !== undefined && opts.baseUpdatedAt !== null) {
    body.baseUpdatedAt = opts.baseUpdatedAt;
  }
  try {
    const { ok, status, data } = await fetchJson(`/api/devices/${encodeURIComponent(deviceId)}/profile`, {
      method: 'PUT',
      body,
      timeout,
    });
    if (ok && data && (data.ok || data.profile)) {
      return {
        ok: true,
        status,
        deviceId: data.deviceId || deviceId,
        updatedAt: Number(data.updatedAt) || 0,
        profile: data.profile || profile,
      };
    }
    if (status === 409) {
      return {
        ok: false,
        status: 409,
        conflict: true,
        error: (data && data.error) || 'conflict',
        updatedAt: Number(data && data.updatedAt) || 0,
        profile: (data && data.profile) || null,
        message: (data && data.message) || 'Profil çakışması',
      };
    }
    return {
      ok: false,
      status,
      message: (data && (data.message || data.error)) || 'Profil kaydedilemedi',
    };
  } catch (_e) {
    return { ok: false, status: 0, message: 'Bağlantı yok' };
  }
}
