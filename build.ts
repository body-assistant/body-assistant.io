/* Build the website: npm run build
 *
 * The text comes from the README files in the core repo, the small labels from languages/*.json.
 * Every language becomes its own page in public/. The build stops if a sentence of a README
 * is missing from its page or used twice. */
import { createHash } from "node:crypto";
import { cpSync, copyFileSync, existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { parseArgs } from "node:util";
import { transform } from "esbuild";
import * as fontkit from "fontkit";
import subsetFont from "subset-font";

type Language = {
  name: string;
  title: string;
  locale: string;
  language_word: string;
  heading_font: string;
  everywhere: string;
  labels: Record<string, string>;
  dir?: "rtl";
  no_spaces?: boolean;
};
type Languages = Map<string, Language>;
type Block = { kind: string; text: string };
/** A file in the Google Fonts repo, and the weight if it has several. */
type Font = { file: string; weight?: number };

const HERE = import.meta.dirname;
const SRC = join(HERE, "src");
const OUT = join(HERE, "public");
const LANGUAGES = join(HERE, "languages");
const FONT_CACHE = join(HERE, ".fonts");
const SITE = "https://body-assistant.io/";
const CORE_REPO = "https://github.com/body-assistant/core";
const CORE_URL = "https://github.com/body-assistant/core/blob/main/";
const MAIL = '<a class="mail" href="mailto:angel@body-assistant.io">angel@body-assistant.io</a>';
// The profiles, in the order they are shown. The icons are from simpleicons.org (CC0).
const SOCIAL: [name: string, url: string, icon: string][] = [
  [
    "X",
    "https://x.com/bodyassistantio",
    "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  ],
  [
    "Facebook",
    "https://www.facebook.com/bodyassistantio/",
    "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
  ],
  [
    "Reddit",
    "https://www.reddit.com/r/bodyassistantio/",
    "M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z",
  ],
  [
    "YouTube",
    "https://www.youtube.com/@bodyassistantio",
    "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  ],
];
const SOCIAL_LINKS = `<div class="social">${SOCIAL.map(
  ([name, url, icon]) => `<a href="${url}" rel="me" aria-label="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg></a>`,
).join("")}</div>`;
const ALL = 99;

// Heading fonts a language can choose from.
const FONTS_URL = "https://raw.githubusercontent.com/google/fonts/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/";
const BODY_FONT: Font = { file: "sofiasans/SofiaSans[wght].ttf" };
const HEADING_FONTS: Record<string, Font> = {
  "Dela Gothic One": { file: "delagothicone/DelaGothicOne-Regular.ttf" }, // Latin, Cyrillic, Japanese
  "Noto Sans SC": { file: "notosanssc/NotoSansSC[wght].ttf", weight: 900 }, // Simplified Chinese
  "Black Han Sans": { file: "blackhansans/BlackHanSans-Regular.ttf" }, // Korean
  "Baloo 2": { file: "baloo2/Baloo2[wght].ttf", weight: 800 }, // Devanagari
  Lalezar: { file: "lalezar/Lalezar-Regular.ttf" }, // Arabic
};

// The README is read as a list of blocks: headings, paragraphs, list items. Every language has the same list.
// A scene shows sentences of some blocks: [style, block, from sentence, to sentence].
// The order is the same as the scene names at the top of src/story.ts.
type Part = [style: "h1" | "h2" | "p" | "li" | "note", block: number, from: number, to: number] | "EVERYWHERE" | "TAGLINE" | "MAIL";
const SCENES: Part[][] = [
  [["h1", 0, 0, ALL], ["p", 1, 0, ALL], ["note", 2, 0, ALL]],
  [["h2", 7, 0, 1], ["p", 7, 1, 2]],
  ["EVERYWHERE"],
  [["h2", 8, 0, 1]],
  [["h2", 10, 0, ALL], ["p", 11, 0, ALL]],
  [["p", 13, 0, 1], ["h2", 13, 1, ALL]],
  [["h2", 14, 0, ALL], ["li", 15, 0, ALL]],
  [["li", 16, 0, ALL], ["li", 17, 0, ALL]],
  [["li", 18, 0, ALL], ["li", 19, 0, ALL]],
  [["li", 20, 0, ALL]],
  [["li", 21, 0, ALL]],
  [["h2", 23, 0, ALL], ["p", 24, 0, ALL]],
  [["h2", 38, 0, ALL], ["p", 39, 0, ALL]],
  [["h2", 44, 0, ALL], ["p", 45, 0, ALL]],
  [["h2", 46, 0, ALL], ["p", 47, 0, -1]],
  [["p", 47, -1, ALL]],
  [["h2", 48, 0, ALL], ["p", 49, 0, ALL], ["p", 50, 0, ALL], "MAIL"],
  [["h2", 51, 0, ALL], ["p", 52, 0, 2]],
  ["TAGLINE", "MAIL"],
];
// Longer text that slides over the animation after a scene: scene -> [block, from sentence].
const from = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, n): [number, number] => [first + n, 0]);
const PROSE = new Map<number, [block: number, from: number][]>([
  [0, from(3, 6)],
  [3, [[8, 1], [9, 0]]],
  [4, [[12, 0]]],
  [10, [[22, 0]]],
  [11, from(25, 37)],
  [12, from(40, 43)],
  [17, [[52, 2], [53, 0], ...from(54, 61)]],
]);

function stop(message: string): never {
  console.error("Build stopped. " + message);
  process.exit(1);
}

const read = (path: string) => readFileSync(path, "utf8");
const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[c]!);
const folder = (code: string) => (code === "en" ? "" : code.toLowerCase() + "/");

// ---------- reading the README files

const readmePath = (core: string, code: string) => join(core, code === "en" ? "README.md" : `docs/i18n/README.${code}.md`);

/** The README as blocks, and the note that a translation was not reviewed. */
function readBlocks(path: string): { blocks: Block[]; reviewNote: string } {
  const blocks: Block[] = [];
  let reviewNote = "";
  for (const raw of read(path).trim().split(/\n\s*\n/)) {
    const lines = raw.split("\n");
    const heading = raw.match(/^(#+) (.*)/);
    if (raw.startsWith("<!--") || raw.startsWith("# ") || (lines[0].includes(" · ") && lines[0].includes("README"))) continue;
    if (raw.startsWith("*") && !raw.startsWith("**")) reviewNote = raw.replace(/^\*+|\*+$/g, "");
    else if (raw.startsWith("> [!NOTE]")) {
      const text = lines.slice(1).map((line) => line.replace(/^[> ]+/, ""));
      blocks.push({ kind: "note", text: text.join(" ") });
    } else if (heading) blocks.push({ kind: `h${heading[1].length}`, text: heading[2] });
    else if (raw.startsWith("- ")) blocks.push(...lines.map((line) => ({ kind: "li", text: line.slice(2) })));
    else blocks.push({ kind: "p", text: raw.replaceAll("\\-", "–") });
  }
  return { blocks, reviewNote };
}

const sentences = (text: string) => text.split(/(?<=[。！？])(?![」』）”])|(?<=[.!?।؟])\s+/).filter(Boolean);

const mapLinks = (text: string, change: (url: string, name: string) => string) =>
  text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, name: string, url: string) => change(url, name));

/** A link from a README, made to work outside the repo. */
function outside(url: string, english: string) {
  if (url.endsWith("README.md")) return english;
  return /^(https?:|mailto:)/.test(url) ? url : CORE_URL + basename(url);
}

function toHtml(text: string, englishUrl: string) {
  const safe = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replace(/\*\*([：:])/g, "$1**")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  return mapLinks(safe, (url, name) => `<a href="${outside(url, englishUrl)}">${name}</a>`);
}

// ---------- one page of text

/** The sections of a page as HTML, the heading characters it needs, and its description and headline. */
function pageText(code: string, language: Language, core: string, shape: string[] | null, englishUrl: string) {
  const path = readmePath(core, code);
  if (!existsSync(path)) stop(`languages/${code}.json needs a translation at ${path}`);
  const file = basename(path);
  const { blocks, reviewNote } = readBlocks(path);
  const kinds = blocks.map((b) => b.kind);
  if (shape && kinds.join() !== shape.join())
    stop(`${file} does not have the same headings, paragraphs and lists as the English README.`);
  const split = blocks.map((b, i) => sentences(i === 0 ? b.text.replace(/^\*+|\*+$/g, "") : b.text));
  const join = language.no_spaces ? "" : " ";
  const used = new Map<string, number>();
  const headings = [language.labels.place];
  const tagline = split[0].map((s) => `<span>${s}</span>`).join("");
  const md = (text: string) => toHtml(text, englishUrl);

  function take(block: number, start: number, end = ALL) {
    const n = split[block].length;
    const first = start < 0 ? n + start : start;
    const last = end < 0 ? n + end : Math.min(end, n);
    for (let i = first; i < last; i++) used.set(`${block}.${i}`, (used.get(`${block}.${i}`) ?? 0) + 1);
    return split[block].slice(first, last).join(join);
  }

  function part(p: Part) {
    if (p === "MAIL") return MAIL + SOCIAL_LINKS;
    if (p === "TAGLINE") return `<h2 class="tagline">${tagline}</h2>`;
    if (p === "EVERYWHERE") {
      // "... Everything is everywhere, and right now ..." with the middle part as the heading
      const text = take(7, 2);
      const start = text.indexOf(language.everywhere);
      if (start < 0) stop(`"everywhere" in languages/${code}.json must be copied exactly from ${file}.`);
      const comma = text.slice(start).search(/[,，、،]/);
      const end = comma < 0 ? text.length : start + comma + 1;
      const [before, middle, after] = [text.slice(0, start).trim(), text.slice(start, end), text.slice(end).trim()];
      headings.push(middle);
      return `<p>${md(before)}</p><h2>${md(middle)}</h2>` + (after ? `<p>${md(after)}</p>` : "");
    }
    const [style, block, start, end] = p;
    const text = take(block, start, end);
    if (style !== "p") headings.push(text);
    if (style === "h1") return `<h1>${tagline}</h1>`;
    if (style === "h2" || style === "p") return `<${style}>${md(text)}</${style}>`;
    return `<p class="${style}">${md(text)}</p>`;
  }

  function prose(items: [number, number][], last: boolean) {
    const groups: [title: string, body: string][] = [];
    let title = "";
    let body = "";
    let inList = false;
    for (const [block, start] of items) {
      const { kind } = blocks[block];
      const text = take(block, start);
      if (inList && kind !== "li") {
        body += "</ul>";
        inList = false;
      }
      if (kind.startsWith("h")) {
        if (title || body) groups.push([title, body]);
        title = `<h2>${md(text)}</h2>`;
        body = "";
        headings.push(text);
      } else if (kind === "li") {
        body += (inList ? "" : "<ul>") + `<li>${md(text)}</li>`;
        inList = true;
      } else body += `<p>${md(text)}</p>`;
    }
    if (last && reviewNote) body += `<p class="review">${md(reviewNote)}</p>`;
    groups.push([title, body]);
    return groups.map(([t, b]) => `<div class="group${t ? "" : " big"}">${t}<div>${b}</div></div>`).join("\n");
  }

  const out: string[] = [];
  const lastProse = Math.max(...PROSE.keys());
  SCENES.forEach((parts, i) => {
    out.push(`<section class="scene">${parts.map(part).join("")}</section>`);
    const items = PROSE.get(i);
    if (items) out.push(`<section class="prose" data-after="${i}">\n${prose(items, i === lastProse)}\n</section>`);
  });
  const lost: string[] = [];
  const twice: string[] = [];
  split.forEach((list, b) =>
    list.forEach((sentence, i) => {
      const times = used.get(`${b}.${i}`) ?? 0;
      if (times === 0) lost.push(sentence);
      if (times > 1) twice.push(sentence);
    }),
  );
  if (lost.length || twice.length)
    stop(`${file}: sentences missing from the page: ${JSON.stringify(lost)}, used twice: ${JSON.stringify(twice)}`);
  return { text: out.join("\n"), headings: headings.join(""), description: split[1].join(" "), tagline: split[0].join(join), kinds };
}

// ---------- fonts: only the characters a page needs

/** A file from the Google Fonts repo, downloaded once. */
async function original(file: string, name = basename(file)) {
  const path = join(FONT_CACHE, name);
  if (!existsSync(path)) {
    mkdirSync(FONT_CACHE, { recursive: true });
    console.log("downloading", file);
    const answer = await fetch(FONTS_URL + encodeURI(file));
    if (!answer.ok) stop(`Could not download ${file}: ${answer.status}`);
    writeFileSync(path, Buffer.from(await answer.arrayBuffer()));
  }
  return path;
}

/** Writes the font and gives back the characters it does not have. */
async function writeFont({ file, weight }: Font, characters: string, target: string) {
  const data = readFileSync(await original(file));
  const font = fontkit.create(data) as fontkit.Font;
  const unique = [...new Set(characters)];
  const small = await subsetFont(data, unique.join(""), {
    targetFormat: "woff2",
    notdefOutline: true,
    ...(weight && { variationAxes: { wght: weight } }),
  });
  writeFileSync(target, small);
  const family = dirname(file);
  const license = `OFL-${family}.txt`;
  copyFileSync(await original(`${family}/OFL.txt`, license), join(dirname(target), license));
  return unique.filter((c) => c.trim() && !font.hasGlyphForCodePoint(c.codePointAt(0)!));
}

// ---------- for search engines and AI assistants

/** The README of a language as a clean text page, with links that work outside the repo. */
function markdownPage(code: string, core: string) {
  const text = read(readmePath(core, code))
    .replace(/<!--.*?-->\s*/gs, "")
    .split("\n")
    .filter((line) => !(line.includes(" · ") && line.includes("README")))
    .join("\n");
  const links = mapLinks(text, (url, name) => `[${name}](${outside(url, SITE + "index.md")})`);
  return links.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

/** A short guide for AI assistants, see https://llmstxt.org. Its facts come from the English README. */
function llmsTxt(languages: Languages, core: string) {
  const { blocks } = readBlocks(readmePath(core, "en"));
  const others = [...languages].filter(([code]) => code !== "en");
  return `# Body Assistant

> ${blocks[1].text}

${blocks[2].text}

${blocks[13].text}

## The project

- [About Body Assistant](${SITE}index.md): why it exists, the vision, what it will do, adapters, addons, apps, AI and license
- [Source code](${CORE_REPO}): the core repository on GitHub

## Other languages

${others.map(([code, l]) => `- [${l.name}](${SITE}${folder(code)}index.md): ${l.title}`).join("\n")}

## Contact

- [angel@body-assistant.io](mailto:angel@body-assistant.io): Angel, the maintainer
`;
}

function sitemap(languages: Languages) {
  const codes = [...languages.keys()];
  const link = (code: string, url: string) => `<xhtml:link rel="alternate" hreflang="${code}" href="${url}"/>`;
  const same = codes.map((c) => link(c, SITE + folder(c))).join("") + link("x-default", SITE);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${codes.map((c) => `<url><loc>${SITE}${folder(c)}</loc>${same}</url>`).join("\n")}
</urlset>
`;
}

/** Data inside a <script>, where "<" could end the script too early. */
const scriptData = (data: unknown) => JSON.stringify(data).replaceAll("<", "\\u003c");

/** What the page is about, in the form search engines read (schema.org). */
function structuredData(code: string, title: string, description: string, image: string) {
  const owner = { "@id": SITE + "#project" };
  const page = SITE + folder(code);
  return scriptData({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        ...owner,
        name: "Body Assistant",
        url: SITE,
        logo: SITE + "share/icon-512.png",
        email: "angel@body-assistant.io",
        sameAs: ["https://github.com/body-assistant", ...SOCIAL.map(([, url]) => url)],
      },
      { "@type": "WebSite", "@id": SITE + "#website", name: "Body Assistant", url: SITE, publisher: owner },
      {
        "@type": "WebPage",
        "@id": page,
        url: page,
        name: title,
        description,
        inLanguage: code,
        image,
        isPartOf: { "@id": SITE + "#website" },
        about: { "@id": SITE + "#code" },
      },
      {
        "@type": "SoftwareSourceCode",
        "@id": SITE + "#code",
        name: "Body Assistant",
        description,
        codeRepository: CORE_REPO,
        license: "https://www.gnu.org/licenses/agpl-3.0.html",
        author: owner,
      },
    ],
  });
}

// Read by Cloudflare: how long browsers keep the files, and which files are only for machines.
const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/share/*
  Cache-Control: public, max-age=86400

/*.md
  Content-Type: text/markdown; charset=utf-8
  X-Robots-Tag: noindex
`;

// ---------- the site

/** English first, then the order of the language menu in the core README. */
function loadLanguages(core: string): Languages {
  const files = globSync("*.json", { cwd: LANGUAGES }).sort();
  const found = new Map(files.map((f) => [basename(f, ".json"), JSON.parse(read(join(LANGUAGES, f))) as Language]));
  const menu = [...read(join(core, "README.md")).matchAll(/README\.([\w-]+)\.md/g)].map((m) => m[1]);
  const labels = Object.keys(found.get("en")!.labels).sort().join();
  for (const [code, language] of found) {
    if (!(language.heading_font in HEADING_FONTS))
      stop(`languages/${code}.json: heading_font must be one of ${Object.keys(HEADING_FONTS).join(", ")}`);
    if (Object.keys(language.labels).sort().join() !== labels) stop(`languages/${code}.json: different labels than en.json`);
  }
  for (const code of menu)
    if (!found.has(code)) console.log(`note: core has a ${code} translation, but languages/${code}.json does not exist yet`);
  const order = new Set(["en", ...menu.filter((c) => found.has(c)), ...found.keys()]);
  return new Map([...order].map((c) => [c, found.get(c)!]));
}

/** TypeScript to the JavaScript browsers read. */
const script = async (code: string) => (await transform(code, { loader: "ts", minify: true, target: "es2022" })).code;

const { values: options } = parseArgs({ options: { core: { type: "string", default: join(HERE, "../core") } } });
const core = options.core;
if (!existsSync(join(core, "README.md"))) stop(`The core repo is not at ${core}. Clone it next to this one or use --core.`);
const languages = loadLanguages(core);

rmSync(OUT, { recursive: true, force: true });
for (const name of ["assets", "fonts"]) mkdirSync(join(OUT, name), { recursive: true });
for (const name of ["icon.svg", "404.html"]) copyFileSync(join(SRC, name), join(OUT, name));
if (existsSync(join(SRC, "share"))) cpSync(join(SRC, "share"), join(OUT, "share"), { recursive: true });

const template = read(join(SRC, "page.html"));
const folders = JSON.stringify(Object.fromEntries([...languages.keys()].map((c) => [c, folder(c)])));
const detectSource = read(join(SRC, "detect.ts"));
if (detectSource.split("/*FOLDERS*/ {}").length !== 2) stop("src/detect.ts has no place for the list of languages.");
const detect = await script(detectSource.replace("/*FOLDERS*/ {}", () => folders));
const alternates = [...languages.keys()]
  .map((c) => `<link rel="alternate" hreflang="${c}" href="${SITE}${folder(c)}">`)
  .concat(`<link rel="alternate" hreflang="x-default" href="${SITE}">`)
  .join("\n");
const basic = String.fromCharCode(...Array.from({ length: 95 }, (_, n) => 32 + n));
const pages = new Map<string, (version: string) => string>();
let shape: string[] | null = null;
let everything = basic;

for (const [code, language] of languages) {
  const root = code === "en" ? "" : "../";
  const page = pageText(code, language, core, shape, root + "#en");
  shape ??= page.kinds;
  const links = [...languages].map(([c, other]) => {
    const href = (root + folder(c) || "./") + (c === "en" ? "#en" : "");
    return `<a href="${href}" lang="${c}" hreflang="${c}" data-lang="${c}"${c === code ? " aria-current=page" : ""}>${other.name}</a>`;
  });
  const title = "Body Assistant: " + language.title;
  const file = code.toLowerCase();
  const image = `${SITE}share/${file}.png`;
  if (!existsSync(join(OUT, "share", `${file}.png`)))
    console.log(`note: no picture for shared links in ${code}, run npm run pictures and build again`);
  const values: Record<string, string> = {
    title: escape(title),
    tagline: escape(page.tagline),
    locale: language.locale,
    image,
    data: structuredData(code, title, page.description, image),
    code,
    dir: language.dir ?? "ltr",
    root,
    file,
    url: SITE + folder(code),
    description: escape(page.description),
    alternates,
    detect: code === "en" ? `<script>\n${detect}</script>` : "",
    language: language.name,
    language_word: language.language_word,
    links: links.join("\n"),
    social: SOCIAL_LINKS,
    labels: scriptData(language.labels),
    text: page.text,
  };
  pages.set(join(OUT, folder(code), "index.html"), (version) =>
    template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
      key === "version" ? version : (values[key] ?? stop(`src/page.html: nothing to put in {{${key}}}`)),
    ),
  );
  mkdirSync(join(OUT, folder(code)), { recursive: true });
  writeFileSync(join(OUT, folder(code), "index.md"), markdownPage(code, core));
  const target = join(OUT, "fonts", `heading-${file}.woff2`);
  const lacking = await writeFont(HEADING_FONTS[language.heading_font], page.headings + basic, target);
  const missing = lacking.filter((c) => page.headings.includes(c));
  if (missing.length)
    console.log(`note: ${language.heading_font} has no ${missing.join(" ")} (${code}), the browser will use another font for it`);
  everything += page.text + Object.values(language.labels).join("") + language.name;
}
await writeFont(BODY_FONT, everything, join(OUT, "fonts", "body.woff2"));

// One version for the look, the script and the fonts, so a browser never mixes old and new files.
const story = await script(read(join(SRC, "story.ts")));
const style = read(join(SRC, "style.css"));
const hash = createHash("sha256").update(style).update(story);
for (const font of globSync("fonts/*.woff2", { cwd: OUT }).sort()) hash.update(readFileSync(join(OUT, font)));
const version = hash.digest("hex").slice(0, 10);
writeFileSync(join(OUT, "assets/story.js"), story);
writeFileSync(join(OUT, "assets/style.css"), style.replace("body.woff2", `body.woff2?${version}`));
for (const [path, page] of pages) writeFileSync(path, page(version));

writeFileSync(join(OUT, "llms.txt"), llmsTxt(languages, core));
copyFileSync(join(OUT, "index.md"), join(OUT, "llms-full.txt"));
writeFileSync(join(OUT, "sitemap.xml"), sitemap(languages));
writeFileSync(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync(join(OUT, "_headers"), HEADERS);
console.log(`${languages.size} languages in ${relative(process.cwd(), OUT) || "."}. Every README sentence is on its page exactly once.`);
