// Builds dist/chrome and dist/firefox from extension/ (shared code, per-browser manifest).
import fs from "node:fs";
const shared = ["background.js", "content.js", "popup.html", "popup.css", "popup.js", "icon.svg", "icons"];
for (const t of ["chrome", "firefox"]) {
  const out = `dist/${t}`;
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of shared) fs.cpSync(`extension/${f}`, `${out}/${f}`, { recursive: true });
  fs.copyFileSync(`extension/manifest.${t}.json`, `${out}/manifest.json`);
}
console.log("built dist/chrome and dist/firefox");
