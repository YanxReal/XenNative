# Native bridge

`bridge/native.ts` is where the dashboard meets the emulator. Screens never
reach into native code directly; they import this module through
`@bridge/native`, keeping the boundary typed and easy to evolve in one place.

## What `native.ts` does

- Receives the app's JSON state through `window.__xeniaReceive` and exposes it
  to React with the typed hooks (`useNative`, `send`, `setCvar`).
- Sends operations back to the app through the `xenia` WebKit message handler.
- Works with the native side in `src/xenia/app/blades_model.cc`, which builds
  state and handles messages, and `blades_overlay_mac.mm`, which hosts the web
  view.

## Keeping both sides in sync

- When a native field or event changes, update `native.ts` first, rather than
  patching every screen.
- Update the browser mock in `src/xenia/app/blades_ui/src/mock.ts` alongside
  `native.ts`. It implements the same message protocol and powers `pnpm run dev`
  and the headless UI tests.
- Screens in `UI-1x/`, the Controller screen in `controller/` and shared UI
  code all consume `@bridge/native`; none of them talk to native internals.
