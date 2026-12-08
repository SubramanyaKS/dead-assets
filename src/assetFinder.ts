import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import type { AssetFile } from "./types.js";

export const DEFAULT_ASSET_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".avif",
  ".gif",
  ".svg",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".mp4",
  ".webm",
  ".mp3",
  ".wav",
  ".ogg",
]);

export const DEFAULT_IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".vercel",
  ".turbo",
  "coverage",
  "out",
  ".cache",
]);

export const DEFAULT_IMPLICIT_ASSETS = new Set([
  "favicon.ico",
  "apple-touch-icon.png",
  "android-chrome-192x192.png",
  "android-chrome-512x512.png",
  "mstile-150x150.png",
  "safari-pinned-tab.svg",
  "og-image.png",
  "og-image.jpg",
  "opengraph-image.png",
  "opengraph-image.jpg",
  "twitter-image.png",
  "twitter-image.jpg",
]);

/**
 * Extracts simple top-level directory names from `.gitignore`.
 */
export function loadGitignoreDirs(rootDir: string): string[] {
  const gitignorePath = join(rootDir, ".gitignore");
  if (!existsSync(gitignorePath)) return [];

  const content = readFileSync(gitignorePath, "utf-8");
  const dirs: string[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;
    if (line.includes("*")) continue;
    const cleaned = line.replace(/^\/+/, "").replace(/\/+$/, "");
    if (cleaned && !cleaned.includes("/")) {
      dirs.push(cleaned);
    }
  }

  return dirs;
}

export interface FindAssetsOptions {
  assetDirs?: string[];
  extensions?: string[];
  ignore?: string[];
  ignoreDirs?: string[];
  respectGitignore?: boolean;
}

/**
 * Recursively discovers static asset files in `rootDir` (or specific `assetDirs`).
 */
export function findAssets(
  rootDir: string,
  options: FindAssetsOptions = {}
): AssetFile[] {
  const absRoot = resolve(rootDir);
  const extensions = options.extensions
    ? new Set(options.extensions.map((e) => (e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`)))
    : DEFAULT_ASSET_EXTENSIONS;

  const ignoreDirs = new Set([...DEFAULT_IGNORE_DIRS, ...(options.ignoreDirs ?? [])]);
  if (options.respectGitignore !== false) {
    for (const dir of loadGitignoreDirs(absRoot)) {
      ignoreDirs.add(dir);
    }
  }

  const customIgnores = (options.ignore ?? []).map((p) => p.replace(/\\/g, "/"));
  const assets: AssetFile[] = [];
  const seenPaths = new Set<string>();

  const startDirs =
    options.assetDirs && options.assetDirs.length > 0
      ? options.assetDirs.map((d) => resolve(absRoot, d)).filter((d) => existsSync(d))
      : [absRoot];

  function isIgnoredAsset(relPath: string, name: string): boolean {
    if (DEFAULT_IMPLICIT_ASSETS.has(name.toLowerCase())) return true;
    return customIgnores.some((pattern) => relPath === pattern || name === pattern || relPath.includes(pattern));
  }

  function walk(dir: string): void {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if (!extensions.has(ext)) continue;

        const relPath = relative(absRoot, fullPath).replace(/\\/g, "/");
        if (seenPaths.has(relPath)) continue;
        if (isIgnoredAsset(relPath, entry.name)) continue;

        seenPaths.add(relPath);
        const size = statSync(fullPath).size;
        assets.push({
          path: relPath,
          absolutePath: fullPath,
          name: entry.name,
          ext,
          size,
        });
      }
    }
  }

  for (const dir of startDirs) {
    walk(dir);
  }

  return assets;
}
