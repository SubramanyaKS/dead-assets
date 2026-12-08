import { existsSync, unlinkSync } from "node:fs";
import type {
  AssetAuditResult,
  AssetFile,
  DeleteOptions,
  DeleteResult,
} from "./types.js";

/**
 * Safely deletes confirmed unused assets (or previews deletions when `dryRun: true`).
 * Potentially dynamic assets are skipped by default unless `force: true`.
 */
export function deleteUnusedAssets(
  result: AssetAuditResult,
  options: DeleteOptions = {}
): DeleteResult {
  const dryRun = Boolean(options.dryRun);
  const force = Boolean(options.force);

  const targets: AssetFile[] = force
    ? [...result.unused, ...result.potentiallyDynamic]
    : [...result.unused];

  const skippedDynamic = force ? [] : [...result.potentiallyDynamic];
  const deleted: AssetFile[] = [];

  for (const asset of targets) {
    if (!existsSync(asset.absolutePath)) continue;
    if (!dryRun) {
      unlinkSync(asset.absolutePath);
    }
    deleted.push(asset);
  }

  const freedBytes = deleted.reduce((sum, a) => sum + a.size, 0);

  return {
    dryRun,
    deleted,
    skippedDynamic,
    freedBytes,
  };
}
