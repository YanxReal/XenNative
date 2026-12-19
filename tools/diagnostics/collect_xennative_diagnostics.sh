#!/usr/bin/env bash
#
# collect_xennative_diagnostics.sh - run one title with the log switches for a
# known issue and zip everything a maintainer needs.
#
# Usage:
#   tools/diagnostics/collect_xennative_diagnostics.sh <scenario> <game-path>
#
# Scenarios:
#   doa4        Dead or Alive 4 (GitHub issue 11)
#   lego-indy   LEGO Indiana Jones (GitHub issue 19)
#   bf3         Battlefield 3 (GitHub issue 23)
#   mw2         Call of Duty: Modern Warfare 2 (GitHub issue 28)
#   ac2         Assassin's Creed II (GitHub issue 15)
#   generic     Any title, no issue-specific switches
#
# The script runs the game until you quit it, then writes a zip on the Desktop.
# It never uploads anything. Review the zip before attaching it to an issue:
# the log can contain file paths and the title ID.
#
# Environment:
#   XENNATIVE_BIN   Override the binary (default: this repo's Release build,
#               then /Applications/XenNative.app).

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

usage() {
  sed -n '3,32p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
  exit 2
}

[[ $# -ge 2 ]] || usage
SCENARIO="$1"
GAME="$2"

[[ -f "${GAME}" ]] || {
  echo "error: game not found: ${GAME}" >&2
  exit 2
}

BIN="${XENNATIVE_BIN:-}"
if [[ -z "${BIN}" ]]; then
  if [[ -x "${REPO_ROOT}/build/bin/macOS/Release/XenNative" ]]; then
    BIN="${REPO_ROOT}/build/bin/macOS/Release/XenNative"
  elif [[ -x "${REPO_ROOT}/XenNative.app/Contents/MacOS/XenNative" ]]; then
    # The diagnostic kit ships the app beside this repository tree.
    BIN="${REPO_ROOT}/XenNative.app/Contents/MacOS/XenNative"
  elif [[ -x "/Applications/XenNative.app/Contents/MacOS/XenNative" ]]; then
    BIN="/Applications/XenNative.app/Contents/MacOS/XenNative"
  else
    echo "error: no XenNative binary found; set XENNATIVE_BIN" >&2
    exit 2
  fi
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="${HOME}/Desktop/xennative-diagnostics-${SCENARIO}-${STAMP}"
mkdir -p "${OUT}"
touch "${OUT}/.start"

ARGS=()
export XE_METAL_ENCODER_STATUS=1

case "${SCENARIO}" in
  doa4)
    # A faulting command buffer is the main suspect; capture the next frame
    # automatically on a fault or an actionable draw skip.
    export XE_METAL_AUTO_TRACE=1
    ;;
  lego-indy)
    # Name the consumer of every memory export. A routed TT Games export
    # should make the cutscene/corridor glitch disappear.
    export XE_METAL_MEMEXPORT_LOG=1
    export XE_METAL_AUTO_TRACE=1
    ;;
  bf3)
    # Same consumer attribution as the LEGO titles, plus a frame capture if a
    # draw is skipped. For the eager-publication A/B, copy
    # docs/game_configs/samples/45410950-eager-publish.config.toml to the
    # storage root's config/ folder before running this script.
    export XE_METAL_MEMEXPORT_LOG=1
    export XE_METAL_AUTO_TRACE=1
    ;;
  mw2)
    # Texture-fetch log is noisy; it is bounded by the run length. The GPU
    # trace (F4) is the important artifact for the shadow-map size/offset.
    export XE_METAL_DRAW_TEX_LOG=1
    export XE_METAL_AUTO_TRACE=1
    ;;
  ac2)
    # Record the swap rate every 5 seconds while the fanless Mac heats up.
    ARGS+=(--log_fps_interval=5)
    ;;
  generic)
    export XE_METAL_AUTO_TRACE=1
    ;;
  *)
    echo "error: unknown scenario '${SCENARIO}'" >&2
    usage
    ;;
esac

{
  echo "scenario: ${SCENARIO}"
  echo "date: $(date)"
  echo "binary: ${BIN}"
  echo "game: ${GAME}"
  echo
  sw_vers
  echo
  uname -a
  echo
  system_profiler SPHardwareDataType SPDisplaysDataType 2>/dev/null || true
} > "${OUT}/system.txt"

RUN_LOG="${OUT}/run.log"
echo "Running ${GAME}"
echo "Quit the game normally when the problem has happened."
echo "For a graphics problem, press F4 while it is on screen to write a GPU trace."
echo

set +e
"${BIN}" "${ARGS[@]}" "${GAME}" 2>&1 | tee "${RUN_LOG}"
STATUS=${PIPESTATUS[0]}
set -e
echo "${STATUS}" > "${OUT}/exit-status.txt"

copy_if_exists() {
  local source="$1"
  [[ -f "${source}" ]] && cp "${source}" "${OUT}/" || true
}

# The packaged app logs under the data root; a bare binary may log beside itself.
copy_if_exists "${HOME}/XenNative/logs/xenia.log"
copy_if_exists "$(dirname "${BIN}")/xenia.log"
copy_if_exists "${HOME}/XenNative/XenNative.config.toml"

# GPU traces written during the run (F4, automatic capture, or a custom prefix).
while IFS= read -r trace; do
  cp -R "${trace}" "${OUT}/" 2>/dev/null || true
done < <(find "${HOME}/XenNative" "${HOME}/Documents" "${HOME}/Desktop" "${REPO_ROOT}" \
              "$(dirname "${BIN}")" -maxdepth 4 -name '*.gputrace' \
              -newer "${OUT}/.start" 2>/dev/null || true)

# Crash reports from this run.
while IFS= read -r crash; do
  cp "${crash}" "${OUT}/" 2>/dev/null || true
done < <(find "${HOME}/Library/Logs/DiagnosticReports" -maxdepth 1 \
              -name 'XenNative*' -newer "${OUT}/.start" 2>/dev/null || true)

rm -f "${OUT}/.start"
ZIP="${OUT}.zip"
ditto -c -k --sequesterRsrc --keepParent "${OUT}" "${ZIP}"

echo
echo "Diagnostics written to:"
echo "  ${ZIP}"
echo
echo "Attach that zip to the GitHub issue. It contains the run log, the"
echo "emulator log, the config, system information and any GPU trace or crash"
echo "report produced during the run."
