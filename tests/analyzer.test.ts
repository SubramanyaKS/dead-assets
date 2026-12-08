import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditAssets } from "../src/analyzer.js";

describe("analyzer", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "dead-assets-analyzer-"));
    mkdirSync(join(tempDir, "public", "images"), { recursive: true });
    mkdirSync(join(tempDir, "public", "icons"), { recursive: true });
    mkdirSync(join(tempDir, "src"), { recursive: true });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("classifies used, unused (sorted largest-first), potentiallyDynamic, and SHA-256 duplicates", () => {
    writeFileSync(join(tempDir, "public", "images", "used-hero.png"), "hero-bytes");
    writeFileSync(join(tempDir, "public", "images", "dup-hero.png"), "hero-bytes"); // byte-identical duplicate!
    writeFileSync(join(tempDir, "public", "images", "big-unused.webp"), "x".repeat(500));
    writeFileSync(join(tempDir, "public", "icons", "sun.svg"), "<svg/>");

    writeFileSync(
      join(tempDir, "src", "App.tsx"),
      `
import hero from "/images/used-hero.png";
export const getIcon = (name: string) => \`/icons/\${name}.svg\`;
`
    );

    const result = auditAssets({ rootDir: tempDir, detectDuplicates: true });

    expect(result.used.map((a) => a.path)).toEqual(["public/images/used-hero.png"]);
    expect(result.unused.map((a) => a.path)).toEqual([
      "public/images/big-unused.webp",
      "public/images/dup-hero.png",
    ]);
    expect(result.potentiallyDynamic.map((a) => a.path)).toEqual(["public/icons/sun.svg"]);
    expect(result.totalUnusedBytes).toBe(510);

    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.files.map((f) => f.path)).toEqual([
      "public/images/dup-hero.png",
      "public/images/used-hero.png",
    ]);
    expect(result.totalDuplicateWastedBytes).toBe(10);
  });

  it("detects broken local asset references and oversized assets", () => {
    writeFileSync(join(tempDir, "public", "images", "valid.png"), "ok");
    writeFileSync(join(tempDir, "public", "images", "huge.webp"), "x".repeat(3072)); // 3 KB
    writeFileSync(
      join(tempDir, "src", "Page.tsx"),
      `
const ok = "/images/valid.png";
const big = "/images/huge.webp";
const remote = "https://cdn.example.com/nope.png";
const missingRoot = "/images/does-not-exist.png";
const missingRel = "./missing-local.svg";
`
    );

    const result = auditAssets({
      rootDir: tempDir,
      checkBroken: true,
      warnSizeKb: 2,
    });

    expect(result.brokenReferences).toEqual([
      { reference: "/images/does-not-exist.png", file: "src/Page.tsx", line: 5 },
      { reference: "./missing-local.svg", file: "src/Page.tsx", line: 6 },
    ]);
    expect(result.oversized.map((a) => a.path)).toEqual(["public/images/huge.webp"]);
  });
});
