# Spec: List Matcher & Deduper (hero tool)

- Slug: `list-matcher` · URL `/tools/list-matcher` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Match two spreadsheets on names, phones and emails, and see why each match was made."
- Runs as: browser tool. Follow every rule in AGENTS.md. Use `specs/list-matcher-research.md` for keywords and FAQ.
- Reuse: the Formatter's file reading (sheet pick, delimiter, encoding, header row) and `lib/normalise/` (phone, email, name, text). Don't rewrite them.

## Architecture
- The matching engine goes in `lib/match/` as pure functions with tests; the future Duplicate Finder and Matcher Pro reuse it.
  - `similarity.ts`: Jaro-Winkler, Levenshtein, token Jaccard (own code, no library).
  - `keys.ts`: canonical keys and blocking.
  - `score.ts`: pair scoring and reasons.
  - `assign.ts`: picks the best match per row.
  - `name-aliases.ts`: a small, data-driven alias table.
- `tools/list-matcher/`: UI, worker, meta.
- Row limit is a constant `MATCH_ROW_LIMIT = 50000` per list (Pro limits come later; just keep it in one place).

## Input
- **List A** ("Your list", e.g. an outreach list) and **List B** ("Reference list", e.g. registrations). Each is `.xlsx` or `.csv`. The user can rename both labels; the labels appear in the output.
- Column mapping per list, guessed from headers and editable:
  - Name: one full-name column, OR First + Last columns joined.
  - Phone and Email: optional.
  - Extra columns to carry through: all, by default.
- At least one shared field (name, phone or email) must be mapped on both sides, or show "Map at least one column that both lists share."

## Canonical keys (built once per row)
- **Name:**
  1. Apply `normaliseName`, then lower-case.
  2. Remove titles (Mr, Mrs, Ms, Dr, Prof, Shri, Smt, Kumari) and punctuation.
  3. Apply the alias table: mohd, md, muhd, mohammed, muhammad, mohamed → mohammad; sri → shri. Keep the table easy to extend.
  4. Split into tokens; single letters are initials.
  5. Non-Latin names: compare only after normalising, with exact token equality.
- **Phone:** the set of all numbers in the cell via `normalisePhoneCell`, in E.164 (default country selectable, India by default).
- **Email:** the set of all addresses in the cell via `normaliseEmail`, then for gmail.com or googlemail.com: domain → gmail.com, dots in the local part removed, `+tag` removed.

## Blocking (avoid comparing every pair)
- Candidate pairs are the union of rows sharing any of:
  - an email key
  - a phone key
  - a name-token key (each token of 3+ letters, by its first 4 letters)
  - a sorted-initials + last-token key
- Skip any name-token block larger than 2,000 rows (common surnames), but still compare those rows through the other keys.

## Scoring a pair
- **Name score (0–1)** is the highest of:
  - (a) token-set similarity: tokens match if equal, if Jaro-Winkler ≥ 0.92, or if Levenshtein ≤ 1 for tokens of 5+ letters; an initial matches a token with the same first letter at half weight. Order is ignored, so swapped first and last names score high.
  - (b) Jaro-Winkler on the token-sorted strings.
  - (c) token Jaccard.
- **Phone:** confirm if any number is shared; contradict if both sides have numbers and none are shared; neutral if either side is missing.
- **Email:** confirm if any canonical address is shared; partial if the local parts are equal but the domains differ; contradict if both have addresses and none match; neutral otherwise.
- **Display score (0–100):** 60 × name + phone (confirm +25, contradict −10) + email (confirm +25, partial +10, contradict −10), clamped. Used to rank and display only; the tier rules below decide the outcome.

## Tier rules (Balanced thresholds: 0.50 / 0.92 / 0.92; Strict and Loose shift them by ±0.05)
| Name score | Evidence | Tier |
|---|---|---|
| any | email or phone confirms, name ≥ 0.50 | **Matched** |
| < 0.50 | email or phone confirms | **Possible** ("same contact details, different name") |
| ≥ 0.92 | nothing contradicts | **Matched** |
| ≥ 0.92 | exactly one contact field contradicts | **Possible** |
| ≥ 0.92 | phone AND email both contradict | not a match; **Not found in B**, with reason "Same name as B row N, but phone and email differ" |
| < 0.92 | no email or phone confirms | not a candidate |

Strict thresholds are 0.55 / 0.97 / 0.97; Loose thresholds are 0.45 / 0.87 / 0.87. Thresholds may be tuned on fixture sets 1 and 2 only; set 3 is the untouched holdout.

## Assignment
- Each A row takes its best-scoring B row.
- If the second-best is within 5 points and also qualifies, demote the row to Possible ("2 close candidates") only when the two B rows are not duplicates.
- Treat two B rows as duplicates if they share an email key or phone key, or if their name score is ≥ 0.92 with no contradictory phone or email evidence. Keep the best B match, add "Also matches B row N", and report the other row as "Duplicate in B of row M". Duplicate B rows must not appear in "Only in B".
- Several A rows may match the same B row. If at least one A row has confirming phone or email evidence, demote any other A row whose match has no confirming contact evidence to Possible, with reason "Same name as A row N, which also matches by contact details" (N is a confirming A row). Keep the confirming rows' tiers. If no A row has confirming contact evidence, keep each row's tier. In all cases, flag each as "Possible duplicate in A", and add "Also matched by A row N" for every other A row in the group.

## Remembered decisions
- In the Possible tab, each row has Accept or Reject.
- Decisions are stored in this browser's localStorage, keyed by a SHA-256 hash of the two rows' canonical keys. No names are stored.
- The next run applies them automatically, with the reason "Remembered: accepted on <date>".
- Buttons: Export decisions (.json) and Import decisions, for moving devices. Also a "Clear remembered decisions" button with a confirmation.
- Accepted rows move to Matched; rejected rows go to Not found.

## Output: one `.xlsx` (`<A label>-vs-<B label>-matched.xlsx`)
1. **Summary:** counts, settings used, date.
2. **Matched:** A columns (headers prefixed with the A label), B columns (prefixed with the B label), Score, Why.
3. **Possible:** the same, plus Decision (Accepted / Rejected / Pending).
4. **Not found in B:** A rows with no match. Label this "e.g. your calling list".
5. **Only in B:** B rows nobody in A matched, excluding rows reported as duplicate B entries.
6. **A with match columns:** List A in its original order, plus Match status, Matched B row number, Score, Why.

The **Why** text is plain, for example: "Name 96% (Mohd → Mohammad, order swapped) · Phone same · Email same (googlemail = gmail)".

## UI flow
1. Upload A, then B.
2. Map columns.
3. **Match lists** (progress bar).
4. Summary cards: "1,240 matched · 86 possible · 312 not found in B · 95 only in B".
5. Tabs with the first 50 rows of each; the Possible tab is where review happens.
6. Download.

- "Try with sample data" loads `fixtures/list-matcher/set_1`.
- Advanced settings (collapsed): strictness, default phone country, "treat gmail dots and googlemail as the same" (on).
- Make this the homepage hero card.

## Edge cases (each needs a test)
- A row with no name, only a phone.
- Duplicate people inside one list.
- A cell with two phones or two emails.
- Excel numeric phones.
- First + Last in one list vs Full name in the other.
- Initials ("A. Chatterjee" vs "Aarav Chatterjee").
- Mohd/Mohammed variants.
- Swapped name order.
- Same name with a different email suffix and a different phone (must NOT be Matched).
- Non-Latin names.
- One list empty.
- Mapping with no shared field.
- A 10,000-person surname block.

## Acceptance tests
- `lib/match/` unit tests for every similarity function and every tier rule row.
- **Accuracy**, computed against `answer-key.csv` for each set, measured per A row. An A row is correct when its assigned B row is any B row listed for that A row in the answer key:
  - Matched precision ≥ 98%.
  - Matched recall ≥ 85%.
  - (Matched + Possible) recall ≥ 95%.
  - Possible ≤ 15% of A rows.
- The test prints a table of these four numbers per set, Possible-row counts by reason, and missed answer-key A rows with their reason; the review packet must include it, with set 3 reported separately.
- **Performance:** 20,000 × 20,000 synthetic rows in Node in under 30 seconds. The original files stay byte-identical.

## Out of scope (v1)
Weighted custom rules, batch runs, saved column mappings (Pro, Phase 4), nicknames (Bob/Robert), transliteration between scripts, matching on company or address.
