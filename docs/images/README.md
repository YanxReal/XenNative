# Images

The screenshots in this folder are shown in [README.md](../../README.md) and
[README.es.md](../../README.es.md). They are captured from the dashboard's
mock state, so they do not reveal a real machine's game library or profile.

| File | Screen |
|---|---|
| `dashboard.webp` | Home / recently played |
| `library.webp` | My games & apps |
| `settings.webp` | Settings hub |
| `controller.webp` | Controller screen |

Game names and box art in the mock belong to their respective owners. The
dashboard artwork is part of XenNative.

## Local mock art

When working on the UI, you can drop square box-art images named `<slug>.webp`
(or `.png` / `.jpg`) into the git-ignored `scratch/mock-games/` folder. The
mock displays them in development when present and uses its built-in
placeholder icons otherwise.

## Refreshing the screenshots

Run the dashboard against the mock and capture the home, library, settings and
controller screens at 1280×752, then convert each PNG to WebP:

```sh
cwebp -q 84 dashboard.png -o dashboard.webp
```
