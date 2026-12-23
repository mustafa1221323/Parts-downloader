# Parts Downloader

Browser extension (Firefox + Chrome/Edge/Brave) that downloads numbered file parts one by one, skipping ones you already have.

Install page: `https://<your-username>.github.io/<repo-name>/`

## Layout

| Path | What |
|---|---|
| `extension/` | Shared source. `manifest.chrome.json` (MV3) and `manifest.firefox.json` (MV2) |
| `scripts/build.mjs` | Builds `dist/chrome`, `dist/firefox` (Arabic) and their `-en` versions (English) |
| `docs/` | The GitHub Pages site: `index.html`, videos (Arabic and English), extension zips |
| `.github/workflows/release.yml` | On tag push: build, sign Firefox, publish release |

## One-time setup

1. **Pages**: repo → Settings → Pages → Source: *Deploy from a branch* → `main` / `/docs`.
2. **Firefox signing** (free): create API keys at <https://addons.mozilla.org/developers/addon/api/key/> and add repo secrets `AMO_JWT_ISSUER` (the "JWT issuer") and `AMO_JWT_SECRET`.
3. **Release**: `git tag v2.1 && git push origin v2.1`. The workflow signs the Firefox build and attaches `parts-downloader.xpi` and `parts-downloader-chrome.zip`.

The page downloads `docs/parts-downloader-chrome.zip` and `docs/parts-downloader-firefox.zip`, not the release files. After changing the extension, run `node scripts/build.mjs`, re-zip the Arabic builds into `docs/` and the English ones into `docs/en/` (same file names), and commit.

Bump `version` in both manifests before each new tag. Firefox will not sign the same version twice.

## Local build

```
node scripts/build.mjs
```
Chrome: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`.
Firefox: `about:debugging` → This Firefox → Load Temporary Add-on → `dist/firefox/manifest.json`.
"# Parts-downloader" 
