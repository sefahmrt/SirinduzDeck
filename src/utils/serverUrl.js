import { File, Paths } from 'expo-file-system';

export const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL || 'http://172.20.10.3:3000';

let currentServer = DEFAULT_SERVER;
let changedByUser = false;
const listeners = new Set();

const savedFile = () => new File(Paths.document, 'server-url.txt');
const notify = () => listeners.forEach((fn) => fn(currentServer));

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

export async function loadSavedServerUrl() {
  try {
    const file = savedFile();
    if (file.exists) {
      const saved = (await file.text()).trim();
      // Okuma sürerken kullanıcı yeni adres girdiyse onu ezme
      if (saved && !changedByUser) {
        currentServer = normalizeServerUrl(saved);
        notify();
      }
    }
  } catch (e) {
    console.warn('Kayıtlı sunucu adresi okunamadı:', e?.message);
  }
  return currentServer;
}

export async function setServerUrl(input) {
  const next = normalizeServerUrl(input);
  changedByUser = true;
  currentServer = next;
  notify();
  try {
    const file = savedFile();
    if (!file.exists) file.create();
    await file.write(next);
  } catch (e) {
    console.warn('Sunucu adresi kaydedilemedi:', e?.message);
  }
  return next;
}

export function subscribeServerUrl(fn) {
  listeners.add(fn);
  fn(currentServer); // abone olmadan önce yüklenen adresi de ilet
  return () => listeners.delete(fn);
}

// Uygulama açılırken kayıtlı adresi yükle
loadSavedServerUrl();