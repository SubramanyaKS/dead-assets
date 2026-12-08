import { describe, it, expect } from "vitest";
import { extractDynamicPatterns } from "../src/referenceScanner.js";

describe("referenceScanner", () => {
  it("extracts dynamic template literal and string-concat asset patterns", () => {
    const code = `
const icon = \`/icons/\${name}.svg\`;
const banner = "/banners/" + theme + ".webp";
`;
    const patterns = extractDynamicPatterns(code, "src/App.tsx");

    expect(patterns).toEqual([
      {
        pattern: "/icons/${name}.svg",
        file: "src/App.tsx",
        dirHint: "icons",
        extHint: ".svg",
      },
      {
        pattern: '"/banners/" + theme + ".webp"',
        file: "src/App.tsx",
        dirHint: "banners",
        extHint: ".webp",
      },
    ]);
  });
});
