import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  getNative,
  send,
  setCvar,
  useNative,
  type ConsoleField,
  type CvarName,
  type CvarValue as CvarValueType
} from "@bridge/native";
import { t } from "@app/i18n";
import {
  PREFERENCE_CHOICES,
  PREFERENCE_NAMES,
  choiceText,
  setPreference,
  usePreferences,
  type ChoicePref,
  type Preferences
} from "@app/ui/preferences";
import { useX1 } from "./store";
import { NEXT_LAUNCH } from "./meta";
import { playSound } from "@app/ui/sound";
import { IconChevron } from "./icons";

/* ==========================================================================
   The Xbox One-style dashboard's own controls.

   Everything here is new: the rows, the segmented choices, the sliders, the
   path and text fields, the dialog and the toast. Native state and messages
   are the only things shared with the rest of the app.
   ========================================================================== */

export type Option = {
  value: CvarValueType;
  label: string;
  short?: string;
  recommended?: boolean;
};

/** "draw_resolution_scale_x" -> "Draw resolution scale x". */
export function humanize(name: string): string {
  const special: Record<string, string> = {
    gpu: "GPU",
    apu: "APU",
    hid: "Input system",
    xma_decoder: "XMA decoder",
    vsync: "VSync",
    fps: "FPS",
    hdr: "HDR",
    fsr: "FSR",
    cas: "CAS",
    sdl: "SDL",
    nop: "None",
    any: "Automatic",
    fxaa: "FXAA",
    fxaa_extreme: "FXAA extreme",
    metalfx: "MetalFX"
  };
  if (special[name]) return special[name];
  const words = name.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
  return words.charAt(0).toLocaleUpperCase() + words.slice(1);
}

/** Enum values written as "Use: [a, b, c]" in a cvar description. */
export function parseOptions(description: string): Option[] | null {
  const match = /Use:\s*\[([^\]]+)\]/i.exec(description);
  if (!match) return null;
  const values = match[1]
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (values.length < 2) return null;
  return values.map((value) => ({ value, label: humanize(value) }));
}

/** Enums whose descriptions are not written as "Use: [..]", or whose
    displayed value differs from the stored one. */
export function knownOptions(name: string, upscalers: string[] = []): Option[] | null {
  switch (name) {
    case "apu":
      return [
        { value: "coreaudio", label: t("audio.coreaudio"), recommended: true },
        { value: "sdl", label: t("audio.sdl") },
        { value: "nop", label: t("home.gameFolders.none") }
      ];
    case "audio_surround_mode":
      return [
        { value: "auto", label: t("controller.automatic"), recommended: true },
        { value: "stereo", label: t("audio.surround.stereo") },
        { value: "pcm51", label: t("audio.surround.pcm51") },
        { value: "ac3", label: t("audio.surround.ac3") }
      ];
    case "kinect_mode":
      return [
        { value: "auto", label: t("controller.automatic"), recommended: true },
        { value: "on", label: t("common.on") },
        { value: "off", label: t("common.off") }
      ];
    case "kinect_preview_mode":
      return [
        { value: "both", label: t("controller.kinect.both"), recommended: true },
        { value: "camera", label: t("controller.kinect.cameraOnly") },
        { value: "depth", label: t("controller.kinect.depthOnly") }
      ];
    case "kinect_microphone":
      return [
        { value: "auto", label: t("controller.automatic"), recommended: true },
        { value: "kinect", label: t("controller.kinect.micKinect") },
        { value: "host", label: t("controller.kinect.micHost") },
        { value: "off", label: t("common.off") }
      ];
    case "present_letterbox":
      return [
        {
          value: true,
          label: t("graphics.screen.preserveAspect"),
          short: t("graphics.screen.preserveAspectShort"),
          recommended: true
        },
        {
          value: false,
          label: t("graphics.screen.fillScreen"),
          short: t("graphics.screen.fillScreenShort")
        }
      ];
    case "vsync":
      return [
        { value: true, label: t("graphics.60Hz"), recommended: true },
        { value: false, label: t("graphics.unlocked") }
      ];
    case "hid":
      return [
        { value: "any", label: t("controller.automatic"), recommended: true },
        { value: "sdl", label: t("controller.gameControllersSDL") },
        { value: "keyboard", label: t("controller.keyboardOnly") },
        { value: "nop", label: t("home.gameFolders.none") }
      ];
    case "xma_decoder":
      return [
        { value: "new", label: t("audio.new") },
        { value: "old", label: t("audio.previous") },
        { value: "master", label: t("audio.original") },
        { value: "fake", label: t("audio.silent") }
      ];
    case "postprocess_antialiasing":
      return [
        { value: "", label: t("common.off") },
        { value: "fxaa", label: t("graphics.antialiasing.fxaa") },
        { value: "fxaa_extreme", label: t("graphics.antialiasing.extreme") }
      ];
    case "postprocess_scaling_and_sharpening":
      return [
        { value: "bilinear", label: t("graphics.bilinear") },
        ...upscalers
          .filter((id) => id !== "bilinear")
          .map((id) => ({ value: id, label: id === "metalfx" ? "MetalFX" : id.toUpperCase() }))
      ];
    case "guest_thread_qos":
      return [
        { value: "off", label: t("graphics.qos.off") },
        { value: "main", label: t("cpu.mainThread") },
        { value: "priority", label: t("graphics.qos.priority") },
        { value: "all", label: t("graphics.qos.all"), recommended: true }
      ];
    case "guest_thread_qos_class":
      return [
        { value: "user_initiated", label: t("cpu.userInitiated") },
        { value: "user_interactive", label: t("cpu.userInteractive") }
      ];
    case "log_level":
      return [
        { value: 0, label: t("system.errors") },
        { value: 1, label: t("system.warnings") },
        { value: 2, label: t("system.information") },
        { value: 3, label: t("system.everything") }
      ];
    case "window_guest_resolution_mode":
      return [
        { value: "scaled", label: t("graphics.gameSize") },
        { value: "actual", label: t("graphics.exactPixels") },
        { value: "off", label: t("graphics.keepMySize") }
      ];
    case "metal_unwritten_interpolators":
    case "metal_memexport_raster_mode":
      return [
        { value: "auto", label: t("graphics.experimental.auto") },
        { value: "on", label: t("graphics.experimental.on") },
        { value: "off", label: t("graphics.experimental.off") }
      ];
    case "check_for_updates":
      return [
        { value: "launch", label: t("dashboard.update.launch") },
        { value: "weekly", label: t("dashboard.update.weekly") },
        { value: "monthly", label: t("dashboard.update.monthly") },
        { value: "never", label: t("dashboard.update.never") }
      ];
    default:
      return null;
  }
}

/** The value as the console shows it (the default "any" reads as CoreAudio). */
function normalValue(name: string, value: CvarValueType): CvarValueType {
  if (name === "apu" && (value === "any" || value === "")) return "coreaudio";
  if (name === "postprocess_scaling_and_sharpening" && value === "") return "bilinear";
  return value;
}

const valueLabel = (value: CvarValueType, options?: Option[] | null) => {
  const found = options?.find((option) => option.value === value);
  if (found) return found.short ?? found.label;
  if (typeof value === "boolean") return value ? t("common.on") : t("common.off");
  if (value === "") return t("settings.empty");
  return String(value);
};

/** A setting's current value, for the right of its row. */
export function CvarValue({
  name,
  options,
  format,
  map,
  value
}: {
  name: CvarName;
  options?: Option[];
  format?: (value: CvarValueType) => string;
  map?: Record<string, string>;
  /** Show this value instead of the global one (a per-game override). */
  value?: CvarValueType;
}) {
  const state = useNative();
  const cvar = state.cvars[name];
  if (!cvar) return null;
  const effective = value !== undefined ? value : cvar.value;
  if (format) return <>{format(effective)}</>;
  const key = String(effective);
  if (map?.[key]) return <>{map[key]}</>;
  const choices = options ?? knownOptions(name, state.upscalers) ?? parseOptions(cvar.description);
  return <>{valueLabel(normalValue(name, effective), choices)}</>;
}

/** The native cvar description, enough for the developer screens. */
export function CvarDescription({ name, children }: { name: CvarName; children?: ReactNode }) {
  const cvar = useNative().cvars[name];
  if (children) return <>{children}</>;
  if (!cvar?.description) return null;
  return <p className="x1-setting-detail-text">{cvar.description}</p>;
}

function Segmented({
  value,
  options,
  onChange,
  label
}: {
  value: CvarValueType;
  options: Option[];
  onChange: (value: CvarValueType) => void;
  label: string;
}) {
  return (
    <div className="x1-segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            className="x1-segment-button x1-focusable"
            data-x1-focus
            data-selected={selected ? "true" : undefined}
            onClick={() => onChange(option.value)}
          >
            {option.short ?? option.label}
            {option.recommended ? <span className="x1-recommended">{t("settings.recommended")}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function Select({
  value,
  options,
  onChange,
  label
}: {
  value: CvarValueType;
  options: Option[];
  onChange: (value: CvarValueType) => void;
  label: string;
}) {
  return (
    <label className="x1-select">
      <select
        className="x1-focusable"
        data-x1-focus
        value={String(value)}
        aria-label={label}
        onChange={(event) => {
          const option = options.find((candidate) => String(candidate.value) === event.target.value);
          if (option) onChange(option.value);
        }}
      >
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
      <span className="x1-select-chev">
        <IconChevron size={15} />
      </span>
    </label>
  );
}

function Range({
  value,
  min,
  max,
  step,
  format,
  onChange,
  label
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <div className="x1-slider">
      <input
        type="range"
        className="x1-focusable"
        data-x1-focus
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="x1-slider-value">{format(value)}</span>
    </div>
  );
}

function TextField({
  value,
  onChange,
  numeric = false,
  label,
  placeholder
}: {
  value: string | number;
  onChange: (value: string) => void;
  numeric?: boolean;
  label: string;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    if (draft !== String(value)) onChange(draft);
  };
  return (
    <input
      type={numeric ? "number" : "text"}
      className="x1-text-input x1-focusable"
      data-x1-focus
      value={draft}
      aria-label={label}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function PathField({
  value,
  onChange,
  onChoose,
  label,
  chooseLabel
}: {
  value: string;
  onChange: (value: string) => void;
  onChoose: () => void;
  label: string;
  chooseLabel?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <div className="x1-path">
      <input
        type="text"
        className="x1-text-input x1-focusable"
        data-x1-focus
        value={draft}
        aria-label={label}
        placeholder={t("settings.empty")}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== value) onChange(draft);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={onChoose}>
        {chooseLabel ?? t("profiles.picker.choose")}
      </button>
    </div>
  );
}

/** A plain Off/On control for values that are not cvars (hotkeys, ...). */
export function ToggleControl({
  value,
  onChange,
  label
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <Segmented
      value={value}
      options={[
        { value: false, label: t("common.off") },
        { value: true, label: t("common.on") }
      ]}
      onChange={(next) => onChange(next === true)}
      label={label}
    />
  );
}

/** A row of choices for values that are not cvars. */
export function ChoiceControl({
  value,
  options,
  onChange,
  label
}: {
  value: CvarValueType;
  options: Option[];
  onChange: (value: CvarValueType) => void;
  label: string;
}) {
  return <Segmented value={value} options={options} onChange={onChange} label={label} />;
}

/** Any cvar, with a control shaped for its type and its description. */
export function CvarControl({
  name,
  title,
  control = "auto",
  options,
  min,
  max,
  step,
  format,
  current,
  pickerTitle,
  valueOverride,
  onChangeOverride
}: {
  name: CvarName;
  title: string;
  control?: "auto" | "toggle" | "choice" | "slider" | "text" | "path";
  options?: Option[];
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  current?: CvarValueType;
  pickerTitle?: string;
  /** A per-game value instead of the global cvar. */
  valueOverride?: CvarValueType;
  /** Writes the per-game value; takes over from the global setter. */
  onChangeOverride?: (value: CvarValueType) => void;
}) {
  const state = useNative();
  const cvar = state.cvars[name];
  const showToast = useX1((store) => store.showToast);
  if (!cvar) return null;
  const value = normalValue(
    name,
    valueOverride !== undefined ? valueOverride : current ?? cvar.value
  );
  const parsed = options ?? knownOptions(name, state.upscalers) ?? parseOptions(cvar.description);
  const notify = (next: CvarValueType) => {
    if (onChangeOverride) {
      onChangeOverride(next);
      return;
    }
    setCvar(name, next);
    showToast(
      t("toast.preferenceSaved"),
      t("toast.preferenceValue", { name: title, value: valueLabel(next, parsed) })
    );
  };
  const numeric = typeof value === "number" ? value : 0;
  const fmt = format ?? ((number: number) => String(number));

  if (control === "path" || cvar.type === "path") {
    return (
      <PathField
        value={String(value)}
        label={title}
        onChange={(next) => notify(next)}
        onChoose={() =>
          send({ op: "pickFolder", name, title: pickerTitle ?? title })
        }
      />
    );
  }
  if (control === "choice" || (parsed && parsed.length > 0)) {
    const choices = parsed ?? [];
    if (choices.length <= 6) {
      return <Segmented value={value} options={choices} onChange={notify} label={title} />;
    }
    return <Select value={value} options={choices} onChange={notify} label={title} />;
  }
  if (control === "toggle" || (control === "auto" && cvar.type === "bool")) {
    return (
      <Segmented
        value={value}
        options={[
          { value: false, label: t("common.off") },
          { value: true, label: t("common.on") }
        ]}
        onChange={notify}
        label={title}
      />
    );
  }
  if (control === "slider" || (typeof value === "number" && min !== undefined && max !== undefined)) {
    return (
      <Range
        value={numeric}
        min={min ?? 0}
        max={max ?? 1}
        step={step ?? 1}
        format={fmt}
        onChange={(next) => notify(next)}
        label={title}
      />
    );
  }
  if (typeof value === "number") {
    return (
      <TextField
        value={value}
        numeric
        label={title}
        onChange={(next) => {
          const number = Number(next);
          if (Number.isFinite(number)) notify(number);
        }}
      />
    );
  }
  return (
    <TextField
      value={String(value)}
      label={title}
      placeholder={t("settings.empty")}
      onChange={notify}
    />
  );
}

/** A cvar row: label, current value, description and control. */
export function cvarSetting(
  name: CvarName,
  options: {
    label?: string;
    section?: string;
    detail?: ReactNode;
    control?: "auto" | "toggle" | "choice" | "slider" | "text" | "path";
    choices?: Option[];
    min?: number;
    max?: number;
    step?: number;
    format?: (value: number) => string;
    valueFormat?: (value: CvarValueType) => string;
    map?: Record<string, string>;
    pickerTitle?: string;
    current?: CvarValueType;
  } = {}
): SettingRow {
  const label = options.label ?? humanize(name);
  return {
    id: name,
    label,
    section: options.section,
    detail: options.detail ?? <CvarDescription name={name} />,
    value: (
      <CvarValue
        name={name}
        options={options.choices}
        format={options.valueFormat}
        map={options.map}
      />
    ),
    control: (
      <CvarControl
        name={name}
        title={label}
        control={options.control}
        options={options.choices}
        min={options.min}
        max={options.max}
        step={options.step}
        format={options.format}
        current={options.current}
        pickerTitle={options.pickerTitle}
      />
    ),
    reset: () => {
      send({ op: "reset", name });
      useX1.getState().showToast(t("settings.resetDefault"), label);
    },
    nextLaunch: getNative().cvars[name]?.requiresRestart ?? NEXT_LAUNCH.has(name)
  };
}

/** A console field (language, country, resolution, time zone, ...). */
export function ConsoleValue({ id }: { id: string }) {
  const state = useNative();
  const field = state.console.fields.find((candidate) => candidate.id === id);
  if (!field) return null;
  if (typeof field.value === "boolean") return <>{field.value ? t("common.on") : t("common.off")}</>;
  if (field.options?.length) {
    return <>{field.options.find((option) => option.value === field.value)?.label ?? String(field.value)}</>;
  }
  return <>{field.value === "" ? t("settings.empty") : String(field.value)}</>;
}

export function ConsoleControl({ id, title }: { id: string; title: string }) {
  const state = useNative();
  const showToast = useX1((store) => store.showToast);
  const field: ConsoleField | undefined = state.console.fields.find((candidate) => candidate.id === id);
  if (!field || field.readOnly) return null;
  if (!state.console.editable) {
    return <p className="x1-setting-detail-text">{t("console.lockNote")}</p>;
  }
  const notify = (value: number | boolean | string) => {
    send({ op: "console", id, value });
    showToast(t("toast.preferenceSaved"), t("toast.preferenceValue", { name: title, value: String(value) }));
  };
  if (field.type === "bool") {
    return (
      <Segmented
        value={field.value as boolean}
        options={[
          { value: false, label: t("common.off") },
          { value: true, label: t("common.on") }
        ]}
        onChange={notify}
        label={title}
      />
    );
  }
  if (field.type === "choice" && field.options?.length) {
    return (
      <Select
        value={field.value}
        options={field.options.map((option) => ({ value: option.value, label: option.label }))}
        onChange={notify}
        label={title}
      />
    );
  }
  if (field.type === "float") {
    return (
      <TextField
        value={Number(field.value)}
        numeric
        label={title}
        onChange={(next) => {
          const number = Number(next);
          if (Number.isFinite(number)) notify(number);
        }}
      />
    );
  }
  return <TextField value={String(field.value)} label={title} onChange={notify} />;
}

export function consoleSetting(
  id: string,
  options: { label?: string; section?: string; detail?: ReactNode } = {}
): SettingRow {
  const label = options.label ?? humanize(id);
  return {
    id: `console-${id}`,
    label,
    section: options.section,
    detail: options.detail,
    value: <ConsoleValue id={id} />,
    control: <ConsoleControl id={id} title={label} />
  };
}

/** A preference kept in localStorage (theme, style, motion, ...). */
function preferenceOptions(pref: ChoicePref): Option[] {
  return (PREFERENCE_CHOICES[pref] as { value: Preferences[ChoicePref]; label: unknown; short?: unknown }[]).map(
    (choice) => ({
      value: choice.value as CvarValueType,
      label: choiceText(choice.label as never),
      short: choice.short ? choiceText(choice.short as never) : undefined
    })
  );
}

export function PreferenceValue({ pref }: { pref: ChoicePref }) {
  const preferences = usePreferences();
  const options = preferenceOptions(pref);
  return <>{valueLabel(preferences[pref] as CvarValueType, options)}</>;
}

export function PreferenceControl({ pref }: { pref: ChoicePref }) {
  const preferences = usePreferences();
  const showToast = useX1((store) => store.showToast);
  const options = preferenceOptions(pref);
  const value = preferences[pref] as CvarValueType;
  const choose = (next: CvarValueType) => {
    setPreference(pref, next as Preferences[ChoicePref]);
    showToast(
      t("toast.preferenceSaved"),
      t("toast.preferenceValue", {
        name: t(PREFERENCE_NAMES[pref]),
        value: valueLabel(next, options)
      })
    );
  };
  if (options.length > 6) {
    return <Select value={value} options={options} onChange={choose} label={t(PREFERENCE_NAMES[pref])} />;
  }
  return <Segmented value={value} options={options} onChange={choose} label={t(PREFERENCE_NAMES[pref])} />;
}

export function preferenceSetting(
  pref: ChoicePref,
  options: { label?: string; section?: string; detail?: ReactNode } = {}
): SettingRow {
  const label = options.label ?? t(PREFERENCE_NAMES[pref]);
  return {
    id: `pref-${pref}`,
    label,
    section: options.section,
    detail: options.detail,
    value: <PreferenceValue pref={pref} />,
    control: <PreferenceControl pref={pref} />
  };
}

export type SettingRow = {
  id: string;
  label: string;
  section?: string;
  detail?: ReactNode;
  value?: ReactNode;
  control?: ReactNode;
  /** A row that does something instead of opening controls. */
  onSelect?: () => void;
  /** The label of the button in the detail pane for an action row. */
  actionLabel?: string;
  /** Puts one setting back to its default. */
  reset?: () => void;
  /** Applies only when the game next starts. */
  nextLaunch?: boolean;
  disabled?: boolean;
};

/** A row with an action (download, reset, test, open a folder, ...). */
export function actionSetting(options: {
  id: string;
  label: string;
  section?: string;
  detail?: ReactNode;
  value?: ReactNode;
  actionLabel?: string;
  onSelect: () => void;
  disabled?: boolean;
}): SettingRow {
  return {
    id: options.id,
    label: options.label,
    section: options.section,
    detail: options.detail,
    value: options.value,
    onSelect: options.onSelect,
    actionLabel: options.actionLabel,
    disabled: options.disabled
  };
}

/** The row each settings route was left on, across Back and remounts. */
const settingsRowMemory = new Map<string, number>();

/**
 * A settings category: rows down the left, the selected row's description and
 * control on the right. The same layout on every screen, with the focus and
 * Back behaviour the rest of the shell uses.
 */
export function SettingsPage({
  eyebrow,
  title,
  subtitle,
  rows,
  top,
  onBack,
  foot
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  rows: SettingRow[];
  top?: ReactNode;
  onBack?: () => void;
  foot?: ReactNode;
}) {
  const controller = useNative().controllers.some((candidate) => candidate.present);
  const route = useX1((store) => store.route);
  // The Guide (or another overlay) can ask for a concrete row: "Audio
  // settings" lands on the merged Display & sound page at Volume, not at
  // the renderer. Read the request synchronously so the first render marks
  // the right row as data-x1-initial; otherwise the route's automatic focus
  // on the first row would immediately overwrite it.
  const settingsFocus = useX1((store) => store.settingsFocus);
  const [active, setActive] = useState(() => {
    const index =
      settingsFocus?.route === route
        ? rows.findIndex((row) => row.id === settingsFocus.rowId)
        : -1;
    return index >= 0 ? index : settingsRowMemory.get(route) ?? 0;
  });
  const clamped = Math.min(active, Math.max(rows.length - 1, 0));
  const item = rows[clamped];
  const remember = (index: number) => {
    setActive(index);
    settingsRowMemory.set(route, index);
  };

  // If the page is already mounted (the Guide is used over Display), apply
  // the request without remounting and then clear it.
  const appliedFocus = useRef<number | null>(null);
  useEffect(() => {
    if (!settingsFocus || settingsFocus.route !== route) return;
    if (appliedFocus.current === settingsFocus.nonce) return;
    appliedFocus.current = settingsFocus.nonce;
    const index = rows.findIndex((row) => row.id === settingsFocus.rowId);
    useX1.getState().clearSettingsFocus();
    if (index < 0) return;
    remember(index);
    window.setTimeout(() => {
      const element = document.querySelector<HTMLElement>(
        '.x1-page .x1-settings-row[data-active="true"]'
      );
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "nearest" });
    }, 0);
  }, [settingsFocus, route, rows]);

  return (
    <>
      <div className="x1-settings-title">
        {onBack ? (
          <button type="button" className="x1-back x1-focusable" data-x1-focus onClick={onBack}>
            <span className="x1-back-chev">
              <IconChevron size={16} />
            </span>
            {t("legend.back")}
          </button>
        ) : null}
        {eyebrow ? <p className="x1-eyebrow">{eyebrow}</p> : null}
        <h1 className="x1-page-title">{title}</h1>
        {subtitle ? <p className="x1-page-sub">{subtitle}</p> : null}
      </div>

      {top}

      {rows.length ? (
        <div className="x1-settings-detail">
          <div className="x1-settings-list" role="list">
            {rows.map((row, index) => {
              const focusable = !!(row.control || row.onSelect || row.disabled);
              return (
              <div key={row.id}>
                {row.section && row.section !== rows[index - 1]?.section ? (
                  <p className="x1-settings-section">{row.section}</p>
                ) : null}
                <button
                  type="button"
                  role="listitem"
                  className="x1-settings-row x1-focusable"
                  data-x1-focus={focusable ? true : undefined}
                  data-active={index === clamped ? "true" : undefined}
                  data-x1-initial={focusable && index === clamped ? "true" : undefined}
                  aria-disabled={row.disabled || !focusable ? "true" : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onFocus={() => remember(index)}
                  onClick={(event) => {
                    remember(index);
                    // A mouse click only selects the row; the action button in
                    // the pane (or keyboard A/Enter, which clicks with detail
                    // 0) runs it. Selecting a folder or a picture must never
                    // open Finder or start a download by itself.
                    if (!row.disabled && event.detail === 0) {
                      row.onSelect?.();
                    }
                  }}
                >
                  <span className="x1-settings-row-label">{row.label}</span>
                  <span className="x1-settings-value">{row.value}</span>
                  <span className="x1-chev">
                    {controller && index === clamped ? (
                      <PadGlyph button="a" small />
                    ) : (
                      <IconChevron size={16} />
                    )}
                  </span>
                </button>
              </div>
              );
            })}
          </div>

          <section className="x1-settings-pane" aria-live="polite">
            {item ? (
              <>
                <header className="x1-settings-pane-head">
                  <h2>{item.label}</h2>
                </header>
                <div className="x1-settings-copy">
                  {item.detail}
                  {item.control ? <div className="x1-setting-control">{item.control}</div> : null}
                  {!item.control && item.onSelect && !item.disabled ? (
                    <button
                      type="button"
                      className="x1-btn x1-btn--green x1-focusable"
                      data-x1-focus
                      disabled={item.disabled}
                      onClick={item.onSelect}
                    >
                      {item.actionLabel ?? t("legend.select")}
                    </button>
                  ) : null}
                  {item.nextLaunch ? (
                    <p className="x1-setting-detail-text">{t("settings.nextLaunch")}</p>
                  ) : null}
                  {item.reset ? (
                    <button
                      type="button"
                      className="x1-section-link x1-focusable"
                      data-x1-focus
                      onClick={item.reset}
                      style={{ marginTop: 14 }}
                    >
                      {t("settings.resetDefault")}
                    </button>
                  ) : null}
                </div>
                {foot ? <footer className="x1-settings-pane-foot">{foot}</footer> : null}
              </>
            ) : null}
          </section>
        </div>
      ) : (
        <div className="x1-empty" style={{ marginTop: 24 }}>
          <div>{t("advanced.search.empty")}</div>
        </div>
      )}
    </>
  );
}

/** A face button, bumper or the D-pad, as the console draws it. */
export function PadGlyph({
  button,
  small = false
}: {
  button: "a" | "b" | "x" | "y" | "lb" | "rb" | "guide" | "dpad" | "up";
  small?: boolean;
}) {
  const label =
    button === "dpad" ? "✥" : button === "up" ? "↑" : button === "guide" ? "G" : button.toUpperCase();
  return (
    <span
      className={`x1-pad-glyph x1-pad-glyph--${button}${small ? " x1-pad-glyph--small" : ""}`}
      aria-hidden="true"
    >
      {label}
    </span>
  );
}

/** The pad legend that appears while a controller is connected. */
export function X1PadLegend() {
  const present = useNative().controllers.filter((controller) => controller.present);
  if (!present.length) return null;
  return (
    <div
      className="x1-pad-legend"
      role="status"
      aria-label={`${present[0].name}: ${t("x1.pad.navigate")}`}
    >
      <span>
        <PadGlyph button="a" /> {t("legend.select")}
      </span>
      <span>
        <PadGlyph button="b" /> {t("legend.back")}
      </span>
      <span>
        <PadGlyph button="y" /> {t("pref.theme")}
      </span>
      <span>
        <PadGlyph button="dpad" /> {t("x1.pad.navigate")}
      </span>
      <span>
        <PadGlyph button="lb" />
        <PadGlyph button="rb" /> {t("x1.pad.tabs")}
      </span>
      <span>
        <PadGlyph button="guide" /> {t("legend.guide")}
      </span>
    </div>
  );
}

/** A small toast in the Xbox One style, bottom right. */
export function X1Toast() {
  const toast = useX1((store) => store.toast);
  const dismiss = useX1((store) => store.dismissToast);
  const position = usePreferences().notifications;
  useEffect(() => {
    if (toast) playSound("notify");
  }, [toast?.id]);
  if (!toast) return null;
  return (
    <div className="x1-toast" data-pos={position} role="status" aria-live="polite">
      <div>
        <b>{toast.title}</b>
        {toast.detail ? <span>{toast.detail}</span> : null}
      </div>
      <button type="button" className="x1-toast-close" tabIndex={-1} onClick={() => dismiss(toast.id)}>
        ×
      </button>
    </div>
  );
}

/** A modal owned by a screen. The shell routes the pad to it while it is up. */
export function X1Dialog({
  title,
  children,
  actions,
  onClose,
  destructive = false
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  onClose: () => void;
  destructive?: boolean;
}) {
  return (
    <div className="x1-modal-layer" onClick={onClose}>
      <div
        className="x1-modal"
        data-x1-dialog
        role="dialog"
        aria-modal="true"
        aria-labelledby="x1-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="x1-dialog-title" className={destructive ? "x1-dialog-danger" : undefined}>
          {title}
        </h2>
        {children ? <div className="x1-dialog-body">{children}</div> : null}
        <div className="x1-modal-actions">{actions}</div>
      </div>
    </div>
  );
}

export function X1Prompt({
  title,
  label,
  initial = "",
  confirmLabel,
  maxLength,
  onCancel,
  onSubmit
}: {
  title: string;
  label: string;
  initial?: string;
  confirmLabel?: string;
  maxLength?: number;
  onCancel: () => void;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const valid = value.trim().length > 0;
  return (
    <X1Dialog
      title={title}
      onClose={onCancel}
      actions={
        <>
          <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={onCancel}>
            {t("x1.launch.cancel")}
          </button>
          <button
            type="button"
            className="x1-btn x1-btn--green x1-focusable"
            data-x1-focus
            disabled={!valid}
            onClick={() => valid && onSubmit(value.trim())}
          >
            {confirmLabel ?? t("legend.confirm")}
          </button>
        </>
      }
    >
      <label className="x1-field-label">
        {label}
        <input
          className="x1-text-input x1-focusable"
          data-x1-focus
          autoFocus
          value={value}
          maxLength={maxLength}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && valid) onSubmit(value.trim());
          }}
        />
      </label>
    </X1Dialog>
  );
}

export function X1Confirm({
  title,
  children,
  confirmLabel,
  destructive = false,
  onCancel,
  onConfirm
}: {
  title: string;
  children?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <X1Dialog
      title={title}
      destructive={destructive}
      onClose={onCancel}
      actions={
        <>
          <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={onCancel}>
            {t("x1.launch.cancel")}
          </button>
          <button
            type="button"
            className={`x1-btn x1-focusable ${destructive ? "x1-btn--danger" : "x1-btn--green"}`}
            data-x1-focus
            onClick={onConfirm}
          >
            {confirmLabel ?? t("legend.confirm")}
          </button>
        </>
      }
    >
      {children}
    </X1Dialog>
  );
}
