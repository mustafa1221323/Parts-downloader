// Builds dist/{chrome,firefox} (Arabic) and dist/{chrome,firefox}-en (English) from extension/.
import fs from "node:fs";
const shared = ["background.js", "content.js", "lang.js", "strings.js", "popup.html", "popup.css", "popup.js", "icon.svg", "icons"];
for (const t of ["chrome", "firefox"]) {
  for (const lang of ["ar", "en"]) {
    const out = `dist/${t}${lang === "en" ? "-en" : ""}`;
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    for (const f of shared) fs.cpSync(`extension/${f}`, `${out}/${f}`, { recursive: true });
    fs.writeFileSync(`${out}/lang.js`, `globalThis.LANG = "${lang}";\n`);
    fs.copyFileSync(`extension/manifest.${t}.json`, `${out}/manifest.json`);
  }
}
console.log("built dist/chrome, dist/firefox and their -en versions");
