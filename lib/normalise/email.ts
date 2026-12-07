import { tidyText, type NormaliseResult } from "./text";

const domainTypos = new Map([
  ["gmial.com", "gmail.com"],
  ["gmai.com", "gmail.com"],
  ["gmail.co", "gmail.com"],
  ["yaho.com", "yahoo.com"],
  ["hotmial.com", "hotmail.com"],
  ["outlok.com", "outlook.com"],
]);

export function normaliseEmail(input: string, fixDomainTypos = true): NormaliseResult {
  const tidied = tidyText(input).value
    .replace(/^mailto:/i, "")
    .replace(/[<>]/g, "")
    .replace(/[.,;:!?]+$/, "")
    .trim();
  const at = tidied.lastIndexOf("@");
  if (at <= 0 || at === tidied.length - 1) {
    return { value: input, changed: false, note: "Invalid email address" };
  }

  const local = tidied.slice(0, at);
  let domain = tidied.slice(at + 1).toLocaleLowerCase("en");
  const correctedDomain = fixDomainTypos ? domainTypos.get(domain) : undefined;
  const typoFixed = correctedDomain !== undefined;
  if (correctedDomain) domain = correctedDomain;
  const value = `${local.toLocaleLowerCase("en")}@${domain}`;
  if (!/^[^\s@<>(),;:]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)) {
    return { value: input, changed: false, note: "Invalid email address" };
  }
  return {
    value,
    changed: value !== input,
    ...(typoFixed ? { note: "Email domain typo corrected" } : value !== input ? { note: "Email normalised" } : {}),
  };
}
