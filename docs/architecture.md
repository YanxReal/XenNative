# Architecture

XenNative is a macOS application built around the Xenia Canary emulator. This
page describes the main pieces and how they fit together for maintainers; for
player-facing behaviour, see the [user guide](user_guide.md).

## Lineage

XenNative is a macOS fork of [Xenia Canary](https://github.com/xenia-canary/xenia-canary),
with selected fixes from [Xenia Edge](https://github.com/has207/xenia-edge) and
a native Mac front end. The emulator core, CPU, kernel, VFS and GPU
translation layers come from that shared heritage, while the app shell,
dashboard and Apple silicon packaging live here.

## Process and layers

```text
┌──────────────────────────────────────────────────────────────┐
│ XenNative.app                                                │
│  ├─ EmulatorWindow        window, menus, game library        │
│  ├─ Dashboard WKWebView   dashboard, settings, profiles      │
│  │    └─ React app in src/xenia/app/blades_ui                │
│  │         ├─ screens: UI-1x/x1 and controller/              │
│  │         └─ bridge: bridge/native.ts                       │
│  ├─ Metal renderer        src/xenia/gpu/metal                │
│  └─ Emulator core         CPU, kernel, VFS, APU, HID         │
│       └─ Xenia Canary source in src/xenia                    │
└──────────────────────────────────────────────────────────────┘
```

The native app owns the window, menus and emulator. The dashboard is a
WKWebView layered over the game; while it is open the game pauses (controlled
by `dashboard_freezes_game`). Native code publishes a single state object to
the page, and the page sends operations back. The contract lives in
`src/xenia/app/blades_model.cc` and `bridge/native.ts`.

## Data model

The default data root is `~/XenNative`. When another location is chosen, the
app remembers it in `~/XenNative/.data-folder` so it can find that folder
before settings are loaded. On startup the app:

1. Resolves the data root. An explicit `--storage_root` or portable mode wins;
   otherwise the app follows `~/XenNative/.data-folder` when it points to a
   valid absolute folder, falling back to `~/XenNative`.
2. Creates the root and the subfolders it needs (`saves`, `screenshots`,
   `logs`, `content`, `config`, `patches`, caches, `games`, and the rest).
3. Points save, screenshot, content, cache, patch, log and controller-mapping
   paths at that root (`gamecontrollerdb.txt` lives at the root).
4. Adds `<root>/games` to the game library as the default folder, listed first.

Saves, installed content and the host cache always live under the data root.
They are not independent settings and cannot be redirected elsewhere; moving
any of them means moving the data root. Changing the root is an explicit
operation:

```text
choose destination
  → copy the whole tree (CopyStorageFolder)
  → record the new location in ~/XenNative/.data-folder
  → remove the old tree, keeping ~/XenNative/.data-folder if the old root is the default
  → relaunch
```

There is no automatic migration on first launch. Older data under
`~/Library/Application Support/XenNative` or `~/Documents/XenNative` is not
copied.

## Dashboard and shared UI

The dashboard host is a React 19 + TypeScript 7 + Vite 8 + Tailwind CSS 4
app in `src/xenia/app/blades_ui`, built and checked with pnpm 12 (Node 22.18+).
`package.json` pins `packageManager`, and `pnpm-lock.yaml` plus
`pnpm-workspace.yaml` are checked in. Its built output in `dist/` is checked
in and embedded in the app. The native build copies `dist/` beside the binary as
`blades/`, and the packager puts it in `Contents/Resources/blades/`. The
native menu and dialog strings generated under `src/xenia/app/localization/`
are copied next to the binary as `<code>.lproj` folders (and into
`Contents/Resources/` in the app bundle).

- `UI-1x/x1/` holds the Xbox One-style shell and screens, imported through
  `@ui-1x/x1/...`.
- `bridge/native.ts` defines the typed native bridge, imported through
  `@bridge/native`.
- `controller/` holds the Controller screen (Controller Lab), imported through
  `@controller/...`: the 3D pad, button mapping and advanced input settings.
- `design/` contains the visual tokens (`design/tokens.json`) and assets;
  `tools/design/generate.mjs` turns the tokens into
  `src/xenia/app/blades_ui/src/styles/design-tokens.css`.
- `src/xenia/app/blades_ui/src/ui/preferences.ts` stores dashboard preferences
  (language, theme, colour vision, motion, background, sound).
- `UI-1x/x1/support-card.tsx` adapts its copy to `NativeState.buildChannel`
  (`release` asks for support; `development` thanks testers) and switches to
  the sponsor thank-you card when `NativeState.sponsor.active` is true after
  GitHub Sponsors or Patreon verification.
- User-visible text goes through `t()` and the catalogs in
  `src/xenia/app/blades_ui/src/i18n/`.

`make frontend` runs `tsc --noEmit`, builds the dashboard with Vite and
regenerates the native menu strings. `make tokens` (or
`pnpm --dir src/xenia/app/blades_ui run gen:design`) regenerates the token
CSS. `make check` verifies that `dist/`, `src/xenia/app/localization/` and
`design-tokens.css` match their sources.

## Build and packaging

- CMake + Ninja Multi-Config on macOS, targeting Apple silicon (`arm64`) only
  with macOS 15+ as the minimum version. `CMakePresets.json`'s `default` preset
  sets `CMAKE_OSX_ARCHITECTURES=arm64` and configures the Metal renderer; CMake
  rejects any other architecture.
- `make build` (or the direct CMake commands in `docs/building.md`) produces
  `build/bin/macOS/<Config>/XenNative`. The version header `build/version.h`
  is generated from Git tags by `tools/build/generate_version_header.py`,
  both during CMake configure and before `make build`.
- `tools/build/package_mac.sh` assembles `build/dist/XenNative.app` and
  `build/dist/XenNative.dmg`. It bundles and thins the native-Metal helpers
  (dxilconv and Metal Shader Converter), verifies every shipping binary is
  `arm64` and compatible with the 15.0 deployment target, then signs the
  result. `--channel` sets `XNBuildChannel` in `Info.plist`; development
  packages use the public
  pre-release icon and release packages use `xennative.icns`, with `--icon`
  overriding either. `make package` and `make release` sign ad-hoc by default;
  `NOTARIZE=1` with `.env` credentials selects Developer ID signing and
  notarization. Release builds bundle Sparkle and point at the GitHub Releases
  appcast (`releases/latest/download/appcast.xml`); development builds bundle
  Sparkle and point at the dev-channel prerelease feed
  (`releases/download/dev-channel/appcast.xml`). Both feeds are signed with the
  same EdDSA keypair. Every bundle carries the encrypted sponsor icon
  (`xennative-sponsor.pak`); `src/xenia/ui/sponsor_mac.mm` verifies optional
  GitHub Sponsors (device flow plus GraphQL) or Patreon (OAuth 2.0 PKCE plus
  the v2 identity API) accounts, stores sessions encrypted, and decrypts
  the icon in memory to switch the app and Finder icons plus the support card.
  Updates live in Settings → Updates: Sparkle asks its delegate for the feed
  on each check, so the `update_channel` setting switches between the stable
  and dev-channel appcasts at runtime (defaulting to stable for release builds
  and development for pre-releases). `tools/build/sparkle_appcast.sh` signs the
  appcast with the EdDSA key in the login keychain (`sparkle_public_ed_key.txt`
  holds the public half).
- `.github/workflows/release.yml` is manual `workflow_dispatch` with a
  release tag (`xennative-*`) on GitHub's arm64 `macos-15` runner; it appends
  the Sponsors section from `sponsors.md`, signs the appcast with the
  `SPARKLE_ED_KEY` secret and uploads DMG, checksum and `appcast.xml` to the
  GitHub Release.
- `.github/workflows/dev-release.yml` is a manual `workflow_dispatch` from
  `main`; it publishes public `dev-*` pre-releases with generated notes and
  Sponsors section, and refreshes the rolling `dev-channel` prerelease's
  signed appcast for development automatic updates.
- `make relocate` runs `tools/build/relocate_build_tree.sh` to rewrite build
  tree paths after the checkout is moved or renamed, including nested
  dependency build trees.

The `Makefile` wraps the everyday commands; full commands and options are in
[Building XenNative](building.md) and [Releasing XenNative](releasing.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `src/xenia/app/` | macOS app shell, data roots, game library, dashboard host |
| `src/xenia/app/blades_ui/` | React/TypeScript dashboard host and its tests |
| `src/xenia/app/localization/` | Generated native menu and dialog strings |
| `src/xenia/gpu/metal/` | Metal renderer |
| `src/xenia/ui/` | Windowing and macOS window |
| `src/xenia/kernel/` | Xbox 360 kernel, XAM and XeCrypt |
| `src/xenia/vfs/` | Virtual file system and content containers |
| `bridge/` | Typed state/message contract between native code and the dashboard |
| `UI-1x/` | Dashboard shell and screens (`@ui-1x`) |
| `controller/` | Controller screen: 3D pad, mapping and input settings (`@controller`) |
| `design/` | Design tokens (`tokens.json`) and assets |
| `docs/game_configs/`, `docs/game_patches/` | Build inputs copied into the app |
| `docs/acknowledgements/` | Licence texts shown in the app |
| `docs/releases/` | Release notes, one file per published version |
| `tools/build/` | Build helpers, packaging, icons and version header |
| `tools/design/` | Design token generator |
| `tools/diagnostics/` | Issue-report collector |
| `tools/docs/` | Documentation link checker |

## Design constraints

- **macOS on Apple silicon first, source portable.** Do not add new platform
  build targets; keep shared code close enough to Xenia Canary that fixes can
  travel upstream.
- **No per-game special cases in the UI.** Game-specific work belongs in patch
  and config files (`docs/game_patches/`, `docs/game_configs/`), not in the
  dashboard.
- **The dashboard is a view.** Emulator state and decisions stay in native
  code; the page renders state and sends explicit operations.
- **Generated files are part of the change.** `dist/`, the localization
  strings and
  `src/xenia/app/blades_ui/src/styles/design-tokens.css` are generated;
  regenerate and commit them with the source that changed them.
  `docs/game_configs/`, `docs/game_patches/` and `docs/acknowledgements/` are
  build inputs.
