import { t } from "@app/i18n";
import { X1Dialog } from "./ui";

/* ==========================================================================
   First-launch System Link local-network offer: shown once after the media
   and update offers are answered. Declining skips any local-network socket
   activity; allowing asks the native app to trigger macOS's permission prompt.
   ========================================================================== */

export function LocalNetworkOffer({
  onAnswer
}: {
  onAnswer: (allow: boolean) => void;
}) {
  return (
    <X1Dialog
      title={t("localNetworkOffer.title")}
      onClose={() => onAnswer(false)}
      actions={
        <>
          <button
            type="button"
            className="x1-btn x1-focusable"
            data-x1-focus
            onClick={() => onAnswer(false)}
          >
            {t("localNetworkOffer.notNow")}
          </button>
          <button
            type="button"
            className="x1-btn x1-btn--green x1-focusable"
            data-x1-focus
            data-x1-initial
            onClick={() => onAnswer(true)}
          >
            {t("localNetworkOffer.allow")}
          </button>
        </>
      }
    >
      <p>{t("localNetworkOffer.detail")}</p>
      <p className="x1-setting-detail-text">{t("localNetworkOffer.later")}</p>
    </X1Dialog>
  );
}
