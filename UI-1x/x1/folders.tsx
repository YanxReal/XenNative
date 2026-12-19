import { send, useNative } from "@bridge/native";
import { t } from "@app/i18n";
import { SettingsPage, X1Confirm, actionSetting, type SettingRow } from "./ui";
import { useX1 } from "./store";

/* ==========================================================================
   Game folders, with the same add / remove / rescan messages as before but
   the new shell's own list, progress and confirmations.
   ========================================================================== */

export function FoldersScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const navigate = useX1((store) => store.navigate);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const folders = state.gameFolders.folders;

  const rows: SettingRow[] = [
    ...folders.map((folder) => {
      const isDefault = folder === state.gameFolders.defaultFolder;
      return {
        id: `folder-${folder}`,
        section: t("home.gameFolders"),
        label: folder,
        detail: (
          <p>{isDefault ? t("home.gameFolders.defaultDetail") : t("home.gameFolders.detail")}</p>
        ),
        ...(isDefault
          ? { value: t("home.gameFolders.default") }
          : {
              actionLabel: t("legend.remove"),
              onSelect: () =>
                setDialog(
                  <X1Confirm
                    title={t("home.gameFolders")}
                    confirmLabel={t("legend.remove")}
                    destructive
                    onCancel={closeDialog}
                    onConfirm={() => {
                      send({ op: "gameFolderRemove", path: folder });
                      closeDialog();
                    }}
                  >
                    <p>{folder}</p>
                  </X1Confirm>
                )
            })
      };
    }),
    actionSetting({
      id: "add",
      section: t("home.gameFolders"),
      label: t("legend.add"),
      detail: <p>{t("home.gameFolders.detail")}</p>,
      actionLabel: t("legend.add"),
      onSelect: () => send({ op: "gameFolderAdd" })
    }),
    actionSetting({
      id: "rescan",
      section: t("home.gameFolders"),
      label: t("home.gameFolders.refresh"),
      value: state.gameFolders.scanning
        ? t("home.gameFolders.scanning")
        : t("home.gameFolders.games", { count: state.gameFolders.found }),
      onSelect: () => send({ op: "gameFoldersRescan" })
    }),
    actionSetting({
      id: "open",
      section: t("home.more"),
      label: t("home.open"),
      actionLabel: t("home.open"),
      detail: <p>{t("home.open.detail")}</p>,
      onSelect: () => send({ op: "openGame" })
    }),
    actionSetting({
      id: "install",
      section: t("home.more"),
      label: t("home.install"),
      actionLabel: t("home.install"),
      detail: <p>{t("home.install.detail")}</p>,
      onSelect: () => send({ op: "installContent" })
    }),
    actionSetting({
      id: "installed-content",
      section: t("home.more"),
      label: t("home.installedContent"),
      actionLabel: t("home.installedContent"),
      detail: <p>{t("home.installedContentDetail")}</p>,
      onSelect: () => navigate("installed-content")
    })
  ];

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("home.gameFolders")}
      subtitle={t("home.gameFolders.detail")}
      rows={rows}
      onBack={back}
      top={
        <div className="x1-folder-summary">
          <div>
            <b>{t("home.gameFolders.count", { count: folders.length })}</b>
            <span>{t("home.gameFolders.games", { count: state.gameFolders.found })}</span>
          </div>
          {state.gameFolders.scanning ? (
            <div className="x1-folder-progress">
              <span>{t("home.gameFolders.scanning")}</span>
              <span>
                {state.gameFolders.checked} / {state.gameFolders.total || "—"}
              </span>
            </div>
          ) : null}
        </div>
      }
    />
  );
}
