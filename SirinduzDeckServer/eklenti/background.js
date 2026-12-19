chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== "YT_SYNC" || !msg.url) return;
  fetch(msg.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(msg.payload || {})
  }).catch(() => {});
});