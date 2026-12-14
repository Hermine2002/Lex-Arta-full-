import { describe, expect, it } from "vitest";
import { buildSitemap, canonicalPath } from "@/lib/sitemap";
import { pages } from "@/lib/site-content";

describe("sitemap", () => {
  it("uses the redirect target (no trailing slash) as the canonical path", () => {
    expect(canonicalPath("/")).toBe("/");
    expect(canonicalPath("/about/")).toBe("/about");
    expect(canonicalPath("/services/aml-cft/?x=1")).toBe("/services/aml-cft");
  });

  it("lists every page once under the given origin", () => {
    const xml = buildSitemap("https://lexarta.co/", [
      ...Object.keys(pages),
      "/about/",
      "/insights/a&b",
    ]);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toHaveLength(Object.keys(pages).length + 1);
    expect(locs).toContain("https://lexarta.co/");
    expect(locs).toContain("https://lexarta.co/about");
    expect(locs).toContain("https://lexarta.co/insights/a&amp;b");
    expect(xml.startsWith('<?xml version="1.0"')).toBe(true);
  });
});
