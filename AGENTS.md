# Instructions for AI agents: body-assistant.io

This repo is the website of [Body Assistant](https://github.com/body-assistant/core), an open source health tracking platform that is yours and runs wherever you decide.

## State and decisions

Only what is listed here is approved. If something is missing, ask. Only Angel, the maintainer, approves changes to this section.

- **Now:** not built yet, so there are no build or test commands.
- **What it is:** one page, quite interactive, made of static files. Its text comes from the README in the `core` repo.
- **Hosting:** Cloudflare, at `body-assistant.io`. Deployed by hand for now, so do not add automatic deployment.
- **Not decided:** look, logo, interactive parts, tools, license.

## Rules

1. **Do not commit, push or deploy before the person you work for has seen the change and said OK.** An OK covers only the change that was shown.
2. **Do what was asked, nothing more.** Do not add features, plans, technologies or promises that Angel has not approved. Text written by an agent is not approved just because it is already in a file. Propose new sections or interactive ideas before building them.
3. **Never use real health data**, secrets or personal details. Demos use made-up values and say so.
4. **Do not write that Body Assistant diagnoses, treats or prevents anything.** It won't replace your doctor.
5. **Be honest about status.** Do not show planned things as if they exist.
6. **It must work well on phones**, including every interactive part.

## Writing

First person, honest, a bit informal, short sentences. It is Angel's voice, so no marketing tone.

## These files

`AGENTS.md` is the only place for instructions. `CLAUDE.md` and `GEMINI.md` only point to it, so do not add rules there.
