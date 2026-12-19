import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  OUTPUT,
  TOKENS,
  renderTokens
} from "../../../../../tools/design/tokens.mjs";

test("design tokens render every source value", () => {
  const tokens = JSON.parse(readFileSync(TOKENS, "utf8"));
  const css = renderTokens(tokens);
  assert.match(css, /--xn-color-bg: #101010;/);
  assert.match(css, /--xn-color-controller-a: #5fbf46;/);
  assert.match(css, /--xn-radius-md: 12px;/);
  assert.match(css, /--xn-motion-ease: cubic-bezier/);
});

test("the committed CSS is generated from tokens.json", () => {
  assert.equal(readFileSync(OUTPUT, "utf8"), renderTokens());
});
