# Contributing to XenNative

Thanks for your interest in helping out. XenNative is an unofficial macOS port
of Xenia Canary that aims to run Xbox 360 games well on Apple silicon Macs,
with its own dashboard and data model. Fixes to the emulator that affect every
platform generally belong in
[Xenia Canary](https://github.com/xenia-canary/xenia-canary) first so all
platforms benefit; Mac-specific changes belong in this repository.

This guide covers how to report a problem, set up a development checkout, make
a change that fits the project, test it and open a pull request.

## Ways to help

You do not need to write C++ to contribute:

- **Report bugs** with clear steps, your Mac model, macOS version,
  XenNative version/build and the log from `~/XenNative/logs/xenia.log`.
- **Test games** and share compatibility results, including regressions and
  GPU differences between Apple silicon models. See the
  [testing guide](docs/testing.md) for the Development channel, checklist and
  diagnostics.
- **Improve translations** or add a language; see
  [Translating XenNative](docs/translating.md).
- **Improve documentation** or write clearer setup and troubleshooting steps.
- **Read and improve the dashboard** (`UI-1x/`, `bridge/`, `controller/`,
  `design/`) or the native app, emulator and build tooling.
- **Triage issues** by reproducing reports and checking whether a problem also
  happens in Xenia Canary.

For bug reports, use the
[issue forms](https://github.com/YanxReal/XenNative/issues/new/choose) and
include the details requested there. Never attach game files, encryption keys
or content you do not have the right to share. Report security problems
privately as described in [SECURITY.md](SECURITY.md).

## Credits, priority and recognition

- Contributors and testers can ask to be listed in
  [CONTRIBUTORS.md](CONTRIBUTORS.md), which appears in **About XenNative** and
  in release notes. Order reflects contribution: major contributors can move
  up.
- Sponsors can opt in through [sponsors.md](sponsors.md), shown in **About
  XenNative** and release notes; higher support levels can move up in the
  sponsor credits.
- Improvement ideas, fixes, new feature work and bug reports from
  contributors, testers and sponsors receive priority review and triage. The
  same quality, testing and security requirements apply to every change, and
  everything ships in the single public build.

## Before you start

You need:

- A Mac with **Apple silicon** (arm64) running **macOS 15 or later**.
- **Xcode** with the Metal toolchain. If `xcrun -f metal` is missing, run
  `xcodebuild -downloadComponent MetalToolchain`.
- Homebrew packages: `brew install cmake ninja python pnpm`
- **Node.js 22.18 or later** and **pnpm 12 or later** for dashboard work.
  pnpm is pinned in `src/xenia/app/blades_ui/package.json`
  (`packageManager: pnpm@12.30.1`); use pnpm, not npm, for this repository.
- Your own Xbox 360 games. Do not ask for or share game files.

The full toolchain and packaging details are in
[Building XenNative](docs/building.md).

## Get a development checkout

Clone with submodules and install the dashboard dependencies:

```sh
git clone --recursive https://github.com/YanxReal/XenNative.git
cd XenNative
make setup                        # submodules + pnpm install --frozen-lockfile
make doctor                       # optional: checks the toolchain and submodules
make configure                    # arm64 CMake preset with Metal enabled
make build                        # build/bin/macOS/Release/XenNative
make run                          # or: make run GAME=/path/to/game.iso
```

Useful details:

- `build/` is ignored by Git and must not be committed. `make clean` removes
  it; after moving or renaming the checkout, run `make relocate` to keep
  incremental build objects.
- `src/xenia/app/blades_ui/dist/` **is** checked in because the native app
  embeds it. After changing UI source, run `make frontend` and commit the
  updated `dist/`.
- The dashboard's `pnpm-lock.yaml` and `pnpm-workspace.yaml` are checked in.
  Use `pnpm install --frozen-lockfile` rather than changing the lockfile
  casually; only update dependencies in a dedicated change with `pnpm`.

## Dashboard workflow

The dashboard lives in `src/xenia/app/blades_ui`, with screens in `UI-1x/x1/`,
the typed native contract in `bridge/`, the Controller screen in `controller/`
and visual tokens in `design/`.

From the repository root, the usual checks are:

```sh
make frontend             # TypeScript type-check + Vite build + native menu strings
make check                # types, i18n, design tokens, dist/ and menu strings
make test                 # unit tests + headless browser UI tests
make tokens               # regenerate design-tokens.css from design/tokens.json
make docs-check           # check relative links in Markdown
```

Or run the front-end commands directly:

```sh
cd src/xenia/app/blades_ui
pnpm install --frozen-lockfile
pnpm run dev              # Vite dev server with mock state
pnpm run build            # tsc + Vite build + Localizable.strings
pnpm run check            # generated-file and translation checks
pnpm test                 # node --test + browser tests
```

Notes for UI changes:

- **Text:** every user-facing string goes through `t()` and lives in
  `src/xenia/app/blades_ui/src/i18n/en.ts`. Add the same key to every catalog
  under `src/xenia/app/blades_ui/src/i18n/catalogs/` (17 interface languages
  total); `pnpm run check` fails on missing keys, placeholder mismatches or
  wrong plural categories. English text hard-coded in a component is checked
  and must not grow.
- **Design tokens:** use `var(--xn-*)` values from `design/tokens.json` (or
  existing semantic variables); do not add literal hex/rgb colors or font
  names in `UI-1x/` or `controller/`. Regenerate CSS with `make tokens` when
  token values change and commit the generated stylesheet.
- **Navigation:** preserve keyboard, mouse and controller focus. New
  interactive elements need `data-x1-focus` and a sensible focus target; run
  `make test` to exercise the headless browser navigation and contrast checks.
- **Mock state:** browser development uses the mock in
  `src/xenia/app/blades_ui/src/mock.ts`. Keep fixture paths generic (for
  example `/Users/you/...` or `/Games/...`); never commit personal paths,
  machine names or local drives. Optional local box art belongs in the
  gitignored `scratch/mock-games/` folder.
- **Generated files:** when you change UI source, translations or tokens,
  commit the regenerated `dist/`, `src/xenia/app/localization/` and
  `design-tokens.css` alongside the source so `make check` stays green.
- **No game-specific UI shortcuts:** keep game-specific workarounds in
  per-title configuration (`docs/game_configs/`) or patches
  (`docs/game_patches/`), not as title names or title IDs in dashboard code.

## Native C++ workflow

For an emulator, app, Metal/GPU, input or build change, build a test
configuration and run the relevant C++ suites:

```sh
cmake --preset default -DXENIA_BUILD_TESTS=ON
cmake --build build --config Release -j 8
ctest --test-dir build -C Release --output-on-failure
```

The test binaries are written to `build/bin/macOS/Release/`. Focused suites
include `xenia-gpu-conformance`, `xenia-kernel-tests`, `xenia-cpu-tests`,
`xenia-vfs-tests`, `xenia-base-tests`, `xenia-app-tests`,
`xenia-patcher-tests` and the HID scripted tests. PowerPC instruction tests
need assembled data generated once with `python3 xb gentests` (see
[Building XenNative](docs/building.md#building-and-running-the-c-tests)).

`make package` builds `build/dist/XenNative.app` and `XenNative.dmg` for a
local ad-hoc test; `make release VERSION=...` creates a versioned package. Do
not commit `build/`, `.env` files or packaging output.

## What makes a good change

Good candidates for this repository:

- macOS windowing, input, audio, Metal rendering, app lifecycle and packaging.
- The Xbox-style dashboard, its native bridge, the Controller screen and
  design tokens.
- The `~/XenNative` data model and storage migration behaviour.
- Apple silicon performance work and the arm64-only build and packaging.
- Small, portable fixes from Xenia Canary or Xenia Edge that the Mac build
  needs.

Please keep changes focused:

- **Share fixes upstream when possible.** If a fix affects every platform, keep
  it small and portable so it can also be proposed to Xenia Canary.
- **Respect the data invariants.** All user data lives under `~/XenNative` (or
  the folder recorded in `~/XenNative/.data-folder`). Do not add data under
  `~/Documents`, `~/Library/Application Support` or beside the executable.
  First launch never copies an old installation. Changing the data folder
  always copies first, then records the new location, then removes the old
  folder.
- **Keep branding XenNative.** User-facing names, bundle text, config file and
  new keys use XenNative. Legacy config and localStorage keys may be read once
  for migration, but do not add new legacy keys.
- **Apple silicon only.** macOS 15+ on arm64 is the supported build target.
  Do not add Windows, Linux, Intel/x86_64 or Universal 2 build targets or
  packaging steps. Keep shared source portable where practical.
- **One logical change per commit.** Do not mix generated `dist/` output with
  unrelated C++ or documentation changes.
- **Add tests with behaviour.** UI changes should have unit or browser-test
  coverage where possible; C++ fixes need a focused test or a clear note in
  the pull request explaining why no test is practical.
- **Update docs.** User-visible changes belong in `docs/` (and `CHANGELOG.md`
  for notable behaviour); new or changed commands belong in the READMEs and
  build docs. Keep `README.md` and `README.es.md` structurally in sync when
  you change either.

## Commits and pull requests

- Write commit subjects in the imperative mood with a short scope, for
  example:
  - `fix(metal): keep the depth copy inside the render pass`
  - `feat(dashboard): add a clearer game-folder empty state`
  - `docs: explain the data-folder move`
  - `test(controller): cover keyboard capture cancellation`
- Keep the diff focused: do not reformat unrelated code or regenerate files
  the change does not touch.
- A pull request should explain:
  1. what changed and why;
  2. how it was tested (commands and results);
  3. which Mac model and macOS version you tested on;
  4. anything that could break or needs follow-up.
- For visual changes, include a screenshot or short description of before and
  after in light/dark themes if relevant.
- Do not include personal paths, logs containing personal information, `.env`
  files, build artifacts or game files in a commit or pull request.
- Be respectful and constructive; read
  [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security reports go through
  [SECURITY.md](SECURITY.md), not public issues.

## Translations

The dashboard and native macOS menus are available in English plus 16
translations. To add or fix a language, follow
[Translating XenNative](docs/translating.md): edit
`src/xenia/app/blades_ui/src/i18n/catalogs/<code>.ts`, then run:

```sh
make frontend
make check
make test
```

Every catalog must contain every English key with matching placeholders and
the plural categories of its language. If you add UI text, update all
catalogs in the same pull request.

## Code style

- **C++:** follows the inherited Xenia style and the repository
  `.clang-format`. Use `clang-format`, or `make format` when
  `git clang-format` is available; `make format-check` previews changes.
  Comments should explain behaviour and reasons rather than the diff.
- **TypeScript/React:** follow the surrounding files. Use function components
  and the existing `useNative` state and `t()` helper; do not add a second
  state store. Keep styles in the existing CSS/token system.
- **Documentation:** clear, friendly, product-facing prose; no internal
  maintainer paths or notes. Keep `README.md` and `README.es.md` in sync.

## Reporting bugs

A useful bug report includes:

- XenNative version and build number (**Settings → About XenNative**).
- macOS version and Mac model (Apple menu → About This Mac).
- Internal resolution, upscaling and other graphics changes for visual
  problems.
- Game title and title ID where known.
- Short steps to reproduce, what happened and what you expected.
- The log from `~/XenNative/logs/xenia.log` and, for crashes, the matching
  crash report from `~/XenNative/logs/`.
- Screenshots or a short recording for visual and audio issues.

The diagnostic collector gathers much of this automatically:

```sh
tools/diagnostics/collect_xennative_diagnostics.sh <scenario> "/path/to/game"
```

## Legal and licensing

XenNative is distributed under the **BSD 3-Clause licence**, inherited from
Xenia. The original copyright notice for Ben Vanik is kept in
[LICENSE](LICENSE) as required by that licence; XenNative's own changes are
copyright YanxReal and XenNative contributors. By submitting a contribution
you agree that it is licensed under the same BSD 3-Clause terms.

- Third-party code keeps its own licence and must be compatible with
  BSD 3-Clause. Do not add GPL code to the emulator; GPL build-time tools are
  acceptable.
- All information in Xenia and XenNative comes from reverse engineering
  legally owned hardware and games, public Microsoft documentation and public
  third-party code. Do not use or describe information from the official
  Xbox 360 Development Kit (XDK), and do not add code or assets obtained
  improperly.
- Do not add game files, decryption keys, trademarks or copyrighted artwork
  you do not have permission to redistribute.
- When implementing guest behaviour, leave a short note about how it was
  established (hardware/software observed, arguments, results, and whether the
  implementation is complete or an approximation). Do not make game titles
  part of UI labels or code identifiers; use title IDs only where the codebase
  already does so.

Thanks for helping keep XenNative clear, independent and useful.
