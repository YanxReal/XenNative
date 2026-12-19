import cvars from "./mock-cvars.json";
import { keptByResetAll } from "./ui/reset";
import type { Cvar, CvarName, NativeMessage, NativeState, GameConfig } from "@bridge/native";
import { NEXT_LAUNCH } from "@ui-1x/x1/meta";

/* A stand-in for the app, for `pnpm run dev` in a browser. mock-cvars.json is
   every config setting with its source default (regenerate it from the
   DEFINE_* macros when settings change); the rest is a plausible console. */

declare const __XENNATIVE_MOCK_ART__: Record<string, string>;

/** The sample profile's avatar, kept inline so the mock ships no picture files. */
const mockAvatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%23107c41'/%3E%3Ccircle cx='32' cy='24' r='11' fill='%23ffffff'/%3E%3Cpath d='M14 57c2-12 10-18 18-18s16 6 18 18' fill='%23ffffff'/%3E%3C/svg%3E";

/** Optional local artwork for the mock games; empty without scratch/mock-games. */
function mockArt(slug: string): string {
  try {
    return __XENNATIVE_MOCK_ART__[slug] ?? "";
  } catch {
    return "";
  }
}

export function mockState(): NativeState {
  const state: NativeState = {
    connected: true,
    renderer: "metal",
    selectedRenderer: "metal",
    titleOpen: false,
    titleName: "",
    titleId: "",
    upscalers: ["bilinear", "cas", "fsr", "metalfx"],
    cvars: structuredClone(cvars as unknown as Record<string, Cvar>),
    controllers: [
      { slot: 0, present: true, kind: "Xbox", name: "Xbox Wireless Controller", rumble: true, outputs: [] },
      { slot: 1, present: false, kind: "Unknown", name: "", rumble: false, outputs: [] },
      { slot: 2, present: false, kind: "Unknown", name: "", rumble: false, outputs: [] },
      { slot: 3, present: false, kind: "Unknown", name: "", rumble: false, outputs: [] }
    ],
    hotkeys: [
      { id: 1, label: "Y + Guide = Toggle Fullscreen", enabled: true, inGame: true },
      { id: 2, label: "Right Shoulder + Guide = Clear GPU Cache", enabled: true, inGame: true },
      { id: 3, label: "Left Shoulder + Guide = Toggle Controller Vibration", enabled: true, inGame: true },
      { id: 4, label: "D-PAD Down + Guide = Half CPU Scalar", enabled: true, inGame: true },
      { id: 6, label: "B + Guide = Toggle between loglevel set in config and the 'Disabled' loglevel.", enabled: false, inGame: true },
      { id: 7, label: "Start = Run Selected Title", enabled: true, inGame: false },
      { id: 8, label: "D-PAD Down = Title Selection +1", enabled: true, inGame: false },
      { id: 9, label: "D-PAD Up = Title Selection -1", enabled: true, inGame: false }
    ],
    rebind: {
      slot: 0,
      name: "Xbox Wireless Controller",
      capturing: "",
      capturingSlot: -1,
      outputs: [
        { output: "a", label: "A / Cross", binding: "b0" },
        { output: "b", label: "B / Circle", binding: "b1" },
        { output: "x", label: "X / Square", binding: "b2" },
        { output: "y", label: "Y / Triangle", binding: "b3" },
        { output: "leftshoulder", label: "Left bumper (LB / L1)", binding: "b4" },
        { output: "rightshoulder", label: "Right bumper (RB / R1)", binding: "b5" },
        { output: "lefttrigger", label: "Left trigger (LT / L2)", binding: "a2" },
        { output: "righttrigger", label: "Right trigger (RT / R2)", binding: "a5" },
        { output: "back", label: "Back / Share", binding: "b6" },
        { output: "start", label: "Start / Options", binding: "b7" },
        { output: "guide", label: "Guide / Home", binding: "b8" },
        { output: "leftstick", label: "Left stick click (LS / L3)", binding: "b9" },
        { output: "rightstick", label: "Right stick click (RS / R3)", binding: "b10" },
        { output: "dpup", label: "D-pad up", binding: "h0.1" },
        { output: "dpdown", label: "D-pad down", binding: "h0.4" },
        { output: "dpleft", label: "D-pad left", binding: "h0.8" },
        { output: "dpright", label: "D-pad right", binding: "h0.2" }
      ]
    },
    console: {
      editable: true,
      fields: [
        { id: "language", label: "Language", type: "choice", value: 1, options: [
          { value: 1, label: "English" }, { value: 2, label: "Japanese" }, { value: 3, label: "German" },
          { value: 4, label: "French" }, { value: 5, label: "Spanish" }, { value: 6, label: "Italian" }
        ] },
        { id: "country", label: "Country", type: "choice", value: 103, options: [
          { value: 103, label: "United States" }, { value: 39, label: "Great Britain" }, { value: 36, label: "Japan" }
        ] },
        { id: "time_zone", label: "Time zone", type: "choice", value: 4, options: [
          { value: 3, label: "(GMT-08:00) Pacific Time" }, { value: 4, label: "(GMT-07:00) Mountain Time" },
          { value: 25, label: "(GMT) Greenwich Mean Time" }
        ] },
        { id: "dst_off", label: "Disable daylight saving time", type: "bool", value: false },
        { id: "clock_24h", label: "24-hour clock", type: "bool", value: false },
        { id: "av_region", label: "AV region", type: "choice", value: 0x00400100, options: [
          { value: 0x00400100, label: "NTSC" }, { value: 0x00400200, label: "NTSC-J" },
          { value: 0x00400400, label: "PAL" }, { value: 0x00800300, label: "PAL 50Hz" }
        ] },
        { id: "resolution", label: "Resolution", type: "choice", value: 2, options: [
          { value: 1, label: "640x480" }, { value: 2, label: "1280x720" }, { value: 3, label: "1920x1080" }
        ] },
        { id: "widescreen", label: "Widescreen", type: "bool", value: true },
        { id: "audio_mono", label: "Mono", type: "bool", value: false },
        { id: "dolby_pro_logic", label: "Dolby Pro Logic", type: "bool", value: false },
        { id: "dolby_digital", label: "Dolby Digital", type: "bool", value: true },
        { id: "music_volume", label: "Music player volume", type: "float", value: 1 },
        { id: "parental_control", label: "Parental control", type: "bool", value: false },
        { id: "mac_address", label: "MAC address", type: "text", value: "7C:ED:8D:12:34:56", readOnly: true }
      ]
    },
    timeScalar: 1,
    recentTitles: [
      { name: "Sonic Generations", path: "/Games/Sonic Generations (World).iso", titleId: "58410A5A", lastPlayed: 1791530000, icon: mockArt("sonic-generations") || "/xennative-icon-dark.webp", dlcCount: 1, achievements: { unlocked: 12, total: 50, score: 175, maxScore: 1000 } },
      { name: "Just Cause 2", path: "/Games/Just Cause 2.iso", titleId: "54510896", lastPlayed: 1791440000, icon: mockArt("just-cause-2"), achievements: { unlocked: 3, total: 49, score: 45, maxScore: 1000 } },
      { name: "Viva Piñata", path: "/Games/Viva Pinata.iso", lastPlayed: 1790900000, icon: mockArt("viva-pinata") },
      { name: "Red Dead Redemption", path: "/Games/Red Dead Redemption.iso", lastPlayed: 1790500000, icon: mockArt("red-dead-redemption"), achievements: { unlocked: 0, total: 50, score: 0, maxScore: 1000 } },
      { name: "Gears of War 3", path: "/Games/Gears of War 3.iso", lastPlayed: 1790100000, icon: mockArt("gears-of-war-3"), achievements: { unlocked: 7, total: 50, score: 80, maxScore: 1000 } },
      { name: "Halo 3", path: "/Games/Halo 3.iso", titleId: "4D5307E6", lastPlayed: 1789900000, icon: mockArt("halo-3"), dlcCount: 2, updateCount: 1, achievements: { unlocked: 1, total: 49, score: 5, maxScore: 1000 } },
      { name: "Assassin's Creed", path: "/Games/Assassins Creed.iso", lastPlayed: 1789000000, icon: mockArt("assassins-creed") },
      { name: "Ultra Street Fighter IV", path: "/Games/USF4.iso", lastPlayed: 1788000000, icon: mockArt("ultra-street-fighter-iv"), achievements: { unlocked: 20, total: 50, score: 310, maxScore: 1000 } },
      { name: "LEGO Star Wars II", path: "/Games/LEGO Star Wars II.iso", lastPlayed: 1787000000, icon: mockArt("lego-star-wars-ii") }
    ],
    gameFolders: {
      folders: ["/Users/you/XenNative/games", "/Volumes/Games/Xbox 360"],
      defaultFolder: "/Users/you/XenNative/games",
      scanning: false,
      found: 0,
      checked: 0,
      total: 0
    },
    musicPlayer: { available: true, state: "idle", volume: 1 },
    audioOutputs: [
      {
        name: "Mac Speakers",
        isDefault: true,
        channels: 2,
        isSurround: false,
        supportsPassthrough: false,
        channelNames: ["Left", "Right"]
      },
      {
        name: "Studio Display Speakers",
        isDefault: false,
        channels: 2,
        isSurround: false,
        supportsPassthrough: false,
        channelNames: ["Left", "Right"]
      },
      {
        name: "HDMI Receiver",
        isDefault: false,
        channels: 6,
        isSurround: true,
        supportsPassthrough: true,
        channelNames: ["Front Left", "Front Right", "Center", "Subwoofer", "Surround Left", "Surround Right"]
      }
    ],
    audioInputs: [
      { name: "Mac Microphone", channels: 1, isDefault: true, isUsbMic: false },
      { name: "USB Microphone", channels: 2, isDefault: false, isUsbMic: true }
    ],
    speakerTest: { running: false, channel: -1, mode: "", requestedAc3: false },
    kinect: { connected: true, audioPresent: true, motorPresent: true, model: "1414" },
    // In the browser the sounds come from public/dash-sounds if a developer
    // put them there (never committed).
    dashSounds: {
      status: "missing",
      error: "",
      pack: "Xbox 360 Blades",
      author: "squabbled",
      site: "DeckThemes"
    },
    profiles: [
      {
        xuid: "E030000012345678",
        gamertag: "Player One",
        slot: 0,
        picture: mockAvatar,
        stats: { games: 10, gamerscore: 1250, achievements: 56 }
      },
      { xuid: "E030000087654321", gamertag: "Player Two", slot: -1, picture: "" }
    ],
    gamerPictures: {
      status: "missing",
      error: "",
      pictures: 0,
      titles: 0,
      bytes: 0,
      received: 0,
      total: 26719913,
      collection: "Xbox 360 Profile Picture Collection",
      site: "the Internet Archive"
    },
    // true skips the first-run media offer; set asked to false with the media
    // above still "missing" to see it.
    firstRunMedia: { asked: true },
    gameConfig: null,
    dataFolder: "/Users/you/XenNative",
    defaultDataFolder: "/Users/you/XenNative",
    systemLanguages: [],
    appVersion: "1.0.0",
    appBuild: "202612180900",
    buildChannel: "release",
    updater: { available: true, asked: true, channel: "release", defaultChannel: "release" },
    localNetwork: { available: true, asked: true },
    storagePaths: {
      storage_root: "/Users/you/XenNative",
      content_root: "/Users/you/XenNative/content",
      cache_root: "/Users/you/XenNative/cache_host",
      save_root: "/Users/you/XenNative/saves",
      install_root: "/Users/you/XenNative"
    },
    installedContent: [
      {
        xuid: "E030000012345678",
        titleId: "4D5307E6",
        titleName: "Halo 3",
        icon: mockArt("halo-3"),
        kind: "dlc",
        contentType: "00000002",
        fileName: "4D5307E6_MAP_PACK_A",
        name: "Halo 3 Map Pack A",
        bytes: 492_000_000,
        path: "/Users/you/XenNative/content/E030000012345678/4D5307E6/00000002/4D5307E6_MAP_PACK_A"
      },
      {
        xuid: "E030000012345678",
        titleId: "4D5307E6",
        titleName: "Halo 3",
        icon: mockArt("halo-3"),
        kind: "dlc",
        contentType: "00000002",
        fileName: "4D5307E6_MAP_PACK_B",
        name: "Halo 3 Map Pack B",
        bytes: 518_000_000,
        path: "/Users/you/XenNative/content/E030000012345678/4D5307E6/00000002/4D5307E6_MAP_PACK_B"
      },
      {
        xuid: "E030000012345678",
        titleId: "4D5307E6",
        titleName: "Halo 3",
        icon: mockArt("halo-3"),
        kind: "update",
        contentType: "000B0000",
        fileName: "TU_4D5307E6_03",
        name: "Halo 3 Title Update 3",
        bytes: 8_400_000,
        path: "/Users/you/XenNative/content/E030000012345678/4D5307E6/000B0000/TU_4D5307E6_03"
      },
      {
        xuid: "E030000012345678",
        titleId: "58410A5A",
        titleName: "Sonic Generations",
        icon: mockArt("sonic-generations") || "/xennative-icon-dark.webp",
        kind: "dlc",
        contentType: "00000002",
        fileName: "58410A5A_CASINO",
        name: "Sonic Generations Casino Pack",
        bytes: 41_500_000,
        path: "/Users/you/XenNative/content/E030000012345678/58410A5A/00000002/58410A5A_CASINO"
      }
    ],
    achievementTitles: [
      {
        titleId: "4D5307E6",
        name: "Halo 3",
        icon: mockArt("halo-3"),
        xuid: "E030000012345678",
        gamertag: "Player One",
        unlocked: 1,
        total: 58,
        score: 20,
        maxScore: 1000,
        lastPlayed: 1789900000,
        items: [
          {
            id: 1,
            name: "Landfall",
            description: "Finish the first campaign mission on any difficulty.",
            unachieved: "Finish the first campaign mission on any difficulty.",
            gamerscore: 20,
            unlocked: true,
            unlockedOnline: false,
            secret: false,
            unlockTime: 1789900000,
            icon: ""
          },
          {
            id: 2,
            name: "Holdout",
            description: "Finish the second campaign mission on any difficulty.",
            unachieved: "Finish the second campaign mission on any difficulty.",
            gamerscore: 20,
            unlocked: false,
            unlockedOnline: false,
            secret: false,
            unlockTime: 0,
            icon: ""
          },
          {
            id: 3,
            name: "Iron",
            description: "Find the Iron skull on the first mission.",
            unachieved: "",
            gamerscore: 20,
            unlocked: false,
            unlockedOnline: false,
            secret: true,
            unlockTime: 0,
            icon: ""
          }
        ]
      },
      {
        titleId: "58410A5A",
        name: "Sonic Generations",
        icon: mockArt("sonic-generations") || "/xennative-icon-dark.webp",
        xuid: "E030000012345678",
        gamertag: "Player One",
        unlocked: 2,
        total: 50,
        score: 60,
        maxScore: 1000,
        lastPlayed: 1791530000,
        items: [
          {
            id: 1,
            name: "Green Hill Zone",
            description: "Clear the first act of Green Hill Zone.",
            unachieved: "Clear the first act of Green Hill Zone.",
            gamerscore: 30,
            unlocked: true,
            unlockedOnline: false,
            secret: false,
            unlockTime: 1791530000,
            icon: ""
          },
          {
            id: 2,
            name: "Chemical Plant Zone",
            description: "Clear Chemical Plant Zone.",
            unachieved: "Clear Chemical Plant Zone.",
            gamerscore: 30,
            unlocked: true,
            unlockedOnline: true,
            secret: false,
            unlockTime: 0,
            icon: ""
          },
          {
            id: 3,
            name: "Red Ring Rush",
            description: "Collect every Red Ring in a single act.",
            unachieved: "Collect every Red Ring in a single act.",
            gamerscore: 40,
            unlocked: false,
            unlockedOnline: false,
            secret: false,
            unlockTime: 0,
            icon: ""
          }
        ]
      }
    ],
    sponsor: {
      active: false,
      github: { pending: false, validating: false, signedIn: false, active: false, login: "", userCode: "", error: "" },
      patreon: { pending: false, validating: false, signedIn: false, active: false, login: "", userCode: "", error: "" }
    },
    allGames: []
  };
  // The folder holds a few games not played yet, besides the played ones.
  state.allGames = [
    ...state.recentTitles,
    ...[
      ["Alan Wake", "alan-wake"],
      ["Bayonetta", "bayonetta"],
      ["Crackdown", "crackdown"],
      ["Dead Rising", "dead-rising"],
      ["Fable II", "fable-ii"],
      ["Mass Effect", "mass-effect"]
    ].map(([name, slug]) => ({
      name,
      path: `/Volumes/Games/Xbox 360/${name}.iso`,
      lastPlayed: 0,
      icon: mockArt(slug)
    })),
    ...[1, 2, 3].map((disc) => ({
      name: "Final Fantasy XIII",
      path: `/Volumes/Games/Xbox 360/Final Fantasy XIII (USA) (Disc ${disc}).iso`,
      lastPlayed: 0,
      icon: mockArt("final-fantasy-xiii"),
      disc
    }))
  ];
  state.controllers[0].outputs = state.rebind.outputs;
  return state;
}

function mockRestartRequired(
  state: NativeState,
  titleId: string,
  values: Record<string, unknown>,
  console: GameConfig["console"]
): boolean {
  if (!state.titleOpen || !titleId) return false;
  const running = state.recentTitles.find((game) => game.name === state.titleName);
  if (running?.titleId !== titleId) return false;
  return !!console?.resolution || Object.keys(values).some((name) => NEXT_LAUNCH.has(name));
}

export function mockApply(state: NativeState, message: NativeMessage): NativeState {
  switch (message.op) {
    case "gameConfig":
      return {
        ...state,
        gameConfig: { titleId: message.titleId, values: {}, console: {}, restartRequired: false }
      };
    case "gameConfigSet": {
      const values = { ...(state.gameConfig?.titleId === message.titleId ? state.gameConfig.values : {}) };
      values[message.name] = message.value;
      const console = state.gameConfig?.titleId === message.titleId ? state.gameConfig.console : {};
      return {
        ...state,
        gameConfig: {
          titleId: message.titleId,
          values,
          console,
          restartRequired: mockRestartRequired(state, message.titleId, values, console)
        }
      };
    }
    case "gameConfigReset": {
      const values = { ...(state.gameConfig?.titleId === message.titleId ? state.gameConfig.values : {}) };
      delete values[message.name];
      const console = state.gameConfig?.titleId === message.titleId ? state.gameConfig.console : {};
      return {
        ...state,
        gameConfig: {
          titleId: message.titleId,
          values,
          console,
          restartRequired: mockRestartRequired(state, message.titleId, values, console)
        }
      };
    }
    case "gameConfigResetAll":
      return {
        ...state,
        gameConfig: { titleId: message.titleId, values: {}, console: {}, restartRequired: false }
      };
    case "gameConsoleSet": {
      const values = state.gameConfig?.titleId === message.titleId ? state.gameConfig.values : {};
      const console = { resolution: message.value };
      return {
        ...state,
        gameConfig: {
          titleId: message.titleId,
          values,
          console,
          restartRequired: mockRestartRequired(state, message.titleId, values, console)
        }
      };
    }
    case "gameConsoleReset": {
      const values = state.gameConfig?.titleId === message.titleId ? state.gameConfig.values : {};
      return {
        ...state,
        gameConfig: {
          titleId: message.titleId,
          values,
          console: {},
          restartRequired: mockRestartRequired(state, message.titleId, values, {})
        }
      };
    }
    case "profilePicture":
      return {
        ...state,
        profiles: state.profiles.map((p) => (p.xuid === message.xuid ? { ...p, picture: message.picture } : p))
      };
    case "gamerPicturesDelete":
      return { ...state, gamerPictures: { ...state.gamerPictures, status: "missing", pictures: 0, titles: 0, bytes: 0 } };
    case "gamerPicturesReveal":
      return state;
    case "gamerPicturesDownload":
      return { ...state, gamerPictures: { ...state.gamerPictures, status: "downloading", received: 12_000_000 } };
    case "pickDataFolder":
      return { ...state, dataFolder: "/Volumes/Games/XenNative Data" };
    case "gameFolderAdd":
      return { ...state, gameFolders: { ...state.gameFolders, folders: [...state.gameFolders.folders, "/Volumes/Games"] } };
    case "gameFolderRemove":
      return {
        ...state,
        gameFolders: {
          ...state.gameFolders,
          folders:
            message.path === state.gameFolders.defaultFolder
              ? state.gameFolders.folders
              : state.gameFolders.folders.filter((f) => f !== message.path)
        }
      };
    case "pickFolder": {
      const cvar = state.cvars[message.name];
      if (!cvar) return state;
      const chosen = "/Volumes/Games/Chosen";
      const storageKey = message.name as keyof NativeState["storagePaths"];
      const storagePaths =
        storageKey in state.storagePaths
          ? { ...state.storagePaths, [storageKey]: chosen }
          : state.storagePaths;
      return {
        ...state,
        storagePaths,
        cvars: { ...state.cvars, [message.name]: { ...cvar, value: chosen, changed: true } }
      };
    }
    case "revealFolder":
      return state;
    case "installedContentReveal":
      return state;
    case "installedContentRefresh":
      return state;
    case "installedContentDelete": {
      const remaining = state.installedContent.filter(
        (item) =>
          !(
            item.xuid === message.xuid &&
            item.titleId === message.titleId &&
            item.contentType === message.contentType &&
            item.fileName === message.fileName
          )
      );
      const countFor = (titleId: string | undefined, kind: "dlc" | "update") =>
        titleId
          ? remaining.filter((item) => item.titleId === titleId && item.kind === kind).length
          : 0;
      const updateGame = (game: NativeState["allGames"][number]) => {
        if (!game.titleId) return game;
        const dlcCount = countFor(game.titleId, "dlc");
        const updateCount = countFor(game.titleId, "update");
        return {
          ...game,
          dlcCount: dlcCount || undefined,
          updateCount: updateCount || undefined
        };
      };
      return {
        ...state,
        installedContent: remaining,
        recentTitles: state.recentTitles.map(updateGame),
        allGames: state.allGames.map(updateGame)
      };
    }
    case "speakerTest": {
      if (message.action === "stop") {
        return {
          ...state,
          speakerTest: { running: false, channel: -1, mode: "", requestedAc3: false }
        };
      }
      const mode =
        String(state.cvars.audio_surround_mode?.value ?? "auto") === "stereo"
          ? "stereo"
          : String(state.cvars.audio_surround_mode?.value ?? "auto") === "ac3"
            ? "ac3"
            : "pcm51";
      return {
        ...state,
        speakerTest: {
          running: true,
          channel: 0,
          mode,
          requestedAc3: mode === "ac3"
        }
      };
    }
    case "localNetworkOffer":
      return {
        ...state,
        localNetwork: { ...state.localNetwork, asked: true },
        cvars: state.cvars.local_network_permission_asked
          ? {
              ...state.cvars,
              local_network_permission_asked: {
                ...state.cvars.local_network_permission_asked,
                value: true,
                changed: true
              }
            }
          : state.cvars
      };
    case "setUpdateChannel":
      return {
        ...state,
        updater: { ...state.updater, channel: message.channel }
      };
    case "sponsorSignIn": {
      const provider = message.provider;
      return {
        ...state,
        sponsor: {
          ...state.sponsor,
          [provider]: {
            ...state.sponsor[provider],
            pending: true,
            validating: false,
            active: false,
            userCode: "",
            error: ""
          }
        }
      };
    }
    case "sponsorSignOut": {
      const provider = message.provider;
      const cleared = {
        pending: false,
        validating: false,
        signedIn: false,
        active: false,
        login: "",
        userCode: "",
        error: ""
      };
      const github = provider === "github" ? cleared : state.sponsor.github;
      const patreon = provider === "patreon" ? cleared : state.sponsor.patreon;
      return {
        ...state,
        sponsor: { active: github.active || patreon.active, github, patreon }
      };
    }
    case "updateOffer":
      return {
        ...state,
        updater: { ...state.updater, asked: true },
        cvars: state.cvars.check_for_updates
          ? {
              ...state.cvars,
              check_for_updates: { ...state.cvars.check_for_updates, value: message.schedule }
            }
          : state.cvars
      };
    case "firstRunMedia":
      return {
        ...state,
        firstRunMedia: { asked: true },
        dashSounds:
          message.action === "download" && state.dashSounds.status !== "ready"
            ? { ...state.dashSounds, status: "downloading" }
            : state.dashSounds,
        gamerPictures:
          message.action === "download" && state.gamerPictures.status !== "ready"
            ? {
                ...state.gamerPictures,
                status: "downloading",
                received: state.gamerPictures.received || 12_000_000
              }
            : state.gamerPictures
      };
    case "dashSounds":
      return message.action === "download" && state.dashSounds.status !== "ready"
        ? { ...state, dashSounds: { ...state.dashSounds, status: "downloading" } }
        : state;
    case "set": {
      const cvar = state.cvars[message.name];
      if (!cvar) return state;
      const next = { ...state, cvars: { ...state.cvars, [message.name]: { ...cvar, value: message.value, changed: true } } };
      if (message.name === "gpu") {
        next.selectedRenderer = "metal";
      }
      return next;
    }
    case "reset": {
      const cvar = state.cvars[message.name];
      if (!cvar) return state;
      return { ...state, cvars: { ...state.cvars, [message.name]: { ...cvar, value: cvar.defaultValue, changed: true } } };
    }
    case "resetAll": {
      const cvars = { ...state.cvars };
      for (const [name, cvar] of Object.entries(cvars)) {
        if (keptByResetAll(cvar)) continue;
        if (cvar.value !== cvar.defaultValue) cvars[name as CvarName] = { ...cvar, value: cvar.defaultValue, changed: true };
      }
      return { ...state, cvars };
    }
    case "console":
      return {
        ...state,
        console: {
          ...state.console,
          fields: state.console.fields.map((f) => (f.id === message.id ? { ...f, value: message.value } : f))
        }
      };
    case "profileSignIn":
      return {
        ...state,
        profiles: state.profiles.map((p) =>
          p.xuid === message.xuid ? { ...p, slot: message.slot } : p.slot === message.slot ? { ...p, slot: -1 } : p
        )
      };
    case "profileSignOut":
      return { ...state, profiles: state.profiles.map((p) => (p.xuid === message.xuid ? { ...p, slot: -1 } : p)) };
    case "profileRename":
      return {
        ...state,
        profiles: state.profiles.map((p) => (p.xuid === message.xuid ? { ...p, gamertag: message.gamertag } : p))
      };
    case "profileDelete":
      return { ...state, profiles: state.profiles.filter((p) => p.xuid !== message.xuid) };
    case "profileCreate":
      return {
        ...state,
        profiles: [
          ...state.profiles,
          { xuid: `E0300000${Date.now().toString(16).slice(-8).toUpperCase()}`, gamertag: message.gamertag, slot: -1, picture: "" }
        ]
      };
    case "hotkey":
      return { ...state, hotkeys: state.hotkeys.map((h) => (h.id === message.id ? { ...h, enabled: message.enabled } : h)) };
    case "assign": {
      const { from, to } = message;
      if (from === to) return state;
      const controllers = state.controllers.map((controller) => ({
        ...controller,
        outputs: controller.outputs ? [...controller.outputs] : []
      }));
      const source = controllers[from];
      const target = controllers[to];
      const outputs =
        source.outputs?.length ? source.outputs : state.rebind.outputs;
      controllers[to] = { ...source, slot: to, outputs };
      controllers[from] = { ...target, slot: from };
      return {
        ...state,
        controllers,
        rebind: {
          ...state.rebind,
          slot: to,
          name: source.name,
          outputs,
          capturing: "",
          capturingSlot: -1
        }
      };
    }
    case "rebind": {
      const slot = message.slot ?? state.rebind.slot;
      return {
        ...state,
        rebind: { ...state.rebind, slot, capturing: message.output, capturingSlot: slot }
      };
    }
    case "rebindCancel":
      return { ...state, rebind: { ...state.rebind, capturing: "", capturingSlot: -1 } };
    case "keyboardReset": {
      const cvars = { ...state.cvars };
      for (const [name, cvar] of Object.entries(cvars)) {
        if (name.startsWith("keybind_")) {
          cvars[name as keyof typeof cvars] = { ...cvar, value: cvar.defaultValue, changed: false };
        }
      }
      return { ...state, cvars };
    }
    case "action":
      if (message.id === "timeScalar" && typeof message.value === "number") {
        const cvar = state.cvars.time_scalar;
        return {
          ...state,
          timeScalar: message.value,
          cvars: cvar
            ? { ...state.cvars, time_scalar: { ...cvar, value: message.value, changed: true } }
            : state.cvars
        };
      }
      if (message.id === "kinectPreviewStart" || message.id === "kinectPreviewStop") {
        return state;
      }
      if (message.id === "testKinectTilt") {
        return state;
      }
      return state;
    default:
      return state;
  }
}

/** Sample sponsors for the About screen on the dev server. */
export const mockSponsors = [
  {
    name: "XenNative supporters",
    url: "https://github.com/sponsors/YanxReal"
  }
];

/** Sample contributors for the About screen on the dev server. */
export const mockContributors = [
  {
    name: "XenNative contributors",
    url: "https://github.com/YanxReal/XenNative/blob/main/CONTRIBUTORS.md"
  }
];

/** A few entries for the Acknowledgements sub-blade on the dev server, which
    has no collected acknowledgements.json. */
export const mockAcknowledgements = [
  {
    name: "Xenia Canary",
    license: "BSD-3-Clause",
    url: "https://github.com/xenia-canary/xenia-canary",
    note: "XenNative is a macOS port of Xenia Canary.",
    text: "Copyright (c) 2015, Ben Vanik.\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:\n\n* Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer."
  },
  {
    name: "Xenia Edge",
    license: "BSD-3-Clause",
    url: "https://github.com/has207/xenia-edge",
    note: "Selected macOS and general fixes ported into XenNative.",
    text: "Copyright (c) Xenia Edge contributors.\nAll rights reserved.\n\nReleased under the BSD 3-Clause license; see the Xenia Edge repository for the full text."
  },
  {
    name: "macXenos",
    license: "BSD-3-Clause",
    url: "https://github.com/bourbonicfisky/macXenos",
    note: "The Mac port of Xenia Canary that XenNative started from: its app shell, dashboard and Metal work are the foundation of this project.",
    text: "Copyright (c) macXenos contributors.\nAll rights reserved.\n\nReleased under the BSD 3-Clause license; see the macXenos repository for the full text."
  },
  {
    name: "SDL2",
    license: "Zlib",
    url: "https://www.libsdl.org",
    note: "",
    text: "Copyright (C) 1997-2025 Sam Lantinga <slouken@libsdl.org>\n\nThis software is provided 'as-is', without any express or implied warranty."
  },
  {
    name: "Sparkle",
    license: "MIT",
    url: "https://sparkle-project.org",
    note: "",
    text: "Copyright (c) 2006-2013 Andy Matuschak.\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software."
  }
];
