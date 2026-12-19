# Spec: HTML Mail Merge for Gmail

- Slug: `html-mail-merge` · Category: Email · Delivery: Google Sheets template (`delivery: "sheets-template"`) · Version 1.0.0
- Result: "Send a personalised copy of one Gmail draft to everyone in a Google Sheet."

## How it works
Visitor makes a copy of the template Sheet; the bound Apps Script adds a **GridUnfurl Mail Merge** menu:
1. **Set up sheets:** creates Recipients (Email, First name, Company, Cc, Merge status) and Settings (draft subject, sender name, reply-to).
2. **Preview:** ready/skipped counts with reasons, remaining Gmail quota, and the first email rendered.
3. **Send a test to me:** the first row's email to the signed-in user (no Cc/Bcc).
4. **Send emails:** confirm dialog with count and quota; writes "Sent" and the time per row.

## Rules
- Template = a Gmail draft found by exact subject; keeps HTML, inline images and attachments. Placeholders `{{Header}}` match headers ignoring case and spacing; values are HTML-escaped.
- Stops before sending if there's no Email column or a placeholder has no matching column.
- Skips: blank rows, rows already "Sent", missing or invalid email, invalid Cc/Bcc, duplicate email (names the sheet row). "Failed:" rows are retried.
- Never sends twice; each run stops safely at about 4.5 minutes or at the daily quota and resumes on the next run. Document lock blocks parallel runs.

## Files
`apps-script/html-mail-merge/` (Code.gs, Merge.gs, appsscript.json, README with publishing steps). Pure helpers in Merge.gs are tested in `tools/html-mail-merge/logic.test.ts`. The template link comes from the `NEXT_PUBLIC_TEMPLATE_HTML_MAIL_MERGE` build variable; without it the page shows "coming soon".
