import { inApp } from "@bridge/native";

/* ==========================================================================
   A controller drives the dashboard the way the keyboard does: every button
   becomes the key the shell already answers.

     d-pad / left stick   arrow keys, repeating while held
     A  B  X  Y           a  b  x  y
     LB  RB               PageUp / PageDown (top tabs)
     Guide / Start        g (open or close the Guide)
     Back / Select        b (Back)
     View                 the app's own mapping

   One source feeds it: in the app, the app reads the emulator's controllers
   while the dashboard is open and calls window.__xeniaPad(button, down); in a
   browser, the page's own Gamepad API. Never both: in the app WebKit sees the
   same controller, and a quick tap reaching the page twice, a moment apart,
   pressed A twice (a drop-down opened and closed again).
   ========================================================================== */

type Button =
  | "up"
  | "down"
  | "left"
  | "right"
  | "a"
  | "b"
  | "x"
  | "y"
  | "lb"
  | "rb"
  | "guide"
  | "start"
  | "back";

const KEYS: Record<Button, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  a: "a",
  b: "b",
  x: "x",
  y: "y",
  lb: "ArrowLeft",
  rb: "ArrowRight",
  guide: "g",
  start: "g",
  back: "b"
};

const REPEAT_DELAY_MS = 380;
const REPEAT_EVERY_MS = 110;
const STICK = 0.55;

function press(button: Button) {
  // Guide and Start both open or close the Guide overlay. LB / RB change the
  // top tab quickly.
  const x1 = !!document.querySelector(".x1-root");
  const key =
    (button === "lb" || button === "rb") && x1
      ? button === "lb"
        ? "PageUp"
        : "PageDown"
      : KEYS[button];
  // LB / RB change the top tab even with a sub-menu open: leave it first.
  if ((button === "lb" || button === "rb") && !x1) {
    if (document.documentElement.dataset.submenu === "on") press("b");
  }
  const target = (document.activeElement as HTMLElement | null) ?? document.body;
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

type Held = { since: number; last: number };
const held = new Map<Button, Held>();

// A mapping capture owns the controller while it waits for a button. Track
// held buttons without turning them into dashboard key presses, so the press
// that finishes a capture does not also activate the focused row and the
// button must be released before it can navigate again.
let suspended = false;

export function setGamepadSuspended(value: boolean) {
  suspended = value;
}

function update(down: Set<Button>, now: number) {
  for (const button of down) {
    const state = held.get(button);
    if (!state) {
      held.set(button, { since: now, last: now });
      if (!suspended) press(button);
    } else if (suspended) {
      state.since = now;
      state.last = now;
    } else if (
      (button === "up" || button === "down" || button === "left" || button === "right") &&
      now - state.since > REPEAT_DELAY_MS &&
      now - state.last > REPEAT_EVERY_MS
    ) {
      state.last = now;
      press(button);
    }
  }
  for (const button of [...held.keys()]) if (!down.has(button)) held.delete(button);
}

// Buttons the app reports as down, merged into each poll.
const fromApp = new Set<Button>();

function poll() {
  const down = new Set<Button>(fromApp);
  for (const pad of inApp() ? [] : (navigator.getGamepads?.() ?? [])) {
    if (!pad || pad.mapping !== "standard") continue;
    const b = (i: number) => pad.buttons[i]?.pressed === true;
    const [x = 0, y = 0] = pad.axes;
    if (b(12) || y < -STICK) down.add("up");
    if (b(13) || y > STICK) down.add("down");
    if (b(14) || x < -STICK) down.add("left");
    if (b(15) || x > STICK) down.add("right");
    if (b(0)) down.add("a");
    if (b(1)) down.add("b");
    if (b(2)) down.add("x");
    if (b(3)) down.add("y");
    if (b(4)) down.add("lb");
    if (b(5)) down.add("rb");
    if (b(8)) down.add("back");
    if (b(9)) down.add("start");
    if (b(16)) down.add("guide");
  }
  update(down, performance.now());
  window.requestAnimationFrame(poll);
}

let started = false;

export function startGamepad() {
  if (started) return;
  started = true;
  (window as unknown as { __xeniaPad: (button: Button, isDown: boolean) => void }).__xeniaPad = (
    button,
    isDown
  ) => {
    if (!(button in KEYS)) return;
    if (isDown) fromApp.add(button);
    else fromApp.delete(button);
  };
  window.requestAnimationFrame(poll);
}
