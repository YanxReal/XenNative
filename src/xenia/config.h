/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2020 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#ifndef XENIA_CONFIG_H_
#define XENIA_CONFIG_H_

#include <filesystem>
#include <string>
#include <string_view>
#include <vector>
#if defined(__clang__)
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wabsolute-value"
#endif
#include "third_party/tomlplusplus/toml.hpp"
#if defined(__clang__)
#pragma clang diagnostic pop
#endif

namespace cvar {
class IConfigVar;
}

toml::parse_result ParseFile(const std::filesystem::path& filename);

namespace config {
// The config file's name in the storage root.
extern std::string config_name;

void SetupConfig(const std::filesystem::path& config_folder);
// Replaces the per-title layer (built-in defaults, then the user's own file)
// for title_id. Values from a previous title are dropped first so a removed
// override cannot linger in memory.
void LoadGameConfig(const std::string_view title_id);
// Drops the per-title layer and restores every cvar to its global value.
void ClearGameConfig();
// Re-reads one cvar's per-title value for title_id from the built-in and user
// files, or clears it back to the global value when neither sets it.
void ReloadGameConfigVar(const std::string_view title_id, cvar::IConfigVar* var);
bool IsGameConfigLoadedFor(const std::string_view title_id);
bool HasLoadedGameConfig();
// Names of cvars that currently hold a per-title value.
std::vector<std::string> LoadedGameConfigCvarNames();
// Settings the shell marks as taking effect on the next game launch (kept in
// sync with NEXT_LAUNCH in UI-1x/x1/meta.ts).
bool IsNextLaunchSettingName(std::string_view name);
// True when a per-title change can be applied to the running title without
// restarting it (live hooks or values read dynamically every frame).
bool IsLiveGameConfigSettingName(std::string_view name);
// True when launching title_id needs a fresh process that loads this title's
// config before Emulator::Setup (renderer, internal resolution, patches...).
bool GameConfigNeedsFreshProcess(const std::string_view title_id);
void SaveConfig();
}  // namespace config

#endif  // XENIA_CONFIG_H_
