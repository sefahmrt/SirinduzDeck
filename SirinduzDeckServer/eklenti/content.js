const tabId =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `yt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

let lastSentKey = "";
let lastSentAt = 0;
let hadActiveVideo = false;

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

function createInactiveState() {
  return {
    tabId,
    active: false,
    videoId: null,
    title: "",
    time: 0,
    duration: 0,
    playing: false
  };
}

function collectState() {
  const video = document.querySelector("video.html5-main-video") || document.querySelector("video");
  const videoId = getVideoId();
  if (!video || !videoId) {
    return createInactiveState();
  }
  const duration = Number.isFinite(video.duration) ? Math.max(0, video.duration) : 0;
  const time = Number.isFinite(video.currentTime) ? Math.max(0, video.currentTime) : 0;
  const playing = !video.paused && !video.ended && video.readyState > 2;
  return {
    tabId,
    active: true,
    videoId,
    title: getVideoTitle(),
    time: Math.round(time * 100) / 100,
    duration: Math.round(duration * 100) / 100,
    playing
  };
}

function sendPayload(payload) {
  try {
    chrome.runtime.sendMessage({
      type: "YT_SYNC",
      endpoint: "/youtube-sync",
      payload
    });
  } catch {}
}

async function pushState(force = false) {
  const state = collectState();
  const now = Date.now();

  if (!state.active) {
    if (!hadActiveVideo) return;
    hadActiveVideo = false;
    lastSentKey = "inactive";
    lastSentAt = now;
    sendPayload(state);
    return;
  }

  hadActiveVideo = true;
  const sig = `${state.active}|${state.videoId}|${state.playing}|${Math.floor(state.time)}`;
  if (!force && sig === lastSentKey && now - lastSentAt < 1500) return;
  if (!force && now - lastSentAt < 350) return;

  lastSentKey = sig;
  lastSentAt = now;
  sendPayload(state);
}

document.addEventListener("play", () => pushState(true), true);
document.addEventListener("pause", () => pushState(true), true);
document.addEventListener("seeked", () => pushState(true), true);
document.addEventListener("ratechange", () => pushState(true), true);
window.addEventListener("popstate", () => setTimeout(() => pushState(true), 200));
window.addEventListener("yt-navigate-finish", () => setTimeout(() => pushState(true), 200));
window.addEventListener("pagehide", () => {
  if (!hadActiveVideo) return;
  hadActiveVideo = false;
  lastSentKey = "inactive";
  lastSentAt = Date.now();
  sendPayload(createInactiveState());
});

setInterval(() => pushState(false), 750);
setTimeout(() => pushState(true), 500);