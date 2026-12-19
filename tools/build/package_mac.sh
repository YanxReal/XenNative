#!/usr/bin/env bash
#
# package_mac.sh - Assemble a distributable, Developer-ID-signed macOS app bundle
# (XenNative.app) and a .dmg from an already-built bare XenNative binary.
#
# This is a release-time step; it does NOT change the dev build. The bare binary
# produced by `cmake --build` keeps working as-is. See docs/building.md and
# docs/releasing.md for the full build and release workflow.
#
# Usage:
#   tools/build/package_mac.sh [--config Release|Checked|Debug] [--notarize] [--adhoc]
#                              [--version <str>] [--channel release|development]
#                              [--icon <path.icns>] [--feed-url <url>] [--no-sparkle]
#
#   --config       Build config to package (default: Release).
#   --version      CFBundleShortVersionString. Default: from the tags of the
#                  built commit (generate_version_header.py): "1.0.0" on the
#                  release tag xennative-1.0.0, "1.0.1-test1" on an internal
#                  tag, "1.0.0+3" three commits after a tag. CFBundleVersion is
#                  the built commit's date, YYYYMMDDHHMM in UTC: Sparkle
#                  orders releases by it.
#   --channel      Build channel stored as XNBuildChannel in Info.plist
#                  (release or development; legacy "sponsor" is accepted for
#                  local testing). Default: inferred from the version (pure
#                  X.Y.Z is release; +N, pre-releases and dev are development).
#   --icon         Override the app icon copied into the bundle. Default:
#                  src/xenia/app/xennative-prerelease.icns for development
#                  builds, src/xenia/app/xennative.icns otherwise; the file is
#                  copied as xennative.icns and signed with the bundle.
#   --feed-url     Override the Sparkle appcast URL. Default: the stable
#                  GitHub Releases feed for release builds and the dev-channel
#                  feed
#                  (https://github.com/YanxReal/XenNative/releases/download/dev-channel/appcast.xml)
#                  for development builds. See sparkle_appcast.sh.
#   --no-sparkle   Leave the updater out (no Sparkle.framework, no feed): the
#                  app then has no Check for Updates and never looks.
#   --notarize     Submit to Apple notarytool + staple (default: OFF). Uses
#                  APPLE_ID / APPLE_PASSWORD / APPLE_TEAM_ID from .env.
#   --adhoc        Sign ad-hoc instead of Developer ID (no .env identity required).
#
# The bundle is Apple silicon (arm64) only: the app executable and every
# bundled library are verified to contain only the arm64 slice.
#
# Signing config is read from a gitignored .env at the repo root (see .env.example).

set -euo pipefail

# --- Locate repo root (this script lives in tools/build/) -------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

CONFIG="Release"
DO_NOTARIZE=0
ADHOC=0
CHANNEL_OVERRIDE=""
ICON_OVERRIDE=""
DEFAULT_FEED_URL="https://github.com/YanxReal/XenNative/releases/latest/download/appcast.xml"
DEFAULT_DEV_FEED_URL="https://github.com/YanxReal/XenNative/releases/download/dev-channel/appcast.xml"
FEED_URL=""
FEED_URL_OVERRIDE=""
WITH_SPARKLE=1
while [[ $# -gt 0 ]]; do
  case "$1" in
    --config) CONFIG="$2"; shift 2 ;;
    --notarize) DO_NOTARIZE=1; shift ;;
    --adhoc) ADHOC=1; shift ;;
    --version) SHORT_VERSION_OVERRIDE="$2"; shift 2 ;;
    --channel) CHANNEL_OVERRIDE="$2"; shift 2 ;;
    --icon) ICON_OVERRIDE="$2"; shift 2 ;;
    --feed-url) FEED_URL_OVERRIDE="$2"; shift 2 ;;
    --no-sparkle) WITH_SPARKLE=0; shift ;;
    *) echo "error: unknown arg '$1'" >&2; exit 2 ;;
  esac
done
APP_NAME="XenNative"
BUNDLE_EXEC="XenNative"
BIN_DIR="${REPO_ROOT}/build/bin/macOS/${CONFIG}"
BIN_PATH="${BIN_DIR}/${BUNDLE_EXEC}"
VERSION_H="${REPO_ROOT}/build/version.h"
DIST_DIR="${REPO_ROOT}/build/dist"
APP_DIR="${DIST_DIR}/${APP_NAME}.app"
CONTENTS="${APP_DIR}/Contents"
PLIST_IN="${REPO_ROOT}/src/xenia/app/Info.plist.in"
ENTITLEMENTS="${REPO_ROOT}/src/xenia/app/xenia.dist.entitlements"
ICON_SRC="${REPO_ROOT}/src/xenia/app/xennative.icns"
CREDITS_SRC="${REPO_ROOT}/src/xenia/app/Credits.rtf"
SPONSOR_ASSET_SRC="${REPO_ROOT}/assets/mac-icon/xennative-sponsor.pak"

log() { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31merror:\033[0m %s\n' "$*" >&2; exit 1; }

[[ -z "${CHANNEL_OVERRIDE}" || "${CHANNEL_OVERRIDE}" =~ ^(release|development|sponsor)$ ]] \
  || die "--channel must be release, development or sponsor (got: ${CHANNEL_OVERRIDE})"
if [[ -n "${ICON_OVERRIDE}" ]]; then
  [[ -f "${ICON_OVERRIDE}" ]] || die "--icon file not found: ${ICON_OVERRIDE}"
  ICON_SRC="$(cd "$(dirname "${ICON_OVERRIDE}")" && pwd)/$(basename "${ICON_OVERRIDE}")"
fi

# --- Preconditions ----------------------------------------------------------
[[ -x "${BIN_PATH}" ]] || die "built binary not found: ${BIN_PATH}
  build it first with 'make build' (or cmake --build build --config ${CONFIG} --target xenia-app)"
[[ -f "${PLIST_IN}" ]] || die "missing Info.plist template: ${PLIST_IN}"
[[ -f "${ENTITLEMENTS}" ]] || die "missing entitlements: ${ENTITLEMENTS}"
BIN_ARCHS="$(lipo -archs "${BIN_PATH}" 2>/dev/null || true)"
[[ "${BIN_ARCHS}" == "arm64" ]] || die "${BIN_PATH} must be an Apple silicon (arm64) binary (got: ${BIN_ARCHS:-not a Mach-O binary})"

# --- Version strings from build/version.h -----------------------------------
get_define() { sed -n "s/^#define $1 \"\\(.*\\)\"/\\1/p" "${VERSION_H}" 2>/dev/null | head -1; }
COMMIT_SHORT="$(get_define XE_BUILD_COMMIT_SHORT)"; COMMIT_SHORT="${COMMIT_SHORT:-unknown}"
BRANCH="$(get_define XE_BUILD_BRANCH)"; BRANCH="${BRANCH:-unknown}"
COMMIT_FULL="$(get_define XE_BUILD_COMMIT)"
# The version the built commit's release tags give it (xennative-1.0.0 ->
# 1.0.0, later commits 1.0.0+N), the same rule the app's version.h follows.
TAG_VERSION="$(XENNATIVE_VERSION= python3 "${REPO_ROOT}/tools/build/generate_version_header.py" \
  --source-root "${REPO_ROOT}" --print-version "${COMMIT_FULL:-HEAD}" 2>/dev/null | cut -d' ' -f1)"
SHORT_VERSION="${SHORT_VERSION_OVERRIDE:-${TAG_VERSION:-dev}}"
if [[ -n "${CHANNEL_OVERRIDE}" ]]; then
  BUILD_CHANNEL="${CHANNEL_OVERRIDE}"
elif [[ "${SHORT_VERSION}" != "dev" && "${SHORT_VERSION}" != *"+"* && "${SHORT_VERSION}" != *"-"* ]]; then
  BUILD_CHANNEL="release"
else
  BUILD_CHANNEL="development"
fi
# Development/pre-release builds use the public pre-release icon by default;
# an explicit --icon still wins.
if [[ -z "${ICON_OVERRIDE}" && "${BUILD_CHANNEL}" == "development" ]]; then
  ICON_SRC="${REPO_ROOT}/src/xenia/app/xennative-prerelease.icns"
  [[ -f "${ICON_SRC}" ]] || die "missing pre-release icon: ${ICON_SRC}"
fi
SPARKLE_OMIT_REASON="--no-sparkle"
if [[ "${WITH_SPARKLE}" -eq 1 ]]; then
  if [[ "${BUILD_CHANNEL}" == "development" ]]; then
    # Development builds follow the rolling prerelease dev channel.
    FEED_URL="${FEED_URL_OVERRIDE:-${DEFAULT_DEV_FEED_URL}}"
  else
    FEED_URL="${FEED_URL_OVERRIDE:-${DEFAULT_FEED_URL}}"
  fi
fi
# Sparkle compares CFBundleVersion to decide what is newer, so it must grow
# with every release: use the built commit's committer date, YYYYMMDDHHMM
# in UTC.
BUILD_VERSION="$(TZ=UTC git -C "${REPO_ROOT}" log -1 --format=%cd \
  --date=format-local:%Y%m%d%H%M "${COMMIT_FULL:-HEAD}" 2>/dev/null)" \
  && [[ -n "${BUILD_VERSION}" ]] \
  || die "cannot read the date of ${COMMIT_FULL:-HEAD} for CFBundleVersion"

# ===========================================================================
# 1. Assemble the bundle skeleton
# ===========================================================================
log "Assembling ${APP_NAME}.app (config=${CONFIG}, commit=${COMMIT_SHORT})"
rm -rf "${APP_DIR}"
mkdir -p "${CONTENTS}/MacOS" "${CONTENTS}/Frameworks" "${CONTENTS}/Resources"

# Copy one dynamic library as an Apple silicon-only (arm64) file. A prebuilt
# multi-architecture library is thinned; anything without an arm64 slice is
# rejected.
thin_arm64() {
  local src="$1" dst="$2" archs
  archs="$(lipo -archs "${src}" 2>/dev/null || true)"
  grep -qw arm64 <<<"${archs}" \
    || die "${src} has no arm64 slice (got: ${archs:-not a Mach-O binary})"
  if [[ "${archs}" == "arm64" ]]; then
    cp "${src}" "${dst}"
  else
    lipo -thin arm64 "${src}" -output "${dst}"
  fi
  chmod u+w "${dst}"
}

# Drop every absolute LC_RPATH the dev build baked in (they point into this
# checkout); the bundle resolves @rpath through ../Frameworks only.
strip_abs_rpaths() {
  local bin="$1" rp
  while read -r rp; do
    [[ "${rp}" == /* ]] || continue
    install_name_tool -delete_rpath "${rp}" "${bin}"
  done < <(otool -l "${bin}" | awk '/LC_RPATH/{f=1} f&&/path /{print $2; f=0}')
}
cp "${BIN_PATH}" "${CONTENTS}/MacOS/${BUNDLE_EXEC}"
chmod u+w "${CONTENTS}/MacOS/${BUNDLE_EXEC}"
strip_abs_rpaths "${CONTENTS}/MacOS/${BUNDLE_EXEC}"
# Ensure the executable can resolve @rpath against its bundled Frameworks.
install_name_tool -add_rpath "@executable_path/../Frameworks" \
  "${CONTENTS}/MacOS/${BUNDLE_EXEC}" 2>/dev/null || true
[[ -f "${ICON_SRC}" ]] && cp "${ICON_SRC}" "${CONTENTS}/Resources/xennative.icns" \
  || log "warning: no icon at ${ICON_SRC}; bundle will use the generic icon"
# Credits.rtf mirrors the credits the app gives the standard About panel at
# run time (src/xenia/ui/window_mac.mm), and is the fallback Apple reads if
# that panel is shown without them. RTF (vs HTML) leaves body text uncolored
# so it stays readable in both light and dark mode.
[[ -f "${CREDITS_SRC}" ]] && cp "${CREDITS_SRC}" "${CONTENTS}/Resources/Credits.rtf" \
  || log "warning: no Credits.rtf at ${CREDITS_SRC}; About panel will show no credits"
# Encrypted sponsor icon, decrypted in memory only after a sponsor account is
# verified. The public repository never contains the plaintext artwork.
if [[ -f "${SPONSOR_ASSET_SRC}" ]]; then
  cp "${SPONSOR_ASSET_SRC}" "${CONTENTS}/Resources/xennative-sponsor.pak"
else
  log "warning: no encrypted sponsor asset at ${SPONSOR_ASSET_SRC}"
fi
# The Preferences blades (src/xenia/app/blades_ui, built into its dist/) and
# the built-in per-title configs, both read from Contents/Resources by the
# binary (BladesOverlay::FindPageRoot, config::LoadGameConfig).
BLADES_SRC="${REPO_ROOT}/src/xenia/app/blades_ui/dist"
if [[ -f "${BLADES_SRC}/index.html" ]]; then
  cp -R "${BLADES_SRC}" "${CONTENTS}/Resources/blades"
else
  log "warning: no built Preferences page at ${BLADES_SRC}; run pnpm run build in src/xenia/app/blades_ui"
fi
# The menus, About panel, alert and open-panel titles in each language the
# dashboard has (<code>.lproj/Localizable.strings, generated from its
# catalogs by pnpm run build in src/xenia/app/blades_ui). AppKit picks the
# Mac's language from these; the system's own panels follow it.
LOCALIZATION_SRC="${REPO_ROOT}/src/xenia/app/localization"
if compgen -G "${LOCALIZATION_SRC}/*.lproj" > /dev/null; then
  cp -R "${LOCALIZATION_SRC}"/*.lproj "${CONTENTS}/Resources/"
else
  log "warning: no localizations at ${LOCALIZATION_SRC}; run pnpm run build in src/xenia/app/blades_ui"
fi
cp -R "${REPO_ROOT}/docs/game_configs" "${CONTENTS}/Resources/game_configs"
cp -R "${REPO_ROOT}/docs/game_patches" "${CONTENTS}/Resources/game_patches"

# Info.plist from template with version substitution.
sed -e "s/@SHORT_VERSION@/${SHORT_VERSION}/g" \
    -e "s/@BUILD_VERSION@/${BUILD_VERSION}/g" \
    -e "s/@BUILD_CHANNEL@/${BUILD_CHANNEL}/g" \
    "${PLIST_IN}" > "${CONTENTS}/Info.plist"

# ===========================================================================
# 1b. App updates: Sparkle.framework and its feed. The app loads the framework
#     at run time (src/xenia/ui/updater_mac.mm) only when the bundle carries
#     it and names a feed. Sparkle's own first-check prompt is off: the
#     dashboard asks on first launch instead (check_for_updates_asked).
# ===========================================================================
# Release and development builds bundle Sparkle by default: development
# builds use the dev-channel prerelease feed, release builds use the stable
# GitHub Releases feed; --no-sparkle omits it for any build.
if [[ "${WITH_SPARKLE}" -eq 1 ]]; then
  SPARKLE_DIR="$("${SCRIPT_DIR}/fetch_sparkle.sh")" || die "could not fetch Sparkle"
  ED_KEY_FILE="${SCRIPT_DIR}/sparkle_public_ed_key.txt"
  ED_KEY="$(tr -d '[:space:]' < "${ED_KEY_FILE}" 2>/dev/null)"
  [[ -n "${ED_KEY}" ]] || die "no Sparkle public key in ${ED_KEY_FILE}"
  log "Bundling Sparkle ($(basename "$(dirname "${SPARKLE_DIR}")")), feed ${FEED_URL}"
  ditto "${SPARKLE_DIR}/Sparkle.framework" "${CONTENTS}/Frameworks/Sparkle.framework"
  # The XPC services exist for sandboxed apps; this one is not sandboxed.
  rm -rf "${CONTENTS}/Frameworks/Sparkle.framework/Versions/B/XPCServices" \
         "${CONTENTS}/Frameworks/Sparkle.framework/XPCServices"
  PB=/usr/libexec/PlistBuddy
  "${PB}" -c "Add :SUFeedURL string ${FEED_URL}" "${CONTENTS}/Info.plist"
  "${PB}" -c "Add :SUPublicEDKey string ${ED_KEY}" "${CONTENTS}/Info.plist"
  "${PB}" -c "Add :SUEnableAutomaticChecks bool false" "${CONTENTS}/Info.plist"
  "${PB}" -c "Add :SUVerifyUpdateBeforeExtraction bool true" "${CONTENTS}/Info.plist"
else
  log "Leaving out Sparkle (${SPARKLE_OMIT_REASON}): no app updates"
fi

# ===========================================================================
# 2. Bundle the Metal shader helpers when the binary links them: dxilconv
#    (DXBC -> DXIL, built from the DXC fork) and Apple's Metal Shader
#    Converter. Both are @rpath references, resolved in the dev tree through
#    absolute LC_RPATH entries that must not ship.
# ===========================================================================
METAL_LIBS=()
if otool -L "${CONTENTS}/MacOS/${BUNDLE_EXEC}" | grep -q "@rpath/libdxilconv.dylib"; then
  log "Bundling native-Metal helpers (dxilconv + Metal Shader Converter)"
  DXILCONV_ARM64="${REPO_ROOT}/third_party/DirectXShaderCompiler/build_dxilconv_macos/lib/libdxilconv.dylib"
  MSC_SRC="${REPO_ROOT}/third_party/metal-shader-converter/lib/libmetalirconverter.dylib"
  [[ -f "${DXILCONV_ARM64}" ]] || die "libdxilconv.dylib not built at ${DXILCONV_ARM64}"
  [[ -f "${MSC_SRC}" ]] || die "libmetalirconverter.dylib not found at ${MSC_SRC}"
  thin_arm64 "${DXILCONV_ARM64}" "${CONTENTS}/Frameworks/libdxilconv.dylib"
  thin_arm64 "${MSC_SRC}" "${CONTENTS}/Frameworks/libmetalirconverter.dylib"
  install_name_tool -id "@rpath/libdxilconv.dylib" "${CONTENTS}/Frameworks/libdxilconv.dylib"
  install_name_tool -id "@rpath/libmetalirconverter.dylib" "${CONTENTS}/Frameworks/libmetalirconverter.dylib"
  METAL_LIBS=(libdxilconv.dylib libmetalirconverter.dylib)
fi

# Discord Social SDK: optional Rich Presence runtime. Distributed by Discord
# under its own terms (not committed to this repository). If a developer has
# supplied their own copy it is detected by CMake and bundled here; otherwise
# packaging proceeds normally with Discord Rich Presence disabled.
DISCORD_SDK_DIR="${XENNATIVE_DISCORD_SOCIAL_SDK_DIR:-${REPO_ROOT}/third_party/discord_social_sdk}"
DISCORD_SDK_DYLIB="${DISCORD_SDK_DIR}/lib/release/libdiscord_partner_sdk.dylib"
DISCORD_SDK_VERSION=""
if [[ -f "${DISCORD_SDK_DIR}/include/discordpp.h" && -f "${DISCORD_SDK_DYLIB}" ]]; then
  [[ -f "${DISCORD_SDK_DIR}/License-Notices.txt" ]] \
    || die "Discord Social SDK at ${DISCORD_SDK_DIR} is missing License-Notices.txt."
  log "Bundling Discord Social SDK from ${DISCORD_SDK_DIR}"
  thin_arm64 "${DISCORD_SDK_DYLIB}" "${CONTENTS}/Frameworks/libdiscord_partner_sdk.dylib"
  install_name_tool -id "@rpath/libdiscord_partner_sdk.dylib" \
    "${CONTENTS}/Frameworks/libdiscord_partner_sdk.dylib"
  DISCORD_SDK_VERSION="$(tr -d '[:space:]' < "${DISCORD_SDK_DIR}/VERSION" 2>/dev/null || true)"
else
  log "Discord Social SDK not supplied; packaging without Discord Rich Presence"
fi

# Provenance: record what we bundled.
cat > "${CONTENTS}/Resources/VERSIONS.txt" <<EOF
XenNative ${SHORT_VERSION} (${BRANCH} ${COMMIT_SHORT})
Build channel    : ${BUILD_CHANNEL}
EOF
if [[ "${WITH_SPARKLE}" -eq 1 ]]; then
  echo "Bundled Sparkle  : ${SPARKLE_DIR} (feed ${FEED_URL})" >> "${CONTENTS}/Resources/VERSIONS.txt"
fi
if [[ ${#METAL_LIBS[@]} -gt 0 ]]; then
  cat >> "${CONTENTS}/Resources/VERSIONS.txt" <<EOF
Bundled dxilconv : ${DXILCONV_ARM64}
Bundled MSC      : ${MSC_SRC}
EOF
fi
if [[ -n "${DISCORD_SDK_VERSION}" ]]; then
  echo "Discord Social SDK : ${DISCORD_SDK_VERSION} (${DISCORD_SDK_DIR})" \
    >> "${CONTENTS}/Resources/VERSIONS.txt"
else
  echo "Discord Social SDK : not bundled (Discord Rich Presence disabled)" \
    >> "${CONTENTS}/Resources/VERSIONS.txt"
fi

# Third-party notices for System > About > Acknowledgements, beside the page.
# Strict: every license must be readable, and every third-party library on
# the executable's link line and every bundled binary must have an entry in
# docs/acknowledgements/manifest.json.
log "Collecting third-party notices"
BUNDLED_NAMES=()
for f in "${CONTENTS}/Frameworks/"*; do BUNDLED_NAMES+=("$(basename "$f")"); done
ACK_ARGS=(--out "${CONTENTS}/Resources/blades/acknowledgements.json" --strict
          --link-ninja "${REPO_ROOT}/build/CMakeFiles/impl-${CONFIG}.ninja"
          --bundled "${BUNDLED_NAMES[@]}")
[[ "${WITH_SPARKLE}" -eq 1 ]] && ACK_ARGS+=(--sparkle-dir "${SPARKLE_DIR}")
python3 "${SCRIPT_DIR}/collect_licenses.py" "${ACK_ARGS[@]}" \
  || die "third-party notices incomplete (see above)"

# Confirm nothing in the bundle points back at an absolute Cellar/host path.
log "Verifying in-bundle dylib references"
if otool -L "${CONTENTS}/MacOS/${BUNDLE_EXEC}" "${CONTENTS}/Frameworks/"*.dylib \
     | grep -E "^[[:space:]]" | grep -E "/usr/local/|/opt/homebrew/|/Cellar/|${REPO_ROOT}" ; then
  die "bundle still references absolute host paths (see above)"
fi
if otool -l "${CONTENTS}/MacOS/${BUNDLE_EXEC}" | awk '/LC_RPATH/{f=1} f&&/path /{print $2; f=0}' | grep -E "^/" ; then
  die "executable still carries absolute LC_RPATH entries (see above)"
fi

# Report and enforce Apple silicon-only slices in the shipping binaries.
log "Bundle architectures:"
for f in "${CONTENTS}/MacOS/${BUNDLE_EXEC}" "${CONTENTS}/Frameworks/"*.dylib; do
  archs="$(lipo -archs "$f")"
  printf '    %-22s %s\n' "$(basename "$f")" "${archs}"
  [[ "${archs}" == "arm64" ]] \
    || die "$(basename "$f") must be an Apple silicon (arm64) binary (got: ${archs})"
done
log "Apple silicon verified: all shipping binaries are arm64"

# Every shipping Mach-O (every slice) must load on the app's minimum macOS: a
# dependency built for a newer one fails to load there.
MIN_MACOS="$(/usr/libexec/PlistBuddy -c "Print :LSMinimumSystemVersion" "${CONTENTS}/Info.plist")" \
  || die "Info.plist has no LSMinimumSystemVersion"
version_gt() {  # $1 > $2, dotted versions
  awk -v a="$1" -v b="$2" 'BEGIN { na = split(a, x, "."); nb = split(b, y, ".");
    for (i = 1; i <= (na > nb ? na : nb); ++i) { if (x[i] + 0 != y[i] + 0) exit !(x[i] + 0 > y[i] + 0) }
    exit 1 }'
}
log "Verifying deployment targets (LSMinimumSystemVersion ${MIN_MACOS})"
too_new=0
while IFS= read -r -d '' f; do
  archs="$(lipo -archs "$f" 2>/dev/null)" || continue
  for arch in ${archs}; do
    minos="$(vtool -arch "${arch}" -show-build "$f" 2>/dev/null \
             | awk '/minos|^ *version/ {print $2; exit}')"
    [[ -n "${minos}" ]] || die "no deployment target in ${f#"${CONTENTS}/"} (${arch})"
    if version_gt "${minos}" "${MIN_MACOS}"; then
      echo "  ${f#"${CONTENTS}/"} (${arch}) needs macOS ${minos}" >&2
      too_new=1
    fi
  done
done < <(find "${CONTENTS}" -type f -print0)
[[ "${too_new}" -eq 0 ]] || die "bundled code needs a newer macOS than ${MIN_MACOS} (see above)"

# ===========================================================================
# 3. Sign (frameworks first, then deep-sign the app) + DMG
# ===========================================================================
SIGN_ARGS=(--force --timestamp --options runtime --entitlements "${ENTITLEMENTS}")
if [[ "${ADHOC}" -eq 1 ]]; then
  IDENTITY="-"
  log "Signing AD-HOC (--adhoc): no Developer ID"
else
  # Load .env (gitignored) for the Developer ID identity.
  [[ -f "${REPO_ROOT}/.env" ]] && set -a && . "${REPO_ROOT}/.env" && set +a
  IDENTITY="${APPLE_SIGNING_IDENTITY:-}"
  [[ -n "${IDENTITY}" ]] || die "APPLE_SIGNING_IDENTITY unset.
  Add it to ${REPO_ROOT}/.env (see .env.example), or pass --adhoc to sign ad-hoc."
  log "Signing with: ${IDENTITY}"
fi

# Sign nested code inside out, then the app. Not --deep: that would give
# Sparkle's helpers the app's JIT entitlements.
for f in "${CONTENTS}/Frameworks/"*.dylib; do
  codesign "${SIGN_ARGS[@]}" -s "${IDENTITY}" "${f}"
done
if [[ "${WITH_SPARKLE}" -eq 1 ]]; then
  # Sparkle's documented order, with hardened runtime and no entitlements.
  SPARKLE_FW="${CONTENTS}/Frameworks/Sparkle.framework"
  SPARKLE_SIGN=(--force --timestamp --options runtime -s "${IDENTITY}")
  codesign "${SPARKLE_SIGN[@]}" "${SPARKLE_FW}/Versions/B/Autoupdate"
  codesign "${SPARKLE_SIGN[@]}" "${SPARKLE_FW}/Versions/B/Updater.app"
  codesign "${SPARKLE_SIGN[@]}" "${SPARKLE_FW}"
fi
codesign "${SIGN_ARGS[@]}" -s "${IDENTITY}" "${APP_DIR}"

log "Verifying signature"
codesign --verify --deep --strict --verbose=2 "${APP_DIR}"
codesign -dvv "${APP_DIR}" 2>&1 | grep -E "Authority|TeamIdentifier|flags|Identifier" || true

# Optional notarization (default OFF).
if [[ "${DO_NOTARIZE}" -eq 1 ]]; then
  [[ "${ADHOC}" -eq 1 ]] && die "--notarize requires Developer ID signing (not --adhoc)"
  : "${APPLE_ID:?APPLE_ID required for --notarize (set in .env)}"
  : "${APPLE_PASSWORD:?APPLE_PASSWORD required for --notarize (set in .env)}"
  : "${APPLE_TEAM_ID:?APPLE_TEAM_ID required for --notarize (set in .env)}"
  log "Notarizing (this can take minutes)"
  NOTARIZE_ZIP="${DIST_DIR}/${APP_NAME}.notarize.zip"
  ditto -c -k --keepParent "${APP_DIR}" "${NOTARIZE_ZIP}"
  xcrun notarytool submit "${NOTARIZE_ZIP}" \
    --apple-id "${APPLE_ID}" --password "${APPLE_PASSWORD}" \
    --team-id "${APPLE_TEAM_ID}" --wait
  xcrun stapler staple "${APP_DIR}"
  rm -f "${NOTARIZE_ZIP}"
else
  log "Skipping notarization (default). Other Macs will need: xattr -dr com.apple.quarantine"
fi

# ---------------------------------------------------------------------------
# 4. DMG with an /Applications symlink for drag-install.
# ---------------------------------------------------------------------------
log "Building DMG"
DMG_PATH="${DIST_DIR}/${APP_NAME}.dmg"
STAGE="${DIST_DIR}/dmg_stage"
rm -rf "${STAGE}" "${DMG_PATH}"
mkdir -p "${STAGE}"
cp -R "${APP_DIR}" "${STAGE}/"
ln -s /Applications "${STAGE}/Applications"
cp "${REPO_ROOT}/docs/dmg/README.txt" "${STAGE}/README.txt"
hdiutil create -volname "${APP_NAME}" -srcfolder "${STAGE}" \
  -ov -format UDZO "${DMG_PATH}" >/dev/null
rm -rf "${STAGE}"

# The DMG is what people download, so Gatekeeper checks it first: sign it, and
# with --notarize submit and staple it too (the app inside is already stapled).
if [[ "${ADHOC}" -eq 0 ]]; then
  log "Signing DMG"
  codesign --force --timestamp -s "${IDENTITY}" "${DMG_PATH}"
fi
if [[ "${DO_NOTARIZE}" -eq 1 ]]; then
  log "Notarizing DMG"
  xcrun notarytool submit "${DMG_PATH}" \
    --apple-id "${APPLE_ID}" --password "${APPLE_PASSWORD}" \
    --team-id "${APPLE_TEAM_ID}" --wait
  xcrun stapler staple "${DMG_PATH}"
  spctl -a -t open --context context:primary-signature -v "${DMG_PATH}"
fi

log "Done:"
echo "  app: ${APP_DIR}"
echo "  dmg: ${DMG_PATH}"
