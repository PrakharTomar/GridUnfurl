import { describe, expect, it } from "vitest";
import { tools } from "../tools/registry";
import { guides } from "./content";

describe("guides", () => {
  it("covers every tool exactly once", () => {
    const covered = guides.map((guide) => guide.toolSlug).sort();
    expect(covered).toEqual(tools.map((tool) => tool.slug).sort());
  });

  it("has unique, URL-safe slugs", () => {
    const slugs = guides.map((guide) => guide.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("keeps meta descriptions short enough for search results", () => {
    for (const guide of guides) expect(guide.description.length, guide.slug).toBeLessThanOrEqual(160);
  });

  it("gives every guide steps, tips and questions", () => {
    for (const guide of guides) {
      expect(guide.steps.length, guide.slug).toBeGreaterThanOrEqual(3);
      expect(guide.tips.length, guide.slug).toBeGreaterThanOrEqual(2);
      expect(guide.faq.length, guide.slug).toBeGreaterThanOrEqual(2);
    }
  });
});
