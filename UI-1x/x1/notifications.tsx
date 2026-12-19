import { send, useNative } from "@bridge/native";
import { formatNumber, t } from "@app/i18n";
import {
  SettingsPage,
  X1Confirm,
  actionSetting,
  cvarSetting,
  preferenceSetting,
  type SettingRow
} from "./ui";
import { useX1 } from "./store";

/* ==========================================================================
   Notifications and offers: dashboard sounds, gamer pictures and the
   notification position. Updates have their own Settings screen. All actions
   are the existing native messages; the cards and dialogs are new.
   ========================================================================== */

export function NotificationsScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const showToast = useX1((store) => store.showToast);
  const sounds = state.dashSounds;
  const pictures = state.gamerPictures;
  const megabytes = Math.round((pictures.total || pictures.bytes) / 1_000_000);

  const soundsValue =
    sounds.status === "ready"
      ? t("dashboard.sound.downloaded", { credit: sounds.pack ?? "XenNative" })
      : sounds.status === "downloading"
        ? t("dashboard.sound.downloading")
        : sounds.status === "failed"
          ? t("dashboard.sound.failed")
          : t("dashboard.sound.notDownloaded");

  const picturesValue =
    pictures.status === "ready"
      ? t("profiles.picker.count", { count: pictures.pictures })
      : pictures.status === "downloading"
        ? t("profiles.picker.more.downloading", {
            percent: pictures.total ? Math.round((pictures.received / pictures.total) * 100) : 0
          })
        : pictures.status === "installing"
          ? t("profiles.picker.more.installing")
          : pictures.status === "failed"
            ? t("profiles.picker.more.failed")
            : t("dashboard.sound.notDownloaded");

  const rows: SettingRow[] = [
    actionSetting({
      id: "sounds",
      section: t("dashboard.sound"),
      label: t("dashboard.sound"),
      value: soundsValue,
      actionLabel:
        sounds.status === "failed"
          ? t("dashboard.sound.retry")
          : sounds.status === "ready"
            ? undefined
            : t("dashboard.sound.download"),
      detail: (
        <p>
          {t("dashboard.sound.missing", {
            credit: sounds.pack ?? "XenNative"
          })}
        </p>
      ),
      disabled: sounds.status === "downloading" || sounds.status === "unavailable" || sounds.status === "ready",
      onSelect: () => {
        if (sounds.status === "ready") {
          send({ op: "dashSounds", action: "decline" });
        } else {
          send({ op: "dashSounds", action: "download" });
          showToast(t("dashboard.sound"), t("dashboard.sound.downloading"));
        }
      }
    }),
    preferenceSetting("sound", { section: t("dashboard.sound"), label: t("pref.sound") }),
    preferenceSetting("volume", { section: t("dashboard.sound"), label: t("pref.volume") }),

    actionSetting({
      id: "pictures",
      section: t("profiles.pictures"),
      label: t("profiles.pictures"),
      value: picturesValue,
      actionLabel:
        pictures.status === "ready"
          ? t("profiles.picker.manage.reveal")
          : t("profiles.picker.more"),
      detail: (
        <p>
          {t("profiles.pictures.offer", {
            collection: pictures.collection ?? "Xbox 360",
            site: pictures.site ?? "archive.org",
            size: megabytes || 25
          })}
        </p>
      ),
      disabled: pictures.status === "downloading" || pictures.status === "installing" || pictures.status === "unavailable",
      onSelect: () => {
        if (pictures.status === "ready") {
          send({ op: "gamerPicturesReveal" });
        } else {
          send({ op: "gamerPicturesDownload" });
          showToast(t("profiles.pictures"), t("profiles.pictures.started"));
        }
      }
    }),
    ...(pictures.status === "ready"
      ? [
          actionSetting({
            id: "pictures-reveal",
            section: t("profiles.pictures"),
            label: t("profiles.picker.manage.reveal"),
            detail: <p>{t("profiles.picker.manage.reveal.detail")}</p>,
            onSelect: () => send({ op: "gamerPicturesReveal" })
          }),
          actionSetting({
            id: "pictures-delete",
            section: t("profiles.pictures"),
            label: t("profiles.picker.manage.delete"),
            detail: <p>{t("profiles.picker.manage.delete.detail", { size: megabytes })}</p>,
            onSelect: () =>
              setDialog(
                <X1Confirm
                  title={t("profiles.picker.manage.delete")}
                  confirmLabel={t("profiles.picker.manage.delete.short")}
                  destructive
                  onCancel={closeDialog}
                  onConfirm={() => {
                    send({ op: "gamerPicturesDelete" });
                    closeDialog();
                    showToast(t("profiles.pictures"), t("profiles.picker.manage.deleted"));
                  }}
                >
                  <p>{t("profiles.picker.manage.note")}</p>
                </X1Confirm>
              )
          })
        ]
      : []),

    preferenceSetting("notifications", {
      section: t("dashboard.notifications"),
      label: t("dashboard.notifications"),
      detail: <p>{t("dashboard.notifications.detail")}</p>
    }),
    cvarSetting("show_achievement_notification", {
      section: t("dashboard.notifications"),
      label: t("achievements.notification"),
      detail: <p>{t("achievements.notificationDetail")}</p>
    }),
    {
      id: "version",
      section: t("dashboard.about"),
      label: t("dashboard.about"),
      value: state.appVersion,
      detail: <p>{t("dashboard.about.build", { build: state.appBuild || t("dashboard.about.unknownBuild") })}</p>
    }
  ];

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("dashboard.notifications")}
      rows={rows}
      onBack={back}
    />
  );
}
