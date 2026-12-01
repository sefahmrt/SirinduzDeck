export const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL || 'http://172.20.10.3:3000';

let currentServer = DEFAULT_SERVER;
const listeners = new Set();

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
  return currentServer;
}

export async function setServerUrl(input) {
  const next = normalizeServerUrl(input);
  currentServer = next;
  listeners.forEach((fn) => fn(next));
  return next;
}

export function subscribeServerUrl(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}