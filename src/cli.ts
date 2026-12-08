import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { auditAssets } from "./analyzer.js";
import { deleteUnusedAssets } from "./cleaner.js";
import pc from "./colors.js";
import { loadConfig } from "./config.js";
import {
  formatAssetReport,
  formatDeleteReport,
  formatGitHubAnnotations,
  hasBlockingAssetIssues,
} from "./reporter.js";

const VERSION = pkg.version;

const HELP_TEXT = `
${pc.bold(pc.cyan("@subramanyaks/dead-assets"))} v${VERSION} — Detect unused & duplicate static assets in frontend repos

${pc.bold("Usage:")}
  npx @subramanyaks/dead-assets [options]

${pc.bold("Options:")}
  -d, --dir <path>        Project directory to scan (default: ".")
      --assets <dirs>     Comma-separated asset directories (e.g. "public,src/assets")
      --ext <exts>        Comma-separated asset extensions (e.g. ".png,.svg,.webp")
      --ignore <items>    Comma-separated filenames or path substrings to ignore
      --duplicates        Also detect byte-identical duplicate assets via SHA-256
      --check-broken      Flag static asset paths in code that do not exist on disk
      --warn-size <kb>    Warn on assets larger than this size in KB
      --delete            Delete confirmed unused assets (skips potentially dynamic)
      --dry-run           Preview --delete without removing any files
      --force             Include potentially dynamic assets when using --delete
      --ci                Exit with code 1 if unused assets exceed --max-kb
      --max-kb <number>   Allowed unused asset budget in KB for --ci (default: 0)
      --format <type>     Output format: text, json, or github (default: "text")
      --json              Output structured JSON (alias for --format json)
  -v, --version           Show version
  -h, --help              Show this help message
`;

function splitCsv(value: string | boolean | undefined): string[] | undefined {
  if (typeof value !== "string") return undefined;
  const list = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : undefined;
}

export function runCli(argv: string[] = process.argv.slice(2)): number {
  let values: Record<string, string | boolean | undefined>;

  try {
    const parsed = parseArgs({
      args: argv,
      options: {
        dir: { type: "string", short: "d" },
        assets: { type: "string" },
        ext: { type: "string" },
        ignore: { type: "string" },
        duplicates: { type: "boolean", default: false },
        "check-broken": { type: "boolean", default: false },
        "warn-size": { type: "string" },
        delete: { type: "boolean", default: false },
        "dry-run": { type: "boolean", default: false },
        force: { type: "boolean", default: false },
        ci: { type: "boolean", default: false },
        "max-kb": { type: "string" },
        format: { type: "string" },
        json: { type: "boolean", default: false },
        version: { type: "boolean", short: "v", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
      strict: true,
    });
    values = parsed.values;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(pc.red(`Error: ${msg}`));
    console.error(pc.dim("Run `dead-assets --help` for usage."));
    return 1;
  }

  if (values.help) {
    console.log(HELP_TEXT);
    return 0;
  }

  if (values.version) {
    console.log(VERSION);
    return 0;
  }

  const format = values.json
    ? "json"
    : typeof values.format === "string"
      ? values.format.toLowerCase()
      : "text";

  if (format !== "text" && format !== "json" && format !== "github") {
    console.error(
      pc.red(`Error: Invalid --format "${format}". Expected "text", "json", or "github".`)
    );
    return 1;
  }

  const rootDir = resolve(typeof values.dir === "string" ? values.dir : process.cwd());

  let fileConfig;
  try {
    fileConfig = loadConfig(rootDir);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(pc.red(`Error: ${msg}`));
    return 1;
  }

  const maxKb =
    typeof values["max-kb"] === "string"
      ? Number(values["max-kb"])
      : (fileConfig.maxKb ?? 0);
  if (Number.isNaN(maxKb) || maxKb < 0) {
    console.error(pc.red(`Error: --max-kb must be a non-negative number.`));
    return 1;
  }

  const warnSizeKb =
    typeof values["warn-size"] === "string"
      ? Number(values["warn-size"])
      : (fileConfig.warnSizeKb ?? 0);
  if (Number.isNaN(warnSizeKb) || warnSizeKb < 0) {
    console.error(pc.red(`Error: --warn-size must be a non-negative number.`));
    return 1;
  }

  const result = auditAssets({
    rootDir,
    assetDirs: splitCsv(values.assets) ?? fileConfig.assetDirs,
    extensions: splitCsv(values.ext) ?? fileConfig.extensions,
    ignore: splitCsv(values.ignore) ?? fileConfig.ignore,
    ignoreDirs: fileConfig.ignoreDirs,
    respectGitignore: fileConfig.respectGitignore,
    detectDuplicates: Boolean(values.duplicates || fileConfig.detectDuplicates),
    checkBroken: Boolean(values["check-broken"] || fileConfig.checkBroken),
    warnSizeKb,
  });

  if (format === "json") {
    if (values.delete || values["dry-run"]) {
      const deletion = deleteUnusedAssets(result, {
        dryRun: Boolean(values["dry-run"]),
        force: Boolean(values.force),
      });
      console.log(JSON.stringify({ ...result, deletion }, null, 2));
    } else {
      console.log(JSON.stringify(result, null, 2));
    }
  } else if (format === "github") {
    const annotations = formatGitHubAnnotations(result);
    if (annotations) console.log(annotations);
  } else {
    console.log(formatAssetReport(result));
    if (values.delete || values["dry-run"]) {
      const deletion = deleteUnusedAssets(result, {
        dryRun: Boolean(values["dry-run"]),
        force: Boolean(values.force),
      });
      console.log(formatDeleteReport(deletion));
    }
  }

  if (values.ci && hasBlockingAssetIssues(result, maxKb)) {
    return 1;
  }

  return 0;
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return entry.endsWith("cli.js") || entry.endsWith("dead-assets");
  }
}

if (isDirectExecution()) {
  process.exitCode = runCli();
}
