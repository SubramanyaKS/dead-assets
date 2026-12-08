# Changelog

## [1.1.0] - 2026-12-08

### Added
- **Broken Asset Reference Detection (`--check-broken`)**: Detects static local image/font/media paths in code/CSS/HTML that do not exist on disk (catching 404 asset bugs before deploy, and failing `--ci` when broken references are found).
- **Oversized Asset Warnings (`--warn-size <kb>`)**: Flags assets exceeding a configurable KB threshold (with GitHub Actions `::warning` annotations in `--format github`).
- **Config File Support (`loadConfig`)**: Automatically loads `.dead-assets.json` or `package.json#deadAssets` (CLI flags override config values).

## [1.0.0] - 2026-12-08
- Initial zero-dependency release of `@subramanyaks/dead-assets`.
