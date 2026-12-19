#!/usr/bin/env node
/**
 * Regenerate the dashboard CSS custom properties from design/tokens.json.
 *
 *   node tools/design/generate.mjs
 *   node tools/design/generate.mjs --check
 */
import { readFileSync, writeFileSync } from "node:fs";
import { OUTPUT, renderTokens } from "./tokens.mjs";

const next = renderTokens();
const current = (() => {
  try {
    return readFileSync(OUTPUT, "utf8");
  } catch {
    return "";
  }
})();

if (process.argv.includes("--check")) {
  if (current !== next) {
    console.error("design-tokens.css is stale. Run pnpm run gen:design.");
    process.exit(1);
  }
  console.log("Design tokens: generated CSS is current.");
} else {
  writeFileSync(OUTPUT, next);
  console.log(`Wrote ${OUTPUT}`);
}
