# Testing XenNative

Testing games, reporting what works and what breaks is one of the most useful
ways to help XenNative. You do not need to build the app or write code: every
test on a real Mac makes the next release better for everyone.

## Stable and Development channels

Release builds follow the **Stable** update channel and pre-release builds
follow **Development**. You can switch either way at any time:

1. Open **Settings → Updates**.
2. Under **Update channel**, choose **Development** to test upcoming changes
   or **Stable** to return to regular releases.
3. Use **Check for Updates** after switching.

Development builds include the changes from `main` that are not in a stable
release yet. Both channels ship in the same public build; nothing is installed
without your confirmation.

## What to test

- **Starting a game:** boot, intro videos, menus, starting a new game and
  loading an existing save.
- **Graphics:** flickering, missing or corrupted textures, shadows and
  effects; try the game's normal settings and, if relevant, 2x/3x internal
  resolution and the Preserve/Fill aspect-ratio option.
- **Audio:** music, speech, sound effects, cutscenes and any crackles or
  dropouts; for surround setups, try the 5.1 speaker test and each output mode.
- **Controllers and Kinect:** buttons, sticks, triggers, vibration,
  hot-plugging and, with a Kinect sensor connected, tracking, preview modes
  and skeleton overlay.
- **Achievements and installed content:** unlocking achievements, opening the
  achievements browser and toggling unlock notifications; installing,
  filtering, revealing in Finder and removing DLC or title updates.
- **System Link:** hosting and joining a match between two Macs on the same
  network.
- **Regressions:** if a game worked before, note the previous version and
  what changed.
- **Updates and the app:** updating from an older build, the first run,
  settings persistence, portable mode and shutdown.

When a new development build is published, its release notes list the changes
worth testing. Issues labelled `needs-testing` are also good targets.

## Reporting a test result or a bug

Use the [Test result or compatibility report](https://github.com/YanxReal/XenNative/issues/new/choose)
form to share whether a game works, has regressions or does not boot. Use the
**Bug report** form for an app or emulator problem that is not a game result.

Include:

- The game name and title ID when known.
- XenNative version and build from **Settings → About XenNative**.
- Update channel (Stable or Development) and any changed settings.
- Your Mac model and macOS version.
- Clear steps and what happened compared with what you expected.
- The log from `~/XenNative/logs/xenia.log` and, when possible, the
  diagnostic bundle:

  ```sh
  tools/diagnostics/collect_xennative_diagnostics.sh <scenario> "/path/to/game"
  ```

Never attach game files, encryption keys, saves or other content you do not
have the right to share. Report security problems privately as described in
[SECURITY.md](../SECURITY.md).

## Credits and priority

People who help XenNative can ask to be credited in
[CONTRIBUTORS.md](../CONTRIBUTORS.md), which appears in **About XenNative** and
in release notes. Contributors and sponsors can move up in the credits list
according to their contribution or support level, and their improvement
ideas, bug reports, fixes and new feature work receive priority review. The
same public quality and security checks apply to every change, and every
change ships in the public build. Sponsors can also opt in through
[sponsors.md](../sponsors.md).
