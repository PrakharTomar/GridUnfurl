import { describe, expect, it } from "vitest";
import { normaliseName, splitName } from "./name";

describe("name normalisers", () => {
  it("proper-cases a name after trimming and collapsing spaces", () => {
    expect(normaliseName("  rahul   KUMAR ").value).toBe("Rahul Kumar");
  });

  it("keeps and spaces dotted initials", () => {
    expect(normaliseName("a.k. sharma").value).toBe("A. K. Sharma");
  });

  it("splits a titled name into title, first, middle, and last parts", () => {
    expect(splitName("Dr. priya nair", true).value).toEqual({
      title: "Dr",
      first: "Priya",
      middle: "",
      last: "Nair",
    });
  });

  it("puts a one-word name in First only", () => {
    expect(splitName("Single", true).value).toEqual({
      title: "",
      first: "Single",
      middle: "",
      last: "",
    });
  });

  it("leaves non-Latin names unchanged", () => {
    expect(normaliseName("राहुल शर्मा")).toMatchObject({
      value: "राहुल शर्मा",
      changed: false,
    });
  });

  it("keeps configured acronyms while proper-casing other words", () => {
    expect(normaliseName("IIT rahul", true).value).toBe("IIT Rahul");
    expect(normaliseName("IIT rahul", false).value).toBe("Iit Rahul");
  });
});
