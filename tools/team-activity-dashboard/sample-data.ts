const people = ["Asha Rao", "asha rao", "Ravi Kumar", "Meera Iyer", "RAVI KUMAR"];
const types = ["Call", "Email", "Meeting", "Call"];
const outcomes = ["Interested", "Not reachable", "Call back", "Interested", ""];

export const sampleCsv = [
  "Caller,Date,Activity,Outcome,Deal value",
  ...Array.from({ length: 48 }, (_value, index) => {
    const day = 5 + (index % 24);
    const date = index % 2 ? `${String(day).padStart(2, "0")}/01/2026` : `2026-01-${String(day).padStart(2, "0")}`;
    const value = outcomes[index % 5] === "Interested" ? String(10000 + index * 500) : "";
    return [people[index % 5], date, types[index % 4], outcomes[index % 5], value].join(",");
  }),
  ",2026-01-09,Call,Interested,",
].join("\r\n");
