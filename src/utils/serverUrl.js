import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL || 'http://172.20.10.3:3000';
const STORAGE_KEY = 'sirinduzdeck:server_url_v1';
const TOKEN_STORAGE_KEY = 'sirinduzdeck:server_token_v1';
const ENV_TOKEN = String(process.env.EXPO_PUBLIC_SERVER_TOKEN || '').trim();

let currentToken = ENV_TOKEN;
let tokenChangedByUser = false;
const tokenListeners = new Set();

let currentServer = DEFAULT_SERVER;
let changedByUser = false;
const listeners = new Set();

const notify = () => {
  listeners.forEach((fn) => fn(currentServer));
};

export function getServerUrl() {
  return currentServer;
}

export function getServerToken() {
  return currentToken;
}

export function withTokenQuery(url) {
  const raw = String(url || '');
  if (!raw || !currentToken) return raw;
  const hashIdx = raw.indexOf('#');
  const head = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
  const tail = hashIdx >= 0 ? raw.slice(hashIdx) : '';
  const cleaned = head.replace(/([?&])(token|t)=[^&]*&?/g, '$1').replace(/[?&]$/, '');
  return `${cleaned}${cleaned.includes('?') ? '&' : '?'}token=${encodeURIComponent(currentToken)}${tail}`;
}

export async function loadSavedServerToken() {
  try {
    const saved = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    if (saved && !tokenChangedByUser) {
      const clean = String(saved).trim();
      if (clean && clean !== currentToken) {
        currentToken = clean;
        tokenListeners.forEach((fn) => fn(currentToken));
      }
    }
  } catch (e) {
    if (__DEV__) console.warn('Kayıtlı sunucu tokenı okunamadı:', e && e.message);
  }
  return currentToken;
}

export async function setServerToken(input) {
  const next = String(input || '').trim();
  tokenChangedByUser = true;
  const effective = next || ENV_TOKEN;
  if (effective !== currentToken) {
    currentToken = effective;
    tokenListeners.forEach((fn) => fn(currentToken));
  }
  try {
    await AsyncStorage.setItem(TOKEN_STORAGE_KEY, next);
  } catch (e) {
    if (__DEV__) console.warn('Sunucu tokenı kaydedilemedi:', e && e.message);
  }
  return next;
}

export function subscribeServerToken(fn) {
  tokenListeners.add(fn);
  fn(currentToken);
  return () => {
    tokenListeners.delete(fn);
  };
}

export function normalizeServerUrl(input) {
  let raw = String(input || '').trim();
  if (!raw) return DEFAULT_SERVER;
  if (!/^https?:\/\//i.test(raw)) raw = `http://${raw}`;
  raw = raw.replace(/\/+$/, '');
  if (!/:\d+$/.test(raw.replace(/^https?:\/\//i, ''))) raw = `${raw}:3000`;
  return raw;
}

async function readLegacyUrl() {
  try {
    const fsMod = require('expo-file-system');
    if (fsMod && fsMod.File && fsMod.Paths) {
      const file = new fsMod.File(fsMod.Paths.document, 'server-url.txt');
      if (file.exists) {
        const text = (await file.text()).trim();
        if (text) return text;
      }
    }
  } catch (e) {}
  return '';
}

export async function loadSavedServerUrl() {
  try {
    let saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (!saved) {
      const legacy = await readLegacyUrl();
      if (legacy) {
        saved = normalizeServerUrl(legacy);
        AsyncStorage.setItem(STORAGE_KEY, saved).catch(() => {});
      }
    }
    if (saved && !changedByUser) {
      const normalized = normalizeServerUrl(saved);
      if (normalized !== currentServer) {
        currentServer = normalized;
        notify();
      }
    }
  } catch (e) {
    if (__DEV__) console.warn('Kayıtlı sunucu adresi okunamadı:', e && e.message);
  }
  return currentServer;
}

export async function setServerUrl(input) {
  const next = normalizeServerUrl(input);
  changedByUser = true;
  if (next !== currentServer) {
    currentServer = next;
    notify();
  }
  try {
    await AsyncStorage.setItem(STORAGE_KEY, next);
  } catch (e) {
    if (__DEV__) console.warn('Sunucu adresi kaydedilemedi:', e && e.message);
  }
  return next;
}

export function subscribeServerUrl(fn) {
  listeners.add(fn);
  fn(currentServer);
  return () => {
    listeners.delete(fn);
  };
}

loadSavedServerUrl();
loadSavedServerToken();


function readQueryParam(query, name) {
  const parts = String(query || '').split('&');
  for (let i = 0; i < parts.length; i += 1) {
    const eq = parts[i].indexOf('=');
    const key = eq >= 0 ? parts[i].slice(0, eq) : parts[i];
    if (key === name) {
      const val = eq >= 0 ? parts[i].slice(eq + 1) : '';
      try {
        return decodeURIComponent(val.replace(/\+/g, ' '));
      } catch (e) {
        return '';
      }
    }
  }
  return '';
}

export function parseServerPairingQr(rawData) {
  const raw = String(rawData || '').trim();
  if (/^exps?:\/\//i.test(raw)) {
    return { ok: false, error: "Bu bir Expo QR kodu. Lütfen Studio'daki Sunucu QR kodunu okutun." };
  }
  const invalid = { ok: false, error: 'Geçersiz SirinduzDeck sunucu QR kodu.' };
  const match = raw.match(/^sirinduzdeck:\/\/pair\?(.*)$/i);
  if (!match) return invalid;
  const query = match[1].split('#')[0];
  const url = readQueryParam(query, 'url').trim();
  const token = readQueryParam(query, 'token').trim();
  if (!/^https?:\/\/[^\s/?#]+/i.test(url) || !token) return invalid;
  return { ok: true, url, token };
}