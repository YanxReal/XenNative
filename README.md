<p align="center">
  <img height="180" src="assets/mac-icon/xennative_icon_1024.png" alt="XenNative icon" />
</p>

<h1 align="center">XenNative</h1>

<p align="center"><strong>An Xbox 360 emulator built for the Mac.</strong><br />
Native Metal. Apple silicon. One data folder.</p>

<p align="center">
  <a href="https://github.com/YanxReal/XenNative/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/YanxReal/XenNative?display_name=tag&sort=semver" /></a>
  <a href="https://github.com/YanxReal/XenNative/actions/workflows/checks.yml"><img alt="Checks" src="https://github.com/YanxReal/XenNative/actions/workflows/checks.yml/badge.svg" /></a>
  <img alt="macOS 15+" src="https://img.shields.io/badge/macOS-15%2B-black?logo=apple&logoColor=white" />
  <img alt="Apple silicon" src="https://img.shields.io/badge/Apple%20silicon-arm64-blue" />
  <img alt="Metal" src="https://img.shields.io/badge/renderer-Metal-8A2BE2" />
  <a href="LICENSE"><img alt="License: BSD-3-Clause" src="https://img.shields.io/badge/license-BSD--3--Clause-green" /></a>
  <a href="https://github.com/sponsors/YanxReal"><img alt="Sponsor YanxReal" src="https://img.shields.io/badge/Sponsor-YanxReal-ea4aaa?logo=githubsponsors&logoColor=white" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="#overview">Overview</a> •
  <a href="#features">Features</a> •
  <a href="#screenshots">Screenshots</a> •
  <a href="#requirements">Requirements</a> •
  <a href="#install">Install</a> •
  <a href="#first-run">First run</a> •
  <a href="#game-compatibility">Game compatibility</a> •
  <a href="#build-from-source">Build</a> •
  <a href="#project-layout">Project layout</a> •
  <a href="#troubleshooting">Troubleshooting</a> •
  <a href="#contributing">Contributing</a> •
  <a href="#support-the-project">Support</a> •
  <a href="#credits">Credits</a>
</p>

---

## Overview

XenNative brings Xbox 360 emulation to the Mac as an unofficial fork of [Xenia Canary](https://github.com/xenia-canary/xenia-canary), with selected improvements from [Xenia Edge](https://github.com/has207/xenia-edge) and a native Mac front end. The emulator core is Xenia Canary; the work here is making it feel at home on macOS: a Metal renderer, a desktop app, an Xbox-style dashboard, controller setup and a single home for your files.

Credit for the emulator's research and reverse engineering belongs to the Xenia, Xenia Canary and Xenia Edge contributors. XenNative concentrates on the Mac-specific side of the experience.

> **Not affiliated** with the Xenia projects, Microsoft or Apple. Bring your own games.

Release notes for every version are collected in [Release history](docs/release-history.md).

## Features

| | |
|---|---|
| **Native Metal renderer** | Games draw directly through Metal on Apple silicon GPUs. |
| **Upscaling and sharpening** | AMD FSR, AMD CAS and Apple MetalFX scale the picture to your window or display. |
| **Internal resolution scaling** | Render above the Xbox 360's native resolution, from 1x to 3x and beyond. |
| **Xbox-style dashboard** | Settings live in a dashboard inspired by the Xbox One home and settings screens. Open it over a game with Guide, F6 or <kbd>⌘</kbd><kbd>,</kbd>; the game pauses while it is open. |
| **Game library** | The `games` folder inside your data folder (by default `~/XenNative/games`) is where XenNative looks first. Add any number of extra folders; every title appears with its icon, alongside the games you have played recently. |
| **Profiles and gamer pictures** | Player profiles, gamercards and the original Xbox 360 picture library, offered as a download on first launch. |
| **Controller setup on screen** | Assign players, remap buttons on a picture of the controller, and adjust vibration and stick dead zones. Most controllers that macOS recognises work without extra setup. |
| **System Link** | Play LAN multiplayer matches between Macs over Ethernet or Wi-Fi. See the [System Link compatibility list](docs/system_link_compatibility.md). |
| **Microphone input** | Use a USB microphone or the Mac's own microphone in games such as *Rock Band*. |
| **Performance cores** | On Apple silicon, the game's threads stay on the performance cores rather than being parked on the efficiency cores. |
| **One data folder** | Saves, installs, caches, screenshots, settings, profiles, controller mappings and logs all live inside the data folder (`~/XenNative` by default). Saves, installs and caches are tied to that folder and cannot be redirected elsewhere. Change the folder in **Settings → System → XenNative data folder**; XenNative copies everything to the new location, remembers it, then removes the old folder. |

## Screenshots

| Dashboard | Game library |
|---|---|
| <img src="docs/images/dashboard.webp" width="640" alt="The XenNative dashboard" /> | <img src="docs/images/library.webp" width="640" alt="The XenNative game library" /> |

| Settings | Controller setup |
|---|---|
| <img src="docs/images/settings.webp" width="640" alt="XenNative settings" /> | <img src="docs/images/controller.webp" width="640" alt="XenNative controller setup" /> |

These captures come from the dashboard's mock data, so they do not show any particular person's library or profile. More in [`docs/images/`](docs/images/).

## Requirements

- **macOS 15 Sequoia or later.**
- A Mac with **Apple silicon** (arm64).
- About **2–3 GB of free memory** while a game runs.
- A **game controller** (most controllers macOS recognises work).
- **Xbox 360 games** you own.

## Install

Download the latest `.dmg` from [Releases](https://github.com/YanxReal/XenNative/releases), open it and drag **XenNative** into **Applications**.

Release builds are ad-hoc signed and not notarized, so macOS may block the first launch. Open **System Settings → Privacy & Security**, press **Open Anyway** beside the XenNative notice, then confirm. Or remove the quarantine flag from Terminal and open the app:

```sh
xattr -dr com.apple.quarantine /Applications/XenNative.app
open /Applications/XenNative.app
```

## First run

Nothing needs configuring. XenNative creates a single folder and keeps everything there:

```text
~/XenNative/
├── XenNative.config.toml    settings
├── gamecontrollerdb.txt     controller button mappings
├── .data-folder             remembers the selected location
├── saves/                   saved games per profile and title
├── screenshots/             F12 captures
├── logs/                    xenia.log and crash logs
├── content/                 installed content and profiles
├── games/                   default game library folder
├── config/                  per-game settings
├── patches/                 game patches
├── cache/ cache0/ cache1/ cache_host/
├── scratch/
├── title_icons/
└── dashboard_sounds/
```

Add games from **My games → Game folders**, or copy them into `~/XenNative/games`. The `games` folder is created automatically and acts as the library's default folder. Extra folders stand on their own: they need no per-folder configuration.

## Game compatibility

Many games run well; some do not boot yet. The [compatibility list](docs/compatibility.md) records the games tested regularly, how far each automated test reaches and the frame rate measured on an M4 Mac mini, M4 Pro, M1 Max and M5 Max. The [System Link compatibility list](docs/system_link_compatibility.md) covers games tested between Macs on a local network. The community [Xenia compatibility list](https://xenia-manager.github.io/compatibility) tracks Xenia as a whole; results on the Mac can differ.

## Build from source

XenNative builds on macOS for Apple silicon (arm64). The full prerequisites and options are in [Building XenNative](docs/building.md), and [Releasing XenNative](docs/releasing.md) covers signing and notarization.

What you need:

- A Mac with **Apple silicon** running **macOS 15 or later**.
- **Xcode**, not just the Command Line Tools. If the Metal toolchain is missing, install it with `xcodebuild -downloadComponent MetalToolchain`.
- Homebrew packages: `brew install cmake ninja python pnpm`.
- **Node.js 22.18 or later** and **pnpm 12 or later**, needed only for dashboard work; the compiled dashboard is already checked in.

```sh
git clone --recursive https://github.com/YanxReal/XenNative.git
cd XenNative

make setup        # fetch submodules and install dashboard pnpm dependencies
make configure    # configure the arm64 CMake preset with Metal enabled
make build        # build build/bin/macOS/Release/XenNative
make package      # build build/dist/XenNative.app and build/dist/XenNative.dmg
```

To build with CMake directly, use the same preset:

```sh
cmake --preset default
cmake --build build --config Release --target xenia-app
```

The default preset sets `CMAKE_OSX_ARCHITECTURES=arm64`, the build generates `build/version.h`, and packaging verifies that every bundled binary is arm64 and writes `build/dist/XenNative.app` and `build/dist/XenNative.dmg`.

Useful targets:

```sh
make help                 # list every target and variable
make run                  # launch the built app
make run GAME=/path/to/game.iso
make frontend             # rebuild the dashboard into blades_ui/dist
make check                # types, i18n, design tokens and generated files
make test                 # dashboard unit and headless UI tests
make tokens               # regenerate CSS design tokens from design/tokens.json
make docs-check           # check documentation links
make release VERSION=1.0.0  # versioned package (ad-hoc by default)
make release VERSION=1.0.0 NOTARIZE=1   # Developer ID + notarization, needs .env
make relocate             # update build/ paths after moving the checkout
make reconfigure          # delete build/ and configure from scratch
make clean                # remove build/
```

The first native build also compiles `dxilconv`, the shader converter, so expect it to take a while; later builds only rebuild what changed. If you move or rename the checkout, run `make relocate` to keep the build objects instead of starting from scratch.

## Project layout

```text
.
├── src/xenia/                 emulator core (CPU, GPU, kernel, VFS, HID)
│   ├── app/                   macOS app shell, dashboard host, game library
│   │   ├── blades_ui/         React/TypeScript dashboard host (dist checked in)
│   │   └── testing/           app-level tests
│   ├── gpu/metal/             Metal renderer
│   └── ui/                    windowing, input and the macOS window
├── bridge/                    typed native bridge (native.ts)
├── UI-1x/x1/                  dashboard screens and shell
├── controller/                Controller screen (3D pad and button mapping)
├── design/                    tokens.json and original assets
├── docs/                      user, build, compatibility and release docs
│   ├── acknowledgements/      third-party licence texts and manifest
│   ├── game_configs/          built-in per-game settings
│   ├── game_patches/          built-in game patches
│   ├── images/                README screenshots
│   └── releases/              release notes
├── tools/
│   ├── build/                 CMake helpers, packaging, icons, version header
│   ├── design/                design token generator
│   ├── diagnostics/           issue-report collector
│   └── docs/                  documentation link checker
├── third_party/               submodules
├── assets/mac-icon/           app icon sources
├── Makefile                   common tasks
└── CMakeLists.txt             native build
```

The dashboard is a React app in `src/xenia/app/blades_ui`; its screens live in `UI-1x/x1/`, its Controller screen in `controller/`, and its bridge in `bridge/native.ts`. The built output (`dist/`) is checked in because the native app embeds it; rebuild it with `make frontend` and commit the result with the source change. Design tokens are edited in `design/tokens.json`; regenerate `src/xenia/app/blades_ui/src/styles/design-tokens.css` with `make tokens`.

## Troubleshooting

See [Troubleshooting](docs/troubleshooting.md) for games that do not start, graphics problems, slow games and what to include in a report. To report a bug, open an issue with the version, macOS version, Mac model, renderer and the log from `~/XenNative/logs/xenia.log`.

The diagnostic collector packages the log, a trace and system information:

```sh
tools/diagnostics/collect_xennative_diagnostics.sh <scenario> "/path/to/game"
```

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first. In short:

- Keep the Mac app buildable and the dashboard checks green.
- Run `make check` and `make test` before opening a pull request.
- Do not add hard-coded game identifiers to the UI or the emulator.
- Keep the `~/XenNative` data model intact.
- Report security problems privately as described in [SECURITY.md](SECURITY.md).
- Help test releases using the [testing guide](docs/testing.md) and ask to be listed in [CONTRIBUTORS.md](CONTRIBUTORS.md) (shown in **About XenNative**). Contributors, testers and sponsors get priority review for ideas, fixes, new features and bug reports.

## Support the project

XenNative is an independent project with no ads, required accounts or paid tier. Sponsorship is optional and helps cover development, testing and release infrastructure. Sponsors can unlock an optional sponsor app icon and a thank-you support card inside the app by signing in with GitHub Sponsors or Patreon.

- [GitHub Sponsors](https://github.com/sponsors/YanxReal) — monthly or one-time
- [Patreon](https://www.patreon.com/YanxReal)

Benefits depend on the membership tier you choose on GitHub Sponsors or Patreon; some tiers may include additional benefits not described here.

Sponsors can opt in to be listed in [`sponsors.md`](sponsors.md), which appears in **About XenNative** and in release notes. To request to appear, open an issue or contact [@YanxReal](https://github.com/YanxReal) with the name or GitHub handle you want credited.

Everything ships in one public release build with normal automatic updates for everyone. Open **Settings → Sponsors**, sign in with GitHub or Patreon in your default browser, and XenNative checks for an active membership; the session is stored encrypted. While a membership is verified active, the app uses the alternate sponsor icon and shows the sponsor thank-you card in place of the usual support card. Both GitHub Sponsors and Patreon memberships work this way.

Prefer another way to help? Star the repository, report a bug or test a game. The support card is also linked from **Settings** and **Settings → About XenNative**, and from the app's **About XenNative** panel. Development builds thank testers, and verified sponsors get the sponsor thank-you card instead, in all interface languages.

## Credits

- [Xenia](https://github.com/xenia-project/xenia) and
  [Xenia Canary](https://github.com/xenia-canary/xenia-canary) — the emulator
  this project is built on.
- [Xenia Edge](https://github.com/has207/xenia-edge) — fixes and ideas.
- [macXenos](https://github.com/bourbonicfisky/macXenos) — the Mac port this
  project started from.
- [YanxReal](https://github.com/YanxReal) — XenNative development, dashboard
  interface design and app icon.
- Third-party libraries and their licences are listed in the app under
  **System → About → Acknowledgements**; the texts are in
  [docs/acknowledgements](docs/acknowledgements/).

## License

XenNative is released under the BSD 3-Clause licence inherited from Xenia. The original copyright notice for Ben Vanik is kept as required by that licence; XenNative's own changes are copyright YanxReal and XenNative contributors. See [LICENSE](LICENSE).

## Disclaimer

XenNative is not affiliated with the Xenia projects, Microsoft or Apple.

This project exists for research, experimentation and learning about emulation.
**It is not for enabling illegal activity.** Use your own games. All
information comes from reverse engineering legally purchased hardware and
games, and from publicly available material.
