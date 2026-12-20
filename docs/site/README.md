# XenNative website

Static project website served from `../index.html` as a single route. The page
switches between English and Spanish in place using `i18n.js`; there is no
per-language URL to maintain.

- `../index.html` — landing page markup (English fallback text for no-JS)
- `../llms.txt` — AI context summary served at `/llms.txt`
- `../robots.txt` — crawler and AI-agent permissions served at `/robots.txt`
- `i18n.js` — translation strings, one table per locale
- `site.css`, `site.js`, `fonts/`, icons — shared assets and behaviour

The pages use plain HTML, CSS and small progressive-enhancement scripts.
There is no build step. Colours, type and radii follow `design/tokens.json`.

## Translations

Every visible string lives in `i18n.js` and is referenced from the markup with
`data-i18n` (text), `data-i18n-html` (short inline markup) or `data-i18n-attr`
(attributes). Add a locale by adding a table to `i18n.js`; the language
buttons in the header are driven by `data-set-locale`. The choice is stored in
`localStorage` under `xennative-site-lang`.

## Preview locally

From the repository root:

```sh
python3 -m http.server 8000 --directory docs
```

Open <http://localhost:8000/>. Use a local server rather than opening the HTML
file directly so relative asset paths behave the same way they will on GitHub
Pages.

## Publishing

Configure GitHub Pages for the repository to serve from the `main` branch's
`/docs` folder. The site then lives at
`https://yanxreal.github.io/XenNative/`.

Fonts are distributed under the SIL Open Font License; the licence texts are
kept in `fonts/` and the app's acknowledgements stay in
`../acknowledgements/`.
