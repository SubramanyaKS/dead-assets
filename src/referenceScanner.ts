import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { DEFAULT_IGNORE_DIRS, loadGitignoreDirs } from "./assetFinder.js";
import type { AssetFile, DynamicPatternMatch, ScanReferencesOptions, ScanReferencesResult } from "./types.js";

export const DEFAULT_SOURCE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".mjs",
  ".cjs",
  ".mts",
  ".cts",
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".html",
  ".htm",
  ".vue",
  ".svelte",
  ".astro",
  ".json",
  ".md",
  ".mdx",
]);

const SKIP_SOURCE_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
]);

/**
 * Detects dynamic asset path templates like `/icons/${name}.svg` or `"/images/" + id + ".png"`
 * so assets in those folders are flagged as `potentiallyDynamic` instead of deleted.
 */
export function extractDynamicPatterns(
  content: string,
  filePath: string
): DynamicPatternMatch[] {
  const matches: DynamicPatternMatch[] = [];
  const normalizedFile = filePath.replace(/\\/g, "/");

  // 1. Template literals containing a directory prefix and ${...} interpolation
  const templateRegex = /`([^`]*\/[^`]*\$\{[^}]+\}[^`]*)`/g;
  for (const m of content.matchAll(templateRegex)) {
    const raw = m[1];
    if (!raw) continue;

    const beforeInterp = raw.split("${")[0] ?? "";
    const dirSegments = beforeInterp.split("/").filter(Boolean);
    const dirHint = dirSegments[dirSegments.length - 1];
    if (!dirHint || dirHint === "." || dirHint === "..") continue;

    const extMatch = /(\.[a-z0-9]{2,5})$/i.exec(raw);
    matches.push({
      pattern: raw,
      file: normalizedFile,
      dirHint,
      extHint: extMatch?.[1]?.toLowerCase(),
    });
  }

  // 2. String concatenation: "/images/" + name + ".png"
  const concatRegex =
    /["']([^"']*\/([A-Za-z0-9_-]+)\/)["']\s*\+\s*[^+\r\n;]+(?:\+\s*["'](\.[a-z0-9]{2,5})["'])?/gi;
  for (const m of content.matchAll(concatRegex)) {
    const dirHint = m[2];
    if (!dirHint) continue;
    matches.push({
      pattern: m[0],
      file: normalizedFile,
      dirHint,
      extHint: m[3]?.toLowerCase(),
    });
  }

  return matches;
}



/**
 * Walks source files in `rootDir` and records which files reference each discovered asset.
 */
export function scanReferences(
  rootDir: string,
  assets: AssetFile[],
  options: ScanReferencesOptions = {}
): ScanReferencesResult {
  const absRoot = resolve(rootDir);
  const ignoreDirs = new Set([...DEFAULT_IGNORE_DIRS, ...(options.ignoreDirs ?? [])]);
  if (options.respectGitignore !== false) {
    for (const dir of loadGitignoreDirs(absRoot)) {
      ignoreDirs.add(dir);
    }
  }

  // Detect duplicate basenames (e.g. en/hero.png and fr/hero.png) to require parent segment match
  const basenameCounts = new Map<string, number>();
  for (const asset of assets) {
    basenameCounts.set(asset.name, (basenameCounts.get(asset.name) ?? 0) + 1);
  }

  const referencesByAsset = new Map<string, string[]>();
  const dynamicPatterns: DynamicPatternMatch[] = [];
  let scannedSourceFiles = 0;

  function getMatchTokens(asset: AssetFile): string[] {
    const isDuplicateName = (basenameCounts.get(asset.name) ?? 0) > 1;
    const parts = asset.path.split("/");

    if (isDuplicateName && parts.length >= 2) {
      const parentAndName = `${parts[parts.length - 2]}/${asset.name}`;
      return [parentAndName, encodeURI(parentAndName)];
    }

    const encodedName = encodeURIComponent(asset.name);
    return encodedName !== asset.name ? [asset.name, encodedName] : [asset.name];
  }

  const assetMatchers = assets.map((asset) => ({
    asset,
    tokens: getMatchTokens(asset),
  }));

  function walk(dir: string): void {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        if (SKIP_SOURCE_FILES.has(entry.name)) continue;
        const ext = extname(entry.name).toLowerCase();
        if (!DEFAULT_SOURCE_EXTENSIONS.has(ext)) continue;

        const size = statSync(fullPath).size;
        if (size > 2 * 1024 * 1024) continue;

        scannedSourceFiles++;
        const content = readFileSync(fullPath, "utf-8");
        const relFile = relative(absRoot, fullPath).replace(/\\/g, "/");

        for (const { asset, tokens } of assetMatchers) {
          if (tokens.some((token) => content.includes(token))) {
            let list = referencesByAsset.get(asset.path);
            if (!list) {
              list = [];
              referencesByAsset.set(asset.path, list);
            }
            list.push(relFile);
          }
        }

        const dyn = extractDynamicPatterns(content, relFile);
        if (dyn.length > 0) {
          dynamicPatterns.push(...dyn);
        }
      }
    }
  }

  walk(absRoot);

  return {
    scannedSourceFiles,
    referencesByAsset,
    dynamicPatterns,
  };
}
