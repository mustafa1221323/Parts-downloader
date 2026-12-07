# Parts Downloader

Browser extension (Firefox + Chrome/Edge/Brave) that downloads numbered file parts one by one, skipping ones you already have.

Install page: `https://<your-username>.github.io/<repo-name>/`

## Layout

| Path | What |
|---|---|
| `extension/` | Shared source. `manifest.chrome.json` (MV3) and `manifest.firefox.json` (MV2) |
| `scripts/build.mjs` | Builds `dist/chrome` and `dist/firefox` |
| `docs/` | The GitHub Pages install site |
| `.github/workflows/release.yml` | On tag push: build, sign Firefox, publish release |

## One-time setup

1. **Pages**: repo → Settings → Pages → Source: *Deploy from a branch* → `main` / `/docs`.
2. **Firefox signing** (free): create API keys at <https://addons.mozilla.org/developers/addon/api/key/> and add repo secrets `AMO_JWT_ISSUER` (the "JWT issuer") and `AMO_JWT_SECRET`.
3. **Release**: `git tag v2.1 && git push origin v2.1`. The workflow signs the Firefox build and attaches `parts-downloader.xpi` and `parts-downloader-chrome.zip`. The install page picks them up automatically.

Bump `version` in both manifests before each new tag. Firefox will not sign the same version twice.

## Real one-click install on Chrome

Chrome only installs extensions from its Web Store (one-time $5 developer fee). After publishing there, set `CHROME_STORE_URL` at the top of the script in `docs/index.html`. Edge Add-ons is free and works the same way.

## Local build

```
node scripts/build.mjs
```
Chrome: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`.
Firefox: `about:debugging` → This Firefox → Load Temporary Add-on → `dist/firefox/manifest.json`.
"# Parts-downloader" 
