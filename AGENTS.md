# Instructions for AI agents: body-assistant.io

This repo is the website of [Body Assistant](https://github.com/body-assistant/core), an open source health tracking platform that is yours and runs wherever you decide.

## State and decisions

Only what is listed here is approved. If something is missing, ask. Only Angel, the maintainer, approves changes to this section.

- **Now:** the website is at https://body-assistant.io. How to build it, where things are and how to add a language: `README.md`. There are no automatic tests, so run `npm run check` and check changes in a browser, on desktop and phone sizes, in English, Bulgarian and Arabic.
- **What it is:** one page, quite interactive, made of static files. Its text comes from the README files in the `core` repo, word for word. Never write page text here.
- **Look:** the "Garden" colours and the drawings. Animation, then text, then animation. The visitor only scrolls.
- **Languages:** every language in `core`, one address each. The main address opens the browser's language.
- **Search and AI:** the build makes the sitemap, `llms.txt`, Markdown copies, structured data and link previews. Their text also comes from `core`. Do not add keywords or claims for search engines.
- **Code:** TypeScript only, for the page and for the tools. No Python and no plain JavaScript files.
- **Hosting:** Cloudflare, at `body-assistant.io`. Every push to `main` deploys it (`.github/workflows/deploy.yml`), so an OK to push is also an OK to deploy. After a text change in `core`, run the workflow by hand.
- **Logo:** the person who hugs a heart, with square brackets as arms. It is in `src/icon.svg` and in the bar of `src/page.html`.
- **Not decided:** license.
- **Written by an agent, not reviewed:** the page titles and small labels in `languages/`.

## Rules

1. **Do not commit, push or deploy before the person you work for has seen the change and said OK.** An OK covers only the change that was shown.
2. **Do what was asked, nothing more.** Do not add features, plans, technologies or promises that Angel has not approved. Text written by an agent is not approved just because it is already in a file. Propose new sections or interactive ideas before building them.
3. **Never use real health data**, secrets or personal details. Demos use made-up values.
4. **Do not write that Body Assistant diagnoses, treats or prevents anything.** It won't replace your doctor.
5. **Be honest about status.** Do not show planned things as if they exist.
6. **It must work well on phones**, including every interactive part.

## Writing

First person, honest, a bit informal, short sentences. It is Angel's voice, so no marketing tone.

## These files

`AGENTS.md` is the only place for instructions. `CLAUDE.md` and `GEMINI.md` only point to it, so do not add rules there.
