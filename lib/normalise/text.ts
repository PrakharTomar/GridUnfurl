export type NormaliseResult<T = string> = {
  value: T;
  changed: boolean;
  note?: string;
};

export type TextCase = "As is" | "UPPER" | "lower" | "Proper";

export function tidyText(input: string): NormaliseResult {
  const value = input
    .replace(/\u00a0/g, " ")
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
  return {
    value,
    changed: value !== input,
    ...(value !== input ? { note: "Whitespace tidied" } : {}),
  };
}

export function normaliseTextCase(input: string, textCase: TextCase): NormaliseResult {
  const tidied = tidyText(input);
  if (textCase === "As is") return tidied;

  const value =
    textCase === "UPPER"
      ? tidied.value.toLocaleUpperCase("en")
      : textCase === "lower"
        ? tidied.value.toLocaleLowerCase("en")
        : tidied.value
            .toLocaleLowerCase("en")
            .replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toLocaleUpperCase("en"));
  return {
    value,
    changed: value !== input,
    ...(value !== input ? { note: "Text case changed" } : {}),
  };
}
