import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findAssets } from "../src/assetFinder.js";

describe("assetFinder", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "dead-assets-finder-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("discovers assets, skips implicit browser icons, and respects .gitignore", () => {
    mkdirSync(join(tempDir, "public", "images"), { recursive: true });
    mkdirSync(join(tempDir, "node_modules", "pkg"), { recursive: true });
    mkdirSync(join(tempDir, "storybook-static"), { recursive: true });

    writeFileSync(join(tempDir, ".gitignore"), "storybook-static/\n");
    writeFileSync(join(tempDir, "public", "favicon.ico"), "ico");
    writeFileSync(join(tempDir, "public", "images", "hero.png"), "12345");
    writeFileSync(join(tempDir, "node_modules", "pkg", "logo.svg"), "<svg/>");
    writeFileSync(join(tempDir, "storybook-static", "banner.webp"), "webp");

    const assets = findAssets(tempDir);
    expect(assets.map((a) => a.path)).toEqual(["public/images/hero.png"]);
    expect(assets[0]?.size).toBe(5);
  });

  it("restricts discovery to assetDirs and custom ignore patterns", () => {
    mkdirSync(join(tempDir, "public"), { recursive: true });
    mkdirSync(join(tempDir, "docs"), { recursive: true });

    writeFileSync(join(tempDir, "public", "keep.png"), "a");
    writeFileSync(join(tempDir, "public", "skip-me.png"), "b");
    writeFileSync(join(tempDir, "docs", "diagram.svg"), "c");

    const assets = findAssets(tempDir, {
      assetDirs: ["public"],
      ignore: ["skip-me.png"],
    });

    expect(assets.map((a) => a.path)).toEqual(["public/keep.png"]);
  });
});
