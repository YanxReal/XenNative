// Per-player device assignment and capture isolation checks for the Button
// mapping screen.
//
//   node tests/mapping-lab.mjs
//
// Each Player remembers the device assigned to its slot (controller or
// keyboard); choosing a Player only changes the view and never reassigns or
// resets settings. While a binding waits for input, only the selected device
// may finish it and the UI stays responsive to mouse and keyboard.

import { withBlades } from "./harness.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let failed = 0;
function check(condition, label, value) {
  console.log(`${condition ? "ok  " : "FAIL"} ${label}${value ? ` :: ${JSON.stringify(value)}` : ""}`);
  if (!condition) failed++;
}

await withBlades(async (page, base) => {
  await page.call("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.call("Page.navigate", { url: base + "/" });
  for (let i = 0; i < 12; i++) {
    await sleep(1500);
    try {
      if (await page.eval("!!document.querySelector('.x1-root')")) break;
    } catch {
      // The document is still being replaced.
    }
    if (i === 11) throw new Error("the x1 shell did not render");
  }
  await sleep(500);

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Settings"]')?.click()`);
  await sleep(500);
  const hub = await page.eval(`({
    controllerCards: document.querySelectorAll('[data-x1-route="controller"]').length,
    mappingCards: document.querySelectorAll('[data-x1-route="mapping"]').length,
    experimental: document.querySelectorAll('.x1-setting-exp, [data-experimental]').length,
    title: document.querySelector('[data-x1-route="controller"] b')?.textContent
  })`);
  check(
    hub.controllerCards === 1 &&
      hub.mappingCards === 0 &&
      hub.experimental === 0 &&
      hub.title === "Controllers & input",
    "Settings hub has one Controllers & input card",
    hub
  );
  await page.eval(`document.querySelector('[data-x1-route="controller"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    if ((await page.eval(`document.querySelector('.x1-page')?.getAttribute('data-route')`)) === "controller") break;
    await sleep(150);
  }
  await sleep(1200);

  const tabs = await page.eval(`[...document.querySelectorAll('.x1-lab-tab')].map((b) => b.textContent)`);
  check(
    tabs.length === 2 && tabs[0] === "Button mapping" && tabs[1] === "Advanced",
    "the separate Keyboard tab is gone",
    tabs
  );
  const screen = await page.eval(`({
    route: document.querySelector('.x1-page')?.getAttribute('data-route'),
    title: document.querySelector('.x1-page-title')?.textContent,
    exp: document.querySelectorAll('.x1-lab-exp').length,
    focused: document.activeElement?.textContent?.trim()
  })`);
  check(
    screen.route === "controller" &&
      screen.title === "Controllers & input" &&
      screen.exp === 0 &&
      screen.focused === "Button mapping",
    "Controller screen replaces the old page without the experimental badge",
    screen
  );

  await page.key("Tab");
  const tabFocus = await page.eval(`document.activeElement?.textContent?.trim()`);
  check(tabFocus === "Advanced", "Tab moves to the Advanced tab", tabFocus);
  await page.eval(`document.querySelector('.x1-lab-tab')?.focus()`);
  await page.key("ArrowDown");
  const rowFocus = await page.eval(`({
    cls: typeof document.activeElement?.className === "string" ? document.activeElement.className : "",
    text: document.activeElement?.textContent?.trim().slice(0, 48)
  })`);
  check(
    rowFocus.cls.includes("x1-lab-row") || rowFocus.cls.includes("x1-lab-key-row"),
    "D-pad Down moves from the tabs to the mapping rows",
    rowFocus
  );

  const state = () =>
    page.eval(`(() => {
      const lab = document.querySelector('.x1-lab');
      const deviceSelect = document.querySelector('.x1-lab-selector:first-child select');
      const playerSelect = document.querySelector('.x1-lab-selector--player select');
      const keyboardSelect = document.querySelector('.x1-lab-selector--keyboard select');
      const keyRows = [...document.querySelectorAll('.x1-lab-key-row')];
      return {
        route: document.querySelector('.x1-page')?.dataset.route,
        tab: document.querySelector('.x1-lab-tab[data-active="true"]')?.textContent,
        device: deviceSelect?.value,
        deviceOptions: [...(deviceSelect?.options ?? [])].map((o) => o.value),
        player: playerSelect?.value,
        keyboardVisible: !!keyboardSelect,
        keyboardMode: keyboardSelect?.value ?? null,
        keyboardOptions: [...(keyboardSelect?.options ?? [])].map((o) => o.value),
        keyboardLabels: [...(keyboardSelect?.options ?? [])].map((o) => o.textContent),
        capturing: lab?.dataset.capturing ?? null,
        captureRows: [...document.querySelectorAll('[data-capturing="true"]')]
          .filter((e) => !e.classList.contains('x1-lab') && !e.classList.contains('x1-lab-pad-foot'))
          .map((e) => e.dataset.output ?? e.querySelector('.x1-lab-badge')?.textContent),
        cancel: !!document.querySelector('[data-x1-capture-cancel]'),
        aKey: keyRows
          .find((r) => r.querySelector('.x1-lab-badge')?.textContent === 'A')?.textContent ?? null,
        keyRows: keyRows.length,
        keyRowsDisabled: keyRows.length > 0 && keyRows.every((r) => r.disabled),
        hint: document.querySelector('.x1-lab-keyboard-panel .x1-lab-hint')?.textContent ?? null,
        rows: document.querySelectorAll('.x1-lab-row').length,
        padHead: document.querySelector('.x1-lab-pad-head')?.textContent ?? null
      };
    })()`);

  const selectValue = async (selector, value) => {
    await page.eval(`(() => {
      const s = document.querySelector(${JSON.stringify(selector)});
      if (!s) return;
      s.value = ${JSON.stringify(value)};
      s.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(450);
  };
  const clickKey = async (badge) => {
    await page.eval(
      `[...document.querySelectorAll('.x1-lab-key-row')].find((r) => r.querySelector('.x1-lab-badge')?.textContent === ${JSON.stringify(badge)})?.click()`
    );
    await sleep(300);
  };
  const clickRow = async (output) => {
    await page.eval(
      `[...document.querySelectorAll('.x1-lab-row')].find((r) => r.dataset.output === ${JSON.stringify(output)})?.click()`
    );
    await sleep(300);
  };
  const clickTab = async (label) => {
    await page.eval(
      `[...document.querySelectorAll('.x1-lab-tab')].find((b) => b.textContent === ${JSON.stringify(label)})?.click()`
    );
    await sleep(400);
  };

  const DEVICE = ".x1-lab-selector:first-child select";
  const PLAYER = ".x1-lab-selector--player select";
  const KEYBOARD = ".x1-lab-selector--keyboard select";

  // Player 1 starts with the connected controller. Controller mode shows
  // Off/Passthrough for the keyboard, never On.
  let s = await state();
  check(
    s.player === "0" &&
      s.device === "controller:0" &&
      s.rows === 17 &&
      s.keyboardVisible &&
      s.keyboardMode === "0" &&
      JSON.stringify(s.keyboardOptions) === JSON.stringify(["0", "2"]) &&
      JSON.stringify(s.keyboardLabels) === JSON.stringify(["Off", "Passthrough"]),
    "Player 1 shows its controller and controller mode hides keyboard On",
    s
  );

  // Player 2 has no device yet; selecting it does not move Player 1's
  // controller or reset anything.
  await selectValue(PLAYER, "1");
  s = await state();
  check(
    s.player === "1" &&
      s.device === "none" &&
      s.deviceOptions.includes("none") &&
      s.rows === 0 &&
      !s.keyboardVisible,
    "Player 2 starts empty and selecting it does not reassign Player 1",
    s
  );

  // Assign Keyboard to Player 2; Off disables mapping until On.
  await selectValue(DEVICE, "keyboard");
  s = await state();
  check(
    s.device === "keyboard" &&
      s.keyboardVisible &&
      s.keyboardMode === "0" &&
      JSON.stringify(s.keyboardOptions) === JSON.stringify(["0", "1"]) &&
      JSON.stringify(s.keyboardLabels) === JSON.stringify(["Off", "On"]) &&
      s.keyRows === 25 &&
      s.keyRowsDisabled &&
      /Turn Keyboard On/.test(s.hint ?? ""),
    "Player 2 keyboard starts Off with mapping disabled",
    s
  );
  await clickKey("A");
  s = await state();
  check(s.capturing === null, "a disabled keyboard row cannot start capture", s);

  await selectValue(KEYBOARD, "1");
  s = await state();
  check(s.keyboardMode === "1" && !s.keyRowsDisabled, "Keyboard On enables the key bindings", s);
  const beforeKey = s.aKey;

  await clickKey("A");
  s = await state();
  check(s.capturing === "true" && s.captureRows.includes("A"), "keyboard row starts capture", s);

  await page.eval(`window.__xeniaPad && window.__xeniaPad('b', true)`);
  await sleep(300);
  await page.eval(`window.__xeniaPad && window.__xeniaPad('b', false)`);
  await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', keyCode: 88, bubbles: true, cancelable: true }))`);
  await sleep(300);
  s = await state();
  check(
    s.capturing === "true" && s.captureRows.includes("A"),
    "keyboard capture ignores controller and synthetic key events",
    s
  );

  await clickKey("B");
  s = await state();
  check(
    s.capturing === "true" && s.captureRows.includes("B"),
    "mouse clicks still switch the keyboard capture row",
    s
  );

  await page.eval(`document.querySelector('[data-x1-capture-cancel]')?.click()`);
  await sleep(300);
  s = await state();
  check(
    s.capturing === null && !s.cancel && s.aKey === beforeKey,
    "mouse Cancel ends a keyboard capture without changing the binding",
    s
  );

  await clickKey("A");
  await page.key("Escape");
  await sleep(300);
  s = await state();
  check(
    s.capturing === null && s.aKey === beforeKey,
    "Escape ends a keyboard capture without changing the binding",
    s
  );

  await clickKey("A");
  await page.key("b");
  await sleep(400);
  s = await state();
  check(
    s.capturing === null && /B$/.test((s.aKey ?? "").trim()),
    "a real keyboard key finishes a keyboard capture",
    s
  );

  // Turning keyboard mode off cancels an armed keyboard capture and disables
  // the rows again.
  await clickKey("A");
  await selectValue(KEYBOARD, "0");
  s = await state();
  check(
    s.capturing === null && s.keyRowsDisabled,
    "turning keyboard mode Off cancels capture and disables mapping",
    s
  );
  await selectValue(KEYBOARD, "1");
  s = await state();
  check(!s.keyRowsDisabled, "turning keyboard mode back On re-enables mapping", s);

  // Selecting Player 1 shows its controller again without touching Player 2's
  // keyboard; selecting Player 2 restores Keyboard and its edited bindings.
  await selectValue(PLAYER, "0");
  s = await state();
  check(
    s.player === "0" &&
      s.device === "controller:0" &&
      s.rows === 17 &&
      !s.keyboardVisible,
    "selecting Player 1 restores its controller and hides keyboard On",
    s
  );
  await selectValue(PLAYER, "1");
  s = await state();
  check(
    s.player === "1" &&
      s.device === "keyboard" &&
      s.keyboardVisible &&
      s.keyboardMode === "1" &&
      JSON.stringify(s.keyboardOptions) === JSON.stringify(["0", "1"]) &&
      !s.keyRowsDisabled &&
      /B$/.test((s.aKey ?? "").trim()),
    "selecting Player 2 restores Keyboard and its settings",
    s
  );

  // Controller mode offers Off/Passthrough; Keyboard mode keeps Off/On.
  await selectValue(KEYBOARD, "0");
  await selectValue(PLAYER, "0");
  s = await state();
  check(
    s.device === "controller:0" &&
      s.keyboardVisible &&
      s.keyboardMode === "0" &&
      JSON.stringify(s.keyboardOptions) === JSON.stringify(["0", "2"]),
    "controller mode shows Off and Passthrough without On",
    s
  );
  await selectValue(KEYBOARD, "2");
  s = await state();
  check(s.keyboardMode === "2", "Passthrough can be selected in controller mode", s);
  await selectValue(PLAYER, "1");
  s = await state();
  check(
    s.device === "keyboard" &&
      s.keyboardMode === "2" &&
      JSON.stringify(s.keyboardOptions) === JSON.stringify(["0", "1", "2"]) &&
      s.keyRowsDisabled &&
      /Turn Keyboard On/.test(s.hint ?? ""),
    "Passthrough keeps mapping disabled in Keyboard mode",
    s
  );
  await selectValue(KEYBOARD, "1");
  s = await state();
  check(
    s.keyboardMode === "1" &&
      JSON.stringify(s.keyboardOptions) === JSON.stringify(["0", "1"]) &&
      !s.keyRowsDisabled,
    "Keyboard On returns to Off/On and enables mapping",
    s
  );
  await selectValue(PLAYER, "0");
  s = await state();
  check(
    s.device === "controller:0" && !s.keyboardVisible,
    "keyboard On stays hidden while a controller player is selected",
    s
  );

  // Controller capture: the mapper ignores keyboard and synthetic pad presses
  // as binding input while the UI stays responsive.
  await clickRow("a");
  s = await state();
  check(s.capturing === "true" && s.captureRows.includes("a"), "controller row starts capture", s);

  await page.eval(`window.__xeniaPad && window.__xeniaPad('a', true)`);
  await sleep(300);
  await page.eval(`window.__xeniaPad && window.__xeniaPad('a', false)`);
  await page.key("x");
  await sleep(300);
  s = await state();
  check(
    s.route === "controller" &&
      s.tab === "Button mapping" &&
      s.capturing === "true" &&
      s.captureRows.includes("a"),
    "controller capture ignores keyboard and synthetic pad binding input",
    s
  );

  await page.key("Escape");
  await sleep(300);
  s = await state();
  check(s.capturing === null && !s.cancel, "Escape cancels a controller capture", s);

  await clickRow("a");
  await clickRow("b");
  s = await state();
  check(
    s.capturing === "true" && s.captureRows.includes("b"),
    "mouse clicks still switch the controller capture row",
    s
  );
  await page.eval(`document.querySelector('[data-x1-capture-cancel]')?.click()`);
  await sleep(300);
  s = await state();
  check(s.capturing === null && !s.cancel, "mouse Cancel ends a controller capture", s);

  // Changing Player cancels an armed capture and shows that player's device.
  await clickRow("a");
  await selectValue(PLAYER, "1");
  s = await state();
  check(
    s.capturing === null && s.player === "1" && s.device === "keyboard",
    "changing Player cancels the capture and shows Player 2's keyboard",
    s
  );
  await selectValue(PLAYER, "0");

  // Advanced tab: assigning Player 1's controller to Player 2 swaps it with
  // Player 2's keyboard, keeping one device per player.
  await clickTab("Advanced");
  s = await state();
  check(s.tab === "Advanced" && !s.keyboardVisible, "Advanced opens with controller mode", s);
  const hotkeyDetails = await page.eval(
    `[...document.querySelectorAll('.x1-lab-hotkey small')].map((e) => e.textContent)`
  );
  check(
    hotkeyDetails.includes("During a game") &&
      hotkeyDetails.includes("On the home screen"),
    "Advanced hotkeys show when each hotkey works",
    hotkeyDetails
  );
  const kinectPanel = await page.eval(`(() => {
    const section = document.querySelector('#lab-kinect');
    if (!section) return null;
    const testButton = [...section.querySelectorAll('button')].find((b) =>
      /tilt motor/i.test(b.textContent ?? "")
    );
    return {
      title: section.querySelector('h2')?.textContent ?? "",
      description: section.querySelector('.x1-lab-kinect-status p')?.textContent ?? "",
      hasStatus: Boolean(section.querySelector('.x1-lab-kinect-status small')),
      testDisabled: testButton ? testButton.disabled : null,
      microphoneInside: Boolean(section.querySelector('#lab-microphone, select[aria-label="Microphone input"]')),
      microphoneOutside: Boolean(document.querySelector('#lab-microphone select[aria-label="Microphone input"]')),
      sections: document.querySelectorAll('#lab-kinect').length
    };
  })()`);
  check(
    kinectPanel?.title === "Kinect" &&
      /Xbox 360 Kinect/.test(kinectPanel.description) &&
      !kinectPanel.hasStatus &&
      kinectPanel.testDisabled === false &&
      !kinectPanel.microphoneInside &&
      kinectPanel.microphoneOutside &&
      kinectPanel.sections === 1,
    "Advanced shows Kinect description, an enabled tilt test, and the microphone picker below",
    kinectPanel
  );
  await page.eval(
    `[...document.querySelectorAll('.x1-lab-assign-button')].find((b) => b.textContent.includes('Player 2'))?.click()`
  );
  await sleep(600);
  s = await state();
  check(
    s.player === "1" && s.device === "controller:1",
    "assigning the controller to Player 2 moves the view with it",
    s
  );
  await clickTab("Button mapping");
  s = await state();
  check(
    s.rows === 17 && /Player 2/.test(s.padHead ?? ""),
    "Button mapping shows the controller on Player 2",
    s
  );
  await selectValue(PLAYER, "0");
  s = await state();
  check(
    s.player === "0" &&
      s.device === "keyboard" &&
      s.keyboardMode === "1" &&
      !s.keyRowsDisabled &&
      /B$/.test((s.aKey ?? "").trim()),
    "Player 1 now owns the keyboard and its settings",
    s
  );

  // Changing Player 2's Device from controller to Keyboard moves the
  // controller to the free Player 1 slot and returns the keyboard to Player 2.
  await selectValue(PLAYER, "1");
  await selectValue(DEVICE, "keyboard");
  s = await state();
  check(
    s.player === "1" &&
      s.device === "keyboard" &&
      s.keyboardMode === "1" &&
      !s.keyRowsDisabled &&
      /B$/.test((s.aKey ?? "").trim()),
    "choosing Keyboard for Player 2 moves the controller away and keeps keyboard settings",
    s
  );
  await selectValue(PLAYER, "0");
  s = await state();
  check(
    s.player === "0" && s.device === "controller:0" && s.rows === 17,
    "Player 1 recovers the moved controller",
    s
  );
  await selectValue(PLAYER, "2");
  s = await state();
  check(
    s.player === "2" && s.device === "none" && s.deviceOptions.includes("none"),
    "an unassigned Player shows no device",
    s
  );

  // Native menu hashes and the Guide open the same Controller screen.
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(500);
  await page.eval(`window.location.hash = "#controller/hotkeys"`);
  await sleep(700);
  s = await state();
  check(
    s.route === "controller" && s.tab === "Advanced",
    "#controller/hotkeys opens Controller Advanced",
    s
  );
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(500);
  await page.eval(`window.location.hash = "#controller"`);
  await sleep(700);
  s = await state();
  check(
    s.route === "controller" && s.tab === "Button mapping",
    "#controller opens the Controller screen",
    s
  );
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(500);
  await page.eval(`window.location.hash = "#mapping"`);
  await sleep(700);
  s = await state();
  check(s.route === "controller", "#mapping remains a legacy alias", s);
  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(500);
  await page.eval(`window.location.hash = "#graphics"`);
  await sleep(700);
  const graphicsRoute = await page.eval(`document.querySelector('.x1-page')?.getAttribute('data-route')`);
  check(graphicsRoute === "display", "#graphics opens Display & sound", graphicsRoute);

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(500);
  await page.eval(`document.querySelector('.x1-status')?.click()`);
  await sleep(600);
  s = await state();
  check(s.route === "controller", "the top status button opens the Controller screen", s);

  await page.eval(`document.querySelector('.x1-nav-item[aria-label="Home"]')?.click()`);
  await sleep(500);
  await page.eval(`window.__x1SetGuide?.(true)`);
  await sleep(400);
  await page.eval(`document.querySelector('[data-x1-guide-tab="controllers"]')?.click()`);
  await sleep(300);
  await page.eval(
    `[...document.querySelectorAll('[data-x1-guide-panel] .x1-action')].find((e) => /Controller settings/i.test(e.textContent))?.click()`
  );
  await sleep(700);
  s = await state();
  check(s.route === "controller", "the Guide Controller settings action opens the Controller screen", s);

  // Four connected controllers + Keyboard On: the keyboard takes the player
  // slot and the controller attached to that slot becomes unassigned.
  const four = await page.eval(`window.__xeniaMockState?.()`);
  const outputs = four.rebind.outputs;
  four.controllers = [0, 1, 2, 3].map((slot) => ({
    slot,
    present: true,
    kind: "Xbox",
    name: `Xbox Controller ${slot + 1}`,
    rumble: true,
    outputs
  }));
  four.rebind = {
    ...four.rebind,
    slot: 0,
    name: four.controllers[0].name,
    capturing: "",
    capturingSlot: -1,
    outputs
  };
  four.cvars.keyboard_mode.value = 0;
  four.cvars.keyboard_user_index.value = 0;
  await page.eval(`window.__xeniaReceive(${JSON.stringify(JSON.stringify(four))})`);
  await sleep(600);
  s = await state();
  check(
    s.route === "controller" && s.player === "0" && s.device === "controller:0",
    "four controllers start assigned to the four players",
    s
  );

  await selectValue(DEVICE, "keyboard");
  s = await state();
  const shadowedOption = await page.eval(`(() => {
    const s = document.querySelector('.x1-lab-selector:first-child select');
    return [...s.options].map((o) => ({ value: o.value, text: o.textContent }))
      .find((o) => o.value === "controller:0")?.text ?? null;
  })()`);
  check(
    s.device === "keyboard" &&
      s.keyboardMode === "1" &&
      !s.keyRowsDisabled &&
      /KeyboardPlayer 1/.test(s.padHead ?? "") &&
      /Unassigned/.test(shadowedOption ?? ""),
    "Keyboard takes Player 1 and its controller becomes unassigned",
    { s, shadowedOption }
  );

  await selectValue(PLAYER, "1");
  s = await state();
  check(
    s.player === "1" && s.device === "controller:1" && s.rows === 17,
    "the other three controllers keep their players",
    s
  );

  // Advanced lists the shadowed controller as Unassigned with no selected
  // player; choosing Player 1 gives it back to the controller.
  await selectValue(PLAYER, "0");
  await clickTab("Advanced");
  const advancedDevices = await page.eval(`[...document.querySelectorAll('.x1-lab-device')].map((row) => ({
    text: row.querySelector('small')?.textContent ?? "",
    selected: [...row.querySelectorAll('.x1-lab-assign-button[data-selected="true"]')]
      .map((b) => b.textContent)
  }))`);
  check(
    advancedDevices.length === 4 &&
      /Unassigned/.test(advancedDevices[0].text) &&
      advancedDevices[0].selected.length === 0 &&
      advancedDevices[1].selected.includes("Player 2"),
    "Advanced shows the controller as Unassigned while Keyboard owns its slot",
    advancedDevices
  );
  await page.eval(
    `[...document.querySelectorAll('.x1-lab-device')][0]?.querySelector('.x1-lab-assign-button')?.click()`
  );
  await sleep(500);
  s = await state();
  check(
    s.device === "controller:0" && s.keyboardMode === "0",
    "assigning the unassigned controller to Player 1 turns keyboard Off",
    s
  );
});

if (failed) {
  console.error(`\n${failed} mapping isolation check(s) failed.`);
  process.exit(1);
}
