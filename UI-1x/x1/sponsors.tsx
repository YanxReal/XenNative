import { send, useNative } from "@bridge/native";
import { t, type MessageKey } from "@app/i18n";
import { SettingsPage, actionSetting, type SettingRow } from "./ui";
import { useX1 } from "./store";
import { SupportCard } from "./support-card";

/* ==========================================================================
   Sponsor accounts and sponsor-only options. GitHub Sponsors and Patreon
   sign-in live here, above About XenNative in Settings; verifying an active
   membership unlocks the sponsor icon and thank-you card in the release build.
   ========================================================================== */

export function SponsorsScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);

  const sponsorRow = (
    provider: "github" | "patreon",
    account: typeof state.sponsor.github,
    keys: {
      label: MessageKey;
      waiting: MessageKey;
      signIn: MessageKey;
      signOut: MessageKey;
      notSignedIn: MessageKey;
      detail: MessageKey;
      ready: MessageKey;
      noAccess: MessageKey;
      error: MessageKey;
    }
  ): SettingRow =>
    actionSetting({
      id: `sponsor-${provider}`,
      section: t("sponsor.accounts"),
      label: t(keys.label),
      value:
        account.pending || account.validating
          ? t(keys.waiting)
          : account.signedIn
            ? account.login || t(provider === "github" ? "sponsor.github" : "sponsor.patreon")
            : t(keys.notSignedIn),
      actionLabel: account.pending
        ? t("x1.launch.cancel")
        : account.signedIn || account.validating
          ? t(keys.signOut)
          : t(keys.signIn),
      detail: (
        <>
          {account.pending && account.userCode ? (
            <p>{t("sponsor.github.code", { code: account.userCode })}</p>
          ) : null}
          {!account.pending && !account.validating && account.signedIn && account.active ? (
            <p>{t(keys.ready, { login: account.login })}</p>
          ) : null}
          {!account.pending && !account.validating && account.signedIn && !account.active ? (
            <p>{t(keys.noAccess)}</p>
          ) : null}
          {!account.pending && !account.validating && !account.signedIn ? (
            <p>{t(keys.detail)}</p>
          ) : null}
          {account.error ? <p className="x1-setting-detail-text">{t(keys.error)}</p> : null}
        </>
      ),
      onSelect: () =>
        send({
          op: account.pending || account.signedIn || account.validating ? "sponsorSignOut" : "sponsorSignIn",
          provider
        })
    });

  const rows: SettingRow[] = [
    sponsorRow("github", state.sponsor.github, {
      label: "sponsor.github",
      waiting: "sponsor.github.waiting",
      signIn: "sponsor.github.signIn",
      signOut: "sponsor.github.signOut",
      notSignedIn: "sponsor.github.notSignedIn",
      detail: "sponsor.github.detail",
      ready: "sponsor.github.ready",
      noAccess: "sponsor.github.noAccess",
      error: "sponsor.github.error"
    }),
    sponsorRow("patreon", state.sponsor.patreon, {
      label: "sponsor.patreon",
      waiting: "sponsor.patreon.waiting",
      signIn: "sponsor.patreon.signIn",
      signOut: "sponsor.github.signOut",
      notSignedIn: "sponsor.github.notSignedIn",
      detail: "sponsor.patreon.detail",
      ready: "sponsor.patreon.ready",
      noAccess: "sponsor.patreon.noAccess",
      error: "sponsor.patreon.error"
    })
  ];

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("sponsor.title")}
      subtitle={t("sponsor.detail")}
      rows={rows}
      onBack={back}
      top={state.sponsor.active ? <SupportCard /> : undefined}
      foot={<p className="x1-setting-detail-text">{t("sponsor.benefitsNote")}</p>}
    />
  );
}
