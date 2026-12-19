// Reusable WCAG contrast audit for the x1 dashboard (light + dark).
//
//   node contrast.mjs
//
// Starts its own Vite server + headless Chromium through tests/harness.mjs
// (no dependency on the live :27483 dev server), loads the x1 shell in each
// theme, walks the main routes/states, computes WCAG contrast for every
// visible text element, saves screenshots, and prints the low-contrast
// findings. Raw results go to findings.json next to this file.
//
// Deterministic: fixed viewport (harness default 1280x752), frozen clock,
// reduced motion, explicit "xennative-theme" localStorage value per pass.

import { withBlades } from "./harness.mjs";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = mkdtempSync(join(tmpdir(), "x1-contrast-"));
const SHOTS = join(OUT, "shots");
mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForX1(page, base) {
  for (let i = 0; i < 24; i++) {
    await sleep(5000);
    try {
      if (await page.eval("!!document.querySelector('.x1-root')")) return;
    } catch {}
    if (i === 2 || i === 6 || i === 12) {
      try {
        await page.call("Page.navigate", { url: base + "/" });
      } catch {}
    }
  }
  throw new Error("x1 shell did not render");
}

async function setTheme(page, serverBase, theme) {
  const scheme = theme === "light" ? "light" : "dark";
  await page.media(scheme);
  await page.eval(
    "localStorage.setItem('xennative-theme', '" + theme + "'); document.documentElement.dataset.theme = '" + theme + "';"
  );
  console.log("  [setTheme " + theme + "] navigating " + serverBase + "/");
  await page.call("Page.navigate", { url: serverBase + "/" });
  await waitForX1(page, serverBase);
  await sleep(600);
  const applied = await page.eval("document.documentElement.dataset.theme");
  if (applied !== theme) throw new Error("theme did not apply: " + applied);
}

// ---------------------------------------------------------------------------
// In-page audit. Returns one row per visible element that carries its own
// text (direct text nodes), plus input placeholders.
// ---------------------------------------------------------------------------
const AUDIT_SRC = `(() => {
  const parse = (s) => {
    const m = String(s).match(/rgba?\\(\\s*([\\d.]+)\\s*,\\s*([\\d.]+)\\s*,\\s*([\\d.]+)(?:\\s*,\\s*([\\d.]+))?\\s*\\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const over = (fg, bg) => {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a
    };
  };
  const lum = (c) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const hex = (c) => {
    const h = (v) => Math.round(v).toString(16).padStart(2, "0");
    return "#" + h(c.r) + h(c.g) + h(c.b);
  };
  const chainOf = (el) => {
    const chain = [];
    let n = el;
    while (n && n.nodeType === 1) { chain.push(n); n = n.parentElement; }
    return chain;
  };
  const effectiveBg = (el) => {
    const chain = chainOf(el).reverse();
    let acc = { r: 255, g: 255, b: 255, a: 0 };
    let gradientBg = false;
    for (const node of chain) {
      let cs;
      try { cs = getComputedStyle(node); } catch { continue; }
      const bi = cs.backgroundImage;
      if (bi && bi !== "none" && bi.indexOf("gradient") !== -1) gradientBg = true;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) acc = over(c, acc);
    }
    const theme = document.documentElement.dataset.theme;
    const page = theme === "light" ? { r: 234, g: 234, b: 234, a: 1 } : { r: 8, g: 8, b: 8, a: 1 };
    acc = over(acc, page);
    return { bg: acc, opaque: acc.a >= 0.99, gradientBg };
  };
  const selFor = (el) => {    const parts = [];
    let n = el;
    for (let d = 0; d < 3 && n && n.nodeType === 1; d++) {
      let p = n.tagName.toLowerCase();
      const cls = (n.className && typeof n.className === "string" ? n.className : "").trim().split(/\\s+/).filter(Boolean).slice(0, 3).join(".");
      if (cls) p += "." + cls;
      for (const a of ["data-active", "data-selected", "data-x1-route", "data-x1-guide-tab", "aria-label", "data-destructive", "aria-disabled"]) {
        const v = n.getAttribute && n.getAttribute(a);
        if (v !== null && v !== undefined) p += "[" + a + "=\\"" + String(v).slice(0, 40) + "\\"]";
      }
      parts.unshift(p);
      n = n.parentElement;
    }
    return parts.join(" > ");
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return false;
    return true;
  };
  const rows = [];
  const seen = new Set();
  const els = document.querySelectorAll(".x1-root *");
  for (const el of els) {
    if (el.closest(".x1-backdrop,.x1-scrim,.x1-grain")) continue;
    if (!(el instanceof HTMLElement)) continue;
    let text = "";
    for (const node of el.childNodes) {
      if (node.nodeType === 3) text += node.textContent;
    }
    text = text.replace(/\\s+/g, " ").trim();
    if (!text) continue;
    if (!visible(el)) continue;
    // Skip wrapper duplicates: only the innermost element carrying the text.
    let dup = false;
    for (const child of el.children) {
      if (child.textContent && child.textContent.replace(/\\s+/g, " ").trim() === text) { dup = true; break; }
    }
    if (dup) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    const bi = cs.backgroundImage || "";
    const fill = cs.getPropertyValue("-webkit-text-fill-color") || "";
    const ownGradient = bi.indexOf("gradient") !== -1;
    // Transparent text (color or text-fill) over a background-clip
    // gradient is painted from the gradient, not from the color value: the WCAG
    // math below does not apply. Flag it for eyeball review instead.
    if (!fg || fg.a === 0 || fill === "transparent") {
      rows.push({ selector: selFor(el), text: text.slice(0, 80), kind: "gradient-text",
        fg: "transparent" + (ownGradient ? "(gradient bg)" : "(text fill)"), bg: "n/a", ratio: null, large: false,
        fontSize: cs.fontSize, bold: +cs.fontWeight >= 700,
        ownGradient, artBg: !!el.closest(".x1-hero") });
      continue;
    }
    if (fg.a < 0.05) continue;
    const { bg, gradientBg } = effectiveBg(el);
    // The element paints its own gradient behind the text (avatar chips,
    // hero art layers): the composited page background is not what the eye
    // sees, so a computed ratio would be fiction. Mark for manual review.
    if (ownGradient) {
      rows.push({ selector: selFor(el), text: text.slice(0, 80), kind: "own-gradient-bg",
        fg: hex(fg), bg: "own gradient", ratio: null, large: false,
        fontSize: cs.fontSize, bold: +cs.fontWeight >= 700,
        ownGradient: true, gradientBg: true, artBg: !!el.closest(".x1-hero") });
      continue;
    }
    // Composite semi-transparent text over its background first.
    const fgc = fg.a < 1 ? over(fg, { ...bg, a: 1 }) : fg;
    const rr = ratio({ ...fgc, a: 1 }, { ...bg, a: 1 });
    const sizePx = parseFloat(cs.fontSize) || 16;
    const bold = +cs.fontWeight >= 700 || cs.fontWeight === "bold";
    const large = sizePx >= 24 || (bold && sizePx >= 18.66);
    const key = selFor(el) + "|" + text.slice(0, 40);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ selector: selFor(el), text: text.slice(0, 80), kind: "text",
      fg: hex(fg), bg: hex({ ...bg, a: 1 }),
      fgAlpha: +fg.a.toFixed(2), bgAlpha: +bg.a.toFixed(2),
      ratio: +rr.toFixed(2), large, fontSize: cs.fontSize, bold,
      gradientBg, artBg: !!el.closest(".x1-hero") });
  }
  // Input placeholders (search boxes) carry real UI text too.
  for (const input of document.querySelectorAll(".x1-root input[placeholder]")) {
    if (!(input instanceof HTMLElement) || !visible(input)) continue;
    const cs = getComputedStyle(input, "::placeholder");
    const fg = parse(cs.color);
    if (!fg || fg.a < 0.05) continue;
    const { bg } = effectiveBg(input);
    const fgc = fg.a < 1 ? over(fg, { ...bg, a: 1 }) : fg;
    const rr = ratio({ ...fgc, a: 1 }, { ...bg, a: 1 });
    rows.push({ selector: selFor(input) + "::placeholder", text: input.getAttribute("placeholder").slice(0, 80),
      kind: "placeholder", fg: hex(fg), bg: hex({ ...bg, a: 1 }),
      fgAlpha: +fg.a.toFixed(2), bgAlpha: +bg.a.toFixed(2),
      ratio: +rr.toFixed(2), large: false, fontSize: cs.fontSize, bold: false,
      gradientBg: false, artBg: !!input.closest(".x1-hero") });
  }
  return { theme: document.documentElement.dataset.theme, route: document.querySelector(".x1-root")?.dataset.route, rows };
})()`;

async function auditState(page, theme, state) {
  const data = await page.eval(AUDIT_SRC);
  // Actionable failures: solid text on a computable solid background.
  // Everything painted over game art or an element's own gradient needs an
  // eyeball against the screenshot instead; it is reported separately.
  const fails = [];
  const manual = [];
  for (const r of data.rows) {
    if (r.kind === "gradient-text" || r.kind === "own-gradient-bg" || r.artBg) {
      manual.push(r);
      continue;
    }
    const need = r.large ? 3 : 4.5;
    if (r.ratio < need) fails.push(r);
  }
  return { theme, state, route: data.route, rows: data.rows, fails, manual };
}

const ROUTES = ["display", "audio", "cpu", "controller", "profiles", "system", "advanced", "folders", "notifications", "sponsors", "updates", "about"];
const GUIDE_TABS = ["home", "library", "people", "controllers", "audio", "settings", "power"];

async function clickNav(page, label) {
  await page.eval(
    "(() => { const items = [...document.querySelectorAll('.x1-nav-item')]; const el = items.find((e) => (e.textContent || '').includes('" +
      label +
      "')); el?.click(); })()"
  );
  await sleep(700);
}

const allFindings = [];

await withBlades(async (page, base) => {
  console.log("body start, base=" + JSON.stringify(base));
  await page.call("Page.navigate", { url: base + "/" });
  console.log("initial nav ok");
  await waitForX1(page, base);
  console.log("x1 ready");

  for (const theme of ["light", "dark"]) {
    await setTheme(page, base, theme);
    const shot = async (name) => {
      const buf = await page.screenshot();
      const { writeFileSync } = await import("node:fs");
      writeFileSync(join(SHOTS, theme + "-" + name + ".png"), buf);
    };
    const collect = async (state, opts = {}) => {
      const res = await auditState(page, theme, state);
      allFindings.push(res);
      const n = res.fails.length;
      console.log("[" + theme + "] " + state + " (route=" + res.route + "): " + res.rows.length + " text nodes, " + n + " low-contrast" + (res.manual.length ? ", " + res.manual.length + " manual-check" : ""));
      for (const f of res.fails) {
        console.log(
          "  FAIL r=" + f.ratio + (f.large ? " (large)" : "") +
          " fg=" + f.fg + " bg=" + f.bg + " :: " + f.selector + " :: " + JSON.stringify(f.text) +
          (f.gradientBg ? " [gradient-bg]" : "")
        );
      }
      for (const m of res.manual) {
        if (!opts.verboseManual && allFindings.some((s) => s !== res && s.theme === theme && s.manual.some((x) => x.selector === m.selector && x.text === m.text))) continue;
        console.log(
          "  EYE  kind=" + m.kind + " fg=" + m.fg + " bg=" + m.bg + " :: " + m.selector + " :: " + JSON.stringify(m.text) +
          (m.artBg ? " [art-bg]" : "")
        );
      }
      if (opts.shotOnFail && n > 0) await shot(state);
      return res;
    };
    // Hover an element via real mouse movement so :hover rules apply, then audit.
    const hoverCollect = async (state, selector) => {
      const pt = await page.eval(
        "(() => { const el = document.querySelector('" + selector + "'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()"
      );
      if (!pt) {
        console.log("[" + theme + "] WARN no element for hover: " + selector);
        return;
      }
      await page.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(pt.x), y: Math.round(pt.y) });
      await sleep(400);
      await collect(state);
      await page.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 4, y: 4 });
      await sleep(200);
    };
    // The controller-connected toast fires on mount and auto-dismisses after
    // ~4.2s; poll fast right after a fresh load to catch it for audit.
    const catchToast = async (state) => {
      for (let i = 0; i < 40; i++) {
        try {
          if (await page.eval("!!document.querySelector('.x1-toast')")) {
            await shot(state);
            await collect(state);
            return true;
          }
        } catch {}
        await sleep(200);
      }
      return false;
    };

    // 1. Home (+ focus on the active nav item, + hover states).
    await clickNav(page, "Home");
    await shot("home");
    await collect("home");
    await page.eval('document.querySelector(\'.x1-nav-item[data-active="true"]\')?.focus()');
    await sleep(300);
    await shot("home-nav-focus");
    await collect("home-nav-focus");
    await hoverCollect("home-nav-hover", ".x1-nav-item:not([data-active])");
    await hoverCollect("home-btn-hover", ".x1-hero .x1-btn--primary");

    // 2. Library grid + list.
    await clickNav(page, "My games");
    await shot("library-grid");
    await collect("library-grid");
    const switched = await page.eval(
      "(() => { const btns = [...document.querySelectorAll('.x1-segment button')]; const list = btns[btns.length - 1]; if (list) { list.click(); return true; } return false; })()"
    );
    await sleep(600);
    if (switched) {
      await shot("library-list");
      await collect("library-list");
    }

    // 3. Settings hub (+ card hover).
    await clickNav(page, "Settings");
    await shot("settings-hub");
    await collect("settings-hub");
    await hoverCollect("settings-hub-card-hover", ".x1-setting-card");

    // 4. Every settings detail screen.
    for (const r of ROUTES) {
      await clickNav(page, "Settings");
      const ok = await page.eval(
        '(() => { const el = document.querySelector(\'[data-x1-route="' + r + '"]\'); if (el) { el.click(); return true; } return false; })()'
      );
      await sleep(700);
      if (!ok) {
        console.log("[" + theme + "] WARN no card for route " + r);
        continue;
      }
      await shot("settings-" + r);
      await collect("settings-" + r);
      // Focus the first row to capture the focused-row state too.
      await page.eval("document.querySelector('.x1-settings-row')?.focus()");
      await sleep(300);
      await collect("settings-" + r + "-row-focus");
      if (r === "display") {
        await hoverCollect("settings-display-row-hover", ".x1-settings-row:not([data-active])");
        await hoverCollect("settings-display-segment-hover", ".x1-segment-button:not([data-selected])");
      }
    }

    // 5. Guide overlay, each rail tab.
    await clickNav(page, "Home");
    await page.key("g");
    await sleep(600);
    const guideOpen = await page.eval("!!document.querySelector('[data-x1-guide-panel]')");
    if (guideOpen) {
      for (const tab of GUIDE_TABS) {
        await page.eval(
          '(() => { const el = document.querySelector(\'[data-x1-guide-tab="' + tab + '"]\'); if (el) { el.click(); } })()'
        );
        await sleep(500);
        await shot("guide-" + tab);
        await collect("guide-" + tab);
      }
      // Guide focus state: focus the active tab.
      await page.eval('document.querySelector(\'[data-x1-guide-tab][data-active="true"]\')?.focus()');
      await sleep(300);
      await shot("guide-focus");
      await collect("guide-focus");
      await hoverCollect("guide-tab-hover", ".x1-guide-tab:not([data-active])");
      await hoverCollect("guide-action-hover", ".x1-action");
      await page.key("b");
      await sleep(400);
    } else {
      console.log("[" + theme + "] WARN guide did not open");
    }

    // 6. Toast: fresh load, then fast-poll before the ~4.2s auto-dismiss.
    await page.call("Page.navigate", { url: base + "/" });
    const gotToast = await catchToast("toast");
    if (!gotToast) {
      const toast = await page.eval("!!document.querySelector('.x1-toast')");
      if (toast) {
        await shot("toast");
        await collect("toast");
      } else {
        console.log("[" + theme + "] note: no toast captured; toast colors reviewed statically");
      }
    }
    await waitForX1(page, base);
  }
});

writeFileSync(join(OUT, "findings.json"), JSON.stringify(allFindings, null, 2));
const total = allFindings.reduce((n, s) => n + s.fails.length, 0);
console.log("\\nTOTAL low-contrast findings: " + total);
console.log("Raw JSON: " + join(OUT, "findings.json"));
console.log("Screenshots: " + SHOTS);
process.exit(total ? 1 : 0);
