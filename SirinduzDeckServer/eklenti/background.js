const DEFAULT_SERVER_URL = "http://127.0.0.1:3000";

function normalizeServerUrl(value) {
  const trimmed = typeof value === "string" ? value.trim().replace(/\/+$/, "") : "";
  return trimmed || DEFAULT_SERVER_URL;
}

async function getServerConfig() {
  const data = await chrome.storage.local.get(["serverUrl", "serverToken"]);
  return {
    serverUrl: normalizeServerUrl(data.serverUrl),
    serverToken: typeof data.serverToken === "string" ? data.serverToken.trim() : ""
  };
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== "YT_SYNC") return;
  getServerConfig()
    .then(({ serverUrl, serverToken }) => {
      const endpoint = typeof msg.endpoint === "string" && msg.endpoint.startsWith("/")
        ? msg.endpoint
        : "/youtube-sync";
      const headers = { "Content-Type": "application/json" };
      if (serverToken) {
        headers["X-Sirinduz-Token"] = serverToken;
      }
      return fetch(`${serverUrl}${endpoint}`, {
        method: "POST",
        headers,
        body: JSON.stringify(msg.payload || {})
      });
    })
    .catch(() => {});
});