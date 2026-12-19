import { useEffect, useId, useState } from "react";
import { useNative } from "@bridge/native";
import { t, type MessageKey } from "@app/i18n";
import { SettingsPage, X1Dialog, type SettingRow } from "./ui";
import { useX1 } from "./store";
import { SupportCard } from "./support-card";

/* ==========================================================================
   About XenNative and the third-party notices. The list is the same
   acknowledgements.json the build produces; the page, rows and dialog are
   new.
   ========================================================================== */

type Acknowledgement = {
  name: string;
  license: string;
  url: string;
  note: string;
  text: string;
};

type Person = {
  name: string;
  url?: string;
};

type AcknowledgementsData = {
  components: Acknowledgement[];
  sponsors: Person[];
  contributors: Person[];
};

async function load(): Promise<AcknowledgementsData> {
  try {
    const response = await fetch("/acknowledgements.json", { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const data = (await response.json()) as Partial<AcknowledgementsData>;
    return {
      components: data.components ?? [],
      sponsors: data.sponsors ?? [],
      contributors: data.contributors ?? []
    };
  } catch (error) {
    if (import.meta.env.DEV) {
      const { mockAcknowledgements, mockContributors, mockSponsors } = await import("@app/mock");
      return { components: mockAcknowledgements, sponsors: mockSponsors, contributors: mockContributors };
    }
    throw error;
  }
}

export function AboutScreen() {
  const back = useX1((store) => store.back);
  const setDialog = useX1((store) => store.setDialog);
  const closeDialog = useX1((store) => store.closeDialog);
  const [components, setComponents] = useState<Acknowledgement[] | null>(null);
  const [sponsors, setSponsors] = useState<Person[]>([]);
  const [contributors, setContributors] = useState<Person[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    load()
      .then((data) => {
        if (!live) return;
        setComponents(data.components);
        setSponsors(data.sponsors);
        setContributors(data.contributors);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  const native = useNative();
  const peopleLinks = (people: Person[]) => (
    <p>
      {people.map((person, index) => (
        <span key={`${person.name}-${index}`}>
          {index ? " · " : null}
          {person.url ? (
            <a className="x1-link" href={person.url} target="_blank" rel="noreferrer">
              {person.name}
            </a>
          ) : (
            person.name
          )}
        </span>
      ))}
    </p>
  );
  const peopleRow = (
    id: string,
    labelKey: MessageKey,
    noteKey: MessageKey,
    people: Person[]
  ): SettingRow => ({
    id,
    section: t("acknowledgements.title"),
    label: t(labelKey),
    value: people.length ? people.map((person) => person.name).join(" · ") : undefined,
    detail: (
      <>
        {people.length ? peopleLinks(people) : null}
        <p className="x1-setting-detail-text">{t(noteKey)}</p>
      </>
    ),
    actionLabel: t("acknowledgements.read"),
    onSelect: () =>
      setDialog(
        <X1Dialog
          title={t(labelKey)}
          onClose={closeDialog}
          actions={
            <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={closeDialog}>
              {t("legend.back")}
            </button>
          }
        >
          {people.length ? peopleLinks(people) : null}
          <p className="x1-setting-detail-text">{t(noteKey)}</p>
        </X1Dialog>
      )
  });
  const rows: SettingRow[] = [
    peopleRow(
      "contributors",
      "acknowledgements.contributors",
      "acknowledgements.contributors.note",
      contributors
    ),
    peopleRow("sponsors", "acknowledgements.sponsors", "about.support.note", sponsors),
    ...(components ?? []).map((component) => ({
      id: component.name,
      section: t("acknowledgements.title"),
      label: component.name,
      value: component.license,
      detail: (
        <>
          <p>{component.note || t("acknowledgements.readHint")}</p>
          {component.url ? (
            <a className="x1-link" href={component.url} target="_blank" rel="noreferrer">
              {component.url}
            </a>
          ) : null}
        </>
      ),
      actionLabel: t("acknowledgements.read"),
      onSelect: () =>
        setDialog(
          <X1Dialog
            title={component.name}
            onClose={closeDialog}
            actions={
              <button type="button" className="x1-btn x1-focusable" data-x1-focus onClick={closeDialog}>
                {t("legend.back")}
              </button>
            }
          >
            <p className="x1-setting-detail-text">{component.license}</p>
            <div className="x1-license" tabIndex={0}>
              {component.text}
            </div>
          </X1Dialog>
        )
    }))
  ];
  if (!components || !components.length) {
    rows.push({
      id: "empty",
      label: failed ? t("acknowledgements.missing") : t("acknowledgements.loading"),
      detail: <p>{failed ? t("acknowledgements.missing") : t("acknowledgements.loading")}</p>
    });
  }

  return (
    <SettingsPage
      eyebrow={t("x1.nav.settings")}
      title={t("dashboard.about")}
      subtitle={t("dashboard.about.detail")}
      rows={rows}
      onBack={back}
      top={
        <>
          <div className="x1-about">
            <div>
              <b>{t("dashboard.about.heading", { version: native.appVersion || "—" })}</b>
              <span>{t("dashboard.about.build", { build: native.appBuild || t("dashboard.about.unknownBuild") })}</span>
            </div>
          </div>
          <SupportCard />
        </>
      }
    />
  );
}
