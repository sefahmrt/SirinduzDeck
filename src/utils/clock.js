import { useEffect, useState } from 'react';

const channels = {
  fast: { listeners: new Set(), timer: null, interval: 250 },
  second: { listeners: new Set(), timer: null, interval: 1000 },
  minute: { listeners: new Set(), timer: null, interval: 60000 },
};

function emit(channel) {
  const now = Date.now();
  channel.listeners.forEach((fn) => fn(now));
}

function scheduleMinute(channel) {
  clearTimeout(channel.timer);
  if (channel.listeners.size === 0) {
    channel.timer = null;
    return;
  }
  const delay = Math.max(250, 60000 - (Date.now() % 60000) + 30);
  channel.timer = setTimeout(() => {
    emit(channel);
    scheduleMinute(channel);
  }, delay);
}

function startChannel(mode) {
  const ch = channels[mode];
  if (!ch || ch.timer) return;
  if (mode === 'minute') {
    scheduleMinute(ch);
    return;
  }
  ch.timer = setInterval(() => emit(ch), ch.interval);
}

function stopChannel(mode) {
  const ch = channels[mode];
  if (!ch || !ch.timer) return;
  if (mode === 'minute') clearTimeout(ch.timer);
  else clearInterval(ch.timer);
  ch.timer = null;
}

export function subscribeClock(mode, listener) {
  const ch = channels[mode] || channels.second;
  ch.listeners.add(listener);
  if (ch.listeners.size === 1) startChannel(mode in channels ? mode : 'second');
  return () => {
    ch.listeners.delete(listener);
    if (ch.listeners.size === 0) stopChannel(mode in channels ? mode : 'second');
  };
}

export function useClock(mode = 'minute', active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    return subscribeClock(mode, setNow);
  }, [mode, active]);
  return now;
}
