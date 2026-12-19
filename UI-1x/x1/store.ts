import { create } from "zustand";
import type { ReactNode } from "react";
import type { RecentTitle } from "@bridge/native";

/* ==========================================================================
   The Xbox One-style dashboard's own state.

   Navigation is state, not URLs: every screen is a value in this store, and
   Back walks a real history. The Guide, dialogs and toasts are overlays on
   top of whichever screen is open. Native state still comes from native.ts;
   nothing here duplicates a game, a profile or a setting.
   ========================================================================== */

export type X1Route =
  | "home"
  | "library"
  | "settings"
  | "display"
  | "audio"
  | "cpu"
  | "controller"
  | "profiles"
  | "system"
  | "advanced"
  | "folders"
  | "notifications"
  | "sponsors"
  | "updates"
  | "about"
  | "achievements"
  | "installed-content"
  | "game";

export type X1GuideTab =
  | "home"
  | "library"
  | "people"
  | "controllers"
  | "audio"
  | "settings"
  | "power";

export type X1Sort = "recent" | "leastRecent" | "alpha" | "alphaReverse";
export type X1View = "grid" | "list";

export type X1Toast = {
  id: number;
  title: string;
  detail?: string;
};

type X1Store = {
  route: X1Route;
  /** Where Back goes, most recent last. */
  history: X1Route[];
  /** The screen we came from, kept across Back so a hub can restore it. */
  lastRoute: X1Route | null;
  guideOpen: boolean;
  guideTab: X1GuideTab;
  /** The game Home is showing: the last one focused, or what is running. */
  spotlight: RecentTitle | null;
  /** A game waiting for "close the running one?" confirmation. */
  pending: RecentTitle | null;
  /** The profile the Guide asked Profiles to show. */
  profileXuid: string | null;
  /** Optional title/profile filters when opening the achievements screen. */
  achievementsTitleId: string | null;
  achievementsProfileXuid: string | null;
  /** The game whose per-title settings are open. */
  gameSettings: RecentTitle | null;
  /** A concrete settings row an overlay asked a settings page to reveal. */
  settingsFocus: { route: X1Route; rowId: string; nonce: number } | null;
  query: string;
  sort: X1Sort;
  view: X1View;
  /** A modal owned by any screen; rendered above everything. */
  dialog: ReactNode | null;
  toast: X1Toast | null;
  /** The Controller screen is listening for a keyboard key. */
  keyboardCapture: boolean;

  navigate: (route: X1Route, options?: { replace?: boolean }) => void;
  back: () => void;
  openGuide: (tab?: X1GuideTab) => void;
  closeGuide: () => void;
  setGuideTab: (tab: X1GuideTab) => void;
  setSpotlight: (game: RecentTitle | null) => void;
  setPending: (game: RecentTitle | null) => void;
  setProfileXuid: (xuid: string | null) => void;
  setAchievementsFocus: (titleId: string | null, profileXuid?: string | null) => void;
  clearAchievementsFocus: () => void;
  openGameSettings: (game: RecentTitle) => void;
  focusSetting: (route: X1Route, rowId: string) => void;
  clearSettingsFocus: () => void;
  setQuery: (query: string) => void;
  setSort: (sort: X1Sort) => void;
  setView: (view: X1View) => void;
  setDialog: (dialog: ReactNode | null) => void;
  closeDialog: () => void;
  setKeyboardCapture: (capturing: boolean) => void;
  showToast: (title: string, detail?: string) => void;
  dismissToast: (id?: number) => void;
  /** A fresh dashboard when the shell opens. */
  reset: () => void;
};

const initial = {
  route: "home" as X1Route,
  history: [] as X1Route[],
  lastRoute: null as X1Route | null,
  guideOpen: false,
  guideTab: "home" as X1GuideTab,
  spotlight: null as RecentTitle | null,
  pending: null as RecentTitle | null,
  profileXuid: null as string | null,
  achievementsTitleId: null as string | null,
  achievementsProfileXuid: null as string | null,
  gameSettings: null as RecentTitle | null,
  settingsFocus: null as X1Store["settingsFocus"],
  query: "",
  sort: "recent" as X1Sort,
  view: "grid" as X1View,
  dialog: null as ReactNode | null,
  toast: null as X1Toast | null,
  keyboardCapture: false
};

export const useX1 = create<X1Store>((set, get) => ({
  ...initial,

  navigate: (route, options) =>
    set((state) =>
      state.route === route
        ? { route, guideOpen: false, dialog: null }
        : {
            route,
            lastRoute: state.route,
            history: options?.replace ? state.history : [...state.history, state.route],
            guideOpen: false,
            dialog: null
          }
    ),
  back: () =>
    set((state) => {
      const history = [...state.history];
      const route = history.pop() ?? "home";
      return {
        route,
        lastRoute: state.route,
        history,
        guideOpen: false,
        dialog: null,
        achievementsTitleId: null,
        achievementsProfileXuid: null
      };
    }),
  openGuide: (tab = "home") => set({ guideOpen: true, guideTab: tab }),
  closeGuide: () => set({ guideOpen: false }),
  setGuideTab: (guideTab) => set({ guideTab }),
  setSpotlight: (spotlight) => set({ spotlight }),
  setPending: (pending) => set({ pending }),
  setProfileXuid: (profileXuid) => set({ profileXuid }),
  setAchievementsFocus: (achievementsTitleId, achievementsProfileXuid = null) =>
    set({ achievementsTitleId, achievementsProfileXuid }),
  clearAchievementsFocus: () =>
    set({ achievementsTitleId: null, achievementsProfileXuid: null }),
  openGameSettings: (game) =>
    set((state) => ({
      gameSettings: game,
      route: "game",
      lastRoute: state.route,
      history: state.route === "game" ? state.history : [...state.history, state.route],
      guideOpen: false,
      dialog: null
    })),
  focusSetting: (route, rowId) =>
    set({ settingsFocus: { route, rowId, nonce: Date.now() + Math.random() } }),
  clearSettingsFocus: () => set({ settingsFocus: null }),
  setQuery: (query) => set({ query }),
  setSort: (sort) => set({ sort }),
  setView: (view) => set({ view }),
  setDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: null }),
  setKeyboardCapture: (capturing) => set({ keyboardCapture: capturing }),
  showToast: (title, detail) => {
    const toast = { id: Date.now(), title, detail };
    set({ toast });
    window.setTimeout(() => {
      if (get().toast?.id === toast.id) set({ toast: null });
    }, 4200);
  },
  dismissToast: (id) =>
    set((state) => (id === undefined || state.toast?.id === id ? { toast: null } : state)),
  reset: () => set(initial)
}));
