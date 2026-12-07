export const NAME_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  mohd: "mohammad",
  md: "mohammad",
  muhd: "mohammad",
  mohammed: "mohammad",
  muhammad: "mohammad",
  mohamed: "mohammad",
  sri: "shri",
});

const aliasLabels: Readonly<Record<string, string>> = Object.freeze({
  mohd: "Mohd",
  md: "Md",
  muhd: "Muhd",
  mohammed: "Mohammed",
  muhammad: "Muhammad",
  mohamed: "Mohamed",
  sri: "Sri",
});

export function applyNameAlias(token: string): string {
  return NAME_ALIASES[token] ?? token;
}

export function describeNameAlias(from: string, to: string): string {
  return `${aliasLabels[from] ?? from} → ${to === "mohammad" ? "Mohammad" : "Shri"}`;
}
