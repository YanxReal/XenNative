#!/usr/bin/env bash
#
# relocate_build_tree.sh - rewrite CMake build trees after the checkout is
# moved or renamed (or after a submodule moves with it).
#
# CMake stores the absolute source directory in CMakeCache.txt and in the
# generated Ninja/Make files. Moving the repository without reconfiguring makes
# `cmake --build build` fail. This script rewrites the generated text files in
# place and reconfigures, so existing object files stay valid.
#
# Usage:
#   tools/build/relocate_build_tree.sh [OLD_SOURCE] [NEW_SOURCE] [BUILD_DIR...]
#
# With no arguments it reads OLD_SOURCE from build/CMakeCache.txt and uses the
# repository root as NEW_SOURCE, relocating build/ and any nested dependency
# build trees (for example third_party/DirectXShaderCompiler/build_dxilconv_macos).
#
# This only changes generated files. Source files are never touched.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "${REPO_ROOT}"

OLD_SOURCE="${1:-}"
NEW_SOURCE="${2:-}"
if [[ $# -ge 2 ]]; then
  shift 2
else
  OLD_SOURCE="$(sed -n 's/^CMAKE_HOME_DIRECTORY:INTERNAL=//p' build/CMakeCache.txt 2>/dev/null | head -1 || true)"
  NEW_SOURCE="${REPO_ROOT}"
  shift $#
fi

if [[ -z "${OLD_SOURCE}" || -z "${NEW_SOURCE}" ]]; then
  echo "error: cannot determine the old/new source directory." >&2
  echo "usage: $0 [OLD_SOURCE] [NEW_SOURCE] [BUILD_DIR...]" >&2
  exit 2
fi

if [[ "${OLD_SOURCE}" == "${NEW_SOURCE}" ]]; then
  echo "Build trees already point at ${NEW_SOURCE}; nothing to relocate."
  exit 0
fi

BUILD_DIRS=("$@")
if [[ ${#BUILD_DIRS[@]} -eq 0 ]]; then
  BUILD_DIRS=(build)
  # Nested dependency builds live inside submodules; relocate them too when
  # present (dxilconv, zlib-ng, etc.).
  while IFS= read -r cache; do
    dir="${cache%/CMakeCache.txt}"
    [[ " ${BUILD_DIRS[*]} " == *" ${dir} "* ]] || BUILD_DIRS+=("${dir}")
  done < <(find third_party -maxdepth 4 -name CMakeCache.txt -print 2>/dev/null)
fi

export OLD_SOURCE NEW_SOURCE
rewritten=0
for dir in "${BUILD_DIRS[@]}"; do
  [[ -d "${dir}" ]] || continue
  [[ -f "${dir}/CMakeCache.txt" ]] || continue
  echo "==> ${dir}: ${OLD_SOURCE} -> ${NEW_SOURCE}"
  while IFS= read -r file; do
    perl -pi -e 's/\Q$ENV{OLD_SOURCE}\E/$ENV{NEW_SOURCE}/g' "${file}"
    rewritten=$((rewritten + 1))
  done < <(grep -RIl -F "${OLD_SOURCE}" "${dir}" 2>/dev/null || true)
  echo "    rewrote ${rewritten} file(s) so far"
  # Reconfigure with the source that generated this cache: the top-level
  # project for build/, or the submodule source for a nested build tree.
  source_dir="$(sed -n 's/^CMAKE_HOME_DIRECTORY:INTERNAL=//p' "${dir}/CMakeCache.txt" | head -1)"
  [[ -n "${source_dir}" ]] || source_dir="${REPO_ROOT}"
  cmake -S "${source_dir}" -B "${dir}" >/dev/null
  echo "    reconfigured ${source_dir}"
done

if [[ ${rewritten} -eq 0 ]]; then
  echo "No build tree contained the old path."
else
  echo "Done. The object files are kept; run 'make build' to continue."
fi
