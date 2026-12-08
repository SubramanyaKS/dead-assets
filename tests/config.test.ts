import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../src/config.js";

describe("config loader", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "dead-assets-config-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("loads .dead-assets.json when present", () => {
    writeFileSync(
      join(tempDir, ".dead-assets.json"),
      JSON.stringify({
        assetDirs: ["public"],
        warnSizeKb: 250,
        checkBroken: true,
      })
    );

    expect(loadConfig(tempDir)).toEqual({
      assetDirs: ["public"],
      warnSizeKb: 250,
      checkBroken: true,
    });
  });

  it("falls back to package.json#deadAssets when .dead-assets.json is absent", () => {
    writeFileSync(
      join(tempDir, "package.json"),
      JSON.stringify({
        name: "demo",
        deadAssets: { detectDuplicates: true, maxKb: 50 },
      })
    );

    expect(loadConfig(tempDir)).toEqual({ detectDuplicates: true, maxKb: 50 });
  });

  it("returns empty object when no config exists", () => {
    expect(loadConfig(tempDir)).toEqual({});
  });
});
