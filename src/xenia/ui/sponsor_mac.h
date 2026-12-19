/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Xenia Canary. All rights reserved.                          *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#ifndef XENIA_UI_SPONSOR_MAC_H_
#define XENIA_UI_SPONSOR_MAC_H_

#include <cstdint>
#include <string>

namespace xe {
namespace ui {

// Optional sponsor account verification and appearance (macOS).
//
// XenNative ships one public release build. Sponsors sign in with GitHub
// Sponsors or Patreon in the default browser; after the membership is
// verified, the app decrypts the embedded sponsor icon and switches the app
// icon (Dock, app switcher, About and the Finder bundle icon) plus the
// support card to the sponsor thanks. Sessions are stored encrypted.
// Main thread only.

struct SponsorProviderInfo {
  bool pending = false;
  bool validating = false;
  bool signed_in = false;
  bool active = false;
  std::string login;
  std::string user_code;
  std::string error;
};

// Loads stored sessions, applies the sponsor appearance if one was active,
// and starts background revalidation. Safe to call more than once.
void StartSponsorSupport();

void SignInSponsorGitHub();
void SignOutSponsorGitHub();
void SignInSponsorPatreon();
void SignOutSponsorPatreon();

SponsorProviderInfo GetSponsorGitHubInfo();
SponsorProviderInfo GetSponsorPatreonInfo();

// True when GitHub Sponsors or Patreon membership is verified active.
bool IsSponsorActive();

// Increments whenever sponsor state or appearance changes; the dashboard polls
// it to push a fresh state.
uint64_t SponsorVersion();

}  // namespace ui
}  // namespace xe

#endif  // XENIA_UI_SPONSOR_MAC_H_
