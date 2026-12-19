# XenNative dashboard

This is the app's front end: an Xbox One-style dashboard built with React,
Vite and Tailwind.

Open it over a game with a tap of the controller's Guide button, F6 (both
configurable under System), ⌘, (the application menu's Settings…), or through
the View, Controller and Console menus. While the dashboard is open, the game
is frozen and muted (`dashboard_freezes_game`).

## Screens

The top bar has three places:

- **Home** — the last game played, titles to jump back into, and Play.
- **My games** — every game in the library, search, sort, card/list views,
  game folders, installed content and per-game settings.
- **Settings** — Display & sound, CPU & compatibility, Controllers & input,
  Profiles & account, System & storage, Game folders, Notifications and
  About XenNative.

Clicking a settings row with the mouse selects it and shows its description,
control and action button. The action runs from that button, or with A/Enter
on a controller or keyboard; selecting a row never opens Finder, a folder
picker or a download by itself.

The **Guide** (Guide button, G) opens a panel with Home, Library, People,
Controllers, Audio, Settings and Power. It is the fastest way to check what is
connected, resume a game, or adjust the volume.

Navigation uses a Zustand store (`UI-1x/x1/store.ts`), not URLs. Back steps
through a real history, and the Guide, dialogs and toasts are overlays on top
of the current screen. Keyboard, mouse and controller all drive the same focus
graph.

## Library and folders

`My games` lists every title found in the game folders, including icons,
achievements and gamerscore from the signed-in profile. The four sort orders
and the card/list switch are kept in local storage.

`Settings → Game folders` adds and removes folders and rescans them. The data
folder's `games` folder is always present, always first, and cannot be
removed. Folders are scanned by `../game_library.{h,cc}`; the folder list is
stored in `<storage_root>/game_folders.toml`, and the scan cache in
`game_index.toml`. `blades_model.cc` combines that scan with the play history
(`recent.toml`) into the state the page sees.

Selecting a game opens its per-title settings: the console video mode and any
cvar overrides for that title. `Install content` opens the content installer;
`Open a game` starts a disc image or unpacked game directly.

## Controller and keyboard

Every controller button maps to a key the shell already understands
(`src/ui/gamepad.ts`): d-pad/stick to arrows, A/B/X/Y to letters, LB/RB to
PageUp/PageDown, Guide/Start to G, and Back/View to B. The same path works in
the browser through the Gamepad API and inside the app through the native
controller forwarder.

The pad legend shows A Select, B Back, Y Theme, D-pad Navigate, LB/RB Tabs
and Guide. Y flips day/night and remembers the preference, as in the earlier
Blades dashboard.

## Checks and tests

On macOS/Linux the dashboard uses pnpm 12 (pinned by `packageManager` in
`package.json`, with `pnpm-lock.yaml` and `pnpm-workspace.yaml` checked in).
Run these before committing a change to the page (`dist/` is checked in and is
what the app ships):

| Command | What it does |
|---|---|
| `pnpm run build` | Type-checks, builds `dist/`, and writes the native menu strings. |
| `pnpm run check` | Fails when `src/mock-cvars.json` no longer matches the emulator's `DEFINE_*` settings (fix: `pnpm run gen:cvars`), when `design-tokens.css` is stale (fix: `pnpm run gen:design` or `make tokens`), when the page does not type-check, when the dashboard text fails its checks, when `dist/` differs from what the sources build, or when the app's menu and dialog text (`../localization/`) is stale (fix: `pnpm run build`). |
| `pnpm test` | Runs the unit tests (`tests/*.test.mjs`), then the browser tests: `tests/x1-nav.mjs` (focus, navigation, Guide, dialogs, folders, library), `tests/mapping-lab.mjs` (device assignment and input capture) and `tests/x1-contrast.mjs` (text contrast in every theme and language). |

From the repository root, `make frontend`, `make check` and `make test` wrap
the build and test commands above.

The tests run the page against the mock in a headless Chromium browser
(Chrome, Chromium, Helium, Brave or Edge, or `BLADES_BROWSER`) with the clock
frozen and reduced motion on. Node 22.18 or later and pnpm 12 or later are required.

Setting names are checked at compile time: `CvarName` (`bridge/native.ts`) is
derived from the keys of `mock-cvars.json`, so a name the emulator does not
define is a type error. The state the app sends is checked once at runtime
against `NativeState`; a mismatch is logged as a "Blades page:" line in the
app log (the name is historical; the page is this dashboard).
`XE_BLADES_STATE_DUMP=<file>` makes the app write each state it sends to that
file, useful for comparing two builds or capturing real state.

Styles live in `src/styles/`: `design-tokens.css` (generated from
`design/tokens.json`), `tokens.css` (colours and fonts), `x1.css` (the shell,
screens, rows and controls) and `series-x.css` (the surface and motion layer).
They are imported by `src/globals.css`; only the base layer and the
reduced-motion overrides in `globals.css` sit outside Tailwind's layers.

## Languages

The dashboard and the app's own menus are available in English and 16
translations: Danish, German, Spanish, French, Italian, Japanese, Korean,
Dutch, Norwegian Bokmål, Polish, Brazilian Portuguese, Russian, Finnish,
Swedish, Simplified Chinese and Traditional Chinese. For translating or
correcting a language, see [docs/translating.md](../../../../docs/translating.md).
Russian was contributed by foxsetDev (public PR #4); the other translations
are machine-assisted and await review by native speakers. Game content and the
emulated console's own language (Settings → System → Language and region) are
separate from the dashboard's language, and changing one never changes the
other.

- **The text.** `src/i18n/en.ts` holds every message in English, keyed as
  `"area.thing"`, and is the single source for every language. Messages use
  `{name}` placeholders and ICU plurals (for example
  `{count, plural, one {# game} other {# games}}`, in `src/i18n/format.ts`).
  `MessageKey` types every key, so a key that does not exist fails the build.
- **A translation** is one file, `src/i18n/catalogs/<code>.ts` (codes are
  listed in `src/i18n/locales.ts`), exporting every message:
  `export default { "legend.back": "…" } satisfies Catalog`. It is picked up
  without extra wiring and appears under Settings → System → Dashboard
  language, named in its own language.
- **The app's menus** (the menu bar, About, alert titles, open-panel titles)
  are the `native.*` messages in the same files. `pnpm run build` writes them
  as `../localization/<code>.lproj/Localizable.strings`
  (`tools/native-strings.mjs`), keyed by the English text, which native code
  looks up with `NSLocalizedString`. `package_mac.sh` copies them into
  `Contents/Resources`, and the CMake build copies them beside the binary.
  They follow the Mac's language, as every Mac app's menus do, rather than
  the dashboard language.
- **Which language.** Dashboard language defaults to Same as my Mac: the first
  of the Mac's preferred languages (reported by the app through `NSLocale`)
  that has a translation, with a regional variant reading its language's
  catalog (`pt-BR` reads `pt`, `fr-CA` reads `fr`, `es-MX` reads `es`), else
  English. Taiwan, Hong Kong and Macau, and any `zh-Hant` tag, read Traditional
  Chinese; other Chinese reads Simplified. Every Portuguese reads the
  Brazilian catalog (`pt-BR`, written as Apple's `pt.lproj` for the menus).
  Norwegian of any kind reads Bokmål.
- **Numbers, dates, times and lists** go through Intl in the active language
  (`formatNumber`, `formatPercent`, `formatDate`, `formatTime`, `formatList`
  in `src/i18n/index.ts`; `t()` formats its numbers the same way), using the
  Mac's regional variant when it has one.
- **Fonts.** Selawik and Michroma cover Latin only; other scripts fall back to
  the Mac's faces, named explicitly for Japanese (Hiragino Sans), Korean
  (Apple SD Gothic Neo) and Chinese (PingFang SC, PingFang TC) in
  `globals.css`. Korean breaks lines between words, while Chinese and Japanese
  break between characters.
- **Checks** (`pnpm run check`, `tools/i18n.mjs`): every English key is used (a
  `native.*` key by native code); every translation has all of English's keys
  and no others, keeps each message's placeholders, and gives each plural its
  own language's categories (Intl.PluralRules); the generated `.strings` match
  the catalogs; and hard-coded English written directly in a `.tsx` instead of
  through `t()` never grows. `tools/i18n-baseline.json` stores each file's
  count of such text. Convert a file, then run `pnpm run i18n:baseline` to lock
  the lower count in. `pnpm run i18n` prints the report with each language's
  coverage.
- **Tests**: `tests/i18n.test.mjs` checks language matching, plurals,
  placeholders, every catalog's completeness, the `.strings` formats and the
  scanner. The UI tests switch to the pseudo-locale (`en-XA`, development only)
  where every word is accented, so untranslated text stands out.

## Sounds are downloaded, not shipped

The dashboard's sounds belong to Microsoft, so neither the repository nor the
app carries them. On first launch the app asks before downloading a fan-made
pack ("Xbox 360 Blades" by squabbled, published on DeckThemes), along with the
official gamer-picture library. The dialog follows both downloads while they
run, and Settings → Notifications offers them again later if skipped. The app
fetches the zip, checks it against a pinned SHA-256, and unpacks the six sounds
it uses into `<storage_root>/dashboard_sounds` (`dashboard_sounds_mac.mm`,
which also holds the by-ear mapping from the pack's Steam Deck names). Until
the pack is installed, the dashboard is silent. For `pnpm run dev`, copy those
files into `public/dash-sounds/`, which is git-ignored.

The shell plays focus, select, back, screen-change, theme-toggle and toast
sounds through `src/ui/sound.ts`; in the app those are native `NSSound` voices
rather than Web Audio, so they follow the system audio session.

## How it fits together

| Piece | Where |
|---|---|
| The page (React, Vite, Tailwind) | `src/` here, built into `dist/` |
| Hosting it over the game (WKWebView, URL scheme, controller forwarding) | `../blades_overlay_mac.{h,mm}` |
| The state it shows and the changes it makes | `../blades_model.{h,cc}` |
| Opening, closing, the system-UI pause | `EmulatorWindow::ShowPreferences` and friends |

The app serves `dist/` from its own `xenia-blades://` scheme (copied beside the
binary as `blades/` by the build, and into `Contents/Resources/blades` by
`tools/build/package_mac.sh`), so absolute paths like `/fonts/...` work as they
do on the web.

The app pushes its whole state as one JSON object (`NativeState` in
`bridge/native.ts`): every config setting with its type, value and default,
the running and selected renderer, the controllers with their bindings and
hotkeys, the game library, profiles, the data folder, updates and the
dashboard-sound download. The page sends small operations back
(`NativeMessage`): set a cvar, choose a folder, sign in a profile, launch a
game, open the Guide, play a sound, and so on. Nothing in the page owns a
setting; it renders the state and asks the app to change it.
