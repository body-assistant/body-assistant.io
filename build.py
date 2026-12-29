# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.60.1", "brotli==1.1.0"]
# ///
"""Build the website: uv run build.py

The text comes from the README files in the core repo, the small labels from languages/*.json.
Every language becomes its own page in public/. The build stops if a sentence of a README
is missing from its page or used twice.
"""
import argparse
import hashlib
import html
import io
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).resolve().parent
SRC, OUT, LANGUAGES, FONT_CACHE = HERE / "src", HERE / "public", HERE / "languages", HERE / ".fonts"
SITE = "https://body-assistant.io/"
CORE_REPO = "https://github.com/body-assistant/core"
CORE_URL = "https://github.com/body-assistant/core/blob/main/"
MAIL = '<a class="mail" href="mailto:angel@body-assistant.io">angel@body-assistant.io</a>'
ALL = 99

# Heading fonts a language can choose from: file in the Google Fonts repo, weight if it has several.
FONTS_URL = "https://raw.githubusercontent.com/google/fonts/{commit}/ofl/"
FONTS_COMMIT = "d50d12f162efc7bde4ce60f64b03949c56c9f317"
BODY_FONT = ("sofiasans/SofiaSans[wght].ttf", None)
HEADING_FONTS = {
    "Dela Gothic One": ("delagothicone/DelaGothicOne-Regular.ttf", None),  # Latin, Cyrillic, Japanese
    "Noto Sans SC": ("notosanssc/NotoSansSC[wght].ttf", 900),  # Simplified Chinese
    "Black Han Sans": ("blackhansans/BlackHanSans-Regular.ttf", None),  # Korean
    "Baloo 2": ("baloo2/Baloo2[wght].ttf", 800),  # Devanagari
    "Lalezar": ("lalezar/Lalezar-Regular.ttf", None),  # Arabic
}

# The README is read as a list of blocks: headings, paragraphs, list items. Every language has the same list.
# A scene shows sentences of some blocks: (style, block, from sentence, to sentence).
# The order is the same as the scene names at the top of src/story.js.
SCENES = [
    [("h1", 0, 0, ALL), ("p", 1, 0, ALL), ("note", 2, 0, ALL)],
    [("h2", 7, 0, 1), ("p", 7, 1, 2)],
    ["EVERYWHERE"],
    [("h2", 8, 0, 1)],
    [("h2", 10, 0, ALL), ("p", 11, 0, ALL)],
    [("p", 13, 0, 1), ("h2", 13, 1, ALL)],
    [("h2", 14, 0, ALL), ("li", 15, 0, ALL)],
    [("li", 16, 0, ALL), ("li", 17, 0, ALL)],
    [("li", 18, 0, ALL), ("li", 19, 0, ALL)],
    [("li", 20, 0, ALL)],
    [("li", 21, 0, ALL)],
    [("h2", 23, 0, ALL), ("p", 24, 0, ALL)],
    [("h2", 38, 0, ALL), ("p", 39, 0, ALL)],
    [("h2", 44, 0, ALL), ("p", 45, 0, ALL)],
    [("h2", 46, 0, ALL), ("p", 47, 0, -1)],
    [("p", 47, -1, ALL)],
    [("h2", 48, 0, ALL), ("p", 49, 0, ALL), ("p", 50, 0, ALL), "MAIL"],
    [("h2", 51, 0, ALL), ("p", 52, 0, 2)],
    ["TAGLINE", "MAIL"],
]
# Longer text that slides over the animation after a scene: scene -> (block, from sentence).
PROSE = {
    0: [(b, 0) for b in range(3, 7)],
    3: [(8, 1), (9, 0)],
    4: [(12, 0)],
    10: [(22, 0)],
    11: [(b, 0) for b in range(25, 38)],
    12: [(b, 0) for b in range(40, 44)],
    17: [(52, 2), (53, 0)] + [(b, 0) for b in range(54, 62)],
}


def stop(message):
    sys.exit("Build stopped. " + message)


# ---------- reading the README files


def readme_path(core, code):
    return core / "README.md" if code == "en" else core / "docs/i18n" / f"README.{code}.md"


def read_blocks(path):
    """The README as [kind, text], and the note that a translation was not reviewed."""
    blocks, review_note = [], None
    for raw in re.split(r"\n\s*\n", path.read_text(encoding="utf-8").strip()):
        first = raw.split("\n")[0]
        heading = re.match(r"(#+) (.*)", raw)
        if raw.startswith(("<!--", "# ")) or (" · " in first and "README" in first):
            continue
        if raw.startswith("*") and not raw.startswith("**"):
            review_note = raw.strip("*")
        elif raw.startswith("> [!NOTE]"):
            blocks.append(["note", " ".join(line.lstrip("> ") for line in raw.split("\n")[1:])])
        elif heading:
            blocks.append([f"h{len(heading[1])}", heading[2]])
        elif raw.startswith("- "):
            blocks += [["li", line[2:]] for line in raw.split("\n")]
        else:
            blocks.append(["p", raw.replace("\\-", "–")])
    return blocks, review_note


def sentences(text):
    return [s for s in re.split(r"(?<=[。！？])(?![」』）”])|(?<=[.!?।؟])\s+", text) if s]


def to_html(text, english_url):
    text = text.replace("&", "&amp;").replace("<", "&lt;")
    text = re.sub(r"\*\*([：:])", r"\1**", text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)

    def link(m):
        url = m[2]
        if url.endswith("README.md"):
            url = english_url
        elif not re.match("https?:|mailto:", url):
            url = CORE_URL + url.split("/")[-1]
        return f'<a href="{url}">{m[1]}</a>'

    return re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, text)


# ---------- one page of text


def page_text(code, language, core, shape, english_url):
    """The sections of a page as HTML, the heading characters it needs, and its description and headline."""
    path = readme_path(core, code)
    if not path.exists():
        stop(f"languages/{code}.json needs a translation at {path}")
    blocks, review_note = read_blocks(path)
    if shape and [k for k, _ in blocks] != shape:
        stop(f"{path.name} does not have the same headings, paragraphs and lists as the English README.")
    split = [sentences(t.strip("*") if i == 0 else t) for i, (_, t) in enumerate(blocks)]
    join = "" if language.get("no_spaces") else " "
    used, headings = [], [language["labels"]["place"]]

    def take(block, start, end=ALL):
        n = len(split[block])
        start, end = (n + start if start < 0 else start), (n + end if end < 0 else min(end, n))
        used.extend((block, i) for i in range(start, end))
        return join.join(split[block][start:end])

    def md(text):
        return to_html(text, english_url)

    def scene(parts):
        out = ""
        tagline = "".join(f"<span>{s}</span>" for s in split[0])
        for part in parts:
            if part == "MAIL":
                out += MAIL
            elif part == "TAGLINE":
                out += f'<h2 class="tagline">{tagline}</h2>'
            elif part == "EVERYWHERE":
                # "... Everything is everywhere, and right now ..." with the middle part as the heading
                text = take(7, 2)
                start = text.find(language["everywhere"])
                if start < 0:
                    stop(f'"everywhere" in languages/{code}.json must be copied exactly from {path.name}.')
                end = start + re.search("[,，、،]", text[start:] + ",").end()
                before, middle, after = text[:start].strip(), text[start:end], text[end:].strip()
                headings.append(middle)
                out += f"<p>{md(before)}</p><h2>{md(middle)}</h2>" + (f"<p>{md(after)}</p>" if after else "")
            else:
                style, block, start, end = part
                text = take(block, start, end)
                if style != "p":
                    headings.append(text)
                if style == "h1":
                    out += f"<h1>{tagline}</h1>"
                elif style in ("h2", "p"):
                    out += f"<{style}>{md(text)}</{style}>"
                else:
                    out += f'<p class="{style}">{md(text)}</p>'
        return out

    def prose(items, last):
        groups, title, body, in_list = [], "", "", False
        for block, start in items:
            kind, text = blocks[block][0], take(block, start)
            if in_list and kind != "li":
                body, in_list = body + "</ul>", False
            if kind.startswith("h"):
                if title or body:
                    groups.append((title, body))
                title, body = f"<h2>{md(text)}</h2>", ""
                headings.append(text)
            elif kind == "li":
                body, in_list = body + ("" if in_list else "<ul>") + f"<li>{md(text)}</li>", True
            else:
                body += f"<p>{md(text)}</p>"
        if last and review_note:
            body += f'<p class="review">{md(review_note)}</p>'
        groups.append((title, body))
        return "\n".join(f'<div class="group{"" if t else " big"}">{t}<div>{b}</div></div>' for t, b in groups)

    out = []
    for i, parts in enumerate(SCENES):
        out.append(f'<section class="scene">{scene(parts)}</section>')
        if i in PROSE:
            out.append(f'<section class="prose" data-after="{i}">\n{prose(PROSE[i], i == max(PROSE))}\n</section>')
    wanted = [(b, i) for b, s in enumerate(split) for i in range(len(s))]
    if sorted(used) != wanted:
        lost = [split[b][i] for b, i in sorted(set(wanted) - set(used))]
        twice = [split[b][i] for b, i in sorted(set(used)) if used.count((b, i)) > 1]
        stop(f"{path.name}: sentences missing from the page: {lost}, used twice: {twice}")
    return "\n".join(out), "".join(headings), " ".join(split[1]), join.join(split[0]), [k for k, _ in blocks]


# ---------- fonts: only the characters a page needs


def original_font(file):
    path = FONT_CACHE / file.split("/")[-1]
    if not path.exists():
        FONT_CACHE.mkdir(exist_ok=True)
        print("downloading", file)
        url = FONTS_URL.format(commit=FONTS_COMMIT) + urllib.request.quote(file)
        path.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    return path


def write_font(source, characters, target):
    file, weight = source
    font = TTFont(original_font(file), recalcTimestamp=False)
    known = font.getBestCmap()
    missing = sorted({c for c in characters if ord(c) not in known and not c.isspace()})
    options = subset.Options()
    options.layout_features = ["*"]
    options.notdef_outline = True
    tool = subset.Subsetter(options)
    tool.populate(text=characters)
    tool.subset(font)
    if weight:
        font = instancer.instantiateVariableFont(font, {"wght": weight})
    font.flavor = "woff2"
    data = io.BytesIO()
    font.save(data)
    target.write_bytes(data.getvalue())
    license_file = target.parent / f"OFL-{file.split('/')[0]}.txt"
    if not license_file.exists():
        cached = FONT_CACHE / license_file.name
        if not cached.exists():
            url = FONTS_URL.format(commit=FONTS_COMMIT) + file.split("/")[0] + "/OFL.txt"
            cached.write_bytes(urllib.request.urlopen(url, timeout=60).read())
        shutil.copy(cached, license_file)
    return missing


# ---------- for search engines and AI assistants


def markdown_page(code, core):
    """The README of a language as a clean text page, with links that work outside the repo."""
    text = readme_path(core, code).read_text(encoding="utf-8")
    text = re.sub(r"<!--.*?-->\s*", "", text, flags=re.S)
    text = "\n".join(line for line in text.split("\n") if not (" · " in line and "README" in line))

    def link(m):
        url = m[2]
        if url.endswith("README.md"):
            url = SITE + "index.md"
        elif not re.match("https?:|mailto:", url):
            url = CORE_URL + url.split("/")[-1]
        return f"[{m[1]}]({url})"

    return re.sub(r"\n{3,}", "\n\n", re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, text)).strip() + "\n"


def llms_txt(languages, core):
    """A short guide for AI assistants, see https://llmstxt.org. Its facts come from the English README."""
    blocks = [text for _, text in read_blocks(readme_path(core, "en"))[0]]
    lines = ["# Body Assistant", "", "> " + blocks[1], "", blocks[2], "", blocks[13], "", "## The project", ""]
    lines.append(f"- [About Body Assistant]({SITE}index.md): why it exists, the vision, what it will do, adapters, addons, apps, AI and license")
    lines.append(f"- [Source code]({CORE_REPO}): the core repository on GitHub")
    lines += ["", "## Other languages", ""]
    for code, language in languages.items():
        if code != "en":
            lines.append(f"- [{language['name']}]({SITE}{folder(code)}index.md): {language['title']}")
    lines += ["", "## Contact", "", "- [angel@body-assistant.io](mailto:angel@body-assistant.io): Angel, the maintainer"]
    return "\n".join(lines) + "\n"


def sitemap(languages):
    same = "".join(f'<xhtml:link rel="alternate" hreflang="{c}" href="{SITE}{folder(c)}"/>' for c in languages)
    same += f'<xhtml:link rel="alternate" hreflang="x-default" href="{SITE}"/>'
    pages = "\n".join(f"<url><loc>{SITE}{folder(c)}</loc>{same}</url>" for c in languages)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        f'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n{pages}\n</urlset>\n'
    )


def structured_data(code, title, description, image):
    """What the page is about, in the form search engines read (schema.org)."""
    owner = {"@id": SITE + "#project"}
    page = SITE + folder(code)
    graph = [
        {
            "@type": "Organization",
            **owner,
            "name": "Body Assistant",
            "url": SITE,
            "logo": SITE + "share/icon-512.png",
            "email": "angel@body-assistant.io",
            "sameAs": ["https://github.com/body-assistant"],
        },
        {"@type": "WebSite", "@id": SITE + "#website", "name": "Body Assistant", "url": SITE, "publisher": owner},
        {
            "@type": "WebPage",
            "@id": page,
            "url": page,
            "name": title,
            "description": description,
            "inLanguage": code,
            "image": image,
            "isPartOf": {"@id": SITE + "#website"},
            "about": {"@id": SITE + "#code"},
        },
        {
            "@type": "SoftwareSourceCode",
            "@id": SITE + "#code",
            "name": "Body Assistant",
            "description": description,
            "codeRepository": CORE_REPO,
            "license": "https://www.gnu.org/licenses/agpl-3.0.html",
            "author": owner,
        },
    ]
    data = {"@context": "https://schema.org", "@graph": graph}
    return json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")


# Read by Cloudflare: how long browsers keep the files, and which files are only for machines.
HEADERS = """/*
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
"""


# ---------- the site


def load_languages(core):
    """English first, then the order of the language menu in the core README."""
    found = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in LANGUAGES.glob("*.json")}
    menu = re.findall(r"README\.([\w-]+)\.md", (core / "README.md").read_text(encoding="utf-8"))
    order = ["en"] + [c for c in menu if c in found] + sorted(set(found) - set(menu) - {"en"})
    labels = set(found["en"]["labels"])
    for code, language in found.items():
        if language["heading_font"] not in HEADING_FONTS:
            stop(f"languages/{code}.json: heading_font must be one of {list(HEADING_FONTS)}")
        if set(language["labels"]) != labels:
            stop(f"languages/{code}.json: different labels than en.json: {labels ^ set(language['labels'])}")
    for code in menu:
        if code not in found:
            print(f"note: core has a {code} translation, but languages/{code}.json does not exist yet")
    return {c: found[c] for c in dict.fromkeys(order)}


def folder(code):
    return "" if code == "en" else code.lower() + "/"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--core", type=Path, default=HERE.parent / "core", help="folder of the core repo")
    core = parser.parse_args().core
    if not (core / "README.md").exists():
        stop(f"The core repo is not at {core}. Clone it next to this one or use --core.")
    languages = load_languages(core)

    if OUT.exists():
        shutil.rmtree(OUT)
    for name in ("assets", "fonts"):
        (OUT / name).mkdir(parents=True)
    for name in ("style.css", "story.js"):
        shutil.copy(SRC / name, OUT / "assets" / name)

    shutil.copy(SRC / "icon.svg", OUT)
    shutil.copy(SRC / "404.html", OUT)
    if (SRC / "share").exists():
        shutil.copytree(SRC / "share", OUT / "share")

    template = (SRC / "page.html").read_text(encoding="utf-8")
    detect = (SRC / "detect.js").read_text(encoding="utf-8")
    detect, found = re.subn(r"/\*FOLDERS\*/ ?\{\}", json.dumps({c: folder(c) for c in languages}), detect)
    if found != 1:
        stop("src/detect.js has no place for the list of languages.")
    alternates = "\n".join(f'<link rel="alternate" hreflang="{c}" href="{SITE}{folder(c)}">' for c in languages)
    alternates += f'\n<link rel="alternate" hreflang="x-default" href="{SITE}">'
    basic = "".join(map(chr, range(32, 127)))
    shape, everything = None, basic
    for code, language in languages.items():
        root = "" if code == "en" else "../"
        text, headings, description, tagline, kinds = page_text(code, language, core, shape, root + "#en")
        shape = shape or kinds
        links = "\n".join(
            f'<a href="{root + folder(c) or "./"}{"#en" if c == "en" else ""}" lang="{c}" hreflang="{c}" data-lang="{c}"'
            f'{" aria-current=page" if c == code else ""}>{other["name"]}</a>'
            for c, other in languages.items()
        )
        title = "Body Assistant: " + language["title"]
        image = f"{SITE}share/{code.lower()}.png"
        if not (OUT / "share" / f"{code.lower()}.png").exists():
            print(f"note: no picture for shared links in {code}, run share.py and build again")
        values = {
            "title": html.escape(title),
            "tagline": html.escape(tagline),
            "locale": language["locale"],
            "image": image,
            "version": "@VERSION@",
            "data": structured_data(code, title, description, image),
            "code": code,
            "dir": language.get("dir", "ltr"),
            "root": root,
            "file": code.lower(),
            "url": SITE + folder(code),
            "description": html.escape(description),
            "alternates": alternates,
            "detect": f"<script>\n{detect}</script>" if code == "en" else "",
            "language": language["name"],
            "language_word": language["language_word"],
            "links": links,
            "labels": json.dumps(language["labels"], ensure_ascii=False).replace("<", "\\u003c"),
            "text": text,
        }
        page = re.sub(r"\{\{(\w+)\}\}", lambda m: values[m[1]], template)
        target = OUT / folder(code) / "index.html"
        target.parent.mkdir(exist_ok=True)
        target.write_text(page, encoding="utf-8")
        target.with_name("index.md").write_text(markdown_page(code, core), encoding="utf-8")
        missing = write_font(HEADING_FONTS[language["heading_font"]], headings + basic, OUT / "fonts" / f"heading-{code.lower()}.woff2")
        missing = [c for c in missing if c in headings]
        if missing:
            print(f"note: {language['heading_font']} has no {' '.join(missing)} ({code}), the browser will use another font for it")
        everything += text + "".join(language["labels"].values()) + language["name"]
    write_font(BODY_FONT, "".join(set(everything)), OUT / "fonts" / "body.woff2")
    # One version for the look, the script and the fonts, so a browser never mixes old and new files.
    style = OUT / "assets" / "style.css"
    files = [style, OUT / "assets" / "story.js", *sorted((OUT / "fonts").glob("*.woff2"))]
    version = hashlib.sha256(b"".join(f.read_bytes() for f in files)).hexdigest()[:10]
    style.write_text(style.read_text(encoding="utf-8").replace("body.woff2", f"body.woff2?{version}"), encoding="utf-8")
    for code in languages:
        page = OUT / folder(code) / "index.html"
        page.write_text(page.read_text(encoding="utf-8").replace("@VERSION@", version), encoding="utf-8")
    (OUT / "llms.txt").write_text(llms_txt(languages, core), encoding="utf-8")
    shutil.copy(OUT / "index.md", OUT / "llms-full.txt")
    (OUT / "sitemap.xml").write_text(sitemap(languages), encoding="utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n", encoding="utf-8")
    (OUT / "_headers").write_text(HEADERS, encoding="utf-8")
    print(f"{len(languages)} languages in {OUT}. Every README sentence is on its page exactly once.")


if __name__ == "__main__":
    main()
