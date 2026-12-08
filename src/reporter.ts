import pc from "./colors.js";
import type { AssetAuditResult, DeleteResult } from "./types.js";

/**
 * Formats byte counts into human-readable units (B, KB, MB, GB).
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Returns true if broken references exist OR unused assets exceed `maxKb`.
 */
export function hasBlockingAssetIssues(
  result: AssetAuditResult,
  maxKb = 0
): boolean {
  if (result.brokenReferences.length > 0) return true;
  if (result.unused.length === 0) return false;
  return result.totalUnusedBytes > maxKb * 1024;
}

/**
 * Formats an AssetAuditResult into a clean, colorized terminal report.
 */
export function formatAssetReport(result: AssetAuditResult): string {
  const lines: string[] = [];

  lines.push("");
  lines.push(
    `${pc.bold(pc.cyan("dead-assets"))} ${pc.dim(
      `— scanned ${result.scannedSourceFiles} source file${
        result.scannedSourceFiles === 1 ? "" : "s"
      }, ${result.totalAssets} asset${
        result.totalAssets === 1 ? "" : "s"
      } (${formatBytes(result.totalAssetBytes)})`
    )}`
  );
  lines.push("");

  const hasIssues =
    result.unused.length > 0 ||
    result.potentiallyDynamic.length > 0 ||
    result.duplicates.length > 0 ||
    result.brokenReferences.length > 0 ||
    result.oversized.length > 0;

  if (!hasIssues) {
    lines.push(pc.green("✔ No unused assets found. Everything looks clean!"));
    lines.push("");
    return lines.join("\n");
  }

  if (result.unused.length > 0) {
    const pct =
      result.totalAssetBytes > 0
        ? ` (${((result.totalUnusedBytes / result.totalAssetBytes) * 100).toFixed(1)}%)`
        : "";
    lines.push(
      pc.bold(
        pc.red(
          `✖ Unused Assets (${result.unused.length} file${
            result.unused.length === 1 ? "" : "s"
          } — ${formatBytes(result.totalUnusedBytes)} wasted${pct})`
        )
      )
    );

    const maxPathLen = Math.min(
      56,
      Math.max(...result.unused.map((a) => a.path.length), 16)
    );

    for (const asset of result.unused) {
      const padded = asset.path.padEnd(maxPathLen + 2);
      lines.push(`  ${pc.red("•")} ${padded}${pc.yellow(formatBytes(asset.size))}`);
    }
    lines.push("");
  }

  if (result.potentiallyDynamic.length > 0) {
    lines.push(
      pc.bold(
        pc.yellow(
          `⚠ Potentially Dynamic (${result.potentiallyDynamic.length} file${
            result.potentiallyDynamic.length === 1 ? "" : "s"
          } — skipped by --delete)`
        )
      )
    );

    for (const asset of result.potentiallyDynamic) {
      lines.push(
        `  ${pc.yellow("•")} ${asset.path} ${pc.dim(
          `(${formatBytes(asset.size)} — matched "${asset.matchedPattern}" in ${asset.matchedInFile})`
        )}`
      );
    }
    lines.push("");
  }

  if (result.duplicates.length > 0) {
    lines.push(
      pc.bold(
        pc.magenta(
          `◈ Duplicate Assets (${result.duplicates.length} group${
            result.duplicates.length === 1 ? "" : "s"
          } — ${formatBytes(result.totalDuplicateWastedBytes)} wasted)`
        )
      )
    );

    for (const group of result.duplicates) {
      lines.push(
        `  ${pc.magenta("•")} ${formatBytes(group.size)} each (${pc.dim(
          `sha256:${group.hash.slice(0, 8)}`
        )}):`
      );
      for (const file of group.files) {
        lines.push(`      ${pc.dim("↳")} ${file.path}`);
      }
    }
    lines.push("");
  }

  if (result.brokenReferences.length > 0) {
    lines.push(
      pc.bold(
        pc.red(
          `✖ Broken Asset References (${result.brokenReferences.length} missing file${
            result.brokenReferences.length === 1 ? "" : "s"
          })`
        )
      )
    );
    for (const item of result.brokenReferences) {
      lines.push(
        `  ${pc.red("•")} ${item.reference} ${pc.dim(`← ${item.file}:${item.line}`)}`
      );
    }
    lines.push("");
  }

  if (result.oversized.length > 0) {
    lines.push(
      pc.bold(
        pc.yellow(
          `⚠ Oversized Assets (> ${result.warnSizeKb} KB — ${result.oversized.length} file${
            result.oversized.length === 1 ? "" : "s"
          })`
        )
      )
    );
    for (const asset of result.oversized) {
      lines.push(`  ${pc.yellow("•")} ${asset.path}  ${pc.yellow(formatBytes(asset.size))}`);
    }
    lines.push("");
  }

  if (result.unused.length > 0) {
    lines.push(
      pc.dim(
        `Tip: Run with ${pc.white("--delete --dry-run")} to preview cleanup, or ${pc.white("--delete")} to remove unused files.`
      )
    );
    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Formats a DeleteResult summary for terminal display.
 */
export function formatDeleteReport(res: DeleteResult): string {
  const lines: string[] = [];
  const verb = res.dryRun ? "Would delete" : "Deleted";

  if (res.deleted.length === 0) {
    lines.push(pc.dim("No files matched for deletion."));
    return lines.join("\n");
  }

  lines.push(
    pc.green(
      `✔ ${verb} ${res.deleted.length} file${
        res.deleted.length === 1 ? "" : "s"
      } (${formatBytes(res.freedBytes)} ${res.dryRun ? "reclaimable" : "freed"})`
    )
  );

  for (const file of res.deleted) {
    lines.push(`  ${pc.dim("•")} ${file.path} ${pc.dim(`(${formatBytes(file.size)})`)}`);
  }

  if (res.skippedDynamic.length > 0) {
    lines.push(
      pc.yellow(
        `⚠ Skipped ${res.skippedDynamic.length} potentially dynamic file(s) (pass --force to include).`
      )
    );
  }

  return lines.join("\n");
}

/**
 * Formats GitHub Actions workflow annotations (`--format github`).
 */
export function formatGitHubAnnotations(result: AssetAuditResult): string {
  const lines: string[] = [];

  for (const asset of result.unused) {
    lines.push(
      `::error file=${asset.path}::Unused asset (${formatBytes(asset.size)}) is not referenced in any source file.`
    );
  }

  for (const asset of result.potentiallyDynamic) {
    lines.push(
      `::warning file=${asset.path}::Potentially dynamic asset (${formatBytes(
        asset.size
      )}) matched "${asset.matchedPattern}" in ${asset.matchedInFile}.`
    );
  }

  for (const group of result.duplicates) {
    const paths = group.files.map((f) => f.path).join(", ");
    lines.push(
      `::warning file=${group.files[0]!.path}::Duplicate asset (${formatBytes(
        group.wastedBytes
      )} wasted across: ${paths}).`
    );
  }

  for (const item of result.brokenReferences) {
    lines.push(
      `::error file=${item.file},line=${item.line}::Broken asset reference "${item.reference}" does not exist on disk.`
    );
  }

  for (const asset of result.oversized) {
    lines.push(
      `::warning file=${asset.path}::Oversized asset (${formatBytes(
        asset.size
      )}) exceeds --warn-size threshold of ${result.warnSizeKb} KB.`
    );
  }

  return lines.join("\n");
}
