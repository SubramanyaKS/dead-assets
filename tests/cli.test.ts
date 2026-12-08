import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli } from "../src/cli.js";

describe("dead-assets CLI E2E", () => {
  let tempDir: string;
  let logSpy: ReturnType<typeof vi.spyOn>;
  let errSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "dead-assets-cli-"));
    mkdirSync(join(tempDir, "public", "images"), { recursive: true });
    mkdirSync(join(tempDir, "src"), { recursive: true });
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    errSpy.mockRestore();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("exits 0 in --ci mode when all assets are referenced", () => {
    writeFileSync(join(tempDir, "public", "images", "hero.png"), "hero");
    writeFileSync(join(tempDir, "src", "App.tsx"), 'export const img = "/images/hero.png";\n');

    expect(runCli(["--dir", tempDir, "--ci"])).toBe(0);
  });

  it("exits 1 in --ci mode when unused assets exceed --max-kb", () => {
    writeFileSync(join(tempDir, "public", "images", "dead.png"), "x".repeat(2048));
    writeFileSync(join(tempDir, "src", "App.tsx"), "export const x = 1;\n");

    expect(runCli(["--dir", tempDir, "--ci"])).toBe(1);
    expect(runCli(["--dir", tempDir, "--ci", "--max-kb", "1"])).toBe(1);
    expect(runCli(["--dir", tempDir, "--ci", "--max-kb", "5"])).toBe(0);
  });

  it("outputs valid JSON with --json and --duplicates", () => {
    writeFileSync(join(tempDir, "public", "images", "a.png"), "identical");
    writeFileSync(join(tempDir, "public", "images", "b.png"), "identical");
    writeFileSync(join(tempDir, "src", "App.tsx"), 'export const img = "/images/a.png";\n');

    const code = runCli(["--dir", tempDir, "--json", "--duplicates"]);
    expect(code).toBe(0);

    const parsed = JSON.parse(logSpy.mock.calls.map((c: unknown[]) => String(c[0])).join("\n"));
    expect(parsed.unused.map((a: { name: string }) => a.name)).toEqual(["b.png"]);
    expect(parsed.duplicates).toHaveLength(1);
  });

  it("emits GitHub Actions annotations with --format github", () => {
    writeFileSync(join(tempDir, "public", "images", "orphan.webp"), "orphan");
    writeFileSync(join(tempDir, "src", "App.tsx"), "export const x = 1;\n");

    const code = runCli(["--dir", tempDir, "--format", "github"]);
    expect(code).toBe(0);

    const out = logSpy.mock.calls.map((c: unknown[]) => String(c[0])).join("\n");
    expect(out).toContain("::error file=public/images/orphan.webp::Unused asset");
  });

  it("supports --delete --dry-run and actual --delete", () => {
    const deadPath = join(tempDir, "public", "images", "old.png");
    writeFileSync(deadPath, "old-bytes");
    writeFileSync(join(tempDir, "src", "App.tsx"), "export const x = 1;\n");

    expect(runCli(["--dir", tempDir, "--delete", "--dry-run"])).toBe(0);
    expect(existsSync(deadPath)).toBe(true);

    expect(runCli(["--dir", tempDir, "--delete"])).toBe(0);
    expect(existsSync(deadPath)).toBe(false);
  });

  it("reads .dead-assets.json config and fails --ci on broken references", () => {
    writeFileSync(
      join(tempDir, ".dead-assets.json"),
      JSON.stringify({ checkBroken: true, warnSizeKb: 1 })
    );
    writeFileSync(join(tempDir, "public", "images", "heavy.png"), "x".repeat(2048));
    writeFileSync(
      join(tempDir, "src", "App.tsx"),
      `
const a = "/images/heavy.png";
const b = "/images/missing-404.png";
`
    );

    expect(runCli(["--dir", tempDir, "--ci"])).toBe(1);

    const out = logSpy.mock.calls.map((c: unknown[]) => String(c[0])).join("\n");
    expect(out).toContain("Broken Asset References");
    expect(out).toContain("/images/missing-404.png");
    expect(out).toContain("Oversized Assets");
  });
});
