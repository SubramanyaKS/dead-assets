export { auditAssets, findDuplicateAssets } from "./analyzer.js";
export {
  findAssets,
  loadGitignoreDirs,
  DEFAULT_ASSET_EXTENSIONS,
  DEFAULT_IGNORE_DIRS,
  DEFAULT_IMPLICIT_ASSETS,
} from "./assetFinder.js";
export { deleteUnusedAssets } from "./cleaner.js";
export { loadConfig, CONFIG_FILE_NAME } from "./config.js";
export {
  extractDynamicPatterns,
  findBrokenReferencesInContent,
  scanReferences,
  DEFAULT_SOURCE_EXTENSIONS,
} from "./referenceScanner.js";
export {
  formatAssetReport,
  formatBytes,
  formatDeleteReport,
  formatGitHubAnnotations,
  hasBlockingAssetIssues,
} from "./reporter.js";
export type {
  AssetAuditOptions,
  AssetAuditResult,
  AssetFile,
  BrokenAssetReference,
  DeadAssetsConfig,
  DeleteOptions,
  DeleteResult,
  DuplicateGroup,
  DynamicPatternMatch,
  PotentiallyDynamicAsset,
  UsedAsset,
} from "./types.js";
