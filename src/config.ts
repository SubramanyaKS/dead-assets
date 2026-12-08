import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { DeadAssetsConfig } from "./types.js";

export const CONFIG_FILE_NAME = ".dead-assets.json";

/**
 * Loads optional configuration from `.dead-assets.json` or `package.json#deadAssets`.
 */
export function loadConfig(rootDir: string): DeadAssetsConfig {
  const jsonConfigPath = join(rootDir, CONFIG_FILE_NAME);
  if (existsSync(jsonConfigPath)) {
    try {
      const raw = readFileSync(jsonConfigPath, "utf-8");
      return JSON.parse(raw) as DeadAssetsConfig;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to parse ${CONFIG_FILE_NAME}: ${msg}`);
    }
  }

  const pkgPath = join(rootDir, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as {
        deadAssets?: DeadAssetsConfig;
      };
      if (pkg.deadAssets && typeof pkg.deadAssets === "object") {
        return pkg.deadAssets;
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  return {};
}
