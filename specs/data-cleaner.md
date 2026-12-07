# Spec: Data Cleaner (India-aware)

- Slug: `data-cleaner` · URL `/tools/data-cleaner` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Fix messy names, phones and emails in one pass, with every change listed."
- Runs as: browser tool. Follow every rule in AGENTS.md.
- If `specs/data-cleaner-research.md` exists, take keywords and FAQ from it; otherwise write 5 plain FAQ entries.

## Architecture: shared normalisers (the matcher reuses these)
Put the cleaning rules in `lib/normalise/` as pure functions with their own tests, not inside the tool:
`text.ts` (trim, spacing, invisible characters), `name.ts` (case, titles, splitting), `phone.ts` (libphonenumber-js), `email.ts`, `number.ts` (Indian or international grouping parsed to numbers).
Every function returns `{ value, changed, note? }` so the tool can log changes.

## Input
`.xlsx` (pick a sheet) or `.csv`, up to 50,000 rows; same detection rules as the Formatter (delimiter, encoding, header row).

## Column roles (guessed from headers and content, user can change in dropdowns)
Name · Phone · Email · Number · Text · Ignore
- Header guesses: phone / mobile / contact / whatsapp / cell → Phone; email / e-mail / mail → Email; name → Name.
- Content guesses: more than 60% of values match the pattern.

## Operations (a checkbox for each; defaults in bold)
1. **Tidy text** (all Text, Name, Email columns): trim, collapse repeated spaces, and remove non-breaking spaces, zero-width characters and line breaks inside cells.
2. **Fix case**: Name → Proper Case (keep dotted initials such as "A. K. Sharma"; keep 2–3 letter all-caps words like "IIT" if the option "keep acronyms" is on); Email → lower case. Other columns: leave as-is by default, or choose UPPER / lower / Proper.
3. **Phones**: default country **India**, selectable. Output style: **+91 98765 43210** · 9876543210 · +919876543210.
   - Handles a leading 0, "91" without a plus, spaces, dashes, brackets, and Excel numbers such as 9.87654E+09 (convert without losing digits).
   - Several numbers in one cell (split on `/ , ;` or "or"): the first stays; the rest go to a new column "<column> (other)".
   - Invalid numbers stay as they are and are flagged in a "Cleaner notes" column.
4. **Emails**: lower case, trim, strip `mailto:`, `<>` and trailing punctuation. Flag invalid emails.
   - **Fix common domain typos** (gmial.com, gmai.com, gmail.co, yaho.com, hotmial.com, outlok.com). Every fix is logged.
5. **Remove blank rows** (all cells empty after tidying).
6. Remove exact duplicate rows: **off** (the Duplicate Finder does fuzzy duplicates later).
7. Split full names into Title / First / Middle / Last: **off**. Titles: Mr, Mrs, Ms, Miss, Dr, Prof, Shri, Smt, Kumari (with or without a dot). One word → First only.
8. **Numbers**: in Number columns, parse "1,23,456", "1,234,567" and "₹ 2,500" into real numbers.
9. XLSX merged cells: fill the merged value down into every cell it covered: **on**.

## Output
- `<original name>-cleaned.xlsx`: sheet "Cleaned" keeps the original column order, plus any new columns at the end.
- Sheet "Changes": Row, Column, Before, After, Rule. Capped at 10,000 entries, with a note when the cap is hit.
- Summary: "1,204 phones standardised · 37 invalid phones flagged · 9 email typos fixed · 12 blank rows removed".
- Preview: the first 50 rows before and after, side by side, with changed cells highlighted.

## Normaliser test cases (must pass exactly)
| Input | Rule | Expected |
|---|---|---|
| `  rahul   KUMAR ` | name | `Rahul Kumar` |
| `a.k. sharma` | name | `A. K. Sharma` |
| `Dr. priya nair` (split on) | name split | Title `Dr`, First `Priya`, Last `Nair` |
| `098765 43210` | phone IN | `+91 98765 43210` |
| `91-98765-43210` | phone IN | `+91 98765 43210` |
| `9.876543210E+09` (numeric) | phone IN | `+91 98765 43210` |
| `98765 43210 / 91234 56789` | phone IN | `+91 98765 43210`, other `+91 91234 56789` |
| `12345` | phone IN | unchanged, flagged invalid |
| `+44 20 7946 0958` | phone IN | `+44 20 7946 0958` (foreign kept) |
| ` Rahul.K@GMIAL.com, ` | email | `rahul.k@gmail.com` (typo logged) |
| `mailto:<a@b.co>` | email | `a@b.co` |
| `rahul@` | email | unchanged, flagged invalid |
| `1,23,456` | number | `123456` |
| `राहुल शर्मा` | name | unchanged (non-Latin is not case-changed) |

## Fixtures (`fixtures/data-cleaner/`, all synthetic)
1. `contacts-india.csv`: every phone and email variant in the table above, plus blank rows.
2. `event-registrations.xlsx`: merged cells, numeric phone column, mixed-case names with titles.
3. `global-list.csv`: UK, US and Indian numbers, semicolon delimiter, Devanagari names.

## Acceptance tests
- Every row of the table above passes as a unit test in `lib/normalise/`.
- Fixture runs produce the expected counts in the summary, and the "Changes" sheet matches.
- The original file is byte-identical; 50,000 rows finishes in Node in under 10 seconds.

## Out of scope
Fuzzy duplicates, GSTIN and PAN checks, pincode lookup, address cleaning, transliteration.
