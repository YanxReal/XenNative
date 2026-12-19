import { send, useNative } from "@bridge/native";
import { t } from "@app/i18n";
import { CvarValue, SettingsPage, actionSetting, type SettingRow } from "./ui";
import { useX1 } from "./store";

/* ==========================================================================
   Software updates: schedule, update channel and manual checks, in their own
   Settings screen above About XenNative. Release builds default to the stable
   feed and pre-release/development builds to the dev-channel feed; the channel
   selector overrides that for this install.
   ========================================================================== */

function UpdateScheduleControl() {
  const state = useNative();
  const showToast = useX1((store) => store.showToast);
  const selected = state.cvars.check_for_updates?.value;
  const choices: { value: "launch" | "weekly" | "monthly" | "never"; label: string }[] = [
    { value: "launch", label: t("dashboard.update.launch") },
    { value: "weekly", label: t("dashboard.update.weekly") },
    { value: "monthly", label: t("dashboard.update.monthly") },
    { value: "never", label: t("dashboard.update.never") }
  ];
  return (
    <div className="x1-segmented" role="radiogroup" aria-label={t("dashboard.update.when")}>
      {choices.map((choice) => {
        const isSelected = selected === choice.value;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className="x1-segment-button x1-focusable"
            data-x1-focus
            data-selected={isSelected ? "true" : undefined}
            onClick={() => {
              send({ op: "updateOffer", schedule: choice.value });
              showToast(t("toast.preferenceSaved"), choice.label);
            }}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}

function UpdateChannelControl() {
  const state = useNative();
  const showToast = useX1((store) => store.showToast);
  const choices: { value: "release" | "development"; label: string }[] = [
    { value: "release", label: t("updates.channel.release") },
    { value: "development", label: t("updates.channel.development") }
  ];
  return (
    <div className="x1-segmented" role="radiogroup" aria-label={t("updates.channel")}>
      {choices.map((choice) => {
        const isSelected = state.updater.channel === choice.value;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className="x1-segment-button x1-focusable"
            data-x1-focus
            data-selected={isSelected ? "true" : undefined}
            onClick={() => {
              if (isSelected) return;
              send({ op: "setUpdateChannel", channel: choice.value });
              showToast(t("updates.channel"), choice.label);
            }}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}

export function UpdatesScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const showToast = useX1((store) => store.showToast);
  const channelLabel = t(
    state.updater.channel === "development" ? "updates.channel.development" : "updates.channel.release"
  );
  const rows: SettingRow[] = state.updater.available
    ? [
        {
          id: "update-schedule",
          section: t("dashboard.update"),
          label: t("dashboard.update.when"),
          value: <CvarValue name="check_for_updates" />,
          detail: <p>{t("updateOffer.later")}</p>,
          control: <UpdateScheduleControl />
        },
        {
          id: "update-channel",
          section: t("dashboard.update"),
          label: t("updates.channel"),
          value: channelLabel,
          detail: <p>{t("updates.channel.detail")}</p>,
          control: <UpdateChannelControl />
        },
        actionSetting({
          id: "check-updates",
          section: t("dashboard.update"),
          label: t("dashboard.update.check"),
          actionLabel: t("dashboard.update.check"),
          detail: <p>{t("dashboard.update.detail")}</p>,
          onSelect: () => {
            send({ op: "action", id: "checkForUpdates" });
            showToast(t("dashboard.update.check"), t("dashboard.update.detail"));
          }
        })
      ]
    : [
        {
          id: "update-unavailable",
          section: t("dashboard.update"),
          label: t("dashboard.update"),
          detail: <p>{t("dashboard.update.unavailable")}</p>,
          disabled: true
        }
      ];

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("dashboard.update")}
      subtitle={t("dashboard.update.detail")}
      rows={rows}
      onBack={back}
    />
  );
}
