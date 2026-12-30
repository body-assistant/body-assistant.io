/* Take the pictures of the website again: npm run pictures
 *
 * src/share/ gets the pictures for shared links and the icons, images/ gets the pictures for the README.
 * Run it after a build when the first scene, the headline or the icon changes, then build again.
 * It opens the built pages in Chromium. If Chromium is missing: npx playwright install chromium */
import { globSync, mkdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { chromium } from "playwright";
import { serve } from "./serve.ts";

const HERE = import.meta.dirname;
const SHARE = join(HERE, "src/share");
const IMAGES = join(HERE, "images");
/** Pictures for the README: name -> place in the story, counted in scenes. */
const SCENES = { start: 0, adapters: 4.93, doctor: 5.85, together: 18.95 };

mkdirSync(SHARE, { recursive: true });
mkdirSync(IMAGES, { recursive: true });
const { server, port } = await serve(0);
const browser = await chromium.launch();

for (const file of globSync("*.json", { cwd: join(HERE, "languages") })) {
  const code = basename(file, ".json").toLowerCase();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${port}/${code === "en" ? "#en" : code + "/"}`);
  await page.addStyleTag({ content: ".languages,.bar .social{display:none}" });
  await page.evaluate("document.fonts.ready.then(() => 0)");
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(SHARE, `${code}.png`) });
  await page.close();
}

const icon = readFileSync(join(HERE, "src/icon.svg"), "utf8");
for (const size of [180, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // full corners: phones cut them round by themselves
  await page.setContent(`<style>*{margin:0}body{background:#dcefd9}svg{display:block;width:100%}</style>${icon}`);
  await page.screenshot({ path: join(SHARE, `icon-${size}.png`) });
  await page.close();
}

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${port}/#en`);
await page.evaluate("document.fonts.ready.then(() => 0)");
for (const [name, place] of Object.entries(SCENES)) {
  // toStep() is in src/story.ts
  await page.evaluate(`scrollTo(0, toStep(${place}))`);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: join(IMAGES, `${name}.png`) });
}

await browser.close();
server.close();
console.log("pictures in src/share and images");
