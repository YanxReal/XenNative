import { t } from "@app/i18n";
import { useX1, type X1Route } from "./store";
import { SupportCard } from "./support-card";
import {
  IconChevron,
  IconClock,
  IconController,
  IconCpu,
  IconFolder,
  IconPeople,
  IconBell,
  IconHeart,
  IconInfo,
  IconRefresh,
  IconSettings,
  IconUser
} from "./icons";

/* ==========================================================================
   The Settings hub: every category is a new screen reached through the
   Zustand store.
   ========================================================================== */

type Card = {
  route: X1Route;
  icon: React.ReactNode;
  title: string;
  detail: string;
};

export function SettingsHub() {
  const navigate = useX1((store) => store.navigate);
  const lastRoute = useX1((store) => store.lastRoute);
  const cards = ([
    {
      route: "display",
      icon: <IconSettings size={21} />,
      title: t("x1.settings.display"),
      detail: t("x1.settings.displayDetail")
    },
    {
      route: "cpu",
      icon: <IconCpu size={21} />,
      title: t("x1.settings.cpu"),
      detail: t("x1.settings.cpuDetail")
    },
    {
      route: "controller",
      icon: <IconController size={21} />,
      title: t("x1.settings.devices"),
      detail: t("x1.settings.devicesDetail")
    },
    {
      route: "profiles",
      icon: <IconUser size={21} />,
      title: t("x1.settings.account"),
      detail: t("x1.settings.accountDetail")
    },
    {
      route: "system",
      icon: <IconClock size={21} />,
      title: t("x1.settings.system"),
      detail: t("x1.settings.systemDetail")
    },
    {
      route: "folders",
      icon: <IconFolder size={21} />,
      title: t("home.gameFolders"),
      detail: t("home.gameFolders.detail")
    },
    {
      route: "notifications",
      icon: <IconBell size={21} />,
      title: t("dashboard.notifications"),
      detail: t("dashboard.notifications.detail")
    },
    {
      route: "sponsors",
      icon: <IconHeart size={21} />,
      title: t("sponsor.title"),
      detail: t("sponsor.detail")
    },
    {
      route: "updates",
      icon: <IconRefresh size={21} />,
      title: t("dashboard.update"),
      detail: t("dashboard.update.detail")
    },
    {
      route: "about",
      icon: <IconInfo size={21} />,
      title: t("dashboard.about"),
      detail: t("dashboard.about.detail")
    }
  ] satisfies Card[]);
  const initialRoute =
    lastRoute === "audio" ? "display" : lastRoute === "advanced" ? "cpu" : lastRoute;
  const initialCard = cards.some((card) => card.route === initialRoute)
    ? initialRoute
    : cards[0]?.route;

  return (
    <>
      <h1 className="x1-page-title">{t("x1.settings.title")}</h1>

      <div className="x1-hub-support">
        <SupportCard />
      </div>

      <div className="x1-settings-grid">
        {cards.map((card) => (
          <button
            key={card.route}
            type="button"
            className="x1-setting-card x1-focusable"
            data-x1-focus
            data-x1-route={card.route}
            data-x1-initial={card.route === initialCard ? "true" : undefined}
            onClick={() => navigate(card.route)}
          >
            {card.icon}
            <b>{card.title}</b>
            <small>{card.detail}</small>
            <span className="x1-chev">
              <IconChevron size={17} />
            </span>
          </button>
        ))}
      </div>

    </>
  );
}
