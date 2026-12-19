# Security policy

## Reporting a vulnerability

Found a security issue? Please tell us **privately** rather than opening a
public issue.

This repository uses GitHub's private vulnerability reporting. Open the
**Security** tab, select **Report a vulnerability**, and share the details
there. The report stays visible only to the maintainers, which gives us room to
investigate and prepare a fix before the problem becomes public.

Helpful details include:

- a description of the vulnerability and the impact an attacker could have;
- the XenNative version and build number (shown in System → About) together
  with your macOS version;
- reproduction steps, or a sample file that triggers the issue.

We try to acknowledge reports within seven days. Once a fix is released, we
will name you in the release notes unless you ask us not to.

## Supported versions

Fixes are shipped in the most recent release. Release builds check the
XenNative Sparkle feed on GitHub Releases for new versions; please make sure
you are testing the latest release before reporting.

## In scope

- **The XenNative application:** the emulator, the Xbox-style dashboard, the
  native macOS code and the handling of files it opens (game images, content
  packages, saves and settings).
- **The update and signing pipeline:** the app bundle, packaging tools, the
  Sparkle update feed, its EdDSA-signed appcast and the bundled update
  framework. Anything that lets XenNative install an update we did not sign
  or bypasses bundle validation is in scope.
- **This repository's build and release tooling.**

## Out of scope

- **Issues inherited from Xenia Canary** that are not specific to macOS.
  Those should also go to
  [Xenia Canary](https://github.com/xenia-canary/xenia-canary), since we pick
  up their fixes.
- **Game code.** XenNative executes whatever game code it is given. A
  malformed game image or content package misbehaving inside the emulated
  console is expected behaviour; code that escapes the emulator and
  compromises the Mac is in scope.
- Non-security bugs; use the normal issue tracker for those.
- Requests for help obtaining games or defeating copy protection. The project
  does not support these.

Thanks for helping keep XenNative and its users safe.
