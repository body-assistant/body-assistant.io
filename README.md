# body-assistant.io

This is only the code of [body-assistant.io](https://body-assistant.io), the website of Body Assistant, an open source health tracking platform that is yours and runs wherever you decide.

![The first screen of the website: "Your body. Your data." next to a figure made of a clock, a heart, a scale, a shoe and footsteps](images/start.png)

**Looking for the project itself? Go to [body-assistant/core](https://github.com/body-assistant/core).** The idea, the vision, the translations and the contributing guide are all there.

| I want to | Go to |
|---|---|
| read what Body Assistant is | [README in core](https://github.com/body-assistant/core#readme) |
| help or share an idea | [contributing guide in core](https://github.com/body-assistant/core/blob/main/CONTRIBUTING.md) |
| fix the text or a translation | [core](https://github.com/body-assistant/core), because the website takes its text from there |
| fix the look, the animations or the small labels | here |

| | | |
|---|---|---|
| ![A watch, a ring and a scale connected through adapters](images/adapters.png) | ![A doctor looking at a prepared chart](images/doctor.png) | ![Devices, the platform and the people who use the data, all connected](images/together.png) |

## How it works

It is one page that tells the story while you scroll, in 12 languages. It is made of static files, with no framework and no server code. All the code is TypeScript, for the page and for the tools that build it. It runs on Cloudflare.

- **The text is not written here.** `build.ts` reads the README files in `core` and makes one page per language. It stops if a sentence is missing or used twice, so the website and the README always say the same.
- **The drawings are SVG, made in code.** `story.ts` moves them with small spring physics that follow the scroll. There is no animation library and no video.
- **It works without the movement too.** Without JavaScript you get the same text as a normal page. If your device asks for less motion, the page moves less.
- **It loads nothing from other servers.** No analytics and no cookies. The fonts are part of the website and contain only the letters each language needs.
- **Every language has its own address**, such as `/bg/`. English is at `/`. When you open `/`, the page picks the first language of your browser that we have. A language you pick in the menu wins and is remembered only in your browser. Other addresses never redirect.
- **Search engines and AI assistants can read it.** The build also makes `sitemap.xml`, `robots.txt`, [`llms.txt`](https://llmstxt.org), `llms-full.txt`, a Markdown copy of every page (`index.md`), structured data and a picture for shared links.

## Run it

You need [Node.js](https://nodejs.org) 24.2 or newer and the `core` repo in a folder next to this one.

```sh
npm install
npm run build
npm start
```

Then open http://localhost:8000. The first build downloads the fonts from Google Fonts. To see the page on a phone in the same network, use `npm start -- --phone`.

`npm run check` checks the types.

## Where things are

| Path | What it is |
|---|---|
| `src/story.ts` | the scenes and the movement |
| `src/style.css` | the look |
| `src/page.html` | the page around the text |
| `src/detect.ts` | opens the visitor's language |
| `src/404.html`, `src/icon.svg` | the "not found" page and the icon |
| `src/share/` | pictures for shared links and icons, made by `pictures.ts` |
| `languages/` | one file per language: its name, page title, heading font and small labels |
| `images/` | pictures for this README, also made by `pictures.ts` |
| `build.ts` | puts everything together in `public/` (not committed) |
| `serve.ts` | shows the built website on your computer |
| `pictures.ts` | takes the pictures again: use `npm run pictures` after a build when the first scene, the headline or the icon changes, then build once more |

## Add a language

1. Add the translation to `core` as `docs/i18n/README.<code>.md`, with the same sections and order, and to the language menu of every README there.
2. Copy `languages/en.json` to `languages/<code>.json` and translate it. `everywhere` is the start of the "Everything is everywhere" part, copied exactly from the translation. `locale` is the language and country, such as `de_DE`. Add `"dir": "rtl"` for a language that is written from right to left, and `"no_spaces": true` for one that has no spaces between sentences.
3. Run `npm run build`, then `npm run pictures`, then `npm run build` again. The pictures need Chromium once: `npx playwright install chromium`. The menu, the address, the detection and the sitemap are done for you.

The heading fonts to choose from are in `HEADING_FONTS` in `build.ts`. If a script is not covered, add a font there.
