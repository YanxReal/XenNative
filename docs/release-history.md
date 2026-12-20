# XenNative release history

This page records XenNative's own public releases and links to the release
notes kept in the repository.

| Release | Date | Highlights |
| --- | --- | --- |
| [1.0.1](releases/1.0.1.md) | December 19, 2026 | Patch release: controller button mappings move into the XenNative data folder and survive app updates; controller navigation brings the dashboard forward so the selection ring is always visible. |
| [1.0.0](releases/1.0.0.md) | December 19, 2026 | First public release: a native Metal emulator for Apple silicon Macs with an Xbox-style dashboard, game library, higher internal resolutions, System Link, microphone input and controller setup. |

## XenNative 1.0.1

XenNative 1.0.1 is a patch release for 1.0.0. Controller button mappings are
now stored in `gamecontrollerdb.txt` inside the XenNative data folder
(`~/XenNative` by default, or the moved data folder) instead of inside the app
bundle, so they survive relaunches, app updates and replacing the app. Existing
mappings next to the executable are imported on first launch. Controller
navigation also brings the window and dashboard web view forward so the
selected item stays visible across the whole UI when another app was active.
The emulator, dashboard and all other 1.0.0 features are otherwise unchanged.

Read the [XenNative 1.0.1 release notes](releases/1.0.1.md) for the full
summary.

## XenNative 1.0.0

XenNative 1.0.0 is the first public release. It brings the native Metal
renderer, the Xbox-style dashboard and the `~/XenNative` data model together
in one Apple silicon app for macOS 15 and later.

- **Rendering:** Metal renderer, 1x–3x internal resolution, Bilinear, AMD
  CAS, AMD FSR 1.0 and Apple MetalFX upscaling, FXAA, shader caches and title
  specific graphics fixes.
- **Dashboard and library:** Home, My games, profiles and gamer pictures,
  controller setup, per-game settings and 17 interface languages.
- **Accessibility and Guide:** colour-vision palette focus/selection colours,
  the light-theme Home hero focus ring, and Guide rail/pane navigation with
  Right/Left and LB/RB tabs.
- **Discord Rich Presence:** official Discord Social SDK 1.11.25943 with
  XenNative details/state text, safe title truncation and Website/GitHub
  profile buttons.
- **Multiplayer and input:** System Link over LAN, USB and Mac microphone
  capture, audio-device selection and keyboard play.
- **Data and packaging:** one `~/XenNative` data folder that can be moved,
  built-in per-title configs and patches, and an `arm64`-only app bundle.

Read the [XenNative 1.0.0 release notes](releases/1.0.0.md) for the full
summary and known issues.
