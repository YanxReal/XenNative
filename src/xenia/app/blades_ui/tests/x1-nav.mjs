// Focus/navigation checks for the Xbox One-style shell: the dashboard that is
// mounted, not a hidden legacy DOM.
//
//   node tests/x1-nav.mjs
//
// It uses the same Vite + headless Chromium harness as the smoke tests, with
// the mock native state from src/mock.ts.

import { withBlades } from "./harness.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const KEY_CODES = {
  Tab: 9,
  ArrowUp: 38,
  ArrowDown: 40,
  ArrowLeft: 37,
  ArrowRight: 39,
  Enter: 13,
  Escape: 27
};

/** A real keyboard event (isTrusted), unlike page.key()'s simplified one. */
async function trusted(page, name, shift = false) {
  const base = {
    key: name,
    code: name,
    windowsVirtualKeyCode: KEY_CODES[name] ?? name.toUpperCase().charCodeAt(0),
    nativeVirtualKeyCode: KEY_CODES[name] ?? 0,
    modifiers: shift ? 8 : 0
  };
  await page.call("Input.dispatchKeyEvent", { type: "keyDown", ...base, ...(name.length === 1 ? { text: name } : {}) });
  await page.call("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  await sleep(170);
}

const active = (page) =>
  page.eval(`(() => {
    const e = document.activeElement;
    return {
      tag: e?.tagName,
      cls: typeof e?.className === "string" ? e.className : "",
      route: e?.getAttribute?.("data-x1-route"),
      tab: e?.getAttribute?.("data-x1-guide-tab"),
      text: e?.textContent?.trim().replace(/\\s+/g, " ").slice(0, 48)
    };
  })()`);

async function pad(page, name) {
  await page.eval(`window.__xeniaPad?.(${JSON.stringify(name)}, true)`);
  await sleep(160);
  await page.eval(`window.__xeniaPad?.(${JSON.stringify(name)}, false)`);
  await sleep(260);
}

let failed = 0;
function check(condition, label, value) {
  console.log(`${condition ? "ok  " : "FAIL"} ${label}${value ? ` :: ${JSON.stringify(value)}` : ""}`);
  if (!condition) failed++;
}

await withBlades(async (page, base) => {
  await page.call("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.call("Page.navigate", { url: base + "/" });

  // Vite's first page in a fresh harness can take a while to prepare its
  // dependencies; retry the load once or twice before giving up.
  for (let i = 0; i < 12; i++) {
    await sleep(5000);
    try {
      if (await page.eval("!!document.querySelector('.x1-root')")) break;
    } catch {
      // The document is still being replaced.
    }
    if (i === 2 || i === 6) await page.call("Page.navigate", { url: base + "/" });
    if (i === 11) throw new Error("the x1 shell did not render");
  }
  await sleep(600);

  let a = await active(page);
  check(a.cls.includes("x1") || a.tag === "BODY", "home renders", a);

  const themeBefore = await page.eval("document.documentElement.dataset.theme");
  await trusted(page, "y");
  await sleep(400);
  const themeAfter = await page.eval("document.documentElement.dataset.theme");
  check(themeBefore !== themeAfter, "Y toggles day/night", { before: themeBefore, after: themeAfter });

  const homeGlyph = await page.eval(`(() => {
    const g = document.querySelector('.x1-hero .x1-btn .x1-pad-glyph');
    const p = g?.closest('.x1-btn');
    if (!g || !p) return null;
    const a = g.getBoundingClientRect();
    const b = p.getBoundingClientRect();
    return Math.abs((a.top + a.height / 2) - (b.top + b.height / 2));
  })()`);
  check(homeGlyph !== null && homeGlyph <= 1.5, "hero A glyph is vertically centred", homeGlyph);

  const legendGlyph = await page.eval(`(() => {
    const g = document.querySelector('.x1-pad-legend .x1-pad-glyph');
    const p = g?.parentElement;
    if (!g || !p) return null;
    const a = g.getBoundingClientRect();
    const b = p.getBoundingClientRect();
    return Math.abs((a.top + a.height / 2) - (b.top + b.height / 2));
  })()`);
  check(legendGlyph !== null && legendGlyph <= 1.5, "pad legend glyph is vertically centred", legendGlyph);

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  a = await active(page);
  check(a.route === "display" || a.cls.includes("x1-nav-item"), "settings focus starts on the first card", a);

  await pad(page, "up");
  a = await active(page);
  check(
    a.tag === "A" && a.text === "Sponsor on GitHub",
    "pad Up reaches the support card from the first settings card",
    a
  );
  await pad(page, "right");
  a = await active(page);
  check(a.tag === "A" && a.text === "Support on Patreon", "pad Right moves to Patreon", a);
  await pad(page, "right");
  a = await active(page);
  check(a.tag === "A" && a.text === "Join the Discord", "pad Right moves to the Discord invite", a);
  await pad(page, "left");
  a = await active(page);
  check(a.tag === "A" && a.text === "Support on Patreon", "pad Left returns to Patreon", a);
  await pad(page, "left");
  a = await active(page);
  check(a.tag === "A" && a.text === "Sponsor on GitHub", "pad Left returns to GitHub Sponsors", a);
  await pad(page, "down");
  a = await active(page);
  check(a.route === "display", "pad Down returns to the settings cards", a);

  await page.eval(`document.querySelector('[data-x1-route="about"]')?.click()`);
  await sleep(800);
  await pad(page, "up");
  a = await active(page);
  check(a.tag === "A" && a.text === "Sponsor on GitHub", "pad Up reaches support from the first About row", a);
  await pad(page, "down");
  a = await active(page);
  check(
    a.cls.includes("x1-settings-row") && /Contributors/.test(a.text ?? ""),
    "pad Down returns to the Contributors row above Sponsors",
    a
  );
  await pad(page, "down");
  a = await active(page);
  check(
    a.cls.includes("x1-settings-row") && /Sponsors/.test(a.text ?? ""),
    "the Sponsors row sits above Xenia Canary",
    a
  );
  await pad(page, "down");
  a = await active(page);
  check(
    a.cls.includes("x1-settings-row") && /Xenia Canary/.test(a.text ?? ""),
    "the Contributors and Sponsors rows sit above Xenia Canary",
    a
  );
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);

  await page.eval(`document.querySelector('[data-x1-route="display"]')?.click()`);
  await sleep(500);
  a = await active(page);
  check(a.cls.includes("x1-settings-row") || a.cls.includes("x1-back"), "display opens on its first row", a);

  const glyphDelta = await page.eval(`(() => {
    const g = document.querySelector('.x1-settings-row[data-active="true"] .x1-pad-glyph');
    const row = g?.closest('.x1-settings-row');
    if (!g || !row) return null;
    const a = g.getBoundingClientRect();
    const b = row.getBoundingClientRect();
    return Math.abs((a.top + a.height / 2) - (b.top + b.height / 2));
  })()`);
  check(glyphDelta !== null && glyphDelta <= 1.5, "settings A glyph is vertically centred", glyphDelta);

  await page.key("b");
  await sleep(500);
  a = await active(page);
  check(a.route === "display", "Back returns to the Display card", a);

  await page.key("Enter");
  await sleep(500);
  a = await active(page);
  check(a.cls.includes("x1-settings-row") || a.cls.includes("x1-back"), "Enter reopens Display", a);
  await page.key("b");
  await sleep(300);

  await page.key("g");
  await sleep(500);
  a = await active(page);
  check(a.cls.includes("x1-action") || a.cls.includes("x1-guide-tab"), "Guide opens", a);

  await page.key("ArrowUp");
  await sleep(300);
  a = await active(page);
  check(a.tab === "home" || a.cls.includes("x1-guide-tab"), "Guide Up reaches the rail", a);

  await page.key("ArrowDown");
  await page.key("ArrowDown");
  await sleep(300);
  a = await active(page);
  const selectedAfterDown = await page.eval(
    `document.querySelector('[data-x1-guide-tab][data-active="true"]')?.getAttribute('data-x1-guide-tab')`
  );
  check(
    a.tab === "people" && selectedAfterDown === "people",
    "Guide Down moves on the rail and selects its tab",
    { a, selectedAfterDown }
  );

  await page.key("ArrowRight");
  await sleep(400);
  a = await active(page);
  check(
    a.cls.includes("x1-action") && !a.tab,
    "Guide Right moves from the rail into the right pane",
    a
  );

  const firstAction = a.text;
  await page.key("ArrowDown");
  await sleep(300);
  a = await active(page);
  check(
    a.cls.includes("x1-action") && a.text !== firstAction,
    "Guide Down moves inside the right pane",
    a
  );

  const rememberedAction = a.text;
  await page.key("ArrowLeft");
  await sleep(300);
  a = await active(page);
  check(
    a.tab === "people" && a.cls.includes("x1-guide-tab"),
    "Guide Left returns focus to the active rail tab",
    a
  );

  await page.key("ArrowRight");
  await sleep(300);
  a = await active(page);
  check(
    a.cls.includes("x1-action") && a.text === rememberedAction,
    "Guide Right returns to the last focused right-pane action",
    { a, rememberedAction }
  );

  await page.key("PageDown");
  await sleep(400);
  a = await active(page);
  let selected = await page.eval(
    `document.querySelector('[data-x1-guide-tab][data-active="true"]')?.getAttribute('data-x1-guide-tab')`
  );
  check(
    a.cls.includes("x1-action") && !a.tab && selected === "controllers",
    "Guide RB switches tab and keeps focus in the right pane",
    { a, selected }
  );

  await page.key("ArrowUp");
  await sleep(300);
  a = await active(page);
  check(a.tab === "controllers", "Guide Up from the right pane reaches the rail", a);

  await page.key("PageUp");
  await sleep(400);
  a = await active(page);
  selected = await page.eval(
    `document.querySelector('[data-x1-guide-tab][data-active="true"]')?.getAttribute('data-x1-guide-tab')`
  );
  check(
    a.tab === "people" && selected === "people",
    "Guide LB switches tab from the rail and keeps focus on it",
    { a, selected }
  );

  await page.key("a");
  await sleep(350);
  a = await active(page);
  check(a.cls.includes("x1-action"), "Guide A on the rail enters the right pane", a);

  await page.key("b");
  await sleep(300);

  // Start is the pad's Guide button; Back is B. The pad poll reads the held
  // set on a frame, so keep each button down across at least one frame.
  await page.eval(`window.__xeniaPad?.("start", true)`);
  await sleep(300);
  await page.eval(`window.__xeniaPad?.("start", false)`);
  await sleep(400);
  check(
    await page.eval("!!document.querySelector('[data-x1-guide-panel]')"),
    "pad Start opens the Guide"
  );
  await page.eval(`window.__xeniaPad?.("back", true)`);
  await sleep(300);
  await page.eval(`window.__xeniaPad?.("back", false)`);
  await sleep(400);
  check(
    !(await page.eval("!!document.querySelector('[data-x1-guide-panel]')")),
    "pad Back closes the Guide"
  );

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="My games"]')?.click()`);
  await sleep(500);
  const search = await page.eval(`(() => {
    const i = document.querySelector('.x1-search input');
    return i ? { focus: i.hasAttribute("data-x1-focus"), cls: i.className } : null;
  })()`);
  check(!!search?.focus && !search.cls.includes("x1-text-input"), "library search is one search pill", search);

  await page.eval(`document.querySelector('.x1-search input')?.focus()`);
  await page.eval(`window.__xeniaPad?.("down", true)`);
  await sleep(250);
  await page.eval(`window.__xeniaPad?.("down", false)`);
  await sleep(300);
  check(
    !(await page.eval(`document.activeElement?.matches('.x1-search input') === true`)),
    "pad Down leaves the library search field"
  );

  const before = await page.eval(`document.querySelector('.x1-sort-select select')?.selectedIndex ?? -1`);
  await page.eval(`document.querySelector('.x1-sort-select select')?.focus()`);
  await page.eval(`window.__xeniaPad?.("right", true)`);
  await sleep(250);
  await page.eval(`window.__xeniaPad?.("right", false)`);
  await sleep(300);
  const after = await page.eval(`document.querySelector('.x1-sort-select select')?.selectedIndex ?? -1`);
  check(after > before, "pad Right changes the sort select", { before, after });
  await page.eval(`document.querySelector('.x1-sort-select select')?.focus()`);
  await page.eval(`window.__xeniaPad?.("down", true)`);
  await sleep(250);
  await page.eval(`window.__xeniaPad?.("down", false)`);
  await sleep(300);
  check(
    !(await page.eval(`document.activeElement?.matches('.x1-sort-select select') === true`)),
    "pad Down leaves the sort select"
  );

  const gearCount = await page.eval(`document.querySelectorAll('.x1-game-settings').length`);
  check(gearCount > 0, "library games expose game settings", gearCount);
  await page.eval(`document.querySelector('.x1-game-settings')?.click()`);
  for (let i = 0; i < 20; i++) {
    if ((await page.eval(`document.querySelector('.x1-page')?.getAttribute('data-route')`)) === "game") break;
    await sleep(150);
  }
  await sleep(400);
  let gameSettings = await page.eval(`({
    route: document.querySelector('.x1-page')?.getAttribute('data-route'),
    title: document.querySelector('.x1-page-title')?.textContent,
    cards: document.querySelectorAll('.x1-game-card').length,
    tabs: document.querySelectorAll('.x1-game-tab').length,
    note: document.querySelector('.x1-game-settings-note')?.textContent
  })`);
  check(
    gameSettings.route === "game" &&
      !!gameSettings.title &&
      gameSettings.cards > 0 &&
      gameSettings.tabs >= 5 &&
      !!gameSettings.note,
    "game settings opens with grouped setting cards",
    gameSettings
  );

  let consoleCard = false;
  let consoleOverride = null;
  for (let i = 0; i < 12; i++) {
    const state = await page.eval(`(() => {
      const card = [...document.querySelectorAll('.x1-game-card')].find((c) =>
        /console resolution/i.test(c.querySelector('h3')?.textContent ?? '')
      );
      card?.querySelectorAll('.x1-game-scope-button')[1]?.click();
      return {
        found: !!card,
        overridden: card?.getAttribute('data-overridden') === 'true',
        selected: card?.querySelector('.x1-select select')?.value ?? '',
        options: card?.querySelectorAll('.x1-select option').length ?? 0,
        note: document.querySelector('.x1-game-settings-note')?.textContent
      };
    })()`);
    consoleCard ||= state.found;
    consoleOverride = state;
    if (state.overridden) break;
    await sleep(250);
  }
  check(
    consoleCard && consoleOverride?.overridden && consoleOverride.options >= 2 && !!consoleOverride.selected,
    "console resolution can be set for one game",
    consoleOverride
  );
  await page.eval(`(() => {
    const card = [...document.querySelectorAll('.x1-game-card')].find((c) =>
      /console resolution/i.test(c.querySelector('h3')?.textContent ?? '')
    );
    card?.querySelectorAll('.x1-game-scope-button')[0]?.click();
  })()`);
  await sleep(500);

  let added = 0;
  let gameOverride = null;
  for (let i = 0; i < 12; i++) {
    added = await page.eval(`(() => {
      const card = [...document.querySelectorAll('.x1-game-card')].find(
        (c) => (c.querySelector('h3')?.textContent ?? '').trim().toLowerCase() === 'internal resolution'
      );
      const buttons = card ? [...card.querySelectorAll('.x1-game-scope-button')] : [];
      buttons[1]?.click();
      return buttons.length;
    })()`);
    await sleep(250);
    gameOverride = await page.eval(`({
      cards: document.querySelectorAll('.x1-game-card[data-overridden="true"]').length,
      note: document.querySelector('.x1-game-settings-note')?.textContent
    })`);
    if (gameOverride.cards > 0) break;
  }
  check(
    added === 2 && gameOverride.cards > 0,
    "choosing this game creates an override card",
    gameOverride
  );

  await page.eval(`(() => {
    const card = [...document.querySelectorAll('.x1-game-card')].find(
      (c) => (c.querySelector('h3')?.textContent ?? '').trim().toLowerCase() === 'internal resolution'
    );
    card?.querySelectorAll('.x1-game-scope-button')[0]?.click();
  })()`);
  await sleep(600);
  const gameReset = await page.eval(`document.querySelectorAll('.x1-game-card[data-overridden="true"]').length`);
  check(gameReset === 0, "choosing global removes the game override", gameReset);

  await page.eval(`document.querySelector('.x1-back')?.click()`);
  await sleep(500);

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  const hubCards = await page.eval(
    `[...document.querySelectorAll('.x1-setting-card b')].map((e) => e.textContent)`
  );
  check(
    !hubCards.includes("Audio & music") && !hubCards.includes("Advanced"),
    "settings hub has no separate audio/advanced cards",
    hubCards
  );
  await page.eval(`document.querySelector('[data-x1-route="display"]')?.click()`);
  await sleep(600);
  await page.eval(`[...document.querySelectorAll('.x1-settings-row')].find((r) => /volume/i.test(r.textContent))?.click()`);
  await sleep(500);
  const hasRange = await page.eval(`(() => {
    const r = document.querySelector('input[type="range"]');
    if (!r) return false;
    r.focus();
    return true;
  })()`);
  if (hasRange) {
    const rangeBefore = await page.eval(`document.querySelector('input[type="range"]')?.value ?? null`);
    await page.eval(`document.querySelector('input[type="range"]')?.focus()`);
    await page.eval(`window.__xeniaPad?.("left", true)`);
    await sleep(250);
    await page.eval(`window.__xeniaPad?.("left", false)`);
    await sleep(300);
    const rangeAfter = await page.eval(`document.querySelector('input[type="range"]')?.value ?? null`);
    check(
      Number(rangeAfter) < Number(rangeBefore),
      "pad Left lowers a range slider",
      { before: rangeBefore, after: rangeAfter }
    );
    await page.eval(`document.querySelector('input[type="range"]')?.focus()`);
    await page.eval(`window.__xeniaPad?.("down", true)`);
    await sleep(250);
    await page.eval(`window.__xeniaPad?.("down", false)`);
    await sleep(300);
    check(
      !(await page.eval(`document.activeElement?.matches('input[type="range"]') === true`)),
      "pad Down leaves a range slider"
    );
  } else {
    check(false, "a range slider is present in Display & sound");
  }

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  await page.eval(`document.querySelector('[data-x1-route="cpu"]')?.click()`);
  await sleep(500);
  await page.eval(`[...document.querySelectorAll('.x1-settings-row')].find((r) => /all settings/i.test(r.textContent))?.click()`);
  await sleep(600);
  const advancedSearch = await page.eval(`(() => {
    const i = document.querySelector('.x1-search input');
    return i ? i.hasAttribute('data-x1-focus') : null;
  })()`);
  check(advancedSearch === true, "advanced search is in the focus graph", advancedSearch);

  // The controller must keep the focused control clear of the fixed top bar
  // and pad legend, and finish the page scroll at the last control.
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="My games"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    if (await page.eval(`document.querySelector('.x1-page')?.getAttribute('data-route') === 'library'`)) break;
    await sleep(150);
  }
  await page.eval(`document.querySelector('.x1-segment button:last-child')?.click()`);
  for (let i = 0; i < 20; i++) {
    if (await page.eval(`document.querySelectorAll('.x1-library-row').length > 0`)) break;
    await sleep(150);
  }
  await sleep(300);

  const bounds = () =>
    page.eval(`(() => {
      const el = document.activeElement;
      const bar = document.querySelector('.x1-topbar')?.getBoundingClientRect();
      const legend = document.querySelector('.x1-pad-legend')?.getBoundingClientRect();
      const sc = document.querySelector('.x1-scroll');
      const r = el?.getBoundingClientRect();
      return r ? {
        cls: typeof el.className === 'string' ? el.className : '',
        top: r.top, bottom: r.bottom,
        bar: bar ? bar.bottom : 0,
        legend: legend ? legend.top : innerHeight,
        scrollTop: sc ? sc.scrollTop : 0,
        max: sc ? sc.scrollHeight - sc.clientHeight : 0
      } : null;
    })()`);
  const inSafeArea = (b) => b && b.top >= b.bar + 9 && b.bottom <= b.legend - 9;

  await page.eval(`(() => {
    const rows = [...document.querySelectorAll('.x1-library-row')];
    const sc = document.querySelector('.x1-scroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
    rows[rows.length - 2]?.focus({ preventScroll: true });
  })()`);
  await sleep(300);
  await page.eval(`window.__xeniaPad?.("down", true)`);
  await sleep(250);
  await page.eval(`window.__xeniaPad?.("down", false)`);
  await sleep(400);
  const lastRow = await bounds();
  check(
    lastRow?.cls.includes("x1-library-row") && inSafeArea(lastRow),
    "last row is revealed above the pad legend",
    lastRow
  );

  const beforeBump = lastRow?.scrollTop ?? 0;
  await page.eval(`window.__xeniaPad?.("down", true)`);
  await sleep(250);
  await page.eval(`window.__xeniaPad?.("down", false)`);
  await sleep(400);
  const bumped = await bounds();
  check(
    (bumped?.scrollTop ?? 0) > beforeBump || (bumped?.scrollTop ?? 0) >= (bumped?.max ?? 0) - 1,
    "pad Down finishes the page scroll at the last row",
    { before: beforeBump, after: bumped?.scrollTop, max: bumped?.max }
  );

  await page.eval(`(() => {
    const rows = [...document.querySelectorAll('.x1-library-row')];
    const sc = document.querySelector('.x1-scroll');
    if (sc) sc.scrollTop = 350;
    rows[1]?.focus({ preventScroll: true });
  })()`);
  await sleep(300);
  await page.eval(`window.__xeniaPad?.("up", true)`);
  await sleep(250);
  await page.eval(`window.__xeniaPad?.("up", false)`);
  await sleep(400);
  const above = await bounds();
  check(
    above?.cls.includes("x1-library-row") && inSafeArea(above),
    "a row revealed from above clears the top bar",
    above
  );

  // Keyboard: Tab and the D-pad keys must leave native controls instead of
  // stranding focus there. Text fields keep Left/Right for the caret.
  await page.eval(`document.querySelector('.x1-search input')?.focus()`);
  await sleep(200);
  await trusted(page, "ArrowDown");
  let kb = await active(page);
  check(kb.tag !== "INPUT", "keyboard Down leaves the library search field", kb);

  await page.eval(`document.querySelector('.x1-search input')?.focus()`);
  await sleep(200);
  await trusted(page, "Tab");
  kb = await active(page);
  check(kb.tag !== "INPUT", "Tab moves out of the library search field", kb);
  await trusted(page, "Tab", true);
  kb = await active(page);
  check(kb.tag === "INPUT", "Shift+Tab returns to the library search field", kb);

  await page.eval(`document.querySelector('.x1-sort-select select')?.focus()`);
  await sleep(200);
  const sortBefore = await page.eval(`document.querySelector('.x1-sort-select select')?.value`);
  await trusted(page, "ArrowRight");
  const sortAfter = await page.eval(`document.querySelector('.x1-sort-select select')?.value`);
  check(sortAfter !== sortBefore, "keyboard Right changes the sort select", { before: sortBefore, after: sortAfter });
  await trusted(page, "ArrowDown");
  kb = await active(page);
  check(kb.tag !== "SELECT", "keyboard Down leaves the sort select", kb);

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  await page.eval(`document.querySelector('[data-x1-route="display"]')?.click()`);
  await sleep(600);
  await page.eval(`[...document.querySelectorAll('.x1-settings-row')].find((r) => /volume/i.test(r.textContent))?.click()`);
  await sleep(400);
  const rangeBefore = await page.eval(`document.querySelector('input[type="range"]')?.value`);
  await page.eval(`document.querySelector('input[type="range"]')?.focus()`);
  await sleep(200);
  await trusted(page, "ArrowLeft");
  const rangeAfter = await page.eval(`document.querySelector('input[type="range"]')?.value`);
  check(Number(rangeAfter) < Number(rangeBefore), "keyboard Left lowers a range slider", { before: rangeBefore, after: rangeAfter });
  await trusted(page, "ArrowDown");
  check(
    !(await page.eval(`document.activeElement?.matches('input[type="range"]') === true`)),
    "keyboard Down leaves a range slider"
  );

  const stops = new Set();
  for (let i = 0; i < 12; i++) {
    await trusted(page, "Tab");
    const b = await active(page);
    stops.add(`${b.tag}|${b.cls}|${b.text}`);
  }
  check(stops.size === 12, "Tab reaches twelve different controls", stops.size);

  // The Guide's Audio settings action opens the merged Display & sound page
  // on the Volume row, not a separate Audio blade.
  await trusted(page, "g");
  await sleep(500);
  await page.eval(`document.querySelector('[data-x1-guide-tab="audio"]')?.click()`);
  await sleep(400);
  await page.eval(`[...document.querySelectorAll('[data-x1-guide-panel] .x1-action')].find((e) => /settings/i.test(e.textContent))?.click()`);
  await sleep(800);
  const guideJump = await page.eval(`({
    route: document.querySelector('.x1-page')?.getAttribute('data-route'),
    active: document.querySelector('.x1-settings-row[data-active="true"]')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 20)
  })`);
  check(
    guideJump.route === "display" && /volume/i.test(guideJump.active ?? ""),
    "Guide audio settings lands on Volume in Display & sound",
    guideJump
  );

  // The player's picture must render as an image when the profile has one.
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(600);
  check(
    await page.eval(`!!document.querySelector('.x1-avatar img')`),
    "the profile avatar renders its picture"
  );

  // The row's ring needs room; two pixels of side padding clipped it.
  const ringRoom = await page.eval(`(() => {
    const row = document.querySelector('.x1-row');
    const tile = row?.querySelector('.x1-tile');
    if (!row || !tile) return null;
    const r = row.getBoundingClientRect();
    const t = tile.getBoundingClientRect();
    return Math.round(t.left - r.left);
  })()`);
  check(ringRoom !== null && ringRoom >= 8, "the first Home tile clears the row clip", ringRoom);

  // Many downloaded gamer pictures must stay square and scroll inside a
  // dialog that fits the window, in a collection from the downloaded library.
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  await page.eval(`document.querySelector('[data-x1-route="profiles"]')?.click()`);
  await sleep(600);
  const pictureMock = await page.eval(`window.__xeniaMockState?.()`);
  pictureMock.gamerPictures = { ...pictureMock.gamerPictures, status: "ready", pictures: 30, titles: 1 };
  const pictureIndex = JSON.stringify([
    {
      id: "585708D7",
      name: "Mock Title",
      pictures: Array.from({ length: 30 }, (_, index) => (index + 1).toString(16).padStart(24, "0"))
    }
  ]);
  await page.eval(`(() => {
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input.url;
      if (url === "/data/gamer_pictures.json") {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(${pictureIndex}) });
      }
      return realFetch(input, init);
    };
    window.__xeniaReceive(${JSON.stringify(JSON.stringify(pictureMock))});
  })()`);
  await sleep(300);
  await page.eval(`[...document.querySelectorAll('.x1-settings-row')].find(r => /picture/i.test(r.textContent) && !/gamer pictures/i.test(r.textContent))?.click()`);
  await sleep(400);
  await page.eval(`document.querySelector('.x1-settings-pane .x1-btn--green')?.click()`);
  await sleep(600);
  const gallery = await page.eval(`(() => {
    const g = document.querySelector('.x1-picture-grid');
    const modal = document.querySelector('.x1-modal');
    if (!g || !modal) return null;
    const tiles = [...g.querySelectorAll('.x1-picture')].slice(0, 10).map((e) => {
      const r = e.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    return {
      count: g.querySelectorAll('.x1-picture').length,
      square: tiles.every((t) => Math.abs(t.w - t.h) <= 1 && t.w >= 56),
      gap: getComputedStyle(g).gap,
      tabs: document.querySelector('.x1-picture-tabs')?.textContent ?? "",
      modalHeight: Math.round(modal.getBoundingClientRect().height),
      viewport: innerHeight
    };
  })()`);
  check(
    gallery &&
      gallery.count === 30 &&
      gallery.square &&
      gallery.tabs === "Mock Title" &&
      gallery.modalHeight <= gallery.viewport,
    "many downloaded gamer pictures stay square inside the dialog",
    gallery
  );

  // Per-game settings while a title is running: live settings apply without
  // restarting, startup-only settings show the restart note/bar instead.
  await page.eval(`document.querySelector('.x1-modal-layer')?.click()`);
  await sleep(400);
  const runningMock = await page.eval(`window.__xeniaMockState?.()`);
  runningMock.titleOpen = true;
  runningMock.titleName = "Just Cause 2";
  runningMock.gameConfig = null;
  await page.eval(`window.__xeniaReceive(${JSON.stringify(JSON.stringify(runningMock))})`);
  await sleep(500);
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="My games"]')?.click()`);
  await sleep(600);
  await page.eval(`(() => {
    const cell = [...document.querySelectorAll('.x1-game-cell, .x1-game-row-cell')].find((c) =>
      /Just Cause 2/.test(c.textContent ?? "")
    );
    cell?.querySelector('.x1-game-settings')?.click();
  })()`);
  for (let i = 0; i < 20; i++) {
    if ((await page.eval(`document.querySelector('.x1-page')?.getAttribute('data-route')`)) === "game") break;
    await sleep(150);
  }
  await sleep(400);
  const initialGameNote = await page.eval(`document.querySelector('.x1-game-settings-note')?.textContent ?? ""`);
  check(
    /Changes apply immediately while this game is running\./.test(initialGameNote),
    "running game settings say live changes apply immediately",
    initialGameNote
  );
  await page.eval(`(() => {
    const tab = [...document.querySelectorAll('.x1-game-tab')].find((b) =>
      (b.textContent ?? "").trim() === "Sound"
    );
    tab?.click();
  })()`);
  await sleep(400);
  await page.eval(`(() => {
    const card = [...document.querySelectorAll('.x1-game-card')].find((c) =>
      /volume/i.test(c.querySelector('h3')?.textContent ?? "")
    );
    card?.querySelectorAll('.x1-game-scope-button')[1]?.click();
  })()`);
  await sleep(600);
  const liveState = await page.eval(`({
    note: document.querySelector('.x1-game-settings-note')?.textContent ?? "",
    restartBar: !!document.querySelector('.x1-restart-bar')
  })`);
  check(
    /Changes apply immediately while this game is running\./.test(liveState.note) &&
      !liveState.restartBar,
    "a live per-game change applies without asking for a restart",
    liveState
  );
  await page.eval(`(() => {
    const tab = [...document.querySelectorAll('.x1-game-tab')].find((b) =>
      (b.textContent ?? "").trim() === "Resolution"
    );
    tab?.click();
  })()`);
  await sleep(400);
  await page.eval(`(() => {
    const card = [...document.querySelectorAll('.x1-game-card')].find((c) =>
      /internal resolution/i.test(c.querySelector('h3')?.textContent ?? "")
    );
    card?.querySelectorAll('.x1-game-scope-button')[1]?.click();
  })()`);
  await sleep(700);
  const restartState = await page.eval(`({
    note: document.querySelector('.x1-game-settings-note')?.textContent ?? "",
    restartBar: document.querySelector('.x1-restart-bar')?.textContent ?? "",
    cardNote: [...document.querySelectorAll('.x1-game-card')].find((c) =>
      /internal resolution/i.test(c.querySelector('h3')?.textContent ?? "")
    )?.querySelector('.x1-game-card-note')?.textContent ?? ""
  })`);
  check(
    /Changes apply when you restart the game\./.test(restartState.note) &&
      /Restart the game to apply your changes/.test(restartState.restartBar) &&
      /Changes apply when you restart the game\./.test(restartState.cardNote),
    "a startup-only per-game change offers a game restart, not an app restart",
    restartState
  );
  await page.eval(`(() => {
    const card = [...document.querySelectorAll('.x1-game-card')].find((c) =>
      /internal resolution/i.test(c.querySelector('h3')?.textContent ?? "")
    );
    card?.querySelectorAll('.x1-game-scope-button')[0]?.click();
  })()`);
  await sleep(700);
  const reverted = await page.eval(`({
    note: document.querySelector('.x1-game-settings-note')?.textContent ?? "",
    restartBar: !!document.querySelector('.x1-restart-bar')
  })`);
  check(
    /Changes apply immediately while this game is running\./.test(reverted.note) &&
      !reverted.restartBar,
    "reverting the startup-only change clears the restart prompt",
    reverted
  );

  // Native requiresRestart drives the shell bar and the settings rows across
  // every screen, including settings outside the static NEXT_LAUNCH fallback.
  const nativeRestartMock = await page.eval(`window.__xeniaMockState?.()`);
  nativeRestartMock.gameConfig = null;
  nativeRestartMock.cvars.log_level.changed = true;
  delete nativeRestartMock.cvars.log_level.requiresRestart;
  await page.eval(`window.__xeniaReceive(${JSON.stringify(JSON.stringify(nativeRestartMock))})`);
  await sleep(400);
  check(
    !(await page.eval(`!!document.querySelector('.x1-restart-bar')`)),
    "a live setting without the native restart flag does not show the bar"
  );
  nativeRestartMock.cvars.log_level.requiresRestart = true;
  nativeRestartMock.cvars.show_fps.changed = true;
  nativeRestartMock.cvars.show_fps.requiresRestart = true;
  await page.eval(`window.__xeniaReceive(${JSON.stringify(JSON.stringify(nativeRestartMock))})`);
  await sleep(400);
  const nativeRestartBar = await page.eval(
    `document.querySelector('.x1-restart-bar')?.textContent ?? ""`
  );
  check(
    /Restart the game to apply your changes/.test(nativeRestartBar),
    "native requiresRestart shows the restart bar across the UI",
    nativeRestartBar
  );
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  await page.eval(`document.querySelector('[data-x1-route="display"]')?.click()`);
  await sleep(500);
  await page.eval(
    `[...document.querySelectorAll('.x1-settings-row')].find((r) => /FPS counter/i.test(r.textContent ?? ""))?.click()`
  );
  await sleep(400);
  const nativeRowNote = await page.eval(
    `document.querySelector('.x1-settings-pane .x1-setting-detail-text')?.textContent ?? ""`
  );
  check(
    /Takes effect when you next start a game\./.test(nativeRowNote),
    "native requiresRestart marks the setting row as next launch",
    nativeRowNote
  );

  // Color-vision palettes keep a real focus accent and selection tint in both
  // themes, and Home's dark hero keeps a light focus rim in the light theme.
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(400);
  for (const [theme, palette, expected] of [
    ["light", "red-green", "rgb(0, 90, 156)"],
    ["light", "blue-yellow", "rgb(129, 52, 93)"],
    ["dark", "red-green", "rgb(142, 203, 255)"],
    ["dark", "blue-yellow", "rgb(255, 176, 207)"]
  ]) {
    const ring = await page.eval(`(() => {
      document.documentElement.dataset.theme = '${theme}';
      document.documentElement.dataset.colorVision = '${palette}';
      const el = document.querySelector('.x1-tile');
      el?.focus();
      const art = el?.querySelector('.x1-tile-art') ?? el;
      const cs = art ? getComputedStyle(art) : null;
      const root = getComputedStyle(document.querySelector('.x1-root'));
      return {
        shadow: cs?.boxShadow ?? '',
        accent: root.getPropertyValue('--x1-focus').trim(),
        selection: root.getPropertyValue('--x1-selection').trim()
      };
    })()`);
    check(
      ring.shadow.includes(expected),
      `color vision ${palette} keeps the ${theme} focus rim on its accent`,
      ring
    );
  }
  const heroRing = await page.eval(`(() => {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.dataset.colorVision = 'off';
    const el = document.querySelector('.x1-hero .x1-btn');
    el?.focus();
    return el ? getComputedStyle(el).boxShadow : '';
  })()`);
  check(
    heroRing.startsWith("rgb(255, 255, 255)"),
    "Home hero controls keep a light focus rim in the light theme",
    heroRing
  );
});

console.log(failed ? `\n${failed} x1 navigation check(s) failed` : "\nall x1 navigation checks passed");
process.exit(failed ? 1 : 0);
