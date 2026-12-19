# Controller screen

The Controller Lab is XenNative's page for inspecting and customising input.
It combines an interactive 3D Xbox 360 controller, button and keyboard mapping,
per-player device assignment and the Advanced input settings.

## Inside this folder

- **`mapping-lab.tsx`** — screen entry point. `UI-1x/x1/shell.tsx` mounts it
  for the `controller` route. Each Player owns its assigned device (a
  controller in that slot or the keyboard); choosing Player only changes the
  view, while changing Device moves or swaps devices between slots.
  `#controller/hotkeys` opens the Advanced tab at the hotkey list.
- **`model.ts`** — pure helpers: labels, badges and keyboard token formatting.
- **`mapping-lab.css`** — screen styles, with all colours coming from
  `var(--xn-*)` tokens.
- **`controller-3d.tsx`** — renders the supplied HD controller GLB with
  three.js. You can orbit a full 360 degrees, zoom and click the real buttons;
  hovering a button or its mapping-list row lights a green ring on the button
  itself. The mapping list remains the accessible keyboard path. If WebGL or
  the model fails to load, the screen falls back to the old line-art diagram.
- **`assets/`** — the controller model and its provenance; see
  [assets/README.md](assets/README.md).

## Settings

The screen edits the emulator's existing `keybind_*` settings and per-slot
controller bindings through the bridge. It does not add any native API.
