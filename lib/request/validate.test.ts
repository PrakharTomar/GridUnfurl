import { describe, expect, it } from "vitest";
import { validateRequest, type RequestFormValues } from "./validate";

const validRequest: RequestFormValues = {
  name: "Sample Person",
  email: "person@example.org",
  task: "I copy rows between two spreadsheets every week.",
  tools: ["Excel"],
  frequency: "Weekly",
  sampleLink: "",
  country: "",
  website: "",
  elapsedMs: 3000,
  source: "",
};

describe("validateRequest", () => {
  it("accepts a complete request and optional blank fields", () => {
    expect(validateRequest(validRequest)).toEqual({});
  });

  it("requires a name, valid email, task description and frequency", () => {
    expect(validateRequest({
      ...validRequest,
      name: " ",
      email: "not-an-email",
      task: "too short",
      frequency: "",
    })).toMatchObject({
      name: "Enter your name.",
      email: "Enter a valid email address.",
      task: "Describe the task in at least 20 characters.",
      frequency: "Choose how often you do this task.",
    });
  });

  it("limits the name to 100 characters", () => {
    expect(validateRequest({ ...validRequest, name: "N".repeat(100) }).name).toBeUndefined();
    expect(validateRequest({ ...validRequest, name: "N".repeat(101) }).name).toBe("Name must be 100 characters or fewer.");
  });

  it("limits the country to 60 characters", () => {
    expect(validateRequest({ ...validRequest, country: "C".repeat(60) }).country).toBeUndefined();
    expect(validateRequest({ ...validRequest, country: "C".repeat(61) }).country).toBe("Country must be 60 characters or fewer.");
  });

  it("limits a valid sample link to 500 characters", () => {
    const linkAtLimit = `https://example.org/${"a".repeat(480)}`;
    expect(linkAtLimit).toHaveLength(500);
    expect(validateRequest({ ...validRequest, sampleLink: linkAtLimit }).sampleLink).toBeUndefined();
    expect(validateRequest({ ...validRequest, sampleLink: `${linkAtLimit}a` }).sampleLink).toBe("Sample link must be 500 characters or fewer.");
  });

  it("enforces the task length boundaries", () => {
    expect(validateRequest({ ...validRequest, task: "a".repeat(19) }).task).toBe("Describe the task in at least 20 characters.");
    expect(validateRequest({ ...validRequest, task: "a".repeat(2001) }).task).toBe("Keep the description to 2,000 characters or fewer.");
    expect(validateRequest({ ...validRequest, task: "a".repeat(2000) }).task).toBeUndefined();
  });

  it("requires at least one supported tool", () => {
    expect(validateRequest({ ...validRequest, tools: [] }).tools).toBe("Choose at least one tool involved.");
    expect(validateRequest({ ...validRequest, tools: ["Calendar"] }).tools).toBe("Choose at least one tool involved.");
  });

  it("accepts valid sample links and rejects malformed or unsafe links", () => {
    expect(validateRequest({ ...validRequest, sampleLink: "https://example.org/sample.xlsx" }).sampleLink).toBeUndefined();
    expect(validateRequest({ ...validRequest, sampleLink: "http://127.0.0.1:8080/sample.csv" }).sampleLink).toBeUndefined();
    expect(validateRequest({ ...validRequest, sampleLink: "javascript:alert(1)" }).sampleLink).toBe("Enter a valid link starting with http:// or https://.");
    expect(validateRequest({ ...validRequest, sampleLink: "https://not a link" }).sampleLink).toBe("Enter a valid link starting with http:// or https://.");
    expect(validateRequest({ ...validRequest, sampleLink: "https://256.1.1.1" }).sampleLink).toBe("Enter a valid link starting with http:// or https://.");
  });

  it("rejects a filled honeypot and submissions made too quickly", () => {
    expect(validateRequest({ ...validRequest, website: "bot" }).form).toBe("We couldn't submit this request. Please email us instead.");
    expect(validateRequest({ ...validRequest, elapsedMs: 2999 }).form).toBe("Please wait a moment before submitting your request.");
  });

  it("accepts a tool slug as the source page", () => {
    expect(validateRequest({ ...validRequest, source: "excel-formatter" })).toEqual({});
    expect(validateRequest({ ...validRequest, source: "https://example.org" }).form).toBe("We couldn't read the page this request came from.");
  });
});
