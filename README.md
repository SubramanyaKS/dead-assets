# @subramanyaks/dead-assets

[![npm version](https://img.shields.io/npm/v/@subramanyaks/dead-assets.svg)](https://www.npmjs.com/package/@subramanyaks/dead-assets)
[![npm downloads](https://img.shields.io/npm/dm/@subramanyaks/dead-assets.svg)](https://www.npmjs.com/package/@subramanyaks/dead-assets)
[![CI](https://github.com/SubramanyaKS/dead-assets/actions/workflows/ci.yml/badge.svg)](https://github.com/SubramanyaKS/dead-assets/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

A **zero-dependency** CLI and TypeScript library that detects **unused images, SVGs, fonts, media files, and byte-identical duplicate assets** in frontend repositories — with dynamic-path safety and GitHub Actions CI support.

## Why `@subramanyaks/dead-assets`?

Tools like `knip` and `depcheck` catch unused JS/TS files and npm packages, but **unreferenced static assets** (`public/`, `src/assets/`, `static/`) silently bloat frontend repos and deploys by megabytes.

- ⚡ **Zero Runtime Dependencies:** Instant `npx` runs with minimal supply-chain footprint.
- 📊 **Sorted by Impact:** Lists unused assets **largest-first** with exact KB/MB wasted.
- 🛡️ **Dynamic-Path Protection:** Detects template strings like `` `/icons/${name}.svg` `` and flags matching files as **Potentially Dynamic** (automatically spared by `--delete`).
- ◈ **SHA-256 Duplicate Detection:** Pass `--duplicates` to find byte-identical images wasting space across folders.
- 🤖 **CI Ready:** Fail PRs with `--ci --max-kb <n>` and inline PR annotations via `--format github`.

## Quick Start

```bash
npx @subramanyaks/dead-assets
```

### Example Output

```text
dead-assets — scanned 42 source files, 18 assets (4.82 MB)

✖ Unused Assets (3 files — 2.14 MB wasted (44.4%))
  • public/images/old-hero.png          1.42 MB
  • src/assets/unused-banner.webp       512.4 KB
  • public/fonts/legacy-bold.woff2      228.1 KB

⚠ Potentially Dynamic (1 file — skipped by --delete)
  • public/icons/weather-sunny.svg (4.2 KB — matched "/icons/${name}.svg" in src/Icon.tsx)

Tip: Run with --delete --dry-run to preview cleanup, or --delete to remove unused files.
```

## CLI Options

| Flag | Description | Default |
| :--- | :--- | :--- |
| `-d, --dir <path>` | Project directory to scan | `.` |
| `--assets <dirs>` | Comma-separated asset folders (e.g. `public,src/assets`) | entire repo |
| `--ext <exts>` | Comma-separated asset extensions (e.g. `.png,.svg,.webp`) | common media |
| `--ignore <items>` | Comma-separated filenames or path substrings to ignore | implicit icons |
| `--duplicates` | Detect byte-identical duplicate assets via SHA-256 | `false` |
| `--check-broken` | Flag static local asset references in code that do not exist on disk | `false` |
| `--warn-size <kb>` | Warn on assets larger than this size in KB | `0` (off) |
| `--delete` | Delete confirmed unused assets (skips potentially dynamic) | `false` |
| `--dry-run` | Preview `--delete` without touching disk | `false` |
| `--force` | Include potentially dynamic assets when using `--delete` | `false` |
| `--ci` | Exit with code `1` if unused assets exceed `--max-kb` | `false` |
| `--max-kb <n>` | Allowed unused asset budget in KB for `--ci` | `0` |
| `--format <type>` | Output format: `text`, `json`, or `github` | `text` |
| `--json` | Alias for `--format json` | `false` |
| `-v, --version` | Print version | — |
| `-h, --help` | Print help message | — |

### Common Commands

```bash
# Preview unused asset cleanup safely
npx @subramanyaks/dead-assets --delete --dry-run

# Delete confirmed unused assets
npx @subramanyaks/dead-assets --delete

# Also find identical duplicate images
npx @subramanyaks/dead-assets --duplicates

# Fail CI if unused assets exceed 100 KB (with GitHub PR annotations)
npx @subramanyaks/dead-assets --ci --max-kb 100 --format github
```

## GitHub Actions CI Recipe

```yaml
- name: Check for unused static assets
  run: npx @subramanyaks/dead-assets --ci --format github
```

## Programmatic API

```bash
npm install -D @subramanyaks/dead-assets
```

```ts
import { auditAssets, hasBlockingAssetIssues } from "@subramanyaks/dead-assets";

const result = auditAssets({
  rootDir: process.cwd(),
  assetDirs: ["public", "src/assets"],
  detectDuplicates: true,
});

if (hasBlockingAssetIssues(result, 100)) {
  console.error("Unused assets exceed 100 KB:", result.unused);
  process.exit(1);
}
```

## Author

[Subramanya KS](https://github.com/SubramanyaKS)

## License

MIT — see [LICENSE](./LICENSE) for details.
