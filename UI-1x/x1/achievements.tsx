import { useEffect, useMemo, useState } from "react";
import { useNative, type AchievementItem, type AchievementTitle } from "@bridge/native";
import { formatDate, formatNumber, formatTime, t } from "@app/i18n";
import { useX1 } from "./store";
import { IconAchievement, IconChevron } from "./icons";

/* ==========================================================================
   Achievements: browse each played title's unlocked and locked achievements,
   filter the list, mask or reveal secret entries, and show unlock moments.
   ========================================================================== */

type Filter = "all" | "unlocked" | "locked";

const FILTERS: { id: Filter; labelKey: "achievements.filter.all" | "achievements.filter.unlocked" | "achievements.filter.locked" }[] = [
  { id: "all", labelKey: "achievements.filter.all" },
  { id: "unlocked", labelKey: "achievements.filter.unlocked" },
  { id: "locked", labelKey: "achievements.filter.locked" }
];

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div className="x1-ach-bar" aria-hidden="true">
      <span className="x1-ach-bar-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Score({ value, max }: { value: number; max?: number }) {
  const amount = max !== undefined ? `${formatNumber(value)} / ${formatNumber(max)}` : formatNumber(value);
  return <span className="x1-ach-score">{t("x1.user.gamerscore", { score: amount })}</span>;
}

export function AchievementsScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const focusTitleId = useX1((store) => store.achievementsTitleId);
  const focusProfileXuid = useX1((store) => store.achievementsProfileXuid);
  const clearAchievementsFocus = useX1((store) => store.clearAchievementsFocus);
  const showToast = useX1((store) => store.showToast);

  const [profileFilter, setProfileFilter] = useState<string | null>(focusProfileXuid);
  const [selectedTitleId, setSelectedTitleId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [showSecrets, setShowSecrets] = useState(false);
  const [focusedTitleId, setFocusedTitleId] = useState<string | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<number | null>(null);

  useEffect(() => {
    if (focusProfileXuid !== null) setProfileFilter(focusProfileXuid);
    if (focusTitleId) {
      const wanted = focusTitleId.toUpperCase();
      const match = state.achievementTitles.find((entry) => entry.titleId.toUpperCase() === wanted);
      if (match) {
        setSelectedTitleId(match.titleId);
        setFilter("all");
        setShowSecrets(false);
        setFocusedItemId(null);
      }
    }
    if (focusTitleId !== null || focusProfileXuid !== null) clearAchievementsFocus();
  }, [
    focusTitleId,
    focusProfileXuid,
    state.achievementTitles,
    clearAchievementsFocus
  ]);

  const signedIn = state.profiles.some((profile) => profile.slot >= 0);
  const titles = useMemo<AchievementTitle[]>(
    () =>
      state.achievementTitles.filter(
        (entry) => !profileFilter || entry.xuid.toUpperCase() === profileFilter.toUpperCase()
      ),
    [state.achievementTitles, profileFilter]
  );
  const selectedTitle = selectedTitleId
    ? titles.find((entry) => entry.titleId === selectedTitleId) ?? null
    : null;

  useEffect(() => {
    if (selectedTitleId && !titles.some((entry) => entry.titleId === selectedTitleId)) {
      setSelectedTitleId(null);
      setFilter("all");
      setShowSecrets(false);
    }
  }, [selectedTitleId, titles]);

  const items = useMemo<AchievementItem[]>(() => {
    if (!selectedTitle) return [];
    if (filter === "unlocked") return selectedTitle.items.filter((item) => item.unlocked);
    if (filter === "locked") return selectedTitle.items.filter((item) => !item.unlocked);
    return selectedTitle.items;
  }, [selectedTitle, filter]);

  const hasLockedSecrets = Boolean(
    selectedTitle?.items.some((item) => item.secret && !item.unlocked)
  );
  const totals = useMemo(() => {
    let unlocked = 0;
    let total = 0;
    let score = 0;
    let maxScore = 0;
    for (const entry of titles) {
      unlocked += entry.unlocked;
      total += entry.total;
      score += entry.score;
      maxScore += entry.maxScore;
    }
    return { unlocked, total, score, maxScore };
  }, [titles]);

  const currentTitle = selectedTitle ?? titles.find((entry) => entry.titleId === focusedTitleId) ?? titles[0] ?? null;
  const currentItem = items.find((item) => item.id === focusedItemId) ?? items[0] ?? null;

  const resetDetail = () => {
    setSelectedTitleId(null);
    setFilter("all");
    setShowSecrets(false);
    setFocusedItemId(null);
  };

  const goBack = () => {
    if (selectedTitle) resetDetail();
    else back();
  };

  // B / Escape steps back to the title list before leaving the screen.
  useEffect(() => {
    if (!selectedTitle) return;
    const onKey = (event: KeyboardEvent) => {
      if (useX1.getState().dialog) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" || event.key === "b" || event.key === "B") {
        event.preventDefault();
        event.stopImmediatePropagation();
        resetDetail();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [selectedTitle]);

  const openTitle = (entry: AchievementTitle) => {
    setSelectedTitleId(entry.titleId);
    setFilter("all");
    setShowSecrets(false);
    setFocusedItemId(null);
  };

  const toggleSecrets = () => {
    if (!selectedTitle || !hasLockedSecrets) return;
    const next = !showSecrets;
    setShowSecrets(next);
    showToast(
      selectedTitle.name,
      t(next ? "achievements.hideSecrets" : "achievements.revealSecrets")
    );
  };

  const nameFor = (item: AchievementItem) => {
    if (item.unlocked || showSecrets || !item.secret) {
      return item.name || t("achievements.untitled", { id: item.id });
    }
    return t("achievements.secretTitle");
  };

  const descFor = (item: AchievementItem) => {
    if (item.unlocked || showSecrets) {
      return item.description || item.unachieved || t("achievements.noDescription");
    }
    if (item.secret) return t("achievements.secretDescription");
    return item.unachieved || item.description || t("achievements.noDescription");
  };

  const showIcon = (item: AchievementItem) =>
    Boolean(item.icon) && (item.unlocked || showSecrets || !item.secret);

  const momentFor = (item: AchievementItem) => {
    if (!item.unlockTime) return t("achievements.unlockedOffline");
    const date = new Date(item.unlockTime * 1000);
    return t("achievements.unlockedOn", {
      date: formatDate(date, { month: "short", day: "numeric", year: "numeric" }),
      time: formatTime(date)
    });
  };

  const statusFor = (item: AchievementItem) => {
    if (item.unlocked) return t("achievements.filter.unlocked");
    if (item.secret && !showSecrets) return t("achievements.secretBadge");
    return t("achievements.locked");
  };

  const rowSubFor = (item: AchievementItem) => {
    if (item.unlocked) return momentFor(item);
    if (item.secret && !showSecrets) return t("achievements.secretBadge");
    return t("achievements.locked");
  };

  const emptyMessage =
    titles.length === 0
      ? signedIn
        ? t("achievements.empty")
        : t("achievements.signInRequired")
      : null;

  return (
    <>
      <button
        type="button"
        className="x1-back x1-focusable"
        data-x1-focus
        data-x1-initial={titles.length === 0 ? "true" : undefined}
        onClick={goBack}
      >
        <span className="x1-back-chev">
          <IconChevron size={16} />
        </span>
        {t("legend.back")}
      </button>

      <p className="x1-eyebrow">{t("x1.nav.games")}</p>
      <h1 className="x1-page-title">
        {selectedTitle ? selectedTitle.name || selectedTitle.titleId : t("profiles.card.achievements")}
      </h1>
      <p className="x1-page-sub">
        {selectedTitle
          ? t("x1.meta.achievements", {
              unlocked: selectedTitle.unlocked,
              total: selectedTitle.total
            })
          : titles.length
            ? t("achievements.summary", {
                unlocked: totals.unlocked,
                total: totals.total,
                games: titles.length
              })
            : t("home.achievementsDetail")}
      </p>

      {emptyMessage ? (
        <div className="x1-empty" style={{ marginTop: 24 }}>
          <div>
            <strong>{t("profiles.card.achievements")}</strong>
            {emptyMessage}
            {!signedIn && titles.length === 0 ? (
              <p className="x1-setting-detail-text" style={{ marginTop: 12 }}>
                {t("home.achievementsDetail")}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="x1-ach-layout">
          <section className="x1-ach-panel" aria-label={t("profiles.card.achievements")}>
            {selectedTitle ? (
              <>
                <div className="x1-ach-toolbar">
                  <div
                    className="x1-segmented"
                    role="group"
                    aria-label={t("achievements.filter")}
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
                          setFocusedItemId(null);
                        }}
                      >
                        {t(option.labelKey)}
                      </button>
                    ))}
                  </div>
                  {hasLockedSecrets ? (
                    <button
                      type="button"
                      className="x1-btn x1-focusable"
                      data-x1-focus
                      aria-pressed={showSecrets}
                      onClick={toggleSecrets}
                    >
                      {t(showSecrets ? "achievements.hideSecrets" : "achievements.revealSecrets")}
                    </button>
                  ) : null}
                </div>
                {items.length ? (
                  <div className="x1-ach-list">
                    {items.map((item, index) => {
                      const active = currentItem?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="x1-ach-row x1-focusable"
                          data-x1-focus
                          data-x1-initial={index === 0 ? "true" : undefined}
                          data-active={active ? "true" : undefined}
                          onFocus={() => setFocusedItemId(item.id)}
                          onMouseEnter={() => setFocusedItemId(item.id)}
                          onClick={() => setFocusedItemId(item.id)}
                        >
                          <span className="x1-ach-icon" data-locked={!item.unlocked || undefined}>
                            {showIcon(item) ? (
                              <img src={item.icon} alt="" loading="lazy" />
                            ) : (
                              <IconAchievement size={22} />
                            )}
                          </span>
                          <span className="x1-ach-main">
                            <span className="x1-ach-name">{nameFor(item)}</span>
                            <span className="x1-ach-sub">{rowSubFor(item)}</span>
                          </span>
                          <Score value={item.gamerscore} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="x1-setting-detail-text">{t("achievements.empty")}</p>
                )}
              </>
            ) : (
              <div className="x1-ach-list">
                {titles.map((entry, index) => {
                  const active = currentTitle?.titleId === entry.titleId;
                  return (
                    <button
                      key={entry.titleId}
                      type="button"
                      className="x1-ach-row x1-focusable"
                      data-x1-focus
                      data-x1-initial={index === 0 ? "true" : undefined}
                      data-active={active ? "true" : undefined}
                      onFocus={() => setFocusedTitleId(entry.titleId)}
                      onMouseEnter={() => setFocusedTitleId(entry.titleId)}
                      onClick={() => openTitle(entry)}
                    >
                      <span className="x1-ach-icon">
                        {entry.icon ? (
                          <img src={entry.icon} alt="" loading="lazy" />
                        ) : (
                          <IconAchievement size={22} />
                        )}
                      </span>
                      <span className="x1-ach-main">
                        <span className="x1-ach-name">{entry.name || entry.titleId}</span>
                        <span className="x1-ach-sub">
                          {t("x1.meta.achievements", {
                            unlocked: entry.unlocked,
                            total: entry.total
                          })}
                        </span>
                      </span>
                      <Score value={entry.score} max={entry.maxScore} />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="x1-ach-detail" aria-live="polite">
            {selectedTitle && currentItem ? (
              <>
                <section className="x1-ach-card">
                  <div className="x1-ach-card-head">
                    <span
                      className="x1-ach-icon x1-ach-icon--large"
                      data-locked={!currentItem.unlocked || undefined}
                    >
                      {showIcon(currentItem) ? (
                        <img src={currentItem.icon} alt="" />
                      ) : (
                        <IconAchievement size={30} />
                      )}
                    </span>
                    <div className="x1-ach-card-title">
                      <h2>{nameFor(currentItem)}</h2>
                      <div className="x1-ach-badges">
                        <Score value={currentItem.gamerscore} />
                        <span className="x1-ach-badge">{statusFor(currentItem)}</span>
                      </div>
                    </div>
                  </div>
                  <p className="x1-ach-desc">{descFor(currentItem)}</p>
                  {currentItem.unlocked ? (
                    <p className="x1-ach-sub">{momentFor(currentItem)}</p>
                  ) : null}
                </section>
                <section className="x1-ach-card">
                  <div className="x1-ach-card-head">
                    <h2>{selectedTitle.name || selectedTitle.titleId}</h2>
                    <span className="x1-ach-sub">{selectedTitle.titleId}</span>
                  </div>
                  <ProgressBar value={selectedTitle.unlocked} max={selectedTitle.total} />
                  <div className="x1-ach-card-foot">
                    <span>
                      {t("x1.meta.achievements", {
                        unlocked: selectedTitle.unlocked,
                        total: selectedTitle.total
                      })}
                    </span>
                    <Score value={selectedTitle.score} max={selectedTitle.maxScore} />
                  </div>
                </section>
              </>
            ) : currentTitle ? (
              <>
                <section className="x1-ach-card">
                  <div className="x1-ach-card-head">
                    <span className="x1-ach-icon x1-ach-icon--large">
                      {currentTitle.icon ? (
                        <img src={currentTitle.icon} alt="" />
                      ) : (
                        <IconAchievement size={30} />
                      )}
                    </span>
                    <div className="x1-ach-card-title">
                      <h2>{currentTitle.name || currentTitle.titleId}</h2>
                      <span className="x1-ach-sub">{currentTitle.titleId}</span>
                    </div>
                  </div>
                  <ProgressBar value={currentTitle.unlocked} max={currentTitle.total} />
                  <div className="x1-ach-card-foot">
                    <span>
                      {t("x1.meta.achievements", {
                        unlocked: currentTitle.unlocked,
                        total: currentTitle.total
                      })}
                    </span>
                    <Score value={currentTitle.score} max={currentTitle.maxScore} />
                  </div>
                  {currentTitle.gamertag ? (
                    <p className="x1-ach-sub">{currentTitle.gamertag}</p>
                  ) : null}
                </section>
                <section className="x1-ach-card">
                  <h2>{t("profiles.card.achievements")}</h2>
                  <p className="x1-ach-desc">{t("home.achievementsDetail")}</p>
                  <ProgressBar value={totals.unlocked} max={totals.total} />
                  <div className="x1-ach-card-foot">
                    <span>
                      {t("achievements.summary", {
                        unlocked: totals.unlocked,
                        total: totals.total,
                        games: titles.length
                      })}
                    </span>
                    <span className="x1-ach-total">
                      <span className="x1-ach-sub">{t("profiles.card.gamerscore")}</span>
                      <Score value={totals.score} max={totals.maxScore} />
                    </span>
                  </div>
                </section>
              </>
            ) : null}
          </aside>
        </div>
      )}
    </>
  );
}
