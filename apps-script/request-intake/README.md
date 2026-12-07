# Request intake Apps Script

This bound Apps Script receives `/request` submissions, writes them to the bound spreadsheet's `Requests` sheet, applies an hourly per-email rate limit, and emails a notification.

## Deploy

1. Create or open the Google spreadsheet that should receive requests.
2. In the spreadsheet, choose **Extensions → Apps Script**. Replace the editor contents with `Code.gs` from this folder and save the project.
3. In the script editor, select and run `configureRequestIntake` once. This saves the bound spreadsheet ID in Script Properties; approve spreadsheet access when prompted.
4. In **Project Settings → Script properties**, optionally add `NOTIFY_EMAIL` with the address that should receive request notifications. If it is unset, the script uses the account that owns the deployment.
5. Choose **Deploy → New deployment → Web app**.
   - **Execute as:** Me (the spreadsheet/script owner).
   - **Who has access:** Anyone.
6. Deploy and authorize access to Sheets, Cache, and email when prompted. Copy the deployed web app URL.
7. Set `NEXT_PUBLIC_REQUEST_ENDPOINT` to that URL in the local environment and Cloudflare Pages build environment, then rebuild and deploy the static site.
8. Open the deployed URL in a browser. The health check should return `{"ok":true,"service":"request-intake"}`.

The script stores the spreadsheet ID and monotonically increasing request counter in Script Properties and uses Script Cache for the rolling one-hour limit of three submissions per email. Keep the script bound to that spreadsheet.
