#!/usr/bin/env bash
#
# sparkle_appcast.sh - Write the Sparkle appcast (the update feed the app
# checks, SUFeedURL) for a folder of release DMGs.
#
# Usage:
#   tools/build/sparkle_appcast.sh <releases dir> [<download url prefix>]
#
#   <releases dir>         Holds one DMG per release, named by version
#                          (XenNative-1.0.0.dmg ...), optionally a release notes
#                          file with the same stem (XenNative-1.0.0.md or
#                          .html), and the appcast.xml this updates (created on
#                          first use).
#   <download url prefix>  Where the DMGs are downloaded from. Default: the
#                          public repository's GitHub releases,
#                          https://github.com/YanxReal/XenNative/releases/download/
#                          where each DMG sits under its release tag
#                          (.../download/xennative-1.0.0/XenNative-1.0.0.dmg). Any
#                          other prefix is used as is (prefix + file name).
#
# Every DMG and the appcast are signed with the EdDSA key in the login keychain
# under account "xennative". Its public half is
# tools/build/sparkle_public_ed_key.txt, baked into Info.plist by
# package_mac.sh; an update whose signature does not match is refused.
# Back up the key with:
#   <Sparkle>/bin/generate_keys --account xennative -x <secure-file>
# and never commit the exported private key.
#
# The stable feed URL baked into release builds is:
#   https://github.com/YanxReal/XenNative/releases/latest/download/appcast.xml
# Upload the generated appcast.xml as an asset on every GitHub release (with
# the versioned DMG). GitHub's releases/latest/download/appcast.xml always
# serves the latest release's appcast, so the next published version is picked
# up by existing installs.
#
# Release flow: tag the commit xennative-<version> (xennative-1.0.0) -> build
# -> package_mac.sh (it takes the version from the tag) -> copy build/dist/
# XenNative.dmg to <releases dir>/XenNative-<version>.dmg and copy
# docs/releases/<version>.md to <releases dir>/XenNative-<version>.md -> run
# this script -> upload XenNative-<version>.dmg and appcast.xml to the GitHub
# release for the tag.

set -euo pipefail

GITHUB_RELEASES="https://github.com/YanxReal/XenNative/releases/download/"
[[ $# -eq 1 || $# -eq 2 ]] || { sed -n '3,33p' "$0" >&2; exit 2; }
RELEASES="$1"
PREFIX="${2:-${GITHUB_RELEASES}}"
[[ -d "${RELEASES}" ]] || { echo "error: no folder ${RELEASES}" >&2; exit 1; }
[[ "${PREFIX}" == */ ]] || PREFIX="${PREFIX}/"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SPARKLE_DIR="$("${SCRIPT_DIR}/fetch_sparkle.sh")"

if [[ -n "${SPARKLE_ED_KEY_FILE:-}" ]]; then
  # CI / non-keychain use: an exported EdDSA private key file (never commit it).
  [[ -f "${SPARKLE_ED_KEY_FILE}" ]] || {
    echo "error: SPARKLE_ED_KEY_FILE not found: ${SPARKLE_ED_KEY_FILE}" >&2
    exit 1
  }
  KEY_ARGS=(--ed-key-file "${SPARKLE_ED_KEY_FILE}")
else
  KEYCHAIN_KEY="$("${SPARKLE_DIR}/bin/generate_keys" --account xennative -p 2>/dev/null | tail -1 | tr -d '[:space:]')"
  PUBLIC_KEY="$(tr -d '[:space:]' < "${SCRIPT_DIR}/sparkle_public_ed_key.txt" 2>/dev/null)"
  if [[ -z "${KEYCHAIN_KEY}" ]]; then
    echo "error: no Sparkle signing key in the login keychain for account 'xennative'." >&2
    echo "       create it once with: ${SPARKLE_DIR}/bin/generate_keys --account xennative" >&2
    echo "       import a backup with: ${SPARKLE_DIR}/bin/generate_keys --account xennative -f <file>" >&2
    echo "       or set SPARKLE_ED_KEY_FILE to an exported private key file." >&2
    exit 1
  fi
  if [[ "${KEYCHAIN_KEY}" != "${PUBLIC_KEY}" ]]; then
    echo "error: keychain Sparkle public key (${KEYCHAIN_KEY}) does not match" >&2
    echo "       tools/build/sparkle_public_ed_key.txt (${PUBLIC_KEY})." >&2
    exit 1
  fi
  KEY_ARGS=(--account xennative)
fi

# No deltas: each update is the whole DMG.
"${SPARKLE_DIR}/bin/generate_appcast" \
  "${KEY_ARGS[@]}" \
  --download-url-prefix "${PREFIX}" \
  --link "https://github.com/YanxReal/XenNative/releases" \
  --embed-release-notes \
  --maximum-deltas 0 \
  "${RELEASES}"

# GitHub serves each release's files under its tag: point every DMG's
# enclosure at .../download/xennative-<version>/XenNative-<version>.dmg.
# generate_appcast writes prefix + file name, so this runs after every pass
# (it leaves URLs it already rewrote alone).
if [[ "${PREFIX}" == */releases/download/ ]]; then
  python3 - "${RELEASES}/appcast.xml" "${PREFIX}" <<'PY'
import re, sys
path, prefix = sys.argv[1], sys.argv[2]
text = open(path).read()
pattern = re.compile(re.escape(prefix) + r'(XenNative-([^"/]+)\.dmg)"')
text = pattern.sub(lambda m: f'{prefix}xennative-{m.group(2)}/{m.group(1)}"', text)
open(path, "w").write(text)
PY
fi

# Every enclosure must be EdDSA-signed by the configured key before upload.
while IFS=$'\t' read -r dmg_name signature; do
  [[ -n "${dmg_name}" && -n "${signature}" ]] || continue
  dmg_path="${RELEASES}/${dmg_name}"
  [[ -f "${dmg_path}" ]] || continue
  "${SPARKLE_DIR}/bin/sign_update" --verify "${KEY_ARGS[@]}" \
    "${dmg_path}" "${signature}" >/dev/null
done < <(python3 - "${RELEASES}/appcast.xml" <<'PY'
import sys, urllib.parse, xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
items = root.findall(".//item")
if not items:
    raise SystemExit("error: appcast has no update items")
for item in items:
    enclosure = item.find("enclosure")
    if enclosure is None:
        raise SystemExit("error: appcast item has no enclosure")
    sig = next((v for k, v in enclosure.attrib.items() if k.endswith("}edSignature") or k == "sparkle:edSignature"), "")
    if not sig:
        raise SystemExit("error: appcast enclosure is not EdDSA-signed; check the app's SUPublicEDKey and signing key")
    url = enclosure.attrib.get("url", "")
    print(f"{urllib.parse.urlparse(url).path.rsplit('/', 1)[-1]}\t{sig}")
PY
)

echo "appcast: ${RELEASES}/appcast.xml"
grep -o 'url="[^"]*\.dmg"' "${RELEASES}/appcast.xml" | sed 's/^/  /'
