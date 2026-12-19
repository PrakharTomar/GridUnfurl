# HTML Mail Merge (Google Sheets template)

Files: `Code.gs` (menu, preview, sending), `Merge.gs` (pure helpers, unit-tested in `tools/html-mail-merge/logic.test.ts`), `appsscript.json` (scopes).

## Publish the template (once, from the GridUnfurl Google account)
1. Create a blank Google Sheet named **GridUnfurl – HTML Mail Merge**.
2. Extensions → Apps Script. Delete the sample code.
3. Project Settings (gear) → tick **Show "appsscript.json" manifest file**. Paste `appsscript.json`.
4. Add files `Code` and `Merge` and paste `Code.gs` and `Merge.gs`. Save.
5. Back in the sheet, reload. Run **GridUnfurl Mail Merge → 1. Set up sheets** (allow access when asked). This creates the Recipients and Settings sheets with sample rows.
   **Never put real contacts, or run Send, in the template.** Everything in the template is copied to every visitor.
6. Share → General access → **Anyone with the link → Viewer**.
7. Copy the sheet URL. In Cloudflare → gridunfurl → Settings → Builds → Variables and secrets, add `NEXT_PUBLIC_TEMPLATE_HTML_MAIL_MERGE` = that URL, then redeploy.

The site turns it into a `/copy` link. Each visitor's copy carries its own script and runs only in their account.

## Updating the script
Paste the new files into the template's Apps Script and save. New copies get the update; existing copies keep their version.
