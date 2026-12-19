/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2020 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "config.h"

#include <algorithm>
#include <cctype>
#include <optional>
#include <set>

#include "third_party/fmt/include/fmt/format.h"
#include "xenia/base/assert.h"
#include "xenia/base/cvar.h"
#include "xenia/base/filesystem.h"
#include "xenia/base/logging.h"
#include "xenia/base/string.h"
#include "xenia/base/string_buffer.h"
#include "xenia/base/system.h"

toml::parse_result ParseFile(const std::filesystem::path& filename) {
  return toml::parse_file(xe::path_to_utf8(filename));
}

CmdVar(config, "", "Specifies the target config to load.");

DEFINE_uint32(
    defaults_date, 0,
    "Do not modify - internal version of the default values in the config, for "
    "seamless updates if default value of any option is changed.",
    "Config");

namespace config {
std::string config_name = "XenNative.config.toml";
// The names the config had before XenNative renamed it, adopted in order on
// first launch (the previous product names first, then the upstream one).
constexpr std::string_view kLegacyConfigNames[] = {
    "Xb360.config.toml",
    "macXenos.config.toml",
    "xenia-canary.config.toml",
};
std::filesystem::path config_folder;
std::filesystem::path config_path;
std::string game_config_suffix = ".config.toml";

bool sortCvar(cvar::IConfigVar* a, cvar::IConfigVar* b) {
  if (a->category() < b->category()) {
    return true;
  }
  if (a->category() > b->category()) {
    return false;
  }
  if (a->name() < b->name()) {
    return true;
  }
  return false;
}

toml::parse_result ParseConfig(const std::filesystem::path& config_path) {
  try {
    return ParseFile(config_path);
  } catch (toml::parse_error& e) {
    xe::FatalError(fmt::format("Failed to parse config file '{}':\n\n{}",
                               config_path, e.what()));
    return toml::parse_result();
  }
}

void PrintConfigToLog(const std::filesystem::path& file_path) {
  std::ifstream file(file_path);
  if (!file.is_open()) {
    return;
  }

  std::string config_dump = "----------- CONFIG DUMP -----------\n";
  std::string config_line = "";
  while (std::getline(file, config_line)) {
    if (config_line.empty()) {
      continue;
    }

    // Find place where comment begins and cut that part.
    const size_t comment_mark_position = config_line.find_first_of("#");
    if (comment_mark_position != std::string::npos) {
      config_line.erase(comment_mark_position, config_line.length());
    }

    // Check if remaining part of line is empty.
    if (std::all_of(config_line.cbegin(), config_line.cend(), isspace)) {
      continue;
    }
    // Check if line is a category mark. If it is add new line on start for
    // improved visibility.
    const bool category_mark = config_line.at(0) == '[';
    config_dump += (category_mark ? "\n" : "") + config_line + "\n";
  }
  config_dump += "----------- END OF CONFIG DUMP ----";
  XELOGI("{}", config_dump);

  file.close();
}

void ReadConfig(const std::filesystem::path& file_path,
                bool update_if_no_version_stored) {
  if (!cvar::ConfigVars) {
    return;
  }

  const auto config = ParseConfig(file_path);

  PrintConfigToLog(file_path);

  // Loading an actual global config file that exists - if there's no
  // defaults_date in it, it's very old (before updating was added at all, thus
  // all defaults need to be updated).
  auto defaults_date_cvar =
      dynamic_cast<cvar::ConfigVar<uint32_t>*>(cv::cv_defaults_date);
  assert_not_null(defaults_date_cvar);
  defaults_date_cvar->SetConfigValue(0);
  for (auto& it : *cvar::ConfigVars) {
    auto config_var = static_cast<cvar::IConfigVar*>(it.second);
    // Transient values are never saved, so one in a config file is stale:
    // per-title hints written there before game configs were loaded into
    // their own layer would otherwise apply to every title.
    if (config_var->is_transient()) {
      continue;
    }
    toml::path config_key =
        toml::path(config_var->category() + "." + config_var->name());

    const auto config_key_node = config.at_path(config_key);
    if (config_key_node) {
      config_var->LoadConfigValue(config_key_node.node());
    }
  }
  uint32_t config_defaults_date = defaults_date_cvar->GetTypedConfigValue();
  if (update_if_no_version_stored || config_defaults_date) {
    cvar::IConfigVarUpdate::ApplyUpdates(config_defaults_date);
  }
  // After the dated updates, which may themselves rewrite these values.

  // Check for type mismatch warnings
  if (cvar::config_type_mismatch_warnings &&
      !cvar::config_type_mismatch_warnings->empty()) {
    std::string warning_message =
        "The following config values had invalid types and have been reset to "
        "defaults:\n\n";
    for (const auto& name : *cvar::config_type_mismatch_warnings) {
      warning_message += "  - " + name + "\n";
    }
    warning_message +=
        "\nPlease check your config file. The config will be saved with the "
        "correct types.";

    xe::ShowSimpleMessageBox(xe::SimpleMessageBoxType::Warning,
                             warning_message);

    // Clear warnings
    cvar::config_type_mismatch_warnings->clear();
  }

  XELOGI("Loaded config: {}", file_path);
}

void ReadGameConfig(const std::filesystem::path& file_path) {
  if (!cvar::ConfigVars) {
    return;
  }
  toml::table config;
  try {
    config = toml::parse_file(xe::path_to_utf8(file_path));
  } catch (const toml::parse_error& e) {
    XELOGW("Failed to parse game config '{}': {}", file_path,
           e.description());
    return;
  }
  for (auto& it : *cvar::ConfigVars) {
    auto config_var = static_cast<cvar::IConfigVar*>(it.second);
    toml::path config_key =
        toml::path(config_var->category() + "." + config_var->name());

    const auto config_key_node = config.at_path(config_key);
    if (config_key_node) {
      // The game layer, not the config value: SaveConfig writes config
      // values, so a per-title setting loaded as one was saved into the
      // user's config and applied to every title launched after it (Mass
      // Effect's strict occlusion and completion wait, Resident Evil 5's
      // interpolator fill).
      config_var->LoadGameConfigValue(config_key_node.node());
    }
  }
  XELOGI("Loaded game config: {}", file_path);
}

void SaveConfig() {
  if (config_path.empty()) {
    return;
  }

  // All cvar defaults have been updated on loading - store the current date.
  auto defaults_date_cvar =
      dynamic_cast<cvar::ConfigVar<uint32_t>*>(cv::cv_defaults_date);
  assert_not_null(defaults_date_cvar);
  defaults_date_cvar->SetConfigValue(
      cvar::IConfigVarUpdate::GetLastUpdateDate());

  std::vector<cvar::IConfigVar*> vars;
  if (cvar::ConfigVars) {
    for (const auto& s : *cvar::ConfigVars) {
      vars.push_back(s.second);
    }
  }
  std::sort(vars.begin(), vars.end(), [](auto a, auto b) {
    if (a->category() < b->category()) {
      return true;
    }
    if (a->category() > b->category()) {
      return false;
    }
    if (a->name() < b->name()) {
      return true;
    }
    return false;
  });

  // we use our own write logic because cpptoml doesn't
  // allow us to specify comments :(
  std::string last_category;
  bool last_multiline_description = false;
  xe::StringBuffer sb;
  for (auto config_var : vars) {
    if (config_var->is_transient()) {
      continue;
    }

    if (last_category != config_var->category()) {
      if (!last_category.empty()) {
        sb.Append('\n', 2);
      }
      last_category = config_var->category();
      last_multiline_description = false;
      sb.AppendFormat("[{}]\n", last_category);
    } else if (last_multiline_description) {
      last_multiline_description = false;
      sb.Append('\n');
    }

    auto value = config_var->config_value();
    size_t line_count;
    if (xe::utf8::find_any_of(value, "\n") == std::string_view::npos) {
      auto line = fmt::format("{} = {}", config_var->name(),
                              config_var->config_value());
      sb.Append(line);
      line_count = xe::utf8::count(line);
    } else {
      auto lines = xe::utf8::split(value, "\n");
      auto first = lines.cbegin();
      sb.AppendFormat("{} = {}\n", config_var->name(), *first);
      auto last = std::prev(lines.cend());
      for (auto it = std::next(first); it != last; ++it) {
        sb.Append(*it);
        sb.Append('\n');
      }
      sb.Append(*last);
      line_count = xe::utf8::count(*last);
    }

    constexpr size_t value_alignment = 50;
    const auto& description = config_var->description();
    if (!description.empty()) {
      if (line_count < value_alignment) {
        sb.Append(' ', value_alignment - line_count);
      }
      if (xe::utf8::find_any_of(description, "\n") == std::string_view::npos) {
        sb.AppendFormat("\t# {}\n", config_var->description());
      } else {
        auto lines = xe::utf8::split(description, "\n");
        auto first = lines.cbegin();
        sb.Append("\t# ");
        sb.Append(*first);
        sb.Append('\n');
        for (auto it = std::next(first); it != lines.cend(); ++it) {
          sb.Append(' ', value_alignment);
          sb.Append("\t# ");
          sb.Append(*it);
          sb.Append('\n');
        }
        last_multiline_description = true;
      }
    }
  }

  // save the config file
  xe::filesystem::CreateParentFolder(config_path);

  auto handle = xe::filesystem::OpenFile(config_path, "wb");
  if (!handle) {
    XELOGE("Failed to open '{}' for writing.", config_path);
  } else {
    fwrite(sb.buffer(), 1, sb.length(), handle);
    fclose(handle);
  }
}

void SetupConfig(const std::filesystem::path& config_folder) {
  config::config_folder = config_folder;
  // check if the user specified a specific config to load
  if (!cvars::config.empty()) {
    config_path = xe::to_path(cvars::config);
    if (std::filesystem::exists(config_path)) {
      // An external config file may contain only explicit overrides - in this
      // case, it will likely not contain the defaults version; don't update
      // from the version 0 in this case. Or, it may be a full config - in this
      // case, if it's recent enough (created at least in 2021), it will contain
      // the version number - updates the defaults in it.
      ReadConfig(config_path, false);
      return;
    }
  }
  // if the user specified a --config argument, but the file doesn't exist,
  // let's also load the default config
  if (!config_folder.empty()) {
    config_path = config_folder / config_name;
    for (const std::string_view legacy_name : kLegacyConfigNames) {
      if (std::filesystem::exists(config_path)) {
        break;
      }
      const auto legacy_path = config_folder / legacy_name;
      if (!std::filesystem::exists(legacy_path)) {
        continue;
      }
      std::error_code ec;
      std::filesystem::rename(legacy_path, config_path, ec);
      if (ec) {
        // Read the old file in place; SaveConfig below writes the new name.
        XELOGW("Failed to rename '{}' to '{}': {}", legacy_path, config_path,
               ec.message());
        ReadConfig(legacy_path, true);
      } else {
        XELOGI("Renamed '{}' to '{}'", legacy_path, config_path);
      }
      break;
    }
    if (std::filesystem::exists(config_path)) {
      ReadConfig(config_path, true);
    }
    // Re-save the loaded config to present the most up-to-date list of
    // parameters to the user, if new options were added, descriptions were
    // updated, or default values were changed.
    SaveConfig();
  }
}

std::string NormalizeGameConfigTitleId(std::string_view title_id) {
  if (title_id.size() != 8) {
    return {};
  }
  std::string normalized;
  normalized.reserve(8);
  for (char c : title_id) {
    const unsigned char u = static_cast<unsigned char>(c);
    if (!std::isxdigit(u)) {
      return {};
    }
    normalized.push_back(char(std::toupper(u)));
  }
  return normalized;
}

struct GameConfigSource {
  std::filesystem::path path;
};

// Built-in per-title defaults shipped with the program (docs/game_configs:
// beside a bare binary as game_configs/, inside the app bundle as
// Contents/Resources/game_configs/), then the user's own file in the storage
// root's config/ folder, which overrides them.
std::vector<GameConfigSource> GameConfigSourcesFor(
    std::string_view title_id) {
  std::vector<GameConfigSource> sources;
  const std::string normalized = NormalizeGameConfigTitleId(title_id);
  if (normalized.empty()) {
    return sources;
  }
  const std::string file_name = normalized + game_config_suffix;
  const auto exe_folder = xe::filesystem::GetExecutableFolder();
  for (const auto& folder :
       {exe_folder / "game_configs",
        exe_folder / ".." / "Resources" / "game_configs"}) {
    const auto bundled_path = folder / file_name;
    if (std::filesystem::exists(bundled_path)) {
      sources.push_back({bundled_path});
      break;
    }
  }
  const auto game_config_path =
      config_folder / "config" / (normalized + game_config_suffix);
  if (std::filesystem::exists(game_config_path)) {
    sources.push_back({game_config_path});
  }
  return sources;
}

bool ParseGameConfigFile(const std::filesystem::path& path,
                         toml::table* out_table) {
  try {
    *out_table = toml::parse_file(xe::path_to_utf8(path));
    return true;
  } catch (const toml::parse_error& e) {
    XELOGW("Failed to parse game config '{}': {}", path, e.description());
    return false;
  }
}

void ClearGameConfigValuesInternal() {
  if (!cvar::ConfigVars) {
    return;
  }
  for (auto& it : *cvar::ConfigVars) {
    static_cast<cvar::IConfigVar*>(it.second)->ClearGameConfigValue();
  }
}

const toml::node* FindGameConfigVarNode(const toml::table& table,
                                        const cvar::IConfigVar* var) {
  const toml::node* category = table.get(var->category());
  if (!category || !category->is_table()) {
    return nullptr;
  }
  return category->as_table()->get(var->name());
}

// Title ID whose per-title layer is currently applied, empty after a clear.
std::string game_config_loaded_title_id;

const std::set<std::string_view>& LiveGameConfigSettings() {
  static const std::set<std::string_view> kLive = {
      "volume",
      "mute",
      "enable_xmp",
      "vibration",
      "left_stick_deadzone_percentage",
      "right_stick_deadzone_percentage",
      "left_stick_anti_deadzone_percentage",
      "right_stick_anti_deadzone_percentage",
      "guide_button",
      "controller_hotkeys",
      "show_fps",
      "time_scalar",
      "hide_cursor_on_idle",
      "metal_unwritten_interpolators",
      "metal_completion_wait_exports",
      "limit_uncapped_games",
      "uncapped_games_fps",
      "fullscreen",
      "preferences_key",
      "preferences_button",
      "dashboard_freezes_game",
      "media_downloads_asked",
      "disabled_controller_hotkeys",
      "check_for_updates",
      "check_for_updates_asked",
      "disable_doubleclick_fullscreen",
      "log_level",
      "mic_input_device",
      "mic_input_device_2",
      "mic_input_channel",
      "screenshot_path",
      "writable_code_segments",
      "audio_output_device",
      "audio_surround_mode",
      "audio_channel_map",
      "kinect_preview",
      "kinect_preview_mode",
      "kinect_preview_skeleton",
      "kinect_tilt",
      "show_achievement_notification",
      "local_network_permission_asked",
  };
  return kLive;
}

const std::set<std::string_view>& TitleLaunchSafeSettings() {
  // Keys from the built-in per-title files that are read while the title runs
  // (after LaunchPath) or when its first frames are drawn, plus settings whose
  // consumers read the cvar after launch. Anything not listed here triggers a
  // fresh process with the per-title layer loaded before Emulator::Setup, so
  // startup-only settings (renderer, resolution scale, audio, HID, patches)
  // always belong to the launched title.
  static const std::set<std::string_view> kSafe = {
      // Built-in per-title keys.
      "metal_memexport_raster",
      "occlusion_query",
      "jit_ordered_load_functions",
      "jit_precompile_functions",
      "enable_early_precompilation",
      "texture_point_snap",
      "scanline_counter_stay_in_vblank",
      "scanline_counter_from_time",
      "readback_resolve",
      "metal_unwritten_interpolators_title",
      "metal_rt_compressible",
      "metal_eager_publish_title",
      "metal_completion_wait_title",
      "macos_spin0_depress",
      "kernel_vd_global_device_preset",
      "ignore_offset_for_ranged_allocations",
      "force_depth_clamp",
      "draw_resolution_scaled_texture_offsets",
      "device_selector_complete_immediately",
      "depth_float24_convert_in_pixel_shader",
      "clear_memory_page_state",
      // Consumed when the title launches or dynamically.
      "window_guest_resolution_mode",
      "keyboard_mode",
      "keyboard_user_index",
      "apply_title_update",
      "allow_incompatible_title_update",
  };
  return kSafe;
}

void LoadGameConfig(const std::string_view title_id) {
  game_config_loaded_title_id.clear();
  if (!cvar::ConfigVars) {
    return;
  }
  ClearGameConfigValuesInternal();
  const std::string normalized = NormalizeGameConfigTitleId(title_id);
  if (normalized.empty()) {
    return;
  }
  for (const GameConfigSource& source : GameConfigSourcesFor(normalized)) {
    ReadGameConfig(source.path);
  }
  game_config_loaded_title_id = normalized;
}

void ClearGameConfig() {
  ClearGameConfigValuesInternal();
  game_config_loaded_title_id.clear();
}

void ReloadGameConfigVar(const std::string_view title_id,
                         cvar::IConfigVar* var) {
  if (!var) {
    return;
  }
  var->ClearGameConfigValue();
  for (const GameConfigSource& source : GameConfigSourcesFor(title_id)) {
    toml::table table;
    if (!ParseGameConfigFile(source.path, &table)) {
      continue;
    }
    if (const toml::node* node = FindGameConfigVarNode(table, var)) {
      var->LoadGameConfigValue(node);
    }
  }
}

bool IsGameConfigLoadedFor(const std::string_view title_id) {
  const std::string normalized = NormalizeGameConfigTitleId(title_id);
  return !normalized.empty() && normalized == game_config_loaded_title_id;
}

bool HasLoadedGameConfig() { return !game_config_loaded_title_id.empty(); }

std::vector<std::string> LoadedGameConfigCvarNames() {
  std::vector<std::string> names;
  if (!cvar::ConfigVars) {
    return names;
  }
  for (const auto& [name, var] : *cvar::ConfigVars) {
    if (var->HasGameConfigValue()) {
      names.push_back(name);
    }
  }
  return names;
}

bool IsNextLaunchSettingName(std::string_view name) {
  // Kept in sync with NEXT_LAUNCH in UI-1x/x1/meta.ts.
  static const std::set<std::string_view> kNextLaunch = {
      "gpu",
      "vsync",
      "framerate_limit",
      "draw_resolution_scale_x",
      "draw_resolution_scale_y",
      "window_guest_resolution_mode",
      "metal_msaa_clear_fold",
      "metal_memexport_raster_mode",
      "metal_stencil_export",
      "metal_resolve_span_coalesce",
      "metal_raster_sync_skip",
      "metal_raster_mark_skip",
      "metal_fsr_half_precision",
      "apu",
      "kinect_mode",
      "allow_nui_initialization",
      "kinect_mirror",
      "kinect_microphone",
      "kinect_host_microphone",
      "hid",
      "xma_decoder",
      "use_dedicated_xma_thread",
      "apu_max_queued_frames",
      "guest_thread_qos",
      "guest_thread_qos_class",
      "ignore_thread_priorities",
      "ignore_thread_affinities",
      "ignore_trap_instructions",
      "disable_context_promotion",
      "clock_no_scaling",
      "clock_source_raw",
      "apply_patches",
      "allow_plugins",
      "apply_title_update",
      "allow_incompatible_title_update",
      "mount_cache",
      "mount_scratch",
      "mount_memory_unit",
      "storage_root",
      "content_root",
      "cache_root",
      "install_root",
      "save_root",
      "keyboard_mode",
      "keyboard_user_index",
      "discord",
  };
  return kNextLaunch.contains(name);
}

bool IsLiveGameConfigSettingName(std::string_view name) {
  if (IsNextLaunchSettingName(name)) {
    return false;
  }
  if (name.starts_with("keybind_") || name.starts_with("postprocess_") ||
      name.starts_with("present_") ||
      name.starts_with("logged_profile_slot_")) {
    return true;
  }
  return LiveGameConfigSettings().contains(name);
}

bool GameConfigNeedsFreshProcess(const std::string_view title_id) {
  const std::string normalized = NormalizeGameConfigTitleId(title_id);
  if (normalized.empty() || !cvar::ConfigVars) {
    return false;
  }
  for (const GameConfigSource& source : GameConfigSourcesFor(normalized)) {
    toml::table table;
    if (!ParseGameConfigFile(source.path, &table)) {
      continue;
    }
    for (auto&& [category_key, category_node] : table) {
      if (!category_node.is_table()) {
        continue;
      }
      const std::string category_name(category_key.str());
      if (category_name == "Console") {
        continue;
      }
      for (auto&& [key, value] : *category_node.as_table()) {
        const std::string name(key.str());
        auto it = cvar::ConfigVars->find(name);
        if (it == cvar::ConfigVars->end()) {
          continue;
        }
        cvar::IConfigVar* var = it->second;
        if (var->category() != category_name || var->is_transient()) {
          continue;
        }
        if (var->GameConfigValueMatchesCurrent(&value)) {
          continue;
        }
        if (name == "mount_cache") {
          // mount_cache=false is honored by CompleteLaunch unmounting the
          // cache devices; mount_cache=true needs the pre-title mount that
          // runs before Setup.
          if (auto enabled = value.value<bool>(); enabled && *enabled) {
            return true;
          }
          continue;
        }
        if (IsLiveGameConfigSettingName(name) ||
            TitleLaunchSafeSettings().contains(name)) {
          continue;
        }
        return true;
      }
    }
  }
  return false;
}

}  // namespace config
