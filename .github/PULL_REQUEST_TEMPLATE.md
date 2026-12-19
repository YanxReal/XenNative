## What changed

<!-- One or two sentences. Link the issue if there is one. -->

## Why

<!-- The behaviour this fixes or adds, and the user-visible effect. -->

## How it was tested

- [ ] `make check` (dashboard source, i18n and generated files)
- [ ] `make test` (dashboard unit and headless UI tests)
- [ ] Release build on Apple silicon
- [ ] Relevant C++ test suite (`ctest --test-dir build -C Release`)
- [ ] Packaged and launched `XenNative.app`

Mac and macOS version used:

## Checklist

- [ ] The change keeps all user data under `~/XenNative` (or the chosen root).
- [ ] `<data root>/games` is still the protected default game folder.
- [ ] User-facing names and text are XenNative.
- [ ] Dashboard text goes through the translation catalogs.
- [ ] `src/xenia/app/blades_ui/dist/` is rebuilt and committed if the UI changed.
- [ ] Documentation is updated if behaviour or commands changed.
