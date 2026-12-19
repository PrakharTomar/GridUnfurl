# Gmail to Sheet Extractor (Google Sheets template)

Files: `Code.gs` (menu, Gmail reading), `Extract.gs` (pure helpers, unit-tested in `tools/gmail-to-sheet/logic.test.ts`), `appsscript.json` (scopes). Read-only: never sends, changes or deletes email.

## Publish the template (once, from the GridUnfurl Google account)
1. Create a blank Google Sheet named **GridUnfurl – Gmail to Sheet**.
2. Extensions → Apps Script. Delete the sample code.
3. Project Settings (gear) → tick **Show "appsscript.json" manifest file**. Paste `appsscript.json`.
4. Add files `Code` and `Extract` and paste `Code.gs` and `Extract.gs`. Save.
5. Back in the sheet, reload. Run **GridUnfurl Gmail to Sheet → 1. Set up sheets** (allow access when asked). This creates the Settings, Emails, Contacts and How to use tabs.
   **Do not run Copy emails or Build contact list in the template.** Everything in the template is copied to every visitor, so it must stay empty.
6. Share → General access → **Anyone with the link → Viewer**.
7. Copy the sheet URL. In Cloudflare → gridunfurl → Settings → Builds → Variables and secrets, add `NEXT_PUBLIC_TEMPLATE_GMAIL_TO_SHEET` = that URL, then redeploy.

The site turns it into a `/copy` link. Each visitor's copy carries its own script and runs only in their account.

## Updating the script
Paste the new files into the template's Apps Script and save. New copies get the update; existing copies keep their version.
