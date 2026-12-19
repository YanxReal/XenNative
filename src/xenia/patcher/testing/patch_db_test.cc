/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "xenia/patcher/patch_db.h"

#include <filesystem>
#include <fstream>
#include <string>

#include "third_party/catch/include/catch.hpp"
#include "xenia/base/clock.h"

namespace xe {
namespace patcher {
namespace test {
namespace {

class TemporaryDirectory {
 public:
  TemporaryDirectory()
      : path_(std::filesystem::temp_directory_path() /
              fmt::format("xe_patch_db_test_{}",
                          Clock::QueryHostTickCount())) {
    std::filesystem::create_directories(path_ / "patches");
  }
  ~TemporaryDirectory() {
    std::error_code ec;
    std::filesystem::remove_all(path_, ec);
  }

  const std::filesystem::path& path() const { return path_; }

 private:
  std::filesystem::path path_;
};

void WriteFile(const std::filesystem::path& path, std::string_view contents) {
  std::ofstream file(path, std::ios::binary | std::ios::trunc);
  REQUIRE(file.is_open());
  file.write(contents.data(), std::streamsize(contents.size()));
}

constexpr std::string_view kHeader =
    "title_name = \"Test title\"\n"
    "title_id = \"4D5307E6\"\n"
    "hash = \"0000000000000000\"\n";

}  // namespace

TEST_CASE("patch file without a patch array loads", "[patcher]") {
  TemporaryDirectory directory;
  const auto path = directory.path() / "4D5307E6.patch.toml";
  WriteFile(path, kHeader);

  PatchDB db(directory.path());
  const PatchFileEntry entry = db.ReadPatchFile(path);

  REQUIRE(entry.title_id == 0x4D5307E6);
  REQUIRE(entry.title_name == "Test title");
  REQUIRE(entry.patch_info.empty());
}

TEST_CASE("patch entry with a missing address is skipped", "[patcher]") {
  TemporaryDirectory directory;
  const auto path = directory.path() / "4D5307E6.patch.toml";
  WriteFile(path,
            std::string(kHeader) +
                "[[patch]]\n"
                "name = \"Missing address\"\n"
                "[[patch.be32]]\n"
                "value = 1\n");

  PatchDB db(directory.path());
  const PatchFileEntry entry = db.ReadPatchFile(path);

  REQUIRE(entry.title_id == 0x4D5307E6);
  REQUIRE(entry.patch_info.size() == 1);
  REQUIRE(entry.patch_info[0].patch_name == "Missing address");
  REQUIRE(entry.patch_info[0].patch_data.empty());
}

TEST_CASE("patch entry with a missing value is skipped", "[patcher]") {
  TemporaryDirectory directory;
  const auto path = directory.path() / "4D5307E6.patch.toml";
  WriteFile(path,
            std::string(kHeader) +
                "[[patch]]\n"
                "name = \"Missing value\"\n"
                "[[patch.be32]]\n"
                "address = 0x82000000\n");

  PatchDB db(directory.path());
  const PatchFileEntry entry = db.ReadPatchFile(path);

  REQUIRE(entry.patch_info.size() == 1);
  REQUIRE(entry.patch_info[0].patch_data.empty());
}

TEST_CASE("patch entry with wrong-typed values is skipped", "[patcher]") {
  TemporaryDirectory directory;
  const auto path = directory.path() / "4D5307E6.patch.toml";
  WriteFile(path,
            std::string(kHeader) +
                "[[patch]]\n"
                "name = 123\n"
                "desc = true\n"
                "author = 4.5\n"
                "is_enabled = \"yes\"\n"
                "[[patch.be32]]\n"
                "address = \"not an address\"\n"
                "value = \"not a value\"\n");

  PatchDB db(directory.path());
  const PatchFileEntry entry = db.ReadPatchFile(path);

  REQUIRE(entry.patch_info.size() == 1);
  REQUIRE(entry.patch_info[0].patch_name.empty());
  REQUIRE(entry.patch_info[0].patch_desc.empty());
  REQUIRE(entry.patch_info[0].patch_author.empty());
  REQUIRE_FALSE(entry.patch_info[0].is_enabled);
  REQUIRE(entry.patch_info[0].patch_data.empty());
}

TEST_CASE("a valid patch entry still parses", "[patcher]") {
  TemporaryDirectory directory;
  const auto path = directory.path() / "4D5307E6.patch.toml";
  WriteFile(path,
            std::string(kHeader) +
                "[[patch]]\n"
                "name = \"Valid\"\n"
                "[[patch.be32]]\n"
                "address = 0x82000000\n"
                "value = 0x12345678\n");

  PatchDB db(directory.path());
  const PatchFileEntry entry = db.ReadPatchFile(path);

  REQUIRE(entry.patch_info.size() == 1);
  REQUIRE(entry.patch_info[0].patch_name == "Valid");
  REQUIRE(entry.patch_info[0].patch_data.size() == 1);
}

}  // namespace test
}  // namespace patcher
}  // namespace xe
