export interface AssetFile {
  /** POSIX-normalized path relative to rootDir (e.g. "public/images/hero.png") */
  path: string;
  /** Absolute path on disk */
  absolutePath: string;
  /** File basename (e.g. "hero.png") */
  name: string;
  /** Lowercase file extension including dot (e.g. ".png") */
  ext: string;
  /** File size in bytes */
  size: number;
}

export interface DynamicPatternMatch {
  /** The dynamic expression snippet found in source code (e.g. "/icons/${name}.svg") */
  pattern: string;
  /** Source file where the dynamic pattern was found */
  file: string;
  /** Directory segment inferred from the pattern (e.g. "icons") */
  dirHint: string;
  /** File extension inferred from the pattern (e.g. ".svg"), if any */
  extHint?: string;
}

export interface PotentiallyDynamicAsset extends AssetFile {
  matchedPattern: string;
  matchedInFile: string;
}

export interface UsedAsset extends AssetFile {
  referencedBy: string[];
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  wastedBytes: number;
  files: AssetFile[];
}

export interface BrokenAssetReference {
  /** The referenced path as written in code (e.g. "/images/missing.png") */
  reference: string;
  /** POSIX-normalized source file where the reference appears */
  file: string;
  /** 1-based line number */
  line: number;
}

export interface DeadAssetsConfig {
  assetDirs?: string[];
  extensions?: string[];
  ignore?: string[];
  ignoreDirs?: string[];
  respectGitignore?: boolean;
  detectDuplicates?: boolean;
  checkBroken?: boolean;
  warnSizeKb?: number;
  maxKb?: number;
}

export interface AssetAuditOptions {
  /** Root directory of the project (default: process.cwd()) */
  rootDir?: string;
  /** Restrict asset discovery to specific subdirectories (e.g. ["public", "src/assets"]) */
  assetDirs?: string[];
  /** Custom asset extensions to include (e.g. [".png", ".svg"]) */
  extensions?: string[];
  /** Filenames or relative path substrings to ignore */
  ignore?: string[];
  /** Extra directories to skip during walking */
  ignoreDirs?: string[];
  /** Respect directories listed in .gitignore (default: true) */
  respectGitignore?: boolean;
  /** Compute SHA-256 hashes to detect byte-identical duplicate assets (default: false) */
  detectDuplicates?: boolean;
  /** Check for static asset references in code that do not exist on disk (default: false) */
  checkBroken?: boolean;
  /** Flag assets larger than this threshold in KB (default: 0 = disabled) */
  warnSizeKb?: number;
}

export interface AssetAuditResult {
  rootDir: string;
  scannedSourceFiles: number;
  totalAssets: number;
  totalAssetBytes: number;
  used: UsedAsset[];
  unused: AssetFile[];
  potentiallyDynamic: PotentiallyDynamicAsset[];
  duplicates: DuplicateGroup[];
  brokenReferences: BrokenAssetReference[];
  oversized: AssetFile[];
  warnSizeKb: number;
  totalUnusedBytes: number;
  totalDuplicateWastedBytes: number;
}

export interface DeleteOptions {
  /** Preview deletions without touching disk */
  dryRun?: boolean;
  /** Also delete `potentiallyDynamic` assets (default: false) */
  force?: boolean;
}

export interface DeleteResult {
  dryRun: boolean;
  deleted: AssetFile[];
  skippedDynamic: PotentiallyDynamicAsset[];
  freedBytes: number;
}

export interface ScanReferencesOptions {
  ignoreDirs?: string[];
  respectGitignore?: boolean;
  checkBroken?: boolean;
  assetExtensions?: Set<string>;
}

export interface ScanReferencesResult {
  scannedSourceFiles: number;
  referencesByAsset: Map<string, string[]>;
  dynamicPatterns: DynamicPatternMatch[];
  brokenReferences: BrokenAssetReference[];
}