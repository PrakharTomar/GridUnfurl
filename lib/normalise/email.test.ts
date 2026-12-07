import { describe, expect, it } from "vitest";
import { normaliseEmail } from "./email";

describe("email normaliser", () => {
  it("cleans an address and logs a corrected domain typo", () => {
    expect(normaliseEmail(" Rahul.K@GMIAL.com, ")).toMatchObject({
      value: "rahul.k@gmail.com",
      changed: true,
      note: "Email domain typo corrected",
    });
  });

  it("removes a mailto prefix and angle brackets", () => {
    expect(normaliseEmail("mailto:<a@b.co>").value).toBe("a@b.co");
  });

  it("leaves invalid email values unchanged and flags them", () => {
    expect(normaliseEmail("rahul@")).toMatchObject({
      value: "rahul@",
      changed: false,
      note: "Invalid email address",
    });
  });

  it.each([
    ["gmai.com", "gmail.com"],
    ["gmail.co", "gmail.com"],
    ["yaho.com", "yahoo.com"],
    ["hotmial.com", "hotmail.com"],
    ["outlok.com", "outlook.com"],
  ])("corrects the known typo %s", (typo, domain) => {
    expect(normaliseEmail(`user@${typo}`).value).toBe(`user@${domain}`);
  });
});
