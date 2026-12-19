# UI-1x dashboard screens

This folder holds XenNative's Xbox One-style dashboard interface. The React
app imports these components through the `@ui-1x/*` alias.

```text
UI-1x/x1/
├── shell.tsx          navigation, dashboard frame and focus graph
├── home.tsx           home screen
├── library.tsx        game library
├── settings.tsx       display, audio, CPU, system and advanced
├── hub.tsx            Settings hub
├── controller-diagram.tsx  SVG fallback pad for the Controller screen
├── profiles.tsx       profiles and gamer pictures
├── ...
└── store.ts           Zustand navigation store
```

## Ground rules for screen work

- Data comes in through `@bridge/native`; never reach into native internals.
- Style new work with `var(--xn-*)` tokens from `design/`; avoid literal
  colours and font names.
- Every control must keep working with keyboard, mouse and controller, with
  the focus graph intact.
- Add a render/interaction test for every new interactive element.

## About the older stylesheets

The legacy visual layer still lives in
`src/xenia/app/blades_ui/src/styles/x1.css` and `series-x.css`. Their top-level
colours and radii already read the generated design tokens, while the
remaining gradients and one-off values are migrated screen by screen. New
components should use tokens from the start.
