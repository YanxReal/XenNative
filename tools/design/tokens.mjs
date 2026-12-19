/**
 * The one source of XenNative visual tokens.
 *
 * design/tokens.json is the source of truth; this module renders it to the
 * CSS custom properties the dashboard imports. tools/design/generate.mjs
 * writes the file and `make check` fails when it is stale.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const ROOT = resolve(import.meta.dirname, "../..");
export const TOKENS = resolve(ROOT, "design/tokens.json");
export const OUTPUT = resolve(
  ROOT,
  "src/xenia/app/blades_ui/src/styles/design-tokens.css"
);

const kebab = (value) =>
  value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function flatten(value, prefix, out) {
  for (const [key, entry] of Object.entries(value)) {
    const name = prefix ? `${prefix}-${kebab(key)}` : kebab(key);
    if (entry && typeof entry === "object") flatten(entry, name, out);
    else out.push([name, String(entry)]);
  }
}

export function renderTokens(tokens = JSON.parse(readFileSync(TOKENS, "utf8"))) {
  const entries = [];
  flatten(tokens, "xn", entries);
  return [
    "/* Generated from design/tokens.json by tools/design/generate.mjs. */",
    "/* Do not edit by hand: run pnpm run gen:design. */",
    ":root {",
    ...entries.map(([name, value]) => `  --${name}: ${value};`),
    "}",
    ""
  ].join("\n");
}
