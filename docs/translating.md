# Translating XenNative

The XenNative dashboard (Home, My games, Settings, the Guide and profiles) and
the app's menus are available in 15 of the Xbox 360's 16 languages, plus Danish
and Finnish:

| Language | Code | Translated by |
| --- | --- | --- |
| English | `en` | the source |
| Dansk | `da` | machine-assisted, awaiting native review |
| Deutsch | `de` | machine-assisted, awaiting native review |
| Español | `es` | machine-assisted, awaiting native review |
| Français | `fr` | machine-assisted, awaiting native review |
| Italiano | `it` | machine-assisted, awaiting native review |
| 日本語 | `ja` | machine-assisted, awaiting native review |
| 한국어 | `ko` | machine-assisted, awaiting native review |
| Nederlands | `nl` | machine-assisted, awaiting native review |
| Norsk bokmål | `nb` | machine-assisted, awaiting native review |
| Polski | `pl` | machine-assisted, awaiting native review |
| Português (Brasil) | `pt-BR` | machine-assisted, awaiting native review |
| Русский | `ru` | foxsetDev |
| Suomi | `fi` | machine-assisted, awaiting native review |
| Svenska | `sv` | machine-assisted, awaiting native review |
| 简体中文 | `zh-Hans` | machine-assisted, awaiting native review |
| 繁體中文 | `zh-Hant` | machine-assisted, awaiting native review |

Türkçe (`tr`) appears in `src/i18n/locales.ts`, but its catalog has not been
written yet.

Regional settings resolve to a language catalog: French Canadian uses `fr`,
Spanish (Mexico) uses `es`. A few details:

- **Portuguese.** Only a Brazilian catalog exists, so every Portuguese variant,
  including European Portuguese, uses it. A European Portuguese catalog would be
  welcome, but it needs its own code in `src/i18n/locales.ts`.
- **Chinese.** Macs set to Taiwan, Hong Kong or Macau, and anyone choosing
  `zh-Hant`, get 繁體中文; all other Chinese locales get 简体中文.
- **Norwegian.** Both Nynorsk and plain Norwegian settings read Norsk bokmål.

**Native-speaker reviews are welcome in every language**, including the ones
listed above. Fixing even a handful of awkward or incorrect strings in a pull
request helps as much as contributing a whole new language.

The language selected under **Settings → System → Dashboard language** affects
only the dashboard. The language the emulated console reports to games
(**Settings → System → Language and region**) is separate, and translating the
dashboard never changes it.

## Where the text lives

All translation files are inside `src/xenia/app/blades_ui/`:

- `src/i18n/en.ts` contains every English message and acts as the single source
  for all languages. Keys look like `"graphics.uncapped.label"`; inline comments
  explain where some strings appear.
- `src/i18n/catalogs/<code>.ts` holds one language's translations: the complete
  set of `en.ts` keys with translated values. Model a new catalog on an
  existing file such as `ru.ts`.
- Keys beginning with `native.` cover the macOS menu bar, the About panel and
  titles for alerts and open dialogs. During the build they become the app's
  `Localizable.strings`, but you still translate them in the same catalog as
  everything else.

## Adding a language

Install Node.js 22.18 or later and pnpm 12 or later first.

1. Locate the language code in `src/i18n/locales.ts`. This file lists every
   language alongside its endonym; if your language is missing, add an entry
   with its BCP 47 code and native name.
2. Add `src/i18n/catalogs/<code>.ts`:

   ```ts
   /**
    * Turkish (tr) translation of the XenNative dashboard and the app's menus.
    * Translated by <your name>.
    */
   import type { Catalog } from "../catalogs";

   export default {
     "legend.day": "Gündüz",
     "legend.night": "Gece",
     // ...every key in en.ts, in the same order
   } satisfies Catalog;
   ```

   No further registration is required: the language shows up under Dashboard
   language and is selected automatically on a Mac configured for it.
3. From `src/xenia/app/blades_ui`, run:

   ```sh
   pnpm install --frozen-lockfile
   pnpm run build    # the page, and the menus' Localizable.strings
   pnpm run check    # every key there, placeholders, plurals (see below)
   pnpm test         # unit tests, then the browser tests
   ```
4. Preview the result with `pnpm run dev`, open the local address it prints and
   switch to the language in Settings → System → Dashboard language. `pnpm test`
   runs the focus and contrast suites for every language and requires Chrome,
   Chromium, Helium, Brave or Edge.
5. Include the new catalog, the rebuilt `dist/` output and
   `src/xenia/app/localization/` in your commit.

`pnpm run check` reports coverage for each language and fails until every key is
present in the new catalog. During development, any key you have not yet
translated falls back to English.

## Rules for messages

**Placeholders.** The app substitutes values such as `{name}` and `{count}`.
Preserve every placeholder exactly as written in English: same names, nothing
added or removed. Repositioning them to suit your grammar is fine.

    "x1.meta.achievements": "{unlocked} of {total} Achievements"
    "x1.meta.achievements": "Osiągnięcia: {unlocked} z {total}"

**Plurals.** Messages that count objects use ICU plural syntax:

    "{count, plural, one {# folder} other {# folders}}"

`#` stands for the number. Keep the variable name and the keyword `plural`, and
include one branch for every plural category your language uses according to
Unicode CLDR (the rules `Intl.PluralRules` implements):

| Language | Categories to give |
| --- | --- |
| English, German, Dutch, Swedish, Italian, Spanish, Portuguese | `one`, `other` |
| Danish, Norwegian, Finnish | `one`, `other` |
| French, Brazilian Portuguese | `one` (0 and 1), `other` |
| Russian, Polish | `one`, `few`, `many`, `other` |
| Japanese, Korean, Chinese | `other` only |

Russian and Korean examples:

    "{count, plural, one {# папка} few {# папки} many {# папок} other {# папки}}"
    "{count, plural, other {폴더 #개}}"

The validator rejects categories your language does not have and requires any
category a whole number can trigger. (If your language has a category used only
for very large numbers, such as French `many` for millions, it is optional.)
Exact-value branches such as `=0 {none}` are allowed.

**Names stay as they are.** Do not translate XenNative, Xbox, Xbox 360, Xbox
Live, Mac, macOS, Metal, MetalFX, FSR, CAS, FXAA, Discord,
Kinect, game titles, button letters (A, B, X, Y, LB, RB), the Guide button's
name (the dashboard renders the button next to it), Back + Start, key names
(F6, ⌘), setting names written `like_this`, or file names.

**Use the platforms' own vocabulary.** For Xbox 360 concepts that had an
official term in your language (achievements, Gamerscore, gamertag, profile,
gamer picture, title update, memory unit), use Microsoft's term. For macOS
concepts (Settings, Finder, the File, View and Help menus, About, Hide, Quit,
full screen), use Apple's wording. Application menu entries (`native.app.*`)
should match the standard wording used by other Mac apps in your language.

**Keep short labels short.** Top tabs, settings categories, legend buttons,
option sheets (`*.short`) and row labels occupy tight fixed spaces, so choose
the briefest natural wording there. Longer strings (keys ending `.detail`,
`.body`, `.aside`, `.note`) have room to breathe.

**Typography.** Use the quotation marks, apostrophes and spacing conventions of
your language (for example French « » and a non-breaking space before `:`), and
use `…` instead of `...`. Chinese, Japanese and Korean text uses the Mac's
system fonts (PingFang, Hiragino Sans, Apple SD Gothic Neo), since the
dashboard's bundled font covers only Latin characters.

## Correcting a translation

Locate the string in `src/i18n/catalogs/<code>.ts` by searching for the text,
edit it, and run `pnpm run build` and `pnpm run check` again. If you notice that
the English source is wrong or ambiguous, mention it in the pull request:
`en.ts` is the reference for every language.
