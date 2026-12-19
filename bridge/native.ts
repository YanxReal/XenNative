import { useSyncExternalStore } from "react";
import { setSystemLanguages } from "@app/i18n";

/* ==========================================================================
   The bridge to the emulator (blades_overlay_mac.mm / blades_model.cc).

   The app pushes its whole state as JSON through window.__xeniaReceive; the
   page posts small messages back through the "xenia" WebKit message handler.
   Everything the blades show comes from this state, and every change goes
   back as a message, so nothing here owns a setting.

   Opened in a plain browser (pnpm run dev), there is no app: a mock state
   stands in so the blades can be built and screenshotted on their own.
   ========================================================================== */

export type CvarType = "bool" | "int" | "uint" | "float" | "string" | "path";

/** Every config setting the emulator defines, by name: the keys of
    mock-cvars.json, which tools/gen-mock-cvars.py builds from the DEFINE_*
    macros (pnpm run check fails if it is out of date). A name the emulator
    doesn't have is a type error, not a row that silently shows nothing. */
export type CvarName = keyof typeof import("@app/mock-cvars.json");
export type CvarValue = boolean | number | string;

export type Cvar = {
  name: CvarName;
  category: string;
  type: CvarType;
  value: CvarValue;
  defaultValue: CvarValue;
  /** The saved global value, without a running title's game config. */
  globalValue?: CvarValue;
  description: string;
  /** Changed since this process started, for "applies next launch". */
  changed: boolean;
  /** Native classification: changing it needs a game/app relaunch (the
      settings row shows the next-launch note and shell bar from this). */
  requiresRestart?: boolean;
};

export type Renderer = "metal" | "none";

export type Controller = {
  slot: number;
  present: boolean;
  kind: string;
  name: string;
  /** Whether the controller reports vibration motors. */
  rumble: boolean;
  /** This controller's own button mapping (the app fills it per slot). */
  outputs?: RebindOutput[];
};

export type Hotkey = {
  id: number;
  /** "A + Guide = Toggle Fullscreen": the buttons, then what they do. */
  label: string;
  enabled: boolean;
  /** Works during a game (needs controller_hotkeys); otherwise home screen. */
  inGame: boolean;
};

export type RebindOutput = { output: string; label: string; binding: string };

export type RecentTitle = {
  name: string;
  path: string;
  lastPlayed: number;
  /** The game's own icon (/title-icons/ID.png), or "" if not seen yet. */
  icon: string;
  /** The first signed-in player's progress in it, when they have played it. */
  achievements?: { unlocked: number; total: number; score: number; maxScore: number };
  /** Which disc of a multi-disc game this is; 0 (or absent) for one disc. */
  disc?: number;
  /** The title ID (8 hex digits) when known; per-game settings need it. */
  titleId?: string;
  /** Installed DLC packages for this title, when any are installed. */
  dlcCount?: number;
  /** Installed title updates for this title, when any are installed. */
  updateCount?: number;
};

export type InstalledContentKind = "dlc" | "update";

export type InstalledContentItem = {
  xuid: string;
  titleId: string;
  titleName: string;
  icon: string;
  kind: InstalledContentKind;
  contentType: string;
  fileName: string;
  name: string;
  bytes: number;
  path: string;
};

export type AchievementItem = {
  id: number;
  name: string;
  description: string;
  unachieved: string;
  gamerscore: number;
  unlocked: boolean;
  unlockedOnline: boolean;
  secret: boolean;
  unlockTime: number;
  icon: string;
};

export type AchievementTitle = {
  titleId: string;
  name: string;
  icon: string;
  xuid: string;
  gamertag: string;
  unlocked: number;
  total: number;
  score: number;
  maxScore: number;
  lastPlayed: number;
  items: AchievementItem[];
};

/** Per-title settings overrides, from config/<TITLEID>.config.toml. */
export type GameConfig = {
  titleId: string;
  /** Cvar overrides, by name. */
  values: Record<string, CvarValue>;
  /** The title's own console video mode ([Console] resolution), such as
      "1280x720"; absent when the title uses the global mode. */
  console?: { resolution?: string };
  /** True while editing the running title when some saved change waits for a
      game restart (startup-only settings or console resolution). */
  restartRequired?: boolean;
};

/** The folders the app looks in for games (game_library.h). */
export type GameFolders = {
  folders: string[];
  /** The built-in <data folder>/games folder: always present, cannot be removed. */
  defaultFolder: string;
  /** A scan is running; the list fills in when it ends. */
  scanning: boolean;
  /** While it runs: games found so far, and how many of `total` it has read
      (`total` is 0 until it has listed every folder). */
  found: number;
  checked: number;
  total: number;
};

export type MusicPlayer = {
  /** The player is on (enable_xmp) and exists. */
  available: boolean;
  state: "idle" | "playing" | "paused";
  volume: number;
};

export type AudioOutput = {
  name: string;
  isDefault: boolean;
  channels?: number;
  isSurround?: boolean;
  supportsPassthrough?: boolean;
  channelNames?: string[];
};

export type SpeakerTest = {
  running: boolean;
  channel: number;
  mode: "" | "stereo" | "pcm51" | "ac3" | "failed";
  requestedAc3: boolean;
};

export type AudioInput = {
  name: string;
  channels: number;
  isDefault: boolean;
  isUsbMic: boolean;
};

export type KinectStatus = {
  connected: boolean;
  audioPresent: boolean;
  motorPresent: boolean;
  model: string;
};

export type LocalNetworkPrompt = {
  available: boolean;
  asked: boolean;
};

export type StoragePaths = {
  storage_root: string;
  content_root: string;
  cache_root: string;
  save_root: string;
  install_root: string;
};

export type Profile = {
  /** 16 hex digits; too wide for a JavaScript number. */
  xuid: string;
  gamertag: string;
  /** The player slot it is signed in to, or -1. */
  slot: number;
  /** Its gamer picture (64x64, /content/...), or "" for none yet. */
  picture: string;
  /** Its gamercard numbers: counted while it is signed in, remembered after.
      Missing for a profile not signed in since they were first kept. */
  stats?: { games: number; gamerscore: number; achievements: number };
};

export type ConsoleOption = { value: number; label: string };

export type ConsoleField = {
  id: string;
  label: string;
  type: "choice" | "bool" | "float" | "text";
  value: number | boolean | string;
  options?: ConsoleOption[];
  /** Read-only (shown, never edited), e.g. the console's network identity. */
  readOnly?: boolean;
};

/** The dashboard's sounds: not shipped, downloaded on request from a
    community pack (dashboard_sounds_mac.h), which the page credits. */
/** One optional sponsor account (sponsor_mac.h). */
export type SponsorProvider = {
  /** Waiting for the browser sign-in (GitHub device code or Patreon callback). */
  pending: boolean;
  /** Checking the membership with the provider. */
  validating: boolean;
  /** A session is stored encrypted. */
  signedIn: boolean;
  /** The membership is verified active. */
  active: boolean;
  /** GitHub login or Patreon full name. */
  login: string;
  /** GitHub device-flow code while pending; empty for Patreon. */
  userCode: string;
  /** Non-empty when the last attempt failed. */
  error: string;
};

/** Optional sponsor accounts: one public build unlocks sponsor appearance. */
export type Sponsor = {
  /** GitHub Sponsors or Patreon membership verified active. */
  active: boolean;
  github: SponsorProvider;
  patreon: SponsorProvider;
};

/** App updates (updater_mac.h). */
export type Updater = {
  /** This copy can update itself: a release bundle carrying Sparkle. False
      for a development build. */
  available: boolean;
  /** The first-launch question about update checks has been answered. */
  asked: boolean;
  /** Effective Sparkle feed channel selected by the user or build default. */
  channel: "release" | "development";
  /** Channel this build follows by default (release build vs pre-release). */
  defaultChannel: "release" | "development";
};

export type DashSounds = {
  status: "missing" | "downloading" | "ready" | "failed" | "unavailable";
  /** Why the last download failed. */
  error: string;
  pack?: string;
  author?: string;
  site?: string;
};

/** The Xbox 360 gamer pictures (gamer_pictures_mac.h): a one-time download
    on request from the Internet Archive, not shipped. */
export type GamerPictures = {
  status: "missing" | "downloading" | "installing" | "ready" | "failed" | "unavailable";
  error: string;
  /** Installed pictures and the titles they come from (when ready). */
  pictures: number;
  titles: number;
  /** What the installed pictures take on disk. */
  bytes: number;
  /** Bytes so far and in all, while downloading; `total` is the size before. */
  received: number;
  total: number;
  collection?: string;
  site?: string;
};

export type NativeState = {
  /** False until the app has answered "ready"; the mock is always true. */
  connected: boolean;
  renderer: Renderer;
  /** The renderer the `gpu` setting picks for the next launch. */
  selectedRenderer: Renderer;
  titleOpen: boolean;
  titleName: string;
  /** Active title ID (8 hex digits) while a game runs, else "". */
  titleId: string;
  /** Upscalers the running presenter offers (MetalFX is Metal-only). */
  upscalers: string[];
  /** Every setting the app reports; a few may be missing (another
      platform's), so look them up rather than assume them. */
  cvars: { [K in CvarName]?: Cvar };
  controllers: Controller[];
  hotkeys: Hotkey[];
  rebind: {
    slot: number;
    name: string;
    capturing: string;
    /** The player slot whose controller is waiting for a button, or -1. */
    capturingSlot: number;
    outputs: RebindOutput[];
  };
  console: {
    /** The console settings can't change under a running game. */
    editable: boolean;
    fields: ConsoleField[];
  };
  timeScalar: number;
  recentTitles: RecentTitle[];
  /** Every game in the game folders and every game played here, once each,
      in no particular order (All Games sorts them). Never played: 0. */
  allGames: RecentTitle[];
  /** Installed DLC and title updates under content_root. */
  installedContent: InstalledContentItem[];
  /** Per-title achievement lists for signed-in profiles. */
  achievementTitles: AchievementTitle[];
  gameFolders: GameFolders;
  musicPlayer: MusicPlayer;
  audioOutputs: AudioOutput[];
  audioInputs: AudioInput[];
  speakerTest: SpeakerTest;
  kinect: KinectStatus;
  profiles: Profile[];
  dashSounds: DashSounds;
  gamerPictures: GamerPictures;
  /** The first-run offer to download the dashboard sounds and gamer
      pictures: asked once, either way. */
  firstRunMedia: { asked: boolean };
  /** The per-game overrides currently being edited, if any. */
  gameConfig: GameConfig | null;
  /** The Mac's preferred languages, most preferred first (BCP 47); empty
      off macOS. The dashboard's "Same as my Mac" picks from these. */
  systemLanguages: string[];
  /** The one folder holding config, saves, content, caches, screenshots and
      logs. Changing it copies the tree and relaunches. */
  dataFolder: string;
  /** The built-in ~/XenNative folder, for "use default". */
  defaultDataFolder: string;
  /** The version, "1.0.0" (or "1.0.0+3" for a development build), for the
      Dashboard blade. */
  appVersion: string;
  /** The build: "commit (date)" for a release, "branch@commit (date)" for
      a development build. */
  appBuild: string;
  /** Packaging channel: release, development or sponsor. */
  buildChannel: BuildChannel;
  updater: Updater;
  sponsor: Sponsor;
  localNetwork: LocalNetworkPrompt;
  storagePaths: StoragePaths;
};

export type BuildChannel = "release" | "development" | "sponsor";

export type NativeMessage =
  | { op: "ready" }
  | { op: "set"; name: CvarName; value: CvarValue }
  | { op: "reset"; name: CvarName }
  | { op: "resetAll" }
  | { op: "console"; id: string; value: number | boolean | string }
  | { op: "consoleReset" }
  | { op: "hotkey"; id: number; enabled: boolean }
  | { op: "assign"; from: number; to: number }
  | { op: "rebind"; output: string; slot?: number }
  | { op: "rebindCancel" }
  | { op: "rebindReset"; slot?: number }
  | { op: "keyboardReset" }
  | { op: "action"; id: string; value?: number }
  | { op: "sound"; file: string; gain: number }
  | { op: "firstRunMedia"; action: "download" | "decline" }
  | { op: "dashSounds"; action: "download" | "decline" }
  | { op: "speakerTest"; action: "start" | "stop" }
  | { op: "updateOffer"; schedule: "launch" | "weekly" | "monthly" | "never" }
  | { op: "localNetworkOffer"; allow: boolean }
  | { op: "setUpdateChannel"; channel: "release" | "development" }
  | { op: "sponsorSignIn"; provider: "github" | "patreon" }
  | { op: "sponsorSignOut"; provider: "github" | "patreon" }
  | { op: "gamerPicturesDownload" }
  | { op: "gamerPicturesReveal" }
  | { op: "gamerPicturesDelete" }
  | { op: "profilePicture"; xuid: string; picture: string }
  | { op: "gameFolderAdd" }
  | { op: "pickDataFolder" }
  | { op: "pickFolder"; name: CvarName; title: string }
  | { op: "revealFolder"; name: CvarName }
  | { op: "gameFolderRemove"; path: string }
  | { op: "gameFoldersRescan" }
  | { op: "launch"; path: string }
  | { op: "openGame" }
  | { op: "installContent" }
  | {
      op: "installedContentReveal";
      xuid: string;
      titleId: string;
      contentType: string;
      fileName: string;
    }
  | {
      op: "installedContentDelete";
      xuid: string;
      titleId: string;
      contentType: string;
      fileName: string;
    }
  | { op: "installedContentRefresh" }
  | { op: "stopGame" }
  | { op: "music"; id: "pause" | "resume" | "next" | "previous" | "volume"; value?: number }
  | { op: "profileCreate"; gamertag: string }
  | { op: "profileSignIn"; xuid: string; slot: number }
  | { op: "profileSignOut"; xuid: string }
  | { op: "profileRename"; xuid: string; gamertag: string }
  | { op: "profileDelete"; xuid: string }
  | { op: "profileFolder"; xuid: string }
  | { op: "gameConfig"; titleId: string }
  | { op: "gameConfigSet"; titleId: string; name: CvarName; value: CvarValue }
  | { op: "gameConfigReset"; titleId: string; name: CvarName }
  | { op: "gameConfigResetAll"; titleId: string }
  | { op: "gameConsoleSet"; titleId: string; id: "resolution"; value: string }
  | { op: "gameConsoleReset"; titleId: string; id: "resolution" }
  | { op: "close" };

type WebKitHandler = { postMessage(message: unknown): void };

function handler(): WebKitHandler | null {
  const webkit = (window as unknown as {
    webkit?: { messageHandlers?: { xenia?: WebKitHandler } };
  }).webkit;
  return webkit?.messageHandlers?.xenia ?? null;
}

/** True inside the app; false in a browser on the mock. */
export const inApp = () => handler() !== null;

let state: NativeState = emptyState();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** The app's state and this page's NativeState are written by hand on both
    sides (blades_model.cc, above). A field one side renamed shows up here,
    once, as a "Blades page:" line in the app's log rather than as a blank
    row nobody notices. */
let contractChecked = false;
function checkContract(received: Record<string, unknown>) {
  if (contractChecked) return;
  contractChecked = true;
  const expected = Object.keys(emptyState()).filter((key) => key !== "connected");
  const missing = expected.filter((key) => !(key in received));
  const unknown = Object.keys(received).filter((key) => !expected.includes(key));
  if (missing.length || unknown.length) {
    console.error(
      `state from the app does not match NativeState: missing ${missing.join(", ") || "none"}; unknown ${unknown.join(", ") || "none"}`
    );
  }
}

/** The app calls this with its whole state, as JSON. */
(window as unknown as { __xeniaReceive: (json: string) => void }).__xeniaReceive = (
  json: string
) => {
  try {
    const received = JSON.parse(json) as Record<string, unknown>;
    checkContract(received);
    state = { ...received, connected: true } as NativeState;
    setSystemLanguages(state.systemLanguages ?? []);
    emit();
  } catch (error) {
    console.error("xenia state", error);
  }
};

/** The app calls this each time it shows the dashboard. */
export const SHOWN_EVENT = "xenia-shown";
(window as unknown as { __xeniaShown: () => void }).__xeniaShown = () => {
  window.dispatchEvent(new CustomEvent(SHOWN_EVENT));
};

export function send(message: NativeMessage) {
  const native = handler();
  if (native) {
    native.postMessage(message);
    return;
  }
  // Outside the app only the dev server has a stand-in; a shipped page with
  // no app behind it has nothing to talk to.
  if (!import.meta.env.DEV) return;
  void import("@app/mock").then(({ mockApply }) => {
    state = mockApply(state, message);
    emit();
  });
}

let started = false;
function start() {
  if (started) return;
  started = true;
  if (handler()) {
    send({ op: "ready" });
  } else if (import.meta.env.DEV) {
    void import("@app/mock").then(({ mockState }) => {
      state = mockState();
      emit();
    });
  }
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNative(): NativeState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function getNative(): NativeState {
  return state;
}

if (import.meta.env.DEV) {
  // Browser tests can inspect and replace the mock state through
  // __xeniaReceive (for example to model four connected controllers).
  (window as unknown as { __xeniaMockState?: () => NativeState }).__xeniaMockState =
    () => state;
}

/** Sets a setting right away in the page (so the UI answers at once) and
    tells the app, which applies and saves it and pushes the new state. */
export function setCvar(name: CvarName, value: CvarValue) {
  const cvar = state.cvars[name];
  if (cvar) {
    state = {
      ...state,
      cvars: { ...state.cvars, [name]: { ...cvar, value, changed: true } }
    };
    emit();
  }
  send({ op: "set", name, value });
}

function emptyState(): NativeState {
  return {
    connected: false,
    renderer: "none",
    selectedRenderer: "none",
    titleOpen: false,
    titleName: "",
    titleId: "",
    upscalers: ["bilinear", "cas", "fsr"],
    cvars: {},
    controllers: [],
    hotkeys: [],
    rebind: { slot: -1, name: "", capturing: "", capturingSlot: -1, outputs: [] },
    console: { editable: true, fields: [] },
    timeScalar: 1,
    recentTitles: [],
    allGames: [],
    installedContent: [],
    achievementTitles: [],
    gameFolders: {
      folders: [],
      defaultFolder: "",
      scanning: false,
      found: 0,
      checked: 0,
      total: 0
    },
    musicPlayer: { available: false, state: "idle", volume: 1 },
    audioOutputs: [],
    audioInputs: [],
    speakerTest: { running: false, channel: -1, mode: "", requestedAc3: false },
    kinect: { connected: false, audioPresent: false, motorPresent: false, model: "" },
    profiles: [],
    dashSounds: { status: "unavailable", error: "" },
    gamerPictures: { status: "unavailable", error: "", pictures: 0, titles: 0, bytes: 0, received: 0, total: 0 },
    firstRunMedia: { asked: true },
    gameConfig: null,
    dataFolder: "",
    defaultDataFolder: "",
    systemLanguages: [],
    appVersion: "",
    appBuild: "",
    buildChannel: "release",
    updater: { available: false, asked: true, channel: "release", defaultChannel: "release" },
    localNetwork: { available: false, asked: true },
    storagePaths: {
      storage_root: "",
      content_root: "",
      cache_root: "",
      save_root: "",
      install_root: ""
    },
    sponsor: {
      active: false,
      github: { pending: false, validating: false, signedIn: false, active: false, login: "", userCode: "", error: "" },
      patreon: { pending: false, validating: false, signedIn: false, active: false, login: "", userCode: "", error: "" }
    }
  };
}
