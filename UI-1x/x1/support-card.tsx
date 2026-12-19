import { useId } from "react";
import { useNative, type BuildChannel } from "@bridge/native";
import { t, type MessageKey } from "@app/i18n";

/* ==========================================================================
   Support card, shared by Settings and About XenNative.
   Release builds invite support; development builds thank testers. When an
   active sponsor account is verified, the thank-you card is shown instead.
   ========================================================================== */

const ISSUES_URL = "https://github.com/YanxReal/XenNative/issues";
const SPONSORS_URL = "https://github.com/sponsors/YanxReal";
const PATREON_URL = "https://www.patreon.com/YanxReal";
const DISCORD_URL = "https://discord.gg/Mzn8PTGrgx";

type SupportLink = {
  href: string;
  key: MessageKey;
  primary?: boolean;
};

type SupportCopy = {
  eyebrow: MessageKey;
  title: MessageKey;
  detail: MessageKey;
  note: MessageKey;
  links: SupportLink[];
};

const SUPPORT_COPY: Record<BuildChannel, SupportCopy> = {
  release: {
    eyebrow: "about.support.eyebrow",
    title: "about.support.title",
    detail: "about.support.detail",
    note: "about.support.note",
    links: [
      { href: SPONSORS_URL, key: "about.support.github", primary: true },
      { href: PATREON_URL, key: "about.support.patreon" },
      { href: DISCORD_URL, key: "about.support.discord" }
    ]
  },
  development: {
    eyebrow: "about.support.dev.eyebrow",
    title: "about.support.dev.title",
    detail: "about.support.dev.detail",
    note: "about.support.dev.note",
    links: [
      { href: ISSUES_URL, key: "about.support.dev.issues", primary: true },
      { href: SPONSORS_URL, key: "about.support.github" },
      { href: DISCORD_URL, key: "about.support.discord" }
    ]
  },
  sponsor: {
    eyebrow: "about.support.sponsor.eyebrow",
    title: "about.support.sponsor.title",
    detail: "about.support.sponsor.detail",
    note: "about.support.sponsor.note",
    links: []
  }
};

export function SupportCard() {
  const titleId = useId();
  const native = useNative();
  const channel = native.sponsor.active
    ? "sponsor"
    : native.buildChannel in SUPPORT_COPY
      ? native.buildChannel
      : "release";
  const copy = SUPPORT_COPY[channel];
  return (
    <section
      className="x1-support"
      data-channel={channel}
      aria-labelledby={titleId}
    >
      <div className="x1-support-copy">
        <p className="x1-eyebrow">{t(copy.eyebrow)}</p>
        <h2 id={titleId}>{t(copy.title)}</h2>
        <p>{t(copy.detail)}</p>
        <p className="x1-support-note">{t(copy.note)}</p>
      </div>
      {copy.links.length > 0 ? (
        <div className="x1-about-links">
          {copy.links.map((link) => (
            <a
              key={link.key}
              className={`x1-btn x1-focusable${link.primary ? " x1-btn--green" : ""}`}
              data-x1-focus
              href={link.href}
              target="_blank"
              rel="noreferrer"
            >
              {t(link.key)}
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}
