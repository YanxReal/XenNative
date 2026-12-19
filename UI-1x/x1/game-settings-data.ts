import type { CvarName, CvarValue, NativeState } from "@bridge/native";
import { t, type MessageKey } from "@app/i18n";

/* ==========================================================================
   The per-game settings catalogue: the settings people actually touch per
   title, grouped like the dashboard's own categories. Anything not listed
   here still appears under Advanced. The console's video mode is the one
   non-cvar per-title setting, stored as [Console] in the same file.
   ========================================================================== */

export type GameGroup =
  | "resolution"
  | "graphics"
  | "audio"
  | "controllers"
  | "performance"
  | "compatibility"
  | "advanced";

export type GameSettingSpec = {
  name: CvarName;
  group: Exclude<GameGroup, "advanced">;
  labelKey?: MessageKey;
  control?: "toggle" | "choice" | "slider" | "text";
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  /** The Y half of a paired setting (internal resolution). */
  pair?: CvarName;
  when?: (state: NativeState) => boolean;
};

const percent = (value: number) => `${Math.round(value)}%`;
const multiplier = (value: number) => `${Number(value).toFixed(2)}×`;
const hertz = (value: number) => `${Math.round(value)} Hz`;
const frames = (value: number) => `${Math.round(value)} frames`;
const decimals = (value: number) => Number(value).toFixed(2);
const scale = (value: number) => `${Math.round(value)}x`;

export const GAME_SETTING_SPECS: GameSettingSpec[] = [
  // Resolution and the picture the game is rendered at.
  {
    name: "draw_resolution_scale_x",
    pair: "draw_resolution_scale_y",
    group: "resolution",
    labelKey: "graphics.internalResolution",
    control: "slider",
    min: 1,
    max: 3,
    step: 1,
    format: scale
  },
  {
    name: "postprocess_scaling_and_sharpening",
    group: "resolution",
    labelKey: "graphics.upscaling",
    control: "choice"
  },
  {
    name: "postprocess_ffx_fsr_sharpness_reduction",
    group: "resolution",
    labelKey: "graphics.fsrSharpnessReduction",
    control: "slider",
    min: 0,
    max: 1,
    step: 0.05,
    format: decimals
  },
  {
    name: "postprocess_ffx_cas_additional_sharpness",
    group: "resolution",
    labelKey: "graphics.casExtraSharpness",
    control: "slider",
    min: 0,
    max: 1,
    step: 0.05,
    format: decimals
  },
  {
    name: "postprocess_antialiasing",
    group: "resolution",
    labelKey: "graphics.antialiasing.label",
    control: "choice"
  },
  {
    name: "vsync",
    group: "resolution",
    labelKey: "graphics.refreshRate",
    control: "choice"
  },
  {
    name: "limit_uncapped_games",
    group: "resolution",
    labelKey: "graphics.uncapped.label"
  },
  {
    name: "uncapped_games_fps",
    group: "resolution",
    labelKey: "graphics.uncapped.customField",
    control: "slider",
    min: 30,
    max: 240,
    step: 1,
    format: hertz
  },
  {
    name: "window_guest_resolution_mode",
    group: "resolution",
    labelKey: "graphics.windowSize",
    control: "choice"
  },

  // Screen picture and layout.
  {
    name: "fullscreen",
    group: "graphics",
    labelKey: "graphics.startInFullScreen"
  },
  {
    name: "present_letterbox",
    group: "graphics",
    labelKey: "graphics.screen.aspectRatio",
    control: "choice"
  },
  {
    name: "postprocess_dither",
    group: "graphics",
    labelKey: "graphics.screen.dither"
  },
  {
    name: "show_fps",
    group: "graphics",
    labelKey: "graphics.fpsCounter"
  },
  {
    name: "metal_unwritten_interpolators",
    group: "graphics",
    labelKey: "graphics.unsetInputs.label",
    control: "choice"
  },
  {
    name: "metal_msaa_clear_fold",
    group: "graphics",
    labelKey: "graphics.foldMultisampledClears"
  },
  {
    name: "metal_raster_sync_skip",
    group: "graphics",
    labelKey: "graphics.skipUnchangedSyncs"
  },
  {
    name: "metal_resolve_span_coalesce",
    group: "graphics",
    labelKey: "graphics.coalesceResolveRows"
  },
  {
    name: "metal_raster_mark_skip",
    group: "graphics",
    labelKey: "graphics.skipRedundantTileMarking"
  },
  {
    name: "metal_stencil_export",
    group: "graphics",
    labelKey: "graphics.singlePassDepthStencil"
  },
  {
    name: "metal_completion_wait_exports",
    group: "graphics",
    labelKey: "graphics.serialize.label"
  },
  {
    name: "metal_memexport_raster_mode",
    group: "graphics",
    labelKey: "graphics.experimental.rasterExports",
    control: "choice"
  },
  {
    name: "metal_fsr_half_precision",
    group: "graphics",
    labelKey: "graphics.fsrInHalfPrecision"
  },

  // Audio.
  {
    name: "volume",
    group: "audio",
    labelKey: "pref.volume",
    control: "slider",
    min: 0,
    max: 100,
    step: 1,
    format: percent
  },
  { name: "mute", group: "audio", labelKey: "audio.gameSound" },
  { name: "apu", group: "audio", labelKey: "audio.output", control: "choice" },
  {
    name: "apu_max_queued_frames",
    group: "audio",
    labelKey: "audio.latency",
    control: "slider",
    min: 4,
    max: 64,
    step: 1,
    format: frames
  },
  { name: "xma_decoder", group: "audio", labelKey: "audio.decoder", control: "choice" },
  {
    name: "use_dedicated_xma_thread",
    group: "audio",
    labelKey: "audio.decodeOnItsOwnThread"
  },
  { name: "enable_xmp", group: "audio", labelKey: "audio.musicPlayer" },

  // Controller behaviour per game.
  { name: "vibration", group: "controllers", labelKey: "controller.vibration" },
  {
    name: "left_stick_deadzone_percentage",
    group: "controllers",
    labelKey: "controller.leftStickDeadZone",
    control: "slider",
    min: 0,
    max: 1,
    step: 0.01,
    format: percent
  },
  {
    name: "right_stick_deadzone_percentage",
    group: "controllers",
    labelKey: "controller.rightStickDeadZone",
    control: "slider",
    min: 0,
    max: 1,
    step: 0.01,
    format: percent
  },
  {
    name: "left_stick_anti_deadzone_percentage",
    group: "controllers",
    labelKey: "controller.antiDeadzone.leftTitle",
    control: "slider",
    min: 0,
    max: 1,
    step: 0.01,
    format: percent
  },
  {
    name: "right_stick_anti_deadzone_percentage",
    group: "controllers",
    labelKey: "controller.antiDeadzone.rightTitle",
    control: "slider",
    min: 0,
    max: 1,
    step: 0.01,
    format: percent
  },
  { name: "guide_button", group: "controllers", labelKey: "controller.guideButton" },
  { name: "controller_hotkeys", group: "controllers", labelKey: "controller.hotkeys" },
  { name: "hid", group: "controllers", labelKey: "controller.inputSystem", control: "choice" },

  // CPU speed and scheduling.
  {
    name: "time_scalar",
    group: "performance",
    labelKey: "cpu.gameSpeed",
    control: "slider",
    min: 0.25,
    max: 4,
    step: 0.25,
    format: multiplier
  },
  {
    name: "guest_thread_qos",
    group: "performance",
    labelKey: "cpu.threadScheduling",
    control: "choice"
  },
  {
    name: "guest_thread_qos_class",
    group: "performance",
    labelKey: "cpu.threadPriority",
    control: "choice"
  },
  {
    name: "ignore_thread_affinities",
    group: "performance",
    labelKey: "cpu.ignoreThreadPlacement"
  },
  {
    name: "ignore_thread_priorities",
    group: "performance",
    labelKey: "cpu.ignoreThreadPriorities"
  },
  {
    name: "ignore_trap_instructions",
    group: "performance",
    labelKey: "cpu.skipDebugTraps"
  },

  // The switches people flip when one game misbehaves.
  { name: "clock_no_scaling", group: "compatibility", labelKey: "cpu.useHostClock" },
  { name: "clock_source_raw", group: "compatibility", labelKey: "cpu.readTheHardwareTimer" },
  {
    name: "disable_context_promotion",
    group: "compatibility",
    labelKey: "cpu.disableContextPromotion"
  },
  {
    name: "disable_prefetch_and_cachecontrol",
    group: "compatibility",
    labelKey: "cpu.skipCacheHints"
  },
  { name: "apply_patches", group: "compatibility", labelKey: "cpu.applyGamePatches" },
  { name: "allow_plugins", group: "compatibility", labelKey: "cpu.loadPluginsAndTrainers" }
];

export const GAME_GROUP_ORDER: GameGroup[] = [
  "resolution",
  "graphics",
  "audio",
  "controllers",
  "performance",
  "compatibility",
  "advanced"
];

export const GAME_GROUP_LABEL: Record<GameGroup, MessageKey> = {
  resolution: "gameConfig.group.resolution",
  graphics: "gameConfig.group.graphics",
  audio: "gameConfig.group.audio",
  controllers: "gameConfig.group.controllers",
  performance: "gameConfig.group.performance",
  compatibility: "gameConfig.group.compatibility",
  advanced: "gameConfig.group.advanced"
};

export const GAME_SETTING_BY_NAME = new Map<CvarName, GameSettingSpec>(
  GAME_SETTING_SPECS.map((spec) => [spec.name, spec])
);

export const GAME_PAIR_BY_NAME = new Map<CvarName, CvarName>(
  GAME_SETTING_SPECS.filter((spec) => spec.pair).map((spec) => [spec.name, spec.pair!])
);

/** Every name the curated groups own, including the second half of a pair. */
export const GAME_CURATED_NAMES = new Set<CvarName>(
  GAME_SETTING_SPECS.flatMap((spec) =>
    spec.pair ? [spec.name, spec.pair] : [spec.name]
  )
);

/** The Y half is edited through its X card, never as a card of its own. */
export const GAME_SECONDARY_NAMES = new Set<CvarName>(
  GAME_SETTING_SPECS.flatMap((spec) => (spec.pair ? [spec.pair] : []))
);

export const GAME_GROUP_BY_NAME = new Map<CvarName, GameGroup>();
export const GAME_PRIMARY_BY_NAME = new Map<CvarName, CvarName>();
for (const spec of GAME_SETTING_SPECS) {
  GAME_GROUP_BY_NAME.set(spec.name, spec.group);
  GAME_PRIMARY_BY_NAME.set(spec.name, spec.name);
  if (spec.pair) {
    GAME_GROUP_BY_NAME.set(spec.pair, spec.group);
    GAME_PRIMARY_BY_NAME.set(spec.pair, spec.name);
  }
}

export function gameGroupOf(name: CvarName): GameGroup {
  return GAME_GROUP_BY_NAME.get(name) ?? "advanced";
}

/** A card's identity: the Y half of a pair belongs to the X card. */
export function primaryGameSetting(name: CvarName): CvarName {
  return GAME_PRIMARY_BY_NAME.get(name) ?? name;
}

export function gameSpecLabel(spec: GameSettingSpec | undefined, name: CvarName): string {
  return spec?.labelKey ? t(spec.labelKey) : humanizeName(name);
}

function humanizeName(name: string): string {
  return name
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function gameSpecValueFormat(
  spec: GameSettingSpec | undefined,
  value: CvarValue
): string {
  if (!spec?.format) return String(value);
  return typeof value === "number" ? spec.format(value) : String(value);
}
