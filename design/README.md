# Design tokens and assets

XenNative's visual language starts in `design/tokens.json`. That file is the
source of truth for the palette, typography, corner radii and motion values
shared by the dashboard.

## Using the tokens

The page does not read the JSON directly. A small generator in `tools/design/`
turns the token file into CSS custom properties:

```sh
make tokens
# equivalent: pnpm --dir src/xenia/app/blades_ui run gen:design
```

The generated stylesheet is
`src/xenia/app/blades_ui/src/styles/design-tokens.css`. It is committed and
loaded before `x1.css`. Commit it alongside any token change; `make check`
(and `pnpm --dir src/xenia/app/blades_ui run check:design`) fails when the
stylesheet no longer matches `tokens.json`.

## What is here

- `tokens.json` — colours, typography, radii and motion.
- `assets/` — logos, icons, illustrations and fonts. Any asset that is not
  original to XenNative needs its licence and source recorded there.

## Migrating older styles

The legacy `x1.css` and `series-x.css` stylesheets still carry gradients and
one-off values. Their top-level variables already point at the generated
tokens; migrate the rest screen by screen. New UI in `UI-1x/` and
`controller/` should use `var(--xn-*)` from the start.
