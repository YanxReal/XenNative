import { useMemo } from "react";
import { send, useNative, type RecentTitle } from "@bridge/native";
import { formatNumber, t } from "@app/i18n";
import { whenPlayed } from "./format";
import { useX1, type X1Sort, type X1View } from "./store";
import { IconChevron, IconDisc, IconDownload, IconFolder, IconSearch, IconSettings } from "./icons";

/* ==========================================================================
   My games & apps, in the new shell. The old All Games sub-blade is not
   used: the grid, list, search, four sort orders and view switch are new.
   ========================================================================== */

const titleOf = (game: RecentTitle) =>
  game.name || game.path.split("/").pop() || game.path;

const byName = (a: RecentTitle, b: RecentTitle) =>
  titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true, sensitivity: "base" });

function contentBadgeParts(game: RecentTitle): string[] {
  const parts: string[] = [];
  if (game.dlcCount) parts.push(t("allGames.badge.dlc", { count: game.dlcCount }));
  if (game.updateCount) parts.push(t("allGames.badge.update", { count: game.updateCount }));
  return parts;
}

function ContentBadges({ game }: { game: RecentTitle }) {
  const parts = contentBadgeParts(game);
  if (!parts.length) return null;
  return (
    <span className="x1-content-badges">
      {parts.map((part) => (
        <span key={part} className="x1-content-badge">
          {part}
        </span>
      ))}
    </span>
  );
}

function sorted(games: RecentTitle[], sort: X1Sort): RecentTitle[] {
  const alpha = sort === "alpha" || sort === "alphaReverse";
  const list = [...games].sort(
    alpha ? byName : (a, b) => b.lastPlayed - a.lastPlayed || byName(a, b)
  );
  return sort === "alphaReverse" || sort === "leastRecent" ? list.reverse() : list;
}

function GameArt({ game, size = "large" }: { game: RecentTitle; size?: "large" | "small" }) {
  return (
    <span className={`x1-library-art x1-library-art--${size}`}>
      {game.icon ? <img src={game.icon} alt="" loading="lazy" /> : <IconDisc size={size === "large" ? 42 : 24} />}
      {game.disc ? <span className="x1-flag">{game.disc}</span> : null}
    </span>
  );
}

function GameTile({ game, running, onPlay, onSettings, initial = false }: { game: RecentTitle; running: boolean; onPlay: () => void; onSettings?: () => void; initial?: boolean }) {
  const badgeText = contentBadgeParts(game).join(" · ");
  return (
    <div className="x1-game-cell">
      <button
        type="button"
        className="x1-tile x1-focusable"
        data-x1-focus
        data-x1-initial={initial ? "true" : undefined}
        onClick={onPlay}
        aria-label={badgeText ? `${titleOf(game)} · ${badgeText}` : titleOf(game)}
      >
        <span className="x1-tile-art">
          {game.icon ? <img src={game.icon} alt="" loading="lazy" /> : <IconDisc />}
          <span className="x1-tile-flags">
            {running ? <span className="x1-flag x1-flag--live">{t("x1.badge.playing")}</span> : null}
            {game.disc ? <span className="x1-flag">{game.disc}</span> : null}
          </span>
        </span>
        <span className="x1-tile-name">{titleOf(game)}</span>
        <span className="x1-tile-meta">
          {game.achievements
            ? t("x1.meta.achievements", {
                unlocked: game.achievements.unlocked,
                total: game.achievements.total
              })
            : whenPlayed(game.lastPlayed) || t("played.never")}
        </span>
        <ContentBadges game={game} />
      </button>
      {onSettings ? (
        <button
          type="button"
          className="x1-game-settings x1-focusable"
          data-x1-focus
          aria-label={t("gameConfig.open", { game: titleOf(game) })}
          onClick={onSettings}
        >
          <IconSettings size={15} />
        </button>
      ) : null}
    </div>
  );
}

function GameRow({ game, running, onPlay, onSettings, initial = false }: { game: RecentTitle; running: boolean; onPlay: () => void; onSettings?: () => void; initial?: boolean }) {
  const badgeText = contentBadgeParts(game).join(" · ");
  return (
    <div className="x1-game-row-cell">
      <button
        type="button"
        className="x1-library-row x1-focusable"
        data-x1-focus
        data-x1-initial={initial ? "true" : undefined}
        onClick={onPlay}
        aria-label={badgeText ? `${titleOf(game)} · ${badgeText}` : titleOf(game)}
      >
        <GameArt game={game} size="small" />
        <span className="x1-library-row-main">
          <b>{titleOf(game)}</b>
          <small>
            {whenPlayed(game.lastPlayed) || t("played.never")}
            {game.achievements
              ? ` · ${t("x1.meta.achievements", {
                  unlocked: game.achievements.unlocked,
                  total: game.achievements.total
                })} · ${formatNumber(game.achievements.score)} G`
              : ""}
          </small>
        </span>
        <ContentBadges game={game} />
        {running ? <span className="x1-badge x1-badge--live">{t("x1.badge.playing")}</span> : null}
        <span className="x1-chev">
          <IconChevron size={16} />
        </span>
      </button>
      {onSettings ? (
        <button
          type="button"
          className="x1-game-settings x1-game-settings--row x1-focusable"
          data-x1-focus
          aria-label={t("gameConfig.open", { game: titleOf(game) })}
          onClick={onSettings}
        >
          <IconSettings size={15} />
        </button>
      ) : null}
    </div>
  );
}

export function LibraryScreen({ onPlay }: { onPlay: (game: RecentTitle) => void }) {
  const state = useNative();
  const query = useX1((store) => store.query);
  const sort = useX1((store) => store.sort);
  const view = useX1((store) => store.view);
  const setQuery = useX1((store) => store.setQuery);
  const setSort = useX1((store) => store.setSort);
  const setView = useX1((store) => store.setView);
  const navigate = useX1((store) => store.navigate);
  const openGameSettings = useX1((store) => store.openGameSettings);

  const games = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return sorted(
      state.allGames.filter((game) =>
        needle ? titleOf(game).toLocaleLowerCase().includes(needle) : true
      ),
      sort
    );
  }, [state.allGames, query, sort]);

  return (
    <>
      <p className="x1-eyebrow">{t("x1.nav.games")}</p>
      <h1 className="x1-page-title">{t("x1.library.title")}</h1>
      <p className="x1-page-sub">{t("x1.library.sub", { count: state.allGames.length })}</p>

      <div className="x1-toolbar">
        <label className="x1-search">
          <IconSearch size={17} />
          <input
            type="text"
            role="searchbox"
            autoComplete="off"
            spellCheck={false}
            data-x1-focus
            value={query}
            placeholder={t("x1.library.search")}
            aria-label={t("x1.library.search")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        <label className="x1-select x1-sort-select">
          <select
            className="x1-focusable"
            data-x1-focus
            value={sort}
            aria-label={t("allGames.title")}
            onChange={(event) => setSort(event.target.value as X1Sort)}
          >
            {(
              [
                ["recent", t("allGames.sort.recent")],
                ["leastRecent", t("allGames.sort.leastRecent")],
                ["alpha", t("allGames.sort.alpha")],
                ["alphaReverse", t("allGames.sort.alphaReverse")]
              ] as [X1Sort, string][]
            ).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <span className="x1-select-chev">
            <IconChevron size={15} />
          </span>
        </label>

        <div className="x1-segment" role="group" aria-label={t("allGames.view.list")}>
          {(
            [
              ["grid", t("allGames.view.cards")],
              ["list", t("allGames.view.list")]
            ] as [X1View, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="x1-focusable"
              data-x1-focus
              data-active={view === value ? "true" : undefined}
              onClick={() => setView(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={() => navigate("folders")}>
          <IconFolder size={17} />
          {t("home.gameFolders")}
        </button>
        <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={() => send({ op: "installContent" })}>
          {t("home.install")}
        </button>
        <button
          type="button"
          className="x1-btn x1-focusable"
          data-x1-focus
          onClick={() => navigate("installed-content")}
        >
          <IconDownload size={17} />
          {t("home.installedContent")}
        </button>
        <button
          type="button"
          className="x1-btn x1-btn--primary x1-focusable"
          data-x1-focus
          onClick={() => send({ op: "openGame" })}
        >
          {t("home.open")}
        </button>
      </div>

      <p className="x1-count" style={{ marginTop: 18 }}>
        {t("x1.library.count", { count: games.length })}
      </p>

      {games.length ? (
        view === "grid" ? (
          <div className="x1-library-grid">
            {games.map((game, index) => (
              <GameTile
                key={`${game.path}-${index}`}
                game={game}
                running={state.titleOpen && game.name === state.titleName}
                onPlay={() => onPlay(game)}
                onSettings={game.titleId ? () => openGameSettings(game) : undefined}
                initial={index === 0}
              />
            ))}
          </div>
        ) : (
          <div className="x1-library-list">
            {games.map((game, index) => (
              <GameRow
                key={`${game.path}-${index}`}
                game={game}
                running={state.titleOpen && game.name === state.titleName}
                onPlay={() => onPlay(game)}
                onSettings={game.titleId ? () => openGameSettings(game) : undefined}
                initial={index === 0}
              />
            ))}
          </div>
        )
      ) : (
        <div className="x1-empty" style={{ marginTop: 22 }}>
          <div>
            <strong>{query ? t("x1.library.noMatch") : t("x1.home.noGames")}</strong>
            {query ? t("x1.library.noMatchDetail") : t("x1.home.noGamesDetail")}
            <div style={{ marginTop: 16 }}>
              <button
                type="button"
                className="x1-btn x1-btn--primary x1-focusable"
                data-x1-focus
                data-x1-initial
                onClick={() => send({ op: "openGame" })}
              >
                {t("home.open")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
