import { useState, type ReactNode } from "react";
import {
  send,
  setCvar,
  useNative,
  type AudioOutput,
  type CvarName,
  type SpeakerTest
} from "@bridge/native";
import { formatPercent, t, type MessageKey } from "@app/i18n";
import {
  CvarValue,
  type Option,
  SettingsPage,
  X1Confirm,
  actionSetting,
  consoleSetting,
  cvarSetting,
  humanize,
  preferenceSetting,
  type SettingRow
} from "./ui";
import { useX1 } from "./store";
import { IconSearch } from "./icons";

/* ==========================================================================
   The new Settings screens.

   Each row is described here, in the Xbox One dashboard's own words and
   controls. The emulator's config is the source of every value.
   ========================================================================== */

const REFRESH: Option[] = [
  { value: true, label: t("graphics.60Hz"), recommended: true },
  { value: false, label: t("graphics.unlocked") }
];

const ANTIALIASING: Option[] = [
  { value: "", label: t("common.off") },
  { value: "fxaa", label: t("graphics.antialiasing.fxaa") },
  { value: "fxaa_extreme", label: t("graphics.antialiasing.extreme") }
];

const UNWRITTEN: Option[] = [
  { value: "auto", label: t("graphics.experimental.auto") },
  { value: "on", label: t("graphics.experimental.on") },
  { value: "off", label: t("graphics.experimental.off") }
];

const QOS: Option[] = [
  { value: "off", label: t("graphics.qos.off") },
  { value: "main", label: t("cpu.mainThread") },
  { value: "priority", label: t("graphics.qos.priority") },
  { value: "all", label: t("graphics.qos.all"), recommended: true }
];

const QOS_CLASS: Option[] = [
  { value: "user_initiated", label: t("cpu.userInitiated") },
  { value: "user_interactive", label: t("cpu.userInteractive") }
];

const LOG_LEVELS: Option[] = [
  { value: 0, label: t("system.errors") },
  { value: 1, label: t("system.warnings") },
  { value: 2, label: t("system.information") },
  { value: 3, label: t("system.everything") }
];

const DECODERS: Option[] = [
  { value: "new", label: t("audio.new") },
  { value: "old", label: t("audio.previous") },
  { value: "master", label: t("audio.original") },
  { value: "fake", label: t("audio.silent") }
];

const INPUT_SYSTEMS: Option[] = [
  { value: "any", label: t("controller.automatic"), recommended: true },
  { value: "sdl", label: t("controller.gameControllersSDL") },
  { value: "keyboard", label: t("controller.keyboardOnly") },
  { value: "nop", label: t("home.gameFolders.none") }
];

const SCREEN_MODE: Option[] = [
  { value: "scaled", label: t("graphics.gameSize") },
  { value: "actual", label: t("graphics.exactPixels") },
  { value: "off", label: t("graphics.keepMySize") }
];

function useNotify() {
  return useX1((store) => store.showToast);
}

function ResolutionControl() {
  const state = useNative();
  const notify = useNotify();
  const raw = Number(state.cvars.draw_resolution_scale_x?.value ?? 1);
  const value = Math.max(1, Math.min(3, Number.isFinite(raw) ? raw : 1));
  return (
    <div className="x1-slider">
      <input
        type="range"
        className="x1-focusable"
        data-x1-focus
        min={1}
        max={3}
        step={1}
        value={value}
        aria-label={t("graphics.internalResolution")}
        aria-valuetext={`${value}x`}
        onChange={(event) => {
          const next = Number(event.target.value);
          setCvar("draw_resolution_scale_x", next);
          setCvar("draw_resolution_scale_y", next);
          notify(t("toast.preferenceSaved"), `${t("graphics.internalResolution")}: ${next}x`);
        }}
      />
      <span className="x1-slider-value">{value}x</span>
    </div>
  );
}

function TimeScalarControl() {
  const state = useNative();
  const notify = useNotify();
  const value = Math.max(0.25, Math.min(4, state.timeScalar || 1));
  return (
    <div className="x1-slider">
      <input
        type="range"
        className="x1-focusable"
        data-x1-focus
        min={0.25}
        max={4}
        step={0.25}
        value={value}
        aria-label={t("cpu.gameSpeed")}
        aria-valuetext={`${value.toFixed(2)}×`}
        onChange={(event) => {
          const next = Number(event.target.value);
          send({ op: "action", id: "timeScalar", value: next });
          notify(t("toast.preferenceSaved"), `${t("cpu.gameSpeed")}: ${next.toFixed(2)}×`);
        }}
      />
      <span className="x1-slider-value">{value.toFixed(2)}×</span>
    </div>
  );
}

function MusicTransport() {
  const music = useNative().musicPlayer;
  if (!music.available) return null;
  const playing = music.state === "playing";
  return (
    <div className="x1-music">
      <div className="x1-music-buttons">
        <button
          type="button"
          className="x1-music-button x1-focusable"
          data-x1-focus
          aria-label={t("audio.previous")}
          onClick={() => send({ op: "music", id: "previous" })}
        >
          ◀
        </button>
        <button
          type="button"
          className="x1-music-button x1-music-button--play x1-focusable"
          data-x1-focus
          aria-label={playing ? t("audio.pause") : t("audio.play")}
          onClick={() => send({ op: "music", id: playing ? "pause" : "resume" })}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <button
          type="button"
          className="x1-music-button x1-focusable"
          data-x1-focus
          aria-label={t("audio.next")}
          onClick={() => send({ op: "music", id: "next" })}
        >
          ▶
        </button>
      </div>
      <div className="x1-slider">
        <input
          type="range"
          className="x1-focusable"
          data-x1-focus
          min={0}
          max={1}
          step={0.05}
          value={music.volume}
          aria-label={t("audio.musicVolume")}
          aria-valuetext={formatPercent(music.volume)}
          onChange={(event) => send({ op: "music", id: "volume", value: Number(event.target.value) })}
        />
        <span className="x1-slider-value">{formatPercent(music.volume)}</span>
      </div>
    </div>
  );
}

export function MusicVolumeControl() {
  const state = useNative();
  const field = state.console.fields.find((candidate) => candidate.id === "music_volume");
  if (!field) return null;
  const value = Math.max(0, Math.min(1, Number(field.value)));
  return (
    <div className="x1-slider">
      <input
        type="range"
        className="x1-focusable"
        data-x1-focus
        min={0}
        max={1}
        step={0.05}
        value={value}
        aria-label={t("audio.musicVolume")}
        aria-valuetext={formatPercent(value)}
        onChange={(event) =>
          send({ op: "console", id: "music_volume", value: Number(event.target.value) })
        }
      />
      <span className="x1-slider-value">{formatPercent(value)}</span>
    </div>
  );
}

export function DisplayScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const aspectRatio: Option[] = [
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
  const upscaler = String(state.cvars.postprocess_scaling_and_sharpening?.value ?? "");
  const currentUpscaler = upscaler === "" ? "bilinear" : upscaler;
  const upscalers: Option[] = [
    { value: "bilinear", label: t("graphics.bilinear") },
    ...state.upscalers
      .filter((id) => id !== "bilinear")
      .map((id) => ({
        value: id,
        label: id === "metalfx" ? "MetalFX" : id === "fsr" ? "AMD FSR 1.0" : id === "cas" ? "AMD CAS" : id.toUpperCase()
      }))
  ];

  const rows: SettingRow[] = [
    cvarSetting("vsync", {
      label: t("graphics.refreshRate"),
      detail: <p>{t("graphics.refresh.detail")}</p>,
      choices: REFRESH,
      control: "choice"
    }),
    cvarSetting("limit_uncapped_games", {
      label: t("graphics.uncapped.label"),
      detail: <p>{t("graphics.uncapped.body")}</p>
    }),
    ...(state.cvars.limit_uncapped_games?.value === true
      ? [
          cvarSetting("uncapped_games_fps", {
            label: t("graphics.uncapped.customField"),
            detail: <p>{t("graphics.uncapped.customNote")}</p>,
            control: "slider",
            min: 30,
            max: 240,
            step: 1,
            format: (value) => `${value} Hz`,
            valueFormat: (value) => `${value} Hz`
          })
        ]
      : []),
    {
      id: "resolution-scale",
      label: t("graphics.internalResolution"),
      detail: <p>{t("graphics.resolution.detail")}</p>,
      value: <CvarValue name="draw_resolution_scale_x" format={(value) => `${value}x`} />,
      control: <ResolutionControl />
    },
    cvarSetting("postprocess_scaling_and_sharpening", {
      label: t("graphics.upscaling"),
      detail: <p>{t("graphics.upscaling.detail")}</p>,
      choices: upscalers,
      control: "choice",
      current: currentUpscaler
    }),
    ...(currentUpscaler === "fsr"
      ? [
          cvarSetting("postprocess_ffx_fsr_sharpness_reduction", {
            label: t("graphics.fsrSharpnessReduction"),
            control: "slider",
            min: 0,
            max: 1,
            step: 0.05,
            format: (value) => value.toFixed(2),
            valueFormat: (value) => Number(value).toFixed(2)
          })
        ]
      : []),
    ...(currentUpscaler === "cas"
      ? [
          cvarSetting("postprocess_ffx_cas_additional_sharpness", {
            label: t("graphics.casExtraSharpness"),
            control: "slider",
            min: 0,
            max: 1,
            step: 0.05,
            format: (value) => value.toFixed(2),
            valueFormat: (value) => Number(value).toFixed(2)
          })
        ]
      : []),
    cvarSetting("postprocess_antialiasing", {
      label: t("graphics.antialiasing.label"),
      detail: <p>{t("graphics.antialiasing.body")}</p>,
      choices: ANTIALIASING,
      control: "choice",
      current: String(state.cvars.postprocess_antialiasing?.value ?? "")
    }),
    cvarSetting("show_fps", {
      label: t("graphics.fpsCounter"),
      detail: <p>{t("graphics.fps.detail")}</p>
    }),
    consoleSetting("resolution", {
      section: t("graphics.videoOutput"),
      label: t("graphics.resolution"),
      detail: <p>{t("graphics.video.detail")}</p>
    }),
    consoleSetting("av_region", { section: t("graphics.videoOutput"), label: t("graphics.region") }),
    consoleSetting("widescreen", { section: t("graphics.videoOutput"), label: t("console.widescreen") }),
    cvarSetting("fullscreen", { section: t("graphics.screen"), label: t("graphics.startInFullScreen") }),
    cvarSetting("present_letterbox", {
      section: t("graphics.screen"),
      label: t("graphics.screen.aspectRatio"),
      detail: <p>{t("graphics.screen.detail")}</p>,
      choices: aspectRatio,
      control: "choice"
    }),
    cvarSetting("postprocess_dither", {
      section: t("graphics.screen"),
      label: t("graphics.screen.dither")
    }),
    cvarSetting("window_guest_resolution_mode", {
      section: t("graphics.screen"),
      label: t("graphics.windowSize"),
      choices: SCREEN_MODE,
      control: "choice"
    }),
    cvarSetting("metal_unwritten_interpolators", {
      section: t("graphics.unsetInputs.label"),
      label: t("graphics.unsetInputs.label"),
      detail: <p>{t("graphics.unsetInputs.body")}</p>,
      choices: UNWRITTEN,
      control: "choice"
    }),
    cvarSetting("guest_thread_qos", {
      section: t("graphics.qos.label"),
      label: t("graphics.qos.label"),
      detail: <p>{t("graphics.qos.body")}</p>,
      choices: QOS,
      control: "choice",
      current: state.cvars.guest_thread_qos?.value === "" ? "all" : String(state.cvars.guest_thread_qos?.value ?? "all"),
      map: { "": t("graphics.qos.all") }
    }),
    cvarSetting("metal_msaa_clear_fold", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.foldMultisampledClears"),
      detail: <p>{t("graphics.troubleshooting.detail")}</p>
    }),
    cvarSetting("metal_raster_sync_skip", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.skipUnchangedSyncs")
    }),
    cvarSetting("metal_resolve_span_coalesce", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.coalesceResolveRows")
    }),
    cvarSetting("metal_raster_mark_skip", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.skipRedundantTileMarking")
    }),
    cvarSetting("metal_stencil_export", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.singlePassDepthStencil")
    }),
    cvarSetting("metal_completion_wait_exports", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.serialize.label"),
      detail: <p>{t("graphics.serialize.body")}</p>
    }),
    cvarSetting("metal_memexport_raster_mode", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.experimental.rasterExports"),
      detail: <p>{t("graphics.experimental.rasterExportsBody")}</p>,
      choices: UNWRITTEN,
      control: "choice"
    }),
    cvarSetting("metal_fsr_half_precision", {
      section: t("graphics.troubleshooting"),
      label: t("graphics.fsrInHalfPrecision")
    })
  ].filter((row): row is SettingRow => !!row);

  // "Pantalla y sonido" is one category: the audio rows belong on this page,
  // not behind a second card in Settings.
  rows.push(
    ...audioRows(state).map((row, index) =>
      index === 0 ? { ...row, section: t("x1.settings.audio") } : row
    )
  );

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("x1.settings.display")}
      subtitle={t("x1.settings.displayDetail")}
      rows={rows}
      onBack={back}
    />
  );
}

const SPEAKER_SLOTS: { index: number; key: MessageKey }[] = [
  { index: 0, key: "audio.channelMap.fl" },
  { index: 1, key: "audio.channelMap.fr" },
  { index: 2, key: "audio.channelMap.c" },
  { index: 3, key: "audio.channelMap.lfe" },
  { index: 4, key: "audio.channelMap.bl" },
  { index: 5, key: "audio.channelMap.br" }
];

function parseChannelMap(raw: string): number[] | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === "auto" || trimmed === "default" || trimmed === "off") return null;
  const parts = trimmed.split(",").map((part) => Number.parseInt(part.trim(), 10));
  if (parts.length !== 6 || parts.some((value) => !Number.isFinite(value) || value < 0 || value > 256)) {
    return null;
  }
  return parts;
}

function defaultChannelMapFor(channels: number): number[] {
  if (channels >= 6) return [1, 2, 3, 4, 5, 6];
  if (channels >= 4) return [1, 2, 0, 0, 3, 4];
  return [1, Math.min(2, Math.max(1, channels)), 0, 0, 0, 0];
}

function formatOutputChannel(channel: number, names?: string[]): string {
  if (channel <= 0) return t("common.off");
  const base = t("audio.microphone.channelNumber", { number: channel });
  const custom = names?.[channel - 1]?.trim();
  return custom ? `${channel} · ${custom}` : base;
}

function ChannelMapControl({ raw, device }: { raw: string; device?: AudioOutput }) {
  const state = useNative();
  const hwChannels = Math.max(2, Math.min(device?.channels ?? 2, 64));
  const parsed = parseChannelMap(raw);
  const isCustom = parsed !== null;
  const mapping = parsed ?? defaultChannelMapFor(hwChannels);
  const activeSlot = state.speakerTest.running ? state.speakerTest.channel : -1;
  const commit = (next: number[]) => setCvar("audio_channel_map", next.join(","));
  const stepSlot = (slot: number, delta: number) => {
    const next = [...mapping];
    const span = hwChannels + 1;
    next[slot] = (next[slot] + delta + span) % span;
    commit(next);
  };
  return (
    <div className="x1-audio-map">
      <div className="x1-segmented" role="radiogroup" aria-label={t("audio.channelMap")}>
        <button
          type="button"
          role="radio"
          aria-checked={!isCustom}
          className="x1-segment-button x1-focusable"
          data-x1-focus
          data-selected={!isCustom ? "true" : undefined}
          onClick={() => setCvar("audio_channel_map", "auto")}
        >
          {t("controller.automatic")}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={isCustom}
          className="x1-segment-button x1-focusable"
          data-x1-focus
          data-selected={isCustom ? "true" : undefined}
          onClick={() => {
            if (!isCustom) commit(defaultChannelMapFor(hwChannels));
          }}
        >
          {t("audio.channelMap.custom")}
        </button>
      </div>
      {isCustom ? (
        <div className="x1-audio-channel-list">
          {SPEAKER_SLOTS.map(({ index, key }) => {
            const label = t(key);
            const channel = mapping[index];
            const active = activeSlot === index;
            return (
              <div
                key={key}
                className="x1-audio-channel-row"
                data-active={active ? "true" : undefined}
              >
                <span className="x1-audio-channel-label">{label}</span>
                <div className="x1-audio-channel-steps">
                  <button
                    type="button"
                    className="x1-segment-button x1-focusable"
                    data-x1-focus
                    aria-label={`${label} −`}
                    onClick={() => stepSlot(index, -1)}
                  >
                    −
                  </button>
                  <span className="x1-audio-channel-value">
                    {formatOutputChannel(channel, device?.channelNames)}
                  </span>
                  <button
                    type="button"
                    className="x1-segment-button x1-focusable"
                    data-x1-focus
                    aria-label={`${label} +`}
                    onClick={() => stepSlot(index, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function SpeakerTestControl({
  surroundMode,
  speakerTest
}: {
  surroundMode: string;
  speakerTest: SpeakerTest;
}) {
  const running = speakerTest.running;
  const channel = running ? speakerTest.channel : -1;
  const locking = running && channel === -2;
  const activeSlot = SPEAKER_SLOTS.find((slot) => slot.index === channel);
  const mode = speakerTest.mode;
  let note: string | null = null;
  if (mode === "ac3") note = t("audio.speakerTest.modeAc3");
  else if (mode === "failed") note = t("audio.speakerTest.failed");
  else if (speakerTest.requestedAc3 && mode === "pcm51") note = t("audio.speakerTest.ac3FallbackPcm51");
  else if (speakerTest.requestedAc3 && mode === "stereo") note = t("audio.speakerTest.ac3FallbackStereo");
  const startLabel =
    surroundMode === "ac3" ? t("audio.speakerTest.startAc3") : t("audio.speakerTest.start");
  return (
    <div className="x1-audio-test">
      <div className="x1-audio-test-row">
        <button
          type="button"
          className="x1-segment-button x1-focusable"
          data-x1-focus
          aria-pressed={running}
          onClick={() => send({ op: "speakerTest", action: running ? "stop" : "start" })}
        >
          {running ? t("audio.speakerTest.stop") : startLabel}
        </button>
        {locking ? (
          <span className="x1-audio-test-status">{t("audio.speakerTest.lockingAc3")}</span>
        ) : running && activeSlot ? (
          <span className="x1-audio-test-status">
            {t("audio.speakerTest.playing", { speaker: t(activeSlot.key) })}
          </span>
        ) : null}
      </div>
      {note ? <p className="x1-setting-detail-text">{note}</p> : null}
    </div>
  );
}

function audioRows(state: ReturnType<typeof useNative>): SettingRow[] {
  const outputOptions: Option[] = [
    { value: "default", label: t("audio.microphone.default"), recommended: true },
    ...state.audioOutputs.map((device) => ({ value: device.name, label: device.name }))
  ];
  const outputCurrent = String(state.cvars.audio_output_device?.value ?? "default");
  if (outputCurrent && !outputOptions.some((option) => option.value === outputCurrent)) {
    outputOptions.push({ value: outputCurrent, label: outputCurrent });
  }
  const activeOutput =
    outputCurrent === "" || outputCurrent.toLowerCase() === "default"
      ? state.audioOutputs.find((device) => device.isDefault) ?? state.audioOutputs[0]
      : state.audioOutputs.find((device) => device.name.toLowerCase() === outputCurrent.toLowerCase()) ??
        state.audioOutputs.find((device) => device.isDefault) ??
        state.audioOutputs[0];

  const rawApu = String(state.cvars.apu?.value ?? "any").toLowerCase();
  const backend = rawApu === "nop" ? "nop" : rawApu === "sdl" ? "sdl" : "coreaudio";
  const usingCoreAudio = backend === "coreaudio";
  const backendOptions: Option[] = [
    { value: "coreaudio", label: t("audio.coreaudio"), recommended: true },
    { value: "sdl", label: t("audio.sdl") },
    { value: "nop", label: t("home.gameFolders.none") }
  ];
  const surroundRaw = String(state.cvars.audio_surround_mode?.value ?? "auto").toLowerCase();
  const surroundMode =
    surroundRaw === "stereo" || surroundRaw === "pcm51" || surroundRaw === "ac3" ? surroundRaw : "auto";
  const surroundOptions: Option[] = [
    { value: "auto", label: t("controller.automatic"), recommended: true },
    { value: "stereo", label: t("audio.surround.stereo") },
    { value: "pcm51", label: t("audio.surround.pcm51") },
    { value: "ac3", label: t("audio.surround.ac3") }
  ];
  const surroundNote =
    surroundMode === "ac3"
      ? activeOutput && activeOutput.supportsPassthrough === false
        ? t("audio.surround.ac3Unsupported")
        : t("audio.surround.ac3Note")
      : surroundMode === "pcm51" && activeOutput && (activeOutput.channels ?? 2) < 6
        ? t("audio.surround.pcm51Unsupported")
        : null;
  const channelMapRaw = String(state.cvars.audio_channel_map?.value ?? "auto");
  const parsedMap = parseChannelMap(channelMapRaw);
  const showChannelMap =
    surroundMode !== "stereo" &&
    surroundMode !== "ac3" &&
    ((activeOutput?.channels ?? 2) > 2 || parsedMap !== null);

  const coreAudioRows: SettingRow[] = [
    cvarSetting("audio_output_device", {
      label: t("controller.device"),
      detail: <p>{t("audio.output.detail")}</p>,
      choices: outputOptions,
      control: "choice"
    }),
    cvarSetting("audio_surround_mode", {
      label: t("audio.surround"),
      detail: (
        <>
          <p>{t("audio.surround.detail")}</p>
          {surroundNote ? <p className="x1-setting-detail-text">{surroundNote}</p> : null}
        </>
      ),
      choices: surroundOptions,
      control: "choice"
    }),
    ...(showChannelMap
      ? [
          {
            id: "audio-channel-map",
            label: t("audio.channelMap"),
            detail: <p>{t("audio.channelMap.detail")}</p>,
            value: parsedMap ? t("audio.channelMap.custom") : t("controller.automatic"),
            control: <ChannelMapControl raw={channelMapRaw} device={activeOutput} />
          } satisfies SettingRow
        ]
      : []),
    {
      id: "speaker-test",
      label: t("audio.speakerTest.title"),
      value: state.speakerTest.running ? t("audio.speakerTest.playing", { speaker: t(SPEAKER_SLOTS.find((slot) => slot.index === state.speakerTest.channel)?.key ?? "audio.surround") }) : undefined,
      control: <SpeakerTestControl surroundMode={surroundMode} speakerTest={state.speakerTest} />
    }
  ];

  const micOptions: Option[] = [
    { value: "auto", label: t("controller.automatic"), recommended: true },
    { value: "default", label: t("audio.microphone.default") },
    { value: "none", label: t("common.off") },
    ...state.audioInputs.map((device) => ({ value: device.name, label: device.name }))
  ];
  for (const name of [
    String(state.cvars.mic_input_device?.value ?? "auto"),
    String(state.cvars.mic_input_device_2?.value ?? "auto")
  ]) {
    if (name && !micOptions.some((option) => option.value === name)) {
      micOptions.push({ value: name, label: name });
    }
  }
  const maxMicChannels = Math.max(1, ...state.audioInputs.map((device) => device.channels));
  const micChannelOptions: Option[] = [];
  if (maxMicChannels > 1) {
    for (let channel = 1; channel <= maxMicChannels; ++channel) {
      micChannelOptions.push({
        value: channel,
        label: t("audio.microphone.channelNumber", { number: channel }),
        recommended: channel === 1
      });
    }
    micChannelOptions.push({
      value: 0,
      label: t("audio.microphone.channelMix")
    });
  }

  return [
    cvarSetting("volume", {
      label: t("pref.volume"),
      detail: <p>{t("audio.sound.detail")}</p>,
      control: "slider",
      min: 0,
      max: 100,
      step: 1,
      format: (value) => `${Math.round(value)}%`,
      valueFormat: (value) => `${Math.round(Number(value))}%`
    }),
    cvarSetting("mute", {
      label: t("audio.gameSound"),
      detail: <p>{t("audio.sound.detail")}</p>
    }),
    cvarSetting("apu", {
      label: t("audio.output"),
      detail: (
        <>
          <p>{t("audio.output.detail")}</p>
          {backend === "sdl" ? <p className="x1-setting-detail-text">{t("audio.output.sdlNote")}</p> : null}
        </>
      ),
      choices: backendOptions,
      control: "choice"
    }),
    ...(usingCoreAudio ? coreAudioRows : []),
    cvarSetting("apu_max_queued_frames", {
      label: t("audio.latency"),
      detail: <p>{t("audio.latency.detail")}</p>,
      control: "slider",
      min: 4,
      max: 64,
      step: 1,
      format: (value) => t("audio.frames", { count: value }),
      valueFormat: (value) => t("audio.frames", { count: Number(value) })
    }),
    cvarSetting("xma_decoder", {
      label: t("audio.decoder"),
      detail: <p>{t("audio.decoder.detail")}</p>,
      choices: DECODERS,
      control: "choice"
    }),
    cvarSetting("use_dedicated_xma_thread", {
      label: t("audio.decodeOnItsOwnThread"),
      detail: <p>{t("audio.decoder.threadNote")}</p>
    }),
    cvarSetting("mic_input_device", {
      section: t("audio.microphone"),
      label: t("audio.microphone"),
      detail: <p>{t("audio.microphone.detail")}</p>,
      choices: micOptions,
      control: "choice"
    }),
    cvarSetting("mic_input_device_2", {
      section: t("audio.microphone"),
      label: `${t("audio.microphone")} 2`,
      detail: <p>{t("audio.microphone.detail")}</p>,
      choices: micOptions,
      control: "choice"
    }),
    ...(micChannelOptions.length
      ? [
          cvarSetting("mic_input_channel", {
            section: t("audio.microphone"),
            label: t("audio.microphone.channel"),
            choices: micChannelOptions,
            control: "choice"
          })
        ]
      : []),
    cvarSetting("enable_xmp", {
      section: t("audio.musicPlayer"),
      label: t("audio.musicPlayer"),
      detail: <p>{t("audio.music.detail")}</p>
    }),
    {
      ...consoleSetting("music_volume", {
        section: t("audio.musicPlayer"),
        label: t("audio.musicVolume")
      }),
      value: <span>{formatPercent(Number(state.console.fields.find((field) => field.id === "music_volume")?.value ?? 1))}</span>,
      control: <MusicVolumeControl />
    },
    {
      id: "music-transport",
      section: t("audio.musicPlayer"),
      label: t("x1.guide.music"),
      detail: <p>{t("audio.music.empty")}</p>,
      value: musicValue(state.musicPlayer.state),
      control: <MusicTransport />
    }
  ].filter((row): row is SettingRow => !!row);
}
export function AudioScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("advanced.audio")}
      subtitle={t("x1.settings.audioDetail")}
      rows={audioRows(state)}
      onBack={back}
    />
  );
}

function musicValue(state: string) {
  if (state === "playing") return t("audio.playing");
  if (state === "paused") return t("audio.paused");
  return t("audio.music.empty");
}

export function CpuScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const navigate = useX1((store) => store.navigate);
  const rows: SettingRow[] = [
    {
      id: "speed",
      label: t("cpu.gameSpeed"),
      detail: <p>{t("cpu.speed.detail")}</p>,
      value: `${state.timeScalar.toFixed(2)}×`,
      control: <TimeScalarControl />
    },
    cvarSetting("guest_thread_qos", {
      label: t("cpu.threadScheduling"),
      detail: <p>{t("cpu.scheduling.detail")}</p>,
      choices: QOS,
      control: "choice",
      current: state.cvars.guest_thread_qos?.value === "" ? "all" : String(state.cvars.guest_thread_qos?.value ?? "all"),
      map: { "": t("graphics.qos.all") }
    }),
    cvarSetting("guest_thread_qos_class", {
      label: t("cpu.threadPriority"),
      detail: <p>{t("cpu.priority.note")}</p>,
      choices: QOS_CLASS,
      control: "choice"
    }),
    cvarSetting("ignore_thread_affinities", {
      label: t("cpu.ignoreThreadPlacement"),
      detail: <p>{t("cpu.threads.detail")}</p>
    }),
    cvarSetting("ignore_thread_priorities", { label: t("cpu.ignoreThreadPriorities") }),
    cvarSetting("ignore_trap_instructions", { label: t("cpu.skipDebugTraps") }),
    cvarSetting("clock_no_scaling", {
      section: t("cpu.compatibilityFixes"),
      label: t("cpu.useHostClock"),
      detail: <p>{t("cpu.compatibility.detail")}</p>
    }),
    cvarSetting("clock_source_raw", { section: t("cpu.compatibilityFixes"), label: t("cpu.readTheHardwareTimer") }),
    cvarSetting("disable_context_promotion", {
      section: t("cpu.compatibilityFixes"),
      label: t("cpu.disableContextPromotion")
    }),
    cvarSetting("disable_prefetch_and_cachecontrol", {
      section: t("cpu.compatibilityFixes"),
      label: t("cpu.skipCacheHints")
    }),
    cvarSetting("apply_patches", {
      section: t("cpu.patchesAndPlugins"),
      label: t("cpu.applyGamePatches"),
      detail: <p>{t("cpu.patches.detail")}</p>
    }),
    cvarSetting("allow_plugins", { section: t("cpu.patchesAndPlugins"), label: t("cpu.loadPluginsAndTrainers") }),
    // The exhaustive cvar list belongs to CPU & compatibility, not to a
    // separate Settings card.
    actionSetting({
      id: "advanced",
      section: t("x1.settings.advanced"),
      label: t("advanced.allSettings"),
      detail: <p>{t("x1.settings.advancedDetail")}</p>,
      onSelect: () => navigate("advanced")
    })
  ].filter((row): row is SettingRow => !!row);

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("x1.settings.cpu")}
      subtitle={t("x1.settings.cpuDetail")}
      rows={rows}
      onBack={back}
    />
  );
}

export function SystemScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const navigate = useX1((store) => store.navigate);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const notify = useNotify();
  const has = (id: string) => state.console.fields.some((field) => field.id === id);
  const cvar = (name: CvarName) => !!state.cvars[name];

  const consoleRow = (id: string, label: string, section?: string, detail?: ReactNode) =>
    has(id) ? consoleSetting(id, { label, section, detail }) : null;

  const rows: SettingRow[] = [
    preferenceSetting("theme", { section: t("dashboard.section"), detail: <p>{t("dashboard.theme.detail")}</p> }),
    preferenceSetting("motion", { section: t("dashboard.section"), detail: <p>{t("dashboard.motion.detail")}</p> }),
    preferenceSetting("background", {
      section: t("dashboard.section"),
      detail: <p>{t("dashboard.background.detail")}</p>
    }),
    preferenceSetting("sound", { section: t("dashboard.section") }),
    preferenceSetting("volume", { section: t("dashboard.section") }),
    preferenceSetting("notifications", {
      section: t("dashboard.section"),
      detail: <p>{t("dashboard.notifications.detail")}</p>
    }),
    preferenceSetting("colorVision", {
      section: t("dashboard.section"),
      detail: <p>{t("dashboard.colorVision.detail")}</p>
    }),
    preferenceSetting("language", { section: t("dashboard.section"), detail: <p>{t("dashboard.language.detail")}</p> }),
    cvarSetting("dashboard_freezes_game", {
      section: t("dashboard.section"),
      label: t("dashboard.pause"),
      detail: <p>{t("dashboard.pause.detail")}</p>
    }),
    cvarSetting("preferences_key", {
      section: t("dashboard.section"),
      label: t("controller.dashboardKey"),
      choices: ["F6", "F7", "F8", "F10", "none"].map((value) => ({ value, label: value === "none" ? t("home.gameFolders.none") : value })),
      control: "choice"
    }),
    cvarSetting("preferences_button", {
      section: t("dashboard.section"),
      label: t("controller.dashboardButton"),
      choices: [
        { value: "guide", label: t("controller.tapGuide") },
        { value: "back_start", label: "Back + Start" },
        { value: "none", label: t("home.gameFolders.none") }
      ],
      control: "choice"
    }),

    consoleRow("language", t("system.consoleLanguage"), t("system.languageAndRegion"), <>
            <p>{t("system.language.detail")}</p>
            <p className="x1-setting-detail-text">{t("dashboard.language.detail")}</p>
          </>),
    consoleRow("country", t("system.country"), t("system.languageAndRegion")),
    consoleRow("time_zone", t("system.dateAndTime"), t("system.dateAndTime"), <p>{t("system.clock.detail")}</p>),
    consoleRow("clock_24h", t("console.clock24h"), t("system.dateAndTime")),
    consoleRow("dst_off", t("console.dstOff"), t("system.dateAndTime")),
    consoleRow("audio_mono", t("console.mono"), t("audio.output"), <p>{t("system.audio.detail")}</p>),
    consoleRow("dolby_digital", "Dolby Digital", t("audio.output")),
    consoleRow("dolby_pro_logic", "Dolby Pro Logic", t("audio.output")),
    consoleRow("parental_control", t("console.parentalControl"), t("system.familySettings"), <p>{t("system.family.detail")}</p>),
    consoleRow("mac_address", t("console.macAddress"), t("system.console"), <p>{t("system.console.detail")}</p>),
    ...state.console.fields
      .filter(
        (field) =>
          ![
            "language",
            "country",
            "time_zone",
            "dst_off",
            "clock_24h",
            "av_region",
            "resolution",
            "widescreen",
            "audio_mono",
            "dolby_pro_logic",
            "dolby_digital",
            "music_volume",
            "parental_control",
            "mac_address"
          ].includes(field.id)
      )
      .map((field) => consoleSetting(field.id, { section: t("system.console"), label: field.label })),

    actionSetting({
      id: "system-link",
      section: t("system.systemLink"),
      label: t("system.systemLink"),
      detail: (
        <p>
          {t("system.systemLink.detail")} {t("system.systemLink.localNetwork")}
        </p>
      ),
      actionLabel: t("system.openPrivacySecurity"),
      onSelect: () => {
        window.location.href =
          "x-apple.systempreferences:com.apple.preference.security";
      }
    }),
    actionSetting({
      id: "data-folder",
      section: t("advanced.storage"),
      label: t("system.dataFolder"),
      value: state.storagePaths.storage_root || state.dataFolder,
      actionLabel: t("folder.choose"),
      detail: <p>{t("system.dataFolderDetail")}</p>,
      onSelect: () => send({ op: "pickDataFolder" })
    }),
    actionSetting({
      id: "reveal-storage-root",
      section: t("advanced.storage"),
      label: t("system.dataFolderInFinder"),
      value: state.storagePaths.storage_root || state.dataFolder,
      actionLabel: t("profiles.picker.manage.reveal"),
      detail: <p>{t("system.dataFolderDetail")}</p>,
      onSelect: () => send({ op: "revealFolder", name: "storage_root" })
    }),
    actionSetting({
      id: "reveal-content-root",
      section: t("advanced.storage"),
      label: t("system.contentFolder"),
      value: state.storagePaths.content_root,
      actionLabel: t("profiles.picker.manage.reveal"),
      detail: <p>{t("system.contentFolderDetail")}</p>,
      onSelect: () => send({ op: "revealFolder", name: "content_root" })
    }),
    actionSetting({
      id: "reveal-cache-root",
      section: t("advanced.storage"),
      label: t("system.cacheFolder"),
      value: state.storagePaths.cache_root,
      actionLabel: t("profiles.picker.manage.reveal"),
      detail: <p>{t("system.cacheFolderDetail")}</p>,
      onSelect: () => send({ op: "revealFolder", name: "cache_root" })
    }),
    actionSetting({
      id: "reveal-save-root",
      section: t("advanced.storage"),
      label: t("system.savesFolder"),
      value: state.storagePaths.save_root,
      actionLabel: t("profiles.picker.manage.reveal"),
      detail: <p>{t("system.savesFolderDetail")}</p>,
      onSelect: () => send({ op: "revealFolder", name: "save_root" })
    }),
    actionSetting({
      id: "reveal-install-root",
      section: t("advanced.storage"),
      label: t("system.installsFolder"),
      value: state.storagePaths.install_root,
      actionLabel: t("profiles.picker.manage.reveal"),
      detail: <p>{t("system.installsFolderDetail")}</p>,
      onSelect: () => send({ op: "revealFolder", name: "install_root" })
    }),
    cvarSetting("mount_cache", { section: t("advanced.storage"), label: t("system.mountCache") }),
    cvarSetting("mount_scratch", { section: t("advanced.storage"), label: t("system.mountScratch") }),
    cvarSetting("mount_memory_unit", { section: t("advanced.storage"), label: t("system.mountMemoryUnit") }),

    cvarSetting("apply_title_update", {
      section: t("system.titleUpdates"),
      label: t("system.applyTitleUpdates"),
      detail: <p>{t("system.updates.detail")}</p>
    }),
    cvarSetting("allow_incompatible_title_update", {
      section: t("system.titleUpdates"),
      label: t("system.allowOtherVersionUpdates")
    }),
    cvarSetting("discord", {
      section: "Discord",
      label: t("system.discord.share"),
      detail: <p>{t("system.discord.detail")}</p>
    }),
    cvarSetting("log_level", {
      section: t("advanced.logging"),
      label: t("advanced.logging"),
      detail: <p>{t("system.logging.detail")}</p>,
      choices: LOG_LEVELS,
      control: "choice"
    }),
    actionSetting({
      id: "console-reset",
      section: t("system.console"),
      label: t("system.resetConsoleSettings"),
      actionLabel: t("settings.resetDefaults"),
      detail: <p>{t("system.console.detail")}</p>,
      onSelect: () =>
        setDialog(
          <X1Confirm
            title={t("system.resetConsoleSettings")}
            confirmLabel={t("settings.resetDefaults")}
            destructive
            onCancel={closeDialog}
            onConfirm={() => {
              send({ op: "consoleReset" });
              closeDialog();
              notify(t("settings.resetDefaults"), t("system.resetConsoleSettings"));
            }}
          >
            <p>{t("system.console.detail")}</p>
          </X1Confirm>
        )
    }),
    {
      id: "shortcuts",
      section: t("dashboard.section"),
      label: t("dashboard.shortcuts"),
      detail: (
        <ul className="x1-shortcuts">
          <li>{t("dashboard.shortcuts.rows")}</li>
          <li>{t("dashboard.shortcuts.open")}</li>
          <li>{t("dashboard.shortcuts.options")}</li>
          <li>{t("dashboard.shortcuts.saved")}</li>
        </ul>
      )
    },
    actionSetting({
      id: "notifications",
      section: t("dashboard.notifications"),
      label: t("dashboard.notifications"),
      detail: <p>{t("dashboard.sound.detail")}</p>,
      onSelect: () => navigate("notifications")
    }),
    actionSetting({
      id: "about",
      section: t("dashboard.about"),
      label: t("dashboard.about"),
      detail: <p>{t("dashboard.about.detail")}</p>,
      onSelect: () => navigate("about")
    })
  ].filter((row): row is SettingRow => !!row);

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("system.title")}
      subtitle={t("x1.settings.systemDetail")}
      rows={rows}
      onBack={back}
    />
  );
}

export function AdvancedScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const notify = useNotify();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase();

  // Folder locations are managed from System > Storage (including the
  // single data-folder relocation) and the removed graphics backend rows are
  // not part of the desktop product.
  const hiddenSettings = new Set<CvarName>([
    "save_root",
    "install_root",
    "cache_root",
    "storage_root",
    "content_root",
    "gpu",
    "local_network_permission_asked"
  ]);

  const names = (Object.keys(state.cvars) as CvarName[])
    .filter((name) => !hiddenSettings.has(name))
    .filter((name) => {
      if (!needle) return true;
      const cvar = state.cvars[name]!;
      return (
        name.toLocaleLowerCase().includes(needle) ||
        cvar.description.toLocaleLowerCase().includes(needle) ||
        cvar.category.toLocaleLowerCase().includes(needle)
      );
    })
    .sort((a, b) => {
      const ca = state.cvars[a]!.category;
      const cb = state.cvars[b]!.category;
      return ca.localeCompare(cb) || a.localeCompare(b);
    });

  const rows: SettingRow[] = [
    actionSetting({
      id: "reset-all",
      section: t("advanced.allSettings"),
      label: t("settings.resetDefaults"),
      actionLabel: t("settings.resetDefaults"),
      detail: <p>{t("advanced.reset.detail")}</p>,
      onSelect: () =>
        setDialog(
          <X1Confirm
            title={t("settings.resetDefaults")}
            confirmLabel={t("settings.resetDefaults")}
            destructive
            onCancel={closeDialog}
            onConfirm={() => {
              send({ op: "resetAll" });
              closeDialog();
              notify(t("settings.resetDefaults"), t("advanced.reset.detail"));
            }}
          >
            <p>{t("advanced.reset.detail")}</p>
          </X1Confirm>
        )
    }),
    ...names.map((name) =>
      cvarSetting(name, {
        section: state.cvars[name]!.category,
        label: humanize(name),
        detail: <CvarDescriptionText name={name} />
      })
    )
  ];

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("advanced.title")}
      subtitle={t("advanced.warning")}
      rows={rows}
      onBack={back}
      top={
        <label className="x1-search" style={{ marginTop: 20 }}>
          <IconSearch size={17} />
          <input
            type="text"
            role="searchbox"
            autoComplete="off"
            spellCheck={false}
            data-x1-focus
            value={query}
            placeholder={t("advanced.search.placeholder")}
            aria-label={t("advanced.findASetting")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      }
    />
  );
}

function CvarDescriptionText({ name }: { name: CvarName }) {
  const cvar = useNative().cvars[name];
  if (!cvar) return null;
  return <p className="x1-setting-detail-text">{cvar.description}</p>;
}
