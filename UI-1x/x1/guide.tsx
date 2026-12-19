import { send, useNative, type RecentTitle } from "@bridge/native";
import { t } from "@app/i18n";
import { whenPlayed } from "./format";
import { useX1, type X1GuideTab } from "./store";
import {
  IconAchievement,
  IconChevron,
  IconClose,
  IconController,
  IconCpu,
  IconDisc,
  IconDownload,
  IconFolder,
  IconGrid,
  IconHome,
  IconLibrary,
  IconPeople,
  IconPlay,
  IconPower,
  IconRefresh,
  IconSettings,
  IconVolume
} from "./icons";

/* ==========================================================================
   The Guide overlay: a new rail, new action rows and new routes. Every
   action stays in the Xbox One-style shell.
   ========================================================================== */

function GuideAction({
  icon,
  title,
  detail,
  onClick,
  destructive = false,
  chevron = true
}: {
  icon: React.ReactNode;
  title: string;
  detail?: string;
  onClick: () => void;
  destructive?: boolean;
  chevron?: boolean;
}) {
  return (
    <button
      type="button"
      className="x1-action x1-focusable"
      data-x1-focus
      data-destructive={destructive || undefined}
      onClick={onClick}
    >
      <span className="x1-action-icon">{icon}</span>
      <span className="x1-action-text">
        <b>{title}</b>
        {detail ? <small>{detail}</small> : null}
      </span>
      {chevron ? (
        <span className="x1-chev">
          <IconChevron size={17} />
        </span>
      ) : null}
    </button>
  );
}

export function GuideOverlay({ bodyRef }: { bodyRef: React.RefObject<HTMLDivElement | null> }) {
  const state = useNative();
  const tab = useX1((store) => store.guideTab);
  const setTab = useX1((store) => store.setGuideTab);
  const close = useX1((store) => store.closeGuide);
  const navigate = useX1((store) => store.navigate);
  const openGameSettings = useX1((store) => store.openGameSettings);
  const focusSetting = useX1((store) => store.focusSetting);
  const setPending = useX1((store) => store.setPending);
  const present = state.controllers.filter((controller) => controller.present);
  const player = state.profiles.find((profile) => profile.slot === 0) ?? state.profiles[0];
  const runningGame = state.titleOpen
    ? state.recentTitles.find((game) => game.name === state.titleName) ??
      state.allGames.find((game) => game.name === state.titleName)
    : null;
  // Over a running game the Guide is the only visible layer; closing it
  // returns to the game, not to the dashboard behind it.
  const dismiss = () => {
    if (state.titleOpen) send({ op: "close" });
    else close();
  };

  const play = (game: RecentTitle) => {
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

  const tabs: { id: X1GuideTab; label: string; icon: React.ReactNode }[] = [
    { id: "home", label: t("x1.guide.home"), icon: <IconHome size={21} /> },
    { id: "library", label: t("x1.guide.library"), icon: <IconLibrary size={21} /> },
    { id: "people", label: t("x1.guide.people"), icon: <IconPeople size={21} /> },
    { id: "controllers", label: t("x1.guide.controllers"), icon: <IconController size={21} /> },
    { id: "audio", label: t("x1.guide.audio"), icon: <IconVolume size={21} /> },
    { id: "settings", label: t("x1.guide.settings"), icon: <IconSettings size={21} /> },
    { id: "power", label: t("x1.guide.power"), icon: <IconPower size={21} /> }
  ];

  const head: Record<X1GuideTab, { title: string; detail: string }> = {
    home: { title: t("x1.guide.home"), detail: t("x1.guide.homeDetail") },
    library: { title: t("x1.guide.library"), detail: t("x1.guide.libraryDetail") },
    people: { title: t("x1.guide.people"), detail: t("x1.guide.peopleDetail") },
    controllers: { title: t("x1.guide.controllers"), detail: t("x1.guide.controllersDetail") },
    audio: { title: t("x1.guide.audio"), detail: t("x1.guide.audioDetail") },
    settings: { title: t("x1.guide.settings"), detail: t("x1.guide.settingsDetail") },
    power: { title: t("x1.guide.power"), detail: t("x1.guide.powerDetail") }
  };

  return (
    <div className="x1-guide" onClick={dismiss}>
      <section
        className="x1-guide-panel"
        role="dialog"
        aria-modal="true"
        aria-label={t("legend.guide")}
        data-x1-guide-panel
        onClick={(event) => event.stopPropagation()}
      >
        <nav className="x1-guide-rail" aria-label={t("legend.guide")}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className="x1-guide-tab x1-focusable"
              data-x1-focus
              data-x1-guide-tab={item.id}
              data-active={tab === item.id ? "true" : undefined}
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="x1-guide-main" data-x1-guide-main>
          <header className="x1-guide-head">
            <div>
              <h2>{head[tab].title}</h2>
              <p>{head[tab].detail}</p>
            </div>
            <button
              type="button"
              className="x1-guide-close x1-focusable"
              data-x1-focus
              onClick={dismiss}
              aria-label={t("x1.guide.close")}
            >
              <IconClose size={18} />
            </button>
          </header>

          <div className="x1-guide-body" ref={bodyRef}>
            {tab === "home" ? (
              <>
                {state.titleOpen ? (
                  <div className="x1-guide-section">
                    <h3>{t("home.nowPlaying")}</h3>
                    <GuideAction
                      icon={<IconPlay size={18} />}
                      title={t("x1.guide.resume", { title: state.titleName || t("home.nowPlaying") })}
                      detail={t("x1.guide.resumeDetail")}
                      onClick={() => send({ op: "close" })}
                    />
                    {runningGame?.titleId ? (
                      <GuideAction
                        icon={<IconSettings size={18} />}
                        title={t("gameConfig.title")}
                        detail={t("gameConfig.subtitle")}
                        onClick={() => openGameSettings(runningGame)}
                      />
                    ) : null}
                    <GuideAction
                      icon={<IconRefresh size={18} />}
                      title={t("home.restart")}
                      detail={t("home.restart.detail")}
                      onClick={() => send({ op: "action", id: "relaunch" })}
                    />
                    <GuideAction
                      icon={<IconPower size={18} />}
                      title={t("home.quit")}
                      detail={t("home.quit.detail")}
                      destructive
                      onClick={() => send({ op: "stopGame" })}
                    />
                  </div>
                ) : null}
                <div className="x1-guide-section">
                  <h3>{t("x1.guide.quick")}</h3>
                  <GuideAction
                    icon={<IconDisc size={18} />}
                    title={t("home.open")}
                    detail={t("home.open.detail")}
                    onClick={() => send({ op: "openGame" })}
                  />
                  <GuideAction
                    icon={<IconGrid size={18} />}
                    title={t("home.allGames")}
                    detail={t("x1.guide.allGamesDetail")}
                    onClick={() => navigate("library")}
                  />
                </div>
                {state.recentTitles.length ? (
                  <div className="x1-guide-section">
                    <h3>{t("x1.guide.recent")}</h3>
                    {state.recentTitles.slice(0, 5).map((game) => (
                      <GuideAction
                        key={game.path}
                        icon={<IconPlay size={18} />}
                        title={game.name || game.path}
                        detail={whenPlayed(game.lastPlayed) || t("played.never")}
                        onClick={() => play(game)}
                      />
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}

            {tab === "library" ? (
              <div className="x1-guide-section">
                <h3>{t("allGames.title")}</h3>
                <GuideAction
                  icon={<IconGrid size={18} />}
                  title={t("x1.library.title")}
                  detail={t("x1.guide.allGamesDetail")}
                  onClick={() => navigate("library")}
                />
                <GuideAction
                  icon={<IconFolder size={18} />}
                  title={t("home.gameFolders")}
                  detail={t("x1.guide.foldersDetail")}
                  onClick={() => navigate("folders")}
                />
                <GuideAction
                  icon={<IconDownload size={18} />}
                  title={t("home.install")}
                  detail={t("x1.guide.installDetail")}
                  onClick={() => send({ op: "installContent" })}
                />
                <GuideAction
                  icon={<IconDisc size={18} />}
                  title={t("home.open")}
                  detail={t("home.open.detail")}
                  onClick={() => send({ op: "openGame" })}
                />
                <GuideAction
                  icon={<IconDownload size={18} />}
                  title={t("home.installedContent")}
                  detail={t("home.installedContentDetail")}
                  onClick={() => navigate("installed-content")}
                />
                <GuideAction
                  icon={<IconAchievement size={18} />}
                  title={t("profiles.card.achievements")}
                  detail={t("home.achievementsDetail")}
                  onClick={() => navigate("achievements")}
                />
              </div>
            ) : null}

            {tab === "people" ? (
              <div className="x1-guide-section">
                <h3>{t("x1.guide.profiles")}</h3>
                {state.profiles.length ? (
                  state.profiles.map((profile) => (
                    <GuideAction
                      key={profile.xuid}
                      icon={
                        profile.picture ? (
                          <img
                            src={profile.picture}
                            alt=""
                            style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover" }}
                          />
                        ) : (
                          <IconPeople size={18} />
                        )
                      }
                      title={profile.gamertag}
                      detail={
                        profile.slot >= 0
                          ? t("x1.guide.signedIn", { slot: profile.slot + 1 })
                          : t("x1.guide.signedOut")
                      }
                      onClick={() => {
                        useX1.getState().setProfileXuid(profile.xuid);
                        navigate("profiles");
                      }}
                    />
                  ))
                ) : (
                  <p style={{ color: "var(--x1-text-3)", fontSize: 13 }}>{t("x1.guide.noProfiles")}</p>
                )}
                <GuideAction
                  icon={<IconPeople size={18} />}
                  title={t("x1.guide.manageProfiles")}
                  detail={t("x1.guide.manageProfilesDetail")}
                  onClick={() => navigate("profiles")}
                />
              </div>
            ) : null}

            {tab === "controllers" ? (
              <>
                <div className="x1-guide-section">
                  <h3>{t("x1.guide.connected")}</h3>
                  {present.length ? (
                    present.map((controller) => (
                      <GuideAction
                        key={controller.slot}
                        icon={<IconController size={18} />}
                        title={controller.name}
                        detail={t("x1.guide.controllerSlot", {
                          slot: controller.slot + 1,
                          kind: controller.kind
                        })}
                        onClick={() => navigate("controller")}
                      />
                    ))
                  ) : (
                    <p style={{ color: "var(--x1-text-3)", fontSize: 13 }}>{t("x1.guide.noControllers")}</p>
                  )}
                </div>
                <div className="x1-guide-section">
                  <h3>{t("x1.guide.quick")}</h3>
                  <GuideAction
                    icon={<IconSettings size={18} />}
                    title={t("x1.guide.controllerSettings")}
                    detail={t("x1.guide.controllerSettingsDetail")}
                    onClick={() => navigate("controller")}
                  />
                  <GuideAction
                    icon={<IconController size={18} />}
                    title={t("controller.vibration.test")}
                    detail={t("x1.guide.testVibrationDetail")}
                    onClick={() => send({ op: "action", id: "testVibration" })}
                  />
                </div>
              </>
            ) : null}

            {tab === "audio" ? (
              <>
                <div className="x1-guide-section">
                  <h3>{t("x1.guide.audio")}</h3>
                  <GuideAction
                    icon={<IconVolume size={18} />}
                    title={t("x1.guide.audioSettings")}
                    detail={t("x1.guide.audioSettingsDetail")}
                    onClick={() => {
                      navigate("display");
                      // Let the route's own "return to the last control"
                      // focus settle first; then land on Volume.
                      window.setTimeout(() => focusSetting("display", "volume"), 60);
                    }}
                  />
                </div>
              </>
            ) : null}

            {tab === "settings" ? (
              <div className="x1-guide-section">
                <h3>{t("x1.settings.title")}</h3>
                <GuideAction
                  icon={<IconSettings size={18} />}
                  title={t("x1.settings.display")}
                  detail={t("x1.settings.displayDetail")}
                  onClick={() => navigate("display")}
                />
                <GuideAction
                  icon={<IconCpu size={18} />}
                  title={t("x1.settings.cpu")}
                  detail={t("x1.settings.cpuDetail")}
                  onClick={() => navigate("cpu")}
                />
                <GuideAction
                  icon={<IconController size={18} />}
                  title={t("x1.settings.devices")}
                  detail={t("x1.settings.devicesDetail")}
                  onClick={() => navigate("controller")}
                />
                <GuideAction
                  icon={<IconPeople size={18} />}
                  title={t("x1.settings.account")}
                  detail={t("x1.settings.accountDetail")}
                  onClick={() => navigate("profiles")}
                />
                <GuideAction
                  icon={<IconSettings size={18} />}
                  title={t("x1.guide.systemSettings")}
                  detail={t("x1.guide.systemSettingsDetail")}
                  onClick={() => navigate("system")}
                />
                <GuideAction
                  icon={<IconSettings size={18} />}
                  title={t("x1.settings.title")}
                  detail={t("x1.guide.settingsDetail")}
                  onClick={() => navigate("settings")}
                />
              </div>
            ) : null}

            {tab === "power" ? (
              <div className="x1-guide-section">
                <h3>{t("x1.guide.power")}</h3>
                {state.titleOpen ? (
                  <>
                    <GuideAction
                      icon={<IconPlay size={18} />}
                      title={t("x1.guide.resume", { title: state.titleName || t("home.nowPlaying") })}
                      detail={t("x1.guide.resumeDetail")}
                      onClick={() => send({ op: "close" })}
                    />
                    <GuideAction
                      icon={<IconRefresh size={18} />}
                      title={t("home.restart")}
                      detail={t("home.restart.detail")}
                      onClick={() => send({ op: "action", id: "relaunch" })}
                    />
                    <GuideAction
                      icon={<IconPower size={18} />}
                      title={t("home.quit")}
                      detail={t("home.quit.detail")}
                      destructive
                      onClick={() => send({ op: "stopGame" })}
                    />
                  </>
                ) : null}
                <GuideAction
                  icon={<IconRefresh size={18} />}
                  title={t("x1.guide.restartApp")}
                  detail={t("x1.guide.restartAppDetail")}
                  onClick={() => send({ op: "action", id: "relaunch" })}
                />
                <GuideAction icon={<IconClose size={18} />} title={t("x1.guide.close")} onClick={dismiss} chevron={false} />
              </div>
            ) : null}
          </div>

          <footer className="x1-guide-foot">
            <span>
              <span className="x1-key">A</span> {t("legend.select")}
              <span style={{ display: "inline-block", width: 12 }} />
              <span className="x1-key">B</span> {t("legend.back")}
            </span>
            <span>
              <span className="x1-key">LB</span>
              <span className="x1-key">RB</span> {t("x1.guide.changeTab")}
            </span>
          </footer>
        </div>
      </section>
    </div>
  );
}
