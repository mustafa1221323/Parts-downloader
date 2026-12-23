// Works in Firefox (MV2 background script) and Chrome/Edge (MV3 service worker).
const api = globalThis.browser ?? globalThis.chrome;
// Chrome's service worker loads these here; Firefox lists them in its manifest.
if (typeof importScripts === "function") importScripts("lang.js", "strings.js");

let status = { state: "idle", text: "", done: 0, total: 0, failed: [] };
let stopFlag = false, running = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Runs inside the file-host page: clicks the next "download / continue" button.
// It never touches captchas; if one is present it only reports it.
function clicker() {
  if (document.querySelector('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], .g-recaptcha, .h-captcha, .cf-turnstile')) return "captcha";
  const re = /(free\s*download|download|continue|create download link|get link|تحميل)/i;
  const els = [...document.querySelectorAll('button, input[type=submit], input[type=button], a, [role=button]')];
  for (const el of els) {
    const t = (el.innerText || el.value || "").trim();
    if (!t || t.length > 40 || !re.test(t)) continue;
    if (el.disabled || el.offsetParent === null) continue;
    el.click();
    return "clicked:" + t;
  }
  return "none";
}

async function runClicker(tabId) {
  if (api.scripting && api.scripting.executeScript) {           // Chrome MV3
    const r = await api.scripting.executeScript({ target: { tabId }, func: clicker });
    return r && r[0] && r[0].result;
  }
  const r = await api.tabs.executeScript(tabId, { code: `(${clicker.toString()})()` }); // Firefox MV2
  return r && r[0];
}

function waitDone(id) {
  return new Promise((resolve) => {
    const h = (d) => {
      if (d.id !== id || !d.state) return;
      if (d.state.current === "complete" || d.state.current === "interrupted") {
        api.downloads.onChanged.removeListener(h);
        resolve(d.state.current);
      }
    };
    api.downloads.onChanged.addListener(h);
    api.downloads.search({ id }).then((r) => {
      if (r[0] && (r[0].state === "complete" || r[0].state === "interrupted")) {
        api.downloads.onChanged.removeListener(h);
        resolve(r[0].state);
      }
    });
  });
}

// --- never end up with "name (1)": multi-part archives need the exact names ---
const base = (p) => (p || "").split(/[\\/]/).pop();
const noCopy = (p) => base(p).replace(/ ?\(\d+\)(?=\.[^.]*$|$)/, "");
let current = null; // { name, id } of the part being downloaded

// Chrome / Edge: overwrite a leftover file instead of adding (1). Firefox has no such API.
if (api.downloads.onDeterminingFilename) {
  api.downloads.onDeterminingFilename.addListener((d, suggest) => {
    if (current && (d.id === current.id || noCopy(d.filename) === current.name))
      suggest({ filename: d.filename, conflictAction: "overwrite" });
    else suggest();
  });
}

async function discard(id) {
  await api.downloads.cancel(id).catch(() => {});
  await api.downloads.removeFile(id).catch(() => {});
  await api.downloads.erase({ id }).catch(() => {});
}

// Continue the same download (same file) after a network error.
async function finish(id) {
  let state = await waitDone(id);
  for (let r = 0; r < 3 && state === "interrupted" && !stopFlag; r++) {
    const [d] = await api.downloads.search({ id });
    if (!d || !d.canResume) break;
    await sleep(3000);
    try { await api.downloads.resume(id); } catch (e) { break; }
    state = await waitDone(id);
  }
  return state;
}

async function fetchOne(item, prefix) {
  let dlId = null;
  current = { name: item.name, id: null };
  const onCreated = (d) => {
    if (dlId === null) dlId = current.id = d.id;
    else if (noCopy(d.filename) === item.name) discard(d.id); // second click started a twin
  };
  api.downloads.onCreated.addListener(onCreated);
  const tab = await api.tabs.create({ url: item.url, active: false });
  // first click on some hosts opens an ad tab: close anything the page opens
  const onTab = (t) => { if (t.openerTabId === tab.id) api.tabs.remove(t.id).catch(() => {}); };
  api.tabs.onCreated.addListener(onTab);
  const t0 = Date.now();
  let note = "";
  try {
    while (dlId === null && !stopFlag && Date.now() - t0 < 10 * 60 * 1000) {
      await sleep(1500);
      try {
        const v = await runClicker(tab.id);
        if (v === "captcha") { note = T.captchaNote; status.state = "captcha"; }
        else if (v && v.startsWith("clicked")) { status.state = "running"; note = T.clicked.replace("{x}", v.slice(8)); await sleep(2500); }
        else { status.state = "running"; note = T.waiting; }
      } catch (e) { note = T.loading; }
      status.text = prefix + T.working + note;
    }
    if (dlId === null) return false;
    status.state = "running";
    status.text = prefix + T.started;
    if ((await finish(dlId)) !== "complete") {
      await discard(dlId); // remove the broken file before any retry
      return false;
    }
    const [d] = await api.downloads.search({ id: dlId });
    const saved = base(d && d.filename);
    if (saved !== item.name && noCopy(saved) === item.name) status.renamed.push(saved);
    return true;
  } finally {
    current = null;
    api.downloads.onCreated.removeListener(onCreated);
    api.tabs.onCreated.removeListener(onTab);
    api.tabs.remove(tab.id).catch(() => {});
  }
}

async function run(items) {
  running = true; stopFlag = false;
  status = { state: "running", text: "", done: 0, total: items.length, failed: [], renamed: [] };
  // keeps the Chrome service worker alive while the popup is closed
  const alive = setInterval(() => api.runtime.getPlatformInfo(() => {}), 20000);
  for (let i = 0; i < items.length; i++) {
    if (stopFlag) { status.state = "stopped"; status.text = T.wasStopped; running = false; clearInterval(alive); return; }
    const it = items[i];
    const prefix = `[${i + 1}/${items.length}] ${it.name}: `;
    // no duplicates: skip if a finished file with this name already exists
    const prev = await api.downloads.search({ filenameRegex: esc(it.name) + "$", state: "complete", exists: true });
    if (prev.length) { status.text = prefix + T.exists; status.done++; continue; }
    // drop broken leftovers of this part from an earlier run
    const broken = await api.downloads.search({ filenameRegex: esc(it.name) + "$", state: "interrupted" });
    for (const d of broken) await discard(d.id);
    let ok = false;
    for (let a = 1; a <= 2 && !ok && !stopFlag; a++) ok = await fetchOne(it, prefix);
    if (ok) status.done++;
    else if (!stopFlag) status.failed.push(it.n);
  }
  status.state = "done";
  status.text = status.failed.length
    ? T.failed.replace("{x}", status.failed.join(", "))
    : T.allDone;
  if (status.renamed.length) status.text += "\n" + T.rename + "\n" + status.renamed.join("\n");
  clearInterval(alive);
  running = false;
}

// sendResponse (not a returned Promise) so it behaves the same in Chrome and Firefox
api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "start" && !running) run(msg.items);
  else if (msg.type === "stop") stopFlag = true;
  else if (msg.type === "status") sendResponse(status);
});
