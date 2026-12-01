/* Minecraft tuş sesi: yalnızca shape.pixel true iken çalar. Uygulama çökmez; hata nedeni geliştirme konsoluna yazılır. */
let pool = null;
let idx = 0;
let broken = false;
const SIZE = 3;
const warn = (m, e) => { if (__DEV__) console.warn('[clickSound] ' + m, e && e.message ? e.message : ''); };

function init() {
  if (pool || broken) return;
  try {
    const audio = require('expo-audio');
    const src = require('../../sounds/mc_click.mp3');
    try {
      if (audio.setAudioModeAsync) Promise.resolve(audio.setAudioModeAsync({ playsInSilentMode: true })).catch(() => {});
    } catch (e) {}
    pool = Array.from({ length: SIZE }, () => {
      const p = audio.createAudioPlayer(src);
      p.volume = 0.8;
      return p;
    });
  } catch (e) {
    broken = true;
    pool = null;
    warn('yüklenemedi (expo-audio kurulu mu? sounds/mc_click.mp3 var mı?)', e);
  }
}

export function playClick(shape) {
  if (!shape || !shape.pixel || broken) return;
  try {
    init();
    if (!pool) return;
    const p = pool[idx];
    idx = (idx + 1) % SIZE;
    try { p.seekTo(0); } catch (e) {}
    p.play();
  } catch (e) {
    warn('çalma hatası', e);
  }
}