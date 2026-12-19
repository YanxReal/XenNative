# XenNative app icons

XenNative keeps its icon source exports and composed PNGs here: the standard
release icon and the pre-release/development icon.

## Release icon files

- `xennative_icon_source_1024.png` — the 1024×1024 source export with
  transparent corners and a full-bleed rounded square. Keep it around for
  future edits.
- `xennative_icon_1024.png` — the macOS Big Sur icon-grid composition: the
  artwork is scaled to 824×824 on a 1024×1024 canvas and given a soft drop
  shadow. This is the PNG that `iconutil` turns into the `.icns`.
- `src/xenia/app/xennative.icns` — the icon shipped in standard release builds
  (16…1024, @1x/@2x). `Info.plist.in` names it (`CFBundleIconFile`) and
  `tools/build/package_mac.sh` copies it (`ICON_SRC`).
- `src/xenia/app/blades_ui/public/xennative-icon-dark.webp` and
  `xennative-icon-light.webp` — the 768×768 dashboard logo (full-bleed art with
  transparent corners), copied into `dist/` during the UI build.

## Pre-release icon files

- `xennative_prerelease_icon_source_1024.png` — the 1024×1024 Icon Composer
  source export for pre-release/development builds.
- `xennative_prerelease_icon_1024.png` — the macOS Big Sur icon-grid
  composition, composed with the same scale and shadow as the release icon.
- `src/xenia/app/xennative-prerelease.icns` — the icon for pre-release and
  development packages (16…1024, @1x/@2x). `package_mac.sh` selects it
  automatically when the build channel is `development`; standard release
  builds keep using `xennative.icns`. An explicit `--icon` overrides either
  default.

## Sponsor icon (encrypted in-app asset)

- `xennative-sponsor.pak` — the encrypted sponsor icon copied into
  `Contents/Resources/xennative-sponsor.pak` by `tools/build/package_mac.sh`.
  The app decrypts it in memory only after a GitHub Sponsors or Patreon
  membership is verified, then switches the app icon and Finder bundle icon.
  The public repository never contains plaintext sponsor artwork.

The normal release build includes this encrypted asset; there is no separate
sponsor-only download. Signing in is optional and only controls the sponsor
appearance and thank-you card.

## Rebuilding a macOS icon

Run this from the repository root with the source export in place. Choose the
three paths for the icon you are rebuilding:

```sh
# Release icon
SOURCE="assets/mac-icon/xennative_icon_source_1024.png"
GRID="assets/mac-icon/xennative_icon_1024.png"
ICNS="src/xenia/app/xennative.icns"

# Pre-release icon (uncomment to rebuild this one instead)
# SOURCE="assets/mac-icon/xennative_prerelease_icon_source_1024.png"
# GRID="assets/mac-icon/xennative_prerelease_icon_1024.png"
# ICNS="src/xenia/app/xennative-prerelease.icns"
```

The first step composes the icon-grid PNG and needs Pillow; the rest creates
an iconset with `sips` and converts it with `iconutil`:

```sh
python3 - "$SOURCE" "$GRID" <<'PY'
import sys
from PIL import Image, ImageFilter

src = Image.open(sys.argv[1]).convert("RGBA")
art = src.resize((824, 824), Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
shadow = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
shadow.paste((0, 0, 0, 105), (100, 112), art.getchannel("A"))
shadow = shadow.filter(ImageFilter.GaussianBlur(18))
canvas.alpha_composite(shadow)
canvas.alpha_composite(art, (100, 100))
canvas.save(sys.argv[2])
PY
ICONSET="$(mktemp -d)/XenNative.iconset"
mkdir -p "$ICONSET"
for sz in 16 32 128 256 512; do
  sips -z $sz $sz "$GRID" --out "$ICONSET/icon_${sz}x${sz}.png"
  sips -z $((sz*2)) $((sz*2)) "$GRID" --out "$ICONSET/icon_${sz}x${sz}@2x.png"
done
iconutil -c icns "$ICONSET" -o "$ICNS"
rm -rf "${ICONSET%/XenNative.iconset}"
```

`tools/build/make_mac_icon.swift` is still there for a raw full-bleed square
source, but the current icons are composed from the source exports above so
they keep their own highlights and shadow.
