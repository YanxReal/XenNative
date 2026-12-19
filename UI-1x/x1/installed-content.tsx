import { useMemo, useState } from "react";
import { send, useNative, type InstalledContentItem } from "@bridge/native";
import { formatNumber, t } from "@app/i18n";
import { useX1 } from "./store";
import { IconChevron, IconDisc, IconDownload } from "./icons";
import { X1Confirm } from "./ui";

/* ==========================================================================
   Installed content: DLC packages and title updates found under the content
   folder. Packages are grouped by game, filtered by type, and can be revealed
   in Finder or deleted after confirmation.
   ========================================================================== */

type ContentFilter = "all" | "dlc" | "update";

const FILTERS: {
  id: ContentFilter;
  labelKey: "installedContent.filter.all" | "installedContent.filter.dlc" | "installedContent.filter.update";
}[] = [
  { id: "all", labelKey: "installedContent.filter.all" },
  { id: "dlc", labelKey: "installedContent.filter.dlc" },
  { id: "update", labelKey: "installedContent.filter.update" }
];

function itemKey(item: InstalledContentItem): string {
  return `${item.xuid}/${item.titleId}/${item.contentType}/${item.fileName}`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1_000_000_000) {
    return t("installedContent.size.gb", { size: (bytes / 1_000_000_000).toFixed(1) });
  }
  if (bytes >= 1_000_000) {
    return t("installedContent.size.mb", { size: formatNumber(Math.round(bytes / 1_000_000)) });
  }
  if (bytes >= 1_000) {
    return t("installedContent.size.kb", {
      size: formatNumber(Math.max(1, Math.round(bytes / 1_000)))
    });
  }
  return t("installedContent.size.small");
}

function gameName(item: InstalledContentItem): string {
  return item.titleName || item.titleId;
}

export function InstalledContentScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const showToast = useX1((store) => store.showToast);

  const [filter, setFilter] = useState<ContentFilter>("all");
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  const items = useMemo(() => {
    const filtered =
      filter === "all"
        ? state.installedContent
        : state.installedContent.filter((item) => item.kind === filter);
    return [...filtered].sort(
      (a, b) =>
        gameName(a).localeCompare(gameName(b), undefined, { numeric: true, sensitivity: "base" }) ||
        a.titleId.localeCompare(b.titleId) ||
        (a.kind === b.kind ? 0 : a.kind === "dlc" ? -1 : 1) ||
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    );
  }, [state.installedContent, filter]);

  const groups = useMemo(() => {
    const out: { titleId: string; heading: string; items: InstalledContentItem[] }[] = [];
    for (const item of items) {
      const last = out[out.length - 1];
      if (last && last.titleId === item.titleId) last.items.push(item);
      else out.push({ titleId: item.titleId, heading: gameName(item), items: [item] });
    }
    return out;
  }, [items]);

  const current =
    items.find((item) => itemKey(item) === focusedKey) ?? items[0] ?? null;

  const dlcCount = state.installedContent.filter((item) => item.kind === "dlc").length;
  const updateCount = state.installedContent.filter((item) => item.kind === "update").length;
  const totalBytes = state.installedContent.reduce((sum, item) => sum + item.bytes, 0);
  const hasInstalled = state.installedContent.length > 0;

  const reveal = (item: InstalledContentItem) => {
    send({
      op: "installedContentReveal",
      xuid: item.xuid,
      titleId: item.titleId,
      contentType: item.contentType,
      fileName: item.fileName
    });
  };

  const confirmDelete = (item: InstalledContentItem) => {
    setDialog(
      <X1Confirm
        title={t("installedContent.deleteConfirmTitle")}
        confirmLabel={t("installedContent.delete")}
        destructive
        onCancel={closeDialog}
        onConfirm={() => {
          send({
            op: "installedContentDelete",
            xuid: item.xuid,
            titleId: item.titleId,
            contentType: item.contentType,
            fileName: item.fileName
          });
          closeDialog();
          showToast(t("home.installedContent"), t("installedContent.deleted"));
        }}
      >
        <p>
          {t("installedContent.deleteConfirmBody", {
            name: item.name || item.fileName,
            size: formatSize(item.bytes)
          })}
        </p>
      </X1Confirm>
    );
  };

  return (
    <>
      <button type="button" className="x1-back x1-focusable" data-x1-focus onClick={back}>
        <span className="x1-back-chev">
          <IconChevron size={16} />
        </span>
        {t("legend.back")}
      </button>

      <p className="x1-eyebrow">{t("x1.nav.games")}</p>
      <h1 className="x1-page-title">{t("home.installedContent")}</h1>
      <p className="x1-page-sub">{t("home.installedContentDetail")}</p>

      <div className="x1-toolbar x1-content-toolbar">
        <button
          type="button"
          className="x1-btn x1-btn--primary x1-focusable"
          data-x1-focus
          data-x1-initial={!hasInstalled ? "true" : undefined}
          onClick={() => send({ op: "installContent" })}
        >
          <IconDownload size={17} />
          {t("home.install")}
        </button>
        {hasInstalled ? (
          <div
            className="x1-segmented"
            role="group"
            aria-label={t("installedContent.filter")}
          >
            {FILTERS.map((option) => (
              <button
                key={option.id}
                type="button"
                className="x1-segment-button x1-focusable"
                data-x1-focus
                data-selected={filter === option.id ? "true" : undefined}
                aria-pressed={filter === option.id}
                onClick={() => {
                  setFilter(option.id);
                  setFocusedKey(null);
                }}
              >
                {t(option.labelKey)}
              </button>
            ))}
          </div>
        ) : null}
        {hasInstalled ? (
          <span className="x1-content-summary">
            {t("installedContent.summary", {
              dlc: dlcCount,
              updates: updateCount,
              size: formatSize(totalBytes)
            })}
          </span>
        ) : null}
      </div>

      {!hasInstalled ? (
        <div className="x1-empty" style={{ marginTop: 24 }}>
          <div>
            <strong>{t("home.installedContent")}</strong>
            {t("installedContent.empty")}
          </div>
        </div>
      ) : (
        <div className="x1-content-layout">
          <section className="x1-content-panel" aria-label={t("home.installedContent")}>
            {items.length ? (
              groups.map((group) => (
                <div key={group.titleId} className="x1-content-group">
                  <p className="x1-settings-section">{group.heading}</p>
                  <div className="x1-content-list">
                    {group.items.map((item, index) => {
                      const key = itemKey(item);
                      const active = current ? itemKey(current) === key : false;
                      return (
                        <button
                          key={key}
                          type="button"
                          className="x1-content-row x1-focusable"
                          data-x1-focus
                          data-x1-initial={
                            group === groups[0] && index === 0 ? "true" : undefined
                          }
                          data-active={active ? "true" : undefined}
                          onFocus={() => setFocusedKey(key)}
                          onMouseEnter={() => setFocusedKey(key)}
                          onClick={() => setFocusedKey(key)}
                        >
                          <span className="x1-ach-icon">
                            {item.icon ? (
                              <img src={item.icon} alt="" loading="lazy" />
                            ) : (
                              <IconDisc size={22} />
                            )}
                          </span>
                          <span className="x1-content-row-main">
                            <span className="x1-content-row-name">
                              {item.name || item.fileName}
                            </span>
                            <span className="x1-ach-sub">
                              {t(
                                item.kind === "dlc"
                                  ? "installedContent.kind.dlc"
                                  : "installedContent.kind.update"
                              )}
                              {" · "}
                              {formatSize(item.bytes)}
                            </span>
                          </span>
                          <span className="x1-content-tag" data-kind={item.kind}>
                            {t(
                              item.kind === "dlc"
                                ? "installedContent.kind.dlc"
                                : "installedContent.kind.update"
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="x1-empty" style={{ marginTop: 8 }}>
                <div>{t("installedContent.filterEmpty")}</div>
              </div>
            )}
          </section>

          <aside className="x1-content-detail" aria-live="polite">
            {current ? (
              <>
                <section className="x1-ach-card">
                  <div className="x1-ach-card-head">
                    <span className="x1-ach-icon x1-ach-icon--large">
                      {current.icon ? (
                        <img src={current.icon} alt="" />
                      ) : (
                        <IconDisc size={30} />
                      )}
                    </span>
                    <div className="x1-ach-card-title">
                      <h2>{current.name || current.fileName}</h2>
                      <span className="x1-ach-sub">{gameName(current)}</span>
                    </div>
                  </div>
                  <dl className="x1-content-fields">
                    <dt>{t("installedContent.field.game")}</dt>
                    <dd>{gameName(current)}</dd>
                    <dt>{t("installedContent.field.titleId")}</dt>
                    <dd>{current.titleId}</dd>
                    <dt>{t("installedContent.field.type")}</dt>
                    <dd>
                      {t(
                        current.kind === "dlc"
                          ? "installedContent.kind.dlc"
                          : "installedContent.kind.update"
                      )}
                    </dd>
                    <dt>{t("installedContent.field.size")}</dt>
                    <dd>{formatSize(current.bytes)}</dd>
                    <dt>{t("installedContent.field.path")}</dt>
                    <dd className="x1-content-path">{current.path}</dd>
                  </dl>
                </section>
                <div className="x1-content-actions">
                  <button
                    type="button"
                    className="x1-btn x1-focusable"
                    data-x1-focus
                    onClick={() => reveal(current)}
                  >
                    {t("profiles.picker.manage.reveal")}
                  </button>
                  <button
                    type="button"
                    className="x1-btn x1-btn--danger x1-focusable"
                    data-x1-focus
                    onClick={() => confirmDelete(current)}
                  >
                    {t("installedContent.delete")}
                  </button>
                </div>
              </>
            ) : null}
          </aside>
        </div>
      )}
    </>
  );
}
