# Using XenNative

This guide explains how to install XenNative, build your game library and
adjust the settings most people care about. If you run into trouble,
[Troubleshooting](troubleshooting.md) has fixes for common problems.

## What you need

- macOS 15 Sequoia or newer
- An Apple silicon Mac (arm64)
- Roughly 2–3 GB of free RAM while playing
- A controller
- Your own Xbox 360 games

## Installing

1. Download the XenNative `.dmg` file.
2. Mount the disk image and drag XenNative into Applications.
3. Launch it from Applications.

If Gatekeeper reports that it cannot verify the app for malicious software, go
to **System Settings → Privacy & Security**, scroll down and press
**Open Anyway** next to the XenNative message. This is a one-time step. You
can also remove the quarantine flag from Terminal and open the app:

```sh
xattr -dr com.apple.quarantine /Applications/XenNative.app
open /Applications/XenNative.app
```

### Updates

Release builds check the XenNative Sparkle feed for new versions and offer to
install them. On first launch XenNative asks when to check; choose **When
XenNative opens** (the default) to look every time it starts, or weekly,
monthly or never. Change it later in **Settings → Updates**, or check
immediately from **XenNative → Check for Updates…** in the menu bar or the
same Settings page. Nothing is installed without asking.

Release builds follow the **Stable** update channel by default and development
pre-releases follow **Development**. In **Settings → Updates → Update channel**
you can switch between Stable and Development at any time; the choice is saved
for this install. Development uses the dev-channel pre-release feed
(`dev-*` builds) while Stable uses published releases. If a copy was packaged
without the updater, the dashboard explains that a new build must be installed
manually.

### Sponsor features

XenNative uses the same release build for everyone. To unlock the optional
sponsor app icon and thank-you card, open **Settings → Sponsors** and sign in
with GitHub or Patreon; XenNative opens the provider in
your default browser and stores the session encrypted. While an
active GitHub Sponsors or Patreon membership is verified, the app uses the
alternate sponsor icon (Dock, app switcher, About and Finder) and shows the
sponsor thank-you support card. Signing out restores the regular icon and card,
and memberships are checked again when the app starts.

The [release history](release-history.md) lists what changed in every version.

## Adding your games

XenNative understands:

- disc images (`.iso`);
- unpacked game folders containing a `default.xex` file;
- downloaded packages such as Xbox Live Arcade titles and demos.

The easiest way to organise a collection is to register the folders where your
games already live. Go to **My games → Game folders → Add**. XenNative scans
the chosen folders and displays every discovered title with its icon under
**My games**. The built-in `~/XenNative/games` folder is the library's home
base and always appears first; use **Refresh folders** whenever you add new
files.

You can also launch a title through **File → Open**, or from a terminal:

```sh
open -n /Applications/XenNative.app --args "/path/to/game.iso"
```

### DLC and title updates

Install downloadable content or title updates with **File → Install Content…**,
the **Install content** button on the **Installed content** screen, or a
dashboard install shortcut, and select the package. Open **Installed content**
from **Home** or **View → Installed Content…** in the menu bar to see every
installed package; you can filter by **All**, **Downloadable content** or
**Title updates**, use **Show in Finder** to locate a package, or delete it.
Games with installed extras show **DLC** and **TU** badges in **My games**.
Everything stays inside the `content/` folder of your XenNative data folder.

### Achievements

Open **Achievements** from the **Home** screen, choose **See achievements**
under **Settings → Profiles & account**, or use **View → Achievements…** in the
menu bar to review unlocked and locked achievements for every title you have
played, with icons, descriptions, Gamerscore progress and unlock dates. Inside
a title's list you can filter by **All**, **Unlocked** or **Locked**, and use
**Show secret entries** or **Hide secret entries** to control whether
secret entries are revealed. When a game opens its own achievements screen,
XenNative shows the browser directly on that title. **Achievement unlock
alerts** are on by default; turn them on or off under **Settings →
Notifications**.

Expect stutters the first time you play a game. XenNative compiles its shaders
and stores them, which makes subsequent sessions much smoother.

## The dashboard

The Xbox-style dashboard is where every XenNative setting lives. Press the
controller's **Guide** (Xbox) button, **F6**, or **Cmd-,** (comma) while a game
is running to open it over the picture. The game pauses and its audio goes
quiet until you leave the dashboard.

The top bar is divided into three areas:

- **Home** — the most recently played title and quick shortcuts back into
  your games.
- **My games** — all titles found in your folders, with search, sorting,
  game-folder management and installed content. Selecting a game opens its
  individual settings.
- **Settings** — Display & sound, CPU & compatibility, Controllers & input,
  Profiles & account, System & storage, Game folders, Notifications, Sponsors,
  Updates and About XenNative.

The **Guide** opens a side panel containing Home, Library, People, Controllers,
Audio, Settings and Power. It is the quickest place to check connected devices
or jump back into a paused game. Some options only take effect when the next
game starts; the dashboard flags those for you. Choose **File → Pause
Emulation** (Ctrl+P) to freeze a running title without closing it, and choose
it again to resume.

On first launch XenNative may also explain that macOS Local Network access is
only needed for **System Link** multiplayer, so you can grant or skip it before
starting a game.

At first launch, XenNative asks whether it may download two optional extras over
the internet: the dashboard sounds and the official Xbox 360 gamer-picture
collection. Choosing **Download** fetches both in the background and displays
their progress in the dialog. Choosing **Not now** skips them without asking
again. You can still fetch either one later from **Settings → Notifications**;
the picture picker also provides its own **Download** and **Delete** controls.

## Audio and surround sound

On macOS, XenNative uses CoreAudio for game audio by default. Under
**Settings → Display & sound → Audio** you can choose the **Audio output**
renderer (**CoreAudio** normally, **SDL** as a stereo-only fallback for
comparison, or **None** to run without sound), pick the output **Device**, and
set **Surround sound**: **Automatic** follows the speaker layout of the
selected device, **Stereo 2.0** folds game surround down to two channels,
**5.1 surround PCM** sends uncompressed surround when the device has six or
more channels, and **Dolby Digital 5.1 (AC-3)** sends bitstream passthrough to
a compatible receiver, falling back to PCM if the output does not report
support. With 5.1 PCM or Automatic on a surround device, **Channel mapping**
can be switched to **Custom** to assign each of the six surround positions to
a hardware output channel on an unusual interface. **Speaker test** plays a
short signal through each speaker in turn; with Dolby Digital selected, **Check
Dolby Digital passthrough** checks the AC-3 output instead.

## Music

The console's music player starts enabled. If a game supplies a custom
soundtrack to the emulator, you can control playback, skip tracks and change
the volume from **Guide → Audio**. To disable the feature, turn off **Music
player** under **Settings → Display & sound**. Re-enabling it starts the player
straight away; no restart is needed.

## Controllers

macOS-supported gamepads generally work out of the box, including Xbox,
PlayStation and Switch Pro models. Connect them by cable or pair over
Bluetooth. Apple's instructions cover
[Xbox](https://support.apple.com/111101),
[PlayStation](https://support.apple.com/111100) and
[other wireless controllers](https://support.apple.com/111099). If a pad still
does not appear, read
[Controller isn't detected](troubleshooting.md#controller-isnt-detected).

The **Settings → Controllers & input** area lets you:

- decide which player slot each controller controls;
- remap buttons visually on a picture of the pad;
- tweak vibration, stick dead zones and anti-dead zones (useful when a game's
  built-in dead zone makes the centre of a stick feel unresponsive);
- pick how the dashboard opens (**Dashboard shortcut**: tapping Guide, or
  holding Back + Start).

The controller screen adds an orbitable and zoomable 3D Xbox 360 pad,
device-to-player assignment and the **Advanced** input options. Pressing a
controller button while the dashboard is open brings the XenNative window
forward, so the highlighted selection is always visible while navigating.

Button remaps are saved per controller model in `gamecontrollerdb.txt` inside
the XenNative data folder (`~/XenNative` by default, or your moved data folder),
so they survive closing the app, disconnecting and reconnecting or re-pairing
the same controller, updating the app and replacing the bundle. **Reset to
default** removes the saved override for that controller model. Two identical
controller models share the same mapping; player-slot assignments are per
session and are not saved.

### Kinect (Beta)

Xbox 360 Kinect sensors (model 1414 or 1473, connected by USB with its power
adapter) are supported as a Beta. On the controller screen, open the **Kinect**
section under **Advanced** to set **Kinect mode** to **Automatic** (enabled
when a sensor is connected), **On** or **Off**. The section shows whether a
sensor is detected and whether its motor is available, lets you turn **Motor
tilt** control on or off and use **Move tilt motor**, and choose the **Microphone
input** source or a specific **Mac mic** device from its list (or off).
Turn on **Live camera view** to show **Camera + depth**, **Camera alone** or
**Depth alone**, and use **Draw skeleton** to draw tracked joints; turning
the skeleton off leaves tracking active. **Flip camera** flips the preview
left to right. The same preview appears in the dashboard and in the corner of
the running game. Kinect support is experimental: results vary by title, and
skeleton alignment over the color view is approximate.

### Playing on the keyboard

Keyboard input is disabled by default. Enable it by selecting **Keyboard
only** under **Settings → Controllers & input → Advanced → Input system**, or
configure keyboard input as a controller on the controller screen. Keys only
register while the game window has focus. Default bindings:

| Controller | Keys |
| --- | --- |
| Left stick | W A S D |
| D-pad | Shift + W A S D |
| Right stick | Arrow keys |
| A / B / X / Y | `;` / `'` / L / P |
| Start / Back | X / Z |
| LB / RB | 1 / 3 |
| LT / RT | Q or I / E or O |
| Stick clicks | F (left) / K (right) |

To customise them, edit the `[HID.Key]` section of the config file (location:
[Where XenNative keeps your files](#where-xennative-keeps-your-files)).

## Graphics

All of these options sit under **Settings → Display & sound**.

- **Metal renderer.** XenNative always renders through Metal for native
  graphics on Apple silicon; there is no separate renderer to select.
- **Internal resolution.** Controls the resolution the game itself renders at.
  **1x** matches the Xbox 360's 720p. **2x** (1440p) and **3x** (2160p) produce
  cleaner edges and text at a steep GPU cost. In many games 2x roughly halves
  the frame rate compared with 1x, and 3x only stays playable in lighter
  titles.
- **Upscaling and sharpening.** Determines how the rendered image is scaled to
  your window or display. Options are **Bilinear**, **AMD CAS**, **AMD FSR
  1.0** and **Apple MetalFX**. FSR and MetalFX give the best results on large
  or high-resolution screens.
- **Anti-aliasing.** Softens jagged edges in the rendered picture before it is
  scaled to the window. Choose **Off**, **FXAA** or **FXAA, extreme quality**.
  The cost is small and fine detail softens slightly. It helps most with thin
  geometry such as fence posts, wires and foliage, where higher internal
  resolution alone leaves jagged edges.
- **Uncapped games.** Some titles, including GTA IV and Mafia II, impose no
  frame-rate cap and will run as fast as the Mac allows. Enable this option and
  pick a limit (60 FPS for most screens, 120 for ProMotion displays, or a
  custom value) to reduce power use. Games that already set their own frame
  rate are unaffected.
- **Unset shader inputs.** Certain games read a shader input they never write.
  The default, **Auto**, substitutes a value only for titles known to require
  it (currently Resident Evil 5).
- **Aspect ratio.** Under **Screen**, **Aspect ratio** defaults to **Keep
  aspect ratio (letterbox)**, which keeps each title's original display shape
  and adds bars on wider or narrower screens (including 4:3 games and titles
  using a 4:3 console setting). Choose **Stretch to fill screen** to fill the
  window or display. You can also switch it while playing from **View →
  Preserve Aspect Ratio**.
- **Performance cores.** Keeps game threads on the Mac's performance cores.
  Leave it at **Every thread** unless a particular game performs worse with
  it.
- **Troubleshooting.** A set of renderer toggles for diagnosing visual faults.
  The defaults work for every game;
  [A game looks wrong](troubleshooting.md#a-game-looks-wrong) explains each one.
- **Screen options.** Under **Screen** you can also start in full screen,
  enable gradient dithering, let the mouse pointer hide while you play, and
  choose how the window is sized. **Refresh rate** and the **FPS counter**
  live in this pane too.
- **Time controls.** To slow down or speed up a game from the keyboard, use
  **Debug → Reset Time Scalar** (⌘0 or ⌃0), **Time Scalar /= 2** (⌘- or ⌃-)
  and **Time Scalar *= 2** (⌘= or ⌃=). No numeric keypad is needed.

## Profiles

Player profiles, gamercards and gamer pictures live under **Settings →
Profiles & account**. XenNative offers the official Xbox 360 picture library
as a first-launch download. Once that library is installed, the picker's
**Download** button is disabled; **Delete** removes the library, and you can
download it again later. The signed-in profile owns the saves and achievements;
your unlock progress appears in the Achievements browser.

## Where XenNative keeps your files

Everything XenNative stores lives in a single folder:

```
~/XenNative
  XenNative.config.toml     settings
  gamecontrollerdb.txt      controller button mappings
  config/               settings for individual games
  games/                default game library folder
  saves/                your game saves, one folder per profile
  content/              profiles, downloads and title updates
  cache/ cache0/ cache1/  games' hard drive installs
  cache_host/           shader cache, rebuilt if deleted
  screenshots/          F12 screenshots, one folder per game
  logs/xenia.log        the log from the latest run
  patches/              game patches you add
  title_icons/          game artwork
  game_folders.toml, game_index.toml, recent.toml
```

Every subfolder is created at first launch. The `games` folder is special: it
is created automatically, appears first in the library and stays as the home
for your collection. Game files themselves remain wherever you store them; use
**My games → Game folders** to add more locations.

To relocate the data folder to another disk or directory, choose the
destination in **Settings → System → XenNative data folder**. XenNative copies
the existing contents there (keeping files already present rather than
overwriting them), records the new location, deletes the previous folder and
relaunches. Selecting `~/XenNative` again moves everything back.

Saved games, installed content and caches have no separate location setting;
they always live inside the data folder (`saves/`, `cache0/`, `cache1/` and
`cache/`). Moving them means moving the whole data folder. Only additional game
folders can remain outside it. Under **Settings → System & storage**, **Show
in Finder** actions next to **XenNative data folder**, **Content and
profiles**, **Caches**, **Game saves** and **Game installs** open the matching
folder in Finder for backups or inspection; they never move data to another
location.

Early releases stored settings in `~/Library/Application Support/XenNative` and
saves in `~/Documents/XenNative/Saves`; even older builds used
`~/.local/share/Xenia`. XenNative uses `~/XenNative` exclusively and does not
import those folders. If your settings file was created before November 2026
and is still called `xenia-canary.config.toml`, the first newer build renames it
automatically.

A few file notes:

- `XenNative.config.toml` holds the main configuration. The dashboard normally
  manages it, so editing by hand is only needed for the occasional option
  without a UI control.
- `gamecontrollerdb.txt` stores per-model controller button remaps. It is
  created after your first remap and moves with the data folder; earlier builds
  kept it next to the executable, from where it is imported on first launch.
- Per-game settings live in `config/<title ID>.config.toml` and override the
  main file while that title is running. A per-game file can also set the
  console video mode through `[Console]` and `resolution = "1280x720"` (other
  Xbox 360 modes such as 640x480 and 1920x1080 work too).
- Attach `xenia.log` to bug reports.
- User-added patches belong in `patches/` as
  `<title ID> - <name>.patch.toml`, using Xenia's patch format. They modify
  the game's own code to sidestep a bug.

A small set of built-in patches ships with XenNative to work around game bugs,
such as the loading hang in NBA Ballers: Chosen One, and they are enabled by
default. To disable one, copy its file from
`XenNative.app/Contents/Resources/game_patches/` into your `patches/` folder
using the same filename and set `is_enabled = false`; your local copy takes
precedence over the bundled patch. Passing `--apply_patches=false` disables all
patches.

For a portable setup, create an empty file named `portable.txt` in the same
folder as `XenNative.app` (next to the app, not inside it). XenNative then
keeps its configuration and data in that folder, which is handy on an external
drive, and automatic updates can replace `XenNative.app` without touching your
files. If an older portable setup has `portable.txt` inside
`XenNative.app/Contents/MacOS/`, it is still recognized, but automatic updates
are paused and checking manually warns you to move `portable.txt`,
`XenNative.config.toml` and the portable folders next to the app first.

## Performance

- On Apple silicon, most tested titles hold their designed speed (typically 30
  or 60 fps) at 1x.
- Run a single instance at a time. Two copies can exhaust memory on a 16 GB
  Mac.
- A new game usually stutters during its first few minutes while shaders
  compile; later sessions are smoother.
