const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);
document.documentElement.lang = LANG;
document.documentElement.dir = T.dir;
// strings come from strings.js in this extension, never from a web page
document.querySelectorAll("[data-t]").forEach((e) => (e.innerHTML = T[e.dataset.t]));

function partNumber(name, text) {
  let m = (name || "").match(/part0*(\d+)/i) || (text || "").match(/part0*(\d+)/i);
  if (m) return parseInt(m[1], 10);
  const all = (name || "").match(/\d+/g);
  return all ? parseInt(all[all.length - 1], 10) : null;
}
async function collect() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  const links = await api.tabs.sendMessage(tab.id, { type: "scan" });
  const f = $("filter").value.toLowerCase();
  const start = +$("start").value, end = +$("end").value;
  const skip = new Set($("skip").value.split(",").map((x) => parseInt(x, 10)).filter(Boolean));
  const byNum = new Map();
  for (const l of links) {
    if (f && !l.href.toLowerCase().includes(f)) continue;
    const u = l.href.split("?")[0];
    const name = decodeURIComponent(u.includes("#") ? u.split("#").pop() : (u.split("/").pop() || ""));
    const n = partNumber(name, l.text);
    if (n === null || n < start || n > end || skip.has(n)) continue;
    if (!byNum.has(n)) byNum.set(n, { n, url: l.href, name });   // no duplicates
  }
  return [...byNum.values()].sort((a, b) => a.n - b.n);
}
function summary(items) {
  const have = new Set(items.map((i) => i.n));
  const skip = new Set($("skip").value.split(",").map((x) => parseInt(x, 10)).filter(Boolean));
  const missing = [];
  for (let n = +$("start").value; n <= +$("end").value; n++) if (!have.has(n) && !skip.has(n)) missing.push(n);
  return `${T.found.replace("{n}", items.length)}\n${T.firstName}${items[0]?.name || "-"}\n${T.lastName}${items.at(-1)?.name || "-"}` +
    (missing.length ? `\n${T.missing}${missing.slice(0, 30).join(", ")}${missing.length > 30 ? "..." : ""}` : `\n${T.noMissing}`);
}
const setLog = (t) => ($("log").textContent = t);

$("scan").onclick = async () => {
  try { const it = await collect(); $("sTotal").textContent = it.length; setLog(summary(it)); }
  catch (e) { setLog(T.reload + "\n" + e); }
};
$("go").onclick = async () => {
  try {
    const items = await collect();
    if (!items.length) return setLog(T.noLinks);
    api.runtime.sendMessage({ type: "start", items });
  } catch (e) { setLog(T.reload + "\n" + e); }
};
$("stop").onclick = () => api.runtime.sendMessage({ type: "stop" });

async function render() {
  const s = await api.runtime.sendMessage({ type: "status" });
  if (!s || s.state === "idle" && !s.total) return;
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  $("fill").style.width = pct + "%";
  $("pct").textContent = pct + "%";
  $("sDone").textContent = s.done;
  $("sTotal").textContent = s.total;
  $("sFail").textContent = s.failed.length;
  $("state").textContent = T[s.state] || s.state;
  $("state").className = "pill " + s.state;
  if (s.text) setLog(s.text);
}
setInterval(render, 700); render();
