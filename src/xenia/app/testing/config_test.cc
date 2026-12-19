/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include <unistd.h>

#include <filesystem>
#include <fstream>
#include <string>

#include "third_party/catch/include/catch.hpp"
#include "xenia/base/cvar.h"
#include "xenia/config.h"

DEFINE_uint32(draw_resolution_scale_x, 1,
              "Test stand-in for the renderer's internal resolution scale.",
              "Display");
DEFINE_bool(vibration, true, "Test stand-in for controller vibration.", "HID");

namespace xe {
namespace app {
namespace test {
namespace {

namespace fs = std::filesystem;

struct ConfigScratch {
  fs::path root;
  ConfigScratch() {
    static int counter = 0;
    root = fs::temp_directory_path() /
           ("xe_config_test_" + std::to_string(getpid()) + "_" +
            std::to_string(counter++));
    fs::remove_all(root);
    fs::create_directories(root / "config");
  }
  ~ConfigScratch() {
    config::ClearGameConfig();
    std::error_code ec;
    fs::remove_all(root, ec);
  }
};

void WriteGameConfig(const ConfigScratch& scratch, const std::string& title_id,
                     const std::string& body) {
  std::ofstream out(scratch.root / "config" / (title_id + ".config.toml"),
                    std::ios::trunc);
  REQUIRE(out.is_open());
  out << body;
}

}  // namespace

TEST_CASE("per-title config layer loads, updates and clears cleanly",
          "[app][game_config]") {
  ConfigScratch scratch;
  config::SetupConfig(scratch.root);

  auto* scale_var =
      dynamic_cast<cvar::ConfigVar<uint32_t>*>(cv::cv_draw_resolution_scale_x);
  auto* vibration_var =
      dynamic_cast<cvar::ConfigVar<bool>*>(cv::cv_vibration);
  REQUIRE(scale_var);
  REQUIRE(vibration_var);
  scale_var->SetConfigValue(1);
  vibration_var->SetConfigValue(true);
  REQUIRE(cvars::draw_resolution_scale_x == 1);
  REQUIRE(cvars::vibration == true);

  // Startup-only value that differs from the global one needs a fresh process
  // with the config loaded before Setup; a live value does not.
  WriteGameConfig(scratch, "ABCDEF01",
                  "[Display]\ndraw_resolution_scale_x = 2\n"
                  "[HID]\nvibration = false\n");
  WriteGameConfig(scratch, "ABCDEF02", "[HID]\nvibration = false\n");
  WriteGameConfig(scratch, "ABCDEF03", "[HID]\nvibration = true\n");
  REQUIRE(config::GameConfigNeedsFreshProcess("ABCDEF01"));
  REQUIRE_FALSE(config::GameConfigNeedsFreshProcess("ABCDEF02"));
  REQUIRE_FALSE(config::GameConfigNeedsFreshProcess("ABCDEF03"));

  config::LoadGameConfig("ABCDEF01");
  REQUIRE(config::IsGameConfigLoadedFor("abcdef01"));
  REQUIRE(config::HasLoadedGameConfig());
  REQUIRE(cvars::draw_resolution_scale_x == 2);
  REQUIRE(cvars::vibration == false);
  REQUIRE(config::LoadedGameConfigCvarNames().size() == 2);

  // Removing one key and reloading only that cvar restores the global value;
  // the other per-title value stays.
  WriteGameConfig(scratch, "ABCDEF01",
                  "[Display]\ndraw_resolution_scale_x = 2\n");
  config::ReloadGameConfigVar("ABCDEF01", vibration_var);
  REQUIRE(cvars::vibration == true);
  REQUIRE(cvars::draw_resolution_scale_x == 2);

  // Loading another title drops the previous title's overrides.
  config::LoadGameConfig("ABCDEF02");
  REQUIRE(cvars::draw_resolution_scale_x == 1);
  REQUIRE(cvars::vibration == false);

  config::ClearGameConfig();
  REQUIRE_FALSE(config::HasLoadedGameConfig());
  REQUIRE(cvars::draw_resolution_scale_x == 1);
  REQUIRE(cvars::vibration == true);

  REQUIRE(config::IsNextLaunchSettingName("draw_resolution_scale_x"));
  REQUIRE_FALSE(config::IsLiveGameConfigSettingName(
      "draw_resolution_scale_x"));
  REQUIRE(config::IsLiveGameConfigSettingName("vibration"));
  REQUIRE(config::IsLiveGameConfigSettingName("postprocess_dither"));
  REQUIRE(config::IsLiveGameConfigSettingName("keybind_key_a"));
  REQUIRE(config::IsLiveGameConfigSettingName("controller_hotkeys"));
  REQUIRE(config::IsLiveGameConfigSettingName("log_level"));
  REQUIRE(config::IsLiveGameConfigSettingName("mic_input_device"));
  REQUIRE(config::IsLiveGameConfigSettingName("logged_profile_slot_0_xuid"));
  REQUIRE_FALSE(config::IsLiveGameConfigSettingName("cpu"));
  REQUIRE_FALSE(config::IsLiveGameConfigSettingName("apply_patches"));
}

}  // namespace test
}  // namespace app
}  // namespace xe
