import { tidyText, type NormaliseResult } from "./text";

export type NameParts = {
  title: string;
  first: string;
  middle: string;
  last: string;
};

const titles = new Map([
  ["mr", "Mr"],
  ["mrs", "Mrs"],
  ["ms", "Ms"],
  ["miss", "Miss"],
  ["dr", "Dr"],
  ["prof", "Prof"],
  ["shri", "Shri"],
  ["smt", "Smt"],
  ["kumari", "Kumari"],
]);

export function normaliseName(input: string, keepAcronyms = true): NormaliseResult {
  const tidied = tidyText(input);
  if (
    /\p{L}/u.test(tidied.value) &&
    /[^\p{Script=Latin}\p{M}\s.'’\-]/u.test(tidied.value.replace(/\d/g, ""))
  ) {
    return {
      value: tidied.value,
      changed: tidied.value !== input,
      ...(tidied.value !== input ? { note: "Whitespace tidied" } : {}),
    };
  }

  const value = tidied.value
    .split(" ")
    .map((word) => normaliseWord(word, keepAcronyms))
    .join(" ");
  return {
    value,
    changed: value !== input,
    ...(value !== input ? { note: "Name case normalised" } : {}),
  };
}

export function splitName(input: string, keepAcronyms = true): NormaliseResult<NameParts> {
  const tidied = tidyText(input).value;
  const titleMatch = /^([A-Za-z]+)\.?(?:\s+|$)/.exec(tidied);
  const title = titleMatch ? titles.get(titleMatch[1]?.toLowerCase() ?? "") ?? "" : "";
  const name = titleMatch && title ? tidied.slice(titleMatch[0].length) : tidied;
  const words = normaliseName(name, keepAcronyms).value.split(" ").filter(Boolean);
  const first = words[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1] ?? "" : "";
  const middle = words.length > 2 ? words.slice(1, -1).join(" ") : "";
  const value = { title, first, middle, last };
  const unchanged = title === "" && first === input && middle === "" && last === "";
  return {
    value,
    changed: !unchanged,
    ...(!unchanged ? { note: "Name split into parts" } : {}),
  };
}

function normaliseWord(word: string, keepAcronyms: boolean): string {
  if (/^(?:[a-z]\.){1,3}$/i.test(word)) {
    return word.replace(/([a-z])\./gi, (_match, letter: string) => `${letter.toUpperCase()}. `).trim();
  }
  if (keepAcronyms && /^[A-Z]{2,3}$/.test(word)) return word;
  return word
    .toLocaleLowerCase("en")
    .replace(/(^|[-'’])\p{L}/gu, (letter) => letter.toLocaleUpperCase("en"));
}
