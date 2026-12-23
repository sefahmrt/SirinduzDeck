import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL || 'http://172.20.10.3:3000';
const STORAGE_KEY = 'sirinduzdeck:server_url_v1';

let currentServer = DEFAULT_SERVER;
let changedByUser = false;
const listeners = new Set();

const notify = () => {
  listeners.forEach((fn) => fn(currentServer));
};

export function getServerUrl() {
  return currentServer;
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
