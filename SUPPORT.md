# Support

XenNative is a free, unofficial project maintained in spare time. It comes
without paid support or any warranty.

## Supporting the project

The project is independent and has no ads, accounts or paid tier. Sponsorship
is optional; it helps cover development, testing and release infrastructure.
One public build serves everyone. Sponsors can sign in from **Settings →
Sponsors** with GitHub Sponsors or Patreon to unlock an alternate app icon and
a thank-you card inside the app.

- [GitHub Sponsors](https://github.com/sponsors/YanxReal) — monthly or one-time
- [Patreon](https://www.patreon.com/YanxReal)

There are other ways to help too: star the repository, send a bug report with
steps to reproduce and your XenNative version, or test a game and share what
you find. See the [testing guide](docs/testing.md) for the Development channel,
checklist and diagnostics. Contributors and testers can ask to be listed in
[CONTRIBUTORS.md](CONTRIBUTORS.md) in **About XenNative** and release notes;
contributors, testers and sponsors get priority review for ideas, fixes, new
features and bug reports. Higher contribution or support levels can move up in
the credits.

## Where to get help

| I need to… | Go to |
|---|---|
| Install XenNative, add games or learn the dashboard | [User guide](docs/user_guide.md) |
| Get a game that will not start running | [Troubleshooting](docs/troubleshooting.md) |
| Test builds and report compatibility results | [Testing XenNative](docs/testing.md) |
| See contributor and tester credits | [Contributors](CONTRIBUTORS.md) |
| Find out whether a game is known to work | [Compatibility](docs/compatibility.md) |
| See which games work over System Link | [System Link compatibility](docs/system_link_compatibility.md) |
| Read what changed from one release to the next | [Release history](docs/release-history.md) |
| Build or package the app from source | [Building XenNative](docs/building.md) |
| Report a bug | [Open an issue](https://github.com/YanxReal/XenNative/issues/new/choose) |
| Report a security problem privately | [SECURITY.md](SECURITY.md) |

## What to include in a bug report

- XenNative version and build number (System → About).
- macOS version and Mac model (Apple menu → About This Mac).
- Internal resolution, upscaling, anti-aliasing or other graphics settings
  changed when the problem is visual.
- The game title and title ID, if known.
- A short description of what you did, what happened and what you expected.
- The latest log from `~/XenNative/logs/xenia.log`.
- A screenshot or brief screen recording for display problems.
- For a crash: the matching report from `~/XenNative/logs/` and, where
  possible, a GPU trace (see Troubleshooting).

Most of this is gathered automatically by the diagnostic collector:

```sh
tools/diagnostics/collect_xennative_diagnostics.sh <scenario> "/path/to/game"
```

Please leave out game files, encryption keys and any content you have no right
to share. Issues asking where to download games will be closed.

## Project scope

- Support applies to the macOS app built from this repository on Apple silicon
  Macs.
- Other platforms are not supported.
- Builds modified by third parties are not supported.
- If a problem originates in Xenia Canary itself, please report it there as
  well.
