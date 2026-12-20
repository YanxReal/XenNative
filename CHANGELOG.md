# Changelog

All notable changes to XenNative are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). Release tags use
`xennative-<version>`; the build number is the commit date in UTC
(`YYYYMMDDHHMM`).

## [1.0.1] - 2026-12-19

Patch release for controller button mappings.

### Fixed

- Controller button mappings are now saved in `gamecontrollerdb.txt` inside the
  XenNative data folder (`~/XenNative` by default, or the selected custom data
  folder) instead of inside `XenNative.app`, so they survive app updates,
  reinstalls, read-only bundles and data-folder moves. A mapping file left by
  an earlier build next to the executable is migrated automatically on first
  launch, and **Reset to default** still removes a saved override.
- Controller navigation now brings the XenNative window and dashboard web view
  forward on button press. Controller input could previously move the selection
  while another app was active, leaving the focus ring invisible because WebKit
  only paints `:focus` once the window is active again.

See [docs/releases/1.0.1.md](docs/releases/1.0.1.md) for the release notes.

## [1.0.0] - 2026-12-19

First public release of XenNative for Apple silicon Macs.

### Added

- Native Metal renderer with internal resolution scaling from 1x to 3x,
  Bilinear, AMD CAS, AMD FSR 1.0 and Apple MetalFX upscaling, FXAA, uncapped
  game limits, performance-core scheduling and per-game shader caches.
- Xbox-style dashboard with Home, My games, game folders, per-game settings,
  profiles and gamer pictures, 17 interface languages, colour-vision
  palettes, dashboard sounds and a support card for GitHub Sponsors,
  Patreon and the Yanx Studio Discord.
- Controller screen with a 3D Xbox 360 pad, button remapping, per-player
  device assignment, vibration, stick dead zones and keyboard play.
- System Link networking between Macs on a local network, USB and Mac
  microphone capture, and audio output, microphone and channel selectors.
- Single `~/XenNative` data folder with copy-to-move relocation, F12
  screenshots, logs, built-in per-title configurations and bundled game
  patches.
- A first-launch dialog that offers the optional dashboard sounds and Xbox
  360 gamer-picture library downloads.
- A voluntary support card in **Settings** and **About XenNative** with GitHub
  Sponsors and Patreon links plus a subtle Yanx Studio Discord invite. One
  public build serves everyone; optional sponsor accounts signed in from
  **Settings → Sponsors** with GitHub Sponsors or Patreon unlock an alternate
  app icon and switch the support card to a thank-you card at runtime.
  Development builds thank testers, with tailored messages in all 17
  interface languages.
- Packaging options for the build channel (`--channel`) and an alternate app
  icon (`--icon`), stored in the bundle's `Info.plist`.
- Discord Rich Presence built on the official **Discord Social SDK 1.11.25943**
  (direct Rich Presence), showing XenNative with Dashboard and in-game
  details/state text, UTF-8 safe title truncation at Discord's 128-byte field
  limit, and **Website** and **GitHub** profile buttons.
- Automatic updates through Sparkle: release builds follow the stable feed
  from the latest GitHub release (`releases/latest/download/appcast.xml`) and
  development builds follow the dev-channel feed
  (`releases/download/dev-channel/appcast.xml`); **Settings → Updates** selects
  the schedule, a per-install update channel and manual checks, and the
  dashboard asks when to check on first launch. Nothing installs without
  asking.
- GitHub Actions release workflow (`.github/workflows/release.yml`): run
  manually (`workflow_dispatch`) with a `xennative-<version>` tag to build the
  arm64 app on GitHub, package the DMG with Sparkle, sign the appcast using
  the `SPARKLE_ED_KEY` repository secret and publish the release assets. A
  companion manual `dev-release.yml` workflow publishes development
  pre-releases and refreshes the rolling dev-channel feed.

### Changed

- Dashboard tooling uses **pnpm 12** with `pnpm-lock.yaml` and
  `pnpm-workspace.yaml`, and the dashboard dependencies were updated to their
  latest stable versions (React 19.3.1, Vite 8.4.4, TypeScript 7.1.2,
  Tailwind CSS 4.3.5 and related tooling).
- The build is Apple silicon (`arm64`) only. The CMake preset enables Metal
  for arm64, multi-architecture targets are gone, and packaging verifies that
  every bundled binary is arm64 and targets macOS 15 or later.
- Replaced the deprecated `discord-rpc` presence library with the official
  Discord Social SDK (`discordpp`); packaging bundles and thins
  `libdiscord_partner_sdk.dylib`, and release/development workflows fetch the
  SDK during the build and verify the bundled runtime.
- The app opens on Home at launch instead of jumping to Profiles when no
  profile exists.
- Global and per-game settings distinguish live changes from settings that
  need a restart, showing the restart notice or restarting the game or app
  when required.
- The public source tree is organised into `UI-1x/` screens, the `bridge/`
  native contract, the `controller/` screen, `design/` tokens and assets,
  and `tools/design/` for token generation.
- The app bundle, executable, config file (`XenNative.config.toml`), data
  root (`~/XenNative`), icon artwork, dashboard branding and release tags are
  unified under the XenNative name.
- The macOS About panel, `Credits.rtf` and acknowledgements credit YanxReal
  and the upstream Xenia, Xenia Canary, Xenia Edge and macXenos projects.

### Fixed

- Title-specific graphics, audio and stability fixes across the compatibility
  list, including Grand Theft Auto V at 2x and 3x, Forza Motorsport 4,
  Tekken Tag Tournament 2, Far Cry 3, Need for Speed: The Run, Army of Two:
  The Devil's Cartel, LEGO Marvel Super Heroes and OutRun Online Arcade.
- Restored colour-vision palette variables so focus rings and text selections
  remain visible in light mode, kept the Home hero focus ring readable against
  the dark artwork, and updated Guide navigation (Right/Left between rail and
  content pane, LB/RB for tabs, matching footer legend) with regression tests.

See [docs/releases/1.0.0.md](docs/releases/1.0.0.md) for the full release
notes.
