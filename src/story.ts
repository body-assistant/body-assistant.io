// The story: scrolling moves the scenes, the scenes move eight things that stand for health data.
// The text is in the page itself. This file only places it and draws what happens next to it.

type Key = "weight" | "fast" | "walk" | "dist" | "pulse" | "sleep" | "steps" | "mood";
type Source = "watch" | "scale" | "fast" | "work";
type Device = Source | "ring" | "scale_app";
type Point = [x: number, y: number];
type Quad = [x: number, y: number, w: number, h: number];
type Box = { x: number; y: number; w: number; h: number };
/** Something that moves like on a spring. "fresh" puts it in its place at once. */
type Body = { x: number; y: number; vx: number; vy: number; fresh?: boolean };
type Moving = Body & { e: HTMLElement };
/** Where a piece is at rest: size, rotation, how visible it and its caption are, and the side of the caption. */
type Rest = { x: number; y: number; s: number; r: number; cap: number; fit: number; side: number; o: number };
/** One of the eight things that stand for health data. */
type Piece = Moving & {
  k: Key;
  s: number;
  c: HTMLElement;
  cut: number;
  w?: SVGElement;
  lw: number;
  pop?: number;
  ring?: number;
  go?: number;
};
/** A device or an app. hh is half of its height. */
type Gear = { x: number; y: number; f: number; hh: number; e: HTMLElement };
type More = Gear & { k: Device; at: number; from: number; to: Key; w: SVGElement; plug: Moving };
/** What the brackets of an agent can hold. */
type Held = { x: number; y: number; s: number; o?: number; go?: number };
type Agent = Body & {
  w: number;
  h: number;
  o?: number;
  open?: number;
  first?: number;
  was?: Held;
  l: HTMLElement;
  r: HTMLElement;
};
type Dot = SVGElement & { was?: number; k?: number; to?: number };
type Segment = { y: number; len: number; next: number; hide?: number };
declare global {
  interface Element {
    // the browser makes text of a number by itself
    setAttribute(name: string, value: string | number): void;
  }
}

const C = (n: number) => `var(--c${n})`,
  SH: Record<Key, [color: number, drawing: (c: string) => string]> = {
    pulse: [1, (c) => `<circle cx="50" cy="50" r="50" fill="${c}"/>`],
    weight: [2, (c) => `<rect width="100" height="100" rx="13" fill="${c}"/>`],
    fast: [
      3,
      (c) =>
        `<circle cx="50" cy="50" r="39" fill="none" stroke="${c}" stroke-width="22" opacity=".38"/><circle cx="50" cy="50" r="39" fill="none" stroke="${c}" stroke-width="22" stroke-dasharray="163.4 245" transform="rotate(-90 50 50)"/>`,
    ],
    walk: [3, (c) => `<rect y="24" width="100" height="52" rx="26" fill="${c}"/>`],
    steps: [1, (c) => `<path d="M0 100V67H33V33H67V0H100V100Z" fill="${c}"/>`],
    sleep: [4, (c) => `<path d="M4 100V48A46 46 0 0 1 96 48V100Z" fill="${c}"/>`],
    dist: [2, (c) => `<path d="M22 0H100L78 100H0Z" fill="${c}"/>`],
    // something you add yourself
    mood: [
      2,
      (c) =>
        `<circle cx="50" cy="50" r="48" fill="${c}"/><path class="blink" d="M34 36V44M66 36V44" fill="none" stroke="var(--on)" stroke-width="7" stroke-linecap="round"/><path d="M28 60Q50 82 72 60" fill="none" stroke="var(--on)" stroke-width="7" stroke-linecap="round"/>`,
    ],
  };
const ln = 'fill="none" stroke="var(--on)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
const DR: Record<Key, (c: string) => string> = {
  mood: SH.mood[1],
  pulse: (c) =>
    `<g class="beat"><path d="M50 92C18 66 3 49 3 30A25 25 0 0 1 50 20A25 25 0 0 1 97 30C97 49 82 66 50 92Z" fill="${c}"/><path class="trace" pathLength="100" d="M14 46H34L43 28L55 64L63 46H86" ${ln}/></g>`,
  weight: (c) =>
    `<rect x="4" y="8" width="92" height="86" rx="16" fill="${c}"/><path d="M26 46A24 24 0 0 1 74 46Z" ${ln}/><path class="needle" d="M50 45V27" ${ln}/>`,
  fast: (c) =>
    `<circle cx="50" cy="50" r="47" fill="${c}"/><path class="hour" d="M50 50L65 59" ${ln}/><path class="minute" d="M50 50V18" ${ln}/>`,
  walk: (c) =>
    `<g class="tap"><path d="M6 26Q18 36 34 22L62 50Q92 54 96 74H6Z" fill="${c}"/><path d="M6 82H96" ${ln.replace("var(--on)", c)}/><path d="M43 40L51 32M53 50L61 42" ${ln}/></g>`,
  steps: (c) =>
    `<g fill="${c}"><g class="fa"><ellipse cx="29" cy="50" rx="17" ry="25"/><ellipse cx="27" cy="87" rx="12" ry="11"/></g><g class="fb"><ellipse cx="71" cy="24" rx="17" ry="24"/><ellipse cx="73" cy="61" rx="12" ry="11"/></g></g>`,
  sleep: (c) => `<path class="rock" d="M62 4A47 47 0 1 0 96 66A40 40 0 0 1 62 4Z" fill="${c}"/>`,
  dist: (c) =>
    `<g class="hop"><path d="M50 74C30 50 22 41 22 28A28 28 0 0 1 78 28C78 41 70 50 50 74Z" fill="${c}"/><circle cx="50" cy="28" r="10" fill="var(--on)"/></g><path class="road" d="M8 92H92" fill="none" stroke="${c}" stroke-width="7" stroke-dasharray="14 12"/>`,
};
const ph = '<rect x="17" y="2" width="30" height="60" rx="6" fill="currentColor"/>',
  SD: Record<Device, string> = {
    watch:
      '<path d="M22 0H42L45 16H19ZM19 48H45L42 64H22Z" fill="currentColor"/><rect x="12" y="13" width="40" height="38" rx="10" fill="currentColor"/><path d="M19 33H27L31 24L36 40L39 33H45" fill="none" stroke="var(--bg)" stroke-width="3"/>',
    scale:
      '<rect x="4" y="10" width="56" height="46" rx="9" fill="currentColor"/><path d="M20 32A12 12 0 0 1 44 32Z" fill="var(--bg)"/>',
    ring: '<circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" stroke-width="12"/><path d="M23 52.5L23.1 52.5M32 55H32.1M41 52.5L41.1 52.5" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>',
    scale_app:
      '<rect x="0" y="16" width="46" height="42" rx="8" fill="currentColor"/><path d="M9 35A11 11 0 0 1 31 35Z" fill="var(--bg)"/><rect x="35" y="4" width="27" height="50" rx="7" fill="currentColor" stroke="var(--bg)" stroke-width="4"/><path d="M42 24L47 30L55 19" fill="none" stroke="var(--bg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    fast: ph + '<circle cx="32" cy="30" r="9" fill="none" stroke="var(--bg)" stroke-width="4"/>',
    work: ph + '<path d="M24 24V38M40 24V38M24 31H40" stroke="var(--bg)" stroke-width="4"/>',
  };
/* where the data goes at the end: your apps, your doctor, the community */
const GO = [
  ph + '<path d="M24 38V32M32 38V22M40 38V28" stroke="var(--bg)" stroke-width="5"/>',
  '<rect x="10" y="8" width="44" height="54" rx="6" fill="currentColor"/><rect x="22" y="2" width="20" height="12" rx="4" fill="currentColor" stroke="var(--bg)" stroke-width="3"/><path d="M32 22V46M20 34H44" stroke="var(--c1)" stroke-width="8"/>',
  '<circle cx="21" cy="20" r="9" fill="currentColor"/><path d="M4 54V48A17 17 0 0 1 38 48V54Z" fill="currentColor"/><circle cx="45" cy="25" r="7" fill="currentColor"/><path d="M42 54V46Q42 40 39 36A13 13 0 0 1 60 48V54Z" fill="currentColor"/>',
];
/* the doctor who gets a prepared visitor, and the way each value went lately */
const DOCTOR = `<svg viewBox="0 0 220 320"><g ${`fill="none" stroke="var(--on)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`}>
<path d="M8 318V216Q10 164 70 150H150Q210 164 212 216V318Z" fill="var(--sheet)"/>
<path d="M78 149L110 226L142 149Z" fill="var(--c3)"/><rect x="92" y="122" width="36" height="42" rx="16" fill="var(--c2)" stroke="none"/>
<path d="M78 149L66 188L86 194L110 230V318M142 149L154 188L134 194L110 230"/>
<g class="nod"><circle cx="110" cy="82" r="56" fill="var(--c2)" stroke="none"/><path d="M56 68Q110 34 164 68" stroke-width="8"/><circle cx="110" cy="42" r="16" fill="var(--sheet)"/><circle cx="110" cy="42" r="3"/>
<circle cx="87" cy="90" r="16"/><circle cx="133" cy="90" r="16"/><path d="M103 88Q110 83 117 88M90 118Q110 134 130 118"/><path class="wink" d="M87 87V93M133 87V93" stroke-width="7"/></g>
<path d="M72 152C58 208 80 228 80 258M148 152C162 204 146 222 146 240M146 240Q136 246 136 260M146 240Q156 246 156 260" stroke-width="7"/><circle cx="80" cy="270" r="13" fill="var(--c4)"/>
<path d="M177 218H189V230H201V242H189V254H177V242H165V230H177Z" fill="var(--c1)" stroke="none"/></g></svg>`,
  TREND: Partial<Record<Key, number[]>> = {
    weight: [9, 8, 8.4, 6.6, 5.8, 4, 3],
    fast: [2, 5, 4, 6, 6, 8, 8],
    walk: [3, 2, 5, 4, 7, 6, 8],
    dist: [2, 4, 3, 6, 5, 7, 9],
    pulse: [8, 7, 7.5, 6, 5, 5.4, 4],
    sleep: [3, 5, 4, 5, 7, 6, 8],
    steps: [2, 3, 6, 5, 6, 9, 8],
  };
const KEYS: Key[] = ["weight", "fast", "walk", "dist", "pulse", "sleep", "steps", "mood"],
  // the two pieces that show what goes to a cloud model
  TWO = ["weight", "sleep"] as const,
  OWN: Partial<Record<Key, Source>> = {
    weight: "scale",
    fast: "fast",
    walk: "work",
    dist: "work",
    pulse: "watch",
    sleep: "watch",
    steps: "watch",
  },
  NAME: Record<Key, string> = {
    weight: "weight",
    fast: "fasting",
    walk: "walk",
    dist: "distance",
    pulse: "pulse",
    sleep: "sleep",
    steps: "steps",
    mood: "mood",
  },
  SRC: Source[] = ["watch", "scale", "fast", "work"],
  // more devices that plug in after the watch: where, when, and which piece they keep up to date
  MORE = [
    { k: "ring", at: 0.5, from: 0.46, to: "sleep" },
    { k: "scale_app", at: 0.85, from: 0.58, to: "weight" },
  ] as More[];
const [HERO, OWNS, EVERY, ONE, SYNC, SHEET, ADD, DASH, SKILL, DEV, THEME, EXT, APPS, YOURS, CLOUD, LOCAL, COMM, BUILD, END] =
    Array(19).keys(),
  N = 19;
const LEN = [1, 1.15, 1.05, 1.05, 1.7, 1.5, 1.2, 1.25, 1.6, 1.35, 1.1, 1.35, 1.1, 1.5, 1.2, 1, 1.1, 1.4, 1.5];
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!,
  stage = $("#stage"),
  things = $("#things"),
  wires = $("#wires"),
  B = document.body,
  story = $("#story");
const mk = (c: string, x?: string) => {
  const e = document.createElement("div");
  e.className = c;
  if (x != null) e.innerHTML = x;
  things.append(e);
  return e;
};
const draw = (parent: Element, name: string, set: Record<string, string | number>) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const k in set) e.setAttribute(k, set[k]);
  parent.append(e);
  return e;
};
const wire = (c: string) => {
  const w = document.createElementNS("http://www.w3.org/2000/svg", "path");
  for (const [a, v] of [
    ["fill", "none"],
    ["stroke", c],
    ["stroke-linecap", "round"],
  ])
    w.setAttribute(a, v);
  wires.append(w);
  return w;
};
const still = matchMedia("(prefers-reduced-motion:reduce)"),
  cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  sm = (v: number) => {
    v = cl(v);
    return v * v * (3 - 2 * v);
  },
  mix = (a: number, b: number, k: number) => a + (b - a) * k;
const t: Record<string, string> = JSON.parse($("#labels").textContent!),
  rtl = document.documentElement.dir === "rtl",
  scenes = [...document.querySelectorAll<HTMLElement>(".scene")],
  pal = "garden",
  el: string = "draw";
let W: number,
  H: number,
  V: Box,
  VS: Box[] = [],
  phone: boolean,
  cur = -1,
  P = {} as Record<Key, Piece>,
  G = {} as Record<"weight" | "sleep", Piece>,
  S = {} as Record<Source, Gear>,
  A: Agent[] = [],
  SEG: Segment[] = [],
  tray: { e: HTMLElement; b: number; vb: number },
  plug: Moving & { w: SVGElement; ax?: number },
  addon: Moving,
  cloud: { e: HTMLElement },
  model: { e: HTMLElement },
  slot: HTMLElement,
  goal: HTMLElement,
  over: SVGElement,
  DOTS: Dot[],
  RINGS: SVGElement[][],
  PEOPLE: SVGElement[],
  ENDS: { e: HTMLElement; hit?: number }[],
  LINES: SVGElement[],
  TABS: SVGElement[],
  chart: {
    doctor: HTMLElement;
    clip: HTMLElement;
    hand: HTMLElement;
    cross: SVGElement;
    beat: SVGElement[];
    rows: [line: SVGElement, dot: SVGElement][];
  };
const body = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0 });
function build() {
  const val: Record<Key, string> = {
      pulse: "61",
      weight: "82.4 " + t.kg,
      fast: "16 " + t.h,
      walk: "30 " + t.min,
      steps: "6214",
      sleep: "7 " + t.h,
      dist: "4.2 " + t.km,
      mood: "",
    },
    sn: Record<Source, string> = { watch: t.wearable, scale: t.smart_device, fast: t.fasting_app, work: t.workout_app };
  tray = { e: mk("abs", `<i>${t.place}</i><span class="home"></span>`), b: 0, vb: 0 };
  tray.e.id = "tray";
  slot = mk("abs");
  slot.id = "slot";
  goal = mk("abs", `<i>${t.place}</i>`);
  goal.id = "goal";
  cloud = {
    e: mk(
      "abs",
      `<svg viewBox="0 0 300 170"><path d="M70 165A62 62 0 0 1 62 42A78 78 0 0 1 205 34A66 66 0 0 1 232 165Z" fill="var(--cloud)"/></svg><em>${t.cloud_model}</em>`,
    ),
  };
  cloud.e.id = "cloud";
  SRC.forEach((k) => {
    S[k] = {
      ...{ x: 0, y: 0, f: 0, hh: 0 },
      e: mk("abs src " + k, `<svg viewBox="0 0 64 64">${SD[k]}</svg><span>${sn[k]}</span>`),
    };
  });
  const piece = (k: Key, ghost = false) => {
    const [n, f] = SH[k],
      o: Piece = {
        ...body(0, 0),
        lw: 0,
        k,
        s: 1,
        e: mk(
          "abs sh",
          `<svg class="gs" viewBox="0 0 100 100">${f(C(n))}</svg><svg class="gd" viewBox="0 0 100 100">${DR[k](C(n))}</svg><b><u>${val[k]}</u></b>`,
        ),
        c: mk("abs cap", `${t[NAME[k]]}<span>${val[k]}</span>`),
        cut: 0,
        fresh: true,
      };
    o.e.dataset.k = k;
    if (ghost) o.c.style.opacity = "0";
    else o.w = wire("var(--ink)");
    return o;
  };
  KEYS.forEach((k) => (P[k] = piece(k)));
  TWO.forEach((k) => (G[k] = piece(k, true)));
  plug = { ...body(0, 0), e: mk("abs plug", t.adapter), w: wire("var(--c2)") };
  MORE.forEach((o) => {
    o.w = wire("var(--c2)");
    o.e = mk("abs src", `<svg viewBox="0 0 64 64">${SD[o.k]}</svg><span>${t[o.k]}</span>`);
    o.plug = { ...body(0, 0), e: mk("abs plug more", t.adapter) };
  });
  addon = { ...body(0, 0), e: mk("abs", t.addon) };
  addon.e.id = "addon";
  model = { e: mk("abs", t.local_model) };
  model.e.id = "model";
  // the chart for the doctor
  const doctor = mk("abs", DOCTOR),
    clip = mk("abs", "<i></i>"),
    hand = mk("abs", "<i></i><i></i><i></i>");
  doctor.id = "doctor";
  clip.id = "clip";
  hand.id = "hand";
  // people with what they bring, data on its way, and what an addon puts around the data
  over = draw(stage, "svg", { id: "over" });
  PEOPLE = KEYS.map(() => draw(wires, "path", { fill: "var(--ink)" }));
  RINGS = KEYS.map(() =>
    [0.25, 1].map((o) => draw(over, "circle", { fill: "none", stroke: "var(--c4)", opacity: o, pathLength: 100 })),
  );
  ENDS = GO.map((x) => ({ e: mk("abs src", `<svg viewBox="0 0 64 64">${x}</svg>`) }));
  LINES = [...SRC, ...GO].map(() => wire("var(--ink)"));
  TABS = [...SRC, ...GO].map((_, n) => draw(over, "rect", { rx: 3, fill: n < 4 ? "var(--c2)" : "var(--c4)" }));
  DOTS = [0, 1, 2].map(() => draw(over, "circle", { fill: "var(--c2)", opacity: 0 }));
  const pen = { fill: "none", stroke: "var(--on)", "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 100 };
  chart = {
    doctor,
    clip,
    hand,
    cross: draw(over, "path", { fill: "var(--c1)" }),
    beat: [0.25, 1].map((o) => draw(over, "path", { ...pen, stroke: "var(--c1)", opacity: o })),
    rows: KEYS.slice(0, 7).map((k) => [
      draw(over, "path", pen),
      draw(over, "circle", { fill: C(SH[k][0]), stroke: "var(--on)" }),
    ]),
  };
  A = [0, 1, 2].map(() => ({ ...body(0, 0), w: 26, h: 30, l: mk("abs br l"), r: mk("abs br r") }));
  size();
}
/* ---- on a phone the heading stays with the drawing and the long text scrolls over it ---- */
const MOVES: Record<number, number> = {
    [HERO]: 2,
    [SYNC]: 1,
    [ADD]: 1,
    [DASH]: 0,
    [SKILL]: 0,
    [DEV]: 0,
    [APPS]: 1,
    [YOURS]: 1,
    [CLOUD]: 1,
    [COMM]: 1,
    [BUILD]: 1,
  },
  whole = scenes.map((e) => [...e.children]);
let split = false;
function arrange() {
  if (split === phone) return;
  split = phone;
  document.querySelectorAll(".moved").forEach((e) => e.remove());
  scenes.forEach((e, i) => {
    e.replaceChildren(...whole[i]);
    if (!phone || !(i in MOVES)) return;
    const text = whole[i].slice(MOVES[i]),
      group = document.createElement("div");
    // the name of a part is needed in both places: with the drawing and above its text
    text.forEach((x) => {
      const name = x.matches(".li") && x.firstElementChild;
      if (!name) return;
      const copy = document.createElement("p");
      copy.className = "li";
      copy.setAttribute("aria-hidden", "true");
      copy.append(name.cloneNode(true));
      e.append(copy);
    });
    group.append(...text);
    const next = e.nextElementSibling;
    if (next && next.matches(".prose")) {
      group.className = next.firstElementChild!.matches(".big") ? "group big moved" : "group moved";
      next.prepend(group);
    } else {
      const card = document.createElement("section");
      card.className = "prose card moved";
      card.dataset.after = String(i);
      group.className = "group";
      card.append(group);
      e.after(card);
    }
  });
}
/* ---- one long page: scenes and text take turns ---- */
function size() {
  W = stage.clientWidth;
  H = stage.clientHeight;
  phone = W < 820;
  arrange();
  const wide = { x: rtl ? W * 0.04 : W * 0.45, y: H * 0.04, w: W * 0.51, h: H * 0.91 };
  // text that is too long for its place gets a little smaller; on a phone only headings do
  scenes.forEach((e, i) => {
    const room = H * (phone ? (i === OWNS || i === EVERY ? 0.44 : 0.58) : 0.92);
    let g = 1;
    const set = () => {
      e.style.setProperty("--f", String(Math.max(0.66, g)));
      e.style.setProperty("--g", String(phone ? 1 : Math.max(0.8, 0.35 + g * 0.65)));
    };
    set();
    while (g > 0.62 && (e.offsetHeight > room || e.scrollWidth > e.clientWidth + 1)) {
      g -= 0.04;
      set();
    }
    // on a phone the drawing gets all the room under its heading
    const top = 14 + e.offsetHeight + 18;
    VS[i] = phone ? { x: 14, y: top, w: W - 28, h: H - top - 26 } : wide;
  });
  V = VS[Math.max(0, cur)];
  let y = 0;
  SEG = [];
  const pr: Record<string, HTMLElement> = {};
  document.querySelectorAll<HTMLElement>(".prose").forEach((e) => (pr[e.dataset.after!] = e));
  for (let i = 0; i < N; i++) {
    const len = LEN[i] * H * (phone ? 0.7 : 0.95),
      s: Segment = { y, len, next: 0 };
    SEG.push(s);
    y += len;
    if (pr[i]) {
      pr[i].style.top = y + H + "px";
      s.hide = y + H;
      y += H + pr[i].offsetHeight - H * (phone ? 0.55 : 0.35);
      s.next = y;
    } else s.next = y;
  }
  story.style.height = y + H + "px";
  for (const o of [...Object.values(P), ...Object.values(G), ...A, plug, addon, ...MORE.map((m) => m.plug)]) o.fresh = true;
  for (const o of [...Object.values(S), ...MORE]) o.hh = o.e.offsetHeight / 2;
  for (const o of [...Object.values(P), ...Object.values(G)]) {
    const u = o.e.querySelector("u")!;
    u.style.fontSize = "";
    const m = ({ fast: 52, dist: 66, sleep: 76, steps: 58 } as Partial<Record<Key, number>>)[o.k] || 88;
    if (u.offsetWidth > m) u.style.fontSize = Math.floor((m / u.offsetWidth) * 100) + "%";
  }
  // the name has to fit on the narrow drawing at the end
  if (phone) {
    const name = tray.e.firstChild as HTMLElement,
      was = B.classList.contains("finale");
    B.classList.add("finale");
    name.style.fontSize = "";
    B.style.setProperty(
      "--name",
      Math.min(14, (14 * (V.w * 0.46 - 24)) / (name.offsetWidth * (14 / parseFloat(getComputedStyle(name).fontSize)))) + "px",
    );
    B.classList.toggle("finale", was);
  }
  measure();
}
const measure = () => KEYS.forEach((k) => (P[k].lw = P[k].c.offsetWidth));
function progress() {
  const y = scrollY - story.offsetTop;
  let i = 0;
  while (i < N - 1 && y >= SEG[i].next) i++;
  const s = SEG[i],
    l = (y - s.y) / s.len;
  if (s.hide && y > s.hide) return i + 1;
  return i + cl(l, 0, 0.985);
}
let sp: number | null = null,
  t0 = 0;
// the scene follows the scroll softly, so a mouse wheel does not make it jump
const soft = (p: number, dt: number) =>
  (sp = still.matches || sp === null || Math.abs(p - sp) > 2.5 ? p : sp + (p - sp) * (1 - Math.exp(-dt * 9)));
const intro = (n: number) => (still.matches ? 1 : sm((NOW - t0 - 250 - n * 130) / 650));
const toStep = (p: number) => SEG[Math.floor(p)].y + (p % 1) * SEG[Math.floor(p)].len;
/* ---- layouts: where a piece is at rest in every scene ---- */
const FIG: Record<Key, [x: number, y: number, size: number, rotation?: number]> = {
    fast: [0, -2.3, 1.12],
    pulse: [0, -0.92, 1.62],
    weight: [0, 0.66, 1.4],
    sleep: [-1.38, -0.72, 1],
    dist: [1.38, -0.72, 1.12],
    walk: [-0.74, 2.02, 1.16],
    steps: [0.74, 1.98, 1.12],
    mood: [0, -2.3, 1.12],
  },
  // at the end your own thing is the head, and the clock is on the wrist
  FIG2: typeof FIG = { ...FIG, fast: [-1.5, 0.42, 0.78] };
const HANG = (): Record<string, Point> =>
  phone
    ? {
        watch: [0.2, 0.08],
        scale: [0.76, 0.08],
        fast: [0.13, 0.7],
        work: [0.8, 0.68],
        pulse: [0.07, 0.42],
        sleep: [0.25, 0.45],
        steps: [0.43, 0.33],
        weight: [0.76, 0.42],
        fast_: [0.33, 0.87],
        walk: [0.58, 0.87],
        dist: [0.9, 0.86],
        mood: [1.4, 0.5],
      }
    : {
        watch: [0.2, 0.08],
        scale: [0.74, 0.08],
        fast: [0.13, 0.68],
        work: [0.74, 0.69],
        pulse: [0.07, 0.36],
        sleep: [0.24, 0.44],
        steps: [0.41, 0.34],
        weight: [0.74, 0.39],
        fast_: [0.3, 0.87],
        walk: [0.56, 0.87],
        dist: [0.9, 0.84],
        mood: [1.4, 0.5],
      };
const at = (q: Point, r = V): Point => [r.x + q[0] * r.w, r.y + q[1] * r.h];
const mr = (a: Quad, b: Quad, k: number) => a.map((v, i) => mix(v, b[i], k)) as Quad,
  PHONE = (): Quad => (phone ? [0.2, 0, 0.6, 1] : [0.23, 0, 0.54, 1]);
function TR(i: number, l: number): Quad {
  if (i <= SYNC) return [0, 0.4, 1, 0.6];
  if (i === SHEET) return [rtl ? 0.36 : 0.02, 0.07, 0.62, 0.92];
  if (i === DEV) return mr(mr([0, 0.12, 1, 0.74], [0.15, 0, 0.7, 1], sm((l - 0.34) / 0.13)), PHONE(), sm((l - 0.6) / 0.13));
  if (i === SKILL) return mr([0, 0.32, 1, 0.68], [0, 0, 1, 1], sm((l - 0.47) / 0.12));
  if (i === EXT) return [0, 0.32, 1, 0.68];
  if (i === APPS) return PHONE();
  if (i === CLOUD) return [0, 0.45, 1, 0.55];
  if (i === LOCAL) return [0, 0.14, 1, 0.76];
  if (i === END) {
    const w = phone ? 0.46 : 0.42,
      h = Math.min(1, (V.w * w * 1.5) / V.h);
    return [(1 - w) / 2, (1 - h) / 2, w, h];
  }
  if (i >= COMM) return phone ? [0.3, 0.38, 0.4, 0.24] : [0.35, 0.39, 0.3, 0.22];
  return [0, 0, 1, 1];
}
const mixBox = (a: Box, b: Box, k: number): Box => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  w: mix(a.w, b.w, k),
  h: mix(a.h, b.h, k),
});
// every scene has its own room for the drawing
const inRoom = <T>(i: number, f: () => T): T => {
  const was = V;
  V = VS[i];
  const q = f();
  V = was;
  return q;
};
const rect = (q: Quad): Box => ({ x: V.x + q[0] * V.w, y: V.y + q[1] * V.h, w: q[2] * V.w, h: q[3] * V.h });
function cell(r: Box, cols: number, rows: number, c: number, w: number, cs = 1, big = 1): Rest {
  const pad = phone ? 6 : 16,
    top = phone ? 30 : 44,
    cw = (r.w - pad * 2) / cols,
    ch = (r.h - top - pad) / rows,
    room = (cw + 4) / Math.max(...KEYS.map((q) => P[q].lw));
  return {
    x: r.x + pad + (c + cs / 2) * cw,
    y: r.y + top + (w + cs / 2) * ch - (phone ? (isDr() && !tight ? 11 : 8) : isDr() ? 18 : 11),
    s: Math.min(cw * cs * 0.74, ch * cs - (phone ? (tight || !isDr() ? 26 : 38) : isDr() ? 58 : 44), phone ? 150 : 210) * big,
    r: 0,
    cap: room > 0.8 ? 1 : 0,
    fit: Math.min(1, room),
    side: 0,
    o: 1,
  };
}
const isDr = () => B.dataset.el === "draw";
let tight = false;
const grid = (k: Key, r: Box) => {
  const n = KEYS.indexOf(k);
  return cell(
    r,
    3,
    3,
    ...(
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [0.5, 1],
        [1.5, 1],
        [0, 2],
        [1, 2],
        [2, 2],
      ] as Point[]
    )[n],
  );
};
type Mosaic = Record<Key, [column: number, row: number, size: number]>;
const MOS: Mosaic = {
    weight: [1, 0, 2],
    fast: [0, 0, 1],
    steps: [3, 0, 1],
    walk: [0, 1, 1],
    dist: [3, 1, 1],
    pulse: [0.5, 2, 1],
    sleep: [1.5, 2, 1],
    mood: [2.5, 2, 1],
  },
  MO2: Mosaic = {
    pulse: [0, 0, 2],
    sleep: [2, 0, 1],
    mood: [3, 0, 1],
    fast: [2, 1, 1],
    steps: [3, 1, 1],
    weight: [0.5, 2, 1],
    walk: [1.5, 2, 1],
    dist: [2.5, 2, 1],
  };
const mos = (k: Key, r: Box, m: Mosaic) => cell(r, 4, 3, ...m[k]);
const blend = (a: Rest, b: Rest, k: number): Rest => {
  if (k <= 0) return { ...a };
  if (k >= 1) return { ...b };
  const o = { ...a };
  for (const q of Object.keys(a) as (keyof Rest)[]) o[q] = mix(a[q], b[q], k);
  return o;
};
const rest = (k: Key, i: number, l: number): Rest => inRoom(i, () => ({ fit: 1, ...restIn(k, i, l) }));
function restIn(k: Key, i: number, l: number): Omit<Rest, "fit"> & { fit?: number } {
  const n = KEYS.indexOf(k),
    b = phone ? Math.min(50, V.h * 0.155) : Math.min(92, V.w * 0.15),
    R = rect(TR(i, l)),
    z = { r: 0, cap: 1, side: 0, o: n > 6 && i < ADD ? 0 : 1 };
  if (i === HERO || i >= BUILD) {
    // at the end the body is inside the one place
    const q = i === END ? { x: R.x, y: R.y + R.h * 0.07, w: R.w, h: R.h * 0.9 } : V,
      u = Math.min((q.h * 0.96) / 5.75, q.w / 4.9),
      f = (i === HERO ? FIG : FIG2)[k];
    return {
      x: q.x + q.w * 0.5 + f[0] * u,
      y: q.y + q.h / 2 + (f[1] + 0.2) * u,
      s: f[2] * u,
      r: f[3] || 0,
      cap: 0,
      side: 0,
      o: n > 6 && i === HERO ? 0 : 1,
    };
  }
  if (i <= EVERY) {
    const h = HANG(),
      [x, y] = at(h[k + "_"] || h[k]);
    return { x, y, s: b, ...z };
  }
  if (i === ONE || i === SYNC) {
    if (n > 6) return { x: V.x + V.w * 1.4, y: V.y + V.h * 0.5, s: b, ...z };
    if (i === ONE && n > 3) {
      const [x, y] = at([0.42 + (n - 4) * 0.24, phone ? 0.14 : 0.145]);
      return { x, y, s: b, ...z };
    }
    return { ...cell(R, 4, 2, (n % 4) + (n > 3 ? 0.5 : 0), n >> 2), o: z.o };
  }
  if (i === SHEET) {
    const head = R.h * 0.14,
      ch = (R.h - head - 8) / 7,
      s = Math.min(ch * 0.74, phone ? 40 : 64),
      d = rtl ? -1 : 1;
    return {
      x: (rtl ? R.x + R.w : R.x) + d * ((phone ? 12 : 24) + s / 2),
      y: R.y + head + (Math.min(n, 6) + 0.5) * ch,
      s,
      r: 0,
      cap: n > 6 ? 0 : 1,
      side: d,
      o: z.o,
    };
  }
  if (i === ADD) {
    const g = grid(k, R);
    if (n < 7) return g;
    const f = sm((l - 0.4) / 0.3);
    return { ...blend({ ...g, x: V.x + V.w * (phone ? 0.9 : 1.15), y: V.y - V.h * 0.16 }, g, f), o: sm((l - 0.36) / 0.08) };
  }
  if (i === DASH) return blend(grid(k, R), mos(k, R, MOS), sm((l - 0.34 - n * 0.028) / 0.15));
  if (i === SKILL) return { ...grid(k, R), o: n < 4 || n > 6 ? 1 - 0.8 * sm((l - 0.6) / 0.12) * (1 - sm((l - 0.94) / 0.05)) : 1 };
  if (i === APPS) {
    const g = grid(k, R),
      m =
        k === "weight"
          ? { ...cell({ ...R, h: R.h * 0.54 }, 1, 1, 0, 0) }
          : cell({ ...R, y: R.y + R.h * 0.46, h: R.h * 0.54 }, 4, 2, ((n - 1) % 4) + (n > 4 ? 0.5 : 0), (n - 1) >> 2);
    return blend(g, m, sm((l - 0.36) / 0.2));
  }
  if (i === YOURS)
    return l < 0.55
      ? blend(grid(k, R), mos(k, R, MO2), sm((l - 0.28 - n * 0.022) / 0.11))
      : blend(mos(k, R, MO2), mos(k, R, MOS), sm((l - 0.56 - n * 0.026) / 0.12));
  if (i === CLOUD) return cell(R, 4, 2, n % 4, n >> 2);
  if (i === COMM) {
    const a = (n / 8) * 6.283 + (still.matches ? 0 : NOW / 9000),
      rx = V.w * (phone ? 0.41 : 0.4),
      ry = V.h * (phone ? 0.35 : 0.36);
    return {
      x: V.x + V.w / 2 + Math.cos(a) * rx,
      y: V.y + V.h * 0.54 + Math.sin(a) * ry,
      s: b * 1.05,
      r: 0,
      cap: 0,
      side: 0,
      o: 1,
    };
  }
  return grid(k, R);
}
let NOW = 0,
  wash: Animation;
const GOAL: Quad = [0.33, 0.54, 0.32, 0.2];
const PULL: Key[] = ["weight", "fast", "walk"],
  hop = (n: number) => 0.06 + n * 0.085;
function target(k: Key, i: number, l: number) {
  const n = KEYS.indexOf(k);
  let d = n * 0.018,
    span = 0.3;
  if (i === ONE) d = 0.05 + n * 0.03;
  // in their places before the sync starts
  if (i === SKILL) {
    d = n * 0.008;
    span = 0.17;
  }
  if (i === SYNC) d = n > 3 ? 0.235 + (n - 4) * 0.08 : 0;
  if (i === BUILD) {
    d = hop(n);
    span = 0.13;
  }
  let q = i ? blend(rest(k, i - 1, 1), rest(k, i, l), sm((l - d) / span)) : rest(k, 0, l);
  if (i === SYNC && n > 3 && n < 7) {
    const f = cl((l - d) / 0.3),
      a = rest(k, ONE, 1),
      b = rest(k, SYNC, 1),
      m = { ...a, x: plug.ax || V.x + V.w * 0.13, y: V.y + V.h * 0.4, s: a.s * 0.5, cap: 0 };
    q = f < 0.5 ? blend(a, m, sm(f * 2)) : blend(m, b, sm(f * 2 - 1));
  }
  if (i === HERO) {
    const f = intro(n),
      h = HANG(),
      a = at(h[k + "_"] || h[k]);
    if (f < 1) {
      q.x = mix(phone ? a[0] : a[0] + (a[0] - V.x - V.w / 2) * 0.3, q.x, f);
      q.y = mix(q.y - H * 0.3, q.y, f);
      q.o *= cl(f * 3);
    }
  }
  const c = at(phone ? [0.58, 0.58] : [0.5, 0.55]);
  if (i === OWNS && k === "weight" && l > 0.42 && l < 0.8) {
    const f = 0.95 * sm((l - 0.42) / 0.32);
    q.x = mix(q.x, c[0], f * 0.9);
    q.y = mix(q.y, c[1], f);
  }
  if (((i === EVERY && l > 0.08) || (i === ONE && l < 0.05 + n * 0.03)) && PULL.includes(k)) {
    const u = (l - 0.12 - PULL.indexOf(k) * 0.05) / 0.72,
      // pulled in, slips back, pulled again
      f = i === ONE || still.matches ? 1 : sm(u / 0.35) - 0.7 * sm((u - 0.42) / 0.12) + 0.7 * sm((u - 0.62) / 0.3),
      g = at(({ weight: [0.71, 0.51], fast: [0.34, 0.8], walk: [0.56, 0.83] } as Record<Key, Point>)[k]),
      h = rest(k, EVERY, 1);
    q.x = mix(h.x, g[0], f);
    q.y = mix(h.y, g[1], f);
    if (f > 0.85 && !still.matches) {
      q.x += Math.sin(NOW / 23 + n) * 2.5;
      q.y += Math.cos(NOW / 19 + n) * 2.5;
    }
  }
  if (!still.matches && (i === HERO || i === END || (i === BUILD && l > 0.9)))
    q.y -= Math.sin(NOW / 1000) * (2.6 - FIG[k][1]) * 1.3;
  if (!still.matches && i > 0 && i < ONE) q.y += Math.sin(NOW / 900 + n * 1.7) * 4;
  return q;
}
// the whole idea in one picture: devices and apps on one side, what you get on the other
const finale = (n: number, R: Box): Point => {
  const left = n < 4 !== rtl;
  return [V.x + V.w * (left ? 0.09 : 0.91), R.y + R.h * (n < 4 ? 0.11 + n * 0.26 : 0.18 + (n - 4) * 0.32)];
};
const syncing = (l: number) => sm(l / 0.14) * (1 - sm((l - 0.45) / 0.09));
const cutAt = (k: Key) => {
  const n = KEYS.indexOf(k);
  return n < 4 ? 3.05 + n * 0.03 : 4.215 + (n - 4) * 0.08;
};
function chase(o: Body, x: number, y: number, dt: number, k = 190, c = 15) {
  if (o.fresh || still.matches) {
    o.x = x;
    o.y = y;
    o.vx = o.vy = 0;
    o.fresh = false;
    return;
  }
  for (let n = 0; n < 2; n++) {
    const h = dt / 2;
    o.vx += (k * (x - o.x) - c * o.vx) * h;
    o.vy += (k * (y - o.y) - c * o.vy) * h;
    o.x += o.vx * h;
    o.y += o.vy * h;
  }
}
const put = (e: HTMLElement, x: number, y: number, x2 = "") =>
  (e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${x2}`);
let last = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  NOW = now;
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  let p = soft(progress(), dt);
  if (!t0) t0 = now;
  const i = Math.floor(p);
  let l = p - i;
  // the page can end a little early when the phone browser hides its bar, so the last scene is ready before that
  if (i === END) l = Math.min(1, l * 1.25);
  if (still.matches) {
    l = i === OWNS || i === EVERY ? 0.36 : i === SYNC ? 0.955 : 0.85;
    p = i + l;
  }
  if (i !== cur) {
    scenes.forEach((e, n) => {
      e.classList.toggle("on", n === i);
      e.classList.toggle("up", n < i);
    });
    cur = i;
  }
  // colours and drawings change by themselves in two scenes
  const order = ["garden", "pool", "berry"],
    pi = order.indexOf(pal),
    th = i === THEME && l > 0.42 && l < 0.95,
    want =
      order[(pi + (th ? 2 : i === YOURS && !still.matches ? (l > 0.36 && l < 0.6 ? 1 : l >= 0.6 && l < 0.84 ? 2 : 0) : 0)) % 3],
    we = th ? (el === "shape" ? "draw" : "shape") : el;
  if (B.dataset.pal !== want) {
    const w = $("#wash"),
      old = getComputedStyle(B).backgroundColor;
    B.dataset.pal = want;
    if (!still.matches) {
      B.style.backgroundColor = old;
      w.style.background = getComputedStyle(B).getPropertyValue("--bg");
      const x = V.x + V.w / 2,
        y = V.y + V.h / 2,
        a = w.animate(
          [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(W, H)}px at ${x}px ${y}px)` }],
          { duration: 600, easing: "cubic-bezier(.4,0,.3,1)", fill: "forwards" },
        );
      wash = a;
      a.onfinish = () => {
        if (wash === a) {
          B.style.backgroundColor = "";
          a.cancel();
        }
      };
    }
  }
  if (B.dataset.el !== we) {
    B.dataset.el = we;
    measure();
    if (!still.matches) KEYS.forEach((k, n) => (P[k].pop = now + n * 35));
    for (const o of [...Object.values(S), ...MORE]) o.hh = o.e.offsetHeight / 2;
  }
  tight = phone && isDr() && (i < ADD || [EXT, APPS, CLOUD, DEV].includes(i));
  if (B.classList.contains("tight") !== tight) {
    B.classList.toggle("tight", tight);
    measure();
  }
  // the one place
  const before = Math.max(0, i - 1);
  V = mixBox(VS[before], VS[i], sm(l / 0.3));
  const R = mixBox(
      inRoom(before, () => rect(TR(before, 1))),
      inRoom(i, () => rect(TR(i, l))),
      sm(l / 0.3),
    ),
    show = i < ONE ? 0 : i === ONE ? sm(l / 0.12) : i === BUILD ? 1 - sm(l / 0.12) : i === END ? sm(l / 0.2) : 1;
  tray.e.style.width = R.w + "px";
  tray.e.style.height = R.h + "px";
  tray.e.style.opacity = String(show);
  tray.vb += (-260 * tray.b - 15 * tray.vb) * dt;
  tray.b += tray.vb * dt;
  put(tray.e, R.x, R.y + (1 - show) * 50 + tray.b);
  const ph =
    i === DEV
      ? sm((l - 0.62) / 0.12)
      : i === THEME
        ? 1 - sm(l / 0.2)
        : i === APPS
          ? sm((l - 0.1) / 0.15)
          : i === YOURS
            ? 1 - sm(l / 0.2)
            : 0;
  tray.e.style.borderRadius = mix(phone ? 16 : 22, phone ? 26 : 38, ph) + "px";
  $(".home").style.opacity = String(ph * 0.7);
  const sheet = (i === SHEET && l > 0.1) || (i === ADD && l < 0.1);
  tray.e.style.backgroundColor = sheet ? "var(--sheet)" : "";
  (tray.e.firstChild as HTMLElement).style.opacity = String(sheet ? 0 : 1);
  // the one place is only a wish at first
  {
    const g = inRoom(EVERY, () => rect(GOAL)),
      q = mixBox(g, R, i === ONE ? sm(l / 0.22) : 0);
    goal.style.opacity = String(i === EVERY ? sm((l - 0.02) / 0.1) : i === ONE ? 1 - sm((l - 0.1) / 0.12) : 0);
    goal.style.width = q.w + "px";
    goal.style.height = q.h + "px";
    put(goal, q.x, q.y);
  }
  // an empty place, waiting for your own thing
  {
    const g = inRoom(ADD, () => grid("mood", rect(TR(ADD, 1)))),
      o = i === ADD ? sm((l - 0.2) / 0.12) * (1 - sm((l - 0.66) / 0.08)) : 0;
    slot.style.opacity = String(o);
    slot.style.width = slot.style.height = g.s + "px";
    put(slot, g.x - g.s / 2, g.y - g.s / 2);
  }
  // sources
  const h = HANG(),
    ce = [V.x + V.w / 2, V.y + V.h / 2];
  for (const s of SRC) {
    const q = at(h[s]),
      // on a phone they fade where they are, so they do not cross the heading
      far = phone && i >= ONE ? 1.1 : 1.9,
      out = [ce[0] + (q[0] - ce[0]) * far, ce[1] + (q[1] - ce[1]) * far - (far > 1.5 ? 60 : 0)],
      top = at([0.13, 0.12]);
    let f = i < 1 ? 0 : i === 1 ? sm(l / 0.3) : 1,
      x,
      y;
    if (s === "watch") {
      x = mix(out[0], q[0], f);
      y = mix(out[1], q[1], f);
      if (i >= ONE) {
        const g = i === ONE ? sm((l - 0.05) / 0.3) : 1;
        x = mix(q[0], top[0], g);
        y = mix(q[1], top[1], g);
      }
      if (i > SYNC) {
        f =
          i === SHEET
            ? 1 - sm(l / 0.2)
            : i === SKILL
              ? syncing(l)
              : i === EXT
                ? sm((l - 0.12) / 0.2)
                : i === APPS
                  ? 1 - sm(l / 0.2)
                  : 0;
        y -= (1 - f) * (phone ? 14 : 120);
      }
    } else {
      if (i >= ONE) f = i === ONE ? 1 - sm((l - 0.04) / 0.16) : 0;
      x = mix(out[0], q[0], f);
      y = mix(out[1], q[1], f);
    }
    if (i === END) {
      const n = SRC.indexOf(s);
      f = sm((l - 0.2 - n * 0.05) / 0.16);
      [x, y] = finale(n, R);
      x -= (1 - f) * V.w * 0.2 * (rtl ? -1 : 1);
    }
    const o = S[s];
    o.x = x;
    o.y = y;
    o.f = f;
    o.e.style.opacity = String(f);
    put(o.e, x, y, "translate(-50%,-50%)");
  }
  // data
  for (const k of KEYS) {
    const o = P[k],
      q = target(k, i, l);
    const y0 = o.y;
    chase(o, q.x, q.y, dt);
    if (show > 0.6 && i < BUILD && !still.matches && y0 < R.y && o.y >= R.y && o.vy > 80) tray.vb += cl(o.vy * 0.12, 0, 90);
    o.s = q.s;
    const tilt = cl(o.vx * 0.02, -16, 16),
      st = still.matches ? 0 : cl(Math.abs(o.vy) * 0.0002 - Math.abs(o.vx) * 0.00012, -0.1, 0.16),
      pp = o.pop && now > o.pop ? (now - o.pop) / 420 : 1,
      pk = pp < 1 ? 1 - 0.35 * Math.sin(pp * Math.PI) * (1 - pp) : 1;
    o.e.style.opacity = String(q.o);
    put(
      o.e,
      o.x,
      o.y,
      `rotate(${(q.r + tilt).toFixed(1)}deg) scale(${((q.s / 100) * (1 - st * 0.7) * pk).toFixed(3)},${((q.s / 100) * (1 + st) * pk).toFixed(3)})`,
    );
    const inside = k === "mood" || (p >= cutAt(k) + 0.05 && !(i > COMM || (i === COMM && l > 0.1))),
      col = sheet ? "var(--on)" : inside ? "var(--onplace)" : "var(--ink)",
      dr = B.dataset.el === "draw";
    o.c.style.color = col;
    o.e.style.setProperty("--cap", col);
    o.c.style.opacity = String(q.cap * q.o);
    const as = Math.abs(q.side);
    put(
      o.c,
      o.x + q.side * (q.s / 2 + (phone ? 8 : 18)),
      o.y + (1 - as) * (q.s / 2 + (phone ? (dr && !tight ? 17 : 11) : dr ? 24 : 15) + (o.ring || 0) * q.s * 0.14),
      `translate(${-50 * (1 - q.side)}%,-50%) scale(${q.fit.toFixed(3)})`,
    );
    {
      const n = KEYS.indexOf(k),
        f = i === COMM ? sm((l - 0.12 - n * 0.02) / 0.2) : i === BUILD ? 1 - sm((l - hop(n) + 0.05) / 0.05) : 0,
        u = q.s * f;
      PEOPLE[n].setAttribute(
        "d",
        f < 0.01
          ? ""
          : `M${o.x - u * 0.29} ${o.y - u * 0.86}a${u * 0.29} ${u * 0.29} 0 1 0 ${u * 0.58} 0a${u * 0.29} ${u * 0.29} 0 1 0 ${-u * 0.58} 0M${o.x - u * 0.7} ${o.y + u * 0.62}V${o.y + u * 0.16}a${u * 0.7} ${u * 0.7} 0 0 1 ${u * 1.4} 0V${o.y + u * 0.62}Z`,
      );
    }
    if (!OWN[k]) continue;
    const s = S[OWN[k]],
      cut = p > cutAt(k);
    o.cut = still.matches ? +cut : cl(o.cut + (cut ? dt * 4 : -dt * 6));
    const vis = i > SYNC ? 0 : s.f * (1 - o.cut) * sm((p - 0.98) / 0.2);
    if (vis < 0.02) o.w!.setAttribute("d", "");
    else {
      const e = o.cut,
        ar = i === ONE ? sm((l - 0.05) / 0.3) : i === SYNC ? 1 : 0,
        sy = mix(s.y + s.hh * cl((o.y - s.y) / 90), s.y - s.hh * 0.7, ar),
        ex = mix(o.x, s.x, e),
        ey = mix(
          o.y -
            q.s *
              (({ walk: 0.26, steps: isDr() ? 0.4 : 0.1 } as Partial<Record<Key, number>>)[k] || 0.46) *
              mix(cl((o.y - s.y) / 90), 1, ar),
          sy,
          e,
        ),
        D = Math.hypot(ex - s.x, ey - sy),
        rq = at(h[k + "_"] || h[k]),
        rs = at(h[OWN[k]]),
        rl = Math.hypot(rq[0] - rs[0], rq[1] - rs[1]) - s.hh - V.h * 0.03,
        st = cl((D - rl) / (V.h * 0.13)),
        sag = (1 - st) * 22 - cl(o.vx * 0.06, -34, 34) + Math.sin(now / 30) * e * (1 - e) * 70;
      o.w!.setAttribute(
        "d",
        `M${s.x} ${sy}Q${(s.x + ex) / 2 + sag} ${mix((sy + ey) / 2 + sag * 0.4, Math.min(sy, ey) - (phone ? 4 : 26) - (KEYS.indexOf(k) - 4) * (phone ? 4 : 12), ar)} ${ex} ${ey}`,
      );
      o.w!.setAttribute("stroke-width", (phone ? 3.4 : 5) * (1 - st * 0.62));
      o.w!.style.opacity = String(Math.min(1, s.f * 1.2));
    }
  }
  // the doctor holds the chart
  {
    const on = i === SHEET ? sm((l - 0.12) / 0.15) : i === ADD ? 1 - sm(l / 0.1) : 0,
      come = i === SHEET ? sm((l - 0.36) / 0.22) : i === ADD ? 1 - sm(l / 0.14) : 0,
      d = rtl ? -1 : 1,
      w = Math.min(V.w * 0.47, (V.h * 0.9 * 220) / 320),
      h = (w * 320) / 220,
      edge = rtl ? R.x : R.x + R.w,
      x = edge + d * w * 0.34 + (1 - come) * d * w * 0.8;
    B.classList.toggle("chart", sheet);
    chart.doctor.style.width = w + "px";
    chart.doctor.style.opacity = String(cl(come * 2));
    put(chart.doctor, x - w / 2, R.y + R.h - h + (phone ? 4 : 8));
    chart.clip.style.opacity = String(on);
    put(chart.clip, R.x + R.w / 2, R.y - (1 - on) * 40, `translate(-50%,-50%) scale(${phone ? 0.72 : 1})`);
    const held = i === SHEET ? sm((l - 0.54) / 0.08) : come;
    chart.hand.style.opacity = String(held);
    put(
      chart.hand,
      edge + d * (phone ? 9 : 13) + (1 - held) * d * 20,
      R.y + R.h * 0.72,
      `translate(-50%,-50%) scale(${phone ? 0.72 : 1})`,
    );
    const c = phone ? 5 : 8,
      cx = rtl ? R.x + R.w - (phone ? 26 : 48) : R.x + (phone ? 26 : 48),
      cy = R.y + R.h * 0.085 + (phone ? 2 : 4),
      show = (e: SVGElement, o: number) => (e.style.display = o > 0.01 ? "" : "none");
    show(chart.cross, on);
    chart.cross.setAttribute("opacity", on);
    chart.cross.setAttribute(
      "d",
      `M${cx - c / 2 - c} ${cy - c / 2}h${c}v${-c}h${c}v${c}h${c}v${c}h${-c}v${c}h${-c}v${-c}h${-c}Z`,
    );
    const x0 = cx + d * c * 3.4,
      x1 = (rtl ? R.x : R.x + R.w) - d * (phone ? 14 : 28),
      at2 = (f: number) => mix(x0, x1, f),
      a = phone ? 8 : 15,
      grow = i === SHEET ? sm((l - 0.2) / 0.25) : on;
    chart.beat.forEach((e, n) => {
      show(e, on);
      e.style.opacity = String(on * (n ? 1 : 0.25));
      e.setAttribute(
        "d",
        `M${x0} ${cy}` +
          [0, 0.5]
            .map(
              (q) =>
                `H${at2(q + 0.12)}L${at2(q + 0.16)} ${cy - a * 0.35}L${at2(q + 0.2)} ${cy}H${at2(q + 0.24)}L${at2(q + 0.28)} ${cy - a}L${at2(q + 0.33)} ${cy + a * 0.8}L${at2(q + 0.37)} ${cy}`,
            )
            .join("") +
          `H${x1}`,
      );
      e.setAttribute("stroke-width", phone ? 2.5 : 4);
      e.setAttribute("stroke-dasharray", n && !still.matches ? "30 100" : `${grow * 100} 200`);
      e.setAttribute("stroke-dashoffset", n && !still.matches ? 30 - ((now / 18) % 130) : 0);
    });
    const names = Math.max(...KEYS.slice(0, 7).map((k) => P[k].lw));
    chart.rows.forEach(([e, dot], n) => {
      const k = KEYS[n],
        o = P[k],
        f = i === SHEET ? sm((l - 0.34 - n * 0.03) / 0.16) : on,
        from = o.x + d * (o.s / 2 + (phone ? 8 : 18) + names + (phone ? 8 : 26)),
        room = (x1 - from) * d - (phone ? 4 : 8),
        z = Math.min(o.s * 0.62, phone ? 22 : 40),
        p = TREND[k]!.map((v, m) => [from + (d * room * m) / 6, o.y + z / 2 - (v / 10) * z]),
        ok = room > 26 ? f : 0;
      show(e, ok);
      show(dot, ok > 0.95 ? 1 : 0);
      e.setAttribute("d", "M" + p.map((q) => q.join(" ")).join("L"));
      e.setAttribute("stroke-width", phone ? 2.5 : 4);
      e.setAttribute("stroke-dasharray", `${ok * 100} 200`);
      dot.setAttribute("cx", p[6][0]);
      dot.setAttribute("cy", p[6][1]);
      dot.setAttribute("r", phone ? 4 : 7);
      dot.setAttribute("stroke-width", phone ? 2 : 3);
    });
  }
  // adapter and addon
  {
    const on =
        i === SYNC
          ? sm((l - 0.02) / 0.2)
          : i === SHEET
            ? 1 - sm(l / 0.18)
            : i === SKILL
              ? syncing(l)
              : i === EXT
                ? sm((l - 0.2) / 0.2)
                : i === APPS
                  ? 1 - sm(l / 0.18)
                  : 0,
      out = i === SHEET || i === APPS || (i === SKILL && l > 0.3),
      ex = i === EXT || i === APPS || i === SKILL,
      ty = V.y + V.h * (ex ? 0.32 : 0.4),
      yy = ty - plug.e.offsetHeight / 2,
      x = V.x + Math.max(V.w * 0.13, plug.e.offsetWidth / 2 + 8);
    chase(plug, out ? x : mix(x + V.w * 0.4, x, on), out ? yy : mix(yy - V.h * 0.5, yy, on), dt, 260, 20);
    plug.e.style.opacity = String(on);
    put(plug.e, plug.x, plug.y, `translate(-50%,-50%) rotate(${((1 - on) * -14).toFixed(1)}deg)`);
    plug.ax = x;
    const s = S.watch;
    plug.w.setAttribute(
      "d",
      on > 0.05 && s.f > 0.1
        ? `M${s.x} ${s.y + s.hh}Q${(s.x + plug.x) / 2 + (1 - on) * 60} ${(s.y + plug.y) / 2} ${plug.x} ${plug.y}`
        : "",
    );
    plug.w.setAttribute("stroke-width", phone ? 6 : 9);
    plug.w.style.opacity = String(on);
    // then more devices come, each with its own adapter
    MORE.forEach((m) => {
      const k = i === SYNC ? sm((l - m.from) / 0.12) : i === SHEET ? 1 - sm(l / 0.18) : 0,
        kp = i === SYNC ? sm((l - m.from - 0.07) / 0.14) : k,
        [mx, my] = at([m.at, 0.12]),
        q = m.plug,
        up = i === SYNC ? V.h * 0.3 : 0;
      m.x = mx;
      m.y = my - (1 - k) * (phone ? 14 : 120);
      m.e.style.opacity = String(k);
      put(m.e, m.x, m.y, "translate(-50%,-50%)");
      chase(q, mx, V.y + V.h * 0.4 - q.e.offsetHeight / 2 - (1 - kp) * up, dt, 260, 20);
      q.e.style.opacity = String(kp);
      put(q.e, q.x, q.y, `translate(-50%,-50%) rotate(${((1 - kp) * 14).toFixed(1)}deg)`);
      m.w.setAttribute("d", kp > 0.05 ? `M${m.x} ${m.y + m.hh}L${q.x} ${Math.max(q.y, m.y + m.hh)}` : "");
      m.w.setAttribute("stroke-width", phone ? 6 : 9);
      m.w.style.opacity = String(kp);
    });
    const o2 = i === EXT ? sm((l - 0.45) / 0.2) : i === APPS ? 1 - sm(l / 0.18) : 0,
      ax = V.x + V.w * 0.78;
    // the adapter brings the data in by itself, one piece after another
    const run = i === SKILL ? l > 0.22 && l < 0.44 : i === EXT ? l > 0.4 : i === SYNC && l > 0.76;
    DOTS.forEach((e, n) => {
      const more = i === SYNC && MORE[n - 1],
        dev = more || s,
        mid = more ? more.plug : plug,
        to = P[more ? more.to : (["pulse", "sleep", "steps"] as Key[])[n]],
        f = (now / 1500 + n / 3) % 1,
        g = f < 0.4 ? f / 0.4 : sm((f - 0.4) / 0.6),
        a = f < 0.4 ? { x: dev.x, y: dev.y + dev.hh } : mid,
        z = f < 0.4 ? mid : to;
      if (run && f < e.was! && !still.matches) to.pop = now;
      e.was = f;
      e.setAttribute("cx", mix(a.x, z.x, g));
      e.setAttribute("cy", mix(a.y, z.y, g));
      e.setAttribute("r", phone ? 5 : 8);
      e.setAttribute("opacity", run && !still.matches ? cl(f * 8) * cl((1 - f) * 8) : 0);
    });
    // the addon adds something new around every piece
    RINGS.forEach((q, n) => {
      const o = P[KEYS[n]],
        f = i === EXT ? sm((l - 0.64 - n * 0.02) / 0.16) : i === APPS ? 1 - sm(l / 0.15) : 0;
      o.ring = f;
      q.forEach((e, m) => {
        e.setAttribute("cx", o.x);
        e.setAttribute("cy", o.y);
        e.setAttribute("r", o.s * 0.62);
        e.setAttribute("stroke-width", phone ? 3.5 : 5);
        e.setAttribute("stroke-dasharray", `${(m ? [80, 60, 90, 45, 70, 55, 65, 95][n] : 100) * f} 200`);
        e.setAttribute("transform", `rotate(-90 ${o.x} ${o.y})`);
        e.style.display = f > 0.01 ? "" : "none";
      });
    });
    chase(addon, ax, mix(yy - V.h * 0.5, yy, i === APPS ? 1 : o2), dt, 260, 20);
    addon.e.style.opacity = String(o2);
    put(addon.e, addon.x, addon.y, `translate(-50%,-50%) rotate(${((1 - o2) * 14).toFixed(1)}deg)`);
  }
  // the end: everything works together, also when nobody scrolls any more
  {
    const f = LINES.map((_, n) => (i === END ? sm((l - (n < 4 ? 0.3 + n * 0.05 : 0.55 + (n - 4) * 0.06)) / 0.16) : 0)),
      size = phone ? 44 : 62,
      ways = LINES.map((_, n) => {
        const [x, y] = finale(n, R),
          side = x < R.x ? -1 : 1,
          edge = side < 0 ? R.x : R.x + R.w,
          y1 = R.y + R.h * (n < 4 ? 0.29 + n * 0.14 : 0.36 + (n - 4) * 0.14);
        return { x, y, x0: x - side * (size / 2 + 5), x1: edge, y1, side };
      }),
      point = (w: (typeof ways)[number], k: number): Point => {
        const m = (w.x0 + w.x1) / 2,
          j = 1 - k;
        return [
          j * j * j * w.x0 + 3 * j * k * m + k * k * k * w.x1,
          j * j * j * w.y + 3 * j * j * k * w.y + 3 * j * k * k * w.y1 + k * k * k * w.y1,
        ];
      };
    document.body.classList.toggle("finale", i === END);
    ways.forEach((w, n) => {
      const m = (w.x0 + w.x1) / 2,
        e = LINES[n],
        tab = TABS[n],
        tw = phone ? 10 : 15,
        th = phone ? 18 : 26;
      e.style.display = tab.style.display = f[n] > 0.01 ? "" : "none";
      if (i !== END) return;
      e.setAttribute("d", `M${w.x0} ${w.y}C${m} ${w.y} ${m} ${w.y1} ${w.x1} ${w.y1}`);
      e.setAttribute("pathLength", 100);
      // drawn in the direction the data goes
      e.setAttribute("stroke-dasharray", n < 4 ? `${f[n] * 100} 200` : `0 ${100 - f[n] * 100} 200`);
      e.setAttribute("stroke-width", phone ? 3 : 4.5);
      tab.setAttribute("width", tw);
      tab.setAttribute("height", th * f[n]);
      tab.setAttribute("x", w.x1 - tw / 2);
      tab.setAttribute("y", w.y1 - (th * f[n]) / 2);
    });
    ENDS.forEach((o, n) => {
      const k = i === END ? sm((l - 0.48 - n * 0.06) / 0.16) : 0,
        w = ways[n + 4],
        b = o.hit && now > o.hit ? cl((now - o.hit) / 380) : 1;
      o.e.style.opacity = String(k);
      put(
        o.e,
        w.x + (1 - k) * V.w * 0.2 * w.side,
        w.y,
        `translate(-50%,-50%) scale(${(1 + 0.22 * Math.sin(b * Math.PI)).toFixed(3)})`,
      );
    });
    if (i === END && !still.matches) {
      const live = cl((l - 0.72) / 0.08);
      DOTS.forEach((e, n) => {
        // in from a device, through the body, out to where it is useful
        const q = now / 2600 + n / 3,
          c = Math.floor(q),
          k = q % 1,
          from = (c * 3 + n) % 4,
          to = 4 + ((c + n) % 3),
          piece = P[(["pulse", "weight", "fast", "walk"] as Key[])[from]],
          a = point(ways[from], 1),
          z = point(ways[to], 1);
        let x, y;
        if (k < 0.34) [x, y] = point(ways[from], sm(k / 0.34));
        else if (k < 0.5) [x, y] = [mix(a[0], piece.x, sm((k - 0.34) / 0.16)), mix(a[1], piece.y, sm((k - 0.34) / 0.16))];
        else if (k < 0.66) [x, y] = [mix(piece.x, z[0], sm((k - 0.5) / 0.16)), mix(piece.y, z[1], sm((k - 0.5) / 0.16))];
        else [x, y] = point(ways[to], 1 - sm((k - 0.66) / 0.34));
        if (live > 0.5 && e.k! < 0.5 && k >= 0.5) piece.pop = now;
        if (live > 0.5 && e.k! > k) ENDS[e.to! - 4].hit = now;
        e.k = k;
        e.to = to;
        e.setAttribute("cx", x);
        e.setAttribute("cy", y);
        e.setAttribute("r", phone ? 6.5 : 9);
        e.setAttribute("fill", k < 0.5 ? "var(--c1)" : "var(--c4)");
        e.setAttribute("opacity", live * cl(k * 12) * cl((1 - k) * 12));
      });
    } else DOTS.forEach((e) => e.setAttribute("fill", i === SYNC ? "var(--c1)" : "var(--c2)"));
  }
  // cloud and local model
  const cv = i === CLOUD ? sm((l - 0.08) / 0.25) : i === LOCAL ? 1 - sm(l / 0.25) : 0,
    cs = phone ? 0.78 : Math.min(1.25, V.w / 420),
    cx = V.x + V.w * 0.5,
    cy = V.y + V.h * 0.2;
  cloud.e.style.opacity = String(cv);
  put(cloud.e, cx, cy - (1 - cv) * V.h * 0.4, `scale(${cs})`);
  TWO.forEach((k, n) => {
    const o = G[k],
      s = P[k],
      go = i === CLOUD ? sm((l - 0.42 - n * 0.1) / 0.26) : i === LOCAL ? 1 - sm((l - 0.02) / 0.2) : 0,
      ts = phone ? 44 : 62;
    chase(
      o,
      mix(s.x, cx + (n ? 1 : -1) * (phone ? 38 : 55), go) + Math.sin(go * Math.PI) * (n ? 1 : -1) * V.w * 0.1,
      mix(s.y, cy - (phone ? 4 : 6), go),
      dt,
      go > 0.02 ? 190 : 900,
      go > 0.02 ? 18 : 60,
    );
    o.go = go;
    o.s = mix(s.s, ts, go);
    o.e.style.opacity = String(go > 0.02 ? 1 : 0);
    put(o.e, o.x, o.y, `scale(${o.s / 100})`);
    o.e.style.setProperty("--cap", "var(--on)");
  });
  const mv = i === LOCAL ? sm((l - 0.2) / 0.2) : i === COMM ? 1 - sm(l / 0.15) : 0,
    mx = V.x + V.w * 0.5,
    my = V.y + V.h * 0.14;
  model.e.style.opacity = String(mv);
  put(model.e, mx, my - (1 - mv) * 30, "translate(-50%,-50%)");
  // agents: brackets that hold what they carry
  A.forEach((g, n) => {
    let x,
      y,
      w = phone ? 18 : 26,
      hh = phone ? 22 : 32,
      o = 1,
      hold: Held | undefined;
    const grab = (q: Held) => {
        hold = q;
        w = q.s * (i === COMM ? 1.45 : 1) + (phone ? 16 : 28);
        hh = q.s * (phone ? 0.9 : 0.85);
      },
      box = (q: Moving) => {
        x = q.x;
        y = q.y;
        w = q.e.offsetWidth + 26;
        hh = q.e.offsetHeight + 12;
      };
    const idle = (fx: number, fy: number) => {
      [x, y] = at([fx, fy]);
      y -= still.matches ? 0 : Math.abs(Math.sin(now / 420 + n * 1.3)) * 7;
    };
    if (i === END) {
      // one holds the place, the others look after what comes in and what goes out
      const k = sm(l / 0.3);
      if (!n) {
        x = R.x + R.w / 2;
        y = R.y + R.h / 2;
        w = R.w + (phone ? 30 : 46);
        hh = R.h * mix(0.8, 1, k);
      } else {
        const c = still.matches ? n : Math.floor(now / 1900 + n / 2),
          m = n === 1 ? c % 4 : 4 + (c % 3);
        [x, y] = finale(m, R);
        w = phone ? 54 : 78;
        hh = phone ? 46 : 66;
        o = sm((l - (n === 1 ? 0.45 : 0.66)) / 0.1);
      }
    } else if (i === HERO) {
      const r = V,
        u = Math.min((r.h * 0.96) / 5.75, r.w / 4.9);
      x = r.x + r.w / 2;
      y = r.y + r.h / 2;
      if (!n) {
        const f = i === HERO ? intro(6.5) : 1;
        w = u * (4.5 + (1 - f) * 2.5);
        hh = r.h * 0.98;
        o = f;
      } else o = 0;
    } else if (i === OWNS) {
      if (n === 0 && l > 0.34 && l < 0.8) grab(P.weight);
      else idle(0.36 + n * 0.09, 0.73);
    } else if (i === EVERY || (i === ONE && l < 0.42)) grab(P[PULL[n]]);
    else if (i === ONE) idle(0.42 + n * 0.24, 0.34);
    else if (i === SYNC) {
      const k = (["pulse", "sleep", "steps"] as Key[])[n],
        s = 0.155 + n * 0.08,
        m = MORE[n - 1];
      if (l > s && l < s + 0.2) grab(P[k]);
      else if (l <= s) idle(0.42 + n * 0.24, 0.34);
      else if (!m || l > m.from + 0.1) box(m ? m.plug : plug);
      else idle(m.at, 0.31);
    } else if (i === ADD) grab(P[(["mood", "weight", "dist"] as Key[])[n]]);
    else if (i === SHEET && l > 0.34) {
      // one checks the chart line by line, the others wait for the doctor
      if (n) idle(rtl ? 0.06 + n * 0.1 : 0.64 + n * 0.12, phone ? 0.03 : 0.04);
      else {
        const m = still.matches ? 0 : Math.floor(now / 1100) % 7;
        x = R.x + R.w / 2;
        y = rest(KEYS[m], SHEET, 1).y;
        w = R.w - (phone ? 10 : 22);
        hh = (R.h * 0.86) / 7 - (phone ? 6 : 12);
      }
    } else if (i === SKILL) grab(P[(["pulse", "sleep", "steps"] as Key[])[n]]);
    else if (i === EXT && n < 2) {
      box(n ? addon : plug);
      o = n ? +(l > 0.5) : +(l > 0.25);
    } else if (i === CLOUD) {
      if (n < 2) grab(l > 0.3 ? G[TWO[n]] : P[TWO[n]]);
      else idle(0.93, 0.36);
    } else if (i === LOCAL) {
      if (n < 2 && l < 0.24) grab(G[TWO[n]]);
      else if (!n) {
        x = mx;
        y = my;
        w = model.e.offsetWidth + 26;
        hh = model.e.offsetHeight + 12;
      } else idle(n === 1 ? 0.06 : 0.94, 0.08);
    } else if (i === BUILD) {
      let j = -1;
      for (let q = n; q < 8; q += 3) if (l > hop(q) - 0.03) j = q;
      if (j < 0 || l > hop(j) + 0.24) idle([0.05, 0.95, 0.95][n], [0.95, 0.95, 0.07][n]);
      else grab(P[KEYS[j]]);
    } else if ((i === DEV || i === APPS) && n) idle(n === 1 ? 0.08 : 0.92, 0.9);
    else grab(P[((i === COMM ? ["weight", "pulse", "dist"] : ["weight", "walk", "sleep"]) as Key[])[n]]);
    if (hold) {
      x = hold.x;
      y = hold.y;
    }
    if (hold !== g.was) {
      if (hold) g.open = 1;
      g.was = hold;
    }
    g.open = (g.open || 0) * Math.exp(-dt * 7);
    if (!still.matches) w += g.open * (phone ? 16 : 34);
    if (o && g.o === 0 && g.x !== undefined && !hold && i === EXT) {
      g.fresh = true;
    }
    chase(g, x!, y!, dt, hold ? (g.open > 0.25 ? 320 : 700) : 150, hold ? (g.open > 0.25 ? 30 : 48) : 18);
    const e = still.matches || !g.first ? 1 : 1 - Math.exp(-dt * 12);
    g.first = 1;
    g.o = o;
    g.w = mix(g.w, w, e);
    g.h = mix(g.h, hh, e);
    const bw = phone ? 9 : 12;
    const light =
      (i > SYNC || i === SYNC || (i === ONE && l > 0.42)) &&
      i < COMM &&
      hold &&
      !sheet &&
      !hold.go &&
      hold.y > R.y &&
      hold.o !== 0;
    for (const b of [g.l, g.r]) {
      b.style.height = g.h + "px";
      b.style.opacity = String(o);
      b.style.borderColor = light
        ? "var(--onplace)"
        : sheet && (hold || !n)
          ? B.dataset.pal === "pool"
            ? "var(--on)"
            : ""
          : hold && hold.go! > 0.5
            ? "var(--oncloud)"
            : "";
    }
    const ln = hold || i === HERO || i === END || still.matches ? 0 : cl(g.vx * 0.03, -14, 14);
    put(g.l, g.x - g.w / 2 - bw / 2, g.y - g.h / 2, `rotate(${ln}deg)`);
    put(g.r, g.x + g.w / 2 - bw / 2, g.y - g.h / 2, `rotate(${ln}deg)`);
  });
}
let ow = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === ow && phone) return;
  const p = progress();
  size();
  if (innerWidth !== ow) {
    ow = innerWidth;
    scrollTo(0, toStep(p));
  }
});
build();
document.fonts.ready.then(size);
requestAnimationFrame(frame);
/* ---- the language menu: remember what was picked and stay at the same place in the story ---- */
const menu = $<HTMLDetailsElement>(".languages");
document.querySelectorAll<HTMLAnchorElement>("a[data-lang]").forEach((a) =>
  a.addEventListener("click", (e) => {
    try {
      localStorage.setItem("language", a.dataset.lang!);
    } catch {}
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    try {
      sessionStorage.setItem("place", String(progress()));
    } catch {}
    if (location.protocol === "file:") {
      e.preventDefault();
      const u = new URL(a.href);
      u.pathname = u.pathname.replace(/\/?$/, "/index.html").replace("index.html/index.html", "index.html");
      location.href = u.href;
    }
  }),
);
addEventListener("click", (e) => {
  if (!menu.contains(e.target as Node)) menu.open = false;
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary")!.focus();
  }
});
// a link inside a scene can get the keyboard focus: bring its scene into view
scenes.forEach((s, i) =>
  s.addEventListener("focusin", () => {
    if (cur !== i) scrollTo(0, toStep(Math.min(i + 0.5, N - 1 + 0.9)));
  }),
);
document.fonts.ready.then(() => {
  let p: string | null = null;
  try {
    p = sessionStorage.getItem("place");
    sessionStorage.removeItem("place");
  } catch {}
  if (p) {
    size();
    history.scrollRestoration = "manual";
    scrollTo(0, toStep(+p));
    sp = null;
  }
  if (location.hash === "#en") history.replaceState(null, "", location.pathname + location.search);
});
