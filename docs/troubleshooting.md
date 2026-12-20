# Troubleshooting

This page collects fixes for the problems people hit most often. For
installation, settings and general use, read the [user guide](user_guide.md).

## macOS won't open the app

Gatekeeper may warn that it cannot verify XenNative. Go to
**System Settings → Privacy & Security**, scroll to the Security area and
press **Open Anyway** beside the XenNative notice. One confirmation is enough.
Or remove the quarantine flag from Terminal and open the app:

```sh
xattr -dr com.apple.quarantine /Applications/XenNative.app
open /Applications/XenNative.app
```

If macOS says the app is damaged, clear all of its extended attributes and try
again:

```sh
xattr -cr /Applications/XenNative.app
open /Applications/XenNative.app
```

## Updates

Release builds check the Sparkle feed hosted on GitHub Releases and offer to
install new versions; nothing is installed without asking.

- On first launch, choose **When XenNative opens** to check every time the app
  starts. Change this later in **Settings → Updates**.
- **Check for Updates…** in the app menu or the same Settings page checks
  immediately.
- If no update is offered, confirm you are on the latest release and that the
  Mac can reach GitHub. **Check for Updates…** opens Sparkle's own progress
  and error dialogs.
- Release builds default to the Stable channel and development pre-releases
  default to the Development channel (dev-channel pre-release feed,
  `releases/download/dev-channel/appcast.xml`). You can switch channels in
  **Settings → Updates → Update channel**; the selected channel is used for
  the next check. If no update is offered, confirm you are on the right
  channel, and for Development check the `dev-*` prereleases. If a copy was
  packaged with `--no-sparkle`, install a new build manually.
- The sponsor icon and thank-you card are unlocked by an active GitHub
  Sponsors or Patreon membership in **Settings → Sponsors**. If an account is
  signed in but not active, check that the
  membership is active for XenNative and that you signed in with the right
  account, then sign out and in again. Patreon sign-in uses a local callback
  on `127.0.0.1:27487`; if sign-in cannot start, close any other app using
  that port and try again. Sessions are stored encrypted, and
  sponsor appearance is not tied to automatic updates.

## A game won't start

- **Dump integrity.** Most games that fail to boot come from a corrupt or
  partially copied disc image. Re-dump the disc if you can.
- **Install discs.** A disc that only carries install data (the first disc of
  GTA V, for instance, or Forza 4's content disc) is not playable on its own.
  Boot from the play disc instead.
- **Disc swaps.** When a multi-disc title prompts for the next disc, XenNative
  presents a file chooser; select the matching image.
- **Self-restarting titles.** Certain games relaunch themselves during boot.
  XenNative handles that by opening a new window. Should the window simply
  close, launch the game once more.

## The Guide button opens the macOS Games overlay

On macOS 26 the system Games overlay can intercept the controller's Home/Guide
button. Open XenNative's dashboard with **F6** or **Cmd-,** instead. Then
switch **Settings → Controllers & input → Advanced → Dashboard shortcut** to
**Back + Start**.

## A game looks wrong

Undo any change you made first, then test the dedicated options in
**Settings → Display & sound**. A few only apply after the game restarts; the
settings pane notes when that is required.

1. Reset **Internal resolution** to **1x**. Shadows, reflections and other
   effects in some titles only align at the console's native resolution.
2. Set **Upscaling** to **Bilinear**. If halos or shimmering vanish, the
   sharpening filter (CAS, FSR or MetalFX) was responsible.
3. Try the three **Unset shader inputs** modes: *Auto*, *On* and *Off*. When a
   game draws using a value it never wrote, the Xbox 360 picked up whatever
   happened to be in that register, so different titles need different
   behaviour. *Auto* enables the workaround for the games known to require it.
   Flickering shadows or odd lighting are worth testing against *On* and
   *Off*.
4. Open **Troubleshooting**:
   - **Memory exports from drawing shaders** (*Auto*, *On* or *Off*). A
     handful of titles write data out of shaders that also render. Without
     this option, Child of Eden's videos appear solid green. *Auto* handles
     the known cases. If graphics are absent or frozen on a single colour,
     test *On*; it has a performance cost, so return to *Auto* when it makes
     no difference.
   - **Wait for the GPU before signalling the game** fixes short full-screen
     colour flashes on some titles. Because it lowers the frame rate on M1
     and M2 machines, keep it off unless you actually see flashes. (Rise of
     the Tomb Raider used to flash for a separate reason and no longer needs
     this.)
   - The remaining switches in this group are Metal speed optimisations,
     enabled by default. If a visual glitch showed up after updating
     XenNative, disable them one by one, restarting the game between
     attempts. When a switch fixes the problem, tell us which one and turn it
     back on. **Reset to default** restores an option's shipped value.

Also check the [compatibility list](compatibility.md) for known issues in
tested games. If nothing here helps, [send a report](#reporting-a-problem)
with a screenshot and a list of the switches you tried.

## A game runs slowly

- Expect hitching during your first session with a title while shaders
  compile. Let it run for a few minutes or come back for a second session.
- Rendering above **1x** with **Internal resolution** is expensive on the GPU.
  Drop to 1x to check.
- Quit other demanding apps and never run more than one copy of XenNative at
  once.
- Under **Settings → Display & sound**, keep **Performance cores** on
  **Every thread** (the default). Turning it off lets macOS move most game
  threads onto the slower efficiency cores.

## Controller isn't detected

- First confirm macOS can see the pad: it should appear under
  **System Settings → Game Controllers**. Pair it there if it is missing.
  Apple's guides cover this:
  - [Connect a game controller to Mac](https://support.apple.com/guide/games/devf8cec167c/mac)
  - [Connect an Xbox wireless controller](https://support.apple.com/111101)
  - [Connect a PlayStation wireless controller](https://support.apple.com/111100)
  - [Connect any other wireless controller](https://support.apple.com/111099),
    including which controllers macOS supports
- If macOS reports a firmware update for the controller, run the maker's
  updater (Microsoft provides the Xbox instructions) before pairing it again.
- In XenNative, verify **Settings → Controllers & input → Advanced → Input
  system** is **Automatic** or **Game controllers (SDL)**.
- With XenNative running, unplug and replug the controller, or pair it again
  over Bluetooth.
- If a controller remap made buttons behave unexpectedly, close XenNative and
  remove `gamecontrollerdb.txt` from the data folder (`~/XenNative` unless you
  moved it) to restore the built-in mappings.

## Starting over with default settings

Close XenNative, then remove or rename `XenNative.config.toml` inside your
data folder (`~/XenNative` unless you moved it). The next launch creates a new
file with the default configuration. Saved games and profiles live in `saves/`
and `content/` under the same data folder and stay untouched.

## Reporting a problem

File an issue through the
[XenNative issue tracker](https://github.com/YanxReal/XenNative/issues).
Useful details:

- the game title and, if known, its title ID;
- your Mac model and macOS release;
- your internal resolution, upscaling and other graphics settings if the
  problem is visual;
- `~/XenNative/logs/xenia.log` from the session where the problem occurred;
- a screenshot for anything visual.

For rendering bugs, a GPU trace helps more than anything else. While the
glitch is visible, press **F4** or pick **Debug → Trace Frame**. Unless
`trace_gpu_prefix` is configured, the capture is saved in `scratch/gpu/`
under the directory where XenNative was launched.

If the problem matches a known scenario, the diagnostic collector launches the
title with the appropriate switches and gathers the log, trace and hardware
details for you:

```sh
tools/diagnostics/collect_xennative_diagnostics.sh <scenario> "/path/to/game"
```

Run it without arguments to print the scenario list.

You can also report compatibility results and volunteer for testing through
[Testing XenNative](testing.md); contributors and testers can ask to be listed
in [CONTRIBUTORS.md](../CONTRIBUTORS.md), and contributors, testers and
sponsors get priority review for ideas, fixes, features and bug reports.

Please send problem reports to XenNative rather than the Xenia, Xenia Canary or
Xenia Edge projects; their maintainers do not provide support for this port.
