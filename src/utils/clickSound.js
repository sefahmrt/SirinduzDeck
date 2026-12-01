/* Tema tuş sesleri: Minecraft (shape.pixel) ve Örümcek Adam (shape.skin === 'spider').
   Diğer temalar varsayılan sesi kullanır; ayarlardan kapatılabilir. Her hata sessizce yutulur, uygulama çökmez. */
const SIZE = 4;
let audio = null;
let audioBroken = false;
const warn = (m, e) => { if (__DEV__) console.warn('[clickSound] ' + m, e && e.message ? e.message : ''); };

const SOUNDS = {
  pixel: { load: () => require('../../sounds/mc_click.mp3'), volume: 0.8 },
  spider: { load: () => require('../../sounds/spider_click.mp3'), volume: 0.8 },
  default: { load: () => require('../../sounds/default_click.mp3'), volume: 0.6 },
};
let enabled = true;
export const setSoundEnabled = (v) => { enabled = v !== false; };
const state = {}; // her ses için: { pool, idx, tokens, last, broken }

const kindOf = (shape) => (shape ? (shape.pixel ? 'pixel' : shape.skin === 'spider' ? 'spider' : 'default') : null);

function init(kind) {
  let s = state[kind];
  if (s) return s;
  s = state[kind] = { pool: null, idx: 0, tokens: [], last: 0, broken: false };
  try {
    if (!audio && !audioBroken) {
      audio = require('expo-audio');
      try {
        if (audio.setAudioModeAsync) Promise.resolve(audio.setAudioModeAsync({ playsInSilentMode: true })).catch(() => {});
      } catch (e) {}
    }
    const src = SOUNDS[kind].load();
    s.pool = Array.from({ length: SIZE }, () => {
      const p = audio.createAudioPlayer(src);
      p.volume = SOUNDS[kind].volume;
      return p;
    });
  } catch (e) {
    s.broken = true;
    s.pool = null;
    warn(kind + ' yüklenemedi (expo-audio kurulu mu? ses dosyası var mı?)', e);
  }
  return s;
}

export function playClick(shape) {
  if (!enabled) return;
  const kind = kindOf(shape);
  if (!kind) return;
  try {
    const s = init(kind);
    if (s.broken || !s.pool) return;
    const now = Date.now();
    if (now - s.last < 45) return; // aynı dokunuştan çift tetiklenmeyi engelle
    s.last = now;
    const i = s.idx;
    s.idx = (i + 1) % SIZE;
    const p = s.pool[i];
    const tk = (s.tokens[i] = (s.tokens[i] || 0) + 1);
    const go = () => {
      if (s.tokens[i] !== tk) return; // oynatıcı arada yeniden kullanıldıysa eski çağrıyı iptal et
      try { p.play(); } catch (e) { warn('çalma hatası', e); }
    };
    try { p.pause(); } catch (e) {}
    try {
      Promise.resolve(p.seekTo(0)).then(go, go);
    } catch (e) {
      go();
    }
  } catch (e) {
    warn('çalma hatası', e);
  }
}