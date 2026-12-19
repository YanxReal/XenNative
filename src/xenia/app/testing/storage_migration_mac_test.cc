/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include <sys/stat.h>
#include <unistd.h>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>

#include "third_party/catch/include/catch.hpp"
#include "xenia/app/storage_migration_mac.h"

namespace xe {
namespace app {
namespace test {

namespace fs = std::filesystem;

namespace {

// A fresh folder per test case, removed afterwards.
struct Scratch {
  fs::path root;
  Scratch() {
    static int counter = 0;
    root = fs::temp_directory_path() /
           ("xe_storage_migration_test_" + std::to_string(getpid()) + "_" +
            std::to_string(counter++));
    fs::remove_all(root);
    fs::create_directories(root);
  }
  ~Scratch() {
    std::error_code ec;
    // Undo any permission a test took away so the folder can be removed.
    for (auto it = fs::recursive_directory_iterator(
             root, fs::directory_options::skip_permission_denied, ec);
         !ec && it != fs::recursive_directory_iterator(); it.increment(ec)) {
      chmod(it->path().c_str(), 0755);
    }
    chmod(root.c_str(), 0755);
    fs::remove_all(root, ec);
  }
};

void Write(const fs::path& path, const std::string& contents) {
  fs::create_directories(path.parent_path());
  std::ofstream(path, std::ios::binary) << contents;
}

std::string Read(const fs::path& path) {
  std::ifstream in(path, std::ios::binary);
  std::stringstream buffer;
  buffer << in.rdbuf();
  return buffer.str();
}

}  // namespace

TEST_CASE("Saves: an existing empty save folder still receives the saves",
          "[storage_migration]") {
  Scratch s;
  const fs::path content = s.root / "content", saves = s.root / "Saves";
  const fs::path title = content / "E000" / "4D5307E6";
  Write(title / "00000001" / "slot", "save");
  Write(title / "Headers" / "00000001" / "slot.header", "header");
  Write(title / "00000002" / "dlc", "dlc");
  fs::create_directories(saves);
  MigrationReport report = MoveSavesToDefaultFolder(content, saves);
  REQUIRE(report.failures.empty());
  REQUIRE(report.complete);
  REQUIRE(Read(saves / "E000" / "4D5307E6" / "00000001" / "slot") == "save");
  REQUIRE(Read(saves / "E000" / "4D5307E6" / "Headers" / "00000001" /
               "slot.header") == "header");
  REQUIRE_FALSE(fs::exists(title / "00000001"));
  // Other content types stay where they are.
  REQUIRE(Read(title / "00000002" / "dlc") == "dlc");
}

TEST_CASE("Saves: an interrupted move resumes and keeps both sides intact",
          "[storage_migration]") {
  Scratch s;
  const fs::path content = s.root / "content", saves = s.root / "Saves";
  const fs::path from = content / "E000" / "4D5307E6" / "00000001";
  const fs::path to = saves / "E000" / "4D5307E6" / "00000001";
  // An earlier cross-volume move copied slot1 and died before removing it.
  Write(from / "slot1" / "data", "one");
  Write(from / "slot2" / "data", "two");
  Write(to / "slot1" / "data", "one");
  MigrationReport report = MoveSavesToDefaultFolder(content, saves);
  REQUIRE(report.failures.empty());
  REQUIRE(report.conflicts.empty());
  REQUIRE(report.complete);
  REQUIRE(Read(to / "slot1" / "data") == "one");
  REQUIRE(Read(to / "slot2" / "data") == "two");
  REQUIRE_FALSE(fs::exists(from));
}

TEST_CASE("Saves: a different file at the destination is never overwritten",
          "[storage_migration]") {
  Scratch s;
  const fs::path content = s.root / "content", saves = s.root / "Saves";
  const fs::path from = content / "E000" / "4D5307E6" / "00000001";
  const fs::path to = saves / "E000" / "4D5307E6" / "00000001";
  Write(from / "slot" / "data", "older");
  Write(from / "other" / "data", "other");
  Write(to / "slot" / "data", "newer");
  MigrationReport report = MoveSavesToDefaultFolder(content, saves);
  REQUIRE(report.failures.empty());
  REQUIRE(report.conflicts.size() == 1);
  REQUIRE_FALSE(report.complete);
  REQUIRE(Read(to / "slot" / "data") == "newer");
  REQUIRE(Read(from / "slot" / "data") == "older");
  REQUIRE(Read(to / "other" / "data") == "other");
  REQUIRE_FALSE(fs::exists(from / "other"));
}

TEST_CASE("Saves: a move to another volume copies, then removes",
          "[storage_migration]") {
  Scratch s;
  const fs::path content = s.root / "content", saves = s.root / "Saves";
  const fs::path from = content / "E000" / "4D5307E6" / "00000001";
  Write(from / "slot" / "data", "save");
  uint32_t renames = 0;
  RenameFunction cross_volume = [&](const fs::path&, const fs::path&,
                                    std::error_code& ec) {
    ++renames;
    ec = std::make_error_code(std::errc::cross_device_link);
  };
  MigrationReport report =
      MoveSavesToDefaultFolder(content, saves, cross_volume);
  REQUIRE(renames == 1);
  REQUIRE(report.failures.empty());
  REQUIRE(report.complete);
  REQUIRE(Read(saves / "E000" / "4D5307E6" / "00000001" / "slot" / "data") ==
          "save");
  REQUIRE_FALSE(fs::exists(from));
  REQUIRE_FALSE(
      fs::exists(saves / "E000" / "4D5307E6" / "00000001.copying"));
}

TEST_CASE("Saves: a destination that cannot be written fails and keeps them",
          "[storage_migration]") {
  if (geteuid() == 0) {
    SUCCEED("permissions do not apply to root");
    return;
  }
  Scratch s;
  const fs::path content = s.root / "content", saves = s.root / "Saves";
  const fs::path from = content / "E000" / "4D5307E6" / "00000001";
  Write(from / "slot" / "data", "save");
  fs::create_directories(saves);
  REQUIRE(chmod(saves.c_str(), 0555) == 0);
  MigrationReport report = MoveSavesToDefaultFolder(content, saves);
  REQUIRE_FALSE(report.failures.empty());
  REQUIRE_FALSE(report.complete);
  REQUIRE(Read(from / "slot" / "data") == "save");
  REQUIRE(chmod(saves.c_str(), 0755) == 0);
  report = MoveSavesToDefaultFolder(content, saves);
  REQUIRE(report.complete);
  REQUIRE(Read(saves / "E000" / "4D5307E6" / "00000001" / "slot" / "data") ==
          "save");
}

TEST_CASE("Portable mode: .app bundle prefers portable.txt next to bundle",
          "[storage_migration][portable]") {
  Scratch s;
  const fs::path bundle_dir = s.root / "PortableFolder";
  const fs::path macos_dir =
      bundle_dir / "XenNative.app" / "Contents" / "MacOS";
  fs::create_directories(macos_dir);

  REQUIRE(GetMacAppBundleParent(macos_dir) == bundle_dir);
  REQUIRE(GetMacAppBundleParent(s.root / "bare_bin").empty());

  // Neither portable.txt nor --portable -> not portable.
  auto r = ResolveMacPortableStorageRoot(macos_dir, false);
  REQUIRE_FALSE(r.is_portable);

  // --portable inside .app bundle resolves to parent next to .app, not MacOS/.
  r = ResolveMacPortableStorageRoot(macos_dir, true);
  REQUIRE(r.is_portable);
  REQUIRE_FALSE(r.inside_app_bundle);
  REQUIRE(r.storage_root == bundle_dir);

  // Legacy portable.txt inside Contents/MacOS/ is still honored and flagged.
  Write(macos_dir / "portable.txt", "");
  r = ResolveMacPortableStorageRoot(macos_dir, false);
  REQUIRE(r.is_portable);
  REQUIRE(r.inside_app_bundle);
  REQUIRE(r.storage_root == macos_dir);

  // portable.txt next to XenNative.app takes precedence over legacy inside it.
  Write(bundle_dir / "portable.txt", "");
  r = ResolveMacPortableStorageRoot(macos_dir, false);
  REQUIRE(r.is_portable);
  REQUIRE_FALSE(r.inside_app_bundle);
  REQUIRE(r.storage_root == bundle_dir);

  // Bare executable keeps portable.txt in its own directory.
  const fs::path bare_dir = s.root / "dev_bin";
  fs::create_directories(bare_dir);
  Write(bare_dir / "portable.txt", "");
  r = ResolveMacPortableStorageRoot(bare_dir, false);
  REQUIRE(r.is_portable);
  REQUIRE_FALSE(r.inside_app_bundle);
  REQUIRE(r.storage_root == bare_dir);
}

}  // namespace test
}  // namespace app
}  // namespace xe
