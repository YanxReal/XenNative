import { useEffect, useMemo, useState } from "react";
import { send, useNative, type CvarName, type CvarValue } from "@bridge/native";
import { t } from "@app/i18n";
import { useX1 } from "./store";
import { IconChevron, IconDisc, IconSearch } from "./icons";
import { CvarControl, CvarValue as CvarValueView, Select, X1Confirm } from "./ui";
import {
  GAME_GROUP_LABEL,
  GAME_GROUP_ORDER,
  GAME_PAIR_BY_NAME,
  GAME_SECONDARY_NAMES,
  GAME_SETTING_BY_NAME,
  GAME_SETTING_SPECS,
  GAME_CURATED_NAMES,
  gameGroupOf,
  primaryGameSetting,
  gameSpecLabel,
  type GameGroup
} from "./game-settings-data";
import { NEXT_LAUNCH } from "./meta";

/* ==========================================================================
   Per-game settings: every tweak that can be stored per title, grouped like
   the dashboard's own categories. A card is global until "This game" is
   chosen; the override is written to storage_root/config/<TITLEID>.config.toml
   and loaded by XenNative the next time the title starts.
   ========================================================================== */

function GameResolutionControl({
  name,
  pair,
  value,
  onChange
}: {
  name: CvarName;
  pair: CvarName;
  value: CvarValue;
  onChange: (value: number) => void;
}) {
  const state = useNative();
  const raw = Number(value);
  const x = Math.max(1, Math.min(3, Number.isFinite(raw) ? raw : 1));
  return (
    <div className="x1-slider">
      <input
        type="range"
        className="x1-focusable"
        data-x1-focus
        min={1}
        max={3}
        step={1}
        value={x}
        aria-label={t("graphics.internalResolution")}
        aria-valuetext={`${x}x`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="x1-slider-value">{x}x</span>
    </div>
  );
}

/** "1280x720" as people name video modes: "720p (1280×720)". */
function resolutionLabel(name: string): string {
  const match = /^(\d+)x(\d+)$/.exec(name);
  if (!match) return name;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return `${height}p (${width}×${height})`;
}

/** The console video mode, per game: what the title is told the TV is. */
function GameConsoleResolutionCard({
  gameTitleId,
  gameName,
  showGroup
}: {
  gameTitleId: string;
  gameName: string;
  showGroup: boolean;
}) {
  const state = useNative();
  const showToast = useX1((store) => store.showToast);
  const config = state.gameConfig?.titleId === gameTitleId ? state.gameConfig : null;
  const field = state.console.fields.find((candidate) => candidate.id === "resolution");
  const options = (field?.options ?? []).map((option) => ({
    value: option.label,
    label: resolutionLabel(option.label)
  }));
  const globalOption = field?.options?.find((option) => option.value === field.value);
  const globalName = globalOption?.label ?? "";
  const override = config?.console?.resolution;
  const overridden = !!override;
  const value = override ?? globalName;
  const save = (next: string) => {
    send({ op: "gameConsoleSet", titleId: gameTitleId, id: "resolution", value: next });
    showToast(t("gameConfig.saved"), gameName);
  };
  const add = () => {
    if (!overridden && globalName) save(globalName);
  };
  const reset = () => {
    if (overridden) send({ op: "gameConsoleReset", titleId: gameTitleId, id: "resolution" });
  };
  if (!field) return null;

  return (
    <article className="x1-game-card" data-overridden={overridden ? "true" : undefined}>
      <header className="x1-game-card-head">
        <div className="x1-game-card-copy">
          {showGroup ? (
            <span className="x1-game-card-group">{t(GAME_GROUP_LABEL.resolution)}</span>
          ) : null}
          <h3>{t("gameConfig.consoleResolution")}</h3>
          <p>{t("gameConfig.consoleResolutionDetail")}</p>
        </div>
        <div className="x1-game-scope" role="group" aria-label={t("gameConfig.scope")}>
          <button
            type="button"
            className="x1-game-scope-button x1-focusable"
            data-x1-focus
            aria-pressed={!overridden}
            data-active={!overridden ? "true" : undefined}
            onClick={reset}
          >
            {t("gameConfig.global")}
          </button>
          <button
            type="button"
            className="x1-game-scope-button x1-focusable"
            data-x1-focus
            aria-pressed={overridden}
            data-active={overridden ? "true" : undefined}
            onClick={add}
          >
            {t("gameConfig.thisGame")}
          </button>
        </div>
      </header>
      <div className="x1-game-card-body">
        {overridden ? (
          <Select
            value={value}
            options={options}
            label={t("gameConfig.consoleResolution")}
            onChange={(next) => {
              if (typeof next === "string") save(next);
            }}
          />
        ) : (
          <div className="x1-game-card-global">
            <span>{t("gameConfig.global")}</span>
            <b>{globalName ? resolutionLabel(globalName) : t("settings.empty")}</b>
          </div>
        )}
      </div>
    </article>
  );
}

function GameSettingCard({
  gameTitleId,
  gameName,
  name,
  showGroup
}: {
  gameTitleId: string;
  gameName: string;
  name: CvarName;
  showGroup: boolean;
}) {
  const state = useNative();
  const showToast = useX1((store) => store.showToast);
  const cvar = state.cvars[name];
  if (!cvar) return null;
  const spec = GAME_SETTING_BY_NAME.get(name);
  const pair = GAME_PAIR_BY_NAME.get(name);
  const overrides = state.gameConfig?.titleId === gameTitleId ? state.gameConfig.values : {};
  const overridden = name in overrides || (pair ? pair in overrides : false);
  const globalValue = cvar.globalValue ?? cvar.value;
  const pairCvar = pair ? state.cvars[pair] : undefined;
  const globalPairValue = pairCvar?.globalValue ?? pairCvar?.value;
  const overrideValue = overrides[name] ?? (pair ? overrides[pair] : undefined) ?? globalValue;
  const label = gameSpecLabel(spec, name);
  const group = gameGroupOf(name);
  const takesRestart = state.cvars[name]?.requiresRestart ?? NEXT_LAUNCH.has(name);

  const save = (value: CvarValue) => {
    send({ op: "gameConfigSet", titleId: gameTitleId, name, value });
    if (pair) {
      send({ op: "gameConfigSet", titleId: gameTitleId, name: pair, value });
    }
    showToast(t("gameConfig.saved"), gameName);
  };
  const add = () => {
    if (overridden) return;
    if (pair && globalPairValue !== undefined) {
      send({ op: "gameConfigSet", titleId: gameTitleId, name, value: globalValue });
      send({ op: "gameConfigSet", titleId: gameTitleId, name: pair, value: globalPairValue });
    } else {
      send({ op: "gameConfigSet", titleId: gameTitleId, name, value: globalValue });
    }
    showToast(t("gameConfig.saved"), gameName);
  };
  const reset = () => {
    if (!overridden) return;
    send({ op: "gameConfigReset", titleId: gameTitleId, name });
    if (pair) send({ op: "gameConfigReset", titleId: gameTitleId, name: pair });
  };

  const globalText = `${Number(globalValue) || 1}x`;

  return (
    <article className="x1-game-card" data-overridden={overridden ? "true" : undefined}>
      <header className="x1-game-card-head">
        <div className="x1-game-card-copy">
          {showGroup ? (
            <span className="x1-game-card-group">{t(GAME_GROUP_LABEL[group])}</span>
          ) : null}
          <h3>{label}</h3>
          <p>{cvar.description}</p>
          {takesRestart ? (
            <p className="x1-game-card-note">{t("gameConfig.appliesWhenRestarted")}</p>
          ) : null}
        </div>
        <div className="x1-game-scope" role="group" aria-label={t("gameConfig.scope")}>
          <button
            type="button"
            className="x1-game-scope-button x1-focusable"
            data-x1-focus
            aria-pressed={!overridden}
            data-active={!overridden ? "true" : undefined}
            onClick={reset}
          >
            {t("gameConfig.global")}
          </button>
          <button
            type="button"
            className="x1-game-scope-button x1-focusable"
            data-x1-focus
            aria-pressed={overridden}
            data-active={overridden ? "true" : undefined}
            onClick={add}
          >
            {t("gameConfig.thisGame")}
          </button>
        </div>
      </header>
      <div className="x1-game-card-body">
        {overridden ? (
          pair ? (
            <GameResolutionControl
              name={name}
              pair={pair}
              value={overrideValue}
              onChange={(next) => save(next)}
            />
          ) : (
            <CvarControl
              name={name}
              title={label}
              control={spec?.control}
              min={spec?.min}
              max={spec?.max}
              step={spec?.step}
              format={spec?.format}
              valueOverride={overrideValue}
              onChangeOverride={(next) => save(next)}
            />
          )
        ) : (
          <div className="x1-game-card-global">
            <span>{t("gameConfig.global")}</span>
            {pair ? (
              <b>{globalText}</b>
            ) : (
              <b>
                <CvarValueView
                  name={name}
                  value={globalValue}
                  format={
                    spec?.format
                      ? (value) => (typeof value === "number" ? spec.format!(value) : String(value))
                      : undefined
                  }
                />
              </b>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function GameSettingsScreen() {
  const game = useX1((store) => store.gameSettings);
  const back = useX1((store) => store.back);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const state = useNative();
  const titleId = game?.titleId ?? "";
  const [group, setGroup] = useState<GameGroup>("resolution");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (titleId) send({ op: "gameConfig", titleId });
  }, [titleId]);

  const config = state.gameConfig?.titleId === titleId ? state.gameConfig : null;
  const overrides = config?.values ?? {};
  const overrideNames = (Object.keys(overrides) as CvarName[]).filter((name) => !!state.cvars[name]);
  const overrideCards = [...new Set(overrideNames.map(primaryGameSetting))];
  const consoleOverridden = !!config?.console?.resolution;
  const totalCards = overrideCards.length + (consoleOverridden ? 1 : 0);
  const counts = useMemo(() => {
    const result: Record<GameGroup, number> = {
      resolution: 0,
      graphics: 0,
      audio: 0,
      controllers: 0,
      performance: 0,
      compatibility: 0,
      advanced: 0
    };
    for (const name of overrideCards) result[gameGroupOf(name)]++;
    if (consoleOverridden) result.resolution++;
    return result;
  }, [overrideCards, consoleOverridden]);

  const usableNames = useMemo(
    () =>
      (Object.keys(state.cvars) as CvarName[]).filter(
        (name) =>
          name !== "gpu" &&
          state.cvars[name] &&
          state.cvars[name]!.type !== "path" &&
          !GAME_SECONDARY_NAMES.has(name)
      ),
    [state.cvars]
  );
  const needle = query.trim().toLocaleLowerCase();
  const matches = (name: CvarName) => {
    const cvar = state.cvars[name];
    if (!cvar) return false;
    return (
      name.toLocaleLowerCase().includes(needle) ||
      cvar.description.toLocaleLowerCase().includes(needle) ||
      cvar.category.toLocaleLowerCase().includes(needle)
    );
  };
  const consoleField = state.console.fields.find((field) => field.id === "resolution");
  const consoleMatches = !!consoleField && (!needle ||
    [
      t("gameConfig.consoleResolution"),
      t("gameConfig.consoleResolutionDetail"),
      ...(consoleField.options ?? []).map((option) => `${option.label} ${resolutionLabel(option.label)}`)
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(needle));
  const showConsoleResolution = !!consoleField && (needle ? consoleMatches : group === "resolution");
  const names = useMemo(() => {
    if (needle) {
      return usableNames
        .filter(matches)
        .sort((a, b) => {
          const ga = GAME_GROUP_ORDER.indexOf(gameGroupOf(a));
          const gb = GAME_GROUP_ORDER.indexOf(gameGroupOf(b));
          return ga - gb || a.localeCompare(b);
        });
    }
    if (group === "advanced") {
      return usableNames
        .filter((name) => !GAME_CURATED_NAMES.has(name))
        .sort((a, b) => a.localeCompare(b));
    }
    return GAME_SETTING_SPECS.filter(
      (spec) =>
        spec.group === group &&
        !!state.cvars[spec.name] &&
        (!spec.when || spec.when(state))
    ).map((spec) => spec.name);
  }, [needle, group, usableNames, state]);

  if (!game) {
    return (
      <>
        <button type="button" className="x1-back x1-focusable" data-x1-focus onClick={back}>
          <span className="x1-back-chev">
            <IconChevron size={16} />
          </span>
          {t("legend.back")}
        </button>
      </>
    );
  }

  if (!titleId) {
    return (
      <>
        <button type="button" className="x1-back x1-focusable" data-x1-focus onClick={back}>
          <span className="x1-back-chev">
            <IconChevron size={16} />
          </span>
          {t("legend.back")}
        </button>
        <p className="x1-eyebrow">{t("x1.nav.games")}</p>
        <h1 className="x1-page-title">{game.name}</h1>
        <p className="x1-game-settings-note">{t("gameConfig.noTitleId")}</p>
      </>
    );
  }

  const countLabel = totalCards
    ? totalCards === 1
      ? t("gameConfig.countOne")
      : t("gameConfig.count", { count: totalCards })
    : t("gameConfig.empty");
  const running = state.titleOpen && state.titleName === game.name;
  const resetAll = () =>
    setDialog(
      <X1Confirm
        title={t("gameConfig.resetAll")}
        confirmLabel={t("settings.resetDefaults")}
        destructive
        onCancel={closeDialog}
        onConfirm={() => {
          send({ op: "gameConfigResetAll", titleId });
          closeDialog();
        }}
      >
        <p>{t("gameConfig.resetAllDetail")}</p>
      </X1Confirm>
    );

  return (
    <>
      <button type="button" className="x1-back x1-focusable" data-x1-focus onClick={back}>
        <span className="x1-back-chev">
          <IconChevron size={16} />
        </span>
        {t("legend.back")}
      </button>

      <div className="x1-game-settings-hero">
        <span className="x1-game-settings-cover">
          {game.icon ? <img src={game.icon} alt="" /> : <IconDisc size={34} />}
        </span>
        <div>
          <p className="x1-eyebrow">{t("x1.nav.games")}</p>
          <h1 className="x1-page-title">{game.name}</h1>
          <p className="x1-page-sub">{t("gameConfig.subtitle")}</p>
        </div>
      </div>

      <p className="x1-game-settings-note">
        {countLabel}.{" "}
        {running
          ? config?.restartRequired
            ? t("gameConfig.appliesWhenRestarted")
            : t("gameConfig.appliesNow")
          : t("gameConfig.nextLaunch")}
      </p>

      <div className="x1-game-settings-toolbar">
        <label className="x1-search x1-game-search">
          <IconSearch size={17} />
          <input
            type="text"
            role="searchbox"
            data-x1-focus
            autoComplete="off"
            spellCheck={false}
            value={query}
            placeholder={t("gameConfig.search")}
            aria-label={t("gameConfig.search")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {totalCards ? (
          <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={resetAll}>
            {t("gameConfig.resetAll")}
          </button>
        ) : null}
      </div>

      <div className="x1-game-tabs" role="tablist" aria-label={t("gameConfig.title")}>
        {GAME_GROUP_ORDER.map((item, index) => (
          <button
            key={item}
            type="button"
            role="tab"
            className="x1-game-tab x1-focusable"
            data-x1-focus
            data-active={!needle && group === item ? "true" : undefined}
            data-x1-initial={!needle && index === 0 ? "true" : undefined}
            aria-selected={!needle && group === item}
            onClick={() => {
              setGroup(item);
              setQuery("");
            }}
          >
            {t(GAME_GROUP_LABEL[item])}
            {counts[item] ? <span className="x1-game-tab-count">{counts[item]}</span> : null}
          </button>
        ))}
      </div>

      <div className="x1-game-grid">
        {showConsoleResolution ? (
          <GameConsoleResolutionCard
            gameTitleId={titleId}
            gameName={game.name}
            showGroup={!!needle}
          />
        ) : null}
        {names.map((name) => (
          <GameSettingCard
            key={name}
            gameTitleId={titleId}
            gameName={game.name}
            name={name}
            showGroup={!!needle}
          />
        ))}
      </div>
      {!names.length && !showConsoleResolution ? (
        <p className="x1-game-settings-note">{t("gameConfig.noResults")}</p>
      ) : null}
    </>
  );
}
