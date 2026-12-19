import { useEffect } from "react";
import { send, useNative } from "@bridge/native";
import { t } from "@app/i18n";
import { X1Dialog } from "./ui";

/* ==========================================================================
   First-run media offer: the dashboard sounds and the Xbox 360 gamer-picture
   library are not shipped. The app asks before fetching either one, and the
   same list follows the downloads while they run.
   ========================================================================== */

function MediaRows({ optimistic = false }: { optimistic?: boolean }) {
  const state = useNative();
  const sounds = state.dashSounds;
  const pictures = state.gamerPictures;
  const percent =
    pictures.total > 0
      ? Math.min(100, Math.max(0, Math.round((pictures.received / pictures.total) * 100)))
      : 0;

  const soundsDownloading =
    sounds.status === "downloading" || (optimistic && sounds.status === "missing");
  const picturesDownloading =
    pictures.status === "downloading" || (optimistic && pictures.status === "missing");

  const soundsStatus =
    sounds.status === "ready"
      ? t("dashboard.sound.downloaded", { credit: sounds.pack ?? "XenNative" })
      : soundsDownloading
        ? t("dashboard.sound.downloading")
        : sounds.status === "failed"
          ? t("dashboard.sound.failed")
          : t("dashboard.sound.notDownloaded");
  const picturesStatus =
    pictures.status === "ready"
      ? t("profiles.picker.count", { count: pictures.pictures })
      : picturesDownloading
        ? t("profiles.picker.more.downloading", { percent })
        : pictures.status === "installing"
          ? t("profiles.picker.more.installing")
          : pictures.status === "failed"
            ? t("profiles.picker.more.failed")
            : t("dashboard.sound.notDownloaded");

  return (
    <ul className="x1-firstrun-list">
      <li className="x1-firstrun-item" data-status={soundsDownloading ? "downloading" : sounds.status}>
        <div className="x1-firstrun-head">
          <b>{t("dashboard.sound")}</b>
          <span className="x1-firstrun-state">{soundsStatus}</span>
        </div>
        <p>
          {t("firstRunMedia.soundsDetail", {
            author: sounds.author ?? "squabbled",
            site: sounds.site ?? "DeckThemes"
          })}
        </p>
        {soundsDownloading ? (
          <div
            className="x1-progress x1-progress--indeterminate"
            role="progressbar"
            aria-label={t("dashboard.sound")}
          >
            <span />
          </div>
        ) : null}
      </li>
      <li
        className="x1-firstrun-item"
        data-status={picturesDownloading ? "downloading" : pictures.status}
      >
        <div className="x1-firstrun-head">
          <b>{t("profiles.pictures")}</b>
          <span className="x1-firstrun-state">{picturesStatus}</span>
        </div>
        <p>
          {t("firstRunMedia.picturesDetail", {
            site: pictures.site ?? "archive.org",
            size: Math.round((pictures.total || 0) / 1_000_000) || 25
          })}
        </p>
        {picturesDownloading ? (
          <div
            className="x1-progress"
            role="progressbar"
            aria-label={t("profiles.pictures")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span style={{ width: `${percent}%` }} />
          </div>
        ) : null}
      </li>
    </ul>
  );
}

export function FirstRunMediaOffer({
  onAccept,
  onDecline
}: {
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <X1Dialog
      title={t("firstRunMedia.title")}
      onClose={onDecline}
      actions={
        <>
          <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={onDecline}>
            {t("firstRunMedia.notNow")}
          </button>
          <button
            type="button"
            className="x1-btn x1-btn--green x1-focusable"
            data-x1-focus
            data-x1-initial
            onClick={onAccept}
          >
            {t("firstRunMedia.download")}
          </button>
        </>
      }
    >
      <p>{t("firstRunMedia.detail")}</p>
      <MediaRows />
    </X1Dialog>
  );
}

export function FirstRunMediaProgress({ onClose }: { onClose: () => void }) {
  const state = useNative();
  const ready = state.dashSounds.status === "ready" && state.gamerPictures.status === "ready";
  const failed =
    state.dashSounds.status === "failed" || state.gamerPictures.status === "failed";
  // Missing before the native side answers the download request still counts
  // as starting, so the dialog never flashes a failure button on open.
  const starting = !ready && !failed;
  const busy =
    starting ||
    state.dashSounds.status === "downloading" ||
    state.gamerPictures.status === "downloading" ||
    state.gamerPictures.status === "installing";

  // Focus the dialog's primary control when the state changes which one it is
  // (starting -> background, finished -> Done, failed -> Try again).
  useEffect(() => {
    const dialogs = document.querySelectorAll<HTMLElement>("[data-x1-dialog]");
    const dialog = dialogs[dialogs.length - 1];
    const target =
      dialog?.querySelector<HTMLElement>("[data-x1-initial]") ??
      dialog?.querySelector<HTMLElement>("[data-x1-focus]");
    target?.focus({ preventScroll: true });
  }, [busy, ready]);

  return (
    <X1Dialog
      title={t("firstRunMedia.title")}
      onClose={onClose}
      actions={
        busy ? (
          <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={onClose}>
            {t("firstRunMedia.background")}
          </button>
        ) : ready ? (
          <button
            type="button"
            className="x1-btn x1-btn--green x1-focusable"
            data-x1-focus
            data-x1-initial
            onClick={onClose}
          >
            {t("firstRunMedia.done")}
          </button>
        ) : (
          <>
            <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={onClose}>
              {t("firstRunMedia.close")}
            </button>
            <button
              type="button"
              className="x1-btn x1-btn--green x1-focusable"
              data-x1-focus
              data-x1-initial
              onClick={() => send({ op: "firstRunMedia", action: "download" })}
            >
              {t("dashboard.sound.retry")}
            </button>
          </>
        )
      }
    >
      <MediaRows optimistic={starting} />
    </X1Dialog>
  );
}
