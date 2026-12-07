// Only read links that sit inside spoiler boxes (works even when they are collapsed).
const api = globalThis.browser ?? globalThis.chrome;
api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== "scan") return;
  const out = [];
  for (const a of document.querySelectorAll(".su-spoiler-content a[href]")) {
    out.push({ href: a.href, text: (a.textContent || "").trim() });
  }
  sendResponse(out);
});
