/**
 * Page sections for the admin "Sections" tab: list the top-level sections of a page,
 * add a new one from a template, move one up or down, or remove it.
 * Templates reuse the site's own classes so new sections match the design.
 * Browser-only (DOMParser).
 */

export type SectionItem = {
  index: number;
  /** First heading of the section, or its first words, to recognise it. */
  label: string;
  /** Class of the section element (e.g. "hero", "final-cta"). */
  cls: string;
  /** True for sections created in the admin panel. */
  added: boolean;
};

export type FieldKind = "text" | "textarea" | "lines" | "image" | "link";
export type TemplateField = {
  key: SectionKey;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  hint?: string;
};
export type SectionTemplate = {
  id: string;
  name: string;
  description: string;
  fields: TemplateField[];
};
export type SectionKey =
  | "kicker"
  | "heading"
  | "intro"
  | "body"
  | "items"
  | "image"
  | "imageAlt"
  | "buttonLabel"
  | "buttonHref";
export type SectionValues = Partial<Record<SectionKey, string>>;

const ADDED = "data-admin-section";

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
}

/** The element whose children are the page's sections: the single <main>, or the body. */
function sectionParent(doc: Document): HTMLElement {
  const kids = Array.from(doc.body.children);
  const main =
    kids.length === 1 && kids[0]!.tagName === "MAIN" ? kids[0] : null;
  return (main as HTMLElement | null) ?? doc.body;
}

function sectionsOf(doc: Document): HTMLElement[] {
  return Array.from(sectionParent(doc).children) as HTMLElement[];
}

function labelOf(el: Element): string {
  const heading = el.querySelector("h1,h2,h3");
  const text = (heading ?? el).textContent ?? "";
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 80 ? `${clean.slice(0, 77)}…` : clean || "(no text)";
}

export function listSections(html: string): SectionItem[] {
  return sectionsOf(parse(html)).map((el, index) => ({
    index,
    label: labelOf(el),
    cls: (el.getAttribute("class") ?? "").trim().split(/\s+/)[0] ?? "",
    added: el.hasAttribute(ADDED),
  }));
}

/** Inserts `sectionHtml` after section `after` (-1 puts it first). */
export function insertSection(
  html: string,
  after: number,
  sectionHtml: string,
): string {
  const doc = parse(html);
  const parent = sectionParent(doc);
  const list = sectionsOf(doc);
  const tpl = doc.createElement("template");
  tpl.innerHTML = sectionHtml.trim();
  const node = tpl.content.firstElementChild;
  if (!node) return html;
  const ref = after < 0 ? list[0] : list[after]?.nextElementSibling;
  parent.insertBefore(node, ref ?? null);
  return doc.body.innerHTML;
}

export function moveSection(html: string, index: number, dir: -1 | 1): string {
  const doc = parse(html);
  const parent = sectionParent(doc);
  const list = sectionsOf(doc);
  const el = list[index];
  const other = list[index + dir];
  if (!el || !other) return html;
  if (dir < 0) parent.insertBefore(el, other);
  else parent.insertBefore(other, el);
  return doc.body.innerHTML;
}

export function removeSection(html: string, index: number): string {
  const doc = parse(html);
  const el = sectionsOf(doc)[index];
  if (!el) return html;
  el.remove();
  return doc.body.innerHTML;
}

/* ---------- templates ---------- */

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Keeps internal paths, anchors, web, email and phone links; anything else becomes "/". */
export function safeHref(href: string): string {
  const h = href.trim();
  return /^(\/|#|https?:\/\/|mailto:|tel:)/i.test(h) ? h : "/";
}
function safeSrc(src: string): string {
  const s = src.trim();
  return /^(\/|https?:\/\/)/i.test(s) ? s : "";
}

/** Blank-line separated paragraphs; single line breaks stay as <br>. */
function paragraphs(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
function lines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
/** "Title | text" → [title, text]. */
function pair(line: string): [string, string] {
  const i = line.indexOf("|");
  return i < 0
    ? [line, ""]
    : [line.slice(0, i).trim(), line.slice(i + 1).trim()];
}

function head(v: SectionValues): string {
  const kicker = v.kicker?.trim();
  const heading = v.heading?.trim();
  const intro = v.intro?.trim() || v.body?.trim();
  if (!kicker && !heading && !intro) return "";
  return (
    '<div class="section-head">' +
    (kicker ? `<p class="section-kicker">${esc(kicker)}</p>` : "") +
    (heading ? `<h2>${esc(heading)}</h2>` : "") +
    (intro ? paragraphs(intro) : "") +
    "</div>"
  );
}
function button(v: SectionValues): string {
  const label = v.buttonLabel?.trim();
  if (!label) return "";
  return `<div class="btn-row"><a class="btn btn-primary" href="${esc(
    safeHref(v.buttonHref || "/book-a-consultation/"),
  )}">${esc(label)}</a></div>`;
}

const KICKER: TemplateField = {
  key: "kicker",
  label: "Small label above the heading",
  kind: "text",
  placeholder: "e.g. OUR APPROACH",
};
const HEADING: TemplateField = {
  key: "heading",
  label: "Heading",
  kind: "text",
};
const BUTTON: TemplateField[] = [
  {
    key: "buttonLabel",
    label: "Button text (leave empty for no button)",
    kind: "text",
    placeholder: "e.g. Book a Consultation",
  },
  {
    key: "buttonHref",
    label: "Button link",
    kind: "link",
    placeholder: "/book-a-consultation/",
  },
];

export const SECTION_TEMPLATES: SectionTemplate[] = [
  {
    id: "text",
    name: "Heading and text",
    description: "A heading with one or more paragraphs.",
    fields: [
      KICKER,
      HEADING,
      {
        key: "body",
        label: "Text",
        kind: "textarea",
        hint: "Leave an empty line between paragraphs.",
      },
      ...BUTTON,
    ],
  },
  {
    id: "cards",
    name: "Cards",
    description: "A heading and a grid of cards, each with a title and text.",
    fields: [
      KICKER,
      HEADING,
      { key: "intro", label: "Intro text (optional)", kind: "textarea" },
      {
        key: "items",
        label: "Cards",
        kind: "lines",
        placeholder:
          "AML Audit | Independent review of your AML/CFT framework.\nGap Analysis | Where your controls fall short.",
        hint: "One card per line: Title | text",
      },
    ],
  },
  {
    id: "image-text",
    name: "Image and text",
    description: "Text on one side, an image on the other.",
    fields: [
      KICKER,
      HEADING,
      {
        key: "body",
        label: "Text",
        kind: "textarea",
        hint: "Leave an empty line between paragraphs.",
      },
      { key: "image", label: "Image", kind: "image" },
      {
        key: "imageAlt",
        label: "Image description (alt text)",
        kind: "text",
      },
      ...BUTTON,
    ],
  },
  {
    id: "list",
    name: "Bullet list",
    description: "A heading and a list of points.",
    fields: [
      KICKER,
      HEADING,
      { key: "intro", label: "Intro text (optional)", kind: "textarea" },
      {
        key: "items",
        label: "Points",
        kind: "lines",
        hint: "One point per line.",
      },
    ],
  },
  {
    id: "faq",
    name: "Questions and answers",
    description: "A list of questions, each with its answer.",
    fields: [
      KICKER,
      HEADING,
      {
        key: "items",
        label: "Questions",
        kind: "lines",
        placeholder: "Do you work with start-ups? | Yes, from the first stage.",
        hint: "One per line: Question | answer",
      },
    ],
  },
  {
    id: "cta",
    name: "Call to action",
    description: "A highlighted strip with a short message and a button.",
    fields: [
      HEADING,
      { key: "body", label: "Text", kind: "textarea" },
      ...BUTTON,
    ],
  },
];

/** Builds the HTML of a new section from a template and the values typed in the admin. */
export function buildSection(
  templateId: string,
  v: SectionValues,
  shaded = false,
): string {
  const open = (cls: string) =>
    `<section class="${cls}${shaded ? " alt" : ""}" ${ADDED}="${templateId}">`;
  switch (templateId) {
    case "cards": {
      const cards = lines(v.items ?? "")
        .map(pair)
        .map(
          ([t, d]) =>
            `<article class="card"><h3>${esc(t)}</h3>${d ? `<p>${esc(d)}</p>` : ""}</article>`,
        )
        .join("");
      return `${open("section")}<div class="container">${head(v)}<div class="grid">${cards}</div></div></section>`;
    }
    case "image-text": {
      const src = safeSrc(v.image ?? "");
      const img = src
        ? `<figure class="lx-split-media"><img src="${esc(src)}" alt="${esc(v.imageAlt ?? "")}" loading="lazy"></figure>`
        : "";
      return `${open("section")}<div class="container lx-split"><div class="lx-split-copy">${head(v)}${button(v)}</div>${img}</div></section>`;
    }
    case "list": {
      const items = lines(v.items ?? "")
        .map((l) => `<li>${esc(l)}</li>`)
        .join("");
      return `${open("section")}<div class="container">${head(v)}<ul class="lx-added-list">${items}</ul></div></section>`;
    }
    case "faq": {
      const items = lines(v.items ?? "")
        .map(pair)
        .map(
          ([q, a]) =>
            `<div class="faq-item"><h3>${esc(q)}</h3>${a ? `<p>${esc(a)}</p>` : ""}</div>`,
        )
        .join("");
      return `${open("section")}<div class="container">${head(v)}<div class="faq-list">${items}</div></div></section>`;
    }
    case "cta": {
      const heading = v.heading?.trim();
      const label = v.buttonLabel?.trim();
      return (
        `${open("final-cta")}<div class="final-cta-strip"><div class="container final-cta-inner"><div>` +
        (heading ? `<h2>${esc(heading)}</h2>` : "") +
        paragraphs(v.body ?? "") +
        "</div>" +
        (label
          ? `<div class="final-cta-actions"><a class="btn btn-primary" href="${esc(
              safeHref(v.buttonHref || "/book-a-consultation/"),
            )}">${esc(label)}</a></div>`
          : "") +
        "</div></div></section>"
      );
    }
    default:
      return `${open("section")}<div class="container">${head(v)}${button(v)}</div></section>`;
  }
}
