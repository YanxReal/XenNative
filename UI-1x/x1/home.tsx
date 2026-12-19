import { useNative, send, type RecentTitle } from "@bridge/native";
import { formatNumber, t } from "@app/i18n";
import { whenPlayed } from "./format";
import { useX1 } from "./store";
import { PadGlyph } from "./ui";
import { IconAchievement, IconDisc, IconDownload, IconGrid, IconLibrary, IconPlay } from "./icons";

/* ==========================================================================
   Home, in the new shell: a full-bleed game and the recent shelf. It uses its
   own components.
   ========================================================================== */

const titleOf = (game: RecentTitle) =>
  game.name || game.path.split("/").pop() || game.path;

function GameTile({ game }: { game: RecentTitle }) {
  const state = useNative();
  const setSpotlight = useX1((store) => store.setSpotlight);
  const setPending = useX1((store) => store.setPending);
  const name = titleOf(game);
  const running = state.titleOpen && game.name === state.titleName;

  const play = () => {
    if (state.titleOpen && game.name === state.titleName) {
      send({ op: "close" });
      return;
    }
    if (state.titleOpen) {
      setPending(game);
      return;
    }
    send({ op: "launch", path: game.path });
  };

  return (
    <button
      type="button"
      className="x1-tile x1-focusable"
      data-x1-focus
      onFocus={() => setSpotlight(game)}
      onMouseEnter={() => setSpotlight(game)}
      onClick={play}
      aria-label={name}
    >
      <span className="x1-tile-art">
        {game.icon ? <img src={game.icon} alt="" loading="lazy" /> : <IconDisc />}
        <span className="x1-tile-flags">
          {running ? <span className="x1-flag x1-flag--live">{t("x1.badge.playing")}</span> : null}
          {game.disc ? <span className="x1-flag">{game.disc}</span> : null}
        </span>
      </span>
      <span className="x1-tile-name">{name}</span>
      <span className="x1-tile-meta">
        {game.achievements
          ? t("x1.meta.achievements", {
              unlocked: game.achievements.unlocked,
              total: game.achievements.total
            })
          : whenPlayed(game.lastPlayed) || t("played.never")}
      </span>
    </button>
  );
}

export function HomeScreen() {
  const state = useNative();
  const navigate = useX1((store) => store.navigate);
  const spotlight = useX1((store) => store.spotlight);
  const setSpotlight = useX1((store) => store.setSpotlight);
  const recent = state.recentTitles.slice(0, 12);
  const running =
    state.titleOpen && state.titleName
      ? (state.recentTitles.find((game) => game.name === state.titleName) ?? {
          name: state.titleName,
          path: "",
          lastPlayed: 0,
          icon: ""
        })
      : null;
  const hero = spotlight ?? running ?? state.recentTitles[0] ?? null;
  const heroRunning = !!hero && state.titleOpen && hero.name === state.titleName;
  const controller = state.controllers.some((candidate) => candidate.present);

  return (
    <>
      <div className="x1-hero-row">
        <section className="x1-hero" aria-label={t("x1.home.hero")}>
          {hero?.icon ? (
            <div className="x1-hero-art" style={{ backgroundImage: `url("${hero.icon}")` }} aria-hidden="true" />
          ) : null}
          <div className="x1-hero-shade" aria-hidden="true" />
          <div className="x1-hero-content">
            <span className="x1-hero-icon">
              {hero?.icon ? <img src={hero.icon} alt="" /> : <IconDisc />}
            </span>
            <div className="x1-hero-text">
              <div className="x1-badge-row">
                {heroRunning ? (
                  <span className="x1-badge x1-badge--live">
                    <IconPlay size={11} />
                    {t("x1.badge.playing")}
                  </span>
                ) : hero ? (
                  <span className="x1-badge">{t("x1.badge.recent")}</span>
                ) : null}
                {hero?.disc ? <span className="x1-badge">{t("x1.badge.disc", { disc: hero.disc })}</span> : null}
              </div>
              <h1 className="x1-hero-title">{hero ? titleOf(hero) : t("x1.home.noGames")}</h1>
              <p className="x1-hero-meta">
                {hero?.achievements ? (
                  <span>
                    {t("x1.meta.achievements", {
                      unlocked: hero.achievements.unlocked,
                      total: hero.achievements.total
                    })}
                  </span>
                ) : null}
                {hero?.achievements ? (
                  <span>{t("x1.meta.gamerscore", { score: formatNumber(hero.achievements.score) })}</span>
                ) : null}
                {hero ? <span>{whenPlayed(hero.lastPlayed) || t("played.never")}</span> : null}
              </p>
              <div className="x1-hero-actions">
                {hero ? (
                  <button
                    type="button"
                    className="x1-btn x1-btn--primary x1-focusable"
                    data-x1-focus
                    data-x1-initial
                    onClick={() => {
                      if (state.titleOpen) send({ op: "close" });
                      else send({ op: "launch", path: hero.path });
                    }}
                  >
                    {controller ? <PadGlyph button="a" /> : <IconPlay size={17} />}
                    {heroRunning ? t("x1.action.resume") : t("x1.action.play")}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="x1-btn x1-btn--primary x1-focusable"
                    data-x1-focus
                    data-x1-initial
                    onClick={() => send({ op: "openGame" })}
                  >
                    {t("home.open")}
                  </button>
                )}
                <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={() => navigate("library")}>
                  <IconLibrary size={17} />
                  {t("x1.home.browse")}
                </button>
                {heroRunning ? (
                  <button
                    type="button"
                    className="x1-btn x1-btn--ghost x1-focusable"
                    data-x1-focus
                    onClick={() => useX1.getState().openGuide("home")}
                  >
                    {t("legend.guide")}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </section>

      </div>

      {state.gameFolders.folders.length === 0 && state.allGames.length === 0 ? (
        <div className="x1-empty" style={{ marginTop: 24 }}>
          <div>
            <strong>{t("x1.home.noGames")}</strong>
            {t("x1.home.noGamesDetail")}
          </div>
        </div>
      ) : null}

      <section className="x1-section" aria-labelledby="x1-jump">
        <div className="x1-section-head">
          <h2 className="x1-section-title x1-home-section-title" id="x1-jump">
            {t("x1.home.jump")}
          </h2>
          <button type="button" className="x1-section-link x1-focusable" data-x1-focus onClick={() => navigate("library")}>
            {t("x1.action.seeAll")}
          </button>
        </div>
        {recent.length ? (
          <div className="x1-row">
            {recent.map((game, index) => (
              <GameTile key={`${game.path}-${index}`} game={game} />
            ))}
            <button type="button" className="x1-tile x1-focusable" data-x1-focus onClick={() => navigate("library")}>
              <span className="x1-tile-art">
                <IconGrid />
              </span>
              <span className="x1-tile-name">{t("home.allGames")}</span>
              <span className="x1-tile-meta">{t("x1.home.allGamesDetail")}</span>
            </button>
          </div>
        ) : (
          <div className="x1-empty">
            <div>
              <strong>{t("x1.home.firstGame")}</strong>
              {t("home.open.detail")}
            </div>
          </div>
        )}
      </section>

      <section className="x1-section">
        <div className="x1-section-head">
          <h2 className="x1-section-title x1-home-section-title">{t("home.more")}</h2>
        </div>
        <div className="x1-row">
          <button
            type="button"
            className="x1-tile x1-focusable"
            data-x1-focus
            onClick={() => {
              if (state.titleOpen && state.titleId) {
                useX1.getState().setAchievementsFocus(state.titleId, null);
              }
              navigate("achievements");
            }}
          >
            <span className="x1-tile-art">
              <IconAchievement />
            </span>
            <span className="x1-tile-name">{t("profiles.card.achievements")}</span>
            <span className="x1-tile-meta">{t("home.achievementsDetail")}</span>
          </button>
          <button
            type="button"
            className="x1-tile x1-focusable"
            data-x1-focus
            onClick={() => navigate("installed-content")}
          >
            <span className="x1-tile-art">
              <IconDownload />
            </span>
            <span className="x1-tile-name">{t("home.installedContent")}</span>
            <span className="x1-tile-meta">{t("home.installedContentDetail")}</span>
          </button>
        </div>
      </section>

    </>
  );
}
