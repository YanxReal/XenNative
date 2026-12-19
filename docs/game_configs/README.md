# Per-title configs

Every `<title id>.config.toml` in this folder is a built-in default for that
title. The build copies the folder beside the binary as `game_configs/`, and
the app bundle includes it at `Contents/Resources/game_configs/`. When a title
starts, `LoadGameConfig` applies the matching built-in file, then loads the
user's own `<storage root>/config/<title id>.config.toml` on top, so user keys
override the defaults.

## How the per-title layer works

- Each title start replaces the per-title layer instead of accumulating it.
  When the title stops, the layer is cleared and the global config applies
  again.
- When a game is launched from the dashboard, settings that are fixed during
  emulator setup make the app hand off to a fresh process with the config
  already loaded before setup. Settings read after launch are applied in
  place.
- While a title is running, live settings changed from Game settings apply
  immediately. Startup-only settings show the restart-game prompt rather than
  requiring an app restart.
- All built-in and user keys are applied. User `[Console] resolution`
  overrides are read by the console config callback.

## Samples

`samples/` contains reference files that are **not** applied automatically:
they preserve historical workarounds (such as Halo 3's `mount_cache = false`,
superseded by the real cache-partition fix on 2026-09-17).
