import { useEffect, useState, type ReactNode } from "react";
import { getNative, inApp, send, setCvar, useNative, type CvarName } from "@bridge/native";
import { formatPercent, t } from "@app/i18n";
import { ChoiceControl, CvarControl, Select, ToggleControl, type Option } from "@ui-1x/x1/ui";
import { useX1 } from "@ui-1x/x1/store";
import { IconChevron } from "@ui-1x/x1/icons";
import { ControllerDiagram } from "@ui-1x/x1/controller-diagram";
import { ControllerModel3D } from "./controller-3d";
import {
  BADGES,
  OUTPUT_ORDER,
  formatBinding,
  formatKeys,
  shortLabel
} from "./model";

/* ==========================================================================
   Controller and input screen (Controller Lab).

   The established Controller page: the real HD Xbox 360 pad in 3D on the
   left, every button and its binding on the right, device and player
   selectors for up to four controllers, and a keyboard map that edits the
   same keybind_* settings the emulator's keyboard driver reads. The Advanced
   tab holds vibration, dead zones, hotkeys and the input system.
   ========================================================================== */

type LabTab = "pad" | "input";

const KEYBOARD_MODES: Option[] = [
  { value: 0, label: t("common.off") },
  { value: 1, label: t("common.on") },
  { value: 2, label: t("controller.passthrough") }
];

const PLAYER_OPTIONS: Option[] = [0, 1, 2, 3].map((slot) => ({
  value: slot,
  label: t("controller.player", { player: slot + 1 })
}));

const INPUT_SYSTEMS: Option[] = [
  { value: "any", label: t("controller.automatic"), recommended: true },
  { value: "sdl", label: t("controller.gameControllersSDL") },
  { value: "keyboard", label: t("controller.keyboardOnly") },
  { value: "nop", label: t("home.gameFolders.none") }
];

const DASH_KEYS: Option[] = ["F6", "F7", "F8", "F10", "none"].map((value) => ({
  value,
  label: value === "none" ? t("home.gameFolders.none") : value
}));

const DASH_BUTTONS: Option[] = [
  { value: "guide", label: t("controller.tapGuide") },
  { value: "back_start", label: "Back + Start" },
  { value: "none", label: t("home.gameFolders.none") }
];

type KeyboardAction = {
  cvar: CvarName;
  badge: string;
  output?: string;
  fallback?: string;
};

// The order follows the controller: centre, face, shoulders, then the two
// sticks and the D-pad. Every row is one of the emulator's keybind_* settings.
const KEYBOARD_ACTIONS: KeyboardAction[] = [
  { cvar: "keybind_guide", output: "guide", badge: "G" },
  { cvar: "keybind_a", output: "a", badge: "A" },
  { cvar: "keybind_b", output: "b", badge: "B" },
  { cvar: "keybind_x", output: "x", badge: "X" },
  { cvar: "keybind_y", output: "y", badge: "Y" },
  { cvar: "keybind_left_shoulder", output: "leftshoulder", badge: "LB" },
  { cvar: "keybind_right_shoulder", output: "rightshoulder", badge: "RB" },
  { cvar: "keybind_left_trigger", output: "lefttrigger", badge: "LT" },
  { cvar: "keybind_right_trigger", output: "righttrigger", badge: "RT" },
  { cvar: "keybind_back", output: "back", badge: "◀" },
  { cvar: "keybind_start", output: "start", badge: "▶" },
  { cvar: "keybind_left_thumb", output: "leftstick", badge: "LS" },
  { cvar: "keybind_right_thumb", output: "rightstick", badge: "RS" },
  { cvar: "keybind_dpad_up", output: "dpup", badge: "▲", fallback: "D-pad ▲" },
  { cvar: "keybind_dpad_down", output: "dpdown", badge: "▼", fallback: "D-pad ▼" },
  { cvar: "keybind_dpad_left", output: "dpleft", badge: "◀", fallback: "D-pad ◀" },
  { cvar: "keybind_dpad_right", output: "dpright", badge: "▶", fallback: "D-pad ▶" },
  { cvar: "keybind_left_thumb_up", badge: "▲", fallback: "LS ▲" },
  { cvar: "keybind_left_thumb_down", badge: "▼", fallback: "LS ▼" },
  { cvar: "keybind_left_thumb_left", badge: "◀", fallback: "LS ◀" },
  { cvar: "keybind_left_thumb_right", badge: "▶", fallback: "LS ▶" },
  { cvar: "keybind_right_thumb_up", badge: "▲", fallback: "RS ▲" },
  { cvar: "keybind_right_thumb_down", badge: "▼", fallback: "RS ▼" },
  { cvar: "keybind_right_thumb_left", badge: "◀", fallback: "RS ◀" },
  { cvar: "keybind_right_thumb_right", badge: "▶", fallback: "RS ▶" }
];

function hashWantsHotkeys() {
  return (
    typeof window !== "undefined" &&
    window.location.hash.startsWith("#controller/hotkeys")
  );
}

function hashWantsKinect() {
  return (
    typeof window !== "undefined" &&
    window.location.hash.startsWith("#controller/kinect")
  );
}

function hashWantsInput() {
  return hashWantsHotkeys() || hashWantsKinect();
}

function KinectPreviewBox({
  connected,
  titleOpen,
  alt
}: {
  connected: boolean;
  titleOpen: boolean;
  alt: string;
}) {
  const [tick, setTick] = useState(0);
  const [hasFrame, setHasFrame] = useState(false);

  useEffect(() => {
    if (!inApp() || !connected) return;
    if (!titleOpen) send({ op: "action", id: "kinectPreviewStart" });
    const timer = window.setInterval(() => setTick((value) => value + 1), 120);
    return () => {
      window.clearInterval(timer);
      if (!titleOpen) send({ op: "action", id: "kinectPreviewStop" });
    };
  }, [connected, titleOpen]);

  useEffect(() => {
    if (!connected) setHasFrame(false);
  }, [connected]);

  if (!inApp() || !connected) return null;

  return (
    <div className="x1-kinect-preview">
      <img
        src={`/kinect-preview.bmp?t=${tick}`}
        alt={alt}
        data-ready={hasFrame ? "true" : undefined}
        onLoad={() => setHasFrame(true)}
        onError={() => setHasFrame(false)}
      />
    </div>
  );
}

function LabField({
  title,
  detail,
  children
}: {
  title: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <div className="x1-lab-field">
      <div className="x1-lab-field-text">
        <b>{title}</b>
        {detail ? <p>{detail}</p> : null}
      </div>
      <div className="x1-lab-field-control">{children}</div>
    </div>
  );
}

export function MappingScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const showToast = useX1((store) => store.showToast);
  const setKeyboardCapture = useX1((store) => store.setKeyboardCapture);

  const present = state.controllers.filter((controller) => controller.present);
  const [tab, setTab] = useState<LabTab>(() => (hashWantsInput() ? "input" : "pad"));
  const [slot, setSlot] = useState(() => present[0]?.slot ?? 0);
  const [active, setActive] = useState<string | null>(null);
  const [capturingKey, setCapturingKey] = useState<CvarName | null>(null);

  const controller = state.controllers.find((candidate) => candidate.slot === slot);
  const keyboardMode = Number(state.cvars.keyboard_mode?.value ?? 0);
  const keyboardMappable = keyboardMode === 1;
  const keyboardUserIndex = Math.min(
    3,
    Math.max(0, Number(state.cvars.keyboard_user_index?.value ?? 0))
  );
  // Each player owns the device assigned to its slot: the keyboard when it is
  // On for that player (taking precedence over a controller still attached to
  // the slot), otherwise a controller present there, otherwise the keyboard
  // slot when its player index matches. Selecting a Player only changes the
  // view; it never reassigns or resets a device.
  const keyboardOwnsSlot = keyboardMode === 1 && keyboardUserIndex === slot;
  const device = keyboardOwnsSlot
    ? "keyboard"
    : controller?.present
      ? `controller:${slot}`
      : keyboardUserIndex === slot
        ? "keyboard"
        : "none";
  const deviceOptions: Option[] = [
    ...(device === "none"
      ? [{ value: "none", label: t("home.gameFolders.none") }]
      : []),
    ...present.map((candidate) => ({
      value: `controller:${candidate.slot}`,
      label: `${candidate.name} · ${
        keyboardMode === 1 && keyboardUserIndex === candidate.slot
          ? t("controller.unassigned")
          : t("controller.player", { player: candidate.slot + 1 })
      }`
    })),
    { value: "keyboard", label: t("controller.keyboard") }
  ];
  const outputs = (controller?.outputs?.length
    ? controller.outputs
    : state.rebind.slot === slot
      ? state.rebind.outputs
      : []
  )
    .slice()
    .sort((a, b) => OUTPUT_ORDER.indexOf(a.output) - OUTPUT_ORDER.indexOf(b.output));
  const labelOutputs = outputs.length ? outputs : state.rebind.outputs;
  const capturing = state.rebind.capturingSlot === slot ? state.rebind.capturing : "";
  const capturingAny = !!state.rebind.capturing || !!capturingKey;
  // Keyboard device: Off/On (plus current Passthrough so it can be changed).
  // Controller device: Off/Passthrough, never On. Keyboard On belongs to the
  // Keyboard device and its player; if it is On for another player, hide the
  // control so it does not look attached to the selected controller.
  const showKeyboardMode =
    device === "keyboard" || (device.startsWith("controller:") && keyboardMode !== 1);
  const keyboardModeOptions: Option[] =
    device === "keyboard"
      ? KEYBOARD_MODES.filter((mode) => mode.value !== 2 || keyboardMode === 2)
      : KEYBOARD_MODES.filter((mode) => mode.value !== 1);
  const capturingOutput = outputs.find((output) => output.output === capturing);
  const activeOutput = outputs.find((output) => output.output === active);

  const changeTab = (next: LabTab) => {
    if (state.rebind.capturing) send({ op: "rebindCancel" });
    setCapturingKey(null);
    setActive(null);
    setTab(next);
  };

  const rebind = (output: { output: string; label: string }) => {
    if (!controller?.present) {
      showToast(t("controller.noneConnected"), t("controller.connected.detail"));
      return;
    }
    if (capturing === output.output) {
      send({ op: "rebindCancel" });
      return;
    }
    send({ op: "rebind", output: output.output, slot });
    showToast(
      t("controller.map.listening", { button: output.label }),
      t("controller.map.press", { button: output.label })
    );
  };

  const rebindById = (outputId: string) => {
    const output = outputs.find((candidate) => candidate.output === outputId);
    if (output) rebind(output);
    else showToast(t("controller.noneConnected"), t("controller.connected.detail"));
  };

  const keyboardActionForOutput = (outputId: string) =>
    KEYBOARD_ACTIONS.find((action) => action.output === outputId);

  const rebindKeyById = (outputId: string) => {
    if (!keyboardMappable) {
      showToast(t("controller.keyboard"), t("controller.keyboard.mapOnOnly"));
      return;
    }
    const action = keyboardActionForOutput(outputId);
    if (!action) return;
    setCapturingKey(capturingKey === action.cvar ? null : action.cvar);
  };

  const resetMapping = () => {
    if (!controller?.present) return;
    send({ op: "rebindReset", slot });
    showToast(t("controller.map.reset"), t("controller.player", { player: slot + 1 }));
  };

  const resetKeyboard = () => {
    setCapturingKey(null);
    send({ op: "keyboardReset" });
    showToast(t("controller.map.reset"), t("controller.keyboard"));
  };

  const assign = (from: number, to: number) => {
    if (from === to) {
      // Choosing the controller that is shadowed under Keyboard On for this
      // player gives the player back to that controller (keyboard Off).
      const target = state.controllers.find((candidate) => candidate.slot === to);
      if (
        keyboardMode === 1 &&
        keyboardUserIndex === to &&
        target?.present
      ) {
        setCvar("keyboard_mode", 0);
      }
      return;
    }
    if (state.rebind.capturing) send({ op: "rebindCancel" });
    const source = state.controllers.find((candidate) => candidate.slot === from);
    // A controller arriving at a keyboard player swaps places with the
    // keyboard so each player keeps a single device.
    if (keyboardUserIndex === to) setCvar("keyboard_user_index", from);
    send({ op: "assign", from, to });
    if (slot === from) setSlot(to);
    if (source) {
      showToast(
        t("controller.playsAs", { name: source.name }),
        t("controller.player", { player: to + 1 })
      );
    }
  };

  const chooseDevice = (value: string) => {
    if (value === "none") return;
    if (state.rebind.capturing) send({ op: "rebindCancel" });
    setCapturingKey(null);
    setActive(null);
    if (value === "keyboard") {
      if (controller?.present) {
        // Move the controller to a free slot when there is one. With all four
        // slots occupied, Keyboard On takes this player's slot and the
        // controller there becomes unassigned (InputSystem gives the slot to
        // its keyboard owner).
        const free = state.controllers.find(
          (candidate) => candidate.slot !== slot && !candidate.present
        );
        if (free) {
          send({ op: "assign", from: slot, to: free.slot });
        } else if (keyboardMode !== 1) {
          setCvar("keyboard_mode", 1);
        }
      }
      setCvar("keyboard_user_index", slot);
      return;
    }
    if (value.startsWith("controller:")) {
      const from = Number(value.slice(value.indexOf(":") + 1));
      assign(from, slot);
    }
  };

  const choosePlayer = (value: number) => {
    if (value === slot) return;
    if (state.rebind.capturing) send({ op: "rebindCancel" });
    setCapturingKey(null);
    setActive(null);
    setSlot(value);
  };

  const chooseKeyboardMode = (value: number) => {
    if (value !== 1) setCapturingKey(null);
    setCvar("keyboard_mode", value);
  };

  // Deep links (#controller/hotkeys, #controller/kinect) open Advanced and
  // bring the matching section into view.
  useEffect(() => {
    const onHash = () => {
      if (!hashWantsInput()) return;
      if (getNative().rebind.capturing) send({ op: "rebindCancel" });
      setCapturingKey(null);
      setActive(null);
      setTab("input");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (tab !== "input") return;
    const sectionId = hashWantsKinect() ? "lab-kinect" : hashWantsHotkeys() ? "lab-hotkeys" : null;
    if (!sectionId) return;
    const id = window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ block: "start" });
    }, 0);
    return () => window.clearTimeout(id);
  }, [tab]);

  // Kinect state and derived control values.
  const kinect = state.kinect;
  const kinectModeRaw = String(state.cvars.kinect_mode?.value ?? "auto").toLowerCase();
  const kinectMode: "auto" | "on" | "off" =
    kinectModeRaw === "off" || kinectModeRaw === "false" || kinectModeRaw === "0"
      ? "off"
      : kinectModeRaw === "on" ||
          kinectModeRaw === "true" ||
          kinectModeRaw === "1" ||
          state.cvars.allow_nui_initialization?.value === true
        ? "on"
        : "auto";
  const kinectEnabled = kinectMode === "on" || (kinectMode === "auto" && kinect.connected);
  const kinectPreview = state.cvars.kinect_preview?.value === true;
  const previewModeRaw = String(state.cvars.kinect_preview_mode?.value ?? "both");
  const kinectPreviewMode =
    previewModeRaw === "camera" || previewModeRaw === "depth" ? previewModeRaw : "both";
  const kinectSkeleton = state.cvars.kinect_preview_skeleton?.value !== false;
  const kinectTilt = state.cvars.kinect_tilt?.value !== false;
  const kinectMirror = state.cvars.kinect_mirror?.value === true;
  const micRaw = String(state.cvars.kinect_microphone?.value ?? "auto").toLowerCase();
  const kinectMic =
    micRaw === "kinect" || micRaw === "host" || micRaw === "off" ? micRaw : "auto";
  const hostMicCurrent = String(state.cvars.kinect_host_microphone?.value ?? "");
  const kinectModes: Option[] = [
    { value: "auto", label: t("controller.automatic"), recommended: true },
    { value: "on", label: t("common.on") },
    { value: "off", label: t("common.off") }
  ];
  const kinectPreviewModes: Option[] = [
    { value: "both", label: t("controller.kinect.both"), recommended: true },
    { value: "camera", label: t("controller.kinect.cameraOnly") },
    { value: "depth", label: t("controller.kinect.depthOnly") }
  ];
  // One microphone dropdown covers both the Kinect/host source and which Mac
  // input device is used; values are "host:" for the system default or
  // "host:<device name>" for a particular recording device.
  const hostMicDevicePrefix = "host:";
  const kinectMicrophones: Option[] = [
    { value: "auto", label: t("controller.automatic"), recommended: true },
    { value: "kinect", label: t("controller.kinect.micKinect") },
    {
      value: hostMicDevicePrefix,
      label: `${t("controller.kinect.micHost")} (${t("audio.microphone.default")})`
    },
    ...state.audioInputs.map((device) => ({
      value: `${hostMicDevicePrefix}${device.name}`,
      label: device.name
    })),
    { value: "off", label: t("common.off") }
  ];
  if (
    hostMicCurrent &&
    !state.audioInputs.some((device) => device.name === hostMicCurrent) &&
    !kinectMicrophones.some(
      (option) => option.value === `${hostMicDevicePrefix}${hostMicCurrent}`
    )
  ) {
    kinectMicrophones.splice(kinectMicrophones.length - 1, 0, {
      value: `${hostMicDevicePrefix}${hostMicCurrent}`,
      label: hostMicCurrent
    });
  }
  const kinectMicSelection =
    kinectMic === "host" ? `${hostMicDevicePrefix}${hostMicCurrent}` : kinectMic;
  const previewAlt =
    kinectPreviewMode === "both"
      ? t("controller.kinect.preview")
      : kinectPreviewMode === "camera"
        ? t("controller.kinect.cameraOnly")
        : t("controller.kinect.depthOnly");


  // Leaving the screen must not leave the native capture armed.
  useEffect(
    () => () => {
      if (getNative().rebind.capturing) send({ op: "rebindCancel" });
    },
    []
  );

  // While a keyboard row is waiting, the page owns the next key. The shell
  // checks this flag before navigating or opening the Guide. Only real
  // keyboard events count: controller presses are synthetic key events and
  // belong to the controller device, not to this capture.
  useEffect(() => {
    if (!capturingKey) return;
    setKeyboardCapture(true);
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (!event.isTrusted) return;
      if (event.key === "Escape") {
        setCapturingKey(null);
        return;
      }
      if (event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(event.key)) return;
      const vk = event.keyCode;
      if (!vk) return;
      setCvar(capturingKey, `0x${vk.toString(16).toUpperCase()}`);
      setCapturingKey(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      setKeyboardCapture(false);
    };
  }, [capturingKey, setKeyboardCapture]);

  const actionLabel = (action: KeyboardAction) => {
    if (action.output) {
      const output = labelOutputs.find((candidate) => candidate.output === action.output);
      if (output) return shortLabel(output.label);
    }
    return action.fallback ?? action.badge;
  };

  const keyboardCvar = (action: KeyboardAction) =>
    String(state.cvars[action.cvar]?.value ?? "");
  const activeKeyAction = active ? keyboardActionForOutput(active) : undefined;

  const tabs: { id: LabTab; label: string }[] = [
    { id: "pad", label: t("controller.map.title") },
    { id: "input", label: t("x1.settings.advanced") }
  ];

  return (
    <>
      <div className="x1-settings-title">
        <button type="button" className="x1-back x1-focusable" data-x1-focus onClick={back}>
          <span className="x1-back-chev">
            <IconChevron size={16} />
          </span>
          {t("legend.back")}
        </button>
        <p className="x1-eyebrow">{t("x1.nav.settings")}</p>
        <h1 className="x1-page-title">{t("x1.settings.devices")}</h1>
        <p className="x1-page-sub">{t("x1.settings.devicesDetail")}</p>
      </div>

      <div className="x1-lab" data-capturing={capturingAny ? "true" : undefined}>
        <div className="x1-lab-selectors">
          <div className="x1-lab-selector">
            <span className="x1-lab-selector-label">{t("controller.device")}</span>
            <Select
              value={device}
              options={deviceOptions}
              onChange={(value) => chooseDevice(String(value))}
              label={t("controller.device")}
            />
          </div>
          <div className="x1-lab-selector x1-lab-selector--player">
            <span className="x1-lab-selector-label">{t("controller.playerLabel")}</span>
            <Select
              value={slot}
              options={PLAYER_OPTIONS}
              onChange={(value) => choosePlayer(Number(value))}
              label={t("controller.playerLabel")}
            />
          </div>
          {showKeyboardMode ? (
            <div className="x1-lab-selector x1-lab-selector--keyboard">
              <span className="x1-lab-selector-label">{t("controller.keyboard")}</span>
              <Select
                value={keyboardMode}
                options={keyboardModeOptions}
                onChange={(value) => chooseKeyboardMode(Number(value))}
                label={t("controller.keyboard")}
              />
            </div>
          ) : null}
        </div>
        <div className="x1-lab-tabs" role="tablist" aria-label={t("controller.map.title")}>
          {tabs.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={tab === entry.id}
              className="x1-lab-tab x1-focusable"
              data-x1-focus
              data-x1-initial={index === 0 ? "true" : undefined}
              data-active={tab === entry.id ? "true" : undefined}
              onClick={() => changeTab(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        {tab === "pad" ? (
          <>
            <div className="x1-lab-pad-layout">
              <section className="x1-lab-pad-panel">
                <div className="x1-lab-pad-head">
                  <span>
                    {device === "keyboard"
                      ? t("controller.keyboard")
                      : controller?.present
                        ? controller.name
                        : t("home.gameFolders.none")}
                  </span>
                  <small>{t("controller.player", { player: slot + 1 })}</small>
                </div>
                <ControllerModel3D
                  active={device === "keyboard" && !keyboardMappable ? null : active}
                  onPick={device === "keyboard" ? rebindKeyById : rebindById}
                  onHover={device === "keyboard" && !keyboardMappable ? () => {} : setActive}
                  fallback={
                    <ControllerDiagram
                      active={device === "keyboard" && !keyboardMappable ? null : active}
                      onPick={device === "keyboard" ? rebindKeyById : rebindById}
                    />
                  }
                />
                <div className="x1-lab-pad-foot" data-capturing={capturingAny ? "true" : undefined}>
                  {device === "keyboard"
                    ? capturingKey
                      ? t("controller.map.pressKey")
                      : !keyboardMappable
                        ? t("controller.keyboard.mapOnOnly")
                        : activeKeyAction
                          ? `${shortLabel(actionLabel(activeKeyAction))}: ${formatKeys(keyboardCvar(activeKeyAction))}`
                          : t("controller.keyboard.detail")
                    : capturing && capturingOutput
                      ? t("controller.map.press", { button: capturingOutput.label })
                      : activeOutput
                        ? `${shortLabel(activeOutput.label)}: ${formatBinding(activeOutput.binding)}`
                        : t("controller.map.hint")}
                </div>
              </section>

              <section className="x1-lab-map-panel">
                <header className="x1-lab-panel-head">
                  <b>
                    {device === "keyboard"
                      ? t("controller.keyboard")
                      : device === "none"
                        ? t("home.gameFolders.none")
                        : t("controller.map.title")}
                  </b>
                  <span>{device === "keyboard" ? KEYBOARD_ACTIONS.length : outputs.length}</span>
                </header>

                {device === "keyboard" ? (
                  <div className="x1-lab-keyboard-panel">
                    <div className="x1-lab-key-grid">
                      {KEYBOARD_ACTIONS.map((action) => (
                        <button
                          key={action.cvar}
                          type="button"
                          className="x1-lab-key-row x1-focusable"
                          data-x1-focus
                          disabled={!keyboardMappable}
                          data-capturing={capturingKey === action.cvar ? "true" : undefined}
                          data-active={action.output === active ? "true" : undefined}
                          onMouseEnter={() => action.output && setActive(action.output)}
                          onMouseLeave={() => action.output && setActive(null)}
                          onFocus={() => action.output && setActive(action.output)}
                          onClick={() => {
                            if (keyboardMappable) {
                              setCapturingKey(capturingKey === action.cvar ? null : action.cvar);
                            }
                          }}
                        >
                          <span className="x1-lab-badge">{action.badge}</span>
                          <span className="x1-lab-key-label">{actionLabel(action)}</span>
                          <span className="x1-lab-key-value">
                            {capturingKey === action.cvar
                              ? t("controller.map.pressKey")
                              : formatKeys(keyboardCvar(action))}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="x1-lab-hint" data-disabled={!keyboardMappable ? "true" : undefined}>
                      {!keyboardMappable
                        ? t("controller.keyboard.mapOnOnly")
                        : capturingKey
                          ? t("controller.map.pressKey")
                          : t("controller.keyboard.detail")}
                    </p>
                  </div>
                ) : outputs.length ? (
                  <div className="x1-lab-map-grid">
                    {outputs.map((output) => (
                      <button
                        key={output.output}
                        type="button"
                        className="x1-lab-row x1-focusable"
                        data-x1-focus
                        data-output={output.output}
                        data-active={active === output.output ? "true" : undefined}
                        data-capturing={capturing === output.output ? "true" : undefined}
                        onMouseEnter={() => setActive(output.output)}
                        onFocus={() => setActive(output.output)}
                        onClick={() => rebind(output)}
                      >
                        <span className="x1-lab-badge">{BADGES[output.output] ?? "•"}</span>
                        <span className="x1-lab-row-label">{shortLabel(output.label)}</span>
                        <span className="x1-lab-row-binding">
                          {capturing === output.output
                            ? t("controller.map.waiting")
                            : formatBinding(output.binding)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="x1-lab-empty">{t("controller.noneConnected")}</p>
                )}

                <footer className="x1-lab-map-foot">
                  <div className="x1-lab-actions">
                    {device === "keyboard" ? (
                      capturingKey ? (
                        <button
                          type="button"
                          className="x1-lab-action x1-focusable"
                          data-x1-focus
                          data-x1-capture-cancel="true"
                          onClick={() => setCapturingKey(null)}
                        >
                          {t("x1.launch.cancel")}
                        </button>
                      ) : null
                    ) : capturing ? (
                      <button
                        type="button"
                        className="x1-lab-action x1-focusable"
                        data-x1-focus
                        data-x1-capture-cancel="true"
                        onClick={() => send({ op: "rebindCancel" })}
                      >
                        {t("x1.launch.cancel")}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="x1-lab-action x1-focusable"
                      data-x1-focus
                      disabled={device !== "keyboard" && !controller?.present}
                      onClick={device === "keyboard" ? resetKeyboard : resetMapping}
                    >
                      {t("controller.map.reset")}
                    </button>
                  </div>
                </footer>
              </section>
            </div>
          </>
        ) : null}

        {tab === "input" ? (
          <div className="x1-lab-input">
            <div className="x1-lab-column">
            <section className="x1-lab-section">
              <h2>{t("controller.connectedControllers")}</h2>
              {present.length ? (
                present.map((candidate) => {
                  const shadowed =
                    keyboardMode === 1 && keyboardUserIndex === candidate.slot;
                  return (
                    <div className="x1-lab-device" key={candidate.slot}>
                      <div className="x1-lab-device-text">
                        <b>{candidate.name}</b>
                        <small>
                          {candidate.kind} ·{" "}
                          {shadowed
                            ? t("controller.unassigned")
                            : t("controller.player", { player: candidate.slot + 1 })}
                        </small>
                      </div>
                      <div
                        className="x1-lab-assign"
                        role="radiogroup"
                        aria-label={t("controller.playsAsAController")}
                      >
                        {[0, 1, 2, 3].map((target) => (
                          <button
                            key={target}
                            type="button"
                            role="radio"
                            aria-checked={!shadowed && candidate.slot === target}
                            className="x1-lab-assign-button x1-focusable"
                            data-x1-focus
                            data-selected={
                              !shadowed && candidate.slot === target ? "true" : undefined
                            }
                            onClick={() => assign(candidate.slot, target)}
                          >
                            {t("controller.player", { player: target + 1 })}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="x1-lab-empty">{t("controller.noneConnected")}</p>
              )}
              <button
                type="button"
                className="x1-btn x1-focusable"
                data-x1-focus
                onClick={() => send({ op: "action", id: "testVibration" })}
              >
                {t("controller.vibration.test")}
              </button>
            </section>

            <section className="x1-lab-section">
              <h2>{t("controller.vibration")}</h2>
              <LabField title={t("controller.vibration")} detail={t("controller.vibration.body")}>
                <CvarControl name="vibration" title={t("controller.vibration")} />
              </LabField>
            </section>

            <section className="x1-lab-section">
              <h2>{t("controller.stickDeadZones")}</h2>
              <LabField title={t("controller.leftStickDeadZone")} detail={t("controller.deadZones.detail")}>
                <CvarControl
                  name="left_stick_deadzone_percentage"
                  title={t("controller.leftStickDeadZone")}
                  control="slider"
                  min={0}
                  max={1}
                  step={0.01}
                  format={formatPercent}
                />
              </LabField>
              <LabField title={t("controller.rightStickDeadZone")}>
                <CvarControl
                  name="right_stick_deadzone_percentage"
                  title={t("controller.rightStickDeadZone")}
                  control="slider"
                  min={0}
                  max={1}
                  step={0.01}
                  format={formatPercent}
                />
              </LabField>
            </section>

            <section className="x1-lab-section">
              <h2>{t("controller.antiDeadzone.label")}</h2>
              <LabField
                title={t("controller.antiDeadzone.leftTitle")}
                detail={t("controller.antiDeadzone.body")}
              >
                <CvarControl
                  name="left_stick_anti_deadzone_percentage"
                  title={t("controller.antiDeadzone.leftTitle")}
                  control="slider"
                  min={0}
                  max={1}
                  step={0.01}
                  format={formatPercent}
                />
              </LabField>
              <LabField title={t("controller.antiDeadzone.rightTitle")}>
                <CvarControl
                  name="right_stick_anti_deadzone_percentage"
                  title={t("controller.antiDeadzone.rightTitle")}
                  control="slider"
                  min={0}
                  max={1}
                  step={0.01}
                  format={formatPercent}
                />
              </LabField>
            </section>

            <section className="x1-lab-section">
              <h2>{t("controller.guideButton")}</h2>
              <LabField title={t("controller.guideButton")} detail={t("controller.guide.detail")}>
                <CvarControl name="guide_button" title={t("controller.guideButton")} />
              </LabField>
            </section>

            <section className="x1-lab-section" id="lab-hotkeys">
              <h2>{t("controller.hotkeys")}</h2>
              <LabField title={t("controller.hotkeys")} detail={t("controller.hotkeys.detail")}>
                <CvarControl name="controller_hotkeys" title={t("controller.hotkeys")} />
              </LabField>
              <div className="x1-lab-hotkeys">
                {state.hotkeys.map((hotkey) => (
                  <div className="x1-lab-hotkey" key={hotkey.id}>
                    <span className="x1-lab-hotkey-text">
                      <span>{hotkey.label}</span>
                      <small>
                        {hotkey.inGame
                          ? t("controller.duringAGame")
                          : t("controller.onTheHomeScreen")}
                      </small>
                    </span>
                    <ToggleControl
                      value={hotkey.enabled}
                      label={hotkey.label}
                      onChange={(enabled) => send({ op: "hotkey", id: hotkey.id, enabled })}
                    />
                  </div>
                ))}
              </div>
            </section>
            </div>

            <div className="x1-lab-column">
            <section className="x1-lab-section">
              <h2>{t("controller.dashboardShortcut")}</h2>
              <LabField title={t("controller.dashboardKey")} detail={t("controller.shortcut.detail")}>
                <CvarControl
                  name="preferences_key"
                  title={t("controller.dashboardKey")}
                  control="choice"
                  options={DASH_KEYS}
                />
              </LabField>
              <LabField title={t("controller.dashboardButton")}>
                <CvarControl
                  name="preferences_button"
                  title={t("controller.dashboardButton")}
                  control="choice"
                  options={DASH_BUTTONS}
                />
              </LabField>
            </section>

            <section className="x1-lab-section" id="lab-kinect">
              <h2>{t("controller.kinect")}</h2>
              <div className="x1-lab-kinect-status">
                <p>{t("controller.kinect.detail")}</p>
              </div>
              <LabField title={t("controller.kinect.enable")}>
                <ChoiceControl
                  value={kinectMode}
                  options={kinectModes}
                  onChange={(next) => {
                    const picked = String(next);
                    setCvar("kinect_mode", picked);
                    setCvar("allow_nui_initialization", picked === "on");
                  }}
                  label={t("controller.kinect.enable")}
                />
              </LabField>
              {kinectEnabled ? (
                <>
                  <LabField title={t("controller.kinect.preview")}>
                    <ToggleControl
                      value={kinectPreview}
                      onChange={(value) => setCvar("kinect_preview", value)}
                      label={t("controller.kinect.preview")}
                    />
                  </LabField>
                  {kinectPreview ? (
                    <>
                      <LabField title={t("controller.kinect.preview")}>
                        <ChoiceControl
                          value={kinectPreviewMode}
                          options={kinectPreviewModes}
                          onChange={(next) => setCvar("kinect_preview_mode", String(next))}
                          label={t("controller.kinect.preview")}
                        />
                      </LabField>
                      <LabField title={t("controller.kinect.skeleton")}>
                        <ToggleControl
                          value={kinectSkeleton}
                          onChange={(value) => setCvar("kinect_preview_skeleton", value)}
                          label={t("controller.kinect.skeleton")}
                        />
                      </LabField>
                      <KinectPreviewBox
                        connected={kinect.connected}
                        titleOpen={state.titleOpen}
                        alt={previewAlt}
                      />
                    </>
                  ) : null}
                  <LabField title={t("controller.kinect.tilt")}>
                    <div className="x1-lab-tilt-controls">
                      <ToggleControl
                        value={kinectTilt}
                        onChange={(value) => setCvar("kinect_tilt", value)}
                        label={t("controller.kinect.tilt")}
                      />
                      <button
                        type="button"
                        className="x1-btn x1-focusable"
                        data-x1-focus
                        disabled={!kinect.motorPresent || !kinectTilt}
                        onClick={() => send({ op: "action", id: "testKinectTilt" })}
                      >
                        {t("controller.kinect.testTilt")}
                      </button>
                    </div>
                  </LabField>
                  {kinect.connected && !kinect.motorPresent ? (
                    <p className="x1-lab-hint">{t("controller.kinect.tiltSimulatedNote")}</p>
                  ) : null}
                  <LabField title={t("controller.kinect.mirror")}>
                    <ToggleControl
                      value={kinectMirror}
                      onChange={(value) => setCvar("kinect_mirror", value)}
                      label={t("controller.kinect.mirror")}
                    />
                  </LabField>
                  <p className="x1-lab-hint">{t("settings.nextLaunch")}</p>
                </>
              ) : null}
            </section>

            {kinectEnabled ? (
              <section className="x1-lab-section" id="lab-microphone">
                <h2>{t("audio.microphone")}</h2>
                <LabField title={t("controller.kinect.microphone")}>
                  <Select
                    value={kinectMicSelection}
                    options={kinectMicrophones}
                    onChange={(next) => {
                      const picked = String(next);
                      if (picked.startsWith(hostMicDevicePrefix)) {
                        setCvar(
                          "kinect_host_microphone",
                          picked.slice(hostMicDevicePrefix.length)
                        );
                        setCvar("kinect_microphone", "host");
                      } else {
                        setCvar("kinect_microphone", picked);
                      }
                    }}
                    label={t("controller.kinect.microphone")}
                  />
                </LabField>
                <p className="x1-lab-hint">{t("settings.nextLaunch")}</p>
              </section>
            ) : null}

            <section className="x1-lab-section">
              <h2>{t("controller.inputSystem")}</h2>
              <LabField title={t("controller.inputSystem")} detail={t("controller.input.detail")}>
                <Select
                  value={String(state.cvars.hid?.value ?? "any")}
                  options={INPUT_SYSTEMS}
                  onChange={(next) => setCvar("hid", String(next))}
                  label={t("controller.inputSystem")}
                />
              </LabField>
            </section>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
