/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Xenia Canary. All rights reserved.                          *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "xenia/ui/updater_mac.h"

#import <Cocoa/Cocoa.h>

#include <string>

#include "xenia/base/cvar.h"
#include "xenia/base/logging.h"

DEFINE_string(check_for_updates, "launch",
              "When to look online for a newer XenNative (Sparkle): "
              "launch (each time the app starts), weekly, monthly or never. "
              "It offers the update and installs nothing without asking. "
              "Checking by hand from the app menu works whatever this is.",
              "UI");
DEFINE_bool(check_for_updates_asked, false,
            "Whether the first-launch question about update checks has been "
            "answered. Until it is, the app does not look for updates on its "
            "own.",
            "UI");
DEFINE_string(update_channel, "default",
              "Which update channel to follow: default (release builds use "
              "release, pre-release/development builds use development), "
              "release or development.",
              "UI");

static NSString* const kReleaseFeedURL =
    @"https://github.com/YanxReal/XenNative/releases/latest/download/"
    @"appcast.xml";
static NSString* const kDevelopmentFeedURL =
    @"https://github.com/YanxReal/XenNative/releases/download/dev-channel/"
    @"appcast.xml";

// The parts of Sparkle's API used here. The framework is loaded at run time
// (no link-time dependency), so its classes are reached through these
// declarations rather than its headers.
@protocol XeSparkleUpdater <NSObject>
@property(nonatomic) BOOL automaticallyChecksForUpdates;
@property(nonatomic) NSTimeInterval updateCheckInterval;
@property(nonatomic, readonly) BOOL canCheckForUpdates;
- (void)checkForUpdatesInBackground;
- (void)resetUpdateCycle;
@end

@protocol XeSparkleUpdaterController <NSObject>
- (instancetype)initWithStartingUpdater:(BOOL)startUpdater
                        updaterDelegate:(id)updaterDelegate
                     userDriverDelegate:(id)userDriverDelegate;
@property(nonatomic, readonly) id<XeSparkleUpdater> updater;
- (void)startUpdater;
- (void)checkForUpdates:(id)sender;
@end

// Sparkle asks its delegate for the feed before every check, so changing
// update_channel moves between the stable and dev appcasts without rewriting
// Info.plist or restarting the app.
@interface XeSparkleUpdaterDelegate : NSObject
- (NSString*)feedURLStringForUpdater:(id)updater;
- (void)updater:(id)updater didFindValidUpdate:(id)item;
- (void)updaterDidNotFindUpdate:(id)updater error:(NSError*)error;
- (void)updater:(id)updater didAbortWithError:(NSError*)error;
- (void)updater:(id)updater
    didFinishUpdateCycleForUpdateCheck:(NSInteger)updateCheck
                                  error:(NSError*)error;
@end

static std::string DefaultMacUpdateChannel() {
  NSBundle* bundle = [NSBundle mainBundle];
  NSString* channel = [bundle objectForInfoDictionaryKey:@"XNBuildChannel"];
  if ([channel isEqualToString:@"development"]) {
    return "development";
  }
  if ([channel isEqualToString:@"release"] ||
      [channel isEqualToString:@"sponsor"]) {
    return "release";
  }
  // Bare development binaries have no Info.plist channel; mirror app_version.h
  // and derive it from the version (X.Y.Z is a release, +N or -tag is a dev).
  NSString* version =
      [bundle objectForInfoDictionaryKey:@"CFBundleShortVersionString"];
  if (version.length == 0 || [version isEqualToString:@"dev"] ||
      [version rangeOfString:@"+"].location != NSNotFound ||
      [version rangeOfString:@"-"].location != NSNotFound) {
    return "development";
  }
  return "release";
}

static std::string EffectiveMacUpdateChannel() {
  if (cvars::update_channel == "release" ||
      cvars::update_channel == "development") {
    return cvars::update_channel;
  }
  return DefaultMacUpdateChannel();
}

static NSString* EffectiveMacFeedURLString() {
  const std::string channel = EffectiveMacUpdateChannel();
  if (channel == DefaultMacUpdateChannel()) {
    // Respect a packaged --feed-url override while the user is on the build's
    // own default channel.
    NSString* feed =
        [[NSBundle mainBundle] objectForInfoDictionaryKey:@"SUFeedURL"];
    if (feed.length) {
      return feed;
    }
  }
  return channel == "development" ? kDevelopmentFeedURL : kReleaseFeedURL;
}

static const char* ErrorText(NSError* error) {
  return error ? (error.localizedDescription.UTF8String ?: "error") : "none";
}

@implementation XeSparkleUpdaterDelegate
- (NSString*)feedURLStringForUpdater:(id)updater {
  NSString* feed = EffectiveMacFeedURLString();
  XELOGI("Updater: Sparkle asking for feed, returning {}",
         feed.UTF8String ?: "?");
  return feed;
}
- (void)updater:(id)updater didFindValidUpdate:(id)item {
  XELOGI("Updater: Sparkle found an update");
}
- (void)updaterDidNotFindUpdate:(id)updater error:(NSError*)error {
  XELOGI("Updater: Sparkle found no update ({})", ErrorText(error));
}
- (void)updater:(id)updater didAbortWithError:(NSError*)error {
  XELOGI("Updater: Sparkle aborted with error ({})", ErrorText(error));
}
- (void)updater:(id)updater
    didFinishUpdateCycleForUpdateCheck:(NSInteger)updateCheck
                                  error:(NSError*)error {
  XELOGI("Updater: Sparkle cycle finished (check {}, error {})",
         updateCheck == 0 ? "manual"
                          : (updateCheck == 1 ? "background" : "probe"),
         ErrorText(error));
}
@end

namespace xe {
namespace ui {

namespace {
id<XeSparkleUpdaterController> updater_controller = nil;
XeSparkleUpdaterDelegate* updater_delegate = nil;
bool start_attempted = false;
bool portable_inside_bundle = false;
}  // namespace

void SetMacUpdaterPortableInsideBundle(bool inside_bundle) {
  portable_inside_bundle = inside_bundle;
  ApplyMacUpdaterSettings();
}

bool StartMacUpdater() {
  if (start_attempted) {
    return updater_controller != nil;
  }
  start_attempted = true;
  NSBundle* main_bundle = [NSBundle mainBundle];
  NSString* feed = [main_bundle objectForInfoDictionaryKey:@"SUFeedURL"];
  NSURL* frameworks = main_bundle.privateFrameworksURL;
  if (feed.length == 0 || !frameworks) {
    return false;
  }
  NSBundle* sparkle = [NSBundle
      bundleWithURL:[frameworks URLByAppendingPathComponent:@"Sparkle.framework"]];
  if (!sparkle) {
    return false;
  }
  NSError* error = nil;
  if (![sparkle loadAndReturnError:&error]) {
    XELOGE("Updater: could not load Sparkle: {}",
           error ? error.localizedDescription.UTF8String : "unknown error");
    return false;
  }
  Class controller_class = NSClassFromString(@"SPUStandardUpdaterController");
  if (!controller_class) {
    XELOGE("Updater: Sparkle has no SPUStandardUpdaterController");
    return false;
  }
  updater_delegate = [[XeSparkleUpdaterDelegate alloc] init];
  // Created stopped so the user's choice is set before the updater starts and
  // schedules its first check.
  updater_controller = [(id<XeSparkleUpdaterController>)[controller_class alloc]
      initWithStartingUpdater:NO
              updaterDelegate:updater_delegate
           userDriverDelegate:nil];
  if (!updater_controller) {
    return false;
  }
  ApplyMacUpdaterSettings();
  [updater_controller startUpdater];
  // "launch" is not a Sparkle schedule: a quiet check now, which shows
  // nothing unless an update is found. Suppressed when portable storage lives
  // inside the .app bundle so Sparkle does not wipe it on install.
  if (!portable_inside_bundle && cvars::check_for_updates_asked &&
      cvars::check_for_updates == "launch") {
    [updater_controller.updater checkForUpdatesInBackground];
  }
  XELOGI("Updater: Sparkle {} started, channel {}, feed {}, checks {}",
         [[sparkle objectForInfoDictionaryKey:@"CFBundleShortVersionString"]
             UTF8String] ?: "?",
         EffectiveMacUpdateChannel(), EffectiveMacFeedURLString().UTF8String,
         cvars::check_for_updates_asked ? cvars::check_for_updates
                                        : std::string("not asked yet"));
  return true;
}

bool IsMacUpdaterAvailable() { return updater_controller != nil; }

void CheckForMacUpdates() {
  if (portable_inside_bundle) {
    NSAlert* alert = [[NSAlert alloc] init];
    alert.alertStyle = NSAlertStyleWarning;
    alert.messageText =
        NSLocalizedString(@"Move portable files outside XenNative.app first", nil);
    alert.informativeText = NSLocalizedString(
        @"XenNative found portable.txt inside XenNative.app/Contents/MacOS/. "
        @"Installing an update replaces the whole XenNative.app bundle and "
        @"would remove portable data stored inside it.\n\n"
        @"Move portable.txt, XenNative.config.toml, and your portable folders "
        @"next to XenNative.app (the same folder as the app), relaunch, and "
        @"try checking for updates again.",
        nil);
    [alert addButtonWithTitle:NSLocalizedString(@"OK", nil)];
    [alert runModal];
    return;
  }
  if (!StartMacUpdater()) {
    return;
  }
  XELOGI("Updater: manual check requested (canCheck {})",
         updater_controller.updater.canCheckForUpdates ? "yes" : "no");
  [updater_controller checkForUpdates:nil];
}

void CheckForMacUpdatesInBackground() {
  if (updater_controller && !portable_inside_bundle) {
    [updater_controller.updater checkForUpdatesInBackground];
  }
}

void ApplyMacUpdaterSettings() {
  if (!updater_controller) {
    return;
  }
  if (portable_inside_bundle) {
    updater_controller.updater.automaticallyChecksForUpdates = NO;
    return;
  }
  // weekly / monthly are Sparkle's own schedule; launch and never turn it off
  // (launch checks from StartMacUpdater instead), as does a first-launch
  // question not answered yet. Anything else reads as launch.
  const std::string& when = cvars::check_for_updates;
  id<XeSparkleUpdater> updater = updater_controller.updater;
  if (cvars::check_for_updates_asked &&
      (when == "weekly" || when == "monthly")) {
    updater.updateCheckInterval =
        when == "weekly" ? 7.0 * 24 * 3600 : 30.0 * 24 * 3600;
    updater.automaticallyChecksForUpdates = YES;
  } else {
    updater.automaticallyChecksForUpdates = NO;
  }
}

std::string GetMacUpdateChannel() { return EffectiveMacUpdateChannel(); }

std::string GetMacDefaultUpdateChannel() { return DefaultMacUpdateChannel(); }

void ApplyMacUpdateChannel() {
  if (updater_controller) {
    [updater_controller.updater resetUpdateCycle];
  }
  XELOGI("Updater: update channel {}, feed {}", EffectiveMacUpdateChannel(),
         EffectiveMacFeedURLString().UTF8String ?: "?");
}

void SetMacUpdateChannel(const std::string& channel) {
  if (channel != "release" && channel != "development" &&
      channel != "default") {
    return;
  }
  auto* var =
      dynamic_cast<cvar::ConfigVar<std::string>*>(cv::cv_update_channel);
  if (var) {
    var->OverrideConfigValue(channel);
  } else {
    cvars::update_channel = channel;
  }
  ApplyMacUpdateChannel();
}

}  // namespace ui
}  // namespace xe
