# Building XenNative

This guide walks through building XenNative from source on an Apple silicon
Mac. If you only want to play, download the latest DMG from
[Releases](https://github.com/YanxReal/XenNative/releases) when one is
available.

XenNative is built on macOS for Apple silicon (`arm64`) only, with macOS 15 as
the minimum version. The CMake configuration rejects any other architecture,
and every step below produces and checks `arm64` binaries. Shared source
remains portable, but only macOS on Apple silicon is built and tested here;
other platforms are not part of this build.

## Quick start

Once the [requirements](#requirements) are installed:

```sh
git clone --recursive https://github.com/YanxReal/XenNative.git
cd XenNative
make setup
make build
make package
```

`make help` prints all targets and variables. If you are unsure whether the
toolchain is ready, run `make doctor` first.

If the checkout is moved or renamed after a build, run `make relocate` rather
than rebuilding from scratch. It rewrites the generated paths in `build/` and
in nested dependency build trees so the existing object files remain usable. A
specific tree can also be passed by hand:

```sh
tools/build/relocate_build_tree.sh \
  /old/checkout /new/checkout \
  third_party/DirectXShaderCompiler/build_dxilconv_macos
```

## Requirements

- **An Apple silicon Mac running macOS 15 or later.** This is the only
  supported target: `build/` is configured with `CMAKE_OSX_ARCHITECTURES=arm64`
  and a 15.0 deployment target, and CMake stops with an error if another
  architecture is requested.
- **Full Xcode**, not just the standalone Command Line Tools, because shaders
  are compiled with `xcrun metal`. On Xcode 26 and newer, install the Metal
  toolchain if it is not already present:

  ```sh
  xcodebuild -downloadComponent MetalToolchain
  ```

- **Homebrew packages** for configuring, building and dashboard work:

  ```sh
  brew install cmake ninja python pnpm
  ```

  CMake, Ninja and Python build the native app; pnpm installs and checks the
  dashboard.
- **Node.js 22.18 or later and pnpm 12 or later** for dashboard development.
  `make setup` uses pnpm to install the dashboard's dependencies, and the test
  tools require Node 22.18+. If you only work on the native emulator,
  `make submodules` fetches the submodules without touching pnpm; the built
  dashboard in `src/xenia/app/blades_ui/dist` is checked in and is used by the
  native build as-is.

`make doctor` reports the macOS version, machine architecture, CMake, Ninja,
Python, Node, pnpm, Xcode, the Metal compiler and whether the submodules are
present.

### Discord Social SDK (optional)

Discord Rich Presence is the only feature that uses the **Discord Social SDK**.
The SDK is closed-source software that Discord distributes under the Discord
Social SDK Terms through its Developer Portal. Its binaries and notices are
not open source and cannot be redistributed in this repository, so they are
not included here (`third_party/discord_social_sdk/` is gitignored).

You do **not** need the SDK to build or package XenNative. CMake and
`package_mac.sh` work normally without it and produce the full emulator,
dashboard, controller support, audio, System Link and everything else; the
only difference is that Discord Rich Presence is disabled. Official release
builds bundle the SDK because the maintainer supplies it during CI, which a
manual build does not have access to.

If you want Discord Rich Presence in your own manual build, obtain the SDK
yourself from Discord's Developer Portal using your own Discord developer
account and application (do not try to use another project's application or
credentials), and accept Discord's terms:

1. Download `DiscordSocialSdk-<version>.zip` and extract `discord_social_sdk`
   into `third_party/discord_social_sdk` (the folder is gitignored). The
   build needs `include/discordpp.h`, `include/cdiscord.h`,
   `lib/release/libdiscord_partner_sdk.dylib` and `License-Notices.txt`; keep
   `VERSION` as well.
2. If the SDK lives elsewhere, configure with
   `-DXENNATIVE_DISCORD_SOCIAL_SDK_DIR=/path/to/discord_social_sdk`, or set
   `XENNATIVE_DISCORD_SOCIAL_SDK_DIR` when running `package_mac.sh`.

When the files are present, CMake enables Rich Presence and the packager
bundles and thins the dylib. When they are absent, both steps continue
normally without it. Never commit the SDK binaries or its licence notices to
this repository.

## Getting the source

Clone the repository together with its submodules:

```sh
git clone --recursive https://github.com/YanxReal/XenNative.git xennative
cd xennative
```

If the clone was made without `--recursive`, fetch the submodules separately:

```sh
git submodule update --init --recursive
```

`make setup` also runs this submodule step and then installs the dashboard's
pnpm dependencies.

## Building with Make

The `Makefile` is the convenient route: it wraps the CMake commands described
in the next section.

1. **Prepare the checkout.**

   ```sh
   make setup
   ```

   This initialises/updates the third-party submodules and runs
   `pnpm install --frozen-lockfile` in `src/xenia/app/blades_ui`.

2. **Configure.**

   ```sh
   make configure
   ```

   This runs `cmake --preset default`. The `default` preset uses the Ninja
   Multi-Config generator, configures in `build/`, forces
   `CMAKE_OSX_ARCHITECTURES=arm64` and configures the native Metal renderer.

3. **Build.**

   ```sh
   make build
   ```

   If `build/build.ninja` is missing, this configures first. It then refreshes
   `build/version.h` using `tools/build/generate_version_header.py` and
   compiles the `xenia-app` target. The app lands at:

   ```text
   build/bin/macOS/Release/XenNative
   ```

   `CONFIG` chooses the build configuration (`Release` by default) and `JOBS`
   sets the parallel job count (all CPU cores by default).

4. **Run.**

   ```sh
   make run
   make run GAME=/path/to/game.iso
   ```

5. **Package.**

   ```sh
   make package
   ```

   This creates `build/dist/XenNative.app` and `build/dist/XenNative.dmg` and
   signs them ad-hoc by default. Use `make release VERSION=1.0.0` for a
   versioned package, and add `NOTARIZE=1` to use Developer ID signing and
   notarization (see [Packaging the app](#packaging-the-app)).

### Make targets at a glance

| Target | What it does |
| --- | --- |
| `make help` | List targets, variables and where to find the full commands. |
| `make doctor` | Check macOS, architecture, build tools, Metal toolchain and submodules. |
| `make setup` | Initialise submodules and install the dashboard's pnpm dependencies. |
| `make configure` | Configure `build/` with `cmake --preset default`. |
| `make build` | Refresh `build/version.h` and build `build/bin/macOS/Release/XenNative`. |
| `make run` | Launch the built app, optionally with `GAME=/path/to/game.iso`. |
| `make package` | Build `build/dist/XenNative.app` and `XenNative.dmg`; ad-hoc unless `NOTARIZE=1`. |
| `make release` | Versioned package: `make release VERSION=1.0.0 [NOTARIZE=1]`. |
| `make frontend` | Rebuild the checked-in dashboard (`dist/` and native menu strings). |
| `make check` | Fast dashboard checks: types, i18n, design tokens, `dist/` and menu strings. |
| `make test` | Run the dashboard's unit tests and headless UI tests. |
| `make tokens` | Regenerate the CSS design tokens from `design/tokens.json`. |
| `make docs-check` | Check relative links in the Markdown documentation. |
| `make test-cpp` | Run `ctest` from a build configured with `XENIA_BUILD_TESTS=ON`. |
| `make format` / `make format-check` | Apply or preview clang-format changes for lines changed since `HEAD` in `src`. |
| `make relocate` | Rewrite build-tree paths after moving or renaming the checkout. |
| `make reconfigure` | Delete `build/` and configure it again from scratch. |
| `make clean` | Remove `build/` (objects, binaries and package output). |
| `make distclean` | `make clean`, plus dashboard `node_modules` and generated PPC test data. |

## Building directly with CMake

If you prefer to invoke CMake yourself:

```sh
cmake --preset default
cmake --build build --config Release --target xenia-app
```

`cmake --preset default` reads `CMakePresets.json` and configures a Ninja
Multi-Config tree in `build/` for Apple silicon with the native Metal
renderer. CMake runs `tools/build/generate_version_header.py` during configure
and writes `build/version.h` automatically; it also re-runs when the Git
worktree changes, so the embedded branch, commit and version stay current.
`make build` explicitly refreshes the same header before compiling.

The resulting binary is `build/bin/macOS/Release/XenNative`. The first build
takes longer because it also builds `dxilconv`, the library that converts Xbox
360 shaders into DXIL for Apple's Metal Shader Converter. Later builds are
incremental. A `xennative-*` release tag followed by a manual
`workflow_dispatch` of `.github/workflows/release.yml` builds and publishes the
DMG, checksum and signed Sparkle appcast on GitHub Actions; see
[Releasing XenNative](releasing.md#automated-github-builds-recommended).

### Build configurations

| Configuration | Best for |
| --- | --- |
| `Release` | Play sessions and performance testing. |
| `Debug` | Stepping through code in a debugger. |
| `Checked` | Debug plus AddressSanitizer for tracking down memory bugs. |

Outputs for all configurations go to `build/bin/macOS/<Configuration>/`.

### Building and running the C++ tests

Configure a build with the test suites enabled, compile, then run CTest:

```sh
cmake --preset default -DXENIA_BUILD_TESTS=ON
cmake --build build --config Release -j 8
ctest --test-dir build -C Release --output-on-failure
```

After a one-time configure with `-DXENIA_BUILD_TESTS=ON`, `make test-cpp` runs
the same `ctest` command. The test binaries are written beside the emulator in
`build/bin/macOS/<Configuration>/`.

The PPC instruction tests read assembled test data from
`src/xenia/cpu/ppc/testing/bin/`, which is not part of the source tree.
Generate it once before running those tests:

```sh
python3 xb gentests
./build/bin/macOS/Release/xenia-cpu-ppc-tests
```

`gentests` builds the VMX128-patched binutils under `third_party/binutils` the
first time (a few minutes), then assembles every `instr_*.s` and `seq_*.s`.
Without that data the PPC runner reports "Unable to read map" and loads no
tests.

## Running a development build

The build ad-hoc signs the executable as a post-build step using
`src/xenia/app/xenia.entitlements`, which lets the JIT execute generated code.
If you copy the binary somewhere else or change the entitlements, sign it
again:

```sh
codesign --force --sign - \
  --entitlements src/xenia/app/xenia.entitlements \
  build/bin/macOS/Release/XenNative
```

Launch it directly, optionally passing a game image:

```sh
build/bin/macOS/Release/XenNative "/path/to/game.iso"
```

or use `make run GAME="/path/to/game.iso"`. A bare development binary writes
its log next to itself; the packaged app writes to
`~/XenNative/logs/xenia.log`.

## Packaging the app

`tools/build/package_mac.sh` turns an existing build into
`build/dist/XenNative.app` and `build/dist/XenNative.dmg`. The packager:

- assembles the bundle, copying the built dashboard as `blades/`, the
  generated localizations, and the built-in configs and patches;
- bundles the native-Metal helpers when linked (dxilconv and Apple's Metal
  Shader Converter);
- thins the bundled dylibs to `arm64`, strips absolute host paths, verifies
  that every shipping binary is `arm64`, and checks that no bundled code
  requires a macOS version newer than the app's 15.0 deployment target;
- signs the nested frameworks and the app, optionally notarizes and staples
  the app and DMG, and builds the DMG with an `/Applications` shortcut and a
  bilingual `README.txt` install guide;
- records the build channel in `Info.plist` (`XNBuildChannel`, inferred from
  the version or set with `--channel`) so the dashboard chooses the release
  or development support card; verified sponsor accounts switch the card to
  the sponsor thank-you;
- copies the encrypted sponsor icon asset into the app bundle
  (`Contents/Resources/xennative-sponsor.pak`).

Options:

| Option | Purpose |
| --- | --- |
| `--config <name>` | Build configuration to package (default `Release`). |
| `--adhoc` | Sign ad-hoc without a Developer ID. |
| `--notarize` | Submit the app and DMG to Apple's notary service and staple them; requires Developer ID credentials in `.env`. |
| `--version <string>` | Override `CFBundleShortVersionString`; by default the version comes from Git tags. |
| `--channel <name>` | Record the build channel in `Info.plist` (`release` or `development`; the legacy `sponsor` value remains accepted for local testing). Sponsor appearance in normal builds is unlocked at runtime. |
| `--icon <path>` | Override the channel's app icon. Development builds use `src/xenia/app/xennative-prerelease.icns` automatically; release builds use `src/xenia/app/xennative.icns`. |
| `--feed-url <url>` | Override the Sparkle appcast URL (default: the dev-channel feed for development builds and the latest GitHub Release `appcast.xml` for release builds). |
| `--no-sparkle` | Leave the updater out explicitly. |

For a local build, sign ad-hoc:

```sh
tools/build/package_mac.sh --adhoc
```

For a development/pre-release package, sign ad-hoc and select the development
channel; it automatically uses the public pre-release icon and Sparkle's
dev-channel feed:

```sh
tools/build/package_mac.sh --adhoc --channel development
```

For a release build, copy `.env.example` to `.env` and fill in your Developer
ID signing identity (`APPLE_SIGNING_IDENTITY`, plus the notarization
credentials when needed). Run the script without `--adhoc`, and add
`--notarize` to submit the result to Apple. All builds bundle Sparkle by
default: release builds use the stable GitHub Releases appcast feed, while
development builds use the dev-channel prerelease feed. Sponsor appearance
(alternate app icon and thank-you card) is unlocked at runtime in the same
release build after signing in with GitHub Sponsors or Patreon; no separate
sponsor package is needed. Pass `--no-sparkle` to omit updates or
`--feed-url` to test another feed (see
[Releasing XenNative](releasing.md#updates-and-sparkle)).

## Dashboard checks and UI work

`make test` runs the dashboard's unit tests followed by its headless UI tests.
The UI tests drive a Chromium-based browser from `/Applications` — Google
Chrome, Chromium, Helium, Brave or Edge. Set `BLADES_BROWSER` to another
executable if needed. Node.js 22.18 or later and pnpm 12 or later are required.

After changing the dashboard, run `make frontend` to rebuild the checked-in
`src/xenia/app/blades_ui/dist` (and the native menu strings), then `make check`
to verify the generated files. If you edit `design/tokens.json`, run
`make tokens`. See the [dashboard README](../src/xenia/app/blades_ui/README.md)
for the full workflow.

## Code style

C++ follows the inherited Xenia style and the repository `.clang-format`.
Format changed lines with `clang-format`, or use `make format` to apply
`git clang-format` to the lines changed since `HEAD` in `src`;
`make format-check` shows the changes that would be made without editing the
files.

## More for developers

- [Architecture](architecture.md): how the app, emulator and dashboard fit
  together.
- [Releasing XenNative](releasing.md): versioning, signing, notarization and the
  public release checklist.
- [Dashboard README](../src/xenia/app/blades_ui/README.md): developing and
  testing the app's front end.
- [Documentation index](README.md): the rest of the documentation.
