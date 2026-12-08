import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_ASSET_EXTENSIONS, findAssets } from "./assetFinder.js";
import { scanReferences } from "./referenceScanner.js";
import type {
  AssetAuditOptions,
  AssetAuditResult,
  AssetFile,
  DuplicateGroup,
  DynamicPatternMatch,
  PotentiallyDynamicAsset,
  UsedAsset,
} from "./types.js";

/**
 * Finds byte-identical duplicate assets using size pre-filtering + SHA-256 hashing.
 */
export function findDuplicateAssets(assets: AssetFile[]): DuplicateGroup[] {
  const bySize = new Map<number, AssetFile[]>();
  for (const asset of assets) {
    let group = bySize.get(asset.size);
    if (!group) {
      group = [];
      bySize.set(asset.size, group);
    }
    group.push(asset);
  }

  const byHash = new Map<string, AssetFile[]>();
  for (const candidates of bySize.values()) {
    if (candidates.length < 2) continue;

    for (const asset of candidates) {
      const hash = createHash("sha256")
        .update(readFileSync(asset.absolutePath))
        .digest("hex");
      let hashGroup = byHash.get(hash);
      if (!hashGroup) {
        hashGroup = [];
        byHash.set(hash, hashGroup);
      }
      hashGroup.push(asset);
    }
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [hash, files] of byHash.entries()) {
    if (files.length < 2) continue;
    const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
    const size = sorted[0]!.size;
    duplicates.push({
      hash,
      size,
      wastedBytes: size * (sorted.length - 1),
      files: sorted,
    });
  }

  duplicates.sort((a, b) => b.wastedBytes - a.wastedBytes);
  return duplicates;
}

function matchDynamicPattern(
  asset: AssetFile,
  patterns: DynamicPatternMatch[]
): DynamicPatternMatch | undefined {
  const pathSegments = asset.path.split("/");
  const dirSegments = pathSegments.slice(0, -1);

  return patterns.find((p) => {
    const dirMatches = dirSegments.includes(p.dirHint);
    if (!dirMatches) return false;
    if (p.extHint && asset.ext !== p.extHint) return false;
    return true;
  });
}

/**
 * Audits a project directory for unused, potentially dynamic, and duplicate static assets.
 */
export function auditAssets(options: AssetAuditOptions = {}): AssetAuditResult {
  const rootDir = resolve(options.rootDir ?? process.cwd());

  const assets = findAssets(rootDir, {
    assetDirs: options.assetDirs,
    extensions: options.extensions,
    ignore: options.ignore,
    ignoreDirs: options.ignoreDirs,
    respectGitignore: options.respectGitignore,
  });

  const assetExtSet = options.extensions
    ? new Set(
        options.extensions.map((e) =>
          e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`
        )
      )
    : DEFAULT_ASSET_EXTENSIONS;

  const {
    scannedSourceFiles,
    referencesByAsset,
    dynamicPatterns,
    brokenReferences,
  } = scanReferences(rootDir, assets, {
    ignoreDirs: options.ignoreDirs,
    respectGitignore: options.respectGitignore,
    checkBroken: options.checkBroken,
    assetExtensions: assetExtSet,
  });

  const used: UsedAsset[] = [];
  const unused: AssetFile[] = [];
  const potentiallyDynamic: PotentiallyDynamicAsset[] = [];

  for (const asset of assets) {
    const refs = referencesByAsset.get(asset.path);
    if (refs && refs.length > 0) {
      used.push({ ...asset, referencedBy: refs.sort() });
      continue;
    }

    const dynMatch = matchDynamicPattern(asset, dynamicPatterns);
    if (dynMatch) {
      potentiallyDynamic.push({
        ...asset,
        matchedPattern: dynMatch.pattern,
        matchedInFile: dynMatch.file,
      });
    } else {
      unused.push(asset);
    }
  }

  // Sort unused largest-first so the biggest savings show up at the top
  unused.sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
  potentiallyDynamic.sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));

  const duplicates = options.detectDuplicates ? findDuplicateAssets(assets) : [];
  const warnSizeKb = options.warnSizeKb ?? 0;
  const oversized =
    warnSizeKb > 0
      ? assets
          .filter((a) => a.size > warnSizeKb * 1024)
          .sort((a, b) => b.size - a.size || a.path.localeCompare(b.path))
      : [];

  const totalAssetBytes = assets.reduce((sum, a) => sum + a.size, 0);
  const totalUnusedBytes = unused.reduce((sum, a) => sum + a.size, 0);
  const totalDuplicateWastedBytes = duplicates.reduce((sum, d) => sum + d.wastedBytes, 0);

  return {
    rootDir,
    scannedSourceFiles,
    totalAssets: assets.length,
    totalAssetBytes,
    used,
    unused,
    potentiallyDynamic,
    duplicates,
    brokenReferences,
    oversized,
    warnSizeKb,
    totalUnusedBytes,
    totalDuplicateWastedBytes,
  };
}
