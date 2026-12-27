const DEFAULT_SERVER_URL = "http://127.0.0.1:3000";

function normalizeServerUrl(value) {
  const trimmed = typeof value === "string" ? value.trim().replace(/\/+$/, "") : "";
  return trimmed || DEFAULT_SERVER_URL;
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("settingsForm");
  const serverUrlInput = document.getElementById("serverUrl");
  const serverTokenInput = document.getElementById("serverToken");
  const statusEl = document.getElementById("status");
  let statusTimer = null;

  chrome.storage.local.get(["serverUrl", "serverToken"], (data) => {
    serverUrlInput.value = normalizeServerUrl(data.serverUrl);
    serverTokenInput.value = typeof data.serverToken === "string" ? data.serverToken : "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const serverUrl = normalizeServerUrl(serverUrlInput.value);
    const serverToken = serverTokenInput.value.trim();

    chrome.storage.local.set({ serverUrl, serverToken }, () => {
      serverUrlInput.value = serverUrl;
      statusEl.textContent = "Kaydedildi.";
      if (statusTimer) clearTimeout(statusTimer);
      statusTimer = setTimeout(() => {
        statusEl.textContent = "";
      }, 2000);
    });
  });
});
