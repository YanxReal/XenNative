# XenNative documentation

XenNative is an Xbox 360 emulator for Apple silicon Macs. If you are new here,
start with the [project README](../README.md).

## Using XenNative

- [User guide](user_guide.md): installing XenNative, adding games, the
  dashboard, controllers, graphics settings and where your files are kept.
- [Game compatibility](compatibility.md): the games tested regularly, how far
  each automated test reaches and how fast they run.
- [2x and 3x benchmarks](scaling.md): what higher internal resolutions cost
  on each Mac.
- [System Link compatibility](system_link_compatibility.md): games tested
  between Macs on a local network.
- [Troubleshooting](troubleshooting.md): games that will not start, graphics
  problems, slow games and how to report a problem.
- [Testing XenNative](testing.md): testing Stable and Development builds,
  reporting compatibility results and getting credited.
- [Release history](release-history.md): the XenNative releases and what
  changed in each one.
- [Release notes](releases/): per-release notes stored in the repository.

## Working on XenNative

- [Architecture](architecture.md): the app, the emulator, the dashboard and
  the data model.
- [Building XenNative](building.md): building, running and packaging from
  source on an Apple silicon Mac.
- [Releasing XenNative](releasing.md): versioning, signing, notarization and
  the GitHub release checklist.
- [Translating XenNative](translating.md): adding a language to the dashboard
  and the app's menus, or correcting one.
- [Contributing](../CONTRIBUTING.md): setting up a checkout with pnpm,
  testing, pull requests, reporting bugs and licensing.
- [Contributors](../CONTRIBUTORS.md): opting in to the public contributor and
  tester credits shown in the app and release notes.

## Layout

Repository:

| Path | What is there |
| --- | --- |
| `src/xenia/app/blades_ui/` | React/TypeScript dashboard app and its tests; `dist/` is checked in |
| `UI-1x/` | Dashboard shell and screens, imported through `@ui-1x/*` |
| `bridge/` | Typed native bridge (`native.ts`), imported through `@bridge/native` |
| `controller/` | Controller screen: 3D pad, button mapping and input settings, imported through `@controller/*` |
| `design/` | Design tokens (`tokens.json`) and assets |
| `tools/design/` | Design token generator (`gen:design` and `check:design`) |
| `tools/build/`, `tools/diagnostics/`, `tools/docs/` | Build and packaging helpers, diagnostics collector and documentation link checker |

Documentation:

| Path | What is there |
| --- | --- |
| `user_guide.md`, `compatibility.md`, `scaling.md`, `system_link_compatibility.md`, `troubleshooting.md` | Documentation for players |
| `architecture.md` | How the app, emulator and dashboard fit together |
| `building.md`, `releasing.md` | Building and publishing |
| `translating.md` | Translating the dashboard and the menus |
| `release-history.md`, `releases/` | Release history and per-release notes, one file per build |
| `index.html` | Project website for GitHub Pages (single route, English and Spanish via `site/i18n.js`) |
| `llms.txt`, `robots.txt` | Website AI context file and crawler permissions served from the site root |
| `site/` | Website translations, stylesheet, script, fonts and icons |
| `images/` | Screenshots used by the README, the docs and the website |
| `game_configs/` | Built-in per-game settings, copied into the app by the build |
| `game_patches/` | Built-in game patches, copied into the app by the build |
| `acknowledgements/` | Third-party licence notices shown in the app |

## Conventions

- User-facing paths are `~/XenNative/...`; the app keeps one data root.
- The built dashboard in `src/xenia/app/blades_ui/dist` is checked in. Run
  `make frontend` after changing the UI and commit the output with the source.
- Design tokens are edited in `design/tokens.json`. Run `make tokens` (or
  `pnpm --dir src/xenia/app/blades_ui run gen:design`) to regenerate
  `src/xenia/app/blades_ui/src/styles/design-tokens.css`, and commit the
  generated file with the token change. `make check` fails if the CSS is
  stale.
- `docs/game_configs/`, `docs/game_patches/` and `docs/acknowledgements/` are
  build inputs. Do not move them without updating the build.
- `make docs-check` runs `tools/docs/check_links.py` to check relative links in
  the Markdown files tracked by Git.
