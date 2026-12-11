import { describe, expect, it } from "vitest";
import { listBlocks } from "@/lib/html-blocks";
import {
  SECTION_TEMPLATES,
  buildSection,
  insertSection,
  listSections,
  moveSection,
  removeSection,
  safeHref,
} from "@/lib/page-sections";
import { pages } from "@/lib/site-content";

const page =
  '<main><section class="hero"><h1>Hero</h1></section>' +
  '<section class="section"><h2>Middle</h2></section>' +
  '<section class="final-cta"><h2>Closing</h2></section></main>';

describe("page sections", () => {
  it("lists the sections inside <main>", () => {
    expect(listSections(page).map((s) => [s.label, s.cls])).toEqual([
      ["Hero", "hero"],
      ["Middle", "section"],
      ["Closing", "final-cta"],
    ]);
  });

  it("inserts, moves and removes sections", () => {
    const added = insertSection(
      page,
      1,
      buildSection("text", { heading: "New one", body: "Hello" }),
    );
    expect(listSections(added).map((s) => s.label)).toEqual([
      "Hero",
      "Middle",
      "New one",
      "Closing",
    ]);
    expect(listSections(added)[2]!.added).toBe(true);
    expect(added.startsWith("<main>")).toBe(true);

    const first = insertSection(
      page,
      -1,
      buildSection("text", { heading: "Top" }),
    );
    expect(listSections(first)[0]!.label).toBe("Top");

    const moved = moveSection(added, 2, -1);
    expect(listSections(moved).map((s) => s.label)).toEqual([
      "Hero",
      "New one",
      "Middle",
      "Closing",
    ]);
    expect(moveSection(added, 0, -1)).toBe(added);

    expect(listSections(removeSection(added, 1)).map((s) => s.label)).toEqual([
      "Hero",
      "New one",
      "Closing",
    ]);
  });

  it("builds every template with escaped text the editor can reach", () => {
    const values = {
      kicker: "Kicker",
      heading: "Head <b>&</b>",
      intro: "Intro",
      body: "Para one\n\nPara two",
      items: "Card A | Text A\nCard B | Text B",
      image: "/uploads/x.png",
      imageAlt: "Alt",
      buttonLabel: "Book",
      buttonHref: "javascript:alert(1)",
    };
    for (const t of SECTION_TEMPLATES) {
      const html = buildSection(t.id, values, true);
      expect(html).not.toContain("<b>");
      expect(html).not.toContain("javascript:");
      expect(html).toContain('class="');
      const blocks = listBlocks(html).map((b) => b.html);
      expect(blocks.length).toBeGreaterThan(0);
      expect(listSections(html)).toHaveLength(1);
    }
    const cards = buildSection("cards", values);
    expect(cards.match(/<article class="card">/g)).toHaveLength(2);
    expect(buildSection("text", { ...values, intro: "" })).toContain(
      "<p>Para two</p>",
    );
    expect(buildSection("image-text", values)).toContain(
      'src="/uploads/x.png"',
    );
  });

  it("keeps safe links only", () => {
    expect(safeHref("/contact/")).toBe("/contact/");
    expect(safeHref("mailto:a@b.co")).toBe("mailto:a@b.co");
    expect(safeHref("javascript:alert(1)")).toBe("/");
  });

  it("finds sections on every bundled page", () => {
    for (const [p, data] of Object.entries(pages))
      expect({ p, n: listSections(data.html).length > 1 }).toEqual({
        p,
        n: true,
      });
  });
});
