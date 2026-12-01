const SERVER_URL = "http://127.0.0.1:3000/youtube-sync";
const TOKEN = "";
let lastSentKey = "";
let lastSentAt = 0;

function getVideoId() {
  try {
    const url = new URL(window.location.href);
    if (url.pathname === "/watch") {
      return url.searchParams.get("v") || null;
    }
    const shortsMatch = /^\/shorts\/([^/?#]+)/.exec(url.pathname);
    if (shortsMatch) return shortsMatch[1];
    const embedMatch = /^\/embed\/([^/?#]+)/.exec(url.pathname);
    if (embedMatch) return embedMatch[1];
    return null;
  } catch {
    return null;
  }
}

function getVideoTitle() {
  const raw = document.title || "";
  return raw.replace(/\s*-\s*YouTube\s*$/i, "").trim();
}

function collectState() {
  const video = document.querySelector("video.html5-main-video") || document.querySelector("video");
  const videoId = getVideoId();
  if (!video || !videoId) {
    return {
      active: false,
      videoId: null,
      title: "",
      time: 0,
      duration: 0,
      playing: false
    };
  }
  const duration = Number.isFinite(video.duration) ? Math.max(0, video.duration) : 0;
  const time = Number.isFinite(video.currentTime) ? Math.max(0, video.currentTime) : 0;
  const playing = !video.paused && !video.ended && video.readyState > 2;
  return {
    active: true,
    videoId,
    title: getVideoTitle(),
    time: Math.round(time * 100) / 100,
    duration: Math.round(duration * 100) / 100,
    playing
  };
}

async function pushState(force = false) {
  const state = collectState();
  const now = Date.now();
  const sig = `${state.active}|${state.videoId}|${state.playing}|${Math.floor(state.time)}`;
  if (!force && sig === lastSentKey && now - lastSentAt < 1500) return;
  if (!force && now - lastSentAt < 350) return;

  lastSentKey = sig;
  lastSentAt = now;

  const url = TOKEN ? `${SERVER_URL}?t=${encodeURIComponent(TOKEN)}` : SERVER_URL;
try {
  chrome.runtime.sendMessage({
    type: "YT_SYNC",
    url,
    payload: state
  });
} catch {}
}

document.addEventListener("play", () => pushState(true), true);
document.addEventListener("pause", () => pushState(true), true);
document.addEventListener("seeked", () => pushState(true), true);
document.addEventListener("ratechange", () => pushState(true), true);
window.addEventListener("popstate", () => setTimeout(() => pushState(true), 200));

setInterval(() => pushState(false), 750);
setTimeout(() => pushState(true), 500);