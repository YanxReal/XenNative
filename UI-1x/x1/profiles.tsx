import { useEffect, useState } from "react";
import { send, useNative, type Profile } from "@bridge/native";
import { formatNumber, t } from "@app/i18n";
import {
  SettingsPage,
  X1Confirm,
  X1Dialog,
  X1Prompt,
  actionSetting,
  consoleSetting,
  type SettingRow
} from "./ui";
import { useX1 } from "./store";
import { IconAchievement, IconChevron, IconDownload, IconFolder, IconPeople, IconUser } from "./icons";

/* ==========================================================================
   Profiles, built from the native profile list and messages. The old
   gamercard and picture picker are not used: the cards, the sign-in slots,
   the dialogs and the picture grid are all new.
   ========================================================================== */

const DOWNLOADED_ROOT = "/content/0000000000000000/FFFE07D1/00020000";

/** Up to 15 letters and numbers, starting with a letter; single spaces. */
const validGamertag = (name: string) =>
  name.length <= 15 && /^[A-Za-z][A-Za-z0-9]*(?: [A-Za-z0-9]+)*$/.test(name);

type Collection = { id: string; name: string; pictures: string[] };

function useDownloaded(enabled: boolean): Collection[] {
  const [collections, setCollections] = useState<Collection[]>([]);
  useEffect(() => {
    if (!enabled) {
      setCollections([]);
      return;
    }
    let live = true;
    fetch("/data/gamer_pictures.json")
      .then((response) => (response.ok ? response.json() : []))
      .then((titles: { id: string; name: string; pictures: string[] }[]) => {
        if (!live) return;
        setCollections(
          titles
            .map((title) => ({
              id: title.id,
              name: title.name,
              pictures: title.pictures.map((key) => `${DOWNLOADED_ROOT}/${title.id}/64_${key}.webp`)
            }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }))
        );
      })
      .catch(() => live && setCollections([]));
    return () => {
      live = false;
    };
  }, [enabled]);
  return collections;
}

function PicturePicker({ profile }: { profile: Profile }) {
  const gamerPictures = useNative().gamerPictures;
  const closeDialog = useX1((store) => store.closeDialog);
  const setDialog = useX1((store) => store.setDialog);
  const showToast = useX1((store) => store.showToast);
  const ready = gamerPictures.status === "ready";
  const downloading =
    gamerPictures.status === "downloading" || gamerPictures.status === "installing";
  const unavailable = gamerPictures.status === "unavailable";
  const downloadPercent = gamerPictures.total
    ? Math.round((gamerPictures.received / gamerPictures.total) * 100)
    : 0;
  const collections = useDownloaded(gamerPictures.status === "ready");
  const [collection, setCollection] = useState(0);
  const active = collections.length ? Math.min(collection, collections.length - 1) : 0;
  const current = collections[active];
  const missing = gamerPictures.status === "missing" || gamerPictures.status === "failed";

  return (
    <X1Dialog
      title={t("profiles.picker")}
      onClose={closeDialog}
      actions={
        <>
          <button
            type="button"
            className="x1-btn x1-focusable"
            data-x1-focus
            disabled={ready || downloading || unavailable}
            onClick={() => {
              send({ op: "gamerPicturesDownload" });
              showToast(t("profiles.pictures"), t("profiles.pictures.started"));
            }}
          >
            {downloading
              ? t("profiles.picker.more.downloading", { percent: downloadPercent })
              : t("profiles.picker.download")}
          </button>
          <button
            type="button"
            className="x1-btn x1-btn--danger x1-focusable"
            data-x1-focus
            disabled={!ready || downloading}
            onClick={() =>
              setDialog(
                <X1Confirm
                  title={t("profiles.picker.manage.delete")}
                  confirmLabel={t("profiles.picker.manage.delete.short")}
                  destructive
                  onCancel={closeDialog}
                  onConfirm={() => {
                    send({ op: "gamerPicturesDelete" });
                    closeDialog();
                    showToast(t("profiles.pictures"), t("profiles.picker.manage.deleted"));
                  }}
                >
                  <p>{t("profiles.picker.manage.note")}</p>
                </X1Confirm>
              )
            }
          >
            {t("profiles.picker.manage.delete.short")}
          </button>
          <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={closeDialog}>
            {t("x1.launch.cancel")}
          </button>
        </>
      }
    >
      {collections.length > 8 ? (
        <label className="x1-select x1-picture-collection">
          <select
            className="x1-focusable"
            data-x1-focus
            value={String(active)}
            aria-label={t("profiles.picker")}
            onChange={(event) => setCollection(Number(event.target.value))}
          >
            {collections.map((item, index) => (
              <option key={item.id} value={String(index)}>
                {item.name}
              </option>
            ))}
          </select>
          <span className="x1-select-chev">
            <IconChevron size={15} />
          </span>
        </label>
      ) : collections.length ? (
        <div className="x1-picture-tabs" role="tablist" aria-label={t("profiles.picker")}>
          {collections.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={index === active}
              className="x1-picture-tab x1-focusable"
              data-x1-focus
              data-active={index === active ? "true" : undefined}
              onClick={() => setCollection(index)}
            >
              {item.name}
            </button>
          ))}
        </div>
      ) : null}
      {missing ? (
        <p className="x1-setting-detail-text">
          {t("profiles.pictures.offer", {
            collection: gamerPictures.collection ?? "Xbox 360",
            site: gamerPictures.site ?? "archive.org",
            size: Math.round((gamerPictures.total || 0) / 1_000_000) || 25
          })}
        </p>
      ) : null}
      <div className="x1-picture-grid" role="listbox" aria-label={current?.name}>
        {(current?.pictures ?? []).map((picture, index) => (
          <button
            key={`${picture}-${index}`}
            type="button"
            role="option"
            aria-selected={profile.picture === picture}
            aria-label={t("profiles.picker.item", {
              index: index + 1,
              count: current?.pictures.length ?? 0
            })}
            className="x1-picture x1-focusable"
            data-x1-focus
            data-selected={profile.picture === picture ? "true" : undefined}
            onClick={() => {
              send({ op: "profilePicture", xuid: profile.xuid, picture });
              closeDialog();
              showToast(t("profiles.picker.changed"), profile.gamertag);
            }}
          >
            <img src={picture} alt="" />
          </button>
        ))}
      </div>
      {gamerPictures.status === "ready" ? (
        <div className="x1-picture-manage">
          <button
            type="button"
            className="x1-section-link x1-focusable"
            data-x1-focus
            onClick={() => send({ op: "gamerPicturesReveal" })}
          >
            {t("profiles.picker.manage.reveal")}
          </button>
        </div>
      ) : null}
    </X1Dialog>
  );
}

function ProfileCards({
  profiles,
  selected,
  onSelect
}: {
  profiles: Profile[];
  selected?: string;
  onSelect: (xuid: string) => void;
}) {
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const showToast = useX1((store) => store.showToast);
  return (
    <div className="x1-profile-row">
      {profiles.map((profile) => (
        <button
          key={profile.xuid}
          type="button"
          className="x1-profile-card x1-focusable"
          data-x1-focus
          data-active={profile.xuid === selected ? "true" : undefined}
          onClick={() => onSelect(profile.xuid)}
        >
          <span className="x1-profile-avatar">
            {profile.picture ? <img src={profile.picture} alt="" /> : profile.gamertag.slice(0, 1).toLocaleUpperCase()}
          </span>
          <b>{profile.gamertag}</b>
          <small>{profile.slot >= 0 ? t("profiles.signedInAs", { player: profile.slot + 1 }) : t("profiles.signedOut")}</small>
          {profile.stats ? (
            <span className="x1-profile-stats">
              <span>{t("profiles.card.games")} {formatNumber(profile.stats.games)}</span>
              <span>{t("profiles.card.gamerscore")} {formatNumber(profile.stats.gamerscore)}</span>
            </span>
          ) : null}
        </button>
      ))}
      <button
        type="button"
        className="x1-profile-card x1-profile-card--new x1-focusable"
        data-x1-focus
        onClick={() =>
          setDialog(
            <X1Prompt
              title={t("profiles.createAProfile")}
              label={t("profiles.gamertag")}
              confirmLabel={t("profiles.createProfile")}
              maxLength={15}
              onCancel={closeDialog}
              onSubmit={(gamertag) => {
                if (!validGamertag(gamertag)) {
                  showToast(t("profiles.createAProfile"), t("profiles.gamertagRules"));
                  return;
                }
                send({ op: "profileCreate", gamertag });
                closeDialog();
                showToast(t("profiles.created"), gamertag);
              }}
            />
          )
        }
      >
        <span className="x1-profile-avatar x1-profile-avatar--new">
          <IconUser size={28} />
        </span>
        <b>{t("profiles.createAProfile")}</b>
        <small>{t("profiles.create.detail")}</small>
      </button>
    </div>
  );
}

function SlotChoices({ profile }: { profile: Profile }) {
  const showToast = useX1((store) => store.showToast);
  return (
    <div className="x1-segmented" role="radiogroup" aria-label={t("profiles.signInAs")}>
      <button
        type="button"
        className="x1-segment-button x1-focusable"
        data-x1-focus
        data-selected={profile.slot < 0 ? "true" : undefined}
        onClick={() => {
          if (profile.slot >= 0) {
            send({ op: "profileSignOut", xuid: profile.xuid });
            showToast(t("profiles.signedOut"), profile.gamertag);
          }
        }}
      >
        {t("profiles.signedOut")}
      </button>
      {[0, 1, 2, 3].map((slot) => (
        <button
          key={slot}
          type="button"
          className="x1-segment-button x1-focusable"
          data-x1-focus
          data-selected={profile.slot === slot ? "true" : undefined}
          onClick={() => {
            send({ op: "profileSignIn", xuid: profile.xuid, slot });
            showToast(t("profiles.signedInAs", { player: slot + 1 }), profile.gamertag);
          }}
        >
          {t("controller.player", { player: slot + 1 })}
        </button>
      ))}
    </div>
  );
}

export function ProfilesScreen() {
  const state = useNative();
  const back = useX1((store) => store.back);
  const navigate = useX1((store) => store.navigate);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const showToast = useX1((store) => store.showToast);
  const requestedXuid = useX1((store) => store.profileXuid);
  const [selectedXuid, setSelectedXuid] = useState(
    () => requestedXuid ?? state.profiles.find((profile) => profile.slot >= 0)?.xuid ?? state.profiles[0]?.xuid
  );
  useEffect(() => {
    if (requestedXuid && state.profiles.some((candidate) => candidate.xuid === requestedXuid)) {
      setSelectedXuid(requestedXuid);
    }
  }, [requestedXuid, state.profiles]);
  const profile = state.profiles.find((candidate) => candidate.xuid === selectedXuid) ?? state.profiles[0];

  const rows: SettingRow[] = profile
    ? [
        {
          id: "sign-in",
          label: t("profiles.signInAs"),
          detail: <p>{t("profiles.create.note")}</p>,
          value: profile.slot >= 0 ? t("profiles.signedInAs", { player: profile.slot + 1 }) : t("profiles.signedOut"),
          control: <SlotChoices profile={profile} />
        },
        actionSetting({
          id: "picture",
          label: t("profiles.picker.change"),
          actionLabel: t("profiles.picker.change"),
          detail: <p>{t("profiles.picker.manage.note")}</p>,
          onSelect: () => setDialog(<PicturePicker profile={profile} />)
        }),
        actionSetting({
          id: "rename",
          label: t("profiles.rename"),
          actionLabel: t("profiles.rename"),
          value: profile.gamertag,
          onSelect: () =>
            setDialog(
              <X1Prompt
                title={t("profiles.renameTitle", { gamertag: profile.gamertag })}
                label={t("profiles.gamertag")}
                initial={profile.gamertag}
                confirmLabel={t("profiles.rename")}
                maxLength={15}
                onCancel={closeDialog}
                onSubmit={(gamertag) => {
                  if (!validGamertag(gamertag)) {
                    showToast(t("profiles.renamed"), t("profiles.gamertagRules"));
                    return;
                  }
                  send({ op: "profileRename", xuid: profile.xuid, gamertag });
                  closeDialog();
                  showToast(t("profiles.renamed"), gamertag);
                }}
              />
            )
        }),
        actionSetting({
          id: "saves",
          label: t("profiles.showSavesInFinder"),
          actionLabel: t("profiles.showSavesInFinder"),
          onSelect: () => send({ op: "profileFolder", xuid: profile.xuid })
        }),
        ...(profile.slot >= 0
          ? [
              actionSetting({
                id: "achievements",
                label: t("profiles.viewAchievements"),
                actionLabel: t("profiles.viewAchievements"),
                detail: <p>{t("home.achievementsDetail")}</p>,
                onSelect: () => {
                  useX1.getState().setAchievementsFocus(null, profile.xuid);
                  navigate("achievements");
                }
              })
            ]
          : []),
        actionSetting({
          id: "delete",
          label: t("profiles.delete"),
          actionLabel: t("profiles.delete"),
          detail: <p>{state.titleOpen ? t("profiles.deleteWhilePlaying") : t("profiles.confirmDelete")}</p>,
          disabled: state.titleOpen,
          onSelect: () =>
            setDialog(
              <X1Confirm
                title={t("profiles.delete")}
                confirmLabel={t("profiles.delete")}
                destructive
                onCancel={closeDialog}
                onConfirm={() => {
                  send({ op: "profileDelete", xuid: profile.xuid });
                  closeDialog();
                  showToast(t("profiles.deleted"), profile.gamertag);
                }}
              >
                <p>{t("profiles.confirmDelete")}</p>
              </X1Confirm>
            )
        }),
        {
          id: "stats",
          section: t("profiles.card.achievements"),
          label: t("profiles.card.achievements"),
          value: profile.stats ? formatNumber(profile.stats.achievements) : t("profiles.card.unknown"),
          detail: (
            <p>
              {t("profiles.card.gamerscore")}: {profile.stats ? formatNumber(profile.stats.gamerscore) : t("profiles.card.unknown")}
            </p>
          )
        },
        consoleSetting("parental_control", {
          section: t("system.familySettings"),
          label: t("console.parentalControl"),
          detail: <p>{t("system.family.detail")}</p>
        }),
        actionSetting({
          id: "gamer-pictures",
          section: t("profiles.pictures"),
          actionLabel: t("profiles.picker.manage"),
          label: t("profiles.pictures"),
          value:
            state.gamerPictures.status === "ready"
              ? t("profiles.picker.count", { count: state.gamerPictures.pictures })
              : t("dashboard.sound.notDownloaded"),
          detail: <p>{t("profiles.pictures.offer", {
            collection: state.gamerPictures.collection ?? "Xbox 360",
            site: state.gamerPictures.site ?? "archive.org",
            size: Math.round((state.gamerPictures.total || 0) / 1_000_000) || 25
          })}</p>,
          onSelect: () => {
            if (state.gamerPictures.status === "ready") {
              send({ op: "gamerPicturesReveal" });
            } else {
              send({ op: "gamerPicturesDownload" });
              showToast(t("profiles.pictures"), t("profiles.pictures.started"));
            }
          }
        })
      ]
    : [
        actionSetting({
          id: "create",
          label: t("profiles.createAProfile"),
          detail: <p>{t("profiles.create.detail")}</p>,
          onSelect: () =>
            setDialog(
              <X1Prompt
                title={t("profiles.createAProfile")}
                label={t("profiles.gamertag")}
                confirmLabel={t("profiles.createProfile")}
                maxLength={15}
                onCancel={closeDialog}
                onSubmit={(gamertag) => {
                  if (!validGamertag(gamertag)) {
                    showToast(t("profiles.createAProfile"), t("profiles.gamertagRules"));
                    return;
                  }
                  send({ op: "profileCreate", gamertag });
                  closeDialog();
                  showToast(t("profiles.created"), gamertag);
                }}
              />
            )
        })
      ];

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("x1.settings.account")}
      subtitle={t("x1.settings.accountDetail")}
      rows={rows}
      onBack={back}
      top={<ProfileCards profiles={state.profiles} selected={profile?.xuid} onSelect={setSelectedXuid} />}
    />
  );
}
