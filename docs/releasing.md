# Releasing XenNative

This checklist covers preparing and publishing a public XenNative build. It
assumes a clean `main` branch on an Apple silicon Mac with Xcode, Homebrew,
Node.js 22.18+, pnpm 12+ and the submodules initialised. XenNative ships Apple silicon
(`arm64`) builds only; the packager verifies every bundled binary is `arm64`
and compatible with the 15.0 deployment target.

## Automated GitHub builds (recommended)

Release builds are manual: pushing a release tag (`xennative-<version>`) does
not publish anything. After pushing `main` and the tag, run
`.github/workflows/release.yml` manually (`workflow_dispatch`) with that tag on
GitHub's Apple silicon `macos-15` runner:

```sh
gh workflow run release.yml -R YanxReal/XenNative -f tag=xennative-1.0.0
```

It builds the app, packages the ad-hoc DMG with
Sparkle and the default update feed, generates the SHA-256 file and signed
`appcast.xml`, then creates or updates the GitHub Release with the release
notes, DMG, checksum and appcast. The build does not need a local Mac: the
repository secret below and the pushed tag are enough. The secret stays with
the GitHub repository after you move to another computer, so publishing
releases there does not require setting up the Sparkle key again.

One-time secret setup (already configured as `SPARKLE_ED_KEY`; repeat only if
the secret is missing or rotating). It needs a Mac that has the Sparkle signing
key in its login keychain under account `xennative`:

```sh
umask 077
tools/build/fetch_sparkle.sh
SPARKLE_TOOLS=build/sparkle/Sparkle-2.10.0/x
"${SPARKLE_TOOLS}/bin/generate_keys" --account xennative \
  -x /tmp/xennative-sparkle-key
gh secret set SPARKLE_ED_KEY -R YanxReal/XenNative < /tmp/xennative-sparkle-key
rm -f /tmp/xennative-sparkle-key
```

- **Back up the key.** Keep the exported private key in a password manager or
  encrypted backup, never in the repositories. Losing it prevents signing
  future appcasts without rotating the public key and shipping a new app.
- **Moving to another Mac:** install Sparkle tools with
  `tools/build/fetch_sparkle.sh`, then import the backup with
  `build/sparkle/Sparkle-2.10.0/x/bin/generate_keys --account xennative -f <backup-file>`.
  GitHub Actions can keep building and signing releases with `SPARKLE_ED_KEY`
  even if the local keychain is empty; the backup is for recovery/rotation.
- **Manual workflow:** the numbered checklist below still works locally if
  Actions is unavailable or you need a custom build. The automated workflow
  and the manual checklist produce the same asset names and appcast format.

### Development pre-releases

Development pre-releases are built from `main`; there is no separate
development branch, and they are not published automatically on push. After
pushing a commit to `main`, run `.github/workflows/dev-release.yml` manually
with `workflow_dispatch` (or an equivalent `gh workflow run`). It builds the
arm64 development channel with the public pre-release icon and Sparkle's dev
feed, publishes a `dev-<run_number>` GitHub prerelease (DMG, `.sha256`, and
notes generated from the commits since the last release plus the Sponsors
section), and updates the rolling `dev-channel` prerelease whose `appcast.xml`
asset is the development update feed. Development prereleases are marked as
prereleases and never become GitHub's latest release, so the stable feed is
unaffected. Before pushing a commit to `main`, a locally built development
package can be shared with sponsors manually; tagging `xennative-*` on `main`
still produces the stable release.

To promote a commit that was previously published as a dev pre-release into a
stable release, make sure `docs/releases/<version>.md` (plus any `CHANGELOG.md`
and `docs/release-history.md` updates) is present in the commit to release, add
and push the `xennative-<version>` tag, then manually run `Release macOS app`
with that tag. The release build recalculates the version from the tag as the
pure `X.Y.Z`, uses the release channel, normal icon and stable feed; the old
`dev-*` prerelease remains as history. The dev workflow refuses to publish a
pre-release from a `main` HEAD that already carries an `xennative-*` tag.

## 1. Choose the version

Release tags follow `xennative-<version>`, using three numeric components
(for example `xennative-1.0.0`). XenNative follows its own release history:
increase the patch, minor or major number according to the scope of the
release. A release commit carries the tag, and commits made after a tag
report `<version>+<count>` development versions until the next release tag.

```sh
git checkout main
git pull --ff-only
git status --short          # must be empty
git tag -l 'xennative-*'
```

If `main` is ready but has no tag yet, decide the version now.
`tools/build/generate_version_header.py` derives the app version from the tags
of the built commit, and `package_mac.sh` uses the same value for
`CFBundleShortVersionString` unless `--version` overrides it.

## 2. Prepare the tree

```sh
make setup
(cd src/xenia/app/blades_ui && pnpm audit --audit-level low)
make check
make test
```

`make check` must pass: the dashboard's types, translations, generated design
tokens, checked-in `dist/` and native menu strings must all match their
sources. If `dist/` or `src/xenia/app/localization/` is stale, run
`make frontend` and commit the result before tagging. If
`design-tokens.css` is stale, run `make tokens` and commit the generated CSS.

For a C++ change, configure a build with tests enabled and run them:

```sh
cmake --preset default -DXENIA_BUILD_TESTS=ON
cmake --build build --config Release -j 8
ctest --test-dir build -C Release --output-on-failure
```

## 3. Build the app

```sh
make build
lipo -archs build/bin/macOS/Release/XenNative
```

The `lipo` output must be `arm64`. The preset configures Apple silicon only,
and `package_mac.sh` will reject the build if the executable or any bundled
library is not arm64-only.

## 4. Package

Ad-hoc builds for local testing:

```sh
make package
```

Versioned ad-hoc build:

```sh
make release VERSION=1.0.0
```

Developer ID signing plus notarization: copy `.env.example` to `.env` and fill
in `APPLE_SIGNING_IDENTITY`, `APPLE_TEAM_ID`, `APPLE_ID` and
`APPLE_PASSWORD`, then run:

```sh
make release VERSION=1.0.0 NOTARIZE=1
```

`tools/build/package_mac.sh` also accepts `--config`, `--adhoc`, `--notarize`,
`--version`, `--channel`, `--icon`, `--feed-url` and `--no-sparkle` directly.
The Make targets sign ad-hoc by default, so `NOTARIZE=1` is what switches
them to Developer ID signing and notarization. `--channel` records the build
channel in `Info.plist` (`XNBuildChannel`) so the dashboard can choose the
release or development support card. Development builds automatically use the
public pre-release icon (`src/xenia/app/xennative-prerelease.icns`) and
release builds use `src/xenia/app/xennative.icns`; `--icon` overrides either
for that package without changing the repository's defaults. Every package
also includes the encrypted sponsor icon asset
(`assets/mac-icon/xennative-sponsor.pak`), unlocked at runtime by verified
sponsor accounts.

The packager writes:

- `build/dist/XenNative.app`
- `build/dist/XenNative.dmg`, containing the app, the Applications shortcut and
  `README.txt` with English and Spanish install and quarantine-removal steps
- the executable inside the app, which is `arm64` only

It thins the bundled dylibs (dxilconv and Apple's Metal Shader Converter) to
`arm64`, verifies every shipping binary is `arm64`, and checks each binary's
deployment target against the app's 15.0 minimum.

Verify the signature and bundle:

```sh
codesign --verify --deep --strict --verbose=1 build/dist/XenNative.app
spctl --assess --type execute --verbose build/dist/XenNative.app   # notarized only
/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' \
  build/dist/XenNative.app/Contents/Info.plist
/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' \
  build/dist/XenNative.app/Contents/Info.plist
lipo -archs build/dist/XenNative.app/Contents/MacOS/XenNative
```

For a local install test:

```sh
rm -rf /Applications/XenNative.app
ditto build/dist/XenNative.app /Applications/XenNative.app
xattr -dr com.apple.quarantine /Applications/XenNative.app
open -a /Applications/XenNative.app
```

Check the first-run data root:

```sh
ls -la ~/XenNative
grep -E 'Storage root|Content root|Save root' ~/XenNative/logs/xenia.log
cat ~/XenNative/game_folders.toml
```

`game_folders.toml` must list `<data root>/games` first and as `default`.

## 5. Checksums, release notes and appcast

```sh
mkdir -p build/releases
cp build/dist/XenNative.dmg build/releases/XenNative-1.0.0.dmg
shasum -a 256 build/releases/XenNative-1.0.0.dmg \
  > build/releases/XenNative-1.0.0.dmg.sha256
```

Write the user-visible changes in `docs/releases/<version>.md`. Keep the notes
in the repository and paste the same text into the GitHub release. Use
absolute repository links in release notes so they work on the GitHub release
page. Do not claim a fix that was not tested.

Every release description should include:

- the asset names (`XenNative-<version>.dmg`, its `.sha256` file and the
  automatic update via the GitHub release appcast) and how to verify the
  checksum;
- requirements (Apple silicon, macOS 15 or later);
- install steps;
- **Gatekeeper and quarantine instructions**: for an ad-hoc build, explain
  **System Settings → Privacy & Security → Open Anyway** and the Terminal
  command `xattr -dr com.apple.quarantine /Applications/XenNative.app` (plus
  `xattr -cr /Applications/XenNative.app` if macOS reports the app as damaged);
  for a Developer ID/notarized build, state that it is notarized;
- highlights, known issues and links to the user guide, troubleshooting and
  compatibility pages.
- a link to the automatic updates section / `appcast.xml` asset if useful for
  readers upgrading from earlier versions.

The GitHub workflows append `## Contributors` and `## Sponsors` sections to
the release body and embedded update notes automatically from
[`CONTRIBUTORS.md`](../CONTRIBUTORS.md) and [`sponsors.md`](../sponsors.md)
using `tools/build/release_notes.py`. Edit those files to maintain the lists;
do not paste names into individual release files. Order matters: higher-impact
contributors and higher support levels can be moved up.

Generate the signed Sparkle appcast after preparing the release notes beside
the DMG:

```sh
python3 tools/build/release_notes.py --sponsors sponsors.md \
  --contributors CONTRIBUTORS.md \
  --base docs/releases/1.0.0.md --out build/releases/XenNative-1.0.0.md
tools/build/sparkle_appcast.sh build/releases
```

This verifies the signing key, writes `build/releases/appcast.xml` with the
DMG's EdDSA signature and version metadata, and points the download URL at the
release tag.

## 6. Tag and publish

Tag the release commit and push `main` and the tag (pushing the tag does not
publish by itself):

```sh
git tag -a xennative-1.0.0 -m "XenNative 1.0.0"
git push origin main
git push origin xennative-1.0.0
gh workflow run release.yml -R YanxReal/XenNative -f tag=xennative-1.0.0
```

Create the GitHub release from the tag and attach:

- `XenNative-<version>.dmg`
- `XenNative-<version>.dmg.sha256`
- `appcast.xml` (required: existing apps read the latest release's appcast)

The packager names its output `XenNative.dmg`; if you rename the files for the
release assets, compute the checksum for the final file name. The release page
should link the release notes and state whether the build is ad-hoc or
Developer ID/notarized.

## Updates and Sparkle

Release packages bundle Sparkle and use the stable feed URL
`https://github.com/YanxReal/XenNative/releases/latest/download/appcast.xml`
by default. Development packages bundle Sparkle with the dev feed URL
`https://github.com/YanxReal/XenNative/releases/download/dev-channel/appcast.xml`
and update from `dev-*` pre-releases. `--no-sparkle` leaves the updater out of
any build, and `--feed-url <url>` overrides the feed. The same Sparkle EdDSA
keypair (and therefore the same `SUPublicEDKey`) signs and verifies both the
stable and dev appcasts; the separate feeds keep the channels apart. The
dashboard asks users on first launch whether to check when XenNative opens
(default), weekly, monthly or never; `XenNative → Check for Updates…` and
**Settings → Updates** also trigger or configure checks. Release builds follow
the Stable channel by default and development pre-releases follow the
Development channel; **Settings → Updates → Update channel** lets the user
override that per install (persisted in the `update_channel` config setting)
and Sparkle switches its feed at runtime without restarting. Updates are
offered and nothing is installed without asking.

All users share the same release build and stable updates; there is no
sponsor-only build or private update feed. Optional sponsor accounts are
verified inside the app: **Settings → Sponsors** (above About XenNative) can
sign in with GitHub Sponsors (device flow) or Patreon (OAuth 2.0 with PKCE in
the default browser and a loopback callback on `127.0.0.1:27487`). Sessions
are stored encrypted. A verified active membership unlocks the
encrypted sponsor icon (`assets/mac-icon/xennative-sponsor.pak`) for Dock,
app switcher, About and the Finder bundle icon, and switches the support card
to the sponsor thank-you; signing out or losing the membership restores the
regular icon and card.

Every new stable GitHub release must include the signed `appcast.xml`
generated from its DMG, as described in section 5. GitHub's
`releases/latest/download/` URL then serves the new feed automatically to
existing installs. The dev workflow overwrites the `dev-channel` prerelease's
`appcast.xml` asset with the signed dev feed after each build; prereleases are
excluded from `releases/latest`, so the stable channel is untouched. If a
feed URL is ever hosted elsewhere, pass `--feed-url <url>` to `package_mac.sh`
for that build so its `SUFeedURL` points there.

The EdDSA signing key is stored in the login keychain under account
`xennative`; its public half is
[`tools/build/sparkle_public_ed_key.txt`](../tools/build/sparkle_public_ed_key.txt)
and is baked into `Info.plist` as `SUPublicEDKey` by `package_mac.sh`. Never
commit the private key. Back it up securely with:

```sh
build/sparkle/Sparkle-2.10.0/x/bin/generate_keys --account xennative \
  -x <secure-backup-file>
```

If the key is lost, updates signed with the old appcast cannot be verified;
rotating it requires generating a new key, updating the public-key file and
shipping a new build.

## After the release

- Keep the old DMG until the next release has been verified.
- Update `CHANGELOG.md` with the release date.
- Open a follow-up issue for anything deferred.
- If a regression is found, publish a new patch version; do not rewrite a
  published tag.

## CI

`.github/workflows/checks.yml` runs the dashboard lint and test jobs on every
push and pull request, plus a repository job that syntax-checks the scripts
under `tools/`, runs `tools/docs/check_links.py` and verifies the README
images.

`.github/workflows/release.yml` is manual only (`workflow_dispatch` with a
tag input); pushing `xennative-*` tags does not trigger it. It runs on the
arm64 `macos-15` runner, builds the app, appends the Sponsors section from
`sponsors.md` to the release notes and embedded update notes, packages it with
Sparkle, signs `appcast.xml` with the `SPARKLE_ED_KEY` secret, and publishes
the GitHub Release assets.

`.github/workflows/dev-release.yml` is manual only (`workflow_dispatch`); it
does not run on pushes. It builds the development channel from `main` with the public
pre-release icon and the dev-channel feed, publishes a `dev-<run_number>`
prerelease with the DMG, checksum and commit-generated notes plus the Sponsors
section, and updates the rolling `dev-channel` prerelease with the signed
`appcast.xml` used by development builds for automatic updates. Its
prereleases are never marked latest and do not affect the stable feed.
