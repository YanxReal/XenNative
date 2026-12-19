import { useEffect, useRef, useState, type ReactNode } from "react";
import { send, useNative, type NativeState, type RecentTitle } from "@bridge/native";
import { formatNumber, formatTime, t, useLanguage } from "@app/i18n";
import { isDashboardKey } from "@app/ui/keys";
import { setPreference } from "@app/ui/preferences";
import { setGamepadSuspended } from "@app/ui/gamepad";
import { loadSounds, playSound, switchSound } from "@app/ui/sound";
import { useX1, type X1GuideTab, type X1Route } from "./store";
import { NEXT_LAUNCH } from "./meta";
import { X1Dialog, X1PadLegend, X1Toast } from "./ui";
import { HomeScreen } from "./home";
import { GuideOverlay } from "./guide";
import { LibraryScreen } from "./library";
import { GameSettingsScreen } from "./game-settings";
import { SettingsHub } from "./hub";
import { AdvancedScreen, AudioScreen, CpuScreen, DisplayScreen, SystemScreen } from "./settings";
import { MappingScreen } from "@controller/mapping-lab";
import { ProfilesScreen } from "./profiles";
import { FoldersScreen } from "./folders";
import { NotificationsScreen } from "./notifications";
import { SponsorsScreen } from "./sponsors";
import { UpdatesScreen } from "./updates";
import { AboutScreen } from "./about";
import { AchievementsScreen } from "./achievements";
import { InstalledContentScreen } from "./installed-content";
import { LocalNetworkOffer } from "./local-network-offer";
import { FirstRunMediaOffer, FirstRunMediaProgress } from "./first-run";
import {
  IconController,
  IconHome,
  IconLibrary,
  IconSettings,
  IconUser,
  IconXbox
} from "./icons";

/* ==========================================================================
   The Xbox One-style dashboard shell.

   One state store (Zustand), one set of new screens, one focus graph. This is
   the only dashboard the app mounts.
   ========================================================================== */

type Direction = "up" | "down" | "left" | "right";

const FOCUS = "[data-x1-focus]";

function focusables(scope: ParentNode = document) {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUS)).filter((element) => {
    if (element.hasAttribute("disabled")) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

/** The pad legend floats over the bottom-right of the page. The Guide has
    its own footer instead, so it is not a factor there. */
function legendTop(container: DOMRect): number | null {
  const legend = document.querySelector<HTMLElement>(".x1-pad-legend");
  if (!legend || getComputedStyle(legend).display === "none") return null;
  const box = legend.getBoundingClientRect();
  if (box.left >= container.right || box.right <= container.left) return null;
  return box.top;
}

/** The visible part of one scroll container. The page scrolls under the
    fixed top bar and the pad legend; the Guide has no top bar over it. */
function scrollBounds(node: HTMLElement) {
  const box = node.getBoundingClientRect();
  let top = box.top + 12;
  let bottom = box.bottom - 12;
  if (node.classList.contains("x1-scroll")) {
    const topbar = document.querySelector<HTMLElement>("[data-x1-topbar]");
    top = (topbar?.getBoundingClientRect().bottom ?? box.top) + 14;
    const legend = legendTop(box);
    bottom = legend ? Math.min(box.bottom - 18, legend - 14) : box.bottom - 18;
  } else if (
    node.classList.contains("x1-guide-body") ||
    node.classList.contains("x1-guide-rail")
  ) {
    top = box.top + 10;
    bottom = box.bottom - 10;
  }
  return {
    top,
    bottom,
    left: box.left + 10,
    right: box.right - 10
  };
}

/** The part of a scroll container a focused control must stay inside. */
function safeBounds(element: HTMLElement) {
  const page =
    element.closest<HTMLElement>(".x1-scroll") ??
    element.closest<HTMLElement>(".x1-guide-body, .x1-guide-rail");
  if (!page) return null;
  return { ...scrollBounds(page), page };
}

/** Focus movement must carry the view with it. The scrollIntoView() stays
    (it moves every scrollable ancestor); the corrections then keep the
    control clear of each container's edge, the fixed top bar and the pad
    legend, including their focus glow. */
function reveal(element?: HTMLElement | null) {
  if (!element) return;
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  let node = element.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    const scrollY =
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight + 1;
    const scrollX =
      (style.overflowX === "auto" || style.overflowX === "scroll") &&
      node.scrollWidth > node.clientWidth + 1;
    if (scrollY || scrollX) {
      const rect = element.getBoundingClientRect();
      const { top, bottom, left, right } = scrollBounds(node);
      if (scrollY) {
        if (rect.height > bottom - top) {
          // A control taller than its window can only show one end; keep its
          // top visible rather than leaving the whole thing off-screen.
          if (rect.top < top) node.scrollTop -= top - rect.top;
          else if (rect.top > top) node.scrollTop += rect.top - top;
        } else if (rect.bottom > bottom) {
          node.scrollTop += rect.bottom - bottom;
        } else if (rect.top < top) {
          node.scrollTop -= top - rect.top;
        }
      }
      if (scrollX) {
        if (rect.right > right) node.scrollLeft += rect.right - right;
        else if (rect.left < left) node.scrollLeft -= left - rect.left;
      }
    }
    node = node.parentElement;
  }

  // A first/last row of a long vertical list also completes the page scroll:
  // there is no useful "mid-page" position when the reader is already at the
  // top or bottom of the games/settings list.
  const group = element.closest<HTMLElement>(
    ".x1-library-grid, .x1-library-list, .x1-settings-list"
  );
  if (!group) return;
  const items = focusables(group);
  if (items.length < 2 || (items[0] !== element && items[items.length - 1] !== element)) return;
  const page = element.closest<HTMLElement>(".x1-scroll");
  const bounds = safeBounds(element);
  if (!page || !bounds) return;
  const before = page.scrollTop;
  const target = items[0] === element ? 0 : page.scrollHeight - page.clientHeight;
  if (Math.abs(target - before) < 2) return;
  page.scrollTop = target;
  const rect = element.getBoundingClientRect();
  if (rect.top < bounds.top || rect.bottom > bounds.bottom) page.scrollTop = before;
}

/** Reveal the top or bottom of every scroller the focused object lives in.
    Used when the object is the first or last control of the page, so Home,
    My games and Settings finish their scroll before focus can leave the
    content (for the top bar, or for nothing at the bottom). */
function scrollContentToEdge(
  element: HTMLElement,
  edge: "top" | "bottom"
): boolean {
  let moved = false;
  let node = element.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    if (
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      const target =
        edge === "top" ? 0 : node.scrollHeight - node.clientHeight;
      if (node.scrollTop !== target) {
        node.scrollTop = target;
        moved = true;
      }
    }
    node = node.parentElement;
  }
  return moved;
}

/** Whether the control is the first or last focusable of its screen. */
function contentEdge(element: HTMLElement, content: HTMLElement) {
  const items = focusables(content);
  return {
    first: items[0] === element,
    last: items[items.length - 1] === element
  };
}

/** At the last control there is nowhere left to move, but the page may
    still have content (or bottom breathing room) below. Let D-pad Down
    finish that scroll instead of stopping mid-page, while keeping the
    focused control inside the safe area. */
function bumpScroll(element: HTMLElement | null, direction: "up" | "down") {
  if (!element) return false;
  const bounds = safeBounds(element);
  if (!bounds) return false;
  const { top, bottom, page } = bounds;
  const room =
    direction === "down"
      ? page.scrollHeight - page.clientHeight - page.scrollTop
      : page.scrollTop;
  if (room <= 0) return false;
  // At the last control a single press finishes the scroll instead of
  // stopping a fraction short; the control may not leave the safe area.
  const rect = element.getBoundingClientRect();
  const before = page.scrollTop;
  if (direction === "down") {
    const delta = Math.min(room, Math.max(0, rect.top - top - 8));
    if (delta > 0) page.scrollTop += delta;
  } else {
    const delta = Math.min(room, Math.max(0, bottom - rect.bottom - 8));
    if (delta > 0) page.scrollTop -= delta;
  }
  return page.scrollTop !== before;
}

function moveFocus(direction: Direction, scope?: ParentNode | null): boolean {
  const items = focusables(scope ?? document);
  if (!items.length) return false;
  const current = document.activeElement as HTMLElement | null;
  if (!current || !items.includes(current)) {
    items[0]?.focus({ preventScroll: true });
    reveal(items[0]);
    return true;
  }
  const a = current.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const element of items) {
    if (element === current) continue;
    const b = element.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax;
    const dy = b.top + b.height / 2 - ay;
    let primary: number;
    let secondary: number;
    if (direction === "left") {
      if (dx > -4) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === "right") {
      if (dx < 4) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === "up") {
      if (dy > -4) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    } else {
      if (dy < 4) continue;
      primary = dy;
      secondary = Math.abs(dx);
    }
    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = element;
    }
  }
  if (best) {
    best.focus({ preventScroll: true });
    reveal(best);
    return true;
  }
  return false;
}

const SETTINGS_ROUTES = new Set<X1Route>([
  "settings",
  "display",
  "audio",
  "cpu",
  "controller",
  "profiles",
  "system",
  "advanced",
  "folders",
  "notifications",
  "sponsors",
  "updates",
  "about"
]);

/** Native ShowPreferences(blade) opens a screen through location.hash. */
const HASH_ROUTES: Record<string, X1Route> = {
  home: "home",
  library: "library",
  settings: "settings",
  display: "display",
  graphics: "display",
  audio: "audio",
  cpu: "cpu",
  controller: "controller",
  mapping: "controller",
  profiles: "profiles",
  system: "system",
  advanced: "advanced",
  folders: "folders",
  notifications: "notifications",
  sponsors: "sponsors",
  updates: "updates",
  about: "about",
  achievements: "achievements",
  "installed-content": "installed-content"
};

export function XboxOneShell({ state }: { state: NativeState }) {
  // The new shell reads its text on every render; subscribing here also
  // remounts the current screen when the dashboard language changes, so no
  // label is left in the previous language.
  const language = useLanguage();
  const route = useX1((store) => store.route);
  const history = useX1((store) => store.history);
  const guideOpen = useX1((store) => store.guideOpen);
  const guideTab = useX1((store) => store.guideTab);
  const spotlight = useX1((store) => store.spotlight);
  const pending = useX1((store) => store.pending);
  const dialog = useX1((store) => store.dialog);
  const keyboardCapture = useX1((store) => store.keyboardCapture);
  const navigate = useX1((store) => store.navigate);
  const back = useX1((store) => store.back);
  const openGuide = useX1((store) => store.openGuide);
  const closeGuide = useX1((store) => store.closeGuide);
  const setGuideTab = useX1((store) => store.setGuideTab);
  const setPending = useX1((store) => store.setPending);
  const closeDialog = useX1((store) => store.closeDialog);
  const resetX1 = useX1((store) => store.reset);
  const [clock, setClock] = useState(() => formatTime(new Date()));
  const scrollPage = useRef<HTMLDivElement>(null);
  const guideBody = useRef<HTMLDivElement>(null);
  const guideBodyFocus = useRef<{ tab: X1GuideTab; element: HTMLElement } | null>(null);
  const lastContent = useRef<HTMLElement | null>(null);
  const lastControllerCount = useRef(0);
  const scrollMemory = useRef(new Map<string, number>());
  const previousRoute = useRef(route);
  const previousSoundRoute = useRef(route);
  const previousHistoryLength = useRef(history.length);
  const lastFocused = useRef<HTMLElement | null>(null);

  const player = state.profiles.find((profile) => profile.slot === 0) ?? state.profiles[0];
  const present = state.controllers.filter((controller) => controller.present);
  const running =
    state.titleOpen && state.titleName
      ? (state.recentTitles.find((game) => game.name === state.titleName) ?? {
          name: state.titleName,
          path: "",
          lastPlayed: 0,
          icon: ""
        })
      : null;
  const hero = spotlight ?? running ?? state.recentTitles[0] ?? null;

  // The first-run offers are part of the new shell too, in its own dialog.
  // The media offer asks before fetching the dashboard sounds and gamer
  // pictures, and stays open as a progress dialog while they download.
  const [mediaProgressOpen, setMediaProgressOpen] = useState(false);
  const mediaMissing =
    state.dashSounds.status === "missing" ||
    state.dashSounds.status === "failed" ||
    state.gamerPictures.status === "missing" ||
    state.gamerPictures.status === "failed";
  const mediaOffer =
    !mediaProgressOpen &&
    !state.firstRunMedia.asked &&
    mediaMissing;
  const updateOffer =
    state.updater.available &&
    !state.updater.asked &&
    !mediaOffer &&
    !mediaProgressOpen;
  const localNetworkOffer =
    state.localNetwork.available &&
    !state.localNetwork.asked &&
    !mediaOffer &&
    !mediaProgressOpen &&
    !updateOffer &&
    !dialog &&
    !pending &&
    !guideOpen;
  const modalOpen =
    !!dialog ||
    !!pending ||
    mediaOffer ||
    mediaProgressOpen ||
    updateOffer ||
    localNetworkOffer;
  // While a binding capture is armed, the dashboard's controller-to-keys
  // bridge stays quiet so the press that finishes the capture does not also
  // navigate. The mouse and keyboard keep driving the UI normally.
  const captureActive = !!state.rebind.capturing || keyboardCapture;
  const needsRestart =
    state.titleOpen &&
    (Object.values(state.cvars).some(
      (cvar) => cvar.changed && (cvar.requiresRestart ?? NEXT_LAUNCH.has(cvar.name))
    ) ||
      state.gameConfig?.restartRequired === true);

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatTime(new Date())), 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setGamepadSuspended(captureActive);
    return () => setGamepadSuspended(false);
  }, [captureActive]);

  // The dashboard sounds are downloaded, not shipped. Load them once for the
  // browser preview; in the app, playSound sends the file to the native host.
  useEffect(() => {
    void loadSounds();
  }, []);

  // The 360 dashboard answered focus, selection and screen changes with a
  // sound. The Xbox One shell keeps that behaviour; playSound is silent until
  // the pack is installed or the Sound preference is off.
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(FOCUS) || target === lastFocused.current) return;
      lastFocused.current = target;
      playSound("focus");
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(FOCUS);
      if (!target || target.matches(":disabled")) return;
      playSound("select");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Screen changes: forward into a sub-page is "open", back is "back", and a
  // move between the three top tabs uses the dashboard's switch sound.
  useEffect(() => {
    if (previousSoundRoute.current === route) return;
    previousSoundRoute.current = route;
    const top = route === "home" || route === "library" || route === "settings";
    if (history.length < previousHistoryLength.current) {
      playSound("back");
    } else if (top) {
      playSound(switchSound(route === "home" ? 0 : route === "library" ? 1 : 2));
    } else {
      playSound("open");
    }
    previousHistoryLength.current = history.length;
  }, [route, history.length]);

  const toggleTheme = () => {
    const showing =
      document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const next = showing === "dark" ? "light" : "dark";
    setPreference("theme", next);
    playSound("toggle");
    useX1
      .getState()
      .showToast(t("pref.theme"), t(next === "dark" ? "legend.night" : "legend.day"));
  };

  // A window resize reflows the page under the focused control. Bring it back
  // above the pad legend / below the top bar once the new layout has settled,
  // including a second pass for the Guide's flex layout.
  useEffect(() => {
    let frame = 0;
    let timer = 0;
    const keepVisible = () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      const settle = () =>
        reveal(document.activeElement instanceof HTMLElement ? document.activeElement : null);
      frame = window.requestAnimationFrame(settle);
      timer = window.setTimeout(settle, 140);
    };
    window.addEventListener("resize", keepVisible);
    return () => {
      window.removeEventListener("resize", keepVisible);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (previousRoute.current === route) return;
    scrollMemory.current.set(previousRoute.current, scrollPage.current?.scrollTop ?? 0);
    previousRoute.current = route;
    const top = scrollMemory.current.get(route) ?? 0;
    const id = window.requestAnimationFrame(() => scrollPage.current?.scrollTo({ top }));
    return () => window.cancelAnimationFrame(id);
  }, [route]);

  // A clean Home each time the shell opens; an in-place state update leaves
  // the current screen alone.
  useEffect(() => {
    resetX1();
    return () => {
      resetX1();
      // StrictMode runs effects twice in development: let the second run
      // announce a controller that is already connected.
      lastControllerCount.current = 0;
    };
  }, [resetX1]);

  // Native menus open a blade by hash (#controller, #controller/hotkeys,
  // #profiles, #system, ...). Follow the first load and later changes.
  useEffect(() => {
    const applyHash = () => {
      const raw = window.location.hash.replace(/^#/, "");
      if (!raw || raw === "guide") return;
      const [head, ...rest] = raw.split("/");
      const next = HASH_ROUTES[head];
      if (!next) return;
      if (next === "achievements") {
        const titleId =
          rest[0] && /^[0-9a-fA-F]{8}$/.test(rest[0]) ? rest[0].toUpperCase() : null;
        useX1.getState().setAchievementsFocus(titleId, null);
      }
      if (useX1.getState().route !== next) {
        useX1.getState().navigate(next, { replace: true });
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  // Focus follows the screen, Guide and dialogs.
  useEffect(() => {
    if (modalOpen) {
      window.setTimeout(() => {
        const dialogs = document.querySelectorAll<HTMLElement>("[data-x1-dialog]");
        const dialog = dialogs[dialogs.length - 1];
        const first =
          dialog?.querySelector<HTMLElement>("[data-x1-initial]") ??
          dialog?.querySelector<HTMLElement>("[data-x1-focus]");
        first?.focus({ preventScroll: true });
      }, 0);
      return;
    }
    if (guideOpen) {
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        const onRail = !!active?.closest("[data-x1-guide-panel] nav");
        const first = onRail
          ? document.querySelector<HTMLElement>(`[data-x1-guide-tab="${guideTab}"]`)
          : guideBody.current?.querySelector<HTMLElement>(FOCUS) ??
            document.querySelector<HTMLElement>(`[data-x1-guide-tab="${guideTab}"]`);
        first?.focus({ preventScroll: true });
        reveal(first);
      }, 0);
      return;
    }
    const content = document.querySelector<HTMLElement>("[data-x1-page]");
    const remembered =
      lastContent.current && content?.contains(lastContent.current) ? lastContent.current : null;
    const element =
      remembered ??
      content?.querySelector<HTMLElement>("[data-x1-initial]") ??
      (content ? focusables(content)[0] : null);
    element?.focus({ preventScroll: true });
    reveal(element);
    if (element) lastContent.current = element;
    // The screen may render its first-row marker one frame after the native
    // state arrives (or after its own state settles). If focus was given to
    // the Back button or another fallback, move it to the intended initial
    // control once the DOM is ready. A real focus in that short window wins.
    const settle = window.setTimeout(() => {
      if (modalOpen || guideOpen) return;
      const page = document.querySelector<HTMLElement>("[data-x1-page]");
      const initial = page?.querySelector<HTMLElement>("[data-x1-initial]");
      const active = document.activeElement as HTMLElement | null;
      if (!initial || active === initial) return;
      // A settings page that already chose a row (the Guide asked for Volume,
      // or the user moved) has the right focus even if its data-x1-initial
      // marker is still on the old first row for this frame.
      if (active?.classList.contains("x1-settings-row")) return;
      initial.focus({ preventScroll: true });
      reveal(initial);
      lastContent.current = initial;
    }, 120);
    return () => window.clearTimeout(settle);
  }, [route, guideOpen, guideTab, modalOpen]);

  // The native overlay opens the floating Guide over a running game (the
  // controller Guide) or the full dashboard (F6/menus). The initial #guide
  // hash covers the first load, before this function exists.
  useEffect(() => {
    const api = window as unknown as { __x1SetGuide?: (open: boolean) => void };
    api.__x1SetGuide = (open) => {
      if (open) {
        openGuide("home");
      } else {
        if (window.location.hash === "#guide") {
          window.history.replaceState(null, "", window.location.pathname);
        }
        closeGuide();
      }
    };
    if (window.location.hash === "#guide") openGuide("home");
    return () => {
      delete api.__x1SetGuide;
    };
  }, [openGuide, closeGuide]);

  // Remember the content control the reader came from, so leaving the Guide
  // or the top bar returns there instead of to the top of the page.
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-x1-page]")) lastContent.current = target;
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  // WebKit does not reliably give a button DOM focus on a mouse click. Without
  // this, the click leaves activeElement on <body> and the next arrow starts
  // from the first control instead of the one the reader clicked.
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(FOCUS);
      if (!target || target.matches("input, textarea, select")) return;
      target.focus({ preventScroll: true });
    };
    // Before the click, so a button is the keyboard's starting point after a
    // mouse click. On click it would run after route navigation and steal
    // focus back to the old control.
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // A controller appearing or disappearing changes whether the pad legend is
  // shown; announce the first connection so it is not a surprise.
  useEffect(() => {
    const count = present.length;
    if (count > 0 && lastControllerCount.current === 0) {
      useX1.getState().showToast(
        t("x1.guide.controllers"),
        present[0]?.name ?? t("controller.connected", { count })
      );
    }
    lastControllerCount.current = count;
  }, [present]);

  const play = (game: RecentTitle) => {
    if (!game.path) {
      if (state.titleOpen) send({ op: "close" });
      return;
    }
    if (state.titleOpen && game.name === state.titleName) {
      send({ op: "close" });
      return;
    }
    if (state.titleOpen) {
      setPending(game);
      return;
    }
    send({ op: "launch", path: game.path });
  };

  /** Tab is the keyboard's own way through the focus graph. WKWebView does
      not always tab to buttons, so the shell moves focus itself, staying
      inside the open dialog or Guide. */
  const moveTab = (delta: number) => {
    const active = document.activeElement as HTMLElement | null;
    let scope: ParentNode = document;
    if (modalOpen) {
      const dialogs = document.querySelectorAll<HTMLElement>("[data-x1-dialog]");
      scope = dialogs[dialogs.length - 1] ?? document;
    } else if (guideOpen) {
      const rail = document.querySelector<HTMLElement>("[data-x1-guide-panel] nav");
      scope = rail?.contains(active) ? rail : guideBody.current ?? document;
    }
    const items = focusables(scope);
    if (!items.length) return;
    const index = active ? items.indexOf(active) : -1;
    const next =
      index < 0
        ? items[delta > 0 ? 0 : items.length - 1]
        : items[(index + delta + items.length) % items.length];
    next?.focus({ preventScroll: true });
    reveal(next);
  };

  /** Remember the right-pane action before focus moves to the Guide rail, so
      going back to the pane lands on the same action. */
  const rememberGuideBody = () => {
    const active = document.activeElement as HTMLElement | null;
    if (active && guideBody.current?.contains(active)) {
      guideBodyFocus.current = { tab: useX1.getState().guideTab, element: active };
    }
  };

  /** Move focus from the Guide rail into its content pane on the right. */
  const focusGuideBody = (tab: X1GuideTab = useX1.getState().guideTab) => {
    const body = guideBody.current;
    if (!body) return false;
    const items = focusables(body);
    if (!items.length) return false;
    const saved = guideBodyFocus.current;
    const target =
      saved?.tab === tab && items.includes(saved.element) ? saved.element : items[0];
    target.focus({ preventScroll: true });
    reveal(target);
    return true;
  };

  /** Move inside the page, or inside the top bar; the top bar is reached
      only by going up from the first content row. Left/right in the page
      never jumps to it. */
  const moveInZones = (direction: Direction) => {
    const active = document.activeElement as HTMLElement | null;
    const top = document.querySelector<HTMLElement>("[data-x1-topbar]");
    const content = document.querySelector<HTMLElement>("[data-x1-page]");
    const inTop = !!active?.closest("[data-x1-topbar]");
    const inContent = !!active?.closest("[data-x1-page]");

    // No control has focus (a click WebKit did not follow, or the first key
    // after the page opened): start from the content, not the user chip.
    if (!active || active === document.body || active === document.documentElement) {
      const remembered =
        lastContent.current && content?.contains(lastContent.current) ? lastContent.current : null;
      const target = remembered ?? (content ? focusables(content)[0] : null);
      target?.focus({ preventScroll: true });
      reveal(target);
      if (target && content) {
        const edge = contentEdge(target, content);
        if (edge.first) scrollContentToEdge(target, "top");
        else if (edge.last) scrollContentToEdge(target, "bottom");
      }
      return;
    }

    if (inTop) {
      if (direction === "down") {
        const remembered =
          lastContent.current && content?.contains(lastContent.current) ? lastContent.current : null;
        const target = remembered ?? (content ? focusables(content)[0] : null);
        target?.focus({ preventScroll: true });
        reveal(target);
        if (target && content) {
          const edge = contentEdge(target, content);
          if (edge.first) scrollContentToEdge(target, "top");
          else if (edge.last) scrollContentToEdge(target, "bottom");
        }
        return;
      }
      moveFocus(direction, top ?? undefined);
      return;
    }

    if (inContent && content) {
      // The voluntary support card sits above the settings rows. Let the pad
      // cross between it and the first row instead of letting the Back button
      // or the detail pane capture the vertical move.
      const support = content.querySelector<HTMLElement>(".x1-support");
      const supportLinks = support ? focusables(support) : [];
      const list = content.querySelector<HTMLElement>(".x1-settings-list, .x1-settings-grid");
      const listItems = list ? focusables(list) : [];
      const inSupport = !!active?.closest(".x1-support");
      if (
        direction === "up" &&
        active &&
        listItems.length > 0 &&
        active === listItems[0] &&
        supportLinks.length > 0
      ) {
        supportLinks[0].focus({ preventScroll: true });
        reveal(supportLinks[0]);
        return;
      }
      if (direction === "down" && inSupport && list && listItems.length > 0) {
        const target =
          list.querySelector<HTMLElement>('.x1-settings-row[data-active="true"]') ??
          listItems[0];
        target.focus({ preventScroll: true });
        reveal(target);
        return;
      }
      if (direction === "up") {
        if (moveFocus("up", content)) {
          const next = document.activeElement as HTMLElement | null;
          if (next && contentEdge(next, content).first) {
            scrollContentToEdge(next, "top");
          }
          return;
        }
        // At the topmost object, finish the page scroll before the header can
        // take focus. One press reveals the top; the next goes to the bar.
        if (active && scrollContentToEdge(active, "top")) return;
        const activeTab =
          top?.querySelector<HTMLElement>('.x1-nav-item[data-active="true"]') ??
          (top ? focusables(top)[0] : null);
        activeTab?.focus({ preventScroll: true });
        return;
      }
      if (moveFocus(direction, content)) {
        const next = document.activeElement as HTMLElement | null;
        if (direction === "down" && next && contentEdge(next, content).last) {
          scrollContentToEdge(next, "bottom");
        }
        return;
      }
      if (direction === "down" && bumpScroll(active, "down")) return;
      return;
    }

    moveFocus(direction);
  };

  /** LB/RB and PageUp/PageDown switch the top tabs quickly. */
  const cycleTopTab = (delta: number) => {
    const tabs = Array.from(
      document.querySelectorAll<HTMLElement>("[data-x1-topbar] .x1-nav-item")
    );
    if (tabs.length < 2) return;
    const active = tabs.findIndex((tab) => tab.dataset.active === "true");
    const next = tabs[(Math.max(0, active) + delta + tabs.length) % tabs.length];
    next?.click();
  };

  const declineOffer = () => {
    if (localNetworkOffer) {
      send({ op: "localNetworkOffer", allow: false });
      return;
    }
    if (mediaProgressOpen) {
      setMediaProgressOpen(false);
      return;
    }
    if (mediaOffer) {
      send({ op: "firstRunMedia", action: "decline" });
      return;
    }
    if (updateOffer) send({ op: "updateOffer", schedule: "never" });
  };

  const dismissTop = () => {
    // Match the DOM paint order: the last dialog rendered is the one on top.
    if (localNetworkOffer) {
      send({ op: "localNetworkOffer", allow: false });
      return;
    }
    if (updateOffer) {
      send({ op: "updateOffer", schedule: "never" });
      return;
    }
    if (mediaProgressOpen) {
      setMediaProgressOpen(false);
      return;
    }
    if (mediaOffer) {
      send({ op: "firstRunMedia", action: "decline" });
      return;
    }
    if (pending) {
      setPending(null);
      return;
    }
    if (dialog) closeDialog();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The mapper owns the next key while a keyboard capture is armed; the
      // dashboard must not navigate or open the Guide while it listens.
      if (useX1.getState().keyboardCapture) return;
      const target = event.target as HTMLElement | null;
      const inField = !!target?.closest(
        'input:not([type="checkbox"]):not([type="radio"]), textarea, select'
      );
      const padKey = !event.isTrusted;
      // Escape / B cancels a controller capture. The keyboard stays live for
      // the rest of the UI; the native mapper ignores it as binding input.
      if (state.rebind.capturing && (event.key === "Escape" || event.key === "b" || event.key === "B")) {
        event.preventDefault();
        send({ op: "rebindCancel" });
        return;
      }

      // The keyboard gets its own complete path through the focus graph.
      // WKWebView only tabs to text controls, so the shell moves focus for
      // Tab/Shift+Tab itself, wrapping at the ends.
      if (event.key === "Tab" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        moveTab(event.shiftKey ? -1 : 1);
        return;
      }

      // Inside a native form control. A pad event must never type a letter,
      // and both keyboard and pad leave with Up/Down (B/Escape) so focus can
      // never be stranded. Left/Right adjust a select or range; in a text
      // field the keyboard keeps Left/Right for the caret. Modified keys
      // (Cmd/Option/Ctrl) stay native so text shortcuts still work.
      if (inField) {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        const control = target as HTMLElement;
        const isRange = control instanceof HTMLInputElement && control.type === "range";
        const isSelect = control instanceof HTMLSelectElement;
        const isText =
          control instanceof HTMLTextAreaElement ||
          (control instanceof HTMLInputElement && !isRange);
        const scope =
          control.closest<HTMLElement>("[data-x1-dialog]") ??
          document.querySelector<HTMLElement>("[data-x1-page]") ??
          document;
        const moveOut = () => {
          const items = focusables(scope);
          const index = items.indexOf(control);
          const next = index >= 0 ? items[index + 1] ?? items[index - 1] : items[0];
          next?.focus({ preventScroll: true });
          reveal(next);
        };

        if (padKey && ["a", "A", "b", "B", "x", "X", "y", "Y", "g", "G"].includes(event.key)) {
          event.preventDefault();
          if (event.key === "a" || event.key === "A") {
            if (modalOpen) {
              const dialogs = document.querySelectorAll<HTMLElement>("[data-x1-dialog]");
              const dialog = dialogs[dialogs.length - 1];
              const action = dialog?.querySelector<HTMLElement>(
                ".x1-modal-actions .x1-btn--green:not([disabled]), .x1-modal-actions .x1-btn:not([disabled]):last-of-type"
              );
              action?.click();
            } else {
              control.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
              );
            }
          } else if (event.key === "b" || event.key === "B") {
            if (modalOpen) dismissTop();
            else moveOut();
          } else if (event.key === "g" || event.key === "G") {
            if (guideOpen && state.titleOpen) send({ op: "close" });
            else if (guideOpen) closeGuide();
            else openGuide("home");
          }
          return;
        }

        if (event.key.startsWith("Arrow")) {
          const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";

          // A real keyboard keeps Left/Right for the caret in a text field.
          if (isText && !padKey && horizontal) return;

          if (isSelect && horizontal) {
            event.preventDefault();
            const select = control as HTMLSelectElement;
            const next = Math.max(
              0,
              Math.min(
                select.options.length - 1,
                select.selectedIndex + (event.key === "ArrowRight" ? 1 : -1)
              )
            );
            if (next !== select.selectedIndex) {
              select.selectedIndex = next;
              select.dispatchEvent(new Event("change", { bubbles: true }));
            }
            return;
          }
          if (isRange && horizontal) {
            event.preventDefault();
            const range = control as HTMLInputElement;
            const step = Number(range.step) || 1;
            const min = range.min === "" ? -Infinity : Number(range.min);
            const max = range.max === "" ? Infinity : Number(range.max);
            const next = Math.max(
              min,
              Math.min(max, Number(range.value) + (event.key === "ArrowRight" ? step : -step))
            );
            if (Number.isFinite(next) && next !== Number(range.value)) {
              range.value = String(next);
              range.dispatchEvent(new Event("input", { bubbles: true }));
              range.dispatchEvent(new Event("change", { bubbles: true }));
            }
            return;
          }

          event.preventDefault();
          const moved = moveFocus(event.key.slice(5).toLowerCase() as Direction, scope);
          if (!moved) moveOut();
          return;
        }

        if (event.key === "Escape") {
          event.preventDefault();
          if (modalOpen) dismissTop();
          else moveOut();
          return;
        }
        return;
      }

      if (!isDashboardKey(event)) return;

      if ((event.key === "y" || event.key === "Y") && !event.repeat) {
        event.preventDefault();
        toggleTheme();
        return;
      }

      const dashboardKey = String(state.cvars.preferences_key?.value ?? "F6");
      if (dashboardKey !== "none" && event.key === dashboardKey) {
        event.preventDefault();
        send({ op: "close" });
        return;
      }

      if (modalOpen) {
        if (event.key === "Escape" || event.key === "b" || event.key === "B") {
          event.preventDefault();
          playSound("back");
          dismissTop();
          return;
        }
        if (event.key.startsWith("Arrow")) {
          event.preventDefault();
          const dialogs = document.querySelectorAll<HTMLElement>("[data-x1-dialog]");
          const scope = dialogs[dialogs.length - 1] ?? document;
          moveFocus(event.key.slice(5).toLowerCase() as Direction, scope);
          return;
        }
        if ((event.key === "a" || event.key === "A" || event.key === "Enter") && !event.repeat) {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.click();
        }
        return;
      }

      if (event.key === "g" || event.key === "G") {
        event.preventDefault();
        if (guideOpen && state.titleOpen) {
          playSound("back");
          send({ op: "close" });
        } else if (guideOpen) {
          playSound("back");
          closeGuide();
        } else {
          playSound("open");
          openGuide("home");
        }
        return;
      }

      if (guideOpen) {
        const tabs: X1GuideTab[] = [
          "home",
          "library",
          "people",
          "controllers",
          "audio",
          "settings",
          "power"
        ];
        if (event.key === "Escape" || event.key === "b" || event.key === "B") {
          event.preventDefault();
          playSound("back");
          if (state.titleOpen) send({ op: "close" });
          else closeGuide();
          return;
        }
        const rail = document.querySelector<HTMLElement>("[data-x1-guide-panel] nav");
        const onRail = !!rail?.contains(document.activeElement);
        const focusedTab = () => {
          const active = document.activeElement as HTMLElement | null;
          return (active?.getAttribute("data-x1-guide-tab") ?? null) as X1GuideTab | null;
        };
        /** Entering the pane; when a tab was only focused, select it first so
            the pane is rendering that tab before focus lands inside it. */
        const enterGuideBody = () => {
          const tab = focusedTab();
          if (tab && tab !== guideTab) {
            setGuideTab(tab);
            window.setTimeout(() => focusGuideBody(tab), 0);
          } else {
            focusGuideBody(guideTab);
          }
        };
        const focusGuideRail = () => {
          const tab = document.querySelector<HTMLElement>(
            `[data-x1-guide-tab="${guideTab}"]`
          );
          tab?.focus({ preventScroll: true });
          reveal(tab);
        };
        if (onRail && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
          event.preventDefault();
          const direction = event.key === "ArrowUp" ? "up" : "down";
          const moved = moveFocus(direction, rail);
          if (moved) {
            const tab = focusedTab();
            if (tab && tab !== guideTab) setGuideTab(tab);
          } else if (direction === "down") {
            enterGuideBody();
          }
          return;
        }
        if (event.key === "PageUp" || event.key === "PageDown") {
          event.preventDefault();
          const delta = event.key === "PageDown" ? 1 : -1;
          const index = tabs.indexOf(guideTab);
          const next = tabs[(index + delta + tabs.length) % tabs.length];
          setGuideTab(next);
          return;
        }
        if (event.key === "ArrowRight" && onRail) {
          event.preventDefault();
          enterGuideBody();
          return;
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          const active = document.activeElement as HTMLElement | null;
          if (active && guideBody.current?.contains(active)) rememberGuideBody();
          focusGuideRail();
          return;
        }
        if (event.key.startsWith("Arrow")) {
          event.preventDefault();
          const direction = event.key.slice(5).toLowerCase() as Direction;
          const active = document.activeElement as HTMLElement | null;
          const moved = moveFocus(direction, guideBody.current);
          if (!moved && (direction === "up" || direction === "down")) {
            if (bumpScroll(active, direction)) return;
          }
          if (!moved && direction === "up") {
            if (active && guideBody.current?.contains(active)) rememberGuideBody();
            focusGuideRail();
          }
          return;
        }
        if ((event.key === "a" || event.key === "A" || event.key === "Enter") && !event.repeat) {
          event.preventDefault();
          if (onRail) {
            (document.activeElement as HTMLElement | null)?.click();
            enterGuideBody();
          } else {
            (document.activeElement as HTMLElement | null)?.click();
          }
        }
        return;
      }

      if (event.key === "PageUp" || event.key === "PageDown") {
        event.preventDefault();
        cycleTopTab(event.key === "PageDown" ? 1 : -1);
      } else if (event.key === "Escape") {
        event.preventDefault();
        send({ op: "close" });
      } else if ((event.key === "b" || event.key === "B") && !event.repeat) {
        event.preventDefault();
        if (history.length) back();
      } else if (event.key.startsWith("Arrow")) {
        event.preventDefault();
        moveInZones(event.key.slice(5).toLowerCase() as Direction);
      } else if ((event.key === "a" || event.key === "A" || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        (document.activeElement as HTMLElement | null)?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const libraryRoute =
    route === "library" ||
    route === "game" ||
    route === "achievements" ||
    route === "installed-content";
  const navItem = (id: "home" | "library" | "settings", label: string, icon: ReactNode) => (
    <button
      type="button"
      className="x1-nav-item x1-focusable"
      data-x1-focus
      aria-label={label}
      data-active={
        (id === "home" ? route === "home" : id === "library" ? libraryRoute : SETTINGS_ROUTES.has(route))
          ? "true"
          : undefined
      }
      onClick={() => navigate(id, { replace: true })}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <div
      className="x1-root"
      data-x1="on"
      data-route={route}
      data-language={language}
      data-pad={present.length ? "on" : undefined}
      data-guide={guideOpen ? "on" : undefined}
      data-playing={state.titleOpen ? "on" : undefined}
    >
      <div
        className={`x1-backdrop${hero?.icon ? "" : " x1-backdrop--empty"}`}
        style={hero?.icon ? { backgroundImage: `url("${hero.icon}")` } : undefined}
        aria-hidden="true"
      />
      <div className="x1-scrim" aria-hidden="true" />
      <div className="x1-grain" aria-hidden="true" />

      <div className="x1-shell" inert={guideOpen || modalOpen}>
        <header className="x1-topbar" data-x1-topbar>
          <button
            type="button"
            className="x1-user x1-focusable"
            data-x1-focus
            onClick={() => navigate("profiles")}
            aria-label={player ? t("x1.user.openProfile", { name: player.gamertag }) : t("x1.user.signIn")}
          >
            <span className="x1-avatar">
              {player?.picture ? (
                <img src={player.picture} alt="" />
              ) : player ? (
                player.gamertag.slice(0, 1).toLocaleUpperCase()
              ) : (
                <IconUser size={21} />
              )}
            </span>
            <span className="x1-user-text">
              <span className="x1-user-name">{player?.gamertag ?? t("x1.user.signIn")}</span>
              <span className="x1-user-score">
                {player?.stats
                  ? t("x1.user.gamerscore", { score: formatNumber(player.stats.gamerscore) })
                  : t("x1.user.signedOut")}
              </span>
            </span>
          </button>

          <nav className="x1-nav" aria-label={t("x1.nav.label")}>
            {navItem("home", t("x1.nav.home"), <IconHome size={18} />)}
            {navItem("library", t("x1.nav.games"), <IconLibrary size={18} />)}
            {navItem("settings", t("x1.nav.settings"), <IconSettings size={18} />)}
          </nav>

          <div className="x1-topstatus">
            <button
              type="button"
              className="x1-status x1-focusable"
              data-x1-focus
              onClick={() => navigate("controller")}
              aria-label={t("x1.guide.controllers")}
            >
              <IconController size={18} />
              <span>{present[0]?.name ?? t("x1.status.noController")}</span>
            </button>
            <button
              type="button"
              className="x1-status x1-focusable"
              data-x1-focus
              onClick={() => (guideOpen ? closeGuide() : openGuide("home"))}
              aria-label={t("x1.guide.open")}
            >
              <IconXbox size={18} />
              <span>{t("legend.guide")}</span>
              <span className="x1-key">G</span>
            </button>
            <span className="x1-clock">{clock}</span>
          </div>
        </header>

        <div className="x1-scroll" data-x1-page ref={scrollPage}>
          <div className="x1-page x1-screen" data-route={route} key={route}>
            {route === "home" ? <HomeScreen /> : null}
            {route === "library" ? <LibraryScreen onPlay={play} /> : null}
            {route === "game" ? <GameSettingsScreen /> : null}
            {route === "settings" ? <SettingsHub /> : null}
            {route === "display" ? <DisplayScreen /> : null}
            {route === "audio" ? <AudioScreen /> : null}
            {route === "cpu" ? <CpuScreen /> : null}
            {route === "controller" ? <MappingScreen /> : null}
            {route === "profiles" ? <ProfilesScreen /> : null}
            {route === "system" ? <SystemScreen /> : null}
            {route === "advanced" ? <AdvancedScreen /> : null}
            {route === "folders" ? <FoldersScreen /> : null}
            {route === "notifications" ? <NotificationsScreen /> : null}
            {route === "sponsors" ? <SponsorsScreen /> : null}
            {route === "updates" ? <UpdatesScreen /> : null}
            {route === "about" ? <AboutScreen /> : null}
            {route === "achievements" ? <AchievementsScreen /> : null}
            {route === "installed-content" ? <InstalledContentScreen /> : null}
          </div>
        </div>
      </div>

      {guideOpen ? <GuideOverlay bodyRef={guideBody} /> : null}

      {dialog}

      {pending ? (
        <X1Dialog
          title={t("x1.launch.title")}
          onClose={() => setPending(null)}
          actions={
            <>
              <button
                type="button"
                className="x1-btn x1-focusable"
                data-x1-focus
                onClick={() => setPending(null)}
              >
                {t("x1.launch.cancel")}
              </button>
              <button
                type="button"
                className="x1-btn x1-btn--green x1-focusable"
                data-x1-focus
                onClick={() => {
                  const game = pending;
                  setPending(null);
                  if (game) send({ op: "launch", path: game.path });
                }}
              >
                {t("x1.launch.play", { next: pending.name || pending.path })}
              </button>
            </>
          }
        >
          <p>
            {t("x1.launch.body", {
              current: state.titleName || t("x1.launch.currentFallback"),
              next: pending.name || pending.path
            })}
          </p>
        </X1Dialog>
      ) : null}

      {mediaProgressOpen ? (
        <FirstRunMediaProgress onClose={() => setMediaProgressOpen(false)} />
      ) : mediaOffer ? (
        <FirstRunMediaOffer
          onDecline={() => send({ op: "firstRunMedia", action: "decline" })}
          onAccept={() => {
            send({ op: "firstRunMedia", action: "download" });
            setMediaProgressOpen(true);
          }}
        />
      ) : null}

      {localNetworkOffer ? (
        <LocalNetworkOffer
          onAnswer={(allow) => send({ op: "localNetworkOffer", allow })}
        />
      ) : null}

      {updateOffer ? (
        <X1Dialog
          title={t("updateOffer.title")}
          onClose={declineOffer}
          actions={
            <>
              <button
                type="button"
                className="x1-btn x1-focusable"
                data-x1-focus
                onClick={() => send({ op: "updateOffer", schedule: "never" })}
              >
                {t("dashboard.update.never")}
              </button>
              <button
                type="button"
                className="x1-btn x1-focusable"
                data-x1-focus
                onClick={() => send({ op: "updateOffer", schedule: "monthly" })}
              >
                {t("dashboard.update.monthly")}
              </button>
              <button
                type="button"
                className="x1-btn x1-focusable"
                data-x1-focus
                onClick={() => send({ op: "updateOffer", schedule: "weekly" })}
              >
                {t("dashboard.update.weekly")}
              </button>
              <button
                type="button"
                className="x1-btn x1-btn--green x1-focusable"
                data-x1-focus
                data-x1-initial
                onClick={() => send({ op: "updateOffer", schedule: "launch" })}
              >
                {t("dashboard.update.launch")}
              </button>
            </>
          }
        >
          <p>{t("updateOffer.detail")}</p>
          <p className="x1-setting-detail-text">{t("updateOffer.later")}</p>
        </X1Dialog>
      ) : null}

      {needsRestart ? (
        <div className="x1-restart-bar" inert={guideOpen || modalOpen}>
          <span>{t("settings.nextLaunch")}</span>
          <button
            type="button"
            className="x1-btn x1-btn--green x1-focusable"
            data-x1-focus
            onClick={() => send({ op: "action", id: "relaunch" })}
          >
            {t("x1.restartToApply")}
          </button>
        </div>
      ) : null}

      {!guideOpen ? <X1PadLegend /> : null}

      <X1Toast />
    </div>
  );
}
