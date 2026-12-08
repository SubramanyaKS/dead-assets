import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditAssets } from "../src/analyzer.js";
import { deleteUnusedAssets } from "../src/cleaner.js";

describe("cleaner", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "dead-assets-cleaner-"));
    mkdirSync(join(tempDir, "public", "icons"), { recursive: true });
    mkdirSync(join(tempDir, "src"), { recursive: true });

    writeFileSync(join(tempDir, "public", "dead.png"), "dead-bytes");
    writeFileSync(join(tempDir, "public", "icons", "dyn.svg"), "<svg/>");
    writeFileSync(
      join(tempDir, "src", "index.ts"),
      "export const icon = (n: string) => `/icons/${n}.svg`;\n"
    );
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("previews deletions in dryRun mode without removing files", () => {
    const audit = auditAssets({ rootDir: tempDir });
    const res = deleteUnusedAssets(audit, { dryRun: true });

    expect(res.dryRun).toBe(true);
    expect(res.deleted.map((f) => f.name)).toEqual(["dead.png"]);
    expect(res.skippedDynamic.map((f) => f.name)).toEqual(["dyn.svg"]);
    expect(existsSync(join(tempDir, "public", "dead.png"))).toBe(true);
  });

  it("deletes confirmed unused files while sparing potentiallyDynamic files", () => {
    const audit = auditAssets({ rootDir: tempDir });
    const res = deleteUnusedAssets(audit);

    expect(res.deleted.map((f) => f.name)).toEqual(["dead.png"]);
    expect(res.freedBytes).toBe(10);
    expect(existsSync(join(tempDir, "public", "dead.png"))).toBe(false);
    expect(existsSync(join(tempDir, "public", "icons", "dyn.svg"))).toBe(true);
  });
});
