/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2020 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "discord_presence.h"

#if defined(XENNATIVE_HAS_DISCORD_SOCIAL_SDK)

#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <mutex>
#include <string>
#include <string_view>
#include <thread>
#include <utility>

#define DISCORDPP_IMPLEMENTATION
#include "discordpp.h"

#include "xenia/base/logging.h"

namespace xe {
namespace discord {

namespace {

// XenNative's Discord application. Rich Presence does not authenticate, but
// the Social SDK still needs the application ID to identify the game.
constexpr uint64_t kApplicationId = 1583892119079231700ULL;

constexpr char kWebsiteLabel[] = "Website";
constexpr char kWebsiteUrl[] = "https://yanxreal.github.io/XenNative/";
constexpr char kGitHubLabel[] = "GitHub";
constexpr char kGitHubUrl[] = "https://github.com/YanxReal/XenNative";

// Discord caps each Rich Presence text field at 128 bytes. Cut on a UTF-8
// character boundary so a long game title cannot make the whole presence fail.
std::string TruncateUtf8(std::string_view text, size_t max_bytes) {
  if (text.size() <= max_bytes) {
    return std::string(text);
  }
  size_t size = max_bytes;
  while (size > 0 && (static_cast<uint8_t>(text[size]) & 0xC0) == 0x80) {
    --size;
  }
  return std::string(text.substr(0, size));
}

uint64_t NowMilliseconds() {
  using namespace std::chrono;
  return static_cast<uint64_t>(
      duration_cast<milliseconds>(system_clock::now().time_since_epoch())
          .count());
}

enum class PresenceKind {
  kDashboard,
  kPlaying,
};

struct PresenceState {
  PresenceKind kind = PresenceKind::kDashboard;
  std::string game_title;
  uint64_t start_ms = 0;
};

discordpp::Activity BuildActivity(const PresenceState& state) {
  discordpp::Activity activity;
  activity.SetType(discordpp::ActivityTypes::Playing);

  if (state.kind == PresenceKind::kPlaying) {
    static constexpr std::string_view kPlayingPrefix = "Playing ";
    constexpr size_t kMaxFieldBytes = 128;
    const std::string details =
        std::string(kPlayingPrefix) +
        TruncateUtf8(state.game_title, kMaxFieldBytes - kPlayingPrefix.size());
    activity.SetDetails(details);
    activity.SetState("Xbox 360 on Apple silicon");
  } else {
    activity.SetDetails("In the dashboard");
    activity.SetState("Ready to play");
  }

  discordpp::ActivityAssets assets;
  assets.SetLargeImage("app");
  assets.SetLargeText("XenNative");
  activity.SetAssets(std::move(assets));

  discordpp::ActivityTimestamps timestamps;
  timestamps.SetStart(state.start_ms);
  activity.SetTimestamps(std::move(timestamps));

  discordpp::ActivityButton website;
  website.SetLabel(kWebsiteLabel);
  website.SetUrl(kWebsiteUrl);
  activity.AddButton(std::move(website));

  discordpp::ActivityButton github;
  github.SetLabel(kGitHubLabel);
  github.SetUrl(kGitHubUrl);
  activity.AddButton(std::move(github));

  return activity;
}

// The Social SDK wants RunCallbacks called regularly on the same thread that
// owns the Client. A small worker keeps that loop alive without making the
// emulator's main thread pump Discord callbacks.
struct WorkerState {
  std::mutex mutex;
  std::condition_variable cv;
  bool started = false;
  bool stopping = false;
  bool dirty = false;
  PresenceState pending;
  std::thread thread;
};

WorkerState& GetWorker() {
  static WorkerState state;
  return state;
}

void WorkerLoop() {
  // Without Connect() the Social SDK uses direct Rich Presence mode: once the
  // application ID is set, UpdateRichPresence talks to the local Discord
  // desktop client without requiring a Discord login.
  auto client = std::make_shared<discordpp::Client>();
  client->SetApplicationId(kApplicationId);
  client->SetStatusChangedCallback(
      [](discordpp::Client::Status status, discordpp::Client::Error error,
         int32_t error_detail) {
        if (error != discordpp::Client::Error::None) {
          XELOGW("Discord Social SDK status {} error {} detail {}",
                 discordpp::EnumToString(status),
                 discordpp::EnumToString(error), error_detail);
        }
      });

  WorkerState& worker = GetWorker();
  for (;;) {
    PresenceState update;
    bool has_update = false;
    {
      std::lock_guard<std::mutex> lock(worker.mutex);
      if (worker.dirty) {
        update = worker.pending;
        worker.dirty = false;
        has_update = true;
      }
    }

    if (has_update) {
      discordpp::Activity activity = BuildActivity(update);
      client->UpdateRichPresence(
          std::move(activity), [](discordpp::ClientResult result) {
            if (result.Successful()) {
              XELOGI("Discord Rich Presence updated");
            } else {
              XELOGW("Discord Rich Presence update failed: {}",
                     result.Error());
            }
          });
    }

    discordpp::RunCallbacks();

    std::unique_lock<std::mutex> lock(worker.mutex);
    if (worker.stopping) {
      break;
    }
    worker.cv.wait_for(lock, std::chrono::milliseconds(16),
                       [&worker] { return worker.dirty || worker.stopping; });
  }

  client->ClearRichPresence();
  discordpp::RunCallbacks();
  client.reset();
}

void QueuePresence(PresenceKind kind, std::string game_title) {
  WorkerState& worker = GetWorker();
  {
    std::lock_guard<std::mutex> lock(worker.mutex);
    worker.pending.kind = kind;
    worker.pending.game_title = std::move(game_title);
    worker.pending.start_ms = NowMilliseconds();
    worker.dirty = true;
  }
  worker.cv.notify_all();
}

void StartWorker() {
  WorkerState& worker = GetWorker();
  std::lock_guard<std::mutex> lock(worker.mutex);
  if (worker.started) {
    return;
  }
  worker.stopping = false;
  worker.started = true;
  worker.thread = std::thread(WorkerLoop);
}

void StopWorker() {
  WorkerState& worker = GetWorker();
  std::thread thread;
  {
    std::lock_guard<std::mutex> lock(worker.mutex);
    if (!worker.started) {
      return;
    }
    worker.stopping = true;
    worker.started = false;
    thread = std::move(worker.thread);
  }
  worker.cv.notify_all();
  if (thread.joinable()) {
    thread.join();
  }
  {
    std::lock_guard<std::mutex> lock(worker.mutex);
    worker.stopping = false;
    worker.dirty = false;
  }
}

}  // namespace

void DiscordPresence::Initialize() { StartWorker(); }

void DiscordPresence::NotPlaying() {
  QueuePresence(PresenceKind::kDashboard, std::string());
}

void DiscordPresence::PlayingTitle(const std::string_view game_title) {
  QueuePresence(PresenceKind::kPlaying, std::string(game_title));
}

void DiscordPresence::Shutdown() { StopWorker(); }

}  // namespace discord
}  // namespace xe

#else  // !XENNATIVE_HAS_DISCORD_SOCIAL_SDK

// Built without the optional Discord Social SDK: the emulator, UI and all
// other features are unaffected; only Discord Rich Presence is unavailable.
namespace xe {
namespace discord {

void DiscordPresence::Initialize() {}
void DiscordPresence::NotPlaying() {}
void DiscordPresence::PlayingTitle(const std::string_view) {}
void DiscordPresence::Shutdown() {}

}  // namespace discord
}  // namespace xe

#endif  // XENNATIVE_HAS_DISCORD_SOCIAL_SDK
